import { BASE, SECTORS } from "./config.js";
export function gini(values) {
  const sorted = [...values].sort((a, b) => a - b),
    n = sorted.length;
  const sum = sorted.reduce((a, b) => a + b, 0);
  return sum
    ? sorted.reduce((a, x, i) => a + (2 * i - n + 1) * x, 0) / (n * sum)
    : 0;
}
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
function median(a) {
  const s = [...a].sort((x, y) => x - y);
  return (
    (s[Math.floor((s.length - 1) / 2)] + s[Math.floor(s.length / 2)]) / 2 || 0
  );
}
export function measure(w) {
  const d = w.daily,
    prev = w.series.at(-1),
    prices = {};
  for (const s of SECTORS)
    prices[s] = d.volume[s]
      ? d.sales[s] / d.volume[s]
      : (prev?.prices[s] ?? BASE[s]);
  const weights = { food: 1.2, goods: 0.48, services: 0.6 };
  const basketValue = (p) =>
    Object.entries(weights).reduce((a, [s, q]) => a + q * p[s], 0);
  const cpi = (100 * basketValue(prices)) / basketValue(BASE);
  const active = w.firms.filter((f) => f.active),
    people = w.citizens,
    n = people.length;
  const employees = people.filter((c) => c.employer),
    cash = people.map((c) => w.accounts[c.id] / 100);
  const incomes = people.map((c) => c.income / 100),
    wages = employees.map((c) => c.wage / 100);
  const housing = w.households.filter((h) => h.unit !== null).length;
  const regions = w.regions.map((r) => {
    const residents = people.filter((c) => c.region === r.id),
      firms = active.filter((f) => f.region === r.id);
    const units = w.units.filter((u) => u.region === r.id && u.open);
    const jobs = residents.filter((c) => c.employer).length;
    return {
      population: residents.length,
      employment: (100 * jobs) / (residents.length || 1),
      jobs,
      firms: firms.length,
      wealth: mean(residents.map((c) => w.accounts[c.id] / 100)),
      resource: r.resource,
      housing: units.length,
      occupied: units.filter((u) => u.tenant).length,
      output: firms
        .filter((f) => f.sector !== "materials")
        .reduce((n, f) => n + (f.output * BASE[f.sector]) / 100, 0),
      foodPrice: mean(
        firms.filter((f) => f.sector === "food").map((f) => f.price / 100),
      ),
    };
  });
  const shares = SECTORS.map((s) => {
    const firms = active.filter((f) => f.sector === s),
      total = firms.reduce((n, f) => n + f.sold, 0);
    return total ? firms.reduce((n, f) => n + (f.sold / total) ** 2, 0) : null;
  }).filter((x) => x !== null);
  const output = Object.entries(weights).reduce(
    (n, [s]) => n + (d.goods.produced[s] * BASE[s]) / 100,
    0,
  );
  return {
    day: w.day,
    population: n,
    employment: (100 * employees.length) / n,
    unemployment: (100 * (n - employees.length)) / n,
    output,
    nominalOutput: Object.keys(weights).reduce(
      (n, s) => n + (d.goods.produced[s] * prices[s]) / 100,
      0,
    ),
    cpi,
    inflation: prev ? 100 * (cpi / prev.cpi - 1) : 0,
    gini: gini(cash),
    incomeGini: gini(incomes),
    meanCash: mean(cash),
    medianCash: median(cash),
    medianIncome: median(incomes),
    meanIncome: mean(incomes),
    medianWage: median(wages),
    firms: active.length,
    concentration: mean(shares),
    unhoused: w.households.length - housing,
    moves: d.moves,
    unmet: (100 * d.unmet) / n,
    treasury: w.accounts.GOV / 100,
    publicRevenue: d.revenue / 100,
    publicSpending: d.spending / 100,
    productivity: output / (employees.length || 1),
    vacancies: active.reduce((a, f) => a + f.vacancies, 0),
    newHires: d.newHires,
    layoffs: d.layoffs,
    switches: d.switches,
    hiringDelay: d.newHires ? d.delays / d.newHires : 0,
    exits: d.exits,
    entries: d.entries,
    prices,
    regions,
    flows: { ...d.flows },
    goods: structuredClone(d.goods),
  };
}
