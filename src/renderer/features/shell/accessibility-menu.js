import {createAccessibilityStore, applyAccessibility, readableText, speechChunks, READ_RATES, KEYBOARD_HELP} from './accessibility-model.js';
import {symbol} from '../../material-symbols.js';

/**
 * The accessibility tools menu: visible by default in the title bar, reachable with Alt+Shift+X from anywhere
 * (including over an open dialog, where the panel moves into that dialog so it stays usable), from the command
 * palette and from Settings > Accessibility. Every change applies at once and is saved on this device.
 *
 *   textSize   {get, set}  percent 90 to 200, through the same path as Settings
 *   contrast   {get, set}  boolean
 *   motion     {get, set}  'system' | 'full' | 'reduced'
 *   confirm(title, description, action)  resolves true when the person confirms; Cancel has the initial focus
 */
const COPY = {
  title: ['Accessibility tools', '無障礙工具'], open: ['Accessibility tools (Alt+Shift+X)', '無障礙工具 (Alt+Shift+X)'],
  textSize: ['Text size', '文字大小'], contrast: ['High contrast', '高對比'], motion: ['Reduce motion', '減少動畫'],
  focus: ['Stronger focus outline', '更明顯嘅焦點框'], targets: ['Larger click targets', '更大嘅按鈕'],
  keyboard: ['Keyboard help', '鍵盤說明'], read: ['Read this page aloud', '朗讀呢頁'], pause: ['Pause', '暫停'], resume: ['Resume', '繼續'], stop: ['Stop', '停止'],
  rate: ['Speed', '速度'], voice: ['Voice', '聲音'], autoVoice: ['Choose automatically', '自動揀'],
  noSpeech: ['Read aloud is not available: this computer has no speech voices installed. Add a voice in Windows Settings > Time & language > Speech, then reopen this menu.', '用唔到朗讀：呢部電腦冇安裝語音。去 Windows 設定 > 時間與語言 > 語音加一把聲，然後再開呢個選單。'],
  reading: ['Reading the visible page. Fields, passwords, hidden and locked content are never read.', '朗讀緊畫面上嘅內容。欄位、密碼、隱藏同鎖住嘅內容一律唔會讀。'],
  reset: ['Reset accessibility', '重設無障礙'], close: ['Close', '關閉'], hide: ['Hide accessibility button…', '收埋無障礙掣…'],
  hideTitle: ['Hide the accessibility button?', '收埋無障礙掣？'],
  hideBody: ['Your accessibility choices stay as they are. To show the button again, open Settings > Accessibility > Show accessibility button, or search "Show accessibility button" with Ctrl+Shift+F.', '你嘅無障礙設定會保持不變。想再顯示個掣，去設定 > 無障礙 > 顯示無障礙掣，或者用 Ctrl+Shift+F 搜尋「顯示無障礙掣」。'],
  hideAction: ['Hide button', '收埋個掣'], hidden: ['Accessibility button hidden. Settings > Accessibility brings it back.', '無障礙掣已收埋。去設定 > 無障礙可以再顯示。'],
  shown: ['Accessibility button shown', '已顯示無障礙掣'], resetDone: ['Accessibility choices reset', '無障礙設定已重設'],
  sessionOnly: ['Applies for this session only: saving failed.', '只限今次使用：儲存失敗。']
};

export function mountAccessibilityMenu({doc = globalThis.document, button, getLanguage = () => 'en', textSize, contrast, motion, confirm = async () => false, announce = () => {}, storage = globalThis.localStorage, speech = globalThis.speechSynthesis, Utterance = globalThis.SpeechSynthesisUtterance, readRoot = () => doc.querySelector('mfe-content-panel:not([hidden])') ?? doc.querySelector('mfe-main-workspace')} = {}) {
  const win = doc.defaultView;
  const store = createAccessibilityStore({storage});
  const say = key => { const [en, yue] = COPY[key]; const language = getLanguage(); return language === 'yue' ? yue : language === 'bilingual' ? `${en} · ${yue}` : en; };
  const root = doc.documentElement;
  let panel = null, reading = null, opener = null;

  const syncButton = () => {
    const prefs = applyAccessibility(root, store.get());
    if (button) { button.hidden = !prefs.visible; button.setAttribute('aria-label', say('open')); button.title = say('open'); button.setAttribute('aria-haspopup', 'dialog'); button.setAttribute('aria-expanded', String(Boolean(panel))); button.setAttribute('aria-keyshortcuts', 'Alt+Shift+X'); }
  };
  const stopSubscribe = store.subscribe(syncButton);
  syncButton();

  const make = (tag, className, props = {}) => { const node = doc.createElement(tag); if (className) node.className = className; for (const [key, value] of Object.entries(props)) if (key === 'text') node.textContent = value; else node.setAttribute(key, value); return node; };
  const withIcon = (node, name) => { const glyph = symbol(name, {filled: true, className: 'a11y-glyph', doc}); glyph.setAttribute('slot', 'icon'); node.prepend(glyph); node.setAttribute('has-icon', ''); return node; };
  const saved = () => { if (!store.persisted) announce(say('sessionOnly')); };

  function switchRow(id, label, get, set, icon) {
    const row = make('label', 'a11y-row', {for: id});
    const glyph = symbol(icon, {filled: true, className: 'a11y-glyph', doc});
    const text = make('span', 'a11y-label', {text: say(label)});
    const control = make('md-switch', 'a11y-switch', {id, 'aria-label': say(label)});
    control.selected = Boolean(get());
    control.addEventListener('change', () => { set(control.selected === true); saved(); });
    row.append(glyph, text, control);
    return row;
  }

  function stopReading() { if (speech) speech.cancel(); reading = null; render(); }
  function startReading() {
    if (!speech || typeof Utterance !== 'function') return;
    speech.cancel();
    const prefs = store.get(), voices = speech.getVoices?.() ?? [];
    const voice = voices.find(item => item.voiceURI === prefs.readVoice) ?? null;
    const chunks = speechChunks(readableText(readRoot()));
    reading = {paused: false, left: chunks.length};
    for (const chunk of chunks) {
      const utterance = new Utterance(chunk);
      utterance.rate = prefs.readRate; if (voice) utterance.voice = voice;
      utterance.lang = getLanguage() === 'yue' ? 'zh-HK' : 'en';
      utterance.onend = () => { if (!reading) return; reading.left -= 1; if (reading.left <= 0) { reading = null; render(); } };
      speech.speak(utterance);
    }
    if (!chunks.length) reading = null;
    render();
  }

  function render() {
    if (!panel) return;
    const body = panel.querySelector('.a11y-body');
    body.replaceChildren();
    // Text size.
    const sizeRow = make('div', 'a11y-row a11y-slider-row');
    const sizeLabel = make('label', 'a11y-label', {for: 'a11y-text-size', text: say('textSize')});
    const slider = make('md-slider', 'a11y-slider', {id: 'a11y-text-size', min: '90', max: '200', step: '5', labeled: '', 'aria-label': say('textSize')});
    slider.value = Number(textSize?.get?.() ?? 100);
    const output = make('output', 'a11y-output', {for: 'a11y-text-size', text: `${slider.value}%`});
    slider.addEventListener('input', () => { output.textContent = `${slider.value}%`; textSize?.set?.(Number(slider.value)); });
    sizeRow.append(symbol('text_size', {filled: true, className: 'a11y-glyph', doc}), sizeLabel, slider, output);
    body.append(sizeRow,
      switchRow('a11y-contrast', 'contrast', () => contrast?.get?.(), value => contrast?.set?.(value), 'contrast'),
      switchRow('a11y-motion', 'motion', () => motion?.get?.() === 'reduced', value => motion?.set?.(value ? 'reduced' : 'system'), 'motion'),
      switchRow('a11y-focus', 'focus', () => store.get().strongFocus, value => store.set('strongFocus', value), 'visibility'),
      switchRow('a11y-targets', 'targets', () => store.get().largeTargets, value => store.set('largeTargets', value), 'tune'));
    // Keyboard help.
    const keys = make('details', 'a11y-keys');
    const summary = make('summary', 'a11y-keys-summary'); summary.append(symbol('keyboard', {filled: true, className: 'a11y-glyph', doc}), make('span', '', {text: say('keyboard')}));
    const list = make('dl', 'a11y-keys-list');
    for (const [shortcut, en, yue] of KEYBOARD_HELP) { const language = getLanguage(); list.append(make('dt', '', {text: shortcut}), make('dd', '', {text: language === 'yue' ? yue : language === 'bilingual' ? `${en} · ${yue}` : en})); }
    keys.append(summary, list);
    body.append(keys);
    // Read aloud.
    const read = make('section', 'a11y-read', {'aria-label': say('read')});
    if (!speech || typeof Utterance !== 'function') read.append(make('p', 'a11y-note', {text: say('noSpeech')}));
    else {
      const actions = make('div', 'a11y-actions');
      const start = withIcon(make('md-filled-tonal-button', 'a11y-read-start', {text: say('read')}), 'play');
      start.addEventListener('click', startReading);
      const pause = withIcon(make('md-text-button', 'a11y-read-pause', {text: reading?.paused ? say('resume') : say('pause')}), reading?.paused ? 'play' : 'pause');
      pause.disabled = !reading;
      pause.addEventListener('click', () => { if (!reading) return; if (reading.paused) speech.resume(); else speech.pause(); reading.paused = !reading.paused; render(); });
      const stop = withIcon(make('md-text-button', 'a11y-read-stop', {text: say('stop')}), 'stop');
      stop.disabled = !reading; stop.addEventListener('click', stopReading);
      actions.append(start, pause, stop);
      const rates = make('div', 'a11y-rates', {role: 'radiogroup', 'aria-label': say('rate')});
      for (const rate of READ_RATES) {
        const chip = make('md-filter-chip', 'a11y-rate', {label: `${rate}×`});
        chip.selected = store.get().readRate === rate;
        chip.addEventListener('click', () => { store.set('readRate', rate); render(); });
        rates.append(chip);
      }
      const voices = (speech.getVoices?.() ?? []).filter(voice => /^(en|zh|yue)/i.test(voice.lang));
      const voice = make('md-outlined-select', 'a11y-voice', {label: say('voice'), 'aria-label': say('voice')});
      const auto = make('md-select-option', '', {value: ''}); auto.append(make('div', '', {slot: 'headline', text: say('autoVoice')})); voice.append(auto);
      for (const item of voices) { const option = make('md-select-option', '', {value: item.voiceURI}); option.append(make('div', '', {slot: 'headline', text: `${item.name} (${item.lang})`})); voice.append(option); }
      voice.value = store.get().readVoice;
      voice.addEventListener('change', () => store.set('readVoice', voice.value));
      read.append(actions, make('p', 'a11y-note', {text: say('reading')}), rates, voice);
    }
    body.append(read);
    // Reset and the separated hide action.
    const foot = make('div', 'a11y-foot');
    const reset = withIcon(make('md-text-button', 'a11y-reset', {text: say('reset')}), 'reset');
    reset.addEventListener('click', () => { store.reset(); textSize?.set?.(100); contrast?.set?.(false); motion?.set?.('system'); announce(say('resetDone')); render(); });
    const hide = withIcon(make('md-text-button', 'a11y-hide', {text: say('hide')}), 'visibility');
    hide.addEventListener('click', async () => {
      // Cancel has the first focus in the confirmation; only an explicit confirm hides the button.
      if (!await confirm(say('hideTitle'), say('hideBody'), say('hideAction'))) return;
      close(); store.hide(); announce(say('hidden'));
    });
    foot.append(reset, make('hr', 'a11y-separator', {'aria-hidden': 'true'}), hide);
    body.append(foot);
  }

  /** Opens the panel. Over an open modal dialog it is placed inside that dialog, so it is not made inert. */
  function open(anchor = button) {
    if (panel) { panel.querySelector('.a11y-close')?.focus(); return; }
    opener = doc.activeElement;
    panel = make('section', 'a11y-panel', {role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'a11y-title'});
    const head = make('header', 'a11y-head');
    const title = make('h2', 'a11y-title', {id: 'a11y-title', text: say('title'), tabindex: '-1'});
    const shut = make('md-icon-button', 'a11y-close', {'aria-label': say('close'), title: say('close')}); shut.append(symbol('close', {filled: true, className: 'a11y-glyph', doc})); shut.addEventListener('click', close);
    head.append(symbol('visibility', {filled: true, className: 'a11y-glyph', doc}), title, shut);
    panel.append(head, make('div', 'a11y-body'));
    const modal = [...doc.querySelectorAll('dialog[open],mfe-dialog[open]')].at(-1);
    (modal && modal !== panel ? modal : doc.body).append(panel);
    const rect = anchor && !anchor.hidden ? anchor.getBoundingClientRect() : null;
    if (rect && rect.width) Object.assign(panel.style, {top: `${Math.round(rect.bottom + 8)}px`, insetInlineEnd: `${Math.max(8, Math.round(win.innerWidth - rect.right))}px`});
    render(); syncButton();
    panel.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); } });
    title.focus();
  }
  function close() {
    if (!panel) return;
    panel.remove(); panel = null; syncButton();
    const back = opener; opener = null;
    if (back?.isConnected && !back.hidden) back.focus?.(); else if (button && !button.hidden) button.focus();
  }
  const outside = event => { if (panel && !event.composedPath().includes(panel) && !event.composedPath().includes(button)) close(); };
  const shortcut = event => { if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyX') { event.preventDefault(); event.stopPropagation(); if (panel) close(); else open(); } };
  doc.addEventListener('pointerdown', outside, true);
  doc.addEventListener('keydown', shortcut, true);
  button?.addEventListener('click', () => (panel ? close() : open()));

  const api = {
    store, open, close, render,
    get isOpen() { return Boolean(panel); },
    get visible() { return store.get().visible; },
    /** Settings > Accessibility > Show accessibility button. Works while locked and restores every entry point. */
    setVisible(value) { if (value) store.show(); else store.hide(); announce(say(value ? 'shown' : 'hidden')); },
    setLanguage() { syncButton(); if (panel) { panel.querySelector('.a11y-title').textContent = say('title'); render(); } },
    commands() {
      const label = key => ({en: COPY[key][0], yue: COPY[key][1]});
      const group = {en: 'Accessibility', yue: '無障礙'};
      return [
        {id: 'accessibility:open', label: label('title'), shortcut: 'Alt+Shift+X', group, keywords: ['accessibility', 'a11y', 'text size', 'contrast', 'read aloud', '無障礙'], run: () => open()},
        {id: 'accessibility:show-button', label: {en: 'Show accessibility button', yue: '顯示無障礙掣'}, group, keywords: ['accessibility', 'show', 'button', '無障礙'], run: () => api.setVisible(true)},
        {id: 'accessibility:read', label: label('read'), group, keywords: ['read aloud', 'speech', '朗讀'], run: () => startReading()},
        {id: 'accessibility:reset', label: label('reset'), group, run: () => { store.reset(); textSize?.set?.(100); contrast?.set?.(false); motion?.set?.('system'); announce(say('resetDone')); }}
      ];
    },
    destroy() { close(); stopReading(); stopSubscribe(); doc.removeEventListener('pointerdown', outside, true); doc.removeEventListener('keydown', shortcut, true); }
  };
  return api;
}
