// Not a check: shows one real notification, so the Windows build can take a picture of it. Uses a fake site.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { _electron } = require('playwright');
const S = fs.mkdtempSync(path.join(os.tmpdir(), 'toast-')) + path.sep, W = t => new Promise(r => setTimeout(r, t));
http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<p data-testid=user-message>hi</p><div id=a class=font-claude-response>hello</div>'); }).listen(8163);
(async () => {
  fs.mkdirSync(S + 'ud'); fs.writeFileSync(S + 'ud/accounts.json', JSON.stringify({ v: 2, accounts: [{ id: 'c0', service: 'claude', name: 'Work', color: '#ff8a6e' }], active: 'c0' }));
  const a = await _electron.launch({ executablePath: require('electron'), args: ['--user-data-dir=' + S + 'ud', path.join(__dirname, '..')], env: { ...process.env, DESK_HOME: 'http://localhost:8163/' } }); await W(5000);
  const set = on => a.evaluate(async ({ webContents }, on) => { const w = webContents.getAllWebContents().find(w => w.getURL().includes('8163')); await w.executeJavaScript(`document.getElementById('a').dataset.isStreaming='${on}'`); }, on);
  await a.evaluate(({ BaseWindow, Notification }) => { const w = BaseWindow.getAllWindows()[0]; w.minimize(); w.emit('blur'); const f = Notification.prototype.show; Notification.prototype.show = function () { this.on('failed', (_e, m) => console.log('TOAST failed', m)); this.on('show', () => console.log('TOAST shown')); f.call(this); }; }); a.process().stdout.on('data', d => /TOAST/.test(d) && console.log(String(d).trim()));
  await set(true); await W(3000); await set(false); await W(18000); await a.close(); process.exit(0);
})();
