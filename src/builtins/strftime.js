// L75-strftime: strftime(fmt), todate and todateiso8601. Time is UTC. The
// row is in DESIGN.md "Leaves". strftime normalises its array first (a number
// input goes through gmtime), writes the C99 conversions plus %s, and %Z
// writes GMT. Its output holds at most length(format) + 99 bytes, else it
// raises `strftime/1: unknown system failure`. todate and todateiso8601 are
// gmtime then strftime("%Y-%m-%dT%H:%M:%SZ").

import { JqError } from '../core/errors.js';
import { defineBuiltin } from '../core/registry.js';
import { gmtimeValue, fieldsToEpoch, daysFromCivil, dayOfYear } from './time-parts.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pad2(n) {
  const s = String(n);
  return s.length >= 2 ? s : '0' + s;
}
function pad3(n) {
  const s = String(n);
  return s.length >= 3 ? s : '000'.slice(0, 3 - s.length) + s;
}
function padSpace2(n) {
  const s = String(n);
  return s.length >= 2 ? s : ' ' + s;
}
// The UTF-8 byte length of a string.
function byteLength(s) {
  let n = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    n += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return n;
}

// The ISO week (year, week) for a civil date, by the Thursday rule.
function isoWeek(year, month, day) {
  const yday0 = dayOfYear(year, month, day);
  const wday = (((daysFromCivil(year, month, day) + 4) % 7) + 7) % 7;
  const wdayMon = (wday + 6) % 7;
  const thuYday0 = yday0 - wdayMon + 3;
  let isoYear = year;
  let thuDay = thuYday0;
  if (thuYday0 < 0) {
    isoYear = year - 1;
    thuDay = thuYday0 + (isLeap(isoYear) ? 366 : 365);
  } else {
    const daysInYear = isLeap(year) ? 366 : 365;
    if (thuYday0 >= daysInYear) {
      isoYear = year + 1;
      thuDay = thuYday0 - daysInYear;
    }
  }
  return [isoYear, Math.floor(thuDay / 7) + 1];
}
function isLeap(y) {
  return y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
}

// Week number with Sunday (%U) or Monday (%W) as the first day of the week.
// Days before the first such weekday of the year are week 0.
function weekNumber(year, month, day, mondayFirst) {
  const yday0 = dayOfYear(year, month, day);
  const jan1Wday = (((daysFromCivil(year, 1, 1) + 4) % 7) + 7) % 7;
  const first = mondayFirst ? (7 - ((jan1Wday + 6) % 7)) % 7 : (7 - jan1Wday) % 7;
  if (yday0 < first) return 0;
  return Math.floor((yday0 - first) / 7) + 1;
}

// The C99 conversions plus %s, each a function of the derived fields. A
// dispatch table keeps formatTime small: a switch over thirty conversions
// would blow the complexity gate.
function conversions(ctx) {
  const { year, month0, month, day, hour, minute, sec, yday, hour12, wday, isoYear, isoWeekNum, epoch } = ctx;
  const yy = ((year % 100) + 100) % 100;
  const ampm = hour < 12 ? 'AM' : 'PM';
  return {
    '%': () => '%',
    n: () => '\n',
    t: () => '\t',
    Y: () => String(year).padStart(4, '0'),
    y: () => pad2(yy),
    C: () => pad2(Math.floor(year / 100)),
    m: () => pad2(month),
    d: () => pad2(day),
    e: () => padSpace2(day),
    j: () => pad3(yday),
    H: () => pad2(hour),
    I: () => pad2(hour12),
    k: () => padSpace2(hour),
    l: () => padSpace2(hour12),
    M: () => pad2(minute),
    S: () => pad2(sec),
    p: () => ampm,
    P: () => ampm.toLowerCase(),
    w: () => String(wday),
    u: () => String(wday === 0 ? 7 : wday),
    a: () => WEEKDAYS_ABBR[wday],
    A: () => WEEKDAYS[wday],
    b: () => MONTHS_ABBR[month0],
    h: () => MONTHS_ABBR[month0],
    B: () => MONTHS[month0],
    U: () => pad2(weekNumber(year, month, day, false)),
    W: () => pad2(weekNumber(year, month, day, true)),
    V: () => pad2(isoWeekNum),
    G: () => String(isoYear).padStart(4, '0'),
    g: () => pad2(((isoYear % 100) + 100) % 100),
    c: () => `${WEEKDAYS_ABBR[wday]} ${MONTHS_ABBR[month0]} ${padSpace2(day)} ${pad2(hour)}:${pad2(minute)}:${pad2(sec)} ${year}`,
    D: () => `${pad2(month)}/${pad2(day)}/${pad2(yy)}`,
    F: () => `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`,
    r: () => `${pad2(hour12)}:${pad2(minute)}:${pad2(sec)} ${ampm}`,
    R: () => `${pad2(hour)}:${pad2(minute)}`,
    T: () => `${pad2(hour)}:${pad2(minute)}:${pad2(sec)}`,
    x: () => `${pad2(month)}/${pad2(day)}/${pad2(yy)}`,
    X: () => `${pad2(hour)}:${pad2(minute)}:${pad2(sec)}`,
    s: () => String(Math.trunc(epoch)),
    z: () => '+0000',
    Z: () => 'GMT',
  };
}

// Format the broken-down fields (as gmtime returns them) plus the epoch
// seconds for %s. `fields` is [year, month0, day, hour, min, sec, wday, yday]
// with the seconds field possibly fractional (its integer part is used).
export function formatTime(fields, epoch, format) {
  const [year, month0, day, hour, minute, secFrac, wday, yday0] = fields;
  const month = month0 + 1;
  const sec = Math.trunc(secFrac);
  const yday = yday0 + 1;
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const [isoYear, isoWeekNum] = isoWeek(year, month, day);
  const table = conversions({ year, month0, month, day, hour, minute, sec, yday, hour12, wday, isoYear, isoWeekNum, epoch });
  const out = [];
  for (let i = 0; i < format.length; i++) {
    const ch = format[i];
    if (ch !== '%') { out.push(ch); continue; }
    const c = format[++i];
    if (c === undefined) { out.push('%'); break; }
    const fn = table[c];
    out.push(fn === undefined ? '%' + c : fn());
  }
  const result = out.join('');
  if (byteLength(result) > format.length + 99) throw new JqError('strftime/1: unknown system failure');
  return result;
}

// Normalise the input to broken-down fields and the epoch seconds it denotes.
// A number goes through gmtime; an array is normalised directly (without
// mktime's -1/-2 errors), so the -1 instant formats as 1969.
function normalise(input) {
  if (typeof input === 'number') {
    return { fields: gmtimeValue(input), epoch: Math.trunc(input) };
  }
  if (Array.isArray(input)) {
    const fields = [];
    for (let i = 0; i < 8; i++) {
      const v = i < input.length ? input[i] : 0;
      if (typeof v !== 'number') throw new JqError('strftime/1 requires parsed datetime inputs');
      fields.push(Math.trunc(v));
    }
    if (input.length === 0) fields[0] = 1900;
    const epoch = fieldsToEpoch(fields);
    return { fields: gmtimeValue(epoch), epoch };
  }
  throw new JqError('strftime/1 requires parsed datetime inputs');
}

function strftimeFn(input, fmt) {
  if (typeof fmt !== 'string') throw new JqError('strftime/1 requires a string format');
  const { fields, epoch } = normalise(input);
  return formatTime(fields, epoch, fmt);
}

defineBuiltin({
  name: 'strftime', arity: 1,
  fn(input, fmt) { return strftimeFn(input, fmt); },
});

defineBuiltin({
  name: 'todate', arity: 0,
  fn(input) {
    const { fields, epoch } = normalise(input);
    return formatTime(fields, epoch, '%Y-%m-%dT%H:%M:%SZ');
  },
});

defineBuiltin({
  name: 'todateiso8601', arity: 0,
  fn(input) {
    const { fields, epoch } = normalise(input);
    return formatTime(fields, epoch, '%Y-%m-%dT%H:%M:%SZ');
  },
});
