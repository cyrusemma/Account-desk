// The brain: each account is a part of it in its own colour. Inside sit the account's folders, and in those its chats.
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

// One small step of the layout: everything pushes apart, lines pull together, and each dot leans towards its home.
// "heat" falls as it settles. "wall" says whether a dot may be where it is.
function step(nodes, lines, heat, wall = () => true) {
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    a.vx += (a.home.x - a.x) * a.lean * heat; a.vy += (a.home.y - a.y) * a.lean * heat;
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j]; let dx = a.x - b.x, dy = a.y - b.y, d = dx * dx + dy * dy;
      if (d > 40000) continue;
      if (d < 1) { dx = (i % 7) - 3 || 1; dy = (j % 5) - 2 || 1; d = 4; }
      const near = a.r + b.r + 9, f = heat * a.w * b.w / d + (d < near * near ? .08 : 0);
      a.vx += dx * f / a.w; a.vy += dy * f / a.w; b.vx -= dx * f / b.w; b.vy -= dy * f / b.w;
    }
  }
  for (const l of lines) {
    const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, d = Math.hypot(dx, dy) || 1, f = (d - l.long) / d * l.pull * heat, k = l.b.w / (l.a.w + l.b.w);
    l.a.vx += dx * f * k; l.a.vy += dy * f * k; l.b.vx -= dx * f * (1 - k); l.b.vy -= dy * f * (1 - k);
  }
  for (const n of nodes) {
    if (n.held) { n.vx = n.vy = 0; continue; }
    n.vx *= .62; n.vy *= .62; const v = Math.hypot(n.vx, n.vy), c = v > 40 ? 40 / v : 1; n.x += n.vx * c; n.y += n.vy * c;
    if (!wall(n.x, n.y, n)) { n.x += (n.home.x - n.x) * .07; n.y += (n.home.y - n.y) * .07; }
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

// The shape of a brain seen from the side: the big part, the small one at the back, the stem, and the folds between them.
const SHAPE = ['M-285 40C-318-30-290-112-225-150C-190-196-120-216-60-205C0-230 80-222 130-190C200-176 256-126 272-65C302-20 295 46 255 78C225 104 170 106 130 97C95 112 60 146 0 156C-60 168-125 160-150 125C-168 102-165 86-176 78C-215 90-266 82-285 40Z',
  'M124 116C165 122 226 116 262 94C288 120 272 172 226 187C176 202 124 184 112 152C107 136 112 124 124 116Z', 'M38 157C60 176 73 206 76 250C88 259 108 259 120 250C115 220 108 192 101 160C98 146 100 134 104 124C84 136 62 152 38 157Z'];
const FOLDS = ['M-176 78C-120 74-70 42-10 28C40 16 80 2 118-22', 'M22-214C2-176 44-146 24-108C8-78 30-50 14-14', 'M-62-204C-84-168-40-140-66-100C-84-70-58-46-72-16', 'M112-196C92-160 134-132 116-94C104-66 128-48 120-24', 'M-226-150C-196-124-216-92-186-70C-160-50-176-18-150 0', 'M-284-14C-250-20-226 0-206 24', 'M200-152C182-120 214-98 196-62C184-36 206-14 196 14', 'M272-62C244-50 246-24 226-8', 'M118-22C150 4 140 36 176 52C200 62 226 52 246 74', 'M-128 124C-84 104-44 112-4 90C34 70 62 74 96 50', 'M-20 150C10 128 50 122 78 96', 'M-150-186C-134-160-150-140-132-116', 'M116 140C160 150 222 142 272 122', 'M118 160C166 170 224 164 264 146', 'M146 182C180 184 222 178 242 170'];
let M = null; // the web of small cells that fills the shape
function cells() {
  if (M) return M;
  const x = document.createElement('canvas').getContext('2d'), paths = SHAPE.map(d => new Path2D(d)), folds = FOLDS.map(d => new Path2D(d)), pts = [], links = [];
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let row = 0, y = -226; y < 256; y += 10.5, row++) for (let q = -300 + (row % 2) * 6; q < 300; q += 12) {
    const px = q + (rnd() - .5) * 8, py = y + (rnd() - .5) * 8, part = paths.findIndex(p => x.isPointInPath(p, px, py));
    if (part < 0) continue;
    x.lineWidth = 7; if (folds.some(f => x.isPointInStroke(f, px, py))) continue;
    pts.push({ x: px, y: py, part, size: .6 + rnd() * 1.1 });
  }
  // A line never crosses a fold, which is what makes the folds show.
  pts.forEach((a, i) => { for (let j = i + 1; j < pts.length && pts[j].y - a.y < 22; j++) { const b = pts[j]; if (a.part !== b.part || Math.hypot(a.x - b.x, a.y - b.y) > 17.5 || rnd() < .12) continue; x.lineWidth = 3; if ([.3, .5, .7].some(t => folds.some(f => x.isPointInStroke(f, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)))) continue; links.push([i, j]); } });
  // A coarse map of the inside, a little smaller than the shape, to keep the dots in.
  const map = new Set(); x.lineWidth = 30;
  for (let i = -38; i < 38; i++) for (let j = -29; j < 22; j++) if (x.isPointInPath(paths[0], i * 8 + 4, j * 8 + 4) && !x.isPointInStroke(paths[0], i * 8 + 4, j * 8 + 4)) map.add(i * 1000 + j);
  return M = { pts, links, paths, folds, inside: (px, py) => map.has(Math.floor(px / 8) * 1000 + Math.floor(py / 8)) };
}
// Shares the brain out evenly: one part for each account, always in the same places.
function parts(n) {
  const p = cells().pts.filter(p => !p.part && M.inside(p.x, p.y)); let at = Array.from({ length: n }, (_, i) => { const t = Math.PI + i * 2 * Math.PI / n; return { x: n > 1 ? Math.cos(t) * 170 : -10, y: n > 1 ? Math.sin(t) * 90 - 35 : -45 }; });
  const near = q => at.reduce((best, a, i) => { const d = (a.x - q.x) ** 2 + (a.y - q.y) ** 2; return d < best[1] ? [i, d] : best; }, [0, 1e9])[0];
  for (let k = 0; k < 14; k++) { const sum = at.map(() => [0, 0, 0]); for (const q of p) { const t = sum[near(q)]; t[0] += q.x; t[1] += q.y; t[2]++; } at = at.map((a, i) => sum[i][2] ? { x: sum[i][0] / sum[i][2], y: sum[i][1] / sum[i][2] } : a); }
  for (const q of M.pts) q.of = n ? near(q) : -1;
  return at;
}

const B = { nodes: [], lines: [], key: '', heat: 0, x: 0, y: 0, z: 1, fit: true, over: null, topic: '', words: [], sparks: [], flares: [], S: 1, homes: [], shut: new Map(), frame: 0, grab: null };
const PAPER = '#eaf1f8', calmNow = () => !document.body.classList.contains('motion');
const showing = () => s?.dash && s.look.brain;
const dot = (id, make) => Object.assign(B.nodes.find(n => n.id === id) || { vx: 0, vy: 0, ...make() }, { id });

function brain() {
  if (!showing()) { cancelAnimationFrame(B.frame); B.frame = 0; B.key = ''; B.fit = true; B.over = null; return; }
  const chats = [];
  const tree = s.accounts.map(a => { const urls = new Set(), items = []; for (const i of [...a.brief.items, a.last]) if (i && !urls.has(i.url)) { urls.add(i.url); items.push({ kind: 'chat', ...i }); } return { a, folders: folders(items, s.services[a.service].code) }; });
  for (const t of tree) for (const f of t.folders) for (const i of f.items) chats.push({ ...i, a: t.a, who: t.a.id, folder: f });
  const about = topics(chats), key = JSON.stringify([s.accounts.map(a => a.id), chats.map(c => [c.who, c.folder.key, c.url, c.title]), about]), grown = key !== B.key, first = !B.key;
  B.key = key;
  if (grown || B.homes.length !== s.accounts.length) { B.S = Math.sqrt(Math.max(1, chats.length / 48)); B.homes = parts(s.accounts.length).map(p => ({ x: p.x * B.S, y: p.y * B.S })); }
  const nodes = [], lines = [], hubs = {}, dots = [];
  s.accounts.forEach((a, i) => { const n = dot('a' + a.id, () => ({ x: 70, y: 90 })); nodes.push(hubs[a.id] = Object.assign(n, { type: 'account', a, title: a.label, color: a.color, r: 23, w: 30, home: B.homes[i], lean: .12 })); });
  for (const { a, folders } of tree) for (const [i, f] of folders.entries()) {
    const h = hubs[a.id], color = shade(a.color, i), n = dot('f' + a.id + f.key, () => ({ x: h.x + Math.cos(i * 2.1) * 20, y: h.y + Math.sin(i * 2.1) * 20 })), of = [];
    nodes.push(Object.assign(n, { type: 'folder', a, title: f.name, of, color, r: 9, w: 34, home: h.home, lean: .03 })); lines.push({ a: h, b: n, long: 56, pull: .2, color, wide: 2 }); f.node = n;
    f.items.forEach((c, k) => { const d = dot('c' + a.id + c.url, () => ({ x: n.x + Math.cos(k * 2.4) * 16, y: n.y + Math.sin(k * 2.4) * 16 })); nodes.push(Object.assign(d, { type: 'chat', a, url: c.url, kind: c.kind, title: c.title, color, r: 4.6, w: 20, home: h.home, lean: .011 })); lines.push({ a: n, b: d, long: 44, pull: .11, color }); of.push(d); dots.push(d); });
  }
  for (const t of about) {
    const of = t.of.map(i => dots[i]), mid = { x: of.reduce((v, d) => v + d.home.x, 0) / of.length, y: of.reduce((v, d) => v + d.home.y, 0) / of.length }, n = dot('t' + t.name.toLowerCase(), () => ({ ...mid }));
    nodes.push(Object.assign(n, { type: 'topic', title: t.name, of, color: PAPER, r: 4.5 + Math.min(5, of.length * .6), w: 24, home: mid, lean: .012 })); for (const d of of) lines.push({ a: n, b: d, long: 60, pull: .02, color: d.color, topic: true });
  }
  Object.assign(B, { nodes, lines });
  if (B.topic && !nodes.some(n => n.id === B.topic)) B.topic = '';
  $('bno').hidden = chats.length > 0;
  $('bcv').setAttribute('aria-label', `A brain with ${s.accounts.length} parts, one for each account. It holds ${chats.length} chats, joined by ${about.length} topics. The same chats are in the folders beside it.`);
  $('bac').replaceChildren(...s.accounts.map(a => {
    const b = el('button', 'bacc ' + state(a)), k = badge(a), st = state(a);
    b.style.setProperty('--a', a.color); b.dataset.id = a.id; b.setAttribute('aria-pressed', !B.topic && a.id === chosen); b.setAttribute('aria-label', a.label + (st === 'busy' ? ', writing an answer' : st === 'done' ? ', answer ready' : ''));
    b.append(k, el('b', '', a.label)); b.onclick = () => a.id === chosen && !B.topic ? desk.go(a.id) : pick(a.id); return b;
  }));
  if (grown) shelves(tree);
  if (grown) { B.heat = first ? 1 : Math.max(B.heat, .5); if (calmNow()) { for (let h = 1; h > .02; h *= .975) step(nodes, lines, h, within); B.heat = 0; if (B.fit) frameAll(1); } else if (first) { frameAll(1); for (let i = 0; i < 6; i++) step(nodes, lines, 1, within); } }
  wake();
}
// The folders of one account are neighbours in colour, so you can tell them apart and still see whose they are.
const shade = (c, i) => i % 5 ? `oklch(from ${c} l c calc(h + ${[0, 34, -34, 62, -62][i % 5]}))` : c;
// Inside the brain, and for everything but a topic, inside its own account's part of it.
const within = (x, y, n) => { if (!cells().inside(x / B.S, y / B.S)) return false; if (!n?.a) return true; const own = Math.hypot(n.home.x - x, n.home.y - y); return B.homes.every(h => Math.hypot(h.x - x, h.y - y) >= own - 6); };
// The same brain as folders you can open and close. Pointing at a row lights its dot.
function shelves(tree) {
  const light = (e, n) => { e.onpointerenter = e.onfocus = () => { B.over = n; wake(); }; e.onpointerleave = e.onblur = () => { if (B.over === n) { B.over = null; wake(); } }; return e; };
  const fold = (id, n, open, face, inner) => { const d = el('details'), m = light(el('summary'), n); m.style.setProperty('--a', n.color); m.append(...face); d.open = B.shut.has(id) ? !B.shut.get(id) : open; d.ontoggle = () => B.shut.set(id, !d.open); d.append(m, ...inner); return d; };
  $('btr').lastElementChild.replaceChildren(...tree.map(({ a, folders }) => fold('a' + a.id, B.nodes.find(n => n.id === 'a' + a.id), true, [badge(a), el('b', '', a.label)], folders.length ? folders.map(f => fold(f.node.id, f.node, a.id === chosen, [el('i', 'dir'), el('span', '', f.name), el('small', '', f.items.length)], f.node.of.map(d => { const b = light(el('button', '', d.title), d); b.style.setProperty('--a', d.color); b.title = d.title; b.onclick = () => desk.open(a.id, d.url); return b; }))) : [el('p', 'none', 'Nothing here yet. Open it once.')])));
}
function pick(id) { B.topic = ''; choose(id); }
// The chosen topic takes the place of the chosen account in the panel on the right.
function subject() {
  const n = B.nodes.find(n => n.id === B.topic);
  if (!n) return false;
  const h = el('header'), t = el('div'), body = el('div', 'body'), ul = el('ul'), all = new Set(n.of.map(d => d.a.id)).size, b = el('button', 'pri', 'Clear');
  t.append(el('h2', '', n.title), el('p', '', `${n.of.length} ${n.of.length === 1 ? 'chat' : 'chats'} in ${n.type === 'folder' ? n.a.label : `${all} ${all === 1 ? 'account' : 'accounts'}`}`)); h.append(t);
  ul.append(...n.of.map(d => { const li = el('li', 'has'), x = el('button'), k = badge(d.a), w = el('span', 't'); k.style.setProperty('--a', d.a.color); w.append(el('b', '', d.title), el('span', '', d.a.label)); x.append(k, w); x.title = d.title; x.onclick = () => desk.open(d.a.id, d.url); li.append(x); return li; }));
  body.append(ul); b.onclick = () => pick(chosen); $('ddl').replaceChildren(h, body, b); return true;
}
// What is lit: the dots that fit the words in the box, or the one under the mouse, or the chosen topic, each with what it touches.
function lit() {
  if (B.words.length) return new Set(B.nodes.filter(n => B.words.every(w => (n.title + ' ' + (n.a?.label || '')).toLowerCase().includes(w))));
  const n = B.over || B.nodes.find(n => n.id === B.topic);
  if (!n) return null;
  const on = new Set([n]); if (n.type === 'account') { for (const m of B.nodes) if (m.a === n.a) on.add(m); return on; }
  for (const l of B.lines) { if (l.a === n) on.add(l.b); if (l.b === n) on.add(l.a); }
  return on;
}
function seek(list) { if (list.join() === B.words.join()) return; B.words = list; wake(); }

function frameAll(k) {
  const c = $('bcv'), w = c.clientWidth, h = c.clientHeight; if (!w || !B.nodes.length) return;
  const z = Math.max(.2, Math.min(1.8, (w - 24) / (596 * B.S), (h - 16) / (490 * B.S))), y = 14 * B.S;
  B.z += (z - B.z) * k; B.x -= (B.x + 6) * k; B.y += (y - B.y) * k;
}
const toWorld = (x, y) => { const c = $('bcv'); return [(x - c.clientWidth / 2) / B.z + B.x, (y - c.clientHeight / 2) / B.z + B.y]; };
function zoom(by, x = $('bcv').clientWidth / 2, y = $('bcv').clientHeight / 2) { const [wx, wy] = toWorld(x, y); B.z = Math.max(.2, Math.min(4, B.z * by)); const [nx, ny] = toWorld(x, y); B.x += wx - nx; B.y += wy - ny; B.fit = false; wake(); }

// A soft light behind each dot, painted once for each colour.
const lamps = new Map();
function lamp(color) {
  if (lamps.has(color)) return lamps.get(color);
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 64;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, color); g.addColorStop(1, '#0000'); x.globalAlpha = .55; x.fillStyle = g; x.fillRect(0, 0, 64, 64); lamps.set(color, c); return c;
}
// The brain itself: a glow in each part's colour, the web of cells, and the edge. It is kept as a picture and only redrawn when the view changes.
let shell = null, shellKey = '';
function drawShell(w, h, p) {
  const hot = s.accounts.map(a => state(a) === 'busy' ? 2 : a.id === chosen ? 1 : 0), key = [w, h, p, B.x.toFixed(1), B.y.toFixed(1), B.z.toFixed(3), B.S, hot, s.accounts.map(a => a.color)].join('|');
  if (key === shellKey) return shell;
  shellKey = key; shell ||= document.createElement('canvas'); shell.width = Math.round(w * p); shell.height = Math.round(h * p);
  const m = cells(), x = shell.getContext('2d'), k = B.z * B.S, colors = s.accounts.map(a => a.color);
  x.setTransform(p * k, 0, 0, p * k, p * (w / 2 - B.x * B.z), p * (h / 2 - B.y * B.z));
  const all = new Path2D(); m.paths.forEach(q => all.addPath(q));
  x.save(); x.shadowColor = '#0008'; x.shadowBlur = 30 * p; x.fillStyle = '#0c131c'; x.fill(all); x.restore();
  x.save(); x.clip(all);
  B.homes.forEach((q, i) => { const g = x.createRadialGradient(q.x / B.S, q.y / B.S, 0, q.x / B.S, q.y / B.S, 420 / Math.sqrt(B.homes.length + 1)); g.addColorStop(0, colors[i]); g.addColorStop(1, '#0000'); x.globalAlpha = [.36, .48, .7][hot[i]]; x.fillStyle = g; x.fillRect(-330, -250, 660, 530); });
  x.restore();
  const webs = colors.map(() => new Path2D()), spots = colors.map(() => new Path2D());
  for (const [i, j] of m.links) { const a = m.pts[i], b = m.pts[j]; if (!webs[a.of]) continue; webs[a.of].moveTo(a.x, a.y); webs[a.of].lineTo(b.x, b.y); }
  for (const q of m.pts) if (spots[q.of]) { spots[q.of].moveTo(q.x + q.size, q.y); spots[q.of].arc(q.x, q.y, q.size, 0, 7); }
  colors.forEach((c, i) => { x.strokeStyle = x.fillStyle = c; x.lineWidth = .7; x.globalAlpha = [.38, .5, .7][hot[i]]; x.stroke(webs[i]); x.globalAlpha = [.65, .85, 1][hot[i]]; x.fill(spots[i]); });
  x.lineJoin = x.lineCap = 'round'; x.strokeStyle = '#070b11'; x.lineWidth = 5; x.globalAlpha = .75; x.save(); x.clip(all); for (const f of m.folds) x.stroke(f); x.restore();
  const rim = x.createLinearGradient(-290, -120, 290, 160); if (colors.length) B.homes.map((q, i) => [Math.max(0, Math.min(1, (q.x / B.S + 290) / 580)), colors[i]]).forEach(([t, c]) => rim.addColorStop(t, c)); else rim.addColorStop(0, PAPER);
  x.strokeStyle = rim; for (const [wide, a] of [[9, .1], [4.5, .22], [1.6, .95]]) { x.lineWidth = wide; x.globalAlpha = a; x.stroke(all); }
  return shell;
}
function paintBrain(now) {
  const c = $('bcv'), w = c.clientWidth, h = c.clientHeight, p = devicePixelRatio; if (!w || !h) return;
  if (c.width !== Math.round(w * p) || c.height !== Math.round(h * p)) { c.width = Math.round(w * p); c.height = Math.round(h * p); }
  const x = c.getContext('2d'), on = lit(), z = B.z, X = n => (n.x - B.x) * z + w / 2, Y = n => (n.y - B.y) * z + h / 2, size = Math.max(.62, Math.min(1.7, z)), big = Math.max(.75, size);
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.globalAlpha = on ? .5 : 1; x.drawImage(drawShell(w, h, p), 0, 0); x.setTransform(p, 0, 0, p, 0, 0); x.lineCap = 'round';
  // Cells that fire: a small light that comes and goes.
  for (const f of B.flares) { const q = M.pts[f.i], t = (now - f.t) / 1100, g = (4 + 7 * Math.sin(Math.PI * t)) * z * B.S, px = (q.x * B.S - B.x) * z + w / 2, py = (q.y * B.S - B.y) * z + h / 2; if (!s.accounts[q.of]) continue; x.globalAlpha = Math.sin(Math.PI * t) * (on ? .3 : .9); x.drawImage(lamp(s.accounts[q.of].color), px - g, py - g, g * 2, g * 2); }
  for (const l of B.lines) {
    const lights = on && on.has(l.a) && on.has(l.b);
    x.globalAlpha = on ? lights ? .95 : .07 : l.topic ? .5 : .62; x.lineWidth = (l.wide || 1) * (lights ? 1.8 : 1.1); x.strokeStyle = l.color; x.beginPath(); x.moveTo(X(l.a), Y(l.a)); x.lineTo(X(l.b), Y(l.b)); x.stroke();
  }
  // Sparks run along the lines, more of them from an account that is writing.
  for (const k of B.sparks) { const t = (now - k.t) / 900, a = k.back ? k.l.b : k.l.a, b = k.back ? k.l.a : k.l.b, px = X(a) + (X(b) - X(a)) * t, py = Y(a) + (Y(b) - Y(a)) * t; x.globalAlpha = Math.sin(Math.PI * t) * (on ? .3 : .95); x.drawImage(lamp(PAPER), px - 8, py - 8, 16, 16); }
  for (const n of B.nodes) {
    const px = X(n), py = Y(n), r = n.r * (n.type === 'account' ? big : size), dim = on && !on.has(n); x.globalAlpha = dim ? .16 : 1;
    if (n.type === 'account') {
      const g = r * (n.a.id === chosen && !B.topic ? 3.6 : 2.7); x.drawImage(lamp(n.color), px - g, py - g, g * 2, g * 2);
      if (state(n.a) === 'busy') { const t = calmNow() ? .4 : now / 1500 % 1; x.globalAlpha *= 1 - t; x.strokeStyle = n.color; x.lineWidth = 3; x.beginPath(); x.arc(px, py, r * (1.1 + t * 1.1), 0, 7); x.stroke(); }
      continue;
    }
    if (n.type === 'folder') { const g = r * 2.4; x.drawImage(lamp(n.color), px - g, py - g, g * 2, g * 2); x.fillStyle = n.color; x.strokeStyle = '#0a0f16'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(px - r, py - r * .85, r, r * .7, r * .2); x.fill(); x.beginPath(); x.roundRect(px - r, py - r * .55, r * 2, r * 1.4, r * .25); x.fill(); x.stroke(); continue; }
    const g = r * (n === B.over ? 4.4 : 3); x.drawImage(lamp(n.color), px - g, py - g, g * 2, g * 2);
    x.beginPath(); x.arc(px, py, r, 0, 7);
    if (n.type === 'topic') { x.fillStyle = '#0a0f16'; x.fill(); x.strokeStyle = n.id === B.topic ? '#fff' : PAPER; x.lineWidth = n.id === B.topic ? 3 : 2; x.stroke(); } else { x.fillStyle = n.color; x.fill(); }
  }
  // Names, the important ones first. One that would cover another is left out until you zoom in or point at it.
  const taken = [], font = getComputedStyle(document.body).fontFamily, few = B.nodes.length < 34;
  for (const n of B.nodes) if (n.type === 'account') { const px = X(n), py = Y(n), r = n.r * big, half = Math.min(60, n.title.length * 4); taken.push([px - r, py - r, px + r, py + r], [px - half, py + r, px + half, py + r + 20]); }
  const rank = n => n === B.over ? 0 : on?.has(n) ? 1 : n.type === 'topic' ? 2 : n.type === 'folder' ? 3 : 4;
  for (const n of B.nodes.filter(n => n.type !== 'account' && (on ? on.has(n) : n.type !== 'chat' || few || z > 1.6)).sort((a, b) => rank(a) - rank(b) || (b.of?.length || 0) - (a.of?.length || 0))) {
    const topic = n.type !== 'chat', px = X(n), py = Y(n), r = n.r * size, top = n === B.over, text = !top && n.title.length > 30 ? n.title.slice(0, 28).trimEnd() + '…' : n.title;
    if (px < -60 || px > w + 60 || py < -20 || py > h + 20) continue;
    x.font = `${topic || top ? 650 : 500} ${topic ? 13.500 : 12.500}px ${font}`; const wide = x.measureText(text).width, bx = Math.max(6, Math.min(w - wide - 6, px - wide / 2)), by = py + r + 5, box = [bx - 3, by - 1, bx + wide + 3, by + 17];
    if (!top && taken.some(t => t[0] < box[2] && t[2] > box[0] && t[1] < box[3] && t[3] > box[1])) continue;
    taken.push(box); x.globalAlpha = top ? .94 : .55; x.fillStyle = '#0a0f16'; x.beginPath(); x.roundRect(bx - 5, by - 1, wide + 10, 19, 6); x.fill(); x.globalAlpha = 1; x.fillStyle = PAPER; x.textBaseline = 'top'; x.fillText(text, bx, by + 2);
  }
  x.globalAlpha = 1;
  for (const b of $('bac').children) { const n = B.nodes.find(n => n.id === 'a' + b.dataset.id); if (n) { b.style.transform = `translate(${X(n)}px, ${Y(n)}px)`; b.style.setProperty('--s', big); b.style.opacity = on && !on.has(n) ? .28 : 1; } }
}

// The clock. It runs only while the brain is on screen, and slows to 30 pictures a second once everything has settled.
let lastPaint = 0, lastSpark = 0;
function wake() { if (!B.frame && showing()) B.frame = requestAnimationFrame(beatBrain); }
function beatBrain(now) {
  B.frame = 0;
  if (!showing()) return;
  const moving = !calmNow() && !s.away, settling = B.heat > .02 || B.grab?.node;
  if (settling) { step(B.nodes, B.lines, B.grab?.node ? Math.max(B.heat, .35) : B.heat, within); B.heat *= .975; }
  if (B.fit) frameAll(1);
  if (!settling && moving && now - lastPaint < 30) return wake();
  if (moving) {
    B.sparks = B.sparks.filter(k => now - k.t < 900);
    if (B.lines.length && now - lastSpark > 260) { lastSpark = now; const busy = B.lines.filter(l => l.a.type === 'account' && state(l.a.a) === 'busy'), from = busy.length && Math.random() < .7 ? busy : B.lines; B.sparks.push({ l: from[Math.floor(Math.random() * from.length)], t: now, back: from !== busy && Math.random() < .5 }); }
      B.flares = B.flares.filter(f => now - f.t < 1100); if (B.flares.length < 22 && Math.random() < .5) B.flares.push({ i: Math.floor(Math.random() * cells().pts.length), t: now });
  } else B.sparks = B.flares = [];
  lastPaint = now; paintBrain(now);
  if (moving || B.heat > .02 || B.grab?.node) wake();
}
function under(e) {
  const r = $('bcv').getBoundingClientRect(), [x, y] = toWorld(e.clientX - r.left, e.clientY - r.top); let best = null, near = 1e9;
  for (const n of B.nodes) { const d = Math.hypot(n.x - x, n.y - y) - n.r; if (d < 8 / B.z && d < near) { near = d; best = n; } }
  return best;
}
function setupBrain() {
  const c = $('bcv'), box = $('brn');
  $('dva').onclick = () => desk.look({ brain: false }); $('dvb').onclick = () => desk.look({ brain: true });
  $('bzi').onclick = () => zoom(1.3); $('bzo').onclick = () => zoom(1 / 1.3); $('bzf').onclick = () => { B.fit = true; frameAll(1); wake(); };
  c.onpointerdown = e => { if (e.button) return; c.setPointerCapture(e.pointerId); const n = under(e); B.grab = { x: e.clientX, y: e.clientY, bx: B.x, by: B.y, on: n, node: null, far: false }; };
  c.onpointermove = e => {
    const g = B.grab;
    if (!g) { const n = under(e); if (n !== B.over) { B.over = n; box.classList.toggle('hot', !!n); wake(); } return; }
    if (!g.far && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) return;
    g.far = true; B.fit = false; box.classList.add('drag');
    if (g.on) { const r = c.getBoundingClientRect(); g.node = g.on; g.on.held = true; [g.on.x, g.on.y] = toWorld(e.clientX - r.left, e.clientY - r.top); } else { B.x = g.bx - (e.clientX - g.x) / B.z; B.y = g.by - (e.clientY - g.y) / B.z; }
    wake();
  };
  const drop = () => { const g = B.grab; B.grab = null; box.classList.remove('drag'); if (g?.node) { g.node.held = false; B.heat = Math.max(B.heat, calmNow() ? 0 : .2); } wake(); return g; };
  c.onpointerup = e => {
    const g = drop(), n = g?.on; if (!g || g.far) return;
    if (!n) { if (B.topic) pick(chosen); } else if (n.type === 'chat') desk.open(n.a.id, n.url); else if (n.of) { B.topic = B.topic === n.id ? '' : n.id; choose(chosen); } else if (n.a.id !== chosen || B.topic) pick(n.a.id);
  };
  c.onpointercancel = drop; c.onpointerleave = () => { if (!B.grab && B.over) { B.over = null; box.classList.remove('hot'); wake(); } };
  c.ondblclick = e => { const n = under(e); if (n?.type === 'account') desk.go(n.a.id); };
  c.addEventListener('wheel', e => { e.preventDefault(); const r = c.getBoundingClientRect(); zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) / 420), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  new ResizeObserver(() => { if (B.fit) frameAll(1); wake(); }).observe(c);
}
if (typeof module !== 'undefined') module.exports = { topics, step, folders };
