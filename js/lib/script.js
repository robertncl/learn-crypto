/* A small Bitcoin Script interpreter: enough opcodes for pay-to-pubkey-hash, multisig and
   hash time-locked contracts, with real hashing and real ECDSA checks. One instruction at a
   time, so a demo can show the stack between steps.

   Simplifications: signatures are the raw 64-byte r ‖ s (no DER, no sighash flag) over one
   given transaction hash, and block heights are the only kind of lock time. */

import { bigIntToBytes, bytesToBigInt, bytesToHex, concatBytes } from './bytes.js';
import { hash160 } from './ripemd160.js';
import { encodePoint, isOnCurve, P, sign, verify } from './secp256k1.js';
import { sha256 } from './sha256.js';

/* ---- values: every stack item is a byte string; numbers are little-endian with a sign bit ---- */

export function numberToBytes(n) {
  if (n === 0) return new Uint8Array(0);
  const out = [];
  for (let v = Math.abs(n); v > 0; v = Math.floor(v / 256)) out.push(v % 256);
  if (out.at(-1) & 0x80) out.push(n < 0 ? 0x80 : 0);
  else if (n < 0) out[out.length - 1] |= 0x80;
  return Uint8Array.from(out);
}

export function bytesToNumber(bytes) {
  if (!bytes.length) return 0;
  const last = bytes.length - 1;
  const value = bytes.reduce((sum, b, i) => sum + (i === last ? b & 0x7f : b) * 256 ** i, 0);
  return bytes[last] & 0x80 ? -value : value;
}

/* False is any encoding of zero, including the empty string and negative zero. */
export const isTrue = (bytes) => bytes.some((b, i) => b !== 0 && !(i === bytes.length - 1 && b === 0x80));

const equal = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const bool = (value) => numberToBytes(value ? 1 : 0);

/* ---- signatures ---- */

export function signTx(txHash, privateKey) {
  const { r, s } = sign(txHash, privateKey);
  return concatBytes(bigIntToBytes(r), bigIntToBytes(s));
}

/* Undo the 33-byte compressed form. p ≡ 3 (mod 4), so a square root is one exponentiation. */
export function decodePoint(bytes) {
  if (bytes.length !== 33 || (bytes[0] !== 2 && bytes[0] !== 3)) return null;
  const x = bytesToBigInt(bytes.slice(1));
  if (x >= P) return null;
  const square = (x * x * x + 7n) % P;
  let y = 1n;
  let base = square;
  for (let e = (P + 1n) / 4n; e > 0n; e >>= 1n) {
    if (e & 1n) y = (y * base) % P;
    base = (base * base) % P;
  }
  if (Number(y & 1n) !== (bytes[0] & 1)) y = P - y;
  return isOnCurve({ x, y }) ? { x, y } : null;
}

export function checkSig(sig, pubKey, txHash) {
  const point = decodePoint(pubKey);
  if (sig.length !== 64 || !point) return false;
  return verify(txHash, { r: bytesToBigInt(sig.slice(0, 32)), s: bytesToBigInt(sig.slice(32)) }, point);
}

/* ---- programs ---- */

export const push = (bytes, name) => ({ op: 'PUSH', bytes, name });
export const pushNumber = (n) => push(numberToBytes(n), String(n));
const op = (name) => ({ op: name });

export const compressedKey = (point) => encodePoint(point, true);

export const p2pkh = (pubKey) => [
  op('OP_DUP'), op('OP_HASH160'), push(hash160(pubKey), 'pubKeyHash'), op('OP_EQUALVERIFY'), op('OP_CHECKSIG'),
];

export const multisig = (required, keys) => [
  pushNumber(required), ...keys.map(({ bytes, name }) => push(bytes, name)), pushNumber(keys.length), op('OP_CHECKMULTISIG'),
];

export const htlc = ({ hash, claimKey, refundKey, timeout }) => [
  op('OP_IF'),
  op('OP_SHA256'), push(hash, 'hash'), op('OP_EQUALVERIFY'), push(claimKey.bytes, claimKey.name),
  op('OP_ELSE'),
  pushNumber(timeout), op('OP_CHECKLOCKTIMEVERIFY'), op('OP_DROP'), push(refundKey.bytes, refundKey.name),
  op('OP_ENDIF'),
  op('OP_CHECKSIG'),
];

/* ---- execution ---- */

/* `unlocking` runs first, then `locking`. ctx = { txHash, lockTime }. */
export const start = (unlocking, locking, ctx) => ({
  program: [...unlocking, ...locking], unlockLength: unlocking.length, ctx, pc: 0, stack: [], branches: [], done: false, ok: null, error: null,
});

/* Runs one instruction and returns the next state; the input state is left untouched.
   error is a short code: 'stack', 'equal', 'locktime', 'branch' or 'false'. */
export function step(state) {
  if (state.done) return state;
  const item = state.program[state.pc];
  const stack = [...state.stack]; // the last element is the top
  const branches = [...state.branches];
  const fail = (error) => ({ ...state, stack, branches, done: true, ok: false, error });
  const active = branches.every(Boolean);
  const pop = () => {
    if (!stack.length) throw new RangeError('stack');
    return stack.pop();
  };

  try {
    if (item.op === 'OP_IF') branches.push(active ? isTrue(pop().bytes) : false);
    else if (item.op === 'OP_ELSE' || item.op === 'OP_ENDIF') {
      if (!branches.length) return fail('branch');
      const taken = branches.pop();
      if (item.op === 'OP_ELSE') branches.push(!taken && branches.every(Boolean));
    } else if (active) {
      switch (item.op) {
        case 'PUSH': stack.push({ bytes: item.bytes, name: item.name }); break;
        case 'OP_DUP': { const top = pop(); stack.push(top, top); break; }
        case 'OP_DROP': pop(); break;
        case 'OP_HASH160': stack.push({ bytes: hash160(pop().bytes) }); break;
        case 'OP_SHA256': stack.push({ bytes: sha256(pop().bytes) }); break;
        case 'OP_EQUALVERIFY': if (!equal(pop().bytes, pop().bytes)) return fail('equal'); break;
        case 'OP_CHECKSIG': {
          const key = pop();
          stack.push({ bytes: bool(checkSig(pop().bytes, key.bytes, state.ctx.txHash)) });
          break;
        }
        case 'OP_CHECKMULTISIG': {
          const keys = Array.from({ length: bytesToNumber(pop().bytes) }, () => pop().bytes);
          const sigs = Array.from({ length: bytesToNumber(pop().bytes) }, () => pop().bytes);
          pop(); // an off-by-one bug in the original client pops one item too many; now a consensus rule
          let k = 0;
          const all = sigs.every((sig) => {
            while (k < keys.length) if (checkSig(sig, keys[k++], state.ctx.txHash)) return true;
            return false;
          });
          stack.push({ bytes: bool(all) });
          break;
        }
        case 'OP_CHECKLOCKTIMEVERIFY': {
          if (!stack.length) return fail('stack');
          if (state.ctx.lockTime < bytesToNumber(stack.at(-1).bytes)) return fail('locktime');
          break;
        }
        default: throw new Error(`unknown opcode ${item.op}`);
      }
    }
  } catch (error) {
    if (error instanceof RangeError) return fail('stack');
    throw error;
  }

  const pc = state.pc + 1;
  const next = { ...state, stack, branches, pc };
  if (pc < state.program.length) return next;
  if (branches.length) return { ...next, done: true, ok: false, error: 'branch' };
  const ok = stack.length > 0 && isTrue(stack.at(-1).bytes);
  return { ...next, done: true, ok, error: ok ? null : 'false' };
}

export function run(unlocking, locking, ctx) {
  let state = start(unlocking, locking, ctx);
  while (!state.done) state = step(state);
  return state;
}

export const itemHex = (item) => bytesToHex(item.bytes);
