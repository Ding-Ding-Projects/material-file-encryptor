// Pure rules for "Update coming soon" that the desktop reader and the browser extension share: which runs are still in
// flight, how a run's jobs become stage rows, how the one labelled time estimate is worked out, and how a commit message
// becomes a contents line. Nothing here reads the network or the clock; callers pass the public build record in.

export const BUILD_WORKFLOW_NAME = 'Windows release delivery';
export const IN_FLIGHT = new Set(['queued', 'in_progress', 'waiting', 'pending', 'requested']);
export const HEX40 = /^[a-f0-9]{40}$/;
const HIDDEN_STEPS = /^(Set up job|Complete job|Post .*)$/;

/** First line of a commit message, bounded, as one contents line. */
export const commitSubject = message => String(message || '').split(/\r?\n/, 1)[0].trim().slice(0, 200);

/** Maps a GitHub status and conclusion to the five stage states the update surface shows. */
export function stageState(status, conclusion) {
  if (status === 'completed') {
    if (conclusion === 'success') return 'done';
    if (conclusion === 'skipped' || conclusion === 'neutral') return 'skipped';
    return 'failed';
  }
  return status === 'in_progress' ? 'running' : 'waiting';
}

export function median(values) {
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

/** The runs of the release workflow, newest first, and those still being made. */
export function workflowRuns(runsBody, workflowName = BUILD_WORKFLOW_NAME) {
  const runs = (Array.isArray(runsBody?.workflow_runs) ? runsBody.workflow_runs : []).filter(run => run.name === workflowName)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return { runs, live: runs.filter(run => IN_FLIGHT.has(run.status)) };
}

/**
 * The time estimate: the median duration of up to five earlier successful runs. Overrun when this run is already past
 * that median; null when there is no earlier run to compare. It is never presented as a promise.
 */
export function buildEstimate(runs, elapsedMs) {
  const durations = runs.filter(item => item.status === 'completed' && item.conclusion === 'success' && item.run_started_at && item.updated_at)
    .slice(0, 5).map(item => Date.parse(item.updated_at) - Date.parse(item.run_started_at)).filter(value => Number.isFinite(value) && value > 0);
  if (!durations.length) return null;
  const typical = median(durations);
  return elapsedMs >= typical ? { overrun: true, basedOn: durations.length } : { remainingMs: typical - elapsedMs, basedOn: durations.length };
}
