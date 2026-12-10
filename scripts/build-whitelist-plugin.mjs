#!/usr/bin/env node
// Builds the whitelist approval server plugin from server-plugins/whitelist-approval into the jar the server manager
// installs. Needs a JDK (javac 21 or later) and the Paper API jar, which compiles the plugin but is never bundled:
//
//   node scripts/build-whitelist-plugin.mjs --paper-api <paper-api.jar> [--classpath <more.jar;...>]
//
// Without --paper-api it looks in the local Maven cache (~/.m2) for paper-api 1.21.10-R0.1-SNAPSHOT and the adventure
// jars it references. The jar is written with fixed timestamps, so the same sources and compiler give the same bytes,
// and build.json records the source, compiler and API hashes beside it.
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {zipFiles} from '../src/shared/site-builder/zip.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PLUGIN_SOURCE = path.join(root, 'server-plugins', 'whitelist-approval');
export const PLUGIN_OUTPUT = path.join(root, 'src', 'features', 'server-manager', 'whitelist', 'plugin');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

async function walk(dir) {
  const out = [];
  for (const entry of (await fs.readdir(dir, {withFileTypes: true})).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(full)); else out.push(full);
  }
  return out;
}

/** The plugin sources with their hashes, in a stable order. */
export async function sourceManifest(source = PLUGIN_SOURCE) {
  const files = await walk(path.join(source, 'src', 'main'));
  return Promise.all(files.map(async file => ({path: path.relative(source, file).split(path.sep).join('/'), sha256: sha256(await fs.readFile(file))})));
}

function defaultClasspath() {
  const m2 = path.join(os.homedir(), '.m2', 'repository');
  return [
    path.join(m2, 'io/papermc/paper/paper-api/1.21.10-R0.1-SNAPSHOT/paper-api-1.21.10-R0.1-SNAPSHOT.jar'),
    path.join(m2, 'net/kyori/adventure-api/4.25.0/adventure-api-4.25.0.jar'),
    path.join(m2, 'net/kyori/adventure-key/4.25.0/adventure-key-4.25.0.jar')
  ];
}

export async function buildPlugin({paperApi, classpath = [], output = PLUGIN_OUTPUT, javac = 'javac'} = {}) {
  const jars = paperApi ? [paperApi, ...classpath] : defaultClasspath();
  for (const jar of jars) await fs.access(jar).catch(() => { throw new Error('Missing compile jar: ' + jar + '. Pass --paper-api with the Paper API jar.'); });
  const work = await fs.mkdtemp(path.join(os.tmpdir(), 'mfe-plugin-'));
  try {
    const javaFiles = (await walk(path.join(PLUGIN_SOURCE, 'src', 'main', 'java'))).filter(file => file.endsWith('.java'));
    const classes = path.join(work, 'classes');
    execFileSync(javac, ['--release', '21', '-nowarn', '-encoding', 'UTF-8', '-d', classes, '-cp', jars.join(path.delimiter), ...javaFiles], {stdio: ['ignore', 'pipe', 'pipe']});
    const entries = {'META-INF/MANIFEST.MF': 'Manifest-Version: 1.0\r\nCreated-By: Material File Encryptor\r\n\r\n'};
    for (const file of await walk(classes)) entries[path.relative(classes, file).split(path.sep).join('/')] = await fs.readFile(file);
    const resources = path.join(PLUGIN_SOURCE, 'src', 'main', 'resources');
    for (const file of await walk(resources)) entries[path.relative(resources, file).split(path.sep).join('/')] = await fs.readFile(file);
    const jar = zipFiles(entries, {date: new Date(1980, 1, 1, 0, 0, 0)});
    await fs.mkdir(output, {recursive: true});
    await fs.writeFile(path.join(output, 'MaterialWhitelistApproval.jar'), jar);
    const javacVersion = execFileSync(javac, ['-version'], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}).trim() || 'unknown';
    const record = {schemaVersion: 1, jar: 'MaterialWhitelistApproval.jar', sha256: sha256(jar), bytes: jar.length, entries: Object.keys(entries).sort(), compiler: javacVersion, release: 21,
      compileClasspath: await Promise.all(jars.map(async jar => ({name: path.basename(jar), sha256: sha256(await fs.readFile(jar))}))), sources: await sourceManifest()};
    await fs.writeFile(path.join(output, 'build.json'), JSON.stringify(record, null, 2) + '\n');
    return record;
  } finally { await fs.rm(work, {recursive: true, force: true}); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), get = flag => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
  const record = await buildPlugin({paperApi: get('--paper-api'), classpath: (get('--classpath') ?? '').split(path.delimiter).filter(Boolean)});
  console.log(JSON.stringify({jar: record.jar, sha256: record.sha256, entries: record.entries.length}, null, 2));
}
