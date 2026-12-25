// Account Desk: one window, one isolated browser session per Claude account.
const { app, BaseWindow, WebContentsView, Menu, ipcMain, session, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { isClaude, isWeb, cleanAccount, label, COLORS } = require('./lib');

// HOME can only be overridden when running from source, for tests.
const HOME = (!app.isPackaged && process.env.DESK_HOME) || 'https://claude.ai/';
const WIDE = 264, NARROW = 76, STRIP = 6;
const UI = pathToFileURL(path.join(__dirname, 'ui.html')).href;
const FILE = () => path.join(app.getPath('userData'), 'accounts.json');

let win, ui, state;
const views = new Map(); // account id -> WebContentsView

const first = () => ({ v: 2, accounts: [cleanAccount({ id: 'acc1' })], active: 'acc1', narrow: false });
const nameOf = id => { const i = state.accounts.findIndex(a => a.id === id); return i < 0 ? '' : label(state.accounts[i], i); };
function load() {
  try {
    const s = JSON.parse(fs.readFileSync(FILE(), 'utf8'));
    let accounts = s.accounts.map(cleanAccount).filter(Boolean);
    // Version 1 began with four made-up names: keep only the ones that were opened, and let sign-in name them.
    if (!s.v) accounts = accounts.filter(a => fs.existsSync(path.join(app.getPath('userData'), 'Partitions', a.id))).map(a => ({ ...a, name: '' }));
    if (!accounts.length && !s.v) return first();
    return { v: 2, accounts, active: accounts.some(a => a.id === s.active) ? s.active : accounts[0]?.id || '', narrow: !!s.narrow, bounds: s.bounds };
  } catch (e) {
    if (e.code !== 'ENOENT') try { fs.copyFileSync(FILE(), FILE() + '.damaged'); } catch {}
    return first();
  }
}
function save() {
  const tmp = FILE() + '.tmp';
  try { fs.writeFileSync(tmp, JSON.stringify(state, null, 2)); fs.renameSync(tmp, FILE()); }
  catch (e) { dialog.showErrorBox('Could not save', 'Your account list was not saved.\n\n' + e.message); }
}
const acc = id => state.accounts.find(a => a.id === id);
const sessionFor = id => session.fromPartition('persist:' + id);

const prefs = id => ({ session: sessionFor(id), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true });

function push() {
  if (!ui || ui.webContents.isDestroyed()) return;
  ui.webContents.send('state', { ...state, bounds: undefined, accounts: state.accounts.map((a, i) => ({ ...a, label: label(a, i) })), colors: COLORS, open: state.accounts.filter(a => views.has(a.id)).map(a => ({ id: a.id, loading: views.get(a.id).webContents.isLoading(), error: views.get(a.id).failed || '' })) });
}
function layout() {
  if (!win || win.isDestroyed()) return;
  const [w, h] = win.getContentSize(), side = state.narrow ? NARROW : WIDE;
  ui.setBounds({ x: 0, y: 0, width: w, height: h });
  for (const [id, v] of views) {
    v.setBounds({ x: side, y: STRIP, width: Math.max(0, w - side), height: Math.max(0, h - STRIP) });
    v.setVisible(id === state.active && !v.failed);
  }
}
function go(id, url) {
  if (!acc(id)) return;
  state.active = id;
  let v = views.get(id);
  if (!v) {
    v = new WebContentsView({ webPreferences: prefs(id) });
    views.set(id, v);
    win.contentView.addChildView(v);
    const wc = v.webContents;
    wc.on('did-start-loading', push);
    wc.on('did-stop-loading', push);
    wc.on('did-fail-load', (_e, code, desc, _u, main) => { if (main && code !== -3) { v.failed = desc || 'Page did not load'; layout(); push(); } });
    wc.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit') { v.failed = 'This page stopped working'; layout(); push(); } });
    url ||= HOME;
  }
  if (url) { v.failed = ''; v.webContents.loadURL(url).catch(() => {}); }
  save(); layout(); push();
  if (!v.failed) v.webContents.focus();
}
function sleep(id) {
  const v = views.get(id);
  if (!v) return;
  views.delete(id);
  win.contentView.removeChildView(v);
  v.webContents.close();
}
function reload() { const v = views.get(state.active); if (!v) return go(state.active); const u = v.webContents.getURL(); v.failed ? go(state.active, isWeb(u) ? u : HOME) : v.webContents.reload(); }
function toggle() { state.narrow = !state.narrow; save(); layout(); push(); }

function handle(name, fn) {
  // Only the app's own sidebar may call these, never a web page.
  ipcMain.handle(name, (e, ...a) => { if (e.sender !== ui.webContents || e.senderFrame?.url !== UI) throw new Error('Not allowed'); return fn(...a); });
}
handle('ready', () => push());
handle('go', id => go(String(id)));
handle('home', id => go(String(id), HOME));
handle('reload', reload);
handle('toggle', toggle);
handle('sleep', id => { sleep(String(id)); push(); });
handle('link', u => {
  u = String(u).trim();
  if (!isClaude(u, HOME)) return 'That is not a claude.ai link.';
  go(state.active, u); return '';
});
handle('save', a => {
  const old = acc(String(a?.id));
  if (!old) return 'That account is no longer here.';
  Object.assign(old, cleanAccount({ ...old, name: a.name, note: a.note, color: a.color }));
  save(); push(); return '';
});
handle('add', () => {
  const used = state.accounts.map(a => a.color), c = cleanAccount({ id: 'acc' + Date.now().toString(36), color: COLORS.find(x => !used.includes(x)) || COLORS[state.accounts.length % COLORS.length] });
  state.accounts.push(c); go(c.id);
});
handle('remove', async id => {
  const a = acc(String(id));
  if (!a) return false;
  const r = await dialog.showMessageBox(win, { type: 'warning', buttons: ['Cancel', 'Remove account'], defaultId: 0, cancelId: 0, message: `Remove ${nameOf(a.id)} from this app?`, detail: 'This signs it out here and deletes its note. Your chats stay safe in your Claude account.' });
  if (r.response !== 1) return false;
  sleep(a.id);
  await sessionFor(a.id).clearStorageData();
  state.accounts = state.accounts.filter(x => x.id !== a.id);
  if (state.active === a.id) state.active = state.accounts[0]?.id || '';
  save(); layout(); push();
  if (state.active) go(state.active);
  return true;
});

function menu() {
  const mac = process.platform === 'darwin';
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ role: 'appMenu' }] : []),
    { label: 'Accounts', submenu: [
      ...Array.from({ length: 9 }, (_, i) => ({ label: `Account ${i + 1}`, accelerator: `CmdOrCtrl+${i + 1}`, click: () => state.accounts[i] && go(state.accounts[i].id) })),
      { type: 'separator' },
      { label: 'Narrow sidebar', accelerator: 'CmdOrCtrl+Shift+S', click: toggle },
      ...(mac ? [] : [{ type: 'separator' }, { role: 'quit' }])] },
    { role: 'editMenu' },
    { label: 'Page', submenu: [
      { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: reload },
      { label: 'Back', accelerator: 'Alt+Left', click: () => views.get(state.active)?.webContents.navigationHistory.goBack() },
      { label: 'Zoom in', accelerator: 'CmdOrCtrl+=', click: () => zoom(.5) },
      { label: 'Zoom out', accelerator: 'CmdOrCtrl+-', click: () => zoom(-.5) }] },
    { role: 'windowMenu' }]));
}
function zoom(d) { const w = views.get(state.active)?.webContents; if (w) w.setZoomLevel(Math.max(-3, Math.min(4, w.getZoomLevel() + d))); }

function create() {
  const b = state.bounds;
  win = new BaseWindow({ width: b?.width || 1280, height: b?.height || 820, minWidth: 720, minHeight: 480, title: 'Account Desk', backgroundColor: '#141210', autoHideMenuBar: true });
  ui = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  win.contentView.addChildView(ui);
  ui.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ui.webContents.on('will-navigate', e => e.preventDefault());
  ui.webContents.loadURL(UI);
  win.on('resize', layout);
  win.on('close', () => { if (!win.isMaximized() && !win.isMinimized()) state.bounds = win.getBounds(); save(); });
  win.on('closed', () => { for (const v of views.values()) v.webContents.close(); views.clear(); ui.webContents.close(); win = null; });
  layout();
  if (state.active) go(state.active);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => { state = load(); menu(); create(); app.on('activate', () => { if (!win) create(); }); });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
