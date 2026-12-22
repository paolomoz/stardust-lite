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
1. `./tl first -- npx stardust-lite first URL --slug SLUG --target 1` (DA_TOKEN in the environment). It runs probe-load, measure, triage (the draft,
   accepted), media + fonts, the DA uploads, author, spec-to-css, the harness and the first round at the three widths, and prints a step
   table and the round digest. Read `npx stardust-lite checklist` (CHECKLIST.md) only for the rows you need.
2. If the split is wrong: a row that is not page content (a header band in main, a skip-link strip) → write `drop` in its block column
   of `migration/cases/home/triage.md`; a wrong block → its name there; then `first URL --slug SLUG --skip probe,measure,media` (it applies
   the edited triage.md and re-authors). A wrong section selector → `first … --sections '<css>'`. Note what you changed.
3. The CSS: read `migration/cases/home/gate/cards/INDEX.md` (one card per section: its owner file, Δh and % per width, the live values
   inside its range at 1440 and 360, and live | build crops) and open the cards of the sections the digest names — do not write your own
   flatten script over the dumps. The drafts (`blocks/*/*.css`, `styles/sections-draft.css`) already carry the measured values — start from
   the first round's digest and fix the sections it names, worst first. Open `spec-view` / `brief` for a section only when its row is off and
   the draft does not say why; do not read every section at three widths up front.
4. CSS rounds: edit the block drafts IN PLACE (`blocks/<name>/<name>.css` load after styles.css and are yours once `first` has run — do not
   re-run `first` past this point) and `styles/styles.css` for page / section rules (the generated `styles/sections-draft.css` is imported first,
   so a rule you write in styles.css wins a tie), then `./tl rN -- npx stardust-lite gate --live URL --build http://localhost:8990/SLUG.harness.html --out migration/cases/home/gate
   --origin migration/cases/home/measure --round --widths 360,1440,2560 --triage migration/cases/home/triage.json` To check ONE section between rounds (≈ 5 s, the build fresh, the live side from the last round): `npx stardust-lite section-view migration/cases/home/gate http://localhost:8990/SLUG.harness.html --section <#i|header|footer>` → `gate/view/view-<i>-<W>.png` (live | build) with Δh and % (after a document / nav / footer edit re-run the
   prototype with the EXACT harness command `first` printed at its end — it carries --local-media and --sync-chrome). Fix as much as the digest names per round, at all three widths at once.
   Menus, tabs, carousels and forms of the source work, or are a register row: build them before the clock stops. Lint the page document
   (`npx stardust-lite lint migration/cases/home/doc`): 0 🔴 before the clock stops.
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
