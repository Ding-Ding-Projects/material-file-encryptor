import {createKit, errorText} from '../studio-kit.js';

const TARGET_ORDER = ['inno', 'nsis', 'msi', 'squirrel', 'sfx', 'zip', 'vhdx'];
const TARGET_TEXT = {inno: ['Inno Setup', 'Inno Setup'], nsis: ['NSIS', 'NSIS'], msi: ['WiX MSI', 'WiX MSI'], squirrel: ['Squirrel.Windows', 'Squirrel.Windows'], sfx: ['7-Zip self-extracting', '7-Zip 自解壓'], zip: ['Zip archive', 'Zip 壓縮檔'], vhdx: ['Virtual disk', '虛擬磁碟']};
const STATE_TEXT = {
  waiting: ['Waiting', '等緊'], building: ['Building', '建置中'], built: ['Built', '已建置'], failed: ['Failed', '失敗'], skipped: ['Needs Windows', '要 Windows'],
  cancelled: ['Cancelled', '已取消'], off: ['Off', '已關'], none: ['Not built', '未建置']
};
const TOOL_TEXT = {ready: ['ready', '準備好'], missing: ['not installed', '未安裝'], changed: ['changed since pinned', '釘選之後有改動'], 'windows-only': ['Windows only', '只限 Windows']};
const TABS = [['project', 'Project', '項目'], ['pages', 'Setup pages', '安裝頁面'], ['payload', 'Payload', '內容'], ['log', 'Build log', '建置記錄'], ['test', 'Install test', '安裝測試']];
const PAGE_TEXT = {
  welcome: ['Welcome', '歡迎', 'Greets and names the app', '打招呼同介紹程式'], license: ['Licence', '授權', 'A file to agree to', '要同意嘅檔案'], readme: ['Read me', '讀我', 'Short notes before install', '安裝前嘅簡短說明'],
  directory: ['Install folder', '安裝資料夾', 'Where files go', '檔案放喺邊'], shortcuts: ['Shortcuts', '捷徑', 'Start menu and desktop', '開始功能表同桌面'], progress: ['Installing', '安裝中', 'Always shown', '一定會顯示'], finish: ['Finish', '完成', 'Optionally starts the app', '可以順手開程式']
};
const PAGE_ORDER = ['welcome', 'license', 'readme', 'directory', 'shortcuts', 'progress', 'finish'];
const size = bytes => bytes >= 1 << 30 ? (bytes / (1 << 30)).toFixed(2) + ' GB' : bytes >= 1 << 20 ? (bytes / (1 << 20)).toFixed(1) + ' MB' : bytes >= 1024 ? Math.round(bytes / 1024) + ' KB' : bytes + ' B';

/**
 * Installer builder: one installer.isproj.json project builds every installer this app ships. Builds, tool fetches and the
 * install test all run in the main process; this page asks and shows. Nothing is ever signed.
 */
export function mountInstallerBuilder(root, {request, subscribe, confirmDestructive, getLanguage = () => 'en', subscribeLanguage} = {}) {
  if (typeof request !== 'function') throw new Error('The installer builder host is required.');
  const kit = createKit(root, {getLanguage, subscribeLanguage});
  const {tr, plain, el} = kit;
  const state = {status: null, draft: null, base: null, selected: 'inno', tab: 'project', page: 'welcome', payload: null, test: null, convert: null, live: null, log: [], busy: false, message: '', tone: ''};
  let alive = true, stopEvents = null, logNode = null;
  const section = plain('section', 'studio-suite installer-builder');
  root.append(section);
  const words = pair => tr(...pair);
  const say = (message, tone = '') => { state.message = message; state.tone = tone; const node = section.querySelector('[data-role="status"]'); if (node) { node.textContent = message; if (tone) node.dataset.tone = tone; else delete node.dataset.tone; } };

  async function refresh() {
    try {
      state.status = await request('status');
      // Unsaved edits survive a refresh; the draft follows the saved project only while it has no edits of its own.
      const saved = state.status.project ? JSON.stringify(state.status.project) : null;
      if (!saved) { state.draft = null; state.base = null; }
      else if (state.draft && JSON.stringify(state.draft) === saved) state.base = saved;
      else if (!state.draft || JSON.stringify(state.draft) === state.base) { state.draft = structuredClone(state.status.project); state.base = saved; }
      else if (saved !== state.base) { state.base = saved; say(tr('The project changed on disk. Your unsaved edits are kept; save to replace it, or undo to load it.', '項目喺磁碟上改咗。你未儲存嘅更改會保留；儲存就會取代，取消更改就會載入。'), 'warning'); }
    }
    catch (error) { say(errorText(error), 'error'); }
    if (alive) render();
  }
  async function act(label, work) {
    if (state.busy) return;
    state.busy = true; say(tr('Working: ', '處理中：') + label); render();
    try { const outcome = await work(); say(outcome?.detail ?? ''); }
    catch (error) { say(errorText(error), 'error'); }
    finally { state.busy = false; await refresh(); }
  }

  function targetState(id) {
    const project = state.status?.project;
    if (!project?.targets[id]) return 'off';
    const live = state.live?.targets?.[id] ?? state.status?.job?.targets?.[id];
    if (live) return live.state;
    return state.status?.receipt?.results?.find(r => r.target === id)?.state ?? 'none';
  }
  const targetResult = id => state.live?.targets?.[id] ?? state.status?.job?.targets?.[id] ?? state.status?.receipt?.results?.find(r => r.target === id) ?? null;
  const running = () => !!(state.live?.running || state.status?.job?.state === 'running');

  function onEvent(event) {
    if (!alive || !event) return;
    if (event.type === 'build') {
      state.live ??= {running: true, targets: {}};
      if (event.type === 'build' && event.target && event.state) state.live.targets[event.target] = {state: event.state, error: event.error, outputs: event.outputs, missingTool: event.missingTool};
      if (event.line) { state.log.push('[' + event.target + '] ' + event.line); if (state.log.length > 2000) state.log.splice(0, state.log.length - 2000); if (logNode) { logNode.textContent = state.log.join('\n'); logNode.scrollTop = logNode.scrollHeight; return; } }
      render();
    } else if (event.type === 'build-done') {
      if (state.live) state.live.running = false;
      say(event.error ? event.error : tr('Build finished. The receipt lists every installer and its SHA-256.', '建置完成。收據列出每個安裝程式同佢嘅 SHA-256。'), event.error ? 'error' : '');
      void refresh();
    } else if (event.type === 'tool') say(event.say);
  }

  function renderTools(host) {
    const list = el('ul', {class: 'ib-tools', 'aria-label': tr('Pinned build tools', '已釘選嘅建置工具')});
    for (const tool of state.status?.tools ?? []) {
      const item = plain('li', 'ib-tool'); item.dataset.state = tool.state;
      item.append(plain('strong', '', tool.name), plain('span', '', tool.version === 'app' ? tr('built in', '內置') : tool.version + ' · ' + words(TOOL_TEXT[tool.state] ?? TOOL_TEXT.missing) + (tool.pinned ? tr(' · SHA-256 pinned', ' · SHA-256 已釘選') : '')));
      if (tool.state === 'missing') item.append(kit.button('Fetch', '下載', () => act(tr('fetching ', '下載緊 ') + tool.name, async () => { await request('fetchTool', {tool: tool.id}); return {detail: tool.name + tr(' is ready and pinned.', ' 準備好並已釘選。')}; }), {icon: 'download', disabled: state.busy || running()}));
      if (tool.state === 'changed') item.append(kit.button('Trust this copy', '信任呢個版本', () => act(tr('trusting ', '信任緊 ') + tool.name, async () => {
        if (typeof confirmDestructive === 'function' && await confirmDestructive('desktop.installer-trust-tool', tool.name + tr(' at ', ' 喺 ') + tool.file + tr(' no longer matches its pinned SHA-256. Trust it only if you replaced it yourself.', ' 已經唔再符合釘選嘅 SHA-256。只有你自己換咗先好信任。')) !== true) return {detail: tr('Kept the old pin. Builds that need it stay blocked.', '保留舊嘅釘選，需要佢嘅建置會繼續被擋。')};
        await request('trustTool', {tool: tool.id}); return {detail: tr('New copy pinned.', '新版本已釘選。')};
      }), {icon: 'check', disabled: state.busy}));
      list.append(item);
    }
    host.append(list);
  }

  function renderTargets(host) {
    const project = state.status.project, names = state.status.names ?? {};
    const built = TARGET_ORDER.filter(id => targetState(id) === 'built');
    host.append(plain('p', 'ib-count', tr('Targets · ', '目標 · ') + TARGET_ORDER.filter(id => project.targets[id]).length + tr(' of ' + TARGET_ORDER.length + ' switched on · ', ' / ' + TARGET_ORDER.length + ' 已開 · ') + built.length + tr(' built · unsigned', ' 已建置 · 未簽署')));
    const list = el('ul', {class: 'ib-targets', 'aria-label': tr('Installer targets', '安裝程式目標')});
    for (const id of TARGET_ORDER) {
      const s = targetState(id), result = targetResult(id);
      const item = plain('li', 'ib-target'); item.dataset.state = s; item.dataset.selected = String(state.selected === id);
      const pick = el('button', {class: 'ib-target-pick', 'aria-pressed': String(state.selected === id)}, []);
      const bytes = result?.outputs?.reduce((n, o) => n + o.bytes, 0);
      pick.append(plain('strong', '', words(TARGET_TEXT[id])), plain('span', 'ib-file', (id === 'squirrel' ? 'Setup.exe, RELEASES, .nupkg' : names[id] ?? '') + (id === 'vhdx' ? tr(' · needs administrator approval', ' · 要管理員批准') : '') + (bytes ? ' · ' + size(bytes) : '')));
      pick.addEventListener('click', () => { state.selected = id; state.test = null; if (s === 'failed') state.tab = 'log'; render(); });
      const chip = plain('span', 'ib-state', words(STATE_TEXT[s] ?? STATE_TEXT.none));
      const toggle = kit.toggle('Build', '建置', project.targets[id], value => act(tr('saving', '儲存中'), async () => { const next = structuredClone(project); next.targets[id] = value; await request('save', {project: next}); }), {disabled: state.busy || running()});
      item.append(pick, chip, toggle);
      list.append(item);
    }
    host.append(list);
  }

  function renderProject(host) {
    const d = state.draft;
    const set = (path, value) => { const parts = path.split('.'); let node = d; for (const p of parts.slice(0, -1)) node = node[p]; node[parts.at(-1)] = value; };
    const form = plain('div', 'ib-form');
    form.append(
      kit.textField('Product name', '產品名稱', d.product.name, v => set('product.name', v)),
      kit.textField('Version', '版本', d.product.version, v => set('product.version', v), {hint: '1.2.3'}),
      kit.textField('Publisher', '發行者', d.product.publisher, v => set('product.publisher', v)),
      kit.textField('Program file inside the payload', '內容入面嘅程式檔', d.product.exe, v => set('product.exe', v)),
      kit.textField('Icon (.ico) inside the payload', '內容入面嘅圖示 (.ico)', d.product.icon, v => set('product.icon', v)),
      kit.textField('Payload folder', '內容資料夾', d.payload.folder, v => set('payload.folder', v)),
      kit.textField('Leave out (one pattern per line)', '排除（每行一個樣式）', d.payload.exclude.join('\n'), v => set('payload.exclude', v.split(/\r?\n/).map(x => x.trim()).filter(Boolean)), {multiline: true, rows: 3}),
      kit.textField('Output folder', '輸出資料夾', d.output, v => set('output', v)),
      kit.select('Install for', '安裝畀', [['user', tr('This user', '呢個用戶')], ['machine', tr('Everyone on this PC', '呢部電腦所有人')]], d.install.scope, v => set('install.scope', v)),
      kit.toggle('Start menu shortcut', '開始功能表捷徑', d.install.startMenu, v => set('install.startMenu', v)),
      kit.toggle('Desktop shortcut', '桌面捷徑', d.install.desktop, v => set('install.desktop', v)),
      kit.toggle('Start the app when setup finishes', '安裝完開啟程式', d.install.launchAfter, v => set('install.launchAfter', v))
    );
    const facts = el('dl', {class: 'ib-facts'});
    facts.append(el('dt', {}, [tr('App id', '程式 ID')]), el('dd', {}, [d.product.appId + tr(' · kept across versions so upgrades replace the old install', ' · 每個版本都一樣，升級先會取代舊安裝')]));
    const note = plain('p', 'ib-unsigned', tr('Signing is off. Every installer must report NotSigned, and Windows SmartScreen may warn on first run.', '簽署已關。每個安裝程式都一定要係 NotSigned，Windows SmartScreen 第一次運行可能會警告。'));
    const actions = plain('div', 'studio-row');
    actions.append(
      kit.button('Save project', '儲存項目', () => act(tr('saving', '儲存中'), async () => { await request('save', {project: d}); return {detail: tr('Saved to installer.isproj.json.', '已儲存到 installer.isproj.json。')}; }), {variant: 'primary', icon: 'save', disabled: state.busy || running()}),
      kit.button('Undo changes', '取消更改', () => { state.draft = structuredClone(state.status.project); state.base = JSON.stringify(state.status.project); render(); }, {icon: 'undo', disabled: state.busy})
    );
    host.append(form, facts, note, actions);
  }

  function renderPages(host) {
    const d = state.draft, pages = d.pages;
    const save = () => act(tr('saving', '儲存中'), async () => { await request('save', {project: d}); return {detail: tr('Saved. Every page-based installer follows these pages.', '已儲存。所有有頁面嘅安裝程式都會跟呢啲頁面。')}; });
    const flow = el('ol', {class: 'ib-flow', 'aria-label': tr('Setup pages in order', '安裝頁面次序')});
    for (const id of PAGE_ORDER) {
      const fixed = id === 'progress', shown = fixed || pages[id].show;
      const item = plain('li', 'ib-flow-page'); item.dataset.shown = String(shown); item.dataset.selected = String(state.page === id);
      const pick = el('button', {class: 'ib-flow-pick', 'aria-pressed': String(state.page === id)}, []);
      pick.append(plain('strong', '', words(PAGE_TEXT[id].slice(0, 2))), plain('span', '', shown ? tr(PAGE_TEXT[id][2], PAGE_TEXT[id][3]) : tr('Hidden', '已隱藏')));
      pick.addEventListener('click', () => { state.page = id; render(); });
      item.append(pick); flow.append(item);
    }
    host.append(flow);
    const id = state.page, page = pages[id];
    const card = plain('div', 'ib-page-edit');
    card.append(plain('h4', '', words(PAGE_TEXT[id].slice(0, 2))));
    if (id === 'progress') card.append(plain('p', 'studio-lede', tr('The installing page always shows, so people can see setup is working.', '安裝中頁面一定會顯示，等人知道安裝緊。')));
    else card.append(kit.toggle('Show this page', '顯示呢頁', page.show, value => { page.show = value; if (value && 'file' in page && !page.file) say(tr('Choose a file for this page before saving.', '儲存之前揀一個檔案畀呢頁。'), 'warning'); render(); }));
    if ('title' in (page ?? {})) card.append(kit.textField('Page title', '頁面標題', page.title, v => { page.title = v; }), kit.textField('Text', '內容', page.text, v => { page.text = v; }, {multiline: true, rows: 3}));
    if ('file' in (page ?? {})) {
      card.append(plain('p', 'ib-file-line', page.file ? tr('File: ', '檔案：') + page.file : tr('No file chosen yet.', '未揀檔案。')));
      card.append(kit.button('Choose a file', '揀檔案', () => act(tr('choosing a file', '揀緊檔案'), async () => { const r = await request('chooseFile'); if (r.file) { page.file = r.file; page.show = true; } }), {icon: 'file', disabled: state.busy}));
    }
    const preview = el('figure', {class: 'ib-preview', 'aria-label': tr('Preview of this page', '呢頁嘅預覽')});
    const body = plain('div', 'ib-preview-body');
    const title = page?.title ?? (id === 'directory' ? tr('Choose where to install', '揀安裝位置') : id === 'shortcuts' ? tr('Shortcuts', '捷徑') : id === 'progress' ? tr('Installing', '安裝中') : words(PAGE_TEXT[id].slice(0, 2)));
    body.append(plain('strong', '', title), plain('span', '', page?.text ?? (page?.file ? tr('Shows ', '顯示 ') + page.file : id === 'directory' ? (d.install.scope === 'user' ? '%LOCALAPPDATA%\\Programs\\' : '%ProgramFiles%\\') + d.product.name : id === 'shortcuts' ? tr('Start menu and desktop shortcut choices', '開始功能表同桌面捷徑選擇') : tr('Copying files…', '複製緊檔案…'))));
    preview.append(plain('div', 'ib-preview-bar', d.product.name + ' ' + d.product.version + tr(' Setup', ' 安裝')), body);
    if (page && !page.show) preview.dataset.hidden = 'true';
    card.append(preview);
    card.append(plain('p', 'ib-unsigned', tr('Inno Setup and NSIS show every page. WiX MSI shows welcome, licence, folder, installing and finish, and always has a licence page when any page shows. Squirrel, portable, zip and disk installers have no pages.', 'Inno Setup 同 NSIS 會顯示所有頁面。WiX MSI 會顯示歡迎、授權、資料夾、安裝中同完成，只要有任何頁面就一定有授權頁。Squirrel、可攜、zip 同磁碟冇頁面。')));
    const actions = plain('div', 'studio-row');
    actions.append(kit.button('Save project', '儲存項目', save, {variant: 'primary', icon: 'save', disabled: state.busy || running()}), kit.button('Undo changes', '取消更改', () => { state.draft = structuredClone(state.status.project); state.base = JSON.stringify(state.status.project); render(); }, {icon: 'undo', disabled: state.busy}));
    card.append(actions);
    host.append(card);
  }

  function renderConvert(host) {
    const c = state.convert;
    const card = plain('div', 'ib-convert');
    card.append(plain('h3', '', tr('Convert ', '轉換 ') + c.name));
    card.append(plain('p', 'studio-lede', tr('Read on this PC only; nothing in the script runs and the file is not changed. Every target starts switched on and signing stays off.', '只喺呢部電腦讀取；腳本入面嘅嘢唔會運行，檔案亦唔會改。所有目標預設開啟，簽署保持關閉。')));
    const kept = el('ul', {class: 'ib-kept', 'aria-label': tr('Carried over', '已帶過嚟')});
    for (const k of c.kept) kept.append(plain('li', '', k.label + ': ' + k.value));
    const lost = el('ul', {class: 'ib-lost', 'aria-label': tr('Not carried over, so check these', '冇帶過嚟，請檢查')});
    for (const l of c.lost) lost.append(plain('li', '', l));
    card.append(plain('h4', '', tr('Carried over', '已帶過嚟')), kept);
    if (c.lost.length) card.append(plain('h4', '', tr('Not carried over, so check these', '冇帶過嚟，請檢查')), lost);
    const actions = plain('div', 'studio-row');
    actions.append(
      kit.button('Create this project', '建立呢個項目', () => act(tr('creating the project', '建立項目中'), async () => { await request('createFromChosen'); state.convert = null; return {detail: tr('Created installer.isproj.json from the script. Check the Project and Setup pages tabs, then build.', '已由腳本建立 installer.isproj.json。檢查項目同安裝頁面分頁，然後建置。')}; }), {variant: 'primary', icon: 'add', disabled: state.busy}),
      kit.button('Cancel', '取消', () => { state.convert = null; render(); }, {icon: 'cancel', variant: 'text'}));
    card.append(actions);
    host.append(card);
  }

  function renderPayload(host) {
    if (!state.payload) {
      host.append(kit.button('Read the payload folder', '讀取內容資料夾', () => act(tr('reading the payload', '讀取內容中'), async () => { state.payload = await request('payload'); }), {icon: 'folder', disabled: state.busy}));
      return;
    }
    const p = state.payload;
    host.append(plain('p', 'studio-lede', p.files + tr(' files · ', ' 個檔案 · ') + size(p.bytes) + (p.left.length ? tr(' · left out: ', ' · 已排除：') + p.left.slice(0, 6).map(x => x.relative + (x.why === 'link' ? tr(' (link)', '（連結）') : '')).join(', ') + (p.left.length > 6 ? '…' : '') : '')));
    const tree = el('ul', {class: 'ib-tree', role: 'tree', 'aria-label': tr('Payload', '內容')});
    const walk = (node, parent, depth) => {
      for (const dir of node.dirs) {
        const item = el('li', {role: 'treeitem', 'aria-expanded': String(depth < 1)});
        const details = el('details', depth < 1 ? {open: true} : {});
        details.append(el('summary', {}, [dir.name + ' · ' + size(dir.bytes)]));
        const group = el('ul', {role: 'group'}); walk(dir, group, depth + 1); details.append(group);
        item.append(details); parent.append(item);
      }
      for (const file of node.files.slice(0, 400)) parent.append(el('li', {role: 'treeitem'}, [file.name + ' · ' + size(file.bytes)]));
      if (node.files.length > 400) parent.append(el('li', {}, [tr('…and ', '…仲有 ') + (node.files.length - 400) + tr(' more', ' 個')]));
    };
    walk(p.tree, tree, 0);
    host.append(tree, kit.button('Read again', '再讀一次', () => { state.payload = null; render(); }, {icon: 'refresh', variant: 'text'}));
  }

  function renderLog(host) {
    const result = targetResult(state.selected);
    if (result?.state === 'failed') { const alert = plain('div', 'ib-alert', result.error); alert.setAttribute('role', 'alert'); host.append(alert); }
    const lines = state.log.length ? state.log : (state.status?.job?.log ?? []).map(e => '[' + e.target + '] ' + e.line);
    logNode = plain('pre', 'ib-log', lines.length ? lines.join('\n') : tr('No build has run in this session. The last receipt is listed under Project and in the output folder.', '呢次未建置過。上次嘅收據喺輸出資料夾。'));
    logNode.tabIndex = 0; logNode.setAttribute('aria-label', tr('Build log', '建置記錄'));
    host.append(logNode);
    if (result?.outputs?.length) {
      const facts = el('dl', {class: 'ib-facts'});
      for (const o of result.outputs) facts.append(el('dt', {}, [o.file]), el('dd', {}, [size(o.bytes) + ' · SHA-256 ' + o.sha256 + ' · ' + o.signature]));
      host.append(facts);
    }
  }

  function renderTest(host) {
    const id = state.selected, project = state.status.project;
    host.append(plain('p', 'studio-lede', tr('Installs silently into a throwaway folder under your user profile, starts the app, checks the uninstall entry, then uninstalls and checks nothing is left.', '靜默安裝到你用戶資料夾入面一個臨時資料夾，開程式，檢查解除安裝項目，然後解除安裝並檢查冇剩低嘢。')));
    const testable = ['inno', 'nsis', 'msi'].includes(id), userScope = project.install.scope === 'user', built = targetState(id) === 'built';
    if (!testable) host.append(plain('p', 'studio-status', tr('Pick Inno Setup, NSIS or WiX MSI. Squirrel, portable and zip outputs are checked by their build.', '揀 Inno Setup、NSIS 或 WiX MSI。Squirrel、可攜同 zip 喺建置時已經檢查。')));
    else if (!userScope) host.append(plain('p', 'studio-status', tr('This project installs for everyone, which needs administrator approval. Test it by hand.', '呢個項目會安裝畀所有人，要管理員批准。請自己手動測試。')));
    const list = el('ul', {class: 'ib-checks', 'aria-label': tr('Install test checks', '安裝測試檢查')});
    for (const c of state.test?.checks ?? []) { const li = plain('li', '', c.label + ' · ' + c.note); li.dataset.ok = String(c.ok); list.append(li); }
    host.append(list, kit.button('Test this installer', '測試呢個安裝程式', () => act(tr('testing ', '測試緊 ') + words(TARGET_TEXT[id]), async () => {
      state.test = await request('test', {target: id});
      return {detail: state.test.passed ? tr('Every check passed and the test install was removed.', '全部檢查通過，測試安裝已移除。') : tr('Some checks did not pass. See the list.', '有啲檢查未通過，睇下面列表。')};
    }), {variant: 'primary', icon: 'play', disabled: state.busy || running() || !testable || !userScope || !built}));
  }

  function renderDetail(host) {
    const card = plain('div', 'ib-detail');
    card.append(plain('h3', '', words(TARGET_TEXT[state.selected])));
    const tabs = el('div', {class: 'ib-tabs', role: 'tablist', 'aria-label': tr('Target details', '目標詳情')});
    for (const [id, en, yue] of TABS) {
      const tab = el('button', {role: 'tab', 'aria-selected': String(state.tab === id), tabindex: state.tab === id ? '0' : '-1'}, [tr(en, yue)]);
      tab.addEventListener('click', () => { state.tab = id; render(); });
      tab.addEventListener('keydown', event => { const i = TABS.findIndex(t => t[0] === state.tab); const n = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0; if (n) { event.preventDefault(); state.tab = TABS[(i + n + TABS.length) % TABS.length][0]; render(); section.querySelector('.ib-tabs [aria-selected=true]')?.focus(); } });
      tabs.append(tab);
    }
    const panel = el('div', {class: 'ib-panel', role: 'tabpanel'});
    logNode = null;
    ({project: renderProject, pages: renderPages, payload: renderPayload, log: renderLog, test: renderTest})[state.tab](panel);
    card.append(tabs, panel); host.append(card);
  }

  function render() {
    if (!alive) return;
    section.replaceChildren();
    section.setAttribute('aria-label', tr('Installer builder', '安裝程式建置器'));
    const s = state.status;
    const head = plain('div', 'studio-row');
    head.append(plain('h2', '', tr('Installer builder', '安裝程式建置器')));
    head.append(kit.button(s?.folder ? 'Open another folder' : 'Open a project folder', s?.folder ? '開第二個資料夾' : '開項目資料夾', () => act(tr('choosing a folder', '揀緊資料夾'), async () => { await request('chooseFolder'); state.payload = null; state.draft = null; state.base = null; }), {icon: 'explorer', disabled: state.busy || running()}));
    if (s?.project) {
      if (running()) head.append(kit.button('Cancel the build', '取消建置', () => act(tr('cancelling', '取消中'), async () => { await request('cancel'); return {detail: tr('Cancelling. Finished installers are kept; the current one keeps its earlier output.', '取消中。已完成嘅安裝程式會保留，目前嗰個保留之前嘅輸出。')}; }), {icon: 'cancel'}));
      else head.append(kit.button('Build all', '全部建置', () => act(tr('starting the build', '開始建置'), async () => { state.live = {running: true, targets: {}}; state.log = []; await request('build', {}); return {detail: tr('Building. You can leave this page; progress keeps going.', '建置中。你可以離開呢頁，進度會繼續。')}; }), {variant: 'primary', icon: 'play', disabled: state.busy}));
      head.append(
        kit.button('Build this target', '建置呢個目標', () => act(tr('starting the build', '開始建置'), async () => { state.live = {running: true, targets: {}}; state.log = []; await request('build', {targets: [state.selected]}); }), {icon: 'refresh', disabled: state.busy || running() || !s.project.targets[state.selected]}),
        kit.button('Open output folder', '開輸出資料夾', () => act(tr('opening', '開啟中'), () => request('openOutput')), {icon: 'open', disabled: state.busy}),
        kit.button('Export project', '匯出項目', () => act(tr('exporting', '匯出中'), async () => { const r = await request('saveExport'); return {detail: r.saved ? tr('Exported.', '已匯出。') : ''}; }), {icon: 'export', variant: 'text', disabled: state.busy})
      );
    }
    section.append(head, plain('p', 'studio-lede', tr('One project builds every installer this app ships: Inno Setup, NSIS, WiX MSI, Squirrel, a portable 7-Zip program and a zip. Nothing is signed.', '一個項目建置呢個程式所有安裝程式：Inno Setup、NSIS、WiX MSI、Squirrel、7-Zip 可攜程式同 zip。全部都唔簽署。')));
    if (!s) section.append(plain('p', '', tr('Reading the installer project…', '讀取緊安裝程式項目…')));
    else {
      renderTools(section);
      if (!s.folder || !s.project) {
        const empty = plain('div', 'ib-empty');
        empty.append(plain('h3', '', s.folder ? tr('No installer project yet', '未有安裝程式項目') : tr('Choose the app to build installers for', '揀要建置安裝程式嘅程式')));
        empty.append(plain('p', 'studio-lede', s.folder ? tr('Start from this folder’s package.json: the name, version and electron-builder settings are read, and every target begins switched on. ', '由呢個資料夾嘅 package.json 開始：會讀取名稱、版本同 electron-builder 設定，每個目標預設開啟。') + s.folder : tr('Open the folder that holds the app’s package.json and its build output.', '開放住程式 package.json 同建置輸出嘅資料夾。')));
        const actions = plain('div', 'studio-row');
        if (s.folder) actions.append(
          kit.button('Create from this app', '由呢個程式建立', () => act(tr('creating the project', '建立項目中'), async () => { await request('create'); return {detail: tr('Created installer.isproj.json. Check the Project tab, then build.', '已建立 installer.isproj.json。檢查項目分頁，然後建置。')}; }), {variant: 'primary', icon: 'add', disabled: state.busy}),
          kit.button('Import a project', '匯入項目', () => act(tr('importing', '匯入中'), () => request('chooseImport')), {icon: 'upload', disabled: state.busy}),
          kit.button('Convert an installer script', '轉換安裝程式腳本', () => act(tr('reading the script', '讀取腳本中'), async () => { const r = await request('chooseScript'); if (r.chosen) state.convert = r; }), {icon: 'file', disabled: state.busy}));
        empty.append(actions); section.append(empty);
        if (state.convert) renderConvert(section);
      } else {
        const grid = plain('div', 'studio-grid ib-grid');
        const left = plain('div', 'studio-col'), right = plain('div', 'studio-col');
        renderTargets(left); renderDetail(right);
        grid.append(left, right); section.append(grid);
      }
    }
    const status = kit.status(); status.dataset.role = 'status'; status.textContent = state.message; if (state.tone) status.dataset.tone = state.tone;
    section.append(status);
  }

  if (typeof subscribe === 'function') { const off = subscribe(onEvent); if (typeof off === 'function') stopEvents = off; }
  kit.onLanguage(() => render());
  render();
  void refresh();
  return {refresh, destroy() { alive = false; stopEvents?.(); kit.destroy(); section.remove(); }};
}
