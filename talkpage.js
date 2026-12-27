// The Talk page. Before: choose who speaks and about what. During: read each message before it goes anywhere.
// Text from an AI is only ever put on the page as plain text, never as code or as a button.
const LIVELY = ['review', 'typing', 'typed', 'writing'];
let line = null, talkKey = '', talkSaid = '', draftFor = '', talkWas = false;
const person = id => s.accounts.find(a => a.id === id);
const turnOf = t => t.chain[t.log.length % t.chain.length];
const talkers = () => s.accounts.filter(a => a.service !== 'other');
const talkNow = () => {
  const t = s.talk, n = person(turnOf(t))?.label || '';
  return { review: `Next: ${n}`, typing: `Opening ${n}…`, typed: `Read it, then press Enter to send it to ${n}`, writing: `${n} is writing…`, done: 'Finished', stopped: 'Stopped', trouble: 'Stopped' }[t.phase];
};
const face = a => { const k = badge(a); k.style.setProperty('--a', a.color); return k; };

function setup() {
  const all = talkers(); line = (line || all.slice(0, 2).map(a => a.id)).filter(id => all.some(a => a.id === id));
  $('kwho').replaceChildren(...all.map(a => {
    const b = el('button', 'who'), n = line.indexOf(a.id), t = el('span', 't'); b.type = 'button'; b.dataset.who = a.id;
    t.append(el('b', '', a.label), el('span', '', a.kind)); b.append(face(a), t, el('i', 'n', n < 0 ? '' : n + 1)); b.style.setProperty('--a', a.color); b.setAttribute('aria-pressed', n >= 0);
    b.setAttribute('aria-label', `${a.label}, ${a.kind}` + (n < 0 ? '' : `, speaks ${n + 1}`));
    b.onclick = () => { line = n < 0 ? [...line, a.id].slice(0, 5) : line.filter(x => x !== a.id); setup(); $('kwho').querySelector(`[data-who="${a.id}"]`).focus(); }; return b;
  }));
  const kinds = [...new Set(line.map(id => person(id).kind))];
  $('kline').textContent = line.length < 2 ? (all.length < 2 ? 'Talk needs at least two Claude, ChatGPT or Gemini accounts.' : 'Click the accounts in the order they should speak.') : line.map(id => person(id).label).join(', then ') + ', and back to the first.';
  $('kwarn').textContent = kinds.length > 1 ? `What one AI says is passed on to the others, so ${listing(kinds)} will all receive it. Think twice before using a work account.` : `Everything is passed between these accounts, so what is said in one ends up in the other. Think twice before mixing work and personal accounts.`;
  $('kokl').hidden = s.talkOk;
}
function bubble(m, part) {
  const a = person(m.id), d = el('article', 'quip' + (part ? ' part' : '')), h = el('header'); if (a) { d.style.setProperty('--a', a.color); h.append(face(a)); }
  h.append(el('b', '', a?.label || m.name)); d.append(h, el('p', '', m.text)); return d;
}
function talkPage() {
  const t = s.talk, on = !!t && LIVELY.includes(t.phase);
  $('talk').hidden = !s.talking; $('tbtn').setAttribute('aria-pressed', s.talking);
  // Stop is in the title bar on every page while a conversation is running.
  $('kbar').hidden = !on; $('kstop').hidden = !on; if (on) $('kbar').textContent = 'Talk: ' + talkNow();
  document.body.classList.toggle('intalk', on);
  const opening = s.talking && !talkWas; talkWas = s.talking;
  if (!s.talking) { talkKey = ''; return; }
  $('kform').hidden = !!t; $('krun').hidden = !t;
  const key = JSON.stringify([s.accounts.map(a => [a.id, a.label, a.color, a.badge, a.icon]), t && [t.phase, t.log.length, t.partial, t.why], s.talkOk]);
  if (key === talkKey) return; talkKey = key;
  if (!t) { setup(); if (opening) $('ktopic').focus(); return; }
  const who = person(turnOf(t));
  $('krow').replaceChildren(...t.chain.map(id => { const a = person(id), e = el('span', 'seat' + (on && id === turnOf(t) ? ' now' : '')); if (a) { e.style.setProperty('--a', a.color); e.append(face(a), el('b', '', a.label)); } return e; }));
  $('kstate').textContent = talkNow(); $('kcount').textContent = on ? `Message ${t.log.length + 1} of ${t.turns}` : `${t.log.length} of ${t.turns} messages`;
  const log = $('klog'), low = log.scrollHeight - log.scrollTop - log.clientHeight < 90, q = el('article', 'quip you'); q.append(el('header', '', 'You'), el('p', '', t.topic));
  log.replaceChildren(q, ...t.log.map(m => bubble(m)), ...(t.phase === 'writing' && t.partial ? [bubble({ id: turnOf(t), text: t.partial }, true)] : []));
  if (low || talkSaid !== t.phase) log.scrollTop = log.scrollHeight; talkSaid = t.phase;
  $('knext').hidden = t.phase !== 'review'; $('kwhy').hidden = !t.why; $('kwhy').textContent = t.why || '';
  $('kend').hidden = on; $('kopen').hidden = on ? !['typed', 'writing'].includes(t.phase) : t.phase !== 'trouble'; $('kopen').textContent = `Open ${who?.label || ''}`;
  if (t.phase === 'review') {
    const now = t.log.length + '|' + t.draft;
    if (draftFor !== now) { draftFor = now; $('kdraft').value = t.draft; $('kerr').textContent = ''; $('kdraft').scrollTop = 0; }
    $('kto').textContent = `This goes to ${who?.label} (${who?.kind}). Change anything you like.`; $('kput').textContent = `Type it into ${who?.label}`; $('kput').disabled = false;
    if (document.activeElement === document.body || opening) $('kput').focus();
  }
}
function setupTalk() {
  $('tbtn').onclick = $('kbar').onclick = () => { if (!s.talking) desk.talkPage(); };
  $('kstop').onclick = () => desk.talkStop();
  $('kform').onsubmit = async e => { e.preventDefault(); const m = await desk.talkStart({ chain: line, topic: $('ktopic').value, turns: $('kturns').value, ok: $('kok').checked }); $('kferr').textContent = m; if (!m) $('ktopic').value = ''; };
  $('kput').onclick = async () => { $('kput').disabled = true; $('kerr').textContent = ''; const m = await desk.talkPlace($('kdraft').value); $('kput').disabled = false; if (m) { $('kerr').textContent = m; $('kput').focus(); } };
  $('kopen').onclick = () => desk.go(turnOf(s.talk));
  $('knew').onclick = () => { draftFor = ''; desk.talkClear(); };
}
