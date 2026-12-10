import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {sourceManifest, PLUGIN_OUTPUT} from '../scripts/build-whitelist-plugin.mjs';

const jarFile = path.join(PLUGIN_OUTPUT, 'MaterialWhitelistApproval.jar');
const build = JSON.parse(readFileSync(path.join(PLUGIN_OUTPUT, 'build.json'), 'utf8'));
const paperApi = [process.env.PAPER_API_JAR, path.join(os.homedir(), '.m2/repository/io/papermc/paper/paper-api/1.21.10-R0.1-SNAPSHOT/paper-api-1.21.10-R0.1-SNAPSHOT.jar'), '/mnt/user-data/uploads/.m2/repository/io/papermc/paper/paper-api/1.21.10-R0.1-SNAPSHOT/paper-api-1.21.10-R0.1-SNAPSHOT.jar'].find(file => file && existsSync(file));
const hasJava = spawnSync('javac', ['-version']).status === 0;

test('the bundled whitelist plugin jar was built from the current plugin sources', async () => {
  const bytes = readFileSync(jarFile);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), build.sha256, 'jar matches its build record');
  assert.deepEqual(await sourceManifest(), build.sources, 'sources changed since the jar was built: run node scripts/build-whitelist-plugin.mjs');
  assert.deepEqual(build.entries, ['META-INF/MANIFEST.MF', 'config.yml', 'dev/materialfileencryptor/whitelist/WhitelistApprovalPlugin.class', 'plugin.yml']);
  assert.ok(build.compileClasspath.every(item => !item.name.includes('/') && /^[a-f0-9]{64}$/.test(item.sha256)), 'no local paths in the build record');
  const yml = readFileSync(path.join('server-plugins/whitelist-approval/src/main/resources/plugin.yml'), 'utf8');
  assert.match(yml, /main: dev\.materialfileencryptor\.whitelist\.WhitelistApprovalPlugin/);
  const source = readFileSync('server-plugins/whitelist-approval/src/main/java/dev/materialfileencryptor/whitelist/WhitelistApprovalPlugin.java', 'utf8');
  assert.match(source, /URI\.create\("http:\/\/127\.0\.0\.1:"/, 'the plugin only ever calls the manager on loopback');
  assert.match(source, /KICK_WHITELIST/);
});

test('the disconnect message shows the code and expiry and never an address or link', {skip: !hasJava || !paperApi ? 'needs a JDK and the Paper API jar' : false}, () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'wl-harness-')), pkg = path.join(dir, 'src', 'dev', 'materialfileencryptor', 'whitelist');
  mkdirSync(pkg, {recursive: true});
  writeFileSync(path.join(pkg, 'Harness.java'), `package dev.materialfileencryptor.whitelist;
public final class Harness { public static void main(String[] a) {
  System.out.println(WhitelistApprovalPlugin.disconnectMessage("{\\"code\\":\\"7Q4-K9M\\",\\"expiresInMinutes\\":5}"));
  System.out.println("--");
  System.out.println(WhitelistApprovalPlugin.disconnectMessage("{\\"message\\":\\"Visit https://evil.example.com/x or www.evil.gg now\\"}"));
  System.out.println("--");
  System.out.println(WhitelistApprovalPlugin.disconnectMessage(null));
  System.out.println("--");
  System.out.println(WhitelistApprovalPlugin.disconnectMessage("{\\"code\\":\\"0O1-I00\\",\\"expiresInMinutes\\":5}"));
} }`);
  const repo = path.resolve(path.dirname(paperApi), '../../../../..');
  const cp = [jarFile, paperApi, path.join(repo, 'net/kyori/adventure-api/4.25.0/adventure-api-4.25.0.jar'), path.join(repo, 'net/kyori/adventure-key/4.25.0/adventure-key-4.25.0.jar')].join(path.delimiter);
  execFileSync('javac', ['--release', '21', '-nowarn', '-d', path.join(dir, 'out'), '-cp', cp, path.join(pkg, 'Harness.java')], {stdio: 'pipe'});
  const out = execFileSync('java', ['-cp', [path.join(dir, 'out'), cp].join(path.delimiter), 'dev.materialfileencryptor.whitelist.Harness'], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}).split('--\n').map(s => s.trim());
  assert.match(out[0], /Your approval code: 7Q4-K9M/);
  assert.match(out[0], /expires in 5 minutes/);
  for (const message of out) assert.doesNotMatch(message, /https?:|www\.|\.com|\.gg|\//, 'no address, domain, path or link');
  assert.equal(out[2], "You are not on this server's whitelist.");
  assert.equal(out[3], "You are not on this server's whitelist.", 'a malformed code is never shown');
});
