// Site logos. Many sites have a white logo for dark tabs, and white on a white tile is an empty square.
// So each logo is drawn once, out of sight, and looked at: a pale one gets a dark tile behind it.
const looked = new Map();
const pixels = async (src, n) => {
  const g = new Image(); g.src = src; await g.decode();
  const c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(g, 0, 0, n, n);
  return [c, x.getImageData(0, 0, n, n).data];
};
const light = (d, i) => (d[i] * .2126 + d[i + 1] * .7152 + d[i + 2] * .0722) / 255;
async function judge(src) {
  const [c, d] = await pixels(src, 96);
  let seen = 0, dark = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 90) { seen++; if (light(d, i) < .78) dark++; }
  // The drawing is kept, not the original: some logos change colour with the theme they are shown in.
  return { src: c.toDataURL(), pale: dark < seen * .04 };
}
function logo(src, cls = '') {
  const g = document.createElement('img'), put = r => { g.src = r.src; g.classList.toggle('pale', r.pale); };
  g.alt = ''; g.className = cls; g.draggable = false;
  const known = looked.get(src);
  if (known?.src) { put(known); return g; }
  g.src = src;
  const wait = known || judge(src).catch(() => ({ src, pale: false })).then(r => { looked.set(src, r); return r; });
  if (!known) looked.set(src, wait);
  wait.then(put); return g;
}
// How bright a picture is as a whole, from 0 to 1. Clear glass uses it to choose black or white text.
const brightness = async src => { const [, d] = await pixels(src, 24); let t = 0; for (let i = 0; i < d.length; i += 4) t += light(d, i); return t / (d.length / 4); };
