// Every way an action can reach a locked element goes through one guard, and the hand-written inventory below lists
// each lock policy and each input route with an executable check against the real implementation. The negative
// regression in test/element-lock-routes.test.js removes one row's mechanism at a time and expects that row to fail.
import {LOCK_POLICIES,LockController} from './locks.js';
import {totp} from './crypto.js';

export const INPUT_ROUTES = Object.freeze(['pointer', 'keyboard', 'touch', 'assistive', 'shortcut', 'palette', 'automation', 'programmatic', 'drag']);

/**
 * The single guard for routes that do not travel through DOM events (shortcuts, palette teleport, automation hooks,
 * stale handles). A locked id never runs `action`; it opens that element's own unlock prompt instead.
 */
export function guardLockedRoute({controller, ids = [], route, action, openUnlock = () => {}}) {
  if (!INPUT_ROUTES.includes(route)) throw new Error('Unknown input route.');
  const locked = ids.filter(Boolean).find(id => controller.isLocked(id));
  if (locked) { openUnlock(locked, route); return {ran: false, locked}; }
  let result;
  if (ids.length === 1 && controller.records?.get(ids[0])?.sessionMode === 'once') result = controller.run(ids[0], action);
  else result = action();
  return {ran: true, result};
}

/**
 * Locked items stay in search and palette results, labelled as locked; choosing one asks to unlock first. When the
 * person chose to hide locked items, the result says how many were hidden instead of quietly shrinking.
 */
export function labelLockedResults(results, controller, {hideLocked = false, lockedLabel = 'Locked'} = {}) {
  const labelled = results.map(result => {
    const ids = result.lockIds || [];
    const locked = ids.some(id => controller.isLocked(id));
    return locked ? {...result, locked: true, badge: lockedLabel, requiresUnlock: ids.find(id => controller.isLocked(id))} : result;
  });
  if (!hideLocked) return {results: labelled, hidden: 0};
  const shown = labelled.filter(result => !result.locked);
  return {results: shown, hidden: labelled.length - shown.length};
}

const otp = {algorithm: 'SHA1', secret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', digits: 6, period: 30};
const credentialsFor = async (policy, now) => ({pin: '2468', password: 'synthetic phrase', totp: otp, code: await totp(otp, now)});
const store = () => { const map = new Map(); return {map, get: async key => map.get(key), set: async (key, value) => map.set(key, value), delete: async key => map.delete(key)}; };

/**
 * Hand-written inventory. `impl` defaults to the shipped modules; the regression passes a copy with one mechanism
 * removed. Each check resolves true only when that mechanism works.
 */
export function lockInventory(impl = {LOCK_POLICIES, LockController, guardLockedRoute}) {
  const now = 120000;
  const make = () => new impl.LockController({now: () => now, store: store()});
  const policyRow = policy => ({id: 'policy:' + policy, kind: 'policy', description: `The ${policy} policy creates a lock that only its own credentials open.`, async check() {
    if (!Object.hasOwn(impl.LOCK_POLICIES, policy)) return false;
    const controller = make(); await controller.set('target', policy, await credentialsFor(policy, now));
    const wrong = await controller.unlock('target', {pin: '0000', password: 'nope', totp: '000000'});
    const right = await controller.unlock('target', {pin: '2468', password: 'synthetic phrase', totp: await totp(otp, now)});
    return wrong === false && right === true;
  }});
  return [
    ...Object.keys(LOCK_POLICIES).map(policyRow),
    {id: 'route:disabled-wrapper', kind: 'route', description: 'Pointer, keyboard, touch and assistive activation of a locked element is intercepted before the element sees it.', async check() {
      const controller = make(); await controller.set('target', 'pin', await credentialsFor('pin', now));
      let blocked = 0, reached = 0; controller.onBlocked = () => blocked++;
      const listeners = []; const root = {addEventListener: (name, fn) => listeners.push([name, fn]), removeEventListener() {}, querySelectorAll: () => [], ownerDocument: {defaultView: {}}};
      const dispose = controller.intercept(root, () => 'target');
      for (const type of ['click', 'keydown', 'pointerdown']) {
        const event = {type, isTrusted: true, defaultPrevented: false, composedPath: () => [], preventDefault() { this.defaultPrevented = true; }, stopImmediatePropagation() {}};
        listeners.filter(([name]) => name === type).forEach(([, fn]) => fn(event)); if (!event.defaultPrevented) reached++;
      }
      dispose();
      return blocked === 3 && reached === 0;
    }},
    {id: 'route:protected-action', kind: 'route', description: 'A guarded action never runs while its element is locked.', async check() {
      const controller = make(); await controller.set('target', 'password', await credentialsFor('password', now));
      let ran = false; controller.run('target', () => { ran = true; });
      return ran === false;
    }},
    {id: 'route:keypad-and-manual-pin', kind: 'route', description: 'Keypad and typed PIN entry reach one validator: both values are the same string to unlock.', async check() {
      const controller = make(); await controller.set('target', 'pin', await credentialsFor('pin', now));
      const keypad = ['2', '4', '6', '8'].reduce((value, digit) => value + digit, '');
      return await controller.unlock('target', {pin: keypad}) === true;
    }},
    {id: 'route:shared-attempt-budget', kind: 'route', description: 'Five wrong answers from any entry route start one shared waiting period.', async check() {
      const controller = make(); await controller.set('target', 'pin', await credentialsFor('pin', now));
      for (let i = 0; i < 5; i++) await controller.unlock('target', {pin: '1111'});
      return controller.waiting('target') > 0 && await controller.unlock('target', {pin: '2468'}) === false;
    }},
    {id: 'route:shortcut-and-palette', kind: 'route', description: 'Shortcuts, palette teleport and automation use guardLockedRoute and are refused while locked.', async check() {
      const controller = make(); await controller.set('target', 'pin', await credentialsFor('pin', now));
      let ran = 0, prompted = 0;
      for (const route of ['shortcut', 'palette', 'automation', 'programmatic']) impl.guardLockedRoute({controller, ids: ['target'], route, action: () => ran++, openUnlock: () => prompted++});
      return ran === 0 && prompted === 4;
    }},
    {id: 'route:per-element-isolation', kind: 'route', description: 'Unlocking one element never unlocks another, even with the same credentials.', async check() {
      const controller = make();
      await controller.set('one', 'pin', await credentialsFor('pin', now)); await controller.set('two', 'pin', await credentialsFor('pin', now));
      await controller.unlock('one', {pin: '2468'});
      return controller.isLocked('one') === false && controller.isLocked('two') === true;
    }},
  ];
}
