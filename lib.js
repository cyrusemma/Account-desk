const COLORS = ['#ffd23f', '#7cc6ff', '#ff8a70', '#c9a7ff', '#ff9fcb', '#d8d2c8'];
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
  return { id, name: String(a.name || '').trim().slice(0, 60), who: String(a.who || '').slice(0, 80), email: String(a.email || '').slice(0, 200), color: COLORS.includes(a.color) ? a.color : COLORS[0], note: String(a.note || '').trim().slice(0, 300) };
}
const label = (a, i) => a.name || a.who || a.email || (i > 0 ? 'New account' : 'My account');
module.exports = { label, COLORS, isWeb, isClaude, cleanAccount };
