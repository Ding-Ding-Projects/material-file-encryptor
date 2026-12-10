import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { ASSETS_PER_RELEASE, CHEAP_LFS_MAX_FILE_BYTES, assetNameFor, createCheapLfsClient, createCheapLfsParts, storagePathFor, syncCheapLfsMirror } from '../src/main/split-storage/cheap-lfs-location.js';
import { normalizeSplitConfig } from '../src/main/split-storage/config.js';
import { planPlacement } from '../src/main/split-storage/planner.js';
import { createSplitStorageService } from '../src/main/split-storage/service.js';
import { createCheapLfsRepositoryProvisioner } from '../src/main/split-storage/cheap-lfs-repository.js';
import { buildConfig, draftProblem, normalizeSplitStatus } from '../src/renderer/features/split-storage/model.js';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const TOKEN = 'fixture-token-not-a-secret';

/**
 * An in-memory GitHub releases API: list/create releases, list/upload/download/rename/delete assets.
 * It records every request so tests can assert the token header and that no plaintext path is ever sent.
 */
function fakeGitHub({ repository = 'Owner/vault-parts', reportDigest = true, failUploadOnce = false } = {}) {
  const releases = [], requests = [];
  let nextId = 1, broken = failUploadOnce, online = true;
  const json = (status, value) => new Response(value === undefined ? null : JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
  const assetRow = asset => ({ id: asset.id, name: asset.name, size: asset.bytes.length, state: 'uploaded', ...(reportDigest ? { digest: `sha256:${sha256(asset.bytes)}` } : {}) });
  const findAsset = id => { for (const release of releases) for (const asset of release.assets) if (asset.id === id) return { release, asset }; return null; };
  async function fetchImpl(url, init = {}) {
    if (!online) throw new TypeError('fetch failed');
    const method = init.method ?? 'GET', u = new URL(url);
    requests.push({ method, url: u.href, authorization: init.headers?.Authorization });
    if (init.headers?.Authorization !== `Bearer ${TOKEN}`) return json(401, { message: 'Bad credentials' });
    const base = `/repos/${repository}`;
    let match;
    if (u.pathname === base && method === 'GET') return json(200, { full_name: repository });
    if (u.pathname === `${base}/releases` && method === 'GET') {
      const page = Number(u.searchParams.get('page') ?? 1), per = Number(u.searchParams.get('per_page') ?? 30);
      return json(200, releases.slice((page - 1) * per, page * per).map(r => ({ id: r.id, tag_name: r.tag })));
    }
    if (u.pathname === `${base}/releases` && method === 'POST') {
      const body = JSON.parse(init.body);
      assert.equal(body.draft, false); assert.equal(body.prerelease, false); assert.equal(body.make_latest, 'false');
      const release = { id: nextId++, tag: body.tag_name, assets: [] }; releases.push(release);
      return json(201, { id: release.id, tag_name: release.tag });
    }
    if ((match = new RegExp(`^${base}/releases/(\\d+)/assets$`).exec(u.pathname)) && method === 'GET') {
      const release = releases.find(r => r.id === Number(match[1])), page = Number(u.searchParams.get('page') ?? 1), per = Number(u.searchParams.get('per_page') ?? 30);
      return json(200, release.assets.slice((page - 1) * per, page * per).map(assetRow));
    }
    if ((match = new RegExp(`^${base}/releases/(\\d+)/assets$`).exec(u.pathname)) && method === 'POST' && u.host === 'uploads.github.com') {
      const release = releases.find(r => r.id === Number(match[1])), name = u.searchParams.get('name');
      if (release.assets.some(a => a.name === name)) return json(422, { message: 'already_exists' });
      let bytes = Buffer.from(init.body);
      if (broken) { broken = false; bytes = Buffer.concat([bytes, Buffer.from('x')]); }
      const asset = { id: nextId++, name, bytes }; release.assets.push(asset);
      return json(201, assetRow(asset));
    }
    if ((match = new RegExp(`^${base}/releases/assets/(\\d+)$`).exec(u.pathname))) {
      const found = findAsset(Number(match[1]));
      if (method === 'DELETE') { if (found) found.release.assets.splice(found.release.assets.indexOf(found.asset), 1); return new Response(null, { status: 204 }); }
      if (!found) return json(404, { message: 'Not Found' });
      if (method === 'PATCH') { found.asset.name = JSON.parse(init.body).name; return json(200, assetRow(found.asset)); }
      if (init.headers?.Accept === 'application/octet-stream') return new Response(found.asset.bytes, { status: 200 });
      return json(200, assetRow(found.asset));
    }
    return json(404, { message: `unhandled ${method} ${u.pathname}` });
  }
  return { fetchImpl, releases, requests, setOnline: value => { online = value; }, names: () => releases.flatMap(r => r.assets.map(a => a.name)) };
}
const credential = async () => Buffer.from(TOKEN);

test('a part is uploaded as one verified release asset and read back byte for byte', async () => {
  const hub = fakeGitHub();
  const parts = createCheapLfsParts({ location: { id: 'lfs-1', label: 'Cheap LFS', repository: 'Owner/vault-parts' }, vaultId: 'a'.repeat(32), credential, fetchImpl: hub.fetchImpl });
  const id = randomBytes(16).toString('hex'), bytes = randomBytes(4096);
  assert.equal(await parts.connected(), true);
  assert.equal(await parts.write(id, bytes), 'verified');
  assert.equal(hub.releases.length, 1);
  assert.equal(hub.releases[0].tag, `mfe-${'a'.repeat(12)}-lfs-1-v1`);
  assert.deepEqual(hub.names(), [`${id}.mfe`]);
  assert.equal(await parts.has(id), true);
  assert.deepEqual(await parts.read(id), bytes);
  assert.deepEqual(await parts.list(), [id]);
  // Writing the same part again does not upload a duplicate.
  await parts.write(id, bytes); assert.equal(hub.names().length, 1);
  await parts.remove(id); assert.equal(await parts.has(id), false);
  assert.ok(hub.requests.every(row => row.authorization === `Bearer ${TOKEN}`));
});

test('an upload GitHub corrupts is removed and reported, never recorded as a copy', async () => {
  const hub = fakeGitHub({ failUploadOnce: true });
  const parts = createCheapLfsParts({ location: { id: 'lfs-1', label: 'Cheap LFS', repository: 'Owner/vault-parts' }, vaultId: 'a'.repeat(32), credential, fetchImpl: hub.fetchImpl });
  const id = randomBytes(16).toString('hex');
  await assert.rejects(parts.write(id, randomBytes(100)), /did not verify/);
  assert.deepEqual(hub.names(), [], 'the bad asset was deleted');
  assert.equal(await parts.write(id, randomBytes(100)), 'verified', 'a retry succeeds');
});

test('without a reported digest the upload is verified by downloading it again', async () => {
  const hub = fakeGitHub({ reportDigest: false });
  const parts = createCheapLfsParts({ location: { id: 'lfs-1', label: 'Cheap LFS', repository: 'Owner/vault-parts' }, vaultId: 'a'.repeat(32), credential, fetchImpl: hub.fetchImpl });
  await parts.write(randomBytes(16).toString('hex'), randomBytes(64));
  assert.ok(hub.requests.some(row => row.method === 'GET' && /\/releases\/assets\/\d+$/.test(new URL(row.url).pathname)), 'downloaded for verification');
});

test('files above 1.5 GB are refused before any upload, and the planner never assigns them to Cheap LFS', async () => {
  assert.equal(CHEAP_LFS_MAX_FILE_BYTES, 1_500_000_000);
  const hub = fakeGitHub();
  const client = createCheapLfsClient({ repository: 'Owner/vault-parts', tagPrefix: 'mfe-test', credential, fetchImpl: hub.fetchImpl });
  const tooBig = { length: CHEAP_LFS_MAX_FILE_BYTES + 1 };
  await assert.rejects(client.upload('0'.repeat(32) + '.mfe', tooBig), /above the Cheap LFS limit of 1\.5 GB per file/);
  assert.equal(hub.requests.length, 0, 'nothing was sent');
  const settings = normalizeSplitConfig({ enabled: true, locations: [{ kind: 'main', weight: 1 }, { id: 'lfs', kind: 'cheaplfs', repository: 'Owner/vault-parts', weight: 1000 }] }, { storageDir: 'C:\\vault' });
  assert.equal(settings.locations[1].maxPartBytes, 1_500_000_000);
  const big = { id: 'b'.repeat(32), size: 1_600_000_000 }, small = { id: 'c'.repeat(32), size: 1_000_000 };
  const plan = planPlacement({ parts: [big, small], locations: settings.locations, copies: 1, enabled: true });
  assert.deepEqual(plan.targets.get(big.id), ['main']);
  assert.deepEqual(plan.targets.get(small.id), ['lfs']);
});

test('parts spill into a second release once one release is full', async () => {
  const hub = fakeGitHub();
  const client = createCheapLfsClient({ repository: 'Owner/vault-parts', tagPrefix: 'mfe-spill', credential, fetchImpl: hub.fetchImpl });
  await client.upload('0'.repeat(32) + '.mfe', Buffer.from('seed'));
  // Fill the first release to the limit directly in the fake, then upload one more through the client.
  for (let i = 1; i < ASSETS_PER_RELEASE; i++) hub.releases[0].assets.push({ id: 100000 + i, name: `${i.toString(16).padStart(32, '0')}.mfe`, bytes: Buffer.from('x') });
  await client.refresh();
  await client.upload('f'.repeat(32) + '.mfe', Buffer.from('spill'));
  assert.deepEqual(hub.releases.map(r => r.tag), ['mfe-spill-v1', 'mfe-spill-v2']);
  assert.equal(hub.releases[1].assets[0].name, 'f'.repeat(32) + '.mfe');
});

test('settings validate Cheap LFS repositories and release names, in the host and in the page', () => {
  assert.throws(() => normalizeSplitConfig({ locations: [{ kind: 'cheaplfs', repository: 'not a repo' }] }, {}), /owner\/name/);
  assert.throws(() => normalizeSplitConfig({ locations: [{ kind: 'cheaplfs', repository: 'Owner/x', tag: 'bad tag' }] }, {}), /Release names/);
  const ok = normalizeSplitConfig({ locations: [{ kind: 'cheaplfs', role: 'mirror', repository: 'Ding-Ding-Projects/Vault.Parts', tag: 'my-vault' }] }, {});
  assert.equal(ok.locations[1].repository, 'Ding-Ding-Projects/Vault.Parts', 'GitHub names keep their case');
  assert.equal(ok.locations[1].realtime, true, 'real-time sync is on by default');
  const status = normalizeSplitStatus({ locations: [{ id: 'main', kind: 'folder' }, { id: 'x', kind: 'cheaplfs', role: 'mirror', repository: 'bad' }] });
  assert.equal(status.locations[1].kind, 'cheaplfs');
  const draft = { enabled: false, copies: 1, rules: [], locations: status.locations };
  assert.equal(draftProblem(draft), 'problemCheapLfsRepository');
  draft.locations[1].repository = 'Owner/vault'; draft.locations[1].realtime = false;
  assert.equal(draftProblem(draft), null);
  assert.deepEqual(buildConfig(draft).locations[1], { id: 'x', role: 'mirror', kind: 'cheaplfs', label: '', weight: 1, capacityBytes: 0, enabled: true, repository: 'Owner/vault', visibility: 'private', realtime: false });
});

test('asset names map only encrypted storage files, never plaintext paths', () => {
  const part = 'a'.repeat(64);
  assert.equal(assetNameFor(`parts/${part}.mfe`), `${part}.mfe`);
  assert.equal(assetNameFor(`commits/${part}.mfe`), `commits~${part}.mfe`);
  assert.equal(storagePathFor(`activity~${part}.mfe`), `activity/${part}.mfe`);
  assert.equal(storagePathFor('README.md'), null);
  assert.throws(() => assetNameFor('Documents/tax return.pdf'), /Only encrypted storage files/);
});

test('a real-time mirror uploads parts first and swaps vault.json in last, then prunes', async () => {
  const hub = fakeGitHub();
  const client = createCheapLfsClient({ repository: 'Owner/vault-parts', tagPrefix: 'mfe-mirror', credential, fetchImpl: hub.fetchImpl });
  hub.releases.push({ id: 999, tag: 'mfe-mirror-v1', assets: [{ id: 998, name: 'unrelated-notes.txt', bytes: Buffer.from('keep me') }] });
  const p1 = 'a'.repeat(32), p2 = 'b'.repeat(32), c1 = 'c'.repeat(32);
  const store = new Map([['vault.json', Buffer.from('{"v":1}')], [`parts/${p1}.mfe`, randomBytes(50)], [`parts/${p2}.mfe`, randomBytes(50)], [`commits/${c1}.mfe`, randomBytes(20)]]);
  const files = () => [...store.keys()].map(p => ({ path: p }));
  const readFile = async item => store.get(item.path);
  const order = [];
  const original = hub.fetchImpl;
  const watched = async (url, init) => { const u = new URL(url); if (u.host === 'uploads.github.com') order.push(u.searchParams.get('name')); if (init?.method === 'PATCH') order.push('rename:' + JSON.parse(init.body).name); return original(url, init); };
  const wclient = createCheapLfsClient({ repository: 'Owner/vault-parts', tagPrefix: 'mfe-mirror', credential, fetchImpl: watched });
  await syncCheapLfsMirror({ client: wclient, files: files(), readFile });
  assert.deepEqual(order.slice(0, 3), [`${p1}.mfe`, `${p2}.mfe`, `commits~${c1}.mfe`], 'parts then metadata');
  assert.match(order[3], /^vault\.json\.[0-9a-f]{16}\.next$/); assert.equal(order[4], 'rename:vault.json', 'vault.json last');
  // The drive changes: a part is deleted, vault.json changes. Only the difference is sent.
  order.length = 0;
  store.delete(`parts/${p2}.mfe`); store.set('vault.json', Buffer.from('{"v":2}'));
  const result = await syncCheapLfsMirror({ client: wclient, files: files(), readFile });
  assert.equal(result.prunedFiles, 1);
  assert.deepEqual(order.filter(name => !name.startsWith('rename')).length, 1, 'only the new vault.json was uploaded');
  const names = hub.names().sort();
  assert.ok(names.includes('vault.json') && names.includes(`${p1}.mfe`) && !names.includes(`${p2}.mfe`));
  assert.ok(names.includes('unrelated-notes.txt'), 'files the app did not write are never deleted');
  const stored = hub.releases.flatMap(r => r.assets).find(a => a.name === 'vault.json');
  assert.equal(stored.bytes.toString(), '{"v":2}');
  void client;
});

test('saving a real-time mirror provisions a missing destination before upload and retries later outages', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'split-cheaplfs-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const VAULT = 'd'.repeat(32), storageDir = path.join(root, 'source'), cacheDir = path.join(root, 'cache');
  for (const folder of ['parts', 'commits', 'activity']) await fs.mkdir(path.join(storageDir, folder), { recursive: true });
  const envelope = length => { const bytes = Buffer.alloc(length + 36); bytes.write('MFE1'); bytes.writeInt32LE(length, 4); return bytes.toString('base64'); };
  await fs.writeFile(path.join(storageDir, 'vault.json'), JSON.stringify({ Format: 3, VaultId: VAULT, Kind: 'password', Iterations: 600000, Salt: randomBytes(32).toString('base64'), WrappedKey: envelope(32), KeyCheck: envelope(32) }));
  const part = randomBytes(16).toString('hex');
  await fs.writeFile(path.join(storageDir, 'parts', `${part}.mfe`), randomBytes(500));
  const hub = fakeGitHub();
  let provisioned = 0;
  const context = { storageDir, cacheDir, transport: 'folder', locked: false, mountedDrive: null, busy: false };
  const service = createSplitStorageService({ contexts: id => id === undefined ? [context] : context, nativeRequest: async method => { if (method === 'splitStorageInventory') return { parts: [[part, 500, null]] }; throw Error(method); },
    pickFolder: async () => null, githubCredential: credential, realtimeDelayMs: 20, idleDelayMs: 60000,
    provisionCheapLfsRepository: async repository => {
      assert.equal(repository, 'Owner/vault-parts');
      assert.deepEqual(hub.names(), []);
      provisioned++;
    },
    fetchImpl: (url, options) => provisioned ? hub.fetchImpl(url, options) : new Response(null, { status: 404 }),
  });
  t.after(() => service.close());
  await service.save('main', { locations: [{ kind: 'main', weight: 1 }, { id: 'lfs', kind: 'cheaplfs', role: 'mirror', repository: 'Owner/vault-parts', label: 'GitHub copy' }] });
  let row = (await service.status('main')).locations.find(item => item.id === 'lfs');
  assert.equal(row.upToDate, false); assert.equal(row.realtime, true); assert.equal(row.maxFileBytes, 1_500_000_000);
  for (let i = 0; i < 100 && !hub.names().includes('vault.json'); i++) await new Promise(resolve => setTimeout(resolve, 20));
  assert.ok(hub.names().includes(`${part}.mfe`) && hub.names().includes('vault.json'), 'synced well before the two-minute idle delay');
  for (let i = 0; i < 50 && !(await service.status('main')).locations.find(item => item.id === 'lfs').upToDate; i++) await new Promise(resolve => setTimeout(resolve, 20));
  row = (await service.status('main')).locations.find(item => item.id === 'lfs');
  assert.equal(row.upToDate, true);
  // Offline: a new part cannot be uploaded; the mirror is reported behind and not connected, nothing is lost.
  hub.setOnline(false);
  const second = randomBytes(16).toString('hex');
  await fs.writeFile(path.join(storageDir, 'parts', `${second}.mfe`), randomBytes(500));
  await service.updateMirrors('main');
  row = (await service.status('main')).locations.find(item => item.id === 'lfs');
  assert.equal(row.upToDate, false); assert.equal(row.connected, false); assert.match(row.lastError, /could not be reached/);
  hub.setOnline(true);
  await service.updateMirrors('main');
  row = (await service.status('main')).locations.find(item => item.id === 'lfs');
  assert.equal(row.upToDate, true); assert.ok(hub.names().includes(`${second}.mfe`));
  const verified = await service.verifyMirror('main', 'lfs');
  assert.equal(verified.verified, true, JSON.stringify(verified));
  assert.equal(provisioned, 1, 'an existing destination or an outage does not trigger another creation');
});

test('provisioning initializes only the requested private repository and verifies permissions and visibility', async () => {
  for (const [repository, endpoint] of [['Alice/encrypted', 'user/repos'], ['Team/encrypted', 'orgs/Team/repos']]) {
    const calls = [];
    let writable = true;
    let privateRepository = true;
    const provision = createCheapLfsRepositoryProvisioner({
      resolveTool: async tool => tool, env: { GH_TOKEN: 'fixture', GH_DEBUG: 'api' },
      execute: async (_tool, args, options) => {
        assert.equal(options.env.GH_TOKEN, undefined);
        assert.equal(options.env.GH_DEBUG, undefined);
        assert.deepEqual(args.slice(0, 3), ['api', '--hostname', 'github.com']);
        calls.push(args.slice(3));
        if (args[3] === 'user') return { code: 0, output: JSON.stringify({ login: 'alice' }) };
        if (args[3] === `users/${repository.split('/')[0]}`) return { code: 0, output: JSON.stringify({ login: repository.split('/')[0], type: repository.startsWith('Alice/') ? 'User' : 'Organization' }) };
        if (args[3] === endpoint) return { code: 1, output: '' }; // A concurrent attempt may already have created it.
        return { code: 0, output: JSON.stringify({ id: 1, full_name: repository, name: 'encrypted', owner: repository.split('/')[0], owner_type: repository.startsWith('Alice/') ? 'User' : 'Organization', private: privateRepository, default_branch: 'main', permissions: { push: writable } }) };
      },
    });
    await provision(repository);
    assert.deepEqual(calls, [
      ['user'],
      [`users/${repository.split('/')[0]}`],
      [endpoint, '--method', 'POST', '--raw-field', 'name=encrypted', '--field', 'private=true', '--field', 'auto_init=true', '--silent'],
      [`repos/${repository}`, '--jq', '{id,full_name,name,owner:.owner.login,owner_type:.owner.type,description,private,visibility,html_url,default_branch,permissions:{admin:.permissions.admin,maintain:.permissions.maintain,push:.permissions.push,triage:.permissions.triage,pull:.permissions.pull},language,updated_at,topics:(.topics // [])}'],
    ]);
    privateRepository = false;
    await assert.rejects(provision(repository), /Could not verify the private backup repository/);
    privateRepository = true;
    writable = false;
    await assert.rejects(provision(repository), /Could not verify the private backup repository/);
  }
});
