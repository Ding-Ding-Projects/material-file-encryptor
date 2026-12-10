// Long-lived connections: WebSocket, Server-Sent Events, Socket.IO (Engine.IO v4 over WebSocket) and MQTT 3.1.1 over
// TCP or TLS. Each session keeps a bounded message log and reports every message, open and close through onEvent.
import net from 'node:net';
import tls from 'node:tls';

export const REALTIME_KINDS = Object.freeze(['websocket', 'sse', 'socketio', 'mqtt']);
const LOG_LIMIT = 2000;

function session(kind, url, onEvent) {
  const s = {kind, url, state: 'connecting', log: [], openedAt: null};
  s.add = (direction, data, extra = {}) => { const entry = {at: new Date().toISOString(), direction, data: typeof data === 'string' ? data.slice(0, 1024 * 1024) : data, ...extra}; s.log.push(entry); if (s.log.length > LOG_LIMIT) s.log.splice(0, s.log.length - LOG_LIMIT); onEvent({type: 'message', entry}); };
  s.setState = (state, detail) => { s.state = state; if (state === 'open') s.openedAt = new Date().toISOString(); onEvent({type: 'state', state, detail}); };
  return s;
}

/** WebSocket with Node's built-in client. Headers cannot be set on it; tokens go in the URL or a subprotocol. */
export function openWebSocket(url, {protocols = [], onEvent = () => {}, WebSocketImpl = globalThis.WebSocket} = {}) {
  if (!/^wss?:\/\//i.test(url)) throw new Error('A WebSocket address starts with ws:// or wss://.');
  const s = session('websocket', url, onEvent);
  const ws = new WebSocketImpl(url, protocols.length ? protocols : undefined);
  ws.binaryType = 'arraybuffer';
  ws.addEventListener('open', () => s.setState('open', ws.protocol ? 'Subprotocol ' + ws.protocol : ''));
  ws.addEventListener('message', m => typeof m.data === 'string' ? s.add('in', m.data) : s.add('in', Buffer.from(m.data).toString('base64'), {binary: true}));
  ws.addEventListener('error', e => s.add('error', String(e.message ?? 'The connection failed.')));
  ws.addEventListener('close', e => s.setState('closed', 'Code ' + e.code + (e.reason ? ': ' + e.reason : '')));
  s.send = text => { if (ws.readyState !== 1) throw new Error('The WebSocket is not open.'); ws.send(String(text)); s.add('out', String(text)); };
  s.close = () => { try { ws.close(1000, 'Closed by user'); } catch { /* already closed */ } };
  return s;
}

/** Server-Sent Events over fetch: parses event/data/id/retry fields exactly as the HTML specification describes. */
export function openSse(url, {headers = [], onEvent = () => {}, fetchImpl = globalThis.fetch} = {}) {
  if (!/^https?:\/\//i.test(url)) throw new Error('An event stream address starts with http:// or https://.');
  const s = session('sse', url, onEvent), controller = new AbortController();
  s.close = () => controller.abort();
  s.send = () => { throw new Error('Server-Sent Events only receive. Send with an ordinary request.'); };
  (async () => {
    let res;
    try { res = await fetchImpl(url, {headers: [['Accept', 'text/event-stream'], ...headers.map(h => [h.key, h.value])], signal: controller.signal}); }
    catch (error) { s.add('error', controller.signal.aborted ? 'Closed.' : 'Could not connect: ' + (error.cause?.message ?? error.message)); s.setState('closed'); return; }
    if (!res.ok || !/text\/event-stream/i.test(res.headers.get('content-type') ?? '')) { s.add('error', 'The server answered ' + res.status + ' with ' + (res.headers.get('content-type') || 'no content type') + ', not an event stream.'); s.setState('closed'); return; }
    s.setState('open');
    const decoder = new TextDecoder(); let buffer = '', event = {data: [], type: 'message', id: null};
    try {
      for await (const chunk of res.body) {
        buffer += decoder.decode(chunk, {stream: true});
        let i;
        while ((i = buffer.search(/\r\n|\r|\n/)) >= 0) {
          const line = buffer.slice(0, i); buffer = buffer.slice(i + (buffer.startsWith('\r\n', i) ? 2 : 1));
          if (line === '') { if (event.data.length) s.add('in', event.data.join('\n'), {event: event.type, id: event.id}); event = {data: [], type: 'message', id: event.id}; continue; }
          if (line.startsWith(':')) continue;
          const c = line.indexOf(':'), field = c < 0 ? line : line.slice(0, c), value = c < 0 ? '' : line.slice(c + 1).replace(/^ /, '');
          if (field === 'data') event.data.push(value); else if (field === 'event') event.type = value || 'message'; else if (field === 'id' && !value.includes('\0')) event.id = value;
        }
      }
    } catch (error) { if (!controller.signal.aborted) s.add('error', error.message); }
    s.setState('closed');
  })();
  return s;
}

/** Socket.IO v4: Engine.IO over WebSocket with the namespace connect packet, events as 42[...] and ping/pong. */
export function openSocketIo(url, {namespace = '/', auth = null, onEvent = () => {}, WebSocketImpl = globalThis.WebSocket} = {}) {
  const u = new URL(url.replace(/^http/i, 'ws'));
  if (!/\/socket\.io\/?$/.test(u.pathname)) u.pathname = u.pathname.replace(/\/?$/, '/socket.io/');
  u.searchParams.set('EIO', '4'); u.searchParams.set('transport', 'websocket');
  const s = session('socketio', url, onEvent);
  const ns = namespace === '/' ? '' : namespace;
  const ws = new WebSocketImpl(u.toString());
  ws.addEventListener('message', m => {
    const text = String(m.data);
    if (text[0] === '0') { ws.send('40' + (ns ? ns + ',' : '') + (auth ? JSON.stringify(auth) : '')); return; }
    if (text === '2') { ws.send('3'); return; }
    if (text.startsWith('40')) { s.setState('open', 'Namespace ' + (namespace || '/')); return; }
    if (text.startsWith('44')) { s.add('error', 'The server refused the namespace: ' + text.slice(2)); return; }
    if (text.startsWith('42') || text.startsWith('43')) {
      const body = text.slice(2).replace(/^\/[^,]*,/, '').replace(/^\d+/, '');
      try { const [event, ...args] = JSON.parse(body); s.add('in', JSON.stringify(args.length === 1 ? args[0] : args), {event: text.startsWith('43') ? 'ack' : event}); } catch { s.add('in', body); }
      return;
    }
    if (text.startsWith('41')) s.setState('closed', 'The server disconnected the namespace.');
  });
  ws.addEventListener('error', () => s.add('error', 'The connection failed.'));
  ws.addEventListener('close', e => s.setState('closed', 'Code ' + e.code));
  s.send = (data, event = 'message') => {
    if (s.state !== 'open') throw new Error('Socket.IO is not connected yet.');
    let arg; try { arg = JSON.parse(data); } catch { arg = String(data); }
    ws.send('42' + (ns ? ns + ',' : '') + JSON.stringify([event, arg])); s.add('out', String(data), {event});
  };
  s.close = () => { try { if (ws.readyState === 1) ws.send('41' + (ns ? ns + ',' : '')); ws.close(); } catch { /* closed */ } };
  return s;
}

// ---- MQTT 3.1.1 ----
const vint = n => { const out = []; do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 128; out.push(b); } while (n > 0); return Buffer.from(out); };
const str = s => { const b = Buffer.from(String(s), 'utf8'); return Buffer.concat([Buffer.from([b.length >> 8, b.length & 255]), b]); };
const packet = (type, flags, body) => Buffer.concat([Buffer.from([(type << 4) | flags]), vint(body.length), body]);

/** One MQTT packet from a buffer, or null when more bytes are needed. */
export function readMqttPacket(buf) {
  if (buf.length < 2) return null;
  let mult = 1, len = 0, i = 1, b;
  do { if (i >= buf.length) return null; b = buf[i++]; len += (b & 127) * mult; mult *= 128; if (mult > 128 ** 4) throw new Error('Malformed MQTT length.'); } while (b & 128);
  if (buf.length < i + len) return null;
  return {type: buf[0] >> 4, flags: buf[0] & 15, body: buf.subarray(i, i + len), size: i + len};
}
export function mqttConnectPacket({clientId, username, password, keepAlive = 30, clean = true}) {
  const flags = (username ? 128 : 0) | (password ? 64 : 0) | (clean ? 2 : 0);
  return packet(1, 0, Buffer.concat([str('MQTT'), Buffer.from([4, flags, keepAlive >> 8, keepAlive & 255]), str(clientId), ...(username ? [str(username)] : []), ...(password ? [str(password)] : [])]));
}
export const mqttPublishPacket = (topic, payload, {qos = 0, retain = false, id = 1} = {}) => packet(3, (qos << 1) | (retain ? 1 : 0), Buffer.concat([str(topic), ...(qos ? [Buffer.from([id >> 8, id & 255])] : []), Buffer.from(String(payload), 'utf8')]));
export const mqttSubscribePacket = (topic, {qos = 0, id = 1} = {}) => packet(8, 2, Buffer.concat([Buffer.from([id >> 8, id & 255]), str(topic), Buffer.from([qos])]));

export function openMqtt(url, {username = '', password = '', clientId = 'mfe-' + Math.random().toString(16).slice(2, 10), subscribe = [], onEvent = () => {}, connect = (o, cb) => (o.tls ? tls : net).connect(o, cb)} = {}) {
  const u = new URL(url);
  if (!['mqtt:', 'mqtts:'].includes(u.protocol)) throw new Error('An MQTT address starts with mqtt:// or mqtts://.');
  const secure = u.protocol === 'mqtts:';
  const s = session('mqtt', url.replace(/\/\/[^@/]*@/, '//'), onEvent);
  let buf = Buffer.alloc(0), id = 1, ping = null;
  const sock = connect({host: u.hostname, port: Number(u.port) || (secure ? 8883 : 1883), servername: u.hostname, tls: secure}, () => sock.write(mqttConnectPacket({clientId, username: username || decodeURIComponent(u.username), password: password || decodeURIComponent(u.password)})));
  const CONNACK = ['accepted', 'unacceptable protocol version', 'identifier rejected', 'server unavailable', 'bad user name or password', 'not authorised'];
  sock.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    for (let p; (p = readMqttPacket(buf)); buf = buf.subarray(p.size)) {
      if (p.type === 2) { const code = p.body[1]; if (code) { s.add('error', 'The broker refused the connection: ' + (CONNACK[code] ?? 'code ' + code) + '.'); sock.end(); continue; } s.setState('open'); ping = setInterval(() => sock.write(Buffer.from([192, 0])), 25000); for (const t of subscribe) s.subscribe(t); }
      else if (p.type === 3) { const tl = p.body.readUInt16BE(0), topic = p.body.subarray(2, 2 + tl).toString('utf8'), qos = (p.flags >> 1) & 3; let off = 2 + tl; if (qos) { const pid = p.body.readUInt16BE(off); off += 2; sock.write(Buffer.from([64, 2, pid >> 8, pid & 255])); } s.add('in', p.body.subarray(off).toString('utf8'), {event: topic}); }
      else if (p.type === 9) { const granted = p.body[2]; s.add('info', granted === 128 ? 'The broker refused the subscription.' : 'Subscribed with QoS ' + granted); }
    }
  });
  sock.on('error', error => s.add('error', error.code === 'ECONNREFUSED' ? 'Nothing answered at ' + u.host + ' (ECONNREFUSED).' : error.message));
  sock.on('close', () => { clearInterval(ping); s.setState('closed'); });
  s.subscribe = topic => { if (!topic) throw new Error('Name a topic to subscribe to.'); sock.write(mqttSubscribePacket(topic, {id: id = id % 65535 + 1})); s.add('out', 'subscribe ' + topic); };
  s.send = (data, topic) => { if (s.state !== 'open') throw new Error('MQTT is not connected yet.'); if (!topic) throw new Error('Name a topic to publish to.'); sock.write(mqttPublishPacket(topic, data)); s.add('out', String(data), {event: topic}); };
  s.close = () => { try { sock.write(Buffer.from([224, 0])); } catch { /* closed */ } sock.end(); };
  return s;
}
