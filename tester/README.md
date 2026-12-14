# Ethos.io test suite (tester/)

A browser page that checks the v0.7 site against the design specification. The test cases are built from the spec itself, so when the spec changes, the tests change with it.

## Run it

Serve the project folder over http, then open the tester:

```bash
cd ethos-io-ethics-simulator && python3 -m http.server 8765
```

Open <http://localhost:8765/tester/tests.html>. Press **Run all**, or a suite button. To run everything as soon as the page opens, use `http://localhost:8765/tester/tests.html?run=all`.

Opening `tester/tests.html` straight from disk (`file://`) still runs the spec, model and engine tests. The page tests are **skipped**, because browsers block reading pages in frames opened from disk.

**On GitHub Pages** the tester runs as deployed, at `…/tester/tests.html`. Keep the empty `.nojekyll` file in the repository root: without it, GitHub's Jekyll build drops files whose names start with `_`.

A full run takes about 40 seconds. It includes a click-through of all 2,916 policies. Untick **Full sweep** to click through a 150-policy sample instead.

## What the statuses mean

| Status | Meaning |
|---|---|
| PASS | Every check matched the spec. |
| FAIL | At least one check differs. Open the case to see expected (spec) and actual (site), with the difference highlighted. |
| WARN | Passed, but something needs attention: a `[TBD]` placeholder, an unverified source, or a place where the site and spec knowingly differ (for example Chart.js in F-S7). |
| MANUAL | Must be checked by a person, for example on a real phone or on GitHub Pages. |
| SKIP | Could not run here, for example page tests under `file://`. |

**Export CSV / JSON** saves a report with steps, expected, actual, failures and warnings for each case.

## Test cases and the design doc

| Suite | File | What it covers |
|---|---|---|
| Design doc consistency | `tests/spec.tests.js` | The spec agrees with itself: rules, cards, matrix, traces, §4.2 and §4.5 tables, sentences, flags, duties. |
| All pages | `tests/global.tests.js` | Loads with no errors; §2.1 menu; footer disclaimer and version; no frameworks; 375 px and 1366 px widths; accessible names; links. |
| Home page | `tests/home.tests.js` | §0 group details, the video, §1.1–§1.4 text, stakeholders, tensions and brief links. |
| Simulator · model and outputs | `tests/simulator-engine.tests.js` | The site's engine and explanation code against an independent model built from the spec. Covers every lever, every interaction (four cases each), and **every one of the 2,916 policies**: scores, ledger, sentences, trade-off, lens readings, flags, hint, codes, bands, briefs. |
| Simulator · live page | `tests/simulator-ui.tests.js` | The real page, driven by clicks: each option, all 2,916 policies, presets, Reset, carbon copy, ledger, rule and exhibit links, pop-ups, lens and trade-off panels, policy space, deep links, all 8 briefs, chart and layout. |
| How the Model Works | `tests/model.tests.js` | Formula, scales, bands, starting policy, live checks against §4.5, each rule row and card, each interaction and card, lenses, duties, concepts, limitations, deep links. |
| References | `tests/references.tests.js` | Each §3.8 source (citation, use, rules, verification), the §7 AI-use log, who did what, and deep links. |
| Design-doc test plan (§4.2) | `tests/design-doc-plan.tests.js` | **One case per §4.2 row, with the same ID** (TC-01 … TC-25, TC-05b, TC-12b). |

Some §4.2 rows are broad, such as TC-17 to TC-22. For those, the plan case runs every detailed case tagged `covers: ['TC-xx']`, and passes only if they all pass.

The **Traceability** view maps two things:

- each §4.2 TC to its detailed cases;
- each §4.3 brief requirement to its TCs.

It also lists the cases that are not tied to any spec TC. If a new TC appears in §4.2 and the tester has no implementation for it, it shows as MANUAL rather than being silently dropped.

## When the design spec changes

There are two ways to load a new spec:

- **On the fly:** drop the new `.docx` anywhere on the tester page, or use *Choose .docx…*. It is kept in the browser until you press *use the bundled spec*.
- **For everyone:** copy it into the tester and re-embed it:

  ```bash
  sh tester/tools/embed-spec.sh "path/to/Design Specification vX.Y.docx"
  ```

  This updates `spec/design-spec.docx`, plus `spec/design-spec.docx.js`, the embedded copy used under `file://`.

The parser (`lib/spec.js`) reads sections by their numbers and tables by their headers. If a section moves or a header is renamed, the header shows "spec parsing warnings", and SPEC-01 lists them.

## Levers: try changes without editing the doc

Open **Levers** at the bottom of the page. Edits apply at once: the reference model and every test case are rebuilt, so you can see what a change would break on the site.

| Tab | What you can edit |
|---|---|
| Rule weights / Interactions | Any effect of any rule or interaction cell. |
| Presets & traces | The decisions of T0–T5 and their expected scores. |
| Formula & thresholds | Baseline, caps, band edges, duty floors, virtue bands, the silver-bullet threshold. |
| Interface | Things the spec leaves to the build: decision nouns in the trade-off and hint text, and the brief goals. |
| All edits (JSON) | Every edit as override paths. Copy them to share, or paste a saved set. |

Edited cells are highlighted, and hovering over one shows the spec value. Edits are kept in the browser (`localStorage`) until you clear them.

## Files

```
tester/
  tests.html                 the runner page
  index.html                 forwards /tester/ to tests.html
  css/tester.css
  lib/docx.js                reads .docx files in the browser (no libraries)
  lib/spec.js                turns the doc into data: decisions, rules, traces, §4.2 tests…
  lib/reference.js           an independent scoring and explanation model built from that data
  lib/harness.js             loads site pages in frames; click, key and text helpers
  lib/runner.js              runs cases, renders results, traceability, export
  lib/levers.js              on-the-fly spec overrides
  tests/*.tests.js           the test cases, one file per page or area
  spec/design-spec.docx      the bundled spec (v1.0)
  spec/design-spec.docx.js   the same, embedded for file://
  tools/embed-spec.sh
```

To test another build, change **Target site** (default `../`, the v1.0 release), for example to `../0.8/`, `../0.7.1/`, `../0.7/` or `../0.6/`. Page selectors for the Simulator are collected in `SEL` at the top of `tests/simulator-ui.tests.js`.
