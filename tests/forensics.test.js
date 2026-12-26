/* Tests for the chain-analysis module — run with `bun test`. */

import { describe, expect, test } from 'bun:test';

import { ACTIONS, BTC_TXS, CAUSES, INCIDENTS, SUSPECT, TRAIL } from '../js/data/forensics-cases.js';
import en from '../js/i18n/en.js';
import { clusterAddresses, endpointTotals, taint } from '../js/lib/forensics.js';

const sum = (list) => list.reduce((a, b) => a + b, 0);

describe('taint', () => {
  test('the three rules on a mixed wallet', () => {
    expect(taint({ before: 40, stolen: 60, after: 100, paid: 50 })).toEqual({ poison: 50, haircut: 15, fifo: 10 });
    expect(taint({ before: 40, stolen: 60, after: 100, paid: 30 }).fifo).toBe(0);
    expect(taint({ before: 40, stolen: 60, after: 100, paid: 150 }).fifo).toBe(60);
  });

  test('nothing stolen means no taint; paying out everything recovers the whole theft', () => {
    expect(taint({ before: 10, stolen: 0, after: 5, paid: 8 })).toEqual({ poison: 0, haircut: 0, fifo: 0 });
    const all = taint({ before: 10, stolen: 20, after: 5, paid: 35 });
    expect(all.haircut).toBeCloseTo(20);
    expect(all.fifo).toBe(20);
  });
});

describe('address clustering', () => {
  test('each combination of rules in the demo', () => {
    expect(clusterAddresses(BTC_TXS)).toEqual([['A', 'B'], ['C', 'D'], ['E', 'P', 'Q']]);
    expect(clusterAddresses(BTC_TXS, { useChange: true })).toEqual([['A', 'B', 'C', 'D', 'E', 'P', 'Q']]);
    expect(clusterAddresses(BTC_TXS, { skipCoinjoins: true })).toEqual([['A', 'B'], ['C', 'D'], ['E'], ['P'], ['Q']]);
    expect(clusterAddresses(BTC_TXS, { useChange: true, skipCoinjoins: true })).toEqual([SUSPECT, ['P'], ['Q']]);
  });

  test('the demo transactions spend no more than they receive', () => {
    for (const tx of BTC_TXS) {
      const fee = sum(tx.in.map(([, v]) => v)) - sum(tx.out.map(([, v]) => v));
      expect(fee).toBeGreaterThan(0);
      expect(fee).toBeLessThan(0.001);
      expect(tx.in.map(([a]) => a)).toEqual(tx.inputs);
    }
  });
});

describe('cases', () => {
  test('every address in the trail passes on exactly what it received', () => {
    for (const { amount, action, to } of Object.values(TRAIL)) {
      expect(ACTIONS).toContain(action);
      expect(Boolean(to)).toBe(action === 'follow');
      if (to) expect(sum(to.map((id) => TRAIL[id].amount))).toBe(amount);
    }
    expect(endpointTotals(Object.values(TRAIL))).toEqual({ freeze: 200, watch: 250, cross: 250, mixer: 300 });
  });

  test('every case and choice has its wording', () => {
    expect(INCIDENTS.map((c) => c.id).sort()).toEqual([...CAUSES].sort());
    for (const id of CAUSES) for (const key of [`in.cause.${id}`, `in.${id}.report`, `in.${id}.why`]) expect(en[key]).toBeTruthy();
    for (const id of Object.keys(TRAIL)) expect(en[`tr.${id}.note`]).toBeTruthy();
    for (const a of ACTIONS) for (const part of ['act', 'state', 'hit', 'miss']) expect(en[`tr.${part}.${a}`]).toBeTruthy();
  });
});
