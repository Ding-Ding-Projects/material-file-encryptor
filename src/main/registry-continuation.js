import { registryDestination } from './registry-storage.js';

export const TAG_CAPACITY = 1000;
export const CONTINUATION_ERROR = 'The next backup repository could not be verified. Check ownership, name availability and visibility before retrying.';

export function continuationName(repository) {
  registryDestination({ repository });
  const [owner, name] = repository.split('/');
  const match = /^(.*)-continue-([1-9][0-9]*)$/.exec(name);
  const number = match ? Number(match[2]) + 1 : 2;
  if (!Number.isSafeInteger(number)) throw Error(CONTINUATION_ERROR);
  const suffix = '-continue-' + number;
  const stem = (match?.[1] ?? name).slice(0, 100 - suffix.length).replace(/[._-]+$/, '');
  return registryDestination({ repository: owner + '/' + stem + suffix }).repository;
}

// Only follow links recorded by this client. A similar name on the service
// alone does not establish ownership or permission to upload there.
export function repositoryChain(row) {
  const previous = row.previousRepositories ?? [];
  if (!Array.isArray(previous)) throw Error(CONTINUATION_ERROR);
  const chain = [...previous, row.repository];
  for (let i = 1; i < chain.length; i++) {
    if (continuationName(chain[i - 1]) !== chain[i]) throw Error(CONTINUATION_ERROR);
  }
  return chain;
}

export async function continueRepository({ row, rows, create, save, signal }) {
  signal.throwIfAborted();
  const chain = repositoryChain(row);
  const next = continuationName(row.repository);
  const recorded = Object.values(rows).some(other => {
    if (other.visibility !== row.visibility) return false;
    const repositories = repositoryChain(other);
    const index = repositories.indexOf(row.repository);
    return index !== -1 && repositories[index + 1] === next;
  });
  if (!recorded) {
    try {
      const result = await create(next, signal, row.visibility);
      if (result?.created !== true || result.repository !== next || result.visibility !== row.visibility)
        throw Error(CONTINUATION_ERROR);
    } catch { signal.throwIfAborted(); throw Error(CONTINUATION_ERROR); }
  }
  // Persist before any layer transfer so a failed upload uses the same destination on retry.
  const prior = { ...row };
  Object.assign(row, { repository: next, previousRepositories: chain, merged: [], tagCount: null, snapshotCount: null, lastPrune: null });
  try { await save(); }
  catch (error) {
    for (const key of Object.keys(row)) if (!Object.hasOwn(prior, key)) delete row[key];
    Object.assign(row, prior);
    throw error;
  }
  return { created: !recorded };
}

export async function listChain(row, storage, signal) {
  const items = [], seen = new Set();
  for (const repository of repositoryChain(row).reverse()) {
    signal.throwIfAborted();
    const revisions = await storage({ ...row, repository }).list(signal);
    for (const revision of revisions) {
      if (seen.has(revision.digest)) continue;
      seen.add(revision.digest);
      items.push({ ...revision, repository });
    }
  }
  return items;
}
