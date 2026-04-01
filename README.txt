AMERICAN DREAM GROUP CLEANING SERVICES - STATIC MULTI-PAGE SITE

What changed in this package:
- customer-facing copy rewritten to sound warmer and more professional
- quote language rewritten to remove internal phrases like "text-ready leads"
- every service quote page now includes a required photo upload section
- each quote requires the full service address
- included Google Apps Script creates a Drive folder named after the lead's full address
- cleaning leads still route to the "Cleaning Leads" tab

Deploy notes:
- this is a static site, so use Vercel "Other"
- leave install/build/output blank if deploying as a pure static site
- replace your current site files with the contents of this package

Apps Script notes:
- update your existing Apps Script project with google-apps-script/Code.gs
- keep SPREADSHEET_ID, SHEET_NAME, and DRIVE_FOLDER_ID script properties
- set SHEET_NAME to Leads if your main site still uses the default tab
- the cleaning site explicitly submits to Cleaning Leads
