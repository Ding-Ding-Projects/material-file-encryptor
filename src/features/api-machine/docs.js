// Documentation generated from a collection: one Markdown file or one self-contained HTML page with every request,
// its parameters, headers, body and saved examples. Variables stay as {{names}}; secret values are never included.
import {flatten, rawUrl} from './model.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const describe = d => typeof d === 'string' ? d : d?.content ?? '';
const authText = a => !a || a.type === 'noauth' ? 'None' : a.type === 'inherit' ? 'Inherited' : {bearer: 'Bearer token', basic: 'Basic', apikey: 'API key', oauth2: 'OAuth 2.0', oauth1: 'OAuth 1.0', awsv4: 'AWS Signature', digest: 'Digest', jwt: 'JWT bearer'}[a.type] ?? a.type;
const bodyText = b => !b || b.mode === 'none' ? '' : b.mode === 'raw' ? b.raw ?? '' : b.mode === 'graphql' ? (b.graphql?.query ?? '') + (b.graphql?.variables ? '\n\nVariables: ' + b.graphql.variables : '') : (b[b.mode] ?? []).filter(p => !p.disabled).map(p => p.key + ': ' + (p.type === 'file' ? '(file)' : p.value ?? '')).join('\n');

export function collectionMarkdown(collection) {
  const out = ['# ' + collection.info.name, ''];
  if (describe(collection.info.description)) out.push(describe(collection.info.description), '');
  const vars = (collection.variable ?? []).map(v => '| `' + v.key + '` | ' + (v.type === 'secret' ? '(secret)' : '`' + (v.value ?? '') + '`') + ' |');
  if (vars.length) out.push('## Variables', '', '| Name | Value |', '| --- | --- |', ...vars, '');
  out.push('Authorization for the collection: ' + authText(collection.auth), '');
  let folder = null;
  for (const e of flatten(collection)) {
    const f = e.folders.join(' / ');
    if (f !== folder) { folder = f; if (f) out.push('## ' + f, ''); }
    const r = e.item.request;
    out.push((f ? '### ' : '## ') + e.name, '', '`' + r.method + ' ' + rawUrl(r.url) + '`', '');
    if (describe(r.description)) out.push(describe(r.description), '');
    const q = (typeof r.url === 'object' ? r.url.query ?? [] : []).filter(p => !p.disabled);
    if (q.length) out.push('Query parameters:', '', ...q.map(p => '- `' + p.key + '` = `' + (p.value ?? '') + '`' + (p.description ? ' — ' + describe(p.description) : '')), '');
    const h = (r.header ?? []).filter(x => !x.disabled);
    if (h.length) out.push('Headers:', '', ...h.map(x => '- `' + x.key + ': ' + x.value + '`'), '');
    out.push('Authorization: ' + authText(r.auth?.type && r.auth.type !== 'inherit' ? r.auth : e.inheritedAuth), '');
    const b = bodyText(r.body);
    if (b) out.push('Body (' + r.body.mode + '):', '', '```', b, '```', '');
    for (const x of e.item.response ?? []) out.push('Example: ' + (x.name ?? 'Response') + ' (' + (x.code ?? '') + ')', '', '```', String(x.body ?? ''), '```', '');
  }
  return out.join('\n');
}

export function collectionHtml(collection) {
  const items = flatten(collection);
  const toc = items.map((e, i) => '<li><a href="#r' + i + '"><code>' + esc(e.item.request.method) + '</code> ' + esc([...e.folders, e.name].join(' / ')) + '</a></li>').join('');
  const body = items.map((e, i) => {
    const r = e.item.request, b = bodyText(r.body);
    const q = (typeof r.url === 'object' ? r.url.query ?? [] : []).filter(p => !p.disabled);
    return '<section id="r' + i + '"><h2><code>' + esc(r.method) + '</code> ' + esc(e.name) + '</h2><p class="url"><code>' + esc(rawUrl(r.url)) + '</code></p>' +
      (describe(r.description) ? '<p>' + esc(describe(r.description)) + '</p>' : '') +
      (q.length ? '<h3>Query parameters</h3><table><tr><th>Name</th><th>Value</th></tr>' + q.map(p => '<tr><td><code>' + esc(p.key) + '</code></td><td><code>' + esc(p.value ?? '') + '</code></td></tr>').join('') + '</table>' : '') +
      ((r.header ?? []).filter(x => !x.disabled).length ? '<h3>Headers</h3><table><tr><th>Name</th><th>Value</th></tr>' + r.header.filter(x => !x.disabled).map(x => '<tr><td><code>' + esc(x.key) + '</code></td><td><code>' + esc(x.value) + '</code></td></tr>').join('') + '</table>' : '') +
      '<p>Authorization: ' + esc(authText(r.auth?.type && r.auth.type !== 'inherit' ? r.auth : e.inheritedAuth)) + '</p>' +
      (b ? '<h3>Body (' + esc(r.body.mode) + ')</h3><pre>' + esc(b) + '</pre>' : '') +
      (e.item.response ?? []).map(x => '<h3>Example: ' + esc(x.name ?? 'Response') + ' <small>' + esc(x.code ?? '') + '</small></h3><pre>' + esc(x.body ?? '') + '</pre>').join('') + '</section>';
  }).join('');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(collection.info.name) + '</title><style>' +
    ':root{color-scheme:light dark;--fg:#1b1c18;--bg:#fbf9f3;--muted:#5d5f57;--card:#efeee6;--accent:#3c6a3e}@media (prefers-color-scheme:dark){:root{--fg:#e4e3da;--bg:#131411;--muted:#b4b4aa;--card:#1f201c;--accent:#9fd39c}}' +
    'body{margin:0;font:16px/1.55 system-ui,sans-serif;color:var(--fg);background:var(--bg)}main{max-width:960px;margin:0 auto;padding:32px 20px}h1{font-size:2rem}section{background:var(--card);border-radius:20px;padding:4px 20px 16px;margin:16px 0}' +
    'code,pre{font:13px/1.5 ui-monospace,Consolas,monospace}pre{background:var(--bg);padding:12px;border-radius:12px;overflow:auto;white-space:pre-wrap}h2 code{color:var(--accent)}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:4px 8px;border-bottom:1px solid color-mix(in srgb,var(--fg) 15%,transparent)}a{color:var(--accent)}.url{color:var(--muted);overflow-wrap:anywhere}' +
    '</style></head><body><main><h1>' + esc(collection.info.name) + '</h1>' + (describe(collection.info.description) ? '<p>' + esc(describe(collection.info.description)) + '</p>' : '') + '<nav aria-label="Requests"><ol>' + toc + '</ol></nav>' + body + '</main></body></html>';
}
