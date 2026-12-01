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
.registry-login-code output{font-size:clamp(1.5rem,6cqi,2.25rem);font-weight:700;letter-spacing:.14em;text-align:center;border:0;border-radius:16px;background:transparent;box-shadow:inset 0 -4px 0 var(--md-sys-color-primary)}
.actions>md-filled-button,.actions>md-outlined-button,.actions>md-filled-tonal-button,.actions>md-text-button{--md-filled-button-container-shape:22px;--md-outlined-button-container-shape:22px;--md-filled-tonal-button-container-shape:22px;--md-text-button-container-shape:22px;transition:transform var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease)}
.actions>md-filled-button:hover,.actions>md-outlined-button:hover,.actions>md-filled-tonal-button:hover,.actions>md-text-button:hover{--md-filled-button-container-shape:12px;--md-outlined-button-container-shape:12px;--md-filled-tonal-button-container-shape:12px;--md-text-button-container-shape:12px}
.actions>md-filled-button:active,.actions>md-outlined-button:active,.actions>md-filled-tonal-button:active,.actions>md-text-button:active{transform:scale(.95)}
fieldset{border-radius:22px}
@keyframes ba-rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes ba-pop{from{opacity:0;transform:scale(.9)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.registry-signin,.registry-signin ol>li,.registry-login-code{animation:none!important}.actions>*{transition:none!important}}
:host-context([data-motion=off]) :is(.registry-signin,.registry-signin ol>li,.registry-login-code),:host-context([data-motion=reduced]) :is(.registry-signin,.registry-signin ol>li,.registry-login-code),:host-context([data-low-stimulation=true]) :is(.registry-signin,.registry-signin ol>li,.registry-login-code){animation:none!important}
:host-context([data-motion=off]) .actions>*,:host-context([data-motion=reduced]) .actions>*,:host-context([data-low-stimulation=true]) .actions>*{transition:none!important}
@media(forced-colors:active){.registry-login-code output{border:2px solid CanvasText;box-shadow:none}.registry-signin ol>li::before{border:1px solid CanvasText}}`;
