# Architecture

Punch Freeze Diff is a static vanilla TypeScript application built with Vite.

## Data flow

```text
Earlier CSV ─┐
             ├─> bounded CSV parser ─> header/row normalization ─┐
Current CSV ─┘                                                  ├─> stable-ID diff
                                                                │
                                                                └─> inline result
                                                                      ├─> CSV download
                                                                      └─> Markdown download
```

All product transformation happens in browser memory. There is no backend, worker, storage,
analytics, provider, account, service worker, or network API.

## Modules

- `src/csv.ts`: bounded RFC 4180 parser with source-row provenance.
- `src/normalize.ts`: explicit header aliases, stable IDs, status grouping, and duplicate checks.
- `src/diff.ts`: deterministic transition and field-change classification.
- `src/export.ts`: formula-safe CSV and escaped Markdown serialization.
- `src/main.ts`: file selection, automatic orchestration, semantic rendering, downloads, and
  recovery.
- `src/styles.css`: mobile-first responsive appearance with automatic light/dark tokens.

## Trust boundaries

- File contents are untrusted text.
- Source values are never inserted as HTML.
- Formula-leading CSV output cells are neutralized.
- Identity requires a stable source ID; fuzzy matching is prohibited.
- Unknown statuses remain literal values.
- Errors are mapped to short user-safe messages.
- Bounds limit memory and rendering work.

## Determinism

Given the same file order and bytes, the parser, normalization, comparison, result ordering, and
downloads produce the same content. Filenames avoid timestamps.
