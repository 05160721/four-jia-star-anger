import fs from 'node:fs';
import { parentPort, workerData } from 'node:worker_threads';

const { workerIndex, workerCount, dataPath, solverPath, totalLimit = 0 } = workerData;

const solver = new Function(`${fs.readFileSync(solverPath, 'utf8')}\nreturn solver;`)();
const rawData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const OPS = rawData.operators.map((op, index) => ({ ...op, id: index }));
const MAJOR = rawData.categories.major;
const MINOR = rawData.categories.minor;
const ACTIVATION = rawData.activation;

// This must mirror the artificial-team planner constants in ban_sim_app.js.
const IRONHIDE_NAME = '“暴躁铁皮”';
const IRONHIDE_KING_NAME = '魔王';
const MANUAL_CARRY_NAMES = ['华法琳', '阿米娅(医疗)', '凛御银灰'];
const FIXED_MINORS = new Set(['投资人', '调和', '协防干员', '独行', '绝技']);
const EXCLUDED_MINORS = new Set(['奇迹', '远见', '投资人', '独行', '绝技']);
const BAN_MINORS = MINOR.filter((name) => !FIXED_MINORS.has(name));
const COUNTED_MINORS = MINOR.filter((name) => !EXCLUDED_MINORS.has(name));
const DYNAMIC_MINORS = COUNTED_MINORS.filter((name) => name !== '调和');
const TARGETS = [...MAJOR, ...DYNAMIC_MINORS];
const TARGET_INDEX = new Map(TARGETS.map((name, index) => [name, index]));
// The artificial planner has no Ironhide base assist, so every scored target
// needs two operator contributions (core targets still get the king's +1).
const TARGET_NEED = TARGETS.map((name) => (
  MAJOR.includes(name) ? 2 : Math.max(0, (ACTIVATION[name] || 2) - 0)
));
const TARGET_THRESHOLD = TARGETS.map((name) => ACTIVATION[name] || (MAJOR.includes(name) ? 3 : 2));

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
    majorCount: op.major.length,
    bannableMinorMask: toMask(op.minor, banMinorIndex),
    minorCount: op.minor.length,
    hasUnbannableMinor: op.minor.some((name) => !banMinorIndex.has(name)),
    relevant: rel,
    relevantTargetIndices: rel.map((name) => TARGET_INDEX.get(name)),
    isCandidate: op.name !== IRONHIDE_NAME
      && op.name !== IRONHIDE_KING_NAME
      && (rel.length > 0 || MANUAL_CARRY_NAMES.includes(op.name)),
  };
});

const candidates = prepared.filter((item) => item.isCandidate);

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

const candidatesByTarget = TARGETS.map(() => []);
for (const item of candidates) {
  for (const targetIndex of item.relevantTargetIndices) {
    candidatesByTarget[targetIndex].push(item);
  }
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

const rawCounts = new Float64Array(OPS.length);
const fairCounts = new Float64Array(OPS.length);
let processed = 0;
let solvedModels = 0;

// Per-config reusable arrays, to avoid allocating inside the 116k loop.
const availableCandidateFlags = new Uint8Array(candidates.length);

function isBanned(item, coreBanMask, minorBanMask) {
  if (item.majorCount > 0) {
    return (item.majorMask & coreBanMask) === item.majorMask;
  }
  if (item.minorCount > 0) {
    if (item.hasUnbannableMinor) return false;
    return (item.bannableMinorMask & minorBanMask) === item.bannableMinorMask;
  }
  return false;
}

function buildAndSolve(availableCandidateIndexes) {
  const constraints = { ops: { equal: 7 } };
  for (let index = 0; index < TARGETS.length; index += 1) {
    constraints[`t${index}`] = { min: 0 };
  }

  const variables = {};
  const binaries = {};
  const variableToCandidate = [];
  for (let x = 0; x < availableCandidateIndexes.length; x += 1) {
    const candidatePosition = availableCandidateIndexes[x];
    const item = candidates[candidatePosition];
    const variable = { ops: 1 };
    for (const targetIndex of item.relevantTargetIndices) variable[`t${targetIndex}`] = 1;
    variables[`x${x}`] = variable;
    binaries[`x${x}`] = 1;
    variableToCandidate.push(candidatePosition);
  }
  for (let index = 0; index < TARGETS.length; index += 1) {
    variables[`z${index}`] = {
      [`t${index}`]: -TARGET_NEED[index],
      score: 1000
        + (TARGETS[index] === '灵巧' ? 100 : 0)
        + (MAJOR.includes(TARGETS[index]) ? 5 : 0),
    };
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
  const result = solver.Solve(model);
  if (!result.feasible) throw new Error('infeasible artificial planner model');

  const selected = [];
  for (let x = 0; x < variableToCandidate.length; x += 1) {
    if (Number(result[`x${x}`]) > 0.5) selected.push(candidates[variableToCandidate[x]]);
  }
  if (selected.length !== 7) throw new Error(`expected 7 operators, got ${selected.length}`);
  solvedModels += 1;
  return selected;
}

// Assign candidate marginals for the seven lineup seats. A seat whose only
// necessary contribution is one covenant becomes an "anyone with this
// covenant" seat; all other seats keep exact-signature interchangeability.
function roleMarginalsForSelection(selected) {
  const targetSetBySelected = selected.map((item) => item.relevantTargetIndices.slice());
  const wildcardTargetBySelected = new Array(selected.length).fill(-1);

  function countLit(targetSets) {
    const contributions = new Int16Array(TARGETS.length);
    for (const targetIndices of targetSets) {
      for (const targetIndex of targetIndices) contributions[targetIndex] += 1;
    }
    return {
      contributions,
      lit: Uint8Array.from(contributions, (count, index) => (count >= TARGET_NEED[index] ? 1 : 0)),
    };
  }

  let state = countLit(targetSetBySelected);
  for (let selectedIndex = 0; selectedIndex < selected.length; selectedIndex += 1) {
    const currentTargetSet = targetSetBySelected[selectedIndex];
    const essential = [];
    for (const targetIndex of currentTargetSet) {
      if (state.lit[targetIndex] && state.contributions[targetIndex] - 1 < TARGET_NEED[targetIndex]) {
        essential.push(targetIndex);
      }
    }
    if (essential.length !== 1) continue;
    const target = essential[0];
    const trialSets = targetSetBySelected.slice();
    trialSets[selectedIndex] = [target];
    const trial = countLit(trialSets);
    if (trial.lit.join('') !== state.lit.join('')) continue;
    targetSetBySelected[selectedIndex] = [target];
    wildcardTargetBySelected[selectedIndex] = target;
    state = trial;
  }

  const rolesByKey = new Map();
  for (let selectedIndex = 0; selectedIndex < selected.length; selectedIndex += 1) {
    const item = selected[selectedIndex];
    const wildcardTarget = wildcardTargetBySelected[selectedIndex];
    let key;
    let role;
    if (wildcardTarget >= 0) {
      key = `T${wildcardTarget}`;
      role = { type: 'target', targetIndex: wildcardTarget };
    } else {
      const sigIndex = signatureIndexById.get(item.id);
      key = `S${sigIndex}`;
      role = { type: 'signature', sigIndex };
    }
    const existing = rolesByKey.get(key);
    if (existing) existing.capacity += 1;
    else rolesByKey.set(key, { ...role, capacity: 1 });
  }

  return [...rolesByKey.values()];
}

function addRoleMarginals(roles) {
  const q = roles.length;
  const capacities = roles.map((role) => role.capacity);
  const stride = new Array(q);
  let stateCount = 1;
  for (let j = 0; j < q; j += 1) {
    stride[j] = stateCount;
    stateCount *= capacities[j] + 1;
  }
  let finalState = 0;
  for (let j = 0; j < q; j += 1) finalState += capacities[j] * stride[j];

  const nextState = roles.map((_, j) => {
    const next = new Int32Array(stateCount).fill(-1);
    for (let s = 0; s < stateCount; s += 1) {
      const digit = Math.floor(s / stride[j]) % (capacities[j] + 1);
      if (digit < capacities[j]) next[s] = s + stride[j];
    }
    return next;
  });

  const roleCandidates = [];
  for (let candidatePosition = 0; candidatePosition < candidates.length; candidatePosition += 1) {
    if (!availableCandidateFlags[candidatePosition]) continue;
    const item = candidates[candidatePosition];
    const options = [];
    for (let j = 0; j < roles.length; j += 1) {
      const role = roles[j];
      if (role.type === 'target') {
        if (item.relevantTargetIndices.includes(role.targetIndex)) options.push(j);
      } else if (signatureIndexById.get(item.id) === role.sigIndex) {
        options.push(j);
      }
    }
    if (options.length) roleCandidates.push({ opId: item.id, options });
  }

  const assignableCounts = new Array(q).fill(0);
  let allDisjoint = true;
  for (const candidate of roleCandidates) {
    if (candidate.options.length > 1) allDisjoint = false;
    for (const j of candidate.options) assignableCounts[j] += 1;
  }
  if (allDisjoint) {
    for (let j = 0; j < q; j += 1) {
      const share = capacities[j] / assignableCounts[j];
      if (!Number.isFinite(share)) throw new Error('role pool has no eligible candidates');
      const role = roles[j];
      for (const candidate of roleCandidates) {
        if (!candidate.options.includes(j)) continue;
        // Each candidate has exactly one option in this branch.
        fairCounts[candidate.opId] += share;
      }
    }
    return;
  }

  const m = roleCandidates.length;
  const backward = new Float64Array((m + 1) * stateCount);
  backward[m * stateCount + finalState] = 1;
  for (let i = m - 1; i >= 0; i -= 1) {
    const options = roleCandidates[i].options;
    const rowNext = (i + 1) * stateCount;
    const row = i * stateCount;
    for (let s = 0; s < stateCount; s += 1) {
      let value = backward[rowNext + s];
      for (const j of options) {
        const ns = nextState[j][s];
        if (ns >= 0) value += backward[rowNext + ns];
      }
      backward[row + s] = value;
    }
  }

  const total = backward[0];
  if (!(total > 0)) throw new Error('role model has no feasible assignment');

  let forward = new Float64Array(stateCount);
  forward[0] = 1;
  for (let i = 0; i < m; i += 1) {
    const candidate = roleCandidates[i];
    const rowNext = (i + 1) * stateCount;
    let usedAssignments = 0;
    for (let s = 0; s < stateCount; s += 1) {
      const value = forward[s];
      if (value === 0) continue;
      for (const j of candidate.options) {
        const ns = nextState[j][s];
        if (ns >= 0) usedAssignments += value * backward[rowNext + ns];
      }
    }
    if (usedAssignments > 0) {
      fairCounts[candidate.opId] += usedAssignments / total;
    }

    const nextForward = new Float64Array(stateCount);
    for (let s = 0; s < stateCount; s += 1) {
      const value = forward[s];
      if (value === 0) continue;
      nextForward[s] += value;
      for (const j of candidate.options) {
        const ns = nextState[j][s];
        if (ns >= 0) nextForward[ns] += value;
      }
    }
    forward = nextForward;
  }
  if (Math.abs(forward[finalState] - total) > 0.5) {
    throw new Error('role forward/backward state mismatch');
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

  const selected = buildAndSolve(availableCandidateIndexes);
  for (const item of selected) rawCounts[item.id] += 1;
  const roles = roleMarginalsForSelection(selected);
  addRoleMarginals(roles);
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
  rawCounts: Array.from(rawCounts),
  fairCounts: Array.from(fairCounts),
});
