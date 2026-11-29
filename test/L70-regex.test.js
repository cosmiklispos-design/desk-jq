// L70-regex: test and match over the Oniguruma subset jq documents. Its row is in DESIGN.md "Leaves". Offsets
// and lengths count code points; a group that does not take part is {"offset": -1, "length": 0, "string": null,
// "name": <its name or null>}. Flags: `g` global, `i` case-insensitive, `m` and `p` make `.` match a newline,
// `s` changes nothing, `x` strips whitespace and `#` comments, `n` skips empty matches, `l` takes the longest
// match (for the cased patterns the greedy match is the longest; the `a|aa` shape is out of scope). Probed
// against jq 1.8.2, 2026-11-29.

import test from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, re) => assert.throws(() => [...jq(filter, input)], re);

test('test: true and false, flags', () => {
  assert.deepEqual(run('test("a+")', 'aaa'), [true]);
  assert.deepEqual(run('test("b")', 'aaa'), [false]);
  assert.deepEqual(run('test("a"; "i")', 'A'), [true]);
  assert.deepEqual(run('test("a")', 'A'), [false]);
  assert.deepEqual(run('test("a.b")', 'a\nb'), [false]);
  assert.deepEqual(run('test("a.b"; "m")', 'a\nb'), [true]);
  assert.deepEqual(run('test("a.b"; "p")', 'a\nb'), [true]);
  assert.deepEqual(run('test("a.b"; "s")', 'a\nb'), [false]);
  assert.deepEqual(run('test("a b"; "x")', 'ab'), [true]);
  assert.deepEqual(run('test("a b"; "x")', 'a b'), [false]);
  assert.deepEqual(run('test("^b")', 'a\nb'), [false]);
  assert.deepEqual(run('test("a$")', 'a\nb'), [false]);
});

test('match: the match object, offsets and lengths in code points', () => {
  assert.deepEqual(run('[match("a+")]', 'baaa'), [[{
    offset: 1, length: 3, string: 'aaa', captures: [],
  }]]);
  assert.deepEqual(run('[match("a|aa")]', 'aaa'), [[{
    offset: 0, length: 1, string: 'a', captures: [],
  }]]);
  // An astral character is one code point.
  assert.deepEqual(run('[match("😀")]', 'a😀b'), [[{
    offset: 1, length: 1, string: '😀', captures: [],
  }]]);
  assert.deepEqual(run('[match("\\\\d+")]', 'a12b3'), [[{
    offset: 1, length: 2, string: '12', captures: [],
  }]]);
  assert.deepEqual(run('[match("a+?")]', 'aaa'), [[{
    offset: 0, length: 1, string: 'a', captures: [],
  }]]);
  assert.deepEqual(run('[match("a+(?=b)")]', 'aab'), [[{
    offset: 0, length: 2, string: 'aa', captures: [],
  }]]);
  assert.deepEqual(run('[match("a(?!b)")]', 'ac'), [[{
    offset: 0, length: 1, string: 'a', captures: [],
  }]]);
});

test('match: captures, named groups, a group that does not take part', () => {
  assert.deepEqual(run('[match("(?<x>a)(b)")]', 'ab'), [[{
    offset: 0, length: 2, string: 'ab',
    captures: [
      { offset: 0, length: 1, string: 'a', name: 'x' },
      { offset: 1, length: 1, string: 'b', name: null },
    ],
  }]]);
  assert.deepEqual(run('[match("(a)(b)?")]', 'a'), [[{
    offset: 0, length: 1, string: 'a',
    captures: [
      { offset: 0, length: 1, string: 'a', name: null },
      { offset: -1, length: 0, string: null, name: null },
    ],
  }]]);
});

test('match: global, empty matches, the n flag', () => {
  assert.deepEqual(run('[match("a"; "g")]', 'aba'), [[
    { offset: 0, length: 1, string: 'a', captures: [] },
    { offset: 2, length: 1, string: 'a', captures: [] },
  ]]);
  assert.deepEqual(run('[match("a*"; "g")]', 'b'), [[
    { offset: 0, length: 0, string: '', captures: [] },
    { offset: 1, length: 0, string: '', captures: [] },
  ]]);
  assert.deepEqual(run('[match("a*"; "gn")]', 'b'), [[]]);
  assert.deepEqual(run('[match("a*"; "g")]', 'aa'), [[
    { offset: 0, length: 2, string: 'aa', captures: [] },
    { offset: 2, length: 0, string: '', captures: [] },
  ]]);
});

test('regex: errors', () => {
  fails('test("a"; "q")', 'a', /q is not a valid modifier string/);
  fails('test(1)', 'a', /number \(1\) is not a string/);
  fails('test("a")', 1, /number \(1\) cannot be matched, as it is not a string/);
  fails('match("a")', null, /null \(null\) cannot be matched, as it is not a string/);
  fails('match(1)', 'a', /number \(1\) is not a string/);
});
