// L59-base64: @base64, @base64d, and @base32/@base32d raising the unknown-format error.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('@base64 encodes the UTF-8 bytes, tostring first', () => {
  assert.deepEqual(run('@base64', 'foóbar\n'), ['Zm/Ds2Jhcgo=']);
  assert.deepEqual(run('@base64', ''), ['']);
  assert.deepEqual(run('@base64', 5), ['NQ==']);
  assert.deepEqual(run('@base64', [1]), ['WzFd']);
  assert.deepEqual(run('@base64', null), ['bnVsbA==']);
  assert.deepEqual(run('@base64', '✓'), ['4pyT']);
});

test('@base64d decodes, accepting missing padding and ignoring trailing bits', () => {
  assert.deepEqual(run('@base64d', 'Zm/Ds2Jhcgo='), ['foóbar\n']);
  assert.deepEqual(run('@base64d', 'Zm9v'), ['foo']);
  assert.deepEqual(run('@base64d', 'Zm9vYg'), ['foob']);
  assert.deepEqual(run('@base64d', 'Zm9vYg=='), ['foob']);
  assert.deepEqual(run('@base64d', 'Zm9vYg= '), ['foob']);
  assert.deepEqual(run('@base64d', 'Zg'), ['f']);
  assert.deepEqual(run('@base64d', '===='), ['']);
  assert.deepEqual(run('@base64d', ''), ['']);
  assert.deepEqual(run('@base64d', 'aGVsbG8=Zg=='), ['hello']);
});

test('@base64d errors on a leftover byte, a bad character, and writes U+FFFD for bad UTF-8', () => {
  fails('@base64d', 'Z', 'string ("Z") trailing base64 byte found');
  fails('@base64d', 'Z!', 'string ("Z!") is not valid base64 data');
  fails('@base64d', 'Zm9v Yg==', 'string ("Zm9v Yg==") is not valid base64 data');
  fails('@base64d', 5, 'string ("5") trailing base64 byte found');
  assert.deepEqual(run('@base64d', '//79'), ['\uFFFD\uFFFD\uFFFD']);
});

test('@base32 and @base32d do not exist in jq-1.8.2', () => {
  fails('@base32', 'x', 'base32 is not a valid format');
  fails('@base32d', 'x', 'base32d is not a valid format');
  fails('format("base32d")', 'x', 'base32d is not a valid format');
});
