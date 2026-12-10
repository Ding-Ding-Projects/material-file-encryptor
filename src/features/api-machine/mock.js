// A local mock server that answers from the saved examples (Postman "responses") in a collection. It listens on
// 127.0.0.1 only. Paths match with :params and {{variables}} as wildcards; x-mock-response-name or -code picks one example.
import http from 'node:http';
import {flatten, rawUrl} from './model.js';

const pathOf = raw => { const s = String(raw).replace(/^\{\{[^}]+\}\}/, '').replace(/^[a-z]+:\/\/[^/]+/i, '').split('?')[0].split('#')[0]; return '/' + s.replace(/^\/+/, ''); };
const pattern = p => new RegExp('^' + p.split('/').map(seg => /^(:[\w-]+|\{\{[^}]+\}\}|\{[^}]+\})$/.test(seg) ? '[^/]+' : seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('/') + '/?$');

export function mockRoutes(collection) {
  const routes = [];
  for (const e of flatten(collection)) {
    const examples = Array.isArray(e.item.response) ? e.item.response : [];
    if (!examples.length) continue;
    const p = pathOf(rawUrl(e.item.request.url));
    routes.push({method: e.item.request.method, path: p, re: pattern(p), name: e.name, examples: examples.map(x => ({name: x.name ?? 'Example', code: x.code ?? 200, status: x.status ?? '', headers: (x.header ?? []).filter(h => h?.key && !/^(content-length|transfer-encoding|connection)$/i.test(h.key)), body: x.body ?? ''}))});
  }
  routes.sort((a, b) => b.path.split('/').filter(s => !s.startsWith(':') && !s.startsWith('{')).length - a.path.split('/').filter(s => !s.startsWith(':') && !s.startsWith('{')).length);
  return routes;
}

export function pickExample(routes, method, url, headers = {}) {
  const p = url.split('?')[0];
  const route = routes.find(r => r.method === method && r.re.test(p)) ?? routes.find(r => r.re.test(p) && r.method === 'GET' && method === 'HEAD');
  if (!route) return null;
  const byName = headers['x-mock-response-name'], byCode = headers['x-mock-response-code'];
  return route.examples.find(x => byName && x.name === byName) ?? route.examples.find(x => byCode && String(x.code) === String(byCode)) ?? route.examples.find(x => x.code >= 200 && x.code < 300) ?? route.examples[0];
}

/** Starts the mock. Returns {url, port, routes, close()}. Every hit is passed to onHit for the page's log. */
export async function startMock(collection, {port = 0, onHit = () => {}} = {}) {
  const routes = mockRoutes(collection);
  if (!routes.length) throw new Error('This collection has no saved examples to answer with. Save a response as an example first.');
  const server = http.createServer((req, res) => {
    const example = pickExample(routes, req.method, req.url, req.headers);
    onHit({method: req.method, url: req.url, matched: example?.name ?? null, code: example?.code ?? 404, at: new Date().toISOString()});
    if (!example) { res.writeHead(404, {'content-type': 'application/json'}); res.end(JSON.stringify({error: 'No saved example matches ' + req.method + ' ' + req.url})); return; }
    for (const h of example.headers) { try { res.setHeader(h.key, h.value); } catch { /* invalid saved header */ } }
    res.statusCode = example.code; res.end(example.body);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  const actual = server.address().port;
  return {url: 'http://127.0.0.1:' + actual, port: actual, routes: routes.map(r => ({method: r.method, path: r.path, examples: r.examples.map(x => x.name + ' (' + x.code + ')')})), close: () => new Promise(r => server.close(() => r()))};
}
