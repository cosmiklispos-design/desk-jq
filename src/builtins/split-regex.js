// L72-split-regex: the builtins split(re; flags), splits(re) and splits(re; flags). Its row is in DESIGN.md
// "Leaves". `split(re; flags)` is `[splits(re; flags)]`; `splits` joins its flags as flags + "g" and yields the
// pieces between the matches. Offsets are code points, so the pieces are sliced from the input's code points.
// Both use the shared engine in regex.js (L70).

import { defineBuiltin } from '../core/registry.js';
import { evaluate } from '../core/eval.js';
import { compileRegex, findMatches, parseFlags, requireStringInput } from './regex.js';

/** The pieces of `input` split at `compiled`'s matches, as strings. */
function pieces(input, compiled) {
  const cps = [...input];
  const out = [];
  let prev = 0;
  for (const match of findMatches(input, compiled)) {
    out.push(cps.slice(prev, match.offset).join(''));
    prev = match.offset + match.length;
  }
  out.push(cps.slice(prev).join(''));
  return out;
}

function* splitsGen(input, closures, _env) {
  requireStringInput(input);
  const regex = [...evaluate(closures[0].node, input, closures[0].env)];
  const flagsList = closures[1] === undefined ? [undefined] : [...evaluate(closures[1].node, input, closures[1].env)];
  for (const pattern of regex) {
    for (const flags of flagsList) {
      parseFlags(flags ?? null);
      const joined = `${flags ?? ''}g`;
      const compiled = compileRegex(pattern, joined);
      yield* pieces(input, compiled);
    }
  }
}

function* splitGen(input, closures, _env) {
  requireStringInput(input);
  const regex = [...evaluate(closures[0].node, input, closures[0].env)];
  const flagsList = [...evaluate(closures[1].node, input, closures[1].env)];
  for (const pattern of regex) {
    for (const flags of flagsList) {
      parseFlags(flags ?? null);
      const joined = `${flags ?? ''}g`;
      const compiled = compileRegex(pattern, joined);
      yield pieces(input, compiled);
    }
  }
}

defineBuiltin({ name: 'split', arity: 2, gen: splitGen });
defineBuiltin({ name: 'splits', arity: 1, gen: splitsGen });
defineBuiltin({ name: 'splits', arity: 2, gen: splitsGen });
