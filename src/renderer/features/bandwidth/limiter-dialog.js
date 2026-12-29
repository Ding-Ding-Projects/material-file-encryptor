const TITLE = 'My brother is mad';
const MAX = 1048576;
const COPY = Object.freeze({
  intro: ['Limit this app\'s internet upload and download speed. 0 KB/s means unlimited. Other apps and command-line tools are not changed.', '限制呢個程式嘅網絡上載同下載速度。0 KB/s 即係唔限速。其他程式同命令列工具唔受影響。'],
  upload: ['Upload limit (KB/s)', '上載上限（KB/s）'],
  download: ['Download limit (KB/s)', '下載上限（KB/s）'],
  presets: ['Presets', '預設速度'],
  unlimited: ['No limit', '唔限速'],
  save: ['Save speed limits', '儲存速度上限'],
  close: ['Close', '關閉'],
  saved: ['Saved. New transfers use these limits; current waits are recalculated.', '已儲存。新傳輸會用呢個上限，目前等候亦會重新計算。'],
  invalid: ['Enter whole numbers from 0 to 1048576 KB/s for both upload and download.', '上載同下載都要輸入 0 至 1048576 KB/s 嘅整數。'],
  unavailable: ['The bandwidth settings bridge is unavailable. Update the desktop host and retry.', '速度上限橋接唔可用。請更新桌面主程式再試。'],
  active: ['Internet bandwidth is limited', '網絡速度已受限'],
  inactive: ['Internet bandwidth is not limited', '網絡速度未受限'],
  error: ['The speed limits could not be saved.', '速度上限儲存唔到。'],
  loading: ['Reading saved speed limits…', '正在讀取已儲存速度上限…'],
});

function localized(pair, language) { return language === 'yue' ? pair[1] : language === 'bilingual' ? `${pair[0]} · ${pair[1]}` : pair[0]; }
function textOf(value) { return Number.isSafeInteger(value) && value >= 0 && value <= MAX ? value : null; }

/** One global titlebar control and its dialog. It never changes operating-system or other-process network settings. */
export function installBandwidthLimiter({ doc, button, api, getLanguage = () => 'en', notify = () => {} } = {}) {
  if (!doc || !button) throw new TypeError('The global bandwidth button is required.');
  const T = key => localized(COPY[key], getLanguage());
  let dialog = null, fields = null, status = null, busy = false;
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-label', TITLE);
  button.title = TITLE;

  function mark(value) {
    const active = Number(value?.uploadKbps) > 0 || Number(value?.downloadKbps) > 0;
    button.dataset.limited = String(active);
    button.setAttribute('aria-description', active ? T('active') : T('inactive'));
  }
  async function readStatus() {
    if (typeof api?.bandwidthStatus !== 'function') throw Error(T('unavailable'));
    return api.bandwidthStatus();
  }
  async function refresh() {
    try { const value = await readStatus(); mark(value); return value; }
    catch (error) { button.dataset.unavailable = 'true'; throw error; }
  }
  function saveValues() {
    const uploadKbps = textOf(Number(fields.upload.value)), downloadKbps = textOf(Number(fields.download.value));
    if (uploadKbps === null || downloadKbps === null) { status.textContent = T('invalid'); status.dataset.tone = 'error'; return null; }
    return { uploadKbps, downloadKbps };
  }
  function setBusy(value) {
    busy = value;
    if (!dialog) return;
    for (const control of dialog.querySelectorAll('md-filled-button,md-outlined-button,md-outlined-text-field')) control.disabled = value;
  }
  async function save() {
    if (busy) return;
    const values = saveValues(); if (!values) return;
    if (typeof api?.setBandwidth !== 'function') { status.textContent = T('unavailable'); status.dataset.tone = 'error'; return; }
    setBusy(true); status.dataset.tone = '';
    try {
      const result = await api.setBandwidth(values);
      mark(result || values); status.textContent = T('saved'); status.dataset.tone = 'ok';
    } catch (error) {
      status.textContent = `${T('error')} ${String(error?.message || error)}`; status.dataset.tone = 'error';
      notify({ title: T('error'), message: String(error?.message || error), level: 'error' });
    } finally { setBusy(false); }
  }
  function close() { dialog?.close(); }
  function render() {
    if (!dialog) return;
    dialog.setAttribute('aria-label', TITLE);
    dialog.querySelector('[data-bandwidth-intro]').textContent = T('intro');
    dialog.querySelector('[data-bandwidth-upload-label]').textContent = T('upload');
    dialog.querySelector('[data-bandwidth-download-label]').textContent = T('download');
    dialog.querySelector('[data-bandwidth-presets-label]').textContent = T('presets');
    dialog.querySelector('[data-bandwidth-unlimited]').textContent = T('unlimited');
    dialog.querySelector('[data-bandwidth-save]').textContent = T('save');
    dialog.querySelector('[data-bandwidth-close]').textContent = T('close');
    if (status && !status.textContent) status.textContent = T('loading');
  }
  async function open() {
    if (dialog) { dialog.show(); return; }
    dialog = doc.createElement('md-dialog');
    dialog.dataset.bandwidthLimiter = 'true';
    const headline = doc.createElement('span'); headline.slot = 'headline'; headline.textContent = TITLE;
    const content = doc.createElement('div'); content.slot = 'content'; content.className = 'bandwidth-limiter-content';
    const intro = doc.createElement('p'); intro.dataset.bandwidthIntro = ''; intro.className = 'bandwidth-limiter-intro';
    const makeField = key => {
      const label = doc.createElement('label'); label.className = 'bandwidth-limiter-field';
      const caption = doc.createElement('span'); caption.dataset[`bandwidth${key[0].toUpperCase() + key.slice(1)}Label`] = '';
      const field = doc.createElement('md-outlined-text-field'); field.type = 'number'; field.min = '0'; field.max = String(MAX); field.step = '1'; field.inputMode = 'numeric'; field.required = true;
      label.append(caption, field); return { label, field };
    };
    const upload = makeField('upload'), download = makeField('download');
    fields = { upload: upload.field, download: download.field };
    const presetsLabel = doc.createElement('p'); presetsLabel.dataset.bandwidthPresetsLabel = ''; presetsLabel.className = 'bandwidth-limiter-presets-label';
    const presets = doc.createElement('div'); presets.className = 'bandwidth-limiter-presets';
    for (const value of [64, 256, 1024]) {
      const preset = doc.createElement('md-outlined-button'); preset.textContent = `${value} KB/s`;
      preset.addEventListener('click', () => { fields.upload.value = String(value); fields.download.value = String(value); status.textContent = ''; });
      presets.append(preset);
    }
    const unlimited = doc.createElement('md-outlined-button'); unlimited.dataset.bandwidthUnlimited = '';
    unlimited.addEventListener('click', () => { fields.upload.value = '0'; fields.download.value = '0'; status.textContent = ''; });
    presets.append(unlimited);
    status = doc.createElement('p'); status.className = 'bandwidth-limiter-status'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    content.append(intro, upload.label, download.label, presetsLabel, presets, status);
    const closeButton = doc.createElement('md-text-button'); closeButton.slot = 'actions'; closeButton.dataset.bandwidthClose = ''; closeButton.addEventListener('click', close);
    const saveButton = doc.createElement('md-filled-button'); saveButton.slot = 'actions'; saveButton.dataset.bandwidthSave = ''; saveButton.addEventListener('click', save);
    dialog.append(headline, content, closeButton, saveButton);
    dialog.addEventListener('closed', () => { dialog = null; fields = null; status = null; button.focus(); });
    doc.body.append(dialog); render();
    try {
      const value = await readStatus();
      fields.upload.value = String(value.uploadKbps ?? 0); fields.download.value = String(value.downloadKbps ?? 0);
      status.textContent = value.error || ''; status.dataset.tone = value.error ? 'error' : '';
      mark(value);
    } catch (error) { status.textContent = String(error?.message || error); status.dataset.tone = 'error'; }
    dialog.show();
  }
  const click = () => { void open().catch(error => notify({ title: TITLE, message: String(error?.message || error), level: 'error' })); };
  button.addEventListener('click', click);
  void refresh().catch(() => {});
  return {
    open, close, refresh,
    setLanguage() { if (dialog) render(); mark(button.dataset.limited === 'true' ? { uploadKbps: 1 } : { uploadKbps: 0, downloadKbps: 0 }); },
    get dialog() { return dialog; },
    destroy() { button.removeEventListener('click', click); close(); }
  };
}
