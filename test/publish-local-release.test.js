import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { preflight, collectAssets, verifyReleasesIndex, repositoryFromRemote, releaseNotes, readBack, ReleaseRefusal } from '../scripts/publish-local-release.mjs';

const HEAD = 'a'.repeat(40);
const ASSETS = ['MaterialFileEncryptor-Setup.exe', 'RELEASES', 'MaterialFileEncryptor-1.900.1-full.nupkg'];
const fsApi = { exists: () => true, list: () => ASSETS };

// A scripted git and gh. Any upload call fails the test, so a refusal provably uploads nothing.
function runner(overrides = {}) {
  const calls = [];
  const run = (command, args) => {
    calls.push([command, ...args].join(' '));
    const key = [command, args[0], args[1]].join(' ');
    if (args[0] === 'release' && args[1] === 'create') throw new Error('upload attempted');
    if (key in overrides) return overrides[key];
    if (key === 'git status --porcelain') return { status: 0, stdout: '' };
    if (key === 'git rev-parse HEAD') return { status: 0, stdout: HEAD };
    if (key === 'git fetch --quiet') return { status: 0, stdout: '' };
    if (key === 'git branch --remotes') return { status: 0, stdout: 'origin/main' };
    if (key === 'git remote get-url') return { status: 0, stdout: 'https://github.com/Ding-Ding-Projects/material-file-encryptor.git' };
    if (key === 'gh auth status') return { status: 0, stdout: '' };
    if (command === 'gh' && args[0] === 'api') return { status: 0, stdout: '' };
    if (key === 'gh release view') return { status: 1, stdout: '' };
    return { status: 0, stdout: '' };
  };
  return { run, calls };
}
const refusal = (fn, code) => assert.throws(fn, error => error instanceof ReleaseRefusal && error.code === code);

test('a clean, pushed tree with every asset and a new tag is ready to publish', () => {
  const { run } = runner();
  const plan = preflight({ run, fsApi });
  assert.equal(plan.tag, 'v1.900.1');
  assert.equal(plan.repo, 'Ding-Ding-Projects/material-file-encryptor');
  assert.equal(plan.head, HEAD);
  assert.equal(plan.files.length, 3);
});

test('uncommitted changes are refused before anything else', () => {
  const { run, calls } = runner({ 'git status --porcelain': { status: 0, stdout: ' M src/app.js' } });
  refusal(() => preflight({ run, fsApi }), 'TREE_NOT_CLEAN');
  assert.equal(calls.filter(call => call.startsWith('gh')).length, 0);
});

test('an unpushed HEAD is refused', () => {
  const { run } = runner({ 'git branch --remotes': { status: 0, stdout: '' } });
  refusal(() => preflight({ run, fsApi }), 'HEAD_NOT_PUSHED');
});

test('an existing tag or release is refused', () => {
  refusal(() => preflight({ run: runner({ 'gh api repos/Ding-Ding-Projects/material-file-encryptor/git/matching-refs/tags/v1.900.1': { status: 0, stdout: 'refs/tags/v1.900.1' } }).run, fsApi }), 'TAG_EXISTS');
  refusal(() => preflight({ run: runner({ 'gh release view': { status: 0, stdout: '{"tagName":"v1.900.1"}' } }).run, fsApi }), 'TAG_EXISTS');
});

test('a missing setup, index or full package is refused', () => {
  for (const missing of ASSETS) refusal(() => collectAssets('x', { exists: () => true, list: () => ASSETS.filter(name => name !== missing) }), 'ASSETS_MISSING');
  refusal(() => collectAssets('x', { exists: () => false, list: () => [] }), 'ASSETS_MISSING');
});

test('the RELEASES index must match every package by size and SHA-1', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'mfe-releases-'));
  const name = 'MaterialFileEncryptor-1.900.1-full.nupkg';
  writeFileSync(path.join(dir, name), 'package bytes');
  const sha1 = createHash('sha1').update('package bytes').digest('hex');
  writeFileSync(path.join(dir, 'RELEASES'), `${sha1} ${name} 13\n`);
  verifyReleasesIndex(dir, [name]);
  writeFileSync(path.join(dir, 'RELEASES'), `${sha1} ${name} 14\n`);
  refusal(() => verifyReleasesIndex(dir, [name]), 'RELEASES_INVALID');
  writeFileSync(path.join(dir, 'RELEASES'), `${'b'.repeat(40)} ${name} 13\n`);
  refusal(() => verifyReleasesIndex(dir, [name]), 'RELEASES_INVALID');
  writeFileSync(path.join(dir, 'RELEASES'), '');
  refusal(() => verifyReleasesIndex(dir, [name]), 'RELEASES_INVALID');
});

test('the read-back refuses a missing asset or a tag on another commit', () => {
  const plan = { tag: 'v1.900.1', repo: 'o/r', head: HEAD };
  const hashes = [{ name: 'a', bytes: 3, sha256: 'x' }];
  const view = assets => ({ status: 0, stdout: JSON.stringify({ isDraft: false, isPrerelease: false, url: 'u', assets }) });
  refusal(() => readBack({ plan, hashes, run: (c, a) => a[0] === 'release' ? view([]) : { status: 0, stdout: HEAD } }), 'READBACK_FAILED');
  refusal(() => readBack({ plan, hashes, run: (c, a) => a[0] === 'release' ? view([{ name: 'a', size: 3 }]) : { status: 0, stdout: 'c'.repeat(40) } }), 'READBACK_FAILED');
});

test('remotes and notes', () => {
  assert.equal(repositoryFromRemote('git@github.com:Ding-Ding-Projects/x.git'), 'Ding-Ding-Projects/x');
  refusal(() => repositoryFromRemote('https://example.com/a/b'), 'REMOTE_NOT_GITHUB');
  const notes = releaseNotes({ head: HEAD, version: '1.900.1', hashes: [{ name: 'a', bytes: 1, sha256: 'd' }], lineCounts: '', builtAtUtc: 't' });
  assert.match(notes, /Unavailable: the line counter produced no result/);
  assert.match(notes, /\| `a` \| 1 \| `d` \|/);
});
