import '../../../shared/surface/search.js';
import {withIcon} from '../../icons.js';

/**
 * The drive filter above the drives in the navigation drawer. It uses the shared search element, so plain text is the
 * default and the full regex builder sits in the field. It only hides rows: it never opens, closes or reorders a drive.
 */

/** The drive count at which the list gets its own scroll area, so the pages below it stay in reach. */
export const MANY_DRIVES = 8;

/** One searchable line per drive. Only what the drawer already shows is searched. */
export function driveSearchRows(sessions, {name, letter, status}) {
  return (sessions || []).map((session, index) => ({
    id: String(session.sessionId),
    text: [letter(session), name(session, index), status(session)].filter(Boolean).join(' ')
  }));
}

/**
 * Which drives stay visible. `matched` is null when there is no usable filter. The open drive always stays, so a search
 * can never hide where you are; it counts as a match only when it really matches.
 */
export function visibleDrives(rows, matched, openId) {
  if (matched === null) return {visible: new Set(rows.map(row => row.id)), matches: rows.length, total: rows.length};
  const known = new Set(rows.map(row => row.id));
  const visible = new Set(matched.filter(id => known.has(id)));
  const matches = visible.size;
  if (openId !== undefined && openId !== null && known.has(String(openId))) visible.add(String(openId));
  return {visible, matches, total: rows.length};
}

export function createDriveSearch({doc, host, before, t, getLanguage}) {
  const box = doc.createElement('div'); box.className = 'drive-search';
  const search = doc.createElement('mfe-search'); search.id = 'drive-search'; search.className = 'drive-search-field';
  const count = doc.createElement('p'); count.className = 'drive-search-count'; count.setAttribute('role', 'status');
  const none = doc.createElement('div'); none.className = 'drive-search-none'; none.hidden = true;
  const noneText = doc.createElement('p');
  const clear = doc.createElement('md-text-button'); clear.id = 'drive-search-clear'; clear.type = 'button'; withIcon(clear, 'close');
  none.append(noneText, clear);
  box.append(search, count, none);
  let rows = [], openId = null, list = null, request = 0, language = null, disposed = false;
  let shown = null;

  const label = () => {
    search.setAttribute('label', t('Search drives'));
    if (clear.dataset.label !== t('Clear search')) { clear.dataset.label = t('Clear search'); clear.textContent = clear.dataset.label; }
    noneText.textContent = t('No drive matches.');
    if (language !== getLanguage()) { language = getLanguage(); search.setLanguage?.(language); }
  };
  const paint = ({visible, matches, total}, filtering) => {
    if (!list) return;
    for (const row of list.querySelectorAll('.tree-drive')) {
      const show = visible.has(row.dataset.sessionId);
      row.classList.toggle('is-entering', show && shown !== null && !shown.has(row.dataset.sessionId));
      row.hidden = !show;
    }
    for (const button of list.querySelectorAll('.tree-drive-folders')) button.hidden = !visible.has(button.dataset.sessionId);
    shown = visible;
    count.textContent = filtering ? t('{matches} of {total} drives', {matches, total}) : '';
    none.hidden = !filtering || matches > 0;
  };
  const apply = async () => {
    const mine = ++request;
    if (!search.query) { paint(visibleDrives(rows, null, openId), false); return; }
    let result;
    try { result = await search.filter(rows, {reportOutcome: true}); } catch { result = {outcome: 'failed', rows: []}; }
    if (disposed || mine !== request || result?.outcome === 'superseded') return;
    // A pattern that cannot run hides nothing. The field says what is wrong with it.
    if (result?.outcome !== 'ready') { paint(visibleDrives(rows, null, openId), false); return; }
    paint(visibleDrives(rows, result.rows.map(row => row.id), openId), true);
  };
  const reset = () => {
    search.query = '';
    if (search.input) search.input.value = '';
    search.emitChange?.();
    search.input?.focus?.();
  };
  const reachable = () => [...(list?.querySelectorAll('.tree-drive:not([hidden])') || [])];
  const onKey = event => {
    if (event.key === 'Escape' && search.query && !(search.builder && !search.builder.hidden)) { event.preventDefault(); event.stopPropagation(); reset(); }
    else if (event.key === 'ArrowDown' && (!search.builder || search.builder.hidden)) { const first = reachable()[0]; if (first) { event.preventDefault(); first.focus(); } }
  };
  const onListKey = event => {
    const row = event.target.closest?.('.tree-drive');
    const step = {ArrowDown: 1, ArrowUp: -1}[event.key];
    if (!row || !step) return;
    const all = reachable(), next = all[all.indexOf(row) + step];
    event.preventDefault();
    if (next) next.focus(); else if (step < 0) search.input?.focus?.();
  };
  search.addEventListener('search-change', apply);
  search.addEventListener('keydown', onKey);
  clear.addEventListener('click', reset);
  label();
  host.insertBefore(box, before);

  return {
    element: box,
    /** Called after the drawer redraws its drives: the same filter is applied to the new rows. */
    update({sessions, open, container, describe}) {
      if (list !== container) { list?.removeEventListener('keydown', onListKey); list = container; list.addEventListener('keydown', onListKey); }
      label();
      rows = driveSearchRows(sessions, describe);
      openId = open === undefined || open === null ? null : String(open);
      list.toggleAttribute('data-many', rows.length > MANY_DRIVES);
      box.hidden = rows.length === 0;
      shown = null;
      return apply();
    },
    destroy() {
      disposed = true; request++;
      search.removeEventListener('search-change', apply); search.removeEventListener('keydown', onKey); clear.removeEventListener('click', reset);
      list?.removeEventListener('keydown', onListKey); box.remove();
    }
  };
}
