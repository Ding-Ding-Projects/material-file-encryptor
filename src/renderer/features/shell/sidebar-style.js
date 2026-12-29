const icons = {
  converter:'sync', 'base64-tools':'keyboard', quicktype:'text', 'live-charts':'curve',
  'screen-recording':'movie', drawing:'edit', 'installer-builder':'archive',
  'site-builder':'pages', 'api-machine':'send', 'server-manager':'computer',
  extensions:'extension', 'virtual-disks':'vdisk', 'vm-manager':'vm', ollama:'area_machines',
  confusion:'help', status:'progress', 'split-storage':'split', 'file-hosting':'cloud_upload',
  'browser-pairing':'link', details:'info', personalization:'palette', access:'key',
  'problem-log':'warning', updates:'update', onboarding:'tour', faq:'area_learn',
  workflow:'workspaces', documentation:'book', dimsum:'star'
};
export const iconFor = id => Object.hasOwn(icons,id) ? icons[id] : id;

export function drawerStyle(rail) {
  const drawer = ':host-context(html:is([data-max839],[data-nav-expanded=true]))';
  return `
    ${rail} .edit-sidebar {display:none}
    .edit-sidebar {align-self:stretch;flex:none;min-height:48px}
    .edit-sidebar .glyph {display:block;color:inherit}
    ${drawer} .group {flex:none;grid-template-columns:minmax(0,1fr);gap:2px}
    ${drawer} .group-label {display:flex;align-items:center;gap:12px;overflow-wrap:anywhere;
      margin:10px 10px 4px;padding:0;font-size:13px;color:var(--md-sys-color-on-surface-variant)}
    ${drawer} .group-label::after {content:'';height:1px;flex:1;background:var(--md-sys-color-outline-variant)}
    ${drawer} .group .row {min-height:48px;min-width:0;--md-text-button-container-height:auto;
      --md-text-button-leading-space:10px;--md-text-button-trailing-space:10px;
      --md-text-button-label-text-size:14px;--md-text-button-label-text-weight:500;
      --md-text-button-label-text-color:var(--md-sys-color-on-surface);letter-spacing:normal;text-transform:none}
    ${drawer} .group .row.active {background:var(--md-sys-color-secondary-container);
      --md-text-button-label-text-weight:650;--md-text-button-label-text-color:var(--md-sys-color-on-secondary-container)}
    ${drawer} .group .row:focus-within {outline:2px solid var(--md-sys-color-primary);outline-offset:-2px}
    ${drawer} .group .row .content {width:calc(100cqi - 24px);gap:12px;padding-block:9px}
    ${drawer} .group .heading {margin:0}
    ${drawer} .group .heading .content {width:calc(100cqi - 76px)}
    ${drawer} .group .add {width:48px;height:48px}
    ${drawer} .group .row .glyph {display:block;width:20px;height:20px;transform:none}
    ${drawer} .group .row:not(.active) .glyph.on,${drawer} .group .row.active .glyph:not(.on) {display:none}
    .sidebar-editor {width:min(640px,calc(100vw - 24px));min-width:0;max-width:calc(100vw - 24px);
      --md-dialog-container-color:var(--md-sys-color-surface-container-high);--md-dialog-container-shape:28px}
    .editor-body {display:grid;gap:8px;grid-template-columns:minmax(0,1fr);overflow-wrap:anywhere}
    .editor-body>md-text-button {justify-self:start;text-align:start;white-space:normal;--md-text-button-container-height:auto}
    .editor-list {display:grid;gap:2px;grid-template-columns:minmax(0,1fr)}
    .editor-line,.editor-actions,.editor-tools {display:flex;align-items:center;min-width:0}
    .editor-line {gap:10px;padding:2px 6px;border-radius:14px;cursor:grab;user-select:none}
    .editor-line:focus-visible {outline-offset:-2px}
    .editor-line[data-group] {font-weight:650;background:var(--md-sys-color-surface-container-highest);margin-top:10px}
    .editor-line[data-entry] {padding-inline-start:18px}
    .editor-line:is(:hover,[data-insert=inside]) {background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container)}
    .editor-line[data-dragging] {opacity:.55}
    .editor-line[data-insert=before] {box-shadow:inset 0 3px var(--md-sys-color-primary)}
    .editor-line[data-insert=after] {box-shadow:inset 0 -3px var(--md-sys-color-primary)}
    .editor-line .icon {display:block;width:20px;height:20px;flex:none}
    .grip {font-size:20px;color:var(--md-sys-color-on-surface-variant)}
    .editor-label {flex:1;min-width:0}
    .editor-tools {margin-inline-start:auto}
    .editor-tools md-icon-button {width:48px;height:48px}
    .editor-actions {flex-wrap:wrap;justify-content:flex-end;gap:4px;width:100%}
    .editor-actions>* {min-height:48px}
    .editor-actions>md-text-button:first-of-type {margin-inline-end:auto}
    .editor-notice {min-height:0;flex-basis:100%;font-size:13px;line-height:1.4;overflow-wrap:anywhere}
    .editor-notice:empty {display:none}
    .empty-category {padding:10px 16px;color:var(--md-sys-color-on-surface-variant)}
    @media(max-width:530px) {
      .editor-line {display:grid;grid-template-columns:auto auto minmax(0,1fr);gap:2px 10px;padding-block:8px 0}
      .editor-tools {grid-column:1/-1;flex-wrap:wrap}
      .editor-actions {--md-text-button-leading-space:6px;--md-text-button-trailing-space:6px;
        --md-filled-button-leading-space:12px;--md-filled-button-trailing-space:12px}
    }
  `;
}
