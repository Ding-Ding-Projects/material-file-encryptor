import { DEFAULT_DRIVE_NAME, normalizeDriveName } from '../shared/drive-name.js';

/**
 * The two native requests that open the primary drive with its saved credential at startup.
 *
 * Both carry the saved drive name. The native helper starts with the default name, so a request without one mounts
 * the drive under "Material Files" and the app then shows that name instead of the one the drive was created with.
 */
export function startupUnlockRequests(preferences) {
  const driveName = normalizeDriveName(preferences.driveName) ?? DEFAULT_DRIVE_NAME;
  return {
    unlock: { storageDir: preferences.storageDir, cacheDir: preferences.cacheDir, driveLetter: preferences.driveLetter, driveName, transport: preferences.transport, remoteRepository: preferences.remoteRepository },
    mount: { driveLetter: preferences.driveLetter, driveName }
  };
}
