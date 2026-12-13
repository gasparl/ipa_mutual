# Sound Atlas

Open **[index.html](index.html)** directly in a modern browser. It is a standalone HTML file containing its own data, CSS, and JavaScript. No installation, server, or internet connection is needed to explore. External source links require a connection.

The map includes **46 languages, all 24 EU official languages, and 155 selectable reference inventories** from PHOIBLE 2.0.

- **Compare languages:** inspect the shared and unshared IPA entries for any pair, with separate vowel/consonant filters and a marginal-sound setting.
- **Overlap matrix:** choose a language set, compare its inventories, click a cell to inspect a pair, or export the matrix as CSV.
- **Explore sounds:** search IPA symbols or descriptions, sort by presence in the selected set, and open a profile to inspect reference inventories and source annotations.
- **Reference inventories:** choose another documented variety or analysis. That choice applies to every view.

Settings are stored locally in the browser when supported. “Reset explorer” restores the initial selection. No analytics, remote fonts, APIs, or runtime dependencies are used.

## Reading the result

Overlap is exact IPA-entry Jaccard similarity: the number of shared entries divided by the number of distinct entries in either reference inventory. The comparison normalizes canonically equivalent Unicode strings but preserves all phonetic marks. It excludes tone entries and never adds allophones to the phoneme inventory. Recorded tones and allophones remain visible in source details. Unknown marginal status is preserved and remains included when known marginal entries are excluded.

The inventories are documented analyses, not definitive descriptions of every speaker. Default selections are browsing starting points, favoring a named broad or standard variety where practical. They are intentionally editable: sources differ in their treatment of length, diphthongs, and allophony. No sources are merged into a synthetic inventory. For instance, English starts with the RP record #2252; Cantonese starts with the Hong Kong record #2166. The available Arabic record #2157 cites several regional descriptions and is explicitly labeled accordingly. Regional and language-branch labels are navigation aids.

A shared symbol does not guarantee identical phonetic realization. The scores do not measure intelligibility, language relatedness, or learning difficulty. Absence means “not listed in this inventory”, not “absent from every speaker’s pronunciation”. The included description and pronunciation hints are explanatory aids, not audio models.

## Data and attribution

Moran, Steven & McCloy, Daniel (eds.). 2019. **PHOIBLE 2.0.** Jena: Max Planck Institute for the Science of Human History. [PHOIBLE Online](https://phoible.org/) · [DOI](https://doi.org/10.5281/zenodo.2626687).

Data come from the pinned [`v2.0` release](https://github.com/phoible/dev/tree/v2.0), specifically `data/phoible.csv` and `mappings/InventoryID-Bibtex.csv`. Input SHA-256 hashes are recorded in `data/inventories.json`. Inventory URLs and original bibliographic keys are preserved and displayed in the interface. See the [FAQ](https://phoible.org/faq) and [notation conventions](https://phoible.github.io/conventions/).

The extracted dataset and its adaptations are provided under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), following the published PHOIBLE 2.0 attribution. Adaptations are the language subset, display labels, navigation groups and default source selections. Original IPA entries and feature values are preserved.

## Editing and rebuilding

Edit `src/template.html`, `src/styles.css`, and `src/app.js`, then run:

```sh
python3 scripts/build.py
```

The build uses only Python’s standard library. The committed data subset makes normal rebuilding fully offline. To re-extract from the pinned upstream release, with network access:

```sh
python3 scripts/build_data.py
python3 scripts/build.py
```

Or supply downloaded source files using `--csv` and `--references`. The build output is `index.html`.

## Verification

`tests/test_browser.py` exercises the artifact directly over `file://`, with the browser offline. It checks comparison results, source switching, marginal filtering, matrix symmetry, exports, search, empty states, persistence, dialogs, mobile overflow, and absence of runtime network requests or JavaScript exceptions.

With Playwright for Python and a Chromium browser installed:

```sh
python3 tests/test_browser.py --browser /path/to/chrome
```

Screenshots are saved to `/tmp/ipa-atlas-qa` by default. The application itself does not depend on Playwright.
