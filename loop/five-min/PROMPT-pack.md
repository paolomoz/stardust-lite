# Five-minute loop — the field run protocol (one run = one page, one agent, alone on the machine)

The orchestrator gives you: `URL`, `SLUG` (e.g. `marriott-home`), `REPO` (e.g. `sdt-marriott-lite`), `SHA` (stardust-lite commit on `exp/five-min`).
The point is to MEASURE the wall clock from t0 to a SERVED page under 1 % at 360 / 1440 / 2560, with its menus and forms working. Work fast; every model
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
1. `./tl first -- npx stardust-lite first URL --slug SLUG --pack --target 1` (DA_TOKEN in the environment). It runs probe-load, measure, media + fonts and
   the DA media uploads, writes the authoring pack `migration/cases/home/measure/PACK.md` and prints the commands for the next steps. It makes
   no document, no CSS and no round: those are yours.
2. If it stops on a guessed split (exit 4): confirm the guess or name the sections with the command it prints.
3. Read the pack once, whole, with the page's pictures (`measure/live-<W>.png`): every visible text, picture and painted box per section with
   its position at 1440 and beside it at 360 and 2560, then what exists at one width only; at its top, what the page does, the fixed layers and the
   menus, drawers and dialogs as they open at 1440 and 360 (boxes, type, a picture `measure/panel-<W>-<name>.png` each); the page's SVGs are in `icons/`. A `MISSING` line at the top comes first: measure again. Then write everything in one pass: the page document
   (David's Model: default content first, blocks only for what it cannot hold), `nav.html`, `footer.html`, the blocks' JS and CSS,
   `styles/styles.css`, for the three widths at once. Menus, tabs, carousels and forms of the source work, or are a register row: build them before the clock stops.
   Lint the page document (0 🔴 before the clock stops), `da-put` the three documents, run the prototype command.
4. Rounds: `./tl rN -- <the round command first printed>`. Read the digest and the cards of the sections it names
   (`migration/cases/home/gate/cards/INDEX.md`), look at the side-by-side pictures (`gate/sbs-<W>-<n>.png`), fix all it shows at the three
   widths, then the next round. One section between rounds: `npx stardust-lite section-view migration/cases/home/gate <build url> --section
   <#i|header|footer>`. After a document edit re-run the prototype command.
   The digest's `offsets` lines name every wrong gap (px, and the text it follows), type style, wrap and picture at each width still over the
   target: fix them all in one pass, largest first. A gap moves everything below it, so one fix can clear many rows. `step` lines are the
   gaps under 1 px (`×N` = the same one on N cards): they add up down the page, and are what stands between 2 % and 1 % at 360.
5. **The prototype is under 1 % at the three widths (`stop:` line)**: still on the clock, check every menu, tab, carousel and form by script (a
   click opens it, 360 and 1440) and look at the side-by-sides for what is too small for the % (icons, colours). Then push the code, `da-put`
   the documents you edited, `sync-poll` (with `https://`), and the served gate: `./tl served -- npx stardust-lite gate --live URL --build
   <host>/drafts/SLUG --out migration/cases/home/gate-served --origin migration/cases/home/measure --round --widths 360,1440,2560`. Over 1 % at a
   width: fix, push, gate again.
6. **The clock ends** at the served gate's `stop:` line (under 1 % at the three widths, page heights within 1 %) with 0 🔴 in the lint and the
   menus and forms checked. It ends as NOT REACHED at the hard stop, 60 min after t0, or when two rounds in a row improve no width by 0.1:
   then deploy, gate the served page once and name what is left and why. Write `CLOCK STOP (reached | not reached: why)` in TIMING.log.
7. After the clock (not counted, keep it short): `leak` on both, the write-up. No polish.

Rules that stay: never copy source DOM or CSS (values come from the measurements); preview only (aem.page), never publish; do not edit
stardust-lite (work around a tool failure with a case script and note it); ≤ 10 min on one residual, then register it (the clock can then end as not reached).

## Write (after the clock, ≤ 5 min) in `migration/cases/home/`
- `TIMELINE.md`: UTC stamps for t0, `first` done (its first-round %), the first time each width is under 10 %, 5 % and 1 %, each round (three %s), the served gates, the clock's end.
- `NOTES.md`: (a) tool friction, one line each: what, minutes, what would have removed it; (b) your own time: the five largest chunks of
  reading / deciding / writing with minutes; (c) what you changed per round and why the digest did or did not name it.
- REPORT.md (numbers), REGISTER.md (deviations), copy TIMING.log. Commit and push the site repo.

## Return (concise)
Milestones in minutes from t0 (first done, each round with its three %s, stop, served), setup minutes, final prototype and served %; from
TIMING.log the tool seconds t0 → stop; the five largest non-tool chunks; the three tool defects that cost the most; paths of NOTES / TIMELINE.
