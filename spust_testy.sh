#!/usr/bin/env bash
# Spustí VŠECHNY testovací sady a vypíše souhrn.
#
# Proč existuje tenhle skript a nestačí jednořádkový příkaz:
# dřív se v návodu psalo `for f in src/test_*.js; do node "$f"; done`. Ten glob
# ale MÍJÍ soubor `src/test.js` – tedy 41 testů shody s Excelem, právě tu sadu,
# která hlídá, že se výsledky kalkulace nerozejdou se šablonou VZOR. Rozbití
# jádra tak mohlo projít „zelenými" testy. Skript proto pouští test.js zvlášť
# a k tomu všechno ostatní, co odpovídá test_*.js – nové sady se přidají samy.
#
# Použití:  ./spust_testy.sh          (z kořene archivu)
#           ./spust_testy.sh --smoke  (navíc sady v prohlížeči, viz níž)
# Návratový kód 0 = všechno prošlo.
#
# Sady v prohlížeči (--smoke) otevřou sestavený dist/kalkulacka.html v Chromiu
# a ověří to, co Node sady nevidí:
#   – smoke.mjs         že bundle vůbec nastartuje (pořadí souborů, TDZ,
#                       překlep v inline onclick, výjimka při prvním render),
#   – overit_online.mjs skutečný klient proti skutečným serverovým funkcím
#                       (přihlášení, zámek čtení, ukládání, ceník online),
#   – a všechny ostatní harnessy, které pouští CI (lišta, ATYP, PROJ, matice
#     zobrazení, celá cesta OCK…) — seznam je záměrně shodný s workflow, viz
#     poznámku u jejich spuštění níž.
# Jsou dobrovolné, protože potřebují playwright a hotový build; bez něj by
# skript hlásil chybu i tam, kde jde jen o změnu v jádře.
#
# PROČ JE TU overit_online.mjs (21. 9. 2026, pokyn J. V.): v jediné dávce
# odhalil prohlížeč DVĚ chyby, které Node sady chytit nemohly — aplikace se
# kvůli dočasné mrtvé zóně vůbec nespouštěla a tlačítko uložení bylo v režimu
# čtení mrtvé. Obojí se poznalo až v CI. Sedm běhů předtím se tenhle harness
# navíc vůbec nespouštěl, protože padal kouřový test před ním. Ať se na něj
# nečeká až do CI.

set -u

# Adresa hlavního správce se bere z prostředí (repozitář je veřejný, do kódu
# nepatří). Testům stačí SMYŠLENÁ — ověřují pravidla, ne konkrétní účet —
# a CI ji tak nastavuje (.github/workflows/testy.yml). Bez ní serverové sady
# padají na „Nepřihlášen" a overit_online.mjs na nesrozumitelný timeout
# přihlášení, což vypadá jako rozbitý kód. Vlastní hodnota z prostředí má
# přednost; doplňuje se jen, když chybí.
: "${ADMIN_EMAIL:=spravce@priklad.cz}"
export ADMIN_EMAIL

cd "$(dirname "$0")/src" || exit 1

# POSUN HODIN (K37-N5, 2. 11. 2026): s KNG_POSUN_DNU=N běží Node sady
# s hodinami posunutými o N dní (nastroje/posun_hodin.cjs) — testovací kolo
# tak pouští krok „hodiny" (+400 dní) proti časovaným bombám v testech.
if [ -n "${KNG_POSUN_DNU:-}" ]; then
  NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--require $(cd .. && pwd)/nastroje/posun_hodin.cjs"
  export NODE_OPTIONS KNG_POSUN_DNU
  echo "Hodiny posunuté o ${KNG_POSUN_DNU} dní (nastroje/posun_hodin.cjs)."
fi
# Sady, které s posunutými hodinami běží BEZ posunu (s důvodem): porovnávají
# čas procesu se skutečným časem mimo proces (mtime souboru) — posun by tam
# vyrobil falešný pád, ne odhalil bombu.
#   test_mutace_zamek.mjs — stáří zámku = Date.now() − mtime (nastroje/mutace_zamek.mjs)
BEZ_POSUNU=" test_mutace_zamek.mjs "
# Sady, které se s posunutými hodinami VŮBEC nepouštějí (ZT, J. V. 7. 12. 2026;
# návrh podklady/revize/NAVRH_REDUKCE_TESTU.md): objemové sady měří objem dat,
# ne datum — druhý průchod by jen stál ~2,3 min. V kroku sady běží dál celé.
#   test_zalohy_objem.mjs, test_controlling_objem.mjs, test_vz_zlata.js
BEZ_HODIN=" test_zalohy_objem.mjs test_controlling_objem.mjs test_vz_zlata.js "
vynechano_hodiny=()

selhalo=0
proslo=0
preskoceno=0
seznam_selhani=()
seznam_preskocenych=()

# Návratový kód 3 = sada se PŘESKOČILA, protože potřebuje skutečný ceník,
# který v repozitáři záměrně není (viz src/zkusebni_data.js). Není to chyba
# kódu, takže se to nepočítá jako selhání – ale ani jako „prošlo", aby se
# nezdálo, že shodu s Excelem někdo ověřil.
# ČÁSTEČNÉ PŘESKOČENÍ (HN, 21. 11. 2026): sada prošla, ale část kontrol
# nemohla běžet (např. test_354_mustky.js bez staré historie gitu v mělkém
# klonu). Sada to oznámí řádkem „PRESKOCENO_CAST: <co a proč>"; tady se to
# přenese do seznamu přeskočených (a testovaci_kolo.sh do souhrnu). Do té doby
# to bylo jen INFO ve výpisu, který nikdo nečte — kolo DO tak propustilo regresi.
castecne=0
preskoceni_casti() {
  local f="$1" l
  while IFS= read -r l; do
    castecne=$((castecne + 1))
    seznam_preskocenych+=("$f (částečně: ${l#PRESKOCENO_CAST: })")
    printf '    – část přeskočena: %s\n' "${l#PRESKOCENO_CAST: }"
  done < <(grep '^PRESKOCENO_CAST: ' "$2" 2>/dev/null)
}
# Výstupy sad jdou do vlastní dočasné složky běhu (ZT, 8. 12. 2026) — dřív do
# pevného /tmp/kng_test_out.txt, který si dva souběžné běhy (dvě pracovní
# kopie, souběh sad) navzájem přepisovaly.
VYST="$(mktemp -d "${TMPDIR:-/tmp}/kng_sady.XXXXXX")"
trap 'rm -rf "$VYST"' EXIT
v_hodinach_vynechat() { [ -n "${KNG_POSUN_DNU:-}" ] && [[ "$BEZ_HODIN" == *" $(basename "$1") "* ]]; }
# spust_beh <sada> <výstup> — jen spustí sadu; kód zapíše do <výstup>.kod.
spust_beh() {
  local f="$1" out="$2"
  if [ -n "${KNG_POSUN_DNU:-}" ] && [[ "$BEZ_POSUNU" == *" $(basename "$f") "* ]]; then
    NODE_OPTIONS="${NODE_OPTIONS//--require *posun_hodin.cjs/}" node "$f" > "$out" 2>&1
  else
    node "$f" > "$out" 2>&1
  fi
  local kod=$?
  echo "$kod" > "$out.kod"
  return "$kod"
}
# vyhodnot <sada> <výstup> — započte a vypíše výsledek doběhlé sady.
vyhodnot() {
  local f="$1" out="$2" kod
  kod="$(cat "$out.kod" 2>/dev/null || echo 1)"
  if [ "$kod" -eq 0 ]; then
    proslo=$((proslo + 1))
    printf '  ✓ %s\n' "$f"
    preskoceni_casti "$f" "$out"
  elif [ "$kod" -eq 3 ]; then
    preskoceno=$((preskoceno + 1))
    seznam_preskocenych+=("$f (chybí skutečný ceník)")
    printf '  – %s (přeskočeno – chybí skutečný ceník)\n' "$f"
  else
    selhalo=$((selhalo + 1))
    seznam_selhani+=("$f")
    printf '  ✗ %s\n' "$f"
    sed 's/^/      /' "$out"
  fi
}
vynechat_v_hodinach() {
  vynechano_hodiny+=("$(basename "$1")")
  printf '  – %s (v hodinách vynecháno – objemová sada, běží v kroku sady)\n' "$1"
}
spust() {
  local f="$1"
  if v_hodinach_vynechat "$f"; then vynechat_v_hodinach "$f"; return 0; fi
  spust_beh "$f" "$VYST/sada.out"
  vyhodnot "$f" "$VYST/sada.out"
}

# SOUBĚH SAD NODE (ZT, 8. 12. 2026): KNG_SOUBEH=N pustí sady jádra a serveru
# po N procesech najednou (výchozí viz ZT-9 níž; 1 = za sebou, jako dřív). Výsledky se
# vypíšou v původním pořadí a počty jsou tytéž. Sady, které sahají na
# PRACOVNÍ KOPII nebo na zámek mutací, běží vždy samy, až po ostatních:
#   test_mutace.mjs, test_mutace_mapa.mjs — pouštějí skutečné mutační běhy
#     (na chvíli přepíšou zdroják v src/ nebo netlify/; souběžná sada by
#     četla mutanta — tak nejspíš vznikly ojedinělé pády test_autorstvi.js
#     a test_zamek_historie.js při měření 7. 12.);
#   test_mutace_zamek.mjs — zámek mutací a stáří souboru (mtime).
# Výchozí (ZT-9, 8. 12. 2026): počet jader, nejvýš 4 — po třech shodných
# bězích se 4 procesy (518/0, výpis sad shodný s během za sebou, 9:33 → 4:14).
# KNG_SOUBEH=1 = postaru za sebou.
_jadra=$(nproc 2>/dev/null || echo 1); [ "$_jadra" -gt 4 ] && _jadra=4
SOUBEH="${KNG_SOUBEH:-$_jadra}"
case "$SOUBEH" in ''|*[!0-9]*|0) SOUBEH=1 ;; esac
SAMOSTATNE=" test_mutace.mjs test_mutace_mapa.mjs test_mutace_zamek.mjs "
# spust_skupinu <sady…> — za sebou, nebo souběžně (KNG_SOUBEH > 1).
spust_skupinu() {
  if [ "$SOUBEH" -le 1 ]; then
    local f; for f in "$@"; do spust "$f"; done; return 0
  fi
  local i=0 f
  for f in "$@"; do
    i=$((i + 1))
    v_hodinach_vynechat "$f" && continue
    [[ "$SAMOSTATNE" == *" $(basename "$f") "* ]] && continue
    spust_beh "$f" "$VYST/$i.out" &
    while [ "$(jobs -rp | wc -l)" -ge "$SOUBEH" ]; do wait -n 2>/dev/null || true; done
  done
  wait
  i=0
  for f in "$@"; do
    i=$((i + 1))
    [[ "$SAMOSTATNE" == *" $(basename "$f") "* ]] && ! v_hodinach_vynechat "$f" && spust_beh "$f" "$VYST/$i.out"
  done
  i=0
  for f in "$@"; do
    i=$((i + 1))
    if v_hodinach_vynechat "$f"; then vynechat_v_hodinach "$f"; continue; fi
    vyhodnot "$f" "$VYST/$i.out"
  done
}

echo "Testy jádra (shoda s Excelem):"
if [ -e test.js ]; then
  spust test.js
else
  # Export pro GitHub (pripravit_github.py) test.js nepřikládá – porovnává se
  # šablonou VZOR se skutečnými čísly. Bez něj se shoda s Excelem NEOVĚŘILA;
  # hlásí se to jako přeskočení, ne jako pád (CI 7. 9. 2026).
  preskoceno=$((preskoceno + 1)); seznam_preskocenych+=("test.js (není v exportu pro GitHub – shoda s Excelem neověřena)")
  printf '  – %s (přeskočeno – není v exportu pro GitHub)\n' "test.js"
fi

echo "Ostatní sady:"
[ "$SOUBEH" -gt 1 ] && echo "  (souběh: $SOUBEH procesy — KNG_SOUBEH; sady $SAMOSTATNE běží samy)"
sady_src=(); for f in test_*.js; do [ -e "$f" ] && sady_src+=("$f"); done
spust_skupinu "${sady_src[@]}"

# Serverové sady (netlify/test_*.mjs) běží proti náhradnímu úložišti v paměti
# a náhradnímu `fetch`, takže nepotřebují ani Netlify, ani síť. Do 9. 8. 2026
# se pouštěly ručně — a nová sada se tím pádem mohla klidně měsíc nespustit.
# Mutační testování (netlify/mutace.mjs) tu schválně NENÍ: trvá přes minutu
# a pouští tyhle sady znovu, takže patří do samostatného běhu.
echo "Serverové sady (online databáze a napojení na CRM):"
sady_srv=(); for f in ../netlify/test_*.mjs; do [ -e "$f" ] && sady_srv+=("$f"); done
spust_skupinu "${sady_srv[@]}"

# Samotný mutační běh tu schválně není (viz výš), ale RYCHLÁ KONTROLA ZADÁNÍ
# ano: za vteřinu ověří, že každá mutace svůj úsek v kódu vůbec najde.
# Bez ní se změněný řádek pozná až po sedmnácti minutách v CI — a je to
# přitom chyba v zadání mutace, ne v kódu (22. 9. 2026, dávka 4).
if ( cd .. && node netlify/mutace.mjs --kontrola ) > "$VYST/mutace_kontrola.txt" 2>&1; then
  proslo=$((proslo + 1)); printf '  ✓ %s\n' "zadání mutací sedí na kód"
else
  selhalo=$((selhalo + 1)); seznam_selhani+=("zadání mutací"); printf '  ✗ %s\n' "zadání mutací nesedí na kód"
  sed 's/^/      /' "$VYST/mutace_kontrola.txt"
fi
# Totéž pro mutace výpočetního jádra (N19, 23. 9. 2026).
if ( cd .. && node mutace_jadro.mjs --kontrola ) > "$VYST/mutace_jadro_kontrola.txt" 2>&1; then
  proslo=$((proslo + 1)); printf '  ✓ %s\n' "zadání mutací jádra sedí na kód"
else
  selhalo=$((selhalo + 1)); seznam_selhani+=("zadání mutací jádra"); printf '  ✗ %s\n' "zadání mutací jádra nesedí na kód"
  sed 's/^/      /' "$VYST/mutace_jadro_kontrola.txt"
fi

# Sada v prohlížeči: běží z kořene (harnessy si dist/ hledají odtud), s
# NODE_PATH kvůli globálně instalovanému playwrightu (platí jen pro require;
# harnessy s `import` potřebují místní node_modules/playwright). Návratový
# kód 2 = sada sama hlásí, že playwright chybí, 4 = chybí firemní podklad —
# ani jedno není selhání kódu; obojí se počítá jako PŘESKOČENO (viz níž).
# Roadmapa se před prohlížečovými sadami VYGENERUJE (22. 9. 2026). Stránka
# je výstup a v repozitáři není, takže `overit_roadmapu.mjs` se do dneška
# vždycky jen přeskočil — třináct kontrol, které nikdy neběžely. Generátor
# je od 22. 9. v repozitáři, takže si je sada umí vyrobit sama.
if [ -f ../roadmapa/roadmapa.py ]; then
  ( cd .. && python3 roadmapa/roadmapa.py ) > "$VYST/roadmapa.txt" 2>&1 \
    || { echo "  – roadmapa se nevygenerovala (harness ji přeskočí):"; sed 's/^/      /' "$VYST/roadmapa.txt"; }
fi

# PŘESKOČENÍ SE POČÍTÁ ZVLÁŠŤ A S DŮVODEM (nálezy T3 a T5 revize v22.9.9).
# Do 22. 9. se harness bez firemního podkladu hlásil jako „✓ prošlo" (končil
# kódem 0), kód 2 se nepočítal nikam a harness, který playwright importuje
# (ESM), bez místního node_modules/playwright padal jako „✗ selhalo" s radou
# „npm i -g", která mu nepomůže — `import` proměnnou NODE_PATH nečte.
#   0 = prošlo · 4 = chybí firemní podklad (nastroje/harness_podklady.mjs)
#   2 nebo ERR_MODULE_NOT_FOUND u playwrightu = chybí playwright
# VNĚJŠÍ STROP HARNESSU (13. 10. 2026): overit_online.mjs po selhání B59
# visel na page.evaluate nad skutečným modálem a celé kolo stálo bez výpisu.
# Harness má vlastní hlídač (nastroje/harness_hlidac.js); tenhle strop je
# pojistka pro všechny ostatní — kód 124/137 = visel, počítá se jako SELHÁNÍ
# (výchozí strop 1500 s = 25 min, KNG_HARNESS_LIMIT).
spust_prohlizec() {
  # Strop 25 min je nad celkovým stropem hlídače (20 min), takže harness
  # s hlídačem skončí vlastní, srozumitelnější hláškou. Bez GNU timeout
  # (macOS) běží harness bez vnějšího stropu (revize 13. 10.).
  local f="$1" HARNESS_LIMIT="${KNG_HARNESS_LIMIT:-1500}" strop=()
  command -v timeout >/dev/null 2>&1 && strop=(timeout --kill-after=15 "$HARNESS_LIMIT")
  ( cd .. && NODE_PATH="$(npm root -g 2>/dev/null)" "${strop[@]}" node "$f" ) > "$VYST/prohlizec.out" 2>&1
  local kod=$?
  if [ "$kod" -eq 124 ] || [ "$kod" -eq 137 ]; then
    echo "HARNESS VISEL: ukončen po ${HARNESS_LIMIT} s (KNG_HARNESS_LIMIT) — kód $kod" >> "$VYST/prohlizec.out"
    kod=1
  fi
  if [ "$kod" -ne 0 ] && [ "$kod" -ne 4 ] \
     && grep -q "ERR_MODULE_NOT_FOUND" "$VYST/prohlizec.out" \
     && grep -q "'playwright'" "$VYST/prohlizec.out"; then
    kod=2
  fi
  pr_celkem=$((pr_celkem + 1))
  case "$kod" in 0) pr_proslo=$((pr_proslo + 1)) ;; 2|4) pr_presk=$((pr_presk + 1)) ;; *) pr_selhalo=$((pr_selhalo + 1)) ;; esac
  if [ "$kod" -eq 0 ]; then
    proslo=$((proslo + 1)); printf '  ✓ %s\n' "$f"
    preskoceni_casti "$f" "$VYST/prohlizec.out"
  elif [ "$kod" -eq 4 ]; then
    preskoceno=$((preskoceno + 1)); seznam_preskocenych+=("$f (chybí firemní podklad – KNG_PODKLADY)")
    printf '  – %s (přeskočeno: chybí firemní podklad mimo repozitář – KNG_PODKLADY=/cesta)\n' "$f"
  elif [ "$kod" -eq 2 ]; then
    preskoceno=$((preskoceno + 1)); seznam_preskocenych+=("$f (chybí playwright)")
    printf '  – %s (přeskočeno: playwright se nenačetl – v kořeni: npm i playwright)\n' "$f"
  else
    selhalo=$((selhalo + 1)); seznam_selhani+=("$f"); printf '  ✗ %s\n' "$f"
    sed 's/^/      /' "$VYST/prohlizec.out"
  fi
}

# Počty harnessů v prohlížeči do souhrnu (#856, MD4 2. 12. 2026): kolo musí
# jasně ukázat, kolik harnessů běželo — „Souhrn: 487 prošlo" bez prohlížeče
# vypadá stejně zeleně jako 600 s prohlížečem.
pr_celkem=0; pr_proslo=0; pr_selhalo=0; pr_presk=0
if [ "${1:-}" = "--smoke" ]; then
  echo "Sady v prohlížeči:"
  if [ ! -f ../dist/kalkulacka.html ]; then
    # #856: s --smoke je chybějící dist/ CHYBA, ne přeskočení. Do MD4 se
    # harnessy tiše vynechaly a kolo hlásilo zelené sady bez prohlížeče
    # (sestavení spadlo na kontrole verze). Kdo prohlížeč nechce, pustí
    # spust_testy.sh bez --smoke.
    selhalo=$((selhalo + 1)); seznam_selhani+=("sady v prohlížeči (chybí dist/kalkulacka.html)")
    echo "  ✗ chybí dist/kalkulacka.html — harnessy v prohlížeči NEBĚŽELY (spusťte python3 build.py)"
  else
    # VŠECHNY HARNESSY, ŽÁDNÝ RUČNÍ SEZNAM (N16, 22. 9. 2026).
    #
    # Do 21. 9. tu byl výčet čtyř harnessů, zatímco CI jich pouštělo deset —
    # dvě různé sady. Pak se srovnaly, ale oba seznamy zůstaly RUČNÍ a v CI
    # jich bylo deset z třiceti sedmi. Právě ve zbylých dvaceti sedmi vyšly
    # nálezy N12, N13 i N14: ruční přirážka se po znovuotevření zakázky
    # změní, rozdělaná zakázka se po F5 neotevře, uzamčená varianta ztrácí
    # značku. Osm dní to nikdo neviděl, protože ty sady nikde neběžely.
    #
    # Ruční seznam se dřív nebo později rozejde znovu. Proto se harnessy
    # NEVYPISUJÍ — berou se globem, takže nový soubor `overit_*.mjs` je
    # v sadě automaticky, tady i v CI (workflow pouští týž glob).
    #
    # Harness, který potřebuje firemní dokument mimo repozitář (šablony,
    # příručka), se sám přeskočí s vysvětlením a skončí kódem 4 (do 22. 9.
    # kódem 0, takže se hlásil jako „prošlo") — viz nastroje/harness_podklady.mjs.
    #
    # Kouřový test jde PRVNÍ: když sestavení nenastartuje, ostatní harnessy
    # by padaly na každém kroku a zahalily by tu jedinou podstatnou zprávu.
    spust_prohlizec smoke.mjs
    for f in ../overit_*.mjs; do
      [ -e "$f" ] || continue
      spust_prohlizec "$(basename "$f")"
    done
  fi
fi

echo
if [ "${1:-}" = "--smoke" ]; then
  echo "Harnessy v prohlížeči: $pr_celkem celkem (prošlo $pr_proslo, selhalo $pr_selhalo, přeskočeno $pr_presk)."
else
  echo "Harnessy v prohlížeči: neběžely (bez --smoke)."
fi
echo "Souhrn: $proslo prošlo, $selhalo selhalo, $preskoceno přeskočeno (celkem $((proslo + selhalo + preskoceno)) sad)."
[ "${#vynechano_hodiny[@]}" -gt 0 ] && echo "V hodinách vynecháno (objemové sady, běží v kroku sady): ${vynechano_hodiny[*]}."
[ "$castecne" -gt 0 ] && echo "Částečně přeskočeno: $castecne (sada prošla, část kontrol neběžela — viz seznam)."
if [ "${#seznam_preskocenych[@]}" -gt 0 ]; then
  echo "Přeskočeno (nic neověřily):"
  printf '  – %s\n' "${seznam_preskocenych[@]}"
fi
if [ "$selhalo" -gt 0 ]; then
  echo "Selhalo: ${seznam_selhani[*]}"
  exit 1
fi
if [ "$preskoceno" -gt 0 ] || [ "$castecne" -gt 0 ]; then
  case "$((preskoceno + castecne))" in
    1) sady="1 sada se přeskočila" ;;
    2|3|4) sady="$preskoceno sady se přeskočily" ;;
    *) sady="$preskoceno sad se přeskočilo" ;;
  esac
  echo "Vše v pořádku – můžete sestavit build (python3 build.py). Pozor: $sady (viz výš)."
else
  echo "Vše v pořádku – můžete sestavit build (python3 build.py)."
fi
