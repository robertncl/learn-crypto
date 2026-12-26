import { $, el, num } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { clusterAddresses, endpointTotals, taint } from '../lib/forensics.js';
import { ACTIONS, BTC_TXS, CAUSES, INCIDENTS, SUSPECT, TRAIL } from '../data/forensics-cases.js';

const eth = (v) => t('unit.eth', { v: num(v, { maximumFractionDigits: 1 }) });
const say = (node, kind, text) => {
  node.className = kind ? `verdict ${kind}` : 'verdict';
  node.textContent = text;
};

/* ============================== Module 14: what kind of incident? ============================== */

export function initTriageDemo() {
  const verdict = $('#in-verdict');
  const next = $('#in-next');
  let index;
  let score;

  const buttons = CAUSES.map((cause) => el('button', { type: 'button', className: 'btn', textContent: t(`in.cause.${cause}`), onclick: () => answer(cause) }));
  $('#in-causes').append(...buttons);

  function render() {
    const over = index >= INCIDENTS.length;
    $('#in-count').textContent = over ? '' : t('in.count', { i: index + 1, total: INCIDENTS.length, score });
    $('#in-causes').hidden = over;
    next.hidden = true;
    buttons.forEach((b) => { b.disabled = false; });
    say(verdict, '', '');
    $('#in-card').replaceChildren(...(over
      ? [el('p', { textContent: t('in.done', { score, total: INCIDENTS.length }) })]
      : [
        el('p', { className: 'sign-from', textContent: t(`in.${INCIDENTS[index].id}.report`) }),
        el('pre', { className: 'contract-code evidence', tabIndex: 0, textContent: INCIDENTS[index].evidence }),
      ]));
  }
  function answer(cause) {
    const { id } = INCIDENTS[index];
    const right = cause === id;
    if (right) score++;
    say(verdict, right ? 'ok' : 'bad', `${t(right ? 'in.right' : 'in.wrong', { cause: t(`in.cause.${id}`) })} ${t(`in.${id}.why`)}`);
    $('#in-count').textContent = t('in.count', { i: index + 1, total: INCIDENTS.length, score });
    buttons.forEach((b) => { b.disabled = true; });
    next.hidden = false;
    next.focus();
  }
  function reset() {
    index = score = 0;
    render();
  }
  next.addEventListener('click', () => { index++; render(); });
  $('#in-reset').addEventListener('click', reset);
  reset();
}

/* ============================== Module 14: follow the money ============================== */

export function initTraceDemo() {
  const verdict = $('#tr-verdict');
  let queue; // addresses still to be judged
  let seen; // every address found so far, in order
  let judged;
  let mistakes;

  const buttons = ACTIONS.map((action) => el('button', { type: 'button', className: 'btn', textContent: t(`tr.act.${action}`), onclick: () => decide(action) }));
  $('#tr-actions').append(...buttons);

  function render() {
    const over = queue.length === 0;
    $('#tr-actions').hidden = over;
    const current = TRAIL[queue[0]];
    $('#tr-card').replaceChildren(...(over
      ? [el('p', { textContent: t('tr.done', { n: mistakes, v: mistakes }) })]
      : [
        el('p', { className: 'sign-from' }, el('code', { textContent: current.address }), ` · ${eth(current.amount)}`),
        el('p', { textContent: t(`tr.${queue[0]}.note`) }),
      ]));
    $('#tr-rows').replaceChildren(...seen.map(({ id, from }) => {
      const { address, amount, action } = TRAIL[id];
      return el('tr', { className: id === queue[0] ? 'is-new' : '' },
        el('th', { scope: 'row' }, el('code', { textContent: address })),
        el('td', {}, from ? el('code', { textContent: TRAIL[from].address }) : '–'),
        el('td', { textContent: eth(amount) }),
        el('td', { textContent: t(judged.has(id) ? `tr.state.${action}` : 'tr.state.open') }));
    }));
    const totals = endpointTotals([...judged].map((id) => TRAIL[id]));
    for (const action of ACTIONS.slice(1)) $(`#tr-${action}`).textContent = eth(totals[action] ?? 0);
  }

  function decide(action) {
    const id = queue[0];
    const node = TRAIL[id];
    if (action !== node.action) {
      mistakes++;
      say(verdict, 'bad', t(`tr.miss.${node.action}`));
      return;
    }
    say(verdict, 'ok', t(`tr.hit.${action}`));
    judged.add(id);
    queue.shift();
    for (const to of node.to ?? []) {
      queue.push(to);
      seen.push({ id: to, from: id });
    }
    render();
  }
  function reset() {
    queue = ['start'];
    seen = [{ id: 'start', from: null }];
    judged = new Set();
    mistakes = 0;
    say(verdict, '', '');
    render();
  }
  $('#tr-reset').addEventListener('click', reset);
  reset();
}

/* ============================== Module 14: how tainted is this payment? ============================== */

export function initTaintDemo() {
  const names = ['before', 'stolen', 'after', 'paid'];
  const sliders = Object.fromEntries(names.map((n) => [n, $(`#ta-${n}`)]));

  function render() {
    const { before, stolen, after, paid } = sliders;
    paid.max = Math.max(1, Number(before.value) + Number(stolen.value) + Number(after.value)); // you can't pay out more than came in
    const v = Object.fromEntries(names.map((n) => [n, Number(sliders[n].value)]));
    for (const n of names) {
      $(`#ta-${n}-out`).textContent = eth(v[n]);
      sliders[n].setAttribute('aria-valuetext', eth(v[n]));
    }
    const result = taint(v);
    $('#ta-rows').replaceChildren(...Object.entries(result).map(([method, amount]) => el('tr', {},
      el('th', { scope: 'row', textContent: t(`ta.${method}`) }),
      el('td', { textContent: t(`ta.${method}.rule`) }),
      el('td', { textContent: eth(amount) }),
      el('td', { textContent: `${num((amount / v.paid) * 100, { maximumFractionDigits: 1 })}%` }))));
    const same = Math.abs(result.poison - result.haircut) < 1e-9 && Math.abs(result.poison - result.fifo) < 1e-9;
    say($('#ta-verdict'), same ? 'ok' : 'warn', v.stolen === 0 ? t('ta.v.clean')
      : same ? t('ta.v.same')
        : t('ta.v.differ', { lo: eth(Math.min(...Object.values(result))), hi: eth(result.poison) }));
  }
  Object.values(sliders).forEach((s) => s.addEventListener('input', render));
  render();
}

/* ============================== Module 14: address clustering ============================== */

export function initClusterDemo() {
  const change = $('#cl-change');
  const skip = $('#cl-skip');
  const party = (name) => (name === 'shop' || name === 'exchange' ? t(`cl.${name}`) : name);
  const list = (rows) => rows.map(([name, amount]) => el('div', { textContent: `${party(name)} · ${num(amount, { maximumFractionDigits: 4 })}` }));

  $('#cl-txs').append(...BTC_TXS.map((tx, i) => el('tr', {},
    el('th', { scope: 'row', textContent: String(i + 1) }),
    el('td', {}, ...list(tx.in)),
    el('td', {}, ...list(tx.out)))));

  function render() {
    const clusters = clusterAddresses(BTC_TXS, { useChange: change.checked, skipCoinjoins: skip.checked });
    const mixed = clusters.some((c) => c.some((a) => SUSPECT.includes(a)) && c.some((a) => !SUSPECT.includes(a)));
    const complete = clusters.some((c) => SUSPECT.every((a) => c.includes(a)));
    $('#cl-groups').replaceChildren(...clusters.map((c, i) => el('li', {}, `${t('cl.group', { n: i + 1 })} `, el('strong', { textContent: c.join(' · ') }))));
    say($('#cl-verdict'), mixed ? 'bad' : complete ? 'ok' : 'warn', t(mixed ? 'cl.v.mixed' : complete ? 'cl.v.complete' : 'cl.v.partial'));
  }
  [change, skip].forEach((i) => i.addEventListener('change', render));
  render();
}
