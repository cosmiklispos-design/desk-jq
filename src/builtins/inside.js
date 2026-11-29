// L45-inside (claim group G04-contains): the builtin inside(b). Its row is in DESIGN.md "Leaves".
//
// builtin.jq: `def inside(xs):. as $x | xs | contains($x);` — inside(b) is contains(b) with the arguments turned
// round, so the input is contained in each output of b in turn.

import { evaluate } from '../core/eval.js';
import { defineBuiltin } from '../core/registry.js';
import { containsValue } from './contains.js';

defineBuiltin({
  name: 'inside',
  arity: 1,
  gen: function* (input, [b]) {
    for (const x of evaluate(b.node, input, b.env)) yield containsValue(x, input);
  },
});
