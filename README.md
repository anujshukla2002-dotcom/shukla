# RosterLint

**Review a contact CSV offline before importing it into a CRM or mailing list.** Find opt-outs, bounces, repeated addresses and prior contact across an entire file. Each decision points back to a source record. Use one HTML file, a Node CLI or the JavaScript library. No account, network calls or runtime dependencies.

Suppose a signup is in record 3 and an unsubscribe for the same email appears in record 9. Keeping the first row loses the opt-out. RosterLint checks the whole file before classifying any row. Both records are marked **Blocked** and point to **Contacts 9**.

## Try it in a browser

1. [Download RosterLint.html](https://github.com/anujshukla2002-dotcom/shukla/raw/refs/heads/main/RosterLint.html) and open the saved file in a modern browser with JavaScript enabled. If GitHub shows the source, choose **Download raw file**.
2. Select **Try sample data**. Choose **Blocked** and search for `luma`. You should see the two matching opt-out records and one bounced address.
3. Choose **Clear**, select your own files locally and press **Check files**. Review the evidence before acting. **Export all rows** always includes every record regardless of filters.

The [sample contacts](examples/contacts.csv) and [exclusions](examples/exclusions.csv) use fictional addresses. Together they produce these counts.

| Total | Review | Blocked | Held | Duplicate | Invalid |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 12 | 3 | 4 | 3 | 1 | 1 |

## Prepare the input

Use UTF-8 comma-separated files with a header. The browser and CLI accept up to 5 MiB per file. The parser limits each file to 50,000 data records and 256 columns. Headers ignore case and surrounding space. Include one address per record. Quoted commas, double quotes escaped as two double quotes, and embedded newlines are supported.

**Contacts** requires both `email` and `status`. Leave status values blank if unknown. Map your source statuses deliberately. Additional fields, including any separate unsubscribe columns, are ignored. Copy all other restricted addresses to the exclusions file first.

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
| Blocked | `opt-out`, `optout`, `unsubscribed`, `unsubscribe`, `do-not-contact`, `dnc` |
| Blocked | `bounce`, `bounced`, `hard-bounce`, `soft-bounce` |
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

This first version was developed with AI assistance. [MIT license](LICENSE).
