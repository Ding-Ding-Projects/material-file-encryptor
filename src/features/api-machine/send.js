// Sends one prepared request with Node's fetch. Redirects are followed by hand so each hop is recorded and limited; a
// digest challenge is answered once; the body is read up to a size cap so a huge download cannot fill memory.
import fs from 'node:fs/promises';
import path from 'node:path';
import {digestHeader} from './prepare.js';

export const MAX_BODY = 50 * 1024 * 1024;

async function bodyInit(body) {
  if (body.form) {
    const form = new FormData();
    for (const f of body.form) {
      if (f.type === 'file') { if (!f.value) continue; const bytes = await fs.readFile(f.value); form.append(f.key, new Blob([bytes], f.contentType ? {type: f.contentType} : {}), path.basename(f.value)); }
      else form.append(f.key, f.value);
    }
    return form;
  }
  if (body.file) return fs.readFile(body.file);
  return body.payload ?? undefined;
}

/** Returns {status, statusText, headers:[{key,value}], body (Buffer), bytes, time, redirects:[...], truncated}. Throws a readable error on network failure. */
export async function sendRequest(prepared, {fetchImpl = globalThis.fetch, timeoutMs = 30000, signal, now = () => performance.now()} = {}) {
  const timer = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, timer]) : timer;
  const started = now();
  let url = prepared.url, method = prepared.method, headers = [...prepared.headers], init = await bodyInit(prepared.body), digestDone = false;
  const redirects = [];
  for (;;) {
    let res;
    try { res = await fetchImpl(url, {method, headers: headers.map(h => [h.key, h.value]), body: ['GET', 'HEAD'].includes(method) ? undefined : init, redirect: 'manual', signal: combined}); }
    catch (error) {
      if (timer.aborted) throw new Error('No answer within ' + Math.round(timeoutMs / 1000) + ' seconds.');
      if (signal?.aborted) throw new Error('Cancelled.');
      const code = error.cause?.code;
      const host = (() => { try { return new URL(url).host; } catch { return url; } })();
      throw new Error({ECONNREFUSED: 'Could not connect to ' + host + ': nothing answered on that port (ECONNREFUSED).', ENOTFOUND: 'The host ' + host + ' was not found (ENOTFOUND). Check the URL and its variables.', ECONNRESET: host + ' closed the connection (ECONNRESET).', CERT_HAS_EXPIRED: host + ' has an expired certificate.', DEPTH_ZERO_SELF_SIGNED_CERT: host + ' uses a self-signed certificate.'}[code] ?? ('The request failed: ' + (error.cause?.message ?? error.message)));
    }
    if (res.status === 401 && prepared.digest && !digestDone && /^Digest/i.test(res.headers.get('www-authenticate') ?? '')) {
      digestDone = true; await res.arrayBuffer().catch(() => {});
      headers = headers.filter(h => !/^authorization$/i.test(h.key)).concat({key: 'Authorization', value: digestHeader({challenge: res.headers.get('www-authenticate'), method, url, ...prepared.digest})});
      continue;
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get('location') && prepared.settings.followRedirects) {
      if (redirects.length >= prepared.settings.maxRedirects) throw new Error('More than ' + prepared.settings.maxRedirects + ' redirects.');
      await res.arrayBuffer().catch(() => {});
      const next = new URL(res.headers.get('location'), url).toString();
      redirects.push({status: res.status, from: url, to: next});
      if (res.status === 303 || ((res.status === 301 || res.status === 302) && method === 'POST')) { method = 'GET'; init = undefined; headers = headers.filter(h => !/^content-(type|length)$/i.test(h.key)); }
      if (new URL(next).origin !== new URL(url).origin) headers = headers.filter(h => !/^(authorization|cookie)$/i.test(h.key));
      url = next; continue;
    }
    const chunks = []; let bytes = 0, truncated = false;
    if (res.body) for await (const chunk of res.body) { bytes += chunk.length; if (bytes > MAX_BODY) { truncated = true; break; } chunks.push(chunk); }
    return {status: res.status, statusText: res.statusText, headers: [...res.headers].map(([key, value]) => ({key, value})), body: Buffer.concat(chunks), bytes, time: Math.round(now() - started), redirects, url, truncated};
  }
}
