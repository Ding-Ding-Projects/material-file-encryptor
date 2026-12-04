// The website's accessibility tools menu: visible by default on every page, with text size, contrast, reduced motion,
// visible focus, larger targets, keyboard help and read aloud (never reading passwords, fields or marked secrets).
// Hiding the button needs an explicit confirmation with Cancel focused first; Ctrl+Shift+F, Alt+Shift+A and the
// Settings page always bring it back, and reset makes it visible again.
import {make, pickText, mdButton, mdIconButton, mdSwitch, setButtonLabel, jsonStore} from './common.js';

export const A11Y_KEY = 'mfe.site.accessibility.v1';
export const A11Y_DEFAULTS = Object.freeze({version: 1, textScale: 100, contrast: false, reducedMotion: false, focus: false, largeTargets: false, hidden: false});
export const TEXT_SCALES = Object.freeze([90, 100, 115, 130, 150, 175, 200]);

/** Clamps stored values so a hand-edited record can never break the page. */
export function normalizeA11y(raw) {
  const value = raw && typeof raw === 'object' ? raw : {};
  const scale = Number(value.textScale);
  return {version: 1, textScale: TEXT_SCALES.includes(scale) ? scale : 100, contrast: value.contrast === true, reducedMotion: value.reducedMotion === true,
    focus: value.focus === true, largeTargets: value.largeTargets === true, hidden: value.hidden === true};
}

/** Writes the root attributes for a state. motion-boot.js applies the same attributes before first paint. */
export function applyA11y(root, state) {
  root.style.setProperty('--site-text-scale', String(state.textScale / 100));
  root.toggleAttribute('data-a11y-text', state.textScale !== 100);
  if (state.contrast) root.dataset.contrast = 'high'; else if (root.dataset.contrast === 'high') delete root.dataset.contrast;
  if (state.reducedMotion) { root.dataset.motion = 'reduced'; root.dataset.motionBy = 'accessibility'; }
  else if (root.dataset.motionBy === 'accessibility') { delete root.dataset.motion; delete root.dataset.motionBy; }
  root.toggleAttribute('data-focus-always', state.focus);
  root.toggleAttribute('data-large-targets', state.largeTargets);
}

const SKIP_READING = 'script,style,noscript,input,textarea,select,md-outlined-text-field,[type=password],[data-secret],[aria-hidden="true"],[hidden],.site-a11y-panel,.site-tour-card,svg,code,pre';

/** The text read aloud: the selection, or the main content, without fields, secrets or hidden parts. */
export function readableText(doc) {
  const selection = doc.defaultView?.getSelection?.();
  const selected = selection && !selection.isCollapsed ? String(selection) : '';
  if (selected.trim()) {
    const anchor = selection.anchorNode?.parentElement;
    if (anchor?.closest(SKIP_READING)) return '';
    return selected.trim();
  }
  const root = doc.querySelector('main') || doc.body;
  const parts = [];
  const walker = doc.createTreeWalker(root, 4);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.nodeValue.trim() || node.parentElement?.closest(SKIP_READING)) continue;
    parts.push(node.nodeValue.trim());
  }
  return parts.join(' ').replace(/\s+/g, ' ').slice(0, 20000);
}

export function mountAccessibilityMenu({doc = document, storage = globalThis.localStorage, getLanguage = () => 'en', registerCommands = () => {}, startTour = () => {}, notify = () => {}} = {}) {
  const win = doc.defaultView, root = doc.documentElement;
  const store = jsonStore(storage, A11Y_KEY, A11Y_DEFAULTS);
  let state = normalizeA11y(store.read());
  const t = (en, yue) => pickText(getLanguage(), en, yue);
  const save = patch => { state = normalizeA11y({...state, ...patch}); store.write(state); applyA11y(root, state); render(); };
  applyA11y(root, state);

  // An extended floating button: the filled Material Symbol and a short visible label.
  const toggle = mdButton(doc, 'filled-tonal', '', 'visibility', null, {id: 'site-accessibility-toggle', class: 'site-a11y-toggle', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': 'site-a11y-panel'});
  const panel = make(doc, 'section', {id: 'site-a11y-panel', class: 'site-a11y-panel', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'site-a11y-title', hidden: true});
  const status = make(doc, 'p', {class: 'site-a11y-status', role: 'status'});
  doc.body.append(toggle, panel);

  let speaking = false, confirmOpen = false, keyboardOpen = false;
  const speech = win.speechSynthesis;

  function setOpen(open, {focus = true} = {}) {
    panel.hidden = !open; toggle.setAttribute('aria-expanded', String(open));
    if (open) { render(); if (focus) panel.querySelector('h2')?.focus({preventScroll: true}); }
    else if (focus && !state.hidden) toggle.focus({preventScroll: true});
  }
  toggle.addEventListener('click', () => setOpen(panel.hidden));

  function readAloud() {
    if (!speech || typeof win.SpeechSynthesisUtterance !== 'function') { status.textContent = t('Read aloud is not available in this browser.', '呢個瀏覽器唔支援朗讀。'); return; }
    if (speaking) { speech.cancel(); speaking = false; render(); return; }
    const words = readableText(doc);
    if (!words) { status.textContent = t('Nothing to read. Passwords, fields and hidden parts are never read.', '冇嘢可以讀。密碼、輸入欄同隱藏部分永遠唔會讀出。'); return; }
    const utterance = new win.SpeechSynthesisUtterance(words);
    utterance.lang = getLanguage() === 'yue' ? 'zh-HK' : 'en';
    utterance.onend = utterance.onerror = () => { speaking = false; render(); };
    speaking = true; speech.speak(utterance); render();
  }

  function render() {
    if (panel.hidden && !confirmOpen) { toggle.hidden = state.hidden; setButtonLabelFab(); return; }
    toggle.hidden = state.hidden; setButtonLabelFab();
    const title = make(doc, 'h2', {id: 'site-a11y-title', tabindex: '-1', text: t('Accessibility tools', '無障礙工具')});
    const close = mdIconButton(doc, t('Close accessibility tools', '關閉無障礙工具'), 'close', () => setOpen(false));
    const scale = make(doc, 'md-slider', {min: '0', max: String(TEXT_SCALES.length - 1), step: '1', ticks: true, labeled: true, 'aria-label': t('Text size', '字體大小'), id: 'site-a11y-text-size'});
    scale.value = Math.max(0, TEXT_SCALES.indexOf(state.textScale));
    scale.valueLabel = `${state.textScale}%`;
    scale.addEventListener('change', () => save({textScale: TEXT_SCALES[Number(scale.value)] ?? 100}));
    const switches = [
      mdSwitch(doc, t('High contrast', '高對比'), state.contrast, value => save({contrast: value}), 'site-a11y-contrast'),
      mdSwitch(doc, t('Reduce motion', '減少動畫'), state.reducedMotion, value => save({reducedMotion: value}), 'site-a11y-motion'),
      mdSwitch(doc, t('Always show the focus ring', '一直顯示焦點框'), state.focus, value => save({focus: value}), 'site-a11y-focus'),
      mdSwitch(doc, t('Larger targets', '加大按鈕'), state.largeTargets, value => save({largeTargets: value}), 'site-a11y-targets'),
    ].map(item => item.row);
    const read = mdButton(doc, 'filled-tonal', speaking ? t('Stop reading', '停止朗讀') : t('Read aloud', '朗讀'), speaking ? 'stop' : 'volume', readAloud, {id: 'site-a11y-read'});
    const keys = mdButton(doc, 'text', t('Keyboard help', '鍵盤說明'), 'keyboard', () => { keyboardOpen = !keyboardOpen; render(); }, {'aria-expanded': String(keyboardOpen), id: 'site-a11y-keys'});
    const tour = mdButton(doc, 'text', t('Take a tour', '睇導覽'), 'help', () => { setOpen(false, {focus: false}); startTour({from: toggle}); }, {id: 'site-a11y-tour'});
    const reset = mdButton(doc, 'text', t('Reset accessibility tools', '重設無障礙工具'), 'reset', () => { save({...A11Y_DEFAULTS}); status.textContent = t('Accessibility tools reset.', '無障礙工具已重設。'); }, {id: 'site-a11y-reset'});
    const keyboard = keyboardOpen ? make(doc, 'dl', {class: 'site-a11y-keys'}, [
      ['Ctrl+Shift+F', t('Search pages, settings and commands', '搜尋頁面、設定同指令')], ['Alt+Shift+A', t('Open or close these tools', '打開或者關閉呢啲工具')],
      ['Tab / Shift+Tab', t('Move between controls', '喺控制項之間移動')], ['Escape', t('Close a menu, card or panel', '關閉選單、卡片或者面板')],
      ['Alt+→ / Alt+←', t('Next or previous tour step', '導覽下一步或者上一步')]].flatMap(([key, what]) => [make(doc, 'dt', {}, [make(doc, 'kbd', {text: key})]), make(doc, 'dd', {text: what})])) : null;
    const hideRow = confirmOpen ? confirmHide() : mdButton(doc, 'text', t('Hide this button…', '隱藏呢個按鈕…'), 'close', () => { confirmOpen = true; render(); panel.querySelector('[data-a11y-cancel]')?.focus(); }, {id: 'site-a11y-hide', class: 'site-a11y-hide'});
    panel.replaceChildren(make(doc, 'div', {class: 'site-a11y-head'}, [title, close]),
      make(doc, 'label', {class: 'site-a11y-field', for: 'site-a11y-text-size'}, [make(doc, 'span', {text: t(`Text size: ${state.textScale}%`, `字體大小：${state.textScale}%`)}), scale]),
      ...switches, make(doc, 'div', {class: 'site-a11y-row'}, [read, keys, tour]), keyboard,
      make(doc, 'div', {class: 'site-a11y-row'}, [reset]), make(doc, 'hr'), hideRow, status);
  }
  function setButtonLabelFab() { const label = t('Accessibility', '無障礙'); setButtonLabel(toggle, label); toggle.setAttribute('aria-label', t('Accessibility tools', '無障礙工具')); toggle.title = `${t('Accessibility tools', '無障礙工具')} (Alt+Shift+A)`; }
  function confirmHide() {
    const cancel = mdButton(doc, 'filled', t('Cancel', '取消'), 'cancel', () => { confirmOpen = false; render(); panel.querySelector('#site-a11y-hide')?.focus(); }, {'data-a11y-cancel': ''});
    const hide = mdButton(doc, 'text', t('Hide the button', '隱藏按鈕'), 'close', () => { confirmOpen = false; save({hidden: true}); setOpen(false, {focus: false}); notify(t('The accessibility button is hidden. Press Alt+Shift+A, search "accessibility" with Ctrl+Shift+F, or use Settings to show it again.', '無障礙按鈕已隱藏。撳 Alt+Shift+A、用 Ctrl+Shift+F 搜尋「無障礙」，或者喺設定再顯示。')); }, {'data-a11y-confirm': ''});
    return make(doc, 'div', {class: 'site-a11y-confirm', role: 'alertdialog', 'aria-labelledby': 'site-a11y-confirm-text'}, [
      make(doc, 'p', {id: 'site-a11y-confirm-text', text: t('Hide the accessibility button? Your settings stay as they are, and you can bring it back at any time.', '要隱藏無障礙按鈕嗎？你嘅設定會保留，隨時都可以叫返出嚟。')}),
      make(doc, 'div', {class: 'site-a11y-row'}, [cancel, hide])]);
  }

  /** Shows the button again and opens the tools. Used by the palette, the Settings page and the shortcut. */
  function reveal() { if (state.hidden) save({hidden: false}); setOpen(true); }
  const keydown = event => {
    if (event.altKey && event.shiftKey && !event.ctrlKey && event.code === 'KeyA') { event.preventDefault(); if (panel.hidden) reveal(); else setOpen(false); }
    else if (event.key === 'Escape' && !panel.hidden && panel.contains(doc.activeElement)) { event.preventDefault(); if (confirmOpen) { confirmOpen = false; render(); } else setOpen(false); }
  };
  doc.addEventListener('keydown', keydown);
  registerCommands([
    {id: 'site-a11y:open', label: {en: 'Accessibility tools', yue: '無障礙工具'}, description: {en: 'Text size, contrast, motion, focus, targets, keyboard help and read aloud', yue: '字體大小、對比、動畫、焦點、按鈕大小、鍵盤說明同朗讀'}, run: reveal},
    {id: 'site-a11y:show', label: {en: 'Show the accessibility button', yue: '顯示無障礙按鈕'}, run: reveal},
    {id: 'site-a11y:read', label: {en: 'Read this page aloud', yue: '朗讀呢一頁'}, run: readAloud},
  ]);
  render();
  return {
    reveal, readAloud, get state() { return {...state}; },
    refreshLanguage: render,
    destroy() { doc.removeEventListener('keydown', keydown); if (speaking) speech?.cancel(); toggle.remove(); panel.remove(); },
  };
}
