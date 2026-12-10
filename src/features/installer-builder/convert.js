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
