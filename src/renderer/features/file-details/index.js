import {icon, withIcon, withLabelIcon} from '../../icons.js';
import { control, connectSelectSearch, setControlLanguage } from '../../../shared/surface/controls.js';
import { filterVersions, compareText, selectedVersions } from './model.js';
import { createVersionSearch } from './version-search.js';
import {mountDetailsFileList} from './file-list-card.js';
import { splitFilePath, shortWhen } from '../shell/file-row-text.js';

/** A size as the boards write it: 1024-based, one decimal under 10, the exact byte count below 1 KB. */
export function readableSize(bytes, translate = value => value) {
 const value = Number(bytes);
 if (!Number.isFinite(value) || value < 0) return '';
 if (value < 1024) return `${value} ${translate('bytes')}`;
 const units = ['KB', 'MB', 'GB', 'TB'];
 let size = value / 1024, unit = 0;
 while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit++; }
 return `${size >= 10 ? Math.round(size) : size.toFixed(1)} ${units[unit]}`;
}

export function mountFileDetails(root, { services, translate = value => value, language = 'en', files=null } = {}) {
 if (!root || !services) throw new TypeError('File details requires a root and services.');
 let entry = null, tab = 'versions', versions = [], visibleVersions = [], activity = [], cursor = null, generation = 0, destroyed = false, busy = false;
 const versionSearch = createVersionSearch();
 const chosen = new Set(), filters = { from: '', to: '', pattern: '', action: '' };
 const doc = root.ownerDocument;const labelFields=[];setControlLanguage(root,language);
 const element = (tag, text, attributes = {}) => {
  const node = control(tag, attributes, [], doc); if (text != null) node.textContent = translate(text);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
 };
 const shell = element('section', null, { class: 'file-details', 'aria-label': translate('Selected file details') });
 const title = element('h2', 'Select a file');
 const hero=element('header',null,{class:'file-details-hero'});
 const badge=element('span',null,{class:'file-details-type', 'aria-hidden':'true'});
 badge.append(icon('file'));
 const heroText=element('div'),metadata=element('p',null,{class:'file-details-meta'});
 heroText.append(title,metadata);hero.append(badge,heroText);
 const pickList=files?mountDetailsFileList({doc,translate,...files}):null;
 const tabs = element('md-tabs', null, { role: 'tablist', 'aria-label': translate('File details') });
 const versionTab = element('md-primary-tab', 'Versions', { role: 'tab' });
 const activityTab = element('md-primary-tab', 'Activity', { role: 'tab' });
 tabs.append(versionTab, activityTab);
 const controls = element('div', null, { class: 'file-details-filters' });
 function input(label, type, key) {
  const wrapper = element('div', null, { class: 'file-details-field' }), field = element('input', null, { type, label: translate(label), 'aria-label': translate(label) });
  labelFields.push({field,label,wrapper});field.addEventListener('change', () => { filters[key] = field.value; void refresh(); }); wrapper.append(field); controls.append(wrapper); return field;
 }
 input('From date (UTC)', 'date', 'from'); input('Through date (UTC)', 'date', 'to');
 input('Regular expression', 'search', 'pattern').maxLength = 256;
 const action = element('select', null, { label: translate('Activity type'), 'aria-label': translate('Activity type') });
 for (const type of ['', 'import', 'edit', 'rename', 'restore', 'cancel', 'sync', 'delete', 'create', 'export', 'label']) action.append(element('option', type || 'All activity', { value: type }));
 const selectSearch = connectSelectSearch(action, {language});
 action.addEventListener('change', () => { filters.action = action.value; void refresh(); }); controls.append(action);
 const toolbar = element('div', null, { class: 'file-details-actions' });
 const status = element('p', '', { role: 'status', 'aria-live': 'polite' });
 const list = element('div', null, { role: 'tabpanel', tabindex: '0' });
 const preview = element('pre', '', { class: 'file-details-preview', tabindex: '0', 'aria-label': translate('Version preview') });
 const more = withIcon(element('button', 'Load more activity', { type: 'button' }), 'arrow_down');
 shell.append(hero, tabs, controls, toolbar, status, list, preview, more);
 if(pickList){const layout=element('div',null,{class:'file-details-layout'});layout.append(pickList.root,shell);root.replaceChildren(layout);}
 else root.replaceChildren(shell);
 function fail(error) { status.textContent = error instanceof Error ? error.message : String(error); }
 function button(label, callback, enabled = true) {
  const node = withLabelIcon(element('button', label, { type: 'button' }), label); node.disabled = !enabled || busy;
  node.addEventListener('click', () => void perform(callback)); return node;
 }
 async function perform(callback) {
  if (busy || !entry) return;
  busy = true; render();
  try { await callback(); } catch (error) { fail(error); } finally { busy = false; if (!destroyed) render(); }
 }
 async function showPreview() {
  const request = generation;
  const selected = selectedVersions(visibleVersions, chosen);
  const texts = await Promise.all(selected.map(row => services.previewVersion(row.id)));
  if (destroyed || request !== generation) return;
  preview.textContent = texts.length === 2 ? compareText(texts[0].text ?? texts[0], texts[1].text ?? texts[1]) : String(texts[0]?.text ?? texts[0] ?? '');
 }
 function render() {
  if (destroyed) return;
  title.textContent = entry ? splitFilePath(entry.path || entry.name || entry.entryId).name : translate('Select a file');
  title.title = entry ? `${translate('File details')}: ${entry.path || entry.name || entry.entryId}` : '';
  metadata.textContent=entry?[files?.formatBytes(entry.size),entry.offline?translate('Available offline'):translate('Online only')].filter(Boolean).join(' · '):'';
  pickList?.select(entry?.id||entry?.entryId||'');
  shell.dataset.hasEntry=String(Boolean(entry));
  versionTab.tabIndex = tab === 'versions' ? 0 : -1; activityTab.tabIndex = tab === 'activity' ? 0 : -1;
  versionTab.active = tab === 'versions'; activityTab.active = tab === 'activity';
  versionTab.setAttribute('aria-selected', String(tab === 'versions')); activityTab.setAttribute('aria-selected', String(tab === 'activity'));
  action.hidden = tab !== 'activity'; toolbar.replaceChildren(); list.replaceChildren();
  more.hidden = tab !== 'activity' || !cursor; more.disabled = busy;
  if (!entry) { status.textContent = translate('Select a file to view its recorded versions and activity.'); return; }
  if (tab === 'versions') {
   const rows = visibleVersions;
   const selected = selectedVersions(rows, chosen);
   toolbar.append(button('Select visible', () => { rows.forEach(row => chosen.add(row.id)); }), button('Clear selection', () => chosen.clear()));
   toolbar.append(button('Preview / compare', showPreview, !!services.previewVersion && selected.length > 0 && selected.length <= 2));
   toolbar.append(button('Export selected', async () => { for (const row of selected) await services.exportVersion(row.id); }, !!services.exportVersion && selected.length > 0));
   toolbar.append(button('Restore selected', async () => { for (const row of selected) await services.restoreVersion(row.id); await refresh(); }, !!services.restoreVersion && selected.length > 0));
   // Version numbers count up from the oldest by time, whatever order the host returned them in.
   const byTime = [...rows].sort((a, b) => Date.parse(a.timestampUtc) - Date.parse(b.timestampUtc));
   for (const row of rows) {
    const item = element('article', null, { class: 'file-details-row' });
    const label = element('label'), check = element('input', null, { type: 'checkbox' }); check.checked = chosen.has(row.id); check.disabled = busy;
    check.addEventListener('change', () => { if (check.checked) chosen.add(row.id); else chosen.delete(row.id); render(); });
    // As the All versions board draws a row: a tile, "Version 7" (or its label), and the time and size beneath.
    const number = byTime.indexOf(row) + 1;
    const tile = doc.createElement('span'); tile.className = 'file-details-tile'; tile.setAttribute('aria-hidden', 'true'); tile.append(icon('history'));
    const words = doc.createElement('span'); words.className = 'file-details-words';
    const head = doc.createElement('strong'); head.textContent = row.label || `${translate('Version')} ${number}`;
    const sub = doc.createElement('span'); sub.className = 'file-details-sub';
    sub.textContent = [shortWhen(row.timestampUtc, {language}) || new Date(row.timestampUtc).toLocaleString(), readableSize(row.length, translate), row.isAvailable === false ? translate('Content unavailable') : ''].filter(Boolean).join(' · ');
    sub.title = `${new Date(row.timestampUtc).toLocaleString()} · ${row.path}`;
    words.append(head, sub);
    label.append(check, tile, words); item.append(label);
    if (number === rows.length && row.isAvailable !== false) { const chip = doc.createElement('span'); chip.className = 'file-details-chip'; chip.textContent = translate('Newest'); item.append(chip); }
    if (services.labelVersion) {
     const field = element('input', null, { type: 'text', maxlength: '120', 'aria-label': translate('Version label') }); field.value = row.label || '';
     item.append(field, button('Save label', async () => { await services.labelVersion(row.id, field.value); await refresh(); }));
    }
    list.append(item);
   }
   if (!rows.length) list.append(element('p', 'No recorded versions match these filters.'));
  } else {
   for (const row of activity) list.append(element('p', `${new Date(row.timestampUtc).toLocaleString()} · ${translate(row.action)} · ${row.path || ''}${row.detail ? ` · ${row.detail}` : ''}`));
   if (!activity.length) list.append(element('p', 'No recorded activity matches these filters.'));
  }
 }
 async function refresh(append = false) {
  const request = ++generation;
  versionSearch.cancel();
  if (!entry || destroyed) return;
  const id = entry.entryId || entry.id; status.textContent = translate('Loading…');
  if (tab === 'versions') { visibleVersions = []; render(); }
  try {
   if (tab === 'versions') {
    const result = await services.listVersions(id);
    if (request !== generation || destroyed) return;
    versions = result.filter(row => row.entryId === id);
    const filtered = await filterVersions(versions, filters, versionSearch);
    if (request !== generation || destroyed || filtered === null) return;
    visibleVersions = filtered;
   } else {
    const page = await services.listActivity({ entryId: id, action: filters.action || null, fromUtc: filters.from ? `${filters.from}T00:00:00Z` : null, toUtc: filters.to ? `${filters.to}T23:59:59.999Z` : null, pattern: filters.pattern || null, cursor: append ? cursor : null, limit: 100 });
    if (request !== generation || destroyed) return;
    activity = append ? [...activity, ...page.items] : page.items; cursor = page.nextCursor;
   }
   status.textContent = ''; render();
  } catch (error) { if (request === generation && !destroyed) fail(error); }
 }
 tabs.addEventListener('keydown', event => { if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return; event.preventDefault(); const target = event.key === 'Home' ? versionTab : event.key === 'End' ? activityTab : tab === 'versions' ? activityTab : versionTab; target.click(); target.focus(); });
 versionTab.addEventListener('click', () => { tab = 'versions'; preview.textContent = ''; render(); void refresh(); });
 activityTab.addEventListener('click', () => { tab = 'activity'; preview.textContent = ''; render(); void refresh(); });
 more.addEventListener('click', () => void refresh(true)); render();
 return {setFiles(entries,{locked}={}){pickList?.update(entries,{locked,selected:entry?.id||entry?.entryId||''});},setLanguage(value){language=value;pickList?.refresh();versionTab.textContent=translate('Versions');activityTab.textContent=translate('Activity');more.textContent=translate('Load more activity');for(const {field,label,wrapper} of labelFields){field.label=translate(label);field.setAttribute('aria-label',translate(label));if(wrapper.firstChild?.nodeType===3)wrapper.firstChild.nodeValue=translate(label);}action.label=translate('Activity type');action.setAttribute('aria-label',translate('Activity type'));setControlLanguage(root,language);render();}, get busy(){return busy;}, selectEntry(value,{resetFilters=false}={}) { if(resetFilters){for(const key of Object.keys(filters))filters[key]='';for(const {field} of labelFields)field.value='';action.value='';tab='versions';}generation++; versionSearch.cancel(); entry = value; chosen.clear(); versions = []; visibleVersions = []; activity = []; cursor = null; preview.textContent = ''; render(); return refresh(); }, refresh, destroy() { destroyed = true; generation++; versionSearch.dispose(); selectSearch?.(); root.replaceChildren(); } };
}
