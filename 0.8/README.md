# Ethos.io · Credit Scoring Ethics Simulator (website)

This folder is the IS 201 final project site in the Proposal D ("The Hearing") design. All of its content comes
from *Credit Scoring Ethics Simulator – Design Specification v0.8*. It is plain HTML, CSS and JavaScript, with no
framework, no build step and no server (spec §2.5).

It is built on the 0.7.1 site and keeps 0.7.1's sticky header, section bar and bug fixes. What
changed from 0.7.1:

- **Content.** Both data files were regenerated from v0.8: verified pinpoints, the BusinessWorld citation for E36,
  the confirmed TC-11 behavior, the seven AI-use rows and the new version-log row.
- **Section bar.** It no longer cuts links off, and it drops the separate "On this page" label, so it looks the
  same on every page. On wider screens it is one row of links; when they don't fit, the last ones move into a
  **More** menu, whose button shows the section being read while that section is in the menu. On phones (760 px
  and narrower) every page shows the same section picker, "On this page · Formula ⌄". On very narrow phones
  (under about 360 px) the picker drops the "On this page" prefix, on every page at once. This mattered most on
  How the Model Works, whose nine links never fit before.
- **Home.** The file card adds a "Members" row with the five full names exactly as §0 lists them (F-H1).
- **Page 4.** Each source's "Used in" line names its non-rule uses too: Rawls (E27) shows "Justice lens" and Bovens
  (E31) shows "I3 definition" instead of "Context source". A contribution is no longer cut at "No." (Samuel's v0.7.1
  entry stopped at "NPC Circular No."). A "Second check" line appears once §3.8 names a second member. Romilton’s
  and Michael’s "Who did what" entries start with their own three-line summaries, kept in `OWN` in `js/references-page.js`. The
  spec's §8.5 version log now holds the same lines (v0.8-2), and a log entry that repeats a summary line is shown
  once, in the summary. Other members can add theirs the same way: in the spec first, then in `OWN`.
  A version-log row with authors joined by "/" ("Sam / Michael") credits each author with their own part: the
  first author gets the first paragraph, the last author the last one. Authors joined by "," share the entry.
  From v0.8-3 the spec lists such authors on separate lines of the author cell ("Sam" … "Michael"); the data keeps them
  as "Sam / Michael" and keeps the change's paragraph breaks as newlines, so each author's paragraph can be found.
- **Code headers.** Every file's `Author:` line now names the Dev Team, as §3.1 does.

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

The repository keeps one folder per version (`0.6/`, `0.7/`, `0.7.1/`). Copy this folder into the repository root
as `0.8/` and push. It is then served at `https://mddoron.github.io/ethos-io-ethics-simulator/0.8/`, with no change to
the Pages settings.

The Pages URL in §0, the repository root, returns 404 because the root has no `index.html`. Either submit the `0.8/`
link, or add a root `index.html` that forwards to the current version.

## Change the content

`js/model-data.js` and `js/content-data.js` are generated from the design spec (v0.8). Do not edit them by hand:
change the spec and regenerate them. The generator, `extract_from_docx.py`, is kept with the design spec, outside
this folder. Run it with the spec and this folder:

    python extract_from_docx.py "Credit Scoring Ethics Simulator - Design Specification v0.8.docx" "path/to/0.8"

It stops with an error, and writes nothing, if a table or number in the spec doesn't add up.

The site leaves out the spec's internal notes: `[VERIFY …]` notes, tracker IDs such as (C-03), and pointers to
spec sections. `[TBD]` placeholders stay visible, so nothing unfinished is hidden. In v0.8 the only one left is the
video on Home.

## Test it

Use the test suite in `../tester/`. Serve the repository root over http (for example `python -m http.server 8765`)
and open `http://localhost:8765/tester/tests.html`. Then:

1. Set **Target site** to `../0.8/` (the tester's default is still `../0.7.1/`).
2. Load the v0.8 spec with **Choose .docx…**, or embed it once with `sh tester/tools/embed-spec.sh "<spec v0.8>.docx"`.
3. Run all suites.

Result on 11 Dec 2026 with the v0.8 spec as written: 209 pass, 3 fail, 5 warnings, 3 manual, and no console errors.
All three failures are the version label. The tester takes the newer of the title (v0.8) and the version log's last
row ("1.0"), so it expects "v1.0", while the site shows the title's v0.8. With that row renamed "0.8" and the data
regenerated, the result is 211 pass, 0 fail, 5 warnings, 4 manual. The warnings are the video, Chart.js, the policy-space dots (mouse or touch only),
the rest of the §1.3 note (a build instruction, left off on purpose) and E37's "(2023, November 7)", which is
correct APA for a dated document.

Later on 11–12 Dec the spec was revised (v0.8-2 to v0.8-4): own summaries in the §8.5 log, F-S7 and TC-21 without
Chart.js, an F-G3 exception for the policy-space graph, and E37 cited as "(2023)". The tester now accepts the short
§1.3 note as the team's decision. The data here was updated to match.

## Files

| File | What it does | In spec §3.1? |
|---|---|---|
| `index.html`, `simulator.html`, `model.html`, `references.html` | Page shells: header, folder tabs, footer. Each page's script builds the content. | Yes |
| `css/styles.css` | The Proposal D design: case-file sheet, folder tabs, stamps, ledger, sticky header, phone layout | Yes |
| `js/model-data.js` | **Generated.** Decisions, indicators, rules, interactions, evidence, sentences, legal flags, presets | Yes |
| `js/content-data.js` | **Generated.** Page text: scenario, stakeholders, lenses, concepts, assumptions, AI use, version log, test plan | No (added) |
| `js/engine.js` | `calculateIndicators()`, `clamp()`, `matches()`, and the model checks over all 2,916 policies | Yes |
| `js/explain.js` | The ledger, sentences, trade-off, lens readings and legal flags | Yes |
| `js/charts.js` | SVG radar and policy-space chart (no Chart.js; see below) | Yes |
| `js/ui-controller.js` | The Simulator page | Yes |
| `js/model-page.js` | The How the Model Works page | Yes |
| `js/site.js` | Shared helpers: lookups, the policy code in the URL, pop-ups, exhibit chips, stamps, footer, section bar | No (added) |
| `js/home-page.js`, `js/references-page.js` | Home and Page 4 | No (added) |

## Where this build differs from v0.8 (the team decides)

- **Chart (F-S7, §3.1).** F-S7 and §3.1 still ask for a Chart.js bar chart, and TC-21 expects "Chart.js loads".
  §2.4 now says "the radar chart", which is what this build draws: an SVG radar plus bars with a line at 50.
  Either update F-S7, §3.1 and TC-21, or swap in Chart.js.
- **Extra files.** §3.1 lists the tester but not the four files marked "added" above. Add them, with owners.
- **Stamps.** §2.4 now describes "Take a brief" (the thresholds live in `BRIEFS` in `js/ui-controller.js`). The
  rubber stamps are still not described anywhere in the spec.
- **Wireframes (§2.3).** The eight wireframes show the older v0.6 screens: a "Baseline" button, "all 1,944 possible
  policies" and GAINS/LOSES badges. This build follows the spec's text instead: Reset returns to T0 (F-S8), the
  policy space has 2,916 policies, and "Who gains, who loses" uses sentences, as §3.9 requires (it rules out
  gain/lose badges). Consider redrawing the wireframes or labeling them as early sketches.
- **Second check (§3.8).** Page 4 shows a "Second check" line only when the spec names a second member. No row in
  v0.8 names one, so none appear yet.

## Before submission

- Add the video to §0 of the spec as one more line under "Group details": `YouTube video: <link>`. Then regenerate.
  Any YouTube link works (watch, youtu.be or embed); the generator turns it into the embed link the page needs.
  Until then, Home shows a placeholder.
- §7 (AI-use log): the row "Regenerating the website from v0.7" should also cover this v0.8 regeneration, which
  Claude (Anthropic) did on 11 Dec 2026. The row for the mock-ups (Proposals A–D) says they were "used for layout
  ideas only" and that the final layout follows the wireframes, but the site is Proposal D's design and code, as
  Romilton's entry on Page 4 now says. Make the two agree.
- Add the "Who did what" summaries (`OWN` in `js/references-page.js`) to the spec, so it stays the single source.
- §8.5 (version log): the newest row is numbered "1.0", but the spec's title says v0.8. Pick one, then regenerate.
- Confirm the "Who did what" list on Page 4. It is drawn from the spec's version log.
- TC-20 to TC-22 still need a person on the live link (§4.2 and §6).
