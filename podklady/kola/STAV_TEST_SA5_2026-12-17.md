# STAV — #924 SA5 bezpečnostní a funkční test (17. 12. 2026)

## 1 · Hlavička

- **Test:** testengscalc `/api/zdravi` = 17.12.2, větev `test` 5e150d6 (#916 SoD PROJ v6 = v17.12.1, #923 Nastavení + Controlling pro vedoucího = v17.12.2).
- **Main:** engscalc `/api/zdravi` = 16.12.2 (e6ac10c) — jen čteno.
- **Kdo:** vlákno #924 SA5 (pokyn J. V. 17. 12. „rozběhni bezpečnostní a funkční test aplikace a udělej z něj přehledný vizuální výstup“).
- **Rozdělení s kolem 83:** Actions „Testy“ (hodiny, mutace jádra 2/2, serveru 8/8), porovnání sestavení main × test a přepočet ostrých zakázek dělá vlákno kola před main (STAV_KOLO83). Tady audit a zkoušky na testu.
- **Účty:** KNG_TEST_* (Administrátor), KNG_TEST_OBCHODNIK_* (Obchodník). Pipedrive: žádný deal, zápisy na `/api/pd/*` harness blokoval. Kalkulace jen `TEST-2026-OPR-CN-SA5-900…905`.
- **Report:** artefakt „Bezpečnostní a funkční test v17.12.2“, kopie `/mnt/project-files/k924/REPORT_924_SA5_bezpecnost_funkce_2026-12-17.html`.

## 2 · Výsledky

| Bod | Výsledek | Poznámka |
|---|---|---|
| Funkční cesta na testu (6 kalkulací) | OK | OCK cz ×2, PROJ cz ×2, PROJ en, OCK en: uložení online → nabídka Word → SoD Word → zámek; server: zámek ano, 2 tisky u každé; 0 chyb stránky |
| Nastavení #923 v prohlížeči | OK | levý panel s 5 skupinami, Controlling ve skupině Napojení a data |
| Anonym, 15 cest API | OK | vše 401 |
| Obchodník | OK | controlling, export, uživatelé, analytika, záloha 403; DELETE cizí 403; GET cizí zakázky bez `pdDealNazev` (#907) |
| Administrátor | OK | controlling + protokol exportů 200; export z cizího původu 403 |
| Hlavičky | OK s výhradou | CSP, HSTS preload, XFO DENY, nosniff, Referrer-Policy, Permissions-Policy; chybí COOP/CORP (B277, #926) |
| PoC 20. 11. + 16. 12. (30 s výsledkem) | beze změny | A1 (#907) ODOLNÉ; ODOLNÉ 22, ZRANITELNÉ 8 = jen známé meze (B195, B241, B253–255, B257, B264, B267, B273, B279) |
| PoC B1 (nový) | NÁLEZ | `podklady/audit_2026-12-17/poc_B1_export_test_vedouci.mjs` ZRANITELNÉ → #925 |
| Statika | OK | `test_escape` 42/0, `kontrola_udaju` čistá, innerHTML 93 = main, eval/new Function 0 |
| Brzda přihlášení | NEOVĚŘENO z cloudu | serverová brzda na e-mail: 10× 401, pak 429; brzda Netlify na adresu z cloudu ověřit nejde (proxy), ověřena 16. 12. z Actions (#172) |
| Porovnání main × test 5e150d6 | SHODA (kolo 83) | 1103/1103 (fuzz 1000) + webhook; 83 ostrých zakázek / 118 variant: ceny shodné, 5 textových rozdílů záměrných (#921 ×2, #902 ×3 → #927) |
| Actions „Testy“ #248 (50013504036) | ZELENÉ (kolo 83) | sady 657/0/6 přeskočeno, prohlížeč 116/0/5, hodiny 538/0, mutace jádra 1833/1833, serveru 2547/2547 |

## 3 · Nálezy

- **#925 (K83-N1, nízká, dopad na cenu ne):** `netlify/functions/controlling_export.mjs` nefiltruje kalkulace TEST (#868). Od #923 export smí vedoucí; na ostrém webu tak vyveze zamčenou kalkulaci TEST, kterou mu rejstřík skrývá. Kroky: PoC B1 (ostré prostředí, vedoucí, zamčené 0801 a TEST-…-0802, export říjen pd=vse) → export obsahuje obě, rejstřík jen 0801. Mělo být: jen 0801. Návrh: `cdTestViditelne(relace.role, testWeb)` + vynechat `cdRejstrikTest`/`cdZakazkaTest`; test s pojistkou v `test_controlling.mjs`.
- **#926 (K83-I1, informativní):** hlavička controlling_export „JEN ADMINISTRÁTOR“ zastaralá; `cas/<číslo>` analytiky nese e-maily účtů (#922) bez retence; COOP/CORP chybí; brzda Netlify z cloudu neověřitelná.
- **Regrese #905:** #907 OPRAVENO v16.12.6 (PoC A1 ODOLNÉ, živě bez `pdDealNazev`); #908 OPRAVENO v16.12.6 (`volby.cizi`, čtení kódu); #909, #910 (Node 22.23.2, vyšlo 22.24.0), #911 trvají.
- Kritické 0, vysoké 0.

## 4 · Úkoly a úklid

- Na testu nezůstalo nic: 6× DELETE 200, rejstřík SA5 = 0, GET → 404. Fiktivní e-maily `neexistuje-sa5…@priklad.cz` jen v počítadle pokusů přihlášení (vyprší samo).
- Čeká: koordinace — #925 a #926 do dávky drobností; J. V. — #910 Node, #926 retence, #909.
