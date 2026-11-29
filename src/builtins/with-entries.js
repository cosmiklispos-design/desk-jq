// L39-with-entries (claim group G02-entries): the builtin with_entries(f). Its row is in DESIGN.md "Leaves".
//
// builtin.jq defines it through to_entries and from_entries: `to_entries | map(f) | from_entries`. map(f)
// collects every output of f on each entry into the array from_entries then merges, so f may return several
// entries per entry (or none, which drops it). Implemented natively on the shared helpers of L38.

import { evaluate } from '../core/eval.js';
import { defineBuiltin } from '../core/registry.js';
import { fromEntriesValue, toEntriesValue } from './entries.js';

defineBuiltin({
  name: 'with_entries',
  arity: 1,
  gen: function* (input, [f]) {
    const mapped = [];
    for (const entry of toEntriesValue(input)) {
      for (const out of evaluate(f.node, entry, f.env)) mapped.push(out);
    }
    yield fromEntriesValue(mapped);
  },
});
