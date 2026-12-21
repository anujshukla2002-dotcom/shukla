# Contributing to RosterLint

Questions, reproducible bugs and small improvements are welcome. Check existing issues first. Replace every real address and name with fictional examples before sharing anything. Do not attach contact lists or customer screenshots.

See the [tester guide](FEEDBACK.md) for a short exercise that needs no personal data.

## Reproduce a decision

Start with two or three rows in the contacts file and at most one exclusion. Record the expected decision and source record. Reverse the input order and check if the outcome changes. Describe which behavior should stay invariant.

## Submit a change

1. Use Node.js 20 or newer. Run `node --test` from the project root for a baseline.
2. Add a regression case in `test/`. The UI tests exercise the generated script with simulated controls. Verify layout and file downloads separately in a browser.
3. Edit `lib/audit.mjs` for shared rules, `cli.mjs` for command options, or `web/` for interface changes. Keep processing local. Avoid logging addresses.
4. Run `node scripts/build.mjs` to regenerate the checked-in HTML, then `node --test`. Include updated documentation and the generated HTML when relevant.
5. Explain the user problem, reasoning, test results and any changes to existing decisions in your pull request. Use synthetic fixtures only.

## Maintainer checks before release

- Rebuild twice and check that the second build leaves no changes.
- Test the sample with and without exclusions. Expect 4 and 3 blocked rows respectively.
- Open the standalone HTML offline, load sample data, select Blocked and search for luma. Check the three matches and confirm the export still has 12 records.
- Try a malformed exclusion and check that no stale results remain. Verify keyboard navigation, narrow screens and file opening in the target browsers.
- Document compatibility changes, update the version in package.json, the template and the feedback draft, and record the actual checks performed.

Two useful areas for feedback are status names that different CRMs export and accessibility of the source record references. Include only synthetic data in public discussions.

### Local layout check

Run `node scripts/layout-check.mjs` after building. Open the generated `layout-check.html` in a browser. It uses synthetic data inside isolated frames at 320, 390, 760, 761 and 1280 pixels. Check the width, clipping and filter results, then inspect the frames visually. Report pending tests separately. This page stays local and is excluded from Git.
