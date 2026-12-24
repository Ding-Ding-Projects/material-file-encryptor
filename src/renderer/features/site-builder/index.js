import {createKit, errorText} from '../studio-kit.js';
import {withIcon, iconForLabel} from '../../icons.js';
import {ELEMENTS, STYLE_PROPS, BREAKPOINTS, STATES, ACTIONS, BREAKPOINT_WIDTH, createElement, addElement, moveElement, removeElement, duplicateElement, updateElement, normalizeProject, findElement, normalizeElement} from '../../../shared/site-builder/model.js';
import {renderPreview} from './preview.js';
import {SECTIONS} from '../../../shared/site-builder/starters.js';

const LAYERS = [['base', 'Desktop', '桌面'], ['tablet', 'Tablet', '平板'], ['phone', 'Phone', '手機'], ['hover', 'Hover', '游標停留'], ['focus', 'Keyboard focus', '鍵盤焦點'], ['active', 'Pressed', '按下']];
const TABS = [['content', 'Content', '內容'], ['style', 'Layout and style', '版面同樣式'], ['data', 'Data', '資料'], ['actions', 'Actions', '動作'], ['a11y', 'Accessibility', '無障礙'], ['attrs', 'Attributes', '屬性']];
const STYLE_GROUPS = [['Layout', '版面', ['display', 'flexDirection', 'flexWrap', 'justifyContent', 'alignItems', 'gap', 'gridTemplateColumns', 'flex', 'position', 'top', 'zIndex', 'overflow']], ['Size and spacing', '大小同間距', ['width', 'maxWidth', 'height', 'minHeight', 'margin', 'padding', 'aspectRatio', 'objectFit']], ['Text', '文字', ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textAlign', 'textTransform', 'textDecoration', 'color']], ['Look', '外觀', ['background', 'border', 'borderRadius', 'boxShadow', 'opacity', 'transform', 'transition']]];
const PANELS = [['pages', 'Pages', '頁面'], ['theme', 'Theme', '主題'], ['data', 'Data sources', '資料來源'], ['versions', 'Versions', '版本'], ['deploy', 'Deploy', '部署']];
const ICON = {section: 'layouts', container: 'folder', columns: 'split', nav: 'menu', header: 'arrow_up', footer: 'arrow_down', heading: 'text', text: 'text', link: 'link', button: 'check_circle', image: 'image', video: 'movie', list: 'sort', divider: 'remove', spacer: 'density', form: 'edit', input: 'edit', textarea: 'text', select: 'filter', checkbox: 'check', embed: 'extension', icon: 'star', repeater: 'table'};
const camelToWords = k => k.replace(/[A-Z]/g, c => ' ' + c.toLowerCase()).replace(/^./, c => c.toUpperCase());

/**
 * Website builder: projects with live previews, a page editor with palette, canvas, layers and inspector, pages,
 * theme tokens, data sources, versions with side-by-side compare, and deployment with rollback.
 */
export function mountSiteBuilder(root, {request, subscribe, confirmDestructive, getLanguage = () => 'en', subscribeLanguage, queue} = {}) {
  if (typeof request !== 'function') throw new Error('The website builder host is required.');
  const kit = createKit(root, {getLanguage, subscribeLanguage});
  const {tr, plain, el} = kit;
  const state = {view: 'projects', projects: [], starters: [], id: null, project: null, pageId: null, selected: null, layer: 'base', tab: 'content', panel: 'pages', width: 'base',
    undo: [], redo: [], dirty: false, versions: [], compare: null, targets: [], deployments: null, deployLog: [], menu: null, message: '', tone: '', busy: false, dragging: null};
  let alive = true, stopEvents = null;
  const section = plain('section', 'studio-suite site-builder');
  root.append(section);
  const say = (message, tone = '') => { state.message = message; state.tone = tone; const n = section.querySelectorAll('[data-role="status"]')[0]; if (n) { n.textContent = message; if (tone) n.dataset.tone = tone; else delete n.dataset.tone; } };
  // Queue instead of wait. With a queue (the website workspace passes one), an action pressed while another job of this
  // tool runs joins the queue instead of being greyed out or ignored, names that job and starts by itself after it.
  const queued = typeof queue?.enqueue === 'function';
  /** Options for an edit that must not change the work while a job uses it: it stays off until the job ends. */
  const busyOnly = () => ({disabled: state.busy, why: tr('Wait for the current job to finish. This turns on by itself.', '等目前嘅工作完成，呢個會自動開啟。')});
  /** Options for a control that is off only while a job runs (and for its other real reason, `other`, with `why`). */
  const busyGate = (other = false, why) => ({disabled: (state.busy && !queued) || Boolean(other), queueable: state.busy && queued && !other, why: other ? why : undefined});
  const kitButton = kit.button;
  kit.button = (en, yue, onClick, options = {}) => {
    const node = kitButton(en, yue, onClick, options);
    if (options.why && node.disabled) node.dataset.disabledReason = options.why;
    if (options.queueable) { node.dataset.queueMode = 'true'; node.dataset.queueText = queue.queueLabel(); node.title = queue.hint(); }
    return node;
  };
  async function act(label, work, options = {}) {
    const {quiet = false} = options;
    if (state.busy) {
      if (queued) { const entry = queue.enqueue({label: label || tr('Refresh', '重新整理'), run: () => act(label, work, options)}); say(tr('Queued: ', '已排隊：') + entry.label + ' · ' + queue.text('runsAfter', {job: entry.blocker, place: queue.queue.place(entry.id)})); }
      return;
    }
    state.busy = true; queue?.started?.(label); let failed = false; if (!quiet) say(tr('Working: ', '處理中：') + label);
    try { const out = await work(); say(out?.detail ?? (quiet ? state.message : '')); }
    catch (error) { failed = true; say(errorText(error), 'error'); }
    finally { state.busy = false; if (alive) render(); queue?.ended?.(failed); }
  }
  const page = () => state.project?.pages.find(p => p.id === state.pageId) ?? state.project?.pages[0];
  const selectedEl = () => state.selected && page() ? findElement(page().root, state.selected)?.el ?? null : null;

  /** Every edit goes through here: it is validated by the model, kept for undo, and re-rendered. */
  function change(fn, {rerenderInspector = true} = {}) {
    try {
      const next = fn(state.project);
      state.undo.push(state.project); if (state.undo.length > 200) state.undo.shift();
      state.redo = []; state.project = next.project ?? next; state.dirty = true;
      if (next.id) state.selected = next.id;
      say('');
      if (rerenderInspector) render(); else { renderCanvas(); renderTree(); renderToolbarState(); }
      return true;
    } catch (error) { say(errorText(error), 'error'); return false; }
  }
  const undo = () => { if (!state.undo.length) return; state.redo.push(state.project); state.project = state.undo.pop(); state.dirty = true; if (state.selected && !selectedEl()) state.selected = null; render(); };
  const redo = () => { if (!state.redo.length) return; state.undo.push(state.project); state.project = state.redo.pop(); state.dirty = true; render(); };

  async function loadProjects() { [state.projects, state.starters] = await Promise.all([request('list'), request('starters')]); if (!Array.isArray(state.projects)) state.projects = []; if (!Array.isArray(state.starters)) state.starters = []; }
  async function openProject(id) { const r = await request('open', {id}); state.id = id; state.project = r.project; state.versions = r.versions; state.pageId = r.project.pages[0].id; state.selected = null; state.undo = []; state.redo = []; state.dirty = false; state.view = 'editor'; state.compare = null; state.deployments = null; }
  async function save(message) { const r = await request('save', {id: state.id, project: state.project, message: message || tr('Saved', '已儲存')}); state.dirty = false; state.versions = await request('versions', {id: state.id}); return {detail: r.unchanged ? tr('Nothing changed since the last version.', '自上個版本之後冇改動。') : tr('Saved as version ', '已儲存做版本 ') + r.version + '.'}; }

  function onEvent(e) {
    if (!alive || !e) return;
    if (e.type === 'deploy-log' && e.id === state.id) { state.deployLog.push(e.line); if (state.deployLog.length > 400) state.deployLog.shift(); if (state.panel === 'deploy') render(); }
    if (e.type === 'deploy-state' && e.id === state.id) { say(e.state === 'live' ? tr('Live and answering at ', '已上線，喺呢度回應：') + e.url : e.state === 'failed' ? e.error : tr('Building ', '建置中：') + e.target, e.state === 'failed' ? 'error' : ''); }
  }

  /** A palette item or section dropped on an element: into it if it holds children, else after it. */
  function dropOn(targetId, what) {
    const pg = page(); if (!pg) return;
    const target = targetId ? findElement(pg.root, targetId) : null;
    let parentId = pg.root.id, index = undefined;
    if (target) { if (ELEMENTS[target.el.type].children) parentId = target.el.id; else if (target.parent) { parentId = target.parent.id; index = target.index + 1; } }
    if (what.startsWith('move:')) { const id = what.slice(5); if (id !== parentId) change(p => moveElement(p, pg.id, id, parentId, index)); return; }
    const element = what.startsWith('section:') ? SECTIONS[what.slice(8)]?.build() : ELEMENTS[what] ? createElement(what) : null;
    if (element) change(p => addElement(p, pg.id, parentId, index, element));
  }

  // ---- project manager ----
  /** A live, non-interactive preview of one page, scaled down for the project cards and compare view. */
  function previewBox(project, pageId, label, {small = false} = {}) {
    const box = el('div', {class: small ? 'sb-thumb sb-thumb-small' : 'sb-thumb', role: 'img', 'aria-label': label});
    try { renderPreview(box, project, pageId); } catch (error) { box.textContent = errorText(error); }
    return box;
  }
  function renderProjects() {
    const head = plain('div', 'studio-row');
    head.append(plain('h2', '', tr('Website builder', '網站建置器')),
      kit.button('Blank website', '空白網站', () => act(tr('creating', '建立中'), async () => { const r = await request('create', {name: tr('My website', '我嘅網站')}); await openProject(r.id); }), {variant: 'primary', icon: 'add', ...busyGate()}),
      kit.button('Open a project file', '開項目檔', () => act(tr('opening', '開啟中'), async () => { const r = await request('chooseProjectFile'); if (r.chosen === false) return; await openProject(r.id); return {detail: tr('Opened. Everything in the file was kept.', '已開啟，檔案入面嘅嘢全部保留。')}; }), {icon: 'upload', ...busyGate()}));
    section.append(head, plain('p', 'studio-lede', tr('Build websites from elements, sections and your own data, then deploy them with a version history and one-step rollback.', '用元素、區塊同你自己嘅資料建網站，再部署，有版本記錄同一步還原。')));
    if (state.starters.length) {
      const starters = plain('div', 'sb-starters');
      for (const s of state.starters) { const b = kit.button(s.name, s.name, () => act(tr('creating', '建立中'), async () => { const r = await request('create', {name: s.name, starter: s.id}); await openProject(r.id); }), {icon: 'add', ...busyGate()}); b.title = s.description; starters.append(b); }
      section.append(plain('h3', '', tr('Start from a starter', '由範本開始')), starters);
    }
    const grid = el('ul', {class: 'sb-projects', 'aria-label': tr('Websites', '網站')});
    for (const p of state.projects) {
      const li = plain('li', 'sb-project');
      if (!p.broken && p.project) li.append(previewBox(p.project, p.project.pages[0].id, tr('Preview of ', '預覽：') + p.name, {small: true}));
      li.append(plain('h3', '', p.name), plain('p', 'sb-meta', p.broken ? tr('This project could not be read.', '讀唔到呢個項目。') : p.pages + tr(' pages · version ', ' 頁 · 版本 ') + p.version + (p.live?.length ? tr(' · live at ', ' · 上線：') + p.live.join(', ') : '')));
      const row = plain('div', 'studio-row');
      if (!p.broken) row.append(kit.button('Open', '開啟', () => act(tr('opening', '開啟中'), () => openProject(p.id), {quiet: true}), {variant: 'primary', icon: 'open', ...busyGate()}));
      row.append(kit.button('Delete', '刪除', () => act(tr('deleting', '刪除中'), async () => { if (typeof confirmDestructive === 'function' && await confirmDestructive('desktop.site-delete', '“' + p.name + tr('”, its versions and its local deployments are deleted from this computer.', '」、佢嘅版本同本機部署會由呢部電腦刪除。')) !== true) return; await request('remove', {id: p.id}); await loadProjects(); }), {icon: 'delete', variant: 'text', ...busyGate()}));
      li.append(row); grid.append(li);
    }
    if (!state.projects.length) grid.append(plain('li', 'studio-lede', tr('No websites yet. Start with a blank website or a starter.', '未有網站。由空白網站或者範本開始。')));
    section.append(grid);
  }

  // ---- editor ----
  let canvasHost = null, treeHost = null, toolbarState = null;
  function renderToolbarState() { if (!toolbarState) return; toolbarState.textContent = (state.dirty ? tr('Unsaved changes', '有未儲存嘅改動') : tr('Saved', '已儲存')) + ' · ' + tr('version ', '版本 ') + (state.versions.at(-1)?.version ?? 0); }
  function renderCanvas() {
    if (!canvasHost) return;
    canvasHost.replaceChildren();
    const pg = page();
    const frame = el('div', {class: 'sb-canvas-frame', role: 'region', 'aria-label': tr('Page canvas: ', '頁面畫布：') + pg.name});
    frame.dataset.width = state.width;
    canvasHost.append(frame);
    try { renderPreview(frame, state.project, pg.id, {selected: state.selected, editable: true, onSelect: id => { state.selected = id; render(); }, onDrop: (id, what) => dropOn(id, what)}); }
    catch (error) { canvasHost.append(plain('p', 'sb-error', errorText(error))); }
  }
  function renderTree() {
    if (!treeHost) return;
    treeHost.replaceChildren();
    const tree = el('ul', {class: 'sb-tree', role: 'tree', 'aria-label': tr('Layers', '圖層')});
    const walk = (node, depth, parent) => {
      const li = el('li', {role: 'treeitem', 'aria-selected': String(state.selected === node.id), 'aria-level': String(depth + 1)});
      const b = el('button', {class: 'sb-layer', draggable: String(depth > 0), 'aria-current': state.selected === node.id ? 'true' : 'false'}, []); withIcon(b, ICON[node.type] || 'layouts');
      b.style.paddingInlineStart = (6 + depth * 14) + 'px';
      b.append(plain('span', 'sb-layer-type', ELEMENTS[node.type].label), plain('span', '', node.name + (node.hidden ? tr(' (hidden)', '（隱藏）') : '') + (node.locked ? ' 🔒' : '')));
      b.addEventListener('click', () => { state.selected = node.id; render(); });
      b.addEventListener('keydown', event => {
        if (event.key === 'Delete' && depth > 0) { event.preventDefault(); change(p => removeElement(p, page().id, node.id)); state.selected = parent?.id ?? null; }
        if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && parent) { event.preventDefault(); const i = parent.children.indexOf(node); const to = event.key === 'ArrowUp' ? i - 1 : i + 2; if (to >= 0 && to <= parent.children.length) change(p => moveElement(p, page().id, node.id, parent.id, to)); }
        if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) { event.preventDefault(); state.menu = {id: node.id}; render(); }
      });
      b.addEventListener('contextmenu', event => { event.preventDefault(); state.selected = node.id; state.menu = {id: node.id}; render(); });
      b.addEventListener('dragstart', event => { event.dataTransfer?.setData('text/plain', 'move:' + node.id); });
      b.addEventListener('dragover', event => event.preventDefault());
      b.addEventListener('drop', event => { event.preventDefault(); dropOn(node.id, event.dataTransfer?.getData('text/plain') ?? ''); });
      li.append(b);
      if (node.children?.length) { const ul = el('ul', {role: 'group'}); for (const c of node.children) ul.append(walk(c, depth + 1, node)); li.append(ul); }
      return li;
    };
    tree.append(walk(page().root, 0, null));
    treeHost.append(tree);
  }
  function renderPalette(host) {
    const box = el('div', {class: 'sb-palette', role: 'group', 'aria-label': tr('Elements', '元素')});
    for (const [type, def] of Object.entries(ELEMENTS)) {
      const b = kit.button(def.label, def.label, () => insert(createElement(type)), {icon: ICON[type], variant: 'text', ...busyOnly()});
      b.draggable = true; b.addEventListener('dragstart', e => e.dataTransfer?.setData('text/plain', type));
      box.append(b);
    }
    const sections = el('div', {class: 'sb-palette', role: 'group', 'aria-label': tr('Ready sections', '現成區塊')});
    for (const [k, s] of Object.entries(SECTIONS)) { const b = kit.button(s.name, s.name, () => insert(s.build()), {icon: 'add', variant: 'text', ...busyOnly()}); b.draggable = true; b.addEventListener('dragstart', e => e.dataTransfer?.setData('text/plain', 'section:' + k)); sections.append(b); }
    host.append(plain('h3', '', tr('Elements', '元素')), box, plain('h3', '', tr('Ready sections', '現成區塊')), sections);
  }
  /** Adds into the selected container, or after the selected element, or at the end of the page. */
  function insert(element) { const pg = page(), f = state.selected ? findElement(pg.root, state.selected) : null; let parentId = pg.root.id, index; if (f) { if (ELEMENTS[f.el.type].children) parentId = f.el.id; else if (f.parent) { parentId = f.parent.id; index = f.index + 1; } } change(p => addElement(p, pg.id, parentId, index, element)); }

  function renderInspector(host) {
    const node = selectedEl();
    const box = el('aside', {class: 'sb-inspector', 'aria-label': tr('Inspector', '檢查器')});
    if (!node) { box.append(plain('p', 'studio-lede', tr('Choose an element on the canvas or in the layers to edit every setting it has.', '喺畫布或者圖層揀一個元素，就可以改佢所有設定。'))); host.append(box); return; }
    const pid = page().id, upd = patch => change(p => updateElement(p, pid, node.id, patch), {rerenderInspector: false});
    box.append(kit.textField('Element name', '元素名稱', node.name, v => upd({name: v})), plain('p', 'sb-meta', ELEMENTS[node.type].label + ' · ' + node.id));
    const tabs = el('div', {class: 'sb-tabs', role: 'tablist', 'aria-label': tr('Inspector sections', '檢查器分頁')});
    for (const [id, en, yue] of TABS) { const t = withIcon(el('button', {role: 'tab', 'aria-selected': String(state.tab === id)}, [tr(en, yue)]), iconForLabel(en, 'tune')); t.addEventListener('click', () => { state.tab = id; render(); }); tabs.append(t); }
    box.append(tabs);
    const panel = el('div', {class: 'sb-panel', role: 'tabpanel'});
    if (state.tab === 'content') {
      const def = ELEMENTS[node.type].props;
      if (!Object.keys(def).length) panel.append(plain('p', 'studio-lede', tr('This element holds other elements; its look is under Layout and style.', '呢個元素裝住其他元素；外觀喺「版面同樣式」。')));
      for (const [k, base] of Object.entries(def)) {
        const label = camelToWords(k);
        if (typeof base === 'boolean') panel.append(kit.toggle(label, label, node.props[k], v => upd({props: {[k]: v}})));
        else if (typeof base === 'number') panel.append(kit.textField(label, label, String(node.props[k]), v => { if (v !== '' && Number.isFinite(Number(v))) upd({props: {[k]: Number(v)}}); }, {type: 'number'}));
        else if (Array.isArray(base)) panel.append(kit.textField(label + ' (one per line)', label + '（每行一個）', node.props[k].join('\n'), v => upd({props: {[k]: v.split('\n')}}), {multiline: true, rows: 4}));
        else panel.append(kit.textField(label, label, node.props[k], v => upd({props: {[k]: v}}), {multiline: k === 'text', rows: 3, hint: k === 'text' && state.project.dataSources.length ? tr('Inside a repeater, {{field}} shows that field of each row.', '喺重複器入面，{{欄位}} 會顯示每行嘅嗰個欄位。') : ''}));
      }
      panel.append(kit.toggle('Hidden', '隱藏', node.hidden, v => upd({hidden: v})), kit.toggle('Locked (cannot be moved or deleted)', '鎖定（唔可以移動或刪除）', node.locked, v => upd({locked: v})));
    }
    if (state.tab === 'style') {
      panel.append(kit.select('Style for', '樣式套用於', LAYERS.map(([id, en, yue]) => [id, tr(en, yue)]), state.layer, v => { state.layer = v; if (BREAKPOINTS.includes(v)) state.width = v; render(); }));
      if (state.layer !== 'base') panel.append(plain('p', 'sb-meta', BREAKPOINTS.includes(state.layer) ? tr('Values here apply at ', '呢度嘅值會喺以下闊度套用：') + BREAKPOINT_WIDTH[state.layer] + tr(' px wide and narrower, over Desktop.', ' px 或更窄，蓋過桌面。') : tr('Values here apply only in this state.', '呢度嘅值只會喺呢個狀態套用。')));
      const layer = node.style[state.layer] ?? {};
      for (const [en, yue, keys] of STYLE_GROUPS) {
        const fs = el('fieldset', {class: 'sb-group'}); fs.append(el('legend', {}, [tr(en, yue)]));
        for (const k of keys) {
          const inherited = state.layer !== 'base' ? node.style.base?.[k] : '';
          const f = kit.textField(camelToWords(k), camelToWords(k), layer[k] ?? '', v => { const value = v.trim(); if (value && !STYLE_PROPS[k](value)) { f.setAttribute('aria-invalid', 'true'); say(camelToWords(k) + tr(': this value cannot be built.', '：呢個值建唔到。'), 'warning'); return; } f.removeAttribute('aria-invalid'); upd({style: {[state.layer]: {[k]: value}}}); }, {hint: inherited ? tr('Desktop: ', '桌面：') + inherited : ''});
          fs.append(f);
        }
        panel.append(fs);
      }
      const tokens = state.project.tokens;
      if (Object.keys(tokens.colors).length) panel.append(plain('p', 'sb-meta', tr('Theme colours: ', '主題顏色：') + Object.keys(tokens.colors).map(k => 'var(--color-' + k + ')').join(', ')));
    }
    if (state.tab === 'data') {
      const sources = state.project.dataSources;
      if (!sources.length) panel.append(plain('p', 'studio-lede', tr('Add a data source under Data sources first.', '先喺「資料來源」加一個資料來源。')));
      else {
        const bind = node.bind ?? {source: '', path: '', limit: 0};
        panel.append(kit.select('Data source', '資料來源', [['', tr('Not bound', '冇綁定')], ...sources.map(s => [s.id, s.name])], bind.source, v => change(p => updateElement(p, pid, node.id, {bind: v ? {...bind, source: v} : null}))));
        if (node.bind) {
          panel.append(kit.textField('Path in the data', '資料入面嘅路徑', bind.path, v => upd({bind: {...node.bind, path: v}}), {hint: node.type === 'repeater' ? tr('A list, for example items', '一個列表，例如 items') : tr('A value, for example title', '一個值，例如 title')}));
          if (node.type === 'repeater') panel.append(kit.textField('Show at most (0 for all)', '最多顯示（0 即全部）', String(bind.limit), v => upd({bind: {...node.bind, limit: Number(v) || 0}}), {type: 'number'}));
        }
      }
    }
    if (state.tab === 'actions') {
      node.actions.forEach((a, i) => {
        const row = plain('div', 'sb-row');
        row.append(kit.select('When', '幾時', [['click', tr('Clicked', '撳嘅時候')]], a.event, () => {}),
          kit.select('Do', '做', ACTIONS.filter(x => x !== 'submit').map(x => [x, {navigate: tr('Go to a page', '去一頁'), open: tr('Open a link in a new tab', '喺新分頁開連結'), scrollTo: tr('Scroll to an element id', '捲去一個元素 id'), toggle: tr('Show or hide an element id', '顯示或隱藏一個元素 id'), copy: tr('Copy an element\'s text', '複製一個元素嘅文字')}[x]]), a.kind, v => { const actions = structuredClone(node.actions); actions[i].kind = v; change(p => updateElement(p, pid, node.id, {actions})); }),
          kit.textField('Target', '目標', a.target, v => { const actions = structuredClone(node.actions); actions[i].target = v; upd({actions}); }, {hint: ['navigate', 'open'].includes(a.kind) ? '/menu · https://…' : tr('the id set under Attributes', '喺「屬性」設定嘅 id')}),
          kit.button('Remove action', '移除動作', () => change(p => updateElement(p, pid, node.id, {actions: node.actions.filter((_, j) => j !== i)})), {icon: 'remove', variant: 'text'}));
        panel.append(row);
      });
      panel.append(kit.button('Add an action', '加動作', () => change(p => updateElement(p, pid, node.id, {actions: [...node.actions, {event: 'click', kind: 'navigate', target: '/'}]})), {icon: 'add', variant: 'text'}));
    }
    if (state.tab === 'a11y') {
      panel.append(kit.textField('Accessible name', '無障礙名稱', node.a11y.label, v => upd({a11y: {...node.a11y, label: v}}), {hint: tr('Read by screen readers when the visible text is not enough.', '可見文字唔夠嘅時候，螢幕閱讀器會讀出嚟。')}));
      panel.append(kit.toggle('Hide from screen readers (decoration only)', '對螢幕閱讀器隱藏（只係裝飾）', node.a11y.hidden, v => upd({a11y: {...node.a11y, hidden: v}})));
      if (ELEMENTS[node.type].children) panel.append(kit.select('Landmark', '地標', [['', tr('None', '冇')], ['main', 'main'], ['banner', 'banner'], ['navigation', 'navigation'], ['complementary', 'complementary'], ['contentinfo', 'contentinfo'], ['region', 'region']], node.a11y.landmark, v => change(p => updateElement(p, pid, node.id, {a11y: {...node.a11y, landmark: v}}))));
      if (node.type === 'image' && !node.props.alt) panel.append(plain('p', 'sb-warn', tr('This image has no description. Add one under Content, or hide it from screen readers if it is decoration.', '呢張圖冇描述。喺「內容」加，或者如果只係裝飾就對螢幕閱讀器隱藏。')));
    }
    if (state.tab === 'attrs') {
      const entries = Object.entries(node.attrs);
      entries.forEach(([k, v], i) => { const row = plain('div', 'sb-row'); row.append(kit.textField('Attribute', '屬性', k, nk => { const next = Object.fromEntries(entries.map(([a, b], j) => j === i ? [nk, b] : [a, b]).filter(([a]) => a)); upd({attrs: next}); }), kit.textField('Value', '值', v, nv => upd({attrs: {...node.attrs, [k]: nv}})), kit.button('Remove attribute', '移除屬性', () => { const next = {...node.attrs}; delete next[k]; change(p => updateElement(p, pid, node.id, {attrs: next})); }, {icon: 'remove', variant: 'text'})); panel.append(row); });
      panel.append(kit.button('Add an attribute', '加屬性', () => change(p => updateElement(p, pid, node.id, {attrs: {...node.attrs, ['data-new-' + entries.length]: ''}})), {icon: 'add', variant: 'text'}), plain('p', 'sb-meta', tr('Allowed: id, title, lang, dir, tabindex and data-* attributes.', '可以用：id、title、lang、dir、tabindex 同 data-* 屬性。')));
    }
    box.append(panel);
    host.append(box);
  }

  function renderMenu(host) {
    if (!state.menu) return;
    const pg = page(), f = findElement(pg.root, state.menu.id);
    if (!f) { state.menu = null; return; }
    const menu = el('div', {class: 'sb-menu', role: 'menu', 'aria-label': tr('Actions for ', '動作：') + f.el.name});
    const item = (en, yue, key, fn) => { const b = withIcon(el('button', {role: 'menuitem'}, [tr(en, yue) + (key ? '  ' + key : '')]), iconForLabel(en, 'edit')); b.addEventListener('click', () => { state.menu = null; fn(); }); menu.append(b); };
    const isRoot = !f.parent;
    if (!isRoot) item('Duplicate', '複製', 'Ctrl+D', () => change(p => duplicateElement(p, pg.id, f.el.id)));
    if (!isRoot && f.index > 0) item('Move up', '向上移', 'Alt+↑', () => change(p => moveElement(p, pg.id, f.el.id, f.parent.id, f.index - 1)));
    if (!isRoot && f.index < f.parent.children.length - 1) item('Move down', '向下移', 'Alt+↓', () => change(p => moveElement(p, pg.id, f.el.id, f.parent.id, f.index + 2)));
    if (!isRoot) item('Wrap in a container', '用容器包住', '', () => change(p => { const wrap = createElement('container'); let r = addElement(p, pg.id, f.parent.id, f.index, wrap); r = moveElement(r.project, pg.id, f.el.id, wrap.id, 0); return {project: r.project, id: wrap.id}; }));
    item(f.el.hidden ? 'Show' : 'Hide', f.el.hidden ? '顯示' : '隱藏', '', () => change(p => updateElement(p, pg.id, f.el.id, {hidden: !f.el.hidden})));
    item(f.el.locked ? 'Unlock' : 'Lock', f.el.locked ? '解鎖' : '鎖定', '', () => change(p => updateElement(p, pg.id, f.el.id, {locked: !f.el.locked})));
    item('Edit style', '改樣式', '', () => { state.selected = f.el.id; state.tab = 'style'; render(); });
    item('Copy element as JSON', '以 JSON 複製元素', '', () => navigator.clipboard?.writeText(JSON.stringify(f.el, null, 2)).then(() => say(tr('Copied.', '已複製。')), () => say(tr('The clipboard is not available.', '剪貼簿用唔到。'), 'error')));
    item('Paste element from JSON', '由 JSON 貼上元素', '', async () => { try { const text = await navigator.clipboard.readText(); const parsed = JSON.parse(text); const fresh = structuredClone(parsed); const reid = e => { e.id = createElement(e.type ?? 'container').id; (e.children ?? []).forEach(reid); }; reid(fresh); normalizeElement(fresh); const target = ELEMENTS[f.el.type].children ? f.el.id : f.parent?.id; change(p => addElement(p, pg.id, target, ELEMENTS[f.el.type].children ? undefined : f.index + 1, fresh)); } catch (error) { say(tr('The clipboard does not hold an element: ', '剪貼簿入面唔係元素：') + errorText(error), 'error'); } });
    if (!isRoot) item('Delete', '刪除', 'Delete', () => { change(p => removeElement(p, pg.id, f.el.id)); state.selected = f.parent.id; render(); });
    item('Close menu', '關閉選單', 'Esc', () => render());
    menu.addEventListener('keydown', e => { if (e.key === 'Escape') { state.menu = null; render(); } });
    host.append(menu);
  }

  function renderPanel(host) {
    const tabs = el('div', {class: 'sb-tabs', role: 'tablist', 'aria-label': tr('Project', '項目')});
    for (const [id, en, yue] of PANELS) { const t = withIcon(el('button', {role: 'tab', 'aria-selected': String(state.panel === id)}, [tr(en, yue)]), iconForLabel(en, 'tune')); t.addEventListener('click', () => act(tr('opening', '開啟中'), async () => { state.panel = id; if (id === 'deploy') { state.targets = await request('targets', {id: state.id}); state.deployments = await request('deployments', {id: state.id}); } if (id === 'versions') state.versions = await request('versions', {id: state.id}); }, {quiet: true})); tabs.append(t); }
    const box = el('div', {class: 'sb-project-panel', role: 'tabpanel'});
    const P = state.project;
    if (state.panel === 'pages') {
      for (const pg of P.pages) {
        const row = plain('div', 'sb-row');
        row.append(kit.textField('Page name', '頁名', pg.name, v => change(p => { const n = structuredClone(p); n.pages.find(x => x.id === pg.id).name = v; return normalizeProject(n); }, {rerenderInspector: false})),
          kit.textField('Route', '路徑', pg.route, v => { if (/^\/([a-z0-9-]+(\/[a-z0-9-]+)*)?$/.test(v)) change(p => { const n = structuredClone(p); n.pages.find(x => x.id === pg.id).route = v; return normalizeProject(n); }, {rerenderInspector: false}); }),
          kit.textField('Browser title', '瀏覽器標題', pg.title, v => change(p => { const n = structuredClone(p); n.pages.find(x => x.id === pg.id).title = v; return normalizeProject(n); }, {rerenderInspector: false})),
          kit.button('Edit this page', '編輯呢頁', () => { state.pageId = pg.id; state.selected = null; render(); }, {icon: 'edit', variant: 'text'}));
        if (pg.route !== '/') row.append(kit.button('Delete page', '刪除頁面', () => change(p => { const n = structuredClone(p); n.pages = n.pages.filter(x => x.id !== pg.id); if (state.pageId === pg.id) state.pageId = n.pages[0].id; return normalizeProject(n); }), {icon: 'delete', variant: 'text'}));
        box.append(row);
      }
      box.append(kit.button('Add a page', '加頁面', () => change(p => { const n = structuredClone(p); let i = n.pages.length; while (n.pages.some(x => x.route === '/page-' + i)) i++; const root = createElement('container', {name: 'Page'}); n.pages.push({id: 'page-' + root.id.slice(-8), name: 'Page ' + i, route: '/page-' + i, title: 'Page ' + i, root}); state.pageId = n.pages.at(-1).id; return normalizeProject(n); }), {icon: 'add', variant: 'text'}),
        kit.button('Import an HTML page', '匯入 HTML 頁面', () => act(tr('importing', '匯入中'), async () => { if (state.dirty) await save(tr('Saved before importing', '匯入前儲存')); const r = await request('chooseHtml', {id: state.id, route: '/imported-' + (P.pages.length)}); if (r.chosen === false) return; state.project = r.project; state.versions = await request('versions', {id: state.id}); state.pageId = r.project.pages.find(x => x.route === r.route).id; state.undo = []; return {detail: tr('Imported as ', '已匯入做 ') + r.route + (r.dropped.length ? tr('. Not carried over: ', '。冇帶過嚟：') + r.dropped.join('; ') : '.')}; }), {icon: 'upload', variant: 'text', ...busyGate()}));
    }
    if (state.panel === 'theme') {
      for (const [group, en, yue] of [['colors', 'Colour', '顏色'], ['fonts', 'Font', '字型'], ['space', 'Spacing', '間距']]) {
        const fs = el('fieldset', {class: 'sb-group'}); fs.append(el('legend', {}, [tr(en + ' tokens', yue + '設計記號')]));
        for (const [k, v] of Object.entries(P.tokens[group])) fs.append(kit.textField('--' + (group === 'colors' ? 'color' : group === 'fonts' ? 'font' : 'space') + '-' + k, '--' + (group === 'colors' ? 'color' : group === 'fonts' ? 'font' : 'space') + '-' + k, v, nv => change(p => { const n = structuredClone(p); n.tokens[group][k] = nv; return normalizeProject(n); }, {rerenderInspector: false}), {type: group === 'colors' && /^#[0-9a-f]{6}$/i.test(v) ? 'color' : 'text'}));
        fs.append(kit.button('Add a ' + en.toLowerCase() + ' token', '加' + yue + '記號', () => change(p => { const n = structuredClone(p); let i = 1; while (n.tokens[group]['new-' + i]) i++; n.tokens[group]['new-' + i] = group === 'colors' ? '#777777' : group === 'fonts' ? 'system-ui, sans-serif' : '16px'; return normalizeProject(n); }), {icon: 'add', variant: 'text'}));
        box.append(fs);
      }
    }
    if (state.panel === 'data') {
      for (const d of P.dataSources) {
        const fs = el('fieldset', {class: 'sb-group'}); fs.append(el('legend', {}, [d.name + ' (' + d.id + ')']));
        fs.append(kit.textField('Data (JSON)', '資料（JSON）', JSON.stringify(d.data, null, 2), v => { let parsed; try { parsed = JSON.parse(v); } catch { say(tr('Not valid JSON yet.', '仲未係有效嘅 JSON。'), 'warning'); return; } change(p => { const n = structuredClone(p); n.dataSources.find(x => x.id === d.id).data = parsed; return normalizeProject(n); }, {rerenderInspector: false}); }, {multiline: true, rows: 8}));
        fs.append(kit.button('Remove data source', '移除資料來源', () => change(p => { const n = structuredClone(p); n.dataSources = n.dataSources.filter(x => x.id !== d.id); return normalizeProject(n); }), {icon: 'delete', variant: 'text'}));
        box.append(fs);
      }
      box.append(kit.button('Add a data source', '加資料來源', () => change(p => { const n = structuredClone(p); let i = 1; while (n.dataSources.some(x => x.id === 'data-' + i)) i++; n.dataSources.push({id: 'data-' + i, name: 'Data ' + i, data: {items: [{name: 'First'}, {name: 'Second'}]}}); return normalizeProject(n); }), {icon: 'add', variant: 'text'}));
    }
    if (state.panel === 'versions') {
      const list = el('ol', {class: 'sb-versions', 'aria-label': tr('Versions', '版本')});
      for (const v of [...state.versions].reverse()) {
        const li = plain('li', '', tr('Version ', '版本 ') + v.version + ' · ' + new Date(v.at).toLocaleString() + ' · ' + v.message);
        const row = plain('div', 'studio-row');
        row.append(kit.button('Compare with current', '同最新比較', () => act(tr('comparing', '比較中'), async () => { state.compare = await request('compare', {id: state.id, a: v.version, b: state.versions.at(-1).version, route: page().route}); }), {icon: 'split', variant: 'text', ...busyGate()}),
          kit.button('Restore', '還原', () => act(tr('restoring', '還原中'), async () => { if (state.dirty && typeof confirmDestructive === 'function' && await confirmDestructive('desktop.site-restore', tr('Unsaved changes are replaced by version ', '未儲存嘅改動會被版本 ') + v.version + tr('. Every saved version stays in the history.', ' 取代。所有已儲存版本都會保留。')) !== true) return; const r = await request('restore', {id: state.id, version: v.version}); state.project = r.project; state.versions = await request('versions', {id: state.id}); state.dirty = false; state.undo = []; state.selected = null; if (!state.project.pages.some(x => x.id === state.pageId)) state.pageId = state.project.pages[0].id; return {detail: tr('Restored as version ', '已還原做版本 ') + r.version + '.'}; }), {icon: 'undo', variant: 'text', ...busyGate()}));
        li.append(row); list.append(li);
      }
      box.append(list);
      if (state.compare) {
        const cmp = plain('div', 'sb-compare');
        for (const side of ['a', 'b']) { const c = state.compare[side]; const col = plain('div', 'sb-compare-side'); col.append(plain('h4', '', tr('Version ', '版本 ') + c.version + ' · ' + c.elements + tr(' elements · pages ', ' 個元素 · 頁面 ') + c.pages.join(', '))); const pg = c.project.pages.find(x => x.route === page().route); col.append(pg ? previewBox(c.project, pg.id, tr('Version ', '版本 ') + c.version) : plain('p', 'studio-lede', tr('This page does not exist in that version.', '嗰個版本冇呢頁。'))); cmp.append(col); }
        box.append(cmp, kit.button('Close compare', '關閉比較', () => { state.compare = null; render(); }, {icon: 'close', variant: 'text'}));
      }
    }
    if (state.panel === 'deploy') {
      if (state.dirty) box.append(plain('p', 'sb-warn', tr('Deploying uses the last saved version. Save first to include your latest changes.', '部署會用最後儲存嘅版本。先儲存先會包括最新改動。')));
      if (state.targets.some(x => x.id === 'local' && x.available)) box.append(kit.textField('Local port', '本機埠', String(P.deploy.port), v => { const n = Number(v); if (Number.isInteger(n) && n > 1023 && n < 65536) change(p => ({...p, deploy: {...p.deploy, port: n}}), {rerenderInspector: false}); }, {type: 'number'}));
      for (const t of state.targets) {
        const row = plain('div', 'sb-target'); row.dataset.available = String(t.available);
        row.append(plain('strong', '', t.name), plain('span', 'sb-meta', t.detail));
        if (t.available) row.append(kit.button('Deploy', '部署', () => act(tr('deploying', '部署中'), async () => { state.deployLog = []; const r = await request('deploy', {id: state.id, target: t.id}); state.deployments = await request('deployments', {id: state.id}); return {detail: r.detail ?? (tr('Version ', '版本 ') + r.version + tr(' is live and answering at ', ' 已上線，喺呢度回應：') + r.url)}; }), {variant: 'primary', icon: t.id === 'download' ? 'download' : 'startup', ...busyGate()}));
        const deps = state.deployments?.[t.id] ?? [];
        if (deps.length) {
          const ul = el('ul', {class: 'sb-deploys', 'aria-label': t.name + tr(' deployments', ' 部署')});
          for (const d of [...deps].reverse().slice(0, 10)) { const li = plain('li', '', '#' + d.n + ' · ' + tr('version ', '版本 ') + d.version + ' · ' + d.state + ' · ' + new Date(d.at).toLocaleString()); li.dataset.state = d.state; if (d.state === 'live' && d.url) li.append(kit.button('Open the live site', '開上線網站', () => act(tr('opening', '開啟中'), () => request('openLive', {url: d.url}), {quiet: true}), {icon: 'open', variant: 'text'})); ul.append(li); }
          row.append(ul);
          if (t.rollback !== false) row.append(kit.button('Roll back to the previous deployment', '還原到上一個部署', () => act(tr('rolling back', '還原中'), async () => { const r = await request('rollback', {id: state.id, target: t.id}); state.deployments = await request('deployments', {id: state.id}); return {detail: tr('Deployment ', '部署 ') + r.n + tr(' is live again.', ' 已重新上線。')}; }), {icon: 'undo', variant: 'text', ...busyGate()}));
          if (t.id === 'local' && deps.some(d => d.state === 'live')) row.append(kit.button('Stop the local website', '停止本機網站', () => act(tr('stopping', '停止中'), async () => { await request('stopLocal', {id: state.id}); state.deployments = await request('deployments', {id: state.id}); }), {icon: 'stop', variant: 'text', ...busyGate()}));
        }
        box.append(row);
      }
      if (state.deployLog.length) box.append(plain('pre', 'sb-log', state.deployLog.slice(-60).join('\n')));
    }
    host.append(tabs, box);
  }

  function renderEditor() {
    const P = state.project;
    const bar = plain('div', 'studio-row sb-toolbar');
    bar.append(kit.button('All websites', '所有網站', () => act(tr('opening', '開啟中'), async () => { if (state.dirty) await save(tr('Saved when leaving the editor', '離開編輯器時儲存')); state.view = 'projects'; await loadProjects(); }), {icon: 'back', variant: 'text', ...busyGate()}));
    bar.append(kit.textField('Website name', '網站名稱', P.name, v => change(p => ({...p, name: v.slice(0, 80) || p.name}), {rerenderInspector: false})));
    bar.append(kit.select('Page', '頁面', P.pages.map(p => [p.id, p.name + ' (' + p.route + ')']), page().id, v => { state.pageId = v; state.selected = null; render(); }));
    const widths = el('div', {class: 'sb-tabs', role: 'radiogroup', 'aria-label': tr('Preview width', '預覽闊度')});
    for (const [id, en, yue] of LAYERS.slice(0, 3)) { const b = withIcon(el('button', {role: 'radio', 'aria-checked': String(state.width === id)}, [tr(en, yue)]), {base: 'computer', tablet: 'layouts', phone: 'layouts', hover: 'visibility', focus: 'visibility', active: 'check'}[id]); b.addEventListener('click', () => { state.width = id; if (BREAKPOINTS.includes(state.layer) || state.layer === 'base') state.layer = id; render(); }); widths.append(b); }
    bar.append(widths,
      kit.button('Undo', '復原', undo, {icon: 'undo', variant: 'text', disabled: !state.undo.length, why: tr('Nothing to undo yet. Make a change first.', '仲未有嘢可以復原，請先改一啲嘢。'), title: 'Ctrl+Z'}),
      kit.button('Redo', '重做', redo, {icon: 'refresh', variant: 'text', disabled: !state.redo.length, why: tr('Nothing to redo. Undo a change first.', '冇嘢可以重做，請先復原一個改動。'), title: 'Ctrl+Y'}),
      kit.button('Save version', '儲存版本', () => act(tr('saving', '儲存中'), () => save()), {variant: 'primary', icon: 'save', ...busyGate(), title: 'Ctrl+S'}),
      kit.button('Save project file', '儲存項目檔', () => act(tr('saving', '儲存中'), async () => { if (state.dirty) await save(); const r = await request('saveProjectFile', {id: state.id}); return {detail: r.saved ? tr('Saved. Open it in this app or on the website builder in the browser.', '已儲存。可以喺呢個程式或者瀏覽器入面嘅網站建置器開。') : ''}; }), {icon: 'export', variant: 'text', ...busyGate()}),
      kit.button('Export generated website', '匯出產生嘅網站', () => act(tr('exporting', '匯出中'), async () => { if (state.dirty) await save(); const r = await request('saveGenerated', {id: state.id}); return {detail: r.saved ? r.files + tr(' files written to ', ' 個檔案寫入咗 ') + r.folder + tr(', with a Dockerfile and compose.yaml.', '，包括 Dockerfile 同 compose.yaml。') : ''}; }), {icon: 'folder', variant: 'text', ...busyGate()}));
    toolbarState = plain('span', 'sb-meta'); renderToolbarState(); bar.append(toolbarState);
    section.append(bar);
    const grid = plain('div', 'sb-grid');
    const left = plain('div', 'sb-left'), mid = plain('div', 'sb-canvas'), right = plain('div', 'sb-right');
    renderPalette(left);
    left.append(plain('h3', '', tr('Layers', '圖層')));
    treeHost = plain('div', ''); left.append(treeHost);
    canvasHost = el('div', {class: 'sb-canvas-host', 'aria-label': tr('Drop elements here', '將元素拖到呢度')});
    canvasHost.addEventListener('dragover', e => e.preventDefault());
    canvasHost.addEventListener('drop', e => { e.preventDefault(); dropOn(null, e.dataTransfer?.getData('text/plain') ?? ''); });
    mid.append(canvasHost);
    renderInspector(right);
    renderMenu(left);
    grid.append(left, mid, right);
    section.append(grid);
    renderTree(); renderCanvas();
    const lower = plain('div', 'sb-lower'); renderPanel(lower); section.append(lower);
  }

  function onKey(event) {
    if (state.view !== 'editor' || !(event.ctrlKey || event.metaKey)) return;
    const k = event.key.toLowerCase();
    if (k === 'z' && !event.shiftKey) { event.preventDefault(); undo(); }
    else if (k === 'y' || (k === 'z' && event.shiftKey)) { event.preventDefault(); redo(); }
    else if (k === 's') { event.preventDefault(); void act(tr('saving', '儲存中'), () => save()); }
    else if (k === 'd' && state.selected && selectedEl() && page().root.id !== state.selected) { event.preventDefault(); change(p => duplicateElement(p, page().id, state.selected)); }
  }
  section.addEventListener('keydown', onKey);

  // A view that fails to draw shows why, with a way back, instead of leaving the page blank.
  function render() {
    if (!alive) return;
    try { renderView(); }
    catch (error) {
      section.replaceChildren();
      const note = plain('p', 'sb-error', tr('The website builder could not show this view: ', '網站建置器顯示唔到呢個畫面：') + (error?.message || String(error)));
      note.setAttribute('role', 'alert');
      section.append(note, kit.button('Back to all websites', '返去所有網站', () => { state.view = 'projects'; state.id = null; state.project = null; render(); }, {icon: 'back'}));
      console.error('[website builder]', error);
    }
  }
  function renderView() {
    section.replaceChildren(); canvasHost = null; treeHost = null; toolbarState = null;
    section.setAttribute('aria-label', tr('Website builder', '網站建置器'));
    if (state.view === 'projects') renderProjects(); else renderEditor();
    const status = kit.status(); status.dataset.role = 'status'; status.textContent = state.message; if (state.tone) status.dataset.tone = state.tone;
    section.append(status);
  }

  if (typeof subscribe === 'function') { const off = subscribe(onEvent); if (typeof off === 'function') stopEvents = off; }
  kit.onLanguage(() => render());
  render();
  void act(tr('loading', '載入中'), loadProjects, {quiet: true});
  return {refresh: () => act('', loadProjects, {quiet: true}), get state() { return state; }, destroy() { alive = false; stopEvents?.(); kit.destroy(); section.remove(); }};
}
