/* Tests for Script, scaling, custody and practice-problem logic — run with `bun test`. */

import { describe, expect, test } from 'bun:test';

import { swapOut } from '../js/lib/amm.js';
import { bytesToHex, hexToBytes, utf8 } from '../js/lib/bytes.js';
import {
  atLeast, babyGiant, bisect, custodyRisk, detectionProbability, finality, forgedTrace, honestTrace, oracleAttack,
  rollupFeePerTx, routeAmounts, traceStep, twap,
} from '../js/lib/scaling.js';
import {
  bytesToNumber, compressedKey, decodePoint, htlc, isTrue, multisig, numberToBytes, p2pkh, push, pushNumber, run, signTx,
} from '../js/lib/script.js';
import { G, getPublicKey } from '../js/lib/secp256k1.js';
import { sha256 } from '../js/lib/sha256.js';

const txHash = sha256(utf8('spend'));
const party = (d, name) => ({ d, name, bytes: compressedKey(getPublicKey(d)), sig: (h = txHash) => push(signTx(h, d), `sig ${name}`) });
const [alice, bob, carol] = [party(11n, 'A'), party(22n, 'B'), party(33n, 'C')];
const ctx = { txHash, lockTime: 100 };

describe('Bitcoin Script', () => {
  test('numbers round-trip in Script encoding', () => {
    for (const n of [0, 1, -1, 127, 128, -128, 255, 256, 800_100, -800_100]) expect(bytesToNumber(numberToBytes(n))).toBe(n);
    expect(bytesToHex(numberToBytes(128))).toBe('8000');
    expect(bytesToHex(numberToBytes(-1))).toBe('81');
    expect([[], [0], [0, 0x80]].map((b) => isTrue(Uint8Array.from(b)))).toEqual([false, false, false]);
    expect(isTrue(Uint8Array.from([0x80, 0]))).toBe(true);
  });

  test('compressed keys decode to the original point', () => {
    for (const d of [1n, 2n, 3n, 12345n]) expect(decodePoint(compressedKey(getPublicKey(d)))).toEqual(getPublicKey(d));
    expect(decodePoint(compressedKey(G))).toEqual({ x: G.x, y: G.y });
    expect(decodePoint(hexToBytes('04'.repeat(33)))).toBeNull();
  });

  test('P2PKH: only the owner, only for this transaction', () => {
    const lock = p2pkh(alice.bytes);
    expect(run([alice.sig(), push(alice.bytes)], lock, ctx).ok).toBe(true);
    expect(run([bob.sig(), push(bob.bytes)], lock, ctx)).toMatchObject({ ok: false, error: 'equal' });
    expect(run([alice.sig(sha256(utf8('other'))), push(alice.bytes)], lock, ctx)).toMatchObject({ ok: false, error: 'false' });
    expect(run([push(alice.bytes)], lock, ctx)).toMatchObject({ ok: false, error: 'stack' });
  });

  test('2-of-3 multisig needs two different signers, in key order, plus the dummy item', () => {
    const lock = multisig(2, [alice, bob, carol]);
    const go = (...sigs) => run([pushNumber(0), ...sigs], lock, ctx).ok;
    expect(go(alice.sig(), bob.sig())).toBe(true);
    expect(go(alice.sig(), carol.sig())).toBe(true);
    expect(go(bob.sig(), carol.sig())).toBe(true);
    expect(go(alice.sig(), alice.sig())).toBe(false);
    expect(go(carol.sig(), alice.sig())).toBe(false);
    expect(run([alice.sig(), bob.sig()], lock, ctx).error).toBe('stack');
  });

  test('HTLC: claim with the secret, or refund after the timeout', () => {
    const secret = utf8('secret');
    const lock = htlc({ hash: sha256(secret), claimKey: bob, refundKey: alice, timeout: 100 });
    expect(run([bob.sig(), push(secret), pushNumber(1)], lock, ctx).ok).toBe(true);
    expect(run([bob.sig(), push(utf8('guess')), pushNumber(1)], lock, ctx).error).toBe('equal');
    expect(run([alice.sig(), push(secret), pushNumber(1)], lock, ctx).ok).toBe(false);
    expect(run([alice.sig(), pushNumber(0)], lock, { txHash, lockTime: 99 }).error).toBe('locktime');
    expect(run([alice.sig(), pushNumber(0)], lock, ctx).ok).toBe(true);
    expect(run([bob.sig(), pushNumber(0)], lock, ctx).ok).toBe(false);
  });
});

describe('scaling', () => {
  test('rollup fees: the fixed cost is shared, the data cost is not', () => {
    const base = { bytesPerTx: 100, fixedGas: 200_000, gasPrice: 10, blobPrice: 0.1, useBlobs: false };
    expect(rollupFeePerTx({ ...base, batchSize: 1 })).toBeCloseTo((200_000 * 10 + 100 * 16 * 10) / 1e9, 12);
    expect(rollupFeePerTx({ ...base, batchSize: 1e9 })).toBeCloseTo(1.6e-5, 9);
    expect(rollupFeePerTx({ ...base, batchSize: 1000, useBlobs: true })).toBeLessThan(rollupFeePerTx({ ...base, batchSize: 1000 }));
  });

  test('bisection always isolates the one bad step', () => {
    const good = honestTrace(5, 64);
    for (let bad = 0; bad < 64; bad++) {
      const claim = forgedTrace(5, 64, bad);
      expect(claim.findIndex((v, i) => v !== good[i])).toBe(bad + 1);
      expect(claim[64]).not.toBe(good[64]); // the lie must still be visible at the end
      let range = { lo: 0, hi: 64 };
      let rounds = 0;
      while (range.hi - range.lo > 1) {
        const mid = Math.floor((range.lo + range.hi) / 2);
        range = bisect(range, claim[mid] === good[mid]);
        rounds++;
      }
      expect([range.lo, rounds]).toEqual([bad, 6]);
      expect(traceStep(claim[range.lo], range.lo)).not.toBe(claim[range.hi]);
    }
  });

  test('sampling detects withheld data', () => {
    expect(detectionProbability(256, 1, 10)).toBeCloseTo(10 / 256, 12);
    expect(detectionProbability(256, 128, 10)).toBeGreaterThan(0.999);
    expect(detectionProbability(256, 129, 128)).toBe(1);
    expect(detectionProbability(256, 0, 10)).toBe(0);
  });

  test('Lightning amounts grow backwards along the route', () => {
    expect(routeAmounts(50_000, 1)).toEqual([50_000]);
    expect(routeAmounts(50_000, 3)).toEqual([50_103, 50_051, 50_000]);
  });
});

describe('security math', () => {
  test('k-of-n custody', () => {
    expect(atLeast(2, 3, 0.1)).toBeCloseTo(0.028, 12);
    const single = custodyRisk({ k: 1, n: 1, pLoss: 0.05, pTheft: 0.02 });
    expect(single.lost).toBeCloseTo(0.05, 12);
    expect(single.stolen).toBeCloseTo(0.02, 12);
    const backup = custodyRisk({ k: 1, n: 2, pLoss: 0.05, pTheft: 0.02 }); // copies: harder to lose, easier to steal
    expect(backup.lost).toBeLessThan(single.lost);
    expect(backup.stolen).toBeGreaterThan(single.stolen);
  });

  test('a spot-price oracle is profitable to attack, an average is not', () => {
    const base = { pool: { eth: 100, usdc: 300_000 }, ltv: 0.75, swapOut };
    expect(oracleAttack({ ...base, loan: 50_000, price: 'spot' }).profit).toBeLessThan(0);
    expect(oracleAttack({ ...base, loan: 300_000, price: 'spot' }).profit).toBeGreaterThan(100_000);
    expect(oracleAttack({ ...base, loan: 300_000, price: 3000 }).profit).toBeLessThan(0);
    expect(twap(3000, 12_000, 1, 150)).toBeCloseTo(3060, 9);
  });

  test('finality: 1/3 offline stalls it, 1/3 double-voting can break it', () => {
    expect(finality({ offline: 0.3, byzantine: 0, split: 0 }).finalA).toBe(true);
    expect(finality({ offline: 0.34, byzantine: 0, split: 0 }).finalA).toBe(false);
    expect(finality({ offline: 0, byzantine: 0.3, split: 0.5 }).conflict).toBe(false);
    const broken = finality({ offline: 0, byzantine: 0.34, split: 0.5 });
    expect(broken.conflict).toBe(true);
    expect(broken.slashable).toBeGreaterThanOrEqual(1 / 3);
  });

  test('baby-step giant-step solves every discrete log with ~2√n steps', () => {
    const order = 79; // integers mod 79 under addition stand in for the curve group
    const group = { G: 5, order, add: (a, b) => ((a ?? 0) + (b ?? 0)) % order, neg: (a) => (order - a) % order, key: (a) => a ?? 0 };
    for (let k = 1; k < order; k++) {
      const found = babyGiant({ ...group, target: (5 * k) % order });
      expect(found.k).toBe(k);
      expect(found.ops).toBeLessThanOrEqual(19);
    }
  });
});
