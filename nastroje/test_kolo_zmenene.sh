#!/usr/bin/env bash
# MUTACE V KOLE DÁVKY JEN PRO ZMĚNĚNÉ SOUBORY (Z1d, MD4 2. 12. 2026).
#
# `testovaci_kolo.sh --zmenene <ref>` (KNG_MUTACE_ZMENENE) pustí jen mutace
# v souborech změněných proti <ref>. Výběr mutací hlídá
# netlify/test_mutace_cast.mjs (jeden soubor → jen jeho mutace, prázdná
# změna, neznámý ref, skutečný git); tady se ověří kolo a oba skripty:
#  1) neznámý <ref> → kolo skončí kódem 2 hned na začátku,
#  2) skripty mutací s neznámým ref → kód 2 (CHYBA VOLBY),
#  3) nic změněného → oba skripty „Chycených 0 z 0" s hláškou a kódem 0,
#     kolo „ZELENÁ ČÁST (… jen změněné soubory …)", nikdy „VŠE ZELENÉ",
#  4) --zmenene přidá kroky mutací, i když je výběr kroků nemá (--bez-mutaci, --jen).
# Běží v mělkém klonu (zámek mutací ani pracovní kopie se nedotkne).
# Spuštění: bash nastroje/test_kolo_zmenene.sh   (statické kontroly kola)
set -u
KOREN="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
ok=0; fail=0
t() { if [ "$2" = 0 ]; then ok=$((ok + 1)); echo "OK   $1"; else fail=$((fail + 1)); echo "FAIL $1"; [ -n "${3:-}" ] && sed 's/^/     /' "$3" | tail -15; fi; }
ma() { grep -qF -- "$2" "$1"; }

# --- 1) kolo: neznámý ref
( cd "$KOREN" && env KNG_KOLO_LOGY="$TMP/l1" bash nastroje/testovaci_kolo.sh --jen staticke --zmenene nic/takoveho-neni ) > "$TMP/o1" 2>&1; k=$?
t "kolo --zmenene <neznámý ref> → kód 2 před kroky" "$([ "$k" = 2 ] && ma "$TMP/o1" 'neznámá reference' && ! ma "$TMP/o1" 'TESTOVACÍ KOLO — kroky' && echo 0 || echo 1)" "$TMP/o1"
( cd "$KOREN" && bash nastroje/testovaci_kolo.sh --zmenene ) > "$TMP/o1b" 2>&1; k=$?
t "kolo --zmenene bez hodnoty → kód 2" "$([ "$k" = 2 ] && echo 0 || echo 1)" "$TMP/o1b"

if ! git clone -q --depth 1 "file://$KOREN" "$TMP/klon" 2>/dev/null; then
  echo "FAIL klon repozitáře se nepovedl"; echo "test_kolo_zmenene: $ok prošlo, $((fail + 1)) selhalo"; exit 1
fi
# Pracovní kopie nástrojů (i necommitovaná změna se ověří); nejsou cílem žádné mutace.
for f in nastroje/testovaci_kolo.sh nastroje/mutace_cast.mjs netlify/mutace.mjs mutace_jadro.mjs; do cp "$KOREN/$f" "$TMP/klon/$f"; done
K="$TMP/klon"

# --- 2) skripty: neznámý ref → kód 2
( cd "$K" && node mutace_jadro.mjs --zmenene nic/takoveho-neni ) > "$TMP/o2" 2>&1; k=$?
t "mutace_jadro.mjs --zmenene <neznámý ref> → kód 2, CHYBA VOLBY" "$([ "$k" = 2 ] && ma "$TMP/o2" 'CHYBA VOLBY: Neznámá reference' && echo 0 || echo 1)" "$TMP/o2"
( cd "$K" && node netlify/mutace.mjs --zmenene nic/takoveho-neni ) > "$TMP/o3" 2>&1; k=$?
t "netlify/mutace.mjs --zmenene <neznámý ref> → kód 2, CHYBA VOLBY" "$([ "$k" = 2 ] && ma "$TMP/o3" 'CHYBA VOLBY: Neznámá reference' && echo 0 || echo 1)" "$TMP/o3"

# --- 3) nic změněného (jen nástroje) → 0 mutací, hláška, kód 0
( cd "$K" && node mutace_jadro.mjs --zmenene HEAD ) > "$TMP/o4" 2>&1; k=$?
t "mutace_jadro.mjs bez změny v jádře → kód 0, „Žádná mutace v souborech změněných“, Chycených 0 z 0" "$([ "$k" = 0 ] && ma "$TMP/o4" 'Žádná mutace v souborech změněných proti HEAD' && ma "$TMP/o4" 'Chycených 0 z 0' && ma "$TMP/o4" 'NE celý běh' && echo 0 || echo 1)" "$TMP/o4"
( cd "$K" && KNG_MUTACE_ZMENENE=HEAD node netlify/mutace.mjs ) > "$TMP/o5" 2>&1; k=$?
t "netlify/mutace.mjs (KNG_MUTACE_ZMENENE=HEAD) bez změny → kód 0, hláška, Chycených 0 z 0" "$([ "$k" = 0 ] && ma "$TMP/o5" 'Žádná mutace v souborech změněných proti HEAD' && ma "$TMP/o5" 'Chycených 0 z 0' && echo 0 || echo 1)" "$TMP/o5"

# --- 4) kolo: --bez-mutaci --zmenene přidá kroky mutací; výsledek ZELENÁ ČÁST
# (krok build místo staticke: statické kontroly by tenhle test pustily znovu)
( cd "$K" && env KNG_KOLO_LOGY="$TMP/l6" GITHUB_ACTIONS=true bash nastroje/testovaci_kolo.sh --jen build --zmenene HEAD ) > "$TMP/o6" 2>&1; k=$?
t "kolo --jen build --zmenene HEAD → kroky obsahují mutace-jadro i mutace-server" "$(grep -q 'kroky: build,mutace-jadro,mutace-server' "$TMP/o6" && echo 0 || echo 1)" "$TMP/o6"
( cd "$K" && env KNG_KOLO_LOGY="$TMP/l7" GITHUB_ACTIONS=true bash nastroje/testovaci_kolo.sh --jen mutace-jadro,mutace-server --zmenene HEAD ) > "$TMP/o7" 2>&1; k=$?
t "kolo jen mutace --zmenene HEAD bez změny → kód 0, ZELENÁ ČÁST (jen změněné soubory proti HEAD), ne VŠE ZELENÉ" "$([ "$k" = 0 ] && ma "$TMP/o7" 'Výsledek: ZELENÁ ČÁST (mutace: jen změněné soubory proti HEAD)' && ! ma "$TMP/o7" 'VŠE ZELENÉ' && echo 0 || echo 1)" "$TMP/o7"
t "souhrn kola: řádky mutací „chycených 0 z 0 (změněné proti HEAD: 0 z …)“" "$(grep '✓ mutace jádra' "$TMP/o7" | grep -q 'chycených 0 z 0 (změněné proti HEAD: 0 z' && grep '✓ mutace serveru' "$TMP/o7" | grep -q 'chycených 0 z 0' && echo 0 || echo 1)" "$TMP/o7"

# --- 5) MD5 (#870): KNG_MUTACE_ZMENENE dostanou jen kroky mutací, ne krok sad.
# Dřív ji kolo exportovalo hned po volbách a testy mutačního nástroje v sadách
# (netlify/test_mutace.mjs, test_mutace_mapa.mjs) padaly (25/20 FAIL).
# Podvržený spust_testy.sh v klonu jen vypíše, co zdědil.
printf '#!/usr/bin/env bash\necho "SADY_ZMENENE=[${KNG_MUTACE_ZMENENE:-}]"\nexit 0\n' > "$K/spust_testy.sh"
( cd "$K" && env KNG_KOLO_LOGY="$TMP/l8" GITHUB_ACTIONS=true KNG_BEZ_PROHLIZECE=1 bash nastroje/testovaci_kolo.sh --jen sady --zmenene HEAD ) > "$TMP/o8" 2>&1; k=$?
t "kolo --jen sady --zmenene HEAD → sady KNG_MUTACE_ZMENENE nezdědí (prázdná)" "$(grep -rqF 'SADY_ZMENENE=[]' "$TMP/o8" "$TMP/l8" && ! grep -rqF 'SADY_ZMENENE=[HEAD]' "$TMP/o8" "$TMP/l8" && echo 0 || echo 1)" "$TMP/o8"
t "  … a mutace ji dostanou (Žádná mutace v souborech změněných proti HEAD, ZELENÁ ČÁST)" "$([ "$k" = 0 ] && grep -rqF 'změněných proti HEAD' "$TMP/o8" "$TMP/l8" && ma "$TMP/o8" 'ZELENÁ ČÁST' && echo 0 || echo 1)" "$TMP/o8"
( cd "$K" && env KNG_KOLO_LOGY="$TMP/l9" GITHUB_ACTIONS=true KNG_BEZ_PROHLIZECE=1 KNG_MUTACE_ZMENENE=HEAD bash nastroje/testovaci_kolo.sh --jen sady,mutace-jadro ) > "$TMP/o9" 2>&1; k=$?
t "KNG_MUTACE_ZMENENE=HEAD prostředím → sady ji nezdědí, mutace jádra ano" "$([ "$k" = 0 ] && grep -rqF 'SADY_ZMENENE=[]' "$TMP/o9" "$TMP/l9" && grep -rqF 'změněných proti HEAD' "$TMP/o9" "$TMP/l9" && echo 0 || echo 1)" "$TMP/o9"

echo "test_kolo_zmenene: $ok prošlo, $fail selhalo"
[ "$fail" -eq 0 ]
