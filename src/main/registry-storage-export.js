import fs from 'node:fs/promises';
import { registryDestination, snapshotCreatedAt } from './registry-storage.js';

const steps = ['discovering', 'packing', 'waiting-drive', 'downloading', 'applying',
  'preparing', 'uploading', 'verifying', 'pruning', 'restoring'];
const states = [...steps, 'idle', 'paused', 'verified', 'cancelled', 'incomplete', 'native-release-unverified'];
const phases = [...steps, 'packing-paused', 'packing-publication', 'drive-busy', 'staging',
  'merging', 'checking', 'preparing-upload', 'downloading-restore'];
const units = ['files', 'bytes', 'parts', 'commits', 'snapshots'];
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null;

// Retain only the recorded verification for this destination. A running upload can
// still have an older verified result, and an unchanged backup can be reverified.
function verifiedSnapshot({ lastResult, configuration, previousRepositories }) {
  const { repository, verified, digest, verifiedAt } = lastResult ?? {};
  const previous = typeof repository === 'string' && Array.isArray(previousRepositories) && previousRepositories.includes(repository) &&
    repository.split('/')[0] === configuration?.repository?.split('/')[0];
  if (verified !== true || (repository !== configuration?.repository && !previous) ||
      typeof digest !== 'string' || !/^sha256:[a-f0-9]{64}$/.test(digest) ||
      snapshotCreatedAt(verifiedAt) === null) return null;
  try {
    registryDestination({ repository });
  } catch {
    return null;
  }
  return { reference: `${repository}@${digest}`, verifiedAt };
}

function progressRecord(progress) {
  if (!steps.includes(progress?.step)) return null;
  return {
    step: progress.step,
    phase: phases.includes(progress.phase) ? progress.phase : null,
    unit: units.includes(progress.unit) ? progress.unit : null,
    completedFiles: count(progress.completedFiles),
    totalFiles: count(progress.totalFiles),
    completedBytes: count(progress.completedBytes),
    totalBytes: count(progress.totalBytes),
    pendingCommits: count(progress.pendingCommits),
  };
}

export function registryStorageReport(format, status) {
  const report = {
    capturedAt: new Date().toISOString(),
    state: states.includes(status.state) ? status.state : 'unknown',
    progress: progressRecord(status.progress),
    lastVerifiedSnapshot: verifiedSnapshot(status),
  };
  const header = '# Inspection only. No backup data, restore instructions or live registry check.\n';
  const lines = JSON.stringify(report, null, 2).split('\n');
  if (format === 'dockerfile') return header + 'FROM scratch\n' + lines.map(line => '# ' + line).join('\n') + '\n';
  if (format === 'compose') return header + 'services: {}\nx-registry-backup: ' + lines.join('\n') + '\n';
  throw Error('Unsupported format.');
}

export async function exportRegistryStorage(request, { selectedId, language, choose, destination, status }) {
  const { sessionId, format, overview, deviceId, repository } = request;
  if ((!overview && sessionId !== selectedId) || !['dockerfile', 'compose'].includes(format)) throw Error('Invalid export request.');
  // The overview can show a different drive. Its identifiers are comparison values only.
  // Never use them as a destination or as the source of the report.
  async function readDrive() {
    const current = await status(sessionId);
    if (current?.sessionId !== sessionId || !current.configured) throw Error('Backup unavailable.');
    if (overview) {
      if (!current.source || !deviceId || !repository || current.deviceId !== deviceId ||
          current.configuration?.repository !== repository) throw Error('Backup changed.');
      if (current.progress && current.state !== 'paused' && current.activeOperation?.sessionId !== sessionId)
        throw Error('Another drive owns this operation.');
    }
    return current;
  }
  const en = 'Save a new backup inspection file';
  const yue = '儲存新嘅備份檢視檔案';
  const title = language === 'yue' ? yue : language === 'bilingual' ? `${en} · ${yue}` : en;
  try {
    const original = overview ? await readDrive() : null;
    const picked = await choose({ title, defaultPath: format === 'dockerfile' ? 'Dockerfile' : 'compose.yaml' });
    if (picked.canceled || !picked.filePath) return { saved: false, canceled: true };
    const filename = await destination(picked.filePath);
    // Read after the picker closes so a pause, resume or completed verification is reflected.
    const current = await readDrive();
    if (original && (original.source !== current.source || original.configuration.visibility !== current.configuration.visibility))
      throw Error('Backup changed.');
    const content = registryStorageReport(format, current);
    await fs.writeFile(filename, content, { flag: 'wx', mode: 0o600 });
    return { saved: true };
  } catch {
    throw Error('Could not save the backup inspection file. Choose a new file outside encrypted storage and try again.');
  }
}
