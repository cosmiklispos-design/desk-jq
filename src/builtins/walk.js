// L56-walk: the builtin walk. Its row is in DESIGN.md "Leaves".
//
// builtin.jq: `def walk(f): def w: if type == "object" then map_values(w) elif type == "array" then map(w) else .
// end | f; w;` Children are walked first and f is applied to the result. An object child is updated with
// `map_values(w)` (`.[] |= w`): only the FIRST output of w is kept for a key, and a key whose w has no output
// is DELETED, not set to null. An array child is updated with `map(w)`, which keeps EVERY output of w for an
// element. A scalar is left as it is, and then f runs on the walked value, all its outputs kept.

import { defineBuiltin } from '../core/registry.js';
import { evaluate } from '../core/eval.js';
import { isObject, newObject } from '../core/value.js';

/** jq's w: walk the children of `value`, then run f on the walked value. */
function* walkNode(value, closure) {
  let walked;
  if (isObject(value)) {
    walked = newObject();
    for (const key of Object.keys(value)) {
      const first = walkNode(value[key], closure).next();
      if (!first.done) walked[key] = first.value;
    }
  } else if (Array.isArray(value)) {
    walked = [];
    for (const el of value) walked.push(...walkNode(el, closure));
  } else {
    walked = value;
  }
  yield* evaluate(closure.node, walked, closure.env);
}

defineBuiltin({
  name: 'walk',
  arity: 1,
  gen: function* (_input, closures, _env) {
    yield* walkNode(_input, closures[0]);
  },
});
