#!/bin/sh
# Runs the independent parts of the simulation tests side by side.
cd "$(dirname "$0")" || exit 1; pids=""; rc=0
for p in basic easy normal hard; do node sim.test.js $p & pids="$pids $!"; done
for p in $pids; do wait $p || rc=1; done; exit $rc
