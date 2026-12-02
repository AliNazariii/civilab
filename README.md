# Civilab

[Persian guide](README.fa.md) · The live laboratory has a fully Persian, right-to-left interface. This English guide uses translated control names.

[Open the live laboratory](https://alinazariii.github.io/civilab/) · [Model and accounting](docs/MODEL.md) · [Experiment results](docs/EXPERIMENTS.md) · [Research](docs/RESEARCH.md)

Civilab is a browser-based laboratory for experimenting with a small artificial economy. Follow a worker’s wages into a purchase, trace the seller’s input costs, and see how the same starting economy develops under a different policy. The simulation runs locally and uses a seeded random generator. Its measures describe the artificial society.

![Civilab world overview, showing four island settlements and their economic indicators](docs/overview.png)

## First experiment

1. Open Civilab. The demonstration contains 1,200 citizens and 24 completed days in Meridian Isles. Press **Step one day** to clear the next day’s markets, or **Run** to advance continuously.
2. Select an island on the atlas and choose **Inspect settlement → Browse residents**. Open a citizen, follow their employer and inspect the postings for wages, sales or rent.
3. Open **Experiments**, select **Higher minimum wage**, choose a horizon and run the comparison. The control and treatment each start from a copy of your current world, including its random state.
4. Use **Policy studio** to intervene in the open economy. Enter the current day for immediate activation or a future effective day. **Indicators** shows dated interventions on the time series.
5. Under **World snapshots**, save in this browser or export a portable JSON file. Create a new world here to choose a population from 16 to 5,000 and an unsigned 32-bit seed. A new world opens at day zero.

## Run locally

Requires Node.js 22 or later and npm. No server account, API key or remote database is required.

```sh
npm ci
npm run dev
```

Open [the local laboratory](http://127.0.0.1:4173). Set `PORT` to choose another port. The command builds the application and serves the production files. Restart the command after changing source files.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser tests launch their own static server on port 4273. Set `CIVILAB_TEST_PORT` when that port is in use. On a new Linux runner, install Chromium with `npx playwright install --with-deps chromium`.

## Headless experiments

The engine and batch runner have no package dependencies. The following commands replay the research set, vary one parameter and measure execution speed.

```sh
npm run batch -- --population 1000 --warmup 20 --days 60 --seeds 11,23,37,53,71,97 --out docs/results
npm run batch -- --sweep minWage=3,7,9,12,16 --population 1000 --warmup 20 --days 60 --seeds 11,23,37,53,71,97 --out docs/results/wage-sweep
npm run benchmark -- --populations 250,1000,2500,5000 --warmup 5 --days 30 --seeds 101,211,307
```

Ten presets cover baseline replay, income tax and redistribution, wage floors, universal transfers, productivity, housing shortage, resource scarcity, supply disruption, restricted firm entry and regional mobility. The runner reports matched differences, period means, quantiles and seed-level rows. In six worlds with corrected service pricing, a 12-unit wage floor reduced employment by 2.95 percentage points on average across the 60 observed days and by 14.48 points on day 80. [Recorded experiments](docs/EXPERIMENTS.md)

## What drove the baseline employment decline?

In 12 paired 1,000-citizen worlds, employment in the corrected baseline fell from 78.76% on day 20 to 39.63% on day 80. Returning each day's positive treasury surplus equally to citizens lifted day-80 employment by 25.78 percentage points (20.7–29.3 across seeds), recovering 65.9% of that fall. Paying active firms instead recovered 18.8%. In the original release, the same citizen rebate recovered 40.4%. A service-pricing bug and the destination of fiscal payments both mattered. [Study, assumptions and raw data](docs/TREASURY.md)

Run `npm run treasury-study` from a Git clone containing commit `3aba424` to reproduce all 96 branches and the archived baseline checks.

## What is modeled

| Component | Implementation |
| --- | --- |
| Agents | Adult citizens with skills, personal cash, spending needs and job histories. Households share rent and inherited assets. |
| Firms | Owners, employees, funded payroll, capacity, physical stocks, adaptive posted prices, input purchases, investment, entry and orderly liquidation. |
| Markets | Sampled wage offers, goods purchases with distance fees, and a public rental market with affordability and migration. |
| Public budget | Withholding, corporate and consumption tax, capital levies, benefits, transfers, subsidies, training and construction. |
| Accounting | Every transfer moves integer cents between named accounts. A replayable three-day ledger, historical daily totals and physical stock equations support reconciliation. |
| Geography | Four connected island settlements with different endowments and rents. Map markers, footprints, routes and measurements respond to the world state. |
| Experiments | Clone a world, branch policy, compare daily outcomes in a Web Worker, and repeat across seeds from the CLI. |

The browser accepts up to 5,000 citizens. A recorded Apple M4 Pro headless run at that population took 14.38 ms per tick at the median and 16.50 ms at p95. Rendering, cloning large worlds and local storage use additional resources. [Benchmark method and measurements](docs/BENCHMARKS.md)

## Project layout

- `src/engine/` contains model rules, markets, institutions, accounting, validation, measurement and branching.
- `src/ui/` contains the live atlas, inspectors, dashboard, snapshot storage and experiment worker.
- `scripts/` contains the build, static server, batch runner and benchmark.
- `test/` contains reference economies, invariants, replay tests and Playwright journeys.
- `docs/results/` contains the underlying CSV and JSON records and the generated trajectory chart.

## Deployment

Source lives on `main`. After committing changes and installing Chromium, run `npm run deploy`. The command runs model tests, builds the static site, exercises the production files in Chromium, then publishes the verified artifact to `gh-pages` with a fast-forward push. Configure GitHub Pages to deploy from the root of that branch. Asset paths are relative to the project URL.

## Scope

Read the [model specification](docs/MODEL.md) for phase ordering, recipes, endowments and metric definitions. The [research notes](docs/RESEARCH.md) compare the assumptions with other modeling approaches. [Known limitations](KNOWN_LIMITATIONS.md) covers the financial boundary, available market institutions, historical retention and validation scope. [Engineering progress](PROGRESS.md) tracks checkpoints and follow-up work.
