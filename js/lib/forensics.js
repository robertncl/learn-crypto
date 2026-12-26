/* Chain-analysis building blocks for Module 14. Pure functions, tested in tests/forensics.test.js. */

/* How much of a payment counts as stolen? A wallet receives `before` clean coins, then `stolen`
   ones, then `after` clean ones, and pays out `paid`. Returns the tainted part of the payment
   under three accounting rules. */
export function taint({ before, stolen, after, paid }) {
  const total = before + stolen + after;
  const out = Math.min(paid, total);
  if (stolen <= 0 || out <= 0) return { poison: 0, haircut: 0, fifo: 0 };
  return {
    poison: out, // any contact taints everything
    haircut: (out * stolen) / total, // every coin carries the wallet's average
    fifo: Math.max(0, Math.min(out, before + stolen) - before), // first in, first out
  };
}

/* Groups Bitcoin addresses that probably share an owner. Inputs spent together are linked;
   optionally the change output joins its inputs, and CoinJoins are left out.
   Transactions are { inputs: [address], change?: address, coinjoin?: boolean }. */
export function clusterAddresses(txs, { useChange = false, skipCoinjoins = false } = {}) {
  const parent = new Map();
  const find = (a) => {
    if (!parent.has(a)) parent.set(a, a);
    while (parent.get(a) !== a) a = parent.get(a);
    return a;
  };
  for (const { inputs, change, coinjoin } of txs) {
    inputs.forEach(find); // every input is listed, even if nothing links it
    if (change) find(change);
    if (coinjoin && skipCoinjoins) continue;
    const linked = useChange && change ? [...inputs, change] : inputs;
    for (const a of linked.slice(1)) parent.set(find(a), find(linked[0]));
  }
  const groups = new Map();
  for (const a of parent.keys()) {
    const root = find(a);
    groups.set(root, [...(groups.get(root) ?? []), a]);
  }
  return [...groups.values()].map((g) => g.sort()).sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

/* Adds up where the money stopped: { freeze, watch, cross, mixer } → amount. */
export function endpointTotals(nodes) {
  const totals = {};
  for (const { action, amount } of nodes) if (action !== 'follow') totals[action] = (totals[action] ?? 0) + amount;
  return totals;
}
