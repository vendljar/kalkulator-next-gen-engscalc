#!/usr/bin/env bash
# KOLO NESMÍ TIŠE PŘESKOČIT TESTY V PROHLÍŽEČI (#856, MD4 2. 12. 2026).
#
# Do MD4: když kontrola verze (verze.txt × den posledního commitu) selhala,
# krok build skončil PŘED sestavením, dist/ chyběl a `spust_testy.sh --smoke`
# prohlížečové harnessy jen přeskočil („chybí dist"). Kolo pak hlásilo zelené
# sady s ~487 místo ~600 — prohlížeč nikdo neviděl.
# Teď:
#  1) krok build sestaví i při chybě kontroly verze (krok zůstane červený),
#  2) `spust_testy.sh --smoke` bez dist/ = CHYBA (kód 1), ne přeskočení,
#  3) souhrn sad i kola ukazuje, kolik harnessů v prohlížeči běželo.
# Spuštění: bash nastroje/test_kolo_verze_dist.sh   (statické kontroly kola)
set -u
KOREN="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
ok=0; fail=0
t() { if [ "$2" = 0 ]; then ok=$((ok + 1)); echo "OK   $1"; else fail=$((fail + 1)); echo "FAIL $1"; [ -n "${3:-}" ] && sed 's/^/     /' "$3" | tail -15; fi; }
ma() { grep -qF -- "$2" "$1"; }

# --- 1) nesedící verze → build červený, ale dist/ vznikne
if git -C "$KOREN" rev-parse HEAD >/dev/null 2>&1 && git clone -q --depth 1 "file://$KOREN" "$TMP/klon" 2>/dev/null; then
  # Pracovní kopie skriptů kola (i necommitovaná změna se tak ověří).
  cp "$KOREN/nastroje/testovaci_kolo.sh" "$TMP/klon/nastroje/"
  cp "$KOREN/build.py" "$TMP/klon/"
  echo "1.1.1" > "$TMP/klon/verze.txt"   # 1. 1. nikdy není den posledního commitu dávky
  rm -rf "$TMP/klon/dist"
  ( cd "$TMP/klon" && env KNG_KOLO_LOGY="$TMP/logy1" KNG_KOLO_PLAYWRIGHT=je GITHUB_ACTIONS=true \
      bash nastroje/testovaci_kolo.sh --jen build ) > "$TMP/o1" 2>&1; k=$?
  t "nesedící verze → krok build červený (kód ≠ 0)" "$([ "$k" != 0 ] && ma "$TMP/o1" 'Výsledek: SELHALO' && echo 0 || echo 1)" "$TMP/o1"
  t "nesedící verze → dist/kalkulacka.html přesto sestavený" "$([ -f "$TMP/klon/dist/kalkulacka.html" ] && echo 0 || echo 1)" "$TMP/o1"
  t "nesedící verze → hláška, že se sestavuje přesto" "$(ma "$TMP/o1" 'sestavuje se přesto' && echo 0 || echo 1)" "$TMP/o1"
else
  fail=$((fail + 1)); echo "FAIL klon repozitáře pro zkoušku sestavení se nepovedl"
fi

# --- 2) spust_testy.sh --smoke bez dist/ = chyba; s dist/ se harnessy spočítají
M="$TMP/model"
mkdir -p "$M/src" "$M/netlify"
cp "$KOREN/spust_testy.sh" "$M/"
echo 'console.log("1 prošlo, 0 selhalo")' > "$M/src/test_a.js"
echo 'process.exit(0)' > "$M/netlify/mutace.mjs"
echo 'process.exit(0)' > "$M/mutace_jadro.mjs"
echo 'process.exit(0)' > "$M/smoke.mjs"
echo 'process.exit(0)' > "$M/overit_a.mjs"
echo 'process.exit(4)' > "$M/overit_b.mjs"
( cd "$M" && bash spust_testy.sh --smoke ) > "$TMP/o2" 2>&1; k=$?
t "--smoke bez dist/ → kód 1 (ne zelená s přeskočením)" "$([ "$k" = 1 ] && echo 0 || echo 1)" "$TMP/o2"
t "--smoke bez dist/ → chyba „harnessy v prohlížeči NEBĚŽELY“ v seznamu selhání" "$(ma "$TMP/o2" 'harnessy v prohlížeči NEBĚŽELY' && ma "$TMP/o2" 'Selhalo: ' && ma "$TMP/o2" 'chybí dist/kalkulacka.html' && echo 0 || echo 1)" "$TMP/o2"
t "--smoke bez dist/ → souhrn „Harnessy v prohlížeči: 0 celkem“" "$(ma "$TMP/o2" 'Harnessy v prohlížeči: 0 celkem' && echo 0 || echo 1)" "$TMP/o2"
mkdir -p "$M/dist"; echo '<html></html>' > "$M/dist/kalkulacka.html"
( cd "$M" && bash spust_testy.sh --smoke ) > "$TMP/o3" 2>&1; k=$?
t "--smoke s dist/ → kód 0, harnessy spočítané (3 celkem, prošlo 2, přeskočeno 1)" "$([ "$k" = 0 ] && ma "$TMP/o3" 'Harnessy v prohlížeči: 3 celkem (prošlo 2, selhalo 0, přeskočeno 1).' && echo 0 || echo 1)" "$TMP/o3"
( cd "$M" && bash spust_testy.sh ) > "$TMP/o4" 2>&1; k=$?
t "bez --smoke → kód 0 a „Harnessy v prohlížeči: neběžely (bez --smoke)“" "$([ "$k" = 0 ] && ma "$TMP/o4" 'neběžely (bez --smoke)' && echo 0 || echo 1)" "$TMP/o4"

# --- 3) souhrn kola ukazuje počet harnessů
cat > "$TMP/sady.txt" <<'X'
Harnessy v prohlížeči: 113 celkem (prošlo 110, selhalo 0, přeskočeno 3).
Souhrn: 600 prošlo, 0 selhalo, 3 přeskočeno (celkem 603 sad).
X
( cd "$KOREN" && env KNG_KOLO_LOGY="$TMP/logy5" KNG_KOLO_PLAYWRIGHT=je KNG_KOLO_SADY_VZOR="$TMP/sady.txt" \
    bash nastroje/testovaci_kolo.sh --jen sady ) > "$TMP/o5" 2>&1; k=$?
t "souhrn kola: řádek sad nese „prohlížeč: 113 celkem …“" "$(grep '✓ sady' "$TMP/o5" | grep -qF 'prohlížeč: 113 celkem (prošlo 110, selhalo 0, přeskočeno 3)' && echo 0 || echo 1)" "$TMP/o5"

echo "test_kolo_verze_dist: $ok prošlo, $fail selhalo"
[ "$fail" -eq 0 ]
