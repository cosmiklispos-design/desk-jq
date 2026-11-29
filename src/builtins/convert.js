// L48-convert: the builtins tostring, tojson, tonumber and toboolean. Its row is in DESIGN.md "Leaves".

import { dump } from '../core/dump.js';
import { JqError } from '../core/errors.js';
import { describe } from '../core/messages.js';
import { defineBuiltin } from '../core/registry.js';
import { renderText } from '../eval/basics.js';

// A JSON number's text, with a leading `+` allowed, as jq's tonumber reads it: jq 1.8 does NOT allow surrounding
// whitespace (its examples delete " 4" and "5 "), though jq 1.7 did.
const NUMBER_TEXT = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;
// The non-JSON numbers jq's tonumber also reads: nan, inf and infinity, with an optional sign.
const SPECIAL_NUMBER = /^([+-]?nan|[+-]?inf(inity)?)$/i;

/** jq's tonumber: a number is itself; a string is read as a number; anything else cannot be parsed as one. */
function toNumber(input) {
  if (typeof input === 'number') return input;
  if (typeof input !== 'string') throw new JqError(`${describe(input)} cannot be parsed as a number`);
  if (NUMBER_TEXT.test(input)) return Number(input);
  const special = SPECIAL_NUMBER.exec(input);
  if (special !== null) {
    const word = special[1].toLowerCase();
    if (word === 'nan' || word === '+nan' || word === '-nan') return NaN;
    // jq's strtod clamps an infinite result to DBL_MAX, it is not Infinity.
    return word.startsWith('-') ? -Number.MAX_VALUE : Number.MAX_VALUE;
  }
  throw new JqError(`${describe(input)} cannot be parsed as a number`);
}

/** jq's toboolean: a boolean is itself; a string is exactly "true" or "false"; anything else cannot be parsed. */
function toBoolean(input) {
  if (typeof input === 'boolean') return input;
  if (input === 'true') return true;
  if (input === 'false') return false;
  throw new JqError(`${describe(input)} cannot be parsed as a boolean`);
}

defineBuiltin({ name: 'tostring', arity: 0, fn: (input) => renderText(input) });
defineBuiltin({ name: 'tojson', arity: 0, fn: (input) => dump(input) });
defineBuiltin({ name: 'tonumber', arity: 0, fn: (input) => toNumber(input) });
defineBuiltin({ name: 'toboolean', arity: 0, fn: (input) => toBoolean(input) });
