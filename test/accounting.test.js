import test from "node:test";
import assert from "node:assert/strict";
import { createWorld } from "../src/engine/world.js";
import { pay, audit } from "../src/engine/accounting.js";
import { purchase, manufacture } from "../src/engine/markets.js";

test("payroll has exact counterentries, preserves the supply, and rejects overdrafts", () => {
  const w = createWorld({ population: 24, seed: 7 }),
    c = w.citizens[0],
    f = w.firms[0],
    cash = w.accounts[c.id];
  assert.ok(pay(w, f.id, c.id, 700, "Payroll"));
  assert.equal(w.accounts[c.id], cash + 700);
  assert.ok(pay(w, c.id, "GOV", 70, "Income tax"));
  assert.ok(pay(w, "GOV", c.id, 25, "Benefit"));
  assert.equal(w.accounts[c.id], cash + 655);
  assert.equal(w.ledger.length, 3);
  assert.equal(pay(w, c.id, f.id, cash + 10000, "Purchase"), false);
  assert.throws(() => pay(w, f.id, c.id, 0.05, "Invalid"));
  audit(w);
});
test("retail purchase settles price and tax, constrained by inventory and budget", () => {
  const w = createWorld({ population: 20 }),
    c = w.citizens[0],
    f = w.firms[0];
  f.price = 100;
  w.policy.salesTax = 10;
  const before = w.accounts[c.id],
    stock = f.inventory.food;
  const q = purchase(w, c.id, f.region, f, "food", 5, 221, true);
  assert.equal(q, 2);
  assert.equal(w.accounts[c.id], before - 220);
  assert.equal(f.inventory.food, stock - 2);
  assert.deepEqual(
    w.ledger.map((t) => t.amount),
    [200, 20],
  );
  w.households[0].inventory.food += q;
  audit(w);
});
test("government procurement can buy its entire budget across regions", () => {
  const w = createWorld({ population: 16 }),
    f = w.firms[0];
  f.price = 100;
  const q = purchase(w, "GOV", (f.region + 1) % 4, f, "food", 1, 100);
  assert.equal(q, 1);
  assert.equal(w.ledger.length, 1);
  w.households[0].inventory.food++;
  audit(w);
});
test("one material is transformed per manufactured unit; no production without labor", () => {
  const w = createWorld({ population: 80 }),
    f = w.firms.find((f) => f.sector === "goods");
  f.inventory.materials = 2;
  f.employees = 4;
  assert.equal(manufacture(w, f, 1), 2);
  assert.equal(f.inventory.materials, 0);
  assert.equal(manufacture(w, f, 1), 0);
  f.employees = 0;
  f.inventory.materials = 3;
  assert.equal(manufacture(w, f, 1), 0);
});

test("returning a surplus preserves the reserve, budgets and paired cash postings to the cent", async () => {
  const { recycle } = await import("../scripts/treasury-study.js");
  for (const [percent, group] of [
    [0, "citizens"],
    [50, "citizens"],
    [100, "citizens"],
    [100, "firms"],
  ]) {
    const w = createWorld({ seed: 11, population: 16 });
    const opening = w.accounts.GOV;
    pay(w, w.citizens[0].id, "GOV", 101, "Rent");
    pay(w, "GOV", w.citizens[1].id, 12, "Benefit");
    const startRng = w.rng;
    const paid = recycle(w, opening, percent, group, pay);
    assert.equal(paid, Math.floor((89 * percent) / 100));
    assert.equal(w.accounts.GOV, opening + 89 - paid);
    const recipients = group === "firms" ? w.firms : w.citizens;
    const entries = w.ledger.filter((t) => t.type === "Fiscal rebate");
    const amounts = recipients.map(
      (r) => entries.find((t) => t.to === r.id)?.amount ?? 0,
    );
    assert.ok(Math.max(...amounts) - Math.min(...amounts) <= 1);
    assert.equal(
      amounts.reduce((a, b) => a + b, 0),
      paid,
    );
    assert.equal(w.rng, startRng);
    pay(w, "GOV", w.citizens[0].id, 250, "Benefit");
    assert.equal(recycle(w, opening, 100, group, pay), 0);
    audit(w);
  }
});
