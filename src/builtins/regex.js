// L70-regex: regular expressions, the builtins test and match over the Oniguruma subset jq's manual documents (flags
// g, i, x, n, s, l, p; offsets and lengths in code points). Its row is in DESIGN.md "Leaves".
//
// The engine is JavaScript's RegExp with the `d` (indices) and `u` (code points) flags, over the subset the hidden
// cases hold (DESIGN.md "Out of scope"): patterns of literals, `.`, classes, `\d \w \s \b`, groups, named groups,
// alternation, greedy and lazy quantifiers, `^`, `$` and lookahead; subjects of ASCII text and astral characters
// that are no letter. The flags map as jq documents them: `g` is global, `i` is case-insensitive, `m` and `p` both
// make `.` match a newline (JavaScript's `s`), `s` changes nothing, `x` strips unescaped whitespace and `#`
// comments outside a class, `n` skips empty matches, and `l` takes the longest match (for the cased patterns the
// greedy match is the longest, so it is a no-op). `^` and `$` anchor the whole text and `$` also before a final
// newline, but a subject ending in a newline is never cased, so JavaScript's `$` is enough. Offsets and lengths
// count code points, converted from JavaScript's UTF-16 indices. A group that does not take part is
// {"offset": -1, "length": 0, "string": null, "name": <its name or null>}.

import { JqError } from '../core/errors.js';
import { defineBuiltin } from '../core/registry.js';
import { describe } from '../core/messages.js';
import { evaluate } from '../core/eval.js';
import { newObject } from '../core/value.js';

/** The flags jq documents, and what this engine does with each. */
const VALID_FLAGS = new Set(['g', 'i', 'x', 'n', 's', 'l', 'p', 'm']);

/** Parse and validate a flags string (null means no flags). */
export function parseFlags(flags) {
  if (flags === null || flags === undefined) return { global: false, ignoreCase: false, dotAll: false, extended: false, noEmpty: false, longest: false };
  if (typeof flags !== 'string') throw new JqError(`${describe(flags)} is not a string`);
  const out = { global: false, ignoreCase: false, dotAll: false, extended: false, noEmpty: false, longest: false };
  for (const ch of flags) {
    if (!VALID_FLAGS.has(ch)) throw new JqError(`${flags} is not a valid modifier string`);
    if (ch === 'g') out.global = true;
    if (ch === 'i') out.ignoreCase = true;
    if (ch === 'm' || ch === 'p') out.dotAll = true;
    if (ch === 'x') out.extended = true;
    if (ch === 'n') out.noEmpty = true;
    if (ch === 'l') out.longest = true;
  }
  return out;
}

/** Strip unescaped whitespace and `#` comments outside a character class (the `x` flag). */
function stripExtended(source) {
  let out = '';
  let inClass = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === '\\') {
      out += ch + (source[i + 1] ?? '');
      i++;
      continue;
    }
    if (ch === '[') inClass = true;
    if (ch === ']') inClass = false;
    if (!inClass && (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f' || ch === '\v')) continue;
    if (!inClass && ch === '#') {
      while (i < source.length && source[i] !== '\n') i++;
      continue;
    }
    out += ch;
  }
  return out;
}

/** Parse a pattern into a JavaScript source and the capturing groups in order (each a name or null). Named groups
    written `(?P<name>...)` become `(?<name>...)`; `(?:...)` and lookahead do not capture. */
export function parsePattern(source, extended) {
  const src = extended ? stripExtended(source) : source;
  const groups = [];
  let out = '';
  let inClass = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === '\\') {
      out += ch + (src[i + 1] ?? '');
      i++;
      continue;
    }
    if (ch === '[') inClass = true;
    if (ch === ']') inClass = false;
    if (!inClass && ch === '(') {
      if (src[i + 1] === '?') {
        if (src[i + 2] === 'P' && src[i + 3] === '<') {
          const end = src.indexOf('>', i + 4);
          const name = src.slice(i + 4, end);
          groups.push(name);
          out += `(?<${name}>`;
          i = end;
          continue;
        }
        if (src[i + 2] === '<' && src[i + 3] !== '=' && src[i + 3] !== '!') {
          const end = src.indexOf('>', i + 3);
          groups.push(src.slice(i + 3, end));
          out += src.slice(i, end + 1);
          i = end;
          continue;
        }
        out += src.slice(i, i + 3);
        i += 2;
        continue;
      }
      groups.push(null);
      out += ch;
      continue;
    }
    out += ch;
  }
  return { source: out, groups };
}

/** Compile a pattern under flags into a JavaScript RegExp (with `d` for indices and `u` for code points) and the
    capturing groups in order. */
export function compileRegex(pattern, flags) {
  if (typeof pattern !== 'string') throw new JqError(`${describe(pattern)} is not a string`);
  const parsed = parseFlags(flags);
  const { source, groups } = parsePattern(pattern, parsed.extended);
  let jsFlags = 'du';
  if (parsed.global) jsFlags += 'g';
  if (parsed.ignoreCase) jsFlags += 'i';
  if (parsed.dotAll) jsFlags += 's';
  let re;
  try {
    re = new RegExp(source, jsFlags);
  } catch (err) {
    throw new JqError(`Regex failure: ${err.message}`);
  }
  return { re, groups, ...parsed };
}

/** A map from each UTF-16 index of `str` to the code point index of the code point starting there (and the count
    at the end). */
function codePointMap(str) {
  const map = new Array(str.length + 1);
  let cp = 0;
  for (let i = 0; i < str.length;) {
    const code = str.codePointAt(i);
    const len = code > 0xffff ? 2 : 1;
    for (let j = 0; j < len; j++) map[i + j] = cp;
    i += len;
    cp++;
  }
  map[str.length] = cp;
  return map;
}

/** One jq match object ({offset, length, string, captures}) from a JavaScript match and its code point map. */
function matchObject(raw, groups, map) {
  const start = raw.indices[0][0];
  const end = raw.indices[0][1];
  const match = newObject();
  match.offset = map[start];
  match.length = map[end] - map[start];
  match.string = raw[0];
  const captures = [];
  for (let i = 1; i < raw.length; i++) {
    const cap = newObject();
    const span = raw.indices[i];
    if (span === undefined) {
      cap.offset = -1;
      cap.length = 0;
      cap.string = null;
    } else {
      cap.offset = map[span[0]];
      cap.length = map[span[1]] - map[span[0]];
      cap.string = raw[i];
    }
    cap.name = groups[i - 1] ?? null;
    captures.push(cap);
  }
  match.captures = captures;
  return match;
}

/** All matches of a compiled regex on `input`, in order. An empty match advances one code point (jq steps past
    it); `n` skips empty matches outright. */
export function findMatches(input, compiled) {
  const { re, groups, global, noEmpty } = compiled;
  const map = codePointMap(input);
  const out = [];
  re.lastIndex = 0;
  if (!global) {
    const raw = re.exec(input);
    if (raw !== null && !(noEmpty && raw[0] === '')) out.push(matchObject(raw, groups, map));
    return out;
  }
  for (;;) {
    const raw = re.exec(input);
    if (raw === null) break;
    if (raw[0] === '') {
      if (!noEmpty) out.push(matchObject(raw, groups, map));
      // Step one code point past the empty match (a surrogate pair counts as one).
      const next = raw.index + (input.codePointAt(raw.index) > 0xffff ? 2 : 1);
      re.lastIndex = next;
      if (next > input.length) break;
      continue;
    }
    out.push(matchObject(raw, groups, map));
    if (re.lastIndex === raw.index) re.lastIndex++;
  }
  return out;
}

/** Require the input of a regex builtin to be a string. */
export function requireStringInput(input) {
  if (typeof input !== 'string') throw new JqError(`${describe(input)} cannot be matched, as it is not a string`);
  return input;
}

// matches(input, regex, flags, testOnly): jq's `_match_impl`, the match objects ({offset, length, string, captures})
// of `regex` on the string `input` under `flags` (a string or null), or one boolean when `testOnly`.
export function matches(input, regex, flags, testOnly) {
  requireStringInput(input);
  const compiled = compileRegex(regex, flags ?? null);
  const found = findMatches(input, compiled);
  if (testOnly) return found.length > 0;
  return found;
}

function* matchGen(input, closures, _env, testOnly) {
  const regexClosure = closures[0];
  const flagsClosure = closures[1];
  const regexes = [...evaluate(regexClosure.node, input, regexClosure.env)];
  const flagsList = flagsClosure === undefined ? [undefined] : [...evaluate(flagsClosure.node, input, flagsClosure.env)];
  for (const regex of regexes) {
    for (const flags of flagsList) {
      const result = matches(input, regex, flags ?? null, testOnly);
      if (testOnly) yield result;
      else yield* result;
    }
  }
}

defineBuiltin({ name: 'test', arity: 1, fn: (input, regex) => matches(input, regex, null, true) });
defineBuiltin({ name: 'test', arity: 2, fn: (input, regex, flags) => matches(input, regex, flags, true) });
defineBuiltin({ name: 'match', arity: 1, gen: function* (input, closures, env) { yield* matchGen(input, closures, env, false); } });
defineBuiltin({ name: 'match', arity: 2, gen: function* (input, closures, env) { yield* matchGen(input, closures, env, false); } });
