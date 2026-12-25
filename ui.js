const $ = i => document.getElementById(i);
let s = null, editing = null, color = '', pattern = 'plain', photo = '';
const act = () => s.accounts.find(a => a.id === s.active);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
// The service's own logo on a badge, once the app has seen it.
const badge = a => {
  const e = el('span', 'i', a.badge || [...a.label][0].toUpperCase());
  if (a.icon) e.append(logo(a.icon, 'm'));
  return e;
};
// With more than one service, each gets its own section with a heading.
const where = a => a.email || (a.service !== 'other' ? 'Not signed in yet' : a.name ? a.kind : 'Website');
const doing = a => a.note || a.last?.title || a.brief.items.find(i => i.kind !== 'project')?.title || where(a);
const sections = () => new Set(s.accounts.map(a => a.service)).size > 1;
const heading = (tag, service) => {
  const v = s.services[service], h = el(tag, 'sec'); h.title = v.name;
  if (v.icon) h.append(logo(v.icon));
  h.append(el('span', '', v.name)); return h;
};
const withSections = (tag, draw) => s.accounts.flatMap((a, i) => sections() && a.service !== s.accounts[i - 1]?.service ? [heading(tag, a.service), draw(a, i)] : [draw(a, i)]);
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); };
let drawn = '';
function dashboard() {
  $('dash').hidden = !s.dash; $('main').hidden = s.dash || s.set; $('set').hidden = !s.set; $('lk').setAttribute('aria-pressed', s.set); $('dbtn').setAttribute('aria-pressed', s.dash);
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
// The list fades out at an edge when there is more to scroll to.
function edges() { const e = $('scroll'); e.classList.toggle('up', e.scrollTop > 2); e.classList.toggle('down', e.scrollTop + e.clientHeight < e.scrollHeight - 2); }
$('scroll').onscroll = edges; new ResizeObserver(edges).observe($('scroll'));
const replay = (e, c) => { e.classList.remove(c); void e.getBoundingClientRect(); e.classList.add(c); };
function draw() {
  const a = act(), o = Object.fromEntries(s.open.map(v => [v.id, v]));
  if ($('f').hidden) look(a || { color: '#d8d2c8' });
  document.body.classList.toggle('tucked', s.tuck); $('nest').hidden = !s.tuck; $('nest').classList.toggle('out', s.fanOpen);
  if (s.tuck) $('nest').replaceChildren(...[...s.accounts].sort((x, y) => (y.id === s.active) - (x.id === s.active)).slice(0, 5).map(c => { const i = el('i', '', c.badge || [...c.label][0].toUpperCase()); i.style.setProperty('--a', c.color); return i; }));
  document.body.classList.toggle('narrow', s.narrow); document.body.dataset.theme = s.look.theme;
  document.body.classList.toggle('motion', s.look.motion && !s.calm); document.body.classList.toggle('away', s.away); $('walk').hidden = !s.look.buddy;
  $('tn').textContent = s.set ? 'Settings' : s.dash ? 'Dashboard' : a?.label || 'Account Desk'; $('te').textContent = s.set ? 'Saved as you change them' : s.dash ? 'All accounts' : a ? doing(a) : '';
  $('name').textContent = a?.label || 'No accounts';
  $('note').textContent = a ? a.email || (a.service === 'other' ? where(a) : 'Sign in on the right. The name fills in by itself.') : 'Press Add account to start.';
  $('note').classList.toggle('one', !!a?.email); $('note').title = a?.email || '';
  $('upd').hidden = !s.update; $('upd').textContent = s.narrow ? 'Update' : `Restart to update to ${s.update}`;
  for (const [id, on] of [['wide', !s.narrow && !s.tuck], ['nar', s.narrow && !s.tuck], ['tuck', s.tuck]]) $(id).setAttribute('aria-pressed', on);
  if (s.set) settings();
  shelf();
  document.body.style.setProperty('--w', s.width + 'px');
  const focused = document.activeElement?.dataset?.id;
  if (!held) $('list').replaceChildren(...withSections('li', (c, i) => {
    const li = el('li'), b = el('button'), t = el('span', 't'), k = badge(c);
    k.style.setProperty('--a', c.color); b.dataset.id = c.id; b.title = `${c.label}, ${c.kind}` + (i < 9 ? ` (Ctrl+${i + 1})` : '');
    t.append(el('b', '', c.label), el('span', '', o[c.id]?.error ? 'Not loading' : o[c.id]?.loading ? 'Loading…' : doing(c)));
    b.append(k, t); b.setAttribute('aria-label', `${c.label}, ${c.kind}`); if (!s.dash && !s.set && c.id === s.active) b.setAttribute('aria-current', 'true');
    b.onclick = () => desk.go(c.id); li.append(b); arrange(li, c.id); return li;
  }));
  const on = $('list').querySelector('[aria-current]');
  $('pill').hidden = !on;
  if (on) { $('pill').style.transform = `translateY(${on.parentElement.offsetTop + $('list').offsetTop}px)`; $('pill').style.height = on.offsetHeight + 'px'; }
  const view = s.dash ? 'dash' : s.set ? 'set' : s.active;
  if (shown && shown !== view) { replay($('tn'), 'pop'); replay($('name'), 'pop'); replay($('buddy'), 'hop'); on?.querySelector('.i').classList.add('pop'); }
  if (shown !== view) on?.scrollIntoView({ block: 'nearest' });
  edges();
  shown = view;
  if (focused) $('list').querySelector(`[data-id="${focused}"]`)?.focus();
  for (const i of ['edit', 'open', 'start', 'rel', 'slp']) $(i).disabled = !a;
  const v = a && o[a.id];
  $('msg').textContent = !a ? 'Add an account to begin.' : !v ? `${a.label} is asleep to save memory.` : v.error ? `${a.label} did not load: ${v.error}` : 'Opening…';
  dashboard();
  $('act').hidden = !a || (v && !v.error); $('act').textContent = v ? 'Try again' : 'Wake up';
}
function show(w) { $('home').style.display = w ? 'none' : 'contents'; $('f').hidden = w !== 'f'; $('l').hidden = w !== 'l'; $('s').hidden = w !== 's'; if (s) look(w === 'f' ? { color, pattern, photo } : act() || { color: '#d8d2c8' }); }
// Clear glass has no frost to read on, so the text turns white over a dark picture and black over a light one.
let toned = '';
function tone(photo) {
  const clear = s?.look.theme === 'glass' && s.look.clear, want = clear && photo || '', set = d => { if (document.body.classList.toggle('dim', d) !== was) desk.dim(d); }, was = document.body.classList.contains('dim');
  document.body.classList.toggle('clear', !!clear);
  if (want === toned) return;
  toned = want;
  want ? brightness(want).then(v => { if (toned === want) set(v < .5); }, () => {}) : set(false);
}
function look(a) {
  const b = document.body; b.style.setProperty('--c', $('f').hidden && s?.look.tint || a.color); b.classList.toggle('pic', !!a.photo); $('pat').dataset.p = a.photo ? 'photo' : a.pattern || 'plain';
  tone(a.photo);
  a.photo ? b.style.setProperty('--photo', `url("${a.photo}")`) : b.style.removeProperty('--photo');
}
const THEMES = { bold: ['Bold', 'Flat colour, strong and simple'], glass: ['Liquid glass', 'Frosted panels over flowing colour'], night: ['Night', 'Dark, with stars and a soft glow'], retro: ['Retro', 'Like a computer from the nineties'] };
function themes() {
  $('th').replaceChildren(...Object.entries(THEMES).map(([id, [name, about]]) => {
    const b = el('button'), p = el('div', 'show'); p.dataset.t = id; b.type = 'button';
    b.append(p, el('b', '', name), el('small', '', about)); b.onclick = () => desk.look({ theme: id }); return b;
  }));
}
// The settings page. Every change is saved at once.
let listed = '';
function settings() {
  if (!$('th').firstChild) themes();
  [...$('th').children].forEach((b, i) => b.setAttribute('aria-pressed', s.look.theme === Object.keys(THEMES)[i]));
  $('gl').hidden = s.look.theme !== 'glass'; $('frost').setAttribute('aria-pressed', !s.look.clear); $('clear').setAttribute('aria-pressed', s.look.clear);
  $('mo').checked = s.look.motion; $('bu').checked = s.look.buddy; $('re').checked = s.look.rest; $('rs').checked = s.look.resume; $('hi').checked = s.look.hints;
  for (const b of $('cs').children) b.setAttribute('aria-pressed', b.dataset.m === s.look.clips);
  for (const b of $('sm').children) { b.setAttribute('aria-pressed', b.dataset.m === s.look.swoosh); b.disabled = !s.look.motion; }
  $('tacc').setAttribute('aria-pressed', !s.look.tint); $('tone').setAttribute('aria-pressed', !!s.look.tint); $('tint').hidden = !s.look.tint; if (s.look.tint) $('tint').value = s.look.tint;
  for (const b of document.querySelectorAll('[data-side]')) b.setAttribute('aria-pressed', b.dataset.side === (s.tuck ? 'tuck' : s.narrow ? 'icons' : 'wide'));
  $('ver').textContent = 'Version ' + s.version;
  const now = JSON.stringify(s.accounts.map(a => [a.id, a.label, a.color, a.badge, a.kind, a.icon, a.email]));
  if (now === listed) return;
  listed = now;
  $('al').replaceChildren(...s.accounts.map(a => {
    const li = el('li'), t = el('span', 't'), c = el('input'), e = el('button', '', 'Edit'), k = badge(a);
    k.style.setProperty('--a', a.color); t.append(el('b', '', a.label), el('span', '', a.service === 'other' ? where(a) : `${a.kind}, ${where(a)}`));
    c.type = 'color'; c.value = a.color; c.setAttribute('aria-label', 'Colour for ' + a.label); c.onchange = () => desk.save({ ...a, color: c.value });
    e.setAttribute('aria-label', 'Edit ' + a.label); e.onclick = async () => { await desk.side('wide'); await desk.go(a.id); form(a); }; li.append(k, t, c, e); return li;
  }));
}
// The clips shelf on the right. Pick one or more and paste them together, or drag one into the chat.
let picked = [], shelved = '';
function shelf() {
  $('clips').hidden = !s.clipsOpen; $('cb').setAttribute('aria-pressed', s.clipsOpen); $('cn').textContent = s.clips.length || '';
  picked = picked.filter(id => s.clips.some(c => c.id === id));
  const a = act(), n = picked.length;
  $('cp').hidden = !n; $('cp').textContent = `Paste ${n > 1 ? n + ' clips' : 'clip'} into ${a?.label || 'an account'}`; $('cz').hidden = !s.clips.length; $('ch').hidden = s.clips.length > 0;
  const now = JSON.stringify([s.clips.map(c => c.id), picked, s.clipsOpen, Math.floor(Date.now() / 60000), s.accounts.map(a => [a.id, a.color, a.icon])]);
  if (now === shelved) return;
  shelved = now;
  if (!s.clipsOpen) return;
  $('cl').replaceChildren(...s.clips.map(c => {
    const li = el('li'), from = s.accounts.find(a => a.id === c.account), src = el('button', 'src'), k = from ? badge(from) : el('span', 'i', [...c.label || '?'][0].toUpperCase()), t = el('span', 't'), pick = el('button', 'tx', c.text.trim().slice(0, 400)), row = el('div', 'do'), i = picked.indexOf(c.id);
    k.style.setProperty('--a', from?.color || c.color); t.append(el('b', '', from?.label || c.label || 'Removed account'), el('span', '', [c.title || c.kind, ago(c.at)].filter(Boolean).join(', '))); src.append(k, t);
    src.disabled = !from || !c.url; src.title = src.disabled ? '' : 'Go to where this was copied'; src.onclick = () => desk.open(c.account, c.url);
    pick.setAttribute('aria-pressed', i >= 0); if (picked.length > 1 && i >= 0) pick.dataset.n = i + 1; pick.onclick = () => { i >= 0 ? picked.splice(i, 1) : picked.push(c.id); shelf(); };
    for (const [name, f] of [['Paste', () => put([c.id])], ['Copy', async () => { await desk.copyClip(c.id); tell('Copied.'); }], ['Delete', () => desk.dropClip(c.id)]]) { const b = el('button', '', name); b.onclick = f; row.append(b); }
    li.draggable = true; li.ondragstart = e => { e.dataTransfer.setData('text/plain', c.text); e.dataTransfer.effectAllowed = 'copy'; }; li.append(src, pick, row); return li;
  }));
}
let telling = 0;
const tell = m => { clearTimeout(telling); $('cm').textContent = m; telling = setTimeout(() => { $('cm').textContent = ''; }, 5000); };
async function put(ids) { const m = await desk.pasteClips(ids); if (!m) { picked = []; shelf(); } tell(m || 'Pasted. Check it, then send it yourself.'); }
function swatches() {
  $('own').value = color;
  // The sidebar previews each choice before it is saved.
  look({ color, pattern, photo }); $('nopic').hidden = !photo;
  $('pt').replaceChildren(...s.patterns.map(p => { const b = el('button'); b.type = 'button'; b.dataset.p = p; b.style.setProperty('--k', color); b.setAttribute('aria-label', p); b.setAttribute('aria-pressed', !photo && p === pattern); b.onclick = () => { pattern = p; photo = ''; swatches(); }; return b; }));
  $('sw').replaceChildren(...s.colors.map((c, i) => { const b = el('button'); b.type = 'button'; b.style.setProperty('--a', c); b.setAttribute('aria-label', ['Yellow', 'Blue', 'Coral', 'Lilac', 'Pink', 'Mint', 'Orange', 'Lime', 'Periwinkle', 'Rose', 'Aqua', 'Stone'][i]); b.setAttribute('aria-pressed', c === color); b.onclick = () => { color = c; swatches(); }; return b; })); }
function form(a) { editing = a.id || ''; $('ft').textContent = 'Edit account'; $('n').value = a.name || ''; $('o').value = a.note || ''; $('b').value = a.badge || ''; ({ color, pattern, photo } = a); $('del').hidden = !a.id; $('err').textContent = ''; show('f'); swatches(); $('n').focus(); }
$('edit').onclick = () => form(act()); $('add').onclick = async () => {
  if (s.narrow) await desk.toggle();
  $('sv').replaceChildren(...Object.entries(s.services).filter(([id]) => id !== 'other').map(([id, v]) => {
    const b = el('button'), g = v.icon ? logo(v.icon) : el('span', '', v.name[0]);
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
$('tuck').onclick = () => { show(); desk.side('tuck'); };
$('lk').onclick = () => { show(); desk.settings(); }; $('setx').onclick = () => desk.settings();
$('re').onchange = () => desk.look({ rest: $('re').checked }); $('rs').onchange = () => desk.look({ resume: $('rs').checked }); $('hi').onchange = () => desk.look({ hints: $('hi').checked });
$('sm').onclick = e => { if (e.target.dataset.m) desk.look({ swoosh: e.target.dataset.m }); };
$('frost').onclick = () => desk.look({ clear: false }); $('clear').onclick = () => desk.look({ clear: true });
$('tacc').onclick = () => desk.look({ tint: '' }); $('tone').onclick = () => desk.look({ tint: s.look.tint || act()?.color || '#ffd23f' }); $('tint').onchange = () => desk.look({ tint: $('tint').value });
document.querySelectorAll('[data-side]').forEach(b => b.onclick = () => desk.side(b.dataset.side));
$('ck').onclick = async () => { $('chk').textContent = 'Checking…'; $('chk').textContent = await desk.check(); };
$('cb').onclick = $('cx').onclick = () => desk.clips(); $('cp').onclick = () => put(picked); $('ca').onclick = async () => tell(await desk.addClip() || 'Added.');
$('cz').onclick = () => { if ($('cz').dataset.sure) { delete $('cz').dataset.sure; $('cz').textContent = 'Clear all'; desk.dropClip('all'); } else { $('cz').dataset.sure = 1; $('cz').textContent = 'Press again to clear'; setTimeout(() => { delete $('cz').dataset.sure; $('cz').textContent = 'Clear all'; }, 3000); } };
$('cs').onclick = e => { if (e.target.dataset.m) desk.look({ clips: e.target.dataset.m }); };
$('clips').ondragover = e => { if ([...e.dataTransfer.types].includes('text/plain')) { e.preventDefault(); $('clips').classList.add('over'); } }; $('clips').ondragleave = () => $('clips').classList.remove('over');
$('clips').ondrop = e => { e.preventDefault(); $('clips').classList.remove('over'); const t = e.dataTransfer.getData('text/plain'); if (t && !s.clips.some(c => c.text === t)) desk.addClip(t); };
$('own').oninput = () => { color = $('own').value; look({ color, pattern, photo }); };
// Short notes that explain a button. They stay inside the sidebar, because account pages sit on top of everything else.
let hint = 0;
const unhint = () => { clearTimeout(hint); $('help').hidden = true; };
function explain(e) {
  const b = e.target.closest?.('[data-h]'); unhint();
  if (!b || !s?.look.hints || (e.type === 'focusin' && !b.matches(':focus-visible'))) return;
  if (s.narrow) { b.title = b.dataset.h; return; }
  b.removeAttribute('title');
  hint = setTimeout(() => {
    const h = $('help'), r = b.getBoundingClientRect(), side = document.querySelector('aside').getBoundingClientRect();
    h.textContent = b.dataset.h; h.hidden = false;
    r.top - side.top > h.offsetHeight + 60 ? (h.style.top = r.top - side.top - h.offsetHeight - 8 + 'px') : (h.style.top = r.bottom - side.top + 8 + 'px');
  }, e.type === 'focusin' ? 0 : 450);
}
document.addEventListener('pointerover', explain); document.addEventListener('focusin', explain); document.addEventListener('pointerdown', unhint); document.addEventListener('focusout', unhint);
$('dbtn').onclick = () => desk.dashboard();
$('upd').onclick = () => { $('upd').disabled = true; desk.update(); };
$('wide').onclick = () => desk.side('wide'); $('nar').onclick = () => desk.side('icons'); $('act').onclick = () => act() && s.open.some(v => v.id === s.active) ? desk.reload() : desk.go(s.active);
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
grip.onkeydown = e => { if (e.key === 'ArrowLeft') desk.width((s.narrow ? 0 : s.width) - 20, true); if (e.key === 'ArrowRight') desk.width(s.narrow ? 200 : s.width + 20, true); };
desk.onState(n => { const nar = n.narrow && !s?.narrow; if (s && n.active !== s.active) show(); s = n; if (nar || n.tuck) show(); draw(); });
desk.ready();
