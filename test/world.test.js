import test from "node:test";
import assert from "node:assert/strict";
import {
  createWorld,
  step,
  applyPolicy,
  cloneWorld,
  restore,
  serialize,
} from "../src/engine/world.js";
import { audit, pay } from "../src/engine/accounting.js";
import { prepareMarkets, planFirms, labor } from "../src/engine/markets.js";
import { liquidate, housing, fiscal } from "../src/engine/institutions.js";
import { measure, gini } from "../src/engine/statistics.js";
import { compareWorld, PRESETS, describe } from "../src/engine/experiments.js";
const fresh = () => createWorld({ population: 80, seed: 42 });
test("cash, stocks, capital, employment and housing reconcile across 540 heterogeneous days", () => {
  for (const seed of [0, 99, 4294967295]) {
    const w = createWorld({ population: 180, seed });
    applyPolicy(
      w,
      {
        salesTax: 20,
        transfer: 1,
        subsidy: 1,
        publicBuild: 80,
        training: 30,
        propertyTax: 0.2,
      },
      14,
    );
    applyPolicy(
      w,
      {
        supplyAccess: 0.2,
        resourceYield: 0.5,
        housingRelease: 60,
        technology: 1.6,
      },
      47,
    );
    applyPolicy(w, { minWage: 12, benefit: 4, entryRate: 1 }, 82);
    audit(w);
    for (let i = 0; i < 180; i++) {
      step(w);
      audit(w);
    }
    assert.ok(w.seq > w.ledger.length);
    assert.ok(w.ledger.every((t) => t.day >= 178));
  }
});
test("population limits and seed bounds are enforced", () => {
  for (const n of [15, 5001, 50.2, NaN])
    assert.throws(() => createWorld({ population: n }));
  assert.throws(() => createWorld({ seed: -1 }));
  assert.equal(
    createWorld({ population: 5000, seed: 0 }).citizens.length,
    5000,
  );
});
test("step, JSON restore, and replay preserve the same world and future choices", () => {
  const a = fresh();
  for (let i = 0; i < 7; i++) step(a);
  applyPolicy(a, { benefit: 2 }, a.day + 3);
  const b = restore(serialize(a));
  for (let i = 0; i < 12; i++) {
    step(a);
    step(b);
  }
  assert.deepEqual(a, b);
  assert.notDeepEqual(
    fresh().citizens,
    createWorld({ population: 80, seed: 43 }).citizens,
  );
});
test("immediate and scheduled interventions only affect eligible days", () => {
  const w = fresh();
  applyPolicy(w, { incomeTax: 20 }, 0);
  assert.equal(w.policy.incomeTax, 20);
  applyPolicy(w, { incomeTax: 22 }, 2);
  step(w);
  assert.equal(w.policy.incomeTax, 20);
  step(w);
  assert.equal(w.policy.incomeTax, 22);
  assert.equal(w.scheduled.length, 0);
  assert.throws(() => applyPolicy(w, { minWage: 100 }));
  assert.throws(() => applyPolicy(w, { salesTax: 5 }, 0));
});
test("workers lose unaffordable jobs and can only join firms with funded vacancies", () => {
  const w = fresh(),
    m = prepareMarkets(w);
  for (const f of w.firms)
    pay(w, f.id, "GOV", w.accounts[f.id], "Fixture settlement");
  planFirms(w, m);
  labor(w, m);
  assert.equal(w.citizens.filter((c) => c.employer).length, 0);
  assert.ok(w.daily.layoffs > 0);
  audit(w);
  const f = w.firms[0];
  pay(w, "GOV", f.id, 20000, "Fixture capital");
  f.requirement = 0;
  f.demand = 40;
  const m2 = prepareMarkets(w);
  planFirms(w, m2);
  labor(w, m2);
  assert.ok(f.employees > 0);
  assert.ok(f.employees * f.wage <= w.accounts[f.id]);
  audit(w);
});
test("liquidation moves all residual cash, physical assets and capital to the owner", () => {
  const w = fresh(),
    m = prepareMarkets(w),
    f = w.firms[0],
    h = m.households.get(m.citizens.get(f.owner).household);
  const cash = w.accounts[f.owner],
    residual = w.accounts[f.id],
    stock = f.inventory.food,
    capital = f.capital;
  liquidate(w, m, f);
  assert.equal(w.accounts[f.owner], cash + residual);
  assert.equal(w.accounts[f.id], 0);
  assert.equal(h.inventory.food, stock);
  assert.equal(h.capital, capital);
  assert.equal(f.active, false);
  assert.equal(f.employees, 0);
  audit(w);
});
test("rent is paid by the members of occupied housing to its public owner", () => {
  const w = fresh(),
    m = prepareMarkets(w),
    start = w.accounts.GOV;
  housing(w, m);
  const total = w.households.reduce((n, h) => n + h.rent, 0);
  assert.equal(w.accounts.GOV - start, total);
  assert.ok(total > 0);
  const original = w.units.length;
  w.policy.housingRelease = 25;
  housing(w, m);
  assert.equal(w.units.length, original);
  assert.ok(w.units.some((u) => !u.open));
  audit(w);
});
test("transfers respect the treasury limit and never create cash", () => {
  const w = fresh(),
    m = prepareMarkets(w);
  pay(w, "GOV", w.citizens[0].id, w.accounts.GOV - 301, "Fixture treasury");
  w.policy.transfer = 20;
  w.policy.benefit = 0;
  fiscal(w, m);
  assert.equal(w.accounts.GOV, 0);
  assert.equal(w.daily.flows["Universal transfer"], 301);
  audit(w);
});
test("Gini includes zeros and output excludes all intermediate material production", () => {
  assert.equal(gini([0, 0]), 0);
  assert.equal(gini([0, 100]), 0.5);
  assert.equal(gini([9, 9, 9]), 0);
  const w = fresh();
  Object.assign(w.daily.goods.produced, {
    food: 3,
    goods: 2,
    services: 0,
    materials: 90,
  });
  assert.equal(measure(w).output, 21);
});
test("division by tied seed and baseline gives identical branches, preserving caller state", () => {
  const w = fresh();
  step(w);
  const original = cloneWorld(w);
  const { control, treatment } = compareWorld(w, "baseline", 5);
  assert.deepEqual(control, treatment);
  for (const preset of PRESETS) {
    const first = compareWorld(w, preset, 3);
    assert.equal(first.treatment.length, 3);
    assert.deepEqual(first, compareWorld(w, preset.id, 3));
  }
  assert.deepEqual(w, original);
  assert.throws(() => compareWorld(w, "baseline", 0.5));
  assert.throws(() => compareWorld(w, "missing", 1));
  assert.equal(describe([1, 2, 3]).median, 2);
});
test("tampered snapshots are rejected without changing the source", () => {
  const w = fresh();
  step(w);
  let b = cloneWorld(w);
  b.accounts.GOV++;
  assert.throws(() => restore(b));
  b = cloneWorld(w);
  b.households[0].members.push(b.citizens.at(-1).id);
  assert.throws(() => restore(b));
  b = cloneWorld(w);
  b.firms[0].inventory.food = -1;
  assert.throws(() => restore(b));
  audit(w);
});

test("genesis records endowments and a demand prior without reporting fabricated sales", () => {
  const w = fresh();
  assert.ok(w.firms.every((f) => f.sold === 0 && f.demand > 0));
  assert.equal(w.series[0].concentration, 0);
  assert.equal(w.seq, 0);
});
test("policy history survives general event log rollover and portable restore", () => {
  const w = fresh();
  for (let i = 0; i < 620; i++) applyPolicy(w, { salesTax: i % 4 }, 0);
  assert.equal(w.events.length, 600);
  assert.equal(w.interventions.length, 620);
  assert.deepEqual(restore(serialize(w)).interventions, w.interventions);
});
test("public construction and education consume actual inputs when suppliers are available", () => {
  const w = createWorld({ population: 180, seed: 3 });
  applyPolicy(w, { training: 100, publicBuild: 200 }, 0);
  const homes = w.units.length;
  for (let i = 0; i < 15; i++) step(w);
  assert.ok(w.units.length > homes);
  assert.equal(w.stockFlows.construction.goods, (w.units.length - homes) * 4);
  assert.ok(w.stockFlows.training.services > 0);
  audit(w);
});

test("service pricing distinguishes unused capacity, sell-outs and idle days", () => {
  const w = fresh();
  const f = w.firms.find((f) => f.sector === "services");
  for (const [sold, expiredServices, expected] of [
    [2, 8, 473],
    [10, 0, 489],
    [0, 0, 480],
  ]) {
    f.inventory.services = 0;
    f.price = 480;
    f.history = [
      {
        day: 3,
        sold,
        expiredServices,
        output: sold + expiredServices,
        price: 480,
        profit: 0,
      },
    ];
    w.day = 4;
    planFirms(w, prepareMarkets(w));
    assert.equal(f.price, expected);
  }
});

test("expiry informs tomorrow's offer after a legacy snapshot, including opening services", () => {
  const w = fresh();
  const initial = new Map(w.firms.map((f) => [f.id, f.inventory.services]));
  for (let day = 1; day <= 3; day++) {
    step(w);
    const legacy = cloneWorld(w);
    for (const f of legacy.firms.filter((f) => f.sector === "services")) {
      const row = f.history.at(-1);
      assert.equal(
        row.expiredServices,
        (day === 1 ? initial.get(f.id) : 0) + row.output - row.sold,
      );
      assert.equal(f.inventory.services, 0);
      delete row.expiredServices;
    }
    const restored = restore(legacy);
    const reference = cloneWorld(w);
    step(restored);
    step(reference);
    assert.deepEqual(restored, reference);
  }
});
