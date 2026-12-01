import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs, isDeepStrictEqual } from 'node:util';
import { createWorld, step } from '../src/engine/world.js';
import { RULES } from '../src/engine/config.js';
import { PRESETS, describe, runBranch } from '../src/engine/experiments.js';

const { values } = parseArgs({ options: {
  days: { type: 'string', default: '60' }, population: { type: 'string', default: '1000' },
  seeds: { type: 'string', default: '11,23,37,53,71,97' }, warmup: { type: 'string', default: '20' },
  preset: { type: 'string' }, sweep: { type: 'string' }, out: { type: 'string' }, help: { type: 'boolean', short: 'h' }
} });
if (values.help) {
  console.log('node scripts/batch.js [--preset all|id[,id] | --sweep policy=value,value,...] [--population 1000] [--seeds 11,23,37,53,71,97] [--warmup 20] [--days 60] [--out docs/results]');
  console.log('Presets: ' + PRESETS.map(preset => preset.id).join(', '));
  process.exit();
}

function integer(value, name, minimum = 1) {
  const number = Number(value);
  if (!value.trim() || !Number.isSafeInteger(number) || number < minimum) throw Error(`Invalid ${name}: ${value}`);
  return number;
}
const population = integer(values.population, 'population');
const days = integer(values.days, 'days');
const warmup = integer(values.warmup, 'warmup', 0);
const seeds = values.seeds.split(',').map(seed => integer(seed, 'seed', 0));
if (values.sweep && values.preset) throw Error('Run either a preset selection or a single-parameter sweep.');
const selection = !values.preset || values.preset === 'all' ? PRESETS.map(preset => preset.id) : values.preset.split(',');
if (seeds.some(seed => seed > 4294967295) || new Set(seeds).size !== seeds.length) throw Error('Each replicate must use a distinct unsigned 32-bit seed.');
if (new Set(selection).size !== selection.length) throw Error('Experiment selections must be unique.');
function makeSweep(input) {
  const match = input.match(/^([A-Za-z][A-Za-z0-9]*)=(.+)$/);
  if (!match || !Object.hasOwn(RULES, match[1])) throw Error('Use --sweep policy=value,value with an existing policy key.');
  const [, key, list] = match;
  const [label, , low, high] = RULES[key];
  const levels = list.split(',').map(raw => {
    const level = Number(raw);
    if (!raw.trim() || !Number.isFinite(level) || level < low || level > high) throw Error(`${label} must be in [${low}, ${high}].`);
    return level;
  });
  if (new Set(levels).size !== levels.length) throw Error('Use distinct policy levels for a sweep.');
  return levels.map(level => ({ id: key + '-' + level, metrics: ['employment'], changes: { [key]: level } }));
}
const presets = values.sweep ? makeSweep(values.sweep) : selection.map(id => {
  const preset = PRESETS.find(item => item.id === id);
  if (!preset) throw Error(`Unknown preset: ${id}`);
  return preset;
});

const metrics = ['output', 'employment', 'cpi', 'gini', 'firms', 'concentration', 'unhoused', 'moves', 'unmet', 'treasury', 'cohortSurvival', 'activeEntrants'];
const endpoints = [];
const dailyBaselines = [];
const groups = () => new Map(presets.map(preset => [preset.id, Object.fromEntries(metrics.map(key => [key, []]))]));
const grouped = groups(), periodGroups = groups();
function periodMeans(trajectory) {
  return Object.fromEntries(metrics.map(key => [key, trajectory.reduce((sum, point) => sum + point[key], 0) / trajectory.length]));
}
let baselineReplays = 0;
for (const seed of seeds) {
  const initial = createWorld({ seed, population });
  for (let day = 0; day < warmup; day++) step(initial);
  const control = runBranch(initial, days);
  const terminal = control.at(-1);
  const controlMeans = periodMeans(control);
  control.forEach((point, index) => {
    dailyBaselines.push([seed, initial.day + index + 1, ...metrics.map(key => point[key])]);
  });
  for (const preset of presets) {
    const treatment = runBranch(initial, days, preset.changes);
    if (preset.id === 'baseline') {
      if (!isDeepStrictEqual(control, treatment)) throw Error(`Seed ${seed} failed exact baseline replay`);
      baselineReplays++;
    }
    const last = treatment.at(-1);
    const treatmentMeans = periodMeans(treatment);
    for (const key of metrics) {
      if (!Number.isFinite(terminal[key]) || !Number.isFinite(last[key])) throw Error(`Missing metric ${key} for ${preset.id}`);
      const delta = last[key] - terminal[key];
      const periodDelta = treatmentMeans[key] - controlMeans[key];
      endpoints.push([preset.id, seed, initial.day + days, key, terminal[key], last[key], delta, controlMeans[key], treatmentMeans[key], periodDelta]);
      periodGroups.get(preset.id)[key].push(periodDelta);
      grouped.get(preset.id)[key].push(delta);
    }
  }
  process.stderr.write(`Completed seed ${seed} (${presets.length} treatment branches).\n`);
}

const summarize = source => Object.fromEntries([...source].map(([id, series]) =>
  [id, Object.fromEntries(metrics.map(key => [key, describe(series[key])]))]
));
const summary = summarize(grouped);
const experiment = {
  design: { population, warmup, days, seeds, presets: presets.map(({ id, changes }) => ({ id, changes })), baselineReplays },
  units: { output: 'base-price output units per day', employment: 'percentage points', cpi: 'index points', gini: 'Gini points (0–1 scale)', firms: 'active firms', concentration: 'HHI points (0–1 scale)', unhoused: 'households', moves: 'household moves', unmet: 'percentage points', treasury: 'currency units', cohortSurvival: 'percentage points of pre-intervention active firms', activeEntrants: 'active firms founded since the branch began' },
  pairedEndpointDifferences: summary, pairedPeriodMeanDifferences: summarize(periodGroups)
};
console.table(presets.map(({ id, metrics: [key] }) => {
  const stats = summary[id][key];
  return { preset: id, metric: key, 'mean paired Δ': +stats.mean.toFixed(3), 'min Δ': +stats.min.toFixed(3), 'max Δ': +stats.max.toFixed(3) };
}));

if (values.out) {
  await mkdir(values.out, { recursive: true });
  const csv = rows => rows.map(row => row.join(',')).join('\n') + '\n';
  await Promise.all([
    writeFile(join(values.out, 'summary.json'), JSON.stringify(experiment, null, 2) + '\n'),
    writeFile(join(values.out, 'paired-endpoints.csv'), csv([['preset', 'seed', 'day', 'metric', 'control', 'treatment', 'delta', 'controlPeriodMean', 'treatmentPeriodMean', 'periodMeanDelta'], ...endpoints])),
    writeFile(join(values.out, 'baseline-daily.csv'), csv([['seed', 'day', ...metrics], ...dailyBaselines])),
    writeFile(join(values.out, 'baseline-trajectories.svg'), trajectoriesChart())
  ]);
}

function trajectoriesChart() {
  const colors = ['#006b70', '#bf591a', '#6852a0', '#59791c', '#9c3e68', '#2663a0'];
  const panels = [['output', 'Final output · base-price units'], ['employment', 'Employment · %'], ['cpi', 'Consumer price index · base 100'], ['gini', 'Citizen cash Gini · 0–1']];
  const width = 900, panelWidth = 350, panelHeight = 120;
  const labels = [];
  let shapes = '';
  for (let index = 0; index < panels.length; index++) {
    const [key, title] = panels[index];
    const column = metrics.indexOf(key) + 2;
    const series = seeds.map(seed => dailyBaselines.filter(row => row[0] === seed).map(row => row[column]));
    const all = series.flat();
    let min = Infinity, max = -Infinity;
    for (const value of all) { min = Math.min(value, min); max = Math.max(value, max); }
    const pad = (max - min) * 0.06 || 0.05;
    min -= pad; max += pad;
    const left = 65 + index % 2 * 438, top = 105 + Math.floor(index / 2) * 205;
    shapes += `<text x="${left}" y="${top - 14}" class="panel">${title}</text>`;
    for (let tick = 0; tick <= 2; tick++) {
      const fraction = tick / 2, y = top + panelHeight * fraction;
      const label = Number((max - (max - min) * fraction).toFixed(key === 'gini' ? 3 : 1)).toLocaleString('en-US');
      shapes += `<path d="M${left} ${y}h${panelWidth}" stroke="#d4dbd9"/><text x="${left - 7}" y="${y + 4}" text-anchor="end">${label}</text>`;
    }
    series.forEach((values, i) => {
      const points = values.map((value, j) => `${(left + j / Math.max(1, days - 1) * panelWidth).toFixed(2)},${(top + (max - value) / (max - min) * panelHeight).toFixed(2)}`).join(' ');
      shapes += `<polyline points="${points}" fill="none" stroke="${colors[i % colors.length]}" stroke-width="1.7" opacity=".8"/>`;
    });
    shapes += `<text x="${left}" y="${top + panelHeight + 20}">Day ${warmup + 1}</text><text x="${left + panelWidth}" text-anchor="end" y="${top + panelHeight + 20}">Day ${warmup + days}</text>`;
  }
  seeds.forEach((seed, index) => {
    const x = 56 + (index % 8) * 100, y = 505 + Math.floor(index / 8) * 20;
    labels.push(`<path d="M${x} ${y - 4}h15" stroke="${colors[index % colors.length]}" stroke-width="3"/><text x="${x + 20}" y="${y}">Seed ${seed}</text>`);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${529 + Math.floor((seeds.length - 1) / 8) * 20}" role="img" aria-labelledby="title desc"><title id="title">Baseline trajectories across ${seeds.length} seeds</title><desc id="desc">Four line charts show output, employment, consumer prices and citizen cash inequality for the untreated simulations. Numerical series are in baseline-daily.csv.</desc><style>text{font:13px system-ui,sans-serif;fill:#203632}.panel{font-weight:650;font-size:15px}</style><rect width="100%" height="100%" fill="#f7faf9"/><text x="45" y="34" style="font-size:23px;font-weight:650">Baseline trajectories</text><text x="45" y="58">${population.toLocaleString('en-US')} citizens per world · ${warmup} warm-up days · ${days} observed days</text>${shapes}${labels.join('')}</svg>\n`;
}
