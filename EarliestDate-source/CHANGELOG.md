# Changelog

## 1.0.0 — First release

- First public release of Earliest Date for MediaMonkey 2024.

## 0.2.0 — December 18, 2026

- Restored the MediaMonkey 4-style MusicBrainz search and added album names to the results.
- Added optional broader searches and searches using a track's MusicBrainz recording ID.
- Added connection feedback, retries, and a short-lived cache for repeated searches.
- Added an option to disable MusicBrainz searching and hide its panel while keeping the selected-track copy command available.
- Added settings for the target date field, automatic updates, earlier-date protection, month and day, result count and display, bracket removal, and a no-result placeholder.
- Reduced the space used by search results and improved the date-field controls for dark skins.
- Fixed a startup issue that could leave the panel searching when playback had not started.

## 0.1.0 — Initial development snapshot, December 17, 2026

- Added a dockable panel to search MusicBrainz for the playing song and manually apply a date.
- Added an option to copy the playing track's Date to Original Date and to apply a chosen date to its album.
- Added a command to copy Date to an empty Original Date for selected tracks, available through Edit Tags and the customizable toolbar.
- Improved network error handling, update feedback, and refresh behavior.
- Created an installable addon package.

## Credits

The workflow is based on the MediaMonkey 4 Earliest Date script by yhsiuqs, with subsequent development by wxdude.
