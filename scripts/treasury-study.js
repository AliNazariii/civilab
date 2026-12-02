import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdtemp,
  mkdir,
  writeFile,
  rm,
  readdir,
  readFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { describe } from "../src/engine/experiments.js";

const reference = "3aba424156cdceb3498f42aaf2074dbf7394e3b5";
const seeds = [11, 23, 37, 53, 71, 97, 101, 127, 149, 173, 197, 223];
const population = 1000,
  fork = 20,
  horizon = 180;
const checkpoints = new Set([fork, 40, 80, 120, horizon]);
const root = fileURLToPath(new URL("../", import.meta.url));
const out = resolve(root, "docs/results/treasury");
const git = (...args) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8" });
const scenarios = [
  // Warm-up version, post-fork version, fraction and recipient.
  ["fixed-control", "fixed", "fixed", 0, "citizens"],
  ["fixed-half", "fixed", "fixed", 50, "citizens"],
  ["fixed-full", "fixed", "fixed", 100, "citizens"],
  ["fixed-firms", "fixed", "fixed", 100, "firms"],
  ["old-control", "old", "old", 0, "citizens"],
  ["old-full", "old", "old", 100, "citizens"],
  ["repair-control", "old", "fixed", 0, "citizens"],
  ["repair-full", "old", "fixed", 100, "citizens"],
];
async function loadEngine(dir) {
  const module = (name) => import(pathToFileURL(join(dir, name + ".js")));
  const [{ createWorld, restore, step }, { pay, audit }, { measure }] =
    await Promise.all(["world", "accounting", "statistics"].map(module));
  return { createWorld, restore, step, pay, audit, measure };
}

// Equal per-person/per-active-firm payment, rotating the indivisible cents.
// It uses no model RNG. The money comes exclusively from that day's positive net receipts.
export function recycle(w, opening, percent, group, pay) {
  const budget = Math.floor(
    (Math.max(0, w.accounts.GOV - opening) * percent) / 100,
  );
  if (!budget) return 0;
  const recipients =
    group === "citizens" ? w.citizens : w.firms.filter((f) => f.active);
  if (!recipients.length) return 0;
  const each = Math.floor(budget / recipients.length),
    extra = budget % recipients.length;
  for (let i = 0; i < recipients.length; i++) {
    const recipient = recipients[(w.day + i) % recipients.length];
    assert.ok(
      pay(w, "GOV", recipient.id, each + Number(i < extra), "Fiscal rebate"),
    );
  }
  assert.equal(
    w.accounts.GOV,
    opening + Math.round(w.daily.revenue - w.daily.spending),
  );
  return budget;
}

const money = (w, entities) =>
  entities.reduce((n, e) => n + w.accounts[e.id], 0) / 100;
function observe(w, m, total) {
  const active = w.firms.filter((f) => f.active);
  return {
    employment: m.employment,
    treasury: m.treasury,
    treasuryShare: (100 * w.accounts.GOV) / w.moneySupply,
    householdCash: money(w, w.citizens),
    firmCash: money(w, w.firms),
    retail: (w.daily.flows["Retail sale"] || 0) / 100,
    servicePrice: m.prices.services / 100,
    serviceJobs: active
      .filter((f) => f.sector === "services")
      .reduce((n, f) => n + f.employees, 0),
    plannedJobs: active.reduce((n, f) => n + f.target, 0),
    vacancies: m.vacancies,
    stockGoods: active.reduce((n, f) => n + f.inventory.goods, 0),
    output: m.output,
    unmet: m.unmet,
    ...total,
  };
}
function record(groups, id, day, row) {
  const key = id + ":" + day;
  const sums = groups.get(key) || {};
  for (const [k, v] of Object.entries(row)) sums[k] = (sums[k] || 0) + v;
  groups.set(key, sums);
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const csv = (rows) =>
  [
    Object.keys(rows[0]).join(","),
    ...rows.map((r) => Object.values(r).join(",")),
  ].join("\n") + "\n";
const rounding = (x) => Math.round(x * 1e6) / 1e6;
async function study() {
  const temp = await mkdtemp(join(tmpdir(), "civilab-study-"));
  try {
    // Use the actually released engine, without maintaining an old-behavior switch in the product.
    const tree = git("ls-tree", "--name-only", reference + ":src/engine")
      .trim()
      .split("\n");
    await writeFile(join(temp, "package.json"), '{"type":"module"}');
    for (const name of tree)
      await writeFile(
        join(temp, name),
        git("show", reference + ":src/engine/" + name),
      );
    const fixedDir = join(root, "src/engine");
    const engines = {
      old: await loadEngine(temp),
      fixed: await loadEngine(fixedDir),
    };
    const archived = git("show", reference + ":docs/results/baseline-daily.csv")
      .trim()
      .split("\n");
    const headers = archived.shift().split(",");
    const historical = new Map(
      archived.map((line) => {
        const r = Object.fromEntries(
          line.split(",").map((v, i) => [headers[i], Number(v)]),
        );
        return [r.seed + ":" + r.day, r];
      }),
    );
    const rows = [],
      curves = new Map();
    let reconciled = 0,
      matched = 0;
    for (const seed of seeds) {
      const initial = engines.old.createWorld({ seed, population });
      assert.deepEqual(
        initial,
        engines.fixed.createWorld({ seed, population }),
      );
      const origins = {};
      for (const version of ["old", "fixed"]) {
        const w = structuredClone(initial);
        for (let i = 0; i < fork; i++) engines[version].step(w);
        origins[version] = w;
      }
      for (const [arm, warm, version, rate, group] of scenarios) {
        const engine = engines[version],
          w = engine.restore(origins[warm]);
        const total = {
          paid: 0,
          receipts: 0,
          normalSpending: 0,
          rent: 0,
          incomeTax: 0,
          corporateTax: 0,
          consumptionTax: 0,
          transport: 0,
        };
        const origin = observe(w, w.series.at(-1), total);
        rows.push({
          arm,
          seed,
          day: fork,
          ...origin,
          periodEmployment: origin.employment,
        });
        record(curves, arm, fork, origin);
        let employmentSum = 0;
        for (let day = fork + 1; day <= horizon; day++) {
          const opening = w.accounts.GOV;
          let m = engine.step(w);
          const spending = w.daily.spending,
            paid = recycle(w, opening, rate, group, engine.pay);
          if (paid) {
            // Recompute today's closing stocks/flows against yesterday's actual observation.
            w.series.pop();
            m = engine.measure(w);
            w.series.push(m);
          }
          total.paid += paid / 100;
          total.receipts += w.daily.revenue / 100;
          total.normalSpending += spending / 100;
          for (const [key, type] of [
            ["rent", "Rent"],
            ["incomeTax", "Income tax"],
            ["corporateTax", "Corporate tax"],
            ["consumptionTax", "Sales tax"],
            ["transport", "Transport"],
          ])
            total[key] += (w.daily.flows[type] || 0) / 100;
          assert.equal(
            w.accounts.GOV - opening,
            w.daily.revenue - w.daily.spending,
          );
          engine.audit(w);
          reconciled++;
          const previous = historical.get(seed + ":" + day);
          if (arm === "old-control" && previous) {
            for (const k of ["employment", "output", "treasury"])
              assert.equal(m[k], previous[k]);
            matched++;
          }
          const obs = observe(w, m, total);
          record(curves, arm, day, obs);
          employmentSum += m.employment;
          if (checkpoints.has(day))
            rows.push({
              arm,
              seed,
              day,
              ...obs,
              periodEmployment: employmentSum / (day - fork),
            });
        }
      }
      console.log("بذر " + seed + " تکمیل شد.");
    }
    assert.equal(matched, historical.size);
    const trajectory = Array.from(curves, ([k, sums]) => {
      const [arm, day] = k.split(":");
      return {
        arm,
        day: Number(day),
        ...Object.fromEntries(
          Object.entries(sums).map(([field, v]) => [
            field,
            rounding(v / seeds.length),
          ]),
        ),
      };
    });
    const data = new Map(
      rows.map((r) => [[r.arm, r.seed, r.day].join(":"), r]),
    );
    const get = (arm, seed, day) => data.get([arm, seed, day].join(":"));
    const pairs = {};
    for (const [arm, control] of [
      ["fixed-half", "fixed-control"],
      ["fixed-full", "fixed-control"],
      ["fixed-firms", "fixed-control"],
      ["old-full", "old-control"],
      ["repair-control", "old-control"],
      ["repair-full", "repair-control"],
    ]) {
      pairs[arm] = {};
      for (const day of [40, 80, 120, horizon]) {
        const effects = seeds.map(
          (s) => get(arm, s, day).employment - get(control, s, day).employment,
        );
        const decline = seeds.map(
          (s) =>
            get(control, s, fork).employment - get(control, s, day).employment,
        );
        const period = seeds.map(
          (s) =>
            get(arm, s, day).periodEmployment -
            get(control, s, day).periodEmployment,
        );
        pairs[arm][day] = {
          control,
          pp: describe(effects),
          periodMeanPP: mean(period),
          baselineFallPP: mean(decline),
          avoidedFraction: mean(effects) / mean(decline),
          positive: effects.filter((n) => n > 0).length,
        };
      }
    }
    const hash = createHash("sha256");
    for (const name of (await readdir(fixedDir))
      .filter((n) => n.endsWith(".js"))
      .sort()) {
      hash
        .update(name + "\n")
        .update(await readFile(join(fixedDir, name)))
        .update("\n");
    }
    await mkdir(out, { recursive: true });
    await Promise.all([
      writeFile(
        join(out, "seed-checkpoints.csv"),
        csv(
          rows.map((row) =>
            Object.fromEntries(
              Object.entries(row).map(([k, v]) => [
                k,
                typeof v === "number" ? rounding(v) : v,
              ]),
            ),
          ),
        ),
      ),
      writeFile(join(out, "daily-means.csv"), csv(trajectory)),
      writeFile(
        join(out, "summary.json"),
        JSON.stringify(
          {
            reference,
            fixedEngineSha256: hash.digest("hex"),
            population,
            seeds,
            fork,
            horizon,
            scenarios,
            reconciled,
            matched,
            pairs,
          },
          null,
          2,
        ) + "\n",
      ),
    ]);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await study();
