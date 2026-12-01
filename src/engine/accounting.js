import { basket, SECTORS } from "./config.js";

export function pay(w, from, to, amount, type, detail = "") {
  if (
    !Object.hasOwn(w.accounts, from) ||
    !Object.hasOwn(w.accounts, to) ||
    from === to ||
    !Number.isSafeInteger(amount) ||
    amount < 0
  )
    throw Error("ثبت نقدی نامعتبر است");
  if (amount > w.accounts[from]) return false;
  if (amount === 0) return true;
  w.accounts[from] -= amount;
  w.accounts[to] += amount;
  w.ledger.push({ seq: ++w.seq, day: w.day, from, to, amount, type, detail });
  w.daily.flows[type] = (w.daily.flows[type] || 0) + amount;
  if (from === "GOV") w.daily.spending += amount;
  if (to === "GOV") w.daily.revenue += amount;
  return true;
}

export function changeStock(w, inventory, sector, quantity, reason) {
  if (
    !SECTORS.includes(sector) ||
    !Number.isSafeInteger(quantity) ||
    inventory[sector] + quantity < 0
  )
    throw Error("ثبت موجودی کالا نامعتبر است");
  inventory[sector] += quantity;
  w.stockFlows[reason][sector] += Math.abs(quantity);
  w.daily.goods[reason][sector] += Math.abs(quantity);
}
export const physicalFlows = () =>
  Object.fromEntries(
    [
      "produced",
      "consumed",
      "inputs",
      "spoilage",
      "investment",
      "construction",
      "training",
    ].map((k) => [k, basket()]),
  );
export function newDay() {
  return {
    flows: {},
    goods: physicalFlows(),
    sales: basket(),
    volume: basket(),
    wanted: basket(),
    missed: basket(),
    buyers: Object.fromEntries(SECTORS.map((s) => [s, 0])),
    newHires: 0,
    switches: 0,
    layoffs: 0,
    moves: 0,
    delays: 0,
    exits: 0,
    entries: 0,
    revenue: 0,
    spending: 0,
    unmet: 0,
  };
}
// Retain the last three days of postings alongside a replayable opening balance for every account.
export function rollLedger(w) {
  let count = 0;
  while (count < w.ledger.length && w.ledger[count].day < w.day - 2) {
    const t = w.ledger[count++];
    w.opening[t.from] -= t.amount;
    w.opening[t.to] += t.amount;
  }
  if (count) w.ledger = w.ledger.slice(count);
}
export function audit(w) {
  const fail = (m) => {
    throw Error("خطا در تطبیق حساب‌ها: " + m);
  };
  let money = 0;
  for (const amount of Object.values(w.accounts)) {
    if (!Number.isSafeInteger(amount) || amount < 0)
      fail("موجودی حساب نامعتبر است");
    money += amount;
  }
  if (money !== w.moneySupply) fail("حجم پول تطبیق ندارد");
  const replay = { ...w.opening };
  for (const t of w.ledger) {
    if (
      !Number.isSafeInteger(t.amount) ||
      t.amount <= 0 ||
      !Object.hasOwn(replay, t.from) ||
      !Object.hasOwn(replay, t.to)
    )
      fail("ثبت دفتر تراکنش‌ها نامعتبر است");
    replay[t.from] -= t.amount;
    replay[t.to] += t.amount;
    if (replay[t.from] < 0) fail("ماندهٔ منفی پس از ثبت تراکنش");
  }
  for (const [k, v] of Object.entries(w.accounts))
    if (v !== replay[k]) fail("تطبیق ماندهٔ حساب " + k);
  const stores = [...w.firms, ...w.households];
  for (const s of SECTORS) {
    let count = 0;
    for (const entity of stores) {
      const q = entity.inventory[s];
      if (!Number.isSafeInteger(q) || q < 0) fail("موجودی انبار نامعتبر است");
      count += q;
    }
    const f = w.stockFlows;
    if (
      count !==
      w.initialStock[s] +
        f.produced[s] -
        f.consumed[s] -
        f.inputs[s] -
        f.spoilage[s] -
        f.investment[s] -
        f.construction[s] -
        f.training[s]
    )
      fail("تطبیق موجودی کالا " + s);
  }
  const workforce = new Map(w.firms.map((f) => [f.id, 0]));
  const people = new Set();
  for (const c of w.citizens) {
    if (people.has(c.id) || !Object.hasOwn(w.accounts, c.id))
      fail("شناسهٔ شهروند نامعتبر است");
    people.add(c.id);
    if (c.employer !== null) {
      if (!workforce.has(c.employer)) fail("استخدام بدون کارفرما");
      workforce.set(c.employer, workforce.get(c.employer) + 1);
    }
  }
  for (const f of w.firms)
    if (f.employees !== workforce.get(f.id) || (!f.active && f.employees))
      fail("تعداد کارکنان تطبیق ندارد");
  const assigned = new Map();
  for (const h of w.households) {
    if (h.unit !== null) assigned.set(h.unit, h.id);
  }
  if (assigned.size !== w.households.filter((h) => h.unit !== null).length)
    fail("یک واحد به دو خانوار تخصیص یافته است");
  const units = new Set(w.units.map((u) => u.id));
  for (const u of assigned.keys())
    if (!units.has(u)) fail("واحد مسکونی پیدا نشد");
  for (const u of w.units)
    if (u.tenant !== (assigned.get(u.id) ?? null) || (u.tenant && !u.open))
      fail("وضعیت مسکن تطبیق ندارد");
  const installed =
    w.firms.reduce((n, f) => n + f.capital, 0) +
    w.households.reduce((n, h) => n + h.capital, 0);
  if (installed !== w.initialCapital + w.stockFlows.investment.goods)
    fail("سرمایهٔ نصب‌شده تطبیق ندارد");
  return {
    money,
    accounts: Object.keys(w.accounts).length,
    postings: w.seq,
    balanced: true,
  };
}
