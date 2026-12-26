/* Practice problems: each generator draws fresh numbers and returns
     { vars, answer, tol }   vars = numbers shown in the question, hint and solution
   tol is the accepted relative error (0 = exact). Wording lives in js/i18n/en.js under
   prac.<module>.<index>.q / .hint / .sol / .unit; `a` in a solution is the answer. */

import { swapOut } from '../lib/amm.js';
import { retarget } from '../lib/chain-math.js';
import { atLeast, routeAmounts, twap } from '../lib/scaling.js';

const NONCE_ORDER = 79;
const inverse = (a, m) => {
  for (let x = 1; x < m; x++) if ((((a % m) + m) * x) % m === 1) return x;
  return null;
};

export const PRACTICE = {
  basics: [
    (r) => {
      const n = r.int(8, 60);
      return { vars: { n, half: n / 2 }, answer: Math.floor(n / 2) + 1, tol: 0 };
    },
    (r) => {
      const [tps, size] = [r.int(5, 60) * 10, r.pick([200, 250, 300, 400])];
      return { vars: { tps, size, persec: tps * size }, answer: (tps * size * 31_536_000) / 1e9, tol: 0.02 };
    },
  ],
  hashing: [
    (r) => {
      const n = r.int(300, 60_000);
      const levels = Math.ceil(Math.log2(n));
      return { vars: { n, levels, below: 2 ** (levels - 1), above: 2 ** levels }, answer: levels * 32, tol: 0 };
    },
    (r) => {
      const [bits, rate] = [r.pick([24, 28, 32, 36]), r.int(1, 20)];
      return { vars: { bits, rate, tries: 2 ** bits }, answer: 2 ** bits / (rate * 1e6), tol: 0.02 };
    },
  ],
  blocks: [
    (r) => {
      const tip = r.int(200, 900);
      const height = tip - r.int(3, 40);
      return { vars: { tip, height }, answer: tip - height + 1, tol: 0 };
    },
    (r) => {
      const years = r.int(2, 20);
      return { vars: { years, blocks: years * 52_560 }, answer: (years * 52_560 * 80) / 1e6, tol: 0.02 };
    },
  ],
  mining: [
    (r) => {
      const [d, h] = [r.int(80, 160), r.int(4, 14) * 100];
      return { vars: { d, h, work: ((d * 2 ** 32) / 1e9).toPrecision(3) }, answer: (d * 1e12 * 2 ** 32) / (h * 1e18) / 60, tol: 0.02 };
    },
    (r) => {
      const [d, days] = [r.int(50, 150), r.pick([7, 10, 12, 16, 20, 28, 70])];
      return { vars: { d, days, ratio: (14 / days).toFixed(3) }, answer: retarget(d, days * 86_400), tol: 0.01 };
    },
  ],
  keys: [
    (r) => {
      const [words, bits] = r.pick([[12, 4], [24, 8]]);
      const m = r.int(1, 2);
      return { vars: { words, bits, m, all: 2048 ** m, part: 2 ** bits }, answer: 2048 ** m / 2 ** bits, tol: 0 };
    },
    (r) => {
      // s = k⁻¹(z + r·d) mod n with a shared nonce k: solve for k
      for (;;) {
        const [k, d, rr, z1, z2] = Array.from({ length: 5 }, () => r.int(2, NONCE_ORDER - 1));
        const inv = inverse(k, NONCE_ORDER);
        const s1 = (inv * (z1 + rr * d)) % NONCE_ORDER;
        const s2 = (inv * (z2 + rr * d)) % NONCE_ORDER;
        if (z1 <= z2 || s1 <= s2) continue;
        return { vars: { z1, z2, s1, s2, dz: z1 - z2, ds: s1 - s2, inv: inverse(s1 - s2, NONCE_ORDER) }, answer: k, tol: 0 };
      }
    },
  ],
  consensus: [
    (r) => {
      const [a, b, pay, rate] = [r.int(40, 90) * 1000, r.int(30, 80) * 1000, r.int(20, 60) * 1000, r.int(5, 40)];
      const size = 11 + 2 * 68 + 2 * 31;
      return { vars: { a1: a, b1: b, pay, rate, size, fee: size * rate }, answer: a + b - pay - size * rate, tol: 0 };
    },
    (r) => {
      const [q, z] = [r.int(10, 40), r.int(2, 6)];
      return { vars: { q, z, p: 100 - q, ratio: (q / (100 - q)).toFixed(4) }, answer: (q / (100 - q)) ** z * 100, tol: 0.03 };
    },
  ],
  ethereum: [
    (r) => {
      const [fee, n] = [r.int(5, 40), r.int(3, 12)];
      return { vars: { fee, n, factor: (1.125 ** n).toFixed(3) }, answer: fee * 1.125 ** n, tol: 0.02 };
    },
    (r) => {
      const [gas, base, tip] = [r.int(50, 250) * 1000, r.int(5, 60), r.int(1, 4)];
      return { vars: { gas, base, tip, price: base + tip, gwei: gas * (base + tip) }, answer: (gas * (base + tip)) / 1e9, tol: 0.01 };
    },
  ],
  nft: [
    (r) => {
      const [price, market, royalty] = [r.int(2, 40), r.pick([0.5, 1, 2, 2.5]), r.pick([2.5, 5, 7.5, 10])];
      return { vars: { price, market, royalty, keep: 100 - market - royalty }, answer: (price * (100 - market - royalty)) / 100, tol: 0.005 };
    },
    (r) => {
      const [bytes, gwei] = [r.int(20, 160) * 50, r.int(5, 40)];
      const slots = Math.ceil(bytes / 32);
      return { vars: { bytes, gwei, slots, gas: slots * 22_100 }, answer: (slots * 22_100 * gwei) / 1e9, tol: 0.01 };
    },
  ],
  defi: [
    (r) => {
      const [x, price] = [r.int(5, 40) * 10, r.int(20, 40) * 100];
      const y = x * price;
      const pay = Math.round((y * r.int(5, 40)) / 100);
      return { vars: { x, y, pay, y2: y + pay, k: x * y }, answer: swapOut(pay, y, x, 0), tol: 0.01 };
    },
    (r) => {
      const [eth, lt] = [r.int(5, 40), r.pick([75, 80, 82.5])];
      const debt = eth * r.int(8, 20) * 100;
      return { vars: { eth, debt, lt, eff: (eth * lt) / 100 }, answer: debt / (eth * (lt / 100)), tol: 0.01 };
    },
  ],
  zk: [
    (r) => {
      const n = r.pick([1_000, 5_000, 20_000, 100_000, 1_000_000, 50_000_000]);
      const a = Math.ceil(Math.log2(n));
      return { vars: { n, below: 2 ** (a - 1), above: 2 ** a }, answer: a, tol: 0 };
    },
    (r) => {
      const [edges, rounds] = [r.int(10, 40), r.int(2, 8) * 10];
      return { vars: { edges, rounds, left: edges - 1 }, answer: ((edges - 1) / edges) ** rounds * 100, tol: 0.03 };
    },
  ],
  script: [
    (r) => {
      const [amount, ppm] = [r.int(1, 9) * 100_000, r.pick([100, 500, 1000, 2000])];
      const [a, mid] = routeAmounts(amount, 3, { base: 1, ppm });
      return { vars: { amount, ppm, mid, fee1: mid - amount, fee2: a - mid }, answer: a, tol: 0 };
    },
    (r) => {
      const [cap, out] = [r.int(10, 50) * 10_000, r.int(3, 9) * 10_000];
      const back = r.int(1, 2) * 10_000;
      return { vars: { cap, out, back }, answer: cap - out + back, tol: 0 };
    },
  ],
  scaling: [
    (r) => {
      const [fixed, n, bytes] = [r.pick([200_000, 300_000, 500_000]), r.pick([200, 500, 1000, 2000]), r.int(8, 20) * 10];
      return { vars: { fixed, n, bytes, share: fixed / n, data: bytes * 16 }, answer: fixed / n + bytes * 16, tol: 0.01 };
    },
    (r) => {
      const steps = r.pick([1_000, 50_000, 1_000_000, 20_000_000, 1_000_000_000, 60_000_000_000]);
      const a = Math.ceil(Math.log2(steps));
      return { vars: { steps, below: 2 ** (a - 1), above: 2 ** a }, answer: a, tol: 0 };
    },
  ],
  security: [
    (r) => {
      const p = r.int(2, 25);
      const q = p / 100;
      return { vars: { p, two: (3 * q * q * (1 - q) * 100).toFixed(4), three: (q ** 3 * 100).toFixed(4) }, answer: atLeast(2, 3, q) * 100, tol: 0.03 };
    },
    (r) => {
      const [normal, mult, blocks, window] = [r.int(20, 40) * 100, r.int(3, 10), r.int(1, 5), r.pick([50, 100, 150])];
      return { vars: { normal, mult, spike: normal * mult, blocks, window, rest: window - blocks }, answer: twap(normal, normal * mult, blocks, window), tol: 0.005 };
    },
  ],
  forensics: [
    (r) => {
      const [clean, stolen] = [r.int(2, 30) * 10, r.int(2, 30) * 10];
      const [total, paid] = [clean + stolen, r.int(1, 4) * 10];
      return { vars: { clean, stolen, total, paid }, answer: (paid * stolen) / total, tol: 0.01 };
    },
    (r) => {
      const [eth, price, fee] = [r.int(5, 90), r.int(20, 40) * 100, r.pick([0.1, 0.25, 0.5, 1])];
      return { vars: { eth, price, fee, gross: eth * price }, answer: eth * price * (1 - fee / 100), tol: 0.0005 };
    },
  ],
};

export const makeRandom = (random = Math.random) => {
  const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
  return { int, pick: (list) => list[int(0, list.length - 1)] };
};

/* Exact answers must match; others may be off by the tolerance (rounding along the way is fine). */
export const isCorrect = ({ answer, tol }, given) =>
  Number.isFinite(given) && Math.abs(given - answer) <= Math.max(Math.abs(answer) * tol, 1e-9);
