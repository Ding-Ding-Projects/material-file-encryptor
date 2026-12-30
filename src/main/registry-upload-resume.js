import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

// Upload locations may contain signed query strings. Only persist protected
// records, separately from renderer-visible status, and bind them to the drive.
const MAX_SESSIONS = 32;
const MAX_FILE = 1024 * 1024;
export async function uploadResumeStore({ root, key, deviceId, vaultId, target, protection }) {
  const scope = createHash('sha256').update(JSON.stringify([key, deviceId, vaultId,
    target.endpoint, target.repository, target.visibility])).digest('hex');
  const filename = path.join(root, 'upload-' + scope + '.bin');
  const sessions = new Map();
  try {
    if (protection?.available()) {
      const info = await fs.lstat(filename);
      if (info.isFile() && !info.isSymbolicLink() && info.nlink === 1 && info.size <= MAX_FILE) {
        const document = JSON.parse(protection.decrypt(await fs.readFile(filename)));
        if (document.version === 1 && document.scope === scope && Array.isArray(document.entries) &&
            document.entries.length <= MAX_SESSIONS) {
          for (const entry of document.entries) {
            if (typeof entry?.digest !== 'string' || !/^sha256:[a-f0-9]{64}$/.test(entry.digest) ||
                typeof entry.url !== 'string' || entry.url.length > 16384 ||
                !Number.isSafeInteger(entry.offset) || entry.offset < 1 ||
                !Number.isSafeInteger(entry.chunkSize) || entry.chunkSize < 8 * 1024 ** 2) continue;
            sessions.set(entry.digest, entry);
          }
        }
      }
    }
  } catch { /* Missing or unreadable sessions cannot authorize a range. */ }
  return {
    get: digest => sessions.get(digest),
    record(digest, url, offset, chunkSize) {
      sessions.delete(digest);
      if (sessions.size >= MAX_SESSIONS) sessions.delete(sessions.keys().next().value);
      sessions.set(digest, { digest, url, offset, chunkSize });
    },
    forget: digest => sessions.delete(digest),
    async clear() { await fs.unlink(filename).catch(() => {}); },
    // Workers have all settled before this runs, including on Cancel. Avoid
    // writing a new file for each chunk of a large uninterrupted transfer.
    async save() {
      const temporary = path.join(root, 'upload-' + randomUUID() + '.tmp');
      let handle;
      try {
        if (!sessions.size) { await this.clear(); return; }
        if (!protection?.available()) return;
        const bytes = protection.encrypt(JSON.stringify({ version: 1, scope, entries: [...sessions.values()] }));
        if (bytes.length > MAX_FILE) return;
        handle = await fs.open(temporary, 'wx', 0o600);
        try { await handle.writeFile(bytes); await handle.sync(); } finally { await handle.close(); }
        await fs.rename(temporary, filename);
      } catch { /* A retry can still check complete blobs when local protection or storage is unavailable. */ }
      finally { if (handle) await fs.unlink(temporary).catch(() => {}); }
    },
  };
}
