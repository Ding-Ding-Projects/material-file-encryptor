import { runForgeCommand } from '../forge-workflow.js';
import { githubToolEnvironment } from './github-sign-in.js';

const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const REPOSITORY = /^[A-Za-z0-9](?:[A-Za-z0-9_.-]{0,99})$/;
const MAX_REPOSITORIES = 200;
const MAX_ORGANIZATIONS = 100;
const PAGE_SIZE = 100;
const REPOSITORY_FIELDS = '{id,full_name,name,owner:.owner.login,owner_type:.owner.type,description,private,visibility,html_url,default_branch,permissions:{admin:.permissions.admin,maintain:.permissions.maintain,push:.permissions.push,triage:.permissions.triage,pull:.permissions.pull},language,updated_at,topics:(.topics // [])}';
export const GITHUB_REPOSITORY_BROWSER_METHODS = Object.freeze(new Set([
  'githubRepositoryPersonal', 'githubRepositoryOrganizations', 'githubRepositoryOwner', 'githubRepositoryCreate',
]));

export class GithubRepositoryBrowserError extends Error {
  constructor(code, message, options = {}) {
    super(message, options);
    this.name = 'GithubRepositoryBrowserError';
    this.code = code;
    this.capability = options.capability ?? null;
  }
}

function requireLogin(value, label) {
  if (typeof value !== 'string' || !LOGIN.test(value)) throw new GithubRepositoryBrowserError('invalid-owner', `Choose a valid ${label}.`);
  return value;
}

function requireRepositoryName(value) {
  if (typeof value !== 'string' || !REPOSITORY.test(value) || value.endsWith('.git') || value.endsWith('.'))
    throw new GithubRepositoryBrowserError('invalid-name', 'Enter a valid repository name.');
  return value;
}
function requirePage(value) {
  if (!Number.isInteger(value) || value < 1 || value > 1000) throw new GithubRepositoryBrowserError('invalid-page', 'Choose a valid results page.');
  return value;
}
const responseStatus = result => Number(/\bHTTP\s+(\d{3})\b/i.exec(String(result?.output ?? ''))?.[1] ?? 0);

function normalizeRepository(row) {
  if (!row || !Number.isSafeInteger(row.id) || !LOGIN.test(row.owner ?? '') || !REPOSITORY.test(row.name ?? '')
    || typeof row.full_name !== 'string' || row.full_name.length > 140 || typeof row.private !== 'boolean'
    || typeof row.permissions?.push !== 'boolean' || typeof row.default_branch !== 'string' || row.default_branch.length > 255)
    return null;
  const topics = Array.isArray(row.topics) ? row.topics.filter(value => typeof value === 'string' && value.length <= 50).slice(0, 20) : [];
  return {
    id: row.id,
    fullName: row.full_name,
    name: row.name,
    owner: row.owner,
    ownerType: row.owner_type === 'Organization' ? 'organization' : row.owner_type === 'User' ? 'user' : 'unknown',
    description: typeof row.description === 'string' ? row.description.slice(0, 500) : '',
    visibility: row.private ? 'private' : 'public',
    url: typeof row.html_url === 'string' && row.html_url.length <= 300 ? row.html_url : null,
    defaultBranch: row.default_branch,
    writable: row.permissions.push,
    permissions: Object.fromEntries(['admin', 'maintain', 'push', 'triage', 'pull'].map(key => [key, typeof row.permissions[key] === 'boolean' ? row.permissions[key] : null])),
    language: typeof row.language === 'string' ? row.language.slice(0, 80) : null,
    updatedAt: typeof row.updated_at === 'string' && row.updated_at.length <= 40 ? row.updated_at : null,
    topics,
  };
}

/** Uses only the verified bundled GitHub CLI and its existing protected credential store. */
export function createGithubRepositoryBrowser({ resolveTool, execute = runForgeCommand, env = process.env } = {}) {
  if (typeof resolveTool !== 'function') throw new TypeError('A verified GitHub CLI resolver is required.');
  async function command(args, signal) {
    signal?.throwIfAborted();
    const executable = await resolveTool('gh');
    signal?.throwIfAborted();
    let result;
    try { result = await execute(executable, ['api', '--hostname', 'github.com', ...args], { signal, env: githubToolEnvironment(env) }); }
    catch { throw new GithubRepositoryBrowserError('cli-unavailable', 'The bundled GitHub command could not complete.', { cause: 'transport' }); }
    signal?.throwIfAborted();
    return result;
  }
  async function apiJson(args, signal) {
    const result = await command(args, signal);
    if (result.code !== 0) { const status = responseStatus(result); throw new GithubRepositoryBrowserError(status === 404 ? 'not-found' : status === 403 ? 'permission-denied' : 'request-failed', 'GitHub did not return the requested repository data.'); }
    if (typeof result.output !== 'string' || Buffer.byteLength(result.output, 'utf8') > 262144)
      throw new GithubRepositoryBrowserError('response-too-large', 'GitHub returned more data than this view can safely process.');
    try { return JSON.parse(result.output); } catch { throw new GithubRepositoryBrowserError('invalid-response', 'GitHub returned data that could not be verified.'); }
  }
  async function listRepositoriesAt(endpoint, cap, signal, startPage = 1) {
    requirePage(startPage);
    const items = []; let truncated = false;
    for (let page = startPage; page <= Math.min(1000, startPage + Math.ceil((cap + 1) / PAGE_SIZE) - 1); page++) {
      const separator = endpoint.includes('?') ? '&' : '?';
      const result = await command([`${endpoint}${separator}page=${page}`, '--jq', `map(${REPOSITORY_FIELDS})`], signal);
      if (result.code !== 0) { const status = responseStatus(result); throw new GithubRepositoryBrowserError(status === 404 ? 'not-found' : status === 403 ? 'permission-denied' : 'request-failed', 'GitHub did not return repositories for this owner.'); }
      if (typeof result.output !== 'string' || Buffer.byteLength(result.output, 'utf8') > 262144) throw new GithubRepositoryBrowserError('response-too-large', 'GitHub returned more data than this view can safely process.');
      let rows; try { rows = JSON.parse(result.output); } catch { throw new GithubRepositoryBrowserError('invalid-response', 'GitHub returned data that could not be verified.'); }
      if (!Array.isArray(rows)) throw new GithubRepositoryBrowserError('invalid-response', 'GitHub returned data that could not be verified.');
      for (const row of rows) { const item = normalizeRepository(row); if (item) items.push(item); }
      if (items.length > cap) { truncated = true; break; }
      if (rows.length < PAGE_SIZE) break;
    }
    return { items: items.slice(0, cap), truncated, nextPage: truncated && startPage + cap / PAGE_SIZE <= 1000 ? startPage + cap / PAGE_SIZE : null };
  }
  async function viewer(signal) {
    const data = await apiJson(['user'], signal);
    return requireLogin(data?.login, 'signed-in account');
  }
  async function authScopes(signal) {
    const executable = await resolveTool('gh');
    let result;
    try { result = await execute(executable, ['auth', 'status', '--hostname', 'github.com', '--active'], { signal, env: githubToolEnvironment(env) }); }
    catch { throw new GithubRepositoryBrowserError('sign-in-required', 'Sign in to GitHub with the bundled command before browsing repositories.'); }
    if (result.code !== 0) throw new GithubRepositoryBrowserError('sign-in-required', 'Sign in to GitHub with the bundled command before browsing repositories.');
    return /Token scopes:[^\r\n]*'repo'/.test(result.output) && /Token scopes:[^\r\n]*'read:org'/.test(result.output);
  }

  return {
    /** Lists the signed-in account's personal repositories, with bounded renderer-search fields. */
    async listPersonalRepositories({ signal, page = 1 } = {}) {
      const account = await viewer(signal);
      const result = await listRepositoriesAt(`user/repos?affiliation=owner&sort=updated&per_page=${PAGE_SIZE}`, MAX_REPOSITORIES, signal, page);
      return { owner: account, ...result, items: result.items.filter(repository => repository.owner.toLowerCase() === account.toLowerCase()) };
    },
    /** Lists organizations only when the existing CLI credential includes the required read:org scope. */
    async listOrganizations({ signal, page = 1 } = {}) {
      requirePage(page);
      if (!await authScopes(signal)) return { available: false, reason: 'read-org-scope-required', organizations: [], truncated: false };
      const rows = [];
      for (let offset = 0; offset < 2 && page + offset <= 1000; offset++) {
        const result = await command([`user/orgs?per_page=${PAGE_SIZE}&page=${page + offset}`, '--jq', 'map({login,avatar_url,description})'], signal);
        if (result.code !== 0) return { available: false, reason: responseStatus(result) === 403 ? 'organization-access-unavailable' : 'organization-list-failed', organizations: [], truncated: false };
        if (typeof result.output !== 'string' || Buffer.byteLength(result.output, 'utf8') > 65536) return { available: false, reason: 'response-too-large', organizations: [], truncated: false };
        let next; try { next = JSON.parse(result.output); } catch { return { available: false, reason: 'invalid-response', organizations: [], truncated: false }; }
        if (!Array.isArray(next)) return { available: false, reason: 'invalid-response', organizations: [], truncated: false };
        rows.push(...next); if (next.length < PAGE_SIZE) break;
      }
      const organizations = rows.filter(row => LOGIN.test(row?.login ?? '')).slice(0, MAX_ORGANIZATIONS).map(row => ({
        login: row.login,
        avatarUrl: typeof row.avatar_url === 'string' && row.avatar_url.startsWith('https://') ? row.avatar_url.slice(0, 300) : null,
        description: typeof row.description === 'string' ? row.description.slice(0, 300) : '',
      }));
      const truncated = rows.length > MAX_ORGANIZATIONS;
      return { available: true, reason: null, organizations, truncated, nextPage: truncated && page < 1000 ? page + 1 : null };
    },
    /** Lists repositories for an owner explicitly selected by the caller. */
    async listOwnerRepositories({ owner, signal, page = 1 } = {}) {
      owner = requireLogin(owner, 'owner');
      const profile = await apiJson([`users/${owner}`], signal);
      if (!['User', 'Organization'].includes(profile?.type)) throw new GithubRepositoryBrowserError('unsupported-owner', 'That owner is not a supported GitHub account or organization.');
      const endpoint = profile.type === 'Organization' ? `orgs/${owner}/repos` : `users/${owner}/repos`;
      const result = await listRepositoriesAt(`${endpoint}?sort=updated&per_page=${PAGE_SIZE}`, MAX_REPOSITORIES, signal, page);
      return { owner, ownerType: profile.type === 'Organization' ? 'organization' : 'user', ...result };
    },
    /** Creates or verifies a repository. Existing automatic provisioning remains private by default. */
    async createRepository({ owner, name, visibility = 'private', signal } = {}) {
      owner = requireLogin(owner, 'owner');
      name = requireRepositoryName(name);
      if (!['public', 'private'].includes(visibility)) throw new GithubRepositoryBrowserError('invalid-visibility', 'Choose public or private visibility.');
      const account = await viewer(signal);
      const profile = await apiJson([`users/${owner}`], signal);
      if (!['User', 'Organization'].includes(profile?.type)) throw new GithubRepositoryBrowserError('unsupported-owner', 'That owner is not a supported GitHub account or organization.');
      if (profile.type === 'User' && profile.login.toLowerCase() !== account.toLowerCase())
        throw new GithubRepositoryBrowserError('personal-owner-mismatch', 'A personal repository can only be created under the signed-in account.');
      const fullName = `${owner}/${name}`;
      const endpoint = profile.type === 'Organization' ? `orgs/${owner}/repos` : 'user/repos';
      // GitHub rejects duplicate names without changing the existing repository. The exact readback below decides success.
      const created = await command([endpoint, '--method', 'POST', '--raw-field', `name=${name}`, '--field', `private=${visibility === 'private'}`, '--field', 'auto_init=true', '--silent'], signal);
      const readback = await command([`repos/${fullName}`, '--jq', REPOSITORY_FIELDS], signal);
      if (readback.code !== 0 || typeof readback.output !== 'string' || Buffer.byteLength(readback.output, 'utf8') > 16384)
        throw new GithubRepositoryBrowserError('readback-failed', 'Repository creation was not confirmed by GitHub readback.');
      let rows;
      try { rows = JSON.parse(readback.output); } catch { throw new GithubRepositoryBrowserError('invalid-response', 'GitHub returned repository data that could not be verified.'); }
      const repository = normalizeRepository(rows);
      if (!repository || repository.fullName.toLowerCase() !== fullName.toLowerCase() || repository.visibility !== visibility || !repository.writable || !repository.defaultBranch)
        throw new GithubRepositoryBrowserError('verification-failed', 'The repository does not match the requested name, visibility, write permission, and default branch.');
      return { created: created.code === 0, repository };
    },
  };
}

export function dispatchGithubRepositoryBrowser(browser, method, params = {}) {
  if (!GITHUB_REPOSITORY_BROWSER_METHODS.has(method)) throw new Error('Unsupported GitHub repository browser request.');
  if (method === 'githubRepositoryPersonal') return browser.listPersonalRepositories(params);
  if (method === 'githubRepositoryOrganizations') return browser.listOrganizations(params);
  if (method === 'githubRepositoryOwner') return browser.listOwnerRepositories(params);
  return browser.createRepository(params);
}
