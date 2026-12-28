import {createMaterialDockview, MATERIAL_TAB_GROUP_COLORS, revealActiveTabs} from '../../vendor/dockview/dockview-core.mjs';
import {tabOverhang, SETTLE_DELAYS} from './tab-overhang.js';
import {element, localized, text} from '../../../shared/surface/registry.js';
import {createDockStore, DETAILS_PANEL, VIEW_COMPONENT, FIRST_GROUP, FIRST_TABS, dropCell, layoutPanels, readLayout, wantedPanels} from './dock-layouts.js';
import {createDockDialogs} from './dock-dialogs.js';
import {planStripOffers, closedPages, createOfferStore} from './tab-offers.js';
import {dockIcon} from './dock-icons.js';
import {elementContextActions} from '../../../shared/surface/menu-targets.js';
import {symbol} from '../../material-symbols.js';

/**
 * The docked workspace. The tab model keeps deciding which pages are tabs, pinned, locked, grouped and active; the
 * dock decides where they stand. Pages are never moved in the document: each panel holds an empty place, and the one
 * existing page element is laid over that place with CSS anchor positioning. Drafts, scroll positions and listeners
 * therefore survive every move, and a page can be in only one place.
 */
const COMPACT_BELOW = 600;
const SAVE_DELAY = 300;
const UNDO_LIMIT = 10;
const GROUP_COLOR = 'tertiary';
const FIRST_GROUP_ID = 'group-keep-safe';
/** Tab colours a person can give one tab; stored per tab on this computer and drawn on the tab. */
export const TAB_COLOURS = Object.freeze([
  {id: 'default', en: 'Default', yue: '預設', swatch: 'var(--board-secc,var(--md-sys-color-secondary-container))'},
  {id: 'green', en: 'Green', yue: '綠色', swatch: '#4f7a52'},
  {id: 'blue', en: 'Blue', yue: '藍色', swatch: '#3a5ba0'},
  {id: 'amber', en: 'Amber', yue: '琥珀色', swatch: '#9a6a1d'},
  {id: 'plum', en: 'Plum', yue: '梅子色', swatch: '#6b5778'}
]);
/** The edges a group's tab strip can sit on (dockview header positions). */
export const DOCK_EDGES = Object.freeze([
  {id: 'left', en: 'Left', yue: '左'}, {id: 'top', en: 'Top', yue: '上'}, {id: 'right', en: 'Right', yue: '右'}, {id: 'bottom', en: 'Bottom', yue: '下'}
]);
export const DOCK_COMMANDS = Object.freeze([
  ['close', 'Close tab', '關閉分頁', 'Alt+Shift+W', 'KeyW'],
  ['close-others', 'Close other tabs in this group', '關閉呢組嘅其他分頁', 'Alt+Shift+O', 'KeyO'],
  ['pin', 'Pin or unpin tab', '固定或取消固定分頁', 'Alt+Shift+P', 'KeyP'],
  ['lock', 'Lock or unlock tab', '鎖定或解鎖分頁', 'Alt+Shift+L', 'KeyL'],
  ['next-group', 'Move to next group', '移去下一組', 'Alt+Shift+Right', 'ArrowRight'],
  ['previous-group', 'Move to previous group', '移去上一組', 'Alt+Shift+Left', 'ArrowLeft'],
  ['split-right', 'Split right', '向右分割', 'Alt+Shift+N', 'KeyN'],
  ['split-down', 'Split down', '向下分割', 'Alt+Shift+J', 'KeyJ'],
  ['pick', 'Pick up and place tab', '拎起分頁再放低', 'Alt+Shift+K', 'KeyK'],
  ['float', 'Float or dock group', '浮動或停靠呢組', 'Alt+Shift+F', 'KeyF'],
  ['maximise', 'Maximise or restore group', '放大或還原呢組', 'Alt+Shift+M', 'KeyM'],
  ['next-tab', 'Next tab in this group', '呢組嘅下一個分頁', 'Alt+Shift+Page Down', 'PageDown'],
  ['previous-tab', 'Previous tab in this group', '呢組嘅上一個分頁', 'Alt+Shift+Page Up', 'PageUp'],
  ['focus-next-group', 'Go to next group', '去下一組', 'Alt+Shift+Down', 'ArrowDown'],
  ['focus-previous-group', 'Go to previous group', '去上一組', 'Alt+Shift+Up', 'ArrowUp'],
  ['wider', 'Make group wider', '將呢組加闊', 'Alt+Shift+]', 'BracketRight'],
  ['narrower', 'Make group narrower', '將呢組收窄', 'Alt+Shift+[', 'BracketLeft'],
  ['taller', 'Make group taller', '將呢組加高', "Alt+Shift+'", 'Quote'],
  ['shorter', 'Make group shorter', '將呢組收矮', 'Alt+Shift+;', 'Semicolon'],
  ['search-tabs', 'Search open tabs', '搜尋已開分頁', 'Alt+Shift+A', 'KeyA'],
  ['layouts', 'Layouts', '版面', 'Alt+Shift+Y', 'KeyY'],
  ['details', 'Show or hide Details', '顯示或隱藏詳細資料', 'Alt+Shift+D', 'KeyD'],
  ['undo', 'Undo layout change', '還原上次版面改動', 'Alt+Shift+Z', 'KeyZ'],
  ['reset', 'Reset layout', '重設版面', '', ''],
  ['open-every', 'Open every tab', '開啟所有分頁', '', '']
]);
// Surface elements define their own style() method, so read the element's inline style through HTMLElement.
const STYLE = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'style').get;
const inline = item => STYLE.call(item);
const anchorName = id => '--dock-' + String(id).replace(/[^A-Za-z0-9_-]/g, '-');
const node = (tag, className, props = {}) => { const item = document.createElement(tag); item.className = className; for (const [key, value] of Object.entries(props)) item.setAttribute(key, value); return item; };

/**
 * Mounts the dock into the workspace host. Throws when the dock cannot be created; the caller then keeps the plain
 * workspace.
 *   viewFor(id)   the existing element of a page, or null while its feature has not mounted yet
 *   activate(id)  opens a page through the shell, as every other route does
 *   details       false for a surface without a drive Details pane (the documentation website workspace)
 *   firstGroup    false for a surface without the desktop's Keep safe group of storage pages
 *   areaOf(id)    the Area of a page; when given, a tab strip shows only the pages of the Area that is open in it
 *   fallback      the page that opens when the last tab closes
 */
export function mountDockWorkspace({host, model, shell, getLanguage, labelFor, viewFor, storage, activate, openMenu, person, details = true, firstGroup = true, areaOf = null, fallback = 'drive', createDock = createMaterialDockview, log = console}) {
  const doc = host.ownerDocument, win = doc.defaultView, root = doc.documentElement;
  if (!win.CSS?.supports?.('position-anchor: --a')) throw new Error('This browser cannot place pages over dock panels.');
  const t = (en, yue) => localized(text(en, yue), getLanguage());
  const store = createDockStore({storage, person});
  const offers = createOfferStore({storage, person});
  let offeredRecord = offers.read();
  const disposers = [];
  const listen = (target, type, handler, options) => { target.addEventListener(type, handler, options); disposers.push(() => target.removeEventListener(type, handler, options)); };

  const dockRoot = node('div', 'dock-root', {id: 'workspace-dock'});
  const zones = node('div', 'dock-zones', {'aria-hidden': 'true'}); zones.hidden = true;
  const detailsHost = node('div', 'dock-details'); detailsHost.hidden = true;
  const detailsNote = node('p', 'dock-details-note');
  detailsHost.append(detailsNote);
  const snack = node('div', 'dock-snack', {role: 'status', 'aria-live': 'polite'}); snack.hidden = true;
  const tools = node('div', 'dock-tools');
  const firstView = [...host.children].find(child => child.classList.contains('view'));
  host.insertBefore(dockRoot, firstView ?? null);
  host.append(detailsHost, zones, snack);

  const tabs = new Set(), actions = new Set();
  let md = null, api = null, syncing = 0, passive = false, compact = false, wide = null, saveTimer = 0, snackTimer = 0;
  let mainGroupId = '', sharedOwner = 'drive', pick = null, dragging = false, detailsClosed = false, seeded = false, undoStack = [], visibleIds = new Set(), started = false, disposed = false;
  const quietly = run => { syncing += 1; try { return run(); } finally { syncing -= 1; } };
  const isNarrow = () => root.hasAttribute('data-max839');
  const inspector = () => doc.getElementById('inspector');
  let inspectorHome = null, listPane = null, listHome = null;

  /* ---------- messages ---------- */
  function say(message, {sticky = false, action} = {}) {
    win.clearTimeout(snackTimer);
    snack.replaceChildren();
    const line = node('span', 'dock-snack-text'); line.textContent = message; snack.append(line);
    if (action) {
      const button = element('md-text-button', {class: 'dock-snack-action', onclick: action.run});
      button.append(dockIcon('undo')); button.append(doc.createTextNode(action.label)); snack.append(button);
    }
    snack.hidden = false;
    if (!sticky) snackTimer = win.setTimeout(() => { snack.hidden = true; }, action ? 8000 : 5000);
  }
  const hush = () => { win.clearTimeout(snackTimer); snack.hidden = true; };

  /* ---------- renderers the dock asks for ---------- */
  const nameOf = id => id === DETAILS_PANEL ? t('Details', '詳細資料') : labelFor(id);
  /** A page name in one language, for sentences that are themselves written in both. */
  const nameIn = (id, language) => id === DETAILS_PANEL ? (language === 'yue' ? '詳細資料' : 'Details') : labelFor(id, language);
  function contentRenderer(id) {
    const place = node('div', 'dock-place');
    place.style.anchorName = anchorName(id);
    const note = node('p', 'dock-place-note'), open = element('md-filled-tonal-button', {class: 'dock-place-open', onclick: () => id === DETAILS_PANEL ? openDetailsSheet() : activate(id)});
    place.append(note, open);
    return {element: place, init() { paintPlace(id, place); }, dispose() {}};
  }
  function paintPlace(id, place) {
    const note = place.querySelector('.dock-place-note'), open = place.querySelector('.dock-place-open');
    const label = nameOf(id);
    note.textContent = id === DETAILS_PANEL
      ? t('In a narrow window Details opens as a sheet.', '窄視窗入面，詳細資料會以底部面板打開。')
      : viewFor(id) ? t(`${nameIn(id, 'en')} and another tab show the same list. It is open in the other tab now.`, `「${nameIn(id, 'yue')}」同另一個分頁共用一份清單，而家喺另一個分頁開住。`)
        : t(`${nameIn(id, 'en')} is still loading.`, `「${nameIn(id, 'yue')}」仲載入緊。`);
    open.textContent = id === DETAILS_PANEL ? t('Open Details', '開啟詳細資料') : t('Show it here', '喺呢度顯示');
    open.prepend(dockIcon('open')); open.firstChild.setAttribute('slot', 'icon');
    open.hidden = id !== DETAILS_PANEL && !viewFor(id);
  }
  function tabRenderer() {
    const item = node('div', 'dock-tab'), bar = node('span', 'dock-tab-bar', {'aria-hidden': 'true'}), badge = node('span', 'dock-tab-badge', {'aria-hidden': 'true'}), title = node('span', 'dock-tab-title');
    const close = element('md-text-button', {class: 'dock-tab-close'}); close.tabIndex = -1;
    const closeIcon = dockIcon('close'); closeIcon.setAttribute('slot', 'icon');
    const closeText = node('span', 'dock-tab-close-text'); close.append(closeIcon, closeText);
    item.append(bar, badge, title, close);
    const entry = {id: '', element: item, overflow: false, render() {
      const state = model.getState(), tab = state.tabs.find(row => row.id === entry.id), group = state.groups.find(row => row.id === tab?.group);
      const pinned = tab?.pinned === true, locked = state.lockedTabIds.includes(entry.id), selected = shell.selected?.has(entry.id) === true;
      const label = nameOf(entry.id), passing = entry.id !== DETAILS_PANEL && !state.stripTabIds.includes(entry.id);
      title.textContent = label;
      // A selected tab leads with the filled check symbol instead of a text mark.
      if (selected) title.prepend(symbol('check', {filled: true, className: 'dock-tab-check', doc: item.ownerDocument}));
      item.dataset.tabId = entry.id; item.title = label;
      const colour = entry.id === DETAILS_PANEL ? 'default' : tabColour(entry.id);
      if (colour === 'default') delete item.dataset.tabColour; else item.dataset.tabColour = colour;
      item.closest('.dv-tab')?.toggleAttribute('data-tab-colour', colour !== 'default');
      item.toggleAttribute('data-pinned', pinned); item.toggleAttribute('data-locked', locked); item.toggleAttribute('data-selected', selected); item.toggleAttribute('data-passing', passing);
      if (group) bar.dataset.color = group.color || GROUP_COLOR; else delete bar.dataset.color;
      bar.hidden = !group;
      badge.replaceChildren(); badge.hidden = !(pinned || locked);
      if (pinned || locked) badge.append(dockIcon(locked ? 'lock' : 'pin'));
      close.hidden = entry.overflow || pinned || locked;
      closeText.textContent = t('Close', '關閉');
      close.setAttribute('aria-label', t(`Close ${nameIn(entry.id, 'en')}`, `關閉${nameIn(entry.id, 'yue')}`));
      const wrapper = item.closest('.dv-tab');
      wrapper?.setAttribute('aria-label', [label, pinned && t('pinned', '已固定'), locked && t('locked', '已鎖定'), selected && t('selected', '已選取'), group?.label].filter(Boolean).join(', '));
      wrapper?.setAttribute('data-dock-tab', entry.id);
    }};
    close.addEventListener('pointerdown', event => event.stopPropagation());
    close.addEventListener('mousedown', event => event.stopPropagation());
    close.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); closePanel(entry.id); });
    item.addEventListener('contextmenu', event => { event.preventDefault(); event.stopPropagation(); openTabMenu(entry.id, item, event); });
    item.addEventListener('auxclick', event => { if (event.button === 1) { event.preventDefault(); closePanel(entry.id); } });
    return {element: item, init(params) { entry.id = params.api.id; entry.overflow = params.tabLocation === 'headerOverflow'; tabs.add(entry); entry.render(); }, dispose() { tabs.delete(entry); }};
  }
  const iconButton = (name, className, run) => { const button = element('md-icon-button', {class: `dock-action ${className}`, onclick: run}); button.append(dockIcon(name)); return button; };
  const nameButton = (button, label, icon) => { if (button.getAttribute('aria-label') !== label) { button.setAttribute('aria-label', label); button.title = label; } if (icon && button.dataset.icon !== icon) { button.dataset.icon = icon; button.replaceChildren(dockIcon(icon)); } };
  function headerRenderer(side) {
    return group => {
      const bar = node('div', `dock-header dock-header-${side}`);
      const entry = {group, render() {}};
      if (side === 'prefix') {
        const button = element('md-text-button', {class: 'dock-switch', 'aria-haspopup': 'dialog', onclick: () => dialogs.openSwitcher(button)});
        const label = node('span', 'dock-switch-label'), place = node('span', 'dock-switch-place'), chevron = dockIcon('down'); chevron.setAttribute('slot', 'icon'); button.toggleAttribute('trailing-icon', true); button.append(label, place, chevron); bar.append(button);
        entry.render = () => {
          const ids = panelIds(), id = group.activePanel?.id ?? model.getState().activeTabId, at = ids.indexOf(id) + 1;
          label.textContent = nameOf(id); place.textContent = t(`${at} of ${ids.length}`, `${ids.length} 個之中第 ${at} 個`);
          button.setAttribute('aria-label', t(`Open tabs: ${nameIn(id, 'en')}, ${at} of ${ids.length}`, `已開分頁：${nameIn(id, 'yue')}，${ids.length} 個之中第 ${at} 個`));
        };
      } else if (side === 'left') {
        const button = iconButton('add', 'dock-new', () => shell.openNewTab()); button.setAttribute('aria-haspopup', 'dialog'); button.setAttribute('aria-keyshortcuts', 'Control+T'); bar.append(button);
        entry.render = () => { nameButton(button, t('New tab (Ctrl+T)', '新分頁 (Ctrl+T)')); button.hidden = compact || (group.element?.clientWidth ?? 999) < 300; };
      } else {
        const float = iconButton('float', 'dock-float', () => run('float', group.activePanel)), max = iconButton('maximise', 'dock-maximise', () => run('maximise', group.activePanel)), more = iconButton('more', 'dock-more', event => openGroupMenu(group, more, event));
        more.setAttribute('aria-haspopup', 'menu'); bar.append(float, max, more);
        entry.render = () => {
          const floating = isFloating(group), big = group.api.isMaximized();
          nameButton(float, floating ? t('Dock this group', '停靠呢組') : t('Float this group', '浮動呢組'), floating ? 'dock' : 'float');
          nameButton(max, big ? t('Restore size', '還原大小') : t('Maximise group', '放大呢組'), big ? 'restore' : 'maximise');
          nameButton(more, t('Group and tab actions', '分組同分頁操作'));
          // A narrow group keeps its room for tabs; float and maximise stay in its menu and on the keyboard.
          const tight = (group.element?.clientWidth ?? 999) < 420 && !floating;
          float.hidden = compact || tight || (!floating && gridGroups().length < 2); max.hidden = compact || floating || (tight && !big) || (gridGroups().length < 2 && !big);
        };
      }
      return {element: bar, init() { actions.add(entry); entry.render(); }, dispose() { actions.delete(entry); }};
    };
  }
  function chipRenderer(tabGroup) {
    const chip = node('div', 'dock-chip', {tabindex: '0', role: 'button'}), label = node('span', 'dock-chip-label'), count = node('span', 'dock-chip-count');
    chip.append(label, count, dockIcon('right'));
    const modelId = () => tabGroup.componentParams?.modelId;
    const paint = () => {
      const group = model.getState().groups.find(row => row.id === modelId());
      label.textContent = group?.label ?? tabGroup.label; count.textContent = String(tabGroup.panelIds.length);
      chip.dataset.modelId = modelId() ?? ''; chip.dataset.color = group?.color || GROUP_COLOR; chip.setAttribute('aria-expanded', String(!tabGroup.collapsed));
      chip.setAttribute('aria-label', t(`Tab group ${label.textContent}, ${tabGroup.panelIds.length} tabs`, `分頁群組「${label.textContent}」，${tabGroup.panelIds.length} 個分頁`));
    };
    const toggle = () => { const id = modelId(), group = model.getState().groups.find(row => row.id === id); if (group && model.collapseGroup(id, !tabGroup.collapsed)) sync(); };
    chip.addEventListener('click', toggle);
    chip.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(); } else if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) { event.preventDefault(); openChipMenu(modelId(), chip, event); } });
    chip.addEventListener('contextmenu', event => { event.preventDefault(); event.stopPropagation(); openChipMenu(modelId(), chip, event); });
    const stops = [];
    return {element: chip, init() { paint(); stops.push(tabGroup.onDidChange(paint), tabGroup.onDidPanelChange(paint), tabGroup.onDidCollapseChange(paint)); }, update: paint, dispose() { for (const stop of stops) stop.dispose(); }};
  }
  function watermark() {
    const mark = node('div', 'dock-empty'), line = node('p', 'dock-empty-text'), button = element('md-filled-tonal-button', {onclick: () => shell.openNewTab()});
    mark.append(dockIcon('pages'), line, button);
    return {element: mark, init() { line.textContent = t('No page is open here.', '呢度冇開住任何頁面。'); button.textContent = t('New tab', '新分頁'); button.prepend(dockIcon('add')); button.firstChild.setAttribute('slot', 'icon'); }, dispose() {}};
  }

  /* ---------- groups and panels ---------- */
  const isFloating = group => group?.api.location.type === 'floating';
  const gridGroups = () => api.groups.filter(group => group.api.location.type === 'grid');
  const onlyDetails = group => group.panels.length === 1 && group.panels[0].id === DETAILS_PANEL;
  const pageGroups = () => api.groups.filter(group => !onlyDetails(group));
  const panelIds = () => api.panels.map(panel => panel.id).filter(id => id !== DETAILS_PANEL);
  const isLocked = id => model.getState().lockedTabIds.includes(id);
  function targetGroup() {
    const groups = pageGroups();
    return groups.find(group => group.id === mainGroupId) ?? groups.find(group => group.api.location.type === 'grid') ?? groups[0] ?? null;
  }
  function addPanel(id, title) {
    const group = targetGroup();
    const position = group ? {referenceGroup: group} : api.getPanel(DETAILS_PANEL) ? {referencePanel: DETAILS_PANEL, direction: 'left'} : undefined;
    return api.addPanel({id, component: VIEW_COMPONENT, title, inactive: Boolean(group), ...(position ? {position} : {})});
  }
  const detailsWidth = () => root.hasAttribute('data-max1100') ? 272 : 334;
  function addDetails() {
    if (!details || compact || detailsClosed || api.getPanel(DETAILS_PANEL)) return;
    api.addPanel({id: DETAILS_PANEL, component: VIEW_COMPONENT, title: nameOf(DETAILS_PANEL), inactive: true, position: {direction: 'right'}, initialWidth: detailsWidth(), minimumWidth: areaOf ? 296 : 220});
  }

  /**
   * Every page starts as a tab. A fresh install opens every page in page order, with the protection pages together in
   * one named group; after an update only pages the strip has never offered join it, once; a closed tab stays closed.
   */
  function seed() {
    const state = model.getState(), freshStart = offeredRecord === null && !seeded && !state.stripTabIds.length;
    // With Areas on, the rail already groups the pages, so no ready-made tab group is added; a person can still make one.
    if (firstGroup && !areaOf && freshStart && !state.groups.some(group => group.id === FIRST_GROUP_ID)) model.createGroup({id: FIRST_GROUP_ID, label: t('Keep safe', '保持安全'), collapsed: true, color: GROUP_COLOR});
    const plan = planStripOffers({pageOrder: state.tabs.map(tab => tab.id), strip: state.stripTabIds, offered: offeredRecord, closed: [...state.closedTabIds, ...state.closedTabs.map(tab => tab.id)], migrating: offeredRecord === null && !freshStart});
    if (plan.add.length) {
      model.addToStrip(plan.add);
      const grouped = model.getState().groups.some(group => group.id === FIRST_GROUP_ID);
      if (grouped) for (const id of plan.add) if (FIRST_GROUP.includes(id)) model.groupTab(id, FIRST_GROUP_ID);
    }
    if (plan.changed) { offeredRecord = plan.offered; offers.write(plan.offered); }
    seeded = true;
  }
  /** Pages that are closed or not in the strip, in page order. Open every tab brings them back. */
  const missingPages = () => { const state = model.getState(); return closedPages({pageOrder: state.tabs.map(tab => tab.id), strip: state.stripTabIds, closed: state.closedTabIds}); };
  function openEveryTab() {
    const before = missingPages().length;
    if (typeof shell.openEveryTab === 'function') shell.openEveryTab();
    const state = model.getState();
    model.addToStrip(state.tabs.map(tab => tab.id).filter(id => id !== 'home' && !state.stripTabIds.includes(id)));
    sync();
    say(before ? t('Every tab is open', '所有分頁已經開咗') : t('Every tab was already open', '所有分頁本來已經開咗'));
  }

  function syncTabGroups(state) {
    for (const group of api.groups) {
      const wanted = new Map();
      for (const panel of group.panels) {
        const id = state.tabs.find(tab => tab.id === panel.id)?.group;
        if (id && state.groups.some(row => row.id === id)) (wanted.get(id) ?? wanted.set(id, []).get(id)).push(panel.id);
      }
      for (const existing of [...api.getTabGroups({groupId: group.id})]) {
        const members = wanted.get(existing.componentParams?.modelId);
        if (!members) { api.dissolveTabGroup({groupId: group.id, tabGroupId: existing.id}); continue; }
        for (const id of [...existing.panelIds]) if (!members.includes(id)) api.removePanelFromTabGroup({groupId: group.id, panelId: id});
      }
      for (const [modelId, members] of wanted) {
        const row = state.groups.find(item => item.id === modelId);
        const find = () => api.getTabGroups({groupId: group.id}).find(item => item.componentParams?.modelId === modelId);
        const tabGroup = find() ?? api.createTabGroup({groupId: group.id, label: row.label, color: row.color || GROUP_COLOR, componentParams: {modelId}});
        if (tabGroup.componentParams?.modelId !== modelId) tabGroup.setComponentParams({modelId});
        for (const id of members) if (!tabGroup.containsPanel(id)) api.addPanelToTabGroup({groupId: group.id, tabGroupId: tabGroup.id, panelId: id});
        if (tabGroup.label !== row.label) tabGroup.setLabel(row.label);
        if (tabGroup.color !== (row.color || GROUP_COLOR)) tabGroup.setColor(row.color || GROUP_COLOR);
        // The page that is open now is never hidden by its collapsed group.
        const folded = row.collapsed && !members.includes(state.activeTabId) && !members.includes(group.activePanel?.id) && members.length < group.panels.length;
        if (folded !== tabGroup.collapsed) { if (folded) tabGroup.collapse(); else tabGroup.expand(); }
      }
    }
  }

  /** Brings the dock in line with the tab model. The model is never changed here. */
  function sync() {
    if (!api || syncing || disposed) return;
    seed();
    const state = model.getState();
    quietly(() => {
      const {ids} = wantedPanels(state), want = new Set(ids);
      for (const id of ids) if (!api.getPanel(id)) addPanel(id, nameOf(id));
      for (const panel of [...api.panels]) if (panel.id !== DETAILS_PANEL && !want.has(panel.id)) api.removePanel(panel);
      for (const panel of api.panels) {
        const title = nameOf(panel.id); if (panel.title !== title) panel.api.setTitle(title);
        const tab = state.tabs.find(row => row.id === panel.id);
        md.pins.setPinned(panel.id, tab?.pinned === true); md.locks.setLocked(panel.id, state.lockedTabIds.includes(panel.id));
      }
      syncTabGroups(state);
      const active = api.getPanel(state.activeTabId);
      if (active && api.activePanel !== active) active.api.setActive();
      if (active) mainGroupId = active.group.id;
    });
    refresh();
  }
  /**
   * The active tab grows once its Close label is drawn, after dockview has already scrolled the strip, so it could be
   * left cut at the strip's edge (its close button half hidden). Two frames later, with the label in place, the
   * strip is nudged by the measured overhang on either side.
   */
  function settleActiveTabs() {
    const nudge = () => {
      if (disposed || !api) return;
      for (const group of api.groups) {
        const strip = group.element?.querySelector?.('.dv-tabs-container'), tab = strip?.querySelector?.('.dv-tab.dv-active-tab');
        if (!strip || !tab || !strip.clientWidth) continue;
        strip.scrollLeft += tabOverhang(tab.getBoundingClientRect(), strip.getBoundingClientRect());
      }
      fitTabStrips();
    };
    if (typeof win?.requestAnimationFrame === 'function') win.requestAnimationFrame(() => win.requestAnimationFrame(nudge)); else nudge();
    // Measured in the packaged app: dockview scrolls the strip back to its own position up to about 120 ms after an
    // activation, so the nudge is repeated once that has settled.
    for (const delay of SETTLE_DELAYS) win?.setTimeout?.(nudge, delay);
  }
  /**
   * A strip never shows a tab cut at its end: it narrows to the last tab that fits whole, so the new tab button follows
   * that tab and the tabs that do not fit are only in the overflow list, as the app window design draws the strip.
   */
  function fitTabStrips() {
    if (disposed || !api) return;
    for (const group of api.groups) {
      const strip = group.element?.querySelector?.('.dv-tabs-container');
      if (!strip) continue;
      strip.style.maxWidth = '';
      const box = strip.getBoundingClientRect();
      if (!box.width || strip.scrollWidth <= strip.clientWidth) continue;
      const gap = Number.parseFloat(win?.getComputedStyle?.(strip).columnGap) || 0;
      const cut = [...strip.querySelectorAll(':scope > .dv-tab')].map(tab => tab.getBoundingClientRect()).find(rect => rect.width > 0 && rect.left < box.right - 0.5 && rect.right > box.right + 0.5);
      if (cut && cut.left > box.left) strip.style.maxWidth = `${Math.max(0, Math.floor(cut.left - box.left - gap))}px`;
    }
  }
  let areaFrame = 0;
  function repaintAreas() { if (!areaOf || areaFrame || typeof win?.requestAnimationFrame !== 'function') return; areaFrame = win.requestAnimationFrame(() => { areaFrame = win.requestAnimationFrame(() => { areaFrame = 0; if (!disposed && api) paintAreas(); }); }); }
  function refresh() {
    place();
    for (const entry of tabs) entry.render();
    for (const entry of actions) entry.render();
    for (const panel of api.panels) { const spot = panel.view?.content?.element; if (spot) paintPlace(panel.id, spot); }
    paintAreas(); repaintAreas();
    dockRoot.setAttribute('aria-label', t('Workspace pages', '工作區頁面'));
    revealActiveTabs(api);
    settleActiveTabs();
    renderTools();
    dialogs.refresh();
  }

  /**
   * With Areas, a strip shows the tabs of one Area: the Area of the page open in that group. The other tabs stay open
   * and keep their place, order, pins and groups; they are only out of this strip, and Search tabs still lists them all.
   * `data-tab-scope="all"` on the root (Settings) shows every open tab again.
   */
  const scoped = () => Boolean(areaOf) && root.dataset.tabScope !== 'all';
  const inScope = panel => !scoped() || panel.id === DETAILS_PANEL || panel === panel.group.activePanel || areaOf(panel.id) === areaOf(panel.group.activePanel?.id);
  const scopedPanels = group => group.panels.filter(inScope);
  function paintAreas() {
    for (const entry of tabs) {
      const panel = api.getPanel(entry.id), wrapper = entry.element.closest('.dv-tab');
      if (panel && wrapper) wrapper.toggleAttribute('data-other-area', !inScope(panel));
    }
    for (const group of api.groups) {
      const shown = scopedPanels(group), strip = group.element;
      // The overflow list opens for tabs of this Area that do not fit; tabs of other Areas are in Search tabs.
      const more = strip?.querySelector('.dv-tabs-overflow-dropdown-default');
      if (more) { const room = strip.querySelector('.dv-tabs-container')?.getBoundingClientRect(), cut = scoped() && room ? shown.filter(panel => { const box = [...tabs].find(entry => entry.id === panel.id && !entry.overflow)?.element.closest('.dv-tab')?.getBoundingClientRect(); return box && (box.right > room.right + 1 || box.left < room.left - 1); }).length : 0;
        more.toggleAttribute('data-other-area', scoped() && cut === 0); if (scoped() && cut) { const count = more.querySelector('span'); if (count && count.textContent !== String(cut)) count.textContent = String(cut); } }
      strip?.toggleAttribute('data-single-tab', scoped() && shown.length === 1 && shown[0].id === 'home');
      for (const tabGroup of api.getTabGroups({groupId: group.id})) {
        const chip = [...(strip?.querySelectorAll('.dock-chip') ?? [])].find(item => item.dataset.modelId === tabGroup.componentParams?.modelId);
        (chip?.closest('.dv-tab-group-chip') ?? chip)?.toggleAttribute('data-other-area', !tabGroup.panelIds.some(id => shown.some(panel => panel.id === id)));
      }
    }
  }

  /* ---------- pages over their places ---------- */
  const shownPanel = panel => panel.group.activePanel === panel && panel.group.api.isVisible;
  function layerOf(group) {
    // A docked page makes no stacking context of its own, so its fixed sheets and menus still rise above the page header.
    if (!isFloating(group)) return '';
    const box = group.element.closest('.dv-resize-container');
    // A floating group stacks by its own z-index; its page goes just above it and below the next one.
    return String((Number(box && win.getComputedStyle(box).zIndex) || 999) + 1);
  }
  /** Shows each page over the panel that owns it, and hides the rest. Returns true so callers know the dock did it. */
  function place() {
    if (!api || disposed) return false;
    const owners = new Map();
    for (const panel of api.panels) {
      if (panel.id === DETAILS_PANEL || !shownPanel(panel)) continue;
      const view = viewFor(panel.id);
      if (!view) continue;
      const previous = owners.get(view);
      if (!previous || panel.id === model.getState().activeTabId || (panel.id === sharedOwner && previous.id !== model.getState().activeTabId)) owners.set(view, panel);
    }
    const now = new Set([...owners.values()].map(panel => panel.id));
    for (const view of host.querySelectorAll(':scope > .view, :scope > .home-view')) {
      const panel = owners.get(view);
      if (panel) {
        // A page that sits before the dock in the document paints under the dock panels, so it moves after the dock.
        if (dockRoot.compareDocumentPosition(view) & win.Node.DOCUMENT_POSITION_PRECEDING) dockRoot.after(view);
        const look = inline(view);
        if (look.positionAnchor !== anchorName(panel.id)) look.positionAnchor = anchorName(panel.id);
        look.zIndex = layerOf(panel.group);
        view.classList.add('dock-view');
        view.classList.toggle('dock-view-floating', isFloating(panel.group));
        if (panel.id === 'drive' || panel.id === 'offline') sharedOwner = panel.id;
      }
      if (view.hidden === Boolean(panel)) view.hidden = !panel;
    }
    for (const panel of api.panels) { const spot = panel.view?.content?.element; if (spot) spot.dataset.filled = String(now.has(panel.id) || (panel.id === DETAILS_PANEL && !isNarrow())); }
    const revealed = [...now].filter(id => !visibleIds.has(id) && id !== model.getState().activeTabId);
    visibleIds = now;
    placeDetails();
    if (revealed.length && started) queueMicrotask(() => { for (const id of revealed) if (!disposed) doc.dispatchEvent(new win.CustomEvent('mfe:dock-reveal', {detail: {id}})); });
    return true;
  }

  /* ---------- Details ---------- */
  function driveOpen() {
    const drive = doc.getElementById('view-drive'), content = doc.getElementById('drive-content');
    return Boolean(drive && !drive.hidden && content && !content.hidden);
  }
  function placeDetails() {
    const pane = inspector();
    if (!pane) return;
    const panel = api.getPanel(DETAILS_PANEL), docked = Boolean(panel) && !isNarrow() && !compact;
    if (docked && pane.parentElement !== detailsHost) { inspectorHome ??= {parent: pane.parentElement, next: pane.nextSibling}; detailsHost.append(pane); pane.removeAttribute('data-open'); }
    else if (!docked && pane.parentElement === detailsHost && inspectorHome) { if (inspectorHome.next?.parentNode === inspectorHome.parent) inspectorHome.parent.insertBefore(pane, inspectorHome.next); else inspectorHome.parent.append(pane); }
    if (!docked && root.dataset.dockDetails !== 'closed') root.dataset.dockDetails = 'closed';
    if (docked && root.dataset.dockDetails !== 'open') root.dataset.dockDetails = 'open';
    if (!panel) { detailsHost.hidden = true; placeListDetails(false); return; }
    const group = panel.group, open = driveOpen();
    // A locked drive has no file details, so its drive details (name, state, folders) take the Details panel instead.
    const locked = placeListDetails(docked && !open && driveShown());
    detailsHost.dataset.locked = String(locked);
    // Details belong to the open drive. Alone in a docked group they step aside with it, so nothing stands empty.
    if (onlyDetails(group) && group.api.location.type === 'grid' && !api.hasMaximizedGroup() && !dragging) {
      const wanted = docked && (open || locked);
      if (group.api.isVisible !== wanted) quietly(() => group.api.setVisible(wanted));
    }
    const shown = docked && shownPanel(panel);
    detailsHost.hidden = !shown;
    detailsHost.dataset.empty = String(!open);
    detailsNote.hidden = open || locked; detailsNote.textContent = t('Open a drive to see the details of its files.', '開啟磁碟先可以睇檔案嘅詳細資料。');
    detailsHost.style.positionAnchor = anchorName(DETAILS_PANEL);
    if (shown) { detailsHost.style.zIndex = layerOf(group); detailsHost.classList.toggle('dock-view-floating', isFloating(group)); }
  }
  function driveShown() { const drive = doc.getElementById('view-drive'); return Boolean(drive && !drive.hidden); }
  /** Moves the drive list's details into the Details panel while wanted, and back to the drive page otherwise. */
  function placeListDetails(wanted) {
    if (!listPane?.isConnected) listPane = doc.querySelector('#view-drive .drive-list-details') || (listPane?.parentElement === detailsHost ? listPane : null);
    if (!listPane) return false;
    if (wanted && listPane.parentElement !== detailsHost) { listHome = {parent: listPane.parentElement, next: listPane.nextSibling}; detailsHost.append(listPane); }
    else if (!wanted && listPane.parentElement === detailsHost && listHome) { if (listHome.next?.parentNode === listHome.parent) listHome.parent.insertBefore(listPane, listHome.next); else listHome.parent.append(listPane); }
    return wanted;
  }
  function openDetailsSheet() { if (driveOpen() || viewFor('drive')) { if (!driveOpen()) activate('drive'); const toggle = doc.getElementById('inspector-toggle'); if (!inspector()?.hasAttribute('data-open')) toggle?.click(); } }
  function toggleDetails() {
    if (isNarrow() || compact) { openDetailsSheet(); return; }
    if (api.getPanel(DETAILS_PANEL)) { closePanel(DETAILS_PANEL); return; }
    detailsClosed = false; quietly(addDetails); refresh(); scheduleSave();
    if (!driveOpen()) say(t('Details is back. It shows beside an open drive.', '詳細資料返嚟喇，開住磁碟嗰陣會喺側邊顯示。'));
  }

  /* ---------- actions ---------- */
  const stripAdd = id => { if (id !== DETAILS_PANEL) model.addToStrip([id]); };
  const lockSay = id => say(t(`${nameIn(id, 'en')} is locked. Unlock it first.`, `「${nameIn(id, 'yue')}」鎖定咗，要先解鎖。`));
  const narrowSay = () => say(t('One group in a narrow window. Its place in a wide window is kept.', '窄視窗只有一組，闊視窗嘅位置會保留。'));
  /** Closes a page the same way as every close route: pinned and locked tabs stay, and it can be opened again. */
  function closePanel(id) {
    if (id === DETAILS_PANEL) {
      const panel = api.getPanel(id); if (!panel) return false;
      detailsClosed = true; quietly(() => api.removePanel(panel)); refresh(); scheduleSave();
      say(t('Details closed', '已關閉詳細資料'), {action: {label: t('Undo', '復原'), run: () => { hush(); toggleDetails(); }}});
      return true;
    }
    const state = model.getState();
    if (state.lockedTabIds.includes(id)) { lockSay(id); return false; }
    if (state.tabs.find(tab => tab.id === id)?.pinned) { say(t(`${nameIn(id, 'en')} is pinned. Unpin it first.`, `「${nameIn(id, 'yue')}」固定咗，要先取消固定。`)); return false; }
    if (state.activeTabId === id) {
      const panel = api.getPanel(id), near = panel ? panel.group.panels.filter(item => item.id !== DETAILS_PANEL) : [], at = near.indexOf(panel);
      const next = near[at + 1]?.id ?? near[at - 1]?.id ?? panelIds().find(item => item !== id) ?? (id === fallback ? 'home' : fallback);
      if (next === id || activate(next) === false) return false;
    }
    if (!model.closeTab(id)) { model.removeFromStrip(id); }
    shell.render();
    say(t(`${nameIn(id, 'en')} closed`, `已關閉「${nameIn(id, 'yue')}」`), {action: {label: t('Reopen', '重新開啟'), run: () => { hush(); shell.restoreTab(); }}});
    return true;
  }
  function closeMany(ids) {
    const state = model.getState(), gone = ids.filter(id => id !== DETAILS_PANEL && !state.lockedTabIds.includes(id) && !state.tabs.find(tab => tab.id === id)?.pinned);
    if (!gone.length) { say(t('The other tabs are pinned or locked', '其他分頁都固定或者鎖定咗')); return; }
    model.closeTabs(gone); shell.render();
    say(t(`${gone.length} tabs closed. Pinned and locked tabs stay.`, `已關閉 ${gone.length} 個分頁，固定同鎖定嘅會留低。`));
  }
  function currentPanel() { const focused = doc.activeElement?.closest?.('[data-dock-tab]')?.dataset.dockTab; return (focused && api.getPanel(focused)) || api.activePanel || api.panels[0]; }
  /** Moves a panel through the dock and keeps it as a tab. */
  function move(panel, options, message, {half = false} = {}) {
    if (isLocked(panel.id)) { lockSay(panel.id); return false; }
    if (compact) { narrowSay(); return false; }
    remember();
    stripAdd(panel.id);
    // The group it leaves shows a tab that is in view, not one folded inside a collapsed group.
    const from = panel.group, state = model.getState(), folded = id => state.groups.find(group => group.id === state.tabs.find(tab => tab.id === id)?.group)?.collapsed;
    const stay = from.activePanel === panel ? from.panels.filter(item => item !== panel).sort((a, b) => Number(folded(a.id)) - Number(folded(b.id)))[0] : null;
    // A split shares the room of the group it came from evenly, not the whole row.
    const target = options.group, side = options.position === 'left' || options.position === 'right', key = side ? 'width' : 'height';
    const measure = group => { const box = group.element.getBoundingClientRect(); return (side ? box.width : box.height) / (group.element.currentCSSZoom || 1); };
    const before = half && target ? true : null;
    quietly(() => {
      if (api.hasMaximizedGroup()) api.exitMaximizedGroup();
      panel.api.moveTo(options);
      if (stay && stay.group === from) stay.api.setActive();
    });
    // A split shares the room of the group it came from evenly; every other group keeps its size. The new group
    // takes its size from the layout pass that follows the move, so this waits one frame.
    if (before && panel.group !== target) {
      const fresh = panel.group;
      win.requestAnimationFrame(() => {
        if (disposed) return;
        // Measured after the move: Details may have come back beside the drive in the meantime.
        const now = new Map(gridGroups().filter(group => group.api.isVisible).map(group => [group, measure(group)])), share = Math.round(((now.get(target) ?? 0) + (now.get(fresh) ?? 0)) / 2), wanted = group => group === target || group === fresh ? share : now.get(group);
        const edge = side ? 'left' : 'top', line = gridGroups().filter(group => group.api.isVisible).sort((a, b) => a.element.getBoundingClientRect()[edge] - b.element.getBoundingClientRect()[edge]);
        // Each size change is taken from the next group along, so set them in order and leave the last one alone.
        quietly(() => { for (let pass = 0; pass < 2; pass++) for (const group of line.slice(0, -1)) { const size = wanted(group); if (size && Math.abs(measure(group) - size) > 1) group.api.setSize({[key]: size}); } });
        afterLayout(); refresh();
      });
    }
    if (panel.id !== DETAILS_PANEL) { mainGroupId = panel.group.id; activate(panel.id); } else refresh();
    afterLayout(); sync();
    if (message) say(message);
    return true;
  }
  const stepOrder = () => [...api.groups].filter(group => group.api.isVisible).sort((a, b) => Number(isFloating(a)) - Number(isFloating(b)) || a.element.getBoundingClientRect().left - b.element.getBoundingClientRect().left || a.element.getBoundingClientRect().top - b.element.getBoundingClientRect().top);
  function stepGroup(panel, step) {
    const order = stepOrder();
    if (order.length < 2) return null;
    return order[(order.indexOf(panel.group) + step + order.length) % order.length];
  }
  function focusTab(id) { const wrapper = [...dockRoot.querySelectorAll('[data-dock-tab]')].find(item => item.dataset.dockTab === id); wrapper?.focus?.(); }
  function resizeGroup(group, dx, dy) {
    if (compact) { narrowSay(); return; }
    const box = group.element.getBoundingClientRect(), zoom = group.element.currentCSSZoom || 1;
    group.api.setSize({...(dx ? {width: Math.max(180, box.width / zoom + dx)} : {}), ...(dy ? {height: Math.max(140, box.height / zoom + dy)} : {})});
    refresh();
  }
  function run(id, panel = currentPanel()) {
    if (!panel && !['search-tabs', 'layouts', 'reset', 'undo', 'details', 'open-every'].includes(id)) return;
    const group = panel?.group, tabId = panel?.id;
    switch (id) {
      case 'close': closePanel(tabId); break;
      case 'close-others': closeMany(group.panels.map(item => item.id).filter(item => item !== tabId)); break;
      case 'pin': { const tab = model.getState().tabs.find(row => row.id === tabId); if (!tab) { say(t('Details cannot be pinned', '詳細資料唔可以固定')); break; } stripAdd(tabId); model.pinTab(tabId, !tab.pinned); shell.render(); say(tab.pinned ? t(`${nameIn(tabId, 'en')} unpinned`, `已取消固定「${nameIn(tabId, 'yue')}」`) : t(`${nameIn(tabId, 'en')} pinned`, `已固定「${nameIn(tabId, 'yue')}」`)); break; }
      case 'lock': { if (tabId === DETAILS_PANEL) { say(t('Details cannot be locked', '詳細資料唔可以鎖定')); break; } const locked = isLocked(tabId); stripAdd(tabId); model.lockTab(tabId, !locked); shell.render(); say(locked ? t(`${nameIn(tabId, 'en')} unlocked`, `已解鎖「${nameIn(tabId, 'yue')}」`) : t(`${nameIn(tabId, 'en')} locked`, `已鎖定「${nameIn(tabId, 'yue')}」`)); break; }
      case 'next-group': case 'previous-group': { if (compact) { narrowSay(); break; } const target = stepGroup(panel, id === 'next-group' ? 1 : -1); if (!target) say(t('There is only one group. Split right or down first.', '得一組咋，先向右或者向下分割。')); else move(panel, {group: target}, t(`${nameIn(tabId, 'en')} joined the other group`, `「${nameIn(tabId, 'yue')}」去咗另一組`)); break; }
      case 'split-right': case 'split-down': {
        if (compact) { narrowSay(); break; }
        if (group.panels.length < 2) { say(t('Split needs a group with two tabs or more', '要有兩個或以上分頁先分割到')); break; }
        const at = isFloating(group) ? gridGroups().find(item => !onlyDetails(item)) : group, side = id === 'split-right' ? 'right' : 'bottom';
        move(panel, {group: at, position: side}, side === 'right' ? t(`${nameIn(tabId, 'en')} has its own group on the right`, `「${nameIn(tabId, 'yue')}」喺右邊自成一組`) : t(`${nameIn(tabId, 'en')} has its own group below`, `「${nameIn(tabId, 'yue')}」喺下面自成一組`), {half: true});
        break;
      }
      case 'pick': startPick(panel); break;
      case 'float': floatGroup(group); break;
      case 'maximise':
        if (compact) { narrowSay(); break; }
        quietly(() => { if (group.api.isMaximized()) api.exitMaximizedGroup(); else if (group.api.location.type === 'grid') group.api.maximize(); });
        refresh(); say(group.api.isMaximized() ? t('Group maximised', '已放大呢組') : t('Size restored', '已還原大小')); break;
      case 'next-tab': case 'previous-tab': { const list = compact ? api.panels.filter(item => item.id !== DETAILS_PANEL && inScope(item)) : scopedPanels(group), next = list[(list.indexOf(panel) + (id === 'next-tab' ? 1 : -1) + list.length) % list.length]; next.api.setActive(); focusTab(next.id); break; }
      case 'focus-next-group': case 'focus-previous-group': { const target = stepGroup(panel, id === 'focus-next-group' ? 1 : -1); if (!target) say(t('There is only one group', '得一組咋')); else { target.activePanel?.api.setActive(); focusTab(target.activePanel?.id); } break; }
      case 'wider': resizeGroup(group, 40, 0); break;
      case 'narrower': resizeGroup(group, -40, 0); break;
      case 'taller': resizeGroup(group, 0, 40); break;
      case 'shorter': resizeGroup(group, 0, -40); break;
      case 'search-tabs': dialogs.openSwitcher(doc.activeElement); break;
      case 'layouts': dialogs.openLayouts(doc.activeElement); break;
      case 'details': toggleDetails(); break;
      case 'undo': undo(); break;
      case 'reset': resetLayout(); break;
      case 'open-every': openEveryTab(); break;
    }
  }
  function floatGroup(group) {
    if (compact) { narrowSay(); return; }
    if (!isFloating(group) && gridGroups().filter(item => item.api.isVisible).length < 2) { say(t('The last docked group cannot float', '最後一個停靠嘅組唔可以浮動')); return; }
    if (group.panels.some(item => isLocked(item.id))) { lockSay(group.panels.find(item => isLocked(item.id)).id); return; }
    remember();
    const floating = isFloating(group);
    quietly(() => {
      if (api.hasMaximizedGroup()) api.exitMaximizedGroup();
      if (floating) group.api.moveTo({position: 'right'});
      else { const width = Math.min(420, Math.max(280, dockRoot.clientWidth * .34)), height = Math.max(260, dockRoot.clientHeight * .72); api.addFloatingGroup(group, {width, height, position: {top: Math.round(dockRoot.clientHeight * .16), right: 28}}); }
    });
    for (const item of group.panels) stripAdd(item.id);
    afterLayout(); sync();
    say(floating ? t('Group docked on the right', '已停靠喺右邊') : t('Group floating', '呢組而家浮動'));
  }
  /** Moves or resizes a floating group from the keyboard. */
  function nudge(group, dx, dy, dw, dh) {
    const box = group.element.closest('.dv-resize-container');
    if (!box) return false;
    const zoom = box.currentCSSZoom || 1, rect = box.getBoundingClientRect(), base = dockRoot.getBoundingClientRect();
    const width = Math.max(240, rect.width / zoom + dw), height = Math.max(180, rect.height / zoom + dh);
    const left = Math.max(0, Math.min(dockRoot.clientWidth - width, (rect.left - base.left) / zoom + dx)), top = Math.max(0, Math.min(dockRoot.clientHeight - height, (rect.top - base.top) / zoom + dy));
    quietly(() => api.addFloatingGroup(group, {width, height, position: {top, left}}));
    afterLayout(); refresh();
    return true;
  }

  /* ---------- menus ---------- */
  const label = id => { const row = DOCK_COMMANDS.find(item => item[0] === id); return {label: text(row[1], row[2]), ...(row[3] ? {shortcut: row[3]} : {})}; };
  /** The menu a tab opens, in the order its design board lists the rows. Layout moves wait behind Arrange. */
  function menuItems(id) {
    const panel = api.getPanel(id), state = model.getState(), tab = state.tabs.find(row => row.id === id), details = id === DETAILS_PANEL;
    if (!panel) return [];
    const locked = isLocked(id), alone = api.groups.filter(group => group.api.isVisible).length < 2, single = panel.group.panels.length < 2;
    const why = (condition, en, yue) => condition ? {disabled: true, description: text(en, yue)} : {};
    const narrow = compact ? {disabled: true, description: text('One group in a narrow window', '窄視窗只有一組')} : null;
    const item = (command, extra = {}) => ({id: 'dock-' + command, ...label(command), run: () => run(command, panel), ...extra});
    const lockedWhy = why(locked, 'This tab is locked', '呢個分頁鎖定咗');
    const current = () => model.getState().tabs.find(row => row.id === id);
    const intoGroup = {id: 'group', label: text('Move into group', '移入群組'), icon: 'workspaces'};
    const arrange = {id: 'arrange', label: text('Arrange', '排列'), icon: 'layouts'};
    const groupTo = groupId => () => { stripAdd(id); model.groupTab(id, groupId); shell.render(); };
    return [
      ...(details ? [] : [
        {...item('pin'), section: 0, icon: 'pin', label: text('Pin tab', '固定分頁'), info: text('Pinned tabs move to the front and are left out when several tabs are closed together.', '固定咗嘅分頁會排喺最前，一次過關閉幾個分頁嗰陣唔會被關。'), control: {type: 'switch', get: () => current()?.pinned === true, set: value => { if ((current()?.pinned === true) !== Boolean(value)) run('pin', panel); }}},
        {...item('lock'), section: 0, icon: 'tab_lock', label: text('Lock tab', '鎖定分頁'), control: {type: 'switch', get: () => isLocked(id), set: value => { if (isLocked(id) !== Boolean(value)) run('lock', panel); }}},
        {id: 'dock-group-none', section: 0, fold: intoGroup, label: text('No group', '冇群組'), checked: !tab?.group, run: groupTo('')},
        ...state.groups.map(group => ({id: 'dock-into-' + group.id, section: 0, fold: intoGroup, label: text(group.label, group.label), checked: tab?.group === group.id, run: groupTo(group.id)})),
        {id: 'dock-groups', section: 0, fold: intoGroup, icon: 'add', label: text('New group…', '新群組…'), run: () => shell.manager.open()},
        {id: 'dock-colour', section: 0, icon: 'colour_fill', label: text('Tab colour', '分頁顏色'), control: {type: 'swatches', options: TAB_COLOURS.map(row => ({value: row.id, label: text(row.en, row.yue), color: row.swatch})), get: () => tabColour(id), set: value => setTabColour(id, value)}}
      ]),
      {id: 'dock-edge', section: 0, icon: 'dock_bottom', label: text('Tab dock edge', '分頁停靠邊'), info: text('Moves the tab strip of this group to another edge. The choice is saved with the layout.', '將呢組嘅分頁列移去另一邊，選擇會跟版面一齊儲存。'), ...(narrow ?? {}), control: {type: 'choice', wide: true, options: DOCK_EDGES.map(row => ({value: row.id, label: text(row.en, row.yue)})), get: () => headerEdge(panel.group), set: value => setHeaderEdge(panel.group, value)}},
      {...item('close', tab?.pinned ? why(true, 'This tab is pinned', '呢個分頁固定咗') : lockedWhy), section: 1, icon: 'close', label: text('Close', '關閉')},
      {...item('close-others', why(single, 'No other tab here', '呢度冇其他分頁')), section: 1, icon: 'tab_close', label: text('Close others', '關閉其他')},
      {id: 'dock-close-right', section: 1, icon: 'tab_close_right', label: text('Close to the right', '關閉右邊'), ...why(panel.group.panels.at(-1) === panel, 'No tab to the right', '右邊冇分頁'), run: () => closeMany(panel.group.panels.slice(panel.group.panels.indexOf(panel) + 1).map(row => row.id))},
      {id: 'dock-reopen', section: 1, icon: 'restore', label: text('Restore closed tab', '還原已關閉分頁'), shortcut: 'Control+Shift+t', disabled: !state.closedTabs.length, run: () => shell.restoreTab()},
      ...(missingPages().length ? [{id: 'dock-open-every', section: 1, icon: 'newtab', label: text('Open every tab', '開啟所有分頁'), description: text(`${missingPages().length} closed`, `${missingPages().length} 個已關閉`), run: () => openEveryTab()}] : []),
      ...(details ? [] : [
        {id: 'dock-select', fold: arrange, label: text('Select or deselect tab', '選取或取消選取分頁'), run: () => { if (shell.selected.has(id)) shell.selected.delete(id); else shell.selected.add(id); refresh(); }},
        {id: 'dock-left', fold: arrange, label: text('Move tab left', '將分頁向左移'), ...why(panel.group.panels[0] === panel, 'Already first', '已經係第一個'), run: () => shift(panel, -1)},
        {id: 'dock-right', fold: arrange, label: text('Move tab right', '將分頁向右移'), ...why(panel.group.panels.at(-1) === panel, 'Already last', '已經係最後一個'), run: () => shift(panel, 1)}
      ]),
      item('next-group', {fold: arrange, ...(narrow ?? (locked ? lockedWhy : why(alone, 'There is only one group', '得一組咋')))}),
      item('previous-group', {fold: arrange, ...(narrow ?? (locked ? lockedWhy : why(alone, 'There is only one group', '得一組咋')))}),
      item('split-right', {fold: arrange, ...(narrow ?? (locked ? lockedWhy : why(single, 'Needs two tabs', '要有兩個分頁')))}),
      item('split-down', {fold: arrange, ...(narrow ?? (locked ? lockedWhy : why(single, 'Needs two tabs', '要有兩個分頁')))}),
      item('pick', {fold: arrange, ...(narrow ?? lockedWhy)}),
      {...item('float', {fold: arrange, ...(narrow ?? {})}), label: isFloating(panel.group) ? text('Dock this group', '停靠呢組') : text('Float this group', '浮動呢組')},
      {...item('maximise', {fold: arrange, ...(narrow ?? why(isFloating(panel.group), 'A floating group cannot be maximised', '浮動嘅組唔可以放大'))}), label: panel.group.api.isMaximized() ? text('Restore size', '還原大小') : text('Maximise group', '放大呢組')}
    ];
  }
  /* ---------- tab colour and the tab strip edge ---------- */
  const COLOUR_KEY = 'mfe.tab-colours.v1';
  const readColours = () => { try { const value = JSON.parse(storage?.getItem?.(COLOUR_KEY) || 'null'); return value && value.version === 1 && value.tabs && typeof value.tabs === 'object' ? value.tabs : {}; } catch { return {}; } };
  let colours = readColours();
  function tabColour(id) { const value = colours[id]; return TAB_COLOURS.some(row => row.id === value) ? value : 'default'; }
  function setTabColour(id, value) {
    if (!TAB_COLOURS.some(row => row.id === value)) throw new Error('Unknown tab colour.');
    const next = {...colours}; if (value === 'default') delete next[id]; else next[id] = value;
    colours = next;
    try { storage?.setItem?.(COLOUR_KEY, JSON.stringify({version: 1, tabs: colours})); } catch (error) { log.warn?.('The tab colour was not saved.', error); }
    for (const entry of tabs) entry.render();
    say(t(`${nameIn(id, 'en')}: ${TAB_COLOURS.find(row => row.id === value).en}`, `${nameIn(id, 'yue')}：${TAB_COLOURS.find(row => row.id === value).yue}`));
  }
  function headerEdge(group) { try { const value = group?.api?.getHeaderPosition?.(); return DOCK_EDGES.some(row => row.id === value) ? value : 'top'; } catch { return 'top'; } }
  function setHeaderEdge(group, value) {
    if (!DOCK_EDGES.some(row => row.id === value)) throw new Error('Unknown tab strip edge.');
    if (!group?.api?.setHeaderPosition) throw new Error('This group cannot move its tab strip.');
    quietly(() => group.api.setHeaderPosition(value));
    scheduleSave(); refresh();
  }
  function shift(panel, step) {
    const at = panel.group.panels.indexOf(panel);
    quietly(() => panel.api.moveTo({group: panel.group, index: at + step, skipSetActive: true}));
    afterLayout(); sync();
  }
  function tabMenuHeader(id) {
    const state = model.getState(), tab = state.tabs.find(row => row.id === id);
    const status = isLocked(id) ? t('locked', '已鎖定') : tab?.pinned ? t('pinned', '已固定') : t('unlocked', '未鎖定');
    return {icon: id === DETAILS_PANEL ? 'info' : 'newtab', title: nameOf(id), subtitle: `${t('Tab', '分頁')} · ${status}`};
  }
  // The tab's own rows, then the Customize fold every element menu has (Edit appearance… and Lock this element…).
  const customizeItems = anchor => { try { return elementContextActions(anchor, {doc}).filter(item => item.group === 'customize'); } catch { return []; } };
  function openTabMenu(id, anchor, event) { openMenu({anchor, event, target: {id}, language: getLanguage(), width: 380, searchLabel: text('Search tab actions', '搜尋分頁操作'), header: tabMenuHeader(id), items: [...menuItems(id), ...customizeItems(anchor)]}); }
  function openGroupMenu(group, anchor, event) {
    const items = group.activePanel ? menuItems(group.activePanel.id) : [];
    openMenu({anchor, event, target: anchor, language: getLanguage(), items: [...items, {id: 'dock-search-tabs', ...label('search-tabs'), run: () => run('search-tabs')}, {id: 'dock-layouts', ...label('layouts'), run: () => run('layouts')}, {id: 'dock-details', ...label('details'), run: () => run('details')},
      ...shell.managementItems(model.getState()).filter(item => !/Restore closed tab|Saved workspace layouts/.test(item.label?.en ?? ''))]});
  }
  function openChipMenu(id, anchor, event) {
    const group = model.getState().groups.find(row => row.id === id);
    if (!group) return;
    openMenu({anchor, event, target: anchor, language: getLanguage(), items: [
      {id: 'chip-fold', label: group.collapsed ? text('Expand group', '展開群組') : text('Collapse group', '收合群組'), run: () => { model.collapseGroup(id, !group.collapsed); sync(); }},
      {id: 'chip-rename', label: text('Rename group', '重新命名群組'), run: () => shell.manager.open()},
      ...MATERIAL_TAB_GROUP_COLORS.map(color => ({id: 'chip-color-' + color.id, label: text(`Colour: ${color.label}`, `顏色：${({primary: '主色', secondary: '次色', tertiary: '第三色', error: '紅', green: '綠', blue: '藍', amber: '琥珀', teal: '青', outline: '灰'})[color.id] ?? color.label}`), disabled: (group.color || GROUP_COLOR) === color.id, run: () => { model.colorGroup(id, color.id); sync(); }})),
      {id: 'chip-remove', label: text('Remove group (keep tabs)', '移除群組（保留分頁）'), run: () => { model.removeGroup(id, {ungroup: true}); sync(); }}
    ]});
  }

  /* ---------- dragging, and picking up from the keyboard ---------- */
  const CELLS = [['top', 'Top', '上面', 'cellTop'], ['left', 'Left', '左邊', 'cellLeft'], ['center', 'Same group', '同一組', 'cellSame'], ['right', 'Right', '右邊', 'cellRight'], ['bottom', 'Bottom', '下面', 'cellBottom']];
  for (const [cell, , , icon] of CELLS) {
    const zone = node('div', 'dock-zone', {'data-cell': cell, role: 'button', tabindex: '-1'}), line = node('span', 'dock-zone-label');
    zone.append(dockIcon(icon), line); zones.append(zone);
    zone.addEventListener('click', () => { if (pick) { pick.cell = cell; dropPick(); } });
    zone.addEventListener('pointerenter', () => { if (pick) { pick.cell = cell; paintZones(); } });
  }
  function showZones(group, cell) {
    const spot = group?.activePanel?.view?.content?.element;
    if (!spot) { zones.hidden = true; return; }
    zones.hidden = false; zones.dataset.group = group.id; zones.style.positionAnchor = spot.style.anchorName;
    zones.dataset.only = String(isFloating(group));
    for (const zone of zones.children) {
      const row = CELLS.find(item => item[0] === zone.dataset.cell), hot = zone.dataset.cell === cell;
      zone.lastChild.textContent = t(row[1], row[2]); zone.dataset.hot = String(hot); zone.tabIndex = pick && hot ? 0 : -1;
      zone.setAttribute('aria-label', zone.dataset.cell === 'center' ? t('Drop into this group', '放入呢組') : t(`Drop: ${row[1].toLowerCase()}`, `放去${row[2]}`));
      zone.hidden = isFloating(group) && zone.dataset.cell !== 'center';
    }
  }
  const paintZones = () => { showZones(pick.group, pick.cell); [...zones.children].find(zone => zone.dataset.hot === 'true')?.focus(); };
  function startPick(panel) {
    if (isLocked(panel.id)) return lockSay(panel.id);
    if (compact) return narrowSay();
    if (api.hasMaximizedGroup()) quietly(() => api.exitMaximizedGroup());
    pick = {panel, group: gridGroups().find(group => group.api.isVisible && !onlyDetails(group)) ?? panel.group, cell: 'right', from: doc.activeElement};
    host.dataset.dockPick = 'true'; zones.setAttribute('aria-hidden', 'false');
    say(t('Arrow keys choose a side, Home this group, Page Down the next group. Enter drops, Escape puts it back.', '方向鍵揀邊，Home 揀呢組，Page Down 去下一組。Enter 放低，Escape 放返原位。'), {sticky: true, action: {label: t('Put back', '放返原位'), run: () => endPick(true)}});
    paintZones();
  }
  function endPick(back) {
    if (!pick) return;
    const from = pick.from, id = pick.panel.id; pick = null; zones.hidden = true; zones.setAttribute('aria-hidden', 'true'); delete host.dataset.dockPick; hush();
    if (back) { say(t('Put back where it was', '放返原位')); if (from?.isConnected) from.focus?.(); else focusTab(id); }
  }
  function dropPick() {
    const {panel, group, cell} = pick, same = panel.group === group;
    if (same && (cell === 'center' || group.panels.length < 2)) { endPick(false); say(t('It is already there', '本身已經喺嗰度')); focusTab(panel.id); return; }
    endPick(false);
    move(panel, {group, position: cell}, cell === 'center' ? t(`${nameIn(panel.id, 'en')} joined the group`, `「${nameIn(panel.id, 'yue')}」加入咗嗰組`) : t(`${nameIn(panel.id, 'en')} has its own group`, `「${nameIn(panel.id, 'yue')}」自成一組`), {half: cell !== 'center'});
    focusTab(panel.id);
  }
  function pickKey(event) {
    const cell = {ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'top', ArrowDown: 'bottom', Home: 'center'}[event.key];
    if (cell) { pick.cell = isFloating(pick.group) ? 'center' : cell; paintZones(); }
    else if (event.key === 'PageDown' || event.key === 'PageUp') { const order = stepOrder(), next = order[(order.indexOf(pick.group) + (event.key === 'PageDown' ? 1 : -1) + order.length) % order.length]; pick.group = next; if (isFloating(next)) pick.cell = 'center'; paintZones(); }
    else if (event.key === 'Enter' || event.key === ' ') dropPick();
    else if (event.key === 'Escape') endPick(true);
    else if (event.key !== 'Tab') return;
    event.preventDefault(); event.stopImmediatePropagation();
  }
  function beginDrag() {
    if (dragging) return;
    dragging = true; remember(); host.dataset.dockDragging = 'true';
    const done = () => { win.removeEventListener('pointerup', done, true); win.removeEventListener('pointercancel', done, true); win.removeEventListener('dragend', done, true); win.setTimeout(() => { dragging = false; delete host.dataset.dockDragging; zones.hidden = true; if (!disposed) { afterLayout(); sync(); } }, 0); };
    win.addEventListener('pointerup', done, true); win.addEventListener('pointercancel', done, true); win.addEventListener('dragend', done, true);
  }

  /* ---------- layouts ---------- */
  const currentLayout = () => readLayout(compact && wide ? wide : api.toJSON());
  function snapshot() { return {layout: currentLayout(), strip: model.getState().stripTabIds, active: model.getState().activeTabId, detailsClosed}; }
  function remember() { try { undoStack = [...undoStack, snapshot()].slice(-UNDO_LIMIT); } catch { /* an arrangement that cannot be read cannot be undone to */ } }
  function scheduleSave() {
    win.clearTimeout(saveTimer);
    saveTimer = win.setTimeout(saveNow, SAVE_DELAY);
  }
  function saveNow() { win.clearTimeout(saveTimer); if (disposed || !api) return; try { store.writeLast({layout: currentLayout(), seeded: true, detailsClosed}); } catch (error) { log.warn?.('The workspace layout was not saved.', error); } }
  /** Order in the dock becomes order in the model, so every other list of tabs agrees. */
  function afterLayout() { if (!api || disposed) return; model.orderTabs(panelIds()); scheduleSave(); }
  function build(layout) {
    quietly(() => {
      if (api.hasMaximizedGroup()) api.exitMaximizedGroup();
      api.fromJSON(JSON.parse(JSON.stringify(layout)));
    });
  }
  function buildDefault() {
    quietly(() => {
      if (api.hasMaximizedGroup()) api.exitMaximizedGroup();
      api.clear();
      const {ids} = wantedPanels(model.getState());
      for (const id of ids) addPanel(id, nameOf(id));
      addDetails();
    });
  }
  /** Opens a saved arrangement. Pages it names become tabs; tabs it does not name leave the strip, not the app. */
  function applyLayout(layout, {strip = layoutPanels(layout).filter(id => id !== DETAILS_PANEL)} = {}) {
    const before = model.getState(), keep = new Set([...strip, ...before.lockedTabIds, ...before.tabs.filter(tab => tab.pinned).map(tab => tab.id)]);
    const active = before.activeTabId;
    quietly(() => {
      for (const id of keep) if (!model.getState().tabs.some(tab => tab.id === id) && viewFor(id)) model.openTab({id, label: labelFor(id)});
      for (const id of before.stripTabIds) if (!keep.has(id)) model.removeFromStrip(id);
      model.addToStrip([...keep]);
      model.activateTab(keep.has(active) ? active : strip.find(id => model.getState().tabs.some(tab => tab.id === id)) ?? active);
    });
    detailsClosed = !layoutPanels(layout).includes(DETAILS_PANEL);
    if (compact) wide = layout; else build(layout);
    activate(model.getState().activeTabId);
    sync(); afterLayout();
  }
  function restoreLayout(name) {
    const row = store.get(name);
    if (!row) { say(t('That layout is not saved any more', '嗰個版面已經冇再儲存')); return false; }
    remember();
    try { applyLayout(row.layout); } catch (error) { log.error?.(error); const last = undoStack.pop(); if (last) applyLayout(last.layout, {strip: last.strip}); say(t(`${name} could not be opened. The layout is unchanged.`, `開唔到「${name}」，版面冇改變。`)); return false; }
    say(t(`${name} restored`, `已還原「${name}」`), {action: {label: t('Undo', '復原'), run: undo}});
    return true;
  }
  function resetLayout() {
    remember();
    detailsClosed = false; wide = null;
    if (compact) { compact = false; buildDefault(); checkWidth(); } else buildDefault();
    sync(); afterLayout();
    say(t('Layout reset', '已重設版面'), {action: {label: t('Undo', '復原'), run: undo}});
  }
  function undo() {
    const last = undoStack.pop();
    if (!last) { say(t('Nothing to undo', '冇嘢可以復原')); return; }
    detailsClosed = last.detailsClosed;
    applyLayout(last.layout, {strip: last.strip});
    say(t('Undone. The layout is back as it was.', '已復原，版面返到之前嘅樣。'));
  }
  function saveNamed(name) {
    const result = store.save(name || t(`Layout ${store.list().length + 1}`, `版面 ${store.list().length + 1}`), currentLayout());
    say(result.ok ? t(`${result.name} is saved`, `已儲存「${result.name}」`) : result.reason === 'full' ? t('The list is full. Remove a layout first.', '清單滿咗，先移除一個版面。') : t('The layout could not be saved on this PC.', '呢部電腦儲存唔到版面。'));
    return result;
  }

  /* ---------- narrow window ---------- */
  function effective() { const scale = Number(win.getComputedStyle(root).getPropertyValue('--mfe-text-scale')) || 1; return win.innerWidth / scale; }
  function checkWidth() {
    if (!api || disposed) return;
    const narrow = effective() < COMPACT_BELOW;
    if (narrow === compact) { refresh(); return; }
    if (narrow) {
      try { wide = currentLayout(); } catch { wide = null; }
      compact = true; endPick(true);
      quietly(() => {
        if (api.hasMaximizedGroup()) api.exitMaximizedGroup();
        const details = api.getPanel(DETAILS_PANEL); if (details) api.removePanel(details);
        const target = gridGroups()[0] ?? api.groups[0];
        if (target) for (const panel of [...api.panels]) if (panel.group !== target) panel.api.moveTo({group: target, skipSetActive: true});
        if (target) mainGroupId = target.id;
      });
    } else {
      const kept = wide; compact = false; wide = null;
      if (kept) { try { build(kept); } catch (error) { log.error?.(error); buildDefault(); } }
      quietly(addDetails);
    }
    dockRoot.toggleAttribute('data-compact', compact);
    sync();
  }

  /* ---------- tools in the page header ---------- */
  const toolSearch = element('md-text-button', {class: 'dock-tool', 'aria-haspopup': 'dialog', onclick: () => dialogs.openSwitcher(toolSearch)}), toolLayouts = element('md-text-button', {class: 'dock-tool', 'aria-haspopup': 'dialog', onclick: () => dialogs.openLayouts(toolLayouts)});
  tools.append(toolSearch, toolLayouts);
  function renderTools() {
    for (const [button, icon, en, yue] of [[toolSearch, 'tab_search', 'Search tabs', '搜尋分頁'], [toolLayouts, 'layouts', 'Layouts', '版面']]) {
      const name = t(en, yue);
      if (button.dataset.name === name) continue;
      button.dataset.name = name; button.setAttribute('aria-label', name); button.title = name;
      const glyph = dockIcon(icon); glyph.setAttribute('slot', 'icon');
      const line = node('span', 'dock-tool-label'); line.textContent = name; button.replaceChildren(glyph, line);
    }
    const intro = doc.getElementById('page-intro');
    if (intro && tools.parentElement !== intro) intro.append(tools);
  }

  const dialogs = createDockDialogs({doc, getLanguage, t, nameOf, nameIn, store,
    rows() {
      const state = model.getState(), order = stepOrder(), groupsAll = [...order, ...api.groups.filter(group => !order.includes(group))];
      const rows = api.panels.map(panel => {
        const tab = state.tabs.find(item => item.id === panel.id), group = state.groups.find(item => item.id === tab?.group), index = groupsAll.indexOf(panel.group) + 1;
        const where = isFloating(panel.group) ? t('Floating group', '浮動組') : t(`Group ${compact ? 1 : index}`, `第 ${compact ? 1 : index} 組`);
        return {id: panel.id, name: nameOf(panel.id), color: group ? group.color || GROUP_COLOR : '', detail: [where, group?.label, tab?.pinned && t('pinned', '已固定'), state.lockedTabIds.includes(panel.id) && t('locked', '已鎖定')].filter(Boolean).join(', '), active: compact ? panel.id === state.activeTabId : shownPanel(panel), closable: panel.id === DETAILS_PANEL || !(tab?.pinned || state.lockedTabIds.includes(panel.id))};
      });
      if (!api.getPanel(DETAILS_PANEL) && inspector()) rows.push({id: DETAILS_PANEL, name: nameOf(DETAILS_PANEL), color: '', detail: compact || isNarrow() ? t('Opens as a sheet', '以底部面板打開') : t('Closed', '已關閉'), active: false, closable: false});
      return rows;
    },
    choose(id) { if (id === DETAILS_PANEL) { const panel = api.getPanel(id); if (!panel || isNarrow() || compact) toggleDetails(); else { panel.api.setActive(); refresh(); } } else activate(id); },
    close: closePanel,
    newTab: () => shell.openNewTab(),
    current: currentLayout, save: saveNamed, restore: restoreLayout, undo, canUndo: () => undoStack.length > 0, reset: resetLayout,
    remove(name) { const ok = store.remove(name); if (ok) say(t(`${name} is no longer saved`, `「${name}」已經唔再儲存`)); return ok; }
  });

  function destroy() {
    if (disposed) return;
    if (api && md) saveNow();
    disposed = true; win.clearTimeout(saveTimer); win.clearTimeout(snackTimer);
    for (const stop of disposers.splice(0)) stop();
    dialogs.destroy();
    const pane = inspector();
    if (pane?.parentElement === detailsHost && inspectorHome) { if (inspectorHome.next?.parentNode === inspectorHome.parent) inspectorHome.parent.insertBefore(pane, inspectorHome.next); else inspectorHome.parent.append(pane); }
    placeListDetails(false);
    try { md?.dispose(); } catch { /* the dock is going away either way */ }
    for (const item of [dockRoot, zones, detailsHost, snack, tools]) item.remove();
    for (const view of host.querySelectorAll(':scope > .dock-view')) { view.classList.remove('dock-view', 'dock-view-floating'); inline(view).positionAnchor = ''; inline(view).zIndex = ''; }
    delete host.dataset.docked; delete host.dataset.dockDragging; delete host.dataset.dockPick; delete root.dataset.dockDetails;
  }

  try {
    md = createDock(dockRoot, {
      dockview: {
        createComponent: options => contentRenderer(options.id),
        createTabComponent: () => tabRenderer(),
        defaultTabComponent: 'mfe-tab',
        createLeftHeaderActionComponent: headerRenderer('left'),
        createRightHeaderActionComponent: headerRenderer('right'),
        createPrefixHeaderActionComponent: headerRenderer('prefix'),
        createWatermarkComponent: watermark,
        createTabGroupChipComponent: chipRenderer,
        getTabContextMenuItems: () => [],
        getTabGroupChipContextMenuItems: () => [],
        dropPositionResolver: {resolve: ({x, y, width, height, zones: allowed}) => { const cell = dropCell(x, y, width, height); return {position: allowed.has(cell) ? cell : 'center'}; }},
        dndStrategy: 'pointer', dndEdges: false, floatingGroupBounds: 'boundedWithinViewport', floatingGroupDragHandle: 'tabbar', announcements: false
      },
      createDefaultLayout: () => {}, compactBreakpoint: false, commands: () => []
    });
    api = md.api;
    host.dataset.docked = 'true';
    const saved = store.readLast();
    seeded = saved.seeded; detailsClosed = saved.detailsClosed;
    let built = false;
    if (saved.layout) { try { build(saved.layout); built = true; } catch (error) { log.error?.('The saved workspace layout could not be opened.', error); store.reportUnusable(saved.layout, error); quietly(() => api.clear()); } }
    seed();
    if (!built) buildDefault();
    disposers.push(...[
      api.onDidActivePanelChange(event => {
        const panel = event?.panel ?? event ?? api.activePanel;
        if (syncing || dragging || !panel?.id) return;
        if (panel.id === DETAILS_PANEL) { refresh(); return; }
        mainGroupId = panel.group?.id ?? mainGroupId;
        if (panel.id !== model.getState().activeTabId) { passive = true; try { activate(panel.id); } finally { passive = false; } } else refresh();
      }),
      api.onDidLayoutChange(() => { if (syncing) return; place(); for (const entry of actions) entry.render(); if (!dragging) afterLayout(); if (typeof win?.requestAnimationFrame === 'function') win.requestAnimationFrame(fitTabStrips); else fitTabStrips(); }),
      api.onDidMaximizedGroupChange(() => { if (!syncing) refresh(); }),
      // Dockview scrolls a newly active tab into view before its Close label widens it; settle every activation.
      api.onDidActivePanelChange(() => settleActiveTabs()),
      api.onDidRemovePanel(panel => { if (syncing || dragging) return; queueMicrotask(() => { if (disposed || syncing || api.getPanel(panel.id)) return; if (panel.id === DETAILS_PANEL) { detailsClosed = true; refresh(); } else if (!model.closeTab(panel.id)) model.removeFromStrip(panel.id); shell.render(); }); }),
      api.onDidMovePanel(event => { if (!syncing && event.panel) stripAdd(event.panel.id); }),
      api.onWillDragPanel(event => { if (isLocked(event.panel.id) || compact) { event.nativeEvent?.preventDefault?.(); if (isLocked(event.panel.id)) lockSay(event.panel.id); return; } beginDrag(); }),
      api.onWillDragGroup(() => { if (!compact) beginDrag(); }),
      api.onWillShowOverlay(event => { if (!dragging) return; if (event.kind === 'content' && event.group) showZones(event.group, event.position); else zones.hidden = true; })
    ].map(item => () => item.dispose()));
  } catch (error) { destroy(); throw error; }

  /* ---------- page events ---------- */
  const ownerOf = event => {
    const view = event.composedPath().find(item => item.parentElement === host && item.classList?.contains('dock-view'));
    if (!view) return null;
    return api.panels.find(panel => panel.id !== DETAILS_PANEL && shownPanel(panel) && viewFor(panel.id) === view && inline(view).positionAnchor === anchorName(panel.id)) ?? null;
  };
  const wake = event => { if (pick || dragging || compact) return; const panel = ownerOf(event); if (panel && panel.id !== model.getState().activeTabId) panel.api.setActive(); };
  listen(host, 'pointerdown', wake, true);
  listen(host, 'focusin', wake, true);
  listen(dockRoot, 'pointerdown', event => {
    const tab = event.target.closest?.('[data-dock-tab]');
    if (tab && (event.ctrlKey || event.metaKey) && tab.dataset.dockTab !== DETAILS_PANEL) { event.preventDefault(); event.stopPropagation(); const id = tab.dataset.dockTab; if (shell.selected.has(id)) shell.selected.delete(id); else shell.selected.add(id); refresh(); }
  }, true);
  listen(dockRoot, 'click', event => { if ((event.ctrlKey || event.metaKey) && event.target.closest?.('[data-dock-tab]')) { event.preventDefault(); event.stopPropagation(); } }, true);
  listen(dockRoot, 'keydown', event => {
    const tab = event.target.closest?.('[data-dock-tab]');
    if (!tab || event.target !== tab || event.altKey || event.ctrlKey || event.metaKey) return;
    const panel = api.getPanel(tab.dataset.dockTab); if (!panel) return;
    const list = panel.group.panels, at = list.indexOf(panel), to = {ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: list.length - 1}[event.key];
    if (to !== undefined) { event.preventDefault(); const next = list[(to + list.length) % list.length]; next.api.setActive(); focusTab(next.id); }
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); panel.api.setActive(); }
    else if (event.key === 'Delete') { event.preventDefault(); closePanel(panel.id); }
    else if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) { event.preventDefault(); openTabMenu(panel.id, tab, event); }
  });
  listen(doc, 'keydown', event => {
    if (pick) { pickKey(event); return; }
    if (!event.altKey || !event.shiftKey || event.metaKey) return;
    const path = event.composedPath()[0];
    if (path?.matches?.('input,textarea,select,[contenteditable=true]')) return;
    if (doc.querySelector('mfe-dialog[open],md-dialog[open],dialog[open]')) return;
    if (event.ctrlKey) {
      const step = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[event.key], panel = currentPanel();
      if (!step || !panel || !isFloating(panel.group)) return;
      event.preventDefault(); nudge(panel.group, step[0] * 24, step[1] * 24, 0, 0); return;
    }
    const row = DOCK_COMMANDS.find(item => item[4] && item[4] === event.code);
    if (!row) return;
    const panel = currentPanel();
    if (isFloating(panel?.group) && ['wider', 'narrower', 'taller', 'shorter'].includes(row[0])) { event.preventDefault(); nudge(panel.group, 0, 0, {wider: 24, narrower: -24}[row[0]] ?? 0, {taller: 24, shorter: -24}[row[0]] ?? 0); return; }
    event.preventDefault(); event.stopPropagation(); run(row[0]);
  }, true);
  listen(win, 'resize', checkWidth);
  listen(win, 'pagehide', saveNow);
  listen(dockRoot, 'dblclick', event => {
    if (!event.target.closest?.('.dv-sash')) return;
    remember(); const groups = gridGroups().filter(group => group.api.isVisible), width = dockRoot.clientWidth / Math.max(1, groups.length);
    quietly(() => { for (const group of groups) group.api.setSize({width}); }); afterLayout(); refresh(); say(t('Panes made even', '已將窗格平均'));
  });
  const watch = new win.MutationObserver(() => checkWidth());
  watch.observe(root, {attributes: true, attributeFilter: ['data-max839', 'data-max1100', 'style']});
  disposers.push(() => watch.disconnect());
  const drive = doc.getElementById('drive-content');
  if (drive) { const seen = new win.MutationObserver(() => place()); seen.observe(drive, {attributes: true, attributeFilter: ['hidden']}); disposers.push(() => seen.disconnect()); }
  listen(doc, 'click', event => { if (!isNarrow() && !compact && event.target.closest?.('#inspector-toggle')) { event.preventDefault(); event.stopImmediatePropagation(); toggleDetails(); } }, true);

  sync(); checkWidth(); started = true;
  if (store.problem) say(t('The saved layout could not be read. It is kept aside, and the standard layout is open.', '讀唔到已儲存嘅版面，已經另外保留，而家用緊標準版面。'));
  return {
    api, store, root: dockRoot, sync, place, run, menuItems, closePanel, openTabMenu,
    get passive() { return passive; },
    get compact() { return compact; },
    get problem() { return store.problem; },
    /** The page is on screen, whether or not it is the active one. */
    shows: id => visibleIds.has(id),
    /** Which list the shared drive page shows: the active one, or the one whose panel shows it. */
    fileView: view => view === 'drive' || view === 'offline' ? view : visibleIds.has('offline') && !visibleIds.has('drive') ? 'offline' : view,
    commands: () => DOCK_COMMANDS.filter(([id]) => details || id !== 'details').map(([id, en, yue, shortcut]) => ({id: 'dock:' + id, label: text(en, yue), description: text('Workspace layout', '工作區版面'), ...(shortcut ? {shortcut} : {}), run: () => run(id)})),
    setLanguage() { sync(); },
    openEveryTab, missingPages, restoreLayout, resetLayout, undo, saveNamed, layout: currentLayout, saveNow, destroy
  };
}
