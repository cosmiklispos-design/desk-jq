// L29-update: update-assignment `a |= f` (the update's first output only; an empty update deletes, see DESIGN.md
// "Path mode") and the builtin map_values(f) (DESIGN.md "Leaves"). The paths of `a` are collected up front; each is
// then updated in turn, on the value the evolving copy holds there — so `(.a, .a) |= .+1` gives 3, and
// `(.a, .a.b) |= 1` raises, since the second set indexes the 1 the first set wrote. Only the first output of `f`
// is taken, `f` run no further; a path where `f` has no output is deleted, every such path together at the end.
// map_values(f) is `.[] |= f`.

import { evaluate } from '../core/eval.js';
import { defineBuiltin, defineNode, defineSyntax } from '../core/registry.js';
import { getPath, pathsOf } from './paths.js';
import { deletePaths, setPath } from './setpath.js';

/**
 * The result of updating `input` at every path of `leftNode`: `update(current)` yields the new value there (its
 * first output is taken) or nothing, in which case the path is deleted at the end. Shared with L31-update-ops.
 */
export function updateWith(input, leftNode, env, update) {
  const paths = [...pathsOf(leftNode, input, env)];
  let result = input;
  const toDelete = [];
  for (const path of paths) {
    const it = update(getPath(result, path))[Symbol.iterator]();
    const step = it.next();
    if (step.done) toDelete.push(path);
    else result = setPath(result, path, step.value);
  }
  if (toDelete.length > 0) result = deletePaths(result, toDelete);
  return result;
}

defineSyntax('infix', '|=', (p, left, token) => ({ kind: 'Update', left, right: p.parseRight(token) }));

defineNode('Update', function* update(node, input, env) {
  yield updateWith(input, node.left, env, (current) => evaluate(node.right, current, env));
});

const ITERATE = { kind: 'Iterate', target: { kind: 'Identity' } };

defineBuiltin({
  name: 'map_values',
  arity: 1,
  gen: function* mapValuesGen(input, args, env) {
    yield updateWith(input, ITERATE, env, (current) => evaluate(args[0].node, current, args[0].env));
  },
});
