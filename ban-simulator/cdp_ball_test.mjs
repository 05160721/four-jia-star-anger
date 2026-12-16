import assert from 'node:assert/strict';
import { CDP_PORT, FILE_URL } from './test_config.mjs';
const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`)).json();
const page = targets.find((t) => t.type === 'page');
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
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') exceptions.push(msg.params.exceptionDetails);
  if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'warning')) consoleErrors.push(msg.params.args);
});
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || JSON.stringify(res.exceptionDetails));
  return res.result.value;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function click(selector) {
  const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  assert.equal(ok, true, `not found: ${selector}`);
  await sleep(30);
}
async function clickChip(kind, name) {
  const ok = await evaluate(`(() => {
    const el = Array.from(document.querySelectorAll('.covenant-chip')).find(b => b.dataset.kind === ${JSON.stringify(kind)} && b.dataset.name === ${JSON.stringify(name)});
    if (!el) return false; el.click(); return true;
  })()`);
  assert.equal(ok, true, `chip not found ${kind}/${name}`);
  await sleep(30);
}
async function waitFor(expression, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(expression)) return true;
    await sleep(100);
  }
  throw new Error(`timed out: ${expression}`);
}
async function currentPlanKey() {
  return evaluate(`(() => {
    const chips = Array.from(document.querySelectorAll('.covenant-chip.is-selected'));
    const core = chips.filter(b => b.dataset.kind === 'core').map(b => b.dataset.name).sort().join('|');
    const minor = chips.filter(b => b.dataset.kind === 'minor').map(b => b.dataset.name).sort().join('|');
    const carry = Array.from(document.querySelectorAll('#ironhideCarries .planner-carry-toggle[aria-checked="true"]')).map(b => b.dataset.carry).join('|');
    return core + '::' + minor + '::' + carry;
  })()`);
}
async function waitForPlan(timeout = 15000) {
  const key = await currentPlanKey();
  await waitFor(`document.getElementById('ironhideBody').dataset.planKey === ${JSON.stringify(key)}`, timeout);
  return key;
}
async function waitForBallCount(count) {
  await waitFor(`document.getElementById('ironhideBody')?.dataset.ballCount === ${JSON.stringify(String(count))}`);
}
async function normalized(selector) {
  return evaluate(`document.querySelector(${JSON.stringify(selector)})?.innerText.replace(/\\s+/g, ' ').trim() || ''`);
}
async function assertNoGearOverlap(label) {
  const snapshot = await evaluate(`(() => {
    const rowInfo = (row) => ({
      name: row.querySelector('.gear-copy strong')?.textContent || '',
      tier: row.querySelector('.gear-tier')?.textContent || '',
      hasCheck: !!row.querySelector('.gear-check'),
    });
    const mainRows = Array.from(document.querySelectorAll('#ironhideView .ironhide-gear-item:not(.is-empty)')).map(rowInfo);
    const backupRows = Array.from(document.querySelectorAll('#ironhideView .backup-item')).map(rowInfo);
    const main = mainRows.map((row) => row.name);
    const backup = backupRows.map((row) => row.name);
    const ball = document.querySelector('#ironhideView .ironhide-gear-ball');
    const counts = {};
    for (const name of [...main, ...backup]) counts[name] = (counts[name] || 0) + 1;
    return {
      main,
      backup,
      counts,
      mainRows,
      backupRows,
      ball: {
        name: ball?.querySelector('.gear-ball-copy strong')?.textContent || '',
        tier: ball?.querySelector('.gear-tier')?.textContent || '',
        hasCheck: !!ball?.querySelector('.gear-check'),
      },
    };
  })()`);
  const overlap = snapshot.backup.filter((name) => snapshot.main.includes(name));
  assert.deepEqual(overlap, [], `${label}: backup repeats Ironhide gear: ${overlap.join(', ')}`);
  assert.ok(
    Object.values(snapshot.counts).every((count) => count <= 2),
    `${label}: equipment total count exceeds two: ${JSON.stringify(snapshot.counts)}`,
  );
  assert.equal(snapshot.ball.name, '变形同构体');
  assert.equal(snapshot.ball.tier, '6阶');
  assert.equal(snapshot.ball.hasCheck, true);
  for (const row of [...snapshot.mainRows, ...snapshot.backupRows]) {
    assert.ok(row.tier, `${label}: missing tier for ${row.name}`);
    assert.equal(row.hasCheck, true, `${label}: missing checkbox for ${row.name}`);
  }
  return snapshot;
}

await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: FILE_URL });
await waitFor(`document.readyState === 'complete' && /BAN位模拟器/.test(document.title)`, 20000);
await evaluate('localStorage.clear()');
await send('Page.reload', { ignoreCache: true });
await sleep(1000);
await waitFor(`document.readyState === 'complete' && /BAN位模拟器/.test(document.title)`, 20000);

await click('#clearBtn');
await waitFor(`Number(document.getElementById('coreCount').textContent) === 0 && Number(document.getElementById('minorCount').textContent) === 0`);
await click('.results-view-tab[data-result-view="ironhide"]');
await waitFor(`document.getElementById('ironhideView').hidden === false`);
await waitFor(`document.getElementById('ironhideBalls')?.innerText.includes('转职球数量')`);
const noSelectionCopy = await normalized('#ironhideBalls');
assert.match(noSelectionCopy, /转职球数量/);
assert.match(noSelectionCopy, /1 颗/);
assert.match(noSelectionCopy, /暴躁自用 1 颗 \+ 备选栏 0 颗/);
assert.match(noSelectionCopy, /选满 5\+5 后给出推荐购买球数/);
assert.equal(await evaluate(`!!document.querySelector('#ironhideBalls [data-ball-step="1"]')`), true);

const testBans = {
  core: ['炎', '萨尔贡', '维多利亚', '叙拉古', '莱塔尼亚'],
  minor: ['精准', '灵巧', '远见', '突袭', '不屈'],
};
for (const name of testBans.core) await clickChip('core', name);
for (const name of testBans.minor) await clickChip('minor', name);
await waitForPlan();
await waitForBallCount(1);

const initial = await evaluate(`(() => {
  const rows = Array.from(document.querySelectorAll('.ball-table tbody tr'));
  return {
    ballText: document.getElementById('ironhideBalls').innerText.replace(/\\s+/g, ' '),
    planCount: document.getElementById('ironhideBody').dataset.ballCount,
    backupCount: document.querySelectorAll('#ironhideView .backup-item').length,
    rowCount: rows.length,
    gearCounts: rows.map(tr => tr.querySelectorAll('.ball-gear-chip').length),
    currentRows: rows.filter(tr => tr.classList.contains('is-current')).map(tr => tr.innerText.split('\\n')[0]),
    recommendedRows: rows.filter(tr => tr.classList.contains('is-recommended')).map(tr => tr.innerText.split('\\n')[0]),
    applyButton: !!document.querySelector('#ironhideBalls [data-ball-apply]'),
    tableText: document.querySelector('.ball-table')?.innerText.replace(/\\s+/g, ' ') || '',
  };
})()`);
console.log('initial ball state', initial);
assert.equal(initial.planCount, '1');
assert.equal(initial.backupCount, 0);
assert.equal(initial.rowCount, 8);
assert.deepEqual(initial.gearCounts, [0, 1, 2, 3, 4, 5, 6, 7]);
assert.equal(initial.currentRows.length, 1);
assert.equal(initial.recommendedRows.length, 1);
assert.match(initial.recommendedRows[0], /^3/);
assert.equal(initial.applyButton, true);
assert.match(initial.ballText, /推荐购买 3 个/);
assert.match(initial.ballText, /再买 2 个/);
assert.match(initial.ballText, /推荐档：六人 20 \+ 球 9 = 29 金 \/ 阈值 30 金/);
assert.match(initial.ballText, /当前 1 球：六人 20 \+ 球 3 = 23 金/);
assert.match(initial.tableText, /推荐/);

await click('#ironhideBalls [data-ball-step="1"]');
await waitForBallCount(2);
const n2 = await evaluate(`(() => {
  const mainGears = Array.from(document.querySelectorAll('#ironhideView .ironhide-gear-item .gear-copy strong')).map(e => e.textContent);
  const backup = Array.from(document.querySelectorAll('#ironhideView .backup-item')).map(e => e.innerText.replace(/\\s+/g, ' '));
  const stateText = document.getElementById('ironhideBalls').innerText.replace(/\\s+/g, ' ');
  return {
    mainGears,
    backup,
    stateText,
    applyButton: !!document.querySelector('#ironhideBalls [data-ball-apply]'),
    lit: document.querySelector('#ironhideBody .ironhide-total strong')?.textContent,
  };
})()`);
console.log('N=2', n2);
assert.equal(n2.backup.length, 1);
assert.match(n2.backup[0], /给 魔王/);
for (const forbidden of ['突袭手雷', '不屈弹射器', '坚守盾牌']) {
  assert.equal(n2.mainGears.includes(forbidden), false, `${forbidden} should not be transferable to Ironhide`);
}
assert.equal(n2.applyButton, true);
assert.match(n2.stateText, /当前 2 球：六人 21 \+ 球 6 = 27 金/);
assert.match(n2.stateText, /推荐购买 3 个/);
assert.equal(n2.lit, '12');
await assertNoGearOverlap('N=2');

const n2Gear = await evaluate(`(() => {
  const item = document.querySelector('#ironhideView .backup-item');
  const input = item?.querySelector('.gear-check');
  return {
    name: item?.querySelector('.gear-copy strong')?.textContent || '',
    tier: item?.querySelector('.gear-tier')?.textContent || '',
    checked: !!input?.checked,
    got: !!item?.classList.contains('is-got'),
  };
})()`);
assert.ok(n2Gear.name);
assert.ok(n2Gear.tier);
assert.equal(n2Gear.checked, false);
assert.equal(n2Gear.got, false);
await click('#ironhideView .backup-item .gear-check');
await waitFor(`!!document.querySelector('#ironhideView .backup-item .gear-check:checked')`);
const checkedGear = await evaluate(`(() => {
  const item = document.querySelector('#ironhideView .backup-item');
  return {
    got: !!item?.classList.contains('is-got'),
    checked: !!item?.querySelector('.gear-check')?.checked,
  };
})()`);
assert.deepEqual(checkedGear, { got: true, checked: true });
const savedGear = await evaluate(`(() => {
  const state = JSON.parse(localStorage.getItem('sp_regulation_ban_simulator_v1') || '{}');
  const found = [];
  for (const [key, copiesByItem] of Object.entries(state.gearChecklist || {})) {
    if (!key.startsWith('ironhide::')) continue;
    for (const [name, copies] of Object.entries(copiesByItem || {})) {
      if (name === ${JSON.stringify(n2Gear.name)}) found.push({ key, name, copies });
    }
  }
  return found;
})()`);
console.log('gear checklist saved', savedGear);
assert.ok(savedGear.some((entry) => entry.name === n2Gear.name && Array.isArray(entry.copies) && entry.copies.includes(1)));

await send('Page.reload', { ignoreCache: true });
await sleep(1000);
await waitFor(`document.readyState === 'complete' && /BAN位模拟器/.test(document.title)`, 20000);
await waitFor(`document.getElementById('ironhideView').hidden === false`);
await waitForBallCount(2);
await waitForPlan();
await waitFor(`Array.from(document.querySelectorAll('#ironhideView .backup-item')).some((item) => item.querySelector('.gear-copy strong')?.textContent === ${JSON.stringify(n2Gear.name)} && item.querySelector('.gear-check')?.checked)`);
const persistedGear = await evaluate(`(() => {
  const item = Array.from(document.querySelectorAll('#ironhideView .backup-item')).find((row) => row.querySelector('.gear-copy strong')?.textContent === ${JSON.stringify(n2Gear.name)});
  return {
    got: !!item?.classList.contains('is-got'),
    checked: !!item?.querySelector('.gear-check')?.checked,
  };
})()`);
assert.deepEqual(persistedGear, { got: true, checked: true });
await click('#ironhideView .backup-item .gear-check:checked');
await waitFor(`!document.querySelector('#ironhideView .backup-item .gear-check:checked')`);
const clearedGear = await evaluate(`(() => {
  const state = JSON.parse(localStorage.getItem('sp_regulation_ban_simulator_v1') || '{}');
  const found = [];
  for (const copiesByItem of Object.values(state.gearChecklist || {})) {
    for (const [name, copies] of Object.entries(copiesByItem || {})) {
      if (name === ${JSON.stringify(n2Gear.name)} && Array.isArray(copies) && copies.length) found.push(name);
    }
  }
  return found;
})()`);
assert.deepEqual(clearedGear, []);

await click('#ironhideBalls [data-ball-step="1"]');
await waitForBallCount(3);
const n3 = await evaluate(`(() => ({
  backupCount: document.querySelectorAll('#ironhideView .backup-item').length,
  stateText: document.getElementById('ironhideBalls').innerText.replace(/\\s+/g, ' '),
  applyButton: !!document.querySelector('#ironhideBalls [data-ball-apply]'),
  currentRow: document.querySelector('.ball-table tbody tr.is-current')?.innerText.replace(/\\s+/g, ' ') || '',
}))()`);
console.log('N=3', n3);
assert.equal(n3.backupCount, 2);
assert.match(n3.stateText, /当前 3 球：六人 20 \+ 球 9 = 29 金/);
assert.equal(n3.applyButton, false);
assert.doesNotMatch(n3.currentRow, /超出阈值/);
await assertNoGearOverlap('N=3');
assert.deepEqual(
  await evaluate(`Array.from(document.querySelectorAll('#ironhideView .backup-item .gear-check')).map((input) => input.checked)`),
  [false, false],
);
await click('#ironhideView .backup-item:nth-child(2) .gear-check');
await waitFor(`document.querySelectorAll('#ironhideView .backup-item .gear-check')[1]?.checked === true`);
assert.deepEqual(
  await evaluate(`Array.from(document.querySelectorAll('#ironhideView .backup-item .gear-check')).map((input) => input.checked)`),
  [false, true],
);
await click('#ironhideView .backup-item:nth-child(2) .gear-check');
await waitFor(`Array.from(document.querySelectorAll('#ironhideView .backup-item .gear-check')).every((input) => !input.checked)`);

await click('#ironhideBalls [data-ball-step="1"]');
await waitForBallCount(4);
const n4Row = await evaluate(`document.querySelector('.ball-table tbody tr.is-current')?.innerText.replace(/\\s+/g, ' ') || ''`);
assert.match(n4Row, /超出阈值/);

await click('#ironhideBalls [data-ball-apply]');
await waitForBallCount(3);
assert.equal(await evaluate(`!!document.querySelector('#ironhideBalls [data-ball-apply]')`), false);

for (let count = 4; count <= 8; count += 1) {
  await click('#ironhideBalls [data-ball-step="1"]');
  await waitForBallCount(count);
}
const n8 = await evaluate(`(() => {
  const hosts = Array.from(document.querySelectorAll('#ironhideView .backup-item')).map(item => {
    const small = item.querySelector('.gear-copy small')?.innerText || '';
    const match = small.match(/给 (.+?)(?: · |$)/);
    return match ? match[1] : null;
  });
  return {
    backupCount: document.querySelectorAll('#ironhideView .backup-item').length,
    hosts,
    plusDisabled: document.querySelector('#ironhideBalls [data-ball-step="1"]')?.disabled,
    stateText: document.getElementById('ironhideBalls').innerText.replace(/\\s+/g, ' '),
  };
})()`);
console.log('N=8 hosts', n8);
assert.equal(n8.backupCount, 7);
assert.equal(new Set(n8.hosts).size, 7);
assert.equal(n8.hosts.includes('暴躁铁皮'), false);
assert.equal(n8.plusDisabled, true);
assert.match(n8.stateText, /推荐购买 3 个/);
assert.match(n8.stateText, /当前 8 球：六人 21 \+ 球 24 = 45 金/);
await assertNoGearOverlap('N=8');

await click('#ironhideBalls [data-ball-apply]');
await waitForBallCount(3);

await send('Page.reload', { ignoreCache: true });
await sleep(900);
await waitFor(`document.readyState === 'complete' && /BAN位模拟器/.test(document.title)`, 20000);
await waitForBallCount(3);
await waitForPlan();
const reloaded = await evaluate(`({
  view: document.querySelector('.results-view-tab.is-active')?.dataset.resultView,
  ballText: document.getElementById('ironhideBalls').innerText.replace(/\\s+/g, ' '),
  ballCount: document.getElementById('ironhideBody').dataset.ballCount,
})`);
console.log('reloaded', reloaded);
assert.equal(reloaded.view, 'ironhide');
assert.equal(reloaded.ballCount, '3');
assert.match(reloaded.ballText, /当前 3 球/);

console.log('exceptions', exceptions.length, 'console errors', consoleErrors.length);
if (exceptions.length) console.log(JSON.stringify(exceptions.slice(0, 2), null, 2));
if (consoleErrors.length) console.log(JSON.stringify(consoleErrors.slice(0, 4), null, 2));
assert.equal(exceptions.length, 0);
assert.equal(consoleErrors.length, 0);
ws.close();
console.log('ball planner test completed');
