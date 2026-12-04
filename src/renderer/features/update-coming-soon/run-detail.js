// Pure view model for the rich build detail inside "Update coming soon": job and step rows with their own icon, state
// chip, start time, duration and progress; a whole-run bar with one segment per stage; live counts; and the failure and
// warning list. It only reshapes what the main process read from the public build record. Nothing is invented.
import { formatClock24 } from './model.js';

/** Filled Material Symbol per state. Running draws a ring in the view, so it has none. */
export const STATE_SYMBOLS = Object.freeze({ done: 'check_circle', failed: 'error', skipped: 'remove', waiting: 'pending', running: '' });
export const LEVEL_SYMBOLS = Object.freeze({ error: 'error', warning: 'warning', notice: 'info' });
const STATES = new Set(['done', 'running', 'waiting', 'failed', 'skipped']);
const state = value => (STATES.has(value) ? value : 'waiting');

/**
 * A bar's progress. Determinate only where the record gives real progress: finished steps out of listed steps, or a
 * finished state. Running work whose steps are unknown gets an indeterminate wave (value null), never a made-up number.
 */
export function rowProgress(row) {
  const s = state(row?.state);
  if (s === 'done' || s === 'failed' || s === 'skipped') return { value: 1, indeterminate: false };
  if (s === 'waiting') return { value: 0, indeterminate: false };
  const done = row?.progress?.done, total = row?.progress?.total;
  if (Number.isInteger(done) && Number.isInteger(total) && total > 0 && done >= 0 && done <= total) return { value: done / total, indeterminate: false };
  return { value: null, indeterminate: true };
}

export function createRunDetailModel({ t = key => key, duration = () => '' } = {}) {
  const fill = (key, values = {}) => Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), t(key));
  const chip = s => t(`stage-${s}`);
  return function build(coming) {
    if (!coming || !['building', 'failed'].includes(coming.state)) return null;
    const jobs = (Array.isArray(coming.jobs) ? coming.jobs : []).map(job => {
      const s = state(job.state);
      const steps = (Array.isArray(job.steps) ? job.steps : []).map(step => {
        const ss = state(step.state);
        return { number: step.number, name: String(step.name), state: ss, symbol: STATE_SYMBOLS[ss], chip: chip(ss),
          started: formatClock24(step.startedAt), duration: Number.isFinite(step.durationMs) ? duration(step.durationMs) : '',
          progress: rowProgress({ state: ss }), console: ss === 'running' || ss === 'failed' };
      });
      return { id: job.id, name: String(job.name), state: s, symbol: STATE_SYMBOLS[s], chip: chip(s),
        started: formatClock24(job.startedAt), duration: Number.isFinite(job.durationMs) ? duration(job.durationMs) : '',
        runner: [job.runner, ...(Array.isArray(job.labels) ? job.labels : [])].filter(Boolean).join(' · '),
        url: typeof job.htmlUrl === 'string' ? job.htmlUrl : '', progress: rowProgress(job), steps };
    });
    const stages = (Array.isArray(coming.stages) ? coming.stages : []).map(stage => ({ id: String(stage.id), name: String(stage.name), state: state(stage.state) }));
    const segments = stages.map(stage => ({ ...stage, label: `${stage.name}: ${chip(stage.state)}` }));
    const counts = coming.counts && typeof coming.counts === 'object' ? coming.counts : null;
    const countText = counts ? ['done', 'running', 'waiting', 'failed', 'skipped'].filter(key => Number.isInteger(counts[key]) && counts[key] > 0)
      .map(key => fill(`count-${key}`, { count: counts[key] })).join(' · ') : '';
    const problems = (Array.isArray(coming.problems) ? coming.problems : []).map(item => ({
      level: ['error', 'warning', 'notice'].includes(item.level) ? item.level : 'notice', symbol: LEVEL_SYMBOLS[item.level] || 'info',
      message: String(item.message || ''), job: String(item.job || ''), step: Number.isInteger(item.step) ? item.step : 0, line: Number.isInteger(item.line) ? item.line : 0,
      where: item.line ? fill('problemWhere', { job: item.job, step: item.step, line: item.line }) : String(item.job || ''),
      file: String(item.file || ''), time: formatClock24(item.at), excerpt: Array.isArray(item.excerpt) ? item.excerpt.map(String) : [],
      url: typeof item.url === 'string' && item.url.startsWith('https://github.com/') ? item.url : '', first: item.first === true,
    }));
    const running = jobs.find(job => job.state === 'running');
    const consoleTarget = running ? { jobId: running.id, step: running.steps.find(step => step.state === 'running')?.number || 0, job: running.name }
      : (() => { const failed = jobs.find(job => job.state === 'failed'); return failed ? { jobId: failed.id, step: failed.steps.find(step => step.state === 'failed')?.number || 0, job: failed.name } : null; })();
    return { jobs, segments, counts: countText, problems, problemsEmpty: problems.length ? '' : t('problemsNone'), consoleTarget,
      leading: coming.state === 'failed' && problems[0]?.first ? problems[0] : null };
  };
}
