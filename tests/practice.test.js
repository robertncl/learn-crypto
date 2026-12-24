/* Tests for the practice problems, the final exam draw and the quiz data — run with `bun test`. */

import { describe, expect, test } from 'bun:test';

import { PRACTICE, isCorrect, makeRandom } from '../js/data/practice.js';
import { QUIZZES } from '../js/data/quizzes.js';
import { BUGS, REQUESTS } from '../js/data/security-cases.js';
import en from '../js/i18n/en.js';
import { drawQuestions } from '../js/lib/draw.js';

/* A small seeded generator, so that a failure can be repeated. */
const seeded = (seed) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('practice problems', () => {
  const all = Object.entries(PRACTICE).flatMap(([id, list]) => list.map((make, i) => [`${id}.${i}`, make]));

  test('every module has some', () => {
    expect(Object.keys(PRACTICE)).toEqual(Object.keys(QUIZZES));
  });

  test.each(all)('%s: sensible answers, and wording that matches the numbers', (key, make) => {
    const random = makeRandom(seeded(7));
    const used = ['q', 'hint', 'sol'].flatMap((part) => [...en[`prac.${key}.${part}`].matchAll(/\{(\w+)\}/g)].map((m) => m[1]));
    expect(en[`prac.${key}.unit`]).toBeTruthy();
    for (let i = 0; i < 300; i++) {
      const p = make(random);
      expect(Number.isFinite(p.answer)).toBe(true);
      expect(p.answer).toBeGreaterThan(0);
      if (p.tol === 0) expect(Number.isInteger(p.answer)).toBe(true);
      expect(isCorrect(p, p.answer)).toBe(true);
      expect(isCorrect(p, p.answer * 1.1 + 1)).toBe(false);
      expect(isCorrect(p, NaN)).toBe(false);
      for (const name of used) if (name !== 'a') expect(p.vars).toHaveProperty(name);
      // The solution prints four significant digits: typing those must be accepted.
      if (p.tol) expect(isCorrect(p, Number(p.answer.toPrecision(4)))).toBe(true);
    }
  });

  test('the recovered nonce solves both signature equations for one private key', () => {
    const random = makeRandom(seeded(3));
    for (let i = 0; i < 50; i++) {
      const { vars: v, answer: k } = PRACTICE.keys[1](random);
      // r·d = s·k − z must come out the same from either signature
      const rd = (s, z) => (((s * k - z) % 79) + 79) % 79;
      expect(rd(v.s1, v.z1)).toBe(rd(v.s2, v.z2));
    }
  });
});

describe('final exam', () => {
  test('draws 20 different questions and covers every module', () => {
    for (let i = 0; i < 50; i++) {
      const drawn = drawQuestions(QUIZZES, 20);
      expect(new Set(drawn.map((q) => `${q.id}.${q.i}`)).size).toBe(20);
      expect(new Set(drawn.map((q) => q.id)).size).toBe(Object.keys(QUIZZES).length);
    }
  });
});

describe('quizzes', () => {
  const questions = Object.values(QUIZZES).flat();

  test('every question has distinct options and a valid answer', () => {
    for (const { q, options, answer, why } of questions) {
      expect(q && why).toBeTruthy();
      expect(new Set(options).size).toBe(options.length);
      expect(options[answer]).toBeDefined();
    }
  });

  test('picking the longest option is not a way to pass', () => {
    const longest = questions.filter(({ options, answer }) => options.every((o) => o.length <= options[answer].length));
    expect(longest.length / questions.length).toBeLessThan(0.45);
  });
});

describe('security lab cases', () => {
  test('every case has its wording, and every bug points at a real line', () => {
    for (const { id } of REQUESTS) for (const part of ['from', 'ask', 'why']) expect(en[`sg.${id}.${part}`]).toBeTruthy();
    for (const { id, code, bad } of BUGS) {
      for (const part of ['title', 'intro', 'why']) expect(en[`bug.${id}.${part}`]).toBeTruthy();
      for (const line of bad) expect(code.split('\n')[line]?.trim()).toBeTruthy();
    }
    expect(REQUESTS.filter((r) => r.safe).length).toBeGreaterThan(1);
  });
});
