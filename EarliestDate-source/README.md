# Earliest Date

Earliest Date adds a dockable panel for manually choosing an Original Date for the playing track. It also provides **Copy Date to Original Date when empty** in Edit Tags and as an action for MediaMonkey's customizable toolbar. That command affects the selected tracks, not the playing queue, and leaves existing Original Dates alone.

The panel follows the MediaMonkey 4 script's MusicBrainz search method: it searches for up to 100 recordings matching the track's title and first artist, finds the earliest dated release included in the search response for each recording, and displays the first five in date order with their release names. The original script accepts dates from 1870 through 2029. The release lists included in a search response may be incomplete, and the first 100 matches may omit earlier recordings. The query asks for recordings associated with official releases, but the displayed date is not separately checked for release status. Results depend on MusicBrainz's current data; check the recording and release before choosing a date. Alternatively, use the panel's copy option to copy its Date, including any month and day. The album checkbox applies the selected value to every track in the same library album and may overwrite existing values; the earlier-only setting protects earlier dates when applying a search result. Search results update Original Date by default, or Date if selected in settings. The copy option targets Original Date.

The addon sends the playing track's title and first artist to MusicBrainz when it searches. Network failures and incomplete results can be retried. MediaMonkey controls whether metadata changes are also written to file tags. A successful addon message confirms the library update, not that every file tag was written: for example, a locked file can retain its previous tag even if MediaMonkey reports no error. Check file tags when needed and use MediaMonkey's tag synchronization tools to reconcile differences. If an update reports an error, some tracks or file tags may already have changed; inspect them before retrying.

## Settings

Open the add-on's configuration from Tools > Addons. Choose Date or Original Date, whether to apply the earliest result automatically, and whether a found date must be earlier than an existing date. Earlier-only protection is also applied to each track when updating an album. Search results can show and save the available month and day, display 1–50 results, and show or hide artist, album and track names. Bracketed search text can optionally be removed.

**Enable MusicBrainz Search for Earliest Date** is on by default. Turn it off to hide the search panel and stop searches; the separate copy action remains available for one or more selected tracks whose Original Date is empty.

The default search follows the original MM4 approach described above. Optional enhanced search makes up to two additional requests for earlier recordings when the initial search finds dated results. It may find earlier candidates, but cannot guarantee the earliest release. Optional recording-ID search uses an unambiguous MusicBrainz recording ID from the track's extended tags when available, and otherwise uses the artist and title. An ID narrows the search to that recording and might exclude a different recording of the same song.

Successful search responses are cached in memory for ten minutes, up to 100 requests. Temporary network failures and timeouts are retried with progress messages; an unsuccessful search does not apply the no-result placeholder.

By default, automatic updates are off and a search starts automatically only when the chosen date field is empty. You can search anyway or change that setting. An optional placeholder year can be chosen when a successful search returns no dated results; it is applied automatically only if automatic updates are also enabled. A network error never applies the placeholder. The separate Copy Date to Original Date action always targets Original Date.

See CHANGELOG.md for history and credits.

The project's original contributions are offered under the MIT License in LICENSE. The licensing of the earlier MediaMonkey 4 script and any permissions required for adapted material remain unconfirmed.
