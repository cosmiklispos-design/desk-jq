// L78-sql: INDEX, IN and JOIN, jq's SQL-ish operators. Its row is in
// DESIGN.md "Leaves". These are jq's own definitions (builtin.jq), so they
// are jq-source builtins: INDEX builds an object keyed by the string of the
// index expression, IN answers whether any value of one stream equals any
// value of another, JOIN pairs each value with the index's row for its key.

import { defineBuiltin } from '../core/registry.js';

defineBuiltin({
  name: 'INDEX', arity: 2,
  params: ['stream', 'idx_expr'],
  body: 'reduce stream as $row ({}; .[$row | idx_expr | tostring] = $row)',
});
defineBuiltin({
  name: 'INDEX', arity: 1,
  params: ['idx_expr'],
  body: 'INDEX(.[]; idx_expr)',
});
defineBuiltin({
  name: 'IN', arity: 1,
  params: ['s'],
  body: 'any(s == .; .)',
});
defineBuiltin({
  name: 'IN', arity: 2,
  params: ['src', 's'],
  body: 'any(src == s; .)',
});
defineBuiltin({
  name: 'JOIN', arity: 2,
  params: ['$idx', 'idx_expr'],
  body: '[.[] | [., $idx[idx_expr]]]',
});
defineBuiltin({
  name: 'JOIN', arity: 3,
  params: ['$idx', 'stream', 'idx_expr'],
  body: 'stream | [., $idx[idx_expr]]',
});
defineBuiltin({
  name: 'JOIN', arity: 4,
  params: ['$idx', 'stream', 'idx_expr', 'join_expr'],
  body: 'stream | [., $idx[idx_expr]] | join_expr',
});
