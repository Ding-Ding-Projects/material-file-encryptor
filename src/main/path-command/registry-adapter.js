import {execFileSync, spawn as nodeSpawn} from 'node:child_process';
import path from 'node:path';

/**
 * The only code that touches the real per-user environment key. Everything above it receives an adapter object, so
 * tests use an in-memory fake and never reach the registry. read() returns the unexpanded value with its registry
 * type, or null when the value does not exist; write() keeps the supplied type.
 */
const KEY = 'HKCU\\Environment';
const ALLOWED_TYPES = new Set(['REG_SZ', 'REG_EXPAND_SZ']);

export function parseRegQuery(output) {
  const line = String(output).split(/\r?\n/).find(item => /^\s+Path\s+REG_[A-Z_]+/i.test(item));
  if (!line) return null;
  const match = /^\s+Path\s+(REG_[A-Z_]+)(?:\s{4}(.*))?$/i.exec(line);
  if (!match) return {type: 'UNKNOWN', value: ''};
  return {type: match[1].toUpperCase(), value: match[2] ?? ''};
}

export function createRegistryAdapter({run = execFileSync, systemRoot = process.env.SystemRoot || 'C:\\Windows'} = {}) {
  const reg = path.win32.join(systemRoot, 'System32', 'reg.exe');
  return {
    allowedTypes: ALLOWED_TYPES,
    read() {
      try { return parseRegQuery(run(reg, ['query', KEY, '/v', 'Path'], {encoding: 'utf8', windowsHide: true, timeout: 4000})); }
      catch (error) {
        // reg.exe exits 1 when the value does not exist; any other failure must not be mistaken for "no PATH".
        if (error?.status === 1 && /unable to find/i.test(String(error?.stderr || error?.message))) return null;
        throw error;
      }
    },
    write(value, type) {
      if (!ALLOWED_TYPES.has(type)) throw new Error('Unsupported PATH registry type.');
      run(reg, ['add', KEY, '/v', 'Path', '/t', type, '/d', value, '/f'], {windowsHide: true, timeout: 4000, stdio: 'ignore'});
    },
  };
}

/** Tells running programs the environment changed. Detached and best effort: the install never waits on it. */
export function broadcastEnvironmentChange({spawn = nodeSpawn, systemRoot = process.env.SystemRoot || 'C:\\Windows'} = {}) {
  const script = "Add-Type -Namespace M -Name N -MemberDefinition '[DllImport(\"user32.dll\",SetLastError=true,CharSet=CharSet.Auto)] public static extern IntPtr SendMessageTimeout(IntPtr h,uint m,UIntPtr w,string l,uint f,uint t,out UIntPtr r);'; $r=[UIntPtr]::Zero; [void][M.N]::SendMessageTimeout([IntPtr]0xffff,0x1A,[UIntPtr]::Zero,'Environment',2,3000,[ref]$r)";
  try {
    const child = spawn(path.win32.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', script], {detached: true, stdio: 'ignore', windowsHide: true});
    child.on?.('error', () => {});
    child.unref?.();
    return true;
  } catch { return false; }
}
