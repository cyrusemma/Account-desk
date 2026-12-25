const COLORS = ['#ffd23f', '#7cc6ff', '#ff8a70', '#c9a7ff', '#ff9fcb', '#8fe0c0', '#ffb15c', '#b9e35a', '#9db4ff', '#f3a8a8', '#8adbe6', '#d8d2c8'];
const PATTERNS = ['plain', 'dots', 'stripes', 'grid', 'waves', 'rays'];
const parse = u => { try { return new URL(u); } catch { return null; } };
const isWeb = u => parse(u)?.protocol === 'https:';
function isClaude(u, home) {
  const p = parse(u);
  if (!p) return false;
  if (home && !home.startsWith('https://claude.ai/') && p.origin === parse(home).origin) return true;
  return p.protocol === 'https:' && !p.username && (p.hostname === 'claude.ai' || p.hostname.endsWith('.claude.ai')) && !p.port;
}
function cleanAccount(a) {
  const id = String(a?.id || '');
  if (!/^[a-z0-9]{1,40}$/.test(id)) return null;
  // name is what the user typed; while it is empty the sidebar shows the signed-in name or email.
  return { id, name: String(a.name || '').trim().slice(0, 60), who: String(a.who || '').slice(0, 80), email: String(a.email || '').slice(0, 200), color: COLORS.includes(a.color) ? a.color : COLORS[0], note: String(a.note || '').trim().slice(0, 300),
    pattern: PATTERNS.includes(a.pattern) ? a.pattern : 'plain', badge: [...String(a.badge || '').trim()].slice(0, 8).join(''),
    photo: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.photo || '') && a.photo.length < 900000 ? a.photo : '' };
}
// Finds the signed-in person in whatever shape the account data has.
function findWho(o, depth = 0) {
  if (!o || typeof o !== 'object' || depth > 4) return null;
  const email = o.email_address || o.email;
  if (typeof email === 'string' && /^[^\s@]+@[^\s@]+$/.test(email)) return { email, who: [o.display_name, o.full_name, o.name].find(x => typeof x === 'string' && x.trim())?.trim() || '' };
  for (const k of ['account', 'user', 'data']) { const r = findWho(o[k], depth + 1); if (r) return r; }
  return null;
}
const label = (a, i) => a.name || a.who || a.email || (i > 0 ? 'New account' : 'My account');
// The sidebar can be pulled to any width; pulled small enough, it snaps to icons only.
const WIDE = 264, NARROW = 64, MAX = 440, SNAP = 170;
const cleanWidth = w => Number.isFinite(w) && w >= SNAP ? Math.min(MAX, Math.round(w)) : WIDE;
// Applies a new order, ignoring unknown ids and keeping any account that was left out.
function reorder(accounts, ids) {
  const want = [...new Set(Array.isArray(ids) ? ids : [])].map(id => accounts.find(a => a.id === id)).filter(Boolean);
  return [...want, ...accounts.filter(a => !want.includes(a))];
}
module.exports = { NARROW, SNAP, cleanWidth, reorder, PATTERNS, findWho, label, COLORS, isWeb, isClaude, cleanAccount };
