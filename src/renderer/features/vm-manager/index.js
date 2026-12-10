import {createKit, errorText} from '../studio-kit.js';
import {createScopedSearch} from '../../scoped-search.js';
import {ORGANIZER_COLORS, arrangeGuests, emptyOrganizer} from '../../../features/vm-manager/organizer.js';

const STATE_TEXT = {
  running: ['Running', '運行中'], stopped: ['Stopped', '已停止'], poweroff: ['Stopped', '已停止'], stopping: ['Stopping', '停止中'],
  creating: ['Creating', '建立中'], missing: ['Missing', '搵唔到'], failed: ['Needs attention', '需要處理'], unknown: ['Unknown', '未知']
};
const WIZARD_STEPS = [['guest', 'Guest', '客體'], ['machine', 'Machine', '機器'], ['domain', 'Domain', '網域'], ['needs', 'What it needs', '需要乜'], ['create', 'Create', '建立']];

/**
 * Virtual machines: test guests this app created and recorded, in VMware Workstation or VirtualBox. Every action runs in the
 * main process; this page only asks. Machines the app did not create are never listed or changed.
 */
export function mountVmManager(root, {request, subscribe, confirmDestructive, getLanguage = () => 'en', subscribeLanguage} = {}) {
  if (typeof request !== 'function') throw new Error('The virtual machine host is required.');
  const kit = createKit(root, {getLanguage, subscribeLanguage});
  const {tr, plain} = kit;
  const state = {caps: null, catalog: null, guests: [], jobs: [], selected: null, detail: null, provider: 'all', message: '', tone: '', busy: false,
    wizard: null, reveal: null, removeName: '',
    organizer: emptyOrganizer(), groupFilter: 'all', collapsed: [], managing: false, newGroup: {name: '', color: 'blue'}};
  let alive = true, search = null, timer = null, stopEvents = null;
  const section = plain('section', 'studio-suite vm-manager');
  root.append(section);

  const say = (message, tone = '') => { state.message = message; state.tone = tone; const node = section.querySelector('[data-role="status"]'); if (node) { node.textContent = message; if (tone) node.dataset.tone = tone; else delete node.dataset.tone; } };
  const words = pair => tr(...(pair ?? STATE_TEXT.unknown));
  const row = () => plain('div', 'studio-row');

  async function act(label, work) {
    if (state.busy) return;
    state.busy = true; say(tr('Working: ', '處理中：') + label); render();
    try { const outcome = await work(); if (outcome?.detail) say(outcome.detail); else if (state.message.startsWith(tr('Working: ', '處理中：'))) say(''); }
    catch (error) { say(errorText(error), 'error'); }
    finally { state.busy = false; await refresh(); }
  }

  const colorName = id => { const found = ORGANIZER_COLORS.find(item => item.id === id); return found ? tr(found.en, found.yue) : ''; };
  const colorHex = id => ORGANIZER_COLORS.find(item => item.id === id)?.hex ?? 'transparent';
  const colorOptions = (none) => [...(none ? [['', tr(none[0], none[1])]] : []), ...ORGANIZER_COLORS.map(item => [item.id, tr(item.en, item.yue)])];
  // Groups, pins and colour codes only change how the list is shown; no machine is touched.
  async function organize(change, done) {
    try {
      const outcome = await request('organize', change);
      state.organizer = outcome.organizer;
      done?.(outcome);
      say('');
    } catch (error) { say(errorText(error), 'error'); }
    render();
  }
  function swatch(id) {
    const dot = plain('span', 'vm-swatch'); dot.style.setProperty('--vm-swatch', colorHex(id)); dot.setAttribute('aria-hidden', 'true');
    return dot;
  }

  function renderGroupManager(parent) {
    const box = plain('div', 'vm-groups studio-fieldset'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', tr('Groups', '群組'));
    box.append(plain('h3', '', tr('Groups', '群組')), plain('p', 'studio-lede', tr('Groups, pins and colours only organise this list. Machines are never changed or moved.', '群組、釘選同顏色只係整理呢個清單，唔會改動或者搬動任何機器。')));
    const list = plain('ul', 'vm-group-list');
    state.organizer.groups.forEach((group, position) => {
      const item = plain('li', 'vm-group-row'); item.dataset.color = group.color;
      let name = group.name;
      const nameField = kit.textField('Group name', '群組名稱', name, value => { name = value; });
      nameField.addEventListener('change', () => { if (name.trim() && name !== group.name) void organize({op: 'renameGroup', groupId: group.id, name}); });
      const members = Object.values(state.organizer.assignments).filter(value => value === group.id).length;
      item.append(swatch(group.color), nameField,
        kit.select('Colour', '顏色', colorOptions(), group.color, value => organize({op: 'recolorGroup', groupId: group.id, color: value})),
        plain('span', 'vm-group-count', tr(members === 1 ? '1 machine' : members + ' machines', members + ' 部機器')),
        kit.button('Move up', '上移', () => organize({op: 'moveGroup', groupId: group.id, direction: 'up'}), {variant: 'text', icon: 'arrow_upward', disabled: position === 0}),
        kit.button('Move down', '下移', () => organize({op: 'moveGroup', groupId: group.id, direction: 'down'}), {variant: 'text', icon: 'arrow_downward', disabled: position === state.organizer.groups.length - 1}),
        state.deleting === group.id
          ? kit.button('Delete “' + group.name + '”? Its machines stay', '刪除「' + group.name + '」？機器會保留', () => { state.deleting = null; void organize({op: 'deleteGroup', groupId: group.id}); }, {icon: 'delete'})
          : kit.button('Delete group', '刪除群組', () => { state.deleting = group.id; render(); }, {variant: 'text', icon: 'delete'}));
      list.append(item);
    });
    if (!state.organizer.groups.length) list.append(plain('li', 'studio-lede', tr('No groups yet. Add one below, for example “Domain lab” or “Linux servers”.', '未有群組。喺下面加一個，例如「網域實驗室」或者「Linux 伺服器」。')));
    const create = row(); create.classList.add('vm-group-create');
    const field = kit.textField('New group name', '新群組名稱', state.newGroup.name, value => { state.newGroup.name = value; });
    const add = () => organize({op: 'createGroup', name: state.newGroup.name, color: state.newGroup.color}, () => { state.newGroup = {name: '', color: state.newGroup.color}; });
    field.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); void add(); } });
    create.append(field, kit.select('Colour', '顏色', colorOptions(), state.newGroup.color, value => { state.newGroup.color = value; }), kit.button('Add group', '加群組', add, {icon: 'add', disabled: !state.organizer || state.organizer.groups.length >= 64}));
    box.append(list, create);
    parent.append(box);
  }

  async function load() {
    try { state.caps = await request('capabilities', {}); } catch (error) { state.caps = {supported: false, reason: errorText(error)}; }
    try { state.catalog = await request('catalog', {}); } catch { state.catalog = null; }
    await refresh();
  }

  async function refresh() {
    try { state.guests = (await request('guests', {})).guests ?? []; } catch (error) { say(errorText(error), 'error'); }
    try { state.jobs = (await request('jobs', {})).jobs ?? []; } catch { state.jobs = []; }
    try { state.organizer = (await request('organizer', {})).organizer ?? emptyOrganizer(); } catch { /* the list still works ungrouped */ }
    if (state.groupFilter !== 'all' && !['pinned', 'ungrouped'].includes(state.groupFilter) && !state.organizer.groups.some(group => group.id === state.groupFilter)) state.groupFilter = 'all';
    if (state.selected && !state.guests.some(guest => guest.id === state.selected)) { state.selected = null; state.detail = null; }
    if (!state.selected && state.guests[0]) state.selected = state.guests[0].id;
    const running = state.jobs.some(job => job.status === 'running');
    clearInterval(timer); timer = running && alive ? setInterval(() => { void refresh(); }, 1500) : null;
    if (alive) render();
  }

  async function inspect(id) {
    state.selected = id; state.detail = null; state.reveal = null; state.removeName = ''; render();
    try { state.detail = await request('inspect', {id}); } catch (error) { say(errorText(error), 'error'); }
    if (alive) render();
  }

  /* ------------------------------------------------------------------ create wizard */
  function openWizard() {
    const guest = state.catalog?.guests?.find(item => item.id === 'windows-server-core') ?? state.catalog?.guests?.[0];
    state.wizard = {step: 'guest', provider: 'vmware', guest: guest?.id ?? '', name: '', cpus: guest?.defaults?.cpus ?? 2, memoryMb: guest?.defaults?.memoryMb ?? 4096, diskGb: guest?.defaults?.diskGb ?? 60,
      network: 'nat', domainController: !!guest?.domainController, domain: {name: 'lab.internal', netbios: 'LAB', functionalLevel: 'Win2025'}, saveCredential: true, plan: null, error: ''};
    render();
    section.querySelector('.vm-wizard h3')?.focus?.();
  }
  const wizardSteps = () => WIZARD_STEPS.filter(([id]) => id !== 'domain' || state.wizard?.domainController);
  const planPayload = draft => ({provider: draft.provider, guest: draft.guest, name: draft.name.trim(), cpus: draft.cpus, memoryMb: draft.memoryMb, diskGb: draft.diskGb, network: draft.network,
    domainController: draft.domainController, ...(draft.domainController ? {domain: {...draft.domain}} : {})});
  async function wizardNext() {
    const draft = state.wizard, steps = wizardSteps(), index = steps.findIndex(([id]) => id === draft.step);
    draft.error = '';
    if (draft.step !== 'guest') {
      try { draft.plan = await request('plan', planPayload(draft)); }
      catch (error) { draft.error = errorText(error); render(); return; }
    }
    if (draft.step === 'create') {
      const payload = {...planPayload(draft), saveCredential: draft.saveCredential, acquireMissing: true};
      state.wizard = null;
      await act(tr('creating ', '建立緊 ') + payload.name, async () => { const created = await request('create', payload); return {detail: tr('Creation started. Progress stays on the machine’s row; you can close this page.', '已開始建立。進度會顯示喺機器嗰一行，你可以關閉呢頁。'), created}; });
      return;
    }
    draft.step = steps[Math.min(index + 1, steps.length - 1)][0];
    render();
  }
  function renderWizard() {
    const draft = state.wizard, catalog = state.catalog;
    const box = plain('section', 'vm-wizard studio-fieldset'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'false');
    const steps = wizardSteps(), index = steps.findIndex(([id]) => id === draft.step);
    const title = plain('h3', '', tr('Create a machine', '建立機器')); title.tabIndex = -1; title.id = 'vm-wizard-title'; box.setAttribute('aria-labelledby', title.id);
    box.append(title, plain('p', 'studio-lede', tr('Step ', '第 ') + (index + 1) + tr(' of ', ' / ') + steps.length + ' · ' + tr(steps[index][1], steps[index][2])));
    const progress = plain('ol', 'vm-steps'); progress.setAttribute('aria-label', tr('Steps', '步驟'));
    steps.forEach(([id, en, yue], position) => { const item = plain('li', '', tr(en, yue)); item.dataset.done = String(position < index); if (position === index) item.setAttribute('aria-current', 'step'); progress.append(item); });
    box.append(progress);
    const guest = catalog?.guests?.find(item => item.id === draft.guest);
    if (draft.step === 'guest') {
      box.append(kit.select('Provider', '提供者', (catalog?.providers ?? []).map(item => [item.id, item.name]), draft.provider, value => { draft.provider = value; render(); }));
      const list = plain('div', 'vm-guest-choices'); list.setAttribute('role', 'radiogroup'); list.setAttribute('aria-label', tr('Guest', '客體'));
      for (const item of catalog?.guests ?? []) {
        const choice = kit.button(getLanguage() === 'yue' ? item.nameYue : item.name, item.nameYue, () => {
          draft.guest = item.id; draft.cpus = item.defaults.cpus; draft.memoryMb = item.defaults.memoryMb; draft.diskGb = item.defaults.diskGb; draft.domainController = item.domainController && draft.domainController; render();
        }, {icon: item.family === 'windows' ? 'computer' : 'text'});
        choice.setAttribute('role', 'radio'); choice.setAttribute('aria-checked', String(item.id === draft.guest)); choice.dataset.selected = String(item.id === draft.guest);
        list.append(choice);
      }
      box.append(list);
      box.append(kit.toggle('Make it a domain controller', '設定做網域控制站', draft.domainController && !!guest?.domainController, value => { draft.domainController = value; render(); },
        {disabled: !guest?.domainController, hint: tr('Installs AD DS and DNS inside the guest, promotes it and checks its health. Only Windows Server guests.', '喺客體入面安裝 AD DS 同 DNS、升級並檢查健康。只限 Windows Server 客體。')}));
    }
    if (draft.step === 'machine') {
      box.append(kit.textField('Name', '名稱', draft.name, value => { draft.name = value; }, {hint: tr('2 to 24 letters, digits or hyphens, starting with a letter. Unique on this PC.', '2 至 24 個字母、數字或連字號，以字母開頭。喺呢部電腦唯一。')}));
      const number = (en, yue, key, unit) => kit.textField(en + ' (' + unit + ')', yue + '（' + unit + '）', String(draft[key]), value => { draft[key] = Number.parseInt(value, 10) || 0; }, {type: 'number'});
      box.append(number('Processors', '處理器', 'cpus', tr('cores', '核心')), number('Memory', '記憶體', 'memoryMb', 'MB'), number('Disk', '磁碟', 'diskGb', 'GB'));
      box.append(kit.select('Network', '網絡', (catalog?.networks ?? []).map(item => [item.id, tr(item.en, item.yue)]), draft.network, value => { draft.network = value; }));
      if (guest?.minimum) box.append(plain('p', 'studio-lede', tr('This guest needs at least ', '呢個客體最少要 ') + guest.minimum.cpus + tr(' cores, ', ' 核心、') + guest.minimum.memoryMb + ' MB, ' + guest.minimum.diskGb + ' GB.'));
    }
    if (draft.step === 'domain') {
      box.append(plain('p', 'studio-lede', tr('Check these once. Nothing secret is asked here; the administrator password is generated for this machine and shown once.', '檢查一次就得。呢度唔會問任何秘密；管理員密碼會為呢部機器產生，只顯示一次。')));
      box.append(kit.textField('Domain name', '網域名稱', draft.domain.name, value => { draft.domain.name = value; }, {hint: tr('A private suffix such as .internal or .test never collides with a real domain.', '用 .internal 或 .test 之類嘅私人後綴就唔會撞到真網域。')}),
        kit.textField('NetBIOS name', 'NetBIOS 名稱', draft.domain.netbios, value => { draft.domain.netbios = value; }),
        kit.select('Forest functional level', '樹系功能等級', (catalog?.functionalLevels ?? []).map(item => [item.id, item.name]), draft.domain.functionalLevel, value => { draft.domain.functionalLevel = value; }));
    }
    if (draft.step === 'needs' || draft.step === 'create') {
      const plan = draft.plan;
      const list = plain('ul', 'vm-needs');
      for (const item of plan?.prerequisites ?? []) {
        const ready = plan.host?.rows?.find(rowItem => rowItem.id === item.id)?.verified;
        const entry = plain('li'); entry.dataset.ready = String(!!ready);
        entry.append(plain('strong', '', item.name), plain('span', 'vd-path', (ready ? tr('Ready', '準備好') : item.kind === 'guest' ? tr('Installed in the guest', '喺客體安裝') : tr('Fetched from ', '會由以下來源取得：') + item.source) + ' · ' + item.verify));
        list.append(entry);
      }
      box.append(plain('p', 'studio-lede', tr('Everything missing is fetched from its official source and checked before use. Nothing you already have is replaced. Windows may ask once for administrator rights; cancelling leaves everything as it was.', '欠缺嘅嘢會由官方來源取得，用之前會檢查。你已經有嘅唔會被取代。Windows 可能會問一次管理員權限；取消就乜都唔會改。')), list);
      if (plan?.plan) box.append(plain('p', 'studio-lede', plan.plan.name + ' · ' + plan.plan.cpus + tr(' cores · ', ' 核心 · ') + plan.plan.memoryMb + ' MB · ' + plan.plan.diskGb + ' GB · ' + plan.plan.folder));
      box.append(kit.toggle('Save the sign-in to Windows protected storage', '將登入資料存入 Windows 受保護儲存', draft.saveCredential, value => { draft.saveCredential = value; }));
    }
    if (draft.error) { const error = plain('p', 'studio-status', draft.error); error.dataset.tone = 'error'; error.setAttribute('role', 'alert'); box.append(error); }
    const actions = row();
    actions.append(kit.button('Close', '關閉', () => { state.wizard = null; render(); }, {variant: 'text', icon: 'close'}));
    if (index > 0) actions.append(kit.button('Back', '返回', () => { draft.step = steps[index - 1][0]; draft.error = ''; render(); }, {icon: 'back'}));
    actions.append(kit.button(draft.step === 'needs' ? 'Next: review' : draft.step === 'create' ? 'Create' : 'Next', draft.step === 'needs' ? '下一步：檢查' : draft.step === 'create' ? '建立' : '下一步', wizardNext, {variant: 'primary', icon: draft.step === 'create' ? 'startup' : 'next', disabled: state.busy || !draft.guest}));
    box.append(actions);
    box.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); state.wizard = null; render(); } });
    return box;
  }

  /* ------------------------------------------------------------------ list and detail */
  function renderProviders(parent) {
    const chips = plain('div', 'vd-chips'); chips.setAttribute('role', 'list'); chips.setAttribute('aria-label', tr('Providers', '提供者'));
    for (const item of state.catalog?.providers ?? []) {
      const host = state.caps?.providers?.[item.id];
      const chip = plain('span', 'vd-chip', item.name + ': ' + (host?.ready ? tr('ready', '準備好') : host?.rows?.find(r => r.id === item.id)?.detail ?? tr('not checked', '未檢查')));
      chip.setAttribute('role', 'listitem'); chip.dataset.found = String(!!host?.ready); chips.append(chip);
    }
    parent.append(chips);
  }

  function renderGuests(parent) {
    const head = row();
    const searchHost = plain('div'); head.append(searchHost);
    head.append(kit.select('Provider', '提供者', [['all', tr('All providers', '所有提供者')], ...(state.catalog?.providers ?? []).map(item => [item.id, item.name])], state.provider, value => { state.provider = value; render(); }));
    head.append(kit.select('Show', '顯示', [['all', tr('All groups', '所有群組')], ['pinned', tr('Pinned', '已釘選')], ...state.organizer.groups.map(group => [group.id, group.name + ' · ' + colorName(group.color)]), ['ungrouped', tr('No group', '冇群組')]], state.groupFilter, value => { state.groupFilter = value; render(); }));
    const manage = kit.button(state.managing ? 'Done' : 'Groups…', state.managing ? '完成' : '群組…', () => { state.managing = !state.managing; render(); }, {variant: 'text', icon: 'workspaces'});
    manage.setAttribute('aria-expanded', String(state.managing));
    head.append(manage);
    parent.append(head);
    if (state.managing) renderGroupManager(parent);
    const list = plain('div', 'vm-guests'); list.setAttribute('aria-label', tr('Recorded machines', '已記錄機器'));
    parent.append(list);
    const guestRow = guest => {
        const item = plain('li', 'vm-guest'); item.dataset.selected = String(guest.id === state.selected); item.dataset.state = guest.state;
        if (guest.color) { item.dataset.color = guest.color; item.style.setProperty('--vm-code', colorHex(guest.color)); }
        const pick = kit.button(guest.name, guest.name, () => inspect(guest.id), {variant: 'text', icon: 'computer'});
        pick.setAttribute('aria-current', String(guest.id === state.selected));
        const copy = plain('span', 'vd-path', (guest.guestName ?? guest.guest) + ' · ' + (state.catalog?.providers?.find(p => p.id === guest.provider)?.name ?? guest.provider) + (guest.domain ? ' · ' + guest.domain.name : '') + (guest.color ? ' · ' + colorName(guest.color) : ''));
        const chip = plain('span', 'vm-state', words(STATE_TEXT[guest.state]));
        const running = guest.state === 'running';
        const power = kit.button(running ? 'Stop' : 'Start', running ? '停止' : '啟動', () => act(running ? tr('stopping', '停止中') : tr('starting', '啟動中'), () => request(running ? 'stop' : 'start', {id: guest.id})), {icon: running ? 'stop' : 'play', disabled: state.busy || guest.state === 'creating'});
        power.setAttribute('aria-label', tr(running ? 'Stop ' : 'Start ', running ? '停止 ' : '啟動 ') + guest.name);
        const pin = kit.button(guest.pinned ? 'Unpin' : 'Pin', guest.pinned ? '取消釘選' : '釘選', () => organize({op: 'pin', guestId: guest.id, pinned: !guest.pinned}), {variant: 'text', icon: 'keep'});
        pin.setAttribute('aria-pressed', String(guest.pinned)); pin.setAttribute('aria-label', tr(guest.pinned ? 'Unpin ' : 'Pin ', guest.pinned ? '取消釘選 ' : '釘選 ') + guest.name); pin.classList.add('vm-pin');
        const tools = plain('span', 'vm-guest-tools');
        tools.append(pin,
          kit.select('Group for ' + guest.name, guest.name + ' 嘅群組', [['', tr('No group', '冇群組')], ...state.organizer.groups.map(group => [group.id, group.name])], guest.groupId ?? '', value => organize({op: 'assign', guestId: guest.id, groupId: value || null})),
          kit.select('Colour code for ' + guest.name, guest.name + ' 嘅顏色標記', colorOptions(['No colour', '冇顏色']), guest.color ?? '', value => organize({op: 'color', guestId: guest.id, color: value || null})));
        item.append(guest.color ? swatch(guest.color) : plain('span', 'vm-swatch vm-swatch-empty'), pick, copy, chip, power, tools);
        const job = state.jobs.find(entry => entry.recordId === guest.id && entry.status === 'running');
        if (job) {
          const steps = plain('ol', 'vm-job'); steps.setAttribute('aria-label', tr('Creation progress', '建立進度'));
          job.steps.forEach((step, position) => { const entry = plain('li', '', step.text); if (position === job.steps.length - 1) entry.setAttribute('aria-current', 'step'); steps.append(entry); });
          item.append(steps, kit.button('Cancel and keep it for recovery', '取消並保留以便修復', () => act(tr('cancelling', '取消中'), () => request('cancel', {jobId: job.id})), {variant: 'text', icon: 'cancel'}));
        }
        return item;
    };
    const paint = guests => {
      list.replaceChildren();
      const sections = arrangeGuests(guests, state.organizer, {filter: state.groupFilter, collapsed: state.collapsed});
      for (const section of sections) {
        const block = plain('section', 'vm-section'); block.dataset.kind = section.kind;
        if (section.color) block.style.setProperty('--vm-group', colorHex(section.color));
        const title = section.kind === 'pinned' ? tr('Pinned', '已釘選') : section.kind === 'ungrouped' ? tr('No group', '冇群組') : section.name;
        const toggle = plain('button', 'vm-section-head'); toggle.type = 'button';
        toggle.setAttribute('aria-expanded', String(!section.collapsed));
        const bodyId = 'vm-section-' + section.id; toggle.setAttribute('aria-controls', bodyId);
        toggle.append(section.color ? swatch(section.color) : plain('span', 'vm-swatch vm-swatch-empty'), plain('span', 'vm-section-title', title),
          plain('span', 'vm-section-meta', (section.color ? colorName(section.color) + ' · ' : '') + tr(section.guests.length === 1 ? '1 machine' : section.guests.length + ' machines', section.guests.length + ' 部機器')));
        toggle.addEventListener('click', () => { state.collapsed = section.collapsed ? state.collapsed.filter(id => id !== section.id) : [...state.collapsed, section.id]; render(); });
        const body = plain('ul', 'vm-section-body'); body.id = bodyId; body.hidden = section.collapsed;
        if (!section.guests.length) body.append(plain('li', 'studio-lede', tr('No machines in this group. Choose this group from a machine’s Group menu.', '呢個群組未有機器。喺機器嘅群組選單揀呢個群組。')));
        for (const guest of section.guests) body.append(guestRow(guest));
        block.append(toggle, body); list.append(block);
      }
      if (!sections.length) list.append(plain('p', 'studio-lede', tr('No machines match.', '冇機器符合。')));
    };
    const visible = () => state.guests.filter(guest => state.provider === 'all' || guest.provider === state.provider);
    search?.destroy();
    search = createScopedSearch(searchHost, value => value, async () => {
      const kept = new Set((await search.filter(visible().map(guest => ({...guest, path: [guest.name, guest.guestName, guest.provider, guest.domain?.name].filter(Boolean).join(' ')})))).map(guest => guest.id));
      paint(visible().filter(guest => kept.has(guest.id)));
    });
    search.input.language = getLanguage(); search.refresh();
    paint(visible());
  }

  function renderDetail(parent) {
    const guest = state.guests.find(item => item.id === state.selected);
    if (!guest) return;
    const detail = state.detail?.id === guest.id ? state.detail : guest;
    const box = plain('aside', 'vm-detail studio-fieldset'); box.setAttribute('aria-label', guest.name);
    box.append(plain('h3', '', guest.name), plain('p', 'studio-lede', (guest.guestName ?? guest.guest) + ' · ' + words(STATE_TEXT[detail.state])));
    const facts = plain('dl', 'vm-facts');
    const add = (en, yue, value) => { if (value === null || value === undefined || value === '') return; facts.append(plain('dt', '', tr(en, yue)), plain('dd', '', String(value))); };
    add('Processors', '處理器', detail.cpus); add('Memory', '記憶體', detail.memoryMb + ' MB'); add('Disk', '磁碟', detail.diskGb + ' GB'); add('Network', '網絡', detail.network);
    add('Domain', '網域', detail.domain?.name); add('Health', '健康', detail.health?.summary); add('SSH', 'SSH', detail.sshPort ? (detail.sshUser + '@127.0.0.1:' + detail.sshPort) : '');
    add('Last operation', '上次操作', detail.lastOperation?.text ?? detail.lastOperation); add('Recovery', '修復', detail.recovery);
    box.append(facts);
    if (detail.recoverySteps?.length) { const list = plain('ol'); detail.recoverySteps.forEach(step => list.append(plain('li', '', step))); box.append(plain('h4', '', tr('If the controller stops answering', '如果控制站冇回應')), list); }

    const snapshots = state.detail?.id === guest.id ? state.detail.snapshots ?? [] : guest.baselines.map(name => ({name}));
    box.append(plain('h4', '', tr('Snapshots', '快照')));
    const snapList = plain('ul', 'vd-detach-list');
    for (const snapshot of snapshots) {
      const name = snapshot.name ?? snapshot;
      const item = plain('li', 'vd-detach-item'); item.append(plain('span', 'vd-detach-copy', name),
        kit.button('Restore…', '還原…', () => act(tr('restoring', '還原中'), async () => {
          if (typeof confirmDestructive === 'function' && await confirmDestructive('desktop.vm-restore', tr('“', '「') + guest.name + tr('” goes back to “', '」會返去「') + name + tr('”. The state before it is kept as a new snapshot first.', '」。之前嘅狀態會先保存做新快照。')) !== true) return {detail: tr('Restore cancelled. Nothing changed.', '已取消還原，冇任何更改。')};
          return request('restore', {id: guest.id, name});
        }), {disabled: state.busy, icon: 'restore'}));
      snapList.append(item);
    }
    box.append(snapList, kit.button('Take snapshot', '拍快照', () => act(tr('taking a snapshot', '拍快照中'), () => request('snapshot', {id: guest.id, name: 'mfe-manual-' + new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12)})), {disabled: state.busy, icon: 'add'}));

    const running = detail.state === 'running';
    const sizes = row();
    let cpus = String(detail.cpus), memory = String(detail.memoryMb);
    sizes.append(kit.textField('Processors', '處理器', cpus, value => { cpus = value; }, {type: 'number', readOnly: running}), kit.textField('Memory (MB)', '記憶體（MB）', memory, value => { memory = value; }, {type: 'number', readOnly: running}),
      kit.button('Reconfigure', '重新設定', () => act(tr('reconfiguring', '重新設定中'), () => request('reconfigure', {id: guest.id, cpus: Number.parseInt(cpus, 10), memoryMb: Number.parseInt(memory, 10)})), {disabled: state.busy || running, icon: 'tune'}));
    box.append(plain('h4', '', tr('Size', '大小')), sizes);
    if (running) box.append(plain('p', 'studio-lede', tr('Stop the machine to change its processors or memory.', '停咗部機先可以改處理器或者記憶體。')));

    const actions = row();
    actions.append(kit.button('Open in the provider', '喺提供者開啟', () => act(tr('opening', '開啟中'), async () => { const outcome = await request('openInManager', {id: guest.id}); return {detail: tr('Opened in ', '已喺以下開啟：') + outcome.opened}; }), {icon: 'open', disabled: state.busy}));
    if (guest.credentialSaved) actions.append(kit.button('Show sign-in once', '顯示登入一次', () => act(tr('reading the sign-in', '讀取登入中'), async () => { state.reveal = await request('revealCredential', {id: guest.id}); return {detail: tr('Shown once below. It is cleared when you leave this page.', '喺下面顯示一次，離開呢頁就會清除。')}; }), {icon: 'key', disabled: state.busy}));
    box.append(actions);
    if (state.reveal) {
      const secret = plain('pre', 'vm-secret', (state.reveal.user ? state.reveal.user + '\n' : '') + state.reveal.value);
      box.append(secret, kit.button('Hide', '隱藏', () => { state.reveal = null; render(); }, {variant: 'text', icon: 'visibility'}));
    }

    box.append(plain('h4', '', tr('Remove', '移除')));
    const remove = row();
    remove.append(kit.textField('Type the machine name to remove it', '輸入機器名稱先可以移除', state.removeName, value => { state.removeName = value; }),
      kit.button('Remove…', '移除…', () => act(tr('removing', '移除中'), async () => {
        if (state.removeName !== guest.name) throw new Error(tr('Type the guest’s name to remove it.', '要輸入客體名稱先可以移除。'));
        if (typeof confirmDestructive === 'function' && await confirmDestructive('desktop.vm-remove', tr('“', '「') + guest.name + tr('” and its disks are deleted. Machines this app did not create are never touched.', '」同佢嘅磁碟會被刪除。唔係呢個程式建立嘅機器唔會被郁。')) !== true) return {detail: tr('Remove cancelled. Nothing changed.', '已取消移除，冇任何更改。')};
        const outcome = await request('remove', {id: guest.id, confirmName: state.removeName}); state.removeName = ''; return outcome;
      }), {disabled: state.busy, icon: 'delete'}));
    box.append(remove);
    parent.append(box);
  }

  function render() {
    if (!alive) return;
    search?.destroy(); search = null;
    section.replaceChildren();
    section.setAttribute('aria-label', tr('Virtual machines', '虛擬機器'));
    const head = row();
    head.append(plain('h2', '', tr('Virtual machines', '虛擬機器')));
    head.append(kit.button('Create a machine', '建立機器', openWizard, {variant: 'primary', icon: 'add', disabled: !state.caps?.supported || !state.catalog || state.busy}));
    section.append(head, plain('p', 'studio-lede', tr('Test guests this app created and recorded in VMware Workstation or VirtualBox. Machines it did not create are never changed.', '呢個程式喺 VMware Workstation 或 VirtualBox 建立並記錄嘅測試客體。唔係佢建立嘅機器永遠唔會被改。')));
    if (!state.caps) { section.append(plain('p', '', tr('Checking this computer…', '檢查緊呢部電腦…'))); return; }
    if (!state.caps.supported) { const note = plain('p', 'studio-status', state.caps.reason); note.dataset.tone = 'warning'; section.append(note); }
    renderProviders(section);
    if (state.wizard) section.append(renderWizard());
    const grid = plain('div', 'studio-grid vm-grid');
    const left = plain('div', 'studio-col'), right = plain('div', 'studio-col');
    grid.append(left, right); section.append(grid);
    if (!state.guests.length) {
      const empty = plain('div', 'vm-empty');
      empty.append(plain('h3', '', tr('No recorded machines yet', '未有已記錄嘅機器')), plain('p', 'studio-lede', tr('Create one in a single guided step: pick a guest such as Windows Server Core, Ubuntu or Debian, and the app fetches and verifies everything it needs.', '一步建立：揀一個客體，例如 Windows Server Core、Ubuntu 或 Debian，程式會取得並核對所需嘅一切。')));
      left.append(empty);
    } else { renderGuests(left); renderDetail(right); }
    const status = kit.status(); status.dataset.role = 'status'; status.textContent = state.message; if (state.tone) status.dataset.tone = state.tone;
    section.append(status);
  }

  if (typeof subscribe === 'function') { const off = subscribe(() => { if (alive) void refresh(); }); if (typeof off === 'function') stopEvents = off; }
  kit.onLanguage(() => render());
  render();
  void load();
  return {refresh, destroy() { alive = false; clearInterval(timer); stopEvents?.(); search?.destroy(); kit.destroy(); section.remove(); }};
}
