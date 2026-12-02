import './dialog.js';
import { SHARE_COPY, SHARE_UI_COPY } from './copy.js';

export { SHARE_COPY, SHARE_UI_COPY };

/**
 * Mounts the share dialog once and returns a small controller. It is opened from the drive command bar, the file
 * context menu, the command palette and the New tab catalog, and when a share link arrives from the main process.
 */
export function mountShareDialog(root, options = {}) {
  const dialog = document.createElement('mfe-share-dialog');
  root.append(dialog);
  dialog.configure(options);
  return {
    share: file => dialog.openShare(file),
    receive: (detail = {}) => dialog.openReceive(detail),
    list: () => dialog.openList(),
    setLanguage: value => dialog.setLanguage(value),
    destroy: () => { dialog.destroy(); dialog.remove(); }
  };
}

/** Mounts the shared files list as a docked page; sharing a file and receiving one still open the dialog. */
export function mountSharePage(root, options = {}) {
  const page = document.createElement('mfe-share-dialog');
  page.setPage(true);
  root.append(page);
  page.configure(options);
  page.openList();
  return {
    refresh: () => page.openList(),
    setLanguage: value => page.setLanguage(value),
    destroy: () => { page.destroy(); page.remove(); }
  };
}
