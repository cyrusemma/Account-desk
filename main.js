// Electron runs this file first. It is the "main process": it owns the window.
const { app, BaseWindow } = require('electron');

app.whenReady().then(() => {
  new BaseWindow({ width: 1280, height: 820, title: 'Account Desk' });
});

app.on('window-all-closed', () => app.quit());
