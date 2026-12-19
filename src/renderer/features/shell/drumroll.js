// The GitHub Actions disabled drumroll: when GitHub says Actions is turned off for an account, an organization or a
// repository, the window dims, a drum rolls faster for about 2.5 seconds, a cymbal flashes, and a glass card reveals
// which account it is, with GitHub's exact message and the ways to recover. The same unchanged state reopens the card
// without a second roll. Reduced motion, Low stimulation and motion off skip straight to the card.
import {disabledStateKey} from '../../../shared/actions-disabled.js';

export const DRUMROLL_COPY = Object.freeze({
  drumroll: ['Drumroll please', '打鼓預備'],
  disabledFor: ['GitHub Actions is disabled for', 'GitHub Actions 已經停用咗喺'],
  unverified: ['Account unverified', '帳戶未確認'],
  user: ['User', '用戶'], organization: ['Organization', '機構'], repository: ['Repository', '儲存庫'], enterprise: ['Enterprise', '企業'],
  doing: ['While working on {repository}, step {stage}, at {time}.', '處理 {repository} 嘅「{stage}」步驟時，喺 {time}。'],
  settings: ['Open Actions settings', '打開 Actions 設定'],
  retry: ['Retry', '再試'], copy: ['Copy details', '複製詳情'], close: ['Close', '關閉'],
});

export function settingsUrl(info) {
  const account = String(info?.account || '');
  if (info?.scope === 'repository' && /^[\w.-]+\/[\w.-]+$/.test(account)) return `https://github.com/${account}/settings/actions`;
  if (info?.scope === 'organization' && /^[\w.-]+$/.test(account)) return `https://github.com/organizations/${account}/settings/actions`;
  return 'https://github.com/settings/profile';
}

/** True when the drum should roll for this state: a new state rolls, an unchanged one only reopens the card. */
export function shouldRoll(info, seen, {reducedMotion = false} = {}) { return !reducedMotion && !seen.has(disabledStateKey(info)); }

export function createDrumroll({doc = document, language = () => 'en', openExternal = () => {}, copyText = () => {}, reducedMotion = () => false} = {}) {
  const seen = new Set();
  const say = key => { const pair = DRUMROLL_COPY[key]; return language() === 'yue' ? pair[1] : pair[0]; };
  let layer = null, returnFocus = null;
  function close() { layer?.remove(); layer = null; doc.removeEventListener('keydown', onKey, true); returnFocus?.focus?.(); }
  function onKey(event) { if (event.key === 'Escape') { event.preventDefault(); close(); } }
  function card(info, onRetry) {
    const box = doc.createElement('section'); box.className = 'drumroll-card'; box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-modal', 'true');
    const account = info.account || say('unverified');
    box.setAttribute('aria-label', `${say('disabledFor')} ${account}`);
    const chip = doc.createElement('span'); chip.className = 'drumroll-chip'; chip.textContent = `HTTP ${info.status || 422} · ${say(info.scope) || info.scope}`;
    const lead = doc.createElement('span'); lead.className = 'drumroll-lead'; lead.textContent = say('disabledFor');
    const name = doc.createElement('h2'); name.className = 'drumroll-name'; name.textContent = account;
    const quote = doc.createElement('pre'); quote.className = 'drumroll-quote'; quote.textContent = info.message;
    const doing = doc.createElement('p'); doing.className = 'drumroll-doing';
    if (info.doing?.repository) doing.textContent = say('doing').replace('{repository}', info.doing.repository).replace('{stage}', info.doing.stage || '?').replace('{time}', new Date(info.doing.at || Date.now()).toLocaleTimeString());
    const actions = doc.createElement('div'); actions.className = 'drumroll-actions';
    const settings = doc.createElement('md-filled-button'); settings.textContent = say('settings'); settings.dataset.mainAction = ''; settings.addEventListener('click', () => openExternal(settingsUrl(info)));
    const retry = doc.createElement('md-outlined-button'); retry.textContent = say('retry'); retry.addEventListener('click', () => { close(); onRetry?.(); }); if (!onRetry) retry.hidden = true;
    const copy = doc.createElement('md-outlined-button'); copy.textContent = say('copy'); copy.addEventListener('click', () => copyText([`${say('disabledFor')} ${account} (${info.scope})`, `HTTP ${info.status || 422}: ${info.message}`, doing.textContent].filter(Boolean).join('\n')));
    const shut = doc.createElement('md-icon-button'); shut.className = 'drumroll-close'; shut.setAttribute('aria-label', say('close')); shut.textContent = '×'; shut.addEventListener('click', close);
    actions.append(settings, retry, copy);
    box.append(shut, chip, lead, name, quote, doing, actions);
    return box;
  }
  /** Shows the drumroll for one disabled state. Returns 'rolled' or 'card'. */
  function show(info, {onRetry} = {}) {
    if (!info) return null;
    close(); returnFocus = doc.activeElement;
    const roll = shouldRoll(info, seen, {reducedMotion: reducedMotion()});
    seen.add(disabledStateKey(info));
    layer = doc.createElement('div'); layer.className = 'drumroll-layer'; layer.dataset.phase = roll ? 'roll' : 'reveal';
    const stage = doc.createElement('div'); stage.className = 'drumroll-stage'; stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML = '<svg viewBox="0 0 220 200" class="drumroll-drum"><ellipse cx="110" cy="90" rx="90" ry="26" fill="#FFD59A"/><rect x="20" y="90" width="180" height="70" fill="#B04A4A"/><ellipse cx="110" cy="160" rx="90" ry="26" fill="#7A2E2E"/><path d="M40 98l20 56M80 112l10 50M130 112l-10 50M180 98l-20 56" stroke="#FFD59A" stroke-width="4"/><line class="drumroll-stick left" x1="40" y1="10" x2="95" y2="80" stroke="#E8D3B0" stroke-width="8" stroke-linecap="round"/><line class="drumroll-stick right" x1="180" y1="10" x2="125" y2="80" stroke="#E8D3B0" stroke-width="8" stroke-linecap="round"/></svg>';
    const words = doc.createElement('span'); words.className = 'drumroll-words'; words.textContent = say('drumroll'); stage.append(words);
    const reveal = card(info, onRetry);
    layer.append(stage, reveal); doc.body.append(layer);
    doc.addEventListener('keydown', onKey, true);
    const settle = () => { if (!layer) return; layer.dataset.phase = 'reveal'; reveal.querySelector('md-filled-button')?.focus?.(); };
    if (roll) setTimeout(settle, 2600); else settle();
    return roll ? 'rolled' : 'card';
  }
  return {show, close, seen};
}
