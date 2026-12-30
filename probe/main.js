// Throwaway: which kind of see-through window behaves on Windows?
const { app, BaseWindow, WebContentsView, screen } = require('electron'), { execFileSync } = require('child_process');
const show = o => { for (const l of o.split('\n')) if (l.startsWith('PIC')) { const [, n, b] = l.trim().split(' '); for (let i = 0; i < b.length; i += 3000) console.log('PIC', n, b.slice(i, i + 3000)); } };
const W = ms => new Promise(r => setTimeout(r, ms)), ps = (...a) => show(execFileSync('pwsh', ['-NoProfile', '-File', 'probe/do.ps1', ...a.map(x => String(Math.round(x) || x))], { encoding: 'utf8', maxBuffer: 1e8 }));
const page = (css, body) => 'data:text/html,' + encodeURIComponent(`<style>html,body{margin:0;height:100%}${css}</style>${body}`);
process.on('unhandledRejection', e => { console.log('FAIL', e.stack); app.exit(1); });
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  console.log('STATE os', require('os').release(), JSON.stringify(screen.getPrimaryDisplay().workArea), app.getGPUFeatureStatus().gpu_compositing);
  const back = new BaseWindow({ x: 0, y: 0, width: 1024, height: 700, frame: false }), bv = new WebContentsView(); back.contentView.addChildView(bv); bv.setBounds({ x: 0, y: 0, width: 1024, height: 700 });
  bv.webContents.loadURL(page('body{background:repeating-linear-gradient(45deg,#e33 0 40px,#fd3 40px 80px,#39f 80px 120px)}', ''));
  const bar = { titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#111', height: 38 } };
  const kinds = { overlay: { transparent: true, ...bar }, noframe: { transparent: true, frame: false }, thick: { transparent: true, frame: false, thickFrame: true }, off: { backgroundMaterial: 'acrylic', ...bar, off: 1 }, acrylic: { backgroundMaterial: 'acrylic', ...bar } };
  for (const [k, o] of Object.entries(kinds)) {
    const w = new BaseWindow({ x: 120, y: 80, width: 600, height: 440, backgroundColor: '#00000000', ...o }), v = new WebContentsView({ webPreferences: { transparent: true } });
    v.setBackgroundColor('#00000000'); w.contentView.addChildView(v); const fit = () => { const [a, b] = w.getContentSize(); v.setBounds({ x: 0, y: 0, width: a, height: b }); }; w.on('resize', fit); fit();
    await v.webContents.loadURL(page('body{background:#ffffff18;font:30px sans-serif}#t{height:40px;-webkit-app-region:drag;background:#0003}#s{position:absolute;right:20px;bottom:20px;left:200px;top:60px;background:#fff}', `<div id=t>${k}</div><div id=s>solid</div>`));
    if (o.off) { w.setBackgroundMaterial('none'); w.setBackgroundColor('#00000000'); } w.focus(); await W(1000); const say = n => console.log('STATE', k, n, JSON.stringify(w.getBounds()), 'max', w.isMaximized());
    say('open'); ps('shot', k + '-1open');
    const b = w.getBounds(); ps('drag', b.x + b.width - 2, b.y + 240, b.x + b.width + 98, b.y + 240); await W(500); say('pulled right edge by 100');
    ps('drag', b.x + 300, b.y + 20, b.x + 350, b.y + 60); await W(500); say('moved by 50,40');
    ps('dbl', b.x + 320, b.y + 60); await W(900); say('double click on bar'); ps('shot', k + '-2dbl'); if (w.isMaximized()) w.unmaximize(); await W(600); say('restored');
    w.focus(); ps('drag', w.getBounds().x + 250, w.getBounds().y + 22, w.getBounds().x + 330, w.getBounds().y + 90); await W(600); say('second move by 80,68'); w.focus(); ps('snap'); await W(1200); say('Windows+Left'); ps('shot', k + '-3snap'); w.maximize(); await W(700); say('maximize()'); w.unmaximize(); await W(500); w.minimize(); await W(500); w.restore(); await W(700); say('min and back'); w.destroy(); await W(400);
  }
  app.exit(0);
});
