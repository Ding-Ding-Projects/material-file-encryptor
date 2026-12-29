import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRegistryBackground } from '../src/main/registry-background.js';
const principal = 'S-1-5-21-123-456-789-1001';
async function fixture(t, { xml, marker, normalize } = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'registry-task-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  if (marker) await fs.writeFile(path.join(root, 'registry-task-owned.json'), JSON.stringify(marker));
  const commands = []; let stored = xml;
  const executable = 'C:\\Program Files\\MaterialFileEncryptor\\MaterialFileEncryptor.exe';
  const run = async (binary, args) => {
    commands.push({ binary, args });
    if (binary.endsWith('whoami.exe')) return { stdout: `"user","${principal}"` };
    if (args.includes('/Query')) { if (!stored) throw Object.assign(Error(), { code: 1 }); return { stdout: stored }; }
    if (args.includes('/Create')) { const submitted = (await fs.readFile(path.join(root, 'registry-task.xml'))).toString('utf16le'); stored = normalize ? normalize(submitted) : submitted; return { stdout: '' }; }
    if (args.includes('/Delete')) { stored = null; return { stdout: '' }; }
    throw Error('Unexpected command');
  };
  return { root, commands, readXml:()=>stored, replaceXml:value=>{stored=value;}, register: createRegistryBackground({ root, executable, platform: 'win32', packaged: true, run }), executable };
}
test('registration is signed-in, least privilege, no wake and exact executable', async t => {
  const f = await fixture(t); await f.register(true);
  const xml = f.readXml();
  assert.match(xml, /<ExecutionTimeLimit>PT0S<\/ExecutionTimeLimit>/);
  for (const expected of ['<LogonType>InteractiveToken</LogonType>', `<UserId>${principal}</UserId>`, '<RunLevel>LeastPrivilege</RunLevel>', '<WakeToRun>false</WakeToRun>', '<Arguments>--registry-sync</Arguments>']) assert.ok(xml.includes(expected));
  assert.equal(f.commands.some(command => command.args.includes('/RP')), false);
  assert.equal(f.commands.find(command=>command.args.includes('/Create')).args.includes('/F'),false);
  await assert.rejects(fs.stat(path.join(f.root,'registry-task.xml')), {code:'ENOENT'});
  await f.register(false); assert.ok(f.commands.some(command => command.args.includes('/Delete')));
});

test('owned missing or disabled schedule triggers are repaired while intact tasks are reused',async t=>{
  const f=await fixture(t);await f.register(true);const valid=f.readXml();
  const creates=()=>f.commands.filter(command=>command.args.includes('/Create')).length;
  await f.register(true);assert.equal(creates(),1);
  for(const altered of [valid.replace('<Enabled>true</Enabled>','<Enabled>false</Enabled>'),valid.replace(/<Triggers>[\s\S]*?<\/Triggers>/,'<Triggers/>'),valid.replace('PT5M','PT15M')]){
    const before=creates();f.replaceXml(altered);await f.register(true);assert.equal(creates(),before+1);assert.equal(f.readXml(),valid);
  }
});
test('an owned one-hour task is updated in place once, never stopped on a closed launch', async t => {
  const f = await fixture(t);
  await f.register(true);
  const valid = f.readXml();
  f.replaceXml(valid.replace('PT0S', 'PT1H'));
  f.commands.length = 0;
  await f.register(true);
  await f.register(true);
  assert.equal(f.readXml(), valid);
  const mutations = f.commands.filter(({ args }) => !args.includes('/Query') && !args.includes('/user'));
  assert.deepEqual(mutations.map(({ args }) => args[0]), ['/Create']);
  assert.ok(mutations[0].args.includes('/F'));
});

test('a missing, finite or conflicting task time limit fails readback', async t => {
  for (const replacement of ['', '<ExecutionTimeLimit>PT1H</ExecutionTimeLimit>',
    '<ExecutionTimeLimit>PT0S</ExecutionTimeLimit><ExecutionTimeLimit>PT1H</ExecutionTimeLimit>']) {
    const f = await fixture(t, { normalize: xml => xml.replace('<ExecutionTimeLimit>PT0S</ExecutionTimeLimit>', replacement) });
    await assert.rejects(f.register(true), /readback did not match/);
    const marker = JSON.parse(await fs.readFile(path.join(f.root, 'registry-task-owned.json'), 'utf8'));
    assert.equal(marker.pending, true);
    assert.equal(f.commands.some(({ args }) => args.includes('/End') || args.includes('/Delete')), false);
  }
});

test('an existing repointed task is preserved even when its arguments match', async t => {
  const executable = 'C:\\Program Files\\MaterialFileEncryptor\\MaterialFileEncryptor.exe';
  for (const enabled of [true, false]) {
    const f = await fixture(t, { marker: { task: 'MaterialFileEncryptor.RegistrySync', executable, principal },
      xml: `<Task><Command>C:\\Other.exe</Command><Arguments>--registry-sync</Arguments><UserId>${principal}</UserId><LogonType>InteractiveToken</LogonType></Task>` });
    await assert.rejects(f.register(enabled), /ownership/);
    assert.equal(f.commands.some(command => command.args.includes('/Create') || command.args.includes('/Delete')), false);
  }
});
test('an existing task without the private ownership marker is preserved', async t => {
  const f = await fixture(t, { xml: '<Task><Arguments>--registry-sync</Arguments></Task>' });
  await assert.rejects(f.register(true), /ownership/);
  assert.equal(f.commands.some(command => command.args.includes('/Create')), false);
});
// Task Scheduler saves only settings that differ from its defaults, so a task this feature just created comes back
// without Enabled, RunLevel or WakeToRun. Reading those absences as wrong ownership refused the task for ever.
const elideDefaults = xml => xml.replaceAll('<Enabled>true</Enabled>', '').replace('<RunLevel>LeastPrivilege</RunLevel>', '').replace('<WakeToRun>false</WakeToRun>', '');
test('a task saved without its default settings is still owned, verified and reused', async t => {
  const f = await fixture(t, { normalize: elideDefaults });
  await f.register(true);
  const stored = f.readXml();
  assert.equal(stored.includes('<Enabled>'), false);
  assert.equal(stored.includes('<RunLevel>'), false);
  assert.equal(stored.includes('<WakeToRun>'), false);
  const creates = () => f.commands.filter(command => command.args.includes('/Create')).length;
  assert.equal(creates(), 1);
  await f.register(true);
  assert.equal(creates(), 1, 'a verified default-elided task is reused, not recreated');
  const marker = JSON.parse(await fs.readFile(path.join(f.root, 'registry-task-owned.json'), 'utf8'));
  assert.equal(marker.pending, undefined, 'the ownership marker records the verified task');
});
test('a task that asks for elevation or a wake is still refused when its command matches', async t => {
  const executable = 'C:\\Program Files\\MaterialFileEncryptor\\MaterialFileEncryptor.exe';
  for (const wrong of ['<RunLevel>HighestAvailable</RunLevel>', '<WakeToRun>true</WakeToRun>']) {
    const f = await fixture(t, { marker: { task: 'MaterialFileEncryptor.RegistrySync', executable, principal },
      xml: `<Task><Command>${executable}</Command><Arguments>--registry-sync</Arguments><UserId>${principal}</UserId><LogonType>InteractiveToken</LogonType>${wrong}</Task>` });
    await assert.rejects(f.register(true), /ownership/);
    assert.equal(f.commands.some(command => command.args.includes('/Create') || command.args.includes('/Delete')), false);
  }
});
