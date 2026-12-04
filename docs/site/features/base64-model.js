// Pure parts of the website's Base64 toolkit: streamed file conversion with pause, cancel and a SHA-256 round trip,
// conversion history with undo and redo that survives a reload, and a small store-only .zip writer for bulk export.
import {createStreamEncoder, createStreamDecoder} from '../../../src/shared/toolbox/base64-codec.js';
import {createSha256} from './sha256.js';

export const CHUNK_BYTES = 3 * 256 * 1024; // a multiple of 3, so streamed output equals one-shot output
export const HISTORY_KEY = 'mfe.site.base64.history.v1';
export const HISTORY_TEXT_LIMIT = 64 * 1024;
export const HISTORY_LIMIT = 200;

/** A gate that holds a running job while paused and rejects it when cancelled. */
export function createJobControl() {
  let paused = false, cancelled = false, wake = null;
  return {
    pause() { paused = true; },
    resume() { paused = false; wake?.(); wake = null; },
    cancel() { cancelled = true; wake?.(); wake = null; },
    get paused() { return paused; }, get cancelled() { return cancelled; },
    async checkpoint() {
      while (paused && !cancelled) await new Promise(resolve => { wake = resolve; });
      if (cancelled) throw Object.assign(new Error('The conversion was cancelled. Nothing was saved.'), {code: 'CANCELLED'});
    },
  };
}

/**
 * Encodes a file chunk by chunk. `readChunk(start, end)` returns bytes. The output text is kept as a list of parts (a
 * Blob in the browser), the original is hashed while reading, and the produced text is decoded again and hashed to
 * prove the round trip without holding the whole file.
 */
export async function streamEncode({size, readChunk, options = {}, control = createJobControl(), onProgress = () => {}, sink = () => {}}) {
  const encoder = createStreamEncoder(options), verifier = createStreamDecoder({variant: options.variant});
  const original = createSha256(), roundTrip = createSha256();
  let done = 0, outputChars = 0;
  const emit = text => { if (!text) return; outputChars += text.length; sink(text); roundTrip.update(verifier.write(text)); };
  while (done < size) {
    await control.checkpoint();
    const end = Math.min(size, done + CHUNK_BYTES);
    const bytes = await readChunk(done, end);
    original.update(bytes);
    emit(encoder.write(bytes));
    done = end; onProgress({done, total: size});
  }
  emit(encoder.finish());
  roundTrip.update(verifier.finish());
  const sha256 = original.hex(), check = roundTrip.hex();
  return {sha256, roundTripSha256: check, verified: sha256 === check, outputChars};
}

/** Decodes Base64 text chunk by chunk back into bytes, hashing what it writes. */
export async function streamDecode({size, readText, options = {}, control = createJobControl(), onProgress = () => {}, sink = () => {}}) {
  const decoder = createStreamDecoder({variant: options.variant}), hash = createSha256();
  let done = 0, bytesOut = 0;
  const emit = bytes => { if (!bytes.length) return; bytesOut += bytes.length; hash.update(bytes); sink(bytes); };
  while (done < size) {
    await control.checkpoint();
    const end = Math.min(size, done + CHUNK_BYTES);
    emit(decoder.write(await readText(done, end)));
    done = end; onProgress({done, total: size});
  }
  emit(decoder.finish());
  return {sha256: hash.hex(), bytes: bytesOut};
}

/** Conversion history with unlimited undo and redo, persisted locally. Large texts are summarised, never truncated silently. */
export function createConversionHistory(storage) {
  const read = () => { try { const value = JSON.parse(storage?.getItem(HISTORY_KEY) || 'null'); if (value?.version === 1 && Array.isArray(value.entries)) return value; } catch { /* start fresh */ } return {version: 1, entries: [], cursor: 0}; };
  let state = read();
  const write = () => { try { storage?.setItem(HISTORY_KEY, JSON.stringify(state)); return true; } catch { return false; } };
  const clip = text => typeof text === 'string' && text.length <= HISTORY_TEXT_LIMIT ? text : null;
  return {
    /** Adds an entry after the cursor; redo entries beyond it are dropped, as in every editor. */
    record({kind, summary, input = '', output = '', at = new Date().toISOString(), options = {}}) {
      const entry = {id: `${Date.parse(at) || 0}-${state.entries.length}`, kind, summary: String(summary).slice(0, 300), at, options,
        input: clip(input), output: clip(output), inputLength: String(input).length, outputLength: String(output).length};
      state.entries = state.entries.slice(0, state.cursor).concat(entry).slice(-HISTORY_LIMIT);
      state.cursor = state.entries.length; write(); return entry;
    },
    undo() { if (state.cursor === 0) return null; state.cursor -= 1; write(); return state.entries[state.cursor - 1] || {kind: 'empty', input: '', output: ''}; },
    redo() { if (state.cursor >= state.entries.length) return null; state.cursor += 1; write(); return state.entries[state.cursor - 1]; },
    get canUndo() { return state.cursor > 0; }, get canRedo() { return state.cursor < state.entries.length; },
    get entries() { return state.entries.slice(0, state.cursor); },
    get all() { return state.entries.slice(); },
    clear() { state = {version: 1, entries: [], cursor: 0}; write(); },
    reload() { state = read(); return this; },
  };
}

const CRC_TABLE = (() => { const table = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; } return table; })();
export function crc32(bytes) { let c = 0xffffffff; for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

/** A store-only .zip (no compression) of named byte arrays. Names are UTF-8 and made unique. */
export function zipStore(files) {
  const encoder = new TextEncoder(), parts = [], central = [];
  let offset = 0;
  const used = new Set();
  const unique = name => { let candidate = name.replace(/[\\/:*?"<>|]+/g, '_') || 'file'; for (let n = 2; used.has(candidate); n++) candidate = name.replace(/(\.[^.]*)?$/, ` (${n})$1`); used.add(candidate); return candidate; };
  for (const file of files) {
    const name = encoder.encode(unique(file.name)), data = file.bytes, crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true); local.setUint16(8, 0, true);
    local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true); local.setUint16(26, name.length, true);
    parts.push(new Uint8Array(local.buffer), name, data);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true); entry.setUint16(4, 20, true); entry.setUint16(6, 20, true); entry.setUint16(8, 0x0800, true);
    entry.setUint32(16, crc, true); entry.setUint32(20, data.length, true); entry.setUint32(24, data.length, true); entry.setUint16(28, name.length, true); entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const centralSize = central.reduce((sum, part) => sum + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)], out = new Uint8Array(all.reduce((sum, part) => sum + part.length, 0));
  let at = 0; for (const part of all) { out.set(part, at); at += part.length; }
  return out;
}
