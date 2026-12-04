// "Take a tour" for the website: an anchored coach card with a highlight ring on the real element, "Step N of M",
// Back, Skip this step, Next and close. The card is non-modal, keyboard operable, announced to screen readers, keeps
// inside the viewport at phone widths, and snaps without animation when motion is reduced.
import {createTourModel, tourOffered, markTourOffered} from './tour-model.js';
import {SITE_TOURS, tourForPath} from './tour-steps.js';
import {make, pickText, mdButton, mdIconButton, setButtonLabel, reducedMotion} from './common.js';

const MARGIN = 8;

/** Finds the first visible target of a step. */
export function findTarget(doc, step) {
  for (const selector of step.targets) {
    let node = null;
    try { node = doc.querySelector(selector); } catch { node = null; }
    if (!node || node.closest('[hidden]')) continue;
    const rect = node.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return node;
  }
  return null;
}

/** Places the card beside a target rectangle inside the viewport. Pure, for tests. */
export function placeCard(target, card, viewport) {
  const width = Math.min(card.width, viewport.width - MARGIN * 2);
  if (viewport.width < 600) return {left: MARGIN, top: Math.max(MARGIN, viewport.height - card.height - MARGIN), width, docked: true};
  let top = target.bottom + 12;
  if (top + card.height > viewport.height - MARGIN) top = target.top - card.height - 12;
  if (top < MARGIN) top = Math.max(MARGIN, Math.min(viewport.height - card.height - MARGIN, target.top));
  const left = Math.max(MARGIN, Math.min(viewport.width - width - MARGIN, target.left));
  return {left, top, width, docked: false};
}

export function mountSiteTour({doc = document, storage = globalThis.localStorage, getLanguage = () => 'en', registerCommands = () => {}, tours = SITE_TOURS, tourId = tourForPath(doc.defaultView?.location?.pathname)} = {}) {
  const win = doc.defaultView;
  const steps = tours[tourId] || tours.home;
  const model = createTourModel({tourId, steps, storage, isAvailable: step => Boolean(findTarget(doc, step))});
  let ring = null, card = null, opener = null, frame = 0, active = false;
  const listeners = new Set();
  const t = (en, yue) => pickText(getLanguage(), en, yue);

  function build() {
    ring = make(doc, 'div', {class: 'site-tour-ring', 'aria-hidden': 'true'});
    const title = make(doc, 'h2', {class: 'site-tour-title', id: 'site-tour-title', tabindex: '-1'});
    const counter = make(doc, 'p', {class: 'site-tour-count', id: 'site-tour-count'});
    const body = make(doc, 'p', {class: 'site-tour-body', id: 'site-tour-body'});
    const missed = make(doc, 'p', {class: 'site-tour-missed', role: 'status'});
    const back = mdButton(doc, 'text', '', 'back', () => show(model.back()), {'data-tour': 'back'});
    const skip = mdButton(doc, 'text', '', 'next', () => show(model.skip()), {'data-tour': 'skip'});
    const next = mdButton(doc, 'filled', '', 'check', () => show(model.next()), {'data-tour': 'next'});
    const close = mdIconButton(doc, '', 'close', () => show(model.close()), {'data-tour': 'close', class: 'site-tour-close'});
    card = make(doc, 'section', {class: 'site-tour-card', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'site-tour-title', 'aria-describedby': 'site-tour-count site-tour-body'}, [
      make(doc, 'div', {class: 'site-tour-head'}, [counter, close]), title, body, missed,
      make(doc, 'div', {class: 'site-tour-actions'}, [back, skip, next])]);
    card.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); show(model.close()); }
      else if (event.key === 'ArrowRight' && event.altKey) { event.preventDefault(); show(model.next()); }
      else if (event.key === 'ArrowLeft' && event.altKey) { event.preventDefault(); show(model.back()); }
    });
    doc.body.append(ring, card);
    return {title, counter, body, missed, back, skip, next, close};
  }
  let parts = null;

  function position() {
    frame = 0;
    if (!active || !card) return;
    const state = model.state; if (!state.open) return;
    const target = findTarget(doc, state.step);
    if (!target) { show(model.revalidate()); return; }
    const rect = target.getBoundingClientRect();
    ring.style.setProperty('--tour-left', `${rect.left - 6}px`); ring.style.setProperty('--tour-top', `${rect.top - 6}px`);
    ring.style.setProperty('--tour-width', `${rect.width + 12}px`); ring.style.setProperty('--tour-height', `${rect.height + 12}px`);
    const size = card.getBoundingClientRect();
    const place = placeCard(rect, {width: 360, height: size.height || 220}, {width: win.innerWidth, height: win.innerHeight});
    card.style.setProperty('--tour-card-left', `${place.left}px`); card.style.setProperty('--tour-card-top', `${place.top}px`); card.style.setProperty('--tour-card-width', `${place.width}px`);
    card.toggleAttribute('data-docked', place.docked);
  }
  const schedule = () => { if (!frame) frame = win.requestAnimationFrame(position); };

  function show(state) {
    if (!state.open) { end(state); return state; }
    if (!card) parts = build();
    active = true;
    const {step, number, total} = state;
    parts.counter.textContent = t(`Step ${number} of ${total}`, `第 ${number} 步，共 ${total} 步`);
    parts.title.textContent = t(step.title.en, step.title.yue);
    parts.body.textContent = t(step.body.en, step.body.yue);
    parts.missed.textContent = state.missed.length ? t(`${state.missed.length} step(s) skipped because their part of the page is not showing.`, `有 ${state.missed.length} 步因為相關部分冇顯示而略過。`) : '';
    setButtonLabel(parts.back, t('Back', '上一步')); parts.back.disabled = state.first;
    setButtonLabel(parts.skip, t('Skip this step', '略過呢一步')); parts.skip.hidden = state.last;
    setButtonLabel(parts.next, state.last ? t('Finish', '完成') : t('Next', '下一步'));
    setButtonLabel(parts.close, t('Close the tour', '關閉導覽'));
    const target = findTarget(doc, step);
    target?.scrollIntoView?.({block: 'center', inline: 'nearest', behavior: reducedMotion(doc) ? 'auto' : 'smooth'});
    card.toggleAttribute('data-reduced-motion', reducedMotion(doc));
    schedule();
    parts.title.focus({preventScroll: true});
    for (const listener of listeners) listener(state);
    return state;
  }
  function end(state) {
    active = false;
    ring?.remove(); card?.remove(); ring = null; card = null; parts = null;
    doc.documentElement.removeAttribute('data-tour-active');
    if (opener?.isConnected) opener.focus({preventScroll: true});
    opener = null;
    for (const listener of listeners) listener(state);
  }

  function start({resume = false, from} = {}) {
    if (active) return model.state;
    opener = from || doc.activeElement;
    const state = model.start({resume});
    if (!state.open) return state;
    doc.documentElement.setAttribute('data-tour-active', 'true');
    return show(state);
  }

  win.addEventListener('resize', schedule);
  win.addEventListener('scroll', schedule, true);

  registerCommands([
    {id: 'site-tour:start', label: {en: 'Take a tour', yue: '睇導覽'}, description: {en: 'A guided walk through this page', yue: '逐步介紹呢一頁'}, run: () => start()},
    {id: 'site-tour:resume', label: {en: 'Resume the tour', yue: '繼續導覽'}, description: {en: 'Continue where you left the tour', yue: '由上次停低嘅地方繼續'}, run: () => start({resume: true})},
  ]);

  /** A one-time, non-blocking offer on the first visit. It never opens the tour by itself. */
  function offer({toast}) {
    if (tourOffered(storage)) return false;
    markTourOffered(storage);
    toast?.({title: t('New here?', '第一次嚟？'), message: t('Take a short tour of this page. You can start it again from Settings, Help or Ctrl+Shift+F.', '睇吓呢一頁嘅簡短導覽。之後可以喺設定、說明或者 Ctrl+Shift+F 再開始。'), action: {label: t('Take a tour', '睇導覽'), run: () => start()}});
    return true;
  }

  return {
    start, offer, model, tourId,
    get active() { return active; },
    onChange(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    destroy() { if (active) model.close(); end({open: false}); win.removeEventListener('resize', schedule); win.removeEventListener('scroll', schedule, true); },
  };
}
