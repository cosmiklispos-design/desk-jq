// L80-debug: debug, debug(msgs) and stderr pass the input on, nothing written.
import test from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));

test('debug and stderr pass the input on unchanged', () => {
  assert.deepEqual(run('debug', 1), [1]);
  assert.deepEqual(run('stderr', 1), [1]);
  assert.deepEqual(run('debug("x")', 1), [1]);
  assert.deepEqual(run('debug("a", "b")', 1), [1]);
  assert.deepEqual(run('[1,2,3] | map(debug)', null), [[1, 2, 3]]);
});

test('debug(msgs) still runs msgs, and an error it raises is the program error', () => {
  assert.throws(() => [...jq('debug(error("boom"))', 1)], /boom/);
});
