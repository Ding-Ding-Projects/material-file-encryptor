import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createHash, randomUUID} from 'node:crypto';
import {openWebSocket, openSse, openSocketIo, openMqtt, readMqttPacket, mqttConnectPacket, mqttPublishPacket} from '../src/features/api-machine/realtime.js';
import {createApiMachineService} from '../src/features/api-machine/service.js';

const until = async (check, ms = 3000) => { const end = Date.now() + ms; while (Date.now() < end) { if (check()) return; await new Promise(r => setTimeout(r, 10)); } throw new Error('timed out'); };

/** A minimal RFC 6455 server: text frames only, enough to talk to Node's WebSocket client. */
async function wsServer(onText) {
  const server = http.createServer();
  server.on('upgrade', (req, socket) => {
    const accept = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    const proto = req.headers['sec-websocket-protocol']?.split(',')[0]?.trim();
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + (proto ? '\r\nSec-WebSocket-Protocol: ' + proto : '') + '\r\n\r\n');
    const send = text => { const b = Buffer.from(text); socket.write(Buffer.concat([Buffer.from(b.length < 126 ? [129, b.length] : [129, 126, b.length >> 8, b.length & 255]), b])); };
    let buf = Buffer.alloc(0);
    socket.on('data', d => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 6) {
        let len = buf[1] & 127, off = 2;
        if (len === 126) { len = buf.readUInt16BE(2); off = 4; }
        if (buf.length < off + 4 + len) return;
        const mask = buf.subarray(off, off + 4), data = Buffer.from(buf.subarray(off + 4, off + 4 + len).map((b, i) => b ^ mask[i % 4]));
        const op = buf[0] & 15; buf = buf.subarray(off + 4 + len);
        if (op === 8) { socket.end(Buffer.from([136, 0])); return; }
        if (op === 1) onText(data.toString(), send, req);
      }
    });
    socket.on('error', () => {});
    onText(null, send, req);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return {url: 'ws://127.0.0.1:' + server.address().port, close: () => { server.closeAllConnections?.(); return new Promise(r => server.close(r)); }};
}

test('WebSocket: open with a subprotocol, send, receive, close', async () => {
  const srv = await wsServer((text, send) => { if (text === null) send('hello'); else send('echo:' + text); });
  try {
    const events = [];
    const s = openWebSocket(srv.url + '/chat', {protocols: ['chat.v1'], onEvent: e => events.push(e)});
    await until(() => s.log.some(m => m.data === 'hello'));
    assert.equal(s.state, 'open');
    s.send('hi');
    await until(() => s.log.some(m => m.data === 'echo:hi'));
    assert.deepEqual(s.log.map(m => [m.direction, m.data]), [['in', 'hello'], ['out', 'hi'], ['in', 'echo:hi']]);
    assert.ok(events.some(e => e.type === 'state' && /chat\.v1/.test(e.detail)));
    s.close();
    await until(() => s.state === 'closed');
    assert.throws(() => openWebSocket('http://x'), /ws:\/\//);
  } finally { await srv.close(); }
});

test('Server-Sent Events follow the field rules and refuse a non-stream answer', async () => {
  const server = http.createServer((req, res) => {
    if (req.url === '/plain') { res.end('nope'); return; }
    res.writeHead(200, {'content-type': 'text/event-stream'});
    res.write(': comment\n\ndata: one\n\nevent: update\nid: 7\ndata: line 1\ndata: line 2\r\n\r\ndata:no-space\n\n');
    setTimeout(() => res.end(), 30);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const s = openSse(base + '/stream', {headers: [{key: 'Authorization', value: 'Bearer x'}]});
    await until(() => s.state === 'closed');
    assert.deepEqual(s.log.map(m => [m.event, m.data, m.id]), [['message', 'one', null], ['update', 'line 1\nline 2', '7'], ['message', 'no-space', '7']]);
    const bad = openSse(base + '/plain');
    await until(() => bad.state === 'closed');
    assert.match(bad.log[0].data, /not an event stream/);
  } finally { await new Promise(r => server.close(r)); }
});

test('Socket.IO v4: handshake, namespace connect, events both ways, ping answered', async () => {
  let pong = false;
  const srv = await wsServer((text, send, req) => {
    if (text === null) { assert.match(req.url, /^\/socket\.io\/\?EIO=4&transport=websocket/); send('0{"sid":"abc","pingInterval":25000,"pingTimeout":20000}'); return; }
    if (text.startsWith('40')) { send('40/chat,{"sid":"ns1"}'); send('2'); return; }
    if (text === '3') { pong = true; return; }
    if (text.startsWith('42/chat,')) { const [event, arg] = JSON.parse(text.slice(8)); send('42/chat,' + JSON.stringify(['reply', {got: arg, event}])); }
  });
  try {
    const s = openSocketIo(srv.url.replace('ws', 'http'), {namespace: '/chat'});
    await until(() => s.state === 'open');
    s.send('{"text":"hi"}', 'say');
    await until(() => s.log.some(m => m.event === 'reply'));
    assert.deepEqual(JSON.parse(s.log.find(m => m.event === 'reply').data), {got: {text: 'hi'}, event: 'say'});
    await until(() => pong);
    s.close();
  } finally { await srv.close(); }
});

test('MQTT 3.1.1: connect with credentials, subscribe, publish and receive, refused login', async () => {
  const subs = new Set(); const clients = new Set(); let lastConnect = null;
  const broker = net.createServer(sock => {
    clients.add(sock); let buf = Buffer.alloc(0);
    sock.on('data', d => {
      buf = Buffer.concat([buf, d]);
      for (let p; (p = readMqttPacket(buf)); buf = buf.subarray(p.size)) {
        if (p.type === 1) { lastConnect = p.body; const userOk = p.body.includes(Buffer.from('alice')) && p.body.includes(Buffer.from('pw')); sock.write(Buffer.from([32, 2, 0, userOk ? 0 : 4])); }
        if (p.type === 8) { const len = p.body.readUInt16BE(2); subs.add(p.body.subarray(4, 4 + len).toString()); sock.write(Buffer.from([144, 3, p.body[0], p.body[1], 0])); }
        if (p.type === 3) { const tl = p.body.readUInt16BE(0), topic = p.body.subarray(2, 2 + tl).toString(); if (subs.has(topic)) for (const c of clients) c.write(mqttPublishPacket(topic, p.body.subarray(2 + tl).toString())); }
        if (p.type === 12) sock.write(Buffer.from([208, 0]));
        if (p.type === 14) sock.end();
      }
    });
    sock.on('error', () => {}); sock.on('close', () => clients.delete(sock));
  });
  await new Promise(r => broker.listen(0, '127.0.0.1', r));
  const port = broker.address().port;
  try {
    const s = openMqtt('mqtt://alice:pw@127.0.0.1:' + port, {subscribe: ['home/temp']});
    await until(() => s.log.some(m => /Subscribed/.test(m.data)));
    assert.equal(s.url, 'mqtt://127.0.0.1:' + port, 'credentials never shown in the address');
    s.send('21.5', 'home/temp');
    await until(() => s.log.some(m => m.direction === 'in' && m.data === '21.5'));
    assert.equal(s.log.find(m => m.direction === 'in').event, 'home/temp');
    assert.ok(lastConnect.includes(Buffer.from('MQTT')));
    s.close(); await until(() => s.state === 'closed');
    const bad = openMqtt('mqtt://mallory:x@127.0.0.1:' + port);
    await until(() => bad.log.some(m => m.direction === 'error'));
    assert.match(bad.log[0].data, /bad user name or password/);
    assert.deepEqual([...mqttConnectPacket({clientId: 'c'}).subarray(0, 2)], [16, 13]);
  } finally { for (const c of clients) c.destroy(); await new Promise(r => broker.close(r)); }
});

test('the service opens realtime sessions with environment values and masks secrets in the log', async () => {
  const data = await fs.mkdtemp(path.join(os.tmpdir(), 'rt-'));
  const srv = await wsServer((text, send, req) => { if (text === null) send('token in url: ' + new URL(req.url, 'http://x').searchParams.get('t')); else send(text); });
  try {
    const events = [];
    const svc = createApiMachineService({dataDir: data, randomUUID, emit: e => events.push(e), protect: t => 'P' + t, unprotect: t => t.slice(1)});
    const env = await svc.dispatch('saveEnvironment', {environment: {name: 'L', values: [{key: 'ws', value: srv.url}, {key: 'live_token', value: 'secret-1234', type: 'secret'}]}});
    await assert.rejects(svc.dispatch('connect', {kind: 'websocket', url: '{{ws}}/?t={{nope}}', environmentId: env.id}), /Not set in the environment: \{\{nope\}\}/);
    const {sessionId, url} = await svc.dispatch('connect', {kind: 'websocket', url: '{{ws}}/?t={{live_token}}', environmentId: env.id});
    assert.doesNotMatch(url, /secret-1234/);
    await until(() => events.some(e => e.type === 'realtime' && e.entry?.direction === 'in'));
    await svc.dispatch('message', {sessionId, data: 'echo secret-1234 back'});
    await until(() => events.filter(e => e.entry?.direction === 'in').length >= 2);
    const shown = JSON.stringify(events) + JSON.stringify(await svc.dispatch('session', {sessionId})) + JSON.stringify(await svc.dispatch('sessions'));
    assert.doesNotMatch(shown, /secret-1234/);
    assert.match(shown, /token in url: •••/);
    await assert.rejects(svc.dispatch('subscribe', {sessionId, topic: 'x'}), /MQTT/);
    await assert.rejects(svc.dispatch('connect', {kind: 'grpc', url: 'x'}), /WebSocket, Server-Sent Events, Socket\.IO or MQTT/);
    assert.deepEqual(await svc.dispatch('disconnect', {sessionId}), {closed: true});
    await svc.close();
  } finally { await srv.close(); await fs.rm(data, {recursive: true, force: true}); }
});
