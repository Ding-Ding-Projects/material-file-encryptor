import {localized} from '../../../shared/surface/registry.js';
import {adoptPageSheet, PAGE_SHEET_BASE} from '../status/page-sheet.js';
import {CONFUSION_COPY, CONFUSION_HELP} from './copy.js';
import {createConfusionTracker, clock} from './model.js';

export const CONFUSION_LABEL = '🐤';
const SHEET = PAGE_SHEET_BASE + `
.confusion-page{max-inline-size:1180px}
.confusion-head{display:flex;flex-wrap:wrap;align-items:center;gap:12px}
.confusion-head h2{margin:0;font-size:3rem;line-height:1}
.confusion-chips{display:flex;flex-wrap:wrap;gap:8px}
.confusion-chip{display:inline-flex;align-items:center;gap:8px;height:32px;padding:0 14px 0 10px;border-radius:12px;font-weight:600;font-size:.8125rem;background:var(--md-sys-color-surface-container-high)}
.confusion-chip::before{content:"";inline-size:8px;block-size:8px;border-radius:50%;background:currentColor;box-shadow:0 0 10px currentColor}
.confusion-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:16px}
.confusion-section{display:grid;gap:10px;align-content:start;padding:20px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container-low)}
.confusion-section h3{margin:0;font-size:1.125rem}
.confusion-item{display:grid;gap:6px;padding:14px 16px;border-radius:20px;background:var(--md-sys-color-surface-container)}
.confusion-item-head{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}
.confusion-time{font-size:.8125rem;color:var(--md-sys-color-on-surface-variant);font-variant-numeric:tabular-nums}
.confusion-bar{block-size:8px;border-radius:999px;background:color-mix(in srgb,var(--md-sys-color-on-surface) 12%,transparent);overflow:hidden}
.confusion-bar>span{display:block;block-size:100%;border-radius:inherit;background:var(--md-sys-color-primary);inline-size:var(--confusion-progress,0%);transition:inline-size var(--motion-medium,400ms) var(--motion-emphasized)}
.confusion-problem{background:color-mix(in srgb,var(--md-sys-color-error) 14%,var(--md-sys-color-surface-container))}
.confusion-empty{margin:0;color:var(--md-sys-color-on-surface-variant)}
.confusion-help details{border-radius:18px;background:var(--md-sys-color-surface-container);padding:12px 16px}
.confusion-help summary{cursor:pointer;font-weight:600}
@media(prefers-reduced-motion:reduce){.confusion-bar>span{transition:none}}`;

/**
 * The chick tab: one page that answers what the app is doing right now. Now lists every running job with its step,
 * its bar and the time the step was reached; Waiting lists the queue with what each job waits for and a way to cancel;
 * Problems lists the latest failures in plain words with their step, time and a way to the history; Quick help answers
 * the common confusing moments.
 */
export function mountConfusion(host, {getOperations = () => [], onCancel = null, onOpenHistory = null, language = () => 'en', subscribe = null, now} = {}) {
  host.replaceChildren();
  adoptPageSheet(host, 'confusion', SHEET);
  const lang = typeof language === 'function' ? language : () => language;
  const text = (key, values = {}) => { const pair = CONFUSION_COPY[key]; let out = localized({en: pair[0], yue: pair[1]}, lang()); for (const [k, v] of Object.entries(values)) out = out.replaceAll(`{${k}}`, String(v)); return out; };
  const tracker = createConfusionTracker(now ? {now} : {});
  const page = document.createElement('div'); page.className = 'm3-page confusion-page';
  host.append(page);
  const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt !== undefined) n.textContent = txt; return n; };

  function itemFor(row, {waiting = false, index = 0} = {}) {
    const item = el('div', 'confusion-item'); item.dataset.operationId = row.id;
    const head = el('div', 'confusion-item-head');
    head.append(el('strong', '', waiting ? `${index + 1}. ${row.title}` : row.title));
    if (!waiting) head.append(el('span', 'confusion-time', text('stepReached', {time: clock(row.reachedAt)})));
    item.append(head);
    const detail = waiting ? (row.waitsFor ? text('waitsFor', {what: row.waitsFor}) : text('waitsTurn')) : [row.step, row.progress === null ? '' : `${row.progress}%`].filter(Boolean).join(' · ');
    if (detail) item.append(el('span', 'confusion-time', detail));
    if (!waiting && row.progress !== null) {
      const bar = el('span', 'confusion-bar'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); bar.setAttribute('aria-valuenow', String(row.progress)); bar.setAttribute('aria-label', row.title);
      const fill = el('span'); fill.style.setProperty('--confusion-progress', `${row.progress}%`); bar.append(fill); item.append(bar);
    }
    if (waiting && onCancel) { const cancel = el('md-outlined-button', 'confusion-cancel', text('cancel')); cancel.addEventListener('click', () => onCancel(row.id)); head.append(cancel); }
    return item;
  }
  function section(title, rows, empty, build) {
    const s = el('section', 'confusion-section'); s.append(el('h3', '', title));
    if (!rows.length) s.append(el('p', 'confusion-empty', empty)); else rows.forEach((row, index) => s.append(build(row, index)));
    return s;
  }
  function render() {
    const view = tracker.update(getOperations());
    page.replaceChildren();
    const head = el('header', 'confusion-head');
    const title = el('h2', '', CONFUSION_LABEL); title.setAttribute('aria-label', CONFUSION_LABEL);
    const chips = el('div', 'confusion-chips');
    for (const [key, count, color] of [['running', view.running.length, 'var(--md-sys-color-primary)'], ['queued', view.waiting.length, '#E8A33B'], ['failed', view.problems.length, 'var(--md-sys-color-error)']]) { const chip = el('span', 'confusion-chip', text(key, {count})); chip.style.color = color; chips.append(chip); }
    head.append(title, chips);
    if (onOpenHistory) { const history = el('md-outlined-button', 'confusion-history', text('openLog')); history.addEventListener('click', () => onOpenHistory()); head.append(history); }
    const lead = el('p', 'confusion-empty', text('lead'));
    const grid = el('div', 'confusion-grid');
    const nowSection = section(text('now'), view.running, text('idle'), row => itemFor(row)); nowSection.dataset.section = 'now';
    const waitSection = section(text('waiting'), view.waiting, text('emptyQueue'), (row, i) => itemFor(row, {waiting: true, index: i})); waitSection.dataset.section = 'waiting';
    const problemSection = section(text('problems'), view.problems, text('noProblems'), problem => {
      const item = el('div', 'confusion-item confusion-problem'); item.append(el('strong', '', problem.title));
      item.append(el('span', 'confusion-time', [problem.step, text('at', {time: clock(problem.at)}), problem.detail].filter(Boolean).join(' · ')));
      if (onOpenHistory) { const link = el('md-text-button', 'confusion-log', text('openLog')); link.addEventListener('click', () => onOpenHistory(problem.id)); item.append(link); }
      return item;
    }); problemSection.dataset.section = 'problems';
    const help = el('section', 'confusion-section confusion-help'); help.dataset.section = 'help'; help.append(el('h3', '', text('help')));
    CONFUSION_HELP.forEach(([q, a], index) => { const d = el('details'); if (index === 0) d.open = true; d.append(el('summary', '', localized({en: q[0], yue: q[1]}, lang())), el('p', 'confusion-empty', localized({en: a[0], yue: a[1]}, lang()))); help.append(d); });
    grid.append(nowSection, waitSection, problemSection, help);
    page.append(head, lead, grid);
    return view;
  }
  render();
  const off = subscribe?.(render);
  return {refresh: render, refreshLanguage: render, report: problem => { tracker.report(problem); render(); }, destroy: () => off?.()};
}
