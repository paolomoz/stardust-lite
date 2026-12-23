#!/bin/bash
# The final test: pages nobody tuned the tools on, each migrated by both versions with Opus 5.6 (2 runs a page, one after another).
# Usage: start-final.sh [--dry] <url> [<url> ...]    again with the same or no url: resumes; with new urls: adds them. Finished runs are skipped
set -eu
cd "$(dirname "$0")"; DRY=0; [ "${1:-}" = "--dry" ] && { DRY=1; shift; }
L=/Users/paolo/stardust; PACK="9a2d5398d49884a123f581245771e73fec1f1c50 $L/stardust-lite-lab56/loop/five-min/PROMPT-pack.md"; BASE="eee38996139de5c6c44fdae23315d2f56f4ab7ee $L/stardust-lite-031fixed/loop/five-min/PROMPT.md"
D=final; [ $DRY = 1 ] && D="$(mktemp -d)"; mkdir -p "$D"
[ $DRY = 1 ] && [ -s final/runs.txt ] && cp final/runs.txt "$D/runs.txt"
[ -s "$D/runs.txt" ] || [ $# -gt 0 ] || { echo "give at least one page address: start-final.sh <url> [<url> ...]"; exit 1; }
T="$(mktemp)"; if [ -s "$D/runs.txt" ]; then cat "$D/runs.txt" > "$T"; else echo "# final test: opus 5.6 high, served page under 1 % at the three widths; the order alternates" > "$T"; fi
N=$(grep -c '^f[0-9]*p ' "$T" || true)
for U in "$@"; do
  case "$U" in https://*) ;; *) echo "not an https address: $U"; exit 1;; esac
  if awk -v u="$U" '$5==u{f=1} END{exit !f}' "$T"; then echo "already in the queue: $U"; continue; fi
  N=$((N+1)); H="${U#https://}"; H="${H%%/*}"; H="${H#www.}"; S="$(printf %s "${H%%.*}" | tr 'A-Z' 'a-z' | tr -cd 'a-z0-9')"
  P="f${N}p claude-opus-5-6 high $S-home $U $PACK"; B="f${N}b claude-opus-5-6 high $S-home $U $BASE"
  for I in "f${N}p" "f${N}b"; do if [ -e "$L/2026-10/sdt-$S-$I" ] || gh repo view "aemcoder-adobe/sdt-$S-$I" >/dev/null 2>&1; then echo "sdt-$S-$I exists already"; exit 1; fi; done
  if [ $((N % 2)) = 1 ]; then printf '%s\n%s\n' "$P" "$B"; else printf '%s\n%s\n' "$B" "$P"; fi >> "$T"
done; mv "$T" "$D/runs.txt"
[ $DRY = 1 ] && { cat "$D/runs.txt"; exit 0; }
exec caffeinate -is ./run-pair.sh "$D"
