import test from 'node:test';
import assert from 'node:assert/strict';
import { createUpdateProgress, stageState, stagesFromJobs } from '../src/main/update-progress.js';
import { createComingModel, formatClock24 } from '../src/renderer/features/update-coming-soon/model.js';
import { COMING_COPY } from '../src/renderer/features/update-coming-soon/copy.js';
import { renderComing } from '../src/renderer/features/update-coming-soon/view.js';

const SHA_A = 'a'.repeat(40), SHA_B = 'b'.repeat(40);
const reply = (value, status = 200) => ({ ok: status < 300, status, body: (async function* () { yield Buffer.from(JSON.stringify(value)); })() });

function fakeGithub({ runs = [], jobs = {}, compare = null, failWith = null } = {}) {
  const urls = [];
  const fetch = async url => {
    urls.push(url);
    if (failWith === 'offline') throw new TypeError('fetch failed');
    if (typeof failWith === 'number') return reply({}, failWith);
    if (url.includes('/actions/runs?')) return reply({ workflow_runs: runs });
    const job = /\/actions\/runs\/(\d+)\/jobs/.exec(url);
    if (job) return reply({ jobs: jobs[job[1]] || [] });
    if (url.includes('/compare/')) return compare ? reply(compare) : reply({}, 500);
    return reply({}, 404);
  };
  return { fetch, urls };
}
const run = (id, extra = {}) => ({ id, run_number: id, name: 'Windows release delivery', status: 'in_progress', conclusion: null, head_sha: SHA_B,
  created_at: '2026-12-01T10:00:00Z', run_started_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:05:00Z', html_url: `https://github.com/x/y/actions/runs/${id}`,
  head_commit: { message: 'Add the thing\n\nlong body' }, ...extra });
const done = (id, minutes) => run(id, { status: 'completed', conclusion: 'success', created_at: `2026-11-30T0${id % 10}:00:00Z`,
  run_started_at: `2026-11-30T0${id % 10}:00:00Z`, updated_at: new Date(Date.parse(`2026-11-30T0${id % 10}:00:00Z`) + minutes * 60000).toISOString() });
const jobsFor = id => ({ [id]: [
  { id: 1, name: 'select-runner', status: 'completed', conclusion: 'success', steps: [{ number: 1, name: 'Set up job', status: 'completed', conclusion: 'success' }, { number: 2, name: 'Select runner', status: 'completed', conclusion: 'success' }] },
  { id: 2, name: 'windows', status: 'in_progress', steps: [{ number: 1, name: 'Build application', status: 'in_progress', conclusion: null }, { number: 2, name: 'Package installer', status: 'queued', conclusion: null }, { number: 3, name: 'Post Checkout', status: 'queued' }] },
  { id: 3, name: 'promote', status: 'queued', conclusion: null, steps: [] },
] });

test('stage states map to the five states and unknown values never look done', () => {
  assert.equal(stageState('queued'), 'waiting'); assert.equal(stageState('in_progress'), 'running');
  assert.equal(stageState('completed', 'success'), 'done'); assert.equal(stageState('completed', 'skipped'), 'skipped');
  assert.equal(stageState('completed', 'failure'), 'failed'); assert.equal(stageState('completed', 'cancelled'), 'failed');
  assert.equal(stageState('something-new'), 'waiting');
});

test('stages come only from real job steps; hidden bookkeeping steps are not shown and queued jobs keep their own row', () => {
  const stages = stagesFromJobs(jobsFor(7)[7]);
  assert.deepEqual(stages.map(stage => [stage.name, stage.state]), [['Select runner', 'done'], ['Build application', 'running'], ['Package installer', 'waiting'], ['promote', 'waiting']]);
  assert.deepEqual(stagesFromJobs(undefined), []);
});

test('a build in flight reports its number, stages, start, elapsed time, estimate and contents', async () => {
  const github = fakeGithub({ runs: [run(9), done(3, 20), done(4, 30), done(5, 40)], jobs: jobsFor(9),
    compare: { commits: [{ commit: { message: 'First change\nbody' } }, { commit: { message: 'Second change' } }] } });
  const progress = createUpdateProgress({ fetch: github.fetch, clock: () => Date.parse('2026-12-01T10:12:00Z') });
  const result = await progress.read({ currentSourceCommit: SHA_A });
  assert.equal(result.state, 'building'); assert.equal(result.runNumber, 9);
  assert.equal(result.elapsedMs, 12 * 60000); assert.equal(result.startedAt, '2026-12-01T10:00:00Z');
  assert.equal(result.stages.length, 4);
  assert.deepEqual(result.contents, ['First change', 'Second change']);
  assert.deepEqual(result.estimate, { remainingMs: 18 * 60000, basedOn: 3 });
  assert.equal(result.stalled, false);
});

test('no earlier successful build means no estimate at all, not an invented one', async () => {
  const github = fakeGithub({ runs: [run(9)], jobs: jobsFor(9) });
  const result = await createUpdateProgress({ fetch: github.fetch, clock: () => Date.parse('2026-12-01T10:03:00Z') }).read({});
  assert.equal(result.estimate, null);
  assert.deepEqual(result.contents, ['Add the thing']); // falls back to the head commit subject, never a made-up list
  assert.equal(createComingModel()(result).estimate, COMING_COPY.comingNoEstimate[0]);
});

test('running past the typical time is reported as longer, never as a negative or zero estimate', async () => {
  const github = fakeGithub({ runs: [run(9), done(3, 5)], jobs: jobsFor(9) });
  const result = await createUpdateProgress({ fetch: github.fetch, clock: () => Date.parse('2026-12-01T11:00:00Z') }).read({});
  assert.deepEqual(result.estimate, { overrun: true, basedOn: 1 });
});

test('a build whose stages stop changing is called stalled only after the stall window', async () => {
  let now = Date.parse('2026-12-01T10:10:00Z');
  const github = fakeGithub({ runs: [run(9)], jobs: jobsFor(9) });
  const progress = createUpdateProgress({ fetch: github.fetch, clock: () => now, pollMs: 1, stallMs: 30 * 60000 });
  assert.equal((await progress.read({})).stalled, false);
  now += 29 * 60000; assert.equal((await progress.read({})).stalled, false);
  now += 2 * 60000; const late = await progress.read({}); assert.equal(late.stalled, true); assert.ok(late.stalledForMs >= 30 * 60000);
});

test('polling is bounded: two reads inside the poll window cost one request round', async () => {
  const github = fakeGithub({ runs: [run(9)], jobs: jobsFor(9) });
  const progress = createUpdateProgress({ fetch: github.fetch, clock: () => 1_000_000, pollMs: 180000 });
  await progress.read({}); const used = github.urls.length; await progress.read({});
  assert.equal(github.urls.length, used);
});

test('nothing in flight means the block is absent; a failed newest build is reported only when it is not the installed one', async () => {
  assert.deepEqual(await createUpdateProgress({ fetch: fakeGithub({ runs: [done(3, 20)] }).fetch }).read({}), { state: 'none' });
  const failed = run(8, { status: 'completed', conclusion: 'failure', head_sha: SHA_B });
  const result = await createUpdateProgress({ fetch: fakeGithub({ runs: [failed] }).fetch }).read({ currentSourceCommit: SHA_A });
  assert.equal(result.state, 'failed');
  const installed = await createUpdateProgress({ fetch: fakeGithub({ runs: [failed] }).fetch }).read({ currentSourceCommit: SHA_B });
  assert.equal(installed.state, 'none');
});

test('a tracked build that finishes successfully reports published once, then the block is absent', async () => {
  let runs = [run(9)]; let now = 0;
  const fetch = async url => url.includes('/actions/runs?') ? reply({ workflow_runs: runs }) : /jobs/.test(url) ? reply({ jobs: jobsFor(9)[9] }) : reply({}, 500);
  const progress = createUpdateProgress({ fetch, clock: () => now, pollMs: 1 });
  assert.equal((await progress.read({})).state, 'building');
  now += 10; runs = [run(9, { status: 'completed', conclusion: 'success' })];
  assert.equal((await progress.read({})).state, 'published');
  now += 10; assert.equal((await progress.read({})).state, 'none');
});

test('a newer build replacing the tracked one is flagged', async () => {
  let runs = [run(9)]; let now = 0;
  const fetch = async url => url.includes('/actions/runs?') ? reply({ workflow_runs: runs }) : /jobs/.test(url) ? reply({ jobs: [] }) : reply({}, 500);
  const progress = createUpdateProgress({ fetch, clock: () => now, pollMs: 1 });
  await progress.read({}); now += 10;
  runs = [run(10, { created_at: '2026-12-01T10:30:00Z' }), run(9, { status: 'completed', conclusion: 'cancelled' })];
  const result = await progress.read({}); assert.equal(result.runNumber, 10); assert.equal(result.replacedPrevious, true);
});

test('offline and rate limited reads are honest unknown states and never throw', async () => {
  assert.equal((await createUpdateProgress({ fetch: fakeGithub({ failWith: 'offline' }).fetch }).read({})).state, 'offline');
  const limited = await createUpdateProgress({ fetch: fakeGithub({ failWith: 403 }).fetch }).read({});
  assert.deepEqual([limited.state, limited.reason], ['unknown', 'RATE_LIMITED']);
  assert.equal((await createUpdateProgress({ fetch: fakeGithub({ failWith: 500 }).fetch }).read({})).state, 'unknown');
});

test('the progress reader sends only anonymous reads: no credentials, GET only, https GitHub API', async () => {
  const seen = [];
  const fetch = async (url, options) => { seen.push({ url, options }); return reply({ workflow_runs: [] }); };
  await createUpdateProgress({ fetch }).read({});
  for (const { url, options } of seen) { assert.match(url, /^https:\/\/api\.github\.com\//); assert.equal(options.credentials, 'omit'); assert.equal(options.method, undefined); assert.equal(options.body, undefined); }
});

test('model: 24-hour start time, durations, localized wording and absent states', () => {
  assert.match(formatClock24(new Date(2026, 11, 1, 19, 4).toISOString()), /^19:04$/);
  assert.equal(formatClock24('nope'), '');
  const build = createComingModel();
  assert.equal(build({ state: 'none' }).hidden, true); assert.equal(build(undefined).hidden, true); assert.equal(build({ state: 'published' }).hidden, true);
  assert.equal(build({ state: 'offline' }).kind, 'offline');
  assert.match(build({ state: 'unknown', reason: 'RATE_LIMITED' }).message, /rate limited/);
  assert.equal(build({ state: 'failed', runNumber: 4 }).build, 'Build #4');
  const view = build({ state: 'building', runNumber: 12, startedAt: new Date(2026, 11, 1, 9, 5).toISOString(), elapsedMs: 3_900_000, stages: [{ id: 'a', name: 'Build', state: 'done' }, { id: 'b', name: 'Pack', state: 'running' }], contents: [], estimate: { remainingMs: 600000, basedOn: 2 } });
  assert.equal(view.started, '09:05'); assert.equal(view.elapsed, '1 h 5 min'); assert.deepEqual(view.progress, { done: 1, total: 2 });
  assert.match(view.estimate, /estimate, not a promise/); assert.equal(view.contentsNote, COMING_COPY.comingContentsNone[0]);
  const yue = createComingModel({ t: key => COMING_COPY[key][1] })({ state: 'building', runNumber: 1, stages: [{ id: 'a', name: 'Build', state: 'failed' }] });
  assert.equal(yue.title, '更新即將推出'); assert.equal(yue.stages[0].stateLabel, '失敗');
});

test('model never shows a bar or stages the record did not contain', () => {
  const view = createComingModel()({ state: 'building', runNumber: 2 });
  assert.equal(view.progress, null); assert.deepEqual(view.stages, []); assert.equal(view.started, ''); assert.equal(view.stalled, ''); assert.equal(view.replaced, '');
});

class Fake {
  constructor(tag) { this.tag = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.hidden = false; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(k, v) { this.attrs[k] = v; }
  text() { return [this.textContent || '', ...this.children.map(child => child.text())].join(' '); }
  all(tag, out = []) { if (this.tag === tag) out.push(this); this.children.forEach(child => child.all(tag, out)); return out; }
}
const fakeElement = (tag, props = {}, children = []) => { const node = new Fake(tag); for (const [k, v] of Object.entries(props)) { if (k === 'text') node.textContent = v; else node[k] = v; } node.append(...children); return node; };
const labels = { build: 'Coming build', stages: 'Stages', started: 'Started', elapsed: 'Running for', estimate: 'Estimate', contents: 'What it will contain' };

test('view: hidden removes the block, a build draws every stage and never draws a button', () => {
  const host = new Fake('section');
  assert.equal(renderComing(host, { hidden: true }, { element: fakeElement, labels }), ''); assert.equal(host.hidden, true); assert.equal(host.children.length, 0);
  const view = createComingModel()({ state: 'building', runNumber: 3, startedAt: '2026-12-01T10:00:00Z', stages: [{ id: 'a', name: 'Build', state: 'done' }, { id: 'b', name: 'Pack', state: 'waiting' }], contents: ['One change'] });
  const signature = renderComing(host, view, { element: fakeElement, labels });
  assert.match(signature, /b:waiting/); assert.equal(host.hidden, false);
  assert.equal(host.all('li').filter(li => li.class === 'stage').length, 2);
  assert.match(host.text(), /One change/);
  for (const forbidden of ['button', 'md-filled-button', 'md-outlined-button', 'md-text-button', 'a']) assert.equal(host.all(forbidden).length, 0, forbidden);
});
