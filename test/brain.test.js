// Checks the brain: what counts as a topic, how folders are made, and that its dots open the right chat. Fake sites only.
const assert = require('assert'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { _electron } = require('playwright'), { topics, folders, step } = require('../brain.js'), { cleanBrief, cleanLook } = require('../lib.js');
const ROOT = path.join(__dirname, '..'), S = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-')) + path.sep, W = t => new Promise(r => setTimeout(r, t)), ok = t => console.log('ok  ', t);
{
  const t = (...l) => topics(l.map(([title, who = 'a']) => ({ title, who }))).map(t => [t.name, t.of]);
  assert.deepEqual(t(['Jollof rice card'], ['jollof rice for forty', 'b'], ['Waakye']), [['Jollof rice', [0, 1]]], 'words that come together are one topic');
  assert.deepEqual(t(['Budget 2026'], ['Budgets for 2026'], ['How to make a plan'], ['Make the best plan']).map(x => x[1]), [[0, 1]], 'plurals meet; dull words and numbers do not count');
  assert.deepEqual(t(['Glass'], ['A glas']), []); assert.deepEqual(t(['Été à Paris'], ['ÉTÉ encore']).map(x => x[1]), [[0, 1]]); assert.deepEqual(t(), []); assert.deepEqual(t(['constructor toString __proto__'], ['']), []);
  assert.ok(topics(Array.from({ length: 300 }, (_, i) => ({ title: `river${i % 90} stone${i % 70} cloud${i % 50} lamp${i % 40} boat${i % 30}`, who: 'a' }))).every((t, _i, all) => all.length <= 28 && t.of.length > 1));
  const g = 'https://chatgpt.com/g/g-p-6789ab-trip/', f = folders([{ kind: 'chat', title: 'Bus', url: g + 'c/1' }, { kind: 'project', title: 'Trip to Accra', url: g + 'project' }, { kind: 'chat', title: 'x', url: 'https://chatgpt.com/g/g-p-77-school-work/c/2' }, { kind: 'code', title: 'y', url: 'https://chatgpt.com/codex/tasks/1' }, { kind: 'chat', title: 'z', url: 'https://chatgpt.com/c/3' }], 'Codex');
  assert.deepEqual(f.map(x => [x.name, x.items.length]), [['Trip to Accra', 2], ['School work', 1], ['Codex', 1], ['Chats', 1]]);
  const n = Array.from({ length: 12 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, r: 5, w: 20, home: { x: 0, y: 0 }, lean: .01 })); for (let h = 1; h > .02; h *= .97) step(n, [{ a: n[0], b: n[1], long: 40, pull: .1 }], h, (x, y) => Math.hypot(x, y) < 150);
  assert.ok(n.every(a => Number.isFinite(a.x) && Math.hypot(a.x, a.y) < 190)); assert.ok(n.every((a, i) => n.every((b, j) => i === j || Math.hypot(a.x - b.x, a.y - b.y) > 6)), 'no two dots on one spot');
  assert.equal(cleanBrief({ items: Array.from({ length: 90 }, (_, i) => ({ title: 't' + i, url: 'https://claude.ai/chat/1234567' + i })) }, 'claude').items.length, 40); assert.deepEqual([cleanLook({}).brain, cleanLook({ brain: 1 }).brain, cleanLook({ brain: true }).brain], [false, false, true]); ok('topics, folders and layout');
}
const site = p => http.createServer((q, r) => { if (q.url.startsWith('/api')) { r.statusCode = 403; return r.end('{}'); } r.setHeader('content-type', 'text/html'); r.end('<title>Fake</title><p>hello</p>'); }).listen(p); site(8171); site(8172);
const item = (port, dir, title, i, kind = 'chat') => ({ title, kind, url: `http://localhost:${port}/${dir}/aaaaaaa${i}` });
(async () => {
  fs.mkdirSync(S + 'ud'); fs.writeFileSync(S + 'ud/accounts.json', JSON.stringify({ v: 2, active: 'c0', narrow: true, accounts: [
    { id: 'c0', service: 'claude', name: 'Work', color: '#ff5a45', brief: { at: 1, items: [item(8171, 'chat', 'Jollof rice <img src=x onerror=boom()>', 1), item(8171, 'chat', 'Poster', 2), item(8171, 'project', 'School', 3, 'project')] } },
    { id: 'c1', service: 'chatgpt', name: 'Ideas', color: '#2f9bff', brief: { at: 1, items: [item(8172, 'c', 'Jollof rice for forty', 1), item(8172, 'c', 'Songs', 2)] } }] }));
  const a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--user-data-dir=' + S + 'ud', ROOT], env: { ...process.env, DESK_HOME: 'http://localhost:8171/', DESK_HOME_CHATGPT: 'http://localhost:8172/' } }); let u;
  for (let i = 0; !u && i < 60; i++) { u = a.windows().find(w => w.url().includes('ui.html')); await W(100); } u.on('pageerror', e => { throw e; }); u.setDefaultTimeout(6000); await W(900);
  // The same small window on every computer. The slim sidebar leaves room for the folders.
  await a.evaluate(({ BaseWindow }) => BaseWindow.getAllWindows()[0].setContentSize(1000, 700)); await W(400);
  const at = t => u.evaluate(t => { const n = B.nodes.find(n => n.title === t), r = $('bcv').getBoundingClientRect(); return [r.left + (n.x - B.x) * B.z + r.width / 2, r.top + (n.y - B.y) * B.z + r.height / 2]; }, t);
  const settle = async () => { for (let i = 0; i < 80 && await u.evaluate(() => B.heat > .02); i++) await W(100); }, name = () => u.innerText('#tn'), urls = () => a.windows().map(w => w.url()).join(' ');
  await u.click('#dbtn'); await W(400); assert.equal(await u.isVisible('#brn'), false, 'the usual dashboard comes first'); assert.equal(await u.evaluate(() => B.frame), 0);
  await u.click('#dvb'); await W(300); await settle(); assert.equal(await u.isVisible('#dst'), false); assert.equal(await u.evaluate(() => s.look.brain), true);
  assert.deepEqual(await u.evaluate(() => B.nodes.map(n => n.type).sort().join()), 'account,account,chat,chat,chat,chat,chat,folder,folder,folder,topic');
  assert.ok(await u.evaluate(() => B.nodes.every(n => within(n.x, n.y) || Math.hypot(n.x - n.home.x, n.y - n.home.y) < 200)), 'everything stays inside the brain'); assert.equal(await u.locator('#brn img, #btr button img, #ddl li img').count(), 0, 'a title is only ever text'); ok('the brain grows from the titles');

  await u.mouse.click(...await at('Jollof rice')); await W(250); assert.match(await u.innerText('#ddl'), /Jollof rice[\s\S]*2 chats in 2 accounts[\s\S]*Work[\s\S]*Ideas/); await u.locator('#ddl').getByText('Clear').click(); await W(200); assert.match(await u.innerText('#ddl h2'), /Work/);
  await u.fill('#dq', 'poster'); await W(150); assert.deepEqual(await u.evaluate(() => [...lit()].map(n => n.title)), ['Poster']); await u.fill('#dq', ''); await W(100); assert.equal(await u.evaluate(() => lit()), null);
  const p = await at('Poster'); await u.mouse.move(...p); await u.mouse.down(); await u.mouse.move(p[0] + 30, p[1] - 30, { steps: 4 }); await W(100); const q = await at('Poster'); assert.ok(Math.hypot(q[0] - p[0] - 30, q[1] - p[1] + 30) < 3, 'the dot follows the mouse'); await u.mouse.up(); await W(200); assert.equal(await u.isVisible('#dash'), true, 'a drag does not open the chat');
  await u.mouse.move(...await at('School')); await u.mouse.wheel(0, -200); await W(100); assert.equal(await u.evaluate(() => B.fit), false); await u.click('#bzf'); await settle(); await u.mouse.move(5, 5);
  await u.locator('#btr summary', { hasText: 'Ideas' }).hover(); assert.ok(await u.evaluate(() => B.over?.title === 'Ideas')); assert.equal(await u.locator('#btr details details').count(), 3); ok('topics, search, dragging, zoom and folders');

  await u.mouse.click(...await at('Songs')); await W(900); assert.equal(await name(), 'Ideas'); assert.match(urls(), /8172\/c\/aaaaaaa2/); assert.equal(await u.evaluate(() => B.frame), 0, 'nothing is drawn when you are not looking');
  await u.click('#dbtn'); await W(400); assert.equal(await u.isVisible('#brn'), true, 'it remembers which view you like'); await u.locator('#btr button', { hasText: 'Jollof rice for' }).click(); await W(900); assert.match(urls(), /8172\/c\/aaaaaaa1/); ok('a dot or a row opens its chat, in its own account');

  // Windows can have animations turned off. Check both ways, whatever this computer uses.
  const less = v => a.evaluate(({ systemPreferences }, v) => { systemPreferences.getAnimationSettings = () => ({ prefersReducedMotion: v }); }, v);
  await less(true); await u.evaluate(() => desk.look({ motion: true })); await u.click('#dbtn'); await W(500); assert.ok(await u.evaluate(async () => { let n = 0; const keep = paintBrain; paintBrain = t => { n++; keep(t); }; await new Promise(r => setTimeout(r, 1200)); paintBrain = keep; return n; }) < 3, 'still when animations are off');
  await less(false); await u.evaluate(() => desk.look({ motion: true })); await W(300); const drawn = await u.evaluate(async () => { let n = 0; const keep = paintBrain; paintBrain = t => { n++; keep(t); }; await new Promise(r => setTimeout(r, 2000)); paintBrain = keep; return n; }); assert.ok(drawn > 5 && drawn < 80, 'at most about 30 pictures a second, drew ' + drawn); await u.click('#dva'); await W(200); assert.equal(await u.isVisible('#dst'), true); ok('light on the computer'); 
  await a.close(); process.exit();
})().catch(e => { console.error(e); process.exit(1); });
