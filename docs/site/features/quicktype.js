// The type generator and JSON editor on the website. It mounts the application's own quicktype Studio page, so the
// website carries the same generator and editor, and answers its requests from a local worker instead of the desktop
// host. When the generator component is not part of this build, the page says so instead of pretending.
import {mountQuicktype} from '../../../src/renderer/features/quicktype/index.js';
import {downloadBlob} from './common.js';

/** A request function over a worker: one pending promise per message id, rejected if the worker fails. */
export function createWorkerRequest(createWorker) {
  let worker = null, serial = 0;
  const pending = new Map();
  const start = () => {
    if (worker) return worker;
    worker = createWorker();
    worker.addEventListener('message', event => { const {id, ok, value, message} = event.data || {}; const entry = pending.get(id); if (!entry) return; pending.delete(id); if (ok) entry.resolve(value); else entry.reject(new Error(message)); });
    worker.addEventListener('error', event => { for (const entry of pending.values()) entry.reject(new Error(event.message || 'The type generator stopped.')); pending.clear(); worker?.terminate?.(); worker = null; });
    return worker;
  };
  return {
    request(action, payload = {}) { const id = ++serial; return new Promise((resolve, reject) => { pending.set(id, {resolve, reject}); start().postMessage({id, action, payload}); }); },
    destroy() { worker?.terminate?.(); worker = null; for (const entry of pending.values()) entry.reject(new Error('The type generator closed.')); pending.clear(); },
  };
}

export function mountSiteQuicktype(host, {doc = host.ownerDocument, getLanguage = () => 'en', subscribeLanguage} = {}) {
  const transport = createWorkerRequest(() => new Worker(new URL('./quicktype-worker.js', import.meta.url), {type: 'module'}));
  const mounted = mountQuicktype(host, {request: transport.request, getLanguage, subscribeLanguage, onExport: ({name, mime, text, content}) => downloadBlob(doc, name || 'types.txt', new Blob([text ?? content ?? ''], {type: mime || 'text/plain'}))});
  return {...mounted, destroy() { mounted?.destroy?.(); transport.destroy(); }};
}
