# Ethos.io · Credit Scoring Ethics Simulator (website)

This folder is the IS 201 final project site in the Proposal D ("The Hearing") design. All of its content comes
from *Credit Scoring Ethics Simulator – Design Specification v0.7*. It is plain HTML, CSS and JavaScript, with no
framework, no build step and no server (spec §2.5).

## Open it

Double-click `index.html`. Everything runs in the browser. The fonts come from Google Fonts; with no internet,
the pages fall back to Georgia and Consolas and still work.

| Page | File |
|---|---|
| Home | `index.html` |
| Simulator | `simulator.html` |
| How the Model Works | `model.html` |
| References, AI Use, and Contributions | `references.html` |

## Publish on GitHub Pages

1. Create the public repository and copy the contents of this folder to its root, so that `index.html` sits at the top level.
2. In the repository, go to **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, then select `main` and `/ (root)`.
3. Record the repository and Pages URLs in §0 of the design spec, then regenerate the data (below) so Page 1 shows them.

## Change the content: edit the spec, then regenerate

Do not edit `js/model-data.js` or `js/content-data.js` by hand. Change the design spec, then run:

```
python tools/extract_from_docx.py "path/to/Credit Scoring Ethics Simulator - Design Specification v0.7.docx"
```

The script needs Python 3.8 or later and no extra packages. It prints
`model: 8 decisions, 22 rules, 10 interaction cells, 35 sources, 6 presets`. It stops with an error instead of
writing bad data in these cases:

- a section it reads is missing or has changed shape;
- a rule card's weights disagree with the rule matrix;
- a rule cites a source that isn't in the evidence register;
- a §3.10 trace doesn't match the rules.

The site leaves out the spec's internal notes: `[VERIFY …]` notes, tracker IDs such as (C-03), and pointers to
spec sections. `[TBD]` placeholders stay visible, so nothing unfinished is hidden.

After regenerating, open `tests/engine-tests.html`. It should read **21 pass · 0 fail · 6 manual**. The six manual
checks (TC-17 to TC-22) are done by hand on the live link.

## Files

| File | What it does | In spec §3.1? |
|---|---|---|
| `index.html`, `simulator.html`, `model.html`, `references.html` | Page shells: header, folder tabs, footer. Each page's script builds the content. | Yes |
| `css/styles.css` | The Proposal D design: case-file sheet, folder tabs, stamps, ledger, phone layout | Yes |
| `js/model-data.js` | **Generated.** Decisions, indicators, rules, interactions, evidence, sentences, legal flags, presets | Yes |
| `js/content-data.js` | **Generated.** Page text: scenario, stakeholders, lenses, concepts, assumptions, AI use, version log, test plan | No (added) |
| `js/engine.js` | `calculateIndicators()`, `clamp()`, `matches()`, and the model checks over all 2,916 policies | Yes |
| `js/explain.js` | The ledger, sentences, trade-off, lens readings and legal flags | Yes |
| `js/charts.js` | SVG radar and policy-space chart (no Chart.js; see below) | Yes |
| `js/ui-controller.js` | The Simulator page | Yes |
| `js/model-page.js` | The How the Model Works page | Yes |
| `js/site.js` | Shared helpers: lookups, the policy code in the URL, pop-ups, exhibit chips, stamps, footer | No (added) |
| `js/home-page.js`, `js/references-page.js` | Home and Page 4 | No (added) |
| `tests/engine-tests.html`, `tests/engine-tests.js` | Runs the §4.2 test plan in the browser | Yes |
| `tools/extract_from_docx.py` | Regenerates the two data files from the spec | No (added) |

## Where this build differs from v0.7 (the team decides)

- **Chart (F-S7, §3.1).** The spec asks for a Chart.js bar chart. This build keeps Proposal D's look instead: bars
  with a line at 50, next to an SVG radar. Either update F-S7 and §3.1, or swap in Chart.js.
- **Extra files.** Add the five files marked "added" above to §3.1, with owners.
- **Briefs and stamps.** "Take a brief" (seven challenges with goal thresholds) and the rubber stamps are Proposal D
  features that v0.7 doesn't describe. The thresholds live in `BRIEFS` in `js/ui-controller.js`. Add them to §2.2 or remove them.
- **Starting policy.** Proposal D had a "Baseline" preset button. Following F-S8 and F-S9, this build has Presets T1–T5
  plus **↺ Reset**, which returns to T0, the minimum-compliance plan.

## Before submission

- Add the YouTube link to §0 of the spec and regenerate. Until then, Home shows a placeholder.
- In §7 (Declaration of AI use), the row "Regenerating the website from v0.7" needs its tool: Claude (Anthropic)
  generated this site's code. Every row also needs "How we verified".
- Fill in `Author: [Member Name]` at the top of each code file (rule in spec §3.1).
- Confirm the "Who did what" list on Page 4. It is drawn from the spec's version log.
- Run TC-17 to TC-22 by hand on the live link.
