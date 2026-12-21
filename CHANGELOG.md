# Changes

## 0.1.1 · 21 December 2026

- Open directly on fictional data in the [interactive demo](https://rosterlint.chalkyfly512.chatgpt.site/). Trace the effect of a later opt-out with one click.
- Prepare a feedback draft from fixed choices without including contact data. Review the draft on GitHub or save a text copy.

- Prevent a misleading Review result when an export has a blank status and a recognized separate opt-out or consent column. The audit now stops and requests an explicit mapping.
- Block common variants such as opted out, do not email and spam complaint. Preserve explicit mailbox full and deferred events as Held with the source of the delivery issue.
- Show a card per contact on narrow screens. Move focus to the results heading, enlarge tap targets and clear stale result text on input changes.
- Add regression tests for suppression precedence, spreadsheet formula markers, filters and export handling.

The header check is intentionally conservative. Files containing a recognized extra restriction column require a mapping even if every value in that column is empty. Review custom column names before running the audit.

## 0.1.0

- Introduce local CSV review, an optional exclusion list, record-level evidence, a browser interface, Node command line and shared JavaScript library.
