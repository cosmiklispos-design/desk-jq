// L23-label-break: `label $name | Q` and `break $name` (DESIGN.md "Leaves" and "Errors"). A break is the Break
// signal (core/errors.js), not an Error: `break $name` throws it with the unique id the enclosing label bound, and
// the label catches only a break carrying its own id, then yields nothing more. The id counts the labels the run has
// entered, across inputs too, so only the run's first label gives 0 (the number itself is only observable through a
// `try` between a break and its label, which no case holds). A `break` with no enclosing label of its name is a
// JqCompileError, raised before any output. A `try` or a postfix `?` between a break and its label lets the break
// through (try.js catches JqError only). Path mode is L27-paths-control's; this leaf is value mode only.

import { Break, JqCompileError } from '../core/errors.js';
import { evaluate } from '../core/eval.js';
import { defineNode, defineSyntax } from '../core/registry.js';

// The labels the run has entered, across inputs too.
let entered = 0;

function parseLabel(p) {
  const token = p.next();
  if (token.type !== 'binding') p.fail(`expected a label name, not ${token.type}`);
  p.expect('|');
  const body = p.withScope(p.scope.withLabel(token.value, true), () => p.parseQuery());
  return { kind: 'Label', name: token.value, body };
}

function parseBreak(p) {
  const token = p.next();
  if (token.type !== 'binding') p.fail(`expected a label name, not ${token.type}`);
  if (p.scope.getLabel(token.value) === undefined) {
    throw new JqCompileError(`break $${token.value} has no enclosing label`);
  }
  return { kind: 'Break', name: token.value };
}

defineSyntax('statement', 'label', parseLabel);
defineSyntax('prefix', 'break', parseBreak);

defineNode('Label', function* label(node, input, env) {
  const id = entered++;
  try {
    yield* evaluate(node.body, input, env.withLabel(node.name, id));
  } catch (err) {
    if (err instanceof Break && err.label === id) return;
    throw err;
  }
});

defineNode('Break', (node, _input, env) => {
  const id = env.getLabel(node.name);
  if (id === undefined) throw new JqCompileError(`break $${node.name} has no enclosing label`);
  throw new Break(id);
});
