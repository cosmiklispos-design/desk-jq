// L55-flatten-reverse: the builtins flatten, flatten(depth) and reverse. Its row is in DESIGN.md "Leaves".
//
// builtin.jq: `def _flatten($x): reduce .[] as $i ([]; if $i | type == "array" and $x != 0 then . + ($i |
// _flatten($x-1)) else . + [$i] end);` `def flatten($x): if $x < 0 then error("flatten depth must not be
// negative") else _flatten($x) end;` `def flatten: _flatten(-1);` The depth test is `$x != 0`, not `$x > 0`,
// so a fractional depth never reaches 0 and flattens fully, and a negative depth (as flatten/0 passes) does the
// same; the `< 0` check is jq's comparison, so null and the booleans (which sort below numbers) raise the
// negative-depth error while a string passes it and fails at `$x - 1`. reverse is jq's definition verbatim,
// `[.[length - 1 - range(0;length)]]`, so its errors are the length and index errors of the landed builtins.

import { defineBuiltin } from '../core/registry.js';
import { subtract } from '../eval/additive.js';
import { compare, equals } from '../eval/compare.js';
import { entriesOf } from '../eval/iterate.js';
import { JqError } from '../core/errors.js';

/** jq's _flatten: the elements of `value` flattened while the depth is not exactly 0. */
function flattenRec(depth, value) {
  const out = [];
  for (const [, el] of entriesOf(value)) {
    if (Array.isArray(el) && !equals(depth, 0)) {
      out.push(...flattenRec(subtract(depth, 1), el));
    } else {
      out.push(el);
    }
  }
  return out;
}

defineBuiltin({
  name: 'flatten',
  arity: 0,
  fn: (input) => flattenRec(-1, input),
});

defineBuiltin({
  name: 'flatten',
  arity: 1,
  fn: (input, depth) => {
    if (compare(depth, 0) < 0) throw new JqError('flatten depth must not be negative');
    return flattenRec(depth, input);
  },
});

defineBuiltin({
  name: 'reverse',
  arity: 0,
  body: '[.[length - 1 - range(0;length)]]',
});
