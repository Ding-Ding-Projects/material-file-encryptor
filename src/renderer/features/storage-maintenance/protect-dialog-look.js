import { element } from '../../../shared/surface/registry.js';
import { icon } from '../../icons.js';

/**
 * The shared look of the Shared files and File hosting dialogs: a round icon tile in the header, rows and cards that
 * rise in one after another and change shape on hover, pill buttons, coloured state badges and drawn empty scenes.
 * Markup here is fixed and holds no data. Motion uses the shared tokens, and every moving part has a still state.
 */
// Filled Material Symbols drawn by the shared icon set.
const ICONS = { share: 'share', link: 'link', receive: 'download', server: 'storage' };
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
dialog[open]{animation:pd-dialog var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}
.head{gap:16px}
.head h2{font-size:24px;line-height:32px;font-weight:500;letter-spacing:0;font-variation-settings:'wdth' 110}
.head .pd-tile{flex:none;display:grid;place-items:center;width:48px;height:48px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container);animation:pd-pop var(--motion-medium,400ms) var(--motion-spring) both;transition:border-radius var(--motion-medium,400ms) var(--motion-spring),transform var(--motion-medium,400ms) var(--motion-spring)}
.head:hover .pd-tile{border-radius:var(--shape-corner-full,999px);transform:rotate(-8deg)}
.pd-tile svg{width:24px;height:24px;fill:currentColor;stroke:none}
.entry,.card,.phases li{border:0;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container-high);transition:border-radius var(--motion-medium,400ms) var(--motion-spring),background-color var(--motion-control-duration,180ms) var(--motion-emphasized)}
.entry:hover,.card:hover{border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container-highest)}
.entries>.entry,.cards>.card{animation:pd-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) calc(var(--pd-i,0) * 40ms) both}
.badge{display:inline-flex;align-items:center;min-height:28px;border-radius:var(--shape-corner-full,999px);padding:0 12px;font-weight:600;transition:background-color var(--motion-medium,400ms) var(--motion-emphasized),color var(--motion-medium,400ms) var(--motion-emphasized)}
.badge[data-state=revoked],.entry[data-state=revoked] .badge{background:var(--md-sys-color-surface-variant);color:var(--md-sys-color-on-surface-variant)}
.actions>md-filled-button,.actions>md-outlined-button,.actions>md-text-button,.actions>md-filled-tonal-button,.entry-actions>*,.row>md-filled-button,.row>md-outlined-button,.with-info>md-outlined-button{--md-filled-button-container-shape:var(--shape-corner-full,999px);--md-outlined-button-container-shape:var(--shape-corner-full,999px);--md-text-button-container-shape:var(--shape-corner-full,999px);--md-filled-tonal-button-container-shape:var(--shape-corner-full,999px);transition:transform var(--motion-control-duration,180ms) var(--motion-emphasized)}
.actions>md-filled-button:hover,.actions>md-outlined-button:hover,.entry-actions>*:hover,.row>md-filled-button:hover,.row>md-outlined-button:hover,.with-info>md-outlined-button:hover{--md-filled-button-container-shape:var(--shape-corner-medium,12px);--md-outlined-button-container-shape:var(--shape-corner-medium,12px)}
.actions>md-filled-button:active,.actions>md-outlined-button:active,.entry-actions>*:active,.row>md-filled-button:active,.row>md-outlined-button:active,.with-info>md-outlined-button:active{transform:scale(.96)}
.pd-tabs{display:flex;flex-wrap:wrap;gap:4px;padding:4px;border-radius:var(--shape-corner-full,999px);background:var(--md-sys-color-surface-container-high);inline-size:fit-content;max-inline-size:100%;box-sizing:border-box}
.pd-tab{display:inline-flex;align-items:center;gap:8px;min-height:40px;box-sizing:border-box;padding:0 20px;border-radius:var(--shape-corner-full,999px);background:transparent;color:var(--md-sys-color-on-surface-variant);font-size:14px;font-weight:500;cursor:pointer;transition:background-color var(--motion-medium,400ms) var(--motion-emphasized),color var(--motion-medium,400ms) var(--motion-emphasized),transform var(--motion-control-duration,180ms) var(--motion-emphasized)}
.pd-tab:hover{background:color-mix(in srgb,var(--md-sys-color-on-surface) 8%,transparent)}
.pd-tab:active{transform:scale(.96)}
.pd-tab[aria-selected=true]{background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container)}
.pd-tab[aria-disabled=true]{opacity:.6;cursor:default}
.pd-tab:focus-visible{outline:3px solid var(--md-sys-color-secondary);outline-offset:2px}
@media(max-width:720px){.table{overflow:visible}.table table{min-width:0;display:block}.table thead{display:none}.table tbody{display:grid;gap:8px}.table tr{display:grid;gap:6px;padding:14px 16px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container-high)}.table td{display:grid;grid-template-columns:minmax(80px,38%) minmax(0,1fr);gap:8px;align-items:center;padding:2px 0;border:0;text-align:start;white-space:normal}.table td::before{content:attr(data-label);font-size:12px;font-weight:600;color:var(--md-sys-color-on-surface-variant)}.table td.actions-cell{display:block}.table td.actions-cell::before{content:none}}
.pd-scene{display:grid;justify-items:center;gap:12px;padding:20px 12px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container-low);text-align:center;animation:pd-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}
.pd-scene p{max-width:46ch;margin:0;font-size:14px;line-height:20px;color:var(--md-sys-color-on-surface-variant)}
.pd-scene-art{display:block;width:min(240px,80%);height:auto;overflow:visible}
.pd-card{fill:var(--md-sys-color-secondary-container)}
.pd-disc{fill:var(--md-sys-color-primary)}
.pd-line{fill:none;stroke:var(--md-sys-color-on-secondary-container);stroke-width:4;stroke-linecap:round}
.pd-stroke{fill:none;stroke:var(--md-sys-color-primary);stroke-width:5;stroke-linecap:round;stroke-linejoin:round}
.pd-disc+.pd-stroke,.pd-bob .pd-stroke{stroke:var(--md-sys-color-on-primary)}
.pd-dots{fill:none;stroke:var(--md-sys-color-outline);stroke-width:4;stroke-linecap:round;stroke-dasharray:2 12}
.pd-led{fill:var(--md-sys-color-primary);animation:pd-blink calc(var(--motion-medium,400ms) * 4) ease-in-out infinite alternate}
.pd-led-late{animation-delay:300ms}
.pd-bob{animation:pd-float calc(var(--motion-medium,400ms) * 6) ease-in-out infinite alternate}
.pd-draw{stroke-dasharray:60;animation:pd-drawin calc(var(--motion-medium,400ms) * 3) var(--motion-emphasized) both}
@keyframes pd-dialog{from{opacity:0;transform:scale(.92) translateY(16px)}to{opacity:1;transform:none}}
@keyframes pd-rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes pd-pop{from{opacity:0;transform:scale(.6) rotate(-20deg)}to{opacity:1;transform:none}}
@keyframes pd-blink{from{opacity:.35}to{opacity:1}}
@keyframes pd-float{from{transform:translateY(-3px)}to{transform:translateY(3px)}}
@keyframes pd-drawin{from{stroke-dashoffset:60}to{stroke-dashoffset:0}}
@media(prefers-reduced-motion:reduce){dialog[open],.head .pd-tile,.entries>.entry,.cards>.card,.pd-scene,.pd-led,.pd-bob,.pd-draw{animation:none!important}.head .pd-tile,.entry,.card,.phases li,.badge,.pd-tab,.actions>*,.entry-actions>*,.row>*,.with-info>*{transition:none!important}}
:host-context([data-motion=off]) :is(dialog[open],.head .pd-tile,.entries>.entry,.cards>.card,.pd-scene,.pd-led,.pd-bob,.pd-draw),:host-context([data-motion=reduced]) :is(dialog[open],.head .pd-tile,.entries>.entry,.cards>.card,.pd-scene,.pd-led,.pd-bob,.pd-draw),:host-context([data-low-stimulation=true]) :is(dialog[open],.head .pd-tile,.entries>.entry,.cards>.card,.pd-scene,.pd-led,.pd-bob,.pd-draw){animation:none!important}
:host-context([data-motion=off]) :is(.head .pd-tile,.entry,.card,.phases li,.badge,.pd-tab,.actions>*,.entry-actions>*,.row>*,.with-info>*),:host-context([data-motion=reduced]) :is(.head .pd-tile,.entry,.card,.phases li,.badge,.pd-tab,.actions>*,.entry-actions>*,.row>*,.with-info>*),:host-context([data-low-stimulation=true]) :is(.head .pd-tile,.entry,.card,.phases li,.badge,.pd-tab,.actions>*,.entry-actions>*,.row>*,.with-info>*){transition:none!important}
@media(forced-colors:active){.pd-tile,.entry,.card,.pd-tab[aria-selected=true]{border:1px solid CanvasText}.pd-card{stroke:CanvasText}}`;

/** The round icon tile before a dialog title. Unknown names draw nothing. */
export function protectHeadTile(name) {
  if (!ICONS[name]) return null;
  const tile = element('span', { class: 'pd-tile', 'aria-hidden': 'true' });
  if (typeof document?.createElementNS === 'function') tile.append(icon(ICONS[name], { filled: true }));
  return tile;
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
