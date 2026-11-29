// L76-strptime: the parser behind strptime. Its row is in DESIGN.md "Leaves".
// This is the leaf's helper file, imported by src/builtins/strptime.js: the
// Parser state, the composite-format expansion, the conversion dispatch table
// (a table, not a switch, so no function blows the complexity gate) and the
// field resolution that runs once the format is consumed.

import { JqError } from '../core/errors.js';
import { gmtimeValue, daysFromCivil, civilFromDays, dayOfYear } from './time-parts.js';

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEEKDAYS_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MONTHS_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function isSpace(ch) {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f' || ch === '\v';
}
function isDigit(ch) {
  return ch !== undefined && ch >= '0' && ch <= '9';
}

// The parser state: the input string, the position in it, the fields being
// built, and which of them the format set.
export class Parser {
  constructor(input, format) {
    this.s = input;
    this.i = 0;
    this.fmt = format;
    this.fields = { year: 1900, month: 0, day: 0, hour: 0, min: 0, sec: 0, wday: 8, yday: 367 };
    this.set = { year: false, month: false, day: false, yday: false, wday: false, hour: false, min: false, sec: false, epoch: false };
    this.century = null;
    this.hour12 = null;
    this.ampm = null;
    this.tzOffset = 0;
  }
  fail() {
    throw new JqError(`date ${JSON.stringify(this.s)} does not match format ${JSON.stringify(this.fmt)}`);
  }
  skipSpace() {
    while (this.i < this.s.length && isSpace(this.s[this.i])) this.i++;
  }
  // Read a number of at most `maxDigits` digits, stopping early where one
  // more digit would pass `max`. Returns null when no digit is present.
  readNumber(maxDigits, max) {
    let value = 0;
    let n = 0;
    while (n < maxDigits && isDigit(this.s[this.i])) {
      const d = this.s.charCodeAt(this.i) - 48;
      if (value * 10 + d > max) break;
      value = value * 10 + d;
      this.i++;
      n++;
    }
    return n === 0 ? null : value;
  }
  // Match a name from `names` case-blind, taking the longest that matches.
  matchName(names) {
    const rest = this.s.slice(this.i).toLowerCase();
    let best = -1;
    let bestLen = 0;
    for (let k = 0; k < names.length; k++) {
      const name = names[k].toLowerCase();
      if (rest.startsWith(name) && name.length > bestLen) {
        best = k;
        bestLen = name.length;
      }
    }
    if (best < 0) return null;
    this.i += bestLen;
    return best;
  }
  matchLiteral(lit) {
    if (this.s.startsWith(lit, this.i)) {
      this.i += lit.length;
      return true;
    }
    return false;
  }
}

// The composite conversions and their sub-formats.
const COMPOSITE = {
  c: '%a %b %e %T %Y',
  D: '%m/%d/%y',
  F: '%Y-%m-%d',
  r: '%I:%M:%S %p',
  R: '%H:%M',
  T: '%H:%M:%S',
  x: '%m/%d/%y',
  X: '%H:%M:%S',
};

export function expandComposites(format) {
  let fmt = '';
  for (let k = 0; k < format.length; k++) {
    if (format[k] === '%' && COMPOSITE[format[k + 1]] !== undefined) {
      fmt += COMPOSITE[format[k + 1]];
      k++;
    } else {
      fmt += format[k];
    }
  }
  return fmt;
}

// A numeric conversion: skip white space (unless `skip` is false, as for %G
// and %s), read up to `digits` digits stopping where one more would pass
// `max`, require at least `min`, then call `set`.
function numeric(p, digits, max, min, set, skip = true) {
  if (skip) p.skipSpace();
  const v = p.readNumber(digits, max);
  if (v === null || v < min) p.fail();
  set(p, v);
}
function year2(p, v) {
  p.fields.year = v >= 69 ? 1900 + v : 2000 + v;
  p.set.year = true;
}
function weekdayName(p) {
  const v = p.matchName([...WEEKDAYS_ABBR, ...WEEKDAYS]);
  if (v === null) p.fail();
  p.fields.wday = v % 7;
  p.set.wday = true;
}
function monthName(p) {
  const v = p.matchName([...MONTHS_ABBR, ...MONTHS]);
  if (v === null) p.fail();
  p.fields.month = v % 12;
  p.set.month = true;
}
function ampm(p) {
  const rest = p.s.slice(p.i).toLowerCase();
  if (rest.startsWith('am')) { p.ampm = 'am'; p.i += 2; }
  else if (rest.startsWith('pm')) { p.ampm = 'pm'; p.i += 2; }
  else p.fail();
}
function weekNumber(p) {
  p.skipSpace();
  if (p.readNumber(2, 53) === null) p.fail();
}
function epochSeconds(p) {
  let neg = false;
  if (p.s[p.i] === '-') { neg = true; p.i++; }
  else if (p.s[p.i] === '+') { p.i++; }
  const v = p.readNumber(20, Number.MAX_SAFE_INTEGER);
  if (v === null) p.fail();
  const g = gmtimeValue(neg ? -v : v);
  p.fields.year = g[0];
  p.fields.month = g[1];
  p.fields.day = g[2];
  p.fields.hour = g[3];
  p.fields.min = g[4];
  p.fields.sec = Math.trunc(g[5]);
  p.fields.wday = g[6];
  p.fields.yday = g[7];
  p.set.year = p.set.month = p.set.day = p.set.hour = p.set.min = p.set.sec = true;
  p.set.epoch = true;
}
function tzOffset(p) {
  const m = /^[+-]\d{4}/.exec(p.s.slice(p.i));
  if (!m) p.fail();
  const sign = m[0][0] === '-' ? -1 : 1;
  const hh = parseInt(m[0].slice(1, 3), 10);
  const mm = parseInt(m[0].slice(3, 5), 10);
  p.tzOffset = sign * (hh * 3600 + mm * 60);
  p.i += 5;
}
function tzName(p) {
  // Out of scope per DESIGN.md; accept a run of letters.
  const m = /^[A-Za-z]+/.exec(p.s.slice(p.i));
  if (!m) p.fail();
  p.i += m[0].length;
}

// The conversion dispatch table: each conversion is a handler on the Parser.
export const CONVERSIONS = {
  '%': (p) => { if (p.s[p.i] !== '%') p.fail(); p.i++; },
  n: (p) => p.skipSpace(),
  t: (p) => p.skipSpace(),
  Y: (p) => numeric(p, 4, 9999, 0, (q, v) => { q.fields.year = v; q.set.year = true; }),
  y: (p) => numeric(p, 2, 99, 0, year2),
  C: (p) => numeric(p, 2, 99, 0, (q, v) => { q.century = v; }),
  m: (p) => numeric(p, 2, 12, 1, (q, v) => { q.fields.month = v - 1; q.set.month = true; }),
  d: (p) => numeric(p, 2, 31, 1, (q, v) => { q.fields.day = v; q.set.day = true; }),
  e: (p) => numeric(p, 2, 31, 1, (q, v) => { q.fields.day = v; q.set.day = true; }),
  j: (p) => numeric(p, 3, 366, 1, (q, v) => { q.fields.yday = v - 1; q.set.yday = true; }),
  H: (p) => numeric(p, 2, 23, 0, (q, v) => { q.fields.hour = v; q.set.hour = true; }),
  I: (p) => numeric(p, 2, 12, 1, (q, v) => { q.hour12 = v; q.set.hour = true; }),
  M: (p) => numeric(p, 2, 59, 0, (q, v) => { q.fields.min = v; q.set.min = true; }),
  S: (p) => numeric(p, 2, 60, 0, (q, v) => { q.fields.sec = v; q.set.sec = true; }),
  w: (p) => numeric(p, 1, 6, 0, (q, v) => { q.fields.wday = v; q.set.wday = true; }),
  u: (p) => numeric(p, 1, 7, 1, (q, v) => { q.fields.wday = v % 7; q.set.wday = true; }),
  U: weekNumber,
  W: weekNumber,
  V: weekNumber,
  G: (p) => numeric(p, 4, 9999, 0, (q, v) => { q.fields.year = v; q.set.year = true; }, false),
  g: (p) => numeric(p, 2, 99, 0, year2),
  p: ampm,
  P: ampm,
  a: weekdayName,
  A: weekdayName,
  b: monthName,
  B: monthName,
  h: monthName,
  s: epochSeconds,
  z: tzOffset,
  Z: tzName,
};

// Resolve the 12-hour clock, the century and a day of the year into fields,
// then fill the weekday and day of the year when the format gave a date.
export function resolveFields(p) {
  if (p.hour12 !== null) {
    let h = p.hour12 % 12;
    if (p.ampm === 'pm') h += 12;
    p.fields.hour = h;
  }
  if (p.century !== null) {
    const yy = p.fields.year % 100;
    p.fields.year = p.century * 100 + (p.set.year ? yy : 0);
    p.set.year = true;
  }
  if (p.set.yday && !p.set.month && !p.set.day) {
    const y = p.fields.year;
    const [yy, mm, dd] = civilFromDays(daysFromCivil(y, 1, 1) + p.fields.yday);
    p.fields.year = yy;
    p.fields.month = mm - 1;
    p.fields.day = dd;
    p.set.month = true;
    p.set.day = true;
  }
  const f = p.fields;
  if (p.set.year || p.set.month || p.set.day || p.set.yday) {
    const days = daysFromCivil(f.year, f.month + 1, f.day);
    if (!p.set.wday) f.wday = (((days + 4) % 7) + 7) % 7;
    f.yday = dayOfYear(f.year, f.month + 1, f.day);
  }
  return [f.year, f.month, f.day, f.hour, f.min, f.sec, f.wday, f.yday];
}
