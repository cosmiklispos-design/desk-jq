// The JSON string decoder of L49-fromjson: the escapes and surrogate pairs of jq's found_string, with jq's
// errors. Split from fromjson.js so the parser stays under the gate's line and complexity limits.

/** The UTF-8 byte length of `text`. */
export function utf8ByteLength(text) {
  let n = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    n += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return n;
}

/** The value of four hex digits, or -1 when any is not hex (or there are fewer than four). */
function unhex4(hex) {
  if (hex.length < 4) return -1;
  let r = 0;
  for (let i = 0; i < 4; i += 1) {
    const c = hex.charCodeAt(i);
    let n;
    if (c >= 0x30 && c <= 0x39) n = c - 0x30;
    else if (c >= 0x61 && c <= 0x66) n = c - 0x61 + 10;
    else if (c >= 0x41 && c <= 0x46) n = c - 0x41 + 10;
    else return -1;
    r = (r << 4) | n;
  }
  return r;
}

/** The code point of a `\u` escape at `content[i]`, and how far past it to move; `fail` raises jq's error. */
function decodeUnicodeEscape(content, i, fail) {
  if (utf8ByteLength(content.slice(i + 2)) < 4) fail('Invalid \\uXXXX escape');
  const hex = unhex4(content.slice(i + 2, i + 6));
  if (hex < 0) fail('Invalid characters in \\uXXXX escape');
  if (hex >= 0xd800 && hex <= 0xdbff) {
    if (utf8ByteLength(content.slice(i + 6)) < 6 || content[i + 6] !== '\\' || content[i + 7] !== 'u') {
      fail('Invalid \\uXXXX\\uXXXX surrogate pair escape');
    }
    const low = unhex4(content.slice(i + 8, i + 12));
    if (low < 0xdc00 || low > 0xdfff) fail('Invalid \\uXXXX\\uXXXX surrogate pair escape');
    return { codepoint: 0x10000 + ((hex - 0xd800) << 10) + (low - 0xdc00), adv: 12 };
  }
  let codepoint = hex;
  if (codepoint > 0x10ffff) codepoint = 0xfffd;
  // A lone low surrogate is no scalar value: jq's UTF-8 encoder writes U+FFFD for it.
  if (codepoint >= 0xd800 && codepoint <= 0xdfff) codepoint = 0xfffd;
  return { codepoint, adv: 6 };
}

const SIMPLE_ESCAPES = {
  '"': '"',
  '\\': '\\',
  '/': '/',
  b: '\b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t',
};

/** The decoded string of `content`, the raw inside of a JSON string; `fail` raises jq's error. */
export function decodeJsonString(content, fail) {
  let out = '';
  let i = 0;
  const n = content.length;
  while (i < n) {
    const c = content[i];
    if (c === '\\') {
      if (i + 1 >= n) fail('Expected escape character at end of string');
      const e = content[i + 1];
      if (e === 'u') {
        const { codepoint, adv } = decodeUnicodeEscape(content, i, fail);
        out += String.fromCodePoint(codepoint);
        i += adv;
      } else {
        if (!Object.hasOwn(SIMPLE_ESCAPES, e)) fail('Invalid escape');
        out += SIMPLE_ESCAPES[e];
        i += 2;
      }
    } else {
      const cp = content.codePointAt(i);
      if (cp <= 0x1f) fail('Invalid string: control characters from U+0000 through U+001F must be escaped');
      out += String.fromCodePoint(cp);
      i += cp > 0xffff ? 2 : 1;
    }
  }
  return out;
}
