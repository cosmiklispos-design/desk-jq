// L73-sub-gsub: sub and gsub. Its row is in DESIGN.md "Leaves". `sub(re; f)` replaces the first match and
// `gsub(re; f)` every match; the three-argument forms are `sub(re; f; flags)` and `gsub(re; f; flags)`, flags
// last. The replacement filter runs on the object of the match's named captures. One of several outputs gives
// as many results, the result of index i replacing every match by that match's output i; a replacement with no
// output gives the input unchanged. The pieces and the replacements are joined by jq's `+`, so a replacement
// that is no string raises the `+` operator's message. Probed against jq 1.8.2, 2026-11-29.

import test from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, re) => assert.throws(() => [...jq(filter, input)], re);

test('sub and gsub: first match, every match, flags last', () => {
  assert.deepEqual(run('sub("o"; "0")', 'hello world'), ['hell0 world']);
  assert.deepEqual(run('gsub("o"; "0")', 'hello world'), ['hell0 w0rld']);
  assert.deepEqual(run('sub("a"; "X"; "i")', 'AAA'), ['XAA']);
  assert.deepEqual(run('gsub("a"; "X"; "g")', 'aaa'), ['XXX']);
  assert.deepEqual(run('sub("z"; "X")', 'ab'), ['ab']);
  assert.deepEqual(run('gsub("z"; "X")', 'ab'), ['ab']);
});

test('sub and gsub: the replacement runs on the named captures', () => {
  assert.deepEqual(run('sub("(?<x>[0-9]+)"; .x + "!")', 'ab12'), ['ab12!']);
  assert.deepEqual(run('gsub("(?<n>[0-9]+)"; "[\\(.n)]")', 'ab12cd34'), ['ab[12]cd[34]']);
  assert.deepEqual(run('gsub("[0-9]"; "N")', 'a1b2c3'), ['aNbNcN']);
});

test('sub and gsub: a replacement stream gives as many results', () => {
  assert.deepEqual(run('sub("a"; "X","Y")', 'ab'), ['Xb', 'Yb']);
  assert.deepEqual(run('gsub("a"; "X","Y")', 'aaa'), ['XXX', 'YYY']);
  assert.deepEqual(run('gsub("[0-9]"; "X","Y")', 'a1b2'), ['aXbX', 'aYbY']);
  assert.deepEqual(run('sub("a"; empty)', 'ab'), ['ab']);
});

test('sub and gsub: a non-string replacement raises through +', () => {
  fails('sub("a"; 1)', 'ab', /string \(""\) and number \(1\) cannot be added/);
  fails('gsub("[0-9]"; . + .)', 'a1b2', /string \("a"\) and object \(\{\}\) cannot be added/);
});

test('sub and gsub: errors', () => {
  fails('sub(1; "X")', 'a', /number \(1\) is not a string/);
  fails('sub("a"; "X")', 1, /number \(1\) cannot be matched, as it is not a string/);
  fails('sub("a"; "X"; "q")', 'a', /q is not a valid modifier string/);
});
