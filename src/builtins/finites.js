// L63-finites (claim group G07-ieee): the builtins isfinite, finites and normals. Its row is in DESIGN.md
// "Leaves".
//
// isfinite is `type == "number" and (isinfinite | not)`, so isfinite(nan) is true; finites and normals are
// select(isfinite) and select(isnormal), yielding the input when the predicate holds and nothing otherwise.

import { defineBuiltin } from '../core/registry.js';

/** Is `input` a number that is not infinite (nan counts as finite here)? */
function isFiniteValue(input) {
  return typeof input === 'number' && input !== Infinity && input !== -Infinity;
}

/** Is `input` a normal number (not zero, subnormal, infinite or nan)? */
function isNormalValue(input) {
  return (
    typeof input === 'number' && input !== 0 && Number.isFinite(input) && Math.abs(input) >= 2 ** -1022
  );
}

defineBuiltin({ name: 'isfinite', arity: 0, fn: isFiniteValue });

defineBuiltin({
  name: 'finites',
  arity: 0,
  gen: function* (input, _closures, _env) {
    if (isFiniteValue(input)) yield input;
  },
});

defineBuiltin({
  name: 'normals',
  arity: 0,
  gen: function* (input, _closures, _env) {
    if (isNormalValue(input)) yield input;
  },
});
