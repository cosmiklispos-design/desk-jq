// L47-index-rindex: index(i) and rindex(i) are defined through indices.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('index and rindex are the first and last of indices', () => {
  assert.deepEqual(run('[(index(",", "|"), rindex(",", "|")), indices(",", "|")]', 'a,b|c,d,e||f,g,h,|,|,i,j'), [[1, 3, 22, 19, [1, 5, 7, 12, 14, 16, 18, 20, 22], [3, 9, 10, 17, 19]]]);
  assert.deepEqual(run('[(index(","), rindex(",")), indices(",")]', 'a,bc,def,ghij,klmno'), [[1, 13, [1, 4, 8, 13]]]);
  assert.deepEqual(run('[index("aba"), rindex("aba"), indices("aba")]', 'xababababax'), [[1, 7, [1, 3, 5, 7]]]);
  assert.deepEqual(run('index("!")', 'здравствуй мир!'), [14]);
  assert.deepEqual(run('.[:rindex("x")]', '⽥xyz'), ['⽥']);
  assert.deepEqual(run('index("")', ''), [null]);
  assert.deepEqual(run('rindex("")', 'ab'), [null]);
  assert.deepEqual(run('index(9)', [1, 2, 3]), [null]);
  assert.deepEqual(run('rindex(9)', [1, 2, 3]), [null]);
  assert.deepEqual(run('index(1)', [1, 2, 1]), [0]);
  assert.deepEqual(run('rindex(1)', [1, 2, 1]), [2]);
  assert.deepEqual(run('rindex("o")', 'foo'), [2]);
  assert.deepEqual(run('rindex("o")', '🇬🇧oo'), [3]);
  assert.deepEqual(run('index([2])', [1, 2, 3]), [1]);
  assert.deepEqual(run('rindex([2])', [1, 2, 3]), [1]);
  assert.deepEqual(run('index(1.0)', [1]), [0]);
  assert.deepEqual(run('index(1.5)', [1, 2]), [null]);
  assert.deepEqual(run('index([])', [1, 2]), [null]);
  assert.deepEqual(run('index([1,2])', [[1, 2], [3]]), [null]);
});

test('index and rindex on anything else follow indices through .[0] and .[-1:][0]', () => {
  assert.deepEqual(run('index("b")', { a: 1 }), [null]);
  assert.deepEqual(run('rindex("b")', { a: 1 }), [null]);
  assert.deepEqual(run('index(1)', null), [null]);
  assert.deepEqual(run('rindex(1)', null), [null]);
  fails('index("a")', { a: 1 }, 'Cannot index number with number (0)');
  fails('rindex("a")', { a: 1 }, 'Cannot index number with object ({"start":-1,"end":null})');
  fails('index(1)', 'ab', 'Cannot index string with number (1)');
  fails('index("a")', 5, 'Cannot index number with string ("a")');
  fails('index([1])', 'ab', 'Cannot index string with array ([1])');
  fails('index({})', 'ab', 'Array/string slice indices must be integers');
});
