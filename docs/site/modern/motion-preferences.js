// Website preferences: the animation and transition editor. The markup is generated into the preferences dialog at
// build time (motionPreferencesMarkup in modern-pages.mjs) and the site foundation upgrades its controls to Material
// components, so every control is found by its data attributes at the moment it is used, never kept from page load.
// It edits the same motion model as the Settings page (motion.js), so both stay in step and every change applies live.
import {getMotion, setMotion, selectProfile, setKind, resetKind, resetMotion, onMotionChange, previewKind, motionAllowed, prefersReduced, KINDS, PROFILE_NAMES, EASING_NAMES, RATE_RANGE} from './motion.js';
import {pick} from './i18n.js';

const SECTION = '#motion-preferences';
const section = () => document.querySelector(SECTION);
const all = selector => [...(section()?.querySelectorAll(selector) || [])];
const number = value => Number(value);
const times = value => `${Number(value).toFixed(2).replace(/\.?0+$/, '')}×`;

/** Why the page shows no animation right now, or null when it may animate. Every reason keeps the saved choices. */
export function stillReason(state = getMotion(), root = document.documentElement, reduced = prefersReduced()) {
 if (reduced) return ['Your device asks for reduced motion, so this website shows no animation. Your choices are kept for when that changes.', '你部裝置要求減少動態效果，所以呢個網站唔會播放動畫。你嘅選擇會保留，等呢個設定改變時再用。'];
 if (state.mode === 'reduced') return ['Website animations are set to Reduced, so nothing moves. Choose Full to see your choices.', '網站動畫設定為「減少」，所以唔會有嘢郁。揀「完整」就會睇到你嘅選擇。'];
 if (state.mode === 'off') return ['Website animations are off, so nothing moves. Choose Full to see your choices.', '網站動畫已關閉，所以唔會有嘢郁。揀「完整」就會睇到你嘅選擇。'];
 if (root.dataset.look === 'plain') return ['The Plain look shows no animation. Switch Look to Modern to see your choices.', '簡約外觀唔會播放動畫。將「外觀」轉做「現代」就會睇到你嘅選擇。'];
 if (root.dataset.lowStimulation === 'true') return ['Low stimulation is on, so the looping glow and sheen stay still.', '低刺激模式已開啟，所以循環嘅光暈同閃光會保持靜止。'];
 if (root.dataset.motion === 'reduced' || root.dataset.motion === 'off') return ['The Motion setting above is Reduced, so this website shows no animation.', '上面嘅「動畫」設定係「減少」，所以呢個網站唔會播放動畫。'];
 return null;
}
const previewAllowed = (state = getMotion()) => motionAllowed(state) && stillReason(state) === null;

/** Shows the saved values in whichever controls currently stand in the section. */
export function syncMotionPreferences(state = getMotion()) {
 if (!section()) return;
 for (const control of all('[data-mp-global]')) {
  const key = control.dataset.mpGlobal, value = state[key];
  if (key === 'speed') control.value = number(value); else control.value = String(value);
 }
 for (const output of all('[data-mp-out="speed"]')) output.textContent = times(state.speed);
 for (const control of all('[data-mp-kind][data-mp-field]')) {
  const kind = state.kinds[control.dataset.mpKind], field = control.dataset.mpField;
  if (!kind) continue;
  if (field === 'on') control.checked = kind.on;
  else if (field === 'rate') control.value = number(kind.rate);
  else control.value = String(kind[field]);
  if (field !== 'on') control.disabled = !kind.on;
 }
 for (const output of all('[data-mp-out$="-rate"]')) { const kind = state.kinds[output.dataset.mpOut.slice(0, -5)]; if (kind) output.textContent = times(kind.rate); }
 for (const row of all('[data-mp-row]')) row.dataset.off = String(state.kinds[row.dataset.mpRow]?.on === false);
 const note = section().querySelector('[data-mp-reduced]'), reason = stillReason(state);
 if (note) { note.hidden = !reason; note.textContent = reason ? pick(...reason) : ''; }
}
const say = message => { const node = section()?.querySelector('[data-mp-status]'); if (node) node.textContent = message; };

/** Plays one kind on its preview sample, or says why nothing moves. */
export function previewMotionKind(kind) {
 const sample = section()?.querySelector(`[data-mp-sample="${kind}"]`);
 if (!sample || !KINDS.includes(kind)) return false;
 const state = getMotion();
 if (!state.kinds[kind].on) { say(pick('This animation is off, so there is nothing to preview.', '呢個動畫已關閉，冇嘢預覽。')); return false; }
 const reason = stillReason(state);
 if (reason) { say(pick(...reason)); return false; }
 const played = previewAllowed(state) && previewKind(kind, sample);
 say(played ? pick('Previewing with your current choices.', '用你而家嘅選擇預覽緊。') : pick('This browser cannot play the preview.', '呢個瀏覽器播放唔到預覽。'));
 return played;
}

function valueOf(control, field) {
 if (field === 'on') return control.checked === true;
 if (field === 'rate' || field === 'speed') return number(control.value);
 return String(control.value);
}
function handleChange(event) {
 const control = event.target?.closest?.('[data-mp-kind][data-mp-field],[data-mp-global]');
 if (!control || !control.closest(SECTION)) return;
 if (control.dataset.mpGlobal) {
  const key = control.dataset.mpGlobal, value = valueOf(control, key);
  if (key === 'mode' && ['full', 'reduced', 'off'].includes(value)) setMotion({mode: value});
  else if (key === 'profile' && PROFILE_NAMES.includes(value) && value !== getMotion().profile) selectProfile(value);
  else if (key === 'speed' && Number.isFinite(value)) setMotion({speed: Math.min(2, Math.max(.25, value))});
  return;
 }
 const kind = control.dataset.mpKind, field = control.dataset.mpField, value = valueOf(control, field);
 if (!KINDS.includes(kind)) return;
 if (field === 'on') setKind(kind, {on: value});
 else if (field === 'rate' && Number.isFinite(value)) setKind(kind, {rate: Math.min(RATE_RANGE.max, Math.max(RATE_RANGE.min, value))});
 else if (field === 'ease' && EASING_NAMES.includes(value)) setKind(kind, {ease: value});
 else return;
 // Live preview: a finished change plays once with the new values. Dragging a slider waits for its change event.
 if (event.type === 'change' && field !== 'on' && previewAllowed()) previewMotionKind(kind);
}
function handleClick(event) {
 const target = event.target?.closest?.('[data-mp-preview],[data-mp-reset],#mp-reset-all');
 if (!target || !target.closest(SECTION)) return;
 if (target.dataset.mpPreview) previewMotionKind(target.dataset.mpPreview);
 else if (target.dataset.mpReset) { resetKind(target.dataset.mpReset); say(pick('This animation is back to its profile value.', '呢個動畫已還原為設定檔數值。')); }
 else { resetMotion(); say(pick('Every animation is back to its default.', '所有動畫已還原為預設值。')); }
}

let mounted = false;
export function mountMotionPreferences() {
 if (mounted || !section()) return;
 mounted = true;
 document.addEventListener('input', handleChange);
 document.addEventListener('change', handleChange);
 document.addEventListener('click', handleClick);
 onMotionChange(state => syncMotionPreferences(state));
 window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change', () => syncMotionPreferences());
 window.addEventListener('site-language', () => syncMotionPreferences());
 new MutationObserver(() => syncMotionPreferences()).observe(document.documentElement, {attributes: true, attributeFilter: ['data-motion', 'data-low-stimulation', 'data-look']});
 // The foundation replaces native controls with Material components after this runs, and again when the dialog opens.
 const resync = () => syncMotionPreferences();
 resync();
 addEventListener('load', () => setTimeout(resync, 150), {once: true});
 setTimeout(resync, 600);
 document.addEventListener('click', event => { if (event.target?.closest?.('#preferences-open,#preferences-footer,#open-preferences')) setTimeout(resync, 60); }, true);
}
