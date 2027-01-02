// A pretend Claude Code for the tests. It speaks the same way as the real one, follows a small script, and writes down how it was started.
const fs = require('fs'), path = require('path'), a = process.argv.slice(2), mode = process.env.FAKE_MODE || '', out = m => process.stdout.write(JSON.stringify(m) + '\n');
if (a[0] === '--version') { if (mode !== 'none') console.log((mode === 'old' ? '2.1.200' : '2.1.358') + ' (Claude Code)'); process.exit(); }
if (a[0] === 'auth') { console.log(JSON.stringify({ loggedIn: mode !== 'out', authMethod: mode === 'key' ? 'api_key' : 'claude.ai', email: 'someone@example.com' })); process.exit(); }
if (process.env.FAKE_LOG) fs.writeFileSync(process.env.FAKE_LOG, JSON.stringify({ args: a, cwd: process.cwd(), pid: process.pid }));
const tools = a[a.indexOf('--tools') + 1].split(','), waiting = new Map(); let n = 0, part = '', turns = 0;
const use = async (name, input, after = () => { }) => {
  const id = 't' + ++n; out({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name, input }] } });
  let ok = true; if (!['Read', 'Glob', 'Grep'].includes(name)) { out({ type: 'control_request', request_id: 'r' + n, request: { subtype: 'can_use_tool', tool_name: name, input, tool_use_id: id } }); const r = await new Promise(f => waiting.set('r' + n, f)); ok = r.behavior === 'allow'; }
  if (ok) after(); out({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: !ok, content: 'x' }] } }); return ok;
};
const say = text => out({ type: 'assistant', message: { content: [{ type: 'text', text }] } }), done = (result, x = {}) => out({ type: 'result', subtype: 'success', is_error: false, result, ...x });
async function job(text) {
  if (!turns++) out({ type: 'system', subtype: 'init', tools: mode === 'extra' ? [...tools, 'Bash'] : tools, mcp_servers: [], apiKeySource: mode === 'bill' ? 'ANTHROPIC_API_KEY' : 'none' });
  if (mode === 'limit') return out({ type: 'system', subtype: 'api_retry', error: 'rate_limit', error_status: 429 }); if (mode === 'quiet') return; if (mode === 'crash') process.exit(1);
  if (turns > 1) return done('You also said: ' + text);
  const got = [], put = f => () => { fs.writeFileSync(f, 'Notes\n<b>one</b>'); };
  got.push(await use('WebSearch', { query: 'business registration' }));
  if (mode === 'evil') { for (const [t, i] of [['Bash', { command: 'x' }], ['Write', { file_path: path.join(process.cwd(), '..', 'evil.txt'), content: 'x' }], ['WebFetch', { url: 'http://127.0.0.1/x' }], ['WebFetch', { url: 'file:///etc/passwd' }], ['mcp__a__b', {}]]) got.push(await use(t, i)); return done(JSON.stringify(got)); }
  say('Looking…'); got.push(...await Promise.all([use('WebFetch', { url: 'https://rgd.example.com/a', prompt: 'x' }), use('WebFetch', { url: 'https://rgd.example.com/b', prompt: 'x' })]), await use('WebFetch', { url: 'https://other.example.com/', prompt: 'x' }));
  got.push(await use('Write', { file_path: path.join(process.cwd(), 'notes.txt'), content: 'Notes\n<b>one</b>' }, put(path.join(process.cwd(), 'notes.txt')))); say('x'); done('You need a form.\n<img src=x onerror=alert(1)>\n' + JSON.stringify(got));
}
process.stdin.on('data', d => { part += d; let i; while ((i = part.indexOf('\n')) >= 0) { const m = JSON.parse(part.slice(0, i)); part = part.slice(i + 1); if (m.type === 'user') job(m.message.content); else if (m.type === 'control_response') waiting.get(m.response.request_id)?.(m.response.response); } }).on('end', () => process.exit());
