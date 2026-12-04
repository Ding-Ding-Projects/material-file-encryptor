// One shortcut registry for the extension workspace and popup. The same rows register the key handlers and produce the
// labels shown in context menus, the command palette and keyboard help, so a displayed shortcut is always the one that
// works. A row with no binding shows nothing.
//
// Browser-reserved combinations (Ctrl+number, Ctrl+T, Ctrl+W, Ctrl+N, Ctrl+Shift+N, Ctrl+K in the address bar) are never
// used. Ctrl+K is not a palette shortcut anywhere: Ctrl+Shift+F is the one palette shortcut.

const SECTION_DIGITS = ['home', 'connection', 'personalization', 'changelog', 'notes', 'docs', 'support', 'dimsum', 'models', 'status'];
export const SECTION_NAMES = Object.freeze({home: ['Home', '主頁'], connection: ['Connection', '連線'], personalization: ['Personalization', '個人化'], changelog: ['Changelog', '更新記錄'], notes: ['Notes', '筆記'], docs: ['Documentation', '說明文件'], support: ['Support', '支援'], dimsum: ['Dim sum', '點心'], models: ['Models', '模型'], status: ['Status', '狀態'], publishing: ['Progress and publication', '進度同發佈'], servers: ['Servers', '伺服器']});

export const SHORTCUTS = Object.freeze([
  {id: 'palette.open', keys: {key: 'f', ctrl: true, shift: true}, label: ['Open the command palette', '打開指令面板'], scope: 'global'},
  {id: 'context.open', keys: {key: 'F10', shift: true}, alt: {key: 'ContextMenu'}, label: ['Open the context menu for the focused element', '打開焦點元素嘅右鍵選單'], scope: 'global'},
  {id: 'appearance.edit', keys: {key: 'a', ctrl: true, alt: true}, label: ['Edit appearance of the focused element', '編輯焦點元素嘅外觀'], scope: 'global'},
  {id: 'lock.element', keys: {key: 'l', ctrl: true, alt: true}, label: ['Lock the focused element', '鎖定焦點元素'], scope: 'global'},
  {id: 'accessibility.open', keys: {key: 'a', alt: true, shift: true}, label: ['Open accessibility tools', '打開無障礙工具'], scope: 'global'},
  {id: 'notifications.open', keys: {key: 'n', ctrl: true, alt: true}, label: ['Open the notification centre', '打開通知中心'], scope: 'global'},
  {id: 'tabs.search', keys: {key: 'e', ctrl: true, shift: true}, label: ['Search open tabs', '搜尋已開分頁'], scope: 'workspace'},
  {id: 'narration.read', keys: {key: 'r', alt: true}, label: ['Read this tab aloud', '朗讀呢個分頁'], scope: 'workspace'},
  ...SECTION_DIGITS.map((section, index) => ({id: 'section.' + section, keys: {key: String(index), alt: true}, label: ['Open ' + SECTION_NAMES[section][0], '開啟' + SECTION_NAMES[section][1]], scope: 'workspace', section})),
  {id: 'panel.move', keys: {key: 'Arrow', alt: true}, label: ['Move the focused panel', '移動焦點面板'], scope: 'panel'},
  {id: 'panel.resize', keys: {key: 'Arrow', alt: true, shift: true}, label: ['Resize the focused panel', '改變焦點面板大小'], scope: 'panel'},
]);

const byId = new Map(SHORTCUTS.map(row => [row.id, row]));
export const shortcut = id => byId.get(id) || null;

/** True when the platform uses the Command key in place of Ctrl. */
export const isMac = (platform = globalThis.navigator?.platform || '') => /mac|iphone|ipad/i.test(String(platform));

const KEY_NAMES = {ContextMenu: 'Menu', Arrow: 'Arrow keys', Escape: 'Esc'};

/** The platform's own notation for one binding: "Ctrl+Shift+F" on Windows and Linux, "⌘⇧F" on macOS. */
export function formatKeys(keys, platform) {
  if (!keys) return '';
  const name = KEY_NAMES[keys.key] || (keys.key.length === 1 ? keys.key.toUpperCase() : keys.key);
  if (isMac(platform)) return (keys.ctrl ? '⌘' : '') + (keys.alt ? '⌥' : '') + (keys.shift ? '⇧' : '') + name;
  return [keys.ctrl && 'Ctrl', keys.alt && 'Alt', keys.shift && 'Shift', name].filter(Boolean).join('+');
}

/** The label for a registered shortcut id, or '' when the id has no binding. */
export function shortcutLabel(id, platform) { const row = byId.get(id); return row ? formatKeys(row.keys, platform) : ''; }

/** The aria-keyshortcuts value for a registered id ("Control+Shift+F"), or ''. */
export function ariaShortcut(id) {
  const keys = byId.get(id)?.keys;
  if (!keys || keys.key === 'Arrow') return '';
  return [keys.ctrl && 'Control', keys.alt && 'Alt', keys.shift && 'Shift', keys.key.length === 1 ? keys.key.toUpperCase() : keys.key].filter(Boolean).join('+');
}

/** Whether a keyboard event is exactly this binding. Command counts as Ctrl on macOS. */
export function matchesKeys(event, keys) {
  if (!event || !keys) return false;
  const ctrl = Boolean(event.ctrlKey || event.metaKey);
  if (ctrl !== Boolean(keys.ctrl) || Boolean(event.altKey) !== Boolean(keys.alt) || Boolean(event.shiftKey) !== Boolean(keys.shift)) return false;
  if (keys.key === 'Arrow') return /^Arrow(Up|Down|Left|Right)$/.test(event.key);
  if (keys.key.length === 1) return String(event.key).toLowerCase() === keys.key || event.code === (/\d/.test(keys.key) ? 'Digit' : 'Key') + keys.key.toUpperCase();
  return event.key === keys.key;
}

/** The registered shortcut id an event matches, or null. */
export function matchShortcut(event, {scope} = {}) {
  for (const row of SHORTCUTS) {
    if (scope && row.scope !== scope && row.scope !== 'global') continue;
    if (matchesKeys(event, row.keys) || matchesKeys(event, row.alt)) return row.id;
  }
  return null;
}

/** Text fields keep their own keys: shortcuts that type a letter with Ctrl+Alt (AltGr) never fire inside them. */
export function typingTarget(target) {
  const name = target?.localName || '';
  return /^(input|textarea|md-outlined-text-field|md-filled-text-field|mfe-search)$/.test(name) || target?.isContentEditable === true;
}

/** Binds registered shortcuts to handlers. Returns the remover. Handlers are keyed by shortcut id. */
export function bindShortcuts(target, handlers, {scope} = {}) {
  const listener = event => {
    const id = matchShortcut(event, {scope});
    if (!id || typeof handlers[id] !== 'function') return;
    const row = byId.get(id);
    if (row.keys.alt && row.keys.ctrl && typingTarget(event.target)) return;
    event.preventDefault();
    handlers[id](event);
  };
  target.addEventListener('keydown', listener);
  return () => target.removeEventListener('keydown', listener);
}
