import {
  BASE,
  SECTORS,
  RATE,
  basket,
  integer,
  random,
  shuffled,
  clamp,
  id,
  event,
  distance,
} from "./config.js";
import { regionNames, numberFa } from "./names.js";
import { changeStock, pay } from "./accounting.js";
import { quote, purchase } from "./markets.js";

const TRADES = {
  food: ["کشتزار", "باغ", "تعاونی کشاورزان"],
  materials: ["معدن", "چوب‌بری", "آسیاب"],
  goods: ["کارخانه", "ریخته‌گری", "کارگاه"],
  services: ["بازار", "تعاونی", "انجمن"],
};
export function makeFirm(w, sector, region, owner, capacity) {
  const i = w.firms.length,
    suffix = TRADES[sector][Math.floor(i / 4) % 3];
  const f = {
    id: id("F", i),
    name: suffix + " " + regionNames[region] + " " + numberFa(i + 1),
    sector,
    region,
    owner,
    active: true,
    employees: 0,
    capital: capacity,
    capacity,
    productivity: 0.88 + random(w) * 0.27,
    requirement: random(w) * 0.32,
    wage: 650 + integer(w, 240),
    price: Math.round(BASE[sector] * (0.9 + random(w) * 0.2)),
    inventory: basket(),
    demand: Math.max(1, capacity * 0.72 * RATE[sector]),
    target: capacity,
    vacancies: capacity,
    sold: 0,
    revenue: 0,
    expenses: 0,
    profit: 0,
    output: 0,
    distress: 0,
    history: [],
  };
  w.firms.push(f);
  w.accounts[f.id] = 0;
  w.opening[f.id] = 0;
  return f;
}
export function liquidate(w, m, f) {
  const owner = m.citizens.get(f.owner),
    h = m.households.get(owner.household);
  pay(w, f.id, owner.id, w.accounts[f.id], "Liquidation", f.name);
  for (const s of SECTORS) {
    h.inventory[s] += f.inventory[s];
    f.inventory[s] = 0;
  }
  h.capital += f.capital;
  f.capital = 0;
  f.capacity = 0;
  for (const c of w.citizens)
    if (c.employer === f.id) {
      c.employer = null;
      c.wage = 0;
      c.searchDays = 0;
      w.daily.layoffs++;
      c.history.push({ day: w.day, message: "بنگاه کارفرما منحل شد" });
      c.history = c.history.slice(-8);
    }
  f.employees = 0;
  f.vacancies = 0;
  f.active = false;
  w.daily.exits++;
  event(w, "Enterprise", f.name + " دارایی‌هایش را تسویه کرد.");
}
export function enter(w, m) {
  if (w.day % 7 || random(w) > w.policy.entryRate) return;
  const owner = shuffled(w, w.citizens).find((c) => w.accounts[c.id] >= 18000);
  if (!owner) return;
  const region = owner.region;
  const score = (s) =>
    w.daily.missed[s] / Math.max(1, w.daily.wanted[s]) +
    1 / (1 + m.sellers[s][region].length);
  const sector = [...SECTORS].sort((a, b) => score(b) - score(a))[0];
  const f = makeFirm(w, sector, region, owner.id, 0);
  // Start-ups lease an uncapitalized small workshop; installed capital increases its capacity.
  f.capacity = 5;
  f.demand = 4;
  f.vacancies = 0;
  pay(w, owner.id, f.id, 13500, "Firm entry", f.name);
  w.daily.entries++;
  event(w, "Enterprise", f.name + " در " + regionNames[region] + " تأسیس شد.");
}
export function closeFirms(w, m) {
  for (const f of w.firms)
    if (f.active) {
      if (
        w.day % 7 === 0 &&
        f.employees >= f.capacity * 0.8 &&
        w.accounts[f.id] > f.wage * (f.employees + 1) * 5
      ) {
        const supplier = quote(w, m, f.region, "goods", f.id);
        if (
          purchase(
            w,
            f.id,
            f.region,
            supplier,
            "goods",
            1,
            w.accounts[f.id] * 0.1,
          )
        ) {
          f.inventory.goods++;
          changeStock(w, f.inventory, "goods", -1, "investment");
          f.capital++;
          f.capacity++;
          f.productivity = Math.min(1.65, f.productivity + 0.008);
        }
      }
    }
  for (const f of w.firms)
    if (f.active) {
      const cashProfit = f.revenue - f.expenses;
      const tax = Math.min(
        w.accounts[f.id],
        Math.round((Math.max(0, cashProfit) * w.policy.corporateTax) / 100),
      );
      pay(w, f.id, "GOV", tax, "Corporate tax", f.name);
      const levy = Math.min(
        w.accounts[f.id],
        Math.round((f.capital * BASE.goods * w.policy.propertyTax) / 100),
      );
      pay(w, f.id, "GOV", levy, "Capital levy", f.name);
      f.expenses += tax + levy;
      f.profit = f.revenue - f.expenses;
      if (f.profit > 0 && w.accounts[f.id] > f.wage * (f.employees + 1) * 3) {
        pay(w, f.id, f.owner, Math.floor(f.profit * 0.36), "Dividend", f.name);
      }
      const spoil = Math.floor(f.inventory.food * 0.045);
      changeStock(w, f.inventory, "food", -spoil, "spoilage");
      const expiredServices = f.inventory.services;
      // Services expire at the end of the day.
      changeStock(
        w,
        f.inventory,
        "services",
        -f.inventory.services,
        "spoilage",
      );
      f.distress =
        w.accounts[f.id] < f.wage && f.sold === 0 ? f.distress + 1 : 0;
      f.history.push({
        day: w.day,
        price: f.price,
        sold: f.sold,
        output: f.output,
        profit: f.profit,
        ...(f.sector === "services" ? { expiredServices } : {}),
      });
      if (f.history.length > 30) f.history.shift();
      if (f.distress >= 6) liquidate(w, m, f);
    }
  enter(w, m);
}

export function buildUnit(w, region) {
  const u = {
    id: id("U", w.units.length),
    region,
    tenant: null,
    open: true,
    owner: "GOV",
    rent: [220, 265, 185, 235][region] + integer(w, 60),
    rank: random(w) * 100,
  };
  w.units.push(u);
  return u;
}
export function housing(w, m) {
  const vacancies = [[], [], [], []];
  for (const u of w.units) {
    u.open = u.rank < w.policy.housingRelease;
    if (!u.open && u.tenant) {
      m.households.get(u.tenant).unit = null;
      u.tenant = null;
    }
    if (u.open && !u.tenant) vacancies[u.region].push(u);
  }
  for (const h of shuffled(w, w.households)) {
    const members = h.members.map((k) => m.citizens.get(k));
    h.income = members.reduce((n, c) => n + c.income, 0);
    h.spending = members.reduce((n, c) => n + c.spent, 0);
    h.rent = 0;
    const wealth = () => members.reduce((n, c) => n + w.accounts[c.id], 0);
    let u = m.units.get(h.unit);
    if (u && wealth() < u.rent) {
      u.tenant = null;
      vacancies[u.region].push(u);
      u = null;
      h.unit = null;
    }
    const considersMove =
      !u || (w.day % 7 === 0 && random(w) < w.policy.mobility * 0.26);
    if (considersMove) {
      const favored =
        m.firms.get(members.find((c) => c.employer)?.employer)?.region ??
        h.region;
      const other =
        random(w) < w.policy.mobility
          ? favored !== h.region
            ? favored
            : integer(w, 4)
          : h.region;
      const options = [
        vacancies[h.region].at(-1),
        vacancies[other].at(-1),
      ].filter((x) => x && x.rent <= wealth());
      const cost = (v) =>
        v.rent + Math.round(150 * distance(w, v.region, favored));
      const next = options.sort((a, b) => cost(a) - cost(b))[0];
      if (next && (!u || cost(next) < cost(u) * 0.9)) {
        vacancies[next.region].pop();
        if (u) {
          u.tenant = null;
          vacancies[u.region].push(u);
        }
        if (h.region !== next.region) w.daily.moves++;
        h.region = next.region;
        next.tenant = h.id;
        h.unit = next.id;
        u = next;
        for (const c of members) c.region = h.region;
      }
    }
    if (u) {
      let bill = u.rent;
      for (const c of members) {
        const part = Math.min(bill, w.accounts[c.id]);
        pay(w, c.id, "GOV", part, "Rent", u.id);
        bill -= part;
      }
      h.rent = u.rent;
    }
  }
}

export function fiscal(w, m) {
  const p = w.policy;
  for (const c of shuffled(w, w.citizens)) {
    const benefit = c.employer ? 0 : Math.round(p.benefit * 100),
      universal = Math.round(p.transfer * 100);
    const b = Math.min(w.accounts.GOV, benefit);
    pay(w, "GOV", c.id, b, "Benefit");
    pay(
      w,
      "GOV",
      c.id,
      Math.min(w.accounts.GOV, universal),
      "Universal transfer",
    );
  }
  for (const f of shuffled(
    w,
    w.firms.filter((f) => f.active),
  ))
    pay(
      w,
      "GOV",
      f.id,
      Math.min(w.accounts.GOV, Math.round(p.subsidy * 100)),
      "Subsidy",
      f.name,
    );
  for (const [key, sector, amount] of [
    ["publicBuild", "goods", 4],
    ["training", "services", 1],
  ]) {
    if (!p[key]) continue;
    const region = integer(w, 4),
      buyer = w.households.find((h) => h.region === region);
    if (!buyer) continue;
    const firm = quote(w, m, region, sector, "GOV");
    if (
      !firm ||
      firm.inventory[sector] < amount ||
      Math.min(w.accounts.GOV, p[key] * 100) < amount * firm.price
    )
      continue;
    const q = purchase(w, "GOV", region, firm, sector, amount, p[key] * 100);
    buyer.inventory[sector] += q;
    changeStock(
      w,
      buyer.inventory,
      sector,
      -q,
      key === "training" ? "training" : "construction",
    );
    if (key === "publicBuild") {
      buildUnit(w, region);
      event(
        w,
        "Housing",
        "یک واحد مسکن عمومی در " + regionNames[region] + " ساخته شد.",
      );
    } else {
      const c = m.citizens.get(buyer.members[integer(w, buyer.members.length)]);
      c.skill = clamp(c.skill + 0.015, 0, 1);
    }
  }
}
