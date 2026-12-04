// The website's Base64 toolkit. Everything runs in this browser and nothing is uploaded: standard, URL-safe and MIME
// variants, padding and line length, strict decoding with exact offsets, text encodings, data: URLs, streamed files of
// any size with pause, cancel and a SHA-256 round trip, a safe preview, history with undo and redo, and every import
// and export kind. Browsers save through their own download, so a file is never written over.
import {encodeBytes, decodeToBytes, toHexView, buildDataUri, parseDataUri, Base64Error, base64NameFor, originalNameFrom, sniffType, MAX_TEXT_BYTES} from '../../../src/shared/toolbox/base64-codec.js';
import {createLiveChart} from '../../../src/shared/surface/live-chart.js';
import {formatBytes} from '../../../src/shared/toolbox/chart-scale.js';
import {streamEncode, streamDecode, createJobControl, createConversionHistory, zipStore} from './base64-model.js';
import {make, pickText, mdButton, mdSwitch, downloadBlob, setButtonLabel} from './common.js';

export const TEXT_ENCODINGS = Object.freeze([['utf-8', 'UTF-8'], ['utf-16le', 'UTF-16 LE'], ['windows-1252', 'Windows-1252'], ['iso-8859-1', 'Latin-1']]);

/** Text to bytes in a chosen encoding. Characters that the encoding cannot hold fail with their exact position. */
export function textToBytes(text, encoding) {
  if (encoding === 'utf-16le') { const out = new Uint8Array(text.length * 2); for (let i = 0; i < text.length; i++) { out[i * 2] = text.charCodeAt(i) & 255; out[i * 2 + 1] = text.charCodeAt(i) >> 8; } return out; }
  if (encoding === 'windows-1252' || encoding === 'iso-8859-1') {
    const out = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); if (c > 255) throw new Base64Error('UNMAPPABLE', `The character at offset ${i} cannot be written in ${encoding}.`, i); out[i] = c; }
    return out;
  }
  return new TextEncoder().encode(text);
}
export function bytesToText(bytes, encoding) {
  try { return new TextDecoder(encoding, {fatal: true}).decode(bytes); }
  catch { throw new Base64Error('NOT_TEXT', 'The decoded bytes are not valid text in the selected encoding.'); }
}

export function mountSiteBase64(host, {doc = host.ownerDocument, storage = globalThis.localStorage, getLanguage = () => 'en', notify = () => {}} = {}) {
  const t = (en, yue) => pickText(getLanguage(), en, yue);
  const history = createConversionHistory(storage);
  const state = {mode: 'encode', variant: 'standard', pad: true, lineLength: 0, strict: false, encoding: 'utf-8', mime: 'application/octet-stream'};
  let job = null, decodedBytes = null, previewUrl = null, chart = null;

  const root = make(doc, 'section', {class: 'site-tool site-base64', 'aria-labelledby': 'site-base64-title'});
  host.append(root);
  const status = make(doc, 'p', {class: 'site-tool-status', role: 'status', 'aria-live': 'polite'});
  const say = (en, yue, error = false) => { status.textContent = t(en, yue); status.toggleAttribute('data-error', error); };
  const fail = error => {
    if (error instanceof Base64Error) { status.textContent = `${error.message}${Number.isInteger(error.offset) ? ` ${t(`(offset ${error.offset})`, `（位置 ${error.offset}）`)}` : ''}`; status.setAttribute('data-error', ''); if (Number.isInteger(error.offset)) selectOffset(error.offset); }
    else say(error?.message || 'Conversion failed.', error?.message || '轉換失敗。', true);
  };

  // ---- options
  const select = (label, value, options, onChange, id) => {
    const node = make(doc, 'md-outlined-select', {label, id});
    for (const [optionValue, text] of options) { const option = make(doc, 'md-select-option', {value: optionValue}, [make(doc, 'div', {slot: 'headline', text})]); option.selected = optionValue === value; node.append(option); }
    node.addEventListener('change', () => onChange(node.value));
    return node;
  };
  const input = make(doc, 'md-outlined-text-field', {type: 'textarea', rows: '7', label: '', id: 'site-base64-input', class: 'site-base64-text'});
  const output = make(doc, 'md-outlined-text-field', {type: 'textarea', rows: '7', label: '', id: 'site-base64-output', class: 'site-base64-text', readonly: true});
  const mimeField = make(doc, 'md-outlined-text-field', {label: '', id: 'site-base64-mime', value: state.mime});
  const lineField = make(doc, 'md-outlined-text-field', {type: 'number', min: '0', max: '1024', label: '', id: 'site-base64-line', value: '0'});
  function selectOffset(offset) { try { input.focus(); input.setSelectionRange?.(offset, offset + 1); } catch { /* the field may not support selection */ } }

  function options() { return {variant: state.variant, pad: state.pad, lineLength: state.variant === 'mime' ? 76 : Number(state.lineLength) || 0, strict: state.strict}; }
  function convertText() {
    const text = String(input.value || '');
    if (!text) { output.value = ''; say('Type or paste text to convert.', '輸入或者貼上要轉換嘅文字。'); return; }
    try {
      if (state.mode === 'encode') {
        const bytes = textToBytes(text, state.encoding);
        if (bytes.length > MAX_TEXT_BYTES) throw new Base64Error('TOO_LARGE', 'Text over 8 MiB: drop it as a file instead.');
        output.value = encodeBytes(bytes, options()); decodedBytes = null; clearPreview();
      } else {
        const bytes = decodeToBytes(text, {strict: state.strict, variant: state.variant});
        decodedBytes = bytes; const type = sniffType(bytes);
        output.value = type.mime === 'text/plain' ? bytesToText(bytes, state.encoding) : toHexView(bytes);
        preview(bytes, type);
      }
      history.record({kind: state.mode, summary: `${state.mode} ${text.length} → ${output.value.length}`, input: text, output: output.value, options: {...state}});
      say(state.mode === 'encode' ? 'Encoded on this device.' : 'Decoded on this device.', state.mode === 'encode' ? '已喺本機編碼。' : '已喺本機解碼。');
      renderHistory();
    } catch (error) { output.value = ''; fail(error); }
  }

  // ---- preview: images through an img element, text as text, everything else as hex. No document is ever rendered.
  const previewBox = make(doc, 'div', {class: 'site-base64-preview', 'aria-live': 'polite'});
  function clearPreview() { if (previewUrl) URL.revokeObjectURL(previewUrl); previewUrl = null; previewBox.replaceChildren(); }
  function preview(bytes, type) {
    clearPreview();
    const caption = make(doc, 'p', {class: 'site-feature-note', text: t(`Detected ${type.mime}, ${formatBytes(bytes.length)}.`, `偵測到 ${type.mime}，${formatBytes(bytes.length)}。`)});
    if (/^image\/(png|jpeg|gif|webp)$/.test(type.mime)) { previewUrl = URL.createObjectURL(new Blob([bytes], {type: type.mime})); previewBox.append(caption, make(doc, 'img', {src: previewUrl, alt: t('Decoded image preview', '解碼圖片預覽'), class: 'site-base64-image'})); }
    else if (type.mime === 'text/plain') previewBox.append(caption, make(doc, 'pre', {class: 'site-base64-pre', text: new TextDecoder().decode(bytes.subarray(0, 4096))}));
    else previewBox.append(caption, make(doc, 'pre', {class: 'site-base64-pre', text: toHexView(bytes, {limit: 1024})}));
  }

  // ---- files: streamed both ways, with pause, cancel, progress and a throughput chart of real measurements
  const progress = make(doc, 'md-linear-progress', {'aria-label': '', hidden: true, class: 'site-base64-progress'});
  const pause = mdButton(doc, 'outlined', '', 'pause', () => { if (!job) return; if (job.control.paused) { job.control.resume(); } else job.control.pause(); renderJob(); }, {hidden: true});
  const cancel = mdButton(doc, 'text', '', 'cancel', () => job?.control.cancel(), {hidden: true});
  const chartHost = make(doc, 'div', {class: 'site-base64-chart'});
  function renderJob() {
    const running = Boolean(job);
    progress.hidden = !running; pause.hidden = !running; cancel.hidden = !running;
    setButtonLabel(pause, job?.control.paused ? t('Resume', '繼續') : t('Pause', '暫停'));
    setButtonLabel(cancel, t('Cancel', '取消'));
    progress.setAttribute('aria-label', t('File conversion progress', '檔案轉換進度'));
  }
  async function convertFile(file) {
    if (job) { say('A file is already converting. Pause or cancel it first.', '已經有檔案轉換緊，請先暫停或者取消。', true); return; }
    const restoring = originalNameFrom(file.name);
    const control = createJobControl(); job = {control}; renderJob();
    if (!chart) chart = createLiveChart(chartHost, {title: {en: 'Conversion speed', yue: '轉換速度'}, unit: 'MB/s', format: value => value.toFixed(1), getLanguage, staleAfterMs: 10000});
    let last = {time: performance.now(), done: 0};
    const onProgress = ({done, total}) => {
      progress.value = total ? done / total : 1;
      const now = performance.now();
      if (now - last.time > 250) { chart.push(Date.now(), ((done - last.done) / 1048576) / ((now - last.time) / 1000)); last = {time: now, done}; }
    };
    const parts = [];
    try {
      if (restoring) {
        const result = await streamDecode({size: file.size, readText: (start, end) => file.slice(start, end).text(), options: {variant: state.variant}, control, onProgress, sink: bytes => parts.push(bytes)});
        downloadBlob(doc, restoring, new Blob(parts));
        history.record({kind: 'file-decode', summary: `${file.name} → ${restoring} · SHA-256 ${result.sha256}`});
        say(`Restored ${restoring} (${formatBytes(result.bytes)}). SHA-256 ${result.sha256}. Your browser saves it without replacing any file.`, `已還原 ${restoring}（${formatBytes(result.bytes)}）。SHA-256 ${result.sha256}。瀏覽器會另存，唔會覆蓋任何檔案。`);
      } else {
        const result = await streamEncode({size: file.size, readChunk: async (start, end) => new Uint8Array(await file.slice(start, end).arrayBuffer()), options: options(), control, onProgress, sink: text => parts.push(text)});
        if (!result.verified) throw new Error(t('The round trip did not reproduce the original. Nothing was saved.', '來回驗證同原檔唔一樣，冇儲存任何嘢。'));
        const name = base64NameFor(file.name);
        downloadBlob(doc, name, new Blob(parts, {type: 'text/plain'}));
        history.record({kind: 'file-encode', summary: `${file.name} → ${name} · SHA-256 ${result.sha256} verified`});
        say(`Saved ${name}. Round trip verified: SHA-256 ${result.sha256}.`, `已儲存 ${name}。來回驗證通過：SHA-256 ${result.sha256}。`);
      }
      renderHistory();
    } catch (error) { if (error.code === 'CANCELLED') say('Cancelled. Nothing was saved.', '已取消，冇儲存任何嘢。'); else fail(error); }
    finally { job = null; renderJob(); }
  }
  const filePicker = make(doc, 'mfe-file-picker', {id: 'site-base64-file', label: ''});
  filePicker.addEventListener('change', () => { const file = filePicker.files?.[0] || filePicker.input?.files?.[0]; if (file) convertFile(file); });
  const drop = make(doc, 'div', {class: 'site-base64-drop', tabindex: '0', role: 'group', 'aria-describedby': 'site-base64-drop-note'});
  const dropNote = make(doc, 'p', {id: 'site-base64-drop-note'});
  drop.append(dropNote);
  drop.addEventListener('dragover', event => { event.preventDefault(); drop.setAttribute('data-over', ''); });
  drop.addEventListener('dragleave', () => drop.removeAttribute('data-over'));
  drop.addEventListener('drop', event => { event.preventDefault(); drop.removeAttribute('data-over'); const file = event.dataTransfer?.files?.[0]; if (file) convertFile(file); });

  // ---- data: URLs
  function buildData() { try { const bytes = decodedBytes || textToBytes(String(input.value || ''), state.encoding); output.value = buildDataUri(bytes, String(mimeField.value || 'application/octet-stream')); history.record({kind: 'data-url', summary: `data: URL ${output.value.length}`, input: input.value, output: output.value}); renderHistory(); say('Built a data: URL.', '已建立 data: URL。'); } catch (error) { fail(error); } }
  function parseData() { try { const parsed = parseDataUri(String(input.value || '').trim()); decodedBytes = parsed.bytes; const type = sniffType(parsed.bytes); output.value = type.mime === 'text/plain' ? bytesToText(parsed.bytes, state.encoding) : toHexView(parsed.bytes); preview(parsed.bytes, type); say(`Parsed a ${parsed.mime} data: URL.`, `已解析 ${parsed.mime} data: URL。`); } catch (error) { fail(error); } }

  // ---- import and export
  async function pasteClipboard() { try { input.value = await doc.defaultView.navigator.clipboard.readText(); convertText(); } catch { say('Clipboard reading was not allowed. Paste with Ctrl+V instead.', '唔准讀剪貼簿，請用 Ctrl+V 貼上。', true); } }
  async function copyOutput() { try { await doc.defaultView.navigator.clipboard.writeText(String(output.value || '')); say('Copied.', '已複製。'); } catch { say('Copying was not allowed by the browser.', '瀏覽器唔准複製。', true); } }
  const saveText = () => downloadBlob(doc, 'base64.txt', new Blob([String(output.value || '')], {type: 'text/plain'}));
  const saveBytes = () => { if (!decodedBytes) { say('Decode something first.', '請先解碼內容。', true); return; } downloadBlob(doc, `decoded.${sniffType(decodedBytes).extension}`, new Blob([decodedBytes])); };
  const saveJson = () => downloadBlob(doc, 'base64-record.json', new Blob([JSON.stringify({schemaVersion: 1, mode: state.mode, options: options(), encoding: state.encoding, input: String(input.value || ''), output: String(output.value || ''), at: new Date().toISOString()}, null, 2)], {type: 'application/json'}));
  const saveZip = () => {
    const entries = history.entries.filter(entry => entry.output !== null && entry.output !== undefined && entry.output !== '');
    if (!entries.length) { say('There is nothing in the history to export yet.', '歷史入面暫時冇嘢可以匯出。', true); return; }
    const encoder = new TextEncoder();
    downloadBlob(doc, 'base64-history.zip', new Blob([zipStore(entries.map((entry, index) => ({name: `${String(index + 1).padStart(3, '0')}-${entry.kind}.txt`, bytes: encoder.encode(entry.output)})))], {type: 'application/zip'}));
  };

  // ---- history with undo and redo across reloads
  const historyList = make(doc, 'ol', {class: 'site-base64-history', 'aria-label': ''});
  const undo = mdButton(doc, 'text', '', 'undo', () => { const entry = history.undo(); if (entry) { input.value = entry.input ?? ''; output.value = entry.output ?? ''; } renderHistory(); });
  const redo = mdButton(doc, 'text', '', 'refresh', () => { const entry = history.redo(); if (entry) { input.value = entry.input ?? ''; output.value = entry.output ?? ''; } renderHistory(); });
  function renderHistory() {
    undo.disabled = !history.canUndo; redo.disabled = !history.canRedo;
    setButtonLabel(undo, t('Undo', '復原')); setButtonLabel(redo, t('Redo', '重做'));
    historyList.setAttribute('aria-label', t('Conversion history', '轉換歷史'));
    historyList.replaceChildren(...history.entries.slice(-20).reverse().map(entry => make(doc, 'li', {}, [make(doc, 'time', {datetime: entry.at, text: new Date(entry.at).toLocaleTimeString(getLanguage() === 'yue' ? 'zh-HK' : undefined, {hourCycle: 'h23'})}), make(doc, 'span', {text: ` ${entry.summary}`})])));
  }

  function render() {
    const modeEncode = mdButton(doc, state.mode === 'encode' ? 'filled' : 'outlined', t('Encode', '編碼'), 'upload', () => { state.mode = 'encode'; render(); convertText(); }, {'aria-pressed': String(state.mode === 'encode')});
    const modeDecode = mdButton(doc, state.mode === 'decode' ? 'filled' : 'outlined', t('Decode', '解碼'), 'download', () => { state.mode = 'decode'; render(); convertText(); }, {'aria-pressed': String(state.mode === 'decode')});
    input.label = state.mode === 'encode' ? t('Text to encode', '要編碼嘅文字') : t('Base64 to decode', '要解碼嘅 Base64');
    output.label = t('Result', '結果');
    mimeField.label = t('Media type for data: URLs', 'data: URL 媒體類型');
    lineField.label = t('Line length (0 = one line)', '每行長度（0 = 單行）');
    filePicker.setAttribute('label', t('Choose a file', '揀檔案'));
    dropNote.textContent = t('Drop a file here to save it as name.ext.base64.txt, or drop a .base64.txt file to get the original back with its name and extension. Files stream in pieces, so any size works.', '將檔案拖放到呢度就會存成 name.ext.base64.txt；拖放 .base64.txt 就會還原原本嘅檔名同副檔名。檔案會分段處理，幾大都得。');
    const variant = select(t('Variant', '格式'), state.variant, [['standard', t('Standard (RFC 4648)', '標準 (RFC 4648)')], ['url', t('URL-safe', 'URL 安全')], ['mime', t('MIME (76 columns)', 'MIME（每行 76 字元）')]], value => { state.variant = value; convertText(); }, 'site-base64-variant');
    const encoding = select(t('Text encoding', '文字編碼'), state.encoding, TEXT_ENCODINGS, value => { state.encoding = value; convertText(); }, 'site-base64-encoding');
    const pad = mdSwitch(doc, t('Padding (=)', '補位 (=)'), state.pad, value => { state.pad = value; convertText(); }, 'site-base64-pad');
    const strict = mdSwitch(doc, t('Strict decoding', '嚴格解碼'), state.strict, value => { state.strict = value; convertText(); }, 'site-base64-strict');
    root.replaceChildren(
      make(doc, 'h2', {id: 'site-base64-title', text: t('Base64 toolkit', 'Base64 工具')}),
      make(doc, 'p', {class: 'site-feature-note', text: t('Everything runs in this browser. Nothing is uploaded.', '全部喺呢個瀏覽器處理，唔會上載任何嘢。')}),
      make(doc, 'div', {class: 'site-tool-row', role: 'group', 'aria-label': t('Direction', '方向')}, [modeEncode, modeDecode]),
      make(doc, 'div', {class: 'site-tool-row site-tool-options'}, [variant, encoding, lineField, pad.row, strict.row]),
      make(doc, 'div', {class: 'site-tool-columns'}, [input, output]),
      make(doc, 'div', {class: 'site-tool-row'}, [
        mdButton(doc, 'filled-tonal', t('Paste from clipboard', '由剪貼簿貼上'), 'copy', pasteClipboard), mdButton(doc, 'text', t('Copy result', '複製結果'), 'copy', copyOutput),
        mdButton(doc, 'text', t('Save as text file', '存成文字檔'), 'save', saveText), mdButton(doc, 'text', t('Save decoded file', '儲存解碼檔案'), 'download', saveBytes),
        mdButton(doc, 'text', t('Export JSON record', '匯出 JSON 紀錄'), 'export', saveJson)]),
      make(doc, 'div', {class: 'site-tool-row'}, [mimeField, mdButton(doc, 'outlined', t('Build data: URL', '建立 data: URL'), 'link', buildData), mdButton(doc, 'outlined', t('Parse data: URL', '解析 data: URL'), 'search', parseData)]),
      status, previewBox,
      make(doc, 'h3', {text: t('Files', '檔案')}), make(doc, 'div', {class: 'site-tool-row'}, [filePicker, pause, cancel]), drop, progress, chartHost,
      make(doc, 'h3', {text: t('History', '歷史')}), make(doc, 'div', {class: 'site-tool-row'}, [undo, redo, mdButton(doc, 'text', t('Export history as .zip', '將歷史匯出成 .zip'), 'export', saveZip)]), historyList);
    renderJob(); renderHistory();
  }
  input.addEventListener('input', () => convertText());
  lineField.addEventListener('change', () => { state.lineLength = Math.max(0, Math.min(1024, Number(lineField.value) || 0)); convertText(); });
  render();
  return {
    convertText, convertFile, history,
    refreshLanguage() { render(); chart?.refreshLanguage(); },
    destroy() { job?.control.cancel(); clearPreview(); chart?.destroy(); root.remove(); },
  };
}
