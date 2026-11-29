// L64-math-rounding: the builtins floor, ceil, round, trunc, rint, nearbyint, fabs, sqrt, cbrt and abs. Its row
// is in DESIGN.md "Leaves".
//
// Every builtin but abs raises `<type> (<value>) number required` for a first argument that is not a number.
// round rounds half away from zero (not JavaScript's Math.round, which rounds half toward +Infinity); rint and
// nearbyint round half to even. abs is `if . < 0 then -. else . end`: it keeps -0 and every value that does not
// sort below 0 (so abs("abc") is "abc"), and raises `<type> (<value>) cannot be negated` for null and booleans,
// which do sort below 0.

import { defineBuiltin } from '../core/registry.js';
import { compare } from '../eval/compare.js';
import { negate } from '../eval/additive.js';
import { requireNumber, roundHalfEven } from './math-util.js';

/** Round half away from zero. */
function roundHalfAway(x) {
  if (!Number.isFinite(x)) return x;
  return Math.sign(x) * Math.round(Math.abs(x));
}

defineBuiltin({ name: 'floor', arity: 0, fn: (input) => Math.floor(requireNumber(input)) });
defineBuiltin({ name: 'ceil', arity: 0, fn: (input) => Math.ceil(requireNumber(input)) });
defineBuiltin({ name: 'round', arity: 0, fn: (input) => roundHalfAway(requireNumber(input)) });
defineBuiltin({ name: 'trunc', arity: 0, fn: (input) => Math.trunc(requireNumber(input)) });
defineBuiltin({ name: 'rint', arity: 0, fn: (input) => roundHalfEven(requireNumber(input)) });
defineBuiltin({ name: 'nearbyint', arity: 0, fn: (input) => roundHalfEven(requireNumber(input)) });
defineBuiltin({ name: 'fabs', arity: 0, fn: (input) => Math.abs(requireNumber(input)) });
defineBuiltin({ name: 'sqrt', arity: 0, fn: (input) => Math.sqrt(requireNumber(input)) });
defineBuiltin({ name: 'cbrt', arity: 0, fn: (input) => Math.cbrt(requireNumber(input)) });

defineBuiltin({
  name: 'abs',
  arity: 0,
  fn: (input) => (compare(input, 0) < 0 ? negate(input) : input),
});
