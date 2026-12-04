// Draws the rich build detail beside "Update coming soon": the whole-run segmented bar, live counts, every job and step
// with its own icon, state chip, times and progress bar, the failure list linked to exact log lines, and the live
// console. It reads only; the one outward action is opening GitHub's own page for a job or a log line.
import { symbol } from '../../material-symbols.js';
import { parseAnsi, classifyLine, createLineMatcher, createFollowState, newLineCount } from './console-model.js';

const glyph = (doc, name, className = 'rd-symbol') => { if (!name) return []; try { if (typeof doc?.createElementNS !== 'function') return []; return [symbol(name, { filled: true, className, doc })]; } catch { return []; } };
const motionOff = doc => { try { const root = doc?.documentElement; return root?.dataset?.motion === 'off' || root?.dataset?.motion === 'reduced' || root?.dataset?.lowStimulation === 'true' || Boolean(doc?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches); } catch { return false; } };

export const RUN_DETAIL_STYLE = `
.rd{display:grid;gap:12px;color:var(--md-sys-color-on-surface)}
.rd[hidden]{display:none}
.rd h3{margin:0;font-size:1rem;font-weight:600}
.rd .rd-card{display:grid;gap:10px;padding:18px 20px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container);animation:rd-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}
.rd .rd-segments{display:flex;gap:3px;block-size:12px;border-radius:var(--shape-corner-full,999px);overflow:hidden}
.rd .rd-segment{flex:1 1 0;min-inline-size:4px;background:var(--md-sys-color-surface-container-highest);transition:background-color var(--motion-medium,400ms) var(--motion-emphasized)}
.rd .rd-segment[data-state=done]{background:var(--md-sys-color-primary)}
.rd .rd-segment[data-state=running]{background:linear-gradient(90deg,var(--md-sys-color-primary) 0 40%,var(--md-sys-color-primary-container) 40% 100%);background-size:200% 100%;animation:rd-wave calc(var(--motion-medium,400ms)*4) linear infinite}
.rd .rd-segment[data-state=failed]{background:var(--md-sys-color-error)}
.rd .rd-segment[data-state=skipped]{background:var(--md-sys-color-outline-variant)}
.rd .rd-counts{margin:0;font-size:.875rem;color:var(--md-sys-color-on-surface-variant);font-variant-numeric:tabular-nums}
.rd details{border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container-low);transition:border-radius var(--motion-medium,400ms) var(--motion-spring)}
.rd details[open]{border-radius:var(--shape-corner-extra-large,28px)}
.rd summary{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 12px;align-items:center;padding:10px 14px;min-block-size:48px;cursor:pointer;list-style:none;border-radius:inherit}
.rd summary::-webkit-details-marker{display:none}
.rd summary:focus-visible,.rd a:focus-visible,.rd .rd-console:focus-visible{outline:3px solid var(--md-sys-color-secondary);outline-offset:2px}
.rd .rd-mark{display:grid;place-items:center;inline-size:32px;block-size:32px;border-radius:var(--shape-corner-medium,12px);background:var(--md-sys-color-surface-container-highest)}
.rd [data-state=done]>.rd-mark,.rd [data-state=done]>summary>.rd-mark{background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container)}
.rd [data-state=failed]>.rd-mark,.rd [data-state=failed]>summary>.rd-mark{background:var(--md-sys-color-error-container);color:var(--md-sys-color-on-error-container)}
.rd [data-state=running]>.rd-mark,.rd [data-state=running]>summary>.rd-mark{border-radius:var(--shape-corner-full,999px);background:var(--md-sys-color-primary);box-shadow:inset 0 0 0 8px var(--md-sys-color-primary-container)}
.rd .rd-symbol{inline-size:20px;block-size:20px;fill:currentColor}
.rd .rd-name{min-inline-size:0;overflow-wrap:anywhere;font-weight:500}
.rd .rd-chip{padding:2px 10px;border-radius:var(--shape-corner-small,8px);background:var(--md-sys-color-surface-container-highest);font-size:.75rem;font-weight:600;white-space:nowrap}
.rd [data-state=failed] .rd-chip{background:var(--md-sys-color-error);color:var(--md-sys-color-on-error)}
.rd [data-state=running] .rd-chip{background:var(--md-sys-color-primary);color:var(--md-sys-color-on-primary)}
.rd .rd-meta{grid-column:2/-1;display:flex;flex-wrap:wrap;gap:4px 14px;font-size:.8125rem;color:var(--md-sys-color-on-surface-variant);font-variant-numeric:tabular-nums}
.rd .rd-meta a{color:var(--md-sys-color-primary)}
.rd .rd-bar{grid-column:2/-1;--md-linear-progress-track-shape:var(--shape-corner-full,999px);--md-linear-progress-track-height:6px;--md-linear-progress-active-indicator-height:6px}
.rd ol{display:grid;gap:6px;margin:0;padding:0 14px 14px;list-style:none}
.rd li.rd-step{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:4px 10px;align-items:center;min-block-size:40px}
.rd li.rd-step .rd-mark{inline-size:28px;block-size:28px}
.rd li.rd-step .rd-meta,.rd li.rd-step .rd-bar{grid-column:2/-1}
.rd .rd-problem[data-level=error]>summary>.rd-mark{background:var(--md-sys-color-error-container);color:var(--md-sys-color-on-error-container)}
.rd .rd-problem[data-level=warning]>summary>.rd-mark{background:var(--md-sys-color-tertiary-container);color:var(--md-sys-color-on-tertiary-container)}
.rd .rd-problem[data-first=true]{outline:2px solid var(--md-sys-color-error);outline-offset:-2px}
.rd .rd-excerpt,.rd .rd-console{margin:0;font-family:var(--mfe-mono-font,ui-monospace,'Cascadia Mono',Consolas,monospace);font-size:.8125rem;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
.rd .rd-excerpt{padding:0 14px 14px}
.rd .rd-console-frame{display:grid;gap:8px}
.rd .rd-console-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.rd .rd-console-bar mfe-search{flex:1 1 220px;min-inline-size:0}
.rd .rd-console-bar>md-outlined-button,.rd .rd-console-bar>md-filled-tonal-button{min-block-size:40px}
.rd .rd-console{max-block-size:360px;overflow:auto;padding:12px 14px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-inverse-surface);color:var(--md-sys-color-inverse-on-surface);scroll-behavior:smooth}
.rd .rd-line{display:grid;grid-template-columns:5ch 9ch minmax(0,1fr);gap:8px}
.rd .rd-line[hidden]{display:none}
.rd .rd-gutter{color:color-mix(in srgb,var(--md-sys-color-inverse-on-surface) 55%,transparent);text-align:end;user-select:none}
.rd .rd-line[data-kind=group]{font-weight:700}
.rd .rd-line[data-kind=error]{background:color-mix(in srgb,var(--md-sys-color-error) 30%,transparent)}
.rd .rd-line[data-kind=warning]{background:color-mix(in srgb,var(--md-sys-color-tertiary) 30%,transparent)}
.rd .rd-line[data-kind=debug]{opacity:.7}
.rd .rd-line[data-focus=true]{outline:2px solid var(--md-sys-color-inverse-primary)}
.rd .fg-black{color:#5c5f66}.rd .fg-red{color:#ff8a80}.rd .fg-green{color:#9ee493}.rd .fg-yellow{color:#ffe082}.rd .fg-blue{color:#90caf9}.rd .fg-magenta{color:#f48fb1}.rd .fg-cyan{color:#80deea}.rd .fg-white{color:#eceff1}
.rd .fg-bright-black{color:#9aa0a6}.rd .fg-bright-red{color:#ffab91}.rd .fg-bright-green{color:#ccff90}.rd .fg-bright-yellow{color:#ffff8d}.rd .fg-bright-blue{color:#82b1ff}.rd .fg-bright-magenta{color:#ea80fc}.rd .fg-bright-cyan{color:#a7ffeb}.rd .fg-bright-white{color:#fff}
.rd [class*=bg-]{border-radius:2px}.rd .bg-red{background:#7f1d1d}.rd .bg-green{background:#14532d}.rd .bg-yellow{background:#713f12}.rd .bg-blue{background:#1e3a8a}
.rd .bold{font-weight:700}.rd .dim{opacity:.7}.rd .italic{font-style:italic}.rd .underline{text-decoration:underline}
.rd .rd-note{margin:0;font-size:.875rem;color:var(--md-sys-color-on-surface-variant)}
@keyframes rd-rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes rd-wave{from{background-position:100% 0}to{background-position:-100% 0}}
@media (prefers-reduced-motion:reduce){.rd,.rd *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
:host-context(html[data-motion=off]) .rd *,:host-context(html[data-motion=reduced]) .rd *,:host-context(html[data-low-stimulation=true]) .rd *{animation:none!important;transition:none!important;scroll-behavior:auto!important}
@media (forced-colors:active){.rd .rd-card,.rd details,.rd .rd-console{border:1px solid CanvasText}.rd .rd-segment{border:1px solid CanvasText}}`;

function progressBar(element, progress, label) {
  const bar = element('md-linear-progress', { class: 'rd-bar' });
  bar.indeterminate = progress.indeterminate === true;
  if (!bar.indeterminate) bar.value = progress.value;
  bar.setAttribute?.('aria-label', label);
  return bar;
}

/**
 * @param host the element the detail owns
 * @param detail the model from createRunDetailModel(), or null to remove the detail
 * @param options.element the shared element() helper
 * @param options.t the panel's localizer
 * @param options.onShowStep called with {jobId, step, job} when the person asks to see a step in the console
 * @param options.consoleHost an existing console host to keep (created when absent)
 * @returns the console host inside the detail, or null
 */
export function renderRunDetail(host, detail, { element, t, onShowStep = () => {}, consoleHost: keptConsole = null }) {
  if (!detail) { host.hidden = true; host.replaceChildren(); return null; }
  host.hidden = false;
  const doc = host.ownerDocument || globalThis.document;
  const nodes = [];
  if (detail.segments.length) {
    const bar = element('div', { class: 'rd-segments', role: 'img', 'data-appearance-id': 'update-run-segments' }, detail.segments.map(segment => { const part = element('span', { class: 'rd-segment', title: segment.label }); part.dataset.state = segment.state; return part; }));
    bar.setAttribute?.('aria-label', `${t('wholeRun')}: ${detail.segments.map(segment => segment.label).join(', ')}`);
    nodes.push(element('section', { class: 'rd-card', 'data-appearance-id': 'update-run-whole' }, [element('h3', { text: t('wholeRun') }), bar, element('p', { class: 'rd-counts', text: detail.counts })]));
  }
  if (detail.jobs.length) {
    const rows = detail.jobs.map(job => {
      const meta = [];
      if (job.started) meta.push(element('span', { text: `${t('comingStarted')} ${job.started}` }));
      if (job.duration) meta.push(element('span', { text: `${t('jobDuration')} ${job.duration}` }));
      if (job.runner) meta.push(element('span', { text: `${t('runner')} ${job.runner}` }));
      if (job.url) meta.push(element('a', { href: job.url, target: '_blank', rel: 'noopener noreferrer', text: t('openJob') }));
      const summary = element('summary', {}, [element('span', { class: 'rd-mark', 'aria-hidden': 'true' }, glyph(doc, job.symbol)), element('span', { class: 'rd-name', text: job.name }), element('span', { class: 'rd-chip', text: job.chip }),
        element('span', { class: 'rd-meta' }, meta), progressBar(element, job.progress, `${job.name}: ${job.chip}`)]);
      const steps = element('ol', { 'aria-label': job.name }, job.steps.map(step => {
        const meta2 = [];
        if (step.started) meta2.push(element('span', { text: step.started }));
        if (step.duration) meta2.push(element('span', { text: step.duration }));
        const parts = [element('span', { class: 'rd-mark', 'aria-hidden': 'true' }, glyph(doc, step.symbol)), element('span', { class: 'rd-name', text: step.name }), element('span', { class: 'rd-chip', text: step.chip })];
        if (step.console) parts.push(element('md-icon-button', { 'aria-label': `${t('showStepLog')}: ${step.name}`, title: t('showStepLog'), onclick: () => onShowStep({ jobId: job.id, step: step.number, job: job.name }) }, glyph(doc, 'search', 'rd-symbol')));
        else parts.push(element('span'));
        parts.push(element('span', { class: 'rd-meta' }, meta2), progressBar(element, step.progress, `${step.name}: ${step.chip}`));
        const row = element('li', { class: 'rd-step' }, parts); row.dataset.state = step.state; return row;
      }));
      const box = element('details', { class: 'rd-job', 'data-appearance-id': `update-run-job-${job.id}` }, [summary, steps]);
      box.dataset.state = job.state; if (job.state === 'running' || job.state === 'failed') box.open = true;
      return box;
    });
    nodes.push(element('section', { class: 'rd-card', 'data-appearance-id': 'update-run-jobs' }, [element('h3', { text: t('jobsTitle') }), ...rows]));
  }
  const problems = detail.problems.map(item => {
    const summaryParts = [element('span', { class: 'rd-mark', 'aria-hidden': 'true' }, glyph(doc, item.symbol)), element('span', { class: 'rd-name', text: item.message }), element('span', { class: 'rd-chip', text: t(`level-${item.level}`) })];
    const meta = [];
    if (item.first) meta.push(element('strong', { text: t('problemFirst') }));
    if (item.where) meta.push(element('span', { text: item.where }));
    if (item.file) meta.push(element('span', { text: item.file }));
    if (item.time) meta.push(element('span', { text: item.time }));
    if (item.url) meta.push(element('a', { href: item.url, target: '_blank', rel: 'noopener noreferrer', text: t('problemOpen') }));
    summaryParts.push(element('span', { class: 'rd-meta' }, meta));
    const box = element('details', { class: 'rd-problem' }, [element('summary', {}, summaryParts), element('pre', { class: 'rd-excerpt', 'aria-label': t('problemExcerpt'), text: item.excerpt.join('\n') })]);
    box.dataset.level = item.level; box.dataset.first = String(item.first);
    return box;
  });
  const problemsCard = element('section', { class: 'rd-card', 'data-appearance-id': 'update-run-problems' }, [element('h3', { text: t('problemsTitle') }), ...(problems.length ? problems : [element('p', { class: 'rd-note', text: detail.problemsEmpty })])]);
  // A failed run leads with its failure list, because that is where the reader needs to start.
  if (detail.leading) nodes.unshift(problemsCard); else nodes.push(problemsCard);
  // The console host is kept across redraws so a running stream, its scroll position and its search are not lost.
  const consoleHost = keptConsole || element('section', { class: 'rd-card rd-console-frame', 'data-appearance-id': 'update-run-console' });
  nodes.push(consoleHost);
  host.replaceChildren(...nodes);
  return consoleHost;
}

/**
 * Runs the live console inside `host`: polls `read({jobId, step})` at a bounded interval while a job is targeted, renders
 * lines with ANSI colours and GitHub markers, follows new lines until the reader scrolls up, searches through the shared
 * search field, copies the visible text and jumps to the first failure. A delayed, truncated or unavailable log is said
 * in words. With motion off the frame still updates, without smooth scrolling.
 */
export function createConsoleController(host, { element, t, read, pollMs = 20_000, setTimer = setInterval, clearTimer = clearInterval, clipboard = globalThis.navigator?.clipboard }) {
  const doc = host.ownerDocument || globalThis.document;
  const follow = createFollowState();
  let target = null, frame = null, matcher = createLineMatcher(), timer = null, disposed = false, busy = false, focusFirst = false;
  const title = element('h3', { text: t('consoleTitle') });
  const forJob = element('p', { class: 'rd-note' });
  const stateNote = element('p', { class: 'rd-note', role: 'status', 'aria-live': 'polite' });
  const search = element('mfe-search', { scope: 'update-console', 'data-compact': '' });
  search.setAttribute?.('label', t('consoleSearch'));
  search.addEventListener?.('search-change', event => { matcher = createLineMatcher(event.detail || {}); draw(); });
  const followButton = element('md-filled-tonal-button', { text: t('consoleFollow'), onclick: () => { follow.follow(); draw(); scrollEnd(); } });
  const jumpToFirst = () => { focusFirst = true; follow.pause(); draw(); };
  const jump = element('md-outlined-button', { text: t('consoleJump'), onclick: jumpToFirst });
  const copy = element('md-outlined-button', { text: t('consoleCopy'), onclick: async () => { const text = visibleLines().map(line => line.text).join('\n'); try { await clipboard?.writeText?.(text); stateNote.textContent = t('consoleCopied').replace('{count}', String(visibleLines().length)); } catch { /* the console keeps its text */ } } });
  const bar = element('div', { class: 'rd-console-bar', role: 'toolbar', 'aria-label': t('consoleTitle') }, [search, followButton, jump, copy]);
  const log = element('div', { class: 'rd-console', role: 'log', tabindex: '0', 'aria-live': 'off', 'aria-label': t('consoleTitle') });
  log.addEventListener?.('scroll', () => { const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 8; follow.scrolled(atBottom); syncFollow(); });
  const pausedNote = element('p', { class: 'rd-note' });
  host.replaceChildren(title, forJob, bar, log, pausedNote, stateNote);

  const visibleLines = () => (frame?.lines || []).filter(line => matcher.test(classifyLine(line.text).text));
  function syncFollow() { pausedNote.textContent = follow.following ? '' : t('consolePaused').replace('{count}', String(follow.unseen)); followButton.disabled = follow.following; }
  function scrollEnd() { try { log.scrollTop = log.scrollHeight; } catch { /* no layout in tests */ } }
  function draw() {
    forJob.textContent = target ? t('consoleFor').replace('{job}', target.job || '') : '';
    if (!target) { stateNote.textContent = t('console-none'); log.replaceChildren(); jump.disabled = true; copy.disabled = true; syncFollow(); return; }
    const words = { live: 'console-live', truncated: 'console-truncated', delayed: 'console-delayed', unavailable: frame?.reason === 'LOG_SIGN_IN_REQUIRED' ? 'console-sign-in' : 'console-unavailable' };
    const parts = [frame ? t(words[frame.state] || 'console-unavailable') : ''];
    if (frame?.fetchedAt) { const at = new Date(frame.fetchedAt); if (!Number.isNaN(at.getTime())) parts.push(t('consoleUpdated').replace('{time}', `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}:${String(at.getSeconds()).padStart(2, '0')}`)); }
    if (matcher.error) parts.push(t('consoleBadPattern').replace('{error}', matcher.error));
    else if (matcher.active) parts.push(t('consoleMatches').replace('{count}', String(visibleLines().length)));
    if (motionOff(doc)) parts.push(t('consoleStill'));
    stateNote.textContent = parts.filter(Boolean).join(' ');
    const lines = frame?.lines || [];
    const rows = lines.map((line, index) => {
      const kind = classifyLine(line.text);
      const content = element('span', {}, parseAnsi(kind.text).map(run => element('span', { class: run.classes.join(' '), text: run.text })));
      const stamp = line.at ? line.at.slice(11, 19) : '';
      const row = element('div', { class: 'rd-line' }, [element('span', { class: 'rd-gutter', text: line.line ? String(line.line) : '' }), element('span', { class: 'rd-gutter', text: stamp }), content]);
      row.dataset.kind = kind.kind; row.hidden = !matcher.test(kind.text);
      if (focusFirst && index === frame.firstProblem) row.dataset.focus = 'true';
      return row;
    });
    log.replaceChildren(...rows);
    jump.disabled = !(frame?.firstProblem >= 0); copy.disabled = !lines.length;
    if (focusFirst && frame?.firstProblem >= 0) { try { rows[frame.firstProblem].scrollIntoView?.({ block: 'center', behavior: motionOff(doc) ? 'auto' : 'smooth' }); } catch { /* no layout in tests */ } focusFirst = false; }
    syncFollow();
  }
  async function poll() {
    if (disposed || busy || !target || typeof read !== 'function') return;
    busy = true;
    try {
      const next = await read({ jobId: target.jobId, step: target.step || 0 });
      if (disposed || !target || next?.jobId !== target.jobId) return;
      const added = newLineCount(frame, next);
      frame = next;
      const scroll = follow.appended(added);
      draw();
      if (scroll) scrollEnd();
    } catch { if (!disposed) { frame = { state: 'unavailable', jobId: target?.jobId, lines: [] }; draw(); } }
    finally { busy = false; }
  }
  function show(next) {
    const same = next && target && next.jobId === target.jobId && next.step === target.step;
    target = next && Number.isSafeInteger(next.jobId) ? { jobId: next.jobId, step: next.step || 0, job: next.job || '' } : null;
    if (!same) { frame = null; follow.follow(); }
    if (timer) { clearTimer(timer); timer = null; }
    draw();
    if (target) { void poll(); timer = setTimer(() => void poll(), pollMs); timer?.unref?.(); }
  }
  draw();
  return { show, poll, get target() { return target; }, get frame() { return frame; }, get following() { return follow.following; }, scrolled: atBottom => { follow.scrolled(atBottom); syncFollow(); }, setMatcher: detail => { matcher = createLineMatcher(detail); draw(); }, jumpToFirst,
    destroy() { disposed = true; if (timer) clearTimer(timer); timer = null; host.replaceChildren(); } };
}
