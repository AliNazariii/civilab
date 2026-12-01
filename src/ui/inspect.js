import { LABELS, SECTORS } from "../engine/config.js";
import { esc, fmt, cash, datum, table, entityLink, icon } from "./common.js";
import { regionNames, numberFa } from "../engine/names.js";
import { transactions } from "./views.js";
export function inspect(w, id) {
  const part = (h, body) => '<h3 class="subhead">' + h + "</h3>" + body;
  const grid = (pairs) =>
    '<div class="data-grid">' +
    pairs.map(([l, v]) => datum(l, v)).join("") +
    "</div>";
  if (id === "GOV")
    return {
      title: "خزانهٔ عمومی",
      body:
        grid([
          ["وجه نقد", cash(w.accounts.GOV)],
          ["دریافتی‌های امروز", cash(w.daily.revenue)],
          ["پرداخت‌های امروز", cash(w.daily.spending)],
          ["واحدهای اجاره‌ای", fmt(w.units.length)],
        ]) + part("تراکنش‌های اخیر", transactions(w, id, 30)),
    };
  const c = w.citizens.find((x) => x.id === id);
  if (c) {
    const h = w.households.find((x) => x.id === c.household),
      f = w.firms.find((x) => x.id === c.employer),
      owned = w.firms.filter((f) => f.active && f.owner === id);
    return {
      title: c.name,
      body:
        '<p class="meta">' +
        esc(id) +
        " · " +
        esc(regionNames[c.region]) +
        "</p>" +
        grid([
          ["سن", c.age],
          ["شاخص مهارت", fmt(c.skill, 2)],
          ["دستمزد روزانه", cash(c.wage)],
          ["دارایی نقدی", cash(w.accounts[id])],
          ["خوراک مصرفی", numberFa(c.consumed) + " / " + numberFa(c.need)],
          ["تأمین نیاز غذایی", fmt(c.wellbeing * 100, 1) + "٪"],
          ["مدت جست‌وجوی کار", numberFa(c.searchDays) + " روز"],
          ["خریدهای امروز", cash(c.spent)],
        ]) +
        '<div class="inset">' +
        part(
          "خانوار و اشتغال",
          entityLink(c.household) +
            " · " +
            esc(h.unit || "بدون مسکن") +
            " · " +
            (f ? entityLink(f.id, f.name) : "جویای کار"),
        ) +
        (owned.length
          ? part(
              "مالکیت بنگاه",
              owned.map((x) => entityLink(x.id, x.name)).join(" · "),
            )
          : "") +
        "</div>" +
        part(
          "تصمیم‌های اخیر",
          c.history.length
            ? table(
                ["روز", "تصمیم"],
                c.history
                  .slice()
                  .reverse()
                  .map((e) => [e.day, esc(e.message)]),
              )
            : '<p class="hint">هنوز تصمیمی برای جست‌وجوی شغل ثبت نشده است.</p>',
        ) +
        part("تراکنش‌های اخیر", transactions(w, id, 28)),
    };
  }
  const f = w.firms.find((x) => x.id === id);
  if (f)
    return {
      title: f.name,
      body:
        '<p class="meta">' +
        esc(id) +
        " · " +
        LABELS[f.sector] +
        " · " +
        esc(regionNames[f.region]) +
        " · " +
        (f.active ? "فعال" : "منحل‌شده") +
        "</p>" +
        grid([
          ["وجه نقد", cash(w.accounts[id])],
          ["سرمایهٔ نصب‌شده", fmt(f.capital)],
          ["کارکنان", fmt(f.employees)],
          ["فرصت‌های شغلی خالی", fmt(f.vacancies)],
          ["دستمزد پیشنهادی", cash(f.wage)],
          ["قیمت پیشنهادی", cash(f.price)],
          ["تولید امروز", fmt(f.output)],
          ["مازاد عملیاتی", cash(f.profit)],
          ["فروش امروز", cash(f.revenue)],
          ["مخارج عملیاتی", cash(f.expenses)],
        ]) +
        '<p class="hint">مالک ' +
        entityLink(f.owner) +
        "</p>" +
        part(
          "موجودی انبار",
          table(
            ["کالا", "تعداد واحد"],
            SECTORS.map((s) => [LABELS[s], fmt(f.inventory[s])]),
          ),
        ) +
        part("تراکنش‌های اخیر", transactions(w, id, 30)),
    };
  const h = w.households.find((x) => x.id === id);
  if (h)
    return {
      title: "خانوار " + id,
      body:
        grid([
          ["سکونتگاه", regionNames[h.region]],
          ["مسکن", h.unit || "بدون مسکن"],
          ["اجارهٔ روزانه", cash(h.rent)],
          ["مجموع دستمزد ناخالص", cash(h.income)],
          ["مخارج خرید", cash(h.spending)],
          [
            "موجودی اعضا",
            cash(h.members.reduce((a, k) => a + w.accounts[k], 0)),
          ],
          ["سرمایهٔ منتقل‌شده", fmt(h.capital)],
        ]) +
        part(
          "اعضا",
          h.members
            .map((k) => entityLink(k, w.citizens.find((c) => c.id === k).name))
            .join(" · "),
        ) +
        part("تراکنش‌های اعضا", transactions(w, h.members, 30)),
    };
  return {
    title: "حساب در دسترس نیست",
    body: '<p class="hint">این حساب در جهان فعلی وجود ندارد.</p>',
  };
}
