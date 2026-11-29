// L80-debug: debug, debug(msgs) and stderr. Its row is in DESIGN.md
// "Leaves". jq() writes nothing anywhere, so debug and stderr each pass the
// input on unchanged; debug(msgs) still runs msgs, and an error it raises is
// the program's (builtin.jq: `def debug(msgs): (msgs | debug | empty), .;`).

import { defineBuiltin } from '../core/registry.js';

defineBuiltin({
  name: 'debug', arity: 0,
  fn(input) { return input; },
});
defineBuiltin({
  name: 'debug', arity: 1,
  params: ['msgs'],
  body: '(msgs | debug | empty), .',
});
defineBuiltin({
  name: 'stderr', arity: 0,
  fn(input) { return input; },
});
