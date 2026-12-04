// Take a tour: the tour rules (start, Back, Skip this step, Next, close, resume, a missing element), the tour
// catalogue, target lookup and card placement. The page layer is checked against its source; it is not
// installed-application evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createTourSession, defineTour, readTourProgress, shouldOfferTour, markOffered, placeCard, TOUR_STORAGE_KEY} from '../src/renderer/features/tour/model.js';
import {APP_TOUR, DESTINATION_TOURS, pageTour, tourFor} from '../src/renderer/features/tour/steps.js';
import {resolveTarget} from '../src/renderer/features/tour/coach.js';
import {tourText, TOUR_COPY} from '../src/renderer/features/tour/copy.js';

const memory = () => { const map = new Map(); return {map, getItem: key => map.has(key) ? map.get(key) : null, setItem: (key, value) => map.set(key, String(value))}; };
const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const three = defineTour({id: 'demo', title: {en: 'Demo', yue: '示範'}, steps: ['a', 'b', 'c'].map(id => ({id, target: '#' + id, title: {en: id, yue: id}, body: {en: id, yue: id}}))});

test('start, Next, Back, Skip this step and finish', () => {
  const session = createTourSession({tour: three, storage: memory()});
  let view = session.start();
  assert.equal(view.number, 1); assert.equal(view.total, 3); assert.equal(view.first, true); assert.equal(view.status, 'running');
  view = session.back(); assert.equal(view.number, 1, 'Back on the first step stays');
  view = session.next(); assert.equal(view.stepId, 'b');
  view = session.back(); assert.equal(view.stepId, 'a');
  view = session.skip(); assert.equal(view.stepId, 'b'); assert.deepEqual(view.skipped, ['a']);
  view = session.next(); assert.equal(view.last, true);
  view = session.next(); assert.equal(view.status, 'finished');
});

test('close keeps the place and the next start resumes there', () => {
  const storage = memory();
  const first = createTourSession({tour: three, storage});
  first.start(); first.next(); first.close();
  assert.equal(first.status, 'closed');
  const again = createTourSession({tour: three, storage});
  assert.equal(again.resumable, true);
  assert.equal(again.start().stepId, 'b', 'resumes where it stopped');
  assert.equal(createTourSession({tour: three, storage}).start({fromStart: true}).stepId, 'a');
});

test('a step whose element is missing is shown as missing with its reveal, never thrown', () => {
  const session = createTourSession({tour: three, storage: memory(), locate: step => step.id === 'b' ? {state: 'missing', reveal: 'page'} : {state: 'ready'}});
  session.start();
  assert.equal(session.snapshot().target, 'ready');
  const view = session.next();
  assert.equal(view.target, 'missing'); assert.equal(view.reveal, 'page');
  assert.equal(session.next().stepId, 'c', 'the tour goes on past a missing element');
});

test('damaged saved progress starts fresh', () => {
  const storage = memory(); storage.setItem(TOUR_STORAGE_KEY, '{not json');
  assert.deepEqual(readTourProgress(storage), {tours: {}, offered: false});
  storage.setItem(TOUR_STORAGE_KEY, JSON.stringify({tours: {demo: {status: 'weird', index: 999}}}));
  assert.deepEqual(readTourProgress(storage).tours.demo, {status: 'new', index: 0, skipped: []});
});

test('offered once, only after the setup guide, never in School mode or during work', () => {
  const storage = memory(), progress = () => readTourProgress(storage);
  assert.equal(shouldOfferTour({progress: progress(), onboardingStatus: 'in-progress'}), false);
  assert.equal(shouldOfferTour({progress: progress(), onboardingStatus: 'new'}), false);
  assert.equal(shouldOfferTour({progress: progress(), onboardingStatus: 'finished', school: true}), false);
  assert.equal(shouldOfferTour({progress: progress(), onboardingStatus: 'dismissed', busy: true}), false);
  assert.equal(shouldOfferTour({progress: progress(), onboardingStatus: 'finished'}), true);
  markOffered(storage);
  assert.equal(shouldOfferTour({progress: progress(), onboardingStatus: 'finished'}), false);
});

test('every tour is complete in English and Cantonese and the catalogue covers the main pages', () => {
  for (const tour of [APP_TOUR, ...DESTINATION_TOURS]) for (const step of tour.steps) { assert.ok(step.title.yue && step.body.yue, `${tour.id}/${step.id}`); assert.ok(step.target); }
  assert.deepEqual(DESTINATION_TOURS.map(tour => tour.view).sort(), ['drive', 'help', 'history', 'recycle', 'settings']);
  assert.equal(tourFor('app'), APP_TOUR); assert.equal(tourFor('history').id, 'history');
  const page = tourFor('page:converter', new Map([['converter', {en: 'Converter', yue: '轉換工具'}]]));
  assert.equal(page.steps.length, 2); assert.match(page.steps[1].body.yue, /轉換工具/);
  assert.throws(() => defineTour({id: 'x', title: {en: 'x', yue: 'x'}, steps: [{id: 'a', target: '#a', title: {en: 'a'}, body: {en: 'a', yue: 'a'}}]}), /Cantonese/);
  assert.match(pageTour('x', 'X').title.en, /Tour of X/);
});

test('copy has Step N of M, Back, Skip this step, Next and a close label in both languages', () => {
  assert.equal(tourText('stepOf', 'en', {number: 2, total: 5}), 'Step 2 of 5 of this tour');
  assert.match(tourText('stepOf', 'yue', {number: 2, total: 5}), /第 2 步，共 5 步/);
  for (const key of ['back', 'skip', 'next', 'close', 'missing', 'takeTour']) assert.ok(TOUR_COPY[key].en && TOUR_COPY[key].yue, key);
  assert.match(tourText('skip', 'bilingual'), /Skip this step · 略過呢一步/);
});

test('targets resolve through shadow roots and alternatives', () => {
  const inner = {id: 'inner'};
  const host = {shadowRoot: {querySelector: selector => selector === '.search' ? inner : null}};
  const doc = {querySelector: selector => selector === 'mfe-top-bar' ? host : selector === '#b' ? {id: 'b'} : null};
  assert.equal(resolveTarget(doc, 'mfe-top-bar >>> .search'), inner);
  assert.equal(resolveTarget(doc, '#missing || #b').id, 'b');
  assert.equal(resolveTarget(doc, '#none'), null);
});

test('the card sits beside the element and stays inside the window', () => {
  const view = {width: 1000, height: 700};
  assert.equal(placeCard({top: 10, bottom: 50, left: 100, right: 200, width: 100, height: 40}, {width: 320, height: 180}, view).side, 'bottom');
  assert.equal(placeCard({top: 600, bottom: 650, left: 100, right: 200, width: 100, height: 50}, {width: 320, height: 180}, view).side, 'top');
  const edge = placeCard({top: 10, bottom: 50, left: 980, right: 1000, width: 20, height: 40}, {width: 320, height: 180}, view);
  assert.ok(edge.left + 320 <= 992);
});

test('the app offers the tour from Help, Settings and the command palette, with keyboard and reduced-motion paths', () => {
  const html = read('src/renderer/index.html'), index = read('src/renderer/features/tour/index.js'), coach = read('src/renderer/features/tour/coach.js'), css = read('src/renderer/features/tour/tour.css'), wiring = read('src/renderer/features/shell/assistance.js');
  assert.match(html, /id="help-tour-slot"/); assert.match(html, /id="settings-tour-slot"/); assert.match(html, /features\/tour\/tour\.css/);
  assert.match(wiring, /take-tour-button/); assert.match(wiring, /settings-take-tour/); assert.match(wiring, /tour\.commands\(\)/);
  assert.match(index, /id: 'tour:app'/);
  assert.match(coach, /'Escape'/); assert.match(coach, /'ArrowRight'/); assert.match(coach, /'ArrowLeft'/); assert.match(coach, /aria-live/); assert.match(coach, /aria-modal', 'false'/);
  assert.match(css, /prefers-reduced-motion/); assert.match(css, /data-low-stimulation=true/); assert.match(css, /forced-colors/);
});
