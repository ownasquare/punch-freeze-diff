# Contributing

Punch Freeze Diff is intentionally narrow. Changes should preserve:

- two explicitly ordered CSV inputs;
- automatic local analysis after the second valid selection;
- one literal, source-linked change register;
- stable-ID matching only, never description similarity;
- conservative status semantics and fail-closed duplicate handling;
- no upload, account, analytics, credential, provider, or source-system mutation;
- no scope, completion, compliance, payment, safety, or legal conclusion.

## Development

```sh
npm ci
npm run validate
```

Use synthetic fixtures only. Add focused tests for every parser, normalization, transition,
export, UI, accessibility, or failure behavior you change. End-to-end tests belong in Playwright.
This vanilla TypeScript project does not use Cypress.

## Pull requests

Explain the user-visible outcome, interaction impact, responsibility boundary, and exact validation
commands. Do not add navigation, setup, settings, login, confirmation, or a separate result-opening
action unless it is essential to the core outcome and documented.
