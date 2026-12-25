import { $, $$, el, fmt, num } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { createChart } from '../core/chart.js';
import { swapOut } from '../lib/amm.js';
import { custodyRisk, oracleAttack } from '../lib/scaling.js';
import { BUGS, REQUESTS } from '../data/security-cases.js';

/* ============================== Module 13: sign or reject ============================== */

export function initSigningDemo() {
  const verdict = $('#sg-verdict');
  let index;
  let score;
  let answered;

  function render() {
    const over = index >= REQUESTS.length;
    $('#sg-count').textContent = over ? '' : t('sg.count', { i: index + 1, total: REQUESTS.length, score });
    $('#sg-sign').hidden = $('#sg-reject').hidden = answered || over;
    $('#sg-next').hidden = !answered || over;
    if (over) {
      $('#sg-card').replaceChildren(el('p', { textContent: t(score === REQUESTS.length ? 'sg.perfect' : 'sg.done', { score, total: REQUESTS.length }) }));
      return;
    }
    const { id, call } = REQUESTS[index];
    $('#sg-card').replaceChildren(
      el('p', { className: 'sign-from', textContent: t(`sg.${id}.from`) }),
      el('pre', { className: 'contract-code', textContent: call }),
      el('p', { textContent: t(`sg.${id}.ask`) }));
  }

  function answer(signed) {
    const { id, safe } = REQUESTS[index];
    const right = signed === safe;
    if (right) score++;
    answered = true;
    verdict.className = `verdict ${right ? 'ok' : 'bad'}`;
    verdict.textContent = `${t(right ? 'sg.right' : signed ? 'sg.robbed' : 'sg.overcautious')} ${t(`sg.${id}.why`)}`;
    render();
    $('#sg-next').focus();
  }
  function clear() {
    answered = false;
    verdict.className = 'verdict';
    verdict.textContent = '';
    render();
  }
  $('#sg-sign').addEventListener('click', () => answer(true));
  $('#sg-reject').addEventListener('click', () => answer(false));
  $('#sg-next').addEventListener('click', () => {
    index++;
    clear();
    (index < REQUESTS.length ? $('#sg-sign') : $('#sg-reset')).focus();
  });
  const reset = () => { index = 0; score = 0; clear(); };
  $('#sg-reset').addEventListener('click', reset);
  reset();
}

/* ============================== Module 13: find the vulnerable line ============================== */

export function initBugDemo() {
  const pick = $('#bug-pick');
  const verdict = $('#bug-verdict');
  const solved = new Set();
  pick.replaceChildren(...BUGS.map(({ id }, i) => el('option', { value: String(i), textContent: `${i + 1} · ${t(`bug.${id}.title`)}` })));

  function show() {
    const { id, code, bad, fix } = BUGS[pick.value];
    $('#bug-intro').textContent = t(`bug.${id}.intro`);
    verdict.className = 'verdict';
    verdict.textContent = '';
    $('#bug-fix-wrap').hidden = true;
    const lines = code.split('\n').map((text, i) => {
      if (!text.trim()) return el('span', { className: 'bug-line', 'aria-hidden': 'true' });
      const btn = el('button', { type: 'button', className: 'bug-line', textContent: text });
      btn.addEventListener('click', () => {
        const hit = bad.includes(i);
        btn.classList.add(hit ? 'is-hit' : 'is-miss');
        verdict.className = `verdict ${hit ? 'ok' : 'bad'}`;
        verdict.textContent = hit ? t(`bug.${id}.why`) : t('bug.miss');
        if (!hit) return;
        solved.add(id);
        $('#bug-fix').textContent = fix;
        $('#bug-fix-wrap').hidden = false;
        count();
      });
      return btn;
    });
    $('#bug-code').replaceChildren(...lines);
  }
  const count = () => { $('#bug-score').textContent = t('bug.score', { n: solved.size, total: BUGS.length }); };
  pick.addEventListener('change', show);
  show();
  count();
}

/* ============================== Module 13: oracle manipulation ============================== */

export function initOracleDemo() {
  const slider = $('#or-loan');
  const verdict = $('#or-verdict');
  const usd = (v) => `${v < 0 ? '−' : ''}$${fmt(Math.abs(v))}`;
  const pool = { eth: 100, usdc: 300_000, lenderCash: 1_000_000 };
  const attack = (loan, mode) => oracleAttack({ pool, loan, ltv: 0.75, price: mode === 'spot' ? 'spot' : pool.usdc / pool.eth, swapOut });
  let chart = null;

  function render() {
    const mode = $('input[name="or-mode"]:checked').value;
    const loan = Number(slider.value);
    const r = attack(loan, mode);
    $('#or-loan-out').textContent = usd(loan);
    slider.setAttribute('aria-valuetext', `${usd(loan)}: ${usd(r.profit)}`);
    $('#or-eth').textContent = t('unit.eth', { v: fmt(r.eth, 1) });
    $('#or-price').textContent = usd(r.spotAfter);
    $('#or-borrowed').textContent = usd(r.borrowed);
    $('#or-profit').textContent = usd(r.profit);
    const wins = r.profit > 0;
    verdict.className = `verdict ${wins ? 'bad' : 'ok'}`;
    verdict.textContent = t(wins ? 'or.v.robbed' : mode === 'spot' ? 'or.v.small' : 'or.v.safe', { profit: usd(Math.abs(r.profit)), price: usd(r.spotAfter) });

    const xs = Array.from({ length: 60 }, (_, i) => (i + 1) * 10_000);
    const config = {
      title: t('or.chart.title'),
      xs,
      series: [
        { label: t('or.chart.spot'), values: xs.map((x) => attack(x, 'spot').profit), color: 'var(--series-1)', type: 'line' },
        { label: t('or.chart.twap'), values: xs.map((x) => attack(x, 'twap').profit), color: 'var(--series-2)', type: 'line', dashed: true },
      ],
      y: { min: -600_000, max: 600_000, ticks: [-600_000, -300_000, 0, 300_000, 600_000], format: usd },
      x: { label: t('or.chart.x'), format: usd, tickIndexes: [9, 19, 29, 39, 49] },
      points: [{ index: xs.indexOf(loan), y: r.profit, color: mode === 'spot' ? 'var(--series-1)' : 'var(--series-2)' }],
      height: 220,
      table: false,
    };
    if (chart) chart.update(config);
    else chart = createChart($('#or-chart'), config);
  }
  slider.addEventListener('input', render);
  $$('input[name="or-mode"]').forEach((r) => r.addEventListener('change', render));
  render();
}

/* ============================== Module 13: custody planner ============================== */

export function initCustodyDemo() {
  const [n, k, loss, theft] = ['#cu-n', '#cu-k', '#cu-loss', '#cu-theft'].map((s) => $(s));
  const verdict = $('#cu-verdict');
  const PRESETS = [[1, 1], [1, 2], [2, 2], [2, 3], [3, 5]];
  const pct = (p) => `${num(p * 100, { maximumSignificantDigits: 2 })}%`;

  function render() {
    k.max = n.value; // the browser clamps k to the new maximum
    const setup = { k: Number(k.value), n: Number(n.value) };
    const p = { pLoss: Number(loss.value) / 100, pTheft: Number(theft.value) / 100 };
    $('#cu-n-out').textContent = n.value;
    $('#cu-k-out').textContent = k.value;
    $('#cu-loss-out').textContent = `${loss.value}%`;
    $('#cu-theft-out').textContent = `${theft.value}%`;
    const name = (a, b) => t('cu.setup', { k: a, n: b });
    const row = ([a, b], mine) => {
      const risk = custodyRisk({ k: a, n: b, ...p });
      return el('tr', { className: mine ? 'is-new' : '' },
        el('th', { scope: 'row', textContent: mine ? t('cu.yours', { setup: name(a, b) }) : name(a, b) }),
        ...[risk.lost, risk.stolen, Math.min(1, risk.lost + risk.stolen)].map((v) => el('td', { textContent: pct(v) })));
    };
    $('#cu-rows').replaceChildren(row([setup.k, setup.n], true), ...PRESETS.filter(([a, b]) => a !== setup.k || b !== setup.n).map((x) => row(x, false)));

    const mine = custodyRisk({ ...setup, ...p });
    const single = custodyRisk({ k: 1, n: 1, ...p });
    const better = [mine.lost < single.lost - 1e-12, mine.stolen < single.stolen - 1e-12];
    const key = setup.n === 1 ? 'single' : better[0] && better[1] ? 'both' : better[0] ? 'loss' : better[1] ? 'theft' : 'neither';
    verdict.className = `verdict ${key === 'both' ? 'ok' : key === 'neither' ? 'bad' : 'warn'}`;
    verdict.textContent = t(`cu.v.${key}`, { setup: name(setup.k, setup.n) });
  }
  [n, k, loss, theft].forEach((i) => i.addEventListener('input', render));
  render();
}
