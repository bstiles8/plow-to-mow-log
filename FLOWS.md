# Main flows

All of these are replayed by `flows.mjs` (phone size, then one desktop check).

## Build a route
- Start: index.html, "Your route"
- Steps: "Paste a list", paste lines, "Add these stops"; "Change route", "Up"/"Down", "Edit", "Add a stop", "Finished"
- Expect: stops listed in order with name and address

## Log a visit
- Steps: tap a stop, "Start", pick work, salt +, note, "Take a photo", "Done"
- Expect: timer runs; photo shows a date stamp; route row says "Done" with the time
- Also: "Done" with no work picked asks first; starting a second stop offers "Finish and start here"; "Started by mistake" throws the visit away

## History and corrections
- Steps: "History", tap a visit, "Change this visit", change Arrived, "Save new times"
- Expect: visit shows "Corrected" with the first recorded times

## Send a record
- Steps: "Send", pick a customer, "Make a PDF", "Make a spreadsheet"
- Expect: a PDF with the photo and a .csv file; a copy box appears as a fallback

## Backup
- Steps: "Backup", "Save a backup file"; in a new browser, "Open it", pick the file
- Expect: the file brings back stops, visits, photos and docs; a wrong file is refused

# Change on Dec 26: pasted lists from the owner's route sheet
- "1. Mill Lofts - 40 Sample St, Bath, ME" becomes name "Mill Lofts", address "40 Sample St, Bath, ME"
- Rows copied from the sheet (Stop, Name, Address columns) give the same result, and the header row is skipped
- "Smith house, 12 Example Rd, Bath" still splits at the first comma

# Change on Dec 26: directions on the stop page
- Before "Start", the stop page shows "Directions from where you are" with "Apple Maps" and "Google Maps"
- Each opens that app's driving route to the stop's address in a new tab; a stop with no address uses its name
- The two links are not shown once a visit is running

# Change on Dec 26: new look and a faster route screen
- Route screen: a progress line ("3 of 10 stops done", time on site, salt used), then a colored sign for the next stop with its number, "Directions" and "Start", then every stop as a row
- "Start" on the sign starts the visit without opening the stop first; "Directions" opens Apple Maps on Apple devices and Google Maps elsewhere
- While a visit is running, the sign shows that stop with the timer and "Open visit"
- A stop counts as done for 12 hours or until "Start a new round" is tapped; the round start is kept in the backup file; History is never changed by it
- When every stop is done the sign is replaced by "All N stops done" and "Start a new round"
- Stop page: Start, the timer and Done sit in a colored bar at the bottom
- History rows show a short date and the two clock times
- Font is Atkinson Hyperlegible Next and icons are Lucide, both built into the page by build.sh
- Dec 26, later: the owner asked for blue or blue-green instead of yellow; the sign color is now #62b6cc, kept bluer than the green used for Done

# Change on Dec 26, 10:51 PM: Docs for each account
- Stop page: a "Docs" button under the site notes, shown before and during a visit, with the number of files
- Docs screen: list of that stop's files, "Add a doc" (photos and PDFs, several at once; PDFs up to 12 MB; other file types are refused with a message)
- Doc screen: the photo or every PDF page shown on the page, a Name box, "Send or save a copy", "Remove this doc" (asks first)
- Docs live on the stop, are written into the backup file, and are removed with the stop (the question says so)
- The PDF reader (pdf.js, copied by build.sh) loads in the background when the app opens so PDFs open later with no signal
- Not checked: a real iPhone or any Safari engine; Word, Excel and other file types are not supported yet

# Change on Dec 27: saved on the phone
- Everything is saved in the browser on the phone (IndexedDB) as it is entered; a reload brings back the route, visits, photos, docs and a running visit with its clock
- The app's own files are stored by a service worker, so it opens with no signal after the first visit; a new build replaces them the next time the app is opened
- The header button says "Backup"; it turns into "Save backup" only if the phone refuses a save, and a message says so
- Backup screen: says the log is on the phone, shows the date of the last backup file, and keeps "Save a backup file" and "Open a backup file"
- Two tabs: a tab that is behind shows the newer copy instead of writing over it
- If the saved copy is cleared while the app is open, the next change writes the whole log back; if the phone drops the store while the app is in the background, the next change opens it again
- On an iPhone in Safari, a note says to add the app to the Home Screen and open it from there
- Not checked: a real iPhone or any Safari engine

# Change on Dec 28: a contact for each stop
- "Add a stop" and "Edit stop" have "Contact name", "Phone" and "Email"; all three are optional
- The stop page shows the contact under the name with "Call", "Text" and "Email"; each opens the phone's own app, and only the ones that were filled in show
- A stop with no contact shows "Add a contact for this stop"; "Change" and that link open the stop's form, and "Save stop" comes back to the stop
- While a visit is running the contact sits below the visit, so the work buttons stay at the top
- The contact is saved on the phone with the stop and goes in the backup file
