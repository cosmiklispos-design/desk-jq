// L60-transpose-combinations: the builtins transpose, combinations and combinations(n). Its row is in DESIGN.md
// "Leaves".
//
// builtin.jq: `def transpose: [range(0; map(length)|max // 0) as $i | [.[][$i]]];` The number of columns is
// the longest row's length, and a row shorter than that is padded with null; a row that is not an array or null
// raises the index error when it is read. `def combinations: if length == 0 then [] else .[0][] as $x |
// (.[1:] | combinations) as $y | [$x] + $y end;` `def combinations(n): . as $dot | [range(n) | $dot] |
// combinations;` — n copies of the input, where the count is the number of values range(n) yields, summed over
// every output of n (range(2.5) yields 0,1,2, so three copies; a non-number n raises `Range bounds must be
// numeric`).

import { defineBuiltin } from '../core/registry.js';
import { evaluate } from '../core/eval.js';
import { JqError } from '../core/errors.js';
import { typeError } from '../core/messages.js';
import { typeOf } from '../core/value.js';
import { indexValue, sliceValue } from '../eval/access.js';
import { entriesOf } from '../eval/iterate.js';

/** The landed length, replicated here because type-length.js keeps it local. */
function lengthOf(value) {
  switch (typeOf(value)) {
    case 'null':
      return 0;
    case 'number':
      return Math.abs(value);
    case 'string': {
      let count = 0;
      for (let offset = 0; offset < value.length;) {
        offset += value.codePointAt(offset) > 0xffff ? 2 : 1;
        count += 1;
      }
      return count;
    }
    case 'array':
      return value.length;
    case 'object':
      return Object.keys(value).length;
    default:
      throw typeError(value, 'has no length');
  }
}

defineBuiltin({
  name: 'transpose',
  arity: 0,
  fn: (input) => {
    const rows = [];
    for (const [, row] of entriesOf(input)) rows.push(row);
    let cols = 0;
    for (const row of rows) {
      const len = lengthOf(row);
      if (len > cols) cols = len;
    }
    const out = [];
    for (let i = 0; i < cols; i++) {
      const col = [];
      for (const row of rows) col.push(indexValue(row, i));
      out.push(col);
    }
    return out;
  },
});

/** jq's combinations: the cartesian product of the input's rows, one output per combination. */
function* combosOf(value) {
  if (lengthOf(value) === 0) {
    yield [];
    return;
  }
  const first = indexValue(value, 0);
  for (const [, x] of entriesOf(first)) {
    for (const y of combosOf(sliceValue(value, 1, null))) {
      yield [x, ...y];
    }
  }
}

defineBuiltin({
  name: 'combinations',
  arity: 0,
  gen: function* (input, _closures, _env) {
    yield* combosOf(input);
  },
});

defineBuiltin({
  name: 'combinations',
  arity: 1,
  gen: function* (input, closures, _env) {
    let count = 0;
    for (const v of evaluate(closures[0].node, input, closures[0].env)) {
      if (typeof v !== 'number') throw new JqError('Range bounds must be numeric');
      if (v > 0) count += Math.ceil(v);
    }
    yield* combosOf(Array(count).fill(input));
  },
});
