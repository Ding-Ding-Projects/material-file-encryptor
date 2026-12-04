import {createKit, errorText} from '../studio-kit.js';
import {createScopedSearch} from '../../scoped-search.js';
import {parseSize, formatSize, formatForPath, COMPACT_MODES, FILE_SYSTEMS, VHDX_BLOCK_SIZES, MIN_SIZE, MIB} from '../../../features/virtual-disks/limits.js';

const MODE_HELP = {
  Full: ['Full: rewrites every block and gives back the most space. Slowest.', '完整：重寫所有區塊，可以退回最多空間，但最慢。'],
  Quick: ['Quick: reclaims unused blocks without moving data. The disk is attached read-only while it runs.', '快速：回收未用區塊但唔搬動資料。執行期間磁碟會以唯讀方式連接。'],
  Retrim: ['Retrim: sends the free space to the storage as unused. The disk is attached read-only while it runs.', '重新修剪：將可用空間標示為未用。執行期間磁碟會以唯讀方式連接。'],
  Pretrimmed: ['Pretrimmed: the disk is already trimmed, so only the end of the file is cut.', '已修剪：磁碟已經修剪過，只會裁走檔案尾部。'],
  Prezeroed: ['Prezeroed: the free space is already zeroed, so it is dropped without rewriting.', '已清零：可用空間已清零，直接捨棄而唔重寫。']
};

/** Virtual disk manager for VHD, VHDX and ISO files. Every operation runs in the main process; this surface only asks. */
export function mountVirtualDisks(root, {request, confirmDestructive, getLanguage = () => 'en', subscribeLanguage, pathForFile = () => ''} = {}) {
  if (typeof request !== 'function') throw new Error('The virtual disk host is required.');
  const kit = createKit(root, {getLanguage, subscribeLanguage});
  const {tr, plain} = kit;
  const state = {caps: null, disks: [], listMessage: '', file: null, info: null, message: '', tone: '', busy: false, equivalent: null,
    create: {path: '', size: '10 GB', type: 'dynamic', block: 0, sector: 0, initialize: false, fileSystem: 'NTFS', label: ''},
    resize: {size: ''}, extend: true, readOnly: false, mode: 'Full', convert: {destination: '', type: 'dynamic'},
    chain: {result: null, target: 2, child: ''}, set: {path: '', result: null, size: '20 GB'}, dev: {path: '', size: '100 GB', type: 'dynamic', trust: true, label: 'Dev Drive', check: null},
    pack: {items: [], plan: null, fileSystem: 'NTFS', diskType: 'dynamic', tightFit: true, copyPermissions: false, running: false, progress: null, paused: false, result: null, message: '', tone: '', dragging: false}};
  let alive = true, search = null, packTimer = null;
  const section = plain('section', 'studio-suite virtual-disks');
  root.append(section);

  const say = (message, tone = '') => { state.message = message; state.tone = tone; const node = section.querySelector('[data-role="status"]'); if (node) { node.textContent = message; if (tone) node.dataset.tone = tone; else delete node.dataset.tone; } };

  async function guarded(label, work) {
    if (state.busy) { say(tr('Another virtual disk operation is running.', '另一個虛擬磁碟操作進行緊。'), 'error'); return; }
    state.busy = true; say(tr('Working: ', '處理中：') + label); render();
    try { await work(); } catch (error) { say(errorText(error), 'error'); }
    finally { state.busy = false; if (alive) render(); }
  }

  function report(outcome, successText) {
    state.equivalent = outcome.equivalent ?? null;
    if (outcome.status === 'done') say(successText + (outcome.route ? ' (' + tr('route', '途徑') + ': ' + outcome.route + ')' : ''));
    else if (outcome.status === 'incomplete') say(tr('Incomplete: ', '未完成：') + outcome.reason, 'error');
    else say(outcome.reason ?? tr('The operation failed.', '操作失敗。'), 'error');
    return outcome.status === 'done';
  }

  async function loadCapabilities() {
    try { state.caps = await request('capabilities', {}); } catch (error) { state.caps = {supported: false, reason: errorText(error)}; }
    if (state.caps.supported) await refreshList(false);
    if (alive) render();
  }

  async function refreshList(elevate) {
    try {
      const outcome = await request('list', {elevate});
      if (outcome.status === 'done') { state.disks = outcome.result?.disks ?? []; state.listMessage = ''; }
      else state.listMessage = outcome.reason ?? '';
    } catch (error) { state.listMessage = errorText(error); }
    if (alive) renderLibrary();
  }

  async function choose(kind) {
    try {
      const picked = await request('pickDisk', {kind});
      if (!picked) return;
      state.file = picked.path; state.info = null; state.equivalent = null;
      state.resize.size = ''; render();
      if (kind === 'disk') await inspect();
    } catch (error) { say(errorText(error), 'error'); }
  }

  async function inspect() {
    if (!state.file) return;
    const outcome = await request('inspect', {path: state.file});
    if (outcome.status === 'done') { state.info = outcome.result; if (!state.resize.size && outcome.result.sizeBytes) state.resize.size = formatSize(outcome.result.sizeBytes); }
    else say(outcome.reason, 'error');
    render();
  }

  const row = () => plain('div', 'studio-row');
  const baseName = path => String(path || '').split(/[\\/]/).pop() || String(path || '');

  /** Detach one attached disk after the named confirmation; the same route serves the table rows, the Detach tab and the selected file. */
  async function detachDisk(name) {
    await guarded(tr('detaching', '中斷連接中'), async () => {
      const affected = tr('The disk "', '磁碟「') + name + tr('" is disconnected. Files open on it may lose unsaved changes.', '」會中斷連接。喺度開住嘅檔案可能會失去未儲存嘅更改。');
      if (typeof confirmDestructive === 'function' && await confirmDestructive('desktop.virtual-disk-detach', affected) !== true) { say(tr('Detach cancelled. Nothing changed.', '已取消中斷連接，冇任何更改。')); return; }
      if (report(await request('detach', {path: name}), tr('The disk is detached.', '磁碟已中斷連接。'))) { await refreshList(false); if (state.file) await inspect(); }
    });
  }

  function renderLibrary() {
    const host = section.querySelector('[data-role="library"]');
    if (!host) return;
    host.replaceChildren();
    const refresh = kit.button('Refresh', '重新整理', () => refreshList(false));
    const elevated = kit.button('Refresh with administrator rights', '用管理員權限重新整理', () => refreshList(true), {disabled: state.caps?.elevated === true});
    const head = row(); head.append(refresh, elevated);
    host.append(head);
    if (state.listMessage) host.append(plain('p', 'studio-status', state.listMessage));
    renderDetach();
    if (!state.disks.length) { host.append(plain('p', 'vd-empty', tr('No virtual disks are attached right now.', '而家冇已連接嘅虛擬磁碟。'))); return; }
    const searchHost = plain('div'); host.append(searchHost);
    const table = plain('table'); host.append(table);
    const paint = rows => {
      table.replaceChildren();
      const header = plain('tr');
      const labels = [tr('File', '檔案'), tr('Disk', '磁碟'), tr('Size', '大小'), tr('Letters', '磁碟機代號'), tr('Mode', '模式'), tr('Actions', '操作')];
      for (const label of labels) header.append(plain('th', '', label));
      table.append(header);
      for (const disk of rows) {
        const tableRow = plain('tr');
        const select = kit.button(baseName(disk.path) || tr('(unknown)', '（未知）'), baseName(disk.path) || '', () => { state.file = disk.path; state.info = null; state.resize.size = ''; render(); void inspect(); }, {variant: 'text', icon: 'drive', title: disk.path || ''});
        const cell = plain('td', 'vd-file'); cell.append(select, plain('span', 'vd-path', disk.path || ''));
        const actions = plain('td', 'vd-actions');
        if (disk.path) actions.append(kit.button('Detach', '中斷連接', () => detachDisk(disk.path), {disabled: state.busy, icon: 'close'}));
        tableRow.append(cell, plain('td', 'vd-num', '#' + disk.number), plain('td', 'vd-num', formatSize(disk.sizeBytes)), plain('td', '', (disk.letters ?? []).join(', ') || '-'), plain('td', '', disk.readOnly ? tr('Read-only', '唯讀') : tr('Read-write', '讀寫')), actions);
        [...tableRow.children].forEach((cell, index) => { cell.dataset.label = labels[index]; });
        table.append(tableRow);
      }
    };
    search?.destroy();
    search = createScopedSearch(searchHost, value => value, async () => {
      const result = await search.filter(state.disks.map(disk => ({...disk, path: [disk.path, '#' + disk.number, (disk.letters ?? []).join(' ')].join(' ')})));
      const keep = new Set(result.map(item => item.number));
      paint(state.disks.filter(disk => keep.has(disk.number)));
    });
    search.input.language = getLanguage(); search.refresh();
    paint(state.disks);
  }

  /** The Detach tab: every attached disk with its own Detach action, each through the same named confirmation. */
  function renderDetach() {
    const host = section.querySelector('[data-role="detach"]');
    if (!host) return;
    const list = plain('ul', 'vd-detach-list');
    for (const disk of state.disks) {
      if (!disk.path) continue;
      const item = plain('li', 'vd-detach-item');
      const copy = plain('span', 'vd-detach-copy');
      copy.append(plain('strong', '', baseName(disk.path)), plain('span', 'vd-path', disk.path + ' · ' + formatSize(disk.sizeBytes) + ((disk.letters ?? []).length ? ' · ' + disk.letters.join(', ') : '')));
      item.append(copy, kit.button('Detach', '中斷連接', () => detachDisk(disk.path), {disabled: state.busy, icon: 'close'}));
      list.append(item);
    }
    const lede = plain('p', 'studio-lede', tr('Detaching asks first and names the disk. Files open on it may lose unsaved changes.', '中斷連接之前會先問你，並講明係邊個磁碟。喺度開住嘅檔案可能會失去未儲存嘅更改。'));
    host.replaceChildren(plain('h3', '', tr('Detach a disk', '中斷連接磁碟')), lede, list.children.length ? list : plain('p', 'vd-empty', tr('No virtual disks are attached right now.', '而家冇已連接嘅虛擬磁碟。')));
  }



  /* ---------------------------------------------------------- chains, VHD Sets and Dev Drive */
  const filePicked = async () => { const picked = await request('pickDisk', {kind: 'disk'}); return picked?.path ?? ''; };
  const newPicked = async () => { const picked = await request('pickNewDisk', {}); return picked?.path ?? ''; };
  async function loadChain() {
    if (!state.file) return;
    const outcome = await request('chain', {path: state.file});
    if (outcome.status === 'done') { state.chain.result = outcome.result; state.equivalent = outcome.equivalent ?? state.equivalent; } else say(outcome.reason, 'error');
  }
  function renderChains(host) {
    const draft = state.chain, box = plain('div', 'vd-adv');
    box.append(plain('h3', '', tr('Differencing chains', '差異鏈')), plain('p', 'studio-lede', tr('A child disk records changes on top of its parent. A parent with children is protected from writes so the chain stays whole.', '子磁碟喺父磁碟之上記錄改動。有子磁碟嘅父磁碟會防止寫入，令條鏈保持完整。')));
    const head = row();
    head.append(kit.button('Choose a disk file…', '揀磁碟檔案…', () => guarded(tr('reading the chain', '讀取鏈中'), async () => { const path = await filePicked(); if (!path) return; state.file = path; draft.result = null; await loadChain(); }), {icon: 'drive'}),
      kit.button('Test chain', '測試鏈', () => guarded(tr('testing the chain', '測試鏈中'), async () => { await loadChain(); if (draft.result) say(draft.result.ok ? tr('The chain is whole: ', '條鏈完整：') + draft.result.chain.length + tr(' disks, parent identities match.', ' 個磁碟，父磁碟身份吻合。') : tr('The chain is broken. A parent is missing or does not match.', '條鏈斷咗：有父磁碟搵唔到或者唔吻合。'), draft.result.ok ? '' : 'error'); }), {disabled: !state.file || state.busy, icon: 'check_circle'}));
    box.append(head);
    const chain = draft.result?.chain ?? [];
    if (chain.length) {
      const tree = plain('ul', 'vd-chain'); tree.setAttribute('role', 'tree'); tree.setAttribute('aria-label', tr('Differencing chain', '差異鏈'));
      [...chain].reverse().forEach((item, index) => {
        const node = plain('li', 'vd-chain-node'); node.setAttribute('role', 'treeitem'); node.setAttribute('aria-level', String(index + 1)); node.style.setProperty('--depth', String(index));
        if (item.parentMissing || item.error) node.dataset.tone = 'error';
        node.append(plain('strong', '', baseName(item.path)), plain('span', 'vd-path', [item.type, item.sizeBytes ? formatSize(item.sizeBytes) : '', item.parentMissing ? tr('parent missing', '搵唔到父磁碟') : '', item.error ?? ''].filter(Boolean).join(' · ')));
        if (index < chain.length - 1) node.append(plain('span', 'vd-chip', tr('Protected from writes', '防止寫入')));
        tree.append(node);
      });
      box.append(tree);
      const leaf = chain[0];
      if (chain.length > 1 && leaf?.type === 'differencing') {
        const merge = plain('fieldset', 'studio-fieldset'); merge.append(plain('legend', '', tr('Merge ', '合併 ') + baseName(leaf.path)));
        merge.append(kit.select('Into', '合併入', chain.slice(1).map((item, index) => [String(index + 2), (index === 0 ? tr('Parent: ', '父磁碟：') : '') + baseName(item.path)]), String(draft.target), value => { draft.target = Number(value); }));
        merge.append(kit.button('Merge…', '合併…', () => guarded(tr('merging', '合併中'), async () => {
          const into = chain[draft.target - 1];
          const affected = baseName(leaf.path) + tr(' is merged into ', ' 會合併入 ') + baseName(into.path) + tr('. Other children of the changed disks stop working.', '。被改動磁碟嘅其他子磁碟會失效。');
          if (typeof confirmDestructive === 'function' && await confirmDestructive('desktop.virtual-disk-merge', affected) !== true) { say(tr('Merge cancelled. Nothing changed.', '已取消合併，冇任何更改。')); return; }
          if (report(await request('merge', {path: leaf.path, targetDepth: draft.target, confirmed: true}), tr('The disks were merged.', '磁碟已合併。'))) { state.file = into.path; await loadChain(); }
        }), {variant: 'primary', disabled: state.busy, icon: 'split'}));
        box.append(merge);
      }
      const child = plain('fieldset', 'studio-fieldset'); child.append(plain('legend', '', tr('Create a child of ', '建立子磁碟：') + baseName(chain[0].path)));
      child.append(plain('p', '', draft.child || tr('No file chosen yet.', '未揀檔案。')),
        kit.button('Choose where to save…', '揀儲存位置…', async () => { draft.child = await newPicked(); render(); }, {icon: 'save'}),
        kit.button('Create child', '建立子磁碟', () => guarded(tr('creating a child', '建立子磁碟中'), async () => { if (report(await request('createDifferencing', {path: draft.child, parentPath: chain[0].path}), tr('The child disk was created. Its parent is now protected from writes.', '子磁碟已建立，父磁碟而家防止寫入。'))) { state.file = draft.child; draft.child = ''; await loadChain(); } }), {variant: 'primary', disabled: !draft.child || state.busy, icon: 'add'}));
      box.append(child);
    }
    host.append(box);
  }
  async function loadSet() {
    const outcome = await request('setList', {path: state.set.path});
    if (outcome.status === 'done') state.set.result = outcome.result; else say(outcome.reason, 'error');
  }
  function renderSets(host) {
    const draft = state.set, box = plain('div', 'vd-adv');
    box.append(plain('h3', '', tr('VHD Sets', 'VHD 集')), plain('p', 'studio-lede', tr('A VHD Set (.vhds) keeps checkpoints you can apply, attach or delete.', 'VHD 集（.vhds）會保存檢查點，你可以套用、連接或者刪除。')));
    const head = row();
    head.append(kit.button('Choose a VHD Set…', '揀 VHD 集…', () => guarded(tr('reading the set', '讀取集中'), async () => { const path = await filePicked(); if (!path) return; draft.path = path; await loadSet(); }), {icon: 'drive'}),
      kit.textField('Size for a new set', '新集大小', draft.size, value => { draft.size = value; }),
      kit.button('Create a VHD Set…', '建立 VHD 集…', () => guarded(tr('creating a set', '建立集中'), async () => { const path = await newPicked(); if (!path) return; if (report(await request('setCreate', {path, sizeBytes: parseSize(draft.size), type: 'dynamic'}), tr('The VHD Set was created.', 'VHD 集已建立。'))) { draft.path = path; await loadSet(); } }), {icon: 'add'}));
    box.append(head);
    if (draft.path) {
      box.append(plain('p', 'vd-path', draft.path));
      const actions = row();
      actions.append(kit.button('Take checkpoint', '拍檢查點', () => guarded(tr('taking a checkpoint', '拍檢查點中'), async () => { if (report(await request('setTake', {path: draft.path, label: '', writeable: false}), tr('Checkpoint taken.', '已拍檢查點。'))) await loadSet(); }), {variant: 'primary', disabled: state.busy, icon: 'add'}),
        kit.button('Optimize', '最佳化', () => guarded(tr('optimizing', '最佳化中'), async () => { report(await request('setOptimize', {path: draft.path}), tr('The set was optimized.', '集已最佳化。')); }), {disabled: state.busy, icon: 'tune'}));
      box.append(actions);
      const list = plain('ol', 'vd-checkpoints'); list.setAttribute('aria-label', tr('Checkpoints', '檢查點'));
      for (const item of draft.result?.checkpoints ?? []) {
        const li = plain('li', 'vd-detach-item'); const copy = plain('span', 'vd-detach-copy'); copy.append(plain('strong', '', item.label || item.id), plain('span', 'vd-path', [item.created, item.source].filter(Boolean).join(' · '))); li.append(copy);
        li.append(kit.button('Attach', '連接', () => guarded(tr('attaching', '連接中'), async () => { report(await request('setAttach', {path: draft.path, id: item.id, readOnly: true}), tr('The checkpoint is attached read-only.', '檢查點已以唯讀方式連接。')); await refreshList(false); }), {disabled: state.busy, icon: 'link'}),
          kit.button('Apply…', '套用…', () => guarded(tr('applying', '套用中'), async () => { if (typeof confirmDestructive === 'function' && await confirmDestructive('desktop.virtual-disk-set-apply', tr('The set goes back to checkpoint ', '集會返去檢查點 ') + (item.label || item.id) + tr('. Changes since then are lost.', '。之後嘅改動會冇咗。')) !== true) return; if (report(await request('setApply', {path: draft.path, id: item.id, confirmed: true}), tr('The checkpoint was applied.', '檢查點已套用。'))) await loadSet(); }), {disabled: state.busy, icon: 'restore'}),
          kit.button('Delete…', '刪除…', () => guarded(tr('deleting', '刪除中'), async () => { if (typeof confirmDestructive === 'function' && await confirmDestructive('desktop.virtual-disk-set-delete', tr('Checkpoint ', '檢查點 ') + (item.label || item.id) + tr(' is deleted.', ' 會被刪除。')) !== true) return; if (report(await request('setDelete', {path: draft.path, id: item.id, confirmed: true}), tr('The checkpoint was deleted.', '檢查點已刪除。'))) await loadSet(); }), {disabled: state.busy, icon: 'delete'}));
        list.append(li);
      }
      if (draft.result && !(draft.result.checkpoints ?? []).length) box.append(plain('p', 'vd-empty', tr('No checkpoints yet.', '未有檢查點。')));
      if (draft.result?.route === 'virtdisk') box.append(plain('p', 'studio-lede', tr('Without the Hyper-V module only checkpoints taken here are listed.', '冇 Hyper-V 模組嘅話，只會列出喺呢度拍嘅檢查點。')));
      if ((draft.result?.paths ?? []).length) box.append(plain('p', 'vd-path', tr('Files this set depends on: ', '呢個集依賴嘅檔案：') + draft.result.paths.map(baseName).join(' · ')));
      box.append(list);
    }
    host.append(box);
  }
  function renderDevDrive(host) {
    const draft = state.dev, box = plain('div', 'vd-adv');
    box.append(plain('h3', '', tr('Create a Dev Drive', '建立 Dev Drive')), plain('p', 'studio-lede', tr('A ReFS volume tuned for code and builds, at least 50 GB, on a new VHD or VHDX.', '為程式碼同建置而設嘅 ReFS 磁碟區，最少 50 GB，放喺新嘅 VHD 或 VHDX。')));
    box.append(plain('p', '', draft.path || tr('No file chosen yet.', '未揀檔案。')),
      kit.button('Choose where to save…', '揀儲存位置…', async () => { draft.path = await newPicked(); render(); }, {icon: 'save'}),
      kit.textField('Size', '大小', draft.size, value => { draft.size = value; }, {hint: tr('At least 50 GB', '最少 50 GB')}),
      kit.select('Type', '類型', [['dynamic', tr('Dynamic (grows as needed)', '動態（按需要增長）')], ['fixed', tr('Fixed (reserves the whole size)', '固定（預留全部大小）')]], draft.type, value => { draft.type = value; }),
      kit.textField('Volume label', '磁碟區標籤', draft.label, value => { draft.label = value; }),
      kit.toggle('Trusted Dev Drive', '受信任 Dev Drive', draft.trust, value => { draft.trust = value; }, {hint: tr('Antivirus scans a trusted Dev Drive in performance mode. Trust applies to this drive only.', '防毒會用效能模式掃描受信任 Dev Drive，只適用於呢個磁碟。')}));
    const actions = row();
    actions.append(kit.button('Check requirements', '檢查要求', () => guarded(tr('checking', '檢查中'), async () => { const outcome = await request('devDriveCheck', {sizeBytes: parseSize(draft.size), type: draft.type}); draft.check = outcome.result; }), {disabled: state.busy, icon: 'check_circle'}),
      kit.button('Create Dev Drive', '建立 Dev Drive', () => guarded(tr('creating a Dev Drive', '建立 Dev Drive 中'), async () => { if (report(await request('devDriveCreate', {path: draft.path, sizeBytes: parseSize(draft.size), type: draft.type, label: draft.label, trust: draft.trust}), tr('The Dev Drive was created.', 'Dev Drive 已建立。'))) await refreshList(false); }), {variant: 'primary', disabled: !draft.path || state.busy, icon: 'add'}));
    box.append(actions);
    if (draft.check) {
      const list = plain('ul', 'vd-checks');
      for (const problem of draft.check.problems ?? []) { const li = plain('li', '', problem); li.dataset.tone = 'error'; list.append(li); }
      for (const warning of draft.check.warnings ?? []) list.append(plain('li', '', warning));
      if (draft.check.ok) list.prepend(plain('li', '', tr('This computer can hold a Dev Drive of this size.', '呢部電腦可以放呢個大小嘅 Dev Drive。')));
      box.append(list);
    }
    const warn = plain('p', 'studio-status', tr('Antivirus on Dev Drives stays on. Turning it off affects every Dev Drive on this PC and Microsoft calls it a security risk, so it is not offered here.', 'Dev Drive 嘅防毒保持開啟。關閉會影響呢部電腦所有 Dev Drive，Microsoft 話咁做有保安風險，所以呢度唔提供。')); warn.dataset.tone = 'warning';
    box.append(warn);
    host.append(box);
  }

  /** Quick pack: dropped or picked items become a new VHDX beside them. Nothing dropped is moved, changed or deleted. */
  const packSay = (message, tone = '') => { state.pack.message = message; state.pack.tone = tone; renderPack(); };
  async function packAdmit(work) {
    try {
      const admitted = await work();
      if (!admitted?.items?.length) return;
      const seen = new Set(state.pack.items.map(item => item.path.toLowerCase()));
      for (const item of admitted.items) if (!seen.has(item.path.toLowerCase())) state.pack.items.push(item);
      state.pack.result = null;
      await packPlan();
    } catch (error) { packSay(errorText(error), 'error'); }
  }
  async function packPlan() {
    const draft = state.pack;
    draft.plan = null;
    if (!draft.items.length) { renderPack(); return; }
    packSay(tr('Measuring what you dropped…', '量度緊你放入嘅項目…'));
    try {
      draft.plan = await request('quickPackPlan', {items: draft.items.map(item => item.path), fileSystem: draft.fileSystem, diskType: draft.diskType});
      packSay('');
    } catch (error) { packSay(errorText(error), 'error'); }
  }
  async function packDrop(event) {
    event.preventDefault(); state.pack.dragging = false;
    const paths = [...(event.dataTransfer?.files ?? [])].map(file => { try { return pathForFile(file) || ''; } catch { return ''; } }).filter(Boolean);
    if (!paths.length) { packSay(tr('Those items have no path on this PC. Use Pick files or Pick a folder instead.', '嗰啲項目喺呢部電腦冇路徑，請改用「揀檔案」或者「揀資料夾」。'), 'error'); return; }
    await packAdmit(() => request('quickPackDropped', {paths}));
  }
  function packPoll(on) {
    clearInterval(packTimer); packTimer = null;
    if (!on) return;
    packTimer = setInterval(async () => {
      try { const status = await request('quickPackStatus', {}); if (status?.running && status.progress) { state.pack.progress = status.progress; renderPack(); } } catch { /* the next poll tries again */ }
    }, 700);
  }
  async function packStart() {
    const draft = state.pack;
    if (!draft.plan || draft.running || state.busy) return;
    draft.running = true; draft.paused = false; draft.progress = null; draft.result = null; draft.message = ''; renderPack(); packPoll(true);
    try {
      const outcome = await request('quickPackStart', {items: draft.items.map(item => item.path), fileSystem: draft.fileSystem, diskType: draft.diskType, copyPermissions: draft.copyPermissions, tightFit: draft.tightFit});
      state.equivalent = outcome.equivalent ?? state.equivalent;
      if (outcome.status === 'done') { draft.result = outcome.result; draft.items = []; draft.plan = null; await refreshList(false); }
      else packSay(outcome.reason ?? tr('The pack did not finish. Your files are untouched.', '打包未完成，你嘅檔案冇改動。'), 'error');
    } catch (error) { packSay(errorText(error), 'error'); }
    finally { packPoll(false); draft.running = false; draft.progress = null; if (alive) render(); }
  }
  async function packControl(word) {
    try { await request('quickPackControl', {word}); if (word !== 'cancel') state.pack.paused = word === 'pause'; renderPack(); } catch (error) { packSay(errorText(error), 'error'); }
  }
  const seconds = value => value == null ? '' : value < 60 ? tr('about ', '大約 ') + value + tr(' s', ' 秒') : tr('about ', '大約 ') + Math.round(value / 60) + tr(' min', ' 分鐘');
  function renderPack() {
    const host = section.querySelector('[data-role="pack"]');
    if (!host || !alive) return;
    const draft = state.pack;
    const head = plain('div', 'vd-pack-head');
    head.append(plain('h3', '', tr('Quick pack', '快速打包')), plain('p', 'studio-lede', tr('Drop files and folders to pack them into a new VHDX beside them. Nothing you drop is moved, changed or deleted, and an existing file is never overwritten.', '放入檔案同資料夾，就會喺旁邊打包成一個新 VHDX。你放入嘅嘢唔會被搬走、更改或者刪除，亦唔會覆蓋現有檔案。')));
    const nodes = [head];
    if (draft.running) {
      const progress = draft.progress ?? {};
      const card = plain('section', 'vd-pack-progress'); card.setAttribute('aria-label', tr('Packing progress', '打包進度'));
      const percent = Number(progress.percent) || 0;
      card.append(plain('strong', '', tr('Packing into ', '打包到 ') + baseName(draft.plan?.target ?? '') + ' · ' + percent + '%'));
      const bar = plain('div', 'vd-pack-bar'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); bar.setAttribute('aria-valuenow', String(percent));
      const fill = plain('span'); fill.style.inlineSize = percent + '%'; bar.append(fill); card.append(bar);
      const facts = [progress.bytes != null && formatSize(progress.bytes) + tr(' of ', ' / ') + formatSize(progress.totalBytes || 0), progress.files != null && progress.files + tr(' of ', ' / ') + (progress.totalFiles ?? '?') + tr(' files', ' 個檔案'), progress.bytesPerSecond && formatSize(progress.bytesPerSecond) + '/s', seconds(progress.secondsLeft)].filter(Boolean);
      card.append(plain('p', 'studio-lede', facts.join(' · ') || tr('Starting. Windows asks once for administrator rights.', '開始緊。Windows 會問一次管理員權限。')));
      if (progress.current) card.append(plain('p', 'vd-path', tr('Now copying ', '而家複製緊 ') + progress.current));
      const actions = row();
      actions.append(kit.button(draft.paused ? 'Resume' : 'Pause', draft.paused ? '繼續' : '暫停', () => packControl(draft.paused ? 'run' : 'pause'), {icon: draft.paused ? 'play' : 'pause'}),
        kit.button('Cancel: removes only the new disk', '取消：只會刪除新磁碟', () => packControl('cancel'), {variant: 'text', icon: 'close'}));
      card.append(actions); nodes.push(card);
    } else {
      const zone = plain('button', 'vd-pack-drop'); zone.type = 'button';
      if (draft.dragging) zone.dataset.dragging = 'true';
      zone.append(plain('strong', '', draft.dragging ? tr('Release to pack', '放手就打包') : tr('Drop files and folders here', '將檔案同資料夾放喺度')), plain('span', 'vd-path', tr('Or press to pick files.', '或者按一下揀檔案。')));
      zone.addEventListener('click', () => packAdmit(() => request('pickSources', {kind: 'files'})));
      zone.addEventListener('dragover', event => { event.preventDefault(); if (!draft.dragging) { draft.dragging = true; renderPack(); } });
      zone.addEventListener('dragleave', () => { draft.dragging = false; renderPack(); });
      zone.addEventListener('drop', packDrop);
      const pickers = row();
      pickers.append(kit.button('Pick files…', '揀檔案…', () => packAdmit(() => request('pickSources', {kind: 'files'})), {icon: 'file'}), kit.button('Pick a folder…', '揀資料夾…', () => packAdmit(() => request('pickSources', {kind: 'folders'})), {icon: 'folder'}));
      if (draft.items.length) pickers.append(kit.button('Clear the list', '清除清單', () => { draft.items = []; draft.plan = null; renderPack(); }, {variant: 'text'}));
      nodes.push(zone, pickers);
      if (draft.items.length) {
        const list = plain('ul', 'vd-detach-list');
        for (const item of draft.items) { const li = plain('li', 'vd-detach-item'); const copy = plain('span', 'vd-detach-copy'); copy.append(plain('strong', '', baseName(item.path)), plain('span', 'vd-path', item.path)); li.append(copy); list.append(li); }
        nodes.push(list);
      }
      const options = plain('fieldset', 'studio-fieldset'); options.append(plain('legend', '', tr('Options for this pack', '今次打包嘅選項')));
      options.append(kit.select('Disk type', '磁碟類型', [['dynamic', tr('Dynamic (grows as files arrive)', '動態（隨檔案增長）')], ['fixed', tr('Fixed (reserves the whole size)', '固定（預留全部大小）')]], draft.diskType, value => { draft.diskType = value; void packPlan(); }),
        kit.select('File system', '檔案系統', [['NTFS', 'NTFS'], ['exFAT', 'exFAT'], ['ReFS', 'ReFS']], draft.fileSystem, value => { draft.fileSystem = value; void packPlan(); }),
        kit.toggle('Fit tightly when done', '完成後收細到啱啱好', draft.tightFit, value => { draft.tightFit = value; }),
        kit.toggle('Copy permissions', '複製權限', draft.copyPermissions, value => { draft.copyPermissions = value; }));
      nodes.push(options);
      if (draft.plan) {
        const plan = draft.plan;
        const summary = plain('p', 'studio-lede', tr('Makes ', '會建立 ') + plan.target + ' · ' + formatSize(plan.sizeBytes) + ' · ' + plan.totals.files + tr(' files', ' 個檔案') + ' · ' + formatSize(plan.totals.bytes) + tr('. It grows by itself if anything does not fit.', '。如果裝唔落會自動加大。'));
        nodes.push(summary);
        if (plan.mixed) nodes.push(plain('p', 'studio-status', tr('These items come from different folders. The disk goes beside the first one.', '呢啲項目嚟自唔同資料夾，磁碟會放喺第一個旁邊。')));
        if (plan.totals.links) nodes.push(plain('p', 'studio-status', plan.totals.links + tr(' links or junctions are skipped, never followed.', ' 個連結或者連接點會略過，唔會跟隨。')));
      }
      nodes.push(kit.button('Pack', '打包', packStart, {variant: 'primary', icon: 'storage', disabled: !draft.plan || state.busy}));
    }
    if (draft.result) {
      const result = draft.result, partial = result.status === 'partial';
      const card = plain('section', 'vd-pack-result'); card.dataset.tone = partial ? 'warning' : 'done';
      card.append(plain('strong', '', partial ? tr('Packed, but not completely', '打包咗，但未齊') : result.status === 'done' ? tr('Packed and verified', '打包並核對完成') : tr('The pack stopped', '打包停咗')));
      if (result.path) card.append(plain('p', 'vd-path', result.path));
      const facts = [result.files != null && result.files + tr(' files copied', ' 個檔案已複製'), result.verified != null && result.verified + tr(' verified with SHA-256', ' 個用 SHA-256 核對'), result.growths?.length && tr('grew ', '自動加大 ') + result.growths.length + tr(' times', ' 次'), tr('originals untouched', '原本檔案冇改動')].filter(Boolean);
      card.append(plain('p', 'studio-lede', facts.join(' · ')));
      if (result.message) card.append(plain('p', 'studio-status', result.message));
      if (result.skipped?.length) { const list = plain('ul'); for (const item of result.skipped.slice(0, 20)) list.append(plain('li', '', (item.path ?? item) + (item.reason ? ': ' + item.reason : ''))); card.append(list); }
      if (result.path && !result.removed) { const actions = row(); actions.append(kit.button('Select this disk', '揀呢個磁碟', () => { state.file = result.path; state.info = null; render(); void inspect(); }, {icon: 'drive'})); card.append(actions); }
      nodes.push(card);
    }
    const status = kit.status(); status.textContent = draft.message; if (draft.tone) status.dataset.tone = draft.tone;
    nodes.push(status);
    host.replaceChildren(...nodes);
  }

  function renderInfo(parent) {
    const info = state.info;
    if (!info) return;
    const list = plain('table');
    const lines = [[tr('Attached', '已連接'), info.attached ? tr('Yes', '是') : tr('No', '否')], [tr('Virtual size', '虛擬大小'), formatSize(info.sizeBytes)], [tr('Size on disk', '實際佔用'), formatSize(info.fileBytes)]];
    if (info.minimumBytes) lines.push([tr('Smallest safe size', '最小安全大小'), formatSize(info.minimumBytes)]);
    if (info.format) lines.push([tr('Format and type', '格式同類型'), info.format + ' · ' + info.type]);
    if (info.blockSize) lines.push([tr('Block size', '區塊大小'), formatSize(info.blockSize)]);
    if (info.logicalSectorSize) lines.push([tr('Sector sizes', '磁區大小'), info.logicalSectorSize + ' / ' + (info.physicalSectorSize ?? '?')]);
    if (info.number !== null && info.number !== undefined) lines.push([tr('Disk number', '磁碟編號'), '#' + info.number + ' · ' + info.partitionStyle + ' · ' + info.partitions + ' ' + tr('partitions', '個分割區')]);
    if (info.letters?.length) lines.push([tr('Drive letters', '磁碟機代號'), info.letters.join(', ')]);
    if (info.parentPath) lines.push([tr('Parent disk', '父磁碟'), info.parentPath]);
    if (info.fragmentation !== undefined) lines.push([tr('Fragmentation', '碎片化'), info.fragmentation + '%']);
    if (info.diskIdentifier) lines.push([tr('Disk identifier', '磁碟識別碼'), info.diskIdentifier]);
    for (const [name, value] of lines) { const tableRow = plain('tr'); tableRow.append(plain('th', '', name), plain('td', '', value)); list.append(tableRow); }
    parent.append(list);
    if (!info.format) parent.append(plain('p', 'studio-lede', tr('Detailed fields need the Hyper-V PowerShell module, which this computer does not have.', '詳細欄位需要 Hyper-V PowerShell 模組，呢部電腦冇安裝。')));
  }

  function renderFile(parent) {
    const box = plain('fieldset', 'studio-fieldset');
    box.append(plain('legend', '', tr('Selected file', '所選檔案')));
    if (!state.file) { box.append(plain('p', '', tr('Choose a .vhd, .vhdx or .iso file to work with it.', '揀一個 .vhd、.vhdx 或者 .iso 檔案來處理。'))); parent.append(box); return; }
    box.append(plain('p', '', state.file));
    const isIso = state.file.toLowerCase().endsWith('.iso');
    renderInfo(box);
    const name = state.file;
    const actions = row();
    if (isIso) {
      actions.append(kit.button('Mount the ISO', '掛載 ISO', () => guarded(tr('mounting', '掛載中'), async () => { if (report(await request('mountIso', {path: name}), tr('The ISO is mounted read-only.', 'ISO 已經以唯讀方式掛載。'))) await refreshList(false); }), {variant: 'primary', disabled: state.busy}));
      box.append(actions);
      parent.append(box);
      return;
    }
    box.append(kit.toggle('Attach read-only', '以唯讀方式連接', state.readOnly, value => { state.readOnly = value; }));
    actions.append(
      kit.button('Inspect', '檢視', () => guarded(tr('inspecting', '檢視中'), inspect), {disabled: state.busy}),
      kit.button('Attach', '連接', () => guarded(tr('attaching', '連接中'), async () => { if (report(await request('attach', {path: name, readOnly: state.readOnly}), tr('The disk is attached.', '磁碟已連接。'))) { await refreshList(false); await inspect(); } }), {variant: 'primary', disabled: state.busy}),
      kit.button('Detach', '中斷連接', () => detachDisk(name), {disabled: state.busy}));
    box.append(actions);

    const resizeRow = row();
    resizeRow.append(kit.textField('New size', '新大小', state.resize.size, value => { state.resize.size = value; }, {hint: tr('For example 60 GB', '例如 60 GB')}),
      kit.toggle('Extend the last partition into new space', '將最後一個分割區延伸到新空間', state.extend, value => { state.extend = value; }),
      kit.button('Resize', '調整大小', () => guarded(tr('resizing', '調整大小中'), async () => {
        const bytes = parseSize(state.resize.size);
        const shrinking = state.info?.sizeBytes && bytes < state.info.sizeBytes;
        if (shrinking) {
          const affected = tr('The disk "', '磁碟「') + name + tr('" shrinks to ', '」會縮小至 ') + formatSize(bytes) + tr('. Data past the new end is lost unless the partition was shrunk first.', '。如果冇先縮小分割區，新結尾之後嘅資料會遺失。');
          if (typeof confirmDestructive === 'function' && await confirmDestructive('desktop.virtual-disk-resize-shrink', affected) !== true) { say(tr('Resize cancelled. Nothing changed.', '已取消調整大小，冇任何更改。')); return; }
        }
        if (report(await request('resize', {path: name, sizeBytes: bytes, extendPartition: state.extend, confirmShrink: !!shrinking}), tr('The disk was resized.', '磁碟已調整大小。'))) await inspect();
      }), {disabled: state.busy}));
    box.append(resizeRow);

    const compactRow = row();
    compactRow.append(kit.select('Compact mode', '壓縮模式', COMPACT_MODES.map(mode => [mode, mode]), state.mode, value => { state.mode = value; render(); }),
      kit.button('Compact', '壓縮', () => guarded(tr('compacting', '壓縮中'), async () => {
        const affected = tr('The file "', '檔案「') + name + tr('" is rewritten in place using the ', '」會就地重寫，使用') + state.mode + tr(' mode.', '模式。');
        if (typeof confirmDestructive === 'function' && await confirmDestructive('desktop.virtual-disk-compact', affected) !== true) { say(tr('Compact cancelled. Nothing changed.', '已取消壓縮，冇任何更改。')); return; }
        const outcome = await request('compact', {path: name, mode: state.mode});
        if (report(outcome, tr('The disk was compacted.', '磁碟已壓縮。')) && outcome.result) say(state.message + ' ' + formatSize(outcome.result.before) + ' → ' + formatSize(outcome.result.after));
        await inspect();
      }), {disabled: state.busy}));
    box.append(compactRow, plain('p', 'studio-lede', tr(...MODE_HELP[state.mode])));

    const convertRow = row();
    convertRow.append(kit.button('Choose the converted file…', '揀轉換後嘅檔案…', async () => { const picked = await request('pickNewDisk', {}); if (picked) { state.convert.destination = picked.path; render(); } }),
      kit.select('Converted type', '轉換後類型', [['dynamic', tr('Dynamic', '動態')], ['fixed', tr('Fixed', '固定')]], state.convert.type, value => { state.convert.type = value; }),
      kit.button('Convert', '轉換', () => guarded(tr('converting', '轉換中'), async () => { report(await request('convert', {path: name, destination: state.convert.destination, type: state.convert.type}), tr('A converted copy was written. The original is untouched.', '已寫入轉換後嘅副本，原本檔案冇更改。')); }), {disabled: state.busy || !state.convert.destination}));
    box.append(convertRow);
    if (state.convert.destination) box.append(plain('p', 'studio-lede', tr('Converted copy: ', '轉換後副本：') + state.convert.destination));
    parent.append(box);
  }

  function renderCreate(parent) {
    const box = plain('fieldset', 'studio-fieldset');
    box.append(plain('legend', '', tr('Create a new virtual disk', '建立新虛擬磁碟')));
    const draft = state.create;
    box.append(plain('p', '', draft.path || tr('No file chosen yet.', '未揀檔案。')));
    const vhdx = draft.path ? formatForPath(draft.path) === 'vhdx' : true;
    box.append(kit.button('Choose where to save…', '揀儲存位置…', async () => { const picked = await request('pickNewDisk', {}); if (picked) { draft.path = picked.path; render(); } }));
    box.append(kit.textField('Size', '大小', draft.size, value => { draft.size = value; }, {hint: tr('At least 3 MB. VHD up to 2,040 GB, VHDX up to 64 TB.', '最少 3 MB。VHD 最多 2,040 GB，VHDX 最多 64 TB。')}));
    box.append(kit.select('Type', '類型', [['dynamic', tr('Dynamic (grows as needed)', '動態（按需要增長）')], ['fixed', tr('Fixed (reserves the whole size)', '固定（預留全部大小）')]], draft.type, value => { draft.type = value; }));
    if (vhdx) {
      box.append(kit.select('Block size', '區塊大小', [['0', tr('Default', '預設')], ...VHDX_BLOCK_SIZES.map(size => [String(size), formatSize(size)])], String(draft.block), value => { draft.block = Number(value); }));
      box.append(kit.select('Sector size', '磁區大小', [['0', tr('Default', '預設')], ['512', '512'], ['4096', '4096']], String(draft.sector), value => { draft.sector = Number(value); }));
    }
    box.append(kit.toggle('Initialize, partition and format', '初始化、分割同格式化', draft.initialize, value => { draft.initialize = value; render(); }));
    if (draft.initialize) {
      box.append(kit.select('File system', '檔案系統', FILE_SYSTEMS.map(item => [item, item]), draft.fileSystem, value => { draft.fileSystem = value; }));
      box.append(kit.textField('Volume label', '磁碟區標籤', draft.label, value => { draft.label = value; }));
    }
    box.append(kit.button('Create', '建立', () => guarded(tr('creating', '建立中'), async () => {
      const payload = {path: draft.path, sizeBytes: parseSize(draft.size), type: draft.type};
      if (payload.sizeBytes < MIN_SIZE) throw new Error(tr('A virtual disk must be at least 3 MB.', '虛擬磁碟最少要 3 MB。'));
      if (payload.sizeBytes % MIB) throw new Error(tr('Use a whole number of megabytes.', '請用成數兆位元組。'));
      if (vhdx && draft.block) payload.blockSizeBytes = draft.block;
      if (vhdx && draft.sector) payload.logicalSectorSize = draft.sector;
      if (draft.initialize) payload.initialize = {partitionStyle: 'GPT', fileSystem: draft.fileSystem, label: draft.label};
      if (report(await request('create', payload), tr('The disk was created. It never replaces an existing file.', '磁碟已建立，亦唔會取代現有檔案。'))) { state.file = draft.path; state.info = null; await inspect(); await refreshList(false); }
    }), {variant: 'primary', disabled: state.busy || !draft.path}));
    parent.append(box);
  }

  function render() {
    if (!alive) return;
    search?.destroy(); search = null;
    section.replaceChildren();
    section.setAttribute('aria-label', tr('Virtual disks', '虛擬磁碟'));
    section.append(plain('h2', '', tr('Virtual disks', '虛擬磁碟')), plain('p', 'studio-lede', tr('Create, attach, resize, compact and convert VHD and VHDX files, and mount ISO images. Steps that need administrator rights ask once through the Windows prompt, and a declined prompt changes nothing.', '建立、連接、調整大小、壓縮同轉換 VHD 同 VHDX 檔案，亦可以掛載 ISO。需要管理員權限嘅步驟會透過 Windows 提示詢問一次，拒絕就唔會更改任何嘢。')));
    if (!state.caps) { section.append(plain('p', '', tr('Checking this computer…', '檢查緊呢部電腦…'))); return; }
    if (!state.caps.supported) { section.append(plain('p', 'studio-status', state.caps.reason)); return; }
    const caps = state.caps;
    const routes = plain('p', 'studio-lede vd-routes', tr('Routes on this computer: ', '呢部電腦可用途徑：') + [caps.storage && 'Storage', caps.hyperv && 'Hyper-V', caps.diskpart && 'DiskPart'].filter(Boolean).join(', ') + (caps.hyperv ? '' : ' · ' + tr('Without the Hyper-V module, converting and the quick compact modes are unavailable.', '冇 Hyper-V 模組嘅話，無法轉換同使用快速壓縮模式。')));
    routes.dataset.role = 'routes';
    if (!caps.hyperv) routes.dataset.tone = 'warning';
    section.append(routes);
    const chips = plain('div', 'vd-chips'); chips.setAttribute('role', 'list'); chips.setAttribute('aria-label', tr('Disk tools found', '搵到嘅磁碟工具'));
    for (const [name, found] of [['Storage', caps.storage], ['Hyper-V', caps.hyperv], ['DiskPart', caps.diskpart]]) { const chip = plain('span', 'vd-chip', name + ': ' + (found ? tr('found', '有') : tr('missing', '冇'))); chip.setAttribute('role', 'listitem'); chip.dataset.found = String(!!found); chips.append(chip); }
    if (caps.elevated === true) { const chip = plain('span', 'vd-chip', tr('Administrator rights', '管理員權限')); chip.setAttribute('role', 'listitem'); chip.dataset.found = 'true'; chips.append(chip); }
    section.append(chips);
    const grid = plain('div', 'studio-grid');
    const left = plain('div', 'studio-col'), right = plain('div', 'studio-col');
    grid.append(left, right); section.append(grid);
    const open = row();
    open.append(kit.button('Choose a disk file…', '揀磁碟檔案…', () => choose('disk'), {variant: 'primary'}), kit.button('Choose an ISO…', '揀 ISO…', () => choose('iso')));
    left.append(open);
    const library = plain('div', 'vd-library'); library.dataset.role = 'library';
    const attached = plain('div', 'vd-attached'); attached.append(plain('h3', '', tr('Attached disks', '已連接磁碟')), library);
    left.append(attached);
    const detach = plain('div', 'vd-detach studio-col'); detach.dataset.role = 'detach'; grid.append(detach);
    const pack = plain('div', 'vd-pack studio-col'); pack.dataset.role = 'pack'; grid.append(pack);
    for (const [role, draw] of [['chains', renderChains], ['sets', renderSets], ['devdrive', renderDevDrive]]) { const host = plain('div', 'vd-' + role + ' studio-col'); host.dataset.role = role; draw(host); grid.append(host); }
    renderFile(left);
    renderCreate(right);
    const status = kit.status(); status.dataset.role = 'status'; status.textContent = state.message; if (state.tone) status.dataset.tone = state.tone;
    section.append(status);
    if (state.equivalent && (state.equivalent.powershell || state.equivalent.diskpart)) {
      const pre = plain('pre', '', [state.equivalent.powershell, state.equivalent.diskpart && '# DiskPart\n' + state.equivalent.diskpart].filter(Boolean).join('\n'));
      const head = row(); head.append(plain('h3', '', tr('Equivalent script', '等效指令碼')), kit.button('Copy', '複製', () => navigator.clipboard?.writeText(pre.textContent)));
      section.append(head, pre);
    }
    renderLibrary();
    renderPack();
  }

  kit.onLanguage(() => render());
  render();
  void loadCapabilities();
  return {refresh: () => refreshList(false), setLanguage: render, destroy() { alive = false; packPoll(false); search?.destroy(); kit.destroy(); section.remove(); }};
}
