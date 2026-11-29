// L28-setpath-del: the builtins setpath(p; v), delpaths(ps), del(f) and pick(f), and the shared setPath and
// deletePaths (DESIGN.md "Leaves"). setpath walks the path, creating a container where the value is null — an array
// for a number or slice key, an object for a string — and extending an array with nulls; a number key is truncated,
// a negative one counted from the end ("Out of bounds negative array index" past it), and an index at or past
// 2**29 is "Array index too large". A slice key replaces the range, and only another array may replace it ("A slice
// of an array can only be assigned another array"); a slice on a string is "Cannot update string slices". Any other
// mismatch raises L06-access's index error, except an array key on an array, which is "Cannot update field at array
// index of array". delpaths deletes every path from the longest down, in one pass over the original positions, so
// the order the paths are given does not matter; a descent into null is a no-op, a descent that cannot index raises
// the index error, and a leaf that cannot delete raises "Cannot delete <type> field of object", "Cannot delete
// <type> element of array" or "Cannot delete fields from <type>". An empty path deletes the whole value (null).
// del(f) is delpaths of path(f)'s paths; pick(f) sets each of those paths to its getpath value on a fresh null.

import { evaluate } from '../core/eval.js';
import { JqError } from '../core/errors.js';
import { dumpTrunc } from '../core/dump.js';
import { hasKey, isObject, newObject, typeOf } from '../core/value.js';
import { defineBuiltin } from '../core/registry.js';
import { indexValue, sliceBounds } from './access.js';
import { getPath, pathsOf } from './paths.js';

const MAX_INDEX = 536870912;

// jq's index error, as L06-access words it: `Cannot index <type> with <type> (<key>)`.
function cannotIndex(value, key) {
  return new JqError(`Cannot index ${typeOf(value)} with ${typeOf(key)} (${dumpTrunc(key)})`);
}

// Whether `key` is a slice object, {start, end} (any object counts; the bounds are validated where it is used).
function isSliceKey(key) {
  return isObject(key);
}

// The [start, end] of `slice` over an array of `length`, or jq's error for a slice that is not two integers.
function sliceRange(length, slice) {
  return sliceBounds(length, slice);
}

// The array `array` with the range [start, end) replaced by `replacement` (an array).
function spliceArray(array, start, end, replacement) {
  return [...array.slice(0, start), ...replacement, ...array.slice(end)];
}

/**
 * jq's setpath of one path array on one value: `value` with `path` set to `x`, a fresh value (the input is never
 * changed). An empty path replaces the whole value.
 */
export function setPath(value, path, x) {
  return setAt(value, path, 0, x);
}

function setAt(value, path, i, x) {
  if (i === path.length) return x;
  const key = path[i];
  const last = i === path.length - 1;
  let current = value;
  if (current === null) {
    if (typeof key === 'string') current = newObject();
    else if (typeof key === 'number' || isSliceKey(key)) current = [];
    else throw cannotIndex(value, key);
  }
  if (Array.isArray(current)) return setAtArray(current, key, path, i, x, last, value);
  if (isObject(current)) {
    if (typeof key !== 'string') throw cannotIndex(value, key);
    const next = { ...current };
    next[key] = last ? x : setAt(hasKey(current, key) ? current[key] : null, path, i + 1, x);
    return next;
  }
  if (typeof current === 'string' && isSliceKey(key)) throw new JqError('Cannot update string slices');
  throw cannotIndex(value, key);
}

// setAt's array case: a number key extends with nulls, a slice key replaces the range with another array.
function setAtArray(current, key, path, i, x, last, value) {
  if (typeof key === 'number') {
    let idx = Math.trunc(key);
    if (Number.isNaN(idx)) throw new JqError('Cannot set array element at NaN index');
    if (idx < 0) idx += current.length;
    if (idx < 0) throw new JqError('Out of bounds negative array index');
    if (idx >= current.length && idx >= MAX_INDEX) throw new JqError('Array index too large');
    const next = current.slice();
    while (next.length <= idx) next.push(null);
    next[idx] = last ? x : setAt(next[idx], path, i + 1, x);
    return next;
  }
  if (isSliceKey(key)) {
    const [start, end] = sliceRange(current.length, key);
    if (last) {
      if (!Array.isArray(x)) throw new JqError('A slice of an array can only be assigned another array');
      return spliceArray(current, start, end, x);
    }
    const updated = setAt(indexValue(current, key), path, i + 1, x);
    if (!Array.isArray(updated)) throw new JqError('A slice of an array can only be assigned another array');
    return spliceArray(current, start, end, updated);
  }
  if (Array.isArray(key)) throw new JqError('Cannot update field at array index of array');
  throw cannotIndex(value, key);
}

// --- delpaths -------------------------------------------------------------------------------------------------------

// jq's error for a path that is no array, and for a paths argument that is no array.
function checkPaths(paths) {
  if (!Array.isArray(paths)) throw new JqError('Paths must be specified as an array');
  for (const path of paths) {
    if (!Array.isArray(path)) throw new JqError(`Path must be specified as array, not ${typeOf(path)}`);
  }
  return paths;
}

// The error of deleting by `key` from `value` at a leaf (a descent that cannot index raises the index error).
function cannotDelete(value, key) {
  if (isObject(value)) return new JqError(`Cannot delete ${typeOf(key)} field of object`);
  if (Array.isArray(value)) return new JqError(`Cannot delete ${typeOf(key)} element of array`);
  return new JqError(`Cannot delete fields from ${typeOf(value)}`);
}

// The value with every path of `paths` (non-empty, longest first) deleted from it, in one pass.
function deleteAt(value, paths) {
  if (value === null) return value;
  // The descents, grouped by their first key, run before the leaf deletions (longest down).
  const descents = new Map();
  const leaves = [];
  for (const path of paths) {
    if (path.length === 1) leaves.push(path[0]);
    else {
      const first = JSON.stringify(path[0]);
      const group = descents.get(first);
      if (group === undefined) descents.set(first, { key: path[0], rest: [path.slice(1)] });
      else group.rest.push(path.slice(1));
    }
  }
  let current = value;
  for (const { key, rest } of descents.values()) {
    const child = indexValue(current, key);
    if (child === null) continue;
    current = setPath(current, [key], deleteAt(child, rest));
  }
  if (leaves.length === 0) return current;
  if (isObject(current)) return deleteObjectLeaves(current, leaves);
  if (Array.isArray(current)) return deleteArrayLeaves(current, leaves);
  throw cannotDelete(current, leaves[0]);
}

// deleteAt's object case: every string leaf is dropped; any other leaf key cannot be deleted.
function deleteObjectLeaves(current, leaves) {
  const next = { ...current };
  for (const key of leaves) {
    if (typeof key !== 'string') throw cannotDelete(current, key);
    delete next[key];
  }
  return next;
}

// deleteAt's array case: number leaves and slice ranges are resolved against the original length and removed
// together, so the order the paths are given does not matter.
function deleteArrayLeaves(current, leaves) {
  const drop = new Set();
  const ranges = [];
  for (const key of leaves) {
    if (typeof key === 'number') {
      let idx = Math.trunc(key);
      if (Number.isNaN(idx)) continue;
      if (idx < 0) idx += current.length;
      if (idx >= 0 && idx < current.length) drop.add(idx);
      continue;
    }
    if (isSliceKey(key)) {
      const [start, end] = sliceRange(current.length, key);
      ranges.push([start, end]);
      continue;
    }
    throw cannotDelete(current, key);
  }
  if (drop.size === 0 && ranges.length === 0) return current;
  return current.filter((_v, i) => !drop.has(i) && !ranges.some(([start, end]) => i >= start && i < end));
}

/**
 * jq's delpaths: `value` with every path of `paths` deleted, every path deleted from the longest down. An empty
 * path deletes the whole value.
 */
export function deletePaths(value, paths) {
  checkPaths(paths);
  if (paths.some((path) => path.length === 0)) return null;
  return deleteAt(value, paths);
}

// --- the builtins ---------------------------------------------------------------------------------------------------

// Every tuple of the arguments' outputs, the first argument varying fastest (core/eval.js argCombos, for the
// closures a gen builtin is handed).
function* closureCombos(args, input) {
  if (args.length === 0) {
    yield [];
    return;
  }
  const last = args[args.length - 1];
  for (const value of evaluate(last.node, input, last.env)) {
    for (const head of closureCombos(args.slice(0, -1), input)) yield [...head, value];
  }
}

defineBuiltin({
  name: 'setpath',
  arity: 2,
  gen: function* setpathGen(input, args, _env) {
    for (const [path, value] of closureCombos(args, input)) {
      if (!Array.isArray(path)) throw new JqError('Path must be specified as an array');
      yield setPath(input, path, value);
    }
  },
});

defineBuiltin({
  name: 'delpaths',
  arity: 1,
  gen: function* delpathsGen(input, args, _env) {
    for (const paths of evaluate(args[0].node, input, args[0].env)) yield deletePaths(input, paths);
  },
});

defineBuiltin({
  name: 'del',
  arity: 1,
  gen: function* delGen(input, args, _env) {
    yield deletePaths(input, [...pathsOf(args[0].node, input, args[0].env)]);
  },
});

defineBuiltin({
  name: 'pick',
  arity: 1,
  gen: function* pickGen(input, args, _env) {
    let out = null;
    for (const path of pathsOf(args[0].node, input, args[0].env)) out = setPath(out, path, getPath(input, path));
    yield out;
  },
});
