// L72-split-regex: split(re; flags) and splits. Its row is in DESIGN.md "Leaves". `split(re; flags)` is
// `[splits(re; flags)]`; `splits` joins its flags as flags + "g" and yields the pieces between the matches.
// Probed against jq 1.8.2, 2026-11-29.

import test from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, re) => assert.throws(() => [...jq(filter, input)], re);

test('split and splits: the pieces between the matches', () => {
  assert.deepEqual(run('split(","; "g")', 'a,b,,c'), [['a', 'b', '', 'c']]);
  assert.deepEqual(run('[splits(",")]', 'a,b,,c'), [['a', 'b', '', 'c']]);
  assert.deepEqual(run('[splits("[0-9]+")]', 'a1b22c'), [['a', 'b', 'c']]);
  assert.deepEqual(run('split("[0-9]+"; "g")', 'a1b22c'), [['a', 'b', 'c']]);
  assert.deepEqual(run('[splits("")]', 'abc'), [['', 'a', 'b', 'c', '']]);
  assert.deepEqual(run('[splits(",")]', 'abc'), [['abc']]);
  assert.deepEqual(run('[splits(",")]', ''), [['']]);
  assert.deepEqual(run('split(" +"; "g")', 'a  b c'), [['a', 'b', 'c']]);
});

test('split and splits: errors', () => {
  fails('splits(1)', 'a', /number \(1\) is not a string/);
  fails('splits("a")', 1, /number \(1\) cannot be matched, as it is not a string/);
  fails('split("a"; "q")', 'a', /q is not a valid modifier string/);
});
