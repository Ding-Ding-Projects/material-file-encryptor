import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMomentStage, MAX_ANIMATED_NODES, MOMENT_KINDS} from '../src/renderer/features/moments/moment-stage.js';
import {createMomentWiring} from '../src/renderer/features/moments/wiring.js';
import {createMomentsPreference, MOMENTS_STORAGE_KEY} from '../src/renderer/features/moments/preference.js';
import {MOTION_KINDS, builtInProfile, defaultState, validateState, validateProfile} from '../src/renderer/motion/motion-tokens.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

// A tiny document: just enough surface for the stage, with every animate call recorded.
class FakeNode {
  constructor(doc, tag) {
    this.doc = doc; this.tag = tag; this.className = ''; this.children = []; this.attrs = {}; this.dataset = {}; this.listeners = {};
    this.parent = null; this.textContent = ''; this.animations = []; this.styleProps = {}; this.focused = false;
    this.style = {setProperty: (name, value) => { this.styleProps[name] = value; }};
  }
  get isConnected() { return this.doc.contains(this); }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  append(...nodes) { for (const node of nodes) { node.parent = this; this.children.push(node); } }
  remove() { if (this.parent) { this.parent.children = this.parent.children.filter(node => node !== this); this.parent = null; } }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  focus() { this.doc.activeElement = this; this.focused = true; }
  getBoundingClientRect() { return {left: 100, top: 100, width: 40, height: 40}; }
  animate(frames, options) {
    const animation = {frames, options, cancelled: false, cancel() { this.cancelled = true; }};
    this.animations.push(animation); this.doc.allAnimations.push(animation);
    return animation;
  }
  all() { return [this, ...this.children.flatMap(child => child.all())]; }
}
function fakeDoc() {
  const doc = {allAnimations: [], listeners: {}, hidden: false, defaultView: {innerWidth: 1000, innerHeight: 700}};
  doc.createElement = tag => new FakeNode(doc, tag);
  doc.createElementNS = (ns, tag) => new FakeNode(doc, tag);
  doc.body = new FakeNode(doc, 'body');
  doc.activeElement = doc.body;
  doc.contains = node => { for (let n = node; n; n = n.parent) if (n === doc.body) return true; return false; };
  doc.addEventListener = (type, fn) => { (doc.listeners[type] ||= []).push(fn); };
  doc.removeEventListener = (type, fn) => { doc.listeners[type] = (doc.listeners[type] || []).filter(item => item !== fn); };
  doc.fire = (type, event = {}) => { for (const fn of [...(doc.listeners[type] || [])]) fn({preventDefault() {}, ...event}); };
  doc.overlays = () => doc.body.children.filter(node => node.className.includes('moment-stage'));
  return doc;
}
function fakeMotion({reduced = false, master = true, disabled = []} = {}) {
  const profile = builtInProfile();
  profile.master = master;
  for (const id of disabled) profile.kinds[id].enabled = false;
  return {snapshot: () => ({reduced, state: {profile}})};
}
function harness(options = {}) {
  const doc = options.doc || fakeDoc();
  const timers = [];
  const cues = [];
  const stage = createMomentStage({
    doc, motion: options.motion || fakeMotion(), enabled: options.enabled || (() => true),
    playCue: kind => cues.push(kind), setTimer: (fn, ms) => { timers.push({fn, ms}); return timers.length; }, clearTimer: () => {}
  });
  return {doc, stage, timers, cues};
}
const ALLOWED = new Set(['transform', 'opacity', 'clipPath', 'strokeDashoffset', 'offset']);

test('play returns at once, never throws, and reports every kind by name', () => {
  const {stage, doc} = harness();
  for (const kind of Object.keys(MOMENT_KINDS).filter(name => name !== 'alarm')) {
    const handle = stage.play(kind, {driveId: 'drive-1', driveName: 'Photos'});
    assert.ok(handle, kind);
    assert.equal(doc.overlays().length, 1, `${kind} leaves one overlay`);
  }
  assert.equal(stage.play('not-a-moment'), null);
  const broken = fakeDoc();
  broken.body.append = () => { throw new Error('layout is gone'); };
  assert.equal(harness({doc: broken}).stage.play('unlock', {driveId: 'x'}), null);
});

test('the overlay is hidden from assistive technology, takes no focus, and animates only safe properties on a bounded node count', () => {
  const {stage, doc} = harness();
  for (const kind of Object.keys(MOMENT_KINDS).filter(name => name !== 'alarm')) {
    doc.allAnimations.length = 0;
    stage.play(kind, {driveId: 'drive-1', driveName: 'Photos', anchor: doc.body});
    const overlay = doc.overlays()[0];
    assert.equal(overlay.attrs['aria-hidden'], 'true', kind);
    assert.equal(doc.activeElement, doc.body, `${kind} took no focus`);
    assert.ok(doc.allAnimations.length > 0 && doc.allAnimations.length <= MAX_ANIMATED_NODES, `${kind} animates ${doc.allAnimations.length} nodes`);
    for (const animation of doc.allAnimations) for (const frame of animation.frames) for (const key of Object.keys(frame)) assert.ok(ALLOWED.has(key), `${kind} animates ${key}`);
    assert.equal(overlay.all().filter(node => node.attrs.style !== undefined).length, 0, 'no style attributes');
  }
});

test('a newer moment replaces an older one and the older one is cancelled and removed', () => {
  const {stage, doc} = harness();
  stage.play('unlock', {driveId: 'a'});
  const first = doc.allAnimations.slice();
  stage.play('lock', {driveId: 'a'});
  assert.equal(doc.overlays().length, 1);
  assert.equal(doc.overlays()[0].dataset.moment, 'lock');
  assert.ok(first.every(animation => animation.cancelled));
});

test('any key or click skips, calls onSkip and removes everything', () => {
  for (const type of ['keydown', 'pointerdown']) {
    const {stage, doc} = harness();
    let skipped = 0;
    stage.play('create', {driveId: 'a', onSkip: () => skipped++});
    doc.fire(type);
    assert.equal(skipped, 1);
    assert.equal(doc.overlays().length, 0);
    assert.equal((doc.listeners.keydown || []).length + (doc.listeners.pointerdown || []).length + (doc.listeners.visibilitychange || []).length, 0, 'listeners are released');
  }
});

test('the timer ends a moment by itself and a hidden document removes it', () => {
  const {stage, doc, timers} = harness();
  stage.play('backup-done', {driveId: 'a'});
  assert.equal(timers.length, 1);
  assert.ok(timers[0].ms >= 500 && timers[0].ms <= 3500);
  timers[0].fn();
  assert.equal(doc.overlays().length, 0);
  stage.play('delete', {driveId: 'a'});
  doc.hidden = true; doc.fire('visibilitychange');
  assert.equal(doc.overlays().length, 0);
});

test('nothing animates under reduced motion, the master switch, a disabled kind or the Dramatic moments switch', () => {
  for (const options of [{motion: fakeMotion({reduced: true})}, {motion: fakeMotion({master: false})}, {motion: fakeMotion({disabled: ['moment-unlock']})}, {enabled: () => false}]) {
    const {stage, doc, timers} = harness(options);
    assert.equal(stage.play('unlock', {driveId: 'a'}), null);
    assert.equal(doc.overlays().length, 0);
    assert.equal(doc.allAnimations.length, 0);
    assert.equal(timers.length, 0);
  }
});

test('the alarm is a persistent modal alertdialog with the exact reason, focus trap, Escape and focus return', () => {
  const {stage, doc, timers} = harness();
  const opener = doc.createElement('button'); doc.body.append(opener); opener.focus();
  let ran = 0;
  stage.play('alarm', {reason: 'Disk E: ran out of space.', actions: [{label: 'Open storage', run: () => ran++}]});
  const dialog = doc.body.all().find(node => node.attrs.role === 'alertdialog');
  assert.ok(dialog);
  assert.equal(dialog.attrs['aria-modal'], 'true');
  const body = dialog.all().find(node => node.className === 'moment-alarm__body');
  assert.equal(body.textContent, 'Disk E: ran out of space.');
  const buttons = dialog.all().filter(node => node.tag === 'button');
  assert.equal(buttons.length, 2);
  assert.equal(doc.activeElement, buttons[1], 'focus starts on Dismiss');
  assert.equal(timers.length, 0, 'an alarm never times out');
  doc.fire('keydown', {key: 'Tab'});
  assert.equal(doc.activeElement, buttons[0], 'Tab wraps within the dialog');
  doc.fire('keydown', {key: 'Tab', shiftKey: true});
  assert.equal(doc.activeElement, buttons[1], 'Shift+Tab wraps backwards');
  doc.fire('keydown', {key: 'a'}); doc.fire('pointerdown');
  assert.ok(doc.body.all().includes(dialog), 'other keys and clicks never dismiss an alarm');
  assert.equal(stage.play('unlock', {driveId: 'x'}), null, 'ordinary moments wait while an alarm is open');
  doc.fire('keydown', {key: 'Escape'});
  assert.ok(!doc.body.all().includes(dialog));
  assert.equal(doc.activeElement, opener, 'focus returns to where it was');
  stage.play('alarm', {reason: 'Again', actions: [{label: 'Open storage', run: () => ran++}]});
  doc.body.all().find(node => node.className === 'moment-alarm__action').listeners.click[0]();
  assert.equal(ran, 1);
});

test('alarms queue, need real reason text, still show under reduced motion without animating, and obey the switch', () => {
  const {stage, doc} = harness({motion: fakeMotion({reduced: true})});
  assert.equal(stage.play('alarm', {}), null);
  assert.equal(stage.play('alarm', {reason: '   '}), null);
  stage.play('alarm', {reason: 'First'});
  stage.play('alarm', {reason: 'Second'});
  assert.equal(doc.allAnimations.length, 0);
  const texts = () => doc.body.all().filter(node => node.className === 'moment-alarm__body').map(node => node.textContent);
  assert.deepEqual(texts(), ['First']);
  doc.fire('keydown', {key: 'Escape'});
  assert.deepEqual(texts(), ['Second']);
  doc.fire('keydown', {key: 'Escape'});
  assert.deepEqual(texts(), []);
  assert.equal(harness({enabled: () => false}).stage.play('alarm', {reason: 'x'}), null);
});

test('the preference defaults on, persists, validates and survives corrupt storage', () => {
  const map = new Map();
  const storage = {getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value)};
  const preference = createMomentsPreference({storage});
  assert.equal(preference.get(), true);
  preference.set(false);
  assert.equal(JSON.parse(map.get(MOMENTS_STORAGE_KEY)).enabled, false);
  assert.equal(createMomentsPreference({storage}).get(), false, 'persists across restarts');
  assert.throws(() => preference.set('no'), /on or off/);
  map.set(MOMENTS_STORAGE_KEY, '{not json'); assert.equal(preference.get(), true);
  map.set(MOMENTS_STORAGE_KEY, JSON.stringify({version: 2, enabled: false})); assert.equal(preference.get(), true);
  assert.equal(createMomentsPreference({storage: {getItem() { throw new Error('blocked'); }}}).get(), true);
});

test('the motion editor lists the moments group and saved profiles without those kinds still migrate', () => {
  const moments = MOTION_KINDS.filter(kind => kind.group === 'moments').map(kind => kind.id);
  assert.deepEqual(moments, ['moment-unlock', 'moment-lock', 'moment-create', 'moment-backup', 'moment-restore', 'moment-delete', 'moment-alarm']);
  const old = builtInProfile();
  for (const id of moments) delete old.kinds[id];
  const state = validateState({version: 1, activeId: 'expressive', profile: old, custom: {Mine: {...old, name: 'Mine'}}});
  for (const id of moments) assert.deepEqual(state.profile.kinds[id], defaultState().profile.kinds[id], id);
  assert.deepEqual(validateProfile({version: 1, kinds: {'moment-delete': {duration: 900}}}).kinds['moment-delete'].duration, 900);
  assert.throws(() => validateProfile({version: 1, kinds: {'moment-nonsense': {}}}), /Unknown motion kind/);
});

test('wiring never throws, passes drive details, and a backup celebrates only when it really succeeds', async () => {
  const calls = [];
  const stage = {play: (kind, opts) => { calls.push([kind, opts]); return {}; }};
  const wiring = createMomentWiring({stage, getDrive: () => ({driveId: 'd1', driveName: 'Work'})});
  assert.equal(wiring.unlock(), true);
  assert.deepEqual(calls.at(-1), ['unlock', {driveId: 'd1', driveName: 'Work'}]);
  calls.length = 0;
  assert.equal(await wiring.backup(async () => 'ok'), 'ok');
  assert.deepEqual(calls.map(call => call[0]), ['backup-start', 'backup-done']);
  calls.length = 0;
  assert.equal((await wiring.backup(async () => ({ cancelled: true }))).cancelled, true);
  assert.deepEqual(calls.map(call => call[0]), ['backup-start'], 'a cancelled backup never celebrates');
  calls.length = 0;
  await assert.rejects(wiring.backup(async () => { throw new Error('upload failed'); }), /upload failed/);
  assert.deepEqual(calls.map(call => call[0]), ['backup-start'], 'a failed backup never celebrates');
  const hostile = createMomentWiring({stage: {play() { throw new Error('boom'); }}, getDrive() { throw new Error('no drive'); }});
  assert.equal(hostile.lock(), false);
  assert.equal(createMomentWiring({}).restore(), false);
});

test('the app fires moments only after the real result is known, and keeps the plain effects', () => {
  const app = read('src/renderer/app.js');
  assert.match(app, /const played = result.ok \? moments.unlock\(\) : moments.unlockRefused\(\)/);
  assert.match(app, /if \(!played && dialogFallback\) unlockMotion\.play\(result\.ok \? 'success' : 'failure'\)/);
  assert.match(app, /if \(unlocking\) playUnlockOutcome\(result, true\)/);
  assert.match(app, /async function unlockInline[\s\S]*?await run\('Mounting drive…',\(\) => api\.unlock\(options\)[\s\S]*?playUnlockOutcome\(result\)/);
  assert.match(app, /const result=await run\('Locking drive…',\(\) => api\.lock\(\),'Drive locked\.'\); if\(result\?\.ok\)moments\.lock\(\)/);
  assert.match(app, /if\(!removed\?\.ok\)return;[\s\S]*?done=Number\(result\.deletedCount\)\|\|0[\s\S]*?if\(done>0\)moments\.remove\(\)/);
  assert.match(app, /if\(result\?\.ok\)\{if\(moment\)moments\[moment\]\(\);recycledSelection\.clear\(\)/);
  assert.match(app, /api\.restoreVersion\(id\),'restore'/);
  assert.equal((app.match(/api\.restoreDeleted\((?:original|ids)\),'undo'/g) || []).length, 2);
  assert.ok(app.includes('splitFinished:()=>moments.splitDone()'), 'the split moment follows a finished split job');
  assert.ok(!app.includes('if(applied?.ok)moments.splitDone()'), 'changing the part size is not a split');
  assert.match(app, /autoBackupNow:\(\.\.\.args\)=>moments\.backup\(\(\)=>api\.autoBackupNow\(\.\.\.args\)\)/);
  assert.match(app, /createMomentStage\(\{doc:document,motion:motionController[^}]*enabled:\(\)=>momentsPreference\.get\(\)\}\)/);
  // Lock and delete call moments only after awaiting their own result, never before it.
  assert.ok(app.indexOf("await run('Locking drive…'") < app.indexOf('moments.lock()'));
  assert.ok(app.indexOf("await run('Deleting files…'") < app.indexOf('moments.remove()'));
});

test('the stage keeps the page content security policy: no inline styles, no injected markup', () => {
  const stage = read('src/renderer/features/moments/moment-stage.js');
  for (const bad of ["setAttribute('style'", 'cssText', 'innerHTML', 'insertAdjacentHTML', "createElement('style')", 'eval(', 'new Function']) assert.ok(!stage.includes(bad), bad);
  assert.match(read('src/renderer/index.html'), /href="features\/moments\/moments\.css"/);
  assert.ok(!/<style/i.test(stage));
  const css = read('src/renderer/features/moments/moments.css');
  assert.match(css, /\.moment-stage\{[^}]*pointer-events:none/);
  assert.match(css, /data-motion="reduced"\] \.moment-stage/);
  assert.match(css, /data-low-stimulation="true"\] \.moment-stage/);
});

test('every moment except the alarm has a result card headline, and the card never takes pointer events', async () => {
  const {RESULT_TITLES} = await import('../src/renderer/features/moments/moment-stage.js');
  for (const kind of Object.keys(MOMENT_KINDS).filter(kind => kind !== 'alarm')) assert.ok(RESULT_TITLES[kind], kind);
  const css = readFileSync(new URL('../src/renderer/features/moments/moments.css', import.meta.url), 'utf8');
  assert.match(css, /\.moment-card\{[^}]*pointer-events:none/);
  const i18n = readFileSync(new URL('../src/renderer/i18n.js', import.meta.url), 'utf8');
  for (const title of Object.values(RESULT_TITLES)) assert.ok(i18n.includes(`"${title}":`) || i18n.includes(`'${title}':`), `${title} has Cantonese`);
});

// The packaged app showed "Dismiss The fine print has nowhere to hide." on the alarm button: the label was
// translated as a message, which appends the humour line. Labels must stay labels.
test('the alarm title and Dismiss button never carry the humour line that messages get', () => {
  const doc = fakeDoc();
  const stage = createMomentStage({doc, motion: fakeMotion(), enabled: () => true, playCue: () => {}, setTimer: () => 1, clearTimer: () => {},
    translate: (text, options = {}) => options.message ? `${text} The fine print has nowhere to hide.` : text});
  stage.play('alarm', {reason: 'Real-time sync stopped.'});
  const dialog = doc.body.all().find(node => node.attrs.role === 'alertdialog');
  const button = dialog.all().find(node => node.tag === 'button');
  assert.equal(button.textContent, 'Dismiss');
  assert.equal(dialog.all().find(node => node.className === 'moment-alarm__title').textContent, 'Something went wrong');
});
