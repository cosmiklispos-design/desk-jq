// L74-time-parts: the builtins gmtime and mktime, broken-down time in UTC.
// The row is in DESIGN.md "Leaves". gmtime truncates its input toward zero and
// adds the input's `x - floor(x)` to the seconds; mktime reads the first 8
// fields (a missing one is 0, each truncated) and normalises them. Both are
// UTC; the proleptic Gregorian calendar (Howard Hinnant's civil algorithms)
// gives the date for any day count, and normalises out-of-range fields.

import { JqError } from '../core/errors.js';
import { defineBuiltin } from '../core/registry.js';

// Days from the civil date (y, m 1-based, d) to days since 1970-01-01.
// Hinnant's days_from_civil; exact for day counts within the double range.
export function daysFromCivil(y, m, d) {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const mp = (((m + 9) % 12) + 12) % 12;
  const doy = Math.floor((153 * mp + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

// Days since 1970-01-01 to the civil date [year, month 1-based, day].
// Hinnant's civil_from_days.
export function civilFromDays(z) {
  const zz = z + 719468;
  const era = Math.floor(zz / 146097);
  const doe = zz - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  let y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  if (m <= 2) y += 1;
  return [y, m, d];
}

// The 0-based day of the year for a civil date.
export function dayOfYear(y, m, d) {
  return daysFromCivil(y, m, d) - daysFromCivil(y, 1, 1);
}

// Broken-down UTC time for epoch seconds, as jq's gmtime returns it:
// [year, month 0-based, day, hour, minute, second, weekday, yearday].
// The whole part truncates toward zero; the fractional part `x - floor(x)`
// (in [0, 1)) is added to the seconds field.
export function gmtimeValue(seconds) {
  if (typeof seconds !== 'number') throw new JqError('gmtime() requires numeric inputs');
  const whole = Math.trunc(seconds);
  const frac = seconds - Math.floor(seconds);
  const days = Math.floor(whole / 86400);
  const secsOfDay = whole - days * 86400;
  const [year, month, day] = civilFromDays(days);
  const hour = Math.floor(secsOfDay / 3600);
  const minute = Math.floor((secsOfDay - hour * 3600) / 60);
  const second = (secsOfDay - hour * 3600 - minute * 60) + frac;
  const wday = (((days + 4) % 7) + 7) % 7;
  return [year, month - 1, day, hour, minute, second, wday, dayOfYear(year, month, day)];
}

// Epoch seconds for the first 8 fields of a broken-down time, each truncated
// and normalised, with no error for the instants -1 and -2. strftime uses
// this: it normalises its array without mktime's -1/-2 errors. An empty array
// is the C zeroed struct, so its year is 1900 rather than 0.
export function fieldsToEpoch(fields) {
  const year = fields[0];
  const days = daysFromCivil(year, fields[1] + 1, fields[2]);
  return days * 86400 + fields[3] * 3600 + fields[4] * 60 + fields[5];
}

// Epoch seconds for a broken-down UTC time. The first 8 fields are read (a
// missing one is 0, each truncated); an empty array is the C zeroed struct,
// so its year is 1900 rather than 0. The result is the normalised instant;
// -1 and -2 are errors, as jq reports them.
export function mktimeValue(arr) {
  if (!Array.isArray(arr)) throw new JqError('mktime requires array inputs');
  const fields = [];
  for (let i = 0; i < 8; i++) {
    const v = i < arr.length ? arr[i] : 0;
    if (typeof v !== 'number') throw new JqError('mktime requires parsed datetime inputs');
    fields.push(Math.trunc(v));
  }
  if (arr.length === 0) fields[0] = 1900;
  const total = fieldsToEpoch(fields);
  if (total === -1) throw new JqError('invalid gmtime representation');
  if (total === -2) throw new JqError('mktime not supported on this platform');
  return total;
}

defineBuiltin({
  name: 'gmtime', arity: 0,
  fn(input) { return gmtimeValue(input); },
});

defineBuiltin({
  name: 'mktime', arity: 0,
  fn(input) { return mktimeValue(input); },
});
