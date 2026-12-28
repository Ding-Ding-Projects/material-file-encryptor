import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { BUNDLED_FONT_MANIFEST } from '../src/shared/fonts/manifest.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const TRANSIENT_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

async function unlinked(value) {
  const absolute = path.resolve(value), parsed = path.parse(absolute);
  let cursor = parsed.root;
  for (const part of absolute.slice(parsed.root.length).split(path.sep).filter(Boolean)) {
    cursor = path.join(cursor, part);
    try {
      if ((await fs.lstat(cursor)).isSymbolicLink()) throw Error('Linked staging paths are unsupported.');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return absolute;
}

export async function verifyFontAsset(filename, asset, { signal } = {}) {
  signal?.throwIfAborted();
  const info = await fs.lstat(filename);
  signal?.throwIfAborted();
  if (!info.isFile() || info.isSymbolicLink() || info.size !== asset.bytes) throw Error('Bundled font size or file type mismatch.');
  const bytes = await fs.readFile(filename, { signal });
  signal?.throwIfAborted();
  if (sha(bytes) !== asset.sha256) throw Error('Bundled font hash mismatch.');
  return true;
}

function abortableDelay(ms, signal) {
  if (signal?.aborted) return Promise.reject(signal.reason ?? Error('The operation was aborted.'));
  return new Promise((resolve, reject) => {
    const onAbort = () => { clearTimeout(timer); reject(signal.reason ?? Error('The operation was aborted.')); };
    const timer = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function downloadFont(url, { fetchAsset, signal, retryDelayMs, wait }) {
  let lastFailure = 'no response';
  for (let attempt = 1; attempt <= 4; attempt++) {
    signal?.throwIfAborted();
    const controller = AbortSignal.any([AbortSignal.timeout(120000), ...(signal ? [signal] : [])]);
    let response;
    try {
      response = await fetchAsset(url, { signal: controller, redirect: 'error' });
    } catch (error) {
      if (signal?.aborted) throw signal.reason ?? error;
      lastFailure = error?.message || String(error);
      if (attempt === 4) break;
      if (retryDelayMs > 0) await wait(retryDelayMs * attempt, signal);
      continue;
    }
    if (response.ok && response.body) return response;
    lastFailure = `HTTP ${response.status}`;
    try { await response.body?.cancel(); } catch {}
    if (!TRANSIENT_STATUS.has(response.status) || attempt === 4) break;
    if (retryDelayMs > 0) await wait(retryDelayMs * attempt, signal);
  }
  throw Error(`Bundled font download unavailable (${lastFailure}).`);
}

export async function stageBundledFonts({
  output = path.join(root, 'font-assets'),
  cache = path.join(root, '.cache', 'bundled-fonts'),
  signal,
  fetchAsset = fetch,
  onProgress = () => {},
  retryDelayMs = 500,
  wait = abortableDelay,
} = {}) {
  signal?.throwIfAborted();
  output = await unlinked(output);
  cache = await unlinked(cache);
  signal?.throwIfAborted();
  await fs.mkdir(cache, { recursive: true });
  const identity = sha(Buffer.from(JSON.stringify(BUNDLED_FONT_MANIFEST)));
  const destination = path.join(output, identity), stage = path.join(output, '.stage-' + randomUUID());
  await fs.mkdir(output, { recursive: true });

  async function verifyTree(directory) {
    signal?.throwIfAborted();
    await unlinked(directory);
    signal?.throwIfAborted();
    for (const target of ['renderer', 'site']) {
      for (const asset of BUNDLED_FONT_MANIFEST.assets) {
        await verifyFontAsset(path.join(directory, target, 'assets', asset.name), asset, { signal });
        onProgress({ phase: 'verify', target, name: asset.name, bytes: asset.bytes, verified: true });
        signal?.throwIfAborted();
      }
      const css = await fs.readFile(path.join(directory, target, 'fonts.css'), { signal });
      if (sha(css) !== sha(await fs.readFile(new URL('../src/shared/fonts/fonts.css', import.meta.url), { signal }))) throw Error('Bundled font CSS mismatch.');
      signal?.throwIfAborted();
    }
    signal?.throwIfAborted();
    return { identity, rendererDirectory: path.join(directory, 'renderer'), siteDirectory: path.join(directory, 'site'), status: 'staged-not-rendered' };
  }

  try {
    return await verifyTree(destination);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  await fs.mkdir(stage);
  try {
    for (const asset of BUNDLED_FONT_MANIFEST.assets) {
      signal?.throwIfAborted();
      const cached = path.join(cache, asset.sha256 + '-' + asset.name);
      let valid = false;
      try { valid = await verifyFontAsset(cached, asset); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
      if (!valid) {
        const url = new URL(asset.url);
        if (url.protocol !== 'https:' || url.hostname !== 'raw.githubusercontent.com' || !url.pathname.includes('/' + asset.revision + '/')) throw Error('Untrusted font source URL.');
        const response = await downloadFont(url, { fetchAsset, signal, retryDelayMs, wait });
        const temporary = cached + '.' + randomUUID() + '.tmp';
        const handle = await fs.open(temporary, 'wx');
        let bytes = 0;
        try {
          for await (const chunk of response.body) {
            signal?.throwIfAborted();
            bytes += chunk.length;
            if (bytes > asset.bytes) throw Error('Bundled font exceeds pinned size.');
            await handle.write(chunk);
          }
          await handle.close();
          await verifyFontAsset(temporary, asset);
          await fs.rename(temporary, cached);
        } catch (error) {
          await handle.close().catch(() => {});
          await fs.rm(temporary, { force: true });
          throw error;
        }
      }
      for (const target of ['renderer', 'site']) {
        const assets = path.join(stage, target, 'assets');
        await fs.mkdir(assets, { recursive: true });
        await fs.copyFile(cached, path.join(assets, asset.name), fs.constants.COPYFILE_EXCL);
      }
      onProgress({ name: asset.name, bytes: asset.bytes, verified: true });
    }
    for (const target of ['renderer', 'site']) await fs.copyFile(new URL('../src/shared/fonts/fonts.css', import.meta.url), path.join(stage, target, 'fonts.css'));
    await fs.writeFile(path.join(stage, 'receipt.json'), JSON.stringify({ schemaVersion: 1, identity, status: 'staged-not-rendered', assets: BUNDLED_FONT_MANIFEST.assets.map(({ name, bytes, sha256 }) => ({ name, bytes, sha256 })) }, null, 2) + '\n');
    await verifyTree(stage);
    signal?.throwIfAborted();
    await fs.rename(stage, destination);
    return verifyTree(destination);
  } catch (error) {
    await fs.rm(stage, { recursive: true, force: true });
    throw error;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await stageBundledFonts()));
