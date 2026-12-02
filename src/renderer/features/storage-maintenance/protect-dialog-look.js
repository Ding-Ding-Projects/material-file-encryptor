import { element } from '../../../shared/surface/registry.js';

/**
 * The shared look of the Shared files and File hosting dialogs: a round icon tile in the header, rows and cards that
 * rise in one after another and change shape on hover, pill buttons, coloured state badges and drawn empty scenes.
 * Markup here is fixed and holds no data. Motion uses the shared tokens, and every moving part has a still state.
 */
const ICONS = {
  share: '<path d="M7 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4M7 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4M17 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4M7 8v8M17 10c0 4-10 2-10 6"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>',
  receive: '<path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14"/>',
  server: '<rect x="4" y="5" width="16" height="6" rx="2"/><rect x="4" y="13" width="16" height="6" rx="2"/><path d="M8 8h.01M8 16h.01"/>'
};
const SCENES = {
  share: '<svg viewBox="0 0 240 110" class="pd-scene-art" aria-hidden="true" focusable="false"><path class="pd-dots" d="M70 55h100"/><g class="pd-bob"><circle cx="120" cy="55" r="18" class="pd-disc"/><path d="M114 55h12M121 49l6 6-6 6" class="pd-stroke"/></g><rect x="14" y="26" width="56" height="56" rx="16" class="pd-card"/><path d="M28 48h28M28 60h18" class="pd-line"/><rect x="170" y="26" width="56" height="56" rx="28" class="pd-card"/><path d="M186 50l8 8 14-16" class="pd-stroke pd-draw"/></svg>',
  server: '<svg viewBox="0 0 240 110" class="pd-scene-art" aria-hidden="true" focusable="false"><rect x="70" y="14" width="100" height="36" rx="12" class="pd-card"/><rect x="70" y="58" width="100" height="36" rx="12" class="pd-card"/><circle cx="90" cy="32" r="5" class="pd-led"/><circle cx="90" cy="76" r="5" class="pd-led pd-led-late"/><path d="M106 32h46M106 76h30" class="pd-line"/><path d="M28 55h28M184 55h28" class="pd-dots"/></svg>'
};

/** A protect dialog shown as a docked page: the same content in the page flow, with no modal frame. */
export const PROTECT_PAGE_STYLE = `
:host([data-page]) .page-host{display:block;min-width:0}
:host([data-page]) .page-host>.frame{max-inline-size:none;max-block-size:none;overflow:visible;padding:4px 0 16px}
:host([data-page]) .page-host .actions{flex-wrap:wrap;justify-content:flex-start}
:host([data-page]) .page-host{box-sizing:border-box;padding-inline-end:8px}
:host([data-page]) .head>md-icon-button:last-child{display:none}`;

export const PROTECT_DIALOG_STYLE = `
dialog[open]{animation:pd-dialog var(--motion-dialog-duration,300ms) var(--motion-dialog-easing,ease-out) both}
.head .pd-tile{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:22px;background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container);transition:border-radius var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease)}
.head:hover .pd-tile{border-radius:14px}
.pd-tile svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.entry,.card,.phases li{border-radius:22px;transition:border-radius var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease),background-color var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease)}
.entry:hover,.card:hover{border-radius:14px}
.entries>.entry,.cards>.card{animation:pd-rise var(--motion-list-duration,300ms) var(--motion-list-easing,ease-out) calc(var(--pd-i,0) * var(--motion-list-stagger,40ms)) both}
.badge{border-radius:10px;padding:3px 12px}
.badge[data-state=revoked],.entry[data-state=revoked] .badge{background:var(--md-sys-color-surface-variant);color:var(--md-sys-color-on-surface-variant)}
.actions>md-filled-button,.actions>md-outlined-button,.entry-actions>*,.row>md-filled-button,.row>md-outlined-button,.with-info>md-outlined-button{--md-filled-button-container-shape:22px;--md-outlined-button-container-shape:22px;transition:transform var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease)}
.actions>md-filled-button:hover,.actions>md-outlined-button:hover,.entry-actions>*:hover,.row>md-filled-button:hover,.row>md-outlined-button:hover,.with-info>md-outlined-button:hover{--md-filled-button-container-shape:12px;--md-outlined-button-container-shape:12px}
.actions>md-filled-button:active,.actions>md-outlined-button:active,.entry-actions>*:active,.row>md-filled-button:active,.row>md-outlined-button:active,.with-info>md-outlined-button:active{transform:scale(.95)}
.pd-tabs{display:flex;flex-wrap:wrap;gap:8px}
.pd-tab{display:inline-flex;align-items:center;min-height:44px;box-sizing:border-box;padding:0 18px;border-radius:22px;background:var(--md-sys-color-surface-container-high);color:var(--md-sys-color-on-surface);font-weight:600;cursor:pointer;transition:border-radius var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease),background-color var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease),transform var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease)}
.pd-tab:hover{border-radius:12px}
.pd-tab:active{transform:scale(.95)}
.pd-tab[aria-selected=true]{background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container)}
.pd-tab[aria-disabled=true]{opacity:.6;cursor:default}
.pd-tab:focus-visible{outline:3px solid var(--md-sys-color-primary);outline-offset:3px}
@media(max-width:720px){.table{overflow:visible}.table table{min-width:0;display:block}.table thead{display:none}.table tbody{display:grid;gap:10px}.table tr{display:grid;gap:6px;padding:12px 14px;border-radius:22px;background:var(--md-sys-color-surface-container-high)}.table td{display:grid;grid-template-columns:minmax(80px,38%) minmax(0,1fr);gap:8px;align-items:center;padding:2px 0;border:0;text-align:start;white-space:normal}.table td::before{content:attr(data-label);font-size:12px;font-weight:700;color:var(--md-sys-color-on-surface-variant)}.table td.actions-cell{display:block}.table td.actions-cell::before{display:none}}
.pd-scene{display:grid;justify-items:center;gap:8px;padding:14px 8px;text-align:center}
.pd-scene p{max-width:46ch}
.pd-scene-art{display:block;width:min(240px,80%);height:auto;overflow:visible}
.pd-card{fill:var(--md-sys-color-secondary-container)}
.pd-disc{fill:var(--md-sys-color-primary)}
.pd-line{fill:none;stroke:var(--md-sys-color-on-secondary-container);stroke-width:4;stroke-linecap:round}
.pd-stroke{fill:none;stroke:var(--md-sys-color-primary);stroke-width:5;stroke-linecap:round;stroke-linejoin:round}
.pd-disc+.pd-stroke,.pd-bob .pd-stroke{stroke:var(--md-sys-color-on-primary)}
.pd-dots{fill:none;stroke:var(--md-sys-color-outline);stroke-width:4;stroke-linecap:round;stroke-dasharray:2 12}
.pd-led{fill:var(--md-sys-color-primary);animation:pd-blink calc(var(--motion-chart-duration,1200ms) * 1.4) ease-in-out infinite alternate}
.pd-led-late{animation-delay:300ms}
.pd-bob{animation:pd-float calc(var(--motion-chart-duration,1200ms) * 2) ease-in-out infinite alternate}
.pd-draw{stroke-dasharray:60;animation:pd-drawin var(--motion-chart-duration,1200ms) var(--motion-chart-easing,ease-out) both}
@keyframes pd-dialog{from{opacity:0;transform:scale(var(--motion-dialog-scale,.92)) translateY(var(--motion-dialog-distance,16px))}to{opacity:1;transform:none}}
@keyframes pd-rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes pd-blink{from{opacity:.35}to{opacity:1}}
@keyframes pd-float{from{transform:translateY(-3px)}to{transform:translateY(3px)}}
@keyframes pd-drawin{from{stroke-dashoffset:60}to{stroke-dashoffset:0}}
@media(prefers-reduced-motion:reduce){.pd-tab{transition:none!important}}
@media(prefers-reduced-motion:reduce){dialog[open],.entries>.entry,.cards>.card,.pd-led,.pd-bob,.pd-draw{animation:none!important}.head .pd-tile,.entry,.card,.phases li,.actions>*,.entry-actions>*,.row>*,.with-info>*{transition:none!important}}
:host-context([data-motion=off]) :is(dialog[open],.entries>.entry,.cards>.card,.pd-led,.pd-bob,.pd-draw),:host-context([data-motion=reduced]) :is(dialog[open],.entries>.entry,.cards>.card,.pd-led,.pd-bob,.pd-draw),:host-context([data-low-stimulation=true]) :is(dialog[open],.entries>.entry,.cards>.card,.pd-led,.pd-bob,.pd-draw){animation:none!important}
:host-context([data-motion=off]) .pd-tab,:host-context([data-motion=reduced]) .pd-tab,:host-context([data-low-stimulation=true]) .pd-tab{transition:none!important}
:host-context([data-motion=off]) :is(.head .pd-tile,.entry,.card,.phases li,.actions>*,.entry-actions>*,.row>*),:host-context([data-motion=reduced]) :is(.head .pd-tile,.entry,.card,.phases li,.actions>*,.entry-actions>*,.row>*),:host-context([data-low-stimulation=true]) :is(.head .pd-tile,.entry,.card,.phases li,.actions>*,.entry-actions>*,.row>*){transition:none!important}
@media(forced-colors:active){.pd-tile{border:1px solid CanvasText}.pd-card{stroke:CanvasText}}`;

/** The round icon tile before a dialog title. Unknown names draw nothing. */
export function protectHeadTile(name) {
  if (!ICONS[name]) return null;
  return element('span', { class: 'pd-tile', 'aria-hidden': 'true', innerHTML: `<svg viewBox="0 0 24 24" focusable="false">${ICONS[name]}</svg>` });
}

/** A drawn empty scene with its sentence, or null for an unknown scene. */
export function protectEmptyScene(name, text) {
  if (!SCENES[name]) return null;
  return element('div', { class: 'pd-scene', role: 'status' }, [element('div', { innerHTML: SCENES[name] }), element('p', { text })]);
}

/**
 * A tab strip for a dialog. tabs is [{ id, label }], current the selected id, onSelect receives an id. Arrow keys, Home and End
 * move between tabs; Enter and Space select. With disabled set the strip stays visible but changes nothing.
 */
export function protectTabs(tabs, current, onSelect, { disabled = false, label = '' } = {}) {
  const list = element('div', { class: 'pd-tabs', role: 'tablist', ...(label ? { 'aria-label': label } : {}) });
  tabs.forEach((tab, index) => {
    const node = element('div', { class: 'pd-tab', role: 'tab', id: 'pd-tab-' + tab.id, text: tab.label });
    node.setAttribute('aria-selected', String(tab.id === current)); node.tabIndex = tab.id === current ? 0 : -1;
    if (disabled) node.setAttribute('aria-disabled', 'true');
    const pick = id => { if (!disabled && id !== current) onSelect(id); };
    node.addEventListener('click', () => pick(tab.id));
    node.addEventListener('keydown', event => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(tab.id); return; }
      const to = step ? (index + step + tabs.length) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : null;
      if (to === null) return;
      event.preventDefault(); pick(tabs[to].id);
    });
    list.append(node);
  });
  return list;
}

/** Staggers a list: each child gets its position through a custom property, set with the style object (no style attribute). */
export function staggerChildren(list) {
  Array.from(list?.children ?? []).forEach((child, index) => child.style?.setProperty?.('--pd-i', String(index)));
  return list;
}
