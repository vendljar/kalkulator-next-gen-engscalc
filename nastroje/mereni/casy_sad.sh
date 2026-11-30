#!/usr/bin/env bash
# Z0 (#628): změří čas každé sady zvlášť — stejný výběr a pořadí jako
# `spust_testy.sh --smoke` (krok „sady“ testovacího kola), jen s časem.
# Jen čte: nic nezapisuje do src/, netlify/ ani dist/ (dist/ musí už být sestavený).
#
#   bash nastroje/mereni/casy_sad.sh [--vystup soubor.tsv] [--jen node|server|prohlizec]
#
# Výstup: TSV  druh<TAB>soubor<TAB>sekundy<TAB>kód  (+ souhrn na konci po druzích).
# Paralelně NEPOUŠTĚT s jiným měřením — časy by se navzájem zkreslily.
set -u
cd "$(dirname "$0")/../.." || exit 1
: "${ADMIN_EMAIL:=spravce@priklad.cz}"; export ADMIN_EMAIL
VYSTUP="${TMPDIR:-/tmp}/z0_casy_sad.tsv"; JEN=""
while [ $# -gt 0 ]; do
  case "$1" in
    --vystup) shift; VYSTUP="$1" ;;
    --jen) shift; JEN="$1" ;;
    *) echo "neznámá volba: $1"; exit 2 ;;
  esac; shift
done
OUT="$(mktemp)"; : > "$VYSTUP"
now() { date +%s.%N; }
mer() {  # druh, adresář, soubor, [timeout]
  local druh="$1" dir="$2" f="$3" t0 t1 kod
  t0=$(now)
  ( cd "$dir" && NODE_PATH="$(npm root -g 2>/dev/null)" timeout --kill-after=15 1500 node "$f" ) > "$OUT" 2>&1
  kod=$?; t1=$(now)
  printf '%s\t%s\t%.2f\t%s\n' "$druh" "$f" "$(echo "$t1 - $t0" | bc)" "$kod" | tee -a "$VYSTUP"
}
chce() { [ -z "$JEN" ] || [ "$JEN" = "$1" ]; }
if chce node; then
  [ -e src/test.js ] && mer node src test.js
  for f in src/test_*.js; do mer node src "$(basename "$f")"; done
fi
if chce server; then
  for f in netlify/test_*.mjs; do mer server src "../$f"; done
  :
fi
if chce prohlizec; then
  [ -f dist/kalkulacka.html ] || { echo "chybí dist/kalkulacka.html (KNG_NEZVYSOVAT_VERZI=1 python3 build.py)"; exit 2; }
  mer prohlizec . smoke.mjs
  for f in overit_*.mjs; do mer prohlizec . "$f"; done
fi
rm -f "$OUT"
echo "— souhrn (s) —"
awk -F'\t' '{s[$1]+=$3; n[$1]++; if($4!=0) e[$1]++} END {for (k in s) printf "%-10s %4d sad  %8.1f s  nenulový kód: %d\n", k, n[k], s[k], e[k]+0}' "$VYSTUP"
