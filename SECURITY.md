# Security

## Data handling

Punch Freeze Diff processes selected CSV files in the browser. The product code does not upload,
persist, transmit, or analyze files through a remote service. It includes no account, analytics,
telemetry, credential, API key, or provider integration.

Do not load files you are not authorized to review. Browser extensions, operating-system services,
and a locally modified build remain outside this repository's control.

## Input boundaries

- Each file must be a local UTF-8 CSV within the documented size and row limits.
- CSV text is parsed as data and never executed.
- Spreadsheet formula-leading cells are neutralized in generated CSV downloads.
- User-controlled values are rendered as text, not HTML.
- Stable item IDs are required; duplicate or conflicting IDs fail closed.
- The app never writes to either source file or to a construction-management system.

## Decision boundary

The app reports literal differences between two supplied files. It does not decide contractual
scope, entitlement, responsibility, cause, completion, quality, safety, code compliance,
certification, approval, payment, or legal rights. A human must review both source rows and the
governing project records.

## Reporting a vulnerability

Open a GitHub security advisory for the repository when available. Include a minimal reproduction,
affected version, and expected impact. Do not include real project records, personal data,
credentials, or confidential construction documents.
