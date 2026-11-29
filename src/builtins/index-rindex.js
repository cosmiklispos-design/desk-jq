// L47-index-rindex (claim group G05-indices): the builtins index(i) and rindex(i). Its row is in DESIGN.md "Leaves".
//
// builtin.jq defines them through indices: `index($i): indices($i) | .[0]` and `rindex($i): indices($i) |
// .[-1:][0]`. Composed with the landed `.[e]` and `.[a:b]`, so an object haystack's value is indexed again (a
// number value raises, a missing key gives null) and an empty result gives null.

import { defineBuiltin } from '../core/registry.js';
import { indexValue, sliceValue } from '../eval/access.js';
import { indicesValue } from './indices.js';

defineBuiltin({
  name: 'index',
  arity: 1,
  fn: (input, needle) => indexValue(indicesValue(input, needle), 0),
});

defineBuiltin({
  name: 'rindex',
  arity: 1,
  fn: (input, needle) => indexValue(sliceValue(indicesValue(input, needle), -1, null), 0),
});
