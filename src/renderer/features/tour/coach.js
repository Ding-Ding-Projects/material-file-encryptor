import {placeCard} from './model.js';
import {symbol} from '../../material-symbols.js';

/**
 * The tour's page layer: finds the live element, rings it, moves focus to it and places a small coach card beside it.
 * The card is non-modal: the page stays usable, and closing the tour never blocks anything.
 */

/** Finds an element. `a >>> b` looks inside the shadow root of `a`; `a || b` tries each choice in turn. */
export function resolveTarget(doc, selector) {
  for (const choice of String(selector).split('||').map(part => part.trim()).filter(Boolean)) {
    let scope = doc, found = null;
    for (const part of choice.split('>>>').map(piece => piece.trim())) {
      try { found = scope.querySelector(part); } catch { found = null; }
      if (!found) break;
      scope = found.shadowRoot ?? found;
    }
    if (found) return found;
  }
  return null;
}

/** Whether a person can see the element now: connected, laid out, not hidden by itself or an ancestor. */
export function isShown(node) {
  if (!node?.isConnected) return false;
  for (let item = node; item; item = item.parentElement ?? item.getRootNode?.()?.host ?? null) if (item.hidden || item.getAttribute?.('aria-hidden') === 'true' && item !== node) return false;
  const rect = node.getBoundingClientRect?.();
  if (!rect || (rect.width === 0 && rect.height === 0)) return false;
  const style = node.ownerDocument.defaultView?.getComputedStyle?.(node);
  return !style || (style.visibility !== 'hidden' && style.display !== 'none');
}

const focusable = node => node.matches?.('a[href],button,input,select,textarea,[tabindex],md-icon-button,md-text-button,md-filled-button,md-outlined-button,md-filled-tonal-button,md-outlined-text-field,md-outlined-select,md-switch,md-slider,md-checkbox,md-radio') || node.tabIndex >= 0;
const typing = node => node?.matches?.('input,textarea,select,md-outlined-text-field,md-outlined-select,md-slider,[contenteditable=true]');

/**
 * Creates the coach.
 *   copy(key)       localized interface words: stepOf, back, skip, next, finish, close, missing, reveal, finished, closed
 *   localize(text)  {en, yue} -> string in the current language
 *   reducedMotion() whether to still every movement
 */
export function createCoach({doc = globalThis.document, copy, localize, reducedMotion = () => false, onBack, onSkip, onNext, onClose, onReveal} = {}) {
  const win = doc.defaultView;
  const ring = doc.createElement('div'); ring.className = 'tour-ring'; ring.setAttribute('aria-hidden', 'true'); ring.hidden = true;
  const card = doc.createElement('section'); card.className = 'tour-card'; card.hidden = true;
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'false');
  const count = doc.createElement('p'); count.className = 'tour-count';
  const title = doc.createElement('h2'); title.className = 'tour-title'; title.id = 'tour-card-title'; title.tabIndex = -1;
  const body = doc.createElement('p'); body.className = 'tour-body'; body.id = 'tour-card-body';
  const missing = doc.createElement('p'); missing.className = 'tour-missing'; missing.hidden = true;
  const live = doc.createElement('div'); live.className = 'tour-live'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
  card.setAttribute('aria-labelledby', title.id); card.setAttribute('aria-describedby', body.id);
  const button = (tag, className, icon, run) => { const item = doc.createElement(tag); item.className = className; if (icon) { const glyph = symbol(icon, {filled: true, className: 'tour-glyph', doc}); glyph.setAttribute('slot', 'icon'); item.append(glyph); item.setAttribute('has-icon', ''); } const label = doc.createElement('span'); item.append(label); item.addEventListener('click', event => { event.stopPropagation(); run(); }); item.label = label; return item; };
  const close = doc.createElement('md-icon-button'); close.className = 'tour-close'; close.append(symbol('close', {filled: true, className: 'tour-glyph', doc})); close.addEventListener('click', () => onClose?.());
  const reveal = button('md-outlined-button', 'tour-reveal', 'open', () => onReveal?.());
  const back = button('md-text-button', 'tour-back', 'back', () => onBack?.());
  const skip = button('md-text-button', 'tour-skip', 'next', () => onSkip?.());
  const next = button('md-filled-button', 'tour-next', 'next', () => onNext?.());
  const head = doc.createElement('div'); head.className = 'tour-head'; head.append(count, close);
  const actions = doc.createElement('div'); actions.className = 'tour-actions'; actions.append(back, skip, next);
  card.append(head, title, body, missing, reveal, actions);
  doc.body.append(ring, card, live);

  let target = null, frame = 0, view = null;
  const follow = () => {
    frame = 0;
    if (card.hidden) return;
    const viewport = {width: win.innerWidth, height: win.innerHeight};
    const size = {width: card.offsetWidth || 320, height: card.offsetHeight || 180};
    if (target && isShown(target)) {
      const rect = target.getBoundingClientRect();
      ring.hidden = false;
      Object.assign(ring.style, {top: `${rect.top - 4}px`, left: `${rect.left - 4}px`, width: `${rect.width + 8}px`, height: `${rect.height + 8}px`});
      const place = placeCard(rect, size, viewport);
      card.dataset.side = place.side;
      Object.assign(card.style, {top: `${place.top}px`, left: `${place.left}px`});
    } else {
      ring.hidden = true; delete card.dataset.side;
      Object.assign(card.style, {top: `${Math.max(8, viewport.height - size.height - 24)}px`, left: `${Math.max(8, viewport.width - size.width - 24)}px`});
    }
  };
  const schedule = () => { if (!frame) frame = win.requestAnimationFrame(follow); };
  win.addEventListener('resize', schedule);
  win.addEventListener('scroll', schedule, true);

  /** Escape closes; arrow keys move while focus is on the card or on a target that does not use arrows itself. */
  const keydown = event => {
    if (card.hidden || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const inCard = card.contains(event.target) || event.composedPath?.().includes(card);
    const onTarget = target && (event.target === target || target.contains?.(event.target));
    if (event.key === 'Escape' && (inCard || onTarget)) { event.preventDefault(); onClose?.(); return; }
    if (event.key === 'F6' && (inCard || onTarget)) { event.preventDefault(); if (inCard && target && isShown(target) && focusable(target)) target.focus(); else title.focus(); return; }
    if (!inCard && !(onTarget && !typing(event.target))) return;
    if (event.key === 'ArrowRight') { event.preventDefault(); onNext?.(); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); onBack?.(); }
  };
  doc.addEventListener('keydown', keydown, true);

  return {
    root: card, ring,
    /** Shows one step. `view` is the session snapshot plus the step and the element found for it. */
    show(snapshot, step, node, {reason = null} = {}) {
      doc.querySelectorAll('[data-tour-target]').forEach(item => item.removeAttribute('data-tour-target'));
      view = snapshot; target = node && isShown(node) ? node : null;
      const instant = reducedMotion();
      card.toggleAttribute('data-instant', instant); ring.toggleAttribute('data-instant', instant);
      const stepTitle = localize(step.title);
      count.textContent = copy('stepOf', {number: snapshot.number, total: snapshot.total});
      title.textContent = stepTitle;
      body.textContent = localize(step.body);
      missing.hidden = Boolean(target);
      missing.textContent = target ? '' : reason || copy('missing');
      reveal.hidden = Boolean(target) || !snapshot.reveal;
      reveal.label.textContent = snapshot.reveal ? copy('reveal:' + snapshot.reveal) : '';
      back.disabled = snapshot.first; back.label.textContent = copy('back');
      skip.label.textContent = copy('skip');
      next.label.textContent = snapshot.last ? copy('finish') : copy('next');
      close.setAttribute('aria-label', copy('close')); close.title = copy('close') + ' (Esc)';
      card.setAttribute('aria-label', `${count.textContent}: ${stepTitle}`);
      card.hidden = false;
      live.textContent = `${count.textContent}. ${stepTitle}. ${body.textContent}${target ? '' : ' ' + missing.textContent}`;
      if (target) {
        target.setAttribute('data-tour-target', '');
        target.scrollIntoView?.({block: 'nearest', inline: 'nearest', behavior: instant ? 'auto' : 'smooth'});
        if (focusable(target)) target.focus({preventScroll: true}); else title.focus({preventScroll: true});
      } else title.focus({preventScroll: true});
      follow(); schedule();
    },
    hide(message = '') {
      doc.querySelectorAll('[data-tour-target]').forEach(node => node.removeAttribute('data-tour-target'));
      target?.removeAttribute?.('data-tour-target');
      card.hidden = true; ring.hidden = true; target = null; view = null;
      if (message) live.textContent = message;
    },
    get open() { return !card.hidden; },
    get view() { return view; },
    clearTarget() { target?.removeAttribute?.('data-tour-target'); doc.querySelectorAll('[data-tour-target]').forEach(node => node.removeAttribute('data-tour-target')); },
    destroy() { win.removeEventListener('resize', schedule); win.removeEventListener('scroll', schedule, true); doc.removeEventListener('keydown', keydown, true); if (frame) win.cancelAnimationFrame(frame); ring.remove(); card.remove(); live.remove(); }
  };
}
