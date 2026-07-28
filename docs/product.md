# Product boundary

## User and trigger

Punch Freeze Diff is for a general-contractor project manager or superintendent who receives a
revised punch-list CSV after an agreed walk or frozen baseline.

## One outcome

The app answers one bounded question: **what literal item-level content or status changed between
the earlier and current exports?**

It returns a source-linked register of added, removed, reopened, closed, and field-changed rows.

## Included

- local UTF-8 CSV parsing;
- bounded common header aliases;
- stable-ID matching;
- exact old/new field comparison;
- bounded open-like and closed-like status transitions;
- duplicate/conflicting ID detection;
- source row numbers;
- in-place summary and detailed evidence;
- optional local CSV and Markdown downloads.

## Excluded

- task creation, assignment, messaging, approvals, signatures, or platform sync;
- PDF or drawing comparison;
- image recognition, OCR, semantic similarity, or AI-generated interpretation;
- contract, scope, entitlement, change-order, responsibility, or cause decisions;
- completion, quality, safety, inspection, code, certification, or acceptance decisions;
- invoice, retainage, final-payment, or legal decisions;
- hosted infrastructure, accounts, analytics, providers, credentials, or payments.

`Added` and `removed` describe file presence only. `Reopened` and `closed` describe a recognized
status transition only. Every result still requires human source review.

## Proof boundary

Public pain and workaround evidence supported building a local experiment. It does not prove users,
buyers, demand, usage, retention, payments, revenue, production operation, or market fit.
