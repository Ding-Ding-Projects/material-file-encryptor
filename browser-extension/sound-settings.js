// The Settings controls for action sound effects: a switch, a volume, quiet hours and a test cue.
// The markup lives in options.html; this module only reads and writes the saved settings and keeps the
// visible state in step with them. The result is always shown as text as well, so nothing depends on audio.
import { readSound, applySound } from './sound-effects.js';

const copy = {
  heading: ['Sound effects', '音效'],
  enabled: ['Play short sounds for actions', '為操作播放短音效'],
  volume: ['Sound volume', '音量'],
  quiet: ['Quiet hours', '靜音時段'],
  quietStart: ['Quiet from (hour, 24-hour clock)', '靜音開始（時，24 小時制）'],
  quietEnd: ['Quiet until (hour, 24-hour clock)', '靜音結束（時，24 小時制）'],
  test: ['Play a test sound', '播放測試音效'],
  help: ['Sounds are optional and only add to what you already see on screen. Volume 0 is muted. Nothing here changes your computer\'s audio settings.', '音效只係額外提示，畫面上嘅結果一樣齊全。音量 0 即係靜音。呢度唔會改你部電腦嘅音訊設定。'],
};
const outcome = {
  off: ['Sound effects are off.', '音效已關閉。'],
  muted: ['Volume is 0, so nothing plays.', '音量係 0，所以唔會播放。'],
  quiet: ['Quiet hours are active, so nothing plays now.', '而家喺靜音時段，所以唔會播放。'],
  overlap: ['A sound was still playing, so this one was skipped.', '上一個音效仲未播完，今次略過。'],
  unavailable: ['This browser could not play audio. Everything else still works.', '呢個瀏覽器播放唔到聲音，其他功能照常。'],
  played: ['Test sound played.', '已播放測試音效。'],
  saved: ['Sound settings saved in this browser.', '音效設定已儲存喺呢個瀏覽器。'],
  'write-failed': ['Applied for this page but could not be saved.', '呢頁已套用，但儲存唔到。'],
  unreadable: ['Saved sound settings were unreadable; defaults are shown.', '已儲存嘅音效設定讀唔到，現正顯示預設值。'],
};
const pad = value => String(value).padStart(2, '0');

export function installSoundSettings({ doc, storage, service, language = () => 'en' }) {
  const $ = id => doc.getElementById(id);
  const text = pair => { const chosen = language(); return chosen === 'yue' ? pair[1] : chosen === 'bilingual' ? pair.join(' / ') : pair[0]; };
  let state = readSound(storage);
  let message = state.state === 'unavailable' ? 'unreadable' : null;
  const render = () => {
    const value = state.value;
    $('sound-heading').textContent = text(copy.heading);
    $('sound-help').textContent = text(copy.help);
    $('sound-test').textContent = text(copy.test);
    for (const [id, key] of [['sound-enabled', 'enabled'], ['sound-volume', 'volume'], ['sound-quiet', 'quiet'], ['sound-quiet-start', 'quietStart'], ['sound-quiet-end', 'quietEnd']]) $(id).setAttribute('aria-label', text(copy[key]));
    for (const [id, key] of [['sound-enabled-label', 'enabled'], ['sound-volume-label', 'volume'], ['sound-quiet-label', 'quiet'], ['sound-quiet-start-label', 'quietStart'], ['sound-quiet-end-label', 'quietEnd']]) $(id).textContent = text(copy[key]);
    $('sound-enabled').selected = value.enabled;
    $('sound-volume').value = value.volume;
    $('sound-volume').disabled = !value.enabled;
    $('sound-volume-value').textContent = `${value.volume}%`;
    $('sound-quiet').selected = value.quietEnabled;
    $('sound-quiet').disabled = !value.enabled;
    for (const [id, field] of [['sound-quiet-start', 'quietStart'], ['sound-quiet-end', 'quietEnd']]) { $(id).value = value[field]; $(id).disabled = !value.enabled || !value.quietEnabled; }
    $('sound-quiet-start-value').textContent = `${pad(value.quietStart)}:00`;
    $('sound-quiet-end-value').textContent = `${pad(value.quietEnd)}:00`;
    $('sound-test').disabled = !value.enabled;
    $('sound-status').textContent = message ? text(outcome[message]) : '';
  };
  const change = (patch, cue) => {
    const result = applySound(storage, state.value, patch);
    state = { value: result.value, state: result.state };
    message = result.state === 'write-failed' ? 'write-failed' : 'saved';
    render();
    if (cue) service.play(cue);
  };
  const on = (id, event, handler) => $(id).addEventListener(event, handler);
  on('sound-enabled', 'change', () => change({ enabled: $('sound-enabled').selected }, $('sound-enabled').selected ? 'saved' : null));
  on('sound-volume', 'change', () => change({ volume: Math.round(Number($('sound-volume').value)) }, 'saved'));
  on('sound-quiet', 'change', () => change({ quietEnabled: $('sound-quiet').selected }));
  on('sound-quiet-start', 'change', () => change({ quietStart: Math.round(Number($('sound-quiet-start').value)) }));
  on('sound-quiet-end', 'change', () => change({ quietEnd: Math.round(Number($('sound-quiet-end').value)) }));
  on('sound-test', 'click', () => { message = service.play('success'); render(); });
  render();
  // The one writer shared with the quick entries, so a value saved there and the controls here never drift apart.
  const update = patch => { try { change(patch, null); return message === 'write-failed' ? { ok: false, reason: 'save-failed' } : { ok: true }; } catch { return { ok: false, reason: 'invalid-value' }; } };
  return { render, update, current: () => state.value };
}
