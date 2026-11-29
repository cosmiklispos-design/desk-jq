// L44-contains (claim group G04-contains): the builtin contains(b), substring on strings and recursive on arrays and
// objects. Its row is in DESIGN.md "Leaves".
//
// jq's containment (builtin.c jv_contains): two values of different kinds cannot have their containment checked;
// a string contains another when it holds it as a substring; a number, boolean or null contains another when it
// equals it; an array contains another when every element of the needle is contained in some element of the
// haystack; an object contains another when every key of the needle is in the haystack and its value contains the
// needle's. The depth guard throws "Containment check too deep" past jq's limit (the public examples hold it at
// 10001 levels). containsValue is exported for inside (L45), which is contains turned round.

import { JqError } from '../core/errors.js';
import { typeError2 } from '../core/messages.js';
import { defineBuiltin } from '../core/registry.js';
import { hasKey, typeOf } from '../core/value.js';
import { equals } from '../eval/compare.js';

const MAX_DEPTH = 10000;

/** Whether `hay` contains `needle`, recursing at `depth` (0 at the top). */
export function containsValue(hay, needle, depth = 0) {
  if (depth > MAX_DEPTH) throw new JqError('Containment check too deep');
  if (typeOf(hay) !== typeOf(needle)) {
    throw typeError2(hay, needle, 'cannot have their containment checked');
  }
  if (typeof hay === 'string') return hay.includes(needle);
  if (typeof hay === 'number' || typeof hay === 'boolean' || hay === null) return equals(hay, needle);
  if (Array.isArray(hay)) {
    return needle.every((n) => hay.some((h) => containsValue(h, n, depth + 1)));
  }
  return Object.keys(needle).every(
    (key) => hasKey(hay, key) && containsValue(hay[key], needle[key], depth + 1),
  );
}

defineBuiltin({
  name: 'contains',
  arity: 1,
  fn: (input, needle) => containsValue(input, needle),
});
