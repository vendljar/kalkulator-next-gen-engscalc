/* VÝROBA ŠABLON NABÍDEK CN v13 A PROJ v3 I S JAZYKOVÝMI MUTACEMI
 * (rozhodnutí J. V. 29. 9. 2026 k rozboru D kola 16:
 *  P8 „var A", P10.4 „použij nové ale bez DPH", „když budeš tvořit nové
 *  šablony, vytvoř i jejich jazykové mutace").
 *
 * Šablony v repozitáři nejsou (firemní texty) — skript si vezme dodané
 * verze ze složky podkladů a nové uloží vedle nich (nebo do zadané složky):
 *
 *   node nastroje/vyrob_sablony.js <složka podkladů> [výstupní složka]
 *   KNG_PODKLADY=<složka> node nastroje/vyrob_sablony.js
 *
 * Vstup:  Sablona_NABIDKA_CN_v12.docx, Sablona_NABIDKA_PROJ.docx (PROJ v2)
 * Výstup: Sablona_NABIDKA_CN_v13.docx + _EN/_DE/_FR,
 *         Sablona_NABIDKA_PROJ_v3.docx + _EN/_DE/_FR
 *
 * CN v13  = v12 + značky kapitol {{KAP_IV_ZAC}} … {{KAP_DOLOZKY_KON}}
 *           (prázdná kapitola zmizí i s nadpisem — odstranPrazdneBloky)
 *           + věty o dílčích daňových dokladech „(bez DPH)" místo „(+ DPH)".
 * PROJ v3 = v2 + rekapitulace před „Vypracoval" (cena před slevou, sleva,
 *           CELKEM bez DPH; řádky slevy bez slevy zmizí) a blok vlastních
 *           položek {{PROJ_POLOZKY_NAVIC}} (zmizí, když žádné nejsou).
 *
 * PROJ v4 (etapa B plánu plateb, 30. 9. 2026) — samostatný režim:
 *   node nastroje/vyrob_sablony.js --proj-v4 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_NABIDKA_PROJ.docx (PROJ v3 — s rekapitulací slevy)
 * Výstup: Sablona_NABIDKA_PROJ_v4.docx + _EN/_DE/_FR
 * PROJ v4 = v3, v níž pevné bloky „PLATEBNÍ PODMÍNKY ZAMĚŘENÍ" … „…KOLAUDAČNÍHO
 *           ŘÍZENÍ" nahradí blok za každou činnost plánu plateb: značky
 *           {{PLATBY_<X>_ZAC}}/{{PLATBY_<X>_KON}}, nadpis a {{PROJ_PLATBY_<X>}}
 *           (řádky „Platba … – N % z nabídkové ceny za …"); nenabízená činnost
 *           zmizí i s nadpisem. Blok autorského dozoru zůstává.
 *           + CENA GEODETICKÉHO ZAMĚŘENÍ (K18-N92, 30. 9. 2026): v3 měla jen
 *           seznam „Provedení zaměření geodetem / Zpracování geometrického
 *           plánu" bez ceny, a tak Word nesečetl činnosti do CELKEM. Pod seznam
 *           přijde cenová tabulka ve stavbě ostatních (vzor = tabulka ceny IČ)
 *           se symbolem {{PROJ_CENA_GEODET_BLOK}} mezi značkami
 *           {{CENA_GEODET_ZAC}}/{{CENA_GEODET_KON}}: nenabízené geodetické
 *           zaměření cenu nemá a blok zmizí (seznam zůstává jako dosud).
 *
 * PROJ v5 (autorský dozor jen když se nabízí, rozhodnutí J. V. 14. 10. 2026):
 *   node nastroje/vyrob_sablony.js --proj-v5 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_NABIDKA_PROJ_v4.docx
 * Výstup: Sablona_NABIDKA_PROJ_v5.docx + _EN/_DE/_FR
 * PROJ v5 = v4, v níž blok autorského dozoru (mezera, tabulka „AUTORSKÝ
 *           DOZOR (AD):", mezera, tabulka měsíční sazby a věta o sazbě) stojí
 *           mezi {{BLOK_AD_ZAC}}/{{BLOK_AD_KON}} se symbolem
 *           {{PROJ_CENA_AD_BLOK}} místo {{PROJ_CENA_AD}} a tabulka „PLATEBNÍ
 *           PODMÍNKY AUTORSKÉHO DOZORU:" mezi {{PLATBY_AD_ZAC}}/{{PLATBY_AD_KON}}
 *           s nadpisem {{PROJ_PLATBY_AD_NADPIS}}. Varianta, která AD nenabízí,
 *           dá oba symboly prázdné a bloky zmizí. Nadpis ROZŠÍŘENÁ NABÍDKA
 *           zůstává — ve Wordu pod ním stojí i geodetické zaměření.
 *
 * PROJ v6 (texty nabídky PROJ z Nastavení → Firma, W1 19. 10. 2026):
 *   node nastroje/vyrob_sablony.js --proj-v6 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_NABIDKA_PROJ_v5.docx
 * Výstup: Sablona_NABIDKA_PROJ_v6.docx + _EN/_DE/_FR
 * PROJ v6 = v5, v níž pevné řádky tabulek CENA NEZAHRNUJE a POŽADOVÁNO OD
 *           INVESTORA nahradí jeden řádek (stavba prvního pevného) se symbolem
 *           {{PROJ_CENA_NEZAHRNUJE}} / {{PROJ_POZADOVANO_OD_INVESTORA}}
 *           a řádky TERMÍNŮ jeden dvousloupcový řádek {{PROJ_TERMINY_CINNOST}}
 *           | {{PROJ_TERMINY_TERMIN}}; aplikace řádek zopakuje za každou
 *           odrážku / nabízenou činnost (docxgen rozvinRadkyZaRadek). Každá
 *           tabulka stojí mezi {{BLOK_<X>_ZAC}}/{{BLOK_<X>_KON}} (poznámky pod
 *           termíny patří do bloku termínů). Za termíny přibude blok DOLOŽKY
 *           (tabulka ve stavbě CENA NEZAHRNUJE, {{PROJ_DOLOZKY}}) — zmizí,
 *           když jsou doložky PROJ vypnuté nebo prázdné (odstranPrazdneBloky).
 *           Nadpisy tabulek zůstávají z v5.
 *
 * PROJ v7 (úvod DPZ bez studie, D1 20. 10. 2026, postřeh obchodníka):
 *   node nastroje/vyrob_sablony.js --proj-v7 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_NABIDKA_PROJ_v6.docx
 * Výstup: Sablona_NABIDKA_PROJ_v7.docx + _EN/_DE/_FR
 * PROJ v7 = v6, v níž odstavec úvodu DPZ „Dokumentace pro povolení záměru
 *           (DPZ) navazuje na vzájemně odsouhlasenou STUDII PROVEDITELNOSTI.
 *           Ta rozpracovává … obsahuje tyto části:" nese jen {{PROJ_DPZ_UVOD}}
 *           (písmo a odstavec zůstávají). Aplikace dosadí větu v jazyce
 *           dokumentu: se studií v nabídce s navázáním, bez ní bez navázání.
 *           + rozhodnutí J. V. 20. 10. 2026 (Q1–Q3): titul „STUDIE
 *           PROVEDITELNOSTI" → {{PROJ_TITUL_STUDIE}}, „Navazující PROJEKTOVÉ
 *           a INŽENÝRSKÉ ČINNOSTI" → {{PROJ_TITUL_CINNOSTI}}; hvězdička
 *           u nadpisu ceny DPZ → {{PROJ_DPZ_HVEZDICKA_ZNACKA}} a poznámka
 *           „* Cena je platná…" → {{PROJ_DPZ_HVEZDICKA}} v bloku
 *           BLOK_DPZ_HVEZDICKA; bloky bez symbolu BLOK_STUDIE_ROZSAH (tabulka
 *           ST), BLOK_STUDIE_CENA (nadpis a tabulka cen SP) a BLOK_STUDIE_POZN
 *           (poznámka o studii) — zmizí, když je aplikace dá do blokyPryc.
 *
 * PROJ v8 (cestovné u akce mimo Prahu, D2 20. 10. 2026): --proj-v8, viz projV8.
 *
 * PROJ v9 (DALŠÍ UJEDNÁNÍ, PG #3 19. 11. 2026):
 *   node nastroje/vyrob_sablony.js --proj-v9 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_NABIDKA_PROJ_v8.docx (+ _EN/_DE/_FR)
 * Výstup: Sablona_NABIDKA_PROJ_v9.docx + _EN/_DE/_FR
 * PROJ v9 = v8 + za termíny blok DALŠÍ UJEDNÁNÍ (tabulka ve stavbě termínů,
 *           {{PROJ_DALSI_UJEDNANI_NAZEV}} | {{PROJ_DALSI_UJEDNANI_TEXT}}), viz projV9.
 *
 * CN v18 (číslo stránky, PG #4 19. 11. 2026):
 *   node nastroje/vyrob_sablony.js --cn-v18 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_NABIDKA_CN_v17.docx (+ _EN/_DE/_FR)
 * Výstup: Sablona_NABIDKA_CN_v18.docx (+ _EN/_DE/_FR) — pevná „1" v textovém
 *           poli záhlaví → pole PAGE, viz cnV18; v EN/DE/FR navíc popisky
 *           „IČ:" a „Tel.:" v bloku Kancelář ze slovníku (SB, viz cnV18Kancelar).
 *
 * CN v14 (etapa A platebních podmínek OCK, 30. 9. 2026) — samostatný režim:
 *   node nastroje/vyrob_sablony.js --cn-v14 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_NABIDKA_CN_v13.docx
 * Výstup: Sablona_NABIDKA_CN_v14.docx + _EN/_DE/_FR
 * CN v14 = v13, v níž tabulku kapitoly III. s pevnými větami o třech dílčích
 *           dokladech nahradí dvě tabulky ve značkách bloků: splátky
 *           ({{PLATBY_SPLATKY_ZAC/_KON}}, hlavička z v13 a jeden řádek
 *           s odrážkou a {{PODM_PLATEBNI_KALENDAR}} — aplikace ho zopakuje za
 *           každou větu) a měsíční fakturace ({{PLATBY_MESICNE_ZAC/_KON}},
 *           „Způsob fakturace:" a {{PODM_FAKTURACE_MESICNE}}). Nepotřebná
 *           tabulka zmizí; „Bez zálohy" dá dvě věty správně očíslované (D1),
 *           měsíční fakturace jednu schválenou větu (D2).
 *
 * CN v15 (12. 10. 2026, pokyn J. V. „připrav mi šablony v15") — samostatný režim:
 *   node nastroje/vyrob_sablony.js --cn-v15 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_NABIDKA_CN_v14.docx
 * Výstup: Sablona_NABIDKA_CN_v15.docx + _EN/_DE/_FR
 * CN v15 = v14 + pod řádkem „USAZENÍ OCK – BOČNÍ STĚNY" dva řádky téže stavby
 *           „USAZENÍ OCK – LEVÁ BOČNÍ STĚNA" {{TS_USAZENI_LEVA}} a „… PRAVÁ
 *           BOČNÍ STĚNA" {{TS_USAZENI_PRAVA}} (#396). Řádek bez volby zmizí
 *           (odstranPrazdneTsRadky); s v15 aplikace levou a pravou stěnu do
 *           řádku „boční stěny" neslučuje.
 *
 * CN v16 (#560, sekce MŮSTKY — rozhodnutí J. V. 4. 11. 2026, A-Q8/9) — samostatný režim:
 *   node nastroje/vyrob_sablony.js --cn-v16 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_NABIDKA_CN_v15.docx
 * Výstup: Sablona_NABIDKA_CN_v16.docx + _EN/_DE/_FR
 * CN v16 = v15 + za řádkem {{TS_SOKL}} (poslední řádek DOPLŇKOVÝCH KONSTRUKCÍ)
 *           pruh „MŮSTKY MEZI BUDOVOU A OCK" (stavba pruhu DOPLŇKOVÉ KONSTRUKCE)
 *           a pět řádků (stavba řádku soklu): POČET A ROZMĚR {{TS_MUSTKY_ROZMER}},
 *           PODLAHA {{TS_MUSTKY_PODLAHA}}, ZÁBRADLÍ {{TS_MUSTKY_ZABRADLI}},
 *           KOTVENÍ MŮSTKŮ {{TS_MUSTKY_KOTVENI}}, SLOUPY NAVÍC {{TS_MUSTKY_SLOUPY}};
 *           v cenové tabulce části B před „Cena před slevou" dva řádky ve
 *           stavbě řádku VÝTAHOVÁ ŠACHTA — šachta {{CENA_SACHTA_BEZ_DPH}}
 *           a „MŮSTKY MEZI BUDOVOU A OCK" {{CENA_MUSTKY_BEZ_DPH}} (obojí před
 *           slevou); řádek VÝTAHOVÁ ŠACHTA nese {{CENA_BEZ_DPH_SACHTA}} a pod
 *           ním přibude „CENA CELKEM" {{CENA_BEZ_DPH_CELKEM}}. Aplikace plní
 *           vždy jen jednu sadu: bez můstků (nebo mimo skladebný model) zmizí
 *           sekce i nové řádky a dokument je stejný jako z v15; s můstky
 *           zmizí spodní řádek VÝTAHOVÁ ŠACHTA (docxgen DOCX_CENA_CASTI).
 *
 * CN v17 (VS-E4 #570, víc šachet v jedné nabídce — R4, R12, R14, R15) — samostatný režim:
 *   node nastroje/vyrob_sablony.js --cn-v17 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_NABIDKA_CN_v16.docx
 * Výstup: Sablona_NABIDKA_CN_v17.docx + _EN/_DE/_FR
 * CN v17 = v16 + dvě smyčky šachet {#sachty} … {/sachty} (docxgen docxSmyckaSachet;
 *           značky stojí ve vlastních řádcích a do dokumentu se nikdy nedostanou):
 *           – technická část: před pruh ZÁKLADNÍ PARAMETRY ŠACHTY řádek {#sachty}
 *             a nadpis šachty {{SACHTA_TS_NAZEV}} (stavba pruhu), za řádek
 *             {{TS_MUSTKY_SLOUPY}} řádek {/sachty} — sekce ZÁKLADNÍ PARAMETRY …
 *             MŮSTKY se zopakují za každou šachtu s jejími hodnotami;
 *           – obchodní část: před řádek {{CENA_SACHTA_BEZ_DPH}} řádek šachty
 *             (stavba řádku VÝTAHOVÁ ŠACHTA) {{SACHTA_NAZEV}} / {{SACHTA_POPIS}}
 *             | {{SACHTA_CENA_BEZ_DPH}} mezi řádky {#sachty} a {/sachty};
 *           – řádek CENA CELKEM dostane pod popis odstavec {{SACHTY_CELKEM_POPIS}}
 *             („šachet celkem: N ks").
 *           Jedna šachta: nadpis šachty, řádek šachty i odstavec počtu zmizí
 *           a dokument je stejný jako z v16 (test_vs_docx_v17.js). Víc šachet:
 *           řádky VÝTAHOVÁ ŠACHTA a MŮSTKY ze v16 zmizí (prázdné), tabulka =
 *           řádky šachet + (sleva) + CENA CELKEM. Aplikace tiskne víc šachet jen
 *           do šablony, která smyčku má (vsSablonaZabrana).
 *           JAZYKOVÉ v17 (C1 #582, 11. 11. 2026): když ve složce leží zveřejněná
 *           Sablona_NABIDKA_CN_v16_<EN|DE|FR>.docx, v17 toho jazyka vznikne
 *           PŘÍMO z ní (cnV17(xml, L) — kotva pruhu v jazyce souboru, u DE a EN
 *           nejdřív cnUsazeni), takže ručně revidované znění v16 zůstane; text
 *           v17_L bez řádků smyčky se ověří proti v16_L znak po znaku. Bez
 *           souboru v16_L se jazyk jen strojově přeloží z CZ v17 slovníkem
 *           aplikace (záloha, hlasité UPOZORNĚNÍ ve výpisu).
 *
 * CN USAZENÍ (C1 #582, J. V. 11. 11. 2026 B0.3 + doplněk) — samostatný režim:
 *   node nastroje/vyrob_sablony.js --cn-usazeni <složka podkladů> <výstupní složka>
 * Vstup:  Sablona_NABIDKA_CN_v16_DE.docx a _EN.docx (FR se jen přečte a vypíše)
 * Výstup: soubory TÉHOŽ jména do výstupní složky (musí být jiná než vstupní).
 *           Nadpisy řádků {{TS_USAZENI_CELNI|BOCNI|LEVA|PRAVA|ZADNI}} dostanou
 *           jednotné znění ze slovníku aplikace: DE „POSITIONIERUNG DER
 *           SCHACHTKONSTRUKTION – …", EN „SHAFT STRUCTURE POSITION – …"
 *           (cnUsazeni). Tvrdé kontroly (cnUsazeniSoubor): každý řádek právě
 *           jednou s očekávaným starým nebo novým zněním, symboly před = po,
 *           docxXmlVady bez nálezu, ostatní text znak po znaku stejný; jinak
 *           chyba a nic se nezapíše. Druhé spuštění nad opraveným souborem
 *           nic nezmění.
 *
 * SoD PROJ se seznamem plateb (etapa B, 30. 9. 2026) — samostatný režim:
 *   node nastroje/vyrob_sablony.js --sod-proj <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_SOD_PROJEKCE.docx (osm pevných plateb SODP_PLATBA1–8_KC)
 * Výstup: Sablona_SOD_PROJEKCE_v2.docx — osm odstavců „Platba ve výši …"
 *         nahradí jeden odstavec (stejná odrážka a písmo) se symbolem
 *         {{SODP_PLATEBNI_KALENDAR}}; aplikace ho zopakuje za každou platbu.
 *         Věta o prodlení zhotovitele nese pokutu za nedodržení termínu
 *         {{PODM_POKUTA_TERMIN_PROC}} (rozhodnutí J. V. 1. 10. 2026, Q6).
 *         Smlouva je jen česky — jazykové mutace se nevyrábějí.
 *
 * SoD realizace se splátkami z krycího listu (K18-N100, 1. 10. 2026):
 *   node nastroje/vyrob_sablony.js --sod-real <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_SOD_REALIZACE.docx (čtyři pevné splátky SOD_SPLATKA1–4_PROC)
 * Výstup: Sablona_SOD_REALIZACE_v2.docx — čtyři odstavce splátek nahradí
 *         jeden se symbolem {{SOD_PLATEBNI_KALENDAR}} (odstavec za splátku);
 *         věta o prodlení zhotovitele nese pokutu za prodlení dodávky
 *         {{PODM_POKUTA_DODAVKA_PROC}} a pevné datum podkladů dodavatele
 *         výtahu nahradí {{SOD_TERMIN_PODKLADY_VYTAH}} (rozhodnutí J. V.
 *         1. 10. 2026, Q5 a Q6). Jen česky, jako SoD PROJ.
 * Oba režimy vypíšou, co nahradily, a ověří XML a symboly výstupu.
 *
 * SoD PROJ s číslem smlouvy z krycího listu (S9, 15. 10. 2026):
 *   node nastroje/vyrob_sablony.js --sod-proj-cislo <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_SOD_PROJEKCE.docx a/nebo Sablona_SOD_PROJEKCE_v2.docx
 * Výstup: Sablona_SOD_PROJEKCE_v1_cislo.docx (z v1), Sablona_SOD_PROJEKCE_v3.docx
 *         (z v2) — pod nadpisem „SMLOUVA O DÍLO / na zhotovení projektové
 *         dokumentace" řádek „číslo {{SOD_CISLO_SMLOUVY}}" jako u realizace.
 *
 * SoD realizace v3 — režim DPH a skladné (rozhodnutí J. V. 18. 10. 2026):
 *   node nastroje/vyrob_sablony.js --sod-real-v3 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_SOD_REALIZACE_v2.docx
 * Výstup: Sablona_SOD_REALIZACE_v3.docx — v čl. V věta o režimu DPH →
 *         {{SOD_DPH_REZIM}}, tělo odstavce „3." (prohlášení o snížené
 *         sazbě) → {{SOD_DPH_PROHLASENI}} (číslo „3." a tabulátor zůstávají,
 *         ať sedí odkazy na „bod 4"), pevná částka skladného „… Kč" ve větě
 *         o skladovacích poplatcích → {{SOD_SKLADNE}} („/denně" zůstává).
 *         Věty i částku dosazuje aplikace (krycí list OCK „Režim DPH ve
 *         smlouvě", Nastavení → Firma „Skladné"); jazykové verze dělá
 *         nastroje/preklad_sod.js.
 *
 * SoD realizace v4 — objednané příplatky v ceně díla (C6 #447, 21. 10. 2026):
 *   node nastroje/vyrob_sablony.js --sod-real-v4 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_SOD_REALIZACE_v3.docx + _EN/_DE/_FR (nebo slovníky .preklad_<en|de|fr>.json)
 * Výstup: Sablona_SOD_REALIZACE_v4.docx + _EN/_DE/_FR (viz sodRealV4).
 *
 * SoD realizace v5 — víc šachet ve smlouvě (C2 #583, rozhodnutí J. V. 11. 11. 2026):
 *   node nastroje/vyrob_sablony.js --sod-real-v5 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_SOD_REALIZACE_v4.docx + _EN/_DE/_FR (revidovaná jazyková znění)
 * Výstup: Sablona_SOD_REALIZACE_v5.docx + _EN/_DE/_FR (viz sodRealV5) — v4 + dva
 *         samostatné odstavce jen se symbolem {{SACHTY_SOD_PREDMET}} (čl. II)
 *         a {{SACHTY_SOD_ROZPIS}} (čl. V); u jedné šachty zmizí (= v4).
 *
 * SoD realizace v6 — žluté podbarvení symbolů (SL, rozhodnutí J. V. 16. 11. 2026):
 *   node nastroje/vyrob_sablony.js --sod-real-v6 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_SOD_REALIZACE_v5.docx + _EN/_DE/_FR (nebo v4 — v5 se udělá v paměti)
 * Výstup: Sablona_SOD_REALIZACE_v6.docx + _EN/_DE/_FR (viz sodRealV6).
 *
 * SoD PROJ v4 — rozsah díla podle nabídky (#380 Q7, rozhodnutí J. V. 17. 10. 2026):
 *   node nastroje/vyrob_sablony.js --sod-proj-v4 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_SOD_PROJEKCE_v3.docx
 * Výstup: Sablona_SOD_PROJEKCE_v4.docx — věta přílohy č. 1 se symbolem
 *         {{SODP_ROZSAH_DILA}} místo pevného „DPZ+DSP …", činnosti čl. II a III
 *         ve značkách {{CIN_<X>_ZAC}}/{{CIN_<X>_KON}} (nenabízená zmizí),
 *         ověřený odkaz na odstavec v čl. VII. Jen česky — EN/DE/FR přegeneruje
 *         nastroje/preklad_sod.js.
 *
 * Jazykové mutace vyrábí tentýž překlad šablony, jaký používá aplikace
 * v Nastavení → Šablony (docxPrelozSablonu); skript vypíše, co zůstalo
 * česky, a každý soubor ověří (platné XML, symboly shodné s češtinou).
 * Když se vstupní šablona změní tak, že skript nenajde své kotvy
 * (nadpisy kapitol, „Vypracoval:"), skončí chybou — nic nehádá. */
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, '..', 'src');
const nacti = f => { const m = require(path.join(SRC, f)); Object.keys(m).forEach(k => { global[k] = m[k]; }); return m; };
nacti('preklad.js');
const dg = nacti('docxgen.js');
const so = nacti('sablony_online.js');
const { NABIDKA_PROJ_PLATBY, NABIDKA_PROJ_DEF, NABIDKA_PROJ_CENA_SYMBOL } = require(path.join(SRC, 'nabidka_proj.js'));

const REZIM = /^--/.test(process.argv[2] || '') ? process.argv[2] : '';
const REZIM_V4 = REZIM === '--proj-v4', REZIM_SOD = REZIM === '--sod-proj', REZIM_CN14 = REZIM === '--cn-v14';
const REZIM_SOD_REAL = REZIM === '--sod-real';
const REZIM_SOD_CISLO = REZIM === '--sod-proj-cislo';
const REZIM_SOD_REAL3 = REZIM === '--sod-real-v3';
const REZIM_CN15 = REZIM === '--cn-v15';
const REZIM_CN16 = REZIM === '--cn-v16';
const REZIM_CN17 = REZIM === '--cn-v17';
const REZIM_CN_USAZENI = REZIM === '--cn-usazeni';   // C1 #582: nadpisy usazení v jazykové CN v16
const REZIM_V5 = REZIM === '--proj-v5';
const REZIM_V6 = REZIM === '--proj-v6';
const REZIM_V7 = REZIM === '--proj-v7';
const REZIM_SOD_V4 = REZIM === '--sod-proj-v4';
const REZIM_V8 = REZIM === '--proj-v8';   // D2: cestovné u akce mimo Prahu
const REZIM_V9 = REZIM === '--proj-v9';   // PG #3: DALŠÍ UJEDNÁNÍ
const REZIM_V11 = REZIM === '--proj-v11';   // #935 HPR1: hlavička popisek | hodnota, SP, objednatel
const REZIM_CN18 = REZIM === '--cn-v18';   // PG #4: číslo stránky jako pole PAGE
const REZIM_SOD_REAL4 = REZIM === '--sod-real-v4';   // C6 #447: objednané příplatky
const REZIM_SOD_REAL5 = REZIM === '--sod-real-v5';   // C2 #583: víc šachet ve smlouvě
const REZIM_SOD_REAL6 = REZIM === '--sod-real-v6';   // SL: žluté podbarvení symbolů
const ARGY = REZIM ? process.argv.slice(3) : process.argv.slice(2);
const PODKLADY = ARGY[0] || process.env.KNG_PODKLADY;
const VYSTUP = ARGY[1] || PODKLADY;

const JAZYKY = ['en', 'de', 'fr'];
const chyba = t => { throw new Error(t); };
const enc = new TextEncoder(), dec = new TextDecoder();

/* Prvky nejvyšší úrovně těla dokumentu (odstavce a tabulky) s pozicemi. */
function prvkyTela(body) {
  const re = /<(\/?)w:(p|tbl)(?=[\s>/])[^>]*?(\/?)>/g;
  const zas = [], top = [];
  let m;
  while ((m = re.exec(body))) {
    const [cely, konec, tag, samo] = m;
    if (samo === '/') { if (!zas.length) top.push({ tag, zac: m.index, kon: m.index + cely.length }); continue; }
    if (!konec) zas.push({ tag, zac: m.index });
    else { const z = zas.pop(); if (!zas.length) top.push({ tag: z.tag, zac: z.zac, kon: m.index + cely.length }); }
  }
  return top;
}
const textPrvku = xml => (xml.match(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g) || [])
  .map(t => dg.xmlUnesc(t.replace(/^<w:t(?:\s[^>]*)?>/, '').replace(/<\/w:t>$/, ''))).join('').trim();

/* Odstavec se značkou bloku — drobným šedým písmem, ať v šabloně nepřekáží;
 * do dokumentu se nikdy nedostane (generátor ho vždy odstraní). */
const znacka = jmeno => '<w:p><w:pPr><w:pStyle w:val="Bezmezer"/><w:rPr><w:color w:val="A6A6A6"/><w:sz w:val="14"/></w:rPr></w:pPr>'
  + '<w:r><w:rPr><w:color w:val="A6A6A6"/><w:sz w:val="14"/></w:rPr><w:t>{{' + jmeno + '}}</w:t></w:r></w:p>';

function tělo(xml) {
  const zac = xml.indexOf('<w:body>') + '<w:body>'.length, kon = xml.lastIndexOf('</w:body>');
  if (zac < 8 || kon < 0) chyba('document.xml nemá <w:body>');
  return { pred: xml.slice(0, zac), body: xml.slice(zac, kon), po: xml.slice(kon) };
}

/* ---------- CN v13 ---------- */
function cnV13(xml) {
  const t = tělo(xml);
  let body = t.body;
  const top = prvkyTela(body);
  const txt = el => textPrvku(body.slice(el.zac, el.kon));
  const najdi = (re, popis) => {
    const i = top.findIndex(el => el.tag === 'p' && re.test(txt(el)));
    if (i < 0) chyba('CN: nenašel jsem nadpis „' + popis + '"');
    return i;
  };
  const iIV = najdi(/^IV\.\s*POŽADAVKY PRO PROVEDENÍ REALIZACE:?$/, 'IV. POŽADAVKY PRO PROVEDENÍ REALIZACE');
  const iV = najdi(/^V\.\s*TERMÍNY REALIZACE:?$/, 'V. TERMÍNY REALIZACE');
  const iVI = najdi(/^VI\.\s*PŘEDÁNÍ DÍLA:?$/, 'VI. PŘEDÁNÍ DÍLA');
  const iD = najdi(/^DOLOŽKY:?$/, 'DOLOŽKY');
  if (!(iIV < iV && iV < iVI && iVI < iD)) chyba('CN: kapitoly nejsou v pořadí IV., V., VI., DOLOŽKY');
  const iDt = top.findIndex((el, i) => i > iD && el.tag === 'tbl');
  if (iDt < 0) chyba('CN: pod nadpisem DOLOŽKY není tabulka');
  const bloky = [
    ['KAP_IV', iIV, iV - 1, 'FIRMA_NAB_POZADAVKY'],
    ['KAP_V', iV, iVI - 1, 'NAB_KAP_TERMINY'],
    ['KAP_VI', iVI, iD - 1, 'FIRMA_NAB_PREDANI'],
    ['KAP_DOLOZKY', iD, iDt, 'FIRMA_NAB_DOLOZKY'],
  ];
  bloky.forEach(([jm, a, b, sym]) => {
    const obsah = body.slice(top[a].zac, top[b].kon);
    if (!dg.klicePlaceholderu(obsah).includes(sym)) chyba('CN: blok ' + jm + ' neobsahuje symbol {{' + sym + '}}');
  });
  for (const [jm, a, b] of bloky.slice().reverse()) {        // odzadu, ať sedí pozice
    body = body.slice(0, top[b].kon) + znacka(jm + '_KON') + body.slice(top[b].kon);
    body = body.slice(0, top[a].zac) + znacka(jm + '_ZAC') + body.slice(top[a].zac);
  }
  const dph = (body.match(/\(\+ DPH\)/g) || []).length;
  if (dph !== 2) chyba('CN: čekal jsem 2× „(+ DPH)" ve větách o dílčích dokladech, je jich ' + dph);
  body = body.split('(+ DPH)').join('(bez DPH)');
  return t.pred + body + t.po;
}

/* ---------- PROJ v3 ---------- */
function projV3(xml) {
  const t = tělo(xml);
  let body = t.body;
  const top = prvkyTela(body);
  const txt = el => textPrvku(body.slice(el.zac, el.kon));
  if (dg.klicePlaceholderu(body).some(k => k === 'PROJ_SLEVA_KC' || k === 'PROJ_POLOZKY_NAVIC'))
    chyba('PROJ: šablona už rekapitulaci nebo vlastní položky má — není co doplnit');
  const iVyp = top.findIndex(el => el.tag === 'p' && /^Vypracoval:?$/.test(txt(el)));
  if (iVyp < 0) chyba('PROJ: nenašel jsem odstavec „Vypracoval:"');
  const iNadpis = top.findIndex(el => el.tag === 'p' && txt(el) === 'ROZŠÍŘENÁ NABÍDKA');
  if (iNadpis < 0) chyba('PROJ: nenašel jsem vzor nadpisu „ROZŠÍŘENÁ NABÍDKA"');
  const iCena = top.findIndex(el => el.tag === 'tbl' && dg.klicePlaceholderu(body.slice(el.zac, el.kon)).includes('PROJ_CENA_IC'));
  if (iCena < 0) chyba('PROJ: nenašel jsem vzor cenové tabulky (IČ)');

  /* nadpis: kopie „ROZŠÍŘENÁ NABÍDKA" s jiným textem */
  const nadpis = body.slice(top[iNadpis].zac, top[iNadpis].kon)
    .replace(/<w:t(\s[^>]*)?>ROZŠÍŘENÁ NABÍDKA<\/w:t>/, '<w:t>REKAPITULACE CENOVÉ NABÍDKY</w:t>');
  /* tabulka: vlastnosti a mřížka z cenové tabulky IČ, řádky nové */
  const tab = body.slice(top[iCena].zac, top[iCena].kon);
  const tblPr = (tab.match(/<w:tblPr>[\s\S]*?<\/w:tblPr>/) || [''])[0];
  const tblGrid = (tab.match(/<w:tblGrid>[\s\S]*?<\/w:tblGrid>/) || [''])[0];
  const tcPr = tab.match(/<w:tcPr>[\s\S]*?<\/w:tcPr>/g) || [];
  if (tcPr.length < 2 || !tblPr || !tblGrid) chyba('PROJ: vzorová cenová tabulka nemá čekanou stavbu');
  const beh = (text, tucne) => '<w:r><w:rPr>' + (tucne ? '<w:b/>' : '') + '</w:rPr><w:t xml:space="preserve">' + text + '</w:t></w:r>';
  const bunka = (pr, text, tucne, vpravo) => '<w:tc>' + pr + '<w:p><w:pPr><w:spacing w:before="40" w:after="40" w:line="240" w:lineRule="auto"/>'
    + (vpravo ? '<w:jc w:val="right"/>' : '') + '</w:pPr>' + beh(text, tucne) + '</w:p></w:tc>';
  const radek = (popis, hodnota, tucne) => '<w:tr><w:trPr><w:trHeight w:val="340"/></w:trPr>'
    + bunka(tcPr[0], popis, tucne, false) + bunka(tcPr[1], hodnota, tucne, true) + '</w:tr>';
  const tabulka = '<w:tbl>' + tblPr + tblGrid
    + radek('Cena před slevou', '{{PROJ_CENA_PRED_SLEVOU}}', false)
    + radek('Sleva {{PROJ_SLEVA_PROC}} %', '− {{PROJ_SLEVA_KC}}', false)
    + radek('CELKEM bez DPH', '{{PROJ_CELKEM_BEZ_DPH}}', true)
    + '</w:tbl>';
  const prazdny = '<w:p><w:pPr><w:pStyle w:val="Bezmezer"/></w:pPr></w:p>';
  const maly = (text, tucne) => '<w:p><w:pPr><w:pStyle w:val="Bezmezer"/><w:spacing w:before="60"/></w:pPr>'
    + '<w:r><w:rPr>' + (tucne ? '<w:b/>' : '') + '<w:color w:val="2F5496"/><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr>'
    + '<w:t xml:space="preserve">' + text + '</w:t></w:r></w:p>';
  const vlozka = prazdny + nadpis + prazdny
    + znacka('BLOK_NAVIC_ZAC') + maly('Další položky zahrnuté v ceně:', true) + maly('{{PROJ_POLOZKY_NAVIC}}', false) + prazdny
    + znacka('BLOK_NAVIC_KON')
    + tabulka + prazdny;
  body = body.slice(0, top[iVyp].zac) + vlozka + body.slice(top[iVyp].zac);
  return t.pred + body + t.po;
}

/* ---------- PROJ v4: platební podmínky z plánu plateb ----------
 * V PROJ v3 je každý blok platebních podmínek samostatná tabulka: první
 * řádek nese nadpis („PLATEBNÍ PODMÍNKY ZAMĚŘENÍ:"), další řádky platby.
 * Nahrazuje se rozsah od tabulky zaměření po tabulku autorského dozoru
 * (ta zůstává): za každou činnost plánu tabulka se stejnými vlastnostmi,
 * nadpisovým řádkem ze vzoru a jedním sloučeným řádkem se symbolem. */
function projV4(xml) {
  const t = tělo(xml);
  let body = t.body;
  const top = prvkyTela(body);
  const txt = el => textPrvku(body.slice(el.zac, el.kon));
  const sym = dg.klicePlaceholderu(body);
  if (sym.some(k => /^PROJ_PLATBY_/.test(k))) chyba('PROJ: šablona už platební podmínky z plánu plateb má — není co doplnit');
  if (sym.indexOf('PROJ_SLEVA_KC') < 0) chyba('PROJ: vstup není PROJ v3 (chybí rekapitulace se slevou) — nejdřív vyrobte v3');
  const iZac = top.findIndex(el => /^PLATEBNÍ PODMÍNKY ZAMĚŘENÍ\s*:/.test(txt(el)));
  if (iZac < 0) chyba('PROJ: nenašel jsem blok „PLATEBNÍ PODMÍNKY ZAMĚŘENÍ"');
  const iAd = top.findIndex((el, i) => i > iZac && /^PLATEBNÍ PODMÍNKY AUTORSKÉHO DOZORU\s*:/.test(txt(el)));
  if (iAd < 0) chyba('PROJ: za platebními podmínkami zaměření jsem nenašel blok „PLATEBNÍ PODMÍNKY AUTORSKÉHO DOZORU"');
  const vzor = body.slice(top[iZac].zac, top[iZac].kon);
  if (top[iZac].tag !== 'tbl') chyba('PROJ: blok „PLATEBNÍ PODMÍNKY ZAMĚŘENÍ" není tabulka, jak čekám (PROJ v3)');
  const tblPr = (vzor.match(/<w:tblPr>[\s\S]*?<\/w:tblPr>/) || [''])[0];
  const tblGrid = (vzor.match(/<w:tblGrid>[\s\S]*?<\/w:tblGrid>/) || [''])[0];
  const sirka = (tblGrid.match(/w:w="(\d+)"/g) || []).reduce((a, x) => a + (+x.replace(/\D/g, '')), 0);
  const radek1 = (vzor.match(/<w:tr[\s>][\s\S]*?<\/w:tr>/) || [''])[0];
  const pNadpis = (radek1.match(/<w:p[\s>](?:(?!<\/w:p>)[\s\S])*PLATEBNÍ PODMÍNKY[\s\S]*?<\/w:p>/) || [''])[0];
  const pPr = (pNadpis.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [''])[0];
  const rPr = (pNadpis.replace(/<w:pPr>[\s\S]*?<\/w:pPr>/, '').match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [''])[0];
  if (!tblPr || !tblGrid || !sirka || !radek1 || !pNadpis || !pPr || !rPr)
    chyba('PROJ: tabulka „PLATEBNÍ PODMÍNKY ZAMĚŘENÍ" nemá čekanou stavbu (vlastnosti, mřížka, nadpisový řádek)');
  const nadpisovy = text => radek1.replace(pNadpis, '<w:p>' + pPr + '<w:r>' + rPr + '<w:t xml:space="preserve">'
    + dg.docxEsc(text) + '</w:t></w:r></w:p>');
  const obsahovy = jmeno => '<w:tr><w:trPr><w:trHeight w:val="346"/></w:trPr><w:tc><w:tcPr><w:tcW w:w="' + sirka + '" w:type="dxa"/>'
    + '<w:gridSpan w:val="' + (tblGrid.match(/<w:gridCol[\s>/]/g) || []).length + '"/></w:tcPr>'
    + '<w:p><w:pPr><w:pStyle w:val="Bezmezer"/><w:spacing w:before="60" w:after="60" w:line="300" w:lineRule="auto"/></w:pPr>'
    + '<w:r><w:rPr><w:rFonts w:cs="Calibri"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>'
    + '<w:t xml:space="preserve">{{' + jmeno + '}}</w:t></w:r></w:p></w:tc></w:tr>';
  const prazdny = '<w:p><w:pPr><w:pStyle w:val="Bezmezer"/></w:pPr></w:p>';
  const bloky = Object.keys(NABIDKA_PROJ_PLATBY).map(k => {
    const d = NABIDKA_PROJ_PLATBY[k];
    return znacka('PLATBY_' + d.symbol + '_ZAC')
      + '<w:tbl>' + tblPr + tblGrid + nadpisovy(d.nadpis + ':') + obsahovy('PROJ_PLATBY_' + d.symbol) + '</w:tbl>' + prazdny
      + znacka('PLATBY_' + d.symbol + '_KON');
  }).join('');
  body = body.slice(0, top[iZac].zac) + bloky + body.slice(top[iAd].zac);
  body = projV4CenaGeodetu(body);
  return t.pred + body + t.po;
}

/* ---------- PROJ v5: autorský dozor jen když se nabízí ----------
 * Blok AD ve v4: [prázdný odstavec] [tabulka „AUTORSKÝ DOZOR (AD):"]
 * [prázdný odstavec] [tabulka sazby s {{PROJ_CENA_AD}}] [věta „Sazbu je
 * možné určit…"]. Platební podmínky AD jsou tabulka, jejíž první odstavec
 * nese nadpis „PLATEBNÍ PODMÍNKY AUTORSKÉHO DOZORU:" (rozdělený do běhů).
 * Stavba jiná než čekaná = chyba, nic se nehádá. */
function projV5(xml) {
  const t = tělo(xml);
  let body = t.body;
  const sym = dg.klicePlaceholderu(body);
  if (sym.indexOf('PROJ_CENA_AD_BLOK') >= 0) chyba('PROJ: šablona už blok autorského dozoru se značkami má — není co doplnit');
  if (!sym.some(k => /^PROJ_PLATBY_/.test(k))) chyba('PROJ: vstup není PROJ v4 (chybí platební podmínky z plánu plateb) — nejdřív vyrobte v4');
  if (sym.indexOf('PROJ_CENA_AD') < 0) chyba('PROJ: šablona nemá symbol {{PROJ_CENA_AD}}');
  /* platební podmínky AD (stojí níž — upravují se první, pozice výš platí dál) */
  let top = prvkyTela(body);
  const txt = el => textPrvku(body.slice(el.zac, el.kon));
  const iPl = top.findIndex(el => el.tag === 'tbl' && /^PLATEBNÍ PODMÍNKY AUTORSKÉHO DOZORU\s*:/.test(txt(el)));
  if (iPl < 0) chyba('PROJ: nenašel jsem tabulku „PLATEBNÍ PODMÍNKY AUTORSKÉHO DOZORU:"');
  const tab = body.slice(top[iPl].zac, top[iPl].kon);
  const pNadpis = (tab.match(/<w:p[\s>](?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g) || []).find(p => /PLATEBNÍ PODMÍNKY/.test(p));
  if (!pNadpis || textPrvku(pNadpis) !== 'PLATEBNÍ PODMÍNKY AUTORSKÉHO DOZORU:')
    chyba('PROJ: nadpis platebních podmínek AD není samostatný odstavec „PLATEBNÍ PODMÍNKY AUTORSKÉHO DOZORU:"');
  let prvni = true;
  const pNovy = pNadpis.replace(/(<w:t(?:\s[^>]*)?>)[^<]*(<\/w:t>)/g, (x, a, b) => {
    if (prvni) { prvni = false; return '<w:t xml:space="preserve">{{PROJ_PLATBY_AD_NADPIS}}' + b; }
    return a + b;
  });
  body = body.slice(0, top[iPl].zac) + znacka('PLATBY_AD_ZAC') + tab.replace(pNadpis, () => pNovy)
    + znacka('PLATBY_AD_KON') + body.slice(top[iPl].kon);
  /* popis a sazba AD */
  top = prvkyTela(body);
  const iAd = top.findIndex(el => el.tag === 'tbl' && /^AUTORSKÝ DOZOR \(AD\)\s*:/.test(txt(el)));
  if (iAd < 1) chyba('PROJ: nenašel jsem tabulku „AUTORSKÝ DOZOR (AD):"');
  const iSaz = iAd + 2, iVeta = iAd + 3;
  if (!(top[iAd - 1].tag === 'p' && !txt(top[iAd - 1]) && top[iAd + 1] && top[iAd + 1].tag === 'p' && !txt(top[iAd + 1])
      && top[iSaz] && top[iSaz].tag === 'tbl' && dg.klicePlaceholderu(body.slice(top[iSaz].zac, top[iSaz].kon)).indexOf('PROJ_CENA_AD') >= 0
      && top[iVeta] && /^Sazbu je možné určit/.test(txt(top[iVeta]))))
    chyba('PROJ: blok autorského dozoru nemá čekanou stavbu (mezera, popis AD, mezera, tabulka sazby, věta o sazbě)');
  const blok = body.slice(top[iAd - 1].zac, top[iVeta].kon).replace('{{PROJ_CENA_AD}}', '{{PROJ_CENA_AD_BLOK}}');
  if (blok.indexOf('{{PROJ_CENA_AD_BLOK}}') < 0) chyba('PROJ: symbol {{PROJ_CENA_AD}} není v jednom běhu — nic nehádám');
  body = body.slice(0, top[iAd - 1].zac) + znacka('BLOK_AD_ZAC') + blok + znacka('BLOK_AD_KON') + body.slice(top[iVeta].kon);
  return t.pred + body + t.po;
}

/* ---------- PROJ v6: texty nabídky PROJ z Nastavení → Firma ----------
 * Ve v5 jsou CENA NEZAHRNUJE a POŽADOVÁNO OD INVESTORA tabulky o jednom
 * sloupci: první řádek nadpis („CENA NEZAHRNUJE:"), další řádky pevné
 * odrážky. TERMÍNY je tabulka o dvou sloupcích: nadpis a řádky činnost |
 * termín; pod ní dvě poznámky („*) Termíny pro vyjádření…", „Termíny
 * zpracování…"). Nadpisový řádek zůstává, z pevných řádků zbude první se
 * symbolem místo textu (vlastnosti odstavce a písmo prvního běhu buňky);
 * kopie nenesou w14:paraId — aplikace řádek zopakuje a id by se zdvojila.
 * Stavba jiná než čekaná = chyba, nic se nehádá. */
const PROJ_V6_BLOKY = [
  { nadpis: 'CENA NEZAHRNUJE:', blok: 'BLOK_CENA_NEZAHRNUJE', symboly: ['PROJ_CENA_NEZAHRNUJE'] },
  { nadpis: 'POŽADOVÁNO OD INVESTORA:', blok: 'BLOK_POZADOVANO', symboly: ['PROJ_POZADOVANO_OD_INVESTORA'] },
  { nadpis: 'TERMÍNY:', blok: 'BLOK_TERMINY', symboly: ['PROJ_TERMINY_CINNOST', 'PROJ_TERMINY_TERMIN'] },
];
const PROJ_V6_POZNAMKY_TERMINU = [/^\*\)\s*Termíny pro vyjádření/, /^Termíny zpracování/];
const bezW14 = s => s.replace(/\sw14:(?:paraId|textId)="[^"]*"/g, '');
/* Řádek tabulky, v němž každá buňka dostane jediný odstavec se symbolem —
 * vlastnosti odstavce a první běh s písmem z prvního neprázdného odstavce
 * buňky (prázdná buňka: z prvního odstavce). */
function radekSeSymboly(radek, symboly, kde) {
  const bunky = radek.match(/<w:tc[\s>][\s\S]*?<\/w:tc>/g) || [];
  if (bunky.length !== symboly.length) chyba(kde + ': řádek tabulky má ' + bunky.length + ' buněk, čekám ' + symboly.length);
  let i = 0;
  return bezW14(radek.replace(/<w:tc[\s>][\s\S]*?<\/w:tc>/g, tc => {
    const sym = symboly[i++];
    const tcPr = (tc.match(/<w:tcPr>[\s\S]*?<\/w:tcPr>/) || [''])[0];
    const odst = tc.match(/<w:p[\s>](?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g) || [];
    const vzor = odst.find(p => textPrvku(p)) || odst[0];
    if (!vzor) chyba(kde + ': buňka tabulky nemá odstavec');
    const pPr = (vzor.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [''])[0];
    const beh = (vzor.replace(pPr, '').match(/<w:r[\s>](?:(?!<\/w:r>)[\s\S])*?<w:t[\s>]/) || [''])[0];
    const rPr = (beh.match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [''])[0];
    return tc.slice(0, tc.indexOf('>') + 1) + tcPr + '<w:p>' + pPr + '<w:r>' + rPr
      + '<w:t xml:space="preserve">{{' + sym + '}}</w:t></w:r></w:p></w:tc>';
  }));
}
function projV6(xml) {
  const t = tělo(xml);
  let body = t.body;
  const sym = dg.klicePlaceholderu(body);
  if (sym.indexOf('PROJ_CENA_NEZAHRNUJE') >= 0 || sym.indexOf('PROJ_DOLOZKY') >= 0)
    chyba('PROJ: šablona už texty nabídky PROJ z Firmy ({{PROJ_CENA_NEZAHRNUJE}} / {{PROJ_DOLOZKY}}) má — není co doplnit');
  if (sym.indexOf('PROJ_CENA_AD_BLOK') < 0) chyba('PROJ: vstup není PROJ v5 (chybí blok autorského dozoru {{PROJ_CENA_AD_BLOK}}) — nejdřív vyrobte v5');
  const txt = el => textPrvku(body.slice(el.zac, el.kon));
  let vzorDolozek = null;
  /* odzadu (termíny jsou poslední), ať pozice výš platí dál */
  for (const d of PROJ_V6_BLOKY.slice().reverse()) {
    const top = prvkyTela(body);
    const nalez = top.map((el, i) => i).filter(i => top[i].tag === 'tbl'
      && textPrvku((radkyTabulky(body.slice(top[i].zac, top[i].kon))[0] || '')) === d.nadpis);
    if (nalez.length !== 1) chyba('PROJ: čekám právě jednu tabulku s nadpisem „' + d.nadpis + '", je jich ' + nalez.length);
    const i = nalez[0], el = top[i];
    const tab = body.slice(el.zac, el.kon);
    const radky = radkyTabulky(tab);
    if (radky.length < 2) chyba('PROJ: tabulka „' + d.nadpis + '" nemá pod nadpisem žádný řádek');
    if (radky.some(r => dg.klicePlaceholderu(r).length)) chyba('PROJ: tabulka „' + d.nadpis + '" už nese symbol — nic nehádám');
    const zacRadku = tab.indexOf(radky[0]), konRadku = tab.lastIndexOf(radky[radky.length - 1]) + radky[radky.length - 1].length;
    const nova = tab.slice(0, zacRadku) + radky[0] + radekSeSymboly(radky[1], d.symboly, 'PROJ „' + d.nadpis + '"') + tab.slice(konRadku);
    /* termíny: blok bere i poznámky hned pod tabulkou */
    let kon = el.kon;
    if (d.blok === 'BLOK_TERMINY') {
      let j = i + 1;
      for (const re of PROJ_V6_POZNAMKY_TERMINU) {
        if (!top[j] || top[j].tag !== 'p' || !re.test(txt(top[j])))
          chyba('PROJ: pod tabulkou TERMÍNY nejsou čekané poznámky („*) Termíny pro vyjádření…", „Termíny zpracování…")');
        kon = top[j].kon; j++;
      }
    }
    if (d.blok === 'BLOK_CENA_NEZAHRNUJE') vzorDolozek = { tab: nova, nadpis: radky[0] };
    body = body.slice(0, el.zac) + znacka(d.blok + '_ZAC') + nova + body.slice(el.kon, kon) + znacka(d.blok + '_KON') + body.slice(kon);
  }
  /* DOLOŽKY: tabulka ve stavbě CENA NEZAHRNUJE, nadpis přepsaný v prvním běhu */
  let prvni = true;
  const nadpis = bezW14(vzorDolozek.nadpis).replace(/(<w:t(?:\s[^>]*)?>)[^<]*(<\/w:t>)/g, (x, a, b) => {
    if (prvni) { prvni = false; return '<w:t xml:space="preserve">DOLOŽKY:' + b; }
    return a + b;
  });
  if (textPrvku(nadpis) !== 'DOLOŽKY:') chyba('PROJ: nadpis doložek se nepodařilo složit');
  const tabD = bezW14(vzorDolozek.tab).replace(bezW14(vzorDolozek.nadpis), () => nadpis).split('{{PROJ_CENA_NEZAHRNUJE}}').join('{{PROJ_DOLOZKY}}');
  const mezera = '<w:p><w:pPr><w:pStyle w:val="Bezmezer"/></w:pPr></w:p>';
  const dolozky = znacka('BLOK_DOLOZKY_ZAC') + mezera + tabD + znacka('BLOK_DOLOZKY_KON');
  const konTerminu = body.indexOf(znacka('BLOK_TERMINY_KON')) + znacka('BLOK_TERMINY_KON').length;
  body = body.slice(0, konTerminu) + dolozky + body.slice(konTerminu);
  return t.pred + body + t.po;
}

/* ---------- PROJ v7: úvod DPZ symbolem (D1) ----------
 * Právě jeden odstavec, jehož text začíná „Dokumentace pro povolení záměru
 * (DPZ) navazuje na vzájemně odsouhlasenou STUDII" — celý jeho text nahradí
 * {{PROJ_DPZ_UVOD}} v prvním běhu (prepisUsekOdstavce). Jiná stavba = chyba. */
const PROJ_V7_DPZ_UVOD_RE = /^Dokumentace pro povolení záměru \(DPZ\) navazuje na vzájemně odsouhlasenou STUDII/;
function projV7(xml) {
  const t = tělo(xml);
  let body = t.body;
  const sym = dg.klicePlaceholderu(body);
  if (sym.indexOf('PROJ_DPZ_UVOD') >= 0) chyba('PROJ: šablona už úvod DPZ symbolem {{PROJ_DPZ_UVOD}} má — není co doplnit');
  if (sym.indexOf('PROJ_DOLOZKY') < 0) chyba('PROJ: vstup není PROJ v6 (chybí blok doložek {{PROJ_DOLOZKY}}) — nejdřív vyrobte v6');
  const sp = odstavceSTextem(body, x => PROJ_V7_DPZ_UVOD_RE.test(x.trim()));
  if (sp.length !== 1) chyba('PROJ: čekám právě jeden odstavec úvodu DPZ „Dokumentace pro povolení záměru (DPZ) navazuje na…", je jich ' + sp.length + ' — nic nehádám');
  const p = body.slice(sp[0].zac, sp[0].kon);
  body = body.slice(0, sp[0].zac) + prepisUsekOdstavce(p, 0, delkaTextu(p), '{{PROJ_DPZ_UVOD}}') + body.slice(sp[0].kon);

  /* Q1–Q3 (rozhodnutí J. V. 20. 10. 2026): titul a bloky studie, hvězdička ceny DPZ. */
  /* titul: „STUDIE PROVEDITELNOSTI" (samostatný odstavec, nebo konec odstavce
   * s {{NAZEV_AKCE}}) a „Navazující PROJEKTOVÉ a INŽENÝRSKÉ ČINNOSTI";
   * 1–2 stejné výskyty (textové pole nese i záložní kopii) */
  body = nahradVOdstavcich(body, 'titul „STUDIE PROVEDITELNOSTI"', x => {
    const S = 'STUDIE PROVEDITELNOSTI', N = '{{NAZEV_AKCE}}';
    if (x.trim() === S) return [x.indexOf(S), x.indexOf(S) + S.length];
    const m = /\{\{NAZEV_AKCE\}\}(\s*)STUDIE PROVEDITELNOSTI\s*$/.exec(x);
    return m ? [m.index + N.length + m[1].length, m.index + N.length + m[1].length + S.length] : null;
  }, '{{PROJ_TITUL_STUDIE}}');
  body = nahradVOdstavcich(body, 'titul „Navazující PROJEKTOVÉ a INŽENÝRSKÉ ČINNOSTI"', x => {
    const S = 'Navazující PROJEKTOVÉ a INŽENÝRSKÉ ČINNOSTI', i = x.indexOf(S);
    return i >= 0 && x.trim() === S ? [i, i + S.length] : null;
  }, '{{PROJ_TITUL_CINNOSTI}}');
  /* hvězdička u nadpisu ceny DPZ */
  {
    const h = odstavceSTextem(body, x => /^CENA ZA DOKUMENTACI PRO POVOLENÍ ZÁMĚRU \(DPZ\)\s*\*/.test(x.trim()));
    if (h.length !== 1) chyba('PROJ: čekám právě jeden nadpis „CENA ZA DOKUMENTACI PRO POVOLENÍ ZÁMĚRU (DPZ)*", je jich ' + h.length + ' — nic nehádám');
    const ph = body.slice(h[0].zac, h[0].kon), tx = textBehu(ph);
    const i = tx.indexOf('*');
    body = body.slice(0, h[0].zac) + prepisUsekOdstavce(ph, i, i + 1, '{{PROJ_DPZ_HVEZDICKA_ZNACKA}}') + body.slice(h[0].kon);
  }
  /* bloky odzadu: hvězdička, poznámka o studii, cena SP, rozsah ST */
  const top = () => prvkyTela(body);
  const txt = el => textPrvku(body.slice(el.zac, el.kon)).replace(/\u00a0/g, ' ');
  const jeden = (popis, test) => {
    const t2 = top(), idx = t2.map((el, i) => i).filter(i => test(t2[i]));
    if (idx.length !== 1) chyba('PROJ: čekám právě jeden ' + popis + ', je jich ' + idx.length + ' — nic nehádám');
    return { t: t2, i: idx[0] };
  };
  const obal = (jmeno, zac, kon) => {
    body = body.slice(0, zac) + znacka(jmeno + '_ZAC') + body.slice(zac, kon) + znacka(jmeno + '_KON') + body.slice(kon);
  };
  {
    const { t: t2, i } = jeden('odstavec „* Cena je platná v případě návaznosti na STUDII…" (mimo tabulku)',
      el => el.tag === 'p' && /^\*\s*Cena je platná v případě návaznosti na STUDII/.test(txt(el)));
    const el = t2[i], pp = body.slice(el.zac, el.kon);
    const nove = prepisUsekOdstavce(pp, 0, delkaTextu(pp), '{{PROJ_DPZ_HVEZDICKA}}');
    body = body.slice(0, el.zac) + nove + body.slice(el.kon);
    obal('BLOK_DPZ_HVEZDICKA', el.zac, el.zac + nove.length);
  }
  {
    const { t: t2, i } = jeden('odstavec „V případě, že se investor rozhodne pro zpracování STUDIE…" (mimo tabulku)',
      el => el.tag === 'p' && /^V případě, že se investor rozhodne pro zpracování STUDIE/.test(txt(el)));
    let j = i + 1;
    while (t2[j] && t2[j].tag === 'p' && !txt(t2[j])) j++;
    if (!t2[j] || t2[j].tag !== 'p' || !/^TATO SKUTEČNOST JE ZOHLEDNĚNA/.test(txt(t2[j])))
      chyba('PROJ: pod poznámkou o studii čekám odstavec „TATO SKUTEČNOST JE ZOHLEDNĚNA…" — nic nehádám');
    obal('BLOK_STUDIE_POZN', t2[i].zac, t2[j].kon);
  }
  {
    const { t: t2, i } = jeden('nadpis „CENA ZA STUDII PROVEDITELNOSTI (SP):" (mimo tabulku)',
      el => el.tag === 'p' && txt(el) === 'CENA ZA STUDII PROVEDITELNOSTI (SP):');
    let j = i + 1;
    while (t2[j] && t2[j].tag === 'p' && !txt(t2[j])) j++;
    if (!t2[j] || t2[j].tag !== 'tbl' || body.slice(t2[j].zac, t2[j].kon).indexOf('PROJ_CENA_SP1') < 0)
      chyba('PROJ: pod nadpisem ceny studie čekám tabulku s {{PROJ_CENA_SP1}} — nic nehádám');
    obal('BLOK_STUDIE_CENA', t2[i].zac, t2[j].kon);
  }
  {
    const { t: t2, i } = jeden('tabulku s nadpisem „STUDIE PROVEDITELNOSTI (ST):"',
      el => el.tag === 'tbl' && textPrvku((radkyTabulky(body.slice(el.zac, el.kon))[0] || '')).replace(/\u00a0/g, ' ') === 'STUDIE PROVEDITELNOSTI (ST):');
    obal('BLOK_STUDIE_ROZSAH', t2[i].zac, t2[i].kon);
  }
  return t.pred + body + t.po;
}
/* délka textu odstavce v témže počtu jako prepisUsekOdstavce (texty běhů w:t) */
function textBehu(p) {
  return (p.match(/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>/g) || [])
    .map(x => dg.xmlUnesc(x.replace(/^<w:t(?:\s[^>]*)?>/, '').replace(/<\/w:t>$/, ''))).join('');
}
function delkaTextu(p) { return textBehu(p).length; }
/* Úsek ve všech nejvnitřnějších odstavcích, kde `najdi(text)` vrátí [od, do]:
 * 1–2 výskyty se stejným textem (textové pole nese i záložní kopii VML),
 * jinak chyba. Odzadu, ať pozice platí. */
function nahradVOdstavcich(body, popis, najdi, nahrada) {
  const sp = odstavceSTextem(body, x => !!najdi(x));
  /* pozice se počítají v textu běhů (bez tabulátorů a zalomení), jako prepisUsekOdstavce */
  const texty = sp.map(x => textBehu(body.slice(x.zac, x.kon)).replace(/\u00a0/g, ' '));
  if (sp.length < 1 || sp.length > 2 || new Set(texty).size !== 1)
    chyba('PROJ: čekám jeden ' + popis + ' (nebo dva stejné v textovém poli), je jich ' + sp.length + ' — nic nehádám');
  for (let k = sp.length - 1; k >= 0; k--) {
    const p = body.slice(sp[k].zac, sp[k].kon), [od, kon] = najdi(texty[k]);
    body = body.slice(0, sp[k].zac) + prepisUsekOdstavce(p, od, kon, nahrada) + body.slice(sp[k].kon);
  }
  return body;
}
/* ---------- PROJ v8: cestovné u akce mimo Prahu (D2) ----------
 *   node nastroje/vyrob_sablony.js --proj-v8 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_NABIDKA_PROJ_v7.docx (D1); když v7 ve složce není,
 *         Sablona_NABIDKA_PROJ_v6.docx (W1) — výstup se pak jmenuje stejně,
 *         jen nenese úpravy D1 (skript to vypíše).
 * Výstup: Sablona_NABIDKA_PROJ_v8.docx + _EN/_DE/_FR
 * PROJ v8 = vstup, v němž hned pod tabulkou s cenou ZAMĚŘENÍ ({{PROJ_CENA_ZAMERENI}}),
 *           STUDIE – část 2 ({{PROJ_CENA_SP2}}), DPZ, IČ, KOLAUDACE a pod sazbou
 *           AD ({{PROJ_CENA_AD_BLOK}}, uvnitř bloku AD) přibude odstavec
 *           {{PROJ_CESTOVNE_<X>}} mezi značkami {{BLOK_CESTOVNE_<X>_ZAC/_KON}}.
 *           Aplikace do něj dá věty o cestovném (rozhodnutí J. V. 20. 10. 2026,
 *           šablona obchodníka rev. 33); akce v Praze = prázdný symbol, blok zmizí.
 * Každý symbol ceny musí být v právě jednom prvku těla (tabulce), jinak chyba —
 * nic se nehádá. Písmo odstavce: styl „Bezmezer", 9 pt kurzívou. */
const PROJ_V8_CESTOVNE = [['PROJ_CENA_ZAMERENI', 'ZAMERENI'], ['PROJ_CENA_SP2', 'SP'], ['PROJ_CENA_DPZ', 'DPZ'],
  ['PROJ_CENA_IC', 'IC'], ['PROJ_CENA_KOLAUDACE', 'KOLAUDACE'], ['PROJ_CENA_AD_BLOK', 'AD']];
const odstavecCestovne = x => '<w:p><w:pPr><w:pStyle w:val="Bezmezer"/><w:jc w:val="both"/></w:pPr>'
  + '<w:r><w:rPr><w:i/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">{{PROJ_CESTOVNE_' + x + '}}</w:t></w:r></w:p>';
function projV8(xml) {
  const t = tělo(xml);
  let body = t.body;
  const sym = dg.klicePlaceholderu(body);
  if (sym.some(k => /^PROJ_CESTOVNE_/.test(k))) chyba('PROJ: šablona už symboly cestovného {{PROJ_CESTOVNE_…}} má — není co doplnit');
  if (sym.indexOf('PROJ_DOLOZKY') < 0) chyba('PROJ: vstup není PROJ v6/v7 (chybí blok doložek {{PROJ_DOLOZKY}}) — nejdřív vyrobte v6');
  const top = prvkyTela(body);
  const vlozit = PROJ_V8_CESTOVNE.map(([cena, x]) => {
    const kde = top.filter(el => dg.klicePlaceholderu(body.slice(el.zac, el.kon)).indexOf(cena) >= 0);
    if (kde.length !== 1) chyba('PROJ: symbol {{' + cena + '}} čekám v právě jednom prvku těla, je v ' + kde.length + ' — nic nehádám');
    return { kon: kde[0].kon, x };
  });
  /* odzadu, ať pozice výš platí; dva symboly v téže tabulce = bloky v pořadí seznamu */
  vlozit.map((v, i) => Object.assign(v, { i })).sort((a, b) => (b.kon - a.kon) || (b.i - a.i)).forEach(v => {
    body = body.slice(0, v.kon) + znacka('BLOK_CESTOVNE_' + v.x + '_ZAC') + odstavecCestovne(v.x)
      + znacka('BLOK_CESTOVNE_' + v.x + '_KON') + body.slice(v.kon);
  });
  return t.pred + body + t.po;
}
async function hlavniV8() {
  if (!PODKLADY) { console.error('Použití: node nastroje/vyrob_sablony.js --proj-v8 <složka podkladů> [výstupní složka]'); process.exit(2); }
  const v7 = path.join(PODKLADY, 'Sablona_NABIDKA_PROJ_v7.docx'), v6 = path.join(PODKLADY, 'Sablona_NABIDKA_PROJ_v6.docx');
  const vstup = fs.existsSync(v7) ? v7 : v6;
  if (!fs.existsSync(vstup)) chyba('Chybí vstupní šablona ' + v7 + ' (ani ' + path.basename(v6) + ')');
  if (vstup === v6) console.log('! Sablona_NABIDKA_PROJ_v7.docx (D1) ve složce není — v8 vzniká z v6 a úpravy D1 nenese.');
  if (!fs.existsSync(VYSTUP)) fs.mkdirSync(VYSTUP, { recursive: true });
  const vse = await ulozSMutacemi(await vyrob(vstup, projV8), 'Sablona_NABIDKA_PROJ_v8');
  let prob = 0;
  vse.forEach(v => {
    const vada = v.vady.length + ((v.ubylo || []).length) + ((v.pribylo || []).length);
    prob += vada;
    console.log((vada ? '✗ ' : '✓ ') + v.soubor + ' — symbolů ' + v.symbolu + (v.prelozeno ? ', přeloženo ' + v.prelozeno : '')
      + (v.vady.length ? '\n    vady XML: ' + v.vady.join('; ') : ''));
  });
  console.log('\nVýstup: ' + VYSTUP + ' (vstup ' + path.basename(vstup) + ')');
  process.exit(prob ? 1 : 0);
}

/* ---------- PROJ v9: DALŠÍ UJEDNÁNÍ (PG #3, J. V. 19. 11. 2026) ----------
 *   node nastroje/vyrob_sablony.js --proj-v9 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_NABIDKA_PROJ_v8.docx (+ _EN/_DE/_FR, jsou-li ve složce)
 * Výstup: Sablona_NABIDKA_PROJ_v9.docx + _EN/_DE/_FR
 * PROJ v9 = v8 + za blokem TERMÍNŮ ({{BLOK_TERMINY_KON}}, tj. před doložkami)
 *           blok {{BLOK_DALSI_UJEDNANI_ZAC}} [mezera] [tabulka] {{…_KON}}.
 *           Tabulka má stavbu tabulky TERMÍNŮ: nadpisový řádek „DALŠÍ
 *           UJEDNÁNÍ:" (v jazyce souboru) a dvousloupcový řádek
 *           {{PROJ_DALSI_UJEDNANI_NAZEV}} | {{PROJ_DALSI_UJEDNANI_TEXT}} — aplikace
 *           ho zopakuje za každý vlastní řádek obchodníka (rozvinRadkyZaRadek).
 *           Bez vlastních řádků blok zmizí i s nadpisem (odstranPrazdneBloky),
 *           dokument je pak stejný jako z v8.
 * Jazykové v9 vznikají PŘÍMO z jazykové v8 téhož jazyka, je-li ve složce
 * (projV9(xml, L) — nadpis ze slovníku aplikace, zbytek textu v8_L beze
 * změny); jinak strojovým překladem české v9 (jako v8). Tabulka TERMÍNŮ se
 * hledá podle značek {{BLOK_TERMINY_ZAC/_KON}} (nezávisle na jazyce); jiná
 * stavba = chyba, nic se nehádá. */
const PROJ_V9_NADPIS = 'DALŠÍ UJEDNÁNÍ';
function projV9(xml, L) {
  const t = tělo(xml);
  let body = t.body;
  const sym = dg.klicePlaceholderu(body);
  if (sym.some(k => /^PROJ_DALSI_UJEDNANI_/.test(k))) chyba('PROJ: šablona už DALŠÍ UJEDNÁNÍ ({{PROJ_DALSI_UJEDNANI_…}}) má — není co doplnit');
  if (!sym.some(k => /^PROJ_CESTOVNE_/.test(k))) chyba('PROJ: vstup není PROJ v8 (chybí symboly cestovného {{PROJ_CESTOVNE_…}}) — nejdřív vyrobte v8');
  const top = prvkyTela(body);
  const iZn = jm => top.map((el, i) => i).filter(i => top[i].tag === 'p' && textPrvku(body.slice(top[i].zac, top[i].kon)) === '{{' + jm + '}}');
  const zac = iZn('BLOK_TERMINY_ZAC'), kon = iZn('BLOK_TERMINY_KON');
  if (zac.length !== 1 || kon.length !== 1 || zac[0] > kon[0]) chyba('PROJ: čekám právě jeden blok {{BLOK_TERMINY_ZAC}}…{{BLOK_TERMINY_KON}} v těle — nic nehádám');
  const tabulky = top.slice(zac[0] + 1, kon[0]).filter(el => el.tag === 'tbl');
  if (tabulky.length !== 1) chyba('PROJ: v bloku termínů čekám právě jednu tabulku, je jich ' + tabulky.length + ' — nic nehádám');
  const tab = body.slice(tabulky[0].zac, tabulky[0].kon);
  const radky = radkyTabulky(tab);
  const iSym = radky.map((r, i) => i).filter(i => dg.klicePlaceholderu(radky[i]).indexOf('PROJ_TERMINY_CINNOST') >= 0);
  if (radky.length !== 2 || iSym.length !== 1 || iSym[0] !== 1 || dg.klicePlaceholderu(radky[0]).length)
    chyba('PROJ: tabulka termínů nemá stavbu v6 (nadpis + řádek {{PROJ_TERMINY_CINNOST}} | {{PROJ_TERMINY_TERMIN}}) — nic nehádám');
  if (dg.klicePlaceholderu(radky[1]).join() !== 'PROJ_TERMINY_CINNOST,PROJ_TERMINY_TERMIN')
    chyba('PROJ: řádek termínů nese jiné symboly než {{PROJ_TERMINY_CINNOST}} | {{PROJ_TERMINY_TERMIN}} — nic nehádám');
  /* cizí jazyk bez dvojtečky — jako nadpisy, které přeložila aplikace (TERMÍNY: → SCHEDULE) */
  const nadpisText = (!L || L === 'cz') ? PROJ_V9_NADPIS + ':' : tr(PROJ_V9_NADPIS, L);
  let prvni = true;
  const nadpis = bezW14(radky[0]).replace(/(<w:t(?:\s[^>]*)?>)[^<]*(<\/w:t>)/g, (x, a, b) => {
    if (prvni) { prvni = false; return '<w:t xml:space="preserve">' + nadpisText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + b; }
    return a + b;
  });
  if (textPrvku(nadpis) !== nadpisText) chyba('PROJ: nadpis DALŠÍ UJEDNÁNÍ se nepodařilo složit');
  const radek = bezW14(radky[1]).split('{{PROJ_TERMINY_CINNOST}}').join('{{PROJ_DALSI_UJEDNANI_NAZEV}}')
    .split('{{PROJ_TERMINY_TERMIN}}').join('{{PROJ_DALSI_UJEDNANI_TEXT}}');
  if (dg.klicePlaceholderu(radek).join() !== 'PROJ_DALSI_UJEDNANI_NAZEV,PROJ_DALSI_UJEDNANI_TEXT')
    chyba('PROJ: symboly termínů jsou v řádku rozdělené mezi běhy — nic nehádám');
  const nova = bezW14(tab.slice(0, tab.indexOf(radky[0]))) + nadpis + radek + tab.slice(tab.lastIndexOf(radky[1]) + radky[1].length);
  const mezera = '<w:p><w:pPr><w:pStyle w:val="Bezmezer"/></w:pPr></w:p>';
  const vlozit = znacka('BLOK_DALSI_UJEDNANI_ZAC') + mezera + nova + znacka('BLOK_DALSI_UJEDNANI_KON');
  const po = top[kon[0]].kon;
  body = body.slice(0, po) + vlozit + body.slice(po);
  return t.pred + body + t.po;
}
async function hlavniV9() {
  if (!PODKLADY) { console.error('Použití: node nastroje/vyrob_sablony.js --proj-v9 <složka podkladů> [výstupní složka]'); process.exit(2); }
  const v8 = path.join(PODKLADY, 'Sablona_NABIDKA_PROJ_v8.docx');
  if (!fs.existsSync(v8)) chyba('Chybí vstupní šablona ' + v8);
  if (!fs.existsSync(VYSTUP)) fs.mkdirSync(VYSTUP, { recursive: true });
  const cz = await vyrob(v8, x => projV9(x, 'cz'));
  const vse = await ulozSMutacemi(cz, 'Sablona_NABIDKA_PROJ_v9');
  /* jazykové v9 přímo z jazykové v8 (přepíše strojový překlad z ulozSMutacemi) */
  const symCz = await symbolyASablona(cz);
  for (const L of JAZYKY) {
    const v8L = path.join(PODKLADY, 'Sablona_NABIDKA_PROJ_v8_' + L.toUpperCase() + '.docx');
    const i = vse.findIndex(v => v.soubor === 'Sablona_NABIDKA_PROJ_v9_' + L.toUpperCase() + '.docx');
    if (!fs.existsSync(v8L)) { console.log('! ' + path.basename(v8L) + ' ve složce není — ' + L.toUpperCase() + ' v9 je strojový překlad české v9.'); continue; }
    const b = await vyrob(v8L, x => projV9(x, L));
    fs.writeFileSync(path.join(VYSTUP, 'Sablona_NABIDKA_PROJ_v9_' + L.toUpperCase() + '.docx'), b);
    const sym = await symbolyASablona(b);
    const rozdil = so.sablonaSymbolyRozdil(symCz, sym);
    vse[i] = { soubor: 'Sablona_NABIDKA_PROJ_v9_' + L.toUpperCase() + '.docx', zdroj: path.basename(v8L),
      vady: await dg.docxXmlVady(b.slice().buffer), symbolu: sym.length, ubylo: rozdil.ubylo, pribylo: rozdil.pribylo };
  }
  let prob = 0;
  vse.forEach(v => {
    const vada = v.vady.length + ((v.ubylo || []).length) + ((v.pribylo || []).length);
    prob += vada;
    console.log((vada ? '✗ ' : '✓ ') + v.soubor + ' — symbolů ' + v.symbolu + (v.zdroj ? ' (z ' + v.zdroj + ')' : (v.prelozeno ? ', přeloženo ' + v.prelozeno : ''))
      + (v.vady.length ? '\n    vady XML: ' + v.vady.join('; ') : '')
      + ((v.ubylo || []).length || (v.pribylo || []).length ? '\n    proti CZ: +' + (v.pribylo || []).join(',') + ' −' + (v.ubylo || []).join(',') : ''));
  });
  console.log('\nVýstup: ' + VYSTUP + ' (vstup ' + path.basename(v8) + ')');
  process.exit(prob ? 1 : 0);
}

/* ---------- PROJ v11: hlavička, zkratka SP, objednatel (#935 HPR1) ----------
 *   node nastroje/vyrob_sablony.js --proj-v11 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_NABIDKA_PROJ_v10.docx (+ _EN/_DE/_FR)
 * Výstup: Sablona_NABIDKA_PROJ_v11.docx (+ _EN/_DE/_FR)
 * Podle e-mailu D. Sikory 19. 12. 2026 (rozhodnutí J. V. 21. 12. kartou):
 *  1. Hlavička: v4–v10 měly hodnotu v témž běhu jako popisek („Datum: {{DATUM}}",
 *     „Název akce: {{NAZEV_AKCE}}", „Číslo nabídky:{{CISLO_NABIDKY}}") — hodnota
 *     stála na místě popisku a dědila jeho podtržení; pod názvem akce byl ještě
 *     titul {{PROJ_TITUL_STUDIE}} / {{PROJ_TITUL_CINNOSTI}}. v11: odstavec
 *     „popisek ⇥ hodnota" s visacím odsazením 3540 (jako řádek Objednatel),
 *     podtržený jen popisek; název akce tučně 14 b. verzálkami, číslo nabídky
 *     tučně, adresa tučně, datum obyčejně. Titul pod názvem akce zmizí (oba symboly
 *     vyřazené, SABLONA_SYMBOLY_VYRAZENE.nabidkaProj).
 *  2. Zkratka studie ST → SP: nadpis „… (ST):" a buňka „ST" rozsahu studie.
 *  3. CZ: „objednavateli / Objednavatel" → „objednateli / Objednatel" (věta
 *     o zaslání dokumentace, znění jako online nabídka).
 *  4. J. V. 21. 12. (náhled): z úvodní strany pryč tvary vpravo u fotky —
 *     žlutý rámeček „POHLED NA OBJEKT" (Text Box 99) a čárkovaný obdélník
 *     (Rectangle 114); celý běh s mc:AlternateContent (wps i záloha VML).
 * Jazykové v11 vznikají přímo z jazykové v10 (popisky zůstanou v jazyce
 * souboru). Nečekaná stavba = chyba, nic se nehádá. */
const PROJ_V11_HLAVICKA = [
  { sym: 'DATUM', u: true, b: false, hodnota: { b: false } },
  { sym: 'NAZEV_AKCE', u: true, b: true, hodnota: { b: true, sz: 28, caps: true } },
  { sym: 'CISLO_NABIDKY', u: true, b: false, hodnota: { b: true } },
  { sym: 'ADRESA', u: true, b: false, hodnota: { b: true } },
];
function projV11Beh(text, f) {
  const sz = f.sz || 24;
  return '<w:r><w:rPr>' + (f.b ? '<w:b/><w:bCs/>' : '') + (f.caps ? '<w:caps/>' : '')
    + '<w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/>' + (f.u ? '<w:u w:val="single"/>' : '')
    + '</w:rPr>' + (text === '\t' ? '<w:tab/>' : '<w:t xml:space="preserve">' + escTextu(text) + '</w:t>') + '</w:r>';
}
const PROJ_V11_TVARY_PRYC = ['Text Box 99', 'Rectangle 114'];
/* Odstraní běh, který nese jen tvar (mc:AlternateContent) se jménem `jmeno`
 * (wp:docPr name). Právě jeden výskyt, jinak chyba. */
function projV11BezTvaru(body, jmeno) {
  const zn = 'name="' + jmeno + '"';
  const i = body.indexOf(zn);
  if (i < 0 || body.indexOf(zn, i + 1) >= 0) chyba('PROJ: tvar „' + jmeno + '" čekám v šabloně právě jednou');
  const acZac = body.lastIndexOf('<mc:AlternateContent>', i);
  if (acZac < 0) chyba('PROJ: tvar „' + jmeno + '" není v mc:AlternateContent — nic nehádám');
  const re = /<(\/?)mc:AlternateContent>/g;
  re.lastIndex = acZac;
  let hl = 0, m, acKon = -1;
  while ((m = re.exec(body))) { hl += m[1] ? -1 : 1; if (!hl) { acKon = m.index + m[0].length; break; } }
  if (acKon < i) chyba('PROJ: tvar „' + jmeno + '": neuzavřený mc:AlternateContent');
  const rZac = Math.max(body.lastIndexOf('<w:r>', acZac), body.lastIndexOf('<w:r ', acZac));
  const mezi = body.slice(rZac, acZac).replace(/^<w:r(?:\s[^>]*)?>/, '');
  if (!/^(?:<w:rPr>(?:(?!<\/w:rPr>)[\s\S])*<\/w:rPr>)?$/.test(mezi) || !body.startsWith('</w:r>', acKon))
    chyba('PROJ: běh s tvarem „' + jmeno + '" nese i něco jiného — nic nehádám');
  return body.slice(0, rZac) + body.slice(acKon + '</w:r>'.length);
}
function projV11(xml, L) {
  const t = tělo(xml);
  let body = t.body;
  const sym = dg.klicePlaceholderu(body);
  if (sym.indexOf('PROJ_TITUL_CINNOSTI') < 0 || sym.indexOf('PROJ_TITUL_STUDIE') < 0)
    chyba('PROJ: vstup nemá titul {{PROJ_TITUL_STUDIE}} / {{PROJ_TITUL_CINNOSTI}} — není PROJ v7–v10, nebo už je v11');
  if (sym.indexOf('PROJ_DALSI_UJEDNANI_NAZEV') < 0) chyba('PROJ: vstup není PROJ v9+ (chybí DALŠÍ UJEDNÁNÍ)');
  const pPr = '<w:pPr><w:pStyle w:val="Bezmezer"/><w:spacing w:before="120"/><w:ind w:left="3540" w:hanging="3540"/></w:pPr>';
  PROJ_V11_TVARY_PRYC.forEach(j => { body = projV11BezTvaru(body, j); });
  /* titul pod názvem akce pryč (samostatný odstavec se symbolem) */
  {
    const sp = odstavceSTextem(body, x => x.trim() === '{{PROJ_TITUL_CINNOSTI}}');
    if (sp.length !== 1) chyba('PROJ: čekám právě jeden odstavec {{PROJ_TITUL_CINNOSTI}}, je jich ' + sp.length);
    body = body.slice(0, sp[0].zac) + body.slice(sp[0].kon);
  }
  for (const h of PROJ_V11_HLAVICKA) {
    const S = '{{' + h.sym + '}}';
    const sp = odstavceSTextem(body, x => x.indexOf(S) > 0);
    if (sp.length !== 1) chyba('PROJ: čekám právě jeden odstavec hlavičky s popiskem a ' + S + ', je jich ' + sp.length + ' — nic nehádám');
    const tx = textBehu(body.slice(sp[0].zac, sp[0].kon)).replace(/\u00a0/g, ' ');
    const popisek = tx.slice(0, tx.indexOf(S)).replace(/\s+$/, '');
    const zbytek = tx.slice(tx.indexOf(S) + S.length).replace(/\{\{PROJ_TITUL_STUDIE\}\}/, '').trim();
    if (!/:$/.test(popisek) || popisek.length > 40) chyba('PROJ: popisek před ' + S + ' nekončí dvojtečkou: „' + popisek + '"');
    if (zbytek) chyba('PROJ: za ' + S + ' zbyl text „' + zbytek + '" — nic nehádám');
    const p = '<w:p>' + pPr + projV11Beh(popisek, { u: h.u, b: h.b }) + projV11Beh('\t', {}) + projV11Beh(S, h.hodnota) + '</w:p>';
    body = body.slice(0, sp[0].zac) + p + body.slice(sp[0].kon);
  }
  /* zkratka studie ST → SP */
  body = nahradVOdstavcich(body, 'nadpis rozsahu studie „… (ST)"', x => {
    const i = x.indexOf('(ST)');
    return i >= 0 && /^[^{]{5,60}\(ST\)\s*:?\s*$/.test(x.trim()) ? [i + 1, i + 3] : null;
  }, 'SP');
  body = nahradVOdstavcich(body, 'buňka „ST" rozsahu studie', x => (x.trim() === 'ST' ? [x.indexOf('ST'), x.indexOf('ST') + 2] : null), 'SP');
  if (L === 'cz') {
    const sp = odstavceSTextem(body, x => /objednavateli na emailovou adresu\. Objednavatel má/.test(x));
    if (sp.length !== 1) chyba('PROJ: čekám právě jednu větu „… objednavateli na emailovou adresu. Objednavatel má …", je jich ' + sp.length);
    let p = body.slice(sp[0].zac, sp[0].kon);
    const tx = textBehu(p), A = 'objednavateli na emailovou adresu. Objednavatel', i = tx.indexOf(A);
    p = prepisUsekOdstavce(p, i, i + A.length, 'objednateli na e-mailovou adresu. Objednatel');
    body = body.slice(0, sp[0].zac) + p + body.slice(sp[0].kon);
  }
  const zb = dg.klicePlaceholderu(body).filter(k => /^PROJ_TITUL_/.test(k));
  if (zb.length) chyba('PROJ: v šabloně zůstal titul ' + zb.join(', '));
  if (/objednavatel/i.test(textPrvku(body))) chyba('PROJ: v šabloně zůstalo slovo „objednavatel"');
  return t.pred + body + t.po;
}
async function hlavniV11() {
  if (!PODKLADY) { console.error('Použití: node nastroje/vyrob_sablony.js --proj-v11 <složka podkladů> [výstupní složka]'); process.exit(2); }
  const v10 = path.join(PODKLADY, 'Sablona_NABIDKA_PROJ_v10.docx');
  if (!fs.existsSync(v10)) chyba('Chybí vstupní šablona ' + v10);
  if (!fs.existsSync(VYSTUP)) fs.mkdirSync(VYSTUP, { recursive: true });
  const cz = await vyrob(v10, x => projV11(x, 'cz'));
  fs.writeFileSync(path.join(VYSTUP, 'Sablona_NABIDKA_PROJ_v11.docx'), cz);
  const symCz = await symbolyASablona(cz);
  const vse = [{ soubor: 'Sablona_NABIDKA_PROJ_v11.docx', vady: await dg.docxXmlVady(cz.slice().buffer), symbolu: symCz.length }];
  for (const L of JAZYKY) {
    const vL = path.join(PODKLADY, 'Sablona_NABIDKA_PROJ_v10_' + L.toUpperCase() + '.docx');
    if (!fs.existsSync(vL)) chyba('Chybí vstupní šablona ' + vL + ' — jazykové v11 se strojově nepřekládají');
    const b = await vyrob(vL, x => projV11(x, L));
    const soubor = 'Sablona_NABIDKA_PROJ_v11_' + L.toUpperCase() + '.docx';
    fs.writeFileSync(path.join(VYSTUP, soubor), b);
    const s = await symbolyASablona(b);
    const r = so.sablonaSymbolyRozdil(symCz, s);
    vse.push({ soubor, vady: await dg.docxXmlVady(b.slice().buffer), symbolu: s.length, ubylo: r.ubylo, pribylo: r.pribylo });
  }
  let prob = 0;
  vse.forEach(v => {
    const vada = v.vady.length + (v.ubylo || []).length + (v.pribylo || []).length;
    prob += vada;
    console.log((vada ? '✗ ' : '✓ ') + v.soubor + ' — symbolů ' + v.symbolu
      + (v.vady.length ? '\n    vady XML: ' + v.vady.join('; ') : '')
      + ((v.ubylo || []).length || (v.pribylo || []).length ? '\n    proti CZ: +' + v.pribylo.join(',') + ' −' + v.ubylo.join(',') : ''));
  });
  console.log('\nVýstup: ' + VYSTUP + ' (vstup ' + path.basename(v10) + ')');
  process.exit(prob ? 1 : 0);
}

/* ---------- CN v18: číslo stránky v záhlaví jako pole PAGE (PG #4) ----------
 *   node nastroje/vyrob_sablony.js --cn-v18 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_NABIDKA_CN_v17.docx (+ _EN/_DE/_FR, jsou-li ve složce)
 * Výstup: Sablona_NABIDKA_CN_v18.docx (+ _EN/_DE/_FR)
 * Diagnostika testovacího sezení (19. 11. 2026): v CN OCK v9–v17 je číslo
 * stránky v záhlaví (header*.xml, textové pole w:txbxContent) pevný text „1",
 * ne pole PAGE — každá vytištěná stránka měla „1". CN v18 = v17, v níž se
 * běh s textem „1" v textovém poli záhlaví nahradí polem PAGE:
 *   fldChar begin · instrText " PAGE \* MERGEFORMAT " · separate · „1" · end
 * — každý ze sledu běhů nese vlastnosti (w:rPr) původního běhu, takže písmo
 * a velikost zůstanou. Tělo dokumentu ani nic jiného se nemění. Textové pole
 * bývá v záhlaví dvakrát (mc:AlternateContent: wps + VML záloha) — nahradí
 * se v obou. Nic se nehádá: záhlaví, které pole PAGE už má, běh „1" mimo
 * textové pole, víc běhů „1" v jednom textovém poli nebo žádný = chyba. */
const CN_V18_POLE = ' PAGE \\* MERGEFORMAT ';
function cnV18Beh(rPr, obsah) { return '<w:r>' + rPr + obsah + '</w:r>'; }
function cnV18(xml) {
  if (/<w:instrText\b[^>]*>\s*PAGE\b|<w:fldSimple\b[^>]*w:instr="\s*PAGE\b/.test(xml)) chyba('CN: záhlaví už pole PAGE má — není co doplnit');
  const reBeh = /<w:r(?:\s[^>]*)?>((?:(?!<\/w:r>)[\s\S])*?)<\/w:r>/g;
  const jedna = vnitrek => {
    const rPr = (vnitrek.match(/^\s*<w:rPr>[\s\S]*?<\/w:rPr>/) || [''])[0];
    const zbytek = vnitrek.slice(rPr.length).trim();
    return /^<w:t(?:\s[^>]*)?>\s*1\s*<\/w:t>$/.test(zbytek) ? rPr.trim() : null;
  };
  /* běh „1" mimo textové pole = něco jiného než diagnostikovaná vada */
  const mimo = xml.replace(/<w:txbxContent\b[\s\S]*?<\/w:txbxContent>/g, '');
  let m, n = 0;
  while ((m = reBeh.exec(mimo))) if (jedna(m[1]) != null) n++;
  if (n) chyba('CN: běh s textem „1" stojí v záhlaví mimo textové pole (' + n + '×) — nic nehádám');
  let pocet = 0;
  const out = xml.replace(/<w:txbxContent\b[\s\S]*?<\/w:txbxContent>/g, tb => {
    let vTomto = 0;
    const novy = tb.replace(reBeh, (beh, vnitrek) => {
      const rPr = jedna(vnitrek);
      if (rPr == null) return beh;
      vTomto++;
      return cnV18Beh(rPr, '<w:fldChar w:fldCharType="begin"/>')
        + cnV18Beh(rPr, '<w:instrText xml:space="preserve">' + CN_V18_POLE + '</w:instrText>')
        + cnV18Beh(rPr, '<w:fldChar w:fldCharType="separate"/>')
        + cnV18Beh(rPr, '<w:t>1</w:t>')
        + cnV18Beh(rPr, '<w:fldChar w:fldCharType="end"/>');
    });
    if (vTomto > 1) chyba('CN: v jednom textovém poli záhlaví je ' + vTomto + '× běh „1" — nic nehádám');
    pocet += vTomto;
    return novy;
  });
  return { xml: out, pocet };
}
/* Celý soubor: header*.xml s textovým polem a během „1" (1–2 výskyty na díl —
 * wps + VML záloha), aspoň jeden díl; jinak chyba. document.xml beze změny. */
async function cnV18Soubor(bajty, popis, L) {
  const polozky = await dg.zipPrecti(bajty);
  let celkem = 0, kancelar = [];
  if (L && L !== 'cz') {   // SB (NPT-N4): popisky IČ/Tel. v bloku Kancelář jazykové verze
    const d = polozky.find(p => p.nazev === 'word/document.xml');
    if (!d) chyba(popis + ': chybí word/document.xml');
    let r;
    try { r = cnV18Kancelar(dec.decode(d.data), L); } catch (e) { chyba(popis + ' ' + e.message); }
    d.data = enc.encode(r.xml); kancelar = r.zmeny;
  }
  for (const p of polozky) {
    if (!/^word\/header\d*\.xml$/.test(p.nazev)) continue;
    const xml = dec.decode(p.data);
    if (!/<w:txbxContent\b/.test(xml)) continue;
    let r;
    try { r = cnV18(xml); } catch (e) { chyba(popis + ' ' + p.nazev + ': ' + e.message); }
    if (r.pocet > 2) chyba(popis + ' ' + p.nazev + ': ' + r.pocet + '× běh „1" v textových polích — čekám 1 (nebo 2 se zálohou VML)');
    if (r.pocet) { p.data = enc.encode(r.xml); celkem += r.pocet; }
  }
  if (!celkem) chyba(popis + ': v záhlaví není textové pole s pevným číslem stránky „1" — nic nehádám');
  return { bajty: new Uint8Array(await dg.zipZapis(polozky).arrayBuffer()), pocet: celkem, kancelar };
}
/* ---------- CN v18 EN/DE/FR: popisky „IČ:" a „Tel.:" v bloku Kancelář (SB, NPT-N4) ----------
 * Rozhodnutí J. V. 21. 11. 2026: v jazykové CN zůstávalo v podpisovém bloku
 * Kancelář česky „IČ: …" a „Tel.: …" (pevný text šablony), kdežto náhled je
 * překládá. v18 EN/DE/FR je přeloží STEJNĚ jako náhled: popisek se bere
 * z NW_TEXT.kIco / kTel přes nwPreloz (src/nahled_word.js = slovník aplikace),
 * ne natvrdo — EN „Company ID (IČ):" / „Phone:", DE „Identifikationsnummer
 * (IČ):" / „Tel.:", FR „Numéro d’identification (IČ) :" / „Tél. :".
 * Blok = odstavce za nadpisem „Kancelář:" (v jazyce souboru, též ze slovníku)
 * do prvního prázdného odstavce. Změní se jen úvodní popisek v prvním w:t
 * odstavce; číslo, telefon, rPr i zbytek dokumentu zůstanou. Nic se nehádá:
 * nadpis Kancelář ne právě jednou, popisek ne právě jednou nebo rozdělený
 * mezi běhy = chyba. Česká šablona se nemění. Řádek SVĚTLÍKY se nepřidává. */
let NW = null;
const nwModul = () => NW || (NW = require(path.join(SRC, 'nahled_word.js')));
const popisekPred = s => String(s).split('{{')[0].replace(/\s+$/, '');
function cnV18KancelarPopisky(L) {
  const nw = nwModul();
  const nadpisCz = nw.NW_TEXT.kancelar;
  return { nadpis: nw.nwPreloz(nadpisCz, L), popisky: ['kIco', 'kTel'].map(k => ({
    cz: popisekPred(nw.NW_TEXT[k]), cil: popisekPred(nw.nwPreloz(nw.NW_TEXT[k], L)) })) };
}
function cnV18Kancelar(xml, L) {
  if (!L || L === 'cz') return { xml, zmeny: [] };
  const P = cnV18KancelarPopisky(L);
  /* „IČ:" překládá slovník ve všech jazycích; „Tel.:" smí zůstat (DE „Tel.:") */
  if (P.popisky[0].cil === P.popisky[0].cz) chyba('CN ' + L + ': slovník nezná popisek „' + P.popisky[0].cz + '" — nic nehádám');
  const reP = /<w:p\b(?:(?!<\/w:p>)[\s\S])*?<\/w:p>|<w:p\b[^>]*\/>/g;
  const odst = [];
  let m;
  while ((m = reP.exec(xml))) odst.push({ zac: m.index, kon: m.index + m[0].length, xml: m[0], text: textBehu(m[0]) });
  const norm = s => String(s).replace(/\u00a0/g, ' ').trim();
  const iNad = odst.map((o, i) => i).filter(i => norm(odst[i].text) === norm(P.nadpis));
  if (iNad.length !== 1) chyba('CN ' + L + ': nadpis bloku „' + P.nadpis + '" je v dokumentu ' + iNad.length + '× (čekám 1) — nic nehádám');
  const blok = [];
  for (let i = iNad[0] + 1; i < odst.length && norm(odst[i].text) !== ''; i++) blok.push(odst[i]);
  const zmeny = [];
  let out = xml;
  /* od konce, ať platí pozice */
  const nahrady = [];
  for (const p of P.popisky) {
    const jeCil = o => norm(o.text).startsWith(norm(p.cil) + ' ');
    const jeCz = o => norm(o.text).startsWith(p.cz + ' ');
    const kde = blok.filter(jeCz);
    if (!kde.length && p.cil !== p.cz && blok.some(jeCil)) chyba('CN ' + L + ': popisek „' + p.cil + '" v bloku Kancelář už je — není co překládat');
    if (kde.length !== 1) chyba('CN ' + L + ': v bloku Kancelář čekám právě jeden řádek „' + p.cz + ' …", je jich ' + kde.length + ' — nic nehádám');
    if (p.cil === p.cz) { zmeny.push(p.cz + ' (stejné)'); continue; }
    const o = kde[0];
    let hotovo = false;
    const novy = o.xml.replace(/(<w:t)(?:\s[^>]*)?(>)([^<]*)(<\/w:t>)/, (x, a, b, t, c) => {
      if (!t.startsWith(p.cz)) return x;
      hotovo = true;
      return a + ' xml:space="preserve"' + b + escTextu(p.cil) + t.slice(p.cz.length) + c;
    });
    if (!hotovo) chyba('CN ' + L + ': popisek „' + p.cz + '" je v bloku Kancelář rozdělený mezi běhy — nic nehádám');
    nahrady.push({ zac: o.zac, kon: o.kon, xml: novy });
    zmeny.push(p.cz + ' → ' + p.cil);
  }
  nahrady.sort((a, b) => b.zac - a.zac).forEach(n => { out = out.slice(0, n.zac) + n.xml + out.slice(n.kon); });
  return { xml: out, zmeny };
}
async function hlavniV18() {
  if (!PODKLADY) { console.error('Použití: node nastroje/vyrob_sablony.js --cn-v18 <složka podkladů> [výstupní složka]'); process.exit(2); }
  if (!fs.existsSync(VYSTUP)) fs.mkdirSync(VYSTUP, { recursive: true });
  let prob = 0, hotovo = 0;
  for (const L of ['cz'].concat(JAZYKY)) {
    const pr = L === 'cz' ? '' : '_' + L.toUpperCase();
    const vstup = path.join(PODKLADY, 'Sablona_NABIDKA_CN_v17' + pr + '.docx');
    if (!fs.existsSync(vstup)) { console.log('– ' + path.basename(vstup) + ' ve složce není — přeskočeno'); continue; }
    const b17 = new Uint8Array(fs.readFileSync(vstup));
    const r = await cnV18Soubor(b17, path.basename(vstup), L);
    const soubor = path.join(VYSTUP, 'Sablona_NABIDKA_CN_v18' + pr + '.docx');
    fs.writeFileSync(soubor, r.bajty);
    const vady = await dg.docxXmlVady(r.bajty.slice().buffer);
    const rozdil = so.sablonaSymbolyRozdil(await symbolyASablona(b17), await symbolyASablona(r.bajty));
    const doc = async b => dec.decode((await dg.zipPrecti(b)).find(p => p.nazev === 'word/document.xml').data);
    /* tělo = v17 znak po znaku; u EN/DE/FR jen s přeloženými popisky Kancelář */
    const telo = cnV18Kancelar(await doc(b17), L).xml === (await doc(r.bajty));
    const cs = dg.docxCisloStrankyXml((await dg.zipPrecti(r.bajty)).filter(p => /^word\/(header|footer)\d*\.xml$/.test(p.nazev))
      .map(p => ({ nazev: p.nazev, xml: dec.decode(p.data) })));
    const vada = vady.length + rozdil.ubylo.length + rozdil.pribylo.length + (telo ? 0 : 1) + (cs.pole ? 0 : 1);
    prob += vada; hotovo++;
    console.log((vada ? '✗ ' : '✓ ') + path.basename(soubor) + ' — pole PAGE: ' + r.pocet + '× (textové pole záhlaví)'
      + (r.kancelar.length ? '; Kancelář: ' + r.kancelar.join(', ') : '')
      + (vady.length ? '\n    vady XML: ' + vady.join('; ') : '') + (telo ? '' : '\n    document.xml se změnil!')
      + (rozdil.ubylo.length || rozdil.pribylo.length ? '\n    symboly proti v17: +' + rozdil.pribylo.join(',') + ' −' + rozdil.ubylo.join(',') : ''));
  }
  if (!hotovo) chyba('Ve složce ' + PODKLADY + ' není žádná Sablona_NABIDKA_CN_v17*.docx');
  console.log('\nVýstup: ' + VYSTUP);
  process.exit(prob ? 1 : 0);
}

/* ---------- CN v14: platební podmínky z platebního kalendáře OCK ----------
 * V CN v13 je kapitola III. tabulka o jednom sloupci: tmavý řádek „Cena díla
 * je splatná v následujících dílčích splátkách:" a pod ním tři orámované
 * řádky s pevnými větami (odrážky a, b, c): 1. dílčí doklad s
 * {{PODM_ZALOHA1_PROC}}, 2. dílčí s {{PODM_FAKTURA2_PROC}} a konečný. Věty
 * teď skládá aplikace (kryciPlatebniSymboly), takže v14 nese:
 *   {{PLATBY_SPLATKY_ZAC}} [hlavička z v13] [a) {{PODM_PLATEBNI_KALENDAR}}] {{PLATBY_SPLATKY_KON}}
 *   {{PLATBY_MESICNE_ZAC}} [Způsob fakturace:] [{{PODM_FAKTURACE_MESICNE}}] {{PLATBY_MESICNE_KON}}
 * Řádek kalendáře má odstavec věty z v13 (odrážka, odsazení, písmo prvního
 * běhu); věta o měsíční fakturaci totéž bez odrážky. Kopie řádků nenesou
 * w14:paraId, ať se identifikátory v dokumentu nezdvojí. Když tabulka nemá
 * čekanou stavbu, skončí chybou — nic se nehádá. */
function radkyTabulky(tab) {
  const re = /<(\/?)w:(tbl|tr)(?=[\s>/])[^>]*?(\/?)>/g;
  const out = [];
  let hloubka = 0, zac = -1, m;
  while ((m = re.exec(tab))) {
    const [cely, konec, tag, samo] = m;
    if (samo === '/') continue;
    if (tag === 'tbl') { hloubka += konec ? -1 : 1; continue; }
    if (hloubka !== 1) continue;                               // řádky vnořených tabulek ne
    if (!konec) zac = m.index;
    else if (zac >= 0) { out.push(tab.slice(zac, m.index + cely.length)); zac = -1; }
  }
  return out;
}
const CN_HLAVICKA_SPLATEK = 'Cena díla je splatná v následujících dílčích splátkách:';
const CN_HLAVICKA_MESICNE = 'Způsob fakturace:';
/* Word píše za jednopísmennou předložkou nezlomitelnou mezeru („v následujících"). */
const bezNbsp = s => String(s).replace(/ /g, ' ');
const CN_HLAVICKA_SPLATEK_RE = new RegExp('(<w:t(?:\\s[^>]*)?>)' + CN_HLAVICKA_SPLATEK.split(' ').join('(?: |\\u00a0|&#160;)') + '(</w:t>)');
function cnV14(xml) {
  const t = tělo(xml);
  let body = t.body;
  const sym = dg.klicePlaceholderu(body);
  if (sym.indexOf('PODM_PLATEBNI_KALENDAR') >= 0) chyba('CN: šablona už platební kalendář {{PODM_PLATEBNI_KALENDAR}} má — není co doplnit');
  if (sym.indexOf('KAP_IV_ZAC') < 0) chyba('CN: vstup není CN v13 (chybí značky kapitol {{KAP_…}}) — nejdřív vyrobte v13');
  const top = prvkyTela(body);
  const tabulky = top.filter(el => {
    if (el.tag !== 'tbl') return false;
    const k = dg.klicePlaceholderu(body.slice(el.zac, el.kon));
    return k.indexOf('PODM_ZALOHA1_PROC') >= 0 && k.indexOf('PODM_FAKTURA2_PROC') >= 0;
  });
  if (tabulky.length !== 1)
    chyba('CN: čekám právě jednu tabulku s větami o dílčích dokladech ({{PODM_ZALOHA1_PROC}}, {{PODM_FAKTURA2_PROC}}), je jich ' + tabulky.length);
  const el = tabulky[0];
  const tab = body.slice(el.zac, el.kon);
  const radky = radkyTabulky(tab);
  const tblPr = (tab.match(/<w:tblPr>[\s\S]*?<\/w:tblPr>/) || [''])[0];
  const tblGrid = (tab.match(/<w:tblGrid>[\s\S]*?<\/w:tblGrid>/) || [''])[0];
  const maSym = (r, k) => dg.klicePlaceholderu(r).indexOf(k) >= 0;
  if (radky.length !== 4 || !tblPr || !tblGrid || bezNbsp(textPrvku(radky[0])) !== CN_HLAVICKA_SPLATEK
      || !maSym(radky[1], 'PODM_ZALOHA1_PROC') || !maSym(radky[2], 'PODM_FAKTURA2_PROC') || !/konečný daňový doklad/.test(textPrvku(radky[3])))
    chyba('CN: tabulka vět o dílčích dokladech nemá čekanou stavbu (hlavička „' + CN_HLAVICKA_SPLATEK + '" a tři řádky vět)');
  const odstavce = (radky[1].match(/<w:p[\s>](?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g) || []);
  const pVeta = odstavce.find(p => maSym(p, 'PODM_ZALOHA1_PROC'));
  const pPr = pVeta ? (pVeta.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [''])[0] : '';
  const rPr = pVeta ? (pVeta.replace(pPr, '').match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [''])[0] : '';
  if (!pVeta || !/<w:numPr>/.test(pPr) || !rPr)
    chyba('CN: odstavec věty o 1. dílčím dokladu nemá čekanou stavbu (odrážka, písmo běhu)');
  const bezId = s => s.replace(/\sw14:(?:paraId|textId)="[^"]*"/g, '');
  const odstavec = (vlastnosti, jmeno) => '<w:p>' + vlastnosti + '<w:r>' + rPr + '<w:t xml:space="preserve">{{' + jmeno + '}}</w:t></w:r></w:p>';
  const radekKalendare = radky[1].replace(pVeta, () => odstavec(pPr, 'PODM_PLATEBNI_KALENDAR'));
  const pPrBezOdrazky = pPr.replace(/<w:numPr>[\s\S]*?<\/w:numPr>/, '').replace(/<w:ind\s[^>]*\/>/, '');
  const radekMesicne = bezId(radky[1].replace(pVeta, () => odstavec(pPrBezOdrazky, 'PODM_FAKTURACE_MESICNE')));
  const hlavickaMesicne = bezId(radky[0].replace(CN_HLAVICKA_SPLATEK_RE, (x, a, b) => a + CN_HLAVICKA_MESICNE + b));
  if (textPrvku(hlavickaMesicne) !== CN_HLAVICKA_MESICNE) chyba('CN: text hlavičky „' + CN_HLAVICKA_SPLATEK + '" není v jednom běhu — nic nehádám');
  const splatky = '<w:tbl>' + tblPr + tblGrid + radky[0] + radekKalendare + '</w:tbl>';
  const mesicne = '<w:tbl>' + tblPr + tblGrid + hlavickaMesicne + radekMesicne + '</w:tbl>';
  body = body.slice(0, el.zac) + znacka('PLATBY_SPLATKY_ZAC') + splatky + znacka('PLATBY_SPLATKY_KON')
    + znacka('PLATBY_MESICNE_ZAC') + mesicne + znacka('PLATBY_MESICNE_KON') + body.slice(el.kon);
  return t.pred + body + t.po;
}

/* Odstavec bez atributů (w14:paraId, rsid…) — kopie odstavce ze vzoru nesmí
 * v dokumentu zopakovat id, které už v něm je. */
const odstavecBezId = p => p.replace(/^<w:p\b[^>]*>/, '<w:p>');

/* CENOVÁ TABULKA ČINNOSTI VE STAVBĚ VZORU (K18-N92). Cenové tabulky šablony
 * PROJ mají jeden řádek: vlevo nadpis, popis a „bez DPH", vpravo částka.
 * Vlastnosti tabulky, řádku, buněk, odstavců i písma se berou ze vzoru; texty
 * jsou nové a odstavce se skládají znovu (bez id). Vzor jiné stavby = chyba,
 * nic se nehádá. `texty` = [nadpis, popis]; „bez DPH" se opíše ze vzoru. */
/* CN v15: řádky levé a pravé boční stěny pod řádek „boční stěny". Kopie
 * řádku bez w14:paraId / w14:textId (Word si je doplní; dvojí id hlásí). */
function cnV15(xml) {
  const i = xml.indexOf('{{TS_USAZENI_BOCNI}}');
  if (i < 0 || xml.indexOf('{{TS_USAZENI_BOCNI}}', i + 1) >= 0) chyba('CN v14: symbol {{TS_USAZENI_BOCNI}} není právě jednou');
  if (xml.indexOf('TS_USAZENI_LEVA') >= 0) chyba('vstup už řádky levé a pravé boční stěny má');
  const zac = Math.max(xml.lastIndexOf('<w:tr ', i), xml.lastIndexOf('<w:tr>', i));
  const kon = xml.indexOf('</w:tr>', i) + '</w:tr>'.length;
  const radek = xml.slice(zac, kon);
  if ((radek.match(/<w:tr[\s>]/g) || []).length !== 1 || radek.indexOf('USAZENÍ OCK – BOČNÍ STĚNY') < 0)
    chyba('CN v14: řádek „USAZENÍ OCK – BOČNÍ STĚNY" nemá očekávanou stavbu');
  const kopie = (popis, symbol) => radek.replace(/\sw14:(paraId|textId)="[^"]*"/g, '')
    .replace('USAZENÍ OCK – BOČNÍ STĚNY', popis).replace('{{TS_USAZENI_BOCNI}}', '{{' + symbol + '}}');
  return xml.slice(0, kon) + kopie('USAZENÍ OCK – LEVÁ BOČNÍ STĚNA', 'TS_USAZENI_LEVA')
    + kopie('USAZENÍ OCK – PRAVÁ BOČNÍ STĚNA', 'TS_USAZENI_PRAVA') + xml.slice(kon);
}

/* CN v16 (#560). Pomocníci: přejmenování symbolu i rozděleného do běhů
 * (tagy mezi znaky zůstanou, písmena se přepíšou v prvním textovém úseku)
 * a text odstavců první buňky (první w:t odstavce dostane text, ostatní
 * se vyprázdní; formát zůstane). */
function cnPrejmenujSymbol(xml, stary, novy) {
  let n = 0;
  const out = xml.replace(/\{(?:<[^>]+>)*\{((?:<[^>]+>|[A-Z0-9_])+)\}(?:<[^>]+>)*\}/g, (cele, vnitrek) => {
    if (vnitrek.replace(/<[^>]+>/g, '') !== stary) return cele;
    n++;
    let vlozeno = false;
    return cele.split(/(<[^>]+>)/).map(t => {
      if (t.startsWith('<')) return t;
      const i = t.search(/[A-Z0-9_]/);
      if (i < 0) return t;
      const bez = t.replace(/[A-Z0-9_]/g, '');
      if (vlozeno) return bez;
      vlozeno = true;
      return t.slice(0, i).replace(/[A-Z0-9_]/g, '') + novy + t.slice(i).replace(/[A-Z0-9_]/g, '');
    }).join('');
  });
  return { xml: out, n };
}
function cnBunkaTexty(radek, texty) {
  const m = radek.match(/<w:tc[\s>][\s\S]*?<\/w:tc>/);
  if (!m) chyba('CN v16: řádek bez buňky');
  let i = 0;
  const tc = m[0].replace(/<w:p[\s>][\s\S]*?<\/w:p>/g, odst => {
    if (!/<w:t[\s>]/.test(odst)) return odst;
    const text = i < texty.length ? texty[i] : '';
    i++;
    let prvni = true;
    return odst.replace(/<w:t(\s[^>]*)?>[\s\S]*?<\/w:t>/g, () => {
      if (!prvni) return '<w:t></w:t>';
      prvni = false;
      return '<w:t xml:space="preserve">' + dg.docxEsc(text) + '</w:t>';
    });
  });
  if (!i) chyba('CN v16: první buňka řádku nemá text');
  /* Méně odstavců než textů: zbylé texty do posledního odstavce (mezerou). */
  if (i < texty.length) return cnBunkaTexty(radek, texty.slice(0, i - 1).concat([texty.slice(i - 1).join(' ')]));
  return radek.replace(m[0], tc);
}
const cnBezId = r => r.replace(/\sw14:(paraId|textId)="[^"]*"/g, '');
function cnRadekSe(xml, symbol) {
  const re = new RegExp('\\{(?:<[^>]+>)*\\{(?:<[^>]+>)*' + symbol.split('').join('(?:<[^>]+>)*') + '(?:<[^>]+>)*\\}(?:<[^>]+>)*\\}', 'g');
  const nalezy = [];
  let m;
  while ((m = re.exec(xml))) nalezy.push(m.index);
  if (nalezy.length !== 1) chyba('CN v15: symbol {{' + symbol + '}} není právě jednou (' + nalezy.length + '×) — nic nehádám');
  const i = nalezy[0];
  const zac = Math.max(xml.lastIndexOf('<w:tr ', i), xml.lastIndexOf('<w:tr>', i));
  const kon = xml.indexOf('</w:tr>', i) + '</w:tr>'.length;
  const radek = xml.slice(zac, kon);
  if ((radek.match(/<w:tr[\s>]/g) || []).length !== 1) chyba('CN v15: řádek se symbolem {{' + symbol + '}} nemá očekávanou stavbu');
  return { zac, kon, radek };
}
const CN16_TS = [['POČET A ROZMĚR', 'TS_MUSTKY_ROZMER'], ['PODLAHA', 'TS_MUSTKY_PODLAHA'], ['ZÁBRADLÍ', 'TS_MUSTKY_ZABRADLI'],
  ['KOTVENÍ MŮSTKŮ', 'TS_MUSTKY_KOTVENI'], ['SLOUPY NAVÍC', 'TS_MUSTKY_SLOUPY']];
function cnV16(xml) {
  if (/TS_MUSTKY_ROZMER|CENA_MUSTKY_BEZ_DPH/.test(xml.replace(/<[^>]+>/g, ''))) chyba('vstup už sekci MŮSTKY má (je to v16?)');
  /* 1) sekce MŮSTKY za řádkem soklu */
  const sokl = cnRadekSe(xml, 'TS_SOKL');
  const textR = r => r.replace(/<[^>]+>/g, '').trim();
  const iHl = xml.lastIndexOf('DOPLŇKOVÉ KONSTRUKCE', sokl.zac);
  if (iHl < 0) chyba('CN v15: nad řádkem soklu chybí pruh „DOPLŇKOVÉ KONSTRUKCE"');
  const hz = Math.max(xml.lastIndexOf('<w:tr ', iHl), xml.lastIndexOf('<w:tr>', iHl));
  const hk = xml.indexOf('</w:tr>', iHl) + '</w:tr>'.length;
  const pruh = xml.slice(hz, hk);
  if (textR(pruh) !== 'DOPLŇKOVÉ KONSTRUKCE' || /\{\{/.test(textR(pruh))) chyba('CN v15: pruh DOPLŇKOVÉ KONSTRUKCE nemá očekávanou stavbu');
  if (textR(sokl.radek).indexOf('OPLECHOVÁNÍ SOKLU PROHLUBNĚ') !== 0) chyba('CN v15: řádek {{TS_SOKL}} nemá popisek OPLECHOVÁNÍ SOKLU PROHLUBNĚ');
  const pruhNovy = cnBezId(pruh).replace('DOPLŇKOVÉ KONSTRUKCE', 'MŮSTKY MEZI BUDOVOU A OCK');
  const radkyTs = CN16_TS.map(([popis, sym]) => {
    const r = cnBunkaTexty(cnBezId(sokl.radek), [popis]);
    const p = cnPrejmenujSymbol(r, 'TS_SOKL', sym);
    if (p.n !== 1) chyba('CN v15: v řádku soklu není symbol {{TS_SOKL}}');
    return p.xml;
  }).join('');
  xml = xml.slice(0, sokl.kon) + pruhNovy + radkyTs + xml.slice(sokl.kon);
  /* 2) cenová tabulka */
  const cena = cnRadekSe(xml, 'CENA_BEZ_DPH');
  const pred = cnRadekSe(xml, 'CENA_PRED_SLEVOU');
  if (!(pred.kon <= cena.zac)) chyba('CN v15: řádek „Cena před slevou" nestojí nad řádkem {{CENA_BEZ_DPH}}');
  if (textR(cena.radek).indexOf('VÝTAHOVÁ ŠACHTA') !== 0) chyba('CN v15: řádek {{CENA_BEZ_DPH}} nezačíná „VÝTAHOVÁ ŠACHTA"');
  const klon = (sym, texty) => {
    let r = cnBezId(cena.radek);
    if (texty) r = cnBunkaTexty(r, texty);
    const p = cnPrejmenujSymbol(r, 'CENA_BEZ_DPH', sym);
    if (p.n !== 1) chyba('CN v15: v cenovém řádku není {{CENA_BEZ_DPH}}');
    return p.xml;
  };
  const sachta = klon('CENA_SACHTA_BEZ_DPH', null);
  const mustky = klon('CENA_MUSTKY_BEZ_DPH', ['MŮSTKY MEZI BUDOVOU A OCK', 'rozsah dodávky dle Technické části nabídky - MŮSTKY MEZI BUDOVOU A OCK']);
  const celkem = klon('CENA_BEZ_DPH_CELKEM', ['CENA CELKEM', 'výtahová šachta a můstky mezi budovou a OCK']);
  const puvodni = cnPrejmenujSymbol(cena.radek, 'CENA_BEZ_DPH', 'CENA_BEZ_DPH_SACHTA').xml;
  return xml.slice(0, pred.zac) + sachta + mustky + xml.slice(pred.zac, cena.zac) + puvodni + celkem + xml.slice(cena.kon);
}

/* CN v17 (VS-E4 #570): smyčky šachet nad v16 — viz hlavička souboru. */
const cnZnackaRadek = (radek, text) => {
  let prvni = true;
  return cnBezId(radek).replace(/<w:t(\s[^>]*)?>[\s\S]*?<\/w:t>/g, () => {
    if (!prvni) return '<w:t></w:t>';
    prvni = false;
    return '<w:t xml:space="preserve">' + dg.docxEsc(text) + '</w:t>';
  });
};
function cnRadekSTextem(xml, text) {
  const i = xml.indexOf('>' + text + '<');
  if (i < 0 || xml.indexOf('>' + text + '<', i + 1) >= 0) chyba('CN v16: pruh „' + text + '" není právě jednou (v jednom běhu) — nic nehádám');
  const zac = Math.max(xml.lastIndexOf('<w:tr ', i), xml.lastIndexOf('<w:tr>', i));
  const kon = xml.indexOf('</w:tr>', i) + '</w:tr>'.length;
  const radek = xml.slice(zac, kon);
  if ((radek.match(/<w:tr[\s>]/g) || []).length !== 1 || radek.replace(/<[^>]+>/g, '').trim() !== text || /\{\{/.test(radek))
    chyba('CN v16: pruh „' + text + '" nemá očekávanou stavbu');
  return { zac, kon, radek };
}
function cnV17(xml, L) {
  const pruhZakl = L && L !== 'cz' ? tr('ZÁKLADNÍ PARAMETRY ŠACHTY', L) : 'ZÁKLADNÍ PARAMETRY ŠACHTY';
  const ciste = xml.replace(/<[^>]+>/g, '');
  if (/SACHTA_NAZEV|\{#sachty\}/.test(ciste)) chyba('vstup už smyčku šachet má (je to v17?)');
  if (!/CENA_SACHTA_BEZ_DPH/.test(ciste) || !/TS_MUSTKY_SLOUPY/.test(ciste)) chyba('vstup není CN v16 (chybí {{CENA_SACHTA_BEZ_DPH}} nebo {{TS_MUSTKY_SLOUPY}}) — nejdřív vyrobte v16');
  /* 1) obchodní část: řádek šachty mezi značkami před řádek CENA_SACHTA_BEZ_DPH */
  const sachta = cnRadekSe(xml, 'CENA_SACHTA_BEZ_DPH');
  const p = cnPrejmenujSymbol(cnBunkaTexty(cnBezId(sachta.radek), ['{{SACHTA_NAZEV}}', '{{SACHTA_POPIS}}']), 'CENA_SACHTA_BEZ_DPH', 'SACHTA_CENA_BEZ_DPH');
  if (p.n !== 1) chyba('CN v16: v řádku šachty není {{CENA_SACHTA_BEZ_DPH}}');
  xml = xml.slice(0, sachta.zac) + cnZnackaRadek(sachta.radek, '{#sachty}') + p.xml + cnZnackaRadek(sachta.radek, '{/sachty}') + xml.slice(sachta.zac);
  /* 2) CENA CELKEM: odstavec „šachet celkem" pod popis (kopie posledního odstavce s textem první buňky) */
  const celkem = cnRadekSe(xml, 'CENA_BEZ_DPH_CELKEM');
  const tc = (celkem.radek.match(/<w:tc[\s>][\s\S]*?<\/w:tc>/) || [])[0];
  const odst = tc ? (tc.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) || []).filter(o => /<w:t[\s>]/.test(o)) : [];
  if (!odst.length) chyba('CN v16: první buňka řádku CENA CELKEM nemá text');
  const vzor = odst[odst.length - 1];
  let prvni = true;
  const novy = vzor.replace(/^<w:p\b[^>]*>/, '<w:p>').replace(/<w:t(\s[^>]*)?>[\s\S]*?<\/w:t>/g, () => {
    if (!prvni) return '<w:t></w:t>';
    prvni = false;
    return '<w:t xml:space="preserve">{{SACHTY_CELKEM_POPIS}}</w:t>';
  });
  const tcNovy = tc.replace(vzor, vzor + novy);
  xml = xml.slice(0, celkem.zac) + celkem.radek.replace(tc, tcNovy) + xml.slice(celkem.kon);
  /* 3) technická část: ZÁKLADNÍ PARAMETRY ŠACHTY … MŮSTKY (konec = řádek TS_MUSTKY_SLOUPY) */
  const zakl = cnRadekSTextem(xml, pruhZakl);
  const sloupy = cnRadekSe(xml, 'TS_MUSTKY_SLOUPY');
  if (!(zakl.kon <= sloupy.zac)) chyba('CN v16: řádek {{TS_MUSTKY_SLOUPY}} nestojí pod pruhem ' + pruhZakl);
  const nadpis = cnBezId(zakl.radek).replace('>' + pruhZakl + '<', '>{{SACHTA_TS_NAZEV}}<');
  xml = xml.slice(0, zakl.zac) + cnZnackaRadek(zakl.radek, '{#sachty}') + nadpis
    + xml.slice(zakl.zac, sloupy.kon) + cnZnackaRadek(sloupy.radek, '{/sachty}') + xml.slice(sloupy.kon);
  return xml;
}

/* CN USAZENÍ (C1 #582, 11. 11. 2026): jednotné nadpisy řádků usazení OCK
 * v jazykové CN v16/v17. Kotva = symbol {{TS_USAZENI_*}} ve druhé buňce;
 * nadpis je text první buňky (jeden odstavec, i rozdělený do víc běhů —
 * cnBunkaTexty dá celý text do prvního w:t, písmo a stavba řádku zůstanou).
 * Starý text musí být přesně ten očekávaný (CN_USAZENI_STARE) nebo už nový,
 * jinak chyba — nic se nehádá. Nový text = slovník aplikace (tr). */
const CN_USAZENI = [['TS_USAZENI_CELNI', 'USAZENÍ OCK – ČELNÍ STĚNA'], ['TS_USAZENI_BOCNI', 'USAZENÍ OCK – BOČNÍ STĚNY'],
  ['TS_USAZENI_LEVA', 'USAZENÍ OCK – LEVÁ BOČNÍ STĚNA'], ['TS_USAZENI_PRAVA', 'USAZENÍ OCK – PRAVÁ BOČNÍ STĚNA'],
  ['TS_USAZENI_ZADNI', 'USAZENÍ OCK – ZADNÍ STĚNA']];
const CN_USAZENI_STARE = {
  de: { TS_USAZENI_CELNI: 'BEFESTIGUNG DES SCHACHTGERÜSTS - VORDERWAND', TS_USAZENI_BOCNI: 'BEFESTIGUNG DES SCHACHTGERÜSTS - SEITENWÄNDE',
    TS_USAZENI_ZADNI: 'BEFESTIGUNG DES SCHACHTGERÜSTS - RÜCKWAND' },
  en: { TS_USAZENI_CELNI: 'SHAFT STRUCTURE FIXING - FRONT WALL', TS_USAZENI_BOCNI: 'SHAFT STRUCTURE FIXING - SIDE WALLS',
    TS_USAZENI_ZADNI: 'SHAFT STRUCTURE FIXING - REAR WALL' },
};
const usazeniText = s => String(s).replace(/\u00a0/g, ' ').trim();
function cnUsazeniNadpisy(xml) {
  return CN_USAZENI.map(([sym]) => {
    const r = cnRadekSe(xml, sym);
    const tc = (r.radek.match(/<w:tc[\s>][\s\S]*?<\/w:tc>/) || [])[0];
    const odst = tc ? (tc.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) || []).filter(o => /<w:t[\s>]/.test(o)) : [];
    if (odst.length !== 1) chyba('CN usazení: první buňka řádku {{' + sym + '}} nemá právě jeden odstavec s textem (' + odst.length + ') — nic nehádám');
    return { sym, r, text: usazeniText(textBehu(odst[0])) };
  });
}
function cnUsazeni(xml, L) {
  const stare = CN_USAZENI_STARE[L];
  if (!stare) chyba('CN usazení: jazyk „' + L + '" se neopravuje (jen ' + Object.keys(CN_USAZENI_STARE).join(', ') + ')');
  const nahrazeno = [], uzSpravne = [];
  for (const [sym, cz] of CN_USAZENI) {
    const novy = tr(cz, L);
    if (!novy || novy === cz) chyba('CN usazení: slovník nemá překlad „' + cz + '" (' + L + ')');
    const n = cnUsazeniNadpisy(xml).find(x => x.sym === sym);
    if (n.text === novy) { uzSpravne.push(sym + ': ' + novy); continue; }
    if (!stare[sym] || n.text !== stare[sym])
      chyba('CN usazení: nadpis řádku {{' + sym + '}} je „' + n.text + '", čekám ' + (stare[sym] ? '„' + stare[sym] + '" nebo ' : '') + '„' + novy + '" — nic nehádám');
    xml = xml.slice(0, n.r.zac) + cnBunkaTexty(n.r.radek, [novy]) + xml.slice(n.r.kon);
    nahrazeno.push(sym + ': „' + n.text + '" → „' + novy + '"');
  }
  return { xml, nahrazeno, uzSpravne };
}
/* JAZYKOVÁ v17 ze zveřejněné v16 téhož jazyka (C1 #582): u DE/EN nejdřív
 * cnUsazeni, pak cnV17 s kotvou v jazyce souboru. Vrátí i rozdíly textu
 * v17 bez řádků smyčky proti (opravené) v16 — prázdné = znak po znaku stejné. */
const CN17_SMYCKA_TEXT = t => /\{#sachty\}|\{\/sachty\}|\{\{SACHT[AY]_/.test(t);
async function cnV17TextRozdil(v16, v17) {
  const a = await dg.docxTextSablony(v16.slice().buffer);
  const b = (await dg.docxTextSablony(v17.slice().buffer)).filter(t => !CN17_SMYCKA_TEXT(t));
  const r = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) r.push('#' + i + ' „' + (a[i] || '') + '" ≠ „' + (b[i] || '') + '"');
  return r;
}
async function cnV17Jazyk(bajty16, L) {
  let v16 = bajty16, nahrazeno = [];
  if (CN_USAZENI_STARE[L]) { const u = await cnUsazeniSoubor(bajty16, L); v16 = u.bajty; nahrazeno = u.nahrazeno; }
  const v17 = await vyrobZBajtu(v16, x => cnV17(x, L), 'CN v16 ' + L);
  return { bajty: v17, nahrazeno, rozdilV16: await cnV17TextRozdil(v16, v17) };
}
/* Soubor: cnUsazeni nad document.xml + tvrdé kontroly; při vadě chyba (nic se nevrátí).
 * `uprava` jen pro testy kontrol (src/test_cn_usazeni.js) — výchozí cnUsazeni. */
async function cnUsazeniSoubor(bajty, L, uprava) {
  let v = null;
  const po = await vyrobZBajtu(bajty, x => { v = (uprava || cnUsazeni)(x, L); return v.xml; });
  const [symPred, symPo] = [await symbolyASablona(bajty), await symbolyASablona(po)];
  if (symPred.join('|') !== symPo.join('|')) chyba('CN usazení: symboly před a po se liší — nic nezapisuji');
  const vady = await dg.docxXmlVady(po.slice().buffer);
  if (vady.length) chyba('CN usazení: vady XML: ' + vady.join('; '));
  const [tPred, tPo] = [await dg.docxTextSablony(bajty.slice().buffer), await dg.docxTextSablony(po.slice().buffer)];
  if (tPred.length !== tPo.length) chyba('CN usazení: počet odstavců textu se změnil (' + tPred.length + ' → ' + tPo.length + ')');
  const zmeny = [];
  tPred.forEach((t, i) => { if (t !== tPo[i]) zmeny.push('„' + usazeniText(t) + '" → „' + usazeniText(tPo[i]) + '"'); });
  const cekane = v.nahrazeno.map(x => x.replace(/^[A-Z_]+: /, ''));
  if (zmeny.length !== cekane.length || zmeny.some((z, i) => z !== cekane[i]))
    chyba('CN usazení: text se změnil i mimo nadpisy usazení (' + zmeny.length + ' změn, čekáno ' + cekane.length + ') — nic nezapisuji');
  const stare = Object.values(CN_USAZENI_STARE[L]);
  const zbylo = tPo.filter(t => stare.some(s => usazeniText(t).indexOf(s) >= 0));
  if (zbylo.length) chyba('CN usazení: starý nadpis zůstal v textu: ' + zbylo.join(' | '));
  return { bajty: po, nahrazeno: v.nahrazeno, uzSpravne: v.uzSpravne };
}

function cenovaTabulka(vzor, texty, symbol) {
  const tblPr = (vzor.match(/<w:tblPr>[\s\S]*?<\/w:tblPr>/) || [''])[0];
  const tblGrid = (vzor.match(/<w:tblGrid>[\s\S]*?<\/w:tblGrid>/) || [''])[0];
  const radky = vzor.match(/<w:tr[\s>][\s\S]*?<\/w:tr>/g) || [];
  const bunky = radky.length === 1 ? (radky[0].match(/<w:tc[\s>][\s\S]*?<\/w:tc>/g) || []) : [];
  const odstavce = b => b.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) || [];
  const vlevo = bunky.length === 2 ? odstavce(bunky[0]) : [], vpravo = bunky.length === 2 ? odstavce(bunky[1]) : [];
  if (!tblPr || !tblGrid || vlevo.length < 3 || vpravo.length < 1)
    chyba('PROJ: vzorová cenová tabulka nemá čekanou stavbu (jeden řádek, vlevo nadpis–popis–„bez DPH", vpravo částka)');
  const trPr = (radky[0].match(/<w:trPr>[\s\S]*?<\/w:trPr>/) || [''])[0];
  const tcPr = b => (b.match(/<w:tcPr>[\s\S]*?<\/w:tcPr>/) || [''])[0];
  const pPr = p => (p.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [''])[0];
  const rPr = p => (p.replace(/<w:pPr>[\s\S]*?<\/w:pPr>/, '').match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [''])[0];
  const odst = (vz, text) => '<w:p>' + pPr(vz) + '<w:r>' + rPr(vz) + '<w:t xml:space="preserve">'
    + dg.docxEsc(text) + '</w:t></w:r></w:p>';
  return '<w:tbl>' + tblPr + tblGrid + '<w:tr>' + trPr
    + '<w:tc>' + tcPr(bunky[0]) + odst(vlevo[0], texty[0]) + odst(vlevo[1], texty[1]) + odst(vlevo[2], textPrvku(vlevo[2])) + '</w:tc>'
    + '<w:tc>' + tcPr(bunky[1]) + odst(vpravo[0], symbol) + '</w:tc>'
    + '</w:tr></w:tbl>';
}

/* CENA GEODETICKÉHO ZAMĚŘENÍ V PROJ v4 (K18-N92). Pod seznam geodetického
 * zaměření (v3 ho má v ROZŠÍŘENÉ NABÍDCE bez nadpisu i bez ceny) přijde blok
 * {{CENA_GEODET_ZAC}}, mezera, cenová tabulka a {{CENA_GEODET_KON}}. Symbol
 * je podoba `…_BLOK` (nabidka_proj.js): prázdná, když se geodetické zaměření
 * nenabízí, takže blok zmizí a dokument vypadá jako z v3. Texty nadpisu
 * a popisu jsou tytéž jako v online nabídce (NABIDKA_PROJ_DEF), vzor stavby je
 * tabulka ceny IČ — tatáž, ze které bere v3 rekapitulaci. Blok stojí hned za
 * seznamem, jako u IČ: plovoucí seznam se tak ukotví k mezeře a cenová
 * tabulka jde pod něj. Šablona, která cenu geodetu už má, druhou nedostane. */
function projV4CenaGeodetu(body) {
  const symbol = NABIDKA_PROJ_CENA_SYMBOL.geodet;
  const sym = dg.klicePlaceholderu(body);
  if (sym.indexOf(symbol) >= 0 || sym.indexOf(symbol + '_BLOK') >= 0) return body;
  const seznam = NABIDKA_PROJ_DEF.find(b => b.typ === 'seznam' && b.sekce === 'geodet');
  const cena = NABIDKA_PROJ_DEF.find(b => b.typ === 'cena' && b.sekce === 'geodet');
  if (!seznam || !cena) chyba('nabidka_proj.js nemá blok geodetického zaměření — nemám odkud vzít texty');
  const top = prvkyTela(body);
  const txt = el => textPrvku(body.slice(el.zac, el.kon));
  const iSeznam = top.findIndex(el => el.tag === 'tbl' && seznam.radky.every(r => txt(el).indexOf(r) >= 0));
  if (iSeznam < 0) chyba('PROJ: nenašel jsem seznam geodetického zaměření („' + seznam.radky.join('" / „')
    + '") — nevím, kam patří jeho cena');
  const iVzor = top.findIndex(el => el.tag === 'tbl' && dg.klicePlaceholderu(body.slice(el.zac, el.kon)).indexOf('PROJ_CENA_IC') >= 0);
  if (iVzor < 0) chyba('PROJ: nenašel jsem vzor cenové tabulky (IČ) pro cenu geodetického zaměření');
  const tabulka = cenovaTabulka(body.slice(top[iVzor].zac, top[iVzor].kon), [cena.nadpis, cena.popis], '{{' + symbol + '_BLOK}}');
  /* Mezera jako u vzoru: prázdný odstavec, který stojí před tabulkou ceny IČ. */
  const pred = top[iVzor - 1];
  const mezera = (pred && pred.tag === 'p' && !txt(pred)) ? odstavecBezId(body.slice(pred.zac, pred.kon))
    : '<w:p><w:pPr><w:pStyle w:val="Bezmezer"/></w:pPr></w:p>';
  const blok = znacka('CENA_GEODET_ZAC') + mezera + tabulka + znacka('CENA_GEODET_KON');
  return body.slice(0, top[iSeznam].kon) + blok + body.slice(top[iSeznam].kon);
}

/* ---------- přepis textu odstavce přes hranice běhů (1. 10. 2026) ----------
 * Rozhodnutí J. V. k návrhu SoD (Q5, Q6): v šablonách smluv v2 se mění
 * symbol pokuty ve větě o prodlení zhotovitele a pevné datum ve větě
 * o podkladech dodavatele výtahu. Word dělí text odstavce do běhů (<w:r>)
 * podle revizí a kontroly pravopisu — datum „19.06.2026" leží v šabloně SoD
 * realizace ve třech bězích („19", „.06.202", „6") a tečka za ním ve čtvrtém.
 * Znaky spojeného textu odstavce se proto mapují na běhy: náhrada přijde do
 * běhu, ve kterém úsek začíná (s jeho formátováním), ze zbylých běhů se
 * znaky úseku jen vypustí. Vlastnosti odstavce, ostatní běhy i jejich text
 * zůstávají, jak jsou. */
const escTextu = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function prepisUsekOdstavce(odst, zac, kon, nahrada) {
  const re = /<w:t(\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
  const uzly = [];
  let T = 0, m;
  while ((m = re.exec(odst))) {
    const text = dg.xmlUnesc(m[2]);
    uzly.push({ zac: m.index, kon: m.index + m[0].length, attr: m[1] || '', t: T, text });
    T += text.length;
  }
  if (!(zac >= 0 && kon > zac && kon <= T)) chyba('přepis odstavce: úsek ' + zac + '–' + kon + ' leží mimo jeho text (' + T + ' znaků)');
  let novy = odst;
  for (let i = uzly.length - 1; i >= 0; i--) {              // odzadu, ať sedí pozice
    const n = uzly[i];
    const a = Math.max(zac, n.t) - n.t, b = Math.min(kon, n.t + n.text.length) - n.t;
    if (a >= b) continue;                                     // běh úsek nenese
    const prvni = zac >= n.t && zac < n.t + n.text.length;
    const text = n.text.slice(0, a) + (prvni ? nahrada : '') + n.text.slice(b);
    const attr = (/^\s|\s$/.test(text) && !/xml:space=/.test(n.attr)) ? n.attr + ' xml:space="preserve"' : n.attr;
    novy = novy.slice(0, n.zac) + '<w:t' + attr + '>' + escTextu(text) + '</w:t>' + novy.slice(n.kon);
  }
  return novy;
}
/* Nejvnitřnější odstavce dokumentu, jejichž spojený text splní podmínku.
 * Podmínka dostane text s nezlomitelnými mezerami převedenými na obyčejné
 * (Word je píše za jednopísmennou předložkou: „V případě", „z ceny"). */
function odstavceSTextem(xml, podminka) {
  return dg.odstavcoveSpany(xml).filter(sp => {
    const p = xml.slice(sp.zac, sp.kon);
    return !/<w:p(?:\s[^>]*[^/])?>/.test(p.replace(/^<w:p(?:\s[^>]*)?>/, '')) && podminka(dg.odstavecText(p).replace(/\u00a0/g, ' '));
  });
}
/* Symbol ve větě vybrané podle textu (Q5/Q6): PRÁVĚ JEDEN odstavec se
 * symbolem `stary`, jehož text vyhovuje `jeVeta`, a v něm symbol právě
 * jednou — jinak chyba, nic se nehádá. Ostatní výskyty symbolu (věta
 * o prodlení zákazníka s placením) zůstávají. */
function prepojSymbolVety(body, kde, popisVety, jeVeta, stary, novy) {
  const s = '{{' + stary + '}}';
  const sp = odstavceSTextem(body, t => t.indexOf(s) >= 0 && jeVeta(t));
  if (sp.length !== 1) chyba(kde + ': čekám právě jednu větu ' + popisVety + ' se symbolem ' + s + ', je jich ' + sp.length + ' — nic nehádám');
  const p = body.slice(sp[0].zac, sp[0].kon);
  const t = dg.odstavecText(p);
  const i = t.indexOf(s);
  if (t.indexOf(s, i + 1) >= 0) chyba(kde + ': symbol ' + s + ' je ve větě ' + popisVety + ' víckrát — nic nehádám');
  return body.slice(0, sp[0].zac) + prepisUsekOdstavce(p, i, i + s.length, '{{' + novy + '}}') + body.slice(sp[0].kon);
}

/* ---------- SoD PROJ v2: seznam plateb jedním symbolem ----------
 * + POKUTA ZA PRODLENÍ ZHOTOVITELE (rozhodnutí J. V. 1. 10. 2026, Q6): ve větě
 * „V případě prodlení zhotovitele s plněním dle bodu III. … {{…}} % z ceny
 * části Díla v prodlení" stál symbol pokuty za prodlení s placením; v2 nese
 * pokutu za nedodržení termínu z krycího listu PROJ {{PODM_POKUTA_TERMIN_PROC}}
 * (pole „Smluvní pokuta – prodlení s odevzdáním"). Věta o prodlení objednatele
 * s úhradou zůstává s {{PODM_POKUTA_SPLATNOST_PROC}}. `zaznam` (nepovinný)
 * dostane popis provedených náhrad. */
function sodProjV2(xml, zaznam) {
  const t = tělo(xml);
  let body = t.body;
  const top = prvkyTela(body);
  const sym = dg.klicePlaceholderu(body);
  if (sym.indexOf('SODP_PLATEBNI_KALENDAR') >= 0) chyba('SoD PROJ: šablona už seznam plateb {{SODP_PLATEBNI_KALENDAR}} má');
  const idx = [1, 2, 3, 4, 5, 6, 7, 8].map(n => top.findIndex(el => el.tag === 'p'
    && dg.klicePlaceholderu(body.slice(el.zac, el.kon)).indexOf('SODP_PLATBA' + n + '_KC') >= 0));
  if (idx.some(i => i < 0)) chyba('SoD PROJ: nenašel jsem všech osm odstavců s {{SODP_PLATBA1_KC}} … {{SODP_PLATBA8_KC}}');
  if (idx.some((i, j) => j && i !== idx[j - 1] + 1)) chyba('SoD PROJ: odstavce plateb nejdou po sobě — nic nehádám');
  const vzor = body.slice(top[idx[0]].zac, top[idx[0]].kon);
  const pPr = (vzor.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [''])[0];
  const rPr = (vzor.replace(/<w:pPr>[\s\S]*?<\/w:pPr>/, '').match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [''])[0];
  const novy = '<w:p>' + pPr + '<w:r>' + rPr + '<w:t xml:space="preserve">{{SODP_PLATEBNI_KALENDAR}}</w:t></w:r></w:p>';
  body = body.slice(0, top[idx[0]].zac) + novy + body.slice(top[idx[7]].kon);
  const z = Array.isArray(zaznam) ? zaznam : [];
  z.push('osm odstavců plateb {{SODP_PLATBA1_KC}} … {{SODP_PLATBA8_KC}} → jeden {{SODP_PLATEBNI_KALENDAR}}');
  body = prepojSymbolVety(body, 'SoD PROJ', 'o prodlení zhotovitele', tx => /prodlení zhotovitele/i.test(tx),
    'PODM_POKUTA_SPLATNOST_PROC', 'PODM_POKUTA_TERMIN_PROC');
  z.push('věta o prodlení zhotovitele: {{PODM_POKUTA_SPLATNOST_PROC}} → {{PODM_POKUTA_TERMIN_PROC}}');
  return t.pred + body + t.po;
}

/* ---------- SoD realizace v2: splátky z krycího listu jedním symbolem ----------
 * (K18-N100, 1. 10. 2026) Čtyři odstavce „při uzavření … {{SOD_SPLATKA1_PROC}} %
 * z celkové ceny díla" … „zbývajících {{SOD_SPLATKA4_PROC}} %" nahradí jeden
 * odstavec (stejná odrážka a písmo) se symbolem {{SOD_PLATEBNI_KALENDAR}};
 * aplikace ho zopakuje za každou splátku platebního kalendáře krycího listu
 * OCK (bez zálohy = bez věty o záloze, měsíční fakturace = jedna věta).
 *
 * Rozhodnutí J. V. 1. 10. 2026 k návrhu SoD:
 *   Q5 — ve větě „Zhotovitel se zavazuje zaplatit objednateli smluvní pokutu
 *        ve výši {{…}} % z ceny díla …" stál symbol pokuty za prodlení
 *        s placením; v2 nese pokutu za prodlení dodávky z krycího listu OCK
 *        {{PODM_POKUTA_DODAVKA_PROC}}. Věta o prodlení objednatele s placením
 *        zůstává s {{PODM_POKUTA_SPLATNOST_PROC}}.
 *   Q6 — pevné datum na konci věty „… k dodání kompletních finálních podkladů
 *        od dodavatele technologie výtahu … do DD.MM.RRRR." (v1: 19.06.2026)
 *        nahradí {{SOD_TERMIN_PODKLADY_VYTAH}} (pole krycího listu OCK).
 *        Datum se hledá vzorem v odstavci se {{SOD_TERMIN_PRIPRAVENOST}};
 *        když v něm není PRÁVĚ JEDNO a na konci věty o podkladech, skript
 *        skončí chybou.
 * Nic jiného se v šabloně nemění. `zaznam` (nepovinný) dostane popis
 * provedených náhrad. */
const DATUM_V_TEXTU_RE = /(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/g;
function sodRealDatumPodkladu(body) {
  const sp = odstavceSTextem(body, t => t.indexOf('{{SOD_TERMIN_PRIPRAVENOST}}') >= 0);
  if (sp.length !== 1) chyba('SoD realizace: čekám právě jednu větu se {{SOD_TERMIN_PRIPRAVENOST}} (stavební připravenost a podklady dodavatele výtahu), je jich ' + sp.length + ' — nic nehádám');
  const p = body.slice(sp[0].zac, sp[0].kon);
  const t = dg.odstavecText(p);
  const data = Array.from(t.matchAll(DATUM_V_TEXTU_RE));
  if (data.length !== 1) chyba('SoD realizace: ve větě o stavební připravenosti a podkladech dodavatele výtahu čekám právě jedno datum DD.MM.RRRR, je jich ' + data.length + ' — nic nehádám');
  const m = data[0];
  if (!/podklad/i.test(t.slice(0, m.index)) || !/^\s*\.?\s*$/.test(t.slice(m.index + m[0].length)))
    chyba('SoD realizace: datum ' + m[0] + ' není na konci věty o podkladech dodavatele výtahu („… do DD.MM.RRRR.") — nic nehádám');
  return { body: body.slice(0, sp[0].zac) + prepisUsekOdstavce(p, m.index, m.index + m[0].length, '{{SOD_TERMIN_PODKLADY_VYTAH}}') + body.slice(sp[0].kon),
    datum: m[0] };
}
function sodRealV2(xml, zaznam) {
  const t = tělo(xml);
  let body = t.body;
  const top = prvkyTela(body);
  const sym = dg.klicePlaceholderu(body);
  if (sym.indexOf('SOD_PLATEBNI_KALENDAR') >= 0) chyba('SoD realizace: šablona už seznam splátek {{SOD_PLATEBNI_KALENDAR}} má');
  if (sym.indexOf('SOD_TERMIN_PODKLADY_VYTAH') >= 0) chyba('SoD realizace: šablona už termín podkladů {{SOD_TERMIN_PODKLADY_VYTAH}} má');
  const idx = [1, 2, 3, 4].map(n => top.findIndex(el => el.tag === 'p'
    && dg.klicePlaceholderu(body.slice(el.zac, el.kon)).indexOf('SOD_SPLATKA' + n + '_PROC') >= 0));
  if (idx.some(i => i < 0)) chyba('SoD realizace: nenašel jsem všechny čtyři odstavce s {{SOD_SPLATKA1_PROC}} … {{SOD_SPLATKA4_PROC}}');
  if (idx.some((i, j) => j && i !== idx[j - 1] + 1)) chyba('SoD realizace: odstavce splátek nejdou po sobě — nic nehádám');
  const vzor = body.slice(top[idx[0]].zac, top[idx[0]].kon);
  const pPr = (vzor.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [''])[0];
  const rPr = (vzor.replace(/<w:pPr>[\s\S]*?<\/w:pPr>/, '').match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [''])[0];
  const novy = '<w:p>' + pPr + '<w:r>' + rPr + '<w:t xml:space="preserve">{{SOD_PLATEBNI_KALENDAR}}</w:t></w:r></w:p>';
  body = body.slice(0, top[idx[0]].zac) + novy + body.slice(top[idx[3]].kon);
  const z = Array.isArray(zaznam) ? zaznam : [];
  z.push('čtyři odstavce splátek {{SOD_SPLATKA1_PROC}} … {{SOD_SPLATKA4_PROC}} → jeden {{SOD_PLATEBNI_KALENDAR}}');
  body = prepojSymbolVety(body, 'SoD realizace', 'o prodlení zhotovitele („Zhotovitel se zavazuje zaplatit objednateli …")',
    tx => /zhotovitel se zavazuje zaplatit objednateli/i.test(tx), 'PODM_POKUTA_SPLATNOST_PROC', 'PODM_POKUTA_DODAVKA_PROC');
  z.push('věta o prodlení zhotovitele: {{PODM_POKUTA_SPLATNOST_PROC}} → {{PODM_POKUTA_DODAVKA_PROC}}');
  const dat = sodRealDatumPodkladu(body);
  body = dat.body;
  z.push('věta o podkladech dodavatele výtahu: pevné datum ' + dat.datum + ' → {{SOD_TERMIN_PODKLADY_VYTAH}}');
  return t.pred + body + t.po;
}

/* ---------- SoD realizace v3: režim DPH a skladné (18. 10. 2026) ----------
 * Viz hlavička souboru. Každá kotva musí být PRÁVĚ JEDNA — jinak chyba, nic
 * se nehádá. Text se přepisuje přes prepisUsekOdstavce: symbol stojí v běhu,
 * kde úsek začínal (jeho písmo), vlastnosti odstavce zůstávají. */
const SKLADNE_KC_RE = /\d[\d\s]*,-\s?Kč/g;
function sodRealV3(xml, zaznam) {
  const t = tělo(xml);
  let body = t.body;
  const sym = dg.klicePlaceholderu(body);
  ['SOD_DPH_REZIM', 'SOD_DPH_PROHLASENI', 'SOD_SKLADNE'].forEach(k => {
    if (sym.indexOf(k) >= 0) chyba('SoD realizace: šablona už symbol {{' + k + '}} má');
  });
  const z = Array.isArray(zaznam) ? zaznam : [];
  const jedna = (popis, podminka) => {
    const sp = odstavceSTextem(body, podminka);
    if (sp.length !== 1) chyba('SoD realizace: čekám právě jeden odstavec ' + popis + ', je jich ' + sp.length + ' — nic nehádám');
    const p = body.slice(sp[0].zac, sp[0].kon);
    return { sp: sp[0], p, t: dg.odstavecText(p).replace(/\u00a0/g, ' ') };
  };
  /* 1) věta o režimu DPH — celý odstavec */
  let o = jedna('o režimu DPH („DPH bude účtováno … přenesené daňové povinnosti")',
    tx => /^\s*DPH bude účtováno/.test(tx) && /přenesené daňové povinnosti/.test(tx));
  body = body.slice(0, o.sp.zac) + prepisUsekOdstavce(o.p, 0, o.t.length, '{{SOD_DPH_REZIM}}') + body.slice(o.sp.kon);
  z.push('čl. V: věta o režimu DPH → {{SOD_DPH_REZIM}}');
  /* 2) prohlášení o snížené sazbě — tělo za „3." */
  o = jedna('s prohlášením o snížené sazbě DPH („3. Objednatel prohlašuje, že objekt …")',
    tx => /Objednatel prohlašuje, že objekt/.test(tx) && /snížené sazby DPH/.test(tx));
  const zac = o.t.indexOf('Objednatel prohlašuje');
  if (!/^\s*3\.\s*$/.test(o.t.slice(0, zac))) chyba('SoD realizace: před prohlášením o snížené sazbě čekám jen číslo „3." — nic nehádám');
  body = body.slice(0, o.sp.zac) + prepisUsekOdstavce(o.p, zac, o.t.length, '{{SOD_DPH_PROHLASENI}}') + body.slice(o.sp.kon);
  z.push('čl. V odst. 3: prohlášení o snížené sazbě DPH → {{SOD_DPH_PROHLASENI}} (číslo „3." zůstává)');
  /* 3) skladné — pevná částka v Kč */
  o = jedna('o skladovacích poplatcích', tx => /skladovacích poplatků/.test(tx));
  const castky = Array.from(o.t.matchAll(SKLADNE_KC_RE));
  if (castky.length !== 1) chyba('SoD realizace: ve větě o skladovacích poplatcích čekám právě jednu částku „N,- Kč", je jich ' + castky.length + ' — nic nehádám');
  const m = castky[0];
  body = body.slice(0, o.sp.zac) + prepisUsekOdstavce(o.p, m.index, m.index + m[0].length, '{{SOD_SKLADNE}}') + body.slice(o.sp.kon);
  z.push('čl. VI: pevná částka skladného → {{SOD_SKLADNE}} (částku dosadí aplikace z Nastavení → Firma)');
  return t.pred + body + t.po;
}

/* ---------- SoD realizace v4: objednané příplatky v ceně díla (C6 #447, 21. 10. 2026) ----------
 *   node nastroje/vyrob_sablony.js --sod-real-v4 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_SOD_REALIZACE_v3.docx a jazykové Sablona_SOD_REALIZACE_v3_<EN|DE|FR>.docx
 *         (revidované znění na Disku 21. 10. 2026 — do nich se vloží přeložený blok);
 *         jazyk bez souboru v3 se přeloží slovníkem Sablona_SOD_REALIZACE_v3.preklad_<en|de|fr>.json
 *         (nastroje/preklad_sod.js) doplněným o SOD_REAL_V4_PREKLAD
 * Výstup: Sablona_SOD_REALIZACE_v4.docx + _EN/_DE/_FR
 * Cena díla = nabídka po slevě + objednané příplatky, DPH z celku
 * (podklady/SOD_V4_OBJEDNANE_PRIPLATKY_21_10.md ve větvi claude/controlling-c3).
 * V čl. V za odrážku „{{CENA_BEZ_DPH}} (bez DPH)" (celková cena díla) přibudou
 * tři SAMOSTATNÉ odstavce „z toho cena díla dle cenové nabídky č. … {{SOD_CENA_NABIDKY}}",
 * „objednané příplatky: ↵ {{SOD_PRIPLATKY_OBJEDNANE}}" a „příplatky celkem:
 * {{SOD_PRIPLATKY_KC}}" — bez objednaných příplatků je aplikace vrátí
 * v odstavcePryc a docxgen je odstraní celé, smlouva je pak jako v3. Odstavce
 * mají styl a zarovnání odrážky s cenou, bez odrážky (číslování článku se
 * neposune), odsazení na text odrážky; písmo běhu se symbolem ceny. v3 nemá
 * v článku o ceně CENA_PRED_SLEVOU ani SLEVA_* — není co přesouvat. */
const SOD_V4_ODSTAVCE = [
  'z toho cena díla dle cenové nabídky č. {{CISLO_NABIDKY}}: {{SOD_CENA_NABIDKY}} (bez DPH)',
  'objednané příplatky:\n{{SOD_PRIPLATKY_OBJEDNANE}}',
  'příplatky celkem: {{SOD_PRIPLATKY_KC}} (bez DPH)'];
/* Překlad nových odstavců (záznamy slovníku nastroje/preklad_sod.js; terminologie
 * jako revidované EN/DE/FR v3 na Disku — EN Work / price quotation / excl. VAT,
 * DE Werkpreis / Preisangebot / ohne MwSt., FR Ouvrage / offre de prix / HT;
 * příplatky jako sekce II. nabídky: surcharges / Zuschläge / suppléments). */
const SOD_REAL_V4_PREKLAD = [
  { cz: SOD_V4_ODSTAVCE[0],
    en: 'of which the price of the Work according to price quotation No. {{CISLO_NABIDKY}}: {{SOD_CENA_NABIDKY}} (excl. VAT)',
    de: 'davon Werkpreis gemäß Preisangebot Nr. {{CISLO_NABIDKY}}: {{SOD_CENA_NABIDKY}} (ohne MwSt.)',
    fr: 'dont prix de l’Ouvrage selon l’offre de prix n° {{CISLO_NABIDKY}} : {{SOD_CENA_NABIDKY}} (HT)',
    pozn: 'SoD v4 (C6): cena dle nabídky po slevě, bez objednaných příplatků' },
  { cz: SOD_V4_ODSTAVCE[1],
    en: 'ordered surcharges:\n{{SOD_PRIPLATKY_OBJEDNANE}}',
    de: 'bestellte Zuschläge:\n{{SOD_PRIPLATKY_OBJEDNANE}}',
    fr: 'suppléments commandés :\n{{SOD_PRIPLATKY_OBJEDNANE}}',
    pozn: 'SoD v4 (C6): seznam „název – cena", řádek na příplatek' },
  { cz: SOD_V4_ODSTAVCE[2],
    en: 'surcharges in total: {{SOD_PRIPLATKY_KC}} (excl. VAT)',
    de: 'Zuschläge insgesamt: {{SOD_PRIPLATKY_KC}} (ohne MwSt.)',
    fr: 'total des suppléments : {{SOD_PRIPLATKY_KC}} (HT)',
    pozn: 'SoD v4 (C6): součet objednaných příplatků (sleva se na ně neuplatní)' }];
const SOD_V4_SYMBOLY = ['SOD_CENA_NABIDKY', 'SOD_PRIPLATKY_KC', 'SOD_PRIPLATKY_OBJEDNANE'];
/* L = 'cz' (výchozí) nebo 'en' | 'de' | 'fr' — u jazykové v3 se vloží přeložené
 * odstavce za „{{CENA_BEZ_DPH}} (…)" (kotva v závorce v jazyce dokumentu). */
function sodRealV4(xml, zaznam, L) {
  L = L || 'cz';
  if (L !== 'cz' && JAZYKY.indexOf(L) < 0) chyba('SoD realizace: neznámý jazyk „' + L + '"');
  const t = tělo(xml);
  let body = t.body;
  const sym = dg.klicePlaceholderu(body);
  SOD_V4_SYMBOLY.forEach(k => { if (sym.indexOf(k) >= 0) chyba('SoD realizace: šablona už symbol {{' + k + '}} má — není co doplnit'); });
  const norm = s => String(s).replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  const sp = odstavceSTextem(body, tx => (L === 'cz' ? norm(tx) === '{{CENA_BEZ_DPH}} (bez DPH)' : /^\{\{CENA_BEZ_DPH\}\} \([^()]+\)$/.test(norm(tx))));
  if (sp.length !== 1) chyba('SoD realizace: v čl. V čekám právě jeden odstavec „{{CENA_BEZ_DPH}} (bez DPH)"' + (L === 'cz' ? '' : ' (v jazyce ' + L + ')') + ', je jich ' + sp.length + ' — nic nehádám');
  const p = body.slice(sp[0].zac, sp[0].kon);
  /* odstavec před ním je úvod článku o ceně („… dohodnutou cenu … ve výši") */
  const pred = prvkyTela(body.slice(0, sp[0].zac)).pop();
  const predText = pred ? norm(dg.odstavecText(body.slice(pred.zac, pred.kon))) : '';
  if (L === 'cz' && (!/dohodnutou cenu/.test(predText) || !/ve výši$/.test(predText))) chyba('SoD realizace: před odstavcem s cenou čekám úvod „… dohodnutou cenu … ve výši" — nic nehádám');
  if (docxVBunce(body, sp[0].zac)) chyba('SoD realizace: odstavec s cenou je v tabulce — nové odstavce mají být samostatné');
  const pPrM = p.match(/<w:pPr>[\s\S]*?<\/w:pPr>/);
  const pPr0 = (pPrM ? pPrM[0] : '<w:pPr></w:pPr>').replace(/<w:numPr>[\s\S]*?<\/w:numPr>/, '').replace(/<w:tabs>[\s\S]*?<\/w:tabs>/, '')
    .replace(/<w:ind\b[^>]*\/>/, '');
  const pPr = pPrSInd(pPr0, '<w:ind w:left="1080" w:right="340"/>');
  const behM = p.match(/<w:r\b[^>]*>(?:(?!<\/w:r>)[\s\S])*?\{\{CENA_BEZ_DPH\}\}[\s\S]*?<\/w:r>/);
  const rPrM = behM && behM[0].match(/<w:rPr>[\s\S]*?<\/w:rPr>/);
  const rPr = rPrM ? rPrM[0] : '';
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const odstavec = text => '<w:p>' + pPr + '<w:r>' + rPr + text.split('\n')
    .map(r => '<w:t xml:space="preserve">' + esc(r) + '</w:t>').join('<w:br/>') + '</w:r></w:p>';
  const texty = L === 'cz' ? SOD_V4_ODSTAVCE : SOD_REAL_V4_PREKLAD.map(z => z[L]);
  body = body.slice(0, sp[0].kon) + texty.map(odstavec).join('') + body.slice(sp[0].kon);
  (Array.isArray(zaznam) ? zaznam : []).push('čl. V: za „{{CENA_BEZ_DPH}} (bez DPH)" tři odstavce — cena dle nabídky {{SOD_CENA_NABIDKY}}, '
    + 'objednané příplatky {{SOD_PRIPLATKY_OBJEDNANE}}, příplatky celkem {{SOD_PRIPLATKY_KC}}');
  return t.pred + body + t.po;
}
/* <w:ind> na místo podle pořadí prvků w:pPr ve schématu OOXML (K6-W3):
 * za pStyle … spacing, před první z prvků, které jdou až po ind. */
const PPR_PO_IND = /<w:(?:contextualSpacing|mirrorIndents|suppressOverlap|jc|textDirection|textAlignment|textboxTightWrap|outlineLvl|divId|cnfStyle|rPr|sectPr|pPrChange)\b/;
function pPrSInd(pPr, ind) {
  const m = pPr.match(PPR_PO_IND);
  return m ? pPr.slice(0, m.index) + ind + pPr.slice(m.index) : pPr.replace('</w:pPr>', ind + '</w:pPr>');
}
function docxVBunce(xml, pos) {
  const pr = xml.slice(0, pos);
  return (pr.match(/<w:tc[\s>]/g) || []).length > (pr.match(/<\/w:tc>/g) || []).length;
}
async function hlavniSodRealV4() {
  if (!PODKLADY) { console.error('Použití: node nastroje/vyrob_sablony.js --sod-real-v4 <složka podkladů> [výstupní složka]'); process.exit(2); }
  const ps = require(path.join(__dirname, 'preklad_sod.js'));
  const vstup = path.join(PODKLADY, 'Sablona_SOD_REALIZACE_v3.docx');
  if (!fs.existsSync(vstup)) chyba('Chybí vstupní šablona ' + vstup);
  if (!fs.existsSync(VYSTUP)) fs.mkdirSync(VYSTUP, { recursive: true });
  const zaznam = [];
  const bajty = await vyrob(vstup, x => sodRealV4(x, zaznam));
  const zaklad = path.join(VYSTUP, 'Sablona_SOD_REALIZACE_v4');
  fs.writeFileSync(zaklad + '.docx', bajty);
  const vady = await dg.docxXmlVady(bajty.slice().buffer);
  const symV3 = await symbolyASablona(new Uint8Array(fs.readFileSync(vstup)));
  const sym = await symbolyASablona(bajty);
  const rozdil = so.sablonaSymbolyRozdil(symV3, sym);
  let prob = vady.length + rozdil.ubylo.length + (rozdil.pribylo.slice().sort().join() === SOD_V4_SYMBOLY.join() ? 0 : 1);
  console.log((prob ? '✗ ' : '✓ ') + 'Sablona_SOD_REALIZACE_v4.docx — symbolů ' + sym.length + ' (v3 ' + symV3.length + ')'
    + zaznam.map(r => '\n    vloženo: ' + r).join('')
    + '\n    proti v3 přibylo: ' + rozdil.pribylo.join(', ') + '; ubylo: ' + (rozdil.ubylo.join(', ') || 'nic')
    + (vady.length ? '\n    vady XML: ' + vady.join('; ') : '\n    XML: bez vad'));
  for (const L of JAZYKY) {
    /* Revidovaná jazyková v3 (Disk, Sablony) má přednost — do ní se vloží přeložený
     * blok a její znění zůstane; bez ní překlad slovníkem v3 (nastroje/preklad_sod.js). */
    const jazV3 = path.join(PODKLADY, 'Sablona_SOD_REALIZACE_v3_' + L.toUpperCase() + '.docx');
    if (fs.existsSync(jazV3)) {
      const zz = [];
      const b = await vyrob(jazV3, x => sodRealV4(x, zz, L));
      fs.writeFileSync(zaklad + '_' + L.toUpperCase() + '.docx', b);
      const t = await dg.docxTextSablony(b.slice().buffer);
      const symL = so.sablonaSymboly(t);
      const r = so.sablonaSymbolyRozdil(sym, symL);
      const rV3 = so.sablonaSymbolyRozdil(await symbolyASablona(new Uint8Array(fs.readFileSync(jazV3))), symL);
      const jaz = so.sablonaJazykOdhad(t);
      const vadyL = await dg.docxXmlVady(b.slice().buffer);
      const cesky = t.filter(x => /[áčďěíňóřšťúůýž]/i.test(x.replace(/\{\{[A-Z0-9_]+\}\}/g, '').replace(/(^|[^\p{L}])(IČO|IČ|DIČ|ČSN|ČKAIT)(?=[^\p{L}]|$)/gu, '$1')));
      const p = vadyL.length + r.pribylo.length + r.ubylo.length + (jaz.jazyk === L ? 0 : 1) + cesky.length
        + (rV3.ubylo.length || rV3.pribylo.slice().sort().join() !== SOD_V4_SYMBOLY.join() ? 1 : 0);
      prob += p;
      console.log((p ? '✗ ' : '✓ ') + 'Sablona_SOD_REALIZACE_v4_' + L.toUpperCase() + '.docx — z ' + path.basename(jazV3) + ' (revidované znění), jazyk '
        + jaz.jazyk + ' (' + Math.round(jaz.podil * 100) + ' %), proti CZ v4 +' + r.pribylo.length + ' −' + r.ubylo.length
        + ', proti své v3 +' + rV3.pribylo.length + ' −' + rV3.ubylo.length + (vadyL.length ? '\n    vady XML: ' + vadyL.join('; ') : ', XML bez vad')
        + cesky.map(x => '\n    česky: „' + x.slice(0, 80) + '"').join(''));
      continue;
    }
    const slV3 = path.join(PODKLADY, 'Sablona_SOD_REALIZACE_v3.preklad_' + L + '.json');
    if (!fs.existsSync(slV3)) chyba('Chybí slovník ' + slV3 + ' (Disk, složka Sablony, vedle v3)');
    const zaznamy = JSON.parse(fs.readFileSync(slV3, 'utf8'))
      .filter(z => !(z && SOD_REAL_V4_PREKLAD.some(n => n.cz === z.cz)))
      .concat(SOD_REAL_V4_PREKLAD.map(n => ({ cz: n.cz, [L]: n[L], pozn: n.pozn })));
    fs.writeFileSync(zaklad + '.preklad_' + L + '.json', JSON.stringify(zaznamy, null, 1) + '\n');
    const v = await ps.prelozSablonu(bajty, zaznamy, L);
    fs.writeFileSync(zaklad + '_' + L.toUpperCase() + '.docx', v.bajty);
    const r = so.sablonaSymbolyRozdil(sym, await symbolyASablona(v.bajty));
    prob += v.problemy.length;
    console.log((v.problemy.length ? '✗ ' : '✓ ') + 'Sablona_SOD_REALIZACE_v4_' + L.toUpperCase() + '.docx — přeloženo odstavců ' + v.prelozeno
      + ', jazyk ' + v.jazyk.jazyk + ' (' + Math.round(v.jazyk.podil * 100) + ' %), proti CZ v4 +' + r.pribylo.length + ' −' + r.ubylo.length
      + v.problemy.map(x => '\n    ' + x).join(''));
  }
  console.log('\nVýstup: ' + VYSTUP);
  process.exit(prob ? 1 : 0);
}

/* ---------- SoD realizace v5: víc šachet ve smlouvě (C2 #583, 11. 11. 2026) ----------
 *   node nastroje/vyrob_sablony.js --sod-real-v5 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_SOD_REALIZACE_v4.docx + _EN/_DE/_FR (revidovaná znění — nic
 *         se nepřekládá, úprava běží nad každým jazykovým souborem zvlášť)
 * Výstup: Sablona_SOD_REALIZACE_v5.docx + _EN/_DE/_FR
 * v5 = v4 + dva SAMOSTATNÉ odstavce, které nesou JEN symbol (nic k překladu):
 *   1. čl. II (předmět smlouvy): za první odstavec článku („Předmětem této
 *      smlouvy je dodávka a montáž …") odstavec {{SACHTY_SOD_PREDMET}} — styl
 *      a písmo toho odstavce, bez číslování (numId 0), odsazení na jeho text,
 *      zarovnání vlevo; číslování článku se neposune,
 *   2. čl. V (cena): za odstavec „z toho cena díla dle cenové nabídky …
 *      {{SOD_CENA_NABIDKY}}" odstavec {{SACHTY_SOD_ROZPIS}} (stavba odstavce
 *      rozpisu v4). Celková cena {{CENA_BEZ_DPH}} tak zůstává první a věta
 *      „… a to ve výši" ukazuje dál na ni; rozpis šachet stojí pod cenou
 *      nabídky (bez objednaných příplatků ten řádek zmizí a rozpis jde hned
 *      pod celkovou cenu), objednané příplatky až za ním.
 * Aplikace (sod.js sodSachtySymboly) u jedné šachty vrátí oba symboly
 * v odstavcePryc → odstavce zmizí → smlouva = v4 znak po znaku. Kotvy nezávisí
 * na jazyce (nadpis „Čl./Art. II –" a symbol SOD_CENA_NABIDKY); každá musí
 * být právě jedna, jinak chyba — nic se nehádá. */
const SOD_V5_SYMBOLY = ['SACHTY_SOD_PREDMET', 'SACHTY_SOD_ROZPIS'];
const SOD_V5_NADPIS_II = /^\s*(?:Čl|ČL|Art)\.\s*II\s*[–-]/;
function sodRealV5Odstavec(p, symbol, ind) {
  const pPrM = p.match(/<w:pPr>[\s\S]*?<\/w:pPr>/);
  let pPr = (pPrM ? pPrM[0] : '<w:pPr></w:pPr>').replace(/<w:numPr>[\s\S]*?<\/w:numPr>/, '').replace(/<w:tabs>[\s\S]*?<\/w:tabs>/, '')
    .replace(/<w:ind\b[^>]*\/>/, '').replace(/<w:jc\b[^>]*\/>/, '');
  /* číslování i ze stylu pryč (numId 0), na místo podle schématu (za pStyle…) */
  pPr = pPr.replace(/^<w:pPr>(<w:pStyle\b[^>]*\/>)?(<w:keepNext\/>)?(<w:keepLines\/>)?/, (m) => m + '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="0"/></w:numPr>');
  pPr = pPrSInd(pPr, ind);
  const m = pPr.match(/<w:(?:textDirection|textAlignment|textboxTightWrap|outlineLvl|divId|cnfStyle|rPr|sectPr|pPrChange)\b/);
  pPr = m ? pPr.slice(0, m.index) + '<w:jc w:val="left"/>' + pPr.slice(m.index) : pPr.replace('</w:pPr>', '<w:jc w:val="left"/></w:pPr>');
  const behM = p.match(/<w:r\b[^>]*>\s*<w:rPr>[\s\S]*?<\/w:rPr>/);
  const rPr = behM ? behM[0].match(/<w:rPr>[\s\S]*?<\/w:rPr>/)[0].replace(/<w:b\/>|<w:b w:val="(?:1|true|on)"\/>/, '') : '';
  return '<w:p>' + pPr + '<w:r>' + rPr + '<w:t>{{' + symbol + '}}</w:t></w:r></w:p>';
}
function sodRealV5(xml, zaznam) {
  const t = tělo(xml);
  let body = t.body;
  const sym = dg.klicePlaceholderu(body);
  SOD_V5_SYMBOLY.forEach(k => { if (sym.indexOf(k) >= 0) chyba('SoD realizace: šablona už symbol {{' + k + '}} má — není co doplnit'); });
  if (sym.indexOf('SOD_PRIPLATKY_OBJEDNANE') < 0) chyba('SoD realizace v5 vzniká z v4 (rozpis objednaných příplatků) — šablona ho nemá');
  const norm = s => String(s).replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  const prvky = prvkyTela(body);
  /* 2) rozpis ceny — za odstavec se {{SOD_CENA_NABIDKY}} (vkládá se odzadu, ať sedí pozice) */
  const cena = odstavceSTextem(body, tx => tx.indexOf('{{SOD_CENA_NABIDKY}}') >= 0);
  if (cena.length !== 1) chyba('SoD realizace: čekám právě jeden odstavec se {{SOD_CENA_NABIDKY}}, je jich ' + cena.length + ' — nic nehádám');
  if (docxVBunce(body, cena[0].zac)) chyba('SoD realizace: odstavec ceny dle nabídky je v tabulce — nic nehádám');
  const pCena = body.slice(cena[0].zac, cena[0].kon);
  const indCena = (pCena.match(/<w:ind\b[^>]*\/>/) || ['<w:ind w:left="1080" w:right="340"/>'])[0].replace(/\sw:(?:hanging|firstLine)="[^"]*"/g, '');
  /* 1) předmět — první odstavec za nadpisem čl. II */
  const nad = prvky.map((pr, i) => ({ pr, i })).filter(x => x.pr.tag === 'p'
    && SOD_V5_NADPIS_II.test(norm(dg.odstavecText(body.slice(x.pr.zac, x.pr.kon)))));
  if (nad.length !== 1) chyba('SoD realizace: čekám právě jeden nadpis „Čl. II – …" (předmět smlouvy), je jich ' + nad.length + ' — nic nehádám');
  /* první NEPRÁZDNÝ odstavec za nadpisem (pod nadpisem bývá prázdný řádek) */
  let j = nad[0].i + 1;
  while (j < prvky.length && prvky[j].tag === 'p' && !norm(dg.odstavecText(body.slice(prvky[j].zac, prvky[j].kon)))) j++;
  const pred = prvky[j];
  const pPredmet = pred ? body.slice(pred.zac, pred.kon) : '';
  if (!pred || !/^<w:p[\s>]/.test(pPredmet) || norm(dg.odstavecText(pPredmet)).length < 40 || dg.klicePlaceholderu(pPredmet).length)
    chyba('SoD realizace: za nadpisem čl. II čekám odstavec s popisem předmětu díla (bez symbolů) — nic nehádám');
  const indM = pPredmet.match(/<w:ind\b[^>]*\/>/);
  const left = indM && (indM[0].match(/\sw:(?:left|start)="(-?\d+)"/) || [])[1];
  const right = indM && (indM[0].match(/\sw:(?:right|end)="(-?\d+)"/) || [])[1];
  const indPredmet = '<w:ind w:left="' + (left || '0') + '"' + (right ? ' w:right="' + right + '"' : '') + '/>';
  body = body.slice(0, cena[0].kon) + sodRealV5Odstavec(pCena, 'SACHTY_SOD_ROZPIS', indCena) + body.slice(cena[0].kon);
  body = body.slice(0, pred.kon) + sodRealV5Odstavec(pPredmet, 'SACHTY_SOD_PREDMET', indPredmet) + body.slice(pred.kon);
  const z = Array.isArray(zaznam) ? zaznam : [];
  z.push('čl. II: za „' + norm(dg.odstavecText(pPredmet)).slice(0, 60) + '…" odstavec {{SACHTY_SOD_PREDMET}}');
  z.push('čl. V: za „' + norm(dg.odstavecText(pCena)).slice(0, 60) + '…" odstavec {{SACHTY_SOD_ROZPIS}}');
  return t.pred + body + t.po;
}
/* Tvrdá kontrola: v5 bez dvou nových odstavců = v4 bajt po bajtu (document.xml). */
function sodRealV5BezNovych(xmlV5) {
  return xmlV5.replace(/<w:p><w:pPr>(?:(?!<\/w:p>)[\s\S])*?<w:t>\{\{SACHTY_SOD_(?:PREDMET|ROZPIS)\}\}<\/w:t><\/w:r><\/w:p>/g, '');
}
async function hlavniSodRealV5() {
  if (!PODKLADY) { console.error('Použití: node nastroje/vyrob_sablony.js --sod-real-v5 <složka podkladů> [výstupní složka]'); process.exit(2); }
  if (!fs.existsSync(VYSTUP)) fs.mkdirSync(VYSTUP, { recursive: true });
  let prob = 0, symCz = null;
  for (const L of ['cz'].concat(JAZYKY)) {
    const pr = L === 'cz' ? '' : '_' + L.toUpperCase();
    const vstup = path.join(PODKLADY, 'Sablona_SOD_REALIZACE_v4' + pr + '.docx');
    if (!fs.existsSync(vstup)) chyba('Chybí vstupní šablona ' + vstup + ' (Disk, Kalkulator NextGen / Sablony)');
    const zaznam = [];
    let xmlV4 = '', xmlV5 = '';
    const bajty = await vyrob(vstup, x => { xmlV4 = x; xmlV5 = sodRealV5(x, zaznam); return xmlV5; });
    const jmeno = 'Sablona_SOD_REALIZACE_v5' + pr + '.docx';
    fs.writeFileSync(path.join(VYSTUP, jmeno), bajty);
    const vady = await dg.docxXmlVady(bajty.slice().buffer);
    const symV4 = await symbolyASablona(new Uint8Array(fs.readFileSync(vstup)));
    const sym = await symbolyASablona(bajty);
    const r = so.sablonaSymbolyRozdil(symV4, sym);
    const rCz = symCz ? so.sablonaSymbolyRozdil(symCz, sym) : { pribylo: [], ubylo: [] };
    if (!symCz) symCz = sym;
    const shoda = sodRealV5BezNovych(xmlV5) === xmlV4;
    const t = await dg.docxTextSablony(bajty.slice().buffer);
    const jaz = so.sablonaJazykOdhad(t);
    const p = vady.length + r.ubylo.length + (r.pribylo.slice().sort().join() === SOD_V5_SYMBOLY.join() ? 0 : 1)
      + rCz.pribylo.length + rCz.ubylo.length + (shoda ? 0 : 1) + (jaz.jazyk === L ? 0 : 1);
    prob += p;
    console.log((p ? '✗ ' : '✓ ') + jmeno + ' — symbolů ' + sym.length + ' (v4 ' + symV4.length + '), jazyk ' + jaz.jazyk + ' (' + Math.round(jaz.podil * 100) + ' %)'
      + zaznam.map(x => '\n    vloženo: ' + x).join('')
      + '\n    proti v4 přibylo: ' + (r.pribylo.join(', ') || 'nic') + '; ubylo: ' + (r.ubylo.join(', ') || 'nic')
      + (symCz !== sym ? '\n    proti CZ v5 +' + rCz.pribylo.length + ' −' + rCz.ubylo.length : '')
      + '\n    mimo nové odstavce = v4: ' + (shoda ? 'ano (document.xml bajt po bajtu)' : 'NE')
      + (vady.length ? '\n    vady XML: ' + vady.join('; ') : '\n    XML: bez vad'));
  }
  console.log('\nVýstup: ' + VYSTUP);
  process.exit(prob ? 1 : 0);
}

/* ---------- SoD realizace v6: žluté podbarvení symbolů (SL, 16. 11. 2026) ----------
 *   node nastroje/vyrob_sablony.js --sod-real-v6 <složka podkladů> [výstupní složka]
 * Vstup:  Sablona_SOD_REALIZACE_v5.docx + _EN/_DE/_FR; když v5 ve složce není,
 *         vezme v4 a v5 udělá v paměti (sodRealV5) — výstup je týž.
 * Výstup: Sablona_SOD_REALIZACE_v6.docx + _EN/_DE/_FR
 * Rozhodnutí J. V. 16. 11. 2026: nevyplněná místa SoD realizace mají být vidět
 * jako u SoD projekce v4 a plné moci — symboly žlutě podbarvené (`<w:highlight
 * w:val="yellow"/>` v každém běhu, který nese symbol, i rozdělený mezi běhy).
 * Generátor (docxgen docxSejmiPodbarveni) u vyplněné hodnoty podbarvení sejme,
 * žluté zůstanou jen tečky „……". Běh se symbolem a pevným textem se rozdělí,
 * žlutý je jen symbol. Nic jiného se nemění: symboly = v5, text = v5,
 * document.xml mimo podbarvení = v5 (sodRealV6BezPodbarveni — značky, text
 * a písmo každého úseku; tvrdé kontroly). */
const SOD_V6_PODBARVENI = '<w:highlight w:val="yellow"/>';
/* Podbarvení na místo podle schématu w:rPr (i před w14:* atd.) — touž funkcí
 * jako generátor (docxgen docxRPrZluta, M3). Běh, který podbarvení už má,
 * se nemění. */
function sodRealV6Beh(beh) {
  const ot = beh.match(/^<w:r(?:\s[^>]*)?>/)[0];
  const zb = beh.slice(ot.length, -'</w:r>'.length);
  const rm = zb.match(/^\s*(?:<w:rPr\/>|<w:rPr>[\s\S]*?<\/w:rPr>)/);
  if (rm && /<w:highlight\b/.test(rm[0])) return beh;
  return ot + dg.docxRPrZluta(rm ? rm[0] : '', true) + zb.slice(rm ? rm[0].length : 0) + '</w:r>';
}
/* Běh, ve kterém je symbol spolu s pevným textem, tabulátory, zalomením
 * nebo dalším symbolem, se rozdělí (docxgen docxBehRozdel, M1): pevný text
 * a prázdné prvky zůstanou s původními vlastnostmi, každý symbol dostane
 * vlastní podbarvený běh — žlutě nesvítí popisek ani tabulátory a generátor
 * může dát žlutou jen tečkám. Běh, který nese jen jeden symbol, se nedělí.
 * Symbol rozdělený mezi běhy nebo jiný obsah běhu: null (podbarví se celý). */
function sodRealV6Rozdel(beh) {
  const ot = beh.match(/^<w:r(?:\s[^>]*)?>/)[0];
  const zb = beh.slice(ot.length, -'</w:r>'.length);
  const rm = zb.match(/^\s*(?:<w:rPr\/>|<w:rPr>[\s\S]*?<\/w:rPr>)/);
  const rPr = rm ? rm[0].trim() : '';
  if (/^\s*<w:t(?:\s[^>]*)?>\{\{[A-Z0-9_]+\}\}<\/w:t>\s*$/.test(zb.slice(rm ? rm[0].length : 0))) return null;
  if (/<w:highlight\b/.test(rPr)) return null;
  return dg.docxBehRozdel(beh, rPr, () => dg.docxRPrZluta(rPr, true));
}
function sodRealV6(xml, zaznam) {
  const t = tělo(xml);
  const body = t.body;
  if (dg.klicePlaceholderu(body).indexOf('SACHTY_SOD_PREDMET') < 0) chyba('SoD realizace v6 vzniká z v5 (symbol {{SACHTY_SOD_PREDMET}}) — šablona ho nemá');
  const useky = [];
  body.replace(/\{(?:<[^>]+>)*\{((?:<[^>]+>|[A-Z0-9_])+)\}(?:<[^>]+>)*\}/g, (cely, _v, pos) => { useky.push([pos, pos + cely.length]); return cely; });
  if (!useky.length) chyba('SoD realizace: v šabloně nejsou symboly {{…}}');
  let behu = 0, rozdel = 0;
  const nove = body.replace(/<w:r(?:\s[^>]*)?>[\s\S]*?<\/w:r>/g, (beh, pos) => {
    const kon = pos + beh.length;
    if (!useky.some(u => u[0] < kon && u[1] > pos)) return beh;
    const r = sodRealV6Rozdel(beh);
    if (r) { rozdel++; behu++; return r; }
    const b = sodRealV6Beh(beh);
    if (b !== beh) behu++;
    return b;
  });
  if (Array.isArray(zaznam)) zaznam.push('podbarveno ' + behu + ' běhů se symboly (' + useky.length + ' výskytů symbolů), rozděleno ' + rozdel
    + ' běhů s pevným textem nebo víc symboly');
  return t.pred + nove + t.po;
}
/* Tvrdá kontrola „mimo podbarvení = v5": document.xml jako sled značek mimo
 * běhy a úseků textu s vlastnostmi písma (bez podbarvení; sousední úseky se
 * stejnými vlastnostmi sloučené, atributy w:t pryč) — rozdělení běhu ani
 * podbarvení ho nezmění, jakákoli jiná změna textu, písma nebo XML ano. */
function sodRealV6BezPodbarveni(xml) {
  const ven = [];
  let posl = 0;
  const pridej = tok => {
    const p = ven[ven.length - 1];
    if (tok.t != null && p && p.t != null && p.r === tok.r) p.t += tok.t; else ven.push(tok);
  };
  xml.replace(/<w:r(?:\s[^>]*)?>[\s\S]*?<\/w:r>/g, (beh, pos) => {
    if (pos > posl) pridej({ x: xml.slice(posl, pos) });
    posl = pos + beh.length;
    const ot = beh.match(/^<w:r(?:\s[^>]*)?>/)[0];
    const zb = beh.slice(ot.length, -'</w:r>'.length);
    const rm = zb.match(/^\s*(?:<w:rPr\/>|<w:rPr>[\s\S]*?<\/w:rPr>)/);
    const rPr = (rm ? rm[0] : '').trim().split(SOD_V6_PODBARVENI).join('').replace(/^<w:rPr><\/w:rPr>$|^<w:rPr\/>$/, '');
    const r = ot + rPr;
    let zbytek = zb.slice(rm ? rm[0].length : 0);
    /* obsah běhu po prvcích: texty <w:t> (atributy pryč) a ostatní prvky; jiný obsah celý */
    const re = /^\s*(<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:t\/>|<w:[A-Za-z]+(?:\s[^>]*)?\/>)/;
    const toky = [];
    while (zbytek.trim()) {
      const m = zbytek.match(re);
      if (!m) { toky.length = 0; toky.push({ r, x: zb.slice(rm ? rm[0].length : 0) }); break; }
      zbytek = zbytek.slice(m[0].length);
      if (m[2] !== undefined) { if (m[2] !== '') toky.push({ r, t: m[2] }); }
      else if (m[1] !== '<w:t/>') toky.push({ r, x: m[1] });
    }
    toky.forEach(pridej);
    return beh;
  });
  pridej({ x: xml.slice(posl) });
  return JSON.stringify(ven);
}
/* Každý výskyt symbolu leží v podbarveném běhu (kontrola výstupu). */
function sodRealV6Nepodbarvene(xml) {
  const t = tělo(xml).body, chybi = [];
  const behy = [];
  t.replace(/<w:r(?:\s[^>]*)?>[\s\S]*?<\/w:r>/g, (beh, pos) => { behy.push([pos, pos + beh.length, /<w:highlight\b/.test(beh)]); return beh; });
  t.replace(/\{(?:<[^>]+>)*\{((?:<[^>]+>|[A-Z0-9_])+)\}(?:<[^>]+>)*\}/g, (cely, v, pos) => {
    const b = behy.filter(x => x[0] < pos + cely.length && x[1] > pos);
    if (!b.length || b.some(x => !x[2])) chybi.push(v.replace(/<[^>]+>/g, ''));
    return cely;
  });
  return chybi;
}
async function hlavniSodRealV6() {
  if (!PODKLADY) { console.error('Použití: node nastroje/vyrob_sablony.js --sod-real-v6 <složka podkladů> [výstupní složka]'); process.exit(2); }
  if (!fs.existsSync(VYSTUP)) fs.mkdirSync(VYSTUP, { recursive: true });
  let prob = 0, symCz = null;
  for (const L of ['cz'].concat(JAZYKY)) {
    const pr = L === 'cz' ? '' : '_' + L.toUpperCase();
    const v5 = path.join(PODKLADY, 'Sablona_SOD_REALIZACE_v5' + pr + '.docx');
    const v4 = path.join(PODKLADY, 'Sablona_SOD_REALIZACE_v4' + pr + '.docx');
    let bajtyV5;
    if (fs.existsSync(v5)) bajtyV5 = new Uint8Array(fs.readFileSync(v5));
    else if (fs.existsSync(v4)) bajtyV5 = await vyrob(v4, x => sodRealV5(x, []));
    else chyba('Chybí vstupní šablona ' + v5 + ' ani ' + v4 + ' (Disk, Kalkulator NextGen / Sablony)');
    const zaznam = [];
    let xmlV5 = '', xmlV6 = '';
    const bajty = await vyrobZBajtu(bajtyV5, x => { xmlV5 = x; xmlV6 = sodRealV6(x, zaznam); return xmlV6; }, v5);
    const jmeno = 'Sablona_SOD_REALIZACE_v6' + pr + '.docx';
    fs.writeFileSync(path.join(VYSTUP, jmeno), bajty);
    const vady = await dg.docxXmlVady(bajty.slice().buffer);
    const symV5 = await symbolyASablona(bajtyV5);
    const sym = await symbolyASablona(bajty);
    const r = so.sablonaSymbolyRozdil(symV5, sym);
    const rCz = symCz ? so.sablonaSymbolyRozdil(symCz, sym) : { pribylo: [], ubylo: [] };
    if (!symCz) symCz = sym;
    const tV5 = await dg.docxTextSablony(bajtyV5.slice().buffer);
    const t = await dg.docxTextSablony(bajty.slice().buffer);
    const textShoda = JSON.stringify(t) === JSON.stringify(tV5);
    const shoda = sodRealV6BezPodbarveni(xmlV6) === sodRealV6BezPodbarveni(xmlV5);
    const nepodb = sodRealV6Nepodbarvene(xmlV6);
    const jaz = so.sablonaJazykOdhad(t);
    const p = vady.length + r.ubylo.length + r.pribylo.length + rCz.pribylo.length + rCz.ubylo.length
      + (textShoda ? 0 : 1) + (shoda ? 0 : 1) + nepodb.length + (jaz.jazyk === L ? 0 : 1);
    prob += p;
    console.log((p ? '✗ ' : '✓ ') + jmeno + ' — symbolů ' + sym.length + ' (v5 ' + symV5.length + '), jazyk ' + jaz.jazyk + ' (' + Math.round(jaz.podil * 100) + ' %)'
      + zaznam.map(x => '\n    ' + x).join('')
      + '\n    proti v5 přibylo: ' + (r.pribylo.join(', ') || 'nic') + '; ubylo: ' + (r.ubylo.join(', ') || 'nic')
      + (symCz !== sym ? '\n    proti CZ v6 +' + rCz.pribylo.length + ' −' + rCz.ubylo.length : '')
      + '\n    text odstavců = v5: ' + (textShoda ? 'ano' : 'NE')
      + '\n    mimo podbarvení = v5: ' + (shoda ? 'ano (document.xml: značky, text a písmo každého úseku)' : 'NE')
      + '\n    symboly bez podbarvení: ' + (nepodb.join(', ') || 'žádné')
      + (vady.length ? '\n    vady XML: ' + vady.join('; ') : '\n    XML: bez vad'));
  }
  console.log('\nVýstup: ' + VYSTUP);
  process.exit(prob ? 1 : 0);
}

/* ---------- SoD PROJ: číslo smlouvy z krycího listu (S9, 15. 10. 2026) ----------
 * Zadání J. V.: „Aktualizuj šablony, aby se nám do nich číslo SoD propisovalo
 * z krycího listu zakázky." SoD realizace má pod nadpisem samostatný řádek
 * „číslo {{SOD_CISLO_SMLOUVY}}"; SoD projekce (v1 i v2) ho neměla. Vloží se
 * stejně: nový odstavec hned za podtitul „na zhotovení projektové
 * dokumentace" (konec nadpisu smlouvy), se stejným zarovnáním a písmem
 * a symbolem v JEDNOM běhu (rozdělený symbol by Word nedosadil). Kotva musí
 * být právě jedna a nad ní nadpis „SMLOUVA O DÍLO" — jinak chyba, nic se
 * nehádá. Funguje nad v1 i v2 (nadpis mají shodný). */
const SODP_PODTITUL = 'na zhotovení projektové dokumentace';
function sodProjCislo(xml, zaznam) {
  const t = tělo(xml);
  const body = t.body;
  if (dg.klicePlaceholderu(body).indexOf('SOD_CISLO_SMLOUVY') >= 0) chyba('SoD PROJ: šablona už číslo smlouvy {{SOD_CISLO_SMLOUVY}} má');
  const norm = s => s.replace(/\s+/g, ' ').trim().toLowerCase();
  const sp = odstavceSTextem(body, tx => norm(tx) === SODP_PODTITUL);
  if (sp.length !== 1) chyba('SoD PROJ: čekám právě jeden podtitul „' + SODP_PODTITUL + '" pod nadpisem smlouvy, je jich ' + sp.length + ' — nic nehádám');
  const nadpis = odstavceSTextem(body.slice(0, sp[0].zac), tx => norm(tx) === 'smlouva o dílo');
  if (!nadpis.length) chyba('SoD PROJ: nad podtitulem „' + SODP_PODTITUL + '" chybí nadpis „SMLOUVA O DÍLO" — nic nehádám');
  const vzor = body.slice(sp[0].zac, sp[0].kon);
  const pPr = (vzor.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [''])[0].replace(/<w:sectPr[\s\S]*?<\/w:sectPr>/, '');
  const rPr = (vzor.replace(/<w:pPr>[\s\S]*?<\/w:pPr>/, '').match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [''])[0];
  const novy = '<w:p>' + pPr + '<w:r>' + rPr + '<w:t xml:space="preserve">číslo {{SOD_CISLO_SMLOUVY}}</w:t></w:r></w:p>';
  const z = Array.isArray(zaznam) ? zaznam : [];
  z.push('pod nadpis „SMLOUVA O DÍLO / ' + SODP_PODTITUL + '" přibyl řádek „číslo {{SOD_CISLO_SMLOUVY}}"');
  return t.pred + body.slice(0, sp[0].kon) + novy + body.slice(sp[0].kon) + t.po;
}
/* ---------- SoD PROJ v4: rozsah díla podle nabídky (#380 Q7) ----------
 * Rozhodnutí J. V. 17. 10. 2026 (varianta B). v3 měla v příloze č. 1 větu
 * „… na vypracování dokumentace DPZ+DSP včetně zajištění inženýringu tj.
 * zajištění vydání povolení záměru včetně nabytí právní moci …" a v čl. II
 * a III všech sedm činností natvrdo. v4:
 *  – věta přílohy „… na činnosti: {{SODP_ROZSAH_DILA}} – objekt …" (symbol
 *    v jednom běhu s písmem původního textu),
 *  – každá činnost v čl. II (Předmět díla) i čl. III (Termíny plnění) mezi
 *    značkami {{CIN_<X>_ZAC}}/{{CIN_<X>_KON}} i s prázdným odstavcem PŘED ní
 *    (mezera mezi odrážkami) — nenabízená zmizí celá, písmena odrážek
 *    přečísluje Word. Věta o předání díla v čl. III ve značkách není.
 *  – odkaz „dle odst. N." v čl. VII na odstavec o potvrzení oznámení poštou
 *    se ověří podle číslování článku (a opraví, kdyby neseděl).
 * Činnost se pozná podle začátku textu odrážky (kotvy níž); každá musí být
 * v článku právě jednou — jinak chyba, nic se nehádá. */
const SODP_V4_CINNOSTI = [
  ['CIN_ZAMERENI', 'Zaměření a zpracování výstupů', 'Zaměření a zpracování výstupů'],
  ['CIN_DPZ', 'Dokumentace pro povolení záměru', 'Dokumentace pro povolení záměru'],
  ['CIN_IC_DOSS', 'Inženýrská činnost DOSS', 'Inženýrská činnost DOSS'],
  ['CIN_POVOLENI', 'Podání žádosti na příslušný stavební úřad', 'Vyřízení povolení záměru'],
  ['CIN_DPS', 'Dokumentace pro provedení stavby', 'Dokumentace pro provedení stavby'],
  ['CIN_EZC', 'Ekonomická zadávací část', 'Ekonomická zadávací část'],
  ['CIN_VYBER', 'Výběr dodavatele pro realizaci záměru', 'Výběr dodavatele pro realizaci záměru'],
];
const SODP_V4_PRILOHA = 'na vypracování dokumentace DPZ+DSP včetně zajištění inženýringu tj. zajištění vydání povolení záměru včetně nabytí právní moci';
/* Značka bloku SoD bez stylu (šablona smlouvy styl „Bezmezer" nemusí mít). */
const znackaSod = jmeno => '<w:p><w:pPr><w:rPr><w:color w:val="A6A6A6"/><w:sz w:val="14"/></w:rPr></w:pPr>'
  + '<w:r><w:rPr><w:color w:val="A6A6A6"/><w:sz w:val="14"/></w:rPr><w:t>{{' + jmeno + '}}</w:t></w:r></w:p>';
function sodProjV4(xml, zaznam) {
  const t = tělo(xml);
  let body = t.body;
  const z = Array.isArray(zaznam) ? zaznam : [];
  if (dg.klicePlaceholderu(body).some(k => k === 'SODP_ROZSAH_DILA' || /^CIN_.+_(ZAC|KON)$/.test(k)))
    chyba('SoD PROJ: šablona už rozsah díla {{SODP_ROZSAH_DILA}} nebo značky činností {{CIN_…}} má');
  const norm = s => s.replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  const top = () => prvkyTela(body).map(el => Object.assign(el, { text: norm(textPrvku(body.slice(el.zac, el.kon))) }));
  const clanek = (prvky, nadpis) => {
    const i = prvky.findIndex(el => el.tag === 'p' && el.text.toLowerCase() === nadpis.toLowerCase());
    if (i < 0) chyba('SoD PROJ: chybí nadpis článku „' + nadpis + '" — nic nehádám');
    const j = prvky.findIndex((el, k) => k > i && el.tag === 'p' && /^[IVX]+\. \S/.test(el.text));
    return [i + 1, j < 0 ? prvky.length : j];
  };
  /* 1) bloky činností v čl. II a III (odzadu, ať sedí pozice) */
  const vlozit = [];
  [['II. Předmět Díla', 1], ['III. Termíny plnění', 2]].forEach(([nadpis, sl]) => {
    const prvky = top();
    const [od, po] = clanek(prvky, nadpis);
    SODP_V4_CINNOSTI.forEach(c => {
      const kotva = c[sl];
      const nal = [];
      for (let k = od; k < po; k++) if (prvky[k].tag === 'p' && prvky[k].text.indexOf(kotva) === 0) nal.push(k);
      if (nal.length !== 1) chyba('SoD PROJ: v čl. „' + nadpis + '" čekám právě jednu odrážku „' + kotva + ' …", je jich ' + nal.length + ' — nic nehádám');
      const k = nal[0];
      const pred = prvky[k - 1];
      const zac = (k - 1 >= od && pred.tag === 'p' && !pred.text && !/<w:numPr>/.test(body.slice(pred.zac, pred.kon))) ? pred.zac : prvky[k].zac;
      vlozit.push({ zac, kon: prvky[k].kon, jmeno: c[0] });
    });
    z.push('čl. ' + nadpis + ': ' + SODP_V4_CINNOSTI.length + ' činností ve značkách {{CIN_…_ZAC}}/{{CIN_…_KON}}');
  });
  vlozit.sort((a, b) => b.zac - a.zac).forEach(v => {
    body = body.slice(0, v.zac) + znackaSod(v.jmeno + '_ZAC') + body.slice(v.zac, v.kon) + znackaSod(v.jmeno + '_KON') + body.slice(v.kon);
  });
  /* 2) věta přílohy č. 1 */
  const sp = odstavceSTextem(body, tx => tx.indexOf(SODP_V4_PRILOHA) >= 0);
  if (sp.length !== 1) chyba('SoD PROJ: čekám právě jednu větu přílohy „… ' + SODP_V4_PRILOHA + ' …", je jich ' + sp.length + ' — nic nehádám');
  {
    const p = body.slice(sp[0].zac, sp[0].kon);
    const i = dg.odstavecText(p).replace(/ /g, ' ').indexOf(SODP_V4_PRILOHA);
    body = body.slice(0, sp[0].zac) + prepisUsekOdstavce(p, i, i + SODP_V4_PRILOHA.length, 'na činnosti: {{SODP_ROZSAH_DILA}}') + body.slice(sp[0].kon);
    z.push('příloha č. 1: „' + SODP_V4_PRILOHA + '" → „na činnosti: {{SODP_ROZSAH_DILA}}"');
  }
  /* 3) odkaz v čl. VII na odstavec o potvrzení oznámení poštou */
  {
    const prvky = top();
    const [od, po] = clanek(prvky, 'VII. Komunikace smluvních stran');
    let n = 0, cil = 0, ref = -1;
    for (let k = od; k < po; k++) {
      const x = body.slice(prvky[k].zac, prvky[k].kon);
      if (/<w:numPr>/.test(x) && !/<w:numId w:val="0"\/>/.test(x)) n++; else continue;
      if (/potvrzení kteréhokoliv oznámení poštou/.test(prvky[k].text)) cil = n;
      if (/potvrzení oznámení poštou dle odst\. \d+/.test(prvky[k].text)) ref = k;
    }
    if (!cil || ref < 0) chyba('SoD PROJ: v čl. VII chybí odstavec o potvrzení oznámení poštou nebo odkaz „dle odst. N" na něj — nic nehádám');
    const p = body.slice(prvky[ref].zac, prvky[ref].kon);
    const tx = dg.odstavecText(p).replace(/ /g, ' ');
    const m = tx.match(/(potvrzení oznámení poštou dle odst\. )(\d+)/);
    if (+m[2] === cil) z.push('čl. VII: odkaz „dle odst. ' + cil + '." míří na odstavec o potvrzení poštou — beze změny');
    else {
      const i = m.index + m[1].length;
      body = body.slice(0, prvky[ref].zac) + prepisUsekOdstavce(p, i, i + m[2].length, String(cil)) + body.slice(prvky[ref].kon);
      z.push('čl. VII: odkaz „dle odst. ' + m[2] + '." → „dle odst. ' + cil + '." (odstavec o potvrzení oznámení poštou)');
    }
  }
  return t.pred + body + t.po;
}

/* ---------- společné: přepis document.xml, zápis, mutace, ověření ---------- */
async function vyrob(vstup, uprava) {
  return vyrobZBajtu(new Uint8Array(fs.readFileSync(vstup)), uprava, vstup);
}
async function vyrobZBajtu(bajty, uprava, popis) {
  const polozky = await dg.zipPrecti(bajty);
  const doc = polozky.find(p => p.nazev === 'word/document.xml');
  if (!doc) chyba((popis || 'šablona') + ': chybí word/document.xml');
  doc.data = enc.encode(uprava(dec.decode(doc.data)));
  return new Uint8Array(await dg.zipZapis(polozky).arrayBuffer());
}
async function symbolyASablona(bajty) {
  return so.sablonaSymboly(await dg.docxTextSablony(bajty.slice().buffer));
}
/* JAZYKOVÁ VERZE ŠABLONY = PŘEKLAD APLIKACE (#485, D5 22. 10. 2026).
 * Do D5 tu byl obal slovníku `trStavSeZavorkou` (S10 / O13): nepřeložený
 * text s jednou neuzavřenou „(" zkoušel i s „)", protože docxPrelozUseky
 * (src/docxgen.js) před překladem úseku odřízne koncovou „)" — a u
 * „(…{{SYMBOL}})" (závorka až za symbolem) ji neviděl vůbec. Od D5 to umí
 * aplikace sama (DOCX_ZAVORKA_ZA_RE); nad slovníkovými texty končícími „)"
 * dává 5 vzorů se „)" v dokumentu shodný výsledek s obalem (1 125 porovnání,
 * 0 rozdílů — src/test_sablona_proj_v7_preklad.js). Obal proto zanikl a
 * nástroj překládá TÝMŽ kódem jako aplikace. Jediný rozdíl: text, za nímž
 * v dokumentu „)" vůbec není, zůstane česky (rozhodnutí O13 — závorka se
 * nedoplňuje). */
async function prelozSablonu(bajty, L, stat) {
  return dg.docxPrelozSablonu(bajty.slice().buffer, L, stat);
}
/* zJazyka (jen CN v17, C1 #582): { L: cesta k Sablona_NABIDKA_CN_v16_<L>.docx } —
 * jazyk se souborem vznikne přímo z něj (cnV17Jazyk), ostatní strojovým překladem. */
async function ulozSMutacemi(bajty, zaklad, zJazyka) {
  const vysledek = [];
  const cz = path.join(VYSTUP, zaklad + '.docx');
  fs.writeFileSync(cz, bajty);
  const symCz = await symbolyASablona(bajty);
  const vadyCz = await dg.docxXmlVady(bajty.slice().buffer);
  vysledek.push({ soubor: path.basename(cz), vady: vadyCz, symbolu: symCz.length });
  for (const L of JAZYKY) {
    if (zJazyka && zJazyka[L]) {
      const j = await cnV17Jazyk(new Uint8Array(fs.readFileSync(zJazyka[L])), L);
      const soubor = path.join(VYSTUP, zaklad + '_' + L.toUpperCase() + '.docx');
      fs.writeFileSync(soubor, j.bajty);
      const sym = await symbolyASablona(j.bajty);
      const rozdil = so.sablonaSymbolyRozdil(symCz, sym);
      vysledek.push({ soubor: path.basename(soubor), zdroj: path.basename(zJazyka[L]), vady: await dg.docxXmlVady(j.bajty.slice().buffer),
        symbolu: sym.length, ubylo: rozdil.ubylo, pribylo: rozdil.pribylo, rozdilV16: j.rozdilV16, nahrazeno: j.nahrazeno, cesky: [] });
      continue;
    }
    const stat = {};
    const blob = await prelozSablonu(bajty, L, stat);
    const b = new Uint8Array(await blob.arrayBuffer());
    const soubor = path.join(VYSTUP, zaklad + '_' + L.toUpperCase() + '.docx');
    fs.writeFileSync(soubor, b);
    const sym = await symbolyASablona(b);
    const rozdil = so.sablonaSymbolyRozdil(symCz, sym);
    vysledek.push({ soubor: path.basename(soubor), vady: await dg.docxXmlVady(b.slice().buffer),
      symbolu: sym.length, ubylo: rozdil.ubylo, pribylo: rozdil.pribylo,
      strojove: zJazyka ? 'Sablona_NABIDKA_CN_v16_' + L.toUpperCase() + '.docx ve složce není — jazyk je jen STROJOVĚ přeložený z CZ (ruční znění v16 se ztratí)' : '',
      prelozeno: stat.prelozeno + ' z ' + stat.celkem, cesky: (stat.chybi || []).concat(stat.symbolove || []) });
  }
  return vysledek;
}

async function hlavni() {
  if (REZIM_V8) return hlavniV8();
  if (REZIM_V9) return hlavniV9();
  if (REZIM_V11) return hlavniV11();
  if (REZIM_CN18) return hlavniV18();
  if (REZIM_SOD_REAL4) return hlavniSodRealV4();
  if (REZIM_SOD_REAL5) return hlavniSodRealV5();
  if (REZIM_SOD_REAL6) return hlavniSodRealV6();
  if (!PODKLADY) {
    console.error('Použití: node nastroje/vyrob_sablony.js [--proj-v4 | --proj-v5 | --proj-v6 | --proj-v7 | --sod-proj | --sod-real | --sod-real-v3 | --sod-real-v4 | --sod-real-v5 | --sod-real-v6 | --sod-proj-cislo | --sod-proj-v4 | --cn-v14 | --cn-v15 | --cn-v16 | --cn-v17 | --cn-usazeni] <složka podkladů> [výstupní složka]');
    process.exit(2);
  }
  const cnVstup = path.join(PODKLADY, 'Sablona_NABIDKA_CN_v12.docx');
  const cn13Vstup = path.join(PODKLADY, 'Sablona_NABIDKA_CN_v13.docx');
  const projVstup = path.join(PODKLADY, 'Sablona_NABIDKA_PROJ.docx');
  const sodVstup = path.join(PODKLADY, 'Sablona_SOD_PROJEKCE.docx');
  const sodRealVstup = path.join(PODKLADY, 'Sablona_SOD_REALIZACE.docx');
  const cn14Vstup = path.join(PODKLADY, 'Sablona_NABIDKA_CN_v14.docx');
  const cn15Vstup = path.join(PODKLADY, 'Sablona_NABIDKA_CN_v15.docx');
  const proj4Vstup = path.join(PODKLADY, 'Sablona_NABIDKA_PROJ_v4.docx');
  const proj5Vstup = path.join(PODKLADY, 'Sablona_NABIDKA_PROJ_v5.docx');
  const proj6Vstup = path.join(PODKLADY, 'Sablona_NABIDKA_PROJ_v6.docx');
  (REZIM_SOD_CISLO || REZIM_SOD_REAL3 || REZIM_SOD_V4 ? [] : REZIM_V7 ? [proj6Vstup] : REZIM_V6 ? [proj5Vstup] : REZIM_V5 ? [proj4Vstup] : REZIM_V4 ? [projVstup] : REZIM_SOD ? [sodVstup] : REZIM_SOD_REAL ? [sodRealVstup] : REZIM_CN14 ? [cn13Vstup]
    : REZIM_CN15 ? [cn14Vstup] : REZIM_CN16 ? [cn15Vstup] : REZIM_CN17 || REZIM_CN_USAZENI ? [] : [cnVstup, projVstup])
    .forEach(f => { if (!fs.existsSync(f)) chyba('Chybí vstupní šablona ' + f); });
  if (!fs.existsSync(VYSTUP)) fs.mkdirSync(VYSTUP, { recursive: true });
  if (REZIM_SOD_REAL3) {
    const vstup = path.join(PODKLADY, 'Sablona_SOD_REALIZACE_v2.docx');
    if (!fs.existsSync(vstup)) chyba('Chybí vstupní šablona ' + vstup);
    const zaznam = [];
    const bajty = await vyrob(vstup, x => sodRealV3(x, zaznam));
    const soubor = path.join(VYSTUP, 'Sablona_SOD_REALIZACE_v3.docx');
    fs.writeFileSync(soubor, bajty);
    const vady = await dg.docxXmlVady(bajty.slice().buffer);
    const rozdil = so.sablonaSymbolyRozdil(await symbolyASablona(new Uint8Array(fs.readFileSync(vstup))), await symbolyASablona(bajty));
    const cekane = ['SOD_DPH_PROHLASENI', 'SOD_DPH_REZIM', 'SOD_SKLADNE'];
    const prob = vady.length + rozdil.ubylo.length + (rozdil.pribylo.join() === cekane.join() ? 0 : 1);
    console.log((prob ? '✗ ' : '✓ ') + path.basename(soubor) + ' — z Sablona_SOD_REALIZACE_v2.docx'
      + zaznam.map(r => '\n    nahrazeno: ' + r).join('')
      + '\n    přibyly symboly: ' + rozdil.pribylo.join(', ')
      + (rozdil.ubylo.length ? '\n    ubyly symboly: ' + rozdil.ubylo.join(', ') : '')
      + (vady.length ? '\n    vady XML: ' + vady.join('; ') : '\n    XML: bez vad'));
    console.log('\nVýstup: ' + VYSTUP);
    process.exit(prob ? 1 : 0);
  }
  if (REZIM_SOD_CISLO) {
    /* v1 → _v1_cislo, v2 → v3 (nejvyšší další verze); původní soubory zůstávají. */
    const dvojice = [['Sablona_SOD_PROJEKCE.docx', 'Sablona_SOD_PROJEKCE_v1_cislo.docx'],
      ['Sablona_SOD_PROJEKCE_v2.docx', 'Sablona_SOD_PROJEKCE_v3.docx']]
      .filter(([vstup]) => fs.existsSync(path.join(PODKLADY, vstup)));
    if (!dvojice.length) chyba('Chybí vstupní šablona Sablona_SOD_PROJEKCE.docx ani Sablona_SOD_PROJEKCE_v2.docx v ' + PODKLADY);
    let prob = 0;
    for (const [vstup, vystup] of dvojice) {
      const zaznam = [];
      const bajty = await vyrob(path.join(PODKLADY, vstup), x => sodProjCislo(x, zaznam));
      fs.writeFileSync(path.join(VYSTUP, vystup), bajty);
      const vady = await dg.docxXmlVady(bajty.slice().buffer);
      const symVstup = await symbolyASablona(new Uint8Array(fs.readFileSync(path.join(PODKLADY, vstup))));
      const sym = await symbolyASablona(bajty);
      const rozdil = so.sablonaSymbolyRozdil(symVstup, sym);
      /* Přibýt smí jen číslo smlouvy, ubýt nic. */
      const navic = rozdil.pribylo.filter(k => k !== 'SOD_CISLO_SMLOUVY');
      const p = vady.length + rozdil.ubylo.length + navic.length + (sym.indexOf('SOD_CISLO_SMLOUVY') < 0 ? 1 : 0);
      prob += p;
      console.log((p ? '✗ ' : '✓ ') + vystup + ' — z ' + vstup + ', symbolů ' + sym.length + ' (vstup ' + symVstup.length + ')'
        + zaznam.map(r => '\n    nahrazeno: ' + r).join('')
        + (vady.length ? '\n    vady XML: ' + vady.join('; ') : '\n    XML: bez vad')
        + (rozdil.ubylo.length ? '\n    ubyly symboly: ' + rozdil.ubylo.join(', ') : '')
        + (navic.length ? '\n    navíc symboly: ' + navic.join(', ') : ''));
    }
    console.log('\nVýstup: ' + VYSTUP);
    process.exit(prob ? 1 : 0);
  }
  if (REZIM_SOD_V4) {
    /* v3 → v4 (jen česky; jazykové verze přegeneruje nastroje/preklad_sod.js) */
    const vstup = path.join(PODKLADY, 'Sablona_SOD_PROJEKCE_v3.docx');
    if (!fs.existsSync(vstup)) chyba('Chybí vstupní šablona ' + vstup);
    const zaznam = [];
    const bajty = await vyrob(vstup, x => sodProjV4(x, zaznam));
    const soubor = path.join(VYSTUP, 'Sablona_SOD_PROJEKCE_v4.docx');
    fs.writeFileSync(soubor, bajty);
    const vady = await dg.docxXmlVady(bajty.slice().buffer);
    const symVstup = await symbolyASablona(new Uint8Array(fs.readFileSync(vstup)));
    const sym = await symbolyASablona(bajty);
    const rozdil = so.sablonaSymbolyRozdil(symVstup, sym);
    /* Přibýt smí jen rozsah díla a značky činností (7 × ZAC/KON), ubýt nic. */
    const navic = rozdil.pribylo.filter(k => k !== 'SODP_ROZSAH_DILA' && !/^CIN_[A-Z_]+_(ZAC|KON)$/.test(k));
    const znacek = rozdil.pribylo.filter(k => /^CIN_/.test(k)).length;
    const prob = vady.length + rozdil.ubylo.length + navic.length + (sym.indexOf('SODP_ROZSAH_DILA') < 0 ? 1 : 0) + (znacek !== 14 ? 1 : 0);
    console.log((prob ? '✗ ' : '✓ ') + path.basename(soubor) + ' — symbolů ' + sym.length + ' (vstup ' + symVstup.length + '), značek činností ' + znacek
      + zaznam.map(r => '\n    nahrazeno: ' + r).join('')
      + (vady.length ? '\n    vady XML: ' + vady.join('; ') : '\n    XML: bez vad')
      + (rozdil.ubylo.length ? '\n    ubyly symboly: ' + rozdil.ubylo.join(', ') : '')
      + (navic.length ? '\n    navíc symboly: ' + navic.join(', ') : ''));
    console.log('\nVýstup: ' + VYSTUP);
    process.exit(prob ? 1 : 0);
  }
  if (REZIM_SOD || REZIM_SOD_REAL) {
    const vstup = REZIM_SOD ? sodVstup : sodRealVstup;
    const zaznam = [];
    const bajty = await vyrob(vstup, x => (REZIM_SOD ? sodProjV2 : sodRealV2)(x, zaznam));
    const soubor = path.join(VYSTUP, REZIM_SOD ? 'Sablona_SOD_PROJEKCE_v2.docx' : 'Sablona_SOD_REALIZACE_v2.docx');
    fs.writeFileSync(soubor, bajty);
    const vady = await dg.docxXmlVady(bajty.slice().buffer);
    const symVstup = await symbolyASablona(new Uint8Array(fs.readFileSync(vstup)));
    const sym = await symbolyASablona(bajty);
    const rozdil = so.sablonaSymbolyRozdil(symVstup, sym);
    const zbylo = sym.filter(k => REZIM_SOD ? /^SODP_PLATBA\d_KC$/.test(k) : /^SOD_SPLATKA\d_PROC$/.test(k));
    /* Co v2 nést MUSÍ (rozhodnutí J. V. 1. 10. 2026): seznam plateb, pokutu
     * zhotovitele z krycího listu, u realizace termín podkladů dodavatele
     * výtahu — a věta o prodlení objednatele s placením zůstává. */
    const musi = REZIM_SOD ? ['SODP_PLATEBNI_KALENDAR', 'PODM_POKUTA_TERMIN_PROC', 'PODM_POKUTA_SPLATNOST_PROC']
      : ['SOD_PLATEBNI_KALENDAR', 'PODM_POKUTA_DODAVKA_PROC', 'PODM_POKUTA_SPLATNOST_PROC', 'SOD_TERMIN_PODKLADY_VYTAH'];
    const chybi = musi.filter(k => sym.indexOf(k) < 0);
    const text = (await dg.docxTextSablony(bajty.slice().buffer)).join('\n');
    const datum = REZIM_SOD ? [] : (text.match(DATUM_V_TEXTU_RE) || []);
    const prob = vady.length + zbylo.length + chybi.length + datum.length;
    console.log((prob ? '✗ ' : '✓ ') + path.basename(soubor) + ' — symbolů ' + sym.length + ' (vstup ' + path.basename(vstup) + ': ' + symVstup.length + ')'
      + zaznam.map(r => '\n    nahrazeno: ' + r).join('')
      + (rozdil.pribylo.length ? '\n    přibyly symboly: ' + rozdil.pribylo.join(', ') : '')
      + (rozdil.ubylo.length ? '\n    ubyly symboly: ' + rozdil.ubylo.join(', ') : '')
      + (vady.length ? '\n    vady XML: ' + vady.join('; ') : '\n    XML: bez vad')
      + (zbylo.length ? '\n    zbyly symboly: ' + zbylo.join(', ') : '')
      + (chybi.length ? '\n    chybí symboly: ' + chybi.join(', ') : '')
      + (datum.length ? '\n    zůstalo pevné datum: ' + datum.join(', ') : ''));
    console.log('\nVýstup: ' + VYSTUP);
    process.exit(prob ? 1 : 0);
  }
  if (REZIM_CN_USAZENI) {
    if (path.resolve(VYSTUP) === path.resolve(PODKLADY)) chyba('--cn-usazeni: výstupní složka musí být jiná než vstupní (soubor má stejné jméno)');
    for (const L of Object.keys(CN_USAZENI_STARE)) {
      const soubor = 'Sablona_NABIDKA_CN_v16_' + L.toUpperCase() + '.docx';
      const vstup = path.join(PODKLADY, soubor);
      if (!fs.existsSync(vstup)) chyba('chybí ' + vstup);
      const v = await cnUsazeniSoubor(new Uint8Array(fs.readFileSync(vstup)), L);
      fs.writeFileSync(path.join(VYSTUP, soubor), v.bajty);
      console.log('✓ ' + soubor + ' — nahrazeno ' + v.nahrazeno.length + ', už správně ' + v.uzSpravne.length
        + v.nahrazeno.map(x => '\n    ' + x).join('') + v.uzSpravne.map(x => '\n    beze změny ' + x).join(''));
    }
    const fr = path.join(PODKLADY, 'Sablona_NABIDKA_CN_v16_FR.docx');
    if (fs.existsSync(fr)) {
      const polozky = await dg.zipPrecti(new Uint8Array(fs.readFileSync(fr)));
      const n = cnUsazeniNadpisy(dec.decode(polozky.find(p => p.nazev === 'word/document.xml').data));
      console.log('· Sablona_NABIDKA_CN_v16_FR.docx — jen přečteno, beze změny' + n.map(x => '\n    ' + x.sym + ': „' + x.text + '"').join(''));
    }
    console.log('\nVýstup: ' + VYSTUP);
    process.exit(0);
  }
  if (REZIM_CN17) {
    const vstup = path.join(PODKLADY, 'Sablona_NABIDKA_CN_v16.docx');
    if (!fs.existsSync(vstup)) chyba('chybí ' + vstup);
    const czB = await vyrob(vstup, x => cnV17(x));
    const zJazyka = {};
    for (const L of JAZYKY) {
      const v16L = path.join(PODKLADY, 'Sablona_NABIDKA_CN_v16_' + L.toUpperCase() + '.docx');
      if (fs.existsSync(v16L)) zJazyka[L] = v16L;
    }
    const v = await ulozSMutacemi(czB, 'Sablona_NABIDKA_CN_v17', zJazyka);
    let problemu = 0;
    for (const x of v) {
      const sym = await symbolyASablona(new Uint8Array(fs.readFileSync(path.join(VYSTUP, x.soubor))));
      const chybi = ['SACHTA_NAZEV', 'SACHTA_POPIS', 'SACHTA_CENA_BEZ_DPH', 'SACHTA_TS_NAZEV', 'SACHTY_CELKEM_POPIS'].filter(k => sym.indexOf(k) < 0);
      const prob = x.vady.length + (x.ubylo || []).length + (x.pribylo || []).length + (x.cesky || []).length + chybi.length + (x.rozdilV16 || []).length;
      problemu += prob;
      console.log((prob ? '✗ ' : '✓ ') + x.soubor + ' — symbolů ' + x.symbolu + (x.zdroj ? ', ze ' + x.zdroj : '') + (x.prelozeno ? ', přeloženo ' + x.prelozeno : '')
        + (x.strojove ? '\n    !!! UPOZORNĚNÍ: ' + x.strojove : '')
        + (x.nahrazeno && x.nahrazeno.length ? x.nahrazeno.map(t => '\n    nadpis ' + t).join('') : '')
        + (x.vady.length ? '\n    vady XML: ' + x.vady.join('; ') : '')
        + ((x.ubylo || []).length ? '\n    chybí symboly: ' + x.ubylo.join(', ') : '')
        + ((x.pribylo || []).length ? '\n    navíc symboly: ' + x.pribylo.join(', ') : '')
        + (chybi.length ? '\n    chybí symboly šachet: ' + chybi.join(', ') : '')
        + ((x.rozdilV16 || []).length ? '\n    text se liší od v16: ' + x.rozdilV16.slice(0, 10).join(' | ') : '')
        + ((x.cesky || []).length ? '\n    česky zůstalo: ' + x.cesky.map(t => '„' + String(t).slice(0, 70) + '"').join(' | ') : ''));
    }
    console.log('\nVýstup: ' + VYSTUP + (problemu ? '\nPROBLÉMŮ: ' + problemu : '\nBez problémů.'));
    process.exit(problemu ? 1 : 0);
  }
  const vse = REZIM_V7
    ? await ulozSMutacemi(await vyrob(proj6Vstup, projV7), 'Sablona_NABIDKA_PROJ_v7')
    : REZIM_V6
    ? await ulozSMutacemi(await vyrob(proj5Vstup, projV6), 'Sablona_NABIDKA_PROJ_v6')
    : REZIM_V5
    ? await ulozSMutacemi(await vyrob(proj4Vstup, projV5), 'Sablona_NABIDKA_PROJ_v5')
    : REZIM_V4
    ? await ulozSMutacemi(await vyrob(projVstup, projV4), 'Sablona_NABIDKA_PROJ_v4')
    : REZIM_CN14 ? await ulozSMutacemi(await vyrob(cn13Vstup, cnV14), 'Sablona_NABIDKA_CN_v14')
    : REZIM_CN15 ? await ulozSMutacemi(await vyrob(cn14Vstup, cnV15), 'Sablona_NABIDKA_CN_v15')
    : REZIM_CN16 ? await ulozSMutacemi(await vyrob(cn15Vstup, cnV16), 'Sablona_NABIDKA_CN_v16')
    : []
      .concat(await ulozSMutacemi(await vyrob(cnVstup, cnV13), 'Sablona_NABIDKA_CN_v13'))
      .concat(await ulozSMutacemi(await vyrob(projVstup, projV3), 'Sablona_NABIDKA_PROJ_v3'));
  let problemu = 0;
  for (const v of vse) {
    const prob = v.vady.length + (v.ubylo || []).length + (v.pribylo || []).length + (v.cesky || []).length;
    problemu += prob;
    console.log((prob ? '✗ ' : '✓ ') + v.soubor + ' — symbolů ' + v.symbolu
      + (v.prelozeno ? ', přeloženo ' + v.prelozeno : '')
      + (v.vady.length ? '\n    vady XML: ' + v.vady.join('; ') : '')
      + ((v.ubylo || []).length ? '\n    chybí symboly: ' + v.ubylo.join(', ') : '')
      + ((v.pribylo || []).length ? '\n    navíc symboly: ' + v.pribylo.join(', ') : '')
      + ((v.cesky || []).length ? '\n    česky zůstalo: ' + v.cesky.map(t => '„' + String(t).slice(0, 70) + '"').join(' | ') : ''));
  }
  console.log('\nVýstup: ' + VYSTUP + (problemu ? '\nPROBLÉMŮ: ' + problemu : '\nBez problémů.'));
  process.exit(problemu ? 1 : 0);
}

/* Úpravy document.xml jdou testovat bez souborů (src/test_sablona_proj_v4.js). */
if (require.main === module) hlavni().catch(e => { console.error('CHYBA: ' + e.message); process.exit(1); });
module.exports = { cnV18Kancelar, cnV18KancelarPopisky, cnV13, cnV14, cnV15, cnV16, cnV17, cnPrejmenujSymbol, projV3, projV4, projV5, projV6, projV7, projV8, projV9, projV11, projV11BezTvaru, PROJ_V11_TVARY_PRYC, cnV18, cnV18Soubor, PROJ_V8_CESTOVNE, textBehu, sodProjV2, sodRealV2, sodRealV3, sodRealV4, SOD_REAL_V4_PREKLAD, pPrSInd, sodProjCislo, sodProjV4, prepisUsekOdstavce, prelozSablonu };
module.exports.cnUsazeni = cnUsazeni; module.exports.cnUsazeniSoubor = cnUsazeniSoubor; module.exports.cnV17Jazyk = cnV17Jazyk; module.exports.cnV17TextRozdil = cnV17TextRozdil; module.exports.CN_USAZENI_STARE = CN_USAZENI_STARE;
module.exports.sodRealV5 = sodRealV5;   // C2 #583 (vlastní řádek kvůli souběžné C1)
module.exports.sodRealV5BezNovych = sodRealV5BezNovych;
module.exports.sodRealV6 = sodRealV6;   // SL (16. 11. 2026)
module.exports.sodRealV6BezPodbarveni = sodRealV6BezPodbarveni;
module.exports.sodRealV6Nepodbarvene = sodRealV6Nepodbarvene;
