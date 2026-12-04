// "Update coming soon" on the website: while a newer build is being made, every job and step with its icon, state chip
// and own progress bar, a segmented whole-run bar, links to the exact step logs, a live console of the changes seen,
// and a live chart of the run's completed share. Published becomes the ordinary download offer. Nothing installs.
import {createLiveChart} from '../../../src/shared/surface/live-chart.js';
import {readBuild, runSegments, shareDone, consoleLines, createApiGetter, firstErrorLine, PROJECT} from './update-coming-soon-model.js';
import {make, pickText, mdButton, symbolIcon} from './common.js';

const STATE_ICONS = {done: 'check_circle', running: 'sync', waiting: 'pending', failed: 'error', skipped: 'next', cancelled: 'cancel'};
const STATE_COPY = {done: ['Done', '完成'], running: ['Running', '進行中'], waiting: ['Waiting', '等候中'], failed: ['Failed', '失敗'], skipped: ['Skipped', '略過'], cancelled: ['Cancelled', '已取消']};
const pad = value => String(value).padStart(2, '0');
/** 24-hour local clock with seconds, or an empty string. */
export function clock24(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? '' : `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`; }
export function durationText(ms, language = 'en') {
  if (!Number.isFinite(ms) || ms < 0) return '';
  const minutes = Math.round(ms / 60000), hours = Math.floor(minutes / 60), rest = minutes % 60;
  if (language === 'yue') return hours ? `${hours} 小時 ${rest} 分鐘` : `${minutes} 分鐘`;
  return hours ? `${hours} h ${rest} min` : `${minutes} min`;
}

export function mountSiteUpdateComingSoon(host, {doc = host.ownerDocument, getLanguage = () => 'en', currentSourceCommit = '', getJson = createApiGetter(), fetchImpl = globalThis.fetch, pollMs = 120000, compact = false, downloadsHref = 'index.html#download', clock = () => Date.now()} = {}) {
  const win = doc.defaultView;
  const t = (en, yue) => pickText(getLanguage(), en, yue);
  const root = make(doc, 'section', {class: `site-coming${compact ? ' site-coming-compact' : ''}`, 'aria-labelledby': 'site-coming-title', 'aria-busy': 'true'});
  host.append(root);
  let record = null, previous = null, lines = [], timer = 0, reading = false, destroyed = false, chart = null, errorDetail = null;
  const chartHost = make(doc, 'div', {class: 'site-coming-chart'});

  function chip(state) {
    const [en, yue] = STATE_COPY[state] || [state, state];
    return make(doc, 'span', {class: 'site-coming-chip', 'data-state': state}, [symbolIcon(doc, STATE_ICONS[state] || 'pending'), make(doc, 'span', {text: t(en, yue)})]);
  }
  function progress(share, label) {
    const bar = make(doc, 'md-linear-progress', {'aria-label': label});
    if (share === null) bar.indeterminate = true; else bar.value = share / 100;
    return bar;
  }
  function render() {
    if (destroyed) return;
    root.setAttribute('aria-busy', String(reading));
    const title = make(doc, 'h2', {id: 'site-coming-title', text: t('Update coming soon', '更新即將推出')});
    const refresh = mdButton(doc, 'text', t('Check now', '而家檢查'), 'refresh', () => read(true), {disabled: reading});
    const head = make(doc, 'div', {class: 'site-coming-head'}, [title, refresh]);
    if (!record) { root.replaceChildren(head, make(doc, 'p', {class: 'site-feature-note', role: 'status', text: t('Reading the public build record…', '讀取緊公開建置紀錄…')})); return; }
    const parts = [head];
    if (record.state === 'none') parts.push(make(doc, 'p', {role: 'status', text: t('No newer build is being made right now. This website shows the latest published release.', '而家冇新版本整緊。呢個網站顯示最新已發佈版本。')}));
    else if (record.state === 'published') parts.push(make(doc, 'p', {role: 'status'}, [make(doc, 'span', {text: t('The new build is published. ', '新版本已經發佈。')}), make(doc, 'a', {href: downloadsHref, text: t('See the release downloads', '睇版本下載')})]));
    else if (record.state === 'offline') parts.push(make(doc, 'p', {role: 'status', text: t('The build record could not be reached. Check the connection and choose Check now.', '連唔到建置紀錄。請檢查網絡再揀「而家檢查」。')}));
    else if (record.state === 'unknown') parts.push(make(doc, 'p', {role: 'status', text: record.reason === 'RATE_LIMITED' ? t('GitHub is limiting anonymous reads for a while. The status is unknown until the limit resets.', 'GitHub 暫時限制匿名讀取。限制解除之前狀態未知。') : t('The build record gave an unexpected answer. The status is unknown.', '建置紀錄回應唔正常，狀態未知。')}));
    if (record.state === 'failed') parts.push(make(doc, 'p', {role: 'status', class: 'site-coming-failed', text: t(`Build ${record.runNumber} failed. No update is coming from it.`, `第 ${record.runNumber} 次建置失敗，唔會有更新。`)}));
    if (record.state === 'building' || record.state === 'failed') parts.push(...detail());
    root.replaceChildren(...parts);
  }
  function detail() {
    const jobs = record.jobs || [], segments = runSegments(jobs), share = shareDone(segments);
    const facts = make(doc, 'dl', {class: 'site-coming-facts'});
    const fact = (label, value) => { if (value) facts.append(make(doc, 'div', {}, [make(doc, 'dt', {text: label}), make(doc, 'dd', {text: value})])); };
    fact(t('Build', '建置'), record.runNumber ? `#${record.runNumber}` : '');
    fact(t('Started', '開始'), record.startedAt ? clock24(record.startedAt) : '');
    fact(t('Elapsed', '已用時間'), durationText(record.elapsedMs, getLanguage()));
    if (record.estimate?.overrun) fact(t('Estimate', '估計'), t(`Longer than the last ${record.estimate.basedOn} builds`, `比之前 ${record.estimate.basedOn} 次建置更耐`));
    else if (record.estimate) fact(t('Estimate (from recent builds)', '估計（根據最近建置）'), t(`About ${durationText(record.estimate.remainingMs, 'en')} left`, `大約仲有 ${durationText(record.estimate.remainingMs, 'yue')}`));
    else fact(t('Estimate', '估計'), t('No estimate yet', '暫時未有估計'));
    const bar = make(doc, 'div', {class: 'site-coming-segments', role: 'img', 'aria-label': share === null ? t('No steps reported yet', '未有步驟資料') : t(`${share}% of steps finished`, `已完成 ${share}% 步驟`)},
      segments.map(segment => make(doc, 'span', {class: 'site-coming-segment', 'data-state': segment.state, title: segment.label})));
    const list = make(doc, 'ol', {class: 'site-coming-jobs'}, jobs.map(job => {
      const jobShare = shareDone(job.steps);
      return make(doc, 'li', {class: 'site-coming-job', 'data-state': job.state}, [
        make(doc, 'div', {class: 'site-coming-job-head'}, [symbolIcon(doc, STATE_ICONS[job.state] || 'pending'), make(doc, 'h3', {text: job.name}), chip(job.state)]),
        progress(job.state === 'running' && jobShare === null ? null : (jobShare ?? (job.state === 'done' ? 100 : 0)), t(`${job.name} progress`, `${job.name} 進度`)),
        make(doc, 'ol', {class: 'site-coming-steps'}, job.steps.map(step => make(doc, 'li', {'data-state': step.state}, [
          symbolIcon(doc, STATE_ICONS[step.state] || 'pending'), make(doc, 'span', {class: 'site-coming-step-name', text: step.name}), chip(step.state),
          step.logUrl ? make(doc, 'a', {href: step.logUrl, rel: 'noopener', target: '_blank', text: step.state === 'failed' ? t('Open the failing log', '打開出錯記錄') : t('Log', '記錄')}) : null])))]);
    }));
    const consoleBox = make(doc, 'div', {class: 'site-coming-console', role: 'log', 'aria-live': 'off', 'aria-label': t('Live console', '即時主控台'), tabindex: '0'},
      lines.length ? lines.slice(-200).map(line => make(doc, 'div', {class: 'site-coming-line', 'data-state': line.state}, [make(doc, 'time', {text: clock24(line.at)}), make(doc, 'span', {text: ` ${line.text}`}), line.url ? make(doc, 'a', {href: line.url, rel: 'noopener', target: '_blank', text: ' ↗'}) : null]))
        : [make(doc, 'div', {class: 'site-coming-line', text: t('Waiting for the first change…', '等候第一個變化…')})]);
    const consoleNote = make(doc, 'p', {class: 'site-feature-note', text: t('The console lists each change as this page sees it in the public build record. The complete step log streams on GitHub; use the Log links.', '主控台會列出呢頁喺公開建置紀錄見到嘅每個變化。完整步驟記錄喺 GitHub 直播，請用「記錄」連結。')});
    const parts = [facts, bar, list, make(doc, 'h3', {text: t('Live console', '即時主控台')}), consoleBox, consoleNote, chartHost];
    if (errorDetail) parts.splice(3, 0, make(doc, 'p', {class: 'site-coming-failed'}, [make(doc, 'span', {text: t(`First error at line ${errorDetail.line} of the job log: `, `工作記錄第 ${errorDetail.line} 行第一個錯誤：`)}), make(doc, 'code', {text: errorDetail.text})]));
    if (record.contents?.length) parts.unshift(make(doc, 'p', {class: 'site-feature-note', text: t(`This build contains: ${record.contents.join('; ')}`, `呢次建置包括：${record.contents.join('；')}`)}));
    if (record.replacedPrevious) parts.unshift(make(doc, 'p', {class: 'site-feature-note', text: t('A newer build replaced the one shown before.', '有更新嘅建置取代咗之前顯示嗰個。')}));
    if (record.htmlUrl) parts.push(make(doc, 'a', {href: record.htmlUrl, rel: 'noopener', target: '_blank', text: t('Open this build on GitHub', '喺 GitHub 打開呢次建置')}));
    return parts;
  }

  async function readFailingLine(job) {
    // Job logs of a public repository can be read anonymously once the job has finished; when the browser cannot
    // reach them the step link stays the way to the log.
    try {
      const response = await fetchImpl(`https://api.github.com/repos/${PROJECT}/actions/jobs/${job.id}/logs`, {credentials: 'omit', referrerPolicy: 'no-referrer'});
      if (!response.ok) return null;
      const text = (await response.text()).slice(0, 8 * 1024 * 1024);
      const line = firstErrorLine(text);
      return line ? {line, text: text.split(/\r?\n/)[line - 1].replace(/^\S+\s+##\[error\]/, '').slice(0, 300)} : null;
    } catch { return null; }
  }

  async function read(manual = false) {
    if (reading || destroyed) return;
    if (!manual && doc.hidden) { schedule(); return; }
    reading = true; render();
    const next = await readBuild({getJson, currentSourceCommit, clock, previousRunId: record?.runId ?? null});
    reading = false;
    if (destroyed) return;
    const seenAt = clock();
    if (next.jobs) {
      lines.push(...consoleLines(record?.runId === next.runId ? record : null, next, seenAt));
      const share = shareDone(runSegments(next.jobs));
      if (share !== null) { if (!chart) chart = createLiveChart(chartHost, {title: {en: 'Steps finished in this build', yue: '今次建置已完成步驟'}, unit: '%', format: value => String(Math.round(value)), getLanguage, staleAfterMs: pollMs * 2 + 30000}); chart.push(seenAt, share); }
      if (next.state === 'failed' && !errorDetail) { const failing = next.jobs.find(job => job.state === 'failed'); if (failing) errorDetail = await readFailingLine(failing); }
    }
    if (record?.runId !== next.runId) previous = record;
    record = next;
    render();
    schedule();
  }
  function schedule() { win.clearTimeout(timer); if (!destroyed) timer = win.setTimeout(() => read(false), record?.state === 'building' ? pollMs : pollMs * 3); }
  const visibility = () => { if (!doc.hidden && record?.state === 'building') read(false); };
  doc.addEventListener('visibilitychange', visibility);
  render();
  read(false);
  return {
    read, get record() { return record; }, get previous() { return previous; },
    refreshLanguage() { render(); chart?.refreshLanguage(); },
    destroy() { destroyed = true; win.clearTimeout(timer); doc.removeEventListener('visibilitychange', visibility); chart?.destroy(); root.remove(); },
  };
}
