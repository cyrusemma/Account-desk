const { contextBridge, ipcRenderer } = require('electron');
const api = {};
for (const n of ['ready', 'go', 'home', 'reload', 'dashboard', 'open', 'toggle', 'tuck', 'fan', 'look', 'job', 'agent', 'source', 'dim', 'ask', 'width', 'order', 'settings', 'talkPage', 'talkStart', 'talkPlace', 'talkStop', 'talkClear', 'clips', 'keep', 'dismiss', 'pasteClips', 'copyClip', 'dropClip', 'addClip', 'fx', 'face', 'find', 'unfind', 'backup', 'restore', 'voice', 'hear', 'answer', 'side', 'check', 'sleep', 'link', 'save', 'add', 'remove', 'update']) api[n] = (...a) => ipcRenderer.invoke(n, ...a);
api.onSwoosh = f => ipcRenderer.on('swoosh', (_e, s) => f(s));
api.onMic = f => ipcRenderer.on('mic', () => f());
api.onFind = f => ipcRenderer.on('find', () => f());
api.onFound = f => ipcRenderer.on('found', (_e, r) => f(r));
api.onState = f => ipcRenderer.on('state', (_e, s) => f(s));
contextBridge.exposeInMainWorld('desk', api);
