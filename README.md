# Earliest Date for MediaMonkey 2024

Earliest Date helps you fill in original release dates while listening to your music.

## Find an earlier release date

Play a song with an empty Original Date, and the Earliest Date panel searches MusicBrainz. Review the results and click the matching date to save it. If Original Date already has a value, click **Search anyway** to look it up.

*Screenshot placeholder: Earliest Date search results panel*

## Copy Date to Original Date

Select one or more tracks, right-click, and choose **Edit Tags → Copy Date to Original Date when empty**. Each track's Date is copied to Original Date only if Original Date is empty.

*Screenshot placeholder: track context menu with Edit Tags expanded*

## Install

1. Download [EarliestDate.mmip](EarliestDate.mmip).
2. In MediaMonkey 2024, open **Tools → Addons**, click **Add**, and select the downloaded file.
3. Restart MediaMonkey if prompted.

## Tests

`EarliestDate-source/` contains the add-on files, and `EarliestDate-tests/` contains automated tests and manual test notes. To run the automated tests, install Node.js and run this command from the project folder:

```powershell
node --test EarliestDate-tests/*.test.js
```

## License

The project's original contributions are offered under the [MIT License](LICENSE). Earliest Date builds on the MediaMonkey 4 script by yhsiuqs, with subsequent development by wxdude.
