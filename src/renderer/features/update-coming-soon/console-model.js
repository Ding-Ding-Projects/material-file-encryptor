// The live console's pure logic: ANSI colour codes turned into styled runs (class names, never inline style), GitHub's
// group and error markers recognised, follow-versus-paused scrolling that never fights the reader, and search through the
// same query shape the shared search field emits ({query, regex, flags}).

const SGR = /\u001b\[([0-9;]*)m/g;
const OTHER_ESCAPES = /\u001b\[[0-9;?]*[A-La-ln-z]/g;
const NAMES = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'];

/** Maps a 256-colour index to one of the sixteen named classes, so the theme still decides the actual colour. */
export function nearestNamed(index) {
  if (!Number.isInteger(index) || index < 0 || index > 255) return '';
  if (index < 8) return NAMES[index];
  if (index < 16) return `bright-${NAMES[index - 8]}`;
  if (index >= 232) return index < 244 ? 'bright-black' : 'white';
  const n = index - 16, r = Math.floor(n / 36), g = Math.floor(n / 6) % 6, b = n % 6;
  const bit = value => (value >= 3 ? 1 : 0);
  return NAMES[bit(r) | (bit(g) << 1) | (bit(b) << 2)];
}
const nearestRgb = (r, g, b) => nearestNamed(16 + 36 * Math.round(r / 51) + 6 * Math.round(g / 51) + Math.round(b / 51));

/** Splits one line into runs: [{text, classes:[...]}]. Unknown codes are dropped, never shown as garbage. */
export function parseAnsi(line) {
  const runs = [];
  let style = { fg: '', bg: '', bold: false, dim: false, italic: false, underline: false };
  const source = String(line ?? '').replace(OTHER_ESCAPES, '');
  let last = 0;
  const push = text => {
    if (!text) return;
    const classes = [];
    if (style.fg) classes.push(`fg-${style.fg}`);
    if (style.bg) classes.push(`bg-${style.bg}`);
    for (const flag of ['bold', 'dim', 'italic', 'underline']) if (style[flag]) classes.push(flag);
    runs.push({ text, classes });
  };
  for (const match of source.matchAll(SGR)) {
    push(source.slice(last, match.index));
    last = match.index + match[0].length;
    const codes = match[1] === '' ? [0] : match[1].split(';').map(Number);
    for (let i = 0; i < codes.length; i++) {
      const code = codes[i];
      if (code === 0) style = { fg: '', bg: '', bold: false, dim: false, italic: false, underline: false };
      else if (code === 1) style.bold = true;
      else if (code === 2) style.dim = true;
      else if (code === 3) style.italic = true;
      else if (code === 4) style.underline = true;
      else if (code === 22) { style.bold = false; style.dim = false; }
      else if (code === 23) style.italic = false;
      else if (code === 24) style.underline = false;
      else if (code >= 30 && code <= 37) style.fg = NAMES[code - 30];
      else if (code >= 90 && code <= 97) style.fg = `bright-${NAMES[code - 90]}`;
      else if (code === 39) style.fg = '';
      else if (code >= 40 && code <= 47) style.bg = NAMES[code - 40];
      else if (code >= 100 && code <= 107) style.bg = `bright-${NAMES[code - 100]}`;
      else if (code === 49) style.bg = '';
      else if ((code === 38 || code === 48) && codes[i + 1] === 5) { const name = nearestNamed(codes[i + 2]); if (code === 38) style.fg = name; else style.bg = name; i += 2; }
      else if ((code === 38 || code === 48) && codes[i + 1] === 2) { const name = nearestRgb(codes[i + 2] || 0, codes[i + 3] || 0, codes[i + 4] || 0); if (code === 38) style.fg = name; else style.bg = name; i += 4; }
    }
  }
  push(source.slice(last));
  return runs;
}

/** What kind of line this is, from GitHub's own markers, and the text to show without the marker. */
export function classifyLine(text) {
  const value = String(text ?? '');
  const match = /^##\[(group|endgroup|error|warning|notice|debug|command|section)\](.*)$/.exec(value);
  if (!match) return { kind: value.startsWith('[command]') ? 'command' : 'plain', text: value.replace(/^\[command\]/, '') };
  return { kind: match[1], text: match[2] };
}

/** Builds a matcher from the shared search field's event. An invalid pattern matches nothing and says so. */
export function createLineMatcher({ query = '', regex = false, flags = 'iu' } = {}) {
  if (!query) return { active: false, error: '', test: () => true };
  if (!regex) { const needle = query.toLocaleLowerCase(); return { active: true, error: '', test: line => String(line).toLocaleLowerCase().includes(needle) }; }
  try {
    const pattern = new RegExp(query, String(flags).replace(/[gy]/g, ''));
    return { active: true, error: '', test: line => pattern.test(String(line)) };
  } catch (error) { return { active: true, error: String(error?.message || 'Invalid pattern'), test: () => false }; }
}

/**
 * Follow mode. The console follows new lines until the reader scrolls up; it then stays paused (new lines are counted,
 * not scrolled to) until the reader scrolls back to the bottom or presses Follow. It never moves the view while paused.
 */
export function createFollowState() {
  let following = true, unseen = 0;
  return {
    get following() { return following; },
    get unseen() { return unseen; },
    /** The reader scrolled. `atBottom` is true when the last line is in view. */
    scrolled(atBottom) { following = Boolean(atBottom); if (following) unseen = 0; return following; },
    /** New lines arrived. Returns true when the view should scroll to the end. */
    appended(count) { if (following) return true; unseen += Math.max(0, count | 0); return false; },
    follow() { following = true; unseen = 0; },
    pause() { following = false; },
  };
}

/** Merges a fresh frame into what is shown: returns how many lines are new since the last frame of the same job. */
export function newLineCount(previous, next) {
  if (!next || !Array.isArray(next.lines)) return 0;
  if (!previous || previous.jobId !== next.jobId) return next.lines.length;
  return Math.max(0, (next.totalLines || 0) - (previous.totalLines || 0));
}
