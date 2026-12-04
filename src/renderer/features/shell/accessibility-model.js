/**
 * The accessibility tools: their saved choices and the rules for reading the page aloud. No page access here except
 * the read-aloud text walk, which takes any node with the DOM shape.
 *
 * Saved per person on this device. Hiding the button only changes its visibility; every applied choice is kept, and
 * Settings > Accessibility > Show accessibility button always brings it back.
 */
export const ACCESSIBILITY_KEY = 'mfe.accessibility.v1';
export const ACCESSIBILITY_DEFAULTS = Object.freeze({visible: true, strongFocus: false, largeTargets: false, readRate: 1, readVoice: ''});
export const READ_RATES = Object.freeze([0.75, 1, 1.25, 1.5]);

export function normalizeAccessibility(value) {
  const out = {...ACCESSIBILITY_DEFAULTS};
  if (!value || typeof value !== 'object') return out;
  for (const key of ['visible', 'strongFocus', 'largeTargets']) if (typeof value[key] === 'boolean') out[key] = value[key];
  if (READ_RATES.includes(Number(value.readRate))) out.readRate = Number(value.readRate);
  if (typeof value.readVoice === 'string' && value.readVoice.length <= 200) out.readVoice = value.readVoice;
  return out;
}

export function createAccessibilityStore({storage = globalThis.localStorage} = {}) {
  let state = ACCESSIBILITY_DEFAULTS, persisted = true;
  try { const raw = storage?.getItem(ACCESSIBILITY_KEY); if (raw && raw.length < 4000) state = normalizeAccessibility(JSON.parse(raw)); } catch { state = {...ACCESSIBILITY_DEFAULTS}; }
  const listeners = new Set();
  const write = next => {
    state = normalizeAccessibility(next);
    try { storage?.setItem(ACCESSIBILITY_KEY, JSON.stringify(state)); persisted = true; } catch { persisted = false; }
    for (const listener of [...listeners]) listener({...state});
    return {...state};
  };
  return {
    get: () => ({...state}),
    get persisted() { return persisted; },
    set: (key, value) => write({...state, [key]: value}),
    /** Hides the button. Only the visibility changes. */
    hide: () => write({...state, visible: false}),
    show: () => write({...state, visible: true}),
    /** Reset returns every accessibility choice to its default, and makes the button visible. */
    reset: () => write({...ACCESSIBILITY_DEFAULTS}),
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
  };
}

/** Writes the choices the stylesheet reads onto the root element. */
export function applyAccessibility(root, value) {
  const prefs = normalizeAccessibility(value);
  root.dataset.focusRing = prefs.strongFocus ? 'strong' : 'standard';
  root.dataset.targets = prefs.largeTargets ? 'large' : 'standard';
  return prefs;
}

const SKIP = 'script,style,template,noscript,svg,input,textarea,select,md-outlined-text-field,md-filled-text-field,mfe-file-picker,[hidden],[aria-hidden="true"],[inert],[data-secret],[data-sensitive],[data-locked],[data-lock-target][data-locked],.sr-only,.tour-live';
const PASSWORDISH = /password|passphrase|secret|token|recovery|pin\b|otp|totp|key file/i;

/**
 * The words read aloud from a part of the page. Never reads a field's value (fields are skipped whole), never reads
 * anything hidden, marked secret or sensitive, locked, or a password-like field; it reads only what is on screen as text.
 */
export function readableText(root, {limit = 20000} = {}) {
  const parts = [];
  let size = 0;
  const visit = node => {
    if (size >= limit) return;
    if (node.nodeType === 3) { const text = node.textContent.replace(/\s+/g, ' ').trim(); if (text) { parts.push(text); size += text.length + 1; } return; }
    if (node.nodeType !== 1) return;
    if (node.matches?.(SKIP)) return;
    if (node.getAttribute?.('type') === 'password') return;
    const label = node.getAttribute?.('aria-label') ?? '';
    if (PASSWORDISH.test(label) && node.matches?.('[role=textbox],[contenteditable],md-outlined-text-field')) return;
    const style = node.ownerDocument?.defaultView?.getComputedStyle?.(node);
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return;
    for (const child of node.childNodes ?? []) visit(child);
    if (node.shadowRoot && !node.childNodes?.length) for (const child of node.shadowRoot.childNodes) visit(child);
  };
  visit(root);
  return parts.join(' ').slice(0, limit);
}

/** Splits text into short sentences, because some speech engines stop on very long utterances. */
export function speechChunks(text, max = 220) {
  const out = [];
  for (const sentence of String(text).split(/(?<=[.!?。！？])\s+/)) {
    let rest = sentence.trim();
    while (rest.length > max) { const cut = rest.lastIndexOf(' ', max); const at = cut > 40 ? cut : max; out.push(rest.slice(0, at)); rest = rest.slice(at).trim(); }
    if (rest) out.push(rest);
  }
  return out;
}

/** The keyboard routes listed in Keyboard help. Every shortcut here is bound somewhere in the app. */
export const KEYBOARD_HELP = Object.freeze([
  ['Ctrl+Shift+F', 'Search pages, commands and settings', '搜尋頁面、指令同設定'],
  ['Ctrl+T', 'New tab catalogue', '新分頁目錄'],
  ['Ctrl+W', 'Close the current tab', '關閉目前分頁'],
  ['Ctrl+Shift+T', 'Restore a closed tab', '還原已關閉分頁'],
  ['Alt+Shift+A', 'Search open tabs', '搜尋已開分頁'],
  ['Alt+Shift+X', 'Open the accessibility tools', '打開無障礙工具'],
  ['Alt+Shift+Page Down / Page Up', 'Next or previous tab in the group', '組入面下一個或上一個分頁'],
  ['Shift+F10', 'Open the context menu of the focused element', '打開焦點元素嘅右擊選單'],
  ['Ctrl+Alt+A', 'Edit the appearance of the focused element', '編輯焦點元素嘅外觀'],
  ['Esc', 'Close a menu, dialog or tour', '關閉選單、對話框或者導覽'],
  ['F6', 'Move between a tour step and its control', '喺導覽步驟同控制項之間移動']
]);
