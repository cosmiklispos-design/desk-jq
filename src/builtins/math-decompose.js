// L67-math-decompose: the builtins frexp, modf, ldexp, scalb, scalbln, logb and significand. Its row is in
// DESIGN.md "Leaves".
//
// frexp gives [mantissa, exponent] with x = mantissa * 2^exponent and the mantissa in [0.5, 1); modf gives
// [fraction, integer]; ldexp and scalbln scale by 2^exponent with the exponent truncated toward zero; scalb is
// ldexp but a non-integer exponent gives nan; logb is the exponent of the value (logb(0) is -infinite,
// logb(±infinite) is infinite); significand is frexp's mantissa doubled, in [1, 2). All but ldexp, scalb and
// scalbln raise "number required" for a non-number first argument, and the two-argument ones for a non-number
// exponent too.

import { defineBuiltin } from '../core/registry.js';
import { requireNumber } from './math-util.js';

const BITS_BUF = new ArrayBuffer(8);
const BITS_F64 = new Float64Array(BITS_BUF);
const BITS_U64 = new BigUint64Array(BITS_BUF);
const MANTISSA_MASK = (1n << 52n) - 1n;

/** The [mantissa, exponent] of `x`, x = mantissa * 2^exponent, mantissa in [0.5, 1). */
function frexpValue(x) {
  if (x === 0) return [x, 0];
  if (!Number.isFinite(x)) return [x, 0];
  BITS_F64[0] = x;
  const bits = BITS_U64[0];
  const exp = Number((bits >> 52n) & 0x7ffn);
  if (exp === 0) {
    const [m, e] = frexpValue(x * 2 ** 52);
    return [m, e - 52];
  }
  const sign = bits & (1n << 63n);
  const mantissaBits = bits & MANTISSA_MASK;
  BITS_U64[0] = sign | (1022n << 52n) | mantissaBits;
  return [BITS_F64[0], exp - 1022];
}

/** Scale `x` by 2^`exp`, the exponent truncated toward zero. */
function scaleByPowerOfTwo(x, exp) {
  if (Number.isNaN(x) || Number.isNaN(exp)) return NaN;
  if (x === 0) return x;
  if (!Number.isFinite(x)) return x;
  return x * 2 ** Math.trunc(exp);
}

defineBuiltin({
  name: 'frexp',
  arity: 0,
  fn: (input) => frexpValue(requireNumber(input)),
});

defineBuiltin({
  name: 'modf',
  arity: 0,
  fn: (input) => {
    const x = requireNumber(input);
    if (Number.isNaN(x)) return [NaN, NaN];
    if (!Number.isFinite(x)) return [x === Infinity ? 0 : -0, x];
    if (x === 0) return [x, x];
    const integer = Math.trunc(x);
    return [x - integer, integer];
  },
});

defineBuiltin({
  name: 'ldexp',
  arity: 2,
  fn: (_input, a, b) => scaleByPowerOfTwo(requireNumber(a), requireNumber(b)),
});

defineBuiltin({
  name: 'scalb',
  arity: 2,
  fn: (_input, a, b) => {
    const x = requireNumber(a);
    const exp = requireNumber(b);
    if (!Number.isInteger(exp)) return NaN;
    return scaleByPowerOfTwo(x, exp);
  },
});

defineBuiltin({
  name: 'scalbln',
  arity: 2,
  fn: (_input, a, b) => scaleByPowerOfTwo(requireNumber(a), requireNumber(b)),
});

defineBuiltin({
  name: 'logb',
  arity: 0,
  fn: (input) => {
    const x = requireNumber(input);
    if (Number.isNaN(x)) return NaN;
    if (x === 0) return -Infinity;
    if (!Number.isFinite(x)) return Infinity;
    BITS_F64[0] = Math.abs(x);
    const bits = BITS_U64[0];
    const exp = Number((bits >> 52n) & 0x7ffn);
    if (exp !== 0) return exp - 1023;
    let bitLen = 0;
    let mant = bits & MANTISSA_MASK;
    while (mant > 0n) {
      bitLen += 1;
      mant >>= 1n;
    }
    return bitLen - 1075;
  },
});

defineBuiltin({
  name: 'significand',
  arity: 0,
  fn: (input) => frexpValue(requireNumber(input))[0] * 2,
});
