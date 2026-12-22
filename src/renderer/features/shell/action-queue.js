// Queue instead of wait. An action that would be greyed out only because another job is running is queued instead: it
// names the job it waits for, keeps its place, survives a reload, and starts by itself once that job ends. When the job
// it waits for fails, the queued actions pause with Try again, Run now and Cancel instead of running on a bad state.

const KEY = 'mfe.action-queue.v1';
const LIMIT = 20;

export function createActionQueue({storage = globalThis.localStorage, runners = {}, isBusy = () => false, now = Date.now, onChange = () => {}} = {}) {
  let items = [], seq = 0, draining = false;
  const known = kind => typeof runners[kind] === 'function';
  const save = () => { try { storage?.setItem?.(KEY, JSON.stringify(items.map(({id, kind, label, blocker, state, at, payload}) => ({id, kind, label, blocker, state, at, ...(payload === undefined ? {} : {payload})})))); } catch { /* storage full or unavailable */ } };
  const changed = () => { save(); try { onChange(api.list()); } catch { /* a listener problem never stops the queue */ } };
  try {
    const saved = JSON.parse(storage?.getItem?.(KEY) || '[]');
    if (Array.isArray(saved)) items = saved.filter(item => item && known(item.kind) && typeof item.label === 'string').slice(0, LIMIT)
      .map(item => ({id: String(item.id), kind: item.kind, label: item.label, blocker: String(item.blocker || ''), state: item.state === 'paused' ? 'paused' : 'waiting', at: Number(item.at) || now(), ...(item.payload === undefined ? {} : {payload: item.payload})}));
    seq = items.length;
  } catch { items = []; }

  async function runItem(item) {
    item.state = 'running'; changed();
    try { await runners[item.kind](item.payload); } catch { /* the action reports its own problem */ }
    items = items.filter(entry => entry !== item); changed();
  }
  const api = {
    /**
     * Queues an action. An action without a payload is never queued twice; the existing entry is returned instead. A
     * payload holds what was chosen at queue time, such as the files to import, so nothing is asked again later.
     */
    enqueue(kind, label, blocker, payload) {
      if (!known(kind)) throw new Error('This action cannot be queued.');
      const existing = payload === undefined && items.find(item => item.kind === kind && item.state !== 'running' && item.payload === undefined);
      if (existing) return existing;
      if (items.length >= LIMIT) throw new Error('The queue is full. Cancel something first.');
      const item = {id: `q${now()}-${++seq}`, kind, label: String(label || kind), blocker: String(blocker || ''), state: 'waiting', at: now(), ...(payload === undefined ? {} : {payload})};
      items.push(item); changed();
      return item;
    },
    cancel(id) { const before = items.length; items = items.filter(item => item.id !== id || item.state === 'running'); if (items.length !== before) changed(); },
    /** The job everything waits for failed: waiting actions pause instead of starting on its result. */
    blockerFailed() { let any = false; for (const item of items) if (item.state === 'waiting') { item.state = 'paused'; any = true; } if (any) changed(); },
    /** Try again puts a paused action back in line; it starts when nothing else runs. */
    tryAgain(id) { const item = items.find(entry => entry.id === id && entry.state === 'paused'); if (!item) return; item.state = 'waiting'; changed(); void api.drain(); },
    /** Run now starts a paused or waiting action at once, unless a job is still running. */
    async runNow(id) { const item = items.find(entry => entry.id === id && entry.state !== 'running'); if (!item || isBusy()) return false; await runItem(item); return true; },
    /** Starts waiting actions one at a time, in order, while nothing else runs. */
    async drain() {
      if (draining) return; draining = true;
      try { for (;;) { if (isBusy()) break; const next = items.find(item => item.state === 'waiting'); if (!next) break; await runItem(next); } }
      finally { draining = false; }
    },
    place(id) { const waiting = items.filter(item => item.state !== 'running'); const index = waiting.findIndex(item => item.id === id); return index < 0 ? 0 : index + 1; },
    has(kind) { return items.some(item => item.kind === kind && item.state !== 'running'); },
    list() { return items.map(item => ({...item, place: api.place(item.id)})); }
  };
  return api;
}

/** Wording for the queue. Pairs are [English, Cantonese]. */
export const QUEUE_COPY = {
  queue: ['Queue', '排隊'], runsAfter: ['Runs after {job} · #{place}', '喺 {job} 之後執行 · 第 {place} 個'],
  paused: ['Paused: {job} did not finish', '已暫停：{job} 未完成'], cancel: ['Cancel', '取消'], tryAgain: ['Try again', '再試'], runNow: ['Run now', '而家執行'],
  openQueue: ['Open queue', '打開佇列'], title: ['Queued', '排緊隊'], queueHint: ['{job} is running. Press to queue this; it starts by itself after.', '{job} 運行緊。撳一下排隊，完咗會自動開始。']
};
