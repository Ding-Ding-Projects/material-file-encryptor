// The big status panel on the Docker Hub backup page: a drawn scene and the facts, for the stage the backup is really in
// (empty, running, done, failed). The scene and the buttons are built once per stage and then only patched, so a
// travelling part or the moving wave is never restarted by a status refresh. Nothing is invented: every sentence comes
// from the stage model, and a button exists only when the page can really do what it says.
// The page forbids inline styles, so geometry comes from SVG attributes and CSSOM setProperty. Motion is plain CSS in
// backup-stage.css, on the shared motion tokens, and stops with reduced motion, the master switch and Low stimulation.
import { localized } from '../../../shared/surface/localization.js';
import { icon } from '../../icons.js';
import { STAGE_COPY } from './backup-stage-copy.js';
import { wavePath, rayPaths, WAVE_WIDTH } from './backup-stage-model.js';

const NS = 'http://www.w3.org/2000/svg';
const ARC = 'M96 170Q300 -20 504 170';
const PARTS = [['M-9 -9h18v18h-18z', 'sq'], ['M0 -11L11 8H-11z', 'tri'], ['M-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0', 'dot'], ['M0 -10L3 -3L10 -3L4.5 2L6.5 9L0 5L-6.5 9L-4.5 2L-10 -3L-3 -3z', 'star']];
const STEP_TITLES = { uploading: 'runningUploading', verifying: 'runningVerifying', packing: 'runningPreparing', preparing: 'runningPreparing', discovering: 'runningDiscovering', applying: 'runningApplying', 'waiting-drive': 'runningWaiting', downloading: 'runningReading', restoring: 'runningReading' };
const EMPTY_KEYS = { 'signed-out': 'emptySignedOut', notice: 'emptyNotice', off: 'emptyOff', nothing: 'emptyNothing', unreadable: 'emptyUnreadable' };
const svgNode = (doc, tag, attrs = {}) => { const node = doc.createElementNS(NS, tag); for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value)); return node; };
const setStyle = (node, name, value) => { try { node.style?.setProperty?.(name, value); } catch { /* a document without CSSOM */ } };
const lobe = (cx, cy, r, lobes, depth = 0.08, steps = 64) => `M${Array.from({ length: steps }, (_unused, i) => { const a = i / steps * Math.PI * 2, k = r * (1 + depth * Math.cos(lobes * a)); return `${Math.round((cx + k * Math.cos(a)) * 10) / 10} ${Math.round((cy + k * Math.sin(a)) * 10) / 10}`; }).join('L')}Z`;
const DRIVE = 'M-24 8v-14a6 6 0 0 1 6-6h36a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6h-36a6 6 0 0 1-6-6zM-24 -2h48M14 5h.01M-16 5h20';
const CLOUD_UP = 'M-22 12a14 14 0 0 1-2-28 20 20 0 0 1 39-1 14 14 0 0 1-1 29zM-1 8v-22m0 0l-9 9m9-9l9 9';

/** One scene per stage, as an SVG. Decoration only: the words beside it say what is going on. */
function scene(doc, kind, label) {
  const svg = svgNode(doc, 'svg', { class: 'stage-scene', viewBox: '0 0 600 260', preserveAspectRatio: 'xMidYMid meet', role: 'img', 'aria-label': label });
  const add = (tag, attrs, parent = svg) => { const node = svgNode(doc, tag, attrs); parent.append(node); return node; };
  if (kind === 'running') {
    add('path', { class: 'scene-road', d: ARC });
    PARTS.forEach(([d, shape], index) => { const part = add('path', { class: `scene-part ${shape}`, d }); setStyle(part, 'offset-path', `path('${ARC}')`); setStyle(part, 'animation-delay', `${index * 0.62}s`); });
    add('path', { class: 'scene-island from', d: lobe(96, 178, 56, 8) });
    add('path', { class: 'scene-island to', d: lobe(504, 178, 56, 7) });
    const a = add('g', { class: 'scene-glyph', transform: 'translate(96 178)' }); add('path', { d: DRIVE }, a);
    const b = add('g', { class: 'scene-glyph', transform: 'translate(504 178)' }); add('path', { d: CLOUD_UP }, b);
  } else if (kind === 'paused') {
    add('path', { class: 'scene-ground', d: 'M60 214h480' });
    add('path', { class: 'scene-island from', d: lobe(150, 170, 52, 8) });
    add('path', { class: 'scene-island to', d: lobe(430, 176, 40, 7) });
    const a = add('g', { class: 'scene-glyph', transform: 'translate(150 170)' }); add('path', { d: DRIVE }, a);
    const b = add('g', { class: 'scene-glyph', transform: 'translate(430 176)' }); add('path', { d: CLOUD_UP }, b);
    add('path', { class: 'scene-pause', d: 'M286 82v72M314 82v72' });
  } else if (kind === 'done') {
    rayPaths().forEach((d, index) => { const ray = add('path', { class: 'scene-ray', d }); setStyle(ray, 'animation-delay', `${index * 40}ms`); });
    add('path', { class: 'scene-island seal', d: lobe(300, 130, 78, 12, 0.07) });
    add('path', { class: 'scene-tick', d: 'M268 132l22 22 46-50', pathLength: '1' });
  } else if (kind === 'failed') {
    add('path', { class: 'scene-road broken', d: 'M96 170Q200 72 280 74M340 78Q430 100 504 170' });
    add('path', { class: 'scene-island from', d: lobe(96, 178, 56, 8) });
    add('path', { class: 'scene-island to broken', d: lobe(504, 178, 56, 7) });
    add('path', { class: 'scene-chunk', d: 'M296 186l34 16-16 34-34-16z' });
    add('path', { class: 'scene-cross', d: 'M296 64l22 26M318 64l-22 26' });
    const a = add('g', { class: 'scene-glyph', transform: 'translate(96 178)' }); add('path', { d: DRIVE }, a);
    const b = add('g', { class: 'scene-glyph', transform: 'translate(504 178)' }); add('path', { d: CLOUD_UP }, b);
  } else {
    add('path', { class: 'scene-ground', d: 'M60 214h480' });
    add('path', { class: 'scene-cloud float', d: 'M330 100a26 26 0 0 1-2-52 36 36 0 0 1 70-3 27 27 0 0 1-3 55z' });
    add('path', { class: 'scene-cloud float late', d: 'M450 70a18 18 0 0 1-1-36 25 25 0 0 1 49-2 19 19 0 0 1-2 38z' });
    add('path', { class: 'scene-island from', d: lobe(150, 170, 52, 8) });
    const a = add('g', { class: 'scene-glyph', transform: 'translate(150 170)' }); add('path', { d: DRIVE }, a);
    add('path', { class: 'scene-island to', d: lobe(430, 176, 40, 7) });
    const b = add('g', { class: 'scene-glyph', transform: 'translate(430 176)' }); add('path', { d: CLOUD_UP }, b);
  }
  return svg;
}

export function createBackupStage(doc) {
  const root = doc.createElement('section');
  root.className = 'hub-stage';
  root.setAttribute('aria-live', 'polite');
  const say = doc.createElement('div'); say.className = 'stage-say';
  const art = doc.createElement('div'); art.className = 'stage-art';
  root.append(say, art);
  let built = '', parts = {}, context = null;

  const node = (tag, className, textContent) => { const item = doc.createElement(tag); if (className) item.className = className; if (textContent !== undefined) item.textContent = textContent; return item; };
  const T = (key, values = {}) => Object.entries(values).reduce((value, [name, item]) => value.replaceAll(`{${name}}`, String(item)), localized({ en: STAGE_COPY[key][0], yue: STAGE_COPY[key][1] }, context.language));
  const button = (variant, name, label, action) => {
    const item = node('button', `hub-btn ${variant}`); item.type = 'button';
    const glyph = node('span', 'hub-icon'); glyph.dataset.icon = name; glyph.append(icon(name, {filled: true}));
    item.append(glyph, node('span', 'label', label));
    item.addEventListener('click', () => { try { action(); } catch { /* an action failing never breaks the panel */ } });
    return item;
  };

  function build(stage) {
    parts = {};
    const title = node('h2', 'stage-title'), body = node('p', 'stage-text');
    parts.title = title; parts.body = body;
    const children = [title, body];
    if (stage.kind === 'running' || stage.kind === 'paused') {
      const track = node('div', 'stage-bar'); track.setAttribute('role', 'progressbar'); track.setAttribute('aria-valuemin', '0'); track.setAttribute('aria-valuemax', '100');
      const fill = node('span', 'stage-fill');
      const wave = svgNode(doc, 'svg', { class: 'stage-wave', viewBox: `0 0 ${WAVE_WIDTH} 14`, 'aria-hidden': 'true' });
      wave.append(svgNode(doc, 'path', { d: wavePath() }));
      fill.append(wave); track.append(fill);
      parts.track = track; parts.fill = fill; parts.num = node('p', 'stage-num');
      children.push(track, parts.num);
    }
    if (stage.kind === 'failed') { parts.safe = node('p', 'stage-num'); children.push(parts.safe); }
    if (stage.kind === 'done') { parts.count = node('p', 'stage-num'); children.push(parts.count); }
    parts.actions = node('div', 'stage-actions'); children.push(parts.actions);
    say.replaceChildren(...children);
    art.replaceChildren(scene(doc, stage.kind, ''));
    parts.scene = art.firstChild;
  }

  function actionsFor(stage) {
    const a = context.actions || {};
    const out = [];
    if (stage.kind === 'running') {
      if (typeof a.pause === 'function') out.push(button('filled', 'pause', T('actionPause'), () => a.pause(stage.sessionId)));
      if (stage.cancelable && typeof a.cancel === 'function') out.push(button('outlined', 'close', T('actionCancel'), () => a.cancel(stage.sessionId)));
    }
    if (stage.reason === 'cancelled') {
      if (typeof a.retry === 'function') out.push(button('filled', 'play', T('actionContinue'), () => a.retry(stage.sessionId)));
    } else if (stage.kind === 'paused') {
      if (typeof a.resume === 'function') out.push(button('filled', 'play', T('actionResume'), () => a.resume(stage.sessionId)));
      if (typeof a.cancel === 'function') out.push(button('outlined', 'close', T('actionCancel'), () => a.cancel(stage.sessionId)));
    }
    if (stage.kind === 'failed') {
      if (typeof a.retry === 'function') out.push(button('filled', 'cloud_upload', T('actionRetry'), () => a.retry(stage.sessionId)));
      if (typeof a.details === 'function') out.push(button('outlined', 'search', T('actionDetails'), () => a.details(stage.sessionId)));
    }
    if (stage.kind === 'empty' && (stage.reason === 'signed-out' || stage.reason === 'off') && typeof a.settings === 'function') out.push(button('filled', 'settings', T('actionSettings'), () => a.settings()));
    if (stage.kind === 'empty' && stage.reason === 'nothing' && typeof a.backupAll === 'function') out.push(button('filled', 'cloud_upload', T('actionBackupAll'), () => a.backupAll()));
    if (stage.kind === 'done' && typeof a.restore === 'function') out.push(button('outlined', 'export', T('actionRestore'), () => a.restore()));
    return out;
  }

  function patch(stage) {
    const unit = key => T(key === 'commits' ? 'unitCommits' : key === 'parts' ? 'unitParts' : 'unitFiles');
    if (stage.kind === 'loading') { parts.title.textContent = T('loadingTitle'); parts.body.textContent = ''; return; }
    if (stage.kind === 'empty') {
      const key = EMPTY_KEYS[stage.reason] || 'emptyNothing';
      parts.title.textContent = T(key + 'Title'); parts.body.textContent = T(key + 'Text'); return;
    }
    if (stage.kind === 'waiting') { parts.title.textContent = T('waitingTitle'); parts.body.textContent = T('waitingText'); return; }
    if (stage.kind === 'running') {
      parts.title.textContent = T(STEP_TITLES[stage.step] || 'runningUploading');
      parts.body.textContent = stage.repository ? T('runningText', { name: stage.name, repository: stage.repository }) : T('runningTextNoRepository', { name: stage.name });
      const percent = stage.percent;
      parts.track.setAttribute('aria-label', T('progressLabel', { name: stage.name }));
      if (percent === null) { parts.track.removeAttribute('aria-valuenow'); parts.track.dataset.indeterminate = 'true'; setStyle(parts.fill, 'width', '100%'); }
      else { parts.track.setAttribute('aria-valuenow', String(percent)); delete parts.track.dataset.indeterminate; setStyle(parts.fill, 'width', `${percent}%`); }
      const pieces = [];
      if (stage.done !== null && stage.total !== null) pieces.push(T('numCount', { done: stage.done, total: stage.total, unit: unit(stage.unit) }));
      if (percent !== null) pieces.push(T('numPercent', { percent }));
      if (stage.bytesDone !== null && stage.bytesTotal !== null && context.bytesText) pieces.push(`${context.bytesText(stage.bytesDone)} / ${context.bytesText(stage.bytesTotal)}`);
      if (Number.isFinite(stage.snapshotBytes) && Number.isFinite(stage.snapshotFiles) && (stage.snapshotBytes !== stage.bytesTotal || stage.snapshotFiles !== stage.total) && context.bytesText) pieces.push(T('numSnapshot', { bytes: context.bytesText(stage.snapshotBytes), files: stage.snapshotFiles }));
      if (Number.isFinite(stage.rate) && context.bytesText) pieces.push(T('numSpeed', { speed: `${context.bytesText(Math.round(stage.rate))}/s` }));
      if (Number.isFinite(stage.elapsedMs) && context.formatDuration) pieces.push(T('numElapsed', { time: context.formatDuration(stage.elapsedMs) }));
      let line = pieces.join(', ');
      if (stage.remainingMs !== null && (context.formatDurationLong || context.formatDuration)) line += (line ? '. ' : '') + T('numLeft', { time: (context.formatDurationLong || context.formatDuration)(stage.remainingMs) });
      parts.num.textContent = line;
      return;
    }
    if (stage.kind === 'paused') {
      const cancelled = stage.reason === 'cancelled';
      parts.title.textContent = T(cancelled ? 'cancelledTitle' : 'pausedTitle');
      parts.body.textContent = T(cancelled ? 'cancelledText' : stage.repository ? 'pausedText' : 'pausedTextNoRepository', { name: stage.name, repository: stage.repository });
      const percent = stage.percent;
      parts.track.hidden = cancelled && percent === null;
      parts.track.setAttribute('aria-label', T('progressLabel', { name: stage.name }));
      if (percent === null) { parts.track.removeAttribute('aria-valuenow'); parts.track.dataset.indeterminate = 'true'; setStyle(parts.fill, 'width', '100%'); }
      else { parts.track.setAttribute('aria-valuenow', String(percent)); delete parts.track.dataset.indeterminate; setStyle(parts.fill, 'width', `${percent}%`); }
      const pieces = cancelled && STEP_TITLES[stage.step] ? [T('stoppedAt', { step: T(STEP_TITLES[stage.step]) })] : [];
      if (stage.done !== null && stage.total !== null) pieces.push(T('numCount', { done: stage.done, total: stage.total, unit: unit(stage.unit) }));
      if (percent !== null) pieces.push(T('numPercent', { percent }));
      if (stage.bytesDone !== null && stage.bytesTotal !== null && context.bytesText) pieces.push(`${context.bytesText(stage.bytesDone)} / ${context.bytesText(stage.bytesTotal)}`);
      if (Number.isFinite(stage.snapshotBytes) && Number.isFinite(stage.snapshotFiles) && (stage.snapshotBytes !== stage.bytesTotal || stage.snapshotFiles !== stage.total) && context.bytesText) pieces.push(T('numSnapshot', { bytes: context.bytesText(stage.snapshotBytes), files: stage.snapshotFiles }));
      if (Number.isFinite(stage.rate) && context.bytesText) pieces.push(T('numSpeed', { speed: `${context.bytesText(Math.round(stage.rate))}/s` }));
      if (Number.isFinite(stage.elapsedMs) && context.formatDuration) pieces.push(T('numElapsed', { time: context.formatDuration(stage.elapsedMs) }));
      parts.num.textContent = pieces.join(', ');
      return;
    }
    if (stage.kind === 'failed') {
      parts.title.textContent = stage.count > 1 ? T('failedTitleMany', { count: stage.count }) : T('failedTitle');
      parts.body.textContent = stage.error ? T('failedText', { name: stage.name, error: stage.error }) : T('failedTextNoReason', { name: stage.name });
      parts.safe.textContent = [stage.sentBeforeStop ? T('failedSent', { done: stage.sentBeforeStop.done, total: stage.sentBeforeStop.total, unit: unit(stage.sentBeforeStop.unit) }) : '', T('failedSafe')].filter(Boolean).join(' ');
      return;
    }
    parts.title.textContent = stage.upToDate === stage.drives ? T('doneAllTitle') : T('doneSomeTitle');
    parts.body.textContent = T('doneText', { name: stage.name, ago: context.when ? context.when(stage.lastBackup) : '' });
    parts.count.textContent = T('doneCount', { ok: stage.upToDate, count: stage.drives });
  }

  return {
    element: root,
    /** Draws the stage. `ctx`: { language, when(iso), bytesText(n), formatDuration(ms), actions: { cancel, retry, details, settings, backupAll, restore } }. */
    update(stage, ctx) {
      context = ctx;
      const key = `${stage.kind}:${stage.reason || ''}:${ctx.language}`;
      const actionKey = Object.keys(ctx.actions || {}).filter(name => typeof ctx.actions[name] === 'function').sort().join(',') + (stage.cancelable ? ':c' : '') + (stage.sessionId || '');
      if (key !== built) { built = key; build(stage); parts.actionKey = ''; }
      root.dataset.stage = stage.kind; root.dataset.reason = stage.reason || '';
      parts.scene.setAttribute('aria-label', T('sceneLabel' + ({ running: 'Running', paused: 'Paused', done: 'Done', failed: 'Failed' }[stage.kind] || 'Empty')));
      if (parts.actionKey !== actionKey) { parts.actionKey = actionKey; parts.actions.replaceChildren(...actionsFor(stage)); }
      patch(stage);
      root.setAttribute('aria-label', parts.title.textContent);
    },
    destroy() { root.remove(); }
  };
}
