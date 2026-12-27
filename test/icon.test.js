// Checks the taskbar icon and that unused accounts are put to sleep, against a fake site. No real account is touched.
const assert = require('assert'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { _electron } = require('playwright'), { cleanLook } = require('../lib.js'), { portrait } = require('../mark.js');
const ROOT = path.join(__dirname, '..'), S = fs.mkdtempSync(path.join(os.tmpdir(), 'icon-')) + path.sep, W = t => new Promise(r => setTimeout(r, t)), ok = t => console.log('ok  ', t);
assert.deepEqual([undefined, 0, 120, 7].map(nap => cleanLook({ nap }).nap), [30, 0, 120, 30]); assert.equal(cleanLook({}).face, true);
const ico = fs.readFileSync(path.join(ROOT, 'build/icon.ico')); assert.ok(ico.readUInt16LE(4) >= 7 && ico.length < 400000); for (const f of ['mark.js', 'face.js']) assert.ok(require('../package.json').build.files.includes(f)); assert.ok(portrait('#7cc6ff').includes('#7cc6ff'));
const srv = http.createServer((q, r) => { if (q.url.startsWith('/api')) { r.statusCode = 403; return r.end('{}'); } r.setHeader('content-type', 'text/html'); r.end(`<title>Fake</title><p data-testid=user-message>hi</p><div id=a class=font-claude-response>hello</div><textarea id=t style="height:60px"></textarea>`); }).listen(8143);
(async () => {
  fs.mkdirSync(S + 'ud'); fs.writeFileSync(S + 'ud/accounts.json', JSON.stringify({ v: 2, accounts: ['#ff5a45', '#2f9bff', '#8fe0c0'].map((color, i) => ({ id: 'c' + i, service: 'claude', name: 'ABC'[i], color })), active: 'c0' }));
  const a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--user-data-dir=' + S + 'ud', ROOT], env: { ...process.env, DESK_HOME: 'http://localhost:8143/', DESK_NAP: '100' } }); let u;
  for (let i = 0; !u && i < 60; i++) { u = a.windows().find(w => w.url().includes('ui.html')); await W(100); } u.on('pageerror', e => { throw e; }); await W(600);
  // Write down what the taskbar is shown: the colour in the middle of the icon, and the words of the badge.
  await a.evaluate(({ BaseWindow }) => { const w = BaseWindow.getAllWindows()[0]; global.seen = []; global.badge = null; const real = w.setIcon.bind(w); w.setIcon = i => { const { width: n } = i.getSize(), b = i.toBitmap(), p = (Math.round(n * .66) * n + Math.round(n * .4)) * 4; seen.push({ n, rgb: [b[p + 2], b[p + 1], b[p]], pic: i.toDataURL() }); real(i); }; w.setOverlayIcon = (i, t) => { global.badge = { on: !!i && !i.isEmpty(), t }; }; });
  const got = () => a.evaluate(() => ({ seen, badge })), near = (x, y) => x.every((v, i) => Math.abs(v - y[i]) < 60);
  const inside = (id, code) => a.evaluate(async ({ webContents, session }, [id, code]) => { const ses = session.fromPartition('persist:' + id), w = webContents.getAllWebContents().find(w => w.session === ses); return w ? w.executeJavaScript(code) : null; }, [id, code]);
  const awake = () => u.evaluate(() => s.open.map(o => o.id).sort().join());
  await u.evaluate(() => desk.look({ nap: 0, motion: true })); await u.evaluate(() => desk.go('c1')); await W(900); let g = await got();
  assert.ok(near(g.seen.at(-1).rgb, [0x2f, 0x9b, 0xff]), 'blue for the blue account ' + g.seen.at(-1).rgb); assert.deepEqual(g.badge, { on: true, t: 'B' }); assert.ok(g.seen.at(-1).n >= 32);
  await u.evaluate(() => desk.go('c0')); await W(900); g = await got(); assert.ok(near(g.seen.at(-1).rgb, [0xff, 0x5a, 0x45]), 'red for the red account ' + g.seen.at(-1).rgb);
  const still = g.seen.length; await W(4500); assert.equal((await got()).seen.length, still, 'nothing is redrawn while nothing happens'); ok('the icon wears the colour of the open account, and then rests');
  await inside('c1', `document.getElementById('a').dataset.isStreaming='true'`); await W(6500); g = await got(); assert.ok(new Set(g.seen.slice(still).map(x => x.pic)).size >= 2 || await u.evaluate(() => s.calm), 'it looks around while one is writing');
  await inside('c1', `document.getElementById('a').dataset.isStreaming='false'`); await W(6500); assert.equal((await got()).badge.t, '1 answer ready'); ok('it looks around while an answer is written, and counts the ones that are ready');
  await u.evaluate(() => desk.dashboard()); await W(600); assert.ok(near((await got()).seen.at(-1).rgb, [0xff, 0xd2, 0x3f])); await u.evaluate(() => desk.go('c1')); await W(400);

  // Three open: c1 on screen, c0 with something typed in it, c2 with nothing. Only c2 may go to sleep.
  await u.evaluate(() => desk.go('c2', undefined)); await W(900); await inside('c2', `location.href='/chat/12345678?x=1'`); await inside('c0', `document.getElementById('t').value='half typed'`); await W(1500); await u.evaluate(() => desk.go('c1')); await W(500);
  assert.equal(await awake(), 'c0,c1,c2'); await W(3800); assert.equal(await awake(), 'c0,c1,c2', 'never means never');
  await u.evaluate(() => desk.look({ nap: 30 })); await W(4500); assert.equal(await awake(), 'c0,c1', 'only the empty, unused one sleeps'); assert.equal(await inside('c0', `document.getElementById('t').value`), 'half typed');
  await u.evaluate(() => desk.go('c2')); await W(900); assert.match(await inside('c2', 'location.href'), /chat\/12345678\?x=1$/, 'wakes where you left it'); ok('unused accounts sleep, and wake where you left them. Typed text keeps one awake');
  await a.close(); srv.close(); fs.rmSync(S, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); console.log('All icon checks passed'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
