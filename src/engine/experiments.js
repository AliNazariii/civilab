import { applyPolicy, cloneWorld, step } from './world.js';

export const PRESETS = [
  {
    id: 'baseline', name: 'Baseline market economy', changes: {},
    question: 'Does the same world replay exactly, and how much do different seeds vary?',
    hypothesis: 'Two unmodified copies of a seed should have identical daily observations.',
    metrics: ['output', 'employment', 'cpi', 'gini'],
    assumptions: 'Both copies begin with the same account balances, inventories and random generator state.',
    interpretation: 'Compare the copies within a seed for reproducibility, then compare different seeds for run-to-run variation.',
    limitations: 'Exact replay measures consistency within this implementation. It says little about agreement with observed economies.'
  },
  {
    id: 'redistribution', name: 'Income tax and redistribution', changes: { incomeTax: 28, benefit: 4 },
    question: 'How does a higher wage tax paired with unemployment benefits change the distribution of liquid wealth?',
    hypothesis: 'Transfers to unemployed citizens may compress differences in citizens’ cash balances while wages replenish the treasury.',
    metrics: ['gini', 'treasury', 'unmet'],
    assumptions: 'Benefits depend on public cash and employment status. Wage withholding applies to actual payments.',
    interpretation: 'Read cash inequality together with essential needs and the public balance. Treasury accumulation removes cash from private circulation.',
    limitations: 'Simultaneous changes to tax and benefits prevent identifying their individual effects.'
  },
  {
    id: 'wage-floor', name: 'Higher minimum wage', changes: { minWage: 12 },
    question: 'Can firms finance a higher daily wage floor without reducing employment?',
    hypothesis: 'A binding floor may improve income for workers who keep their jobs and strain firms with limited cash.',
    metrics: ['employment', 'unmet', 'firms'],
    assumptions: 'Firms pay workers from positive cash balances and respond to sales and inventories.',
    interpretation: 'Pair employment with household needs and the count of active firms. A nearly unchanged count can conceal job turnover.',
    limitations: 'The model covers a closed labor force without informal employment.'
  },
  {
    id: 'cash-transfer', name: 'Universal cash transfers', changes: { transfer: 3 },
    question: 'Does a recurring payment help households meet essential needs?',
    hypothesis: 'Transfers may increase purchasing capacity while the treasury can afford them.',
    metrics: ['unmet', 'cpi', 'treasury', 'gini'],
    assumptions: 'Transfers are funded by government balances within a fixed money stock.',
    interpretation: 'Check the treasury and the consumer price index alongside unmet needs. Supply constraints can limit the benefit of extra cash.',
    limitations: 'The government has no borrowing or external revenue.'
  },
  {
    id: 'productivity', name: 'Productivity shock', changes: { technology: 1.4 },
    question: 'What follows a sudden increase in production efficiency?',
    hypothesis: 'Potential production rises. Effective output will depend on workers, available inputs and demand.',
    metrics: ['output', 'employment', 'cpi'],
    assumptions: 'A single production multiplier changes across firms on the first treatment day.',
    interpretation: 'Track production together with prices and employment. Inventory can absorb production before buyers respond.',
    limitations: 'Technology arrives externally with no research, adoption cost or diffusion lag.'
  },
  {
    id: 'housing-shortage', name: 'Housing supply shortage', changes: { housingRelease: 60 },
    question: 'How sensitive is access to housing to a tighter release rule?',
    hypothesis: 'Withdrawing rental units from use may raise the number of unplaced households.',
    metrics: ['unhoused', 'moves', 'employment'],
    assumptions: 'The public landlord controls a fixed geography of individually represented dwellings.',
    interpretation: 'Compare changes in housing and moves. Look for displacement after the release rule changes and for recovery if available homes can absorb it.',
    limitations: 'Unavailable units keep their assets but may displace occupants. The model omits mortgage finance and private landlord behavior.'
  },
  {
    id: 'resource-scarcity', name: 'Resource scarcity', changes: { resourceYield: 0.62 },
    question: 'How does a fall in extractive yield propagate through the economy?',
    hypothesis: 'Scarcity may constrain production and increase final prices, especially once initial stocks run down.',
    metrics: ['output', 'cpi', 'unmet'],
    assumptions: 'Lower physical yield acts on the resource-producing sectors under the model’s production recipes.',
    interpretation: 'Check both output and prices. Final demand and stock drawdowns can mask an upstream constraint.',
    limitations: 'The yield change simplifies the physical and ecological origins of scarcity.'
  },
  {
    id: 'supply-disruption', name: 'Supply-chain disruption', changes: { supplyAccess: 0.55 },
    question: 'How do downstream firms respond when purchasing inputs becomes more difficult?',
    hypothesis: 'Reduced input access may lower final production and increase unsatisfied demand.',
    metrics: ['output', 'unmet', 'cpi'],
    assumptions: 'The shock acts through input procurement and stocks held by individual firms.',
    interpretation: 'A shift in final output can take several ticks because existing inventory buffers production.',
    limitations: 'Contracts, delivery queues and international substitution are omitted.'
  },
  {
    id: 'entry-restriction', name: 'Firm entry restrictions', changes: { entryRate: 0 },
    question: 'Does closing entry raise seller concentration as incumbents exit?',
    hypothesis: 'When an entrant would otherwise form, suppressing entry may increase the share of surviving firms.',
    metrics: ['concentration', 'firms', 'employment'],
    assumptions: 'Entry is conditional on both a stochastic opportunity and an owner able to fund the venture.',
    interpretation: 'A zero difference is informative if the control also forms few firms in the observed period.',
    limitations: 'Concentration depends on the model’s sector definitions and simulated transaction volumes.'
  },
  {
    id: 'regional-mobility', name: 'Regional jobs and migration', changes: { mobility: 0.7, regionalJobs: 1.5 },
    question: 'Can greater household mobility spread gains from a localized productivity increase?',
    hypothesis: 'A more productive region may attract households when vacancies and affordable homes allow relocation.',
    metrics: ['moves', 'unhoused', 'employment', 'output'],
    assumptions: 'The change combines household mobility with a Northbank production advantage.',
    interpretation: 'Read mobility and housing together with employment. National output alone cannot establish who moved or why.',
    limitations: 'This joint treatment cannot separate the effects of productivity and mobility. The population remains closed.'
  }
].map(preset => ({
  ...preset,
  control: 'Continue the same saved world without an additional intervention.',
  intervention: Object.entries(preset.changes).map(([key, value]) => `${key} = ${value}`).join(', ') || 'Replay the control unchanged.'
}));

/** Run an independent branch. A branch never advances or schedules a policy in the supplied world. */
export function runBranch(world, days, changes = {}) {
  if (!Number.isSafeInteger(days) || days < 1) throw new RangeError('Experiment length must be a positive integer.');
  const branch = cloneWorld(world);
  if (Object.keys(changes).length) applyPolicy(branch, changes, branch.day + 1);
  const observations = [];
  const initialFirms = new Set(branch.firms.filter(firm => firm.active).map(firm => firm.id));
  for (let day = 0; day < days; day++) {
    step(branch);
    let survivors = 0, activeEntrants = 0;
    for (const firm of branch.firms) {
      if (!firm.active) continue;
      if (initialFirms.has(firm.id)) survivors++;
      else activeEntrants++;
    }
    observations.push({
      ...branch.series.at(-1),
      cohortSurvival: initialFirms.size ? 100 * survivors / initialFirms.size : 0,
      activeEntrants
    });
  }
  return observations;
}

/** Keep all simulated days, including the intervention day. Pre-intervention days belong to the supplied world. */
export function compareWorld(world, preset, days = 30) {
  const definition = typeof preset === 'string' ? PRESETS.find(item => item.id === preset) : preset;
  if (!definition || !definition.changes) throw new TypeError('Unknown experiment preset.');
  return { control: runBranch(world, days), treatment: runBranch(world, days, definition.changes) };
}

export function quantile(sorted, probability) {
  if (!sorted.length) return NaN;
  const index = (sorted.length - 1) * probability;
  const left = Math.floor(index);
  return sorted[left] + (sorted[Math.ceil(index)] - sorted[left]) * (index - left);
}

export function describe(values) {
  if (!values.length || values.some(value => !Number.isFinite(value))) {
    throw new TypeError('Descriptive statistics need at least one finite observation per world.');
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((total, value) => total + value, 0) / values.length;
  const squared = values.reduce((total, value) => total + (value - mean) ** 2, 0);
  return {
    n: values.length, mean, sd: values.length > 1 ? Math.sqrt(squared / (values.length - 1)) : null,
    min: sorted[0], q25: quantile(sorted, 0.25), median: quantile(sorted, 0.5), q75: quantile(sorted, 0.75), max: sorted.at(-1)
  };
}
