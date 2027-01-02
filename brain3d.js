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
  // The inner parts are drawn first and the outside over them, so their triangles are kept apart.
  const inner = [], outer = []; for (let i = 0; i < m * 3; i += 3) (part[tri[i]] >= 8 && part[tri[i]] !== 12 ? inner : outer).push(tri[i], tri[i + 1], tri[i + 2]);
  // The middle of each part: on the side it is on, and on the surface for its name.
  for (const p of PARTS) for (const side of [1, -1]) { const t = [0, 0, 0, 0]; for (let i = 0; i < n; i++) if (part[i] === p.n && (pos[i * 3] * side > 0)) { t[0] += pos[i * 3]; t[1] += pos[i * 3 + 1]; t[2] += pos[i * 3 + 2]; t[3]++; } Shape.mid[p.id + side] = t.slice(0, 3).map(q => q / t[3]); }
  Shape.at = { n, pos, nor, part, bend, inner: inner.length, order: new Uint16Array([...inner, ...outer]) };
});

// The sum for one look at the brain. c: { yaw, pitch, z (size), x, y (moved), up (floating), K (units), w, h }
Shape.turn = c => {
  const a = Math.cos(c.yaw), b = Math.sin(c.yaw), d = Math.cos(c.pitch), e = Math.sin(c.pitch), D = c.K * 4.2;
  return (x, y, z) => { const X = x * a + z * b, q = z * a - x * b, Y = y * d - q * e, Z = y * e + q * d, k = D / (D - Z); return { x: c.w / 2 + c.x + X * k * c.z, y: c.h / 2 + c.y - (Y + c.up) * k * c.z, k, z: Z }; };
};
const VERT = `attribute vec3 pos, nor; attribute float part, bend; uniform vec4 turn, view; uniform vec3 look; uniform vec3 tint[13]; uniform float hot[13];
varying vec3 n, c; varying float b, h;
vec3 spin(vec3 v) { float X = v.x * turn.x + v.z * turn.y, q = v.z * turn.x - v.x * turn.y; return vec3(X, v.y * turn.z - q * turn.w, v.y * turn.w + q * turn.z); }
void main() { int i = int(part + .5); c = tint[i]; h = hot[i]; b = bend; n = spin(nor); vec3 p = spin(pos); float w = 4.2 - p.z; gl_Position = vec4(p.x * 4.2 * view.x + look.x * w, (p.y + look.z) * 4.2 * view.y + look.y * w, -p.z / 1.6 * w, w); }`;
const FRAG = `precision mediump float; varying vec3 n, c; varying float b, h; uniform float solid;
void main() {
  vec3 m = normalize(n); float face = max(m.z, 0.0), rim = pow(1.0 - face, 2.2), key = max(dot(m, normalize(vec3(-.45, .75, .55))), 0.0), fold = smoothstep(.42, .78, b);
  vec3 col = c * (.09 + .46 * key) * (1.0 - .72 * fold) + c * rim * .85 + vec3(1.0) * pow(max(dot(m, normalize(vec3(-.3, .6, 1.0))), 0.0), 26.0) * .13 * (1.0 - fold);
  col *= .55 + .75 * h; float a = mix(.60 + .3 * rim, 1.0, solid) * mix(.35, 1.0, min(h * 1.6, 1.0));
  gl_FragColor = vec4(col * a, a);
}`;
// Draws the brain. tint: 13 colours as [r, g, b] from 0 to 1. hot: 13 numbers, 0 is faded and 1 is lit. Returns false when the computer cannot do 3D.
Shape.draw = (c, tint, hot) => {
  const cv = $('bgl'), M = Shape.at, p = Math.min(devicePixelRatio, 1.5), W = Math.round(c.w * p), H = Math.round(c.h * p);
  if (!M || Shape.none) return false;
  if (!Shape.gl) {
    const g = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!g) { Shape.none = true; return false; } if (g.isContextLost()) return true;
    const prog = g.createProgram(); [VERT, FRAG].forEach((t, i) => { const q = g.createShader(i ? g.FRAGMENT_SHADER : g.VERTEX_SHADER); g.shaderSource(q, t); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(q)); g.attachShader(prog, q); });
    ['pos', 'nor', 'part', 'bend'].forEach((a, i) => g.bindAttribLocation(prog, i, a)); g.linkProgram(prog); if (!g.getProgramParameter(prog, g.LINK_STATUS)) { Shape.none = true; return false; }
    [[M.pos, 3, g.FLOAT, false], [M.nor, 3, g.FLOAT, false], [M.part, 1, g.UNSIGNED_BYTE, false], [M.bend, 1, g.UNSIGNED_BYTE, true]].forEach(([d, k, t, one], i) => { g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, k, t, one, 0, 0); });
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, M.order, g.STATIC_DRAW); g.useProgram(prog);
    Shape.gl = g; Shape.spot = Object.fromEntries(['turn', 'view', 'look', 'tint', 'hot', 'solid'].map(k => [k, g.getUniformLocation(prog, k)]));
    g.enable(g.DEPTH_TEST); g.enable(g.CULL_FACE); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); Shape.gl = null; }, { once: true });
  }
  const g = Shape.gl, u = Shape.spot, k = c.K * c.z; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.depthMask(true); g.colorMask(true, true, true, true); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
  g.uniform4f(u.turn, Math.cos(c.yaw), Math.sin(c.yaw), Math.cos(c.pitch), Math.sin(c.pitch)); g.uniform4f(u.view, 2 * k / c.w, 2 * k / c.h, 0, 0); g.uniform3f(u.look, 2 * c.x / c.w, -2 * c.y / c.h, c.up / c.K);
  g.uniform3fv(u.tint, tint.flat()); g.uniform1fv(u.hot, hot);
  const rest = M.order.length - M.inner;
  g.depthFunc(g.LESS); g.uniform1f(u.solid, 1); g.drawElements(g.TRIANGLES, M.inner, g.UNSIGNED_SHORT, 0);
  // First find the nearest surface, then paint only that, so the far side does not show through.
  g.clear(g.DEPTH_BUFFER_BIT); g.colorMask(false, false, false, false); g.drawElements(g.TRIANGLES, rest, g.UNSIGNED_SHORT, M.inner * 2);
  g.colorMask(true, true, true, true); g.depthFunc(g.EQUAL); g.uniform1f(u.solid, 0); g.drawElements(g.TRIANGLES, rest, g.UNSIGNED_SHORT, M.inner * 2);
  return true;
};
// Which part is under this point of the screen.
Shape.pick = (c, sx, sy) => {
  const M = Shape.at, to = Shape.turn(c); if (!M) return null; let best = null, front = -1e9; const near = 9 + 5 * c.z * c.K / 300;
  for (let i = 0; i < M.n; i += 2) { if (M.part[i] >= 7 && M.part[i] < 12) continue; const q = to(M.pos[i * 3] * c.K, M.pos[i * 3 + 1] * c.K, M.pos[i * 3 + 2] * c.K); if (q.z > front && Math.abs(q.x - sx) < near && Math.abs(q.y - sy) < near) { front = q.z; best = M.part[i]; } }
  return PARTS.find(p => p.n === best) || null;
};
if (typeof module !== 'undefined') module.exports = { PARTS, JOBS, route, crew };
