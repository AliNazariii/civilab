import { SECTORS, LABELS } from "../engine/config.js";
import { regionNames } from "../engine/names.js";
import { cash, fmt, datum, sectionHead, table, entityLink } from "./common.js";

export function laborBook(w, selector) {
  const firms = w.firms.filter((f) => f.active),
    workers = w.citizens.filter((c) => c.employer);
  const wages = workers.map((c) => c.wage).sort((a, b) => a - b);
  const pct = (p) => wages[Math.floor((wages.length - 1) * p)] || 0;
  const metrics = w.series.at(-1);
  return (
    '<section class="panel">' +
    sectionHead("بازار کار", selector) +
    '<div class="data-grid">' +
    datum("فرصت شغلی باز", metrics.vacancies) +
    datum("نرخ بیکاری", fmt(metrics.unemployment, 1) + "٪") +
    datum("انتظار تا استخدام", fmt(metrics.hiringDelay, 1) + " روز") +
    datum("استخدام امروز", metrics.newHires) +
    datum("چارک اول دستمزد", cash(pct(0.25))) +
    datum("میانهٔ دستمزد", cash(pct(0.5))) +
    datum("چارک سوم دستمزد", cash(pct(0.75))) +
    "</div>" +
    table(
      ["بخش تولید", "شاغلان", "فرصت‌های باز"],
      SECTORS.map((s) => {
        const group = firms.filter((f) => f.sector === s);
        return [
          LABELS[s],
          group.reduce((n, f) => n + f.employees, 0),
          group.reduce((n, f) => n + f.vacancies, 0),
        ];
      }),
    ) +
    '<h3 class="subhead inset">پیشنهادهای شغلی باز</h3>' +
    table(
      ["کارفرما", "منطقه", "تعداد فرصت", "دستمزد پیشنهادی", "حداقل مهارت"],
      firms
        .filter((f) => f.vacancies > 0)
        .sort((a, b) => b.wage - a.wage)
        .map((f) => [
          entityLink(f.id, f.name),
          regionNames[f.region],
          f.vacancies,
          cash(f.wage),
          fmt(f.requirement, 2),
        ]),
      "در حال حاضر فرصت شغلی بازی وجود ندارد.",
    ) +
    "</section>"
  );
}
export function housingBook(w, selector) {
  const households = w.households,
    units = w.units,
    open = units.filter((u) => u.open),
    occupied = open.filter((u) => u.tenant);
  const totalRent = households.reduce((n, h) => n + h.rent, 0),
    totalPay = households.reduce((n, h) => n + h.income, 0);
  return (
    '<section class="panel">' +
    sectionHead("بازار مسکن", selector) +
    '<div class="data-grid">' +
    datum("کل مسکن عمومی", units.length) +
    datum("خانه‌های آمادهٔ اجاره", open.length - occupied.length) +
    datum("خانوارهای بدون مسکن", households.length - occupied.length) +
    datum("اجارهٔ وصول‌شده", cash(totalRent)) +
    datum(
      "اجاره به کل دستمزد",
      totalPay ? fmt((100 * totalRent) / totalPay, 1) + "٪" : "—",
    ) +
    "</div>" +
    table(
      [
        "سکونتگاه",
        "واحد قابل‌اجاره",
        "واحد دارای مستأجر",
        "میانگین اجارهٔ پیشنهادی",
        "خانوار بدون مسکن",
      ],
      w.regions.map((r) => {
        const local = open.filter((u) => u.region === r.id);
        return [
          regionNames[r.id],
          local.length,
          local.filter((u) => u.tenant).length,
          local.length
            ? cash(local.reduce((n, u) => n + u.rent, 0) / local.length)
            : "—",
          households.filter((h) => h.region === r.id && !h.unit).length,
        ];
      }),
    ) +
    '<p class="hint">مالک همهٔ واحدها ' +
    entityLink("GOV", "خزانهٔ عمومی") +
    " است. اجاره از حساب اعضای خانوار پرداخت می‌شود.</p></section>"
  );
}
