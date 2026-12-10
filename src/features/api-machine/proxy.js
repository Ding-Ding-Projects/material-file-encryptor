// The capture proxy: an opt-in HTTP proxy on 127.0.0.1 that forwards plain HTTP requests and records each one as a
// request in a new collection. HTTPS through CONNECT is tunnelled unchanged and recorded only by host, because reading
// it would need a certificate the person has not installed.
import http from 'node:http';
import net from 'node:net';
import {urlObject, SCHEMA_21} from './model.js';

const HOP = /^(proxy-connection|proxy-authorization|connection|keep-alive|transfer-encoding|te|trailer|upgrade)$/i;
const SECRET_HEADER = /^(authorization|cookie|x-api-key)$/i;

export async function startCaptureProxy({port = 0, onCapture = () => {}, maxBody = 1024 * 1024} = {}) {
  const captured = [];
  const record = entry => { captured.push(entry); if (captured.length > 1000) captured.shift(); onCapture(entry); };
  const server = http.createServer((req, res) => {
    let target;
    try { target = new URL(req.url); } catch { res.writeHead(400); res.end('This is a proxy: send absolute URLs.'); return; }
    if (target.protocol !== 'http:') { res.writeHead(400); res.end('Only http:// requests can be forwarded here.'); return; }
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size <= maxBody) chunks.push(c); });
    req.on('end', () => {
      const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !HOP.test(k)));
      const upstream = http.request(target, {method: req.method, headers}, up => {
        res.writeHead(up.statusCode, up.headers); up.pipe(res);
        record({at: new Date().toISOString(), method: req.method, url: target.toString(), status: up.statusCode, headers: Object.entries(headers).map(([key, value]) => ({key, value: SECRET_HEADER.test(key) ? '{{captured_' + key.toLowerCase().replace(/-/g, '_') + '}}' : String(value)})), body: size <= maxBody ? Buffer.concat(chunks).toString('utf8') : null, contentType: req.headers['content-type'] ?? ''});
      });
      upstream.on('error', error => { res.writeHead(502); res.end('The proxy could not reach ' + target.host + ': ' + error.message); record({at: new Date().toISOString(), method: req.method, url: target.toString(), status: 502, headers: [], body: null, error: error.message}); });
      upstream.end(Buffer.concat(chunks));
    });
  });
  server.on('connect', (req, client, head) => {
    const [host, p] = String(req.url).split(':');
    const upstream = net.connect(Number(p) || 443, host, () => { client.write('HTTP/1.1 200 Connection Established\r\n\r\n'); upstream.write(head); upstream.pipe(client); client.pipe(upstream); });
    upstream.on('error', () => { client.end('HTTP/1.1 502 Bad Gateway\r\n\r\n'); });
    client.on('error', () => upstream.destroy());
    record({at: new Date().toISOString(), method: 'CONNECT', url: 'https://' + req.url, status: null, tunnel: true, headers: [], body: null});
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return {
    url: 'http://127.0.0.1:' + server.address().port, port: server.address().port, captured,
    close: () => new Promise(r => { server.closeAllConnections?.(); server.close(() => r()); }),
    /** The captured plain-HTTP requests as a Postman collection; secret headers become variables. */
    toCollection(name = 'Captured requests') {
      return {info: {name, schema: SCHEMA_21}, item: captured.filter(c => !c.tunnel && !c.error).map(c => ({name: c.method + ' ' + new URL(c.url).pathname, request: {method: c.method, url: urlObject(c.url), header: c.headers.filter(h => !/^(host|content-length)$/i.test(h.key)),
        ...(c.body ? {body: {mode: 'raw', raw: c.body, ...(/json/i.test(c.contentType) ? {options: {raw: {language: 'json'}}} : {})}} : {})}}))};
    }
  };
}
