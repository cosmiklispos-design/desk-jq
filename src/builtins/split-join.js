// L54-split-join: the builtins split(s) on a plain string separator and join(s). Its row is in DESIGN.md "Leaves".

import { dump } from '../core/dump.js';
import { JqError } from '../core/errors.js';
import { defineBuiltin } from '../core/registry.js';
import { add } from '../eval/additive.js';
import { entriesOf } from '../eval/iterate.js';

/** jq's split(s): the input split on the separator, an empty separator splitting into code points. */
function splitString(input, sep) {
  if (typeof input !== 'string' || typeof sep !== 'string') {
    throw new JqError('split input and separator must be strings');
  }
  if (input === '') return [];
  if (sep === '') return Array.from(input);
  const parts = [];
  let start = 0;
  for (;;) {
    const at = input.indexOf(sep, start);
    if (at === -1) {
      parts.push(input.slice(start));
      return parts;
    }
    parts.push(input.slice(start, at));
    start = at + sep.length;
  }
}

// One element of a join: null is empty, a string is itself, a number or boolean is its text, and an array or
// object stays itself, so the `+` that joins it raises the operator's error.
function joinElement(value) {
  if (value === null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return dump(value);
  return value;
}

/** jq's join(s): the input's elements folded with `+`, the separator between them, from an empty string. */
function joinString(input, sep) {
  let acc = '';
  let first = true;
  for (const [, value] of entriesOf(input)) {
    if (!first) acc = add(acc, sep);
    first = false;
    acc = add(acc, joinElement(value));
  }
  return acc;
}

defineBuiltin({ name: 'split', arity: 1, fn: (input, sep) => splitString(input, sep) });
defineBuiltin({ name: 'join', arity: 1, fn: (input, sep) => joinString(input, sep) });
