// L36-first-last: the builtins first, first(f), last, last(f), nth(n), nth(n; f) and isempty(f), in path mode too.
// Its row is in DESIGN.md "Leaves".
//
// The 0/1-arity forms are jq's own definitions (builtin.jq): first is .[0], last is .[-1] and nth(n) is .[n], so
// they are jq-source builtins and their path mode is the Index's. The generator forms are native: first takes the
// first output, last the last, nth counts down from the index plus one (so a fractional index rounds up, and a
// non-number index raises the `+` operator's error), isempty answers whether the generator has no output at all.
// In path mode first and nth keep the pair they take (a pair that is no path raises). last keeps a path only when
// its output is the input: then it is the input's path (jq's gen_last_1 loads the last output once f has
// backtracked to the input's path), else it raises with the last value. isempty is first((f | false), true): its
// false keeps the path of f's first output when the value there is false, and its true the input's path when the
// input is true.

import { evaluate, evaluatePaths } from '../core/eval.js';
import { dumpTrunc } from '../core/dump.js';
import { JqError } from '../core/errors.js';
import { defineBuiltin } from '../core/registry.js';
import { identical } from '../core/value.js';
import { add } from '../eval/additive.js';

defineBuiltin({ name: 'first', arity: 0, body: '.[0]' });
defineBuiltin({ name: 'last', arity: 0, body: '.[-1]' });
defineBuiltin({ name: 'nth', arity: 1, params: ['n'], body: '.[n]' });

/** The "Invalid path expression with result ..." error of a pair that is no path. */
function noPath(value) {
  return new JqError(`Invalid path expression with result ${dumpTrunc(value)}`);
}

defineBuiltin({
  name: 'first',
  arity: 1,
  gen: function* (input, [closure]) {
    for (const value of evaluate(closure.node, input, closure.env)) {
      yield value;
      return;
    }
  },
  paths: function* (pv, [closure], _env) {
    for (const pair of evaluatePaths(closure.node, pv, closure.env)) {
      if (pair.path === null) throw noPath(pair.value);
      yield pair;
      return;
    }
  },
});

defineBuiltin({
  name: 'last',
  arity: 1,
  gen: function* (input, [closure]) {
    let found = false;
    let last;
    for (const value of evaluate(closure.node, input, closure.env)) {
      found = true;
      last = value;
    }
    if (found) yield last;
  },
  paths: (pv, [closure], _env) => {
    let lastPair = null;
    for (const pair of evaluatePaths(closure.node, pv, closure.env)) lastPair = pair;
    if (lastPair === null) return [];
    if (identical(lastPair.value, pv.value)) return [{ path: pv.path, value: lastPair.value }];
    throw noPath(lastPair.value);
  },
});

defineBuiltin({
  name: 'nth',
  arity: 2,
  gen: function* (input, [indexClosure, genClosure]) {
    for (const index of evaluate(indexClosure.node, input, indexClosure.env)) {
      if (typeof index === 'number' && index < 0) throw new JqError("nth doesn't support negative indices");
      let remaining = add(index, 1);
      for (const value of evaluate(genClosure.node, input, genClosure.env)) {
        remaining -= 1;
        if (remaining <= 0) {
          yield value;
          break;
        }
      }
    }
  },
  paths: function* (pv, [indexClosure, genClosure], _env) {
    for (const index of evaluate(indexClosure.node, pv.value, indexClosure.env)) {
      if (typeof index === 'number' && index < 0) throw new JqError("nth doesn't support negative indices");
      let remaining = add(index, 1);
      for (const pair of evaluatePaths(genClosure.node, pv, genClosure.env)) {
        remaining -= 1;
        if (remaining <= 0) {
          if (pair.path === null) throw noPath(pair.value);
          yield pair;
          break;
        }
      }
    }
  },
});

defineBuiltin({
  name: 'isempty',
  arity: 1,
  gen: function* (input, [closure]) {
    const iterator = evaluate(closure.node, input, closure.env)[Symbol.iterator]();
    yield iterator.next().done;
  },
  paths: function* (pv, [closure], _env) {
    // first((f | false), true): f's first output gives false, with f's path when the value there is false;
    // no output gives true, with the input's path when the input is true.
    for (const pair of evaluatePaths(closure.node, pv, closure.env)) {
      if (identical(pair.value, false)) yield { path: pair.path, value: false };
      else throw noPath(false);
      return;
    }
    if (identical(pv.value, true)) yield { path: pv.path, value: true };
    else throw noPath(true);
  },
});
