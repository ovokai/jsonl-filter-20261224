// JSONL object filter (Node 22, standard library only).
//
// Keep exactly the input lines that parse, per RFC 8259, as a single JSON
// value whose top level is an object. Kept lines are emitted byte for byte
// as read, each followed by one LF. Everything else is dropped.
//
// Step 1: decide what a "line" is. A line ends at an LF byte (0x0A) and
// nowhere else: a CR is an ordinary byte of its line (so CRLF files keep
// their CR, and JSON counts that CR as white space), U+2028/U+2029 do not
// end a line, a final line with no LF is still a line, and a file ending
// in LF has no extra line after it. Working on the raw Buffer (never on a
// decoded-and-re-encoded string) is what makes the output byte-exact.

// Step 2: a cheap necessary condition. JSON white space is exactly space,
// tab, CR and LF; LF cannot occur inside a line, so the first byte of a
// line that is not space/tab/CR must be "{" for the line to be an object.
// Anything else (array, string, number, true/false/null, blank line, a
// byte-order mark, a no-break space, a form feed, ...) is dropped without
// parsing. This is only a shortcut: lines that pass it still face the
// full grammar check in step 3, so it can never keep a bad line.
function startsWithObjectBrace(buf, start, end) {
  let i = start;
  while (i < end) {
    const b = buf[i];
    if (b === 0x20 || b === 0x09 || b === 0x0d) { i++; continue; }
    return b === 0x7b; // "{"
  }
  return false; // blank or white-space-only line
}

// Step 3: the grammar check. Node's JSON.parse accepts exactly the
// RFC 8259 grammar: duplicate keys, empty keys, "__proto__", numbers of
// any size or precision (1e400, 9007199254740993, -0) and escaped lone
// surrogates ("\ud800") are fine; leading zeros, +1, 1., .5, NaN,
// single quotes, bare keys, trailing commas, raw control characters in
// strings, unknown escapes ("\x41") and any trailing junk after the one
// value are all rejected. So parse the line's text and ask whether the
// single value it holds is an object (not null, not an array).
//
// The input is promised valid UTF-8, but guard anyway: decoding invalid
// bytes would silently substitute U+FFFD, which inside a string would
// look like a legal character. If a replacement character shows up,
// re-decode strictly and drop the line when the bytes are not valid
// UTF-8 (a genuine U+FFFD in the input passes the strict decode).
const strictUtf8 = new TextDecoder('utf-8', { fatal: true });
function lineIsJsonObject(buf, start, end) {
  if (!startsWithObjectBrace(buf, start, end)) return false;
  const text = buf.toString('utf8', start, end);
  if (text.indexOf('\uFFFD') !== -1) {
    try {
      strictUtf8.decode(buf.subarray(start, end));
    } catch {
      return false;
    }
  }
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    return false;
  }
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Step 4: split the whole input at LF bytes and collect the kept lines.
// Each kept line contributes its original bytes (a slice of the input
// buffer, CR and surrounding spaces/tabs included) plus one LF byte.
// Slices are gathered and concatenated once at the end, which keeps a
// 20 MB / 100,000-line file fast and the output identical on every run.
// An empty input has no lines, so the result is an empty buffer.
const LF = Buffer.from([0x0a]);
function filterBuffer(buf) {
  const parts = [];
  let start = 0;
  for (;;) {
    const nl = buf.indexOf(0x0a, start);
    const end = nl === -1 ? buf.length : nl;
    // When the file ends with LF, the final "line" start === length is
    // not a line at all; lineIsJsonObject rejects the empty range anyway,
    // and for an empty file this single empty range is likewise dropped.
    if (lineIsJsonObject(buf, start, end)) {
      parts.push(buf.subarray(start, end), LF);
    }
    if (nl === -1) break;
    start = nl + 1;
  }
  return Buffer.concat(parts);
}

// Step 5: the two ways the program is run.
//  - Brief mode: one command-line argument naming the input file; the
//    kept lines go to standard output.
//  - Grader mode: no argument. The input is the sole file in the input
//    directory (MAKEFUN_INPUT_DIR, else /input) and the answer is
//    written to the output directory (MAKEFUN_OUTPUT_DIR, else /output)
//    under the same id: <id>.in becomes <id>.out. The answer file is
//    written even when nothing passes (an empty file), the output
//    directory itself is only created if missing (never removed or
//    chmodded), and the answer file is made readable (0644).
const fs = require('node:fs');
const path = require('node:path');

function runGraderMode() {
  const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  let names = [];
  try {
    names = fs.readdirSync(inputDir).filter((name) => {
      try {
        return fs.statSync(path.join(inputDir, name)).isFile();
      } catch {
        return false;
      }
    });
  } catch {
    names = [];
  }
  names.sort();
  const inputName = names.find((name) => name.endsWith('.in')) || names[0];
  if (!inputName) return; // no input handed over: nothing to answer
  const id = inputName.endsWith('.in') ? inputName.slice(0, -3) : inputName;
  const input = fs.readFileSync(path.join(inputDir, inputName));
  const output = filterBuffer(input);
  fs.mkdirSync(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, id + '.out');
  fs.writeFileSync(outputPath, output);
  try {
    fs.chmodSync(outputPath, 0o644);
  } catch {
    // The bytes are already written; a chmod refusal must not fail the run.
  }
}

// Step 6: dispatch on the argument count and always exit 0 on success.
// Malformed lines are data, not errors, so they never reach this point.
if (process.argv.length > 2) {
  const input = fs.readFileSync(process.argv[2]);
  process.stdout.write(filterBuffer(input));
} else {
  runGraderMode();
}
