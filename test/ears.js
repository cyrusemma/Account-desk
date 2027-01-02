// Used on Windows by try.yml. "get FOLDER" downloads the speech model the way the app does.
// "hear FOLDER WAV APP" turns a recording into words with the hear.js inside the installed app.
const path = require('path'), [how, dir, wav, app] = process.argv.slice(-4).includes('hear') ? process.argv.slice(-4) : process.argv.slice(-2);
if (how === 'get') { const t = Date.now(), v = require('../voice.js').voice({ dir, load: fetch, fork: () => {}, changed: () => {} }); v.get().then(() => { console.log('VOICE download', v.now.ready, v.now.why, Date.now() - t, 'ms'); process.exit(v.now.ready ? 0 : 1); }); }
else {
  let on; process.parentPort = { on: (_e, f) => { on = f; }, postMessage: m => { console.log('VOICE heard:', m.text, '|', Date.now() - t, 'ms,', Math.round(process.memoryUsage().rss / 1e6), 'MB'); process.exit(m.text ? 0 : 1); } };
  const t = Date.now(); require(path.join(app, 'hear.js')); const b = require('fs').readFileSync(wav), at = b.indexOf('data') + 8, n = (b.length - at) >> 1, sound = new Float32Array(n); for (let i = 0; i < n; i++) sound[i] = b.readInt16LE(at + i * 2) / 32768;
  on({ data: { dir } }); on({ data: { id: 1, sound } });
}
