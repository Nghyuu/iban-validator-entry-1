# Fastest Bulk IBAN Checksum Validator in Node

[![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Nghyuu/iban-validator-entry-1/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Nghyuu/iban-validator-entry-1/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

An entry for the [make.fun](https://make.fun) bounty
[Fastest Bulk IBAN Checksum Validator in Node](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9).

`main.ts` (plain JavaScript, Node 22 standard library only) reads the
single `.in` file from `$MAKEFUN_INPUT_DIR` (falling back to `/input`)
and writes one answer per input line to the matching `.out` file in
`$MAKEFUN_OUTPUT_DIR` (falling back to `/output`): `CC VALID`,
`CC INVALID`, or `XX INVALID` when the first two non-space characters
are not both ASCII letters.

It makes one pass over the raw bytes: spaces are skipped, lower-case
letters are folded up, lines that are already decided (bad leading
letters, a letter among the check digits, punctuation or a non-ASCII
byte in the body, more than 34 characters) are answered immediately
and the rest of the line is skipped with a native newline search. The
mod-97 checksum folds the body into a running remainder as it is
read and folds the first four characters in at the end, where the
IBAN rearrangement puts them, reducing only once the remainder
passes ten million. Answers are written into a preallocated buffer.
