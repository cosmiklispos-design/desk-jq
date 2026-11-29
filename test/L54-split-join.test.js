// L54-split-join: split(s) and join(s).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('split cuts on the separator, an empty one into code points', () => {
  assert.deepEqual(run('split(", ")', 'a,b, c, d, e,f'), [['a,b', 'c', 'd', 'e,f']]);
  assert.deepEqual(run('split("")', 'abc'), [['a', 'b', 'c']]);
  assert.deepEqual(run('split("")', 'héllo'), [['h', 'é', 'l', 'l', 'o']]);
  assert.deepEqual(run('split("aa")', 'aaa'), [['', 'a']]);
  assert.deepEqual(run('split("a")', 'a'), [['', '']]);
  assert.deepEqual(run('split("bc")', 'abc'), [['a', '']]);
  assert.deepEqual(run('split("x")', 'abc'), [['abc']]);
  assert.deepEqual(run('split(",")', ''), [[]]);
  assert.deepEqual(run('split("")', ''), [[]]);
  assert.deepEqual(run('split(",", ";")', 'a,b'), [['a', 'b'], ['a,b']]);
  fails('split(1)', 'ab', 'split input and separator must be strings');
  fails('split(",")', 5, 'split input and separator must be strings');
});

test('join folds with +, the separator between, from an empty string', () => {
  assert.deepEqual(run('join(",","/")', ['a', 'b', 'c', 'd']), ['a,b,c,d', 'a/b/c/d']);
  assert.deepEqual(run('join(",")', ['1', 2, true, false, 3.4]), ['1,2,true,false,3.4']);
  assert.deepEqual(run('.[] | join(",")', [[], [null], [null, null], [null, null, null]]), ['', '', ',', ',,']);
  assert.deepEqual(run('.[] | join(",")', [['a', null], [null, 'a']]), ['a,', ',a']);
  assert.deepEqual(run('join(",")', []), ['']);
  assert.deepEqual(run('join(",")', ['a']), ['a']);
  assert.deepEqual(run('join(",")', { a: 'x', b: 'y' }), ['x,y']);
  assert.deepEqual(run('[.[]|join("a")]', [[], [''], ['', ''], ['', '', '']]), [['', '', 'a', 'aa']]);
  fails('join(",")', ['1', '2', { a: { b: { c: 33 } } }], 'string ("1,2,") and object ({"a":{"b":{"c":33}}}) cannot be added');
  fails('join(",")', ['1', '2', [3, 4, 5]], 'string ("1,2,") and array ([3,4,5]) cannot be added');
  fails('join(",")', [[1], 'a'], 'string ("") and array ([1]) cannot be added');
  fails('join(1)', ['a', 'b'], 'string ("a") and number (1) cannot be added');
  fails('join(",")', 5, 'Cannot iterate over number (5)');
});
