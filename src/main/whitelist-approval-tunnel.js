// A Cloudflare tunnel for a server's visitor approval page, started only when the operator chooses one. It runs the
// pinned cloudflared image in Docker and forwards to the approval listener alone, which serves nothing but the approval
// route; the plugin listener, the console, RCON and the manager stay unreachable. A quick tunnel gets a temporary
// trycloudflare.com address; a named tunnel uses the operator's own Cloudflare tunnel token, kept in memory only. The
// address is shown only after it answers with the approval page, and every tunnel stops when the app closes.

export const CLOUDFLARED_IMAGE = 'cloudflare/cloudflared:2026.10.1';
export const TUNNEL_MODES = Object.freeze(['none', 'quick', 'named']);
const TOKEN = /^[A-Za-z0-9_=+/.-]{20,4096}$/;
const PUBLIC_URL = /^https:\/\/[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export function quickTunnelUrl(text) {
  const found = String(text).match(/https:\/\/[a-z0-9]+(?:-[a-z0-9]+)*\.trycloudflare\.com/g);
  return found ? found.at(-1) : null;
}

export function validateTunnel({mode, token, publicUrl} = {}) {
  if (!TUNNEL_MODES.includes(mode)) throw new Error('Choose no tunnel, a quick tunnel or your own Cloudflare tunnel.');
  if (mode === 'named') {
    if (!TOKEN.test(String(token ?? '').trim())) throw new Error('Paste the tunnel token from the Cloudflare dashboard.');
    if (!PUBLIC_URL.test(String(publicUrl ?? '').trim().replace(/\/$/, ''))) throw new Error('Type the https:// address your tunnel serves, with no path.');
  }
  return {mode, ...(mode === 'named' ? {token: String(token).trim(), publicUrl: String(publicUrl).trim().replace(/\/$/, '')} : {})};
}

/** The docker run arguments. The token goes in through the environment, never as a visible command argument. */
export function tunnelArgs({name, port, mode}) {
  if (!/^mfe-approval-[a-z0-9-]{1,64}$/.test(name) || !Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid tunnel request.');
  const base = ['run', '-d', '--name', name, '--read-only', '--add-host', 'host.docker.internal:host-gateway'];
  return mode === 'named'
    ? [...base, '-e', 'TUNNEL_TOKEN', CLOUDFLARED_IMAGE, 'tunnel', '--no-autoupdate', 'run']
    : [...base, CLOUDFLARED_IMAGE, 'tunnel', '--no-autoupdate', '--url', 'http://host.docker.internal:' + port];
}

/**
 * @param docker (args, {env, onLine}) => exit code, running the docker CLI
 * @param fetchImpl to check that the address answers with the approval page
 */
export function createApprovalTunnels({docker, fetchImpl = globalThis.fetch, wait = ms => new Promise(r => setTimeout(r, ms)), tries = 30}) {
  const state = new Map();
  const nameOf = serverId => 'mfe-approval-' + String(serverId).toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 60);
  async function answers(url) {
    try { const response = await fetchImpl(url + '/approve', {redirect: 'error', signal: AbortSignal.timeout(8000)}); return response.ok && /approval/i.test(await response.text()); } catch { return false; }
  }
  async function stop(serverId) {
    const name = nameOf(serverId);
    await docker(['rm', '-f', name], {}).catch(() => 1);
    state.delete(serverId);
    return {mode: 'none'};
  }
  async function start(serverId, port, settings) {
    const config = validateTunnel(settings), name = nameOf(serverId);
    await docker(['rm', '-f', name], {}).catch(() => 1);
    if (config.mode === 'none') { state.delete(serverId); return {mode: 'none'}; }
    const lines = [];
    const code = await docker(tunnelArgs({name, port, mode: config.mode}), {env: config.mode === 'named' ? {TUNNEL_TOKEN: config.token} : {}, onLine: line => lines.push(line)});
    if (code !== 0) { state.set(serverId, {mode: config.mode, error: 'Docker could not start the tunnel' + (code === null ? ': Docker is not installed or not running.' : ' (exit code ' + code + ').')}); throw new Error(state.get(serverId).error); }
    let url = config.mode === 'named' ? config.publicUrl : null;
    for (let i = 0; i < tries && !url; i++) {
      const logs = [];
      await docker(['logs', name], {onLine: line => logs.push(line)});
      url = quickTunnelUrl(logs.join('\n'));
      if (!url) await wait(1000);
    }
    if (!url) { await stop(serverId); state.set(serverId, {mode: config.mode, error: 'The tunnel started but reported no address, so it was stopped.'}); throw new Error(state.get(serverId).error); }
    let ok = false;
    for (let i = 0; i < tries && !ok; i++) { ok = await answers(url); if (!ok) await wait(1000); }
    if (!ok) { await stop(serverId); state.set(serverId, {mode: config.mode, error: 'The tunnel address did not answer with the approval page, so it was stopped.'}); throw new Error(state.get(serverId).error); }
    state.set(serverId, {mode: config.mode, url: url + '/approve', checkedAt: new Date().toISOString(), error: null});
    return state.get(serverId);
  }
  return {start, stop, status: serverId => state.get(serverId) ?? {mode: 'none'}, async closeAll() { for (const id of [...state.keys()]) await stop(id); }};
}
