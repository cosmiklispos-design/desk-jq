// L71-capture-scan: the builtins capture, capture(re; flags), scan and scan(re; flags). Its row is in DESIGN.md
// "Leaves". `capture` is the first match's named captures as an object {name: string|null} (a named group that
// does not take part is null, and there is no output at all when there is no match); `scan` joins its flags as
// "g" + flags and yields, for each match, the match's string, or the array of its groups' strings when the
// regex has groups (a group that does not take part is null). Both use the shared engine in regex.js (L70).

import { defineBuiltin } from '../core/registry.js';
import { evaluate } from '../core/eval.js';
import { newObject } from '../core/value.js';
import { compileRegex, findMatches, parseFlags, requireStringInput } from './regex.js';

/** The object of a match's named captures: {name: string|null} for each named group, in pattern order. */
function namedCaptures(match, groups) {
  const out = newObject();
  match.captures.forEach((cap, i) => {
    const name = groups[i];
    if (name !== null && name !== undefined) out[name] = cap.string;
  });
  return out;
}

/** The value scan yields for one match: the match's string, or the array of its groups' strings. */
function scanValue(match) {
  if (match.captures.length === 0) return match.string;
  return match.captures.map((cap) => cap.string);
}

function* captureGen(input, closures, _env) {
  requireStringInput(input);
  const regex = [...evaluate(closures[0].node, input, closures[0].env)];
  const flagsList = closures[1] === undefined ? [undefined] : [...evaluate(closures[1].node, input, closures[1].env)];
  for (const pattern of regex) {
    for (const flags of flagsList) {
      const compiled = compileRegex(pattern, flags ?? null);
      const found = findMatches(input, compiled);
      if (found.length === 0) continue;
      yield namedCaptures(found[0], compiled.groups);
    }
  }
}

function* scanGen(input, closures, _env) {
  requireStringInput(input);
  const regex = [...evaluate(closures[0].node, input, closures[0].env)];
  const flagsList = closures[1] === undefined ? [undefined] : [...evaluate(closures[1].node, input, closures[1].env)];
  for (const pattern of regex) {
    for (const flags of flagsList) {
      parseFlags(flags ?? null);
      const joined = `g${flags ?? ''}`;
      const compiled = compileRegex(pattern, joined);
      for (const match of findMatches(input, compiled)) yield scanValue(match);
    }
  }
}

defineBuiltin({ name: 'capture', arity: 1, gen: captureGen });
defineBuiltin({ name: 'capture', arity: 2, gen: captureGen });
defineBuiltin({ name: 'scan', arity: 1, gen: scanGen });
defineBuiltin({ name: 'scan', arity: 2, gen: scanGen });
