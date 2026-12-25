import { $, $$, el, fmt } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { bytesToHex, utf8 } from '../lib/bytes.js';
import { routeAmounts } from '../lib/scaling.js';
import { bytesToNumber, compressedKey, htlc, itemHex, multisig, p2pkh, push, pushNumber, signTx, start, step } from '../lib/script.js';
import { getPublicKey } from '../lib/secp256k1.js';
import { sha256 } from '../lib/sha256.js';

const sats = (v) => t('unit.sats', { v: fmt(v) });

/* ============================== Module 11: Script stepper ============================== */

export function initScriptDemo() {
  const lockSelect = $('#sc-lock');
  const unlockSelect = $('#sc-unlock');
  const verdict = $('#sc-verdict');
  const TIMEOUT = 800_100;

  /* Fixed toy keys: the demo is about the script, not about key generation. */
  const txHash = sha256(utf8('ChainLab spend #1'));
  const otherTx = sha256(utf8('ChainLab spend #2'));
  const party = (d, who) => {
    const bytes = compressedKey(getPublicKey(d));
    return {
      bytes,
      name: t('script.item.key', { who }),
      key: push(bytes, t('script.item.key', { who })),
      sig: (hash = txHash) => push(signTx(hash, d), t('script.item.sig', { who })),
    };
  };
  const alice = party(0xa11cen, 'Alice');
  const bob = party(0xb0bn, 'Bob');
  const carol = party(0xca401n, 'Carol');
  const secret = utf8('open sesame');
  const secretItem = push(secret, t('script.item.secret'));
  const guessItem = push(utf8('12345'), t('script.item.guess'));

  const LOCKS = {
    p2pkh: {
      script: p2pkh(alice.bytes),
      unlocks: {
        owner: () => ({ items: [alice.sig(), alice.key] }),
        thief: () => ({ items: [bob.sig(), bob.key] }),
        replay: () => ({ items: [alice.sig(otherTx), alice.key] }),
      },
    },
    multisig: {
      script: multisig(2, [alice, bob, carol]),
      unlocks: {
        two: () => ({ items: [pushNumber(0), alice.sig(), carol.sig()] }),
        twice: () => ({ items: [pushNumber(0), alice.sig(), alice.sig()] }),
        order: () => ({ items: [pushNumber(0), carol.sig(), alice.sig()] }),
      },
    },
    htlc: {
      script: htlc({ hash: sha256(secret), claimKey: bob, refundKey: alice, timeout: TIMEOUT }),
      unlocks: {
        claim: () => ({ items: [bob.sig(), secretItem, pushNumber(1)] }),
        guess: () => ({ items: [bob.sig(), guessItem, pushNumber(1)] }),
        early: () => ({ items: [alice.sig(), pushNumber(0)], lockTime: TIMEOUT - 50 }),
        refund: () => ({ items: [alice.sig(), pushNumber(0)], lockTime: TIMEOUT }),
      },
    },
  };

  let state;

  function reset() {
    const lock = LOCKS[lockSelect.value];
    const { items, lockTime = TIMEOUT - 100 } = lock.unlocks[unlockSelect.value]();
    state = start(items, lock.script, { txHash, lockTime });
    verdict.className = 'verdict';
    verdict.textContent = '';
    render();
  }

  function fillUnlocks() {
    const { value } = lockSelect;
    unlockSelect.replaceChildren(...Object.keys(LOCKS[value].unlocks).map((id) =>
      el('option', { value: id, textContent: t(`script.unlock.${value}.${id}`) })));
    reset();
  }

  const short = (hex) => (hex.length > 16 ? `${hex.slice(0, 12)}…` : hex);
  /* A stack item: its name if it has one, then its value (small numbers in decimal). */
  const describe = (item) => {
    const hex = itemHex(item);
    const value = item.bytes.length <= 4 ? String(bytesToNumber(item.bytes)) : short(hex);
    return item.name && item.name !== value ? `${item.name}: ${value}` : value;
  };

  /* Which instructions sit in a branch that this spend skips. */
  function render() {
    const { program, unlockLength, pc, stack, done, branches, error } = state;
    const at = done && error && error !== 'false' ? pc : done ? -1 : pc;
    const skipping = branches.some((b) => !b);
    $('#sc-code').replaceChildren(...program.flatMap((item, i) => {
      const line = el('li', {
        className: [i === at && 'is-current', i === at && skipping && !['OP_ELSE', 'OP_ENDIF'].includes(item.op) && 'is-skipped'].filter(Boolean).join(' '),
        'aria-current': i === at ? 'step' : null,
      },
      el('code', { className: 'evm-op', textContent: item.op === 'PUSH' ? `<${describe(item)}>` : item.op }),
      el('span', { className: 'evm-does', textContent: t(`script.op.${item.op}`) }));
      if (i === 0) return [el('li', { className: 'script-part', textContent: t('script.part.unlock') }), line];
      if (i === unlockLength) return [el('li', { className: 'script-part', textContent: t('script.part.lock') }), line];
      return [line];
    }));
    $('#sc-stack').replaceChildren(...(stack.length
      ? [...stack].reverse().map((item) => el('li', { textContent: describe(item) }))
      : [el('li', { className: 'is-empty', textContent: t('evm.empty') })]));
    $('#sc-step').disabled = done;
    $('#sc-run').disabled = done;
    if (done) {
      verdict.className = `verdict ${state.ok ? 'ok' : 'bad'}`;
      verdict.textContent = t(state.ok ? 'script.v.ok' : `script.v.${error}`);
    }
  }

  $('#sc-step').addEventListener('click', () => { state = step(state); render(); });
  $('#sc-run').addEventListener('click', () => {
    while (!state.done) state = step(state);
    render();
  });
  $('#sc-reset').addEventListener('click', reset);
  lockSelect.addEventListener('change', fillUnlocks);
  unlockSelect.addEventListener('change', reset);
  fillUnlocks();
}

/* ============================== Module 11: payment channel ============================== */

export function initChannelDemo() {
  const CAPACITY = 100_000;
  const verdict = $('#ch-verdict');
  let states;
  let closed;

  const reset = () => {
    states = [{ alice: CAPACITY, bob: 0 }];
    closed = false;
    say('neutral', t('ch.open', { cap: sats(CAPACITY) }));
    render();
  };
  function say(kind, text) {
    verdict.className = `verdict ${kind}`;
    verdict.textContent = text;
  }

  function render() {
    const now = states.at(-1);
    $('#ch-alice').textContent = sats(now.alice);
    $('#ch-bob').textContent = sats(now.bob);
    $('#ch-payments').textContent = fmt(states.length - 1);
    $('#ch-onchain').textContent = closed ? '2' : '1';
    $('#ch-bar-a').style.inlineSize = `${(now.alice / CAPACITY) * 100}%`;
    $('#ch-bar-b').style.inlineSize = `${(now.bob / CAPACITY) * 100}%`;
    $('#ch-states').replaceChildren(...states.map((s, i) => {
      const current = i === states.length - 1;
      return el('tr', {},
        el('th', { scope: 'row', textContent: String(i) }),
        el('td', { textContent: fmt(s.alice) }),
        el('td', { textContent: fmt(s.bob) }),
        el('td', {}, el('span', { className: `status-chip${current ? '' : ' bad'}`, textContent: t(current ? 'ch.current' : 'ch.revoked') })));
    }).reverse());
    $('#ch-pay').disabled = closed || now.alice < 10_000;
    $('#ch-back').disabled = closed || now.bob < 5_000;
    $('#ch-close').disabled = closed;
    $('#ch-cheat').disabled = closed || states.length < 2;
  }

  const pay = (delta) => {
    const now = states.at(-1);
    states.push({ alice: now.alice - delta, bob: now.bob + delta });
    say('neutral', t('ch.updated', { n: states.length - 1, prev: states.length - 2 }));
    render();
  };
  $('#ch-pay').addEventListener('click', () => pay(10_000));
  $('#ch-back').addEventListener('click', () => pay(-5_000));
  $('#ch-close').addEventListener('click', () => {
    const now = states.at(-1);
    closed = true;
    say('ok', t('ch.closed', { n: states.length - 1, payments: fmt(states.length - 1), alice: sats(now.alice), bob: sats(now.bob) }));
    render();
  });
  $('#ch-cheat').addEventListener('click', () => {
    const now = states.at(-1);
    closed = true;
    if ($('#ch-watch').checked) say('ok', t('ch.punished', { cap: sats(CAPACITY), honest: sats(now.alice) }));
    else say('bad', t('ch.stolen', { bob: sats(now.bob), cap: sats(CAPACITY) }));
    render();
  });
  $('#ch-reset').addEventListener('click', reset);
  reset();
}

/* ============================== Module 11: multi-hop payment with HTLCs ============================== */

export function initRouteDemo() {
  const PEOPLE = ['Alice', 'Bob', 'Carol', 'Dave'];
  const DEADLINES = [120, 80, 40];
  const amounts = routeAmounts(50_000, 3);
  const secret = sha256(utf8('Dave’s invoice'));
  $('#route-hash').textContent = bytesToHex(sha256(secret));
  const verdict = $('#route-verdict');

  /* Each scenario is a list of [narration key, { hop: new status }]. */
  const LOCK = [['lock0', { 0: 'locked' }], ['lock1', { 1: 'locked' }], ['lock2', { 2: 'locked' }]];
  const SCENARIOS = {
    ok: { steps: [...LOCK, ['claim2', { 2: 'paid' }], ['claim1', { 1: 'paid' }], ['claim0', { 0: 'paid' }]], end: 'ok' },
    refuse: { steps: [...LOCK, ['refund2', { 2: 'refunded' }], ['refund1', { 1: 'refunded' }], ['refund0', { 0: 'refunded' }]], end: 'neutral' },
    offline: { steps: [...LOCK, ['claim2', { 2: 'paid' }], ['claim1', { 1: 'paid' }], ['asleep', { 0: 'refunded' }]], end: 'bad' },
  };
  let mode;
  let index;

  const vars = {
    a: sats(amounts[0]), b: sats(amounts[1]), c: sats(amounts[2]), feeBob: sats(amounts[0] - amounts[1]), feeCarol: sats(amounts[1] - amounts[2]),
    d0: DEADLINES[0], d1: DEADLINES[1], d2: DEADLINES[2],
  };

  function render() {
    const { steps, end } = SCENARIOS[mode];
    const status = ['open', 'open', 'open'];
    steps.slice(0, index).forEach(([, change]) => Object.entries(change).forEach(([hop, s]) => { status[hop] = s; }));
    $('#route-hops').replaceChildren(...status.map((s, i) => el('li', { className: `is-${s}` },
      el('strong', { textContent: `${PEOPLE[i]} → ${PEOPLE[i + 1]}` }),
      el('span', { className: `status-chip${s === 'refunded' ? ' bad' : ''}`, textContent: t(`route.status.${s}`) }),
      el('span', { className: 'stat-line', textContent: s === 'open' ? '–' : t('route.hop', { amount: sats(amounts[i]), blocks: DEADLINES[i] }) }))));
    $('#route-narration').textContent = t(`route.step.${index ? steps[index - 1][0] : 'start'}`, vars);
    const done = index === steps.length;
    $('#route-step').disabled = done;
    verdict.className = done ? `verdict ${end}` : 'verdict';
    verdict.textContent = done ? t(`route.end.${mode}`, vars) : '';
  }
  const reset = () => {
    mode = $('input[name="route-mode"]:checked').value;
    index = 0;
    render();
  };
  $('#route-step').addEventListener('click', () => { index++; render(); });
  $('#route-reset').addEventListener('click', reset);
  $$('input[name="route-mode"]').forEach((r) => r.addEventListener('change', reset));
  reset();
}
