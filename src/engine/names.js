export const regionNames = [
  "خلیج توسکا",
  "کرانهٔ شمالی",
  "درهٔ سرو",
  "دریاچهٔ خاوری",
];
export const terrains = ["خور ساحلی", "کوهستان", "دشت", "کرانهٔ دریا"];
export const regionCodes = ["ت", "ش", "س", "خ"];
export const numberFa = (value) =>
  String(value)
    .replace(/[0-9]/g, (x) => "۰۱۲۳۴۵۶۷۸۹"[+x])
    .replace(/\./g, "٫")
    .replace(/%/g, "٪");
export const goodsNames = {
  food: "خوراک",
  materials: "مواد اولیه",
  goods: "کالای ساخته‌شده",
  services: "خدمات",
};
export const flowNames = {
  Payroll: "دستمزد",
  "Retail sale": "فروش به مصرف‌کننده",
  Wholesale: "خرید عمده",
  "Sales tax": "مالیات بر مصرف",
  Transport: "هزینهٔ حمل",
  "Income tax": "مالیات بر درآمد",
  Rent: "اجاره",
  Benefit: "مقرری بیکاری",
  "Universal transfer": "پرداخت همگانی",
  Subsidy: "یارانهٔ تولید",
  "Corporate tax": "مالیات شرکت",
  "Capital levy": "مالیات بر سرمایه",
  Dividend: "سود سهام",
  Liquidation: "تسویهٔ انحلال",
  "Firm entry": "تأمین سرمایهٔ بنگاه",
};
export const eventNames = {
  Census: "آمارگیری",
  Enterprise: "بنگاه",
  Housing: "مسکن",
  Policy: "سیاست",
  Schedule: "زمان‌بندی",
  World: "جهان",
};
export const layerNames = {
  Activity: "فعالیت اقتصادی",
  Population: "جمعیت",
  Employment: "اشتغال",
  Firms: "بنگاه‌ها",
  Resources: "منابع",
  Wealth: "دارایی نقدی",
  Housing: "مسکن",
};
