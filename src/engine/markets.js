import {
  BASE,
  RATE,
  clamp,
  random,
  integer,
  shuffled,
  distance,
  decision,
} from "./config.js";
import { goodsNames, numberFa } from "./names.js";
import { changeStock, pay } from "./accounting.js";

export function prepareMarkets(w) {
  const sellers = {};
  for (const s of Object.keys(BASE)) sellers[s] = [[], [], [], []];
  const firms = new Map(w.firms.map((f) => [f.id, f]));
  const citizens = new Map(w.citizens.map((c) => [c.id, c]));
  const households = new Map(w.households.map((h) => [h.id, h]));
  const units = new Map(w.units.map((u) => [u.id, u]));
  const vacancies = [[], [], [], []];
  for (const f of w.firms) if (f.active) sellers[f.sector][f.region].push(f);
  return { firms, citizens, households, units, sellers, vacancies };
}

export function quote(w, market, region, sector, buyerId) {
  const pool = market.sellers[sector];
  let best = null,
    cheapest = Infinity;
  for (let i = 0; i < w.policy.visibility; i++) {
    const near = i === 0 || random(w) < 0.55;
    const offers = pool[near ? region : integer(w, 4)];
    if (!offers.length) continue;
    const f = offers[integer(w, offers.length)];
    if (f.id === buyerId || f.inventory[sector] <= 0) continue;
    const delivered =
      f.price +
      Math.round(distance(w, region, f.region) * 45 * w.policy.freight);
    if (delivered < cheapest) {
      best = f;
      cheapest = delivered;
    }
  }
  return best;
}
// Freight is a public transport fee, charged on nonlocal trades. Consumer sales tax excludes freight.
export function purchase(
  w,
  buyer,
  region,
  f,
  sector,
  wanted,
  budget,
  retail = false,
) {
  if (!wanted || !f || buyer === f.id) return 0;
  const tax =
    retail && buyer !== "GOV"
      ? Math.round((f.price * w.policy.salesTax) / 100)
      : 0;
  const freight =
    buyer === "GOV"
      ? 0
      : Math.round(distance(w, region, f.region) * 45 * w.policy.freight);
  const total = f.price + tax + freight;
  const q = Math.min(
    wanted,
    f.inventory[sector],
    Math.floor(Math.min(w.accounts[buyer], budget) / total),
  );
  if (q <= 0) return 0;
  const detail = numberFa(q) + " واحد " + goodsNames[sector];
  pay(
    w,
    buyer,
    f.id,
    q * f.price,
    retail ? "Retail sale" : "Wholesale",
    detail,
  );
  if (tax) pay(w, buyer, "GOV", q * tax, "Sales tax", detail);
  if (buyer !== "GOV") pay(w, buyer, "GOV", q * freight, "Transport", detail);
  f.inventory[sector] -= q;
  f.revenue += q * f.price;
  f.sold += q;
  w.daily.sales[sector] += q * f.price;
  w.daily.volume[sector] += q;
  return q;
}

export function planFirms(w, m) {
  for (const f of w.firms) {
    if (!f.active) continue;
    const s = f.sector;
    const observed = w.day === 1 ? f.demand : f.sold; // Day one starts with an explicit demand prior.
    f.demand = 0.8 * f.demand + 0.2 * observed;
    const stock = f.inventory[s];
    const tight = stock < Math.max(1, f.demand * 0.75),
      surplus = stock > f.demand * 3 + 4;
    let priceUp = tight;
    let priceDown = surplus;
    if (s === "services") {
      // Expiry empties the warehouse regardless of demand. Only a completed
      // market day can distinguish a sell-out from unused service capacity.
      const last = f.history.at(-1);
      const unsold = last?.expiredServices ?? Math.max(0, f.output - f.sold);
      priceUp = Boolean(last && last.sold > 0 && unsold === 0);
      priceDown = Boolean(last && unsold > 0);
    }
    if (priceUp || priceDown)
      f.price = clamp(
        Math.round(f.price * (priceUp ? 1.018 : 0.985)),
        Math.round(BASE[s] * 0.48),
        BASE[s] * 2.8,
      );
    if (f.vacancies > 0 && observed > 0)
      f.wage = clamp(Math.round(f.wage * 1.005), 400, 1800);
    if (surplus) f.wage = Math.max(400, Math.round(f.wage * 0.996));
    f.wage = Math.max(Math.round(w.policy.minWage * 100), f.wage);
    const efficiency =
      RATE[s] *
      f.productivity *
      w.policy.technology *
      (f.region === 1 ? w.policy.regionalJobs : 1);
    f.target = clamp(
      Math.ceil(
        (Math.max(1, f.demand) * 1.12 + Math.max(0, f.demand - stock) * 0.25) /
          efficiency,
      ),
      1,
      f.capacity,
    );
    f.target = Math.min(f.target, Math.floor(w.accounts[f.id] / f.wage));
    f.revenue = 0;
    f.expenses = 0;
    f.sold = 0;
    f.output = 0;
    f.vacancies = Math.max(0, f.target - f.employees);
    if (f.vacancies) m.vacancies[f.region].push(f);
  }
}

export function labor(w, m) {
  for (const c of shuffled(w, w.citizens)) {
    const old = m.firms.get(c.employer);
    if (old && old.employees > old.target) {
      old.employees--;
      c.employer = null;
      c.wage = 0;
      c.searchDays = 0;
      w.daily.layoffs++;
      decision(w, c, "حذف موقعیت شغلی در " + old.name);
    }
    if (c.employer && random(w) > 0.045) continue;
    if (!c.employer) c.searchDays++;
    let best = null,
      bestValue = c.employer ? c.wage * 1.1 : 240 + 140 * c.saving;
    for (let i = 0; i < w.policy.visibility; i++) {
      const region = i === 0 || random(w) < 0.52 ? c.region : integer(w, 4);
      const pool = m.vacancies[region];
      if (!pool.length) continue;
      const f = pool[integer(w, pool.length)];
      const value =
        f.wage - 100 * distance(w, c.region, f.region) * w.policy.freight;
      if (
        f.vacancies > 0 &&
        c.skill >= f.requirement &&
        value > bestValue &&
        f.id !== c.employer
      ) {
        best = f;
        bestValue = value;
      }
    }
    if (best) {
      if (c.employer) {
        old.employees--;
        old.vacancies++;
        m.vacancies[old.region].push(old);
        w.daily.switches++;
      } else {
        w.daily.newHires++;
        w.daily.delays += c.searchDays;
      }
      best.employees++;
      best.vacancies--;
      c.employer = best.id;
      c.wage = best.wage;
      c.searchDays = 0;
      decision(w, c, "پذیرش پیشنهاد شغلی از " + best.name);
    } else if (!c.employer && c.searchDays % 7 === 1)
      decision(w, c, "بررسی فرصت‌های شغلی محلی و نمونه‌ای از مناطق دیگر");
  }
}

export function manufacture(w, f, laborSkill) {
  const s = f.sector,
    p = w.policy;
  let amount = Math.floor(
    Math.min(f.capacity, f.employees) *
      RATE[s] *
      f.productivity *
      laborSkill *
      p.technology *
      (f.region === 1 ? p.regionalJobs : 1) *
      (s === "food" || s === "materials"
        ? w.regions[f.region].resource * p.resourceYield
        : 1),
  );
  if (s === "goods") {
    amount = Math.min(amount, f.inventory.materials);
    changeStock(w, f.inventory, "materials", -amount, "inputs");
  }
  changeStock(w, f.inventory, s, amount, "produced");
  f.output = amount;
  return amount;
}
export function produce(w, m) {
  const workers = new Map();
  for (const c of w.citizens) {
    c.income = 0;
    c.spent = 0;
    c.consumed = 0;
    if (c.employer) {
      const team = workers.get(c.employer) || [];
      team.push(c);
      workers.set(c.employer, team);
    }
  }
  const ordered = shuffled(
    w,
    w.firms.filter((f) => f.active),
  );
  for (const f of ordered) {
    const team = workers.get(f.id) || [];
    let skill = 0;
    for (const c of team) {
      c.wage = f.wage;
      if (!pay(w, f.id, c.id, c.wage, "Payroll", f.name))
        throw Error("موجودی بنگاه برای پرداخت دستمزد کافی نیست");
      f.expenses += c.wage;
      c.income = c.wage;
      skill += c.skill;
      pay(
        w,
        c.id,
        "GOV",
        Math.round((c.wage * w.policy.incomeTax) / 100),
        "Income tax",
        f.name,
      );
    }
    if (f.sector === "goods" && random(w) <= w.policy.supplyAccess) {
      const wanted = Math.max(
        0,
        Math.ceil(f.employees * RATE.goods * w.policy.technology * 2) -
          f.inventory.materials,
      );
      const seller = quote(w, m, f.region, "materials", f.id);
      const before = w.accounts[f.id];
      const q = purchase(
        w,
        f.id,
        f.region,
        seller,
        "materials",
        wanted,
        before * 0.65,
      );
      f.inventory.materials += q;
      f.expenses += before - w.accounts[f.id];
      w.daily.wanted.materials += wanted;
      w.daily.missed.materials += wanted - q;
      if (wanted) w.daily.buyers.materials++;
    }
    manufacture(w, f, team.length ? 0.82 + (0.35 * skill) / team.length : 0);
  }
}
export function shop(w, m) {
  for (const c of shuffled(w, w.citizens)) {
    const h = m.households.get(c.household);
    for (const [sector, desire] of [
      ["food", c.need],
      ["goods", random(w) < 0.48 ? 1 : 0],
      ["services", random(w) < 0.6 ? 1 : 0],
    ]) {
      if (!desire) continue;
      let got = Math.min(h.inventory[sector], desire);
      if (got) changeStock(w, h.inventory, sector, -got, "consumed");
      const wanted = desire - got,
        before = w.accounts[c.id];
      if (wanted) {
        const f = quote(w, m, c.region, sector, c.id);
        const budget =
          sector === "food"
            ? before
            : Math.max(0, before - (1200 + 6000 * c.saving)) *
              (0.25 + 0.4 * c.risk);
        const q = purchase(w, c.id, c.region, f, sector, wanted, budget, true);
        h.inventory[sector] += q;
        changeStock(w, h.inventory, sector, -q, "consumed");
        got += q;
        w.daily.buyers[sector]++;
      }
      w.daily.wanted[sector] += desire;
      w.daily.missed[sector] += desire - got;
      c.spent += before - w.accounts[c.id];
      if (sector === "food") {
        c.consumed = got;
        c.wellbeing = clamp(0.9 * c.wellbeing + (0.1 * got) / c.need, 0, 1);
        if (got < c.need) w.daily.unmet++;
      }
    }
  }
}
