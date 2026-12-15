// Exact expected appearance rates for the seven chosen operators in the
// artificial-team (人工队) planner over every legal 5 core + 5 minor ban combo.
// The artificial ranking is the 0-ball, no-transfer-equipment, all-carry-off
// variant: 魔王 + 7 selected operators, using only the operators' own
// covenants. A seat that only supplies one covenant is shared among every
// available operator carrying that covenant.
//
// Run from the ban-simulator folder:
//   node compute_manual_probability.mjs
// Optional environment variables:
//   PROB_WORKERS=12  worker threads
//   PROB_LIMIT=1000  process only the first N configurations (development)
//   PROB_OUT=...     override the JSON output path
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.resolve(HERE, '..', '卫戍协议规程_全干员盟约.json');
const SOLVER_PATH = path.resolve(HERE, 'js-lp-solver.global.js');
const OUT_PATH = process.env.PROB_OUT
  ? path.resolve(process.env.PROB_OUT)
  : path.resolve(HERE, 'manual-probability-data.json');
const WORKER_URL = new URL('./manual_probability_worker.mjs', import.meta.url);

const rawData = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
const OPERATOR_COUNT = rawData.operators.length;
const CARRY_NAMES = ['华法琳', '阿米娅(医疗)', '凛御银灰'];
const MAJOR = rawData.categories.major;
const MINOR = rawData.categories.minor;
const FIXED_MINORS = new Set(['投资人', '调和', '协防干员', '独行', '绝技']);
const BAN_MINOR_COUNT = MINOR.filter((name) => !FIXED_MINORS.has(name)).length;

function choose(n, k) {
  let result = 1;
  for (let i = 1; i <= k; i += 1) result = (result * (n - k + i)) / i;
  return result;
}

const CORE_COMBOS = choose(MAJOR.length, 5);
const MINOR_COMBOS = choose(BAN_MINOR_COUNT, 5);
const TOTAL_COMBINATIONS = CORE_COMBOS * MINOR_COMBOS;
const workerTotal = Number(process.env.PROB_LIMIT) > 0
  ? Math.min(Number(process.env.PROB_LIMIT), TOTAL_COMBINATIONS)
  : TOTAL_COMBINATIONS;
const workerCount = Math.max(1, Math.min(16, Number(process.env.PROB_WORKERS) || os.cpus().length - 2));
console.log(`artificial ban combinations: ${workerTotal.toLocaleString()} / ${TOTAL_COMBINATIONS.toLocaleString()} | workers: ${workerCount}`);

const fairTotals = new Float64Array(OPERATOR_COUNT);
const rawTotals = new Float64Array(OPERATOR_COUNT);
let totalProcessed = 0;

const startedAt = Date.now();
const workerPromises = [];
for (let workerIndex = 0; workerIndex < workerCount; workerIndex += 1) {
  workerPromises.push(new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_URL, {
      workerData: {
        workerIndex,
        workerCount,
        dataPath: DATA_PATH,
        solverPath: SOLVER_PATH,
        totalLimit: workerTotal,
      },
    });
    worker.on('message', (message) => {
      if (message.error) {
        reject(new Error(`worker ${workerIndex}: ${message.error}`));
        return;
      }
      totalProcessed += message.processed;
      const fair = message.fairCounts;
      const raw = message.rawCounts;
      for (let opIndex = 0; opIndex < OPERATOR_COUNT; opIndex += 1) {
        fairTotals[opIndex] += fair[opIndex];
        rawTotals[opIndex] += raw[opIndex];
      }
      console.log(`worker ${workerIndex} done: ${message.processed.toLocaleString()} configs, ${message.solvedModels.toLocaleString()} solves (${((Date.now() - startedAt) / 1000).toFixed(1)}s)`);
      resolve();
    });
    worker.on('error', reject);
    worker.on('exit', (code) => {
      if (code !== 0) reject(new Error(`worker ${workerIndex} exited with ${code}`));
    });
  }));
}

await Promise.all(workerPromises);
const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
if (totalProcessed !== workerTotal) {
  throw new Error(`processed ${totalProcessed} configs, expected ${workerTotal}`);
}

const records = [];
let fairSum = 0;
let rawSum = 0;
for (let opIndex = 0; opIndex < OPERATOR_COUNT; opIndex += 1) {
  const probability = fairTotals[opIndex] / workerTotal;
  const rawProbability = rawTotals[opIndex] / workerTotal;
  fairSum += probability;
  rawSum += rawProbability;
  if (probability > 0) {
    records.push({
      name: rawData.operators[opIndex].name,
      probability: Number(probability.toFixed(12)),
      rawProbability: Number(rawProbability.toFixed(12)),
    });
  }
}
if (Math.abs(fairSum - 7) > 1e-9) {
  throw new Error(`artificial probability sum ${fairSum}, expected 7`);
}
if (Math.abs(rawSum - 7) > 1e-9) {
  throw new Error(`artificial raw probability sum ${rawSum}, expected 7`);
}

const order = new Map(rawData.operators.map((op, index) => [op.name, index]));
records.sort((a, b) => (
  b.probability - a.probability
  || order.get(a.name) - order.get(b.name)
));

const output = {
  version: 1,
  team: 'manual',
  generatedAt: new Date().toISOString(),
  source: {
    dataFile: '卫戍协议规程_全干员盟约.json',
    operatorCount: OPERATOR_COUNT,
    banConfigurations: workerTotal,
    legalCoreBans: 5,
    legalMinorBans: 5,
    coreCovenants: MAJOR.length,
    bannableMinorCovenants: BAN_MINOR_COUNT,
  },
  planner: {
    fixedOperators: ['魔王'],
    chosenCount: 7,
    ballCount: 0,
    transferEquipmentCount: 0,
    carryNames: CARRY_NAMES,
    carrySwitches: [false, false, false],
    carryLabel: '华法琳 关 / 阿米娅 关 / 凛御银灰 关',
    note: '全部 5+5 ban 位等权；每局由人工队规划器按 0 球、无转职装备口径求最优 7 人。只补一个盟约的席位按所有可用该盟约干员分摊；其余席位按相同盟约组合的可用干员均分。',
  },
  runtimeSeconds: Number(elapsed),
  operatorCount: records.length,
  probabilitySum: fairSum,
  records,
};

fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2), 'utf8');
console.log(`written: ${OUT_PATH}`);
console.log('elapsed:', `${elapsed}s`);
const top = records.slice(0, 12).map((r) => `${r.name} ${(r.probability * 100).toFixed(2)}%`).join(' | ');
console.log(`${records.length} ops | ${top}`);
