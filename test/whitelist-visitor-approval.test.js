import test from 'node:test';
import assert from 'node:assert/strict';
import {addToWhitelist, removeFromWhitelist, parseJoinEvents, blockedNames, createVisitorApprovals, validateSettings, newCode, logTime, DEFAULT_SETTINGS} from '../src/features/server-manager/whitelist/visitor-approval.js';
import {createApprovalPages, page, codePage} from '../src/main/whitelist-approval-server.js';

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

test('code mode: a join gets a code bound to its account; the code works once, expires, and wrong guesses are throttled', () => {
  let clock = 5_000_000, n = 0;
  const codeSettings = {...settings, mode: 'code', lifeMinutes: 2};
  const approvals = createVisitorApprovals({now: () => clock, random: max => (n++ * 7) % max});
  const other = createVisitorApprovals({now: () => clock});
  const blocked = blockedNames({bannedText: JSON.stringify([{name: 'Griefer99'}])});
  assert.match(approvals.issueForJoin({name: 'Steve_42', uuid}, {settings}).message, /operator/, 'page mode issues no join codes');
  assert.match(approvals.issueForJoin({name: 'Steve_42', uuid}, {settings: codeSettings, onlineMode: false}).message, /does not verify/);
  assert.match(approvals.issueForJoin({name: 'Griefer99', uuid}, {settings: codeSettings, blocked}).message, /operator/);
  assert.throws(() => approvals.issueForJoin({name: 'Steve_42', uuid: 'nope'}, {settings: codeSettings}), /Invalid join report/);
  const first = approvals.issueForJoin({name: 'Steve_42', uuid}, {settings: codeSettings});
  const second = approvals.issueForJoin({name: 'Steve_42', uuid}, {settings: codeSettings});
  assert.notEqual(first.code, second.code);
  assert.equal(approvals.redeem(first.code, {settings: codeSettings}).state, 'invalid', 'asking again replaces the earlier code');
  assert.equal(other.redeem(second.code, {settings: codeSettings}).state, 'invalid', 'a code never works on another server');
  assert.deepEqual(approvals.redeem(second.code.toLowerCase(), {settings: codeSettings}), {state: 'apply', name: 'Steve_42', uuid});
  assert.equal(approvals.redeem(second.code, {settings: codeSettings}).state, 'invalid', 'no replay');
  const late = approvals.issueForJoin({name: 'Alex_1', uuid}, {settings: codeSettings});
  clock += 2 * 60000 + 1;
  assert.equal(approvals.redeem(late.code, {settings: codeSettings}).state, 'invalid', 'expired');
  const banned = approvals.issueForJoin({name: 'Later_Ban', uuid}, {settings: codeSettings});
  const nowBlocked = blockedNames({bannedText: JSON.stringify([{name: 'Later_Ban'}])});
  assert.equal(approvals.redeem(banned.code, {settings: codeSettings, blocked: nowBlocked}).state, 'refused', 'eligibility is checked again at redemption');
  for (let i = 0; i < 9; i++) approvals.redeem('ZZZ-ZZ' + 'ABCDEFGHJ'[i], {settings: codeSettings});
  assert.throws(() => approvals.redeem('ZZZ-ZZZ', {settings: codeSettings}), /Too many wrong codes/);
  clock += 60001;
  assert.equal(approvals.redeem('ZZZ-ZZZ', {settings: codeSettings}).state, 'invalid', 'the throttle lifts after a minute');
  assert.ok(!JSON.stringify(approvals.history).includes(second.code));
  assert.throws(() => validateSettings({mode: 'link'}), /how visitors get a code/);
});

test('code mode pages: the visitor page asks only for the code, and the plugin listener is loopback-only and needs the token', async () => {
  const html = codePage('<Survival>');
  assert.ok(html.includes('Approval code') && !html.includes('Player name'));
  assert.ok(html.includes('&lt;Survival&gt;') && !/https?:\/\//.test(html));
  const servers = [];
  const fake = handler => { const s = {handler, listen: (port, host, done) => { s.port = port; s.host = host; done(); }, once() {}, close: done => done(), listening: true}; servers.push(s); return s; };
  const calls = [];
  const visitor = {servers: () => [{serverId: 'server-1', name: 'Survival', port: 8170, mode: 'code', pluginPort: 8171}],
    redeem: async (id, code) => { calls.push(['redeem', id, code]); return {state: 'approved'}; },
    join: async (id, token, body) => { calls.push(['join', id, token, body.name]); if (token !== 't'.repeat(43)) throw new Error('Not allowed.'); return {code: 'ABC-DEF', expiresInMinutes: 5}; },
    request: async () => { throw new Error('must not be called in code mode'); }};
  const pages = createApprovalPages({visitor, createServer: fake});
  await pages.sync();
  const plugin = servers.find(s => s.port === 8171), pagesServer = servers.find(s => s.port === 8170);
  assert.equal(plugin.host, '127.0.0.1', 'the plugin listener is never on the network');
  assert.equal(pages.status('server-1').plugin.port, 8171);
  const call = (server, method, url, body, headers = {}) => new Promise(resolve => {
    const request = {method, url, headers: {'content-type': 'application/json', ...headers}, socket: {remoteAddress: '127.0.0.1'}, on(event, fn) { if (event === 'data' && body) fn(Buffer.from(JSON.stringify(body))); if (event === 'end') fn(); return this; }, destroy() {}};
    const response = {writeHead(status, h) { this.status = status; }, end(text) { resolve({status: this.status, body: text}); }};
    server.handler(request, response);
  });
  assert.match((await call(pagesServer, 'GET', '/approve')).body, /Approval code/);
  assert.equal((await call(pagesServer, 'POST', '/approve/request', {name: 'Steve_42'})).status, 404, 'code mode has no name route');
  assert.equal((await call(pagesServer, 'POST', '/plugin/join', {serverId: 'server-1'})).status, 404, 'the visitor page has no plugin route');
  assert.equal(JSON.parse((await call(pagesServer, 'POST', '/approve/redeem', {code: 'abc-def'})).body).state, 'approved');
  const good = {authorization: 'Bearer ' + 't'.repeat(43)};
  assert.equal((await call(plugin, 'POST', '/plugin/join', {serverId: 'server-1', name: 'Steve_42', uuid}, {authorization: 'Bearer ' + 'x'.repeat(43)})).status, 403);
  assert.equal((await call(plugin, 'POST', '/plugin/join', {serverId: 'server-2', name: 'Steve_42', uuid}, good)).status, 403, 'wrong server');
  assert.equal((await call(plugin, 'GET', '/approve', null, good)).status, 404, 'the plugin listener serves nothing else');
  assert.deepEqual(JSON.parse((await call(plugin, 'POST', '/plugin/join', {serverId: 'server-1', name: 'Steve_42', uuid}, good)).body), {code: 'ABC-DEF', expiresInMinutes: 5});
  await pages.close();
});
