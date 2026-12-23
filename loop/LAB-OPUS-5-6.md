# Lab: stardust-lite rewritten for Opus 5.6 (branch `lab/opus-5-6`, from 0.3.1 `33ab842`)

The lab looks for the fastest way to migrate one page; what works goes to the full Stardust. Its KPIs, in priority order, rank every change:
a faster run that loses on a higher row is a loss.

| # | KPI | measured in the lab by | today |
|---|---|---|---|
| 1 | visual fidelity | served page, pixel % at 360 / 1440 / 2560 | the clock stops under 1 % at the three widths, heights within 1 % |
| 2 | content model (David's Model) | `lint` 🔴 = 0, then a review of the document | 0 🔴 is part of the clock's end; the document itself is not reviewed |
| 3 | dynamic features | live inventory (menus, tabs, carousels, forms, search) vs what works on the served page | menus and forms checked by the run before the clock ends; no common instrument |
| 4 | time for one page | minutes t0 → every gate passed | minutes t0 → first served gate under 1 % |
| 5 | time for a site | not in the lab | — |

## What the pilot pair showed (bankofamerica-home, one page: leads, not proof)
- Both models discarded the generated document and wrote the page by hand. 5.6 ran `spec-view` over all sections first: the cards give value
  ranges, not positions.
- `first` spent a full round and a CSS draft on the document that was then thrown away.
- `first` stopped on the guessed split and measured the page a second time.
- 5.6 lost a round to `class="cards (offers)"`: served as `cards offers`, kept literal by the harness (also bizpro-hub).
- The drop-down menus are missing from 5.6's page and no gate said so.

## Changes, one per commit, each with the result that would reject it
| # | change | hypothesis | rejected if | state |
|---|---|---|---|---|
| 1 | the harness serves `cards (a, b)` as classes | removes a wasted round | a served page and its prototype differ on a variant | done, on both branches |
| 2 | `pack` + `first --pack`: measure once, the model writes document and CSS once, no draft | fewer minutes and a better first round on pages the draft models badly | slower or worse than the draft path on an easy page | **holds**: never slower on 4 pages (results below) |
| 2b | the pack holds the hidden menus, fixed layers, behaviours, SVG files, background positions, font smoothing | no extraction script per run; menus stop being missed | runs still dig in dom-1440.html | done; `panels.mjs` opens the menus but misses some on new pages (open issues) |
| 3 | keep the measurement when the split is guessed | ≈ 1 min | — | open |
| 4 | the pack's behaviours checked by an instrument on the served page | menus and tabs stop being missed | — | open: each run still writes its own check |
| 5 | lint always on; a stop rule that covers KPIs 1–3 | the clock measures a finished page | — | done in the field protocol (1 %, 0 🔴, menus and forms) |
| 6 | delete what `--pack` makes unused; one short method document | less to read per run | any gate gets worse | open, 2 holds |

The gate and the capture had a flaw (a page missing its footer passed): fixed on `bench/0.3.1-fixed` and here with the same commit, so both
sides of a comparison are judged alike. The pixel comparison and the clock are not changed.
First field runs, old finish line of 10 % (Opus 5.6, high): backlinko 0.3.1 10.0 min, pack ≈ 7.7 (16.5 with a network outage); bankofamerica 0.3.1 13.4 min without menus,
pack 16.3 with menus, after a capture that missed the menu and footer.
Practice pages: bankofamerica, rbc, backlinko, nfl. The final test pages (jnj, dbs) were chosen by Paolo after the code was frozen.

## Results at 1 % (2026-12-22, Opus 5.6, high, one run per cell)
Both sides have the same gate, capture and `offsets.mjs`; only the authoring path differs. Pack / 0.3.1 fixed: `8b391c9` / `a5856d3` on the
practice pages, `9a2d539` / `eee3899` on the final pages. Time = t0 → first served gate under 1 %. % = final served page.

| page | version | min | 360 / 1440 / 2560 % | cost |
|---|---|---|---|---|
| bankofamerica (practice) | pack | 15.4 | 0.93 / 0.69 / 0.43 | $3.78 |
| | 0.3.1 fixed | 27.1 | 0.65 / 0.69 / 0.38 | $5.24 |
| backlinko (practice) | pack | 13.3 | 0.18 / 0.06 / 0.03 | $3.15 |
| | 0.3.1 fixed | 16.1 | 0.34 / 0.10 / 0.06 | $3.79 |
| jnj (new) | pack | 15.8 | 0.28 / 0.02 / 0.03 | $3.68 |
| | 0.3.1 fixed | 16.1 (polished until 19.2) | 0.38 / 0.26 / 0.16 | $3.68 |
| dbs (new) | pack | 14.0 | 0.42 / 0.20 / 0.11 | $3.66 |
| | 0.3.1 fixed | 18.0 | 0.32 / 0.26 / 0.15 | $4.14 |

- Four pages: pack 58.5 min / $14.27, 0.3.1 fixed 77.3 min / $16.85: 24 % less time, 15 % less cost. New pages alone: 13 % less time.
  One run per cell: a direction, not a precise figure. jnj is a tie.
- 0 🔴 in the four final runs. Main and phone menus open on the four final pages (checked again after the runs).
- Original 0.3.1 with Opus 5.6, stopped at 10 %: bankofamerica 3.19 / 0.83 / 0.51, backlinko 3.84 / 1.33 / 0.76.
- Model alone, original 0.3.1, bankofamerica: 5.6 under 10 % in 13.4 min / $4.23; 5.5 not after 35.8 min / $5.59.
- dbs pack was gated with `?slide=3`; without it 1440 reads 8.87 %, because autoplay is on another slide.

Raw results and scripts: branch `bench/opus-5-6`, `loop/model-bench/` (`opus-5-6*/`, `pack-ab/`, `one-pct/`, `final/`).

## Decisions and recommendation
- Decided by Paolo: the finish line is 1 % on the served page.
- Recommended, not decided: adopt `--pack`, stop the A/B runs, fix the issues below, then a PR to `main` with a minor bump and a CHANGELOG line.

## Open issues, from the final pages
1. Carousels: the capture froze dbs on slide 3 and did not say so; the pack named neither carousel. Rewind to slide 1, or name the slide.
2. `panels.mjs`: jnj hid the region menu as a popup, mixed the survey popup into a menu and missed the phone Careers drawer without a word;
   dbs missed "About", and at 360 opened only "Login", never the hamburger. It must report every opener it could not open.
3. `first` does not print the `sync-poll` command with its arguments (≈ 1 min lost on jnj).
4. Icon files that only reference a sprite arrive without their drawing.
5. `fonts.css` declared one dbs file (SemiBold) for weights 100–900.
6. The automatic draft of 0.3.1 was unusable again on both new pages; `first` there still stops on a correct guessed split (≈ 1 min).
7. ESLint cannot run in some run repos (`@babel/core` missing); the jnj pack page has 43 eslint and 28 stylelint errors.
