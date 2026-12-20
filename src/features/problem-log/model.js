import { createHash } from 'node:crypto';

// The private problem log keeps only what a problem is, never what it said: a category, a code and the app version.
// Messages, stacks, paths, names, arguments, tokens and personal data never enter a record, so they can never reach a
// batch. Repeats are grouped with a count and their first and last time.

export const HOUR_MS = 60 * 60 * 1000;
export const GROUP_LIMIT = 300;
const MAX_BACKOFF_MS = 6 * HOUR_MS;
const TOKEN = /^[a-z][a-z0-9-]{0,39}$/;
const CODE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,59}$/;
const VERSION = /^\d{1,5}\.\d{1,5}\.\d{1,5}(?:-[0-9A-Za-z.-]{1,32})?$/;

export function emptyState() {
  return { version: 1, automatic: false, account: null, destination: null, pending: [], dropped: 0, inflight: null,
    lastConfirmed: null, nextAllowed: 0, retryAt: 0, failures: 0, paused: null };
}

/** Keeps a record only when every field is a safe token. Free text of any kind is refused, not trimmed. */
export function sanitizeRecord(record, at) {
  const category = typeof record?.category === 'string' && TOKEN.test(record.category) ? record.category : null;
  const code = typeof record?.code === 'string' && CODE.test(record.code) ? record.code : null;
  const version = typeof record?.version === 'string' && VERSION.test(record.version) ? record.version : 'unknown';
  const when = Number.isFinite(at) ? at : Date.parse(record?.at);
  if (!category || !code || !Number.isFinite(when)) return null;
  return { category, code, version, at: new Date(when).toISOString() };
}

/** Adds one record to the pending groups. The list is bounded; past the limit the record is only counted. */
export function addRecord(state, record) {
  const key = `${record.category}:${record.code}:${record.version}`;
  const group = state.pending.find(item => item.key === key);
  if (group) { group.count += 1; group.last = record.at; return state; }
  if (state.pending.length >= GROUP_LIMIT) { state.dropped += 1; return state; }
  state.pending.push({ key, category: record.category, code: record.code, version: record.version, count: 1, first: record.at, last: record.at });
  return state;
}

/** The exact groups a send would carry, in a stable order: the batch in flight first, then what is waiting. */
export function preview(state) {
  const groups = state.inflight ? state.inflight.groups : state.pending;
  return groups.map(({ category, code, version, count, first, last }) => ({ category, code, version, count, first, last }))
    .sort((a, b) => a.category.localeCompare(b.category) || a.code.localeCompare(b.code) || a.version.localeCompare(b.version));
}

/** Seals the waiting groups into one batch. A batch already in flight is returned unchanged, so a retry keeps its id. */
export function takeBatch(state, now) {
  if (state.inflight) return state.inflight;
  if (!state.pending.length && !state.dropped) return null;
  const groups = preview(state);
  const createdAt = new Date(now).toISOString();
  const body = { schema: 1, createdAt, groups, omitted: state.dropped };
  const id = createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 20);
  state.inflight = { id, ...body };
  state.pending = []; state.dropped = 0;
  return state.inflight;
}

/** The bytes written for a batch. The same batch always gives the same bytes, so a read-back can compare them. */
export function batchDocument(batch) {
  return JSON.stringify({ schema: batch.schema, batch: batch.id, createdAt: batch.createdAt, groups: batch.groups, omitted: batch.omitted }, null, 2) + '\n';
}

export function acknowledge(state, batchId, now) {
  if (!state.inflight || state.inflight.id !== batchId) return false;
  state.inflight = null; state.lastConfirmed = { batch: batchId, at: new Date(now).toISOString() };
  state.nextAllowed = now + HOUR_MS; state.retryAt = 0; state.failures = 0;
  return true;
}

/** A failed send waits longer each time, never less than the hourly limit allows. */
export function recordFailure(state, now) {
  state.failures = Math.min(state.failures + 1, 20);
  state.retryAt = now + Math.min(MAX_BACKOFF_MS, 2 ** (state.failures - 1) * 5 * 60 * 1000);
  return state.retryAt;
}

export function nextAttempt(state) { return Math.max(state.nextAllowed || 0, state.retryAt || 0); }

/** True when an automatic send may run now. A manual retry skips only the hourly wait, never a pause. */
export function sendDue(state, now, { manual = false } = {}) {
  if (state.paused || !state.destination) return false;
  if (!state.inflight && !state.pending.length && !state.dropped) return false;
  if (manual) return true;
  return state.automatic === true && now >= nextAttempt(state);
}

/**
 * Compares what GitHub reports now with the account and repository chosen earlier. Any difference pauses sending; the
 * log never follows a rename, never writes to a public repository and never changes a repository's visibility.
 */
export function destinationProblems(saved, account, repository) {
  if (!saved?.destination || !saved?.account) return ['no-destination'];
  if (!account) return ['signed-out'];
  const problems = [];
  if (account.id !== saved.account.id) problems.push('account-changed');
  if (!repository) return [...problems, 'unavailable'];
  if (repository.id !== saved.destination.repoId) problems.push('repository-changed');
  if (repository.ownerId !== saved.destination.ownerId) problems.push('owner-changed');
  if (repository.fullName !== saved.destination.fullName) problems.push('renamed');
  if (repository.private !== true) problems.push('public');
  if (repository.push !== true) problems.push('no-write');
  return problems;
}
