// Runs the switched-on targets one after another. Each target builds into its own staging folder; only a target that
// finished and passed its checks replaces the earlier output, so a failed build never leaves a half-written installer.
import fs from 'node:fs/promises';
import {createReadStream, createWriteStream} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {TARGETS, TARGET_LABELS, outputNames, packageId} from './project.js';
import {innoScript, nsisScript, wixSource, squirrelNuspec, sfxConfig, xml} from './generators.js';
import {TOOLCHAINS} from './toolchains.js';
import {scanPayload} from './payload.js';
import {writeZip} from '../virtual-disks/remote-pack/zip.js';

export async function sha256File(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

async function zipTo(file, entries, signal) {
  const out = createWriteStream(file);
  const done = new Promise((resolve, reject) => { out.on('finish', resolve); out.on('error', reject); });
  await writeZip(entries, buffer => new Promise((resolve, reject) => out.write(buffer, e => e ? reject(e) : resolve())), {signal});
  out.end(); await done;
}

/** A NuGet package Squirrel can releasify: the nuspec, OPC parts, and every payload file under lib/net45. */
export async function writeNupkg(file, project, payloadDir, files, signal) {
  const tmp = file + '.parts';
  await fs.mkdir(tmp, {recursive: true});
  const id = packageId(project);
  await fs.writeFile(path.join(tmp, id + '.nuspec'), squirrelNuspec(project, {payloadDir: '.'}).replace(/\s*<files>[\s\S]*<\/files>/, ''));
  await fs.writeFile(path.join(tmp, 'ct.xml'), '<?xml version="1.0" encoding="utf-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="nuspec" ContentType="application/octet" /><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" /><Default Extension="exe" ContentType="application/octet" /><Default Extension="dll" ContentType="application/octet" /><Default ContentType="application/octet" /></Types>');
  await fs.writeFile(path.join(tmp, 'rels.xml'), '<?xml version="1.0" encoding="utf-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Type="http://schemas.microsoft.com/packaging/2010/07/manifest" Target="/' + xml(id) + '.nuspec" Id="R1" /></Relationships>');
  try {
    await zipTo(file, [
      {name: id + '.nuspec', file: path.join(tmp, id + '.nuspec')},
      {name: '[Content_Types].xml', file: path.join(tmp, 'ct.xml')},
      {name: '_rels/.rels', file: path.join(tmp, 'rels.xml')},
      ...files.map(f => ({name: 'lib/net45/' + f.relative, file: path.join(payloadDir, f.relative)}))
    ], signal);
  } finally { await fs.rm(tmp, {recursive: true, force: true}); }
}

/**
 * `deps`: {root, platform, findTool(id) -> exe path|null, run(file, args, {cwd, onLine, signal}) -> exit code,
 * signature(file) -> 'NotSigned'|'Valid'|..., now(), onEvent(event)}.
 */
export async function buildProject(project, deps, {only = null, signal} = {}) {
  const {root, platform, findTool, run, signature, now = () => new Date(), onEvent = () => {}} = deps;
  const payloadDir = path.join(root, project.payload.folder);
  const outRoot = path.join(root, project.output, project.product.version);
  const work = path.join(root, project.output, '.work');
  const names = outputNames(project);
  const targets = TARGETS.filter(t => project.targets[t] && (!only || only.includes(t)));
  if (!targets.length) throw new Error('No target is switched on.');
  const log = (target, line) => onEvent({type: 'log', target, line, at: now().toISOString()});
  const state = (target, value, extra = {}) => onEvent({type: 'target', target, state: value, ...extra});
  targets.forEach(t => state(t, 'waiting'));
  const scan = await scanPayload(payloadDir, project.payload.exclude);
  if (!scan.files.some(f => f.relative.toLowerCase() === project.product.exe.toLowerCase())) throw new Error('The program file ' + project.product.exe + ' is not in the payload folder.');
  await fs.mkdir(outRoot, {recursive: true});
  const results = [];
  for (const target of targets) {
    if (signal?.aborted) { state(target, 'cancelled'); results.push({target, state: 'cancelled'}); continue; }
    const stage = path.join(work, target, 'out');
    const src = path.join(work, target);
    await fs.rm(src, {recursive: true, force: true});
    await fs.mkdir(stage, {recursive: true});
    const started = now();
    state(target, 'building');
    try {
      if (target !== 'zip' && platform !== 'win32') throw Object.assign(new Error(TARGET_LABELS[target] + ' builds only on Windows.'), {skip: true});
      const tool = target === 'zip' ? null : await findTool(target);
      if (target !== 'zip' && !tool) throw Object.assign(new Error(TOOLCHAINS[target].name + ' ' + TOOLCHAINS[target].version + ' is not installed. Fetch it from the tools row, then build again.'), {missingTool: true});
      const exec = async (file, args) => { log(target, '> ' + path.basename(file) + ' ' + args.join(' ')); const code = await run(file, args, {cwd: src, signal, onLine: line => log(target, line)}); if (code !== 0) throw new Error(path.basename(file) + ' exited with ' + code + '. The earlier ' + TARGET_LABELS[target] + ' output was kept.'); };
      const gen = {payloadDir, outputDir: stage};
      if (target === 'inno') { await fs.writeFile(path.join(src, 'setup.iss'), '\ufeff' + innoScript(project, scan.files, gen)); await exec(tool, ['/Q', path.join(src, 'setup.iss')]); }
      else if (target === 'nsis') { await fs.writeFile(path.join(src, 'setup.nsi'), nsisScript(project, scan.files, gen)); await exec(tool, ['/V2', '/INPUTCHARSET', 'UTF8', path.join(src, 'setup.nsi')]); }
      else if (target === 'msi') { await fs.writeFile(path.join(src, 'setup.wxs'), wixSource(project, scan.files, gen)); await exec(tool, ['build', path.join(src, 'setup.wxs'), '-arch', 'x64', '-o', path.join(stage, names.msi)]); }
      else if (target === 'squirrel') {
        const pkg = path.join(src, packageId(project) + '.' + project.product.version.split('.').slice(0, 3).join('.') + '.nupkg');
        await writeNupkg(pkg, project, payloadDir, scan.files, signal);
        const prior = path.join(outRoot, 'squirrel');
        await fs.cp(prior, stage, {recursive: true}).catch(() => {}); // earlier RELEASES and packages let Squirrel make deltas
        await exec(tool, ['--releasify', pkg, '--releaseDir', stage, '--no-msi', ...(project.product.icon ? ['--setupIcon', path.join(payloadDir, project.product.icon)] : [])]);
      } else if (target === 'sfx') {
        const archive = path.join(src, 'payload.7z');
        const list = path.join(src, 'files.txt');
        await fs.writeFile(list, scan.files.map(f => f.relative.replace(/\//g, '\\')).join('\r\n'));
        await run(tool, ['a', '-t7z', '-mx=9', '-y', archive, '@' + list], {cwd: payloadDir, signal, onLine: line => log(target, line)}).then(code => { if (code !== 0) throw new Error('7zr exited with ' + code + '. The earlier portable output was kept.'); });
        const module = path.join(path.dirname(tool), TOOLCHAINS.sfx.module);
        const out = createWriteStream(path.join(stage, names.sfx));
        for (const part of [module, null, archive]) {
          if (part === null) out.write(sfxConfig(project));
          else for await (const chunk of createReadStream(part)) if (!out.write(chunk)) await new Promise(r => out.once('drain', r));
        }
        await new Promise((resolve, reject) => out.end(e => e ? reject(e) : resolve()));
      } else if (target === 'zip') {
        log(target, 'Writing ' + names.zip + ' (' + scan.files.length + ' files)');
        await zipTo(path.join(stage, names.zip), scan.files.map(f => ({name: f.relative, file: path.join(payloadDir, f.relative)})), signal);
      }
      const produced = (await fs.readdir(stage, {recursive: true, withFileTypes: true})).filter(e => e.isFile()).map(e => path.join(e.parentPath ?? e.path, e.name));
      if (!produced.length) throw new Error(TARGET_LABELS[target] + ' finished without writing an installer.');
      const outputs = [];
      for (const file of produced) {
        const sig = /\.(exe|msi)$/i.test(file) && platform === 'win32' ? await signature(file) : 'unchecked';
        if (sig !== 'NotSigned' && sig !== 'unchecked') throw new Error(path.basename(file) + ' reports ' + sig + ', but installers from this app must be unsigned.');
        outputs.push({file: path.relative(stage, file).replace(/\\/g, '/'), bytes: (await fs.stat(file)).size, sha256: await sha256File(file), signature: sig});
      }
      const dest = target === 'squirrel' ? path.join(outRoot, 'squirrel') : outRoot;
      if (target === 'squirrel') { await fs.rm(dest + '.old', {recursive: true, force: true}); await fs.rename(dest, dest + '.old').catch(() => {}); await fs.rename(stage, dest); await fs.rm(dest + '.old', {recursive: true, force: true}); }
      else for (const o of outputs) await fs.rename(path.join(stage, o.file), path.join(dest, o.file));
      const result = {target, state: 'built', outputs, seconds: Math.round((now() - started) / 1000)};
      results.push(result); state(target, 'built', {outputs, seconds: result.seconds});
    } catch (error) {
      const value = signal?.aborted ? 'cancelled' : error.skip ? 'skipped' : 'failed';
      results.push({target, state: value, error: error.message, missingTool: !!error.missingTool});
      log(target, error.message); state(target, value, {error: error.message, missingTool: !!error.missingTool});
    } finally { await fs.rm(src, {recursive: true, force: true}).catch(() => {}); }
  }
  const receipt = {product: project.product.name, version: project.product.version, at: now().toISOString(), signing: 'off', payload: {files: scan.files.length, bytes: scan.bytes, left: scan.left.length}, results};
  await fs.writeFile(path.join(outRoot, 'build-receipt.json'), JSON.stringify(receipt, null, 2));
  await fs.rm(work, {recursive: true, force: true}).catch(() => {});
  return receipt;
}
