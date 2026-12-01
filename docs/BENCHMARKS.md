# Headless simulation benchmarks

## Reproduction

```sh
npm run benchmark -- --populations 250,1000,2500,5000 --warmup 5 --days 30 --seeds 101,211,307 --out docs/results/benchmark.json
```

The benchmark creates a fresh default economy per population and seed, measures initialization, then discards five warm-up ticks and times each subsequent full simulation tick with Node's monotonic clock. The timer includes market matching, settlement and statistics. The pooled p95 uses the nearest-rank method. Throughput divides the number of timed ticks by their total elapsed wall-clock time. An optional output path retains the machine description, sample counts, runs, standard deviations and quantiles. The harness detects accidental clamping of the requested citizen count.

These headless measurements omit browser layout, rendering, snapshot import/export and interactive experiment comparison. Elapsed times depend on runtime, machine load, simulated day, and the activity of the agents. Per-tick variation and tail latency matter for interactive use.
