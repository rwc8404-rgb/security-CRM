# security-CRM

**Security Site Walk**: a phone app for site walks. It covers fire alarm, CCTV, access control and intrusion.

Open `Field_Console_Drive.html`. Each camera and door gets its own screen and photo. The app shows what is missing, checks if the walk is ready to quote, and makes a PDF to email or download. It works with no signal after the first visit.

- **Data:** walks stay on the phone. After Google sign-in, each walk also goes to the rep's own Google Drive.
- **Google sign-in:** set the Google OAuth Client ID as `DEFAULT_CLIENT_ID` in `js/drive.js`. Then every rep must sign in. In Google, add each web address of the app under Authorized JavaScript origins, and turn on the Google Drive API.
- **Development:** see [CLAUDE.md](CLAUDE.md).

Libraries in `vendor/`: jsPDF, jsPDF-AutoTable, PDF.js, and the Barlow, Inter and Roboto Mono fonts. Licenses are next to them.
