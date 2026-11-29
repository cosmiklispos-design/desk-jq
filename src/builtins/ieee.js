// L62-ieee (claim group G07-ieee): the builtins infinite, nan, isinfinite, isnan and isnormal. Its row is in
// DESIGN.md "Leaves".
//
// infinite and nan are the values Infinity and NaN. isinfinite, isnan and isnormal give false on a value that is
// not a number and never raise; isnormal is false for zero, subnormals, infinite and nan (the smallest normal
// double is 2^-1022).

import { defineBuiltin } from '../core/registry.js';

const NORMAL_MIN = 2 ** -1022;

defineBuiltin({ name: 'infinite', arity: 0, fn: () => Infinity });

defineBuiltin({ name: 'nan', arity: 0, fn: () => NaN });

defineBuiltin({
  name: 'isinfinite',
  arity: 0,
  fn: (input) => input === Infinity || input === -Infinity,
});

defineBuiltin({ name: 'isnan', arity: 0, fn: (input) => Number.isNaN(input) });

defineBuiltin({
  name: 'isnormal',
  arity: 0,
  fn: (input) =>
    typeof input === 'number' && input !== 0 && Number.isFinite(input) && Math.abs(input) >= NORMAL_MIN,
});
