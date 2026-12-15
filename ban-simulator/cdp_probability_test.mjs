import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { CDP_PORT, FILE_URL, TEST_OUT_DIR } from './test_config.mjs';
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
  if (message.method === 'Runtime.consoleAPICalled' && (message.params.type === 'error' || message.params.type === 'warning')) {
    consoleErrors.push(message.params.args);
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
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
    userGesture: true,
  });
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
async function waitFor(expression, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(expression)) return true;
    await sleep(100);
  }
  throw new Error(`timed out: ${expression}`);
}
async function waitForImages(selector) {
  await evaluate(`Promise.all(Array.from(document.querySelectorAll(${JSON.stringify(selector)})).map((img) => (
    img.complete ? Promise.resolve() : new Promise((resolve) => {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
    })
  ))).then(() => true)`);
}
async function chartSummary() {
  return evaluate(`(() => {
    const rows = Array.from(document.querySelectorAll('#probabilityView .probability-row'));
    return {
      count: rows.length,
      names: rows.map((row) => row.querySelector('.probability-name')?.textContent || ''),
      values: rows.map((row) => row.querySelector('.probability-value')?.textContent || ''),
      icons: rows.map((row) => row.querySelector('img.probability-icon')?.src || ''),
    };
  })()`);
}

await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: FILE_URL });
await waitFor(`document.readyState === 'complete' && /BAN位模拟器/.test(document.title)`, 20000);
await evaluate('localStorage.clear()');
await send('Page.reload', { ignoreCache: true });
await sleep(1200);
await waitFor(`document.readyState === 'complete' && /BAN位模拟器/.test(document.title)`, 20000);

const defaultView = await evaluate(`({
  views: Array.from(document.querySelectorAll('.results-view-tab')).map((button) => button.dataset.resultView),
  active: document.querySelector('.results-view-tab.is-active')?.dataset.resultView,
  probabilityHidden: document.getElementById('probabilityView').hidden,
})`);
assert.deepEqual(defaultView.views, ['matrix', 'ironhide', 'manual', 'probability']);
assert.equal(defaultView.active, 'matrix');
assert.equal(defaultView.probabilityHidden, true);
console.log('default view', defaultView);

const probabilityData = await evaluate(`JSON.parse(document.getElementById('probability-data').textContent)`);
assert.equal(probabilityData.source.operatorCount, 145);
assert.equal(probabilityData.source.banConfigurations, 116424);
assert.deepEqual(probabilityData.planner.carryNames, ['华法琳', '帕拉斯']);
assert.deepEqual(Object.keys(probabilityData.variants), ['0-0']);
assert.equal(probabilityData.planner.defaultCarryVariant, '0-0');
for (const variant of Object.values(probabilityData.variants)) {
  assert.ok(variant.records.length > 0);
  let previous = Infinity;
  let sum = 0;
  for (const record of variant.records) {
    assert.ok(record.name !== '魔王' && record.name !== '“暴躁铁皮”');
    assert.ok(record.probability > 0);
    assert.ok(record.probability <= previous + 1e-12, `${variant.key} not sorted at ${record.name}`);
    previous = record.probability;
    sum += record.probability;
  }
  assert.ok(Math.abs(sum - 6) < 1e-8, `${variant.key} probability sum ${sum}`);
  console.log(`${variant.key}: ${variant.records.length} operators, ${(sum * 100).toFixed(2)}% total, top ${variant.records[0].name} ${(variant.records[0].probability * 100).toFixed(2)}%`);
}

const manualProbabilityData = await evaluate(`JSON.parse(document.getElementById('manual-probability-data').textContent)`);
assert.equal(manualProbabilityData.team, 'manual');
assert.equal(manualProbabilityData.source.operatorCount, 145);
assert.equal(manualProbabilityData.source.banConfigurations, 116424);
assert.deepEqual(manualProbabilityData.planner.fixedOperators, ['魔王']);
assert.equal(manualProbabilityData.planner.chosenCount, 7);
assert.equal(manualProbabilityData.planner.ballCount, 0);
assert.equal(manualProbabilityData.planner.transferEquipmentCount, 0);
assert.deepEqual(manualProbabilityData.planner.carryNames, ['华法琳', '阿米娅(医疗)', '凛御银灰']);
assert.deepEqual(manualProbabilityData.planner.carrySwitches, [false, false, false]);
assert.equal(manualProbabilityData.operatorCount, manualProbabilityData.records.length);
assert.ok(Math.abs(manualProbabilityData.probabilitySum - 7) < 1e-8);
let previousManual = Infinity;
let manualSum = 0;
for (const record of manualProbabilityData.records) {
  assert.ok(record.name !== '魔王' && record.name !== '“暴躁铁皮”');
  assert.ok(record.probability > 0);
  assert.ok(record.probability <= previousManual + 1e-12, `manual ranking not sorted at ${record.name}`);
  previousManual = record.probability;
  manualSum += record.probability;
}
assert.ok(Math.abs(manualSum - 7) < 1e-8);
console.log('artificial ranking data:', manualProbabilityData.records.length, 'operators, top', manualProbabilityData.records[0].name, (manualProbabilityData.records[0].probability * 100).toFixed(2) + '%');

// Test with a complete ban set where both default carries remain available.
const testBans = {
  core: ['炎', '萨尔贡', '维多利亚', '叙拉古', '莱塔尼亚'],
  minor: ['精准', '灵巧', '远见', '突袭', '不屈'],
};
await click('#clearBtn');
for (const name of testBans.core) await clickChip('core', name);
for (const name of testBans.minor) await clickChip('minor', name);

await click('.results-view-tab[data-result-view="probability"]');
await waitFor(`document.querySelectorAll('#probabilityView .probability-row').length > 0`);
const design = await evaluate(`({
  active: document.querySelector('.results-view-tab.is-active')?.dataset.resultView,
  tabsHidden: document.getElementById('tabsBar').hidden,
  resultsHidden: document.getElementById('resultsBody').hidden,
  plannerHidden: document.getElementById('ironhideView').hidden,
  probabilityHidden: document.getElementById('probabilityView').hidden,
})`);
assert.deepEqual(design, {
  active: 'probability',
  tabsHidden: true,
  resultsHidden: true,
  plannerHidden: true,
  probabilityHidden: false,
});
const defaultVariant = probabilityData.variants['0-0'];
const chartDefault = await chartSummary();
const expectedNames = ['魔王', ...defaultVariant.records.map((record) => record.name)];
assert.equal(chartDefault.count, expectedNames.length);
assert.deepEqual(chartDefault.names, expectedNames);
assert.equal(chartDefault.names[0], '魔王');
assert.equal(chartDefault.values[0], '100.00%');
const displayedValues = chartDefault.values.map((value) => (value === '<0.01%' ? 0.005 : Number(value.replace('%', ''))));
assert.ok(displayedValues.every((value, index) => index === 0 || value <= displayedValues[index - 1] + 0.02));
assert.equal(chartDefault.icons.every((src) => src.startsWith('data:image/webp;base64,')), true);
await waitForImages('#probabilityView img.probability-icon');
const iconStats = await evaluate(`(() => {
  const images = Array.from(document.querySelectorAll('#probabilityView img.probability-icon'));
  return {
    count: images.length,
    loaded: images.filter((img) => img.complete && img.naturalWidth > 0).length,
    broken: images.filter((img) => img.complete && img.naturalWidth === 0).length,
  };
})()`);
console.log('ranking chart:', chartDefault.count, 'ops, top', chartDefault.names[0], chartDefault.values[0], iconStats);
assert.equal(iconStats.count, chartDefault.count);
assert.equal(iconStats.broken, 0);
assert.equal(iconStats.loaded, chartDefault.count);

const fixedMeta = await evaluate(`({
  fixedRows: document.querySelectorAll('.probability-row.is-fixed').length,
  fixedBadges: document.querySelectorAll('.probability-fixed').length,
  text: document.getElementById('probabilityView').innerText,
})`);
assert.equal(fixedMeta.fixedRows, 0);
assert.equal(fixedMeta.fixedBadges, 0);
assert.equal(fixedMeta.text.includes('固定'), false);
console.log('no fixed labels in ranking');

const rankingHeader = await evaluate(`document.querySelector('#probabilityView .probability-head')?.innerText.replace(/\\s+/g, ' ') || ''`);
assert.doesNotMatch(rankingHeader, /魔王/);
assert.match(rankingHeader, /其余六人合计 600%/);
assert.match(rankingHeader, /华法琳 关 \/ 帕拉斯 关/);
assert.match(rankingHeader, /塞雷娅同样不强制/);
assert.match(rankingHeader, new RegExp(`${chartDefault.count} 名干员上榜`));
assert.equal(await evaluate(`document.querySelectorAll('.probability-variant-btn').length`), 0);
assert.equal(await evaluate(`!!document.querySelector('[data-probability-variant]')`), false);
assert.deepEqual(
  await evaluate(`Array.from(document.querySelectorAll('[data-probability-team]')).map((button) => button.dataset.probabilityTeam)`),
  ['ironhide', 'manual'],
);

// Switch to the artificial ranking. Rows are 魔王 + the computed 7-pick records.
await click('[data-probability-team="manual"]');
await waitFor(`document.querySelector('#probabilityView .probability-team-btn[data-probability-team="manual"]')?.classList.contains('is-active')`);
await waitFor(`document.querySelectorAll('#probabilityView .probability-row').length > 0`);
const manualChart = await chartSummary();
const expectedManualNames = ['魔王', ...manualProbabilityData.records.map((record) => record.name)];
assert.equal(manualChart.count, expectedManualNames.length);
assert.deepEqual(manualChart.names, expectedManualNames);
assert.equal(manualChart.names[0], '魔王');
assert.equal(manualChart.values[0], '100.00%');
const manualDisplayedValues = manualChart.values.map((value) => (value === '<0.01%' ? 0.005 : Number(value.replace('%', ''))));
assert.ok(manualDisplayedValues.every((value, index) => index === 0 || value <= manualDisplayedValues[index - 1] + 0.02));
const manualText = await evaluate(`document.getElementById('probabilityView').innerText`);
assert.equal(manualText.includes('固定'), false);
const manualHeader = await evaluate(`document.querySelector('#probabilityView .probability-head')?.innerText.replace(/\\s+/g, ' ') || ''`);
assert.doesNotMatch(manualHeader, /魔王/);
assert.match(manualHeader, /其余七人合计 700%/);
assert.match(manualHeader, /华法琳 关 \/ 阿米娅 关 \/ 凛御银灰 关/);
assert.match(manualHeader, new RegExp(`${manualChart.count} 名干员上榜`));
assert.match(await evaluate(`document.querySelector('#probabilityView .probability-team-note')?.textContent || ''`), /0 球 · 7 人 · 任意盟约占位分摊/);
assert.match(await evaluate(`document.querySelector('#probabilityView .probability-method')?.textContent || ''`), /只补一个盟约的席位，按当前所有可用该盟约干员分摊/);
await waitForImages('#probabilityView img.probability-icon');
console.log('artificial ranking chart:', manualChart.count, 'ops, top', manualChart.names[0], manualChart.values[0]);

// Switch back to the mechanical ranking for the standard screenshot.
await click('[data-probability-team="ironhide"]');
await waitFor(`document.querySelector('#probabilityView .probability-team-btn[data-probability-team="ironhide"]')?.classList.contains('is-active')`);
await waitFor(`document.querySelectorAll('#probabilityView .probability-row').length === ${chartDefault.count}`);
await waitFor(`(() => { const icon = document.querySelector('.results-view-rank-icon'); return Boolean(icon && icon.complete && icon.naturalWidth > 0); })()`);

const rankingTab = await evaluate(`(() => {
  const button = document.querySelector('.results-view-tab[data-result-view="probability"]');
  const icon = button?.querySelector('.results-view-rank-icon');
  return {
    label: button?.getAttribute('aria-label') || '',
    title: button?.getAttribute('title') || '',
    name: button?.querySelector('.results-view-name')?.innerText.trim() || '',
    kicker: button?.querySelector('.results-view-kicker')?.textContent || '',
    iconSrc: icon?.src || '',
    iconLoaded: Boolean(icon && icon.complete && icon.naturalWidth > 0),
  };
})()`);
console.log('ranking tab', rankingTab);
assert.equal(rankingTab.label, '⭐😡指数排行榜');
assert.equal(rankingTab.title, '⭐😡指数排行榜');
assert.equal(rankingTab.name, '指数排行榜');
assert.equal(rankingTab.kicker, 'STAR-ANGRY INDEX');
assert.ok(rankingTab.iconSrc.startsWith('data:image/png;base64,'));
assert.equal(rankingTab.iconLoaded, true);

await send('Emulation.setDeviceMetricsOverride', { width: 1500, height: 1100, deviceScaleFactor: 1, mobile: false });
await sleep(300);
await evaluate('window.scrollTo(0, 0)');
await sleep(150);
const panelRect = await evaluate(`(() => {
  const rect = document.querySelector('.results-panel').getBoundingClientRect();
  return { x: rect.left + window.scrollX, y: rect.top + window.scrollY, width: rect.width, height: rect.height };
})()`);
const panelShot = await send('Page.captureScreenshot', {
  format: 'png',
  fromSurface: true,
  captureBeyondViewport: true,
  clip: {
    x: Math.max(0, panelRect.x - 8),
    y: Math.max(0, panelRect.y - 8),
    width: panelRect.width + 16,
    height: panelRect.height + 16,
    scale: 1,
  },
});
await fs.writeFile(path.join(TEST_OUT_DIR, 'probability-desktop.png'), Buffer.from(panelShot.data, 'base64'));
console.log('probability screenshot', panelRect);

await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await sleep(250);
const overflow = await evaluate(`({
  innerWidth: window.innerWidth,
  docWidth: document.documentElement.scrollWidth,
  bodyWidth: document.body.scrollWidth,
})`);
console.log('probability mobile overflow check', overflow);
assert.ok(overflow.docWidth <= overflow.innerWidth + 1, `horizontal overflow: ${JSON.stringify(overflow)}`);
await send('Emulation.clearDeviceMetricsOverride');

assert.equal(exceptions.length, 0);
assert.equal(consoleErrors.length, 0);
ws.close();
console.log('probability test completed');
