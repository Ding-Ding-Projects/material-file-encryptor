// The tray card's live controls: the bounded view carries the quick-setting tiles with their explanations, the volume
// slider and the backup status line, and a slider value reaches the main process only for a slider in the current view,
// with the card's nonce, clamped to the slider's range.
import test from 'node:test';
import assert from 'node:assert/strict';
import {trayCardView, trayCardBounds, createTrayCard} from '../src/main/tray-card.js';

test('the view keeps tiles with their explanations, a clamped slider and the status line', () => {
  const view = trayCardView({
    toggles: [{id: 'sound', label: 'Sound effects', icon: 'volume', info: 'Plays short sounds.', on: true}],
    sliders: [{id: 'volume', label: 'Sound volume', icon: 'volume', value: 140, min: 0, max: 100, step: 5}, {id: 'b', value: 'loud'}, {id: 'c'}],
    footer: {icon: 'cloud_done', text: 'Every change is backed up'},
    actions: [{id: 'quit', label: 'Quit', detail: 'Ctrl+Q', section: 2}]
  });
  assert.equal(view.toggles[0].info, 'Plays short sounds.');
  assert.deepEqual(view.sliders[0], {id: 'volume', label: 'Sound volume', icon: 'volume', info: '', min: 0, max: 100, step: 5, value: 100, enabled: true});
  assert.equal(view.sliders.length, 2, 'at most two sliders are kept');
  assert.equal(view.sliders[1].value, 0, 'a value that is not a number falls back to the minimum');
  assert.deepEqual(view.footer, {icon: 'cloud_done', text: 'Every change is backed up'});
  assert.equal(view.actions[0].detail, 'Ctrl+Q');
  assert.equal(trayCardView({}).footer, null);
});

test('the card is the board width', () => {
  assert.equal(trayCardBounds({x: 1800, y: 1040, width: 24, height: 24}, {x: 0, y: 0, width: 1920, height: 1040}, 600).width, 392);
});

function harness(view) {
  const handlers = new Map(), sets = [], actions = [];
  const ipcMain = {handle: (name, fn) => handlers.set(name, fn), on: (name, fn) => handlers.set(name, fn)};
  let created = null;
  class BrowserWindow {
    constructor(options) { this.options = options; this.webContents = {id: 7, on() {}, setWindowOpenHandler() {}, send() {}}; this.visible = false; created = this; }
    on() {} loadFile() { return Promise.resolve(); } isDestroyed() { return false; } isVisible() { return this.visible; }
    setBounds() {} show() { this.visible = true; } focus() {} hide() { this.visible = false; } destroy() {}
  }
  const card = createTrayCard({BrowserWindow, ipcMain, screen: null, preloadPath: 'p', pagePath: 'q', getView: () => view, onAction: id => actions.push(id), onSet: (id, value) => sets.push([id, value])});
  return {card, handlers, sets, actions, window: () => created};
}

test('a slider value needs the nonce, a known slider and a number, and is clamped', async () => {
  const view = {sliders: [{id: 'volume', label: 'Sound volume', min: 0, max: 100, step: 5, value: 60}], actions: [{id: 'quit', label: 'Quit'}]};
  const {card, handlers, sets, window} = harness(view);
  await card.show({x: 0, y: 0, width: 1, height: 1});
  assert.equal(window().options.transparent, true, 'the window is transparent so the card corners show');
  const {nonce} = await handlers.get('tray-card:view')({sender: {id: 7}});
  const set = handlers.get('tray-card:set');
  set({sender: {id: 7}}, 'wrong', 'volume', 40);
  set({sender: {id: 8}}, nonce, 'volume', 40);
  set({sender: {id: 7}}, nonce, 'brightness', 40);
  set({sender: {id: 7}}, nonce, 'volume', Number.NaN);
  set({sender: {id: 7}}, nonce, 'volume', 250);
  set({sender: {id: 7}}, nonce, 'volume', 42.4);
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.deepEqual(sets, [['volume', 100], ['volume', 42]]);
});
