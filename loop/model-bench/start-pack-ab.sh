#!/bin/bash
# the four runs of pack-ab, one after another (≈ 1.5–2 h); finished runs are skipped when it is started again
cd "$(dirname "$0")" && exec caffeinate -is ./run-pair.sh pack-ab
