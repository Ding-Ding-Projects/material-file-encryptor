// Create a drive on this PC as the Drive wizard board's five steps. The rendered checks run the source renderer with
// the stubbed bridge in a Chromium-family browser; they are not installed-application evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {WIZARD_STEPS} from '../src/renderer/features/shell/create-wizard.js';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('the wizard has the five steps of the board and every label has a Cantonese pair', () => {
  assert.deepEqual(WIZARD_STEPS.map(step => step.id), ['where', 'backup', 'details', 'unlock', 'review']);
  const i18n = read('src/renderer/i18n.js');
  for (const step of WIZARD_STEPS) for (const text of [step.label, step.hint]) assert.ok(i18n.includes(`"${text}":`), text);
  for (const text of ['Back', 'Next', 'Step {n} of {total}']) assert.ok(i18n.includes(`"${text}":`), text);
});

test('the create request is still built and sent only by the existing submit handler', () => {
  const app = read('src/renderer/app.js'), wizard = read('src/renderer/features/shell/create-wizard.js');
  assert.equal((app.match(/api\[dialogMode\]\(options\)/g) || []).length, 1, 'one place sends the request');
  assert.doesNotMatch(wizard, /api\.|create\(/, 'the wizard never talks to the bridge');
  assert.match(app, /createWizard\?\.setMode\(mode\);\r?\n\}/, 'every route into the form sets the wizard');
});

const {startShellServer, launchBrowser, openShellPage} = await import('./helpers/shell-fixture.js');
const browser = await launchBrowser();
const skip = browser ? false : 'no Chromium-family browser could be launched';
const hosting = skip ? null : await startShellServer();
const open = () => openShellPage({browser, origin: hosting.origin, width: 1280, height: 900});
const step = page => page.evaluate(() => document.querySelector('.wizard-step-chip[aria-current=step]')?.dataset.step);
const startCreate = async (page, cheapLfs = false) => {
  await page.evaluate(() => document.querySelector('mfe-navigation-rail').shadowRoot.querySelector('[data-destination="home"]').click());
  await page.waitForTimeout(500);
  await page.evaluate(text => [...document.querySelectorAll('#view-home md-text-button')].find(button => button.textContent.includes(text)).click(), cheapLfs ? 'New drive on this PC' : 'New drive on this PC');
  await page.waitForTimeout(700);
};

test('Next checks each step, Back returns, Enter moves on instead of creating, and Create shows only on the review', {skip}, async () => {
  const {page, errors, close} = await open();
  await startCreate(page);
  assert.equal(await step(page), 'where');
  assert.equal(await page.evaluate(() => document.getElementById('dialog-submit').hidden), true, 'no Create before the review');
  await page.locator('#storage-input').click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  assert.equal(await step(page), 'backup', 'Enter in a field moves to the next step');
  await page.locator('.wizard-next').click();
  await page.waitForTimeout(300);
  assert.equal(await step(page), 'details');
  await page.locator('.wizard-next').click();
  await page.waitForTimeout(300);
  assert.equal(await step(page), 'details', 'an empty name keeps the person on Details');
  assert.equal(await page.evaluate(() => document.getElementById('dialog-error').hidden), false, 'and says why');
  await page.locator('.wizard-back').click();
  await page.waitForTimeout(300);
  assert.equal(await step(page), 'backup');
  await page.locator('.wizard-next').click();
  await page.evaluate(() => { const name = document.getElementById('drive-name'); name.value = 'Garden plans'; name.dispatchEvent(new Event('input', {bubbles: true})); });
  await page.locator('.wizard-next').click();
  await page.waitForTimeout(300);
  assert.equal(await step(page), 'unlock');
  await page.evaluate(() => { for (const id of ['password-input', 'confirm-password']) { const field = document.getElementById(id); field.value = id === 'password-input' ? 'one long passphrase' : 'another'; field.dispatchEvent(new Event('input', {bubbles: true})); } });
  await page.locator('.wizard-next').click();
  await page.waitForTimeout(300);
  assert.equal(await step(page), 'unlock', 'different passwords keep the person on Unlock');
  await page.evaluate(() => { const field = document.getElementById('confirm-password'); field.value = 'one long passphrase'; field.dispatchEvent(new Event('input', {bubbles: true})); });
  await page.locator('.wizard-next').click();
  await page.waitForTimeout(400);
  assert.equal(await step(page), 'review');
  const review = await page.evaluate(() => document.querySelector('.wizard-review').textContent);
  assert.match(review, /Garden plans/); assert.match(review, /C:\\Encrypted\\Storage/); assert.doesNotMatch(review, /one long passphrase/, 'the review never shows the password');
  assert.equal(await page.evaluate(() => document.getElementById('dialog-submit').hidden), false, 'Create shows on the review');
  assert.deepEqual(errors, []);
  await close();
});

test('New drive with Cheap LFS opens the wizard with the backup step on, and unlocking an existing drive has no steps', {skip}, async () => {
  const {page, errors, close} = await open();
  await page.evaluate(() => document.querySelector('mfe-navigation-rail').shadowRoot.querySelector('[data-destination="drive"]').click());
  await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('mfe-navigation-rail').shadowRoot.querySelector('.fab').click());
  await page.waitForTimeout(500);
  await page.locator('text=New drive with Cheap LFS').first().click();
  await page.waitForTimeout(700);
  assert.equal(await step(page), 'where');
  assert.equal(await page.evaluate(() => document.getElementById('cheap-lfs-enable').checked), true);
  await page.locator('.wizard-next').click();
  await page.waitForTimeout(300);
  assert.equal(await step(page), 'backup');
  assert.equal(await page.evaluate(() => !document.getElementById('cheap-lfs-detail').hidden && document.getElementById('cheap-lfs-status').isConnected), true, 'the repository field and sign-in status are on the step');
  await page.locator('.wizard-next').click();
  await page.waitForTimeout(300);
  assert.equal(await step(page), 'backup', 'an empty owner/name keeps the person on Backup');
  await page.locator('#dialog-cancel').click();
  await page.waitForTimeout(400);
  await page.evaluate(() => window.drive.selectSession('s3'));
  await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('unlock-button').dispatchEvent(new MouseEvent('click', {bubbles: true, composed: true})));
  await page.waitForTimeout(600);
  const form = await page.evaluate(() => ({open: Boolean(document.getElementById('vault-dialog').open), wizard: document.getElementById('vault-form').dataset.wizard, progressHidden: document.querySelector('.wizard-progress').hidden, submit: document.getElementById('dialog-submit').hidden}));
  assert.deepEqual(form, {open: true, wizard: 'off', progressHidden: true, submit: false});
  assert.deepEqual(errors, []);
  await close();
});

test.after(async () => { await hosting?.close(); await browser?.close(); });
