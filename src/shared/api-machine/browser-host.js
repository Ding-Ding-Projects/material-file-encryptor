// The API machine in a browser page paired with the desktop app. Requests, scripts, runs, mocks, live connections and
// gRPC run in the desktop app through the authenticated pairing; this file supplies the parts a desktop host would
// do with its own file dialogs, using the browser's file picker and downloads instead.

const DESKTOP_ONLY = new Set(['proxyStart', 'proxyStop', 'proxySave', 'containerRun', 'sshRun', 'openLog']);
const MAX_FILE = 200 * 1024;

/**
 * @param remote (action, payload) => Promise   the paired desktop's api-machine feature
 * @param files {pickText({title, accept}) -> {name, text} | null, download(name, content, type)}
 */
export function createBrowserApiHost({remote, files}) {
  const pick = async (title, accept) => {
    const file = await files.pickText({title, accept});
    if (!file) return null;
    if (file.text.length > MAX_FILE) throw new Error('Choose a file under 200 KB here, or open it in the desktop app.');
    return {name: file.name, text: file.text.replace(/^﻿/, '')};
  };
  return async function request(action, payload = {}) {
    if (DESKTOP_ONLY.has(action)) throw new Error('This runs from the desktop app, not from the browser.');
    if (action === 'chooseImport') { const f = await pick('Import a collection, environment or API description', '.json,.har,.txt,.sh,application/json'); return f ? remote('import', f) : {chosen: false}; }
    if (action === 'chooseProto') { const f = await pick('Load a .proto file', '.proto'); return f ? remote('grpcLoad', f) : {chosen: false}; }
    if (action === 'chooseData') { const f = await pick('Choose a data file for the run', '.csv,.json,text/csv,application/json'); return f ? {chosen: true, name: f.name, text: f.text} : {chosen: false}; }
    if (action === 'saveExport') {
      const out = await remote('export', payload);
      const name = String(out.name).replace(/[\\/:*?"<>|]/g, '-');
      files.download(name, out.text, name.endsWith('.html') ? 'text/html' : name.endsWith('.md') ? 'text/markdown' : 'application/json');
      return {saved: true, name};
    }
    return remote(action, payload);
  };
}

/** Polls the desktop's recent API machine events and hands each one to the page, in order. */
export function pollApiEvents({remote, onEvent, onGap = () => {}, intervalMs = 1000, setTimer = setInterval, clearTimer = clearInterval}) {
  let cursor = 0, busy = false, stopped = false;
  const tick = async () => {
    if (busy || stopped) return;
    busy = true;
    try {
      const r = await remote('events', {after: cursor});
      if (stopped) return;
      if (r.gap && cursor) onGap();
      for (const item of r.events) onEvent(item.data);
      cursor = r.cursor;
    } catch { /* the next tick tries again; pairing errors are reported by the connection view */ }
    finally { busy = false; }
  };
  const timer = setTimer(tick, intervalMs);
  void tick();
  return {tick, stop() { stopped = true; clearTimer(timer); }};
}
