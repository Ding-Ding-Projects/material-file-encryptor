import http from 'node:http';

/**
 * The visitor approval page for managed servers whose operator switched visitor approval on. One small HTTP listener per
 * chosen port serves only /approve: a page, a request for a code and a status check. The console, RCON, the desktop's own
 * services and every other managed server stay unreachable through it. Requests are JSON, at most 1 KB, and each address is
 * limited to 30 requests a minute.
 */
export function createApprovalPages({visitor, host = '0.0.0.0', createServer = http.createServer, now = () => Date.now()}) {
  const listening = new Map(), pluginListening = new Map();
  const hits = new Map();
  const limited = address => {
    const minute = now() - 60000, list = (hits.get(address) ?? []).filter(at => at > minute);
    list.push(now()); hits.set(address, list);
    if (hits.size > 5000) hits.clear();
    return list.length > 30;
  };
  const send = (response, status, body, type = 'application/json; charset=utf-8') => {
    response.writeHead(status, {'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'"});
    response.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
  };
  const readJson = request => new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    request.on('data', chunk => { size += chunk.length; if (size > 1024) { reject(new Error('Too large.')); request.destroy(); } else chunks.push(chunk); });
    request.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(new Error('Not JSON.')); } });
    request.on('error', reject);
  });

  function handler(serverId, serverName, mode = 'page') {
    return async (request, response) => {
      try {
        const url = new URL(request.url ?? '/', 'http://approval.invalid');
        if (limited(request.socket?.remoteAddress ?? 'unknown')) return send(response, 429, {error: 'Too many requests. Wait a minute and try again.'});
        if (request.method === 'GET' && (url.pathname === '/approve' || url.pathname === '/approve/')) return send(response, 200, mode === 'code' ? codePage(serverName) : page(serverName), 'text/html; charset=utf-8');
        if (request.method === 'POST' && (request.headers['content-type'] ?? '').startsWith('application/json')) {
          const body = await readJson(request);
          if (mode === 'code' && url.pathname === '/approve/redeem') return send(response, 200, await visitor.redeem(serverId, String(body.code ?? '').slice(0, 16)));
          if (mode !== 'code' && url.pathname === '/approve/request') return send(response, 200, await visitor.request(serverId, String(body.name ?? '')));
          if (mode !== 'code' && url.pathname === '/approve/check') return send(response, 200, await visitor.check(serverId, String(body.name ?? ''), String(body.code ?? '')));
        }
        return send(response, 404, {error: 'Not found.'});
      } catch (error) { return send(response, 400, {error: String(error?.message ?? 'The request was refused.').slice(0, 200)}); }
    };
  }

  /** The plugin's own listener: loopback only, one route, and every request must carry that server's plugin token. */
  function pluginHandler(serverId) {
    return async (request, response) => {
      try {
        if (limited('plugin:' + serverId)) return send(response, 429, {error: 'Too many requests.'});
        const url = new URL(request.url ?? '/', 'http://plugin.invalid');
        if (request.method !== 'POST' || url.pathname !== '/plugin/join') return send(response, 404, {error: 'Not found.'});
        const token = /^Bearer (\S{20,200})$/.exec(String(request.headers.authorization ?? ''))?.[1];
        const body = await readJson(request);
        if (body.serverId !== serverId) return send(response, 403, {error: 'Not allowed.'});
        return send(response, 200, await visitor.join(serverId, token, {name: body.name, uuid: body.uuid}));
      } catch (error) { return send(response, error?.message === 'Not allowed.' ? 403 : 400, {error: 'The request was refused.'}); }
    };
  }

  async function sync() {
    const all = visitor.servers();
    const wanted = new Map(all.map(item => [item.port, item]));
    const wantedPlugins = new Map(all.filter(item => item.mode === 'code' && item.pluginPort).map(item => [item.pluginPort, item]));
    for (const [port, entry] of pluginListening) if (wantedPlugins.get(port)?.serverId !== entry.serverId) { pluginListening.delete(port); await new Promise(resolve => entry.server.close(() => resolve())); }
    for (const [port, item] of wantedPlugins) {
      if (pluginListening.has(port)) continue;
      const server = createServer(pluginHandler(item.serverId));
      server.requestTimeout = 5000; server.headersTimeout = 5000;
      const entry = {serverId: item.serverId, server, error: null};
      pluginListening.set(port, entry);
      await new Promise(resolve => { server.once('error', error => { entry.error = error.code === 'EADDRINUSE' ? 'Port ' + port + ' is already in use.' : String(error.message); resolve(); }); server.listen(port, '127.0.0.1', () => resolve()); });
    }
    for (const [port, entry] of listening) if (wanted.get(port)?.serverId !== entry.serverId || wanted.get(port)?.mode !== entry.mode) { listening.delete(port); await new Promise(resolve => entry.server.close(() => resolve())); }
    for (const [port, item] of wanted) {
      if (listening.has(port)) continue;
      const server = createServer(handler(item.serverId, item.name, item.mode));
      server.requestTimeout = 10000; server.headersTimeout = 5000;
      const entry = {serverId: item.serverId, mode: item.mode, server, error: null};
      listening.set(port, entry);
      await new Promise(resolve => { server.once('error', error => { entry.error = error.code === 'EADDRINUSE' ? 'Port ' + port + ' is already in use.' : String(error.message); resolve(); }); server.listen(port, host, () => resolve()); });
    }
  }
  const off = visitor.onChange?.(() => { void sync(); });
  return {
    sync,
    status(serverId) { const entry = [...listening.entries()].find(([, value]) => value.serverId === serverId); const plugin = [...pluginListening.entries()].find(([, value]) => value.serverId === serverId); return entry ? {port: entry[0], listening: !entry[1].error && entry[1].server.listening, error: entry[1].error, mode: entry[1].mode, plugin: plugin ? {port: plugin[0], listening: !plugin[1].error && plugin[1].server.listening, error: plugin[1].error} : null} : null; },
    async close() { off?.(); await Promise.allSettled([...listening.values(), ...pluginListening.values()].map(entry => new Promise(resolve => entry.server.close(() => resolve())))); listening.clear(); pluginListening.clear(); }
  };
}

const escape = value => String(value).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[character]);

/** The page a visitor sees. Self-contained: no fonts, scripts or images from anywhere else. */
export function page(serverName) {
  const name = escape(serverName);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Join ${name}</title>
<style>
:root{color-scheme:light dark;--bg:#f8faf2;--card:#eceee6;--on:#191d17;--muted:#42493f;--p:#455c46;--onp:#fff;--err:#ba1a1a}
@media (prefers-color-scheme:dark){:root{--bg:#111411;--card:#1d211d;--on:#e1e4dc;--muted:#c2c9bd;--p:#acc9aa;--onp:#183519;--err:#ffb4ab}}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--on);font:16px/1.5 system-ui,sans-serif}
main{width:min(440px,92vw);padding:28px;border-radius:28px;background:var(--card);display:grid;gap:14px}
h1{margin:0;font-size:24px}p{margin:0;color:var(--muted)}label{display:grid;gap:6px;font-weight:600}
input{font:inherit;padding:12px 14px;border:1px solid var(--muted);border-radius:12px;background:transparent;color:inherit}
input:focus-visible,button:focus-visible{outline:3px solid var(--p);outline-offset:2px}
button{font:inherit;font-weight:600;padding:10px 22px;border:0;border-radius:20px;background:var(--p);color:var(--onp);justify-self:start;cursor:pointer}
.code{font-size:28px;letter-spacing:.2em;font-weight:700;color:var(--p)}[role=alert]{color:var(--err)}
</style></head><body><main>
<h1>Join ${name}</h1>
<p>Type your Minecraft player name. You get a short code; then try to join the server once. The server checks your account and adds you.</p>
<form id="ask"><label>Player name<input id="name" autocomplete="username" maxlength="16" pattern="[A-Za-z0-9_]{3,16}" required></label><button>Get my code</button></form>
<section id="next" hidden><p>Your code</p><p class="code" id="code"></p><p>Now join the server once. You will be turned away this time; that is expected. Keep this page open.</p><p role="status" id="state"></p></section>
<p role="alert" id="error"></p>
<script>
const $=id=>document.getElementById(id);let name='',code='',timer=0;
const post=(path,body)=>fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json());
$('ask').addEventListener('submit',async event=>{event.preventDefault();$('error').textContent='';name=$('name').value.trim();
 const result=await post('/approve/request',{name});if(result.error){$('error').textContent=result.error;return;}
 if(result.already){$('error').textContent='';$('state').textContent='You are already on the whitelist. Join any time.';$('next').hidden=false;return;}
 code=result.code;$('code').textContent=code;$('next').hidden=false;$('state').textContent='Waiting for your join…';clearInterval(timer);timer=setInterval(check,4000);});
async function check(){const result=await post('/approve/check',{name,code});
 if(result.state==='approved'){clearInterval(timer);$('state').textContent='You are in. Join again now.';}
 else if(result.state==='failed'){clearInterval(timer);$('state').textContent='';$('error').textContent=(result.reason||'The server did not confirm the change.')+' Nothing else changed. Ask the operator to approve you by hand.';}
 else if(result.state==='none'||result.state==='closed'){clearInterval(timer);$('state').textContent='';$('error').textContent='The code expired. Ask for a new one.';}}
</script></main></body></html>`;
}

/** The page for code mode: the visitor types only the code from the disconnect message. */
export function codePage(serverName) {
  const name = escape(serverName);
  return page(serverName).replace(/<p>Type your Minecraft player name\.[\s\S]*<\/script><\/main>/, `<p>Try to join the server. The message that turns you away shows a code. Type it here.</p>
<form id="redeem"><label>Approval code<input id="code" autocomplete="one-time-code" maxlength="7" pattern="[2-9A-HJ-NP-Za-hj-np-z]{3}-?[2-9A-HJ-NP-Za-hj-np-z]{3}" required></label><button>Add me</button></form>
<p role="status" id="state"></p><p role="alert" id="error"></p>
<script>
const $=id=>document.getElementById(id);
$('redeem').addEventListener('submit',async event=>{event.preventDefault();$('error').textContent='';$('state').textContent='Checking…';
 let code=$('code').value.trim().toUpperCase();if(/^[^-]{6}$/.test(code))code=code.slice(0,3)+'-'+code.slice(3);
 const result=await fetch('/approve/redeem',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code})}).then(r=>r.json()).catch(()=>({error:'The page could not reach the server manager.'}));
 $('state').textContent='';
 if(result.error){$('error').textContent=result.error;return;}
 if(result.state==='approved'){$('state').textContent='You are on the whitelist of ${name}. Join again now.';$('redeem').hidden=true;return;}
 if(result.state==='invalid'){$('error').textContent='That code is not valid. It may have expired or been used. Join again to get a new one.';return;}
 $('error').textContent=(result.reason||'The server did not confirm the change.');});
</script></main>`);
}
