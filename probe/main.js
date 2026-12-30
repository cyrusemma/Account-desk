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
  for (const born of ['plain', 'clear']) {
    const w = new BaseWindow({ x: 120, y: 80, width: 600, height: 440, ...bar, ...(born === 'clear' ? { backgroundMaterial: 'acrylic', backgroundColor: '#00000000' } : { backgroundColor: '#141210' }) }), v = new WebContentsView();
    w.contentView.addChildView(v); const fit = () => { const [a, b] = w.getContentSize(); v.setBounds({ x: 0, y: 0, width: a, height: b }); }; w.on('resize', fit); fit();
    await v.webContents.loadURL(page('body{font:30px sans-serif}#t{height:40px;background:#0003}#s{position:absolute;right:20px;bottom:20px;left:200px;top:60px;background:#fff}', `<div id=t>${born}</div><div id=s>solid</div>`));
    const see = on => { if (on) { w.setBackgroundMaterial('acrylic'); w.setBackgroundMaterial('none'); w.setBackgroundColor('#00000000'); v.setBackgroundColor('#00000000'); } else { w.setBackgroundMaterial('none'); w.setBackgroundColor('#141210'); v.setBackgroundColor('#ffd23f'); } };
    w.focus(); if (born === 'plain') { await W(900); ps('shot', born + '-0'); }
    see(true); await W(900); ps('shot', born + '-1see'); bv.webContents.focus(); back.focus(); w.moveTop(); await W(700); ps('shot', born + '-2away'); w.focus();
    see(false); await W(900); ps('shot', born + '-3solid'); see(true); await W(700); w.setBounds({ x: 60, y: 40, width: 760, height: 560 }); await W(900); ps('shot', born + '-4again'); w.maximize(); await W(900); ps('shot', born + '-5max'); w.unmaximize(); await W(700); w.minimize(); await W(600); w.restore(); await W(900); ps('shot', born + '-6back'); w.destroy(); await W(300);
  }
  app.exit(0);
});
