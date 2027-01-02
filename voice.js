// Hearing you. The app turns your speech into text on this computer, with a small speech model that it downloads once, when you say so.
// Your voice is never sent anywhere and never saved. hear.js does the work in a process of its own, which closes when it is not used.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { once } = require('events');
const AT = 'https://huggingface.co/csukuangfj/sherpa-onnx-moonshine-tiny-en-int8/resolve/bf2b762c076d8ea61e2af0b3851c9564fb77552e/';
// Each file must be exactly the one we tested. Anything else is thrown away.
const FILES = [
  ['tokens.txt', 436688, '1165c2aeb9f72f457a83be2d459a09054f27490acd9b41bd43794dfd25e296ea'],
  ['preprocess.onnx', 6800738, 'f33addce61a143460fe753b5ee5b7db255e5140b5b779c065b94f6c83ff0bf4e'],
  ['encode.int8.onnx', 18249187, '8774dfba578de027ec6595c2c654a0836434489bc963a0db124a7f181f571acb'],
  ['cached_decode.int8.onnx', 45264830, '2aff28bba6a03d8dcf5c9feac45462629bae37317442299f28115ad09da773f6'],
  ['uncached_decode.int8.onnx', 53216096, '216737000dd5881a17aa043f6bbd286add33e4c3b0ae257153e2ec15438bdc41'],
];
const SIZE = FILES.reduce((n, f) => n + f[1], 0), MOST = 16000 * 50, IDLE = 60000;
const sizeOf = f => { try { return fs.statSync(f).size; } catch { return -1; } };

// dir: where the files live. load: fetch. fork: starts hear.js. changed: called when there is something new to show.
function voice({ dir, load, fork, changed, from = AT, files = FILES }) {
  const has = () => files.every(([n, size]) => sizeOf(path.join(dir, n)) === size);
  const now = { ready: has(), getting: false, done: 0, of: files.reduce((n, f) => n + f[1], 0), why: '' };
  let stop = null, child = null, idle = null, next = 0; const waiting = new Map();
  async function get() {
    if (now.ready || now.getting) return;
    Object.assign(now, { getting: true, done: 0, why: '' }); stop = new AbortController(); changed();
    try {
      fs.mkdirSync(dir, { recursive: true }); let told = 0;
      for (const [name, size, sum] of files) {
        const to = path.join(dir, name), part = to + '.part'; if (sizeOf(to) === size) { now.done += size; continue; }
        const r = await load(from + name, { signal: stop.signal }); if (!r.ok || !r.body) throw new Error('site');
        const hash = crypto.createHash('sha256'), out = fs.createWriteStream(part); let got = 0, bad = null; out.on('error', e => { bad = e; });
        try {
          for await (const c of r.body) { got += c.length; if (got > size) throw new Error('wrong'); hash.update(c); if (bad) throw bad; if (!out.write(c)) await once(out, 'drain'); now.done += c.length; if (Date.now() - told > 250) { told = Date.now(); changed(); } }
        } finally { if (!bad) await new Promise(ok => { out.once('close', ok); out.end(); }); }
        if (bad) throw bad;
        if (got !== size || hash.digest('hex') !== sum) { fs.rmSync(part, { force: true }); throw new Error('wrong'); }
        fs.renameSync(part, to);
      }
      now.ready = has();
    } catch (e) { now.why = stop.signal.aborted ? '' : e.message === 'wrong' ? 'The download was not the file we expected, so it was thrown away. Try again.' : e.code === 'ENOSPC' ? 'There is not enough free space on this computer.' : 'The download did not finish. Check your internet and try again.'; }
    now.getting = false; changed();
  }
  const end = () => { clearTimeout(idle); child?.kill(); child = null; for (const f of waiting.values()) f(null); waiting.clear(); };
  // Gives back the words, or null when something went wrong.
  function hear(sound) {
    if (!now.ready || !(sound instanceof Float32Array) || !sound.length || sound.length > MOST) return Promise.resolve(null);
    clearTimeout(idle);
    if (!child) { const c = child = fork(); c.on('message', m => { waiting.get(m.id)?.(typeof m.text === 'string' ? m.text.trim().slice(0, 2000) : null); }); c.on('exit', () => { if (child === c) end(); }); c.postMessage({ dir }); }
    return new Promise(ok => { const id = ++next, t = setTimeout(() => done(null), 60000), done = v => { clearTimeout(t); waiting.delete(id); ok(v); clearTimeout(idle); idle = setTimeout(end, IDLE); }; waiting.set(id, done); child.postMessage({ id, sound }); });
  }
  function drop() { stop?.abort(); end(); if (!now.getting) { for (const [n] of files) for (const f of [n, n + '.part']) fs.rmSync(path.join(dir, f), { force: true }); now.ready = false; changed(); } }
  return { now, get, hear, drop, end, cancel: () => stop?.abort() };
}
module.exports = { voice, FILES, SIZE };
