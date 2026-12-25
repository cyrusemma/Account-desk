// The bridge: the sidebar page can only do what is listed here.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desk', {
  ready: () => ipcRenderer.invoke('ready'),
  go: id => ipcRenderer.invoke('go', id),
  onState: f => ipcRenderer.on('state', (_event, state) => f(state)),
});
