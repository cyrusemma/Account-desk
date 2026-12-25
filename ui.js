const $ = i => document.getElementById(i);
let s = null, editing = null, color = '';
const act = () => s.accounts.find(a => a.id === s.active);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
function draw() {
  const a = act(), o = Object.fromEntries(s.open.map(v => [v.id, v]));
  document.body.style.setProperty('--c', a?.color || '#d8d2c8');
  document.body.classList.toggle('narrow', s.narrow);
  $('name').textContent = a?.label || 'No accounts';
  $('note').textContent = a ? a.email || 'Sign in on the right. The name fills in by itself.' : 'Press Add account to start.';
  $('nar').textContent = s.narrow ? 'Widen' : 'Narrow';
  const focused = document.activeElement?.dataset?.id;
  $('list').replaceChildren(...s.accounts.map((c, i) => {
    const li = el('li'), b = el('button'), t = el('span', 't'), k = el('span', 'i', [...c.label][0].toUpperCase());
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
function show(w) { $('home').style.display = w ? 'none' : 'contents'; $('f').hidden = w !== 'f'; $('l').hidden = w !== 'l'; }
function swatches() { $('sw').replaceChildren(...s.colors.map((c, i) => { const b = el('button'); b.type = 'button'; b.style.setProperty('--a', c); b.setAttribute('aria-label', ['Yellow', 'Blue', 'Coral', 'Lilac', 'Pink', 'Stone'][i]); b.setAttribute('aria-pressed', c === color); b.onclick = () => { color = c; swatches(); }; return b; })); }
function form(a) { editing = a.id || ''; $('ft').textContent = 'Edit account'; $('n').value = a.name || ''; $('o').value = a.note || ''; color = a.color || s.colors[s.accounts.length % s.colors.length]; $('del').hidden = !a.id; $('err').textContent = ''; swatches(); show('f'); $('n').focus(); }
$('edit').onclick = () => form(act()); $('add').onclick = () => { show(); desk.add(); };
$('open').onclick = () => { $('who').textContent = act().label; $('u').value = ''; $('lerr').textContent = ''; show('l'); $('u').focus(); };
$('start').onclick = () => desk.home(s.active); $('rel').onclick = () => desk.reload(); $('slp').onclick = () => desk.sleep(s.active);
$('nar').onclick = () => desk.toggle(); $('act').onclick = () => act() && s.open.some(v => v.id === s.active) ? desk.reload() : desk.go(s.active);
document.querySelectorAll('.x').forEach(b => b.onclick = () => show());
document.onkeydown = e => { if (e.key === 'Escape') show(); };
$('f').onsubmit = async e => { e.preventDefault(); const m = await desk.save({ id: editing, name: $('n').value, note: $('o').value, color }); m ? $('err').textContent = m : show(); };
$('l').onsubmit = async e => { e.preventDefault(); const m = await desk.link($('u').value); m ? $('lerr').textContent = m : show(); };
$('del').onclick = async () => { if (await desk.remove(editing)) show(); };
desk.onState(n => { const nar = n.narrow && !s?.narrow; if (s && n.active !== s.active && !$('l').hidden) show(); s = n; if (nar) show(); draw(); });
desk.ready();
