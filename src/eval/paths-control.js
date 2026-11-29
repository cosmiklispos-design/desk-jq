// L27-paths-control: path mode through control flow, for if, `//`, try and
// `?`, reduce, foreach, label and break. Its row is in DESIGN.md "Leaves";
// path mode is DESIGN.md "Path mode". The condition of an if is value mode
// and its branches are path mode; `//` yields the left's path pairs that are
// not false or null, else the right's; try runs its body in path mode and its
// handler on a non-path error value; label just runs its body in path mode
// and swallows its own break. reduce and foreach keep jq-1.8.2's single path
// state through the loop: the last pair that is a path. A step whose output
// is no path leaves it where it was, and a later value identical to that
// pair's value takes its path back.

import { evaluate, evaluatePaths } from '../core/eval.js';
import { Break, JqError } from '../core/errors.js';
import { definePaths } from '../core/registry.js';
import { identical, truthy } from '../core/value.js';
import { bindPatterns } from '../core/patterns.js';

definePaths('If', function* ifPaths(node, pv, env) {
  for (const value of evaluate(node.cond, pv.value, env)) {
    const branch = truthy(value) ? node.then : node.else;
    if (branch === null) yield pv;
    else yield* evaluatePaths(branch, pv, env);
  }
});

definePaths('Alternative', function* alternativePaths(node, pv, env) {
  let found = false;
  for (const pair of evaluatePaths(node.left, pv, env)) {
    if (pair.value !== false && pair.value !== null) {
      found = true;
      yield pair;
    }
  }
  if (!found) yield* evaluatePaths(node.right, pv, env);
});

definePaths('Try', function* tryPaths(node, pv, env) {
  const outputs = evaluatePaths(node.body, pv, env)[Symbol.iterator]();
  for (;;) {
    let step;
    try {
      step = outputs.next();
    } catch (err) {
      if (!(err instanceof JqError)) throw err;
      if (node.handler !== null) yield* evaluatePaths(node.handler, { path: null, value: err.value }, env);
      return;
    }
    if (step.done) return;
    yield step.value;
  }
});

let labelEntered = 0;

definePaths('Label', function* labelPaths(node, pv, env) {
  // A label id of path mode's own, set in the env so a break inside finds
  // it; only a break for this label is swallowed, as in value mode.
  const id = labelEntered++;
  try {
    yield* evaluatePaths(node.body, pv, env.withLabel(node.name, id));
  } catch (err) {
    if (err instanceof Break && err.label === id) return;
    throw err;
  }
});

// The single path state of a reduce/foreach loop: the accumulated value and
// the last pair that is a path. The update runs in path mode on the state;
// a path pair replaces the state, a non-path pair only replaces its value,
// and a later value identical to the last path pair's value takes its path
// back (so the state is that pair again).
function loopState(initPair) {
  return {
    acc: initPair.value,
    pathPair: initPair.path !== null ? initPair : null,
  };
}
function statePair(state) {
  if (state.pathPair !== null && identical(state.acc, state.pathPair.value)) {
    return { path: state.pathPair.path, value: state.acc };
  }
  return { path: null, value: state.acc };
}
function absorb(state, pair) {
  state.acc = pair.value;
  if (pair.path !== null) state.pathPair = pair;
}

/** Bind a loop variable to a (path, value) pair: a single `$name` pattern also records the pair's path in the env
    (so a later `$name` in path mode yields that pair), while a destructuring pattern binds plainly, as `as` does. */
function* bindLoopVar(patterns, pair, env, body) {
  if (patterns.length === 1 && patterns[0].kind === 'VarPattern') {
    const bound = env.withVar(patterns[0].name, pair.value).withVarPath(patterns[0].name, pair.path);
    yield* body(bound);
    return;
  }
  yield* bindPatterns(patterns, pair.value, env, body);
}

definePaths('Reduce', function* reducePaths(node, pv, env) {
  let first = true;
  for (const initPair of evaluatePaths(node.init, pv, env)) {
    const srcPair = first ? pv : { path: null, value: null };
    first = false;
    const state = loopState(initPair);
    for (const itemPair of evaluatePaths(node.source, srcPair, env)) {
      for (const pair of bindLoopVar(node.patterns, itemPair, env, function* (bound) {
        yield* evaluatePaths(node.update, statePair(state), bound);
      })) {
        absorb(state, pair);
      }
    }
    yield statePair(state);
  }
});

definePaths('Foreach', function* foreachPaths(node, pv, env) {
  for (const initPair of evaluatePaths(node.init, pv, env)) {
    const state = loopState(initPair);
    for (const itemPair of evaluatePaths(node.source, pv, env)) {
      yield* bindLoopVar(node.patterns, itemPair, env, function* (bound) {
        for (const pair of evaluatePaths(node.update, statePair(state), bound)) {
          absorb(state, pair);
          if (node.extract === null) yield statePair(state);
          else yield* evaluatePaths(node.extract, statePair(state), bound);
        }
      });
    }
  }
});
