const {contextBridge, ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('trayCard', Object.freeze({
  view: () => ipcRenderer.invoke('tray-card:view'),
  act: (nonce, id) => ipcRenderer.send('tray-card:action', String(nonce), String(id)),
  set: (nonce, id, value) => ipcRenderer.send('tray-card:set', String(nonce), String(id), Number(value)),
  resize: height => ipcRenderer.send('tray-card:resize', Number(height)),
  close: () => ipcRenderer.send('tray-card:close'),
  onRefresh: callback => { if (typeof callback !== 'function') throw new TypeError('A callback is required.'); const listener = () => callback(); ipcRenderer.on('tray-card:refresh', listener); return () => ipcRenderer.removeListener('tray-card:refresh', listener); },
}));
