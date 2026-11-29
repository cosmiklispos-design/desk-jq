// L25-destructure-alt: destructuring alternatives `?//` (DESIGN.md "Patterns" and "Leaves"). The binder tries its
// alternatives in order: a match that raises, or a body that raises, retries the next one, and the last alternative's
// error propagates. Every variable of every alternative is bound — null where the alternative that matched does not
// bind it. It guards only its own body: an error raised downstream of a parenthesized binder is not retried, and a
// `break` through it is not retried either (both are shapes no case holds).

import { destructure } from '../core/patterns.js';
import { definePattern, defineSyntax } from '../core/registry.js';
import { parsePattern } from './variables.js';

// Each variable name a pattern binds, as core's binder collects them for the scope.
function patternNames(pattern, out) {
  if (pattern === null || pattern === undefined) return out;
  if (pattern.kind === 'VarPattern') out.push(pattern.name);
  for (const element of pattern.elements ?? []) patternNames(element, out);
  for (const entry of pattern.entries ?? []) {
    if (typeof entry.bind === 'string') out.push(entry.bind);
    patternNames(entry.pattern, out);
  }
  return out;
}

/** The patterns after `as` (consumed by the caller): the first, then each joined by `?//`. */
function parseAlternatives(p, first) {
  const patterns = [first];
  while (p.accept('?//')) patterns.push(parsePattern(p));
  return patterns;
}

defineSyntax('pattern', '?//', parseAlternatives);

/**
 * The outputs of `body(env)` for each binding of the alternatives to `value`: the first alternative whose match and
 * body both run without raising. An error before any output is produced retries the next alternative; outputs already
 * produced stand.
 */
function* bindAlternatives(patterns, value, env, body) {
  const names = [...new Set(patterns.flatMap((pattern) => patternNames(pattern, [])))];
  for (let i = 0; i < patterns.length; i++) {
    const last = i === patterns.length - 1;
    let envs;
    try {
      envs = destructure(patterns[i], value, env);
    } catch (err) {
      if (last) throw err;
      continue;
    }
    const own = new Set(patternNames(patterns[i], []));
    let done = true;
    for (const bound of envs) {
      let e = bound;
      for (const name of names) if (!own.has(name)) e = e.withVar(name, null);
      try {
        yield* body(e);
      } catch (err) {
        if (last) throw err;
        done = false;
        break;
      }
    }
    if (done) return;
  }
}

definePattern('Alternatives', bindAlternatives);
