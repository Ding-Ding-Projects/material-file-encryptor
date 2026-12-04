import test from 'node:test';
import assert from 'node:assert/strict';
import {addToWhitelist, removeFromWhitelist, parseJoinEvents, blockedNames, createVisitorApprovals, validateSettings, newCode, logTime, DEFAULT_SETTINGS} from '../src/features/server-manager/whitelist/visitor-approval.js';
import {createApprovalPages, page} from '../src/main/whitelist-approval-server.js';

const uuid = '0f8fad5b-d9cb-469f-a165-70867728950e';
const settings = {...DEFAULT_SETTINGS, enabled: true};

test('codes avoid look-alike characters and settings stay in their bounds', () => {
  for (let i = 0; i < 50; i++) assert.match(newCode(), /^[2-9A-HJ-NP-Z]{3}-[2-9A-HJ-NP-Z]{3}$/);
  assert.deepEqual(validateSettings({enabled: true, lifeMinutes: 15}), {...DEFAULT_SETTINGS, enabled: true, lifeMinutes: 15});
  assert.throws(() => validateSettings({lifeMinutes: 16}));
  assert.throws(() => validateSettings({port: 80}));
});

test('refused joins are read from vanilla and Paper log lines with the verified account id', () => {
  const now = new Date(2026, 11, 4, 17, 10, 0).getTime();
  const lines = ['[17:06:10] [User Authenticator #1/INFO]: UUID of player Steve_42 is ' + uuid, '[17:06:11] [Server thread/INFO]: Steve_42 (/192.168.1.40:51234) lost connection: You are not white-listed on this server!', '[17:06:12] [Server thread/INFO]: Alex joined the game'];
  const events = parseJoinEvents(lines, {at: line => logTime(line, now)});
  assert.equal(events.length, 1);
  assert.equal(events[0].name, 'Steve_42'); assert.equal(events[0].uuid, uuid);
  assert.equal(logTime('[23:59:00] x', now) < now, true, 'a later clock time belongs to yesterday');
});

test('whitelist.json only ever grows by verified accounts, and revoking removes one name', () => {
  const first = addToWhitelist('', {name: 'Steve_42', uuid});
  assert.equal(first.added, true);
  assert.equal(addToWhitelist(first.text, {name: 'steve_42', uuid}).added, false);
  assert.throws(() => addToWhitelist(first.text, {name: 'Alex', uuid: null}), /verified account/);
  assert.throws(() => addToWhitelist('{not json', {name: 'Alex', uuid}), /left unchanged/);
  assert.deepEqual(JSON.parse(removeFromWhitelist(first.text, 'STEVE_42').text), []);
});

test('a code only approves a refused join that came after it, and banned players and operators never get one', () => {
  let clock = 1_000_000;
  const approvals = createVisitorApprovals({now: () => clock, random: () => 0});
  const blocked = blockedNames({bannedText: JSON.stringify([{name: 'Griefer99'}]), opsText: JSON.stringify([{name: 'Op_Admin'}])});
  assert.throws(() => approvals.request('Griefer99', {settings, blocked}), /cannot approve itself/);
  assert.throws(() => approvals.request('Op_Admin', {settings, blocked}), /cannot approve itself/);
  assert.throws(() => approvals.request('Steve_42', {settings, onlineMode: false}), /offline mode/);
  assert.throws(() => approvals.request('Steve_42', {settings: {...settings, enabled: false}}), /off/);
  const {code} = approvals.request('Steve_42', {settings, blocked});
  assert.deepEqual(approvals.confirm([{name: 'Steve_42', uuid, at: clock - 1}]), [], 'an older refusal proves nothing');
  assert.deepEqual(approvals.check('Steve_42', code, {settings}).state, 'waiting');
  const ready = approvals.confirm([{name: 'Steve_42', uuid, at: clock + 5}]);
  assert.deepEqual(ready, [{name: 'Steve_42', uuid}]);
  approvals.settle('Steve_42', {ok: true});
  assert.equal(approvals.check('Steve_42', code, {settings}).state, 'approved');
  assert.ok(!JSON.stringify(approvals.history).includes(code), 'history never keeps codes');
  assert.ok(approvals.history.some(item => item.outcome === 'approved'));
  clock += 6 * 60000;
  assert.equal(approvals.check('Steve_42', code, {settings}).state, 'none');
});

test('wrong codes use up tries and the hourly limit holds', () => {
  const clock = 5_000_000, approvals = createVisitorApprovals({now: () => clock});
  approvals.request('Alex', {settings});
  assert.equal(approvals.check('Alex', 'AAA-AAA', {settings}).state, 'wrong');
  approvals.check('Alex', 'AAA-AAA', {settings});
  assert.equal(approvals.check('Alex', 'AAA-AAA', {settings}).state, 'closed');
  for (let i = 0; i < 3; i++) approvals.request('Alex', {settings});
  assert.throws(() => approvals.request('Alex', {settings}), /Too many codes/);
});

test('the approval page is self-contained, escapes the server name and serves only /approve', async () => {
  const html = page('<Survival>');
  assert.ok(html.includes('&lt;Survival&gt;') && !html.includes('<Survival>'));
  assert.ok(!/https?:\/\//.test(html), 'no outside resources');
  const handlers = [];
  const fake = handler => { handlers.push(handler); return {listen: (_port, _host, done) => done(), once() {}, close: done => done(), listening: true}; };
  const asked = [];
  const pages = createApprovalPages({visitor: {servers: () => [{serverId: 'server-1', name: 'Survival', port: 8170}], request: async (id, name) => { asked.push([id, name]); return {code: 'ABC-DEF'}; }, check: async () => ({state: 'waiting'})}, createServer: fake});
  await pages.sync();
  assert.deepEqual(pages.status('server-1').port, 8170);
  const call = (method, url, body) => new Promise(resolve => {
    const request = {method, url, headers: {'content-type': 'application/json'}, socket: {remoteAddress: '10.0.0.2'}, on(event, fn) { if (event === 'data' && body) fn(Buffer.from(JSON.stringify(body))); if (event === 'end') fn(); return this; }, destroy() {}};
    const response = {writeHead(status, headers) { this.status = status; this.headers = headers; }, end(text) { resolve({status: this.status, headers: this.headers, text}); }};
    handlers[0](request, response);
  });
  assert.equal((await call('GET', '/approve')).status, 200);
  assert.equal((await call('GET', '/console')).status, 404);
  const asked1 = await call('POST', '/approve/request', {name: 'Steve_42'});
  assert.equal(JSON.parse(asked1.text).code, 'ABC-DEF');
  assert.deepEqual(asked, [['server-1', 'Steve_42']]);
  assert.match(asked1.headers['content-security-policy'], /default-src 'none'/);
  await pages.close();
});
