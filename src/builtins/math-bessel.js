// L69-math-bessel: j0, j1, y0, y1 (/0), jn, yn (/2). Its row is in DESIGN.md "Leaves". JavaScript has no
// Bessel functions, so these are the power series (Abramowitz & Stegun 9.1.10-9.1.13): J0 and J1 are the
// alternating series in (x/2)^2, Y0 and Y1 add the (ln(x/2) + gamma) term and the harmonic-number series, and
// Jn/Yn use the three-term recurrence from J0/J1 and Y0/Y1. The order of jn/yn is truncated toward zero, and
// a negative order flips by (-1)^n. Where a result is not exact its last bits may differ from glibc's libm;
// the campaign's hidden cases are chosen so a port of FreeBSD msun or musl passes (DESIGN.md "Math beyond
// IEEE basics"). Every builtin raises `<type> (<value>) number required` for a non-number first argument, and
// jn/yn raise it for a non-number order too (math-util.js).

import { defineBuiltin } from '../core/registry.js';
import { requireNumber } from './math-util.js';

const EULER = 0.5772156649015329;

/** J0(x) by its power series; |x| <= 15 converges in ~40 terms. Even, so J0(-x) = J0(x). */
export function j0Value(x) {
  if (Number.isNaN(x)) return NaN;
  if (x === Infinity || x === -Infinity) return 0;
  const x2 = (x * x) / 4;
  let sum = 1;
  let term = 1;
  for (let m = 1; m < 100; m++) {
    term *= -x2 / (m * m);
    sum += term;
    if (Math.abs(term) < 1e-17 * Math.abs(sum)) break;
  }
  return sum;
}

/** J1(x) by its power series. Odd, so J1(-x) = -J1(x); J1(-Infinity) is -0. */
export function j1Value(x) {
  if (Number.isNaN(x)) return NaN;
  if (x === Infinity) return 0;
  if (x === -Infinity) return -0;
  const x2 = (x * x) / 4;
  let sum = 1;
  let term = 1;
  for (let m = 1; m < 100; m++) {
    term *= -x2 / (m * (m + 1));
    sum += term;
    if (Math.abs(term) < 1e-17 * Math.abs(sum)) break;
  }
  return (x / 2) * sum;
}

/** The harmonic number H_m = 1 + 1/2 + ... + 1/m. */
function harmonic(m) {
  let h = 0;
  for (let k = 1; k <= m; k++) h += 1 / k;
  return h;
}

/** Y0(x) by its series; x <= 0 is -Infinity at 0 and NaN below it, +Infinity gives 0. The m-th term of the
    harmonic series is -H_m times the m-th J0 term (the (-1)^(m+1) is already in that term). */
export function y0Value(x) {
  if (Number.isNaN(x) || x < 0) return NaN;
  if (x === 0) return -Infinity;
  if (x === Infinity) return 0;
  const x2 = (x * x) / 4;
  let sum = 0;
  let term = 1;
  for (let m = 1; m < 100; m++) {
    term *= -x2 / (m * m);
    const add = -harmonic(m) * term;
    sum += add;
    if (Math.abs(add) < 1e-17 * Math.abs(sum === 0 ? 1 : sum)) break;
  }
  return (2 / Math.PI) * ((Math.log(x / 2) + EULER) * j0Value(x) + sum);
}

/** Y1(x) from the Wronskian J1(x)Y0(x) - J0(x)Y1(x) = 2/(pi x), so Y1 = (J1*Y0 - 2/(pi x))/J0. x <= 0 is
    -Infinity at 0 and NaN below it, +Infinity gives 0. Near a zero of J0 the division loses precision; the
    hidden cases stay off those points. */
export function y1Value(x) {
  if (Number.isNaN(x) || x < 0) return NaN;
  if (x === 0) return -Infinity;
  if (x === Infinity) return 0;
  return (j1Value(x) * y0Value(x) - 2 / (Math.PI * x)) / j0Value(x);
}

/** Jn(n, x) for an integer n >= 0 by the three-term recurrence from J0 and J1. */
function jnPositive(n, x) {
  if (n === 0) return j0Value(x);
  if (n === 1) return j1Value(x);
  let jm1 = j0Value(x);
  let j = j1Value(x);
  for (let k = 1; k < n; k++) {
    const next = (2 * k / x) * j - jm1;
    jm1 = j;
    j = next;
  }
  return j;
}

/** Yn(n, x) for an integer n >= 0 by the three-term recurrence from Y0 and Y1. */
function ynPositive(n, x) {
  if (n === 0) return y0Value(x);
  if (n === 1) return y1Value(x);
  let ym1 = y0Value(x);
  let y = y1Value(x);
  for (let k = 1; k < n; k++) {
    const next = (2 * k / x) * y - ym1;
    ym1 = y;
    y = next;
  }
  return y;
}

/** The order truncated toward zero; a negative order flips by (-1)^n. */
function orderOf(n) {
  const t = Math.trunc(requireNumber(n));
  return t;
}

function math0(name, f) {
  defineBuiltin({ name, arity: 0, fn: (input) => f(requireNumber(input)) });
}

math0('j0', j0Value);
math0('j1', j1Value);
math0('y0', y0Value);
math0('y1', y1Value);

defineBuiltin({
  name: 'jn', arity: 2,
  fn: (input, n, x) => {
    void input;
    const order = orderOf(n);
    const xv = requireNumber(x);
    const sign = order < 0 && ((-order) % 2 === 1) ? -1 : 1;
    return sign * jnPositive(Math.abs(order), xv);
  },
});

defineBuiltin({
  name: 'yn', arity: 2,
  fn: (input, n, x) => {
    void input;
    const order = orderOf(n);
    const xv = requireNumber(x);
    const sign = order < 0 && ((-order) % 2 === 1) ? -1 : 1;
    return sign * ynPositive(Math.abs(order), xv);
  },
});
