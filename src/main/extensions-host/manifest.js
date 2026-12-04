/**
 * Extension manifest contract, version 1.
 *
 * An extension is a folder holding `extension.json` and one program or script. The app never loads extension code into its own
 * process: it starts the program only when one of the extension's hooks or actions runs, writes one JSON request to its standard
 * input and reads one JSON answer from its standard output (see protocol.js). This file validates the manifest and refuses
 * anything it does not understand, so a manifest error is shown in the manager instead of being guessed around.
 */
import {PERMISSIONS} from './permissions.js';

export const MANIFEST_FILE = 'extension.json';
export const MANIFEST_VERSION = 1;
export const API_VERSION = 1;
export const MAX_MANIFEST_BYTES = 32 * 1024;

/** Where an extension can hook into the app. Each hook names the context the app can offer and the permission each part needs. */
export const HOOKS = Object.freeze({
  'drive.unlocked': {kind: 'event', en: 'After a drive is unlocked', yue: '解鎖磁碟之後'},
  'drive.locked': {kind: 'event', en: 'After a drive is locked', yue: '鎖上磁碟之後'},
  'file.action': {kind: 'action', en: 'Actions on files inside an unlocked drive', yue: '已解鎖磁碟入面檔案嘅動作'},
  'backup.target': {kind: 'action', en: 'Copy the encrypted storage to another place', yue: '將加密儲存複製去其他地方'}
});

/** Runtimes an extension can name. `node` is the runtime the app itself ships, so it is always present. */
export const RUNTIMES = Object.freeze({
  node: {en: 'The JavaScript runtime bundled with the app', yue: 'App 自帶嘅 JavaScript 執行環境', extensions: ['.js', '.mjs', '.cjs']},
  powershell: {en: 'Windows PowerShell', yue: 'Windows PowerShell', extensions: ['.ps1']},
  python: {en: 'Python, if it is installed', yue: 'Python（如已安裝）', extensions: ['.py']},
  executable: {en: 'A program in the extension folder', yue: '擴充功能資料夾入面嘅程式', extensions: ['.exe', '.cmd', '.bat', '']}
});

const ID = /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?){1,5}$/;
const SEMVER = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})(?:-[0-9A-Za-z.-]{1,32})?$/;
const ACTION_ID = /^[a-z][a-z0-9-]{0,47}$/;
const FILE_KIND = /^(?:\*|\.[a-z0-9]{1,16})$/;
const ENTRY = /^(?!.*\.\.)(?![\\/])[A-Za-z0-9._-]{1,64}(?:[\\/][A-Za-z0-9._-]{1,64}){0,3}$/;
const KEYS = ['manifestVersion', 'id', 'name', 'version', 'apiVersion', 'description', 'author', 'homepage', 'runtime', 'entry', 'hooks', 'actions', 'permissions', 'timeoutMs', 'nameYue', 'descriptionYue'];
const ACTION_KEYS = ['id', 'hook', 'title', 'titleYue', 'description', 'descriptionYue', 'fileKinds'];

export const LIMITS = Object.freeze({defaultTimeoutMs: 10000, minTimeoutMs: 1000, maxTimeoutMs: 60000, maxActions: 16, maxPermissions: Object.keys(PERMISSIONS).length});

class ManifestError extends Error {
  constructor(message, field) { super(message); this.name = 'ManifestError'; this.field = field; }
}
const refuse = (field, message) => { throw new ManifestError(message, field); };
const text = (value, field, max, {required = true} = {}) => {
  if (value === undefined && !required) return undefined;
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) refuse(field, `"${field}" must be plain text of at most ${max} characters.`);
  return value.trim();
};

/** Compares two semantic versions. Pre-release tags sort before the release they lead to. */
export function compareVersions(a, b) {
  const pa = SEMVER.exec(a), pb = SEMVER.exec(b);
  if (!pa || !pb) throw new Error('Invalid version.');
  for (let index = 1; index <= 3; index++) { const delta = Number(pa[index]) - Number(pb[index]); if (delta) return Math.sign(delta); }
  const ta = a.split('-')[1], tb = b.split('-')[1];
  if (ta === tb) return 0;
  if (ta === undefined) return 1;
  if (tb === undefined) return -1;
  return ta < tb ? -1 : 1;
}

/**
 * Validates parsed manifest JSON and returns a frozen, normalized copy. Every refusal names the field so the manager can show it.
 * Unknown keys are refused: a manifest written for a newer contract must not run with permissions this app cannot read.
 */
export function validateManifest(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) refuse('manifest', 'The manifest must be a JSON object.');
  for (const key of Object.keys(value)) if (!KEYS.includes(key)) refuse(key, `"${key}" is not a manifest field this app understands.`);
  if (value.manifestVersion !== MANIFEST_VERSION) refuse('manifestVersion', `"manifestVersion" must be ${MANIFEST_VERSION}.`);
  if (typeof value.id !== 'string' || !ID.test(value.id)) refuse('id', '"id" must be a lowercase dotted name such as "com.example.checksum".');
  if (typeof value.version !== 'string' || !SEMVER.test(value.version)) refuse('version', '"version" must be a version such as 1.0.0.');
  if (value.apiVersion !== API_VERSION) refuse('apiVersion', `This app supports extension API version ${API_VERSION}; the manifest asks for ${JSON.stringify(value.apiVersion)}.`);
  const name = text(value.name, 'name', 60), description = text(value.description, 'description', 400);
  const nameYue = text(value.nameYue, 'nameYue', 60, {required: false}), descriptionYue = text(value.descriptionYue, 'descriptionYue', 400, {required: false});
  const author = text(value.author, 'author', 80, {required: false});
  let homepage;
  if (value.homepage !== undefined) {
    try { const url = new URL(value.homepage); if (url.protocol !== 'https:' || url.username || url.password) throw new Error(); homepage = url.href; }
    catch { refuse('homepage', '"homepage" must be an https address.'); }
  }
  if (!Object.hasOwn(RUNTIMES, value.runtime)) refuse('runtime', `"runtime" must be one of ${Object.keys(RUNTIMES).join(', ')}.`);
  if (typeof value.entry !== 'string' || !ENTRY.test(value.entry)) refuse('entry', '"entry" must be a relative file path inside the extension folder.');
  const suffix = (/\.[A-Za-z0-9]+$/.exec(value.entry)?.[0] ?? '').toLowerCase();
  if (!RUNTIMES[value.runtime].extensions.includes(suffix)) refuse('entry', `The ${value.runtime} runtime cannot run "${value.entry}".`);
  if (!Array.isArray(value.permissions) || value.permissions.length > LIMITS.maxPermissions) refuse('permissions', '"permissions" must be a list.');
  const permissions = [...new Set(value.permissions)];
  if (permissions.length !== value.permissions.length) refuse('permissions', '"permissions" lists a permission twice.');
  for (const item of permissions) if (!Object.hasOwn(PERMISSIONS, item)) refuse('permissions', `"${item}" is not a permission this app knows.`);
  if (!Array.isArray(value.hooks) || !value.hooks.length) refuse('hooks', '"hooks" must list at least one hook.');
  const hooks = [...new Set(value.hooks)];
  for (const hook of hooks) if (!Object.hasOwn(HOOKS, hook)) refuse('hooks', `"${hook}" is not a hook this app offers.`);
  const actions = [];
  if (value.actions !== undefined && !Array.isArray(value.actions)) refuse('actions', '"actions" must be a list.');
  for (const [index, action] of (value.actions ?? []).entries()) {
    const field = `actions[${index}]`;
    if (!action || typeof action !== 'object' || Array.isArray(action)) refuse(field, `${field} must be an object.`);
    for (const key of Object.keys(action)) if (!ACTION_KEYS.includes(key)) refuse(field, `${field}.${key} is not an action field this app understands.`);
    if (typeof action.id !== 'string' || !ACTION_ID.test(action.id)) refuse(field, `${field}.id must be a short lowercase name.`);
    if (actions.some(item => item.id === action.id)) refuse(field, `${field}.id repeats "${action.id}".`);
    if (!hooks.includes(action.hook) || HOOKS[action.hook].kind !== 'action') refuse(field, `${field}.hook must be one of the action hooks listed in "hooks".`);
    const fileKinds = action.fileKinds === undefined ? (action.hook === 'file.action' ? ['*'] : []) : action.fileKinds;
    if (!Array.isArray(fileKinds) || fileKinds.length > 32 || fileKinds.some(kind => typeof kind !== 'string' || !FILE_KIND.test(kind))) refuse(field, `${field}.fileKinds must list file name endings such as ".txt", or "*".`);
    if (action.hook !== 'file.action' && fileKinds.length) refuse(field, `${field}.fileKinds only applies to file actions.`);
    actions.push(Object.freeze({id: action.id, hook: action.hook, title: text(action.title, field + '.title', 60), titleYue: text(action.titleYue, field + '.titleYue', 60, {required: false}), description: text(action.description, field + '.description', 240, {required: false}), descriptionYue: text(action.descriptionYue, field + '.descriptionYue', 240, {required: false}), fileKinds: Object.freeze([...fileKinds])}));
  }
  if (actions.length > LIMITS.maxActions) refuse('actions', `An extension can add at most ${LIMITS.maxActions} actions.`);
  for (const hook of hooks) if (HOOKS[hook].kind === 'action' && !actions.some(action => action.hook === hook)) refuse('actions', `The "${hook}" hook needs at least one action.`);
  for (const hook of hooks) for (const needed of PERMISSIONS_REQUIRED_BY_HOOK[hook] ?? []) if (!permissions.includes(needed)) refuse('permissions', `The "${hook}" hook needs the "${needed}" permission.`);
  const timeoutMs = value.timeoutMs ?? LIMITS.defaultTimeoutMs;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < LIMITS.minTimeoutMs || timeoutMs > LIMITS.maxTimeoutMs) refuse('timeoutMs', `"timeoutMs" must be between ${LIMITS.minTimeoutMs} and ${LIMITS.maxTimeoutMs}.`);
  return Object.freeze({manifestVersion: MANIFEST_VERSION, id: value.id, name, nameYue, version: value.version, apiVersion: API_VERSION, description, descriptionYue, author, homepage, runtime: value.runtime, entry: value.entry.replaceAll('\\', '/'), hooks: Object.freeze(hooks), actions: Object.freeze(actions), permissions: Object.freeze(permissions.sort()), timeoutMs});
}

/** A hook is pointless without the context it exists for, so the manifest must ask for it. */
export const PERMISSIONS_REQUIRED_BY_HOOK = Object.freeze({
  'file.action': ['file.path'],
  'backup.target': ['storage.encrypted-path', 'destination.path']
});

/** Parses manifest bytes. JSON errors and size errors become the same named manifest refusal. */
export function parseManifest(bytes) {
  if (bytes.length > MAX_MANIFEST_BYTES) throw new ManifestError(`The manifest is larger than ${MAX_MANIFEST_BYTES / 1024} KB.`, 'manifest');
  let value;
  try { value = JSON.parse(String(bytes).replace(/^﻿/, '')); } catch (error) { throw new ManifestError('The manifest is not valid JSON: ' + error.message, 'manifest'); }
  return validateManifest(value);
}

export {ManifestError};
