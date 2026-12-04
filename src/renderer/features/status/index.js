import {withIcon} from '../../icons.js';
import {control} from '../../../shared/surface/controls.js';
import {localized} from '../../../shared/surface/registry.js';
import {adoptPageSheet, iconTile, PAGE_SHEET_BASE} from './page-sheet.js';
import {STATUS_COPY, CLAIM_LABELS} from './copy.js';

const STATUS_SHEET = PAGE_SHEET_BASE + `
.status-page [data-state=configured],.status-page [data-state=verified]{background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container)}
.status-page [data-state=unavailable],.status-page [data-state=failed],.status-page [data-state=degraded]{background:var(--md-sys-color-error-container);color:var(--md-sys-color-on-error-container)}
.status-page [data-state=blocked],.status-page [data-state=unseen]{background:var(--md-sys-color-tertiary-container);color:var(--md-sys-color-on-tertiary-container)}
.status-page [role=status]{transition:background-color var(--motion-medium,400ms) var(--motion-emphasized),color var(--motion-medium,400ms) var(--motion-emphasized)}
.status-claims{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px;margin:0;padding:0;list-style:none}
.status-claim{display:grid;gap:8px;align-content:start;padding:16px 18px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container);animation:m3-page-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both;transition:border-radius var(--motion-medium,400ms) var(--motion-spring)}
.status-claim:hover,.status-claim:focus-within{border-radius:var(--shape-corner-large,16px)}
.status-claim-head{display:flex;align-items:center;gap:10px}
.status-claim-emoji{font-size:1.5rem;line-height:1}
.status-claim-label{flex:1;min-inline-size:0;margin:0;font-size:.875rem;font-weight:600;color:var(--md-sys-color-on-surface-variant)}
.status-claim-chip{padding:2px 10px;border-radius:var(--shape-corner-small,8px);font-size:.75rem;font-weight:600;background:var(--md-sys-color-surface-container-highest)}
.status-claim-value{margin:0;font-size:1.125rem;font-weight:500;overflow-wrap:anywhere;color:var(--md-sys-color-on-surface)}
.status-evidence{display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 10px;margin:0;font-size:.8125rem;color:var(--md-sys-color-on-surface-variant)}
.status-evidence dd{margin:0;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.status-evidence a{color:var(--md-sys-color-primary)}
.status-evidence a:focus-visible,.status-claim:focus-visible{outline:3px solid var(--md-sys-color-secondary);outline-offset:2px}
@media(forced-colors:active){.status-claim{border:1px solid CanvasText}}`;

const pad = value => String(value).padStart(2, '0');
/** 24-hour local date and time, or '' when the instant is not valid. */
export function formatEvidenceTime(iso) { const date = new Date(iso); return iso && !Number.isNaN(date.getTime()) ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` : ''; }

/** Pure: the cards to draw from the main process's Hub view. Unknown shapes become one honest "unavailable" card. */
export function statusCards(view, text) {
  if (!view || !Array.isArray(view.claims)) return {overall: {state: 'unavailable', emoji: '❔', label: text('unavailable')}, cards: []};
  return {
    overall: {state: view.overall?.state || 'unseen', emoji: view.overall?.emoji || '❔', label: text(`overall-${view.overall?.state || 'unseen'}`)},
    observed: formatEvidenceTime(view.observedAt),
    cards: view.claims.map(item => ({
      id: String(item.id), emoji: String(item.emoji || '❔'), state: String(item.state || 'unseen'),
      label: CLAIM_LABELS[item.id] ? text(CLAIM_LABELS[item.id]) : String(item.label || item.id), chip: text(`state-${item.state || 'unseen'}`), value: String(item.value ?? ''),
      source: String(item.evidence?.source || ''), at: formatEvidenceTime(item.evidence?.at), detail: String(item.evidence?.detail || ''),
      url: typeof item.evidence?.url === 'string' && item.evidence.url.startsWith('https://') ? item.evidence.url : '',
    })),
  };
}

/**
 * The Status page: what the Status Hub sees from this app, one card per claim, each with an emoji state and the evidence
 * behind it (where it came from, when, what exactly, and a link where one exists). It shows evidence, never intent.
 */
export function mountStatus(host, { getStatus, translate = value => value, language = () => 'en' } = {}) {
  host.replaceChildren();
  const lang = typeof language === 'function' ? language : () => language;
  const text = key => { const pair = STATUS_COPY[key]; if (!pair) return key; const external = translate(pair[0]); return external !== pair[0] ? external : localized({en: pair[0], yue: pair[1]}, lang()); };
  const title = document.createElement('h2');
  const lead = document.createElement('p');
  const description = document.createElement('p'); description.setAttribute('role', 'status'); description.setAttribute('aria-live', 'polite');
  const refresh = withIcon(control('button', {type: 'button'}), 'refresh'); refresh.type = 'button'; refresh.id = 'status-refresh'; refresh.dataset.appearanceId = 'status-refresh';
  adoptPageSheet(host, 'status', STATUS_SHEET);
  const copy = document.createElement('div'); copy.className = 'm3-page-copy'; copy.append(title, lead, description);
  const hero = document.createElement('section'); hero.className = 'm3-page-hero'; hero.dataset.appearanceId = 'status-hero'; hero.append(iconTile('connection'), copy);
  const actions = document.createElement('div'); actions.className = 'actions'; actions.append(refresh);
  const list = document.createElement('ul'); list.className = 'status-claims'; list.dataset.appearanceId = 'status-claims';
  const page = document.createElement('div'); page.className = 'm3-page status-page'; page.append(hero, actions, list);
  host.append(page); let generation = 0, disposed = false, last = null;
  function labels() { title.textContent = text('title'); lead.textContent = text('lead'); refresh.textContent = text('refresh'); list.setAttribute('aria-label', text('claims')); }
  function draw(state) {
    labels();
    if (state && Array.isArray(state.claims)) {
      const view = statusCards(state, text);
      description.setAttribute('data-state', view.overall.state);
      description.textContent = `${view.overall.emoji} ${view.overall.label}${view.observed ? ` · ${text('observed')} ${view.observed}` : ''}`;
      list.replaceChildren(...view.cards.map(card => {
        const item = document.createElement('li'); item.className = 'status-claim'; item.dataset.state = card.state; item.dataset.claim = card.id; item.dataset.appearanceId = `status-claim-${card.id}`; item.tabIndex = 0;
        const head = document.createElement('div'); head.className = 'status-claim-head';
        const emoji = document.createElement('span'); emoji.className = 'status-claim-emoji'; emoji.setAttribute('aria-hidden', 'true'); emoji.textContent = card.emoji;
        const label = document.createElement('h3'); label.className = 'status-claim-label'; label.textContent = card.label;
        const chip = document.createElement('span'); chip.className = 'status-claim-chip'; chip.textContent = `${card.emoji} ${card.chip}`;
        head.append(emoji, label, chip);
        const value = document.createElement('p'); value.className = 'status-claim-value'; value.textContent = card.value;
        const evidence = document.createElement('dl'); evidence.className = 'status-evidence'; evidence.setAttribute('aria-label', text('evidence'));
        const row = (key, content) => { if (!content) return; const dt = document.createElement('dt'); dt.textContent = text(key); const dd = document.createElement('dd'); if (typeof content === 'string') dd.textContent = content; else dd.append(content); evidence.append(dt, dd); };
        row('source', card.source); row('when', card.at || text('never')); row('detail', card.detail);
        if (card.url) { const link = document.createElement('a'); link.href = card.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = text('openEvidence'); row('link', link); }
        item.append(head, value, evidence); return item;
      }));
      return;
    }
    list.replaceChildren();
    // An older main process answers with only configured/unavailable; that is still shown truthfully.
    description.setAttribute('data-state', state?.state === 'configured' ? 'configured' : 'unavailable');
    description.textContent = text(state?.state === 'configured' ? 'configured' : 'unavailable');
    if (state?.lastSuccessAt && !Number.isNaN(Date.parse(state.lastSuccessAt))) description.append(document.createTextNode(` ${text('lastAccepted')}: ${formatEvidenceTime(state.lastSuccessAt)}`));
  }
  async function update() {
    const request = ++generation; refresh.disabled = true; labels();
    try {
      const state = typeof getStatus === 'function' ? await getStatus() : {state: 'unavailable'};
      if (disposed || request !== generation) return;
      last = state; draw(state);
    } catch { if (!disposed && request === generation) { last = null; list.replaceChildren(); description.setAttribute('data-state', 'unavailable'); description.textContent = text('readFailed'); } }
    finally { if (!disposed && request === generation) refresh.disabled = false; }
  }
  refresh.addEventListener('click', update); update();
  return { refresh: update, refreshLabels() { if (last) draw(last); else labels(); }, destroy() { disposed = true; generation++; host.replaceChildren(); } };
}

/** Command palette entries for this page (the lead registers them with the shared palette). */
export const STATUS_COMMANDS = Object.freeze([
  {id: 'status.open', label: STATUS_COPY.title, destination: 'status'},
  {id: 'status.refresh', label: STATUS_COPY.refresh, destination: 'status', target: '#status-refresh'},
]);
