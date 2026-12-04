// The app-wide, non-blocking "update ready" banner, in the manner of a browser's own updater: once an update has been
// checked against its feed hashes and staged, a persistent banner names the exact version, links to its release notes,
// says plainly that the package is unsigned, and offers Restart to install update and Later. Later folds the banner into
// a small chip that stays visible; nothing restarts unless the person chooses it, and never over unsaved work.
// An update failure is shown here too, in words, never hidden behind a spinner.
import {localized} from '../../../shared/surface/registry.js';

export const READY_COPY = Object.freeze({
  readyTitle: ['Update ready: version {version}', '更新準備好：版本 {version}'],
  readyBody: ['It has been downloaded and checked against the published hashes. It installs when you restart the app.', '已經下載，並同發佈嘅雜湊值核對過。重新啟動應用程式就會安裝。'],
  readyUnsigned: ['This package is unsigned. Windows may warn about an unknown publisher; the hash check proves it matches the release, not who made it.', '呢個套件冇簽署。Windows 可能會警告發行者不明；雜湊核對只證明佢同發佈版本一樣，唔證明係邊個整。'],
  readyNotes: ['What is new in {version}', '{version} 有乜新嘢'],
  readyRestart: ['Restart to install update', '重新啟動以安裝更新'],
  readyLater: ['Later', '稍後'],
  readyChip: ['Update {version} ready', '更新 {version} 準備好'],
  readyBusy: ['Finish the work that is running first. The update waits.', '請先完成進行緊嘅工作，更新會等你。'],
  readyUnsaved: ['Save or close these first, so nothing is lost: {items}', '請先儲存或者關閉呢啲，免得有嘢冇咗：{items}'],
  readyRecheck: ['Check again', '再檢查'],
  readyRestarting: ['Restarting to install…', '重新啟動緊以安裝…'],
  failedTitle: ['The update could not be prepared', '未能準備更新'],
  failedBody: ['Reason: {reason}. The app keeps working on the installed version. You can check again from Settings or the command palette.', '原因：{reason}。應用程式會繼續用而家安裝咗嘅版本。你可以喺設定或者指令選擇區再檢查。'],
  failedRetry: ['Check for updates', '檢查更新'],
  dismiss: ['Dismiss', '關閉'],
});

/** Pure: what the banner shows for an updater snapshot, the version deferred with Later, and the unsaved-work list. */
export function readyBannerModel(snapshot, {deferredVersion = '', unsaved = [], dismissedFailure = ''} = {}) {
  const s = snapshot && typeof snapshot === 'object' ? snapshot : {};
  if (s.state === 'ready' && typeof s.update?.version === 'string') {
    const version = s.update.version;
    const notes = typeof s.update.releaseUrl === 'string' && s.update.releaseUrl.startsWith('https://github.com/') ? s.update.releaseUrl : '';
    const work = s.activeWork === true || s.busy === true;
    const blockers = Array.isArray(unsaved) ? unsaved.map(String).filter(Boolean) : [];
    return {kind: deferredVersion === version ? 'chip' : 'ready', version, notes, unsigned: s.unsigned !== false || s.update.unsigned !== false,
      canRestart: !work && !blockers.length && s.desktopAvailable !== false && s.canInstall !== false, busy: work, unsaved: blockers};
  }
  if (s.state === 'failed') {
    const reason = String(s.reason || 'unknown');
    return dismissedFailure === reason ? {kind: 'none'} : {kind: 'failed', reason};
  }
  return {kind: 'none'};
}

/**
 * @param host the app-wide banner slot (above the workspace, below the title bar)
 * @param services.subscribe(listener) updater events; returns an unsubscribe function
 * @param services.request(action) the updater's 'status', 'check' and 'install' actions
 * @param services.unsaved() resolves to the names of open items with unsaved changes (empty when none)
 * @param services.openNotes(url) opens a release-notes link through the app's external-link route
 */
export function mountReadyBanner(host, {services = {}, translate = value => value, language = () => 'en', storage = globalThis.localStorage} = {}) {
  const doc = host.ownerDocument || globalThis.document;
  const lang = typeof language === 'function' ? language : () => language;
  const t = (key, values = {}) => { const [en, yue] = READY_COPY[key]; const external = translate(en); const base = external !== en ? external : localized({en, yue}, lang()); return Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), base); };
  const KEY = 'mfe.update.later.v1';
  let snapshot = null, unsaved = [], dismissedFailure = '', restarting = false, disposed = false;
  let deferred = ''; try { deferred = storage?.getItem?.(KEY) || ''; } catch { deferred = ''; }
  const make = (tag, attrs = {}, children = []) => { const node = doc.createElement(tag); for (const [key, value] of Object.entries(attrs)) { if (key === 'text') node.textContent = value; else if (key === 'class') node.className = value; else if (key.startsWith('on')) node.addEventListener(key.slice(2), value); else node.setAttribute(key, value); } node.append(...children); return node; };
  const root = make('section', {class: 'update-ready-banner', role: 'region', 'data-appearance-id': 'update-ready-banner'});
  const live = make('p', {class: 'update-ready-live', role: 'status', 'aria-live': 'polite'});
  host.append(root, live);

  async function refreshUnsaved() { try { const list = await services.unsaved?.(); unsaved = Array.isArray(list) ? list : []; } catch { unsaved = []; } }
  async function restart() {
    await refreshUnsaved();
    const view = readyBannerModel(snapshot, {deferredVersion: deferred, unsaved});
    if (!view.canRestart || restarting) { draw(); return; }
    restarting = true; draw();
    try { const result = await services.request?.('install'); if (result && typeof result === 'object') snapshot = result; }
    catch (error) { snapshot = {...snapshot, state: 'failed', reason: String(error?.message || 'INSTALL_FAILED')}; }
    finally { restarting = false; if (!disposed) draw(); }
  }
  function later() { deferred = snapshot?.update?.version || ''; try { storage?.setItem?.(KEY, deferred); } catch { /* Later still applies to this session */ } draw(); live.textContent = t('readyChip', {version: deferred}); }
  function draw() {
    const view = readyBannerModel(snapshot, {deferredVersion: deferred, unsaved, dismissedFailure});
    root.dataset.kind = view.kind; root.hidden = view.kind === 'none';
    if (view.kind === 'none') { root.replaceChildren(); return; }
    if (view.kind === 'chip') {
      const chip = make('md-assist-chip', {label: t('readyChip', {version: view.version}), 'data-appearance-id': 'update-ready-chip', onclick: () => { deferred = ''; try { storage?.removeItem?.(KEY); } catch { /* ignore */ } draw(); }});
      root.setAttribute('aria-label', t('readyChip', {version: view.version})); root.replaceChildren(chip); return;
    }
    if (view.kind === 'failed') {
      root.setAttribute('aria-label', t('failedTitle'));
      root.replaceChildren(make('h2', {text: t('failedTitle')}), make('p', {text: t('failedBody', {reason: view.reason})}),
        make('div', {class: 'update-ready-actions'}, [make('md-filled-tonal-button', {text: t('failedRetry'), onclick: async () => { try { const next = await services.request?.('check'); if (next) snapshot = next; } catch { /* the failure stays shown */ } draw(); }}),
          make('md-text-button', {text: t('dismiss'), onclick: () => { dismissedFailure = view.reason; draw(); }})]));
      return;
    }
    root.setAttribute('aria-label', t('readyTitle', {version: view.version}));
    const parts = [make('h2', {text: t('readyTitle', {version: view.version})}), make('p', {text: t('readyBody')})];
    if (view.unsigned) parts.push(make('p', {class: 'update-ready-unsigned', text: t('readyUnsigned')}));
    if (view.notes) parts.push(make('a', {href: view.notes, target: '_blank', rel: 'noopener noreferrer', text: t('readyNotes', {version: view.version}), onclick: event => { if (services.openNotes) { event.preventDefault(); services.openNotes(view.notes); } }}));
    if (view.busy) parts.push(make('p', {class: 'update-ready-block', text: t('readyBusy')}));
    if (view.unsaved.length) parts.push(make('p', {class: 'update-ready-block', text: t('readyUnsaved', {items: view.unsaved.join(', ')})}));
    const restartButton = make('md-filled-button', {text: restarting ? t('readyRestarting') : t('readyRestart'), 'data-appearance-id': 'update-ready-restart', onclick: () => void restart()});
    restartButton.disabled = !view.canRestart || restarting;
    const actions = [restartButton, make('md-outlined-button', {text: t('readyLater'), onclick: later})];
    if (view.unsaved.length || view.busy) actions.push(make('md-text-button', {text: t('readyRecheck'), onclick: async () => { await refreshUnsaved(); try { const next = await services.request?.('status'); if (next) snapshot = next; } catch { /* keep the last snapshot */ } draw(); }}));
    parts.push(make('div', {class: 'update-ready-actions'}, actions));
    root.replaceChildren(...parts);
  }
  function update(next) {
    if (disposed || !next || typeof next !== 'object' || typeof next.state !== 'string') return;
    const before = snapshot?.state;
    snapshot = next;
    if (next.state === 'ready' && before !== 'ready') { live.textContent = t('readyTitle', {version: next.update?.version || ''}); void refreshUnsaved().then(draw); }
    if (next.state === 'failed' && before !== 'failed') live.textContent = t('failedTitle');
    draw();
  }
  const stop = services.subscribe?.(event => update(event?.snapshot || event));
  Promise.resolve(services.request?.('status')).then(update).catch(() => {});
  draw();
  return {update, restart, later, refreshLabels: draw, get view() { return readyBannerModel(snapshot, {deferredVersion: deferred, unsaved, dismissedFailure}); }, destroy() { disposed = true; stop?.(); root.remove(); live.remove(); }};
}

/** The banner's look, adopted by the lead into the shell's sheet (light DOM). */
export const READY_BANNER_STYLE = `
.update-ready-banner{display:grid;gap:8px;margin:8px 12px;padding:16px 20px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container);animation:update-ready-in var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}
.update-ready-banner[hidden]{display:none}
.update-ready-banner[data-kind=failed]{background:var(--md-sys-color-error-container);color:var(--md-sys-color-on-error-container)}
.update-ready-banner[data-kind=chip]{justify-self:end;padding:0;background:none}
.update-ready-banner h2{margin:0;font-size:1.125rem;font-weight:600}
.update-ready-banner p{margin:0;font-size:.875rem}
.update-ready-banner a{color:inherit;font-weight:600}
.update-ready-banner a:focus-visible{outline:3px solid var(--md-sys-color-secondary);outline-offset:2px}
.update-ready-unsigned{padding:8px 12px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-tertiary-container);color:var(--md-sys-color-on-tertiary-container)}
.update-ready-block{font-weight:600}
.update-ready-actions{display:flex;flex-wrap:wrap;gap:8px}
.update-ready-actions>*{min-block-size:48px;--md-filled-button-container-shape:var(--shape-corner-full,999px);--md-outlined-button-container-shape:var(--shape-corner-full,999px)}
.update-ready-live{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@keyframes update-ready-in{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.update-ready-banner{animation:none!important;transition:none!important}}
:root:is([data-motion=off],[data-motion=reduced],[data-low-stimulation=true]) .update-ready-banner{animation:none!important;transition:none!important}
@media(forced-colors:active){.update-ready-banner{border:1px solid CanvasText}}`;

/** Palette entries: Check for updates works from anywhere. */
export const UPDATE_COMMANDS = Object.freeze([{id: 'updates.check', label: ['Check for updates', '檢查更新'], action: 'check'}]);
