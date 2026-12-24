import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {frameRate, timerDelay, createLiveMetrics, samplesToCsv, SAMPLE_MS, STORAGE_SAMPLE_MS} from '../docs/site/features/live-charts.js';
import {createQuicktypeService} from '../src/features/quicktype/service.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('frame rate and timer delay are computed from real timestamps and never go negative', () => {
  assert.equal(frameRate(60, 1000), 60);
  assert.equal(frameRate(30, 2000), 15);
  assert.equal(frameRate(10, 0), 0);
  assert.equal(frameRate(-4, 1000), 0);
  assert.equal(timerDelay(1000, 1012.34), 12.3);
  assert.equal(timerDelay(1000, 990), 0);
});

function fakeClock() {
  let time = 0, serial = 0;
  const timers = new Map(), frames = new Map();
  return {
    now: () => time, wallClock: () => 1_700_000_000_000 + time,
    requestFrame: callback => { const id = ++serial; frames.set(id, callback); return id; },
    cancelFrame: id => frames.delete(id),
    setTimer: (callback, ms) => { const id = ++serial; timers.set(id, {callback, at: time + ms}); return id; },
    clearTimer: id => timers.delete(id),
    frame() { const pending = [...frames.values()]; frames.clear(); for (const callback of pending) callback(time); },
    advance(ms, lateBy = 0) {
      time += ms + lateBy;
      for (const [id, timer] of [...timers]) if (timer.at <= time) { timers.delete(id); timer.callback(); }
    },
    get pendingTimers() { return timers.size; }, get pendingFrames() { return frames.size; },
  };
}

test('the live metrics sampler measures frames, timer delay and storage only while running', async () => {
  const clock = fakeClock(), samples = [];
  const metrics = createLiveMetrics({...clock, estimate: async () => ({usage: 4096, quota: 1 << 30}), onSample: sample => samples.push(sample)});
  metrics.start(); metrics.start();
  assert.equal(metrics.running, true);
  await Promise.resolve(); await Promise.resolve();
  assert.deepEqual(samples.map(sample => sample.kind), ['storage']);
  assert.equal(samples[0].value, 4096);
  for (let index = 0; index < 50; index++) clock.frame();
  clock.advance(SAMPLE_MS, 20);
  const frames = samples.find(sample => sample.kind === 'frames'), delay = samples.find(sample => sample.kind === 'delay');
  assert.ok(frames.value > 48 && frames.value <= 50, `frame rate ${frames.value}`);
  assert.equal(delay.value, 20);
  metrics.stop(); metrics.stop();
  assert.equal(metrics.running, false);
  assert.equal(clock.pendingFrames, 0);
  const count = samples.length;
  clock.advance(STORAGE_SAMPLE_MS * 2);
  assert.equal(samples.length, count, 'no sample arrives after stop');
});

test('a browser without a storage estimate is reported instead of charting a made-up value', async () => {
  const clock = fakeClock(), samples = [];
  const metrics = createLiveMetrics({...clock, estimate: () => undefined, onSample: sample => samples.push(sample)});
  metrics.start(); await Promise.resolve(); await Promise.resolve();
  assert.deepEqual(samples, [{kind: 'storage-unavailable'}]);
  metrics.stop();
});

test('measurements export as CSV rows with ISO times', () => {
  const csv = samplesToCsv([{kind: 'frames', time: Date.UTC(2026, 0, 2, 3, 4, 5), value: 60}]);
  assert.equal(csv, 'time,measurement,value\n2026-01-02T03:04:05.000Z,frames,60\n');
});

test('the documentation workspace opens the three browser tools as their own destinations', () => {
  const workspace = read('docs/site/workspace.js');
  for (const [id, title] of [['base64-tools', 'Base64 toolkit'], ['quicktype-studio', 'Type generator'], ['live-charts', 'Live charts']]) {
    assert.match(workspace, new RegExp(`\\['${id}','${title}'\\]`));
    assert.match(workspace, new RegExp(`'${title}':'[^']+'`), `${title} has Cantonese copy`);
  }
  assert.match(workspace, /import \{mountSiteBase64\} from '\.\/features\/base64\.js'/);
  assert.match(workspace, /import \{mountSiteQuicktype\} from '\.\/features\/quicktype\.js'/);
  assert.match(workspace, /import \{mountSiteLiveCharts\} from '\.\/features\/live-charts\.js'/);
  assert.match(workspace, /mountBrowserTools\(\{roots,modules,doc:document,storage:localStorage/);
  assert.match(workspace, /modules\.get\('live-charts'\)\?\.setActive\(id==='live-charts'\)/, 'sampling follows the active view');
  assert.match(workspace, /for\(const id of BROWSER_TOOLS\)modules\.get\(id\)\?\.refreshLanguage\?\.\(\)/, 'language changes reach every browser tool');
  assert.doesNotMatch(workspace, /PAIRED_TOOLS=\[[^\]]*(base64|quicktype|live-charts)/, 'the browser tools never wait for desktop pairing');
});

test('the workspace bundle carries the type generator engine into a worker and the tool styles', () => {
  const build = read('scripts/build-site-workspace.mjs');
  assert.match(build, /await clone\('src\/features\/quicktype'\);await clone\('docs\/site\/features'\);/);
  assert.match(build, /--alias:node:fs=\.\/src\/shared\/browser-empty-module\.js/);
  assert.match(build, /'docs\/site\/features\/quicktype-worker\.js'/);
  assert.match(build, /'src\/renderer\/features\/toolbox\/toolbox\.css'/, 'live chart styles are bundled');
  assert.match(read('docs/site/features/quicktype.js'), /new Worker\(new URL\('\.\/quicktype-worker\.js', import\.meta\.url\), \{type: 'module'\}\)/);
  assert.doesNotMatch(read('src/features/quicktype/engine.js'), /Buffer\./, 'the engine counts bytes without a Node-only global');
  const css = read('docs/site/workspace.css');
  for (const selector of ['.site-tool{', '.site-base64-drop[data-over]', '.site-live-chart-grid', ':root[data-look=plain]']) assert.ok(css.includes(selector), selector);
});

test('the engine the worker runs enforces its byte limit with the browser-safe count', async () => {
  const service = createQuicktypeService();
  const big = JSON.stringify({text: 'é'.repeat(110 * 1024)});
  await assert.rejects(service.dispatch('generate', {sourceKind: 'json', sources: [big], name: 'Big', language: 'typescript'}), /byte limit/);
  const result = await service.dispatch('generate', {sourceKind: 'json', sources: ['{"id": 1}'], name: 'Small', language: 'typescript'});
  assert.match(result.code, /interface Small/);
});
