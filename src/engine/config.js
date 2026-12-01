export const SECTORS = ["food", "materials", "goods", "services"];
export const LABELS = {
  food: "کشاورزی",
  materials: "مواد اولیه",
  goods: "صنعت",
  services: "خدمات",
};
export const BASE = { food: 300, materials: 160, goods: 600, services: 480 };
export const RATE = { food: 4.7, materials: 5.2, goods: 2.4, services: 2.0 };
export const basket = () => ({ food: 0, materials: 0, goods: 0, services: 0 });
export const REGIONS = [
  {
    id: 0,
    name: "Alder Bay",
    x: 0.23,
    y: 0.36,
    resource: 1.04,
    terrain: "Estuary",
    code: "AB",
  },
  {
    id: 1,
    name: "Northbank",
    x: 0.66,
    y: 0.25,
    resource: 1.18,
    terrain: "Highlands",
    code: "NB",
  },
  {
    id: 2,
    name: "Cedar Vale",
    x: 0.49,
    y: 0.68,
    resource: 1.12,
    terrain: "Lowlands",
    code: "CV",
  },
  {
    id: 3,
    name: "Eastmere",
    x: 0.83,
    y: 0.66,
    resource: 0.85,
    terrain: "Coast",
    code: "EM",
  },
];
export const RULES = {
  incomeTax: ["مالیات بر درآمد", 12, 0, 50, 1, "%"],
  corporateTax: ["مالیات شرکت‌ها", 12, 0, 50, 1, "%"],
  salesTax: ["مالیات بر مصرف", 3, 0, 40, 1, "%"],
  minWage: ["حداقل دستمزد", 3, 0, 30, 0.5, "¤"],
  benefit: ["مقرری بیکاری", 1.5, 0, 20, 0.5, "¤"],
  transfer: ["پرداخت همگانی", 0, 0, 20, 0.5, "¤"],
  publicBuild: ["بودجهٔ ساخت مسکن", 0, 0, 200, 5, "¤"],
  training: ["بودجهٔ آموزش", 0, 0, 100, 5, "¤"],
  subsidy: ["یارانهٔ روزانهٔ هر بنگاه", 0, 0, 20, 0.5, "¤"],
  propertyTax: ["مالیات بر سرمایهٔ بنگاه", 0, 0, 4, 0.1, "%"],
  technology: ["بهره‌وری نیروی کار", 1, 0.25, 3, 0.05, "×"],
  housingRelease: ["سهم مسکن قابل اجاره", 100, 25, 100, 1, "%"],
  resourceYield: ["بازده منابع", 1, 0.2, 2, 0.05, "×"],
  supplyAccess: ["دسترسی به زنجیرهٔ تأمین", 1, 0.1, 1, 0.05, "×"],
  entryRate: ["احتمال تأسیس بنگاه", 0.3, 0, 1, 0.05, ""],
  mobility: ["امکان جابه‌جایی خانوار", 0.35, 0, 1, 0.05, ""],
  regionalJobs: ["بهره‌وری کرانهٔ شمالی", 1, 0.5, 3, 0.05, "×"],
  visibility: ["تعداد پیشنهادهای قابل بررسی", 3, 1, 16, 1, ""],
  freight: ["ضریب هزینهٔ مسافت", 1, 0, 5, 0.25, "×"],
};
export const defaults = () =>
  Object.fromEntries(Object.entries(RULES).map(([k, v]) => [k, v[1]]));
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export function random(w) {
  w.rng = (Math.imul(w.rng, 1664525) + 1013904223) >>> 0;
  return w.rng / 4294967296;
}
export const integer = (w, n) => Math.floor(random(w) * n);
export function shuffled(w, list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = integer(w, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
export function event(w, type, message) {
  w.events.push({ day: w.day, type, message });
  if (w.events.length > 600) w.events.shift();
}
export function decision(w, c, message) {
  c.history.push({ day: w.day, message });
  if (c.history.length > 8) c.history.shift();
}
export const distance = (w, a, b) =>
  Math.hypot(w.regions[a].x - w.regions[b].x, w.regions[a].y - w.regions[b].y);
export function id(prefix, n) {
  return prefix + String(n + 1).padStart(4, "0");
}
