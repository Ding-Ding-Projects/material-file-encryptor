import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {isInside, normalize} from './folder-rules.js';

/**
 * Copy, verify, then let the caller switch. Nothing here ever deletes the source folder: removal is a separate,
 * later step (removeVerifiedSource) that re-verifies first. A copy that fails part-way removes only the paths this
 * run created and leaves the source untouched, so the old folder stays the live one.
 */
export const SKIPPED_NAMES = new Set(['lockfile', 'singletonlock', 'singletoncookie', 'singletonsocket']);
const skipped = name => SKIPPED_NAMES.has(name.toLowerCase());

export class MoveError extends Error { constructor(code, message, detail) { super(message); this.code = code; this.detail = detail; } }

async function walk(root, fsApi, visit, relative = '') {
  for (const entry of await fsApi.readdir(path.join(root, relative), {withFileTypes: true})) {
    if (skipped(entry.name)) continue;
    const child = path.join(relative, entry.name);
    if (entry.isSymbolicLink()) throw new MoveError('LINKED', 'The folder contains a link, which cannot be copied safely.', child);
    if (entry.isDirectory()) { await visit(child, 'directory'); await walk(root, fsApi, visit, child); }
    else if (entry.isFile()) await visit(child, 'file');
    else throw new MoveError('UNSUPPORTED_ENTRY', 'The folder contains an item that cannot be copied.', child);
  }
}

/** Counts the files and bytes a copy would move. */
export async function measureFolder(root, {fsApi = fs} = {}) {
  let files = 0, bytes = 0;
  await walk(root, fsApi, async (relative, kind) => { if (kind === 'file') { files++; bytes += (await fsApi.stat(path.join(root, relative))).size; } });
  return {files, bytes};
}

const digest = file => new Promise((resolve, reject) => {
  const hash = createHash('sha256');
  const stream = createReadStream(file);
  stream.on('data', chunk => hash.update(chunk)); stream.on('error', reject); stream.on('end', () => resolve(hash.digest('hex')));
});

/** Compares two folders file by file (path, size, SHA-256). Returns the first difference or null. */
export async function firstDifference(source, destination, {fsApi = fs, hash = digest, contentCheck = true} = {}) {
  const wanted = new Map();
  await walk(source, fsApi, async (relative, kind) => { wanted.set(relative, kind); });
  const present = new Map();
  await walk(destination, fsApi, async (relative, kind) => { present.set(relative, kind); });
  for (const [relative, kind] of wanted) {
    if (present.get(relative) !== kind) return {path: relative, reason: 'MISSING'};
    if (kind === 'file' && contentCheck) {
      const [a, b] = await Promise.all([fsApi.stat(path.join(source, relative)), fsApi.stat(path.join(destination, relative))]);
      if (a.size !== b.size) return {path: relative, reason: 'SIZE'};
      if (await hash(path.join(source, relative)) !== await hash(path.join(destination, relative))) return {path: relative, reason: 'CONTENT'};
    }
  }
  return null;
}

/**
 * Copies `from` into `to` and verifies the copy. `to` must be missing or empty. On any failure the paths created by
 * this call are removed again (rollback) and the error is thrown with a stable code; the source is never modified.
 */
export async function copyAndVerify({from, to, fsApi = fs, onProgress = () => {}, signal, hash = digest}) {
  if (normalize(from) === normalize(to) || isInside(from, to) || isInside(to, from)) throw new MoveError('NESTED', 'The source and the destination cannot contain each other.');
  const created = [];
  let destinationExisted = true;
  try { await fsApi.lstat(to); } catch (error) { if (error?.code === 'ENOENT') destinationExisted = false; else throw error; }
  if (destinationExisted && (await fsApi.readdir(to)).length > 0) throw new MoveError('NOT_EMPTY', 'The destination is not empty.');
  const total = await measureFolder(from, {fsApi});
  let doneFiles = 0, doneBytes = 0;
  try {
    if (!destinationExisted) { await fsApi.mkdir(to, {recursive: true}); created.push(to); }
    await walk(from, fsApi, async (relative, kind) => {
      if (signal?.aborted) throw new MoveError('CANCELLED', 'The move was cancelled.');
      const target = path.join(to, relative);
      if (kind === 'directory') { await fsApi.mkdir(target); created.push(target); return; }
      await fsApi.copyFile(path.join(from, relative), target, 1 /* COPYFILE_EXCL */);
      created.push(target);
      doneFiles++; doneBytes += (await fsApi.stat(target)).size;
      onProgress({files: doneFiles, totalFiles: total.files, bytes: doneBytes, totalBytes: total.bytes, current: relative});
    });
    const difference = await firstDifference(from, to, {fsApi, hash});
    if (difference) throw new MoveError('VERIFY_FAILED', 'The copy did not match the original.', difference);
    return {files: total.files, bytes: total.bytes, from, to};
  } catch (error) {
    await rollback(created, fsApi);
    if (error instanceof MoveError) throw error;
    throw new MoveError('COPY_FAILED', String(error?.message || error));
  }
}

/** Removes only paths this run created, newest first, and only empty directories. */
export async function rollback(created, fsApi = fs) {
  for (const target of [...created].reverse()) {
    try { const info = await fsApi.lstat(target); if (info.isDirectory()) await fsApi.rmdir(target); else await fsApi.rm(target, {force: true}); } catch { /* already gone or not empty: leave it */ }
  }
}

/**
 * The only function that deletes an old folder. It re-verifies that the new folder holds everything the old one does,
 * refuses to touch anything nested with the new folder, and never follows links.
 */
export async function removeVerifiedSource({source, kept, fsApi = fs, hash = digest}) {
  if (normalize(source) === normalize(kept) || isInside(source, kept) || isInside(kept, source)) throw new MoveError('NESTED', 'The old and new folders overlap, so nothing is removed.');
  const info = await fsApi.lstat(source);
  if (info.isSymbolicLink() || !info.isDirectory()) throw new MoveError('NOT_A_FOLDER', 'The old folder is not a plain folder.');
  const difference = await firstDifference(source, kept, {fsApi, hash, contentCheck: false});
  if (difference) throw new MoveError('VERIFY_FAILED', 'The new folder does not hold everything the old one does, so nothing is removed.', difference);
  await fsApi.rm(source, {recursive: true, force: false});
  return {removed: source};
}
