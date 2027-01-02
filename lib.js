const COLORS = ['#ffd23f', '#7cc6ff', '#ff8a70', '#c9a7ff', '#ff9fcb', '#8fe0c0', '#ffb15c', '#b9e35a', '#9db4ff', '#f3a8a8', '#8adbe6', '#d8d2c8'];
const PATTERNS = ['plain', 'dots', 'stripes', 'grid', 'waves', 'rays'];
// inset and radius are the gap around the Claude page and its rounded corners.
const THEMES = {
  bold: { inset: 0, radius: 0, symbol: '#141210' },
  glass: { inset: 10, radius: 16, symbol: '#141210' },
  air: { inset: 10, radius: 16, symbol: '#141210' }, // Clear glass: on Windows 11 the desktop shows through
  night: { inset: 8, radius: 12, symbol: '#f4f1ea' },
  retro: { inset: 4, radius: 0, symbol: '#141210' },
};
// Black text sits on every account colour, so a very dark choice is lightened until that text is easy to read.
function readable(c) {
  if (!/^#[0-9a-f]{6}$/i.test(c || '')) return '';
  let v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const light = () => v.map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((t, x, i) => t + x * [.2126, .7152, .0722][i], 0);
  while (light() < .24) v = v.map(x => Math.min(255, Math.round(x + (255 - x) * .06 + 1)));
  return '#' + v.map(x => x.toString(16).padStart(2, '0')).join('');
}
// Clips: pieces of text you chose to keep, and where each one came from.
const CLIPS = 60, PANEL = 320;
const cleanClips = list => (Array.isArray(list) ? list : []).filter(c => typeof c?.text === 'string' && c.text.trim() && /^[a-z0-9]{1,40}$/.test(c.id || '')).slice(0, CLIPS)
  .map(c => ({ id: c.id, text: c.text.slice(0, 200000), at: Number(c.at) || 0, account: String(c.account || '').slice(0, 40), label: String(c.label || '').slice(0, 80), kind: String(c.kind || '').slice(0, 80), color: readable(c.color) || '#d8d2c8', title: String(c.title || '').slice(0, 120), url: isWeb(c.url) ? c.url.slice(0, 500) : '' }));
const SWITCH = ['ripple', 'dust', 'pixels', 'fade', 'glide', 'none'];
const cleanLook = l => ({ tint: readable(l?.tint), clear: l?.clear === true, sheer: Number.isFinite(l?.sheer) ? Math.max(0, Math.min(100, Math.round(l.sheer))) : 70, smoke: l?.smoke === true, swoosh: SWITCH.includes(l?.swoosh) ? l.swoosh : 'dust', rest: l?.rest !== false, resume: l?.resume === true, hints: l?.hints !== false, clips: ['ask', 'auto', 'off'].includes(l?.clips) ? l.clips : 'ask', theme: Object.hasOwn(THEMES, l?.theme) ? l.theme : 'bold', motion: l?.motion !== false, buddy: l?.buddy !== false, face: l?.face !== false, tell: l?.tell !== false, aloud: l?.aloud !== false, brain: l?.brain === true, nap: [0, 30, 120].includes(l?.nap) ? l.nap : 30 });
// Which account does which job in the brain. A part without a choice gets one by itself.
const cleanJobs = (jobs, accounts) => Object.fromEntries(['plan', 'build', 'sort', 'write', 'study', 'see', 'check'].filter(k => accounts.some(a => a.id === jobs?.[k] && a.service !== 'other')).map(k => [k, jobs[k]]));
const parse = u => { try { return new URL(u); } catch { return null; } };
const isWeb = u => parse(u)?.protocol === 'https:';
// Everything the app knows about a service lives here. To add another one, add a block.
// links: which side menu links are chats, coding sessions and projects, for the dashboard.
// live: how to spot the messages in an open chat (said) and which of them are yours (mine), for the line under each account.
// busy: the site's own sign that it is writing. out: what only shows when nobody is signed in. WALL: security checks, on any site.
// Several of these come from multi-ai-chat-desktop (see THIRD-PARTY.md).
// who: the site's own addresses that say who is signed in. They are not official APIs and may change.
const WALL = '#challenge-running,#challenge-stage,#cf-challenge-running,form#challenge-form,.h-captcha,iframe[src*="hcaptcha.com"],iframe[src*="challenges.cloudflare.com"]';
const SERVICES = {
  claude: {
    name: 'Claude', home: 'https://claude.ai/', host: 'claude.ai', code: 'Claude Code', who: ['/api/account', '/api/bootstrap'],
    live: { said: '[data-testid="user-message"],[data-testid="assistant-message"] [data-transcript-engine-root],[data-cds="AssistantMessage"] [data-perf-reply-text],.font-claude-response,.font-claude-message', mine: '[data-testid="user-message"]', busy: '[data-is-streaming="true"]', out: 'input[type="email"],input[autocomplete="email"]' },
    links: { chat: /^\/chat\/[\w-]{6,}\/?$/, code: /^\/code\/[\w-]{6,}\/?$/, project: /^\/project\/[\w-]{6,}\/?$/ },
  },
  chatgpt: {
    name: 'ChatGPT', home: 'https://chatgpt.com/', host: 'chatgpt.com', code: 'Codex', who: ['/api/auth/session'],
    live: { said: '[data-message-author-role=user],[data-message-author-role=assistant]', mine: '[data-message-author-role=user]', busy: '[data-testid="stop-button"],[data-testid="composer-stop-button"]', out: '[data-testid="login-button"],[data-testid="signup-button"],[data-testid="login-form"]' },
    links: { chat: /^(\/g\/[\w-]+)?\/c\/[\w-]{6,}\/?$/, code: /^\/codex\/tasks\/[\w-]{6,}\/?$/, project: /^\/g\/g-p-[\w-]+(\/project)?\/?$/ },
  },
  gemini: {
    // Gemini has no address that says who is signed in, so the name comes from the label on the profile picture.
    name: 'Gemini', home: 'https://gemini.google.com/app', host: 'gemini.google.com', code: '', who: [], face: 'a[aria-label*="@"],button[aria-label*="@"]',
    live: { said: 'user-query,message-content', mine: 'user-query', busy: 'message-content [aria-busy="true"],.response-streaming,[data-test-id="response-loading"],mat-icon[fonticon="stop"]', out: 'a[href*="accounts.google.com/ServiceLogin"]' },
    menu: 'bard-sidenav a[href],conversations-list a[href],[role=navigation] a[href]',
    links: { chat: /^\/(u\/\d+\/)?(app|gem\/[\w-]+)\/[0-9a-f]{8,}\/?$/, code: /^$/, project: /^\/(u\/\d+\/)?gem\/[\w-]{4,}\/?$/ },
  },
  // Any other website. The account itself says which one (site).
  other: { name: 'Other websites', home: '', host: '', code: '', who: [], links: { chat: /^$/, code: /^$/, project: /^$/ } },
};
const hostOf = u => (parse(u)?.hostname || '').replace(/^www\./, '');
// Turns what someone types ("notion.so") into a safe address, or '' if it is not a normal website.
function cleanSite(u) {
  const t = String(u || '').trim().slice(0, 500), p = parse(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : 'https://' + t);
  return p && p.protocol === 'https:' && !p.username && !p.port && /\.[a-z][a-z0-9-]+$/i.test(p.hostname) ? p.href : '';
}
// True only for the service's real site. "home" is a fake site when testing.
function belongs(u, service, home) {
  const p = parse(u), s = SERVICES[service];
  if (!p || !s) return false;
  if (home && home !== s.home && p.origin === parse(home).origin) return true;
  const host = s.host || hostOf(home);
  return !!host && p.protocol === 'https:' && !p.username && !p.port && (p.hostname === host || p.hostname.endsWith('.' + host));
}
const cleanIcon = d => typeof d === 'string' && d.length < 300000 && /^data:image\/(png|svg\+xml|x-icon|vnd\.microsoft\.icon|webp|jpeg|gif);base64,[A-Za-z0-9+/=]+$/.test(d) ? d : '';
// Turns the links in a Claude page's side menu into a short brief: chats, Claude Code sessions and projects.
// The dashboard lists the newest few of each. The brain draws them all.
const KINDS = { chat: 40, code: 20, project: 12 };
function cleanBrief(b, service, home) {
  const seen = new Set(), count = {}, items = [];
  for (const x of Array.isArray(b?.items) ? b.items : []) {
    const p = parse(x?.url), title = String(x?.title || '').trim().split('\n')[0].slice(0, 120);
    const kind = p && Object.keys(KINDS).find(k => SERVICES[service].links[k].test(p.pathname));
    if (!kind || !title || !belongs(x.url, service, home)) continue;
    const url = p.origin + p.pathname;
    if (seen.has(url) || (count[kind] = (count[kind] || 0) + 1) > KINDS[kind]) continue;
    seen.add(url); items.push({ title, url, kind });
  }
  return { at: Number.isFinite(b?.at) ? b.at : 0, items };
}
// The menu shows different things on different pages, so only the kinds just seen replace the older ones.
function mergeBrief(old, now) {
  const fresh = new Set(now.items.map(i => i.kind));
  return { at: now.items.length ? now.at : old.at, items: [...now.items, ...old.items.filter(i => !fresh.has(i.kind))] };
}
// The last thing you had open: a chat with its title, or any page on another website.
const EMPTY = /^(claude|chatgpt|gemini|google gemini|new chat|new conversation|loading\.*|untitled)?$/i;
const tidyTitle = t => String(t || '').trim().split('\n')[0].replace(/\s+[-–—|]\s+(claude|chatgpt|gemini|google gemini)$/i, '').replace(/^chatgpt\s+[-–—|]\s+/i, '').trim().slice(0, 120);
function cleanLast(l, service, home) {
  const title = tidyTitle(l?.title), at = Number.isFinite(l?.at) ? l.at : 0;
  if (EMPTY.test(title)) return null;
  if (service === 'other') return belongs(l.url, service, home) ? { title, url: l.url.slice(0, 500), at } : null;
  const i = cleanBrief({ items: [{ ...l, title }] }, service, home).items[0];
  return i && i.kind !== 'project' ? { title, url: i.url, at } : null;
}
function cleanAccount(a, homes) {
  const service = Object.hasOwn(SERVICES, a?.service) ? a.service : 'claude';
  const id = String(a?.id || '');
  if (!/^[a-z0-9]{1,40}$/.test(id)) return null;
  const site = service === 'other' ? cleanSite(a.site) : '', home = homes?.[service] || site;
  if (service === 'other' && !site) return null;
  // name is what the user typed; while it is empty the sidebar shows the signed-in name or email.
  return { id, service, site, last: cleanLast(a.last, service, home), name: String(a.name || '').trim().slice(0, 60), who: String(a.who || '').slice(0, 80), email: String(a.email || '').slice(0, 200), color: readable(a.color) || COLORS[0], note: String(a.note || '').trim().slice(0, 300),
    pattern: PATTERNS.includes(a.pattern) ? a.pattern : 'plain', badge: [...String(a.badge || '').trim()].slice(0, 8).join(''),
    photo: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.photo || '') && a.photo.length < 900000 ? a.photo : '',
    brief: cleanBrief(a.brief, service, home) };
}
// Finds the signed-in person in whatever shape the account data has.
function findWho(o, depth = 0) {
  if (!o || typeof o !== 'object' || depth > 4) return null;
  const email = o.email_address || o.email;
  if (typeof email === 'string' && /^[^\s@]+@[^\s@]+$/.test(email)) return { email, who: [o.display_name, o.full_name, o.name].find(x => typeof x === 'string' && x.trim())?.trim() || '' };
  for (const k of ['account', 'user', 'data']) { const r = findWho(o[k], depth + 1); if (r) return r; }
  return null;
}
const label = (a, i) => a.name || a.who || a.email || hostOf(a.site) || (i > 0 ? 'New account' : 'My account');
// The sidebar can be pulled to any width; pulled small enough, it snaps to icons only.
const WIDE = 264, NARROW = 64, MAX = 440, SNAP = 200;
const cleanWidth = w => Number.isFinite(w) && w >= 120 ? Math.max(SNAP, Math.min(MAX, Math.round(w))) : WIDE;
// Applies a new order, ignoring unknown ids and keeping any account that was left out.
function reorder(accounts, ids) {
  const want = [...new Set(Array.isArray(ids) ? ids : [])].map(id => accounts.find(a => a.id === id)).filter(Boolean);
  return grouped([...want, ...accounts.filter(a => !want.includes(a))]);
}
// Accounts are kept in sections, in the order the services are listed above.
function grouped(accounts) { return Object.keys(SERVICES).flatMap(k => accounts.filter(a => a.service === k)); }
// Where each bubble sits when the tucked-away accounts spring out of the top left corner.
// They stand on arcs around the corner. Each service starts a new arc, and everything shrinks to fit a small window.
function fanSpots(services, w, h) {
  const at = (r, t) => ({ x: 30 + r * Math.cos(t), y: -20 + r * Math.sin(t) });
  const spots = [.5, .96, 1.42].map(t => ({ ...at(106, t), d: 40 })); // dashboard, sidebar, settings
  let r = 82;
  for (const s of Object.keys(SERVICES)) {
    let left = services.filter(x => x === s).length;
    while (left > 0) {
      r += 102;
      const from = Math.asin(60 / r), to = Math.acos(18 / r), n = Math.min(left, Math.floor((to - from) * r / 92) + 1);
      for (let i = 0; i < n; i++) spots.push({ ...at(r, n === 1 ? (from + to) / 2 : from + (to - from) * (i + (n < 3 ? .5 : 0)) / (n < 3 ? n : n - 1)), d: 56 });
      left -= n;
    }
  }
  const reach = r + 56, k = Math.min(1, w / (reach + 40), h / (reach + 34)), fit = v => Math.round(v * k * 10) / 10;
  return { spots: spots.map(p => ({ x: fit(p.x), y: fit(p.y), d: fit(p.d) })), reach: Math.round(reach * k), width: Math.round((reach + 40) * k), height: Math.round((reach + 34) * k) };
}
// What one look at an open chat says, compared with the look before. "done" means an answer finished while you were elsewhere.
// Two quiet looks in a row are needed, because a page can pause for a moment between two parts of an answer.
function nextLive(old, now, watching) {
  const was = old || { busy: false, done: false, quiet: 0, text: '', mine: false, url: '' };
  const text = String(now.text || '').replace(/\s+/g, ' ').trim().slice(0, 160), url = String(now.url || '');
  if (now.busy) return { ...was, busy: true, done: false, quiet: 0, url };
  if (was.busy && was.quiet < 1) return { ...was, quiet: was.quiet + 1 };
  // Leaving for another chat stops the writing too, but that is not an answer. A brand new chat gets its address while it is written.
  const same = was.url === url || !/[\w-]{8,}\/?$/.test(was.url);
  return { busy: false, done: !watching && (was.done || (was.busy && same)), quiet: 0, text, mine: !!now.mine, url };
}
// A backup holds how your desk looks: names, colours, notes, order and settings. Never a login, a chat title or a clip.
const packSetup = s => ({ app: 'Account Desk', backup: 1, accounts: s.accounts.map(a => ({ service: a.service, site: a.site, name: a.name || a.who || a.email, note: a.note, color: a.color, pattern: a.pattern, badge: a.badge, photo: a.photo })), look: s.look, width: s.width, narrow: s.narrow });
// Puts a backup into the desk you have now. An account with the same service and name keeps its login and gets the saved look; the rest are added.
// Nothing is removed, except the empty account a new install starts with. Returns null when the file is not a backup.
function unpackSetup(file, now, newId) {
  if (file?.app !== 'Account Desk' || file.backup !== 1 || !Array.isArray(file.accounts)) return null;
  const blank = now.accounts.length === 1 && !['name', 'who', 'email', 'note'].some(k => now.accounts[0][k]), left = blank ? [] : [...now.accounts], placed = [];
  const key = (service, site, name) => [service, service === 'other' ? hostOf(cleanSite(site)) : '', String(name || '').trim().toLowerCase()].join('|');
  let added = 0;
  for (const b of file.accounts.slice(0, 60)) {
    const i = left.findIndex(a => [a.name, a.who, a.email].some(n => n && key(a.service, a.site, n) === key(b?.service, b?.site, b?.name))), old = i < 0 ? null : left.splice(i, 1)[0];
    if (!Object.hasOwn(SERVICES, b?.service)) continue;
    const a = cleanAccount({ ...(old || { id: newId(placed.length), service: b.service, site: b.site }), name: old && !old.name ? '' : b.name, note: b.note, color: b.color, pattern: b.pattern, badge: b.badge, photo: b.photo });
    if (a) { placed.push(a); if (!old) added++; } else if (old) left.unshift(old);
  }
  return { accounts: grouped([...placed, ...left]), look: cleanLook(file.look), width: cleanWidth(file.width), narrow: !!file.narrow, added, updated: placed.length - added, dropped: blank && placed.length ? now.accounts[0].id : '' };
}
module.exports = { cleanJobs, packSetup, unpackSetup, WALL, nextLive, cleanClips, tidyTitle, PANEL, readable, hostOf, cleanSite, cleanLast, fanSpots, THEMES, cleanLook, cleanBrief, mergeBrief, NARROW, SNAP, cleanWidth, reorder, grouped, PATTERNS, findWho, label, COLORS, isWeb, SERVICES, belongs, cleanIcon, cleanAccount };
