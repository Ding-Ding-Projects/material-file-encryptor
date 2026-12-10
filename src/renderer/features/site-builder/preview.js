// A live preview built as real DOM inside a shadow root, so it needs no frame, no inline script and no HTML parsing, and
// it stays inside the app's content security policy. The generated stylesheet is applied as a constructed sheet, with
// its width breakpoints turned into container queries so the Tablet and Phone widths preview inside the editor.
import {ELEMENTS} from '../../../shared/site-builder/model.js';
import {generateCss, readPath, fill} from '../../../shared/site-builder/generate.js';

/** @media (max-width:N) becomes @container site (max-width:N); body rules move to the preview's root. */
export function previewCss(css) {
  return css.replace(/@media \(max-width:(\d+)px\)/g, '@container site (max-width:$1px)').replace(/(^|\n)body\{/, '$1.site-root{').replace(/:root\{/, '.site-root{');
}

function build(doc, el, ctx) {
  const p = el.props, row = ctx.row;
  const text = v => row ? fill(v, row) : String(v ?? '');
  const bound = el.bind && el.type !== 'repeater' ? readPath(ctx.data.get(el.bind.source), el.bind.path) : undefined;
  const main = v => bound !== undefined && bound !== null && typeof bound !== 'object' ? String(bound) : text(v);
  const make = (tag, attrs = {}) => { const n = doc.createElement(tag); n.className = 'e-' + el.id; n.dataset.siteId = el.id; for (const [k, v] of Object.entries(el.attrs)) if (k !== 'id') n.setAttribute(k, v); if (el.a11y.label) n.setAttribute('aria-label', el.a11y.label); if (el.hidden) n.dataset.hiddenInSite = 'true'; for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v); return n; };
  switch (el.type) {
    case 'heading': { const n = make('h' + p.level); n.textContent = main(p.text); return [n]; }
    case 'text': { const n = make('p'); const lines = main(p.text).split('\n'); lines.forEach((l, i) => { if (i) n.append(doc.createElement('br')); n.append(doc.createTextNode(l)); }); return [n]; }
    case 'link': { const n = make('a', {href: '#'}); n.textContent = main(p.text); return [n]; }
    case 'button': { const n = make('button', {type: 'button'}); n.textContent = main(p.text); return [n]; }
    case 'image': { const n = make('div', {role: 'img', 'aria-label': text(p.alt) || 'Image'}); n.classList.add('preview-media'); n.textContent = (text(p.alt) || 'Image') + (p.src ? '' : ' (no picture chosen)'); return [n]; }
    case 'video': { const n = make('div', {role: 'img', 'aria-label': 'Video'}); n.classList.add('preview-media'); n.textContent = 'Video' + (p.src ? ': ' + p.src.split('/').pop() : ' (no file chosen)'); return [n]; }
    case 'embed': { const n = make('div', {role: 'img', 'aria-label': p.title}); n.classList.add('preview-media'); n.textContent = p.src ? 'Embedded from ' + new URL(p.src).hostname : 'Embed (no address yet)'; return [n]; }
    case 'list': { const n = make(p.ordered ? 'ol' : 'ul'); for (const i of Array.isArray(bound) ? bound.map(String) : p.items) { const li = doc.createElement('li'); li.textContent = text(i); n.append(li); } return [n]; }
    case 'divider': return [make('hr')];
    case 'spacer': return [make('div', {'aria-hidden': 'true'})];
    case 'input': case 'textarea': case 'select': case 'checkbox': {
      const n = make('label'); if (el.type === 'checkbox') n.classList.add('check');
      const f = doc.createElement(el.type === 'textarea' ? 'textarea' : el.type === 'select' ? 'select' : 'input');
      if (el.type === 'checkbox') f.type = 'checkbox'; else if (el.type === 'input') f.type = p.type;
      if (p.placeholder) f.placeholder = p.placeholder;
      if (el.type === 'select') for (const o of p.options) { const op = doc.createElement('option'); op.textContent = o; f.append(op); }
      f.tabIndex = -1;
      if (el.type === 'checkbox') n.append(f, doc.createTextNode(p.label)); else n.append(doc.createTextNode(p.label), f);
      return [n];
    }
    case 'icon': { const n = make('span', {'aria-hidden': 'true'}); n.textContent = {star: '★', heart: '♥', check: '✓', arrow: '→'}[p.name] ?? '•'; return [n]; }
    case 'repeater': {
      const n = make('div');
      let rows = el.bind ? readPath(ctx.data.get(el.bind.source), el.bind.path) : null;
      if (!Array.isArray(rows)) rows = rows == null ? [] : [rows];
      if (el.bind?.limit) rows = rows.slice(0, el.bind.limit);
      if (!el.bind) { for (const c of el.children ?? []) n.append(...build(doc, c, ctx)); n.dataset.unbound = 'true'; }
      else for (const r of rows) for (const c of el.children ?? []) n.append(...build(doc, c, {...ctx, row: r}));
      return [n];
    }
    default: {
      const n = make(ELEMENTS[el.type].tag, el.a11y.landmark ? {role: el.a11y.landmark} : {});
      for (const c of el.children ?? []) n.append(...build(doc, c, ctx));
      if (el.type === 'form') { const s = doc.createElement('p'); s.className = 'form-status'; n.append(s); }
      return [n];
    }
  }
}

const EXTRA = `.site-root{container:site/inline-size;min-height:100%}
.preview-media{display:grid;place-items:center;min-height:120px;padding:12px;background:repeating-linear-gradient(45deg,#e6e2d6,#e6e2d6 10px,#efebe0 10px,#efebe0 20px);color:#4a4a44;font:13px system-ui;border-radius:8px;text-align:center}
[data-hidden-in-site]{opacity:.35;outline:1px dashed #888}
[data-unbound]{outline:1px dashed #b45309}
[data-site-id]{cursor:pointer}
[data-site-selected]{outline:2px solid #2f6feb!important;outline-offset:-2px}
[data-site-drop]{box-shadow:inset 0 0 0 3px #2f6feb}`;

/**
 * Renders a page into host (a shadow root is created once). options: {selected, editable, onSelect(id), onDrop(id, what)}
 * Returns the root element of the page.
 */
export function renderPreview(host, project, pageId, {selected = null, editable = false, onSelect, onDrop} = {}) {
  const doc = host.ownerDocument;
  const shadow = host.shadowRoot ?? host.attachShadow({mode: 'open'});
  const sheet = new (doc.defaultView?.CSSStyleSheet ?? globalThis.CSSStyleSheet)();
  sheet.replaceSync(previewCss(generateCss(project)) + '\n' + EXTRA);
  shadow.adoptedStyleSheets = [sheet];
  const page = project.pages.find(p => p.id === pageId) ?? project.pages[0];
  const wrap = doc.createElement('div'); wrap.className = 'site-root';
  const main = doc.createElement('main'); wrap.append(main);
  main.append(...build(doc, page.root, {project, data: new Map(project.dataSources.map(d => [d.id, d.data])), row: null}));
  shadow.replaceChildren(wrap);
  if (selected) shadow.querySelector('[data-site-id="' + CSS.escape(selected) + '"]')?.setAttribute('data-site-selected', '');
  if (editable) {
    wrap.addEventListener('click', event => { const t = event.target.closest('[data-site-id]'); event.preventDefault(); if (t) onSelect?.(t.dataset.siteId); });
    wrap.addEventListener('dragover', event => { const t = event.target.closest('[data-site-id]'); event.preventDefault(); for (const n of shadow.querySelectorAll('[data-site-drop]')) n.removeAttribute('data-site-drop'); t?.setAttribute('data-site-drop', ''); });
    wrap.addEventListener('dragleave', () => { for (const n of shadow.querySelectorAll('[data-site-drop]')) n.removeAttribute('data-site-drop'); });
    wrap.addEventListener('drop', event => { event.preventDefault(); const t = event.target.closest('[data-site-id]'); for (const n of shadow.querySelectorAll('[data-site-drop]')) n.removeAttribute('data-site-drop'); onDrop?.(t?.dataset.siteId ?? null, event.dataTransfer?.getData('text/plain') ?? ''); });
  }
  return wrap;
}
