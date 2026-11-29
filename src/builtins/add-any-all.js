// L33-add-any-all: the builtins add, add(f), any, any(c), any(g; c), all, all(c) and all(g; c). Its row is in
// DESIGN.md "Leaves".

import { evaluate } from '../core/eval.js';
import { defineBuiltin } from '../core/registry.js';
import { truthy } from '../core/value.js';
import { add } from '../eval/additive.js';
import { entriesOf } from '../eval/iterate.js';

/** The `+` fold of `values`, starting at null (so an empty fold is null). */
function addAll(values) {
  let acc = null;
  for (const value of values) acc = add(acc, value);
  return acc;
}

defineBuiltin({
  name: 'add',
  arity: 0,
  gen: function* (input) {
    yield addAll(entriesOf(input).map(([, value]) => value));
  },
});

defineBuiltin({
  name: 'add',
  arity: 1,
  gen: function* (input, [closure]) {
    const values = [];
    for (const value of evaluate(closure.node, input, closure.env)) values.push(value);
    yield addAll(values);
  },
});

const IDENTITY = { kind: 'Identity' };

// any/all over the generator's outputs: the first output of the test that decides the answer ends it, so a later
// output (an error, say) is never pulled. `wantAny` true is any (a truthy test ends it true), false is all.
function* anyAll(input, genClosure, testClosure, wantAny) {
  for (const value of evaluate(genClosure.node, input, genClosure.env)) {
    for (const out of evaluate(testClosure.node, value, testClosure.env)) {
      if (truthy(out) === wantAny) {
        yield wantAny;
        return;
      }
    }
  }
  yield !wantAny;
}

// any/all over the input's own elements (arrays give elements, objects give values, anything else errors): the
// generator is the input's iteration and the test is the argument, or the identity for the 0-arity form.
function* anyAllEntries(input, testClosure, wantAny) {
  for (const [, value] of entriesOf(input)) {
    for (const out of evaluate(testClosure.node, value, testClosure.env)) {
      if (truthy(out) === wantAny) {
        yield wantAny;
        return;
      }
    }
  }
  yield !wantAny;
}

defineBuiltin({
  name: 'any',
  arity: 0,
  gen: function* (input, _args, env) {
    yield* anyAllEntries(input, { node: IDENTITY, env }, true);
  },
});

defineBuiltin({
  name: 'any',
  arity: 1,
  gen: function* (input, [test]) {
    yield* anyAllEntries(input, test, true);
  },
});

defineBuiltin({
  name: 'any',
  arity: 2,
  gen: function* (input, [gen, test]) {
    yield* anyAll(input, gen, test, true);
  },
});

defineBuiltin({
  name: 'all',
  arity: 0,
  gen: function* (input, _args, env) {
    yield* anyAllEntries(input, { node: IDENTITY, env }, false);
  },
});

defineBuiltin({
  name: 'all',
  arity: 1,
  gen: function* (input, [test]) {
    yield* anyAllEntries(input, test, false);
  },
});

defineBuiltin({
  name: 'all',
  arity: 2,
  gen: function* (input, [gen, test]) {
    yield* anyAll(input, gen, test, false);
  },
});
