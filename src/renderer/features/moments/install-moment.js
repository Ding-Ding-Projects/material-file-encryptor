/**
 * The full-window installation moment for the app itself. The Squirrel installer and updater finish before the app
 * opens, so the app plays the success moment on the first start of a newly installed or updated version, once.
 * Install and update failures are played where they happen (the update service, the WinFsp and Ollama installers).
 */
export const INSTALLED_VERSION_KEY = 'mfe.installed-version.v1';
const VERSION = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]{1,64})?$/;

/** Decides which moment, if any, this start deserves. */
export function planInstallMoment({lastVersion = null, version = null, firstLaunch = false} = {}) {
  if (typeof version !== 'string' || !VERSION.test(version)) return null;
  if (lastVersion === version) return null;
  if (lastVersion === null) return firstLaunch ? {kind: 'installed', version} : {kind: 'updated', version, from: null};
  return {kind: 'updated', version, from: VERSION.test(lastVersion) ? lastVersion : null};
}

export function readInstalledVersion(storage) { try { const value = storage?.getItem(INSTALLED_VERSION_KEY); return typeof value === 'string' && value.length <= 80 ? value : null; } catch { return null; } }
export function writeInstalledVersion(storage, version) { try { storage?.setItem(INSTALLED_VERSION_KEY, version); return true; } catch { return false; } }

/**
 * Plays the moment once per version through the installation takeover. The version is recorded first, so a crash
 * during the moment never replays it in a loop. Skipped while School mode or a first-run quiet start asks for calm;
 * the record is still written, and the result is reported as an ordinary notification instead.
 */
export function playInstallMoment({storage, version, firstLaunch, takeover, notify = () => {}, calm = false, translate = text => text} = {}) {
  const plan = planInstallMoment({lastVersion: readInstalledVersion(storage), version, firstLaunch});
  if (!plan) return null;
  writeInstalledVersion(storage, plan.version);
  const what = `Material File Encryptor ${plan.version}`;
  const title = plan.kind === 'installed' ? 'Installed' : 'Updated';
  const where = plan.kind === 'installed' ? translate('This PC') : plan.from ? translate(`Updated from ${plan.from}`) : translate('This PC');
  if (calm || !takeover) notify({title: translate(title), message: what, level: 'success'});
  else takeover.success({title, what, where});
  return plan;
}
