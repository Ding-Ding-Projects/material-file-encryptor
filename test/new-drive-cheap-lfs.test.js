import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = relative => fs.readFileSync(new URL('../' + relative, import.meta.url), 'utf8');

test('every way to start a drive offers a Cheap LFS option', () => {
  assert.match(read('src/renderer/app.js'), /id:'new:cheap-lfs'[\s\S]{0,260}openVaultDialog\('create',\{cheapLfs:true\}\)/);
  assert.match(read('src/renderer/features/shell/drive-list.js'), /id: 'new:cheap-lfs'[\s\S]{0,400}hooks\.newCheapLfsDrive\(\)/);
  assert.match(read('src/renderer/app.js'), /command\('vault:create-cheap-lfs','New drive with Cheap LFS'/);
});

test('the create dialog has the Cheap LFS fields, validates the repository, and adds a mirror only after the drive exists', () => {
  const html = read('src/renderer/index.html'), app = read('src/renderer/app.js');
  for (const id of ['cheap-lfs-fields', 'cheap-lfs-enable', 'cheap-lfs-repository', 'cheap-lfs-status']) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(app.indexOf('CHEAP_LFS_REPOSITORY.test(cheapLfsRepository)') < app.indexOf('api[dialogMode](options)'));
  assert.ok(app.indexOf('addCheapLfsMirror(cheapLfsRepository)') > app.indexOf('api[dialogMode](options)'));
  assert.match(app, /kind:'cheaplfs',role:'mirror'[^}]*realtime:true/);
});

test('every new string has a Cantonese pair', () => {
  const i18n = read('src/renderer/i18n.js'), shell = read('src/renderer/features/shell/copy.js');
  for (const text of ['New drive with Cheap LFS', 'Encrypted folder here, backed up to GitHub releases.']) assert.ok(shell.includes(`'${text}'`), text);
  for (const text of ['Back up with Cheap LFS (GitHub releases)', 'GitHub repository (owner/name)', 'Cheap LFS backup is on for this drive.', 'New drive with Cheap LFS']) assert.ok(i18n.includes(`"${text}":`), text);
});
