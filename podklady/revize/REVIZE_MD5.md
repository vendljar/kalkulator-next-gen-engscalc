# REVIZE MD5 — #866 deal obsazený, #868 kalkulace TEST jen administrátorovi, #870/#872 nástroj kola

Revizor: PORADCE FABLE 4, 4. 12. 2026. Rozdíl `6ac78e7e..28d0b17c` na větvi `claude/md5-drobnosti`, jen commity MD5
(d61a010, 3996b1b, 86c9785, 53ad835, 7602c79, f71142b); sloučenou integraci jsem nerevidoval. Sondy jen proti
simulátoru Pipedrive a paměťovému úložišti. Závěrečné kolo dávky v době revize ještě běželo — jeho výsledek
jsem neviděl.

## Verdikt: SLOUČIT PO OPRAVÁCH

Opravit M1 (#866 jde obejít ručním zadáním dealu) a M2 (kalkulaci TEST jde na ostrém webu naslepo přepsat).
M3 a M4 jsou malé. Falešné odmítnutí legitimní práce jsem nenašel, výkon výpisu je v pořádku.

## Ověřeno

- **#868 čtení.** Rejstřík i přímý odkaz drží (obchodník, vedoucí 403 `testJenAdmin`, administrátor vidí; testovací
  web vidí každý). Analytika, export controllingu a zákazníci ze zakázek jsou pro obě role 403 už dnes; seznam
  zákazníků a stav dealu data kalkulace TEST nevrátily.
- **#866 přes rejstřík deal → soubor.** Sady `test_nav_bc` 149/0 a `test_nav_a_navazani` 83/0 prošly; přepojení jde
  přes `/api/pd/vazba` a nová kontrola se ho netýká, kopie deal nenese, obnova ze zálohy touto cestou nejde.
  Zastaralý záznam rejstříku (soubor smazaný nebo už deal nenese) uložení neblokuje.
- **Výkon výpisu rejstříku.** 5000 záznamů: administrátor 17,8 ms, obchodník s filtrem 15,5 ms na výpis. Kontrola
  #866 čte úložiště jen při nově neseném dealu (1–2 čtení), běžné uložení beze změny dealu nic navíc nečte.
- **Nástroj kola (#870).** `KNG_MUTACE_ZMENENE` dostanou jen kroky mutací; `nastroje/test_kolo_zmenene.sh` 12/0,
  `test_mutace.mjs` prošel. Další dotčené sady: `test_868` 15/0, `test_k40c_webhook` 118/0,
  `test_vsd_pd_poznamka` 57/0, `test_vz_poznamka` 61/0.

## Nálezy

### M1 — STŘEDNÍ — #866 neplatí pro deal zadaný ručně (bez záznamu v rejstříku deal → soubor)

- **Místo:** `netlify/functions/zakazky.mjs` `zakazkaDealObsazeny` (opírá se jen o `pd_webhook/deal:<id>`).
- **Scénář (ověřeno, vše 200):** obchodník uloží novou kalkulaci `…0901` s `pdDealId` = D, pak druhou `…0902`
  s týmž D, administrátor třetí `…0903`. Stejně u dvou existujících kalkulací, kterým se deal doplní uložením —
  obě pak nesou deal 1005. Rejstřík deal → soubor píše jen webhook a „Navázat na deal“; uložení ho nepíše, takže
  kontrola nemá s čím porovnat.
- **Druhá cesta:** rejstřík míří na A, A deal uložením pustí, B si ho vezme (správně projde), ale rejstřík dál
  míří na A — C si ho pak vezme taky.
- **Návrh opravy:** uložení, které nově nese deal a projde kontrolou, si záznam `deal:<id>` → soubor samo zapíše
  (ve výhradním úseku; zastaralý záznam přepíše). Pak druhá kalkulace narazí na 409 bez ohledu na to, jak první
  k dealu přišla. Alternativa: `pdDealId` do záznamu rejstříku zakázek a hledat tam. Test: scénář výše → druhé
  uložení 409 `dealObsazeny`.

### M2 — STŘEDNÍ až NÍZKÁ — kalkulaci TEST jde na ostrém webu přepsat bez přečtení

- **Místo:** `netlify/functions/zakazky.mjs` POST (filtr #868 je jen v GET).
- **Scénář (ověřeno):** obchodník pošle uložení s číslem `TEST-OPR-CN-1001` bez razítka. Odpověď 409 „stejné číslo
  už používá…“ vrátí `naDisku` — to je přesně uložené razítko — a jméno i e-mail toho, kdo ukládal. Druhé uložení
  s tímto razítkem projde 200 a kalkulaci TEST přepíše (název akce i varianty). Ostrých dat se to netýká.
- **Návrh opravy:** na ostrém webu ne-administrátorovi odmítnout i zápis do kalkulace TEST (uložená nebo příchozí
  nese číslo TEST-…) → 403 `testJenAdmin`, dřív než odpověď o kolizi. Test: oba kroky → 403, uložená verze beze změny.

### M3 — NÍZKÁ — vedoucí se ke kalkulaci TEST dostane přes náhled navázání

- **Místo:** `netlify/functions/pd_vazba.mjs` (`navazat-nahled`, stejně další akce nad `soubor`).
- **Scénář (ověřeno):** vedoucí na ostrém webu pošle náhled navázání pro soubor kalkulace TEST → 200 s údaji dealu
  a kalkulace; obchodník 403 (není autor). Vedoucí tak může nad neviditelnou kalkulací i navazovat.
- Z kódu (sondou neověřeno): seznam „Pipedrive – nepřeneseno“ a jeho zrcadla v připomínkách ukážou vedoucímu
  i autorovi číslo kalkulace TEST, pokud u ní záznam vznikne.
- **Návrh opravy:** stejnou podmínku `cdTestViditelne` dát do společného místa, kde funkce Pipedrive čtou zakázku
  podle `soubor`, a do výpisu `/api/pd/neprenes`.

### M4 — K ROZHODNUTÍ — přečíslování kalkulace s dealem teď končí 409 pro všechny role

- Je to záměr dávky (text hlášky radí vrátit číslo nebo zrušit vazbu). Důsledek: kalkulaci se starým ručním číslem,
  navázanou na deal, už nepřečísluje ani administrátor, dokud vazbu nezruší; po zrušení a novém navázání zůstane
  v databázi i původní soubor. Doporučuji potvrdit u J. V. a napsat to do příručky.

## Otázky pro J. V. (přes koordinaci)

1. **M4:** přečíslování navázané kalkulace jen přes zrušení vazby — ponechat? Doporučuji ano.
2. **#868:** vlastník dealu TEST je autorem kalkulace TEST, ale na ostrém webu ji neotevře (odkaz z dealu vrátí 403).
   Odpovídá to rozhodnutí z 3. 12.? Doporučuji ponechat a doplnit do meze „co nehlídá / komu se nezobrazí“.

---

## DOREVIZE (4. 12. 2026) — rozdíl `28d0b17c..3862c1bb`, commit 8146c19

### Verdikt: SLOUČIT

Revidoval jsem jen commit oprav (sloučenou integraci v4.12.1 ne). Sondy proti simulátoru. Opakované kolo dávky
v době dorevize ještě běželo; sám jsem pustil dotčené sady: `test_868` 35/0, `test_nav_bc` 149/0,
`test_vsd_pd_poznamka` 57/0, `test_pn_neprenes` 70/0, `test_665_vypracoval` 6/0, `test_vz_t1_server` 17/0.

- **M2 opraveno (ověřeno).** Obchodník i vedoucí: uložení do kalkulace TEST bez razítka i se správným razítkem → 403
  `testJenAdmin`, odpověď nenese razítko ani e-mail; číslo s mezerami i nová kalkulace TEST → 403; uložená verze beze
  změny. Administrátor uloží (200), ostrá kalkulace obchodníka se ukládá dál (200).
- **M3 opraveno (ověřeno).** Vedoucí nad kalkulací TEST: `pd_stav`, `pd_vazba` (náhled navázání i zrušení),
  `pd_odeslani`, `pd_prodej`, `pd_organizace`, zrušení v `pd_neprenes` → vždy 403 `testJenAdmin`; administrátor
  projde k vlastní logice funkce. Nad ostrou kalkulací vedoucí pracuje dál (náhled navázání 200).
- **M4** je v příručce a v mezi.
- **M1 — souhlasím s neprovedením.** Dvě kalkulace s vazbou na jednom dealu jsou podporovaný stav
  (`test_vsd_pd_poznamka` oddíl 10: „dvě zakázky s vazbou na dealu = dvě poznámky se svou značkou“, rozhodnutí
  #115-1 varianta B). Plošný zápis rejstříku při uložení by ho zakázal. #866 tak chrání přesně to, co má: deal,
  který drží kalkulace navázaná webhookem nebo „Navázat na deal“. Mez to v „co nehlídá“ říká výslovně. Plošný
  zákaz je rozhodnutí J. V., ne oprava dávky.

### Zbylé poznámky (neblokují)

- **D1 — NÍZKÁ (z kódu):** `/api/schvalovani` čte všechny zakázky a žádosti o slevu vypíše každému přihlášenému
  i s číslem a souborem — kalkulace TEST s čekající žádostí se tam ne-administrátorovi na ostrém webu ukáže.
  Doplnit `cdTestSkryto` do smyčky, nebo zapsat do „co nehlídá“.
- **D2 — UPOZORNĚNÍ PRO KOORDINACI:** za TEST se bere každé číslo, které po odstranění mezer začíná `TEST-`
  (i „TEST - 2026 - …“). Ostrá kalkulace s takovým číslem, pokud na ostrém webu existuje, zmizí svému autorovi
  z přehledu a nepůjde mu uložit. Před nasazením do main stojí za to projít rejstřík ostrého webu (jen čtení).
