// L76-strptime: strptime(fmt), fromdate and fromdateiso8601.
import test from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));

test('strptime parses a full ISO date', () => {
  assert.deepEqual(run('[strptime("%Y-%m-%dT%H:%M:%SZ")|(.,mktime)]', '2015-03-05T23:51:47Z'), [[[2015, 2, 5, 23, 51, 47, 4, 63], 1425599507]]);
  assert.deepEqual(run('strptime("%Y-%m-%d")', '2015-03-05'), [[2015, 2, 5, 0, 0, 0, 4, 63]]);
});

test('strptime fills weekday and yearday from the date, 8 and 367 without one', () => {
  assert.deepEqual(run('strptime("%H:%M")', '23:51'), [[1900, 0, 0, 23, 51, 0, 8, 367]]);
  assert.deepEqual(run('strptime("%A")', 'Thursday'), [[1900, 0, 0, 0, 0, 0, 4, 367]]);
  assert.deepEqual(run('strptime("%Y")', '2015'), [[2015, 0, 0, 0, 0, 0, 3, -1]]);
  assert.deepEqual(run('strptime("%Y %j")', '2015 64'), [[2015, 2, 5, 0, 0, 0, 4, 63]]);
});

test('strptime stops a number early where one more digit would pass its range', () => {
  assert.deepEqual(run('strptime("%m%d%y")', '31115'), [[2015, 2, 11, 0, 0, 0, 3, 69]]);
});

test('strptime matches names case-blind, taking the longest', () => {
  assert.deepEqual(run('strptime("%b %d %Y")', 'Mar 5 2015'), [[2015, 2, 5, 0, 0, 0, 4, 63]]);
  assert.deepEqual(run('strptime("%B %d %Y")', 'March 5 2015'), [[2015, 2, 5, 0, 0, 0, 4, 63]]);
  assert.deepEqual(run('strptime("%b %d %Y")', 'MARCH 5 2015'), [[2015, 2, 5, 0, 0, 0, 4, 63]]);
  assert.deepEqual(run('strptime("%A")', 'thursday'), [[1900, 0, 0, 0, 0, 0, 4, 367]]);
});

test('strptime appends trailing whitespace as a ninth element', () => {
  assert.deepEqual(run('strptime("%Y-%m-%d")', '2015-03-05 '), [[2015, 2, 5, 0, 0, 0, 4, 63, ' ']]);
  assert.deepEqual(run('strptime("%Y-%m-%d")', '2015-03-05  '), [[2015, 2, 5, 0, 0, 0, 4, 63, '  ']]);
});

test('strptime skips leading whitespace before a number', () => {
  assert.deepEqual(run('strptime("%Y-%m-%d")', '  2015-03-05'), [[2015, 2, 5, 0, 0, 0, 4, 63]]);
});

test('strptime errors on a mismatch', () => {
  assert.deepEqual(run('try strptime("%Y-%m-%d") catch .', '2015-03-05xyz'), ['date "2015-03-05xyz" does not match format "%Y-%m-%d"']);
  assert.deepEqual(run('try strptime("%Y") catch .', 'abc'), ['date "abc" does not match format "%Y"']);
  assert.deepEqual(run('try strptime("%Y-%m-%d") catch .', '2015-13-05'), ['date "2015-13-05" does not match format "%Y-%m-%d"']);
  assert.deepEqual(run('try strptime("%Y") catch .', 123), ['strptime/1 requires string inputs and arguments']);
  assert.deepEqual(run('try strptime(123) catch .', '2015'), ['strptime/1 requires string inputs and arguments']);
});

test('fromdate and fromdateiso8601', () => {
  assert.deepEqual(run('fromdate', '2015-03-05T23:51:47Z'), [1425599507]);
  assert.deepEqual(run('fromdateiso8601', '2015-03-05T23:51:47Z'), [1425599507]);
  assert.deepEqual(run('try fromdateiso8601 catch .', '2015-03-05T23:51:47.25Z'), ['date "2015-03-05T23:51:47.25Z" does not match format "%Y-%m-%dT%H:%M:%SZ"']);
});
