import {
  createWorld,
  step,
  applyPolicy,
  serialize,
  restore,
} from "../engine/world.js";
import { regionNames, terrains, numberFa, flowNames } from "../engine/names.js";
import { audit } from "../engine/accounting.js";
import { PRESETS } from "../engine/experiments.js";
import { renderAtlas } from "./atlas.js";
import { icon, esc, fmt, btn, ib, choose, datum, table } from "./common.js";
import { renderPage, headings, timeline } from "./views.js";
import { inspect } from "./inspect.js";
import { savedWorlds, saveWorld, readWorld } from "./storage.js";

const $ = (q) => document.querySelector(q);
const parseNumber = (value) =>
  Number(
    value
      .trim()
      .replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)))
      .replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)))
      .replace(/٫/g, ".")
      .replace(/[٬,]/g, ""),
  );
let w = createWorld();
for (let i = 0; i < 24; i++) step(w);
const s = {
  tab: "overview",
  running: false,
  speed: 1,
  region: 0,
  layer: "Activity",
  zoom: 1,
  chartKey: "output",
  range: 30,
  trendRegion: "all",
  agentType: "citizens",
  dirRegion: "all",
  page: 1,
  query: "",
  ledgerType: "all",
  ledgerAccount: "",
  sector: "food",
  rule: "incomeTax",
  preset: "wage-floor",
  horizon: 14,
  compareMetric: "employment",
  comparison: null,
  busy: false,
  lastMs: 0,
};
let timer,
  worker,
  toastTimer,
  modalEpoch = 0;
const groups = [
  [
    "محیط کار",
    [
      ["overview", "overview", "نمای کلی"],
      ["atlas", "atlas", "اطلس جهان"],
      ["trends", "chart", "شاخص‌ها"],
      ["agents", "people", "فهرست عامل‌ها"],
      ["markets", "market", "بازارها"],
    ],
  ],
  [
    "آزمایشگاه",
    [
      ["policy", "policy", "سیاست‌گذاری"],
      ["experiments", "experiment", "آزمایش‌ها"],
      ["flows", "flow", "جریان‌های اقتصادی"],
      ["ledger", "ledger", "دفتر تراکنش‌ها"],
    ],
  ],
];
const toast = (msg) => {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("visible"), 3500);
};
function sidebar() {
  $("#sidebar").innerHTML =
    '<div class="brand"><img src="./src/ui/mark.svg" alt="" width="40" height="40"><div><strong>سیویلَب</strong><small>آزمایشگاه شبیه‌سازی</small></div></div><nav aria-label="منوی اصلی">' +
    groups
      .map(
        ([group, items]) =>
          '<p class="nav-group">' +
          group +
          "</p>" +
          items
            .map(
              ([id, ic, name]) =>
                '<button data-nav="' +
                id +
                '" ' +
                (id === s.tab ? 'aria-current="page"' : "") +
                ">" +
                icon(ic, 18) +
                name +
                "</button>",
            )
            .join(""),
      )
      .join("") +
    '</nav><div class="side-bottom"><button data-act="snapshots">' +
    icon("snapshot") +
    'جهان‌های ذخیره‌شده</button><button data-act="docs">' +
    icon("book") +
    'راهنمای مدل</button><div class="version"><i></i>موتور نسخهٔ ۱٫۰<span>محلی</span></div></div>';
}
function top() {
  $("#top").innerHTML =
    '<div class="breadcrumb">' +
    ib("mobile-nav", "باز و بسته کردن منو", "menu") +
    icon("layers", 17) +
    '<span>محیط کار</span><em>/</em><b>جزایر نیمروز</b></div><div class="top-actions"><span class="state ' +
    (s.running ? "live" : "") +
    '"><i></i>' +
    (s.running ? "در حال اجرا" : "متوقف") +
    '</span><span class="day">' +
    icon("calendar", 15) +
    "روز <strong>" +
    numberFa(String(w.day).padStart(3, "0")) +
    "</strong></span>" +
    ib("snapshots", "پرونده‌های جهان", "folder") +
    "</div>";
}
function map() {
  if (!$("#atlas")) return;
  renderAtlas($("#atlas"), w, {
    selected: s.region,
    zoom: s.zoom,
    layer: s.layer,
    onSelect: (id) => {
      s.region = id;
      render();
      const item = $(".atlas-place[aria-pressed=true]");
      item?.focus({ preventScroll: true });
    },
  });
}
function render() {
  const focus = document.activeElement,
    key = focus?.id,
    start = focus?.selectionStart;
  sidebar();
  top();
  const [title, subtitle] = headings[s.tab];
  document.title = "سیویلَب | " + title;
  $("#main").innerHTML =
    '<div class="page-head"><div class="page-title"><div class="eyebrow"><i></i>جزایر نیمروز <span>/</span> بذر ' +
    numberFa(w.seed) +
    "</div><h1>" +
    title +
    "</h1><p>" +
    subtitle +
    '</p></div><div class="transport">' +
    btn(
      "run",
      s.running ? "توقف" : "اجرا",
      s.running ? "pause" : "play",
      "primary run",
    ) +
    ib("step", "یک روز پیش برو", "step") +
    choose(
      "speed",
      "سرعت شبیه‌سازی",
      [
        [1, "۱×"],
        [2, "۲×"],
        [4, "۴×"],
        [8, "۸×"],
      ],
      s.speed,
    ) +
    "</div></div>" +
    renderPage(w, s);
  map();
  if (key && document.getElementById(key)) {
    const el = document.getElementById(key);
    el.focus({ preventScroll: true });
    if (typeof start === "number" && el.type !== "number")
      try {
        el.setSelectionRange(start, start);
      } catch {}
  }
}
function quiet() {
  s.running = false;
  clearInterval(timer);
}
function run() {
  if (s.running) {
    quiet();
    render();
    return;
  }
  s.running = true;
  clearInterval(timer);
  timer = setInterval(tick, 1000 / s.speed);
  render();
}
function tick() {
  try {
    const t = performance.now();
    step(w);
    s.lastMs = performance.now() - t;
    render();
  } catch (e) {
    quiet();
    render();
    toast(e.message);
  }
}
function cancelCompare() {
  worker?.terminate();
  worker = null;
  s.busy = false;
  s.comparison = null;
}
function changeTab(tab) {
  quiet();
  s.tab = tab;
  if (tab === "overview") s.trendRegion = "all";
  document.body.classList.remove("nav-open");
  render();
  window.scrollTo(0, 0);
}
function show(title, body) {
  const d = $("#dialog");
  modalEpoch++;
  quiet();
  top();
  const runButton = $("[data-act=run]");
  if (runButton) runButton.innerHTML = icon("play") + "اجرا";
  d.innerHTML =
    '<header><h2 id="dialogTitle">' +
    esc(title) +
    "</h2>" +
    ib("close", "بستن پنجره", "close") +
    '</header><div class="dialog-body">' +
    body +
    "</div>";
  d.setAttribute("aria-labelledby", "dialogTitle");
  if (!d.open) d.showModal();
}
function close() {
  modalEpoch++;
  $("#dialog").close();
}
function setWorld(world) {
  cancelCompare();
  quiet();
  w = world;
  s.region = 0;
  s.zoom = 1;
  s.page = 1;
  s.lastMs = 0;
  s.ledgerType = "all";
  s.query = "";
  s.ledgerAccount = "";
  close();
  changeTab("overview");
}
async function snapshots() {
  show(
    "جهان‌های ذخیره‌شده",
    '<p class="hint">در حال خواندن جهان‌های ذخیره‌شده…</p>',
  );
  const epoch = modalEpoch;
  let rows = [],
    error = "";
  try {
    rows = await savedWorlds();
  } catch {
    error =
      "فضای ذخیرهٔ مرورگر در دسترس نیست. جهان را در یک فایل JSON نگه دارید.";
  }
  if (epoch !== modalEpoch || !$("#dialog").open) return;
  show(
    "جهان‌های ذخیره‌شده",
    '<p class="intro">بذر، موجودی‌ها، سیاست‌های زمان‌بندی‌شده و وضعیت تصادفی جهان را ذخیره کنید تا بعداً از همین روز ادامه دهید.</p><div class="button-row">' +
      btn("save", "ذخیره در مرورگر", "snapshot", "primary") +
      btn("export", "دریافت فایل JSON", "download", "outline") +
      btn("import", "ورود فایل JSON", "folder", "outline") +
      '</div><h3 class="subhead">ذخیره‌شده در این مرورگر</h3>' +
      (rows.length
        ? table(
            ["روز", "بذر", "جمعیت", "زمان ذخیره", ""],
            rows.map((r) => [
              r.day,
              r.seed,
              fmt(r.population),
              esc(new Date(r.date).toLocaleString("fa-IR")),
              '<button class="text-btn" data-load="' +
                esc(r.id) +
                '">بازیابی</button>',
            ]),
          )
        : '<p class="hint">' +
          (error || "هنوز جهانی در این مرورگر ذخیره نشده است.") +
          "</p>") +
      '<div class="new-world"><h3>جهان جدید</h3><form id="newWorld" class="form"><div class="form-split"><label>جمعیت<input id="population" required type="text" inputmode="numeric" value="۱۲۰۰"></label><label>بذر<input id="seed" required type="text" inputmode="numeric" value="' +
      numberFa(w.seed) +
      '"></label></div><p class="hint">جهان جدید از روز صفر آغاز می‌شود. برای نگه‌داشتن جهان فعلی، پیش از ادامه آن را ذخیره کنید.</p><button class="outline" type="submit">' +
      icon("plus") +
      "ساخت جهان</button></form></div>",
  );
}
function download(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function compare() {
  if (s.busy) return;
  quiet();
  s.busy = true;
  s.comparison = null;
  render();
  worker = new Worker(new URL("./worker.js", import.meta.url), {
    type: "module",
  });
  worker.onmessage = ({ data }) => {
    worker.terminate();
    worker = null;
    s.busy = false;
    if (data.error) toast(data.error);
    else s.comparison = data.result;
    render();
  };
  worker.onerror = () => {
    cancelCompare();
    render();
    toast("مقایسه انجام نشد. بازهٔ کوتاه‌تری را امتحان کنید.");
  };
  worker.postMessage({ world: w, preset: s.preset, days: s.horizon });
}
function focusRegion() {
  const r = w.regions[s.region],
    m = w.series.at(-1).regions[s.region];
  show(
    regionNames[r.id],
    '<p class="intro">' +
      terrains[r.id] +
      ' در مجمع‌الجزایر نیمروز.</p><div class="data-grid">' +
      [
        ["ساکنان", fmt(m.population)],
        ["ساکنان شاغل", fmt(m.jobs)],
        ["میانگین موجودی ساکنان", "¤" + fmt(m.wealth, 2)],
        ["خانه‌های قابل‌اجاره", m.housing],
        ["شاخص منابع", fmt(r.resource, 2)],
        ["تولید واقعی منطقه", fmt(m.output)],
      ]
        .map(([k, v]) => datum(k, v))
        .join("") +
      '</div><div class="button-row">' +
      btn("region-agents", "مشاهدهٔ ساکنان", "people", "primary") +
      btn("region-firms", "مشاهدهٔ بنگاه‌ها", "market", "outline") +
      "</div>",
  );
}
document.addEventListener("click", async (e) => {
  const target = e.target.closest("button,a");
  if (!target) return;
  try {
    if (target.dataset.nav) {
      changeTab(target.dataset.nav);
      return;
    }
    if (target.dataset.entity) {
      const view = inspect(w, target.dataset.entity);
      show(view.title, view.body);
      return;
    }
    if (target.dataset.load) {
      const item = await readWorld(target.dataset.load);
      setWorld(restore(item.world));
      toast("جهان ذخیره‌شده بازیابی شد");
      return;
    }
    const action = target.dataset.act;
    if (!action) return;
    switch (action) {
      case "mobile-nav":
        document.body.classList.toggle("nav-open");
        $("#sidebar nav button")?.focus();
        break;
      case "run":
        run();
        break;
      case "step":
        quiet();
        tick();
        break;
      case "region-detail":
        focusRegion();
        break;
      case "region-agents":
      case "region-firms":
        close();
        s.agentType = action === "region-agents" ? "citizens" : "firms";
        s.dirRegion = String(s.region);
        s.page = 1;
        s.query = "";
        changeTab("agents");
        break;
      case "zoom-in":
        s.zoom = Math.min(3, s.zoom + 0.5);
        render();
        break;
      case "zoom-out":
        s.zoom = Math.max(1, s.zoom - 0.5);
        render();
        break;
      case "reset-view":
        s.zoom = 1;
        render();
        break;
      case "prev":
        s.page = Math.max(1, s.page - 1);
        render();
        break;
      case "next":
        s.page++;
        render();
        break;
      case "timeline":
        show("رویدادهای جهان", timeline(w, true));
        break;
      case "snapshots":
        await snapshots();
        break;
      case "save":
        target.disabled = true;
        await saveWorld(w);
        await snapshots();
        toast("جهان در این مرورگر ذخیره شد");
        break;
      case "export":
        download(
          "civilab-" + w.seed + "-day-" + w.day + ".json",
          serialize(w),
          "application/json",
        );
        break;
      case "import":
        $("#file").click();
        break;
      case "export-ledger": {
        const rows = [
          [
            "شمارهٔ ثبت",
            "روز",
            "پرداخت‌کننده",
            "دریافت‌کننده",
            "مبلغ به صدم واحد",
            "نوع",
            "شرح",
          ],
          ...w.ledger.map((t) => [
            t.seq,
            t.day,
            t.from,
            t.to,
            t.amount,
            flowNames[t.type] || t.type,
            t.detail,
          ]),
        ];
        download(
          "civilab-ledger-day-" + w.day + ".csv",
          rows
            .map((r) =>
              r
                .map((x) => '"' + String(x).replaceAll('"', '""') + '"')
                .join(","),
            )
            .join("\n"),
          "text/csv",
        );
        break;
      }
      case "docs": {
        const report = audit(w);
        show(
          "راهنمای مدل",
          '<p class="intro">هر گام یک روز است. شهروندان تعدادی فرصت شغلی و فروشنده را بررسی می‌کنند. تولید بنگاه به نیروی کار و مواد اولیه محدود است و هر پرداخت یک پرداخت‌کننده و یک دریافت‌کننده دارد.</p><div class="data-grid">' +
            datum("بذر جهان", w.seed) +
            datum("حجم پول", "¤" + fmt(report.money / 100)) +
            datum("تراکنش‌های تسویه‌شده", fmt(report.postings)) +
            datum(
              "زمان پردازش آخرین روز",
              s.lastMs ? fmt(s.lastMs, 2) + " میلی‌ثانیه" : "هنوز اجرا نشده",
            ) +
            '</div><p class="hint">جهان نمونه پس از گذشت ۲۴ روز شبیه‌سازی باز می‌شود. جهان تازه از روز صفر آغاز می‌شود.</p><div class="doc-links">' +
            [
              ["MODEL", "مدل و حسابداری"],
              ["RESEARCH", "منابع پژوهش"],
              ["EXPERIMENTS", "نتایج آزمایش‌ها"],
              ["TREASURY", "خزانه و افت اشتغال"],
              ["BENCHMARKS", "سنجش عملکرد"],
            ]
              .map(
                ([k, v]) =>
                  '<a href="./docs/' +
                  k +
                  '.html" target="_blank" rel="noopener">' +
                  icon("book") +
                  v +
                  "</a>",
              )
              .join("") +
            "</div>",
        );
        break;
      }
      case "compare":
        compare();
        break;
      case "close":
        close();
        break;
    }
  } catch (err) {
    target.disabled = false;
    toast(err.message);
  }
});
document.addEventListener("change", async (e) => {
  const key = e.target.id,
    v = e.target.value;
  if (key === "file") {
    try {
      const file = e.target.files[0];
      if (file) {
        if (file.size > 250e6)
          throw Error("حجم فایل از سقف ۲۵۰ مگابایت بیشتر است");
        setWorld(restore(await file.text()));
        toast("جهان از فایل بازیابی شد");
      }
    } catch (err) {
      toast(
        "بازیابی فایل انجام نشد. " +
          (err instanceof SyntaxError
            ? "قالب JSON معتبر نیست."
            : /[\u0600-\u06ff]/.test(err.message)
              ? err.message
              : "فایل جهان ناقص یا ناسازگار است."),
      );
    } finally {
      e.target.value = "";
    }
    return;
  }
  if (key === "speed") {
    const running = s.running;
    quiet();
    s.speed = Number(v);
    if (running) run();
    else render();
    return;
  }
  const nums = ["range", "horizon"],
    strings = [
      "layer",
      "chartKey",
      "trendRegion",
      "agentType",
      "dirRegion",
      "sector",
      "rule",
      "preset",
      "compareMetric",
      "ledgerType",
    ];
  if (!nums.includes(key) && !strings.includes(key)) return;
  if (key === "preset" || key === "horizon") cancelCompare();
  s[key] = nums.includes(key) ? Number(v) : v;
  if (key === "preset")
    s.compareMetric = PRESETS.find((p) => p.id === v).metrics[0];
  if (key === "agentType" || key === "dirRegion") s.page = 1;
  render();
});
document.addEventListener("input", (e) => {
  if (e.target.matches(".chart-cursor")) {
    e.target.nextElementSibling.textContent = JSON.parse(
      e.target.dataset.points,
    )[Number(e.target.value)];
    return;
  }
  const k = e.target.id;
  if (k === "query" || k === "ledgerAccount") {
    s[k] = e.target.value;
    s.page = 1;
    render();
  }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  try {
    if (e.target.id === "newWorld") {
      setWorld(
        createWorld({
          seed: parseNumber($("#seed").value),
          population: parseNumber($("#population").value),
        }),
      );
      toast("جهان جدید ساخته شد");
    }
    if (e.target.id === "policyForm") {
      const day = parseNumber($("#effective").value);
      applyPolicy(w, { [s.rule]: parseNumber($("#policyValue").value) }, day);
      render();
      toast(
        day === w.day
          ? "سیاست اعمال شد"
          : "اجرای سیاست زمان‌بندی شد برای روز " + numberFa(day),
      );
    }
  } catch (err) {
    toast(err.message);
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("nav-open")) {
    document.body.classList.remove("nav-open");
    $("[data-act=mobile-nav]").focus();
  }
});
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#sidebar,[data-act=mobile-nav]"))
    document.body.classList.remove("nav-open");
});
document.addEventListener("focusin", (e) => {
  if (s.running && e.target.closest(".form,.filters")) {
    quiet();
    top();
    const button = $("[data-act=run]");
    if (button) button.innerHTML = icon("play") + "اجرا";
  }
});
$("#dialog").addEventListener("click", (e) => {
  if (e.target === $("#dialog")) {
    const r = e.target.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      close();
  }
});
render();
