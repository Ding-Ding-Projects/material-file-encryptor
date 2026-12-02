/**
 * The look of the advanced backup panels (sign in, schedule, one-off backup, maintenance, vault image, conflicts):
 * numbered step chips, a code block that reads as one large tile, pill buttons that change shape on hover and press,
 * and rounded sections. Appended to each panel's own styles. Motion tokens only; every moving part has a still state.
 */
export const BACKUP_ADVANCED_LOOK = `
.registry-signin{display:grid;gap:12px;padding:16px 18px;border-radius:28px;background:var(--md-sys-color-surface-container);animation:ba-rise var(--motion-card-duration,420ms) var(--motion-card-easing,ease-out) both}
.registry-signin ol{list-style:none;counter-reset:ba-step;margin:0;padding:0;display:grid;gap:8px}
.registry-signin ol>li{counter-increment:ba-step;display:flex;align-items:flex-start;gap:12px;animation:ba-rise var(--motion-list-duration,300ms) var(--motion-list-easing,ease-out) both}
.registry-signin ol>li:nth-child(2){animation-delay:var(--motion-list-stagger,40ms)}
.registry-signin ol>li:nth-child(3){animation-delay:calc(var(--motion-list-stagger,40ms) * 2)}
.registry-signin ol>li::before{content:counter(ba-step);flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:14px;background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container);font-weight:700;font-size:13px}
.registry-signin :is(h3,p){margin:0}
.registry-login-code a{color:inherit;font-weight:600}
.registry-login-code{padding:14px 16px;border-radius:22px;background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container);animation:ba-pop var(--motion-card-duration,420ms) var(--motion-list-easing,ease-out) both}
.registry-login-code output{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.registry-login-code output:focus-visible+.ba-tiles{outline:3px solid var(--md-sys-color-primary);outline-offset:6px;border-radius:16px}
.ba-tiles{display:flex;flex-wrap:nowrap;align-items:center;justify-content:center;gap:clamp(3px,1.4cqi,8px);user-select:text}
.ba-tile{display:grid;place-items:center;min-width:clamp(28px,8cqi,46px);height:clamp(40px,10cqi,58px);padding:0 4px;border-radius:14px 14px 22px 22px;background:var(--md-sys-color-surface);color:var(--md-sys-color-on-surface);box-shadow:inset 0 -4px 0 var(--md-sys-color-primary);font:700 clamp(20px,6cqi,30px)/1 var(--mfe-mono,ui-monospace,monospace);animation:ba-pop var(--motion-card-duration,420ms) var(--motion-list-easing,ease-out) calc(var(--ba-i,0) * 60ms) both;transition:border-radius var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease)}
.ba-tile:hover{border-radius:22px 22px 14px 14px}
.ba-dash{width:clamp(8px,2.4cqi,14px);height:5px;border-radius:3px;background:var(--md-sys-color-outline)}
.advanced-title{margin:0 0 4px}
.advanced>.advanced-note{margin:0 0 12px}
.tabs{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}
.tab{display:inline-flex;align-items:center;min-height:44px;box-sizing:border-box;padding:0 18px;border:0;border-radius:22px;background:var(--md-sys-color-surface-container-high);color:var(--md-sys-color-on-surface);font:inherit;font-weight:600;cursor:pointer;transition:border-radius var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease),background-color var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease),transform var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease)}
.tab:hover{border-radius:12px}
.tab:active{transform:scale(.95)}
.tab[aria-selected=true]{background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container)}
.tab:focus-visible{outline:3px solid var(--md-sys-color-primary);outline-offset:3px}
.tab-group{display:block;animation:ba-rise var(--motion-list-duration,300ms) var(--motion-list-easing,ease-out) both}
.tab-group[hidden]{display:none}
.actions>md-filled-button,.actions>md-outlined-button,.actions>md-filled-tonal-button,.actions>md-text-button{--md-filled-button-container-shape:22px;--md-outlined-button-container-shape:22px;--md-filled-tonal-button-container-shape:22px;--md-text-button-container-shape:22px;transition:transform var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease)}
.actions>md-filled-button:hover,.actions>md-outlined-button:hover,.actions>md-filled-tonal-button:hover,.actions>md-text-button:hover{--md-filled-button-container-shape:12px;--md-outlined-button-container-shape:12px;--md-filled-tonal-button-container-shape:12px;--md-text-button-container-shape:12px}
.actions>md-filled-button:active,.actions>md-outlined-button:active,.actions>md-filled-tonal-button:active,.actions>md-text-button:active{transform:scale(.95)}
fieldset{border-radius:22px}
@keyframes ba-rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes ba-pop{from{opacity:0;transform:scale(.9)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.registry-signin,.registry-signin ol>li,.registry-login-code,.ba-tile,.tab-group{animation:none!important}.actions>*,.tab,.ba-tile{transition:none!important}}
:host-context([data-motion=off]) :is(.registry-signin,.registry-signin ol>li,.registry-login-code,.ba-tile,.tab-group),:host-context([data-motion=reduced]) :is(.registry-signin,.registry-signin ol>li,.registry-login-code,.ba-tile,.tab-group),:host-context([data-low-stimulation=true]) :is(.registry-signin,.registry-signin ol>li,.registry-login-code,.ba-tile,.tab-group){animation:none!important}
:host-context([data-motion=off]) :is(.actions>*,.tab,.ba-tile),:host-context([data-motion=reduced]) :is(.actions>*,.tab,.ba-tile),:host-context([data-low-stimulation=true]) :is(.actions>*,.tab,.ba-tile){transition:none!important}
@media(forced-colors:active){.ba-tile{border:2px solid CanvasText;box-shadow:none}.tab[aria-selected=true]{outline:2px solid Highlight}.registry-signin ol>li::before{border:1px solid CanvasText}}`;
