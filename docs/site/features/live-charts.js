// Live charts in the documentation workspace. Every point is a real measurement taken in this browser tab while the
// view is open: the page's frame rate, how late the main thread answers a timer, and how much browser storage this
// site uses. Nothing is simulated and nothing leaves the browser. The charts are the shared live-chart surface, so the
// smooth line, pulsing live dot, gradient fill, crosshair and keyboard scrubbing, table view and reduced motion all
// come from one place.
import {createLiveChart} from '../../../src/shared/surface/live-chart.js';
import {formatBytes} from '../../../src/shared/toolbox/chart-scale.js';
import {make, pickText, mdButton, setButtonLabel, downloadBlob} from './common.js';

export const SAMPLE_MS = 1000;
export const STORAGE_SAMPLE_MS = 10000;

/** Frames per second from the frame timestamps seen during one sample window. */
export function frameRate(frames, windowMs) {
  if (!Number.isFinite(windowMs) || windowMs <= 0) return 0;
  return Math.round((Math.max(0, frames) * 1000 / windowMs) * 10) / 10;
}

/** How late a timer fired, in milliseconds, never below zero. */
export function timerDelay(expectedAt, firedAt) {
  return Math.max(0, Math.round((firedAt - expectedAt) * 10) / 10);
}

/**
 * Samples the three measurements. The clock, frame, timer and storage hooks are injectable so the sampler can be tested
 * without a browser. start() and stop() are idempotent; nothing runs while stopped.
 */
export function createLiveMetrics({now = () => performance.now(), wallClock = () => Date.now(), requestFrame = callback => requestAnimationFrame(callback), cancelFrame = id => cancelAnimationFrame(id), setTimer = (callback, ms) => setTimeout(callback, ms), clearTimer = id => clearTimeout(id), estimate = () => navigator.storage?.estimate?.(), onSample = () => {}} = {}) {
  let running = false, frameId = 0, frames = 0, windowStart = 0, timer = 0, storageTimer = 0, expected = 0;
  const countFrame = () => { if (!running) return; frames++; frameId = requestFrame(countFrame); };
  const tick = () => {
    if (!running) return;
    const at = now();
    onSample({kind: 'frames', time: wallClock(), value: frameRate(frames, at - windowStart)});
    onSample({kind: 'delay', time: wallClock(), value: timerDelay(expected, at)});
    frames = 0; windowStart = at; expected = at + SAMPLE_MS; timer = setTimer(tick, SAMPLE_MS);
  };
  const readStorage = async () => {
    if (!running) return;
    try {
      const result = await estimate();
      if (running && result && Number.isFinite(result.usage)) onSample({kind: 'storage', time: wallClock(), value: result.usage, quota: result.quota});
      else if (running && !result) onSample({kind: 'storage-unavailable'});
    } catch { if (running) onSample({kind: 'storage-unavailable'}); }
    if (running) storageTimer = setTimer(readStorage, STORAGE_SAMPLE_MS);
  };
  return {
    get running() { return running; },
    start() {
      if (running) return;
      running = true; frames = 0; windowStart = now(); expected = windowStart + SAMPLE_MS;
      frameId = requestFrame(countFrame); timer = setTimer(tick, SAMPLE_MS); void readStorage();
    },
    stop() {
      if (!running) return;
      running = false; cancelFrame(frameId); clearTimer(timer); clearTimer(storageTimer); frameId = timer = storageTimer = 0;
    },
  };
}

/** Rows of every sample kept, as CSV text. */
export function samplesToCsv(samples) {
  const lines = ['time,measurement,value'];
  for (const sample of samples) lines.push(`${new Date(sample.time).toISOString()},${sample.kind},${sample.value}`);
  return lines.join('\n') + '\n';
}

export function mountSiteLiveCharts(host, {doc = host.ownerDocument, getLanguage = () => 'en', metrics: createMetrics = createLiveMetrics} = {}) {
  const t = (en, yue) => pickText(getLanguage(), en, yue);
  const root = make(doc, 'section', {class: 'site-tool site-live-charts', 'aria-labelledby': 'site-live-charts-title'});
  host.append(root);
  const title = make(doc, 'h2', {id: 'site-live-charts-title'});
  const note = make(doc, 'p', {class: 'site-feature-note'});
  const status = make(doc, 'p', {class: 'site-tool-status', role: 'status', 'aria-live': 'polite'});
  const grid = make(doc, 'div', {class: 'site-live-chart-grid'});
  const hosts = {frames: make(doc, 'div', {class: 'site-live-chart-card'}), delay: make(doc, 'div', {class: 'site-live-chart-card'}), storage: make(doc, 'div', {class: 'site-live-chart-card'})};
  grid.append(hosts.frames, hosts.delay, hosts.storage);
  const charts = {
    frames: createLiveChart(hosts.frames, {title: {en: 'Frame rate of this page', yue: '呢個頁面嘅幀率'}, unit: 'fps', format: value => value.toFixed(0), getLanguage, staleAfterMs: 5000, copy: {empty: {en: 'Measuring the first second…', yue: '量度緊第一秒…'}}}),
    delay: createLiveChart(hosts.delay, {title: {en: 'Main-thread delay', yue: '主執行緒延遲'}, unit: 'ms', format: value => value.toFixed(0), getLanguage, staleAfterMs: 5000, copy: {empty: {en: 'Measuring the first second…', yue: '量度緊第一秒…'}}}),
    storage: createLiveChart(hosts.storage, {title: {en: 'Browser storage used by this site', yue: '呢個網站用咗嘅瀏覽器儲存空間'}, format: formatBytes, getLanguage, staleAfterMs: 30000, copy: {empty: {en: 'Reading the browser storage estimate…', yue: '讀緊瀏覽器儲存空間估算…'}}}),
  };
  const samples = [];
  let paused = false, active = false, storageUnavailable = false;
  const metrics = createMetrics({onSample: sample => {
    if (sample.kind === 'storage-unavailable') { storageUnavailable = true; render(); return; }
    samples.push(sample); if (samples.length > 2000) samples.shift();
    charts[sample.kind]?.push(sample.time, sample.value);
  }});
  const sync = () => { if (active && !paused && doc.visibilityState !== 'hidden') metrics.start(); else metrics.stop(); };
  const pause = mdButton(doc, 'filled-tonal', '', 'pause', () => { paused = !paused; for (const chart of Object.values(charts)) chart.setMode(paused ? 'paused' : 'live'); sync(); render(); });
  const exportButton = mdButton(doc, 'text', '', 'export', () => {
    if (!samples.length) { status.textContent = t('There are no measurements to export yet.', '暫時未有量度數據可以匯出。'); return; }
    downloadBlob(doc, 'live-chart-samples.csv', new Blob([samplesToCsv(samples)], {type: 'text/csv'}));
    status.textContent = t(`Exported ${samples.length} measurements.`, `已匯出 ${samples.length} 個量度數據。`);
  });
  const onVisibility = () => sync();
  doc.addEventListener('visibilitychange', onVisibility);
  function render() {
    title.textContent = t('Live charts', '即時圖表');
    note.textContent = t('Real measurements from this browser tab, taken only while this view is open and the tab is visible. Drag across a chart or focus it and use the arrow keys to read earlier values. Nothing leaves this browser.', '全部係呢個瀏覽器分頁嘅真實量度，只會喺呢個畫面開住而且分頁顯示緊嘅時候量度。喺圖表上面拖動，或者聚焦圖表再用方向鍵，就可以睇返之前嘅數值。冇任何資料會離開呢個瀏覽器。');
    setButtonLabel(pause, paused ? t('Resume charts', '繼續圖表') : t('Pause charts', '暫停圖表'));
    pause.setAttribute('aria-pressed', String(paused));
    setButtonLabel(exportButton, t('Export measurements as CSV', '將量度數據匯出成 CSV'));
    if (storageUnavailable) status.textContent = t('This browser does not report a storage estimate, so the storage chart stays empty.', '呢個瀏覽器冇提供儲存空間估算，所以儲存空間圖表會保持空白。');
  }
  root.append(title, note, make(doc, 'div', {class: 'site-tool-row'}, [pause, exportButton]), status, grid);
  render();
  return {
    charts, samples,
    setActive(value) { active = value === true; sync(); },
    refreshLanguage() { render(); for (const chart of Object.values(charts)) chart.refreshLanguage(); },
    destroy() { metrics.stop(); doc.removeEventListener('visibilitychange', onVisibility); for (const chart of Object.values(charts)) chart.destroy(); root.remove(); },
  };
}
