import test from 'node:test';
import assert from 'node:assert/strict';
import http2 from 'node:http2';
import {parseProto, encodeMessage, decodeMessage, frame, unframe, grpcCall} from '../src/features/api-machine/grpc.js';

const PROTO = `
syntax = "proto3";
package shop.v1; // a comment
import "google/protobuf/empty.proto";
option go_package = "x";
enum Status { STATUS_UNSPECIFIED = 0; OPEN = 1; CLOSED = 2; }
message Money { string currency = 1; int64 units = 2; sint32 nanos = 3; }
message Order {
  string id = 1;
  Status status = 2;
  Money total = 3;
  repeated string tags = 4;
  map<string, int32> counts = 5;
  repeated int32 lines = 6 [packed = true];
  oneof who { string user_name = 7; uint64 user_id = 8; }
  bool gift = 9; double weight = 10; bytes note = 11;
  message Line { string sku = 1; } repeated Line items = 12;
}
message GetOrderRequest { string id = 1; }
service Orders {
  rpc GetOrder (GetOrderRequest) returns (Order);
  rpc Watch (GetOrderRequest) returns (stream Order) {}
  rpc Upload (stream GetOrderRequest) returns (Order);
  rpc Chat (stream GetOrderRequest) returns (stream Order);
}`;

const order = {id: 'ord_1', status: 'OPEN', total: {currency: 'HKD', units: '-9007199254740993', nanos: -5}, tags: ['a', 'b'], counts: {har: 2, siu: 3}, lines: [1, 300, -1], userName: 'alice', gift: true, weight: 1.5, note: Buffer.from('hi').toString('base64'), items: [{sku: 'x'}]};

test('proto3 parsing and protobuf round trips', () => {
  const p = parseProto(PROTO);
  assert.equal(p.package, 'shop.v1');
  assert.deepEqual(p.services[0].methods.map(m => [m.path, m.serverStream]), [['/shop.v1.Orders/GetOrder', false], ['/shop.v1.Orders/Watch', true], ['/shop.v1.Orders/Upload', false], ['/shop.v1.Orders/Chat', true]]);
  assert.deepEqual(p.imports, []);
  const bytes = encodeMessage(p, 'Order', order);
  const back = decodeMessage(p, 'Order', bytes);
  assert.deepEqual(back, {id: 'ord_1', status: 'OPEN', total: {currency: 'HKD', units: '-9007199254740993', nanos: -5}, tags: ['a', 'b'], counts: {har: 2, siu: 3}, lines: [1, 300, -1], user_name: 'alice', gift: true, weight: 1.5, note: 'aGk=', items: [{sku: 'x'}]});
  // Known bytes: field 1 string "hi" is 0a 02 68 69; field 2 enum 1 is 10 01.
  assert.equal(encodeMessage(p, 'Order', {id: 'hi', status: 'OPEN'}).toString('hex'), '0a0268691001');
  assert.throws(() => encodeMessage(p, 'Order', {nope: 1}), /has no field named nope/);
  assert.throws(() => encodeMessage(p, 'Order', {status: 'LOST'}), /no enum value LOST/);
  assert.throws(() => parseProto('syntax = "proto2"; message A {}'), /Only proto3/);
  assert.deepEqual(unframe(Buffer.concat([frame(Buffer.from('ab')), frame(Buffer.alloc(0))])).map(b => b.toString()), ['ab', '']);
});

test('a unary call against a local HTTP/2 gRPC server, with metadata and errors', async () => {
  const p = parseProto(PROTO);
  const server = http2.createServer();
  server.on('stream', (stream, headers) => {
    const chunks = [];
    stream.on('data', c => chunks.push(c));
    stream.on('end', () => {
      const req = decodeMessage(p, 'GetOrderRequest', unframe(Buffer.concat(chunks))[0]);
      if (headers.authorization !== 'Bearer t') { stream.respond({':status': 200, 'content-type': 'application/grpc'}, {waitForTrailers: true}); stream.on('wantTrailers', () => stream.sendTrailers({'grpc-status': '16', 'grpc-message': encodeURIComponent('no token here')})); stream.end(); return; }
      stream.respond({':status': 200, 'content-type': 'application/grpc', 'x-served-by': 'test'}, {waitForTrailers: true});
      stream.on('wantTrailers', () => stream.sendTrailers({'grpc-status': '0'}));
      stream.end(frame(encodeMessage(p, 'Order', {...order, id: req.id})));
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const address = 'http://127.0.0.1:' + server.address().port;
  try {
    const ok = await grpcCall({address, proto: p, method: 'shop.v1.Orders/GetOrder', request: {id: 'ord_9'}, metadata: [{key: 'Authorization', value: 'Bearer t'}]});
    assert.equal(ok.statusName, 'OK');
    assert.equal(ok.response.id, 'ord_9');
    assert.equal(ok.response.total.units, '-9007199254740993');
    assert.equal(ok.headers['x-served-by'], 'test');
    const denied = await grpcCall({address, proto: p, method: '/shop.v1.Orders/GetOrder', request: {id: 'x'}});
    assert.deepEqual([denied.statusName, denied.message, denied.response], ['UNAUTHENTICATED', 'no token here', null]);
    await assert.rejects(grpcCall({address, proto: p, method: 'shop.v1.Orders/Nope'}), /not in the loaded/);
    await assert.rejects(grpcCall({address: 'http://127.0.0.1:1', proto: p, method: 'shop.v1.Orders/GetOrder'}), /ECONNREFUSED|failed/);
  } finally { await new Promise(r => server.close(r)); }
});

test('the service loads .proto files, writes a sample request and calls with environment values', async () => {
  const fs = await import('node:fs/promises'), os = await import('node:os'), path = await import('node:path'), {randomUUID} = await import('node:crypto');
  const {createApiMachineService} = await import('../src/features/api-machine/service.js');
  const p = parseProto(PROTO);
  const server = http2.createServer();
  server.on('stream', (stream, headers) => { const chunks = []; stream.on('data', c => chunks.push(c)); stream.on('end', () => { stream.respond({':status': 200, 'content-type': 'application/grpc'}, {waitForTrailers: true}); stream.on('wantTrailers', () => stream.sendTrailers({'grpc-status': '0'})); stream.end(frame(encodeMessage(p, 'Order', {id: 'echo ' + headers['x-key']}))); }); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const data = await fs.mkdtemp(path.join(os.tmpdir(), 'grpc-'));
  try {
    const svc = createApiMachineService({dataDir: data, randomUUID, protect: t => 'P' + t, unprotect: t => t.slice(1)});
    await assert.rejects(svc.dispatch('grpcLoad', {text: 'syntax = "proto3"; message A {}', name: 'a.proto'}), /no service/);
    const loaded = await svc.dispatch('grpcLoad', {text: PROTO, name: 'shop.proto'});
    assert.deepEqual(loaded.services[0].methods.map(m => m.streaming), [false, true, true, true]);
    assert.equal((await svc.dispatch('grpcProtos')).length, 1);
    const sample = JSON.parse((await svc.dispatch('grpcSample', {protoId: loaded.id, method: '/shop.v1.Orders/GetOrder'})).request);
    assert.deepEqual(sample, {id: ''});
    const env = await svc.dispatch('saveEnvironment', {environment: {name: 'E', values: [{key: 'host', value: '127.0.0.1:' + server.address().port}, {key: 'key', value: 'grpc-secret-9', type: 'secret'}]}});
    const out = await svc.dispatch('grpcCall', {protoId: loaded.id, address: 'grpc://{{host}}', method: '/shop.v1.Orders/GetOrder', request: '{"id": "x"}', metadata: [{key: 'x-key', value: '{{key}}'}], environmentId: env.id});
    assert.equal(out.statusName, 'OK');
    assert.equal(out.response.id, 'echo •••', 'a secret echoed back is masked');
    assert.doesNotMatch(JSON.stringify(out) + JSON.stringify(await svc.dispatch('history')), /grpc-secret-9/);
    await assert.rejects(svc.dispatch('grpcCall', {protoId: loaded.id, address: 'ftp://x', method: '/shop.v1.Orders/GetOrder', request: '{}'}), /host:port/);
    await assert.rejects(svc.dispatch('grpcCall', {protoId: loaded.id, address: 'http://h:1', method: '/shop.v1.Orders/GetOrder', request: '{'}), /not valid JSON/);
    await svc.dispatch('grpcRemove', {id: loaded.id});
    assert.equal((await svc.dispatch('grpcProtos')).length, 0);
  } finally { await new Promise(r => server.close(r)); await fs.rm(data, {recursive: true, force: true}); }
});

test('server, client and bidirectional streaming calls send and receive every message', async () => {
  const p = parseProto(PROTO);
  const server = http2.createServer();
  server.on('stream', (stream, headers) => {
    const chunks = [];
    stream.on('data', c => chunks.push(c));
    stream.on('end', async () => {
      const ids = unframe(Buffer.concat(chunks)).map(b => decodeMessage(p, 'GetOrderRequest', b).id);
      stream.respond({':status': 200, 'content-type': 'application/grpc'}, {waitForTrailers: true});
      const path = headers[':path'];
      if (path.endsWith('/Watch')) {
        for (const status of ['OPEN', 'CLOSED']) { stream.write(frame(encodeMessage(p, 'Order', {id: ids[0], status}))); await new Promise(r => setTimeout(r, 15)); }
        stream.on('wantTrailers', () => stream.sendTrailers(ids[0] === 'cut' ? {'grpc-status': '4', 'grpc-message': 'took too long'} : {'grpc-status': '0'}));
        stream.end();
      } else if (path.endsWith('/Upload')) {
        stream.on('wantTrailers', () => stream.sendTrailers({'grpc-status': '0'}));
        stream.end(frame(encodeMessage(p, 'Order', {id: ids.join('+'), tags: ids})));
      } else {
        stream.on('wantTrailers', () => stream.sendTrailers({'grpc-status': '0'}));
        stream.end(Buffer.concat(ids.map(id => frame(encodeMessage(p, 'Order', {id: 'echo-' + id})))));
      }
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const address = 'http://127.0.0.1:' + server.address().port;
  try {
    const watch = await grpcCall({address, proto: p, method: 'shop.v1.Orders/Watch', request: {id: 'o1'}});
    assert.equal(watch.statusName, 'OK');
    assert.deepEqual(watch.responses.map(r => r.message.status), ['OPEN', 'CLOSED']);
    assert.ok(watch.responses[1].at >= watch.responses[0].at);
    assert.deepEqual(watch.streaming, {client: false, server: true});
    const cut = await grpcCall({address, proto: p, method: 'shop.v1.Orders/Watch', request: {id: 'cut'}});
    assert.deepEqual([cut.statusName, cut.message, cut.responses.length], ['DEADLINE_EXCEEDED', 'took too long', 2], 'messages before an error status are kept');
    await assert.rejects(grpcCall({address, proto: p, method: 'shop.v1.Orders/Watch', request: [{id: 'a'}, {id: 'b'}]}), /one request message/);
    const upload = await grpcCall({address, proto: p, method: 'shop.v1.Orders/Upload', request: [{id: 'a'}, {id: 'b'}, {id: 'c'}]});
    assert.deepEqual([upload.sent, upload.response.id, upload.response.tags], [3, 'a+b+c', ['a', 'b', 'c']]);
    const chat = await grpcCall({address, proto: p, method: 'shop.v1.Orders/Chat', request: [{id: 'x'}, {id: 'y'}]});
    assert.deepEqual(chat.responses.map(r => r.message.id), ['echo-x', 'echo-y']);
    await assert.rejects(grpcCall({address, proto: p, method: 'shop.v1.Orders/Upload', request: [{id: 'a'}, {nope: 1}]}), /Message 2: .*no field named nope/);
  } finally { await new Promise(r => server.close(r)); }
});
