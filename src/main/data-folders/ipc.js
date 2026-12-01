/** Renderer-facing folder methods. The renderer names a folder and a mode only; the service re-checks every rule. */
export const DATA_FOLDER_METHODS = new Set(['dataFoldersStatus', 'dataFoldersChoose', 'dataFoldersCheck', 'dataFoldersSet', 'dataFoldersReset', 'dataFoldersCancelPending', 'dataFoldersRemoveOld']);
const plain = value => value && typeof value === 'object' && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const WHICH = ['profile', 'save'];
const MODES = ['move', 'copy', 'fresh'];
const keys = (value, allowed) => Object.keys(value).every(key => allowed.includes(key));

export function validateDataFolderRequest(method, value = {}) {
  if (!plain(value)) throw new Error('Invalid request.');
  const text = item => typeof item === 'string' && item.length > 0 && item.length <= 1024 && !/[\x00-\x1f]/.test(item);
  if (method === 'dataFoldersStatus' || method === 'dataFoldersCancelPending' || method === 'dataFoldersRemoveOld') { if (Object.keys(value).length) throw new Error('Invalid request.'); return {}; }
  if (method === 'dataFoldersChoose' || method === 'dataFoldersReset') { if (!keys(value, ['which']) || !WHICH.includes(value.which)) throw new Error('Invalid request.'); return {which: value.which}; }
  if (method === 'dataFoldersCheck') { if (!keys(value, ['which', 'path']) || !WHICH.includes(value.which) || !text(value.path)) throw new Error('Invalid request.'); return {which: value.which, path: value.path}; }
  if (method === 'dataFoldersSet') { if (!keys(value, ['which', 'path', 'mode']) || !WHICH.includes(value.which) || !text(value.path) || !MODES.includes(value.mode)) throw new Error('Invalid request.'); return {which: value.which, path: value.path, mode: value.mode}; }
  throw new Error('Invalid request.');
}

export function dispatchDataFolders(service, method, params) {
  switch (method) {
    case 'dataFoldersStatus': return service.status();
    case 'dataFoldersChoose': return service.choose(params.which);
    case 'dataFoldersCheck': return service.check(params.which, params.path);
    case 'dataFoldersSet': return service.set(params);
    case 'dataFoldersReset': return service.reset(params.which);
    case 'dataFoldersCancelPending': return service.cancelPending();
    case 'dataFoldersRemoveOld': return service.removeOld();
    default: throw new Error('Unknown request.');
  }
}
