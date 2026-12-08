# Úprava šablony CN v19 → v20 pro dávku NZ (#869, bod 3) — CZ + EN + DE + FR (3. 12. 2026)

Datový úkol **jen na testu** (J. V. nebo jmenovaný kolega; CLAUDE.md „Kdo rozhoduje"). Hotovo ověří koordinace.
Šablona se nahrává pod **novým jménem souboru** `…_v20` (pravidlo J. V. 30. 11. 2026). Firemní šablony v repozitáři
nejsou. Aplikace s dávkou NZ funguje se **starou v19 beze změny** (záruka zůstane samostatný řádek „Záruka:
60 měsíců" za kapitolou V., Předání díla VI.) i s **novou v20** — pozná ji podle symbolu `{{NAB_ZARUKA_KAP}}`.
Online tisk (Kompletní náhled a tisk, Kompletní náhled podkladů) má kapitolu VI. ZÁRUKA hned, bez šablony.

## 1. Co se mění (a co ne)

| | v19 dnes | v20 |
|---|---|---|
| záruka | odstavec `{{NAB_ZARUKA}}` za kapitolou V. („Záruka: 60 měsíců") | **kapitola „VI. ZÁRUKA:"** s textem „Záruka na dílo: 60 měsíců od předání a převzetí díla." |
| Předání díla | nadpis „VI. PŘEDÁNÍ DÍLA:" | nadpis „`{{NAB_CISLO_PREDANI}}` PŘEDÁNÍ DÍLA:" → aplikace dosadí **VII.** (bez záruky VI.) |
| blok v19 `{{NAB_ZARUKA_ZAC}}…{{NAB_ZARUKA_KON}}` | je | **nechat beze změny** — dotisk nabídky odeslané před NZ ho potřebuje; u nové nabídky zmizí sám |

Symboly, které v20 **přibývají**: `NAB_ZARUKA_KAP`, `NAB_CISLO_PREDANI`, `KAP_ZARUKA_ZAC`, `KAP_ZARUKA_KON` (4).
Ubývá: nic. Počet měsíců bere aplikace z krycího listu („Doba trvání záruky (měsíců)", PODM_ZARUKA_MESICU).

## 2. Postup ve Wordu (každý jazyk zvlášť)

Vstup: zveřejněné v19 ze serveru testu (Nastavení → Šablony → Šablona cenové nabídky OCK (CN) → stáhnout CZ, EN, DE, FR).

**a) Nová kapitola VI. ZÁRUKA.** Za odstavec `{{NAB_ZARUKA_KON}}` (konec bloku v19) a před `{{KAP_VI_ZAC}}`
vložit tyto **samostatné** odstavce (každá značka sama v odstavci, bez mezer navíc):

```
{{KAP_ZARUKA_ZAC}}
VI. ZÁRUKA:                     ← nadpis: zkopírovat formát nadpisu „V. TERMÍNY REALIZACE:" (štětec Formát)
{{NAB_ZARUKA_KAP}}              ← text: formát jako řádky kapitoly V. (stejný rámeček / tabulka, jen bez číslování)
{{KAP_ZARUKA_KON}}
```

Nadpis v jazycích: EN „VI. WARRANTY“, DE „VI. GEWÄHRLEISTUNG“, FR „VI. GARANTIE“ — dvojtečku (a u VII.) psát **stejně jako u ostatních nadpisů kapitol v téže šabloně** (online tisk EN/DE/FR ji nemá, česky ano). Text dosadí aplikace:
EN „Warranty on the work: 60 months from the handover and acceptance of the work.", DE „Gewährleistung für das
Werk: 60 Monate ab Übergabe und Abnahme des Werks.", FR „Garantie de l’ouvrage : 60 mois à compter de la remise
et de la réception de l’ouvrage." (znění reviduje poradce). Prázdná záruka → blok zmizí i s nadpisem.

**b) Přečíslování Předání díla.** V nadpisu „VI. PŘEDÁNÍ DÍLA:" nahradit **jen číslo** „VI." symbolem:
`{{NAB_CISLO_PREDANI}} PŘEDÁNÍ DÍLA:` (EN `{{NAB_CISLO_PREDANI}} HANDOVER OF COMPLETE INSTALLATION:`, DE
`{{NAB_CISLO_PREDANI}} ÜBERGABE DER KOMPLETTEN INSTALLATION:`, FR `{{NAB_CISLO_PREDANI}} REMISE DE L’OUVRAGE :`).
Formát nadpisu ponechat. Značky `{{KAP_VI_ZAC}}`/`{{KAP_VI_KON}}` se nepřejmenovávají (jsou vnitřní).

Symboly psát **jedním tahem** (Word je nesmí rozdělit kontrolou pravopisu — průvodce šablon je pak nevidí).
Doložky a ostatní kapitoly beze změny (nemají číslo).

## 3. Nahrání na test a kontrola

1. Uložit jako `Sablona_NABIDKA_CN_v20.docx` (+ `_EN`, `_DE`, `_FR`).
2. Nastavení → Šablony → CN → „Nahrát novou českou verzi…" → v20. Průvodce: proti v19 **přibyly 4**
   (`NAB_ZARUKA_KAP`, `NAB_CISLO_PREDANI`, `KAP_ZARUKA_ZAC`, `KAP_ZARUKA_KON`), **ubylo 0**, jazyk čeština, bez vad.
   Jinak nezveřejňovat (nejčastěji rozdělený symbol nebo smazaný blok v19).
3. Jazykové verze nahrát a zveřejnit; tabulka šablon: CN v20 a EN/DE/FR „✓ z v20".
4. Zkouška (testovací sezení), nová nabídka OCK → Word CZ a EN:
   - za kapitolou V. **kapitola „VI. ZÁRUKA:"** s větou „Záruka na dílo: 60 měsíců od předání a převzetí díla.";
     v kapitole V. ani pod ní **žádné** „Záruka: 60 měsíců";
   - nadpis **„VII. PŘEDÁNÍ DÍLA:"**;
   - krycí list → do pole záruky **mezera** (smazané pole se znovu vyplní 60 měsíci z Firmy — záruka vždy, J. V. 8. 12.)
     → kapitola VI. zmizí a Předání díla je **„VI."**;
   - dotisk nabídky odeslané **před NZ** (i s v20): „Záruka: 60 měsíců" jako dřív, bez kapitoly, „VI. PŘEDÁNÍ DÍLA:".
5. Na main až s verzí aplikace s dávkou NZ (pokyn J. V.); v19 na main zůstává funkční, dokud v20 nenahraje.

## 4. Proč bez regrese

Kapitolu a VII. dostane jen šablona se symbolem `{{NAB_ZARUKA_KAP}}` a nabídka neodeslaná nebo odeslaná
po NZ (značka `nzTisk` ve snímku podmínek). Šablona v19 a starší dostane záruku jako dosud; nabídka odeslaná
před NZ má `NAB_ZARUKA_KAP` prázdný (blok zmizí), `NAB_CISLO_PREDANI` = „VI." a záruku podle v19 / kapitoly V.
Testy: `src/test_nz_nabidka.js` (syntetická šablona v18, v19, v20; CZ, EN; prázdná záruka; dotisk).
