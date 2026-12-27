const { contextBridge, ipcRenderer } = require('electron');
const api = {};
for (const n of ['ready', 'go', 'home', 'reload', 'dashboard', 'open', 'toggle', 'tuck', 'fan', 'look', 'dim', 'ask', 'width', 'order', 'settings', 'talkPage', 'talkStart', 'talkPlace', 'talkStop', 'talkClear', 'clips', 'keep', 'dismiss', 'pasteClips', 'copyClip', 'dropClip', 'addClip', 'fx', 'face', 'side', 'check', 'sleep', 'link', 'save', 'add', 'remove', 'update']) api[n] = (...a) => ipcRenderer.invoke(n, ...a);
api.onSwoosh = f => ipcRenderer.on('swoosh', (_e, s) => f(s));
api.onState = f => ipcRenderer.on('state', (_e, s) => f(s));
contextBridge.exposeInMainWorld('desk', api);
