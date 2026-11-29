// Shared helpers for the math leaves (L64 to L69): the "number required" error every math builtin but abs
// raises for a first argument that is not a number.

import { JqError } from '../core/errors.js';
import { describe } from '../core/messages.js';

/** The number `input` must be, or jq's "number required" error. */
export function requireNumber(input) {
  if (typeof input !== 'number') throw new JqError(`${describe(input)} number required`);
  return input;
}

/** Round half to even. */
export function roundHalfEven(x) {
  if (!Number.isFinite(x)) return x;
  const abs = Math.abs(x);
  const floor = Math.floor(abs);
  const frac = abs - floor;
  let result;
  if (frac < 0.5) result = floor;
  else if (frac > 0.5) result = floor + 1;
  else result = floor % 2 === 0 ? floor : floor + 1;
  return Math.sign(x) * result;
}
