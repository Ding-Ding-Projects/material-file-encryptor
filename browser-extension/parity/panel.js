// Floating panels for the extension: the command palette, the appearance editor, the notification centre, the
// accessibility menu, lock wizards and menus. Each panel paints its own surface, stays inside the viewport, resizes from
// every edge and corner, drags by its header, has a keyboard path for both (Alt+Arrow moves, Alt+Shift+Arrow resizes),
// and keeps its size and position per surface with a reset.
import {el} from './dom.js';
import {normalizeLayout, keyboardStep, dragLayout} from './geometry.js';

export const panelsKey = 'mfe-extension-panels-v1';
const EDGES = ['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw'];

export function readPanelLayouts(storage) {
  try { const value = JSON.parse(storage?.getItem(panelsKey) || '{}'); return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; } catch { return {}; }
}
export function savePanelLayout(storage, id, layout) {
  if (!/^[a-z0-9-]{1,40}$/.test(id)) return false;
  const all = readPanelLayouts(storage);
  if (layout === null) delete all[id]; else all[id] = {left: layout.left, top: layout.top, width: layout.width, height: layout.height};
  try { storage?.setItem(panelsKey, JSON.stringify(all)); return true; } catch { return false; }
}

/**
 * Makes a panel element movable and resizable. `header` is the drag handle. `fallback()` returns the default layout for
 * the current viewport. Returns {apply, reset, layout}.
 */
export function makePanel(panel, {id, storage, header, fallback, persist = true, onChange = () => {}}) {
  const doc = panel.ownerDocument, view = doc.defaultView || globalThis;
  const viewport = () => ({width: view.innerWidth || 1024, height: view.innerHeight || 768});
  let layout = normalizeLayout(persist ? readPanelLayouts(storage)[id] : null, viewport(), fallback(viewport()));
  const apply = (next = layout, save = false) => {
    layout = normalizeLayout(next, viewport(), fallback(viewport()));
    Object.assign(panel.style, {left: layout.left + 'px', top: layout.top + 'px', width: layout.width + 'px', height: layout.height + 'px'});
    if (save && persist) savePanelLayout(storage, id, layout);
    onChange(layout);
    return layout;
  };
  panel.classList.add('parity-panel');
  for (const edge of EDGES) {
    const handle = el(doc, 'div', {class: 'parity-resize parity-resize-' + edge, 'aria-hidden': 'true', dataset: {edge}});
    handle.addEventListener('pointerdown', event => startDrag(event, edge));
    panel.append(handle);
  }
  header?.classList.add('parity-drag');
  header?.addEventListener('pointerdown', event => { if (event.target.closest?.('md-icon-button,md-text-button,md-outlined-button,md-filled-button,mfe-search,[role=option],[role=menuitem]')) return; startDrag(event, 'move'); });
  function startDrag(event, edge) {
    if (event.button !== 0) return;
    event.preventDefault();
    const start = {x: event.clientX, y: event.clientY, layout: {...layout}};
    const move = moveEvent => apply(dragLayout(start.layout, edge, moveEvent.clientX - start.x, moveEvent.clientY - start.y));
    const up = () => { doc.removeEventListener('pointermove', move); doc.removeEventListener('pointerup', up); apply(layout, true); };
    doc.addEventListener('pointermove', move);
    doc.addEventListener('pointerup', up);
  }
  panel.addEventListener('keydown', event => {
    if (!event.altKey || event.ctrlKey || event.metaKey || !/^Arrow/.test(event.key)) return;
    event.preventDefault();
    apply(keyboardStep(layout, event.key, {resize: event.shiftKey}), true);
  });
  view.addEventListener?.('resize', () => apply(layout));
  apply(layout);
  return {
    apply,
    get layout() { return {...layout}; },
    reset() { if (persist) savePanelLayout(storage, id, null); return apply(fallback(viewport())); },
  };
}
