// Talking with the brain: the microphone button, what your words mean, and reading answers aloud.
// Your words are only typed into the chat. You press Enter there yourself, as everywhere in this app.

// What did you ask for? Opening something, a short report, silence, or a question for one of the accounts.
function meaning(text, accounts) {
  const said = String(text).trim(), low = said.toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim(), bare = low.replace(/^(hey |hi |ok |okay |please |can you |could you )+/, '');
  if (!low) return { do: 'nothing' };
  if (/^(stop|quiet|be quiet|cancel|never ?mind|shut up|stop (talking|reading))( please)?$/.test(bare)) return { do: 'stop' };
  if (/^(what's|what is|whats) (going on|happening|new|up)( (now|today|here))?$|^(give me )?(a |the )?(report|status|briefing|update)$|^(who is|who's) (writing|busy|ready)$/.test(bare)) return { do: 'brief' };
  // The longest name first, so that "Work 2" is not taken for "Work".
  const names = accounts.map(a => [a.label.toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim(), a]).filter(([n]) => n).sort((a, b) => b[0].length - a[0].length);
  const go = bare.match(/^(?:open|show|go to|show me|take me to|switch to) (?:my |the )?(.+)$/)?.[1]?.replace(/ (account|page|view|please)$/, '');
  if (go) { const page = { dashboard: 'dash', brain: 'brain', accounts: 'accounts', talk: 'talk', settings: 'set' }[go]; if (page) return { do: 'open', page }; const a = names.find(([n]) => n === go)?.[1]; if (a) return { do: 'open', id: a.id }; }
  const ask = bare.match(/^(?:ask|tell) (.+)$/)?.[1];
  if (ask) for (const [n, a] of names) if (a.service !== 'other' && ask.startsWith(n + ' ')) { const skip = (low.slice(0, low.length - ask.length) + n).split(' ').length, rest = said.split(/\s+/).slice(skip).join(' ').replace(/^(to|about)\s+/i, ''); if (rest) return { do: 'ask', id: a.id, text: rest[0].toUpperCase() + rest.slice(1) }; }
  return { do: 'ask', text: said };
}
// The start of an answer, cut at the end of a sentence, without the signs that only make sense on a screen.
function spoken(text, most = 900) {
  const t = String(text).replace(/```[\s\S]*?(```|$)/g, ' ').replace(/https?:\/\/\S+/g, 'a link').replace(/[*`~]+/g, '').replace(/[_#|>]+/g, ' ').replace(/\s*\n+\s*/g, '. ').replace(/([.!?:;,])\s*\.\s/g, '$1 ').replace(/\s+/g, ' ').trim();
  if (t.length <= most) return t;
  const cut = t.slice(0, most), end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! ')); return (end > most / 3 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(' ')) + '.') + ' The rest is on the screen.';
}
// Listens until you stop talking. Each piece is a tenth of a second. Says 'go', 'end' (you have finished) or 'none' (nothing was said).
function listener() {
  let floor = 1, n = 0, talked = 0, quiet = 0;
  return loud => { n++; floor = Math.min(floor * 1.01, Math.max(loud, .0005)); const on = loud > Math.max(.008, floor * 3); if (on) { talked++; quiet = 0; } else quiet++; if (talked >= 3) return quiet >= 13 || n >= 450 ? 'end' : 'go'; if (quiet > 20) talked = 0; return n >= 80 ? 'none' : 'go'; };
}

const V = { on: false, busy: false, loud: 0, stop: null, asked: null };
function say(text) { speechSynthesis.cancel(); if (text && speechSynthesis.getVoices().length) speechSynthesis.speak(new SpeechSynthesisUtterance(text)); }
function micState(text = '') {
  const b = $('dmc'); b.setAttribute('aria-pressed', V.on); b.classList.toggle('think', V.busy); b.setAttribute('aria-label', V.on ? 'Stop listening' : 'Speak');
  if (V.on || V.busy) { $('dq').placeholder = V.on ? 'Listening. Speak, then pause.' : 'Working out what you said…'; } else $('dq').placeholder = text || ($('deck').classList.contains('brain') ? 'Ask the brain, or find a chat' : 'Ask a question, or find a chat');
  B.hearing = V.on; wake();
}
// The box that offers the one download voice needs.
function offer(show) {
  const v = s.voice, box = $('dvx'); if (show !== undefined) V.offer = show; if (v.ready && V.offer) { V.offer = false; setTimeout(listen, 200); }
  box.hidden = !V.offer; if (!V.offer) return; const mb = n => Math.round(n / 1e6);
  $('dvp').textContent = v.why || (v.getting ? `Downloading, ${mb(v.done)} of ${mb(v.of)} MB` : `To understand you without sending your voice anywhere, the app needs one download of ${mb(v.of)} MB. After that it works without internet. It understands English.`);
  $('dvb2').hidden = !v.getting; $('dvb2').value = v.done / v.of; $('dvy').hidden = v.getting; $('dvn').textContent = v.getting ? 'Stop' : 'Not now';
}
async function listen() {
  if (V.on) return V.stop?.(); if (V.busy) return;
  speechSynthesis.cancel(); V.asked = null; if (!s.voice.ready) return offer(true);
  let stream, ctx; V.on = true; micState();
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    ctx = new AudioContext({ sampleRate: 16000 }); await ctx.audioWorklet.addModule('mic.js');
  } catch (e) { stream?.getTracks().forEach(t => t.stop()); ctx?.close(); V.on = false; return micState(e.name === 'NotFoundError' ? 'No microphone was found.' : 'Windows is not letting the app use the microphone. Look in Windows Settings, Privacy, Microphone.'); }
  const parts = [], next = listener(), node = new AudioWorkletNode(ctx, 'mic'), src = ctx.createMediaStreamSource(stream);
  const how = await new Promise(done => { V.stop = () => done('end'); stream.getAudioTracks()[0].onended = () => done('end'); node.port.onmessage = ({ data }) => { parts.push(data); let t = 0; for (const x of data) t += x * x; V.loud = Math.sqrt(t / data.length); $('dmc').style.setProperty('--loud', Math.min(1, V.loud * 9).toFixed(2)); wake(); const r = next(V.loud); if (r !== 'go') done(r); }; src.connect(node); });
  stream.getTracks().forEach(t => t.stop()); ctx.close(); V.on = false; V.stop = null; V.loud = 0;
  if (how === 'none' || !parts.length) return micState('I did not hear anything. Press the microphone and try again.');
  V.busy = true; micState(); const sound = new Float32Array(parts.length * 1600); parts.forEach((p, i) => sound.set(p, i * 1600));
  const text = await desk.hear(sound); V.busy = false; micState(text ? '' : 'I could not make that out. Try again.');
  if (text && s.dash) obey(text);
}
function obey(text) {
  const m = meaning(text, s.accounts);
  if (m.do === 'brief') return say(briefing()); if (m.do === 'open') { if (m.id) desk.go(m.id); else if (m.page === 'talk') desk.talkPage(); else if (m.page === 'set') desk.settings(); else if (m.page !== 'dash') desk.look({ brain: m.page === 'brain' }); return; }
  if (m.do !== 'ask') return;
  if (m.id) $('dqt').value = m.id; $('dq').value = m.text; suggest(m.text); const { id, part } = aim(m.text); if (!id) return;
  // Long enough to read your words before they are typed into the chat.
  setTimeout(() => { if (!s.dash || $('dq').value !== m.text) return; V.asked = { id, at: Date.now(), sent: false }; say(`${part ? 'The ' + part.job : s.accounts.find(a => a.id === id).label} has it. Press Enter to send.`); send(); }, 900);
}
// When you asked by voice, the answer is read to you once it is complete.
async function aloud() {
  const q = V.asked; if (!q) return; if (!s.look.aloud || Date.now() - q.at > 900000) { V.asked = null; return; }
  const l = s.live[q.id]; if (!l) return; if (l.busy || l.mine) { q.sent = true; return; } if (!q.sent || !l.text) return;
  V.asked = null; const text = await desk.answer(q.id); if (text && !V.on) { say(spoken(text)); note('Reading the answer. Press Ctrl+Shift+M to stop.'); }
}
function setupSpeak() {
  $('dmc').onclick = listen; $('dvy').onclick = () => desk.voice('get'); $('dvn').onclick = () => { if (s.voice.getting) desk.voice('stop'); offer(false); };
  desk.onMic(() => { if (speechSynthesis.speaking) return speechSynthesis.cancel(); if (!s.dash) { desk.dashboard(); setTimeout(listen, 500); } else listen(); });
  micState();
}
if (typeof module !== 'undefined') module.exports = { meaning, spoken, listener };
