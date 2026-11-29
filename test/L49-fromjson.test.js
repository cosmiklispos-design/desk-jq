// L49-fromjson: fromjson, jq's JSON text parser (nan and NaN accepted, jq's own error messages).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('fromjson parses values and round-trips through tojson', () => {
  assert.deepEqual(run('[.[]|tojson|fromjson]', ['foo', 1, ['a', 1, 'b', 2, { foo: 'bar' }]]), [['foo', 1, ['a', 1, 'b', 2, { foo: 'bar' }]]]);
  assert.deepEqual(run('fromjson', '{"a": 1, "b": [true, false, null]}'), [{ a: 1, b: [true, false, null] }]);
  assert.deepEqual(run('fromjson', ' {"a": 1} '), [{ a: 1 }]);
  assert.deepEqual(run('fromjson', '\uFEFF{}'), [{}]);
  assert.deepEqual(run('fromjson', '01'), [1]);
  assert.deepEqual(run('fromjson', '1.'), [1]);
  assert.deepEqual(run('fromjson', '.5'), [0.5]);
  assert.deepEqual(run('fromjson', '00.5'), [0.5]);
  assert.deepEqual(run('fromjson', '+1'), [1]);
  assert.deepEqual(run('fromjson', '0.1e-2'), [0.001]);
  // -0 reads as -0 (the JSON round-trip in run() prints it as 0, so check the raw value too).
  assert.ok(Object.is([...jq('fromjson', '-0')][0], -0));
  assert.deepEqual(run('fromjson', '"a/b"'), ['a/b']);
  assert.deepEqual(run('fromjson', '"a\\/b"'), ['a/b']);
  assert.deepEqual(run('fromjson', '"\\u0000"'), ['\u0000']);
});

test('fromjson reads nan and inf as jq strtod does', () => {
  assert.deepEqual(run('fromjson', 'nan'), [null]);
  assert.deepEqual(run('fromjson', 'NaN'), [null]);
  assert.deepEqual(run('fromjson', 'NAN'), [null]);
  assert.deepEqual(run('fromjson', '+nan'), [null]);
  assert.deepEqual(run('fromjson', 'inf'), [Number.MAX_VALUE]);
  assert.deepEqual(run('fromjson', 'Infinity'), [Number.MAX_VALUE]);
  assert.deepEqual(run('fromjson', 'INF'), [Number.MAX_VALUE]);
  assert.deepEqual(run('fromjson', '-inf'), [-Number.MAX_VALUE]);
  assert.deepEqual(run('fromjson', 'infinity'), [Number.MAX_VALUE]);
});

test('fromjson decodes escapes and surrogate pairs, lone low surrogates becoming U+FFFD', () => {
  assert.deepEqual(run('fromjson', '"a\\uD800\\uDC00"'), ['a𐀀']);
  assert.deepEqual(run('fromjson', '"\\udc00"'), ['�']);
  assert.deepEqual(run('fromjson', '"\\u0041\\n\\t\\r\\b\\f\\\\\\"\\/"'), ['A\n\t\r\b\f\\"/']);
});

test('fromjson rejects a bad literal with jq messages', () => {
  fails('fromjson', "{'a': 123}", `Invalid string literal; expected ", but got ' at line 1, column 5 (while parsing '{'a': 123}')`);
  fails('fromjson', 'tru', "Invalid literal at EOF at line 1, column 3 (while parsing 'tru')");
  fails('fromjson', 'truex', "Invalid literal at EOF at line 1, column 5 (while parsing 'truex')");
  fails('fromjson', 'nul', "Invalid literal at EOF at line 1, column 3 (while parsing 'nul')");
  fails('fromjson', 'nullx', "Invalid literal at EOF at line 1, column 5 (while parsing 'nullx')");
  fails('fromjson', 'truee', "Invalid literal at EOF at line 1, column 5 (while parsing 'truee')");
  fails('fromjson', 'nx', "Invalid numeric literal at EOF at line 1, column 2 (while parsing 'nx')");
  fails('fromjson', 'n', "Invalid numeric literal at EOF at line 1, column 1 (while parsing 'n')");
  fails('fromjson', 'nanx', "Invalid numeric literal at EOF at line 1, column 4 (while parsing 'nanx')");
  fails('fromjson', 'nan(foo)', "Invalid numeric literal at EOF at line 1, column 8 (while parsing 'nan(foo)')");
  fails('fromjson', '1e', "Invalid numeric literal at EOF at line 1, column 2 (while parsing '1e')");
  fails('fromjson', '1e+', "Invalid numeric literal at EOF at line 1, column 3 (while parsing '1e+')");
  fails('fromjson', '.', "Invalid numeric literal at EOF at line 1, column 1 (while parsing '.')");
  fails('fromjson', '-', "Invalid numeric literal at EOF at line 1, column 1 (while parsing '-')");
  fails('fromjson', '0x10', "Invalid numeric literal at EOF at line 1, column 4 (while parsing '0x10')");
  fails('fromjson', 'True', "Invalid numeric literal at EOF at line 1, column 4 (while parsing 'True')");
  fails('fromjson', '[truex]', "Invalid literal at line 1, column 7 (while parsing '[truex]')");
  fails('fromjson', '[tru]', "Invalid literal at line 1, column 5 (while parsing '[tru]')");
  fails('fromjson', '{"a":tru}', "Invalid literal at line 1, column 9 (while parsing '{\"a\":tru}')");
  fails('fromjson', '{}x', "Invalid numeric literal at EOF at line 1, column 3 (while parsing '{}x')");
});

test('fromjson rejects bad structure with jq messages', () => {
  fails('fromjson', '{"a":}', "Unmatched '}' at line 1, column 6 (while parsing '{\"a\":}')");
  fails('fromjson', '{"a"}', "Objects must consist of key:value pairs at line 1, column 5 (while parsing '{\"a\"}')");
  fails('fromjson', '{"a",1}', "Objects must consist of key:value pairs at line 1, column 5 (while parsing '{\"a\",1}')");
  fails('fromjson', '{"a":,1}', "Expected value before ',' at line 1, column 6 (while parsing '{\"a\":,1}')");
  fails('fromjson', '{"a"::1}', "Expected string key before ':' at line 1, column 6 (while parsing '{\"a\"::1}')");
  fails('fromjson', '{"a":1:2}', "':' not as part of an object at line 1, column 7 (while parsing '{\"a\":1:2}')");
  fails('fromjson', '{1:2}', "Object keys must be strings at line 1, column 3 (while parsing '{1:2}')");
  fails('fromjson', '{true:2}', "Object keys must be strings at line 1, column 6 (while parsing '{true:2}')");
  fails('fromjson', '{[}', "Unmatched '}' at line 1, column 3 (while parsing '{[}')");
  fails('fromjson', '{,}', "Expected value before ',' at line 1, column 2 (while parsing '{,}')");
  fails('fromjson', '{:', "Expected string key before ':' at line 1, column 2 (while parsing '{:')");
  fails('fromjson', ':', "Expected string key before ':' at line 1, column 1 (while parsing ':')");
  fails('fromjson', '[1:2]', "':' not as part of an object at line 1, column 3 (while parsing '[1:2]')");
  fails('fromjson', '[1}', "Objects must consist of key:value pairs at line 1, column 3 (while parsing '[1}')");
  fails('fromjson', '{"a":1]', "Unmatched ']' at line 1, column 7 (while parsing '{\"a\":1]')");
  fails('fromjson', '[1,,2]', "Expected value before ',' at line 1, column 4 (while parsing '[1,,2]')");
  fails('fromjson', '{"a":1,}', "Expected another key-value pair at line 1, column 8 (while parsing '{\"a\":1,}')");
  fails('fromjson', '[1,]', "Expected another array element at line 1, column 4 (while parsing '[1,]')");
  fails('fromjson', '[,1]', "Expected value before ',' at line 1, column 2 (while parsing '[,1]')");
  fails('fromjson', '{"a":1,,"b":2}', "Expected value before ',' at line 1, column 8 (while parsing '{\"a\":1,,\"b\":2}')");
  fails('fromjson', '{,}', "Expected value before ',' at line 1, column 2 (while parsing '{,}')");
  fails('fromjson', '[1 2 3]', "Expected separator between values at line 1, column 5 (while parsing '[1 2 3]')");
  fails('fromjson', '{"a" 1}', "Expected separator between values at line 1, column 7 (while parsing '{\"a\" 1}')");
  fails('fromjson', '{"a":1 "b":2}', "Expected separator between values at line 1, column 10 (while parsing '{\"a\":1 \"b\":2}')");
  fails('fromjson', '[1 2]', "Expected separator between values at line 1, column 5 (while parsing '[1 2]')");
  fails('fromjson', '[1 [2]]', "Expected separator between values at line 1, column 4 (while parsing '[1 [2]]')");
  fails('fromjson', '{"a" [1]}', "Expected separator between values at line 1, column 6 (while parsing '{\"a\" [1]}')");
  fails('fromjson', '{[1]}', "Objects must consist of key:value pairs at line 1, column 5 (while parsing '{[1]}')");
  fails('fromjson', '[1,2}', "Objects must consist of key:value pairs at line 1, column 5 (while parsing '[1,2}')");
  fails('fromjson', '{"a":1, "b"}', "Objects must consist of key:value pairs at line 1, column 12 (while parsing '{\"a\":1, \"b\"}')");
  fails('fromjson', '{"a":1, "b":}', "Unmatched '}' at line 1, column 13 (while parsing '{\"a\":1, \"b\":}')");
  fails('fromjson', '{"a":[1,2}', "Objects must consist of key:value pairs at line 1, column 10 (while parsing '{\"a\":[1,2}')");
  fails('fromjson', '}', "Unmatched '}' at line 1, column 1 (while parsing '}')");
  fails('fromjson', '[]}', "Unmatched '}' at line 1, column 3 (while parsing '[]}')");
  fails('fromjson', '"a"}', "Unmatched '}' at line 1, column 4 (while parsing '\"a\"}')");
  fails('fromjson', '"a"]', "Unmatched ']' at line 1, column 4 (while parsing '\"a\"]')");
  fails('fromjson', '1}', "Unmatched '}' at line 1, column 2 (while parsing '1}')");
  fails('fromjson', '1]', "Unmatched ']' at line 1, column 2 (while parsing '1]')");
  fails('fromjson', '[}', "Unmatched '}' at line 1, column 2 (while parsing '[}')");
  fails('fromjson', '{]', "Unmatched ']' at line 1, column 2 (while parsing '{]')");
  fails('fromjson', '{"a":1}}', "Unmatched '}' at line 1, column 8 (while parsing '{\"a\":1}}')");
  fails('fromjson', '[1]]', "Unmatched ']' at line 1, column 4 (while parsing '[1]]')");
  fails('fromjson', ',', "Expected value before ',' at line 1, column 1 (while parsing ',')");
  fails('fromjson', '[,]', "Expected value before ',' at line 1, column 2 (while parsing '[,]')");
  fails('fromjson', '{"a":1},', "Expected value before ',' at line 1, column 8 (while parsing '{\"a\":1},')");
  fails('fromjson', '[1],', "Expected value before ',' at line 1, column 4 (while parsing '[1],')");
});

test('fromjson reports an unfinished term or string at EOF', () => {
  fails('fromjson', '{', "Unfinished JSON term at EOF at line 1, column 1 (while parsing '{')");
  fails('fromjson', '[', "Unfinished JSON term at EOF at line 1, column 1 (while parsing '[')");
  fails('fromjson', '{"a"', "Unfinished JSON term at EOF at line 1, column 4 (while parsing '{\"a\"')");
  fails('fromjson', '[1', "Unfinished JSON term at EOF at line 1, column 2 (while parsing '[1')");
  fails('fromjson', '"a', "Unfinished string at EOF at line 1, column 2 (while parsing '\"a')");
  fails('fromjson', '"', "Unfinished string at EOF at line 1, column 1 (while parsing '\"')");
  fails('fromjson', '"a\\"', "Unfinished string at EOF at line 1, column 4 (while parsing '\"a\\\"')");
  fails('fromjson', '{"a":1', "Unfinished JSON term at EOF at line 1, column 6 (while parsing '{\"a\":1')");
  fails('fromjson', '[1,2', "Unfinished JSON term at EOF at line 1, column 4 (while parsing '[1,2')");
  fails('fromjson', '{"a":1,', "Unfinished JSON term at EOF at line 1, column 7 (while parsing '{\"a\":1,')");
  fails('fromjson', '[1,', "Unfinished JSON term at EOF at line 1, column 3 (while parsing '[1,')");
  fails('fromjson', '{"a":', "Unfinished JSON term at EOF at line 1, column 5 (while parsing '{\"a\":')");
  fails('fromjson', '[[[[', "Unfinished JSON term at EOF at line 1, column 4 (while parsing '[[[[')");
  fails('fromjson', '{"a":{"b":', "Unfinished JSON term at EOF at line 1, column 10 (while parsing '{\"a\":{\"b\":')");
  fails('fromjson', '[[1]', "Unfinished JSON term at EOF at line 1, column 4 (while parsing '[[1]')");
  fails('fromjson', 'tru\n', "Invalid literal at line 2, column 0 (while parsing 'tru\n')");
  fails('fromjson', '[1,\n2', "Unfinished JSON term at EOF at line 2, column 1 (while parsing '[1,\n2')");
});

test('fromjson rejects a second value and an empty input', () => {
  fails('fromjson', 'null null', "Unexpected extra JSON values (while parsing 'null null')");
  fails('fromjson', 'true false', "Unexpected extra JSON values (while parsing 'true false')");
  fails('fromjson', '1 2', "Unexpected extra JSON values (while parsing '1 2')");
  fails('fromjson', '"a" "b"', "Unexpected extra JSON values (while parsing '\"a\" \"b\"')");
  fails('fromjson', '{} []', "Unexpected extra JSON values (while parsing '{} []')");
  fails('fromjson', '1 [2]', "Unexpected extra JSON values (while parsing '1 [2]')");
  fails('fromjson', '[1] [2]', "Unexpected extra JSON values (while parsing '[1] [2]')");
  fails('fromjson', '', "Expected JSON value (while parsing '')");
  fails('fromjson', ' ', "Expected JSON value (while parsing ' ')");
  fails('fromjson', '1 tru', "Invalid literal at EOF at line 1, column 5 (while parsing '1 tru')");
});

test('fromjson rejects bad string escapes and control characters', () => {
  fails('fromjson', '"a\\u"', "Invalid \\uXXXX escape at line 1, column 5 (while parsing '\"a\\u\"')");
  fails('fromjson', '"a\\u12"', "Invalid \\uXXXX escape at line 1, column 7 (while parsing '\"a\\u12\"')");
  fails('fromjson', '"a\\u12zz"', "Invalid characters in \\uXXXX escape at line 1, column 9 (while parsing '\"a\\u12zz\"')");
  fails('fromjson', '"a\\uD800"', "Invalid \\uXXXX\\uXXXX surrogate pair escape at line 1, column 9 (while parsing '\"a\\uD800\"')");
  fails('fromjson', '"\\uZZZZ"', "Invalid characters in \\uXXXX escape at line 1, column 8 (while parsing '\"\\uZZZZ\"')");
  fails('fromjson', '"a\\x"', "Invalid escape at line 1, column 5 (while parsing '\"a\\x\"')");
  fails('fromjson', '"\\q"', "Invalid escape at line 1, column 4 (while parsing '\"\\q\"')");
  fails('fromjson', '"a\nb"', "Invalid string: control characters from U+0000 through U+001F must be escaped at line 2, column 2 (while parsing '\"a\nb\"')");
  fails('fromjson', '"a\tb"', "Invalid string: control characters from U+0000 through U+001F must be escaped at line 1, column 5 (while parsing '\"a\tb\"')");
  fails('fromjson', '{"a": 1,}', "Expected another key-value pair at line 1, column 9 (while parsing '{\"a\": 1,}')");
  fails('fromjson', '[1,]', "Expected another array element at line 1, column 4 (while parsing '[1,]')");
  fails('fromjson', '{"a" 1}', "Expected separator between values at line 1, column 7 (while parsing '{\"a\" 1}')");
  fails('fromjson', '[1 2]', "Expected separator between values at line 1, column 5 (while parsing '[1 2]')");
});

test('fromjson needs a string input', () => {
  fails('fromjson', 5, 'number (5) only strings can be parsed');
  fails('fromjson', null, 'null (null) only strings can be parsed');
  fails('fromjson', true, 'boolean (true) only strings can be parsed');
  fails('fromjson', [1], 'array ([1]) only strings can be parsed');
});
