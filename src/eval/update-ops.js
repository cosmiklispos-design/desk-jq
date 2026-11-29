// L31-update-ops: arithmetic update-assignment `+=`, `-=`, `*=`, `/=`, `%=` and `//=` (DESIGN.md "Leaves"). Each is
// its plain assignment run as an update: `a OP= b` evaluates `b` on the input, and for each output of `b` updates
// every path of `a` to `current OP output` — the operator is the one the Binary node uses, and `//=` is the
// alternative on values (the current value unless it is false or null). The update itself is L29-update's, so
// `(.a, .a) += 1` gives 3.

import { evaluate } from '../core/eval.js';
import { operatorOf } from '../core/registry.js';
import { defineNode, defineSyntax } from '../core/registry.js';
import { updateWith } from './update.js';

// The value of `current OP rhs`: the Binary operator, or the alternative for `//=`.
function applyOp(op, current, rhs) {
  if (op === '//=') return current !== false && current !== null ? current : rhs;
  return operatorOf(op.slice(0, -1))(current, rhs);
}

for (const op of ['+=', '-=', '*=', '/=', '%=', '//=']) {
  defineSyntax('infix', op, (p, left, token) => ({ kind: 'UpdateOp', op: token.value, left, right: p.parseRight(token) }));
}

defineNode('UpdateOp', function* updateOp(node, input, env) {
  for (const rhs of evaluate(node.right, input, env)) {
    yield updateWith(input, node.left, env, (current) => [applyOp(node.op, current, rhs)]);
  }
});
