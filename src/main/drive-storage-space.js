import fs from 'node:fs/promises';

/**
 * Used and free bytes of the disk that holds a drive's encrypted storage folder. Numbers only: the folder path never
 * leaves the main process. An unreachable folder (for example a USB drive that is not connected) is reported as
 * unavailable rather than guessed, so the renderer draws nothing.
 */
export async function driveStorageSpace(directory, {statfs = fs.statfs} = {}) {
  if (typeof directory !== 'string' || !directory) return {available: false};
  try {
    const info = await statfs(directory);
    const block = Number(info.bsize), total = Number(info.blocks) * block, free = Number(info.bavail) * block;
    if (![block, total, free].every(Number.isFinite) || total <= 0 || free < 0 || free > total) return {available: false};
    return {available: true, totalBytes: total, freeBytes: free, usedBytes: total - free};
  } catch { return {available: false}; }
}
