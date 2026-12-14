# Ethos.io · Credit Scoring Ethics Simulator · v1.0

The IS 201 final project site, in the Proposal D design. All of its content comes from
*Credit Scoring Ethics Simulator – Design Specification* (final, 10 December 2026). It is plain HTML, CSS and
JavaScript, with no framework, no build step and no server (spec §2.5).

Live site: https://mddoron.github.io/ethos-io-ethics-simulator/

| Page | File |
|---|---|
| Home | `index.html` |
| Simulator | `simulator.html` |
| How the Model Works | `model.html` |
| References, AI Use, and Contributions | `references.html` |

Open `index.html` in a browser, or serve the folder over http. The fonts come from Google Fonts; with no internet the
pages fall back to Georgia and Consolas and still work.

## Repository layout

| Folder or file | What it is |
|---|---|
| `index.html` … `references.html`, `css/`, `js/` | **v1.0, the released site** (served at the Pages URL) |
| `0.6/`, `0.7/`, `0.7.1/`, `0.8/` | Earlier builds, kept for the record. v1.0 is the 0.8 build, released |
| `tester/` | Test suite: checks the site against the design spec (`tester/tests.html`) |
| `compare.html` | Side-by-side comparison of earlier versions |
| `study-guide/` | Study guide for the presentation |

## What 1.0 adds to 0.8

- The version reads v1.0 in the footer and on the Home file card, whose stamp now reads FINAL.
- Draft wording is gone: the "Confirm before submission" note on Page 4 and the "[TBD: video link]" text on Home.
- Content matches the final spec: the §7 AI-use rows, the §8.5 version log (with each member's own summary), E37
  cited as "(2023)", and TC-21 without Chart.js.

## Change the content

`js/model-data.js` and `js/content-data.js` are generated from the design spec by `extract_from_docx.py`, which is
kept with the spec:

     "Credit Scoring Ethics Simulator - Design Specification v1.0.docx" "path/to/repository"


The walkthrough video (F-H3) appears on Home once its YouTube link is in §0 of the spec ("YouTube video: <link>")

## Test it

Serve the repository root over http (for example `python -m http.server 8765`) and open
`http://mddoron.github.io/ethos-io-ethics-simulator/tester/tests.html`. The tester targets this release (`../`) and uses the spec embedded in
`tester/spec/`. Choose **Run all**.

## Files

| File | What it does |
|---|---|
| `index.html`, `simulator.html`, `model.html`, `references.html` | Page shells: header, folder tabs, footer. Each page's script builds the content. |
| `css/styles.css` | The Proposal D design: case-file sheet, folder tabs, stamps, ledger, sticky header and section bar, phone layout |
| `js/model-data.js` | **Generated.** Decisions, indicators, rules, interactions, evidence, sentences, legal flags, presets |
| `js/content-data.js` | **Generated.** Page text: scenario, stakeholders, lenses, concepts, assumptions, AI use, version log, test plan |
| `js/engine.js` | `calculateIndicators()`, `clamp()`, `matches()`, and the model checks over all 2,916 policies |
| `js/explain.js` | The ledger, sentences, trade-off, lens readings and legal flags |
| `js/charts.js` | SVG radar, indicator bars with a line at 50, and the policy-space chart (no external chart library) |
| `js/ui-controller.js` | The Simulator page |
| `js/model-page.js` | The How the Model Works page |
| `js/site.js` | Shared helpers: lookups, the policy code in the URL, pop-ups, exhibit chips, stamps, footer, section bar |
| `js/home-page.js`, `js/references-page.js` | Home and Page 4 |

Dev Team: Romilton Sumawang, Michael Bernard Bryan Doron. 
Content Team: Sharmaine Cruz, Jess David Doria,
Samuel Balmedina.
