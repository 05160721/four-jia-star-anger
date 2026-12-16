(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // Data
  // ---------------------------------------------------------------------------
  const DATA = JSON.parse(document.getElementById('app-data').textContent);
  const AVATAR_DATA = JSON.parse(document.getElementById('avatar-data').textContent);
  const AVATARS = AVATAR_DATA.data || {};
  const PROBABILITY_DATA = JSON.parse(document.getElementById('probability-data')?.textContent || 'null');
  const MANUAL_PROBABILITY_DATA = JSON.parse(document.getElementById('manual-probability-data')?.textContent || 'null');
  const MAJOR = DATA.categories.major;
  const MINOR = DATA.categories.minor;
  const ACTIVATION = DATA.activation;
  const ALL_COVENANTS = [...MAJOR, ...MINOR];
  const ROMAN = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ'];
  const CORE_LIMIT = 5;
  const MINOR_LIMIT = 5;
  const STORAGE_KEY = 'sp_regulation_ban_simulator_v1';
  const TABS = ['active', 'all', 'available', 'disabled'];
  const RESULT_VIEWS = ['matrix', 'ironhide', 'manual', 'probability'];
  const RANKING_TEAMS = ['ironhide', 'manual'];

  // These add-ons have weight 0 in the Regulation bond table and never enter
  // the per-match ban pool.
  const FIXED_MINORS = new Set(['投资人', '调和', '协防干员', '独行', '绝技']);
  const BANNABLE_MINORS = MINOR.filter((name) => !FIXED_MINORS.has(name));

  const COLORS = {
    '炎': '#ff9a53',
    '萨尔贡': '#e8c468',
    '维多利亚': '#e2738e',
    '谢拉格': '#8addeb',
    '阿戈尔': '#59abff',
    '叙拉古': '#ca85ff',
    '卡西米尔': '#d7c49e',
    '乌萨斯': '#ff705c',
    '伊比利亚': '#52e2c9',
    '莱塔尼亚': '#b69cff',

    '精准': '#ff8878',
    '迅捷': '#ffd166',
    '灵巧': '#7ce6b4',
    '坚守': '#8dbbff',
    '助力': '#b8df78',
    '远见': '#69dbf2',
    '奇迹': '#d6a2ff',
    '投资人': '#ffc76d',
    '突袭': '#ff8295',
    '不屈': '#ff9b6b',
    '调和': '#f2e5a4',
    '协防干员': '#83cbcf',
    '独行': '#d7dcdb',
    '绝技': '#ff7878',
    '聚合': '#60e3ad',
    '奥术': '#c4a6ff',
  };

  const INITIAL_OVERRIDES = {
    'Miss.Christine': 'MC',
    'Mon3tr': 'M3',
    'W': 'W',
  };

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[char]));
  }

  function initialOf(name) {
    if (INITIAL_OVERRIDES[name]) return INITIAL_OVERRIDES[name];
    const clean = name
      .replace(/^[“”"'‘’]/, '')
      .replace(/[（(].*$/, '');
    if (/^[A-Za-z]/.test(clean)) {
      const parts = clean.split(/[.\s_]+/).filter(Boolean);
      if (parts.length > 1) return (parts[0][0] + parts[1][0]).toUpperCase();
      return clean.slice(0, 2).toUpperCase();
    }
    return Array.from(clean)[0] || '?';
  }

  function sigilOf(name) {
    return Array.from(name)[0] || '?';
  }

  function activationText(name) {
    if (name === '绝技') return '精锐激活';
    return `${ACTIVATION[name] || 1}人激活`;
  }

  function kindLabel(kind) {
    return kind === 'core' ? '核心盟约' : '附加盟约';
  }

  const OPERATORS = DATA.operators.map((raw, index) => {
    const op = { ...raw };
    op.id = index;
    op.major = Array.isArray(op.major) ? op.major : [];
    op.minor = Array.isArray(op.minor) ? op.minor : [];
    op.all = [...op.major, ...op.minor];
    op.initial = initialOf(op.name);
    op.isLatinInitial = /^[A-Z0-9]/.test(op.initial);
    op.avatar = AVATARS[op.name] || '';
    op.tierRoman = ROMAN[op.tier] || '?';
    return op;
  });

  const MEMBERS = new Map(
    ALL_COVENANTS.map((name) => [
      name,
      OPERATORS.filter((op) => op.all.includes(name)),
    ])
  );

  // ---------------------------------------------------------------------------
  // Ironhide planner constants
  // ---------------------------------------------------------------------------
  const IRONHIDE_NAME = '“暴躁铁皮”';
  const IRONHIDE_KING_NAME = '魔王';
  const IRONHIDE_EXCLUDED_MINORS = new Set(['奇迹', '远见', '投资人', '独行', '绝技']);
  const IRONHIDE_COUNTED_MINORS = MINOR.filter((name) => !IRONHIDE_EXCLUDED_MINORS.has(name));
  const IRONHIDE_DYNAMIC_MINORS = IRONHIDE_COUNTED_MINORS.filter((name) => name !== '调和');
  const IRONHIDE_TARGETS = [...MAJOR, ...IRONHIDE_DYNAMIC_MINORS];
  const IRONHIDE_TARGET_SET = new Set(IRONHIDE_TARGETS);
  const IRONHIDE_BACKUP_MINORS = ['精准', '迅捷', '灵巧', '坚守', '突袭', '不屈', '聚合', '奥术'];
  const IRONHIDE_WEAK_COVENANTS = new Set(['迅捷', '灵巧', '聚合']);
  const IRONHIDE_IRON_ONLY_EXCLUDED = new Set(['突袭', '不屈', '坚守']);
  const IRONHIDE_TRANSFER_MINORS = IRONHIDE_BACKUP_MINORS.filter((name) => !IRONHIDE_IRON_ONLY_EXCLUDED.has(name));
  const IRONHIDE_TRANSFERS = [...MAJOR, ...IRONHIDE_TRANSFER_MINORS];
  const IRONHIDE_BACKUP_TRANSFERS = [...MAJOR, ...IRONHIDE_BACKUP_MINORS];
  const IRONHIDE_TARGET_TOTAL = MAJOR.length + IRONHIDE_COUNTED_MINORS.length;
  const IRONHIDE_MAX_BALLS = 8;
  const IRONHIDE_BALL_PRICE = 3;
  const IRONHIDE_BUDGET = 30;
  const IRONHIDE_DISPLAY_ORDER = [
    '灵巧',
    ...MAJOR,
    ...IRONHIDE_COUNTED_MINORS.filter((name) => name !== '灵巧'),
  ];
  const IRONHIDE_ITEM_BY_COVENANT = {
    '炎': '炎国短刀',
    '萨尔贡': '萨尔贡浓茶',
    '维多利亚': '维式重锤（任一）',
    '谢拉格': '谢拉格不融冰',
    '阿戈尔': '阿戈尔重刃',
    '叙拉古': '叙拉古正装',
    '卡西米尔': '卡西米尔竞技旗',
    '乌萨斯': '乌萨斯呼吸器',
    '伊比利亚': '伊比利亚骨刺刀',
    '莱塔尼亚': '莱塔尼亚小鼓',
    '精准': '精准狙击镜',
    '迅捷': '迅捷作战粮',
    '灵巧': '灵巧涡轮手套',
    '坚守': '坚守盾牌',
    '突袭': '突袭手雷',
    '不屈': '不屈弹射器',
    '聚合': '聚合急救箱',
    '奥术': '奥术法阵',
  };
  // In-game equipment tiers (1-6), checked against the Regulation
  // equipment table in StrongholdAssistant (see THIRD_PARTY_NOTICES.md).
  // “维式重锤（任一）” means any hammer variant, whose tiers span 1-6.
  const IRONHIDE_ITEM_TIERS = {
    '炎国短刀': [3],
    '萨尔贡浓茶': [2],
    '维式重锤（任一）': [1, 2, 3, 4, 5, 6],
    '谢拉格不融冰': [4],
    '阿戈尔重刃': [3],
    '叙拉古正装': [3],
    '卡西米尔竞技旗': [4],
    '乌萨斯呼吸器': [3],
    '伊比利亚骨刺刀': [3],
    '莱塔尼亚小鼓': [4],
    '精准狙击镜': [3],
    '迅捷作战粮': [3],
    '灵巧涡轮手套': [2],
    '坚守盾牌': [1],
    '突袭手雷': [3],
    '不屈弹射器': [2],
    '聚合急救箱': [2],
    '奥术法阵': [3],
    '变形同构体': [6],
  };
  const IRONHIDE_ITEM_TIER_NOTES = {
    '维式重锤（任一）': '维式重锤系列：Ⅰ阶 维式重锤 / Ⅱ阶 战栗维式重锤 / Ⅲ阶 坚固维式重锤 / 加速维式重锤 / Ⅳ阶 灼燃维式重锤 / Ⅴ阶 电流维式重锤 / Ⅵ阶 终极维式重锤',
  };
  const IRONHIDE_MORPH_ITEM = '变形同构体';
  const IRONHIDE_OP = OPERATORS.find((op) => op.name === IRONHIDE_NAME);
  const IRONHIDE_KING = OPERATORS.find((op) => op.name === IRONHIDE_KING_NAME);
  const IRONHIDE_CARRY_NAMES = ['华法琳', '帕拉斯', '塞雷娅'];
  const CARRY_DEFAULTS_VERSION = 2;
  const IRONHIDE_CARRY_OPS = IRONHIDE_CARRY_NAMES
    .map((name) => OPERATORS.find((op) => op.name === name))
    .filter(Boolean);
  const MANUAL_CARRY_NAMES = ['华法琳', '阿米娅(医疗)', '凛御银灰'];
  const MANUAL_CARRY_LABELS = { '阿米娅(医疗)': '阿米娅' };
  const MANUAL_CARRY_OPS = MANUAL_CARRY_NAMES
    .map((name) => OPERATORS.find((op) => op.name === name))
    .filter(Boolean);
  const PLANNER_MODES = {
    ironhide: {
      key: 'ironhide',
      view: 'ironhide',
      selectCount: 6,
      hasStrategy: true,
      baseAssist: 1,
      carryNames: IRONHIDE_CARRY_NAMES,
      carryOps: IRONHIDE_CARRY_OPS,
      carryDisplayName: (name) => name,
      candidateExtras: [],
      mainTransferPool: IRONHIDE_TRANSFERS,
      backupTransferPool: IRONHIDE_BACKUP_TRANSFERS,
      minBalls: 1,
      maxBalls: IRONHIDE_MAX_BALLS,
      defaultBalls: 1,
      budget: IRONHIDE_BUDGET,
      costLabel: '六人',
    },
    manual: {
      key: 'manual',
      view: 'manual',
      selectCount: 7,
      hasStrategy: false,
      baseAssist: 0,
      carryNames: MANUAL_CARRY_NAMES,
      carryOps: MANUAL_CARRY_OPS,
      carryDisplayName: (name) => MANUAL_CARRY_LABELS[name] || name,
      candidateExtras: MANUAL_CARRY_NAMES,
      mainTransferPool: [],
      backupTransferPool: IRONHIDE_BACKUP_TRANSFERS,
      minBalls: 0,
      maxBalls: IRONHIDE_MAX_BALLS,
      defaultBalls: 0,
      budget: IRONHIDE_BUDGET,
      costLabel: '七人',
    },
  };
  const PLANNER_MODE_LIST = [PLANNER_MODES.ironhide, PLANNER_MODES.manual];

  // ---------------------------------------------------------------------------
  // State & helpers
  // ---------------------------------------------------------------------------
  const state = {
    core: new Set(),
    minor: new Set(),
    tab: 'active',
    view: 'matrix',
    rankingTeam: 'ironhide',
    carry: {
      '华法琳': false,
      '帕拉斯': false,
      '塞雷娅': false,
    },
    ballCount: 1,
    manualCarry: Object.fromEntries(MANUAL_CARRY_NAMES.map((name) => [name, false])),
    manualBallCount: 0,
    gearChecklist: {},
  };

  const els = {
    coreChips: document.getElementById('coreChips'),
    minorChips: document.getElementById('minorChips'),
    coreCount: document.getElementById('coreCount'),
    minorCount: document.getElementById('minorCount'),
    coreMeter: document.getElementById('coreMeter'),
    minorMeter: document.getElementById('minorMeter'),
    selectionStatus: document.getElementById('selectionStatus'),
    randomAllBtn: document.getElementById('randomAllBtn'),
    randomFillBtn: document.getElementById('randomFillBtn'),
    clearBtn: document.getElementById('clearBtn'),
    statCore: document.getElementById('statCore'),
    statMinor: document.getElementById('statMinor'),
    statAvailable: document.getElementById('statAvailable'),
    statBanned: document.getElementById('statBanned'),
    statAvailableDenom: document.getElementById('statAvailableDenom'),
    tabCountActive: document.getElementById('tabCountActive'),
    tabCountAll: document.getElementById('tabCountAll'),
    tabCountAvailable: document.getElementById('tabCountAvailable'),
    tabCountDisabled: document.getElementById('tabCountDisabled'),
    tabsBar: document.getElementById('tabsBar'),
    resultsBody: document.getElementById('resultsBody'),
    ironhideView: document.getElementById('ironhideView'),
    toast: document.getElementById('toast'),
    rulesOpenBtn: document.getElementById('rulesOpenBtn'),
    rulesDialog: document.getElementById('rulesDialog'),
    rulesCloseBtn: document.getElementById('rulesCloseBtn'),
    ironhideFixed: document.getElementById('ironhideFixed'),
    ironhideCarries: document.getElementById('ironhideCarries'),
    ironhideBody: document.getElementById('ironhideBody'),
    ironhideRefreshBtn: document.getElementById('ironhideRefreshBtn'),
    probabilityView: document.getElementById('probabilityView'),
    probabilityContent: document.getElementById('probabilityContent'),
    ironhideBalls: document.getElementById('ironhideBalls'),
    manualView: document.getElementById('manualView'),
    manualFixed: document.getElementById('manualFixed'),
    manualCarries: document.getElementById('manualCarries'),
    manualBalls: document.getElementById('manualBalls'),
    manualBody: document.getElementById('manualBody'),
    manualRefreshBtn: document.getElementById('manualRefreshBtn'),
  };

  const tabButtons = Array.from(document.querySelectorAll('.tab'));
  const viewButtons = Array.from(document.querySelectorAll('.results-view-tab'));
  els.statAvailableDenom.textContent = `/ ${OPERATORS.length}`;

  let analysis = { available: [], banned: [], bannedSet: new Set() };
  let toastTimer = null;

  function isOperatorBanned(op) {
    if (op.major.length) {
      return op.major.every((name) => state.core.has(name));
    }
    return op.minor.length > 0 && op.minor.every((name) => state.minor.has(name));
  }

  function computeAnalysis() {
    const available = [];
    const banned = [];
    for (const op of OPERATORS) {
      if (isOperatorBanned(op)) banned.push(op);
      else available.push(op);
    }
    analysis = {
      available,
      banned,
      bannedSet: new Set(banned.map((op) => op.id)),
    };
    return analysis;
  }

  function isFullSelection() {
    return state.core.size === CORE_LIMIT && state.minor.size === MINOR_LIMIT;
  }

  function sanitizeGearChecklist(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const normalized = {};
    for (const [key, value] of Object.entries(raw)) {
      if (typeof key !== 'string' || !value || typeof value !== 'object' || Array.isArray(value)) continue;
      const checkedCopies = {};
      for (const [itemName, copies] of Object.entries(value)) {
        if (typeof itemName !== 'string' || !Array.isArray(copies)) continue;
        const checked = [...new Set(copies
          .map((copy) => Number(copy))
          .filter((copy) => Number.isInteger(copy) && copy >= 1 && copy <= 2))]
          .sort((a, b) => a - b);
        // Backup equipment is unique per plan now; normalize any old v1.2.x
        // second-copy tick to the item's single checkbox.
        if (checked.length) checkedCopies[itemName] = [1];
      }
      if (Object.keys(checkedCopies).length) normalized[key] = checkedCopies;
    }
    return normalized;
  }

  function gearChecklistKey(mode) {
    return [
      mode.key,
      [...state.core].sort().join('|'),
      [...state.minor].sort().join('|'),
    ].join('::');
  }

  function gearChecklistForMode(mode) {
    const checklist = state.gearChecklist[gearChecklistKey(mode)];
    return checklist && typeof checklist === 'object' && !Array.isArray(checklist) ? checklist : {};
  }

  function gearObtainedCopies(mode, itemName) {
    const copies = gearChecklistForMode(mode)[itemName];
    return Array.isArray(copies) ? copies : [];
  }

  function isGearObtained(mode, itemName, copyIndex) {
    return gearObtainedCopies(mode, itemName).includes(copyIndex);
  }

  function setGearObtained(mode, itemName, copyIndex, obtained) {
    const key = gearChecklistKey(mode);
    const previous = state.gearChecklist[key] && typeof state.gearChecklist[key] === 'object'
      ? state.gearChecklist[key]
      : {};
    const next = { ...previous };
    const current = Array.isArray(next[itemName]) ? next[itemName] : [];
    const copies = new Set(current);
    if (obtained) copies.add(copyIndex);
    else copies.delete(copyIndex);
    const normalized = [...copies]
      .filter((copy) => Number.isInteger(copy) && copy >= 1 && copy <= 2)
      .sort((a, b) => a - b);
    if (normalized.length) next[itemName] = normalized;
    else delete next[itemName];
    if (Object.keys(next).length) state.gearChecklist[key] = next;
    else delete state.gearChecklist[key];
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        core: [...state.core],
        minor: [...state.minor],
        tab: state.tab,
        view: state.view,
        rankingTeam: state.rankingTeam,
        carry: state.carry,
        carryDefaultsVersion: CARRY_DEFAULTS_VERSION,
        ballCount: state.ballCount,
        manualCarry: state.manualCarry,
        manualBallCount: state.manualBallCount,
        gearChecklist: state.gearChecklist,
      }));
    } catch (_) {
      // localStorage may be unavailable for some file:// setups.
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      const core = Array.isArray(saved.core)
        ? saved.core.filter((name) => MAJOR.includes(name)).slice(0, CORE_LIMIT)
        : [];
      const minor = Array.isArray(saved.minor)
        ? saved.minor.filter((name) => BANNABLE_MINORS.includes(name)).slice(0, MINOR_LIMIT)
        : [];
      state.core = new Set(core);
      state.minor = new Set(minor);
      state.tab = TABS.includes(saved.tab) ? saved.tab : 'active';
      state.view = RESULT_VIEWS.includes(saved.view) ? saved.view : 'matrix';
      state.rankingTeam = RANKING_TEAMS.includes(saved.rankingTeam) ? saved.rankingTeam : 'ironhide';
      const savedCarry = saved.carry && typeof saved.carry === 'object' ? saved.carry : {};
      const carryDefaultsCurrent = Number(saved.carryDefaultsVersion) >= CARRY_DEFAULTS_VERSION;
      state.carry = Object.fromEntries(IRONHIDE_CARRY_NAMES.map((name) => [
        name,
        carryDefaultsCurrent && typeof savedCarry[name] === 'boolean' ? savedCarry[name] : false,
      ]));
      state.ballCount = Number.isInteger(saved.ballCount)
        ? Math.min(IRONHIDE_MAX_BALLS, Math.max(1, saved.ballCount))
        : 1;
      const savedManualCarry = saved.manualCarry && typeof saved.manualCarry === 'object' ? saved.manualCarry : {};
      state.manualCarry = Object.fromEntries(MANUAL_CARRY_NAMES.map((name) => [
        name,
        typeof savedManualCarry[name] === 'boolean' ? savedManualCarry[name] : false,
      ]));
      state.manualBallCount = Number.isInteger(saved.manualBallCount)
        ? Math.min(PLANNER_MODES.manual.maxBalls, Math.max(PLANNER_MODES.manual.minBalls, saved.manualBallCount))
        : PLANNER_MODES.manual.defaultBalls;
      state.gearChecklist = sanitizeGearChecklist(saved.gearChecklist);
      return true;
    } catch (_) {
      return false;
    }
  }

  function pickRandomUnique(pool, count, excluded) {
    const candidates = pool.filter((name) => !excluded.has(name));
    const picked = [];
    while (picked.length < count && candidates.length) {
      const index = Math.floor(Math.random() * candidates.length);
      picked.push(candidates.splice(index, 1)[0]);
    }
    return picked;
  }

  function randomizeAll(showFeedback) {
    state.core = new Set(pickRandomUnique(MAJOR, CORE_LIMIT, new Set()));
    state.minor = new Set(pickRandomUnique(BANNABLE_MINORS, MINOR_LIMIT, new Set()));
    if (showFeedback) toast('已随机生成 5 + 5 禁用位', 'ok');
  }

  function fillRandom() {
    for (const name of pickRandomUnique(MAJOR, CORE_LIMIT - state.core.size, state.core)) {
      state.core.add(name);
    }
    for (const name of pickRandomUnique(BANNABLE_MINORS, MINOR_LIMIT - state.minor.size, state.minor)) {
      state.minor.add(name);
    }
  }

  function toast(message, tone = '') {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.className = 'toast is-visible';
    if (tone) els.toast.classList.add(`is-${tone}`);
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.toast.classList.remove('is-visible');
    }, 1900);
  }

  function persistAndRender() {
    saveState();
    updateUI();
  }

  function toggleCovenant(kind, name) {
    const set = kind === 'core' ? state.core : state.minor;
    const limit = kind === 'core' ? CORE_LIMIT : MINOR_LIMIT;

    if (!set.has(name)) {
      if (kind === 'minor' && FIXED_MINORS.has(name)) {
        toast(`${name} 固定不会进入禁用池`, 'warn');
        return;
      }
      if (set.size >= limit) {
        toast(`${kind === 'core' ? '核心' : '附加'}盟约最多只能禁用 ${limit} 个，请先取消一个`, 'warn');
        return;
      }
      set.add(name);
    } else {
      set.delete(name);
    }
    persistAndRender();
  }

  // ---------------------------------------------------------------------------
  // Renderers
  // ---------------------------------------------------------------------------
  function covenantChipHTML(name, kind) {
    const fixed = kind === 'minor' && FIXED_MINORS.has(name);
    const count = MEMBERS.get(name)?.length || 0;
    const ledger = `${kindLabel(kind)}｜${activationText(name)}｜${count} 名成员`;
    const title = fixed
      ? `${name}｜${ledger}｜固定不禁用，不会进入本局禁用池`
      : `${name}｜${ledger}｜可禁用`;
    return `
      <button
        class="covenant-chip${fixed ? ' is-fixed' : ''}"
        type="button"
        data-kind="${kind}"
        data-name="${escapeHTML(name)}"
        style="--accent:${COLORS[name]}"
        aria-pressed="false"
        aria-label="${escapeHTML(fixed ? `${name}，固定不禁用` : `禁用${kindLabel(kind)} ${name}`)}"
        title="${escapeHTML(title)}"
        ${fixed ? 'disabled' : ''}
      >
        <span class="chip-sigil" aria-hidden="true">${escapeHTML(sigilOf(name))}</span>
        <span class="chip-name">${escapeHTML(name)}</span>
        <span class="chip-status" aria-hidden="true">${fixed ? '固定' : '禁'}</span>
      </button>
    `;
  }

  function renderChips() {
    els.coreChips.innerHTML = MAJOR.map((name) => covenantChipHTML(name, 'core')).join('');
    els.minorChips.innerHTML = MINOR.map((name) => covenantChipHTML(name, 'minor')).join('');
  }

  function avatarHTML(op, compact = false) {
    const proto = op.prototype
      ? '<span class="op-badge proto" aria-hidden="true">原</span>'
      : '';
    const special = op.note === '特殊支援单位'
      ? '<span class="op-badge special" aria-hidden="true">特</span>'
      : '';
    const carried = op.note === '可自带干员'
      ? '<span class="op-badge carried" aria-hidden="true">带</span>'
      : '';
    const fallback = `<span class="op-initial${op.isLatinInitial ? ' is-latin' : ''}"${op.avatar ? ' hidden' : ''}>${escapeHTML(op.initial)}</span>`;
    const avatar = op.avatar
      ? `<img class="op-avatar" src="${op.avatar}" alt="" decoding="async" draggable="false" onerror="this.hidden=true;this.nextElementSibling.hidden=false;">`
      : '';
    return `
      <div class="op-portrait${compact ? ' compact' : ''}" data-tier="${op.tier}" aria-hidden="true">
        <span class="op-tier">${op.tierRoman}</span>
        ${proto}${special}${carried}
        ${avatar}${fallback}
      </div>
    `;
  }

  function operatorTitle(op) {
    const lines = [`${op.tierRoman}阶 · ${op.name}`];
    lines.push(`核心盟约：${op.major.length ? op.major.join(' / ') : '—'}`);
    lines.push(`附加盟约：${op.minor.length ? op.minor.join(' / ') : '—'}`);
    if (op.prototype) lines.push(`原型干员：${op.prototype}`);
    if (op.note) lines.push(`备注：${op.note}`);
    return lines.join('\n');
  }

  function operatorLabel(op) {
    return `${op.tierRoman}阶 ${op.name}，核心盟约 ${op.major.length ? op.major.join('、') : '无'}，附加盟约 ${op.minor.length ? op.minor.join('、') : '无'}`;
  }

  function operatorTileHTML(op) {
    return `
      <div class="op-card" data-tier="${op.tier}" role="listitem" title="${escapeHTML(operatorTitle(op))}" aria-label="${escapeHTML(operatorLabel(op))}">
        ${avatarHTML(op)}
        <span class="op-name">${escapeHTML(op.name)}</span>
      </div>
    `;
  }

  function opGridHTML(ops) {
    if (!ops.length) return '';
    return `<div class="op-grid" role="list">${ops.map(operatorTileHTML).join('')}</div>`;
  }

  function tagHTML(name, kind, off) {
    return `<span class="op-tag ${kind}${off ? ' is-off' : ''}">${escapeHTML(name)}</span>`;
  }

  function wideOperatorHTML(op) {
    const tags = [
      ...op.major.map((name) => tagHTML(name, 'core', state.core.has(name))),
      ...op.minor.map((name) => tagHTML(name, 'minor', state.minor.has(name))),
    ].join('');
    const subParts = [];
    if (op.prototype) subParts.push(`原型：${op.prototype}`);
    if (op.note) subParts.push(op.note);
    const subClass = op.note === '特殊支援单位' ? ' special' : op.note === '可自带干员' ? ' carried' : '';
    const sub = subParts.length
      ? `<div class="op-wide-sub${subClass}">${escapeHTML(subParts.join(' · '))}</div>`
      : '';
    return `
      <div class="op-wide" data-tier="${op.tier}" title="${escapeHTML(operatorTitle(op))}">
        ${avatarHTML(op, true)}
        <div class="op-wide-copy">
          <div class="op-wide-top">
            <strong class="op-wide-name">${escapeHTML(op.name)}</strong>
          </div>
          <div class="op-tags">${tags}</div>
          ${sub}
        </div>
      </div>
    `;
  }

  function banReason(op) {
    if (op.major.length) {
      return `核心全禁：${op.major.join(' / ')}`;
    }
    return `无核心 · 小盟约全禁：${op.minor.join(' / ')}`;
  }

  function disabledOperatorHTML(op) {
    const subParts = [];
    if (op.prototype) subParts.push(`原型：${op.prototype}`);
    if (op.note) subParts.push(op.note);
    const sub = subParts.length
      ? `<div class="op-wide-sub">${escapeHTML(subParts.join(' · '))}</div>`
      : '';
    return `
      <div class="op-wide is-out" data-tier="${op.tier}" title="${escapeHTML(operatorTitle(op))}">
        ${avatarHTML(op, true)}
        <div class="op-wide-copy">
          <div class="op-wide-top">
            <strong class="op-wide-name">${escapeHTML(op.name)}</strong>
          </div>
          <span class="ban-reason">${escapeHTML(banReason(op))}</span>
          ${sub}
        </div>
      </div>
    `;
  }

  function covenantCardHTML(name, kind) {
    const isBanned = state[kind].has(name);
    const fixed = kind === 'minor' && FIXED_MINORS.has(name);
    const members = MEMBERS.get(name) || [];
    const total = members.length;
    const visible = members.filter((op) => !analysis.bannedSet.has(op.id));
    const accent = COLORS[name] || 'var(--mint)';

    const tag = isBanned
      ? '<span class="cov-tag is-banned">本局被ban</span>'
      : fixed
        ? '<span class="cov-tag is-fixed">固定不禁</span>'
        : '<span class="cov-tag is-ok">未被ban</span>';

    let countLabel;
    if (total === 0) {
      countLabel = '无固定成员';
    } else if (isBanned) {
      countLabel = `仍在池中 / ${total}`;
    } else if (visible.length < total) {
      countLabel = `可用 / ${total}`;
    } else {
      countLabel = '可用';
    }

    let note = '';
    if (isBanned && visible.length > 0) {
      note = '<p class="cov-note is-banned">本局被ban，但可借双核心/转职补足人数后点亮；以下为仍在池中的干员。</p>';
    } else if (!isBanned && total > 0 && visible.length < total) {
      note = '<p class="cov-note">部分成员因所属核心盟约全部被ban，未在本局卡池中。</p>';
    }

    let body;
    if (total === 0) {
      body = '<div class="covenant-empty">无固定所属干员；由在场精锐干员激活（同名可重复计数）。</div>';
    } else if (visible.length === 0) {
      body = `<div class="covenant-empty">${isBanned ? '该盟约的成员已全部出局。' : '该盟约的干员在本局均被移除。'}</div>`;
    } else {
      body = opGridHTML(visible);
    }

    return `
      <article class="covenant-card${isBanned ? ' is-banned' : ''}${fixed ? ' is-fixed' : ''}" data-kind="${kind}" data-covenant="${escapeHTML(name)}" style="--accent:${accent}">
        <header class="cov-header">
          <div class="cov-sigil" aria-hidden="true">${escapeHTML(sigilOf(name))}</div>
          <div class="cov-heading">
            <div class="cov-title-row">
              <h3 class="cov-name">${escapeHTML(name)}</h3>
              ${tag}
            </div>
            <p class="cov-sub">${kindLabel(kind)} <span aria-hidden="true">·</span> ${activationText(name)}</p>
          </div>
          <div class="cov-count">
            <strong>${visible.length}</strong>
            <span>${countLabel}</span>
          </div>
        </header>
        ${note}
        ${body}
      </article>
    `;
  }

  function covenantSectionHTML(kind) {
    const all = kind === 'core' ? MAJOR : MINOR;
    const names = all.filter((name) => !state[kind].has(name));
    const cards = names.map((name) => covenantCardHTML(name, kind)).join('');
    const heading = kind === 'core' ? '核心盟约' : '附加盟约';
    return `
      <section class="result-section">
        <div class="section-head">
          <h3 class="section-title">${heading}</h3>
          <span class="section-meta">未ban ${names.length}</span>
        </div>
        <div class="covenant-list">${cards}</div>
      </section>
    `;
  }

  function covenantGroupSectionHTML(kind, banned, heading) {
    const all = kind === 'core' ? MAJOR : MINOR;
    const names = all.filter((name) => state[kind].has(name) === banned);
    if (!names.length) return '';
    const cards = names.map((name) => covenantCardHTML(name, kind)).join('');
    const meta = `${banned ? '被ban' : '未被ban'} ${names.length} / ${all.length}`;
    return `
      <section class="result-section">
        <div class="section-head">
          <h3 class="section-title">${heading}</h3>
          <span class="section-meta">${meta}</span>
        </div>
        <div class="covenant-list">${cards}</div>
      </section>
    `;
  }

  function emptyStateHTML(title, mark = '◇', danger = false) {
    return `
      <div class="empty-state${danger ? ' is-danger' : ''}">
        <span class="empty-mark" aria-hidden="true">${mark}</span>
        <span>${title}</span>
      </div>
    `;
  }

  function tierSectionsHTML(list, mode) {
    const sections = [];
    for (const tier of [1, 2, 3, 4, 5, 6]) {
      const tierOps = list.filter((op) => op.tier === tier);
      if (!tierOps.length) continue;
      const cards = tierOps.map((op) => (
        mode === 'available' ? wideOperatorHTML(op) : disabledOperatorHTML(op)
      )).join('');
      sections.push(`
        <section class="tier-section">
          <div class="tier-head">
            <span class="tier-mark" data-tier="${tier}" style="--tier-color:var(--tier-${tier})">${ROMAN[tier]}</span>
            <h3>阶干员</h3>
            <span class="tier-count">${tierOps.length} 名</span>
          </div>
          <div class="wide-grid">${cards}</div>
        </section>
      `);
    }
    return sections.join('');
  }

  function renderActiveTab() {
    return covenantSectionHTML('core') + covenantSectionHTML('minor');
  }

  function renderAllTab() {
    return `
      <p class="view-note">全部盟约一览。按 被ban的附加盟约 → 被ban的核心盟约 → 未被ban的核心盟约 → 未被ban的附加盟约 排列。被ban只说明相关干员进池受限，凑够人数仍可能点亮。</p>
      ${covenantGroupSectionHTML('minor', true, '被ban的附加盟约')}
      ${covenantGroupSectionHTML('core', true, '被ban的核心盟约')}
      ${covenantGroupSectionHTML('core', false, '未被ban的核心盟约')}
      ${covenantGroupSectionHTML('minor', false, '未被ban的附加盟约')}
    `;
  }

  function renderAvailableTab() {
    const ops = analysis.available;
    if (!ops.length) {
      return emptyStateHTML('本局没有可用干员');
    }
    return `
      <p class="view-note">按阶数速查本局可用干员。盟约标签高亮＝未被ban，划线＝被ban（被ban 不代表不能点亮）；原型干员与对应预设共用盟约。</p>
      ${tierSectionsHTML(ops, 'available')}
    `;
  }

  function renderDisabledTab() {
    const ops = analysis.banned;
    if (!ops.length) {
      return emptyStateHTML('没有被禁用的干员', '○');
    }
    return `
      <p class="view-note">以下为被移出卡池的干员，与游戏内「本局禁用干员」名单一致。</p>
      ${tierSectionsHTML(ops, 'disabled')}
    `;
  }

  function renderResults() {
    let html = '';
    if (!isFullSelection()) {
      html += '<div class="view-notice">当前未选满 5 个核心 + 5 个附加，以下为临时筛选。终极模拟的完整禁用位是 5 + 5。</div>';
    }
    if (state.tab === 'all') html += renderAllTab();
    else if (state.tab === 'available') html += renderAvailableTab();
    else if (state.tab === 'disabled') html += renderDisabledTab();
    else html += renderActiveTab();
    return html;
  }

  // ---------------------------------------------------------------------------
  // Ironhide planner
  // ---------------------------------------------------------------------------
  const plannerRuntime = {
    ironhide: { timer: null, runId: 0 },
    manual: { timer: null, runId: 0 },
  };
  const plannerCache = new Map();

  function plannerCarryState(mode) {
    return mode.key === 'manual' ? state.manualCarry : state.carry;
  }

  function plannerBallCount(mode) {
    return mode.key === 'manual' ? state.manualBallCount : state.ballCount;
  }

  function setPlannerBallCount(mode, ballCount) {
    if (mode.key === 'manual') state.manualBallCount = ballCount;
    else state.ballCount = ballCount;
  }

  function plannerCarryOp(mode, name) {
    return mode.carryOps.find((op) => op.name === name) || null;
  }

  function plannerCarryAvailable(mode, name) {
    const op = plannerCarryOp(mode, name);
    return Boolean(op) && !isOperatorBanned(op);
  }

  function plannerCarriedNames(mode) {
    const carry = plannerCarryState(mode);
    return mode.carryNames.filter((name) => carry[name] && plannerCarryAvailable(mode, name));
  }

  function ironhideOperatorPrice(op) {
    if (!op) return 0;
    if (op.tier <= 1) return 2;
    if (op.tier <= 4) return 3;
    return 4;
  }

  function plannerKey(mode) {
    const core = [...state.core].sort().join('|');
    const minor = [...state.minor].sort().join('|');
    const carry = plannerCarriedNames(mode).join('|');
    return `${mode.key === 'manual' ? 'manual::' : ''}${core}::${minor}::${carry}`;
  }

  function plannerDom(mode) {
    if (mode.key === 'manual') {
      return {
        fixed: els.manualFixed,
        carries: els.manualCarries,
        balls: els.manualBalls,
        body: els.manualBody,
        refreshBtn: els.manualRefreshBtn,
      };
    }
    return {
      fixed: els.ironhideFixed,
      carries: els.ironhideCarries,
      balls: els.ironhideBalls,
      body: els.ironhideBody,
      refreshBtn: els.ironhideRefreshBtn,
    };
  }

  function ironhideRelevant(op) {
    const names = [];
    for (const name of op.major) {
      if (IRONHIDE_TARGET_SET.has(name)) names.push(name);
    }
    for (const name of op.minor) {
      if (IRONHIDE_TARGET_SET.has(name)) names.push(name);
    }
    return names;
  }

  function ironhideIsBannedCovenant(name) {
    return state.core.has(name) || state.minor.has(name);
  }

  function ironhideItemName(name) {
    return IRONHIDE_ITEM_BY_COVENANT[name] || name;
  }

  function ironhideTierInfo(itemName) {
    const tiers = [...new Set(IRONHIDE_ITEM_TIERS[itemName] || [])].sort((a, b) => a - b);
    if (!tiers.length) return { tiers: [], label: '', note: '' };
    const contiguous = tiers.every((tier, index) => index === 0 || tier === tiers[index - 1] + 1);
    const roman = tiers.map((tier) => ROMAN[tier] || String(tier));
    let label;
    if (roman.length === 1) label = `${roman[0]}阶`;
    else if (contiguous) label = `${roman[0]}–${roman[roman.length - 1]}阶`;
    else label = `${roman.join('/')}阶`;
    return {
      tiers,
      label,
      note: IRONHIDE_ITEM_TIER_NOTES[itemName] || `装备阶数：${label}`,
    };
  }

  function ironhideTierBadgeHTML(itemName) {
    const tier = ironhideTierInfo(itemName);
    if (!tier.label) return '';
    const rangeClass = tier.tiers.length > 1 ? ' is-range' : '';
    const colorStyle = tier.tiers.length === 1
      ? ` style="--tier-color:var(--tier-${tier.tiers[0]})"`
      : '';
    return `<span class="gear-tier${rangeClass}"${colorStyle} title="${escapeHTML(tier.note)}" aria-label="装备阶数 ${escapeHTML(tier.label)}">${escapeHTML(tier.label)}</span>`;
  }

  function ironhideGearCheckHTML(mode, itemName, copyIndex) {
    const obtained = isGearObtained(mode, itemName, copyIndex);
    const copyLabel = copyIndex > 1 ? `（第 ${copyIndex} 件）` : '';
    return `<input type="checkbox" class="gear-check" data-gear-key="${escapeHTML(itemName)}" data-gear-index="${copyIndex}" aria-label="标记已获得${escapeHTML(itemName)}${copyLabel}" title="勾选表示已拿到"${obtained ? ' checked' : ''}>`;
  }

  function ironhideThreshold(name) {
    if (MAJOR.includes(name)) return 3;
    if (name === '调和') return 1;
    return ACTIVATION[name] || 2;
  }

  function ironhideCountFor(name, ops, transfers, extraTargets = [], mode = PLANNER_MODES.ironhide) {
    if (name === '调和') return 1;
    const isCore = MAJOR.includes(name);
    let count = isCore ? 1 : ((name === '协防干员' && mode.baseAssist) ? 1 : 0);
    for (const op of ops) {
      if (isCore ? op.major.includes(name) : op.minor.includes(name)) count += 1;
    }
    if (transfers.has(name)) count += 1;
    for (const target of extraTargets) {
      if (target === name) count += 1;
    }
    return count;
  }

  function ironhideContributors(name, ops, transfers, extraAwards = [], mode = PLANNER_MODES.ironhide) {
    const list = [];
    if (MAJOR.includes(name)) {
      if (mode.hasStrategy && transfers.has(name)) list.push(`暴躁铁皮（${ironhideItemName(name)}）`);
      for (const award of extraAwards) {
        if (award.target === name) list.push(`${award.host.name}（${ironhideItemName(name)}）`);
      }
      for (const op of ops) {
        if (op.major.includes(name)) list.push(op.name);
      }
      list.push('调和 +1');
    } else if (name === '调和') {
      list.push('魔王');
    } else if (name === '协防干员') {
      if (mode.baseAssist) list.push('暴躁铁皮');
      for (const op of ops) {
        if (op.minor.includes(name)) list.push(op.name);
      }
      for (const award of extraAwards) {
        if (award.target === name) list.push(`${award.host.name}（${ironhideItemName(name)}）`);
      }
    } else {
      if (mode.hasStrategy && transfers.has(name)) list.push(`暴躁铁皮（${ironhideItemName(name)}）`);
      for (const award of extraAwards) {
        if (award.target === name) list.push(`${award.host.name}（${ironhideItemName(name)}）`);
      }
      for (const op of ops) {
        if (op.minor.includes(name)) list.push(op.name);
      }
    }
    return list;
  }

  function ironhideCandidates(mode = PLANNER_MODES.ironhide) {
    return analysis.available.filter((op) => (
      op.name !== IRONHIDE_NAME
      && op.name !== IRONHIDE_KING_NAME
      && (ironhideRelevant(op).length > 0 || mode.candidateExtras.includes(op.name))
    ));
  }

  function ironhideLitSignature(ops, transferSet, extraTargets, mode = PLANNER_MODES.ironhide) {
    const lit = [];
    for (const name of IRONHIDE_TARGETS) {
      if (ironhideCountFor(name, ops, transferSet, extraTargets, mode) >= ironhideThreshold(name)) {
        lit.push(name);
      }
    }
    return lit;
  }

  function ironhideEssentiality(ops, mainTransfers, extraTokens, mode = PLANNER_MODES.ironhide) {
    const essentialMain = new Set(mainTransfers);
    const essentialExtras = extraTokens.map(() => true);
    const activeExtraTargets = () => extraTokens
      .filter((token, index) => essentialExtras[index])
      .map((token) => token.target);
    const initialSignature = ironhideLitSignature(ops, essentialMain, activeExtraTargets(), mode).join('|');

    // Prefer to keep needed gear on Ironhide and treat backup gear as the first
    // candidates for a free/redundant slot. Manual mode has no Ironhide gear.
    for (let index = 0; index < extraTokens.length; index += 1) {
      essentialExtras[index] = false;
      if (ironhideLitSignature(ops, essentialMain, activeExtraTargets(), mode).join('|') !== initialSignature) {
        essentialExtras[index] = true;
      }
    }
    for (const target of mainTransfers) {
      essentialMain.delete(target);
      if (ironhideLitSignature(ops, essentialMain, activeExtraTargets(), mode).join('|') !== initialSignature) {
        essentialMain.add(target);
      }
    }
    return { essentialMain, essentialExtras, initialSignature };
  }

  function ironhideWildcardSubject(target) {
    if (MAJOR.includes(target)) return target === '炎' ? '炎国干员' : `${target}人`;
    return `拥有【${target}】的干员`;
  }

  function ironhideWildcardLabel(target) {
    return `任意${ironhideWildcardSubject(target)}`;
  }

  function ironhideWildcardNote(target) {
    return `${ironhideWildcardLabel(target)}即可`;
  }

  function ironhideWildcardProjectedOp(target) {
    return {
      name: ironhideWildcardLabel(target),
      major: MAJOR.includes(target) ? [target] : [],
      minor: MAJOR.includes(target) ? [] : [target],
      tier: 0,
      prototype: null,
      note: '',
      isWildcard: true,
      wildcardTarget: target,
    };
  }

  function ironhideDetectWildcardSlots(selectedOps, mode, essentialMain, essentialExtraTargets, extraTokens, forcedNames) {
    const equipmentHosts = new Set();
    for (const token of extraTokens) {
      if (token.host) equipmentHosts.add(token.host.name);
    }
    const projectedOps = selectedOps.slice();
    const wildcardTargets = new Array(selectedOps.length).fill(null);
    let currentLit = ironhideLitSignature(projectedOps, essentialMain, essentialExtraTargets, mode);
    for (let index = 0; index < selectedOps.length; index += 1) {
      const op = selectedOps[index];
      if (forcedNames.includes(op.name) || equipmentHosts.has(op.name)) continue;
      const without = projectedOps.filter((_, itemIndex) => itemIndex !== index);
      const withoutLit = ironhideLitSignature(without, essentialMain, essentialExtraTargets, mode);
      const lost = currentLit.filter((name) => !withoutLit.includes(name));
      if (lost.length !== 1) continue;
      const target = lost[0];
      const projectedOp = ironhideWildcardProjectedOp(target);
      const trial = projectedOps.slice();
      trial[index] = projectedOp;
      const trialLit = ironhideLitSignature(trial, essentialMain, essentialExtraTargets, mode);
      if (trialLit.join('|') !== currentLit.join('|')) continue;
      projectedOps[index] = projectedOp;
      wildcardTargets[index] = target;
      currentLit = trialLit;
    }
    return { projectedOps, wildcardTargets };
  }

  function ironhideWildcardAssignment(slots, candidatePool) {
    if (!slots.length) return { assignments: [], cost: 0 };
    const candidateOptions = candidatePool.filter((op) => slots.some((slot) => ironhideRelevant(op).includes(slot.target)));
    if (!candidateOptions.length) return null;

    const nodeCount = 1 + slots.length + candidateOptions.length + 1;
    const source = 0;
    const slotStart = 1;
    const candidateStart = 1 + slots.length;
    const sink = nodeCount - 1;
    const graph = Array.from({ length: nodeCount }, () => []);

    function addEdge(from, to, capacity, cost) {
      const forward = { to, rev: graph[to].length, cap: capacity, cost };
      const backward = { to: from, rev: graph[from].length, cap: 0, cost: -cost };
      graph[from].push(forward);
      graph[to].push(backward);
      return forward;
    }

    const edgesBySlot = slots.map(() => []);
    for (let slotIndex = 0; slotIndex < slots.length; slotIndex += 1) {
      addEdge(source, slotStart + slotIndex, 1, 0);
      for (let candidateIndex = 0; candidateIndex < candidateOptions.length; candidateIndex += 1) {
        const op = candidateOptions[candidateIndex];
        if (!ironhideRelevant(op).includes(slots[slotIndex].target)) continue;
        const edge = addEdge(slotStart + slotIndex, candidateStart + candidateIndex, 1, ironhideOperatorPrice(op));
        edgesBySlot[slotIndex].push({ op, edge });
      }
    }
    for (let candidateIndex = 0; candidateIndex < candidateOptions.length; candidateIndex += 1) {
      addEdge(candidateStart + candidateIndex, sink, 1, 0);
    }

    let flow = 0;
    let totalCost = 0;
    while (flow < slots.length) {
      const dist = new Array(nodeCount).fill(Infinity);
      const parentNode = new Array(nodeCount).fill(-1);
      const parentEdge = new Array(nodeCount).fill(-1);
      const inQueue = new Array(nodeCount).fill(false);
      const queue = [source];
      dist[source] = 0;
      inQueue[source] = true;
      for (let head = 0; head < queue.length; head += 1) {
        const u = queue[head];
        inQueue[u] = false;
        for (let edgeIndex = 0; edgeIndex < graph[u].length; edgeIndex += 1) {
          const edge = graph[u][edgeIndex];
          if (edge.cap <= 0) continue;
          const nextDistance = dist[u] + edge.cost;
          if (nextDistance < dist[edge.to] - 1e-9) {
            dist[edge.to] = nextDistance;
            parentNode[edge.to] = u;
            parentEdge[edge.to] = edgeIndex;
            if (!inQueue[edge.to]) {
              inQueue[edge.to] = true;
              queue.push(edge.to);
            }
          }
        }
      }
      if (!Number.isFinite(dist[sink])) return null;
      let node = sink;
      while (node !== source) {
        const previous = parentNode[node];
        const edgeIndex = parentEdge[node];
        const edge = graph[previous][edgeIndex];
        edge.cap -= 1;
        graph[node][edge.rev].cap += 1;
        node = previous;
      }
      flow += 1;
      totalCost += dist[sink];
    }

    const assignments = edgesBySlot.map((options) => {
      const used = options.find(({ edge }) => edge.cap === 0);
      return used ? { op: used.op, cost: ironhideOperatorPrice(used.op) } : null;
    });
    if (assignments.some((assignment) => !assignment)) return null;
    return { assignments, cost: totalCost };
  }

  function ironhideCanHost(host, target) {
    if (!host) return false;
    return !host.major.includes(target) && !host.minor.includes(target);
  }

  function ironhideAssignExtraHosts(hosts, extraTokens, essentialFlags) {
    const assignments = new Map();
    const usedHosts = new Set();
    const essentialIndexes = extraTokens
      .map((_, index) => index)
      .filter((index) => essentialFlags[index])
      .sort((a, b) => (
        hosts.filter((host) => ironhideCanHost(host, extraTokens[a].target)).length
        - hosts.filter((host) => ironhideCanHost(host, extraTokens[b].target)).length
        || a - b
      ));

    function placeEssential(position) {
      if (position >= essentialIndexes.length) return true;
      const tokenIndex = essentialIndexes[position];
      const target = extraTokens[tokenIndex].target;
      for (const host of hosts) {
        if (usedHosts.has(host) || !ironhideCanHost(host, target)) continue;
        usedHosts.add(host);
        assignments.set(tokenIndex, host);
        if (placeEssential(position + 1)) return true;
        assignments.delete(tokenIndex);
        usedHosts.delete(host);
      }
      return false;
    }

    if (!placeEssential(0)) return null;
    for (let index = 0; index < extraTokens.length; index += 1) {
      if (essentialFlags[index]) continue;
      const target = extraTokens[index].target;
      const host = hosts.find((candidate) => !usedHosts.has(candidate) && ironhideCanHost(candidate, target))
        || hosts.find((candidate) => !usedHosts.has(candidate));
      if (!host) return null;
      usedHosts.add(host);
      assignments.set(index, host);
    }
    return assignments;
  }

  function ironhideComparePriority(a, b) {
    if (a.totalCount !== b.totalCount) return a.totalCount - b.totalCount;
    if (a.lingLit !== b.lingLit) return Number(a.lingLit) - Number(b.lingLit);
    if (a.coreCount !== b.coreCount) return a.coreCount - b.coreCount;
    return a.otherCount - b.otherCount;
  }

  function solveIronhidePlanForBalls(ballCount, mode = PLANNER_MODES.ironhide) {
    if (!window.solver || typeof window.solver.Solve !== 'function') {
      throw new Error('求解器脚本未加载');
    }
    if (!isFullSelection()) {
      throw new Error('请先选满 5 个核心 + 5 个附加盟约');
    }
    if (!Number.isInteger(ballCount) || ballCount < mode.minBalls || ballCount > mode.maxBalls) {
      throw new Error(`转职球数量必须在 ${mode.minBalls} 到 ${mode.maxBalls} 之间`);
    }

    const candidates = ironhideCandidates(mode);
    if (candidates.length < mode.selectCount) {
      throw new Error(`当前可用候选干员不足 ${mode.selectCount} 名`);
    }

    const targetIndex = new Map(IRONHIDE_TARGETS.map((name, index) => [name, index]));
    const constraints = {
      ops: { equal: mode.selectCount },
      extraCount: { equal: ballCount - (mode.hasStrategy ? 1 : 0) },
    };
    if (mode.hasStrategy) constraints.yCount = { max: 5 };
    for (const [name, index] of targetIndex) {
      constraints[`t${index}`] = { min: (mode.baseAssist && name === '协防干员') ? -1 : 0 };
    }

    const forcedNames = plannerCarriedNames(mode);
    const candidateIndexByName = new Map(candidates.map((op, index) => [op.name, index]));
    const forcedConstraintByIndex = new Map();
    for (let i = 0; i < mode.carryNames.length; i += 1) {
      const name = mode.carryNames[i];
      if (!forcedNames.includes(name)) continue;
      const candidateIndex = candidateIndexByName.get(name);
      if (candidateIndex === undefined) continue;
      const key = `carry_${i}`;
      constraints[key] = { equal: 1 };
      forcedConstraintByIndex.set(candidateIndex, key);
    }

    // Do not reuse an equipment type on both 暴躁铁皮 and the backup bar.
    // Otherwise the plan can imply needing a third copy of the same gear type
    // (one on Ironhide plus two independent copies for teammates).
    const overlapConstraintsByMainName = new Map();
    const backupGearCount = ballCount - (mode.hasStrategy ? 1 : 0);
    if (mode.hasStrategy && backupGearCount > 0) {
      const mainTransferNames = new Set(mode.mainTransferPool);
      for (let i = 0; i < mode.backupTransferPool.length; i += 1) {
        const name = mode.backupTransferPool[i];
        if (!mainTransferNames.has(name)) continue;
        for (let copy = 0; copy < 2; copy += 1) {
          const key = `overlap_${i}_${copy}`;
          constraints[key] = { max: 1 };
          if (!overlapConstraintsByMainName.has(name)) {
            overlapConstraintsByMainName.set(name, []);
          }
          overlapConstraintsByMainName.get(name).push(key);
        }
      }
    }
    if (backupGearCount > 0) {
      // Each equipment type may appear at most once inside the backup bar.
      for (let i = 0; i < mode.backupTransferPool.length; i += 1) {
        constraints[`uniqueBackup_${i}`] = { max: 1 };
      }
    }

    const variables = {};
    const binaries = {};
    for (let i = 0; i < candidates.length; i += 1) {
      const op = candidates[i];
      const variable = { ops: 1, score: -ironhideOperatorPrice(op) };
      for (const name of ironhideRelevant(op)) {
        variable[`t${targetIndex.get(name)}`] = 1;
      }
      const forcedKey = forcedConstraintByIndex.get(i);
      if (forcedKey) variable[forcedKey] = 1;
      variables[`x${i}`] = variable;
      binaries[`x${i}`] = 1;
    }
    if (mode.hasStrategy) {
      for (let i = 0; i < mode.mainTransferPool.length; i += 1) {
        const name = mode.mainTransferPool[i];
        const variable = {
          yCount: 1,
          score: IRONHIDE_WEAK_COVENANTS.has(name) ? -100 : 0,
        };
        if (targetIndex.has(name)) variable[`t${targetIndex.get(name)}`] = 1;
        for (const key of overlapConstraintsByMainName.get(name) || []) variable[key] = 1;
        variables[`y${i}`] = variable;
        binaries[`y${i}`] = 1;
      }
    }
    for (let i = 0; i < mode.backupTransferPool.length; i += 1) {
      const name = mode.backupTransferPool[i];
      for (let copy = 0; copy < 2; copy += 1) {
        const variable = { extraCount: 1 };
        if (targetIndex.has(name)) variable[`t${targetIndex.get(name)}`] = 1;
        if (backupGearCount > 0) variable[`uniqueBackup_${i}`] = 1;
        if (mode.hasStrategy && overlapConstraintsByMainName.has(name)) {
          variable[`overlap_${i}_${copy}`] = 1;
        }
        variables[`e${i}_${copy}`] = variable;
        binaries[`e${i}_${copy}`] = 1;
      }
    }
    for (const [name, index] of targetIndex) {
      const score = 1000000
        + (name === '灵巧' ? 100000 : 0)
        + (MAJOR.includes(name) ? 5000 : 0);
      variables[`z${index}`] = { [`t${index}`]: -2, score };
      binaries[`z${index}`] = 1;
    }

    const model = {
      optimize: 'score',
      opType: 'max',
      constraints,
      variables,
      binaries,
      timeout: 30000,
    };
    const result = window.solver.Solve(model);
    if (!result.feasible) {
      throw new Error('求解失败：当前约束下没有找到可行组合');
    }

    const selectedOps = [];
    for (let i = 0; i < candidates.length; i += 1) {
      if (Number(result[`x${i}`]) > 0.5) selectedOps.push(candidates[i]);
    }
    const selectedTransfers = [];
    if (mode.hasStrategy) {
      for (let i = 0; i < mode.mainTransferPool.length; i += 1) {
        if (Number(result[`y${i}`]) > 0.5) selectedTransfers.push(mode.mainTransferPool[i]);
      }
    }
    const selectedExtraTargets = [];
    for (let i = 0; i < mode.backupTransferPool.length; i += 1) {
      for (let copy = 0; copy < 2; copy += 1) {
        if (Number(result[`e${i}_${copy}`]) > 0.5) selectedExtraTargets.push(mode.backupTransferPool[i]);
      }
    }
    if (selectedOps.length !== mode.selectCount) {
      throw new Error('求解结果异常：干员数量不完整');
    }
    if (mode.hasStrategy && selectedTransfers.length > 5) {
      throw new Error('求解结果异常：暴躁铁皮转职装备超过 5 件');
    }
    if (selectedExtraTargets.length !== ballCount - (mode.hasStrategy ? 1 : 0)) {
      throw new Error('求解结果异常：备选转职球数量不匹配');
    }

    const extraTokens = selectedExtraTargets.map((target, index) => ({ target, index }));
    const { essentialMain, essentialExtras, initialSignature } = ironhideEssentiality(selectedOps, selectedTransfers, extraTokens, mode);
    const hosts = [IRONHIDE_KING, ...selectedOps].filter(Boolean);
    const hostAssignments = ironhideAssignExtraHosts(hosts, extraTokens, essentialExtras);
    if (!hostAssignments) {
      throw new Error('求解结果异常：备选转职武器无法分配给足够的队友');
    }
    for (let index = 0; index < extraTokens.length; index += 1) {
      extraTokens[index].host = hostAssignments.get(index);
      extraTokens[index].essential = essentialExtras[index];
    }
    const essentialExtraTokens = extraTokens.filter((token) => token.essential);
    const essentialExtraTargets = essentialExtraTokens.map((token) => token.target);
    const extraAwards = essentialExtraTokens.map((token) => ({ target: token.target, host: token.host }));

    const { projectedOps, wildcardTargets } = ironhideDetectWildcardSlots(
      selectedOps,
      mode,
      essentialMain,
      essentialExtraTargets,
      extraTokens,
      forcedNames,
    );
    const wildcardSlots = wildcardTargets
      .map((target, index) => (target ? { target, index } : null))
      .filter(Boolean);
    const specificNames = new Set(selectedOps
      .filter((_, index) => !wildcardTargets[index])
      .map((op) => op.name));
    const wildcardCandidatePool = candidates.filter((op) => !specificNames.has(op.name));
    const wildcardAssignment = ironhideWildcardAssignment(wildcardSlots, wildcardCandidatePool);
    if (!wildcardAssignment) {
      throw new Error('求解结果异常：任意盟约占位无法分配可用干员');
    }
    const assignmentBySelectedIndex = new Map(wildcardSlots
      .map((slot, slotIndex) => [slot.index, wildcardAssignment.assignments[slotIndex]]));

    const displayEntries = IRONHIDE_DISPLAY_ORDER.map((name) => {
      const threshold = ironhideThreshold(name);
      const count = ironhideCountFor(name, projectedOps, essentialMain, essentialExtraTargets, mode);
      return {
        name,
        isCore: MAJOR.includes(name),
        threshold,
        count,
        lit: count >= threshold,
        banned: ironhideIsBannedCovenant(name),
        contributors: ironhideContributors(name, projectedOps, essentialMain, extraAwards, mode),
      };
    });
    if (ironhideLitSignature(projectedOps, essentialMain, essentialExtraTargets, mode).join('|') !== initialSignature) {
      throw new Error('求解结果异常：关键转职明细与点亮结果不一致');
    }

    const priorityIndex = new Map(IRONHIDE_DISPLAY_ORDER.map((name, index) => [name, index]));
    const displayExtras = extraTokens.slice().sort((a, b) => {
      if (a.essential !== b.essential) return a.essential ? -1 : 1;
      return (priorityIndex.get(a.target) - priorityIndex.get(b.target)) || (a.index - b.index);
    });

    const litEntries = displayEntries.filter((entry) => entry.lit);
    const unlitEntries = displayEntries.filter((entry) => !entry.lit);
    const lingEntry = displayEntries.find((entry) => entry.name === '灵巧');
    const specificCost = selectedOps.reduce((sum, op, index) => (
      wildcardTargets[index] ? sum : sum + ironhideOperatorPrice(op)
    ), 0);
    const costOps = specificCost + wildcardAssignment.cost;
    const ballCost = ballCount * IRONHIDE_BALL_PRICE;
    const teamSlots = selectedOps.map((op, index) => (
      wildcardTargets[index]
        ? {
          kind: 'wildcard',
          target: wildcardTargets[index],
          cost: assignmentBySelectedIndex.get(index).cost,
        }
        : { kind: 'operator', op }
    ));
    const wildcards = wildcardSlots.map((slot) => ({
      index: slot.index,
      target: slot.target,
      cost: assignmentBySelectedIndex.get(slot.index).cost,
      originalName: selectedOps[slot.index].name,
    }));
    return {
      mode: mode.key,
      ballCount,
      ops: selectedOps,
      teamSlots,
      wildcards,
      transfers: selectedTransfers,
      extras: displayExtras,
      entries: displayEntries,
      litEntries,
      unlitEntries,
      essentialTransfers: essentialMain,
      candidateCount: candidates.length,
      coreCount: litEntries.filter((entry) => entry.isCore).length,
      lingLit: Boolean(lingEntry && lingEntry.lit),
      otherCount: litEntries.filter((entry) => !entry.isCore && entry.name !== '灵巧').length,
      totalCount: litEntries.length,
      bannedLitEntries: litEntries.filter((entry) => entry.banned),
      costOps,
      specificCost,
      wildcardCount: wildcards.length,
      wildcardCost: wildcardAssignment.cost,
      ballCost,
      totalCost: costOps + ballCost,
    };
  }

  function solveIronhideSuite(mode = PLANNER_MODES.ironhide) {
    const plans = new Map();
    for (let ballCount = mode.minBalls; ballCount <= mode.maxBalls; ballCount += 1) {
      plans.set(ballCount, solveIronhidePlanForBalls(ballCount, mode));
    }

    let recommendedBalls = mode.minBalls;
    let bestPlan = null;
    for (let ballCount = mode.minBalls; ballCount <= mode.maxBalls; ballCount += 1) {
      const plan = plans.get(ballCount);
      if (plan.totalCost > mode.budget) continue;
      if (!bestPlan || ironhideComparePriority(plan, bestPlan) > 0) {
        recommendedBalls = ballCount;
        bestPlan = plan;
      }
    }

    return {
      mode: mode.key,
      plans,
      recommendedBalls,
      budget: mode.budget,
      candidateCount: plans.get(mode.minBalls).candidateCount,
    };
  }

  function ironhideTeamHTML(slots) {
    const cards = slots.map((slot, index) => {
      if (slot.kind === 'wildcard') {
        const target = slot.target;
        const accent = COLORS[target] || 'var(--mint)';
        const sigil = sigilOf(target);
        return `
          <div class="op-wide planner-op is-wildcard" title="${escapeHTML(`${target} · ${ironhideWildcardNote(target)} · 按最低 ${slot.cost} 金计入预算`)}">
            <div class="op-portrait compact is-covenant" style="--tc:${accent}" aria-hidden="true">
              <span class="op-tier">任</span>
              <span class="op-initial">${escapeHTML(sigil)}</span>
            </div>
            <div class="op-wide-copy">
              <div class="op-wide-top">
                <span class="planner-slot">${String(index + 1).padStart(2, '0')}</span>
                <strong class="op-wide-name">${escapeHTML(target)}</strong>
              </div>
              <div class="op-tags">
                <span class="op-tag core">${escapeHTML(ironhideWildcardNote(target))}</span>
                <span class="op-tag minor">按最低 ${slot.cost} 金计入</span>
              </div>
            </div>
          </div>
        `;
      }
      const op = slot.op;
      const tags = ironhideRelevant(op).map((name) => {
        const isCore = MAJOR.includes(name);
        const banned = ironhideIsBannedCovenant(name);
        return `<span class="op-tag ${isCore ? 'core' : 'minor'}${banned ? ' is-banned-target' : ''}">${escapeHTML(name)}</span>`;
      }).join('');
      return `
        <div class="op-wide planner-op" data-tier="${op.tier}" title="${escapeHTML(operatorTitle(op))}">
          ${avatarHTML(op, true)}
          <div class="op-wide-copy">
            <div class="op-wide-top">
              <span class="planner-slot">${String(index + 1).padStart(2, '0')}</span>
              <strong class="op-wide-name">${escapeHTML(op.name)}</strong>
            </div>
            <div class="op-tags">${tags}</div>
          </div>
        </div>
      `;
    }).join('');
    return `<div class="ironhide-team-grid">${cards}</div>`;
  }

  function ironhideGearHTML(transfers, essentialTransfers, mode = PLANNER_MODES.ironhide) {
    const ordered = transfers.slice().sort((a, b) => (
      Number(essentialTransfers.has(b)) - Number(essentialTransfers.has(a))
      || IRONHIDE_TRANSFERS.indexOf(a) - IRONHIDE_TRANSFERS.indexOf(b)
    ));
    const occurrence = new Map();
    const items = ordered.map((name) => {
      const essential = essentialTransfers.has(name);
      const banned = ironhideIsBannedCovenant(name);
      const accent = COLORS[name] || 'var(--mint)';
      const itemName = ironhideItemName(name);
      const copyIndex = (occurrence.get(itemName) || 0) + 1;
      occurrence.set(itemName, copyIndex);
      const obtained = isGearObtained(mode, itemName, copyIndex);
      return `
        <div class="ironhide-gear-item ${essential ? 'is-essential' : 'is-free'}${obtained ? ' is-got' : ''}" title="${essential ? '移除后该盟约将无法点亮' : '不影响点亮数量，可自由替换'}">
          <span class="gear-sigil" style="--accent:${accent}" aria-hidden="true">${escapeHTML(sigilOf(name))}</span>
          <div class="gear-copy">
            <div class="gear-title">
              ${ironhideTierBadgeHTML(itemName)}
              <strong>${escapeHTML(itemName)}</strong>
            </div>
            <small>→ ${escapeHTML(name)}${banned ? ' · 本局被ban' : ''}</small>
          </div>
          <span class="gear-state${essential ? '' : ' is-free'}">${essential ? '点亮关键' : '自由位'}</span>
          ${ironhideGearCheckHTML(mode, itemName, copyIndex)}
        </div>
      `;
    }).join('');
    const emptyCount = 5 - transfers.length;
    const emptySlots = Array.from({ length: emptyCount }, () => `
      <div class="ironhide-gear-item is-empty">
        <span class="gear-sigil" aria-hidden="true">空</span>
        <div class="gear-copy">
          <strong>空余装备槽</strong>
          <small>可装其他装备；没有能点亮的转职时不必硬塞</small>
        </div>
        <span class="gear-state is-free">空槽</span>
      </div>
    `).join('');
    const essentialCount = transfers.filter((name) => essentialTransfers.has(name)).length;
    const freeCount = transfers.length - essentialCount;
    const parts = [];
    if (essentialCount) parts.push(`${essentialCount} 件点亮关键`);
    if (freeCount) parts.push(`${freeCount} 件自由`);
    if (emptyCount) parts.push(`${emptyCount} 槽空余`);
    const summary = parts.length ? parts.join(' · ') : '本局未装配转职装备';
    const ballItem = IRONHIDE_MORPH_ITEM;
    const ballObtained = isGearObtained(mode, ballItem, 1);
    return `
      <div class="ironhide-gear-ball${ballObtained ? ' is-got' : ''}">
        <span class="gear-ball-icon" aria-hidden="true">转</span>
        <div class="gear-ball-copy">
          <div class="gear-title">
            ${ironhideTierBadgeHTML(ballItem)}
            <strong>${escapeHTML(ballItem)}</strong>
          </div>
          <small>固定 · 当前驱动 ${transfers.length} / 5 件转职装备</small>
        </div>
        <span class="gear-state is-fixed">固定</span>
        ${ironhideGearCheckHTML(mode, ballItem, 1)}
      </div>
      <div class="ironhide-gear-list">${items}${emptySlots}</div>
      <p class="ironhide-gear-note">${summary}${freeCount ? '；自由位可换成其他转职装备，不影响点亮数。' : ''}${emptyCount ? '；空余槽位可装其他装备。' : ''}</p>
    `;
  }

  function ironhideBackupHTML(plan, mode = PLANNER_MODES.ironhide) {
    const extras = plan.extras || [];
    const occurrence = new Map();
    const items = extras.map((token, index) => {
      const essential = token.essential;
      const banned = ironhideIsBannedCovenant(token.target);
      const accent = COLORS[token.target] || 'var(--mint)';
      const weak = IRONHIDE_WEAK_COVENANTS.has(token.target);
      const itemName = ironhideItemName(token.target);
      const copyIndex = (occurrence.get(itemName) || 0) + 1;
      occurrence.set(itemName, copyIndex);
      const obtained = isGearObtained(mode, itemName, copyIndex);
      const itemTitle = mode.hasStrategy
        ? `${token.target}${weak ? '（给暴躁效果较弱，优先备选）' : ''}`
        : token.target;
      return `
        <div class="backup-item${essential ? ' is-essential' : ' is-free'}${weak && mode.hasStrategy ? ' is-weak-transfer' : ''}${obtained ? ' is-got' : ''}" title="${escapeHTML(itemTitle)}">
          <span class="backup-order">${String(index + 1).padStart(2, '0')}</span>
          <span class="gear-sigil" style="--accent:${accent}" aria-hidden="true">${escapeHTML(sigilOf(token.target))}</span>
          <div class="gear-copy">
            <div class="gear-title">
              ${ironhideTierBadgeHTML(itemName)}
              <strong>${escapeHTML(itemName)}</strong>
            </div>
            <small>→ ${escapeHTML(token.target)} · 给 ${escapeHTML(token.host ? token.host.name : '未分配')}${banned ? ' · 本局被ban' : ''}</small>
          </div>
          <span class="gear-state${essential ? '' : ' is-free'}">${essential ? '点亮关键' : '自由位'}</span>
          ${ironhideGearCheckHTML(mode, itemName, copyIndex)}
        </div>
      `;
    }).join('');
    const ballLabel = mode.hasStrategy
      ? `${Math.max(0, plan.ballCount - 1)} 颗额外转职球`
      : `${Math.max(0, plan.ballCount)} 颗转职球`;
    const emptyText = mode.hasStrategy
      ? '<p class="ironhide-unlit">当前只启用暴躁自用的 1 颗转职球，暂无可分配给队友的备选装备。把转职球数量调到 2 以上可查看备选栏。</p>'
      : '<p class="ironhide-unlit">当前没有启用转职球。把转职球数量调到 1 以上可查看备选栏。</p>';
    const note = mode.hasStrategy
      ? '备选栏不会与暴躁铁皮装备栏重复；迅捷 / 灵巧 / 聚合仍尽量放备选栏。备选栏内每种转职装备最多出现一次，每名非暴躁干员最多携带 1 颗额外转职球。勾选表示已拿到，勾选状态按当前 ban 位保存在本机。'
      : '魔王与 7 名自选干员每人最多携带 1 颗转职球 + 1 件转职装备；所有转职装备都在这里显示，且备选栏内每种转职装备最多出现一次。勾选表示已拿到，勾选状态按当前 ban 位保存在本机。';
    return `
      <section class="planner-block ironhide-backup-block">
        <div class="planner-block-head">
          <h3>装备备选栏</h3>
          <span>${ballLabel}</span>
        </div>
        ${items ? `<div class="backup-list">${items}</div>` : emptyText}
        <p class="ironhide-gear-note">${note}</p>
      </section>
    `;
  }

  function ironhideBallTableHTML(suite, mode = PLANNER_MODES.ironhide) {
    if (!suite) return '';
    const currentBalls = plannerBallCount(mode);
    const rows = [];
    for (let ballCount = mode.minBalls; ballCount <= mode.maxBalls; ballCount += 1) {
      const plan = suite.plans.get(ballCount);
      const isCurrent = ballCount === currentBalls;
      const isRecommended = ballCount === suite.recommendedBalls;
      const overBudget = plan.totalCost > suite.budget;
      const gearSequence = (plan.extras || []).map((token) => `<span class="ball-gear-chip${token.essential ? ' is-essential' : ' is-free'}">${escapeHTML(ironhideItemName(token.target))}</span>`).join('');
      const classes = [
        isCurrent ? 'is-current' : '',
        isRecommended ? 'is-recommended' : '',
        overBudget ? 'is-over-budget' : '',
      ].filter(Boolean).join(' ');
      rows.push(`
        <tr class="${classes}">
          <td class="ball-count-cell">${ballCount}${isCurrent ? '<span class="ball-mini-tag">当前</span>' : ''}${isRecommended ? '<span class="ball-mini-tag is-rec">推荐</span>' : ''}</td>
          <td><strong>${plan.totalCount}</strong> 亮<small> / ${IRONHIDE_TARGET_TOTAL}</small><br><small>${plan.coreCount} 核${plan.lingLit ? ' · 灵巧 ✓' : ''}</small></td>
          <td>${plan.costOps}</td>
          <td>${plan.ballCost}</td>
          <td><strong>${plan.totalCost}</strong>${overBudget ? '<br><small class="ball-over">超出阈值</small>' : ''}</td>
          <td>${isRecommended ? '<span class="ball-rec-mark">推荐</span>' : '—'}</td>
          <td>${gearSequence || '<span class="ball-no-gear">—</span>'}</td>
        </tr>
      `);
    }
    return `
      <section class="planner-block ball-compare-block">
        <div class="planner-block-head">
          <h3>各档球数对照</h3>
          <span>成本阈值 ${suite.budget} 金 · 其余${mode.costLabel} + 转职球</span>
        </div>
        <div class="ball-table-wrap">
          <table class="ball-table">
            <thead>
              <tr>
                <th>总球数</th>
                <th>可计分</th>
                <th>${mode.costLabel}成本</th>
                <th>球成本</th>
                <th>合计</th>
                <th>推荐</th>
                <th>备选栏装备顺位</th>
              </tr>
            </thead>
            <tbody>${rows.join('')}</tbody>
          </table>
        </div>
        <p class="ironhide-gear-note">推荐口径：在“${mode.costLabel}成本 + 转职球成本 ≤ ${suite.budget} 金”的档位中，取可计分盟约最多者；同分取总球数更少者。${mode.hasStrategy ? '魔王、暴躁固定位' : '魔王固定位'}与转职装备本身费用未计入此阈值。每颗球 3 金，${mode.costLabel}价格按 5/6 阶 4 金、2-4 阶 3 金、1 阶 2 金。各档会重新求最优${mode.costLabel}，阵容可能变化；备选顺位按该档方案给出。</p>
      </section>
    `;
  }

  function ironhideLitHTML(entries) {
    return entries.map((entry) => {
      const accent = COLORS[entry.name] || 'var(--mint)';
      const classes = [
        'lit-row',
        entry.name === '灵巧' ? 'is-ling' : '',
        entry.banned ? 'is-banned-lit' : '',
      ].filter(Boolean).join(' ');
      return `
        <div class="${classes}">
          <span class="lit-sigil" style="--accent:${accent}" aria-hidden="true">${escapeHTML(sigilOf(entry.name))}</span>
          <div class="lit-copy">
            <div class="lit-head">
              <strong>${escapeHTML(entry.name)}</strong>
              <span class="lit-kind">${entry.isCore ? '核心' : '附加'}</span>
              ${entry.banned ? '<span class="lit-ban">被ban点亮</span>' : ''}
              <span class="lit-count">${entry.count} / ${entry.threshold}</span>
            </div>
            <p class="lit-contributors">${escapeHTML(entry.contributors.join(' · '))}</p>
          </div>
        </div>
      `;
    }).join('');
  }

  function ironhidePlanHTML(plan, suite, mode = PLANNER_MODES.ironhide) {
    const bannedNames = plan.bannedLitEntries.map((entry) => entry.name);
    const unlitNames = plan.unlitEntries.map((entry) => entry.name);
    const tip = bannedNames.length
      ? `<p class="ironhide-tip">其中 <strong>${bannedNames.length}</strong> 个被ban盟约仍被点亮：${escapeHTML(bannedNames.join(' / '))}。</p>`
      : '';
    const litCount = plan.totalCount;
    const candidateNote = mode.hasStrategy
      ? '只取当前未被ban、且可贡献计分盟约的预设/特殊/可自带干员；其余未收录的自选编队、费用、刷新与星级不计。'
      : '人工队不启用暴躁铁皮策略；默认携带开关中的阿米娅(医疗)即使不贡献计分盟约也会保留在候选池中。';
    const strategyBlock = mode.hasStrategy ? `
        <section class="planner-block">
          <div class="planner-block-head">
            <h3>暴躁铁皮 · 6 装备槽</h3>
            <span>暴躁自用球 · ${plan.transfers.length} / 5 件转职装备</span>
          </div>
          ${ironhideGearHTML(plan.transfers, plan.essentialTransfers, mode)}
        </section>` : '';
    return `
      <div class="ironhide-scorebar">
        <div class="ironhide-total">
          <span>可计分盟约</span>
          <div><strong>${litCount}</strong><small>/ ${IRONHIDE_TARGET_TOTAL}</small></div>
        </div>
        <div class="ironhide-score-item">
          <span>灵巧</span>
          <strong class="${plan.lingLit ? 'is-yes' : 'is-no'}">${plan.lingLit ? '✓' : '—'}</strong>
        </div>
        <div class="ironhide-score-item">
          <span>核心盟约</span>
          <strong>${plan.coreCount} <small>/ ${MAJOR.length}</small></strong>
        </div>
        <div class="ironhide-score-item">
          <span>其他盟约</span>
          <strong>${plan.otherCount} <small>/ ${IRONHIDE_COUNTED_MINORS.length - 1}</small></strong>
        </div>
        <div class="ironhide-policy">
          <span>目标口径</span>
          <p>先最大化总数；同分时 灵巧 → 核心 → 其他。</p>
        </div>
      </div>
      ${tip}
      <div class="ironhide-top${mode.hasStrategy ? '' : ' is-single'}">
        <section class="planner-block">
          <div class="planner-block-head">
            <h3>推荐 ${mode.selectCount} 人</h3>
            <span>候选池 ${plan.candidateCount} 名</span>
          </div>
          ${ironhideTeamHTML(plan.teamSlots || plan.ops.map((op) => ({ kind: 'operator', op })))}
          ${plan.wildcardCount ? '<p class="ironhide-gear-note">任意盟约占位只补一个盟约、不带装备；每格先按该盟约可用干员最低价计入预算，实际可任选当前可用的该盟约干员。</p>' : ''}
        </section>
        ${strategyBlock}
      </div>
      ${ironhideBackupHTML(plan, mode)}
      <section class="planner-block ironhide-lit-block">
        <div class="planner-block-head">
          <h3>本局点亮明细</h3>
          <span>${litCount} / ${IRONHIDE_TARGET_TOTAL}</span>
        </div>
        <div class="ironhide-lit-grid">${ironhideLitHTML(plan.litEntries)}</div>
        <p class="ironhide-excluded">未计入：奇迹 / 远见 / 投资人 / 独行 / 绝技；调和已由魔王激活并计入其他盟约。</p>
        <p class="ironhide-unlit"><strong>未点亮：</strong>${unlitNames.length ? escapeHTML(unlitNames.join(' / ')) : '无'}</p>
        <p class="ironhide-unlit"><strong>候选池：</strong>${plan.candidateCount} 名（${candidateNote}）</p>
      </section>
      ${ironhideBallTableHTML(suite, mode)}
    `;
  }

  function renderPlannerCarryControls(mode = PLANNER_MODES.ironhide) {
    const dom = plannerDom(mode);
    if (!dom.carries) return;
    dom.carries.innerHTML = `${mode.carryOps.map((op) => {
      const label = mode.carryDisplayName(op.name);
      return `
      <button class="planner-carry-toggle" type="button" role="switch" aria-checked="false" data-carry="${escapeHTML(op.name)}">
        <span class="planner-carry-copy">
          <span class="planner-carry-kicker">默认携带</span>
          <strong>${escapeHTML(label)}</strong>
        </span>
        <span class="planner-carry-note"></span>
        <span class="planner-switch" aria-hidden="true"><span></span></span>
      </button>
    `;
    }).join('')}<span class="planner-carry-hint">开启后固定占用 ${mode.selectCount} 人名额；关闭后由求解器自行决定是否携带。</span>`;
    updatePlannerCarryUI(mode);
  }

  function updatePlannerCarryUI(mode = PLANNER_MODES.ironhide) {
    const dom = plannerDom(mode);
    if (!dom.carries) return;
    const carryState = plannerCarryState(mode);
    for (const button of dom.carries.querySelectorAll('.planner-carry-toggle')) {
      const name = button.dataset.carry;
      const label = mode.carryDisplayName(name);
      const available = plannerCarryAvailable(mode, name);
      const checked = available && Boolean(carryState[name]);
      const note = button.querySelector('.planner-carry-note');
      button.disabled = !available;
      button.classList.toggle('is-on', checked);
      button.classList.toggle('is-unavailable', !available);
      button.setAttribute('aria-checked', checked ? 'true' : 'false');
      button.setAttribute('aria-label', available
        ? `默认携带${label}，开关${checked ? '已开启' : '已关闭'}`
        : `默认携带${label}，${label}已被ban，开关不可用`);
      button.title = available
        ? `开启后固定占用 ${mode.selectCount} 人名额；关闭后由求解器自行决定是否携带。`
        : `${label}已被ban，无法携带。`;
      if (note) note.textContent = available ? '' : '被ban';
    }
  }

  function renderPlannerBallControls(mode = PLANNER_MODES.ironhide, suite = null) {
    const dom = plannerDom(mode);
    if (!dom.balls) return;
    const ballCount = plannerBallCount(mode);
    const atMin = ballCount <= mode.minBalls;
    const atMax = ballCount >= mode.maxBalls;
    let summary;
    if (!suite) {
      summary = '<span class="planner-ball-hint">选满 5+5 后给出推荐购买球数和阵容成本。</span>';
    } else {
      const recommended = suite.recommendedBalls;
      const recPlan = suite.plans.get(recommended);
      const currentPlan = suite.plans.get(ballCount);
      const canApply = recommended !== ballCount;
      const recommendation = mode.hasStrategy
        ? `推荐购买 <strong>${recommended}</strong> 个<small>${recommended === 1 ? '（无需额外购买）' : `（再买 ${recommended - 1} 个）`}</small>`
        : `推荐购买 <strong>${recommended}</strong> 颗<small>${recommended === 0 ? '（暂不需要）' : ''}</small>`;
      summary = `
        <span class="planner-ball-rec">${recommendation}</span>
        <span class="planner-ball-cost">推荐档：${mode.costLabel} ${recPlan.costOps} + 球 ${recPlan.ballCost} = <strong>${recPlan.totalCost}</strong> 金 / 阈值 ${suite.budget} 金</span>
        <span class="planner-ball-cost is-current">当前 ${ballCount} 球：${mode.costLabel} ${currentPlan.costOps} + 球 ${currentPlan.ballCost} = ${currentPlan.totalCost} 金</span>
        ${canApply ? `<button class="planner-ball-apply" type="button" data-ball-apply="${mode.key}">采用推荐</button>` : ''}
      `;
    }
    const allocation = mode.hasStrategy
      ? `暴躁自用 1 颗 + 备选栏 ${Math.max(0, ballCount - 1)} 颗`
      : `全队 ${ballCount} 颗 · 均写入备选栏`;
    dom.balls.innerHTML = `
      <div class="planner-ball-control">
        <div class="planner-ball-copy">
          <span class="planner-carry-kicker">转职球数量</span>
          <strong>${ballCount} 颗</strong>
          <small>${allocation}</small>
        </div>
        <div class="planner-ball-stepper" role="group" aria-label="调整转职球数量">
          <button type="button" data-ball-step="-1" aria-label="减少一颗转职球"${atMin ? ' disabled' : ''}>−</button>
          <strong>${ballCount}</strong>
          <button type="button" data-ball-step="1" aria-label="增加一颗转职球"${atMax ? ' disabled' : ''}>+</button>
        </div>
      </div>
      <div class="planner-ball-summary">${summary}</div>
    `;
  }

  function renderPlannerFixed(mode = PLANNER_MODES.ironhide) {
    const target = mode.key === 'manual' ? els.manualFixed : els.ironhideFixed;
    if (!target || !IRONHIDE_KING) return;
    const kingCard = `
      <div class="planner-fixed-card">
        ${avatarHTML(IRONHIDE_KING, true)}
        <div class="planner-fixed-copy">
          <span class="planner-kicker">固定 · 已购入</span>
          <strong>魔王</strong>
          <small>${mode.hasStrategy ? '调和 1/1 · 所有核心激活计数 +1' : '2 装备槽 · 调和 1/1 · 所有核心激活计数 +1'}</small>
        </div>
      </div>
    `;
    const ironhideCard = mode.hasStrategy && IRONHIDE_OP ? `
      <div class="planner-fixed-card">
        ${avatarHTML(IRONHIDE_OP, true)}
        <div class="planner-fixed-copy">
          <span class="planner-kicker">固定 · 精锐</span>
          <strong>暴躁铁皮</strong>
          <small>6 装备槽 · 基础【协防干员】计 1 名</small>
        </div>
      </div>` : '';
    const note = mode.hasStrategy
      ? `
        <span>计入：调和、协防；不计：奇迹 / 远见 / 投资人 / 独行 / 绝技</span>
        <span>暴躁转职池：10 核心 + 精准 / 迅捷 / 灵巧 / 聚合 / 奥术；突袭 / 不屈 / 坚守只由干员或备选栏点亮</span>`
      : `
        <span>魔王提供调和；不计：奇迹 / 远见 / 投资人 / 独行 / 绝技</span>
        <span>非暴躁铁皮策略：不获得基础【协防干员】；魔王与 7 名自选干员各有 2 个装备槽，转职球/装备均显示在备选栏</span>`;
    target.innerHTML = `${kingCard}${ironhideCard}<div class="planner-fixed-note">${note}</div>`;
  }

  function renderPlannerWaiting(mode = PLANNER_MODES.ironhide) {
    const dom = plannerDom(mode);
    if (!dom.body) return;
    dom.body.innerHTML = `
      <div class="planner-state">
        <span class="planner-state-mark" aria-hidden="true">!</span>
        <div>
          <strong>还需要选满 5 个核心 + 5 个附加</strong>
          <p>当前已选核心 ${state.core.size} / ${CORE_LIMIT}、附加 ${state.minor.size} / ${MINOR_LIMIT}。规划按终极模拟的完整 ban 位计算。</p>
        </div>
      </div>
    `;
  }

  function renderPlannerLoading(mode = PLANNER_MODES.ironhide) {
    const dom = plannerDom(mode);
    if (!dom.body) return;
    const detail = mode.hasStrategy
      ? '同时计算 6 名干员、暴躁装备和各档备选转职球；结果会自动更新。'
      : '同时计算 7 名干员和各档备选转职球；结果会自动更新。';
    dom.body.innerHTML = `
      <div class="planner-state is-loading">
        <span class="planner-state-mark" aria-hidden="true">…</span>
        <div>
          <strong>正在计算当前 ban 位的最优组合</strong>
          <p>${detail}</p>
        </div>
      </div>
    `;
  }

  function renderPlannerError(mode, message) {
    const dom = plannerDom(mode);
    if (!dom.body) return;
    dom.body.innerHTML = `
      <div class="planner-state is-error">
        <span class="planner-state-mark" aria-hidden="true">×</span>
        <div>
          <strong>规划求解失败</strong>
          <p>${escapeHTML(message || '未知错误')}。可点击右上角「重新求解」再试一次。</p>
        </div>
      </div>
    `;
  }

  function schedulePlannerUpdate(mode = PLANNER_MODES.ironhide, force = false) {
    const dom = plannerDom(mode);
    const runtime = plannerRuntime[mode.key];
    if (!dom.body) return;
    if (state.view !== mode.view) {
      window.clearTimeout(runtime.timer);
      runtime.runId += 1;
      return;
    }
    const full = isFullSelection();
    if (dom.refreshBtn) dom.refreshBtn.disabled = !full;
    if (!full) {
      window.clearTimeout(runtime.timer);
      runtime.runId += 1;
      delete dom.body.dataset.planKey;
      renderPlannerWaiting(mode);
      renderPlannerBallControls(mode, null);
      return;
    }

    const key = plannerKey(mode);
    if (!force && plannerCache.has(key)) {
      window.clearTimeout(runtime.timer);
      runtime.runId += 1;
      const suite = plannerCache.get(key);
      const ballCount = plannerBallCount(mode);
      dom.body.innerHTML = ironhidePlanHTML(suite.plans.get(ballCount), suite, mode);
      dom.body.dataset.planKey = key;
      dom.body.dataset.ballCount = String(ballCount);
      renderPlannerBallControls(mode, suite);
      return;
    }

    delete dom.body.dataset.planKey;
    renderPlannerBallControls(mode, null);
    renderPlannerLoading(mode);
    const runId = ++runtime.runId;
    window.clearTimeout(runtime.timer);
    runtime.timer = window.setTimeout(() => {
      if (runId !== runtime.runId) return;
      try {
        const suite = solveIronhideSuite(mode);
        plannerCache.set(key, suite);
        if (runId === runtime.runId) {
          const ballCount = plannerBallCount(mode);
          dom.body.innerHTML = ironhidePlanHTML(suite.plans.get(ballCount), suite, mode);
          dom.body.dataset.planKey = key;
          dom.body.dataset.ballCount = String(ballCount);
          renderPlannerBallControls(mode, suite);
        }
      } catch (error) {
        console.error(error);
        if (runId === runtime.runId) {
          renderPlannerError(mode, error && error.message ? error.message : '求解失败');
        }
      }
    }, 80);
  }

  // ---------------------------------------------------------------------------
  // Six-slot expectation chart
  // ---------------------------------------------------------------------------
  function mechanicalRankingInfo() {
    if (!PROBABILITY_DATA || !PROBABILITY_DATA.variants) return null;
    const variant = PROBABILITY_DATA.variants['0-0']
      || Object.values(PROBABILITY_DATA.variants)[0]
      || null;
    if (!variant) return null;
    return {
      team: 'ironhide',
      label: '机械队榜',
      data: PROBABILITY_DATA,
      records: variant.records,
      chosenCount: 6,
      summaryBadge: '其余六人合计 600%',
      carryLabel: variant.carryLabel,
      scriptName: 'compute_ironhide_probability.mjs',
      switchNote: '机械队：单球 + 5 件转职装备（旧口径）',
      sourceLine: `全 <strong>${Number(PROBABILITY_DATA.source.banConfigurations).toLocaleString('zh-CN')}</strong> 个合法 5+5 ban 位组合等权统计；每个 ban 位下按改版前的单球、5 件转职装备口径求最优六人（尚未纳入备选栏、成本阈值与聚合转职）。本页使用携带开关全关口径：<strong>${escapeHTML(variant.carryLabel)}</strong>，塞雷娅同样不强制。不受规划器开关与左侧当前 ban 位选择影响。`,
      method: '每个 ban 位选 6 人；其余六人概率合计 600%。携带开关全关只表示不强制携带，华法琳、帕拉斯、塞雷娅仍在候选池中，可由求解器自然选中。若同一最优解内有盟约组合完全相同的可用干员，按可互换人数均分该席位；概率越高越靠上。',
    };
  }

  function manualRankingInfo() {
    if (!MANUAL_PROBABILITY_DATA || !Array.isArray(MANUAL_PROBABILITY_DATA.records)) return null;
    return {
      team: 'manual',
      label: '人工队榜',
      data: MANUAL_PROBABILITY_DATA,
      records: MANUAL_PROBABILITY_DATA.records,
      chosenCount: 7,
      summaryBadge: '其余七人合计 700%',
      carryLabel: MANUAL_PROBABILITY_DATA.planner?.carryLabel || '华法琳 关 / 阿米娅 关 / 凛御银灰 关',
      scriptName: 'compute_manual_probability.mjs',
      switchNote: '人工队：0 球 · 7 人 · 任意盟约占位分摊',
      sourceLine: `全 <strong>${Number(MANUAL_PROBABILITY_DATA.source.banConfigurations).toLocaleString('zh-CN')}</strong> 个合法 5+5 ban 位组合等权统计；每个 ban 位下按人工队 0 球、无转职装备、不设成本阈值口径求最优七人，只计干员自身盟约（不启用暴躁铁皮策略）。本页使用携带开关全关口径：<strong>${escapeHTML(MANUAL_PROBABILITY_DATA.planner?.carryLabel || '华法琳 关 / 阿米娅 关 / 凛御银灰 关')}</strong>。不受规划器开关与左侧当前 ban 位选择影响。`,
      method: '每个 ban 位选 7 人；其余七人概率合计 700%。0 球口径不携带转职装备，也不按干员购入成本筛选，只计干员自身盟约；只补一个盟约的席位，按当前所有可用该盟约干员分摊，其余席位按相同盟约组合的可用干员均分。概率越高越靠上。',
    };
  }

  function rankingInfoFor(team) {
    return team === 'manual' ? manualRankingInfo() : mechanicalRankingInfo();
  }

  function probabilityTeamSwitchHTML(team) {
    return `
      <div class="probability-team-bar">
        <div class="probability-team-switch" role="tablist" aria-label="排行榜队伍">
          ${RANKING_TEAMS.map((key) => `
            <button class="probability-team-btn${key === team ? ' is-active' : ''}" type="button" role="tab" aria-selected="${key === team ? 'true' : 'false'}" data-probability-team="${key}">${key === 'manual' ? '人工队榜' : '机械队榜'}</button>
          `).join('')}
        </div>
        <span class="probability-team-note">${team === 'manual'
          ? '0 球 · 7 人 · 任意盟约占位分摊'
          : '单球 + 5 件转职装备（旧口径）'}</span>
      </div>
    `;
  }

  function probabilityPercent(probability) {
    const percent = probability * 100;
    const text = percent > 0 && percent < 0.01 ? '<0.01%' : `${percent.toFixed(2)}%`;
    return { percent, text };
  }

  function renderProbabilityView() {
    const container = els.probabilityContent;
    if (!container) return;
    const team = RANKING_TEAMS.includes(state.rankingTeam) ? state.rankingTeam : 'ironhide';
    const info = rankingInfoFor(team);
    const teamSwitch = probabilityTeamSwitchHTML(team);
    if (!info) {
      container.innerHTML = `${teamSwitch}
        <div class="planner-state is-error">
          <span class="planner-state-mark" aria-hidden="true">×</span>
          <div>
            <strong>${team === 'manual' ? '人工队' : '机械队'}指数排行榜数据尚未生成</strong>
            <p>请先运行 ${team === 'manual' ? 'compute_manual_probability.mjs' : 'compute_ironhide_probability.mjs'}，再重新构建模拟器。</p>
          </div>
        </div>
      `;
      return;
    }

    const rankingRecords = [
      { name: IRONHIDE_KING_NAME, probability: 1 },
      ...info.records.filter((record) => record.name !== IRONHIDE_KING_NAME),
    ].sort((a, b) => (
      b.probability - a.probability
      || (a.name === IRONHIDE_KING_NAME ? -1 : 0) - (b.name === IRONHIDE_KING_NAME ? -1 : 0)
      || (DATA.operators.findIndex((op) => op.name === a.name) - DATA.operators.findIndex((op) => op.name === b.name))
    ));
    const rows = rankingRecords.map((record) => {
      const { percent, text } = probabilityPercent(record.probability);
      const avatar = AVATARS[record.name];
      const icon = avatar
        ? `<img class="probability-icon" src="${avatar}" alt="" decoding="async" draggable="false">`
        : `<span class="probability-initial" aria-hidden="true">${escapeHTML(initialOf(record.name))}</span>`;
      const barWidth = Math.max(0, Math.min(100, percent)).toFixed(3);
      return `
        <div class="probability-row">
          <div class="probability-op" title="${escapeHTML(record.name)}">
            ${icon}
            <span class="probability-name">${escapeHTML(record.name)}</span>
          </div>
          <div class="probability-track" role="img" aria-label="${escapeHTML(record.name)} ${text}">
            <span class="probability-fill" style="width:${barWidth}%"></span>
          </div>
          <span class="probability-value">${text}</span>
        </div>
      `;
    }).join('');

    const generatedAt = (info.data.generatedAt || '').slice(0, 10);
    container.innerHTML = `
      ${teamSwitch}
      <div class="ironhide-head probability-head">
        <div class="ironhide-heading">
          <p class="ironhide-sub">${info.sourceLine}</p>
        </div>
        <div class="ironhide-tools">
          <span class="ironhide-mode">${info.summaryBadge}</span>
          <span class="ironhide-mode">${rankingRecords.length} 名干员上榜</span>
          ${generatedAt ? `<span class="ironhide-mode">统计：${escapeHTML(generatedAt)}</span>` : ''}
        </div>
      </div>
      <p class="probability-method">${info.method}</p>
      <div class="probability-scale-row" aria-hidden="true">
        <span class="probability-axis-label">干员</span>
        <div class="probability-ticks">
          <span>0%</span><span>20%</span><span>40%</span><span>60%</span><span>80%</span><span>100%</span>
        </div>
        <span aria-hidden="true"></span>
      </div>
      <div class="probability-chart">${rows}</div>
    `;
  }

  // ---------------------------------------------------------------------------
  // UI update
  // ---------------------------------------------------------------------------
  function updateMeter(element, count) {
    if (!element) return;
    Array.from(element.children).forEach((pip, index) => {
      pip.classList.toggle('is-on', index < count);
    });
  }

  function updateTabUI() {
    for (const button of tabButtons) {
      const active = button.dataset.tab === state.tab;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', active ? 'true' : 'false');
    }
  }

  function updateResultViewUI() {
    const isMatrix = state.view === 'matrix';
    if (els.tabsBar) els.tabsBar.hidden = !isMatrix;
    if (els.resultsBody) els.resultsBody.hidden = !isMatrix;
    if (els.ironhideView) els.ironhideView.hidden = state.view !== 'ironhide';
    if (els.manualView) els.manualView.hidden = state.view !== 'manual';
    if (els.probabilityView) els.probabilityView.hidden = state.view !== 'probability';
    for (const button of viewButtons) {
      const active = button.dataset.resultView === state.view;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    if (state.view === 'probability') renderProbabilityView();
  }

  function updateUI() {
    computeAnalysis();
    const full = isFullSelection();
    const activeCoreCount = MAJOR.length - state.core.size;
    const activeMinorCount = MINOR.length - state.minor.size;

    for (const button of document.querySelectorAll('.covenant-chip')) {
      const kind = button.dataset.kind;
      const name = button.dataset.name;
      const set = kind === 'core' ? state.core : state.minor;
      const selected = set.has(name);
      const lockedByRule = button.disabled;
      const blocked = !selected && !lockedByRule && set.size >= (kind === 'core' ? CORE_LIMIT : MINOR_LIMIT);
      button.classList.toggle('is-selected', selected);
      button.classList.toggle('is-blocked', blocked);
      button.setAttribute('aria-pressed', selected ? 'true' : 'false');
      button.classList.toggle('is-fixed', kind === 'minor' && FIXED_MINORS.has(name));
    }

    els.coreCount.textContent = String(state.core.size);
    els.minorCount.textContent = String(state.minor.size);
    updateMeter(els.coreMeter, state.core.size);
    updateMeter(els.minorMeter, state.minor.size);

    els.selectionStatus.classList.toggle('is-ready', full);
    els.selectionStatus.innerHTML = `<i></i>${full ? '5+5 已就绪' : '未选满'}`;

    els.statCore.textContent = String(activeCoreCount);
    els.statMinor.textContent = String(activeMinorCount);
    els.statAvailable.textContent = String(analysis.available.length);
    els.statBanned.textContent = String(analysis.banned.length);

    els.randomFillBtn.disabled = full;
    els.clearBtn.disabled = state.core.size === 0 && state.minor.size === 0;

    els.tabCountActive.textContent = String(activeCoreCount + activeMinorCount);
    els.tabCountAll.textContent = String(ALL_COVENANTS.length);
    els.tabCountAvailable.textContent = String(analysis.available.length);
    els.tabCountDisabled.textContent = String(analysis.banned.length);

    updateTabUI();
    updateResultViewUI();
    for (const mode of PLANNER_MODE_LIST) updatePlannerCarryUI(mode);
    els.resultsBody.innerHTML = renderResults();
    for (const mode of PLANNER_MODE_LIST) schedulePlannerUpdate(mode);
  }

  // ---------------------------------------------------------------------------
  // Events & boot
  // ---------------------------------------------------------------------------
  function bindEvents() {
    for (const [container, kind] of [[els.coreChips, 'core'], [els.minorChips, 'minor']]) {
      container.addEventListener('click', (event) => {
        const button = event.target.closest('.covenant-chip');
        if (!button || button.disabled) return;
        toggleCovenant(kind, button.dataset.name);
      });
    }

    for (const button of tabButtons) {
      button.addEventListener('click', () => {
        const tab = button.dataset.tab;
        if (!TABS.includes(tab) || tab === state.tab) return;
        state.tab = tab;
        saveState();
        updateUI();
      });
    }

    for (const button of viewButtons) {
      button.addEventListener('click', () => {
        const view = button.dataset.resultView;
        if (!RESULT_VIEWS.includes(view) || view === state.view) return;
        state.view = view;
        saveState();
        updateUI();
      });
    }

    els.randomAllBtn.addEventListener('click', () => {
      randomizeAll(false);
      persistAndRender();
      toast('已随机生成 5 + 5 禁用位', 'ok');
    });

    els.randomFillBtn.addEventListener('click', () => {
      if (isFullSelection()) return;
      fillRandom();
      persistAndRender();
      toast('已补齐剩余的禁用位', 'ok');
    });

    els.clearBtn.addEventListener('click', () => {
      if (state.core.size === 0 && state.minor.size === 0) return;
      state.core.clear();
      state.minor.clear();
      persistAndRender();
    });

    els.rulesOpenBtn.addEventListener('click', () => {
      if (typeof els.rulesDialog.showModal === 'function') {
        els.rulesDialog.showModal();
      } else {
        els.rulesDialog.setAttribute('open', '');
      }
    });

    els.rulesCloseBtn.addEventListener('click', () => {
      if (typeof els.rulesDialog.close === 'function') els.rulesDialog.close();
      else els.rulesDialog.removeAttribute('open');
    });

    els.rulesDialog.addEventListener('click', (event) => {
      if (event.target === els.rulesDialog) {
        if (typeof els.rulesDialog.close === 'function') els.rulesDialog.close();
        else els.rulesDialog.removeAttribute('open');
      }
    });

    if (els.probabilityView) {
      els.probabilityView.addEventListener('click', (event) => {
        const button = event.target.closest('[data-probability-team]');
        if (!button) return;
        const team = button.dataset.probabilityTeam;
        if (!RANKING_TEAMS.includes(team) || team === state.rankingTeam) return;
        state.rankingTeam = team;
        saveState();
        renderProbabilityView();
      });
    }

    for (const mode of PLANNER_MODE_LIST) {
      const dom = plannerDom(mode);
      if (dom.refreshBtn) {
        dom.refreshBtn.addEventListener('click', () => {
          if (!isFullSelection()) return;
          schedulePlannerUpdate(mode, true);
        });
      }

      if (dom.carries) {
        dom.carries.addEventListener('click', (event) => {
          const button = event.target.closest('.planner-carry-toggle');
          if (!button || button.disabled) return;
          const name = button.dataset.carry;
          if (!plannerCarryAvailable(mode, name)) return;
          const carry = plannerCarryState(mode);
          carry[name] = !carry[name];
          saveState();
          updateUI();
        });
      }

      if (dom.balls) {
        dom.balls.addEventListener('click', (event) => {
          const apply = event.target.closest('[data-ball-apply]');
          if (apply) {
            const suite = plannerCache.get(plannerKey(mode));
            if (!suite) return;
            setPlannerBallCount(mode, suite.recommendedBalls);
            saveState();
            updateUI();
            return;
          }
          const button = event.target.closest('[data-ball-step]');
          if (!button || button.disabled) return;
          const step = Number(button.dataset.ballStep);
          if (!Number.isFinite(step) || step === 0) return;
          const next = Math.min(mode.maxBalls, Math.max(mode.minBalls, plannerBallCount(mode) + step));
          setPlannerBallCount(mode, next);
          saveState();
          updateUI();
        });
      }

      if (dom.body) {
        dom.body.addEventListener('change', (event) => {
          const checkbox = event.target.closest('.gear-check');
          if (!checkbox) return;
          const itemName = checkbox.dataset.gearKey;
          const copyIndex = Number(checkbox.dataset.gearIndex);
          if (!itemName || !Number.isInteger(copyIndex) || copyIndex < 1) return;
          setGearObtained(mode, itemName, copyIndex, checkbox.checked);
          saveState();
          updateUI();
        });
      }
    }
  }

  function boot() {
    renderChips();
    for (const mode of PLANNER_MODE_LIST) {
      renderPlannerFixed(mode);
      renderPlannerCarryControls(mode);
    }
    const hadSavedState = loadState();
    if (!hadSavedState) {
      randomizeAll(false);
    }
    for (const mode of PLANNER_MODE_LIST) renderPlannerBallControls(mode);
    bindEvents();
    updateUI();

    if (!hadSavedState) {
      window.setTimeout(() => {
        toast('首次打开已随机生成一套 5 + 5 禁用位，可直接改选', 'ok');
      }, 500);
    }
  }

  boot();
})();
