// Styles for the grouped Split storage page: the map card, the real-time mirror card, the copies card and the location
// cards. They live in the page's shadow root, so they are a string here. Every duration and curve is a motion token
// (with a plain fallback), every hover has a transition, and every moving thing stops with reduced motion, the master
// motion switch and Low stimulation.
export const MAP_STYLE = `
.protect{container-type:inline-size;display:grid;gap:16px;min-width:0}
.protect-grid{display:grid;align-items:start;gap:16px;grid-template-columns:minmax(0,1fr);min-width:0}
.protect-side{display:grid;gap:16px;align-content:start;min-width:0}
.card{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;align-content:start;min-width:0;padding:22px 24px;border-radius:var(--shape-corner-extra-large,28px);animation:map-card-in var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both;background:var(--md-sys-color-surface-container,#eceef6);color:var(--md-sys-color-on-surface,#1a1b24)}
.card>h3,.card-head>h3{margin:0;font-size:22px;line-height:28px;font-weight:500;font-variation-settings:'wdth' 110;letter-spacing:0;text-transform:none;color:inherit}
.card-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
.map-card{background:var(--md-sys-color-surface-container-low,#f2f3fa)}
.mirror-card{background:var(--md-sys-color-primary-container,#dfe0ff);color:var(--md-sys-color-on-primary-container,#0e1a6e)}
.mirror-card h3,.mirror-card .meta{color:inherit}
.mirror-state{display:inline-flex;align-items:center;min-height:28px;padding:0 14px;border-radius:var(--shape-corner-full,999px);font-weight:600;transition:background-color var(--motion-medium,400ms) var(--motion-emphasized),color var(--motion-medium,400ms) var(--motion-emphasized);font-size:13px;background:color-mix(in srgb,currentColor 14%,transparent)}
.mirror-state[data-state=behind],.mirror-state[data-state=offline]{background:var(--md-sys-color-error-container,#ffdad6);color:var(--md-sys-color-on-error-container,#410002)}
.mirror-line{margin:0;font-weight:600}
.lane{display:block;inline-size:100%;max-inline-size:360px;block-size:auto;margin-inline:auto;overflow:visible}
.lane path{fill:none;stroke:currentColor;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
.lane-from,.lane-to{fill:color-mix(in srgb,currentColor 22%,transparent)!important;stroke:none!important}
.lane-road{stroke-dasharray:1 9;stroke-opacity:.6}
.lane-part{fill:currentColor!important;stroke:none!important;display:none;offset-rotate:0deg}
.lane[data-state=copying] .lane-part{display:block;animation:map-travel calc(var(--motion-progress-duration,1400ms) * 1.6) var(--motion-progress-easing,linear) infinite}
.lane[data-state=behind] .lane-road,.lane[data-state=offline] .lane-road{stroke-dasharray:4 14;stroke:var(--md-sys-color-error,#b3261e)}
.map{position:relative;container-type:inline-size;inline-size:100%;aspect-ratio:${640} / ${360};min-height:0}
.map-canvas{position:absolute;inset:0;inline-size:100%;block-size:100%;overflow:visible}
.map-road{fill:none;stroke:var(--md-sys-color-outline-variant,#c5c6d4);stroke-linecap:round;stroke-dasharray:2 11;transition:stroke-width var(--motion-hover-duration,220ms) var(--motion-hover-easing,linear)}
.map-road[data-state=mirror]{stroke-dasharray:1 9}
.map-road[data-state=offline],.map-road[data-state=off]{stroke-dasharray:1 17;stroke-opacity:.55}
.map-island{--tone:var(--md-sys-color-primary,#4b57c9);fill:color-mix(in srgb,var(--tone) 62%,var(--md-sys-color-surface-container,#eceef6));stroke:none;transform-box:fill-box;transform-origin:center;animation:map-pop var(--motion-chart-duration,1200ms) var(--motion-chart-easing,linear) both;transition:fill var(--motion-hover-duration,220ms) var(--motion-hover-easing,linear)}
.map-island[data-tone="1"]{--tone:var(--md-sys-color-tertiary,#8b4a00)}
.map-island[data-tone="2"]{--tone:var(--md-sys-color-secondary,#00696b)}
.map-island[data-tone="3"]{--tone:var(--md-sys-color-outline,#76777f)}
.map-island[data-mirror=true]{fill:none;stroke:var(--tone);stroke-width:3;stroke-dasharray:5 7}
.map-island[data-state=offline],.map-island[data-state=off]{fill:transparent;stroke:var(--md-sys-color-error,#b3261e);stroke-width:3;stroke-dasharray:3 8}
.map-island[data-state=off]{stroke:var(--md-sys-color-outline,#76777f)}
.map-hub-shape{fill:var(--md-sys-color-primary,#4b57c9);stroke:none;transform-box:fill-box;transform-origin:center}
.map-hub-glyph{fill:none;stroke:var(--md-sys-color-on-primary,#fff);stroke-width:4;stroke-linecap:round;stroke-linejoin:round}
.map[data-copying=true] .map-hub-shape{animation:map-breathe var(--motion-pulse-duration,2400ms) var(--motion-pulse-easing,linear) infinite}
.map-part{display:none;offset-rotate:0deg;stroke:none}
.map-part[data-active=true]{display:block;fill:var(--md-sys-color-primary,#4b57c9);animation:map-travel calc(var(--motion-progress-duration,1400ms) * 1.8) var(--motion-progress-easing,linear) infinite}
.map-tags{position:absolute;inset:0;pointer-events:none}
.map-tag{position:absolute;display:grid;justify-items:center;gap:0;inline-size:max-content;max-inline-size:34%;transform:translate(-50%,0);text-align:center;font-size:13px;line-height:1.25;transition:transform var(--motion-hover-duration,220ms) var(--motion-hover-easing,linear)}
.map-tag:hover{transform:translate(-50%,-2px)}
.map-tag[data-side=right]{transform:translate(0,-50%);justify-items:start;text-align:start}
.map-tag[data-side=left]{transform:translate(-100%,-50%);justify-items:end;text-align:end}
.map-tag[data-side=right]:hover{transform:translate(0,calc(-50% - 2px))}
.map-tag[data-side=left]:hover{transform:translate(-100%,calc(-50% - 2px))}
.map-tag-name{font-weight:600;overflow-wrap:anywhere}
.map-tag-share{font-weight:700;font-variant-numeric:tabular-nums;color:var(--md-sys-color-on-surface-variant,#4a4c5c)}
.map-tag[data-state=offline] .map-tag-share{color:var(--md-sys-color-error,#b3261e)}
@container (max-width:480px){.map-tag{font-size:11px}.map-tag-name{display:none}}
.legend-note{margin:0}
.locations{grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr))}
.mirror-card .locations{grid-template-columns:minmax(0,1fr)}
.locations>li,.loc>*{min-width:0}
.badge{white-space:normal;overflow-wrap:anywhere;max-width:100%}
.loc .grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr))}
.loc .grid>*{min-width:0;max-width:100%}
.loc{--tone:var(--md-sys-color-primary,#4b57c9);position:relative;grid-template-columns:minmax(0,1fr);align-content:start;padding:16px 18px;border:0;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container-high,#eceef6);transition:border-radius var(--motion-hover-duration,220ms) var(--motion-hover-easing,linear),background-color var(--motion-hover-duration,220ms) var(--motion-hover-easing,linear)}
.loc:hover,.loc:focus-within{border-radius:var(--shape-corner-extra-large,28px)}
.loc[data-tone="1"]{--tone:var(--md-sys-color-tertiary,#8b4a00)}
.loc[data-tone="2"]{--tone:var(--md-sys-color-secondary,#00696b)}
.loc[data-tone="3"]{--tone:var(--md-sys-color-outline,#76777f)}
.loc .head::before{content:'';flex:none;inline-size:12px;block-size:12px;border-radius:50%;background:var(--tone)}
.mirror-card .loc{background:color-mix(in srgb,var(--md-sys-color-on-primary-container,#0e1a6e) 9%,transparent);color:inherit}
.mirror-card .meta,.mirror-card .mirror-state{color:inherit}
.share-row{display:flex;align-items:center;gap:12px;min-width:0}
.share-row .pct{flex:none;font-size:24px;line-height:1.1;font-weight:600;min-inline-size:64px}
.share-row md-slider{flex:1 1 120px;min-inline-size:0;--md-slider-active-track-color:var(--tone);--md-slider-handle-color:var(--tone);--md-slider-inactive-track-color:color-mix(in srgb,var(--tone) 24%,transparent)}
@keyframes map-card-in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes map-pop{from{opacity:0;transform:scale(.4)}to{opacity:1;transform:none}}
@keyframes map-breathe{0%,100%{transform:none}50%{transform:scale(1.06)}}
@keyframes map-travel{0%{offset-distance:0%;opacity:0;transform:scale(.4)}12%{opacity:1;transform:scale(1)}86%{opacity:1;transform:scale(1)}100%{offset-distance:100%;opacity:0;transform:scale(.4)}}
@container (min-width:900px){.protect-grid{grid-template-columns:minmax(0,1.55fr) minmax(0,1fr)}}
@container (max-width:520px){.card{padding:16px;border-radius:var(--shape-corner-large,16px)}.loc{padding:14px}.share-row .pct{font-size:18px;min-inline-size:52px}}
:host-context([data-motion=off]) :is(.card,.map-island,.map-part,.lane-part,.map-hub-shape),:host-context([data-motion=reduced]) :is(.card,.map-island,.map-part,.lane-part,.map-hub-shape),:host-context([data-low-stimulation=true]) :is(.card,.map-island,.map-part,.lane-part,.map-hub-shape){animation:none!important}
:host-context([data-motion=off]) :is(.map-part,.lane-part),:host-context([data-motion=reduced]) :is(.map-part,.lane-part),:host-context([data-low-stimulation=true]) :is(.map-part,.lane-part){display:none!important}
:host-context([data-motion=off]) *,:host-context([data-motion=reduced]) *,:host-context([data-low-stimulation=true]) *{transition:none!important}
@media(prefers-reduced-motion:reduce){.card,.map-island,.map-part,.lane-part,.map-hub-shape{animation:none!important}.map-part,.lane-part{display:none!important}}
@media(forced-colors:active){.map-island{fill:Canvas;stroke:CanvasText;stroke-width:2}.map-hub-shape{fill:Highlight}.map-road{stroke:CanvasText}}`;
