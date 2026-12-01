import { LABELS, SECTORS, RULES } from "../engine/config.js";
import {
  regionNames,
  terrains,
  regionCodes,
  numberFa,
  layerNames,
  flowNames,
  eventNames,
} from "../engine/names.js";
import { laborBook, housingBook } from "./factor-markets.js";
import { PRESETS } from "../engine/experiments.js";
import {
  esc,
  fmt,
  cash,
  icon,
  btn,
  ib,
  choose,
  sectionHead,
  datum,
  table,
  entityLink,
  keys,
  metricValue,
  spark,
  lineChart,
} from "./common.js";
const layers = [
  "Activity",
  "Population",
  "Employment",
  "Firms",
  "Resources",
  "Wealth",
  "Housing",
];

export const headings = {
  overview: [
    "نمای کلی جهان",
    "زندگی شهروندان، بازارها و سکونتگاه‌های جزایر نیمروز را دنبال کنید.",
  ],
  atlas: [
    "اطلس سکونتگاه‌ها",
    "یک سکونتگاه را برای بررسی جمعیت، بنگاه‌ها و مسکن انتخاب کنید.",
  ],
  agents: [
    "فهرست عامل‌ها",
    "حساب‌ها و تصمیم‌های هر شهروند، خانوار یا بنگاه را بررسی کنید.",
  ],
  markets: [
    "بازارها",
    "قیمت‌های پیشنهادی، خریدها و سفارش‌های تأمین‌نشده را بررسی کنید.",
  ],
  ledger: [
    "دفتر تراکنش‌ها",
    "مسیر پول را از پرداخت‌کننده تا دریافت‌کننده دنبال کنید. مبالغ برحسب واحد پول مدل (¤) هستند.",
  ],
  policy: [
    "سیاست‌گذاری",
    "یک قاعده را همین امروز تغییر دهید یا اجرای آن را برای آینده زمان‌بندی کنید.",
  ],
  experiments: [
    "میز آزمایش",
    "دو نسخه از یک جهان را با قواعد متفاوت مقایسه کنید.",
  ],
  flows: [
    "جریان‌های اقتصادی",
    "جریان امروز پول، کالا و نیروی کار را دنبال کنید.",
  ],
  trends: [
    "شاخص‌های اقتصادی",
    "تغییرات روزانه را ببینید و سکونتگاه‌ها را با هم مقایسه کنید.",
  ],
};
export function cards(w) {
  const m = w.series.at(-1),
    past = w.series.at(-2),
    window = w.series.slice(-22);
  return (
    '<div class="metrics">' +
    [
      ["population", "جمعیت", "people", "#5b7953", "شهروند"],
      ["employment", "اشتغال", "work", "#438579", "از نیروی کار"],
      ["output", "تولید واقعی", "output", "#bf8056", "واحد به قیمت پایه"],
      ["cpi", "شاخص قیمت", "chart", "#7387a1", "مبنای شاخص ۱۰۰"],
    ]
      .map(([k, label, ic, color, unit]) => {
        const current = metricValue(k, m[k]),
          delta = past ? m[k] - past[k] : 0;
        const change =
          k === "population"
            ? "۴ سکونتگاه"
            : (delta > 0 ? "+" : "") +
              fmt(delta, k === "output" ? 0 : 1) +
              (k === "employment" ? " واحد درصد" : "") +
              " نسبت به دیروز";
        return (
          '<article class="metric" style="--tint:' +
          color +
          '"><div class="metric-label"><span class="metric-icon">' +
          icon(ic, 15) +
          "</span>" +
          label +
          '</div><div class="metric-value">' +
          current +
          '</div><div class="metric-foot"><span>' +
          esc(change) +
          "</span>" +
          spark(
            window.map((v) => v[k]),
            color,
          ) +
          '</div><span class="sr">' +
          esc(unit) +
          "</span></article>"
        );
      })
      .join("") +
    "</div>"
  );
}
export function mapView(w, s) {
  const r = w.regions[s.region],
    m = w.series.at(-1).regions[s.region];
  const legend = {
    Activity: "شاغلان و بنگاه‌های فعال",
    Population: "جمعیت ساکن",
    Employment: "نرخ اشتغال",
    Firms: "بنگاه‌های فعال",
    Resources: "ذخایر نسبی منابع",
    Wealth: "مجموع موجودی ساکنان",
    Housing: "خانه‌های مسکونی از کل قابل‌اجاره",
  };
  return (
    '<div class="map-grid"><section class="panel map-panel">' +
    sectionHead(
      "اطلس تمدن",
      '<div class="select-icon">' +
        icon("layers", 15) +
        choose(
          "layer",
          "لایهٔ نقشه",
          layers.map((k) => [k, layerNames[k]]),
          s.layer,
        ) +
        "</div>",
    ) +
    '<div class="map-wrap"><div id="atlas"></div><div class="map-tools">' +
    ib("zoom-in", "بزرگ‌نمایی", "plus") +
    ib("zoom-out", "کوچک‌نمایی", "minus") +
    ib("reset-view", "بازنشانی نقشه", "focus") +
    "</div></div>" +
    '<div class="map-foot"><span><i class="legend-dot green"></i>' +
    legend[s.layer] +
    '</span><span class="route-key">مسیر رفت‌وآمد شغلی</span><span class="mono zoom-scale">' +
    fmt(s.zoom, 1) +
    "×</span></div></section>" +
    '<section class="panel region"><div class="region-top"><span class="region-kicker">' +
    icon("pin", 14) +
    ' سکونتگاه منتخب</span><span class="region-code">' +
    regionCodes[r.id] +
    "</span></div>" +
    "<h2>" +
    esc(regionNames[r.id]) +
    '</h2><p class="region-sub">' +
    terrains[r.id] +
    '</p><div class="region-stats">' +
    [
      ["people", "ساکنان", fmt(m.population)],
      ["work", "اشتغال", fmt(m.employment, 1) + "٪"],
      ["market", "بنگاه‌های فعال", fmt(m.firms)],
      [
        "home",
        "خانه‌های مسکونی",
        numberFa(m.occupied) + " / " + numberFa(m.housing),
      ],
    ]
      .map(
        ([i, k, v]) =>
          "<div><span>" + icon(i, 16) + k + "</span><b>" + v + "</b></div>",
      )
      .join("") +
    "</div>" +
    btn("region-detail", "بررسی سکونتگاه", "pin", "outline region-more") +
    "</section></div>"
  );
}
export function trends(w, s, full = false) {
  const regionOptions = [
    ["all", "همهٔ سکونتگاه‌ها"],
    ...w.regions.map((r) => [r.id, regionNames[r.id]]),
    ["compare", "مقایسهٔ سکونتگاه‌ها"],
  ];
  const regional = s.trendRegion !== "all";
  const allowed = regional
    ? ["output", "employment", "population", "wealth"]
    : [
        "output",
        "employment",
        "cpi",
        "gini",
        "unmet",
        "firms",
        "treasury",
        "concentration",
      ];
  const k = allowed.includes(s.chartKey) ? s.chartKey : "output";
  const rows = (w.day ? w.series.slice(1) : w.series).slice(-(s.range || 30));
  const colors = ["#398577", "#b5774e", "#6a80a4", "#ac8c37"];
  const lines =
    s.trendRegion === "compare"
      ? w.regions.map((r, i) => ({
          name: regionNames[r.id],
          color: colors[i],
          values: rows.map((m) => m.regions[i][k]),
        }))
      : [
          {
            name: keys[k],
            color: colors[0],
            values: rows.map((m) =>
              regional ? m.regions[Number(s.trendRegion)][k] : m[k],
            ),
          },
        ];
  return (
    '<section class="panel trends">' +
    sectionHead(
      full ? "سری زمانی" : "نبض اقتصاد",
      choose(
        "range",
        "بازهٔ زمانی",
        [
          [14, "۱۴ روز"],
          [30, "۳۰ روز"],
          [90, "۹۰ روز"],
          [365, "۳۶۵ روز"],
        ],
        s.range,
      ),
    ) +
    '<div class="chart-options">' +
    choose(
      "chartKey",
      "شاخص",
      allowed.map((x) => [x, keys[x]]),
      k,
    ) +
    (full
      ? choose(
          "trendRegion",
          "مقایسهٔ شاخص‌های منطقه‌ای",
          regionOptions,
          s.trendRegion,
        )
      : "") +
    "</div>" +
    lineChart(lines, rows[0].day, w.interventions) +
    '<div class="chart-key">' +
    lines
      .map(
        (l) =>
          '<span><i style="background:' +
          l.color +
          '"></i>' +
          esc(l.name) +
          "</span>",
      )
      .join("") +
    "</div></section>"
  );
}
export function timeline(w, all = false) {
  const events = [...w.events].reverse().slice(0, all ? 120 : 4);
  return (
    '<section class="panel">' +
    sectionHead(
      "رویدادها",
      all ? "" : ib("timeline", "نمایش همهٔ رویدادها", "expand"),
    ) +
    '<ol class="timeline">' +
    events
      .map(
        (e) =>
          '<li><span class="event-mark">' +
          icon(
            e.type === "Policy"
              ? "policy"
              : e.type === "Enterprise"
                ? "market"
                : e.type === "Census"
                  ? "people"
                  : "flag",
            14,
          ) +
          "</span><div><small>روز " +
          numberFa(e.day) +
          " · " +
          esc(eventNames[e.type] || e.type) +
          "</small><p>" +
          esc(e.message) +
          "</p></div></li>",
      )
      .join("") +
    "</ol></section>"
  );
}
export function directory(w, s) {
  const type = s.agentType,
    q = s.query.trim().toLowerCase(),
    list = w[type];
  const filtered = list.filter(
    (a) =>
      (s.dirRegion === "all" || a.region === Number(s.dirRegion)) &&
      (!q ||
        (a.id + " " + (a.name || "") + " " + (a.sector || ""))
          .toLowerCase()
          .includes(q)),
  );
  const size = 20,
    pages = Math.max(1, Math.ceil(filtered.length / size));
  s.page = Math.min(s.page, pages);
  const items = filtered.slice((s.page - 1) * size, s.page * size);
  let rows, head;
  if (type === "citizens") {
    head = ["شهروند", "سکونتگاه", "اشتغال", "دستمزد روزانه", "وجه نقد"];
    rows = items.map((c) => [
      entityLink(c.id, c.name) + "<small>" + esc(c.id) + "</small>",
      esc(regionNames[c.region]),
      c.employer ? entityLink(c.employer) : "جویای کار",
      cash(c.wage),
      cash(w.accounts[c.id]),
    ]);
  } else if (type === "firms") {
    head = ["بنگاه", "بخش بازار", "سکونتگاه", "کارکنان", "وجه نقد"];
    rows = items.map((f) => [
      entityLink(f.id, f.name) + "<small>" + esc(f.id) + "</small>",
      LABELS[f.sector],
      esc(regionNames[f.region]),
      fmt(f.employees),
      cash(w.accounts[f.id]),
    ]);
  } else {
    head = ["خانوار", "سکونتگاه", "اعضا", "مسکن", "موجودی اعضا"];
    rows = items.map((h) => [
      entityLink(h.id),
      esc(regionNames[h.region]),
      fmt(h.members.length),
      esc(h.unit || "بدون مسکن"),
      cash(h.members.reduce((a, id) => a + w.accounts[id], 0)),
    ]);
  }
  return (
    '<section class="panel">' +
    sectionHead(
      "فهرست عامل‌ها",
      '<span class="meta">' + fmt(filtered.length) + " رکورد</span>",
    ) +
    '<div class="filters">' +
    choose(
      "agentType",
      "نوع عامل",
      [
        ["citizens", "شهروندان"],
        ["firms", "بنگاه‌ها"],
        ["households", "خانوارها"],
      ],
      type,
    ) +
    choose(
      "dirRegion",
      "انتخاب سکونتگاه",
      [
        ["all", "همهٔ سکونتگاه‌ها"],
        ...w.regions.map((r) => [r.id, regionNames[r.id]]),
      ],
      s.dirRegion,
    ) +
    '<label class="search">' +
    icon("search", 15) +
    '<input type="search" id="query" placeholder="جست‌وجوی نام یا شناسه" aria-label="جست‌وجوی نام یا شناسه" value="' +
    esc(s.query) +
    '"></label></div>' +
    table(head, rows) +
    '<div class="pager">' +
    btn("prev", "قبلی", "", "outline") +
    "<span>صفحهٔ " +
    numberFa(s.page) +
    " از " +
    numberFa(pages) +
    "</span>" +
    btn("next", "بعدی", "", "outline") +
    "</div></section>"
  );
}
export function transactions(w, entity = "", limit = 100, kind = "all") {
  const ids = new Set(Array.isArray(entity) ? entity : [entity]);
  const rows = [];
  for (let i = w.ledger.length - 1; i >= 0 && rows.length < limit; i--) {
    const t = w.ledger[i];
    if (entity && !ids.has(t.from) && !ids.has(t.to)) continue;
    if (kind !== "all" && t.type !== kind) continue;
    rows.push([
      numberFa(t.seq),
      "روز " + numberFa(t.day),
      esc(flowNames[t.type] || t.type),
      entityLink(t.from),
      entityLink(t.to),
      cash(t.amount),
      esc(t.detail || "—"),
    ]);
  }
  return table(
    ["شمارهٔ ثبت", "روز", "نوع", "پرداخت‌کننده", "دریافت‌کننده", "مبلغ", "شرح"],
    rows,
    "تراکنشی با این مشخصات در روزهای نگهداری‌شده پیدا نشد.",
  );
}
export function ledger(w, s) {
  const types = [...new Set(w.ledger.map((t) => t.type))].sort();
  return (
    '<section class="panel">' +
    sectionHead(
      "ثبت‌های نقدی",
      btn("export-ledger", "دریافت CSV", "download", "outline"),
    ) +
    '<div class="filters">' +
    choose(
      "ledgerType",
      "نوع تراکنش",
      [["all", "همهٔ تراکنش‌ها"], ...types.map((k) => [k, flowNames[k] || k])],
      s.ledgerType,
    ) +
    '<label class="search">' +
    icon("search", 15) +
    '<input id="ledgerAccount" placeholder="شناسهٔ دقیق حساب" aria-label="شناسهٔ دقیق حساب" value="' +
    esc(s.ledgerAccount) +
    '"></label></div><p class="hint">آخرین ۱۰۰ نتیجه از ' +
    fmt(w.ledger.length) +
    " تراکنش در سه روز اخیر. فایل خروجی جهان شامل موجودی آغاز دوره نیز هست.</p>" +
    transactions(w, s.ledgerAccount.trim().toUpperCase(), 100, s.ledgerType) +
    "</section>"
  );
}
export function markets(w, s) {
  const selector = choose(
    "sector",
    "بخش بازار",
    [
      ...SECTORS.map((k) => [k, LABELS[k]]),
      ["labor", "بازار کار"],
      ["housing", "بازار مسکن"],
    ],
    s.sector,
  );
  if (s.sector === "labor") return laborBook(w, selector);
  if (s.sector === "housing") return housingBook(w, selector);
  const f = w.firms.filter((f) => f.active && f.sector === s.sector),
    d = w.daily,
    sec = s.sector;
  const traded = d.volume[sec];
  const ranked = [...f].sort((a, b) => b.sold - a.sold),
    sum = ranked.reduce((n, f) => n + f.sold, 0);
  return (
    '<section class="panel">' +
    sectionHead("دفتر بازار", selector) +
    '<div class="data-grid">' +
    datum("درخواست‌های خرید", fmt(d.buyers[sec])) +
    datum("تعداد درخواستی", fmt(d.wanted[sec])) +
    datum("تعداد تأمین‌نشده", fmt(d.missed[sec])) +
    datum("تعداد معامله‌شده", fmt(traded)) +
    datum(
      "موجودی پایان روز",
      fmt(f.reduce((n, f) => n + f.inventory[sec], 0)),
    ) +
    datum(
      "شاخص تمرکز فروشندگان",
      fmt(sum ? ranked.reduce((n, f) => n + (f.sold / sum) ** 2, 0) : 0, 3),
    ) +
    "</div>" +
    table(
      [
        "فروشنده",
        "سکونتگاه",
        "قیمت پیشنهادی",
        "موجودی انبار",
        "تعداد فروش",
        "سهم از حجم فروش",
      ],
      ranked.map((f) => [
        entityLink(f.id, f.name),
        esc(regionNames[f.region]),
        cash(f.price),
        fmt(f.inventory[sec]),
        fmt(f.sold),
        fmt((100 * f.sold) / (sum || 1), 1) + "٪",
      ]),
    ) +
    "</section>"
  );
}
export function policy(w, s) {
  const key = s.rule,
    rule = RULES[key];
  return (
    '<div class="details-grid"><section class="panel">' +
    sectionHead("تغییر سیاست") +
    '<form id="policyForm" class="form"><label>قاعدهٔ اقتصادی' +
    choose(
      "rule",
      "قاعدهٔ اقتصادی",
      Object.entries(RULES).map(([k, r]) => [k, r[0]]),
      key,
    ) +
    "</label>" +
    '<div class="data-grid compact">' +
    datum("مقدار فعلی", numberFa(w.policy[key] + " " + rule[5])) +
    datum("بازهٔ مجاز", numberFa(rule[2] + " – " + rule[3] + " " + rule[5])) +
    "</div><label>مقدار جدید (" +
    esc(rule[5] || "نسبت") +
    ')<input required type="text" inputmode="decimal" id="policyValue" value="' +
    numberFa(w.policy[key]) +
    '"></label><label>روز اجرا<input required type="text" inputmode="numeric" id="effective" value="' +
    numberFa(w.day) +
    '"></label>' +
    '<p class="hint">سیاست امروز بلافاصله ثبت می‌شود و در گام بعد بر تصمیم‌ها اثر می‌گذارد. سیاست آینده پیش از بازشدن بازار آن روز اجرا می‌شود.</p><button class="primary" type="submit">' +
    icon("policy") +
    'اعمال سیاست</button></form></section><section class="panel">' +
    sectionHead("سیاست‌های زمان‌بندی‌شده") +
    (w.scheduled.length
      ? table(
          ["روز", "قاعده", "مقدار"],
          w.scheduled.flatMap((x) =>
            Object.entries(x.changes).map(([k, v]) => [
              x.day,
              esc(RULES[k][0]),
              numberFa(v),
            ]),
          ),
        )
      : '<p class="empty">سیاستی برای روزهای آینده ثبت نشده است.</p>') +
    '<div class="inset">' +
    datum("بذر جهان", numberFa(w.seed)) +
    datum("جمعیت اولیه", fmt(w.citizens.length)) +
    '<p class="hint">جمعیت و بذر را هنگام ساخت جهان انتخاب می‌کنید.</p></div></section></div>' +
    timeline(w)
  );
}
export function experiments(w, s) {
  const preset = PRESETS.find((p) => p.id === s.preset),
    result = s.comparison;
  let html =
    '<div class="details-grid"><section class="panel">' +
    sectionHead("مقایسهٔ جفت‌شده") +
    '<div class="form"><label>سناریوی آزمایش' +
    choose(
      "preset",
      "سناریوی آزمایش",
      PRESETS.map((p) => [p.id, p.name]),
      s.preset,
    ) +
    "</label><label>مدت مشاهده" +
    choose(
      "horizon",
      "مدت مشاهده",
      [
        [7, "۷ روز"],
        [14, "۱۴ روز"],
        [30, "۳۰ روز"],
        [60, "۶۰ روز"],
      ],
      s.horizon,
    ) +
    '</label><div class="inset">' +
    datum("گروه کنترل", "جهان فعلی با قواعد کنونی") +
    datum("گروه آزمایش", preset.intervention) +
    '</div><button class="primary" data-act="compare" ' +
    (s.busy ? "disabled" : "") +
    ">" +
    icon("experiment") +
    (s.busy ? "در حال مقایسه…" : "اجرای مقایسه") +
    '</button></div></section><section class="panel">' +
    sectionHead("پرسش پژوهش") +
    '<div class="prose"><p class="question">' +
    esc(preset.question) +
    "</p><h3>فرضیه</h3><p>" +
    esc(preset.hypothesis) +
    "</p><details><summary>فرض‌ها و محدودیت‌ها</summary><p>" +
    esc(preset.assumptions) +
    "</p><p>" +
    esc(preset.limitations) +
    "</p></details></div></section></div>";
  if (result) {
    const k = s.compareMetric;
    const a = result.control,
      b = result.treatment;
    html +=
      '<section class="panel">' +
      sectionHead(
        "نتایج مقایسه",
        choose(
          "compareMetric",
          "شاخص مقایسه",
          preset.metrics.map((x) => [x, keys[x]]),
          k,
        ),
      ) +
      lineChart(
        [
          { name: "گروه کنترل", values: a.map((x) => x[k]), color: "#387d6c" },
          { name: "گروه آزمایش", values: b.map((x) => x[k]), color: "#bd764a" },
        ],
        a[0].day,
      ) +
      '<div class="chart-key"><span><i style="background:#387d6c"></i>گروه کنترل</span><span><i style="background:#bd764a"></i>گروه آزمایش</span></div>' +
      table(
        ["شاخص در روز پایانی", "گروه کنترل", "گروه آزمایش", "اختلاف"],
        preset.metrics.map((k) => [
          keys[k],
          metricValue(k, a.at(-1)[k]),
          metricValue(k, b.at(-1)[k]),
          fmt(b.at(-1)[k] - a.at(-1)[k], 3),
        ]),
      ) +
      '<p class="hint">' +
      esc(preset.interpretation) +
      "</p></section>";
  }
  return (
    html +
    '<section class="panel">' +
    sectionHead("نتایج آزمایش با چند بذر") +
    '<p class="hint">برای مشاهدهٔ توزیع اختلاف‌ها، سنجش حساسیت و دستورهای بازتولید، <a href="./docs/EXPERIMENTS.html" target="_blank" rel="noopener">دفتر آزمایش‌ها</a> را بخوانید.</p></section>'
  );
}
export function flows(w) {
  const d = w.daily,
    groups = Object.entries(d.flows).sort((a, b) => b[1] - a[1]);
  return (
    '<div class="details-grid"><section class="panel">' +
    sectionHead(
      "جریان‌های پولی",
      '<span class="meta">روز ' + numberFa(w.day) + "</span>",
    ) +
    '<div class="bars">' +
    groups
      .map(
        ([k, v]) =>
          "<div><label>" +
          esc(flowNames[k] || k) +
          "<b>" +
          cash(v) +
          '</b></label><div class="track"><i style="width:' +
          (100 * v) / groups[0][1] +
          '%"></i></div></div>',
      )
      .join("") +
    '</div></section><div class="stack"><section class="panel">' +
    sectionHead("جابه‌جایی نیروی کار") +
    '<div class="data-grid">' +
    datum("استخدام‌ها", d.newHires) +
    datum("تغییر کارفرما", d.switches) +
    datum("تعدیل نیرو", d.layoffs) +
    datum("جابه‌جایی خانوار", d.moves) +
    '</div></section><section class="panel">' +
    sectionHead("جریان کالا") +
    table(
      ["بخش بازار", "تولید", "مصرف واسطه‌ای", "مصرف نهایی", "ضایعات"],
      SECTORS.map((s) => [
        LABELS[s],
        fmt(d.goods.produced[s]),
        fmt(d.goods.inputs[s]),
        fmt(d.goods.consumed[s]),
        fmt(d.goods.spoilage[s]),
      ]),
    ) +
    '<p class="hint">تولید هر کالای صنعتی به یک واحد مادهٔ اولیه نیاز دارد. مصارف سرمایه‌گذاری، مسکن و آموزش در گزارش روزانهٔ جهان ثبت می‌شوند.</p></section></div></div>'
  );
}
export function renderPage(w, s) {
  switch (s.tab) {
    case "overview":
      return (
        cards(w) +
        mapView(w, s) +
        '<div class="lower-grid">' +
        trends(w, s) +
        timeline(w) +
        "</div>"
      );
    case "atlas":
      return mapView(w, s) + regionalTable(w);
    case "agents":
      return directory(w, s);
    case "markets":
      return markets(w, s);
    case "ledger":
      return ledger(w, s);
    case "policy":
      return policy(w, s);
    case "experiments":
      return experiments(w, s);
    case "flows":
      return flows(w);
    case "trends":
      return cards(w) + trends(w, s, true) + regionalTable(w);
  }
}
function regionalTable(w) {
  return (
    '<section class="panel">' +
    sectionHead("مقایسهٔ منطقه‌ای") +
    table(
      [
        "سکونتگاه",
        "ساکنان",
        "اشتغال",
        "تولید واقعی",
        "میانگین موجودی",
        "میانگین قیمت پیشنهادی خوراک",
      ],
      w.regions.map((r, i) => {
        const a = w.series.at(-1).regions[i];
        return [
          esc(regionNames[r.id]),
          fmt(a.population),
          fmt(a.employment, 1) + "٪",
          fmt(a.output),
          fmt(a.wealth, 2),
          fmt(a.foodPrice, 2),
        ];
      }),
    ) +
    "</section>"
  );
}
