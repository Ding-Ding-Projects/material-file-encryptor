// One shortcut registry for the whole app (ui-contract: "Right-click menus show their keyboard shortcuts").
// A binding is registered once, with its keys, its scope and the code it runs. The same record feeds the key handler
// and every label a menu, the menu bar or the command palette shows, so a displayed shortcut cannot drift away from
// the one that actually works. An item with no registered binding shows no shortcut.

const MODIFIER_ALIASES = Object.freeze({
  ctrl: 'ctrl', control: 'ctrl', ctl: 'ctrl', strg: 'ctrl',
  alt: 'alt', option: 'alt', opt: 'alt',
  shift: 'shift',
  meta: 'meta', cmd: 'meta', command: 'meta', win: 'meta', windows: 'meta', super: 'meta'
});

const KEY_ALIASES = Object.freeze({
  esc: 'Escape', escape: 'Escape', del: 'Delete', delete: 'Delete', ins: 'Insert', insert: 'Insert',
  enter: 'Enter', return: 'Enter', tab: 'Tab', space: ' ', spacebar: ' ', backspace: 'Backspace',
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
  arrowup: 'ArrowUp', arrowdown: 'ArrowDown', arrowleft: 'ArrowLeft', arrowright: 'ArrowRight',
  pgup: 'PageUp', pageup: 'PageUp', 'page up': 'PageUp', pgdn: 'PageDown', pagedown: 'PageDown', 'page down': 'PageDown',
  home: 'Home', end: 'End', menu: 'ContextMenu', contextmenu: 'ContextMenu', apps: 'ContextMenu',
  plus: '+', minus: '-', comma: ',', period: '.'
});

// Physical key codes used when a layout changes event.key (for example Alt+Shift on some layouts).
const CODE_FOR_KEY = Object.freeze({
  '[': 'BracketLeft', ']': 'BracketRight', ';': 'Semicolon', "'": 'Quote', ',': 'Comma', '.': 'Period', '/': 'Slash',
  '\\': 'Backslash', '-': 'Minus', '=': 'Equal', '`': 'Backquote', ' ': 'Space'
});

const WINDOWS_KEY_NAMES = Object.freeze({
  ' ': 'Space', Escape: 'Esc', Delete: 'Del', Insert: 'Ins', PageUp: 'PgUp', PageDown: 'PgDn', ContextMenu: 'Menu',
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Backspace: 'Backspace'
});
const MAC_KEY_NAMES = Object.freeze({
  ' ': 'Space', Escape: '⎋', Delete: '⌦', Backspace: '⌫', Enter: '↩', Tab: '⇥', PageUp: '⇞', PageDown: '⇟',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Home: '↖', End: '↘', ContextMenu: 'Menu'
});

function normalizeKey(raw) {
  const text = String(raw ?? '');
  if (!text) return '';
  const alias = KEY_ALIASES[text.toLowerCase()];
  if (alias) return alias;
  if (/^f([1-9]|1[0-9]|2[0-4])$/i.test(text)) return text.toUpperCase();
  if (/^key[a-z]$/i.test(text)) return text.slice(3).toUpperCase();
  if (/^digit[0-9]$/i.test(text)) return text.slice(5);
  if (text.length === 1) return text.toUpperCase();
  return text[0].toUpperCase() + text.slice(1);
}

/**
 * Parses "Ctrl+Shift+F", "Control+t", "Alt+Shift+Page Down", "Ctrl++" or "Shift+F10".
 * Returns {ctrl, alt, shift, meta, key} or null when the text names no key.
 */
export function parseShortcut(text) {
  if (text && typeof text === 'object' && 'key' in text) return normalizeSpec(text);
  const source = String(text ?? '').trim();
  if (!source) return null;
  const parts = [];
  let current = '';
  for (let index = 0; index < source.length; index++) {
    const char = source[index];
    // A "+" right after a separator, or at the very end, is the plus key itself.
    if (char === '+' && current.trim() !== '') { parts.push(current.trim()); current = ''; continue; }
    current += char;
  }
  if (current.trim() !== '' || current === ' ') parts.push(current.trim() || ' ');
  const spec = { ctrl: false, alt: false, shift: false, meta: false, key: '' };
  for (const part of parts) {
    const modifier = MODIFIER_ALIASES[part.toLowerCase()];
    if (modifier && !spec.key) { spec[modifier] = true; continue; }
    if (spec.key) return null;
    spec.key = normalizeKey(part);
  }
  return spec.key ? spec : null;
}

function normalizeSpec(spec) {
  const key = normalizeKey(spec.key);
  return key ? { ctrl: !!spec.ctrl, alt: !!spec.alt, shift: !!spec.shift, meta: !!spec.meta, key } : null;
}

/** The ARIA form (aria-keyshortcuts): modifiers first, full names, one "+" between parts. */
export function canonicalShortcut(input) {
  const spec = parseShortcut(input);
  if (!spec) return '';
  const key = spec.key === ' ' ? 'Space' : spec.key === '+' ? 'Plus' : spec.key;
  return [spec.ctrl && 'Control', spec.alt && 'Alt', spec.shift && 'Shift', spec.meta && 'Meta', key].filter(Boolean).join('+');
}

export function detectPlatform(nav = globalThis.navigator) {
  const text = String(nav?.userAgentData?.platform || nav?.platform || nav?.userAgent || '');
  if (/mac|iphone|ipad/i.test(text)) return 'mac';
  if (/linux|x11|cros/i.test(text)) return 'linux';
  return 'windows';
}

/** The platform's own notation: "Ctrl+Shift+F" on Windows and Linux, "⌃⇧F" on macOS. */
export function formatShortcut(input, platform = detectPlatform()) {
  const spec = parseShortcut(input);
  if (!spec) return '';
  if (platform === 'mac') {
    return [spec.ctrl && '⌃', spec.alt && '⌥', spec.shift && '⇧', spec.meta && '⌘'].filter(Boolean).join('') + (MAC_KEY_NAMES[spec.key] || spec.key);
  }
  const key = WINDOWS_KEY_NAMES[spec.key] || spec.key;
  return [spec.ctrl && 'Ctrl', spec.alt && 'Alt', spec.shift && 'Shift', spec.meta && 'Win', key].filter(Boolean).join('+');
}

/** True when a keyboard event presses exactly this shortcut. Falls back to the physical key code for punctuation. */
export function eventMatchesShortcut(input, event) {
  const spec = parseShortcut(input);
  if (!spec || !event) return false;
  if (!!event.ctrlKey !== spec.ctrl || !!event.altKey !== spec.alt || !!event.metaKey !== spec.meta) return false;
  const key = normalizeKey(event.key);
  // Shift changes the printed character of punctuation, so Shift is compared only for keys it does not rewrite.
  const shiftSensitive = !(spec.key.length === 1 && !/[A-Z0-9]/.test(spec.key));
  if (shiftSensitive && !!event.shiftKey !== spec.shift) return false;
  if (key === spec.key) return true;
  const code = String(event.code || '');
  if (/^[A-Z]$/.test(spec.key)) return code === 'Key' + spec.key;
  if (/^[0-9]$/.test(spec.key)) return code === 'Digit' + spec.key;
  return CODE_FOR_KEY[spec.key] ? code === CODE_FOR_KEY[spec.key] : false;
}

const isEditable = event => (event?.composedPath?.() || [event?.target]).some(node => {
  if (!node || node.nodeType !== 1) return false;
  const tag = String(node.localName || '').toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'md-outlined-text-field' || node.isContentEditable === true || node.getAttribute?.('contenteditable') === 'true';
});

/**
 * Creates a registry. Bindings: {id, keys, scope='global', label?, when?, run?, allowInText=false}.
 * `keys` is one shortcut or a list; the first is the one menus display.
 */
export function createShortcutRegistry({ platform } = {}) {
  const bindings = new Map();
  const listeners = new Set();
  const notify = () => { for (const listener of listeners) { try { listener(); } catch {} } };
  const scopesOverlap = (a, b) => a === b || a === 'global' || b === 'global';
  const active = (binding, scope) => {
    if (scope && !scopesOverlap(binding.scope, scope)) return false;
    if (typeof binding.when === 'function') { try { return binding.when() !== false; } catch { return false; } }
    return true;
  };
  const registry = {
    get platform() { return platform || detectPlatform(); },
    register(input) {
      const id = String(input?.id || '');
      if (!id) throw new TypeError('A shortcut needs a stable id.');
      const keys = (Array.isArray(input.keys) ? input.keys : [input.keys]).map(parseShortcut).filter(Boolean);
      if (!keys.length) throw new TypeError(`Shortcut ${id} names no key.`);
      const scope = String(input.scope || 'global');
      for (const other of bindings.values()) {
        if (other.id === id || !scopesOverlap(other.scope, scope) || input.allowShared || other.allowShared) continue;
        const clash = keys.find(key => other.keys.some(existing => canonicalShortcut(existing) === canonicalShortcut(key)));
        if (clash) throw new Error(`Shortcut ${canonicalShortcut(clash)} is already used by ${other.id} in scope ${other.scope}.`);
      }
      const previous = bindings.get(id);
      const binding = { id, keys, scope, label: input.label || previous?.label || null, when: input.when, run: input.run || previous?.run || null, allowInText: input.allowInText === true, allowShared: input.allowShared === true };
      bindings.set(id, binding);
      notify();
      return () => { if (bindings.get(id) === binding) { bindings.delete(id); notify(); } };
    },
    /** Attaches the code a registered shortcut runs, keeping its keys. Returns a function that detaches it. */
    bind(id, run) {
      const binding = bindings.get(id);
      if (!binding) throw new Error(`Shortcut ${id} is not registered.`);
      binding.run = run;
      notify();
      return () => { if (binding.run === run) { binding.run = null; notify(); } };
    },
    get(id) { const binding = bindings.get(id); return binding ? { ...binding, keys: binding.keys.slice() } : null; },
    list() { return [...bindings.values()].map(binding => ({ ...binding, keys: binding.keys.slice() })); },
    /** The binding for this id when it works in the given scope, else null. */
    lookup(id, { scope } = {}) { const binding = bindings.get(id); return binding && active(binding, scope) ? binding : null; },
    /** The registered binding, if any, that a written shortcut refers to in this scope. */
    findByKeys(input, { scope } = {}) {
      const wanted = canonicalShortcut(input);
      if (!wanted) return null;
      for (const binding of bindings.values()) if (active(binding, scope) && binding.keys.some(key => canonicalShortcut(key) === wanted)) return binding;
      return null;
    },
    label(id, context = {}) { const binding = registry.lookup(id, context); return binding ? formatShortcut(binding.keys[0], context.platform || registry.platform) : ''; },
    aria(id, context = {}) { const binding = registry.lookup(id, context); return binding ? binding.keys.map(canonicalShortcut).join(' ') : ''; },
    /** The binding an event presses, most specific scope first. */
    match(event, { scopes = ['global'] } = {}) {
      const ordered = [...scopes].reverse();
      for (const scope of ordered) {
        for (const binding of bindings.values()) {
          if (binding.scope !== scope) continue;
          if (!active(binding, scope)) continue;
          if (!binding.allowInText && isEditable(event) && !binding.keys.some(key => key.ctrl || key.meta || key.alt || /^F\d+$/.test(key.key) || key.key === 'ContextMenu')) continue;
          if (binding.keys.some(key => eventMatchesShortcut(key, event))) return binding;
        }
      }
      return null;
    },
    /** Runs the binding an event presses. Returns true when one ran. */
    dispatch(event, options) {
      if (event?.defaultPrevented) return false;
      const binding = registry.match(event, options);
      if (!binding?.run) return false;
      event.preventDefault?.();
      Promise.resolve().then(() => binding.run(event)).catch(error => { try { console.error(error); } catch {} });
      return true;
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    /** Every pair of bindings that would fire on the same keys in the same scope. Empty when the registry is sound. */
    conflicts() {
      const out = [];
      const all = [...bindings.values()];
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j];
        if (!scopesOverlap(a.scope, b.scope) || a.allowShared || b.allowShared) continue;
        for (const key of a.keys) if (b.keys.some(other => canonicalShortcut(other) === canonicalShortcut(key))) out.push({ keys: canonicalShortcut(key), ids: [a.id, b.id] });
      }
      return out;
    }
  };
  return registry;
}

/** The app's one registry. */
export const shortcutRegistry = createShortcutRegistry();

// Bindings the shared surface owns or that the shell binds at start-up. Owners attach their code with
// shortcutRegistry.bind(id, run); until then a binding is shown only where its own handler already exists.
export const CORE_SHORTCUTS = Object.freeze([
  { id: 'palette.open', keys: 'Ctrl+Shift+F', label: { en: 'Command palette', yue: '指令面板' }, allowInText: true },
  { id: 'tab.new', keys: 'Ctrl+T', label: { en: 'New tab', yue: '新分頁' }, allowInText: true },
  { id: 'tab.restore', keys: 'Ctrl+Shift+T', label: { en: 'Restore closed tab', yue: '還原已關閉分頁' }, allowInText: true },
  { id: 'tab.close', keys: 'Ctrl+W', label: { en: 'Close tab', yue: '關閉分頁' }, allowInText: true },
  { id: 'app.quit', keys: 'Ctrl+Q', label: { en: 'Quit', yue: '結束' }, allowInText: true },
  { id: 'appearance.edit', keys: 'Ctrl+Alt+A', label: { en: 'Edit appearance…', yue: '編輯外觀…' }, allowInText: true },
  { id: 'menu.context', keys: ['Shift+F10', 'ContextMenu'], label: { en: 'Open the context menu', yue: '打開右鍵選單' }, allowInText: true },
  { id: 'item.activate', keys: 'Enter', label: { en: 'Activate the focused item', yue: '啟用焦點項目' }, scope: 'focused-item', allowShared: true },
  { id: 'text.cut', keys: 'Ctrl+X', scope: 'text', label: { en: 'Cut', yue: '剪下' }, allowInText: true },
  { id: 'text.copy', keys: 'Ctrl+C', scope: 'text', label: { en: 'Copy', yue: '複製' }, allowInText: true, allowShared: true },
  { id: 'text.paste', keys: 'Ctrl+V', scope: 'text', label: { en: 'Paste', yue: '貼上' }, allowInText: true },
  { id: 'text.select-all', keys: 'Ctrl+A', scope: 'text', label: { en: 'Select all', yue: '全選' }, allowInText: true },
  { id: 'text.undo', keys: 'Ctrl+Z', scope: 'text', label: { en: 'Undo', yue: '復原' }, allowInText: true },
  { id: 'text.redo', keys: 'Ctrl+Y', scope: 'text', label: { en: 'Redo', yue: '重做' }, allowInText: true }
]);
for (const binding of CORE_SHORTCUTS) shortcutRegistry.register(binding);

/** Registers several bindings at once and returns one function that removes them all. */
export function registerShortcuts(list, registry = shortcutRegistry) {
  const disposers = list.map(binding => registry.register(binding));
  return () => { for (const dispose of disposers) dispose(); };
}

/**
 * The shortcut a menu row shows. `item.shortcutId` names a registered binding; a written `item.shortcut` is matched
 * to the registered binding with the same keys. Returns {label, aria, source} where source is 'registry' or
 * 'declared' (written on the item but not registered yet, reported by auditMenuShortcuts), or null for none.
 */
export function menuShortcut(item, { registry = shortcutRegistry, scope, platform } = {}) {
  if (!item) return null;
  const where = platform || registry.platform;
  if (item.shortcutId) {
    const binding = registry.lookup(item.shortcutId, { scope });
    return binding ? { label: formatShortcut(binding.keys[0], where), aria: binding.keys.map(canonicalShortcut).join(' '), source: 'registry', id: binding.id } : null;
  }
  if (!item.shortcut) return null;
  const spec = parseShortcut(item.shortcut);
  if (!spec) return null;
  const binding = registry.findByKeys(spec, { scope });
  if (binding) return { label: formatShortcut(spec, where), aria: canonicalShortcut(spec), source: 'registry', id: binding.id };
  return { label: formatShortcut(spec, where), aria: canonicalShortcut(spec), source: 'declared', id: null };
}

/** Compares what a menu would display with what is registered. Every entry in the result is drift to fix. */
export function auditMenuShortcuts(items, { registry = shortcutRegistry, scope } = {}) {
  const findings = [];
  for (const item of items || []) {
    const label = typeof item?.label === 'object' ? item.label.en : item?.label;
    if (item?.shortcutId && !registry.lookup(item.shortcutId, { scope })) findings.push({ id: item.id || label, problem: 'unregistered-id', shortcutId: item.shortcutId });
    else if (item?.shortcut && !item.shortcutId) {
      if (!parseShortcut(item.shortcut)) findings.push({ id: item.id || label, problem: 'unparseable', shortcut: item.shortcut });
      else if (!registry.findByKeys(item.shortcut, { scope })) findings.push({ id: item.id || label, problem: 'not-registered', shortcut: canonicalShortcut(item.shortcut) });
    }
  }
  return findings;
}
