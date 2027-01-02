// Account Desk: one window, one isolated browser session per Claude account.
const { app, BaseWindow, WebContentsView, Menu, ipcMain, session, shell, dialog, systemPreferences, screen, clipboard, safeStorage, nativeImage, Notification, net, utilityProcess } = require('electron');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const crypto = require('crypto');
const Talk = require('./talk'), { voice } = require('./voice');
const { cleanJobs, packSetup, unpackSetup, WALL, nextLive, cleanClips, tidyTitle, PANEL, hostOf, cleanSite, cleanLast, fanSpots, SERVICES, belongs, cleanIcon, isWeb, cleanAccount: clean, cleanBrief, mergeBrief, cleanLook, THEMES, findWho, label, reorder, grouped, cleanWidth, COLORS, PATTERNS, NARROW, SNAP } = require('./lib');
const { AGENTS, NEVER, cleanAgents } = require('./agents'), { worker, findClaude, badFolder } = require('./worker'), { spawn, execFile } = require('child_process');

// These can only be overridden when running from source, for tests.
const fake = v => !app.isPackaged && process.env[v];
const HOMES = { claude: fake('DESK_HOME') || SERVICES.claude.home, chatgpt: fake('DESK_HOME_CHATGPT') || SERVICES.chatgpt.home, gemini: fake('DESK_HOME_GEMINI') || SERVICES.gemini.home, other: fake('DESK_HOME_OTHER') || '' };
const cleanAccount = a => clean(a, HOMES);
const homeOf = a => HOMES[a.service] || a.site;
const home = id => homeOf(acc(id) || { service: 'claude' });
const iconKey = a => a.service === 'other' ? hostOf(a.site) : a.service;
const mine = (id, url) => belongs(url, acc(id)?.service, home(id)); // is this address the account's own service?
const TOP = 40; // our own title bar
const UI = pathToFileURL(path.join(__dirname, 'ui.html')).href;
const FAN = pathToFileURL(path.join(__dirname, 'fan.html')).href;
const FX = pathToFileURL(path.join(__dirname, 'fx.html')).href;
const NOTE = pathToFileURL(path.join(__dirname, 'note.html')).href;
const FILE = () => path.join(app.getPath('userData'), 'accounts.json');

let win, ui, fan, fanOpen = false, fx, pop, state, update = '', page = '', away = false; // page: '' shows the account, 'dash' the dashboard, 'set' the settings, 'talk' the Talk page
const views = new Map(); // account id -> WebContentsView

const first = () => ({ v: 2, accounts: [cleanAccount({ id: 'acc1' })], active: 'acc1', narrow: false, tuck: false, width: cleanWidth(), look: cleanLook(), jobs: {}, agents: {}, talkOk: false, hush: [], icons: {} });
const nameOf = id => { const i = state.accounts.findIndex(a => a.id === id); return i < 0 ? '' : label(state.accounts[i], i); };
function load() {
  try {
    const s = JSON.parse(fs.readFileSync(FILE(), 'utf8'));
    let accounts = s.accounts.map(a => cleanAccount(a)).filter(Boolean);
    // Version 1 began with four made-up names: keep only the ones that were opened, and let sign-in name them.
    if (!s.v) accounts = accounts.filter(a => fs.existsSync(path.join(app.getPath('userData'), 'Partitions', a.id))).map(a => ({ ...a, name: '' }));
    if (!accounts.length && !s.v) return first();
    accounts = grouped(accounts);
    return { v: 2, accounts, active: accounts.some(a => a.id === s.active) ? s.active : accounts[0]?.id || '', narrow: !!s.narrow, tuck: !!s.tuck && accounts.length > 0, width: cleanWidth(s.width), look: cleanLook(s.look), jobs: cleanJobs(s.jobs, accounts), agents: cleanAgents(s.agents), talkOk: s.talkOk === true, hush: (Array.isArray(s.hush) ? s.hush : []).filter(h => /^[0-9a-f]{16}$/.test(h)).slice(-300), icons: Object.fromEntries(Object.entries(s.icons || {}).filter(([k]) => /^[a-z0-9.-]{1,120}$/.test(k)).slice(0, 60).map(([k, v]) => [k, cleanIcon(v)])), bounds: s.bounds };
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

const prepared = new Set();
function prepare(id) {
  const s = sessionFor(id);
  if (prepared.has(id)) return s;
  prepared.add(id);
  const ok = new Set(['notifications', 'clipboard-sanitized-write', 'fullscreen', 'media']);
  const from = u => mine(id, u);
  s.setPermissionRequestHandler((wc, perm, cb, d) => cb(ok.has(perm) && from(d.securityOrigin || d.requestingUrl || wc.getURL())));
  s.setPermissionCheckHandler((wc, perm, origin) => ok.has(perm) && from(origin));
  return s;
}
const prefs = id => ({ session: prepare(id), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true });

function guard(wc, id) {
  // Sign-in and connector pop-ups stay in this account's session; ordinary links go to the normal browser.
  wc.setWindowOpenHandler(({ url, disposition }) => {
    if (mine(id, url) || (disposition === 'new-window' && (isWeb(url) || url === 'about:blank')))
      return { action: 'allow', overrideBrowserWindowOptions: { width: 1000, height: 760, autoHideMenuBar: true, webPreferences: prefs(id) } };
    if (isWeb(url) || /^mailto:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  wc.on('did-create-window', w => {
    guard(w.webContents, id);
    // Pop-ups have no address bar, so the title always says whose they are and which site they show.
    const title = () => { let h = ''; try { h = new URL(w.webContents.getURL()).host; } catch {} w.setTitle(nameOf(id) + (h ? ' | ' + h : '')); };
    w.on('page-title-updated', e => { e.preventDefault(); title(); });
    w.webContents.on('did-navigate', title);
  });
  const nav = (e, url) => { if (!isWeb(url) && !mine(id, url)) e.preventDefault(); };
  wc.on('will-navigate', nav);
  wc.on('will-redirect', nav);
  wc.on('context-menu', (_e, p) => {
    const t = [];
    for (const w of p.dictionarySuggestions || []) t.push({ label: w, click: () => wc.replaceMisspelling(w) });
    if (t.length) t.push({ type: 'separator' });
    if (p.isEditable) t.push({ role: 'cut' });
    if (p.isEditable || p.selectionText) t.push({ label: 'Copy', click: () => { wc.copy(); copied(id); } });
    if (p.isEditable) t.push({ role: 'paste' });
    if (isWeb(p.linkURL)) t.push({ label: 'Copy link', click: () => require('electron').clipboard.writeText(p.linkURL) });
    if (t.length) Menu.buildFromTemplate(t).popup();
  });
}

// Windows has its own "show animations" setting, and it wins.
// Without a graphics chip to help, drawing falls on the processor, so everything that moves stays still.
let soft = false;
app.on('gpu-info-update', () => { soft = app.isPackaged && /disabled|software/.test(app.getGPUFeatureStatus().gpu_compositing); });
const calm = () => { if (soft) return true; try { return systemPreferences.getAnimationSettings().prefersReducedMotion; } catch { return false; } };
const spots = () => { const [w, h] = win.getContentSize(); return fanSpots(state.accounts.map(a => a.service), w, h - TOP); };
function push() {
  if (!ui || ui.webContents.isDestroyed()) return;
  const now = { ...state, skin: state.look.theme === 'air' ? 'glass' : state.look.theme, pane, bounds: undefined, version: app.getVersion(), update, dash: page === 'dash', set: page === 'set', talking: page === 'talk', talk, voice: ears?.now, work: crew && { ...crew.now, where: crew.now.phase ? crew.now.folder : workIn || workHome() }, hush: undefined, px: win && !win.isDestroyed() ? Math.max(1, Math.min(4, screen.getDisplayMatching(win.getBounds()).scaleFactor)) : 1, away, calm: calm(), accounts: state.accounts.map((a, i) => ({ ...a, label: label(a, i), kind: a.service === 'other' ? hostOf(a.site) : SERVICES[a.service].name, icon: state.icons[iconKey(a)] || '' })), services: Object.fromEntries(Object.entries(SERVICES).map(([k, v]) => [k, { name: v.name, code: v.code, icon: state.icons[k] || '' }])), icons: undefined, colors: COLORS, patterns: PATTERNS, open: state.accounts.filter(a => views.has(a.id)).map(a => ({ id: a.id, loading: views.get(a.id).webContents.isLoading(), error: views.get(a.id).failed || '' })), live: Object.fromEntries(live), fanOpen, fan: spots(), clips, clipsOpen, note: note && { ...note, text: note.text.trim().slice(0, 90) } };
  ui.webContents.send('state', now);
  for (const v of [fan, pop]) if (!v.webContents.isDestroyed()) v.webContents.send('state', { ...now, talk: null, work: null });
}
// When you switch accounts, the new page glides in from the right.
let shift = 0, glide = null;
function slide() {
  clearInterval(glide); shift = 0;
  if (!state.look.motion || calm() || state.look.swoosh !== 'glide') return;
  const from = Date.now();
  shift = 80;
  glide = setInterval(() => {
    const t = Math.min(1, (Date.now() - from) / 240);
    shift = Math.round(80 * (1 - t) ** 3);
    if (t === 1) clearInterval(glide);
    layout();
  }, 12);
}
// The particle swoosh: photograph the old page, lay the photo on top, show the new page behind it, then let the photo blow away.
let keep = '', swooshes = 0, swooshTimer = null;
function unswoosh() { swooshes++; clearTimeout(swooshTimer); keep = ''; if (fx && !fx.webContents.isDestroyed()) fx.setVisible(false); }
async function swoosh(from, to) {
  const turn = ++swooshes, old = views.get(from);
  keep = from;
  const shot = await Promise.race([old.webContents.capturePage().catch(() => null), new Promise(r => setTimeout(r, 250))]);
  if (turn !== swooshes || !win || win.isDestroyed()) return;
  if (!shot || shot.isEmpty() || !acc(to)) { unswoosh(); slide(); layout(); return; }
  const b = old.getBounds(), img = shot.getSize().width > 1600 ? shot.resize({ width: 1600 }) : shot;
  fx.setBounds(b); fx.setBorderRadius(THEMES[state.look.theme].radius);
  win.contentView.addChildView(fx); fx.setVisible(true);
  fx.webContents.send('swoosh', { img: 'data:image/jpeg;base64,' + img.toJPEG(75).toString('base64'), color: acc(to).color, how: state.look.swoosh, at: drop(b) });
  swooshTimer = setTimeout(() => { unswoosh(); layout(); }, 2200); // never leave the picture hanging
}
// The ripple starts beside the account you clicked, or halfway down if you used the keyboard.
function drop(b) {
  const p = screen.getCursorScreenPoint(), w = win.getContentBounds(), x = p.x - w.x, y = (p.y - w.y - b.y) / b.height;
  return x >= 0 && x < b.x && y >= 0 && y <= 1 ? y : .5;
}
function fxSays(what) {
  if (what === 'ready') { keep = ''; layout(); if (!page) views.get(state.active)?.webContents.focus(); }
  if (what === 'done') { unswoosh(); layout(); }
}
function layout() {
  if (!win || win.isDestroyed()) return;
  const [w, h] = win.getContentSize(), side = state.tuck ? THEMES[state.look.theme].inset : state.narrow ? NARROW : Math.min(state.width, w - 320 - (clipsOpen ? 120 : 0));
  const { inset, radius } = THEMES[state.look.theme];
  const right = clipsOpen ? Math.max(inset, PANEL) : inset, f = spots();
  fan.setBounds({ x: 0, y: TOP, width: f.width, height: f.height });
  pop.setBounds({ x: Math.max(0, w - right - 392), y: TOP + 6, width: 380, height: 84 });
  ui.setBounds({ x: 0, y: 0, width: w, height: h });
  for (const [id, v] of views) {
    v.setBounds({ x: side + (id === state.active ? shift : 0), y: TOP, width: Math.max(0, w - side - right), height: Math.max(0, h - TOP - inset) });
    v.setBorderRadius(radius);
    v.setVisible(!page && (keep ? id === keep : id === state.active && !v.failed));
  }
}
function go(id, url) {
  if (!acc(id)) return;
  spring(false);
  const moved = state.active !== id || !!page;
  const from = state.active, fly = moved && !page && from !== id && ['ripple', 'dust', 'pixels', 'fade'].includes(state.look.swoosh) && state.look.motion && !calm() && views.has(from) && !views.get(from).failed;
  unswoosh(); untell(id); if (from !== id) unfind();
  used.set(from, Date.now()); used.set(id, Date.now());
  state.active = id; page = ''; if (live.get(id)?.done) live.set(id, { ...live.get(id), done: false });
  let v = views.get(id);
  if (!v) {
    v = new WebContentsView({ webPreferences: prefs(id) });
    views.set(id, v);
    win.contentView.addChildView(v);
    const wc = v.webContents;
    guard(wc, id);
    // A copy can come from the keyboard or from a page's own copy button, so look right after either.
    wc.on('before-input-event', (_e, i) => { if (i.type === 'keyDown' && (i.control || i.meta) && /^[cx]$/i.test(i.key)) copied(id); });
    wc.on('input-event', (_e, i) => { if (i.type === 'mouseUp') copied(id); });
    wc.on('found-in-page', (_e, r) => { if (id === state.active && finding) ui.webContents.send('found', { at: r.activeMatchOrdinal, of: r.matches }); });
    wc.on('did-start-loading', push);
    wc.on('did-stop-loading', () => { push(); identify(id); brief(id); recent(id); });
    wc.on('did-navigate-in-page', () => { identify(id); brief(id); recent(id); });
    wc.on('page-title-updated', () => recent(id));
    wc.on('page-favicon-updated', (_e, urls) => icon(id, urls));
    wc.on('did-fail-load', (_e, code, desc, _u, main) => { if (main && code !== -3) { v.failed = desc || 'Page did not load'; layout(); push(); } });
    wc.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit') { v.failed = 'This page stopped working'; layout(); push(); } });
    url ||= naps.get(id) || (state.look.resume && acc(id).last?.url) || home(id);
  }
  naps.delete(id);
  if (url) { v.failed = ''; v.webContents.loadURL(url).catch(() => {}); }
  if (fly) { clearInterval(glide); shift = 0; swoosh(from, id); } else if (moved) slide();
  save(); layout(); push();
  if (!v.failed && !keep) v.webContents.focus();
}
// After sign-in, ask the service (inside that account's own page) who is signed in, so the sidebar can name it.
// These addresses are not a documented API: if they change, the account keeps a plain name that can be edited.
const timers = new Map();
function identify(id) {
  clearTimeout(timers.get(id));
  timers.set(id, setTimeout(async () => {
    const wc = views.get(id)?.webContents;
    if (!wc || wc.isDestroyed() || !mine(id, wc.getURL())) return;
    let found = null;
    try {
      // Only the name and email leave the page. Anything else in the answer, such as a sign-in token, is dropped there.
      const text = await wc.executeJavaScriptInIsolatedWorld(7, [{ code: `(async()=>{const pick=o=>o&&typeof o==='object'?{email:o.email_address||o.email,display_name:o.display_name,full_name:o.full_name,name:o.name}:null;for(const p of ${JSON.stringify(SERVICES[acc(id).service].who)}){try{const r=await fetch(p,{credentials:'include'});if(r.ok){const j=await r.json();for(const o of [j,j?.account,j?.user]){const w=pick(o);if(typeof w?.email==='string')return JSON.stringify(w)}}}catch{}}const f=${JSON.stringify(SERVICES[acc(id).service].face || '')},l=f&&document.querySelector(f)?.getAttribute('aria-label'),e=l&&l.match(/[^\\s@()]+@[^\\s@()]+/);return e?JSON.stringify({email:e[0],name:l.slice(l.indexOf(':')+1,e.index).replace(/[\\s(]+$/,'').trim()}):''})()` }]);
      found = text && findWho(JSON.parse(text));
    } catch {}
    const a = acc(id);
    if (!found || !a || (a.email === found.email && a.who === found.who)) return;
    Object.assign(a, cleanAccount({ ...a, ...found }));
    save(); push();
  }, 1200));
}
// The dashboard's briefs come from the side menu of pages you already have open: titles and links only.
// It never opens a chat, loads anything extra or sends a message. The brief is kept with the account list on this computer.
const briefTimers = new Map();
function brief(id, wait = 3500) {
  clearTimeout(briefTimers.get(id));
  briefTimers.set(id, setTimeout(async () => {
    const wc = views.get(id)?.webContents;
    if (!wc || wc.isDestroyed() || !mine(id, wc.getURL())) return;
    let links = [];
    try { links = await wc.executeJavaScriptInIsolatedWorld(7, [{ code: `[...document.querySelectorAll(${JSON.stringify(['nav a[href],aside a[href]', SERVICES[acc(id).service].menu].filter(Boolean).join(','))})].slice(0,300).map(a=>({url:a.href,title:(a.innerText||a.getAttribute('aria-label')||'').trim()}))` }]); } catch {}
    const a = acc(id);
    if (!a || inTalk(id)) return;
    links = links.filter(l => !hushed(l.url));
    const next = mergeBrief(a.brief, cleanBrief({ at: Date.now(), items: links }, a.service, homeOf(a)));
    if (next.at === a.brief.at) return;
    a.brief = next; save(); push();
  }, wait));
}
// Each account shows its service's own icon, the same one a browser tab shows. It is fetched from the site, not shipped with the app.
async function icon(id, urls) {
  const a = acc(id), wc = views.get(id)?.webContents;
  if (!a || state.icons[iconKey(a)] || !wc || !mine(id, wc.getURL())) return;
  for (const u of [...urls].sort((x, y) => /\.svg/.test(y) - /\.svg/.test(x))) {
    try {
      let data = u;
      if (!u.startsWith('data:')) {
        const r = await sessionFor(id).fetch(u);
        if (!r.ok) continue;
        data = `data:${(r.headers.get('content-type') || '').split(';')[0].trim()};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
      }
      if (!cleanIcon(data)) continue;
      state.icons[iconKey(a)] = data; save(); push(); return;
    } catch {}
  }
}
// Remembers the chat you last had open in each account, so the sidebar can say what you were doing there.
const lastTimers = new Map();
function recent(id) {
  clearTimeout(lastTimers.get(id));
  lastTimers.set(id, setTimeout(() => {
    const wc = views.get(id)?.webContents, a = acc(id);
    if (!a || !wc || wc.isDestroyed() || wc.isLoading() || inTalk(id) || hushed(wc.getURL())) return;
    const url = wc.getURL(), listed = a.brief.items.find(i => url.startsWith(i.url)), now = cleanLast({ url, title: listed?.title || wc.getTitle(), at: Date.now() }, a.service, homeOf(a));
    // Right after moving to another chat the page can still carry the old title, so wait for the new one.
    if (!now || (a.last && (now.url === a.last.url) === (now.title === a.last.title) && now.title === a.last.title) || (!listed && a.last && now.title === a.last.title)) return;
    a.last = now; save(); push();
  }, 1500));
}
// Live: every two seconds, look at each open chat. Is an answer being written, and what was said last?
// This is only read from the page and shown to you. It is never saved or sent anywhere.
const live = new Map();
let looking = false, lookTimer = null, looks = 0;
async function lookAround() {
  if (looking) return;
  // With the app in the background and nobody writing, looking every six seconds is enough.
  if (away && looks++ % 3 && ![...live.values()].some(l => l.busy)) return;
  looking = true;
  try {
    let changed = false;
    for (const id of live.keys()) if (!views.has(id)) { live.delete(id); changed = true; }
    await Promise.all([...views].map(async ([id, v]) => {
      const wc = v.webContents, how = SERVICES[acc(id)?.service]?.live;
      if (!how || v.failed || wc.isDestroyed() || wc.isLoadingMainFrame() || !mine(id, wc.getURL())) return;
      const ask = wc.executeJavaScriptInIsolatedWorld(7, [{ code: `(()=>{const all=s=>s?[...document.querySelectorAll(s)]:[],m=all(${JSON.stringify(how.said)}).pop();return {busy:all(${JSON.stringify(how.busy)}).length>0||all('button[aria-label]').some(b=>/^stop( (generating|response|streaming|answering))?$/i.test(b.getAttribute('aria-label').trim())),text:(m?.innerText||'').slice(0,400),mine:!!m?.matches(${JSON.stringify(how.mine)}),url:location.origin+location.pathname}})()` }]);
      const now = await Promise.race([ask, new Promise(r => setTimeout(r, 1500))]).catch(() => null);
      if (!now || views.get(id) !== v) return;
      const old = live.get(id), next = nextLive(old, now, id === state.active && !page && !away);
      live.set(id, next);
      // A page nobody looks at runs slowly. While one is writing it may go at full speed, so we notice the end on time.
      if (!!old?.busy !== next.busy && !(talk && LIVE.includes(talk.phase) && talk.chain.includes(id))) wc.setBackgroundThrottling(!next.busy);
      if (next.done && !old?.done) tell(id);
      if (!old || ['busy', 'done', 'text', 'mine'].some(k => old[k] !== next[k])) changed = true;
    }));
    if (changed) push();
  } finally { looking = false; }
  wiggle();
}
// A Windows notification when an answer is ready, only while you are in another program. It never shows what the answer says,
// because notifications can appear on a locked screen.
const told = new Map();
function untell(id) { const n = told.get(id); told.delete(id); n?.close(); }
function tell(id) {
  if (!away || !state.look.tell || !Notification.isSupported()) return;
  untell(id);
  const inTurn = talk && LIVE.includes(talk.phase) && talk.chain.includes(id);
  const n = new Notification({ title: `${nameOf(id)} has an answer ready`, body: inTurn ? 'Click to go on with your Talk.' : `Click to open it in ${SERVICES[acc(id).service].name}.` });
  n.on('click', () => { if (!win || win.isDestroyed()) return; told.delete(id); if (win.isMinimized()) win.restore(); win.show(); win.focus(); if (inTurn && talk) { if (page !== 'talk') turn('talk'); } else go(id); });
  n.on('close', () => { if (told.get(id) === n) told.delete(id); });
  told.set(id, n); n.show();
}
// Find on page. The box is in the title bar; the page does the searching and marks what it finds.
let finding = '';
function find(text, back) {
  const wc = views.get(state.active)?.webContents; text = String(text ?? '').slice(0, 200);
  if (!wc || wc.isDestroyed() || page) return;
  if (!text) { finding = ''; wc.stopFindInPage('clearSelection'); ui.webContents.send('found', null); return; }
  wc.findInPage(text, { forward: back !== true, findNext: text !== finding }); finding = text;
}
function unfind(focus) {
  const wc = views.get(state.active)?.webContents; finding = '';
  if (!wc || wc.isDestroyed()) return;
  wc.stopFindInPage('keepSelection'); if (focus === true && !page) wc.focus();
}
function findBar() { if (page || !views.has(state.active) || views.get(state.active).failed) return; ui.webContents.focus(); ui.webContents.send('find'); }
// Backup: how your desk looks, in one file, for a new computer. Logins stay here, inside Windows, and cannot be copied.
async function backup() {
  const r = await dialog.showSaveDialog(win, { title: 'Save your setup', defaultPath: path.join(app.getPath('documents'), 'Account Desk setup.json'), filters: [{ name: 'Account Desk setup', extensions: ['json'] }] });
  if (r.canceled || !r.filePath) return '';
  try { fs.writeFileSync(r.filePath, JSON.stringify(packSetup(state), null, 2)); } catch (e) { return 'It could not be saved there. ' + e.message; }
  return `Saved ${state.accounts.length} ${state.accounts.length === 1 ? 'account' : 'accounts'} to ${path.basename(r.filePath)}. Copy that file to your new computer.`;
}
async function restore() {
  if (talk && LIVE.includes(talk.phase)) return 'Stop your Talk first.';
  const r = await dialog.showOpenDialog(win, { title: 'Load a setup', properties: ['openFile'], filters: [{ name: 'Account Desk setup', extensions: ['json'] }] });
  if (r.canceled || !r.filePaths?.[0]) return '';
  let got = null;
  try { if (fs.statSync(r.filePaths[0]).size < 80e6) got = unpackSetup(JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8')), state, i => 'acc' + Date.now().toString(36) + i.toString(36)); } catch {}
  if (!got || !(got.added + got.updated)) return 'That file is not an Account Desk setup.';
  const parts = [got.added && `${got.added} added`, got.updated && `${got.updated} already here, with the saved name, colour and note`].filter(Boolean).join(', ');
  const q = await dialog.showMessageBox(win, { type: 'question', buttons: ['Cancel', 'Load setup'], defaultId: 1, cancelId: 0, message: 'Load this setup?', detail: `Accounts: ${parts}. Your theme and settings change to the saved ones. No account is removed, and you stay signed in where you are now.` });
  if (q.response !== 1) return '';
  if (got.dropped) sleep(got.dropped);
  Object.assign(state, { accounts: got.accounts, look: got.look, width: got.width, narrow: got.narrow });
  if (!acc(state.active)) state.active = state.accounts[0]?.id || '';
  buttons(); save(); layout(); push();
  return `Loaded. ${parts}.` + (got.added ? ' Open each new account and sign in once.' : '');
}
// Every open account is a whole web page in memory. One you have not used for a while is put to sleep, and wakes where you left it.
// It is left alone while it writes, has an answer you have not seen, plays sound, is in a Talk, or holds something you have typed.
const NAP = Number(fake('DESK_NAP')) || 60000; // one minute, or less in tests
const used = new Map(), naps = new Map();
async function rest(now = Date.now()) {
  if (!state.look.nap) return;
  const tight = os.freemem() < os.totalmem() * .1, after = (tight ? 10 : state.look.nap) * NAP;
  for (const [id, v] of [...views]) {
    const l = live.get(id), idle = () => views.get(id) === v && id !== state.active && id !== keep && !live.get(id)?.busy && !live.get(id)?.done && !v.webContents.isDestroyed() && !v.webContents.isCurrentlyAudible() && !(talk && LIVE.includes(talk.phase) && talk.chain.includes(id));
    if (!l || !idle() || now - (used.get(id) || 0) < after) continue;
    const empty = await inPage(id, `![...document.querySelectorAll('textarea,[contenteditable=true],input:not([type=hidden],[type=checkbox],[type=radio],[type=range],[type=button],[type=submit])')].some(e=>(e.value??e.innerText??'').trim())&&!document.querySelector('form img[src^="blob:"],fieldset img,[data-testid*="file-thumbnail"]')`);
    if (empty !== true || !idle()) continue;
    const url = v.webContents.getURL(); sleep(id); naps.set(id, url); live.delete(id); push();
  }
}
// The taskbar icon. face.js draws it; here it is only shown. It blinks when you change account and looks around while an answer is being written.
let faces = null, facing = '', side = false, blinks = null;
const wear = look => { if (faces?.[look] && look !== facing && win && !win.isDestroyed()) { facing = look; win.setIcon(faces[look]); } };
function wiggle() {
  if (!faces || blinks) return;
  if (state.look.face && state.look.motion && !calm() && [...live.values()].some(l => l.busy)) { side = !side; wear(side ? 'left' : 'right'); } else wear('open');
}
// Windows shows the shortcut's picture on the taskbar button, whatever the window asks for, as long as the two share one identity.
// So the window gets an identity of its own. If the app is pinned it takes the pin's instead, or there would be two buttons:
// a pinned button keeps its picture and only the badge changes.
function identity() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  let pin = null;
  try {
    const dir = path.join(app.getPath('appData'), 'Microsoft/Internet Explorer/Quick Launch/User Pinned/TaskBar');
    for (const f of fs.readdirSync(dir)) if (/\.lnk$/i.test(f)) try { const l = shell.readShortcutLink(path.join(dir, f)); if (path.resolve(l.target).toLowerCase() === process.execPath.toLowerCase()) pin = l; } catch {}
  } catch {}
  // No icon is named here: Windows would show that one all the time instead of the coloured ones.
  win.setAppDetails({ appId: pin ? pin.appUserModelId || 'desk.account.app' : 'desk.account.app.window', relaunchCommand: `"${process.execPath}"`, relaunchDisplayName: 'Account Desk' });
}
function dress(f) {
  const png = u => typeof u === 'string' && u.length < 200000 && u.startsWith('data:image/png;base64,') ? nativeImage.createFromDataURL(u) : null;
  const next = Object.fromEntries(['open', 'blink', 'left', 'right'].map(k => [k, png(f?.frames?.[k])]));
  if (!next.open || next.open.isEmpty() || !win || win.isDestroyed()) return;
  const first = !faces; faces = next; facing = ''; clearTimeout(blinks); blinks = null;
  if (!first && next.blink && state.look.motion && !calm()) { wear('blink'); blinks = setTimeout(() => { blinks = null; wear('open'); }, 180); } else wear('open');
  if (win.setOverlayIcon) win.setOverlayIcon(png(f.badge), String(f.what || '').slice(0, 80));
}
// Clips. After you copy in an account, a small pop-up offers to keep it. Nothing is kept unless you say so (or choose that in Settings).
// Kept clips are saved on this computer, encrypted by Windows for your user. Without that, they last until the app closes.
let clips = [], clipsOpen = false, note = null, noteTimer = null, seen = '';
const CLIPFILE = () => path.join(app.getPath('userData'), 'clips.bin');
function loadClips() { try { clips = cleanClips(JSON.parse(safeStorage.decryptString(fs.readFileSync(CLIPFILE())))); } catch { clips = []; } }
function saveClips() {
  try {
    if (!safeStorage.isEncryptionAvailable()) return;
    if (!clips.length) return fs.rmSync(CLIPFILE(), { force: true });
    fs.writeFileSync(CLIPFILE() + '.tmp', safeStorage.encryptString(JSON.stringify(clips))); fs.renameSync(CLIPFILE() + '.tmp', CLIPFILE());
  } catch (e) { console.error('Clips were not saved:', e.message); }
}
// Reading and writing the clipboard takes a moment in this Electron, so both are waited for.
const readClip = async () => { try { return String(await clipboard.readText() || ''); } catch { return ''; } };
const writeClip = async t => { seen = t; await clipboard.writeText(t); };
function copied(id) {
  if (state.look.clips === 'off') return;
  for (const ms of [120, 600]) setTimeout(async () => {
    const text = await readClip();
    if (text === seen || !win || win.isDestroyed() || !acc(id)) return;
    seen = text;
    if (text.trim()) offer(text, id);
  }, ms);
}
function clipOf(text, id) {
  const a = acc(id), wc = views.get(id)?.webContents, url = wc && !wc.isDestroyed() && mine(id, wc.getURL()) ? wc.getURL() : '';
  return { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text, at: Date.now(), account: id, label: a ? nameOf(id) : '', kind: a ? a.service === 'other' ? hostOf(a.site) : SERVICES[a.service].name : '', color: a?.color, title: a?.last && url.startsWith(a.last.url) ? a.last.title : tidyTitle(url && wc.getTitle()), url };
}
function addClip(c) { clips = cleanClips([c, ...clips.filter(x => x.text !== c.text)]); saveClips(); }
function offer(text, id) {
  const c = clipOf(text, id), auto = state.look.clips === 'auto';
  if (auto) addClip(c);
  note = { ...c, kept: auto };
  win.contentView.addChildView(pop); pop.setVisible(true); push();
  clearTimeout(noteTimer); noteTimer = setTimeout(dismiss, auto ? 2500 : 7000);
}
function dismiss() { clearTimeout(noteTimer); note = null; if (pop && !pop.webContents.isDestroyed()) pop.setVisible(false); push(); }
function keepNote() { if (!note) return; const { kept, ...c } = note; if (!kept) addClip(c); note = { ...note, kept: true }; push(); clearTimeout(noteTimer); noteTimer = setTimeout(dismiss, 1400); }
function shelf() { unswoosh(); clipsOpen = !clipsOpen; layout(); push(); }
// Puts the chosen clips where you were typing in the open account. It never presses send.
async function pasteClips(ids) {
  const text = clips.filter(c => Array.isArray(ids) && ids.includes(c.id)).sort((x, y) => ids.indexOf(x.id) - ids.indexOf(y.id)).map(c => c.text).join('\n\n');
  if (!text) return 'Choose a clip first.';
  if (page) go(state.active);
  await writeClip(text);
  const v = views.get(state.active);
  if (!v || v.failed) return 'Copied. Open an account, then press Ctrl+V.';
  v.webContents.focus();
  const ready = await v.webContents.executeJavaScriptInIsolatedWorld(7, [{ code: `(()=>{const ok=e=>e&&(e.isContentEditable||e.tagName==='TEXTAREA'||(e.tagName==='INPUT'&&/^(text|search)$/.test(e.type)));if(ok(document.activeElement))return true;const f=[...document.querySelectorAll('[contenteditable=true],textarea')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().height>10).pop();if(!f)return false;f.focus();return true})()` }]).catch(() => false);
  if (!ready) return 'Copied. Click where you want it, then press Ctrl+V.';
  v.webContents.paste(); return '';
}
// The dashboard's question box: opens a new chat in one account and types your question there. You press send yourself.
async function ask(id, text) {
  text = String(text ?? '').trim().slice(0, 20000);
  if (!text || !acc(id) || acc(id).service === 'other') return 'Type a question first.';
  go(id, home(id));
  const v = views.get(id), here = () => views.get(id) === v && state.active === id && !page && !v.webContents.isDestroyed();
  const run = code => v.webContents.executeJavaScriptInIsolatedWorld(7, [{ code }]).catch(() => null);
  const find = `[...document.querySelectorAll('[contenteditable=true],textarea')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().height>10).pop()`;
  let steady = 0;
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 300));
    if (!here()) return '';
    if (v.failed) break;
    // The box must be there for a moment before typing, or the page may still replace it.
    steady = !v.webContents.isLoadingMainFrame() && await run(`!!${find}`) ? steady + 1 : 0;
    if (steady < 3) continue;
    if (!here()) return '';
    v.webContents.focus();
    if (await run(`(()=>{const e=${find};e?.focus();return !!e&&!(e.value||e.innerText||'').trim()})()`)) { await v.webContents.insertText(text); return 'Your question is typed in. Press Enter to send it.'; }
    await writeClip(text);
    return 'There is already something in the message box. Your question is copied, so you can paste it.';
  }
  await writeClip(text);
  return 'Your question is copied. Click the message box and press Ctrl+V.';
}
// Voice: the microphone is only for the app's own screen, and your speech becomes text on this computer (see voice.js).
let ears = null;
function hearing() {
  const own = wc => !!wc && wc === ui?.webContents && wc.getURL() === UI, d = session.defaultSession;
  d.setPermissionRequestHandler((wc, perm, cb, x) => cb(own(wc) && perm === 'media' && (x.mediaTypes || []).every(t => t === 'audio'))); d.setPermissionCheckHandler((wc, perm, _o, x) => own(wc) && perm === 'media' && x.mediaType !== 'video');
  ears = voice({ dir: path.join(app.getPath('userData'), 'Voice'), from: fake('DESK_VOICE') || undefined, load: (u, o) => net.fetch(u, o), fork: () => utilityProcess.fork(path.join(__dirname, 'hear.js'), [], { serviceName: 'Account Desk voice' }), changed: push });
}
// An agent at work: your own installed Claude Code, started for one job (see worker.js). The app adds nothing to it and never touches its login.
let crew = null, workIn = '', asked = '';
const workHome = () => path.join(app.getPath('documents'), 'Account Desk', 'Researcher');
function hire() {
  const pretend = fake('DESK_CLAUDE'), exe = () => pretend ? 'node' : findClaude(), first = pretend ? [pretend] : [];
  // Without the settings that only belong to this app's own engine.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(ELECTRON_|CHROME_|NODE_OPTIONS$)/i.test(k)));
  const o = { env, windowsHide: true, shell: false };
  crew = worker({ key: () => ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CODE_USE_FOUNDRY'].some(k => env[k]), never: NEVER, home: app.getPath('home'), changed: working, start: (a, x) => { const e = exe(); if (!e) throw new Error('gone'); return spawn(e, [...first, ...a], { ...o, ...x }); },
    run: a => new Promise(ok => { const e = exe(); if (!e) return ok(''); execFile(e, [...first, ...a], { ...o, cwd: app.getPath('home'), timeout: 20000 }, (_e, out) => ok(String(out || ''))); }) });
}
// Something changed in the job. While you are in another program, Windows tells you when it waits for you or is finished.
function working() {
  if (!win || win.isDestroyed()) return;
  const w = crew.now, at = w.phase + (w.ask?.id || ''), name = AGENTS.find(g => g.id === w.agent)?.name; push();
  if (at === asked) return; asked = at; untell('work'); if (!away || !state.look.tell || !Notification.isSupported() || !['asking', 'done', 'trouble'].includes(w.phase)) return;
  const n = new Notification({ title: w.phase === 'asking' ? `${name} needs your answer` : w.phase === 'done' ? `${name} is finished` : `${name} has stopped`, body: 'Click to open it in Account Desk.' });
  n.on('click', () => { if (!win || win.isDestroyed()) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); if (page !== 'dash') dashboard(); ui.webContents.send('work'); }); n.on('close', () => { if (told.get('work') === n) told.delete('work'); }); told.set('work', n); n.show();
}
async function work(what, a, b) {
  if (what === 'check') return crew.check(); if (what === 'stop') return crew.stop(); if (what === 'clear') return crew.clear(); if (what === 'more') return crew.more(a); if (what === 'reply') return crew.reply(a, b);
  if (what === 'get') return void shell.openExternal('https://code.claude.com/docs/en/setup');
  if (what === 'open') { const d = crew.now.folder; if (d && !badFolder(d, app.getPath('home'))) shell.openPath(d); return; }
  if (what === 'folder') { const r = await dialog.showOpenDialog(win, { title: 'Choose the folder it may use', properties: ['openDirectory', 'createDirectory'] }); if (r.canceled || !r.filePaths[0]) return ''; const bad = badFolder(r.filePaths[0], app.getPath('home')); if (!bad) { workIn = r.filePaths[0]; push(); } return bad; }
  if (what === 'begin') { const g = AGENTS.find(g => g.id === a); let d = workIn; if (!d) { d = workHome(); try { fs.mkdirSync(d, { recursive: true }); } catch { return 'The folder for its work could not be made. Choose one.'; } } return crew.begin(g, state.agents?.[a], b, d); }
}
// The newest answer in the chat that is open in an account, to read it to you. It is not kept.
async function answer(id) { if (!acc(id) || acc(id).service === 'other') return ''; const p = await inPage(id, readerFor(id)); return p && !p.busy && !p.stop ? String(p.answer || '').slice(0, 6000) : ''; }
// Talk: accounts pass answers to each other. The app types each message into the real chat and you press Enter there.
// Nothing here can send: there is no code that presses Enter or a send button. The conversation lives in memory only.
let restTimer = null;
let talk = null, talkRun = 0, talkTimer = null, typed = '';
const LIVE = ['review', 'typing', 'typed', 'writing'];
const inTalk = id => !!talk && LIVE.includes(talk.phase) && talk.phase !== 'review' && Talk.speaker(talk) === id;
// Titles of Talk chats are left out of what the app remembers. It keeps a fingerprint of the address, which says nothing about the chat.
const print = u => { try { const p = new URL(u); return crypto.createHash('sha256').update(p.origin + p.pathname).digest('hex').slice(0, 16); } catch { return ''; } };
const hushed = u => state.hush.includes(print(u));
const readerFor = id => { const s = SERVICES[acc(id).service]; return `(${Talk.readPage})(${JSON.stringify({ ...s.live, skip: s.live.skip || '', wall: WALL })})`; };
async function inPage(id, code) {
  const wc = views.get(id)?.webContents;
  if (!wc || wc.isDestroyed() || !mine(id, wc.getURL())) return null;
  return Promise.race([wc.executeJavaScriptInIsolatedWorld(7, [{ code }]), new Promise(r => setTimeout(r, 4000, null))]).catch(() => null);
}
function talkEnd(phase, why = '') {
  if (!talk) return;
  talkRun++; clearInterval(talkTimer);
  for (const id of talk.chain) { const wc = views.get(id)?.webContents; if (wc && !wc.isDestroyed()) wc.setBackgroundThrottling(true); }
  Object.assign(talk, { phase, why }); push();
}
const talkFail = (why, id) => talkEnd('trouble', Talk.WHY[why](nameOf(id)));
function talkStart(want) {
  if (talk && LIVE.includes(talk.phase)) return 'Stop the conversation you have now first.';
  if (!state.talkOk && want?.ok !== true) return 'Tick the box first, so you know where your words go.';
  const t = Talk.begin(want, state.accounts);
  if (typeof t === 'string') return t;
  if (!state.talkOk) { state.talkOk = true; save(); }
  talkRun++; talk = t; talk.draft = Talk.compose(talk); push(); return '';
}
// Stop. If our message is typed but not sent, it is taken out of the box again, so Enter cannot send it later.
async function talkStop() {
  if (!talk || !LIVE.includes(talk.phase)) return;
  const id = Talk.speaker(talk), was = talk.phase, text = typed;
  talkEnd('stopped');
  if (was === 'typed' && !await inPage(id, `(${Talk.clearBox})(${JSON.stringify(text)})`) && talk?.phase === 'stopped') { talk.why = `Stopped. The message box in ${nameOf(id)} was changed, so check it before you press Enter there.`; push(); }
}
// You have read the next message and pressed the button: open that account's chat and type it in.
async function talkPlace(text) {
  text = String(text ?? '').trim().slice(0, 200000);
  if (!talk || talk.phase !== 'review' || !text) return '';
  const run = ++talkRun, id = Talk.speaker(talk), here = () => run === talkRun, name = nameOf(id);
  const back = why => { if (!here()) return ''; talk.phase = 'review'; talk.draft = text; page = 'talk'; layout(); push(); ui.webContents.focus(); return why; };
  talk.phase = 'typing'; talk.draft = text; push();
  const half = `There is something half typed in ${name}. Send it or clear it, then try again.`;
  // Look before opening another page, because leaving this one could lose what you were typing.
  if (views.has(id) && (await inPage(id, readerFor(id)))?.box) return back(half);
  if (!here()) return '';
  const now = views.get(id)?.webContents.getURL() || '', want = talk.urls[id];
  go(id, want ? (now.startsWith(want) ? undefined : want) : home(id));
  const v = views.get(id);
  let steady = 0, look = null;
  for (let i = 0; steady < 3; i++) {
    await new Promise(r => setTimeout(r, 300));
    if (!here()) return '';
    if (views.get(id) !== v) return talkFail('gone', id), '';
    look = v.webContents.isLoadingMainFrame() ? null : await inPage(id, readerFor(id));
    if (!here()) return '';
    if (look && ['wall', 'out', 'limit'].includes(look.stop)) return talkFail(look.stop, id), '';
    steady = look && look.box !== null && !look.busy && (!want || look.url === want) ? steady + 1 : 0;
    if (v.failed || i > 80) return talkFail('box', id), '';
  }
  if (look.box) return back(half);
  if (state.active !== id || page) return back('You went to another page, so nothing was typed. Try again when you are ready.');
  const before = look.count;
  v.webContents.focus();
  const box = `[...document.querySelectorAll('[contenteditable=true],textarea')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().height>10).pop()`;
  const ready = await inPage(id, `(()=>{const e=${box};e?.focus();return !!e&&!(e.value||e.innerText||'').trim()&&document.activeElement===e})()`);
  if (!here()) return '';
  if (!ready) return back(half);
  typed = text;
  await v.webContents.insertText(text);
  await new Promise(r => setTimeout(r, 400));
  look = await inPage(id, readerFor(id));
  const undo = () => inPage(id, `(${Talk.clearBox})(${JSON.stringify(look?.box || text)})`);
  if (!here()) { await undo(); return ''; }
  // You may already have pressed Enter. Otherwise the box must hold the whole message.
  const sent = look && !look.box && look.count > before;
  if (!sent && Talk.squash(look?.box) !== Talk.squash(text)) { await undo(); if (here()) talkFail('wrong', id); return ''; }
  v.webContents.setBackgroundThrottling(false); // keep the page working while you look at another one
  talk.phase = 'typed'; push();
  talkWatch(run, id, v, text, look.asked, before);
  return '';
}
// Waits for your Enter, then for the whole answer. Leaving the chat, a limit or a long silence stops it.
function talkWatch(run, id, v, text, asked, before) {
  let step = null, busy = false, lost = 0;
  clearInterval(talkTimer);
  talkTimer = setInterval(async () => {
    if (busy) return; busy = true;
    try {
      if (run !== talkRun) return;
      if (views.get(id) !== v || v.failed) return talkFail('gone', id);
      const look = await inPage(id, readerFor(id));
      if (run !== talkRun) return;
      if (!look) { if (++lost > 20) talkFail('left', id); return; }
      lost = 0;
      if (talk.phase === 'typed') {
        if (look.stop === 'wall' || look.stop === 'out') return talkFail(look.stop, id);
        if (look.count <= before && look.asked === asked) return;
        if (!Talk.sameText(look.asked, text)) return talkFail('other', id);
        talk.phase = 'writing';
        if (state.active === id && !page) { page = 'talk'; layout(); ui.webContents.focus(); }
        push();
      }
      step = Talk.nextAnswer(step, look, text, Date.now());
      if (step.url && !talk.urls[id]) { talk.urls[id] = step.url; const h = print(step.url); if (!state.hush.includes(h)) { state.hush = [...state.hush, h].slice(-300); save(); } }
      if (step.why) return talkFail(step.why, id);
      if (talk.partial !== step.answer) { talk.partial = step.answer; push(); }
      if (!step.done) return;
      clearInterval(talkTimer);
      talk.log.push({ id, name: SERVICES[acc(id).service].name, asked: text, text: step.answer }); talk.partial = '';
      if (talk.log.length >= talk.turns) return talkEnd('done');
      talk.phase = 'review'; talk.draft = Talk.compose(talk); push();
    } finally { busy = false; }
  }, 1000);
}
function turn(to) {
  unswoosh(); if (note) dismiss();
  spring(false);
  page = page === to ? '' : to; layout(); push();
  if (page === 'dash') for (const id of views.keys()) brief(id, 0);
  if (page) ui.webContents.focus(); else if (state.active) go(state.active);
}
const dashboard = () => turn('dash'), settings = () => turn('set'), talkPage = () => turn('talk');
function sleep(id) {
  if (keep === id) unswoosh();
  const v = views.get(id);
  if (!v) return;
  views.delete(id);
  win.contentView.removeChildView(v);
  v.webContents.close();
}
function reload() { const v = views.get(state.active); if (!v) return go(state.active); const u = v.webContents.getURL(); v.failed ? go(state.active, isWeb(u) ? u : home(state.active)) : v.webContents.reload(); }
function toggle() { unswoosh(); if (state.tuck) return tuck(); state.narrow = !state.narrow; save(); layout(); push(); }

// Tucked away: the sidebar is gone and the accounts are a small pile in the title bar.
// Point at the pile and they spring out over the page, in a see-through view of their own (fan.html).
function tuck() { spring(false); unswoosh(); state.tuck = !state.tuck && state.accounts.length > 0; save(); layout(); push(); }
let watch = null, hiding = null;
function spring(open, focus) {
  if (!open === !fanOpen || (open && !state.tuck)) return;
  fanOpen = !!open;
  clearInterval(watch); clearTimeout(hiding);
  if (!fanOpen) { hiding = setTimeout(() => fan.webContents.isDestroyed() || fan.setVisible(false), 260); push(); return; }
  win.contentView.addChildView(fan); // adding it again brings it to the front
  layout(); fan.setVisible(true); push();
  if (focus) fan.webContents.focus();
  // Close once the mouse has been in the fan and then left it for a moment.
  let been = !focus, out = 0;
  watch = setInterval(() => {
    const p = screen.getCursorScreenPoint(), b = win.getContentBounds(), x = p.x - b.x, y = p.y - b.y;
    const inside = x >= 0 && y >= 0 && (y < TOP ? x < 170 : Math.hypot(x - 30, y - 20) < spots().reach);
    if (inside) { been = true; out = 0; } else if (been && ++out > 3) spring(false);
  }, 100);
}

function handle(name, fn) {
  // Only the app's own sidebar and bubbles may call these, never a web page.
  ipcMain.handle(name, (e, ...a) => { if (!(e.sender === ui.webContents && e.senderFrame?.url === UI) && !(e.sender === fan.webContents && e.senderFrame?.url === FAN) && !(e.sender === fx.webContents && e.senderFrame?.url === FX && name === 'fx') && !(e.sender === pop.webContents && e.senderFrame?.url === NOTE && ['ready', 'keep', 'dismiss'].includes(name)) || (/^(talk|find|unfind|backup|restore|voice|hear|answer)/.test(name) && e.sender !== ui.webContents)) throw new Error('Not allowed'); return fn(...a); });
}
handle('ready', () => push());
handle('go', id => go(String(id)));
handle('home', id => go(String(id), home(String(id))));
handle('dashboard', dashboard);
handle('settings', settings);
handle('talkPage', talkPage); handle('talkStart', talkStart); handle('talkPlace', talkPlace); handle('talkStop', talkStop);
handle('talkClear', () => { if (talk && !LIVE.includes(talk.phase)) { talk = null; push(); } });
handle('fx', fxSays); handle('face', dress); handle('find', find); handle('unfind', () => unfind(true)); handle('backup', backup); handle('restore', restore);
handle('voice', what => { if (what === 'get') ears.get(); else if (what === 'stop') ears.cancel(); else if (what === 'drop') ears.drop(); });
handle('hear', sound => ears.hear(sound)); handle('answer', id => answer(String(id)));
handle('clips', shelf); handle('keep', keepNote); handle('dismiss', dismiss); handle('pasteClips', pasteClips);
handle('copyClip', async id => { const c = clips.find(c => c.id === id); if (c) await writeClip(c.text); });
handle('dropClip', id => { clips = id === 'all' ? [] : clips.filter(c => c.id !== id); saveClips(); push(); });
handle('addClip', async text => { text = String(text ?? '') || await readClip(); if (!text.trim()) return 'There is no text to add. Copy something first.'; addClip(clipOf(text, state.active)); push(); return ''; });
handle('side', how => { spring(false); unswoosh(); state.tuck = how === 'tuck' && state.accounts.length > 0; if (how !== 'tuck') state.narrow = how === 'icons'; save(); layout(); push(); });
handle('check', () => check());
handle('open', (id, url) => { if (mine(String(id), String(url))) go(String(id), String(url)); });
handle('ask', (id, text) => ask(String(id), text));
handle('reload', reload);
handle('toggle', toggle);
handle('tuck', tuck);
handle('fan', (open, focus) => spring(open, focus));
handle('look', l => { state.look = cleanLook({ ...state.look, ...l }); glaze(); buttons(); save(); layout(); push(); });
handle('job', (part, id) => { state.jobs = cleanJobs({ ...state.jobs, [part]: id }, state.accounts); save(); push(); });
// Your own lines on an agent's job sheet, and the pages it was written from. Only those pages can be opened this way.
handle('agent', (id, lines) => { state.agents = cleanAgents({ ...state.agents, [id]: lines }); save(); push(); });
handle('source', url => { if (AGENTS.some(g => g.from.some(f => f[1] === url))) shell.openExternal(url); });
handle('work', work);
handle('dim', on => { dim = on === true; buttons(); });
handle('width', (w, done) => {
  const narrow = !(w >= SNAP), changed = narrow !== state.narrow || (!narrow && cleanWidth(w) !== state.width);
  state.narrow = narrow;
  if (!narrow) state.width = cleanWidth(w);
  if (changed) { layout(); push(); }
  if (done) save();
});
handle('order', ids => { state.accounts = reorder(state.accounts, ids); save(); push(); });
handle('sleep', id => { sleep(String(id)); push(); });
handle('link', u => {
  u = String(u).trim();
  const s = SERVICES[acc(state.active)?.service];
  if (!s) return 'Add an account first.';
  if (!mine(state.active, u)) return acc(state.active).service === 'other' ? `That link does not belong to ${hostOf(acc(state.active).site)}.` : `That is not a ${s.host} link, and this is a ${s.name} account.`;
  go(state.active, u); return '';
});
handle('save', a => {
  const old = acc(String(a?.id));
  if (!old) return 'That account is no longer here.';
  Object.assign(old, cleanAccount({ ...old, name: a.name, note: a.note, color: a.color, pattern: a.pattern, badge: a.badge, photo: a.photo }));
  save(); push(); return '';
});
handle('add', (service, site) => {
  if (!Object.hasOwn(SERVICES, service)) return 'Choose a service.';
  if (service === 'other' && !cleanSite(site)) return 'Type a website address, like notion.so.';
  const used = state.accounts.map(a => a.color), c = cleanAccount({ service, site, id: 'acc' + Date.now().toString(36), color: COLORS.find(x => !used.includes(x)) || COLORS[state.accounts.length % COLORS.length] });
  state.accounts = grouped([...state.accounts, c]); go(c.id); return '';
});
handle('remove', async id => {
  const a = acc(String(id));
  if (!a) return false;
  const r = await dialog.showMessageBox(win, { type: 'warning', buttons: ['Cancel', 'Remove account'], defaultId: 0, cancelId: 0, message: `Remove ${nameOf(a.id)} from this app?`, detail: 'This signs it out here and deletes its note. Nothing is deleted from the account itself.' });
  if (r.response !== 1) return false;
  if (talk?.chain.includes(a.id)) { talkEnd('stopped'); talk = null; }
  sleep(a.id);
  await sessionFor(a.id).clearStorageData();
  state.accounts = state.accounts.filter(x => x.id !== a.id);
  if (state.active === a.id) state.active = state.accounts[0]?.id || '';
  save(); layout(); push();
  if (state.active && !page) go(state.active);
  return true;
});

// Updates: look on GitHub at the start and every 4 hours, download quietly, then offer a restart.
// If the restart is ignored, the update installs when the app is closed. Offline or no release: nothing happens.
let restart = () => {}, check = async () => 'Updates only work in the installed app.';
function watchUpdates() {
  if (!app.isPackaged || process.platform !== 'win32') return;
  const { autoUpdater } = require('electron-updater');
  autoUpdater.on('update-downloaded', info => { update = String(info.version); push(); });
  autoUpdater.on('error', e => console.error('Update check failed:', e.message));
  check = () => autoUpdater.checkForUpdates().then(r => update ? `Version ${update} is ready. Restart to use it.` : r?.isUpdateAvailable ? `Version ${r.updateInfo.version} is downloading. You will see a button when it is ready.` : 'You have the newest version.', () => 'Could not check. Are you online?');
  restart = () => { if (update) autoUpdater.quitAndInstall(true, true); };
  check();
  setInterval(check, 4 * 60 * 60 * 1000);
}
handle('update', () => restart());

function menu() {
  const mac = process.platform === 'darwin';
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ role: 'appMenu' }] : []),
    { label: 'Accounts', submenu: [
      ...Array.from({ length: 9 }, (_, i) => ({ label: `Account ${i + 1}`, accelerator: `CmdOrCtrl+${i + 1}`, click: () => state.accounts[i] && go(state.accounts[i].id) })),
      { type: 'separator' },
      { label: 'Dashboard', accelerator: 'CmdOrCtrl+0', click: dashboard },
      { label: 'Talk', accelerator: 'CmdOrCtrl+Shift+L', click: talkPage },
      { label: 'Speak', accelerator: 'CmdOrCtrl+Shift+M', click: () => { ui.webContents.focus(); ui.webContents.send('mic'); } },
      { label: 'Clips', accelerator: 'CmdOrCtrl+Shift+K', click: shelf },
      { label: 'Settings', accelerator: 'CmdOrCtrl+,', click: settings },
      { label: 'Tuck accounts away', accelerator: 'CmdOrCtrl+Shift+T', click: tuck },
      { label: 'Show tucked accounts', accelerator: 'CmdOrCtrl+Shift+A', click: () => spring(!fanOpen, true) },
      { label: 'Narrow sidebar', accelerator: 'CmdOrCtrl+Shift+S', click: toggle },
      ...(mac ? [] : [{ type: 'separator' }, { role: 'quit' }])] },
    { role: 'editMenu' },
    { label: 'Page', submenu: [
      { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: reload },
      { label: 'Find on page', accelerator: 'CmdOrCtrl+F', click: findBar },
      { label: 'Back', accelerator: 'Alt+Left', click: () => views.get(state.active)?.webContents.navigationHistory.goBack() },
      { label: 'Zoom in', accelerator: 'CmdOrCtrl+=', click: () => zoom(.5) },
      { label: 'Zoom out', accelerator: 'CmdOrCtrl+-', click: () => zoom(-.5) }] },
    { role: 'windowMenu' }]));
}
function zoom(d) { const w = views.get(state.active)?.webContents; if (w) w.setZoomLevel(Math.max(-3, Math.min(4, w.getZoomLevel() + d))); }

// Windows draws minimise, maximise and close over our title bar, in a colour that suits the theme.
let dim = false; // clear glass over a dark picture needs white window buttons
const overlay = () => ({ color: '#00000000', symbolColor: dim ? '#ffffff' : THEMES[state.look.theme].symbol, height: TOP - 2 });
function buttons() { try { win.setTitleBarOverlay(overlay()); } catch {} }

// Clear glass: the desktop shows through the window. Windows 11 can do that for an ordinary window, if its own see-through
// material is switched on and then off again. Electron's "transparent" windows look the same but can no longer be snapped or resized.
// Anywhere else, Clear glass is laid over the account's colour or picture instead.
let pane = false;
const canGlaze = process.platform === 'win32' && Number(require('os').release().split('.')[2]) >= 22621;
function glaze() {
  const want = canGlaze && state.look.theme === 'air';
  if (want === pane) return;
  try {
    if (want) win.setBackgroundMaterial('acrylic');
    win.setBackgroundMaterial('none');
    win.setBackgroundColor(want ? '#00000000' : '#141210');
    ui.setBackgroundColor(want ? '#00000000' : '#ffffff');
    pane = want;
  } catch (e) { console.error(e); }
}

function create() {
  const b = state.bounds;
  win = new BaseWindow({ width: b?.width || 1280, height: b?.height || 820, minWidth: 720, minHeight: 480, title: 'Account Desk', backgroundColor: '#141210', autoHideMenuBar: true, titleBarStyle: 'hidden', titleBarOverlay: overlay() });
  identity();
  ui = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  win.contentView.addChildView(ui);
  pane = false; glaze();
  fan = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, transparent: true } });
  fx = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, transparent: true } });
  pop = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, transparent: true } });
  readClip().then(t => { seen = t; });
  for (const v of [fan, fx, pop]) { v.setBackgroundColor('#00000000'); v.setVisible(false); win.contentView.addChildView(v); }
  for (const [v, url] of [[ui, UI], [fan, FAN], [fx, FX], [pop, NOTE]]) {
    v.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    v.webContents.on('will-navigate', e => e.preventDefault());
    v.webContents.loadURL(url);
  }
  win.on('resize', () => { unswoosh(); layout(); });
  win.on('blur', () => { away = true; spring(false); push(); });
  win.on('focus', () => { away = false; untell(state.active); readClip().then(t => { seen = t; }); push(); });
  win.on('close', () => { if (!win.isMaximized() && !win.isMinimized()) state.bounds = win.getBounds(); save(); });
  clearInterval(lookTimer); lookTimer = setInterval(lookAround, 2000); clearInterval(restTimer); restTimer = setInterval(rest, NAP);
  win.on('closed', () => { clearInterval(lookTimer); clearInterval(restTimer); clearTimeout(blinks); blinks = null; faces = null; clearInterval(talkTimer); talkRun++; talk = null; crew?.end(); clearInterval(glide); clearInterval(watch); clearTimeout(hiding); clearTimeout(swooshTimer); fan.webContents.close(); fx.webContents.close(); clearTimeout(noteTimer); pop.webContents.close(); for (const v of views.values()) v.webContents.close(); views.clear(); ui.webContents.close(); win = null; });
  layout();
  if (state.active) go(state.active);
}

// Windows shows notifications under the name and icon of the shortcut with this same identity.
app.setAppUserModelId('desk.account.app');
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => { state = load(); hearing(); hire(); loadClips(); menu(); create(); watchUpdates(); app.on('activate', () => { if (!win) create(); }); });
  app.on('will-quit', () => { ears?.end(); crew?.end(); });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
