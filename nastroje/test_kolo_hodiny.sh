#!/usr/bin/env bash
# Test kroku „hodiny" a souběhu sad (ZT, 8. 12. 2026; J. V. 7. 12. 2026).
#
#  1) testovaci_kolo.sh: kolo dávky (--bez-mutaci, i s --zmenene / --proti)
#     krok hodiny NEPOUŠTÍ a řekne to hned na začátku; --hodiny ho přidá;
#     celé kolo (před main, bez voleb) ho má.
#  2) spust_testy.sh: s KNG_POSUN_DNU (krok hodiny) se objemové sady
#     (BEZ_HODIN) nepouštějí a souhrn to řekne; bez posunu běží.
#  3) spust_testy.sh s KNG_SOUBEH=3: výsledky v původním pořadí, stejné počty
#     jako za sebou, a sady, které sahají na pracovní kopii (test_mutace*.mjs),
#     běží samy — žádná jiná sada v tu chvíli neběží.
# Kolo se tu nespouští naostro: KNG_KOLO_JEN_KROKY=1 jen vypíše výběr kroků;
# spust_testy.sh běží nad zkušební kostrou s podvrženými sadami.
# Pojistka: před ZT (--bez-mutaci = build,sady,hodiny,staticke; spust_testy
# bez BEZ_HODIN a bez souběhu) selže 1a–1d, 2a, 2b a 3d; bez výjimky
# SAMOSTATNE (test_mutace*.mjs v souběhu s ostatními) selže 3c. 3e: viz komentář u testu.
set -u
KOREN="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
ok=0; chyb=0
t() { if [ "$2" = 0 ]; then ok=$((ok + 1)); echo "  ✓ $1"; else chyb=$((chyb + 1)); echo "  ✗ $1"; [ -n "${3:-}" ] && sed 's/^/      /' "$3" | head -20; fi; }
kroky() { ( cd "$KOREN" && env KNG_KOLO_JEN_KROKY=1 KNG_KOLO_PLAYWRIGHT=je KNG_KOLO_LOGY="$TMP/l" GITHUB_ACTIONS=true bash nastroje/testovaci_kolo.sh "$@" ) 2>&1; }

echo "— 1) výběr kroků testovaci_kolo.sh"
o="$(kroky --bez-mutaci)"; echo "$o" > "$TMP/o1"
t "1a kolo dávky (--bez-mutaci) bez hodin" "$(echo "$o" | grep -q 'kroky: build,sady,staticke ' && ! echo "$o" | grep -q 'kroky: .*hodiny' && echo 0 || echo 1)" "$TMP/o1"
t "1b …a hned na začátku řekne proč a jak je zapnout" "$(echo "$o" | grep -q 'Krok hodiny (+400 dní): vynecháno — kolo dávky .*--hodiny' && echo 0 || echo 1)" "$TMP/o1"
o="$(kroky --bez-mutaci --hodiny)"; echo "$o" > "$TMP/o2"
t "1c --bez-mutaci --hodiny krok hodiny přidá" "$(echo "$o" | grep -q 'kroky: .*hodiny' && ! echo "$o" | grep -q 'vynecháno — kolo dávky' && echo 0 || echo 1)" "$TMP/o2"
o="$(kroky --bez-mutaci --zmenene HEAD)"; echo "$o" > "$TMP/o3"
t "1d kolo dávky s --zmenene: mutace ano, hodiny ne" "$(echo "$o" | grep -q 'kroky: build,sady,staticke,mutace-jadro,mutace-server ' && echo 0 || echo 1)" "$TMP/o3"
o="$(kroky)"; echo "$o" > "$TMP/o4"
t "1e celé kolo (před main) hodiny má" "$(echo "$o" | grep -q 'kroky: build,sady,hodiny,mutace-jadro,mutace-server,staticke ' && echo 0 || echo 1)" "$TMP/o4"
o="$(kroky --jen staticke)"; echo "$o" > "$TMP/o5"
t "1f bez kroku sady se o hodinách nemluví" "$(! echo "$o" | grep -q 'Krok hodiny' && echo 0 || echo 1)" "$TMP/o5"

# Zkušební kostra pro spust_testy.sh: sady jen píšou/ověřují značky.
K="$TMP/k"; mkdir -p "$K/src" "$K/netlify" "$K/nastroje"
cp "$KOREN/spust_testy.sh" "$K/"
cp "$KOREN/nastroje/posun_hodin.cjs" "$K/nastroje/"
printf 'process.exit(0)\n' > "$K/netlify/mutace.mjs"; printf 'process.exit(0)\n' > "$K/mutace_jadro.mjs"
ZN="$TMP/znacky"; mkdir -p "$ZN"
# běžná sada: chvíli „běží" (značka), pak skončí kódem 0
bezna() { printf "const fs=require('fs');const z='%s/'+process.pid;fs.writeFileSync(z,'');setTimeout(()=>{fs.unlinkSync(z);console.log('1 OK, 0 FAIL');},300);\n" "$ZN" > "$1"; }
for n in a b c d e; do bezna "$K/src/test_$n.js"; done
for n in a1 a2 s1; do   # a1, a2 jdou před test_mutace.mjs — v souběhu běží současně s ní, kdyby nebyla samostatná
  printf "import fs from 'node:fs';const z='%s/'+process.pid;fs.writeFileSync(z,'');setTimeout(()=>{fs.unlinkSync(z);console.log('1 prošlo, 0 selhalo');},800);\n" "$ZN" > "$K/netlify/test_$n.mjs"
done
# objemová sada: v kroku sady projde, v hodinách by spadla (nesmí se pustit)
printf "if (process.env.KNG_POSUN_DNU) { console.log('BĚŽELA V HODINÁCH'); process.exit(1); } console.log('1 prošlo, 0 selhalo');\n" > "$K/netlify/test_zalohy_objem.mjs"
# sada sahající na pracovní kopii: když v tu chvíli běží jiná sada, selže
printf "import fs from 'node:fs';const jine=fs.readdirSync('%s');if(jine.length){console.log('souběh s jinou sadou: '+jine.length);process.exit(1);}console.log('1 prošlo, 0 selhalo');\n" "$ZN" > "$K/netlify/test_mutace.mjs"

echo "— 2) objemové sady v hodinách"
( cd "$K" && env KNG_POSUN_DNU=400 bash spust_testy.sh ) > "$TMP/h1" 2>&1; k=$?
t "2a s posunem hodin se objemová sada nepustí (kód 0)" "$([ "$k" = 0 ] && ! grep -q 'BĚŽELA V HODINÁCH' "$TMP/h1" && echo 0 || echo 1)" "$TMP/h1"
t "2b …a souhrn to řekne" "$(grep -q 'V hodinách vynecháno (objemové sady, běží v kroku sady): test_zalohy_objem.mjs' "$TMP/h1" && echo 0 || echo 1)" "$TMP/h1"
( cd "$K" && bash spust_testy.sh ) > "$TMP/h2" 2>&1; k=$?
t "2c bez posunu (krok sady) objemová sada běží" "$([ "$k" = 0 ] && grep -q '✓ ../netlify/test_zalohy_objem.mjs' "$TMP/h2" && echo 0 || echo 1)" "$TMP/h2"

echo "— 3) souběh sad (KNG_SOUBEH)"
# Za sebou výslovně (od ZT-9 je výchozí souběh podle počtu jader).
( cd "$K" && env KNG_SOUBEH=1 bash spust_testy.sh ) > "$TMP/s1" 2>&1; k1=$?
( cd "$K" && env KNG_SOUBEH=3 bash spust_testy.sh ) > "$TMP/s3" 2>&1; k3=$?
t "3a souběh: stejný souhrn jako za sebou" "$([ "$k1" = 0 ] && [ "$k3" = 0 ] && [ "$(grep '^Souhrn' "$TMP/s1")" = "$(grep '^Souhrn' "$TMP/s3")" ] && echo 0 || echo 1)" "$TMP/s3"
t "3b souběh: výsledky v původním pořadí" "$([ "$(grep -E '^  [✓✗–] ' "$TMP/s1")" = "$(grep -E '^  [✓✗–] ' "$TMP/s3")" ] && echo 0 || echo 1)" "$TMP/s3"
t "3c sada sahající na pracovní kopii běží sama (nic jiného v tu chvíli)" "$(grep -q '✓ ../netlify/test_mutace.mjs' "$TMP/s3" && echo 0 || echo 1)" "$TMP/s3"
t "3d souběh ohlásí počet procesů" "$(grep -q 'souběh: 3 procesy' "$TMP/s3" && echo 0 || echo 1)" "$TMP/s3"
# 3e (revize ZT N5): padající sada (kód 1) a sada zabitá signálem se v souběhu
# započtou stejně jako za sebou a běh skončí nenulovým kódem.
printf "console.log('0 OK, 1 FAIL'); process.exit(1);\n" > "$K/src/test_padne.js"
printf "process.kill(process.pid, 'SIGKILL');\n" > "$K/src/test_zabita.js"
( cd "$K" && env KNG_SOUBEH=1 bash spust_testy.sh ) > "$TMP/p1" 2>&1; kp1=$?
( cd "$K" && env KNG_SOUBEH=3 bash spust_testy.sh ) > "$TMP/p3" 2>&1; kp3=$?
t "3e souběh: padající i zabitá sada = stejný souhrn a nenulový kód jako za sebou" "$([ "$kp1" != 0 ] && [ "$kp3" != 0 ] && [ "$(grep '^Souhrn' "$TMP/p1")" = "$(grep '^Souhrn' "$TMP/p3")" ] && grep -q '2 selhalo' "$TMP/p3" && echo 0 || echo 1)" "$TMP/p3"
rm -f "$K/src/test_padne.js" "$K/src/test_zabita.js"

echo "test_kolo_hodiny: $ok prošlo, $chyb selhalo"
[ "$chyb" -eq 0 ]
