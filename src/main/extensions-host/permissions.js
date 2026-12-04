/**
 * The permission catalogue. Each permission names exactly which part of a request the app may hand to an extension, or which
 * part of an answer the app will accept from it. The app enforces both directions. What it cannot enforce is said plainly in
 * UNENFORCEABLE: an extension is still a program that runs as the signed-in Windows user.
 */
export const PERMISSIONS = Object.freeze({
  'drive.info': {en: 'See the drive name, its drive letter and whether it is read-only', yue: '睇到磁碟名稱、磁碟機代號同係咪唯讀', gives: ['drive.name', 'drive.letter', 'drive.readOnly']},
  'drive.root': {en: 'Receive the folder path of the unlocked drive, so it can read the files you see there', yue: '收到已解鎖磁碟嘅資料夾路徑，可以讀你喺度見到嘅檔案', gives: ['drive.root']},
  'file.path': {en: 'Receive the path of the file you run an action on', yue: '收到你執行動作嗰個檔案嘅路徑', gives: ['file.path', 'file.name', 'file.size']},
  'files.create': {en: 'Ask the app to save new files next to that file (never replacing one)', yue: '要求 App 喺個檔案隔籬儲存新檔案（永遠唔會取代現有檔案）', accepts: ['createFiles']},
  'notify': {en: 'Show a notification', yue: '顯示通知', accepts: ['notification']},
  'storage.encrypted-path': {en: 'Receive the folder holding the encrypted storage (scrambled data only, never the key)', yue: '收到存放加密儲存嘅資料夾（只係加密咗嘅資料，永遠唔包括金鑰）', gives: ['storage.path']},
  'destination.path': {en: 'Receive a destination folder you choose each time', yue: '收到你每次揀嘅目的地資料夾', gives: ['destination.path']}
});

export const UNENFORCEABLE = Object.freeze({
  en: 'An extension runs as a normal program under your Windows account. The app controls what it hands over and what answers it accepts, but it cannot stop the program itself from opening other files or using the network. Only allow extensions you trust.',
  yue: '擴充功能會以普通程式身份喺你嘅 Windows 帳戶下執行。App 控制交俾佢嘅資料同接受嘅回覆，但阻止唔到程式自己開其他檔案或者用網絡。只好允許你信任嘅擴充功能。'
});

/** Key names that are never forwarded, whatever an extension asks for. */
const SENSITIVE_KEY = /pass(word|phrase)?|secret|token|credential|private.?key|^key$|cookie|session|authenticator|recovery|pin$|vault/i;
/** Values that look like secrets are refused even under a harmless key. */
const SENSITIVE_VALUE = [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bgh[pousr]_[A-Za-z0-9]{20,}/, /\bey[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, /\bAKIA[0-9A-Z]{16}\b/, /\bsk-[A-Za-z0-9]{20,}/];

export class SensitiveValueError extends Error {
  constructor(where) { super(`A sensitive value (${where}) was kept from the extension.`); this.name = 'SensitiveValueError'; }
}

/** Throws when a value about to leave the app holds anything sensitive. Used on every request as a last guard. */
export function assertNoSensitive(value, where = 'request', depth = 0) {
  if (depth > 8) throw new SensitiveValueError(where);
  if (typeof value === 'string') { if (SENSITIVE_VALUE.some(pattern => pattern.test(value))) throw new SensitiveValueError(where); return; }
  if (Array.isArray(value)) { value.forEach((item, index) => assertNoSensitive(item, `${where}[${index}]`, depth + 1)); return; }
  if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) { if (SENSITIVE_KEY.test(key)) throw new SensitiveValueError(`${where}.${key}`); assertNoSensitive(item, `${where}.${key}`, depth + 1); }
}

const getPath = (source, dotted) => dotted.split('.').reduce((value, key) => value?.[key], source);
const setPath = (target, dotted, value) => { const keys = dotted.split('.'); let node = target; for (const key of keys.slice(0, -1)) node = node[key] ??= {}; node[keys.at(-1)] = value; };

/**
 * Builds the context handed to an extension: only the fields its granted permissions name. Everything else the app knows, the
 * drive key, the password, protected records and other files, is not even copied.
 */
export function filterContext(full, granted) {
  const context = {};
  for (const permission of granted) for (const field of PERMISSIONS[permission]?.gives ?? []) { const value = getPath(full, field); if (value !== undefined) setPath(context, field, value); }
  assertNoSensitive(context, 'context');
  return context;
}

export const ANSWER_LIMITS = Object.freeze({maxAnswerBytes: 64 * 1024, maxMessage: 500, maxNotificationTitle: 80, maxNotificationBody: 300, maxCreatedFiles: 8, maxCreatedFileBytes: 32 * 1024});
const FILE_NAME = /^(?!\.)(?!.*\.\.)[^\\/:*?"<>|\u0000-\u001f]{1,120}$/;
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;

/**
 * Validates one parsed answer against the protocol and the granted permissions. Fields that need a permission the extension does
 * not hold are refused rather than silently dropped, so the author sees the reason in the manager.
 */
export function validateAnswer(answer, {requestId, granted}) {
  const fail = message => { throw Object.assign(new Error(message), {name: 'AnswerError'}); };
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) fail('The answer is not a JSON object.');
  const allowed = ['protocol', 'requestId', 'ok', 'message', 'notification', 'createFiles', 'error'];
  for (const key of Object.keys(answer)) if (!allowed.includes(key)) fail(`The answer has an unknown field "${key}".`);
  if (answer.protocol !== 'mfe-extension/1') fail('The answer does not name protocol "mfe-extension/1".');
  if (answer.requestId !== requestId) fail('The answer belongs to a different request.');
  if (typeof answer.ok !== 'boolean') fail('The answer must say "ok": true or false.');
  const clean = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');
  const out = {ok: answer.ok};
  for (const key of ['message', 'error']) if (answer[key] !== undefined) { if (typeof answer[key] !== 'string' || answer[key].length > ANSWER_LIMITS.maxMessage) fail(`"${key}" must be text of at most ${ANSWER_LIMITS.maxMessage} characters.`); out[key] = clean(answer[key]); }
  if (answer.notification !== undefined) {
    if (!granted.includes('notify')) fail('The answer asks for a notification without the "notify" permission.');
    const n = answer.notification;
    if (!n || typeof n !== 'object' || typeof n.title !== 'string' || typeof n.body !== 'string' || Object.keys(n).some(key => !['title', 'body'].includes(key)) || n.title.length > ANSWER_LIMITS.maxNotificationTitle || n.body.length > ANSWER_LIMITS.maxNotificationBody) fail('"notification" must have a short "title" and "body".');
    out.notification = {title: clean(n.title), body: clean(n.body)};
  }
  if (answer.createFiles !== undefined) {
    if (!granted.includes('files.create')) fail('The answer asks to create files without the "files.create" permission.');
    if (!Array.isArray(answer.createFiles) || answer.createFiles.length > ANSWER_LIMITS.maxCreatedFiles) fail(`"createFiles" must list at most ${ANSWER_LIMITS.maxCreatedFiles} files.`);
    out.createFiles = answer.createFiles.map((file, index) => {
      if (!file || typeof file !== 'object' || Object.keys(file).some(key => !['name', 'content'].includes(key)) || typeof file.name !== 'string' || !FILE_NAME.test(file.name) || RESERVED.test(file.name) || typeof file.content !== 'string') fail(`createFiles[${index}] needs a plain file "name" and text "content".`);
      if (Buffer.byteLength(file.content) > ANSWER_LIMITS.maxCreatedFileBytes) fail(`createFiles[${index}] is larger than ${ANSWER_LIMITS.maxCreatedFileBytes / 1024} KB.`);
      return {name: file.name, content: file.content};
    });
  }
  return out;
}

/** A stable text form of a permission list, used to notice when an update asks for something new. */
export const permissionKey = permissions => [...permissions].sort().join(',');
