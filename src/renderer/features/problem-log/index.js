import {localized} from '../../../shared/surface/registry.js';
import {adoptPageSheet, PAGE_SHEET_BASE} from '../status/page-sheet.js';
import {GithubSignInPanel} from '../split-storage/github-sign-in-panel.js';
import {GITHUB_SIGN_IN_STYLE} from '../split-storage/github-sign-in-style.js';
import {PROBLEM_LOG_COPY} from './copy.js';

const SHEET = PAGE_SHEET_BASE + `
.plog-page{max-inline-size:1100px}
.plog-steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:16px}
.plog-card{display:grid;gap:12px;align-content:start;padding:20px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container-low)}
.plog-card h3{margin:0;font-size:1.125rem}
.plog-card.plog-send{grid-column:1/-1}
.plog-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.plog-row md-outlined-text-field{flex:1 1 220px}
.plog-note{margin:0;color:var(--md-sys-color-on-surface-variant)}
.plog-state{margin:0;padding:12px 16px;border-radius:18px;background:var(--md-sys-color-surface-container)}
.plog-state[data-tone=paused]{background:color-mix(in srgb,var(--md-sys-color-error) 14%,var(--md-sys-color-surface-container))}
.plog-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.plog-list li{display:grid;gap:2px;padding:12px 16px;border-radius:18px;background:var(--md-sys-color-surface-container)}
.plog-list code{font-weight:600}
.plog-time{font-size:.8125rem;color:var(--md-sys-color-on-surface-variant);font-variant-numeric:tabular-nums}
.plog-switch{display:flex;gap:12px;align-items:center}
`;
const SIGN_IN_SHEET = ':host{display:block;min-width:0}.actions{display:flex;flex-wrap:wrap;gap:8px}[hidden]{display:none!important}' + GITHUB_SIGN_IN_STYLE + '.github-card{padding:0;background:none;gap:8px;justify-items:start;text-align:start}.github-card .gh-scene,.github-card .gh-eyebrow,.github-card .gh-intro{display:none}';

/**
 * The private problem log page: sign in to GitHub with the bundled command-line tool, choose or create a private
 * repository, turn on automatic sending as a separate choice, and see exactly what the next batch holds, how many
 * problems wait, when the next send runs and when the last one was confirmed. Clearing and stopping ask once more.
 */
export function mountProblemLog(host, {request, subscribe = null, language = () => 'en'} = {}) {
  if (typeof request !== 'function') throw new Error('The problem log host is required.');
  host.replaceChildren(); adoptPageSheet(host, 'problem-log', SHEET);
  const lang = typeof language === 'function' ? language : () => language;
  const text = (key, values = {}) => { const [en, yue] = PROBLEM_LOG_COPY[key]; let out = localized({en, yue}, lang()); for (const [k, v] of Object.entries(values)) out = out.replaceAll(`{${k}}`, String(v)); return out; };
  const el = (tag, cls, content) => { const node = document.createElement(tag); if (cls) node.className = cls; if (content !== undefined) node.textContent = content; return node; };
  const button = (tag, id, onClick) => { const node = el(tag); node.id = `plog-${id}`; node.type = 'button'; node.addEventListener('click', () => { if (!node.disabled) onClick(); }); return node; };
  const when = value => { const time = typeof value === 'number' ? value : Date.parse(value); return Number.isFinite(time) ? new Date(time).toLocaleString(lang() === 'yue' ? 'zh-HK' : undefined) : ''; };
  let view = null, armed = null, message = '', disposed = false;

  const page = el('div', 'm3-page plog-page'); const heading = el('h2'); const intro = el('p', 'plog-note');
  const signInCard = el('section', 'plog-card'); const signInTitle = el('h3'); const signIn = new GithubSignInPanel();
  signIn.configure({githubSignInStatus: () => request('signInStatus'), githubSignInStart: () => request('signInStart'), githubSignInCancel: () => request('signInCancel'), githubSignInOpen: () => request('signInOpen')}, lang());
  const signInHost = el('div'); const signInShadow = signInHost.attachShadow({mode: 'open'});
  if (typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in signInShadow) { const sheet = new CSSStyleSheet(); sheet.replaceSync(SIGN_IN_SHEET); signInShadow.adoptedStyleSheets = [sheet]; }
  signInShadow.append(signIn.root);
  signInCard.append(signInTitle, signInHost);
  const destCard = el('section', 'plog-card'); const destTitle = el('h3'); const destState = el('p', 'plog-state');
  const createField = el('md-outlined-text-field'); createField.value = 'problem-log';
  const useField = el('md-outlined-text-field');
  const createButton = button('md-filled-button', 'create', () => act(() => request('createRepository', {name: String(createField.value || '').trim()})));
  const useButton = button('md-outlined-button', 'use', () => act(() => request('useRepository', {fullName: String(useField.value || '').trim()})));
  const forgetButton = button('md-text-button', 'forget', () => confirmOr('forget', () => request('forget', {confirmed: true})));
  destCard.append(destTitle, destState, el('div', 'plog-row'), el('div', 'plog-row'), forgetButton);
  destCard.children[2].append(createField, createButton); destCard.children[3].append(useField, useButton);
  const sendCard = el('section', 'plog-card plog-send'); const sendTitle = el('h3');
  const autoSwitch = el('md-switch'); autoSwitch.id = 'plog-automatic'; const autoLabel = el('span'); autoLabel.id = 'plog-automatic-label'; autoSwitch.setAttribute('aria-labelledby', 'plog-automatic-label');
  autoSwitch.addEventListener('change', () => act(() => request('setAutomatic', {enabled: autoSwitch.selected === true})));
  const switchRow = el('div', 'plog-switch'); switchRow.append(autoSwitch, autoLabel);
  const state = el('p', 'plog-state'); state.setAttribute('role', 'status'); state.setAttribute('aria-live', 'polite');
  const counts = el('p', 'plog-note'); const times = el('p', 'plog-time');
  const sendButton = button('md-filled-button', 'send', () => act(() => request('retry')));
  sendButton.dataset.mainAction = 'true';
  const pauseButton = button('md-outlined-button', 'pause', () => act(() => request(view?.paused ? 'resume' : 'pause')));
  const clearButton = button('md-text-button', 'clear', () => confirmOr('clear', () => request('clear', {confirmed: true})));
  const cancelButton = button('md-text-button', 'cancel', () => { armed = null; render(); });
  const actions = el('div', 'plog-row'); actions.append(sendButton, pauseButton, clearButton, cancelButton);
  const previewTitle = el('h3'); const list = el('ul', 'plog-list');
  sendCard.append(sendTitle, switchRow, state, counts, times, actions, previewTitle, list);
  const steps = el('div', 'plog-steps'); steps.append(signInCard, destCard, sendCard);
  page.append(heading, intro, steps); host.append(page);

  function confirmOr(key, work) { if (armed === key) { armed = null; return act(work); } armed = key; render(); }
  async function act(work) {
    message = '';
    try { view = await work(); message = text('done'); }
    catch (error) { message = text('failed', {reason: String(error?.message || error).replace(/^Error:\s*/, '')}); }
    if (!disposed) render();
  }
  function render() {
    heading.textContent = text('title'); intro.textContent = text('intro');
    signInTitle.textContent = text('step1'); destTitle.textContent = text('step2'); sendTitle.textContent = text('step3');
    createField.label = text('createLabel'); useField.label = text('useLabel');
    createButton.textContent = text('create'); useButton.textContent = text('use');
    const destination = view?.destination;
    destState.textContent = destination ? text('destination', {name: destination.fullName, owner: destination.ownerLogin}) : text('noDestination');
    forgetButton.hidden = !destination; forgetButton.textContent = text(armed === 'forget' ? 'forgetConfirm' : 'forget');
    autoLabel.textContent = text('automatic'); autoSwitch.selected = view?.automatic === true; autoSwitch.disabled = !destination;
    if (!destination) autoSwitch.dataset.disabledReason = text('needDestination'); else delete autoSwitch.dataset.disabledReason;
    const paused = view?.paused;
    state.dataset.tone = paused ? 'paused' : 'ok';
    state.textContent = [paused ? text(PROBLEM_LOG_COPY[paused] ? paused : 'unavailable') : !destination ? text('off') : view?.automatic ? text('automaticOn') : text('automaticOff'), message].filter(Boolean).join(' ');
    counts.textContent = [text('queued', {count: view?.queued ?? 0, groups: view?.groups ?? 0}), view?.inflight ? text('inflight') : ''].filter(Boolean).join(' ');
    times.textContent = [view?.automatic && view?.nextAttempt ? text('next', {time: when(view.nextAttempt)}) : '', view?.lastConfirmed ? text('last', {time: when(view.lastConfirmed.at)}) : text('never')].filter(Boolean).join(' · ');
    const waiting = (view?.queued ?? 0) > 0 || Boolean(view?.inflight);
    sendButton.textContent = text('sendNow'); sendButton.disabled = !destination || Boolean(paused) || !waiting || view?.sending === true;
    if (sendButton.disabled) sendButton.dataset.disabledReason = text(!destination ? 'needDestination' : paused ? (PROBLEM_LOG_COPY[paused] ? paused : 'unavailable') : 'nothingWaiting'); else delete sendButton.dataset.disabledReason;
    pauseButton.textContent = text(paused ? 'resume' : 'pause'); pauseButton.disabled = !destination;
    if (!destination) pauseButton.dataset.disabledReason = text('needDestination'); else delete pauseButton.dataset.disabledReason;
    clearButton.textContent = text(armed === 'clear' ? 'clearConfirm' : 'clear'); clearButton.disabled = !waiting;
    if (!waiting) clearButton.dataset.disabledReason = text('nothingWaiting'); else delete clearButton.dataset.disabledReason;
    cancelButton.textContent = text('cancel'); cancelButton.hidden = !armed;
    previewTitle.textContent = text('preview');
    const rows = view?.preview || [];
    list.replaceChildren(...(rows.length ? rows.map(row => { const item = el('li'); const head = el('span'); const code = el('code', '', `${row.category} · ${row.code}`); head.append(code, document.createTextNode(` · ${row.version} · ${text('count', {count: row.count})}`)); item.append(head, el('span', 'plog-time', text('seen', {first: when(row.first), last: when(row.last)}))); return item; }) : [el('li', 'plog-note', text('previewEmpty'))]));
    signIn.setLanguage(lang());
  }
  const stop = typeof subscribe === 'function' ? subscribe(event => { if (event?.type === 'state' && event.state) { view = event.state; render(); } }) : null;
  render(); void act(() => request('status')).then(() => { message = ''; if (!disposed) render(); });
  return {
    refresh: () => act(() => request('status')),
    setLanguage: () => render(),
    destroy() { disposed = true; signIn.disposed = true; if (typeof stop === 'function') stop(); }
  };
}
