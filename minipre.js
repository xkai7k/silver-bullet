// The bridge of the small songs window (mini.html): what's playing comes in, the buttons go out. Nothing else
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('mini', { on: (cb) => ipcRenderer.on('mini:state', (_e, s) => cb(s)), look: (cb) => ipcRenderer.on('mini:look', (_e, s) => cb(s)), send: (c, v) => ipcRenderer.send('mini:cmd', c, v) });
