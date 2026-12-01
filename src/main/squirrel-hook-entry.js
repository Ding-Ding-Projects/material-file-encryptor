import {app} from 'electron';
import {registerExplorerCommand} from './explorer-command.js';
import {registerShareProtocol} from './share/share-protocol.js';
import {handleNativeHostSquirrelEvent} from './browser-host-squirrel.js';
import {runSquirrelLifecycle} from './squirrel-lifecycle.js';
import fs from 'node:fs';
import {createRegistryAdapter, broadcastEnvironmentChange} from './path-command/registry-adapter.js';
import {installPathCommand, removePathCommand} from './path-command/install-path-command.js';

const pathCommandContext = () => ({adapter: createRegistryAdapter(), broadcast: () => broadcastEnvironmentChange(), localAppData: process.env.LOCALAPPDATA, env: process.env});

// This module is the first import of the main module, so the lifecycle work below runs before the main module's own
// top-level code. It is a separate file so the main module body keeps no Squirrel logic at all.
const outcome = process.platform === 'win32'
  ? runSquirrelLifecycle({
    argv: process.argv,
    packaged: app.isPackaged,
    execPath: process.execPath,
    resourcesPath: process.resourcesPath,
    userData: app.getPath('userData'),
    exit: code => app.exit(code),
    registerExplorer: executable => registerExplorerCommand(executable),
    removeExplorer: executable => registerExplorerCommand(executable, {remove: true}),
    registerProtocol: executable => registerShareProtocol(executable),
    removeProtocol: executable => registerShareProtocol(executable, {remove: true}),
    addPathCommand: executable => installPathCommand({...pathCommandContext(), execPath: executable, exists: file => fs.existsSync(file)}),
    removePathCommand: () => removePathCommand(pathCommandContext()),
    disableLogin: () => app.setLoginItemSettings({openAtLogin: false, path: process.execPath, args: ['--startup']}),
    nativeHostEvent: details => handleNativeHostSquirrelEvent(details),
  })
  : {handled: false};

export const squirrelHandled = outcome.handled === true;
