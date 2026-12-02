import { cp, mkdir, rm, readFile, writeFile } from "node:fs/promises";
import MarkdownIt from "markdown-it";
const out = new URL("../dist/", import.meta.url);
await rm(out, { recursive: true, force: true });
await mkdir(out);
for (const name of [
  "index.html",
  "src",
  "docs",
  "README.md",
  "README.fa.md",
  "README.en.md",
  "PROGRESS.md",
  "KNOWN_LIMITATIONS.md",
]) {
  await cp(new URL("../" + name, import.meta.url), new URL(name, out), {
    recursive: true,
  });
}
const md = new MarkdownIt({ html: false });
const linkOpen = md.renderer.rules.link_open;
md.renderer.rules.link_open = (tokens, idx, opts, env, self) => {
  const token = tokens[idx],
    href = token.attrGet("href");
  if (href && !/^[a-z]+:/i.test(href))
    token.attrSet("href", href.replace(/\.md(?=#|$)/, ".html"));
  return linkOpen
    ? linkOpen(tokens, idx, opts, env, self)
    : self.renderToken(tokens, idx, opts);
};
for (const name of [
  "MODEL",
  "RESEARCH",
  "EXPERIMENTS",
  "TREASURY",
  "BENCHMARKS",
]) {
  const source = await readFile(new URL("docs/" + name + ".md", out), "utf8");
  const title = source.split("\n")[0].replace(/^# /, "");
  const html =
    '<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
    title +
    ' | سیویلَب</title><link rel="icon" href="../src/ui/mark.svg"><link rel="stylesheet" href="../src/ui/style.css"><body class="handbook"><header><a href="../"><img src="../src/ui/mark.svg" height="28" width="28" alt="">سیویلَب</a><nav aria-label="راهنمای مدل">' +
    ["MODEL", "RESEARCH", "EXPERIMENTS", "TREASURY", "BENCHMARKS"]
      .map(
        (n) =>
          '<a href="' +
          n +
          '.html">' +
          {
            MODEL: "مدل",
            RESEARCH: "پژوهش",
            EXPERIMENTS: "آزمایش‌ها",
            TREASURY: "خزانه و اشتغال",
            BENCHMARKS: "سنجش عملکرد",
          }[n] +
          "</a>",
      )
      .join("") +
    "</nav></header><main>" +
    md.render(source) +
    "</main>" +
    (name === "TREASURY"
      ? '<script type="module" src="../src/ui/treasury-chart.js"></script>'
      : "") +
    "</body></html>";
  await writeFile(new URL("docs/" + name + ".html", out), html);
}
await writeFile(new URL(".nojekyll", out), "");
console.log("نسخهٔ ایستای سیویلَب در dist/ ساخته شد.");
