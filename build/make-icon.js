// Draws build/icon.png and build/icon.ico from mark.js. Run it after changing the drawing: node build/make-icon.js
// Needs playwright, like the tests. Small sizes get the simpler drawing, so they stay clear.
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), { portrait } = require('../mark');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256];
  const draw = n => p.evaluate(async ([svg, n]) => { const g = new Image(); g.src = 'data:image/svg+xml,' + encodeURIComponent(svg); await g.decode(); const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(g, 0, 0, n, n); return { png: c.toDataURL().split(',')[1], raw: [...x.getImageData(0, 0, n, n).data] }; }, [portrait('#ffd23f', { small: n < 40 }).replace('width="256" height="256"', `width="${n}" height="${n}"`), n]);
  fs.writeFileSync(path.join(__dirname, 'icon.png'), Buffer.from((await draw(512)).png, 'base64'));
  const parts = [];
  for (const n of sizes) {
    const { png, raw } = await draw(n);
    if (n === 256) { parts.push(Buffer.from(png, 'base64')); continue; }
    // Old-style pictures for the small sizes: every part of Windows can read those.
    const mask = Math.ceil(n / 32) * 4 * n, d = Buffer.alloc(40 + n * n * 4 + mask); d.writeUInt32LE(40, 0); d.writeInt32LE(n, 4); d.writeInt32LE(n * 2, 8); d.writeUInt16LE(1, 12); d.writeUInt16LE(32, 14);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const f = (y * n + x) * 4, t = 40 + ((n - 1 - y) * n + x) * 4; d[t] = raw[f + 2]; d[t + 1] = raw[f + 1]; d[t + 2] = raw[f]; d[t + 3] = raw[f + 3]; }
    parts.push(d);
  }
  const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4); let at = head.length;
  sizes.forEach((n, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = n % 256; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(parts[i].length, o + 8); head.writeUInt32LE(at, o + 12); at += parts[i].length; });
  fs.writeFileSync(path.join(__dirname, 'icon.ico'), Buffer.concat([head, ...parts])); await b.close();
})();
