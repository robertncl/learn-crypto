import { $, $$, el } from './dom.js';
import { recordQuizResult } from './progress.js';
import { QUIZZES } from '../data/quizzes.js';
import { quizText, t } from './i18n.js';

/* ============================== Quizzes ============================== */

const PASS_RATIO = 0.7;

/* One question as a <fieldset>. `order` lists the option indexes in display order, so the
   exam can shuffle them; each radio's value stays the original index. */
export function renderQuestion(quizId, qi, name, number, order = QUIZZES[quizId][qi].options.map((_, i) => i)) {
  // Wording comes from the page language; which option is right comes from the English data.
  const words = quizText(quizId, qi, QUIZZES[quizId][qi]);
  return el('fieldset', { 'data-answer': QUIZZES[quizId][qi].answer },
    el('legend', { textContent: `${number}. ${words.q}` }),
    ...order.map((oi) => el('label', {},
      el('input', { type: 'radio', name, value: String(oi), required: true }),
      el('span', { textContent: words.options[oi] }))),
    el('p', { className: 'quiz-why', textContent: words.why, hidden: true }));
}

/* Colours one answered question and shows its explanation. Returns whether it was right. */
export function markQuestion(fieldset) {
  const { answer } = fieldset.dataset;
  const chosen = $('input:checked', fieldset);
  const isRight = chosen.value === answer;
  $$('label', fieldset).forEach((label) => {
    const input = $('input', label);
    label.classList.toggle('is-answer', input.value === answer);
    label.classList.toggle('is-chosen', input === chosen);
  });
  fieldset.dataset.state = isRight ? 'correct' : 'incorrect';
  $('.quiz-why', fieldset).hidden = false;
  return isRight;
}

export function initQuizzes() {
  const dialog = $('#quiz-dialog');
  const nextLink = $('#quiz-dialog-next');
  nextLink.addEventListener('click', () => dialog.close());

  $$('form[data-quiz]').forEach((form) => {
    const quizId = form.dataset.quiz;
    form.append(
      ...QUIZZES[quizId].map((_, qi) => renderQuestion(quizId, qi, `q${qi}`, qi + 1)),
      el('button', { className: 'btn primary', textContent: t('quiz.check') }));

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const results = $$('fieldset', form).map(markQuestion);
      const correct = results.filter(Boolean).length;
      const total = results.length;
      const passed = correct / total >= PASS_RATIO;
      recordQuizResult(quizId, correct, total, passed);

      const next = $('.pager-next', form.closest('.view'));
      $('#quiz-dialog-title').textContent = passed ? t('quiz.passTitle') : t('quiz.failTitle');
      $('#quiz-dialog-text').textContent = t(passed ? 'quiz.passText' : 'quiz.failText', { correct, total });
      nextLink.hidden = !(passed && next);
      $('.dialog-actions button', dialog).classList.toggle('primary', nextLink.hidden);
      if (next) {
        nextLink.href = next.getAttribute('href');
        nextLink.textContent = t('quiz.next', { title: $('.pager-title', next).textContent });
      }
      dialog.showModal();
    });
  });
}
