# Token Radar — Model v8 (`radar-8`)

Entry for make.fun **token-radar-01**. Snapshot `as_of` **2026-11-14**,
watchlist floor **$50,000,000**, source DefiLlama
`https://api.llama.fi/protocols`. Every number below is computed from that
snapshot by `lib/model.ts`; no row, odds value, verdict, or exclusion is
hand-kept.

## Summary

`radar-8` ranks **198 pre-token protocols** by **expected launch value**:

```text
expected value = modelled launch odds × implied value if launched
```

Conditional value keeps the radar-4..7 fit unchanged. Launch odds replace
six age buckets with a fitted ridge logistic model. Farm verdicts become
wage tests: at $5,000 held 12 weeks, a row is FARM only if expected net
clears **$25/hour** after gas and net carry. Only **11 of 198** rows do.

Headline evidence:

| Model | Blind test | Result | Baseline |
|---|---|---:|---:|
| Conditional value | Walk-forward typical miss | **×2.40** | flat multiple ×4.83 |
| Conditional value | Leave-one-out typical miss | **×3.09** | flat multiple ×5.02 |
| Launch odds | 5×10-fold CV Brier / AUC | **0.1663 / 0.8318** | age buckets 0.2121 / 0.6812 |
| Accounting | Snapshot protocols accounted | **758 / 758** | 198 ranked + 416 traded + 144 set aside |
| Farm | Rows clearing $25/hour at $5,000 | **11 / 198** | 34 THIN, 153 SKIP |

Top expected value is Polymarket International: 72.13% odds × $23.73M if
launched = **$17.12M expected**. Median expected value is $1.98M; the board
total is $570.84M. Conditional value ranges from $1.78M to $59.86M, median
$6.70M.

## Accounting: all 758 protocols

| Group | Count |
|---|---:|
| Ranked: watchlist | 40 |
| Ranked: above floor, off-list | 20 |
| Ranked: early, below floor | 138 |
| Already record a token | 416 |
| Set aside by the watchlist rule | 144 |
| **Total** | **758** |

Set-aside reasons are computed from the snapshot, in rule order: CEX 42,
Liquid Staking 38, Bridge 28, Canonical Bridge 15, versioned name 11,
wrapped/staked name 5, Liquid Restaking 3, Restaked BTC 2. The largest
exclusions are named in the dashboard: Bybit ($13.82B, CEX), Bitfinex
($12.57B, CEX), Robinhood ($12.17B, CEX), WBTC ($7.91B, Bridge), and
Binance staked ETH ($7.45B, Liquid Staking).

Board rows carry integrity tags computed from the snapshot:
`off-list above floor` (20), `age unknown` (7), `kin-linked ×0.5` (7), and
`own-chain` (4). Tags are shown, not used to hide rows.

## Conditional value if launched

```text
log10(implied if launched)
  = 7.1225 + 0.4470 × log10(TVL / $100M)
  + category offset (shrunk, k=100)
  + 0.1 × clamp(change_7d, -60, 120) / 100
  + log10(sibling multiplier)        // ×0.5 if kin-linked
```

The Huber log-log curve is fitted on **105 traded peers**: protocols with a
market cap, excluding Bridge, Canonical Bridge, and CEX categories because
exchange and bridge tokens price a different thing from a protocol's own
token. Category offsets are shrunk hard at k=100, so a category moves a row
only where its peers are plentiful. A row whose first name word matches a
traded protocol is kin-linked and valued at ×0.5, because two products
would share one launch.

Blind validation on the same 105 peers:

| Variant | LOO miss | LOO within 3× | LOO ρ | WF miss | WF within 3× |
|---|---:|---:|---:|---:|---:|
| Flat multiple | ×5.02 | 35.24% | 0.37 | ×4.83 | 37.30% |
| Curve only | ×3.18 | 47.62% | 0.34 | ×2.38 | 52.55% |
| Curve + growth | ×3.12 | 48.57% | 0.34 | ×2.40 | 52.55% |
| Curve + category | ×3.22 | 47.62% | 0.34 | ×2.38 | 52.55% |
| **Final: curve + category + growth** | **×3.09** | **47.62%** | **0.34** | **×2.40** | **53.10%** |
| Curve + category + tenure | ×3.51 | 44.76% | 0.34 | ×2.36 | 52.00% |
| Curve + category + breadth | ×3.70 | 43.81% | 0.32 | ×2.25 | 52.55% |
| Curve + category × launch odds | ×3.93 | 40.95% | 0.22 | ×4.37 | 31.51% |

Tenure, breadth, and odds multipliers were rejected inside conditional
value. That is expected: conditional value predicts the cap of a token that
already launched, while odds answer a different question. Odds therefore
order the board through expected value and weight farm slices; they do not
enter the conditional fit.

Each row's P25–P75 and P10–P90 bands come from leave-one-out residuals.
Measured coverage on traded peers is 48.57% for P25–P75 and 79.05% for
P10–P90. Rank ranges come from 200 seeded bootstrap refits. The bands are
wide because the blind residuals are wide; the dashboard shows them rather
than presenting point values as prices.

## Launch odds: fitted logistic model

The outcome is whether a snapshot protocol **records a token**
(`gecko_id` or `symbol` non-null), used as the launch-odds proxy. This is a
recorded-token propensity, not a guaranteed future launch probability, and
the dashboard labels it that way. Base rate: 416/758 = 54.88%.

Ridge logistic regression, λ=1 on standardized slopes, intercept −0.7208:

| Term | Coefficient |
|---|---:|
| log age (years) | +0.270 |
| age unknown | +1.504 |
| age bend after 2y | +0.507 |
| 7d growth | −0.249 |
| 7d missing | +0.205 |
| log chain count | +0.300 |
| category token share (logit) | +0.563 |
| family already has token | +2.853 |
| log family size | −0.305 |
| yield-bearing category | +0.242 |

Category token share and family-token aggregates are computed from
training rows only in every fold, with each training row's own outcome
removed from its aggregates, so cross-validation cannot leak the label.
TVL is deliberately not an odds term: dropping it improved blind Brier
once age, category, and family were in. TVL still drives conditional
value.

Repeated stratified 5×10-fold cross-validation, drop-one ablation:

| Odds model | Brier | AUC | Accuracy |
|---|---:|---:|---:|
| Age buckets (baseline) | 0.2121 | 0.6812 | 67.94% |
| **Final logistic model** | **0.1663** | **0.8318** | **75.25%** |
| Final − family token terms | 0.1942 | 0.7690 | 70.08% |
| Final − category token share | 0.1734 | 0.8168 | 75.25% |
| Final − age bend | 0.1692 | 0.8260 | 75.25% |
| Final − chain count | 0.1672 | 0.8295 | 75.28% |
| Final − 7d growth | 0.1668 | 0.8306 | 75.04% |
| Final − yield category | 0.1665 | 0.8312 | 75.33% |
| Final + slug length (placebo) | 0.1667 | 0.8310 | 74.93% |

Every kept term worsens Brier when dropped; the placebo does not help.
Cohort walk-forward by listing date also beats buckets at every cutoff:

| Cutoff | Train / test | Model Brier | Model AUC | Bucket Brier | Bucket AUC |
|---|---:|---:|---:|---:|---:|
| 2023-01-01 | 87 / 558 | 0.3376 | 0.6940 | 0.3511 | 0.4073 |
| 2024-01-01 | 172 / 473 | 0.2464 | 0.6736 | 0.3726 | 0.4245 |
| 2024-07-01 | 231 / 414 | 0.2091 | 0.6841 | 0.3585 | 0.4627 |

Out-of-fold calibration is close across deciles, from 5.55% predicted /
4.35% actual in the lowest bin to 95.34% / 93.64% in the highest. The
detail view shows each row's logit contributions, so any odds number can
be audited term by term.

The strongest term, family already has token, needs an honest caveat: it
predicts recorded-token status very well, but a sibling token can also
mean the launch already happened under another product. The sibling ×0.5
haircut and `kin-linked` tag partly offset that on value; they do not make
the proxy a literal launch probability.

## Board: top expected values

| # | Protocol | Odds | If launched | Expected | Farm wage at $5K | Verdict |
|---:|---|---:|---:|---:|---:|---|
| 1 | Polymarket International | 72% | $23.7M | $17.1M | −$14.54/h | SKIP |
| 2 | Defi Saver Asset Management | 81% | $20.0M | $16.1M | −$7.43/h | SKIP |
| 3 | Veda | 34% | $43.4M | $14.6M | −$5.74/h | SKIP |
| 4 | Lightning Network | 71% | $17.9M | $12.7M | −$14.43/h | SKIP |
| 5 | USDD | 33% | $37.6M | $12.6M | −$6.11/h | SKIP |
| 6 | BitFi Basis | 51% | $18.9M | $9.7M | −$1.49/h | SKIP |
| 7 | Lofty | 70% | $13.8M | $9.6M | $5.25/h | SKIP |
| 8 | Steakhouse Financial | 16% | $59.2M | $9.6M | −$6.52/h | SKIP |
| 9 | b14g | 58% | $16.0M | $9.3M | −$0.44/h | SKIP |
| 10 | CIAN Yield Layer | 44% | $20.7M | $9.2M | −$10.59/h | SKIP |

Value rank is not farm rank. The largest protocols carry the most expected
value but the thinnest farm slice per dollar of TVL, so the whole top 10
fails the wage hurdle. Farmable rows are smaller protocols where a $5,000
ticket still buys a meaningful share.

## Farm economics and wage verdicts

Default scenario: **$5,000 deposit, 12-week hold, 7.5% community share,
5% T-bill rate**. Sizes shown: $2,500 / $5,000 / $7,500 / $10,000.
What-if switchers reprice share (5% / 7.5% / 10%) and T-bill (0% / 5% /
8%) with the same formula; at defaults the page shows `board.json` numbers
exactly.

```text
slice        = 7.5% × implied if launched × deposit / TVL
expected net = odds × slice − gas − net carry
net carry    = deposit × (5% − position yield) × 84/365
wage         = expected net / plan hours
pays-from    = ticket where expected net = $25/hour × plan hours
```

Gas counts only transactions the plan certainly needs: fund, approve on
EVM chains, deposit, claim, withdraw. No weekly transaction is charged,
because the snapshot records no points program; the plan checks the
protocol's own page weekly and transacts only if that page requires it.
Position yield is a stated 3.5%/year assumption for yield-bearing buckets
and 0% otherwise, so net carry is 1.5%/year or 5%/year respectively.

Verdicts:

- **ROBUST** — clears $25/hour even at P25 conditional value.
- **FARM** — clears $25/hour at the point value.
- **THIN** — pays $10–25/hour.
- **SKIP** — pays under $10/hour.

Counts by deposit:

| Deposit | ROBUST | FARM | THIN | SKIP |
|---:|---:|---:|---:|---:|
| $2,500 | 0 | 2 | 16 | 180 |
| $5,000 | 0 | 11 | 34 | 153 |
| $7,500 | 0 | 27 | 38 | 133 |
| $10,000 | 2 | 38 | 31 | 127 |

At $5,000, 80 rows never pay at any ticket size under these assumptions
(net carry outruns the expected slice per dollar), and exactly the 11 FARM
rows have pays-from at or below $5,000. The 11 FARM rows, by wage:
SyncSwap $55.29/h, Katana DEX $54.43/h, FstSwap $40.54/h, Nucleus
$39.21/h, BTCFi CDP $36.71/h, Steer Protocol $35.10/h, Set Protocol
$33.96/h, Vesu $32.64/h, Granite $31.09/h, MetalX Swap $30.75/h, and Agni
Finance $29.44/h.

Each row's plan has 10 dated steps: wallet setup, official-link and
eligibility check, funding, approve/deposit, a category-specific
preparation step, weekly checks for 12 weeks, a week-4 TVL stop-rule
check, a week-8 reprice/exit decision, day-84 claim, and withdraw/log.
Hands-on time is 2.75–3.00 hours depending on bucket and chain count, and
that time is what the wage hurdle prices. Stop rule: TVL below 80% of
deposit TVL at week 4 → withdraw half; below 50% → exit.

## $25,000 farm route

The route takes FARM rows greedily by wage, capped at $5,000 and 0.05% of
TVL per row, and skips any capped allocation that itself fails the wage
hurdle. Remainder stays unallocated rather than being forced in.

| Protocol | Deposit | Expected net | Wage |
|---|---:|---:|---:|
| SyncSwap | $3,633 | $112.72 | $39.83/h |
| Katana DEX | $3,734 | $114.16 | $40.34/h |
| FstSwap | $5,000 | $114.85 | $40.58/h |
| Steer Protocol | $5,000 | $102.36 | $35.06/h |
| Set Protocol | $5,000 | $96.21 | $34.00/h |
| **Total** | **$22,367** | **$540.30** | **$37.94/h over 14.24 h** |

$2,633 of the $25,000 stays unallocated.

## Dashboard and screenshots

The cover is evidence-first: KPI strip, top-10 expected values, value and
odds ablations, farm route, named set-asides, and self-checks in one
frame. Board view is sortable and filterable by search, category, chain,
tier, and verdict, with deposit/share/T-bill what-ifs and CSV export.
Detail view shows value build-up, odds logit contributions, nearest traded
comps, the 10-step plan, and the same plan at four sizes. Method view
carries both formulas, coefficients, calibration, walk-forward tables, and
the peer scatter. Set-aside view names exclusion reasons and the largest
excluded protocols.

Screenshots: `1-cover.png` (1200×1200), `2-board.png`,
`3-detail.png` (SyncSwap), and `4-filtered.png` (FARM filter), the last
three at 1440×900.

## Limitations

- Odds are a recorded-token propensity proxy, not a measured future launch
  probability. Family-token status is the strongest predictor and the
  easiest to misread.
- Conditional value bands are wide: typical blind miss is ×3.09
  leave-one-out. Point values rank rows; they are not price forecasts.
- Category offsets are heavily shrunk and small; most of the value signal
  is size, then growth.
- Farm slice assumes a 7.5% community allocation shared pro-rata by
  deposit/TVL with no eligibility, sybil, vesting, or dilution adjustment.
  Real programs differ, and the snapshot records no program at all.
- Gas, position yield, T-bill rate, and plan hours are stated assumptions.
  The what-if switchers exist so a reader can reprice under their own.
- Expected-value ranking is a launch-value ranking. It deliberately
  differs from conditional-value ranking, which the blind test prefers for
  predicting caps of tokens that already trade.

## Reproduce

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Node 22+, standard library only, no network, no clock, no unseeded random.
Two runs on the same snapshot produce byte-identical `board.json`,
`data.js`, dashboard, and dossier.
