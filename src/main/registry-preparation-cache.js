import fs from 'node:fs/promises';
import path from 'node:path';
import { constants } from 'node:fs';
import { storagePath } from './vault-image-snapshot.js';

const MAX_ENTRIES = 8192;
const MAX_BYTES = 2 * 1024 * 1024;
const KEY = /^[a-f0-9]{64}$/;
const PART = /^parts\/([a-f0-9]{32}|[a-f0-9]{64})\.mfe$/;
// The inventory already binds these fields to the open file, including both
// nanosecond timestamps. A filesystem without a stable file ID cannot opt in.
const IDENTITY = /^\d{1,20}:[1-9]\d{0,19}:\d{1,20}:-?\d{1,20}:-?\d{1,20}:1:\d{1,10}$/;
const pending = new Map();

// Parallel layer checks may invalidate the same file. Keep writes and removals
// ordered for one source without serializing unrelated drives.
async function update(filename, task) {
  const next = (pending.get(filename) ?? Promise.resolve()).then(task).catch(() => {});
  pending.set(filename, next);
  await next;
  if (pending.get(filename) === next) pending.delete(filename);
}

async function load(filename, key) {
  const entries = new Map();
  try {
    const info = await fs.lstat(filename);
    if (!info.isFile() || info.nlink !== 1 || info.size > MAX_BYTES) return entries;
    const handle = await fs.open(filename, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
    try {
      const bytes = Buffer.alloc(info.size + 1);
      const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
      if (bytesRead !== info.size) return entries;
      const document = JSON.parse(bytes.subarray(0, bytesRead).toString('utf8'));
      if (document?.version !== 1 || document.key !== key || !Array.isArray(document.entries) ||
          document.entries.length > MAX_ENTRIES) return entries;
      for (const entry of document.entries) {
        if (!Array.isArray(entry) || entry.length !== 3) return new Map();
        const [id, identity, digest] = entry;
        if (typeof id !== 'string' || !/^(?:[a-f0-9]{32}|[a-f0-9]{64})$/.test(id) ||
            typeof identity !== 'string' || !IDENTITY.test(identity) ||
            typeof digest !== 'string' || !KEY.test(digest) || (id.length === 64 && id !== digest) ||
            entries.has(id)) return new Map();
        entries.set(id, { identity, digest });
      }
    } finally { await handle.close(); }
  } catch { return new Map(); }
  return entries;
}

// This file is an optional hint, never a source of configuration, content or
// authorization. Only a fully checked in-place part earns a new entry.
export async function openPreparationCache(workRoot, key) {
  if (key == null) return null;
  if (typeof key !== 'string' || !KEY.test(key)) throw Error('Invalid snapshot preparation key.');
  const filename = path.join(await storagePath(workRoot), `preparation-${key}.json`);
  const temporary = filename + '.tmp';
  const entries = await load(filename, key);
  let newEntries = 0, savedAt = 0, closed = false;
  async function save() {
    if (!newEntries || closed) return;
    const document = JSON.stringify({ version: 1, key,
      entries: [...entries].map(([id, { identity, digest }]) => [id, identity, digest]) });
    if (Buffer.byteLength(document) > MAX_BYTES) return;
    await update(filename, async () => {
      // A crash can leave a partial temporary file. It is never read.
      await fs.rm(temporary, { force: true });
      const handle = await fs.open(temporary, 'wx', 0o600);
      try { await handle.writeFile(document); await handle.sync(); } finally { await handle.close(); }
      await fs.rename(temporary, filename);
      newEntries = 0;
      savedAt = Date.now();
    });
  }
  return {
    lookup(row) {
      const id = row.path.match(PART)?.[1];
      const entry = entries.get(id);
      return entry?.identity === row.identity ? entry.digest : null;
    },
    async record(row, digest) {
      const id = row.path.match(PART)?.[1];
      if (!id || !IDENTITY.test(row.identity) || closed) return;
      entries.delete(id);
      if (entries.size === MAX_ENTRIES) entries.delete(entries.keys().next().value);
      entries.set(id, { identity: row.identity, digest });
      newEntries++;
      if (!savedAt || newEntries >= 64 || Date.now() - savedAt >= 15000) await save();
    },
    save,
    async clear() {
      if (closed) return;
      closed = true;
      entries.clear();
      await update(filename, () => Promise.allSettled([filename, temporary].map(file => fs.rm(file, { force: true }))));
    },
  };
}
