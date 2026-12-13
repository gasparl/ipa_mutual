# Sound overlap

Open **[index.html](index.html)** in a modern browser. It contains the data, CSS and JavaScript and works offline without installation. External reference links need an internet connection.

The interface covers **46 languages, including all 24 EU official languages, with 155 selectable PHOIBLE inventories**. The main view is a directional matrix. Select a cell to inspect both directions and the individual target sounds. Language selection, consonant/vowel filters, marginal sounds and alternative reference inventories are adjustable. Tables and inventories can be exported. Settings persist locally; Reset restores the defaults. Tables grow with the page instead of trapping vertical scrolling. **Expand table** fills the viewport with the table and sticky headings; Escape exits. Full language names label both axes.

## Directional coverage

**Known language A covering target B = matched entries in B ÷ entries in B.**

If A contains 60 entries and includes all 40 entries of B, A covers B at 100%; B covers A at 40/60, or 67%. No symmetric average or Jaccard score is used. Each target entry has equal weight. A zero-sized target has an undefined score, displayed as a dash.

## Accent-tolerant matching (default)

The new default allows approximate pronunciations while checking whether they clash with other sounds in the target inventory. It uses familiar source phonemes and explicitly attested allophones as available realizations. A realization qualifies only when it is within the selected distance threshold and the intended target is its **unique nearest target category**. Literal IPA identity wins over ties in the schematic dimensions. Existing exact phonemes remain accepted.

For example, familiar /e/ can approximate a lone target /æ/ under the lenient setting. If the target also has /ɛ/, the same /e/ realization fits /ɛ/ better, so /æ/ becomes a **contrast conflict**. A sole rhotic may be approximated by a different rhotic, while one /r/ cannot cover both /r/ and /ɾ/ in a target that distinguishes them. This is a pronunciation-substitution model; its nearest-category rule is not a fitted model of human hearing.

The numerator counts target entries with a qualifying realization after this check. Pair details expose accepted approximations, nearby candidates rejected because of competing targets, and entries without candidates. Minimum-distance eligible candidates are retained, including ties; attested realizations take priority over inferred sequences at equal distance. “Shared native category” flags accepted realizations that originate in the same source phoneme. Thus Hungarian /h/'s attested [h ç] can supply two familiar articulations for German while still triggering a warning that their independent control and perceptual distinction are not established.

**Options** contains Moderate/Lenient tolerance and an **Allow inferred sound sequences** switch. The latter constructs two-component vowel sequences or stop-plus-fricative affricates from familiar components. Those rows are explicitly marked as inferred; this does not establish native phoneme status, language-specific timing, or effortless production. Disable sequences to inspect only existing phonemes and recorded variants as candidates. Unsupported complex forms remain unmatched unless an exact or recorded realization exists.

### Transparent engineering distances

Vowels use schematic ordinal IPA chart coordinates, with rounding separate from position. Consonants use grouped place and manner categories, with a special rhotic-variation rule. Duration, nasality, voicing, aspiration, phonation and secondary articulation remain separate dimensions. This avoids counting correlated PHOIBLE fields as several independent differences. A PHOIBLE `0` often indicates inapplicability and is not universally treated as missing data.

The defaults in `src/approximation.js` are Moderate ≤1.05 and Lenient ≤1.65. Dimension costs are vowel-height step 0.4, front/back step 0.65, rounding 0.9, nasality 1, duration step 1, voicing 0.9, aspiration 0.35, other phonation 0.8, secondary articulation 0.65 and rhotic variation 0.45. Consonant place/manner lookup tables give nearby categories lower costs; unlisted different places cost 2.1 and unlisted different manners cost 2. Two-component constructions add 0.15. Ordered vowel component distances are averaged; monophthongs and diphthongs are not silently equated. Each component retains at most three nearest source alternatives, producing at most nine constructions per target.

These weights and bounds are editable engineering assumptions, **not measured acoustic distances or experimentally calibrated comprehension probabilities**. Tolerance changes candidate availability, never the competition rule. All target categories compete equally. Actual functional load requires word frequencies and minimal-pair distributions, which are absent from this dataset; the app does not infer them from IPA. A narrowly winning approximation may remain difficult for real listeners.

### Other matching modes

- **Exact IPA:** same entry after canonical Unicode normalization; all phonetic marks retained.
- **Exact + recorded variants:** also accepts a target listed as a known phoneme's allophone, without the new target-competition check.
- **Restricted feature matches:** the previous narrow neighbour rule, requiring single-base segments and complete, non-contour features. It permits only length, coronal place, aspiration or a single vowel-position/tenseness/rounding difference and rejects changed `0` values.

These older modes remain available for comparison. Their distinct-assignment count uses one-to-one **native-category** matching with exact entries fixed. The new mode instead distinguishes available **surface realizations** and separately flags shared native categories. Neither count measures human discrimination. Missing annotations do not establish that an articulation is absent, and failure under a rule does not establish inability to learn or produce a sound.

Tone, stress, phonotactics, vocabulary, grammar and frequency are outside these coverage calculations. Recorded tones remain visible in source details. Unknown marginal status remains included when known marginal entries are removed. A shared IPA symbol does not guarantee identical phonetic realization across languages.

## Research and listening measurements

[Munro & Derwing (2006)](https://www.sciencedirect.com/science/article/pii/S0346251X06000856) found that errors involving higher-functional-load contrasts affected comprehensibility more strongly than lower-load errors. [Best et al. (2001)](https://pubmed.ncbi.nlm.nih.gov/11248981/) tested the role of assimilation to familiar categories in nonnative contrast discrimination. These motivate distinguishing accent differences from contrast loss; they do not supply the model weights or validate its results. [D'Apolito & Gili Fivela (2021)](https://www.studi.aisv.it/index.php/home/article/view/36) document variation in French learners' Italian affricate production, a reason to label constructed affricates as an assumption rather than demonstrated ability.

Native-category assimilation can help explain why two acoustically similar foreign sounds are difficult to distinguish. Relevant primary research includes [Best & Tyler (2007), PAM-L2](https://haskinslabs.org/sites/default/files/files/Reprints/HL1483.pdf), [Flege & Bohn (2021), SLM-r](https://www.cambridge.org/core/books/abs/second-language-speech-learning/revised-speech-learning-model-slmr/7A720FCB65B653B00C766A436908B1A7), [Strange et al. (2011), Japanese listeners and English vowels](https://pmc.ncbi.nlm.nih.gov/articles/PMC3189257/), and [Millet, Chitoran & Dunbar (2021)](https://aclanthology.org/2021.conll-1.51/). These inform the separation of categories, contrasts and actual understanding; they do **not** validate the app's feature rules. [PanPhon (Mortensen et al., 2016)](https://aclanthology.org/C16-1328/) illustrates computational feature representations; the application itself uses PHOIBLE's features.

**Measured listening** is a separate table of factual observations from [Gooskens et al. (2018; online 2017), Tables 2–4](https://www.let.rug.nl/gooskens/pdf/publ_ijm_2017.pdf), [DOI](https://doi.org/10.1080/14790718.2017.1350185). It contains 70 within-family directions among 16 European languages, including 57 printed values for the minimal-exposure subset. The task was selecting missing words in recorded passages. The full selected sample comprised 1,833 university-educated listeners aged 18–33.

Rows identify the listener's native language; columns identify the spoken test language. “Minimal exposure” means no school instruction in the target and mean self-reported exposure below 2 on a 1–5 scale, not no prior experience. Switch cohorts to see the full selected sample. Blank cells stay blank, including unreported subset values, cross-family combinations and the diagonal. No Asian-language comprehension values are inferred.

These are task-specific group means, not universal comprehension probabilities or pronunciation scores. Unequal means do not by themselves establish statistically significant asymmetry. The source tables do not supply cell-specific sample sizes or uncertainty. Phoneme-source changes and matching settings do not alter these independent measurements.

## Data and attribution

Moran, Steven & McCloy, Daniel (eds.). 2019. **PHOIBLE 2.0.** Jena: Max Planck Institute for the Science of Human History. [PHOIBLE Online](https://phoible.org/) · [DOI](https://doi.org/10.5281/zenodo.2626687).

Inventory data come from the pinned [`v2.0` release](https://github.com/phoible/dev/tree/v2.0), specifically `data/phoible.csv` and `mappings/InventoryID-Bibtex.csv`. Input SHA-256 hashes, inventory URLs and original bibliographic keys are preserved. See the [FAQ](https://phoible.org/faq) and [notation conventions](https://phoible.github.io/conventions/).

The extracted PHOIBLE dataset and adaptations follow its published [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) attribution. Adaptations are the language subset, display labels, navigation groups and default source choices. Original IPA entries and feature values remain unchanged. The listening observations have separate provenance in `data/listening-study.json`; they are not PHOIBLE data. Only factual numeric observations were transcribed from the article, not its prose or artwork.

Reference inventories describe specific analyses and varieties, not every speaker. Defaults are editable browsing starting points, not merged inventories: English starts with RP #2252; Cantonese with Hong Kong #2166. The available Arabic #2157 is explicitly labeled as based on regional descriptions. Regional groups are navigation aids. Allophone annotation and treatment of length, diphthongs and marginal entries differ between sources.

## Editing and rebuilding

Edit `src/template.html`, `src/styles.css`, `src/app.js`, `src/model.js`, `src/approximation.js` or `src/descriptions.js`, then run:

```sh
python3 scripts/build.py
```

The standard-library Python build is offline and produces `index.html`. To regenerate the listening data from its checked transcription:

```sh
python3 scripts/build_study.py
python3 scripts/build.py
```

To re-extract PHOIBLE from the pinned release with network access:

```sh
python3 scripts/build_data.py
python3 scripts/build.py
```

Alternatively pass downloaded PHOIBLE files using `--csv` and `--references`. The app has no runtime dependencies, analytics, remote fonts or API calls.

## Verification

With Playwright for Python and Chrome/Chromium installed:

```sh
python3 tests/test_browser.py --browser /path/to/chrome
```

The checks run directly over `file://` with the browser offline. They cover contrast competition, explicit allophones, inferred constructions, tolerance settings, full-page and expanded-table scrolling on a 1024×600 screen, and the 60/40 example, Unicode normalization, feature restrictions, directional allophones, category collisions, distinct assignments, real matrix/pair arithmetic, source and filter changes, all 70 listening observations, missing values, exports, persistence, the 46-language workload, mobile layouts and absence of runtime network requests or JavaScript exceptions. Screenshots are saved to `/tmp/ipa-atlas-qa` by default.
