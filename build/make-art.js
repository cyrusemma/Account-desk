// Draws build/art.html frame by frame and saves it as three small films, for normal, 150% and 200% screens.
// Only needed after changing art.html:  node build/make-art.js   (needs Playwright's Chromium and ffmpeg)
const { chromium } = require('playwright'), { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const FPS = 12, LONG = 15;
(async () => {
  const b = await chromium.launch();
  await Promise.all([[96, 1], [144, 1.5], [192, 2]].map(async ([dpi, scale]) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'art')), p = await b.newPage({ viewport: { width: 440, height: 250 }, deviceScaleFactor: scale });
    await p.goto('file://' + path.join(__dirname, 'art.html')); await p.evaluate(() => document.fonts.ready);
    for (let i = 0; i < FPS * LONG; i++) { await p.evaluate(t => at(t), i / FPS); await p.screenshot({ path: path.join(dir, String(i).padStart(4, '0') + '.png') }); }
    // Windows' own small player only knows this old format: 256 colours, no sound.
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=64:reserve_transparent=0[p];[b][p]paletteuse=dither=none', '-c:v', 'msrle', '-pix_fmt', 'pal8', '-g', '24', path.join(__dirname, `art-${dpi}.avi`)]);
    fs.rmSync(dir, { recursive: true });
  }));
  await b.close();
})();
