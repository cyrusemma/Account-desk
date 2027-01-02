// The 3D brain: its real parts, what each one does in your head and in this app, and the drawing of it (WebGL).
// Shape.turn() says where a point of the brain lands on the screen. The dots in brain.js use the same sum, so they sit inside the shape.

// at: the numbers used in brain-mesh.js. A part with "job" is done by one of your accounts; the others are done by the app itself.
const PARTS = [
  { id: 'plan', n: 0, name: 'Frontal lobe', job: 'Planner', head: 'Plans, decides, and keeps you on what you meant to do.', here: 'Plans, decisions and next steps.', words: 'plan planning decide decision choose strategy steps schedule roadmap goal goals priorities organise organize next week today tomorrow should' },
  { id: 'build', n: 1, name: 'Motor strip', job: 'Builder', head: 'Sends the orders that move your body.', here: 'Code, fixes and anything that has to be made to work.', words: 'code coding app website site bug error fix build function script python javascript html css sql api github deploy install program database server' },
  { id: 'sort', n: 2, name: 'Parietal lobe', job: 'Analyst', head: 'Puts touch, space and numbers together into one picture.', here: 'Numbers, budgets, tables and comparing things.', words: 'budget number numbers cost costs price prices calculate sum percent table spreadsheet excel compare data chart money sales profit average total analyse analyze maths math' },
  { id: 'write', n: 3, name: 'Language areas', job: 'Writer', head: 'Finds words and understands them. In most people this is on the left side.', here: 'Messages, posts, letters, stories and translations.', words: 'write writing email letter message post caption speech story script essay translate rewrite shorten wording description reply blog poem slogan title' },
  { id: 'study', n: 4, name: 'Temporal lobe', job: 'Researcher', head: 'Knows facts, names and faces, and helps them stay in memory.', here: 'Finding out, explaining and studying.', words: 'research explain what who why history study learn exam biology science facts find source sources summary summarise summarize meaning difference lesson teach' },
  { id: 'see', n: 5, name: 'Occipital lobe', job: 'Designer', head: 'Turns what your eyes take in into what you see.', here: 'Pictures, colours, posters and how things look.', words: 'design logo colour color colours colors poster image picture photo video flyer layout look visual font fonts draw art banner thumbnail style' },
  { id: 'check', n: 6, name: 'Cerebellum', job: 'Checker', head: 'Compares what you meant to do with what happened, and corrects it.', here: 'Checking work, finding mistakes and testing.', words: 'check review test proofread correct mistake mistakes grammar verify wrong improve feedback double audit spelling' },
  { id: 'link', n: 8, name: 'Corpus callosum', does: 'The bridge', head: 'The thick band of fibres that lets the two halves talk to each other.', here: 'Talk. When accounts pass answers to each other, the messages cross here.' },
  { id: 'route', n: 9, name: 'Thalamus', does: 'The switchboard', head: 'Almost everything you sense passes through here and is sent to the right place.', here: 'Chooses which part your question goes to, from the words in it.' },
  { id: 'keep', n: 10, name: 'Hippocampus', does: 'Memory', head: 'Turns what just happened into memories you can find again.', here: 'Your chats by title. One shared memory for every account is planned and not built yet.' },
  { id: 'guard', n: 11, name: 'Amygdala', does: 'The alarm', head: 'Notices danger before you have thought about it.', here: 'Stops Talk when an account hits a limit, is signed out or shows a security check.' },
  { id: 'pulse', n: 12, name: 'Brainstem', does: 'The pulse', head: 'Keeps your heart and breathing going without you thinking of it.', here: 'Sees who is writing, lets unused accounts sleep, and brings updates.' },
];
const JOBS = PARTS.filter(p => p.job);
// Reads a question and says which job it is for, and which word decided it. Nothing leaves the computer for this.
function route(text) {
  const said = (String(text).toLowerCase().match(/[\p{L}]+/gu) || []); let best = null;
  for (const p of JOBS) { const has = new Set(p.words.split(' ')), hits = said.filter(w => has.has(w)); const score = hits.length + (hits.length && said.indexOf(hits[0]) < 3 ? .5 : 0); if (score > (best?.score || 0)) best = { part: p, score, word: hits[0] }; }
  return best || { part: JOBS[0], score: 0, word: '' };
}
// Who does each job: the account you chose, or else they are shared out in turn.
function crew(accounts, chosen = {}) { const can = accounts.filter(a => a.service !== 'other'); return Object.fromEntries(JOBS.map((p, i) => [p.id, can.find(a => a.id === chosen?.[p.id])?.id || can[i % can.length]?.id || ''])); }

const Shape = { at: null, gl: null, wait: null, mid: {} };
// Loads the shape the first time the brain is opened.
Shape.load = () => Shape.wait ||= new Promise((ok, no) => { const t = document.createElement('script'); t.src = 'brain-mesh.js'; t.onload = ok; t.onerror = no; document.head.append(t); }).then(() => {
  const raw = Uint8Array.from(atob(BRAIN_MESH), c => c.charCodeAt(0)).buffer, [n, m] = new Uint32Array(raw, 0, 2), v = new Int16Array(raw, 8, n * 3), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const tri = new Uint16Array(raw, 8 + n * 6, m * 3), part = new Uint8Array(raw, 8 + n * 6 + m * 6, n), bend = new Uint8Array(raw, 8 + n * 7 + m * 6, n);
  for (let i = 0; i < n * 3; i++) pos[i] = v[i] / 27000;
  for (let i = 0; i < m * 3; i += 3) {
    const a = tri[i] * 3, b = tri[i + 1] * 3, c = tri[i + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
    for (const k of [a, b, c]) { nor[k] += x; nor[k + 1] += y; nor[k + 2] += z; }
  }
  for (let i = 0; i < n * 3; i += 3) { const d = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= d; nor[i + 1] /= d; nor[i + 2] /= d; }
  // The middle of each part: on the side it is on, and on the surface for its name.
  for (const p of PARTS) for (const side of [1, -1]) { const t = [0, 0, 0, 0]; for (let i = 0; i < n; i++) if (part[i] === p.n && (pos[i * 3] * side > 0)) { t[0] += pos[i * 3]; t[1] += pos[i * 3 + 1]; t[2] += pos[i * 3 + 2]; t[3]++; } Shape.mid[p.id + side] = t.slice(0, 3).map(q => q / t[3]); }
  Shape.at = { n, pos, nor, part, bend, order: new Uint16Array(tri) };
});

// The sum for one look at the brain. c: { yaw, pitch, z (size), x, y (moved), up (floating), K (units), w, h }
Shape.turn = c => {
  const a = Math.cos(c.yaw), b = Math.sin(c.yaw), d = Math.cos(c.pitch), e = Math.sin(c.pitch), D = c.K * 4.2;
  return (x, y, z) => { const X = x * a + z * b, q = z * a - x * b, Y = y * d - q * e, Z = y * e + q * d, k = D / (D - Z); return { x: c.w / 2 + c.x + X * k * c.z, y: c.h / 2 + c.y - (Y + c.up) * k * c.z, k, z: Z }; };
};
// A hologram: light only, so you see through it. The skin glows at its edges and along its folds, and channels of light run inside.
const SPIN = `uniform vec4 turn, view; uniform vec3 look; uniform vec3 tint[13]; uniform float hot[13]; uniform mediump float time, dots;
vec3 spin(vec3 v) { float X = v.x * turn.x + v.z * turn.y, q = v.z * turn.x - v.x * turn.y; return vec3(X, v.y * turn.z - q * turn.w, v.y * turn.w + q * turn.z); }
vec4 place(vec3 p) { float w = 4.2 - p.z; return vec4(p.x * 4.2 * view.x + look.x * w, (p.y + look.z) * 4.2 * view.y + look.y * w, -p.z / 1.6 * w, w); }
vec3 beam(vec3 c) { float m = dot(c, vec3(.333)); return max(mix(vec3(m), c, 1.35), 0.0) + vec3(.0, .05, .09); }`;
const SKIN = [`attribute vec3 pos, nor; attribute float part, bend; ${SPIN}
varying vec3 n, c; varying float b, h, high;
void main() { int i = int(part + .5); c = beam(tint[i]); h = hot[i]; b = bend; high = pos.y; n = spin(nor); gl_Position = place(spin(pos)); gl_PointSize = dots; }`,
`precision mediump float; varying vec3 n, c; varying float b, h, high; uniform float time, dots;
void main() {
  float face = abs(normalize(n).z), near = gl_FrontFacing || dots > 0.0 ? 1.0 : .45, rim = pow(1.0 - face, 2.6);
  float fold = smoothstep(.50, .60, b) * (1.0 - smoothstep(.62, .82, b)), sweep = exp(-pow((high - 1.1 + mod(time * .22, 2.6)) * 9.0, 2.0)), scan = .82 + .18 * sin(gl_FragCoord.y * 1.9);
  if (dots > 0.0 && length(gl_PointCoord - .5) > .5) discard;
  float g = dots > 0.0 ? .62 * near * (n.z > 0.0 ? 1.0 : .3) + sweep * .5 : (.010 + rim * .17 + fold * .035 + sweep * .05) * near;
  float lit = h * h * 1.5; vec3 col = mix(c, vec3(1.0), rim * .25) * g * scan * (.08 + lit) + c * max(h - 1.0, 0.0) * .7 * near * (dots > 0.0 ? 0.0 : 1.0) * (1.0 - face * .5);
  gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)) * .5);
}`];
// Light runs along each channel: slow and faint when a part rests, bright when its account is writing.
const ROAD = [`attribute vec3 pos; attribute vec3 way; ${SPIN}
varying vec3 c; varying float t, h; void main() { int i = int(way.z + .5); c = beam(tint[i]); h = hot[i]; t = way.x * 1.6 - time * .32 + way.y; vec3 p = spin(pos); gl_Position = place(p); h *= .62 + .42 * p.z; }`,
`precision mediump float; varying vec3 c; varying float t, h; void main() { float p = pow(fract(t), 14.0), l = h * h; vec3 col = c * (.10 + .1 * l) * min(l * 3.0, 1.0) + mix(c, vec3(1.0), .55) * p * (.25 + l) * min(l * 3.0, 1.0); gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)) * .6); }`];
// The channels, laid the way the big bundles of fibres run: from the switchboard out to the surface, across the bridge to the other half, and from part to part on one side.
function channels(M) {
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, by = {}, out = []; for (let i = 0; i < M.n; i++) if (M.part[i] < 7) (by[M.part[i] + (M.pos[i * 3] > 0 ? 'l' : 'r')] ||= []).push(i);
  const at = (k, deep) => { const i = by[k][Math.floor(rnd() * by[k].length)] * 3; return [M.pos[i] * deep, M.pos[i + 1] * deep, M.pos[i + 2] * deep]; }, mid = (id, side) => Shape.mid[id + side];
  const lay = (a, b, c, d, part) => { const off = rnd(), N = 22; let was = null; for (let k = 0; k <= N; k++) { const t = k / N, u = 1 - t, p = [0, 1, 2].map(q => u * u * u * a[q] + 3 * u * u * t * b[q] + 3 * u * t * t * c[q] + t * t * t * d[q]), v = [...p, t, off, part]; if (was) out.push(...was, ...v); was = v; } };
  const mix = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t), up = (p, y) => [p[0], p[1] + y, p[2]];
  for (const [s, side] of [['l', 1], ['r', -1]]) for (let p = 0; p < 7; p++) {
    for (let k = 0; k < [34, 18, 30, 18, 18, 14, 16][p]; k++) { const a = p === 6 ? mid('pulse', side) : mid('route', side), d = at(p + s, .93); lay(a, up(mix(a, d, .25), p === 6 ? 0 : .16), mix(a, d, .7), d, p); }
    if (p !== 6) for (let k = 0; k < 9; k++) { const q = (p + 1 + Math.floor(rnd() * 5)) % 6, a = at(p + s, .9), d = at(q + s, .9); lay(a, a.map(v => v * .62), d.map(v => v * .62), d, p); }
  }
  for (const p of [0, 0, 1, 2, 2, 5]) for (let k = 0; k < 7; k++) { const a = at(p + 'l', .9), d = at(p + 'r', .9), top = mid('link', 1)[1] + .05, z = Math.max(-.4, Math.min(.4, (a[2] + d[2]) * .36)); lay(a, [.12, top, z], [-.12, top, z], d, p); }
  return out;
}
// The net on the surface: small nodes, each joined to the nearest ones by a hair-thin line.
function net(M) {
  let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, all = [], took = new Map(), cell = .062, key = (x, y, z) => x + ',' + y + ',' + z, spot = i => [0, 1, 2].map(k => M.pos[i * 3 + k]), out = [], nodes = [];
  for (let i = 0; i < M.n; i++) if (M.part[i] < 7 || M.part[i] === 12) all.push(i); for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  const around = p => { const c = p.map(v => Math.floor(v / cell)), l = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) l.push(...(took.get(key(c[0] + a, c[1] + b, c[2] + d)) || [])); return l; }, gap = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  for (const i of all) { const p = spot(i); if (around(p).some(n => gap(n.p, p) < cell)) continue; const n = { i, p }, k = key(...p.map(v => Math.floor(v / cell))); took.set(k, [...took.get(k) || [], n]); nodes.push(n); }
  for (const n of nodes) { const close = nodes.filter(m => m !== n && m.p[0] * n.p[0] > 0 && gap(m.p, n.p) < cell * 2.2).sort((a, b) => gap(a.p, n.p) - gap(b.p, n.p)).slice(0, 4); for (const m of close) { if (m.to?.has(n)) continue; (n.to ||= new Set()).add(m); const off = rnd(), part = M.part[n.i]; out.push(...n.p, 0, off, part, ...m.p, .3, off, part); } }
  return { lines: out, nodes: new Uint16Array(nodes.map(n => n.i)) };
}
// Draws the brain. tint: 13 colours as [r, g, b] from 0 to 1. hot: 13 numbers, 0 is faded and 1 is lit. time: seconds, 0 when nothing may move. Returns false when the computer cannot do 3D.
Shape.draw = (c, tint, hot, time = 0) => {
  const cv = $('bgl'), M = Shape.at, p = Math.min(devicePixelRatio, 1.5), W = Math.round(c.w * p), H = Math.round(c.h * p);
  if (!M || Shape.none) return false;
  if (!Shape.gl) {
    const g = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!g) { Shape.none = true; return false; } if (g.isContextLost()) return true;
    const make = (src, names) => { const q = g.createProgram(); src.forEach((t, i) => { const s = g.createShader(i ? g.FRAGMENT_SHADER : g.VERTEX_SHADER); g.shaderSource(s, t); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(s)); g.attachShader(q, s); }); names.forEach((a, i) => g.bindAttribLocation(q, i, a)); g.linkProgram(q); return g.getProgramParameter(q, g.LINK_STATUS) ? { q, at: Object.fromEntries(['turn', 'view', 'look', 'tint', 'hot', 'time', 'dots'].map(k => [k, g.getUniformLocation(q, k)])) } : null; };
    const skin = make(SKIN, ['pos', 'nor', 'part', 'bend']), road = make(ROAD, ['pos', 'way']); if (!skin || !road) { Shape.none = true; return false; }
    const put = (d, kind = g.ARRAY_BUFFER) => { const b = g.createBuffer(); g.bindBuffer(kind, b); g.bufferData(kind, d, g.STATIC_DRAW); return b; }, web = net(M), fibres = new Float32Array([...channels(M), ...web.lines]);
    Shape.kit = { skin, road, count: fibres.length / 6, fibres: put(fibres), skins: [[put(M.pos), 3, g.FLOAT, false], [put(M.nor), 3, g.FLOAT, false], [put(M.part), 1, g.UNSIGNED_BYTE, false], [put(M.bend), 1, g.UNSIGNED_BYTE, true]], order: put(M.order, g.ELEMENT_ARRAY_BUFFER), dots: put(web.nodes, g.ELEMENT_ARRAY_BUFFER), many: web.nodes.length };
    for (let i = 0; i < 2; i++) g.enableVertexAttribArray(i);
    Shape.gl = g; g.disable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); Shape.gl = null; }, { once: true });
  }
  const g = Shape.gl, K = Shape.kit, k = c.K * c.z; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
  const use = (m, dots) => { const u = m.at; g.useProgram(m.q); g.uniform4f(u.turn, Math.cos(c.yaw), Math.sin(c.yaw), Math.cos(c.pitch), Math.sin(c.pitch)); g.uniform4f(u.view, 2 * k / c.w, 2 * k / c.h, 0, 0); g.uniform3f(u.look, 2 * c.x / c.w, -2 * c.y / c.h, c.up / c.K); g.uniform3fv(u.tint, tint.flat()); g.uniform1fv(u.hot, hot); g.uniform1f(u.time, time % 1000); if (u.dots) g.uniform1f(u.dots, dots); };
  use(K.road, 0); g.disableVertexAttribArray(2); g.disableVertexAttribArray(3); g.bindBuffer(g.ARRAY_BUFFER, K.fibres); g.vertexAttribPointer(0, 3, g.FLOAT, false, 24, 0); g.vertexAttribPointer(1, 3, g.FLOAT, false, 24, 12); g.drawArrays(g.LINES, 0, K.count);
  use(K.skin, 0); K.skins.forEach(([b, size, type, one], i) => { g.bindBuffer(g.ARRAY_BUFFER, b); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, size, type, one, 0, 0); });
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, K.order); g.drawElements(g.TRIANGLES, M.order.length, g.UNSIGNED_SHORT, 0);
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, K.dots); g.uniform1f(K.skin.at.dots, 2.6 * p * Math.max(1, Math.min(1.6, c.z * c.K / c.h * 2))); g.drawElements(g.POINTS, K.many, g.UNSIGNED_SHORT, 0);
  return true;
};
// Which part is under this point of the screen.
Shape.pick = (c, sx, sy) => {
  const M = Shape.at, to = Shape.turn(c); if (!M) return null; let best = null, front = -1e9; const near = 9 + 5 * c.z * c.K / 300;
  for (let i = 0; i < M.n; i += 2) { if (M.part[i] >= 7 && M.part[i] < 12) continue; const q = to(M.pos[i * 3] * c.K, M.pos[i * 3 + 1] * c.K, M.pos[i * 3 + 2] * c.K); if (q.z > front && Math.abs(q.x - sx) < near && Math.abs(q.y - sy) < near) { front = q.z; best = M.part[i]; } }
  return PARTS.find(p => p.n === best) || null;
};
if (typeof module !== 'undefined') module.exports = { PARTS, JOBS, route, crew };
