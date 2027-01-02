// The brain view: a 3D brain that floats, with your accounts inside it. The shape and its parts are in brain3d.js.
// Each part does a job, and each job belongs to one of your accounts, whose colour the part takes. Inside sit the account's folders and chats.
// Chats about the same thing meet at a topic, so a line can cross from one part of the brain to another.
// Only titles are used. Nothing is opened, read or sent to draw it.
// setupBrain() runs once. brain() runs after every change, and grows the picture from where it already is.

// Words that say nothing about a subject.
const DULL = new Set(('the and for with from about into over your you our their his her its this that these those what when where which who why how can could should would will was were are is be been has have had not but out off all any some more most best better new old next last first one two three ' +
  'help make making made create creating build building write writing using use used get getting find fix fixing add adding set setup change update review check explain question questions chat conversation untitled code project task test guide idea ideas plan list tips way ways example examples ' +
  'les des une pour avec dans sur est que qui der die das und mit für ein eine los las una para con por del').split(' '));
const words = t => (t.match(/[\p{L}\p{N}]+/gu) || []).map(w => [w, w.toLowerCase().replace(/(?<=\p{L}{3}[^s\P{L}])s$/u, '')]).filter(([, k]) => k.length > 2 && !/^\d+$/.test(k) && !DULL.has(k));

// Finds what the chats share. Each note is { title, who }; each topic is { name, of } with the places of its chats in the list.
function topics(notes, most = 28, each = 3) {
  const seen = new Map();
  notes.forEach((n, i) => words(n.title).forEach(([w, k], at) => {
    const t = seen.get(k) || seen.set(k, { of: new Set(), forms: new Map(), at }).get(k);
    t.of.add(i); t.forms.set(w, (t.forms.get(w) || 0) + 1);
  }));
  // Words that always come together, like "light" and "soup", are one topic.
  const sets = new Map();
  for (const t of seen.values()) {
    if (t.of.size < 2) continue;
    const key = [...t.of].join(), name = [...t.forms].sort((a, b) => b[1] - a[1])[0][0], was = sets.get(key);
    was ? was.parts.push([t.at, name]) : sets.set(key, { of: [...t.of], parts: [[t.at, name]] });
  }
  const score = t => t.of.length + 1.5 * (new Set(t.of.map(i => notes[i].who)).size - 1) + t.parts.length / 10;
  const used = notes.map(() => 0), out = [];
  for (const t of [...sets.values()].sort((a, b) => score(b) - score(a))) {
    const of = t.of.filter(i => used[i] < each);
    if (of.length < 2) continue;
    of.forEach(i => used[i]++);
    const name = t.parts.sort((a, b) => a[0] - b[0]).slice(0, 3).map(p => p[1]).join(' ');
    out.push({ name: name[0].toUpperCase() + name.slice(1), of });
    if (out.length === most) break;
  }
  return out;
}

// One small step of the layout, in three directions: everything pushes apart, lines pull together, and each dot leans towards its home.
// "heat" falls as it settles. "wall" says whether a dot may be where it is.
function step(nodes, lines, heat, wall = () => true) {
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    a.vx += (a.home.x - a.x) * a.lean * heat; a.vy += (a.home.y - a.y) * a.lean * heat; a.vz += (a.home.z - a.z) * a.lean * heat;
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j]; let dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z, d = dx * dx + dy * dy + dz * dz;
      if (d > 40000) continue;
      if (d < 1) { dx = (i % 7) - 3 || 1; dy = (j % 5) - 2 || 1; dz = (i + j) % 3 - 1; d = 4; }
      const near = a.r + b.r + 9, f = heat * a.w * b.w / d + (d < near * near ? .08 : 0);
      a.vx += dx * f / a.w; a.vy += dy * f / a.w; a.vz += dz * f / a.w; b.vx -= dx * f / b.w; b.vy -= dy * f / b.w; b.vz -= dz * f / b.w;
    }
  }
  for (const l of lines) {
    const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, dz = l.b.z - l.a.z, d = Math.hypot(dx, dy, dz) || 1, f = (d - l.long) / d * l.pull * heat, k = l.b.w / (l.a.w + l.b.w), q = k - 1;
    l.a.vx += dx * f * k; l.a.vy += dy * f * k; l.a.vz += dz * f * k; l.b.vx += dx * f * q; l.b.vy += dy * f * q; l.b.vz += dz * f * q;
  }
  for (const n of nodes) {
    n.vx *= .62; n.vy *= .62; n.vz *= .62; const v = Math.hypot(n.vx, n.vy, n.vz), c = v > 40 ? 40 / v : 1; n.x += n.vx * c; n.y += n.vy * c; n.z += n.vz * c;
    if (!wall(n.x, n.y, n.z, n)) { n.x += (n.home.x - n.x) * .07; n.y += (n.home.y - n.y) * .07; n.z += (n.home.z - n.z) * .07; }
  }
}

// The folders of one account: its projects, its coding sessions, and everything else. ChatGPT keeps a project's chats at the project's own address.
function folders(items, code) {
  const out = new Map(), into = (key, name, i) => (out.get(key) || out.set(key, { key, name, items: [] }).get(key)).items.push(i), slug = u => u.match(/\/g\/(g-p-[\w-]+)\//)?.[1];
  const named = new Map(items.filter(i => i.kind === 'project' && slug(i.url)).map(i => [slug(i.url), i.title]));
  for (const i of items) {
    const p = slug(i.url);
    if (p) into(p, named.get(p) || p.replace(/^g-p-[0-9a-f]+-?/, '').replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()) || 'Project', i);
    else if (i.kind === 'project') into('project', 'Projects', i); else if (i.kind === 'code') into('code', code || 'Code', i); else into('chat', 'Chats', i);
  }
  return [...out.values()];
}

const B = { nodes: [], lines: [], key: '', heat: 0, yaw: -1, pitch: .16, x: 0, y: 0, z: 1, fit: true, over: null, part: null, topic: '', words: [], bound: null, S: 1, K: 250, homes: [], jobs: {}, tags: [], shut: new Map(), frame: 0, grab: null, rest: 0, sent: null, side: 'folders', agent: '', sect: 'can', chats: [], base: null, fly: 0, draft: '', kind: 'can' };
const PAPER = '#eaf1f8', OWN = { link: '#dfe8f2', route: '#ffdf8a', keep: '#9ff0d0', guard: '#ff7b7b', pulse: '#aebccb' }, calmNow = () => !document.body.classList.contains('motion');
const showing = () => s?.dash && s.look.brain;
const dot = (id, make) => Object.assign(B.nodes.find(n => n.id === id) || { vx: 0, vy: 0, vz: 0, ...make() }, { id });
const partOf = id => id[0] === 'p' && PARTS.find(p => 'p' + p.id === id), owner = p => s.accounts.find(a => a.id === B.jobs[p.id]);
const mid3 = (id, side = 1, deep = 1) => { const m = Shape.mid[id + side] || [0, 0, 0]; return { x: m[0] * B.K * deep, y: m[1] * B.K * deep, z: m[2] * B.K * deep }; };
// Each account lives in the part whose job it does, the first on the left side, the next on the right, and so on.
function homes() {
  const took = new Set();
  return s.accounts.map((a, i) => {
    const mine = JOBS.filter(p => B.jobs[p.id] === a.id), all = [...mine, ...JOBS.slice(i % 7), ...JOBS];
    for (const side of [i % 2 ? -1 : 1, i % 2 ? 1 : -1]) for (const p of all) if (!took.has(p.id + side)) { took.add(p.id + side); return mid3(p.id, side, .74); }
    return mid3(JOBS[i % 7].id, 1, .4);
  });
}
// Inside the brain, and for everything but a topic, inside its own account's part of it.
const within = (x, y, z, n) => { const k = B.K; if ((x / (.6 * k)) ** 2 + ((y - .1 * k) / (.52 * k)) ** 2 + (z / (.82 * k)) ** 2 > 1) return false; if (!n?.a) return true; const own = Math.hypot(n.home.x - x, n.home.y - y, n.home.z - z); return B.homes.every(h => Math.hypot(h.x - x, h.y - y, h.z - z) >= own - 6); };

function brain() {
  if (!showing()) { cancelAnimationFrame(B.frame); B.frame = 0; B.key = ''; B.fit = true; B.base = null; B.agent = ''; B.over = B.part = B.sent = B.bound = null; return; }
  if (!Shape.at) { Shape.load().then(brain); return; }
  if (B.base) { Object.assign(B, B.base); B.base = null; }
  const chats = [];
  const tree = s.accounts.map(a => { const urls = new Set(), items = []; for (const i of [...a.brief.items, a.last]) if (i && !urls.has(i.url)) { urls.add(i.url); items.push({ kind: 'chat', ...i }); } return { a, folders: folders(items, s.services[a.service].code) }; });
  for (const t of tree) for (const f of t.folders) for (const i of f.items) chats.push({ ...i, a: t.a, who: t.a.id, folder: f });
  B.jobs = crew(s.accounts, s.jobs); B.chats = chats;
  const about = topics(chats), key = JSON.stringify([s.accounts.map(a => a.id), B.jobs, chats.map(c => [c.who, c.folder.key, c.url, c.title]), about]), grown = key !== B.key, first = !B.key;
  B.key = key;
  if (grown) { B.S = Math.cbrt(Math.max(1, chats.length / 40)); B.K = 250 * B.S; B.homes = homes(); }
  const nodes = [], lines = [], hubs = {}, dots = [];
  s.accounts.forEach((a, i) => { const n = dot('a' + a.id, () => ({ ...B.homes[i] })); nodes.push(hubs[a.id] = Object.assign(n, { type: 'account', a, title: a.label, color: a.color, r: 23, w: 30, home: B.homes[i], lean: .3 })); });
  for (const { a, folders } of tree) for (const [i, f] of folders.entries()) {
    const h = hubs[a.id], color = shade(a.color, i), n = dot('f' + a.id + f.key, () => ({ x: h.x + Math.cos(i * 2.1) * 20, y: h.y + Math.sin(i * 2.1) * 20, z: h.z + (i % 3 - 1) * 20 })), of = [];
    nodes.push(Object.assign(n, { type: 'folder', a, title: f.name, of, color, r: 9, w: 34, home: h.home, lean: .03 })); lines.push({ a: h, b: n, long: 62, pull: .2, color, wide: 2 }); f.node = n;
    f.items.forEach((c, k) => { const d = dot('c' + a.id + c.url, () => ({ x: n.x + Math.cos(k * 2.4) * 16, y: n.y + Math.sin(k * 2.4) * 16, z: n.z + (k % 5 - 2) * 9 })); nodes.push(Object.assign(d, { type: 'chat', a, url: c.url, kind: c.kind, title: c.title, color, r: 4.6, w: 20, home: h.home, lean: .012 })); lines.push({ a: n, b: d, long: 46, pull: .11, color }); of.push(d); dots.push(d); });
  }
  for (const t of about) {
    const of = t.of.map(i => dots[i]), mid = { x: 0, y: 0, z: 0 }; for (const d of of) for (const k of 'xyz') mid[k] += d.home[k] / of.length;
    const n = dot('t' + t.name.toLowerCase(), () => ({ ...mid }));
    nodes.push(Object.assign(n, { type: 'topic', title: t.name, of, color: PAPER, r: 4.5 + Math.min(5, of.length * .6), w: 24, home: mid, lean: .012 })); for (const d of of) lines.push({ a: n, b: d, long: 60, pull: .02, color: d.color, topic: true });
  }
  Object.assign(B, { nodes, lines });
  if (B.topic && !partOf(B.topic) && !nodes.some(n => n.id === B.topic)) B.topic = '';
  $('bno').hidden = chats.length > 0 || !!B.agent;
  $('bcv').setAttribute('aria-label', `A 3D brain. Each of its parts has a job, done by one of your ${s.accounts.length} accounts. It holds ${chats.length} chats, joined by ${about.length} topics. The same parts and chats are in the lists beside it.`);
  const held = document.activeElement?.closest?.('.bacc')?.dataset.id; const were = new Map([...$('bac').children].map(b => [b.dataset.id, b.style.cssText])); // they stay where they were until the next picture
  $('bac').replaceChildren(...s.accounts.map(a => {
    const b = el('button', 'bacc ' + state(a)), k = badge(a), st = state(a);
    b.style.cssText = were.get(a.id) || 'opacity: 0'; b.style.setProperty('--a', a.color); b.dataset.id = a.id; b.setAttribute('aria-pressed', !B.topic && a.id === chosen); b.setAttribute('aria-label', a.label + (st === 'busy' ? ', writing an answer' : st === 'done' ? ', answer ready' : ''));
    b.append(k, el('b', '', a.label)); b.onclick = () => a.id === chosen && !B.topic ? desk.go(a.id) : pick(a.id); return b;
  }));
  if (held) $('bac').querySelector(`[data-id="${held}"]`)?.focus();
  if (grown) shelves(tree);
  organs(); $('bac').hidden = !!B.agent;
  if (grown) { B.heat = first ? 1 : Math.max(B.heat, .5); if (calmNow()) { for (let h = 1; h > .02; h *= .95) step(nodes, lines, h, within); B.heat = 0; } else if (first) for (let i = 0; i < 6; i++) step(nodes, lines, 1, within); if (B.fit && !B.agent) frameAll(1); }
  if (B.agent) { B.base = { nodes, lines }; B.heat = 0; branch(); }
  wake();
}
// The folders of one account are neighbours in colour, so you can tell them apart and still see whose they are.
const shade = (c, i) => i % 5 ? `oklch(from ${c} l c calc(h + ${[0, 34, -34, 62, -62][i % 5]}))` : c;
const point = (e, on, off) => { e.onpointerenter = e.onfocus = () => { on(); wake(); }; e.onpointerleave = e.onblur = () => { off(); wake(); }; return e; };
// The same brain as folders you can open and close. Pointing at a row lights its dot.
function shelves(tree) {
  const lit = (e, n) => point(e, () => { B.over = n; }, () => { if (B.over === n) B.over = null; });
  const fold = (id, n, open, face, inner) => { const d = el('details'), m = lit(el('summary'), n); m.style.setProperty('--a', n.color); m.append(...face); d.open = B.shut.has(id) ? !B.shut.get(id) : open; d.ontoggle = () => B.shut.set(id, !d.open); d.append(m, ...inner); return d; };
  $('btf').replaceChildren(...tree.map(({ a, folders }) => fold('a' + a.id, B.nodes.find(n => n.id === 'a' + a.id), true, [badge(a), el('b', '', a.label)], folders.length ? folders.map(f => fold(f.node.id, f.node, a.id === chosen, [el('i', 'dir'), el('span', '', f.name), el('small', '', f.items.length)], f.node.of.map(d => { const b = lit(el('button', '', d.title), d); b.style.setProperty('--a', d.color); b.title = d.title; b.onclick = () => desk.open(a.id, d.url); return b; }))) : [el('p', 'none', 'Nothing here yet. Open it once.')])));
}
// The parts of the brain as a list. Pointing at one lights it up.
function organs() {
  for (const [k, e] of [['folders', 'f'], ['parts', 'p'], ['agents', 'g']]) { $('bs' + e).setAttribute('aria-pressed', B.side === k); $('bt' + e).hidden = B.side !== k; }
  if (B.side === 'agents') return roster(); if (B.side !== 'parts') return;
  const held = document.activeElement?.dataset?.part, tint = paints();
  $('btp').replaceChildren(...PARTS.map(p => { const a = owner(p), b = point(el('button'), () => { B.part = p; }, () => { if (B.part === p) B.part = null; }); b.dataset.part = p.id; b.style.setProperty('--a', tint[p.n]); b.setAttribute('aria-pressed', B.topic === 'p' + p.id); b.append(el('i'), el('b', '', p.job || p.does), el('span', '', p.name + (a ? ', ' + a.label : ''))); b.onclick = () => select(p); return b; }));
  if (held) $('btp').querySelector(`[data-part="${held}"]`)?.focus();
}
function pick(id) { B.topic = ''; openAgent(''); choose(id); }
function select(p) { openAgent(''); B.topic = B.topic === 'p' + p.id ? '' : 'p' + p.id; B.rest = performance.now() + 6000; if (B.topic) front(p); choose(chosen); }
// Turns the brain the short way round until the part is in front.
function front(p) { const m = Shape.mid[p.id + 1]; if (p.job) B.aim = { yaw: -Math.atan2(Math.abs(m[0]) + .12, m[2]), pitch: Math.max(-.5, Math.min(.7, m[1] * .8)) }; }
// The chosen topic, folder or part takes the place of the chosen account in the panel on the right.
function subject() {
  if (B.agent) return sheet();
  const p = partOf(B.topic), n = B.nodes.find(n => n.id === B.topic), h = el('header'), t = el('div'), body = el('div', 'body'), b = el('button', 'pri', 'Clear');
  if (p) {
    const a = owner(p); t.append(el('h2', '', p.job || p.does), el('p', '', p.name)); h.append(t); body.append(el('h3', '', 'In your head'), el('p', 'work', p.head), el('h3', '', 'In Account Desk'), el('p', 'work', p.here));
    if (p.job && a) {
      const l = el('label', 'who', 'Who does this'), q = el('select'); q.append(...s.accounts.filter(a => a.service !== 'other').map(a => { const o = el('option', '', a.label); o.value = a.id; return o; })); q.value = a.id; q.onchange = () => desk.job(p.id, q.value); l.append(q); body.append(l);
      b.textContent = `Ask the ${p.job}`; b.onclick = () => { $('dqt').value = a.id; $('dq').focus(); };
    } else b.onclick = () => pick(chosen);
    const live = AGENTS.filter(g => g.part === p.id); if (live.length) body.append(el('h3', '', live.length === 1 ? 'The agent here' : 'The agents here'), ...live.map(g => { const q = el('button', 'goag', g.name); q.onclick = () => showAgent(g.id); return q; }));
    $('ddl').style.setProperty('--a', a?.color || OWN[p.id]); $('ddl').replaceChildren(h, body, b); return true;
  }
  if (!n) return false;
  const ul = el('ul'), all = new Set(n.of.map(d => d.a.id)).size;
  t.append(el('h2', '', n.title), el('p', '', `${n.of.length} ${n.of.length === 1 ? 'chat' : 'chats'} in ${n.type === 'folder' ? n.a.label : `${all} ${all === 1 ? 'account' : 'accounts'}`}`)); h.append(t);
  ul.append(...n.of.map(d => { const li = el('li', 'has'), x = el('button'), k = badge(d.a), w = el('span', 't'); k.style.setProperty('--a', d.a.color); w.append(el('b', '', d.title), el('span', '', d.a.label)); x.append(k, w); x.title = d.title; x.onclick = () => desk.open(d.a.id, d.url); li.append(x); return li; }));
  body.append(ul); b.onclick = () => pick(chosen); $('ddl').replaceChildren(h, body, b); return true;
}
// An agent has its own small brain: fly into its part and its job sheet grows out of it as folders.
const agentNow = () => AGENTS.find(g => g.id === B.agent);
const mineOf = g => { const words = new Set((g.words || PARTS.find(p => p.id === g.part).words || '').split(' ')); return B.chats.filter(c => (c.title.toLowerCase().match(/[\p{L}]+/gu) || []).some(w => words.has(w))).slice(0, 7); };
// Every line of a sheet: { t: the words, own: you wrote it, url, a: the account of a chat }.
const linesOf = (g, k) => k === 'work' ? mineOf(g).map(c => ({ t: c.title, url: c.url, a: c.a })) : k === 'from' ? g.from.map(([t, url]) => ({ t, url })) : [...g[k].map(t => ({ t })), ...(s.agents?.[g.id]?.[k] || []).map(t => ({ t, own: true }))];
function openAgent(id) { if (K.open && K.open !== id) { K.open = K.err = ''; workPage(); } if (B.agent === id) return; B.agent = id; B.sect = 'can'; B.draft = ''; B.over = B.part = null; B.fit = true; B.fly = performance.now() + 1400; if (!id && B.base) { Object.assign(B, B.base); B.base = null; } if (!id) B.aim = { yaw: -1, pitch: .16 }; }
function showAgent(id) { B.topic = ''; openAgent(id); B.side = 'agents'; if (Shape.at) front(PARTS.find(p => p.id === agentNow().part)); choose(chosen); }
function section(k) { B.sect = k; choose(chosen); $('ddl').querySelector(`[data-sect="${k}"]`)?.scrollIntoView({ block: 'nearest' }); }
// Lays the sheet out flat to you, around the middle of the agent's part. The open folder is on the right with its lines under each other.
function branch() {
  const g = agentNow(), p = PARTS.find(p => p.id === g.part), m = Shape.mid[p.id + 1], yaw = p.job ? -Math.atan2(Math.abs(m[0]) + .12, m[2]) : -1, pitch = p.job ? Math.max(-.5, Math.min(.7, m[1] * .8)) : .16, spot = B.spot = mid3(p.id, 1, .8), tone = owner(p)?.color || OWN[p.id], nodes = [], lines = [];
  // From flat (right, up, towards you) back to the brain's own directions: the turn of Shape.turn, undone.
  const place = (X, Y, Z = 0) => { const a = Math.cos(yaw), b = Math.sin(yaw), d = Math.cos(pitch), e = Math.sin(pitch), y = Y * d + Z * e, q = Z * d - Y * e; return { x: spot.x + (X * a - q * b) * B.K, y: spot.y + y * B.K, z: spot.z + (X * b + q * a) * B.K }; };
  const hub = { id: 'g' + g.id, type: 'folder', core: true, title: g.name, color: tone, r: 9, ...place(-.13, 0, .04) }; nodes.push(hub);
  const shown = SHEET.map(([k, title, color]) => ({ k, title, color, list: linesOf(g, k) })).filter(f => f.list.length || f.k === B.sect), at = Math.max(0, shown.findIndex(f => f.k === B.sect)), n = shown.length;
  shown.forEach((f, i) => {
    const open = i === at, turn = ((i - at + n) % n) / n * Math.PI * 2, X = open ? .0 : -.13 + Math.cos(turn) * .17, Y = open ? 0 : Math.sin(turn) * .25, dir = { id: 'g' + g.id + f.k, type: 'folder', sect: f.k, title: f.title, color: f.color, r: 5.5, of: f.list, ...place(X, Y, open ? .05 : 0) };
    nodes.push(dir); lines.push({ a: hub, b: dir, color: f.color, wide: 1 });
    f.list.forEach((l, j) => { const c = f.list.length, k = j - (c - 1) / 2, b = Math.atan2(Y, X + .13) + k * .3, q = open ? place(.19 + (Math.abs(k) < 1 ? .015 : 0), -k * Math.min(.082, .62 / c), .05) : place(X + Math.cos(b) * .1, Y + Math.sin(b) * .1, (j % 3 - 1) * .05); const leaf = { id: dir.id + j, type: 'rule', sect: f.k, title: l.t, url: l.url, a: l.a, own: l.own, color: l.a?.color || f.color, r: 2.6, ...q }; nodes.push(leaf); lines.push({ a: dir, b: leaf, color: f.color }); });
  });
  Object.assign(B, { nodes, lines });
}
// The list of agents. The open one shows its folders.
function roster() {
  const held = document.activeElement?.dataset?.agent;
  $('btg').replaceChildren(...AGENTS.flatMap(g => {
    const p = PARTS.find(p => p.id === g.part), a = owner(p), b = point(el('button'), () => { if (!B.agent) B.part = p; }, () => { if (B.part === p) B.part = null; }), on = g.id === B.agent;
    b.dataset.agent = g.id; b.style.setProperty('--a', a?.color || OWN[p.id]); b.setAttribute('aria-expanded', on); b.append(el('i'), el('b', '', g.name), el('span', '', g.role)); b.onclick = () => on ? pick(chosen) : showAgent(g.id);
    return [b, ...(on ? SHEET.map(([k, title, color]) => { const q = el('button', 'sub'); q.style.setProperty('--a', color); q.setAttribute('aria-pressed', B.sect === k); q.append(el('i', 'dir'), el('b', '', title), el('small', '', linesOf(g, k).length)); q.onclick = () => section(k); return q; }) : [])];
  }));
  if (held) $('btg').querySelector(`[data-agent="${held}"]`)?.focus({ preventScroll: true });
  if (B.agent && B.shown !== B.agent) $('btg').scrollTop = $('btg').querySelector('[aria-expanded=true]').offsetTop - $('btg').offsetTop - 4; B.shown = B.agent;
}
// The job sheet in the panel on the right, with a place to add your own lines.
function sheet() {
  const g = agentNow(), p = PARTS.find(p => p.id === g.part), a = owner(p), box = $('ddl'), same = box.dataset.agent === g.id, was = same ? box.querySelector('.body')?.scrollTop || 0 : 0, typing = same && document.activeElement?.id === 'agt';
  const h = el('header'), t = el('div'), body = el('div', 'body'), back = el('button', 'pri', 'Back to the brain'); t.append(el('h2', '', g.name), el('p', '', p.name + (a ? ', ' + a.label : ''))); h.append(t); back.onclick = () => pick(chosen);
  body.append(el('p', 'work', g.role)); if (g.works) body.append(jobButton(g)); else body.append(el('p', 'soon', p.job === g.name ? `Today: ask it a question and ${a ? a.label : 'an account'} answers after you press Enter. Working by itself is not built yet.` : 'This is its job sheet. The agent itself is not built yet.'));
  for (const [k, title, color] of SHEET) {
    const list = linesOf(g, k), ul = el('ul', 'lines'), head = el('h3', '', title); head.dataset.sect = k; ul.style.setProperty('--a', color); if (!list.length) continue;
    ul.append(...list.map(l => { const li = el('li', l.own ? 'own' : ''); if (l.url) { const b = el('button', '', l.t); b.title = l.a ? l.t : l.url; b.onclick = () => l.a ? desk.open(l.a.id, l.url) : desk.source(l.url); li.append(b); } else li.append(el('span', '', l.t)); if (l.own) { const x = el('button', 'drop', '×'); x.setAttribute('aria-label', 'Remove: ' + l.t); x.onclick = () => { const now = s.agents[g.id]; desk.agent(g.id, { ...now, [k]: now[k].filter(v => v !== l.t) }); }; li.append(x); } return li; }));
    body.append(head, ul);
    if (k === 'not') { const all = el('ul', 'lines'); all.style.setProperty('--a', color); all.append(...NEVER.map(v => { const li = el('li'); li.append(el('span', '', v)); return li; })); body.append(el('h3', '', 'No agent may'), all, el('h3', '', 'How it should work'), el('p', 'work', g.knows)); }
  }
  const f = el('form', 'addl'), q = el('select'), i = el('input'), b = el('button', '', 'Add'); q.append(...SHEET.slice(0, 3).map(([k, v]) => { const o = el('option', '', v); o.value = k; return o; })); q.value = B.kind; q.onchange = () => { B.kind = q.value; }; q.setAttribute('aria-label', 'Where your line goes'); i.id = 'agt'; i.maxLength = 140; i.placeholder = 'For example: keep my posts short'; i.setAttribute('aria-label', 'Your own line'); i.value = B.draft; i.oninput = () => { B.draft = i.value; };
  f.onsubmit = e => { e.preventDefault(); const v = i.value.trim(), now = s.agents?.[g.id] || {}; if (!v) return; B.draft = ''; i.value = ''; B.sect = q.value; desk.agent(g.id, { ...now, [q.value]: [...(now[q.value] || []), v] }); };
  f.append(i, q, b); body.append(el('h3', '', 'Add your own line'), f, el('p', 'soon', 'Your lines are added to its instructions. They cannot take away what it must not do.'));
  box.style.setProperty('--a', a?.color || OWN[p.id]); box.dataset.agent = g.id; box.replaceChildren(h, body, back); body.scrollTop = was; if (typing) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } return true;
}
// What is lit: the dots that fit the words in the box, or the one under the mouse, or the chosen topic, each with what it touches.
function lit() {
  if (B.agent) { const n = B.over; if (!n) return null; const on = new Set([n]); for (const l of B.lines) { if (l.a === n) on.add(l.b); if (l.b === n) on.add(l.a); } return on; }
  if (B.words.length) { const hit = B.nodes.filter(n => B.words.every(w => (n.title + ' ' + (n.a?.label || '')).toLowerCase().includes(w))); if (hit.length || !B.bound) return new Set(hit); }
  const p = B.part || B.bound || partOf(B.topic), a = p && owner(p), n = B.over || (p ? B.nodes.find(n => n.id === 'a' + a?.id) : B.nodes.find(n => n.id === B.topic));
  if (!n) return p ? new Set() : null;
  const on = new Set([n]); if (n.type === 'account') { for (const m of B.nodes) if (m.a === n.a) on.add(m); return on; }
  for (const l of B.lines) { if (l.a === n) on.add(l.b); if (l.b === n) on.add(l.a); }
  return on;
}
// "part" is where the question in the box would go. It lights up when the words are no chat's name.
function seek(list, part = null) { if (list.join() === B.words.join() && part === B.bound) return; B.words = list; B.bound = part; wake(); }

// Where messages are moving right now. Every road is real: an account that is writing, a message that Talk carries, or a question you just sent.
function roads() {
  const hub = id => B.nodes.find(n => n.id === 'a' + id), out = [], t = s.talk, mid = mid3('route', 1, 1); mid.x = 0;
  const via = { ...mid3('link'), x: 0 };
  if (t && ['typing', 'typed', 'writing'].includes(t.phase)) {
    const to = hub(t.chain[t.log.length % t.chain.length]), last = t.log.at(-1), from = last && hub(last.id);
    if (to) out.push({ a: from || mid, by: from ? via : null, b: to, color: from?.color || PAPER, wait: t.phase === 'typed', say: t.phase === 'typed' ? `A message is waiting in ${to.title}. Press Enter there to send it.` : from ? `${from.title}’s answer is going to ${to.title}.` : `Your question is going to ${to.title}.` });
  }
  for (const a of s.accounts) if (state(a) === 'busy') { const h = hub(a.id), c = a.last && B.nodes.find(n => n.id === 'c' + a.id + a.last.url); if (!h) continue; if (!out.some(r => r.b === h)) out.push({ a: mid, b: h, color: a.color, say: `${a.label} is writing.` }); if (c) out.push({ a: h, b: c, color: a.color }); }
  if (B.sent) { const h = hub(B.sent.id); if (h) out.push({ a: mid, b: h, color: PAPER, once: B.sent.t, say: `${B.sent.part ? 'The ' + B.sent.part.job + ': y' : 'Y'}our question is going to ${h.title}.` }); }
  return out;
}

const cam = () => { const c = $('bcv'), t = performance.now(); return { yaw: B.yaw, pitch: B.pitch, x: B.x, y: B.y, z: B.z, K: B.K, up: calmNow() ? 0 : Math.sin(t / 1500) * .022 * B.K, w: c.clientWidth, h: c.clientHeight }; };
function frameAll(k) {
  const c = $('bcv'), w = c.clientWidth, h = c.clientHeight; if (!w) return;
  const z = Math.max(.1, Math.min(w / 2.25, h / 1.92)) / B.K; if (!B.agent) { B.z += (z - B.z) * k; B.x -= B.x * k; B.y -= (B.y + h * .025) * k; return; }
  // Close to one agent: its part of the brain comes to the middle.
  B.z += (z * 2.2 - B.z) * k; const q = Shape.turn({ ...cam(), x: 0, y: 0, up: 0 })(B.spot.x, B.spot.y, B.spot.z); B.x += (w / 2 - q.x - B.x) * k; B.y += (h / 2 - q.y - B.y) * k;
}
function zoom(by, x = $('bcv').clientWidth / 2, y = $('bcv').clientHeight / 2) { const c = $('bcv'), z = Math.max(.25 * c.clientHeight / B.K / 2, Math.min(3.5 * c.clientHeight / B.K / 2, B.z * by)), k = z / B.z; B.x = (B.x - (x - c.clientWidth / 2)) * k + x - c.clientWidth / 2; B.y = (B.y - (y - c.clientHeight / 2)) * k + y - c.clientHeight / 2; B.z = z; B.fit = false; B.rest = performance.now() + 2500; wake(); }

// A soft light behind each dot, painted once for each colour.
const lamps = new Map(), shades = new Map();
function lamp(color) {
  if (lamps.has(color)) return lamps.get(color);
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 64;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, color); g.addColorStop(1, '#0000'); x.globalAlpha = .55; x.fillStyle = g; x.fillRect(0, 0, 64, 64); lamps.set(color, c); return c;
}
const pale = c => `color-mix(in srgb, ${c} 62%, #fff)`;
// Any colour as numbers from 0 to 1, for the graphics card.
function rgb(color) {
  if (shades.has(color)) return shades.get(color);
  const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 1, 1); const v = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3).map(q => q / 255); shades.set(color, v); return v;
}
// Two jobs of one account get neighbouring colours, so you can see where one part ends.
function paints() { const seen = {}; const out = Array(13).fill('#8b97a5'); for (const p of PARTS) { const a = owner(p); out[p.n] = a ? shade(a.color, seen[a.id] = (seen[a.id] ?? -1) + 1) : OWN[p.id] || '#8b97a5'; } return out; }
function paintBrain(now) {
  const c = $('bcv'), w = c.clientWidth, h = c.clientHeight, p = devicePixelRatio; if (!w || !h || !Shape.at) return;
  if (c.width !== Math.round(w * p) || c.height !== Math.round(h * p)) { c.width = Math.round(w * p); c.height = Math.round(h * p); }
  const x = c.getContext('2d'), on = lit(), z = B.z, C = cam(), to = Shape.turn(C), tint = paints(), sel = (agentNow() && PARTS.find(p => p.id === agentNow().part)) || B.part || (B.words.length ? B.bound && !B.nodes.some(n => on?.has(n) && n.type !== 'account' && B.words.every(w => (n.title + ' ' + (n.a?.label || '')).toLowerCase().includes(w))) ? B.bound : null : partOf(B.topic)), ways = roads(), busy = new Set(s.accounts.filter(a => state(a) === 'busy').map(a => a.id)), duty = atWork();
  const P = new Map(B.nodes.map(n => [n, to(n.x, n.y, n.z)])), at = n => P.get(n) || to(n.x, n.y, n.z), size = Math.max(.62, Math.min(1.5, z * 1.15)), big = Math.max(.72, size), far = q => Math.max(.3, Math.min(1, .68 + q.z / B.K * .5));
  const hot = Array.from({ length: 13 }, (_, i) => { const q = PARTS.find(q => q.n === i), a = q && owner(q); return !sel && i >= 8 && i < 12 ? .5 : sel ? B.agent ? q === sel ? .6 : .3 : q === sel ? 1.25 : .16 : on && !B.words.length && B.over?.a ? a?.id === B.over.a.id ? 1.05 : .4 : on ? .45 : (a && busy.has(a.id)) || (q && q.id === duty) ? .95 + (calmNow() ? .1 : .2 * Math.sin(now / 420)) : .78; });
  if (B.hearing) hot.forEach((_, i) => { hot[i] = Math.min(1.3, .5 + V.loud * 9); }); // it lights up with your voice
  x.setTransform(p, 0, 0, p, 0, 0); x.clearRect(0, 0, w, h); x.lineCap = 'round';
  // The light on the floor, smaller and brighter when the brain sinks towards it. This is what makes it look afloat.
  { const f = to(0, -B.K * .98 - C.up, 0), lift = C.up / (.022 * B.K) || 0, rx = B.K * z * (.62 - lift * .03), ry = rx * (.10 + Math.max(0, Math.sin(B.pitch)) * .7); x.save(); x.translate(f.x, f.y); x.scale(1, ry / rx); x.globalAlpha = .55 - lift * .12; x.drawImage(lamp(B.nodes.find(n => n.a?.id === chosen)?.color || PAPER), -rx, -rx, rx * 2, rx * 2); x.globalAlpha = .28; x.strokeStyle = PAPER; x.lineWidth = 1.5; for (const k of [.72, .5]) { x.beginPath(); x.arc(0, 0, rx * k, 0, 7); x.stroke(); } x.restore(); }
  // The light it is made of, shining up from the floor.
  { const f = to(0, -B.K * .98 - C.up, 0), top = to(0, -B.K * .05, 0), g = x.createLinearGradient(0, f.y, 0, top.y); g.addColorStop(0, '#8fe0ff'); g.addColorStop(1, '#8fe0ff00'); x.fillStyle = g; x.globalAlpha = .022; for (let i = 1; i < 11; i++) { const r0 = B.K * z * .032 * i, r1 = B.K * z * .1 * i; x.beginPath(); x.moveTo(f.x - r0, f.y); x.lineTo(f.x + r0, f.y); x.lineTo(top.x + r1, top.y); x.lineTo(top.x - r1, top.y); x.fill(); } }
  if (!Shape.draw(C, tint.map(rgb), hot, calmNow() ? 0 : now / 1000)) { // No 3D on this computer: the same shape as a cloud of dots.
    const M = Shape.at; for (let i = 0; i < M.n; i += 9) { const q = to(M.pos[i * 3] * B.K, M.pos[i * 3 + 1] * B.K, M.pos[i * 3 + 2] * B.K); x.globalAlpha = Math.max(.06, .4 + q.z / B.K * .45) * Math.min(1, hot[M.part[i]]); x.fillStyle = tint[M.part[i]]; x.fillRect(q.x, q.y, 1.8, 1.8); }
  }
  // Lines bend towards the middle of the brain, like its own fibres do.
  const bend = (a, b, by) => { const m = by || { x: (a.x + b.x) * .36, y: (a.y + b.y) * .36, z: (a.z + b.z) * .36 }; return to(m.x, m.y, m.z); };
  const curve = l => { const a = at(l.a), b = at(l.b); x.beginPath(); x.moveTo(a.x, a.y); if (l.topic || l.road) { const m = l.m = bend(l.a, l.b, l.by); if (l.road && l.say) { const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, bow = Math.max(110 * big, d * .5), s = b.x < a.x ? 1 : -1; m.x = (a.x + b.x) / 2 + (b.y - a.y) / d * bow * -s; m.y = (a.y + b.y) / 2 - Math.abs(b.x - a.x) / d * bow; } x.quadraticCurveTo(m.x, m.y, b.x, b.y); } else x.lineTo(b.x, b.y); x.stroke(); return Math.min(far(a), far(b)); };
  for (const l of B.lines) { const lights = on && on.has(l.a) && on.has(l.b); x.globalAlpha = (on ? lights ? 1 : .07 : l.topic ? .6 : .95) * Math.min(far(at(l.a)), far(at(l.b))); x.lineWidth = (l.wide ? 1.1 : .7) * (lights ? 1.6 : 1); x.strokeStyle = l.topic ? PAPER : pale(l.color); curve(l); if (!calmNow() && (!on || lights)) { x.globalAlpha *= .9; x.strokeStyle = '#fff'; x.lineWidth += .5; x.setLineDash([2, 30]); x.lineDashOffset = -now / 34; x.stroke(); x.setLineDash([]); } }
  for (const n of [...B.nodes].sort((a, b) => at(a).z - at(b).z)) {
    const q = at(n), r = n.r * q.k * (n.type === 'account' ? big : size), dim = on && !on.has(n); x.globalAlpha = (dim ? .14 : 1) * far(q);
    if (n.type === 'account') {
      const g = r * (n.a.id === chosen && !B.topic ? 3.4 : 2.6); x.drawImage(lamp(n.color), q.x - g, q.y - g, g * 2, g * 2);
      if (busy.has(n.a.id)) { const t = calmNow() ? .4 : now / 1500 % 1; x.globalAlpha *= 1 - t; x.strokeStyle = n.color; x.lineWidth = 3; x.beginPath(); x.arc(q.x, q.y, r * (1.1 + t * 1.1), 0, 7); x.stroke(); }
      continue;
    }
    const g = r * (n.type === 'folder' ? 2.4 : n === B.over ? 4.4 : 3); x.drawImage(lamp(n.color), q.x - g, q.y - g, g * 2, g * 2);
    if (n.type === 'folder') { x.fillStyle = n.color; x.strokeStyle = '#0a0f16'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(q.x - r, q.y - r * .85, r, r * .7, r * .2); x.fill(); x.beginPath(); x.roundRect(q.x - r, q.y - r * .55, r * 2, r * 1.4, r * .25); x.fill(); x.stroke(); continue; }
    x.beginPath(); x.arc(q.x, q.y, r, 0, 7);
    if (n.type === 'topic') { x.fillStyle = '#0a0f16'; x.fill(); x.strokeStyle = n.id === B.topic ? '#fff' : PAPER; x.lineWidth = n.id === B.topic ? 3 : 2; x.stroke(); } else { x.fillStyle = n.color; x.fill(); x.strokeStyle = '#0a0f16a0'; x.lineWidth = 1; x.stroke(); }
  }
  // Messages on their way: bright comets along a lit road. A still picture shows the road with a dot near its end.
  for (const l of ways) {
    l.road = true; x.globalAlpha = .85; x.strokeStyle = l.color; x.lineWidth = 5 * big; x.globalAlpha = .22; curve(l); x.globalAlpha = 1; x.strokeStyle = pale(l.color); x.lineWidth = 1.3; if (l.wait) x.setLineDash([3, 7]); curve(l); x.setLineDash([]);
    const a = at(l.a), b = at(l.b), m = l.m, pos = t => [(1 - t) ** 2 * a.x + 2 * t * (1 - t) * m.x + t * t * b.x, (1 - t) ** 2 * a.y + 2 * t * (1 - t) * m.y + t * t * b.y];
    for (const t0 of l.wait ? [.9] : calmNow() ? [.35, .7] : l.once ? [Math.min(1, (now - l.once) / 800)] : [0, .33, .66].map(d => (now / 1900 + d) % 1)) for (let i = 12; i >= 0; i--) { const t = t0 - i * .018; if (t < 0) continue; const [px, py] = pos(t), g = (i ? 12 - i * .7 : 20) * big; x.globalAlpha = i ? .85 - i * .06 : 1; x.drawImage(lamp(i ? l.color : '#ffffff'), px - g, py - g, g * 2, g * 2); if (!i) { x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py, 3.4 * big, 0, 7); x.fill(); } }
  }
  const say = ways.find(l => l.say)?.say || ''; if ($('bst').textContent !== say) $('bst').textContent = say; $('bst').hidden = !say;
  // The name of each part, outside the brain with a line to it, when that part faces you.
  const taken = [], font = getComputedStyle(document.body).fontFamily; B.tags = [];
  if (w > 430 && !B.agent && (!B.words.length || sel)) for (const q of PARTS) {
    if (!q.job && q !== sel) continue;
    const both = [1, -1].map(side => { const m = mid3(q.id, side, q.job ? 1.06 : 1); return to(m.x, m.y, m.z); }), e = both[0].z > both[1].z ? both[0] : both[1]; if (q.job && e.z < -.06 * B.K && q !== sel) continue;
    const cx = w / 2 + C.x, cy = h / 2 + C.y, dx = e.x - cx, dy = e.y - cy, d = Math.hypot(dx / 1.02, dy / .8) || 1, R = B.K * z * 1.06, lx0 = cx + dx / d * R, ly0 = cy + dy / d * R * .84, a = owner(q);
    x.font = `650 13px ${font}`; const one = q.job || q.does, two = a ? a.label : q.name, short = two.length > 18 ? two.slice(0, 17) + '…' : two, wide = Math.max(x.measureText(one).width, (x.font = `500 12px ${font}`, x.measureText(short).width)) + 20;
    let bx = Math.max(4, Math.min(w - wide - 4, lx0 - (dx < 0 ? wide : 0))), by = Math.max(4, Math.min(h - 46, ly0 - 19)), box; for (let i = 0; i < 9; i++) { box = [bx - 2, by - 2, bx + wide + 2, by + 40]; const hit = taken.find(t => t[0] < box[2] && t[2] > box[0] && t[1] < box[3] && t[3] > box[1]); if (!hit) break; by = i < 5 ? hit[3] + 3 : hit[1] - 43; }
    if (by < 0 || by > h - 40) continue;
    taken.push(box); B.tags.push({ p: q, box }); x.globalAlpha = sel && sel !== q ? .3 : 1; x.strokeStyle = tint[q.n]; x.lineWidth = 1.5; x.beginPath(); x.moveTo(bx + (dx < 0 ? wide : 0), by + 19); x.lineTo(e.x, e.y); x.stroke(); x.fillStyle = tint[q.n]; x.beginPath(); x.arc(e.x, e.y, 3, 0, 7); x.fill();
    x.fillStyle = '#0a0f16d9'; x.beginPath(); x.roundRect(bx, by, wide, 38, 8); x.fill(); x.stroke(); x.fillStyle = PAPER; x.textBaseline = 'top'; x.font = `650 13px ${font}`; x.fillText(one, bx + 10, by + 5); x.font = `500 12px ${font}`; x.globalAlpha *= .85; x.fillText(short, bx + 10, by + 20);
  }
  // Names of the dots, the important ones first. One that would cover another is left out until you zoom in or point at it.
  const few = B.nodes.length < 22, near = z * B.K > h * .8;
  for (const n of B.nodes) if (n.type === 'account') { const q = at(n), r = n.r * big, half = Math.min(60, n.title.length * 4); taken.push([q.x - r, q.y - r, q.x + r, q.y + r], [q.x - half, q.y + r, q.x + half, q.y + r + 20]); }
  const rank = n => n === B.over || n.core ? 0 : on?.has(n) ? 1 : n.type === 'topic' ? 2 : n.type === 'folder' ? 3 : 4;
  for (const n of B.nodes.filter(n => n.type !== 'account' && (on ? on.has(n) : (n.type !== 'chat' || few || near) && (n.type !== 'rule' || n.sect === B.sect) && (B.agent || at(n).z > -.15 * B.K))).sort((a, b) => rank(a) - rank(b) || (b.of?.length || 0) - (a.of?.length || 0) || (a.id < b.id ? -1 : 1))) {
    const main = n.type !== 'chat' && n.type !== 'rule', q = at(n), r = n.r * size * q.k, top = n === B.over, most = n.type === 'rule' ? 40 : 30, text = !top && n.title.length > most ? n.title.slice(0, most - 2).trimEnd() + '…' : n.title;
    if (q.x < -60 || q.x > w + 60 || q.y < -20 || q.y > h + 20) continue;
    x.font = `${main || top ? 650 : 500} ${main ? 13 : 12.5}px ${font}`; const wide = x.measureText(text).width, bx = Math.max(6, Math.min(w - wide - 6, q.x - wide / 2)), by = q.y + r + 5, box = [bx - 3, by - 1, bx + wide + 3, by + 17];
    if (!top && taken.some(t => t[0] < box[2] && t[2] > box[0] && t[1] < box[3] && t[3] > box[1])) continue;
    taken.push(box); x.globalAlpha = top ? .94 : .6; x.fillStyle = '#0a0f16'; x.beginPath(); x.roundRect(bx - 5, by - 1, wide + 10, 19, 6); x.fill(); x.globalAlpha = 1; x.fillStyle = PAPER; x.textBaseline = 'top'; x.fillText(text, bx, by + 2);
  }
  x.globalAlpha = 1;
  for (const b of $('bac').children) { const n = B.nodes.find(n => n.id === 'a' + b.dataset.id); if (n) { const q = at(n); b.style.transform = `translate(${q.x}px, ${q.y}px)`; b.style.zIndex = Math.round(q.z / B.K * 50) + 60; b.style.setProperty('--s', big * q.k); b.style.opacity = on && !on.has(n) ? .28 : far(q); } }
}

// The clock. It runs only while the brain is on screen, at no more than 30 pictures a second once everything has settled.
let lastPaint = 0;
function wake() { if (!B.frame && showing()) B.frame = requestAnimationFrame(beatBrain); }
function beatBrain(now) {
  B.frame = 0;
  if (!showing()) return;
  const moving = !calmNow() && !s.away, settling = B.heat > .02;
  if (!settling && !B.grab && moving && now - lastPaint < 30) return wake();
  const dt = Math.min(60, now - lastPaint);
  if (settling && !B.agent) { step(B.nodes, B.lines, B.heat, within); B.heat *= .965; }
  if (B.sent && now - B.sent.t > 1400) B.sent = null;
  if (B.aim) { let d = (B.aim.yaw - B.yaw) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; const k = moving ? 1 - Math.exp(-dt / 220) : 1; B.yaw += d * k; B.pitch += (B.aim.pitch - B.pitch) * k; if (Math.abs(d) < .01) B.aim = null; }
  else if (moving && !B.grab && !B.over && !B.part && !B.topic && !B.agent && now > B.rest) B.yaw += dt * .00013;
  if (B.fit) frameAll(moving && now < B.fly ? 1 - Math.exp(-dt / 190) : 1);
  lastPaint = now; paintBrain(now);
  if (moving || settling || B.aim) wake();
}
function under(e) {
  const r = $('bcv').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, to = Shape.turn(cam()); let best = null, near = 1e9;
  const tag = B.tags.find(t => x > t.box[0] && x < t.box[2] && y > t.box[1] && y < t.box[3]); if (tag) return { part: tag.p };
  for (const n of B.nodes) { const q = to(n.x, n.y, n.z), d = Math.hypot(q.x - x, q.y - y) - n.r * q.k * Math.min(1.5, B.z * 1.15); if (d < 7 && d - q.z / B.K * 6 < near) { near = d - q.z / B.K * 6; best = n; } }
  return best ? { n: best } : { part: Shape.pick(cam(), x, y) };
}
function setupBrain() {
  const c = $('bcv'), box = $('brn');
  $('dva').onclick = () => desk.look({ brain: false }); $('dvb').onclick = () => desk.look({ brain: true });
  $('bsf').onclick = () => { B.side = 'folders'; organs(); }; $('bsp').onclick = () => { B.side = 'parts'; organs(); }; $('bsg').onclick = () => { B.side = 'agents'; organs(); };
  $('bzi').onclick = () => zoom(1.3); $('bzo').onclick = () => zoom(1 / 1.3); $('bzf').onclick = () => { B.fit = true; if (B.agent) front(PARTS.find(p => p.id === agentNow().part)); else B.aim = { yaw: -1, pitch: .16 }; frameAll(1); wake(); };
  c.onpointerdown = e => { if (e.button === 1) return; c.setPointerCapture(e.pointerId); B.aim = null; B.grab = { x: e.clientX, y: e.clientY, yaw: B.yaw, pitch: B.pitch, bx: B.x, by: B.y, on: under(e), move: e.button === 2 || e.shiftKey, far: false }; };
  c.oncontextmenu = e => e.preventDefault();
  c.onpointermove = e => {
    const g = B.grab;
    if (!g) { const u = under(e), n = u.n || null; if (n !== B.over) { B.over = n; wake(); } box.classList.toggle('hot', !!(n || u.part)); return; }
    if (!g.far && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) return;
    g.far = true; B.over = null; box.classList.add('drag');
    if (g.move) { B.fit = false; B.x = g.bx + e.clientX - g.x; B.y = g.by + e.clientY - g.y; } else { B.yaw = g.yaw + (e.clientX - g.x) * .008; B.pitch = Math.max(-1.3, Math.min(1.3, g.pitch + (e.clientY - g.y) * .008)); }
    wake();
  };
  const drop = () => { const g = B.grab; B.grab = null; box.classList.remove('drag'); B.rest = performance.now() + 2500; wake(); return g; };
  c.onpointerup = e => {
    const g = drop(); if (!g || g.far || g.move) return; const { n, part } = g.on;
    if (B.agent) { if (n?.sect && n.type === 'folder') section(n.sect); else if (n?.url) n.a ? desk.open(n.a.id, n.url) : desk.source(n.url); return; }
    if (part) select(part); else if (!n) { if (B.topic) pick(chosen); } else if (n.type === 'chat') desk.open(n.a.id, n.url); else if (n.of) { B.topic = B.topic === n.id ? '' : n.id; choose(chosen); } else if (n.a.id !== chosen || B.topic) pick(n.a.id);
  };
  c.onpointercancel = drop; c.onpointerleave = () => { if (!B.grab) { B.over = null; box.classList.remove('hot'); wake(); } };
  c.ondblclick = e => { const { n } = under(e); if (n?.type === 'account') desk.go(n.a.id); };
  c.addEventListener('wheel', e => { e.preventDefault(); const r = c.getBoundingClientRect(); zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) / 420), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  new ResizeObserver(() => { if (B.fit) frameAll(1); wake(); }).observe(c);
}
if (typeof module !== 'undefined') module.exports = { topics, step, folders };
