// Pure model for the anchored "Lock this element…" wizard. No DOM, no storage: the DOM layer in lock-wizard.js
// renders these steps and hands the collected credentials to LockController.set, which stores them in the
// operating-system credential vault through the main process. Each wizard opening builds a new model, so no
// state, target identity or credential is ever carried from one element to another.
import {LOCK_POLICIES} from './locks.js';
import {validateOtp,verifyTotp} from './crypto.js';

/** The six policies, in the order the contract names them, with the factor order each one asks for. */
export const LOCK_POLICY_CATALOG = Object.freeze([
  {id: 'pin', label: {en: 'PIN', yue: 'PIN 碼'}, detail: {en: 'Four to twelve digits.', yue: '四至十二個數字。'}},
  {id: 'password', label: {en: 'Password', yue: '密碼'}, detail: {en: 'Any phrase you will remember.', yue: '你記得住嘅任何句子。'}},
  {id: 'pin-password', label: {en: 'PIN plus password', yue: 'PIN 碼加密碼'}, detail: {en: 'PIN first, then the password.', yue: '先 PIN 碼，再密碼。'}},
  {id: 'password-totp', label: {en: 'Password plus authenticator code', yue: '密碼加驗證碼'}, detail: {en: 'Password, then a six to eight digit code from your authenticator.', yue: '先密碼，再用驗證器嘅六至八位數字碼。'}},
  {id: 'pin-totp', label: {en: 'PIN plus authenticator code', yue: 'PIN 碼加驗證碼'}, detail: {en: 'PIN, then a code from your authenticator.', yue: '先 PIN 碼，再驗證器嘅碼。'}},
  {id: 'password-pin-totp', label: {en: 'Password plus PIN plus authenticator code', yue: '密碼加 PIN 碼加驗證碼'}, detail: {en: 'Three steps, in this order.', yue: '三個步驟，跟呢個次序。'}},
].map(entry => Object.freeze({...entry, factors: Object.freeze([...LOCK_POLICIES[entry.id]])})));

export const UNLOCK_DURATIONS = Object.freeze([
  {id: 'once', label: {en: 'Only this time', yue: '淨係今次'}, detail: {en: 'It locks again right after one use.', yue: '用一次之後即刻再鎖。'}},
  {id: 'minutes', label: {en: 'For a number of minutes', yue: '鎖返之前等幾多分鐘'}, detail: {en: 'Between 1 and 1440 minutes.', yue: '一至一千四百四十分鐘。'}},
  {id: 'until-close', label: {en: 'Until the app closes', yue: '直到關閉程式'}, detail: {en: 'It locks again the next time the app starts.', yue: '下次開程式會再鎖。'}},
]);

const FACTOR_LABEL = {pin: {en: 'PIN', yue: 'PIN 碼'}, password: {en: 'Password', yue: '密碼'}, totp: {en: 'Authenticator code', yue: '驗證碼'}};
export const factorLabel = factor => FACTOR_LABEL[factor];

/** Ordered step ids for a policy. Unknown policies only have the policy step, so nothing can be skipped. */
export function wizardSteps(policy) {
  if (!Object.hasOwn(LOCK_POLICIES, policy || '')) return ['policy'];
  return ['policy', ...LOCK_POLICIES[policy].map(factor => 'factor:' + factor), 'duration', 'confirm'];
}

/** Maps the duration choice onto LockController.set(duration, sessionMode). */
export function sessionFor(choice, minutes) {
  if (choice === 'once') return {duration: 0, sessionMode: 'once'};
  if (choice === 'until-close') return {duration: 0, sessionMode: 'timed'};
  if (choice === 'minutes') {
    const value = Number(minutes);
    if (!Number.isInteger(value) || value < 1 || value > 1440) throw new Error('Choose between 1 and 1440 minutes.');
    return {duration: value, sessionMode: 'timed'};
  }
  throw new Error('Choose how long an unlock lasts.');
}

/** Validates one step. Returns null when the step may advance, otherwise the plain-English reason. */
export async function validateStep(step, values, {now = Date.now} = {}) {
  if (step === 'policy') return Object.hasOwn(LOCK_POLICIES, values.policy || '') ? null : 'Select a valid lock policy.';
  if (step === 'factor:pin') {
    if (!/^\d{4,12}$/.test(values.pin || '')) return 'Use a PIN of 4 to 12 digits.';
    return values.pin === values.pinConfirm ? null : 'The two PIN entries do not match.';
  }
  if (step === 'factor:password') {
    if (typeof values.password !== 'string' || !values.password.length) return 'Enter a password.';
    if (values.password.length > 4096) return 'Use a password of at most 4096 characters.';
    return values.password === values.passwordConfirm ? null : 'The two password entries do not match.';
  }
  if (step === 'factor:totp') {
    try { validateOtp(values.totp || {}); } catch { return 'Generate or enter an authenticator registration first.'; }
    return await verifyTotp(values.totp, String(values.code || ''), now()) ? null : 'Confirm the authenticator code first.';
  }
  if (step === 'duration') {
    try { sessionFor(values.duration, values.minutes); return null; } catch (error) { return error.message; }
  }
  if (step === 'confirm') return values.acknowledged === true ? null : 'Confirm the disclosure first.';
  return 'Unknown wizard step.';
}

/** A wizard instance. Values live only in this closure and are wiped by clear(). */
export function createLockWizardModel({now = Date.now} = {}) {
  let values = {policy: '', duration: 'until-close', minutes: 15, acknowledged: false}, index = 0;
  const steps = () => wizardSteps(values.policy);
  return {
    get values() { return values; },
    get step() { return steps()[index]; },
    get index() { return index; },
    get total() { return steps().length; },
    steps,
    set(patch) {
      const policyChanged = Object.hasOwn(patch, 'policy') && patch.policy !== values.policy;
      // Changing the policy never keeps factors collected for another policy; factors sent with the new policy stay.
      if (policyChanged) { values = {...values}; for (const key of ['pin', 'pinConfirm', 'password', 'passwordConfirm', 'totp', 'code']) delete values[key]; }
      values = {...values, ...patch};
      if (index >= steps().length) index = steps().length - 1;
    },
    async next() {
      const error = await validateStep(this.step, values, {now});
      if (error) return {ok: false, error};
      if (index < steps().length - 1) index++;
      return {ok: true};
    },
    back() { if (index > 0) index--; return index; },
    /** Credentials in the shape LockController.set expects, after every step validated again. */
    async credentials() {
      for (const step of steps()) { const error = await validateStep(step, values, {now}); if (error) throw new Error(error); }
      const result = {};
      for (const factor of LOCK_POLICIES[values.policy]) {
        if (factor === 'totp') { result.totp = structuredClone(values.totp); result.code = values.code; } else result[factor] = values[factor];
      }
      return {policy: values.policy, credentials: result, ...sessionFor(values.duration, values.minutes)};
    },
    clear() { values = {policy: '', duration: 'until-close', minutes: 15, acknowledged: false}; index = 0; },
  };
}

/** Names the exact element being locked, from what a person can see or hear, never from an internal id. */
export function describeLockTarget(element) {
  if (!element || element.nodeType !== 1) return {name: '', kind: 'element'};
  const tag = String(element.tagName || '').toLowerCase(), role = element.getAttribute?.('role') || '';
  const clean = value => String(value || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  let name = clean(element.getAttribute?.('aria-label'));
  const labelledBy = element.getAttribute?.('aria-labelledby');
  if (!name && labelledBy) name = clean(labelledBy.split(/\s+/).map(id => element.ownerDocument?.getElementById?.(id)?.textContent || '').join(' '));
  if (!name) name = clean(element.getAttribute?.('label') || element.label);
  if (!name) name = clean(element.getAttribute?.('title'));
  if (!name) name = clean(element.textContent);
  const kind = /tab$/.test(tag) || role === 'tab' ? 'tab'
    : /button/.test(tag) || role === 'button' ? 'button'
    : /text-field|select|checkbox|switch|slider|radio|input|textarea/.test(tag) ? 'field'
    : /menu-item/.test(tag) || role === 'menuitem' ? 'menu item'
    : role === 'row' || tag === 'tr' ? 'row'
    : /^h[1-6]$/.test(tag) ? 'heading'
    : tag === 'section' || tag === 'fieldset' || role === 'region' ? 'section'
    : 'element';
  return {name, kind};
}

/**
 * Places a panel beside its anchor: to the right when it fits, then the left, then below, then above, and always
 * clamped inside the viewport with a margin. Pure so every corner and window size can be tested.
 */
export function placeBeside(anchor, panel, viewport, {gap = 12, margin = 12} = {}) {
  const width = Math.min(panel.width, viewport.width - margin * 2), height = Math.min(panel.height, viewport.height - margin * 2);
  const clampX = x => Math.max(margin, Math.min(x, viewport.width - margin - width));
  const clampY = y => Math.max(margin, Math.min(y, viewport.height - margin - height));
  if (!anchor) return {left: clampX((viewport.width - width) / 2), top: margin, width, maxHeight: viewport.height - margin * 2, side: 'none'};
  const candidates = [
    ['right', anchor.right + gap, anchor.top, viewport.width - anchor.right - gap - margin >= width],
    ['left', anchor.left - gap - width, anchor.top, anchor.left - gap - margin >= width],
    ['below', anchor.left, anchor.bottom + gap, viewport.height - anchor.bottom - gap - margin >= height],
    ['above', anchor.left, anchor.top - gap - height, anchor.top - gap - margin >= height],
  ];
  const [side, x, y] = candidates.find(candidate => candidate[3]) || ['below', anchor.left, anchor.bottom + gap];
  return {left: clampX(x), top: clampY(y), width, maxHeight: viewport.height - margin * 2, side};
}

/** Groups a base32 secret in fours so it can be read aloud and typed without losing place. */
export const groupSecret = secret => String(secret || '').replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim();

/** A fresh 160-bit base32 secret, generated locally. */
export function generateSecret(random = bytes => crypto.getRandomValues(bytes)) {
  const data = random(new Uint8Array(20)); let bits = 0, acc = 0, value = '';
  for (const byte of data) { acc = (acc << 8) | byte; bits += 8; while (bits >= 5) { bits -= 5; value += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[(acc >> bits) & 31]; } }
  return value;
}
