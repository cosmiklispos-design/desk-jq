// L28-setpath-del: setpath, delpaths, del and pick, and jq's messages for a path that cannot be set or deleted.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('setpath sets, extends and creates', () => {
  assert.deepEqual(run('setpath(["foo",1]; 20)', { bar: 42, foo: ['a', 'b', 'c', 'd'] }), [{ bar: 42, foo: ['a', 20, 'c', 'd'] }]);
  assert.deepEqual(run('setpath(["foo",1]; 20)', { bar: false }), [{ bar: false, foo: [null, 20] }]);
  assert.deepEqual(run('setpath([2]; 42)', [0]), [[0, null, 42]]);
  assert.deepEqual(run('setpath([-1]; 1)', [0]), [[1]]);
  assert.deepEqual(run('setpath([0,0]; 1)', null), [[[1]]]);
  assert.deepEqual(run('setpath(["a",0]; 1)', null), [{ a: [1] }]);
  assert.deepEqual(run('setpath([{"start":0,"end":2}]; [9,9])', [1, 2, 3, 4]), [[9, 9, 3, 4]]);
  assert.deepEqual(run('setpath([{"start":0,"end":2},0]; 9)', [{ a: 1 }, { a: 2 }, { a: 3 }]), [[9, { a: 2 }, { a: 3 }]]);
});

test('setpath errors', () => {
  fails('setpath([1]; 1)', { hi: 'hello' }, 'Cannot index object with number (1)');
  fails('setpath([[1]]; 1)', [], 'Cannot update field at array index of array');
  fails('setpath([[1]]; 1)', { a: 1 }, 'Cannot index object with array ([1])');
  fails('setpath(["a"]; 1)', [0], 'Cannot index array with string ("a")');
  fails('setpath([0]; 1)', 'str', 'Cannot index string with number (0)');
  fails('setpath([{"start":0,"end":2}]; [9])', 'abcd', 'Cannot update string slices');
  fails('setpath([{"start":0,"end":2}]; 5)', [1, 2, 3], 'A slice of an array can only be assigned another array');
  fails('setpath([{}]; 1)', [0], 'Array/string slice indices must be integers');
  fails('setpath([-2]; 1)', [0], 'Out of bounds negative array index');
  fails('setpath([999999999]; 0)', [0], 'Array index too large');
  fails('setpath("x"; 1)', [1], 'Path must be specified as an array');
});

test('delpaths deletes from the longest down, in one pass over the original positions', () => {
  assert.deepEqual(run('delpaths([[1],[2]])', [0, 1, 2, 3]), [[0, 3]]);
  assert.deepEqual(run('delpaths([[2],[0]])', [0, 1, 2, 3]), [[1, 3]]);
  assert.deepEqual(run('delpaths([[-200]])', [1, 2, 3]), [[1, 2, 3]]);
  assert.deepEqual(run('delpaths([[]])', { a: 1 }), [null]);
  assert.deepEqual(run('delpaths([[0],[0,"a"]])', [{ a: 1, b: 2 }, 'x']), [['x']]);
  assert.deepEqual(run('delpaths([["a"],["a","b"]])', { a: { b: 1, c: 2 }, d: 3 }), [{ d: 3 }]);
  assert.deepEqual(run('delpaths([[{"start":1,"end":3}],[1]])', [0, 1, 2, 3, 4]), [[0, 3, 4]]);
  assert.deepEqual(run('delpaths([["a","x"]])', { a: null }), [{ a: null }]);
});

test('delpaths errors', () => {
  fails('delpaths(0)', {}, 'Paths must be specified as an array');
  fails('delpaths([0])', { a: 1 }, 'Path must be specified as array, not number');
  fails('delpaths([["a","x"]])', { a: 1 }, 'Cannot delete fields from number');
  fails('delpaths([["a","x"]])', { a: [1] }, 'Cannot delete string element of array');
  fails('delpaths([[0,"x"]])', { a: 1 }, 'Cannot index object with number (0)');
  fails('delpaths([[0]])', { a: 1 }, 'Cannot delete number field of object');
  fails('delpaths([["a"]])', [1, 2], 'Cannot delete string element of array');
  fails('delpaths([[[1]]])', { a: 1 }, 'Cannot delete array field of object');
  fails('delpaths([[{"start":0,"end":2}]])', { a: 1 }, 'Cannot delete object field of object');
  fails('delpaths([[{}]])', [1, 2, 3], 'Array/string slice indices must be integers');
});

test('del deletes the paths of its argument, pick keeps only them', () => {
  assert.deepEqual(run('del(.[2:4],.[0],.[-2:])', [0, 1, 2, 3, 4, 5, 6, 7]), [[1, 4, 5]]);
  assert.deepEqual(run('del(.[1], .[-6], .[2], .[-3:9])', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), [[0, 3, 5, 6, 9]]);
  assert.deepEqual(run('del(.)', { a: 1 }), [null]);
  assert.deepEqual(run('del(empty)', { a: 1 }), [{ a: 1 }]);
  assert.deepEqual(run('pick(.a.b.c)', null), [{ a: { b: { c: null } } }]);
  assert.deepEqual(run('pick(.a, .b)', { a: 1, b: 2, c: 3 }), [{ a: 1, b: 2 }]);
  assert.deepEqual(run('pick(.[])', [1, 2]), [[1, 2]]);
});
