import { REGIONS, SECTORS } from "./config.js";

const requireState = (condition, field) => {
  if (!condition) throw Error("ساختار فایل جهان نامعتبر است (" + field + ")");
};
const finite = (obj, keys) =>
  keys.every((k) => typeof obj?.[k] === "number" && Number.isFinite(obj[k]));
const nonnegative = (obj, keys) =>
  finite(obj, keys) && keys.every((k) => obj[k] >= 0);
const region = (n) => Number.isInteger(n) && n >= 0 && n < 4;
const identity = (s, prefix) =>
  typeof s === "string" && new RegExp("^" + prefix + "[0-9]{4,}$").test(s);
const quantities = (obj) =>
  nonnegative(obj, SECTORS) &&
  SECTORS.every((k) => Number.isSafeInteger(obj[k]));
const array = Array.isArray;
const logs = (list) =>
  array(list) &&
  list.every(
    (e) => Number.isSafeInteger(e.day) && typeof e.message === "string",
  );
const flowKeys = [
  "produced",
  "consumed",
  "inputs",
  "spoilage",
  "investment",
  "construction",
  "training",
];
const goods = (record) => flowKeys.every((key) => quantities(record?.[key]));
export function validateStructure(w) {
  requireState(JSON.stringify(w.regions) === JSON.stringify(REGIONS), "نقشه");
  requireState(
    nonnegative(w, ["moneySupply", "initialCapital", "seq", "seed"]) &&
      quantities(w.initialStock) &&
      goods(w.stockFlows),
    "موجودی اولیه",
  );
  requireState(
    array(w.households) &&
      array(w.units) &&
      array(w.firms) &&
      array(w.ledger) &&
      logs(w.interventions) &&
      logs(w.events) &&
      w.events.every((e) => typeof e.type === "string"),
    "داده‌های جهان",
  );
  for (const [list, prefix] of [
    [w.citizens, "C"],
    [w.households, "H"],
    [w.firms, "F"],
    [w.units, "U"],
  ]) {
    requireState(
      new Set(list.map((e) => e.id)).size === list.length &&
        list.every((e) => identity(e.id, prefix) && region(e.region)),
      "شناسه‌ها",
    );
  }
  for (const c of w.citizens) {
    requireState(
      typeof c.name === "string" &&
        identity(c.household, "H") &&
        (c.employer === null || identity(c.employer, "F")) &&
        logs(c.history) &&
        nonnegative(c, [
          "age",
          "skill",
          "risk",
          "saving",
          "need",
          "wellbeing",
          "wage",
          "income",
          "spent",
          "consumed",
          "searchDays",
        ]) &&
        c.need >= 1 &&
        [c.skill, c.risk, c.saving, c.wellbeing].every((n) => n <= 1),
      "شهروند",
    );
  }
  for (const f of w.firms) {
    requireState(
      typeof f.name === "string" &&
        typeof f.active === "boolean" &&
        identity(f.owner, "C") &&
        SECTORS.includes(f.sector) &&
        quantities(f.inventory) &&
        finite(f, ["profit"]) &&
        nonnegative(f, [
          "capital",
          "capacity",
          "employees",
          "productivity",
          "requirement",
          "demand",
          "target",
          "vacancies",
          "revenue",
          "expenses",
          "sold",
          "output",
          "distress",
          "wage",
          "price",
        ]) &&
        f.price >= 1 &&
        f.wage >= 1 &&
        array(f.history) &&
        f.history.every((e) =>
          finite(e, ["day", "price", "sold", "output", "profit"]) &&
          (e.expiredServices === undefined || (Number.isSafeInteger(e.expiredServices) && e.expiredServices >= 0)),
        ),
      "بنگاه",
    );
  }
  for (const h of w.households)
    requireState(
      quantities(h.inventory) &&
        nonnegative(h, ["capital", "income", "spending", "rent"]) &&
        (h.unit === null || identity(h.unit, "U")),
      "خانوار",
    );
  for (const u of w.units)
    requireState(
      u.owner === "GOV" &&
        typeof u.open === "boolean" &&
        nonnegative(u, ["rent", "rank"]) &&
        (u.tenant === null || identity(u.tenant, "H")),
      "مسکن",
    );
  const accounts = new Set([
    "GOV",
    ...w.firms.map((f) => f.id),
    ...w.citizens.map((c) => c.id),
  ]);
  for (const book of [w.accounts, w.opening]) {
    requireState(
      book &&
        Object.keys(book).length === accounts.size &&
        Object.entries(book).every(
          ([id, n]) => accounts.has(id) && Number.isSafeInteger(n) && n >= 0,
        ),
      "حساب‌های نقدی",
    );
  }
  requireState(
    w.ledger.every(
      (t, i) =>
        Number.isSafeInteger(t.day) &&
        t.day <= w.day &&
        t.day >= Math.max(0, w.day - 2) &&
        t.seq === w.seq - w.ledger.length + i + 1 &&
        t.from !== t.to &&
        typeof t.type === "string" &&
        typeof t.detail === "string",
    ),
    "تراکنش‌ها",
  );
  const d = w.daily;
  requireState(
    goods(d.goods) &&
      ["sales", "volume", "wanted", "missed", "buyers"].every((k) =>
        nonnegative(d[k], SECTORS),
      ) &&
      nonnegative(d, [
        "newHires",
        "switches",
        "layoffs",
        "moves",
        "delays",
        "exits",
        "entries",
        "revenue",
        "spending",
        "unmet",
      ]) &&
      d.flows &&
      Object.values(d.flows).every((n) => Number.isSafeInteger(n) && n >= 0),
    "گزارش روزانه",
  );
  requireState(
    w.series.every(
      (m, i) =>
        m.day === i &&
        nonnegative(m, [
          "population",
          "employment",
          "output",
          "cpi",
          "gini",
          "firms",
          "concentration",
          "moves",
          "unhoused",
          "unmet",
          "treasury",
        ]) &&
        nonnegative(m.prices, SECTORS) &&
        array(m.regions) &&
        m.regions.length === 4 &&
        m.regions.every((r) =>
          nonnegative(r, [
            "population",
            "jobs",
            "employment",
            "firms",
            "housing",
            "occupied",
            "output",
            "wealth",
            "foodPrice",
            "resource",
          ]),
        ),
    ),
    "سری زمانی",
  );
}
