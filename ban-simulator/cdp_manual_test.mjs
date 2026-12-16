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
  if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) consoleErrors.push(msg.params.args);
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
async function currentKey() {
  return evaluate(`(() => {
    const chips = Array.from(document.querySelectorAll('.covenant-chip.is-selected'));
    const core = chips.filter(b => b.dataset.kind === 'core').map(b => b.dataset.name).sort().join('|');
    const minor = chips.filter(b => b.dataset.kind === 'minor').map(b => b.dataset.name).sort().join('|');
    const carry = Array.from(document.querySelectorAll('#manualCarries .planner-carry-toggle[aria-checked="true"]')).map(b => b.dataset.carry).join('|');
    return core + '::' + minor + '::' + carry;
  })()`);
}
async function waitForPlan(timeout = 15000) {
  const key = await currentKey();
  const fullKey = 'manual::' + key;
  await waitFor(`document.getElementById('manualBody').dataset.planKey === ${JSON.stringify(fullKey)}`, timeout);
  return fullKey;
}
async function waitForBallCount(count) {
  await waitFor(`document.getElementById('manualBody')?.dataset.ballCount === ${JSON.stringify(String(count))}`);
}

await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: FILE_URL });
await waitFor(`document.readyState === 'complete' && /BAN位模拟器/.test(document.title)`, 20000);
await evaluate('localStorage.clear()');
await send('Page.reload', { ignoreCache: true });
await sleep(900);
await waitFor(`document.readyState === 'complete' && /BAN位模拟器/.test(document.title)`, 20000);

await click('#clearBtn');
await waitFor(`Number(document.getElementById('coreCount').textContent) === 0 && Number(document.getElementById('minorCount').textContent) === 0`);
for (const name of ['炎', '萨尔贡', '维多利亚', '叙拉古', '莱塔尼亚']) await clickChip('core', name);
for (const name of ['精准', '灵巧', '远见', '突袭', '不屈']) await clickChip('minor', name);
await click('.results-view-tab[data-result-view="manual"]');
await waitFor(`document.getElementById('manualView').hidden === false`);
await waitForPlan();
await waitForBallCount(0);

const initial = await evaluate(`(() => {
  const body = document.getElementById('manualBody');
  return {
    view: document.querySelector('.results-view-tab.is-active')?.dataset.resultView,
    fixedNames: Array.from(document.querySelectorAll('#manualFixed .planner-fixed-card strong')).map(el => el.textContent),
    opCount: body.querySelectorAll('.planner-op').length,
    opNames: Array.from(body.querySelectorAll('.planner-op .op-wide-name')).map(el => el.textContent),
    score: body.querySelector('.ironhide-total strong')?.textContent,
    candidateText: body.innerText.match(/候选池：([^\\n]+)/)?.[1] || '',
    hasGearBlock: !!body.querySelector('.ironhide-gear-ball'),
    hasIronhideBlockText: body.innerText.includes('暴躁铁皮 · 6 装备槽'),
    ballText: document.getElementById('manualBalls').innerText.replace(/\\s+/g, ' '),
    ballTableRows: Array.from(body.querySelectorAll('.ball-table tbody tr')).map(tr => tr.innerText.replace(/\\s+/g, ' ')),
    backupCount: body.querySelectorAll('.backup-item').length,
    carries: Array.from(document.querySelectorAll('#manualCarries .planner-carry-toggle')).map(button => ({
      name: button.dataset.carry,
      label: button.querySelector('.planner-carry-copy strong')?.textContent || '',
      checked: button.getAttribute('aria-checked') === 'true',
      disabled: button.disabled,
    })),
    minusDisabled: document.querySelector('#manualBalls [data-ball-step="-1"]')?.disabled,
    plusDisabled: document.querySelector('#manualBalls [data-ball-step="1"]')?.disabled,
    applyButton: !!document.querySelector('#manualBalls [data-ball-apply]'),
    topSingle: document.querySelector('#manualBody .ironhide-top')?.classList.contains('is-single'),
  };
})()`);
console.log('manual initial', initial);
assert.equal(initial.view, 'manual');
assert.deepEqual(initial.fixedNames, ['魔王']);
assert.equal(initial.opCount, 7);
assert.equal(initial.score, '10');
assert.match(initial.candidateText, /^80 名/);
assert.equal(initial.hasGearBlock, false);
assert.equal(initial.hasIronhideBlockText, false);
assert.equal(initial.ballTableRows.length, 9);
assert.match(initial.ballText, /转职球数量 0 颗/);
assert.match(initial.ballText, /全队 0 颗 · 均写入备选栏/);
assert.match(initial.ballText, /推荐购买 2 颗/);
assert.match(initial.ballText, /推荐档：七人 24 \+ 球 6 = 30 金 \/ 阈值 30 金/);
assert.match(initial.ballText, /当前 0 球：七人 25 \+ 球 0 = 25 金/);
assert.equal(initial.backupCount, 0);
assert.equal(initial.carries.length, 3);
assert.deepEqual(initial.carries.map(item => item.name), ['华法琳', '阿米娅(医疗)', '凛御银灰']);
assert.deepEqual(initial.carries.map(item => item.label), ['华法琳', '阿米娅', '凛御银灰']);
assert.equal(initial.carries.every(item => !item.checked && !item.disabled), true);
assert.equal(initial.minusDisabled, true);
assert.equal(initial.plusDisabled, false);
assert.equal(initial.applyButton, true);
assert.equal(initial.topSingle, true);
assert.match(initial.ballTableRows[0], /^0当前/);
assert.match(initial.ballTableRows[2], /^2推荐/);

// Forcing Amiya must include her in the 7-slot selection.
await click('#manualCarries .planner-carry-toggle[data-carry="阿米娅(医疗)"]');
assert.equal(await evaluate(`document.querySelector('#manualCarries .planner-carry-toggle[data-carry="阿米娅(医疗)"]').getAttribute('aria-checked')`), 'true');
await waitForPlan();
const forcedAmiyaOps = await evaluate(`Array.from(document.querySelectorAll('#manualBody .planner-op .op-wide-name')).map(el => el.textContent)`);
assert.equal(forcedAmiyaOps.length, 7);
assert.equal(forcedAmiyaOps.includes('阿米娅(医疗)'), true);
await click('#manualCarries .planner-carry-toggle[data-carry="阿米娅(医疗)"]');
await waitForPlan();
assert.equal(await evaluate(`document.querySelector('#manualCarries .planner-carry-toggle[data-carry="阿米娅(医疗)"]').getAttribute('aria-checked')`), 'false');

// Ban Amiya by banning Miracle, then lift it again.
await clickChip('minor', '精准');
await clickChip('minor', '奇迹');
await waitForPlan();
const bannedAmiya = await evaluate(`({
  checked: document.querySelector('#manualCarries .planner-carry-toggle[data-carry="阿米娅(医疗)"]').getAttribute('aria-checked'),
  disabled: document.querySelector('#manualCarries .planner-carry-toggle[data-carry="阿米娅(医疗)"]').disabled,
  note: document.querySelector('#manualCarries .planner-carry-toggle[data-carry="阿米娅(医疗)"] .planner-carry-note')?.textContent || '',
})`);
assert.equal(bannedAmiya.checked, 'false');
assert.equal(bannedAmiya.disabled, true);
assert.equal(bannedAmiya.note, '被ban');
await clickChip('minor', '奇迹');
await clickChip('minor', '精准');
await waitForPlan();
assert.equal(await evaluate(`document.querySelector('#manualCarries .planner-carry-toggle[data-carry="阿米娅(医疗)"]').disabled`), false);

// Apply the recommended 2 balls: all gear must be in the backup bar.
await click('#manualBalls [data-ball-apply]');
await waitForBallCount(2);
const n2 = await evaluate(`(() => {
  const backup = Array.from(document.querySelectorAll('#manualBody .backup-item')).map(item => ({
    name: item.querySelector('.gear-copy strong')?.textContent || '',
    text: item.innerText.replace(/\\s+/g, ' '),
    host: (item.querySelector('.gear-copy small')?.innerText || '').match(/给 (.+?)(?: · |$)/)?.[1] || '',
    tier: item.querySelector('.gear-tier')?.textContent || '',
    hasCheck: !!item.querySelector('.gear-check'),
  }));
  return {
    backup,
    ballText: document.getElementById('manualBalls').innerText.replace(/\\s+/g, ' '),
    applyButton: !!document.querySelector('#manualBalls [data-ball-apply]'),
    ops: Array.from(document.querySelectorAll('#manualBody .planner-op .op-wide-name')).map(el => el.textContent),
    hasGearBlock: !!document.querySelector('#manualBody .ironhide-gear-ball'),
  };
})()`);
console.log('manual N=2', n2);
assert.equal(n2.backup.length, 2);
assert.equal(new Set(n2.backup.map(item => item.name)).size, 2);
assert.equal(new Set(n2.backup.map(item => item.host)).size, 2);
assert.equal(n2.backup.some(item => item.host === '暴躁铁皮'), false);
for (const item of n2.backup) {
  assert.ok(item.host === '魔王' || n2.ops.includes(item.host), `unexpected host ${item.host}`);
  assert.ok(item.tier, 'manual backup gear is missing its tier');
  assert.equal(item.hasCheck, true, 'manual backup gear is missing its checkbox');
}
assert.match(n2.ballText, /当前 2 球：七人 24 \+ 球 6 = 30 金/);
assert.equal(n2.applyButton, false);
assert.equal(n2.hasGearBlock, false);

await click('#manualBody .backup-item .gear-check');
await waitFor(`!!document.querySelector('#manualBody .backup-item .gear-check:checked')`);
const manualCheckedGear = await evaluate(`(() => {
  const item = document.querySelector('#manualBody .backup-item');
  return {
    got: !!item?.classList.contains('is-got'),
    checked: !!item?.querySelector('.gear-check')?.checked,
  };
})()`);
assert.deepEqual(manualCheckedGear, { got: true, checked: true });
await click('#manualBody .backup-item .gear-check:checked');
await waitFor(`!document.querySelector('#manualBody .backup-item .gear-check:checked')`);

// Eight balls must occupy 魔王 + the 7 chosen operators exactly once each.
for (let count = 3; count <= 8; count += 1) {
  await click('#manualBalls [data-ball-step="1"]');
  await waitForBallCount(count);
}
const n8 = await evaluate(`(() => {
  const backup = Array.from(document.querySelectorAll('#manualBody .backup-item')).map(item => ({
    name: item.querySelector('.gear-copy strong')?.textContent || '',
    host: (item.querySelector('.gear-copy small')?.innerText || '').match(/给 (.+?)(?: · |$)/)?.[1] || '',
    text: item.innerText.replace(/\\s+/g, ' '),
    tier: item.querySelector('.gear-tier')?.textContent || '',
    hasCheck: !!item.querySelector('.gear-check'),
  }));
  return {
    backup,
    ops: Array.from(document.querySelectorAll('#manualBody .planner-op .op-wide-name')).map(el => el.textContent),
    plusDisabled: document.querySelector('#manualBalls [data-ball-step="1"]')?.disabled,
    ballText: document.getElementById('manualBalls').innerText.replace(/\\s+/g, ' '),
  };
})()`);
console.log('manual N=8 hosts', n8.backup.map(item => item.host));
assert.equal(n8.backup.length, 8);
assert.equal(new Set(n8.backup.map(item => item.name)).size, 8);
assert.equal(new Set(n8.backup.map(item => item.host)).size, 8);
assert.equal(n8.backup.some(item => item.host === '暴躁铁皮'), false);
assert.equal(n8.backup.some(item => item.host === '魔王'), true);
for (const item of n8.backup) {
  assert.ok(item.host === '魔王' || n8.ops.includes(item.host), `unexpected host ${item.host}`);
  assert.ok(item.tier, 'manual N=8 backup gear is missing its tier');
  assert.equal(item.hasCheck, true, 'manual N=8 backup gear is missing its checkbox');
}
assert.equal(n8.plusDisabled, true);
assert.match(n8.ballText, /推荐购买 2 颗/);
assert.match(n8.ballText, /当前 8 球：七人 23 \+ 球 24 = 47 金/);

await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await sleep(300);
const overflow = await evaluate(`({ innerWidth: window.innerWidth, docWidth: document.documentElement.scrollWidth })`);
console.log('manual mobile overflow check', overflow);
assert.ok(overflow.docWidth <= overflow.innerWidth + 1, `manual horizontal overflow: ${JSON.stringify(overflow)}`);
await send('Emulation.clearDeviceMetricsOverride');

console.log('exceptions', exceptions.length, 'console errors', consoleErrors.length);
if (exceptions.length) console.log(JSON.stringify(exceptions.slice(0, 2), null, 2));
if (consoleErrors.length) console.log(JSON.stringify(consoleErrors.slice(0, 4), null, 2));
assert.equal(exceptions.length, 0);
assert.equal(consoleErrors.length, 0);
ws.close();
console.log('manual team test completed');
