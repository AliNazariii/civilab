import { test, expect } from "@playwright/test";
const nav = (page, name) =>
  page.getByRole("navigation").getByRole("button", { name, exact: true });
test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("close", () => expect(errors).toEqual([]));
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "نمای کلی جهان" }),
  ).toBeVisible();
});
test("time controls, regional selection and agent postings use the live world", async ({
  page,
}) => {
  await expect(page.locator(".day")).toContainText("۰۲۴");
  await page.getByRole("button", { name: "یک روز پیش برو" }).click();
  await expect(page.locator(".day")).toContainText("۰۲۵");
  await page.getByRole("button", { name: "اجرا", exact: true }).click();
  await expect(page.locator(".day")).not.toContainText("۰۲۵");
  await page.getByRole("button", { name: "توقف", exact: true }).click();
  await page.getByLabel("لایهٔ نقشه").selectOption("Housing");
  await page.getByRole("button", { name: /درهٔ سرو/ }).click();
  await expect(page.locator(".region h2")).toHaveText("درهٔ سرو");
  await page.getByRole("button", { name: "بزرگ‌نمایی" }).click();
  await expect(page.locator(".zoom-scale")).toContainText("۱٫۵");
  await page.getByRole("button", { name: "بررسی سکونتگاه" }).click();
  await page.getByRole("button", { name: "مشاهدهٔ ساکنان" }).click();
  const first = page.locator("tbody tr").first();
  await expect(first).toContainText("درهٔ سرو");
  await first.locator("button").first().click();
  await expect(page.getByRole("dialog")).toContainText("تراکنش‌های اخیر");
  await expect(page.getByRole("dialog")).toContainText("پرداخت‌کننده");
});
test("policy intervention, matching ledger filters and chart comparison", async ({
  page,
}) => {
  await nav(page, "سیاست‌گذاری").click();
  await page.getByLabel("قاعدهٔ اقتصادی").selectOption("transfer");
  await page.locator("#policyValue").fill("۲");
  await page.locator("#effective").fill("۲۵");
  await page.getByRole("button", { name: "اعمال سیاست" }).click();
  await expect(page.getByRole("table")).toContainText("پرداخت همگانی");
  await page.getByRole("button", { name: "یک روز پیش برو" }).click();
  await nav(page, "دفتر تراکنش‌ها").click();
  await page.getByLabel("نوع تراکنش").selectOption("Universal transfer");
  await expect(page.locator("tbody tr").first()).toContainText("GOV");
  await page.getByLabel("شناسهٔ دقیق حساب").fill("GOV");
  const csv = page.waitForEvent("download");
  await page.getByRole("button", { name: "دریافت CSV" }).click();
  expect((await csv).suggestedFilename()).toContain("ledger");
  await nav(page, "شاخص‌ها").click();
  await page.getByLabel("مقایسهٔ شاخص‌های منطقه‌ای").selectOption("compare");
  await expect(page.locator(".chart-key")).toContainText("دریاچهٔ خاوری");
});
test("worker compares cloned worlds and does not advance the open world", async ({
  page,
}) => {
  await nav(page, "آزمایش‌ها").click();
  await page.getByLabel("سناریوی آزمایش").selectOption("baseline");
  await page.getByLabel("مدت مشاهده").selectOption("7");
  await page.getByRole("button", { name: "اجرای مقایسه" }).click();
  await expect(
    page.getByRole("heading", { name: "نتایج مقایسه" }),
  ).toBeVisible();
  expect(
    await page.locator("tbody tr td:last-child").allTextContents(),
  ).toEqual(["۰٫۰۰۰", "۰٫۰۰۰", "۰٫۰۰۰", "۰٫۰۰۰"]);
  await expect(page.locator(".day")).toContainText("۰۲۴");
  await page.getByLabel("سناریوی آزمایش").selectOption("cash-transfer");
  await page.getByRole("button", { name: "اجرای مقایسه" }).click();
  await expect(
    page.getByRole("heading", { name: "نتایج مقایسه" }),
  ).toBeVisible();
  await expect(page.locator("tbody")).toContainText("خزانه");
});
test("world JSON export, new world, disk import and browser snapshots round trip", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "جهان‌های ذخیره‌شده", exact: true })
    .click();
  await page.getByRole("button", { name: "ذخیره در مرورگر" }).click();
  await expect(
    page.getByRole("button", { name: "بازیابی", exact: true }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "دریافت فایل JSON" }).click();
  const file = await (await download).path();
  await page.locator("#population").fill("۱۰۰");
  await page.getByRole("button", { name: "ساخت جهان" }).click();
  await expect(page.locator(".day")).toContainText("۰۰۰");
  await expect(page.locator(".metric-value").first()).toHaveText("۱۰۰");
  await page.locator("#file").setInputFiles(file);
  await expect(page.locator(".day")).toContainText("۰۲۴");
  await page.getByRole("button", { name: "یک روز پیش برو" }).click();
  await page
    .getByRole("button", { name: "جهان‌های ذخیره‌شده", exact: true })
    .click();
  await page.getByRole("button", { name: "بازیابی", exact: true }).click();
  await expect(page.locator(".day")).toContainText("۰۲۴");
});
test("mobile navigation, firm accounts and sector market books", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "باز و بسته کردن منو" }).click();
  await nav(page, "بازارها").click();
  await page.getByLabel("بخش بازار").selectOption("goods");
  await page.locator("tbody button").first().click();
  await expect(page.getByRole("dialog")).toContainText("مازاد عملیاتی");
  await page.getByRole("button", { name: "بستن پنجره" }).click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "باز و بسته کردن منو" }).click();
  await nav(page, "جریان‌های اقتصادی").click();
  await expect(page.getByRole("heading", { name: "جریان کالا" })).toBeVisible();
});

test("Persian RTL interface, open jobs, rental stock and locally rendered handbook", async ({
  page,
}) => {
  await expect(page.locator("html")).toHaveAttribute("lang", "fa");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await nav(page, "بازارها").click();
  await page.getByLabel("بخش بازار").selectOption("labor");
  await expect(page.locator(".data-grid")).toContainText("چارک اول دستمزد");
  await page.getByLabel("بخش بازار").selectOption("housing");
  await expect(page.locator("tbody")).toContainText("خلیج توسکا");
  await page.getByRole("button", { name: "راهنمای مدل", exact: true }).click();
  const next = page.waitForEvent("popup");
  await page.getByRole("link", { name: "مدل و حسابداری" }).click();
  const handbook = await next;
  await expect(handbook.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(handbook.locator("h1")).toContainText("مدل");
  expect(await handbook.locator("table").count()).toBeGreaterThan(1);
});
test("invalid Persian snapshot input leaves the world open and a valid policy persists", async ({
  page,
}) => {
  await page.locator("#file").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.locator("#toast")).toContainText("بازیابی فایل انجام نشد");
  await expect(page.locator(".day")).toContainText("۰۲۴");
  await nav(page, "سیاست‌گذاری").click();
  await page.locator("#policyValue").fill("۲۰");
  await page.getByRole("button", { name: "اعمال سیاست" }).click();
  await expect(page.locator("#toast")).toContainText("سیاست اعمال شد");
  await nav(page, "شاخص‌ها").click();
  const scrub = page.getByRole("slider", { name: "انتخاب روز نمودار" });
  await scrub.focus();
  await scrub.press("Home");
  await expect(page.locator(".chart-scrub output")).toContainText("روز ۱");
});

test("the handbook opens the fiscal study and its day slider uses the published observations", async ({
  page,
}) => {
  await page.getByRole("button", { name: "راهنمای مدل", exact: true }).click();
  const next = page.waitForEvent("popup");
  await page.getByRole("link", { name: "خزانه و افت اشتغال" }).click();
  const report = await next;
  await expect(report.locator("h1")).toHaveText(
    "خزانه چقدر از افت اشتغال را توضیح می‌دهد؟",
  );
  const cursor = report.getByRole("slider", { name: "انتخاب روز نمودار" });
  await cursor.focus();
  await cursor.press("Home");
  await expect(report.locator("figure output")).toContainText("روز ۲۰");
  const response = await report.request.get(
    new URL("results/treasury/daily-means.csv", report.url()).href,
  );
  const [header, ...lines] = (await response.text()).trim().split("\n");
  const fields = header.split(",");
  const point = lines
    .map((r) => r.split(","))
    .find(
      (r) =>
        r[fields.indexOf("arm")] === "fixed-control" &&
        r[fields.indexOf("day")] === "20",
    );
  const expected = Number(point[fields.indexOf("employment")]).toLocaleString(
    "fa-IR",
    { minimumFractionDigits: 2, maximumFractionDigits: 2 },
  );
  await expect(report.locator("figure output")).toContainText(
    "پایه " + expected,
  );
});
