// L77-streams: tostream, fromstream and truncate_stream. Its row is in
// DESIGN.md "Leaves". These are jq's own definitions (builtin.jq), so they
// are jq-source builtins: tostream walks every path of the input and emits
// [path, value] pairs, fromstream rebuilds a value from such pairs,
// truncate_stream drops the first n path elements of each pair.

import { defineBuiltin } from '../core/registry.js';

defineBuiltin({
  name: 'tostream', arity: 0,
  body: 'path(def r: (.[]? | r), .; r) as $p | getpath($p) | reduce path(.[]?) as $q ([$p, .]; [$p + $q])',
});
defineBuiltin({
  name: 'fromstream', arity: 1,
  params: ['i'],
  body: '{x: null, e: false} as $init | foreach i as $i ($init; if .e then $init else . end | if $i | length == 2 then setpath(["e"]; $i[0] | length == 0) | setpath(["x"] + $i[0]; $i[1]) else setpath(["e"]; $i[0] | length == 1) end; if .e then .x else empty end)',
});
defineBuiltin({
  name: 'truncate_stream', arity: 1,
  params: ['stream'],
  body: '. as $n | null | stream | . as $input | if (.[0] | length) > $n then setpath([0]; $input[0][$n:]) else empty end',
});
