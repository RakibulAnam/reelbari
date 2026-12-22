#!/bin/sh
# Every check:* script, several at a time:  sh scripts/check-parallel.sh [log folder] [at once=4] [only: a,b,c]
D=${1:-/tmp/reelbari-checks}; N=${2:-4}; ONLY=$3; mkdir -p "$D"
LIST=$(node -p "Object.keys(require('./package.json').scripts).filter(k=>k.startsWith('check:')).map(k=>k.slice(6)).filter(k=>!'$ONLY'||'$ONLY'.split(',').includes(k)).join('\n')")
export D
printf 'tsc\n%s\n' "$LIST" | xargs -P "$N" -n 1 sh -c 'c=$0; s=$(date +%s)
if [ "$c" = tsc ]; then npx tsc --noEmit -p . >"$D/$c.log" 2>&1; else npm run -s "check:$c" >"$D/$c.log" 2>&1; fi
r=$?; e=$(( $(date +%s) - s )); [ $r = 0 ] && echo "ok   $c ${e}s" || echo "FAIL $c ${e}s"'
