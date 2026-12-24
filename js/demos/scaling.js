import { $, el, fmt, num } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { createChart } from '../core/chart.js';
import { bisect, detectionProbability, forgedTrace, honestTrace, rollupFeePerTx, TRACE_MOD, traceStep } from '../lib/scaling.js';

const ETH_USD = 3000;
/* Dollars and cents, but never a misleading $0.00 for tiny fees. */
const usd = (v) => (v >= 1 ? `$${fmt(v, 2)}` : `$${num(v, { maximumSignificantDigits: 2, maximumFractionDigits: 20 })}`);
const pct = (p) => `${num(p * 100, { maximumSignificantDigits: 3 })}%`;

/* ============================== Module 12: rollup fees ============================== */

export function initRollupDemo() {
  const TRANSFER_GAS = 65_000;
  const batchOf = (v) => Math.round(10 ** (v / 10)); // log slider: 1 … 100,000
  const inputs = ['#ro-type', '#ro-data', '#ro-batch', '#ro-gas'].map((s) => $(s));
  const [type, data, batch, gas] = inputs;
  let chart = null;

  function render() {
    const gasPrice = Number(gas.value);
    const useBlobs = data.value === 'blob';
    const params = { bytesPerTx: 120, fixedGas: Number(type.value), gasPrice, blobPrice: gasPrice / 100, useBlobs };
    const fee = (batchSize) => rollupFeePerTx({ ...params, batchSize }) * ETH_USD;
    const size = batchOf(Number(batch.value));
    const l1 = (TRANSFER_GAS * gasPrice * ETH_USD) / 1e9;
    const l2 = fee(size);
    $('#ro-batch-out').textContent = fmt(size);
    batch.setAttribute('aria-valuetext', fmt(size));
    $('#ro-gas-out').textContent = t('gas.gwei', { v: gasPrice });
    $('#ro-l1').textContent = usd(l1);
    $('#ro-l2').textContent = usd(l2);
    $('#ro-ratio').textContent = l2 < l1 ? `${num(l1 / l2, { maximumSignificantDigits: 3 })}×` : t('ro.notCheaper');
    $('#ro-share').textContent = pct(fee(Infinity) / l2);

    const xs = Array.from({ length: 51 }, (_, i) => i);
    const config = {
      title: t('ro.chart.title'),
      xs,
      series: [
        { label: t('ro.chart.l2'), values: xs.map((v) => fee(batchOf(v))), color: 'var(--series-1)', type: 'line' },
        { label: t('ro.chart.l1'), values: xs.map(() => l1), color: 'var(--series-2)', type: 'line', dashed: true },
      ],
      y: { log: true, min: 0.0001, max: 1000, format: usd },
      x: { label: t('ro.chart.x'), format: (v) => fmt(batchOf(v)), tickIndexes: [0, 10, 20, 30, 40] },
      points: [{ index: Number(batch.value), y: l2, color: 'var(--series-1)', label: usd(l2) }],
      height: 220,
      table: false,
    };
    if (chart) chart.update(config);
    else chart = createChart($('#ro-chart'), config);
  }
  inputs.forEach((i) => i.addEventListener('input', render));
  render();
}

/* ============================== Module 12: fraud proof by bisection ============================== */

export function initFraudDemo() {
  const STEPS = 64;
  const verdict = $('#fp-verdict');
  const question = $('#fp-question');
  let game;

  function reset() {
    const begin = Math.floor(Math.random() * TRACE_MOD);
    const bad = Math.floor(Math.random() * STEPS);
    game = { honest: honestTrace(begin, STEPS), claim: forgedTrace(begin, STEPS, bad), range: { lo: 0, hi: STEPS }, rounds: 0, over: false };
    verdict.className = 'verdict';
    verdict.textContent = '';
    render();
  }

  const middle = ({ lo, hi }) => Math.floor((lo + hi) / 2);

  function render() {
    const { honest, claim, range, over, rounds } = game;
    const { lo, hi } = range;
    const single = hi - lo === 1;
    const shown = single ? [lo, hi] : [lo, middle(range), hi];
    $('#fp-bar').replaceChildren(...Array.from({ length: STEPS }, (_, i) => el('span', { className: i >= lo && i < hi ? 'is-live' : '' })));
    $('#fp-bar').setAttribute('aria-label', t('fp.range', { lo, hi, n: hi - lo, v: hi - lo }));
    $('#fp-rows').replaceChildren(...shown.map((i) => el('tr', { className: !single && i === shown[1] ? 'is-new' : '' },
      el('th', { scope: 'row', textContent: String(i) }),
      el('td', {}, el('code', { textContent: String(claim[i]) })),
      el('td', {}, el('code', { textContent: String(honest[i]) })))));
    question.textContent = over ? t('fp.range', { lo, hi, n: hi - lo, v: hi - lo }) : t('fp.question', { round: rounds + 1, mid: middle(range), n: hi - lo, v: hi - lo });
    $('#fp-later').disabled = over;
    $('#fp-earlier').disabled = over;
  }

  function answer(agree) {
    const { honest, claim } = game;
    const mid = middle(game.range);
    if ((honest[mid] === claim[mid]) !== agree) {
      game.over = true;
      verdict.className = 'verdict bad';
      verdict.textContent = t(agree ? 'fp.wrongAgree' : 'fp.wrongDiffer', { mid });
      render();
      return;
    }
    game.range = bisect(game.range, agree);
    game.rounds++;
    const { lo, hi } = game.range;
    if (hi - lo === 1) {
      game.over = true;
      verdict.className = 'verdict ok';
      verdict.textContent = t('fp.won', {
        n: game.rounds,
        step: hi,
        sum: `(${claim[lo]} × 31 + ${lo} × 7 + 11) mod ${TRACE_MOD} = ${traceStep(claim[lo], lo)}`,
        claim: claim[hi],
      });
    }
    render();
  }
  $('#fp-later').addEventListener('click', () => answer(true));
  $('#fp-earlier').addEventListener('click', () => answer(false));
  $('#fp-reset').addEventListener('click', reset);
  reset();
}

/* ============================== Module 12: data availability sampling ============================== */

export function initSamplingDemo() {
  const TOTAL = 256;
  const HIDDEN = { one: 1, half: 129, honest: 0 };
  const mode = $('#da-mode');
  const slider = $('#da-samples');
  const status = $('#da-status');
  let hidden;

  const cells = Array.from({ length: TOTAL }, () => el('span'));
  $('#da-grid').append(...cells);

  const draw = (count) => {
    const picked = new Set();
    while (picked.size < count) picked.add(Math.floor(Math.random() * TOTAL));
    return picked;
  };
  const say = (kind, text) => {
    status.className = `verdict ${kind}`;
    status.textContent = text;
  };

  function render() {
    const k = Number(slider.value);
    $('#da-samples-out').textContent = String(k);
    $('#da-odds').textContent = t('da.odds', { p: pct(detectionProbability(TOTAL, HIDDEN[mode.value], k)) });
  }
  function reset() {
    hidden = draw(HIDDEN[mode.value]);
    cells.forEach((c) => { c.className = ''; });
    say('neutral', t('da.start'));
    render();
  }

  $('#da-sample').addEventListener('click', () => {
    const picks = draw(Number(slider.value));
    const missing = [...picks].filter((i) => hidden.has(i)).length;
    cells.forEach((c, i) => { c.className = !picks.has(i) ? '' : hidden.has(i) ? 'is-missing' : 'is-ok'; });
    const n = picks.size;
    if (missing) say('ok', t('da.caught', { n: missing, missing, k: n }));
    else if (hidden.size) say('bad', t('da.fooled', { n, k: n }));
    else say('ok', t('da.clean', { n, k: n }));
  });
  $('#da-many').addEventListener('click', () => {
    const k = Number(slider.value);
    let caught = 0;
    for (let i = 0; i < 1000; i++) if ([...draw(k)].some((p) => hidden.has(p))) caught++;
    say(hidden.size === 0 || caught >= 990 ? 'ok' : 'warn', t(hidden.size ? 'da.many' : 'da.manyClean', { caught: fmt(caught) }));
  });
  slider.addEventListener('input', render);
  mode.addEventListener('change', reset);
  reset();
}
