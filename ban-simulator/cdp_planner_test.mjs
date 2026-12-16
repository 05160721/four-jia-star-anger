import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { CDP_PORT, FILE_URL, TEST_OUT_DIR } from './test_config.mjs';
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
async function carryStates() {
  return evaluate(`Array.from(document.querySelectorAll('#ironhideCarries .planner-carry-toggle')).map(b => ({
    name: b.dataset.carry,
    checked: b.getAttribute('aria-checked') === 'true',
    disabled: b.disabled,
    note: b.querySelector('.planner-carry-note')?.textContent || '',
  }))`);
}

await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: FILE_URL });
await waitFor(`document.readyState === 'complete' && /BAN位模拟器/.test(document.title)`, 20000);
await evaluate('localStorage.clear()');
await send('Page.reload', { ignoreCache: true });
await sleep(1200);
await waitFor(`document.readyState === 'complete' && /BAN位模拟器/.test(document.title)`, 20000);

console.log('loaded title', await evaluate('document.title'));
console.log('solver present', await evaluate(`({solve: !!(window.solver && window.solver.Solve)})`));

const defaultView = await evaluate(`({
  views: Array.from(document.querySelectorAll('.results-view-tab')).map(b => b.dataset.resultView),
  active: document.querySelector('.results-view-tab.is-active')?.dataset.resultView,
  tabsHidden: document.getElementById('tabsBar').hidden,
  resultsHidden: document.getElementById('resultsBody').hidden,
  plannerHidden: document.getElementById('ironhideView').hidden,
  manualHidden: document.getElementById('manualView').hidden,
  probabilityHidden: document.getElementById('probabilityView').hidden,
  plannerInPanel: !!document.getElementById('ironhideView')?.closest('.results-panel'),
  oldStandalone: !!document.getElementById('ironhidePlanner'),
})`);
console.log('default view', defaultView);
assert.deepEqual(defaultView.views, ['matrix', 'ironhide', 'manual', 'probability']);
assert.equal(defaultView.active, 'matrix');
assert.equal(defaultView.tabsHidden, false);
assert.equal(defaultView.resultsHidden, false);
assert.equal(defaultView.plannerHidden, true);
assert.equal(defaultView.manualHidden, true);
assert.equal(defaultView.probabilityHidden, true);
assert.equal(defaultView.plannerInPanel, true);
assert.equal(defaultView.oldStandalone, false);
const viewLabels = await evaluate(`Array.from(document.querySelectorAll('.results-view-tab .results-view-name')).map((el) => el.innerText.trim())`);
console.log('view labels', viewLabels);
assert.deepEqual(viewLabels, ['本局反显', '机械队', '人工队', '指数排行榜']);

const testBans = {
  core: ['炎', '萨尔贡', '维多利亚', '叙拉古', '莱塔尼亚'],
  minor: ['精准', '灵巧', '远见', '突袭', '不屈'],
};

await click('#clearBtn');
await waitFor(`Number(document.getElementById('coreCount').textContent) === 0 && Number(document.getElementById('minorCount').textContent) === 0`);
await click('.results-view-tab[data-result-view="ironhide"]');
await waitFor(`document.getElementById('ironhideBody')?.innerText.includes('还需要选满')`);
const switched = await evaluate(`({
  active: document.querySelector('.results-view-tab.is-active')?.dataset.resultView,
  tabsHidden: document.getElementById('tabsBar').hidden,
  resultsHidden: document.getElementById('resultsBody').hidden,
  plannerHidden: document.getElementById('ironhideView').hidden,
  statsVisible: document.getElementById('statCore').offsetParent !== null,
})`);
assert.equal(switched.active, 'ironhide');
assert.equal(switched.tabsHidden, true);
assert.equal(switched.resultsHidden, true);
assert.equal(switched.plannerHidden, false);
assert.equal(switched.statsVisible, true);
const carryInitial = await carryStates();
console.log('initial carry switches', carryInitial);
assert.deepEqual(carryInitial.map((item) => item.name), ['华法琳', '帕拉斯', '塞雷娅']);
assert.equal(carryInitial.every((item) => !item.checked && !item.disabled), true);
console.log('planner view opened in the results panel');

for (const name of testBans.core) await clickChip('core', name);
for (const name of testBans.minor) await clickChip('minor', name);
const expectedPlanKey = await waitForPlan();
await sleep(100);

const result = await evaluate(`(() => {
  const body = document.getElementById('ironhideBody');
  const score = body.querySelector('.ironhide-total strong')?.textContent;
  const ops = Array.from(body.querySelectorAll('.planner-op .op-wide-name')).map(e => e.textContent);
  const gears = Array.from(body.querySelectorAll('.ironhide-gear-item .gear-copy strong')).map(e => e.textContent);
  const gearsMeta = Array.from(body.querySelectorAll('.ironhide-gear-item')).map(e => ({text: e.innerText, cls: e.className}));
  const lits = Array.from(body.querySelectorAll('.lit-row')).map(e => ({head: e.querySelector('.lit-head')?.innerText, contrib: e.querySelector('.lit-contributors')?.innerText}));
  return { score, ops, gears, gearsMeta, lits, text: body.innerText.slice(0, 2000) };
})()`);
console.log('RESULT', JSON.stringify(result, null, 2));
assert.equal(result.score, '11');
const candidateCount = await evaluate(`Number((document.getElementById('ironhideBody').innerText.match(/候选池：(\\d+) 名/) || [])[1])`);
assert.equal(candidateCount, 79);
assert.deepEqual(result.ops.sort(), ['卡达', '哈洛德', '水月', '锏', '塔露拉', '弑君者'].sort());
for (const name of ['维式重锤（任一）', '阿戈尔重刃', '叙拉古正装', '卡西米尔竞技旗', '莱塔尼亚小鼓']) {
  assert.ok(result.gears.includes(name), `missing gear ${name}`);
}
const litText = result.lits.map((x) => x.head).join('\n');
for (const name of ['维多利亚', '谢拉格', '阿戈尔', '叙拉古', '卡西米尔', '乌萨斯', '莱塔尼亚', '灵巧', '调和', '协防干员', '奥术']) {
  assert.match(litText, new RegExp(name));
}
const gearUi = await evaluate(`(() => {
  const body = document.getElementById('ironhideBody');
  const rowInfo = (row) => ({
    name: row.querySelector('.gear-title strong')?.textContent || '',
    tier: row.querySelector('.gear-tier')?.textContent || '',
    hasCheck: !!row.querySelector('.gear-check'),
    checkLabel: row.querySelector('.gear-check')?.getAttribute('aria-label') || '',
  });
  const ball = body.querySelector('.ironhide-gear-ball');
  return {
    ball: rowInfo(ball),
    gear: Array.from(body.querySelectorAll('.ironhide-gear-item:not(.is-empty)')).map(rowInfo),
  };
})()`);
assert.equal(gearUi.ball.name, '变形同构体');
assert.equal(gearUi.ball.tier, 'Ⅵ阶');
assert.equal(gearUi.ball.hasCheck, true);
assert.match(gearUi.ball.checkLabel, /变形同构体/);
const tierByName = Object.fromEntries(gearUi.gear.map((row) => [row.name, row.tier]));
for (const [name, tier] of Object.entries({
  '维式重锤（任一）': 'Ⅰ–Ⅵ阶',
  '阿戈尔重刃': 'Ⅲ阶',
  '叙拉古正装': 'Ⅲ阶',
  '卡西米尔竞技旗': 'Ⅳ阶',
  '莱塔尼亚小鼓': 'Ⅳ阶',
})) {
  assert.equal(tierByName[name], tier, `bad tier for ${name}`);
}
for (const row of gearUi.gear) {
  assert.ok(row.tier, `missing tier for ${row.name}`);
  assert.equal(row.hasCheck, true, `missing checkbox for ${row.name}`);
  assert.match(row.checkLabel, /标记已获得/);
}
const carryWithSample = await carryStates();
assert.equal(carryWithSample.every((item) => !item.checked && !item.disabled), true);
console.log('all-off carry sample plan ok');
console.log('exceptions before screenshots', exceptions.length, consoleErrors.length);
if (exceptions.length) console.log(JSON.stringify(exceptions.slice(0,2), null, 2));
if (consoleErrors.length) console.log(JSON.stringify(consoleErrors.slice(0,4), null, 2));

const planKey = await evaluate(`document.getElementById('ironhideBody').dataset.planKey`);
assert.ok(planKey);
await click('#ironhideRefreshBtn');
await sleep(20);
assert.equal(await evaluate(`!!document.querySelector('#ironhideBody .planner-state.is-loading')`), true);
await waitFor(`document.getElementById('ironhideBody').dataset.planKey === ${JSON.stringify(planKey)}`, 15000);
console.log('refresh re-solve ok');

// Toggle one default carry on/off; the cache key and plan must react.
await click('#ironhideCarries .planner-carry-toggle[data-carry="华法琳"]');
let carry = await carryStates();
assert.equal(carry.find((item) => item.name === '华法琳').checked, true);
const withWarfarinKey = await waitForPlan();
assert.notEqual(withWarfarinKey, expectedPlanKey);
await click('#ironhideCarries .planner-carry-toggle[data-carry="华法琳"]');
carry = await carryStates();
assert.equal(carry.find((item) => item.name === '华法琳').checked, false);
assert.equal(await waitForPlan(), expectedPlanKey);

// Saria has the same switch behavior, but is not force-carried by default.
await click('#ironhideCarries .planner-carry-toggle[data-carry="塞雷娅"]');
carry = await carryStates();
assert.equal(carry.find((item) => item.name === '塞雷娅').checked, true);
await waitForPlan();
const sariaPlanOps = await evaluate(`Array.from(document.querySelectorAll('#ironhideBody .planner-op .op-wide-name')).map(el => el.textContent)`);
assert.equal(sariaPlanOps.includes('塞雷娅'), true);
await click('#ironhideCarries .planner-carry-toggle[data-carry="塞雷娅"]');
assert.equal(await waitForPlan(), expectedPlanKey);
console.log('carry toggle on/off and Saria switch ok');

// Turn on the two bannable default carriers, then ban both by covering their minors.
await click('#ironhideCarries .planner-carry-toggle[data-carry="华法琳"]');
await click('#ironhideCarries .planner-carry-toggle[data-carry="帕拉斯"]');
await waitForPlan();
await clickChip('minor', '突袭');
await clickChip('minor', '不屈');
await clickChip('minor', '聚合');
await clickChip('minor', '助力');
const bannedCarries = await carryStates();
console.log('carry switches while banned', bannedCarries);
const bannedWarfarin = bannedCarries.find((item) => item.name === '华法琳');
const bannedPallas = bannedCarries.find((item) => item.name === '帕拉斯');
const sariaDuringBan = bannedCarries.find((item) => item.name === '塞雷娅');
assert.equal(bannedWarfarin.checked, false);
assert.equal(bannedWarfarin.disabled, true);
assert.equal(bannedWarfarin.note, '被ban');
assert.equal(bannedPallas.checked, false);
assert.equal(bannedPallas.disabled, true);
assert.equal(bannedPallas.note, '被ban');
assert.equal(sariaDuringBan.checked, false);
assert.equal(sariaDuringBan.disabled, false);
await waitForPlan();
const bannedPlanOps = await evaluate(`Array.from(document.querySelectorAll('#ironhideBody .planner-op .op-wide-name')).map(el => el.textContent)`);
assert.equal(bannedPlanOps.includes('华法琳'), false);
assert.equal(bannedPlanOps.includes('帕拉斯'), false);

// Lift the bans; manually enabled switches return on and the plan includes both again.
await clickChip('minor', '聚合');
await clickChip('minor', '助力');
await clickChip('minor', '突袭');
await clickChip('minor', '不屈');
const restoredCarries = await carryStates();
assert.equal(restoredCarries.find((item) => item.name === '华法琳').checked, true);
assert.equal(restoredCarries.find((item) => item.name === '帕拉斯').checked, true);
assert.equal(restoredCarries.find((item) => item.name === '塞雷娅').checked, false);
await waitForPlan();
const restoredOps = await evaluate(`Array.from(document.querySelectorAll('#ironhideBody .planner-op .op-wide-name')).map(el => el.textContent)`);
assert.equal(restoredOps.includes('华法琳'), true);
assert.equal(restoredOps.includes('帕拉斯'), true);
await click('#ironhideCarries .planner-carry-toggle[data-carry="华法琳"]');
await click('#ironhideCarries .planner-carry-toggle[data-carry="帕拉斯"]');
assert.equal(await waitForPlan(), expectedPlanKey);
console.log('banned carry switches disable/off and restore ok');

// Switch back to the matrix view, then return; both interfaces must stay usable.
await click('.results-view-tab[data-result-view="matrix"]');
const matrix = await evaluate(`({
  active: document.querySelector('.results-view-tab.is-active')?.dataset.resultView,
  tabsHidden: document.getElementById('tabsBar').hidden,
  resultsHidden: document.getElementById('resultsBody').hidden,
  plannerHidden: document.getElementById('ironhideView').hidden,
  cards: document.querySelectorAll('#resultsBody .covenant-card').length,
  core: Number(document.getElementById('coreCount').textContent),
  minor: Number(document.getElementById('minorCount').textContent),
})`);
assert.equal(matrix.active, 'matrix');
assert.equal(matrix.tabsHidden, false);
assert.equal(matrix.resultsHidden, false);
assert.equal(matrix.plannerHidden, true);
assert.equal(matrix.cards, 16);
assert.deepEqual([matrix.core, matrix.minor], [5, 5]);
await click('.results-view-tab[data-result-view="ironhide"]');
await waitFor(`document.getElementById('ironhideBody').dataset.planKey === ${JSON.stringify(expectedPlanKey)}`, 15000);
console.log('view switch round-trip ok');

await send('Emulation.setDeviceMetricsOverride', { width: 1700, height: 1200, deviceScaleFactor: 1, mobile: false });
await sleep(300);
await evaluate('window.scrollTo(0, 0)');
await sleep(150);
let shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
await fs.writeFile(path.join(TEST_OUT_DIR, 'planner-desktop.png'), Buffer.from(shot.data, 'base64'));

const panelRect = await evaluate(`(() => {
  const r = document.querySelector('.results-panel').getBoundingClientRect();
  return { x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height };
})()`);
const panelShot = await send('Page.captureScreenshot', {
  format: 'png',
  fromSurface: true,
  captureBeyondViewport: true,
  clip: { x: Math.max(0, panelRect.x - 8), y: Math.max(0, panelRect.y - 8), width: panelRect.width + 16, height: panelRect.height + 16, scale: 1 },
});
await fs.writeFile(path.join(TEST_OUT_DIR, 'planner-results-panel.png'), Buffer.from(panelShot.data, 'base64'));

await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await sleep(250);
const overflow = await evaluate(`({
  innerWidth: window.innerWidth,
  docWidth: document.documentElement.scrollWidth,
  bodyWidth: document.body.scrollWidth,
})`);
console.log('mobile overflow check', overflow);
assert.ok(overflow.docWidth <= overflow.innerWidth + 1, `horizontal overflow: ${JSON.stringify(overflow)}`);
await evaluate(`document.querySelector('.results-panel').scrollIntoView({ block: 'start' })`);
await sleep(200);
shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
await fs.writeFile(path.join(TEST_OUT_DIR, 'planner-mobile.png'), Buffer.from(shot.data, 'base64'));
await send('Emulation.clearDeviceMetricsOverride');

assert.equal(exceptions.length, 0);
assert.equal(consoleErrors.length, 0);
ws.close();
console.log('planner test completed');
