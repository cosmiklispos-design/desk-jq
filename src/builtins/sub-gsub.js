// L73-sub-gsub: the builtins sub and gsub with two and three arguments, named captures bound as the replacement's
// input, a replacement that yields a stream. Its row is in DESIGN.md "Leaves". `sub(re; f)` replaces the first
// match and `gsub(re; f)` every match; the three-argument forms are `sub(re; f; flags)` and `gsub(re; f;
// flags)`, flags last. The replacement filter runs on the object of the match's named captures. One of several
// outputs gives as many results, the result of index i replacing every match by that match's output i; a
// replacement with no output gives the input unchanged. The pieces and the replacements are joined by jq's `+`,
// so a replacement that is no string raises the `+` operator's message. Both use the shared engine in
// regex.js (L70).

import { defineBuiltin } from '../core/registry.js';
import { evaluate } from '../core/eval.js';
import { newObject } from '../core/value.js';
import { add } from '../eval/additive.js';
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

/** The results of replacing `matches` in `input` by the outputs of `replacement` on each match's captures.
// `matches` are the match objects (code point offsets); `cps` is the input's code points. One result per
// output index; a match with no output at an index keeps its text, and if every match has no output the input
// is returned unchanged. */
function* replaceResults(input, matches, groups, replacement) {
  const cps = [...input];
  const perMatch = matches.map((match) => [...evaluate(replacement.node, namedCaptures(match, groups), replacement.env)]);
  const max = perMatch.reduce((m, outs) => Math.max(m, outs.length), 0);
  if (max === 0) {
    yield input;
    return;
  }
  for (let i = 0; i < max; i++) {
    let result = '';
    let prev = 0;
    for (let k = 0; k < matches.length; k++) {
      const match = matches[k];
      result = add(result, cps.slice(prev, match.offset).join(''));
      const rep = perMatch[k][i];
      result = add(result, rep === undefined ? match.string : rep);
      prev = match.offset + match.length;
    }
    result = add(result, cps.slice(prev).join(''));
    yield result;
  }
}

function* subGen(input, closures, _env, global) {
  requireStringInput(input);
  const regex = [...evaluate(closures[0].node, input, closures[0].env)];
  const replacement = closures[1];
  const flagsList = closures[2] === undefined ? [undefined] : [...evaluate(closures[2].node, input, closures[2].env)];
  for (const pattern of regex) {
    for (const flags of flagsList) {
      parseFlags(flags ?? null);
      const joined = global ? `${flags ?? ''}g` : flags ?? null;
      const compiled = compileRegex(pattern, joined);
      const found = findMatches(input, compiled);
      const targets = global ? found : found.slice(0, 1);
      yield* replaceResults(input, targets, compiled.groups, replacement);
    }
  }
}

defineBuiltin({ name: 'sub', arity: 2, gen: function* (input, closures, env) { yield* subGen(input, closures, env, false); } });
defineBuiltin({ name: 'sub', arity: 3, gen: function* (input, closures, env) { yield* subGen(input, closures, env, false); } });
defineBuiltin({ name: 'gsub', arity: 2, gen: function* (input, closures, env) { yield* subGen(input, closures, env, true); } });
defineBuiltin({ name: 'gsub', arity: 3, gen: function* (input, closures, env) { yield* subGen(input, closures, env, true); } });
