# Five-minute loop — the field run protocol (one run = one page, one agent, alone on the machine)

The orchestrator gives you: `URL`, `SLUG` (e.g. `marriott-home`), `REPO` (e.g. `sdt-marriott-lite`), `SHA` (stardust-lite commit on `exp/five-min`).
The point is to MEASURE the wall clock from t0 to a prototype under 10 % at 360 / 1440 / 2560 — the target is 5 min. Work fast; every model
turn costs ≈ 8 s. Do not read METHOD.md or BACKLOG.md unless a step fails and you need one row.

## Setup (not counted)
- Work dir `/Users/paolo/stardust/2026-10/REPO`, GitHub `aemcoder-adobe/REPO`, DA content `aemcoder-adobe/REPO`. If the GitHub repo already
  exists, STOP and report (it may belong to another project). Never touch any other repo or DA path.
- Create the site with the `eds-new-site` skill (boilerplate, fstab → da.live, Code Sync, liveness). Credentials:
  `set -a; source /Users/paolo/.claude/.env; set +a`; `python3 ~/.claude/scripts/refresh_da_token.py` before DA / admin calls and on a 401.
  Never print a token, never write one into a file.
- `npm i -D --legacy-peer-deps github:paolomoz/stardust-lite#SHA`, `npx playwright install chromium`, `npx stardust-lite init --foundation --force`,
  branch `blocks-first`, push once. Create `./tl` (below) and add `TIMING.log` to `.git/info/exclude`.

```
#!/bin/bash
# usage: ./tl <label> -- <command...>   (logs label and timing only, never the command line)
label="$1"; shift; [ "$1" = "--" ] && shift
s=$(date +%s); echo "$(date -u +%FT%TZ) START [$label]" >> "$(dirname "$0")/TIMING.log"
"$@"; rc=$?
echo "$(date -u +%FT%TZ) END   [$label] rc=$rc $(( $(date +%s)-s ))s" >> "$(dirname "$0")/TIMING.log"
exit $rc
```

## The clock (t0 = the start of the first command below)
1. `./tl first -- npx stardust-lite first URL --slug SLUG --pack` (DA_TOKEN in the environment). It runs probe-load, measure, media + fonts and
   the DA media uploads, writes the authoring pack `migration/cases/home/measure/PACK.md` and prints the commands for the next steps. It makes
   no document, no CSS and no round: those are yours.
2. If it stops on a guessed split (exit 4): confirm the guess or name the sections with the command it prints.
3. Read the pack once, whole, with the page's pictures (`measure/live-<W>.png`): every visible text, picture and painted box per section with
   its position at 1440 and beside it at 360 and 2560, then what exists at one width only; at its top, what the page does, the fixed layers and the
   content of the hidden panels; the page's SVGs are in `icons/`. A `MISSING` line at the top comes first: measure again. Then write everything in one pass: the page document
   (David's Model: default content first, blocks only for what it cannot hold), `nav.html`, `footer.html`, the blocks' JS and CSS,
   `styles/styles.css`, for the three widths at once. Menus, tabs, carousels and forms of the source work, or are a register row: build them before the clock stops.
   Lint the page document (0 🔴 before the clock stops), `da-put` the three documents, run the prototype command.
4. Rounds: `./tl rN -- <the round command first printed>`. Read the digest and the cards of the sections it names
   (`migration/cases/home/gate/cards/INDEX.md`), look at the side-by-side pictures (`gate/sbs-<W>-<n>.png`), fix all it shows at the three
   widths, then the next round. One section between rounds: `npx stardust-lite section-view migration/cases/home/gate <build url> --section
   <#i|header|footer>`. After a document edit re-run the prototype command.
5. **Stop at the `stop:` line** (all three widths under 10 %, page heights within 3 %) — that is the clock's end. Hard stop: 60 min after t0.
6. After the clock (not counted, keep it short): push the code, `da-put` the page document if you edited it, `sync-poll`, served gate (`gate --live URL --build <host>/drafts/SLUG --out
   migration/cases/home/gate-served --origin migration/cases/home/measure --widths 360,1440,2560`), `leak` on both. No polish rounds.

Rules that stay: never copy source DOM or CSS (values come from the measurements); preview only (aem.page), never publish; do not edit
stardust-lite (work around a tool failure with a case script and note it); ≤ 10 min on one residual, then register it.

## Write (after the clock, ≤ 5 min) in `migration/cases/home/`
- `TIMELINE.md`: UTC stamps for t0, `first` done (its first-round %), each round (three %s), `stop:`, served gate.
- `NOTES.md`: (a) tool friction, one line each: what, minutes, what would have removed it; (b) your own time: the five largest chunks of
  reading / deciding / writing with minutes; (c) what you changed per round and why the digest did or did not name it.
- REPORT.md (numbers), REGISTER.md (deviations), copy TIMING.log. Commit and push the site repo.

## Return (concise)
Milestones in minutes from t0 (first done, each round with its three %s, stop, served), setup minutes, final prototype and served %; from
TIMING.log the tool seconds t0 → stop; the five largest non-tool chunks; the three tool defects that cost the most; paths of NOTES / TIMELINE.
