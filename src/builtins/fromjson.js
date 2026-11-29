// L49-fromjson: the builtin fromjson, jq's JSON text parser (nan and NaN accepted, jq's own error messages). Its row
// is in DESIGN.md "Leaves".
//
// A faithful port of jq-1.8.2 src/jv_parse.c (MIT licence), non-streaming path only: the scanner classifies each
// character (whitespace, quote, structure, literal), a literal token is checked when a non-literal ends it, a
// string is decoded when its closing quote arrives (see json-string.js), and parse_token keeps a stack of open
// containers and object keys with a pending value in `next`. Columns count UTF-8 bytes, as the C scanner counts
// bytes; a newline resets the column to 0. Numbers are doubles in waves 1 to 3 (DESIGN.md "Values"), so an
// out-of-range exponent is Infinity and `inf` clamps to DBL_MAX, as jq's strtod does.

import { JqError } from '../core/errors.js';
import { describe } from '../core/messages.js';
import { defineBuiltin } from '../core/registry.js';
import { newObject } from '../core/value.js';
import { decodeJsonString } from './json-string.js';

const MAX_DEPTH = 10000;
const INVALID = Symbol('invalid');

// A JSON number token as jq's strtod reads it: nan and inf/infinity (any case, optional sign) are numbers too,
// inf clamping to DBL_MAX; the whole token must be consumed or it is not a number.
const NUMBER_TEXT = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;
const SPECIAL_NUMBER = /^([+-]?nan|[+-]?inf(inity)?)$/i;

/** The number a token reads, or undefined when it is not one. */
function parseNumberToken(token) {
  const special = SPECIAL_NUMBER.exec(token);
  if (special !== null) {
    const word = special[1].toLowerCase();
    if (word === 'nan' || word === '+nan' || word === '-nan') return NaN;
    return word.startsWith('-') ? -Number.MAX_VALUE : Number.MAX_VALUE;
  }
  if (NUMBER_TEXT.test(token)) return Number(token);
  return undefined;
}

/** jq's JSON text parser: the value of `text`, or a JqError worded as jq-1.8.2 words it. */
export function parseJsonText(text) {
  const input = text;
  let s = text;
  if (s.startsWith('\uFEFF')) s = s.slice(1);
  let line = 1;
  let column = 0;
  const stack = [];
  let next = INVALID;
  let token = '';
  let inString = false;
  let strEsc = false;
  let strContent = '';
  let result = INVALID;
  let hasResult = false;

  function fail(message) {
    throw new JqError(`${message} at line ${line}, column ${column} (while parsing '${input}')`);
  }
  function failEOF(message) {
    throw new JqError(`${message} at EOF at line ${line}, column ${column} (while parsing '${input}')`);
  }
  function failBare(message) {
    throw new JqError(`${message} (while parsing '${input}')`);
  }
  function hasNext() {
    return next !== INVALID;
  }
  function isObjectTop() {
    const top = stack[stack.length - 1];
    return top !== null && typeof top === 'object' && !Array.isArray(top);
  }
  // A value has arrived: two in a row with no separator between them is an error.
  function addValue(value) {
    if (hasNext()) fail('Expected separator between values');
    next = value;
  }
  // A top-level value has completed: the second one is an error, the first is kept.
  function checkDone() {
    if (stack.length === 0 && hasNext()) {
      if (hasResult) failBare('Unexpected extra JSON values');
      result = next;
      hasResult = true;
      next = INVALID;
    }
  }
  // jq's check_literal: a true/false/null word, or a number the whole token reads as.
  function checkLiteral(atEOF) {
    if (token.length === 0) return;
    const t = token;
    token = '';
    const bad = atEOF ? failEOF : fail;
    let pattern = null;
    let plen = 0;
    let value;
    if (t[0] === 't') {
      pattern = 'true';
      plen = 4;
      value = true;
    } else if (t[0] === 'f') {
      pattern = 'false';
      plen = 5;
      value = false;
    } else if (t[0] === "'") {
      bad("Invalid string literal; expected \", but got '");
    } else if (t[0] === 'n' && t.length > 1 && t[1] === 'u') {
      pattern = 'null';
      plen = 4;
      value = null;
    }
    if (pattern !== null) {
      if (t.length !== plen) bad('Invalid literal');
      for (let i = 0; i < plen; i += 1) {
        if (t[i] !== pattern[i]) bad('Invalid literal');
      }
      addValue(value);
      return;
    }
    const number = parseNumberToken(t);
    if (number === undefined) bad('Invalid numeric literal');
    addValue(number);
  }
  // jq's parse_token, one structure character at a time.
  function parseOpen(ch) {
    if (stack.length >= MAX_DEPTH) fail('Exceeds depth limit for parsing');
    if (hasNext()) fail('Expected separator between values');
    stack.push(ch === '[' ? [] : newObject());
  }
  function parseColon() {
    if (!hasNext()) fail("Expected string key before ':'");
    if (stack.length === 0 || !isObjectTop()) fail("':' not as part of an object");
    if (typeof next !== 'string') fail('Object keys must be strings');
    stack.push(next);
    next = INVALID;
  }
  function parseComma() {
    if (!hasNext()) fail("Expected value before ','");
    if (stack.length === 0) fail("',' not as part of an object or array");
    const top = stack[stack.length - 1];
    if (Array.isArray(top)) {
      top.push(next);
      next = INVALID;
    } else if (typeof top === 'string') {
      stack[stack.length - 2][top] = next;
      stack.pop();
      next = INVALID;
    } else {
      fail('Objects must consist of key:value pairs');
    }
  }
  function parseCloseBracket() {
    if (stack.length === 0 || !Array.isArray(stack[stack.length - 1])) fail("Unmatched ']'");
    const top = stack[stack.length - 1];
    if (hasNext()) {
      top.push(next);
      next = INVALID;
    } else if (top.length !== 0) {
      fail('Expected another array element');
    }
    next = stack.pop();
  }
  function parseCloseBrace() {
    if (stack.length === 0) fail("Unmatched '}'");
    if (hasNext()) {
      const top = stack[stack.length - 1];
      if (typeof top !== 'string') fail('Objects must consist of key:value pairs');
      stack[stack.length - 2][top] = next;
      stack.pop();
      next = INVALID;
    } else {
      const top = stack[stack.length - 1];
      if (!isObjectTop()) fail("Unmatched '}'");
      if (Object.keys(top).length !== 0) fail('Expected another key-value pair');
    }
    next = stack.pop();
  }
  function parseToken(ch) {
    if (ch === '[' || ch === '{') parseOpen(ch);
    else if (ch === ':') parseColon();
    else if (ch === ',') parseComma();
    else if (ch === ']') parseCloseBracket();
    else parseCloseBrace();
  }
  // One character while inside a string: the closing quote decodes it, anything else is content.
  function scanStringChar(ch) {
    if (ch === '"' && !strEsc) {
      const value = decodeJsonString(strContent, fail);
      strContent = '';
      inString = false;
      strEsc = false;
      addValue(value);
      checkDone();
    } else {
      strContent += ch;
      strEsc = ch === '\\' && !strEsc;
    }
  }
  // One character outside a string: whitespace and structure end a literal, a quote starts a string.
  function scanChar(ch) {
    if (inString) {
      scanStringChar(ch);
      return;
    }
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      checkLiteral(false);
      checkDone();
    } else if (ch === '"') {
      checkLiteral(false);
      checkDone();
      inString = true;
      strContent = '';
      strEsc = false;
    } else if (ch === '[' || ch === ']' || ch === '{' || ch === '}' || ch === ',' || ch === ':') {
      checkLiteral(false);
      checkDone();
      parseToken(ch);
      checkDone();
    } else {
      token += ch;
    }
  }

  let i = 0;
  while (i < s.length) {
    const cp = s.codePointAt(i);
    const ch = String.fromCodePoint(cp);
    const width = cp > 0xffff ? 2 : 1;
    i += width;
    if (ch === '\n') {
      line += 1;
      column = 0;
    } else {
      column += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
    }
    scanChar(ch);
  }
  if (inString) failEOF('Unfinished string');
  checkLiteral(true);
  if (stack.length !== 0) failEOF('Unfinished JSON term');
  if (hasResult && hasNext()) failBare('Unexpected extra JSON values');
  if (hasNext()) return next;
  if (hasResult) return result;
  failBare('Expected JSON value');
  return undefined;
}

defineBuiltin({
  name: 'fromjson',
  arity: 0,
  fn: (input) => {
    if (typeof input !== 'string') throw new JqError(`${describe(input)} only strings can be parsed`);
    return parseJsonText(input);
  },
});
