// Bulk IBAN checksum validator.
//
// One pass over the raw input bytes. Spaces are skipped wherever they
// appear, lower-case ASCII letters are folded to upper case on the fly,
// and any byte that cannot belong to the pattern settles the line at
// once: the answer is written and the rest of the line is skipped with
// a native search for the next newline instead of being walked byte by
// byte. The same shortcut applies when the first two characters are
// not both ASCII letters (answer XX INVALID) and when a line grows
// past 34 characters.
//
// The checksum follows the usual rearrangement (first four characters
// moved to the end) without ever building the rearranged string: the
// body from character five onward is folded into a running remainder
// as it is read, and the saved first four characters are folded in
// when the line ends. Letters contribute their two-digit values
// (A=10 .. Z=35), digits their single digit. The remainder is only
// reduced mod 97 once it passes ten million, so most characters cost
// one multiply-add and a comparison that almost always fails; the
// final fold of the first four characters stays far below 2^53, so
// plain number arithmetic is exact throughout.
//
// Answers go straight into a preallocated buffer, eleven bytes at
// most per line, which doubles if a file of mostly empty lines ever
// outgrows it. Non-ASCII bytes are never letters or digits here, so
// accented, Greek or Cyrillic characters invalidate a line exactly
// as the pattern requires, and a multi-byte character in one of the
// first two places yields XX.

const fs = require('node:fs');

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const names = fs.readdirSync(inDir);
let name = '';
for (let k = 0; k < names.length; k++) {
  if (names[k].endsWith('.in')) { name = names[k]; break; }
}
if (!name) name = names[0];

const buf = fs.readFileSync((inDir.endsWith('/') ? inDir : inDir + '/') + name);
const n = buf.length;

let cap = n + 65536;
let out = Buffer.allocUnsafe(cap);
let o = 0;

function grow() {
  const bigger = Buffer.allocUnsafe(cap * 2 + 1024);
  out.copy(bigger, 0, 0, o);
  out = bigger;
  cap = bigger.length;
}

let i = 0;
outer:
while (i < n) {
  if (o + 11 > cap) grow();

  // First character that is not a space.
  let c0 = -1;
  while (i < n) {
    const b = buf[i++];
    if (b === 32) continue;
    if (b === 10) {
      // Empty or spaces-only line.
      out[o] = 88; out[o + 1] = 88; out[o + 2] = 32;
      out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
      out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
      o += 11;
      continue outer;
    }
    c0 = (b >= 97 && b <= 122) ? b - 32 : b;
    break;
  }
  if (c0 < 65 || c0 > 90) {
    // Also covers running out of input with nothing but spaces left,
    // which the format rules say cannot happen (every line ends in
    // LF), but XX INVALID is the safe answer if it ever did.
    out[o] = 88; out[o + 1] = 88; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    const nl = buf.indexOf(10, i);
    i = nl === -1 ? n : nl + 1;
    continue;
  }

  // Second character.
  let c1 = -1;
  let lineDone = false;
  while (i < n) {
    const b = buf[i++];
    if (b === 32) continue;
    if (b === 10) { lineDone = true; break; }
    c1 = (b >= 97 && b <= 122) ? b - 32 : b;
    break;
  }
  if (c1 < 65 || c1 > 90) {
    out[o] = 88; out[o + 1] = 88; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    if (!lineDone) {
      const nl = buf.indexOf(10, i);
      i = nl === -1 ? n : nl + 1;
    }
    continue;
  }

  // The two check digits. Anything else here, or the line ending
  // early, makes the line CC INVALID.
  let d2 = -1;
  let d3 = -1;
  let bad = false;
  let ended = false;
  while (i < n) {
    const b = buf[i++];
    if (b === 32) continue;
    if (b === 10) { ended = true; break; }
    if (b >= 48 && b <= 57) d2 = b - 48; else bad = true;
    break;
  }
  if (!bad && !ended && d2 >= 0) {
    while (i < n) {
      const b = buf[i++];
      if (b === 32) continue;
      if (b === 10) { ended = true; break; }
      if (b >= 48 && b <= 57) d3 = b - 48; else bad = true;
      break;
    }
  }
  if (bad || ended || d2 < 0 || d3 < 0) {
    out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    if (!ended) {
      const nl = buf.indexOf(10, i);
      i = nl === -1 ? n : nl + 1;
    }
    continue;
  }

  // Body: characters from the fifth onward, folded into the running
  // remainder as they arrive.
  let count = 4;
  let acc = 0;
  let finished = false;
  while (i < n) {
    const b = buf[i++];
    if (b >= 48 && b <= 57) {
      acc = acc * 10 + (b - 48);
    } else if (b >= 65 && b <= 90) {
      acc = acc * 100 + (b - 55);
    } else if (b === 32) {
      continue;
    } else if (b >= 97 && b <= 122) {
      acc = acc * 100 + (b - 87);
    } else if (b === 10) {
      finished = true;
      break;
    } else {
      // Punctuation or a non-ASCII byte: the pattern cannot match.
      out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
      out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
      out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
      o += 11;
      const nl = buf.indexOf(10, i);
      i = nl === -1 ? n : nl + 1;
      continue outer;
    }
    count++;
    if (count === 35) {
      // One character too many; no need to read the rest.
      out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
      out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
      out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
      o += 11;
      const nl = buf.indexOf(10, i);
      i = nl === -1 ? n : nl + 1;
      continue outer;
    }
    if (acc > 10000000) acc %= 97;
  }

  // Line ended (LF seen, or input exhausted on a final line without
  // one). Fold the first four characters in at the end, where the
  // rearrangement puts them.
  let valid = false;
  if (count >= 15) {
    acc = (((acc * 100 + (c0 - 55)) * 100 + (c1 - 55)) * 10 + d2) * 10 + d3;
    valid = acc % 97 === 1;
  }
  if (valid) {
    out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
    out[o + 3] = 86; out[o + 4] = 65; out[o + 5] = 76; out[o + 6] = 73;
    out[o + 7] = 68; out[o + 8] = 10;
    o += 9;
  } else {
    out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
  }
  if (!finished && i >= n) break;
}

const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
const outPath = (outDir.endsWith('/') ? outDir : outDir + '/') + outName;
try {
  fs.writeFileSync(outPath, out.subarray(0, o));
} catch (e) {
  if (e && e.code === 'ENOENT') {
    fs.mkdirSync(outDir, { recursive: true });
    try { fs.chmodSync(outDir, 0o755); } catch (_) {}
    fs.writeFileSync(outPath, out.subarray(0, o));
  } else {
    throw e;
  }
}
try { fs.chmodSync(outPath, 0o644); } catch (_) {}
