import { localized } from '../../../shared/surface/localization.js';
import { REGISTRY_COPY } from './registry-copy.js';

export async function saveBackupReport(services, request) {
  try {
    const result = await services.exportRegistryStorage(request);
    if (result?.saved === true) return 'reportSaved';
    if (result?.canceled === true) return 'reportCanceled';
  } catch {
    // Never show paths or native diagnostics.
  }
  return 'reportError';
}

const keyOf = drive => drive ? JSON.stringify([drive.sessionId, drive.deviceId, drive.repository]) : '';
const ready = drive => Boolean(drive?.sessionId && /^[a-f0-9]{32}$/.test(drive.deviceId) && drive.repository && drive.phase !== 'unavailable');

export function createOverviewReport(el, services, getLanguage) {
  const t = key => {
    const [en, yue] = REGISTRY_COPY[key];
    return localized({ en, yue }, getLanguage() === 'zh-HK' ? 'yue' : getLanguage());
  };
  const title = el('strong'), subject = el('span'), note = el('small');
  const picker = el('select');
  const feedback = el('span', { class: 'hub-report-result', role: 'status', 'aria-live': 'polite' });
  const controls = ['dockerfile', 'compose'].map(format => {
    const node = el('button', { type: 'button', class: 'hub-btn outlined', 'data-format': format });
    node.addEventListener('click', () => void save(format));
    return { node, format };
  });
  const element = el('div', { class: 'hub-report', role: 'group' }, [
    el('div', { class: 'hub-report-copy' }, [title, subject, note]), picker,
    ...controls.map(item => item.node), feedback
  ]);
  let choices = [], selected = null, optionKey = '', pending = null, message = '', stale = false;
  function choose(drive) {
    if (keyOf(selected) !== keyOf(drive)) {
      message = '';
      if (pending) pending.obsolete = true;
    }
    selected = drive;
    render();
  }
  picker.addEventListener('change', () => choose(choices.find(item => keyOf(item) === picker.value)));
  async function save(format) {
    if (pending || stale || !ready(selected) || typeof services.exportRegistryStorage !== 'function') return;
    const { sessionId, deviceId, repository } = selected;
    const request = pending = { obsolete: false };
    render();
    const result = await saveBackupReport(services, { sessionId, deviceId, repository, format, overview: true });
    pending = null;
    if (!request.obsolete) message = result;
    render();
  }
  function render() {
    const reason = stale || typeof services.exportRegistryStorage !== 'function' ? 'reportUnavailable'
      : !selected && choices.length ? 'reportNoDrive' : !ready(selected) ? 'reportIdentity' : '';
    title.textContent = t('curious');
    subject.textContent = selected ? ' · ' + (selected.name || selected.sessionId) : '';
    note.textContent = t('overviewReportNote');
    element.setAttribute('aria-label', title.textContent + subject.textContent);
    picker.setAttribute('aria-label', t('reportDrive'));
    picker.disabled = stale || Boolean(pending);
    for (const { node, format } of controls) {
      node.textContent = t(format);
      node.disabled = Boolean(reason || pending);
    }
    const key = reason || (pending ? 'reportChoosing' : message);
    const text = key ? t(key) : '';
    if (feedback.textContent !== text) feedback.textContent = text;
  }
  function update(stage, drives, failed) {
    stale = failed;
    const named = ['running', 'paused', 'failed', 'done'].includes(stage.kind);
    const idle = stage.kind === 'waiting' || stage.reason === 'nothing';
    const sessions = new Set(), duplicates = new Set();
    for (const row of drives) {
      if (sessions.has(row.sessionId)) duplicates.add(row.sessionId);
      sessions.add(row.sessionId);
    }
    const unique = drive => !duplicates.has(drive.sessionId);
    const eligible = idle ? drives.filter(drive => drive.enabled && ready(drive) && unique(drive)) : [];
    element.hidden = !named && !eligible.length;
    const previousChoice = choices.length ? keyOf(selected) : '';
    choices = eligible.length > 1 ? eligible : [];
    picker.hidden = !choices.length;
    const nextOptions = JSON.stringify([getLanguage(), ...choices.map(row => [keyOf(row), row.name])]);
    if (optionKey !== nextOptions) {
      optionKey = nextOptions;
      picker.replaceChildren(el('option', { value: '', text: t('reportDrive') }), ...choices.map(row =>
        el('option', { value: keyOf(row), text: row.name ? row.name + ' · ' + row.sessionId : row.sessionId })));
    }
    const drive = named ? drives.find(row => stage.sessionId && row.sessionId === stage.sessionId && unique(row))
      : choices.length ? choices.find(row => keyOf(row) === previousChoice) : eligible[0];
    picker.value = choices.length ? keyOf(drive) : '';
    choose(drive);
  }
  return { element, update };
}
