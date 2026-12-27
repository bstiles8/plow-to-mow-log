# Plow-to-Mow Log

A phone log for plow and lawn routes. Tap Start when you pull in and Done when you leave. It keeps the times, the work, the salt, photos and docs for each stop, and makes a PDF or spreadsheet of one customer's visits.

Open it: https://bstiles8.github.io/plow-to-mow-log/

On an iPhone, add it to the Home Screen (Share, then Add to Home Screen) and open it from that icon.

## Where the data lives

Everything you enter stays in the browser on your phone. There is no server and no account, and the page is set to refuse connections to any other site. Two things leave the app only when you ask: a map link opens Apple Maps or Google Maps with that stop's address, and Send hands a file to the app you pick. The Backup screen saves a second copy as a file.

## Build

    npm ci
    sh build.sh

The app is written to `site/`. A push to `main` builds it and publishes it to GitHub Pages.

## Check

`flows.mjs` replays the flows listed in `FLOWS.md` in Playwright at phone size. It expects a test photo at `/tmp/p.jpg`.

## Credits

Atkinson Hyperlegible Next (SIL Open Font License 1.1), Lucide icons (ISC), jsPDF (MIT) and PDF.js (Apache 2.0).

This code is public so the app can be hosted here. It has no open-source license.
