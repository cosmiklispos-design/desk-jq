// L24-destructure: array and object patterns after `as`, in reduce and in foreach, and the compile errors of an
// empty pattern and of a constant non-string key.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);
const compileFails = (filter, input) => assert.throws(() => run(filter, input), (e) => e.name === 'JqCompileError');

test('array patterns bind by position, a missing element binds null', () => {
  assert.deepEqual(run('.[] as [$a, $b] | [$b, $a]', [[1], [1, 2, 3]]), [[null, 1], [2, 1]]);
  assert.deepEqual(run('. as [$i] | . as $i | $i', [0]), [[0]]);
  assert.deepEqual(run('. as $i | . as [$i] | $i', [0]), [0]);
  assert.deepEqual(run('reduce [[1,2,10], [3,4,10]][] as [$i,$j] (0; . + $i * $j)', null), [14]);
});

test('object patterns bind by key, and a sub-pattern binds beside its name', () => {
  assert.deepEqual(run('. as {as: $kw, "str": $str, ("e"+"x"+"p"): $exp} | [$kw, $str, $exp]', { as: 1, str: 2, exp: 3 }), [[1, 2, 3]]);
  assert.deepEqual(run('. as {$a, $b:[$c, $d]}| [$a, $b, $c, $d]', { a: 1, b: [2, { d: 3 }] }), [[1, [2, { d: 3 }], 2, { d: 3 }]]);
  assert.deepEqual(run('. as {(.foo): $x} | $x', { foo: 'bar' }), [null]);
});

test('a pattern on null binds null', () => {
  assert.deepEqual(run('. as [$a] | $a', null), [null]);
  assert.deepEqual(run('. as {a: $x} | $x', null), [null]);
});

test('a pattern on a value it cannot index raises jq’s index error', () => {
  fails('. as [$a] | $a', 5, 'Cannot index number with number (0)');
  fails('. as [$a] | $a', 'str', 'Cannot index string with number (0)');
  fails('. as {a: $x} | $x', 5, 'Cannot index number with string ("a")');
  fails('. as {(.foo): $x} | $x', { foo: 1 }, 'Cannot index object with number (1)');
});

test('an empty pattern and a constant non-string key do not compile', () => {
  compileFails('. as [] | null', null);
  compileFails('. as {} | null', null);
  compileFails('. as {(true):$foo} | $foo', null);
  compileFails('. as {a} | $a', { a: 7 });
});

test('a name bound twice keeps its last value', () => {
  assert.deepEqual(run('. as [$a, $a] | $a', [1, 2]), [2]);
  assert.deepEqual(run('. as {a: $x, "a": $y} | [$x, $y]', { a: 9 }), [[9, 9]]);
});
