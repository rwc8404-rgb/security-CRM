# Security Site Walk

A phone app for security sales reps. Its goal: capture the correct information on a site walk.

## Decisions by the owner

Do not change these without asking the owner.

- The app is **not a CRM**. It has no dashboard, pipeline or follow-up tracker.
- The name on the screen is "Security Site Walk".
- Do not change the file name `Field_Console_Drive.html` or the repo name. Reps have that link. `index.html` only sends the short address to it.
- Sections: fire alarm, CCTV, access control, intrusion.
- Walk screen: **one item at a time**. The first screen lists what is done and what is missing. Each camera or door has its own screen, with its photo at the top.
- Each camera and door gets a photo. Each camera, door, and fire or intrusion device can hold more than one.
- Fire alarm and intrusion have a list of device locations.
- A "Ready to quote?" check shows the gaps.
- A PDF that the rep can email or download.
- Each rep sees only their own walks.
- Reps sign in with their Google email. Each walk is saved to the Google Drive of the rep who signed in.
- City "Other" has a free text field. ICP category names can be changed in Settings. The CCTV section has questions that help pick the platform.
- Ask each thing once. Budget, timeline, competing bids and next step are asked in Customer only, not again for each system.
- Each system has a "There is a ... system now" checkbox. The questions about the current system show only when it is ticked.
- Intrusion has no "Compliance & Permitting" and no "Protection Requirements" section. New intrusion questions go in "Platform and notes", only if they do not repeat another one.
- "Who needs to watch the cameras?" takes more than one answer.
- The rep picks the camera type (PTZ, dome, bullet, varifocal, turret) when dropping a pin. The pin shows the number and the type. There is no question for Hanwha camera lines.
- Lens is a dropdown: Varifocal or Fixed.
- Every number can be typed. No up and down buttons.
- The customer copy has no camera notes. It keeps the camera locations on the site map.
- Never delete saved data without asking the owner. This includes old CRM records in the same storage key.

## Choices made while building (the owner can change them)

- "Ready to quote" needs two things: nothing missing from the walk (company, address, site photo, platform, a location and a photo for each camera and door, a type for each camera), and at least 4 of 8 MEDDPICC items marked Confirmed. Assumed counts as zero.
- The PDF has two copies. The customer copy leaves out budget, competitors, deal notes and the deal check. The internal copy has every answer.
- In the customer copy, each camera has its number, location, type and photo only.
- `RETIRED` in `js/schema.js` lists the removed questions. Their old answers move to the question that replaced them, or show in the internal copy.
- Fire and intrusion devices are optional for "Ready to quote". A device that the rep adds needs a location, not a photo. The limit is 20 photos for each item.
- The current system checkboxes and "Systems they have now" in Customer are one answer. If a rep clears the checkbox, the answers stay in the walk but not in the PDF.
- Sign-in is needed one time on each phone, then the app also works with no signal. There is no skip button, because `DEFAULT_CLIENT_ID` in `js/drive.js` is set. If it were empty, sign-in could not work, so the rep could go on without it.
- Walks made without sign-in move to the first rep who signs in on that phone.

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
