// L57-formats: `@name`, `@name "...\(e)..."`, the builtin format(f), and the formats @text, @json, @html, @uri and
// @urid. Its row is in DESIGN.md "Leaves".

import { JqError } from '../core/errors.js';
import { dump } from '../core/dump.js';
import { evaluate } from '../core/eval.js';
import { describe } from '../core/messages.js';
import { formatOf, defineBuiltin, defineFormat, defineNode, defineSyntax } from '../core/registry.js';
import { parseTemplate, renderText } from './basics.js';

/** The format of `name` applied to `value`; an unknown name raises jq's unknown-format error. */
export function applyFormat(name, value) {
  const format = formatOf(name);
  if (format === undefined) throw new JqError(`${name} is not a valid format`);
  return format(value);
}

function parseFormat(p, token) {
  const name = token.value;
  if (p.peek().type === 'string') {
    const stringToken = p.next();
    return parseTemplate(p, stringToken, (node) => ({ kind: 'Pipe', left: node, right: { kind: 'Format', name } }));
  }
  return { kind: 'Format', name };
}

defineSyntax('prefix', 'format', parseFormat);
defineNode('Format', (node, input) => [applyFormat(node.name, input)]);

// format(f): each output of f names the format to apply to the input; a non-string names no format. A gen builtin,
// so its argument arrives as a closure {node, env} and is evaluated here, on the input.
defineBuiltin({
  name: 'format',
  arity: 1,
  gen: function* (input, [closure]) {
    for (const value of evaluate(closure.node, input, closure.env)) {
      if (typeof value !== 'string') throw new JqError(`${describe(value)} is not a valid format`);
      yield applyFormat(value, input);
    }
  },
});

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&apos;', '"': '&quot;' };

defineFormat('text', (value) => renderText(value));
defineFormat('json', (value) => dump(value));
defineFormat('html', (value) => renderText(value).replace(/[&<>'"]/g, (c) => HTML_ESCAPES[c]));
defineFormat('uri', (value) => encodeUri(renderText(value)));
defineFormat('urid', (value) => decodeUri(renderText(value)));

const UNRESERVED = /^[A-Za-z0-9_.~-]$/;

// The UTF-8 bytes of `text`, counted from its code points (the gate allows no encoder global).
export function utf8Bytes(text) {
  const bytes = [];
  for (const ch of text) {
    const c = ch.codePointAt(0);
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else if (c < 0x10000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    else bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  return bytes;
}

// The string of the UTF-8 `bytes`, an invalid byte or sequence written U+FFFD, one per byte it starts.
export function utf8Text(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    if (b < 0x80) {
      out += String.fromCharCode(b);
      continue;
    }
    const size = b >= 0xf0 ? 4 : b >= 0xe0 ? 3 : b >= 0xc0 ? 2 : 0;
    const min = size === 2 ? 0x80 : size === 3 ? 0x800 : 0x10000;
    let cp = b & (size === 2 ? 0x1f : size === 3 ? 0x0f : 0x07);
    let ok = size > 0;
    for (let j = 1; ok && j < size; j += 1) {
      const next = bytes[i + j];
      if (next === undefined || (next & 0xc0) !== 0x80) {
        ok = false;
        break;
      }
      cp = (cp << 6) | (next & 0x3f);
    }
    if (!ok || cp < min || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
      out += '\uFFFD';
    } else {
      out += String.fromCodePoint(cp);
      i += size - 1;
    }
  }
  return out;
}

// Percent-encodes a string as @uri does: every UTF-8 byte but the unreserved ASCII ones, uppercase hex.
function encodeUri(text) {
  let out = '';
  for (const byte of utf8Bytes(text)) {
    const char = String.fromCharCode(byte);
    out += byte < 0x80 && UNRESERVED.test(char) ? char : `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
  }
  return out;
}

// Percent-decodes a string as @urid does: %XX hex pairs become bytes, everything else (a bare %, a +) stays.
function decodeUri(text) {
  const bytes = [];
  for (let i = 0; i < text.length; i += 1) {
    const pair = text.slice(i + 1, i + 3);
    if (text[i] === '%' && /^[0-9a-fA-F]{2}$/.test(pair)) {
      bytes.push(Number.parseInt(pair, 16));
      i += 2;
    } else {
      bytes.push(...utf8Bytes(text[i]));
    }
  }
  return utf8Text(bytes);
}
