// Generates src/renderer/board-system.css from the design boards, so the boards stay the single source of the desktop
// app's look.
//
// Usage: node scripts/build-board-system.mjs [--boards design/material-polish-2026-12/project]
//          [--out src/renderer/board-system.css] [--check] [--quiet]
//
// The generator reads every board (*.dc.html) and extracts:
//   - the shared style rules from each board's <helmet><style>: the control classes, the focus ring, the shared
//     keyframes and the motion rules;
//   - the colour token formula from each board's th() method: the dark and light maps built from the accent.
// Where boards disagree about a shared rule or token, every divergence is reported and the definition most boards use
// wins. Nothing is merged silently. Classes are renamed with a board- prefix and tokens with a --board- prefix, so the
// output never collides with existing app classes or custom properties.
//
// --check regenerates in memory and exits 1 when the committed file differs, so a board change without a rebuild fails.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Control classes the boards share. A rule is taken when every class in its selector is one of these (or a part class). */
export const SHARED_CLASSES = ['msr', 'b', 'bf', 'bt', 'bo', 'bx', 'bi', 'ch', 'seg', 'sw', 'cd', 'lb'];
/** Classes that only ever appear inside a shared control (the switch track and thumb, the filled symbol variant). */
const PART_CLASSES = ['tr', 'th', 'f'];
/** Board colour token names, in the order the boards declare them. */
export const TOKEN_NAMES = ['bg', 'scl', 'sc', 'sch', 'schh', 'on', 'onv', 'ov', 'ol', 'p', 'onp', 'pc', 'onpc', 'secc', 'onsecc', 'sec', 'err', 'onerr', 'errc', 'onerrc', 'shc'];
/** Board tokens behind each Material system colour role the app's md-* components read. */
export const SYSTEM_COLOR_MAP = {
  'primary': 'p', 'on-primary': 'onp', 'primary-container': 'pc', 'on-primary-container': 'onpc',
  'secondary': 'sec', 'secondary-container': 'secc', 'on-secondary-container': 'onsecc',
  'background': 'bg', 'on-background': 'on', 'surface': 'bg', 'surface-dim': 'bg', 'surface-container-low': 'scl',
  'surface-container': 'sc', 'surface-container-high': 'sch', 'surface-container-highest': 'schh', 'surface-variant': 'schh',
  'on-surface': 'on', 'on-surface-variant': 'onv', 'outline': 'ol', 'outline-variant': 'ov',
  'error': 'err', 'on-error': 'onerr', 'error-container': 'errc', 'on-error-container': 'onerrc', 'shadow': 'shc'
};
/** Named easing curves found in the boards. Only curves the boards actually use are emitted. */
const EASINGS = {'.2,0,0,1': 'standard', '.05,.7,.1,1': 'decelerate', '.3,0,.8,.15': 'accelerate', '.34,1.56,.64,1': 'spring'};
/** Motion rules the boards share, matched by selector, scoped in the output to elements that use board classes. */
const MOTION_SELECTORS = ['[data-motion=reduced] *', '[data-motion=off] *,[data-motion=off] *::before,[data-motion=off] *::after'];
const REDUCED_MEDIA = '@media (prefers-reduced-motion:reduce)';

const normalize = text => text.replace(/\s+/g, ' ').replace(/\s*([{};:,>])\s*/g, '$1').replace(/;}/g, '}').trim();

/** Splits a stylesheet into top-level blocks: {prelude, body}. Nested blocks (@media) keep their raw body. */
export function parseBlocks(css) {
  const blocks = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let index = 0;
  while (index < text.length) {
    const open = text.indexOf('{', index);
    if (open < 0) break;
    let depth = 1, cursor = open + 1;
    while (cursor < text.length && depth) { if (text[cursor] === '{') depth++; else if (text[cursor] === '}') depth--; cursor++; }
    const prelude = normalize(text.slice(index, open));
    const body = text.slice(open + 1, cursor - 1);
    if (prelude) blocks.push({prelude, body: normalize(body)});
    index = cursor;
  }
  return blocks;
}

/** Extracts the helmet style and the th() token maps from one board. */
export function readBoard(source) {
  const style = (source.match(/<helmet>[\s\S]*?<style>([\s\S]*?)<\/style>/) || [])[1] || '';
  const th = (source.match(/th\(o=\{\}\)\{([\s\S]*?)\n\}/) || [])[1] || '';
  const accent = (th.match(/this\.props\.accent\?\?'(#[0-9a-fA-F]{6})'/) || [])[1] || null;
  const maps = th.match(/const v=d\?\{([^}]*)\}\s*:\{([^}]*)\}/);
  const parseMap = body => Object.fromEntries(body.split(/,(?=[a-z]+:)/).map(entry => {
    const at = entry.indexOf(':');
    return [entry.slice(0, at).trim(), entry.slice(at + 1).trim()];
  }));
  return {blocks: parseBlocks(style), accent, dark: maps ? parseMap(maps[1]) : null, light: maps ? parseMap(maps[2]) : null};
}

/** Turns one board token expression (a quoted colour, the accent, or m(percent,base)) into CSS. */
export function tokenToCss(expression) {
  const quoted = expression.match(/^'([^']*)'$/);
  if (quoted) return quoted[1].toLowerCase();
  if (expression === 'a') return 'var(--board-accent)';
  const mix = expression.match(/^m\((\d+),'([^']*)'\)$/);
  if (mix) return `color-mix(in oklab,var(--board-accent) ${mix[1]}%,${mix[2].toLowerCase()})`;
  throw new Error(`Unrecognised board token expression: ${expression}`);
}

const classesIn = selector => [...selector.matchAll(/\.([a-zA-Z][\w-]*)/g)].map(match => match[1]);
const isSharedRule = prelude => {
  if (prelude === ':focus-visible') return true;
  if (prelude.startsWith('@')) return false;
  const classes = classesIn(prelude);
  if (!classes.length || !classes.some(name => SHARED_CLASSES.includes(name))) return false;
  if (!classes.every(name => SHARED_CLASSES.includes(name) || PART_CLASSES.includes(name))) return false;
  // Each selector in the list must start at a shared control, so element-only selectors never leak in.
  return prelude.split(',').every(part => /^\.[a-zA-Z]/.test(part.trim()));
};
const renameClasses = text => text.replace(/\.([a-zA-Z][\w-]*)\b/g, (match, name) =>
  SHARED_CLASSES.includes(name) || PART_CLASSES.includes(name) ? `.board-${name}` : match);
const renameTokens = text => text.replace(/var\(--([a-z]+)\)/g, (match, name) => TOKEN_NAMES.includes(name) ? `var(--board-${name})` : match);

/**
 * A declaration block in a canonical order, so two boards that list the same declarations in a different order agree.
 * Blocks that repeat a property, or nest blocks, keep their order because there the order is meaningful.
 */
export function canonicalBody(body) {
  if (body.includes('{')) return body;
  const declarations = body.split(/;(?![^(]*\))/).map(part => part.trim()).filter(Boolean);
  const properties = declarations.map(part => part.slice(0, part.indexOf(':')));
  if (new Set(properties).size !== properties.length) return body;
  return [...declarations].sort().join(';');
}

/**
 * Picks the definition most boards use. Each board counts once per definition. Returns {winner, count, tie, divergence}.
 * A tie keeps the shortest, then the first sorted definition, and is flagged so callers can decline to emit it.
 */
function vote(name, uses) {
  const groups = new Map();
  for (const {board, value} of uses) {
    const key = canonicalBody(value);
    const group = groups.get(key) || {boards: new Set(), raw: new Map()};
    group.boards.add(board);
    group.raw.set(value, (group.raw.get(value) || 0) + 1);
    groups.set(key, group);
  }
  const ranked = [...groups.entries()].sort((a, b) => b[1].boards.size - a[1].boards.size || a[0].length - b[0].length || (a[0] < b[0] ? -1 : 1));
  const top = ranked[0][1];
  const winner = [...top.raw.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
  const tie = ranked.length > 1 && ranked[1][1].boards.size === top.boards.size;
  const divergence = ranked.length > 1 ? {name, tie, variants: ranked.map(([value, group]) => ({value, boards: [...group.boards].sort()}))} : null;
  return {winner, count: top.boards.size, tie, divergence};
}

export function buildBoardSystem({boardsDir = path.join(root, 'design/material-polish-2026-12/project')} = {}) {
  const files = fs.readdirSync(boardsDir).filter(name => name.endsWith('.dc.html')).sort();
  if (!files.length) throw new Error(`No boards found in ${boardsDir}`);
  const boards = files.map(name => {
    // Match the stored text even on hosts that check out CRLF files.
    const source = fs.readFileSync(path.join(boardsDir, name), 'utf8').replaceAll('\r\n', '\n');
    return {name: name.replace(/\.dc\.html$/, ''), hash: crypto.createHash('sha256').update(source).digest('hex'), ...readBoard(source)};
  });

  const divergences = [];
  // Shared rules, keyframes and motion rules.
  const ruleUses = new Map(), keyframeUses = new Map(), motionUses = new Map();
  const easingCounts = new Map();
  for (const board of boards) {
    for (const block of board.blocks) {
      const keyframe = block.prelude.match(/^@keyframes ([\w-]+)$/);
      if (keyframe) keyframeUses.set(keyframe[1], [...(keyframeUses.get(keyframe[1]) || []), {board: board.name, value: block.body}]);
      else if (MOTION_SELECTORS.includes(block.prelude) || block.prelude === REDUCED_MEDIA) motionUses.set(block.prelude, [...(motionUses.get(block.prelude) || []), {board: board.name, value: block.body}]);
      else if (isSharedRule(block.prelude)) ruleUses.set(block.prelude, [...(ruleUses.get(block.prelude) || []), {board: board.name, value: block.body}]);
      for (const match of block.body.matchAll(/cubic-bezier\(([^)]*)\)/g)) easingCounts.set(match[1], (easingCounts.get(match[1]) || 0) + 1);
    }
  }
  const rules = [...ruleUses.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([prelude, uses]) => {
    const result = vote(`rule ${prelude}`, uses);
    if (result.divergence) divergences.push(result.divergence);
    return {prelude, body: result.winner};
  });
  const keyframes = [...keyframeUses.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).flatMap(([name, uses]) => {
    const result = vote(`@keyframes ${name}`, uses);
    if (result.divergence) divergences.push(result.divergence);
    // A keyframe is shared only when at least two boards use the winning definition and no other definition ties it.
    return result.count >= 2 && !result.tie ? [{name, body: result.winner}] : [];
  });
  const motion = MOTION_SELECTORS.concat(REDUCED_MEDIA).map(prelude => {
    const uses = motionUses.get(prelude);
    if (!uses) throw new Error(`No board defines the motion rule ${prelude}`);
    const result = vote(`motion ${prelude}`, uses);
    if (result.divergence) divergences.push(result.divergence);
    return {prelude, body: result.winner};
  });

  // Colour tokens.
  const accent = vote('accent default', boards.filter(board => board.accent).map(board => ({board: board.name, value: board.accent.toLowerCase()})));
  if (accent.divergence) divergences.push(accent.divergence);
  const tokenSets = {};
  for (const mode of ['light', 'dark']) {
    tokenSets[mode] = {};
    const withMaps = boards.filter(board => board[mode]);
    if (!withMaps.length) throw new Error('No board declares the th() token maps');
    for (const token of TOKEN_NAMES) {
      const uses = withMaps.filter(board => board[mode][token] !== undefined).map(board => ({board: board.name, value: board[mode][token]}));
      if (!uses.length) throw new Error(`No board declares the ${mode} token ${token}`);
      const result = vote(`${mode} token ${token}`, uses);
      if (result.divergence) divergences.push(result.divergence);
      tokenSets[mode][token] = tokenToCss(result.winner);
    }
    const missing = withMaps.filter(board => TOKEN_NAMES.some(token => board[mode][token] === undefined));
    for (const board of missing) divergences.push({name: `${mode} token map`, variants: [{value: 'missing tokens', boards: [board.name]}]});
  }

  // Values read from the winning shared rules, exposed as tokens so app CSS can use them without the classes.
  const ruleBody = prelude => rules.find(rule => rule.prelude === prelude)?.body || '';
  const declaration = (body, property) => (body.match(new RegExp(`(?:^|;)${property}:([^;]+)`)) || [])[1];
  const focus = ruleBody(':focus-visible');
  const outline = declaration(focus, 'outline'), outlineOffset = declaration(focus, 'outline-offset');
  if (!outline || !outlineOffset) throw new Error('The boards do not define a :focus-visible outline and offset');
  const shapes = {
    control: declaration(ruleBody('.bf,.bt,.bo,.bx'), 'border-radius'),
    card: declaration(ruleBody('.cd'), 'border-radius'),
    chip: declaration(ruleBody('.ch'), 'border-radius'),
    switch: declaration(ruleBody('.sw .tr') || ruleBody('.sw'), 'border-radius')
  };
  const sizes = {control: declaration(ruleBody('.bf,.bt,.bo,.bx'), 'height'), chip: declaration(ruleBody('.ch'), 'height')};
  const easings = Object.entries(EASINGS).filter(([curve]) => easingCounts.has(curve));

  const keyframeNames = new Set(keyframes.map(frame => frame.name));
  const renameAnimations = text => text.replace(/(animation(?:-name)?:)([^;}]+)/g, (match, property, value) =>
    property + value.split(',').map(part => part.replace(/\b([a-z][\w-]*)\b/g, name => keyframeNames.has(name) ? `board-${name}` : name)).join(','));
  const easingNames = new Map(easings);
  const tokenizeEasing = text => text.replace(/cubic-bezier\(([^)]*)\)/g, (match, curve) => easingNames.has(curve) ? `var(--board-ease-${easingNames.get(curve)})` : match);
  const transform = text => tokenizeEasing(renameAnimations(renameTokens(renameClasses(text))));
  const boardScope = SHARED_CLASSES.map(name => `.board-${name}`).join(',');
  const scoped = selector => selector.split(',').map(part => part.trim()).map(part => {
    const prefix = part.replace(/\s*\*(::before|::after)?$/, '');
    const pseudo = part.match(/\*(::before|::after)?$/)?.[1] || '';
    const lead = prefix ? `${prefix} ` : '';
    return `${lead}:is(${boardScope})${pseudo},${lead}:is(${boardScope}) *${pseudo}`;
  }).join(',');

  const lines = [];
  lines.push('/* GENERATED FILE. DO NOT EDIT. */');
  lines.push('/* Built by scripts/build-board-system.mjs from the design boards in design/material-polish-2026-12/project.');
  lines.push('   Change a board, then run: node scripts/build-board-system.mjs. The build and the tests run it with --check.');
  lines.push('   Tokens use the --board- prefix and control classes the board- prefix. Later app stylesheets may override them');
  lines.push('   deliberately; this file is loaded first.');
  if (divergences.length) {
    lines.push('');
    lines.push(`   Board divergences (${divergences.length}); the definition most boards use was taken:`);
    for (const divergence of divergences) lines.push(`   - ${divergence.name}${divergence.tie ? ' (tie, not emitted when a keyframe)' : ''}: ${divergence.variants.map(variant => `${variant.boards.length} board${variant.boards.length === 1 ? '' : 's'}${variant.boards.length <= 3 ? ` (${variant.boards.join(', ')})` : ''}`).join(' vs ')}`);
  }
  lines.push('');
  lines.push(`   Source boards (${boards.length}), SHA-256:`);
  for (const board of boards) lines.push(`   ${board.hash} ${board.name}.dc.html`);
  lines.push('*/');
  lines.push('');
  lines.push('/* Colour tokens. The accent stays live: the formula is evaluated in CSS, so the personal accent drives it. */');
  const tokenBlock = set => TOKEN_NAMES.map(token => `  --board-${token}:${set[token]};`).join('\n');
  lines.push(`:root{\n  --board-accent:${accent.winner};\n${tokenBlock(tokenSets.light)}\n}`);
  lines.push(`:root[data-theme=dark]{\n${tokenBlock(tokenSets.dark)}\n}`);
  lines.push('/* The personal accent from Settings replaces the board default accent; the board formula derives every role from it. */');
  lines.push(':root[data-local-accent]{--board-accent:var(--local-ux-accent-light-primary)}');
  lines.push('');
  lines.push('/* Focus, shape, size and motion tokens read from the shared board rules. */');
  lines.push(':root{');
  lines.push(`  --board-focus-ring:${renameTokens(outline)};`);
  lines.push(`  --board-focus-offset:${outlineOffset};`);
  for (const [name, value] of Object.entries(shapes)) if (value) lines.push(`  --board-shape-${name}:${value};`);
  for (const [name, value] of Object.entries(sizes)) if (value) lines.push(`  --board-size-${name}:${value};`);
  for (const [curve, name] of easings) lines.push(`  --board-ease-${name}:cubic-bezier(${curve});`);
  lines.push('}');
  lines.push('');
  lines.push('/* Material system tokens follow the board tokens, so md-* components render with board values. */');
  lines.push(`:root{\n${Object.entries(SYSTEM_COLOR_MAP).map(([role, token]) => `  --md-sys-color-${role}:var(--board-${token});`).join('\n')}`);
  if (shapes.control) lines.push(`  --md-filled-button-container-shape:${shapes.control};--md-filled-tonal-button-container-shape:${shapes.control};--md-outlined-button-container-shape:${shapes.control};--md-text-button-container-shape:${shapes.control};`);
  if (sizes.control) lines.push(`  --md-filled-button-container-height:${sizes.control};--md-filled-tonal-button-container-height:${sizes.control};--md-outlined-button-container-height:${sizes.control};--md-text-button-container-height:${sizes.control};`);
  lines.push('}');
  lines.push('');
  lines.push('/* Shared control classes. */');
  for (const rule of rules) lines.push(`${transform(rule.prelude)}{${transform(rule.body)}}`);
  lines.push('');
  lines.push('/* Shared keyframes. */');
  for (const frame of keyframes) lines.push(`@keyframes board-${frame.name}{${frame.body}}`);
  lines.push('');
  lines.push('/* Motion rules, scoped to board controls so the app keeps its own motion handling everywhere else. */');
  for (const rule of motion) {
    if (rule.prelude === REDUCED_MEDIA) {
      const inner = parseBlocks(rule.body).map(block => `${scoped(block.prelude)}{${transform(block.body)}}`).join('');
      lines.push(`${REDUCED_MEDIA}{${inner}}`);
    } else lines.push(`${scoped(rule.prelude)}{${transform(rule.body)}}`);
  }
  lines.push('');
  return {css: lines.join('\n'), divergences, boards, rules, keyframes, tokens: tokenSets};
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const option = (name, fallback) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : fallback; };
  const boardsDir = path.resolve(option('--boards', path.join(root, 'design/material-polish-2026-12/project')));
  const out = path.resolve(option('--out', path.join(root, 'src/renderer/board-system.css')));
  const quiet = args.includes('--quiet');
  try {
    const result = buildBoardSystem({boardsDir});
    if (!quiet && result.divergences.length) {
      console.log(`Board divergences: ${result.divergences.length} (the definition most boards use was taken)`);
      for (const divergence of result.divergences) {
        console.log(`  ${divergence.name}${divergence.tie ? ' (tie)' : ''}`);
        for (const variant of divergence.variants) console.log(`    ${variant.boards.length} board(s): ${variant.boards.join(', ')}\n      ${variant.value.slice(0, 220)}`);
      }
    }
    if (args.includes('--check')) {
      const current = fs.existsSync(out) ? fs.readFileSync(out, 'utf8').replaceAll('\r\n', '\n') : '';
      if (current !== result.css) {
        console.error(`${path.relative(root, out)} is stale against the boards in ${path.relative(root, boardsDir)}. Run: node scripts/build-board-system.mjs`);
        process.exit(1);
      }
      if (!quiet) console.log(`${path.relative(root, out)} is current with ${result.boards.length} boards.`);
    } else {
      fs.writeFileSync(out, result.css);
      if (!quiet) console.log(`Wrote ${path.relative(root, out)} from ${result.boards.length} boards: ${result.rules.length} rules, ${result.keyframes.length} keyframes.`);
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
