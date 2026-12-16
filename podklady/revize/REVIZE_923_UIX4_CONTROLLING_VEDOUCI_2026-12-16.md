# Revize #923 UIX4 krok 1 — Controlling pro vedoucího (16. 12. 2026)

- **Rozdíl:** `git diff c5d822ee..d9cb74db`, větev `claude/project-thread-y2yrbn` (12 souborů, +164 / −41).
- **Zadání:** rozhodnutí J. V. 16. 12. 2026 kartou „Plný přístup jako administrátor“ (ROZHODNUTI_LOG ř. 13).
- **Revidoval:** poradce (vlákno revize #923), kód neměněn.

## Verdikt: NESLOUČIT v tomto stavu

Mez serveru je udělaná správně a úzce. Sloučit to brání dvě věci, obě malé:
chybí zápis v `BEZPECNOST_MEZE.md` (N1) a vedoucí dostal pole pro deal id,
které mu server u cizí zakázky odmítne (N2). Po opravě N1 a N2 lze sloučit
**bez další revize kódu serveru**. Stačí kontrola, že se změnily jen tyto dvě věci.

## Co jsem ověřil (v pořádku)

1. **Přístup se nerozšířil na jiné role.** Server: `vyzadujRoli(req, 'Vedoucí', 'Administrátor')`
   v `controlling.mjs` (GET i POST) a `controlling_export.mjs` (export i protokol). `vyzadujRoli`
   (`netlify/lib/sdilene.mjs:674`) bere roli z účtu v úložišti, ne z cookie, a porovnává ji přesně
   (`includes`). Obchodník, vypnutý účet a nepřihlášený dál 403 / 401. Klient: `CTRL_ROLE = ['Vedoucí',
   'Administrátor']`, `ctrlSmiRole` porovnává přesně (malé „vedoucí“ ani prázdná role neprojdou).
2. **Nic jiného neprosakuje.** Ostatní správcovské funkce (Analytika, Mapa polí CRM, Zkušební funkce,
   Připomínky, zveřejnění ceníku, uživatelé) dál stojí na `jeAdminOnline()` / `jenAdmin`; diff se jich
   nedotkl a test `test_923…` to u záložek hlídá. Jediná výjimka je N2.
3. **Náhled role:** administrátor v náhledu obchodníka záložku nevidí, v náhledu vedoucího ano, a jako
   „běžný uživatel“ bez náhledu ne (stejně jako dřív s `jenAdmin`, P16). Tlačítko v Přehledu se v náhledu
   dál nekreslí.
4. **Testy hlídají obě strany meze.**
   - `netlify/test_prava_matice.mjs`: čtyři řádky controllingu přešly z `JEN_ADMIN` na `VEDOUCI_A_ADMIN`
     (nepřihlášený 401, Obchodník 403, Vedoucí ok, Administrátor ok), tedy i POST vedoucího a export za období.
   - `netlify/test_controlling.mjs`: obchodník 403 na GET, POST, export i protokol; vedoucí 200 na GET a protokol.
   - `src/test_923_controlling_vedouci_ui.js`: role, `ctrlUiSmi`, záložky a náhledy.
   - Běh nad d9cb74db: test_923 **19 OK / 0 FAIL**, test_controlling **86 OK / 0 FAIL**,
     test_prava_matice **313 prošlo / 0 selhalo**.
   - Pojistka: test_923 nad c5d822ee **padá** (0 OK / 1 FAIL, `ctrlSmiRole` chybí). Ověřeno v dočasném worktree.
5. **Mutace:** dvě staré mutace serveru („kdokoli přihlášený“) přepnuté na nový text řádku, takže dál
   platí. Tři nové klientské mutace (`ctrlSmiRole` → true, náhled bez role, `x.smi` → true) podle čtení kódu zabije
   test_923 (každá shodí aspoň jeden jeho řádek). Mutační běh jsem nepouštěl.
6. **ROZHODNUTI_LOG:** zapsáno 16. 12. 2026 (ř. 13, „mění mez z 20. 10. 2026, J7“). Roadmapa #923 `cekaNa`
   je aktualizovaná a příručky (`manual/obsah.json`, `manual/admin/obsah.json`) mají změnu.

## Nálezy

| # | Závažnost | Nález | Návrh |
|---|---|---|---|
| N1 | **brání sloučení** | `BEZPECNOST_MEZE.md`, oddíl „Controlling #447“ (ř. 988, 1001–1002, 1010, 1077–1078) pořád píše „jen Administrátor“, „`jenAdmin`“ a „jen admin“. Zadání revize zápis vyžaduje. | Přepsat na „Vedoucí a Administrátor (#923, J. V. 16. 12. 2026; do té doby J7)“, u C2 místo `jenAdmin` uvést `ctrlUiPanelSmi`, u C3 opravit odkaz na matici (`test_prava_matice.mjs`, `VEDOUCI_A_ADMIN`). Připsat mez: vedoucí si teď vyveze nákupní ceny a marže celé firmy a změny vidí v protokolu exportů. |
| N2 | **brání sloučení** (vada chování, ne průnik) | Pole **Pipedrive deal id** v kartě exportu (`controlling_ui.js:484`, `ctrlUiPdDeal`) teď vidí vedoucí. Server (`ctrlPdDealSmiMenit`) ale změnu pustí jen administrátorovi nebo autorovi zakázky. Když vedoucí přepíše deal id u cizí zakázky, vrátí server 403 na **celé uložení zakázky**. Hláška `ctrlUiPdDeal` dál říká „jen administrátor“. Mez serveru drží, takže nic neprosakuje. Vedoucí ale skončí se zakázkou, kterou nejde uložit. | Doporučuji opravu na klientu, která nemění mez: pole zobrazit nebo povolit jen tam, kde `ctrlPdDealSmiMenit(stara, role, email)` vrací true (administrátor, nebo autor u vlastní zakázky). Jinde ho ukázat jen ke čtení s větou „zadává administrátor nebo autor zakázky“. K tomu test vedoucí × cizí zakázka a mutaci. Rozšířit `ctrlPdDealSmiMenit` na Vedoucího je změna další meze serveru (deal id je hlavička zakázky, ne Controlling) a rozhoduje o ní J. V. |
| N3 | informace | Po přihlášení se controlling přednačítá jen administrátorovi (`online_ui.js:435`). Vedoucímu se načte až po otevření záložky (`ctrlUiNactiBrzy`) nebo exportem z Přehledu (`ctrlUiExportPrehled` si ho dotáhne). Funguje to. Jen komentář „jen administrátor“ je zastaralý. | Volitelně `ctrlUiSmi()` místo `jeAdminOnline()` a opravit komentář. |
| N4 | informace | Na serveru chybí mutace pro opačnou stranu meze (vrácení na `'Administrátor'` jen pro správce). Testy (matice, „vedoucí čte 200“) by ji zabily, ale mutace v sadě není. | Volitelně přidat dvě mutace „#923: vedoucí vypadl z role“ pro `controlling.mjs` a `controlling_export.mjs`. |

## Co jsem nedělal

Kód jsem neměnil. Do test ani main nic neslučuji a na ostrý web nesahám.
Mutační běh a celé kolo jsem nepouštěl, ty patří dávce.
