import {emptyScene} from '../living-vault/scenes.js';

/**
 * Drawn scenes for the empty places of the tool pages. Decoration only: the page's own words stay where they are and
 * say what is going on, so nothing here changes what a screen reader announces. A scene is added once, before the
 * target, and only while the target is visible; the pages' own markup is never replaced.
 */
export const TOOL_SCENES = Object.freeze([
  // [selector inside the page, scene kind, tone]
  ['#view-virtual-disks .vd-library>.vd-empty', 'drives', ''],
  ['#view-ollama .ollama-cart>p', 'recycle', ''],
  ['#view-server-manager .server-list>p', 'drives', ''],
  ['#view-converter #converter-panel-0>pre', 'files', '', 'always'],
  // The history list: a drawn empty scene while it is empty, a drawn done scene once it holds results.
  ['#view-converter #converter-panel-3 section>div:first-of-type', 'history', '', 'empty'],
  ['#view-converter #converter-panel-3 section>div:first-of-type', 'calm', '', 'done'],
  ['#view-quicktype .feature-content>p:last-child', 'calm', 'error']
]);

/** Words for pieces the pages do not own, in the three language modes the app has. */
export function modeOf(doc) {
  const control = doc.documentElement?.dataset?.controlLanguage;
  if (control === 'en' || control === 'yue' || control === 'bilingual') return control;
  const title = doc.querySelector?.('.page-intro-title')?.textContent || '';
  if (title.includes(' · ')) return 'bilingual';
  return /^yue/i.test(doc.documentElement?.lang || '') ? 'yue' : 'en';
}
export function words(doc, en, yue) { const mode = modeOf(doc); return mode === 'yue' ? yue : mode === 'bilingual' ? en + ' · ' + yue : en; }

/**
 * Side cards. Each page that has one names its host element and where the list comes from: the converter lists the
 * categories its loaded catalogue really holds, so the card never claims a format the converter does not offer; the
 * pairing page lists what the extension really does. A card is added once, follows language changes and is removed
 * again when its list is empty.
 */
export const SIDE_CARDS = Object.freeze([
  {host: '#view-converter .converter-suite', title: ['What it can change', '可以轉換咩'],
    items: suite => [...suite.querySelectorAll('#converter-panel-1 section>h3')].map(node => [node.textContent.trim(), '']).filter(item => item[0])},
  {host: '#view-browser-pairing .feature-content', title: ['What pairing allows', '配對可以做咩'],
    items: () => [
      [['Download handoff', '下載交接'], ['Right-click a public HTTPS link and choose Download with Material File Encryptor.', '喺公開 HTTPS 連結按右鍵，揀用 Material File Encryptor 下載。']],
      [['File conversion requests', '檔案轉換要求'], ['You choose the file on the desktop.', '檔案由你喺桌面揀。']],
      [['Status', '狀態'], ['Version, desktop status, locks and feature coverage.', '版本、桌面狀態、鎖同功能涵蓋。']]
    ]}
]);

export function decorateSideCard(doc, spec) {
  const host = doc.querySelector?.(spec.host);
  if (!host) return;
  const entries = spec.items(host);
  let side = host.querySelector(':scope>.bt-side');
  if (!entries.length) { side?.remove(); return; }
  const pick = value => Array.isArray(value) ? words(doc, value[0], value[1]) : value;
  const key = words(doc, 'x', 'y') + entries.map(entry => JSON.stringify(entry)).join('|');
  if (!side) { side = doc.createElement('aside'); side.className = 'bt-side'; host.append(side); }
  if (side.dataset.key === key) return;
  side.dataset.key = key;
  const heading = doc.createElement('h3'); heading.textContent = pick(spec.title);
  const list = doc.createElement('ul');
  entries.forEach(([name, detail], index) => {
    const item = doc.createElement('li'); item.className = 'bt-side-item'; item.dataset.index = String(index + 1);
    const copy = doc.createElement('span'); copy.className = 'bt-side-copy';
    const label = doc.createElement('strong'); label.textContent = pick(name); copy.append(label);
    if (detail) { const note = doc.createElement('span'); note.textContent = pick(detail); copy.append(note); }
    item.append(copy); list.append(item);
  });
  side.replaceChildren(heading, list);
}
export function decorateConverterSide(doc) { decorateSideCard(doc, SIDE_CARDS[0]); }

/** A drawn computer, a dotted link and a browser window: the pairing page's picture. Decoration only. */
export function pairScene(doc) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 360 120'); svg.setAttribute('class', 'empty-scene bt-pair-art'); svg.setAttribute('aria-hidden', 'true');
  const shapes = [['line', 'M20 20h92v64H20z'], ['line', 'M46 98h40M66 84v14'], ['dots', 'M130 52h100'], ['line', 'M248 28h92v64h-92z'], ['line', 'M248 46h92'], ['dot', 'M258 37h.01'], ['dot', 'M270 37h.01'], ['line', 'M286 60v14a8 8 0 0 0 16 0V60']];
  for (const [role, d] of shapes) {
    const path = doc.createElementNS(NS, 'path');
    path.setAttribute('d', d); path.setAttribute('class', 'scene-' + role); if (role === 'line') path.setAttribute('pathLength', '1');
    svg.append(path);
  }
  return svg;
}
export function decoratePairScene(doc) {
  const host = doc.querySelector?.('#view-browser-pairing .feature-content');
  if (!host || host.querySelector(':scope>.bt-pair-scene')) return;
  const figure = doc.createElement('figure'); figure.className = 'bt-scene bt-pair-scene'; figure.setAttribute('aria-hidden', 'true');
  figure.append(pairScene(doc)); host.prepend(figure);
}

/**
 * Section tabs. A long page with several parts gets one pill track; the page's parts stay in the page, and the chosen tab
 * is a data attribute on the host that the stylesheet reads, so a page that redraws its markup keeps its tab and no control
 * is ever removed, only folded away until its tab is chosen.
 */
export const SECTION_TABS = Object.freeze([
  {host: '#view-virtual-disks .studio-suite', id: 'virtual-disks', label: ['Virtual disk sections', '虛擬磁碟分頁'], tabs: [['attached', ['Attached disks', '已連接磁碟']], ['file', ['A selected file', '所選檔案']], ['create', ['Create', '建立']], ['pack', ['Quick pack', '快速打包']], ['chains', ['Chains', '差異鏈']], ['sets', ['VHD Sets', 'VHD 集']], ['devdrive', ['Dev Drive', 'Dev Drive']], ['detach', ['Detach', '中斷連接']]]},
  {host: '#view-server-manager .feature-content', id: 'servers', label: ['Server sections', '伺服器分頁'], tabs: [['servers', ['Servers', '伺服器']], ['create', ['Create server', '建立伺服器']], ['world', ['World generator', '世界產生器']]]}
]);
const chosenTabs = new Map();

export function decorateSectionTabs(doc, spec) {
  const host = doc.querySelector?.(spec.host);
  if (!host) return;
  const current = chosenTabs.get(spec.id) || spec.tabs[0][0];
  host.dataset.btTab = current;
  let bar = host.querySelector(':scope>.bt-tabs');
  const key = words(doc, 'x', 'y') + current;
  if (bar && bar.dataset.key === key) return;
  if (!bar) {
    // Material tabs: arrow keys move between tabs and Enter or Space chooses one, as everywhere else in the app.
    bar = doc.createElement('md-tabs'); bar.className = 'bt-tabs'; host.prepend(bar);
    bar.addEventListener('change', () => {
      const id = spec.tabs[bar.activeTabIndex]?.[0];
      if (!id) return;
      chosenTabs.set(spec.id, id); host.dataset.btTab = id; bar.dataset.key = words(doc, 'x', 'y') + id;
    });
  }
  bar.dataset.key = key; bar.setAttribute('aria-label', words(doc, spec.label[0], spec.label[1]));
  bar.replaceChildren(...spec.tabs.map(([id, label]) => {
    const tab = doc.createElement('md-primary-tab'); tab.className = 'bt-tab'; tab.dataset.tab = id;
    tab.textContent = words(doc, label[0], label[1]);
    if (id === current) { tab.setAttribute('active', ''); tab.active = true; }
    return tab;
  }));
}

/**
 * Page groups. Some tools are drawn on one board with a tab per tool: each tool keeps its own page, address and catalogue
 * entry, and every page of a group carries the same tab track, so choosing a tab opens that tool's page. Old destinations
 * therefore keep working unchanged: opening one shows the group with its own tab chosen.
 */
export const GROUP_TABS = Object.freeze([
  {id: 'text', label: ['Text tools', '文字工具'], pages: [['quicktype', ['Type generator', '型別產生器']], ['base64-tools', ['Base64 toolkit', 'Base64 工具']]]},
  {id: 'media', label: ['Media tools', '媒體工具'], pages: [['drawing', ['Sketch board', '繪圖板']], ['screen-recording', ['Screen recording', '螢幕錄影']]]},
  {id: 'care', label: ['Care for this PC', '照顧呢部電腦'], pages: [['workflow', ['Documents and downloads', '文件與下載']], ['live-charts', ['Live charts', '即時圖表']], ['status', ['Status', '狀態']], ['dimsum', ['Dim sum', '點心']]]}
]);
export function openView(doc, id) { doc.defaultView?.dispatchEvent?.(new (doc.defaultView.CustomEvent || CustomEvent)('mfe:open-view', {detail: {id}})); }

export function decorateGroupTabs(doc, group) {
  for (const [page] of group.pages) {
    const view = doc.getElementById?.('view-' + page);
    if (!view) continue;
    let bar = view.querySelector(':scope>.bt-group-tabs');
    const key = words(doc, 'x', 'y');
    if (bar && bar.dataset.key === key) continue;
    if (!bar) {
      bar = doc.createElement('md-tabs'); bar.className = 'bt-group-tabs'; bar.dataset.group = group.id; view.prepend(bar);
      // Choosing another tab opens that tool's own page; the page it lands on draws the same track with its tab chosen.
      bar.addEventListener('change', () => { const id = group.pages[bar.activeTabIndex]?.[0]; if (id && id !== page) openView(doc, id); });
    }
    bar.dataset.key = key; bar.setAttribute('aria-label', words(doc, group.label[0], group.label[1]));
    bar.replaceChildren(...group.pages.map(([id, label]) => {
      const tab = doc.createElement('md-primary-tab'); tab.className = 'bt-group-tab'; tab.dataset.page = id;
      tab.textContent = words(doc, label[0], label[1]);
      if (id === page) { tab.setAttribute('active', ''); tab.active = true; tab.setAttribute('aria-current', 'page'); }
      return tab;
    }));
  }
}

/** Material tab tracks wrap onto a second line instead of running past the edge, so no tab is ever cut off. */
const TRACK_VIEWS = '#view-converter,#view-quicktype,#view-base64-tools,#view-drawing,#view-screen-recording,#view-ollama,#view-virtual-disks,#view-server-manager,#view-browser-pairing';
export function wrapTabTracks(doc) {
  for (const tabs of doc.querySelectorAll?.(TRACK_VIEWS.split(',').map(view => view + ' md-tabs').join(',') + ',md-tabs.bt-group-tabs') || []) {
    const track = tabs.shadowRoot?.querySelector('.tabs');
    if (track && track.style.flexWrap !== 'wrap') { track.style.flexWrap = 'wrap'; tabs.dataset.btWrapped = 'true'; }
  }
}

/** Whether the scene for a state is the one to show: empty means no entries (a lone message line does not count), done means entries exist. */
export function sceneActive(state, target) {
  const entries = [...(target.children || [])].some(node => node.tagName !== 'P' && !node.classList?.contains('bt-scene'));
  if (state === 'empty') return !entries;
  if (state === 'done') return entries;
  if (state === 'always') return !target.textContent.trim();
  return true;
}

export function decorateToolPages({doc = globalThis.document, scenes = TOOL_SCENES} = {}) {
  if (!doc?.body) return {destroy() {}};
  const apply = () => {
    for (const spec of SIDE_CARDS) decorateSideCard(doc, spec);
    decoratePairScene(doc);
    for (const spec of SECTION_TABS) decorateSectionTabs(doc, spec);
    for (const group of GROUP_TABS) decorateGroupTabs(doc, group);
    wrapTabTracks(doc);
    for (const [selector, kind, tone, state] of scenes) {
      for (const target of doc.querySelectorAll(selector)) {
        if (target.hidden || target.classList?.contains('bt-scene')) continue;
        // One scene per kind and state before a target; a second pass never adds another.
        let before = target.previousElementSibling, seen = false;
        while (before?.classList?.contains('bt-scene')) { if (before.dataset.state === (state || '') && before.dataset.kind === kind) seen = true; before = before.previousElementSibling; }
        if (seen) continue;
        // Unless the entry says otherwise, a scene is only worth drawing when the target says something.
        if (!state && !target.textContent.trim()) continue;
        // An error scene is only for the failure line the page itself marked.
        if (tone === 'error' && !/error|failed|cannot|unavailable/i.test(target.textContent)) continue;
        const wrap = doc.createElement('figure');
        wrap.className = 'bt-scene'; wrap.setAttribute('aria-hidden', 'true');
        if (tone) wrap.dataset.tone = tone;
        wrap.dataset.kind = kind; wrap.dataset.state = state || '';
        wrap.append(emptyScene(doc, kind));
        target.before(wrap);
      }
      for (const target of doc.querySelectorAll(selector)) {
        if (!state || target.classList?.contains('bt-scene')) continue;
        let node = target.previousElementSibling;
        while (node?.classList?.contains('bt-scene')) { if (node.dataset.kind === kind && node.dataset.state === state) node.dataset.active = String(sceneActive(state, target)); node = node.previousElementSibling; }
      }
    }
  };
  let queued = false;
  const observer = new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; observer.disconnect(); apply(); observer.observe(doc.body, {childList: true, subtree: true}); }); });
  apply();
  observer.observe(doc.body, {childList: true, subtree: true});
  return {destroy() { observer.disconnect(); for (const node of doc.querySelectorAll('.bt-scene')) node.remove(); }};
}
