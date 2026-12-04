// Pure helpers that turn a GitHub Actions job record and its plain-text log into what the "Update coming soon" block
// shows: per-job and per-step rows, failure and warning entries linked to the exact log line, and the live console.
// Nothing here talks to the network. Nothing is invented: a time, a line or a link the record does not support is absent.

const TIMESTAMP = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z) ?/;
const COMMAND = /^##\[(error|warning|notice)\](.*)$/;
const HIDDEN_STEPS = /^(Set up job|Complete job|Post .*)$/;
export const MAX_CONSOLE_LINES = 2000;
export const MAX_PROBLEMS = 50;
const EXCERPT_BEFORE = 6, EXCERPT_AFTER = 2;

/** Maps a GitHub status and conclusion to the five states the update surface shows. */
export function runState(status, conclusion) {
  if (status === 'completed') {
    if (conclusion === 'success') return 'done';
    if (conclusion === 'skipped' || conclusion === 'neutral') return 'skipped';
    return 'failed';
  }
  return status === 'in_progress' ? 'running' : 'waiting';
}

const time = value => { const ms = Date.parse(value); return Number.isFinite(ms) ? ms : null; };
const text = (value, max = 300) => String(value ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').slice(0, max);

/** Accepts only a GitHub job page of the expected project, so a link can never point anywhere else. */
export function jobPageUrl(value, project) {
  if (typeof value !== 'string' || typeof project !== 'string') return '';
  try {
    const url = new URL(value);
    const expected = new RegExp(`^/${project.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/actions/runs/\\d+/job/\\d+$`);
    return url.protocol === 'https:' && url.hostname === 'github.com' && !url.username && !url.password && !url.search && !url.hash && expected.test(url.pathname) ? url.href : '';
  } catch { return ''; }
}

/** The GitHub address of one log line: the job page plus the step and line anchor GitHub itself uses. */
export function logLineUrl(jobUrl, step, line) {
  if (!jobUrl || !Number.isInteger(step) || step < 1 || !Number.isInteger(line) || line < 1) return '';
  return `${jobUrl}#step:${step}:${line}`;
}

function duration(start, end) { return start !== null && end !== null && end >= start ? end - start : null; }

/**
 * One job as rows: its own state, times, runner, and every visible step with its own state and duration. A job's own
 * progress is determinate only when its steps are known (steps finished out of steps listed); otherwise it is null and
 * the view draws an indeterminate wave instead of guessing.
 */
export function describeJob(job, { project, now = Date.now() } = {}) {
  const state = runState(job?.status, job?.conclusion);
  const startedAt = time(job?.started_at), completedAt = time(job?.completed_at);
  const steps = (Array.isArray(job?.steps) ? job.steps : []).filter(step => Number.isInteger(step?.number) && !HIDDEN_STEPS.test(String(step.name))).map(step => {
    const stepState = runState(step.status, step.conclusion), begun = time(step.started_at), ended = time(step.completed_at);
    return { number: step.number, name: text(step.name, 200), state: stepState, startedAt: begun === null ? '' : new Date(begun).toISOString(),
      durationMs: duration(begun, ended ?? (stepState === 'running' ? now : null)) };
  });
  const finished = steps.filter(step => ['done', 'failed', 'skipped'].includes(step.state)).length;
  return {
    id: Number(job?.id), name: text(job?.name, 200), state,
    startedAt: startedAt === null ? '' : new Date(startedAt).toISOString(),
    durationMs: duration(startedAt, completedAt ?? (state === 'running' ? now : null)),
    runner: text(job?.runner_name || '', 120), labels: (Array.isArray(job?.labels) ? job.labels : []).map(label => text(label, 80)).slice(0, 8),
    htmlUrl: jobPageUrl(job?.html_url, project),
    steps, progress: steps.length ? { done: finished, total: steps.length } : null,
  };
}

/** Live counts across jobs, so the block can say "3 done, 1 running, 2 waiting" without inventing anything. */
export function countJobs(jobs) {
  const counts = { done: 0, running: 0, waiting: 0, failed: 0, skipped: 0 };
  for (const job of jobs) if (Object.hasOwn(counts, job.state)) counts[job.state] += 1;
  return counts;
}

/** Splits a job log into timestamped lines. Lines without a timestamp keep the previous line's time. */
export function parseLog(raw) {
  const lines = [];
  let last = null;
  for (const rawLine of String(raw || '').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const match = TIMESTAMP.exec(rawLine);
    const at = match ? time(match[1]) : last;
    if (match) last = at;
    lines.push({ at, text: match ? rawLine.slice(match[0].length) : rawLine });
  }
  if (lines.length && lines.at(-1).text === '' && lines.at(-1).at === last) lines.pop();
  return lines;
}

/**
 * Gives every log line the step it belongs to and its line number inside that step, from the step start times in the
 * job record: a line belongs to the latest step that had started by the line's second. GitHub numbers lines per step
 * in the same way, so the link lands on that line. When the record has no step times, steps stay unknown (0).
 */
export function assignSteps(lines, steps) {
  const starts = (Array.isArray(steps) ? steps : []).map(step => ({ number: step.number, at: time(step.started_at) }))
    .filter(step => Number.isInteger(step.number) && step.at !== null).sort((a, b) => a.at - b.at || a.number - b.number);
  const perStep = new Map();
  return lines.map(line => {
    let step = 0;
    if (line.at !== null) {
      const second = Math.floor(line.at / 1000) * 1000;
      for (const candidate of starts) if (candidate.at <= second) step = candidate.number; else break;
      if (!step && starts.length) step = starts[0].number;
    }
    const count = (perStep.get(step) || 0) + 1; perStep.set(step, count);
    return { ...line, step, line: step ? count : 0 };
  });
}

/** Every error, warning and notice the log records, with its step, line, excerpt and exact-line link. */
export function findLogProblems(numbered, { job, jobUrl } = {}) {
  const problems = [];
  numbered.forEach((entry, index) => {
    const match = COMMAND.exec(entry.text);
    if (!match) return;
    const excerpt = numbered.slice(Math.max(0, index - EXCERPT_BEFORE), index + EXCERPT_AFTER + 1).map(item => text(item.text, 400));
    problems.push({ level: match[1], message: text(match[2].trim() || match[1], 500), job: text(job, 200), step: entry.step, line: entry.line,
      at: entry.at === null ? '' : new Date(entry.at).toISOString(), excerpt, url: logLineUrl(jobUrl, entry.step, entry.line), source: 'log' });
  });
  return problems;
}

/** Check-run annotations (the run's recorded failures and warnings). They link to the job page; they carry no log line. */
export function annotationProblems(annotations, { job, jobUrl, completedAt = '' } = {}) {
  const levels = { failure: 'error', warning: 'warning', notice: 'notice' };
  return (Array.isArray(annotations) ? annotations : []).filter(item => levels[item?.annotation_level]).map(item => ({
    level: levels[item.annotation_level], message: text(item.message || item.title, 500), job: text(job, 200), step: 0, line: 0,
    at: completedAt, excerpt: item.raw_details ? text(item.raw_details, 2000).split(/\r?\n/).slice(0, 12) : [], url: jobUrl || '', source: 'annotation',
    file: item.path && item.path !== '.github' ? text(`${item.path}${Number.isInteger(item.start_line) ? `:${item.start_line}` : ''}`, 300) : '',
  }));
}

/**
 * One list, newest first. A log entry and an annotation that say the same thing are one entry (the log one keeps its
 * line link). In a failed run the first error leads the list, because that is where the failure began.
 */
export function mergeProblems(groups, { failed = false } = {}) {
  const all = groups.flat();
  const logged = new Set(all.filter(item => item.source === 'log').map(item => `${item.job}\u0000${item.message}`));
  const unique = all.filter(item => item.source === 'log' || !logged.has(`${item.job}\u0000${item.message}`));
  const at = item => time(item.at) ?? 0;
  const order = (a, b) => at(b) - at(a) || b.line - a.line;
  const sorted = unique.sort(order);
  if (failed) {
    const errors = sorted.filter(item => item.level === 'error');
    const first = errors.reduce((best, item) => (best === null || at(item) < at(best) || (at(item) === at(best) && item.line < best.line) ? item : best), null);
    if (first) return [{ ...first, first: true }, ...sorted.filter(item => item !== first)].slice(0, MAX_PROBLEMS);
  }
  return sorted.slice(0, MAX_PROBLEMS);
}

/**
 * The console frame: the last lines of the log (bounded), each with its step and line, and the index of the first error
 * so "jump to the first failure" lands on it. `truncated` says lines were left out instead of pretending they never existed.
 */
export function consoleFrame(numbered, { step = 0, bytesTruncated = false } = {}) {
  const scoped = step ? numbered.filter(entry => entry.step === step) : numbered;
  const dropped = Math.max(0, scoped.length - MAX_CONSOLE_LINES);
  const lines = scoped.slice(dropped).map(entry => ({ at: entry.at === null ? '' : new Date(entry.at).toISOString(), text: text(entry.text, 4000), step: entry.step, line: entry.line }));
  const firstProblem = lines.findIndex(entry => /^##\[error\]/.test(entry.text));
  return { lines, totalLines: scoped.length, droppedLines: dropped, truncated: dropped > 0 || bytesTruncated, firstProblem };
}
