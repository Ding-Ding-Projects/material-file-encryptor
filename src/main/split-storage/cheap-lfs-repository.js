import { CHEAP_LFS_REPOSITORY, CheapLfsError } from './cheap-lfs-location.js';
import { createGithubRepositoryBrowser } from './github-repository-browser.js';

/** Provision a missing mirror destination through the same signed-in CLI used for releases. */
export function createCheapLfsRepositoryProvisioner({ resolveTool, execute, env = process.env, browser: sharedBrowser = null }) {
  const browser = sharedBrowser ?? createGithubRepositoryBrowser({ resolveTool, ...(execute ? { execute } : {}), env });
  return async (repository, signal, { visibility = 'private' } = {}) => {
    if (!CHEAP_LFS_REPOSITORY.test(repository)) throw new CheapLfsError('Enter the GitHub repository as owner/name.');
    const [owner, name] = repository.split('/');
    try {
      await browser.createRepository({ owner, name, visibility, signal });
    } catch {
      signal?.throwIfAborted();
      const description = visibility === 'public' ? 'repository' : 'private backup repository';
      throw new CheapLfsError(`Could not verify the ${description} at ${repository}. Check that the signed-in account can create and write repositories under this owner.`);
    }
  };
}
