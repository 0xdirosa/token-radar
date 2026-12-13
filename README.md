[![token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/0xdirosa/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/0xdirosa/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

# Token Radar

A token launch radar for [make.fun's token-radar-01 bounty](https://make.fun/bounty/token-radar-01). It reads a sealed DefiLlama snapshot, ranks 198 pre-token protocols by expected launch value, and prices a concrete farm plan for every row.

Two fitted models do the work:

- **Conditional value if launched** — a Huber log-log size curve fitted on 105 traded peers, with category offsets shrunk at k=100, a small 7-day growth term, and a ×0.5 sibling haircut for kin-linked rows. Blind tests: leave-one-out typical miss ×3.09, walk-forward ×2.40, against ×5.02 / ×4.83 for a flat multiple.
- **Launch odds** — a ridge logistic model of whether a snapshot protocol records a token, used as the launch-odds proxy. Terms: log age, unknown age, an age bend after two years, 7-day growth, chain count, category token share, family-token terms, and a yield-bearing-category indicator. Repeated 5×10-fold cross-validation: Brier 0.1663, AUC 0.8318, against age buckets at 0.2121 / 0.6812. Every kept term worsens Brier when dropped; a slug-length placebo does not help.

Rank is expected value: modelled odds × implied value if launched. The conditional value stays visible in its own column and in `implied_if_launched_usd`; `implied_value_usd` carries the expected value so rank 1 is the most valuable row.

Farm verdicts are wage tests, not positivity tests. At the default $5,000 deposit held 12 weeks, with a 7.5% community share, 5% T-bill rate, per-action gas, and net carry, only **11 of 198** rows clear the $25/hour hurdle (0 ROBUST, 11 FARM, 34 THIN, 153 SKIP). A capped $25,000 route deploys $22,367 across five rows for an expected $540.30 over 14.24 hours ($37.94/hour); $2,633 stays unallocated because the next capped ticket fails the hurdle. Each row carries a 10-step, dated farm plan with cost and time per step. No points program is claimed: the snapshot records none.

All 758 snapshot protocols are accounted for: 198 ranked + 416 already trading + 144 set aside, with set-aside reasons and the largest exclusions named in the dashboard.

## Run

Node 22 or later, standard library only — nothing to install:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

That writes `out/board.json`, `out/data.js`, `out/dashboard/`, `out/screenshots/` and `out/dossier.json`. Open `out/dashboard/index.html` in a browser; it loads `out/data.js` beside it and needs no network. The program is deterministic: two runs on the same snapshot write byte-identical outputs.

## Status

Model `radar-8` (`lib/model.ts`, documented in `MODEL.md`): board N=198 (40 watchlist + 20 above-floor off-list + 138 early). Screenshots: evidence-first cover at 1200×1200, board, SyncSwap detail, and FARM-filtered board at 1440×900.

Referral code: `e1r32wxx`
