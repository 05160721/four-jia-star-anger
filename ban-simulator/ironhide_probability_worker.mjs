import fs from 'node:fs';
import { parentPort, workerData } from 'node:worker_threads';

const { workerIndex, workerCount, dataPath, solverPath, totalLimit = 0, variantKeys } = workerData;

const solver = new Function(`${fs.readFileSync(solverPath, 'utf8')}\nreturn solver;`)();
const rawData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const OPS = rawData.operators.map((op, index) => ({ ...op, id: index }));
const MAJOR = rawData.categories.major;
const MINOR = rawData.categories.minor;

// This must mirror the planner constants in ban_sim_app.js.
const IRONHIDE_NAME = '“暴躁铁皮”';
const IRONHIDE_KING_NAME = '魔王';
const FIXED_MINORS = new Set(['投资人', '调和', '协防干员', '独行', '绝技']);
const BAN_MINORS = MINOR.filter((name) => !FIXED_MINORS.has(name));
const EXCLUDED_MINORS = new Set(['奇迹', '远见', '投资人', '独行', '绝技']);
const COUNTED_MINORS = MINOR.filter((name) => !EXCLUDED_MINORS.has(name));
const DYNAMIC_MINORS = COUNTED_MINORS.filter((name) => name !== '调和');
const TARGETS = [...MAJOR, ...DYNAMIC_MINORS];
const TARGET_INDEX = new Map(TARGETS.map((name, index) => [name, index]));
const TRANSFERS = [...MAJOR, '精准', '迅捷', '灵巧', '奥术'];
const CARRY_NAMES = ['华法琳', '帕拉斯'];
const CARRY_OPS = CARRY_NAMES.map((name) => OPS.find((op) => op.name === name));

// Switch combinations for the two planner carry switches, in display order.
const ALL_VARIANTS = [
  { key: '1-1', switches: [true, true] },
  { key: '1-0', switches: [true, false] },
  { key: '0-1', switches: [false, true] },
  { key: '0-0', switches: [false, false] },
];
const VARIANTS = variantKeys?.length
  ? ALL_VARIANTS.filter((variant) => variantKeys.includes(variant.key))
  : ALL_VARIANTS;

const coreMasks = MAJOR.map((_, index) => 1 << index);
const minorMasks = BAN_MINORS.map((_, index) => 1 << index);
const coreIndex = new Map(MAJOR.map((name, index) => [name, index]));
const banMinorIndex = new Map(BAN_MINORS.map((name, index) => [name, index]));

function relevant(op) {
  return [...op.major, ...op.minor].filter((name) => TARGET_INDEX.has(name));
}

function toMask(names, indexMap) {
  let mask = 0;
  for (const name of names) {
    const index = indexMap.get(name);
    if (index !== undefined) mask |= 1 << index;
  }
  return mask;
}

const prepared = OPS.map((op) => {
  const rel = relevant(op);
  return {
    op,
    name: op.name,
    id: op.id,
    majorMask: toMask(op.major, coreIndex),
    minorMask: toMask(op.minor, banMinorIndex),
    hasUnbannableMinor: op.minor.some((name) => !banMinorIndex.has(name)),
    relevant: rel,
    relevantTargetIndices: rel.map((name) => TARGET_INDEX.get(name)),
    isCoreBearing: op.major.length > 0,
    isCandidate: op.name !== IRONHIDE_NAME
      && op.name !== IRONHIDE_KING_NAME
      && rel.length > 0,
  };
});

const candidates = prepared.filter((item) => item.isCandidate);
const candidateIndexByOpId = new Map(candidates.map((item, index) => [item.id, index]));
const carryCandidates = CARRY_NAMES.map((name) => candidates.find((item) => item.name === name) || null);
const carryById = CARRY_OPS.map((op) => prepared[op.id]);

const signatureKey = (item) => [...item.relevant].sort().join('\u0001');
const signatureGroups = [];
const signatureIndexById = new Map();
const signatureIndexByKey = new Map();
for (const item of candidates) {
  const key = signatureKey(item);
  let sigIndex = signatureIndexByKey.get(key);
  if (sigIndex === undefined) {
    sigIndex = signatureGroups.length;
    signatureIndexByKey.set(key, sigIndex);
    signatureGroups.push({ key, members: [] });
  }
  signatureGroups[sigIndex].members.push(item);
  signatureIndexById.set(item.id, sigIndex);
}

// The prebuilt x objects are cloned for each solve; their property order mirrors the planner.
const xBase = candidates.map((item) => {
  const variable = { ops: 1 };
  for (const targetIndex of item.relevantTargetIndices) variable[`t${targetIndex}`] = 1;
  return variable;
});

const yVariables = TRANSFERS.map((name, i) => {
  const variable = { transfers: 1 };
  if (TARGET_INDEX.has(name)) variable[`t${TARGET_INDEX.get(name)}`] = 1;
  return [`y${i}`, variable];
});

const zVariables = TARGETS.map((name, index) => [
  `z${index}`,
  {
    [`t${index}`]: -2,
    score: 1000 + (name === '灵巧' ? 100 : 0) + (MAJOR.includes(name) ? 5 : 0),
  },
]);

function isBanned(item, coreBanMask, minorBanMask) {
  if (item.isCoreBearing) {
    return (item.majorMask & coreBanMask) === item.majorMask;
  }
  if (item.hasUnbannableMinor) return false;
  return (item.minorMask & minorBanMask) === item.minorMask;
}

function makeCombinationMasks(masks, size) {
  const output = [];
  const current = [];
  function walk(start) {
    if (current.length === size) {
      let mask = 0;
      for (const index of current) mask |= masks[index];
      output.push(mask);
      return;
    }
    for (let index = start; index < masks.length; index += 1) {
      current.push(index);
      walk(index + 1);
      current.pop();
    }
  }
  walk(0);
  return output;
}

const CORE_COMBOS = makeCombinationMasks(coreMasks, 5);
const MINOR_COMBOS = makeCombinationMasks(minorMasks, 5);
const TOTAL_COMBINATIONS = CORE_COMBOS.length * MINOR_COMBOS.length;
const limit = totalLimit > 0 ? Math.min(totalLimit, TOTAL_COMBINATIONS) : TOTAL_COMBINATIONS;

const rawCounts = VARIANTS.map(() => new Float64Array(OPS.length));
const fairCounts = VARIANTS.map(() => new Float64Array(OPS.length));
let processed = 0;
let solvedModels = 0;

// Per-config reusable arrays, to avoid allocating inside the 116k loop.
const availableCandidateFlags = new Uint8Array(candidates.length);

function buildAndSolve(availableCandidateIndexes, forcedNames) {
  const constraints = { ops: { equal: 6 }, transfers: { equal: 5 } };
  for (let index = 0; index < TARGETS.length; index += 1) {
    constraints[`t${index}`] = { min: TARGETS[index] === '协防干员' ? -1 : 0 };
  }

  const forcedConstraintByIndex = new Map();
  for (let i = 0; i < CARRY_NAMES.length; i += 1) {
    const name = CARRY_NAMES[i];
    if (!forcedNames.includes(name)) continue;
    const candidate = carryCandidates[i];
    if (!candidate) continue;
    const candidatePosition = candidateIndexByOpId.get(candidate.id);
    if (candidatePosition === undefined || !availableCandidateFlags[candidatePosition]) continue;
    const key = `carry_${i}`;
    constraints[key] = { equal: 1 };
    forcedConstraintByIndex.set(candidatePosition, key);
  }

  const variables = {};
  const binaries = {};
  const variableToOpId = [];
  for (let x = 0; x < availableCandidateIndexes.length; x += 1) {
    const candidatePosition = availableCandidateIndexes[x];
    const item = candidates[candidatePosition];
    const variable = { ...xBase[candidatePosition] };
    const forcedKey = forcedConstraintByIndex.get(candidatePosition);
    if (forcedKey) variable[forcedKey] = 1;
    variables[`x${x}`] = variable;
    binaries[`x${x}`] = 1;
    variableToOpId.push(item.id);
  }
  for (const [name, variable] of yVariables) {
    variables[name] = { ...variable };
    binaries[name] = 1;
  }
  for (const [name, variable] of zVariables) {
    variables[name] = { ...variable };
    binaries[name] = 1;
  }

  const model = {
    optimize: 'score',
    opType: 'max',
    constraints,
    variables,
    binaries,
    timeout: 30000,
  };
  const result = solver.Solve(model);
  if (!result.feasible) throw new Error('infeasible planner model');

  const selected = [];
  for (let x = 0; x < variableToOpId.length; x += 1) {
    if (Number(result[`x${x}`]) > 0.5) selected.push(prepared[variableToOpId[x]]);
  }
  if (selected.length !== 6) throw new Error(`expected 6 operators, got ${selected.length}`);
  solvedModels += 1;
  return selected;
}

function addSelectionToVariant(variantIndex, selected, forcedNames) {
  const forcedSet = new Set();
  for (const name of forcedNames) {
    const item = candidates.find((candidate) => candidate.name === name);
    if (item) forcedSet.add(item.id);
  }

  for (const item of selected) {
    rawCounts[variantIndex][item.id] += 1;
  }

  const selectedBySignature = new Map();
  for (const item of selected) {
    const sigIndex = signatureIndexById.get(item.id);
    selectedBySignature.set(sigIndex, (selectedBySignature.get(sigIndex) || 0) + 1);
  }

  for (const [sigIndex, selectedCount] of selectedBySignature) {
    const group = signatureGroups[sigIndex];
    let availableCount = 0;
    let availableForcedCount = 0;
    for (const member of group.members) {
      const candidatePosition = candidateIndexByOpId.get(member.id);
      if (!availableCandidateFlags[candidatePosition]) continue;
      availableCount += 1;
      if (forcedSet.has(member.id)) availableForcedCount += 1;
    }

    for (const member of group.members) {
      const candidatePosition = candidateIndexByOpId.get(member.id);
      if (!availableCandidateFlags[candidatePosition]) continue;
      if (forcedSet.has(member.id)) {
        fairCounts[variantIndex][member.id] += 1;
      }
    }

    const remainingSlots = selectedCount - availableForcedCount;
    const remainingAvailable = availableCount - availableForcedCount;
    if (remainingSlots > 0 && remainingAvailable > 0) {
      const share = remainingSlots / remainingAvailable;
      for (const member of group.members) {
        const candidatePosition = candidateIndexByOpId.get(member.id);
        if (!availableCandidateFlags[candidatePosition]) continue;
        if (forcedSet.has(member.id)) continue;
        fairCounts[variantIndex][member.id] += share;
      }
    }
  }
}

function processConfig(coreBanMask, minorBanMask) {
  const availableCandidateIndexes = [];
  for (let candidatePosition = 0; candidatePosition < candidates.length; candidatePosition += 1) {
    const item = candidates[candidatePosition];
    const available = !isBanned(item, coreBanMask, minorBanMask);
    availableCandidateFlags[candidatePosition] = available ? 1 : 0;
    if (available) availableCandidateIndexes.push(candidatePosition);
  }

  const carryAvailability = carryById.map((item) => item && !isBanned(item, coreBanMask, minorBanMask));
  const variantGroups = new Map();
  for (let variantIndex = 0; variantIndex < VARIANTS.length; variantIndex += 1) {
    const forcedNames = VARIANTS[variantIndex].switches
      .map((switchedOn, carryIndex) => (switchedOn && carryAvailability[carryIndex] ? CARRY_NAMES[carryIndex] : null))
      .filter(Boolean);
    const key = forcedNames.join('|');
    if (!variantGroups.has(key)) variantGroups.set(key, { forcedNames, variantIndexes: [] });
    variantGroups.get(key).variantIndexes.push(variantIndex);
  }

  for (const group of variantGroups.values()) {
    const selected = buildAndSolve(availableCandidateIndexes, group.forcedNames);
    for (const variantIndex of group.variantIndexes) {
      addSelectionToVariant(variantIndex, selected, group.forcedNames);
    }
  }
  processed += 1;
}

let linearIndex = 0;
for (const coreBanMask of CORE_COMBOS) {
  for (const minorBanMask of MINOR_COMBOS) {
    if (linearIndex >= limit) break;
    if (linearIndex % workerCount === workerIndex) processConfig(coreBanMask, minorBanMask);
    linearIndex += 1;
  }
  if (linearIndex >= limit) break;
}

parentPort.postMessage({
  workerIndex,
  processed,
  solvedModels,
  rawCounts: rawCounts.map((array) => Array.from(array)),
  fairCounts: fairCounts.map((array) => Array.from(array)),
});
