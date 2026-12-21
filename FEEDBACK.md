# Try RosterLint and report a problem

[Open the demo](https://rosterlint.chalkyfly512.chatgpt.site/) in a browser. The sample is fictional and no sign-in is needed. The checker does not send email.

## One-minute test

1. Click **Show both records**. Can you tell why record 3 was blocked? Both matching records should point to record 9, where the address opted out.
2. Choose **Show all records**, then **Blocked**. Search for `luma`. You should see three records with two different reasons.
3. Choose **Export all rows**. The CSV should contain all 12 sample records and a header even though the view is filtered.

## Try a CRM export safely

For a private local test, use the [offline HTML](https://github.com/anujshukla2002-dotcom/shukla/raw/refs/heads/main/RosterLint.html) and a working copy. Keep the original file and any restrictions intact. Check if a field name or status is unclear. To reproduce a header problem without using any real information, try this fictional CSV.

```csv
email,status,Unsubscribe Date
person@example.org,new,2026-03-01
```

The tool should stop and request that you map the extra column. In this example you could set the status to `opt-out` and remove the date column in a copy. The resulting record should be blocked.

## Share what you learned

Search [existing issues](https://github.com/anujshukla2002-dotcom/shukla/issues) first. For a new issue, select **Feedback** in the app. Choose the workflow and outcome. The draft contains fixed choices and prompts. Files, rows, searches and results are excluded.

- **Open GitHub draft** opens a prefilled issue for you to edit and review. GitHub sign-in is required to post. Opening the draft does not submit it.
- **Save draft** downloads a text file you can edit locally without a GitHub account. It does not send feedback.

Describe your browser or Node version, what you tried, what you expected and what happened. Tell us if you used the sample or tried a local workflow. Repeated use and one-time testing are both useful to understand. Only include fictional examples, never customer addresses, screenshots with private data, API keys or reports.
