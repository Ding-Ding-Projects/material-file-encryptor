// The website project model, shared by the desktop builder, the browser builder and the generator. A project is plain
// JSON: pages hold one element tree each; every element has content props, styles per state and breakpoint, data
// binding, actions, accessibility and custom attributes. Everything is validated so a project file from anywhere can
// only produce the elements and CSS this module knows.
export const PROJECT_VERSION = 1;
export const BREAKPOINTS = Object.freeze(['base', 'tablet', 'phone']);
export const STATES = Object.freeze(['hover', 'focus', 'active']);
export const BREAKPOINT_WIDTH = Object.freeze({tablet: 900, phone: 600});

/** Element types: tag, whether it holds children, its content props, and a starting value for each. */
export const ELEMENTS = Object.freeze({
  section: {tag: 'section', label: 'Section', children: true, props: {}},
  container: {tag: 'div', label: 'Container', children: true, props: {}},
  columns: {tag: 'div', label: 'Columns', children: true, props: {count: 3}},
  nav: {tag: 'nav', label: 'Nav bar', children: true, props: {}},
  header: {tag: 'header', label: 'Header', children: true, props: {}},
  footer: {tag: 'footer', label: 'Footer', children: true, props: {}},
  heading: {tag: 'h2', label: 'Heading', children: false, props: {text: 'Heading', level: 2}},
  text: {tag: 'p', label: 'Text', children: false, props: {text: 'Write something here.'}},
  link: {tag: 'a', label: 'Link', children: false, props: {text: 'Link', href: '#', newTab: false}},
  button: {tag: 'button', label: 'Button', children: false, props: {text: 'Button'}},
  image: {tag: 'img', label: 'Image', children: false, props: {src: '', alt: ''}},
  video: {tag: 'video', label: 'Video', children: false, props: {src: '', controls: true, loop: false, muted: false, poster: ''}},
  list: {tag: 'ul', label: 'List', children: false, props: {items: ['First item', 'Second item'], ordered: false}},
  divider: {tag: 'hr', label: 'Divider', children: false, props: {}},
  spacer: {tag: 'div', label: 'Spacer', children: false, props: {height: 32}},
  form: {tag: 'form', label: 'Form', children: true, props: {action: '', method: 'post', successText: 'Thank you, sent.'}},
  input: {tag: 'input', label: 'Input', children: false, props: {label: 'Name', name: 'name', type: 'text', placeholder: '', required: false}},
  textarea: {tag: 'textarea', label: 'Text area', children: false, props: {label: 'Message', name: 'message', placeholder: '', rows: 4, required: false}},
  select: {tag: 'select', label: 'Choice', children: false, props: {label: 'Choose', name: 'choice', options: ['One', 'Two'], required: false}},
  checkbox: {tag: 'input', label: 'Checkbox', children: false, props: {label: 'I agree', name: 'agree', required: false}},
  embed: {tag: 'iframe', label: 'Map or video embed', children: false, props: {src: '', title: 'Embedded content', height: 360}},
  icon: {tag: 'span', label: 'Icon', children: false, props: {name: 'star'}},
  repeater: {tag: 'div', label: 'Repeater', children: true, props: {}}
});

/** CSS properties the inspector edits, with a check for each value. */
const NUM = /^-?\d+(\.\d+)?(px|rem|em|%|vh|vw|fr)?$/;
const ONE_LEN = t => /^(auto|0|none)$/.test(t) || NUM.test(t) || /^var\(--[\w-]+\)$/.test(t) || /^(min|max|clamp|calc)\([\w\s.,%+\-*/()]+\)$/.test(t);
const LEN = v => { const parts = String(v).trim().split(/\s+(?![^(]*\))/); return parts.length >= 1 && parts.length <= 4 && parts.every(ONE_LEN); };
const COLOR = v => /^#[0-9a-fA-F]{3,8}$/.test(v) || /^(rgb|rgba|hsl|hsla|oklch|color-mix)\([\w\s.,%#/-]+\)$/.test(v) || /^(transparent|currentColor|inherit|white|black)$/.test(v) || /^var\(--[\w-]+\)$/.test(v);
const ONE = list => v => list.includes(v);
export const STYLE_PROPS = Object.freeze({
  display: ONE(['block', 'flex', 'grid', 'inline-block', 'inline', 'none']), flexDirection: ONE(['row', 'column', 'row-reverse', 'column-reverse']), flexWrap: ONE(['wrap', 'nowrap']),
  justifyContent: ONE(['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly', 'start', 'end', 'stretch']), alignItems: ONE(['flex-start', 'center', 'flex-end', 'stretch', 'baseline', 'start', 'end']),
  gap: LEN, gridTemplateColumns: v => /^(repeat\(\d+,\s*minmax\([\w.%]+,\s*[\w.]+\)\)|[\w\s.%()-,]+)$/.test(v) && !/url|expression/i.test(v), flex: v => /^[\d\s.a-z%]+$/.test(v),
  width: LEN, maxWidth: LEN, minHeight: LEN, height: LEN, margin: LEN, padding: LEN,
  color: COLOR, background: v => COLOR(v) || /^(linear|radial)-gradient\([\w\s.,%#()-]+\)$/.test(v), borderRadius: LEN, border: v => /^(none|\d+(px)?\s+(solid|dashed|dotted)\s+(#[0-9a-fA-F]{3,8}|[a-z]+|var\(--[\w-]+\)))$/.test(v),
  boxShadow: v => /^(none|[\d\s.pxrem-]+(#[0-9a-fA-F]{3,8}|rgba?\([\d\s.,%]+\)))$/.test(v),
  fontFamily: v => /^[\w\s,"'-]+$/.test(v), fontSize: LEN, fontWeight: ONE(['300', '400', '500', '600', '700', '800']), lineHeight: v => /^\d+(\.\d+)?(px|rem|em)?$/.test(v), letterSpacing: LEN,
  textAlign: ONE(['left', 'center', 'right', 'justify', 'start', 'end']), textTransform: ONE(['none', 'uppercase', 'lowercase', 'capitalize']), textDecoration: ONE(['none', 'underline']),
  opacity: v => /^(0|1|0?\.\d+)$/.test(v), transform: v => /^((translate[XY]?|scale|rotate)\([-\d.\s,a-z%]+\)\s*)+$/.test(v), transition: v => /^[\w\s.,-]+$/.test(v) && !/url|expression/i.test(v),
  objectFit: ONE(['cover', 'contain', 'fill', 'none']), aspectRatio: v => /^\d+(\s*\/\s*\d+)?$/.test(v), position: ONE(['static', 'relative', 'sticky']), top: LEN, zIndex: v => /^-?\d{1,4}$/.test(v), overflow: ONE(['visible', 'hidden', 'auto'])
});
export const ACTIONS = Object.freeze(['navigate', 'open', 'scrollTo', 'toggle', 'submit', 'copy']);
const ATTR = /^(data-[a-z0-9-]{1,40}|title|id|lang|dir|tabindex)$/;
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);

let counter = 0;
export function newId(prefix = 'el') { counter = (counter + 1) % 1e6; return prefix + '-' + Date.now().toString(36) + '-' + counter.toString(36) + Math.random().toString(36).slice(2, 6); }

export function createElement(type, overrides = {}) {
  const def = ELEMENTS[type];
  if (!def) throw new Error('Unknown element type: ' + type + '.');
  return normalizeElement({id: newId(type.slice(0, 3)), type, props: {...structuredClone(def.props), ...(overrides.props ?? {})}, style: overrides.style ?? {}, children: def.children ? [] : undefined, ...overrides});
}

/** A safe URL for links and media: http(s), mailto, tel, a site path, an anchor or an asset in the project. */
export function safeUrl(v, {media = false} = {}) {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (/^(https?:\/\/|\/|#|\.\/|assets\/)/i.test(s) && !/^\/\//.test(s)) return s;
  if (!media && /^(mailto:|tel:)/i.test(s)) return s;
  if (/^\{\{[\w.]+\}\}$/.test(s)) return s;
  throw new Error('“' + s.slice(0, 60) + '” is not a link this builder can use. Use http(s)://, a /page path, #section, mailto: or tel:.');
}

function cleanStyle(style, path) {
  const out = {};
  for (const layer of Object.keys(style ?? {})) {
    if (![...BREAKPOINTS, ...STATES].includes(layer)) throw new Error(path + ' has an unknown style layer: ' + layer + '.');
    const decl = style[layer];
    if (!plain(decl)) continue;
    const clean = {};
    for (const [k, v] of Object.entries(decl)) {
      const check = STYLE_PROPS[k];
      if (!check) throw new Error(path + ' uses a style this builder does not edit: ' + k + '.');
      const value = String(v).trim();
      if (value === '') continue;
      if (!check(value) || /[;{}<>]|url\(|expression|javascript:/i.test(value)) throw new Error(path + ': “' + value.slice(0, 40) + '” is not a valid ' + k + '.');
      clean[k] = value;
    }
    if (Object.keys(clean).length) out[layer] = clean;
  }
  return out;
}

export function normalizeElement(el, path = 'element', depth = 0) {
  if (!plain(el)) throw new Error(path + ' is not an element.');
  if (depth > 40) throw new Error('Elements are nested more than 40 deep.');
  const def = ELEMENTS[el.type];
  if (!def) throw new Error(path + ' has an unknown type: ' + el.type + '.');
  const id = String(el.id ?? '');
  if (!ID.test(id)) throw new Error(path + ' has an invalid id.');
  const props = {...structuredClone(def.props)};
  for (const [k, v] of Object.entries(el.props ?? {})) {
    if (!(k in def.props)) continue;
    const base = def.props[k];
    if (Array.isArray(base)) props[k] = (Array.isArray(v) ? v : []).slice(0, 200).map(x => String(x).slice(0, 2000));
    else if (typeof base === 'number') { const n = Number(v); if (!Number.isFinite(n)) throw new Error(path + '.' + k + ' must be a number.'); props[k] = n; }
    else if (typeof base === 'boolean') props[k] = v === true;
    else props[k] = String(v ?? '').slice(0, 20000);
  }
  if ('href' in props) props.href = safeUrl(props.href);
  if ('src' in props) props.src = el.type === 'embed' ? embedUrl(props.src) : safeUrl(props.src, {media: true});
  if ('poster' in props && props.poster) props.poster = safeUrl(props.poster, {media: true});
  if ('action' in props && props.action) props.action = safeUrl(props.action);
  if (el.type === 'heading' && ![1, 2, 3, 4, 5, 6].includes(props.level)) props.level = 2;
  if (el.type === 'input' && !['text', 'email', 'tel', 'number', 'date', 'url', 'password', 'search'].includes(props.type)) props.type = 'text';
  if ('name' in props && el.type !== 'icon' && props.name && !/^[\w-]{1,60}$/.test(props.name)) throw new Error(path + ': a field name may use letters, digits, - and _ only.');
  const attrs = {};
  for (const [k, v] of Object.entries(el.attrs ?? {})) { if (!ATTR.test(k)) throw new Error(path + ': the attribute “' + k + '” cannot be set (only data-*, title, id, lang, dir and tabindex).'); attrs[k] = String(v).slice(0, 500); }
  const a11y = plain(el.a11y) ? {label: String(el.a11y.label ?? '').slice(0, 300), hidden: el.a11y.hidden === true, landmark: ['', 'main', 'banner', 'contentinfo', 'navigation', 'complementary', 'region'].includes(el.a11y.landmark) ? el.a11y.landmark ?? '' : ''} : {label: '', hidden: false, landmark: ''};
  const bind = plain(el.bind) && el.bind.source ? {source: String(el.bind.source).slice(0, 64), path: String(el.bind.path ?? '').replace(/[^\w.[\]-]/g, '').slice(0, 200), limit: Math.max(0, Math.min(1000, Number(el.bind.limit) || 0))} : null;
  const actions = (Array.isArray(el.actions) ? el.actions : []).slice(0, 10).map(a => {
    if (!ACTIONS.includes(a?.kind)) throw new Error(path + ' has an unknown action: ' + a?.kind + '.');
    const target = a.kind === 'navigate' || a.kind === 'open' ? safeUrl(a.target) : String(a.target ?? '').replace(/[^\w#.-]/g, '').slice(0, 100);
    return {event: ['click', 'submit', 'load'].includes(a.event) ? a.event : 'click', kind: a.kind, target};
  });
  const out = {id, type: el.type, name: String(el.name ?? def.label).slice(0, 80), props, style: cleanStyle(el.style, path), attrs, a11y, bind, actions, hidden: el.hidden === true, locked: el.locked === true};
  if (def.children) out.children = (Array.isArray(el.children) ? el.children : []).map((c, i) => normalizeElement(c, path + '.' + (c?.name ?? i), depth + 1));
  return out;
}

/** Embeds come only from hosts that are made to be embedded. */
export const EMBED_HOSTS = Object.freeze(['www.youtube-nocookie.com', 'www.youtube.com', 'player.vimeo.com', 'www.google.com', 'maps.google.com', 'www.openstreetmap.org', 'open.spotify.com']);
export function embedUrl(v) {
  const s = String(v ?? '').trim();
  if (!s) return '';
  let u; try { u = new URL(s); } catch { throw new Error('The embed address is not a full https:// link.'); }
  if (u.protocol !== 'https:' || !EMBED_HOSTS.includes(u.hostname)) throw new Error('Embeds are allowed from ' + EMBED_HOSTS.join(', ') + ' only.');
  return u.toString();
}

const TOKEN_KEY = /^[a-z][a-z0-9-]{0,40}$/;
export function normalizeProject(input) {
  if (!plain(input)) throw new Error('That is not a website project.');
  if (input.version !== PROJECT_VERSION) throw new Error('This website project was made by a newer version of the app.');
  const tokens = {colors: {}, fonts: {}, space: {}};
  for (const group of Object.keys(tokens)) for (const [k, v] of Object.entries(input.tokens?.[group] ?? {})) {
    if (!TOKEN_KEY.test(k)) throw new Error('Design token names use lower-case letters, digits and -.');
    const value = String(v).trim();
    const ok = group === 'colors' ? COLOR(value) && !value.startsWith('var(') : group === 'fonts' ? /^[\w\s,"'-]+$/.test(value) : LEN(value);
    if (!ok) throw new Error('The ' + group.slice(0, -1) + ' token ' + k + ' has an invalid value.');
    tokens[group][k] = value;
  }
  const pages = (Array.isArray(input.pages) ? input.pages : []).map((p, i) => {
    if (!plain(p)) throw new Error('Page ' + (i + 1) + ' is not a page.');
    const route = String(p.route ?? '/').trim();
    if (!/^\/([a-z0-9-]+(\/[a-z0-9-]+)*)?$/.test(route)) throw new Error('The page route “' + route + '” must look like / or /about or /menu/drinks.');
    const root = normalizeElement(p.root ?? {id: 'root-' + i, type: 'container'}, 'page ' + (p.name ?? i));
    if (!ELEMENTS[root.type].children) throw new Error('A page must start with a container.');
    return {id: ID.test(p.id ?? '') ? p.id : 'page-' + i, name: String(p.name ?? 'Page').slice(0, 80) || 'Page', route, title: String(p.title ?? p.name ?? '').slice(0, 120), description: String(p.description ?? '').slice(0, 300), root};
  });
  if (!pages.length) throw new Error('A website needs at least one page.');
  const routes = new Set();
  for (const p of pages) { if (routes.has(p.route)) throw new Error('Two pages use the route ' + p.route + '.'); routes.add(p.route); }
  if (!routes.has('/')) throw new Error('One page must use the route / (the home page).');
  const ids = new Set();
  const walk = el => { if (ids.has(el.id)) throw new Error('Two elements share the id ' + el.id + '.'); ids.add(el.id); for (const c of el.children ?? []) walk(c); };
  pages.forEach(p => walk(p.root));
  const dataSources = (Array.isArray(input.dataSources) ? input.dataSources : []).slice(0, 50).map(d => {
    if (!plain(d) || !/^[a-z][a-z0-9-]{0,40}$/.test(d.id ?? '')) throw new Error('A data source needs an id of lower-case letters, digits and -.');
    const json = JSON.stringify(d.data ?? null);
    if (json.length > 2 * 1024 * 1024) throw new Error('The data source ' + d.id + ' is larger than 2 MB.');
    return {id: d.id, name: String(d.name ?? d.id).slice(0, 80), data: JSON.parse(json)};
  });
  for (const id of ids) void id;
  const sources = new Set(dataSources.map(d => d.id));
  const checkBind = el => { if (el.bind && !sources.has(el.bind.source)) throw new Error('The element ' + el.name + ' is bound to a data source that does not exist: ' + el.bind.source + '.'); for (const c of el.children ?? []) checkBind(c); };
  pages.forEach(p => checkBind(p.root));
  return {version: PROJECT_VERSION, name: String(input.name ?? 'Website').slice(0, 80) || 'Website', lang: /^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(input.lang ?? '') ? input.lang : 'en', tokens, pages, dataSources, deploy: plain(input.deploy) ? {port: Number.isInteger(input.deploy.port) && input.deploy.port > 1023 && input.deploy.port < 65536 ? input.deploy.port : 8088} : {port: 8088}};
}

// ---- tree operations (pure: each returns a new project) ----
export function findElement(root, id, parent = null) {
  if (root.id === id) return {el: root, parent, index: parent ? parent.children.indexOf(root) : -1};
  for (const c of root.children ?? []) { const f = findElement(c, id, root); if (f) return f; }
  return null;
}
const pageOf = (project, pageId) => { const p = project.pages.find(x => x.id === pageId); if (!p) throw new Error('That page no longer exists.'); return p; };

export function addElement(project, pageId, parentId, index, element) {
  const next = structuredClone(project), page = pageOf(next, pageId);
  const f = findElement(page.root, parentId);
  if (!f || !ELEMENTS[f.el.type].children) throw new Error('That element cannot hold other elements.');
  const el = normalizeElement(element);
  f.el.children.splice(Math.max(0, Math.min(index ?? f.el.children.length, f.el.children.length)), 0, el);
  return {project: next, id: el.id};
}

export function moveElement(project, pageId, id, parentId, index) {
  const next = structuredClone(project), page = pageOf(next, pageId);
  if (id === page.root.id) throw new Error('The page itself cannot be moved.');
  const from = findElement(page.root, id), to = findElement(page.root, parentId);
  if (!from || !to) throw new Error('That element no longer exists.');
  if (!ELEMENTS[to.el.type].children) throw new Error('That element cannot hold other elements.');
  if (findElement(from.el, parentId)) throw new Error('An element cannot be moved inside itself.');
  if (from.el.locked) throw new Error(from.el.name + ' is locked.');
  from.parent.children.splice(from.index, 1);
  let at = index ?? to.el.children.length;
  if (from.parent === to.el && from.index < at) at--;
  to.el.children.splice(Math.max(0, Math.min(at, to.el.children.length)), 0, from.el);
  return {project: next};
}

export function removeElement(project, pageId, id) {
  const next = structuredClone(project), page = pageOf(next, pageId);
  if (id === page.root.id) throw new Error('The page itself cannot be removed here; delete the page instead.');
  const f = findElement(page.root, id);
  if (!f) throw new Error('That element no longer exists.');
  if (f.el.locked) throw new Error(f.el.name + ' is locked.');
  f.parent.children.splice(f.index, 1);
  return {project: next};
}

export function duplicateElement(project, pageId, id) {
  const next = structuredClone(project), page = pageOf(next, pageId);
  const f = findElement(page.root, id);
  if (!f || !f.parent) throw new Error('That element cannot be duplicated.');
  const copy = structuredClone(f.el);
  const reid = el => { el.id = newId(el.type.slice(0, 3)); (el.children ?? []).forEach(reid); };
  reid(copy);
  f.parent.children.splice(f.index + 1, 0, copy);
  return {project: next, id: copy.id};
}

/** Changes one element. patch: {name, props, style: {layer: {prop: value|''}}, attrs, a11y, bind, actions, hidden, locked}. */
export function updateElement(project, pageId, id, patch) {
  const next = structuredClone(project), page = pageOf(next, pageId);
  const f = findElement(page.root, id);
  if (!f) throw new Error('That element no longer exists.');
  const el = f.el;
  if (patch.props) Object.assign(el.props, patch.props);
  if (patch.style) for (const [layer, decl] of Object.entries(patch.style)) { el.style[layer] = {...(el.style[layer] ?? {}), ...decl}; for (const [k, v] of Object.entries(el.style[layer])) if (v === '' || v == null) delete el.style[layer][k]; }
  for (const k of ['name', 'attrs', 'a11y', 'bind', 'actions', 'hidden', 'locked']) if (k in patch) el[k] = patch[k];
  const clean = normalizeElement(el, el.name);
  if (f.parent) f.parent.children[f.index] = clean; else page.root = clean;
  return {project: next};
}

/** A new project with a home page. */
export function blankProject(name = 'My website') {
  return normalizeProject({version: PROJECT_VERSION, name, tokens: {colors: {primary: '#2d5a3d', surface: '#fbf8f1', text: '#1f2420'}, fonts: {body: 'system-ui, sans-serif', heading: 'Georgia, serif'}, space: {page: '24px'}},
    pages: [{id: 'home', name: 'Home', route: '/', title: name, root: {id: 'home-root', type: 'container', name: 'Page', style: {base: {maxWidth: '1100px', margin: '0 auto', padding: '24px'}}, children: [
      {id: 'home-hero', type: 'section', name: 'Hero', style: {base: {padding: '48px 24px', display: 'flex', flexDirection: 'column', gap: '12px'}}, children: [
        {id: 'home-title', type: 'heading', name: 'Title', props: {text: name, level: 1}},
        {id: 'home-lede', type: 'text', name: 'Intro', props: {text: 'Say what this website is for in one sentence.'}}]}]}}], dataSources: []});
}
