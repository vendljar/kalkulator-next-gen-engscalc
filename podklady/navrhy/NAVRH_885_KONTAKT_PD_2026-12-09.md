# Návrh #885 KO885 — změněná kontaktní osoba zákazníka → Pipedrive (9. 12. 2026)

Podnět J. V. 9. 12. 2026: „U zákazníka např. Schindler může nastat situace, že obchodník
v kalkulačním programu změní kontaktní osobu. Pak by asi bylo dobré mít možnost ji přidat
do Pipedrive. Navrhni, jak by to mohlo fungovat.“ Jen návrh, žádný kód.
Navazuje na #849 ZK849 (větev `claude/project-thread-e1ur94`, `NAVRH_849_2026-12-08.md`, mez B288).

## Jak to je dnes

- Nová kalkulace z dealu převezme z hlavní osoby dealu jen **jméno** do pole „Kontaktní osoba“
  (#729); krycí list z něj předvyplní „Jméno a příjmení kontaktu“, e-mail a telefon kontaktu
  a tři zástupce (smluvní, obchodní, technický) vyplňuje obchodník.
- Při odeslání nabídky (tisk CN) kalkulátor zapíše do dealu kontakty smluvní / obchodní /
  technický **jen do prázdných polí** a jen osobu, kterou v Pipedrive **najde podle e-mailu**
  (PD2 #782). Nenajde-li ji, řádek náhledu řekne „osoba s tímto e-mailem v Pipedrive není
  (kalkulátor osoby nezakládá)“. Pole „Kontakt zákazníka“ (jméno, e-mail, telefon) se do
  Pipedrive nezapisuje vůbec.
- Hlavní osobu dealu kalkulátor mění jen při prodeji **jinému** zákazníkovi (B287).
- #849 zakládá organizaci a osoby jen **dalšímu** zákazníkovi; zákazníka dealu (řídícího)
  výslovně nezakládá — to je přesně případ Schindleru.

Výsledek: když obchodník u Schindleru přepíše kontakt na nového člověka, Pipedrive se to
nedozví a obchodník ho musí založit ručně.

## Návrh — jak by to vypadalo pro obchodníka

1. **Kdy se objeví.** (a) V dialogu odeslání nabídky do Pipedrive, když některá osoba
   krycího listu (kontakt nebo zástupce) s e-mailem v Pipedrive chybí nebo není osobou dealu;
   (b) kdykoli tlačítkem **„Kontakty do Pipedrive“** v krycím listu, pokud je zakázka
   navázaná na deal. Samo se nespouští nikdy, z webhooku taky ne.
2. **Náhled.** Tabulka osob krycího listu: role, jméno, „v Pipedrive“ (nalezena u organizace
   dealu / nalezena jinde / chybí) a navržená akce. Nic se nezapíše bez tlačítka
   **Potvrdit a zapsat do Pipedrive** (s otiskem náhledu jako u #849).
3. **Hledání proti duplicitám.** Osoba podle e-mailu: jedna → použije se beze změny (patří-li
   jiné firmě, upozorní); víc → nic a věta. Navíc proti #849: u organizace dealu stejné
   **jméno** s jiným nebo žádným e-mailem → náhled ukáže „Možná už v Pipedrive je“ a obchodník
   vybere *použít existující* nebo *založit novou*. Existující osoby se nikdy nemění ani nemažou.
4. **Co se založí.** Chybějící osoba vznikne **pod organizací dealu** (organizace se tu
   nezakládá ani nemění), vlastník = vlastník dealu, e-mail povinný, telefon když je. Bez
   e-mailu nebo jména se nezakládá (věta „doplňte e-mail“).
5. **Co s dealem a původní osobou** — k rozhodnutí J. V. (karta). Doporučení: nová osoba se
   přidá jako **účastník dealu** a hlavní osoba zůstane; v náhledu je zaškrtávátko
   „nastavit jako hlavní kontaktní osobu dealu“ (výchozí vypnuto). Původní osoba se nikdy
   nemaže, zůstává u organizace (případně jako účastník dealu).
   Pojistka: hlavní osobu jde vyměnit jen za osobu s e-mailem **i telefonem** — jinak by
   automatizace „Povinný kontakt v5“ vrátila fázi dealu na Zkontaktováno (ověřeno 1. 12.).
6. **Pole kontaktů dealu** (smluvní / obchodní / technický): zůstává pravidlo PD2 „jen do
   prázdného“; nově založená osoba se do prázdného pole zapíše hned. Vyplněné pole s jinou
   osobou náhled ukáže jako „v dealu je X, v KL Y“ a přepíše ho jen zaškrtnutí u řádku.
7. **Kdo smí potvrdit** — k rozhodnutí J. V. (karta), sladit s #849 P11. Doporučení:
   autor zakázky, kdo nabídku odeslal, vedoucí obchodu a administrátor; k tomu právo
   „Pipedrive: čtení a zápis do vlastních obchodních případů“.
8. **Stav dealu.** Ztracený / smazaný → nic. Vyhraný → jen založit a přidat účastníka,
   hlavní osobu mění jen zápis prodeje (B287).
9. **Stopa.** V protokolu zakázky role a id osob Pipedrive (bez e-mailů a telefonů);
   neúspěch = PN „Pipedrive – nepřeneseno“ (druh `zakaznik`) jako u #849.

## Technika (pro dávku po #849)

- Rozšíření `netlify/lib/pd_zakaznik.mjs` (#849) o režim **řídící zákazník** (dnes věta
  `ridici`): organizace = organizace dealu, role a stropy stejné (náhled 30/h na uživatele,
  zápis 10/h na deal), zámek dealu, otisk, limit času.
- Nové zápisy: `POST persons` (jen `org_id` organizace dealu), `POST deals/{id}/participants`,
  `PATCH deal person_id` jen při zaškrtnutí. Tvar participants ověřit v simulátoru a na testu
  nad dealem TEST (souhlas J. V. ve vlákně).
- Mez: doplnit B288 (nebo nová mez) o zakládání osob řídícího zákazníka a změnu hlavní osoby.
- Na main nic, dokud nejde zápis do Pipedrive (#730); na testu jen dealy TEST.
- Odhad: M (1–2 dny) po sloučení #849.

## Rozhodnutí J. V. (karty ve vlákně 9. 12. 2026)

1. Co s dealem: **účastník dealu + volitelně hlavní osoba zaškrtnutím** (bod 5).
2. Kdo potvrzuje: **jako #849 P11** — autor zakázky, kdo nabídku odeslal, vedoucí obchodu,
   administrátor (bod 7).
