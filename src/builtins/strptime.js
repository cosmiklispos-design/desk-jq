// L76-strptime: strptime(fmt), fromdate and fromdateiso8601. The row is in
// DESIGN.md "Leaves". strptime skips white space before a number (not before
// %s or %G), reads at most a conversion's digits and stops early where one
// more digit would pass its range, and matches names case-blind, taking the
// longest that matches. It keeps a weekday it reads, fills the weekday and
// day of the year when the format gives a date (8 and 367 when it does not),
// and appends trailing whitespace as a ninth element. fromdate and
// fromdateiso8601 are strptime("%Y-%m-%dT%H:%M:%SZ") then mktime, as jq
// 1.8.2 has them. The parser lives in src/builtins/strptime-parse.js.

import { JqError } from '../core/errors.js';
import { defineBuiltin } from '../core/registry.js';
import { mktimeValue } from './time-parts.js';
import { Parser, CONVERSIONS, expandComposites, resolveFields, isSpace } from './strptime-parse.js';

function parseStrptime(input, format) {
  if (typeof input !== 'string' || typeof format !== 'string') {
    throw new JqError('strptime/1 requires string inputs and arguments');
  }
  const p = new Parser(input, format);
  const fmt = expandComposites(format);
  for (let k = 0; k < fmt.length; k++) {
    const ch = fmt[k];
    if (ch === ' ' || ch === '\t' || ch === '\n') {
      // White space in the format matches any amount in the input.
      p.skipSpace();
      continue;
    }
    if (ch !== '%') {
      if (p.s[p.i] !== ch) p.fail();
      p.i++;
      continue;
    }
    const c = fmt[++k];
    if (c === undefined) p.fail();
    const handler = CONVERSIONS[c];
    if (handler === undefined) {
      // An unknown conversion matches its literal "%x".
      if (!p.matchLiteral('%' + c)) p.fail();
    } else {
      handler(p);
    }
  }
  const out = resolveFields(p);
  // Trailing whitespace is a ninth element.
  if (p.i < p.s.length) {
    const rest = p.s.slice(p.i);
    if (rest.length > 0 && [...rest].every(isSpace)) out.push(rest);
    else p.fail();
  }
  return out;
}

export function strptimeValue(input, format) {
  return parseStrptime(input, format);
}

defineBuiltin({
  name: 'strptime', arity: 1,
  fn(input, fmt) { return strptimeValue(input, fmt); },
});

defineBuiltin({
  name: 'fromdate', arity: 0,
  fn(input) { return mktimeValue(strptimeValue(input, '%Y-%m-%dT%H:%M:%SZ')); },
});

defineBuiltin({
  name: 'fromdateiso8601', arity: 0,
  fn(input) { return mktimeValue(strptimeValue(input, '%Y-%m-%dT%H:%M:%SZ')); },
});
