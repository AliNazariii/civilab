export const icons = {
  overview: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  atlas: "m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2z M9 3v15 M15 6v15",
  people:
    "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 4a4 4 0 0 1 0 7 M19 15a4 4 0 0 1 2 4v2",
  market:
    "M3 9h18l-2-6H5z M4 10v10h16V10 M8 20v-6h5v6 M3 9c0 3 4 4 5 0 1 3 5 3 6 0 1 3 5 3 7 0",
  ledger: "M5 3h14v19l-3-2-2 2-2-2-2 2-2-2-3 2z M8 8h8 M8 12h8 M8 16h4",
  policy:
    "M3 6h7 M14 6h7 M3 12h12 M19 12h2 M3 18h3 M10 18h11 M10 3v6 M15 9v6 M6 15v6",
  experiment: "M9 3h6 M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3 M7 15h10",
  flow: "M4 5h5v5H4z M15 3h5v5h-5z M15 15h5v5h-5z M9 7h3V5h3 M12 7v10h3",
  chart: "M3 3v17h18 M6 15l4-5 4 3 6-8",
  book: "M3 4q6-2 9 2 4-4 9-2v15q-6-2-9 2-4-3-9-2z M12 6v15",
  snapshot: "M3 7h18v13H3z M7 7l2-3h6l2 3 M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  layers: "m3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5",
  play: "m7 4 13 8-13 8z",
  pause: "M7 4v16 M16 4v16",
  step: "m4 5 11 7-11 7z M19 5v14",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 6v6l4 2",
  globe:
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h18 M12 3q-8 9 0 18 8-9 0-18",
  expand: "M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6",
  pin: "M19 10c0 6-7 11-7 11S5 16 5 10a7 7 0 1 1 14 0 M14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  work: "M3 7h18v13H3z M8 7V4h8v3 M3 12q9 5 18 0 M11 13h2",
  output: "m3 7 9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10",
  inflation: "M3 17l6-6 4 3 8-9 M16 5h5v5",
  menu: "M3 6h18 M3 12h18 M3 18h18",
  close: "m5 5 14 14 M19 5 5 19",
  plus: "M4 12h16 M12 4v16",
  minus: "M4 12h16",
  focus:
    "M9 3H3v6 M15 3h6v6 M21 15v6h-6 M3 15v6h6 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  list: "M8 6h13 M8 12h13 M8 18h13 M3 6h1 M3 12h1 M3 18h1",
  folder: "M3 6h7l2 3h9v11H3z",
  seed: "M4 20q4-11 15-15 M5 15C3 6 12 3 21 3c-1 10-7 15-16 12",
  home: "m3 11 9-8 9 8 M5 10v11h14V10 M10 21v-7h4v7",
  calendar: "M3 6h18v14H3z M7 3v6 M17 3v6 M3 11h18",
  chevron: "m9 5 7 7-7 7",
  pulse: "M2 12h5l3-8 4 16 3-8h5",
  search: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0 M15 15l6 6",
  coins:
    "M19 8c0 3-14 3-14 0s14-3 14 0z M5 8v5c0 3 14 3 14 0V8 M5 13v4c0 3 14 3 14 0v-4",
  arrow: "M4 12h15 M13 6l6 6-6 6",
  download: "M12 3v12 M6 10l6 6 6-6 M4 16v5h16v-5",
  flag: "M5 22V3 M5 4q4-3 8 0t7 0v10q-3 3-7 0t-8 0",
  activity: "M2 13h4l3-7 5 13 3-8 2 2h3",
};
export const icon = (name, size = 18) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  (icons[name] || icons.globe) +
  '"/></svg>';
export const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const fmt = (x, d = 0) =>
  Number(x || 0).toLocaleString("fa-IR", {
    maximumFractionDigits: d,
    minimumFractionDigits: d,
  });
export const cash = (c) => "¤" + fmt(c / 100, 2);
export const btn = (action, label, ico = "", cls = "") =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  action +
  '">' +
  (ico ? icon(ico) : "") +
  esc(label) +
  "</button>";
export const ib = (action, label, ico) =>
  '<button type="button" class="icon-btn" data-act="' +
  action +
  '" aria-label="' +
  esc(label) +
  '" title="' +
  esc(label) +
  '">' +
  icon(ico, 16) +
  "</button>";
export const options = (arr, selected) =>
  arr
    .map(
      ([k, v]) =>
        '<option value="' +
        esc(k) +
        '" ' +
        (String(k) === String(selected) ? "selected" : "") +
        ">" +
        esc(v) +
        "</option>",
    )
    .join("");
export const choose = (id, label, arr, selected) =>
  '<select id="' +
  id +
  '" aria-label="' +
  esc(label) +
  '">' +
  options(arr, selected) +
  "</select>";
export const table = (headers, rows, empty = "رکوردی پیدا نشد.") =>
  '<div class="table-wrap"><table><thead><tr>' +
  headers.map((h) => '<th scope="col">' + esc(h) + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map(
      (r) =>
        "<tr>" +
        r
          .map((c) => "<td>" + (typeof c === "number" ? fmt(c) : c) + "</td>")
          .join("") +
        "</tr>",
    )
    .join("") +
  "</tbody></table>" +
  (rows.length ? "" : '<p class="empty">' + esc(empty) + "</p>") +
  "</div>";
export const sectionHead = (title, right = "") =>
  '<div class="section-head"><h2>' + esc(title) + "</h2>" + right + "</div>";
export const datum = (label, value) =>
  '<div class="datum"><span>' +
  esc(label) +
  "</span><strong>" +
  (typeof value === "number" ? fmt(value) : esc(value)) +
  "</strong></div>";
export const entityLink = (id, label = id) =>
  '<button class="text-btn" data-entity="' +
  esc(id) +
  '">' +
  esc(label) +
  "</button>";
export const keys = {
  output: "تولید واقعی",
  employment: "اشتغال",
  cpi: "شاخص قیمت مصرف‌کننده",
  gini: "ضریب جینی نقدینگی",
  unmet: "نیاز غذایی تأمین‌نشده",
  firms: "بنگاه‌های فعال",
  treasury: "خزانه",
  concentration: "تمرکز فروشندگان",
  moves: "جابه‌جایی خانوارها",
  unhoused: "خانوارهای بدون مسکن",
  population: "جمعیت",
  wealth: "میانگین موجودی شهروندان",
};
export const metricValue = (key, x) =>
  fmt(
    x,
    ["concentration", "gini"].includes(key)
      ? 3
      : ["employment", "cpi", "unmet"].includes(key)
        ? 1
        : 0,
  ) + (["employment", "unmet"].includes(key) ? "٪" : "");
export function spark(values, color) {
  const lo = Math.min(...values),
    range = Math.max(...values) - lo || 1;
  const points = values
    .map(
      (v, i) =>
        (2 + (88 * i) / (values.length - 1 || 1)).toFixed(1) +
        "," +
        (28 - (23 * (v - lo)) / range).toFixed(1),
    )
    .join(" ");
  return (
    '<svg class="spark" aria-hidden="true" viewBox="0 0 92 32"><polyline points="' +
    points +
    '" fill="none" stroke="' +
    color +
    '" stroke-width="2" stroke-linejoin="round"/></svg>'
  );
}
export function lineChart(series, day, events = [], unit = "") {
  if (!series[0]?.values.length)
    return '<p class="empty">برای ثبت داده یک روز پیش بروید.</p>';
  const all = series.flatMap((s) => s.values),
    lo = Math.min(...all),
    hi = Math.max(...all),
    pad = (hi - lo) * 0.12 || 1;
  const bottom = Math.max(0, lo - pad),
    top = hi + pad,
    x = (i) => 63 + (550 * i) / Math.max(1, series[0].values.length - 1),
    y = (v) => 128 - ((v - bottom) / (top - bottom)) * 110;
  const scale = (v) =>
    v >= 1000 ? fmt(v / 1000, 1) + " هزار" : fmt(v, v < 2 ? 2 : 1);
  let inner = "";
  for (let i = 0; i < 4; i++) {
    const val = bottom + ((top - bottom) * i) / 3,
      yy = y(val);
    inner +=
      '<path d="M63 ' +
      yy +
      'H615" stroke="#e0e6df" stroke-dasharray="3 4"/><text x="54" y="' +
      (yy + 4) +
      '" text-anchor="end">' +
      scale(val) +
      "</text>";
  }
  for (const d of new Set(
    events.filter((e) => e.type === "Policy").map((e) => e.day),
  ))
    if (d >= day && d < day + series[0].values.length) {
      inner +=
        '<path d="M' +
        x(d - day) +
        ' 12V128" stroke="#bd754e" stroke-dasharray="3 4"><title>تغییر سیاست در روز ' +
        d +
        "</title></path>";
    }
  for (const s of series) {
    const path = s.values
      .map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1))
      .join(" ");
    if (series.length === 1)
      inner +=
        '<path d="' +
        path +
        " L" +
        x(s.values.length - 1) +
        ' 128 H63Z" fill="' +
        s.color +
        '" opacity=".10"/>';
    inner +=
      '<path d="' +
      path +
      '" stroke="' +
      s.color +
      '" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
    inner +=
      '<circle cx="' +
      x(s.values.length - 1) +
      '" cy="' +
      y(s.values.at(-1)) +
      '" r="3" fill="' +
      s.color +
      '"/>';
  }
  for (const i of [
    ...new Set(
      [0, 1, 2, 3, 4].map((t) =>
        Math.round((t * (series[0].values.length - 1)) / 4),
      ),
    ),
  ])
    inner +=
      '<text x="' +
      x(i) +
      '" y="152" text-anchor="middle">ر' +
      fmt(day + i) +
      "</text>";
  const desc = series
    .map(
      (s) =>
        s.name +
        " از " +
        fmt(s.values[0], 2) +
        " تا " +
        fmt(s.values.at(-1), 2),
    )
    .join(". ");
  const observations = series[0].values.map(
    (_, i) =>
      "روز " +
      fmt(day + i) +
      " · " +
      series.map((s) => s.name + " " + fmt(s.values[i], 2)).join(" · "),
  );
  const scrub =
    '<div class="chart-scrub"><input class="chart-cursor" aria-label="انتخاب روز نمودار" type="range" min="0" max="' +
    (observations.length - 1) +
    '" value="' +
    (observations.length - 1) +
    '" data-points="' +
    esc(JSON.stringify(observations)) +
    '"><output>' +
    esc(observations.at(-1)) +
    "</output></div>";
  return (
    '<svg class="line-chart" viewBox="0 0 640 164" role="img" aria-label="' +
    esc(desc + " " + unit) +
    '"><title>' +
    esc(desc) +
    "</title>" +
    inner +
    "</svg>" +
    scrub
  );
}
