import assert from 'node:assert/strict';
import { CDP_PORT, FILE_URL } from './test_config.mjs';
const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`)).json();
const page = targets.find((target) => target.type === 'page');
if (!page) throw new Error('No page target');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});
let nextId = 0;
const pending = new Map();
const exceptions = [];
const consoleErrors = [];
ws.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(JSON.stringify(message.error)));
    else resolve(message.result);
    return;
  }
  if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails);
  if (message.method === 'Runtime.consoleAPICalled' && (message.params.type === 'error' || message.params.type === 'warning')) consoleErrors.push(message.params.args);
});
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function click(selector) {
  const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  assert.equal(ok, true, `not found: ${selector}`);
  await sleep(30);
}
async function clickChip(kind, name) {
  const ok = await evaluate(`(() => {
    const el = Array.from(document.querySelectorAll('.covenant-chip')).find(
      (button) => button.dataset.kind === ${JSON.stringify(kind)} && button.dataset.name === ${JSON.stringify(name)}
    );
    if (!el) return false;
    el.click();
    return true;
  })()`);
  assert.equal(ok, true, `chip not found: ${kind}/${name}`);
  await sleep(30);
}
async function waitFor(expression, timeout = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(expression)) return true;
    await sleep(100);
  }
  throw new Error(`timed out: ${expression}`);
}

await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: FILE_URL });
await waitFor(`document.readyState === 'complete' && /BAN位模拟器/.test(document.title)`, 20000);
await evaluate('localStorage.clear()');
await send('Page.reload', { ignoreCache: true });
await sleep(900);
await waitFor(`document.readyState === 'complete' && /BAN位模拟器/.test(document.title)`, 20000);

// Fixture: seven selected slots need one additional 叙拉古 to activate it.
const bans = {
  core: ['维多利亚', '谢拉格', '卡西米尔', '乌萨斯', '莱塔尼亚'],
  minor: ['灵巧', '坚守', '突袭', '不屈', '奥术'],
};
await click('#clearBtn');
for (const name of bans.core) await clickChip('core', name);
for (const name of bans.minor) await clickChip('minor', name);

await click('.results-view-tab[data-result-view="manual"]');
await waitFor(`document.getElementById('manualView').hidden === false`);
await waitFor(`document.getElementById('manualBody').dataset.ballCount === '0'`);
await waitFor(`!!document.getElementById('manualBody').dataset.planKey`, 60000);

const info = await evaluate(`(() => {
  const body = document.getElementById('manualBody');
  const team = Array.from(body.querySelectorAll('.planner-op')).map((el) => ({
    name: el.querySelector('.op-wide-name')?.textContent || '',
    wildcard: el.classList.contains('is-wildcard'),
    tags: Array.from(el.querySelectorAll('.op-tag')).map((tag) => tag.textContent),
    title: el.getAttribute('title') || '',
    hasAvatarImage: Boolean(el.querySelector('img.op-avatar')),
    hasInitial: Boolean(el.querySelector('.op-initial')),
  }));
  const lingRows = Array.from(body.querySelectorAll('.ironhide-lit-grid .lit-row')).map((row) => ({
    head: row.querySelector('.lit-head')?.innerText.replace(/\\s+/g, ' ') || '',
    contributors: row.querySelector('.lit-contributors')?.textContent || '',
  }));
  const syr = lingRows.find((row) => /叙拉古/.test(row.head));
  return {
    team,
    wildcardCount: body.querySelectorAll('.planner-op.is-wildcard').length,
    notes: Array.from(body.querySelectorAll('.ironhide-gear-note')).map((el) => el.textContent),
    syr,
    ballSummary: document.getElementById('manualBalls').innerText.replace(/\\s+/g, ' '),
    tableRow0: body.querySelector('.ball-table tbody tr')?.innerText.replace(/\\s+/g, ' ') || '',
  };
})()`);
console.log('wildcard planner', JSON.stringify(info, null, 2));

assert.equal(info.team.length, 7);
assert.equal(info.wildcardCount, 1);
const wildcard = info.team.find((slot) => slot.wildcard);
assert.ok(wildcard);
assert.equal(wildcard.name, '叙拉古');
assert.deepEqual(wildcard.tags, ['任意叙拉古人即可', '按最低 2 金计入']);
assert.match(wildcard.title, /任意叙拉古人即可/);
assert.equal(wildcard.hasAvatarImage, false);
assert.equal(wildcard.hasInitial, true);
assert.equal(info.team.some((slot) => slot.name === '拉普兰德'), false);
assert.ok(info.team.some((slot) => slot.name === '复奏'));
assert.ok(info.notes.some((note) => note.includes('任意盟约占位只补一个盟约、不带装备')));
assert.ok(info.syr, 'missing 叙拉古 lit detail');
assert.match(info.syr.head, /3 \/ 3/);
assert.match(info.syr.contributors, /任意叙拉古人/);
assert.doesNotMatch(info.syr.contributors, /拉普兰德/);
assert.match(info.ballSummary, /当前 0 球：七人 18 \+ 球 0 = 18 金/);
assert.match(info.tableRow0, /^0当前/);
assert.match(info.tableRow0, /18/);

// The same placeholder rule must work in the mechanical planner.
await click('#clearBtn');
for (const name of ['萨尔贡', '维多利亚', '谢拉格', '乌萨斯', '伊比利亚']) await clickChip('core', name);
for (const name of ['精准', '迅捷', '奇迹', '突袭', '不屈']) await clickChip('minor', name);
await click('.results-view-tab[data-result-view="ironhide"]');
await waitFor(`document.getElementById('ironhideView').hidden === false`);
await waitFor(`document.getElementById('ironhideBody').dataset.ballCount === '1'`);
await waitFor(`!!document.getElementById('ironhideBody').dataset.planKey`, 60000);
const mechanical = await evaluate(`(() => {
  const body = document.getElementById('ironhideBody');
  const team = Array.from(body.querySelectorAll('.planner-op')).map((el) => ({
    name: el.querySelector('.op-wide-name')?.textContent || '',
    wildcard: el.classList.contains('is-wildcard'),
    tags: Array.from(el.querySelectorAll('.op-tag')).map((tag) => tag.textContent),
  }));
  const wildcard = team.find((slot) => slot.wildcard);
  const rows = Array.from(body.querySelectorAll('.ironhide-lit-grid .lit-row')).map((row) => ({
    head: row.querySelector('.lit-head')?.innerText.replace(/\\s+/g, ' ') || '',
    contributors: row.querySelector('.lit-contributors')?.textContent || '',
  }));
  return {
    team,
    wildcardCount: body.querySelectorAll('.planner-op.is-wildcard').length,
    wildcard,
    fixedText: document.getElementById('ironhideFixed').innerText.replace(/\\s+/g, ' '),
    ballSummary: document.getElementById('ironhideBalls').innerText.replace(/\\s+/g, ' '),
    score: body.querySelector('.ironhide-total strong')?.textContent,
    guard: rows.find((row) => /协防干员/.test(row.head)),
  };
})()`);
console.log('mechanical wildcard', JSON.stringify(mechanical, null, 2));
assert.equal(mechanical.team.length, 6);
assert.equal(mechanical.wildcardCount, 1);
assert.ok(mechanical.wildcard);
assert.equal(mechanical.wildcard.name, '协防干员');
assert.deepEqual(mechanical.wildcard.tags, ['任意拥有【协防干员】的干员即可', '按最低 2 金计入']);
assert.match(mechanical.fixedText, /暴躁铁皮/);
assert.equal(mechanical.score, '11');
assert.match(mechanical.ballSummary, /当前 1 球：六人 19 \+ 球 3 = 22 金/);
assert.ok(mechanical.guard);
assert.match(mechanical.guard.head, /2 \/ 2/);
assert.match(mechanical.guard.contributors, /任意拥有【协防干员】的干员/);

assert.equal(exceptions.length, 0);
assert.equal(consoleErrors.length, 0);
ws.close();
console.log('wildcard planner test completed');
