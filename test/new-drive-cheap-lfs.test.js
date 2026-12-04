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
  for (const text of ['Back up with Cheap LFS (GitHub releases)', 'GitHub repository (owner/name)', 'Cheap LFS backup is queued for this drive.', 'New drive with Cheap LFS']) assert.ok(i18n.includes(`"${text}":`), text);
});

// In a run where the sign-in check fails (verification runs refuse it) the step kept its starting text, which says
// a GitHub account is signed in. The text may claim an account only after the check has found one.
test('the backup step never claims a signed-in account unless the sign-in check found one', () => {
  const app = read('src/renderer/app.js');
  const body = app.slice(app.indexOf('function showCheapLfsDetail()'), app.indexOf('async function addCheapLfsMirror('));
  assert.match(body, /if \(!api\?\.githubSignInStatus\) return notSignedIn\(\);/);
  assert.match(body, /\}, notSignedIn\);/, 'a failed check says not signed in');
  assert.match(body, /if \(account\) setText\('cheap-lfs-status', 'The first backup creates a private GitHub repository[^']*'\); else notSignedIn\(\);/);
});

// With no GitHub sign-in the packaged app still saved the mirror, said "Cheap LFS backup is on" and then raised a
// failed-sync alarm. The mirror is saved only after the sign-in check finds an account.
test('without a GitHub sign-in the mirror is not saved and the notice says Cheap LFS could not be set up', () => {
  const app = read('src/renderer/app.js');
  const body = app.slice(app.indexOf('async function addCheapLfsMirror('), app.indexOf('function openVaultDialog('));
  const check = body.indexOf("if (!(signIn?.account || signIn?.status?.account)) return false;");
  assert.ok(check > 0, 'the sign-in check returns false without an account');
  assert.ok(check < body.indexOf('api.saveSplitStorage('), 'the check runs before anything is saved');
  assert.match(app, /toast\(backupConfigured \? 'Cheap LFS backup is queued for this drive\.' : 'The drive was created, but Cheap LFS could not be set up\./);
});

// The packaged wizard drew the repository field at its narrow default width, so "example-owner/example-vault" was
// cut off, and the checkbox sat above the middle of its label.
test('the backup step lays out the checkbox beside its label and a full-width repository field', () => {
  const css = read('src/renderer/features/shell/board-dialogs.css');
  assert.match(css, /#cheap-lfs-fields \.check-row\{display:flex;align-items:center;gap:12px\}/);
  assert.match(css, /#cheap-lfs-repository\{display:block;inline-size:100%;max-inline-size:520px\}/);
});

test('Force lock sends the language name the main process understands', () => {
  assert.match(read('src/renderer/app.js'), /function forceLockOptions\(\)\{const language=[^;]*;return \{language:language==='zh-HK'\?'yue':language\};\}/);
});
