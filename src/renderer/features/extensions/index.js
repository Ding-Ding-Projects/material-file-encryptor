import {createKit, errorText} from '../studio-kit.js';
import {createScopedSearch} from '../../scoped-search.js';
import {icon} from '../../icons.js';
import {registerContextActions} from '../../../shared/surface/overlay.js';

const STATE = {
  on: ['On', '開咗', 'check_circle'], off: ['Off', '關咗', 'cancel'], paused: ['Paused by the master switch', '總開關暫停咗', 'pause'],
  'needs-consent': ['Waiting for your permission', '等緊你允許', 'shield'], changed: ['Changed: review its permissions again', '有改動：請再檢查權限', 'shield'], error: ['Manifest error', 'Manifest 錯誤', 'error']
};
const RUN_STATUS = {done: ['Finished', '完成'], 'reported-failure': ['Reported a failure', '回報失敗'], failed: ['Failed', '失敗'], timeout: ['Stopped: too slow', '已停止：太慢'], 'too-large': ['Stopped: answer too large', '已停止：回覆太大'], refused: ['Answer refused', '回覆被拒絕']};

/**
 * The extensions manager. Lists every extension with its state, hooks, actions, permissions, recent runs and any manifest error;
 * switches each on or off; asks for permission in a keyboard-accessible dialog; adds one from a folder; opens the folder; reloads;
 * and offers a master switch. Everything runs in the main process; this page only asks.
 */
export function mountExtensions(root, {request, subscribe, confirmDestructive, registerCommands, getLanguage = () => 'en', subscribeLanguage} = {}) {
  if (typeof request !== 'function') throw new Error('The extension host is required.');
  const kit = createKit(root, {getLanguage, subscribeLanguage});
  const {tr, plain, button, doc} = kit;
  const section = plain('section', 'studio-suite extensions-manager');
  section.setAttribute('aria-labelledby', 'extensions-title');
  root.append(section);
  let data = null, message = '', tone = '', busy = false, alive = true, search = null, visible = null, consentDialog = null;
  const disposers = [];
  const name = item => (getLanguage() === 'yue' && item.nameYue) ? item.nameYue : item.name ?? item.folderName;
  const describe = item => (getLanguage() === 'yue' && item.descriptionYue) ? item.descriptionYue : item.description ?? '';
  const pair = (value, fallback = '') => value ? tr(value.en, value.yue) : fallback;
  const help = (node, en, yue) => { const value = tr(en, yue); node.setAttribute('data-help-text', value); node.setAttribute('aria-description', value); return node; };
  const glyph = nameOf => { const span = plain('span', 'ext-glyph'); span.dataset.icon = nameOf; span.append(icon(nameOf, {filled: true})); return span; };

  function say(text, nextTone = '') { message = text; tone = nextTone; const node = section.querySelector('[data-role="status"]'); if (node) { node.textContent = text; if (tone) node.dataset.tone = tone; else delete node.dataset.tone; } }
  async function act(work) {
    if (busy) return; busy = true;
    try { await work(); } catch (error) { say(errorText(error), 'error'); } finally { busy = false; if (alive) await load(); }
  }
  async function load() {
    try { data = await request('list', {}); } catch (error) { data = null; say(errorText(error), 'error'); }
    if (alive) render();
  }

  /** The consent prompt. It lists exactly what the extension asks for and what the app cannot enforce. Escape keeps it off. */
  function askConsent(item) {
    return new Promise(resolve => {
      consentDialog?.remove();
      const dialog = doc.createElement('md-dialog');
      dialog.className = 'extensions-consent';
      consentDialog = dialog;
      const headline = plain('div', '', tr('Allow ', '允許 ') + name(item) + ' ' + item.version + tr('?', '？'));
      headline.slot = 'headline';
      const content = plain('div', 'ext-consent-body'); content.slot = 'content';
      content.append(plain('p', '', item.state === 'changed' ? tr('This extension changed since you last allowed it. It stays off until you allow what it asks for now.', '呢個擴充功能喺你上次允許之後有改動。喺你允許佢而家要求嘅權限之前，佢會保持關閉。') : tr('This extension stays off until you allow exactly what it asks for.', '喺你允許佢要求嘅權限之前，呢個擴充功能會保持關閉。')));
      const list = plain('ul', 'ext-permission-list');
      for (const permission of item.permissions) { const row = plain('li', permission.isNew ? 'is-new' : '', tr(permission.en, permission.yue)); if (permission.isNew) row.prepend(plain('strong', '', tr('New: ', '新增：'))); list.append(row); }
      if (!item.permissions.length) list.append(plain('li', '', tr('No permissions: it receives only the event name.', '冇權限：佢只會收到事件名稱。')));
      content.append(list, plain('p', 'ext-hooks', tr('It runs: ', '佢會喺呢啲時候執行：') + item.hooks.map(hook => tr(hook.en, hook.yue)).join(' · ')));
      content.append(plain('p', 'ext-caveat', pair(data?.unenforceable)));
      const actions = plain('div'); actions.slot = 'actions';
      const keepOff = button('Keep it off', '保持關閉', () => dialog.close('cancel'), {variant: 'text', icon: 'cancel'});
      const allow = button('Allow and switch on', '允許並開啟', () => dialog.close('allow'), {variant: 'primary', icon: 'check'});
      actions.append(keepOff, allow);
      dialog.append(headline, content, actions);
      dialog.addEventListener('close', () => { const value = dialog.returnValue; dialog.remove(); if (consentDialog === dialog) consentDialog = null; resolve(value === 'allow'); }, {once: true});
      doc.body.append(dialog);
      if (typeof dialog.show === 'function') void dialog.show(); else dialog.setAttribute('open', '');
      queueMicrotask(() => keepOff.focus());
    });
  }

  async function review(item) {
    if (await askConsent(item) !== true) { say(tr('Kept off. Nothing was allowed.', '保持關閉，冇允許任何權限。')); return; }
    await request('consent', {id: item.id, version: item.version, permissions: item.permissions.map(p => p.id)});
    say(tr('Allowed and switched on: ', '已允許並開啟：') + name(item));
  }
  async function toggle(item, enabled) {
    if (enabled && ['needs-consent', 'changed'].includes(item.state)) return review(item);
    await request('setEnabled', {id: item.id, enabled});
    say((enabled ? tr('Switched on: ', '已開啟：') : tr('Switched off: ', '已關閉：')) + name(item));
  }
  async function remove(item) {
    const affected = tr('The extension "', '擴充功能「') + name(item) + tr('" and its folder are removed. Its recent run history goes too.', '」同佢嘅資料夾會被移除，最近執行記錄亦會一併刪除。');
    if (typeof confirmDestructive === 'function' && await confirmDestructive('desktop.extension-remove', affected) !== true) { say(tr('Remove cancelled. Nothing changed.', '已取消移除，冇任何更改。')); return; }
    await request('remove', {id: item.id});
    say(tr('Removed: ', '已移除：') + name(item));
  }
  async function addFromFolder() {
    const picked = await request('pickFolder', {});
    if (!picked.picked) return;
    let outcome = await request('addFromFolder', {token: picked.token});
    if (outcome.needsReplace) {
      const affected = tr(`Version ${outcome.current} of "${picked.name}" is replaced by version ${outcome.incoming}. It stays off until you allow its permissions again.`, `「${picked.name}」嘅 ${outcome.current} 版會由 ${outcome.incoming} 版取代。喺你再次允許權限之前，佢會保持關閉。`);
      if (typeof confirmDestructive === 'function' && await confirmDestructive('desktop.extension-replace', affected) !== true) { say(tr('Kept the installed version.', '保留已安裝嘅版本。')); return; }
      outcome = await request('addFromFolder', {token: picked.token, replace: true});
    }
    if (outcome.added) { say(tr('Added: ', '已加入：') + picked.name); if (outcome.extension?.state !== 'on') await review(outcome.extension); }
  }

  /** The same actions serve the row buttons, the right-click menu and the command palette. */
  function actionsFor(item) {
    const s = item.state;
    return [
      {id: 'toggle', label: s === 'on' ? ['Switch off', '關閉'] : ['Switch on', '開啟'], icon: s === 'on' ? 'pause' : 'play', disabled: s === 'error' || s === 'paused', run: () => act(() => toggle(item, s !== 'on'))},
      {id: 'review', label: ['Review permissions', '檢查權限'], icon: 'shield', disabled: s === 'error', run: () => act(() => review(item))},
      {id: 'remove', label: ['Remove', '移除'], icon: 'delete', danger: true, run: () => act(() => remove(item))}
    ];
  }

  function renderItem(item) {
    const card = plain('article', 'ext-card');
    card.dataset.extensionId = item.id;
    card.dataset.state = item.state;
    card.tabIndex = 0;
    const head = plain('div', 'ext-head');
    const title = plain('h3', '', name(item));
    const [en, yue, glyphName] = STATE[item.state] ?? STATE.off;
    const chip = plain('span', 'ext-chip'); chip.append(glyph(glyphName), plain('span', '', tr(en, yue)));
    chip.dataset.state = item.state;
    head.append(title, chip);
    if (item.version) head.append(plain('span', 'ext-meta', 'v' + item.version));
    if (item.builtIn) head.append(help(plain('span', 'ext-meta', item.modified ? tr('Built in, changed by you', '內置，你改過') : tr('Built in', '內置')), 'Built-in extensions update with the app until you change their files.', '內置擴充功能會跟 App 更新，直至你改咗佢嘅檔案。'));
    card.append(head);
    if (item.error) {
      card.append(plain('p', 'ext-error', tr('Manifest error in ', 'Manifest 錯誤，位置：') + item.error.field + ': ' + item.error.message));
      card.append(plain('p', 'ext-meta', tr('Folder: ', '資料夾：') + item.folderName));
    } else {
      card.append(plain('p', 'ext-description', describe(item)));
      const facts = plain('dl', 'ext-facts');
      const fact = (labelEn, labelYue, value) => { facts.append(plain('dt', '', tr(labelEn, labelYue)), plain('dd', '', value)); };
      fact('Hooks', '掛鈎', item.hooks.map(hook => tr(hook.en, hook.yue)).join(' · '));
      if (item.actions.length) fact('Actions it adds', '加入嘅動作', item.actions.map(a => (getLanguage() === 'yue' && a.titleYue) ? a.titleYue : a.title).join(' · '));
      fact('Permissions', '權限', item.permissions.length ? item.permissions.map(p => tr(p.en, p.yue)).join(' · ') : tr('None', '冇'));
      fact('Runs with', '執行環境', item.runtime + ' · ' + tr('time limit ', '時間上限 ') + Math.round(item.timeoutMs / 1000) + tr(' s', ' 秒'));
      if (item.author) fact('Author', '作者', item.author);
      card.append(facts);
    }
    const row = plain('div', 'studio-row');
    for (const action of actionsFor(item)) row.append(button(action.label[0], action.label[1], action.run, {disabled: busy || action.disabled, icon: action.icon, variant: action.id === 'toggle' && item.state !== 'on' ? 'primary' : 'outlined'}));
    card.append(row);
    if (item.runs?.length) {
      const runs = plain('details', 'ext-runs');
      runs.append(plain('summary', '', tr('Recent runs', '最近執行') + ' (' + item.runs.length + ')'));
      const list = plain('ol');
      for (const run of item.runs.slice().reverse()) {
        const status = RUN_STATUS[run.status] ?? [run.status, run.status];
        list.append(plain('li', run.status === 'done' ? '' : 'is-failure', `${new Date(run.at).toLocaleString(getLanguage() === 'yue' ? 'zh-HK' : 'en')} · ${run.action ?? run.event} · ${tr(...status)} · ${run.durationMs ?? 0} ms${run.message ? ' · ' + run.message : ''}`));
      }
      runs.append(list); card.append(runs);
    }
    return card;
  }

  function render() {
    search?.destroy(); search = null;
    section.replaceChildren();
    const header = plain('header', 'ext-header');
    const title = plain('h2', '', tr('Extensions', '擴充功能')); title.id = 'extensions-title';
    header.append(title, plain('p', 'studio-lede', tr('Extensions add actions to files in an unlocked drive, react when a drive is unlocked or locked, and copy the encrypted storage elsewhere. Each runs as its own program and only when needed.', '擴充功能可以為已解鎖磁碟入面嘅檔案加動作、喺磁碟解鎖或者鎖上嗰陣做嘢，亦可以將加密儲存複製去其他地方。每個都係獨立程式，只會喺需要時執行。')));
    section.append(header);
    const bar = plain('div', 'studio-row ext-toolbar');
    const master = kit.toggle('Extensions on', '擴充功能開啟', data?.master !== false, value => act(async () => { await request('setMaster', {enabled: value}); say(value ? tr('Extensions are on.', '擴充功能已開啟。') : tr('Every extension is paused.', '所有擴充功能已暫停。')); }), {hint: tr('The master switch pauses every extension at once without changing each one’s own setting.', '總開關會一次過暫停所有擴充功能，唔會改每個擴充功能自己嘅設定。')});
    bar.append(master,
      button('Add from folder', '從資料夾加入', () => act(addFromFolder), {icon: 'add', disabled: busy}),
      button('Open extensions folder', '開啟擴充功能資料夾', () => act(() => request('openFolder', {})), {icon: 'explorer'}),
      button('Reload', '重新載入', () => act(async () => { await request('reload', {}); say(tr('Reloaded.', '已重新載入。')); }), {icon: 'refresh'}));
    section.append(bar);
    const status = kit.status(); status.dataset.role = 'status'; status.textContent = message; if (tone) status.dataset.tone = tone;
    section.append(status);
    if (!data) { section.append(plain('p', 'studio-status', tr('The extension host is unavailable.', '擴充功能主機用唔到。'))); return; }
    const searchHost = plain('div', 'ext-search'); section.append(searchHost);
    const list = plain('div', 'ext-list'); list.setAttribute('role', 'list'); section.append(list);
    const paint = items => {
      list.replaceChildren();
      if (!data.extensions.length) { list.append(plain('p', 'ext-empty', tr('No extensions yet. Add one from a folder.', '暫時未有擴充功能，可以從資料夾加入。'))); return; }
      if (!items.length) { list.append(plain('p', 'ext-empty', tr('No extension matches the search.', '冇擴充功能符合搜尋。'))); return; }
      for (const item of items) { const card = renderItem(item); card.setAttribute('role', 'listitem'); list.append(card); }
    };
    const rows = data.extensions.map(item => ({...item, path: [name(item), item.id, describe(item), item.state, ...(item.hooks ?? []).map(h => h.id), ...(item.permissions ?? []).map(p => p.id), ...(item.actions ?? []).map(a => a.title)].join(' ')}));
    search = createScopedSearch(searchHost, text => text, async () => { visible = await search.filter(rows); if (alive) paint(visible); }, tr('Search extensions', '搜尋擴充功能'));
    paint(visible ? rows.filter(row => visible.some(item => item.id === row.id)) : rows);
    section.append(plain('p', 'ext-caveat', pair(data.unenforceable)));
  }

  disposers.push(registerContextActions(section, ({target}) => {
    const card = target?.closest?.('.ext-card');
    const item = card && data?.extensions.find(entry => entry.id === card.dataset.extensionId);
    if (!item) return null;
    return actionsFor(item).map(action => ({id: 'extensions:' + action.id, label: tr(...action.label), icon: action.icon, danger: action.danger, disabled: action.disabled, run: action.run}));
  }));
  if (typeof registerCommands === 'function') {
    const off = registerCommands([
      {id: 'extensions:add', label: {en: 'Add an extension from a folder', yue: '從資料夾加入擴充功能'}, run: () => act(addFromFolder)},
      {id: 'extensions:open-folder', label: {en: 'Open the extensions folder', yue: '開啟擴充功能資料夾'}, run: () => act(() => request('openFolder', {}))},
      {id: 'extensions:reload', label: {en: 'Reload extensions', yue: '重新載入擴充功能'}, run: () => act(() => request('reload', {}))},
      {id: 'extensions:master', label: {en: 'Switch all extensions on or off', yue: '開啟或者關閉所有擴充功能'}, run: () => act(() => request('setMaster', {enabled: data?.master === false}))}
    ]);
    if (typeof off === 'function') disposers.push(off);
  }
  kit.onLanguage(() => { if (alive) render(); });
  if (typeof subscribe === 'function') { const off = subscribe(event => { if (event?.type === 'changed' && !busy) void load(); }); if (typeof off === 'function') disposers.push(off); }
  void load();
  return {refresh: load, setLanguage: render, destroy() { alive = false; search?.destroy(); consentDialog?.remove(); disposers.splice(0).forEach(off => off()); kit.destroy(); section.remove(); }};
}

/**
 * Adds the switched-on extensions' file actions to a file's right-click menu. `getFile(path)` returns the file's path relative to
 * the unlocked drive, or null when the target is not a file row.
 */
export function registerExtensionFileActions(target, {request, getFile, onResult = () => {}, getLanguage = () => 'en'}) {
  const cache = new Map(), resolved = new Map();
  function prime(file) {
    if (!cache.has(file)) cache.set(file, request('actionsForFile', {file}).then(result => { resolved.set(file, result.actions); return result.actions; }, () => { resolved.set(file, []); return []; }));
    return cache.get(file);
  }
  const onHover = event => { const file = getFile(event.target); if (file) void prime(file); };
  target.addEventListener('pointerover', onHover);
  target.addEventListener('focusin', onHover);
  const off = registerContextActions(target, ({target: node}) => {
    const file = getFile(node);
    if (!file) return null;
    const actions = resolved.get(file);
    // Actions are looked up when the pointer or focus reaches the file; until the answer arrives the menu has no extension items.
    if (!actions) { void prime(file); return null; }
    return actions.map(action => ({id: `extension:${action.id}:${action.action}`, section: 'extensions', icon: 'tools', label: ((getLanguage() === 'yue' && action.titleYue) ? action.titleYue : action.title) + ' (' + action.extension + ')',
      run: async () => { cache.clear(); resolved.clear(); try { onResult(await request('runAction', {id: action.id, action: action.action, file})); } catch (error) { onResult({ok: false, status: 'failed', reason: errorText(error)}); } }}));
  });
  return () => { off(); target.removeEventListener('pointerover', onHover); target.removeEventListener('focusin', onHover); };
}

export const EXTENSIONS_STYLES = ['./features/extensions/extensions.css', './features/studio-kit.css'];
