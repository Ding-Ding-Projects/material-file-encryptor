// The context menu surface as the menu design boards draw it (design/material-polish-2026-12/project/Context*.dc.html).
// Colours, shapes and curves come from the generated board tokens (--board-*, src/renderer/board-system.css); the Material
// tokens are only fallbacks for a page that has not loaded that stylesheet. This sheet is applied after the menu's own
// styles and the live-control styles, so it decides the final look.

const c = (board, md) => `var(--board-${board},var(--md-sys-color-${md}))`;

export const BOARD_MENU_STYLE =
  // Surface: 16px corners, 8px padding, rows 2px apart, width from the opener (332 or 380 px on the boards).
  `md-menu{--md-menu-container-color:var(--glass-surface,color-mix(in srgb,Canvas 88%,CanvasText));--md-menu-container-shape:16px;--md-menu-top-space:8px;--md-menu-bottom-space:8px;max-width:min(440px,calc(100vw - 24px));border-radius:16px}`
  + `md-menu>*{box-sizing:border-box;min-width:0;width:auto;margin-inline:8px}md-menu>*+*{margin-top:2px}`
  + `md-menu{--md-menu-item-one-line-container-height:44px;--md-menu-item-two-line-container-height:56px;--md-menu-item-top-space:0;--md-menu-item-bottom-space:0;`
  + `--md-menu-item-leading-space:12px;--md-menu-item-trailing-space:4px;--md-menu-item-label-text-size:14px;--md-menu-item-label-text-weight:400;--md-menu-item-label-text-line-height:20px;`
  + `--md-menu-item-label-text-font:var(--mfe-font,inherit);--md-menu-item-label-text-color:${c('on', 'on-surface')};--md-menu-item-leading-icon-color:${c('onv', 'on-surface-variant')};`
  + `--md-menu-item-hover-state-layer-color:${c('on', 'on-surface')};--md-menu-item-hover-state-layer-opacity:.08;--md-menu-item-container-color:transparent}`
  + `md-menu-item{max-width:none;margin-inline:8px;gap:10px;--md-menu-item-disabled-opacity:.38;border-radius:12px;--md-menu-item-container-shape:12px}`
  // A row that cannot run now is dimmed to 38%, as the boards draw it. The row entrance animation ends at full opacity and
  // holds it, which would hide the item's own disabled opacity, so the dimming is a filter the animation does not touch.
  + `md-menu-item[disabled]{filter:opacity(.38)}`
  // Header: the 40px icon tile, the bold name and one supporting line; no tinted plate behind it.
  + `.header{gap:12px;padding:8px 8px 10px;margin:0 8px;border-radius:0;background:none;min-width:0}`
  + `.header-icon{width:40px;height:40px;border-radius:12px;background:${c('pc', 'primary-container')};color:${c('onpc', 'on-primary-container')}}.header-icon svg{width:20px;height:20px}`
  + `.header-title{font-size:15px;line-height:18px;font-weight:600;color:${c('on', 'on-surface')}}.header-sub{font-size:12px;line-height:16px;color:${c('onv', 'on-surface-variant')}}`
  // Search pill: 44px tall, fully rounded, on the high container colour.
  // Vertical margins collapse here (the menu is a block list), so each gap is the board's margin plus its 2px row gap.
  + `mfe-search{position:static;padding:0;margin:2px 10px 6px;width:auto;background:none}`
  // A menu without a header starts with the pill: the board puts it flush under the 8px top padding.
  + `md-menu>mfe-search:first-child{margin-top:0}`
  + `.item-icon{width:20px;height:20px;color:${c('onv', 'on-surface-variant')}}`
  // Shortcut: plain small text at the end of the row, as a key name, not a chip.
  + `.shortcut{margin-inline-start:12px;padding:0 6px;border-radius:0;background:none;font:400 12px/16px var(--mfe-font,inherit);letter-spacing:.02em;color:${c('onv', 'on-surface-variant')};white-space:nowrap}`
  + `.divider{height:1px;margin:6px 16px;width:auto;background:${c('ov', 'outline-variant')}}`
  + `md-menu-item.danger{--md-menu-item-label-text-color:${c('err', 'error')};--md-menu-item-leading-icon-color:${c('err', 'error')};--md-menu-item-hover-state-layer-color:${c('err', 'error')}}md-menu-item.danger :is(.item-icon,.shortcut){color:${c('err', 'error')}}`
  // A fold row (Customize, Move into group, Arrange) fills with the secondary container while it is open.
  + `.fold-toggle.open{background:${c('secc', 'secondary-container')};--md-menu-item-label-text-color:${c('onsecc', 'on-secondary-container')};--md-menu-item-leading-icon-color:${c('onsecc', 'on-secondary-container')}}`
  + `.fold-toggle .caret{transition:transform 250ms var(--board-ease-standard,cubic-bezier(.2,0,0,1))}.fold-toggle.open .caret{transform:rotate(180deg)}.fold-toggle .item-icon.caret{color:${c('onv', 'on-surface-variant')}}`
  + `md-menu-item.child{--md-menu-item-leading-space:40px}.item-icon.check{color:${c('p', 'primary')}}`
  // Live control rows.
  + `.quick-row{flex-wrap:wrap;gap:10px;min-height:44px;margin-inline:8px;padding:0 4px 0 12px;border-radius:12px;font:400 14px/20px var(--mfe-font,inherit);color:${c('on', 'on-surface')}}`
  + `.quick-row.child{padding-inline-start:40px}.quick-label{font:400 14px/20px var(--mfe-font,inherit)}.quick-row .shortcut{margin-inline-start:0}`
  + `.quick-row.wide>:is(.board-seg,.quick-range,.swatch-group){flex:0 0 calc(100% - 44px);margin:0 4px 6px 32px}.quick-row.wide>.quick-range{margin-bottom:4px}.quick-row.wide>.swatch-group{margin-bottom:8px}`
  + `.quick-info{box-sizing:border-box;width:32px;height:32px;border-radius:16px;display:inline-grid;place-items:center;flex:none;color:${c('onv', 'on-surface-variant')};cursor:pointer}.quick-info svg{width:18px;height:18px;fill:currentColor}`
  + `.quick-info[aria-expanded=true]{color:${c('p', 'primary')}}`
  + `.quick-note{flex:0 0 calc(100% - 44px);margin:2px 4px 8px 32px;padding:8px 12px;border-radius:12px;background:${c('sch', 'surface-container-high')};font-size:12px;line-height:17px;color:${c('onv', 'on-surface-variant')}}`
  // Segmented choice: the board's outlined group. Inline rows use the small form.
  // The options are the board-seg buttons' look on plain elements (the row is the focusable control).
  + `.board-seg .seg-option{flex:1;display:flex;align-items:center;justify-content:center;gap:4px;padding:0 10px;font:500 13px/20px var(--mfe-font,inherit);color:${c('on', 'on-surface')};cursor:pointer;transition:background 250ms var(--board-ease-standard,cubic-bezier(.2,0,0,1))}`
  + `.board-seg .seg-option+.seg-option{border-left:1px solid ${c('ol', 'outline')}}.board-seg .seg-option:hover{background:color-mix(in srgb,${c('on', 'on-surface')} 8%,transparent)}`
  + `.quick-row .board-seg{flex:none;min-height:38px}.quick-row:not(.wide) .board-seg{margin-inline-end:4px}.quick-row .board-seg .seg-option{padding:0 8px;font-size:12px}`
  + `.board-seg .seg-option[aria-checked=true]{background:${c('secc', 'secondary-container')};color:${c('onsecc', 'on-secondary-container')}}`
  + `.board-seg .tick{display:none;width:16px;height:16px;fill:currentColor;flex:none}.board-seg [aria-checked=true] .tick{display:inline-block}`
  // Switch: the board switch, 60 by 40 with a 52 by 32 track.
  + `.quick-row .board-sw{display:inline-block;box-sizing:border-box;pointer-events:none}`
  // Slider: a native range with the value beside it in the primary colour.
  + `.quick-range{display:flex;gap:10px;align-items:center}.quick-range input{flex:1;min-width:0;height:32px;margin:0;accent-color:${c('p', 'primary')};pointer-events:auto}`
  + `.quick-range .quick-value{min-width:46px;text-align:end;font:600 14px/20px var(--mfe-font,inherit);font-variant-numeric:tabular-nums;color:${c('p', 'primary')}}`
  // Swatches: 28px round choices; the chosen one gets a ring and a check.
  + `.swatch-group{display:flex;gap:8px}.swatch-group .swatch-option{box-sizing:border-box;width:28px;height:28px;border-radius:14px;border:2px solid transparent;display:grid;place-items:center;color:#fff;background:var(--swatch);cursor:pointer;transition:transform 200ms var(--board-ease-spring,cubic-bezier(.34,1.56,.64,1))}`
  + `.swatch-group .swatch-option[aria-checked=true]{border-color:${c('on', 'on-surface')};transform:scale(1.12)}.swatch-group .tick{display:none;width:16px;height:16px;fill:currentColor}.swatch-group [aria-checked=true] .tick{display:block}`
    + `@media (prefers-reduced-motion:reduce){.fold-toggle .caret,.swatch-group .swatch-option,.board-seg .seg-option{transition:none}}`;

/**
 * A menu floats, so its surface may carry the small glass of the default look. The theme decides: --glass-surface and
 * --glass-blur are set by google-material.css and are a solid colour and `none` whenever glass is off or not wanted.
 */
export function applyMenuGlass(menu) {
  const root = menu?.shadowRoot, View = menu?.ownerDocument?.defaultView;
  if (!root || root.menuGlass || typeof View?.CSSStyleSheet !== 'function' || !root.adoptedStyleSheets) return;
  const sheet = new View.CSSStyleSheet();
  sheet.replaceSync('.items{-webkit-backdrop-filter:var(--glass-blur,none);backdrop-filter:var(--glass-blur,none)}');
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]; root.menuGlass = true;
}

let boardSheet = null;
/**
 * The generated board stylesheet (board-system.css) as a constructable sheet, so shadow roots can use its board-
 * classes (board-seg, board-sw, board-tr, board-th). Read once from the document; null when the page has not loaded it.
 */
export function boardSystemSheet(doc = globalThis.document) {
  if (boardSheet) return boardSheet;
  try {
    const source = [...(doc?.styleSheets || [])].find(sheet => /board-system\.css(\?|$)/.test(sheet.href || ''));
    if (!source || typeof CSSStyleSheet !== 'function') return null;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync([...source.cssRules].map(rule => rule.cssText).join('\n'));
    boardSheet = sheet;
    return sheet;
  } catch { return null; }
}
