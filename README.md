# Earliest Date for MediaMonkey 2024

Earliest Date is a MediaMonkey add-on for finding and setting original release dates. See [the add-on README](EarliestDate-source/README.md) for details and [the changelog](EarliestDate-source/CHANGELOG.md) for history and credits.

- `EarliestDate-source/` contains the add-on files.
- `EarliestDate-tests/` contains automated tests, manual test notes, and publication review notes.

To run the automated tests, install Node.js and run the following command from this folder:

```powershell
node --test EarliestDate-tests/*.test.js
```

Review `EarliestDate-tests/PUBLICATION_REVIEW.md` before distributing the add-on publicly.

The installable add-on package is [`EarliestDate.mmip`](EarliestDate.mmip). Download it and open it with MediaMonkey to install the add-on.

The project's original contributions are offered under the [MIT License](LICENSE). The addon is based on an earlier MediaMonkey 4 script; its licensing and any permissions required for adapted material remain unconfirmed. See the publication review for details.
