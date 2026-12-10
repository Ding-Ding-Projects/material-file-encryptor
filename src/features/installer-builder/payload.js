// Reads the payload folder: every file under it, minus the exclude list, with sizes. Links are not followed, so a link
// inside the build output cannot pull files from elsewhere into an installer.
import fs from 'node:fs/promises';
import path from 'node:path';
import {globToRegExp} from './project.js';

export async function scanPayload(folder, exclude = [], {limit = 200000} = {}) {
  const patterns = exclude.map(globToRegExp);
  const files = [], left = [];
  let bytes = 0;
  const walk = async (dir, rel) => {
    let entries;
    try { entries = await fs.readdir(dir, {withFileTypes: true}); }
    catch (error) { if (error.code === 'ENOENT' && !rel) throw new Error('The payload folder does not exist yet. Build the app first, or point the project at the folder that has its files.'); throw error; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const relative = rel ? rel + '/' + entry.name : entry.name;
      if (entry.isSymbolicLink()) { left.push({relative, why: 'link'}); continue; }
      if (entry.isDirectory()) { await walk(path.join(dir, entry.name), relative); continue; }
      if (!entry.isFile()) continue;
      if (patterns.some(p => p.test(relative))) { left.push({relative, why: 'excluded'}); continue; }
      const stat = await fs.stat(path.join(dir, entry.name));
      files.push({relative, bytes: stat.size});
      bytes += stat.size;
      if (files.length > limit) throw new Error('The payload has more than ' + limit + ' files.');
    }
  };
  await walk(folder, '');
  if (!files.length) throw new Error('The payload folder has no files to install.');
  return {files, left, bytes};
}

/** A nested view for the Payload tab: folders with total sizes, sorted folders first. */
export function payloadTree(files) {
  const root = {name: '', bytes: 0, dirs: new Map(), files: []};
  for (const f of files) {
    const parts = f.relative.split('/'); let node = root; node.bytes += f.bytes;
    for (const part of parts.slice(0, -1)) { if (!node.dirs.has(part)) node.dirs.set(part, {name: part, bytes: 0, dirs: new Map(), files: []}); node = node.dirs.get(part); node.bytes += f.bytes; }
    node.files.push({name: parts.at(-1), bytes: f.bytes});
  }
  const plain = n => ({name: n.name, bytes: n.bytes, dirs: [...n.dirs.values()].map(plain), files: n.files});
  return plain(root);
}
