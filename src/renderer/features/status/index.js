import {withIcon} from '../../icons.js';
import {control} from '../../../shared/surface/controls.js';
import {adoptPageSheet, iconTile, PAGE_SHEET_BASE} from './page-sheet.js';

const STATUS_SHEET = PAGE_SHEET_BASE + `
.status-page [data-state=configured]{background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container)}
.status-page [data-state=unavailable]{background:var(--md-sys-color-error-container);color:var(--md-sys-color-on-error-container)}
.status-page [role=status]{transition:background-color var(--motion-medium,400ms) var(--motion-emphasized),color var(--motion-medium,400ms) var(--motion-emphasized)}`;
export function mountStatus(host, { getStatus, translate = value => value } = {}) {
  host.replaceChildren();
  const title = document.createElement('h2'); title.textContent = translate('Status');
  const description = document.createElement('p'); description.setAttribute('role', 'status');
  const refresh = withIcon(control('button', {type:'button'}), 'refresh'); refresh.type = 'button'; refresh.textContent = translate('Refresh status');
  // Material 3 Expressive layout: a tonal hero card with a filled icon tile, the live status band and a pill action.
  adoptPageSheet(host, 'status', STATUS_SHEET);
  const copy = document.createElement('div'); copy.className = 'm3-page-copy'; copy.append(title, description);
  const hero = document.createElement('section'); hero.className = 'm3-page-hero'; hero.append(iconTile('connection'), copy);
  const actions = document.createElement('div'); actions.className = 'actions'; actions.append(refresh);
  const page = document.createElement('div'); page.className = 'm3-page status-page'; page.append(hero, actions);
  host.append(page); let generation = 0, disposed = false;
  async function update() {
    const request = ++generation; refresh.disabled = true;
    try {
      const state = typeof getStatus === 'function' ? await getStatus() : { state: 'unavailable' };
      if (disposed || request !== generation) return;
      description.setAttribute('data-state', state.state === 'configured' ? 'configured' : 'unavailable');
      description.textContent = translate(state.state === 'configured' ? 'Status client is configured.' : 'Status updates are unavailable. Check trusted-process configuration.');
      if (state.lastSuccessAt && !Number.isNaN(Date.parse(state.lastSuccessAt))) description.append(document.createTextNode(` ${translate('Last accepted update')}: ${new Date(state.lastSuccessAt).toLocaleString()}`));
    } catch { if (!disposed && request === generation) { description.setAttribute('data-state', 'unavailable'); description.textContent = translate('Status could not be read. Retry when the connection is available.'); } }
    finally { if (!disposed && request === generation) refresh.disabled = false; }
  }
  refresh.addEventListener('click', update); update();
  return { refresh: update, destroy() { disposed = true; generation++; host.replaceChildren(); } };
}
