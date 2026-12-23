#!/bin/bash
# the four runs of one-pct, one after another ; finished runs are skipped when it is started again
cd "$(dirname "$0")" && exec caffeinate -is ./run-pair.sh one-pct
