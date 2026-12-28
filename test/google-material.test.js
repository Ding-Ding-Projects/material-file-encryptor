import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { AREAS, areaOf, areaTarget, availableAreas } from '../src/renderer/features/shell/areas.js';
import { loadSettings, DEFAULT_SETTINGS } from '../src/renderer/preferences.js';
import { pickImportant, markImportantButtons, VIEW_SELECTOR } from '../src/renderer/features/shell/important-button.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const css = read('src/renderer/features/shell/google-material.css');

// A small tree that supports the selectors the module uses.
function node(tag, attrs = {}, children = []) {
  const n = { tag, attrs: { ...attrs }, children, parent: null, hidden: Boolean(attrs.hidden), disabled: Boolean(attrs.disabled),
    getAttribute: k => (k in n.attrs ? String(n.attrs[k]) : null),
    setAttribute: (k, v) => { n.attrs[k] = v; }, removeAttribute: k => { delete n.attrs[k]; },
    matches: sel => sel.split(',').some(part => matchOne(n, part.trim())),
    closest: sel => { for (let at = n; at; at = at.parent) if (at.matches(sel)) return at; return null; },
    querySelectorAll: sel => { const out = []; const walk = x => { for (const c of x.children) { if (c.matches(sel)) out.push(c); walk(c); } }; walk(n); return out; } };
  for (const c of children) c.parent = n;
  return n;
}
function matchOne(n, sel) {
  if (sel === '[hidden]') return n.hidden;
  if (sel === 'dialog[open]') return n.tag === 'dialog' && 'open' in n.attrs;
  if (sel === '#unlock-card') return n.attrs.id === 'unlock-card';
  if (sel === 'mfe-content-panel.view:not([hidden])') return n.tag === 'mfe-content-panel' && !n.hidden;
  if (sel.startsWith('[') && sel.endsWith(']')) return sel.slice(1, -1) in n.attrs;
  if (sel.startsWith('.')) return (n.attrs.class || '').split(' ').includes(sel.slice(1));
  return n.tag === sel;
}

test('the Material layer loads after every other look stylesheet, with only Plain mode after it', () => {
  const html = read('src/renderer/index.html');
  const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m => m[1]);
  // Plain mode replaces the whole look when switched on, so it is the one sheet allowed after it.
  assert.equal(links.at(-1), 'features/shell/plain-mode.css');
  assert.equal(links.at(-2), 'features/shell/google-material.css');
});

test('glass yields to every accessibility and comfort setting', () => {
  assert.match(css, /@media not \(\(prefers-reduced-transparency:reduce\) or \(forced-colors:active\) or \(prefers-contrast:more\)\)/);
  const glassRules = css.match(/:root\[data-glass=on\][^{]*\{/g);
  assert.ok(glassRules.length >= 1);
  for (const rule of glassRules) {
    assert.match(rule, /:not\(\[data-low-stimulation=true\]\)/, rule);
    assert.match(rule, /:not\(\[data-contrast=high\]\)/, rule);
  }
  assert.doesNotMatch(css, /url\(\s*['"]?https?:/, 'no network assets');
});

test('the important button shine stops under motion off, reduced motion and Low stimulation', () => {
  for (const rule of css.match(/\[data-important-button\][^{]*\{/g).filter(r => r.startsWith(':root'))) {
    assert.match(rule, /:not\(\[data-motion=off\]\):not\(\[data-motion=reduced\]\):not\(\[data-low-stimulation=true\]\)/, rule);
  }
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{\[data-important-button\],\[data-important-button\]::after\{animation:none!important\}\}/);
});

test('exactly one important button per view, never a disabled or danger one', () => {
  const save = node('md-filled-button'), other = node('md-filled-button'), tonal = node('md-filled-tonal-button');
  const panel = node('mfe-content-panel', { class: 'view' }, [tonal, save, other]);
  const off = node('md-filled-button', { disabled: true }), danger = node('md-filled-button', { 'data-danger': '' }), ok = node('md-filled-button');
  const dialog = node('dialog', { open: '' }, [off, danger, ok]);
  const hiddenPanel = node('mfe-content-panel', { class: 'view', hidden: true }, [node('md-filled-button')]);
  const root = node('body', {}, [panel, dialog, hiddenPanel]);
  const marked = markImportantButtons(root);
  assert.deepEqual(marked, [save, ok]);
  assert.equal(other.getAttribute('data-important-button'), null);
  assert.equal(root.querySelectorAll('[data-important-button]').length, 2);
});

test('an explicit main action wins, and a lost mark is cleared (red when removed)', () => {
  const first = node('md-filled-button'), main = node('md-outlined-button', { 'data-main-action': '' });
  const view = node('mfe-content-panel', { class: 'view' }, [first, main]);
  const root = node('body', {}, [view]);
  assert.equal(pickImportant(view), main);
  markImportantButtons(root);
  assert.equal(main.getAttribute('data-important-button'), '');
  main.setAttribute('aria-disabled', 'true');
  markImportantButtons(root);
  assert.equal(main.getAttribute('data-important-button'), null);
  assert.equal(first.getAttribute('data-important-button'), '');
  assert.ok(VIEW_SELECTOR.includes('dialog[open]'));
});

test('the drawer lists every page under its Area and starts closed beside the Areas rail', () => {
  const nav = read('src/renderer/features/shell/navigation.js');
  assert.match(nav, /const AREAS=\[\['Tools','工具',\[/);
  for (const id of ['converter', 'base64-tools', 'quicktype', 'live-charts', 'screen-recording', 'drawing', 'installer-builder', 'site-builder', 'api-machine', 'server-manager', 'extensions', 'virtual-disks', 'vm-manager', 'ollama', 'confusion', 'status', 'file-hosting', 'browser-pairing', 'details', 'onboarding', 'workflow', 'dimsum']) assert.ok(nav.includes(`'${id}'`), id);
  assert.match(nav, /'Keep safe','保護'/);
});

test('every page belongs to one Area and an unknown page is still reachable', () => {
  const pages = AREAS.flatMap(area => area.pages);
  assert.equal(new Set(pages).size, pages.length, 'no page sits in two Areas');
  assert.equal(AREAS.length, 9);
  const shown = availableAreas(id => pages.includes(id) || id === 'from-extension', ['from-extension']);
  assert.ok(shown.find(area => area.id === areaOf('from-extension')).pages.includes('from-extension'));
  assert.equal(availableAreas(() => false).map(area => area.id).join(), 'home', 'an Area with no page is not drawn');
  const drives = AREAS.find(area => area.id === 'drives');
  assert.equal(areaTarget(drives, new Map([['drives', 'history']])), 'history');
  assert.equal(areaTarget(drives, new Map([['drives', 'settings']])), 'drive');
});

// Every surface colour is a Material role, and only surfaces that float for a while may blur what is behind them.
const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
const FLOATING = ['.disabled-explainer', '.action-queue', '.drumroll-card'];
function blurred(source) {
  return [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , body]) => /backdrop-filter\s*:\s*(?!none)/.test(body)).flatMap(([, selectors]) => selectors.split(',').map(item => item.trim()));
}
test('only floating surfaces blur, in every stylesheet and page sheet of the app', () => {
  assert.deepEqual(blurred(bare).sort(), [...FLOATING].sort());
  const walk = dir => readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`]);
  const others = walk('src/renderer').filter(path => /\.(css|js)$/.test(path) && !path.endsWith('google-material.css'));
  for (const path of others) assert.doesNotMatch(read(path).replaceAll('backdrop-filter:none', '').replaceAll('backdrop-filter: none', ''), /backdrop-filter\s*:/, path);
  assert.match(read('src/shared/surface/menu-board-style.js'), /\.items\{-webkit-backdrop-filter:var\(--glass-blur,none\)/);
  // The guard itself: a card or a page that turns to glass is found.
  assert.deepEqual(blurred('.settings-section{backdrop-filter:blur(8px)}'), ['.settings-section']);
});
test('resting surfaces take their colour from Material roles, with no gradient or colour light behind them', () => {
  const rules = bare.replace(/:root(?:\[[^\]]*\])*\{[^{}]*\}/g, '');
  for (const [, selector, body] of rules.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (/important-button|drumroll|gm-|%/.test(selector)) continue;
    for (const [, value] of body.matchAll(/background(?:-color)?:([^;]+)/g)) {
      assert.doesNotMatch(value, /gradient|#[0-9a-f]{3,8}|rgba?\(/i, `${selector.trim()} uses ${value}`);
    }
  }
});
test('text keeps its contrast on every surface role, and on glass over the brightest and darkest content', () => {
  const token = (block, name) => block.match(new RegExp(`--board-${name}:(#[0-9a-f]{6})`))[1];
  const light = css.match(/:root\{--board-accent[^}]*\}/)[0], dark = css.match(/:root\[data-theme=dark\]\{[^}]*\}/)[0];
  const rgb = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
  const lum = color => { const [r, g, b] = color.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const over = (top, share, under) => top.map((value, index) => value * share + under[index] * (1 - share));
  // The clearest glass setting is 5: 96% - 5 x 4% = 76% of the solid role.
  const clearest = 0.76;
  for (const block of [light, dark]) {
    for (const surface of ['bg', 'scl', 'sc', 'sch', 'schh']) for (const text of ['on', 'onv']) assert.ok(ratio(rgb(token(block, text)), rgb(token(block, surface))) >= 4.5, `${text} on ${surface}`);
    for (const [text, surface] of [['onp', 'p'], ['onpc', 'pc'], ['onsecc', 'secc'], ['onerrc', 'errc']]) assert.ok(ratio(rgb(token(block, text)), rgb(token(block, surface))) >= 4.5, `${text} on ${surface}`);
    for (const under of ['bg', 'on', 'p', 'pc']) assert.ok(ratio(rgb(token(block, 'on')), over(rgb(token(block, 'sc')), clearest, rgb(token(block, under)))) >= 4.5, `text on glass over ${under}`);
  }
});
test('glass falls back to the same solid role', () => {
  const base = css.match(/:root\{--board-accent[^}]*\}/)[0];
  assert.match(base, /--glass-blur:none;--glass-surface:var\(--md-sys-color-surface-container\)/);
  assert.equal(DEFAULT_SETTINGS.glass, true); assert.equal(DEFAULT_SETTINGS.glassAmount, 2);
  const saved = value => loadSettings({ getItem: () => JSON.stringify(value) });
  assert.equal(saved({ glass: false }).glass, false, 'a saved choice is kept');
  assert.equal(saved({ glass: 'yes' }).glass, true, 'an invalid value falls back to the default');
  assert.equal(saved({ glassAmount: 9 }).glassAmount, 2);
  const index = read('src/renderer/index.html');
  assert.match(index, /<md-switch id="glass-setting"[^>]*aria-label="Glass surfaces"/);
  assert.match(index, /<md-slider id="glassAmount-setting"[^>]*aria-label="Glass amount"/);
});
