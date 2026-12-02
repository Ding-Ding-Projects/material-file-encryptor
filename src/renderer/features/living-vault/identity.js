import {driveArt, renderDriveArt} from '../../../shared/drive-art.js';

/**
 * The text a drive's picture is drawn from. Storage folder first, because it stays the same when a drive is renamed;
 * then the name, then the session. Only the picture depends on it.
 */
export function driveIdentity(session = {}) {
  return String(session.vaultId || session.storageDir || session.driveName || session.sessionId || 'drive').toLowerCase();
}

/** A small picture of a drive: its own icon when the person chose one, otherwise the drawn artwork. */
export function driveAvatar(doc, session, {appearance = null, className = 'drive-avatar', animated = false} = {}) {
  if (appearance?.icon) {
    const image = doc.createElement('img');
    image.className = className; image.src = appearance.icon; image.alt = '';
    return image;
  }
  return renderDriveArt(doc, driveIdentity(session), {className, animated});
}

/** Tells the page header which drive is open, so its band carries that drive's picture and colours. */
export function announceDrive(doc, session) {
  const key = session ? driveIdentity(session) : '';
  const root = doc.documentElement;
  // The Files page header names the open drive, as the boards do; it hears the name and lock state every time.
  const Heading = doc.defaultView?.CustomEvent;
  if (Heading) doc.dispatchEvent(new Heading('mfe:drive-heading', {detail: {name: session ? String(session.driveName || '') : '', locked: session ? session.locked !== false : true}}));
  if (root.dataset.driveArt === key) return false;
  root.dataset.driveArt = key;
  if (key) { const [a, b] = driveArt(key).hues; root.style.setProperty('--drive-hue-a', String(a)); root.style.setProperty('--drive-hue-b', String(b)); }
  const View = doc.defaultView?.CustomEvent;
  if (View) doc.dispatchEvent(new View('mfe:drive-identity', {detail: {key}}));
  return true;
}
