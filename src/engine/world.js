import {
  BASE,
  SECTORS,
  REGIONS,
  RULES,
  defaults,
  basket,
  id,
  random,
  integer,
  shuffled,
  event,
} from "./config.js";
import { newDay, physicalFlows, rollLedger, audit } from "./accounting.js";
import { prepareMarkets, planFirms, labor, produce, shop } from "./markets.js";
import {
  makeFirm,
  buildUnit,
  housing,
  closeFirms,
  fiscal,
} from "./institutions.js";
import { measure } from "./statistics.js";
import { numberFa } from "./names.js";
import { validateStructure } from "./validation.js";

const FIRST = [
  "آوا",
  "سینا",
  "مینا",
  "آرمان",
  "الهام",
  "رامین",
  "نورا",
  "سام",
  "هستی",
  "نادر",
  "لیلا",
  "شایان",
  "بهار",
  "نوید",
  "یارا",
  "کیان",
  "تارا",
  "آرش",
  "رها",
  "امیر",
];
const LAST = [
  "نوری",
  "مهران",
  "راد",
  "سرو",
  "فرهمند",
  "بهرامی",
  "پارسا",
  "دادگر",
  "امینی",
  "کیانی",
  "کوهی",
  "دریایی",
  "سروش",
  "فراهانی",
  "نیک‌پی",
  "ماهور",
  "شریفی",
  "شهریاری",
  "آذری",
  "بختیاری",
];
export function createWorld({ seed = 2401, population = 1200 } = {}) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295)
    throw Error("بذر باید عددی صحیح بین صفر و ۴٬۲۹۴٬۹۶۷٬۲۹۵ باشد");
  if (!Number.isInteger(population) || population < 16 || population > 5000)
    throw Error("جمعیت باید عددی صحیح بین ۱۶ و ۵٬۰۰۰ باشد");
  const w = {
    version: 1,
    seed,
    rng: seed,
    day: 0,
    regions: structuredClone(REGIONS),
    policy: defaults(),
    scheduled: [],
    interventions: [],
    events: [],
    citizens: [],
    households: [],
    firms: [],
    units: [],
    accounts: { GOV: population * 9000 },
    opening: {},
    moneySupply: 0,
    ledger: [],
    seq: 0,
    stockFlows: physicalFlows(),
    initialStock: basket(),
    initialCapital: 0,
    daily: newDay(),
    series: [],
  };
  while (w.citizens.length < population) {
    const h = {
      id: id("H", w.households.length),
      region: integer(w, 4),
      members: [],
      unit: null,
      inventory: basket(),
      capital: 0,
      income: 0,
      spending: 0,
      rent: 0,
    };
    w.households.push(h);
    const size = Math.min(population - w.citizens.length, 1 + integer(w, 3));
    for (let i = 0; i < size; i++) {
      const c = {
        id: id("C", w.citizens.length),
        name:
          FIRST[integer(w, FIRST.length)] + " " + LAST[integer(w, LAST.length)],
        region: h.region,
        household: h.id,
        age: 18 + integer(w, 48),
        skill: 0.16 + random(w) * 0.8,
        risk: random(w),
        saving: random(w),
        need: random(w) < 0.2 ? 2 : 1,
        wellbeing: 1,
        employer: null,
        wage: 0,
        income: 0,
        spent: 0,
        consumed: 0,
        searchDays: 0,
        history: [],
      };
      w.citizens.push(c);
      h.members.push(c.id);
      w.accounts[c.id] = 4000 + integer(w, 16000);
    }
  }
  const sets = Math.max(1, Math.round(population / 260));
  for (let region = 0; region < 4; region++) {
    const n = w.citizens.filter((c) => c.region === region).length;
    for (let j = 0; j < sets; j++)
      for (const [k, sector] of SECTORS.entries()) {
        const capacity = Math.max(
          2,
          Math.ceil((n * [0.34, 0.16, 0.28, 0.33][k]) / sets),
        );
        const f = makeFirm(
          w,
          sector,
          region,
          w.citizens[integer(w, population)].id,
          capacity,
        );
        w.accounts[f.id] = capacity * (8000 + integer(w, 3200));
        f.inventory[sector] = Math.ceil(capacity * 1.6);
        if (sector === "goods") f.inventory.materials = capacity * 3;
        w.initialCapital += f.capital;
        for (const s of SECTORS) w.initialStock[s] += f.inventory[s];
      }
    const residents = w.households.filter((h) => h.region === region);
    const total = Math.ceil(residents.length * [1.1, 0.99, 1.08, 1.02][region]);
    for (let i = 0; i < total; i++) {
      const u = buildUnit(w, region),
        h = residents[i];
      if (h) {
        u.tenant = h.id;
        h.unit = u.id;
      }
    }
  }
  for (const c of shuffled(w, w.citizens)) {
    const firms = w.firms.filter(
      (f) =>
        f.region === c.region &&
        f.employees < f.capacity &&
        f.requirement <= c.skill,
    );
    if (firms.length && random(w) < 0.77) {
      const f = firms[integer(w, firms.length)];
      c.employer = f.id;
      c.wage = f.wage;
      f.employees++;
    }
  }
  for (const f of w.firms) f.vacancies = Math.max(0, f.capacity - f.employees);
  w.opening = { ...w.accounts };
  w.moneySupply = Object.values(w.accounts).reduce((a, b) => a + b, 0);
  event(w, "World", "چهار سکونتگاه در مجمع‌الجزایر شکل گرفت.");
  w.series.push(measure(w));
  return w;
}
export function checkPolicy(changes) {
  if (!changes || !Object.keys(changes).length)
    throw Error("یک سیاست را انتخاب کنید");
  for (const [key, value] of Object.entries(changes)) {
    const rule = RULES[key];
    if (
      !Object.hasOwn(RULES, key) ||
      !Number.isFinite(value) ||
      value < rule[2] ||
      value > rule[3] ||
      (key === "visibility" && !Number.isInteger(value))
    )
      throw Error("مقدار نامعتبر برای سیاست " + key);
  }
}
export function applyPolicy(w, changes, day = w.day + 1) {
  checkPolicy(changes);
  if (!Number.isSafeInteger(day) || day < w.day)
    throw Error("امروز یا یکی از روزهای آینده را انتخاب کنید");
  if (day === w.day) {
    Object.assign(w.policy, changes);
    const message = Object.entries(changes)
      .map(([k, v]) => RULES[k][0] + " = " + numberFa(v + RULES[k][5]))
      .join("، ");
    w.interventions.push({
      day,
      changes: { ...changes },
      type: "Policy",
      message,
    });
    event(w, "Policy", message);
  } else {
    w.scheduled.push({ day, changes: { ...changes } });
    event(
      w,
      "Schedule",
      "روز " +
        numberFa(day) +
        " · " +
        Object.keys(changes)
          .map((k) => RULES[k][0])
          .join("، "),
    );
  }
}
export function step(w) {
  w.day++;
  w.daily = newDay();
  for (const entry of w.scheduled)
    if (entry.day === w.day) applyPolicy(w, entry.changes, w.day);
  w.scheduled = w.scheduled.filter((s) => s.day > w.day);
  const m = prepareMarkets(w);
  planFirms(w, m);
  labor(w, m);
  produce(w, m);
  shop(w, m);
  housing(w, m);
  fiscal(w, m);
  closeFirms(w, m);
  const metric = measure(w);
  w.series.push(metric);
  rollLedger(w);
  if (w.day === 1 || w.day % 7 === 0)
    event(
      w,
      "Census",
      numberFa(w.daily.newHires) +
        " استخدام و " +
        numberFa(w.daily.moves) +
        " جابه‌جایی خانوار ثبت شد.",
    );
  return metric;
}
export const cloneWorld = (w) => structuredClone(w);
export const serialize = (w) => JSON.stringify(w);
export function restore(raw) {
  const w = typeof raw === "string" ? JSON.parse(raw) : structuredClone(raw);
  if (
    w?.version !== 1 ||
    !Number.isSafeInteger(w.day) ||
    w.day < 0 ||
    !Array.isArray(w.series) ||
    w.series.length !== w.day + 1 ||
    w.series.at(-1)?.day !== w.day ||
    !Array.isArray(w.citizens) ||
    w.citizens.length < 16 ||
    w.citizens.length > 5000
  )
    throw Error("قالب فایل جهان پشتیبانی نمی‌شود یا فایل ناقص است");
  if (
    !Number.isInteger(w.rng) ||
    w.rng < 0 ||
    w.rng > 4294967295 ||
    w.regions?.length !== 4 ||
    !Array.isArray(w.events) ||
    !Array.isArray(w.scheduled)
  )
    throw Error("مشخصات جهان نامعتبر است");
  if (Object.keys(RULES).some((k) => !Object.hasOwn(w.policy, k)))
    throw Error("فایل جهان فاقد قواعد لازم است");
  checkPolicy(w.policy);
  for (const s of w.scheduled) {
    checkPolicy(s.changes);
    if (!Number.isSafeInteger(s.day) || s.day <= w.day)
      throw Error("زمان‌بندی سیاست نامعتبر است");
  }
  if (w.interventions === undefined)
    w.interventions = w.events
      .filter((e) => e.type === "Policy")
      .map((e) => ({ ...e }));
  validateStructure(w);
  const index = prepareMarkets(w),
    members = new Set();
  for (const h of w.households) {
    if (!Array.isArray(h.members) || !h.members.length || !w.regions[h.region])
      throw Error("خانوار نامعتبر است");
    for (const id of h.members) {
      const c = index.citizens.get(id);
      if (
        !c ||
        c.household !== h.id ||
        c.region !== h.region ||
        members.has(id)
      )
        throw Error("عضویت در خانوار نامعتبر است");
      members.add(id);
    }
  }
  if (members.size !== w.citizens.length)
    throw Error("یک شهروند فاقد خانوار است");
  for (const f of w.firms)
    if (
      !index.citizens.has(f.owner) ||
      !SECTORS.includes(f.sector) ||
      !w.regions[f.region]
    )
      throw Error("مشخصات بنگاه نامعتبر است");
  // Older snapshots stored production and sales but omitted service expiry.
  // Day one also had an opening endowment. Later days start with zero services.
  for (const f of w.firms) {
    const last = f.history.at(-1);
    if (f.active && f.sector === "services" && last && last.expiredServices === undefined) {
      const endowed = last.day === 1 ? Math.ceil(f.capacity * 1.6) : 0;
      last.expiredServices = Math.max(0, endowed + last.output - last.sold);
    }
  }
  audit(w);
  return w;
}
