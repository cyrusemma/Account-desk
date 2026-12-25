const { app, BaseWindow, WebContentsView, Menu } = require('electron');

const HOME = process.env.DESK_HOME || 'https://claude.ai/';
const accounts = [{ id: 'acc1', name: 'First account' }, { id: 'acc2', name: 'Second account' }];
const views = new Map(); // account id -> its view
let win, active;

function go(id) {
  active = id;
  if (!views.has(id)) {
    // The key idea of the app: each partition has its own cookies, so its own login.
    // "persist:" keeps them on disk, so you stay signed in after closing the app.
    const view = new WebContentsView({ webPreferences: { partition: 'persist:' + id } });
    views.set(id, view);
    win.contentView.addChildView(view);
    view.webContents.loadURL(HOME);
  }
  layout();
}

function layout() {
  const [width, height] = win.getContentSize();
  for (const [id, view] of views) {
    view.setBounds({ x: 0, y: 0, width, height });
    view.setVisible(id === active);
  }
}

app.whenReady().then(() => {
  win = new BaseWindow({ width: 1280, height: 820, title: 'Account Desk' });
  win.on('resize', layout);
  // Ctrl+1 and Ctrl+2 switch accounts.
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Accounts', submenu: accounts.map((a, i) => ({ label: a.name, accelerator: `CmdOrCtrl+${i + 1}`, click: () => go(a.id) })) },
    { role: 'editMenu' }]));
  go('acc1');
});

app.on('window-all-closed', () => app.quit());
