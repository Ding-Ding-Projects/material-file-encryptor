// Drop helper beside every folder and file path box.
// Any text field marked with data-path-kind="folder" or data-path-kind="file" gets a small drop
// target right after it. Dropping exactly one item of the right kind fills the path; anything
// else is refused with the reason and the box keeps its value. Browse and typing keep working.
// The optional data-path-extensions attribute (".json,.key") limits which files are accepted.

const KINDS = new Set(['folder', 'file']);

export const PATH_DROP_MESSAGES = {
  folder: 'Drop a folder here',
  file: 'Drop a file here',
  many: 'Drop only one item.',
  wantFolder: 'That is a file. Drop a folder instead.',
  wantFile: 'That is a folder. Drop a file instead.',
  extension: 'This box accepts {list} files only.',
  unreadable: 'The dropped item has no local path. Drop it from File Explorer.',
  filled: 'Path filled in.',
};

export function pathDropDecision({ kind, extensions = [], items }) {
  if (!items || items.length !== 1) return { ok: false, reason: 'many' };
  const [item] = items;
  if (kind === 'folder' && !item.directory) return { ok: false, reason: 'wantFolder' };
  if (kind === 'file' && item.directory) return { ok: false, reason: 'wantFile' };
  if (!item.path) return { ok: false, reason: 'unreadable' };
  if (kind === 'file' && extensions.length) {
    const lower = item.path.toLowerCase();
    if (!extensions.some(ext => lower.endsWith(ext))) return { ok: false, reason: 'extension' };
  }
  return { ok: true, path: item.path };
}

export function parseExtensions(value) {
  return String(value || '').split(',').map(part => part.trim().toLowerCase()).filter(Boolean).map(ext => ext.startsWith('.') ? ext : '.' + ext);
}

function droppedItems(event, pathForFile) {
  const transfer = event.dataTransfer;
  if (!transfer) return [];
  const entries = [...(transfer.items || [])].filter(item => item.kind === 'file');
  const files = [...(transfer.files || [])];
  return files.map((file, index) => {
    const entry = entries[index]?.webkitGetAsEntry?.();
    return { directory: Boolean(entry?.isDirectory), path: pathForFile(file) };
  });
}

export function attachPathDropHelper(field, { doc = document, t = text => text, pathForFile = () => '', icon } = {}) {
  if (!field || field.dataset.pathDropAttached === 'true') return null;
  const kind = field.dataset.pathKind;
  if (!KINDS.has(kind)) return null;
  field.dataset.pathDropAttached = 'true';
  const extensions = parseExtensions(field.dataset.pathExtensions);
  const zone = doc.createElement('button');
  zone.type = 'button';
  zone.className = 'path-drop-helper';
  zone.dataset.kind = kind;
  zone.dataset.for = field.id || '';
  const label = t(PATH_DROP_MESSAGES[kind]);
  zone.setAttribute('aria-label', label);
  zone.title = label;
  if (icon) zone.append(icon(kind === 'folder' ? 'folder' : 'file'));
  const caption = doc.createElement('span');
  caption.className = 'path-drop-caption';
  caption.textContent = label;
  zone.append(caption);
  const status = doc.createElement('span');
  status.className = 'path-drop-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  let depth = 0;
  const settle = () => { depth = 0; zone.dataset.active = 'false'; };
  const say = (message, tone) => { status.textContent = message; status.dataset.tone = tone; };
  // The helper owns its drop; a window-wide drop target never sees it.
  zone.addEventListener('dragenter', event => { event.preventDefault(); event.stopPropagation(); depth += 1; zone.dataset.active = 'true'; });
  zone.addEventListener('dragover', event => { event.preventDefault(); event.stopPropagation(); if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'; });
  zone.addEventListener('dragleave', event => { event.stopPropagation(); depth = Math.max(0, depth - 1); if (!depth) zone.dataset.active = 'false'; });
  zone.addEventListener('drop', event => {
    event.preventDefault(); event.stopPropagation(); settle();
    if (field.disabled || field.readOnly) return;
    const decision = pathDropDecision({ kind, extensions, items: droppedItems(event, pathForFile) });
    if (!decision.ok) {
      zone.dataset.refused = 'true';
      say(t(PATH_DROP_MESSAGES[decision.reason]).replace('{list}', extensions.join(', ')), 'error');
      return;
    }
    zone.dataset.refused = 'false';
    field.value = decision.path;
    field.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    field.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    say(t(PATH_DROP_MESSAGES.filled), 'ok');
  });
  // Clicking the helper focuses the path box, so it is never a dead control.
  zone.addEventListener('click', () => field.focus?.());
  field.after(zone, status);
  return zone;
}

export function installPathDropHelpers(root, options = {}) {
  const scan = node => {
    if (node?.matches?.('[data-path-kind]')) attachPathDropHelper(node, options);
    for (const field of node?.querySelectorAll?.('[data-path-kind]') || []) attachPathDropHelper(field, options);
  };
  scan(root);
  const Observer = options.MutationObserver || globalThis.MutationObserver;
  if (!Observer) return () => {};
  const observer = new Observer(records => { for (const record of records) for (const node of record.addedNodes) scan(node); });
  observer.observe(root, { childList: true, subtree: true });
  return () => observer.disconnect();
}
