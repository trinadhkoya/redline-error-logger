# Redline – Page Error Logger: changelog

Author: Trinadh Koya (trinadhkoya9@gmail.com). Versions follow semver; every change raises at least the patch number.

## 0.3.5
- Fix: the report preview tab now shows the Redline icon. The website pages also list more icon sizes so every browser finds one.

## 0.3.4
- Fix: on narrow windows and phones the timeline rows are stacked (time on top, full-width card) instead of squeezed.

## 0.3.3
- Fix: on newer Chrome and Brave the preview showed the buttons but no report, because the sandboxed frame it used does not run the report's script there. The preview now draws the report directly in its own page, with the style and script as normal files. No sandbox, no frame, no handshake. The downloaded report is still one self-contained file.
- The preview bar and the report now wrap properly on narrow windows.

## 0.3.2
- Fix: the report preview could stay on "Loading…" with a blank page, because the viewer could miss the signal that the report frame was ready. The frame is now created after the listener, with a ready/shown handshake.
- The preview page has a logo, a loading screen with a message, an error message if something fails, and clearer button labels.
- The report says "No problems found" (or "Nothing recorded yet") instead of showing an empty timeline.

## 0.3.1
- The main popup button is now "Preview report": it opens the report in a new browser tab (with Refresh and Download HTML). Downloading is still one click away.

## 0.3.0
- New: "Hide known noise" (favicon 404s, cache misses, ad-blocker blocks, other extensions, ResizeObserver warnings), on by default, with a note saying what was hidden. "Hide this kind" on any row.
- New: "Copy bug report" (Markdown for Jira, GitLab or GitHub) in the report and in the popup.
- New: "Copy as cURL" on every request (method and address only; headers and body are not recorded).
- New: slow requests (1 second or more) are marked amber with a SLOW tag, every request has a timing bar, a Slow filter, and the summary shows the slowest request.

## 0.2.1
- Fix: events are now sorted by time in the report and the text log (response text arrives a moment later and could appear out of order).
- Tested end to end in Chrome with a local page: fetch, XHR, console errors, crashes, rejected promises, failed images, page changes and secret masking all work.

## 0.2.0
- New: a "Pause recording" switch and a "Save response text of failed requests" switch in the popup.
- The popup now says plainly that nothing leaves the computer.

## 0.1.3
- Renamed to Redline – Page Error Logger. Removed every internal name from the code.

## 0.1.2
- Added the author's email to the manifest, the report footer and this file.

## 0.1.1
- Fix: the "Group repeats" checkbox in the report toolbar was stretched.
- The report footer and the manifest now show the version and the author.

## 0.1.0
- First version: collects console errors, uncaught errors, rejected promises and failed requests.
- Downloadable HTML timeline report and a plain-text log. Secrets are masked.
