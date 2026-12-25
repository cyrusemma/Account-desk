const $ = i => document.getElementById(i);
let s = null, editing = null, color = '', pattern = 'plain', photo = '';
const act = () => s.accounts.find(a => a.id === s.active);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
function draw() {
  const a = act(), o = Object.fromEntries(s.open.map(v => [v.id, v]));
  if ($('f').hidden) look(a || { color: '#d8d2c8' });
  document.body.classList.toggle('narrow', s.narrow);
  $('name').textContent = a?.label || 'No accounts';
  $('note').textContent = a ? a.email || 'Sign in on the right. The name fills in by itself.' : 'Press Add account to start.';
  $('ver').textContent = 'Version ' + s.version;
  $('upd').hidden = !s.update; $('upd').textContent = s.narrow ? 'Update' : `Restart to update to ${s.update}`;
  $('nar').textContent = s.narrow ? 'Widen' : 'Narrow';
  const focused = document.activeElement?.dataset?.id;
  $('list').replaceChildren(...s.accounts.map((c, i) => {
    const li = el('li'), b = el('button'), t = el('span', 't'), k = el('span', 'i', c.badge || [...c.label][0].toUpperCase());
    k.style.setProperty('--a', c.color); b.dataset.id = c.id; b.title = c.label + (i < 9 ? ` (Ctrl+${i + 1})` : '');
    t.append(el('b', '', c.label), el('span', '', o[c.id]?.error ? 'Not loading' : o[c.id]?.loading ? 'Loading…' : c.note || c.email || 'Not signed in yet'));
    b.append(k, t); b.setAttribute('aria-label', c.label); if (c.id === s.active) b.setAttribute('aria-current', 'true');
    b.onclick = () => desk.go(c.id); li.append(b); return li;
  }));
  if (focused) $('list').querySelector(`[data-id="${focused}"]`)?.focus();
  for (const i of ['edit', 'open', 'start', 'rel', 'slp']) $(i).disabled = !a;
  const v = a && o[a.id];
  $('msg').textContent = !a ? 'Add an account to begin.' : !v ? `${a.label} is asleep to save memory.` : v.error ? `${a.label} did not load: ${v.error}` : 'Opening…';
  $('act').hidden = !a || (v && !v.error); $('act').textContent = v ? 'Try again' : 'Wake up';
}
function show(w) { $('home').style.display = w ? 'none' : 'contents'; $('f').hidden = w !== 'f'; $('l').hidden = w !== 'l'; if (s) look(w === 'f' ? { color, pattern, photo } : act() || { color: '#d8d2c8' }); }
function look(a) {
  const b = document.body; b.style.setProperty('--c', a.color); b.dataset.p = a.photo ? 'photo' : a.pattern || 'plain';
  a.photo ? b.style.setProperty('--photo', `url("${a.photo}")`) : b.style.removeProperty('--photo');
}
function swatches() {
  // The sidebar previews each choice before it is saved.
  look({ color, pattern, photo }); $('nopic').hidden = !photo;
  $('pt').replaceChildren(...s.patterns.map(p => { const b = el('button'); b.type = 'button'; b.dataset.p = p; b.style.setProperty('--k', color); b.setAttribute('aria-label', p); b.setAttribute('aria-pressed', !photo && p === pattern); b.onclick = () => { pattern = p; photo = ''; swatches(); }; return b; }));
  $('sw').replaceChildren(...s.colors.map((c, i) => { const b = el('button'); b.type = 'button'; b.style.setProperty('--a', c); b.setAttribute('aria-label', ['Yellow', 'Blue', 'Coral', 'Lilac', 'Pink', 'Mint', 'Orange', 'Lime', 'Periwinkle', 'Rose', 'Aqua', 'Stone'][i]); b.setAttribute('aria-pressed', c === color); b.onclick = () => { color = c; swatches(); }; return b; })); }
function form(a) { editing = a.id || ''; $('ft').textContent = 'Edit account'; $('n').value = a.name || ''; $('o').value = a.note || ''; $('b').value = a.badge || ''; ({ color, pattern, photo } = a); $('del').hidden = !a.id; $('err').textContent = ''; show('f'); swatches(); $('n').focus(); }
$('edit').onclick = () => form(act()); $('add').onclick = () => { show(); desk.add(); };
$('open').onclick = () => { $('who').textContent = act().label; $('u').value = ''; $('lerr').textContent = ''; show('l'); $('u').focus(); };
$('start').onclick = () => desk.home(s.active); $('rel').onclick = () => desk.reload(); $('slp').onclick = () => desk.sleep(s.active);
$('upd').onclick = () => { $('upd').disabled = true; desk.update(); };
$('nar').onclick = () => desk.toggle(); $('act').onclick = () => act() && s.open.some(v => v.id === s.active) ? desk.reload() : desk.go(s.active);
document.querySelectorAll('.x').forEach(b => b.onclick = () => show());
document.onkeydown = e => { if (e.key === 'Escape') show(); };
$('f').onsubmit = async e => { e.preventDefault(); const m = await desk.save({ id: editing, name: $('n').value, note: $('o').value, badge: $('b').value, color, pattern, photo }); m ? $('err').textContent = m : show(); };
$('l').onsubmit = async e => { e.preventDefault(); const m = await desk.link($('u').value); m ? $('lerr').textContent = m : show(); };
$('del').onclick = async () => { if (await desk.remove(editing)) show(); };
$('pick').onclick = () => $('file').click(); $('nopic').onclick = () => { photo = ''; swatches(); };
$('file').onchange = async () => {
  const f = $('file').files[0], who = editing; $('file').value = ''; if (!f) return;
  const img = new Image(), url = URL.createObjectURL(f);
  try {
    img.src = url; await img.decode();
    const k = Math.min(1, 1100 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, img.naturalWidth * k); c.height = Math.max(1, img.naturalHeight * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    let q = .8, d; do d = c.toDataURL('image/jpeg', q); while (d.length >= 900000 && (q -= .15) > .1);
    if (editing === who && !$('f').hidden) { photo = d; $('err').textContent = ''; swatches(); }
  } catch { $('err').textContent = 'That picture could not be opened. Try a JPG or PNG.'; }
  finally { URL.revokeObjectURL(url); }
};
desk.onState(n => { const nar = n.narrow && !s?.narrow; if (s && n.active !== s.active) show(); s = n; if (nar) show(); draw(); });
desk.ready();
