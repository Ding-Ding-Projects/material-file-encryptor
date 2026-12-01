import { createHash } from 'node:crypto';
import { PART } from './config.js';

/**
 * Cheap LFS keeps encrypted parts as GitHub release assets. Only ciphertext is uploaded: each part becomes one
 * asset named `<part id>.mfe`. Mirrors also upload `vault.json` and the immutable `commits/` and `activity/`
 * objects, renamed `commits~<name>` and `activity~<name>` because asset names cannot contain a slash.
 *
 * Limits enforced here, before any byte leaves the computer:
 * - one file is at most CHEAP_LFS_MAX_FILE_BYTES (1.5 GB, decimal), below GitHub's own 2 GiB asset ceiling;
 * - one release holds at most ASSETS_PER_RELEASE assets (GitHub allows 1000), so parts spill into numbered
 *   releases `<tag>-v1`, `<tag>-v2` and so on.
 *
 * Every upload is verified: GitHub must report the same size and, where it reports one, the same SHA-256.
 * When GitHub does not report a digest, the asset is downloaded again and hashed.
 */
export const CHEAP_LFS_MAX_FILE_BYTES = 1_500_000_000;
export const ASSETS_PER_RELEASE = 900;
export const CHEAP_LFS_REPOSITORY = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?\/[A-Za-z0-9._-]{1,100}$/;
export const CHEAP_LFS_TAG = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const API = 'https://api.github.com', UPLOADS = 'https://uploads.github.com';
const METADATA_NAME = /^(?:vault\.json|(?:commits|activity)~(?:[0-9a-f]{32}|[0-9a-f]{64})\.mfe)$/;
const PENDING_VAULT = /^vault\.json\.[0-9a-f]{16}\.next$/;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const formatGb = value => `${(value / 1e9).toFixed(2)} GB`;

export class CheapLfsError extends Error {
  constructor(message, { status = null, connected = true } = {}) { super(message); this.status = status; this.connected = connected; }
}

/** Default tag prefix: one set of releases per drive and location, so two drives never share assets. */
export const defaultCheapLfsTag = (vaultId, locationId) => `mfe-${String(vaultId).slice(0, 12)}-${locationId}`;

/** Asset name for a storage-folder path such as `parts/<id>.mfe`, `commits/<id>.mfe` or `vault.json`. */
export function assetNameFor(storagePath) {
  if (storagePath === 'vault.json') return 'vault.json';
  const match = /^(parts|commits|activity)\/((?:[0-9a-f]{32}|[0-9a-f]{64})\.mfe)$/.exec(storagePath);
  if (!match) throw new CheapLfsError('Only encrypted storage files can be placed in Cheap LFS.');
  return match[1] === 'parts' ? match[2] : `${match[1]}~${match[2]}`;
}
export function storagePathFor(assetName) {
  if (assetName === 'vault.json') return 'vault.json';
  const part = /^((?:[0-9a-f]{32}|[0-9a-f]{64}))\.mfe$/.exec(assetName);
  if (part) return `parts/${assetName}`;
  const meta = /^(commits|activity)~(.+)$/.exec(assetName);
  return meta && METADATA_NAME.test(assetName) ? `${meta[1]}/${meta[2]}` : null;
}

/**
 * A small GitHub release-asset client. credential(signal) returns the access token as a Buffer; the buffer is
 * wiped as soon as the request headers are built and the token is never logged or returned.
 */
export function createCheapLfsClient({ repository, tagPrefix, credential, fetchImpl = globalThis.fetch, signalTimeoutMs = 120000 }) {
  if (!CHEAP_LFS_REPOSITORY.test(repository ?? '')) throw new CheapLfsError('Enter the GitHub repository as owner/name.');
  if (!CHEAP_LFS_TAG.test(tagPrefix ?? '')) throw new CheapLfsError('The Cheap LFS release name is invalid.');
  const [owner, name] = repository.split('/');
  const base = `${API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
  let releases = null; // [{ id, tag, assets: Map<name, asset> }]

  async function headers(signal, extra = {}) {
    const token = await credential(signal);
    if (!Buffer.isBuffer(token) || !token.length) throw new CheapLfsError('Sign in to GitHub first. Cheap LFS uses your GitHub account to upload release files.', { connected: false });
    const value = `Bearer ${token.toString('utf8').trim()}`; token.fill(0);
    return { Authorization: value, 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'material-file-encryptor', ...extra };
  }
  async function call(url, { method = 'GET', body, accept = 'application/vnd.github+json', contentType, signal, okStatuses = [200, 201, 204] } = {}) {
    const timeout = AbortSignal.timeout(signalTimeoutMs), combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    let response;
    try {
      response = await fetchImpl(url, { method, body, signal: combined, redirect: 'follow',
        headers: await headers(signal, { Accept: accept, ...(contentType ? { 'Content-Type': contentType } : {}), ...(body && Buffer.isBuffer(body) ? { 'Content-Length': String(body.length) } : {}) }) });
    } catch (error) {
      if (signal?.aborted) throw error;
      if (error instanceof CheapLfsError) throw error;
      throw new CheapLfsError(`GitHub could not be reached (${error?.message || 'network error'}).`, { connected: false });
    }
    if (!okStatuses.includes(response.status)) {
      let detail = '';
      try { const data = await response.json(); detail = data?.message ? `: ${String(data.message).slice(0, 200)}` : ''; } catch { /* no body */ }
      const message = response.status === 401 ? 'GitHub refused the sign-in. Sign in to GitHub again.'
        : response.status === 403 ? `GitHub refused access to ${repository}${detail}. The account needs write access to its releases.`
        : response.status === 404 ? `GitHub could not find ${repository}. Check the name and that the signed-in account can see it.`
        : `GitHub answered ${response.status}${detail}.`;
      throw new CheapLfsError(message, { status: response.status });
    }
    return response;
  }
  const json = async (url, options) => (await call(url, options)).json();

  async function listAssets(releaseId, signal) {
    const map = new Map();
    for (let page = 1; page <= 20; page++) {
      const rows = await json(`${base}/releases/${releaseId}/assets?per_page=100&page=${page}`, { signal });
      for (const row of rows) map.set(row.name, { id: row.id, name: row.name, size: row.size, digest: typeof row.digest === 'string' ? row.digest.replace(/^sha256:/, '') : null, state: row.state });
      if (rows.length < 100) break;
    }
    return map;
  }
  /** Loads every release of this location (tags `<prefix>-v<n>`), numbered order. */
  async function load(signal, force = false) {
    if (releases && !force) return releases;
    const found = [];
    for (let page = 1; page <= 20; page++) {
      const rows = await json(`${base}/releases?per_page=100&page=${page}`, { signal });
      for (const row of rows) {
        const match = new RegExp(`^${tagPrefix.replace(/[.]/g, '\\.')}-v(\\d{1,4})$`).exec(row.tag_name ?? '');
        if (match) found.push({ id: row.id, tag: row.tag_name, volume: Number(match[1]), assets: null });
      }
      if (rows.length < 100) break;
    }
    found.sort((a, b) => a.volume - b.volume);
    for (const release of found) release.assets = await listAssets(release.id, signal);
    releases = found;
    return releases;
  }
  async function createRelease(volume, signal) {
    const tag = `${tagPrefix}-v${volume}`;
    let row;
    try {
      row = await json(`${base}/releases`, { method: 'POST', signal, contentType: 'application/json', okStatuses: [201],
        body: JSON.stringify({ tag_name: tag, name: `Encrypted storage ${tag}`, draft: false, prerelease: false, make_latest: 'false',
          body: 'Encrypted parts written by Material File Encryptor. Every file here is ciphertext; it cannot be read without the drive password or key file. Do not delete these files while a drive still lists this location.' }) });
    } catch (error) {
      if (error.status === 422) throw new CheapLfsError(`GitHub could not create the release ${tag}. The repository needs at least one commit before it can hold releases.`, { status: 422 });
      throw error;
    }
    const release = { id: row.id, tag, volume, assets: new Map() };
    releases.push(release); releases.sort((a, b) => a.volume - b.volume);
    return release;
  }
  async function find(assetName, signal) {
    for (const release of await load(signal)) { const asset = release.assets.get(assetName); if (asset) return { release, asset }; }
    return null;
  }
  async function download(asset, signal) {
    if (asset.size > CHEAP_LFS_MAX_FILE_BYTES) throw new CheapLfsError('A Cheap LFS file is larger than the 1.5 GB limit and was not downloaded.');
    const response = await call(`${base}/releases/assets/${asset.id}`, { accept: 'application/octet-stream', signal });
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length !== asset.size) throw new CheapLfsError('A Cheap LFS file downloaded incompletely.');
    return bytes;
  }
  async function remove(asset, signal) {
    await call(`${base}/releases/assets/${asset.id}`, { method: 'DELETE', signal, okStatuses: [204, 404] });
    for (const release of releases ?? []) if (release.assets.get(asset.name)?.id === asset.id) release.assets.delete(asset.name);
  }
  /** Uploads bytes as assetName and verifies size and SHA-256. An identical existing asset counts as uploaded. */
  async function upload(assetName, bytes, signal) {
    if (bytes.length > CHEAP_LFS_MAX_FILE_BYTES) throw new CheapLfsError(`This encrypted file is ${formatGb(bytes.length)}, above the Cheap LFS limit of 1.5 GB per file. Lower the part size in Storage maintenance, or keep it in another location.`);
    const digest = sha256(bytes);
    const existing = await find(assetName, signal);
    if (existing) {
      if (existing.asset.size === bytes.length && (existing.asset.digest ?? sha256(await download(existing.asset, signal))) === digest) return { ...existing.asset, verified: true };
      await remove(existing.asset, signal);
    }
    const list = await load(signal);
    const release = list.find(item => item.assets.size < ASSETS_PER_RELEASE) ?? await createRelease((list.at(-1)?.volume ?? 0) + 1, signal);
    const row = await json(`${UPLOADS}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/releases/${release.id}/assets?name=${encodeURIComponent(assetName)}`,
      { method: 'POST', body: Buffer.from(bytes), contentType: 'application/octet-stream', signal, okStatuses: [201] });
    const asset = { id: row.id, name: row.name, size: row.size, digest: typeof row.digest === 'string' ? row.digest.replace(/^sha256:/, '') : null, state: row.state };
    release.assets.set(asset.name, asset);
    const failed = asset.name !== assetName || asset.size !== bytes.length || asset.state && asset.state !== 'uploaded'
      || (asset.digest ? asset.digest !== digest : sha256(await download(asset, signal)) !== digest);
    if (failed) { await remove(asset, signal).catch(() => {}); throw new CheapLfsError('The Cheap LFS upload did not verify and was removed. Retry.'); }
    return { ...asset, verified: true };
  }
  /** Renames an uploaded asset, used to swap a new vault.json into place last. */
  async function rename(asset, nextName, signal) {
    const row = await json(`${base}/releases/assets/${asset.id}`, { method: 'PATCH', signal, contentType: 'application/json', body: JSON.stringify({ name: nextName }) });
    for (const release of releases ?? []) if (release.assets.get(asset.name)?.id === asset.id) { release.assets.delete(asset.name); release.assets.set(row.name, { ...asset, name: row.name }); }
    return { ...asset, name: row.name };
  }
  async function reachable(signal) {
    try { await call(base, { signal }); return true; } catch (error) { if (signal?.aborted) throw error; return false; }
  }
  return {
    repository, tagPrefix, find, upload, download, remove, rename, reachable,
    async names(signal) { const out = []; for (const release of await load(signal)) out.push(...release.assets.keys()); return out; },
    async storedBytes(signal) { let total = 0; for (const release of await load(signal)) for (const asset of release.assets.values()) total += asset.size; return total; },
    refresh: signal => load(signal, true),
  };
}

/**
 * Split storage adapter for a Cheap LFS share location. Parts are uploaded one at a time and verified before
 * write() returns 'verified', so the mover records a copy only once GitHub holds the exact bytes.
 */
export function createCheapLfsParts({ location, vaultId, credential, fetchImpl, client = null }) {
  const lfs = client ?? createCheapLfsClient({ repository: location.repository, tagPrefix: location.tag || defaultCheapLfsTag(vaultId, location.id), credential, fetchImpl });
  const assetOf = part => { if (!PART.test(part)) throw new CheapLfsError('Invalid encrypted part.'); return `${part}.mfe`; };
  let reachableAt = 0, reachableValue = false;
  return {
    id: location.id, kind: 'cheaplfs', label: location.label, maxFileBytes: CHEAP_LFS_MAX_FILE_BYTES, client: lfs,
    async connected() {
      if (Date.now() - reachableAt < 30000) return reachableValue;
      reachableValue = await lfs.reachable(); reachableAt = Date.now(); return reachableValue;
    },
    async has(part, signal) { return Boolean(await lfs.find(assetOf(part), signal)); },
    async size(part, signal) { return (await lfs.find(assetOf(part), signal))?.asset.size ?? null; },
    async read(part, signal) {
      const found = await lfs.find(assetOf(part), signal);
      if (!found) throw new CheapLfsError(`This file is stored on ${location.label}, which does not hold the requested part.`);
      return lfs.download(found.asset, signal);
    },
    async hash(part, signal) { return sha256(await this.read(part, signal)); },
    async write(part, bytes, signal) { await lfs.upload(assetOf(part), Buffer.from(bytes), signal); return 'verified'; },
    async flush() { return []; },
    async remove(part, signal) { const found = await lfs.find(assetOf(part), signal); if (found) await lfs.remove(found.asset, signal); },
    async list(signal) { return (await lfs.names(signal)).filter(name => /^[0-9a-f]+\.mfe$/.test(name) && PART.test(name.slice(0, -4))).map(name => name.slice(0, -4)); },
    async freeBytes() { return null; },
  };
}

/**
 * Real-time Cheap LFS mirror: brings the release assets up to the storage folder's current state.
 * Order matches folder mirrors: new parts first (each verified), then new commits and activity objects,
 * then vault.json last (uploaded under a temporary name, then swapped in), then prune. A failure before the
 * vault.json swap leaves the previous complete mirror openable.
 */
export async function syncCheapLfsMirror({ client, files, readFile, signal, onProgress = () => {} }) {
  const wanted = new Map(files.map(item => [assetNameFor(item.path), item]));
  const have = new Set(await client.names(signal));
  const ordered = [...wanted.entries()].filter(([name]) => name !== 'vault.json')
    .sort(([a], [b]) => (a.includes('~') === b.includes('~') ? (a < b ? -1 : 1) : a.includes('~') ? 1 : -1));
  const todo = ordered.filter(([name]) => !have.has(name));
  let uploadedFiles = 0, uploadedBytes = 0;
  onProgress({ phase: 'uploading', uploadedFiles, totalFiles: todo.length + 1, uploadedBytes });
  for (const [name, item] of todo) {
    signal?.throwIfAborted();
    const bytes = await readFile(item);
    await client.upload(name, bytes, signal); uploadedFiles++; uploadedBytes += bytes.length;
    onProgress({ phase: 'uploading', uploadedFiles, totalFiles: todo.length + 1, uploadedBytes });
  }
  const vault = wanted.get('vault.json');
  if (vault) {
    const bytes = await readFile(vault), current = await client.find('vault.json', signal);
    const same = current && current.asset.size === bytes.length && current.asset.digest === sha256(bytes);
    if (!same) {
      const temporary = `vault.json.${sha256(bytes).slice(0, 16)}.next`;
      const staged = await client.upload(temporary, bytes, signal);
      if (current) await client.remove(current.asset, signal);
      await client.rename(staged, 'vault.json', signal); uploadedFiles++; uploadedBytes += bytes.length;
    }
  }
  let prunedFiles = 0;
  for (const name of await client.names(signal)) {
    if (wanted.has(name)) continue;
    if (!storagePathFor(name) && !PENDING_VAULT.test(name)) continue; // never touch files this app did not write
    const found = await client.find(name, signal); if (found) { await client.remove(found.asset, signal); prunedFiles++; }
  }
  onProgress({ phase: 'done', uploadedFiles, totalFiles: uploadedFiles, uploadedBytes });
  return { uploadedFiles, uploadedBytes, prunedFiles };
}

/** How far a Cheap LFS mirror is behind: missing file names and their sizes. */
export async function cheapLfsMirrorState({ client, files, sizes = {}, signal }) {
  const have = new Set(await client.names(signal));
  const missing = files.filter(item => !have.has(assetNameFor(item.path)));
  return { behindParts: missing.length, behindBytes: missing.reduce((sum, item) => sum + (item.part ? sizes[item.part] ?? 0 : 0), 0) };
}
