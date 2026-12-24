import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pickImportant, markImportantButtons, VIEW_SELECTOR } from '../src/renderer/features/shell/important-button.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const css = read('src/renderer/features/shell/expressive-glass.css');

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

test('the expressive glass layer loads after every other look stylesheet, with only Plain mode after it', () => {
  const html = read('src/renderer/index.html');
  const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m => m[1]);
  // Plain mode replaces the whole look when switched on, so it is the one sheet allowed after the glass layer.
  assert.equal(links.at(-1), 'features/shell/plain-mode.css');
  assert.equal(links.at(-2), 'features/shell/expressive-glass.css');
});

test('expressive glass yields to every accessibility and comfort setting', () => {
  assert.match(css, /@media not \(\(prefers-reduced-transparency:reduce\) or \(forced-colors:active\) or \(prefers-contrast:more\)\)/);
  const glassRules = css.match(/:root\[data-glass=on\][^{]*\{/g);
  assert.ok(glassRules.length > 8);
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

test('the drawer lists every page under its Area and opens expanded by default', () => {
  const nav = read('src/renderer/features/shell/navigation.js');
  assert.match(nav, /const AREAS=\[\['Tools','工具',\[/);
  for (const id of ['converter', 'base64-tools', 'quicktype', 'live-charts', 'screen-recording', 'drawing', 'installer-builder', 'site-builder', 'api-machine', 'server-manager', 'extensions', 'virtual-disks', 'vm-manager', 'ollama', 'confusion', 'status', 'file-hosting', 'browser-pairing', 'details', 'onboarding', 'workflow', 'dimsum']) assert.ok(nav.includes(`'${id}'`), id);
  assert.match(nav, /let expanded=true;try\{expanded=store\?\.getItem\('mfe\.navigation\.expanded'\)!=='false';\}/);
  assert.match(nav, /'Keep safe','保護'/);
});
