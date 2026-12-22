# Lab: stardust-lite rewritten for Opus 5.6 (branch `lab/opus-5-6`, from 0.3.1 `33ab842`)

The lab looks for the fastest way to migrate one page; what works goes to the full Stardust. Its KPIs, in priority order, rank every change:
a faster run that loses on a higher row is a loss.

| # | KPI | measured in the lab by | today |
|---|---|---|---|
| 1 | visual fidelity | served page, pixel % at 360 / 1440 / 2560 | a stop line at 10 %; nothing rewards going lower |
| 2 | content model (David's Model) | `lint` 🔴 = 0, then a review of the document | lint exists, `first` runs the harness with `--no-lint` |
| 3 | dynamic features | live inventory (menus, tabs, carousels, forms, search) vs what works on the served page | probes are "after the target, outside the clock": not scored |
| 4 | time for one page | minutes t0 → every gate passed | minutes t0 → 10 % |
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
| 1 | the harness serves `cards (a, b)` as classes | removes a wasted round | a served page and its prototype differ on a variant | written, browser run pending |
| 2 | `pack` + `first --pack`: measure once, the model writes document and CSS once, no draft | fewer minutes and a better first round on pages the draft models badly | slower or worse than the draft path on an easy page | written, field run pending |
| 2b | the pack holds the hidden menus, fixed layers, behaviours, SVG files, background positions, font smoothing | no extraction script per run; menus stop being missed | runs still dig in dom-1440.html | written, checked on both practice pages |
| 3 | keep the measurement when the split is guessed | ≈ 1 min | — | open |
| 4 | the pack's behaviours checked by an instrument on the served page | menus and tabs stop being missed | — | open |
| 5 | lint always on; a stop rule that covers KPIs 1–3 | the clock measures a finished page | — | open, needs the thresholds |
| 6 | delete what `--pack` makes unused; one short method document | less to read per run | any gate gets worse | last, only if 2 holds |

The gate and the capture had a flaw (a page missing its footer passed): fixed on `bench/0.3.1-fixed` and here with the same commit, so both
sides of a comparison are judged alike. The pixel comparison and the clock are not changed.
Field runs (Opus 5.6, high): backlinko 0.3.1 10.0 min, pack ≈ 7.7 (16.5 with a network outage); bankofamerica 0.3.1 13.4 min without menus,
pack 16.3 with menus, after a capture that missed the menu and footer.
Practice pages: bankofamerica, rbc, backlinko, nfl. The final test pages are chosen by Paolo and not opened in this branch.
