import { $$, el, num } from './dom.js';
import { t } from './i18n.js';
import { readJSON, writeJSON } from './storage.js';
import { isCorrect, makeRandom, PRACTICE } from '../data/practice.js';

/* ============================== Practice problems ==============================

   Each module lists calculation problems with fresh numbers, a hint and a worked solution.
   Solving one without opening its solution marks it as solved (remembered locally). */

const STORAGE_KEY = 'chainlab-practice';

function loadSolved() {
  const stored = readJSON(STORAGE_KEY, []);
  return new Set(Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : []);
}

export function initPractice() {
  const solved = loadSolved();
  const random = makeRandom();
  const show = (vars) => Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, num(v, { maximumFractionDigits: 4 })]));
  const answerText = (a) => num(a, Math.abs(a) >= 100 ? { maximumFractionDigits: 1 } : { maximumSignificantDigits: 4 });

  $$('[data-practice]').forEach((host) => {
    const id = host.dataset.practice;
    PRACTICE[id].forEach((make, i) => {
      const key = `prac.${id}.${i}`;
      let problem;
      let peeked;

      const question = el('p', { className: 'practice-q', id: `${id}-pq${i}` });
      const chip = el('span', { className: 'status-chip', textContent: t('practice.solved'), hidden: !solved.has(key) });
      const input = el('input', { type: 'number', step: 'any', required: true, id: `${id}-pa${i}`, autocomplete: 'off', 'aria-describedby': question.id });
      const verdict = el('p', { className: 'verdict', role: 'status' });
      const help = el('p', { className: 'practice-help', 'aria-live': 'polite' });
      const button = (label, onclick, className = 'btn') => el('button', { type: 'button', className, textContent: t(label), onclick });

      const fresh = () => {
        problem = make(random);
        problem.text = { ...show(problem.vars), a: answerText(problem.answer) };
        peeked = false;
        question.textContent = t(`${key}.q`, problem.text);
        input.value = '';
        verdict.className = 'verdict';
        verdict.textContent = help.textContent = '';
      };

      const form = el('form', { className: 'practice-card' },
        el('h3', {}, `${t('practice.title', { n: i + 1 })} `, chip),
        question,
        el('label', { for: input.id, textContent: t('practice.answer', { unit: t(`${key}.unit`) }) }),
        input,
        el('p', { className: 'demo-actions' },
          el('button', { className: 'btn primary', textContent: t('practice.check') }),
          button('practice.hint', () => { help.textContent = t(`${key}.hint`, problem.text); }),
          button('practice.solution', () => {
            peeked = true;
            help.textContent = t(`${key}.sol`, problem.text);
          }),
          button('practice.new', () => { fresh(); input.focus(); }, 'btn ghost')),
        verdict, help);

      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const ok = isCorrect(problem, input.valueAsNumber);
        verdict.className = `verdict ${ok ? 'ok' : 'bad'}`;
        verdict.textContent = t(!ok ? 'practice.wrong' : peeked ? 'practice.rightPeeked' : 'practice.right');
        if (!ok || peeked) return;
        help.textContent = t(`${key}.sol`, problem.text);
        solved.add(key);
        chip.hidden = false;
        writeJSON(STORAGE_KEY, [...solved]);
      });
      fresh();
      host.append(form);
    });
  });
}
