// L75-strftime: strftime(fmt), todate and todateiso8601.
import test from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));

test('strftime formats a number input through gmtime', () => {
  assert.deepEqual(run('strftime("%Y-%m-%dT%H:%M:%SZ")', 1425599507), ['2015-03-05T23:51:47Z']);
  assert.deepEqual(run('strftime("%A, %B %d, %Y")', 1435677542.822351), ['Tuesday, June 30, 2015']);
  assert.deepEqual(run('strftime("%Y")', 0), ['1970']);
});

test('strftime normalises an array input first', () => {
  assert.deepEqual(run('strftime("%Y-%m-%dT%H:%M:%SZ")', [2015, 2, 5, 23, 51, 47, 4, 63]), ['2015-03-05T23:51:47Z']);
  assert.deepEqual(run('strftime("%Y-%m-%dT%H:%M:%SZ")', [2024, 2, 15]), ['2024-03-15T00:00:00Z']);
  assert.deepEqual(run('strftime("%Y-%m-%d")', [2024, 2, 15]), ['2024-03-15']);
});

test('strftime writes the C99 conversions', () => {
  assert.deepEqual(run('strftime("%c")', 1425599507), ['Thu Mar  5 23:51:47 2015']);
  assert.deepEqual(run('strftime("%x|%X|%D|%F|%r|%R|%T")', 1425599507), ['03/05/15|23:51:47|03/05/15|2015-03-05|11:51:47 PM|23:51|23:51:47']);
  assert.deepEqual(run('strftime("%z|%Z|%s|%j|%U|%W|%V|%G|%g|%C|%y|%e|%k|%l|%I|%p|%P|%w|%u|%a|%h")', 1425599507), ['+0000|GMT|1425599507|064|09|09|10|2015|15|20|15| 5|23|11|11|PM|pm|4|4|Thu|Mar']);
  assert.deepEqual(run('strftime("100%%")', 0), ['100%']);
  assert.deepEqual(run('strftime("%Q")', 1425599507), ['%Q']);
  assert.deepEqual(run('strftime("%Y-%m-%d %A %B")', 0), ['1970-01-01 Thursday January']);
});

test('strftime errors', () => {
  assert.deepEqual(run('try strftime("%Y-%m-%dT%H:%M:%SZ") catch .', ['a', 1, 2, 3, 4, 5, 6, 7]), ['strftime/1 requires parsed datetime inputs']);
  assert.deepEqual(run('try strftime("%Y") catch .', 'a'), ['strftime/1 requires parsed datetime inputs']);
  assert.deepEqual(run('try strftime("%Y") catch .', null), ['strftime/1 requires parsed datetime inputs']);
  assert.deepEqual(run('try ["OK", strftime([])] catch ["KO", .]', 0), [['KO', 'strftime/1 requires a string format']]);
});

test('todate and todateiso8601', () => {
  assert.deepEqual(run('todate', 1425599507), ['2015-03-05T23:51:47Z']);
  assert.deepEqual(run('todateiso8601', 1425599507), ['2015-03-05T23:51:47Z']);
  // The fractional part is dropped.
  assert.deepEqual(run('todate', 1425599507.25), ['2015-03-05T23:51:47Z']);
  assert.deepEqual(run('todateiso8601', 1425599507.25), ['2015-03-05T23:51:47Z']);
  assert.deepEqual(run('todate', [2015, 2, 5, 23, 51, 47, 4, 63]), ['2015-03-05T23:51:47Z']);
});
