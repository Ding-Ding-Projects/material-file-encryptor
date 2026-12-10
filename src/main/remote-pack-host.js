import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createForgeToolResolver } from './forge-transport.js';
import { createGithubSignIn, githubToolEnvironment, GITHUB_DEVICE_PAGE } from './split-storage/github-sign-in.js';
import { createGithubClient } from '../features/virtual-disks/remote-pack/github.js';
import { createPasswordSource } from '../features/virtual-disks/remote-pack/password.js';
import { createRemotePackService, REQUIRED_SCOPES, STAGES, STAGE_TEXT } from '../features/virtual-disks/remote-pack/service.js';

export const REMOTE_PACK_ACTIONS = Object.freeze(['signInStatus', 'signInStart', 'signInCancel', 'signInOpen', 'signOut', 'plan', 'start', 'cancel', 'retry', 'cleanUp', 'jobs', 'about']);
const SCOPES = REQUIRED_SCOPES.map(item => item.scope);
const MAX_OUTPUT = 4 * 1024 * 1024;

/** Runs the bundled gh with no shell. Standard input carries the secret value for `gh secret set`; nothing else does. */
export function createGhRunner({ resolveTool, spawnProcess = spawn, env = process.env }) {
  return async (args, { input = null, timeoutMs = 10 * 60 * 1000 } = {}) => {
    const executable = await resolveTool('gh');
    return new Promise(resolve => {
      let stdout = '', stderr = '', settled = false, child;
      const done = code => { if (settled) return; settled = true; clearTimeout(timer); resolve({ code, stdout, stderr }); };
      const timer = setTimeout(() => { try { child?.kill(); } catch { /* gone */ } done(null); }, timeoutMs);
      try { child = spawnProcess(executable, args, { env: githubToolEnvironment(env), shell: false, windowsHide: true, stdio: [input === null ? 'ignore' : 'pipe', 'pipe', 'pipe'] }); }
      catch { done(null); return; }
      child.stdout.on('data', chunk => { if (stdout.length < MAX_OUTPUT) stdout += chunk; });
      child.stderr.on('data', chunk => { if (stderr.length < MAX_OUTPUT) stderr += chunk; });
      child.once('error', () => done(null)); child.once('close', code => done(code));
      if (input !== null) { child.stdin.end(input); }
    });
  };
}

export function registerRemotePackFeature({ dataDirectory, toolsDirectory, safeStorage, openExternal, emit = () => {}, freeBytes }) {
  const resolveTool = createForgeToolResolver(toolsDirectory);
  const run = createGhRunner({ resolveTool });
  const signIn = createGithubSignIn({ resolveTool, openPage: url => openExternal(url), scopes: SCOPES, requiredScopes: SCOPES });
  const service = createRemotePackService({ dataDirectory, github: createGithubClient({ run }), signIn, passwordSource: createPasswordSource({ directory: path.join(dataDirectory, 'remote-pack'), safeStorage }),
    emit: data => emit('remote-pack', data), freeBytes: freeBytes ?? (async folder => { try { const stat = await fs.statfs(folder); return Number(stat.bavail) * Number(stat.bsize); } catch { return Infinity; } }) });
  void service.recover().catch(() => {});
  const handlers = {
    signInStatus: () => signIn.status(), signInStart: () => signIn.start(), signInCancel: () => signIn.cancel(), signInOpen: () => signIn.open(),
    async signOut() { const result = await run(['auth', 'logout', '--hostname', 'github.com'], { input: 'y\n', timeoutMs: 30000 }); if (result.code !== 0) throw new Error('GitHub sign-out did not finish.'); return signIn.status(); },
    plan: payload => service.plan(payload), start: payload => service.start(payload), cancel: ({ id }) => service.cancel(id), retry: ({ id }) => service.retry(id), cleanUp: ({ id }) => service.cleanUp(id),
    async jobs() { return { jobs: await service.jobs() }; },
    about() { return { scopes: REQUIRED_SCOPES, stages: STAGES.map(id => ({ id, en: STAGE_TEXT[id][0], yue: STAGE_TEXT[id][1] })), devicePage: GITHUB_DEVICE_PAGE }; }
  };
  return {
    async dispatch(action, payload = {}) {
      if (!REMOTE_PACK_ACTIONS.includes(action)) throw new Error('Unsupported remote pack request.');
      return handlers[action](payload);
    },
    get pending() { return service.pending + (signIn.pending ? 1 : 0); },
    close() { signIn.close(); service.stopAll(); }
  };
}
