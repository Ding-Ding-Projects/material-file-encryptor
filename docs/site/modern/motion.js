// Site motion model: Full / Reduced / Off, four profiles, a speed multiplier and per-kind tuning (on or off,
// duration, a per-kind speed, distance and easing style).
// The resolved values are written as CSS custom properties, so every effect updates live without a reload.
import {readJson, writeJson, removeKey} from './storage.js';
export const MOTION_KEY = 'mfe.site.motion.v1';
export const EASING = Object.freeze({standard: 'cubic-bezier(.2,0,0,1)', emphasized: 'cubic-bezier(.05,.7,.1,1)', spring: 'cubic-bezier(.34,1.56,.64,1)', gentle: 'cubic-bezier(.45,0,.55,1)', linear: 'linear'});
export const EASING_NAMES = Object.freeze(Object.keys(EASING));
// Every animated element kind this website has. menu, button, glow and sheen were split out of popup, card and the
// fixed important-button animation; their defaults keep the timing those elements had before.
export const KINDS = Object.freeze(['page', 'stagger', 'reveal', 'card', 'menu', 'popup', 'button', 'glow', 'sheen', 'toast', 'draw', 'transition']);
export const MAX_DURATION = 6000;
export const RATE_RANGE = Object.freeze({min: .25, max: 3});
const BASE = {page: {dur: 560, dist: 18}, stagger: {dur: 520, dist: 22}, reveal: {dur: 640, dist: 28}, card: {dur: 240, dist: 4}, menu: {dur: 260, dist: 10}, popup: {dur: 260, dist: 10}, button: {dur: 240, dist: 2}, glow: {dur: 2600, dist: 28}, sheen: {dur: 3600, dist: 0}, toast: {dur: 420, dist: 16}, draw: {dur: 1100, dist: 0}, transition: {dur: 360, dist: 0}};
// Kinds whose shape does not follow the profile: hover and state changes stay calm, the glow and sheen keep a slow loop.
const FIXED_EASE = {card: 'standard', transition: 'standard', draw: 'standard', button: 'standard', glow: 'gentle', sheen: 'gentle'};
const FIXED_DURATION = new Set(['glow', 'sheen']);
const PROFILE_SHAPE = {calm: {speed: .9, dur: 1.3, dist: .5, ease: 'standard'}, standard: {speed: 1, dur: 1, dist: 1, ease: 'emphasized'}, expressive: {speed: 1, dur: 1.1, dist: 1.5, ease: 'emphasized'}, playful: {speed: 1.15, dur: 1, dist: 1.4, ease: 'spring'}};
export const PROFILE_NAMES = Object.freeze(Object.keys(PROFILE_SHAPE));
/** Builds the per-kind table for a profile. */
export function profileKinds(name) {
 const shape = PROFILE_SHAPE[name] || PROFILE_SHAPE.standard;
 return Object.fromEntries(KINDS.map(kind => [kind, {on: true, dur: FIXED_DURATION.has(kind) ? BASE[kind].dur : Math.round(BASE[kind].dur * shape.dur), dist: Math.round(BASE[kind].dist * shape.dist), ease: FIXED_EASE[kind] || shape.ease, rate: 1}]));
}
export const defaultMotion = () => ({mode: 'full', profile: 'standard', speed: 1, kinds: profileKinds('standard'), vars: {}});
export const clamp = (value, low, high, fallback) => Number.isFinite(Number(value)) ? Math.min(high, Math.max(low, Number(value))) : fallback;
export function loadMotion() {
 const stored = readJson(MOTION_KEY, defaultMotion());
 const kinds = profileKinds(PROFILE_NAMES.includes(stored.profile) ? stored.profile : 'standard');
 for (const kind of KINDS) {
  const saved = stored.kinds?.[kind];
  if (saved) kinds[kind] = sanitizeKind(saved, kinds[kind]);
 }
 return {mode: ['full', 'reduced', 'off'].includes(stored.mode) ? stored.mode : 'full', profile: PROFILE_NAMES.includes(stored.profile) ? stored.profile : 'standard', speed: clamp(stored.speed, .25, 2, 1), kinds, vars: {}};
}
/** Keeps a stored or edited kind inside its limits, falling back to the profile value for anything invalid. */
export function sanitizeKind(saved, fallback) {
 return {on: saved.on !== false, dur: Math.round(clamp(saved.dur, 0, MAX_DURATION, fallback.dur)), dist: Math.round(clamp(saved.dist, 0, 80, fallback.dist)), ease: Object.hasOwn(EASING, saved.ease) ? saved.ease : fallback.ease, rate: clamp(saved.rate, RATE_RANGE.min, RATE_RANGE.max, fallback.rate ?? 1)};
}
/** The duration a kind plays for: its own duration divided by the overall speed and its own speed. */
export const effectiveDuration = (state, kind) => Math.round(state.kinds[kind].dur / (state.speed * (state.kinds[kind].rate || 1)));
/** Resolves the CSS values for a state. A disabled kind resolves to zero duration and zero travel. */
export function resolveVars(state) {
 const vars = {'--m-speed': String(state.speed)};
 const value = kind => {
  const k = state.kinds[kind];
  const live = state.mode === 'full' && k.on;
  return {dur: live ? effectiveDuration(state, kind) : 0, dist: live ? k.dist : 0, ease: EASING[k.ease]};
 };
 for (const kind of KINDS) {
  const v = value(kind);
  vars[`--m-${kind}-dur`] = v.dur + 'ms';
  vars[`--m-${kind}-ease`] = v.ease;
  if (!['popup', 'menu', 'button', 'draw', 'transition', 'sheen'].includes(kind)) vars[`--m-${kind}-dist`] = v.dist + 'px';
 }
 vars['--m-popup-scale'] = String(Math.min(1, 1 - value('popup').dist / 100));
 vars['--m-menu-scale'] = String(Math.min(1, 1 - value('menu').dist / 100));
 vars['--m-button-press'] = String(Math.min(1, 1 - value('button').dist / 100));
 vars['--m-stagger-step'] = Math.round(60 / state.speed) + 'ms';
 return vars;
}
/** The kinds the visitor turned off, as a space-separated list for html[data-motion-off~=kind] rules. */
export const offKinds = state => KINDS.filter(kind => state.kinds[kind]?.on === false).join(' ');
export const prefersReduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const motionAllowed = state => state.mode === 'full' && !prefersReduced();
const listeners = new Set();
let current = loadMotion();
export const getMotion = () => current;
export const onMotionChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
/** Applies the state to the document: mode attributes, CSS variables and the motion-on class. */
export function applyMotion(state = current) {
 const root = document.documentElement;
 root.dataset.motionMode = state.mode;
 if (state.mode !== 'full') { if (!root.dataset.motion) { root.dataset.motion = 'reduced'; root.dataset.motionBy = 'site'; } }
 else if (root.dataset.motionBy === 'site') { delete root.dataset.motion; delete root.dataset.motionBy; }
 const off = offKinds(state);
 if (off) root.dataset.motionOff = off; else delete root.dataset.motionOff;
 const vars = resolveVars(state);
 for (const [key, value] of Object.entries(vars)) root.style.setProperty(key, value);
 const allowed = motionAllowed(state);
 root.classList.toggle('motion-on', allowed);
 root.classList.toggle('js-reveal', allowed && 'IntersectionObserver' in window);
 state.vars = vars;
 writeJson(MOTION_KEY, state);
}
export function setMotion(patch) {
 current = {...current, ...patch, kinds: patch.kinds || current.kinds};
 applyMotion(current);
 for (const fn of listeners) fn(current);
}
export function selectProfile(name) { if (!PROFILE_NAMES.includes(name)) return; setMotion({profile: name, speed: PROFILE_SHAPE[name].speed, kinds: profileKinds(name)}); }
export function setKind(kind, patch) { if (!KINDS.includes(kind)) return; setMotion({kinds: {...current.kinds, [kind]: sanitizeKind({...current.kinds[kind], ...patch}, current.kinds[kind])}}); }
/** Puts one kind back to the value the current profile gives it. */
export function resetKind(kind) { if (!KINDS.includes(kind)) return; setMotion({kinds: {...current.kinds, [kind]: profileKinds(current.profile)[kind]}}); }
export function resetMotion() { removeKey(MOTION_KEY); current = defaultMotion(); applyMotion(current); for (const fn of listeners) fn(current); }

/** Scroll reveals: content stays visible unless script opted the page into motion. */
let revealObserver = null;
export function initReveal() {
 const targets = [...document.querySelectorAll('main .section, main .surface-band, .diagram, .settings-group, .hub-quiet, .start-here, .next-steps')];
 for (const node of targets) if (!node.hasAttribute('data-reveal')) node.setAttribute('data-reveal', '');
 if (!('IntersectionObserver' in window)) return;
 revealObserver?.disconnect();
 revealObserver = new IntersectionObserver(entries => { for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('is-in'); revealObserver.unobserve(entry.target); } }, {rootMargin: '0px 0px -8% 0px', threshold: .08});
 for (const node of document.querySelectorAll('[data-reveal]:not(.is-in)')) revealObserver.observe(node);
}
/** Sets the transform origin of a popup to its trigger so it grows from where it opened. */
export function setOrigin(popup, trigger) {
 if (!popup || !trigger) return;
 const a = popup.getBoundingClientRect(), b = trigger.getBoundingClientRect();
 if (!a.width) return;
 popup.style.setProperty('--origin-x', Math.round(b.left + b.width / 2 - a.left) + 'px');
 popup.style.setProperty('--origin-y', Math.round(b.top + b.height / 2 - a.top) + 'px');
}
export function mountMotion() {
 applyMotion(current);
 initReveal();
 window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change', () => applyMotion(current));
 // A reduced or off setting skips the cross-document view transition on arrival.
 window.addEventListener('pagereveal', event => { if (event.viewTransition && !motionAllowed(current)) event.viewTransition.skipTransition(); });
 const exploreToggle = document.getElementById('explore-toggle'), menu = document.getElementById('explore-links');
 if (exploreToggle && menu) {
  menu.classList.add('popup');
  new MutationObserver(() => { const open = exploreToggle.getAttribute('aria-expanded') === 'true'; menu.classList.toggle('is-open', open); if (open) setOrigin(menu, exploreToggle); }).observe(exploreToggle, {attributes: true, attributeFilter: ['aria-expanded']});
 }
 const dialog = document.getElementById('preferences-dialog');
 document.addEventListener('click', event => {
  const trigger = event.target.closest?.('#preferences-open, #preferences-footer, #open-preferences');
  if (trigger && dialog) requestAnimationFrame(() => requestAnimationFrame(() => setOrigin(dialog, trigger)));
 }, true);
}
/** Plays one effect of the given kind inside a preview element, using the same resolved values as the page. */
export function previewKind(kind, element) {
 const k = current.kinds[kind], live = motionAllowed(current) && k.on;
 element.hidden = false;
 if (!live || !element.animate) return false;
 const dur = Math.max(1, effectiveDuration(current, kind)), easing = EASING[k.ease];
 element.getAnimations?.().forEach(animation => animation.cancel());
 element.animate(previewFrames(kind, k), {duration: dur, easing, iterations: kind === 'glow' || kind === 'sheen' ? 2 : 1});
 return true;
}
/** The keyframes a preview plays for one kind, matching what the page's own CSS does with the same values. */
export function previewFrames(kind, k) {
 switch (kind) {
  case 'popup': case 'menu': return [{opacity: 0, transform: `scale(${1 - k.dist / 100})`}, {opacity: 1, transform: 'none'}];
  case 'card': return [{transform: 'none'}, {transform: `translateY(-${k.dist}px)`}, {transform: 'none'}];
  case 'button': return [{transform: 'none'}, {transform: `scale(${1 - k.dist / 100})`}, {transform: 'none'}];
  case 'glow': return [{boxShadow: '0 0 0 0 rgba(157,184,255,.35)'}, {boxShadow: `0 0 ${k.dist}px 6px rgba(157,184,255,.55)`}, {boxShadow: '0 0 0 0 rgba(157,184,255,.35)'}];
  case 'sheen': return [{backgroundPosition: '-160% 0'}, {backgroundPosition: '260% 0'}];
  case 'draw': case 'transition': return [{opacity: 0}, {opacity: 1}];
  default: return [{opacity: 0, transform: `translateY(${k.dist}px)`}, {opacity: 1, transform: 'none'}];
 }
}
