/* Math behind the scaling, custody and security demos. Pure functions on plain numbers. */

/* ---- Rollup fees ----
   A batch pays a fixed L1 cost once (posting it, plus verifying a proof on a ZK rollup) and
   then for every byte of data. Calldata costs ~16 gas a byte at the normal gas price; blob data
   costs 1 blob gas a byte at its own, separately priced fee. Prices in gwei; returns ETH. */
export const CALLDATA_GAS_PER_BYTE = 16;

export function rollupFeePerTx({ batchSize, bytesPerTx, fixedGas, gasPrice, blobPrice, useBlobs }) {
  const fixed = (fixedGas * gasPrice) / batchSize;
  const data = useBlobs ? bytesPerTx * blobPrice : bytesPerTx * CALLDATA_GAS_PER_BYTE * gasPrice;
  return (fixed + data) / 1e9;
}

/* ---- Fraud proof by bisection ----
   A deterministic toy program: each step mixes the state with the step number. */
export const TRACE_MOD = 9973;
export const traceStep = (state, i) => (state * 31 + i * 7 + 11) % TRACE_MOD;

export function honestTrace(start, steps) {
  const trace = [start];
  for (let i = 0; i < steps; i++) trace.push(traceStep(trace[i], i));
  return trace;
}

/* The cheater computes honestly up to `badStep`, gets that one step wrong, then carries on. */
export function forgedTrace(start, steps, badStep, offset = 1) {
  const trace = [start];
  for (let i = 0; i < steps; i++) {
    const next = traceStep(trace[i], i);
    trace.push(i === badStep ? (next + offset) % TRACE_MOD : next);
  }
  return trace;
}

/* One round: the parties agree at `lo` and disagree at `hi`; the midpoint decides which half is left. */
export function bisect({ lo, hi }, agreeAtMid) {
  const mid = Math.floor((lo + hi) / 2);
  return agreeAtMid ? { lo: mid, hi } : { lo, hi: mid };
}

/* ---- Data availability sampling ----
   Chance that at least one of `samples` distinct random chunks is among the `hidden` ones. */
export function detectionProbability(total, hidden, samples) {
  if (samples > total - hidden) return 1;
  let miss = 1;
  for (let i = 0; i < samples; i++) miss *= (total - hidden - i) / (total - i);
  return 1 - miss;
}

/* ---- Custody: k-of-n keys ---- */
const choose = (n, k) => {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
};

/* P(at least k of n independent events), each with probability p. */
export function atLeast(k, n, p) {
  let sum = 0;
  for (let i = k; i <= n; i++) sum += choose(n, i) * p ** i * (1 - p) ** (n - i);
  return Math.min(1, sum);
}

/* Coins are lost for good once fewer than k keys survive; stolen once a thief has k of them. */
export const custodyRisk = ({ k, n, pLoss, pTheft }) => ({
  lost: atLeast(n - k + 1, n, pLoss),
  stolen: atLeast(k, n, pTheft),
});

/* ---- Lightning ----
   Each hop charges base + rate on what it forwards, so amounts are worked out backwards from
   the receiver. Whole satoshis, rounded up. Returns the amount entering each channel. */
export function routeAmounts(amount, hops, { base = 1, ppm = 1000 } = {}) {
  const amounts = [amount];
  for (let i = 1; i < hops; i++) amounts.unshift(amounts[0] + base + Math.ceil((amounts[0] * ppm) / 1e6));
  return amounts;
}

/* ---- Oracle manipulation ----
   Flash-borrow `loan` USDC, buy ETH from a thin pool, post that ETH as collateral at whatever
   price the lender reads, borrow the maximum and never come back. */
export function oracleAttack({ pool, loan, ltv, price, swapOut }) {
  const eth = swapOut(loan, pool.usdc, pool.eth);
  const spotAfter = (pool.usdc + loan) / (pool.eth - eth);
  const collateralValue = eth * (price === 'spot' ? spotAfter : price);
  const borrowed = Math.min(collateralValue * ltv, pool.lenderCash ?? Infinity);
  return { eth, spotAfter, collateralValue, borrowed, profit: borrowed - loan };
}

/* Time-weighted average price: `blocks` blocks at `spike`, the rest of the window at `normal`. */
export const twap = (normal, spike, blocks, window) => (normal * (window - blocks) + spike * blocks) / window;

/* ---- Proof-of-stake finality (Ethereum's Casper FFG thresholds) ----
   Fractions of all stake. `offline` stake votes for nothing; `byzantine` stake votes for both
   sides of a split; honest online stake is divided between two forks by `split` (0…1). */
export function finality({ offline, byzantine, split }) {
  const honest = Math.max(0, 1 - offline - byzantine);
  const a = honest * (1 - split) + byzantine;
  const b = honest * split + (split > 0 ? byzantine : 0);
  const quorum = 2 / 3;
  const final = [a, b].map((v) => v >= quorum - 1e-9);
  // Two quorums of ≥ 2/3 must share ≥ 1/3 of the stake: those voters signed both sides.
  return { a, b, finalA: final[0], finalB: final[1], conflict: final[0] && final[1], slashable: final[0] && final[1] ? a + b - 1 : 0 };
}

/* ---- Discrete logarithm by baby-step giant-step ----
   Find k with k·G = target in about 2√n group operations instead of n.
   `add` is the group law and `key` turns an element into a map key. */
export function babyGiant({ G, target, order, add, neg, key }) {
  const m = Math.ceil(Math.sqrt(order));
  const table = new Map();
  let baby = null;
  let ops = 0;
  for (let j = 0; j < m; j++) {
    table.set(key(baby), j);
    baby = add(baby, G);
    ops++;
  }
  const giant = neg(baby); // −m·G
  let point = target;
  for (let i = 0; i <= m; i++) {
    const j = table.get(key(point));
    if (j !== undefined) return { k: (i * m + j) % order, ops, table: m, giants: i };
    point = add(point, giant);
    ops++;
  }
  return null;
}
