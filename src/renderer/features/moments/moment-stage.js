// The action stage: short, dramatic animations for real actions (unlock, lock, create, backup, restore, delete,
// undo) and a persistent alarm dialog for failures a caller passes explicitly.
//
// Rules this module keeps:
//  - play() returns immediately and never throws. It never delays, blocks or changes the action it decorates.
//  - The overlay is aria-hidden, takes no pointer events and no focus. Any key or click skips it. A newer moment
//    replaces an older one, and everything is removed when the document hides.
//  - Only transform, opacity, clip-path and stroke-dashoffset are animated, through the Web Animations API, on at
//    most MAX_ANIMATED_NODES nodes. The page forbids inline styles, so layout comes from moments.css and CSSOM.
//  - Reduced motion, the master motion switch, a disabled kind and the Dramatic moments switch all mean nothing
//    animates, and the existing plain result is the only result.
import {renderDriveArt} from '../../../shared/drive-art.js';
import {effectiveKind} from '../../motion/motion-tokens.js';

export const MAX_ANIMATED_NODES = 60;
export const MOMENT_KINDS = Object.freeze({
  unlock: 'moment-unlock', 'unlock-refused': 'moment-unlock', lock: 'moment-lock', create: 'moment-create',
  'backup-start': 'moment-backup', 'backup-done': 'moment-backup', 'split-done': 'moment-lock',
  restore: 'moment-restore', undo: 'moment-restore', delete: 'moment-delete', alarm: 'moment-alarm'
});
const MIN_MS = 120, MAX_MS = 3000;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function createMomentStage({
  doc = globalThis.document,
  motion,
  translate = text => text,
  playCue = () => {},
  enabled = () => true,
  setTimer = (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimer = id => globalThis.clearTimeout(id)
} = {}) {
  let current = null;       // the running animated moment
  const alarms = [];        // queued alarm dialogs; the first is showing
  let alarmOpen = null;
  let disposed = false;
  const t = text => { try { return translate(text, {message: true}); } catch { return text; } };

  const el = (tag, className, text) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  /** Effective motion values for a kind, or null when nothing may animate. */
  function valuesFor(kind) {
    try {
      const snap = motion?.snapshot?.();
      const reducedMotion = snap?.reduced !== false; // reduced motion always wins, and an unknown state counts as reduced
      if (!snap || reducedMotion) return null;
      const values = effectiveKind(snap.state.profile, MOMENT_KINDS[kind], {reduced: false});
      return values.enabled && values.duration > 0 ? values : null;
    } catch { return null; }
  }

  function originOf(anchor) {
    const view = doc.defaultView || globalThis;
    const width = view.innerWidth || 800, height = view.innerHeight || 600;
    try {
      const rect = anchor?.getBoundingClientRect?.();
      if (rect && rect.width > 0) return {x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2), width, height};
    } catch { /* fall back to the middle of the window */ }
    return {x: Math.round(width / 2), y: Math.round(height / 2), width, height};
  }

  // ---- choreography -------------------------------------------------------------------------------------------

  function build(kind, opts, values) {
    const origin = originOf(opts.anchor);
    const duration = clamp(values.duration, MIN_MS, MAX_MS);
    const stagger = Math.min(values.stagger, 80);
    const reach = Math.max(24, values.distance);
    const overlay = el('div', `moment-stage moment-stage--${kind}`);
    overlay.setAttribute('aria-hidden', 'true');
    overlay.dataset.moment = kind;
    const animations = [];
    let animated = 0;
    const run = (node, frames, options) => {
      if (animated >= MAX_ANIMATED_NODES || typeof node.animate !== 'function') return null;
      animated++;
      const animation = node.animate(frames, {fill: 'both', easing: values.easing, ...options});
      animations.push(animation);
      return animation;
    };
    const failing = kind === 'unlock-refused';
    const stage = el('div', 'moment-stage__origin');
    stage.style.setProperty('left', `${origin.x}px`);
    stage.style.setProperty('top', `${origin.y}px`);
    overlay.append(stage);

    const wrap = el('div', failing ? 'moment-art moment-art--refused' : 'moment-art');
    if (opts.driveId) { try { wrap.append(renderDriveArt(doc, String(opts.driveId), {animated: false})); } catch { /* the plain disc still plays */ } }
    stage.append(wrap);

    const partCount = kind === 'delete' || kind === 'undo' ? 10 : kind === 'backup-start' ? 10 : 16;
    const parts = Array.from({length: partCount}, (_, index) => {
      const part = el('span', `moment-part moment-part--${index % 3}`);
      stage.append(part);
      return part;
    });
    const angle = index => (index / partCount) * Math.PI * 2;
    const radial = (index, scale = 1) => ({x: Math.round(Math.cos(angle(index)) * reach * scale), y: Math.round(Math.sin(angle(index)) * reach * scale)});
    const slot = index => ({x: Math.round((index - (partCount - 1) / 2) * 14), y: Math.round(reach * 0.9)});
    const wait = index => ({delay: values.delay + index * stagger * 0.5});
    const at = p => `translate(${p.x}px, ${p.y}px)`;

    switch (kind) {
      case 'unlock':
        run(wrap, [{clipPath: 'circle(0% at 50% 50%)', opacity: 0.2}, {clipPath: 'circle(75% at 50% 50%)', opacity: 1}], {duration, delay: values.delay});
        parts.forEach((part, i) => run(part, [
          {transform: 'translate(0, 0) scale(0)', opacity: 0},
          {transform: `${at(radial(i))} scale(1)`, opacity: 1, offset: 0.45},
          {transform: `${at(slot(i))} scale(1)`, opacity: 1}
        ], {duration, ...wait(i)}));
        break;
      case 'unlock-refused': {
        run(wrap, [{transform: 'none'}, {transform: 'translateX(-10px)', offset: 0.15}, {transform: 'translateX(10px)', offset: 0.3}, {transform: 'translateX(-8px)', offset: 0.5}, {transform: 'translateX(6px)', offset: 0.7}, {transform: 'none'}], {duration, delay: values.delay, easing: 'linear'});
        const ring = el('span', 'moment-ring moment-ring--refused');
        stage.append(ring);
        run(ring, [{transform: 'rotate(0deg) scale(1)', opacity: 1}, {transform: 'rotate(-28deg) scale(1.04)', opacity: 1, offset: 0.35}, {transform: 'rotate(-8deg) scale(1)', opacity: 0.85}], {duration, delay: values.delay});
        break;
      }
      case 'lock':
      case 'split-done':
        run(wrap, [{clipPath: 'circle(75% at 50% 50%)', opacity: 1}, {clipPath: 'circle(0% at 50% 50%)', opacity: 0.3}], {duration, delay: values.delay + duration * 0.25});
        parts.forEach((part, i) => run(part, [
          {transform: `${at(kind === 'lock' ? slot(i) : radial(i, 0.3))} scale(1)`, opacity: 1},
          {transform: `${at(radial(i, kind === 'lock' ? 0.7 : 1.3))} scale(0.8)`, opacity: 1, offset: 0.45},
          {transform: 'translate(0, 0) scale(0)', opacity: 0}
        ], {duration, ...wait(i)}));
        if (kind === 'lock') { const seal = el('span', 'moment-ring'); stage.append(seal); run(seal, [{transform: 'scale(2.2)', opacity: 0}, {transform: 'scale(1)', opacity: 1}], {duration: duration * 0.6, delay: values.delay + duration * 0.45}); }
        break;
      case 'create': {
        run(wrap, [{transform: 'scale(0.4) rotate(-12deg)', opacity: 0}, {transform: 'scale(1.08) rotate(2deg)', opacity: 1, offset: 0.6}, {transform: 'scale(1) rotate(0deg)', opacity: 1}], {duration, delay: values.delay});
        parts.forEach((part, i) => run(part, [{transform: 'translate(0, 0) scale(0)', opacity: 0}, {transform: `${at(radial(i))} scale(1)`, opacity: 1, offset: 0.55}, {transform: `${at(radial(i, 1.4))} scale(0)`, opacity: 0}], {duration, delay: values.delay + duration * 0.3 + i * stagger * 0.3}));
        const shine = el('span', 'moment-shine'); wrap.append(shine);
        run(shine, [{transform: 'translateX(-120%)', opacity: 0.9}, {transform: 'translateX(120%)', opacity: 0}], {duration: duration * 0.4, delay: values.delay + duration * 0.6});
        break;
      }
      case 'backup-start':
        run(wrap, [{transform: 'scale(1)', opacity: 1}, {transform: 'scale(0.9) translateY(-6px)', opacity: 0.85}], {duration, delay: values.delay});
        parts.forEach((part, i) => run(part, [{transform: `translate(${(i - partCount / 2) * 6}px, 8px) scale(0.6)`, opacity: 0}, {transform: `translate(${(i - partCount / 2) * 10}px, ${-reach}px) scale(1)`, opacity: 1, offset: 0.7}, {transform: `translate(${(i - partCount / 2) * 12}px, ${-reach * 1.4}px) scale(0)`, opacity: 0}], {duration, ...wait(i)}));
        break;
      case 'backup-done': {
        const ring = el('span', 'moment-ring'); stage.append(ring);
        run(ring, [{transform: 'scale(0.4)', opacity: 0.9}, {transform: 'scale(3)', opacity: 0}], {duration, delay: values.delay});
        run(wrap, [{transform: 'scale(0.9)', opacity: 0.8}, {transform: 'scale(1.1)', opacity: 1, offset: 0.4}, {transform: 'scale(1)', opacity: 1}], {duration, delay: values.delay});
        parts.forEach((part, i) => run(part, [{transform: 'translate(0, 0) scale(1)', opacity: 1}, {transform: `${at(radial(i, 1.2))} scale(0)`, opacity: 0}], {duration, ...wait(i)}));
        break;
      }
      case 'restore':
        run(wrap, [{transform: 'rotate(0deg) scale(0.5)', opacity: 0}, {transform: 'rotate(-360deg) scale(1.05)', opacity: 1, offset: 0.7}, {transform: 'rotate(-360deg) scale(1)', opacity: 1}], {duration, delay: values.delay});
        parts.forEach((part, i) => run(part, [{transform: `${at(radial(i, 1.4))} scale(0)`, opacity: 0}, {transform: `${at(radial(i, 0.6))} scale(1)`, opacity: 1, offset: 0.5}, {transform: 'translate(0, 0) scale(0)', opacity: 0}], {duration, ...wait(i)}));
        break;
      case 'delete': {
        const bin = {x: Math.round(origin.width - origin.x - 48), y: Math.round(origin.height - origin.y - 48)};
        run(wrap, [{transform: 'none', opacity: 1}, {transform: 'scale(0.7, 0.9) rotate(14deg)', opacity: 1, offset: 0.4}, {transform: `translate(${bin.x}px, ${bin.y}px) scale(${clamp(values.scale, 0.1, 0.6)}) rotate(40deg)`, opacity: 0}], {duration, delay: values.delay});
        parts.forEach((part, i) => run(part, [{transform: 'translate(0, 0) scale(0)', opacity: 0}, {transform: `${at(radial(i, 0.6))} scale(1)`, opacity: 1, offset: 0.35}, {transform: `translate(${radial(i, 0.6).x}px, ${reach * 1.6}px) scale(0)`, opacity: 0}], {duration, ...wait(i)}));
        break;
      }
      case 'undo': {
        run(wrap, [{transform: `translate(0, ${reach}px) scale(0.2) rotate(40deg)`, opacity: 0}, {transform: 'translate(0, 0) scale(1) rotate(0deg)', opacity: 1}], {duration, delay: values.delay});
        parts.forEach((part, i) => run(part, [{transform: `translate(${radial(i, 0.6).x}px, ${reach}px) scale(0)`, opacity: 0}, {transform: `${at(radial(i, 0.6))} scale(1)`, opacity: 1, offset: 0.6}, {transform: 'translate(0, 0) scale(0)', opacity: 0}], {duration, ...wait(i)}));
        break;
      }
      default: break;
    }
    if (opts.driveName) {
      const label = el('div', 'moment-label', String(opts.driveName).slice(0, 60));
      stage.append(label);
      run(label, [{opacity: 0, transform: 'translateY(6px)'}, {opacity: 1, transform: 'none', offset: 0.3}, {opacity: 1, transform: 'none', offset: 0.8}, {opacity: 0, transform: 'translateY(-4px)'}], {duration, delay: values.delay, easing: 'linear'});
    }
    run(overlay, [{opacity: 0}, {opacity: 1, offset: 0.15}, {opacity: 1, offset: 0.85}, {opacity: 0}], {duration, delay: values.delay, easing: 'linear'});
    return {overlay, animations, total: values.delay + duration + partCount * stagger * 0.5 + 60, animated};
  }

  // ---- lifecycle ----------------------------------------------------------------------------------------------

  function finish(moment, skipped) {
    if (!moment || moment.closed) return;
    moment.closed = true;
    if (moment.timer !== null) clearTimer(moment.timer);
    for (const animation of moment.animations) { try { animation.cancel(); } catch { /* already finished */ } }
    try { doc.removeEventListener('keydown', moment.onSkip, true); doc.removeEventListener('pointerdown', moment.onSkip, true); doc.removeEventListener('visibilitychange', moment.onHide, true); } catch { /* listeners are best effort */ }
    try { moment.overlay.remove(); } catch { /* removed already */ }
    if (current === moment) current = null;
    if (skipped) { try { moment.onSkip2?.(); } catch { /* a skip callback never matters */ } }
  }

  /** Plays one moment. Returns a small handle, or null when nothing animated. Never throws. */
  function play(kind, opts = {}) {
    try {
      if (disposed || !Object.hasOwn(MOMENT_KINDS, kind)) return null;
      if (kind === 'alarm') return alarm(opts);
      if (!enabled() || alarmOpen) return null;
      const values = valuesFor(kind);
      if (!values) return null;
      if (current) finish(current, false); // a newer moment replaces an older one
      const built = build(kind, opts, values);
      const moment = {kind, closed: false, timer: null, ...built, onSkip2: opts.onSkip};
      moment.onSkip = () => finish(moment, true);
      moment.onHide = () => { if (doc.hidden) finish(moment, false); };
      doc.body.append(moment.overlay);
      doc.addEventListener('keydown', moment.onSkip, true);
      doc.addEventListener('pointerdown', moment.onSkip, true);
      doc.addEventListener('visibilitychange', moment.onHide, true);
      moment.timer = setTimer(() => finish(moment, false), built.total);
      current = moment;
      return {kind, skip: () => finish(moment, true), get done() { return moment.closed; }};
    } catch {
      return null;
    }
  }

  // ---- alarm: a real, persistent, modal dialog ---------------------------------------------------------------

  function alarm(opts) {
    const reason = String(opts.reason ?? '').trim();
    if (!reason || !enabled()) return null; // no reason text means nothing real to show: the plain notice stays
    const item = {reason, actions: Array.isArray(opts.actions) ? opts.actions.slice(0, 4) : [], title: opts.title ? String(opts.title) : t('Something went wrong'), driveName: opts.driveName};
    alarms.push(item);
    if (!alarmOpen) showAlarm(alarms[0]);
    return {kind: 'alarm', skip: () => dismissAlarm(item), get done() { return !alarms.includes(item); }};
  }

  function showAlarm(item) {
    if (current) finish(current, false);
    const root = el('div', 'moment-alarm');
    const card = el('section', 'moment-alarm__card');
    card.setAttribute('role', 'alertdialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'moment-alarm-title');
    card.setAttribute('aria-describedby', 'moment-alarm-body');
    const title = el('h2', 'moment-alarm__title', item.title);
    title.id = 'moment-alarm-title';
    const body = el('p', 'moment-alarm__body', item.reason);
    body.id = 'moment-alarm-body';
    const row = el('div', 'moment-alarm__actions');
    const buttons = [];
    const add = (label, handler, className) => {
      const button = el('button', className, label);
      button.type = 'button';
      button.addEventListener('click', () => { dismissAlarm(item); try { handler?.(); } catch { /* an action failing never reopens the alarm */ } });
      row.append(button);
      buttons.push(button);
    };
    for (const action of item.actions) if (action && typeof action.label === 'string') add(action.label.slice(0, 60), action.run, 'moment-alarm__action');
    add(t('Dismiss'), null, 'moment-alarm__dismiss');
    card.append(title, body, row);
    root.append(card);
    const returnFocus = doc.activeElement;
    const onKey = event => {
      if (event.key === 'Escape') { event.preventDefault?.(); dismissAlarm(item); return; }
      if (event.key !== 'Tab' || !buttons.length) return;
      const index = buttons.indexOf(doc.activeElement);
      const next = event.shiftKey ? (index <= 0 ? buttons.length - 1 : index - 1) : (index === buttons.length - 1 ? 0 : index + 1);
      event.preventDefault?.();
      buttons[next].focus?.();
    };
    doc.addEventListener('keydown', onKey, true);
    doc.body.append(root);
    alarmOpen = {item, root, onKey, returnFocus, animation: null};
    buttons.at(-1).focus?.();
    const values = valuesFor('alarm');
    if (values && typeof card.animate === 'function') {
      const shake = Math.max(4, values.distance);
      alarmOpen.animation = card.animate([{transform: 'translateX(0)', opacity: 0}, {transform: `translateX(${-shake}px)`, opacity: 1, offset: 0.25}, {transform: `translateX(${shake}px)`, offset: 0.5}, {transform: `translateX(${-shake / 2}px)`, offset: 0.75}, {transform: 'none', opacity: 1}], {duration: clamp(values.duration, MIN_MS, MAX_MS), delay: values.delay, easing: 'linear', fill: 'both'});
    }
    try { playCue('error'); } catch { /* a cue is never required */ }
  }

  function dismissAlarm(item) {
    const index = alarms.indexOf(item);
    if (index === -1) return false;
    alarms.splice(index, 1);
    if (alarmOpen?.item === item) {
      const open = alarmOpen;
      alarmOpen = null;
      try { open.animation?.cancel(); } catch { /* finished */ }
      doc.removeEventListener('keydown', open.onKey, true);
      open.root.remove();
      if (open.returnFocus && open.returnFocus.isConnected !== false) open.returnFocus.focus?.();
      if (alarms.length) showAlarm(alarms[0]);
    }
    return true;
  }

  return {
    play,
    /** Ends whatever is playing at once (the alarm stays: it needs an explicit dismissal). */
    cancel() { if (current) finish(current, false); },
    get active() { return current ? current.kind : alarmOpen ? 'alarm' : null; },
    destroy() { disposed = true; if (current) finish(current, false); while (alarms.length) dismissAlarm(alarms[0]); }
  };
}
