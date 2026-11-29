// L34-range: the builtins range(n), range(a; b) and range(a; b; step). Its row is in DESIGN.md "Leaves".

import { JqError } from '../core/errors.js';
import { evaluate } from '../core/eval.js';
import { defineBuiltin } from '../core/registry.js';

// The values of one range: from, stepping by `by`, while the bound holds; a step of 0 gives none.
function* rangeValues(from, to, by) {
  if (by > 0) {
    for (let x = from; x < to; x += by) yield x;
  } else if (by < 0) {
    for (let x = from; x > to; x += by) yield x;
  }
}

// Every tuple of the argument nodes' outputs, the LAST argument varying fastest: that is range's own order in jq
// (its examples cross (0,3),(0,4),(1,3),(1,4)), unlike argCombos, which crosses the first argument fastest.
function* combosLastFastest(args, input, env) {
  if (args.length === 0) {
    yield [];
    return;
  }
  const [first, ...rest] = args;
  for (const value of evaluate(first.node, input, first.env)) {
    for (const tail of combosLastFastest(rest, input, env)) yield [value, ...tail];
  }
}

// One argCombos tuple's range: every bound must be a number, checked before any value of the tuple.
function* runRange(from, to, by) {
  for (const bound of [from, to, by]) {
    if (typeof bound !== 'number') throw new JqError('Range bounds must be numeric');
  }
  yield* rangeValues(from, to, by);
}

defineBuiltin({
  name: 'range',
  arity: 1,
  gen: function* (input, args, env) {
    for (const [to] of combosLastFastest(args, input, env)) yield* runRange(0, to, 1);
  },
});

defineBuiltin({
  name: 'range',
  arity: 2,
  gen: function* (input, args, env) {
    for (const [from, to] of combosLastFastest(args, input, env)) yield* runRange(from, to, 1);
  },
});

defineBuiltin({
  name: 'range',
  arity: 3,
  gen: function* (input, args, env) {
    for (const [from, to, by] of combosLastFastest(args, input, env)) yield* runRange(from, to, by);
  },
});
