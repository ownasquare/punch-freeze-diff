# CSV contract

## Encoding and bounds

- UTF-8 text; an initial byte-order mark is accepted.
- Comma-delimited RFC 4180-style quoting.
- Quoted commas, doubled quotes, CRLF, and embedded newlines are supported.
- Each file is limited to the bounds enforced in `src/csv.ts`.
- Empty files, malformed quotes, and rows beyond the configured limit fail closed.

## Stable item ID

Each file must contain one recognized stable-ID header. The bounded alias table is defined in
`src/normalize.ts` and includes common generic and construction-export labels.

IDs are compared after whitespace trimming and case normalization. The original value stays
available for evidence. Blank IDs and duplicate normalized IDs fail closed. The app never guesses
identity from description, location, trade, or row order.

## Fields

Known header aliases are normalized to canonical labels for comparison. Unknown columns are still
compared by a normalized header key and displayed with their original label. Duplicate normalized
headers fail closed because the source meaning would be ambiguous.

Comparison normalization may standardize line endings and surrounding whitespace. Original cell
values remain available for old/new display and export.

## Status transitions

The code defines bounded open-like and closed-like status groups.

- closed-like earlier → open-like current: `reopened`;
- open-like earlier → closed-like current: `closed`;
- any other literal status difference: `changed`.

An unknown status is never treated as proof of completion. A recognized `closed` transition is
still only a report of the supplied row text.

## Spreadsheet safety

Downloaded CSV cells beginning with a spreadsheet formula marker are prefixed with a single quote.
The source file is not modified.
