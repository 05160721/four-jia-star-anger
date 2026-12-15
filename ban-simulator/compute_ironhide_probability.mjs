// Exact expected appearance rates for the six chosen operators in the
// Ironhide planner over every legal 5 core + 5 minor ban combination.
//
// Run from the ban-simulator folder:
//   node compute_ironhide_probability.mjs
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
  : path.resolve(HERE, 'ironhide-probability-data.json');
const WORKER_URL = new URL('./ironhide_probability_worker.mjs', import.meta.url);

const rawData = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
const OPERATOR_COUNT = rawData.operators.length;
const CARRY_NAMES = ['华法琳', '帕拉斯'];
const ALL_VARIANTS = [
  { key: '1-1', switches: [true, true] },
  { key: '1-0', switches: [true, false] },
  { key: '0-1', switches: [false, true] },
  { key: '0-0', switches: [false, false] },
];
// The ranking UI uses the both-off carry variant only.
// Set PROB_VARIANTS=1-1,1-0,0-1,0-0 to generate all four carry combinations.
const variantKeys = (process.env.PROB_VARIANTS || '0-0')
  .split(',')
  .map((key) => key.trim())
  .filter(Boolean);
const VARIANTS = ALL_VARIANTS.filter((variant) => variantKeys.includes(variant.key));
if (!VARIANTS.length) throw new Error(`no recognized PROB_VARIANTS: ${process.env.PROB_VARIANTS}`);
// Keep the worker's combination count in one place for validation.
const MAJOR = rawData.categories.major;
const MINOR = rawData.categories.minor;
const FIXED_MINORS = new Set(['投资人', '调和', '协防干员', '独行', '绝技']);
const BAN_MINOR_COUNT = MINOR.filter((name) => !FIXED_MINORS.has(name)).length;
const CORE_COMBOS = choose(MAJOR.length, 5);
const MINOR_COMBOS = choose(BAN_MINOR_COUNT, 5);
function choose(n, k) {
  let result = 1;
  for (let i = 1; i <= k; i += 1) result = (result * (n - k + i)) / i;
  return result;
}
const TOTAL_COMBINATIONS = CORE_COMBOS * MINOR_COMBOS;
const workerTotal = Number(process.env.PROB_LIMIT) > 0
  ? Math.min(Number(process.env.PROB_LIMIT), TOTAL_COMBINATIONS)
  : TOTAL_COMBINATIONS;
const workerCount = Math.max(1, Math.min(16, Number(process.env.PROB_WORKERS) || os.cpus().length - 2));
console.log(`ban combinations: ${workerTotal.toLocaleString()} / ${TOTAL_COMBINATIONS.toLocaleString()} | workers: ${workerCount}`);

const fairTotals = VARIANTS.map(() => new Float64Array(OPERATOR_COUNT));
const rawTotals = VARIANTS.map(() => new Float64Array(OPERATOR_COUNT));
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
        variantKeys: VARIANTS.map((variant) => variant.key),
      },
    });
    worker.on('message', (message) => {
      if (message.error) {
        reject(new Error(`worker ${workerIndex}: ${message.error}`));
        return;
      }
      totalProcessed += message.processed;
      for (let variantIndex = 0; variantIndex < VARIANTS.length; variantIndex += 1) {
        const fair = message.fairCounts[variantIndex];
        const raw = message.rawCounts[variantIndex];
        for (let opIndex = 0; opIndex < OPERATOR_COUNT; opIndex += 1) {
          fairTotals[variantIndex][opIndex] += fair[opIndex];
          rawTotals[variantIndex][opIndex] += raw[opIndex];
        }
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

function formatCarryLabel(switches) {
  return CARRY_NAMES.map((name, index) => `${name} ${switches[index] ? '开' : '关'}`).join(' / ');
}

const variants = {};
for (let variantIndex = 0; variantIndex < VARIANTS.length; variantIndex += 1) {
  const { key, switches } = VARIANTS[variantIndex];
  const fair = fairTotals[variantIndex];
  const raw = rawTotals[variantIndex];
  const records = [];
  let fairSum = 0;
  let rawSum = 0;
  for (let opIndex = 0; opIndex < OPERATOR_COUNT; opIndex += 1) {
    const membershipProbability = fair[opIndex] / workerTotal;
    const rawProbability = raw[opIndex] / workerTotal;
    fairSum += membershipProbability;
    rawSum += rawProbability;
    if (membershipProbability > 0) {
      records.push({
        name: rawData.operators[opIndex].name,
        probability: Number(membershipProbability.toFixed(12)),
        rawProbability: Number(rawProbability.toFixed(12)),
      });
    }
  }
  if (Math.abs(fairSum - 6) > 1e-9) {
    throw new Error(`variant ${key}: probability sum ${fairSum}, expected 6`);
  }
  if (Math.abs(rawSum - 6) > 1e-9) {
    throw new Error(`variant ${key}: raw probability sum ${rawSum}, expected 6`);
  }
  const order = new Map(rawData.operators.map((op, index) => [op.name, index]));
  records.sort((a, b) => (
    b.probability - a.probability
    || order.get(a.name) - order.get(b.name)
  ));
  variants[key] = {
    key,
    carryNames: CARRY_NAMES,
    switches,
    carryLabel: formatCarryLabel(switches),
    operatorCount: records.length,
    probabilitySum: fairSum,
    records,
  };
}

const output = {
  version: 1,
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
    fixedOperators: ['魔王', '“暴躁铁皮”'],
    chosenCount: 6,
    transferCount: 5,
    carryNames: CARRY_NAMES,
    defaultCarryVariant: VARIANTS.find((variant) => variant.key === '1-1')?.key || VARIANTS[0].key,
    // The worker mirrors ban_sim_app.js. If the planner rules change, rerun this script.
    note: '全部 5+5 ban 位等权；每局由规划器求最优 6 人。若同一最优解中存在盟约组合完全相同且可互换的干员，则按其可用人数均分席位。',
  },
  runtimeSeconds: Number(elapsed),
  variants,
};

fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2), 'utf8');
console.log(`written: ${OUT_PATH}`);
console.log('elapsed:', `${elapsed}s`);
for (const variant of Object.values(variants)) {
  const top = variant.records.slice(0, 8).map((r) => `${r.name} ${(r.probability * 100).toFixed(2)}%`).join(' | ');
  console.log(`${variant.carryLabel}: ${variant.operatorCount} ops | ${top}`);
}
