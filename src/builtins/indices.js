// L46-indices (claim group G05-indices): the builtin indices(i), code point offsets on strings, positions on arrays.
// Its row is in DESIGN.md "Leaves".
//
// builtin.jq: `if type == "array" and ($i|type) == "array" then .[$i] elif type == "array" then .[[$i]] elif
// type == "string" and ($i|type) == "string" then _strindices($i) else .[$i] end`. The array cases are the
// landed `.[e]`: an array key is the subarray search (overlapping, advance by one), a wrapped needle the element
// search. The string case is jq's C _strindices, reimplemented here: every code point offset where the needle
// starts, overlapping, an empty needle giving none. Anything else is a plain index, so an object haystack yields
// its value at the key (or null) and a boolean or a string with a non-string needle raises the index error.
// indicesValue is exported for index and rindex (L47), which are defined through indices.

import { defineBuiltin } from '../core/registry.js';
import { indexValue } from '../eval/access.js';

/** Every code point offset of `needle` in `hay`, overlapping, an empty needle giving none. */
function strIndices(hay, needle) {
  if (needle.length === 0) return [];
  const h = Array.from(hay);
  const n = Array.from(needle);
  const out = [];
  for (let i = 0; i + n.length <= h.length; i += 1) {
    let match = true;
    for (let j = 0; j < n.length; j += 1) {
      if (h[i + j] !== n[j]) {
        match = false;
        break;
      }
    }
    if (match) out.push(i);
  }
  return out;
}

/** The indices of `needle` in `hay`, by builtin.jq's definition of indices. */
export function indicesValue(hay, needle) {
  if (Array.isArray(hay) && Array.isArray(needle)) return indexValue(hay, needle);
  if (Array.isArray(hay)) return indexValue(hay, [needle]);
  if (typeof hay === 'string' && typeof needle === 'string') return strIndices(hay, needle);
  return indexValue(hay, needle);
}

defineBuiltin({
  name: 'indices',
  arity: 1,
  fn: (input, needle) => indicesValue(input, needle),
});
