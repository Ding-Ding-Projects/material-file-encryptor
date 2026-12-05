// One icon family for the whole shell: Material Symbols Rounded, drawn from material-symbols.js.
import { symbol, SYMBOL_NAMES } from './material-symbols.js';
// Every name in material-symbols.js is a shell icon.
const paths = SYMBOL_NAMES;
export const ICON_NAMES = Object.keys(paths);
export function icon(name, options = {}) {
 return symbol(SYMBOL_NAMES[name] ? name : 'file', { filled: Boolean(options.filled), className: 'icon', doc: options.doc || document });
}
// data-icon-filled draws the filled form of the symbol, for marks the design shows filled (the title bar brand).
export function initializeIcons() { document.querySelectorAll('[data-icon]').forEach(el => el.replaceChildren(icon(el.dataset.icon, {filled: el.hasAttribute('data-icon-filled')}))); }
// Set through the CSS object model: the page's Content Security Policy blocks style attributes.
const ICON_SVG_STYLE = 'width:20px;height:20px;display:block;flex:none';
// Adds a leading icon to a Material Web button (light DOM or shadow DOM). The icon is re-added if a later
// label update (textContent) removes it, so translated labels keep their icon.
export function withIcon(node, name) {
 try {
  const doc = node.ownerDocument || globalThis.document;
  if (!doc || typeof doc.createElementNS !== 'function' || typeof node.prepend !== 'function') return node;
  const make = () => {
   const wrap = doc.createElement('span'); wrap.setAttribute('slot', 'icon'); wrap.setAttribute('data-icon', name);
   const svg = icon(name); svg.style.cssText = ICON_SVG_STYLE; wrap.append(svg); return wrap;
  };
  let host = make(); node.prepend(host);
  if (typeof MutationObserver === 'function') new MutationObserver(() => { if (host.parentNode !== node) { host = make(); node.prepend(host); } }).observe(node, { childList: true });
 } catch { /* an icon is decoration; never break the button */ }
 return node;
}

// Icon for a button label key, used by dialogs whose buttons are built from translated copy keys.
export const KEY_ICONS = {
 back: 'back', next: 'next', done: 'check', cancel: 'cancel', cancelShare: 'cancel', cancelDeploy: 'cancel', cancelRestore: 'cancel',
 change: 'edit', chooseKeyFile: 'key', keyFileInstead: 'key', usePassword: 'lock', create: 'add', createLink: 'link', addInstance: 'add',
 restore: 'restore', retry: 'refresh', refresh: 'refresh', showFolder: 'folder', unlockAndMount: 'lock_open', advancedChoose: 'folder',
 remove: 'delete', forget: 'delete', revoke: 'delete', revokeAll: 'delete', endNow: 'stop', hideLogs: 'close',
 chooseIcon: 'image', chooseBanner: 'image', actionCheck: 'check', copy: 'copy', copyLink: 'copy', copyAgain: 'copy', copyCommand: 'copy', copyCommandLine: 'copy',
 deploy: 'play', setup: 'settings', openManage: 'open', open: 'open', openList: 'open', qr: 'link', saveQr: 'download', download: 'download',
 saveAs: 'save', saveToDrive: 'drive', shareAction: 'share', webLink: 'link', receiveAnother: 'download',
 actionRestart: 'refresh', actionUpdate: 'update', actionLogs: 'history', actionStart: 'play', actionStop: 'stop', actionRemove: 'delete'
};
export function withKeyIcon(node, text, t, fallback = 'check') {
 const key = Object.keys(KEY_ICONS).find(k => { try { return t(k) === text; } catch { return false; } });
 return withIcon(node, key ? KEY_ICONS[key] : fallback);
}

// Picks a meaningful icon from an English button label, for panels that build many buttons from one factory.
const LABEL_ICONS = [
 [/unlock/i, 'lock_open'],
 [/search|find/i, 'search'], [/\bclear\b/i, 'close'], [/reset|revert|default|undo|restore/i, 'restore'], [/remove|delete|discard|forget/i, 'delete'],
 [/cancel/i, 'cancel'], [/\bstop|abort/i, 'stop'], [/pause/i, 'pause'], [/redo|\bnext\b|forward/i, 'next'], [/\bback\b|previous/i, 'back'],
 [/inspect|\bview\b|\bshow\b/i, 'search'], [/copy/i, 'copy'], [/increase|larger|bigger|raise/i, 'arrow_up'], [/decrease|smaller|lower/i, 'arrow_down'], [/register/i, 'add'], [/\badd\b|\bnew\b|create|insert|duplicate|clone/i, 'add'], [/download|install|pull/i, 'download'], [/regenerate/i, 'refresh'], [/\bsend\b/i, 'send'], [/launch|generate/i, 'play'], [/export|download/i, 'export'], [/import|upload/i, 'upload'],
 [/select/i, 'check'], [/load|choose|pick|browse|locate/i, 'folder'], [/detach|eject/i, 'close'], [/attach|mount/i, 'drive'], [/take out|drop/i, 'delete'], [/convert/i, 'sync'], [/resize/i, 'maximize'], [/compact/i, 'minimize'], [/read\b/i, 'book'], [/save|commit|store/i, 'save'], [/preview|play|start|run|try/i, 'play'],
 [/refresh|reload|retry|sync|update|check/i, 'refresh'], [/open/i, 'open'], [/colou?r|palette|theme|swatch/i, 'palette'],
 [/image|logo|picture|banner|photo|icon/i, 'image'], [/font|typeface|typography|text/i, 'edit'], [/edit|change|rename|set\b|adjust|tweak/i, 'edit'],
 [/increase|larger|bigger|raise|\bup\b|more/i, 'arrow_up'], [/decrease|smaller|lower|\bdown\b|less/i, 'arrow_down'],
 [/history|snapshot|version|schedule/i, 'history'], [/filter/i, 'filter'], [/sort|order/i, 'sort'], [/help|guide|learn/i, 'help'],
 [/lock|password|secure|protect/i, 'lock'], [/key\b/i, 'key'], [/link|share/i, 'link'], [/apply|accept|keep|confirm|done|use|ok\b|yes/i, 'check']
];
export function iconForLabel(label, fallback = 'check') {
 const text = String(label ?? '');
 for (const [pattern, name] of LABEL_ICONS) if (pattern.test(text)) return name;
 return fallback;
}
export function withLabelIcon(node, label, fallback) { return withIcon(node, iconForLabel(label, fallback)); }
