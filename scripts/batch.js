import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { parseArgs, isDeepStrictEqual } from 'node:util';
import { createWorld, step } from '../src/engine/world.js';
import { RULES } from '../src/engine/config.js';
import { PRESETS, describe, runBranch } from '../src/engine/experiments.js';

const fa = value => value.toLocaleString('fa-IR', { maximumFractionDigits: 3 });
const metricNames = { output: 'تولید نهایی', employment: 'اشتغال', cpi: 'شاخص قیمت', gini: 'ضریب جینی پول نقد', firms: 'بنگاه‌های فعال', concentration: 'تمرکز فروش', unhoused: 'خانوارهای بدون مسکن', moves: 'جابه‌جایی', unmet: 'کمبود خوراک', treasury: 'خزانه' };

const { values } = parseArgs({ options: {
  days: { type: 'string', default: '60' }, population: { type: 'string', default: '1000' },
  seeds: { type: 'string', default: '11,23,37,53,71,97' }, warmup: { type: 'string', default: '20' },
  preset: { type: 'string' }, sweep: { type: 'string' }, out: { type: 'string' }, help: { type: 'boolean', short: 'h' }
} });
if (values.help) {
  console.log('اجرای آزمایش‌های جفت‌شده یا بررسی حساسیت به مقدار یک سیاست');
  console.log('node scripts/batch.js [--preset all|id[,id] | --sweep policy=value,value,...] [--population 1000] [--seeds 11,23,37,53,71,97] [--warmup 20] [--days 60] [--out docs/results]');
  console.log(PRESETS.map(preset => preset.name + ' (' + preset.id + ')').join('\n'));
  process.exit();
}

function integer(value, name, minimum = 1) {
  const number = Number(value);
  if (!value.trim() || !Number.isSafeInteger(number) || number < minimum) throw Error(`مقدار «${name}» معتبر نیست (${value}).`);
  return number;
}
const population = integer(values.population, 'جمعیت');
const days = integer(values.days, 'تعداد روزها');
const warmup = integer(values.warmup, 'دورهٔ آغازین', 0);
const seeds = values.seeds.split(',').map(seed => integer(seed, 'بذر', 0));
if (values.sweep && values.preset) throw Error('یکی از دو روش انتخاب آزمایش یا بررسی حساسیت یک سیاست را اجرا کنید.');
const selection = !values.preset || values.preset === 'all' ? PRESETS.map(preset => preset.id) : values.preset.split(',');
if (seeds.some(seed => seed > 4294967295) || new Set(seeds).size !== seeds.length) throw Error('برای هر تکرار، یک بذر یکتای ۳۲ بیتی نامنفی لازم است.');
if (new Set(selection).size !== selection.length) throw Error('فهرست آزمایش‌ها دارای مورد تکراری است.');
function makeSweep(input) {
  const match = input.match(/^([A-Za-z][A-Za-z0-9]*)=(.+)$/);
  if (!match || !Object.hasOwn(RULES, match[1])) throw Error('نام یکی از سیاست‌های موجود را به شکل ‎--sweep policy=value,value وارد کنید.');
  const [, key, list] = match;
  const [label, , low, high] = RULES[key];
  const levels = list.split(',').map(raw => {
    const level = Number(raw);
    if (!raw.trim() || !Number.isFinite(level) || level < low || level > high) throw Error(`مقدار «${label}» باید بین ${fa(low)} و ${fa(high)} باشد.`);
    return level;
  });
  if (new Set(levels).size !== levels.length) throw Error('برای بررسی حساسیت، مقادیر متفاوتی برای سیاست انتخاب کنید.');
  return levels.map(level => ({ id: key + '-' + level, name: label + ' ' + fa(level), metrics: ['employment'], changes: { [key]: level } }));
}
const presets = values.sweep ? makeSweep(values.sweep) : selection.map(id => {
  const preset = PRESETS.find(item => item.id === id);
  if (!preset) throw Error(`آزمایش «${id}» شناخته نشد.`);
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
      if (!isDeepStrictEqual(control, treatment)) throw Error(`نتیجهٔ بازاجرای پایه برای بذر ${fa(seed)} با اجرای اصلی تفاوت داشت.`);
      baselineReplays++;
    }
    const last = treatment.at(-1);
    const treatmentMeans = periodMeans(treatment);
    for (const key of metrics) {
      if (!Number.isFinite(terminal[key]) || !Number.isFinite(last[key])) throw Error(`برای سنجهٔ «${key}» در آزمایش «${preset.name}» مقداری ثبت نشده است.`);
      const delta = last[key] - terminal[key];
      const periodDelta = treatmentMeans[key] - controlMeans[key];
      endpoints.push([preset.id, seed, initial.day + days, key, terminal[key], last[key], delta, controlMeans[key], treatmentMeans[key], periodDelta]);
      periodGroups.get(preset.id)[key].push(periodDelta);
      grouped.get(preset.id)[key].push(delta);
    }
  }
  process.stderr.write(`اجرای بذر ${fa(seed)} با ${fa(presets.length)} شاخهٔ آزمایشی پایان یافت.\n`);
}

const summarize = source => Object.fromEntries([...source].map(([id, series]) =>
  [id, Object.fromEntries(metrics.map(key => [key, describe(series[key])]))]
));
const summary = summarize(grouped);
const engineDirectory = new URL('../src/engine/', import.meta.url);
const modelModules = (await readdir(engineDirectory)).filter(name => name.endsWith('.js')).sort();
const digest = createHash('sha256');
for (const name of modelModules) {
  digest.update(name + '\n').update(await readFile(new URL(name, engineDirectory))).update('\n');
}
const experiment = {
  source: { modules: modelModules, sha256: digest.digest('hex') },
  design: { population, warmup, days, seeds, presets: presets.map(({ id, changes }) => ({ id, changes })), baselineReplays },
  units: { output: 'واحد تولید روزانه به قیمت پایه', employment: 'واحد درصد', cpi: 'واحد شاخص', gini: 'واحد ضریب جینی در مقیاس صفر تا یک', firms: 'بنگاه‌های فعال', concentration: 'واحد شاخص تمرکز در مقیاس صفر تا یک', unhoused: 'خانوار', moves: 'جابه‌جایی خانوار', unmet: 'واحد درصد', treasury: 'واحد پول', cohortSurvival: 'واحد درصد از بنگاه‌های فعال پیش از مداخله', activeEntrants: 'بنگاه‌های تأسیس‌شده پس از انشعاب که هنوز فعال‌اند' },
  pairedEndpointDifferences: summary, pairedPeriodMeanDifferences: summarize(periodGroups)
};
console.log(['آزمایش', 'سنجه', 'میانگین تفاوت', 'کمینه', 'بیشینه'].join('\t'));
for (const { id, name, metrics: [key] } of presets) {
  const stats = summary[id][key];
  console.log([name, metricNames[key], fa(stats.mean), fa(stats.min), fa(stats.max)].join('\t'));
}

if (values.out) {
  await mkdir(values.out, { recursive: true });
  const csv = rows => rows.map(row => row.join(',')).join('\n') + '\n';
  await Promise.all([
    writeFile(join(values.out, 'summary.json'), JSON.stringify(experiment, null, 2) + '\n'),
    writeFile(join(values.out, 'paired-endpoints.csv'), csv([['preset', 'seed', 'day', 'metric', 'control', 'treatment', 'delta', 'controlPeriodMean', 'treatmentPeriodMean', 'periodMeanDelta'], ...endpoints])),
    ...(values.sweep ? [] : [
      writeFile(join(values.out, 'baseline-daily.csv'), csv([['seed', 'day', ...metrics], ...dailyBaselines])),
      writeFile(join(values.out, 'baseline-trajectories.svg'), trajectoriesChart())
    ])
  ]);
}

function trajectoriesChart() {
  const colors = ['#006b70', '#bf591a', '#6852a0', '#59791c', '#9c3e68', '#2663a0'];
  const panels = [['output', 'تولید نهایی به قیمت پایه'], ['employment', 'اشتغال (درصد)'], ['cpi', 'شاخص قیمت مصرف‌کننده (مبنای ۱۰۰)'], ['gini', 'ضریب جینی پول نقد شهروندان (صفر تا یک)']];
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
    shapes += `<text x="${left + panelWidth}" y="${top - 14}" direction="rtl" class="panel">${title}</text>`;
    for (let tick = 0; tick <= 2; tick++) {
      const fraction = tick / 2, y = top + panelHeight * fraction;
      const label = Number((max - (max - min) * fraction).toFixed(key === 'gini' ? 3 : 1)).toLocaleString('fa-IR');
      shapes += `<path d="M${left} ${y}h${panelWidth}" stroke="#d4dbd9"/><text x="${left - 7}" y="${y + 4}" text-anchor="end">${label}</text>`;
    }
    series.forEach((values, i) => {
      const points = values.map((value, j) => `${(left + j / Math.max(1, days - 1) * panelWidth).toFixed(2)},${(top + (max - value) / (max - min) * panelHeight).toFixed(2)}`).join(' ');
      shapes += `<polyline points="${points}" fill="none" stroke="${colors[i % colors.length]}" stroke-width="1.7" opacity=".8"/>`;
    });
    shapes += `<text x="${left + 20}" text-anchor="middle" direction="rtl" y="${top + panelHeight + 20}">روز ${fa(warmup + 1)}</text><text x="${left + panelWidth - 20}" text-anchor="middle" direction="rtl" y="${top + panelHeight + 20}">روز ${fa(warmup + days)}</text>`;
  }
  seeds.forEach((seed, index) => {
    const x = 842 - (index % 8) * 100, y = 505 + Math.floor(index / 8) * 20;
    labels.push(`<path d="M${x} ${y - 4}h15" stroke="${colors[index % colors.length]}" stroke-width="3"/><text x="${x - 6}" direction="rtl" y="${y}">بذر ${fa(seed)}</text>`);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${529 + Math.floor((seeds.length - 1) / 8) * 20}" lang="fa" xml:lang="fa" role="img" aria-labelledby="title desc"><title id="title">مسیر اقتصاد پایه در ${fa(seeds.length)} بذر</title><desc id="desc">چهار نمودار خطی، تولید، اشتغال، قیمت مصرف‌کننده و نابرابری پول نقد را در جهان‌های شاهد نشان می‌دهند. داده‌های روزانه در پروندهٔ baseline-daily.csv ثبت شده‌اند.</desc><style>text{font:13px system-ui,sans-serif;fill:#203632}.panel{font-weight:650;font-size:15px}</style><rect width="100%" height="100%" fill="#f7faf9"/><text x="855" y="34" direction="rtl" style="font-size:23px;font-weight:650">مسیر اقتصاد پایه</text><text x="855" y="58" direction="rtl">${fa(population)} شهروند در هر جهان · ${fa(warmup)} روز دورهٔ آغازین · ${fa(days)} روز مشاهده</text>${shapes}${labels.join('')}</svg>\n`;
}
