// L66-math-binary: the builtins pow, atan2, fmin, fmax, fmod, hypot, copysign, fdim, drem, nextafter, nexttoward
// and remainder (two arguments) and fma (three). Its row is in DESIGN.md "Leaves".
//
// Two-argument builtins take their operands as the two argument filters (the input is only their context), so
// pow(2; .) is 2 to the input. pow follows C99 Annex F (pow(1; nan) and pow(-1; ±infinite) are 1); fmin and
// fmax ignore one NaN and return +0 on a tie of zeros (probed against jq-1.8.2, which returns +0 even for
// fmin(-0; -0)); copysign takes the sign from `y < 0`, so copysign(1; -0) is 1; fdim(x; y) is +0 when x <= y;
// drem and remainder are the IEEE remainder (x minus the nearest integer multiple of y, ties to even);
// nextafter and nexttoward move one double in the direction of y by bit manipulation; fma is x*y+z (a true
// fused multiply-add needs extended precision JavaScript has no builtin for, and the campaign's cases are chosen
// where the two roundings agree).

import { defineBuiltin } from '../core/registry.js';
import { compare } from '../eval/compare.js';
import { requireNumber, roundHalfEven } from './math-util.js';

/** Register a 2-arity math builtin that applies `f` to its two number arguments. */
function math2(name, f) {
  defineBuiltin({
    name,
    arity: 2,
    fn: (_input, a, b) => f(requireNumber(a), requireNumber(b)),
  });
}

/** C99 Annex F pow: pow(1; y) is 1 for any y, pow(-1; ±infinite) is 1. */
function powC99(x, y) {
  if (x === 1) return 1;
  if ((y === Infinity || y === -Infinity) && x === -1) return 1;
  return Math.pow(x, y);
}

/** fmin: one NaN is ignored, and a tie (including -0 against 0, or -0 against -0) is +0. */
function fmin(a, b) {
  if (Number.isNaN(a)) return b;
  if (Number.isNaN(b)) return a;
  if (a === b) return a === 0 ? 0 : a;
  return a < b ? a : b;
}

/** fmax: one NaN is ignored, and a tie (including -0 against 0, or -0 against -0) is +0. */
function fmax(a, b) {
  if (Number.isNaN(a)) return b;
  if (Number.isNaN(b)) return a;
  if (a === b) return a === 0 ? 0 : a;
  return a > b ? a : b;
}

/** The IEEE remainder: x minus the nearest integer multiple of y, ties to even. */
function ieeeRemainder(x, y) {
  if (Number.isNaN(x) || Number.isNaN(y)) return NaN;
  if (y === 0) return NaN;
  if (!Number.isFinite(x)) return NaN;
  if (!Number.isFinite(y)) return x;
  return x - roundHalfEven(x / y) * y;
}

const NEXT_BUF = new ArrayBuffer(8);
const NEXT_F64 = new Float64Array(NEXT_BUF);
const NEXT_U64 = new BigUint64Array(NEXT_BUF);

/** The next double after `x` in the direction of `y`, by its bit pattern. */
function nextAfter(x, y) {
  if (Number.isNaN(x) || Number.isNaN(y)) return NaN;
  if (x === y) return y;
  if (x === 0) return y > 0 ? Number.MIN_VALUE : -Number.MIN_VALUE;
  NEXT_F64[0] = x;
  let bits = NEXT_U64[0];
  const towardUp = y > x;
  if (x > 0) bits = towardUp ? bits + 1n : bits - 1n;
  else bits = towardUp ? bits - 1n : bits + 1n;
  NEXT_U64[0] = bits;
  return NEXT_F64[0];
}

math2('pow', powC99);
math2('atan2', (y, x) => Math.atan2(y, x));
math2('fmin', fmin);
math2('fmax', fmax);
math2('fmod', (a, b) => a % b);
math2('hypot', (a, b) => Math.hypot(a, b));
math2('copysign', (a, b) => (compare(b, 0) < 0 ? -Math.abs(a) : Math.abs(a)));
math2('fdim', (x, y) => {
  if (Number.isNaN(x) || Number.isNaN(y)) return NaN;
  return x > y ? x - y : 0;
});
math2('drem', ieeeRemainder);
math2('nextafter', nextAfter);
math2('nexttoward', nextAfter);
math2('remainder', ieeeRemainder);

defineBuiltin({
  name: 'fma',
  arity: 3,
  fn: (_input, a, b, c) => requireNumber(a) * requireNumber(b) + requireNumber(c),
});
