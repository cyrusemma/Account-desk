// The taskbar icon wears the colour of the account you are in, with the service's logo on a small badge.
// The pictures are drawn once for each account. After that main.js only swaps between them, which costs next to nothing.
let faceKey = '';
const paint = async (src, n, draw) => {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  let g = null; if (src) { g = new Image(); g.src = src; await g.decode(); }
  draw(x, g); return c.toDataURL('image/png');
};
const svg = t => 'data:image/svg+xml,' + encodeURIComponent(t);
async function taskbar() {
  const own = s.look.face !== false, a = own && !s.dash && !s.set && !s.talking ? act() : null, ready = s.accounts.filter(c => s.live[c.id]?.done).length;
  const key = JSON.stringify([a?.color, a?.icon, a?.badge, a?.id, ready, s.px, own]);
  if (key === faceKey) return; faceKey = key;
  const n = Math.round(32 * s.px), m = Math.round(16 * s.px), frames = {};
  for (const look of ['open', 'blink', 'left', 'right']) frames[look] = await paint(svg(portrait(a?.color || '#ffd23f', { look, small: n < 40 })), n, (x, g) => x.drawImage(g, 0, 0, n, n));
  let badge = '', what = '';
  if (ready) {
    what = ready === 1 ? '1 answer ready' : ready + ' answers ready';
    badge = await paint('', m, x => { x.fillStyle = '#12833f'; x.beginPath(); x.arc(m / 2, m / 2, m / 2, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = `700 ${Math.round(m * .72)}px "Segoe UI", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ready > 9 ? '9+' : ready, m / 2, m * .54); });
  } else if (a) {
    what = a.label; const r = a.icon ? await judge(a.icon).catch(() => null) : null;
    badge = await paint(r?.src || '', m, (x, g) => { x.fillStyle = r?.pale ? '#17130f' : '#fff'; x.beginPath(); x.arc(m / 2, m / 2, m / 2, 0, 7); x.fill(); if (g) x.drawImage(g, m * .17, m * .17, m * .66, m * .66); else { x.fillStyle = '#17130f'; x.font = `700 ${Math.round(m * .66)}px "Segoe UI", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(a.badge || [...a.label][0].toUpperCase(), m / 2, m * .54); } });
  }
  if (key === faceKey) desk.face({ frames, badge, what });
}
