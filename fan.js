// Bubbles on little springs. Each has a home spot (worked out in lib.js); the mouse pulls the near ones towards it.
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const nav = document.getElementById('fan'), body = document.body, HOLD = 750, CORNER = { x: 30, y: -20 };
let s = null, bubbles = [], mouse = null, frame = 0, opened = 0, drawn = '', holding = null, timer = 0;
const lively = () => s.look.motion && !s.calm;
const ICONS = { dash: 'M3 3h7v9H3zM12 3h7v5h-7zM3 14h7v5H3zM12 10h7v9h-7z', side: 'M3 4h16v2.500H3zM3 9.750h10v2.500H3zM3 15.500h16V18H3zM19 7.500v7l-4-3.500z', gear: 'M9.500 2h3l.5 2.600 1.900.800 2.200-1.500 2.100 2.100-1.500 2.200.800 1.900 2.500.400v3l-2.500.500-.8 1.900 1.500 2.200-2.100 2.100-2.200-1.500-1.900.800-.5 2.500h-3L9 19.500l-1.900-.8-2.200 1.500-2.100-2.100 1.500-2.200-.8-1.900L1 13.500v-3l2.500-.4.800-1.900-1.500-2.200 2.100-2.100 2.200 1.500 1.900-.8zM11 8a3.200 3.200 0 1 0 0 6.400A3.200 3.200 0 0 0 11 8z' };
function icon(d) {
  const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(v.namespaceURI, 'path');
  v.setAttribute('viewBox', '0 0 22 22'); v.setAttribute('width', '20'); p.setAttribute('d', d); v.append(p); return v;
}
function ring() {
  const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), c = document.createElementNS(v.namespaceURI, 'circle');
  v.setAttribute('viewBox', '0 0 40 40'); v.setAttribute('class', 'r'); c.setAttribute('pathLength', '100');
  for (const k of ['cx', 'cy']) c.setAttribute(k, '20'); c.setAttribute('r', '18'); v.append(c); return v;
}
function bubble(spot, name, face, pick, color) {
  const e = el('button', 'b'), f = el('span', 'f'); f.append(face); e.append(f, el('span', 'n', name));
  e.style.setProperty('--d', spot.d + 'px'); if (color) e.style.setProperty('--a', color);
  e.setAttribute('aria-label', name); e.onclick = pick;
  return { e, pick, home: spot, x: CORNER.x, y: CORNER.y, vx: 0, vy: 0, phase: Math.random() * 6 };
}
function build() {
  const now = JSON.stringify([s.accounts.map(a => [a.id, a.label, a.badge, a.color, a.icon]), s.fan, s.active, s.dash, s.services, s.look]);
  if (now === drawn) return;
  drawn = now; stop();
  const old = bubbles, { spots } = s.fan;
  body.dataset.theme = s.look.theme; body.style.setProperty('--reach', s.fan.reach);
  bubbles = [
    bubble(spots[0], 'Dashboard', icon(ICONS.dash), () => desk.dashboard()),
    bubble(spots[1], 'Show sidebar', icon(ICONS.side), () => desk.tuck()),
    bubble(spots[2], 'Settings', icon(ICONS.gear), () => desk.settings()),
    ...s.accounts.map((a, i) => {
      const b = bubble(spots[i + 3], a.label, a.badge || [...a.label][0].toUpperCase(), () => desk.go(a.id), a.color), f = b.e.querySelector('.f');
      if (a.icon) { const g = el('img'); g.src = a.icon; g.alt = ''; f.append(g); }
      if (s.look.buddy) { b.eyes = el('span', 'e'); b.eyes.append(el('i'), el('i')); f.append(b.eyes); }
      b.e.setAttribute('aria-label', `${a.label}, ${a.kind}`); b.e.dataset.id = a.id; b.e.prepend(ring());
      if (!s.dash && a.id === s.active) b.e.setAttribute('aria-current', 'true'); else b.hold = true;
      return b;
    })];
  bubbles.slice(0, 3).forEach(b => b.e.classList.add('tool'));
  if (old.length === bubbles.length) bubbles.forEach((b, i) => Object.assign(b, { x: old[i].x, y: old[i].y }));
  nav.replaceChildren(...bubbles.map(b => b.e));
}
function place(b) { b.e.style.transform = `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px)`; }
function tick(now) {
  const open = s.fanOpen, over = holding;
  let busy = false;
  bubbles.forEach((b, i) => {
    let tx = CORNER.x, ty = CORNER.y;
    if (open && now - opened > i * 28) {
      tx = b.home.x + Math.sin(now / 700 + b.phase) * 2.5; ty = b.home.y + Math.cos(now / 800 + b.phase) * 2.5;
      if (mouse) {
        const dx = mouse.x - tx, dy = mouse.y - ty, far = Math.hypot(dx, dy) || 1, pull = Math.max(0, 1 - far / 170);
        tx += dx * pull * .3; ty += dy * pull * .3;
        // The bubble under the mouse pushes its neighbours aside, so they never pile up.
        if (over && over !== b) { const ox = tx - over.x, oy = ty - over.y, o = Math.hypot(ox, oy) || 1, push = Math.max(0, 100 - o) * .5; tx += ox / o * push; ty += oy / o * push; }
      }
    }
    b.vx = (b.vx + (tx - b.x) * .13) * .76; b.vy = (b.vy + (ty - b.y) * .13) * .76;
    b.x += b.vx; b.y += b.vy;
    if (Math.abs(b.x - tx) + Math.abs(b.y - ty) > .5) busy = true;
    place(b);
    if (b.eyes && mouse) { const a = Math.atan2(mouse.y - b.y + b.home.d / 2, mouse.x - b.x); b.eyes.style.setProperty('--ex', Math.cos(a) * 3 + 'px'); b.eyes.style.setProperty('--ey', Math.sin(a) * 3 + 'px'); }
  });
  frame = open || busy ? requestAnimationFrame(tick) : 0;
}
function run() {
  cancelAnimationFrame(frame); frame = 0;
  if (lively()) frame = requestAnimationFrame(tick);
  else for (const b of bubbles) { b.x = b.home.x; b.y = b.home.y; place(b); }
}
// Rest the mouse on an account and a ring fills around it; when it is full, that account opens. Moving starts it again.
function stop() { clearTimeout(timer); holding?.e.classList.remove('hold'); holding = null; }
function rest(b) {
  stop(); holding = b;
  if (!b?.hold || !lively() || !s.look.rest) return;
  timer = setTimeout(() => { b.e.classList.add('hold'); timer = setTimeout(() => { if (s.fanOpen && holding === b) { stop(); b.pick(); } }, HOLD); }, 250);
}
let from = null;
document.onpointermove = e => {
  mouse = { x: e.clientX, y: e.clientY };
  const b = bubbles.find(b => b.e.contains(e.target)) || null;
  if (b !== holding || !from || Math.hypot(mouse.x - from.x, mouse.y - from.y) > 6) { from = mouse; rest(b); }
};
document.documentElement.onpointerleave = () => { mouse = null; stop(); };
document.onclick = e => { if (!e.target.closest('.b')) desk.fan(false); };
document.onkeydown = e => { if (e.key === 'Escape') desk.fan(false); };
desk.onState(n => {
  const was = s?.fanOpen; s = n;
  if (!s.tuck) return;
  build(); body.classList.toggle('open', s.fanOpen);
  if (s.fanOpen && !was) { opened = performance.now(); mouse = from = null; for (const b of bubbles) Object.assign(b, { ...CORNER, vx: 0, vy: 0 }); }
  if (!s.fanOpen) { mouse = null; stop(); }
  run();
});
desk.ready();
