import { runForgeCommand } from '../forge-workflow.js';
import { CHEAP_LFS_REPOSITORY, CheapLfsError } from './cheap-lfs-location.js';
import { githubToolEnvironment } from './github-sign-in.js';

/** Provision a missing mirror destination through the same signed-in CLI used for releases. */
export function createCheapLfsRepositoryProvisioner({ resolveTool, execute = runForgeCommand, env = process.env }) {
  return async (repository, signal) => {
    if (!CHEAP_LFS_REPOSITORY.test(repository)) throw new CheapLfsError('Enter the GitHub repository as owner/name.');
    signal?.throwIfAborted();
    const executable = await resolveTool('gh');
    const api = (...args) => {
      signal?.throwIfAborted();
      return execute(executable, ['api', '--hostname', 'github.com', ...args], { signal, env: githubToolEnvironment(env) });
    };
    const viewer = await api('user', '--jq', '.login');
    if (viewer.code !== 0 || !/^[A-Za-z0-9-]{1,39}$/.test(viewer.output.trim()))
      throw new CheapLfsError('Sign in to GitHub before creating the private backup repository.', { connected: false });

    const [owner, name] = repository.split('/');
    const endpoint = viewer.output.trim().toLowerCase() === owner.toLowerCase()
      ? 'user/repos' : `orgs/${owner}/repos`;
    await api(endpoint, '--method', 'POST', '--raw-field', `name=${name}`,
      '--field', 'private=true', '--field', 'auto_init=true', '--silent');

    // Another attempt may have created it first. Require exact private, writable readback in either case.
    const result = await api(`repos/${repository}`, '--jq', '[.full_name, .private, .permissions.push, .default_branch]');
    let verified = false;
    if (result.code === 0) {
      try {
        const [fullName, isPrivate, writable, defaultBranch] = JSON.parse(result.output);
        verified = fullName.toLowerCase() === repository.toLowerCase() && isPrivate === true
          && writable === true && typeof defaultBranch === 'string' && Boolean(defaultBranch);
      } catch { /* Unverifiable response. */ }
    }
    if (!verified) throw new CheapLfsError(`Could not verify a private backup repository at ${repository}. Check that the signed-in account can create and write repositories under this owner.`);
  };
}
