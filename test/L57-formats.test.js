// L57-formats: `@name`, `@name "...\(e)..."`, format(f), and @text @json @html @uri @urid.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('@text and @json write the value as text', () => {
  assert.deepEqual(run('@text', [1, 2]), ['[1,2]']);
  assert.deepEqual(run('@text', 'abc'), ['abc']);
  assert.deepEqual(run('@json', { a: 1 }), ['{"a":1}']);
  assert.deepEqual(run('@json', 5), ['5']);
});

test('@html escapes and tostrings first', () => {
  assert.deepEqual(run('@html', "<script>hax</script>"), ['&lt;script&gt;hax&lt;/script&gt;']);
  assert.deepEqual(run('@html', "a & b 'c' \"d\""), ['a &amp; b &apos;c&apos; &quot;d&quot;']);
  assert.deepEqual(run('@html', 5), ['5']);
  assert.deepEqual(run('@html', [1]), ['[1]']);
  assert.deepEqual(run('@html', null), ['null']);
});

test('@uri percent-encodes, @urid decodes', () => {
  assert.deepEqual(run('@uri', 'μ'), ['%CE%BC']);
  assert.deepEqual(run('@uri', 'a b+c/d?e=f&g'), ['a%20b%2Bc%2Fd%3Fe%3Df%26g']);
  assert.deepEqual(run('@uri', '~_-.AZaz09'), ['~_-.AZaz09']);
  assert.deepEqual(run('@urid', '%CE%BC'), ['μ']);
  assert.deepEqual(run('@uri | ., @urid', '%CE%BC'), ['%25CE%25BC', '%CE%BC']);
  assert.deepEqual(run('@urid', 'a+b'), ['a+b']);
  assert.deepEqual(run('@urid', '%zz'), ['%zz']);
});

test('a format before a string formats each interpolation', () => {
  assert.deepEqual(run('@html "<b>\\(.)</b>"', '<script>hax</script>'), ['<b>&lt;script&gt;hax&lt;/script&gt;</b>']);
  assert.deepEqual(run('@text "\\(.a) and \\(.b)"', { a: 1, b: 'x' }), ['1 and x']);
  assert.deepEqual(run('@uri "q=\\(.)"', 'a b'), ['q=a%20b']);
  assert.deepEqual(run('@json "\\(.)"', [1]), ['[1]']);
  assert.deepEqual(run('@text "plain"', 1), ['plain']);
});

test('format(f) names the format by its output', () => {
  assert.deepEqual(run('format("uri")', 'a b'), ['a%20b']);
  assert.deepEqual(run('format("text")', [1]), ['[1]']);
  assert.deepEqual(run('format("csv")', [1, 'a']), ['1,"a"']);
  assert.deepEqual(run('format("html")', '<'), ['&lt;']);
  fails('format(1)', 'x', 'number (1) is not a valid format');
  fails('format("nope")', 'x', 'nope is not a valid format');
});

test('an unknown format compiles and raises only when run', () => {
  assert.deepEqual(run('def f: @nope; 1', null), [1]);
  fails('@nope', 'x', 'nope is not a valid format');
  // A format string formats its interpolations only (DESIGN.md "AST"): with none, it renders as a plain string.
  assert.deepEqual(run('@nope "s"', 'x'), ['s']);
  fails('@nope "\\(.)"', 'x', 'nope is not a valid format');
  fails('format("base32")', 'x', 'base32 is not a valid format');
});
