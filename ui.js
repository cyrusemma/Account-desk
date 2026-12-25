const $ = i => document.getElementById(i);
let s = null, editing = null, color = '', pattern = 'plain', photo = '';
const act = () => s.accounts.find(a => a.id === s.active);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
// The service's own logo on a badge, once the app has seen it.
const badge = a => {
  const e = el('span', 'i', a.badge || [...a.label][0].toUpperCase());
  if (a.icon) { const g = el('img', 'm'); g.src = a.icon; g.alt = ''; e.append(g); }
  return e;
};
// With more than one service, each gets its own section with a heading.
const where = a => a.email || (a.service !== 'other' ? 'Not signed in yet' : a.name ? a.kind : 'Website');
const doing = a => a.note || a.last?.title || a.brief.items.find(i => i.kind !== 'project')?.title || where(a);
const sections = () => new Set(s.accounts.map(a => a.service)).size > 1;
const heading = (tag, service) => {
  const v = s.services[service], h = el(tag, 'sec'); h.title = v.name;
  if (v.icon) { const g = el('img'); g.src = v.icon; g.alt = ''; h.append(g); }
  h.append(el('span', '', v.name)); return h;
};
const withSections = (tag, draw) => s.accounts.flatMap((a, i) => sections() && a.service !== s.accounts[i - 1]?.service ? [heading(tag, a.service), draw(a, i)] : [draw(a, i)]);
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); };
let drawn = '';
function dashboard() {
  $('dash').hidden = !s.dash; $('main').hidden = s.dash; $('dbtn').setAttribute('aria-pressed', s.dash);
  const now = s.dash ? JSON.stringify([s.accounts, s.services, Math.floor(Date.now() / 60000)]) : '';
  if (now === drawn) return;
  const opening = !drawn;
  drawn = now;
  if (!s.dash) return;
  $('dash').replaceChildren(...withSections('h2', (a, n) => {
    const card = el('article', opening ? 'card in' : 'card'), h = el('header'), t = el('div'), f = el('footer'), b = el('button', '', 'Open');
    card.style.setProperty('--a', a.color); card.style.animationDelay = n * 45 + 'ms'; h.dataset.p = a.photo ? 'plain' : a.pattern;
    t.append(el('h2', '', a.label), el('p', '', a.service === 'other' ? where(a) : `${a.kind}, ${a.email || 'not signed in yet'}`)); h.append(badge(a), t); card.append(h);
    if (a.note) card.append(el('p', 'work', a.note));
    if (a.last) { const c = el('button', 'last'); c.append(el('small', '', 'Last open, ' + ago(a.last.at)), el('b', '', a.last.title)); c.title = a.last.title; c.onclick = () => desk.open(a.id, a.last.url); card.append(c); }
    for (const [kind, title] of [['code', s.services[a.service].code], ['chat', 'Recent chats'], ['project', 'Projects']]) {
      const items = a.brief.items.filter(i => i.kind === kind);
      if (!items.length) continue;
      const ul = el('ul');
      ul.append(...items.map(i => { const li = el('li'), x = el('button', '', i.title); x.title = i.title; x.onclick = () => desk.open(a.id, i.url); li.append(x); return li; }));
      card.append(el('h3', '', title), ul);
    }
    const code = s.services[a.service].code;
    if (!a.brief.items.length && !a.last) card.append(el('p', 'none', a.service === 'other' ? 'Open this once and the last page you used will show here.' : 'Open this account once and its recent chats will show here.' + (code ? ` For ${code} sessions, visit that page once.` : '')));
    b.onclick = () => desk.go(a.id); b.setAttribute('aria-label', 'Open ' + a.label);
    f.append(el('span', '', a.brief.at ? 'Seen ' + ago(a.brief.at) : ''), b); card.append(f); return card;
  }));
}
// Drag an account up or down, or press Alt with the up or down arrow.
let held = '';
const move = (id, target, after) => {
  const ids = s.accounts.map(a => a.id).filter(x => x !== id), at = ids.indexOf(target);
  if (at < 0) return;
  ids.splice(at + (after ? 1 : 0), 0, id); desk.order(ids);
};
const same = (x, y) => s.accounts.find(a => a.id === x)?.service === s.accounts.find(a => a.id === y)?.service; // accounts stay in their own section
function arrange(li, id) {
  const clear = () => document.querySelectorAll('.up,.down').forEach(e => e.classList.remove('up', 'down'));
  const below = e => { const r = li.getBoundingClientRect(); return e.clientY > r.top + r.height / 2; };
  li.draggable = true;
  li.ondragstart = e => { held = id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); li.classList.add('held'); };
  li.ondragover = e => { if (!held || held === id || !same(held, id)) return; e.preventDefault(); clear(); li.classList.add(below(e) ? 'down' : 'up'); };
  li.ondrop = e => { e.preventDefault(); const h = held; held = ''; clear(); if (h && h !== id) move(h, id, below(e)); };
  li.ondragend = () => { held = ''; clear(); draw(); };
  li.onkeydown = e => {
    if (!e.altKey || !/^Arrow(Up|Down)$/.test(e.key)) return;
    e.preventDefault();
    const i = s.accounts.findIndex(a => a.id === id), down = e.key === 'ArrowDown', t = s.accounts[i + (down ? 1 : -1)];
    if (t && same(id, t.id)) move(id, t.id, down);
  };
}
let shown = '';
const replay = (e, c) => { e.classList.remove(c); void e.getBoundingClientRect(); e.classList.add(c); };
function draw() {
  const a = act(), o = Object.fromEntries(s.open.map(v => [v.id, v]));
  if ($('f').hidden) look(a || { color: '#d8d2c8' });
  document.body.classList.toggle('tucked', s.tuck); $('nest').hidden = !s.tuck; $('nest').classList.toggle('out', s.fanOpen);
  if (s.tuck) $('nest').replaceChildren(...[...s.accounts].sort((x, y) => (y.id === s.active) - (x.id === s.active)).slice(0, 5).map(c => { const i = el('i', '', c.badge || [...c.label][0].toUpperCase()); i.style.setProperty('--a', c.color); return i; }));
  document.body.classList.toggle('narrow', s.narrow); document.body.dataset.theme = s.look.theme;
  document.body.classList.toggle('motion', s.look.motion && !s.calm); document.body.classList.toggle('away', s.away); $('walk').hidden = !s.look.buddy;
  $('tn').textContent = s.dash ? 'Dashboard' : a?.label || 'Account Desk'; $('te').textContent = s.dash ? 'All accounts' : a ? doing(a) : '';
  $('name').textContent = a?.label || 'No accounts';
  $('note').textContent = a ? a.email || (a.service === 'other' ? where(a) : 'Sign in on the right. The name fills in by itself.') : 'Press Add account to start.';
  $('ver').textContent = 'Version ' + s.version;
  $('upd').hidden = !s.update; $('upd').textContent = s.narrow ? 'Update' : `Restart to update to ${s.update}`;
  $('nar').textContent = s.narrow ? 'Wide' : 'Icons';
  document.body.style.setProperty('--w', s.width + 'px');
  const focused = document.activeElement?.dataset?.id;
  if (!held) $('list').replaceChildren(...withSections('li', (c, i) => {
    const li = el('li'), b = el('button'), t = el('span', 't'), k = badge(c);
    k.style.setProperty('--a', c.color); b.dataset.id = c.id; b.title = `${c.label}, ${c.kind}` + (i < 9 ? ` (Ctrl+${i + 1})` : '');
    t.append(el('b', '', c.label), el('span', '', o[c.id]?.error ? 'Not loading' : o[c.id]?.loading ? 'Loading…' : doing(c)));
    b.append(k, t); b.setAttribute('aria-label', `${c.label}, ${c.kind}`); if (!s.dash && c.id === s.active) b.setAttribute('aria-current', 'true');
    b.onclick = () => desk.go(c.id); li.append(b); arrange(li, c.id); return li;
  }));
  const on = $('list').querySelector('[aria-current]');
  $('pill').hidden = !on;
  if (on) { $('pill').style.transform = `translateY(${on.parentElement.offsetTop + $('list').offsetTop}px)`; $('pill').style.height = on.offsetHeight + 'px'; }
  const view = s.dash ? 'dash' : s.active;
  if (shown && shown !== view) { replay($('tn'), 'pop'); replay($('name'), 'pop'); replay($('buddy'), 'hop'); on?.querySelector('.i').classList.add('pop'); }
  shown = view;
  if (focused) $('list').querySelector(`[data-id="${focused}"]`)?.focus();
  for (const i of ['edit', 'open', 'start', 'rel', 'slp']) $(i).disabled = !a;
  const v = a && o[a.id];
  $('msg').textContent = !a ? 'Add an account to begin.' : !v ? `${a.label} is asleep to save memory.` : v.error ? `${a.label} did not load: ${v.error}` : 'Opening…';
  dashboard();
  $('act').hidden = !a || (v && !v.error); $('act').textContent = v ? 'Try again' : 'Wake up';
}
function show(w) { $('home').style.display = w ? 'none' : 'contents'; $('f').hidden = w !== 'f'; $('l').hidden = w !== 'l'; $('k').hidden = w !== 'k'; $('s').hidden = w !== 's'; if (w === 'k') themes(); if (s) look(w === 'f' ? { color, pattern, photo } : act() || { color: '#d8d2c8' }); }
function look(a) {
  const b = document.body; b.style.setProperty('--c', a.color); $('sky').dataset.p = a.photo ? 'photo' : a.pattern || 'plain';
  a.photo ? b.style.setProperty('--photo', `url("${a.photo}")`) : b.style.removeProperty('--photo');
}
const THEMES = { bold: ['Bold', 'Flat colour, strong and simple'], glass: ['Liquid glass', 'Frosted panels over flowing colour'], night: ['Night', 'Dark, with stars and a soft glow'], retro: ['Retro', 'Like a computer from the nineties'] };
function themes() {
  $('mo').checked = s.look.motion; $('bu').checked = s.look.buddy;
  $('th').replaceChildren(...Object.entries(THEMES).map(([id, [name, about]]) => {
    const b = el('button'), p = el('div', 'show'); p.dataset.t = id; b.type = 'button';
    b.append(p, el('b', '', name), el('small', '', about)); b.setAttribute('aria-pressed', s.look.theme === id);
    b.onclick = async () => { await desk.look({ theme: id }); themes(); $('th').children[Object.keys(THEMES).indexOf(id)].focus(); }; return b;
  }));
}
function swatches() {
  // The sidebar previews each choice before it is saved.
  look({ color, pattern, photo }); $('nopic').hidden = !photo;
  $('pt').replaceChildren(...s.patterns.map(p => { const b = el('button'); b.type = 'button'; b.dataset.p = p; b.style.setProperty('--k', color); b.setAttribute('aria-label', p); b.setAttribute('aria-pressed', !photo && p === pattern); b.onclick = () => { pattern = p; photo = ''; swatches(); }; return b; }));
  $('sw').replaceChildren(...s.colors.map((c, i) => { const b = el('button'); b.type = 'button'; b.style.setProperty('--a', c); b.setAttribute('aria-label', ['Yellow', 'Blue', 'Coral', 'Lilac', 'Pink', 'Mint', 'Orange', 'Lime', 'Periwinkle', 'Rose', 'Aqua', 'Stone'][i]); b.setAttribute('aria-pressed', c === color); b.onclick = () => { color = c; swatches(); }; return b; })); }
function form(a) { editing = a.id || ''; $('ft').textContent = 'Edit account'; $('n').value = a.name || ''; $('o').value = a.note || ''; $('b').value = a.badge || ''; ({ color, pattern, photo } = a); $('del').hidden = !a.id; $('err').textContent = ''; show('f'); swatches(); $('n').focus(); }
$('edit').onclick = () => form(act()); $('add').onclick = async () => {
  if (s.narrow) await desk.toggle();
  $('sv').replaceChildren(...Object.entries(s.services).filter(([id]) => id !== 'other').map(([id, v]) => {
    const b = el('button'), g = v.icon ? el('img') : el('span', '', v.name[0]); if (v.icon) { g.src = v.icon; g.alt = ''; }
    b.type = 'button'; b.dataset.s = id; b.append(g, v.name); b.onclick = () => { show(); desk.add(id); }; return b;
  }));
  $('site').value = ''; $('serr').textContent = ''; show('s'); $('sv').firstChild.focus();
};
$('open').onclick = () => { $('who').textContent = act().label; $('u').value = ''; $('lerr').textContent = ''; show('l'); $('u').focus(); };
$('start').onclick = () => desk.home(s.active); $('rel').onclick = () => desk.reload(); $('slp').onclick = () => desk.sleep(s.active);
$('mo').onchange = () => desk.look({ motion: $('mo').checked }); $('bu').onchange = () => desk.look({ buddy: $('bu').checked });
$('buddy').onclick = () => replay($('buddy'), 'hop'); $('buddy').onanimationend = e => { if (e.animationName === 'hop') $('buddy').classList.remove('hop'); };
let near = 0;
$('nest').onpointerenter = () => { near = setTimeout(() => desk.fan(true), 90); }; $('nest').onpointerleave = () => clearTimeout(near); $('nest').onclick = () => { clearTimeout(near); desk.fan(true, true); };
$('tuck').onclick = () => { show(); desk.tuck(); };
$('lk').onclick = () => show('k');
$('dbtn').onclick = () => desk.dashboard();
$('upd').onclick = () => { $('upd').disabled = true; desk.update(); };
$('nar').onclick = () => desk.toggle(); $('act').onclick = () => act() && s.open.some(v => v.id === s.active) ? desk.reload() : desk.go(s.active);
document.querySelectorAll('.x').forEach(b => b.onclick = () => show());
document.onkeydown = e => { if (e.key === 'Escape') show(); };
$('f').onsubmit = async e => { e.preventDefault(); const m = await desk.save({ id: editing, name: $('n').value, note: $('o').value, badge: $('b').value, color, pattern, photo }); m ? $('err').textContent = m : show(); };
$('s').onsubmit = async e => { e.preventDefault(); const m = await desk.add('other', $('site').value); m ? $('serr').textContent = m : show(); };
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
const grip = $('grip');
let pulling = false;
grip.onpointerdown = e => { if (e.button) return; pulling = true; grip.setPointerCapture(e.pointerId); grip.classList.add('on'); };
grip.onpointermove = e => { if (pulling) desk.width(e.clientX); };
grip.onpointerup = grip.onpointercancel = e => { if (!pulling) return; pulling = false; grip.classList.remove('on'); desk.width(s.narrow ? 0 : s.width, true); };
grip.ondblclick = () => desk.toggle();
grip.onkeydown = e => { if (e.key === 'ArrowLeft') desk.width((s.narrow ? 0 : s.width) - 20, true); if (e.key === 'ArrowRight') desk.width(s.narrow ? 180 : s.width + 20, true); };
desk.onState(n => { const nar = n.narrow && !s?.narrow; if (s && n.active !== s.active) show(); s = n; if (nar || n.tuck) show(); draw(); });
desk.ready();
