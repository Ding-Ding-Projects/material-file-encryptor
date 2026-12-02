import { element } from '../../../shared/surface/registry.js';

/**
 * Pieces of the Split storage page that follow the boards: the Cheap LFS settings card beside the GitHub sign-in and the
 * Plan preview rows with icon tiles. Markup is fixed; the data (names, counts, sizes) is always set as text.
 */
const ICONS = {
  cloud: '<path d="M7 18a4.500 4.500 0 0 1-.5-9A6 6 0 0 1 18 8.500 4 4 0 0 1 17.500 18z"/>',
  move: '<path d="M5 12h14m0 0l-5-5m5 5l-5 5"/>',
  data: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.700 3.100 3 7 3s7-1.300 7-3V6M5 12v6c0 1.700 3.100 3 7 3s7-1.300 7-3v-6"/>',
  risk: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>',
  place: '<path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/>'
};

/** A round icon tile. Unknown names fall back to the place icon. */
export function iconTile(name, className = 'sp-tile') {
  return element('span', { class: className, 'aria-hidden': 'true', innerHTML: `<svg viewBox="0 0 24 24" focusable="false">${ICONS[name] ?? ICONS.place}</svg>` });
}

/** The first Cheap LFS location that takes a share (not a mirror) in the draft, or null. */
export function cheapLfsLocation(draft) {
  return (draft?.locations ?? []).find(loc => loc.kind === 'cheaplfs' && loc.role !== 'mirror') ?? null;
}

/** Whether the GitHub sign-in is verified and may write release files. Anything else keeps Save disabled. */
export function githubVerified(view) {
  return view?.state === 'signed-in' && view.canUpload !== false;
}

/** Rows of the plan preview: summary rows from the plan, then one row per place with its share and stored parts. */
export function planPreviewRows(plan, locations, percents, text) {
  const rows = [
    { icon: 'move', label: text.moves, value: String(plan?.movesPending ?? 0) },
    { icon: 'data', label: text.bytes, value: text.bytesValue },
    { icon: 'risk', label: text.risk, value: String(plan?.unavailableCount ?? 0), warn: (plan?.unavailableCount ?? 0) > 0 }
  ];
  for (const loc of locations ?? []) {
    if (loc.role === 'mirror') continue;
    rows.push({ icon: loc.kind === 'folder' ? 'place' : 'cloud', label: text.name(loc), value: `${percents.get(loc.id) ?? 0}% · ${loc.storedParts ?? 0}`, place: true });
  }
  return rows;
}

export const SPLIT_SETUP_STYLE = `
.gh-cols{display:grid;gap:16px;min-width:0}
.gh-cols[data-two=true]{grid-template-columns:minmax(0,1fr)}
@media(min-width:1000px){.gh-cols[data-two=true]{grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);align-items:start}}
.cheap-card{background:var(--md-sys-color-surface-container);padding:20px 22px;border-radius:28px;animation:sp-rise var(--motion-card-duration,420ms) var(--motion-card-easing,ease-out) 90ms both}
.cheap-card[hidden]{display:none}
.sp-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.sp-head h3{flex:1 1 140px;margin:0;font-size:17px;text-transform:none;letter-spacing:0;color:inherit}
.sp-tile{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:22px;background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container);transition:border-radius var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease)}
.sp-tile svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.sp-head:hover .sp-tile,.sp-row:hover .sp-tile{border-radius:14px}
.sp-chip{padding:3px 12px;border-radius:10px;font-size:12px;font-weight:700;background:var(--md-sys-color-tertiary-container);color:var(--md-sys-color-on-tertiary-container)}
.sp-chip[data-ok=true]{background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container)}
.sp-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:12px}
.sp-switch{display:flex;align-items:center;gap:12px;justify-content:space-between;padding:10px 14px;border-radius:22px;background:var(--md-sys-color-surface-container-high);min-height:56px}
.sp-switch label{flex:1;min-width:0;font-weight:700}
.sp-reason{margin:0;font-size:13px;color:var(--md-sys-color-on-surface-variant)}
.sp-reason[hidden]{display:none}
.plan-card{background:var(--md-sys-color-surface-container)}
.sp-rows{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.sp-row{display:flex;align-items:center;gap:12px;padding:8px 14px 8px 8px;border-radius:22px;background:var(--md-sys-color-surface-container-high);transition:border-radius var(--motion-hover-duration,220ms) var(--motion-hover-easing,ease);animation:sp-rise var(--motion-list-duration,300ms) var(--motion-list-easing,ease-out) calc(var(--sp-i,0) * var(--motion-list-stagger,40ms)) both}
.sp-row:hover{border-radius:14px}
.sp-row .sp-tile{width:36px;height:36px;border-radius:18px}
.sp-row[data-warn=true] .sp-tile{background:var(--md-sys-color-error-container);color:var(--md-sys-color-on-error-container)}
.sp-label{flex:1;min-width:0;overflow-wrap:anywhere}
.sp-value{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.plan-card .actions,.cheap-card .actions{display:flex;flex-wrap:wrap;gap:10px}
@keyframes sp-rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.cheap-card,.sp-row{animation:none!important}.sp-tile,.sp-row{transition:none!important}}
:host-context([data-motion=off]) :is(.cheap-card,.sp-row),:host-context([data-motion=reduced]) :is(.cheap-card,.sp-row),:host-context([data-low-stimulation=true]) :is(.cheap-card,.sp-row){animation:none!important}
:host-context([data-motion=off]) :is(.sp-tile,.sp-row),:host-context([data-motion=reduced]) :is(.sp-tile,.sp-row),:host-context([data-low-stimulation=true]) :is(.sp-tile,.sp-row){transition:none!important}
@media(forced-colors:active){.sp-tile,.sp-chip,.sp-row,.sp-switch{border:1px solid CanvasText}}`;
