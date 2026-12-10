#!/usr/bin/env node
// Publishes a locally built installer as a normal GitHub release, the same shape the Windows workflow publishes.
//
//   node scripts/publish-local-release.mjs            run after build-installer.bat (it calls this itself)
//   node scripts/publish-local-release.mjs --check    run every refusal check and stop before uploading
//
// It refuses before uploading anything when the working tree has uncommitted changes, when HEAD is not on the
// remote, when the version tag or release already exists, or when an installer asset is missing. The release is
// bound to HEAD with --target, carries SHA-256 hashes and the line count produced by scripts/count-lines.mjs for
// this exact commit, and is read back (assets, sizes and tag target) before it is reported as published.
// build-installer.bat skips this step inside GitHub Actions and when MFE_LOCAL_RELEASE=0.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

export const INSTALLER_DIRECTORY = 'out/make/squirrel.windows/x64';
export const SETUP_NAME = 'MaterialFileEncryptor-Setup.exe';

export class ReleaseRefusal extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

function defaultRun(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', windowsHide: true, ...options });
  if (result.error) throw new ReleaseRefusal('TOOL_UNAVAILABLE', `${command} could not run: ${result.error.message}`);
  return { status: result.status, stdout: (result.stdout || '').trim(), stderr: (result.stderr || '').trim() };
}

export function repositoryFromRemote(url) {
  const match = /github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i.exec(String(url || '').trim());
  if (!match) throw new ReleaseRefusal('REMOTE_NOT_GITHUB', 'The origin remote is not a GitHub repository.');
  return `${match[1]}/${match[2]}`;
}

/** Finds the installer assets and the package version from the single full package. */
export function collectAssets(directory, { list = readdirSync, exists = existsSync } = {}) {
  if (!exists(directory)) throw new ReleaseRefusal('ASSETS_MISSING', `No installer output at ${directory}. Run build-installer.bat first.`);
  const names = list(directory);
  const full = names.filter(name => /-full\.nupkg$/.test(name));
  if (!names.includes(SETUP_NAME)) throw new ReleaseRefusal('ASSETS_MISSING', `${SETUP_NAME} is missing.`);
  if (!names.includes('RELEASES')) throw new ReleaseRefusal('ASSETS_MISSING', 'The RELEASES index is missing.');
  if (full.length !== 1) throw new ReleaseRefusal('ASSETS_MISSING', `Expected one full package, found ${full.length}.`);
  const version = /^MaterialFileEncryptor-(.+)-full\.nupkg$/.exec(full[0])?.[1];
  if (!version || !/^\d+\.\d+\.\d+([-.][0-9A-Za-z.-]+)?$/.test(version)) throw new ReleaseRefusal('ASSETS_MISSING', `Cannot read a version from ${full[0]}.`);
  const packages = names.filter(name => name.endsWith('.nupkg')).sort();
  return { version, tag: `v${version}`, packages: packages.map(name => path.join(directory, name)), files: [SETUP_NAME, 'RELEASES', ...packages].map(name => path.join(directory, name)) };
}

/** Checks the RELEASES index the updater reads: every line names a package here with the right size and SHA-1. */
export function verifyReleasesIndex(directory, packageNames, { read = readFileSync, size = file => statSync(file).size } = {}) {
  const seen = new Set();
  for (const line of String(read(path.join(directory, 'RELEASES'), 'utf8')).split(/\r?\n/)) {
    if (!line.trim()) continue;
    const match = /^\uFEFF?([a-fA-F0-9]{40})\s+([A-Za-z0-9_.-]+\.nupkg)\s+(\d+)$/.exec(line.trim());
    if (!match || match[2].includes('..') || seen.has(match[2])) throw new ReleaseRefusal('RELEASES_INVALID', `RELEASES has an invalid line: ${line.trim().slice(0, 120)}`);
    const file = path.join(directory, match[2]);
    if (!packageNames.includes(match[2])) throw new ReleaseRefusal('RELEASES_INVALID', `RELEASES names ${match[2]}, which is not in the output folder.`);
    if (size(file) !== Number(match[3])) throw new ReleaseRefusal('RELEASES_INVALID', `${match[2]} does not have the size RELEASES records.`);
    if (createHash('sha1').update(read(file)).digest('hex') !== match[1].toLowerCase()) throw new ReleaseRefusal('RELEASES_INVALID', `${match[2]} does not match the SHA-1 RELEASES records.`);
    seen.add(match[2]);
  }
  for (const name of packageNames) if (!seen.has(name)) throw new ReleaseRefusal('RELEASES_INVALID', `${name} is not listed in RELEASES.`);
}

/** The project ships unsigned on purpose; a signed setup means a signer slipped into the build. */
export function verifyUnsigned(setup, { run = defaultRun, platform = process.platform } = {}) {
  if (platform !== 'win32') throw new ReleaseRefusal('WINDOWS_REQUIRED', 'Local publishing runs on Windows, where the setup signature can be checked.');
  const status = run('powershell.exe', ['-NoProfile', '-Command', `(Get-AuthenticodeSignature -LiteralPath '${setup.replace(/'/g, "''")}').Status`]);
  if (status.stdout !== 'NotSigned') throw new ReleaseRefusal('SETUP_SIGNED', `The setup reports signature status ${status.stdout || 'unknown'}; this project publishes unsigned setups only.`);
}

/** Every refusal runs before anything is uploaded. Returns what would be published. */
export function preflight({ run = defaultRun, directory = INSTALLER_DIRECTORY, fsApi } = {}) {
  const git = (...args) => run('git', args);
  const dirty = git('status', '--porcelain', '--untracked-files=normal');
  if (dirty.status !== 0) throw new ReleaseRefusal('GIT_UNAVAILABLE', 'git status failed.');
  if (dirty.stdout) throw new ReleaseRefusal('TREE_NOT_CLEAN', 'The working tree has uncommitted changes. Commit or stash them first.');
  const head = git('rev-parse', 'HEAD').stdout;
  if (!/^[0-9a-f]{40}$/.test(head)) throw new ReleaseRefusal('GIT_UNAVAILABLE', 'Cannot read HEAD.');
  if (git('fetch', '--quiet', 'origin').status !== 0) throw new ReleaseRefusal('REMOTE_UNREACHABLE', 'Could not fetch origin to confirm HEAD is pushed.');
  const containing = git('branch', '--remotes', '--contains', head);
  if (containing.status !== 0 || !containing.stdout) throw new ReleaseRefusal('HEAD_NOT_PUSHED', 'HEAD is not on the remote. Push it first so the release points at a published commit.');
  const repo = repositoryFromRemote(git('remote', 'get-url', 'origin').stdout);
  const assets = collectAssets(directory, fsApi);
  if (!fsApi) {
    verifyReleasesIndex(directory, assets.packages.map(file => path.basename(file)));
    verifyUnsigned(path.join(directory, SETUP_NAME), { run });
  }
  const auth = run('gh', ['auth', 'status']);
  if (auth.status !== 0) throw new ReleaseRefusal('GH_NOT_SIGNED_IN', 'The GitHub CLI is not signed in. Run gh auth login.');
  const refs = run('gh', ['api', `repos/${repo}/git/matching-refs/tags/${assets.tag}`, '--jq', '.[].ref']);
  if (refs.status !== 0) throw new ReleaseRefusal('REMOTE_UNREACHABLE', 'Could not list the remote tags.');
  if (refs.stdout.split('\n').includes(`refs/tags/${assets.tag}`)) throw new ReleaseRefusal('TAG_EXISTS', `The tag ${assets.tag} already exists. Build a new version first.`);
  const release = run('gh', ['release', 'view', assets.tag, '--repo', repo, '--json', 'tagName']);
  if (release.status === 0) throw new ReleaseRefusal('TAG_EXISTS', `A release named ${assets.tag} already exists.`);
  return { repo, head, ...assets };
}

export function sha256(file, read = readFileSync) { return createHash('sha256').update(read(file)).digest('hex'); }

export function releaseNotes({ head, version, hashes, lineCounts, builtAtUtc }) {
  const rows = hashes.map(({ name, bytes, sha256: digest }) => `| \`${name}\` | ${bytes} | \`${digest}\` |`).join('\n');
  return `Unsigned Squirrel.Windows x64 release from \`${head}\`, built on a local Windows computer with build-installer.bat. Package version ${version}.

No GUI interactions, installation, updater behaviour, mounts or Docker Hub uploads were verified by this local run. Setup and application are unsigned and may show unknown-publisher warnings.

呢個係喺本機用 build-installer.bat 建立、未簽署嘅 Windows 發行版。今次冇驗證介面操作、安裝、更新、掛載或 Docker Hub 上傳。

Built UTC: ${builtAtUtc}.

## Assets

| File | Bytes | SHA-256 |
| --- | ---: | --- |
${rows}
${lineCounts ? '\n' + lineCounts.trim() + '\n' : '\n## Line counts\n\nUnavailable: the line counter produced no result for this commit, so no figure is stated.\n'}`;
}

export function publish({ run = defaultRun, plan, output = 'out/local-release', now = () => new Date() }) {
  mkdirSync(path.join(output, 'line-counts'), { recursive: true });
  const hashes = plan.files.map(file => ({ name: path.basename(file), bytes: statSync(file).size, sha256: sha256(file) }));
  const json = path.join(output, 'line-counts', 'line-counts.json'), markdown = path.join(output, 'line-counts', 'line-counts.md');
  const counted = run(process.execPath, ['scripts/count-lines.mjs', '--rev', plan.head, '--json', json, '--markdown', markdown]);
  let lineCounts = '';
  if (counted.status === 0 && existsSync(markdown) && JSON.parse(readFileSync(json, 'utf8')).commit === plan.head) lineCounts = readFileSync(markdown, 'utf8');
  const notesFile = path.join(output, 'release-notes.md');
  writeFileSync(notesFile, releaseNotes({ head: plan.head, version: plan.version, hashes, lineCounts, builtAtUtc: now().toISOString() }));
  const created = run('gh', ['release', 'create', plan.tag, '--repo', plan.repo, '--target', plan.head, '--latest=false', '--title', `Material File Encryptor ${plan.tag}`, '--notes-file', notesFile, ...plan.files]);
  if (created.status !== 0) throw new ReleaseRefusal('PUBLISH_FAILED', `gh release create failed: ${created.stderr}`);
  const result = readBack({ run, plan, hashes });
  writeFileSync(path.join(output, 'publication-receipt.json'), JSON.stringify({ schemaVersion: 1, origin: 'local-build-installer', ...result, sourceCommit: plan.head, assets: hashes, downloadHashesVerified: true, verifiedAtUtc: now().toISOString() }, null, 2) + '\n');
  return result;
}

/** Reads the release back and refuses to call it published unless every asset, size and the tag target match. */
export function readBack({ run = defaultRun, plan, hashes }) {
  const view = run('gh', ['release', 'view', plan.tag, '--repo', plan.repo, '--json', 'isDraft,isPrerelease,assets,url']);
  if (view.status !== 0) throw new ReleaseRefusal('READBACK_FAILED', 'The release could not be read back.');
  const release = JSON.parse(view.stdout);
  if (release.isDraft || release.isPrerelease) throw new ReleaseRefusal('READBACK_FAILED', 'The release was created as a draft or prerelease.');
  const published = new Map((release.assets || []).map(asset => [asset.name, asset.size]));
  for (const { name, bytes } of hashes) if (published.get(name) !== bytes) throw new ReleaseRefusal('READBACK_FAILED', `Asset ${name} is missing or has the wrong size on the release.`);
  const target = run('gh', ['api', `repos/${plan.repo}/commits/${plan.tag}`, '--jq', '.sha']);
  if (target.stdout !== plan.head) throw new ReleaseRefusal('READBACK_FAILED', `The tag points at ${target.stdout || 'nothing'}, not ${plan.head}.`);
  // Download every asset again and compare SHA-256, so a corrupted upload is never reported as published.
  const download = path.join(os.tmpdir(), `mfe-local-release-${process.pid}-${Date.now()}`);
  mkdirSync(download, { recursive: true });
  const fetched = run('gh', ['release', 'download', plan.tag, '--repo', plan.repo, '--dir', download]);
  if (fetched.status !== 0) throw new ReleaseRefusal('READBACK_FAILED', 'The release assets could not be downloaded for checking.');
  for (const { name, sha256: digest } of hashes) if (sha256(path.join(download, name)) !== digest) throw new ReleaseRefusal('READBACK_FAILED', `The downloaded ${name} does not match the built file.`);
  return { tag: plan.tag, url: release.url, head: plan.head, assets: hashes.length };
}

export function main(argv = process.argv.slice(2)) {
  try {
    const plan = preflight();
    if (argv.includes('--check')) { console.log(`Ready to publish ${plan.tag} from ${plan.head} with ${plan.files.length} assets. Nothing was uploaded.`); return 0; }
    const result = publish({ plan });
    console.log(`Published ${result.tag} (${result.assets} assets) from ${result.head}: ${result.url}`);
    return 0;
  } catch (error) {
    console.error(error instanceof ReleaseRefusal ? `Release refused [${error.code}]: ${error.message} Nothing was uploaded.` : `Release failed: ${error.message}`);
    if (error instanceof ReleaseRefusal && error.code === 'READBACK_FAILED') console.error('The release may exist but did not match on read-back. Check it on GitHub before trying again.');
    return 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exitCode = main();
