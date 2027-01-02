// The dashboard: one screen that shows every account around a glowing core, with a box to ask any of them a question.
// setupDash() runs once. dashboard() runs after every change and only redraws what is different.
let chosen = '', dashKey = '', dashWas = false, guesses = [], guess = 0;
const SVGNS = 'http://www.w3.org/2000/svg';
const listing = names => names.length < 3 ? names.join(' and ') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
const state = a => { const l = s.live[a.id]; return l?.busy ? 'busy' : l?.done ? 'done' : s.open.some(o => o.id === a.id) ? 'awake' : ''; };
// What the dashboard says, in words. "Read it to me" speaks the same sentences.
function briefing() {
  const busy = s.accounts.filter(a => state(a) === 'busy'), done = s.accounts.filter(a => state(a) === 'done'), open = s.open.length, n = s.accounts.length, out = [];
  if (!n) return 'Add an account and it will appear here.';
  if (done.length) out.push(done.length === 1 ? `${done[0].label} has an answer ready for you.` : `${listing(done.map(a => a.label))} have answers ready for you.`);
  if (busy.length) out.push(`${listing(busy.map(a => a.label))} ${busy.length === 1 ? 'is' : 'are'} writing.`);
  if (!out.length) out.push('All quiet.');
  out.push(`${n} ${n === 1 ? 'account' : 'accounts'}, ${open} awake.`);
  return out.join(' ');
}
const hello = () => { const h = new Date().getHours(); return h < 5 ? 'Still up?' : h < 12 ? 'Good morning.' : h < 18 ? 'Good afternoon.' : 'Good evening.'; };
function clock() { const d = new Date(); $('dhi').textContent = hello(); $('dtm').firstChild.textContent = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); $('dtm').lastChild.textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }); }

// Accounts sit on an oval around the core. With many of them, every other one moves to an inner oval.
function places(n, w, h) {
  const two = n > 12, rx = Math.max(90, w / 2 - 50), ry = Math.max(80, h / 2 - 48);
  return Array.from({ length: n }, (_, i) => { const t = -Math.PI / 2 + (i + (n % 2 ? 0 : .5)) * 2 * Math.PI / n, k = two && i % 2 ? .72 : 1; return [w / 2 + Math.cos(t) * rx * k, h / 2 + Math.sin(t) * ry * k]; });
}
function orbit() {
  const box = $('dst'), w = box.clientWidth, h = box.clientHeight, n = s.accounts.length;
  if (!w || !h) return;
  const at = places(n, w, h), core = Math.max(96, Math.min(210, w * .42, h * .42)), room = Math.min(104, Math.max(46, 2.3 * Math.PI * Math.min(w, h * 1.1) / 2 / Math.max(n, 1)));
  box.style.setProperty('--core', core + 'px'); box.style.setProperty('--room', room + 'px');
  $('dln').setAttribute('viewBox', `0 0 ${w} ${h}`);
  [...$('dnd').children].forEach((b, i) => { b.style.left = at[i][0] + 'px'; b.style.top = at[i][1] + 'px'; b.style.setProperty('--dx', w / 2 - at[i][0] + 'px'); b.style.setProperty('--dy', h / 2 - at[i][1] + 'px'); });
  [...$('dln').children].forEach((l, i) => {
    const dx = at[i][0] - w / 2, dy = at[i][1] - h / 2, d = Math.hypot(dx, dy) || 1, from = core / 2 + 5, to = Math.max(from, d - 32);
    l.setAttribute('d', `M${w / 2 + dx / d * from} ${h / 2 + dy / d * from}L${w / 2 + dx / d * to} ${h / 2 + dy / d * to}`);
  });
}
function choose(id) { const same = id === chosen; chosen = id; dashKey = ''; dashboard(); if (!(same && $('dqt').value === 'auto') && $('dqt').querySelector(`[value="${id}"]`)) $('dqt').value = id; }

function details(a) {
  const h = el('header'), t = el('div'), body = el('div', 'body'), b = el('button', 'pri', 'Open'), l = s.live[a.id], k = badge(a), st = state(a);
  k.style.setProperty('--a', a.color); t.append(el('h2', '', a.label), el('p', '', a.service === 'other' ? where(a) : `${a.kind}, ${a.email || 'not signed in yet'}`)); h.append(k, t);
  if (st === 'busy' || st === 'done') body.append(el('p', 'say ' + st, st === 'busy' ? 'Writing an answer…' : 'Answer ready'));
  if (l?.text && st !== 'busy') { const p = el('p', 'said'); p.append(el('small', '', l.mine ? 'You said' : 'Last message'), el('span', '', l.text)); body.append(p); }
  if (a.note) body.append(el('p', 'work', a.note));
  const list = (title, items) => { if (!items.length) return; const ul = el('ul'); ul.append(...items.map(i => { const li = el('li'), x = el('button', '', i.title); x.title = i.title; x.onclick = () => desk.open(a.id, i.url); li.append(x); return li; })); body.append(el('h3', '', title), ul); };
  if (a.last) list('Last open, ' + ago(a.last.at), [a.last]);
  const code = s.services[a.service].code;
  for (const [kind, title] of [['chat', 'Recent chats'], ['code', code], ['project', 'Projects']]) list(title, a.brief.items.filter(i => i.kind === kind && i.url !== a.last?.url).slice(0, kind === 'project' ? 4 : 6));
  if (!a.brief.items.length && !a.last) body.append(el('p', 'none', a.service === 'other' ? 'Open this once and the last page you used will show here.' : 'Open this account once and its recent chats will show here.' + (code ? ` For ${code} sessions, visit that page once.` : '')));
  b.onclick = () => desk.go(a.id); b.setAttribute('aria-label', 'Open ' + a.label);
  $('ddl').style.setProperty('--a', a.color); $('ddl').replaceChildren(h, body, b);
}
function feed() {
  const rows = [];
  for (const a of s.accounts) {
    const st = state(a);
    if (st === 'busy' || st === 'done') rows.push([Infinity, a, st === 'busy' ? 'Writing an answer…' : 'Answer ready', st, () => desk.go(a.id)]);
    if (a.last) rows.push([a.last.at, a, a.last.title, ago(a.last.at), () => desk.open(a.id, a.last.url)]);
  }
  rows.sort((x, y) => y[0] - x[0]);
  $('dfd').lastElementChild.replaceChildren(...rows.map(([, a, title, when, f]) => {
    const li = el('li', when === 'busy' || when === 'done' ? when : ''), b = el('button'), k = badge(a), t = el('span', 't');
    k.style.setProperty('--a', a.color); t.append(el('b', '', title), el('span', '', a.label + (li.className ? '' : ', ' + when))); b.append(k, t); b.title = title; b.onclick = f; li.append(b); return li;
  }), ...rows.length ? [] : [el('li', 'none', 'Chats you open will show here, newest first.')]);
}
function dashboard() {
  $('dash').hidden = !s.dash; $('main').hidden = s.dash || s.set || s.talking; $('set').hidden = !s.set; $('lk').setAttribute('aria-pressed', s.set); $('dbtn').setAttribute('aria-pressed', s.dash);
  const opening = s.dash && !dashWas; dashWas = s.dash;
  if (!s.dash) { if (dashKey) { speechSynthesis.cancel(); suggest(''); $('dq').value = ''; } dashKey = ''; brain(); return; }
  if (opening) { chosen = s.active; B.topic = ''; openAgent(''); }
  $('deck').classList.toggle('brain', s.look.brain); $('dva').setAttribute('aria-pressed', !s.look.brain); $('dvb').setAttribute('aria-pressed', s.look.brain);
  const a = s.accounts.find(a => a.id === chosen) || s.accounts[0];
  const key = JSON.stringify([s.accounts.map(a => [a.id, a.label, a.color, a.badge, a.icon, a.email, a.note, a.last, a.brief]), s.live, s.open.map(o => o.id), a?.id, B.topic, s.look.brain, s.calm, s.look.motion, s.jobs, s.agents, B.agent, B.sect, s.talk && [s.talk.phase, s.talk.log.length], Math.floor(Date.now() / 60000)]);
  if (key === dashKey) return wake();
  dashKey = key; clock();
  const held = document.activeElement?.dataset?.node;
  $('dbr').textContent = briefing();
  const busy = s.accounts.filter(a => state(a) === 'busy').length, done = s.accounts.filter(a => state(a) === 'done').length;
  $('dash').classList.toggle('working', busy > 0); $('dash').style.setProperty('--pa', a?.color || '#7cc6ff');
  $('dcr').querySelector('b').textContent = busy || done || 'Ready'; $('dcr').querySelector('small').textContent = busy ? 'writing' : done ? (done === 1 ? 'answer ready' : 'answers ready') : 'Ask anything';
  $('dnd').replaceChildren(...s.accounts.map((c, i) => {
    const b = el('button', 'node ' + state(c) + (opening ? ' in' : '')), k = badge(c), st = state(c);
    b.dataset.node = c.id; b.style.setProperty('--a', c.color); b.style.animationDelay = i * 45 + 'ms'; b.append(k, el('b', '', c.label)); if (st === 'busy' || st === 'done') b.append(el('small', '', st === 'busy' ? 'Writing' : 'Ready'));
    b.title = 'Click to look, double-click to open'; b.setAttribute('aria-label', `${c.label}, ${c.kind}` + (st === 'busy' ? ', writing an answer' : st === 'done' ? ', answer ready' : '')); b.setAttribute('aria-pressed', c.id === a.id);
    b.onclick = e => { if (e.detail === 0 && c.id === chosen) desk.go(c.id); else if (c.id !== chosen) choose(c.id); }; return b;
  }));
  $('dln').replaceChildren(...s.accounts.map(c => { const p = document.createElementNS(SVGNS, 'path'); p.setAttribute('class', state(c) + (c.id === a.id ? ' on' : '')); p.style.setProperty('--a', c.color); return p; }));
  orbit(); feed(); brain(); s.look.brain && subject() || (a ? details(a) : $('ddl').replaceChildren());
  if (held) $('dnd').querySelector(`[data-node="${held}"]`)?.focus();
  const can = s.accounts.filter(c => c.service !== 'other'), names = JSON.stringify([s.look.brain, can.map(c => [c.id, c.label])]);
  if ($('dqt').dataset.names !== names) { const was = $('dqt').value; $('dqt').dataset.names = names; $('dqt').replaceChildren(...[...s.look.brain && can.length > 1 ? [{ id: 'auto', label: 'the brain' }] : [], ...can].map(c => { const o = el('option', '', 'Ask ' + c.label); o.value = c.id; return o; })); $('dqt').value = s.look.brain && can.length > 1 ? 'auto' : can.some(c => c.id === was) ? was : can[0]?.id || ''; }
  if (opening) { if (s.look.brain && can.length > 1) $('dqt').value = 'auto'; else if (can.some(c => c.id === chosen)) $('dqt').value = chosen; $('dq').focus(); }
  $('dqf').hidden = !can.length; if (!V.on && !V.busy) micState();
}

// While you type: ask the chosen account, or jump to an account or chat with those words in its name.
function suggest(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), fits = t => words.every(w => t.toLowerCase().includes(w)), way = aim(q), to = s.accounts.find(a => a.id === way.id);
  guess = 0; guesses = [];
  if (words.length) {
    if (to) guesses.push([to, `Ask ${to.label}`, way.part ? `${way.part.job}${way.word ? `, because you said “${way.word}”` : ', because nothing else fits better'}` : 'New chat', send]);
    const seen = new Set();
    for (const a of s.accounts) if (fits(`${a.label} ${a.kind} ${a.email}`)) guesses.push([a, a.label, 'Open account', () => desk.go(a.id)]);
    for (const a of s.accounts) for (const i of [a.last, ...a.brief.items]) if (i && !seen.has(i.url) && fits(i.title)) { seen.add(i.url); guesses.push([a, i.title, a.label, () => desk.open(a.id, i.url)]); }
    guesses = guesses.slice(0, 7);
  }
  seek(words, words.length > 1 ? way.part : null);
  const few = way.part ? 1 : 2; $('dqs').hidden = guesses.length < few; $('dq').setAttribute('aria-expanded', guesses.length >= few);
  $('dqs').replaceChildren(...guesses.map(([a, title, sub, f], i) => {
    const li = el('li'), k = badge(a), t = el('span', 't'); li.id = 'dg' + i; li.setAttribute('role', 'option');
    k.style.setProperty('--a', a.color); t.append(el('b', '', title), el('span', '', sub)); li.append(k, t); li.onpointerdown = e => { e.preventDefault(); f(); }; return li;
  })); mark();
}
function mark() { [...$('dqs').children].forEach((li, i) => li.setAttribute('aria-selected', i === guess)); guesses.length > 1 ? $('dq').setAttribute('aria-activedescendant', 'dg' + guess) : $('dq').removeAttribute('aria-activedescendant'); }
// Where a question goes: to the account you chose, or to whoever does the job that the words are about.
function aim(text) { const id = $('dqt').value; if (id !== 'auto') return { id }; const r = route(text); return { id: B.jobs[r.part.id], part: r.part, word: r.word }; }
let flashing = 0, flying = false;
async function send() {
  const text = $('dq').value.trim(), { id, part } = aim(text);
  if (!text || !id || flying) return;
  // In the brain you first see the question travel to the part that gets it.
  if (s.look.brain && !calmNow()) { $('dqs').hidden = true; seek([]); flying = true; B.sent = { id, part, t: performance.now() }; wake(); await new Promise(r => setTimeout(r, 950)); flying = false; if (!s.dash) return; }
  const m = await desk.ask(id, text);
  if (m) note(m);
}
// The title bar carries a message for a few seconds.
function note(m) { told = m; draw(); clearTimeout(flashing); flashing = setTimeout(() => { told = ''; draw(); }, 7000); }
let told = '';
function setupDash() {
  setupBrain(); setupSpeak(); setupWork();
  $('dcr').onclick = () => $('dq').focus();
  $('dnd').ondblclick = e => { const n = e.target.closest('[data-node]'); if (n) desk.go(n.dataset.node); };
  $('dq').oninput = () => suggest($('dq').value); $('dqt').onchange = () => { if ($('dqt').value !== 'auto') choose($('dqt').value); suggest($('dq').value); $('dq').focus(); };
  $('dq').onkeydown = e => {
    if (e.key === 'Escape' && !$('dqs').hidden) { e.stopPropagation(); $('dqs').hidden = true; guess = 0; }
    if (/^Arrow(Up|Down)$/.test(e.key) && guesses.length > 1) { e.preventDefault(); $('dqs').hidden = false; guess = (guess + (e.key === 'ArrowDown' ? 1 : -1) + guesses.length) % guesses.length; mark(); }
  };
  $('dq').onblur = () => { $('dqs').hidden = true; };
  $('dqf').onsubmit = e => { e.preventDefault(); if (!$('dq').value.trim()) return $('dq').focus(); $('dqs').hidden || !guesses[guess] || e.submitter?.matches(':focus') ? send() : guesses[guess][3](); };
  $('dsp').onclick = () => { if (speechSynthesis.speaking) return speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(hello() + ' ' + briefing())); };
  const voices = () => { $('dsp').hidden = !speechSynthesis.getVoices().length; }; voices(); speechSynthesis.onvoiceschanged = voices;
  new ResizeObserver(() => { if (s?.dash) orbit(); }).observe($('dst'));
  setInterval(() => { if (s?.dash && !s.away) dashboard(); }, 10000);
}
