import { element } from '../../../shared/surface/registry.js';
import { icon } from '../../icons.js';

/**
 * Pieces of the Split storage page that follow the boards: the Cheap LFS settings card beside the GitHub sign-in and the
 * Plan preview rows with icon tiles. Markup is fixed; the data (names, counts, sizes) is always set as text.
 */
// Filled Material Symbols drawn by the shared icon set.
const ICONS = { cloud: 'cloud_upload', move: 'next', data: 'storage', risk: 'error', place: 'folder', eye: 'visibility' };

/** A round icon tile. Unknown names fall back to the place icon. */
export function iconTile(name, className = 'sp-tile') {
  const tile = element('span', { class: className, 'aria-hidden': 'true' });
  if (typeof document?.createElementNS === 'function') tile.append(icon(ICONS[name] ?? ICONS.place, { filled: true }));
  return tile;
}

/** The first Cheap LFS share in the draft, or its mirror when no share exists. */
export function cheapLfsLocation(draft) {
  const locations = draft?.locations ?? [];
  return locations.find(loc => loc.kind === 'cheaplfs' && loc.role !== 'mirror') ?? locations.find(loc => loc.kind === 'cheaplfs') ?? null;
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
.cheap-card{display:grid;gap:14px;background:var(--md-sys-color-surface-container);padding:22px 24px;border-radius:var(--shape-corner-extra-large,28px);animation:sp-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) 90ms both}
.cheap-card[hidden]{display:none}
.sp-head{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.sp-head h3{flex:1 1 140px;margin:0;font-size:22px;line-height:28px;font-weight:500;text-transform:none;letter-spacing:0;color:inherit;font-variation-settings:'wdth' 110}
.sp-tile{flex:none;display:grid;place-items:center;width:48px;height:48px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container);transition:border-radius var(--motion-medium,400ms) var(--motion-spring),transform var(--motion-medium,400ms) var(--motion-spring)}
.sp-tile svg{width:24px;height:24px;fill:currentColor;stroke:none}
.sp-head:hover .sp-tile,.sp-row:hover .sp-tile{border-radius:var(--shape-corner-full,999px);transform:rotate(-8deg)}
.sp-chip{display:inline-flex;align-items:center;min-height:28px;padding:0 12px;border-radius:var(--shape-corner-full,999px);font-size:12px;font-weight:600;background:var(--md-sys-color-tertiary-container);color:var(--md-sys-color-on-tertiary-container);transition:background-color var(--motion-medium,400ms) var(--motion-emphasized),color var(--motion-medium,400ms) var(--motion-emphasized)}
.sp-chip[data-ok=true]{background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container)}
.sp-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:12px}
.sp-switch{display:flex;align-items:center;gap:12px;justify-content:space-between;padding:10px 12px 10px 20px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container-high);min-height:64px;transition:background-color var(--motion-control-duration,180ms) var(--motion-emphasized)}
.sp-switch:hover{background:var(--md-sys-color-surface-container-highest)}
.sp-switch label{flex:1;min-width:0;font-weight:500}
.sp-reason{margin:0;font-size:13px;color:var(--md-sys-color-on-surface-variant)}
.sp-reason[hidden]{display:none}
.plan-card{background:var(--md-sys-color-surface-container)}
.sp-rows{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.sp-row{display:flex;align-items:center;gap:14px;padding:8px 18px 8px 8px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container-high);transition:border-radius var(--motion-medium,400ms) var(--motion-spring),background-color var(--motion-control-duration,180ms) var(--motion-emphasized);animation:sp-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) calc(var(--sp-i,0) * 40ms) both}
.sp-row:first-child{border-start-start-radius:var(--shape-corner-extra-large,28px);border-start-end-radius:var(--shape-corner-extra-large,28px)}
.sp-row:last-child{border-end-start-radius:var(--shape-corner-extra-large,28px);border-end-end-radius:var(--shape-corner-extra-large,28px)}
.sp-row:hover{background:var(--md-sys-color-surface-container-highest)}
.sp-row .sp-tile{width:40px;height:40px;border-radius:var(--shape-corner-medium,12px)}
.sp-row .sp-tile svg{width:20px;height:20px}
.sp-row[data-warn=true] .sp-tile{background:var(--md-sys-color-error-container);color:var(--md-sys-color-on-error-container)}
.sp-label{flex:1;min-width:0;overflow-wrap:anywhere}
.sp-value{font-size:16px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.plan-card .actions,.cheap-card .actions{display:flex;flex-wrap:wrap;gap:8px}
@keyframes sp-rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.cheap-card,.sp-row{animation:none!important}.sp-tile,.sp-row,.sp-chip,.sp-switch{transition:none!important}}
:host-context([data-motion=off]) :is(.cheap-card,.sp-row),:host-context([data-motion=reduced]) :is(.cheap-card,.sp-row),:host-context([data-low-stimulation=true]) :is(.cheap-card,.sp-row){animation:none!important}
:host-context([data-motion=off]) :is(.sp-tile,.sp-row,.sp-chip,.sp-switch),:host-context([data-motion=reduced]) :is(.sp-tile,.sp-row,.sp-chip,.sp-switch),:host-context([data-low-stimulation=true]) :is(.sp-tile,.sp-row,.sp-chip,.sp-switch){transition:none!important}
@media(forced-colors:active){.sp-tile,.sp-chip,.sp-row,.sp-switch{border:1px solid CanvasText}}`;
