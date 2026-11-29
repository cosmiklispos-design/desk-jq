// L22-foreach: `foreach SOURCE as $x (INIT; UPDATE)` and `foreach SOURCE as $x (INIT; UPDATE; EXTRACT)` (DESIGN.md
// "Leaves"). The loop is reduce's with its intermediate states kept: the state starts as each output of INIT, each
// INIT output running SOURCE on the input again (unlike reduce, whose later INIT outputs run SOURCE on null —
// L22-foreach.ex5), and for each item of SOURCE the UPDATE runs on the state with the pattern bound; each output of
// EXTRACT of it, EXTRACT seeing the pattern's bindings — and the last output becomes the next state; an UPDATE with
// no output emits nothing and the next item's state is null (jq's LOADVN). An error in INIT, SOURCE, UPDATE or
// EXTRACT propagates, as jq's does. Path mode is L27-paths-control's; this leaf is value mode only.

import { BINDING_POWER } from '../core/syntax.js';
import { evaluate } from '../core/eval.js';
import { bindPatterns } from '../core/patterns.js';
import { defineNode, defineSyntax } from '../core/registry.js';
import { parseBinder } from './variables.js';

function* runBody(node, init, input, env) {
  let state = init;
  for (const item of evaluate(node.source, input, env)) {
    yield* bindPatterns(node.patterns, item, env, function* (bound) {
      const prev = state;
      state = null;
      for (const out of evaluate(node.update, prev, bound)) {
        state = out;
        if (node.extract === null) yield out;
        else yield* evaluate(node.extract, out, bound);
      }
    });
  }
}

defineSyntax('prefix', 'foreach', (p) => {
  const source = p.parseExpr(BINDING_POWER.as.bp);
  p.expect('as');
  const { patterns, scope } = parseBinder(p);
  p.expect('(');
  const init = p.parseQuery();
  p.expect(';');
  const update = p.withScope(scope, () => p.parseQuery());
  let extract = null;
  if (p.accept(';')) extract = p.withScope(scope, () => p.parseQuery());
  p.expect(')');
  return { kind: 'Foreach', source, patterns, init, update, extract };
});

defineNode('Foreach', function* foreach(node, input, env) {
  // Unlike reduce (whose later INIT outputs run SOURCE on null), each INIT output of foreach runs SOURCE on the
  // input again: `foreach .[] as $x (0, 1; . + $x)` on `[1,2]` gives 1, 3, 2, 4 (L22-foreach.ex5).
  for (const init of evaluate(node.init, input, env)) yield* runBody(node, init, input, env);
});
