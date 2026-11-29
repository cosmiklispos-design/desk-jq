// L71-capture-scan: capture and scan. Its row is in DESIGN.md "Leaves". `capture` is the first match's named
// captures as an object {name: string|null} (a named group that does not take part is null, and there is no
// output at all when there is no match); `scan` joins its flags as "g" + flags and yields, for each match, the
// match's string, or the array of its groups' strings when the regex has groups. Probed against jq 1.8.2,
// 2026-11-29.

import test from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, re) => assert.throws(() => [...jq(filter, input)], re);

test('capture: named captures as an object', () => {
  assert.deepEqual(run('capture("(?<x>a)(?<y>b)")', 'ab'), [{ x: 'a', y: 'b' }]);
  assert.deepEqual(run('capture("(?<x>a)(b)")', 'ab'), [{ x: 'a' }]);
  assert.deepEqual(run('capture("a")', 'ab'), [{}]);
  assert.deepEqual(run('capture("(?<x>a)(?<y>c)?")', 'ab'), [{ x: 'a', y: null }]);
  // No match gives no output at all.
  assert.deepEqual(run('[capture("z")]', 'ab'), [[]]);
  assert.deepEqual(run('[capture("(?<x>z)")]', 'ab'), [[]]);
});

test('scan: each match string, or the array of its groups strings', () => {
  assert.deepEqual(run('[scan("[a-z]+")]', 'ab12cd34'), [['ab', 'cd']]);
  assert.deepEqual(run('[scan("([a-z]+)([0-9]+)")]', 'ab12cd34'), [[['ab', '12'], ['cd', '34']]]);
  assert.deepEqual(run('[scan("a")]', 'ab'), [['a']]);
  assert.deepEqual(run('[scan("a"; "g")]', 'aaa'), [['a', 'a', 'a']]);
  assert.deepEqual(run('[scan("(?<x>a)")]', 'ab'), [[['a']]]);
  assert.deepEqual(run('[scan("(a)(b)?")]', 'a'), [[['a', null]]]);
  assert.deepEqual(run('[scan("(a)(b)?")]', 'ab'), [[['a', 'b']]]);
});

test('capture and scan: errors', () => {
  fails('capture(1)', 'a', /number \(1\) is not a string/);
  fails('scan("a")', 123, /number \(123\) cannot be matched, as it is not a string/);
  fails('scan("a"; "q")', 'a', /q is not a valid modifier string/);
});
