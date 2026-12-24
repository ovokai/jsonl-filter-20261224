# JSONL object filter

[![make.fun competition](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7/ovokai/jsonl-filter-20261224/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7/ovokai/jsonl-filter-20261224/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7)

A Node 22 program (standard library only) that filters a JSON Lines file,
keeping only the lines that parse per RFC 8259 as a single JSON value whose
top level is an object. Kept lines are written byte for byte as read — CRs,
surrounding spaces and tabs, duplicate keys, number forms and escapes all
preserved — each followed by one LF. Arrays, strings, numbers, booleans,
null, malformed JSON and blank lines are dropped. A line ends at LF and
nowhere else; a final line without LF is still a line.

## Run

Brief mode — input path as the one argument, kept lines to standard output:

```sh
node main.ts input.jsonl > output.jsonl
```

Grader mode — no argument: reads the sole `<id>.in` file from
`MAKEFUN_INPUT_DIR` (default `/input`) and writes `<id>.out` to
`MAKEFUN_OUTPUT_DIR` (default `/output`), creating an empty answer file
when no line passes:

```sh
node main.ts
```

Exit code is 0. Handles inputs from 0 bytes to 20 MB.
