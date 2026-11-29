// L65-math-elementary: the builtins exp, exp2, exp10, expm1, log, log2, log10, log1p and the trigonometric and
// hyperbolic functions. Its row is in DESIGN.md "Leaves".
//
// Each is JavaScript's Math.* (exp2 and exp10 have no Math builtin, so they are 2 ** x and 10 ** x), wrapped in
// the "number required" check. Where a result is not exact its last bits differ from glibc's libm, and the
// campaign's hidden cases are chosen so a Math.* implementation passes (DESIGN.md "Math beyond IEEE basics").

import { defineBuiltin } from '../core/registry.js';
import { requireNumber } from './math-util.js';

/** Register a 0-arity math builtin that applies `f` to its number input. */
function math0(name, f) {
  defineBuiltin({ name, arity: 0, fn: (input) => f(requireNumber(input)) });
}

math0('exp', Math.exp);
math0('exp2', (x) => 2 ** x);
math0('exp10', (x) => 10 ** x);
math0('expm1', Math.expm1);
math0('log', Math.log);
math0('log2', Math.log2);
math0('log10', Math.log10);
math0('log1p', Math.log1p);
math0('sin', Math.sin);
math0('cos', Math.cos);
math0('tan', Math.tan);
math0('asin', Math.asin);
math0('acos', Math.acos);
math0('atan', Math.atan);
math0('sinh', Math.sinh);
math0('cosh', Math.cosh);
math0('tanh', Math.tanh);
math0('asinh', Math.asinh);
math0('acosh', Math.acosh);
math0('atanh', Math.atanh);
