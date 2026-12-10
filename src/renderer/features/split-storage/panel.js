import { SurfaceElement, element, localized, register } from '../../../shared/surface/registry.js';
import { withIcon } from '../../icons.js';
import { SPLIT_COPY } from './copy.js';
import { SPLIT_METHODS, PHASES, normalizeSplitStatus, draftFromStatus, sharePercents, copiesWarning, draftProblem, buildConfig, formatBytes, formatTime, jobPercent, newId, fill } from './model.js';
import { mountSplitInfoIcons } from './info-icons.js';
import { GithubSignInPanel } from './github-sign-in-panel.js';
import './github-repository-browser.js';
import { GITHUB_SIGN_IN_STYLE } from './github-sign-in-style.js';
import { SPLIT_SETUP_STYLE, iconTile, cheapLfsLocation, githubVerified, planPreviewRows } from './split-setup-view.js';
import { mapLayout, mirrorSummary, weightForPercent } from './map-model.js';
import { createLocationMap, createMirrorLane } from './map-view.js';
import { MAP_STYLE } from './map-style.js';

const POLL_MS = 1500;
const SPLIT_BUTTON_ICONS = { addFolder: 'folder', addRegistry: 'cloud', addCheapLfs: 'cloud_upload', addRule: 'add', addMirrorFolder: 'folder', addMirrorRegistry: 'cloud', addMirrorCheapLfs: 'sync', updateMirrors: 'sync', openMirrorDrive: 'open', retry: 'refresh', preview: 'search', save: 'save', apply: 'check', cancelJob: 'cancel', verify: 'shield', bringBack: 'restore', load: 'refresh' };
// Four distinct location colours, as the Split storage board draws them: green, blue, orange and purple. Theme-aware.
const TONE_STYLE = `:host{--split-tone-0:var(--md-sys-color-primary);--split-tone-1:var(--md-sys-color-tertiary);--split-tone-2:var(--md-sys-color-secondary);--split-tone-3:var(--md-sys-color-outline)}
:host-context([data-theme=dark]){--split-tone-0:var(--md-sys-color-primary);--split-tone-1:var(--md-sys-color-tertiary);--split-tone-2:var(--md-sys-color-secondary);--split-tone-3:var(--md-sys-color-outline)}
.bar>span[data-tone="0"],.legend i[data-tone="0"]{background:var(--split-tone-0)}
.bar>span[data-tone="1"],.legend i[data-tone="1"]{background:var(--split-tone-1)}
.bar>span[data-tone="2"],.legend i[data-tone="2"]{background:var(--split-tone-2)}
.bar>span[data-tone="3"],.legend i[data-tone="3"]{background:var(--split-tone-3)}
.map-island{--tone:var(--split-tone-0)}.map-island[data-tone="1"]{--tone:var(--split-tone-1)}.map-island[data-tone="2"]{--tone:var(--split-tone-2)}.map-island[data-tone="3"]{--tone:var(--split-tone-3)}
.map-island:not([data-mirror=true]):not([data-state=offline]):not([data-state=off]){fill:var(--tone)}
.loc{--tone:var(--split-tone-0)}.loc[data-tone="1"]{--tone:var(--split-tone-1)}.loc[data-tone="2"]{--tone:var(--split-tone-2)}.loc[data-tone="3"]{--tone:var(--split-tone-3)}
/* Setup rows as the Split storage setup board: one location per full-width row, its fields side by side. */
.locations{grid-template-columns:minmax(0,1fr)}
.loc{background:var(--md-sys-color-surface-container-high)}
.loc .grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));align-items:start}
@media (forced-colors:active){.bar>span{background:CanvasText}.legend i{background:CanvasText}}`;
const STYLE = `
:host{animation:rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}
section{display:grid;gap:16px;min-width:0}
h2,h3,p,li{margin:0;overflow-wrap:anywhere}
h2{font-size:24px;line-height:32px;font-weight:500;font-variation-settings:'wdth' 110}
h3{font-size:16px;line-height:24px;font-weight:600;letter-spacing:0;color:var(--md-sys-color-on-surface)}
.card{padding:20px 22px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container-low)}
.locations,.rules,.phases{list-style:none;padding:0;margin:0;display:grid;gap:8px}
.loc{position:relative;display:grid;gap:12px;padding:16px 18px;border:0;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container-high);animation:rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both;transition:border-radius var(--motion-medium,400ms) var(--motion-spring),background-color var(--motion-control-duration,180ms) var(--motion-emphasized),box-shadow var(--motion-medium,400ms) var(--motion-emphasized)}
.loc:hover{border-radius:var(--shape-corner-extra-large,28px)}
.loc:nth-child(2){animation-delay:40ms}.loc:nth-child(3){animation-delay:80ms}.loc:nth-child(n+4){animation-delay:120ms}
.loc[data-offline=true]{background:var(--md-sys-color-error-container);color:var(--md-sys-color-on-error-container)}
.head{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
.head .name{font-size:16px;font-weight:600;flex:1 1 160px;min-width:0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:12px;align-items:center}
.badge{display:inline-flex;align-items:center;min-height:28px;padding:0 12px;border-radius:var(--shape-corner-full,999px);font-size:12px;font-weight:600;background:var(--md-sys-color-surface-variant);color:var(--md-sys-color-on-surface-variant);white-space:nowrap;transition:background-color var(--motion-medium,400ms) var(--motion-emphasized),color var(--motion-medium,400ms) var(--motion-emphasized)}
.badge[data-ok=true]{background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container)}
.badge[data-ok=false]{background:var(--md-sys-color-error-container);color:var(--md-sys-color-on-error-container)}
.meta{color:var(--md-sys-color-on-surface-variant);font-size:13px;line-height:18px}
.pct{font-weight:600;font-variant-numeric:tabular-nums;font-size:22px;line-height:28px}
.bar{display:flex;gap:4px;height:16px;border-radius:var(--shape-corner-full,999px);overflow:hidden;background:var(--md-sys-color-surface-container-highest)}
.bar span{height:100%;min-width:0;border-radius:var(--shape-corner-full,999px);transition:flex-grow var(--motion-medium,400ms) var(--motion-emphasized)}
.legend{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:12px;color:var(--md-sys-color-on-surface-variant)}
.legend i{display:inline-block;width:12px;height:12px;border-radius:var(--shape-corner-full,999px);margin-inline-end:6px;vertical-align:-1px}
.check{display:flex;align-items:center;gap:12px;min-height:48px}
.notice{padding:14px 18px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-tertiary-container);color:var(--md-sys-color-on-tertiary-container);animation:rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}
.held{padding:16px 18px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-error-container);color:var(--md-sys-color-on-error-container);display:grid;gap:8px;animation:rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}
.error{color:var(--md-sys-color-error);margin:0}
.safety{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 12px 12px 20px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container)}
.safety label{flex:1 1 220px;min-width:0;font-weight:500}
.info{min-width:32px;min-height:32px;width:32px;height:32px;padding:0;border:0;border-radius:var(--shape-corner-full,999px);background:color-mix(in srgb,currentColor 12%,transparent);color:inherit;font:600 14px/1 var(--mfe-font,system-ui);cursor:pointer;transition:background-color var(--motion-control-duration,180ms) var(--motion-emphasized),border-radius var(--motion-medium,400ms) var(--motion-spring)}
.info:hover{background:color-mix(in srgb,currentColor 20%,transparent);border-radius:var(--shape-corner-medium,12px)}
.info:focus-visible{outline:3px solid var(--md-sys-color-secondary);outline-offset:2px}
.phases{grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr))}
.phases li{display:flex;gap:10px;align-items:center;min-height:48px;box-sizing:border-box;border:0;border-radius:var(--shape-corner-full,999px);padding:8px 16px;background:var(--md-sys-color-surface-container-high);color:var(--md-sys-color-on-surface-variant);transition:background-color var(--motion-medium,400ms) var(--motion-emphasized),color var(--motion-medium,400ms) var(--motion-emphasized)}
.phases li[aria-current=step]{background:var(--md-sys-color-primary);color:var(--md-sys-color-on-primary);font-weight:600}
.phases li[data-state=complete]{background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container)}
.phase-label{margin-inline-start:auto;font-size:.8em;text-align:end}
.phases li[aria-current=step]::before{content:'';flex:none;width:10px;height:10px;border-radius:var(--shape-corner-full,999px);background:currentColor;animation:pulse calc(var(--motion-medium,400ms) * 3) ease-in-out infinite alternate}
.rule{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr) auto;gap:8px;align-items:center;padding:4px 4px 4px 12px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container)}
.actions{display:flex;flex-wrap:wrap;gap:8px}
.actions>:is(md-filled-button,md-outlined-button,md-text-button,md-filled-tonal-button){transition:transform var(--motion-control-duration,180ms) var(--motion-emphasized)}
.actions>:is(md-filled-button,md-outlined-button,md-text-button,md-filled-tonal-button):active{transform:scale(.96)}
[data-icon] svg{display:block;width:18px;height:18px;fill:currentColor;stroke:none}
#split-title{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.github-card{margin-block:16px}
.github-status{margin:0;font-weight:600;overflow-wrap:anywhere}
.github-code-box{display:grid;gap:8px;padding:20px 22px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container);animation:pop var(--motion-medium,400ms) var(--motion-spring) both}
.github-code-box[hidden],.github-card md-filled-button[hidden],.github-card md-outlined-button[hidden],.github-card md-filled-tonal-button[hidden],.github-card md-text-button[hidden]{display:none}
.github-code{font:600 clamp(24px,7cqi,40px)/1.2 var(--mfe-mono,ui-monospace,monospace);letter-spacing:.08em;user-select:text;overflow-wrap:anywhere}
.github-code-box .meta{color:inherit}
.files{max-height:160px;overflow:auto;padding:10px 14px;border-radius:var(--shape-corner-medium,12px);background:var(--md-sys-color-surface-container-lowest);font-family:var(--mfe-mono,ui-monospace,monospace);font-size:12px}
md-linear-progress{width:100%;--md-linear-progress-track-shape:var(--shape-corner-full,999px);--md-linear-progress-track-height:8px;--md-linear-progress-active-indicator-height:8px}
select,input.native{min-height:48px;border-radius:var(--shape-corner-medium,12px)}
@keyframes rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes pop{from{opacity:0;transform:scale(.85)}to{opacity:1;transform:none}}
@keyframes pulse{from{transform:scale(.7);opacity:.6}to{transform:scale(1.1);opacity:1}}
@media(prefers-reduced-motion:reduce){:host,*,*::before,*::after{animation:none!important;transition:none!important}}
:host-context([data-motion=off]),:host-context([data-motion=reduced]),:host-context([data-low-stimulation=true]){animation:none!important}
:host-context([data-motion=off]) *,:host-context([data-motion=off]) *::before,:host-context([data-motion=reduced]) *,:host-context([data-motion=reduced]) *::before,:host-context([data-low-stimulation=true]) *,:host-context([data-low-stimulation=true]) *::before{animation:none!important;transition:none!important}
@media(forced-colors:active){.loc,.card,.phases li,.rule{border:1px solid CanvasText}}
@media(max-width:420px){.rule{grid-template-columns:minmax(0,1fr)}}`;

/** Split storage: spread encrypted parts across several locations. The host does the work; this page edits the plan and shows the job. */
export class SplitStoragePanel extends SurfaceElement {
  constructor() {
    super();
    this.pollMs = POLL_MS; this.services = {}; this.translateText = value => value; this.getVaultState = () => null; this.disposed = false;
    this.status = null; this.draft = null; this.previewPlan = null; this.previewStale = false; this.error = ''; this.message = ''; this.pending = false; this.loading = false; this.failed = false;
    this.timer = null; this.rows = new Map(); this.ruleRows = []; this.infoIcons = null;
    this.style(STYLE + MAP_STYLE + GITHUB_SIGN_IN_STYLE + SPLIT_SETUP_STYLE + TONE_STYLE);
    this.heading = element('h2', { id: 'split-title' }); this.intro = element('p', { class: 'meta' });
    this.unavailableText = element('p', { role: 'status', 'aria-live': 'polite' });
    this.body = element('div', { class: 'stack protect' });
    // Signing in to GitHub does not need an open drive, so it is always here.
    this.github = new GithubSignInPanel();
    this.cheapCard = element('section', { class: 'card cheap-card', 'aria-label': 'Cheap LFS' }); this.cheapCard.hidden = true; this.cheapFor = null;
    this.ghCols = element('div', { class: 'gh-cols' }, [this.github.root, this.cheapCard]);
    this.github.onChange = () => this.renderCheap();
    // The location map leads, as on the Split storage board; the Cheap LFS account follows it.
    this.shadowRoot.append(element('section', { 'aria-labelledby': 'split-title' }, [this.heading, this.intro, this.unavailableText, this.body, this.ghCols]));
    this.build();
    this.render();
  }

  t(key, values) {
    const [en, yue] = SPLIT_COPY[key] || [key, key], translated = this.translateText(en);
    const base = translated !== en ? translated : localized({ en, yue }, this.language === 'zh-HK' ? 'yue' : this.language);
    return values ? fill(base, values) : base;
  }
  available() { return SPLIT_METHODS.every(name => typeof this.services[name] === 'function'); }
  configure({ services = {}, translate = value => value, language = 'en', getVaultState = () => null } = {}) {
    this.services = services; this.translateText = translate; this.language = language; this.getVaultState = getVaultState;
    this.github.configure(services, language); void this.load(); return this;
  }
  setLanguage(language) { this.language = language; this.github.setLanguage(language); this.render(); }
  setVaultState() { if (this.available() && !this.pending && !this.loading) void this.load(); }
  focusStart() { this.safetySwitch.focus?.(); }

  /** Builds the fixed controls once. Rows for locations and rules are rebuilt when they are added or removed. */
  build() {
    const button = (key, tag = 'md-outlined-button') => { const node = withIcon(element(tag, { type: 'button' }), SPLIT_BUTTON_ICONS[key] || 'check'); node.addEventListener('click', () => { if (!node.disabled) void this[key](); }); return node; };
    this.locationHeading = element('h3'); this.locationList = element('ul', { class: 'locations' });
    this.addFolderButton = button('addFolder'); this.addRegistryButton = button('addRegistry'); this.addCheapLfsButton = button('addCheapLfs');
    this.bar = element('div', { class: 'bar', role: 'img' }); this.legend = element('div', { class: 'legend' });
    this.copiesInput = element('input', { type: 'number', min: '1', step: '1' }); this.copiesInput.addEventListener('input', () => { this.draft.copies = Number(this.copiesInput.value); this.touch(); });
    this.copiesHelp = element('p', { class: 'meta' }); this.copiesWarningNode = element('p', { class: 'notice', role: 'note' }); this.granularity = element('p', { class: 'meta' });
    this.rulesHeading = element('h3'); this.rulesHelp = element('p', { class: 'meta' }); this.ruleList = element('ul', { class: 'rules' }); this.addRuleButton = button('addRule');
    this.mirrorHeading = element('h3'); this.mirrorIntro = element('p', { class: 'meta' }); this.mirrorList = element('ul', { class: 'locations' }); this.mirrorEmpty = element('p', { class: 'meta' }); this.mirrorRestore = element('p', { class: 'meta' });
    this.addMirrorFolderButton = button('addMirrorFolder'); this.addMirrorRegistryButton = button('addMirrorRegistry'); this.addMirrorCheapLfsButton = button('addMirrorCheapLfs'); this.updateMirrorsButton = button('updateMirrors', 'md-filled-button'); this.openMirrorButton = button('openMirrorDrive', 'md-text-button');
    this.safetySwitch = element('md-switch', { id: 'split-safety' }); this.safetySwitch.selected = true;
    this.safetySwitch.addEventListener('change', () => void this.setSafety(this.safetySwitch.selected === true));
    this.safetyLabel = element('label', { for: 'split-safety' });
    this.copiesInput.id = 'split-copies';
    this.safetyHelp = element('p', { class: 'meta' });
    this.planHeading = element('h3'); this.planText = element('p', { role: 'status', 'aria-live': 'polite' }); this.planUnavailable = element('p'); this.planFiles = element('ul', { class: 'files' }); this.planStale = element('p', { class: 'meta' });
    this.heldBox = element('div', { class: 'held', role: 'alert' }); this.heldTitle = element('p'); this.heldReason = element('p'); this.retryButton = button('retry', 'md-filled-button'); this.heldBox.append(this.heldTitle, this.heldReason, this.retryButton);
    this.jobHeading = element('h3'); this.phaseList = element('ol', { class: 'phases' }); this.progress = element('md-linear-progress', { value: 0 }); this.jobText = element('p', { role: 'status', 'aria-live': 'polite' });
    this.messageNode = element('p', { role: 'status', 'aria-live': 'polite' }); this.errorNode = element('p', { class: 'error', role: 'alert' }); this.busyNode = element('p', { class: 'meta' });
    this.securityNode = element('p', { class: 'meta' }); this.labelHint = element('p', { class: 'meta' });
    this.buttons = {};
    for (const [key, tag] of [['preview', 'md-outlined-button'], ['save', 'md-outlined-button'], ['apply', 'md-filled-button'], ['cancel', 'md-outlined-button'], ['verify', 'md-outlined-button'], ['bringBack', 'md-outlined-button'], ['refresh', 'md-text-button']]) {
      this.buttons[key] = button(key === 'cancel' ? 'cancelJob' : key === 'refresh' ? 'load' : key === 'bringBack' ? 'bringBack' : key, tag);
    }
    const safetyRow = element('div', { class: 'safety' }, [this.safetyLabel, this.safetySwitch]);
    // The page is grouped into cards: the map of locations, the real-time mirror, and the copies and safety settings.
    this.map = createLocationMap(document); this.lane = createMirrorLane(document);
    this.mapHost = element('div', { class: 'map-host' }); if (this.map) this.mapHost.append(this.map.element);
    this.mirrorBadge = element('span', { class: 'mirror-state', role: 'status' }); this.mirrorLine = element('p', { class: 'mirror-line', role: 'status', 'aria-live': 'polite' });
    const mapCard = element('section', { class: 'card map-card' }, [this.locationHeading, this.mapHost, this.bar, this.legend, element('div', { class: 'actions' }, [this.addFolderButton, this.addRegistryButton, this.addCheapLfsButton]), this.labelHint]);
    const mirrorCard = element('section', { class: 'card mirror-card' }, [element('div', { class: 'card-head' }, [this.mirrorHeading, this.mirrorBadge]), ...(this.lane ? [this.lane.element] : []), this.mirrorLine, this.mirrorIntro, this.mirrorList, this.mirrorEmpty,
      element('div', { class: 'actions' }, [this.addMirrorFolderButton, this.addMirrorRegistryButton, this.addMirrorCheapLfsButton, this.updateMirrorsButton]), this.mirrorRestore, this.openMirrorButton]);
    const settingsCard = element('section', { class: 'card settings-card' }, [element('div', { class: 'check' }, [this.copiesInput]), this.copiesHelp, this.copiesWarningNode, this.granularity, safetyRow, this.safetyHelp]);
    this.planRows = element('ul', { class: 'sp-rows', 'aria-label': 'Plan' });
    const planCard = element('section', { class: 'card plan-card' }, [element('div', { class: 'sp-head' }, [iconTile('eye'), this.planHeading]), this.planRows, this.planText, this.planUnavailable, this.planFiles, this.planStale, element('div', { class: 'actions' }, [this.buttons.preview, this.buttons.save])]);
    this.body.append(element('div', { class: 'protect-grid' }, [mapCard, element('div', { class: 'protect-side' }, [mirrorCard, settingsCard])]), this.locationList,
      this.rulesHeading, this.rulesHelp, this.ruleList, this.addRuleButton,
      planCard,
      this.heldBox, this.jobHeading, this.phaseList, this.progress, this.jobText,
      element('div', { class: 'actions' }, Object.entries(this.buttons).filter(([key]) => key !== 'preview' && key !== 'save').map(([, node]) => node)), this.busyNode, this.messageNode, this.errorNode, this.securityNode);
  }

  async load() {
    if (this.disposed) return;
    if (!this.available()) { this.status = null; this.render(); return; }
    if (this.getVaultState()?.locked) { this.status = null; this.render(); return; }
    this.loading = true; this.failed = false; this.render();
    try {
      const status = normalizeSplitStatus(await this.services.splitStorageStatus());
      if (this.disposed) return;
      const editing = this.draft && this.dirty && !status.job;
      const finished = this.status?.job?.active === true && status.job?.phase === 'done' && !status.safetyHeld;
      this.status = status;
      try { this.services.splitObserved?.(status); } catch { /* a watcher failing never blocks the page */ }
      if (finished) this.services.splitFinished?.();
      if (!editing) { this.draft = draftFromStatus(status); this.dirty = false; this.previewPlan = null; this.previewStale = false; this.rebuildRows(); }
      this.schedulePoll();
    } catch { if (!this.disposed) this.failed = true; }
    finally { if (!this.disposed) { this.loading = false; this.render(); } }
  }
  schedulePoll() {
    clearTimeout(this.timer);
    if (this.disposed || !this.status?.job?.active) return;
    this.timer = setTimeout(() => { if (!this.loading && !this.pending) void this.load(); else this.schedulePoll(); }, this.pollMs);
  }
  get busy() { return this.pending || this.loading || Boolean(this.status?.job?.active && !this.status.safetyHeld); }

  touch() { this.dirty = true; this.previewStale = Boolean(this.previewPlan); this.error = ''; this.renderDerived(); }

  /** Rebuilds the location and rule rows from the draft. Called only when rows are added, removed or reloaded. */
  rebuildRows() {
    this.rows.clear(); this.locationList.replaceChildren();
    this.mirrorList.replaceChildren();
    for (const loc of this.draft?.locations || []) (loc.role === 'mirror' ? this.mirrorList : this.locationList).append(this.locationRow(loc));
    this.ruleList.replaceChildren(); this.ruleRows = [];
    (this.draft?.rules || []).forEach((rule, index) => this.ruleList.append(this.ruleRow(rule, index)));
  }
  locationRow(loc) {
    const isMain = loc.id === 'main', mirror = loc.role === 'mirror';
    const refs = {};
    refs.name = element('span', { class: 'name' }); refs.kind = element('span', { class: 'badge' }); refs.state = element('span', { class: 'badge' }); refs.removable = element('span', { class: 'badge' });
    refs.label = element('input', { type: 'text', value: loc.label, maxLength: 80 }); refs.label.addEventListener('input', () => { loc.label = refs.label.value; this.touch(); });
    const remote = loc.kind === 'registry' || loc.kind === 'cheaplfs';
    refs.target = isMain ? null : element('input', { type: 'text', value: remote ? loc.repository : loc.path });
    refs.target?.addEventListener('input', () => { if (remote) loc.repository = refs.target.value; else loc.path = refs.target.value; this.touch(); });
    // Cheap LFS: optional release name, the 1.5 GB per-file note, and real-time sync for mirrors.
    refs.tag = loc.kind === 'cheaplfs' ? element('input', { type: 'text', value: loc.tag || '', maxLength: 64 }) : null;
    refs.tag?.addEventListener('input', () => { loc.tag = refs.tag.value; this.touch(); });
    refs.cheapNote = loc.kind === 'cheaplfs' ? element('p', { class: 'meta' }) : null;
    refs.realtime = loc.kind === 'cheaplfs' && mirror ? element('input', { type: 'checkbox', checked: loc.realtime !== false }) : null;
    refs.realtime?.addEventListener('change', () => { loc.realtime = refs.realtime.checked === true; this.touch(); });
    refs.realtimeLabel = refs.realtime ? element('label', {}, [refs.realtime, element('span', {})]) : null;
    refs.syncing = loc.kind === 'cheaplfs' && mirror ? element('p', { class: 'meta', role: 'status', 'aria-live': 'polite' }) : null;
    refs.choose = !isMain && loc.kind === 'folder' ? withIcon(element('md-outlined-button', { type: 'button' }), 'folder') : null;
    refs.choose?.addEventListener('click', () => void this.chooseFolder(loc));
    refs.weight = mirror ? null : element('input', { type: 'number', min: '1', step: 'any', value: String(loc.weight) }); refs.weight?.addEventListener('input', () => { loc.weight = Number(refs.weight.value); this.touch(); });
    refs.capacity = mirror ? null : element('input', { type: 'number', min: '0', step: 'any', value: String(loc.capacityBytes ? Math.round(loc.capacityBytes / 1073741824 * 100) / 100 : 0) });
    refs.capacity?.addEventListener('input', () => { loc.capacityBytes = Math.round(Number(refs.capacity.value) * 1073741824); this.touch(); });
    refs.enabled = isMain || mirror ? null : element('input', { type: 'checkbox', checked: loc.enabled }); refs.enabled?.addEventListener('change', () => { loc.enabled = refs.enabled.checked === true; this.touch(); });
    refs.remove = isMain ? null : withIcon(element('md-text-button', { type: 'button' }), 'delete'); refs.remove?.addEventListener('click', () => this.removeLocation(loc.id));
    refs.share = mirror ? null : element('input', { type: 'range', min: '1', max: '99', step: '1', value: '50' });
    refs.share?.addEventListener('input', () => { const weight = weightForPercent(this.draft.locations, loc.id, Number(refs.share.value)); if (weight === null) return; loc.weight = weight; if (refs.weight) refs.weight.value = String(weight); this.touch(); });
    refs.percent = mirror ? null : element('span', { class: 'pct' }); refs.mirrorState = mirror ? element('p', { class: 'mirror-state', role: 'status' }) : null; refs.sameDisk = mirror ? element('p', { class: 'notice', role: 'note' }) : null;
    refs.verify = mirror ? withIcon(element('md-outlined-button', { type: 'button' }), 'shield') : null; refs.verify?.addEventListener('click', () => void this.verifyMirror(loc.id)); refs.meta = element('p', { class: 'meta' }); refs.errorText = element('p', { class: 'error' });
    refs.path = isMain ? element('p', { class: 'meta' }) : null;
    const item = element('li', { class: 'loc', 'data-id': loc.id }, [
      element('div', { class: 'head' }, [refs.name, refs.kind, refs.state, refs.removable]),
      element('div', { class: 'grid' }, [refs.label, ...(refs.target ? [refs.target] : []), ...(refs.tag ? [refs.tag] : []), ...(refs.realtimeLabel ? [refs.realtimeLabel] : []), ...(refs.choose ? [refs.choose] : []), ...(refs.weight ? [refs.weight, refs.capacity] : []), ...(refs.enabled ? [refs.enabled] : [])]),
      ...(refs.path ? [refs.path] : []), ...(refs.percent ? [element('div', { class: 'share-row' }, [refs.percent, refs.share])] : []), ...(refs.cheapNote ? [refs.cheapNote] : []), ...(refs.syncing ? [refs.syncing] : []), refs.meta, ...(refs.mirrorState ? [refs.mirrorState, refs.sameDisk] : []), refs.errorText, ...(refs.verify ? [element('div', { class: 'actions' }, [refs.verify, ...(refs.remove ? [refs.remove] : [])])] : refs.remove ? [refs.remove] : [])]);
    refs.item = item; this.rows.set(loc.id, refs);
    return item;
  }
  ruleRow(rule, index) {
    const match = element('input', { type: 'text', value: rule.match }); match.addEventListener('input', () => { rule.match = match.value; this.touch(); });
    const where = element('select', {}); where.addEventListener('change', () => { rule.location = where.value; this.touch(); });
    const up = withIcon(element('md-text-button', { type: 'button' }), 'arrow_up'), down = withIcon(element('md-text-button', { type: 'button' }), 'arrow_down'), remove = withIcon(element('md-text-button', { type: 'button' }), 'delete');
    up.addEventListener('click', () => this.moveRule(index, -1)); down.addEventListener('click', () => this.moveRule(index, 1)); remove.addEventListener('click', () => this.removeRule(index));
    const item = element('li', { class: 'rule' }, [match, where, element('div', { class: 'actions' }, [up, down, remove])]);
    this.ruleRows.push({ match, where, up, down, remove, rule });
    return item;
  }

  render() {
    const unavailable = !this.available(), locked = this.getVaultState()?.locked === true;
    this.heading.textContent = this.t('title'); this.intro.textContent = this.t('intro');
    this.unavailableText.textContent = unavailable ? this.t('unavailable') : locked ? this.t('unlockFirst') : this.loading && !this.status ? this.t('loading') : this.failed ? this.t('statusFailed') : '';
    const ready = !unavailable && !locked && this.status && this.draft;
    this.body.hidden = !ready;
    if (!ready) { if (this.available() && !locked && this.failed) this.buttons.refresh.hidden = false; return; }
    this.locationHeading.textContent = this.t('locations'); this.addFolderButton.textContent = this.t('addFolder'); this.addRegistryButton.textContent = this.t('addRegistry'); this.addCheapLfsButton.textContent = this.t('addCheapLfs');
    this.labelHint.textContent = this.t('labelHint');
    this.copiesInput.label = this.t('copies'); this.copiesInput.setAttribute('aria-label', this.t('copies')); this.copiesHelp.textContent = this.t('copiesHelp'); this.granularity.textContent = this.t('granularity');
    this.mirrorHeading.textContent = this.t('mirrors'); this.mirrorIntro.textContent = this.t('mirrorsIntro'); this.mirrorRestore.textContent = this.t('mirrorRestore'); this.mirrorEmpty.textContent = this.t('mirrorsNone');
    this.addMirrorFolderButton.textContent = this.t('addMirrorFolder'); this.addMirrorRegistryButton.textContent = this.t('addMirrorRegistry'); this.addMirrorCheapLfsButton.textContent = this.t('addMirrorCheapLfs'); this.updateMirrorsButton.textContent = this.t('updateMirrors'); this.openMirrorButton.textContent = this.t('openMirrorDrive');
    this.rulesHeading.textContent = this.t('rules'); this.rulesHelp.textContent = this.t('rulesHelp'); this.addRuleButton.textContent = this.t('addRule');
    this.safetyLabel.textContent = this.t('safety'); this.safetySwitch.setAttribute('aria-label', this.t('safety')); this.safetySwitch.selected = this.draft.safetyBackup !== false;
    this.safetyHelp.textContent = this.t('safetyHelp');
    this.planHeading.textContent = this.t('plan'); this.jobHeading.textContent = this.t('job'); this.securityNode.textContent = this.t('securityNote'); this.busyNode.textContent = this.busy ? this.t('busyNote') : '';
    this.retryButton.textContent = this.t('retry');
    for (const [key, node] of Object.entries(this.buttons)) node.textContent = this.t(key);
    this.refreshRowText(); this.renderDerived();
    this.infoIcons ??= this.mountInfo();
    this.infoIcons?.refresh?.();
  }
  mountInfo() { try { return mountSplitInfoIcons(this.shadowRoot, { getLanguage: () => this.language }); } catch { return null; } }

  /** Text that depends on language or status but not on the draft numbers. */
  refreshRowText() {
    const byId = new Map((this.status?.locations || []).map(row => [row.id, row]));
    for (const loc of this.draft.locations) {
      const refs = this.rows.get(loc.id); if (!refs) continue;
      const live = byId.get(loc.id) || loc, isMain = loc.id === 'main';
      const kindText = loc.kind === 'registry' ? this.t('registryKind') : loc.kind === 'cheaplfs' ? this.t('cheapLfsKind') : this.t('folderKind');
      refs.name.textContent = isMain ? this.t('main') : loc.label || kindText;
      refs.kind.textContent = kindText;
      refs.state.textContent = live.connected === false ? this.t('disconnected') : this.t('connected'); refs.state.dataset.ok = String(live.connected !== false);
      refs.removable.textContent = this.t('removable'); refs.removable.hidden = !live.removable;
      refs.label.label = this.t('label'); refs.label.setAttribute('aria-label', this.t('label'));
      if (refs.target) { const text = this.t(loc.kind === 'registry' ? 'repository' : loc.kind === 'cheaplfs' ? 'cheapLfsRepository' : 'path'); refs.target.label = text; refs.target.setAttribute('aria-label', text); }
      if (refs.tag) { refs.tag.label = this.t('cheapLfsTag'); refs.tag.setAttribute('aria-label', this.t('cheapLfsTag')); }
      if (refs.cheapNote) refs.cheapNote.textContent = this.t('cheapLfsLimit', { tag: live.tag || loc.tag || '-' }) + ' ' + this.t('cheapLfsSignIn') + (refs.realtime ? ' ' + this.t('realtimeHint') : '');
      if (refs.realtime) { refs.realtimeLabel.lastChild.textContent = this.t('realtime'); refs.realtime.setAttribute('aria-label', this.t('realtime') + ': ' + (loc.label || loc.id)); }
      if (refs.syncing) { const p = live.progress; refs.syncing.textContent = live.syncing && p ? this.t('syncing', { done: p.uploadedFiles, total: p.totalFiles, size: formatBytes(p.uploadedBytes) }) : ''; refs.syncing.hidden = !(live.syncing && p); }
      if (refs.choose) refs.choose.textContent = this.t('choose');
      if (refs.weight) { refs.weight.label = this.t('weight'); refs.weight.setAttribute('aria-label', this.t('weight')); refs.capacity.label = this.t('capacity'); refs.capacity.setAttribute('aria-label', this.t('capacity')); }
      if (refs.enabled) { refs.enabled.setAttribute('aria-label', this.t('enabled') + ': ' + (loc.label || loc.id)); }
      if (refs.remove) { refs.remove.textContent = this.t('remove'); refs.remove.setAttribute('aria-label', this.t('remove') + ': ' + (loc.label || loc.id)); }
      if (refs.path) refs.path.textContent = this.t('mainHint') + (live.path ? ' · ' + live.path : '');
      const free = live.freeBytes === null || live.freeBytes === undefined ? this.t('freeUnknown') : this.t('free', { size: formatBytes(live.freeBytes) });
      refs.meta.textContent = free + ' · ' + this.t('stored', { parts: live.storedParts ?? 0, size: formatBytes(live.storedBytes ?? 0) });
      refs.errorText.textContent = live.lastError || ''; refs.errorText.hidden = !live.lastError;
      refs.item.dataset.offline = String(live.connected === false);
      if (refs.mirrorState) {
        refs.mirrorState.textContent = live.lastUpdated || live.upToDate !== false ? (live.upToDate !== false ? this.t('mirrorUpToDate') : this.t('mirrorBehindSince', { time: formatTime(live.lastUpdated) }) + ' · ' + this.t('mirrorBehind', { parts: live.behindParts, size: formatBytes(live.behindBytes) })) : this.t('mirrorNever');
        refs.mirrorState.dataset.upToDate = String(live.upToDate !== false);
        refs.mirrorState.textContent += live.lastUpdated ? ' · ' + this.t('mirrorLastUpdated', { time: formatTime(live.lastUpdated) }) : '';
        refs.sameDisk.textContent = this.t('sameDisk'); refs.sameDisk.hidden = live.sameDisk !== true;
        refs.verify.textContent = this.t('verify'); refs.verify.disabled = this.pending || typeof this.services.verifyMirror !== 'function';
      }
    }
    this.ruleRows.forEach(row => {
      row.match.label = this.t('ruleMatch'); row.match.setAttribute('aria-label', this.t('ruleMatch'));
      row.where.setAttribute('aria-label', this.t('ruleLocation')); row.where.replaceChildren();
      for (const [value, text] of [['spread', this.t('spread')], ...this.draft.locations.filter(loc => loc.role !== 'mirror').map(loc => [loc.id, loc.id === 'main' ? this.t('main') : loc.label || loc.id])]) row.where.append(element('option', { value, text, selected: row.rule.location === value }));
      row.where.value = row.rule.location;
      // Icon-only: the filled arrow symbols carry the direction and the names stay for assistive technology.
      row.up.setAttribute('aria-label', this.t('moveUp')); row.up.title = this.t('moveUp'); row.down.setAttribute('aria-label', this.t('moveDown')); row.down.title = this.t('moveDown');
      row.remove.textContent = this.t('removeRule'); row.remove.setAttribute('aria-label', this.t('removeRule'));
    });
  }

  /** Everything that follows from the draft numbers or the status: shares, the bar, warnings, the plan and the job. */
  renderDerived() {
    if (!this.draft || !this.status) return;
    const percents = sharePercents(this.draft.locations);
    const legend = [], segments = [];
    this.draft.locations.forEach((loc, index) => {
      const percent = percents.get(loc.id) ?? 0, refs = this.rows.get(loc.id);
      if (refs?.percent) refs.percent.textContent = this.t('percent') + ' ' + percent + '%';
      if (percent > 0) {
        // The page forbids inline style attributes, so the share uses CSSOM and the colour comes from the tone rules.
        const tone = String(index % 4), segment = element('span', { 'data-tone': tone });
        segment.style?.setProperty?.('flex-grow', String(percent));
        segments.push(segment);
        legend.push(element('span', {}, [element('i', { 'data-tone': tone }), element('span', { text: (loc.id === 'main' ? this.t('main') : loc.label || loc.id) + ' ' + percent + '%' })]));
      }
    });
    this.bar.replaceChildren(...segments); this.legend.replaceChildren(...legend);
    this.renderProtect(percents);
    this.bar.setAttribute('aria-label', this.t('splitBar') + ': ' + this.draft.locations.filter(loc => (percents.get(loc.id) ?? 0) > 0).map(loc => (loc.id === 'main' ? this.t('main') : loc.label || loc.id) + ' ' + percents.get(loc.id) + '%').join(', '));
    this.copiesInput.value = String(this.draft.copies);
    this.copiesWarningNode.textContent = this.t('copiesWarning'); this.copiesWarningNode.hidden = !copiesWarning(this.draft.copies, this.draft.locations);
    this.safetySwitch.selected = this.draft.safetyBackup !== false;
    const plan = this.previewPlan || this.status.plan;
    this.planText.textContent = plan.movesPending > 0 ? this.t('planMoves', { parts: plan.movesPending, size: formatBytes(plan.bytesToMove) }) : this.t('planNone');
    this.planUnavailable.textContent = plan.unavailableCount > 0 ? this.t('planUnavailable', { count: plan.unavailableCount }) : this.t('planUnavailableNone');
    const more = plan.unavailableCount - plan.unavailableFiles.length;
    this.planFiles.replaceChildren(...plan.unavailableFiles.map(path => element('li', { text: path })), ...(more > 0 ? [element('li', { text: this.t('planMore', { count: more }) })] : []));
    this.planFiles.hidden = !plan.unavailableFiles.length; this.planStale.textContent = this.t('planStale'); this.planStale.hidden = !this.previewStale;
    this.renderPlanRows(plan, percents);
    const job = this.status.job, held = this.status.safetyHeld;
    this.heldBox.hidden = !held; this.heldTitle.textContent = this.t('held');
    this.heldReason.textContent = this.status.heldReason ? this.t('heldReason', { reason: this.status.heldReason }) : this.t('heldNoReason');
    const running = Boolean(job?.active && !held);
    this.jobHeading.hidden = !job; this.phaseList.hidden = !job; this.progress.hidden = !job; this.jobText.textContent = job ? this.jobSummary(job) : this.t('jobIdle');
    const phases = this.status.safetyBackup ? PHASES : PHASES.filter(phase => phase !== 'verifying');
    const current = running ? phases.indexOf(job.phase) : -1;
    this.phaseList.replaceChildren(...phases.map((phase, index) => {
      const label = this.t('phase' + phase[0].toUpperCase() + phase.slice(1));
      const stage = (!held && job?.phase === 'done') || current > index ? 'complete'
        : current === index ? 'current' : current >= 0 ? 'upcoming' : null;
      const item = element('li', { text: label });
      if (stage === 'current') item.setAttribute('aria-current', 'step');
      if (stage) {
        item.dataset.state = stage;
        item.append(element('span', { class: 'phase-label', text: this.t(`stage-${stage}`) }));
      }
      return item;
    }));
    this.progress.value = jobPercent(job) / 100; this.progress.setAttribute('aria-label', this.t('job'));
    const unavailable = !this.available(), idle = !running && !this.pending, disabled = this.pending || this.loading;
    this.buttons.cancel.hidden = !running; this.buttons.cancel.disabled = this.pending;
    for (const key of ['preview', 'save', 'apply', 'verify', 'bringBack', 'addFolder', 'addRegistry', 'addCheapLfs', 'addRule']) { const node = this.buttons[key] || this[key + 'Button']; if (node) node.disabled = unavailable || disabled || !idle; }
    this.buttons.bringBack.disabled ||= !(this.status.enabled || this.status.locations.some(row => row.id !== 'main' && row.storedParts > 0));
    this.retryButton.disabled = disabled || running;
    const mirrors = this.draft.locations.filter(loc => loc.role === 'mirror');
    this.mirrorEmpty.hidden = mirrors.length > 0;
    this.addMirrorFolderButton.disabled = this.addMirrorRegistryButton.disabled = this.addMirrorCheapLfsButton.disabled = unavailable || disabled || !idle;
    this.updateMirrorsButton.disabled = unavailable || disabled || !idle || !mirrors.length || typeof this.services.updateMirrors !== 'function';
    this.openMirrorButton.hidden = typeof this.services.openExistingDrive !== 'function';
    this.busyNode.textContent = running ? this.t('busyNote') : '';
    this.renderCheap();
    this.messageNode.textContent = this.message; this.errorNode.textContent = this.error ? (SPLIT_COPY[this.error] ? this.t(this.error) : this.error) : ''; this.errorNode.hidden = !this.error;
  }
  /** The plan preview rows with icon tiles: summary rows from the plan, then one row per place with its share and stored parts. */
  renderPlanRows(plan, percents) {
    const rows = planPreviewRows(plan, this.draft.locations, percents, { moves: this.t('planMovesLabel'), bytes: this.t('planBytesLabel'), bytesValue: formatBytes(plan.bytesToMove), risk: this.t('planRiskLabel'), name: loc => (loc.id === 'main' ? this.t('main') : loc.label || loc.id) });
    const signature = JSON.stringify(rows); if (this.planSignature === signature) return; this.planSignature = signature;
    this.planRows.replaceChildren(...rows.map((row, index) => {
      const item = element('li', { class: 'sp-row', 'data-warn': String(row.warn === true) }, [iconTile(row.icon), element('span', { class: 'sp-label', text: row.label }), element('span', { class: 'sp-value', text: row.value })]);
      item.style?.setProperty?.('--sp-i', String(index)); return item;
    }));
  }
  /** The Cheap LFS settings beside the GitHub sign-in, bound to the real draft location. Save needs a verified sign-in. */
  renderCheap() {
    const ready = Boolean(this.draft && this.status) && !this.body.hidden, loc = ready ? cheapLfsLocation(this.draft) : null;
    this.cheapCard.hidden = !ready; this.ghCols.dataset.two = String(ready);
    if (!ready) { this.cheapFor = null; return; }
    const signedIn = githubVerified(this.github.view), live = (this.status.locations || []).find(row => row.id === loc?.id);
    if (this.cheapFor !== (loc?.id ?? 'none') || this.cheapLoc !== loc) this.buildCheapCard(loc);
    const c = this.cheap; c.title.textContent = this.t('cheapCardTitle');
    c.chip.textContent = signedIn && live?.connected !== false && loc ? this.t('connected') : this.t('disconnected'); c.chip.dataset.ok = String(signedIn && live?.connected !== false && Boolean(loc));
    if (!loc) { c.none.textContent = this.t('cheapNone'); c.addButton.textContent = this.t('addCheapLfs'); c.addButton.disabled = this.busy; return; }
    c.intro.textContent = this.t('cheapLfsSignIn');
    for (const [field, node, label] of [['repository', c.repo, 'cheapLfsRepository'], ['label', c.label, 'label'], ['weight', c.weight, 'weight']]) {
      node.label = this.t(label); node.setAttribute('aria-label', this.t(label));
      if (node.dataset?.focused !== 'true' && this.shadowRoot.activeElement !== node && String(node.value) !== String(loc[field] ?? '')) node.value = String(loc[field] ?? '');
    }
    c.note.textContent = this.t('cheapLfsLimit', { tag: live?.tag || loc.tag || '-' });
    c.browser.configure({ services: this.services, account: signedIn ? this.github.view.account : null, language: this.language,
      translate: this.translateText, selectedRepository: loc.repository, visibility: loc.visibility ?? 'private', mirror: loc.role === 'mirror' });
    c.switchLabel.textContent = this.t('enabled'); c.switchNode.setAttribute('aria-label', this.t('enabled')); c.switchNode.selected = loc.enabled !== false;
    c.save.textContent = this.t('save'); c.save.disabled = !signedIn || this.busy || this.pending; c.reason.textContent = this.t('cheapNeedsSignIn'); c.reason.hidden = signedIn;
    if (signedIn) c.save.removeAttribute('title'); else c.save.setAttribute('title', this.t('cheapNeedsSignIn'));
  }
  buildCheapCard(loc) {
    this.cheapFor = loc?.id ?? 'none'; this.cheapLoc = loc;
    const c = this.cheap = { title: element('h3'), chip: element('span', { class: 'sp-chip' }), none: element('p', { class: 'meta' }), intro: element('p', { class: 'meta' }), note: element('p', { class: 'meta' }), reason: element('p', { class: 'sp-reason', id: 'cheap-save-reason' }) };
    c.addButton = withIcon(element('md-filled-button', { type: 'button' }), 'cloud_upload'); c.addButton.addEventListener('click', () => { if (!c.addButton.disabled) this.addCheapLfs(); });
    const head = element('div', { class: 'sp-head' }, [iconTile('cloud'), c.title, c.chip]);
    if (!loc) { this.cheapCard.replaceChildren(head, c.none, element('div', { class: 'actions' }, [c.addButton])); return; }
    const bind = (field, type) => {
      const node = element('input', { type, value: String(loc[field] ?? '') }); if (type === 'number') { node.min = '1'; node.step = 'any'; } else node.spellcheck = false;
      node.addEventListener('input', () => {
        loc[field] = type === 'number' ? Number(node.value) : node.value;
        const refs = this.rows.get(loc.id), mirror = field === 'repository' ? refs?.target : field === 'label' ? refs?.label : refs?.weight; if (mirror) mirror.value = node.value;
        this.touch();
      });
      return node;
    };
    c.repo = bind('repository', 'text'); c.label = bind('label', 'text'); c.weight = bind('weight', 'number');
    c.browser = element('mfe-github-repository-browser');
    c.browser.addEventListener('github-repository-select', event => {
      const repository = event.detail;
      if (!repository || typeof repository.fullName !== 'string' || !['public', 'private'].includes(repository.visibility)) return;
      loc.repository = repository.fullName; loc.visibility = repository.visibility;
      if (c.repo) c.repo.value = repository.fullName;
      this.touch(); this.renderCheap();
    });
    c.switchLabel = element('label', { for: 'cheap-use-location' }); c.switchNode = element('md-switch', { id: 'cheap-use-location' });
    c.switchNode.addEventListener('change', () => { loc.enabled = c.switchNode.selected === true; const refs = this.rows.get(loc.id); if (refs?.enabled) refs.enabled.checked = loc.enabled; this.touch(); });
    c.save = withIcon(element('md-filled-button', { type: 'button', 'aria-describedby': 'cheap-save-reason' }), 'check'); c.save.addEventListener('click', () => { if (!c.save.disabled) void this.save(); });
    this.cheapCard.replaceChildren(head, c.intro, c.browser, c.repo, element('div', { class: 'sp-fields' }, [c.label, c.weight]), c.note, element('div', { class: 'sp-switch' }, [c.switchLabel, c.switchNode]), element('div', { class: 'actions' }, [c.save]), c.reason);
  }
  /** The map, the mirror lane and the per-location sliders, drawn from the draft (shares) and the status (what is copying). */
  renderProtect(percents) {
    const live = new Map((this.status?.locations || []).map(row => [row.id, row]));
    const rows = this.draft.locations.map(loc => ({ ...loc, syncing: live.get(loc.id)?.syncing === true, connected: live.get(loc.id)?.connected ?? loc.connected }));
    const layout = mapLayout(rows, { job: this.status.job, mainName: this.t('main') });
    this.map?.update(layout, {
      label: this.t('mapLabel', { places: layout.islands.map(island => island.name + ' ' + (island.mirror ? this.t('mapMirror') : island.share + '%')).join(', ') }),
      percentText: value => value + '%', stateText: () => this.t('mapMirror')
    });
    this.draft.locations.forEach((loc, index) => {
      const refs = this.rows.get(loc.id); if (!refs) return;
      refs.item.dataset.tone = String(index % 4);
      if (refs.share) {
        const percent = Math.round(percents.get(loc.id) ?? 0), shown = Math.min(99, Math.max(1, percent));
        refs.share.setAttribute('aria-label', this.t('shareLabel') + ': ' + (loc.id === 'main' ? this.t('main') : loc.label || loc.id)); if (Number(refs.share.value) !== shown) refs.share.value = String(shown);
        refs.share.disabled = !loc.enabled || this.busy;
      }
    });
    const mirrors = mirrorSummary(this.status.locations), word = { copying: 'Copying', behind: 'Behind', current: 'Current', offline: 'Offline', none: 'None' }[mirrors.state];
    this.mirrorBadge.textContent = this.t('mirrorState' + word); this.mirrorBadge.dataset.state = mirrors.state; this.lane?.update(mirrors.state);
    this.mirrorLine.textContent = mirrors.state === 'copying' ? (mirrors.known ? this.t('mirrorLineCopying', { done: mirrors.done, total: mirrors.total }) : this.t('mirrorLineCopyingUnknown'))
      : mirrors.state === 'behind' ? (mirrors.behindParts > 0 ? this.t('mirrorLineBehind', { parts: mirrors.behindParts }) : this.t('mirrorLineBehindUnknown')) : this.t('mirrorLine' + word);
  }
  jobSummary(job) { return [this.t('jobParts', { done: job.completedParts, total: job.totalParts }), formatBytes(job.completedBytes) + ' / ' + formatBytes(job.totalBytes), job.currentLocation ? this.t('jobAt', { location: job.currentLocation }) : ''].filter(Boolean).join(' · '); }

  addFolder() { this.draft.locations.push({ id: newId(), role: 'share', kind: 'folder', label: '', path: '', repository: '', weight: 1, capacityBytes: 0, enabled: true, connected: true, removable: false, freeBytes: null, storedBytes: 0, storedParts: 0, lastError: '' }); this.afterStructure(); }
  addRegistry() { this.draft.locations.push({ id: newId(), role: 'share', kind: 'registry', label: '', path: '', repository: '', weight: 1, capacityBytes: 0, enabled: true, connected: true, removable: false, freeBytes: null, storedBytes: 0, storedParts: 0, lastError: '' }); this.afterStructure(); }
  addCheapLfs() { this.draft.locations.push({ id: newId(), role: 'share', kind: 'cheaplfs', label: '', path: '', repository: '', visibility: 'private', tag: '', realtime: true, weight: 1, capacityBytes: 0, enabled: true, connected: true, removable: false, freeBytes: null, storedBytes: 0, storedParts: 0, lastError: '' }); this.afterStructure(); }
  removeLocation(id) { this.draft.locations = this.draft.locations.filter(loc => loc.id !== id); for (const rule of this.draft.rules) if (rule.location === id) rule.location = 'spread'; this.afterStructure(); }
  addMirror(kind) { this.draft.locations.push({ id: newId(), role: 'mirror', kind, label: '', path: '', repository: '', tag: '', realtime: true, weight: 1, capacityBytes: 0, enabled: true, connected: true, removable: false, freeBytes: null, storedBytes: 0, storedParts: 0, lastError: '' }); this.afterStructure(); }
  addMirrorFolder() { this.addMirror('folder'); }
  addMirrorRegistry() { this.addMirror('registry'); }
  addMirrorCheapLfs() { this.addMirror('cheaplfs'); }
  openMirrorDrive() { this.services.openExistingDrive?.(); }
  async updateMirrors() {
    if (this.dirty && !await this.save()) return;
    const ok = await this.run(() => this.services.updateMirrors(), 'mirrorsUpdated'); if (ok) await this.load();
  }
  async verifyMirror(id) { const ok = await this.run(() => this.services.verifyMirror(id), 'mirrorVerified'); this.reportDamage(ok); if (ok) await this.load(); }
  /** Hands a verification report to the page so a damaged part can raise the alarm. Never throws, never blocks. */
  reportDamage(report) { try { if (report && typeof report === 'object') this.services.splitDamage?.(report, { copies: this.status?.copies ?? 1, names: Object.fromEntries((this.draft?.locations || []).map(loc => [loc.id, loc.id === 'main' ? this.t('main') : loc.label || loc.id])) }); } catch { /* the alarm is extra */ } }
  addRule() { this.draft.rules.push({ match: '', location: 'spread' }); this.afterStructure(); }
  removeRule(index) { this.draft.rules.splice(index, 1); this.afterStructure(); }
  moveRule(index, step) { const to = index + step; if (to < 0 || to >= this.draft.rules.length) return; const [rule] = this.draft.rules.splice(index, 1); this.draft.rules.splice(to, 0, rule); this.afterStructure(); }
  afterStructure() { this.dirty = true; this.previewStale = Boolean(this.previewPlan); this.rebuildRows(); this.render(); }

  async chooseFolder(loc) {
    try {
      const picked = await this.services.chooseSplitFolder(); if (!picked || this.disposed) return;
      loc.path = picked.path; loc.removable = picked.removable === true; if (!loc.label) loc.label = String(picked.label || ''); if (picked.freeBytes !== undefined) loc.freeBytes = picked.freeBytes;
      const refs = this.rows.get(loc.id); if (refs?.target) refs.target.value = loc.path; if (refs?.label) refs.label.value = loc.label;
      this.touch(); this.refreshRowText();
    } catch (error) { this.error = String(error?.message || this.t('failed')); this.renderDerived(); }
  }

  /** Turning Safety backup off needs an explicit confirmation. Without a confirmation route it stays on. */
  async setSafety(on) {
    if (!this.draft) return;
    if (on) { this.draft.safetyBackup = true; this.touch(); return; }
    let confirmed = false;
    try { confirmed = typeof this.services.confirmDestructive === 'function' && await this.services.confirmDestructive('desktop.split-storage-safety-off', this.t('safetyOffAffected')) === true; } catch { confirmed = false; }
    if (this.disposed) return;
    if (!confirmed) { this.draft.safetyBackup = true; this.safetySwitch.selected = true; this.message = this.t('safetyOffCancelled'); this.renderDerived(); return; }
    this.draft.safetyBackup = false; this.message = ''; this.touch();
  }

  problem() { const key = draftProblem(this.draft); if (key) { this.error = key; this.renderDerived(); } return key; }
  async run(action, success) {
    if (this.pending || this.disposed) return false;
    this.pending = true; this.error = ''; this.message = ''; this.renderDerived();
    try { const result = await action(); if (this.disposed) return false; if (success) this.message = this.t(success); return result ?? true; }
    catch (error) { if (!this.disposed) this.error = String(error?.message || this.t('failed')); return false; }
    finally { if (!this.disposed) { this.pending = false; this.renderDerived(); } }
  }
  async preview() {
    if (this.problem()) return;
    const result = await this.run(() => this.services.previewSplitStorage(buildConfig(this.draft)));
    if (result && typeof result === 'object') { const status = normalizeSplitStatus(result); this.previewPlan = status.plan; this.previewStale = false; this.renderDerived(); }
  }
  async save() {
    if (this.problem()) return false;
    const result = await this.run(() => this.services.saveSplitStorage(buildConfig(this.draft)), 'saved');
    if (result && typeof result === 'object') { this.status = normalizeSplitStatus(result); this.draft = draftFromStatus(this.status); this.dirty = false; this.previewPlan = null; this.previewStale = false; this.rebuildRows(); this.render(); return true; }
    return false;
  }
  async apply() {
    if (this.dirty && !await this.save()) return;
    if (!this.dirty && this.problem()) return;
    const ok = await this.run(() => this.services.applySplitStorage(), 'started');
    if (ok) await this.load();
  }
  async retry() { const ok = await this.run(() => this.services.applySplitStorage(), 'started'); if (ok) await this.load(); }
  async cancelJob() { const ok = await this.run(() => this.services.cancelSplitStorage(), 'cancelled'); if (ok) await this.load(); }
  async bringBack() { const ok = await this.run(() => this.services.disableSplitStorage(), 'bringStarted'); if (ok) await this.load(); }
  async verify() {
    const result = await this.run(() => this.services.verifySplitStorage(), 'verifyResult');
    this.reportDamage(result);
    if (result && typeof result === 'object') { try { const status = normalizeSplitStatus(result); if (status.locations.length) { this.status = status; this.renderDerived(); this.refreshRowText(); } } catch { /* the verify result may be a report, not a status */ } }
    await this.load();
  }

  destroy() { this.disposed = true; this.github?.destroy(); clearTimeout(this.timer); this.map?.destroy?.(); this.infoIcons?.destroy?.(); this.remove(); }
}
register('mfe-split-storage-panel', SplitStoragePanel);
