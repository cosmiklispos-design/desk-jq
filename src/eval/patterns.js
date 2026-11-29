// L24-destructure: array and object patterns after `as`, in reduce and in foreach (DESIGN.md "Patterns" and
// "Leaves"). An array pattern indexes the value by each position in turn, binding the element — a missing element
// binds null, and a value that cannot be indexed raises jq's index error (null indexes to null, as L06-access's
// indexValue does). An object pattern evaluates each key with the destructured value as `.` and indexes by it; a
// `{$name}` entry binds the whole value at that key, and a `{$name: p}` entry binds it and matches `p` against it.
// A constant key that is not a string is a compile error, as object construction's is (L08-collections). An empty
// `[]` or `{}` pattern is a syntax error, as jq's parser refuses it. The matchers return Envs through core's
// destructure, so a name bound twice keeps its last value.

import { evaluate } from '../core/eval.js';
import { destructure } from '../core/patterns.js';
import { describe } from '../core/messages.js';
import { definePattern, defineSyntax, syntaxOf } from '../core/registry.js';
import { indexValue } from './access.js';
import { constantValue } from './collections/constant.js';
import { parsePattern } from './variables.js';

function literal(value) {
  return { kind: 'Literal', value };
}

function parseArrayPattern(p) {
  const elements = [];
  if (p.at(']')) p.fail('an array pattern needs at least one element');
  do {
    elements.push(parsePattern(p));
  } while (p.accept(','));
  p.expect(']');
  return { kind: 'ArrayPattern', elements };
}

// An object pattern's key: an identifier or keyword reads as its string, a string as its template, a parenthesized
// query as itself (a constant one must be a string).
function patternKey(p, token) {
  if (token.type === 'ident' || token.type === 'keyword') return literal(token.value);
  if (token.type === 'string') return syntaxOf('prefix', 'string')(p, token);
  p.fail('expected an object pattern key');
  return null;
}

function parseObjectEntry(p) {
  if (p.accept('(')) {
    const key = p.parseQuery();
    p.expect(')');
    p.expect(':');
    const folded = constantValue(key);
    if (folded !== undefined && typeof folded !== 'string') p.fail(`Cannot use ${describe(folded)} as object key`);
    return { key, bind: null, pattern: parsePattern(p) };
  }
  const token = p.next();
  if (token.type === 'binding') {
    const key = literal(token.value);
    if (!p.accept(':')) return { key, bind: token.value, pattern: null };
    return { key, bind: token.value, pattern: parsePattern(p) };
  }
  const key = patternKey(p, token);
  p.expect(':');
  return { key, bind: null, pattern: parsePattern(p) };
}

function parseObjectPattern(p) {
  const entries = [];
  if (p.at('}')) p.fail('an object pattern needs at least one entry');
  do {
    entries.push(parseObjectEntry(p));
  } while (p.accept(','));
  p.expect('}');
  return { kind: 'ObjectPattern', entries };
}

defineSyntax('pattern', '[', parseArrayPattern);
defineSyntax('pattern', '{', parseObjectPattern);

/** Each Env that binding `pattern` (ArrayPattern) to `value` gives, element by element, left to right. */
export function matchArrayPattern(pattern, value, env) {
  let envs = [env];
  for (let i = 0; i < pattern.elements.length; i++) {
    const element = indexValue(value, i);
    const next = [];
    for (const e of envs) next.push(...destructure(pattern.elements[i], element, e));
    envs = next;
  }
  return envs;
}

/** Each Env that binding `pattern` (ObjectPattern) to `value` gives, entry by entry, left to right. */
export function matchObjectPattern(pattern, value, env) {
  let envs = [env];
  for (const entry of pattern.entries) {
    const next = [];
    for (const key of evaluate(entry.key, value, env)) {
      const element = indexValue(value, key);
      for (const e of envs) {
        const bound = entry.bind === null ? e : e.withVar(entry.bind, element);
        next.push(...(entry.pattern === null ? [bound] : destructure(entry.pattern, element, bound)));
      }
    }
    envs = next;
  }
  return envs;
}

definePattern('ArrayPattern', matchArrayPattern);
definePattern('ObjectPattern', matchObjectPattern);
