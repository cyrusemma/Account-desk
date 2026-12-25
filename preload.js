const { contextBridge, ipcRenderer } = require('electron');
const api = {};
for (const n of ['ready', 'go', 'home', 'reload', 'dashboard', 'open', 'toggle', 'tuck', 'fan', 'look', 'width', 'order', 'settings', 'side', 'check', 'sleep', 'link', 'save', 'add', 'remove', 'update']) api[n] = (...a) => ipcRenderer.invoke(n, ...a);
api.onState = f => ipcRenderer.on('state', (_e, s) => f(s));
contextBridge.exposeInMainWorld('desk', api);
