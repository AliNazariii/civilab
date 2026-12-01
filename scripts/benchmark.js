import { parseArgs } from 'node:util';
import { availableParallelism, cpus, platform, arch } from 'node:os';
import { writeFile } from 'node:fs/promises';
import { createWorld, step } from '../src/engine/world.js';
import { describe } from '../src/engine/experiments.js';

const fa = (value, digits = 0) => value.toLocaleString('fa-IR', { maximumFractionDigits: digits });

const { values } = parseArgs({ options: {
  populations: { type: 'string', default: '250,1000,2500,5000' }, days: { type: 'string', default: '30' },
  warmup: { type: 'string', default: '5' }, seeds: { type: 'string', default: '101,211,307' },
  out: { type: 'string' }, help: { type: 'boolean', short: 'h' }
} });
if (values.help) {
  console.log('سنجش زمان ساخت جهان و اجرای هر روز شبیه‌سازی');
  console.log('node scripts/benchmark.js [--populations 250,1000,2500,5000] [--days 30] [--warmup 5] [--seeds 101,211,307] [--out docs/results/benchmark.json]');
  process.exit();
}
function parseInteger(input, minimum) {
  const value = Number(input);
  if (!input.trim() || !Number.isSafeInteger(value) || value < minimum) throw Error('مقدار عددی نامعتبر است، ' + input);
  return value;
}
const populations = values.populations.split(',').map(value => parseInteger(value, 1));
const seeds = values.seeds.split(',').map(value => parseInteger(value, 0));
const days = parseInteger(values.days, 1), warmup = parseInteger(values.warmup, 0);
const results = [];
for (const population of populations) {
  const timings = [], initializations = [], runs = [];
  for (const seed of seeds) {
    const initStart = performance.now();
    const world = createWorld({ seed, population });
    if (world.citizens.length !== population) throw Error('جمعیت جهان ساخته‌شده با جمعیت درخواستی تفاوت دارد.');
    initializations.push(performance.now() - initStart);
    for (let tick = 0; tick < warmup; tick++) step(world);
    const start = performance.now();
    for (let tick = 0; tick < days; tick++) {
      const before = performance.now();
      step(world);
      timings.push(performance.now() - before);
    }
    runs.push({ seed, elapsedMs: performance.now() - start, finalDay: world.day });
  }
  const sorted = [...timings].sort((a, b) => a - b);
  const elapsed = runs.reduce((total, run) => total + run.elapsedMs, 0);
  results.push({
    population, initMs: describe(initializations), tickMs: describe(timings),
    p95TickMs: sorted[Math.ceil(sorted.length * 0.95) - 1],
    ticksPerSecond: timings.length * 1000 / elapsed, runs
  });
  process.stderr.write(`کارایی برای ${fa(population)} شهروند طی ${fa(timings.length)} روز اندازه‌گیری شد.\n`);
}
const result = {
  runtime: process.version, os: platform(), architecture: arch(), cpu: cpus()[0]?.model, logicalCpus: availableParallelism(),
  settings: { populations, warmup, days, seeds }, results
};
console.log(['شهروندان', 'میانهٔ ساخت (میلی‌ثانیه)', 'میانهٔ روز (میلی‌ثانیه)', 'صدک ۹۵ روز (میلی‌ثانیه)', 'روز شبیه‌سازی در ثانیه'].join('\t'));
for (const row of results) {
  console.log([fa(row.population), fa(row.initMs.median, 2), fa(row.tickMs.median, 2), fa(row.p95TickMs, 2), fa(row.ticksPerSecond, 1)].join('\t'));
}
if (values.out) await writeFile(values.out, JSON.stringify(result, null, 2) + '\n');
