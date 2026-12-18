# Earliest Date

Earliest Date adds a dockable panel for manually choosing an Original Date for the playing track. It also provides **Copy Date to Original Date when empty** in Edit Tags and as an action for MediaMonkey's customizable toolbar. That command affects the selected tracks, not the playing queue, and leaves existing Original Dates alone.

The panel searches MusicBrainz for the five most relevant recordings matching the track's title and first artist. It checks their official releases and presents the earliest dated release found for each recording. The earliest result is limited to those five recordings and depends on MusicBrainz's data; check that a result matches the track before selecting it. Choose a result to update the playing track. Alternatively, use the panel's copy option to copy its Date, including any month and day. After either operation, the album checkbox overwrites Original Date on every track in the same library album, including existing dates. The ordinary Date field is not changed.

The addon sends the playing track's title and first artist to MusicBrainz when it searches. Network failures and incomplete results can be retried. MediaMonkey controls whether metadata changes are also written to file tags. A successful addon message confirms the library update, not that every file tag was written: for example, a locked file can retain its previous tag even if MediaMonkey reports no error. Check file tags when needed and use MediaMonkey's tag synchronization tools to reconcile differences. If an update reports an error, some tracks or file tags may already have changed; inspect them before retrying.

See CHANGELOG.md for history and credits.
