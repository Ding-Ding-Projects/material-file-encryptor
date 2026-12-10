// gRPC unary calls without extra packages: a proto3 parser for the parts a call needs (packages, messages, nested types,
// enums, repeated, map and oneof fields, services), a Protocol Buffers encoder and decoder that maps to and from
// proto3 JSON, and the gRPC framing over HTTP/2. Streaming methods are listed but refused by name.
import http2 from 'node:http2';

const SCALAR = {double: 1, float: 5, int64: 0, uint64: 0, int32: 0, fixed64: 1, fixed32: 5, bool: 0, string: 2, bytes: 2, uint32: 0, sfixed32: 5, sfixed64: 1, sint32: 0, sint64: 0};

/** Parses .proto text into {package, messages: Map(fullName -> {fields}), enums: Map, services: [{name, methods}]}. */
export function parseProto(text) {
  const src = String(text).replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
  const tokens = src.match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[A-Za-z_][\w.]*|-?\d[\w.]*|[{}()\[\];=<>,]/g) ?? [];
  let i = 0, pkg = '';
  const messages = new Map(), enums = new Map(), services = [], imports = [];
  const peek = () => tokens[i], next = () => tokens[i++], expect = t => { if (tokens[i] !== t) throw new Error('The .proto file has "' + (tokens[i] ?? 'end of file') + '" where "' + t + '" was expected.'); i++; };
  const skipOption = () => { let depth = 0; while (i < tokens.length) { const t = next(); if (t === '{') depth++; if (t === '}') depth--; if (t === ';' && depth === 0) return; } };
  const skipBracket = () => { if (peek() !== '[') return; let d = 0; do { const t = next(); if (t === '[') d++; if (t === ']') d--; } while (d > 0 && i < tokens.length); };
  function parseEnum(scope) {
    const name = next(); expect('{'); const values = {};
    while (peek() !== '}') { const t = next(); if (t === 'option' || t === 'reserved') { skipOption(); continue; } if (t === ';') continue; expect('='); values[t] = Number(next()); skipBracket(); expect(';'); }
    expect('}'); enums.set(scope ? scope + '.' + name : name, {values});
  }
  function parseField(scope, fields, label, oneof) {
    let type = next(), key = null, value = null;
    if (type === 'map') { expect('<'); key = next(); expect(','); value = next(); expect('>'); }
    const name = next(); expect('='); const number = Number(next()); skipBracket(); expect(';');
    fields.push({name, number, type: type === 'map' ? 'map' : type, repeated: label === 'repeated' || type === 'map', map: type === 'map' ? {key, value} : null, oneof, scope});
  }
  function parseMessage(scope) {
    const name = next(), full = scope ? scope + '.' + name : name; expect('{');
    const fields = [];
    while (peek() !== '}') {
      const t = peek();
      if (t === 'message') { next(); parseMessage(full); }
      else if (t === 'enum') { next(); parseEnum(full); }
      else if (t === 'oneof') { next(); const group = next(); expect('{'); while (peek() !== '}') { if (peek() === 'option') { next(); skipOption(); continue; } parseField(full, fields, '', group); } expect('}'); }
      else if (['option', 'reserved', 'extensions', 'extend'].includes(t)) { next(); if (t === 'extend') { next(); let d = 0; do { const x = next(); if (x === '{') d++; if (x === '}') d--; } while (d > 0); } else skipOption(); }
      else if (t === ';') next();
      else if (['repeated', 'optional', 'required'].includes(t)) { next(); parseField(full, fields, t); }
      else parseField(full, fields, '');
    }
    expect('}'); messages.set(full, {name: full, fields});
  }
  while (i < tokens.length) {
    const t = next();
    if (t === 'syntax' || t === 'edition') { expect('='); const v = next(); expect(';'); if (t === 'syntax' && !/proto3/.test(v)) throw new Error('Only proto3 files are supported; this one says ' + v + '.'); }
    else if (t === 'package') { pkg = next(); expect(';'); }
    else if (t === 'import') { if (['public', 'weak'].includes(peek())) next(); imports.push(next().replace(/^["']|["']$/g, '')); expect(';'); }
    else if (t === 'option') skipOption();
    else if (t === 'message') parseMessage(pkg);
    else if (t === 'enum') parseEnum(pkg);
    else if (t === 'service') {
      const name = next(); expect('{'); const methods = [];
      while (peek() !== '}') {
        const k = next();
        if (k === 'option') { skipOption(); continue; }
        if (k !== 'rpc') continue;
        const m = next(); expect('('); let clientStream = false; if (peek() === 'stream') { next(); clientStream = true; } const req = next(); expect(')');
        expect('returns'); expect('('); let serverStream = false; if (peek() === 'stream') { next(); serverStream = true; } const res = next(); expect(')');
        if (peek() === '{') { let d = 0; do { const x = next(); if (x === '{') d++; if (x === '}') d--; } while (d > 0); } else expect(';');
        methods.push({name: m, requestType: req, responseType: res, clientStream, serverStream, path: '/' + (pkg ? pkg + '.' : '') + name + '/' + m});
      }
      expect('}'); services.push({name: (pkg ? pkg + '.' : '') + name, methods});
    } else if (t === ';') continue;
    else throw new Error('The .proto file has an unexpected "' + t + '".');
  }
  const unresolvedImports = imports.filter(x => !/^google\/protobuf\//.test(x));
  return {package: pkg, messages, enums, services, imports: unresolvedImports};
}

/** Finds a type by protobuf scoping rules: innermost scope outward. */
function resolveType(proto, name, scope) {
  if (name.startsWith('.')) name = name.slice(1);
  const parts = (scope ?? '').split('.').filter(Boolean);
  for (let n = parts.length; n >= 0; n--) { const full = [...parts.slice(0, n), name].join('.'); if (proto.messages.has(full)) return {kind: 'message', full, def: proto.messages.get(full)}; if (proto.enums.has(full)) return {kind: 'enum', full, def: proto.enums.get(full)}; }
  if (/^google\.protobuf\./.test(name) || ['Empty', 'Timestamp', 'Duration', 'Struct', 'Any'].includes(name)) throw new Error('Well-known type ' + name + ' needs its own .proto file; add it to the ones you load.');
  throw new Error('The type ' + name + ' is not defined in the loaded .proto files.');
}

// ---- wire format ----
const varint = n => { let v = BigInt.asUintN(64, BigInt(n)); const out = []; do { let b = Number(v & 127n); v >>= 7n; if (v) b |= 128; out.push(b); } while (v); return Buffer.from(out); };
const zig = (n, bits) => BigInt.asUintN(bits, (BigInt(n) << 1n) ^ (BigInt(n) >> BigInt(bits - 1)));
const unzig = n => (n >> 1n) ^ -(n & 1n);
const tag = (num, wire) => varint((num << 3) | wire);

function encodeScalar(type, value) {
  switch (type) {
    case 'string': { const b = Buffer.from(String(value), 'utf8'); return Buffer.concat([varint(b.length), b]); }
    case 'bytes': { const b = Buffer.from(String(value), 'base64'); return Buffer.concat([varint(b.length), b]); }
    case 'bool': return varint(value === true || value === 'true' ? 1 : 0);
    case 'int32': case 'int64': case 'uint32': case 'uint64': return varint(BigInt(value));
    case 'sint32': return varint(zig(value, 32)); case 'sint64': return varint(zig(value, 64));
    case 'double': { const b = Buffer.alloc(8); b.writeDoubleLE(Number(value)); return b; }
    case 'float': { const b = Buffer.alloc(4); b.writeFloatLE(Number(value)); return b; }
    case 'fixed32': { const b = Buffer.alloc(4); b.writeUInt32LE(Number(value) >>> 0); return b; }
    case 'sfixed32': { const b = Buffer.alloc(4); b.writeInt32LE(Number(value)); return b; }
    case 'fixed64': { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(value)); return b; }
    case 'sfixed64': { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(value)); return b; }
  }
  throw new Error('Unknown scalar type ' + type + '.');
}

/** JSON object -> protobuf bytes for a message type. Field names may be written as in the .proto or in lowerCamelCase. */
export function encodeMessage(proto, typeName, obj, scope = proto.package, path = typeName) {
  const t = resolveType(proto, typeName, scope);
  if (t.kind !== 'message') throw new Error(typeName + ' is an enum, not a message.');
  if (obj == null) obj = {};
  if (typeof obj !== 'object' || Array.isArray(obj)) throw new Error(path + ' must be a JSON object.');
  const camel = s => s.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
  const known = new Set(t.def.fields.flatMap(f => [f.name, camel(f.name)]));
  for (const k of Object.keys(obj)) if (!known.has(k)) throw new Error(path + ' has no field named ' + k + '.');
  const parts = [];
  for (const f of t.def.fields) {
    const v = obj[f.name] ?? obj[camel(f.name)];
    if (v === undefined || v === null) continue;
    const one = (type, val, p) => {
      if (SCALAR[type] !== undefined) return [SCALAR[type], encodeScalar(type, val)];
      const sub = resolveType(proto, type, f.scope);
      if (sub.kind === 'enum') { const n = typeof val === 'number' ? val : sub.def.values[val]; if (n === undefined) throw new Error(p + ' has no enum value ' + val + '.'); return [0, varint(n)]; }
      const b = encodeMessage(proto, sub.full, val, '', p); return [2, Buffer.concat([varint(b.length), b])];
    };
    if (f.map) {
      for (const [k, val] of Object.entries(v)) {
        const [kw, kb] = one(f.map.key, f.map.key === 'bool' ? k === 'true' : k, path + '.' + f.name), [vw, vb] = one(f.map.value, val, path + '.' + f.name + '[' + k + ']');
        const entry = Buffer.concat([tag(1, kw), kb, tag(2, vw), vb]); parts.push(tag(f.number, 2), varint(entry.length), entry);
      }
    } else if (f.repeated) {
      if (!Array.isArray(v)) throw new Error(path + '.' + f.name + ' must be a list.');
      for (const [n, item] of v.entries()) { const [w, b] = one(f.type, item, path + '.' + f.name + '[' + n + ']'); parts.push(tag(f.number, w), b); }
    } else { const [w, b] = one(f.type, v, path + '.' + f.name); parts.push(tag(f.number, w), b); }
  }
  return Buffer.concat(parts);
}

function readVarint(buf, pos) { let result = 0n, shift = 0n, b; do { if (pos >= buf.length) throw new Error('The message ended inside a number.'); b = buf[pos++]; result |= BigInt(b & 127) << shift; shift += 7n; } while (b & 128); return [result, pos]; }

/** protobuf bytes -> proto3 JSON (64-bit integers as strings, bytes as base64, enums by name). */
export function decodeMessage(proto, typeName, buf, scope = proto.package) {
  const t = resolveType(proto, typeName, scope);
  const out = {}, byNum = new Map(t.def.fields.map(f => [f.number, f]));
  let pos = 0;
  while (pos < buf.length) {
    let key; [key, pos] = readVarint(buf, pos);
    const num = Number(key >> 3n), wire = Number(key & 7n), f = byNum.get(num);
    let raw;
    if (wire === 0) [raw, pos] = readVarint(buf, pos);
    else if (wire === 1) { raw = buf.subarray(pos, pos + 8); pos += 8; }
    else if (wire === 5) { raw = buf.subarray(pos, pos + 4); pos += 4; }
    else if (wire === 2) { let len; [len, pos] = readVarint(buf, pos); raw = buf.subarray(pos, pos + Number(len)); pos += Number(len); }
    else throw new Error('Unsupported wire type ' + wire + '.');
    if (!f) continue;
    const scalar = (type, w, r) => {
      switch (type) {
        case 'string': return r.toString('utf8'); case 'bytes': return Buffer.from(r).toString('base64'); case 'bool': return r !== 0n;
        case 'int32': return Number(BigInt.asIntN(32, r)); case 'uint32': return Number(BigInt.asUintN(32, r)); case 'int64': return BigInt.asIntN(64, r).toString(); case 'uint64': return r.toString();
        case 'sint32': return Number(unzig(r)); case 'sint64': return unzig(r).toString();
        case 'double': return r.readDoubleLE(0); case 'float': return r.readFloatLE(0); case 'fixed32': return r.readUInt32LE(0); case 'sfixed32': return r.readInt32LE(0); case 'fixed64': return r.readBigUInt64LE(0).toString(); case 'sfixed64': return r.readBigInt64LE(0).toString();
      }
      const sub = resolveType(proto, type, f.scope);
      if (sub.kind === 'enum') { const n = Number(BigInt.asIntN(32, r)); return Object.keys(sub.def.values).find(k => sub.def.values[k] === n) ?? n; }
      return decodeMessage(proto, sub.full, r, '');
    };
    const packed = wire === 2 && f.repeated && !f.map && SCALAR[f.type] !== undefined && !['string', 'bytes'].includes(f.type);
    if (packed || (wire === 2 && f.repeated && !f.map && SCALAR[f.type] === undefined && resolveType(proto, f.type, f.scope).kind === 'enum')) {
      const list = out[f.name] ??= []; let p = 0;
      while (p < raw.length) { const w = SCALAR[f.type] ?? 0; if (w === 0) { let v; [v, p] = readVarint(raw, p); list.push(scalar(f.type, 0, v)); } else { const n = w === 1 ? 8 : 4; list.push(scalar(f.type, w, raw.subarray(p, p + n))); p += n; } }
    } else if (f.map) {
      const entry = {}; let p = 0;
      while (p < raw.length) { let k; [k, p] = readVarint(raw, p); const n = Number(k >> 3n), w = Number(k & 7n); let r; if (w === 0) [r, p] = readVarint(raw, p); else if (w === 2) { let l; [l, p] = readVarint(raw, p); r = raw.subarray(p, p + Number(l)); p += Number(l); } else { const len = w === 1 ? 8 : 4; r = raw.subarray(p, p + len); p += len; } entry[n] = scalar(n === 1 ? f.map.key : f.map.value, w, r); }
      (out[f.name] ??= {})[String(entry[1] ?? '')] = entry[2] ?? null;
    } else if (f.repeated) (out[f.name] ??= []).push(scalar(f.type, wire, raw));
    else out[f.name] = scalar(f.type, wire, raw);
  }
  return out;
}

/** Frames one message for gRPC (uncompressed). */
export const frame = b => Buffer.concat([Buffer.from([0]), (() => { const l = Buffer.alloc(4); l.writeUInt32BE(b.length); return l; })(), b]);
export function unframe(buf) { const out = []; let p = 0; while (p + 5 <= buf.length) { if (buf[p] !== 0) throw new Error('The server sent a compressed message, which is not supported.'); const l = buf.readUInt32BE(p + 1); out.push(buf.subarray(p + 5, p + 5 + l)); p += 5 + l; } return out; }

export const GRPC_STATUS = ['OK', 'CANCELLED', 'UNKNOWN', 'INVALID_ARGUMENT', 'DEADLINE_EXCEEDED', 'NOT_FOUND', 'ALREADY_EXISTS', 'PERMISSION_DENIED', 'RESOURCE_EXHAUSTED', 'FAILED_PRECONDITION', 'ABORTED', 'OUT_OF_RANGE', 'UNIMPLEMENTED', 'INTERNAL', 'UNAVAILABLE', 'DATA_LOSS', 'UNAUTHENTICATED'];

/** One unary call. address: http://host:port or https://host:port. Returns {status, statusName, message, response, headers, trailers, time}. */
export async function grpcCall({address, proto, method, request = {}, metadata = [], timeoutMs = 30000}) {
  const m = proto.services.flatMap(s => s.methods.map(x => ({...x, service: s.name}))).find(x => x.path === method || x.service + '/' + x.name === method || x.service + '.' + x.name === method);
  if (!m) throw new Error('The method ' + method + ' is not in the loaded .proto files.');
  const scope = m.service.split('.').slice(0, -1).join('.');
  // Client and bidirectional streaming send every element of a JSON array as its own message, in order; a single object
  // is one message. A unary or server-streaming method takes exactly one object.
  if (Array.isArray(request) && !m.clientStream) throw new Error(m.name + ' takes one request message, not a list.');
  const outgoing = Array.isArray(request) ? request : [request];
  if (outgoing.length > 1000) throw new Error('Send at most 1000 messages in one call.');
  const body = Buffer.concat(outgoing.map((message, index) => { try { return frame(encodeMessage(proto, m.requestType, message, scope)); } catch (error) { throw new Error((outgoing.length > 1 ? 'Message ' + (index + 1) + ': ' : '') + error.message); } }));
  const started = performance.now();
  const client = http2.connect(address);
  return new Promise((resolve, reject) => {
    const fail = e => { client.close(); reject(new Error(e.code === 'ECONNREFUSED' ? 'Nothing answered at ' + address + ' (ECONNREFUSED).' : 'The gRPC call failed: ' + e.message)); };
    client.on('error', fail);
    const headers = {':method': 'POST', ':path': m.path, 'content-type': 'application/grpc', te: 'trailers', 'grpc-timeout': Math.ceil(timeoutMs) + 'm'};
    for (const h of metadata) if (h?.key && !/^(:|content-type$|te$|grpc-)/i.test(h.key)) headers[h.key.toLowerCase()] = String(h.value ?? '');
    const req = client.request(headers);
    const timer = setTimeout(() => { req.close(http2.constants.NGHTTP2_CANCEL); fail(new Error('no answer within ' + Math.round(timeoutMs / 1000) + ' seconds')); }, timeoutMs + 1000);
    const chunks = [], arrivals = []; let respHeaders = {}, trailers = {}, size = 0;
    req.on('response', h => { respHeaders = h; });
    req.on('trailers', t => { trailers = t; });
    req.on('data', c => { size += c.length; if (size > 64 * 1024 * 1024) { req.close(http2.constants.NGHTTP2_CANCEL); clearTimeout(timer); fail(new Error('the response passed 64 MB')); return; } chunks.push(c); arrivals.push([size, Math.round(performance.now() - started)]); });
    req.on('error', e => { clearTimeout(timer); fail(e); });
    req.on('end', () => {
      clearTimeout(timer); client.close();
      const all = {...respHeaders, ...trailers};
      const status = Number(all['grpc-status'] ?? (respHeaders[':status'] === 200 ? 2 : 14));
      // A server stream can end with an error status after some messages; those messages are still shown.
      let responses = [];
      try { const msgs = unframe(Buffer.concat(chunks)); let offset = 0; responses = msgs.map(msg => { offset += msg.length + 5; return {message: decodeMessage(proto, m.responseType, msg, scope), at: (arrivals.find(([end]) => end >= offset) ?? arrivals.at(-1) ?? [0, 0])[1]}; }); }
      catch (error) { resolve({status: 13, statusName: 'INTERNAL', message: 'The response could not be read: ' + error.message, response: null, responses: [], streaming: {client: m.clientStream, server: m.serverStream}, sent: outgoing.length, headers: respHeaders, trailers, time: Math.round(performance.now() - started)}); return; }
      const response = m.serverStream ? null : (status === 0 ? responses[0]?.message ?? null : null);
      resolve({status, statusName: GRPC_STATUS[status] ?? String(status), message: all['grpc-message'] ? decodeURIComponent(String(all['grpc-message'])) : '', response, responses: m.serverStream ? responses : [], streaming: {client: m.clientStream, server: m.serverStream}, sent: outgoing.length, headers: Object.fromEntries(Object.entries(respHeaders).filter(([k]) => !k.startsWith(':'))), trailers, time: Math.round(performance.now() - started)});
    });
    req.end(body);
  });
}

/** A JSON skeleton for a message type, to start a request from. */
export function sampleMessage(proto, typeName, scope = proto.package, depth = 0) {
  const t = resolveType(proto, typeName, scope);
  if (t.kind !== 'message' || depth > 4) return {};
  const out = {}, seenOneof = new Set();
  for (const f of t.def.fields) {
    if (f.oneof) { if (seenOneof.has(f.oneof)) continue; seenOneof.add(f.oneof); }
    const one = type => { if (SCALAR[type] !== undefined) return {string: '', bytes: '', bool: false}[type] ?? (/64/.test(type) ? '0' : 0); const s = resolveType(proto, type, f.scope); return s.kind === 'enum' ? Object.keys(s.def.values)[0] : sampleMessage(proto, s.full, '', depth + 1); };
    out[f.name] = f.map ? {} : f.repeated ? [one(f.type)] : one(f.type);
  }
  return out;
}

/**
 * An open streaming call for typing messages one at a time: client and two-way streams accept send(json) until end()
 * half-closes the request side; server and two-way streams log every message as it arrives. The object matches the
 * live connection sessions (state, log, send, close) so it shares their list, log view and close action.
 */
export function openGrpcStream({address, proto, method, metadata = [], onEvent = () => {}, connect = http2.connect}) {
  const m = proto.services.flatMap(s => s.methods.map(x => ({...x, service: s.name}))).find(x => x.path === method || x.service + '/' + x.name === method || x.service + '.' + x.name === method);
  if (!m) throw new Error('The method ' + method + ' is not in the loaded .proto files.');
  if (!m.clientStream && !m.serverStream) throw new Error(m.name + ' is a single call; use Call instead of opening a stream.');
  const scope = m.service.split('.').slice(0, -1).join('.');
  const s = {kind: 'grpc', url: address + m.path, state: 'connecting', log: [], requestOpen: true, method: m.path, clientStream: m.clientStream};
  s.add = (direction, data, extra = {}) => { const entry = {at: new Date().toISOString(), direction, data, ...extra}; s.log.push(entry); if (s.log.length > 2000) s.log.splice(0, s.log.length - 2000); onEvent({type: 'message', entry}); };
  s.setState = (state, detail) => { s.state = state; onEvent({type: 'state', state, detail}); };
  const client = connect(address);
  client.on('error', e => { if (s.state !== 'closed') { s.add('error', e.code === 'ECONNREFUSED' ? 'Nothing answered at ' + address + ' (ECONNREFUSED).' : 'The connection failed: ' + e.message); s.setState('closed', 'Connection failed'); } });
  const headers = {':method': 'POST', ':path': m.path, 'content-type': 'application/grpc', te: 'trailers'};
  for (const h of metadata) if (h?.key && !/^(:|content-type$|te$|grpc-)/i.test(h.key)) headers[h.key.toLowerCase()] = String(h.value ?? '');
  const req = client.request(headers);
  let pending = Buffer.alloc(0), sent = 0;
  req.on('response', h => s.setState('open', 'HTTP/2 ' + h[':status']));
  req.on('data', chunk => {
    pending = Buffer.concat([pending, chunk]);
    while (pending.length >= 5) {
      if (pending[0] !== 0) { s.add('error', 'The server sent a compressed message, which is not supported.'); req.close(http2.constants.NGHTTP2_CANCEL); return; }
      const length = pending.readUInt32BE(1);
      if (pending.length < 5 + length) break;
      const body = pending.subarray(5, 5 + length); pending = pending.subarray(5 + length);
      try { s.add('in', JSON.stringify(decodeMessage(proto, m.responseType, body, scope))); } catch (error) { s.add('error', 'A message could not be read: ' + error.message); }
    }
  });
  req.on('trailers', t => { const code = Number(t['grpc-status'] ?? 2); s.add(code === 0 ? 'info' : 'error', (GRPC_STATUS[code] ?? String(code)) + (t['grpc-message'] ? ': ' + decodeURIComponent(String(t['grpc-message'])) : '')); });
  req.on('error', e => s.add('error', 'The call failed: ' + e.message));
  req.on('close', () => { s.requestOpen = false; client.close(); s.setState('closed', 'Call ended'); });
  s.send = text => {
    if (!m.clientStream && sent >= 1) throw new Error(m.name + ' takes one request message; the server now streams its answers.');
    if (!s.requestOpen || req.writableEnded) throw new Error('The request side of this call is closed.');
    let value; try { value = JSON.parse(String(text)); } catch { throw new Error('Type the message as JSON.'); }
    if (Array.isArray(value)) throw new Error('Type one message at a time.');
    req.write(frame(encodeMessage(proto, m.requestType, value, scope)));
    sent++; s.add('out', JSON.stringify(value));
    if (!m.clientStream) { req.end(); s.requestOpen = false; }
  };
  s.end = () => { if (!req.writableEnded) { req.end(); s.requestOpen = false; s.add('info', 'Finished sending; waiting for the server.'); } };
  s.close = () => { try { req.close(http2.constants.NGHTTP2_CANCEL); } catch { /* already closed */ } client.close(); };
  return s;
}
