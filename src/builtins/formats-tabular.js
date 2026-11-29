// L58-formats-tabular: the formats @csv, @tsv and @sh. Its row is in DESIGN.md "Leaves".

import { dump } from '../core/dump.js';
import { typeError } from '../core/messages.js';
import { defineFormat } from '../core/registry.js';

// One row field of @csv/@tsv: null is empty, a string is written by `writeString`, anything else by dump; an array
// or object in the row is not valid in it.
function rowField(value, name, writeString) {
  if (value === null) return '';
  if (typeof value === 'string') return writeString(value);
  if (typeof value === 'number' || typeof value === 'boolean') return dump(value);
  throw typeError(value, `is not valid in a ${name} row`);
}

// @csv: the input must be an array; every string is quoted, its quotes doubled, and joined with commas.
function csv(value) {
  if (!Array.isArray(value)) throw typeError(value, 'cannot be csv-formatted, only array');
  return value.map((field) => rowField(field, 'csv', (s) => `"${s.replaceAll('"', '""')}"`)).join(',');
}

// @tsv: like @csv, but the row is joined with tabs and a string is written bare, its backslash, newline, carriage
// return and tab escaped.
function tsv(value) {
  if (!Array.isArray(value)) throw typeError(value, 'cannot be tsv-formatted, only array');
  return value.map((field) => rowField(field, 'tsv', (s) => s
    .replaceAll('\\', '\\\\')
    .replaceAll('\n', '\\n')
    .replaceAll('\r', '\\r')
    .replaceAll('\t', '\\t'))).join('\t');
}

// One @sh word: a string is single-quoted, each quote written '\'' and each NUL written \0, everything else as it
// is; a number, boolean or null is written bare.
function shellWord(value) {
  if (typeof value === 'string') {
    return `'${value.replaceAll('\0', '\\0').replaceAll("'", "'\\''")}'`;
  }
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return dump(value);
  throw typeError(value, 'can not be escaped for shell');
}

// @sh: a string is one quoted word, an array is its words joined with a space, a scalar is written bare.
function sh(value) {
  if (Array.isArray(value)) return value.map((word) => shellWord(word)).join(' ');
  return shellWord(value);
}

defineFormat('csv', csv);
defineFormat('tsv', tsv);
defineFormat('sh', sh);
