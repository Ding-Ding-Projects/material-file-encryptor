/**
 * Whitelist and visitor approval for managed Minecraft servers. Pure functions and a small in-memory state machine; the
 * main process owns the files, the console and the approval page.
 *
 * How a visitor gets in without the operator: on the approval page they type their player name and receive a short code.
 * They then try to join the server once while the code is open. In online mode the server has already checked the account
 * with Mojang before it turns the player away, so a refused join under that name, after the code was issued, proves the
 * person on the page controls that account. Only then is the name added to whitelist.json, and the result is read back.
 * Codes are never stored on disk, never written into the game and never put in a log line. Banned players, operators and
 * reserved names can never approve themselves. Offline-mode servers are refused, because names there are not verified.
 */
import {randomInt} from 'node:crypto';

export const PLAYER_NAME = /^[A-Za-z0-9_]{3,16}$/;
export const LIMITS = Object.freeze({life: [1, 15], tries: [1, 5], rate: [1, 10]});
export const DEFAULT_SETTINGS = Object.freeze({enabled: false, lifeMinutes: 5, triesPerCode: 3, codesPerHour: 4, port: 8170, mode: 'page'});
/** page: the visitor types a name on the page and proves it with one refused join. code: the server plugin shows a code in the disconnect message. */
export const APPROVAL_MODES = Object.freeze(['page', 'code']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const REDEEM_FAILURES_PER_MINUTE = 10;
const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const HISTORY_LIMIT = 200;

/** A code such as 7Q4-K9M: no 0, O, 1 or I, so it reads aloud without mistakes. */
export function newCode(random = randomInt) {
  let value = '';
  for (let index = 0; index < 6; index++) value += CODE_ALPHABET[random(CODE_ALPHABET.length)];
  return value.slice(0, 3) + '-' + value.slice(3);
}

export function validateSettings(input = {}) {
  const out = {...DEFAULT_SETTINGS};
  const whole = (key, [min, max]) => { if (input[key] === undefined) return; if (!Number.isSafeInteger(input[key]) || input[key] < min || input[key] > max) throw new Error(`Choose ${key} between ${min} and ${max}.`); out[key] = input[key]; };
  if (input.enabled !== undefined) { if (typeof input.enabled !== 'boolean') throw new Error('Visitor approval is on or off.'); out.enabled = input.enabled; }
  whole('lifeMinutes', LIMITS.life); whole('triesPerCode', LIMITS.tries); whole('codesPerHour', LIMITS.rate);
  if (input.mode !== undefined) { if (!APPROVAL_MODES.includes(input.mode)) throw new Error('Choose how visitors get a code.'); out.mode = input.mode; }
  if (input.port !== undefined) { if (!Number.isSafeInteger(input.port) || input.port < 1024 || input.port > 65535) throw new Error('Choose an approval page port between 1024 and 65535.'); out.port = input.port; }
  return out;
}

/** Lines a vanilla, Paper or Purpur server logs when it checks an account and when it turns a player away. */
/** Log lines start with a local time such as [17:06:12]. The time is today's, or yesterday's when it would be in the future. */
export function logTime(line, now = Date.now()) {
  const match = /^\[(?:[^\]]*?\s)?(\d{2}):(\d{2}):(\d{2})/.exec(String(line));
  if (!match) return 0;
  const date = new Date(now); date.setHours(Number(match[1]), Number(match[2]), Number(match[3]), 999);
  if (date.getTime() > now + 1000) date.setDate(date.getDate() - 1);
  return date.getTime();
}

export function parseJoinEvents(lines, {at = line => logTime(line)} = {}) {
  const uuids = new Map(), refusals = [];
  for (const raw of lines ?? []) {
    const line = String(raw);
    const id = /UUID of player ([A-Za-z0-9_]{3,16}) is ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i.exec(line);
    if (id) { uuids.set(id[1].toLowerCase(), id[2].toLowerCase()); continue; }
    const refused = /(?:^|\s)([A-Za-z0-9_]{3,16}) \(\/[^)]*\) lost connection: You are not white-?listed on this server/i.exec(line)
      ?? /Disconnecting .*name=([A-Za-z0-9_]{3,16}).*: You are not white-?listed on this server/i.exec(line);
    if (refused) refusals.push({name: refused[1], line: line.slice(0, 400), at: at(line)});
  }
  return refusals.map(item => ({...item, uuid: uuids.get(item.name.toLowerCase()) ?? null}));
}

/** whitelist.json with one more entry. Existing entries are never removed or reordered. */
export function addToWhitelist(text, {name, uuid}) {
  if (!PLAYER_NAME.test(name)) throw new Error('That is not a Minecraft player name.');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(uuid ?? '')) throw new Error('The server did not report a verified account for this player, so nothing was added.');
  const list = parseList(text, 'whitelist.json');
  if (list.some(entry => String(entry.uuid).toLowerCase() === uuid || String(entry.name).toLowerCase() === name.toLowerCase())) return {text: serialize(list), added: false};
  return {text: serialize([...list, {uuid, name}]), added: true};
}

export function removeFromWhitelist(text, name) {
  const list = parseList(text, 'whitelist.json');
  const kept = list.filter(entry => String(entry.name).toLowerCase() !== String(name).toLowerCase());
  return {text: serialize(kept), removed: kept.length !== list.length};
}

export function parseList(text, label) {
  if (!text || !String(text).trim()) return [];
  let value;
  try { value = JSON.parse(text); } catch { throw new Error(label + ' is not valid JSON, so it was left unchanged.'); }
  if (!Array.isArray(value)) throw new Error(label + ' is not a list, so it was left unchanged.');
  return value.filter(entry => entry && typeof entry === 'object' && typeof entry.name === 'string');
}
const serialize = list => JSON.stringify(list, null, 2) + '\n';

/** Names that can never approve themselves: banned players, operators, and names reserved by the operator. */
export function blockedNames({bannedText = '', opsText = '', reserved = []} = {}) {
  const names = new Set(reserved.map(name => String(name).toLowerCase()));
  for (const entry of safeList(bannedText)) names.add(entry.name.toLowerCase());
  for (const entry of safeList(opsText)) names.add(entry.name.toLowerCase());
  return names;
}
const safeList = text => { try { return parseList(text, 'list'); } catch { return []; } };

/**
 * Open codes for one server. request() issues a code for a name; confirm() turns refused joins into approvals; the caller
 * writes whitelist.json and reads it back before calling settle(). History keeps outcomes, never codes.
 */
export function createVisitorApprovals({now = () => Date.now(), random = randomInt} = {}) {
  const open = new Map(), issued = [], history = [], failures = [];
  const log = (name, outcome) => { history.unshift({name, outcome, at: new Date(now()).toISOString()}); history.length = Math.min(history.length, HISTORY_LIMIT); };
  const expire = () => { for (const [key, item] of open) if (item.expiresAt <= now()) { open.delete(key); log(item.name, 'expired'); } };
  return {
    request(name, {settings, blocked = new Set(), onlineMode = true, whitelisted = new Set()}) {
      expire();
      if (!settings.enabled) throw new Error('Visitor approval is off on this server.');
      if (!onlineMode) throw new Error('This server is in offline mode, where player names are not verified, so visitors cannot approve themselves.');
      if (!PLAYER_NAME.test(name ?? '')) throw new Error('Type your Minecraft player name: 3 to 16 letters, digits or underscores.');
      const key = name.toLowerCase();
      if (blocked.has(key)) { log(name, 'refused'); throw new Error('This name cannot approve itself here. Ask the server’s operator.'); }
      if (whitelisted.has(key)) return {already: true};
      const hour = now() - 3600000;
      if (issued.filter(item => item.key === key && item.at > hour).length >= settings.codesPerHour) throw new Error('Too many codes for this name in the last hour. Try again later.');
      const code = newCode(random), expiresAt = now() + settings.lifeMinutes * 60000;
      open.set(key, {name, code, issuedAt: now(), expiresAt, tries: 0});
      issued.push({key, at: now()}); while (issued.length > 1000) issued.shift();
      log(name, 'code-issued');
      return {code, expiresAt};
    },
    /** The page shows the code back to the visitor to confirm they are the one who asked; a wrong code costs a try. */
    check(name, code, {settings}) {
      expire();
      const item = open.get(String(name ?? '').toLowerCase());
      if (!item) return {state: 'none'};
      if (item.code !== String(code ?? '').toUpperCase()) {
        item.tries++;
        if (item.tries >= settings.triesPerCode) { open.delete(item.name.toLowerCase()); log(item.name, 'too-many-tries'); return {state: 'closed'}; }
        return {state: 'wrong', triesLeft: settings.triesPerCode - item.tries};
      }
      return {state: item.approvedAt ? 'approved' : item.failed ? 'failed' : 'waiting', expiresAt: item.expiresAt, reason: item.failed ?? null};
    },
    /** Refused joins seen in the log after a code was issued become approvals to apply. */
    confirm(refusals) {
      expire();
      const ready = [];
      for (const refusal of refusals) {
        const item = open.get(refusal.name.toLowerCase());
        if (!item || item.approvedAt || item.applying || refusal.at < item.issuedAt) continue;
        item.applying = true; ready.push({name: item.name, uuid: refusal.uuid});
      }
      return ready;
    },
    settle(name, {ok, reason = null}) {
      const item = open.get(String(name).toLowerCase()); if (!item) return;
      item.applying = false;
      if (ok) { item.approvedAt = now(); log(item.name, 'approved'); } else { item.failed = reason ?? 'The server did not confirm the change.'; log(item.name, 'not-added'); }
    },
    /**
     * Code mode: the server plugin reports a refused join of a verified account. The code is bound to that account (name
     * and UUID) and this server; asking again for the same account replaces its open code.
     */
    issueForJoin({name, uuid}, {settings, blocked = new Set(), onlineMode = true, whitelisted = new Set()}) {
      expire();
      if (!settings.enabled || settings.mode !== 'code') return {message: 'Ask the server operator to add you.'};
      if (!onlineMode) return {message: 'This server does not verify accounts, so ask the operator to add you.'};
      if (!PLAYER_NAME.test(name ?? '') || !UUID.test(String(uuid ?? '').toLowerCase())) throw new Error('Invalid join report.');
      const key = name.toLowerCase(); uuid = uuid.toLowerCase();
      if (blocked.has(key)) { log(name, 'refused'); return {message: 'Ask the server operator to add you.'}; }
      if (whitelisted.has(key)) return {message: 'You are already on the whitelist. Join again.'};
      const hour = now() - 3600000;
      if (issued.filter(item => item.key === key && item.at > hour).length >= settings.codesPerHour) return {message: 'Too many codes for this account in the last hour. Try again later.'};
      for (const [k, item] of open) if (item.uuid === uuid) open.delete(k);
      let code; do code = newCode(random); while (open.has('code:' + code));
      const expiresAt = now() + settings.lifeMinutes * 60000;
      open.set('code:' + code, {name, uuid, code, issuedAt: now(), expiresAt, tries: 0, byCode: true});
      issued.push({key, at: now()}); while (issued.length > 1000) issued.shift();
      log(name, 'code-issued');
      return {code, expiresInMinutes: settings.lifeMinutes, expiresAt};
    },
    /**
     * Code mode: the visitor types only the code. It is taken atomically, so two requests can never both apply it, and
     * eligibility is checked again. Failed attempts are throttled for the whole server.
     */
    redeem(code, {settings, blocked = new Set(), onlineMode = true}) {
      expire();
      if (!settings.enabled || settings.mode !== 'code') throw new Error('Approval codes are off on this server.');
      const minute = now() - 60000;
      failures.splice(0, failures.length, ...failures.filter(at => at > minute));
      if (failures.length >= REDEEM_FAILURES_PER_MINUTE) throw new Error('Too many wrong codes. Wait a minute and try again.');
      const key = 'code:' + String(code ?? '').trim().toUpperCase();
      const item = open.get(key);
      if (!item || !item.byCode) { failures.push(now()); return {state: 'invalid'}; }
      open.delete(key);
      if (!onlineMode) { log(item.name, 'refused'); return {state: 'refused', reason: 'This server no longer verifies accounts.'}; }
      if (blocked.has(item.name.toLowerCase())) { log(item.name, 'refused'); return {state: 'refused', reason: 'Ask the server operator to add you.'}; }
      return {state: 'apply', name: item.name, uuid: item.uuid};
    },
    record(name, outcome) { log(name, outcome); },
    cancelAll() { for (const item of open.values()) log(item.name, 'cancelled'); open.clear(); },
    get openCount() { expire(); return [...open.values()].filter(item => !item.approvedAt).length; },
    get history() { return history.slice(); }
  };
}
