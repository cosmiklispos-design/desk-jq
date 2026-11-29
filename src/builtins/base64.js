// L59-base64: the formats @base64, @base64d, @base32 and @base32d, over UTF-8 bytes, with jq's handling of invalid
// input. Its row is in DESIGN.md "Leaves".

import { JqError } from '../core/errors.js';
import { dump } from '../core/dump.js';
import { defineFormat } from '../core/registry.js';
import { renderText } from '../eval/basics.js';
import { utf8Bytes, utf8Text } from '../eval/formats.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const BASE64_ALPHABET = /^[A-Za-z0-9+/]*$/;

// Standard base64 of `bytes`, padded.
function base64Encode(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1] ?? 0;
    const b2 = bytes[i + 2] ?? 0;
    out += ALPHABET[b0 >> 2];
    out += ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)];
    out += bytes[i + 1] === undefined ? '=' : ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)];
    out += bytes[i + 2] === undefined ? '=' : ALPHABET[b2 & 0x3f];
  }
  return out;
}

// The bytes of `data`, a validated base64 string without padding: two trailing characters give one byte, three give
// two, and the trailing bits are ignored.
function base64Decode(data) {
  const bytes = [];
  for (let i = 0; i < data.length; i += 4) {
    const value = (ch) => ALPHABET.indexOf(ch);
    const c0 = value(data[i]);
    const c1 = value(data[i + 1]);
    const c2 = data[i + 2] === undefined ? 0 : value(data[i + 2]);
    const c3 = data[i + 3] === undefined ? 0 : value(data[i + 3]);
    bytes.push((c0 << 2) | (c1 >> 4));
    if (data[i + 2] !== undefined) bytes.push(((c1 & 0x0f) << 4) | (c2 >> 2));
    if (data[i + 3] !== undefined) bytes.push(((c2 & 0x03) << 6) | c3);
  }
  return bytes;
}

// @base64: the input, tostring'd, as standard base64 over its UTF-8 bytes.
defineFormat('base64', (value) => base64Encode(utf8Bytes(renderText(value))));

// @base64d: reads up to the first `=`, accepts missing padding and ignores trailing bits; a non-string input is
// tostring'd first, and invalid UTF-8 in the result is written U+FFFD.
defineFormat('base64d', (value) => {
  const text = renderText(value);
  const data = text.split('=', 1)[0];
  if (!BASE64_ALPHABET.test(data)) throw new JqError(`string (${dump(text)}) is not valid base64 data`);
  if (data.length % 4 === 1) throw new JqError(`string (${dump(text)}) trailing base64 byte found`);
  return utf8Text(base64Decode(data));
});

// jq-1.8.2 has no @base32 and no @base32d: naming one raises the unknown-format error, as every unknown format does.
defineFormat('base32', () => { throw new JqError('base32 is not a valid format'); });
defineFormat('base32d', () => { throw new JqError('base32d is not a valid format'); });
