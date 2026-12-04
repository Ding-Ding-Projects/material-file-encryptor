/** Styles for the guided GitHub sign-in card, inside the Split storage panel's shadow root. Motion tokens only. */
export const GITHUB_SIGN_IN_STYLE = `
.github-card{display:grid;justify-items:center;gap:14px;padding:24px 26px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container,transparent);text-align:center;min-width:0}
.github-card .gh-eyebrow{display:inline-flex;align-items:center;min-height:28px;padding:0 12px;border-radius:var(--shape-corner-full,999px);font-size:12px;font-weight:600;letter-spacing:.02em;background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container)}
.gh-scene{width:min(340px,100%);animation:gh-rise var(--motion-card-duration,420ms) var(--motion-card-easing,ease-out) both}
.gh-scene-art{display:block;width:100%;height:auto;overflow:visible}
.gh-pc-body{fill:var(--md-sys-color-secondary-container)}
.gh-pc-screen{fill:var(--md-sys-color-surface)}
.gh-pc-foot{fill:none;stroke:var(--md-sys-color-on-secondary-container);stroke-width:5;stroke-linecap:round}
.gh-pc-prompt{fill:none;stroke:var(--md-sys-color-primary);stroke-width:4;stroke-linecap:round;stroke-linejoin:round}
.gh-cloud-body{fill:var(--md-sys-color-surface-variant)}
.gh-cloud-card{fill:var(--md-sys-color-surface)}
.gh-cloud-lines{fill:none;stroke:var(--md-sys-color-on-surface-variant);stroke-width:4;stroke-linecap:round}
[data-state=signed-in] .gh-cloud-body{fill:var(--md-sys-color-primary-container)}
.gh-link{fill:none;stroke-linecap:round}
.gh-link-dots{stroke:var(--md-sys-color-outline);stroke-width:4;stroke-dasharray:2 12}
.gh-link-flow{stroke:var(--md-sys-color-primary);stroke-width:4;stroke-dasharray:6 10;animation:gh-flow var(--motion-chart-duration,1200ms) linear infinite}
.gh-link-solid{stroke:var(--md-sys-color-primary);stroke-width:5;stroke-dasharray:110;animation:gh-draw var(--motion-chart-duration,1200ms) var(--motion-chart-easing,ease-out) both}
.gh-link-broken{stroke:var(--md-sys-color-error);stroke-width:4}
.gh-cross{fill:none;stroke:var(--md-sys-color-error);stroke-width:5;stroke-linecap:round;animation:gh-pop var(--motion-card-duration,420ms) var(--motion-list-easing,ease-out) both;transform-box:fill-box;transform-origin:center}
.gh-warn-disc{fill:var(--md-sys-color-tertiary-container)}
.gh-warn-mark{fill:none;stroke:var(--md-sys-color-on-tertiary-container);stroke-width:4.5;stroke-linecap:round}
.gh-float{animation:gh-float calc(var(--motion-chart-duration,1200ms) * 2) ease-in-out infinite alternate}
.gh-clock-disc{fill:var(--md-sys-color-primary)}
.gh-clock-hands{fill:none;stroke:var(--md-sys-color-on-primary);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.gh-pulse{transform-box:fill-box;transform-origin:center;animation:gh-pulse calc(var(--motion-chart-duration,1200ms) * 1.2) ease-in-out infinite alternate}
.gh-ok-disc{fill:var(--md-sys-color-primary)}
.gh-ok-mark{fill:none;stroke:var(--md-sys-color-on-primary);stroke-width:5;stroke-linecap:round;stroke-linejoin:round}
.gh-pop{transform-box:fill-box;transform-origin:center;animation:gh-pop var(--motion-card-duration,420ms) var(--motion-list-easing,ease-out) 350ms both}
.gh-ray{fill:none;stroke:var(--md-sys-color-primary);stroke-width:4;stroke-linecap:round;animation:gh-ray var(--motion-card-duration,420ms) var(--motion-card-easing,ease-out) both}
.gh-ray:nth-of-type(1){animation-delay:450ms}.gh-ray:nth-of-type(2){animation-delay:480ms}.gh-ray:nth-of-type(3){animation-delay:510ms}.gh-ray:nth-of-type(4){animation-delay:540ms}.gh-ray:nth-of-type(5){animation-delay:570ms}.gh-ray:nth-of-type(6){animation-delay:600ms}.gh-ray:nth-of-type(7){animation-delay:630ms}.gh-ray:nth-of-type(8){animation-delay:660ms}
.github-card .github-status{max-width:56ch;font-size:16px;line-height:24px;font-weight:500}
.github-card[data-state=failed] .github-status,.github-card[data-state=unavailable] .github-status{color:var(--md-sys-color-error)}
.gh-intro{max-width:60ch;color:var(--md-sys-color-on-surface-variant);font-size:13px}
.gh-steps{list-style:none;margin:0;padding:0;display:grid;gap:8px;justify-items:start;text-align:start;max-width:46ch}
.gh-steps li{display:flex;align-items:center;gap:10px;animation:gh-rise var(--motion-list-duration,300ms) var(--motion-list-easing,ease-out) calc(var(--gh-i,0) * var(--motion-list-stagger,40ms)) both}
.gh-steps li span{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:var(--shape-corner-medium,12px);background:var(--md-sys-color-primary);color:var(--md-sys-color-on-primary);font-weight:600;font-size:13px}
.github-card .github-code-box{justify-items:center;background:transparent;color:inherit;padding:0;animation:none}
.github-card .github-code-box .meta{max-width:50ch}
.github-code{display:flex;flex-wrap:nowrap;align-items:center;justify-content:center;gap:clamp(3px,1.4cqi,8px);outline-offset:6px;border-radius:var(--shape-corner-large,16px);font-size:clamp(20px,6cqi,32px)}
.gh-tile{display:grid;place-items:center;min-width:clamp(30px,8.5cqi,48px);height:clamp(42px,11cqi,60px);padding:0 4px;border-radius:var(--shape-corner-medium,12px);background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container);box-shadow:inset 0 -4px 0 var(--md-sys-color-primary);font:700 clamp(20px,6cqi,32px)/1 var(--mfe-mono,ui-monospace,monospace);animation:gh-pop var(--motion-card-duration,420ms) var(--motion-list-easing,ease-out) calc(var(--gh-i,0) * 60ms) both;transition:border-radius var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease),transform var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease)}
.gh-tile:hover{border-radius:var(--shape-corner-full,999px);transform:translateY(-2px)}
.gh-dash{width:clamp(8px,2.4cqi,14px);height:6px;border-radius:var(--shape-corner-full,999px);background:var(--md-sys-color-outline)}
.github-card .actions{justify-content:center}
.github-card :is(md-filled-button,md-filled-tonal-button,md-outlined-button,md-text-button){--md-filled-button-container-shape:var(--shape-corner-full,999px);--md-outlined-button-container-shape:var(--shape-corner-full,999px);--md-filled-tonal-button-container-shape:var(--shape-corner-full,999px);--md-text-button-container-shape:var(--shape-corner-full,999px);transition:transform var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease)}
.github-card :is(md-filled-button,md-filled-tonal-button,md-outlined-button,md-text-button):hover{--md-filled-button-container-shape:var(--shape-corner-medium,12px);--md-outlined-button-container-shape:var(--shape-corner-medium,12px);--md-filled-tonal-button-container-shape:var(--shape-corner-medium,12px);--md-text-button-container-shape:var(--shape-corner-medium,12px)}
.github-card :is(md-filled-button,md-filled-tonal-button,md-outlined-button,md-text-button):active{transform:scale(.96)}
.gh-account{display:inline-flex;align-items:center;gap:8px;min-height:32px;padding:0 16px;border-radius:var(--shape-corner-full,999px);background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container);font-weight:700;overflow-wrap:anywhere}
.gh-account[hidden]{display:none}
.github-card[data-narrow=true]{padding:16px}
@keyframes gh-rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes gh-pop{from{opacity:0;transform:scale(.3)}to{opacity:1;transform:none}}
@keyframes gh-flow{to{stroke-dashoffset:-32}}
@keyframes gh-draw{from{stroke-dashoffset:110}to{stroke-dashoffset:0}}
@keyframes gh-float{from{transform:translateY(-3px)}to{transform:translateY(3px)}}
@keyframes gh-pulse{from{transform:scale(.9)}to{transform:scale(1.1)}}
@keyframes gh-ray{from{opacity:0;stroke-dasharray:0 20}to{opacity:1;stroke-dasharray:12 0}}
@media(prefers-reduced-motion:reduce){.gh-scene,.gh-steps li,.gh-tile,.gh-pop,.gh-ray,.gh-cross,.gh-link-flow,.gh-link-solid,.gh-float,.gh-pulse{animation:none!important}.gh-tile,.github-card :is(md-filled-button,md-filled-tonal-button,md-outlined-button,md-text-button){transition:none!important}}
:host-context([data-motion=off]) :is(.gh-scene,.gh-steps li,.gh-tile,.gh-pop,.gh-ray,.gh-cross,.gh-link-flow,.gh-link-solid,.gh-float,.gh-pulse),:host-context([data-motion=reduced]) :is(.gh-scene,.gh-steps li,.gh-tile,.gh-pop,.gh-ray,.gh-cross,.gh-link-flow,.gh-link-solid,.gh-float,.gh-pulse),:host-context([data-low-stimulation=true]) :is(.gh-scene,.gh-steps li,.gh-tile,.gh-pop,.gh-ray,.gh-cross,.gh-link-flow,.gh-link-solid,.gh-float,.gh-pulse){animation:none!important}
:host-context([data-motion=off]) :is(.gh-tile,.github-card md-filled-button,.github-card md-filled-tonal-button,.github-card md-outlined-button,.github-card md-text-button),:host-context([data-motion=reduced]) :is(.gh-tile,.github-card md-filled-button,.github-card md-filled-tonal-button,.github-card md-outlined-button,.github-card md-text-button),:host-context([data-low-stimulation=true]) :is(.gh-tile,.github-card md-filled-button,.github-card md-filled-tonal-button,.github-card md-outlined-button,.github-card md-text-button){transition:none!important}
@media(min-width:1000px){.gh-cols:not([data-two=true]) .github-card{grid-template-columns:minmax(200px,260px) minmax(0,1fr);justify-items:start;column-gap:28px;text-align:start;align-items:center}.gh-cols:not([data-two=true]) .github-card>.gh-scene{grid-column:1;grid-row:1/span 8;align-self:center}.gh-cols:not([data-two=true]) .github-card>:not(.gh-scene){grid-column:2}.gh-cols:not([data-two=true]) .github-card .actions,.gh-cols:not([data-two=true]) .github-card .github-code-box{justify-content:flex-start;justify-items:start}.gh-cols:not([data-two=true]) .github-code{justify-content:flex-start}}
@media(forced-colors:active){.gh-tile{border:2px solid CanvasText;box-shadow:none}.gh-dash{background:CanvasText}}
@media(max-width:420px){.github-card{padding:16px}}`;
