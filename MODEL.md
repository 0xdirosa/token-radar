# Token Radar — Model v9 (`radar-9`)

Entry for make.fun **token-radar-01**. Snapshot `as_of` **2026-11-14**,
watchlist floor **$50,000,000**, source DefiLlama
`https://api.llama.fi/protocols`. Every number below is computed from that
snapshot by `lib/model.ts`; no row, odds value, verdict, or exclusion is
hand-kept.

## Summary

`radar-9` ranks **198 pre-token protocols** by **expected launch value**:

```text
expected value = modelled launch odds × implied value if launched
```

Conditional value keeps the radar-4..7 fit unchanged. Launch odds are a
fitted ridge logistic model with category, family and chain token-share
terms plus name flags, pruned by blind ablation. Farm verdicts are wage
tests: at $5,000 held 12 weeks, a row is FARM only if expected net clears
**$25/hour** after gas and net carry. Only **12 of 198** rows do.

Headline evidence:

| Model | Blind test | Result | Baseline |
|---|---|---:|---:|
| Conditional value | Walk-forward typical miss | **×2.40** | flat multiple ×4.83 |
| Conditional value | Leave-one-out typical miss | **×3.09** | flat multiple ×5.02 |
| Launch odds | 5×10-fold CV Brier / AUC | **0.1588 / 0.8472** | age buckets 0.2121 / 0.6812 |
| Accounting | Snapshot protocols accounted | **758 / 758** | 198 ranked + 416 traded + 144 set aside |
| Farm | Rows clearing $25/hour at $5,000 | **12 / 198** | 34 THIN, 152 SKIP |

Top expected value is Polymarket International: 85.23% odds × $23.73M if
launched = **$20.23M expected**. Median expected value is $1.89M; the board
total is $532.00M. Conditional value ranges from $1.78M to $59.86M, median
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

Sensitivity on narrower test sets (same fit, headline stays on all 105
peers): clean comps with mcap/TVL 0.02–3 (n=82) score LOO ×2.67 / WF
×1.98; the newest 55 peers score LOO ×2.30 / WF ×2.31. The all-peer
numbers above remain the headline because the narrower sets are easier.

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

Ridge logistic regression, λ=1 on standardized slopes, intercept +0.1789:

| Term | Coefficient |
|---|---:|
| log age (years) | +0.335 |
| age unknown | +1.469 |
| age bend after 2y | +0.454 |
| 7d growth | −0.296 |
| 7d missing | −0.175 |
| category token share (logit) | +0.455 |
| log family size | +0.056 |
| chain token share (logit) | +0.381 |
| family token share (logit) | +0.768 |
| log family token count | +0.524 |
| versioned name | +1.011 |
| wrapped/staked/bridge name | −0.207 |
| name word count | −0.106 |

Category, family and chain token-share aggregates are computed from
training rows only in every fold, with each training row's own outcome
removed from every aggregate, so cross-validation cannot leak the label.
TVL is deliberately not an odds term: dropping it improved blind Brier
once age, category, and family were in. Major-chain dummies were also
rejected — better in cross-validation, worse in cohort walk-forward.
Redundant terms (family-has-token binary, log chain count, yield-category
indicator) were pruned because dropping them improved both tests. TVL
still drives conditional value.

Repeated stratified 5×10-fold cross-validation, drop-one ablation:

| Odds model | Brier | AUC | Accuracy |
|---|---:|---:|---:|
| Age buckets (baseline) | 0.2121 | 0.6812 | 67.94% |
| **Final logistic model** | **0.1588** | **0.8472** | **75.99%** |
| Final − category token share | 0.1642 | 0.8359 | 75.88% |
| Final − age bend | 0.1605 | 0.8437 | 75.91% |
| Final − 7d growth | 0.1597 | 0.8452 | 76.02% |
| Final − chain token share | 0.1630 | 0.8392 | 75.94% |
| Final − family share terms | 0.1778 | 0.8077 | 72.90% |
| Final − name flags | 0.1597 | 0.8455 | 76.12% |
| Final + slug length (placebo) | 0.1591 | 0.8465 | 75.80% |

Every kept term worsens Brier when dropped; the placebo does not help.
Cohort walk-forward by listing date also beats buckets at every cutoff:

| Cutoff | Train / test | Model Brier | Model AUC | Bucket Brier | Bucket AUC |
|---|---:|---:|---:|---:|---:|
| 2023-01-01 | 87 / 558 | 0.2242 | 0.7273 | 0.3511 | 0.4073 |
| 2024-01-01 | 172 / 473 | 0.2202 | 0.7338 | 0.3726 | 0.4245 |
| 2024-07-01 | 231 / 414 | 0.1915 | 0.7352 | 0.3585 | 0.4627 |

Out-of-fold calibration tracks across deciles, from 6.12% predicted /
5.00% actual in the lowest bin to 96.13% / 93.53% in the highest; the
largest bin error is 8.9 points. The
detail view shows each row's logit contributions, so any odds number can
be audited term by term.

The family share terms need an honest caveat: they predict
recorded-token status very well, but a sibling token can also mean the
launch already happened under another product. The sibling ×0.5 haircut
and `kin-linked` tag partly offset that on value; they do not make the
proxy a literal launch probability. The versioned-name term is likewise a
snapshot pattern, not a causal claim.

## Board: top expected values

| # | Protocol | Odds | If launched | Expected | Farm wage at $5K | Verdict |
|---:|---|---:|---:|---:|---:|---|
| 1 | Polymarket International | 85% | $23.7M | $20.2M | −$13.22/h | SKIP |
| 2 | Defi Saver Asset Management | 76% | $20.0M | $15.3M | −$7.84/h | SKIP |
| 3 | Veda | 31% | $43.4M | $13.3M | −$5.85/h | SKIP |
| 4 | USDD | 33% | $37.6M | $12.5M | −$6.12/h | SKIP |
| 5 | Hive Protocol | 62% | $18.0M | $11.2M | −$13.87/h | SKIP |
| 6 | Lightning Network | 55% | $17.9M | $9.9M | −$16.17/h | SKIP |
| 7 | Symbiotic | 50% | $19.6M | $9.9M | −$10.07/h | SKIP |
| 8 | Lofty | 69% | $13.8M | $9.5M | $5.08/h | SKIP |
| 9 | BitFi Basis | 46% | $18.9M | $8.7M | −$2.11/h | SKIP |
| 10 | Steakhouse Financial | 14% | $59.2M | $8.5M | −$6.56/h | SKIP |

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
| $2,500 | 0 | 1 | 17 | 180 |
| $5,000 | 0 | 12 | 34 | 152 |
| $7,500 | 0 | 25 | 33 | 140 |
| $10,000 | 1 | 37 | 32 | 128 |

Exactly the 12 FARM rows have pays-from at or below $5,000. The 12 FARM
rows, by wage: SyncSwap $55.99/h, Katana DEX $50.90/h, Nucleus $43.68/h,
FstSwap $42.69/h, Binaryx Platform $35.32/h, Agni Finance $34.73/h, Set
Protocol $33.74/h, Fluxion Network $31.91/h, Granite $31.75/h, Steer
Protocol $31.73/h, MetalX Swap $30.58/h, and BTCFi CDP $29.08/h.

Each row's plan is named by category bucket (liquidity pool, curated
vault, lending supply, RWA hold, and so on) and has 10 dated steps: wallet setup, official-link and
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
| SyncSwap | $3,633 | $114.16 | $40.34/h |
| Katana DEX | $3,734 | $106.68 | $37.70/h |
| FstSwap | $5,000 | $120.95 | $42.74/h |
| Binaryx Platform | $4,496 | $87.10 | $31.67/h |
| Agni Finance | $5,000 | $98.40 | $34.77/h |
| **Total** | **$21,863** | **$527.29** | **$37.48/h over 14.07 h** |

$3,137 of the $25,000 stays unallocated.

## Dashboard and screenshots

The cover is evidence-first: KPI strip, top-10 expected values, value and
odds ablations, farm route, named set-asides, and self-checks in one
frame. Board view is sortable and filterable by search, category, chain,
tier, and verdict, with deposit/share/T-bill what-ifs and CSV export.
Detail view shows value build-up and odds logit contributions beside the
named 10-step farm plan, nearest traded comps, and the same plan at four
sizes. Method view
carries both formulas, coefficients, calibration, walk-forward tables, and
the peer scatter. Set-aside view names exclusion reasons and the largest
excluded protocols.

Screenshots: `1-cover.png` (1200×1200), `2-board.png`,
`3-detail.png` (SyncSwap), and `4-filtered.png` (FARM filter), the last
three at 1440×900.

## Limitations

- Odds are a recorded-token propensity proxy, not a measured future launch
  probability. Family share is the strongest predictor group and the
  easiest to misread; name flags are snapshot patterns, not causes.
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
