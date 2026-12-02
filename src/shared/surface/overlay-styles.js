// Styles for the overlays that live inside shadow roots: the command palette, the New tab catalog, the notification
// centre, the tab group manager and the regular expression builder. They give those surfaces the same shapes and
// motion as the rest of the app. Every curve and duration comes from a shared token, nothing is set inline, and every
// moving part has a still state for reduced motion, for motion off and for low stimulation.

const STILL = `
:host-context([data-motion=off]) *,:host-context([data-motion=reduced]) *,:host-context([data-low-stimulation=true]) *{animation:none!important;transition:none!important}`;

const ROW_STAGGER = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `.stagger>:nth-child(${n}){--i:${n - 1}}`).join('') + '.stagger>:nth-child(n+9){--i:8}';

const SCENE = `
.scene{display:block;inline-size:min(220px,70%);block-size:auto;margin:16px auto 4px}
.scene-tile{fill:var(--m3-secondary-container,#2e4a3a);transform-box:fill-box;transform-origin:center;animation:overlay-pop-in var(--motion-card-duration,420ms) var(--lv-spring,ease-out) both}
.scene-trail{fill:none;stroke:var(--m3-primary,#7fd8a8);stroke-width:4;stroke-linecap:round;stroke-dasharray:.04 .06;opacity:.7}
.scene-lens{fill:var(--m3-surface-high,#2c312e);stroke:var(--m3-primary,#7fd8a8);stroke-width:6;transform-box:fill-box;transform-origin:center;animation:scene-look var(--motion-pulse-duration,2400ms) var(--motion-pulse-easing,ease-in-out) infinite alternate}
.scene-handle{fill:none;stroke:var(--m3-primary,#7fd8a8);stroke-width:8;stroke-linecap:round}
.scene-dash{fill:none;stroke:var(--m3-on-surface-variant,#bfc9c2);stroke-width:4;stroke-linecap:round}
.scene-dot{fill:var(--m3-primary,#7fd8a8)}
.empty{text-align:center;margin:0 0 12px;color:var(--m3-on-surface-variant,#bfc9c2)}
@keyframes scene-look{from{transform:translate(-4px,2px) rotate(-4deg)}to{transform:translate(4px,-2px) rotate(4deg)}}
`;

const SHARED = `
@keyframes overlay-row-in{from{opacity:0;transform:translateY(var(--motion-list-distance,12px))}to{opacity:1;transform:none}}
@keyframes overlay-pop-in{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}
.stagger>*{animation:overlay-row-in var(--motion-list-duration,300ms) var(--lv-spring,ease-out) calc(var(--i,0) * var(--motion-list-stagger,40ms)) both}
${ROW_STAGGER}
${SCENE}
md-dialog{--md-dialog-container-shape:32px;--md-dialog-container-color:var(--m3-surface-high,#2c312e);--md-dialog-headline-size:22px;--md-dialog-headline-weight:600}
md-text-button,md-outlined-button,md-filled-button{--md-text-button-container-shape:20px;--md-outlined-button-container-shape:20px;--md-filled-button-container-shape:20px}
.stack,.catalog,.groups,.list{grid-template-columns:minmax(0,1fr);min-width:0}
.hint,.empty,.label,.entry,.group{overflow-wrap:anywhere}
.hint{margin:0;font-size:13px;line-height:1.4;color:var(--m3-on-surface-variant,#bfc9c2)}
`;

/** Command palette: one tall rounded card, rows that change shape on hover, a hint line for the keys. */
export const paletteCss = `${SHARED}
md-dialog{width:min(760px,calc(100vw - 32px));max-height:90vh}
.group{display:flex;align-items:center;gap:10px;margin:14px 0 4px;font:600 13px/20px var(--mfe-font,system-ui);letter-spacing:.04em;text-transform:uppercase;color:var(--m3-on-surface-variant,#bfc9c2)}
.group::after{content:"";flex:1;block-size:2px;border-radius:2px;background:linear-gradient(90deg,var(--m3-primary,#7fd8a8),transparent)}
.count{margin:4px 4px 0}
.result{position:relative;display:flex;flex-wrap:wrap;align-items:center;min-height:56px;padding:8px 12px 8px 16px;gap:12px;border:0;border-radius:20px;background:transparent;transition:border-radius var(--lv-medium,320ms) var(--lv-spring,ease-out),background-color var(--lv-fast,180ms) var(--lv-emphasized,ease-out),transform var(--lv-fast,180ms) var(--lv-spring,ease-out)}
.result::before{content:"";flex:none;width:12px;height:12px;border-radius:50%;background:var(--m3-primary,#7fd8a8);transition:border-radius var(--lv-medium,320ms) var(--lv-spring,ease-out),background-color var(--lv-fast,180ms) var(--lv-emphasized,ease-out)}
.result:hover,.result:focus-within{background:color-mix(in srgb,var(--m3-secondary-container,#2e4a3a) 70%,transparent);border-radius:14px 30px 14px 30px}
.result:hover::before,.result:focus-within::before{border-radius:4px}
.result:active{transform:scale(.985)}
.label{flex:1 1 160px;min-width:0;display:grid;gap:2px;overflow-wrap:anywhere}
.label strong{font-weight:600;font-size:15px;line-height:1.3}
.label span{font-size:13px;line-height:1.35;color:var(--m3-on-surface-variant,#bfc9c2)}
.list{padding-inline:2px}
.head{display:flex;align-items:center;justify-content:space-between;gap:12px}
.head span{font-size:22px;font-weight:600;line-height:1.2}
.head md-text-button,.hint-row md-text-button{--md-text-button-container-shape:20px}
.hint-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;width:100%}
${STILL}`;

/** New tab catalog: a search on top, groups with a drawn heading, rows with a tinted icon tile. */
export const catalogCss = `${SHARED}
md-dialog{width:min(720px,calc(100vw - 24px));max-height:90vh}
.catalog{display:grid;gap:12px;min-width:0}
h3{display:flex;align-items:center;gap:10px;margin:16px 0 6px;font:600 13px/20px var(--mfe-font,system-ui);letter-spacing:.04em;text-transform:uppercase;color:var(--m3-on-surface-variant,#bfc9c2)}
h3::after{content:"";flex:1;height:2px;border-radius:2px;background:linear-gradient(90deg,var(--m3-primary,#7fd8a8),transparent)}
md-list{background:transparent;padding:0;display:grid;gap:4px}
md-list-item{--md-list-item-container-shape:20px;--md-list-item-one-line-container-height:56px;--md-list-item-two-line-container-height:68px;--md-list-item-container-color:transparent;border-radius:20px;transition:border-radius var(--lv-medium,320ms) var(--lv-spring,ease-out),transform var(--lv-fast,180ms) var(--lv-spring,ease-out)}
md-list-item:hover,md-list-item:focus-visible{border-radius:14px 30px 14px 30px;transform:translateY(-2px)}
md-list-item:active{transform:scale(.985)}
md-list>md-list-item{animation:overlay-row-in var(--motion-list-duration,300ms) var(--lv-spring,ease-out) calc(var(--i,0) * var(--motion-list-stagger,40ms)) both}
md-list>md-list-item:nth-child(1){--i:0}md-list>md-list-item:nth-child(2){--i:1}md-list>md-list-item:nth-child(3){--i:2}md-list>md-list-item:nth-child(4){--i:3}md-list>md-list-item:nth-child(5){--i:4}md-list>md-list-item:nth-child(n+6){--i:5}
.icon{display:inline-flex;align-items:center;justify-content:center;inline-size:40px;block-size:40px;border-radius:14px;background:var(--m3-secondary-container,#2e4a3a);color:var(--m3-on-secondary-container,#cfe9d9);transition:border-radius var(--lv-medium,320ms) var(--lv-spring,ease-out)}
md-list-item:hover .icon{border-radius:50%}
.badge{padding:2px 10px;border-radius:10px;background:var(--m3-surface-highest,#383d3a);font-size:12px;color:var(--m3-on-surface-variant,#bfc9c2)}
.empty,.count{margin:4px 0}
.count{font-size:13px;color:var(--m3-on-surface-variant,#bfc9c2)}
.catalog-scene{display:block;margin:12px auto;max-width:200px;height:auto}
${STILL}`;

/** Notification centre: a rounded sheet, a pill filter row, entries with a level stripe that fade in one by one. */
export const notificationsCss = `${SHARED}
:host{background:var(--m3-surface-high,#2c312e);border:0;border-radius:32px;padding:20px;box-shadow:0 24px 60px color-mix(in srgb,#000 45%,transparent);animation:overlay-pop-in var(--motion-dialog-duration,360ms) var(--lv-spring,ease-out) both;transform-origin:top right}
h2{margin:0 0 8px;font-size:22px;font-weight:600}
.filters{gap:6px}
.filters md-text-button{--md-text-button-container-shape:18px;--md-text-button-container-height:36px;background:var(--m3-surface-highest,#383d3a);border-radius:18px;transition:border-radius var(--lv-medium,320ms) var(--lv-spring,ease-out),background-color var(--lv-fast,180ms) var(--lv-emphasized,ease-out)}
.filters md-text-button:hover{border-radius:12px 22px 12px 22px}
.filters md-text-button[aria-pressed=true]{background:var(--m3-secondary-container,#2e4a3a);color:var(--m3-on-secondary-container,#cfe9d9)}
.actions-row{gap:6px}
.entry{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:12px;row-gap:2px;margin:6px 0;padding:12px 14px;border:0;border-radius:22px;background:var(--m3-surface,#232825);border-inline-start:6px solid var(--m3-primary,#7fd8a8);transition:border-radius var(--lv-medium,320ms) var(--lv-spring,ease-out),transform var(--lv-fast,180ms) var(--lv-spring,ease-out);animation:overlay-row-in var(--motion-list-duration,300ms) var(--lv-spring,ease-out) calc(var(--i,0) * var(--motion-list-stagger,40ms)) both}
.entry:hover{border-radius:14px 30px 14px 30px}
.entry>md-checkbox{grid-row:1 / span 4;align-self:start}
.entry>:not(md-checkbox){grid-column:2;min-width:0}
.entry.unread{background:color-mix(in srgb,var(--m3-primary-container,#005232) 40%,var(--m3-surface,#232825))}
.entry[data-level=success]{border-inline-start-color:var(--m3-primary,#7fd8a8)}
.entry[data-level=info]{border-inline-start-color:var(--lv-tone-1,#9bd7b5)}
.entry[data-level=warning]{border-inline-start-color:var(--v2-warn,#e9b25c)}
.entry[data-level=error]{border-inline-start-color:var(--m3-error,#ffb4ab)}
.entry:nth-child(1){--i:0}.entry:nth-child(2){--i:1}.entry:nth-child(3){--i:2}.entry:nth-child(4){--i:3}.entry:nth-child(n+5){--i:4}
.entry h3{margin:0;font-size:15px;font-weight:600}
.entry p{margin:0}
.entry .muted{font-size:12px}
${STILL}`;

/** Tab group manager: each group is a rounded card that changes shape on hover. */
export const groupsCss = `${SHARED}
md-dialog{width:min(660px,calc(100vw - 24px));max-height:90vh}
.groups{display:grid;gap:12px}
.group{padding:16px;border:0;border-radius:24px;background:var(--m3-surface,#232825);transition:border-radius var(--lv-medium,320ms) var(--lv-spring,ease-out),transform var(--lv-fast,180ms) var(--lv-spring,ease-out);animation:overlay-row-in var(--motion-list-duration,300ms) var(--lv-spring,ease-out) calc(var(--i,0) * var(--motion-list-stagger,40ms)) both}
.group:hover{border-radius:16px 32px 16px 32px}
.group:nth-child(1){--i:0}.group:nth-child(2){--i:1}.group:nth-child(3){--i:2}.group:nth-child(n+4){--i:3}
${STILL}`;

/** Regular expression builder: a wide rounded workbench, the expression and test text on the left, the tools on the right. */
export const builderCss = `
@keyframes builder-pop-in{from{opacity:0;transform:translateY(12px) scale(.96)}to{opacity:1;transform:none}}
.builder{width:min(1040px,calc(100vw - 24px));padding:24px;border:0;border-radius:32px;background:var(--m3-surface-high,#2c312e);box-shadow:0 24px 60px color-mix(in srgb,#000 45%,transparent);animation:builder-pop-in var(--motion-dialog-duration,360ms) var(--lv-spring,ease-out) both;transform-origin:top left}
.builder{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px 12px;align-items:center}
.builder>h3,.builder>p.muted,.builder>.stack{grid-column:1 / -1}
.builder>h3{font-size:20px;font-weight:600;line-height:1.3}
.builder>.row{padding:6px 14px;border-radius:20px;background:var(--m3-surface-highest,#383d3a)}
.builder>p.muted{font-size:13px}
.builder>.stack{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:12px 20px;align-items:start}
.builder>.stack>*{grid-column:1;min-width:0}
.builder>.stack>.tab-bar{grid-column:2;grid-row:1;display:flex;align-items:center;gap:4px;border-radius:24px;background:var(--m3-surface,#232825);padding:4px}
.tab-bar md-tabs{flex:1;min-width:0;--md-primary-tab-container-shape:20px;--md-primary-tab-container-color:transparent;--md-primary-tab-active-indicator-height:0;--md-primary-tab-container-height:44px}
.section-step{flex:none;--md-icon-button-state-layer-shape:50%;font-size:22px;transition:transform var(--lv-fast,180ms) var(--lv-spring,ease-out)}
.section-step:active{transform:scale(.9)}
.builder>.stack>.section-count{grid-column:2;grid-row:2;margin:0;padding-inline:12px;font-size:13px}
.flag-chips{display:flex;flex-wrap:wrap;gap:6px}
.flag-chips md-filter-chip{--md-filter-chip-container-shape:14px;transition:border-radius var(--lv-medium,320ms) var(--lv-spring,ease-out)}
.flag-chips md-filter-chip:hover{--md-filter-chip-container-shape:8px 18px 8px 18px}
.builder>.stack>.tabpanel{grid-column:2;grid-row:3 / span 8;padding:16px;border-radius:24px;background:var(--m3-surface,#232825)}
md-primary-tab{border-radius:20px;transition:border-radius var(--lv-medium,320ms) var(--lv-spring,ease-out)}
md-primary-tab:hover{border-radius:12px 22px 12px 22px}
.token-row md-outlined-button{--md-outlined-button-container-shape:18px;transition:border-radius var(--lv-medium,320ms) var(--lv-spring,ease-out)}
.token-row md-outlined-button:hover{--md-outlined-button-container-shape:10px 22px 10px 22px}
.code,.hl{border-radius:16px}
.flavor-card{border:0;border-radius:20px;background:var(--m3-surface-highest,#383d3a)}
.notice{border-radius:20px}
details{padding:6px 12px;border-radius:18px;background:var(--m3-surface,#232825)}
@media(max-width:820px){.builder{padding:16px;border-radius:28px;grid-template-columns:minmax(0,1fr)}.builder>*{grid-column:1 / -1}.builder>.stack{grid-template-columns:minmax(0,1fr)}.builder>.stack>.tab-bar,.builder>.stack>.section-count,.builder>.stack>.tabpanel{grid-column:1;grid-row:auto}}
${STILL}`;
