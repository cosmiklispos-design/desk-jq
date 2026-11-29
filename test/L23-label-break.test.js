// L23-label-break: `label $name | Q` and `break $name`, and the compile error of a break with no label.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => [...jq(filter, input)];
const compileFails = (filter, input) => assert.throws(() => run(filter, input), (e) => e.name === 'JqCompileError');

test('a break stops the label, and the rest of the query runs on', () => {
  assert.deepEqual(run('[(label $here | .[] | if .>1 then break $here else . end), "hi!"]', [0, 1, 2]), [[0, 1, 'hi!']]);
  assert.deepEqual(run('[(label $here | .[] | if .>1 then break $here else . end), "hi!"]', [0, 2, 1]), [[0, 'hi!']]);
  assert.deepEqual(run('[label $out | foreach .[] as $item ([3, null]; if .[0] < 1 then break $out else [.[0] -1, $item] end; .[1])]', [11, 22, 33, 44, 55, 66, 77, 88, 99]), [[11, 22, 33]]);
});

test('a break with no label does not compile', () => {
  compileFails('. as $foo | break $foo', null);
  compileFails('break $missing', null);
});

test('an inner label of the same name shadows the outer', () => {
  assert.deepEqual(run('[label $x | 1, (label $x | 2, break $x, 3), 4]', null), [[1, 2, 4]]);
});

test('a break inside a def called from the label breaks to the label', () => {
  assert.deepEqual(run('[label $x | def f: break $x; 1, f, 2]', null), [[1]]);
});

// (DESIGN.md "Errors": a `try` between a break and its label catches the break's value in jq-1.8.2, but no case
// holds a break inside a `try` within its label, so this tree's try — which lets a break through to the label —
// answers every case alike. That interaction is deliberately not tested here.)
