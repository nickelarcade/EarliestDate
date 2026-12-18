# Earliest Date: portable manual tests

Use only the portable copy at `C:\Apps\MediaMonkey` and the generated files in `C:\Apps\MediaMonkey\EarliestDate-test-media`. In MediaMonkey search for `Earliest Date QA` to show four tracks. A, B and C belong to the QA Artist album; A and B are on disc 1 and C is on disc 2. D belongs to QA Other Artist's separate album with the same title. All four have Date `1/3/2022`. As last checked, A and D have Original Date `1/3/2022`, B has `1960`, and C has `8/15/2002`.

## 1. Multi-disc album overwrite

1. Select D, open Properties with `Ctrl+Alt+P`, and set **Original date** to `2005`. Leave Date at `1/3/2022` and save.
2. Confirm B and C still show Original Date `1960` and `8/15/2002`. If the search view doesn't show the Original Date column, use Properties to inspect each track.
3. Right-click A and choose **Play now**. Pause it if you like; the Earliest Date panel must say **QA Artist — A**, not the name of another track. The fixture contains very quiet generated noise.
4. In the Earliest Date panel check **Copy the value from Date to Original Date instead**. Wait for the message saying it saved `1/3/2022` to this track. Then check **Apply this date to every track on the album** once.
5. Record the message and track count. Verify A, B and C all show Original Date `1/3/2022`, including C on disc 2; D should still show `2005`. Confirm Date remains `1/3/2022` on all four. Note whether the visible column updates without scrolling or refreshing.
6. Check the actual file tags with PowerShell, using the command below. Look for the `ORIGINAL DATE` tag. The generated B, C and D files may also contain an older `originaldate` tag; note both if present. Do not rely on the Properties dialog alone to establish what was written to disk.

```powershell
1..4 | ForEach-Object {
  $qaFile = 'C:\Apps\MediaMonkey\EarliestDate-test-media\{0:00}.flac' -f $_
  Write-Host "`n$qaFile"
  ffprobe -v error -show_entries format_tags -of json $qaFile
}
```

## 2. Test a real file-tag write failure

This locks only generated fixture B and allows other applications to read it, but prevents writing or replacing it. Keep the PowerShell window open during the test.

1. Select A and open Properties. Change **Date** to `1/2/1988`; leave its Original Date as it was and save. Select/play A and make sure the panel still says **QA Artist — A**.
2. Open a new PowerShell window and run:

```powershell
$qaLock = [System.IO.File]::Open('C:\Apps\MediaMonkey\EarliestDate-test-media\02.flac', [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::Read)
```

If that command reports an error, stop and report it; the file may not be locked. Keep this window open.
3. In the panel, check **Copy the value from Date to Original Date instead**, wait for it to save A, then check **Apply this date to every track on the album**. Record the exact addon message and any MediaMonkey error or warning. If a dialog appears, record its text before dismissing it.
4. **While the lock is still held**, run the `ffprobe` loop from test 1 in another PowerShell window and record the `ORIGINAL DATE` values for A, B, C and D. Also record the dates displayed in MediaMonkey. A database update, a successful-looking message, and a successful file-tag update are separate observations.
5. In the original PowerShell window release the lock, even if the test fails:

```powershell
if ($qaLock) { $qaLock.Dispose(); $qaLock = $null }
```

6. Run the `ffprobe` loop again after release. Note whether MediaMonkey retries the tag write, and send the messages, visible values and before/after tag output back for review. Avoid rescanning before collecting those results, since a rescan can change the database values being investigated.

## Upgrade test

The original 1.1.6 package and its source were not found. Installing 1.2.0 over itself, removing it, reinstalling it and restoring its panel after restart have passed, but none is a genuine upgrade from 1.1.6. Preserve this as unverified unless an authentic 1.1.6 build is recovered.
