// L35-limit-skip: the builtins limit(n; f) and skip(n; f), in path mode too. Its row is in DESIGN.md "Leaves".
//
// Both take the count first, then the generator, and run the generator once per count output. The count is tested
// with jq's own comparison (builtin.jq: `if $n > 0 then ... elif $n == 0 then empty else error(...)`), NOT a
// numeric check: null, false, true and -0.5 all fail it and raise before the generator runs (jq's total order puts
// null and the booleans below numbers, and -0.5 below 0), while a string count passes it ("a" > 0) and raises the
// `-` operator's error on the first output. A count of 0 for limit runs the generator never; for skip it passes
// everything through. Otherwise the count is spent one per output, through jq's `-`, and limit yields while the
// count is still positive afterwards, skip once it has gone negative — which is why a fractional count rounds up
// for limit and down for skip. In path mode a yielded pair that is no path raises.

import { evaluate, evaluatePaths } from '../core/eval.js';
import { dumpTrunc } from '../core/dump.js';
import { JqError } from '../core/errors.js';
import { defineBuiltin } from '../core/registry.js';
import { subtract } from '../eval/additive.js';
import { compare } from '../eval/compare.js';

/** The negative-count error of limit/skip, raised before the generator runs, by jq's own comparison. */
function checkCount(count, name) {
  if (compare(count, 0) < 0) throw new JqError(`${name} doesn't support negative count`);
}

defineBuiltin({
  name: 'limit',
  arity: 2,
  gen: function* (input, [countClosure, genClosure]) {
    for (const count of evaluate(countClosure.node, input, countClosure.env)) {
      checkCount(count, 'limit');
      if (compare(count, 0) === 0) continue;
      let remaining = count;
      for (const value of evaluate(genClosure.node, input, genClosure.env)) {
        remaining = subtract(remaining, 1);
        yield value;
        if (remaining <= 0) break;
      }
    }
  },
  paths: function* (pv, [countClosure, genClosure], _env) {
    for (const count of evaluate(countClosure.node, pv.value, countClosure.env)) {
      checkCount(count, 'limit');
      if (compare(count, 0) === 0) continue;
      let remaining = count;
      for (const pair of evaluatePaths(genClosure.node, pv, genClosure.env)) {
        remaining = subtract(remaining, 1);
        if (pair.path === null) throw new JqError(`Invalid path expression with result ${dumpTrunc(pair.value)}`);
        yield pair;
        if (remaining <= 0) break;
      }
    }
  },
});

defineBuiltin({
  name: 'skip',
  arity: 2,
  gen: function* (input, [countClosure, genClosure]) {
    for (const count of evaluate(countClosure.node, input, countClosure.env)) {
      checkCount(count, 'skip');
      let remaining = count;
      for (const value of evaluate(genClosure.node, input, genClosure.env)) {
        remaining = subtract(remaining, 1);
        if (remaining < 0) yield value;
      }
    }
  },
  paths: function* (pv, [countClosure, genClosure], _env) {
    for (const count of evaluate(countClosure.node, pv.value, countClosure.env)) {
      checkCount(count, 'skip');
      let remaining = count;
      for (const pair of evaluatePaths(genClosure.node, pv, genClosure.env)) {
        remaining = subtract(remaining, 1);
        if (remaining < 0) {
          if (pair.path === null) throw new JqError(`Invalid path expression with result ${dumpTrunc(pair.value)}`);
          yield pair;
        }
      }
    }
  },
});
