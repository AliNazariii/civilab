# Civilab experiment notebook

## Design

For each seed, initialize a closed economy and let it run through the same warm-up. Save the resulting world, including the pseudo-random generator state. Replay its control and branch once per treatment. Policies take effect at the start of the first observation day. A paired difference is a treatment observation minus its own seed's control. Branches may consume different random numbers once decisions diverge.

The batch writes every seed's control and treatment endpoints, differences, period means, and the complete daily baseline series. The summary contains the arithmetic mean, sample standard deviation, median, quartiles and observed extremes across seeds. Quartiles use linear interpolation. These describe variation under the chosen seeds and parameterization. They carry no real-world sampling interpretation.

## Reproduction

From the repository root, run the following command using Node 22 or later. Package installation is unnecessary for the engine and batch runner.

```sh
npm run batch -- --population 1000 --warmup 20 --days 60 --seeds 11,23,37,53,71,97 --out docs/results
```

Choose one or more preset IDs with `--preset`, for example `--preset wage-floor,redistribution`. Omitting `--out` prints a summary without writing files.

- [Seed-level paired results](results/paired-endpoints.csv) include both endpoint and period-mean differences.
- [Daily baseline observations](results/baseline-daily.csv) contain one row per seed and observed day.
- [Descriptive statistics](results/summary.json) include units, run configuration and the exact policy changes.
- [Preset definitions](../src/engine/experiments.js) specify the question, control, intervention, hypothesis, relevant metrics, assumptions, interpretation and limitations for each scenario.

## Reading the experiments

Initial-firm survival is the percentage of firms active immediately before branching that are still active on the observation day. An active entrant was founded after branching and remains active on that day. These cohort measures distinguish churn from net changes in active-firm counts. Per-period figures average equally weighted simulation days within each seed. The budget and welfare observations refer to the same simulated day as production and employment.

Each experiment tests a mechanism inside a small artificial economy. The cash Gini compares individual citizens, including those with zero cash, and excludes the value of other assets. A response to a bundled intervention cannot identify each component's effect. A null result can reflect a rule that was never binding, and a dramatic response can expose an initialization or behavioral assumption. The variation across runs warrants examining individual seeds and daily paths before generalizing from the sign of a mean.
