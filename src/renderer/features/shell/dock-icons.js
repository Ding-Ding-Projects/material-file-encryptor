// Outlined icons for the docked workspace, on the same 24-unit grid as icons.js.
const NS = 'http://www.w3.org/2000/svg';
const PATHS = Object.freeze({
  close: 'M7 7l10 10M17 7L7 17',
  pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7',
  lock: 'M7 11h10a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zM8 11V8a4 4 0 0 1 8 0v3',
  add: 'M12 5v14M5 12h14',
  more: 'M12 5.5h.01M12 12h.01M12 18.5h.01',
  maximise: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  restore: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  float: 'M4 4h11v11H4zM9 15v5h11V9h-5',
  dock: 'M4 5h16v14H4zM14 5v14',
  right: 'M10 7l5 5-5 5',
  down: 'M7 10l5 5 5-5',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5l6 6',
  layouts: 'M4 4h16v16H4zM4 9h16M10 9v11',
  undo: 'M8 5 4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3',
  open: 'M14 4h6v6M20 4l-9 9M10 5H5v14h14v-5',
  save: 'M5 4h11l3 3v13H5zM8 4v5h7M8 20v-6h8v6',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  reset: 'M4 12a8 8 0 1 0 2.500-5.800M4 4v4h4',
  pages: 'M4 5h16v14H4zM4 9h16M9 5v4',
  page: 'M6 3h8l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v4h4',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  cellTop: 'M4 5h16v14H4zM4 11h16',
  cellLeft: 'M4 5h16v14H4zM10 5v14',
  cellSame: 'M4 5h16v14H4zM4 9h16M10 5v4',
  cellRight: 'M4 5h16v14H4zM14 5v14',
  cellBottom: 'M4 5h16v14H4zM4 13h16'
});
export const DOCK_ICON_NAMES = Object.freeze(Object.keys(PATHS));

export function dockIcon(name, doc = globalThis.document) {
  const svg = doc.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'dock-icon'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  const path = doc.createElementNS(NS, 'path');
  path.setAttribute('d', PATHS[name] ?? PATHS.page);
  svg.append(path);
  return svg;
}
