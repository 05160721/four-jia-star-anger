import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { CDP_PORT, DATA_JSON_PATH, FILE_URL, TEST_OUT_DIR } from './test_config.mjs';

const OUT = TEST_OUT_DIR;
const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`)).json();
const page = targets.find((t) => t.type === 'page');
if (!page) throw new Error('Browser page target not found');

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
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') consoleErrors.push(msg.params.args);
});

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
    userGesture: true,
  });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || JSON.stringify(res.exceptionDetails));
  return res.result.value;
}

async function sleep(ms) { await new Promise((r) => setTimeout(r, ms)); }

await send('Runtime.enable');
await send('Page.enable');
await send('Log.enable');

await send('Page.navigate', { url: FILE_URL });
for (let i = 0; i < 200; i += 1) {
  const state = await evaluate(`({ ready: document.readyState, title: document.title })`);
  if (state.ready === 'complete' && /BAN位模拟器/.test(state.title)) break;
  await sleep(100);
}
// Reload with a clean local state to catch any JS exceptions from the complete boot path.
await evaluate('localStorage.clear()');
await send('Page.reload', { ignoreCache: true });
for (let i = 0; i < 200; i += 1) {
  const state = await evaluate(`({ ready: document.readyState, title: document.title })`);
  if (state.ready === 'complete' && /BAN位模拟器/.test(state.title)) break;
  await sleep(100);
}

const title = await evaluate('document.title');
assert.match(title, /BAN位模拟器/);
console.log('title ok:', title);

const viewMeta = await evaluate(`({
  tabs: Array.from(document.querySelectorAll('.results-view-tab')).map(b => b.dataset.resultView),
  active: document.querySelector('.results-view-tab.is-active')?.dataset.resultView,
  tabsHidden: document.getElementById('tabsBar').hidden,
  resultsHidden: document.getElementById('resultsBody').hidden,
  plannerHidden: document.getElementById('ironhideView').hidden,
  manualHidden: document.getElementById('manualView').hidden,
  probabilityHidden: document.getElementById('probabilityView').hidden,
})`);
assert.deepEqual(viewMeta, { tabs: ['matrix', 'ironhide', 'manual', 'probability'], active: 'matrix', tabsHidden: false, resultsHidden: false, plannerHidden: true, manualHidden: true, probabilityHidden: true });
console.log('result view switch default ok');

const avatarMeta = await evaluate(`(() => {
  const d = JSON.parse(document.getElementById('avatar-data').textContent);
  return { count: Object.keys(d.data).length, size: d.size };
})()`);
assert.equal(avatarMeta.count, 145);
console.log('avatar meta:', avatarMeta);

const carriedMeta = await evaluate(`(() => {
  const data = JSON.parse(document.getElementById('app-data').textContent);
  const avatars = JSON.parse(document.getElementById('avatar-data').textContent);
  const op = data.operators.find((item) => item.name === '弑君者');
  return { op, hasAvatar: Boolean(avatars.data['弑君者']), count: data.operators.length };
})()`);
assert.equal(carriedMeta.count, 145);
assert.equal(carriedMeta.op.tier, 6);
assert.deepEqual(carriedMeta.op.major, ['叙拉古', '乌萨斯']);
assert.deepEqual(carriedMeta.op.minor, []);
assert.equal(carriedMeta.op.note, '可自带干员');
assert.equal(carriedMeta.hasAvatar, true);
console.log('carried operator record:', carriedMeta.op);

async function avatarStats() {
  return evaluate(`(() => {
    const imgs = Array.from(document.querySelectorAll('#resultsBody .op-avatar'));
    return {
      count: imgs.length,
      loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length,
      broken: imgs.filter((i) => i.complete && i.naturalWidth === 0).length,
      visibleInitials: document.querySelectorAll('#resultsBody .op-initial:not([hidden])').length,
      dataImages: imgs.filter((i) => i.src.startsWith('data:image/webp;base64,')).length,
    };
  })()`);
}

async function waitForImages() {
  await sleep(200);
  await evaluate(`Promise.all(Array.from(document.querySelectorAll('img.op-avatar')).map((img) => (
    img.complete ? Promise.resolve() : new Promise((resolve) => {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
    })
  ))).then(() => true)`);
}

const testBans = {
  core: ['炎', '萨尔贡', '维多利亚', '叙拉古', '莱塔尼亚'],
  minor: ['精准', '灵巧', '远见', '突袭', '不屈'],
};

async function click(selector) {
  const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  assert.equal(ok, true, `selector not found: ${selector}`);
  await sleep(20);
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
  await sleep(20);
}

const summary = async () => evaluate(`({
  core: Number(document.getElementById('coreCount').textContent),
  minor: Number(document.getElementById('minorCount').textContent),
  statCore: Number(document.getElementById('statCore').textContent),
  statMinor: Number(document.getElementById('statMinor').textContent),
  available: Number(document.getElementById('statAvailable').textContent),
  banned: Number(document.getElementById('statBanned').textContent),
  status: document.getElementById('selectionStatus').textContent.trim(),
  selectedChips: Array.from(document.querySelectorAll('.covenant-chip.is-selected')).map(b => b.dataset.name),
  fixedChips: Array.from(document.querySelectorAll('.covenant-chip.is-fixed')).map(b => b.dataset.name),
  activeTab: document.querySelector('.tab.is-active')?.dataset.tab,
  cardCount: document.querySelectorAll('.covenant-card').length,
  bannedCards: document.querySelectorAll('.covenant-card.is-banned').length,
  tabs: Object.fromEntries(Array.from(document.querySelectorAll('.tab')).map(b => [b.dataset.tab, b.textContent.replace(/\\s+/g,' ').trim()])),
})`);

console.log('initial:', await summary());

// Clear everything.
await click('#clearBtn');
let s = await summary();
assert.deepEqual([s.core, s.minor], [0, 0]);
assert.equal(s.available, 145);
assert.equal(s.banned, 0);
assert.equal(s.statCore, 10);
assert.equal(s.statMinor, 16);
console.log('clear ok:', s.available, s.banned, s.status);

// Fixed minors must be disabled and not selected.
const fixedDisabled = await evaluate(`Array.from(document.querySelectorAll('.covenant-chip.is-fixed')).every(b => b.disabled)`);
assert.equal(fixedDisabled, true);

// Select a deliberate 5+5 set via real click events.
for (const name of testBans.core) await clickChip('core', name);
for (const name of testBans.minor) await clickChip('minor', name);
s = await summary();
console.log('after selecting test bans:', s);
assert.deepEqual(s.selectedChips.sort(), [...testBans.core, ...testBans.minor].sort());
assert.equal(s.core, 5);
assert.equal(s.minor, 5);
assert.equal(s.status, '5+5 已就绪');

// Expected values computed independently from the source JSON.
const data = JSON.parse(await fs.readFile(DATA_JSON_PATH, 'utf8'));
const bannedCore = new Set(testBans.core);
const bannedMinor = new Set(testBans.minor);
const expectedBanned = data.operators.filter((op) => (
  op.major.length
    ? op.major.every((c) => bannedCore.has(c))
    : op.minor.every((c) => bannedMinor.has(c))
));
const expectedAvailable = data.operators.length - expectedBanned.length;
assert.equal(s.available, expectedAvailable, `${s.available} != ${expectedAvailable}`);
assert.equal(s.banned, expectedBanned.length);
assert.equal(s.statCore, 5);
assert.equal(s.statMinor, 11);
assert.equal(s.cardCount, 16);
assert.equal(s.bannedCards, 0);
console.log('counts match independent calculation:', s.available, s.banned);

// The corrected ban semantics: banishment limits the pool, not activation.
const semantics = await evaluate(`({
  tab: document.querySelector('.tab.is-active')?.textContent.trim() || '',
  strip: document.querySelector('.rule-strip p')?.textContent.trim() || '',
  bodyHasOldPhrase: document.body.innerText.includes('不可激活'),
})`);
assert.match(semantics.tab, /未ban盟约/);
assert.match(semantics.strip, /被ban只限制入池/);
assert.match(semantics.strip, /仍可点亮/);
assert.equal(semantics.bodyHasOldPhrase, false);
console.log('ban semantics copy ok:', semantics.strip);

// Check the active covenant list: 5 core + 11 add-on cards, no banned cards.
assert.equal(s.activeTab, 'active');

// Try adding a sixth core: should be rejected and leave counts unchanged.
const beforeBlocked = s.core;
await clickChip('core', '阿戈尔');
s = await summary();
assert.equal(s.core, beforeBlocked);
const toastText = await evaluate(`document.getElementById('toast').textContent`);
assert.match(toastText, /核心盟约最多只能禁用 5 个/);
console.log('ban limit toast ok:', toastText);

// Check locked minor stays unselected (button is disabled).
await clickChip('minor', '投资人');
s = await summary();
assert.equal(s.minor, 5);
assert.equal(s.selectedChips.includes('投资人'), false);

// Edge-case operators in the active tab must be present/absent correctly.
const activeNames = await evaluate(`Array.from(document.querySelectorAll('.covenant-card .op-card')).map(el => el.getAttribute('aria-label'))`);
const present = (name) => activeNames.some((label) => label.includes(name));
assert.equal(present('灰喉'), false, '灰喉 (精准) should be banned');
assert.equal(present('霍尔海雅'), true, '霍尔海雅 (精准+奥术) should remain');
assert.equal(present('烛煌'), false, '烛煌 (炎+维多利亚) should be banned');
assert.equal(present('锏'), true, '锏 (only 莱塔尼亚 banned) should remain');
assert.equal(present('冻河'), true, '冻河 (乌萨斯/迅捷) should remain');
assert.equal(present('魔王'), true, '魔王 (调和) should remain');
assert.equal(present('山'), true, '山 (投资人) should remain');
console.log('operator edge cases ok');

await waitForImages();
const activeAvatars = await avatarStats();
console.log('active tab avatars:', activeAvatars);
assert.ok(activeAvatars.count > 0);
assert.equal(activeAvatars.broken, 0);
assert.equal(activeAvatars.count, activeAvatars.loaded);
assert.equal(activeAvatars.count, activeAvatars.dataImages);
assert.equal(activeAvatars.visibleInitials, 0);

// All-covenants tab.
await click('.tab[data-tab="all"]');
s = await summary();
assert.equal(s.activeTab, 'all');
assert.equal(s.cardCount, 26);
assert.equal(s.bannedCards, 10);
const allGroups = await evaluate(`Array.from(document.querySelectorAll('#resultsBody .result-section')).map((section) => ({
  title: section.querySelector('.section-title')?.textContent.trim() || '',
  count: section.querySelectorAll('.covenant-card').length,
  allBanned: Array.from(section.querySelectorAll('.covenant-card')).every((card) => card.classList.contains('is-banned')),
  kinds: Array.from(new Set(Array.from(section.querySelectorAll('.covenant-card')).map((card) => card.dataset.kind))),
}))`);
assert.deepEqual(allGroups.map((group) => group.title), [
  '被ban的附加盟约',
  '被ban的核心盟约',
  '未被ban的核心盟约',
  '未被ban的附加盟约',
]);
assert.deepEqual(allGroups.map((group) => group.count), [5, 5, 5, 11]);
assert.deepEqual(allGroups.map((group) => group.allBanned), [true, true, false, false]);
assert.deepEqual(allGroups.map((group) => group.kinds), [['minor'], ['core'], ['core'], ['minor']]);
console.log('all tab group order ok:', allGroups);
console.log('all tab cards:', s.cardCount, 'banned:', s.bannedCards);

// Available tab.
await click('.tab[data-tab="available"]');
s = await summary();
assert.equal(s.activeTab, 'available');
const availableNames = await evaluate(`Array.from(document.querySelectorAll('#resultsBody .op-wide-name')).map(el => el.textContent)`);
assert.equal(availableNames.length, expectedAvailable);
assert.equal(availableNames.includes('灰喉'), false);
assert.equal(availableNames.includes('霍尔海雅'), true);
assert.equal(availableNames.includes('弑君者'), true);
const carriedCard = await evaluate(`(() => {
  const card = Array.from(document.querySelectorAll('#resultsBody .op-wide')).find((el) => el.querySelector('.op-wide-name')?.textContent === '弑君者');
  return {
    badge: card?.querySelector('.op-badge.carried')?.textContent || '',
    sub: card?.querySelector('.op-wide-sub')?.textContent || '',
    hasImage: Boolean(card?.querySelector('img.op-avatar')?.src.startsWith('data:image/webp;base64,')),
  };
})()`);
assert.equal(carriedCard.badge, '带');
assert.match(carriedCard.sub, /可自带干员/);
assert.equal(carriedCard.hasImage, true);
console.log('carried operator card:', carriedCard);
await waitForImages();
const availableAvatars = await avatarStats();
console.log('available tab avatars:', availableAvatars);
assert.equal(availableAvatars.count, expectedAvailable);
assert.equal(availableAvatars.broken, 0);
assert.equal(availableAvatars.loaded, expectedAvailable);
assert.equal(availableAvatars.visibleInitials, 0);
console.log('available tab ok, operators:', availableNames.length);

// Disabled tab.
await click('.tab[data-tab="disabled"]');
s = await summary();
assert.equal(s.activeTab, 'disabled');
const disabledNames = await evaluate(`Array.from(document.querySelectorAll('#resultsBody .op-wide.is-out .op-wide-name')).map(el => el.textContent)`);
assert.equal(disabledNames.length, expectedBanned.length);
assert.equal(new Set(disabledNames).size, expectedBanned.length);
assert.equal(disabledNames.includes('灰喉'), true);
await waitForImages();
const disabledAvatars = await avatarStats();
console.log('disabled tab avatars:', disabledAvatars);
assert.equal(disabledAvatars.count, expectedBanned.length);
assert.equal(disabledAvatars.broken, 0);
assert.equal(disabledAvatars.loaded, expectedBanned.length);
assert.equal(disabledAvatars.visibleInitials, 0);
console.log('disabled tab ok, operators:', disabledNames.length);

// Rules dialog opens and closes.
await click('#rulesOpenBtn');
const dialogOpen = await evaluate(`document.getElementById('rulesDialog').open`);
assert.equal(dialogOpen, true);
const dialogText = await evaluate(`document.getElementById('rulesDialog').innerText`);
assert.ok(dialogText.includes('仍可能点亮'));
assert.equal(dialogText.includes('不可激活'), false);
await click('#rulesCloseBtn');
const dialogClosed = await evaluate(`document.getElementById('rulesDialog').open`);
assert.equal(dialogClosed, false);
console.log('dialog ok');

// Random all / clear / partial fill.
await click('.tab[data-tab="active"]');
await click('#randomAllBtn');
s = await summary();
assert.equal(s.core, 5);
assert.equal(s.minor, 5);
await click('#clearBtn');
await clickChip('core', '炎');
await clickChip('core', '乌萨斯');
await clickChip('minor', '精准');
await click('#randomFillBtn');
s = await summary();
assert.equal(s.core, 5);
assert.equal(s.minor, 5);
console.log('random and fill ok:', s.selectedChips);

// 弑君者 is a dual-core operator: one banned core leaves her available, both remove her.
await click('#clearBtn');
await click('.tab[data-tab="available"]');
await clickChip('core', '叙拉古');
let carriedVisible = await evaluate(`Array.from(document.querySelectorAll('#resultsBody .op-wide-name')).some((el) => el.textContent === '弑君者')`);
assert.equal(carriedVisible, true);
await clickChip('core', '乌萨斯');
carriedVisible = await evaluate(`Array.from(document.querySelectorAll('#resultsBody .op-wide-name')).some((el) => el.textContent === '弑君者')`);
assert.equal(carriedVisible, false);
console.log('carried operator ban rule ok');

// Reset to test selection for screenshots and verify persistence.
await click('#clearBtn');
for (const name of testBans.core) await clickChip('core', name);
for (const name of testBans.minor) await clickChip('minor', name);
await click('.tab[data-tab="active"]');
await evaluate('window.scrollTo(0, 0)');
// Let the transient toast disappear before the clean preview shots.
await sleep(2200);

async function screenshot(file, width, height, mobile = false) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
  await sleep(150);
  const res = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  await fs.writeFile(path.join(OUT, file), Buffer.from(res.data, 'base64'));
  console.log('screenshot:', file);
}

await screenshot('shot-active-desktop.png', 1500, 1100);

await click('.tab[data-tab="available"]');
await screenshot('shot-available-desktop.png', 1500, 1100);

await click('.tab[data-tab="all"]');
await screenshot('shot-all-desktop.png', 1500, 1100);

await click('.tab[data-tab="active"]');
await screenshot('shot-mobile.png', 390, 844, true);

await evaluate(`document.querySelector('.results-panel').scrollIntoView({ block: 'start' })`);
await sleep(100);
await screenshot('shot-mobile-results.png', 390, 844, true);

// Reset emulation and confirm no runtime exceptions were recorded.
await send('Emulation.clearDeviceMetricsOverride');
console.log('exceptions:', exceptions.length);
if (exceptions.length) console.log(JSON.stringify(exceptions, null, 2).slice(0, 4000));
assert.equal(exceptions.length, 0);
assert.equal(consoleErrors.length, 0);

ws.close();
console.log('ALL TESTS PASSED');
