import { applyPolicy, cloneWorld, step } from "./world.js";

export const PRESETS = [
  {
    id: "baseline",
    name: "اقتصاد پایه",
    changes: {},
    question:
      "آیا اجرای دوبارهٔ یک جهان همان مسیر را می‌سازد؟ مسیرها میان بذرهای مختلف چقدر تفاوت دارند؟",
    intervention: "همان جهان ذخیره‌شده را با سیاست‌های پایه دوباره اجرا کنید.",
    hypothesis:
      "دو نسخهٔ دست‌نخورده از یک جهان باید در هر روز به نتایج یکسان برسند.",
    metrics: ["output", "employment", "cpi", "gini"],
    assumptions:
      "ماندهٔ حساب‌ها، موجودی کالا و وضعیت مولد اعداد تصادفی در لحظهٔ انشعاب یکسان است.",
    interpretation:
      "ابتدا دو مسیر همان بذر را برای آزمون تکرارپذیری مقایسه کنید. سپس تفاوت میان بذرها را بسنجید.",
    limitations:
      "تکرارپذیری دربارهٔ سازگاری درونی برنامه اطلاعات می‌دهد. سنجش اعتبار بیرونی به دادهٔ تجربی نیاز دارد.",
  },
  {
    id: "redistribution",
    name: "مالیات بر درآمد و بازتوزیع",
    changes: { incomeTax: 28, benefit: 4 },
    question:
      "افزایش هم‌زمان مالیات دستمزد و کمک‌هزینهٔ بیکاری چه تغییری در توزیع پول نقد شهروندان ایجاد می‌کند؟",
    intervention:
      "مالیات دستمزد را به ۲۸ درصد و کمک‌هزینهٔ روزانهٔ بیکاری را به ۴ واحد پول برسانید.",
    hypothesis:
      "پرداخت به بیکاران ممکن است فاصلهٔ ماندهٔ نقدی شهروندان را کم کند. مالیات دستمزد هم درآمد خزانه را تأمین می‌کند.",
    metrics: ["gini", "treasury", "unmet"],
    assumptions:
      "پرداخت کمک‌هزینه به بیکار بودن شهروند و موجودی خزانه وابسته است. مالیات از دستمزدی کسر می‌شود که واقعاً پرداخت شده است.",
    interpretation:
      "ضریب جینی پول نقد را در کنار کمبود خوراک و موجودی خزانه بخوانید. انباشت پول در خزانه از نقدینگی بخش خصوصی می‌کاهد.",
    limitations:
      "تغییر هم‌زمان مالیات و کمک‌هزینه اجازه نمی‌دهد سهم هر کدام را جداگانه اندازه بگیریم.",
  },
  {
    id: "wage-floor",
    name: "افزایش حداقل دستمزد",
    changes: { minWage: 12 },
    question:
      "آیا بنگاه‌ها می‌توانند با وجود دستمزد بالاتر، کارکنان خود را حفظ کنند؟",
    intervention: "حداقل دستمزد روزانه را به ۱۲ واحد پول برسانید.",
    hypothesis:
      "اگر کف دستمزد از مزد جاری بالاتر باشد، درآمد کسانی که شغلشان را حفظ می‌کنند ممکن است بیشتر شود و تأمین حقوق برای بنگاه‌های کم‌نقدینه دشوارتر شود.",
    metrics: ["employment", "unmet", "firms"],
    assumptions:
      "بنگاه باید حقوق را از موجودی حساب خود بپردازد. فروش گذشته و موجودی انبار بر تصمیم استخدام اثر می‌گذارند.",
    interpretation:
      "اشتغال، تأمین خوراک و شمار بنگاه‌های فعال را کنار هم ببینید. حتی با تعداد ثابت بنگاه، کارکنان می‌توانند شغل خود را از دست بدهند.",
    limitations: "نیروی کار ثابت است و اشتغال غیررسمی در مدل وجود ندارد.",
  },
  {
    id: "cash-transfer",
    name: "پرداخت نقدی همگانی",
    changes: { transfer: 3 },
    question:
      "آیا پرداخت منظم پول به همهٔ شهروندان به تأمین نیازهای ضروری کمک می‌کند؟",
    intervention: "به هر شهروند روزانه ۳ واحد پول از خزانه پرداخت کنید.",
    hypothesis:
      "تا زمانی که خزانه منابع کافی دارد، پرداخت نقدی ممکن است قدرت خرید را افزایش دهد.",
    metrics: ["unmet", "cpi", "treasury", "gini"],
    assumptions: "حجم پول ثابت است و پرداخت‌ها از ماندهٔ خزانه تأمین می‌شوند.",
    interpretation:
      "کمبود خوراک را همراه با شاخص قیمت مصرف‌کننده و موجودی خزانه بررسی کنید. محدودیت عرضه می‌تواند فایدهٔ افزایش نقدینگی را کاهش دهد.",
    limitations: "دولت امکان وام‌گیری یا کسب درآمد از بیرون اقتصاد را ندارد.",
  },
  {
    id: "productivity",
    name: "جهش بهره‌وری",
    changes: { technology: 1.4 },
    question: "افزایش ناگهانی بهره‌وری چه اثری بر تولید و اشتغال دارد؟",
    intervention: "ضریب بهره‌وری همهٔ بنگاه‌ها را از ۱ به ۱٫۴ برسانید.",
    hypothesis:
      "ظرفیت بالقوهٔ تولید بالا می‌رود. تولید واقعی به کارکنان، نهاده‌های در دسترس و تقاضا وابسته است.",
    metrics: ["output", "employment", "cpi"],
    assumptions:
      "ضریب بهره‌وری همهٔ بنگاه‌ها در نخستین روز مداخله تغییر می‌کند.",
    interpretation:
      "تولید، اشتغال و قیمت‌ها را با هم دنبال کنید. پیش از واکنش خریداران، بخشی از تولید ممکن است در انبار بماند.",
    limitations:
      "فناوری از بیرون مدل وارد می‌شود. برای پژوهش، پذیرش فناوری و انتشار آن زمان یا هزینه‌ای در نظر گرفته نشده است.",
  },
  {
    id: "housing-shortage",
    name: "کمبود مسکن",
    changes: { housingRelease: 60 },
    question:
      "وقتی سهم کمتری از خانه‌ها برای اجاره در دسترس باشد، چند خانوار مسکن خود را از دست می‌دهند؟",
    intervention: "سهم واحدهای قابل‌اجاره را به ۶۰ درصد برسانید.",
    hypothesis:
      "خارج کردن بخشی از خانه‌ها از بازار اجاره ممکن است شمار خانوارهای بدون مسکن را افزایش دهد.",
    metrics: ["unhoused", "moves", "employment"],
    assumptions:
      "دولت مالک واحدهای اجاره‌ای است و وضعیت سکونت هر واحد جداگانه ثبت می‌شود.",
    interpretation:
      "پس از تغییر سیاست، تعداد خانوارهای بدون مسکن و جابه‌جایی‌ها را بسنجید. خانه‌های خالی مناطق دیگر ممکن است بخشی از جابه‌جایی را جذب کنند.",
    limitations:
      "واحدی که از بازار خارج می‌شود همچنان جزو دارایی‌هاست، اما ساکنانش ممکن است جابه‌جا شوند. وام مسکن و رفتار مالکان خصوصی مدل نشده است.",
  },
  {
    id: "resource-scarcity",
    name: "کمیابی منابع",
    changes: { resourceYield: 0.62 },
    question: "افت بازده منابع طبیعی چگونه در زنجیرهٔ تولید منتقل می‌شود؟",
    intervention: "ضریب بازده منابع را از ۱ به ۰٫۶۲ کاهش دهید.",
    hypothesis:
      "پس از کاهش ذخایر اولیه، کمیابی ممکن است تولید را محدود کند و قیمت کالاهای نهایی را بالا ببرد.",
    metrics: ["output", "cpi", "unmet"],
    assumptions:
      "افت بازده مستقیماً بر تولید خوراک و مواد اولیه اثر می‌گذارد. تولیدکنندگان مواد لازم را طبق دستور تولید هر بخش مصرف می‌کنند.",
    interpretation:
      "تولید و قیمت را با هم بررسی کنید. برداشت از انبار و تغییر تقاضای نهایی ممکن است کمبود بالادست را موقتاً پنهان کنند.",
    limitations:
      "این ضریب، علت‌های فیزیکی و زیست‌محیطی کمیابی را به یک تغییر عددی خلاصه می‌کند.",
  },
  {
    id: "supply-disruption",
    name: "اختلال زنجیرهٔ تأمین",
    changes: { supplyAccess: 0.55 },
    question:
      "وقتی خرید نهاده دشوارتر می‌شود، تولیدکنندگان کالای نهایی چگونه واکنش نشان می‌دهند؟",
    intervention:
      "احتمال دسترسی روزانهٔ تولیدکنندگان به بازار نهاده را به ۵۵ درصد کاهش دهید.",
    hypothesis:
      "کاهش دسترسی به نهاده ممکن است تولید نهایی را کم و تقاضای برآورده‌نشده را بیشتر کند.",
    metrics: ["output", "unmet", "cpi"],
    assumptions:
      "اختلال از مسیر خرید نهاده و موجودی انبار هر بنگاه وارد تولید می‌شود.",
    interpretation:
      "به فاصلهٔ زمانی شوک تا افت احتمالی تولید توجه کنید. بنگاه می‌تواند مدتی از موجودی انبارش استفاده کند.",
    limitations:
      "قرارداد بلندمدت، صف تحویل و جایگزینی با واردات در مدل وجود ندارد.",
  },
  {
    id: "entry-restriction",
    name: "محدودیت تأسیس بنگاه",
    changes: { entryRate: 0 },
    question:
      "اگر پس از خروج یک بنگاه کسی نتواند بنگاه تازه‌ای تأسیس کند، تمرکز فروش بیشتر می‌شود؟",
    intervention: "احتمال تأسیس بنگاه تازه را به صفر برسانید.",
    hypothesis:
      "در دوره‌ای که در حالت پایه بنگاهی وارد بازار می‌شد، جلوگیری از ورود ممکن است سهم بنگاه‌های باقی‌مانده را بالا ببرد.",
    metrics: ["concentration", "firms", "employment"],
    assumptions:
      "تأسیس هم به فرصت تصادفی ورود و هم به وجود شهروندی با سرمایهٔ اولیهٔ کافی نیاز دارد.",
    interpretation:
      "تعداد ورودی‌ها را در گروه شاهد هم ببینید. اگر فرصتی برای تأسیس پیش نیامده باشد، تفاوت اندک بین دو گروه قابل انتظار است.",
    limitations:
      "سنجهٔ تمرکز به تعریف بخش‌ها و مقدار فروش واقعی بنگاه‌ها در شبیه‌سازی وابسته است.",
  },
  {
    id: "regional-mobility",
    name: "اشتغال منطقه‌ای و مهاجرت",
    changes: { mobility: 0.7, regionalJobs: 1.5 },
    question:
      "آیا امکان جابه‌جایی بیشتر خانوارها بر پیامدهای افزایش بهره‌وری در یک منطقه اثر دارد؟",
    intervention:
      "ضریب جابه‌جایی خانوار را به ۰٫۷ و ضریب بهره‌وری کرانهٔ شمالی را به ۱٫۵ برسانید.",
    hypothesis:
      "منطقهٔ پربازده‌تر ممکن است خانوارها را جذب کند، به شرطی که فرصت شغلی و مسکن قابل پرداخت پیدا کنند.",
    metrics: ["moves", "unhoused", "employment", "output"],
    assumptions:
      "در این آزمایش احتمال جابه‌جایی خانوار و بهره‌وری یک منطقه هم‌زمان تغییر می‌کنند.",
    interpretation:
      "تغییر اشتغال را همراه با جابه‌جایی و دسترسی به مسکن ببینید. برای شناخت مسیر مهاجرت باید اطلاعات منطقه‌ای را هم بررسی کرد.",
    limitations:
      "سهم جداگانهٔ تحرک و بهره‌وری را نمی‌توان از این مداخله استخراج کرد. مهاجرت فقط میان چهار منطقه رخ می‌دهد.",
  },
].map((preset) => ({
  ...preset,
  control:
    "همان جهان ذخیره‌شده با سیاست‌های جاری و بدون مداخلهٔ تازه ادامه می‌یابد.",
}));

/** Run an independent branch. A branch never advances or schedules a policy in the supplied world. */
export function runBranch(world, days, changes = {}) {
  if (!Number.isSafeInteger(days) || days < 1)
    throw new RangeError("تعداد روزهای آزمایش باید عدد صحیح مثبت باشد.");
  const branch = cloneWorld(world);
  if (Object.keys(changes).length) applyPolicy(branch, changes, branch.day + 1);
  const observations = [];
  const initialFirms = new Set(
    branch.firms.filter((firm) => firm.active).map((firm) => firm.id),
  );
  for (let day = 0; day < days; day++) {
    step(branch);
    let survivors = 0,
      activeEntrants = 0;
    for (const firm of branch.firms) {
      if (!firm.active) continue;
      if (initialFirms.has(firm.id)) survivors++;
      else activeEntrants++;
    }
    observations.push({
      ...branch.series.at(-1),
      cohortSurvival: initialFirms.size
        ? (100 * survivors) / initialFirms.size
        : 0,
      activeEntrants,
    });
  }
  return observations;
}

/** Keep all simulated days, including the intervention day. Pre-intervention days belong to the supplied world. */
export function compareWorld(world, preset, days = 30) {
  const definition =
    typeof preset === "string"
      ? PRESETS.find((item) => item.id === preset)
      : preset;
  if (!definition || !definition.changes)
    throw new TypeError("آزمایش انتخاب‌شده شناخته نشد.");
  return {
    control: runBranch(world, days),
    treatment: runBranch(world, days, definition.changes),
  };
}

export function quantile(sorted, probability) {
  if (!sorted.length) return NaN;
  const index = (sorted.length - 1) * probability;
  const left = Math.floor(index);
  return (
    sorted[left] + (sorted[Math.ceil(index)] - sorted[left]) * (index - left)
  );
}

export function describe(values) {
  if (!values.length || values.some((value) => !Number.isFinite(value))) {
    throw new TypeError(
      "برای محاسبهٔ آمار توصیفی، هر جهان باید دست‌کم یک مشاهده با مقدار عددی متناهی داشته باشد.",
    );
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mean =
    values.reduce((total, value) => total + value, 0) / values.length;
  const squared = values.reduce(
    (total, value) => total + (value - mean) ** 2,
    0,
  );
  return {
    n: values.length,
    mean,
    sd: values.length > 1 ? Math.sqrt(squared / (values.length - 1)) : null,
    min: sorted[0],
    q25: quantile(sorted, 0.25),
    median: quantile(sorted, 0.5),
    q75: quantile(sorted, 0.75),
    max: sorted.at(-1),
  };
}
