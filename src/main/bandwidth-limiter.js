import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export const BANDWIDTH_MAX_KBPS = 1024 * 1024;
const KIB = 1024;
const LIMIT_FILE_BYTES = 4096;
const INSTALLED = Symbol.for('material-file-encryptor.bandwidth-fetch');

function validateValue(value) {
  if (!Number.isInteger(value) || value < 0 || value > BANDWIDTH_MAX_KBPS) throw Error('Bandwidth limit must be a whole number from 0 to 1048576 KB/s.');
  return value;
}
export function validateBandwidthSettings(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !['uploadKbps', 'downloadKbps'].includes(key)) || !Object.hasOwn(value, 'uploadKbps') || !Object.hasOwn(value, 'downloadKbps')) throw Error('Choose both an upload and a download bandwidth limit.');
  return { uploadKbps: validateValue(value.uploadKbps), downloadKbps: validateValue(value.downloadKbps) };
}
function abortableDelay(wait, signal, sleep, changed) {
  if (!signal) return Promise.race([sleep(wait), changed]);
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (ok, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener?.('abort', onAbort);
      changed?.then?.(() => {}, () => {});
      ok ? resolve(value) : reject(value);
    };
    const timer = setTimeout(() => finish(true, 'waited'), wait);
    timer.unref?.();
    const onAbort = () => finish(false, signal.reason);
    signal.addEventListener?.('abort', onAbort, { once: true });
    changed?.then?.(() => finish(true, 'changed'));
  });
}

export function createBandwidthLimiter({ now = Date.now, sleep = ms => new Promise(resolve => { const timer = setTimeout(resolve, ms); timer.unref?.(); }) } = {}) {
  let uploadKbps = 0, downloadKbps = 0;
  const slots = { upload: { next: 0, changed: Promise.resolve('initial') }, download: { next: 0, changed: Promise.resolve('initial') } };
  const rate = direction => (direction === 'upload' ? uploadKbps : downloadKbps) * KIB;
  function status() { return { uploadKbps, downloadKbps }; }
  function configure(value) {
    const next = validateBandwidthSettings(value);
    uploadKbps = next.uploadKbps; downloadKbps = next.downloadKbps;
    for (const direction of ['upload', 'download']) {
      const slot = slots[direction];
      slot.next = 0;
      slot.wake?.('changed');
      slot.changed = new Promise(resolve => { slot.wake = resolve; });
    }
    return status();
  }
  async function consume(direction, bytes, signal) {
    if (direction !== 'upload' && direction !== 'download') return;
    const bytesPerSecond = rate(direction);
    const count = Number(bytes);
    if (!bytesPerSecond || !Number.isFinite(count) || count <= 0) return;
    const slot = slots[direction], at = now();
    const start = Math.max(at, slot.next);
    const end = start + count / bytesPerSecond * 1000;
    slot.next = end;
    const wait = end - at;
    if (wait > 0) await abortableDelay(wait, signal, sleep, slot.changed);
  }
  return {
    status, configure, consume,
    throttleFetch: (baseFetch = globalThis.fetch) => async (input, init = {}) => {
      const body = init?.body;
      let uploadSize = 0;
      if (typeof body === 'string') uploadSize = Buffer.byteLength(body);
      else if (Buffer.isBuffer(body) || ArrayBuffer.isView(body)) uploadSize = body.byteLength;
      else if (body instanceof ArrayBuffer) uploadSize = body.byteLength;
      if (uploadSize > 0) await consume('upload', uploadSize, init?.signal);
      const response = await baseFetch(input, init);
      if (!response?.body) return response;
      const reader = response.body.getReader();
      const stream = new ReadableStream({
        async pull(controller) {
          try {
            const { done, value } = await reader.read();
            if (done) { controller.close(); return; }
            if (value?.byteLength) await consume('download', value.byteLength, init?.signal);
            controller.enqueue(value);
          } catch (error) { controller.error(error); }
        },
        cancel(reason) { return reader.cancel(reason); }
      });
      const wrapped = new Response(stream, { status: response.status, statusText: response.statusText, headers: response.headers });
      for (const key of ['url', 'redirected', 'type']) { try { Object.defineProperty(wrapped, key, { value: response[key], configurable: true }); } catch { /* Presentation metadata is best-effort. */ } }
      return wrapped;
    },
  };
}

const defaultLimiter = createBandwidthLimiter();
let settingsFile = null, settingsError = null;
export const bandwidthStatus = () => ({ ...defaultLimiter.status(), error: settingsError });
export const configureBandwidth = value => { const result = defaultLimiter.configure(value); settingsError = null; return result; };
export const consumeBandwidth = (direction, bytes, signal) => defaultLimiter.consume(direction, bytes, signal);
export const throttledFetch = (...args) => defaultLimiter.throttleFetch(globalThis.fetch)(...args);
export function resetBandwidthForTests() { settingsFile = null; settingsError = null; return configureBandwidth({ uploadKbps: 0, downloadKbps: 0 }); }
export function installBandwidthFetch(target = globalThis) {
  const original = target.fetch;
  if (typeof original !== 'function') throw Error('Network access is unavailable.');
  if (original[INSTALLED]) return original;
  const wrapped = defaultLimiter.throttleFetch(original);
  Object.defineProperty(wrapped, INSTALLED, { value: true });
  Object.defineProperty(wrapped, 'bandwidthOriginalFetch', { value: original });
  target.fetch = wrapped;
  return wrapped;
}
export async function loadBandwidthSettings(file) {
  settingsFile = file; settingsError = null;
  try {
    const stat = await fs.lstat(file);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > LIMIT_FILE_BYTES) throw Error('Invalid bandwidth settings.');
    const value = JSON.parse(await fs.readFile(file, 'utf8'));
    if (value?.version !== 1) throw Error('Invalid bandwidth settings version.');
    const { version, ...settings } = value;
    return configureBandwidth(settings);
  } catch (error) {
    if (error?.code !== 'ENOENT') settingsError = 'Saved bandwidth settings could not be read. Unlimited speed is active until you save them again.';
    return defaultLimiter.status();
  }
}
export async function saveBandwidthSettings(value) {
  const settings = configureBandwidth(value);
  if (!settingsFile) return settings;
  await fs.mkdir(path.dirname(settingsFile), { recursive: true });
  const temporary = `${settingsFile}.${randomUUID()}.tmp`;
  await fs.writeFile(temporary, JSON.stringify({ version: 1, ...settings }), { mode: 0o600, flag: 'wx' });
  try { await fs.rename(temporary, settingsFile); } finally { await fs.rm(temporary, { force: true }).catch(() => {}); }
  return settings;
}
