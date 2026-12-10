// Converters: bring an existing electron-builder setup into an installer project, and hand a project to other tools.
import {defaultProject, normalizeProject, PROJECT_VERSION} from './project.js';

/** Reads package.json (and its electron-builder `build` block, if any) into a new project. */
export function fromPackageJson(pkg, {randomUUID}) {
  if (!pkg || typeof pkg !== 'object') throw new Error('package.json could not be read.');
  const build = pkg.build && typeof pkg.build === 'object' ? pkg.build : {};
  const name = String(build.productName || pkg.productName || pkg.name || '').trim();
  if (!name) throw new Error('package.json has no name to use for the installer.');
  const version = String(pkg.version || '').replace(/[-+].*$/, '');
  const project = defaultProject({
    name, version, publisher: typeof pkg.author === 'string' ? pkg.author.replace(/\s*<[^>]*>.*$/, '') : String(pkg.author?.name || ''),
    exe: name + '.exe', payload: (build.directories?.output || 'dist') + '/win-unpacked', icon: /\.ico$/i.test(build.win?.icon || '') ? build.win.icon : '', randomUUID
  });
  if (/^[0-9a-f-]{36}$/i.test(build.nsis?.guid || '')) project.product.appId = '{' + build.nsis.guid.toUpperCase() + '}';
  if (build.nsis?.perMachine) project.install.scope = 'machine';
  if (build.nsis?.createDesktopShortcut === true) project.install.desktop = true;
  return normalizeProject(project);
}

/** Exports a project as JSON text; imports check the text the same way a saved project is checked. */
export const exportProject = project => JSON.stringify(normalizeProject(project), null, 2) + '\n';
export function importProject(text) {
  let data;
  try { data = JSON.parse(String(text)); } catch { throw new Error('That file is not an installer project (not JSON).'); }
  if (data?.version !== PROJECT_VERSION) throw new Error('That file is not an installer project this app can read.');
  return normalizeProject(data);
}

// ---- Existing installer scripts --------------------------------------------------------------------------------
// Read as text only. Nothing in a script runs, and preprocessor or code sections are reported, not interpreted.

const unquote = v => String(v ?? '').trim().replace(/^"(.*)"$/s, '$1');
const relFrom = value => {
  const v = String(value ?? '').replace(/\\/g, '/').replace(/\/\*\*?(\.\*)?$/, '').replace(/\/\*\.\*$/, '').replace(/^\.\//, '');
  return v && !/^[A-Za-z]:|^\/|\.\.|\{|\$/.test(v) ? v : '';
};

/** Fills a project from what a script said, then lists each value carried over. */
function finish(found, lost, {randomUUID}) {
  const name = found.name || 'App';
  const project = defaultProject({name: name.replace(/[<>"|\r\n]/g, ''), version: /^\d+(\.\d+){2,3}$/.test(found.version || '') ? found.version : (/^\d+\.\d+$/.test(found.version || '') ? found.version + '.0' : '1.0.0'),
    publisher: (found.publisher || '').replace(/[<>"|\r\n]/g, ''), exe: found.exe || name.replace(/[^A-Za-z0-9 ._-]/g, '') + '.exe', payload: found.payload || 'dist/win-unpacked', randomUUID});
  if (/^\{?[0-9A-Fa-f-]{36}\}?$/.test(found.appId || '')) project.product.appId = '{' + found.appId.replace(/[{}]/g, '').toUpperCase() + '}';
  if (found.scope) project.install.scope = found.scope;
  if (found.desktop !== undefined) project.install.desktop = found.desktop;
  if (found.license) project.pages.license = {show: true, file: found.license};
  if (found.readme) project.pages.readme = {show: true, file: found.readme};
  for (const page of ['welcome', 'directory', 'finish']) if (found['no' + page]) project.pages[page].show = false;
  if (!found.version) lost.push('No version was found, so 1.0.0 is used. Set the real one before building.');
  else if (project.product.version !== found.version) lost.push('The version ' + found.version + ' is not a plain number version, so ' + project.product.version + ' is used.');
  if (!found.exe) lost.push('The program file was not found in the script, so ' + project.product.exe + ' is assumed.');
  if (!found.payload) lost.push('The files to install could not be read from the script, so dist/win-unpacked is assumed.');
  const normalized = normalizeProject(project);
  const kept = [['Product name', found.name], ['Version', found.version], ['Publisher', found.publisher], ['App id', found.appId && normalized.product.appId], ['Program file', found.exe], ['Payload folder', found.payload], ['Install for', found.scope && (found.scope === 'user' ? 'This user' : 'Everyone on this PC')], ['Licence page', found.license], ['Read me page', found.readme], ['Desktop shortcut', found.desktop === undefined ? '' : found.desktop ? 'Yes' : 'No']].filter(([, v]) => v).map(([label, value]) => ({label, value: String(value)}));
  return {project: normalized, kept, lost};
}

export function fromInnoScript(text, {randomUUID}) {
  const lines = String(text).split(/\r?\n/);
  const setup = {}, files = [], icons = [], lost = [];
  let section = '';
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith(';')) continue;
    if (line.startsWith('#')) { if (!lost.some(l => l.startsWith('Preprocessor'))) lost.push('Preprocessor lines (#define, #include) were not evaluated. Values built from them need checking.'); continue; }
    const head = /^\[(\w+)\]$/.exec(line);
    if (head) { section = head[1].toLowerCase(); if (section === 'code') lost.push('The [Code] section (Pascal Script) was not run and is not copied.'); else if (['registry', 'ini', 'run', 'uninstallrun', 'dirs'].includes(section) && !lost.some(l => l.includes('[' + head[1] + ']'))) lost.push('The [' + head[1] + '] section is not carried over. Add those steps by hand if you still need them.'); continue; }
    if (section === 'setup') { const m = /^(\w+)\s*=\s*(.*)$/.exec(line); if (m) setup[m[1].toLowerCase()] = unquote(m[2]); }
    if (section === 'files') files.push(line);
    if (section === 'icons') icons.push(line);
  }
  if (setup.signtool || setup.signeduninstaller) lost.push('SignTool settings were dropped: signing is never offered.');
  const field = (entry, key) => (new RegExp(key + ':\\s*("([^"]*)"|[^;]+)', 'i').exec(entry) || [])[2] ?? (new RegExp(key + ':\\s*([^;]+)', 'i').exec(entry) || [])[1]?.trim();
  const sources = files.map(f => field(f, 'Source')).filter(Boolean);
  const recursive = sources.find(s => /\\\*$|\/\*$|\*\.\*$/.test(s)) || sources[0];
  const payload = recursive ? relFrom(recursive.replace(/[\\/][^\\/]*$/, m => /\*/.test(m) ? '' : m).replace(/[\\/][^\\/]*\.exe$/i, '')) : '';
  const exeIcon = icons.map(i => field(i, 'Filename')).find(f => /\{app\}\\.+\.exe$/i.test(f || ''));
  const found = {
    name: setup.appname, version: setup.appversion, publisher: setup.apppublisher, appId: (setup.appid || '').replace(/^\{\{/, '{'),
    exe: exeIcon ? exeIcon.replace(/^\{app\}\\/i, '').replace(/\\/g, '/') : '', payload,
    scope: setup.privilegesrequired ? (/^(lowest|none)$/i.test(setup.privilegesrequired) ? 'user' : 'machine') : '',
    desktop: icons.some(i => /\{(auto|user|common)desktop\}/i.test(i)) ? true : undefined,
    license: setup.licensefile ? relFrom(setup.licensefile) : '', readme: setup.infobeforefile ? relFrom(setup.infobeforefile) : '',
    nowelcome: /^yes$/i.test(setup.disablewelcomepage || ''), nodirectory: /^yes$/i.test(setup.disabledirpage || ''), nofinish: /^yes$/i.test(setup.disablefinishedpage || '')
  };
  if (setup.licensefile && !found.license) lost.push('The licence file path points outside the app folder, so the licence page was left off.');
  return finish(found, lost, {randomUUID});
}

export function fromNsisScript(text, {randomUUID}) {
  const lines = String(text).split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith(';') && !l.startsWith('#'));
  const defines = {}, lost = [];
  for (const l of lines) { const m = /^!define\s+(\w+)\s+(.+)$/i.exec(l); if (m) defines[m[1].toUpperCase()] = unquote(m[2]); }
  const expand = v => String(v ?? '').replace(/\$\{(\w+)\}/g, (_, k) => defines[k.toUpperCase()] ?? '${' + k + '}');
  const cmd = name => { const l = lines.find(x => new RegExp('^' + name + '\\s', 'i').test(x)); return l ? expand(unquote(l.slice(name.length))) : ''; };
  if (lines.some(l => /^Function\s/i.test(l))) lost.push('Functions (Function … FunctionEnd) were not run and are not copied.');
  if (lines.some(l => /^!(finalize|uninstfinalize)/i.test(l))) lost.push('!finalize signing steps were dropped: signing is never offered.');
  if (lines.some(l => /^WriteRegStr|^WriteRegDWORD/i.test(l) && !/Uninstall/i.test(l))) lost.push('Registry writes other than the uninstall entry are not carried over.');
  const fileLine = lines.find(l => /^File\s+\/r\s/i.test(l)) || lines.find(l => /^File\s/i.test(l));
  const fileArg = fileLine ? expand(unquote(fileLine.replace(/^File\s+(\/\S+\s+)*/i, ''))) : '';
  const shortcut = lines.find(l => /^CreateShortcut/i.test(l) && /\.exe/i.test(l));
  const exe = shortcut ? (/\$INSTDIR\\([^"]+\.exe)/i.exec(expand(shortcut)) || [])[1] : '';
  const license = lines.find(l => /MUI_PAGE_LICENSE/i.test(l));
  const version = defines.PRODUCT_VERSION || defines.VERSION || defines.APP_VERSION || (cmd('VIProductVersion').match(/^\d+(\.\d+){1,3}/) || [''])[0].split('.').slice(0, 3).join('.');
  const found = {
    name: defines.PRODUCT_NAME || defines.APP_NAME || cmd('Name'), version, publisher: defines.PRODUCT_PUBLISHER || defines.COMPANY || '',
    appId: '', exe: exe ? exe.replace(/\\/g, '/') : '', payload: relFrom(fileArg.replace(/[\\/]\*(\.\*)?$/, '').replace(/[\\/][^\\/]*\.\w+$/, '')),
    scope: /admin/i.test(cmd('RequestExecutionLevel')) ? 'machine' : cmd('RequestExecutionLevel') ? 'user' : '',
    desktop: lines.some(l => /^CreateShortcut\s+"?\$DESKTOP/i.test(l)) ? true : undefined,
    license: license ? relFrom(expand(unquote(license.replace(/^!insertmacro\s+MUI_PAGE_LICENSE\s+/i, '')))) : '',
    nowelcome: !lines.some(l => /MUI_PAGE_WELCOME/i.test(l)), nodirectory: !lines.some(l => /MUI_PAGE_DIRECTORY/i.test(l)), nofinish: !lines.some(l => /MUI_PAGE_FINISH/i.test(l))
  };
  return finish(found, lost, {randomUUID});
}

export function fromWixSource(text, {randomUUID}) {
  const src = String(text), lost = [];
  const attr = (tag, name) => { const t = new RegExp('<' + tag + '\\b[^>]*>', 'i').exec(src); return t ? (new RegExp('\\b' + name + '="([^"]*)"', 'i').exec(t[0]) || [])[1] ?? '' : ''; };
  const tag = /<Package\b/i.test(src) ? 'Package' : 'Product';
  if (/<CustomAction\b/i.test(src)) lost.push('Custom actions were not carried over.');
  if (/<RegistryValue\b/i.test(src)) lost.push('Registry values are not carried over, apart from the shortcut keys the builder writes itself.');
  if (/\$\(var\.|\$\(env\./i.test(src)) lost.push('Preprocessor variables like $(var.X) were not evaluated.');
  const sources = [...src.matchAll(/\bSource="([^"]+)"/gi)].map(m => m[1].replace(/\\/g, '/'));
  const exeSource = sources.find(s => /\.exe$/i.test(s));
  const dir = exeSource ? exeSource.replace(/\/[^/]*$/, '') : '';
  const ui = /WixUI_(\w+)/.exec(src)?.[1] || '';
  const license = (/Id="WixUILicenseRtf"\s+Value="([^"]+)"/i.exec(src) || [])[1];
  const scope = attr(tag, 'Scope') || (/InstallScope="(\w+)"/i.exec(src) || [])[1] || '';
  const found = {
    name: attr(tag, 'Name'), version: attr(tag, 'Version').split('.').slice(0, 3).join('.'), publisher: attr(tag, 'Manufacturer'), appId: attr(tag, 'UpgradeCode'),
    exe: exeSource ? exeSource.slice(dir.length + 1) : '', payload: relFrom(dir), scope: /perMachine/i.test(scope) ? 'machine' : /perUser/i.test(scope) ? 'user' : '',
    desktop: /Id="DesktopFolder"/i.test(src) ? true : undefined, license: license ? relFrom(license) : '',
    nowelcome: !ui, nodirectory: ui !== 'InstallDir' && ui !== 'Advanced' && ui !== 'Mondo', nofinish: !ui
  };
  return finish(found, lost, {randomUUID});
}

export const SCRIPT_KINDS = Object.freeze({iss: 'Inno Setup script', nsi: 'NSIS script', wxs: 'WiX source'});
export function fromInstallerScript(kind, text, options) {
  if (String(text).length > 1024 * 1024) throw new Error('That script is larger than 1 MB.');
  if (kind === 'iss') return fromInnoScript(text, options);
  if (kind === 'nsi') return fromNsisScript(text, options);
  if (kind === 'wxs') return fromWixSource(text, options);
  throw new Error('Choose a .iss, .nsi or .wxs file.');
}
