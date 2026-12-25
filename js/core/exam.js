import { $, $$, el } from './dom.js';
import { markQuestion, renderQuestion } from './quiz.js';
import { QUIZZES } from '../data/quizzes.js';
import { drawQuestions, shuffle } from '../lib/draw.js';
import { t } from './i18n.js';
import { readJSON, writeJSON } from './storage.js';

/* ============================== Final exam ============================== */

const STORAGE_KEY = 'chainlab-exam';
const LENGTH = 20;
const PASS_RATIO = 0.8;

const bestScore = () => {
  const best = readJSON(STORAGE_KEY, null);
  return Number.isInteger(best) && best >= 0 && best <= LENGTH ? best : null;
};

export function initExam() {
  const form = $('#exam-form');
  const result = $('#exam-result');
  const moduleTitle = (id) => $(`.module-card[data-module="${id}"] h3`).textContent;
  let questions = [];

  const showBest = () => {
    const best = bestScore();
    $('#exam-best').textContent = best === null ? t('exam.none') : t('exam.best', { best, total: LENGTH });
  };

  $('#exam-start').addEventListener('click', () => {
    questions = drawQuestions(QUIZZES, LENGTH);
    result.hidden = true;
    form.replaceChildren(
      ...questions.map(({ id, i }, n) => renderQuestion(id, i, `e${n}`, n + 1, shuffle(QUIZZES[id][i].options.map((_, j) => j)))),
      el('button', { className: 'btn primary', textContent: t('exam.submit') }));
    $('input', form).focus();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const right = $$('fieldset', form).map(markQuestion);
    // One attempt per draw: the answers are now on the page.
    $$('input', form).forEach((input) => { input.disabled = true; });
    $('button', form).remove();

    const correct = right.filter(Boolean).length;
    const passed = correct / LENGTH >= PASS_RATIO;
    if (correct > (bestScore() ?? -1)) writeJSON(STORAGE_KEY, correct);
    showBest();

    const weak = Object.keys(QUIZZES).filter((id) => questions.some((q, n) => q.id === id && !right[n]));
    result.replaceChildren(
      el('p', { className: `verdict ${passed ? 'ok' : 'warn'}`, textContent: t(passed ? 'exam.pass' : 'exam.fail', { correct, total: LENGTH }) }),
      ...(weak.length ? [
        el('p', { textContent: t('exam.review') }),
        el('ul', {}, ...weak.map((id) => {
          const asked = questions.filter((q) => q.id === id).length;
          const ok = questions.filter((q, n) => q.id === id && right[n]).length;
          return el('li', {}, el('a', { href: `#/${id}`, textContent: moduleTitle(id) }), ` — ${ok} / ${asked}`);
        })),
      ] : []));
    result.hidden = false;
    result.focus();
    result.scrollIntoView({ block: 'center' });
  });
  showBest();
}
