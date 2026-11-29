// L32-recurse: recursive descent, `..`, recurse, recurse(f) and recurse(f; cond), in path mode too. Its row is in
// DESIGN.md "Leaves".
//
// builtin.jq: `def recurse(f): def r: ., (f | r); r;` `def recurse(f; cond): def r: ., (f | select(cond) | r);
// r;` `def recurse: recurse(.[]?);` There is no null filter in jq-1.8.2: recurse(f) recurses on EVERY output of
// f. In path mode recurse yields the input's pair, then the pairs f yields, each recursed into; recurse(f; cond)
// keeps a pair only where cond is truthy on its value (select, once per truthy output). `..` is recurse/0 as a
// Call node, so path mode and updates through it come free.

import { defineBuiltin, defineSyntax } from '../core/registry.js';
import { evaluate, evaluatePaths } from '../core/eval.js';
import { entriesOf } from '../eval/iterate.js';
import { isObject, truthy } from '../core/value.js';

/** Is `value` a container recurse descends into? */
function isContainer(value) {
  return Array.isArray(value) || isObject(value);
}

/** recurse/0 in value mode: the input, then every descendant, pre-order. */
function* recurseValue0(value) {
  yield value;
  if (!isContainer(value)) return;
  for (const [, child] of entriesOf(value)) yield* recurseValue0(child);
}

/** recurse(f) in value mode: the input, then f's outputs, each recursed into. */
function* recurseValue1(value, closure) {
  yield value;
  for (const out of evaluate(closure.node, value, closure.env)) yield* recurseValue1(out, closure);
}

/** recurse(f; cond) in value mode: the input, then f's outputs where cond is truthy, each recursed into. */
function* recurseValue2(value, fClosure, condClosure) {
  yield value;
  for (const out of evaluate(fClosure.node, value, fClosure.env)) {
    for (const c of evaluate(condClosure.node, out, condClosure.env)) {
      if (truthy(c)) yield* recurseValue2(out, fClosure, condClosure);
    }
  }
}

/** recurse/0 in path mode: the input's pair, then every descendant's pair, pre-order. */
function* recursePaths0(pv) {
  yield pv;
  if (!isContainer(pv.value)) return;
  for (const [key, child] of entriesOf(pv.value)) {
    yield* recursePaths0({ path: [...pv.path, key], value: child });
  }
}

/** recurse(f) in path mode: the input's pair, then f's pairs, each recursed into. */
function* recursePaths1(pv, closure) {
  yield pv;
  for (const next of evaluatePaths(closure.node, pv, closure.env)) yield* recursePaths1(next, closure);
}

/** recurse(f; cond) in path mode: the input's pair, then f's pairs where cond is truthy, each recursed into. */
function* recursePaths2(pv, fClosure, condClosure) {
  yield pv;
  for (const next of evaluatePaths(fClosure.node, pv, fClosure.env)) {
    for (const c of evaluate(condClosure.node, next.value, condClosure.env)) {
      if (truthy(c)) yield* recursePaths2(next, fClosure, condClosure);
    }
  }
}

defineSyntax('prefix', '..', () => ({ kind: 'Call', name: 'recurse', args: [] }));

defineBuiltin({
  name: 'recurse',
  arity: 0,
  gen: function* (input, _closures, _env) {
    yield* recurseValue0(input);
  },
  paths: function* (pv, _closures, _env) {
    yield* recursePaths0(pv);
  },
});

defineBuiltin({
  name: 'recurse',
  arity: 1,
  gen: function* (input, closures, _env) {
    yield* recurseValue1(input, closures[0]);
  },
  paths: function* (pv, closures, _env) {
    yield* recursePaths1(pv, closures[0]);
  },
});

defineBuiltin({
  name: 'recurse',
  arity: 2,
  gen: function* (input, closures, _env) {
    yield* recurseValue2(input, closures[0], closures[1]);
  },
  paths: function* (pv, closures, _env) {
    yield* recursePaths2(pv, closures[0], closures[1]);
  },
});
