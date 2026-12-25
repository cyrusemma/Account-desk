const $ = i => document.getElementById(i);
let last = 0;
desk.onState(s => {
  document.body.dataset.theme = s.look.theme; document.body.classList.toggle('motion', s.look.motion && !s.calm);
  if (!s.note) { $('n').hidden = true; last = 0; return; }
  $('t').textContent = (s.note.kept ? 'Kept from ' : 'Copied from ') + s.note.label; $('p').textContent = s.note.text; $('k').hidden = s.note.kept; document.body.style.setProperty('--c', s.note.color);
  if (last !== s.note.id) { last = s.note.id; $('n').hidden = false; }
});
$('k').onclick = () => desk.keep(); $('x').onclick = () => desk.dismiss();
desk.ready();
