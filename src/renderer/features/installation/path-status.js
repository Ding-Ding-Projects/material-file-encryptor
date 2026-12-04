// A small Settings card that says whether the app's command is on PATH, with the evidence behind it: the exact folder,
// how many PATH entries point at it, whether the launcher is ours, and whether a new terminal could run it. This file is
// logic and words only; the installation success and failure animation lives elsewhere.
import {localized} from '../../../shared/surface/registry.js';

export const PATH_STATUS_COPY = Object.freeze({
  title: ['Command on PATH', 'PATH 上嘅指令'],
  lead: ['Installing puts the mfe command on your PATH, so a new terminal can start the app.', '安裝會將 mfe 指令加入 PATH，開新嘅終端機就可以啟動應用程式。'],
  passed: ['✅ The command works from a new terminal.', '✅ 新開嘅終端機用得到呢個指令。'],
  failed: ['❌ Something is not right with the command on PATH.', '❌ PATH 上嘅指令有問題。'],
  incomplete: ['⏳ Not every check could be run yet.', '⏳ 仲未做晒所有檢查。'],
  unavailable: ['❔ This check needs the installed app on Windows.', '❔ 呢個檢查要喺 Windows 上已安裝嘅應用程式先做到。'],
  portable: ['❔ A portable copy never changes PATH.', '❔ 便攜版唔會改 PATH。'],
  folder: ['Folder', '資料夾'],
  'check-single-entry': ['One PATH entry', '一個 PATH 項目'],
  'check-entry-last': ['After every other entry', '排喺其他項目後面'],
  'check-launcher-ours': ['Launcher belongs to this app', '啟動器屬於呢個應用程式'],
  'check-command-runs': ['Runs from a new terminal', '新終端機行得到'],
  'check-others-untouched': ['Other entries untouched', '其他項目冇改'],
  'check-entry-removed': ['Entry removed', '項目已移除'],
  'check-launcher-removed': ['Launcher removed', '啟動器已移除'],
  'check-command-gone': ['Command no longer runs', '指令已經行唔到'],
  pass: ['Passed', '通過'], fail: ['Failed', '失敗'], skip: ['Not run', '未做'],
  recheck: ['Check again', '再檢查'],
});

export function pathStatusModel(proof) {
  if (!proof || typeof proof !== 'object') return {verdict: 'unavailable', folder: '', checks: []};
  if (proof.reason === 'PORTABLE') return {verdict: 'portable', folder: '', checks: []};
  return {verdict: ['passed', 'failed', 'incomplete', 'unavailable'].includes(proof.verdict) ? proof.verdict : 'unavailable', folder: String(proof.binDirectory || ''),
    checks: (Array.isArray(proof.checks) ? proof.checks : []).map(check => ({id: String(check.id), result: check.pass === true ? 'pass' : check.pass === false ? 'fail' : 'skip', detail: String(check.detail || '')}))};
}

export function mountPathStatus(host, {getProof, translate = value => value, language = () => 'en'} = {}) {
  const doc = host.ownerDocument || globalThis.document;
  const lang = typeof language === 'function' ? language : () => language;
  const t = key => { const pair = PATH_STATUS_COPY[key]; if (!pair) return key; const external = translate(pair[0]); return external !== pair[0] ? external : localized({en: pair[0], yue: pair[1]}, lang()); };
  const make = (tag, attrs = {}, text = '') => { const node = doc.createElement(tag); for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value); if (text) node.textContent = text; return node; };
  const card = make('section', {class: 'path-status', 'data-appearance-id': 'path-status'});
  host.append(card);
  let last = null, generation = 0;
  function draw() {
    const view = pathStatusModel(last);
    const recheck = make('md-outlined-button', {id: 'path-status-recheck', 'data-appearance-id': 'path-status-recheck'}, t('recheck'));
    recheck.addEventListener('click', () => void refresh());
    const list = make('dl', {class: 'path-status-checks'});
    for (const check of view.checks) list.append(make('dt', {}, t(`check-${check.id}`)), make('dd', {'data-result': check.result, title: check.detail}, `${t(check.result)} · ${check.detail}`));
    const parts = [make('h3', {}, t('title')), make('p', {}, t('lead')), make('p', {role: 'status', 'data-verdict': view.verdict}, t(view.verdict))];
    if (view.folder) parts.push(make('p', {class: 'path-status-folder'}, `${t('folder')}: ${view.folder}`));
    parts.push(list, recheck);
    card.replaceChildren(...parts);
  }
  async function refresh() { const request = ++generation; try { const proof = await getProof?.(); if (request === generation) last = proof; } catch { if (request === generation) last = null; } draw(); }
  draw(); void refresh();
  return {refresh, refreshLabels: draw, destroy() { generation++; card.remove(); }};
}
