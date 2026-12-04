/**
 * The look of the advanced backup panels (sign in, schedule, one-off backup, maintenance, vault image, conflicts):
 * numbered step chips, a code block that reads as one large tile, pill buttons that change shape on hover and press,
 * and rounded sections. Appended to each panel's own styles. Motion tokens only; every moving part has a still state.
 */
export const BACKUP_ADVANCED_LOOK = `
:host{animation:ba-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}
section{border-top:0!important;margin-top:16px!important;padding:20px 20px 24px!important;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container-low);animation:ba-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}
section h2,.advanced-title{font-size:24px;line-height:32px;font-weight:500;font-variation-settings:'wdth' 110}
section h3{font-size:16px;line-height:24px;font-weight:600}
.metrics{padding:12px 16px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container)}
.metrics dt{color:var(--md-sys-color-on-surface-variant)}
.registry-signin{display:grid;gap:14px;padding:20px 22px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container);animation:ba-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}
.registry-signin ol{list-style:none;counter-reset:ba-step;margin:0;padding:0;display:grid;gap:10px}
.registry-signin ol>li{counter-increment:ba-step;display:flex;align-items:flex-start;gap:14px;animation:ba-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}
.registry-signin ol>li:nth-child(2){animation-delay:40ms}
.registry-signin ol>li:nth-child(3){animation-delay:80ms}
.registry-signin ol>li::before{content:counter(ba-step);flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:var(--shape-corner-medium,12px);background:var(--md-sys-color-primary);color:var(--md-sys-color-on-primary);font-weight:600;font-size:14px}
.registry-signin :is(h3,p){margin:0}
.registry-login-code a{color:inherit;font-weight:600}
.registry-login-code{padding:18px 20px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container);animation:ba-pop var(--motion-medium,400ms) var(--motion-spring) both}
.registry-login-code output{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.registry-login-code output:focus-visible+.ba-tiles{outline:3px solid var(--md-sys-color-secondary);outline-offset:6px;border-radius:var(--shape-corner-large,16px)}
.ba-tiles{display:flex;flex-wrap:nowrap;align-items:center;justify-content:center;gap:clamp(3px,1.4cqi,8px);user-select:text}
.ba-tile{display:grid;place-items:center;min-width:clamp(28px,8cqi,46px);height:clamp(40px,10cqi,58px);padding:0 4px;border-radius:var(--shape-corner-medium,12px);background:var(--md-sys-color-surface);color:var(--md-sys-color-on-surface);font:600 clamp(20px,6cqi,30px)/1 var(--mfe-mono,ui-monospace,monospace);animation:ba-pop var(--motion-medium,400ms) var(--motion-spring) calc(var(--ba-i,0) * 60ms) both;transition:border-radius var(--motion-medium,400ms) var(--motion-spring),transform var(--motion-medium,400ms) var(--motion-spring)}
.ba-tile:hover{border-radius:var(--shape-corner-full,999px);transform:translateY(-2px)}
.ba-dash{width:clamp(8px,2.4cqi,14px);height:6px;border-radius:var(--shape-corner-full,999px);background:currentColor;opacity:.5}
.advanced-title{margin:0 0 4px}
.advanced>.advanced-note{margin:0 0 12px;color:var(--md-sys-color-on-surface-variant)}
.tabs{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 16px;padding:4px;border-radius:var(--shape-corner-full,999px);background:var(--md-sys-color-surface-container-high);inline-size:fit-content;max-inline-size:100%;box-sizing:border-box}
.tab{display:inline-flex;align-items:center;gap:8px;min-height:40px;box-sizing:border-box;padding:0 20px;border:0;border-radius:var(--shape-corner-full,999px);background:transparent;color:var(--md-sys-color-on-surface-variant);font:inherit;font-size:14px;font-weight:500;cursor:pointer;transition:background-color var(--motion-medium,400ms) var(--motion-emphasized),color var(--motion-medium,400ms) var(--motion-emphasized),transform var(--motion-control-duration,180ms) var(--motion-emphasized)}
.tab:hover{background:color-mix(in srgb,var(--md-sys-color-on-surface) 8%,transparent)}
.tab:active{transform:scale(.96)}
.tab[aria-selected=true]{background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container)}
.tab:focus-visible{outline:3px solid var(--md-sys-color-secondary);outline-offset:2px}
.tab-group{display:block;animation:ba-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}
.tab-group[hidden]{display:none}
.actions>md-filled-button,.actions>md-outlined-button,.actions>md-filled-tonal-button,.actions>md-text-button{--md-filled-button-container-shape:var(--shape-corner-full,999px);--md-outlined-button-container-shape:var(--shape-corner-full,999px);--md-filled-tonal-button-container-shape:var(--shape-corner-full,999px);--md-text-button-container-shape:var(--shape-corner-full,999px);transition:transform var(--motion-control-duration,180ms) var(--motion-emphasized)}
.actions>md-filled-button:hover,.actions>md-outlined-button:hover,.actions>md-filled-tonal-button:hover,.actions>md-text-button:hover{--md-filled-button-container-shape:var(--shape-corner-medium,12px);--md-outlined-button-container-shape:var(--shape-corner-medium,12px);--md-filled-tonal-button-container-shape:var(--shape-corner-medium,12px);--md-text-button-container-shape:var(--shape-corner-medium,12px)}
.actions>md-filled-button:active,.actions>md-outlined-button:active,.actions>md-filled-tonal-button:active,.actions>md-text-button:active{transform:scale(.96)}
fieldset{border:0;padding:16px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container)}
md-linear-progress{--md-linear-progress-track-shape:var(--shape-corner-full,999px);--md-linear-progress-track-height:8px;--md-linear-progress-active-indicator-height:8px}
@keyframes ba-rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes ba-pop{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){:host,section,.registry-signin,.registry-signin ol>li,.registry-login-code,.ba-tile,.tab-group{animation:none!important}.actions>*,.tab,.ba-tile{transition:none!important}}
:host-context([data-motion=off]) :is(section,.registry-signin,.registry-signin ol>li,.registry-login-code,.ba-tile,.tab-group),:host-context([data-motion=reduced]) :is(section,.registry-signin,.registry-signin ol>li,.registry-login-code,.ba-tile,.tab-group),:host-context([data-low-stimulation=true]) :is(section,.registry-signin,.registry-signin ol>li,.registry-login-code,.ba-tile,.tab-group){animation:none!important}
:host-context([data-motion=off]),:host-context([data-motion=reduced]),:host-context([data-low-stimulation=true]){animation:none!important}
:host-context([data-motion=off]) :is(.actions>*,.tab,.ba-tile),:host-context([data-motion=reduced]) :is(.actions>*,.tab,.ba-tile),:host-context([data-low-stimulation=true]) :is(.actions>*,.tab,.ba-tile){transition:none!important}
@media(forced-colors:active){section,fieldset{border:1px solid CanvasText!important}.ba-tile{border:2px solid CanvasText;box-shadow:none}.tab[aria-selected=true]{outline:2px solid Highlight}.registry-signin ol>li::before{border:1px solid CanvasText}}`;
