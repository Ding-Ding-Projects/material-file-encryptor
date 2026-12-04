// Reads the progress of a newer build that is being made but is not published yet. Everything shown comes from the
// owning repository's public build record (GitHub Actions runs and jobs); nothing is estimated beyond the one labelled
// time estimate, and nothing is sent except anonymous reads. It never installs, downloads or restarts anything.
import { UPDATE_PROJECT } from './update-service.js';
import { describeJob, countJobs, parseLog, assignSteps, findLogProblems, annotationProblems, mergeProblems, consoleFrame } from './update-run-log.js';

export const BUILD_WORKFLOW_NAME = 'Windows release delivery';
const IN_FLIGHT = new Set(['queued', 'in_progress', 'waiting', 'pending', 'requested']);
const MAX_BYTES = 1024 * 1024;
const MAX_LOG_BYTES = 4 * 1024 * 1024;
const MAX_FAILED_JOBS = 3;
// Job logs are served from GitHub's own storage after a redirect. Only these hosts are followed, over HTTPS, with no credentials.
const LOG_HOSTS = /(^|\.)(actions\.githubusercontent\.com|blob\.core\.windows\.net)$/;
const HEX40 = /^[a-f0-9]{40}$/;
const HIDDEN_STEPS = /^(Set up job|Complete job|Post .*)$/;

const subject = message => String(message || '').split(/\r?\n/, 1)[0].trim().slice(0, 200);

/** Maps a GitHub status and conclusion to the five stage states the update surface shows. */
export function stageState(status, conclusion) {
  if (status === 'completed') {
    if (conclusion === 'success') return 'done';
    if (conclusion === 'skipped' || conclusion === 'neutral') return 'skipped';
    return 'failed';
  }
  return status === 'in_progress' ? 'running' : 'waiting';
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

/** Turns a run's jobs into stage rows, one per real step, or one per job while its steps are not known yet. */
export function stagesFromJobs(jobs) {
  const rows = [];
  for (const job of Array.isArray(jobs) ? jobs : []) {
    const steps = (Array.isArray(job.steps) ? job.steps : []).filter(step => !HIDDEN_STEPS.test(String(step.name)));
    if (!steps.length) { rows.push({ id: `job-${job.id}`, job: String(job.name), name: String(job.name), state: stageState(job.status, job.conclusion) }); continue; }
    for (const step of steps) rows.push({ id: `job-${job.id}-step-${step.number}`, job: String(job.name), name: String(step.name), state: stageState(step.status, step.conclusion) });
  }
  return rows;
}

export function createUpdateProgress({
  fetch: fetchImpl = globalThis.fetch, clock = () => Date.now(), project = UPDATE_PROJECT,
  workflowName = BUILD_WORKFLOW_NAME, branch = 'main', pollMs = 180_000, stallMs = 30 * 60_000, requestTimeoutMs = 15_000,
  setTimer = setTimeout, clearTimer = clearTimeout, consolePollMs = 20_000,
} = {}) {
  const api = `https://api.github.com/repos/${project}`;
  let cache = null, cachedAt = 0, tracked = null, pendingRead = null;
  const progressMemory = new Map(); // run id -> { signature, since }
  const contentsMemory = new Map(); // run id -> commit subjects, so one build costs one compare request

  async function get(path, signal) {
    const response = await fetchImpl(`${api}${path}`, { signal, redirect: 'manual', credentials: 'omit', headers: { Accept: 'application/vnd.github+json' } });
    if (response.status === 403 || response.status === 429) { const error = new Error('RATE_LIMITED'); error.code = 'RATE_LIMITED'; throw error; }
    if (!response.ok) { const error = new Error('HTTP_FAILED'); error.code = 'HTTP_FAILED'; throw error; }
    let bytes = 0; const chunks = [];
    for await (const chunk of response.body) { bytes += chunk.length; if (bytes > MAX_BYTES) throw new Error('TOO_LARGE'); chunks.push(Buffer.from(chunk)); }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }

  async function collect({ currentSourceCommit }, signal) {
    const runsBody = await get(`/actions/runs?branch=${encodeURIComponent(branch)}&per_page=20`, signal);
    const runs = (Array.isArray(runsBody.workflow_runs) ? runsBody.workflow_runs : []).filter(run => run.name === workflowName)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    const live = runs.filter(run => IN_FLIGHT.has(run.status));
    const now = clock();
    if (!live.length) {
      const wasTracked = tracked && runs.find(run => run.id === tracked);
      const newest = runs[0];
      let result = { state: 'none' };
      if (wasTracked && wasTracked.status === 'completed' && wasTracked.conclusion === 'success') result = { state: 'published', runId: wasTracked.id, runNumber: wasTracked.run_number, htmlUrl: wasTracked.html_url };
      else if (newest?.status === 'completed' && ['failure', 'timed_out', 'startup_failure'].includes(newest.conclusion) && newest.head_sha !== currentSourceCommit)
      {
        result = { state: 'failed', runId: newest.id, runNumber: newest.run_number, htmlUrl: newest.html_url, headSha: newest.head_sha, conclusion: newest.conclusion };
        try { const detail = await richDetail(newest.id, signal, { failed: true }); Object.assign(result, { jobs: detail.jobs, counts: detail.counts, problems: detail.problems, stages: stagesFromJobs(detail.rawJobs) }); } catch { /* the failed state still stands without detail */ }
      }
      tracked = null;
      return result;
    }
    const run = live[0];
    const replacedPrevious = Boolean(tracked && tracked !== run.id);
    tracked = run.id;
    const detail = await richDetail(run.id, signal);
    const stages = stagesFromJobs(detail.rawJobs);
    const signature = stages.map(stage => `${stage.id}:${stage.state}`).join('|');
    const memory = progressMemory.get(run.id);
    if (!memory || memory.signature !== signature) progressMemory.set(run.id, { signature, since: now });
    if (progressMemory.size > 20) progressMemory.delete(progressMemory.keys().next().value);
    const sinceChange = now - progressMemory.get(run.id).since;
    const startedAt = run.run_started_at || run.created_at;
    const elapsedMs = Math.max(0, now - Date.parse(startedAt));
    const durations = runs.filter(item => item.status === 'completed' && item.conclusion === 'success' && item.run_started_at && item.updated_at)
      .slice(0, 5).map(item => Date.parse(item.updated_at) - Date.parse(item.run_started_at)).filter(value => Number.isFinite(value) && value > 0);
    let estimate = null;
    if (durations.length) { const typical = median(durations); estimate = elapsedMs >= typical ? { overrun: true, basedOn: durations.length } : { remainingMs: typical - elapsedMs, basedOn: durations.length }; }
    const contents = [...(contentsMemory.get(run.id) || [])];
    if (!contents.length && HEX40.test(String(currentSourceCommit || '')) && HEX40.test(String(run.head_sha || '')) && currentSourceCommit !== run.head_sha) {
      try {
        const compare = await get(`/compare/${currentSourceCommit}...${run.head_sha}?per_page=20`, signal);
        for (const item of Array.isArray(compare.commits) ? compare.commits : []) { const line = subject(item.commit?.message); if (line) contents.push(line); }
      } catch { /* the head commit below still tells the truth about what is being built */ }
    }
    if (!contents.length) { const line = subject(run.head_commit?.message); if (line) contents.push(line); }
    if (contents.length) { contentsMemory.set(run.id, contents); if (contentsMemory.size > 20) contentsMemory.delete(contentsMemory.keys().next().value); }
    return { state: 'building', runId: run.id, runNumber: run.run_number, htmlUrl: run.html_url, headSha: run.head_sha, startedAt, elapsedMs,
      stages, jobs: detail.jobs, counts: detail.counts, problems: detail.problems, stalled: sinceChange >= stallMs, stalledForMs: sinceChange >= stallMs ? sinceChange : 0, estimate, contents, replacedPrevious };
  }

  const problemMemory = new Map(); // finished job id -> its problems (a finished job never changes)

  /** Reads one job log as text, following GitHub's redirect only to its own log storage. Bounded; never sends a credential. */
  async function readLog(jobId, signal) {
    const first = await fetchImpl(`${api}/actions/jobs/${jobId}/logs`, { signal, redirect: 'manual', credentials: 'omit', headers: { Accept: 'application/vnd.github+json' } });
    let response = first;
    if ([301, 302, 303, 307, 308].includes(first.status)) {
      const location = first.headers?.get?.('location');
      let target;
      try { target = new URL(location); } catch { const error = new Error('LOG_REDIRECT_REFUSED'); error.code = 'LOG_REDIRECT_REFUSED'; throw error; }
      if (target.protocol !== 'https:' || target.username || target.password || !LOG_HOSTS.test(target.hostname)) { const error = new Error('LOG_REDIRECT_REFUSED'); error.code = 'LOG_REDIRECT_REFUSED'; throw error; }
      response = await fetchImpl(target.href, { signal, redirect: 'error', credentials: 'omit' });
    }
    if (response.status === 401 || response.status === 403) { const error = new Error('LOG_SIGN_IN_REQUIRED'); error.code = 'LOG_SIGN_IN_REQUIRED'; throw error; }
    if (response.status === 404) { const error = new Error('LOG_NOT_PUBLISHED'); error.code = 'LOG_NOT_PUBLISHED'; throw error; }
    if (!response.ok) { const error = new Error('HTTP_FAILED'); error.code = 'HTTP_FAILED'; throw error; }
    let bytes = 0, truncated = false; const chunks = [];
    for await (const chunk of response.body) {
      const buffer = Buffer.from(chunk);
      if (bytes + buffer.length > MAX_LOG_BYTES) { chunks.push(buffer.subarray(0, MAX_LOG_BYTES - bytes)); truncated = true; break; }
      bytes += buffer.length; chunks.push(buffer);
    }
    return { text: Buffer.concat(chunks).toString('utf8'), truncated };
  }

  /** Failures and warnings for finished failed jobs: annotations plus the exact log lines. Best effort, bounded, cached. */
  async function problemsFor(rawJobs, jobs, { failed }, signal) {
    const groups = [];
    const finishedBad = rawJobs.filter(job => job.status === 'completed' && !['success', 'skipped', 'neutral'].includes(job.conclusion)).slice(0, MAX_FAILED_JOBS);
    for (const raw of finishedBad) {
      if (!problemMemory.has(raw.id)) {
        const described = jobs.find(job => job.id === raw.id);
        const items = [];
        try { items.push(...annotationProblems(await get(`/check-runs/${raw.id}/annotations?per_page=50`, signal), { job: described.name, jobUrl: described.htmlUrl, completedAt: raw.completed_at || '' })); } catch { /* annotations are optional evidence */ }
        try { const log = await readLog(raw.id, signal); items.push(...findLogProblems(assignSteps(parseLog(log.text), raw.steps), { job: described.name, jobUrl: described.htmlUrl })); } catch { /* the annotation entries still stand */ }
        problemMemory.set(raw.id, items);
        if (problemMemory.size > 40) problemMemory.delete(problemMemory.keys().next().value);
      }
      groups.push(problemMemory.get(raw.id));
    }
    return mergeProblems(groups, { failed });
  }

  async function richDetail(runId, signal, { failed = false } = {}) {
    const body = await get(`/actions/runs/${runId}/jobs?per_page=100`, signal);
    const rawJobs = Array.isArray(body.jobs) ? body.jobs : [];
    const jobs = rawJobs.map(job => describeJob(job, { project, now: clock() }));
    let problems = [];
    try { problems = await problemsFor(rawJobs, jobs, { failed }, signal); } catch { problems = []; }
    return { rawJobs, jobs, counts: countJobs(jobs), problems };
  }

  const consoleMemory = new Map(); // job id -> { at, frame }

  /**
   * The live console for one job: the log GitHub has published so far, bounded, with the running step picked out. GitHub
   * publishes a job's log for anonymous readers once the job ends; until then the console says it is delayed.
   */
  async function readConsole({ jobId, step = 0 } = {}) {
    if (!Number.isSafeInteger(jobId) || jobId <= 0) return { state: 'unavailable', reason: 'INVALID_JOB', lines: [] };
    const now = clock(), cached = consoleMemory.get(jobId);
    if (cached && now - cached.at < consolePollMs) return structuredClone(cached.frame);
    const controller = new AbortController();
    const timer = setTimer(() => controller.abort(), requestTimeoutMs); timer?.unref?.();
    let frame;
    try {
      const log = await readLog(jobId, controller.signal);
      let steps = [];
      try { const job = await get(`/actions/jobs/${jobId}`, controller.signal); steps = job.steps || []; } catch { steps = []; }
      frame = { state: log.truncated ? 'truncated' : 'live', jobId, fetchedAt: new Date(now).toISOString(), ...consoleFrame(assignSteps(parseLog(log.text), steps), { step, bytesTruncated: log.truncated }) };
    } catch (error) {
      const reason = error?.code || 'OFFLINE';
      frame = { state: reason === 'LOG_NOT_PUBLISHED' ? 'delayed' : 'unavailable', reason, jobId, fetchedAt: new Date(now).toISOString(), lines: [], totalLines: 0, droppedLines: 0, truncated: false, firstProblem: -1 };
    } finally { clearTimer(timer); }
    consoleMemory.set(jobId, { at: clock(), frame });
    if (consoleMemory.size > 10) consoleMemory.delete(consoleMemory.keys().next().value);
    return structuredClone(frame);
  }

  async function read({ currentSourceCommit } = {}) {
    const now = clock();
    if (cache && now - cachedAt < pollMs) return structuredClone(cache);
    if (pendingRead) return structuredClone(await pendingRead);
    const controller = new AbortController();
    const timer = setTimer(() => controller.abort(), requestTimeoutMs); timer?.unref?.();
    pendingRead = (async () => {
      try { return await collect({ currentSourceCommit }, controller.signal); }
      catch (error) {
        const reason = error?.code === 'RATE_LIMITED' ? 'RATE_LIMITED' : error?.code === 'HTTP_FAILED' ? 'HTTP_FAILED' : 'OFFLINE';
        return { state: reason === 'OFFLINE' ? 'offline' : 'unknown', reason };
      } finally { clearTimer(timer); }
    })();
    try { cache = await pendingRead; cachedAt = clock(); return structuredClone(cache); } finally { pendingRead = null; }
  }

  return { read, readConsole, reset() { cache = null; cachedAt = 0; consoleMemory.clear(); } };
}

/** Checks a renderer request for the live console: a positive job id and an optional step number, nothing else. */
export function validateConsoleRequest(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Invalid console request.');
  const keys = Object.keys(payload);
  if (keys.some(key => !['jobId', 'step'].includes(key))) throw new Error('Invalid console request.');
  if (!Number.isSafeInteger(payload.jobId) || payload.jobId <= 0) throw new Error('Invalid console request.');
  const step = payload.step ?? 0;
  if (!Number.isInteger(step) || step < 0 || step > 1000) throw new Error('Invalid console request.');
  return { jobId: payload.jobId, step };
}
