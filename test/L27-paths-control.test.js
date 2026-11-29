// L27-paths-control: path mode through if, //, try, reduce, foreach, label.
import test from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));

test('path through if', () => {
  // false is not a path, so the else branch .b on false raises, as jq does.
  assert.deepEqual(run('path(if . then .a else .b end)', { a: 1, b: 2 }), [['a']]);
  assert.throws(() => run('path(if . then .a else .b end)', false),
    /Cannot index boolean with string \("b"\)/);
  assert.deepEqual(run('path(if .a then .b else .c end)', { a: true, b: 1, c: 2 }), [['b']]);
});

test('path through //', () => {
  assert.deepEqual(run('path(.a // .b)', { a: 1, b: 2 }), [['a']]);
  assert.deepEqual(run('path(.a // .b)', { b: 2 }), [['b']]);
  assert.deepEqual(run('path(.a // .b)', { a: null, b: 2 }), [['b']]);
  assert.deepEqual(run('path(.a // .b)', { a: false, b: 2 }), [['b']]);
});

test('path through try', () => {
  assert.deepEqual(run('path(try .a catch .b)', { a: 1 }), [['a']]);
  assert.deepEqual(run('path(try .a catch .b)', { b: 2 }), [['a']]);
  assert.deepEqual(run('path(try .a?)', { a: 1 }), [['a']]);
  assert.deepEqual(run('path(try .a?)', 1), []);
});

test('path through reduce keeps the single path state', () => {
  assert.deepEqual(run('path(reduce .[] as $x (.; .))', [1, 2]), [[]]);
  assert.deepEqual(run('[path(foreach .[] as $x (0; 1; $x))]', [5, 6]), [[[0], [1]]]);
});

test('path through label and break', () => {
  assert.deepEqual(run('path(label $out | .a, break $out)', { a: 1 }), [['a']]);
  assert.deepEqual(run('path(label $out | .a | ., break $out)', { a: 1 }), [['a']]);
});
