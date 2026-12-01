// Reads the progress of a newer build that is being made but is not published yet. Everything shown comes from the
// owning repository's public build record (GitHub Actions runs and jobs); nothing is estimated beyond the one labelled
// time estimate, and nothing is sent except anonymous reads. It never installs, downloads or restarts anything.
import { UPDATE_PROJECT } from './update-service.js';

export const BUILD_WORKFLOW_NAME = 'Windows release delivery';
const IN_FLIGHT = new Set(['queued', 'in_progress', 'waiting', 'pending', 'requested']);
const MAX_BYTES = 1024 * 1024;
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
  setTimer = setTimeout, clearTimer = clearTimeout,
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
        result = { state: 'failed', runId: newest.id, runNumber: newest.run_number, htmlUrl: newest.html_url, headSha: newest.head_sha, conclusion: newest.conclusion };
      tracked = null;
      return result;
    }
    const run = live[0];
    const replacedPrevious = Boolean(tracked && tracked !== run.id);
    tracked = run.id;
    const jobsBody = await get(`/actions/runs/${run.id}/jobs?per_page=100`, signal);
    const stages = stagesFromJobs(jobsBody.jobs);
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
      stages, stalled: sinceChange >= stallMs, stalledForMs: sinceChange >= stallMs ? sinceChange : 0, estimate, contents, replacedPrevious };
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

  return { read, reset() { cache = null; cachedAt = 0; } };
}
