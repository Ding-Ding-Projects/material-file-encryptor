// Shared help for greyed-out and refused controls on the documentation website and in its browser workspace.
//
//  * installSiteDisabledExplainer: every greyed-out control explains itself on hover, keyboard focus or a touch hold,
//    with the desktop's own explainer card (src/renderer/features/shell/disabled-explainer.js) and its reason registry.
//  * createSiteActionQueue: an action refused only because another job of the same tool is running joins a queue
//    instead (src/renderer/features/shell/action-queue.js), names that job and starts by itself when it ends.
//  * mountSiteQuickAdds: text that points the visitor at Website preferences carries the matching entry and Save.
import {createReasonRegistry, installDisabledExplainer, isGreyedOut} from '../../src/renderer/features/shell/disabled-explainer.js';
import {createActionQueue, QUEUE_COPY} from '../../src/renderer/features/shell/action-queue.js';
import {createQuickAdd} from '../../src/renderer/features/settings-quick-add/quick-add.js';
import {QUICK_ADD_COPY} from '../../src/renderer/features/settings-quick-add/copy.js';

/** English source text and its Cantonese wording for everything this module writes. */
export const ASSIST_COPY = Object.freeze({
  'Why {name} is greyed out': '點解「{name}」用唔到',
  'this control': '呢個控制項',
  '1 thing blocks it right now': '而家有 1 樣嘢擋住',
  '{count} things block it right now': '而家有 {count} 樣嘢擋住',
  'No reason is recorded for this control yet.': '呢個控制項未有記錄原因。',
  'Each step ticks off as you do it. This card closes by itself when the control turns on. Press Esc to close it now.': '每做完一步就會剔走。控制項一開咗，呢張卡會自己關閉。撳 Esc 即刻關閉。',
  'Another job in this section is still running.': '呢部分仲有另一項工作進行緊。',
  'Wait for it to finish; this control turns on by itself.': '等佢完成，呢個控制項會自動開啟。',
  'Go to it': '去嗰度',
  'Turn on the first confirmation key': '開啟第一個確認開關',
  'Turn on the second confirmation key': '開啟第二個確認開關',
  'Move the slider fully right': '將滑桿推到最右',
  'Confirm stays off until both keys are on and the slider is fully right.': '兩個開關都開咗、滑桿推到最右之前，確認會保持停用。',
  'The slider stays off until both confirmation keys are on.': '兩個確認開關都開咗之前，滑桿會保持停用。',
  'The desktop is not connected.': '桌面程式未連接。',
  'Enter the local desktop address': '輸入本機桌面地址',
  'Enter the one-use pairing code shown by the desktop': '輸入桌面程式顯示嘅一次性配對碼',
  'Choose Pair desktop and approve it in the desktop app': '揀「配對桌面程式」，再喺桌面程式批准',
  'Pair desktop': '配對桌面程式',
  'Pairing is waiting for the desktop to approve it.': '配對正等緊桌面程式批准。',
  'Approve the connection in the desktop app': '喺桌面程式批准連線',
  'A status refresh is already running.': '狀態重新整理已經進行緊。',
  'No source files are chosen yet.': '未揀來源檔案。',
  'Choose source files': '揀來源檔案',
  'No output format is chosen yet.': '未揀輸出格式。',
  'Choose an output format on the Formats tab': '喺「格式」分頁揀輸出格式',
  'Open Formats': '開啟格式',
  'The history page is loading, or there is no page in that direction.': '記錄頁載入緊，或者嗰個方向冇其他頁。',
  'A reset of the visitor records is already running.': '訪客記錄重設已經進行緊。',
  'Finish or leave the reset confirmation that is open.': '完成或者離開開住嘅重設確認。',
  'A normal release with a checksummed installer is published': '已發佈附校驗碼安裝程式嘅正式版本',
  'Read the release history while you wait': '等候期間可以睇發佈記錄',
  'Open the release list': '開啟發佈清單',
  'Language': '語言',
  'Appearance': '外觀',
  'Use emoji in messages': '訊息用表情符號',
  'Use device setting': '跟裝置設定',
  'Light': '淺色',
  'Dark': '深色',
  'English': 'English',
  'Saved.': '已儲存。',
  ...QUICK_ADD_COPY
});

/** Picks the visitor's language: English, Cantonese, or both. */
export function assistText(language, source, values = {}) {
  const yue = ASSIST_COPY[source] ?? source;
  let out = language === 'yue' ? yue : language === 'bilingual' && yue !== source ? `${source} · ${yue}` : source;
  for (const [name, value] of Object.entries(values)) out = out.replaceAll(`{${name}}`, String(value));
  return out;
}

const CONTROL = 'md-filled-button,md-outlined-button,md-text-button,md-filled-tonal-button,md-icon-button,md-switch,md-checkbox,md-radio,md-slider,md-outlined-select,md-outlined-text-field,button,input,select,textarea,[role=button],[role=tab],[role=menuitem]';
const textOf = node => (node?.textContent || '').replace(/\s+/g, ' ').trim();

/** Text of the elements a control names in aria-describedby, other than the explainer card itself. */
function describedText(el) {
  const ids = (el.getAttribute?.('aria-describedby') || '').split(/\s+/).filter(id => id && id !== 'disabled-explainer');
  return ids.map(id => textOf(el.ownerDocument.getElementById(id))).filter(Boolean).join(' ');
}

/** The nearest container that holds a two-key confirmation: two switches and a slider. */
function twoKeyPanel(el) {
  let node = el.parentElement;
  for (let depth = 0; node && depth < 6; depth += 1, node = node.parentElement) {
    const keys = node.querySelectorAll('md-switch');
    const slider = node.querySelector('md-slider,input[type=range]');
    if (keys.length >= 2 && slider) return {first: keys[0], second: keys[1], slider};
  }
  return null;
}

/**
 * Reason providers for the controls the public pages and the workspace really grey out. Each returns the reasons that
 * hold right now, read from the page itself, so the list and its ticks stay true while the visitor works.
 */
export function siteReasonProviders({doc = document, tr, releasesUrl = 'https://github.com/Ding-Ding-Projects/material-file-encryptor/releases'} = {}) {
  const go = el => () => { el?.scrollIntoView?.({block: 'center'}); el?.focus?.(); };
  const filled = el => Boolean(String(el?.value ?? '').trim());
  return [
    // Home page download: off until a published normal release with a checksummed installer exists.
    ['#preview-download', el => {
      const help = textOf(doc.getElementById('download-help')) || describedText(el);
      return [{text: help || tr('A normal release with a checksummed installer is published'), steps: [
        {text: tr('A normal release with a checksummed installer is published'), done: false},
        {text: tr('Read the release history while you wait'), action: {label: tr('Open the release list'), run: () => doc.defaultView.open(releasesUrl, '_blank', 'noopener')}}
      ]}];
    }],
    // Two-key confirmations (destructive actions, local access management): the keys and the slider gate Confirm.
    ['md-filled-button,md-outlined-button,button,md-slider,input[type=range]', el => {
      const panel = twoKeyPanel(el);
      if (!panel) return [];
      const isSlider = el === panel.slider;
      const steps = [
        {text: tr('Turn on the first confirmation key'), done: panel.first.selected === true, action: {label: tr('Go to it'), run: go(panel.first)}},
        {text: tr('Turn on the second confirmation key'), done: panel.second.selected === true, action: {label: tr('Go to it'), run: go(panel.second)}}
      ];
      if (!isSlider) steps.push({text: tr('Move the slider fully right'), done: Number(panel.slider.value) === 100, action: {label: tr('Go to it'), run: go(panel.slider)}});
      return [{text: tr(isSlider ? 'The slider stays off until both confirmation keys are on.' : 'Confirm stays off until both keys are on and the slider is fully right.'), steps}];
    }],
    // Workspace connection: Disconnect needs a connection, and Pair desktop is off while the desktop decides.
    ['.local-adapter md-outlined-button,.local-adapter md-filled-button', el => {
      const form = el.closest('form'), [address, code] = form ? form.querySelectorAll('md-outlined-text-field') : [];
      const pair = form?.querySelector('md-filled-button');
      if (el === pair) return [{text: tr('Pairing is waiting for the desktop to approve it.'), steps: [{text: tr('Approve the connection in the desktop app'), done: false}]}];
      return [{text: tr('The desktop is not connected.'), steps: [
        {text: tr('Enter the local desktop address'), done: filled(address), action: {label: tr('Go to it'), run: go(address)}},
        {text: tr('Enter the one-use pairing code shown by the desktop'), done: filled(code), action: {label: tr('Go to it'), run: go(code)}},
        {text: tr('Choose Pair desktop and approve it in the desktop app'), done: false, action: pair && !pair.disabled ? {label: tr('Pair desktop'), run: () => pair.click()} : undefined}
      ]}];
    }],
    // Status: Refresh is off while one refresh is running.
    ['#workspace-status button,#workspace-status md-outlined-button,#workspace-status md-filled-button', () => [{text: tr('A status refresh is already running.'), steps: [{text: tr('Wait for it to finish; this control turns on by itself.'), done: false}]}]],
    // Converter: Convert needs sources and a format; the history pager is off while a page loads or at either end.
    ['#workspace-converter button,#workspace-converter md-filled-button,#workspace-converter md-outlined-button', el => {
      const root = el.closest('#workspace-converter');
      const tabs = [...root.querySelectorAll('[role=tab]')];
      if (el.hasAttribute('aria-pressed')) { const why = textOf(el.nextElementSibling); return why ? [{text: why, steps: []}] : []; }
      if (/convert/i.test(el.getAttribute('aria-label') || textOf(el))) {
        const chosen = textOf(root.querySelector('pre')) !== '', format = Boolean(root.querySelector('[aria-pressed=true]'));
        const pick = [...root.querySelectorAll('button,md-outlined-button,md-filled-button')].find(node => node !== el && !node.closest('[role=tablist]'));
        const reasons = [];
        if (!chosen) reasons.push({text: tr('No source files are chosen yet.'), steps: [{text: tr('Choose source files'), done: false, action: pick ? {label: tr('Choose source files'), run: () => { tabs[0]?.click(); pick.click(); }} : undefined}]});
        if (!format) reasons.push({text: tr('No output format is chosen yet.'), steps: [{text: tr('Choose an output format on the Formats tab'), done: false, action: tabs[1] ? {label: tr('Open Formats'), run: () => tabs[1].click()} : undefined}]});
        return reasons;
      }
      return [{text: tr('The history page is loading, or there is no page in that direction.'), steps: []}];
    }],
    // Public pages: the visitor reset is off while its own confirmation is open.
    ['.visitor-access md-outlined-button,[data-visitor-access] md-outlined-button', () => [{text: tr('A reset of the visitor records is already running.'), steps: [{text: tr('Finish or leave the reset confirmation that is open.'), done: false}]}]]
  ];
}

/**
 * Installs the explainer once per document. Reasons come from the providers first, then from the element's own
 * data-disabled-reason, then from the text it names in aria-describedby, then from a busy region, then its title.
 * A touch hold of half a second opens the same card, because touch has no hover.
 */
export function installSiteDisabledExplainer({doc = document, getLanguage = () => 'en', providers, holdDelay = 550, delay = 350} = {}) {
  if (doc.__siteDisabledExplainer) return doc.__siteDisabledExplainer;
  const tr = (source, values) => assistText(getLanguage(), source, values);
  const specific = createReasonRegistry();
  for (const [selector, provide] of providers ?? siteReasonProviders({doc, tr})) specific.add(selector, provide);
  const registry = {
    add: specific.add,
    reasons(el) {
      const own = specific.reasons(el);
      if (own.length) return own;
      const described = describedText(el);
      if (described) return [{text: described, steps: []}];
      if (el.closest?.('[aria-busy=true]')) return [{text: tr('Another job in this section is still running.'), steps: [{text: tr('Wait for it to finish; this control turns on by itself.'), done: false}]}];
      const title = el.getAttribute?.('title');
      return title ? [{text: title, steps: []}] : [];
    }
  };
  const explainer = installDisabledExplainer({doc, registry, translate: source => tr(source), delay});
  explainer.card.classList.add('site-disabled-explainer');
  const win = doc.defaultView;
  const at = (x, y) => [...doc.querySelectorAll(CONTROL)].find(el => {
    if (!isGreyedOut(el) || el.closest('[hidden]')) return false;
    const r = el.getBoundingClientRect(); return r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  });
  let hold = 0, origin = null;
  const cancelHold = () => { win.clearTimeout(hold); hold = 0; origin = null; };
  const down = event => {
    if (explainer.card.contains(event.target)) return;
    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
    explainer.close();
    const el = at(event.clientX, event.clientY);
    if (!el) return;
    origin = {x: event.clientX, y: event.clientY};
    hold = win.setTimeout(() => { hold = 0; explainer.open(el); }, holdDelay);
  };
  const move = event => { if (origin && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 12) cancelHold(); };
  doc.addEventListener('pointerdown', down, true);
  doc.addEventListener('pointermove', move, true);
  doc.addEventListener('pointerup', cancelHold, true);
  doc.addEventListener('pointercancel', cancelHold, true);
  const api = {registry, explainer, tr, at, stop() { cancelHold(); explainer.stop(); for (const [type, fn] of [['pointerdown', down], ['pointermove', move], ['pointerup', cancelHold], ['pointercancel', cancelHold]]) doc.removeEventListener(type, fn, true); delete doc.__siteDisabledExplainer; }};
  doc.__siteDisabledExplainer = api;
  return api;
}

/**
 * One queue for one tool. The tool calls started(label) and ended(failed) around each job, and enqueue({label, run})
 * when the visitor asks for an action while a job runs. Queued actions name the job they wait for, keep their place
 * and start one at a time once nothing runs. If that job fails, they pause with Try again, Run now and Cancel.
 * Queued website actions hold the visitor's choices in memory only, so they last while this page stays open.
 */
export function createSiteActionQueue({host, doc = host?.ownerDocument ?? document, getLanguage = () => 'en', title = 'Queued'} = {}) {
  let busy = false, job = '';
  const tq = (key, values = {}) => { const [en, yue] = QUEUE_COPY[key]; const language = getLanguage(); let out = language === 'yue' ? yue : language === 'bilingual' ? `${en} · ${yue}` : en; for (const [name, value] of Object.entries(values)) out = out.replaceAll(`{${name}}`, String(value)); return out; };
  const strip = doc.createElement('section');
  strip.className = 'site-action-queue'; strip.hidden = true; strip.setAttribute('aria-live', 'polite');
  host?.prepend(strip);
  const queue = createActionQueue({storage: null, runners: {deferred: payload => payload?.run?.()}, isBusy: () => busy, onChange: render});
  function render(list = queue.list()) {
    const waiting = list.filter(item => item.state !== 'running');
    strip.hidden = !waiting.length; strip.setAttribute('aria-label', tq('title'));
    const button = (tag, label, run) => { const node = doc.createElement(tag); node.type = 'button'; node.textContent = label; node.addEventListener('click', run); return node; };
    const head = doc.createElement('strong'); head.className = 'site-action-queue-title'; head.textContent = `${tq('title')} · ${waiting.length}`;
    strip.replaceChildren(head, ...waiting.map(item => {
      const row = doc.createElement('div'); row.className = 'site-action-queue-item'; row.dataset.state = item.state;
      const name = doc.createElement('span'); name.className = 'site-action-queue-name'; name.textContent = item.label;
      const line = doc.createElement('span'); line.className = 'site-action-queue-line';
      line.textContent = item.state === 'paused' ? tq('paused', {job: item.blocker}) : tq('runsAfter', {job: item.blocker, place: item.place});
      const actions = doc.createElement('span'); actions.className = 'site-action-queue-actions';
      if (item.state === 'paused') actions.append(button('md-filled-tonal-button', tq('tryAgain'), () => queue.tryAgain(item.id)), button('md-outlined-button', tq('runNow'), () => void queue.runNow(item.id)));
      actions.append(button('md-text-button', tq('cancel'), () => queue.cancel(item.id)));
      row.append(name, line, actions); return row;
    }));
  }
  return {
    queue, strip, text: tq,
    get busy() { return busy; },
    get job() { return job; },
    /** A job of this tool started. */
    started(label) { busy = true; job = String(label || ''); },
    /** That job ended. Waiting actions start in order unless it failed. */
    ended(failed = false) { busy = false; job = ''; if (failed) queue.blockerFailed(); else doc.defaultView.setTimeout(() => void queue.drain(), 0); },
    /** Queues one action behind the running job. Returns the queue entry. */
    enqueue({label, blocker, run}) { return queue.enqueue('deferred', String(label || ''), String(blocker || job), {run}); },
    /** The hint and button text for a control that queues instead of waiting. */
    hint() { return tq('queueHint', {job: job || '…'}); },
    queueLabel() { return tq('queue'); },
    refresh() { render(); },
    destroy() { strip.remove(); }
  };
}

/**
 * Every place on the website that tells the visitor to set something in Website preferences, written out by hand.
 * A pointer either carries quick entries that write through the very control the preferences dialog uses (so both
 * share one stored value), or is exempt with a specific reason.
 */
export const SITE_SETTING_POINTERS = Object.freeze([
  {id: 'settings-language-theme', where: 'Settings page, Language and tone group: "Language, theme and playfulness ... Open preferences"', anchor: '.setting-row:has(#open-preferences)', entries: ['site-language', 'site-theme', 'site-emoji'], exempt: null},
  {id: 'settings-playfulness', where: 'Settings page, the same row: the two playfulness sliders', anchor: null, entries: [], exempt: 'The playfulness levels are sliders with a live preview line; the Open preferences button on the same row opens them, and a slider has no quick entry kind.'},
  {id: 'workspace-installed-application', where: 'Workspace, Connection: "Configure Home Assistant credentials, native font metadata and the local-model runtime port in the installed application."', anchor: null, entries: [], exempt: 'These are settings of the installed desktop application. Credentials are never typed into the website, and the website cannot write the desktop settings.'},
  {id: 'workspace-private-wording', where: 'Workspace, Connection: "Unlock the local profile and pair the desktop before applying private wording."', anchor: null, entries: [], exempt: 'It asks for two actions (unlock and pair), not a value; the Upload vocabulary JSON control is already beside it.'},
  {id: 'settings-personal-wording', where: 'Settings page, Personal wording group', anchor: null, entries: [], exempt: 'The Choose file and Clear controls are already on the same row.'}
]);

/** The quick entries. Each writes the same visitor setting as its row in Website preferences and its palette command. */
export const SITE_QUICK_ENTRIES = Object.freeze({
  'site-language': {kind: 'picker', settingKey: 'language', label: 'Language', options: [['en', 'English'], ['yue', '廣東話'], ['bilingual', 'English + 廣東話']]},
  'site-theme': {kind: 'picker', settingKey: 'theme', label: 'Appearance', options: [['system', 'Use device setting'], ['light', 'Light'], ['dark', 'Dark']]},
  'site-emoji': {kind: 'switch', settingKey: 'emoji', label: 'Use emoji in messages'}
});

/** Writers over the visitor settings store ({getSettings, store: {update}}), validated like the preferences rows. */
export function createSiteSettingWriters(settings) {
  const writers = {};
  for (const entry of Object.values(SITE_QUICK_ENTRIES)) writers[entry.settingKey] = value => {
    if (entry.kind === 'switch' && typeof value !== 'boolean') return {ok: false, reason: 'invalid-enabled'};
    if (entry.kind === 'picker' && !entry.options.some(([allowed]) => allowed === value)) return {ok: false, reason: 'invalid-value'};
    try { settings.store.update({[entry.settingKey]: value}, 'website preference changed'); } catch { return {ok: false, reason: 'save-failed'}; }
    return {ok: true};
  };
  return writers;
}

/** Places the quick entries after every pointer present on this page, replacing earlier ones. Returns the mounted rows. */
export function mountSiteQuickAdds({doc = document, settings, getLanguage = () => 'en', notify = () => {}} = {}) {
  if (!settings?.store?.update) return [];
  const tr = source => assistText(getLanguage(), source);
  const pointers = Object.entries(SITE_QUICK_ENTRIES).map(([id, entry]) => ({id, kind: entry.kind, settingKey: entry.settingKey, label: entry.label, exempt: null}));
  const readCurrent = key => settings.getSettings?.()?.[key];
  const getOptions = pointer => SITE_QUICK_ENTRIES[pointer.id].options.map(([value, label]) => [value, tr(label)]);
  const quick = createQuickAdd({doc, pointers, writers: createSiteSettingWriters(settings), t: tr, notify, readCurrent, getOptions});
  const mounted = [];
  for (const pointer of SITE_SETTING_POINTERS) {
    if (pointer.exempt || !pointer.anchor) continue;
    const anchor = doc.querySelector(pointer.anchor);
    if (!anchor) continue;
    doc.querySelector(`.site-quick-add-row[data-quick-add-for="${pointer.id}"]`)?.remove();
    const row = doc.createElement('div'); row.className = 'site-quick-add-row'; row.dataset.quickAddFor = pointer.id;
    for (const id of pointer.entries) {
      const built = quick.build(id); if (!built) continue;
      // Website preferences have no automatic choice for these, so the picker offers only real values.
      built.element.querySelector('md-select-option[value=""]')?.remove();
      built.element.classList.add('quick-add-inline'); built.element.dataset.quickAdd = id;
      row.append(built.element); mounted.push(built);
    }
    anchor.after(row);
  }
  return mounted;
}
