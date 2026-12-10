// The installer project: one `installer.isproj.json` that every target reads. Normalising is strict so a project from
// another place (an import, a hand edit) can never smuggle in a path outside its folder, a script hook or a signing step.
export const TARGETS = Object.freeze(['inno', 'nsis', 'msi', 'squirrel', 'sfx', 'zip', 'vhdx']);
/** Targets that stay off unless switched on: the disk needs administrator approval to build. */
export const OPT_IN_TARGETS = Object.freeze(['vhdx']);
export const PAGES = Object.freeze(['welcome', 'license', 'readme', 'directory', 'shortcuts', 'finish']);
export const TARGET_LABELS = Object.freeze({inno: 'Inno Setup', nsis: 'NSIS', msi: 'WiX MSI', squirrel: 'Squirrel.Windows', sfx: '7-Zip self-extracting', zip: 'Zip archive', vhdx: 'Virtual disk'});
export const SCOPES = Object.freeze(['user', 'machine']);
export const PROJECT_FILE = 'installer.isproj.json';
export const PROJECT_VERSION = 1;

const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v));
const GUID = /^\{?[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}\}?$/;
const VERSION = /^(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})(?:\.(0|[1-9]\d{0,4}))?$/;

/** A relative path inside the project folder: forward or back slashes, no drive, no root, no `..`. */
export function relativePath(value, label) {
  const text = String(value ?? '').trim().replace(/\\/g, '/');
  if (!text || text.length > 260 || text.startsWith('/') || /^[A-Za-z]:/.test(text) || /[\0<>|"?*]/.test(text) || text.split('/').some(part => part === '..' || part === '')) throw new Error(label + ' must be a folder or file inside the project folder.');
  return text.replace(/\/$/, '');
}

function text(value, label, {max = 120, required = true, pattern = /^[^\0\r\n<>"|]*$/} = {}) {
  const t = String(value ?? '').trim();
  if (!t) { if (required) throw new Error(label + ' is required.'); return ''; }
  if (t.length > max || !pattern.test(t)) throw new Error(label + ' has characters an installer cannot use.');
  return t;
}

/** Glob patterns for files to leave out: *, ** and ? only, matched against forward-slash relative paths. */
export function globToRegExp(glob) {
  const g = String(glob).replace(/\\/g, '/');
  if (!g || g.length > 200 || /[\0]/.test(g)) throw new Error('An exclude pattern is empty or too long.');
  let out = '';
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === '*' && g[i + 1] === '*') { out += '.*'; i++; if (g[i + 1] === '/') i++; }
    else if (c === '*') out += '[^/]*';
    else if (c === '?') out += '[^/]';
    else out += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(g.includes('/') ? '^' + out + '$' : '(^|/)' + out + '$', 'i');
}

export function newGuid(randomUUID) { return '{' + randomUUID().toUpperCase() + '}'; }

/** A fresh project for an app, read from its package.json fields. */
export function defaultProject({name, version, publisher = '', exe, payload = 'dist/win-unpacked', icon = '', randomUUID}) {
  return normalizeProject({
    version: PROJECT_VERSION, product: {name, version, publisher, appId: newGuid(randomUUID), exe, icon},
    payload: {folder: payload, exclude: ['*.pdb', '*.map']}, install: {scope: 'user', startMenu: true, desktop: false, launchAfter: true},
    targets: Object.fromEntries(TARGETS.map(t => [t, !OPT_IN_TARGETS.includes(t)])), output: 'out/installers', signing: {enabled: false}
  });
}

/** Validates and fills a project. Throws one plain sentence for the first problem found. */
export function normalizeProject(input) {
  if (!plain(input)) throw new Error('The installer project is not a JSON object.');
  if (input.version !== PROJECT_VERSION) throw new Error('This installer project was made by a newer version of the app.');
  const p = plain(input.product) ? input.product : {};
  const version = text(p.version, 'The version', {max: 23});
  if (!VERSION.test(version)) throw new Error('The version must look like 1.2.3 or 1.2.3.4.');
  const appId = text(p.appId, 'The app id');
  if (!GUID.test(appId)) throw new Error('The app id must be a GUID. Keep it the same across versions so upgrades replace the old install.');
  const exe = relativePath(p.exe, 'The program file');
  if (!/\.exe$/i.test(exe)) throw new Error('The program file must be an .exe inside the payload.');
  const product = {
    name: text(p.name, 'The product name', {max: 80}), version, publisher: text(p.publisher, 'The publisher', {max: 80, required: false}),
    appId: '{' + appId.replace(/[{}]/g, '').toUpperCase() + '}', exe, icon: p.icon ? relativePath(p.icon, 'The icon') : ''
  };
  if (product.icon && !/\.ico$/i.test(product.icon)) throw new Error('The icon must be an .ico file.');
  const pay = plain(input.payload) ? input.payload : {};
  const exclude = Array.isArray(pay.exclude) ? pay.exclude.map(String) : [];
  if (exclude.length > 64) throw new Error('Keep the exclude list to 64 patterns or fewer.');
  exclude.forEach(globToRegExp);
  const inst = plain(input.install) ? input.install : {};
  const scope = inst.scope ?? 'user';
  if (!SCOPES.includes(scope)) throw new Error('Install for must be this user or everyone on this PC.');
  const targets = {};
  for (const t of TARGETS) targets[t] = OPT_IN_TARGETS.includes(t) ? input.targets?.[t] === true : input.targets?.[t] !== false;
  for (const key of Object.keys(input.targets ?? {})) if (!TARGETS.includes(key)) throw new Error('Unknown installer target: ' + key + '.');
  if (!Object.values(targets).some(Boolean)) throw new Error('Switch on at least one installer target.');
  if (input.signing?.enabled) throw new Error('Signing is not offered. Installers from this app are always unsigned.');
  for (const key of Object.keys(input)) if (!['version', 'product', 'payload', 'install', 'pages', 'targets', 'output', 'signing'].includes(key)) throw new Error('The installer project has an unknown field: ' + key + '.');
  return {
    version: PROJECT_VERSION, product,
    payload: {folder: relativePath(pay.folder ?? 'dist/win-unpacked', 'The payload folder'), exclude},
    install: {scope, startMenu: inst.startMenu !== false, desktop: inst.desktop === true, launchAfter: inst.launchAfter !== false},
    pages: normalizePages(input.pages, product),
    targets, output: relativePath(input.output ?? 'out/installers', 'The output folder'), signing: {enabled: false}
  };
}

/** The setup pages every page-based installer follows. Installing is always shown, so it is not a setting. */
export function defaultPages(product) {
  return {
    welcome: {show: true, title: 'Welcome to ' + product.name + ' setup', text: 'This installs ' + product.name + ' ' + product.version + '. Close other copies of it first.'},
    license: {show: false, file: ''}, readme: {show: false, file: ''}, directory: {show: true}, shortcuts: {show: true},
    finish: {show: true, title: 'Setup is complete', text: product.name + ' is installed.'}
  };
}

export function normalizePages(input, product) {
  const base = defaultPages(product);
  if (input === undefined) return base;
  if (!plain(input)) throw new Error('The setup pages are not in the right shape.');
  for (const key of Object.keys(input)) if (!PAGES.includes(key)) throw new Error('Unknown setup page: ' + key + '.');
  const out = {};
  for (const key of PAGES) {
    const page = plain(input[key]) ? input[key] : {};
    const show = page.show === undefined ? base[key].show : page.show === true;
    out[key] = {show};
    if ('title' in base[key]) { out[key].title = text(page.title ?? base[key].title, 'The ' + key + ' page title', {max: 100}); out[key].text = text(page.text ?? base[key].text, 'The ' + key + ' page text', {max: 1000, pattern: /^[^\0<>"|]*$/}); }
    if ('file' in base[key]) {
      out[key].file = page.file ? relativePath(page.file, 'The ' + key + ' file') : '';
      if (out[key].file && !/\.(txt|rtf)$/i.test(out[key].file)) throw new Error('The ' + key + ' file must be a .txt or .rtf file.');
      if (show && !out[key].file) throw new Error((key === 'license' ? 'The licence page' : 'The read me page') + ' needs a file. Choose one or hide the page.');
    }
  }
  return out;
}

/** Output file names for each target, so the page can show them before anything is built. */
export function outputNames(project) {
  const base = project.product.name.replace(/[^A-Za-z0-9]+/g, '') || 'App';
  const v = project.product.version;
  return {
    inno: base + '-' + v + '-setup.exe', nsis: base + '-' + v + '-nsis.exe', msi: base + '-' + v + '-x64.msi',
    squirrel: 'squirrel', sfx: base + '-' + v + '-portable.exe', zip: base + '-' + v + '-win-x64.zip', vhdx: base + '-' + v + '.vhdx'
  };
}

/** Squirrel and NuGet need a package id without spaces. */
export function packageId(project) { return project.product.name.replace(/[^A-Za-z0-9.]+/g, '') || 'App'; }
