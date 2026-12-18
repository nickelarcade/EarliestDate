# Changelog

## 0.1.0 (development)

- Add a switch to disable MusicBrainz search and hide its panel while retaining the selected-track copy action.
- Add retry feedback, a short-lived search cache, and optional broader and recording-ID searches.
- Add configurable date field, automatic updates, earlier-date protection, date precision, result display, bracket removal, and no-result placeholder options.
- Use radio buttons for the date field so the choices remain readable in dark skins.

## 1.2.8

- Wait for playback before searching a track restored at startup, and refresh the panel when a lookup becomes stale.

## 1.2.7

- Restore the MM4 MusicBrainz search and release-date selection method, and display the matching album name.

## 1.2.6

- Use smaller text for search results and hide the status line when results are shown.

## 1.2.5

- Show indexed MusicBrainz first-release dates from a single search, without checking each release's status.

## 1.2.4

- Consider more relevant MusicBrainz recordings and prioritize earlier known releases when selecting candidates.

## 1.2.3

- Use MediaMonkey's window-aware timers for MusicBrainz request delays and timeouts.

## 1.2.2

- Handle MediaMonkey network errors without displaying invalid HTTP codes, and retry temporary failures when no status is available.

## 1.2.1

- Clarified that successful updates refer to MediaMonkey's library; file-tag writes are managed by MediaMonkey and are not independently verified by the addon.

## 1.2.0

- Search MusicBrainz over HTTPS and check all official release pages for the five most relevant recordings.
- Show lookup progress and report incomplete searches and possible partial write failures.
- Restrict the bulk copy command to the selected track list and prevent overlapping addon writes.

## 1.1.6

- Updated the author attribution and added this changelog.

## 1.1.5

- Made the copy-date action available with an icon in MediaMonkey's customizable toolbar and removed its fixed toolbar button.

## 1.1.4

- Moved the selected-track copy-date button from the Earliest Date panel to the right-hand toolbar.

## 1.1.3

- Added the selected-track copy-date action to the Earliest Date panel.

## 1.1.2

- Refreshed the current view after copying dates to selected tracks.

## 1.1.1

- Refreshed the current view after applying a date to an album.

## 1.1.0

- Added a command to copy Date to an empty Original Date for selected tracks.
- Added a panel option to copy the playing track's Date and apply the selected date to its album.

## 1.0.2

- Fixed parsing of MusicBrainz responses when MediaMonkey's response cache is disabled.

## 1.0.1

- Switched MusicBrainz lookups to MediaMonkey's MusicBrainz server and added lookup error details.

## 1.0.0

- Added a dockable panel for MusicBrainz release-date searches and manual updates to Original Date for the playing track or its album.

## Credits

The workflow is based on the MediaMonkey 4 Earliest Date script by yhsiuqs, with subsequent development by wxdude.
