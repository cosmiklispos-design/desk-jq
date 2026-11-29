// L30-assign: plain assignment `a = b`, one whole new value for each output of b (DESIGN.md "Leaves"). The paths
// of `a` are collected up front; for each output of `b` (run on the input), every path is set to it, in order, on
// the evolving copy — so `(.a, .a.b) = 1` raises, since the second set indexes the 1 the first set wrote.

import { evaluate } from '../core/eval.js';
import { defineNode, defineSyntax } from '../core/registry.js';
import { pathsOf } from './paths.js';
import { setPath } from './setpath.js';

defineSyntax('infix', '=', (p, left, token) => ({ kind: 'Assign', left, right: p.parseRight(token) }));

defineNode('Assign', function* assign(node, input, env) {
  const paths = [...pathsOf(node.left, input, env)];
  for (const value of evaluate(node.right, input, env)) {
    let result = input;
    for (const path of paths) result = setPath(result, path, value);
    yield result;
  }
});
