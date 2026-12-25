const { contextBridge, ipcRenderer } = require('electron');
const api = {};
for (const n of ['ready', 'go', 'home', 'reload', 'toggle', 'sleep', 'link', 'save', 'add', 'remove', 'update']) api[n] = (...a) => ipcRenderer.invoke(n, ...a);
api.onState = f => ipcRenderer.on('state', (_e, s) => f(s));
contextBridge.exposeInMainWorld('desk', api);
