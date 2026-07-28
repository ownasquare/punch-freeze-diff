# Interaction rationale

## Shortest complete path

1. Select the earlier baseline.
2. Select the current export.
3. Read the result that appears automatically.

Two file-selection interactions are essential because the comparison is directional. Reversing the
files reverses:

- added versus removed;
- reopened versus closed;
- earlier versus current values.

The app cannot infer chronology safely from filenames or file metadata, so each role is visibly
labeled. It never silently swaps the files.

## Removed interactions

There is no Run, Continue, Next, confirmation, mode selection, settings, login, setup, credential,
navigation, or view-results action. Processing begins automatically after the second valid file.

The swap action is recovery for incorrectly ordered inputs. File replacement is recovery for one
invalid input. CSV and Markdown downloads are optional result actions, not prerequisites to the
primary outcome.

## Visual and accessibility contract

CloudConvert is a simplicity benchmark: immediate purpose, obvious file targets, visible progress,
and a clear result. It is not a mandatory layout or brand reference.

The app uses semantic controls, visible focus, concise live status, 44-pixel targets, reduced-motion
support, automatic light/dark appearance, and responsive phone/tablet/desktop layouts.
