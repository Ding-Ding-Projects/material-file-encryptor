import test from 'node:test';
import assert from 'node:assert/strict';
import { createUpdateProgress, validateConsoleRequest } from '../src/main/update-progress.js';
import { runState, jobPageUrl, logLineUrl, describeJob, countJobs, parseLog, assignSteps, findLogProblems, annotationProblems, mergeProblems, consoleFrame, MAX_CONSOLE_LINES } from '../src/main/update-run-log.js';
import { createRunDetailModel, rowProgress } from '../src/renderer/features/update-coming-soon/run-detail.js';
import { parseAnsi, classifyLine, createLineMatcher, createFollowState, newLineCount, nearestNamed } from '../src/renderer/features/update-coming-soon/console-model.js';
import { renderRunDetail, createConsoleController } from '../src/renderer/features/update-coming-soon/run-detail-view.js';
import { COMING_COPY } from '../src/renderer/features/update-coming-soon/copy.js';

const PROJECT = 'Ding-Ding-Projects/material-file-encryptor';
const JOB_URL = `https://github.com/${PROJECT}/actions/runs/9/job/22`;
const LOG = [
  '2026-12-01T10:00:00.1000000Z ##[group]Runner Image',
  '2026-12-01T10:00:00.2000000Z Image: windows-2022',
  '2026-12-01T10:00:00.3000000Z ##[endgroup]',
  '2026-12-01T10:01:00.0000000Z ##[group]Run npm test',
  '2026-12-01T10:01:01.0000000Z \u001b[32mok 1\u001b[0m first',
  '2026-12-01T10:01:02.0000000Z ##[warning]Deprecated option',
  '2026-12-01T10:01:03.0000000Z not ok 2 second',
  '2026-12-01T10:01:04.0000000Z ##[error]Process completed with exit code 1.',
].join('\n');
const STEPS = [
  { number: 1, name: 'Set up job', status: 'completed', conclusion: 'success', started_at: '2026-12-01T10:00:00Z', completed_at: '2026-12-01T10:00:59Z' },
  { number: 2, name: 'Test', status: 'completed', conclusion: 'failure', started_at: '2026-12-01T10:01:00Z', completed_at: '2026-12-01T10:01:05Z' },
];

test('run states and job links accept only the project job page', () => {
  assert.equal(runState('completed', 'success'), 'done'); assert.equal(runState('completed', 'cancelled'), 'failed'); assert.equal(runState('queued'), 'waiting');
  assert.equal(jobPageUrl(JOB_URL, PROJECT), JOB_URL);
  for (const bad of ['http://github.com/x', `https://evil.example/${PROJECT}/actions/runs/9/job/22`, `${JOB_URL}?a=1`, `https://github.com/other/repo/actions/runs/9/job/22`, 42]) assert.equal(jobPageUrl(bad, PROJECT), '');
  assert.equal(logLineUrl(JOB_URL, 2, 4), `${JOB_URL}#step:2:4`);
  assert.equal(logLineUrl(JOB_URL, 0, 4), ''); assert.equal(logLineUrl('', 2, 4), '');
});

test('a job becomes rows with its own state, duration, runner and determinate step progress; unknown steps stay indeterminate', () => {
  const job = describeJob({ id: 22, name: 'windows', status: 'in_progress', started_at: '2026-12-01T10:00:00Z', runner_name: 'GitHub Actions 3', labels: ['windows-latest'], html_url: JOB_URL,
    steps: [...STEPS.slice(0, 1), { number: 2, name: 'Build', status: 'in_progress', started_at: '2026-12-01T10:01:00Z' }, { number: 3, name: 'Pack', status: 'queued' }, { number: 4, name: 'Post Checkout', status: 'queued' }] },
  { project: PROJECT, now: Date.parse('2026-12-01T10:02:00Z') });
  assert.equal(job.state, 'running'); assert.equal(job.durationMs, 120000); assert.equal(job.runner, 'GitHub Actions 3'); assert.equal(job.htmlUrl, JOB_URL);
  assert.deepEqual(job.steps.map(step => [step.name, step.state]), [['Build', 'running'], ['Pack', 'waiting']]);
  assert.deepEqual(job.progress, { done: 0, total: 2 });
  assert.equal(job.steps[0].durationMs, 60000);
  const unknown = describeJob({ id: 1, name: 'queued', status: 'queued' }, { project: PROJECT });
  assert.equal(unknown.progress, null); assert.equal(unknown.durationMs, null); assert.equal(unknown.htmlUrl, '');
  assert.deepEqual(countJobs([job, unknown, { state: 'failed' }]), { done: 0, running: 1, waiting: 1, failed: 1, skipped: 0 });
});

test('log lines get their step and in-step line number, so a failure links to the exact log line', () => {
  const numbered = assignSteps(parseLog(LOG), STEPS);
  assert.deepEqual(numbered.map(line => [line.step, line.line]), [[1, 1], [1, 2], [1, 3], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5]]);
  const problems = findLogProblems(numbered, { job: 'windows', jobUrl: JOB_URL });
  assert.equal(problems.length, 2);
  const error = problems.find(item => item.level === 'error');
  assert.equal(error.url, `${JOB_URL}#step:2:5`); assert.equal(error.message, 'Process completed with exit code 1.');
  assert.ok(error.excerpt.some(line => line.includes('not ok 2')));
  // Without step times the line is not guessed.
  assert.equal(findLogProblems(assignSteps(parseLog(LOG), []), { job: 'w', jobUrl: JOB_URL })[0].url, '');
});

test('annotations and log entries merge newest first, one entry per message, and a failed run leads with its first error', () => {
  const numbered = assignSteps(parseLog(LOG), STEPS);
  const logged = findLogProblems(numbered, { job: 'windows', jobUrl: JOB_URL });
  const annotated = annotationProblems([{ annotation_level: 'failure', message: 'Process completed with exit code 1.', path: '.github' }, { annotation_level: 'warning', message: 'Node 16 is deprecated', path: 'ci.yml', start_line: 3 }, { annotation_level: 'other', message: 'x' }],
    { job: 'windows', jobUrl: JOB_URL, completedAt: '2026-12-01T10:01:05Z' });
  assert.equal(annotated.length, 2); assert.equal(annotated[1].file, 'ci.yml:3'); assert.equal(annotated[0].file, '');
  const merged = mergeProblems([annotated, logged]);
  assert.equal(merged.length, 3, 'the duplicate annotation is folded into the log entry');
  assert.equal(merged[0].message, 'Node 16 is deprecated', 'newest first');
  const failed = mergeProblems([annotated, logged], { failed: true });
  assert.equal(failed[0].first, true); assert.equal(failed[0].level, 'error'); assert.equal(failed[0].url, `${JOB_URL}#step:2:5`);
});

test('the console frame is bounded, says when it is truncated, and knows where the first failure is', () => {
  const numbered = assignSteps(parseLog(LOG), STEPS);
  const frame = consoleFrame(numbered, { step: 2 });
  assert.equal(frame.lines.length, 5); assert.equal(frame.firstProblem, 4); assert.equal(frame.truncated, false);
  const long = Array.from({ length: MAX_CONSOLE_LINES + 5 }, (_, i) => ({ at: null, text: `line ${i}`, step: 1, line: i + 1 }));
  const bounded = consoleFrame(long);
  assert.equal(bounded.lines.length, MAX_CONSOLE_LINES); assert.equal(bounded.droppedLines, 5); assert.equal(bounded.truncated, true); assert.equal(bounded.firstProblem, -1);
  assert.equal(consoleFrame(numbered, { bytesTruncated: true }).truncated, true);
});

const stream = text => (async function* () { yield Buffer.from(text); })();
const reply = (value, status = 200, headers = {}) => ({ ok: status >= 200 && status < 300, status, headers: { get: name => headers[name.toLowerCase()] ?? null }, body: stream(typeof value === 'string' ? value : JSON.stringify(value)) });
function github({ jobs, logStatus = 302, location = 'https://pipelines.actions.githubusercontent.com/log/22', annotations = [] }) {
  const urls = [];
  const fetch = async (url, options) => {
    urls.push({ url, options });
    if (url.includes('/actions/runs?')) return reply({ workflow_runs: [{ id: 9, run_number: 9, name: 'Windows release delivery', status: 'completed', conclusion: 'failure', head_sha: 'b'.repeat(40), created_at: '2026-12-01T10:00:00Z', html_url: 'https://github.com/x/y/actions/runs/9' }] });
    if (/\/actions\/runs\/9\/jobs/.test(url)) return reply({ jobs });
    if (url.includes('/check-runs/22/annotations')) return reply(annotations);
    if (url.endsWith('/actions/jobs/22/logs')) return logStatus === 302 ? reply('', 302, { location }) : reply('', logStatus);
    if (url.endsWith('/actions/jobs/22')) return reply({ steps: STEPS });
    if (url.startsWith('https://pipelines.actions.githubusercontent.com/')) return reply(LOG);
    return reply({}, 404);
  };
  return { fetch, urls };
}
const failedJob = { id: 22, name: 'windows', status: 'completed', conclusion: 'failure', started_at: '2026-12-01T10:00:00Z', completed_at: '2026-12-01T10:01:05Z', html_url: JOB_URL, steps: STEPS };

test('a failed run reports jobs, counts and failures that reach the exact failing log line', async () => {
  const fake = github({ jobs: [failedJob], annotations: [{ annotation_level: 'failure', message: 'Process completed with exit code 1.', path: '.github' }] });
  const progress = createUpdateProgress({ fetch: fake.fetch, clock: () => Date.parse('2026-12-01T10:30:00Z') });
  const result = await progress.read({ currentSourceCommit: 'a'.repeat(40) });
  assert.equal(result.state, 'failed'); assert.equal(result.jobs.length, 1); assert.equal(result.counts.failed, 1);
  assert.equal(result.problems[0].first, true); assert.equal(result.problems[0].url, `${JOB_URL}#step:2:5`);
  for (const call of fake.urls) assert.equal(call.options?.credentials, 'omit', 'no credential is ever sent');
});

test('the live console follows only GitHub log storage redirects and states delayed, sign-in and refused logs honestly', async () => {
  const ok = createUpdateProgress({ fetch: github({ jobs: [failedJob] }).fetch, clock: () => 1 });
  const frame = await ok.readConsole({ jobId: 22, step: 2 });
  assert.equal(frame.state, 'live'); assert.equal(frame.lines.length, 5); assert.equal(frame.firstProblem, 4);
  const evil = createUpdateProgress({ fetch: github({ jobs: [failedJob], location: 'https://evil.example/log' }).fetch, clock: () => 1 });
  assert.deepEqual([(await evil.readConsole({ jobId: 22 })).state, (await evil.readConsole({ jobId: 22 })).reason], ['unavailable', 'LOG_REDIRECT_REFUSED']);
  const delayed = createUpdateProgress({ fetch: github({ jobs: [failedJob], logStatus: 404 }).fetch, clock: () => 1 });
  assert.equal((await delayed.readConsole({ jobId: 22 })).state, 'delayed');
  const signIn = createUpdateProgress({ fetch: github({ jobs: [failedJob], logStatus: 403 }).fetch, clock: () => 1 });
  const refused = await signIn.readConsole({ jobId: 22 });
  assert.equal(refused.state, 'unavailable'); assert.equal(refused.reason, 'LOG_SIGN_IN_REQUIRED'); assert.deepEqual(refused.lines, []);
  assert.equal((await ok.readConsole({ jobId: -1 })).state, 'unavailable');
});

test('console polling is bounded by its own cache', async () => {
  const fake = github({ jobs: [failedJob] });
  let now = 0;
  const progress = createUpdateProgress({ fetch: fake.fetch, clock: () => now, consolePollMs: 20000 });
  await progress.readConsole({ jobId: 22 }); const first = fake.urls.length;
  now = 10000; await progress.readConsole({ jobId: 22 }); assert.equal(fake.urls.length, first);
  now = 25000; await progress.readConsole({ jobId: 22 }); assert.ok(fake.urls.length > first);
});

test('console requests from the renderer carry only a job id and a step', () => {
  assert.deepEqual(validateConsoleRequest({ jobId: 22 }), { jobId: 22, step: 0 });
  assert.deepEqual(validateConsoleRequest({ jobId: 22, step: 3 }), { jobId: 22, step: 3 });
  for (const bad of [null, [], { jobId: 0 }, { jobId: 1.5 }, { jobId: 22, step: -1 }, { jobId: 22, url: 'x' }]) assert.throws(() => validateConsoleRequest(bad));
});

const copy = key => COMING_COPY[key]?.[0] ?? key;

test('the detail model draws a determinate bar only from real progress and leads a failed run with its first error', () => {
  assert.deepEqual(rowProgress({ state: 'running' }), { value: null, indeterminate: true });
  assert.deepEqual(rowProgress({ state: 'running', progress: { done: 1, total: 4 } }), { value: 0.25, indeterminate: false });
  assert.deepEqual(rowProgress({ state: 'done' }), { value: 1, indeterminate: false });
  assert.deepEqual(rowProgress({ state: 'waiting' }), { value: 0, indeterminate: false });
  const build = createRunDetailModel({ t: copy, duration: ms => `${ms / 1000} s` });
  assert.equal(build({ state: 'none' }), null); assert.equal(build(null), null);
  const view = build({ state: 'failed', stages: [{ id: 'a', name: 'Build', state: 'done' }, { id: 'b', name: 'Test', state: 'failed' }],
    counts: { done: 1, running: 0, waiting: 0, failed: 1, skipped: 0 },
    jobs: [{ id: 22, name: 'windows', state: 'failed', durationMs: 65000, runner: 'Hosted', labels: ['windows-latest'], htmlUrl: JOB_URL, steps: [{ number: 2, name: 'Test', state: 'failed', durationMs: 5000 }] }],
    problems: [{ level: 'error', message: 'exit 1', job: 'windows', step: 2, line: 5, url: `${JOB_URL}#step:2:5`, first: true, excerpt: ['a'] }, { level: 'warning', message: 'w', job: 'windows', url: 'https://evil.example/' }] });
  assert.equal(view.segments.length, 2); assert.equal(view.counts, '1 done · 1 failed');
  assert.equal(view.jobs[0].runner, 'Hosted · windows-latest'); assert.equal(view.jobs[0].duration, '65 s');
  assert.equal(view.jobs[0].steps[0].console, true);
  assert.equal(view.leading.message, 'exit 1'); assert.equal(view.problems[0].where, 'windows, step 2, line 5');
  assert.equal(view.problems[1].url, '', 'a link outside GitHub is dropped');
  assert.deepEqual(view.consoleTarget, { jobId: 22, step: 2, job: 'windows' });
  assert.equal(build({ state: 'building' }).problemsEmpty, COMING_COPY.problemsNone[0]);
});

test('ANSI colours become class names, GitHub markers are recognised, and search uses the shared query shape', () => {
  assert.deepEqual(parseAnsi('\u001b[1;31mfail\u001b[0m ok'), [{ text: 'fail', classes: ['fg-red', 'bold'] }, { text: ' ok', classes: [] }]);
  assert.deepEqual(parseAnsi('\u001b[38;5;46mgreen\u001b[39m'), [{ text: 'green', classes: ['fg-green'] }]);
  assert.deepEqual(parseAnsi('\u001b[38;2;255;0;0mred'), [{ text: 'red', classes: ['fg-red'] }]);
  assert.deepEqual(parseAnsi('\u001b[2Kclean'), [{ text: 'clean', classes: [] }]);
  assert.equal(nearestNamed(9), 'bright-red'); assert.equal(nearestNamed(300), '');
  assert.deepEqual(classifyLine('##[error]boom'), { kind: 'error', text: 'boom' });
  assert.deepEqual(classifyLine('[command]npm test'), { kind: 'command', text: 'npm test' });
  assert.equal(createLineMatcher({ query: 'BOOM' }).test('a boom'), true);
  assert.equal(createLineMatcher({ query: '^a\\s', regex: true, flags: 'giu' }).test('a boom'), true);
  const bad = createLineMatcher({ query: '(', regex: true });
  assert.ok(bad.error); assert.equal(bad.test('('), false);
  assert.equal(createLineMatcher().active, false);
});

test('follow mode never fights the reader: scrolling up pauses and counts new lines until the reader returns', () => {
  const follow = createFollowState();
  assert.equal(follow.appended(3), true);
  follow.scrolled(false);
  assert.equal(follow.appended(4), false); assert.equal(follow.unseen, 4);
  follow.scrolled(true); assert.equal(follow.unseen, 0); assert.equal(follow.following, true);
  assert.equal(newLineCount({ jobId: 1, totalLines: 5 }, { jobId: 1, totalLines: 9, lines: [] }), 4);
  assert.equal(newLineCount({ jobId: 1, totalLines: 5 }, { jobId: 2, totalLines: 1, lines: [1] }), 1);
});

class Fake {
  constructor(tag) { this.tag = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.hidden = false; this.listeners = {}; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(type, fn) { this.listeners[type] = fn; }
  text() { return [this.textContent || '', ...this.children.map(child => child.text())].join(' '); }
  all(tag, out = []) { if (this.tag === tag) out.push(this); this.children.forEach(child => child.all(tag, out)); return out; }
}
const element = (tag, props = {}, children = []) => { const node = new Fake(tag); for (const [k, v] of Object.entries(props)) { if (k === 'text') node.textContent = v; else if (k.startsWith('on')) node.listeners[k.slice(2)] = v; else node[k] = v; } node.append(...children); return node; };

test('the view draws segments, job and step rows with their own bars, failure links, and keeps the console host', () => {
  const build = createRunDetailModel({ t: copy, duration: ms => `${ms / 1000} s` });
  const detail = build({ state: 'building', stages: [{ id: 'a', name: 'Build', state: 'running' }],
    jobs: [{ id: 22, name: 'windows', state: 'running', htmlUrl: JOB_URL, progress: { done: 0, total: 2 }, steps: [{ number: 2, name: 'Build', state: 'running' }, { number: 3, name: 'Pack', state: 'waiting' }] }],
    problems: [{ level: 'warning', message: 'careful', job: 'windows', step: 2, line: 3, url: `${JOB_URL}#step:2:3` }] });
  const host = new Fake('section');
  const shown = [];
  const consoleHost = renderRunDetail(host, detail, { element, t: copy, onShowStep: target => shown.push(target) });
  assert.equal(host.all('md-linear-progress').length, 3, 'one bar per job and per step');
  assert.equal(host.all('md-linear-progress')[0].indeterminate, false, 'the job bar uses its real step count');
  assert.equal(host.all('span').filter(node => node.class === 'rd-segment').length, 1);
  assert.ok(host.all('a').some(link => link.href === `${JOB_URL}#step:2:3` && link.rel === 'noopener noreferrer'));
  host.all('md-icon-button')[0].listeners.click();
  assert.deepEqual(shown, [{ jobId: 22, step: 2, job: 'windows' }]);
  const again = renderRunDetail(host, detail, { element, t: copy, consoleHost });
  assert.equal(again, consoleHost);
  assert.equal(renderRunDetail(host, null, { element, t: copy }), null); assert.equal(host.hidden, true);
});

test('the console controller polls, renders coloured lines, pauses on scroll, filters and jumps to the first failure', async () => {
  const host = new Fake('section'); host.ownerDocument = { documentElement: { dataset: { motion: 'off' } } };
  const frames = [{ state: 'live', jobId: 22, totalLines: 2, firstProblem: 1, fetchedAt: '2026-12-01T10:00:00Z', lines: [{ at: '2026-12-01T10:00:00Z', text: '\u001b[32mok\u001b[0m', line: 1 }, { at: '', text: '##[error]boom', line: 2 }] }];
  const timers = [];
  const controller = createConsoleController(host, { element, t: copy, read: async () => frames.shift() || { state: 'delayed', jobId: 22, lines: [], totalLines: 2 }, setTimer: fn => { timers.push(fn); return 1; }, clearTimer: () => {} });
  assert.match(host.text(), /nothing to stream/);
  controller.show({ jobId: 22, step: 2, job: 'windows' });
  await new Promise(resolve => setImmediate(resolve));
  const log = host.children.find(node => node.attrs === undefined || node.role === 'log') || host.all('div').find(node => node.role === 'log');
  assert.equal(log.children.length, 2);
  assert.equal(log.children[1].dataset.kind, 'error');
  assert.match(host.text(), /Motion is off/);
  controller.scrolled(false); assert.equal(controller.following, false);
  controller.setMatcher({ query: 'boom' });
  assert.equal(log.children[0].hidden, true); assert.equal(log.children[1].hidden, false);
  controller.jumpToFirst(); assert.equal(log.children[1].dataset.focus, 'true');
  await controller.poll();
  assert.match(host.text(), /has not published this log yet/);
  controller.destroy(); assert.equal(host.children.length, 0);
});
