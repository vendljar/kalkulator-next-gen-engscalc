#!/usr/bin/env bash
# Pokrytí mapy chycení mutací (Z1a-doplněk N1, 1. 12. 2026; podmínka revize FABLE 2).
#   Mutace bez záznamu v nastroje/mutace_mapa.json a bez pole `sady` jdou celým
#   seznamem sad (server ~70–85 s na mutaci) — nad prahem 10 (KNG_MUTACE_MAPA_PRAH)
#   se části v CI začnou blížit limitu. Kontrola to jen HLÁSÍ (UPOZORNĚNÍ, kód 0);
#   kód 1 jen tehdy, když nesedí samo zadání mutací (--kontrola skriptů).
#   bash nastroje/kontrola_mapy.sh            server i jádro (upozornění nad prahem)
#   bash nastroje/kontrola_mapy.sh --pojistka  doloží, že prázdná mapa upozornění vyvolá
#                                              a vysoký práh ho potlačí (kód 1 = pojistka selhala)
set -u
cd "$(dirname "$0")/.."

kontrola() {   # vypíše hlášení obou skriptů; kód 1 = chybné zadání mutací
  local kod=0
  node netlify/mutace.mjs --kontrola || kod=1
  node mutace_jadro.mjs --kontrola || kod=1
  return "$kod"
}

if [ "${1:-}" = "--pojistka" ]; then
  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
  echo '{"zdroj":"pojistka: prázdná mapa","server":{},"jadro":{}}' > "$tmp/prazdna.json"
  chyb=0
  v=$(KNG_MUTACE_MAPA="$tmp/prazdna.json" kontrola 2>&1)
  n=$(printf '%s\n' "$v" | grep -c '^UPOZORNĚNÍ: .* nemá v mapě chycení')
  if [ "$n" -eq 2 ]; then echo "OK   pojistka: prázdná mapa → upozornění u serveru i jádra"
  else echo "FAIL pojistka: prázdná mapa → čekána 2 upozornění, je $n"; chyb=$((chyb + 1)); fi
  v=$(KNG_MUTACE_MAPA="$tmp/prazdna.json" KNG_MUTACE_MAPA_PRAH=1000000 kontrola 2>&1)
  if printf '%s\n' "$v" | grep -q '^UPOZORNĚNÍ: .* nemá v mapě chycení'; then
    echo "FAIL pojistka: práh nad počtem mutací → upozornění být nemá"; chyb=$((chyb + 1))
  else echo "OK   pojistka: práh nad počtem mutací → bez upozornění"; fi
  echo "KONTROLA_MAPY_POJISTKA: $((2 - chyb)) z 2"
  [ "$chyb" -eq 0 ]; exit $?
fi

vystup=$(kontrola 2>&1); kod=$?
printf '%s\n' "$vystup" | grep -E '^(Mapa chycení|UPOZORNĚNÍ|  [–…]|CHYB|Zadání)' 
if printf '%s\n' "$vystup" | grep -q '^UPOZORNĚNÍ: .* nemá v mapě chycení'; then
  [ "${GITHUB_ACTIONS:-}" = "true" ] && echo "::warning title=Mapa chycení mutací::Mutace bez mapy a bez sady nad prahem — obnovte nastroje/mutace_mapa.json (node nastroje/mutace_mapa.mjs --z-logu <logy> --zapsat)."
fi
[ "$kod" -eq 0 ] || printf '%s\n' "$vystup" | tail -20
exit "$kod"
