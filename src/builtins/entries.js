// L38-entries (claim group G02-entries): the builtins to_entries and from_entries, with every key spelling
// from_entries accepts. Its row is in DESIGN.md "Leaves".
//
// to_entries is keys_unsorted as [{key, value}] pairs (builtin.jq: `[keys_unsorted[] as $k | {key: $k,
// value: .[$k]}]`), so an array's keys are its indices and a non-object or non-array has no keys. from_entries
// is builtin.jq's `map({(.key // .Key // .name // .Name): (if has("value") then .value else .Value end)}) | add
// | .//={}`: the key is the first of key, Key, name, Name that is not false or null (the `//` alternative), the
// value is .value when the entry has one and .Value otherwise, a key that is not a string raises, and later
// entries win. Both helpers are exported for with_entries (L39), which is defined through them.

import { JqError } from '../core/errors.js';
import { describe, typeError } from '../core/messages.js';
import { defineBuiltin } from '../core/registry.js';
import { hasKey, isObject, newObject } from '../core/value.js';
import { entriesOf } from '../eval/iterate.js';
import { indexValue } from '../eval/access.js';

/** The [{key, value}] pairs of `input`, an array's keys its indices, an object's its keys in order. */
export function toEntriesValue(input) {
  if (Array.isArray(input)) {
    return input.map((value, key) => {
      const entry = newObject();
      entry.key = key;
      entry.value = value;
      return entry;
    });
  }
  if (isObject(input)) {
    return Object.keys(input).map((key) => {
      const entry = newObject();
      entry.key = key;
      entry.value = input[key];
      return entry;
    });
  }
  throw typeError(input, 'has no keys');
}

/** The first of `values` that is not false or null: jq's `//` alternative, for the from_entries key. */
function firstPresent(values) {
  for (const value of values) {
    if (value !== null && value !== false) return value;
  }
  return null;
}

/** The object `entries` build, the key from key/Key/name/Name and the value from value or Value. */
export function fromEntriesValue(entries) {
  const out = newObject();
  for (const entry of entries) {
    const key = firstPresent([
      indexValue(entry, 'key'),
      indexValue(entry, 'Key'),
      indexValue(entry, 'name'),
      indexValue(entry, 'Name'),
    ]);
    const value = hasKey(entry, 'value') ? indexValue(entry, 'value') : indexValue(entry, 'Value');
    if (typeof key !== 'string') throw new JqError(`Cannot use ${describe(key)} as object key`);
    out[key] = value;
  }
  return out;
}

defineBuiltin({
  name: 'to_entries',
  arity: 0,
  fn: (input) => toEntriesValue(input),
});

defineBuiltin({
  name: 'from_entries',
  arity: 0,
  fn: (input) => fromEntriesValue(entriesOf(input).map(([, value]) => value)),
});
