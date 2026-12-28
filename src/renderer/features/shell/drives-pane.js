import {symbol} from '../../material-symbols.js';
import {areaOf} from './areas.js';

/**
 * The drive list pane of the Drives Area: every drive with its state, search and the folders of the open drive, beside
 * the files. It is the one list of drives in a wide window. The list itself is the tree the workspace chrome already
 * keeps up to date; this pane only gives it a place, so nothing about a drive is drawn or stored twice. While the
 * navigation is expanded, in a narrow window or in another Area, the tree goes back into the navigation drawer.
 */
export function mountDrivesPane({doc = document, t = value => value, onAddDrive = null} = {}) {
  const root = doc.documentElement, shell = doc.querySelector('.app-shell'), workspace = shell?.querySelector('mfe-main-workspace');
  if (!shell || !workspace) return {update() {}, setLanguage() {}, destroy() {}};
  const pane = doc.createElement('section'); pane.id = 'drives-pane'; pane.className = 'drives-pane'; pane.hidden = true; pane.setAttribute('aria-labelledby', 'drives-pane-title');
  const head = doc.createElement('div'); head.className = 'drives-pane-head';
  const title = doc.createElement('h2'); title.id = 'drives-pane-title';
  const add = doc.createElement('md-icon-button'); add.type = 'button'; add.dataset.action = 'drives-pane-add'; add.append(symbol('add', {doc}));
  add.addEventListener('click', () => onAddDrive?.());
  const body = doc.createElement('div'); body.className = 'drives-pane-body';
  head.append(title, add); pane.append(head, body); workspace.before(pane);
  let page = 'drive';
  const wide = () => !root.hasAttribute('data-max1100') && root.dataset.navExpanded !== 'true';
  function update(next = page) {
    page = next;
    const open = wide() && areaOf(page) === 'drives', tree = doc.querySelector('.folder-pane'), rail = doc.querySelector('mfe-navigation-rail');
    if (tree && open && tree.parentElement !== body) { tree.removeAttribute('slot'); body.append(tree); }
    else if (tree && !open && rail && tree.parentElement !== rail) { tree.slot = 'drives'; rail.append(tree); }
    pane.hidden = !open;
    root.toggleAttribute('data-drives-pane', open);
  }
  function setLanguage() { title.textContent = t('Drives'); add.setAttribute('aria-label', t('Add a drive')); add.title = t('Add a drive'); }
  const observer = typeof MutationObserver === 'function' ? new MutationObserver(() => update()) : null;
  observer?.observe(root, {attributes: true, attributeFilter: ['data-max1100', 'data-nav-expanded']});
  setLanguage(); update();
  return {update, setLanguage, destroy() { observer?.disconnect(); page = 'home'; update(); pane.remove(); root.removeAttribute('data-drives-pane'); }};
}
