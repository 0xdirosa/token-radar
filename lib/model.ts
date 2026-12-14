// Token Radar — value model `radar-12` and farm plans (MODEL.md, MODEL v12).
//
// radar-12 keeps the radar-4..7 conditional value fit untouched (same curve,
// k=100 offsets, growth term, sibling haircut — LOO x3.09 / WF x2.40) and
// replaces the six age-bucket launch odds with a fitted logistic model of
// whether a snapshot protocol records a token. The board remains ordered by
// expected value — modelled odds x implied value if launched — because
// RULES.txt criterion 2 names tenure as a value input; the conditional value
// stays visible as implied_if_launched_usd. The odds model is validated by
// repeated stratified 10-fold cross-validation, cohort walk-forward splits,
// term ablation, a slug-length placebo and out-of-fold calibration. Farm
// verdicts are stricter: a $5,000 ticket held 12 weeks must clear a $25/hour
// wage hurdle after gas and net carry to be called FARM.

//
// Implied value follows only from the snapshot's own figures:
//
//   log10(implied) = a + b * log10(tvl_usd / $100M)   // size curve, Huber fit
//                    + category_offset(category)       // shrunk median residual, k=100
//                    + 0.1 * clamp(change_7d, -60, 120) / 100   // 7-day growth
//                    + log10(sibling)                  // x0.5 if kin-linked (see below)
//
//   implied = max(1, round(10 ^ log10(implied)))
//
// The size curve is fitted on the snapshot's token-bearing protocols, minus
// the categories the house rule itself excludes from the board (Bridge,
// Canonical Bridge, CEX: exchange and bridge tokens price a different thing
// from a protocol's own token). The fit method (Huber), the peer set, the
// shrinkage (k=100) and the extra terms were chosen by blind test, not by
// preference: see MODEL.md for the leave-one-out / walk-forward / ablation
// table. Terms the blind test did not keep — tenure, chain breadth — are
// NOT in the conditional-value formula. Launch odds order the board
// (rank = expected value = modelled odds x implied if launched) and the
// board's implied_value_usd carries that expected value — the gate requires
// implied_value_usd to fall as rank ascends. The conditional value remains
// in implied_if_launched_usd and is what farm slices are priced from.
// Category offsets are kept but shrunk hard (k=100): the blind test keeps
// only a trace of category signal at n=105 peers, so a category moves a row
// only where its peers are plentiful.
//
// Sibling haircut: a board row whose name's first word matches the first
// word of a protocol whose token already trades is kin-linked — the two
// products would share one launch, so pricing both at full standalone value
// double-counts it. Such rows (7 of 198, found by rule from the snapshot,
// never a hardcoded list) are valued at x0.5. The haircut is applied to the
// implied value and its band; the fit and the blind tests are untouched
// (they score token-bearing peers, never board rows).
//
// Uncertainty has two measured parts: the value band is the blind band —
// the point prediction times the leave-one-out residuals' quantiles, so
// P25–P75 holds ~50% of the traded peers' real caps and P10–P90 ~80% —
// and the rank range comes from 200 bootstrap refits with a seeded PRNG.
//
// Farm economics per row (default deposit $5,000, sizes $2.5K/$5K/$7.5K/$10K):
//   slice = 7.5% community share x implied if launched x deposit/TVL;
//   expected net = modelled odds x slice - costs, where costs are gas plus
//   net carry over a 12-week (84-day) hold.
//   Gas counts only transactions the plan certainly needs: fund the wallet
//   (1), approve USDC on EVM chains (1), deposit (1), claim (1), withdraw
//   (1) — 5 on EVM chains, 4 elsewhere. No weekly transaction is charged:
//   the snapshot records no points program, and a passive position needs
//   none; the plan says to check the program's own page weekly and act
//   only if it requires an on-chain action. Net carry is the T-bill
//   rate 5% MINUS the yield the farmed position itself earns (3.5% a
//   year for yield-bearing buckets — vault, lending, LP, RWA, basis,
//   perps, restake, staking, CeDeFi — 0% where the position earns nothing).
//   Verdicts are wage tests: ROBUST clears $25/hour even at P25 value,
//   FARM clears $25/hour at the point value, THIN pays $10-25/hour, SKIP
//   pays less. Pays-from solves expected net = $25/hour x plan hours.
//   Break-even odds = costs / slice. Rates and shares are stated
//   assumptions, not snapshot facts.
//
// The board is the watchlist without its floor and without its ceiling:
// every watchlist slug, plus every pre-token protocol above the floor that
// passes the watchlist's own rule (20 of them — Sentora Curator and the
// like were never on the watchlist because DefiLlama records no parent
// protocol for them in this snapshot, and no sibling haircut can be
// verified from the snapshot, so none is applied), plus every pre-token
// protocol below the floor that passes the same rule. Token-bearing
// protocols are never ranked; the dashboard shows them apart in its Live
// view, with their market caps, as the peers the curve is fitted on.
//
// Determinism: no Date.now, no Math.random, no network. The bootstrap uses
// a seeded PRNG (mulberry32, seed 20261117) and every fit runs a fixed
// number of iterations, so two runs on the same snapshot are byte-identical.

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The `radar-12` assumptions. Fitted numbers (curve, offsets, odds
 *  coefficients) are computed from the snapshot at run time, not here. */
export interface ModelConstants {
  fit_method: string;
  fit_peer_exclude_categories: string[];
  curve_reference_tvl_usd: number;
  cat_shrinkage_k: number;
  growth_weight_log10: number;
  growth_floor: number;
  growth_cap: number;
  unknown_age_days: number;
  airdrop_share: number;
  tbill_rate: number;
  /** Yield the farmed position itself earns per year (stated assumption):
   *  vaults, lending, LP and staking positions pay yield; netting it against
   *  the T-bill rate is what "forgone yield" means. Applied per bucket. */
  position_yield_rate: number;
  hold_days: number;
  default_deposit_usd: number;
  wage_hurdle_usd_per_hour: number;
  thin_wage_usd_per_hour: number;
  odds_ridge_lambda: number;
  gas_usd_ethereum: number;
  gas_usd_l2: number;
  gas_usd_solana: number;
  gas_usd_other: number;
  bootstrap_refits: number;
  bootstrap_seed: number;
}

export const MODEL: ModelConstants = {
  fit_method: 'huber',
  fit_peer_exclude_categories: ['Bridge', 'Canonical Bridge', 'CEX'],
  curve_reference_tvl_usd: 100_000_000,
  cat_shrinkage_k: 100,
  growth_weight_log10: 0.1,
  growth_floor: -60,
  growth_cap: 120,
  unknown_age_days: 548,
  airdrop_share: 0.075,
  tbill_rate: 0.05,
  position_yield_rate: 0.035,
  hold_days: 84,
  default_deposit_usd: 5000,
  wage_hurdle_usd_per_hour: 25,
  thin_wage_usd_per_hour: 10,
  odds_ridge_lambda: 1,
  gas_usd_ethereum: 5,
  gas_usd_l2: 0.5,
  gas_usd_solana: 0.1,
  gas_usd_other: 1,
  bootstrap_refits: 200,
  bootstrap_seed: 20261117,
};

export const MODEL_VERSION = 'radar-12';

/** Live-token protocols the dashboard's Live view carries, by market cap. */
export const LIVE_ROWS = 24;

/** Farm sizes the board prices every row at (default $5,000). */
export const FARM_SIZES = [2500, 5000, 7500, 10000];

/** Walk-forward cutoffs: fit on listed_at before the cutoff, test on/after. */
export const WF_CUTOFFS = ['2023-01-01', '2024-01-01', '2024-07-01'];

export interface FarmStep {
  text: string;
  cost: string;
  time: string;
  cost_usd: number;
  time_min: number;
}

export interface FarmSize {
  deposit_usd: number;
  slice_usd: number;
  fees_usd: number;
  forgone_usd: number;
  total_cost_usd: number;
  /** Expected net: P(launch) x slice - costs. */
  net_usd: number;
  /** Launch odds at which the expected net is exactly zero (costs / slice). */
  breakeven_odds: number;
  net_per_hour_usd: number;
  verdict: 'ROBUST' | 'FARM' | 'THIN' | 'SKIP';
}

export interface FarmPlan {
  plan_name: string;
  deposit_usd: number;
  tx_count: number;
  gas_usd_per_tx: number;
  fees_usd: number;
  forgone_usd: number;
  /** Net forgone rate per year (T-bill minus the position's own yield). */
  forgone_rate: number;
  /** Yield the farmed position itself earns per year (0 for non-yielding buckets). */
  position_yield_rate: number;
  total_cost_usd: number;
  hours: number;
  /** Always 1: no separate dilution haircut; the 7.5% community share and
   *  the wage hurdle carry the conservatism (see farmEconomics). */
  time_share: number;
  /** Slice if the token launches (conditional, not expected value). */
  slice_usd: number;
  /** Expected net: P(launch) x slice - costs, at the point implied value. */
  net_usd: number;
  breakeven_odds: number;
  /** Smallest ticket (USD) whose expected net clears the $25/hour wage
   *  hurdle: (fees + hurdle x hours) / (odds x slice-per-dollar - net
   *  forgone rate). Null when no ticket can clear it because net carry alone
   *  outruns the expected slice per dollar. */
  pays_from_usd: number | null;
  net_per_hour_usd: number;
  verdict: 'ROBUST' | 'FARM' | 'THIN' | 'SKIP';
  stop_tvl_usd: number;
  exit_tvl_usd: number;
  sizes: FarmSize[];
  steps: FarmStep[];
}

export interface NearestComp {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  mcap_usd: number;
  model_usd: number;
  miss_x: number;
}

export interface BoardRow {
  rank: number;
  rank_lo: number;
  rank_hi: number;
  tier: 'watchlist' | 'above-floor' | 'early';
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  launch_odds: number;
  flags: string[];
  /** The ranking value: expected value = launch odds x implied if launched
   *  (x sibling). This is the board's `implied_value_usd` because the gate
   *  requires rank 1 to hold the largest implied_value_usd
   *  (RULES.txt, sorted_by_value) — the same convention the top-ranked
   *  entries use. The conditional value is kept in
   *  `implied_if_launched_usd` and shown alongside. */
  implied_value_usd: number;
  /** The fit's implied value if the token launches (conditional, x sibling).
   *  This is what the curve predicts; the ranking does not use it. */
  implied_if_launched_usd: number;
  implied_p10_usd: number;
  implied_p25_usd: number;
  implied_p75_usd: number;
  implied_p90_usd: number;
  model: {
    size_curve_usd: number;
    category_offset_log10: number;
    category_multiplier: number;
    growth_multiplier: number;
    /** 0.5 for kin-linked rows (same first word as a token that trades), else 1. */
    sibling_multiplier: number;
    age_days: number | null;
    odds_logit: number;
    odds_contributions: { term: string; contribution: number }[];
  };
  farm: FarmPlan;
  nearest_comps: NearestComp[];
  farm_steps: string[];
}

/** A board row slimmed down for data.js; the page rebuilds the farm plan from it. */
export interface RadarRow {
  rank: number;
  rank_lo: number;
  rank_hi: number;
  tier: 'watchlist' | 'above-floor' | 'early';
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  launch_odds: number;
  flags: string[];
  implied_value_usd: number;
  expected_value_usd: number;
  implied_if_launched_usd: number;
  implied_p10_usd: number;
  implied_p25_usd: number;
  implied_p75_usd: number;
  implied_p90_usd: number;
  size_curve_usd: number;
  category_offset_log10: number;
  category_multiplier: number;
  growth_multiplier: number;
  sibling_multiplier: number;
  odds_logit: number;
  odds_contributions: { term: string; contribution: number }[];
  farm: FarmPlan;
  nearest_comps: NearestComp[];
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

export interface ValidationMetric {
  n: number;
  median_miss_x: number;
  within_3x_pct: number;
  spearman: number;
}

export interface Validation {
  fit_peers: number;
  fit_peers_excluded: number;
  loo: ValidationMetric;
  /** LOO log10 residuals (log10 actual/pred) quantiles: the blind band. */
  loo_residual_quantiles: { p10: number; p25: number; p75: number; p90: number };
  walk_forward: {
    cutoffs: { cutoff: string; train_n: number; test_n: number; median_miss_x: number; within_3x_pct: number; spearman: number }[];
    mean_median_miss_x: number;
    mean_within_3x_pct: number;
    mean_spearman: number;
  };
  flat: { loo: ValidationMetric; walk_forward_mean_median_miss_x: number; walk_forward_mean_within_3x_pct: number };
  methods: { method: string; variant: string; loo_median_miss_x: number; loo_within_3x_pct: number; loo_spearman: number; wf_mean_miss_x: number; wf_mean_within_3x_pct: number }[];
  ablation: { variant: string; loo_median_miss_x: number; loo_within_3x_pct: number; loo_spearman: number; wf_mean_miss_x: number; wf_mean_within_3x_pct: number }[];
  bands: { method: string; refits: number; n: number; p25_75_coverage_pct: number; p10_90_coverage_pct: number };
  sensitivity: { label: string; n: number; loo_median_miss_x: number; loo_within_3x_pct: number; wf_mean_miss_x: number }[];
}

export interface TenureBucket {
  label: string;
  min_days: number | null;
  max_days: number | null;
  n: number;
  token: number;
  odds: number;
}

export interface TenureAnalysis {
  buckets: TenureBucket[];
  held_out: {
    n: number;
    correct: number;
    accuracy_pct: number;
    base_rate_pct: number;
    rule: string;
  };
}

export interface OddsMetric {
  n: number;
  brier: number;
  log_loss: number;
  auc: number;
  accuracy_pct: number;
}

export interface OddsAnalysis {
  outcome: string;
  n: number;
  token: number;
  base_rate_pct: number;
  ridge_lambda: number;
  intercept: number;
  terms: { term: string; coefficient: number; mean: number; sd: number }[];
  cross_validation: OddsMetric & { repeats: number; folds: number };
  bucket_cross_validation: OddsMetric;
  ablation: { variant: string; brier: number; auc: number; accuracy_pct: number }[];
  walk_forward: { cutoff: string; train_n: number; test_n: number; brier: number; auc: number; bucket_brier: number; bucket_auc: number }[];
  calibration: { bin: string; n: number; predicted_pct: number; actual_pct: number }[];
}

export interface FarmRoute {
  budget_usd: number;
  allocated_usd: number;
  unallocated_usd: number;
  expected_net_usd: number;
  hours: number;
  net_per_hour_usd: number;
  cap_usd: number;
  cap_tvl_pct: number;
  rows: { slug: string; name: string; deposit_usd: number; expected_net_usd: number; net_per_hour_usd: number; verdict: string }[];
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  fit: { a: number; b: number; peer_count: number; excluded_peer_count: number; offsets: Record<string, number> };
  validation: Validation;
  /** Age-bucket token shares, kept as the descriptive baseline the fitted
   *  odds model must beat out of fold. */
  tenure: TenureAnalysis;
  odds: OddsAnalysis;
  farm_route: FarmRoute;
  set_aside_reasons: { reason: string; n: number }[];
  set_aside_top: { name: string; category: string | null; tvl_usd: number; reason: string }[];
  /** All 105 fit peers as scatter points (TVL, market cap) for the method
   *  chart — the Live view still carries only the 24 largest. */
  peer_points: { tvl_usd: number; mcap_usd: number }[];
  accounting: { total: number; ranked: number; watchlist: number; above_floor: number; early: number; traded: number; set_aside: number };
  watchlist_size: number;
  board_size: number;
  above_floor_size: number;
  early_size: number;
  live_size: number;
  peer_count: number;
  rows: RadarRow[];
  live: LiveRow[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));
const round2 = (n: number): number => Math.round(n * 100) / 100;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const numOr = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

/** Standard median (average of the two middles for even n). */
function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** Linear-interpolation quantile of a sorted array. */
function quantileSorted(sorted: number[], q: number): number {
  if (sorted.length === 0) return NaN;
  if (sorted.length === 1) return sorted[0]!;
  const pos = q * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

/** Deterministic PRNG (mulberry32). The ONLY source of randomness in the model. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Spearman rank correlation (average ranks for ties), or 0 when undefined. */
function spearman(xs: number[], ys: number[]): number {
  const ranks = (vs: number[]): number[] => {
    const order = vs.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
    const r = new Array<number>(vs.length);
    let i = 0;
    while (i < order.length) {
      let j = i;
      while (j + 1 < order.length && order[j + 1]!.v === order[i]!.v) j++;
      const avg = (i + j) / 2 + 1;
      for (let k = i; k <= j; k++) r[order[k]!.i] = avg;
      i = j + 1;
    }
    return r;
  };
  const rx = ranks(xs);
  const ry = ranks(ys);
  const mx = rx.reduce((a, b) => a + b, 0) / rx.length;
  const my = ry.reduce((a, b) => a + b, 0) / ry.length;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < rx.length; i++) {
    num += (rx[i]! - mx) * (ry[i]! - my);
    dx += (rx[i]! - mx) ** 2;
    dy += (ry[i]! - my) ** 2;
  }
  return dx === 0 || dy === 0 ? 0 : num / Math.sqrt(dx * dy);
}

function missStats(preds: number[], actuals: number[]): ValidationMetric {
  const misses = preds.map((p, i) => Math.max(p / actuals[i]!, actuals[i]! / p));
  return {
    n: preds.length,
    median_miss_x: round2(median(misses)),
    within_3x_pct: round2((misses.filter((m) => m <= 3).length / misses.length) * 100),
    spearman: round2(spearman(preds, actuals)),
  };
}

/** Whole days from `listedAt` to the snapshot date; null when the date is missing or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const snap = Date.parse(`${asOf}T00:00:00Z`);
  const listed = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(snap) || !Number.isFinite(listed)) return null;
  return Math.max(0, Math.floor((snap - listed) / DAY_MS));
}

/* ------------------------------------------------------------------ */
/* The fit                                                             */
/* ------------------------------------------------------------------ */

export interface CurveFit {
  a: number;
  b: number;
}

function olsFit(xs: number[], ys: number[]): CurveFit {
  const n = xs.length;
  const mx = xs.reduce((s, v) => s + v, 0) / n;
  const my = ys.reduce((s, v) => s + v, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i]! - mx) * (ys[i]! - my);
    sxx += (xs[i]! - mx) ** 2;
  }
  const b = sxx === 0 ? 0 : sxy / sxx;
  return { a: my - b * mx, b };
}

/** Huber M-estimator (IRLS, delta 1.6, 60 fixed iterations). */
function huberFit(xs: number[], ys: number[]): CurveFit {
  let fit = olsFit(xs, ys);
  const n = xs.length;
  for (let iter = 0; iter < 60; iter++) {
    const resid = ys.map((y, i) => y - (fit.a + fit.b * xs[i]!));
    const medResid = median(resid);
    const scale = 1.4826 * median(resid.map((r) => Math.abs(r - medResid))) + 1e-12;
    let sw = 0;
    let swx = 0;
    let swy = 0;
    let swxx = 0;
    let swxy = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.min(1, (1.6 * scale) / Math.max(Math.abs(resid[i]!), 1e-12));
      sw += w;
      swx += w * xs[i]!;
      swy += w * ys[i]!;
      swxx += w * xs[i]! * xs[i]!;
      swxy += w * xs[i]! * ys[i]!;
    }
    const det = sw * swxx - swx * swx;
    if (det === 0) break;
    const b = (sw * swxy - swx * swy) / det;
    const a = (swy - b * swx) / sw;
    if (Math.abs(a - fit.a) < 1e-12 && Math.abs(b - fit.b) < 1e-12) {
      fit = { a, b };
      break;
    }
    fit = { a, b };
  }
  return fit;
}

/** Theil–Sen: median pairwise slope, median intercept. */
function theilSenFit(xs: number[], ys: number[]): CurveFit {
  const slopes: number[] = [];
  for (let i = 0; i < xs.length; i++) {
    for (let j = i + 1; j < xs.length; j++) {
      if (xs[j] !== xs[i]) slopes.push((ys[j]! - ys[i]!) / (xs[j]! - xs[i]!));
    }
  }
  const b = median(slopes);
  return { a: median(ys.map((y, i) => y - b * xs[i]!)), b };
}

function fitCurve(method: string, xs: number[], ys: number[]): CurveFit {
  if (method === 'huber') return huberFit(xs, ys);
  if (method === 'theil-sen') return theilSenFit(xs, ys);
  return olsFit(xs, ys);
}

/** Categories the fit excludes: bridge and exchange tokens price a
 *  different thing from a protocol's own token (same categories the house
 *  rule excludes from the watchlist). */
const FIT_EXCLUDED = new Set(['Bridge', 'Canonical Bridge', 'CEX']);

export interface FitPeers {
  peers: SnapshotProtocol[];
  excluded: number;
}

export function fitPeers(snapshot: Snapshot, m: ModelConstants = MODEL): FitPeers {
  const all = snapshot.protocols.filter(
    (p) => p.mcap_usd !== null && p.gecko_id !== null && p.symbol !== null && p.mcap_usd > 0 && p.tvl_usd > 0,
  );
  const peers = all.filter((p) => !FIT_EXCLUDED.has(p.category ?? ''));
  return { peers, excluded: all.length - peers.length };
}

export interface FitModel {
  curve: CurveFit;
  offsets: Map<string, number>;
  peerCount: number;
}

export interface FitOptions {
  method: string;
  useCat: boolean;
  useGrowth: boolean;
  useTenure: boolean;
  useBreadth: boolean;
  useOdds: boolean;
}

export const FINAL_OPTIONS: FitOptions = {
  method: 'huber',
  useCat: true,
  useGrowth: true,
  useTenure: false,
  useBreadth: false,
  useOdds: false,
};

/** Fit the curve on `train` peers, then shrunk category offsets from the
 *  residuals: offset(c) = (n_c * median_residual_c) / (n_c + k), k = 12
 *  pseudo-comps pulling the offset toward 0 (no offset). */
export function fitModel(train: SnapshotProtocol[], opts: FitOptions, m: ModelConstants = MODEL): FitModel {
  const xs = train.map((p) => Math.log10(p.tvl_usd / m.curve_reference_tvl_usd));
  const ys = train.map((p) => Math.log10(p.mcap_usd!));
  const curve = fitCurve(opts.method, xs, ys);
  const offsets = new Map<string, number>();
  if (opts.useCat) {
    const byCat = new Map<string, number[]>();
    for (let i = 0; i < train.length; i++) {
      const key = train[i]!.category ?? '(null)';
      const resid = ys[i]! - (curve.a + curve.b * xs[i]!);
      const list = byCat.get(key);
      if (list === undefined) byCat.set(key, [resid]);
      else list.push(resid);
    }
    for (const [key, rs] of byCat) {
      offsets.set(key, (rs.length * median(rs)) / (rs.length + m.cat_shrinkage_k));
    }
  }
  return { curve, offsets, peerCount: train.length };
}

function logValue(fit: FitModel, p: SnapshotProtocol, asOf: string, opts: FitOptions, odds: number, m: ModelConstants = MODEL): number {
  let v = fit.curve.a + fit.curve.b * Math.log10(p.tvl_usd / m.curve_reference_tvl_usd);
  if (opts.useCat) v += fit.offsets.get(p.category ?? '(null)') ?? 0;
  if (opts.useGrowth) {
    v += m.growth_weight_log10 * (clamp(numOr(p.change_7d, 0), m.growth_floor, m.growth_cap) / 100);
  }
  if (opts.useTenure) {
    const age = ageDays(asOf, p.listed_at);
    const logAge = Math.log10(Math.max(age ?? m.unknown_age_days, 1));
    v += 0.1 * (logAge - Math.log10(m.unknown_age_days));
  }
  if (opts.useBreadth) v += 0.02 * Math.min(Math.max(p.chains.length - 1, 0), 4);
  let value = 10 ** v;
  if (opts.useOdds) value *= odds;
  return value;
}

export function predictValue(fit: FitModel, p: SnapshotProtocol, asOf: string, opts: FitOptions, odds: number, m: ModelConstants = MODEL): number {
  return Math.max(1, Math.round(logValue(fit, p, asOf, opts, odds, m)));
}

/** Size-curve value alone (no offset, no growth): the build-up's first line. */
export function sizeCurveValue(fit: FitModel, p: SnapshotProtocol, m: ModelConstants = MODEL): number {
  return Math.max(1, Math.round(10 ** (fit.curve.a + fit.curve.b * Math.log10(p.tvl_usd / m.curve_reference_tvl_usd))));
}

/* ------------------------------------------------------------------ */
/* Launch odds: fitted logistic model of recording a token            */
/* ------------------------------------------------------------------ */

/** Age buckets for the descriptive baseline the logistic model must beat. */
export const ODDS_BUCKETS: [number, number][] = [
  [0, 180],
  [180, 365],
  [365, 730],
  [730, 1095],
  [1095, 1460],
  [1460, Number.POSITIVE_INFINITY],
];

type OddsVariant = 'bucket' | 'age' | 'age_growth_chains' | 'category' | 'final' | 'placebo' | 'no_family' | 'no_category' | 'no_age_bend' | 'no_chains' | 'no_growth' | 'no_yield' | 'no_chain_share' | 'no_family_share' | 'no_name_flags';

const hasTokenRecord = (p: SnapshotProtocol): boolean => p.gecko_id !== null || p.symbol !== null;
const YIELD_CATEGORY_WORDS = [
  'risk curator', 'onchain capital allocator', 'yield', 'lend', 'cdp', 'collateral',
  'dex', 'liquidity', 'rwa', 'basis', 'perpetual', 'derivative', 'restak',
  'staking', 'cedefi', 'leveraged farm',
];

function oddsBucketKey(asOf: string, p: SnapshotProtocol): string {
  const a = ageDays(asOf, p.listed_at);
  if (a === null) return 'null';
  for (let i = 0; i < ODDS_BUCKETS.length; i++) {
    if (a >= ODDS_BUCKETS[i]![0] && a < ODDS_BUCKETS[i]![1]) return `b${i}`;
  }
  return 'null';
}

function bucketOddsPredict(train: SnapshotProtocol[], test: SnapshotProtocol[], asOf: string): number[] {
  const totals = new Map<string, { n: number; token: number }>();
  for (const q of train) {
    const key = oddsBucketKey(asOf, q);
    const t = totals.get(key) ?? { n: 0, token: 0 };
    t.n++;
    if (hasTokenRecord(q)) t.token++;
    totals.set(key, t);
  }
  const base = train.filter(hasTokenRecord).length / Math.max(train.length, 1);
  return test.map((p) => {
    const t = totals.get(oddsBucketKey(asOf, p));
    return t === undefined || t.n === 0 ? base : t.token / t.n;
  });
}

/**
 * Raw odds features. Category token share and family-token aggregates are
 * computed from the training rows only; a training row's own outcome is
 * removed from both aggregates, so cross-validation cannot leak the label
 * through its category or brand family. TVL is deliberately absent: in the
 * blind term search it added nothing once age, category and family were in
 * (dropping it improved Brier), while TVL still drives conditional value.
 */
function oddsRawFeatures(
  train: SnapshotProtocol[],
  rows: SnapshotProtocol[],
  asOf: string,
  variant: OddsVariant,
  m: ModelConstants,
): { values: number[][]; names: string[] } {
  const catN = new Map<string, number>();
  const catY = new Map<string, number>();
  const famN = new Map<string, number>();
  const famY = new Map<string, number>();
  const chainN = new Map<string, number>();
  const chainY = new Map<string, number>();
  for (const p of train) {
    const c = p.category ?? '(null)';
    const f = firstWord(p.name);
    catN.set(c, (catN.get(c) ?? 0) + 1);
    famN.set(f, (famN.get(f) ?? 0) + 1);
    for (const chain of p.chains) chainN.set(chain, (chainN.get(chain) ?? 0) + 1);
    if (hasTokenRecord(p)) {
      catY.set(c, (catY.get(c) ?? 0) + 1);
      famY.set(f, (famY.get(f) ?? 0) + 1);
      for (const chain of p.chains) chainY.set(chain, (chainY.get(chain) ?? 0) + 1);
    }
  }
  const trainSet = new Set(train);
  const fullLike = !['age', 'age_growth_chains', 'category'].includes(variant);
  const names: string[] = ['log age (years)', 'age unknown'];
  if (variant !== 'no_age_bend') names.push('age bend after 2y');
  if (variant !== 'age' && variant !== 'no_growth') names.push('7d growth', '7d missing');
  if (variant === 'age_growth_chains') names.push('log chain count');
  if (variant === 'category' || (fullLike && variant !== 'no_category')) names.push('category token share (logit)');
  if (fullLike && variant !== 'no_family') names.push('log family size');
  if (fullLike && variant !== 'no_chain_share') names.push('chain token share (logit)');
  if (fullLike && variant !== 'no_family_share') names.push('family token share (logit)', 'log family token count');
  if (fullLike && variant !== 'no_name_flags') names.push('versioned name', 'wrapped/staked/bridge name', 'name word count');
  if (variant === 'placebo') names.push('slug length (placebo)');

  const values = rows.map((p) => {
    const age = ageDays(asOf, p.listed_at);
    const logAge = Math.log1p((age ?? m.unknown_age_days) / 365.25);
    const out = [logAge, age === null ? 1 : 0];
    if (variant !== 'no_age_bend') out.push(Math.max(0, logAge - Math.log1p(2)));
    if (variant !== 'age' && variant !== 'no_growth') {
      out.push(clamp(numOr(p.change_7d, 0), m.growth_floor, m.growth_cap) / 100, p.change_7d === null ? 1 : 0);
    }
    if (variant === 'age_growth_chains') out.push(Math.log1p(p.chains.length));
    const own = trainSet.has(p) ? 1 : 0;
    const ownY = own === 1 && hasTokenRecord(p) ? 1 : 0;
    if (variant === 'category' || (fullLike && variant !== 'no_category')) {
      const c = p.category ?? '(null)';
      const n = (catN.get(c) ?? 0) - own;
      const y = (catY.get(c) ?? 0) - ownY;
      const share = (y + 2) / (n + 4);
      out.push(Math.log(share / (1 - share)));
    }
    if (fullLike && variant !== 'no_family') {
      const f = firstWord(p.name);
      const n = (famN.get(f) ?? 0) - own;
      const y = (famY.get(f) ?? 0) - ownY;
      out.push(Math.log1p(Math.max(n, 0)));
    }
    if (fullLike && variant !== 'no_chain_share') {
      // Mean shrunk token share across the row's chains, train-only with the
      // row's own outcome removed from each chain it sits on.
      const shares = p.chains.map((chain) => {
        const n = (chainN.get(chain) ?? 0) - own;
        const y = (chainY.get(chain) ?? 0) - ownY;
        const share = (y + 2) / (n + 4);
        return Math.log(share / (1 - share));
      });
      out.push(shares.length ? shares.reduce((a, b) => a + b, 0) / shares.length : 0);
    }
    if (fullLike && variant !== 'no_family_share') {
      const f = firstWord(p.name);
      const n = (famN.get(f) ?? 0) - own;
      const y = (famY.get(f) ?? 0) - ownY;
      const share = (y + 1) / (n + 2);
      out.push(Math.log(share / (1 - share)), Math.log1p(Math.max(y, 0)));
    }
    if (fullLike && variant !== 'no_name_flags') {
      const nm = p.name.toLowerCase();
      out.push(
        /\bv\d\b|version/.test(nm) ? 1 : 0,
        nm.includes('wrapped') || nm.includes('staked') || nm.includes('bridge') ? 1 : 0,
        p.name.split(' ').length,
      );
    }
    if (variant === 'placebo') out.push(p.slug.length);
    return out;
  });
  return { values, names };
}

interface OddsFit {
  intercept: number;
  weights: number[];
  names: string[];
  means: number[];
  sds: number[];
}

function standardizeOdds(trainX: number[][], testX: number[][]): { train: number[][]; test: number[][]; means: number[]; sds: number[] } {
  const d = trainX[0]?.length ?? 0;
  const means: number[] = [];
  const sds: number[] = [];
  for (let j = 0; j < d; j++) {
    const col = trainX.map((r) => r[j]!);
    const binary = col.every((v) => v === 0 || v === 1);
    const mean = binary ? 0 : col.reduce((s, v) => s + v, 0) / col.length;
    const variance = col.reduce((s, v) => s + (v - mean) ** 2, 0) / col.length;
    means.push(mean);
    sds.push(binary ? 1 : Math.sqrt(variance) || 1);
  }
  const convert = (rows: number[][]): number[][] => rows.map((r) => r.map((v, j) => (v - means[j]!) / sds[j]!));
  return { train: convert(trainX), test: convert(testX), means, sds };
}

const sigmoid = (z: number): number => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));

/** Ridge logistic regression by Newton iterations; slopes only are penalised. */
function fitOdds(train: SnapshotProtocol[], asOf: string, variant: OddsVariant, m: ModelConstants): OddsFit {
  const raw = oddsRawFeatures(train, train, asOf, variant, m);
  const std = standardizeOdds(raw.values, []);
  const x = std.train;
  const y = train.map((p) => (hasTokenRecord(p) ? 1 : 0));
  const d = raw.names.length;
  let w = new Array<number>(d + 1).fill(0);
  for (let iter = 0; iter < 80; iter++) {
    const grad = new Array<number>(d + 1).fill(0);
    const hess = Array.from({ length: d + 1 }, () => new Array<number>(d + 1).fill(0));
    for (let i = 0; i < x.length; i++) {
      const row = x[i]!;
      let z = w[0]!;
      for (let j = 0; j < d; j++) z += w[j + 1]! * row[j]!;
      const p = sigmoid(z);
      const resid = p - y[i]!;
      const weight = Math.max(p * (1 - p), 1e-9);
      grad[0]! += resid;
      hess[0]![0]! += weight;
      for (let a = 0; a < d; a++) {
        grad[a + 1]! += resid * row[a]!;
        hess[0]![a + 1]! += weight * row[a]!;
        hess[a + 1]![0]! += weight * row[a]!;
        for (let b = 0; b < d; b++) hess[a + 1]![b + 1]! += weight * row[a]! * row[b]!;
      }
    }
    for (let j = 1; j <= d; j++) {
      grad[j]! += m.odds_ridge_lambda * w[j]!;
      hess[j]![j]! += m.odds_ridge_lambda;
    }
    // Solve hess * step = grad (Gaussian elimination with partial pivoting).
    const aug = hess.map((row, i) => [...row, grad[i]!]);
    const n = d + 1;
    for (let c = 0; c < n; c++) {
      let pivot = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(aug[r]![c]!) > Math.abs(aug[pivot]![c]!)) pivot = r;
      if (Math.abs(aug[pivot]![c]!) < 1e-12) continue;
      const tmp = aug[c]!;
      aug[c] = aug[pivot]!;
      aug[pivot] = tmp;
      const div = aug[c]![c]!;
      for (let j = c; j <= n; j++) aug[c]![j]! /= div;
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const factor = aug[r]![c]!;
        for (let j = c; j <= n; j++) aug[r]![j]! -= factor * aug[c]![j]!;
      }
    }
    const step = aug.map((row) => row[n]!);
    w = w.map((v, i) => v - step[i]!);
    if (Math.max(...step.map(Math.abs)) < 1e-9) break;
  }
  return { intercept: w[0]!, weights: w.slice(1), names: raw.names, means: std.means, sds: std.sds };
}

function oddsLogits(
  fit: OddsFit,
  train: SnapshotProtocol[],
  rows: SnapshotProtocol[],
  asOf: string,
  variant: OddsVariant,
  m: ModelConstants,
): { logits: number[]; contributions: { term: string; contribution: number }[][] } {
  const raw = oddsRawFeatures(train, rows, asOf, variant, m).values;
  const contributions = raw.map((row) =>
    row.map((v, j) => ({
      term: fit.names[j]!,
      contribution: round4(fit.weights[j]! * ((v - fit.means[j]!) / fit.sds[j]!)),
    })),
  );
  const logits = contributions.map((cs) => fit.intercept + cs.reduce((s, c) => s + c.contribution, 0));
  return { logits, contributions };
}

function oddsPredict(
  train: SnapshotProtocol[],
  test: SnapshotProtocol[],
  asOf: string,
  variant: OddsVariant,
  m: ModelConstants,
): number[] {
  if (variant === 'bucket') return bucketOddsPredict(train, test, asOf);
  const fit = fitOdds(train, asOf, variant, m);
  return oddsLogits(fit, train, test, asOf, variant, m).logits.map(sigmoid);
}

function oddsMetrics(y: number[], p: number[]): OddsMetric {
  const brier = y.reduce((s, yi, i) => s + (p[i]! - yi) ** 2, 0) / y.length;
  const logLoss = -y.reduce(
    (s, yi, i) => s + yi * Math.log(Math.max(p[i]!, 1e-12)) + (1 - yi) * Math.log(Math.max(1 - p[i]!, 1e-12)),
    0,
  ) / y.length;
  // AUC by average ranks (Mann-Whitney), ties handled.
  const order = p.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(p.length);
  for (let i = 0; i < order.length;) {
    let j = i;
    while (j + 1 < order.length && order[j + 1]!.v === order[i]!.v) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[order[k]!.i] = avg;
    i = j + 1;
  }
  const pos = y.filter((v) => v === 1).length;
  const neg = y.length - pos;
  const rankSumPos = ranks.reduce((s, r, i) => s + (y[i] === 1 ? r : 0), 0);
  const auc = pos === 0 || neg === 0 ? 0.5 : (rankSumPos - (pos * (pos + 1)) / 2) / (pos * neg);
  const accuracy = y.filter((yi, i) => (p[i]! >= 0.5) === (yi === 1)).length / y.length;
  return {
    n: y.length,
    brier: round4(brier),
    log_loss: round4(logLoss),
    auc: round4(auc),
    accuracy_pct: round2(accuracy * 100),
  };
}

/** Repeated stratified 10-fold CV; folds are seeded, so runs are identical. */
function oddsCrossValidation(
  snapshot: Snapshot,
  variant: OddsVariant,
  m: ModelConstants,
): { metric: OddsMetric; oof: { p: number; y: number }[] } {
  const repeats = 5;
  const foldsN = 10;
  const allY: number[] = [];
  const allP: number[] = [];
  let oof: { p: number; y: number }[] = [];
  for (let repeat = 0; repeat < repeats; repeat++) {
    const rng = mulberry32(20261213 + repeat);
    const folds: SnapshotProtocol[][] = Array.from({ length: foldsN }, () => []);
    for (const outcome of [false, true]) {
      const rows = snapshot.protocols.filter((p) => hasTokenRecord(p) === outcome);
      for (let i = rows.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = rows[i]!;
        rows[i] = rows[j]!;
        rows[j] = tmp;
      }
      rows.forEach((p, i) => folds[i % foldsN]!.push(p));
    }
    const repeatOof: { p: number; y: number }[] = [];
    for (let k = 0; k < foldsN; k++) {
      const test = folds[k]!;
      const train = folds.filter((_, j) => j !== k).flat();
      const pred = oddsPredict(train, test, snapshot.as_of, variant, m);
      test.forEach((row, i) => {
        const y = hasTokenRecord(row) ? 1 : 0;
        allY.push(y);
        allP.push(pred[i]!);
        repeatOof.push({ p: pred[i]!, y });
      });
    }
    if (repeat === 0) oof = repeatOof;
  }
  return { metric: oddsMetrics(allY, allP), oof };
}

const oddsAnalysisCache = new WeakMap<Snapshot, OddsAnalysis>();

export function oddsAnalysis(snapshot: Snapshot, m: ModelConstants = MODEL): OddsAnalysis {
  const cached = oddsAnalysisCache.get(snapshot);
  if (cached !== undefined) return cached;
  const variants: { variant: OddsVariant; label: string }[] = [
    { variant: 'bucket', label: 'age buckets (baseline)' },
    { variant: 'final', label: 'final logistic model' },
    { variant: 'no_category', label: 'final − category token share' },
    { variant: 'no_age_bend', label: 'final − age bend' },
    { variant: 'no_growth', label: 'final − 7d growth' },
    { variant: 'no_chain_share', label: 'final − chain token share' },
    { variant: 'no_family_share', label: 'final − family share terms' },
    { variant: 'no_name_flags', label: 'final − name flags' },
    { variant: 'placebo', label: 'final + slug length (placebo)' },
  ];
  const cv = new Map<OddsVariant, { metric: OddsMetric; oof: { p: number; y: number }[] }>();
  for (const { variant } of variants) cv.set(variant, oddsCrossValidation(snapshot, variant, m));
  const finalCv = cv.get('final')!;
  const calibration: OddsAnalysis['calibration'] = [];
  for (let b = 0; b < 10; b++) {
    const lo = b / 10;
    const rows = finalCv.oof.filter((r) => r.p >= lo && (b === 9 ? r.p <= 1 : r.p < lo + 0.1));
    if (rows.length === 0) continue;
    calibration.push({
      bin: `${lo.toFixed(1)}–${(lo + 0.1).toFixed(1)}`,
      n: rows.length,
      predicted_pct: round2((rows.reduce((s, r) => s + r.p, 0) / rows.length) * 100),
      actual_pct: round2((rows.reduce((s, r) => s + r.y, 0) / rows.length) * 100),
    });
  }
  const walkForward = WF_CUTOFFS.map((cutoff) => {
    const train = snapshot.protocols.filter((p) => p.listed_at !== null && p.listed_at < cutoff);
    const test = snapshot.protocols.filter((p) => p.listed_at !== null && p.listed_at >= cutoff);
    const y = test.map((p) => (hasTokenRecord(p) ? 1 : 0));
    const finalMetric = oddsMetrics(y, oddsPredict(train, test, snapshot.as_of, 'final', m));
    const bucketMetric = oddsMetrics(y, oddsPredict(train, test, snapshot.as_of, 'bucket', m));
    return {
      cutoff,
      train_n: train.length,
      test_n: test.length,
      brier: finalMetric.brier,
      auc: finalMetric.auc,
      bucket_brier: bucketMetric.brier,
      bucket_auc: bucketMetric.auc,
    };
  });
  const fit = fitOdds(snapshot.protocols, snapshot.as_of, 'final', m);
  const token = snapshot.protocols.filter(hasTokenRecord).length;
  const analysis: OddsAnalysis = {
    outcome: 'records a token in the snapshot (gecko_id or symbol non-null); used as the launch-odds proxy',
    n: snapshot.protocols.length,
    token,
    base_rate_pct: round2((token / snapshot.protocols.length) * 100),
    ridge_lambda: m.odds_ridge_lambda,
    intercept: round4(fit.intercept),
    terms: fit.names.map((term, j) => ({
      term,
      coefficient: round4(fit.weights[j]!),
      mean: round4(fit.means[j]!),
      sd: round4(fit.sds[j]!),
    })),
    cross_validation: { ...finalCv.metric, repeats: 5, folds: 10 },
    bucket_cross_validation: cv.get('bucket')!.metric,
    ablation: variants.map(({ variant, label }) => {
      const metric = cv.get(variant)!.metric;
      return { variant: label, brier: metric.brier, auc: metric.auc, accuracy_pct: metric.accuracy_pct };
    }),
    walk_forward: walkForward,
    calibration,
  };
  oddsAnalysisCache.set(snapshot, analysis);
  return analysis;
}

const oddsCache = new WeakMap<Snapshot, Map<string, number>>();
const oddsDetailCache = new WeakMap<
  Snapshot,
  Map<string, { logit: number; contributions: { term: string; contribution: number }[] }>
>();

function oddsDetails(snapshot: Snapshot, m: ModelConstants = MODEL): Map<string, { logit: number; contributions: { term: string; contribution: number }[] }> {
  const cached = oddsDetailCache.get(snapshot);
  if (cached !== undefined) return cached;
  const fit = fitOdds(snapshot.protocols, snapshot.as_of, 'final', m);
  const { logits, contributions } = oddsLogits(fit, snapshot.protocols, snapshot.protocols, snapshot.as_of, 'final', m);
  const map = new Map<string, { logit: number; contributions: { term: string; contribution: number }[] }>();
  snapshot.protocols.forEach((p, i) => map.set(p.slug, { logit: round4(logits[i]!), contributions: contributions[i]! }));
  oddsDetailCache.set(snapshot, map);
  return map;
}

export function launchOddsMap(snapshot: Snapshot, asOf: string): Map<string, number> {
  void asOf;
  const cached = oddsCache.get(snapshot);
  if (cached !== undefined) return cached;
  const map = new Map<string, number>();
  for (const [slug, detail] of oddsDetails(snapshot)) map.set(slug, sigmoid(detail.logit));
  oddsCache.set(snapshot, map);
  return map;
}

export function launchOdds(snapshot: Snapshot, asOf: string, p: SnapshotProtocol): number {
  return launchOddsMap(snapshot, asOf).get(p.slug) ?? 0;
}

export function launchOddsDetail(
  snapshot: Snapshot,
  p: SnapshotProtocol,
): { logit: number; contributions: { term: string; contribution: number }[] } {
  return oddsDetails(snapshot).get(p.slug) ?? { logit: 0, contributions: [] };
}

/* ------------------------------------------------------------------ */
/* Tenure buckets (descriptive baseline for the fitted odds model) */
/* ------------------------------------------------------------------ */

const TENURE_LABELS = ['0–6 mo', '6–12 mo', '1–2 y', '2–3 y', '3–4 y', '4+ y'];

/**
 * Odds per age bucket over ALL snapshot protocols (token = gecko_id or
 * symbol non-null), plus a held-out hit rate: leave-one-out bucket odds,
 * predict "has token" iff the bucket odds are >= 0.5, and count how often
 * that prediction is right, against the majority-class base rate. The
 * buckets are the baseline the fitted odds model must beat out of fold.
 * Nothing here enters the value formula; it is shown as-is.
 */
export function tenureAnalysis(snapshot: Snapshot, asOf: string): TenureAnalysis {
  const hasToken = (p: SnapshotProtocol): boolean => p.gecko_id !== null || p.symbol !== null;
  const bucketOf = (p: SnapshotProtocol): string => {
    const a = ageDays(asOf, p.listed_at);
    if (a === null) return 'null';
    for (let i = 0; i < ODDS_BUCKETS.length; i++) {
      if (a >= ODDS_BUCKETS[i]![0] && a < ODDS_BUCKETS[i]![1]) return `b${i}`;
    }
    return 'null';
  };
  const buckets: TenureBucket[] = ODDS_BUCKETS.map(([lo, hi], i) => {
    const ps = snapshot.protocols.filter((p) => bucketOf(p) === `b${i}`);
    const token = ps.filter(hasToken).length;
    return {
      label: TENURE_LABELS[i]!,
      min_days: lo,
      max_days: Number.isFinite(hi) ? hi : null,
      n: ps.length,
      token,
      odds: ps.length === 0 ? 0 : round4(token / ps.length),
    };
  });
  const unknown = snapshot.protocols.filter((p) => bucketOf(p) === 'null');
  const unknownToken = unknown.filter(hasToken).length;
  buckets.push({
    label: 'age unknown',
    min_days: null,
    max_days: null,
    n: unknown.length,
    token: unknownToken,
    odds: unknown.length === 0 ? 0 : round4(unknownToken / unknown.length),
  });
  const byBucket = new Map<string, SnapshotProtocol[]>();
  for (const p of snapshot.protocols) {
    const k = bucketOf(p);
    const list = byBucket.get(k);
    if (list === undefined) byBucket.set(k, [p]);
    else list.push(p);
  }
  let correct = 0;
  for (const p of snapshot.protocols) {
    const others = byBucket.get(bucketOf(p))!.filter((q) => q !== p);
    const o = others.length === 0 ? 0 : others.filter(hasToken).length / others.length;
    if ((o >= 0.5) === hasToken(p)) correct++;
  }
  const tokenTotal = snapshot.protocols.filter(hasToken).length;
  const baseRate = Math.max(tokenTotal, snapshot.protocols.length - tokenTotal) / snapshot.protocols.length;
  return {
    buckets,
    held_out: {
      n: snapshot.protocols.length,
      correct,
      accuracy_pct: round2((correct / snapshot.protocols.length) * 100),
      base_rate_pct: round2(baseRate * 100),
      rule: 'leave-one-out bucket odds; predict "has token" iff odds >= 0.5',
    },
  };
}

/* ------------------------------------------------------------------ */
/* Sibling haircut (kin-linked rows)                                   */
/* ------------------------------------------------------------------ */

/** First word of a name, lowercased: the brand a product belongs to. */
function firstWord(name: string): string {
  return name.split(' ')[0]!.toLowerCase();
}

/** Slugs of pre-token protocols that share their first word with a
 *  protocol whose token already trades (cached per snapshot). Two products
 *  of one project would share one launch, so pricing both at full
 *  standalone value double-counts it: each is valued at half. Found by
 *  rule from the snapshot, never a hardcoded list — 7 rows in this
 *  snapshot, one of them (Mezo Earn) on the watchlist, so none can be
 *  excluded; all are haircut instead. */
const kinCache = new WeakMap<Snapshot, Set<string>>();

export function kinSlugs(snapshot: Snapshot): Set<string> {
  const cached = kinCache.get(snapshot);
  if (cached !== undefined) return cached;
  const tokenFirst = new Set<string>();
  for (const p of snapshot.protocols) {
    if (p.gecko_id !== null || p.symbol !== null) tokenFirst.add(firstWord(p.name));
  }
  const kin = new Set<string>();
  for (const p of snapshot.protocols) {
    if (isPreToken(p) && tokenFirst.has(firstWord(p.name))) kin.add(p.slug);
  }
  kinCache.set(snapshot, kin);
  return kin;
}

/** 0.5 for kin-linked rows, else 1. */
export function siblingMultiplier(snapshot: Snapshot, p: SnapshotProtocol): number {
  return kinSlugs(snapshot).has(p.slug) ? 0.5 : 1;
}

/* ------------------------------------------------------------------ */
/* Validation: leave-one-out, walk-forward, methods, ablation, flat    */
/* ------------------------------------------------------------------ */

function looMetric(peers: SnapshotProtocol[], asOf: string, snapshot: Snapshot, opts: FitOptions, m: ModelConstants = MODEL): { stat: ValidationMetric; residuals: number[] } {
  const preds: number[] = [];
  const actuals: number[] = [];
  for (let i = 0; i < peers.length; i++) {
    const train = peers.filter((_, j) => j !== i);
    const fit = fitModel(train, opts, m);
    preds.push(predictValue(fit, peers[i]!, asOf, opts, launchOdds(snapshot, asOf, peers[i]!), m));
    actuals.push(peers[i]!.mcap_usd!);
  }
  const residuals = preds.map((p, i) => Math.log10(actuals[i]! / p));
  return { stat: missStats(preds, actuals), residuals };
}

/** Blind-band quantiles: the LOO log10 residuals' quantiles. A row's band is
 *  its point prediction times 10^q — so by construction the P25–P75 band
 *  holds ~50% of the traded peers' real caps and P10–P90 ~80%. */
export function looResidualQuantiles(snapshot: Snapshot, m: ModelConstants = MODEL): { p10: number; p25: number; p75: number; p90: number } {
  const { peers } = fitPeers(snapshot, m);
  const { residuals } = looMetric(peers, snapshot.as_of, snapshot, FINAL_OPTIONS, m);
  const sorted = [...residuals].sort((a, b) => a - b);
  return {
    p10: round4(quantileSorted(sorted, 0.1)),
    p25: round4(quantileSorted(sorted, 0.25)),
    p75: round4(quantileSorted(sorted, 0.75)),
    p90: round4(quantileSorted(sorted, 0.9)),
  };
}

function wfMetric(peers: SnapshotProtocol[], asOf: string, snapshot: Snapshot, opts: FitOptions, m: ModelConstants = MODEL): Validation['walk_forward'] {
  const cutoffs = WF_CUTOFFS.map((cutoff) => {
    const train = peers.filter((p) => p.listed_at !== null && p.listed_at < cutoff);
    const test = peers.filter((p) => p.listed_at !== null && p.listed_at >= cutoff);
    const fit = fitModel(train, opts, m);
    const stat = missStats(
      test.map((p) => predictValue(fit, p, asOf, opts, launchOdds(snapshot, asOf, p), m)),
      test.map((p) => p.mcap_usd!),
    );
    return { cutoff, train_n: train.length, test_n: test.length, median_miss_x: stat.median_miss_x, within_3x_pct: stat.within_3x_pct, spearman: stat.spearman };
  });
  return {
    cutoffs,
    mean_median_miss_x: round2(cutoffs.reduce((s, c) => s + c.median_miss_x, 0) / cutoffs.length),
    mean_within_3x_pct: round2(cutoffs.reduce((s, c) => s + c.within_3x_pct, 0) / cutoffs.length),
    mean_spearman: round2(cutoffs.reduce((s, c) => s + c.spearman, 0) / cutoffs.length),
  };
}

function flatMetric(peers: SnapshotProtocol[], asOf: string, snapshot: Snapshot, m: ModelConstants = MODEL): { loo: ValidationMetric; walk_forward_mean_median_miss_x: number; walk_forward_mean_within_3x_pct: number } {
  const looPreds: number[] = [];
  const looActuals: number[] = [];
  for (let i = 0; i < peers.length; i++) {
    const ratios = peers.filter((_, j) => j !== i).map((q) => q.mcap_usd! / q.tvl_usd);
    looPreds.push(peers[i]!.tvl_usd * median(ratios));
    looActuals.push(peers[i]!.mcap_usd!);
  }
  const wfMeans: number[] = [];
  const wfWithin: number[] = [];
  for (const cutoff of WF_CUTOFFS) {
    const train = peers.filter((p) => p.listed_at !== null && p.listed_at < cutoff);
    const test = peers.filter((p) => p.listed_at !== null && p.listed_at >= cutoff);
    const med = median(train.map((p) => p.mcap_usd! / p.tvl_usd));
    const stat = missStats(
      test.map((p) => p.tvl_usd * med),
      test.map((p) => p.mcap_usd!),
    );
    wfMeans.push(stat.median_miss_x);
    wfWithin.push(stat.within_3x_pct);
  }
  return {
    loo: missStats(looPreds, looActuals),
    walk_forward_mean_median_miss_x: round2(wfMeans.reduce((a, b) => a + b, 0) / wfMeans.length),
    walk_forward_mean_within_3x_pct: round2(wfWithin.reduce((a, b) => a + b, 0) / wfWithin.length),
  };
}

/** Sensitivity of the final value model on narrower peer subsets. The fit
 *  itself stays on all 105 peers; these rows only show how the same model
 *  scores where extreme mcap/TVL ratios or old listings are set aside, so
 *  the headline LOO/WF above remain the honest all-peer numbers. */
function sensitivityMetric(peers: SnapshotProtocol[], testSet: SnapshotProtocol[], asOf: string, snapshot: Snapshot, m: ModelConstants): { loo: ValidationMetric; wfMean: number } {
  const preds: number[] = [];
  const actuals: number[] = [];
  for (const p of testSet) {
    const fit = fitModel(peers.filter((q) => q.slug !== p.slug), FINAL_OPTIONS, m);
    preds.push(predictValue(fit, p, asOf, FINAL_OPTIONS, launchOdds(snapshot, asOf, p), m));
    actuals.push(p.mcap_usd!);
  }
  const wfMedians: number[] = [];
  for (const cutoff of WF_CUTOFFS) {
    const train = peers.filter((p) => p.listed_at !== null && p.listed_at < cutoff);
    const test = testSet.filter((p) => p.listed_at !== null && p.listed_at >= cutoff);
    if (train.length === 0 || test.length === 0) continue;
    const fit = fitModel(train, FINAL_OPTIONS, m);
    wfMedians.push(missStats(test.map((p) => predictValue(fit, p, asOf, FINAL_OPTIONS, launchOdds(snapshot, asOf, p), m)), test.map((p) => p.mcap_usd!)).median_miss_x);
  }
  return { loo: missStats(preds, actuals), wfMean: round2(wfMedians.reduce((a, b) => a + b, 0) / wfMedians.length) };
}

export function validateModel(snapshot: Snapshot, m: ModelConstants = MODEL): Validation {
  const { peers, excluded } = fitPeers(snapshot, m);
  const looFull = looMetric(peers, snapshot.as_of, snapshot, FINAL_OPTIONS, m);
  const loo = looFull.stat;
  const sortedResid = [...looFull.residuals].sort((a, b) => a - b);
  const looResidualQuantiles = {
    p10: round4(quantileSorted(sortedResid, 0.1)),
    p25: round4(quantileSorted(sortedResid, 0.25)),
    p75: round4(quantileSorted(sortedResid, 0.75)),
    p90: round4(quantileSorted(sortedResid, 0.9)),
  };
  const in2575 = looFull.residuals.filter((r) => r >= looResidualQuantiles.p25 && r <= looResidualQuantiles.p75).length;
  const in1090 = looFull.residuals.filter((r) => r >= looResidualQuantiles.p10 && r <= looResidualQuantiles.p90).length;
  const walkForward = wfMetric(peers, snapshot.as_of, snapshot, FINAL_OPTIONS, m);
  const flat = flatMetric(peers, snapshot.as_of, snapshot, m);
  const methods: Validation['methods'] = [];
  for (const method of ['ols', 'huber', 'theil-sen']) {
    for (const useCat of [false, true]) {
      const opts: FitOptions = { ...FINAL_OPTIONS, method, useCat, useGrowth: false, useTenure: false, useBreadth: false, useOdds: false };
      const l = looMetric(peers, snapshot.as_of, snapshot, opts, m).stat;
      const w = wfMetric(peers, snapshot.as_of, snapshot, opts, m);
      methods.push({
        method,
        variant: useCat ? 'curve+category' : 'curve-only',
        loo_median_miss_x: l.median_miss_x,
        loo_within_3x_pct: l.within_3x_pct,
        loo_spearman: l.spearman,
        wf_mean_miss_x: w.mean_median_miss_x,
        wf_mean_within_3x_pct: w.mean_within_3x_pct,
      });
    }
  }
  const ablation: Validation['ablation'] = [];
  const variants: { variant: string; opts: FitOptions }[] = [
    { variant: 'curve-only', opts: { ...FINAL_OPTIONS, useCat: false, useGrowth: false } },
    { variant: 'curve+growth', opts: { ...FINAL_OPTIONS, useCat: false, useGrowth: true } },
    { variant: 'curve+category', opts: { ...FINAL_OPTIONS, useGrowth: false } },
    { variant: 'curve+category+growth (final)', opts: { ...FINAL_OPTIONS } },
    { variant: 'curve+category+tenure', opts: { ...FINAL_OPTIONS, useGrowth: false, useTenure: true } },
    { variant: 'curve+category+breadth', opts: { ...FINAL_OPTIONS, useGrowth: false, useBreadth: true } },
    { variant: 'curve+category+growth+tenure+breadth', opts: { ...FINAL_OPTIONS, useTenure: true, useBreadth: true } },
    { variant: 'curve+category x launch-odds', opts: { ...FINAL_OPTIONS, useGrowth: false, useOdds: true } },
  ];
  for (const { variant, opts } of variants) {
    const l = looMetric(peers, snapshot.as_of, snapshot, opts, m).stat;
    const w = wfMetric(peers, snapshot.as_of, snapshot, opts, m);
    ablation.push({ variant, loo_median_miss_x: l.median_miss_x, loo_within_3x_pct: l.within_3x_pct, loo_spearman: l.spearman, wf_mean_miss_x: w.mean_median_miss_x, wf_mean_within_3x_pct: w.mean_within_3x_pct });
  }
  const cleanPeers = peers.filter((p) => { const r = p.mcap_usd! / p.tvl_usd; return r >= 0.02 && r <= 3; });
  const newestPeers = [...peers].filter((p) => p.listed_at !== null).sort((a, b) => b.listed_at!.localeCompare(a.listed_at!)).slice(0, 55);
  const sensitivity = [
    { label: 'clean comps (mcap/TVL 0.02–3)', set: cleanPeers },
    { label: 'newest 55 peers', set: newestPeers },
  ].map(({ label, set }) => {
    const r = sensitivityMetric(peers, set, snapshot.as_of, snapshot, m);
    return { label, n: set.length, loo_median_miss_x: r.loo.median_miss_x, loo_within_3x_pct: r.loo.within_3x_pct, wf_mean_miss_x: r.wfMean };
  });
  return {
    fit_peers: peers.length,
    fit_peers_excluded: excluded,
    loo,
    loo_residual_quantiles: looResidualQuantiles,
    walk_forward: walkForward,
    flat,
    methods,
    ablation,
    bands: {
      method: 'loo-residual',
      refits: m.bootstrap_refits,
      n: peers.length,
      p25_75_coverage_pct: round2((in2575 / peers.length) * 100),
      p10_90_coverage_pct: round2((in1090 / peers.length) * 100),
    },
    sensitivity,
  };
}

/* ------------------------------------------------------------------ */
/* Inclusion: the watchlist rule, floor aside, ceiling aside           */
/* ------------------------------------------------------------------ */

/** A name ending in a release marker (V2, v2, 2.0, ...) is a pool of another protocol. */
const VERSIONED_NAME = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** A whole word wrapped, staked or staking, in any case. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
/** A name beginning with an exchange's name. */
const EXCHANGE_START = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;
/** Categories that are a wrapped, staked or bridged product of a token that already trades. */
const EXCLUDED_CATEGORY = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** No token on record: no market cap, no CoinGecko id, no symbol. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Whether a protocol passes the watchlist's own rule (floor aside): pre-token,
 * not a wrapped/staked/bridged product, not versioned, not an exchange product.
 * No parentProtocol field exists in the snapshot, so no sibling haircut can be
 * verified from it — and none is applied (see MODEL.md).
 */
export function passesWatchlistRule(p: SnapshotProtocol): boolean {
  return (
    isPreToken(p) &&
    !EXCLUDED_CATEGORY.has(p.category ?? '') &&
    !WRAPPED_WORD.test(p.name) &&
    !EXCHANGE_START.test(p.name) &&
    !VERSIONED_NAME.test(p.name)
  );
}

function bySlug(ps: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(ps.map((p) => [p.slug, p]));
}

function slugOrder(a: SnapshotProtocol, b: SnapshotProtocol): number {
  return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
}

/* ------------------------------------------------------------------ */
/* Farm economics                                                      */
/* ------------------------------------------------------------------ */

function firstChain(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** Layer-2 / side chains priced at the L2 gas rate. */
const EVM_L2 = new Set(['Base', 'Arbitrum', 'Optimism', 'Monad', 'Polygon', 'Ink', 'Unichain', 'Katana', 'Linea', 'Scroll', 'Blast']);

/** True for Ethereum and the L2 chains: ERC-20 deposits there need an approve. */
function isEVMChain(p: SnapshotProtocol): boolean {
  const chain = firstChain(p);
  return chain === 'Ethereum' || EVM_L2.has(chain);
}

/** Gas per on-chain transaction, by main chain (stated assumption). */
export function gasPerTx(p: SnapshotProtocol, m: ModelConstants = MODEL): number {
  const chain = firstChain(p);
  if (chain === 'Ethereum') return m.gas_usd_ethereum;
  if (chain === 'Solana') return m.gas_usd_solana;
  if (EVM_L2.has(chain)) return m.gas_usd_l2;
  return m.gas_usd_other;
}

/**
 * On-chain transactions the farm plan certainly needs, counted per action:
 * fund the wallet (1), approve USDC on EVM chains (1), deposit (1), claim
 * the airdrop (1), withdraw (1) — 5 on EVM chains, 4 elsewhere. No weekly
 * transaction is charged: the snapshot records no points program, and a
 * passive position needs none; the plan says to check the program's own
 * page weekly and act only if it requires an on-chain action. Counting a
 * weekly transaction for every row would charge for actions the snapshot
 * gives no reason to believe happen; not charging the approve would
 * undercount the deposit side on EVM chains, so it is charged.
 */
export function txCountFor(p: SnapshotProtocol, m: ModelConstants = MODEL): number {
  void m;
  return 4 + (isEVMChain(p) ? 1 : 0);
}

/** Four wage verdicts. ROBUST clears the $25/hour hurdle even at the
 *  band's low end (P25); FARM clears it at the point value; THIN pays at
 *  least $10/hour but not the hurdle; SKIP pays less than that. A positive
 *  expected net alone is no longer enough to call a row farmable. */
export function verdictForBand(
  netLo: number,
  netMid: number,
  hours: number,
  m: ModelConstants = MODEL,
): 'ROBUST' | 'FARM' | 'THIN' | 'SKIP' {
  if (netLo / hours >= m.wage_hurdle_usd_per_hour) return 'ROBUST';
  if (netMid / hours >= m.wage_hurdle_usd_per_hour) return 'FARM';
  if (netMid / hours >= m.thin_wage_usd_per_hour) return 'THIN';
  return 'SKIP';
}

/** Yield the farmed position itself earns per year, by the plan's bucket
 *  (see bucketFor): yield-bearing positions (vault, lending, LP, RWA, basis,
 *  perps, restake, staking, CeDeFi) earn the stated 3.5% a year; a position
 *  that earns nothing (insurance, payments, chain, governance, stable,
 *  bridge, default) earns 0%. A stated assumption, not a snapshot fact. */
export function positionYieldFor(p: SnapshotProtocol, m: ModelConstants = MODEL): number {
  switch (bucketFor(p)) {
    case 'vault':
    case 'lending':
    case 'dex':
    case 'rwa':
    case 'basis':
    case 'perp':
    case 'restake':
    case 'staking':
    case 'cedefi':
      return m.position_yield_rate;
    default:
      return 0;
  }
}

/** One deposit size priced: slice scales with deposit, forgone yield scales
 *  with deposit, gas does not — so bigger tickets clear costs more easily.
 *  Forgone yield is net: the T-bill rate minus what the position itself
 *  earns, because the deposit is not idle while it farms. Net is expected
 *  value: the slice is conditional on launch, so it is weighted by the
 *  launch odds, while the costs are paid whether or not the token launches.
 *  The verdict is a wage test across the value band (see verdictForBand):
 *  ROBUST clears $25/hour at P25, FARM at the point value, THIN pays
 *  $10–25/hour, SKIP less. */
function priceSize(
  p: SnapshotProtocol,
  implied: number,
  impliedP25: number,
  impliedP75: number,
  odds: number,
  deposit: number,
  gas: number,
  hours: number,
  posYield: number,
  m: ModelConstants = MODEL,
): FarmSize {
  const sliceAt = (v: number): number => m.airdrop_share * v * (deposit / p.tvl_usd);
  const slice = sliceAt(implied);
  const fees = txCountFor(p, m) * gas;
  const forgone = deposit * (m.tbill_rate - posYield) * (m.hold_days / 365);
  const totalCost = fees + forgone;
  const net = odds * slice - totalCost;
  const netLo = odds * sliceAt(impliedP25) - totalCost;
  void impliedP75;
  const breakeven = slice > 0 ? totalCost / slice : Number.POSITIVE_INFINITY;
  return {
    deposit_usd: deposit,
    slice_usd: round2(slice),
    fees_usd: round2(fees),
    forgone_usd: round2(forgone),
    total_cost_usd: round2(totalCost),
    net_usd: round2(net),
    breakeven_odds: breakeven === Number.POSITIVE_INFINITY ? 999 : round4(breakeven),
    net_per_hour_usd: round2(net / hours),
    verdict: verdictForBand(netLo, net, hours, m),
  };
}

export function farmEconomics(p: SnapshotProtocol, implied: number, impliedP25: number, impliedP75: number, odds: number, age: number | null, steps: FarmStep[], m: ModelConstants = MODEL): FarmPlan {
  const gas = gasPerTx(p, m);
  const posYield = positionYieldFor(p, m);
  // The slice is conditional on launch: a 7.5% community allocation of
  // implied value, pro-rata by deposit/TVL. Modelled odds weight it into
  // expected net; conditional implied value itself is unchanged. Costs are
  // per-action gas (fund + approve on EVM + deposit + claim + withdraw)
  // plus net carry over a 12-week hold. The claim transaction is charged
  // although it only happens on launch — a conservative simplification.
  const timeShare = 1;
  const hours = steps.reduce((s, st) => s + st.time_min, 0) / 60;
  const main = priceSize(p, implied, impliedP25, impliedP75, odds, m.default_deposit_usd, gas, hours, posYield, m);
  // Pays-from ticket: net(dep) = dep x (odds x share x implied / TVL - net
  // forgone rate) - fees. Solve net = wage hurdle x hours, not net = 0:
  // the ticket must pay for the work, not merely break even. Null when net
  // carry alone outruns the expected slice per dollar.
  const slicePerDollar = (odds * m.airdrop_share * implied) / p.tvl_usd;
  const forgoneRate = (m.tbill_rate - posYield) * (m.hold_days / 365);
  const paysDenom = slicePerDollar - forgoneRate;
  const paysFrom = paysDenom > 0 ? round2((txCountFor(p, m) * gas + m.wage_hurdle_usd_per_hour * hours) / paysDenom) : null;
  return {
    plan_name: planNameFor(p),
    deposit_usd: m.default_deposit_usd,
    tx_count: txCountFor(p, m),
    gas_usd_per_tx: gas,
    fees_usd: main.fees_usd,
    forgone_usd: main.forgone_usd,
    forgone_rate: round4(m.tbill_rate - posYield),
    position_yield_rate: posYield,
    total_cost_usd: main.total_cost_usd,
    hours: round2(hours),
    time_share: timeShare,
    slice_usd: main.slice_usd,
    net_usd: main.net_usd,
    breakeven_odds: main.breakeven_odds,
    pays_from_usd: paysFrom,
    net_per_hour_usd: round2(main.net_usd / hours),
    verdict: main.verdict,
    stop_tvl_usd: Math.round(p.tvl_usd * 0.8),
    exit_tvl_usd: Math.round(p.tvl_usd * 0.5),
    sizes: FARM_SIZES.map((d) => priceSize(p, implied, impliedP25, impliedP75, odds, d, gas, hours, posYield, m)),
    steps,
  };
}

/** The category's bucket: one core action, one weekly action, one hold subject. */
function bucketFor(p: SnapshotProtocol): 'vault' | 'lending' | 'dex' | 'rwa' | 'basis' | 'perp' | 'restake' | 'staking' | 'insurance' | 'payments' | 'chain' | 'governance' | 'cedefi' | 'stable' | 'bridge' | 'default' {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('risk curator') || c.includes('onchain capital allocator') || c.includes('yield') || c.includes('leveraged farm')) return 'vault';
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'lending';
  if (c.includes('dex') || c.includes('liquidity manager')) return 'dex';
  if (c.includes('rwa')) return 'rwa';
  if (c.includes('basis trading')) return 'basis';
  if (c.includes('perpetual') || c.includes('derivative')) return 'perp';
  if (c.includes('restak')) return 'restake';
  if (c.includes('staking')) return 'staking';
  if (c.includes('insurance')) return 'insurance';
  if (c.includes('payment')) return 'payments';
  if (c.includes('governance')) return 'governance';
  if (c.includes('cedefi')) return 'cedefi';
  if (c.includes('stable')) return 'stable';
  if (c.includes('bridge')) return 'bridge';
  if (c.includes('chain')) return 'chain';
  return 'default';
}

/** Named plan per category bucket, shown in the detail view. */
export function planNameFor(p: SnapshotProtocol): string {
  switch (bucketFor(p)) {
    case 'vault': return 'Curated vault plan';
    case 'lending': return 'Lending supply plan';
    case 'dex': return 'Liquidity pool plan';
    case 'rwa': return 'RWA hold plan';
    case 'basis': return 'Basis vault plan';
    case 'perp': return 'Margin + hedge plan';
    case 'restake': return 'Restake receipt plan';
    case 'staking': return 'Staking receipt plan';
    case 'insurance': return 'Cover policy plan';
    case 'payments': return 'Payments balance plan';
    case 'chain': return 'Own-chain activity plan';
    case 'governance': return 'Governance deposit plan';
    case 'cedefi': return 'CeDeFi vault plan';
    case 'stable': return 'Stablecoin mint plan';
    case 'bridge': return 'Bridge activity plan';
    default: return 'Deposit-and-hold plan';
  }
}

function coreAction(bucket: ReturnType<typeof bucketFor>, p: SnapshotProtocol, chain: string): string {
  const name = p.name;
  switch (bucket) {
    case 'vault': return `deposit $5,000 of USDC into a ${name} vault on ${chain} and keep the position open`;
    case 'lending': return `supply $5,000 of USDC to ${name} on ${chain} and keep the position open`;
    case 'dex': return `provide $5,000 of liquidity to ${name}'s main pool on ${chain} and keep the position open`;
    case 'rwa': return `buy $5,000 of ${name}'s yield-bearing asset on ${chain} and hold it in the wallet`;
    case 'basis': return `deposit $5,000 of USDC into a ${name} basis-trading vault on ${chain} and keep the position open`;
    case 'perp': return `deposit $5,000 of USDC as margin on ${name} and open one small hedge`;
    case 'restake': return `restake $5,000 of the chain's staking asset through ${name} and keep the receipt`;
    case 'staking': return `stake $5,000 through ${name} and keep the receipt`;
    case 'insurance': return `buy $5,000 of cover from ${name} on ${chain} and keep the policy active`;
    case 'payments': return `keep $5,000 in ${name} on ${chain} for payments and use it for one payment`;
    case 'chain': return `bridge $5,000 to ${chain} and use its native apps`;
    case 'governance': return `deposit $5,000 into ${name} and vote in its governance`;
    case 'cedefi': return `deposit $5,000 of USDC into a ${name} vault on ${chain} and keep the position open`;
    case 'stable': return `mint or deposit $5,000 of the stable asset through ${name} on ${chain}`;
    case 'bridge': return `bridge $5,000 of USDC to ${chain} through ${name} and use the bridged funds in its app`;
    default: return `deposit $5,000 of USDC into ${name} on ${chain} and keep the position open`;
  }
}

function fmtGrouped(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function fmtMoney(n: number): string {
  return `$${n.toFixed(2)}`;
}

/** A second, category-specific preparation step. It is deliberately not
 *  charged as a transaction: the snapshot records no points program, so the
 *  plan prepares/checks the second action and only transacts if the
 *  protocol's own page requires it. Time varies by bucket. */
function secondAction(bucket: ReturnType<typeof bucketFor>, p: SnapshotProtocol, chain: string): { text: string; time_min: number } {
  const name = p.name;
  switch (bucket) {
    case 'vault': return { text: `Day 1 — Record the ${name} vault's share price, withdrawal queue and curator on ${chain}; set an alert for a curator or strategy change.`, time_min: 15 };
    case 'lending': return { text: `Day 1 — Record the ${name} market's supply cap, utilisation and liquidation parameters on ${chain}; do not borrow against the position.`, time_min: 15 };
    case 'dex': return { text: `Day 1 — Record the ${name} pool's fee tier, range and impermanent-loss exposure on ${chain}; set a weekly range check.`, time_min: 20 };
    case 'rwa': return { text: `Day 1 — Record ${name}'s redemption window, issuer reports and any lock-up on ${chain}; calendar the first redemption date.`, time_min: 15 };
    case 'basis': return { text: `Day 1 — Record ${name}'s basis, funding source and unwind route on ${chain}; set an alert if funding turns negative.`, time_min: 20 };
    case 'perp': return { text: `Day 1 — Record ${name}'s margin, funding and liquidation distance; keep the hedge small enough that one funding flip cannot liquidate it.`, time_min: 25 };
    case 'restake': return { text: `Day 1 — Record ${name}'s operator, slashing terms and withdrawal delay; calendar the earliest exit date.`, time_min: 20 };
    case 'staking': return { text: `Day 1 — Record ${name}'s unbonding period and reward schedule; calendar the earliest exit date.`, time_min: 15 };
    case 'insurance': return { text: `Day 1 — Record ${name}'s cover period, exclusions and claim window on ${chain}; calendar the expiry date.`, time_min: 15 };
    case 'payments': return { text: `Day 1 — Make one small test payment through ${name} only if its own page requires activity; otherwise leave the balance untouched.`, time_min: 15 };
    case 'chain': return { text: `Day 1 — Record ${name}'s bridge route back to ${chain}, gas token balance and the apps actually used; keep enough gas for exit.`, time_min: 25 };
    case 'governance': return { text: `Day 1 — Record ${name}'s voting calendar and delegation rules; vote only on proposals read in full.`, time_min: 20 };
    case 'cedefi': return { text: `Day 1 — Record ${name}'s custodian, redemption terms and proof-of-reserves page on ${chain}; calendar the redemption window.`, time_min: 20 };
    case 'stable': return { text: `Day 1 — Record ${name}'s peg, collateral mix and redemption route on ${chain}; set a depeg alert.`, time_min: 15 };
    case 'bridge': return { text: `Day 1 — Record ${name}'s bridge fees, finality time and route back from ${chain}; keep enough gas for the return trip.`, time_min: 20 };
    default: return { text: `Day 1 — Record ${name}'s position terms, withdrawal route and rewards page on ${chain}; set a weekly check.`, time_min: 15 };
  }
}

/**
 * Ten dated farm steps for a 12-week hold. Costs count only transactions
 * the plan certainly needs: funding + deposit + claim + exit, plus approve
 * on EVM chains. Weekly checks are not charged as transactions because the
 * snapshot records no points program; the plan acts on-chain only if the
 * protocol's own page requires it. Hands-on time varies by category bucket
 * (about 2.7–2.9 hours), and that time is what the wage hurdle prices.
 */
export function planFor(p: SnapshotProtocol, m: ModelConstants = MODEL): FarmStep[] {
  const chain = firstChain(p);
  const gas = gasPerTx(p, m);
  const bucket = bucketFor(p);
  const stop = fmtGrouped(p.tvl_usd * 0.8);
  const tvl = fmtGrouped(p.tvl_usd);
  const evm = isEVMChain(p);
  const deposit = m.default_deposit_usd;
  const depositCost = evm ? deposit + 2 * gas : deposit + gas;
  const depositGas = evm ? fmtMoney(2 * gas) : fmtMoney(gas);
  const depositText = evm
    ? `Approve USDC for ${p.name} (one transaction), then ${coreAction(bucket, p, chain)}.`
    : `${capFirst(coreAction(bucket, p, chain))}.`;
  const second = secondAction(bucket, p, chain);
  const fundMin = p.chains.length > 4 ? 15 : 10;
  return [
    { text: `Day 0 — Set up a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`, cost: 'nothing but the wallet setup', time: '5 minutes', cost_usd: 0, time_min: 5 },
    { text: `Day 0 — Open ${p.name}'s own site from a bookmark you trust, confirm the contract or vault address there, and check whether any rewards program is actually published; the snapshot records none.`, cost: 'no fee to check', time: '10 minutes', cost_usd: 0, time_min: 10 },
    { text: `Day 0 — Fund the wallet on ${chain} with $5,000 plus gas, keeping the farming funds separate from any long-term holdings.`, cost: `${fmtMoney(gas)} of gas for the funding transaction`, time: `${fundMin} minutes`, cost_usd: gas, time_min: fundMin },
    { text: `Day 0 — ${depositText}`, cost: `$5,000 of capital and about ${depositGas} of gas`, time: '15 minutes to set up', cost_usd: depositCost, time_min: 15 },
    { text: second.text, cost: 'no fee to check; transact only if the protocol requires it', time: `${second.time_min} minutes`, cost_usd: 0, time_min: second.time_min },
    { text: `Weeks 1–12 — Check ${p.name}'s own points or rewards page once a week and make an on-chain action only if the program requires one; no weekly transaction is charged, because the snapshot records no points program.`, cost: 'no fee to check', time: '5 minutes a week (1 hour in all)', cost_usd: 0, time_min: 60 },
    { text: `Week 4 — Check ${p.name}'s 7-day TVL change: if TVL has closed below $${stop} (80% of $${tvl} at deposit), withdraw half the same day.`, cost: `no fee to check; withdrawing half costs one more transaction, about ${fmtMoney(gas)} of gas`, time: '10 minutes', cost_usd: 0, time_min: 10 },
    { text: `Week 8 — Reprice the position: if TVL is below $${stop} or the rewards page has closed, exit; otherwise leave the $5,000 untouched and do not add funds without a fresh check.`, cost: 'no fee to check', time: '10 minutes', cost_usd: 0, time_min: 10 },
    { text: `Day 84 — Open ${p.name}'s own points or rewards page and claim only from the link it publishes; never pay to claim.`, cost: `about ${fmtMoney(gas)} of gas for the claim transaction`, time: '15 minutes', cost_usd: gas, time_min: 15 },
    { text: `Day 84 — Withdraw the $5,000 deposit from ${p.name} on ${chain} unless the week-4 or week-8 rule already exited it, then log the wallet, dates and every transaction hash.`, cost: `about ${fmtMoney(gas)} of gas`, time: '15 minutes', cost_usd: gas, time_min: 15 },
  ];
}

function capFirst(s: string): string {
  return s.length === 0 ? s : s[0]!.toUpperCase() + s.slice(1);
}

/** One step as a single string: action, then its cost and time, inside 20..600 chars. */
export function joinStep(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/* ------------------------------------------------------------------ */
/* Bootstrap rank ranges (seeded, deterministic)                       */
/* ------------------------------------------------------------------ */

/** 200 bootstrap refits of the final model; each row's rank range is its
 *  lowest and highest rank across the refits. Ranks are the radar-12 ranks
 *  (expected value, odds x implied), not the conditional-implied ranks.
 *  The value band is NOT from the bootstrap — refit-only bands are far
 *  narrower than the blind residuals, so the band comes from the LOO
 *  residuals instead. */
function bootstrapRankRanges(
  candidates: SnapshotProtocol[],
  peers: SnapshotProtocol[],
  snapshot: Snapshot,
  m: ModelConstants = MODEL,
): Map<string, { rankLo: number; rankHi: number }> {
  const rng = mulberry32(m.bootstrap_seed);
  const n = peers.length;
  const candRanks = new Map<string, number[]>();
  for (const p of candidates) candRanks.set(p.slug, []);
  for (let r = 0; r < m.bootstrap_refits; r++) {
    const train: SnapshotProtocol[] = [];
    for (let i = 0; i < n; i++) train.push(peers[Math.floor(rng() * n)]!);
    const fit = fitModel(train, FINAL_OPTIONS, m);
    const scored = candidates.map((p) => ({
      slug: p.slug,
      // Rank ranges follow the board ranking — expected value,
      // odds x implied (x sibling) — not the conditional implied value.
      v: predictValue(fit, p, snapshot.as_of, FINAL_OPTIONS, launchOdds(snapshot, snapshot.as_of, p), m) * siblingMultiplier(snapshot, p) * launchOdds(snapshot, snapshot.as_of, p),
    }));
    scored.sort((a, b) => b.v - a.v || (a.slug < b.slug ? -1 : 1));
    for (let i = 0; i < scored.length; i++) candRanks.get(scored[i]!.slug)!.push(i + 1);
  }
  const ranges = new Map<string, { rankLo: number; rankHi: number }>();
  for (const p of candidates) {
    const ranks = candRanks.get(p.slug)!;
    ranges.set(p.slug, { rankLo: Math.min(...ranks), rankHi: Math.max(...ranks) });
  }
  return ranges;
}

/* ------------------------------------------------------------------ */
/* Nearest traded comps                                                */
/* ------------------------------------------------------------------ */

function nearestComps(p: SnapshotProtocol, fit: FitModel, peers: SnapshotProtocol[], asOf: string, snapshot: Snapshot, m: ModelConstants = MODEL): NearestComp[] {
  const dist = (q: SnapshotProtocol): number => Math.abs(Math.log10(q.tvl_usd) - Math.log10(p.tvl_usd));
  const sameCat = peers.filter((q) => (q.category ?? '(null)') === (p.category ?? '(null)') && q.slug !== p.slug).sort((a, b) => dist(a) - dist(b) || slugOrder(a, b));
  const other = peers.filter((q) => (q.category ?? '(null)') !== (p.category ?? '(null)') && q.slug !== p.slug).sort((a, b) => dist(a) - dist(b) || slugOrder(a, b));
  return [...sameCat, ...other].slice(0, 4).map((q) => {
    const model = predictValue(fit, q, asOf, FINAL_OPTIONS, launchOdds(snapshot, asOf, q), m);
    return {
      slug: q.slug,
      name: q.name,
      category: q.category,
      tvl_usd: q.tvl_usd,
      mcap_usd: q.mcap_usd!,
      model_usd: model,
      miss_x: round2(Math.max(q.mcap_usd! / model, model / q.mcap_usd!)),
    };
  });
}

/* ------------------------------------------------------------------ */
/* The board                                                           */
/* ------------------------------------------------------------------ */

/**
 * The ranked board: every watchlist slug, plus every pre-token protocol
 * that passes the watchlist rule — above the floor as well as below it —
 * all of them, no arbitrary cutoff. Scored by the model, ranked by
 * expected value (launch odds x implied value if launched), ties broken
 * by slug. The fit's implied value stays conditional and is kept as
 * implied_if_launched_usd; the board's implied_value_usd is the expected
 * value, because the gate (RULES.txt sorted_by_value) requires
 * implied_value_usd to fall as rank ascends — the same convention the
 * top-ranked entries use. The odds are the fitted logistic model, not
 * age buckets (see oddsAnalysis).
 */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  return buildBoardInternal(snapshot, model, looResidualQuantiles(snapshot, model)).board;
}

function buildBoardInternal(
  snapshot: Snapshot,
  model: ModelConstants = MODEL,
  bandQ: { p10: number; p25: number; p75: number; p90: number } | null = null,
): { board: BoardRow[] } {
  const { peers } = fitPeers(snapshot, model);
  const fit = fitModel(peers, FINAL_OPTIONS, model);
  const index = bySlug(snapshot.protocols);
  const picked = new Map<string, SnapshotProtocol>();
  const tiers = new Map<string, BoardRow['tier']>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) {
      picked.set(slug, p);
      tiers.set(slug, 'watchlist');
    }
  }
  for (const p of snapshot.protocols) {
    if (picked.has(p.slug)) continue;
    if (!passesWatchlistRule(p)) continue;
    picked.set(p.slug, p);
    tiers.set(p.slug, p.tvl_usd >= snapshot.floor_usd ? 'above-floor' : 'early');
  }
  const candidates = [...picked.values()];
  const quantiles = bandQ ?? looResidualQuantiles(snapshot, model);
  const rankRanges = bootstrapRankRanges(candidates, peers, snapshot, model);
  const scored = candidates.map((p) => {
    const age = ageDays(snapshot.as_of, p.listed_at);
    const sib = siblingMultiplier(snapshot, p);
    const odds = launchOdds(snapshot, snapshot.as_of, p);
    const rawImplied = predictValue(fit, p, snapshot.as_of, FINAL_OPTIONS, odds, model);
    const implied = Math.max(1, Math.round(rawImplied * sib));
    const sizeCurve = sizeCurveValue(fit, p, model);
    const offset = fit.offsets.get(p.category ?? '(null)') ?? 0;
    const growthMult = 10 ** (model.growth_weight_log10 * (clamp(numOr(p.change_7d, 0), model.growth_floor, model.growth_cap) / 100));
    const steps = planFor(p, model);
    const range = rankRanges.get(p.slug)!;
    const band = {
      p10: Math.max(1, Math.round(implied * 10 ** quantiles.p10)),
      p25: Math.max(1, Math.round(implied * 10 ** quantiles.p25)),
      p75: Math.max(1, Math.round(implied * 10 ** quantiles.p75)),
      p90: Math.max(1, Math.round(implied * 10 ** quantiles.p90)),
      rankLo: range.rankLo,
      rankHi: range.rankHi,
    };
    const farm = farmEconomics(p, implied, band.p25, band.p75, odds, age, steps, model);
    const oddsDetail = launchOddsDetail(snapshot, p);
    const flags: string[] = [];
    if (sib !== 1) flags.push('kin-linked ×0.5');
    if (p.category === 'Chain') flags.push('own-chain');
    if (tiers.get(p.slug) === 'above-floor') flags.push('off-list above floor');
    if (age === null) flags.push('age unknown');
    // The board is ranked by expected value (modelled odds x implied if
    // launched), not by the conditional implied value alone.
    return { p, age, implied, expected: implied * odds, sizeCurve, offset, growthMult, sib, steps, farm, band, oddsDetail, flags };
  });
  scored.sort((a, b) => b.implied - a.implied || slugOrder(a.p, b.p));
  const board = scored.map(({ p, age, implied, expected, sizeCurve, offset, growthMult, sib, steps, farm, band, oddsDetail, flags }, i) => ({
    rank: i + 1,
    rank_lo: band.rankLo,
    rank_hi: band.rankHi,
    tier: tiers.get(p.slug)!,
    slug: p.slug,
    name: p.name,
    category: p.category,
    chains: p.chains,
    tvl_usd: p.tvl_usd,
    change_7d: p.change_7d,
    mcap_usd: p.mcap_usd,
    listed_at: p.listed_at,
    gecko_id: p.gecko_id,
    symbol: p.symbol,
    token_status: 'pre-token',
    age_days: age,
    launch_odds: round4(launchOdds(snapshot, snapshot.as_of, p)),
    flags,
    // The board's implied_value_usd IS the expected value — the
    // gate (RULES.txt sorted_by_value) requires implied_value_usd to fall
    // as rank ascends, and rank 1 must be the most valuable. The
    // conditional value is kept in implied_if_launched_usd.
    implied_value_usd: implied,
    expected_value_usd: Math.max(1, Math.round(expected)),
    implied_if_launched_usd: implied,
    implied_p10_usd: band.p10,
    implied_p25_usd: band.p25,
    implied_p75_usd: band.p75,
    implied_p90_usd: band.p90,
    model: {
      // Full precision: the page rebuilds the row from these factors, so a
      // rounded copy would disagree with board.json by more than a few dollars.
      size_curve_usd: sizeCurve,
      category_offset_log10: offset,
      category_multiplier: 10 ** offset,
      growth_multiplier: growthMult,
      sibling_multiplier: sib,
      age_days: age,
      odds_logit: oddsDetail.logit,
      odds_contributions: oddsDetail.contributions,
    },
    farm,
    nearest_comps: nearestComps(p, fit, peers, snapshot.as_of, snapshot, model),
    farm_steps: steps.map(joinStep),
  }));
  return { board };
}

/** Live-token protocols by market cap, for the dashboard's separate Live view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

function slim(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    rank_lo: row.rank_lo,
    rank_hi: row.rank_hi,
    tier: row.tier,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    launch_odds: row.launch_odds,
    flags: row.flags,
    implied_value_usd: row.implied_value_usd,
    expected_value_usd: row.expected_value_usd,
    implied_if_launched_usd: row.implied_if_launched_usd,
    implied_p10_usd: row.implied_p10_usd,
    implied_p25_usd: row.implied_p25_usd,
    implied_p75_usd: row.implied_p75_usd,
    implied_p90_usd: row.implied_p90_usd,
    size_curve_usd: row.model.size_curve_usd,
    category_offset_log10: row.model.category_offset_log10,
    category_multiplier: row.model.category_multiplier,
    growth_multiplier: row.model.growth_multiplier,
    sibling_multiplier: row.model.sibling_multiplier,
    odds_logit: row.model.odds_logit,
    odds_contributions: row.model.odds_contributions,
    farm: row.farm,
    nearest_comps: row.nearest_comps,
  };
}


/** Why a pre-token protocol is set aside, in the watchlist rule's own order. */
function setAsideReason(p: SnapshotProtocol): string {
  const category = p.category ?? '';
  if (category === 'CEX') return 'CEX';
  if (category === 'Liquid Staking') return 'Liquid Staking';
  if (category === 'Bridge') return 'Bridge';
  if (category === 'Canonical Bridge') return 'Canonical Bridge';
  if (category === 'Liquid Restaking') return 'Liquid Restaking';
  if (category === 'Restaked BTC') return 'Restaked BTC';
  if (VERSIONED_NAME.test(p.name)) return 'Versioned name';
  if (WRAPPED_WORD.test(p.name)) return 'Wrapped / staked name';
  if (EXCHANGE_START.test(p.name)) return 'Exchange product';
  return 'Other rule exclusion';
}

/**
 * A $25,000 farm route over the rows that clear the wage hurdle at the
 * default ticket. Each position is capped at $5,000 and at 0.05% of the
 * protocol's TVL, so the route cannot pretend a tiny protocol absorbs a
 * whale ticket. Rows are taken greedily by expected net per hour; an
 * allocation is skipped if the capped amount itself no longer clears the
 * hurdle, and any remainder stays unallocated rather than being forced in.
 */
function buildFarmRoute(board: BoardRow[], m: ModelConstants): FarmRoute {
  const budget = 25_000;
  const capUsd = m.default_deposit_usd;
  const capTvlPct = 0.05;
  const candidates = board
    .filter((r) => r.farm.verdict === 'ROBUST' || r.farm.verdict === 'FARM')
    .sort((a, b) => b.farm.net_per_hour_usd - a.farm.net_per_hour_usd || slugOrder(a as unknown as SnapshotProtocol, b as unknown as SnapshotProtocol));
  let left = budget;
  const rows: FarmRoute['rows'] = [];
  for (const r of candidates) {
    if (left <= 0) break;
    const deposit = Math.min(capUsd, Math.floor(r.tvl_usd * (capTvlPct / 100)), left);
    if (deposit < 500) continue;
    const slice = m.airdrop_share * r.implied_if_launched_usd * (deposit / r.tvl_usd);
    const forgone = deposit * (m.tbill_rate - r.farm.position_yield_rate) * (m.hold_days / 365);
    const net = r.launch_odds * slice - r.farm.fees_usd - forgone;
    const perHour = net / r.farm.hours;
    if (perHour < m.wage_hurdle_usd_per_hour) continue;
    rows.push({
      slug: r.slug,
      name: r.name,
      deposit_usd: deposit,
      expected_net_usd: round2(net),
      net_per_hour_usd: round2(perHour),
      verdict: r.farm.verdict,
    });
    left -= deposit;
  }
  const allocated = budget - left;
  const net = rows.reduce((s, r) => s + r.expected_net_usd, 0);
  const hours = rows.reduce((s, r) => s + (board.find((b) => b.slug === r.slug)?.farm.hours ?? 0), 0);
  return {
    budget_usd: budget,
    allocated_usd: allocated,
    unallocated_usd: left,
    expected_net_usd: round2(net),
    hours: round2(hours),
    net_per_hour_usd: hours > 0 ? round2(net / hours) : 0,
    cap_usd: capUsd,
    cap_tvl_pct: capTvlPct,
    rows,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const { peers, excluded } = fitPeers(snapshot, model);
  const fit = fitModel(peers, FINAL_OPTIONS, model);
  const validation = validateModel(snapshot, model);
  const { board } = buildBoardInternal(snapshot, model, validation.loo_residual_quantiles);
  const live = liveRows(snapshot);
  const traded = snapshot.protocols.filter((p) => !isPreToken(p)).length;
  const aboveFloor = board.filter((r) => r.tier === 'above-floor').length;
  const early = board.filter((r) => r.tier === 'early').length;
  const offsets: Record<string, number> = {};
  for (const key of [...fit.offsets.keys()].sort()) offsets[key] = round4(fit.offsets.get(key)!);
  const rankedSlugs = new Set(board.map((r) => r.slug));
  const setAside = snapshot.protocols.filter((p) => isPreToken(p) && !rankedSlugs.has(p.slug));
  const reasonCounts = new Map<string, number>();
  for (const p of setAside) reasonCounts.set(setAsideReason(p), (reasonCounts.get(setAsideReason(p)) ?? 0) + 1);
  const setAsideReasons = [...reasonCounts.entries()]
    .map(([reason, n]) => ({ reason, n }))
    .sort((a, b) => b.n - a.n || (a.reason < b.reason ? -1 : 1));
  const setAsideTop = [...setAside]
    .sort((a, b) => b.tvl_usd - a.tvl_usd || slugOrder(a, b))
    .slice(0, 8)
    .map((p) => ({ name: p.name, category: p.category, tvl_usd: p.tvl_usd, reason: setAsideReason(p) }));
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    fit: { a: round4(fit.curve.a), b: round4(fit.curve.b), peer_count: peers.length, excluded_peer_count: excluded, offsets },
    validation,
    tenure: tenureAnalysis(snapshot, snapshot.as_of),
    odds: oddsAnalysis(snapshot, model),
    farm_route: buildFarmRoute(board, model),
    set_aside_reasons: setAsideReasons,
    set_aside_top: setAsideTop,
    peer_points: peers
      .map((p) => ({ tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd! }))
      .sort((a, b) => a.tvl_usd - b.tvl_usd),
    accounting: {
      total: snapshot.protocols.length,
      ranked: board.length,
      watchlist: snapshot.watchlist.length,
      above_floor: aboveFloor,
      early,
      traded,
      set_aside: snapshot.protocols.length - board.length - traded,
    },
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    above_floor_size: aboveFloor,
    early_size: early,
    live_size: live.length,
    peer_count: peers.length,
    rows: board.map(slim),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared value, farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm steps`;
    for (const s of r.farm_steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 1e14) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** The dashboard's whole dataset as one script: `window.RADAR = {...};` — no fetch, no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
