import { lineChart } from "./common.js";

const arms = [
  ["fixed-control", "پایه", "#505d68"],
  ["fixed-half", "نیمی به شهروندان", "#a4691b"],
  ["fixed-full", "همه به شهروندان", "#317460"],
  ["fixed-firms", "همه به بنگاه‌ها", "#7b5895"],
];
async function draw() {
  const response = await fetch(
    new URL("../../docs/results/treasury/daily-means.csv", import.meta.url),
  );
  if (!response.ok) return;
  const [header, ...records] = (await response.text()).trim().split("\n");
  const fields = header.split(",");
  const column = (key) => fields.indexOf(key);
  const rows = records.map((line) => line.split(","));
  const lines = arms.map(([arm, name, color]) => ({
    name,
    color,
    values: rows
      .filter((row) => row[column("arm")] === arm)
      .map((row) => Number(row[column("employment")])),
  }));
  const start = Number(
    rows.find((row) => row[column("arm")] === arms[0][0])[column("day")],
  );
  const figure = document.createElement("figure");
  figure.className = "panel";
  figure.innerHTML =
    '<figcaption class="section-head"><h2>نرخ اشتغال از روز ۲۰ تا ۱۸۰</h2></figcaption>' +
    lineChart(lines, start, [], "درصد") +
    '<div class="chart-key">' +
    lines
      .map(
        (line) =>
          '<span><i style="background:' +
          line.color +
          '"></i>' +
          line.name +
          "</span>",
      )
      .join("") +
    "</div>";
  const cursor = figure.querySelector("input");
  const points = JSON.parse(cursor.dataset.points);
  cursor.addEventListener("input", () => {
    cursor.nextElementSibling.textContent = points[Number(cursor.value)];
  });
  document.querySelector("main table")?.after(figure);
}
draw().catch(() => {
  /* The full static results table is also available offline. */
});
