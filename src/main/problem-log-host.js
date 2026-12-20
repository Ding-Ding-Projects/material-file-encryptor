import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createForgeToolResolver } from './forge-transport.js';
import { createGithubSignIn } from './split-storage/github-sign-in.js';
import { createGhRunner } from './remote-pack-host.js';
import { createProblemLogService } from '../features/problem-log/service.js';

export const PROBLEM_LOG_ACTIONS = Object.freeze(['status', 'record', 'createRepository', 'useRepository', 'setAutomatic', 'pause', 'resume', 'clear', 'forget', 'retry',
  'signInStatus', 'signInStart', 'signInCancel', 'signInOpen']);

/** The private problem log in the main process. The GitHub sign-in stays in the bundled GitHub command-line tool. */
function packageVersion(applicationRoot) {
  try { return String(JSON.parse(readFileSync(path.join(applicationRoot || '', 'package.json'), 'utf8')).version || 'unknown'); } catch { return 'unknown'; }
}

export function registerProblemLogFeature({ dataDirectory, toolsDirectory, openExternal, emit = () => {}, applicationRoot, appVersion = packageVersion(applicationRoot) }) {
  const resolveTool = createForgeToolResolver(toolsDirectory);
  const run = createGhRunner({ resolveTool });
  const signIn = createGithubSignIn({ resolveTool, openPage: url => openExternal(url), scopes: ['repo'], requiredScopes: ['repo'] });
  const service = createProblemLogService({ dataDirectory, run, signIn, appVersion, emit: data => emit('problem-log', data) });
  service.start();
  return {
    async dispatch(action, payload = {}) {
      if (!PROBLEM_LOG_ACTIONS.includes(action)) throw new Error('Unsupported problem log request.');
      return service[action](payload);
    },
    get pending() { return service.pending; },
    close() { service.close(); }
  };
}
