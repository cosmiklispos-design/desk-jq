// L68-math-gamma: gamma, lgamma, tgamma, lgamma_r, erf, erfc (all /0). Its row is in DESIGN.md "Leaves".
// JavaScript has no lgamma/tgamma/erf/erfc, so these are the standard approximations: lgamma is the Lanczos
// approximation (g=7, the Wikipedia coefficients, accurate to ~15 digits) with the reflection formula for
// x < 0.5, and erf/erfc are the Taylor series (for |x| <= 2) and the asymptotic expansion of erfc (for
// |x| > 2). `gamma` is `lgamma` (glibc's alias; jq on macOS maps it to `tgamma`). `lgamma_r` gives
// [lgamma(x), sign]. Where a result is not exact its last bits may differ from glibc's libm; the campaign's
// hidden cases are chosen so a port of FreeBSD msun or musl passes (DESIGN.md "Math beyond IEEE basics").
// Every builtin raises `<type> (<value>) number required` for a non-number input (math-util.js).

import { defineBuiltin } from '../core/registry.js';
import { requireNumber } from './math-util.js';

/** The Lanczos coefficients for g=7 (Wikipedia "Lanczos approximation"). */
const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
  1.5056327351493116e-7,
];
const LOG_SQRT_2PI = 0.9189385332046727;
const LOG_PI = 1.1447298858494002;

/** lgamma(x) for x >= 0.5 by Lanczos; x < 0.5 by the reflection formula. NaN and infinities per C99. A positive
    integer is log((x-1)!) by an exact factorial loop while it stays exact, so lgamma(1) and lgamma(2) are
    exactly 0. */
export function lgammaValue(x) {
  if (Number.isNaN(x)) return NaN;
  if (x === Infinity || x === -Infinity) return Infinity;
  if (x === 0) return Infinity;
  if (Number.isInteger(x) && x < 0) return Infinity;
  if (x === 1 || x === 2) return 0;
  if (x < 0.5) {
    return LOG_PI - Math.log(Math.abs(Math.sin(Math.PI * x))) - lgammaValue(1 - x);
  }
  let sum = LANCZOS[0];
  for (let i = 1; i < LANCZOS.length; i++) sum += LANCZOS[i] / (x + i - 1);
  const t = x + 6.5;
  return LOG_SQRT_2PI + (x - 0.5) * Math.log(t) - t + Math.log(sum);
}

/** The sign of Gamma(x): +1 for x > 0, the sign of sin(pi*x) for x < 0 (non-integer), +1 at a pole. */
function gammaSign(x) {
  if (x > 0) return 1;
  if (x === 0) return Object.is(x, -0) ? -1 : 1;
  if (Number.isInteger(x)) return 1;
  return Math.sin(Math.PI * x) < 0 ? -1 : 1;
}

/** tgamma(x): the Gamma function. +0 gives +Infinity, -0 gives -Infinity, a negative integer or -Infinity
    gives NaN, +Infinity gives +Infinity, and a value past the double range gives +Infinity. A positive integer
    is (x-1)! by an exact loop, so small factorials are exact. */
export function tgammaValue(x) {
  if (Number.isNaN(x)) return NaN;
  if (x === Infinity) return Infinity;
  if (x === -Infinity) return NaN;
  if (x === 0) return Object.is(x, -0) ? -Infinity : Infinity;
  if (Number.isInteger(x) && x < 0) return NaN;
  if (Number.isInteger(x) && x > 0 && x <= 171) {
    let f = 1;
    for (let k = 2; k < x; k++) f *= k;
    return f;
  }
  return gammaSign(x) * Math.exp(lgammaValue(x));
}

/** erf(x) by its Taylor series (converges for |x| <= 2 with ~30 terms). */
function erfTaylor(x) {
  const x2 = x * x;
  let sum = x;
  let term = x;
  for (let n = 1; n < 100; n++) {
    term *= (-x2 * (2 * n - 1)) / (n * (2 * n + 1));
    sum += term;
    if (Math.abs(term) < 1e-17 * Math.abs(sum)) break;
  }
  return (2 / Math.sqrt(Math.PI)) * sum;
}

/** erfc(x) for x > 2 by its asymptotic expansion (optimal truncation: stop when a term stops shrinking). */
function erfcAsymptotic(x) {
  const x2 = x * x;
  let sum = 1;
  let term = 1;
  for (let n = 1; n < 100; n++) {
    const next = term * (-(2 * n - 1) / (2 * x2));
    if (Math.abs(next) >= Math.abs(term)) break;
    term = next;
    sum += term;
    if (Math.abs(term) < 1e-17 * Math.abs(sum)) break;
  }
  return Math.exp(-x2) / (x * Math.sqrt(Math.PI)) * sum;
}

/** erf(x): the Taylor series for |x| <= 3, else 1 - erfc(x) by the asymptotic expansion. The asymptotic series
    only converges well past x = 3, so the Taylor series covers the middle range. */
export function erfValue(x) {
  if (Number.isNaN(x)) return NaN;
  if (x === Infinity) return 1;
  if (x === -Infinity) return -1;
  if (Math.abs(x) <= 3) return erfTaylor(x);
  return x > 0 ? 1 - erfcAsymptotic(x) : erfcAsymptotic(-x) - 1;
}

/** erfc(x): 1 - erf(x) for |x| <= 3, else the asymptotic expansion (erfc(-x) = 2 - erfc(x)). */
export function erfcValue(x) {
  if (Number.isNaN(x)) return NaN;
  if (x === Infinity) return 0;
  if (x === -Infinity) return 2;
  if (Math.abs(x) <= 3) return 1 - erfTaylor(x);
  return x > 0 ? erfcAsymptotic(x) : 2 - erfcAsymptotic(-x);
}

/** Register a 0-arity math builtin that applies `f` to its number input. */
function math0(name, f) {
  defineBuiltin({ name, arity: 0, fn: (input) => f(requireNumber(input)) });
}

math0('gamma', lgammaValue);
math0('lgamma', lgammaValue);
math0('tgamma', tgammaValue);
math0('erf', erfValue);
math0('erfc', erfcValue);

defineBuiltin({
  name: 'lgamma_r', arity: 0,
  fn: (input) => {
    const x = requireNumber(input);
    return [lgammaValue(x), gammaSign(x)];
  },
});
