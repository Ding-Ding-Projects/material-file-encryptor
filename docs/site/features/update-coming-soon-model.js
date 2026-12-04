// Pure reader and view model for "Update coming soon" on the website. Everything comes from the repository's public
// build record (GitHub Actions runs and jobs) read anonymously; nothing is estimated except one labelled time estimate,
// and a step, a time or a log line the record does not contain is simply absent. It never installs anything.

export const PROJECT = 'Ding-Ding-Projects/material-file-encryptor';
export const WORKFLOW_NAME = 'Windows release delivery';
const IN_FLIGHT = new Set(['queued', 'in_progress', 'waiting', 'pending', 'requested']);
const HIDDEN_STEPS = /^(Set up job|Complete job|Post .*)$/;
const HEX40 = /^[a-f0-9]{40}$/;
const SAFE_WEB = /^https:\/\/github\.com\/Ding-Ding-Projects\/material-file-encryptor\/(actions\/runs|runs|commit|releases)\//;

export function stateOf(status, conclusion) {
  if (status === 'completed') return conclusion === 'success' ? 'done' : conclusion === 'skipped' || conclusion === 'neutral' ? 'skipped' : conclusion === 'cancelled' ? 'cancelled' : 'failed';
  return status === 'in_progress' ? 'running' : 'waiting';
}
const safeUrl = value => typeof value === 'string' && SAFE_WEB.test(value) ? value : null;
const instant = value => typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null;

/** Turns the jobs listing into jobs with their real steps. A link points at the step's first log line. */
export function jobsFromListing(listing) {
  return (Array.isArray(listing?.jobs) ? listing.jobs : []).map(job => {
    const htmlUrl = safeUrl(job.html_url);
    const steps = (Array.isArray(job.steps) ? job.steps : []).filter(step => !HIDDEN_STEPS.test(String(step.name))).map(step => ({
      number: Number(step.number), name: String(step.name).slice(0, 200), state: stateOf(step.status, step.conclusion),
      startedAt: instant(step.started_at), completedAt: instant(step.completed_at),
      logUrl: htmlUrl && Number.isInteger(Number(step.number)) ? `${htmlUrl}#step:${Number(step.number)}:1` : null,
    }));
    return {id: Number(job.id), name: String(job.name).slice(0, 200), state: stateOf(job.status, job.conclusion), startedAt: instant(job.started_at), completedAt: instant(job.completed_at), htmlUrl, steps};
  });
}

/** One segment per step (or per job while its steps are unknown) for the whole-run bar. */
export function runSegments(jobs) {
  const segments = [];
  for (const job of jobs) {
    if (!job.steps.length) segments.push({id: `job-${job.id}`, label: job.name, state: job.state});
    else for (const step of job.steps) segments.push({id: `job-${job.id}-step-${step.number}`, label: `${job.name}: ${step.name}`, state: step.state});
  }
  return segments;
}

/** Completed share of one job or of the whole run, from real step states only. */
export function shareDone(items) {
  if (!items.length) return null;
  const finished = items.filter(item => ['done', 'skipped', 'failed', 'cancelled'].includes(item.state)).length;
  return Math.round((finished / items.length) * 1000) / 10;
}

/** The line in a downloaded job log that first reports an error, 1-based, or null. */
export function firstErrorLine(logText) {
  const lines = String(logText || '').split(/\r?\n/);
  const index = lines.findIndex(line => /##\[error\]/.test(line));
  return index < 0 ? null : index + 1;
}

function median(values) { const sorted = [...values].sort((a, b) => a - b), middle = Math.floor(sorted.length / 2); return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2); }

/**
 * Reads the newest build. `getJson(path)` performs one anonymous GET against the repository API and throws an error
 * with code RATE_LIMITED or HTTP_FAILED; any other failure counts as offline.
 */
export async function readBuild({getJson, currentSourceCommit = '', clock = () => Date.now(), workflowName = WORKFLOW_NAME, branch = 'main', previousRunId = null}) {
  try {
    const body = await getJson(`/actions/runs?branch=${encodeURIComponent(branch)}&per_page=20`);
    const runs = (Array.isArray(body?.workflow_runs) ? body.workflow_runs : []).filter(run => run.name === workflowName).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    const live = runs.find(run => IN_FLIGHT.has(run.status));
    if (!live) {
      const tracked = previousRunId && runs.find(run => run.id === previousRunId);
      if (tracked?.status === 'completed' && tracked.conclusion === 'success') return {state: 'published', runId: tracked.id, runNumber: tracked.run_number, htmlUrl: safeUrl(tracked.html_url)};
      const newest = runs[0];
      if (newest?.status === 'completed' && ['failure', 'timed_out', 'startup_failure'].includes(newest.conclusion) && newest.head_sha !== currentSourceCommit) {
        const jobs = jobsFromListing(await getJson(`/actions/runs/${newest.id}/jobs?per_page=100`));
        return {state: 'failed', runId: newest.id, runNumber: newest.run_number, htmlUrl: safeUrl(newest.html_url), conclusion: newest.conclusion, jobs};
      }
      return {state: 'none'};
    }
    const jobs = jobsFromListing(await getJson(`/actions/runs/${live.id}/jobs?per_page=100`));
    const startedAt = instant(live.run_started_at) || instant(live.created_at);
    const now = clock();
    const elapsedMs = startedAt ? Math.max(0, now - Date.parse(startedAt)) : null;
    const durations = runs.filter(run => run.status === 'completed' && run.conclusion === 'success' && run.run_started_at && run.updated_at).slice(0, 5)
      .map(run => Date.parse(run.updated_at) - Date.parse(run.run_started_at)).filter(value => Number.isFinite(value) && value > 0);
    let estimate = null;
    if (durations.length && elapsedMs !== null) { const typical = median(durations); estimate = elapsedMs >= typical ? {overrun: true, basedOn: durations.length} : {remainingMs: typical - elapsedMs, basedOn: durations.length}; }
    const subject = String(live.head_commit?.message || '').split(/\r?\n/, 1)[0].trim().slice(0, 200);
    return {state: 'building', runId: live.id, runNumber: live.run_number, htmlUrl: safeUrl(live.html_url), headSha: HEX40.test(String(live.head_sha)) ? live.head_sha : null,
      startedAt, elapsedMs, estimate, contents: subject ? [subject] : [], jobs, replacedPrevious: Boolean(previousRunId && previousRunId !== live.id)};
  } catch (error) {
    const reason = error?.code === 'RATE_LIMITED' ? 'RATE_LIMITED' : error?.code === 'HTTP_FAILED' ? 'HTTP_FAILED' : 'OFFLINE';
    return {state: reason === 'OFFLINE' ? 'offline' : 'unknown', reason};
  }
}

/** Status lines for the live console: one per real change seen between two reads, with the time it was seen. */
export function consoleLines(previous, next, seenAt) {
  if (!next?.jobs) return [];
  const before = new Map();
  for (const job of previous?.jobs || []) { before.set(`job-${job.id}`, job.state); for (const step of job.steps) before.set(`job-${job.id}-step-${step.number}`, step.state); }
  const lines = [];
  for (const job of next.jobs) {
    if (before.get(`job-${job.id}`) !== job.state) lines.push({at: seenAt, text: `${job.name}: ${job.state}`, state: job.state, url: job.htmlUrl});
    for (const step of job.steps) if (before.get(`job-${job.id}-step-${step.number}`) !== step.state) lines.push({at: seenAt, text: `${job.name} › ${step.name}: ${step.state}`, state: step.state, url: step.logUrl});
  }
  return lines;
}

/** Creates a browser reader with the anonymous fetch, a timeout and a 1 MiB response bound. */
export function createApiGetter({fetchImpl = globalThis.fetch, project = PROJECT, timeoutMs = 15000} = {}) {
  return async path => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(`https://api.github.com/repos/${project}${path}`, {signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer', headers: {Accept: 'application/vnd.github+json'}});
      if (response.status === 403 || response.status === 429) throw Object.assign(new Error('RATE_LIMITED'), {code: 'RATE_LIMITED'});
      if (!response.ok) throw Object.assign(new Error('HTTP_FAILED'), {code: 'HTTP_FAILED'});
      const text = await response.text();
      if (text.length > 1024 * 1024) throw Object.assign(new Error('HTTP_FAILED'), {code: 'HTTP_FAILED'});
      return JSON.parse(text);
    } finally { clearTimeout(timer); }
  };
}
