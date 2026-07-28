# Punch Freeze Diff

Punch Freeze Diff compares an earlier punch-list CSV with a current export and shows only literal
item changes: added, removed, reopened, closed, or field-changed.

It is a local, deterministic review aid for general-contractor project managers and superintendents
who need to understand how a punch list moved after an agreed walk or frozen baseline. Files stay
in the browser. The app has no account, upload, analytics, provider, credentials, or project-system
connection.

> A difference is administrative evidence, not a scope, entitlement, completion, quality,
> compliance, payment, or legal decision. Review both source rows and the governing project records.

## Minimum-interaction workflow

1. Select or drop the **earlier baseline CSV**.
2. Select or drop the **current CSV**.
3. Read the automatically rendered result.

The two ordered selections are essential: reversing the files reverses added/removed,
reopened/closed, and old/new values. There is no separate Run, Continue, Next, confirmation, or
view-results action. A visible swap control is available only as recovery.

## Expected CSV

Each file needs a stable item-ID column. Common aliases such as `Number`, `Item Number`, `Punch
Item Number`, `ID`, and `Item ID` are accepted. The app compares every supplied column after
normalizing headers and recognizes bounded open/closed status aliases for reopened and closed
classification.

```csv
Number,Title,Status,Location,Assignee Company,Due Date
101,Patch wall,Open,Unit 204,North Drywall,2026-07-31
102,Adjust door,Closed,Unit 206,Prime Carpentry,2026-07-28
```

Identity is never guessed from similar descriptions. Missing or duplicate stable IDs fail closed.
See [the CSV contract](docs/csv-contract.md).

## Run locally

Requirements: Node.js 20.19 or newer and npm.

```sh
npm ci
npm run dev
```

Open the localhost address shown by Vite.

## Validate

```sh
npm run format:check
npm run lint
npm run typecheck
npm run test:unit
npm run build
npm run test:e2e
npm run audit:project
npm audit --audit-level=high
```

`npm run validate` runs the complete repository gate. Playwright is the only E2E harness. Cypress
is not installed because this is not a React project.

## What the result means

- **Added:** the ID exists only in the current file.
- **Removed:** the ID exists only in the earlier file.
- **Reopened:** a recognized closed-like earlier status changed to a recognized open-like status.
- **Closed:** a recognized open-like earlier status changed to a recognized closed-like status.
- **Changed:** one or more literal fields differ without a recognized reopened/closed transition.
- **No change:** the normalized row is the same and is omitted from the change register.

Unknown status text is preserved as a literal field change; it is not interpreted as completion.
Source row numbers and old/new values remain visible.

## Documents

- [Product boundary](docs/product.md)
- [Architecture](docs/architecture.md)
- [CSV contract](docs/csv-contract.md)
- [Interaction rationale](docs/interaction-rationale.md)
- [Monetization hypothesis](docs/monetization-hypothesis.md)
- [Security](SECURITY.md)
- [Contributing](CONTRIBUTING.md)

## Proof status

Punch Freeze Diff is a local open-source experiment. Its fixture-backed local workflow, unit,
browser, accessibility, responsive, package, dependency, credential-shape, and license gates have
passed. Its source is published on public GitHub `main`; exact validation and publication evidence
is recorded in the completion document and global registry after remote readback. There is no
hosted, production, provider, payment, buyer, usage, retention, revenue, or demand proof. Public
problem and workaround evidence is not market proof.

## License

[MIT](LICENSE)
