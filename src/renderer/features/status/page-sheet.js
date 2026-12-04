import {icon} from '../../icons.js';

/**
 * Light-DOM pages (Status, Pair a browser, Data folders) cannot link a stylesheet of their own: the page's Content
 * Security Policy forbids inline style and the shell owns index.html. A constructed stylesheet is adopted once into
 * the document (or shadow root) the page lives in instead. Hosts without adoptedStyleSheets (tests) are left alone.
 */
const adopted = new WeakMap();
export function adoptPageSheet(node, key, css) {
  const root = node?.getRootNode?.();
  if (!root || !('adoptedStyleSheets' in root) || typeof CSSStyleSheet !== 'function') return false;
  const keys = adopted.get(root) || new Set();
  if (keys.has(key)) return true;
  try {
    const sheet = new CSSStyleSheet(); sheet.replaceSync(css);
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    keys.add(key); adopted.set(root, keys); return true;
  } catch { return false; }
}

/** A filled Material Symbol in a tonal tile, or an empty tile where the document cannot draw SVG. */
export function iconTile(name, className = 'page-tile') {
  const tile = document.createElement('span'); tile.className = className; tile.setAttribute('aria-hidden', 'true');
  try { tile.append(icon(name, {filled: true})); } catch { /* the tile stays as a plain shape */ }
  return tile;
}

/** Shared Expressive look for the light-DOM pages: a tonal hero card, a tile, pill actions and still states. */
export const PAGE_SHEET_BASE = `
.m3-page{display:grid;gap:16px;max-inline-size:880px;padding:clamp(12px,2vw,24px);box-sizing:border-box;color:var(--md-sys-color-on-surface)}
.m3-page-hero{display:flex;align-items:flex-start;gap:18px;padding:24px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container-low);animation:m3-page-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}
.m3-page-hero>.m3-page-copy{display:grid;gap:8px;min-inline-size:0;flex:1}
.m3-page h2{margin:0;font-size:28px;line-height:36px;font-weight:500;letter-spacing:0;font-variation-settings:'wdth' 110;overflow-wrap:anywhere}
.m3-page p{margin:0;font-size:14px;line-height:20px;color:var(--md-sys-color-on-surface-variant);overflow-wrap:anywhere}
.m3-page [role=status]:not(:empty){display:block;padding:12px 16px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container-high);color:var(--md-sys-color-on-surface);animation:m3-page-fade var(--motion-medium,400ms) var(--motion-emphasized) both}
.page-tile{flex:none;display:grid;place-items:center;inline-size:56px;block-size:56px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container);animation:m3-page-pop var(--motion-medium,400ms) var(--motion-spring) both;transition:border-radius var(--motion-medium,400ms) var(--motion-spring),transform var(--motion-medium,400ms) var(--motion-spring)}
.m3-page-hero:hover .page-tile{border-radius:var(--shape-corner-full,999px);transform:rotate(-8deg)}
.page-tile svg{inline-size:28px;block-size:28px;fill:currentColor;stroke:none}
.m3-page .actions{display:flex;flex-wrap:wrap;gap:8px}
.m3-page .actions>*{min-block-size:48px;--md-filled-button-container-shape:var(--shape-corner-full,999px);--md-outlined-button-container-shape:var(--shape-corner-full,999px);--md-filled-tonal-button-container-shape:var(--shape-corner-full,999px);transition:transform var(--motion-control-duration,180ms) var(--motion-emphasized)}
.m3-page .actions>:active{transform:scale(.96)}
@keyframes m3-page-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes m3-page-fade{from{opacity:0}to{opacity:1}}
@keyframes m3-page-pop{from{opacity:0;transform:scale(.6) rotate(-20deg)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.m3-page,.m3-page *{animation:none!important;transition:none!important}}
:root:is([data-motion=off],[data-motion=reduced],[data-low-stimulation=true]) :is(.m3-page,.m3-page *){animation:none!important;transition:none!important}
@media(forced-colors:active){.m3-page-hero,.page-tile{border:1px solid CanvasText}}`;
