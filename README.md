# RosterLint

**[Try the interactive demo](https://rosterlint.chalkyfly512.chatgpt.site/)** · [Download the offline tool](https://github.com/anujshukla2002-dotcom/shukla/raw/refs/heads/main/RosterLint.html) · [Give feedback](FEEDBACK.md)

**Review a contact CSV offline before importing it into a CRM or mailing list.** Find opt-outs, bounces, repeated addresses and prior contact across an entire file. Each decision points back to a source record. Use one HTML file, a Node CLI or the JavaScript library. The audit runs locally without an account or runtime dependencies.

Suppose a signup is in record 3 and an unsubscribe for the same email appears in record 9. Keeping the first row loses the opt-out. RosterLint checks the whole file before classifying any row. Both records are marked **Blocked** and point to **Contacts 9**.

[Changes](CHANGELOG.md) · [Contribute](CONTRIBUTING.md) · [Report an issue](https://github.com/anujshukla2002-dotcom/shukla/issues/new/choose)

## Try it in a browser

1. Open the [demo](https://rosterlint.chalkyfly512.chatgpt.site/) or open the downloaded HTML file in a modern browser with JavaScript enabled. The fictional sample loads automatically.
2. Select **Show both records** to trace the opt-out. Choose **Show all records**, select **Blocked** and search for `luma`. Expect two opt-outs and one bounce.
3. Choose **Check your CSV** to select files locally and press **Check files**. Review the evidence before acting. **Export all rows** includes every record regardless of filters. **Clear list** removes the results.

The [sample contacts](examples/contacts.csv) and [exclusions](examples/exclusions.csv) use fictional addresses. Together they produce these counts.

| Total | Review | Blocked | Held | Duplicate | Invalid |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 12 | 3 | 4 | 3 | 1 | 1 |

## Prepare the input

Use UTF-8 comma-separated files with a header. The browser and CLI accept up to 5 MiB per file. The parser limits each file to 50,000 data records and 256 columns. Headers ignore case and surrounding space. Include one address per record. Quoted commas, double quotes escaped as two double quotes, and embedded newlines are supported.

**Contacts** requires both `email` and `status`. Leave status values blank if unknown. Map your source statuses deliberately. Map separate restrictions before importing. Common opt-out, bounce and consent headers stop processing to avoid losing a restriction. Other extra fields are ignored. Check custom fields manually.

For example, given a separate `Unsubscribed` column, copy every unsubscribed address to the exclusions file or set its status to `opt-out` in a working copy. Verify the mapping against the original, then remove the mapped extra column from that copy. Never discard an unresolved restriction.

```csv
email,status
alex@example.org,new
team@example.org,sent
ALEX@example.org,opt-out
```

**Exclusions** is optional. Use an `email` header. Every listed address is blocked regardless of other fields. An invalid address here stops the audit. Omit this file only if you have no separate list to check.

## Interpret a result

Email matching trims outer spaces and folds case across the whole address. No alias, plus-tag, dot or company-wide matching is inferred. For syntactically valid addresses the first matching rule below wins across all copies. Ties cite the earliest matching record. Status values ignore case and treat spaces, underscores and hyphens alike.

| Decision | Evidence |
| --- | --- |
| Blocked | Exclusions file or `excluded` status |
| Blocked | `opt-out`, `opted-out`, `optout`, `unsubscribed`, `unsubscribe`, `unsub`, `do-not-contact`, `do-not-email`, `do-not-send`, `dnc` |
| Blocked | `spam-complaint`, `complained` |
| Blocked | `bounce`, `bounced`, `hard-bounce`, `soft-bounce`, `hard-bounced`, `soft-bounced`, `email-bounced` |
| Held | `delivery-delayed`, `temporary-failure`, `mailbox-full`, `inbox-full`, `deferred` |
| Held | `sent`, `contacted`, `replied` |
| Held | Any other unrecognized status |
| Review | First remaining record with blank or `new` status |
| Duplicate | Later copy of a Review record |

**Invalid** flags missing or unsupported addresses. The syntax check covers common ASCII addresses with dotted domains. Some valid international or quoted addresses will need manual review. Resolve invalid records, especially malformed opt-outs, and run the audit again. Source numbers count CSV records with the header as record 1, so a multiline record counts once.

**Review requires human judgment.** This tool cannot establish consent, identity, mailbox existence or deliverability. It sends no email. For shared or sensitive workflows, run locally and keep inputs and reports private. Reports include addresses. Formula-like cells receive a leading apostrophe for spreadsheet readers. Import untrusted fields as plain text and avoid enabling formulas. Do not treat an exported report as a replacement for the original data.

## Command line

Use Node.js 20+ from the repository root. No installation step is needed.

```sh
node cli.mjs examples/contacts.csv --exclude examples/exclusions.csv
node cli.mjs examples/contacts.csv --exclude examples/exclusions.csv --report report.csv
node cli.mjs examples/contacts.csv --strict
```

Standard output contains aggregate JSON counts only. An optional report is created exclusively at a new path. Exit code 0 means the audit ran, 1 indicates a non-Review row under `--strict`, and 2 signals an input or output error. The sample deliberately triggers code 1 under `--strict`.

## JavaScript API

```js
import { audit, report } from './lib/audit.mjs'
const contacts = 'email,status\nalex@example.org,new'
const exclusions = 'email\nALEX@example.org'
const { counts, rows } = audit(contacts, exclusions)
console.log(counts.Blocked) // 1
const csv = report(rows)
```

Pass decoded CSV strings. Omit the second argument if no exclusion list exists. Call `decode(bytes)` for the same UTF-8 and file size checks used by the CLI. The returned rows contain record, email, decision, reason and source.

## Development and feedback

Run `node scripts/build.mjs` and then `node --test`. The generated HTML bundles the same audit module and synthetic fixtures as the CLI. See the [contribution guide](CONTRIBUTING.md) for test cases and release checks. If your export format needs a new mapping, [open an issue](https://github.com/anujshukla2002-dotcom/shukla/issues/new/choose) with a fictional example and the expected decision. Never paste real contacts.

## Help test a real workflow

Run the fictional example before trying a working copy of your export locally. Did a column require a manual mapping? Was it clear which record determined the outcome? Report the app version, browser, what you expected and what happened using only fictional rows. Feedback about confusing outcomes is especially welcome.

Developed with AI assistance. [MIT license](LICENSE).
