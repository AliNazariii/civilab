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
