import { SurfaceElement, element, localized, register } from '../../../shared/surface/registry.js';
/** A filled Material Symbols mark for a step or task state. */
const stateMark = name => { try { const svg = icon(name, { filled: true }); svg.setAttribute('class', 'icon state-mark'); return svg; } catch { return ''; } };
/** The close symbol, or nothing where no document can draw it (the button keeps its accessible name). */
const closeIcon = () => { try { return [icon('close')]; } catch { return []; } };
import { RegistryLoginPanel } from '../storage-maintenance/registry-login-panel.js';
import { registryLoginText } from '../storage-maintenance/registry-login-text.js';
import { createInfoIconController } from '../../../shared/surface/info-icon-controller.js';
let infoIconFactory = createInfoIconController;
/** Lets a test replace the information icon mounting, which needs a real document. */
export const setInfoIconFactory = factory => { infoIconFactory = factory; };
import { HUB_DRIVE_INFO_ICON_INVENTORY } from '../../../shared/local-ux/info-icon-docker-hub-drive.js';
import { HUB_DRIVE_COPY } from './copy.js';
import { renderDriveArt } from '../../../shared/drive-art.js';
import './picker.js';
import { icon, withKeyIcon } from '../../icons.js';
import { runCreateFlow, runOpenFlow, validateNewDrive, validateOpenDrive, suggestedRepository, errorKey, unlockFailure, normalizeDriveName, formatBytes, formatTime, fill, CREATE_STEPS, OPEN_STEPS, RESTORE_PHASES, restoreView, formatCount, formatDuration } from './model.js';

const PHASE_KEYS = Object.freeze({ reading: 'phaseReading', downloading: 'phaseDownloading', checking: 'phaseChecking', writing: 'phaseWriting' });
const KIND_KEYS = Object.freeze({ parts: 'kindParts', commits: 'kindCommits', activity: 'kindActivity', description: 'kindDescription' });

const STYLE = `
dialog{box-sizing:border-box;width:auto;max-width:min(1040px,calc(100vw - 32px));max-height:calc(100dvh - 32px);margin:auto;padding:24px 28px 20px;border:1px solid color-mix(in srgb,CanvasText 18%,transparent);border-radius:28px;background:color-mix(in srgb,Canvas 92%,CanvasText);color:var(--md-sys-color-on-surface,CanvasText);box-shadow:0 24px 70px rgba(0,0,0,.42);overflow:hidden}
dialog:not([open]){display:none}
dialog[open]{display:block}
dialog::backdrop{background:rgba(0,0,0,.48)}
.frame{display:grid;grid-template-columns:240px minmax(0,1fr);gap:20px;animation:frame-in var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both;min-width:min(900px,92vw);max-width:96vw;min-height:520px}
.frame.direct{grid-template-columns:minmax(0,1fr);min-width:min(640px,92vw);min-height:0}
.steps{margin:0;padding:12px 8px;list-style:none;display:flex;flex-direction:column;gap:4px;background:var(--md-sys-color-surface-container-low);border-radius:var(--shape-corner-large,16px)}
.steps li{padding:10px 12px;border-radius:var(--shape-corner-medium,12px);color:var(--md-sys-color-on-surface-variant)}
.steps li[aria-current=step]{background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container);font-weight:700}
.steps li[data-done=true]{color:var(--md-sys-color-on-tertiary-container)}
.body{padding:4px 12px 4px 18px;display:grid;gap:14px;align-content:start;min-width:0;max-height:70vh;overflow:auto}
h2,h3,p{margin:0;overflow-wrap:anywhere}
.head{display:flex;align-items:center;gap:12px}.head h2{flex:1;font-size:24px}
.pill{display:inline-flex;align-items:center;min-height:28px;padding:0 12px;border-radius:var(--shape-corner-full,999px);font-size:12px;font-weight:600;background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container)}
.choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px}
md-list-item.choice{min-height:64px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:12px}
.ok{padding:12px 16px;background:var(--md-sys-color-tertiary-container);color:var(--md-sys-color-on-tertiary-container);font-weight:600}
.warn{padding:12px 16px;background:var(--md-sys-color-tertiary-container);color:var(--md-sys-color-on-tertiary-container);line-height:1.5}
.note{padding:12px 16px;background:var(--md-sys-color-surface-container);line-height:1.5}
.bad{padding:14px 16px;background:var(--md-sys-color-error-container);color:var(--md-sys-color-on-error-container);display:grid;gap:6px}
.path{font-family:var(--mfe-mono,ui-monospace,monospace);font-size:12px;user-select:text;overflow-wrap:anywhere}
.tasks{margin:0;padding:0;list-style:none;display:grid;gap:8px}
.tasks li{display:flex;align-items:center;gap:12px;padding:12px 16px;background:var(--md-sys-color-surface-container);transition:background-color var(--motion-medium,400ms) var(--motion-emphasized),color var(--motion-medium,400ms) var(--motion-emphasized)}
.tasks li[data-state=working]::before{content:'';flex:none;inline-size:10px;block-size:10px;border-radius:var(--shape-corner-full,999px);background:currentColor;animation:pulse calc(var(--motion-medium,400ms) * 2) ease-in-out infinite alternate}
.tasks li[data-state=done]{background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container,inherit)}
.tasks li[data-state=working]{background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container,inherit)}
.tasks li[data-state=paused]{background:var(--md-sys-color-tertiary-container);color:var(--md-sys-color-on-tertiary-container,inherit)}
.tasks li[data-state=failed]{background:var(--md-sys-color-error-container);color:var(--md-sys-color-on-error-container,inherit)}
.tasks b{flex:1}
.task-mark{flex:none;display:grid;place-items:center;inline-size:20px;block-size:20px}.task-mark:empty{display:none}.state-mark{inline-size:20px;block-size:20px;fill:currentColor}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:8px}
.stats>.stat:last-child{grid-column:1/-1}
.spoken{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.stat{padding:12px 16px;background:var(--md-sys-color-surface-container);display:grid;gap:2px;min-width:0}
.stat span{font-size:12px;color:var(--md-sys-color-on-surface-variant)}
.stat b{font-size:22px;line-height:28px;font-weight:500;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.kinds{margin:0;padding:0;list-style:none;display:grid;gap:4px}
.kinds li{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 12px;font-variant-numeric:tabular-nums}
.kinds li[hidden],.note[hidden]{display:none}
md-linear-progress{width:100%;--md-linear-progress-track-shape:var(--shape-corner-full,999px);--md-linear-progress-track-height:8px;--md-linear-progress-active-indicator-height:8px}
.snaps{display:grid;gap:6px;margin:0;padding:0;list-style:none}
md-list-item.snap{min-height:48px}
.with-info{display:flex;align-items:flex-start;gap:8px;min-width:0}
.with-info>:not(mfe-control-guidance){flex:1;min-width:0}
.with-info>md-outlined-select{flex:0 1 260px}
.with-info>md-icon-button{flex:none}
.head md-icon-button{width:48px;height:48px;--md-icon-button-state-layer-width:48px;--md-icon-button-state-layer-height:48px;font-size:28px}
.body>md-outlined-button,.body>md-filled-button{justify-self:start}
.actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding-top:6px}
.body.restoring .actions{position:sticky;bottom:-4px;z-index:2;padding:10px 0 4px;background:color-mix(in srgb,Canvas 88%,var(--text,#1a1d18));box-shadow:0 -8px 12px -10px color-mix(in srgb,var(--text,#1a1d18) 28%,transparent)}
.error{color:var(--md-sys-color-error)}
details{border:0;border-radius:var(--shape-corner-large,16px);padding:10px 16px;background:var(--md-sys-color-surface-container);transition:border-radius var(--motion-medium,400ms) var(--motion-spring)}
details[open]{border-radius:var(--shape-corner-extra-large,28px)}
summary{cursor:pointer;font-weight:500;min-height:40px;display:flex;align-items:center;transition:color var(--motion-control-duration,180ms) var(--motion-emphasized)}summary:hover{color:var(--md-sys-color-primary)}
@media(max-width:700px){dialog{padding:16px 14px 12px;border-radius:20px;max-width:calc(100vw - 16px)}.frame{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:12px;min-width:0;min-height:0;max-height:calc(100dvh - 120px)}.body{max-height:none;min-height:0}.steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));overflow:visible}.steps li{min-width:0}}

.rail{display:grid;gap:12px;align-content:start;min-width:0}
.steps{counter-reset:step;padding:0;background:transparent;gap:6px}
.steps li{counter-increment:step;display:flex;align-items:center;gap:10px;padding:6px 14px 6px 8px;border-radius:var(--shape-corner-full,999px);background:var(--m3-surface-container);transition:border-radius var(--motion-medium,400ms) var(--motion-spring),background-color var(--motion-control-duration,180ms) var(--motion-emphasized)}
.steps li::before{content:counter(step);flex:none;display:grid;place-items:center;inline-size:28px;block-size:28px;border-radius:var(--shape-corner-full,999px);background:var(--m3-surface-highest);font-weight:600;font-size:13px;transition:border-radius var(--motion-medium,400ms) var(--motion-spring),background-color var(--motion-control-duration,180ms) var(--motion-emphasized)}
.steps li:hover{border-radius:var(--shape-corner-large,16px)}
.steps li[aria-current=step]{background:var(--m3-primary-container);color:var(--m3-on-primary-container)}
.steps li[aria-current=step]::before{background:var(--m3-primary);color:var(--m3-on-primary);border-radius:var(--shape-corner-medium,12px)}
.steps li[data-done=true]::before{content:"";background:var(--m3-tertiary);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -960 960 960'%3E%3Cpath d='m421-389-98-98q-9-9-22-9t-23 10q-9 9-9 22t9 22l122 123q9 9 21 9t21-9l239-239q10-10 10-23t-10-23q-10-9-23.5-8.5T635-603L421-389Zm59 309q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-156t86-127Q252-817 325-848.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 82-31.5 155T763-197.5q-54 54.5-127 86T480-80Z'/%3E%3C/svg%3E") center/28px no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -960 960 960'%3E%3Cpath d='m421-389-98-98q-9-9-22-9t-23 10q-9 9-9 22t9 22l122 123q9 9 21 9t21-9l239-239q10-10 10-23t-10-23q-10-9-23.5-8.5T635-603L421-389Zm59 309q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-156t86-127Q252-817 325-848.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 82-31.5 155T763-197.5q-54 54.5-127 86T480-80Z'/%3E%3C/svg%3E") center/28px no-repeat}
.head{flex-wrap:wrap}
.head h2{flex:1 1 160px;min-width:0;font-size:28px;font-weight:500;line-height:36px;letter-spacing:0;font-variation-settings:'wdth' 110}
@media(max-width:700px){.head{flex-wrap:nowrap;gap:8px}.head h2{flex:1 1 0;font-size:20px;line-height:26px}.head .pill{min-height:26px;padding:0 8px;font-size:11px}.head md-icon-button{width:40px;height:40px;--md-icon-button-state-layer-width:40px;--md-icon-button-state-layer-height:40px;font-size:24px}}
.body{grid-template-columns:minmax(0,1fr)}
.steps{scrollbar-width:thin}
.body md-outlined-button,.body md-filled-button{max-width:100%;height:auto;min-height:40px;white-space:normal;text-wrap:wrap;--md-outlined-button-container-height:auto;--md-filled-button-container-height:auto}
md-list-item.choice{border:0;border-radius:var(--shape-corner-large,16px);background:var(--m3-surface-container);box-shadow:inset 0 0 0 2px transparent;transition:border-radius var(--motion-medium,400ms) var(--motion-spring),box-shadow var(--motion-control-duration,180ms) var(--motion-emphasized),background-color var(--motion-control-duration,180ms) var(--motion-emphasized),transform var(--motion-medium,400ms) var(--motion-spring)}
md-list-item.choice:hover{border-radius:var(--shape-corner-extra-large,28px);transform:translateY(-2px)}
md-list-item.choice:active{transform:scale(.97)}
md-list-item.choice[aria-checked=true]{border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-secondary-container,var(--m3-surface-container));box-shadow:inset 0 0 0 2px var(--m3-primary)}
md-list-item.snap{border:0;border-radius:var(--shape-corner-large,16px);background:var(--m3-surface-container);transition:border-radius var(--motion-medium,400ms) var(--motion-spring),background-color var(--motion-control-duration,180ms) var(--motion-emphasized),box-shadow var(--motion-control-duration,180ms) var(--motion-emphasized)}
md-list-item.snap:hover{border-radius:var(--shape-corner-extra-large,28px)}
md-list-item.snap[aria-pressed=true]{background:var(--md-sys-color-secondary-container,var(--m3-surface-container));box-shadow:inset 0 0 0 2px var(--m3-primary)}
.ok,.warn,.note,.bad,.stat,.tasks li{border-radius:var(--shape-corner-large,16px)}
.body>*{animation:rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) calc(var(--i,0) * 40ms) both}
.body>:nth-child(1){--i:0}.body>:nth-child(2){--i:1}.body>:nth-child(3){--i:2}.body>:nth-child(4){--i:3}.body>:nth-child(n+5){--i:4}
@keyframes rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes frame-in{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}
@keyframes pulse{from{transform:scale(.7);opacity:.6}to{transform:scale(1.1);opacity:1}}
.making{display:grid;gap:12px;padding:16px;border-radius:var(--shape-corner-extra-large,28px);background:var(--m3-surface-container)}
.making[hidden]{display:none}
.making h3{font-size:14px;line-height:20px;font-weight:500;letter-spacing:0;color:var(--m3-on-surface-variant)}
.making-name{display:flex;align-items:center;gap:12px;min-width:0}
.making-name b{font-size:16px;overflow-wrap:anywhere}
.making-art{flex:none;inline-size:64px;block-size:64px;border-radius:var(--shape-corner-large,16px);overflow:hidden;transition:border-radius var(--motion-medium,400ms) var(--motion-spring)}
.making:hover .making-art{border-radius:var(--shape-corner-full,999px)}
.making dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;margin:0;font-size:13px}
.making dt{color:var(--m3-on-surface-variant)}.making dd{margin:0;text-align:end;overflow-wrap:anywhere}
.making .caption{font-size:12px;color:var(--m3-on-surface-variant)}
.drive-art{--a-ground:oklch(.90 .05 var(--art-hue-a));--a-0:oklch(.66 .13 var(--art-hue-a));--a-1:oklch(.50 .13 var(--art-hue-b));display:block;inline-size:100%;block-size:100%}
:host-context([data-theme=dark]) .drive-art{--a-ground:oklch(.30 .055 var(--art-hue-a));--a-0:oklch(.62 .12 var(--art-hue-a));--a-1:oklch(.78 .12 var(--art-hue-b))}
.art-ground{fill:var(--a-ground)}.art-shape{fill:none;stroke-linecap:round;stroke-linejoin:round}
.art-tone-0{stroke:var(--a-0)}.art-tone-1{stroke:var(--a-1)}.art-fill.art-tone-0{fill:var(--a-0);stroke:none}.art-fill.art-tone-1{fill:var(--a-1);stroke:none}
@media(max-width:700px){.rail{gap:8px}.making{display:none}}
@media(prefers-reduced-motion:reduce){*,*::before{animation:none!important;transition:none!important}}
:host-context([data-motion=off]) *,:host-context([data-motion=off]) *::before,:host-context([data-low-stimulation=true]) *,:host-context([data-low-stimulation=true]) *::before{animation:none!important;transition:none!important}
:host-context([data-motion=reduced]) *,:host-context([data-motion=reduced]) *::before{animation:none!important;transition:none!important}`;

const DRIVE_LETTERS = 'DEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/**
 * The Docker Hub drive flows in one dialog: create a drive with no folder to choose, or open one found on
 * Docker Hub. Steps are plain functions of the stage; every action goes through the preload api, and the
 * long-running work is the tested runCreateFlow and runOpenFlow.
 */
export class HubDriveDialog extends SurfaceElement {
  constructor() {
    super();
    this.api = {}; this.mode = 'create'; this.stage = 'choose'; this.translateText = value => value; this.getVaultState = () => null; this.disposed = false;
    this.draft = {}; this.where = 'hub'; this.selected = null; this.account = null; this.stepStates = {}; this.outcome = null; this.progress = null; this.running = false; this.infoOpen = false;
    this.paused = false; this.pausing = false;
    this.style(STYLE);
    this.dialog = document.createElement('dialog'); this.dialog.setAttribute('aria-labelledby', 'hub-drive-title');
    this.dialog.addEventListener('cancel', event => { if (this.running) event.preventDefault(); });
    this.dialog.addEventListener('close', () => { if (!this.running) this.reset(); });
    this.shadowRoot.append(this.dialog);
    this.loginPanel = new RegistryLoginPanel({ translate: key => registryLoginText(key, this.language), onSignedIn: value => this.signedIn(value) });
    this.picker = element('mfe-hub-repository-picker');
    this.picker.addEventListener('hub-repository-choose', event => this.chosen(event.detail));
    this.picker.addEventListener('hub-sign-in-needed', () => { this.stage = this.mode === 'open' ? 'repository' : 'signin'; this.loginPanel.start?.(); this.render(); });
    this.infoIcons = infoIconFactory(this.shadowRoot, { inventory: HUB_DRIVE_INFO_ICON_INVENTORY, getLanguage: () => this.language, observe: true });
  }
  configure({ api = {}, translate = value => value, language = 'en', getVaultState = () => null } = {}) {
    this.api = api; this.translateText = translate; this.language = language; this.getVaultState = getVaultState; this.picker.configure({ services: api, mode: this.mode, translate, language });
    return this;
  }
  setLanguage(language) { this.language = language; this.picker.setLanguage(language); this.render(); this.infoIcons.setLanguage?.(language); }
  t(key, values) {
    const [en, yue] = HUB_DRIVE_COPY[key] || [key, key], translated = this.translateText(en);
    const base = translated !== en ? translated : localized({ en, yue }, this.language === 'zh-HK' ? 'yue' : this.language);
    return values ? fill(base, values) : base;
  }
  get available() { return typeof this.api.hubCatalogStart === 'function' && typeof this.api.hubDriveFolders === 'function'; }
  /** Opens the dialog. mode is 'create' or 'open'. Returns once it is shown. */
  open(mode = 'create', {direct = false} = {}) {
    this.reset(); this.mode = mode; this.direct = mode === 'create' && direct === true; this.stage = mode === 'open' ? 'repository' : 'choose';
    this.picker.configure({ services: this.api, mode, translate: this.translateText, language: this.language });
    this.loginPanel.configure(this.api);
    const letters = this.letters(); this.draft = { driveName: '', driveLetter: letters[0] ?? 'M', credentialMode: 'password', password: '', confirmPassword: '', keyFilePath: '' };
    this.render(); const shown = this.dialog.showModal?.(); Promise.resolve(shown).then(() => this.focusFirst(), () => {});
    if (mode === 'open') this.enterRepositoryStep();
    else if (this.direct) void this.afterWhere();
  }
  /** The dialog would otherwise focus an information icon and pop its tooltip. Focus the first real control instead. */
  focusFirst() {
    // Never scroll: focusing a control far down the list would open the picker scrolled to the bottom.
    if (this.stage === 'repository') { this.picker.focusSearch?.(); return; }
    const first = this.shadowRoot.querySelector?.('.body md-list-item, .body md-outlined-text-field, .body md-filled-button, .body md-outlined-button, .body input');
    first?.focus?.({ preventScroll: true });
  }
  letters() {
    const state = this.getVaultState() || {};
    const listed = [...new Set([...(state.availableDriveLetters || state.defaults?.availableDriveLetters || [])].map(value => String(value)[0]?.toUpperCase()).filter(letter => DRIVE_LETTERS.includes(letter)))].sort();
    return listed.length ? listed : ['M'];
  }
  reset() { this.stage = this.mode === 'open' ? 'repository' : 'choose'; this.selected = null; this.stepStates = {}; this.outcome = null; this.progress = null; this.running = false; this.infoOpen = false; this.paused = false; this.pausing = false; this.unlockError = ''; this.linkError = ''; this.lastLinkError = ''; this.restoreError = ''; this.restoredAlready = false; this.restoreReceiptUnavailable = false; }
  close() { if (this.running) return false; this.dialog.close?.(); this.picker.destroy?.(); return true; }
  get signedInAccount() { return this.loginPanel.signedIn ? this.loginPanel.value?.account ?? null : null; }
  signedIn() { this.account = this.signedInAccount; if (['signin', 'repository'].includes(this.stage)) this.enterRepositoryStep(); }
  enterRepositoryStep() {
    this.stage = 'repository'; this.account = this.signedInAccount ?? this.account;
    this.picker.configure({ services: this.api, mode: this.mode, account: this.account, translate: this.translateText, language: this.language });
    this.render();
    // The easy path preselects <account>/material-file-encryptor-storage and goes straight to the one details screen;
    // Change repository brings the full chooser back.
    const loaded = this.picker.load(false);
    if (this.direct && this.mode === 'create' && !this.draft.repository && this.account) {
      const suggestion = suggestedRepository(this.account, this.picker.snapshot?.repositories ?? []);
      this.selected = { repository: suggestion.repository, visibility: suggestion.visibility, driveCount: suggestion.driveCount };
      this.draft.repository = suggestion.repository; this.stage = 'details'; this.render();
    }
    void loaded;
  }
  chosen(detail) {
    if (this.mode === 'open') {
      if (!detail.drive) { this.selected = { repository: detail.repository, visibility: detail.visibility, driveCount: detail.driveCount }; const only = this.picker.snapshot?.repositories.find(item => item.id === detail.repository); if (only?.drives.length === 1) { this.selectDrive(only, only.drives[0]); } else this.render(); return; }
      const repository = this.picker.snapshot?.repositories.find(item => item.id === detail.repository); if (repository) this.selectDrive(repository, detail.drive);
      return;
    }
    this.selected = { repository: detail.repository, visibility: detail.visibility, driveCount: detail.driveCount };
    this.draft.repository = detail.repository; this.stage = 'details'; this.render();
  }
  selectDrive(repository, drive) {
    this.selected = { repository: repository.id, visibility: repository.visibility, drive };
    this.draft.repository = repository.id; this.draft.digest = drive.latest?.digest ?? drive.revisions[0]?.digest; this.draft.driveName = drive.name ?? this.draft.driveName; this.draft.location = 'automatic';
    this.stage = 'snapshot'; this.render();
  }
  steps() {
    if (this.mode === 'open') return [['repository', 'stepDrive'], ['snapshot', 'stepSnapshot'], ['restoring', 'stepRestore'], ['unlock', 'stepUnlock']];
    return [['choose', 'stepWhere'], ['signin', 'stepSignIn'], ['repository', 'stepRepository'], ['details', 'stepDetails'], ['creating', 'stepCreate']];
  }
  stageIndex() {
    const order = this.steps().map(item => item[0]); const alias = { done: 'creating', failed: 'creating', mounted: 'unlock', unlocking: 'unlock' };
    return Math.max(0, order.indexOf(alias[this.stage] ?? this.stage));
  }
  field(id, label, value, onInput, props = {}) { const node = element('input', { id, label, value, ...props }); node.addEventListener('input', () => onInput(node.value)); return element('div', { class: 'with-info' }, [node]); }
  button(text, onClick, { filled = false, disabled = false } = {}) { const node = element(filled ? 'md-filled-button' : 'md-outlined-button', { text }); node.disabled = disabled; withKeyIcon(node, text, key => this.t(key)); node.addEventListener('click', () => { if (!node.disabled) onClick(); }); return node; }
  /** A preview of the drive being made. The real picture is drawn once the drive exists, so this is labelled as a preview. */
  makingCard() {
    const shown = this.mode === 'create' && !this.direct;
    const name = String(this.draft.driveName || '').trim();
    // The picture is decoration; a host without SVG support simply shows the card without it.
    let art = null;
    try { art = renderDriveArt(document, name || 'new drive', { animated: false }); } catch { art = null; }
    const place = this.where === 'pc' ? this.t('makingPc') : this.t('makingHub');
    return element('aside', { class: 'making', hidden: !shown, 'aria-label': this.t('makingTitle') }, [
      element('h3', { text: this.t('makingTitle') }),
      element('div', { class: 'making-name' }, [element('span', { class: 'making-art' }, art ? [art] : []), element('b', { text: name || this.t('makingPlaceholder') })]),
      element('dl', {}, [element('dt', { text: this.t('makingPlace') }), element('dd', { text: place }), element('dt', { text: this.t('makingEncryption') }), element('dd', { text: 'AES-GCM' })]),
      element('p', { class: 'caption', text: this.t('makingCaption') })
    ]);
  }
  render() {
    const items = this.steps(), at = this.stageIndex();
    const title = this.t(this.mode === 'open' ? 'openTitle' : 'createTitle');
    const close = element('md-icon-button', { 'aria-label': this.t('close'), disabled: this.running }, closeIcon()); close.addEventListener('click', () => { if (!this.running) this.close(); });
    const head = element('div', { class: 'head' }, [element('h2', { id: 'hub-drive-title', text: title }), element('span', { class: 'pill', text: this.t('stepCount', { n: at + 1, total: items.length }) }), close]);
    const list = element('ol', { class: 'steps', hidden: this.direct === true, 'aria-label': title }, items.map(([key, label], index) => element('li', { 'aria-current': index === at ? 'step' : 'false', 'data-done': String(index < at), 'aria-label': `${index + 1}. ${this.t(label)}`, text: this.t(label) })));
    const body = element('div', { class: this.stage === 'restoring' ? 'body restoring' : 'body' }, this[`stage_${this.stage}`]?.() ?? []);
    const rail = element('div', { class: 'rail' }, [list, this.makingCard()]);
    this.dialog.replaceChildren(element('div', {}, [head, element('div', { class: this.direct ? 'frame direct' : 'frame' }, [rail, body])]));
    // A new step starts at its top, whatever the previous step was scrolled to.
    if (this.lastStage !== this.stage) { this.lastStage = this.stage; const scroller = this.shadowRoot.querySelector?.('.body'); if (scroller) scroller.scrollTop = 0; }
  }
  stage_choose() {
    const card = (key, hint, action, on, pick) => { const node = element('md-list-item', { type: 'button', class: 'choice', role: 'radio', 'aria-checked': String(on) }, [element('div', { slot: 'headline', text: this.t(key) }), element('div', { slot: 'supporting-text', text: this.t(hint) }), element('div', { slot: 'trailing-supporting-text', text: this.t(action) })]); node.addEventListener('click', pick); return node; };
    return [element('p', { text: this.t('where') }),
      element('div', { class: 'choices', role: 'radiogroup', 'aria-label': this.t('whereGroup') }, [
        card('thisComputer', 'thisComputerHint', 'thisComputerAction', this.where === 'pc', () => { this.where = 'pc'; this.close(); this.dispatchEvent(new CustomEvent('hub-use-this-computer', { bubbles: true, composed: true })); }),
        card('dockerHub', 'dockerHubHint', 'dockerHubAction', this.where === 'hub', () => { this.where = 'hub'; void this.afterWhere(); })]),
      element('p', { class: 'note', text: this.t('nothingLeaves') })];
  }
  async afterWhere() {
    await this.loginPanel.recheck?.();
    if (this.loginPanel.signedIn) this.enterRepositoryStep(); else { this.stage = 'signin'; this.render(); }
  }
  stage_signin() { return [element('h3', { text: this.t('signInTitle') }), element('p', { text: this.t('signInNeeded') }), this.loginPanel.root, this.actions([this.button(this.t('back'), () => { this.stage = 'choose'; this.render(); })])]; }
  stage_repository() {
    const out = [];
    if (this.account) out.push(element('p', { class: 'ok', text: this.t('signedIn', { account: this.account }) }));
    else if (this.mode === 'open') out.push(element('h3', { text: this.t('signInTitle') }), this.loginPanel.root);
    // The help that used to hide behind a bare (i) button is a plain caption under the list.
    out.push(this.picker, element('p', { class: 'note', text: this.t('pickerHelp') + ' ' + this.t('nameVisible') }));
    out.push(this.actions([...(this.mode === 'create' ? [this.button(this.t('back'), () => { this.stage = this.direct && this.draft.repository ? 'details' : 'choose'; this.render(); })] : [])]));
    return out;
  }
  actions(nodes) { return element('div', { class: 'actions' }, nodes); }
  problemsFor(validator) { return validator(this.draft).map(key => this.t(key)); }
  credentialFields() {
    const mode = this.draft.credentialMode;
    const nodes = [];
    if (mode === 'keyFile') {
      nodes.push(element('p', { class: 'path', text: this.draft.keyFilePath ? this.t('keyFile', { name: String(this.draft.keyFilePath).split(/[\\/]/).at(-1) }) : '' }),
        this.button(this.t('chooseKeyFile'), async () => { try { const picked = await this.api.chooseKeyFile?.(); if (picked) { this.draft.keyFilePath = picked; this.render(); } } catch { /* the picker reports its own failure */ } }),
        this.button(this.t('usePassword'), () => { this.draft.credentialMode = 'password'; this.draft.keyFilePath = ''; this.render(); }));
    } else {
      nodes.push(element('div', { class: 'grid' }, [this.field('hub-password', this.t('password'), this.draft.password, value => { this.draft.password = value; }, { type: 'password', autocomplete: 'new-password' }),
        ...(this.mode === 'create' ? [this.field('hub-confirm-password', this.t('confirmPassword'), this.draft.confirmPassword, value => { this.draft.confirmPassword = value; }, { type: 'password', autocomplete: 'new-password' })] : [])]),
      this.button(this.t('keyFileInstead'), () => { this.draft.credentialMode = 'keyFile'; this.draft.password = ''; this.draft.confirmPassword = ''; this.render(); }));
    }
    return nodes;
  }
  letterField() {
    const select = element('select', { id: 'hub-drive-letter', label: this.t('driveLetter'), value: `${this.draft.driveLetter}:` }, this.letters().map(letter => element('option', { value: `${letter}:`, text: `${letter}:`, selected: letter === this.draft.driveLetter })));
    select.addEventListener('change', () => { this.draft.driveLetter = String(select.value)[0]; }); return element('div', { class: 'with-info' }, [select]);
  }
  stage_details() {
    const suggestion = suggestedRepository(this.account ?? 'you', this.picker.snapshot?.repositories ?? []);
    const known = (this.picker.snapshot?.repositories ?? []).find(item => item.id === this.draft.repository);
    const out = [element('div', { class: 'note' }, [element('b', { text: this.t('repositoryChosen', { repository: this.draft.repository }) }), element('p', { text: known?.drives.length ? this.t('repositoryHolds', { n: known.drives.length }) : this.t('repositoryNew') })]),
      this.button(this.t('change'), () => { this.stage = 'repository'; this.render(); }),
      element('div', { class: 'grid' }, [this.field('hub-drive-name', this.t('driveName'), this.draft.driveName, value => { this.draft.driveName = value; }, { maxLength: 32 }), this.letterField()]),
      ...this.credentialFields(), element('p', { class: 'warn', role: 'note', text: this.t('publicWarning') }),
      element('div', { class: 'note' }, [element('b', { text: this.t('localCopy') }), element('p', { text: this.t('folderPending') }), element('p', { text: this.t('localCopyNote') })])];
    const problems = this.problemsFor(validateNewDrive);
    if (this.touched && problems.length) out.push(element('p', { class: 'error', role: 'alert', text: problems.join(' ') }));
    void suggestion;
    out.push(this.actions([this.button(this.t('back'), () => { this.stage = 'repository'; this.render(); }), this.button(this.t('create'), () => { this.touched = true; if (validateNewDrive(this.draft).length) this.render(); else void this.create(); }, { filled: true })]));
    return out;
  }
  taskList(items, states) {
    return element('ol', { class: 'tasks', 'aria-live': 'polite' }, items.map(([key, label, detail]) => { const state = states[key] ?? 'waiting'; return element('li', { 'data-state': state }, [element('span', { class: 'task-mark', 'aria-hidden': 'true' }, (state === 'done' ? [stateMark('check')] : state === 'failed' ? [stateMark('error')] : []).filter(Boolean)), element('b', { text: label }), element('span', { class: 'meta', text: state === 'failed' ? this.t('stateFailed') : state === 'done' ? this.t('stateDone') : state === 'working' ? this.t('stateWorking') : detail })]); }));
  }
  stage_creating() { return [element('h3', { text: this.t('creating') }), this.taskList(this.createItems(), this.stepStates), element('md-linear-progress', { indeterminate: true })]; }
  createItems() {
    return [['folders', this.t('createFolders'), this.t('createFoldersDetail')], ['vault', this.t('createVault'), this.t('createVaultDetail', { letter: `${this.draft.driveLetter}:` })], ['repository', this.t('createRepository'), this.draft.repository],
      ['destination', this.t('createDestination'), this.t('createDestinationDetail')], ['sync', this.t('createSync'), this.t('createSyncDetail')]];
  }
  async create() {
    this.stage = 'creating'; this.stepStates = {}; this.running = true; this.render();
    const result = await runCreateFlow({ api: this.api, draft: this.draft, resume: this.outcome?.resume ?? null, onStep: (step, status) => { this.stepStates[step] = status; if (!this.disposed) this.render(); } });
    this.running = false; this.outcome = result; this.stage = result.ok ? 'done' : 'failed'; this.render();
  }
  stage_done() {
    const folder = this.outcome?.folders;
    return [element('div', { class: 'ok' }, [element('b', { text: this.t('createdTitle', { name: normalizeDriveName(this.draft.driveName) ?? '', letter: `${this.draft.driveLetter}:` }) }), element('p', { text: this.t('createdBody') })]),
      this.taskList(this.createItems(), this.stepStates),
      element('div', { class: 'note' }, [element('b', { text: this.t('localCopy') }), element('p', { class: 'path', text: folder?.storageDir ?? '' }), element('p', { text: this.t('localCopyNote') })]),
      this.actions([this.button(this.t('showFolder'), () => void this.api.hubShowFolder?.(folder?.driveId)), this.button(this.t('done'), () => this.close(), { filled: true })])];
  }
  stage_failed() {
    const out = this.outcome, created = Boolean(out?.created), reason = this.t(errorKey(out?.error));
    return [element('div', { class: 'bad', role: 'alert' }, [element('b', { text: this.t('createFailedTitle') }), element('p', { text: created ? this.t('createFailedKept', { letter: `${this.draft.driveLetter}:` }) : this.t('createFailedEarly', { reason }) }), ...(created ? [element('p', { text: reason })] : [])]),
      this.taskList(this.createItems(), this.stepStates),
      this.actions([this.button(this.t('back'), () => { this.stage = 'details'; this.outcome = created ? this.outcome : null; this.render(); }), this.button(this.t('retry'), () => void this.create(), { filled: true })])];
  }
  // ---- Open flow ----
  stage_snapshot() {
    const drive = this.selected?.drive; if (!drive) return [];
    const revisions = drive.revisions.filter(item => item.digest);
    const buttons = revisions.map((revision, index) => { const node = element('md-list-item', { type: 'button', class: 'snap', 'aria-pressed': String(revision.digest === this.draft.digest) }, [element('div', { slot: 'headline', text: formatTime(revision.updatedAt) }), element('div', { slot: 'supporting-text', text: revision.bytes === null ? '' : formatBytes(revision.bytes) }), element('div', { slot: 'trailing-supporting-text', text: this.t(index === 0 ? 'latest' : 'older') })]); node.addEventListener('click', () => { this.draft.digest = revision.digest; this.render(); }); return node; });
    const letterRow = element('div', { class: 'grid' }, [this.letterField()]);
    const advanced = element('details', {}, [element('summary', { text: this.t('advanced') }), element('p', { class: 'meta', text: this.t('advancedNote') }), this.button(this.t('advancedChoose'), () => { this.draft.location = 'choose'; void this.restore(); })]);
    advanced.id = 'hub-advanced';
    const failure = this.restoreError ? [element('p', { class: 'error', role: 'alert', text: this.t(this.restoreError) })] : [];
    return [...failure,element('h3', { text: this.t('openSnapshotsTitle', { name: drive.name ?? this.t('unnamedDrive'), id: drive.shortId }) }), element('ul', { class: 'snaps' }, buttons.map(node => element('li', {}, [node]))), element('p', { class: 'meta', text: this.t('snapshotHelp') }),
      element('div', { class: 'note' }, [element('b', { text: this.t('restoreInto') }), element('p', { text: this.t('restoreIntoNote') })]), letterRow, element('div', { class: 'with-info' }, [advanced]),
      this.actions([this.button(this.t('back'), () => { this.stage = 'repository'; this.render(); }), this.button(this.t('restore'), () => { this.draft.location = 'automatic'; void this.restore(); }, { filled: true, disabled: !this.draft.digest })])];
  }
  stage_restoring() {
    const drive = this.selected?.drive, revision = drive?.revisions.find(item => item.digest === this.draft.digest);
    const stat = key => { const value = element('b', {}); return { value, node: element('div', { class: 'stat' }, [element('span', { text: this.t(key) }), value]) }; };
    const steps = RESTORE_PHASES.map(phase => { const mark = element('span', { class: 'task-mark', 'aria-hidden': 'true' }), detail = element('span', { class: 'meta' });
      return { phase, mark, detail, node: element('li', {}, [mark, element('b', { text: this.t(PHASE_KEYS[phase]) }), detail]) }; });
    const stats = Object.fromEntries(['statFiles', 'statData', 'statSpeed', 'statRate', 'statLeft', 'statElapsed', 'statCurrent'].map(key => [key, stat(key)]));
    const kinds = Object.fromEntries(Object.entries(KIND_KEYS).map(([id, key]) => { const value = element('span', { class: 'meta' });
      return [id, { value, node: element('li', { hidden: true }, [element('b', { text: this.t(key) }), value]) }]; }));
    const nodes = this.restoreNodes = { steps, stats, kinds,
      now: element('p', { class: 'meta', 'aria-live': 'polite' }), bar: element('md-linear-progress', { 'aria-label': this.t('restoreBar') }), percent: element('p', { class: 'meta' }),
      kindList: element('ul', { class: 'kinds', 'aria-label': this.t('breakdown') }), small: element('p', { class: 'note', hidden: true, text: this.t('smallFiles') }), folderLabel: element('p', { class: 'meta', hidden: true, text: this.t('restoringInto') }), folder: element('p', { class: 'path' }) };
    nodes.kindList.append(...Object.values(kinds).map(item => item.node));
    nodes.pause = this.button(this.t('pauseRestore'), () => {
      if (this.paused) { void this.resumeRestore(); return; }
      if (typeof this.api.hubRestorePause !== 'function') return;
      this.pausing = true; this.updateRestore(); void this.api.hubRestorePause?.();
    });
    nodes.cancel = this.button(this.t('cancelRestore'), () => { this.cancelling = true; this.updateRestore(); void this.api.hubRestoreCancel?.(); });
    const origin = [this.t('restoreFrom', { repository: this.draft.repository }), revision?.updatedAt ? this.t('restoreTaken', { time: formatTime(revision.updatedAt) }) : ''].filter(Boolean).join(' · ');
    const out = [element('h3', { text: drive?.name ? this.t('restoringDrive', { name: drive.name }) : this.t('restoring') }), element('p', { class: 'meta', text: origin }),
      element('ol', { class: 'tasks' }, steps.map(step => step.node)), nodes.now, nodes.bar, nodes.percent,
      element('div', { class: 'stats' }, Object.values(stats).map(item => item.node)), nodes.kindList, nodes.small, nodes.folderLabel, nodes.folder,
      element('p', { class: 'meta', text: this.t('restoreSafe') }), element('div', { class: 'actions' }, [nodes.pause, nodes.cancel])];
    this.updateRestore();
    return out;
  }
  // Only the changing text is rewritten, so the Cancel button keeps focus and is never replaced mid-click.
  updateRestore() {
    const nodes = this.restoreNodes; if (!nodes) return;
    const view = restoreView(this.progress), progress = this.progress ?? {}, at = RESTORE_PHASES.indexOf(view.phase), unknown = '—';
    // Counts, sizes and names read the same in every language, so they are written once.
    const of = (done, total) => done + ' / ' + total;
    const write = (node, value) => { if (node.textContent !== value) node.textContent = value; };
    const counted = view.totalFiles ? of(formatCount(view.files), formatCount(view.totalFiles)) : '';
    const details = { reading: view.totalFiles ? this.t('listed', { files: formatCount(view.totalFiles), size: formatBytes(view.totalBytes) }) : '', downloading: counted,
      checking: view.phase === 'checking' ? this.t('checkingDetail') : '',
      writing: view.phase === 'writing' ? of(formatCount(progress.writtenFiles), formatCount(view.totalFiles)) : '' };
    for (const [index, step] of nodes.steps.entries()) {
      const state = index < at ? 'done' : index === at ? (this.paused ? 'paused' : 'working') : 'waiting';
      step.node.setAttribute('data-state', state); const markName = state === 'done' ? 'check_circle' : state === 'paused' ? 'pause' : state === 'working' ? 'pending' : 'unchecked'; if (step.mark.dataset.mark !== markName) { step.mark.dataset.mark = markName; step.mark.replaceChildren(...[stateMark(markName)].filter(Boolean)); } write(step.detail, details[step.phase]);
    }
    // The step list already shows the step; this line speaks it, and shows itself while paused or cancelling.
    write(nodes.now, this.paused ? this.t('restorePaused') : this.pausing ? this.t('pausingRestore') : this.cancelling ? this.t('cancellingRestore') : this.t(PHASE_KEYS[view.phase]));
    nodes.now.className = this.paused || this.pausing || this.cancelling ? 'meta' : 'spoken';
    nodes.bar.indeterminate = view.fraction === null; nodes.bar.value = view.fraction ?? 0;
    write(nodes.percent, view.percent === null ? '' : this.t(view.phase === 'writing' ? 'percentWrite' : 'percentDownload', { percent: view.percent }));
    const stats = nodes.stats, current = progress.current;
    write(stats.statFiles.value, counted || formatCount(view.files));
    write(stats.statData.value, view.totalBytes ? of(formatBytes(view.bytes), formatBytes(view.totalBytes)) : formatBytes(view.bytes));
    write(stats.statSpeed.value, view.bytesPerSecond === null ? unknown : formatBytes(view.bytesPerSecond) + '/s');
    write(stats.statRate.value, view.filesPerSecond === null ? unknown : (view.filesPerSecond < 10 ? view.filesPerSecond.toFixed(1) : formatCount(view.filesPerSecond)) + '/s');
    write(stats.statLeft.value, view.secondsLeft === null ? unknown : '≈ ' + formatDuration(view.secondsLeft));
    write(stats.statElapsed.value, view.elapsed === null ? unknown : formatDuration(view.elapsed));
    write(stats.statCurrent.value, current ? (current.name.length > 28 ? current.name.slice(0, 20) + '…' + current.name.slice(-6) : current.name) + ' · ' + of(formatBytes(current.received), formatBytes(current.bytes)) : unknown);
    for (const [id, item] of Object.entries(nodes.kinds)) {
      const group = progress.groups?.find(value => value.id === id); item.node.hidden = !group;
      if (group) write(item.value, of(formatCount(group.doneFiles), formatCount(group.files)) + ' · ' + of(formatBytes(group.doneBytes), formatBytes(group.bytes)));
    }
    nodes.small.hidden = !view.manySmallFiles;
    write(nodes.folder, progress.storageDir ?? ''); nodes.folderLabel.hidden = !progress.storageDir;
    write(nodes.pause, this.paused ? this.t('resumeRestore') : this.pausing ? this.t('pausingRestore') : this.t('pauseRestore'));
    nodes.pause.disabled = this.cancelling || this.pausing || (!this.paused && (typeof this.api.hubRestorePause !== 'function' || view.phase !== 'downloading'));
    nodes.cancel.disabled = this.cancelling || this.pausing;
  }
  async restore() {
    if (this.running || this.stage !== 'snapshot') return;
    await this.runRestoreFlow(null);
  }
  async resumeRestore() {
    if (this.running || !this.paused || this.stage !== 'restoring') return;
    await this.runRestoreFlow(this.openState);
  }
  async runRestoreFlow(resume) {
    this.stage = 'restoring'; this.running = true; this.paused = false; this.pausing = false; this.cancelling = false;
    if (!resume) this.progress = null;
    this.restoreError = ''; this.render();
    const result = await runOpenFlow({ api: this.api, draft: this.draft, until: 'restore', resume, onProgress: value => { this.progress = value; if (this.stage === 'restoring') this.updateRestore(); } });
    this.running = false;
    if (result.paused) { this.paused = true; this.pausing = false; this.progress = result.progress ?? this.progress; this.openState = result.resume; this.render(); return; }
    if (result.cancelled) { this.paused = false; this.stage = 'snapshot'; this.render(); return; }
    if (!result.ok) { this.paused = false; this.stage = 'snapshot'; this.restoreError = errorKey(result.error); this.render(); return; }
    this.paused = false;
    this.openState = result.resume; this.restored = result.restored; this.restoredAlready = result.restored?.reused === true;
    this.restoreReceiptUnavailable = result.restored?.reusable === false;
    this.draft.driveName = this.draft.driveName || result.restored.driveName || ''; this.stage = 'unlock'; this.render();
  }
  stage_unlock() {
    const out = [element('p', { class: 'ok', text: this.t(this.restoredAlready ? 'restoredAlready' : 'restoredVerified') })];
    if (this.restoreReceiptUnavailable) out.push(element('p', { class: 'note', role: 'status', text: this.t('restoreReceiptUnavailable') }));
    out.push(...this.credentialFields(), element('div', { class: 'grid' }, [this.letterField()]));
    if (this.unlockError) out.push(element('p', { class: 'error', role: 'alert', text: this.t(this.unlockError, { reason: this.unlockReason || '' }) }));
    out.push(this.actions([...(this.restoreReceiptUnavailable ? [this.button(this.t('showFolder'), () => void this.api.hubShowFolder?.(this.restored?.driveId))] : []),
      this.button(this.t('unlockAndMount'), () => void this.unlock(), { filled: true })]));
    return out;
  }
  stage_unlocking() {
    return [element('h3', { text: this.t('unlocking') }), element('md-linear-progress', { indeterminate: true, 'aria-label': this.t('unlocking') }),
      element('p', { class: 'note', role: 'status', 'aria-live': 'polite', text: this.t('unlockingNote') })];
  }
  async unlock() {
    if (this.running || this.stage !== 'unlock') return;
    if (validateOpenDrive(this.draft).length) { this.unlockError = 'validationPassword'; this.render(); return; }
    this.running = true; this.stage = 'unlocking'; this.unlockError = ''; this.unlockReason = ''; this.linkError = ''; this.render();
    const result = await runOpenFlow({ api: this.api, draft: this.draft, resume: this.openState });
    this.running = false;
    if (!result.ok) { this.stage = 'unlock'; const failure = result.failedStep === 'unlock' || result.failedStep === 'session' ? unlockFailure(result.error) : { key: errorKey(result.error), reason: '' }; this.unlockError = failure.key; this.unlockReason = failure.reason; this.render(); return; }
    if (typeof result.driveLetter === 'string' && /^[D-Z]:?$/i.test(result.driveLetter)) this.draft.driveLetter = result.driveLetter[0].toUpperCase();
    // The drive is unlocked and mounted either way; a link problem is shown on the mounted screen, never as a
    // password error on the unlock screen.
    this.linkError = result.linked === false ? 'linkedLater' : '';
    this.lastLinkError = result.linked === false ? this.linkMessage(result.linkError) : '';
    this.stage = 'mounted'; this.render();
  }
  /** A link failure only names a reason when that reason is specific; the generic sentence says nothing here. */
  linkMessage(error) { const key = errorKey(error); return key === 'errGeneric' ? '' : key; }
  /** Retries only the Docker Hub link, so the password is never entered again. */
  async linkAgain() {
    if (this.running || this.stage !== 'mounted') return;
    this.running = true;
    const result = await runOpenFlow({ api: this.api, draft: this.draft, resume: this.openState });
    this.running = false;
    this.linkError = result.ok && result.linked !== false ? '' : 'linkedLater';
    this.lastLinkError = result.ok && result.linked !== false ? '' : this.linkMessage(result.linkError ?? result.error);
    this.render();
  }
  stage_mounted() {
    const when = formatTime(this.selected?.drive?.revisions.find(item => item.digest === this.draft.digest)?.updatedAt);
    const linked = this.linkError ? [element('div', { class: 'warn', role: 'status' }, [element('b', { text: this.t('linkedLaterTitle') }),
      element('p', { text: this.t('linkedLaterNote') }), ...(this.lastLinkError ? [element('p', { text: this.t(this.lastLinkError) })] : [])])] : [];
    return [element('div', { class: 'ok' }, [element('b', { text: this.t('mounted', { letter: `${this.draft.driveLetter}:` }) }), element('p', { text: this.t('mountedBody', { letter: `${this.draft.driveLetter}:`, when }) })]),
      ...linked,
      this.actions([...(this.linkError ? [this.button(this.t('linkNow'), () => void this.linkAgain())] : []), this.button(this.t('showFolder'), () => void this.api.hubShowFolder?.(this.restored?.driveId)), this.button(this.t('done'), () => this.close(), { filled: true })])];
  }
  destroy() { this.disposed = true; this.picker.destroy?.(); this.loginPanel.destroy?.(); this.infoIcons.destroy?.(); }
}
register('mfe-hub-drive-dialog', HubDriveDialog);
export { CREATE_STEPS, OPEN_STEPS };
