// The page of an agent at work: give it a job, watch what it does, say yes or no, and read the answer.
// Everything that comes from the agent or from the web is put on the page as plain text, never as code or a button.
const K = { open: '', key: '', err: '', had: '' };
const onJob = () => ['starting', 'working', 'asking'].includes(s.work?.phase);
// The part of the brain that is lit while an agent works.
const atWork = () => onJob() && s.work.phase !== 'asking' ? AGENTS.find(g => g.id === s.work.agent)?.part : '';
function jobButton(g) { const b = el('button', 'goag jobb', s.work?.agent === g.id && s.work.phase ? { asking: 'It needs your answer', done: 'Show the answer', stopped: 'Show the job', trouble: 'Show the job' }[s.work.phase] || 'Working… Show it' : 'Give it a job'); b.onclick = () => openWork(g.id); return b; }
function openWork(id) { K.open = id; K.key = ''; if (!s.work.ready || (!onJob() && !s.work.open && s.work.ready !== 'looking')) desk.work('check'); workPage(); (['wkq', 'wki', 'wkc'].map($).find(e => e.offsetParent) || $('wkx')).focus(); }
const SETUP = {
  none: ['This agent uses Claude Code, a free program from Anthropic that works with a paid Claude plan. It is not on this computer yet.', ['Open the Claude Code page and install it for Windows.', 'Start it once and sign in with the Claude account you want to use. The sign-in happens in Claude Code, and Account Desk never sees it.', 'Come back and press Check again.']],
  old: ['Your Claude Code is too old to be locked into one folder, so it will not be started.', ['Open PowerShell, type claude update and press Enter.', 'Come back and press Check again.']],
  out: ['Claude Code is on this computer, but not signed in.', ['Open PowerShell, type claude and press Enter.', 'Sign in there with the Claude account you want to use. Account Desk never sees it.', 'Come back and press Check again.']],
};
function workPage() {
  const was = document.querySelector('#ddl .jobb'), is = was && agentNow()?.works && jobButton(agentNow()); if (is && is.textContent !== was.textContent) was.textContent = is.textContent;
  const w = s.work, box = $('wk'), on = !!K.open && !!w && s.look.brain; box.hidden = !on; $('brn').classList.toggle('back', on); if (!on) { K.key = ''; return; }
  const g = AGENTS.find(g => g.id === K.open), run = !!w.phase && w.agent === g.id, set = !run && SETUP[w.ready], key = JSON.stringify([K.open, K.err, w]); if (key === K.key) return; K.key = key;
  $('wkt').textContent = g.name; $('wkp').hidden = !onJob();
  $('wks').textContent = !run ? (w.ready === 'looking' || !w.ready ? 'Looking for Claude Code…' : w.ready === 'yes' ? g.role : 'One thing to set up first') : { starting: 'Starting…', working: 'Working…', asking: 'Waiting for your answer', done: 'Finished', stopped: 'Stopped', trouble: 'Stopped' }[w.phase];
  $('wkn').hidden = !set; if (set) { $('wkw').textContent = set[0]; $('wkl').replaceChildren(...set[1].map(t => el('li', '', t))); $('wkg').hidden = w.ready !== 'none'; }
  $('wkf').hidden = run || w.ready !== 'yes'; $('wkd').textContent = w.where; $('wke').textContent = K.err; $('wky').textContent = w.by === 'key' ? 'Your Claude Code uses an API key, so the job is charged to that key.' : 'The job counts towards the limits of the plan that Claude Code is signed in to.';
  $('wkr').hidden = !run; if (!run) return;
  const log = $('wkg2'), low = log.scrollHeight - log.scrollTop - log.clientHeight < 60, ul = el('ul'), mark = { on: '•', ok: '✓', no: '×', off: '–', you: '›' }, told = { on: 'now', ok: 'done', no: 'not done', off: 'stopped', you: '' };
  ul.append(...w.steps.map(t => { const li = el('li', t.state), m = el('i', '', mark[t.state]); m.setAttribute('aria-hidden', true); const p = el('span', '', t.what + ' '); p.append(el('b', '', t.more)); if (told[t.state]) p.append(el('em', 'wksr', ', ' + told[t.state])); li.append(m, p); return li; }));
  log.replaceChildren(el('p', 'q', w.task), ul, ...(w.why ? [el('p', 'why', w.why)] : []), ...(w.answer ? [el('p', 'ans' + (w.phase === 'done' ? '' : ' part'), w.answer)] : [])); if (low && w.phase !== 'done') log.scrollTop = log.scrollHeight; else if (w.phase === 'done' && K.had !== 'done') { const a = log.querySelector('.ans'); if (a) log.scrollTop = a.offsetTop - log.offsetTop - 8; } K.had = w.phase;
  const a = w.ask; $('wka').hidden = !a;
  if (a) {
    $('wkh').textContent = a.kind === 'page' ? `Open a page on ${a.host}?` : a.old ? `Replace the file ${a.file}?` : `Save the file ${a.file}?`;
    $('wkm').textContent = a.kind === 'page' ? a.url : a.old ? 'The file is already there. What is in it now will be gone.' : 'It goes into the folder you chose. This is what will be in it:';
    $('wkv').hidden = a.kind !== 'file'; if ($('wkv').textContent !== a.text || a.kind === 'page') $('wkv').textContent = a.kind === 'file' ? a.text + (a.cut ? '\n… and more' : '') : '';
    $('wk1').textContent = a.kind === 'page' ? 'Open this site' : a.old ? 'Replace it' : 'Save it'; $('wk2').hidden = a.kind !== 'page';
  }
  $('wko').hidden = w.phase !== 'done' || !w.open; $('wkz').hidden = onJob(); $('wk5').hidden = !w.answer;
}
function setupWork() {
  const ans = how => () => { const id = s.work.ask?.id; if (id) desk.work('reply', id, how); };
  $('wkx').onclick = () => { K.open = ''; K.err = ''; workPage(); wake(); }; $('wkp').onclick = () => desk.work('stop'); $('wkc').onclick = () => desk.work('check'); $('wkg').onclick = () => desk.work('get');
  $('wkb').onclick = async () => { K.err = await desk.work('folder') || ''; workPage(); };
  $('wkf').onsubmit = async e => { e.preventDefault(); K.err = await desk.work('begin', K.open, $('wkq').value) || ''; if (!K.err) $('wkq').value = ''; workPage(); };
  $('wk1').onclick = ans('yes'); $('wk2').onclick = ans('all'); $('wk3').onclick = ans('no');
  $('wko').onsubmit = e => { e.preventDefault(); desk.work('more', $('wki').value); $('wki').value = ''; };
  $('wk4').onclick = () => { desk.work('clear'); if (!s.work.ready) desk.work('check'); }; $('wk5').onclick = async () => { const m = await desk.addClip(s.work.answer); $('wks').textContent = m || 'The answer is in Clips.'; }; $('wk6').onclick = () => desk.work('open');
  desk.onWork(() => { if (!s.look.brain) desk.look({ brain: true }); K.open = s.work.agent; K.key = ''; workPage(); });
}
