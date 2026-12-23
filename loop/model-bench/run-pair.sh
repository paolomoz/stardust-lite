#!/bin/bash
# Paired model benchmark: the runs listed in <dir>/runs.txt, serial, a fresh repo and agent per run, model and effort pinned, one frozen SHA.
# Usage: run-pair.sh <dir>     runs.txt: one run per line, `id model effort slug url [sha] [protocol file]` (# comments).
# Defaults: 0.3.1 and its loop/five-min/PROMPT.md.
# Output per run in <dir>: <id>.json (the CLI's json result), <id>.log (stderr); runs.log carries START / END and the repo name.
set -u
OUT="$(cd "$1" && pwd)"
SHA0=33ab842ad02c3087e1d23d70656fd02931fdcf7d
LITE=/Users/paolo/stardust/stardust-lite
WORK=/Users/paolo/stardust/2026-10
while read -r ID MODEL EFFORT SLUG URL SHA PROTO <&3; do
  case "$ID" in ''|\#*) continue;; esac
  [ -s "$OUT/$ID.json" ] && { echo "$ID done already — skipped"; continue; }
  SHA="${SHA:-$SHA0}"; PROTO="${PROTO:-$LITE/loop/five-min/PROMPT.md}"; ADD="$(cd "$(dirname "$PROTO")" 2>/dev/null && pwd)"
  REPO="sdt-${SLUG%-home}-$ID"
  [ -e "$WORK/$REPO" ] && { echo "$WORK/$REPO exists — stopping"; exit 1; }
  PROMPT="You are doing one timed field run of the stardust-lite migration method. Read $PROTO and follow it exactly (setup not counted, then the clock from \`first\`, the clock's end exactly as the protocol defines it, the write-up, the concise return). HARD STOP: 60 min after t0 — then append a line '<UTC time> CLOCK STOP (reason)' to TIMING.log, deploy and write up.
URL = $URL
SLUG = $SLUG
REPO = $REPO
SHA = $SHA
Rules: if the GitHub repo already exists, STOP and report. Do NOT open anything under $LITE/cases/, $LITE/loop/ (other than the protocol file named above), any other stardust-lite checkout or any other sdt-* work dir or repo — this page was migrated before and the run must not reuse that work. Use the reading cards \`first\` names (gate/cards/INDEX.md) and \`section-view\` (it accepts a block name or anchor text). \`first\` downloads font files into fonts/ — commit them with the code. The page decoration turns a bold link into \`a.button\` (style that, not \`strong a\`). Never print a token. Preview only, never publish."
  # a run is worth its cost only on mains power and a steady network (2026-12-22: one run lost to sleep, one to a 9 min outage)
  pmset -g batt | grep -q "AC Power" || { echo "not plugged in — $ID not started; run the same command again when it is"; exit 1; }
  for i in 1 2 3 4 5; do for U in "$URL" https://admin.da.live/ https://api.github.com/; do curl -s -o /dev/null -m 6 "$U" || { echo "network check failed ($U) — $ID not started; run the same command again when it is stable"; exit 1; }; done; done
  S0=$(date "+%Y-%m-%d %H:%M:%S")
  echo "$(date -u +%FT%TZ) START $ID $MODEL $EFFORT $REPO" >> "$OUT/runs.log"
  ( cd "$WORK" && CLAUDE_EFFORT="$EFFORT" ANTHROPIC_MODEL="$MODEL" claude -p "$PROMPT" --model "$MODEL" --effort "$EFFORT" --output-format json --permission-mode auto \
      --add-dir "$WORK" "$LITE" "$ADD" /Users/paolo/.claude --max-budget-usd 60 < /dev/null > "$OUT/$ID.json" 2> "$OUT/$ID.log" )
  RC=$?; echo "$(date -u +%FT%TZ) END   $ID rc=$RC" >> "$OUT/runs.log"
  SL=$(pmset -g log | awk -v s="$S0" 'substr($0,1,19)>=s' | grep -c "Entering Sleep"); [ "$SL" -gt 0 ] && echo "$(date -u +%FT%TZ) NOTE  $ID the machine slept $SL time(s) — void" >> "$OUT/runs.log"
done 3< "$OUT/runs.txt"
echo "$(date -u +%FT%TZ) DONE" >> "$OUT/runs.log"
