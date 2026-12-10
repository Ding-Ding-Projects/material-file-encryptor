import test from 'node:test';
import assert from 'node:assert/strict';
import { createGithubRepositoryBrowser } from '../src/main/split-storage/github-repository-browser.js';

test('repository and organization discovery use bounded pages supported by the CLI', async () => {
  const calls = [];
  const browser = createGithubRepositoryBrowser({ resolveTool: async () => 'gh', execute: async (_tool, args) => {
    calls.push(args);
    if (args[0] === 'auth') return { code: 0, output: "Token scopes: 'repo', 'read:org'" };
    if (args.includes('user')) return { code: 0, output: JSON.stringify({ login: 'Alice' }) };
    if (args.some(value => value.startsWith('user/orgs?'))) return { code: 0, output: JSON.stringify([{ login: 'Team', description: null }]) };
    if (args.some(value => value.startsWith('user/repos?'))) return { code: 0, output: JSON.stringify([{ id: 1, full_name: 'Alice/example', name: 'example', owner: 'Alice', owner_type: 'User', private: true, default_branch: 'main', permissions: { push: true } }]) };
    throw Error('Unexpected request');
  } });
  const [repositories, organizations] = await Promise.all([browser.listPersonalRepositories(), browser.listOrganizations()]);
  assert.equal(repositories.items[0].fullName, 'Alice/example');
  assert.equal(organizations.organizations[0].login, 'Team');
  assert.ok(calls.every(args => !args.includes('--slurp') && !args.includes('--paginate')));
  assert.ok(calls.some(args => args.some(value => value.includes('page=1'))));
});

test('repository creation verifies requested visibility and write permission', async () => {
  let writable = true; let isPrivate = false;
  const browser = createGithubRepositoryBrowser({ resolveTool: async () => 'gh', execute: async (_tool, args) => {
    if (args[3] === 'user') return { code: 0, output: JSON.stringify({ login: 'Alice' }) };
    if (args[3] === 'users/Alice') return { code: 0, output: JSON.stringify({ login: 'Alice', type: 'User' }) };
    if (args[3] === 'user/repos') return { code: 0, output: '' };
    return { code: 0, output: JSON.stringify({ id: 1, full_name: 'Alice/example', name: 'example', owner: 'Alice', owner_type: 'User', private: isPrivate, default_branch: 'main', permissions: { push: writable } }) };
  } });
  const result = await browser.createRepository({ owner: 'Alice', name: 'example', visibility: 'public' });
  assert.equal(result.repository.visibility, 'public');
  writable = false;
  await assert.rejects(browser.createRepository({ owner: 'Alice', name: 'example', visibility: 'public' }), /does not match/);
  writable = true; isPrivate = true;
  await assert.rejects(browser.createRepository({ owner: 'Alice', name: 'example', visibility: 'public' }), /does not match/);
});

test('a large organization can load later pages without skipping or duplicating repositories', async () => {
  const browser = createGithubRepositoryBrowser({ resolveTool: async () => 'gh', execute: async (_tool, args) => {
    if (args[3] === 'users/Team') return { code: 0, output: JSON.stringify({ login: 'Team', type: 'Organization' }) };
    const url = new URL('https://example.invalid/' + args[3]);
    const page = Number(url.searchParams.get('page'));
    const count = page <= 3 ? 100 : page === 4 ? 3 : 0;
    const rows = Array.from({ length: count }, (_, index) => {
      const id = (page - 1) * 100 + index + 1;
      return { id, full_name: `Team/repo-${id}`, name: `repo-${id}`, owner: 'Team', owner_type: 'Organization', private: true, default_branch: 'main', permissions: { push: true } };
    });
    return { code: 0, output: JSON.stringify(rows) };
  } });
  const first = await browser.listOwnerRepositories({ owner: 'Team' });
  assert.equal(first.items.length, 200); assert.equal(first.nextPage, 3);
  const second = await browser.listOwnerRepositories({ owner: 'Team', page: first.nextPage });
  assert.equal(second.items.length, 103); assert.equal(second.nextPage, null);
  assert.equal(new Set([...first.items, ...second.items].map(item => item.id)).size, 303);
  await assert.rejects(browser.listOwnerRepositories({ owner: 'Team', page: 1001 }), /valid results page/);
});
