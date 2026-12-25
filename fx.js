// The swoosh: a picture of the page you are leaving breaks into dots that sweep away, uncovering the next page.
// The picture only exists in memory for that moment. It is never saved.
const c = document.getElementById('c'), x = c.getContext('2d');
let run = 0;
desk.onSwoosh(async ({ img, color }) => {
  const mine = ++run, W = innerWidth, H = innerHeight, pic = new Image();
  pic.src = img; await pic.decode();
  if (mine !== run) return;
  c.width = W; c.height = H; x.drawImage(pic, 0, 0, W, H);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (mine !== run) return;
    desk.fx('ready');
    const size = Math.max(14, Math.sqrt(W * H / 2200)), cols = Math.ceil(W / size), rows = Math.ceil(H / size), kx = pic.naturalWidth / W, ky = pic.naturalHeight / H;
    // One pixel per dot gives each dot its colour. Pale dots would vanish on a pale page, so they take the next account's colour.
    const tiny = document.createElement('canvas'), t = tiny.getContext('2d', { willReadFrequently: true }); tiny.width = cols; tiny.height = rows; t.drawImage(pic, 0, 0, cols, rows);
    const px = t.getImageData(0, 0, cols, rows).data, dots = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const p = (j * cols + i) * 4, pale = px[p] + px[p + 1] + px[p + 2] > 600;
      dots.push({ x: i * size, y: j * size, wait: (1 - i / cols) * .42 + Math.random() * .1, up: Math.random() - .62, far: .35 + Math.random() * .5, big: .35 + Math.random() * .75, fill: pale || Math.random() < .3 ? color : `rgb(${px[p]},${px[p + 1]},${px[p + 2]})` });
    }
    const start = performance.now(), LONG = 760;
    (function frame(now) {
      if (mine !== run) return;
      const k = Math.min(1, Math.max(0, now - start) / LONG);
      x.clearRect(0, 0, W, H); x.globalAlpha = 1;
      for (const d of dots) if (k <= d.wait) x.drawImage(pic, d.x * kx, d.y * ky, size * kx, size * ky, d.x, d.y, size + .6, size + .6);
      for (const d of dots) {
        const f = (k - d.wait) / .48;
        if (f <= 0 || f >= 1) continue;
        const e = f * f, r = size / 2 * d.big * (1 - f * .85);
        x.globalAlpha = 1 - e; x.fillStyle = d.fill; x.beginPath();
        x.arc(d.x + size / 2 - e * W * d.far, d.y + size / 2 + Math.sin(f * 3) * d.up * 170, r, 0, 7); x.fill();
      }
      if (k < 1) requestAnimationFrame(frame); else { x.clearRect(0, 0, W, H); desk.fx('done'); }
    })(start);
  }));
});
