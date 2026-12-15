import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const CDP = `http://127.0.0.1:${Number(process.env.AVATAR_CDP_PORT) || 9224}`;
const data = JSON.parse(await fs.readFile(path.join(ROOT, '卫戍协议规程_全干员盟约.json'), 'utf8'));
const names = data.operators.map((op) => op.name);

const targets = await (await fetch(`${CDP}/json`)).json();
const page = targets.find((t) => t.type === 'page');
if (!page) throw new Error('no page target');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});
let nextId = 0;
const pending = new Map();
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  }
});
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}

if (!(await evaluate('location.origin'))?.includes('prts.wiki')) {
  await send('Page.navigate', { url: 'https://prts.wiki/api.php?action=query&format=json' });
  await new Promise((r) => setTimeout(r, 800));
}
console.log('origin:', await evaluate('location.origin'));

const found = new Map();
const missing = [];
for (let start = 0; start < names.length; start += 40) {
  const batch = names.slice(start, start + 40);
  const titles = batch.map((name) => `File:头像_${name}.png`);
  const expr = `(async () => {
    const titles = ${JSON.stringify(titles)};
    const u = new URL('/api.php', location.origin);
    u.searchParams.set('action', 'query');
    u.searchParams.set('titles', titles.join('|'));
    u.searchParams.set('prop', 'imageinfo');
    u.searchParams.set('iiprop', 'url');
    u.searchParams.set('format', 'json');
    u.searchParams.set('formatversion', '2');
    const r = await fetch(u, { credentials: 'include' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  })()`;
  const payload = await evaluate(expr);
  for (const p of payload.query?.pages || []) {
    if (p.imageinfo?.length) {
      const m = p.title.match(/^文件:头像\s+(.+)\.png$/);
      if (m) found.set(m[1], p.imageinfo[0].url);
    } else if (p.missing) {
      missing.push(p.title);
    }
  }
  console.log(`batch ${start + 1}-${start + batch.length}: found ${found.size}`);
}
for (const name of names) {
  if (!found.has(name)) missing.push(name);
}
console.log('found:', found.size, 'missing:', missing.length, missing);

const ordered = {};
for (const name of names) {
  if (found.has(name)) ordered[name] = found.get(name);
}
await fs.writeFile(path.join(HERE, 'avatar-urls.json'), JSON.stringify({
  source: 'https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录/干员数据库',
  total: Object.keys(ordered).length,
  images: ordered,
}, null, 2), 'utf8');
console.log('wrote avatar-urls.json');
ws.close();
