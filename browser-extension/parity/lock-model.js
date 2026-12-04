// Toy locks for any element of the extension: the policy list, credential hashing, TOTP (RFC 6238) and the attempt budget.
// This is a self-imposed speed bump, never security. A browser extension cannot reach the operating system's credential
// vault, so each lock keeps its own salted PBKDF2 hashes in this extension's local storage, and a TOTP secret is kept
// encrypted with a key derived from that lock's own PIN or password. Nothing here is ever written to history, exports or
// logs, and no value, length or composition of a stored secret is ever displayed.

export const locksKey = 'mfe-extension-element-locks-v1';
export const POLICIES = Object.freeze({
  pin: ['pin'], password: ['password'], 'pin+password': ['pin', 'password'], 'password+totp': ['password', 'totp'], 'pin+totp': ['pin', 'totp'], 'password+pin+totp': ['password', 'pin', 'totp'],
});
export const POLICY_NAMES = Object.freeze({
  pin: ['PIN', 'PIN'], password: ['Password', '密碼'], 'pin+password': ['PIN plus password', 'PIN 加密碼'], 'password+totp': ['Password plus authenticator code', '密碼加驗證碼'],
  'pin+totp': ['PIN plus authenticator code', 'PIN 加驗證碼'], 'password+pin+totp': ['Password plus PIN plus authenticator code', '密碼加 PIN 加驗證碼'],
});
export const DURATIONS = Object.freeze(['surface', 'minutes', 'close']);
export const ITERATIONS = 210000;
export const ATTEMPTS = Object.freeze({allowed: 5, cooldownMs: 30000});
export const LOCK_COPY = Object.freeze({
  disclosure: ['This lock is just for fun. It is a speed bump you set for yourself, not security: it does not encrypt or protect anything from someone else using this browser.', '呢個鎖只係玩吓。佢係你自己設嘅減速帶，唔係保安：唔會加密，亦唔會防止其他人用呢個瀏覽器。'],
  recovery: ['If you forget it, remove every lock by deleting this extension’s local data: remove the extension and add it again, or clear its storage in the browser’s extension settings. The browser keeps that data in your profile’s Local Extension Settings and Local Storage folders for this extension.', '如果唔記得，可以刪除呢個擴充功能嘅本機資料嚟移除所有鎖：移除擴充功能再重新加返，或者喺瀏覽器擴充功能設定清除佢嘅儲存空間。瀏覽器將呢啲資料放喺你設定檔入面呢個擴充功能嘅 Local Extension Settings 同 Local Storage 資料夾。'],
  storage: ['A browser extension cannot use the operating system’s credential vault, so this lock keeps a salted hash in this extension’s own storage; an authenticator secret is kept encrypted with this lock’s own PIN or password.', '瀏覽器擴充功能用唔到作業系統嘅憑證庫，所以呢個鎖只會喺擴充功能自己嘅儲存空間保留加鹽雜湊；驗證器密鑰會用呢個鎖自己嘅 PIN 或密碼加密。'],
  mismatch: ['That did not match. Try again, or use the recovery route below.', '唔啱。再試一次，或者用下面嘅還原方法。'],
  cooldown: seconds => [`Too many tries. Wait ${seconds} seconds, then try again. Nothing was deleted.`, `試咗太多次。等 ${seconds} 秒再試，乜都冇刪除。`],
});

const enc = new TextEncoder();
const subtle = () => globalThis.crypto?.subtle;
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = text => Uint8Array.from(atob(text), char => char.charCodeAt(0));

export function checkPin(pin) { return /^\d{4,12}$/.test(String(pin)) ? '' : 'Use 4 to 12 digits.'; }
export function checkPassword(password) { const value = String(password); return value.length >= 8 && value.length <= 128 && !/[\u0000-\u001f\u007f]/.test(value) ? '' : 'Use 8 to 128 characters without control characters.'; }

// Base32 (RFC 4648) for authenticator secrets.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Decode(input) {
  const clean = String(input).toUpperCase().replace(/[\s=-]/g, '');
  if (!clean || /[^A-Z2-7]/.test(clean)) throw new Error('Use the letters A to Z and digits 2 to 7.');
  let bits = 0, value = 0; const out = [];
  for (const char of clean) { value = (value << 5) | ALPHABET.indexOf(char); bits += 5; if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; } }
  return new Uint8Array(out);
}
export function base32Encode(bytes) {
  let bits = 0, value = 0, out = '';
  for (const byte of bytes) { value = (value << 8) | byte; bits += 8; while (bits >= 5) { out += ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}
export function checkTotpSecret(secret) { try { return base32Decode(secret).length >= 10 ? '' : 'Use a secret of at least 16 characters.'; } catch (error) { return error.message; } }

/** RFC 6238 TOTP with HMAC-SHA-1, 30-second steps. */
export async function totp(secretBytes, timeMs, {digits = 6, step = 30} = {}) {
  const counter = Math.floor(timeMs / 1000 / step), message = new Uint8Array(8);
  let rest = counter; for (let index = 7; index >= 0; index--) { message[index] = rest & 255; rest = Math.floor(rest / 256); }
  const key = await subtle().importKey('raw', secretBytes, {name: 'HMAC', hash: 'SHA-1'}, false, ['sign']);
  const mac = new Uint8Array(await subtle().sign('HMAC', key, message)), offset = mac[19] & 15;
  const code = ((mac[offset] & 127) << 24 | mac[offset + 1] << 16 | mac[offset + 2] << 8 | mac[offset + 3]) % 10 ** digits;
  return String(code).padStart(digits, '0');
}
/** Accepts the current code and one step either side for clock skew. */
export async function verifyTotp(secretBytes, code, timeMs) {
  if (!/^\d{6}$/.test(String(code))) return false;
  for (const skew of [0, -1, 1]) if (await totp(secretBytes, timeMs + skew * 30000) === String(code)) return true;
  return false;
}
export function otpauthUri(secret, label) { return `otpauth://totp/${encodeURIComponent('Material File Encryptor:' + label)}?secret=${secret}&issuer=Material%20File%20Encryptor&algorithm=SHA1&digits=6&period=30`; }

async function derive(secret, salt, iterations = ITERATIONS) {
  const material = await subtle().importKey('raw', enc.encode(String(secret)), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await subtle().deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt, iterations}, material, 512));
}
/** A salted verifier for one knowledge factor plus a separate wrapping key half, never the value itself. */
export async function makeVerifier(secret, {iterations = ITERATIONS} = {}) {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16)), bits = await derive(secret, salt, iterations);
  return {salt: b64(salt), hash: b64(bits.slice(0, 32)), iterations};
}
async function verifierBits(secret, verifier) { return derive(secret, unb64(verifier.salt), verifier.iterations); }
function equal(a, b) { if (a.length !== b.length) return false; let diff = 0; for (let index = 0; index < a.length; index++) diff |= a[index] ^ b[index]; return diff === 0; }
export async function checkVerifier(secret, verifier) { return equal((await verifierBits(secret, verifier)).slice(0, 32), unb64(verifier.hash)); }

async function wrapKey(secret, verifier) { return subtle().importKey('raw', (await verifierBits(secret, verifier)).slice(32), 'AES-GCM', false, ['encrypt', 'decrypt']); }
export async function sealTotp(secretText, knowledge, verifier) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const data = await subtle().encrypt({name: 'AES-GCM', iv}, await wrapKey(knowledge, verifier), base32Decode(secretText));
  return {iv: b64(iv), data: b64(data)};
}
export async function openTotp(sealed, knowledge, verifier) { return new Uint8Array(await subtle().decrypt({name: 'AES-GCM', iv: unb64(sealed.iv)}, await wrapKey(knowledge, verifier), unb64(sealed.data))); }

/** Builds a lock record. `credentials` holds {pin, password, totp} as the policy needs. Throws with a plain reason. */
export async function createLock({id, target, name, policy, credentials, duration = {mode: 'close', minutes: 0}, now = Date.now(), iterations = ITERATIONS}) {
  const factors = POLICIES[policy];
  if (!factors) throw new Error('Choose one of the six policies.');
  if (!/^[A-Za-z0-9:#>_.-]{1,400}$/.test(String(target))) throw new Error('The element cannot be identified.');
  if (!DURATIONS.includes(duration.mode) || (duration.mode === 'minutes' && !(Number.isInteger(duration.minutes) && duration.minutes >= 1 && duration.minutes <= 1440))) throw new Error('Choose how long an unlock lasts.');
  const record = {id, target: String(target), name: String(name).slice(0, 120), policy, factors: {}, duration: {mode: duration.mode, minutes: duration.mode === 'minutes' ? duration.minutes : 0}, createdAt: new Date(now).toISOString()};
  for (const factor of factors) {
    if (factor === 'pin') { const problem = checkPin(credentials.pin); if (problem) throw new Error(problem); record.factors.pin = await makeVerifier(credentials.pin, {iterations}); }
    if (factor === 'password') { const problem = checkPassword(credentials.password); if (problem) throw new Error(problem); record.factors.password = await makeVerifier(credentials.password, {iterations}); }
  }
  if (factors.includes('totp')) {
    const problem = checkTotpSecret(credentials.totp); if (problem) throw new Error(problem);
    const wrappedBy = factors[0];
    record.factors.totp = {...(await sealTotp(credentials.totp, credentials[wrappedBy], record.factors[wrappedBy])), wrappedBy};
  }
  return record;
}

/**
 * Checks the factors of one attempt in order. `answers` holds the values entered so far. Returns {ok, failedAt}. A missing
 * factor fails; nothing is downgraded.
 */
export async function verifyLock(record, answers, now = Date.now()) {
  const factors = POLICIES[record.policy] || [];
  for (const factor of factors) {
    if (factor === 'totp') {
      const knowledge = answers[record.factors.totp.wrappedBy];
      let secret;
      try { secret = await openTotp(record.factors.totp, knowledge, record.factors[record.factors.totp.wrappedBy]); } catch { return {ok: false, failedAt: 'totp'}; }
      if (!(await verifyTotp(secret, answers.totp, now))) return {ok: false, failedAt: 'totp'};
    } else if (typeof answers[factor] !== 'string' || !(await checkVerifier(answers[factor], record.factors[factor]))) return {ok: false, failedAt: factor};
  }
  return {ok: true, failedAt: null};
}

/** One attempt budget per lock, shared by the keypad and the typed entry. */
export function createAttemptBudget({clock = () => Date.now()} = {}) {
  const state = new Map();
  return {
    blockedFor(id) { const row = state.get(id); if (!row?.until) return 0; const left = row.until - clock(); return left > 0 ? Math.ceil(left / 1000) : 0; },
    fail(id) { const row = state.get(id) || {count: 0, until: 0}; row.count += 1; if (row.count >= ATTEMPTS.allowed) { row.until = clock() + ATTEMPTS.cooldownMs; row.count = 0; } state.set(id, row); return this.blockedFor(id); },
    succeed(id) { state.delete(id); },
  };
}

const validRecord = row => row && typeof row === 'object' && typeof row.id === 'string' && /^[a-z0-9]{1,24}$/.test(row.id) && POLICIES[row.policy] && typeof row.target === 'string' && POLICIES[row.policy].every(factor => row.factors?.[factor]);
export function readLocks(storage) { try { const list = JSON.parse(storage?.getItem(locksKey) || '[]'); return Array.isArray(list) ? list.filter(validRecord).slice(0, 200) : []; } catch { return []; } }
export function writeLocks(storage, list) { storage.setItem(locksKey, JSON.stringify(list.slice(0, 200))); }

/** What history may record about a lock: its configuration only, never a credential. */
export function lockHistoryEntry(action, record) { return {action, lock: record.id, target: record.target, name: record.name, policy: record.policy, duration: record.duration.mode}; }

/** The unlock window for one lock, kept in memory for this page only. */
export function unlockUntil(record, now = Date.now()) {
  if (record.duration.mode === 'minutes') return now + record.duration.minutes * 60000;
  return record.duration.mode === 'surface' ? 'surface' : Infinity;
}
