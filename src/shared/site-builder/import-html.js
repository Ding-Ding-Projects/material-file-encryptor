// Imports existing HTML into a website page. A small tolerant tokenizer reads tags, attributes and text (no scripts
// are run or kept); known tags become builder elements, everything else becomes a container or text. The result lists
// what could not be carried over.
import {normalizeElement, newId, safeUrl, embedUrl} from './model.js';

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const DROP = new Set(['script', 'style', 'noscript', 'template', 'svg', 'canvas', 'object', 'head', 'title', 'meta', 'link', 'base']);
const decode = s => String(s).replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp|#39);/gi, (_, e) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '}[e.toLowerCase()]);

/** HTML text -> a tree of {tag, attrs, children, text}. */
export function parseHtml(html) {
  const root = {tag: '#root', attrs: {}, children: []}, stack = [root];
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/\s*([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>|([^<]+)|</gi;
  let m, skip = null;
  while ((m = re.exec(String(html)))) {
    if (skip) { if (m[1] && m[1].toLowerCase() === skip) skip = null; continue; }
    if (m[1]) { const tag = m[1].toLowerCase(); const i = stack.map(n => n.tag).lastIndexOf(tag); if (i > 0) stack.length = i; continue; }
    if (m[2]) {
      const tag = m[2].toLowerCase(), attrs = {};
      for (const a of (m[3] ?? '').matchAll(/([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4] ?? '');
      if (DROP.has(tag)) { if (!VOID.has(tag) && !m[4]) skip = tag; root.dropped = (root.dropped ?? new Set()).add(tag); continue; }
      const node = {tag, attrs, children: []};
      stack.at(-1).children.push(node);
      if (!VOID.has(tag) && !m[4]) stack.push(node);
      continue;
    }
    if (m[5]) { const text = decode(m[5]).replace(/\s+/g, ' '); if (text.trim()) stack.at(-1).children.push({tag: '#text', text}); }
  }
  return root;
}

const textOf = n => n.tag === '#text' ? n.text : n.tag === 'br' ? '\n' : (n.children ?? []).map(textOf).join('').replace(/[ \t]*\n[ \t]*/g, '\n').replace(/[ \t]+/g, ' ');
const INLINE = new Set(['#text', 'span', 'strong', 'b', 'em', 'i', 'u', 'small', 'mark', 'code', 'abbr', 'time', 'br', 'sup', 'sub', 's']);
const CONTAINER = {section: 'section', article: 'section', main: 'container', div: 'container', aside: 'container', header: 'header', footer: 'footer', nav: 'nav', figure: 'container', blockquote: 'container', address: 'container'};

/** Converts a parsed tree into builder elements. dropped collects notes on what was not carried over. */
function convert(node, dropped) {
  const out = [];
  const add = (type, props, extra = {}) => { try { out.push(normalizeElement({id: newId(type.slice(0, 3)), type, props, ...extra})); } catch (error) { dropped.add(node.tag + ': ' + error.message); } };
  for (const n of node.children ?? []) {
    const label = n.attrs?.['aria-label'] ? {a11y: {label: n.attrs['aria-label']}} : {};
    const attrs = n.attrs?.id && /^[\w-]{1,60}$/.test(n.attrs.id) ? {attrs: {id: n.attrs.id}} : {};
    if (n.tag === '#text') { if (n.text.trim()) add('text', {text: n.text.trim()}); continue; }
    if (/^h[1-6]$/.test(n.tag)) { add('heading', {text: textOf(n).trim(), level: Number(n.tag[1])}, {...label, ...attrs}); continue; }
    if (n.tag === 'p' || n.tag === 'label' && !n.children.some(c => ['input', 'textarea', 'select'].includes(c.tag))) { add('text', {text: textOf(n).trim()}, attrs); continue; }
    if (n.tag === 'a') { let h = n.attrs.href ?? '#'; try { h = safeUrl(h); } catch { dropped.add('a link to ' + h.slice(0, 40)); h = '#'; } add('link', {text: textOf(n).trim() || h, href: h, newTab: n.attrs.target === '_blank'}, {...label, ...attrs}); continue; }
    if (n.tag === 'button') { add('button', {text: textOf(n).trim()}, {...label, ...attrs}); continue; }
    if (n.tag === 'img') { let src = n.attrs.src ?? ''; try { src = safeUrl(src, {media: true}); } catch { dropped.add('an image from ' + src.slice(0, 40)); src = ''; } add('image', {src, alt: n.attrs.alt ?? ''}, attrs); continue; }
    if (n.tag === 'video') { add('video', {src: n.attrs.src ?? n.children.find(c => c.tag === 'source')?.attrs.src ?? '', controls: 'controls' in n.attrs, loop: 'loop' in n.attrs, muted: 'muted' in n.attrs}, attrs); continue; }
    if (n.tag === 'iframe') { try { add('embed', {src: embedUrl(n.attrs.src), title: n.attrs.title ?? 'Embedded content'}); } catch { dropped.add('an embed from ' + String(n.attrs.src ?? '').slice(0, 60)); } continue; }
    if (n.tag === 'ul' || n.tag === 'ol') { add('list', {items: n.children.filter(c => c.tag === 'li').map(c => textOf(c).trim()), ordered: n.tag === 'ol'}, attrs); continue; }
    if (n.tag === 'hr') { add('divider', {}); continue; }
    if (n.tag === 'input' || n.tag === 'textarea' || n.tag === 'select') { const type = n.tag === 'input' && n.attrs.type === 'checkbox' ? 'checkbox' : n.tag; add(type, {label: n.attrs['aria-label'] ?? n.attrs.placeholder ?? n.attrs.name ?? 'Field', name: (n.attrs.name ?? 'field').replace(/[^\w-]/g, '_').slice(0, 60) || 'field', ...(type === 'input' ? {type: n.attrs.type ?? 'text', placeholder: n.attrs.placeholder ?? ''} : {}), ...(type === 'select' ? {options: n.children.filter(c => c.tag === 'option').map(c => textOf(c).trim())} : {}), required: 'required' in n.attrs}); continue; }
    if (n.tag === 'label') { const field = n.children.find(c => ['input', 'textarea', 'select'].includes(c.tag)); const lbl = textOf({children: n.children.filter(c => c !== field)}).trim(); out.push(...convert({children: [{...field, attrs: {...field.attrs, 'aria-label': lbl || field.attrs['aria-label']}}]}, dropped)); continue; }
    if (n.tag === 'form') { let action = n.attrs.action ?? ''; try { action = action ? safeUrl(action) : ''; } catch { dropped.add('a form address ' + action.slice(0, 40)); action = ''; } out.push(normalizeElement({id: newId('for'), type: 'form', props: {action, method: (n.attrs.method ?? 'post').toLowerCase() === 'get' ? 'get' : 'post'}, children: convert(n, dropped)})); continue; }
    if (n.tag === 'li') { add('text', {text: textOf(n).trim()}); continue; }
    if (n.children.every(c => INLINE.has(c.tag)) && !CONTAINER[n.tag]) { const t = textOf(n).trim(); if (t) add('text', {text: t}, attrs); continue; }
    const type = CONTAINER[n.tag] ?? 'container';
    if (!CONTAINER[n.tag] && !['body', 'html', 'span', 'table', 'tbody', 'tr', 'td', 'th', 'thead', 'center', 'font'].includes(n.tag)) dropped.add('<' + n.tag + '> became a container');
    if (['table', 'tbody', 'thead', 'tr', 'td', 'th'].includes(n.tag)) dropped.add('tables became stacked containers');
    const kids = convert(n, dropped);
    if (['body', 'html'].includes(n.tag)) { out.push(...kids); continue; }
    out.push(normalizeElement({id: newId(type.slice(0, 3)), type, name: n.attrs.id || undefined, children: kids, ...label, ...attrs}));
  }
  return out;
}

/** HTML -> {root, title, dropped: [notes]}. */
export function importHtml(html, {title} = {}) {
  if (String(html).length > 5 * 1024 * 1024) throw new Error('That HTML file is larger than 5 MB.');
  const tree = parseHtml(html);
  const dropped = new Set([...(tree.dropped ?? [])].map(t => '<' + t + '> elements (not carried over)'));
  const docTitle = (String(html).match(/<title[^>]*>([^<]*)<\/title>/i) ?? [])[1];
  const children = convert(tree, dropped);
  if (!children.length) throw new Error('No content was found in that HTML.');
  return {root: normalizeElement({id: newId('pag'), type: 'container', name: 'Page', children}), title: title ?? (docTitle ? decode(docTitle).trim() : ''), dropped: [...dropped]};
}
