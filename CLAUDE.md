# Security Site Walk

A phone app for security sales reps. Its goal: capture the correct information on a site walk.

## Decisions by the owner

Do not change these without asking the owner.

- The app is **not a CRM**. It has no dashboard, pipeline or follow-up tracker.
- The name on the screen is "Security Site Walk".
- Do not change the file name `Field_Console_Drive.html` or the repo name. Reps have that link. `index.html` only sends the short address to it.
- Sections: fire alarm, CCTV, access control, intrusion.
- Walk screen: **one item at a time**. The first screen lists what is done and what is missing. Each camera or door has its own screen, with its photo at the top.
- Each camera and door gets a photo.
- A "Ready to quote?" check shows the gaps.
- A PDF that the rep can email or download.
- Each rep sees only their own walks.
- City "Other" has a free text field. ICP category names can be changed in Settings. The CCTV section has questions that help pick the platform.
- Never delete saved data without asking the owner. This includes old CRM records in the same storage key.

## Choices made while building (the owner can change them)

- "Ready to quote" needs two things: nothing missing from the walk (company, address, site photo, platform, a location and a photo for each camera and door), and at least 4 of 8 MEDDPICC items marked Confirmed. Assumed counts as zero.
- The PDF has two copies. The customer copy leaves out budget, competitors, deal notes and the deal check. The internal copy has every answer.
- A walk without a sign-in stays on the phone only, and anyone who uses that phone can see it.

## Code

Plain HTML, CSS and JavaScript. No build step. The scripts share one global scope and load in this order:

| File | Holds |
|---|---|
| `js/schema.js` | Every question. Add or change questions here. |
| `js/store.js` | Saved walks (localStorage), photos (IndexedDB), cleaning of old data |
| `js/report.js` | Missing-item check, MEDDPICC, report, PDF |
| `js/drive.js` | Google sign-in and Drive sync |
| `js/app.js` | Pages and events |
| `sw.js` | Offline copy. Add each new file to its list and raise the version. |

- Never rename the storage keys (`encs_...`) or a question key (`k`). Walks on phones use them.
- `main` publishes to the live site. Work on a branch and open a pull request.
- The repo is public. Do not put customer data, prices or account details in it.
- Put text from users or files in the page with `esc()`. The page has a strict content policy: no inline scripts.

## Tests

```
cd tests && npm install && npx playwright install chromium && npx playwright test
```

They run a full fake walk at phone and desktop size, with a stand-in for Google.

Not covered: real Google sign-in and Drive, a real phone camera, dictation, and the iPhone share sheet.

## Writing

Use Simplified Technical English on the screen: short sentences, common words, no jargon.
