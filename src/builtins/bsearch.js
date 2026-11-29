// L61-bsearch: the builtin bsearch. Its row is in DESIGN.md "Leaves".
//
// jq's binary search: low 0, high the length, exclusive, the midpoint `floor((low + high) / 2)`, and the FIRST
// equal element found is returned (so on [1,2,2,3] bsearch(2) is 2, the midpoint, not the leftmost 1). A miss
// returns `-(insertion point) - 1`, where the insertion point is the low the search ends on. The comparison is
// jq's total order, so a needle of any type searches an array of any type. A non-array input raises
// `<type> (<value>) cannot be searched from`.

import { defineBuiltin } from '../core/registry.js';
import { describe } from '../core/messages.js';
import { JqError } from '../core/errors.js';
import { compare } from '../eval/compare.js';

defineBuiltin({
  name: 'bsearch',
  arity: 1,
  fn: (input, needle) => {
    if (!Array.isArray(input)) throw new JqError(`${describe(input)} cannot be searched from`);
    let low = 0;
    let high = input.length;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      const cmp = compare(needle, input[mid]);
      if (cmp === 0) return mid;
      if (cmp < 0) high = mid;
      else low = mid + 1;
    }
    return -low - 1;
  },
});
