import { element, localized } from '../../../shared/surface/registry.js';
import { withIcon } from '../../icons.js';
import { signInSceneMarkup, signInSceneKind, codeTileParts } from './github-sign-in-art.js';

/** Wording for the guided GitHub sign-in. Pairs are [English, Cantonese]. */
export const GITHUB_SIGN_IN_COPY = {
  title: ['Cheap LFS: GitHub account', 'Cheap LFS：GitHub 帳戶'],
  intro: ['Cheap LFS keeps encrypted files as GitHub release files, up to 1.5 GB each. Sign in once here, then add a Cheap LFS location or mirror to an unlocked drive. The GitHub command-line tool on this computer shares this account.', 'Cheap LFS 將加密檔案存做 GitHub release 檔案，每個最多 1.5 GB。喺呢度登入一次，之後喺已解鎖嘅磁碟加入 Cheap LFS 位置或者鏡像。呢部電腦嘅 GitHub 指令工具會共用呢個帳戶。'],
  signIn: ['Sign in with GitHub', '用 GitHub 登入'], again: ['Sign in again', '重新登入'], change: ['Use another account', '用另一個帳戶'],
  cancel: ['Cancel sign-in', '取消登入'], open: ['Open GitHub', '開啟 GitHub'], copy: ['Copy code', '複製代碼'], refresh: ['Check again', '再檢查'],
  code: ['One-time code', '一次性代碼'], step: ['Copy the code, open GitHub, paste it there and approve. This page continues by itself.', '複製代碼，開啟 GitHub，喺嗰度貼上並批准，之後呢頁會自己繼續。'],
  idle: ['Checking the GitHub account on this computer.', '檢查緊呢部電腦嘅 GitHub 帳戶。'], starting: ['Asking GitHub for a code.', '向 GitHub 攞緊代碼。'],
  waiting: ['Waiting for your approval on GitHub until {time}.', '等緊你喺 GitHub 批准，直到 {time}。'], checking: ['Checking the new sign-in.', '檢查緊新嘅登入。'],
  'signed-in': ['Signed in as {account}.', '已登入為 {account}。'], 'signed-out': ['Not signed in to GitHub on this computer.', '呢部電腦未登入 GitHub。'],
  cancelled: ['Sign-in cancelled. Nothing changed.', '已取消登入，冇任何改變。'], failed: ['The sign-in did not finish. Nothing changed. Try again for a new code.', '登入未完成，冇任何改變，再試一次會有新代碼。'],
  unavailable: ['The GitHub account could not be checked.', '未能檢查 GitHub 帳戶。'],
  'reason-tool-missing': ['The bundled GitHub command-line tool is missing or changed. Reinstall the app, then check again.', '內置嘅 GitHub 指令工具唔見咗或者被改過，請重新安裝再檢查。'],
  'reason-check-failed': ['The GitHub command-line tool did not answer. Check your connection, then check again.', 'GitHub 指令工具冇回應，請檢查網絡再試。'],
  'reason-not-accepted': ['GitHub no longer accepts the saved sign-in. Sign in again.', 'GitHub 已經唔接受儲存咗嘅登入，請重新登入。'],
  'reason-expired': ['The code timed out. Sign in again for a new one.', '代碼已逾時，重新登入會有新代碼。'],
  'reason-not-finished': ['GitHub did not confirm the sign-in. Nothing changed. Try again for a new code.', 'GitHub 未確認登入，冇任何改變，再試一次會有新代碼。'],
  noUpload: ['This account is not allowed to write release files here. Sign in again to allow it.', '呢個帳戶未獲准寫入 release 檔案，請重新登入批准。'],
  copied: ['Code copied.', '已複製代碼。'], copyFailed: ['The code could not be copied. Select it and copy it by hand.', '複製唔到代碼，請自行選取複製。'], openFailed: ['The browser could not be opened. Go to github.com/login/device and enter the code.', '開唔到瀏覽器，請前往 github.com/login/device 輸入代碼。'],
  unsupported: ['GitHub sign-in is not available in this version.', '呢個版本未有 GitHub 登入。'],
  step1: ['Get a one-time code here.', '喺呢度攞一次性代碼。'], step2: ['Open GitHub in your browser and type the code.', '喺瀏覽器開啟 GitHub 並輸入代碼。'], step3: ['Come back. This page shows who is signed in.', '返嚟呢度，呢頁會顯示邊個已登入。'],
  account: ['GitHub account', 'GitHub 帳戶'], codeNote: ['The code is shown only here. It is never written to a file or a log.', '代碼只會喺呢度顯示，唔會寫入檔案或日誌。']
};
export const GITHUB_SIGN_IN_METHODS = ['githubSignInStatus', 'githubSignInStart', 'githubSignInCancel', 'githubSignInOpen'];
const STATES = ['idle', 'starting', 'waiting', 'checking', 'signed-in', 'signed-out', 'cancelled', 'failed', 'unavailable'];
const REASONS = ['tool-missing', 'check-failed', 'not-accepted', 'expired', 'not-finished'];

/** Only known values are shown. Anything else from the host is dropped. */
export function githubSignInView(value) {
  const state = STATES.includes(value?.state) ? value.state : 'unavailable';
  const account = state === 'signed-in' && /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(value.account ?? '') ? value.account : null;
  const code = state === 'waiting' && /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(value.code ?? '') ? value.code : null;
  const expiresAt = code && Number.isFinite(Date.parse(value.expiresAt ?? '')) ? value.expiresAt : null;
  return { state, account, code, expiresAt, reason: REASONS.includes(value?.reason) ? value.reason : null, canUpload: state === 'signed-in' ? value.canUpload ?? null : null };
}

export class GithubSignInPanel {
  constructor({ pollMs = 1500, clipboard = () => globalThis.navigator?.clipboard, setTimer = (run, ms) => setTimeout(run, ms), clearTimer = id => clearTimeout(id) } = {}) {
    Object.assign(this, { pollMs, clipboard, setTimer, clearTimer, services: {}, language: 'en', view: githubSignInView({ state: 'idle' }), notice: '', pending: false, disposed: false, timer: null });
    this.heading = element('h3', { id: 'github-sign-in-title', class: 'gh-eyebrow' }); this.intro = element('p', { class: 'meta gh-intro' }); this.status = element('p', { class: 'github-status', role: 'status', 'aria-live': 'polite' });
    this.codeLabel = element('span', { class: 'meta', id: 'github-code-label' }); this.code = element('output', { class: 'github-code', tabIndex: 0, 'aria-labelledby': 'github-code-label' }); this.step = element('p', { class: 'meta' });
    this.codeBox = element('div', { class: 'github-code-box' }, [this.codeLabel, this.code, this.step]);
    this.scene = element('div', { class: 'gh-scene' }); this.sceneKind = ''; this.eyebrow = element('span', { class: 'gh-eyebrow' }); this.account = element('span', { class: 'gh-account' });
    this.steps = element('ol', { class: 'gh-steps' }, [1, 2, 3].map(number => element('li', {}, [element('span', { text: String(number) }), element('p', { class: 'gh-step-text' })])));
    Array.from(this.steps.children).forEach((item, index) => item.style?.setProperty?.('--gh-i', String(index)));
    const button = (key, icon, tag = 'md-outlined-button') => { const node = withIcon(element(tag, { type: 'button', id: 'github-' + key }), icon); node.addEventListener('click', () => { if (!node.disabled) void this[key](); }); return node; };
    this.buttons = { signIn: button('signIn', 'key', 'md-filled-button'), copy: button('copy', 'copy', 'md-filled-tonal-button'), open: button('open', 'open', 'md-filled-button'), cancel: button('cancel', 'close'), refresh: button('refresh', 'sync', 'md-text-button') };
    this.root = element('section', { class: 'card github-card', 'aria-labelledby': 'github-sign-in-title' }, [this.scene, this.heading, this.status, this.account, this.steps, this.codeBox, element('div', { class: 'actions' }, Object.values(this.buttons)), this.intro]);
    this.render();
  }
  t(key, values = {}) { const [en, yue] = GITHUB_SIGN_IN_COPY[key]; return localized({ en, yue }, this.language === 'zh-HK' ? 'yue' : this.language).replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match); }
  available() { return GITHUB_SIGN_IN_METHODS.every(name => typeof this.services[name] === 'function'); }
  configure(services, language) { this.services = services; this.language = language; this.render(); if (this.available()) void this.refresh(); }
  setLanguage(language) { this.language = language; this.render(); }
  get busy() { return ['starting', 'waiting', 'checking'].includes(this.view.state); }
  async call(method) {
    if (this.disposed || !this.available()) return;
    this.pending = true; this.notice = ''; this.render();
    try { const value = await this.services[method](); if (!this.disposed) this.view = githubSignInView(value); }
    catch { if (!this.disposed) this.view = githubSignInView({ state: 'unavailable', reason: 'check-failed' }); }
    finally { this.pending = false; if (!this.disposed) { this.render(); this.schedule(); } }
  }
  schedule() { this.clearTimer(this.timer); this.timer = null; if (!this.disposed && this.busy) this.timer = this.setTimer(() => void this.call('githubSignInStatus'), this.pollMs); }
  signIn() { return this.busy ? undefined : this.call('githubSignInStart'); }
  cancel() { return this.call('githubSignInCancel'); }
  refresh() { return this.call('githubSignInStatus'); }
  async copy() {
    if (!this.view.code) return;
    try { await this.clipboard().writeText(this.view.code); this.notice = 'copied'; } catch { this.notice = 'copyFailed'; }
    this.render();
  }
  async open() { try { await this.services.githubSignInOpen(); } catch { this.notice = 'openFailed'; this.render(); } }
  render() {
    const { state, account, code, expiresAt, reason, canUpload } = this.view, ready = this.available();
    this.heading.textContent = this.t('title'); this.intro.textContent = this.t('intro');
    const time = expiresAt ? new Date(expiresAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
    const message = !ready ? this.t('unsupported') : reason ? this.t('reason-' + reason) : state === 'signed-in' && canUpload === false ? this.t('signed-in', { account }) + ' ' + this.t('noUpload') : this.t(state, { account: account ?? '', time });
    const full = this.notice ? `${message} ${this.t(this.notice)}` : message;
    if (this.status.textContent !== full) this.status.textContent = full;
    this.root.dataset.state = ready ? state : 'unavailable';
    this.codeBox.hidden = !code; this.codeLabel.textContent = this.t('code'); this.step.textContent = this.t('step');
    this.drawCode(code);
    const kind = signInSceneKind({ ready, state, reason, canUpload });
    if (kind !== this.sceneKind) { this.sceneKind = kind; this.scene.innerHTML = signInSceneMarkup(kind); }
    this.account.hidden = !(state === 'signed-in' && account); this.account.textContent = this.account.hidden ? '' : this.t('account') + ': ' + account;
    this.steps.hidden = !(ready && ['idle', 'signed-out', 'cancelled'].includes(state) && !reason);
    Array.from(this.steps.children).forEach((item, index) => { const line = item.children?.[1]; if (line) line.textContent = this.t('step' + (index + 1)); });
    const label = { signIn: state === 'signed-in' ? (canUpload === false ? 'again' : 'change') : reason === 'not-accepted' || state === 'failed' ? 'again' : 'signIn' };
    for (const [key, node] of Object.entries(this.buttons)) { const text = this.t(label[key] || key); if (node.dataset.label !== text) { node.dataset.label = text; node.textContent = text; } }
    this.buttons.signIn.hidden = this.busy; this.buttons.signIn.disabled = !ready || this.pending || reason === 'tool-missing';
    this.buttons.copy.hidden = this.buttons.open.hidden = !code; this.buttons.cancel.hidden = !this.busy; this.buttons.refresh.hidden = this.busy; this.buttons.refresh.disabled = !ready || this.pending;
    try { this.onChange?.(this.view); } catch { /* a listener never breaks the card */ }
  }
  /** The code as drawn tiles. The output keeps the whole code as its accessible name. */
  drawCode(code) {
    if (this.drawn === (code ?? '')) return;
    this.drawn = code ?? '';
    const parts = codeTileParts(code);
    this.code.replaceChildren(...parts.map(part => {
      const node = part.dash ? element('i', { class: 'gh-dash', 'aria-hidden': 'true' }) : element('span', { class: 'gh-tile', text: part.char, 'aria-hidden': 'true' });
      node.style?.setProperty?.('--gh-i', String(part.index)); return node;
    }));
    if (code) this.code.setAttribute('aria-label', code); else this.code.removeAttribute?.('aria-label');
  }
  destroy() { this.disposed = true; this.clearTimer(this.timer); if (this.busy) Promise.resolve(this.services.githubSignInCancel?.()).catch(() => {}); this.root.remove(); }
}
