# Známé meze zabezpečení

Soupis věcí, které aplikace **vědomě nehlídá**, nebo hlídá jen jako práh proti
omylu. Nejsou to díry, které se čekají na opravu. Jsou to meze, se kterými se
počítá, a proto mají být napsané: pojistka, která se vydává za zábranu, je
horší než žádná.

Založeno 23. 9. 2026 z revize změn v22.9.9 (nálezy B65–B68). Každá položka
říká, co pojistka dělá, co nedělá a proč to tak zůstává.

Odkazy na `netlify/test_prava.mjs` níž: od ZT (8. 12. 2026) je matice práv rozdělená
na `netlify/test_prava_*.mjs` (matice, relace, zámek, cena, audit, účty, data; příprava
`netlify/pomoc_prava.mjs`) — tytéž kontroly, jen po oblastech.

---

## B65 — pojistka zveřejnění ceníku (B55) je práh, ne zábrana

**Co dělá:** při zveřejnění ceníku server porovná tuzemský sloupec se
zahraničními odchylkami. Když se víc než pět položek shoduje se zahraniční
cenou, zveřejnění odmítne (`netlify/functions/program.mjs`,
`src/cenik_rady.js`). Chrání tak před omylem, kterým vznikl ceník v27:
zveřejněním ze zahraniční varianty.

**Co nedělá:**
- porovnává přesnou rovnost, takže cena o korunu jiná shodou není,
- položky s nezměněnou tuzemskou cenou se nepočítají,
- příchozí odchylky přebíjejí uložené.

Administrátor, který chce zveřejnit cokoli, to dokáže.

**Proč to tak zůstává:** zveřejňovat ceník smí jen administrátor. Pojistka
je proti chybě ruky, ne proti němu. Na tom, jaký ceník platí, se stejně
musí domluvit lidé.

## B66 — změnu čísla odeslané nabídky zapisuje do protokolu jen aplikace

**Co dělá:** číslo uzamčené (odeslané) nabídky smí změnit jen
administrátor. Server to vynucuje (B56) a srovná razítko v zámku. Aplikace
změnu zapíše do protokolu zakázky.

**Co nedělá:** volání API mimo aplikaci změnu provede, ale do protokolu ji
nezapíše. Stopou zůstane jen `upravil` a čas uložení.

**Proč to tak zůstává:** jde jen o administrátora a původní soubor s
původním číslem zůstává v databázi (jiné číslo = jiné jméno souboru), takže
stopa se neztratí. Kdyby bylo potřeba to doložit, zapíše to server.

## B67 — verze vzorce otisku ceníku se čte ze záznamu samotného

**Co dělá:** zveřejněný ceník nese otisk. Při načtení se ověřuje, že ho
nikdo nezměnil.

**Co nedělá:** verzi vzorce otisku (`otiskVerze`) čte ze záznamu. Kdo ručně
upraví `_program.json` a verzi přepíše, místo „otisk nesedí“ uvidí
„netknutost doložit nejde“. Varování zůstane, jen mírnější.

**Proč to tak zůstává:** týká se jen **režimu složky**, který je od
18. 8. 2026 vypnutý (`ULO_SLOZKA_POVOLENA = false`). Online ceník drží
server a upravit se dá jen zveřejněním.

## B68 — texty kapitol IV.–VI. a doložek (opraveno 23. 9. 2026)

Revize upozornila, že se texty ukládají bez kontroly typu a délky. Vykreslení
bylo bezpečné (`esc()` v aplikaci, `xmlEscRadky` ve Wordu), ale záznam firmy
se čte při každém přihlášení, takže objekt místo textu nebo obří pole by
zpomalilo všechny. Od 23. 9. 2026 `firmaLzeZverejnit` (`src/firma.js`) pustí
k zapsání jen text, číslo nebo ano/ne. Délku omezuje na 2 000 znaků, u textů
kapitol na 20 000. Stejnou kontrolou jde klient i server (`/api/firma`).

---

## Informativní nálezy B89–B95 (#347, 15. 10. 2026)

Hloubkový test 24. 9. 2026 (v24.9.2) vedl sedm informativních nálezů, audit
12. 10. 2026 je měl jako „trvá" (B89 „částečně"). Rozhodnutí po nálezech:

| Nález | Rozhodnutí | Doklad |
|---|---|---|
| B89 analytika: regex argumentů, texty o anonymitě | opraveno v15.10.2 | `src/test_analytika.js` (B89), mutace ×2 |
| B90 záloha rozpracované zakázky přežije odhlášení | **vědomá mez** (níže) | — |
| B91 `__proto__` v importu slovníku | opraveno v revizi #401 (v12.10.3, a95e1a3) | `src/test_slovnik.js` („#401", „rev #401 N2"), mutace „rev #401 N2" |
| B92 převod zakázek vrací souběžnou změnu účtu | opraveno v15.10.2 | `netlify/test_ucty_informativni.mjs`, mutace |
| B93 obnova hesla z otisku nechá verzi hesla | opraveno v15.10.2 (zbytek níže) | `netlify/test_ucty_informativni.mjs`, `test_obnova` B31, mutace |
| B94 scrypt s výchozími parametry, bez parametrů v otisku | **vědomá mez** (níže) | — |
| B95 jméno napodobí razítko „jméno <e-mail>" | opraveno v15.10.2 | `netlify/test_ucty_informativni.mjs`, mutace ×2 |

### B90 — záloha rozpracované zakázky v prohlížeči přežije odhlášení

**Cesta zneužití:** kdo se po odhlášení posadí k témuž prohlížeči (sdílený
počítač pod jedním účtem operačního systému), otevře aplikaci a ve žluté
liště „Pokračovat v rozpracované zakázce" dostane poslední rozpracovanou
zakázku — i s ceníkem zakázky, tedy s nákladovými sazbami (B88). Záloha
leží v `localStorage` (`kng_rozpracovano_v1`) nejdéle týden, pak se uklidí.

**Proč se neopravuje:** záloha je pojistka proti ztrátě NEULOŽENÉ práce (F5,
pád prohlížeče, výpadek sítě). Odhlášení se na neuloženou práci neptá
(`onlineOdhlas`), takže smazání zálohy při odhlášení by ji tiše zahodilo —
právě v situaci, kvůli které záloha existuje. Aplikace navíc běží i bez
přihlášení (místní režim) a záloha patří prohlížeči, ne účtu. Tentýž
prohlížeč drží i stažené nabídky a sešity ve složce Stažené soubory, takže
sdílený profil prohlížeče není hranice, kterou by šlo zálohou zabezpečit.
Předpoklad: každý obchodník pracuje pod vlastním účtem počítače.

**Rozhodnutí J. V. 15. 10. 2026: nezpřísňovat** (žádný dotaz při odhlášení,
žádné mazání ani šifrování zálohy). Mez zůstává, jak je popsaná výš.

### B93 — zbytek: obnova z otisku vrací staré heslo

Od 15. 10. 2026 obnova, která účtu mění otisk hesla, zvedne verzi hesla
(dosavadní relace skončí) a v upozornění vyjmenuje dotčené účty. **Zůstává
vědomě:** heslo z doby otisku po obnově zase platí — to je smysl obnovy
účtů. Kdo by tudy chtěl kolegovi vrátit staré heslo, které zná, potřebuje
vlastní heslo správce (B77, 13. 10. 2026) a otisk na serveru, který nejde
podvrhnout (B98).

### B94 — scrypt s výchozími parametry Node, parametry nejsou v otisku

**Cesta zneužití:** kdo získá úložiště účtů (Netlify Blobs — správce webu,
nebo serverový otisk zálohy), může hesla lámat offline. Otisk je
`sůl:hash`, scrypt N = 2^14, r = 8, p = 1 (16 MiB), délka 64 B — pod
doporučením OWASP (N = 2^17). Parametry v otisku nejsou, takže je nejde
zvednout bez rozbití dosavadních hesel.

**Proč se neopravuje teď:** k úložišti se bez správce Netlify nedostane nikdo
(stažená záloha otisky hesel nenese — B27); otisk je solený (16 B náhodné
soli), heslo má nejméně 8 znaků a přihlášení brzdu (B75). Zvýšení N stojí
čas a paměť KAŽDÉHO přihlášení, ověření hesla správce (B77) i zástupného
otisku (#93) a přechod potřebuje nový formát otisku a přepočet při
přihlášení — změna v cestě přihlášení s vlastními testy a mutacemi, větší
než to, co chrání, dokud úložiště neunikne.

**Rozhodnutí J. V. 15. 10. 2026: varianta A — neměnit** („zbytečný extrém,
měnit to nebudeme, rozhodně ne teď"). Postup níž je jen pro případ, že by
se k tomu J. V. někdy vrátil.

**Postup (jen na nový pokyn J. V.):** formát
`scrypt$N$r$p$sůl$hash`; `hesloSedi` čte oba tvary (starý = 2^14/8/1);
po úspěšném přihlášení se otisk ve starém tvaru přepočítá na nový;
kontrola tvaru otisku v obnově (`u.heslo.includes(':')`) a v zálohách se
rozšíří; `maxmem` pro scrypt nastavit podle N (N = 2^17 potřebuje 128 MiB).

---

## Třída „koncová cena bez schválení" (B96, B111, B112 — 29. 9. 2026; B113, B114, B117 — 6. 10. 2026; B133–B137, B145 — 12. 10. 2026)

Komplexní test 29. 9. 2026 našel tři cesty, jak obchodník snížil cenu
nabídky bez schválení slevy. Každá má vlastní serverovou kontrolu hned za
typy polí (`zakazkaServerKontrola`, uložení i obnova):

- **B111** — záporná částka, množství nebo hodiny (`uloZaporneProblemy`):
  nikdo, ani administrátor.
- **B96** — krok a směr obchodního zaokrouhlení jen z výčtu `ZAOKR_KROKY` ×
  `ZAOKR_SMERY` (`uloZaokrProblemy`). Sémantika `zaokrKrok` v jádře se
  nezměnila — změnila by cenu už odeslaných nabídek.
- **B112** — ceník varianty a skryté přepisy podle role (`uloCenikProblemy`):
  role bez práva v matici uložené na serveru (`tab.cenik`, `tab.cenikproj`,
  `pole.prirazka`; přepisy `sloupce.naklad`) smí mít v ceníku jen hodnoty
  z uložené verze téže varianty, ze zveřejněného ceníku (platná i dřívější
  verze) nebo z jiné uložené varianty; přepisy nezmění. Administrátor smí
  vždy.
- **B114** (6. 10. 2026, #374) — identita standardních položek PROJ
  (`typ`, `sazba`, `sazbaKc`, `fixKey`, `cena`, `hodiny`, `rezerva`) a cena
  trvalé položky s `kid` v zadání OCK i PROJ, tamtéž (`uloCenikProblemy`,
  pod právem `sloupce.naklad`): role bez práva je proti uložené verzi
  (u nové varianty proti výchozímu zadání, katalogu a jiné uložené
  variantě) nezmění; standardní položku nesmaže ani nepřeznačí na vlastní.
  Trvalou položku smí smazat (jen v této zakázce), u OCK změnit množství.
  Vlastní položka (`vlastni:true` bez `kid`) se nehlídá.
- **B113** (6. 10. 2026, #374) — celý ceník sestavení (samé nuly) projde
  jen u nové zakázky a u varianty, jejíž uložená verze ho sama nese;
  projekce za 0 Kč s co prodávat zastaví dokumenty PROJ i v kombinované
  nabídce (zábrana `cenaNula`).
- **#398** (12. 10. 2026, audit 22. kola — server přepočítal tatáž
  zmanipulovaná data a dal zámku razítko „shoda"):
  - **B134** — procenta a počty zadání OCK, které jádro násobí (rezervy
    `rezerva*Pct`, oplechování ostatní, engineering, stříšky, atypická
    zámečnická práce, počty světlíků a nástupišť, výšky pásů opláštění):
    nikdy záporné, **nikdo, ani administrátor** (`uloZaporneVZadani`,
    seznam `ULO_ZADANI_BEZ_ZAPORU`; úplnost proti `DEFAULT_ZADANI` drží
    `src/test_uloziste.js`). Pole % v UI mají `min="0"`.
  - **B135 / B145** — čísla ve vstupech jádra (ceník varianty OCK i PROJ,
    přepisy, vlastní položky, rezervy, hodiny N56, vlastní % sekce PROJ)
    jen ve tvaru, který `+x` čte jako člověk: číslo, prázdno, text
    s desetinnou **tečkou**. Text s čárkou („100,0") je pro jádro NaN → 0;
    nově 400 pro všechny. B112 porovnává hodnoty sémantikou jádra.
    Zadání mimo vstupy jádra (rozměry můstku) čárku dál snese.
  - **B133** — varianta, jejíž část je celý ceník sestavení (uložená verze
    i jiná varianta), nevstupuje do skupin B128 po položkách: smí zůstat
    celá sestavením (B113), nebo přejít na celou zveřejněnou verzi. Klon
    takové varianty smí ceník sestavení nést celý.
  - **B136** — „ceník má ceny" (#395 V3) počítá jen klíče vzoru
    (`DEFAULT_CENIK` / `DEFAULT_CENIK_PROJ`) dané části; volné klíče
    (`jenZahr`, `popisyJazyky`, `rada`) se nepočítají.
  - **Revize #398** — `cenik.jenZahr` jen podmnožina značek kandidátů
    (N1); `nepocitat` a Model 1 (`ock.fixes`) mění jen administrátor
    (`uloModelProblemy`, N2); sazba pásu opláštění „jiné" nikdy záporná
    (N3); dotisk dokumentu jiné strany k uloženému zámku se posoudí jako
    nový zámek (N4).
  - **B137** — rozměry šachty (pravidla `kontrolyRozmery` v `kontroly.js`,
    tatáž funkce jako zábrana „rozmery"): záporné číslo, číslo nečitelné
    pro jádro a zdvih nad 99 m server neuloží nikdy, **nikomu**; nulu
    a prázdno (nová zakázka začíná s nulovými rozměry, `ZADANI_NOVA`) uloží,
    ale **nový zámek** strany OCK (ne u zakázky jen projekce) z nich
    nevznikne — ani administrátorovi (zábranu v prohlížeči nepřekročí ani on).

**Co zůstává vědomě (roadmapa #38 „nic se neblokuje"):**
- **B117 — zaokrouhlení *z výčtu* směrem dolů podteče minimální marži**
  (zbytek #38, #374 bod 3; vědomě ponecháno 6. 10. 2026). Smí cenu snížit
  o méně než jeden krok — nejvýš 9 999,99 Kč u OCK (krok 10 000 Kč); u PROJ
  se zaokrouhluje každá činnost zvlášť, takže až 9 999,99 Kč × počet
  činností. Minimální marže (B71, `schvalovani.js`, `sleva.js`) se počítá
  z ceny PŘED zaokrouhlením, zaokrouhlí se až koncová cena
  (`zaokrouhleni.js`), takže sleva těsně na hranici marže + krok dolů
  skončí pod ní. Lišta marže to jen ohlásí. Proč zůstává: krok i směr jsou
  z výčtu (B96), mez je shora omezená a viditelná v nabídce; obranu do
  hloubky by dal bod 4 B96 (marže z koncové ceny, návrh
  `podklady/NAVRH_B96_MARZE_2026-10-06.md`).
- Server nepočítá marži z **koncové** ceny (po zaokrouhlení) — kontrola
  marže B71 (`schvalovaniServerMarze`) běží jen u platné slevy a počítá
  z ceny před zaokrouhlením. Návrh (bod 4 zadání B96, nerealizováno, čeká
  na rozhodnutí J. V.): kdykoli je koncová cena nižší než základ, ověřit
  marži z koncové ceny i bez slevy. Pokryl by B96 (náklad se nemění, cena
  klesne) a u B112 změnu přirážky, **nepokryl by** B111 ani změnu
  jednotkové ceny v ceníku (záporná položka nebo nižší sazba sníží náklad
  i cenu stejným poměrem, marže vyjde stejná) — proto každá cesta potřebuje
  vlastní kontrolu a bod 4 je jen obrana do hloubky.
- Varianta zamčená už v uložené verzi se neposuzuje (doklad, B53). Starší
  zneužití v databázi najde `nastroje/detekce_zneuziti.mjs` (jen čte).
- **B112 porovnává po položkách, ne celý ceník:** přepočet jen vybraných
  položek na novou verzi je běžná práce, takže ceník smí být směsí uložené
  verze, zveřejněných verzí a jiných variant. Role bez práva si tak může
  u jednotlivé položky vybrat nižší z hodnot, které kdy schválil
  administrátor — nikdy hodnotu, kterou nikdo nezveřejnil.
- **Ceník sestavení se bere jen celý** (zakázka založená bez načteného
  ceníku; v repozitáři samé nuly, nabídku zastaví zábrana `ukazkovyCenik`,
  a protože server značky ukázkových dat strhne, i `cenaNula`) a od B113
  jen u nové zakázky nebo varianty, jejíž uložená verze ho nese; u klíče,
  který zveřejněný ceník nemá, hodnota ze sestavení. Dokud se žádný ceník
  nezveřejnil, ceník se nehlídá (není s čím porovnat).
  **#395 V3 (8. 10. 2026):** zábrana `ukazkovyCenik` po znovuotevření
  zakázky mlčí (server značky strhne, klient je podle obsahu nepřidává)
  a vlastní položka obejde `cenaNula` — proto server odmítne NOVÝ zámek
  role bez práva obou ceníků, když ceník varianty nemá ceny nebo cena
  nabídky vyjde ≤ 0 (část, jejíž platný zveřejněný ceník ceny má). Uložit
  takovou zakázku obchodník dál smí; vytištěná nabídka mu v prohlížeči
  vznikne, ale zámek (doklad odeslání) se neuloží.
- **B114 — co se u položek PROJ nehlídá:** vyřazení položky (`vyrazeno`)
  mění rozsah, ne cenu (vyřazená činnost se v nabídce neuvádí) — v UI je
  to sloupec administrátora, server ho nehlídá. Standardní položka se páruje
  podle sekce a `fixKey`, jinak typu a názvu; pořadí položek se nehlídá.
  Obchodník smí trvalou položku smazat a přidat vlastní položku s libovolnou
  cenou — to je vědomé (`kalk.pridatPolozku`) a ve výpočtu je vidět.
  Totéž platí pro vyřazení standardní položky a vlastní položku téhož
  názvu (#395 S2) — výsledek je stejný jako vyřazení + vlastní položka
  s jiným názvem, tedy vědomá mez, ne nová díra. Trvalá položka (kid) se
  od #395 hlídá v každém výskytu, i ve starším poli `volitelneVlastni`,
  a katalog PROJ se bere z uložených variant, ne z příchozího ceníku.
- **Sazba DPH** se nehlídá — vybírá ji v hlavičce každý a cenu bez DPH,
  kterou hlídá schvalování, nemění. (Od B135 jen musí být číslo, které jádro
  přečte — „0,21" neprojde.)
- **#398 — výjimky administrátora, které zůstávají:** globální přirážka
  ceníku (`marze`) a vlastní % sekce PROJ (`prirazkaPct`) smějí být
  i záporné — nastavuje je administrátor a role s právem (`pole.prirazka`,
  `sloupce.naklad`), ostatním je drží B112 proti uložené verzi. Ceník
  varianty smí administrátor měnit libovolně (jen ve tvaru čísla podle
  jádra). Rezervy, množství a rozměry šachty záporné nesmí nikdo.
- **#398 — věcné meze rozměrů a počtů nejsou** (revize, střední): server
  hlídá jen zápor, tvar čísla a zdvih nad 99 m. Zdvih 0,001 m, hloubka
  0,01 m, nástupiště 0 nebo 0,5, sloupky 2,5, čistý vstup širší než
  šachta — to vše jde zadat i v UI a cenu sníží (−4 až −40 %). Meze musí
  určit J. V. (otázka v předávce); do té doby je chrání jen to, že
  nabídku tiskne člověk, který rozměry vidí.
- **#398 — kladná ruční sazba pásu „jiné"** (1 Kč/m²) je vědomá funkce UI
  („ruční sazba znamená atyp") — obchodní otázka pro J. V.
- **#398 — výjimka B113 zůstává:** nová zakázka s celým ceníkem sestavení
  se uloží (test B113 e4), i když už je ceník zveřejněný. Zadání #398 ji
  navrhovalo zrušit; po opravě B133 (směs) a B136 (#395 V3) z ní ale
  nevznikne ani směs, ani zámek, a aplikace ji v legitimním toku stejně
  přepočítá (`progPouzij` → `cenikPrepoctiRozpracovane`). Otázka pro J. V.
  je v předávce.
- **Hlídá se jen zápis. Čtecí strana B88 zůstává**: ceník a náklady jsou
  v DOM každé role (výpočet běží v prohlížeči), matice zobrazení je pro
  čtení věc pohodlí, ne bezpečnosti.
- **Zbývající v třídě (#374):** zaokrouhlení z výčtu (B117, výše — vědomá
  mez) a marže z koncové ceny (bod 4 B96 — jen návrh, čeká na J. V.).

---

## Obnova ze zálohy: soubor × otisk (B98, 29. 9. 2026)

**Soubor zálohy** jde upravit v editoru, proto se z něj neobnovují účty ani
podpisy (B27), razítko ověření nového zámku se počítá znovu a odemčení,
které v databázi není, zakázku přeskočí. **Otisk na serveru** klient
upravit nemůže — z něj se razítka zámku, ověření i odemčení přebírají, jak
jsou. Vědomě zůstává:
- kdo má přístup k úložišti Netlify Blobs (správce webu), může otisk
  změnit — obnova z otisku mu věří, stejně jako databáze sama;
- obnova ze souboru přeskočí i zakázku s odemčením v historii, když se
  obnovuje do prázdné databáze — taková zakázka se obnoví z otisku;
- zámek, který v databázi už je, se obnovou neposuzuje (doklad, B53).

---

## S13 — položky „cena dle nabídky" jsou mimo schvalování (rozhodnutí J. V. 16. 10. 2026)

**Co dělá:** u položky, kterou PLATNÝ ceník označil příznakem „cena dle
nabídky" (`cenik.dleNabidky`; výchozí návrh: osm nabídkových položek za akci
— zábrany proti pádu, demontáž ohrazení, malba schodnic, dva nátěry,
prosklená stěna, demontáž výtahu, dešťový svod), smí obchodník zadat
**libovolnou nezápornou cenu** a nabídku odeslat bez schválení: neposuzuje se
jako směs ceníku (`src/vyjimky.js`), kontrola ceníku na serveru ji pustí
(`uloCenikProblemy` v `src/uloziste.js`) a schvalovatel ji nevidí ani
informativně. Příznak se bere **jen z platného záznamu programu** — mapa
v ceníku zakázky se neporovnává ani nečte, takže si ji klient nemůže přidat
(test „podstrčený příznak", mutace S13).

**Co nedělá:** nehlídá výši ceny u těchto položek. Obchodník tak může
položku s příznakem nacenit hluboko pod orientační cenu (i na nulu) a snížit
tím cenu nabídky o její orientační hodnotu bez schválení. Záporná nebo
nečíselná cena projít nemůže (403).

**Proč to tak zůstává:** rozhodnutí J. V. 16. 10. 2026 (varianta A, e-mail
obchodníka 15. 10.): u těchto položek ceník reálnou cenu nemá, cenu
určuje nabídka dodavatele. Které položky do skupiny patří, určuje správce
zaškrtnutím v Nastavení → Ceník a zveřejněním ceníku; ostatní příplatky se
hlídají beze změny.

## Audit kola 25 — B155, B156 a B157 (vědomé meze a záměrné chování, rozhodnutí J. V. 15. 10. 2026)

Audit 15. 10. 2026 (`podklady/AUDIT_2026-10-15_v15.10.6.md`) vedl dva
střední nálezy. J. V. 15. 10. 2026: „155 a 156 řešit nebudeme a uzavři."
Oba byly uzavřené jako vědomé meze; B155 J. V. 16. 10. 2026 znovu otevřel
a je opravený ve v16.10.1. Nízký nález B157 J. V. téhož dne
uzavřel jako záměrné chování („ano, smí … neměň"); vysoké nálezy téže oblasti (B153,
B154) jsou opravené ve v15.10.8.

### B155 — rozsah pásu „jiné" v obsahu schválené výjimky — OPRAVENO v16.10.1

**Rozhodnutí J. V. 16. 10. 2026:** rozsah se do výjimky přidává (B155 se
znovu otevřel; 15. 10. byl uzavřen jako vědomá mez).

**Původní mez (do v15.10.14):** obsah výjimky nesl u pásu „jiné" stěnu,
pořadí, název a sazbu, ne rozsah (`odM`/`doM`). Schválený úzký levný pás
(0–1 m) šel po schválení roztáhnout na celou stěnu a schválení platilo
(pokus kola 25 na v15.10.13: zámek 200, cena OCK −11 % proti schválenému
stavu; `podklady/AUDIT25_pokus_B155_rozsah.mjs`).

**Oprava:** `vyjimkyPasyJine` vrací u pásu i rozsah tak, jak je zadaný
(`odM` = začátek stěny u prvního pásu, jinak horní mez předchozího; `doM`,
`null` = až nahoru), obsah `p` = `[stěna, i, název, sazba, odM, doM]`;
karta výjimek rozsah ukazuje. Rozhodnutí s pásem „jiné" vydaná před
v16.10.1 přešla do „čeká znovu" (jako u B154). Částky v kartě a princip
čtyř očí zůstávají u B165.

## Audit 15. 10. 2026 — B168–B178 (zapsáno dávkou B168, 18. 10. 2026, v18.10.6)

Audit 25. kola nad v15.10.4 (Disk `Testovani/2026-10-15_kalkulator_BEZPECNOSTNI_AUDIT_v15.10.4.md`)
přidělil B168–B178; do repa se do 18. 10. nedostal (jen věta v
`podklady/AUDIT_2026-10-17_v16.10.5.md`). Úkoly jsou v roadmapě (#426 hotovo,
#427 čeká), tady meze a stav. Kola 26 (N2) a 27 (N3, od B183) číslují samostatně.

### B168 — změna matice zobrazení bez hesla správce — OPRAVENO v18.10.6

`POST /api/zobrazeni` chce od v18.10.6 pole `hesloSpravce` (`potvrdHesloSpravce`,
týž limit pokusů jako B77). **Zbývající mez:** klient drží ověřené heslo
v paměti stránky 10 minut po posledním úspěšném uložení matice (jinak by
autosave panelu chtěl heslo u každého zaškrtnutí). Kdo v tom okně dostane
odemčený počítač správce, matici změní bez hesla; cookie sama (bez stránky)
nestačí. Odhlášením nebo odmítnutím serverem se heslo zahodí. Test
`netlify/test_zobrazeni_heslo.mjs`, mutace „B168: …“.

### B176 — neznámé právo znamenalo „povoleno“ — OPRAVENO v18.10.6

`zobrazeniSmi` nejdřív pustí administrátora, pak neznámý klíč ostatním
odmítne (fail-closed). Že kód nečeká klíč mimo seznam, hlídá statická
kontrola v `src/test_zobrazeni.js` (přímá volání `smiZobrazit`/`zobrazeniSmi`/
`smi('…')`, záložky, panely nastavení, `PD_PRAVO`, `ZOBRAZENI_KLIC_NAKLADY`).
**Mez:** klíč složený za běhu (proměnná z jiného seznamu) kontrola nevidí —
takový by po překlepu skryl prvek, ale nic neotevřel.

### B169 — mez B137: server nehlídá nástupiště, sloupky a horní mez čistého vstupu (vědomá mez)

Serverová kontrola rozměrů (B137, `kontrolyRozmery`) hlídá zápor, nečitelné
číslo a zdvih nad 99 m. Počet nástupišť, sloupky ani horní mez čistého
vstupu server nehlídá — nerealistické hodnoty zachytí jen kontroly
v prohlížeči a schvalování ceny. Proč zůstává: vstup mění rozsah a cenu
konstrukce, ne práva; nesmysl je v nabídce vidět. Oprava B137 je proto
„s výhradou“.

### B170 — překlad ze slovníku může změnit číslo v podmínkách (vědomá mez)

Slovník (`src/slovnik.js`, `netlify/functions/slovnik.mjs`) nahrazuje text
i uvnitř podmínek a může tak přepsat číslo (lhůtu, procento) bez upozornění.
Zapisuje ho jen administrátor; mez je proti omylu, ne útoku. Případná
pojistka: upozornit, když se po překladu liší čísla v textu.

### B171 — odhlášení odhlásí všechna zařízení, UI to neříká (úkol #427) — OPRAVENO v18.10.13

Oprava B6 zvedá při odhlášení `hesloVerze` (`netlify/functions/odhlaseni.mjs`),
takže odhlášení ukončí relace na všech zařízeních. V kódu záměr, v UI věta
chyběla; cizí platná cookie tak může uživatele odhlašovat všude (obtěžování,
ne převzetí — to zůstává jako vědomá mez).
**Oprava (dávka H1, 18. 10. 2026):** obě tlačítka Odhlásit nesou nápovědu
`ODHLASIT_TITULEK` („Odhlásí vás na všech zařízeních…“) a panel online větu
„Odhlášení platí pro všechna zařízení…“ (`src/ui/online_ui.js`). UI je jen
česky — překlady EN/DE/FR jsou u dokumentů, ne u rozhraní. Příručka to
uváděla už od 13. 10. (kap. 1). Test `src/test_odhlaseni_text.js`, mutace
B171 (2).

### B172 — `w:delInstrText` v kontrole šablon (vědomá mez)

Kontrola obsahu šablon (`src/sablona_obsah.js`) nezná `w:delInstrText`
(instrukce pole ve smazané revizi). Word smazanou revizi nevykoná, takže
jen informace; šablony zveřejňuje administrátor.

### B173 — slovník vloží nový symbol `{{…}}` (vědomá mez)

Překlad ze slovníku může vložit symbol `{{…}}` tam, kde dřív nebyl,
a generátor ho rozvine (navazuje na B122). Jen administrátor; symboly
nesou firemní a zakázkové údaje, ne tajemství.

### B174 — `pd_cache` a `strop:` bez mazání, osobní údaje z CRM (úkol #427) — OPRAVENO v18.10.13

`pd_cache/deal:<id>` (jméno, e-mail, telefon kontaktů z Pipedrive,
`netlify/functions/pd_deal.mjs`) a `strop:<email>` se zapisují bez mazání
a zůstávají v Blobs napořád; v zálohách nejsou. Navrženo: úklid starých
záznamů (stáří, nebo při smazání účtu).
**OPRAVENO v18.10.13 (dávka H1):** noční otisk (`functions/zaloha_nocni.mjs`)
po záloze volá `netlify/lib/uklid.mjs` → `pdCacheUklid`: smaže `deal:`,
`dealy:` a `strop:` starší **30 dní** (výchozí volba dávky, `PD_CACHE_UKLID_DNU`)
a záznam, u kterého stáří nejde zjistit. Chyba úklidu zálohu neohrozí.
Zbývá (vědomě): záznamy mladší 30 dní, mazání `strop:` hned při smazání
účtu se nedělá (úklid ho smaže do 30 dní). Test `netlify/test_uklid.mjs`,
mutace B174 (4).

### B175 — analytika: server klíče prvků jen ořízne (úkol #427) — OPRAVENO v18.10.13

Oprava B89 čistí klíče prvků jen v prohlížeči (`src/analytika.js`);
server (`netlify/functions/analytika.mjs`) je jen ořízne na délku. Záznamy
se jmény v klíčích z doby před v15.10.2 zůstávají až 24 měsíců.
Navrženo: serverová očista týmž kódem a jednorázový úklid.
**OPRAVENO v18.10.13 (dávka H1):** `analytikaKlicOrez` (`src/analytika.js`,
běží i na serveru) nahradí vše od první „(“ za „(…)“ — týž výraz jako
`analytikaKlic` v prohlížeči; čistí kliky, zdržení i prvky po uživatelích
při každém slití (zápis dne i souhrn za období). Uložené dny jednou projde
noční očista (`analytikaOcista` v `netlify/lib/uklid.mjs`), přepíše jen dny,
které ji potřebují (`analytikaDenOcisti`), a zapíše značku `ocista-b175`.
Testy `src/test_analytika.js` (B175), `netlify/test_uklid.mjs`, mutace B175 (4).

### B177 — podobné znaky ‹ › ＜ ＞ ve jménu u razítka (vědomá mez)

`jmenoText` a `razitkoKdo` (`netlify/functions/uzivatele.mjs`,
`netlify/lib/sdilene.mjs`) odstraní jen ASCII `< >`. Podobné znaky projdou;
skutečný e-mail je ale v razítku vždy na konci, takže jméno nikoho
nezamaskuje. Jen informace.

### Kolize čísla B178 — nechycená mutace B31 (audit 15. 10.) — UZAVŘENO v15.10.14

Audit 15. 10. přidělil B178 nechycené mutaci „B31: hesloVerze se obnovou
sníží“ (test B31 po B93 zkoušel jen obnovu s jiným heslem). Opraveno
v15.10.14 (S10, `6d9ecdb`), mutace chycena. **Není to B178 auditu 17. 10.**
(výška šachty / meze pásu „jiné“, opraveno O6 v17.10.4, níž) — v repu
platí B178 = nález 17. 10.; nález 15. 10. se uvádí jako „B178 (15. 10.) / B31“.

## Audit kola 26 — B178 a B179 (opraveno v17.10.4, rozhodnutí J. V. 17. 10. 2026)

### B178 — výška a rozměry stěny u schváleného pásu „jiné" — OPRAVENO v17.10.4

**Původní mez (do v17.10.1):** obsah výjimky nesl rozsah pásu tak, jak je
zadaný (poslední pás `doM: null`), ne horní hranu stěny. Schválený úzký pás
nahoře šel po schválení roztáhnout zvýšením zdvihu (pokus kola 26: 9 → 40 m,
plocha 2,37 → 62,79 m², zámek 200; `podklady/AUDIT26_pokus_B178_vyska.mjs`).

**Oprava:** meze pásů počítá jediná funkce `oplasteniPasyMeze`
(`src/engine.js`) pro výpočet i výjimku — horní hrana `zdvih + přejezd`,
ořez mezilehlých pásů, pás nulové výšky vypadne. Obsah `p` =
`[stěna, i, název, sazba, odM, doM po ořezu, délka stěny ze zadání]`
(A, C = šířka, B, D = hloubka). Karta výjimek ukazuje rozsah a **plochu
pásu v m² z výpočtu jádra** (`vyjimkyPasyPlochy`, navazuje B165). Výjimky
s pásem „jiné" schválené před v17.10.4 přešly do „čeká znovu".

**Zbytek opraven v17.10.5 (B165, rozhodnutí J. V. 17. 10. 2026):** obsah
výjimky s pásem „jiné“ nese i **plochu každého pásu z výsledku jádra**
a klíč `l` se **světlíky „jiné“ u dveří** (`[kde, stěna, název, sazba,
m²]`) — `vyjimkyPlochyJadra`, server i prohlížeč počítají `vypocet` týmž
katalogem JEKLY (`ctx.jekly`). Plocha je v obsahu **na 0,1 m² nahoru**
(B183 volba b, J. V. 20. 10. 2026, v20.10.5; do v20.10.4 na celé m²):
2,50 → 2,5; 2,51 i 2,60 → 2,6; 2,61 → 2,7 — schvalovatel vidí a schvaluje
vždy horší variantu (plochu nejvýš o necelou desetinu větší). Nekrytý
nárůst bez nového schválení je **< 0,1 m² na pás či světlík** × rozdíl
sazeb a vždy jen do plochy, kterou schvalovatel viděl (vědomá mez).
Obsah s pásem nese značku tvaru `v: 2`. **Výjimky schválené před v20.10.5**
(obsah na celé m², bez značky) platí dál, dokud se jejich obsah starého
tvaru nezmění (`obsahStary`, `vyjimkaObsahSedi` v prohlížeči i na serveru) —
u nich zůstává mez < 1 m², kterou schvalovatel tehdy schválil; první změna,
která obsah starého tvaru změní, je vrátí do „čeká“ a nové schválení už je
v novém tvaru. Nový tvar se starým zaokrouhlením nikdy neporovnává (značka),
nové schválení razí server vždy z nového obsahu a záznam starého tvaru
nejde podvrhnout (rozhodnutí bez práva = 403). Chyba výpočtu nebo chybějící
katalog = plocha `null` → obsah se liší od schváleného → zámek 403
(fail-closed). Obsah jen se směsí ceníku má tvar jako dřív (schválení
platí dál); výjimky s pásem „jiné“ schválené před v17.10.5 čekají znovu.

**Původní poznámka (do v17.10.4, vyřešeno v17.10.5):**
- Obsah nese **délku stěny ze zadání**, ne vnější rozměr, se kterým počítá
  jádro (profily a způsob zasklení ho mění o centimetry). Změna profilu nebo
  zasklení po schválení plochu pásu posune o jednotky procent, obsah ne.
- **Světlíky u dveří** berou materiál podle převažujícího typu pásů stěn
  B–D. Pás „jiné", který převažuje, se tak promítne i do světlíků; jejich
  plocha závisí na dveřích (počet nástupišť, šířka vstupu), které obsah
  výjimky nenese. Schválení pásu tak kryje i světlíky v počtu a velikosti,
  jaké má šachta později. Řešení by bylo dát do obsahu plochu světlíků
  z výsledku jádra (server ho umí spočítat, `zamekVysledekSpocti`).
- **Rozhodnutí J. V. 17. 10. 2026:** obě výše uvedené části zůstávají vědomou
  mezí; dořeší se spolu s B165 (plocha z výsledku jádra do obsahu výjimky).

### B165 — schvalovatel nevidí částky výjimky; vlastní schválení — ČÁST 1 OPRAVENA v17.10.5, ČÁST 2 VĚDOMÁ MEZ (#425)

**Část 1 (J. V. 16. 10. 2026):** karta Cenové výjimky ukazuje tomu, kdo smí
rozhodnout (administrátor, `sleva.schvalovani`), u každé položky směsi
**použitou a ceníkovou hodnotu** (platný ceník), u pásu „jiné“ použitou
a nejnižší ceníkovou sazbu, plochu a světlíky, a **dopad na cenu strany**
(OCK cena bez DPH, PROJ celkem) v % a Kč — položka po položce i celkem
(`vyjimkyDopad`: cena varianty − cena s ceníkovou hodnotou). Obchodník bez
práva rozhodovat čísla nevidí (ceníkové sazby platného ceníku mu karta
neprozradí). Vše přes `esc()`. Na obsah ani na cenu dopad vliv nemá.

**Část 2 (vědomá mez, rozhodnutí J. V. 18. 10. 2026):** role s právem
`sleva.schvalovani` (i administrátor) schválí výjimku, o kterou sama
požádala nebo kterou má ve vlastní zakázce — server porovnává jen právo, ne
osobu žadatele (`vyjimkyServerKontrola`). Návrh (server 403, když
schvalovatel = žadatel nebo autor zakázky; administrátor vždy) poslán
koordinaci 17. 10. 2026. **J. V. 18. 10.: „zatím ponechat“ — systém se
testuje, do budoucna se změní (roadmapa #425).** Do té doby se chování
nemění.

### B179 — příznak „cena dle nabídky" mimo příplatky a z ceníku varianty — OPRAVENO v17.10.4

**Původní mez (do v17.10.1):** očista mapy `dleNabidky` pustila každou
známou číselnou cestu OCK (i `C.montazHodKc`) a zveřejnění bralo mapu
z ceníku otevřené varianty — i té, kterou uložil obchodník (pokus kola 26:
montáž za 1 Kč/h bez schválení, zámek 200;
`podklady/AUDIT26_pokus_B179_priznak.mjs`).

**Oprava (J. V. 17. 10. 2026: příznak jen u příplatků):**
`cenikDleNabidkySmi` pustí jen `C.priplatky.*` — v očistě (server
i prohlížeč) i v `cenikDleNabidkyJe`, takže příznak u montáže v platné verzi
zveřejněné před opravou nic nepovolí. Mapa pro zveřejnění =
`cenikDleNabidkyProZverejneni(platný ceník, změny správce v relaci)`;
ceník varianty se nečte (`progKontext`, sloupec Nastavení → Ceník).

**Co zůstává:** server mapu od správce přijme tak, jak ji pošle (očištěnou
na příplatky) — správce smí příznak u příplatku vědomě nastavit. Starý
klient (před v17.10.4) by dál posílal mapu z varianty; server z ní pustí
jen příplatky.

### B181 — znění hlášky výjimky podle razítka ceníku z požadavku (mez znění)

Znění „<položka>: cena pod ceníkem" vs. „směs platného ceníku a starších
cen" se volí podle `cenikRazitko.verze` z těla požadavku — upravený klient
si vybere znění. Obsah výjimky ani platnost schválení to nemění (karta dál
vypisuje názvy položek). Zapsáno jako mez (audit kola 26).

### B157 — volná pole krycího listu cizí odeslané nabídky (záměrné chování)

**Co dělá:** po odeslání nabídky zůstávají v krycím listu volná pole (mimo
pole, která jsou v nabídce). Server je při uložení přijme od kteréhokoli
přihlášeného uživatele — autora zakázky nehlídá (zakázky na serveru
vlastníka nemají; `netlify/lib/zakazka_kontrola.mjs`). Pole nabídky zůstávají
zamčená pro všechny (409).

**Co nedělá:** neomezuje volná pole na autora, vedoucího nebo administrátora.
Cizí obchodník tak změní i pole, která půjdou do budoucí SoD (pokuta za den,
termíny, podpisy). Prohlížeč cizímu obchodníkovi úpravu odeslané varianty
nenabízí (`zamekCteniSmiOdemknout`), dovoluje ji jen server.

**Proč to tak zůstává:** rozhodnutí J. V. 15. 10. 2026: „ano, smí (cizí
obchodník smí měnit volná pole krycího listu u odeslané nabídky), možná to
bude i třeba; pokud je to tak dnes nastavené, tak to neměň." Chování dokládá
`netlify/test_kryci_po_tisku.mjs` (B157: 200, pole nabídky 409).

### B156 — odhlášení a uložení profilu zapisují celý účet

**Stav po SEC-S2 (#514, v23.10.5):** audit S1 ukázal, že mez byla horší, než
se psalo — změna vlastního hesla (`mojeheslo`) zapisovala celý účet přečtený
před počítadly, čekáním brzdy (okno si útočník roztáhl sám neúspěšnými
pokusy) a scryptem, takže vracela snížení role, vypnutí i **smazání** účtu
(smazaný účet ožil jako Administrátor). **Opraveno:** `mojeheslo` účet
těsně před zápisem přečte znovu (ve `vyhradne('uzivatele/<e-mail>')`);
chybí, je vypnutý, archivovaný nebo má jinou verzi či otisk hesla → 409 a nic
se nezapíše, jinak se na čerstvý záznam přepíšou jen pole hesla. Uložení
profilu přepisuje na čerstvý záznam jen pole profilu; odhlášení čte znovu
a zvyšuje jen verzi hesla (od 13. 10.). **Zbývá:** akce správce (role,
zapnutí, reset hesla, archiv) dál zapisují celý účet přečtený na začátku —
souběžná změna hesla uživatelem se tak může přepsat zásahem správce.
*Oprava popisu (audit 20. 11. 2026, B240):* „bezpečný směr“ neplatil — zásah
vracel i `hesloVerze` a otisk hesla, takže odhlášená relace znovu platila.
**Opraveno v dávce NN (B240):** akce správce přečte účet znovu těsně před
zápisem ve `vyhradne('uzivatele/<e-mail>')` a přenese jen pole, která
změnila. Mezi instancemi funkce jen druhé čtení (B158). Text níž popisuje
stav před v23.10.5.

**Co dělá:** odhlášení (`netlify/functions/odhlaseni.mjs`) a uložení profilu
nebo podpisu (`netlify/functions/uzivatele.mjs`, akce `profil`/`podpis`)
přečtou celý záznam účtu, změní své pole a zapíšou ho celý zpět.

**Co nedělá:** zásah správce mezi čtením a zápisem (vypnutí účtu, reset
hesla — `hesloVerze`, snížení role) se tím přepíše starým stavem. Cesta
zneužití: obchodník, kterému správce účet vypíná nebo snižuje roli, ukládá
profil nebo se ve smyčce přihlašuje a odhlašuje; trefí-li zápis do okna
mezi čtením a zápisem správce, zásah se ztratí (pokus s pozdrženým zápisem:
vypnutý účet zůstal zapnutý, reset hesla se ztratil, Vedoucí zůstal
Vedoucím; přes odhlášení 7 ze 7). Pravděpodobnost na ostrých Netlify Blobs
neměřena. Stejná třída jako B92 (opraveno jen u převodu zakázek).

**Proč to tak zůstává:** rozhodnutí J. V. 15. 10. 2026. Postup pro
správce: po vypnutí účtu, resetu hesla nebo změně role si v seznamu
uživatelů ověřit, že změna drží (obnovit stránku); u sporného účtu zásah
zopakovat.

## Audit kola 25 — B158, B159, B161, B162a, B164 (dávka A1, 16. 10. 2026, v16.10.4)

Zadání koordinace (#420): B158 a B159 opravit, B161, B162a a B164 zapsat
jako vědomé meze. Opravy mají zbytkové meze, které jsou tu taky.

### B158 — zbytek: strop Pipedrive mezi instancemi funkce

**Co dělá:** od v16.10.4 se čtení a zápis počítadla stropu čerstvých
načtení dealu (30 za hodinu) řadí ve výhradním úseku (`vyhradne` v
`netlify/lib/sdilene.mjs`). 200 souběžných požadavků v jedné instanci
funkce pustí do Pipedrive nejvýš 30 (`netlify/test_pd_pristup.mjs`).

**Co nedělá:** dvě různé instance funkce (Netlify je při náporu spustí
souběžně) se navzájem nevidí — každá řadí jen své požadavky. Netlify Blobs
nemá atomický inkrement; podmíněný zápis (etag) v cloudu ověřit nejde
(stejná mez jako B4). Dopad: strop může přetéct o násobek počtu instancí,
u každého účtu s právem `crm.pipedrive` (od v15.10.7 výchozí všem
obchodníkům a vedoucím), jen rozpočet volání, ne data, a jen do vyčerpání
denního rozpočtu Pipedrive (ten hlídá Pipedrive sám).

### B159 — zbytek: požadavek bez hlavičky Origin

**Co dělá:** od v16.10.4 `prihlaseny()` u zápisu (ne GET/HEAD) s hlavičkou
Origin odmítne `Origin: null` a tělo jiného typu než `application/json`
(401). Aplikace posílá vždy JSON (`onlineApi`), DELETE bez těla.

**Co nedělá:** bez hlavičky Origin se nic neodmítá (curl, testy, starší
klienti) — stejná zásada jako u B17. Prohlížeč Origin u POST/DELETE posílá
vždy, takže CSRF z prohlížeče tudy nevede.

### B161 — hlavička odeslané nabídky v dotisku (vědomá mez)

**Co dělá:** pole krycího listu s `bind` (název akce, adresa, objednatel)
zapisují do hlavičky zakázky, která je ze zámku varianty vyjmutá záměrně
(6. 10. 2026) — hlavička patří celé zakázce, ne jedné odeslané variantě.

**Co nedělá:** dotisk odeslané nabídky bere `NAZEV_AKCE`, `ADRESA`
a `OBJEDNATEL` z dnešní hlavičky, takže může nést jiný text, než jaký
zákazník dostal. **Cena se nemění** (částky drží zmrazený výsledek zámku).
Doklad o tom, co odešlo, je soubor nabídky odeslaný zákazníkovi a záznam
`tisky[]` (datum, číslo). Řešit by šlo otiskem hlavičky do zámku; dnes
se nedělá (sporné, viz audit 25).

### B162a — starší verze ceníku v online zakázkách (doplnění vědomé meze)

**Co dělá:** P12(d) ořezává historii ceníku v `/api/program` pro role bez
práva na náklady.

**Co nedělá:** online zakázka nese ceník varianty z doby uložení (zmrazená
kopie — bez ní by se stará nabídka přepočítala jinak). Obchodník tak přes
`GET /api/zakazky?soubor=` dostane i **starší verze** ceníku (nákladové
sazby a marži té doby). Patří to pod vědomou mez „ceníky v online
zakázkách zůstávají" — jen ji doplňuje o starší verze. `test_p12_naklady`
hlídá jen `/api/program`.

### B164 — zámek SoD stojí na záznamu tisku od klienta (vědomá mez)

**Co dělá:** zámek krycího listu po smlouvě o dílo vzniká záznamem typu
`sod`/`sodProj` v `tisky[]`, který posílá klient při tisku. Zapsaný tisk
už smazat nejde (409) a od té chvíle server pole SoD hlídá.

**Co nedělá:** upravený klient může SoD vytisknout bez záznamu a pole
dál měnit. Stejná třída jako tisk nabídky (důvěra v klienta při tisku,
viz B62): server nemá jak poznat, že se v prohlížeči tisklo. Od v16.10.4
po SoD zůstávají volné jen údaje zmocnitele plné moci (`pm*`, B163).

## Zbytkové meze uzavřených nálezů

### B61 — zámek pod jiným jménem souboru

Od 23. 9. 2026 server odmítne **nový** zámek, jehož číslo nesedí na data
zakázky nebo nemá značku `cisloPapir`. Výsledek nového zámku navíc přepočítá
(B59). Zbývá jedna mez: kdo si upraví klienta, může změnit číslo zakázky
**i** číslo v zámku tak, aby spolu seděly. Vznikne tím nová zakázka pod
novým jménem souboru, ale původní soubor s původním číslem zůstane
nedotčený, takže se stopa neztratí. Server navíc na razítko ověření napíše,
jestli čísla výsledku sedí na data.

### B62 — razítka existujícího zámku

Od 23. 9. 2026 bere server `kdo`, `popis` a `sablona` u existujícího zámku
z uložené verze. U `tisky[]` a `odemceni[]` platí uložený začátek, přidávat
se smí. Nové záznamy do `tisky[]` ale dodává klient. Server hlídá, že se nic
nepřepíše ani neubere, ne kdo dotisk provedl.

### B119 — přísné ověření nového zámku

Od 6. 10. 2026 se zmrazený výsledek NOVÉHO zámku porovnává vždy přísně
(nespárovaný řádek je rozdíl, jádro nese i součty příplatků a volitelných).
Původní návrh porovnával volně, když výsledek uváděl jinou verzi aplikace —
nezávislá revize 6. 10. ukázala, že verzi posílá klient, takže to byl
obchvat; zrušeno. Zbývající mez: stránka načtená před nasazením verze, která
mění tvar výsledku (přidaný nebo ubraný řádek), dostane u poctivé nabídky
„nesouhlasí" — hláška po uložení radí obnovit stránku a vytisknout znovu.

### B149 — obnova ověřuje zámek ze zálohy volně (vědomá mez, 12. 10. 2026)

Při ukládání se nový zámek porovnává přísně (B119, B146). Obnova ze zálohy
zámek nezakládá — nese zámek, který vznikl dřív a možná jinou verzí
aplikace —, proto jeho zmrazený výsledek ověřuje volně (P6): jiný tvar
výsledku ani nespárovaný řádek rozdílem nejsou. Přísné ověření by
u poctivé starší nabídky hlásilo falešné „nesouhlasí". Zbývá mez: kdo si
upraví soubor zálohy, může do zámku vložit řádek navíc nebo pole jiného
tvaru a obnova ho zapíše s razítkem „shoda". Obnovu smí jen administrátor,
čísla (součty, ceny řádků, které se spárují) se porovnávají i volně, zámek
ze souboru, který neprošel, je ve výsledku obnovy vypsaný jako sporný
a otisk na serveru (B98) se nedá upravit vůbec. Výchozí návrh: ponechat;
přísné ověření i u obnovy jen na pokyn J. V.

### B184–B186 — vědomé meze (kolo 27, 18. 10. 2026)

- **B184:** ruční množství a cena řádku pásu nejsou v obsahu cenové výjimky.
  Obchodník je uložit nesmí (403); role s `sloupce.naklad` přepíše jakoukoli
  cenu i bez výjimky — stejná důvěra jako dosud.
- **B185:** opis čísla SoD a data podpisu do ručních hodnot při prvním tisku
  SoD dělá jen prohlížeč; server ho nevyžaduje (třída B164 — zámek po tisku
  závisí na klientu).
- **B186:** číselné pole zadání uložené jako text (např. zdvih „9“) projde
  uložením, jádro z něj dá NaN a zámek server odmítne (fail-closed). Starší
  stav; kandidát na drobnou dávku hygieny (převod čísel při importu).
  **OPRAVENO v18.10.13 (dávka H1):** `importZakazka` (`src/zakazka.js`,
  běží v prohlížeči i na serveru) převede `zadaniCislaZTextu` číselná pole
  zadání OCK a PROJ (klíče číselné ve výchozím zadání, i ve formátu v1)
  z textu na číslo — jen text, který celý je číslo s desetinnou tečkou.
  Desetinná čárka („9,5“) se nepřevádí a server ji dál odmítá 400 (B134,
  B137); nečíselný text zůstává. Testy `src/test_cisla_textem.js`,
  `netlify/test_koncova_cena.mjs` (B186), mutace B186 (4).
- **B187:** `overit_xss.mjs` neprocházel kartu výjimky v pohledu
  schvalovatele (sazby, dopad, světlíky „jiné“ s payloadem v názvu pásu).
  **OPRAVENO v18.10.13 (dávka H1):** oblast „B187: karta výjimky
  schvalovatele“ — pásy „jiné“ stěn B–D s payloadem v názvu, nad dveřmi
  materiál stěn; administrátor musí doložit vykreslení sazeb, dopadu
  i světlíků s payloadem (383/0). Pojistka: po odebrání `esc()` z názvu
  světlíku v `vyjimkyKarta` harness hlásí spuštěný payload (379/4).

## Audit kola 28 — B188–B193 (dávka N4, 18. 10. 2026, v18.10.11 → v18.10.12)

Zpráva `podklady/AUDIT_2026-10-18_v18.10.11.md`, pokusy `podklady/AUDIT28_pokus_*.mjs`.

### B188 — matice zobrazení přes obnovu ze zálohy bez hesla — OPRAVENO v18.10.15

Doplňuje B168: `POST /api/obnova` s částí `zobrazeni` zapisovala matici jen
po očistě, heslo správce chtěla jen u části `uzivatele`. Od v18.10.15
(roadmapa #429) chce obnova mimo náhled `potvrdHesloSpravce`, kdykoli by
matici zapsala (`obnovaNeseMatici`: část vybraná a záloha ji nese jako
objekt) — **ze souboru, z otisku i v dávce rozpracované obnovy**. Ověří se
před zámkem a otiskem; chybějící či špatné heslo → 401, série → 429, nic se
nezapíše. Náhled heslo nechce. Jiné serverové cesty zápisu
`program/zobrazeni` nejsou (jen `/api/zobrazeni`, B168); import konfigurace
v prohlížeči jde na server týmž `/api/zobrazeni`. Hlídá `test_zobrazeni_heslo`
(oddíl B188), pokus `AUDIT28_pokus_obnova_matice.mjs` P3 (401) a mutace „B188: …“.
Mez: části `program` (ceník) a `firma` heslo nechtějí ani na své přímé cestě —
to je otázka rozsahu B168, ne obejití.

### B189 — výchozí režim DPH ve SoD realizace podle DIČ — VYŘEŠENO v19.10.1 (rozhodnutí J. V. 19. 10. 2026)

`kryciDphRezimVychozi`: DIČ CZ → přenesená daňová povinnost (tuzemsko, § 92e
ZDPH, jako šablona v2), bez DIČ → česká DPH, DIČ jiného státu EU i mimo EU →
**bez výchozí volby** (místo plnění u stavby určuje adresa nemovitosti, ne DIČ).
Bez zvoleného režimu smlouva o dílo realizace **nevznikne** (fail-closed):
`sodDphZabrana` v `src/sod.js` — `sodData` hází, takže zastaví serverovou
i místní šablonu (obě jdou přes registr dokumentů), a `dokumentZabrana('sod')`
zhasne tlačítko s toutéž větou a odkazem na volbu v krycím listu. Ruční volba
má přednost; uložená volba i zmrazené předvyplnění zamčené varianty se
nemění. Vlastní znění režimu se počítá jako volba (symboly zůstanou `{{…}}`).
Hlídá `src/test_sod_en.js` (2c, oddíl B189; proti 62bd0b6 40/7 → 47/0),
pokus `AUDIT28_pokus_sod.mjs` P1 (otočen), mutace „B189: …“ (8 v jádru, 1
v `netlify/mutace.mjs`). **Mez:** znění vět je předběžné do kontroly účetní
(`podklady/SOD_EN_KONTROLA.md`, body 1–6); smlouvy vytištěné před v19.10.1
bez uložené volby se při dotisku řídí novou výchozí volbou (CZ → přenesená).

### B190 — skladné s tečkou tisíců — OPRAVENO v18.10.12

`sodSkladneKc` přijme jen celé číslo nebo 1–2 desetinná místa (mezery,
„,-“ a „Kč“ pomine); „1.500“ nebo „1.000,50“ se nevyplní a `{{SOD_SKLADNE}}`
zůstane k doplnění. Test `src/test_sod_en.js` (2c), mutace „B190: …“.

### B191–B193 — kolo 28 (B191 a B192 upraveny v19.10.4, dávka H2)

- **B191 — OPRAVENO v19.10.4:** blok `CIN_*` z `blokyPryc` s nevyváženými
  značkami (ručně upravená šablona — začátek v tabulce a konec za ní, značka
  bez páru) dřív v dokumentu zůstal a značky zmizely — smlouva vyjmenovala
  nenabízenou činnost. Teď `odstranPrazdneBloky` hází a dokument nevznikne
  (fail-closed, hláška „Opravte šablonu“). Blok mimo seznam (kapitoly
  nabídky) se řídí obsahem jako dřív — nevyvážený zůstane i se značkami pryč.
  Kontrola při zveřejnění šablony nepřibyla (doporučení zůstává). Test
  `src/test_sod_proj_rozsah.js` (2), mutace „H2 B191: …“.
- **B192 — zmírněno v19.10.4, mez trvá:** k mezi B168 — heslo správce leží
  v paměti stránky v čitelné podobě (`ZOBRAZENI_HESLO.h`). Skript vložený do
  stránky (XSS; CSP dovoluje `unsafe-inline`, B5) by ho přečetl, případně
  podvrhl `dotazHeslo`; cookie je HttpOnly, heslo jde ale použít i mimo
  relaci (přihlášení). Do úložiště prohlížeče ani do logu se nedostane.
  Od v19.10.4 se okno 10 minut počítá **od zadání hesla** — uložení matice
  ho neprodlouží (dřív klouzavě, při průběžném ukládání neomezeně). Test
  `src/test_zobrazeni_heslo_okno.js`, mutace „H2 B192: …“. Úplné řešení
  (heslo vůbec nedržet, např. krátkodobý token od serveru) je změna
  rozhraní — doporučení pro J. V., ne oprava bez rozhodnutí.
- **B193:** harnessy PROJ v3 (`test_sablona_proj_v4`, `overit_nabidka_proj_word`)
  čekají šablonu PROJ v3 pod jménem `Sablona_NABIDKA_PROJ.docx`; na Disku je
  pod tím jménem starší verze (podklad, ne kód).

## Audit K3 — #151 N5/N6, B194 (dávka O5, 20. 10. 2026, v20.10.1)

Podklad `podklady/K3_AUDIT_19_10.md` (K3-N14: tyto meze tu chyběly).

### #151 N6 — kopie zálohy na Disk Google (vědomá mez, rozhodnutí J. V. 19. 10. 2026)

- **Kopie nenese otisky hesel ani podpisy.** Po ztrátě webu i serverových
  otisků se z kopie na Disku obnoví data, ale účty dostanou nová hesla
  (obnova ze souboru hesla nebere, B27) a skeny podpisů se nahrají znovu.
- **Části vybírá povolený seznam** `KOPIE_DISK_CASTI`
  (`netlify/lib/zalohovani.mjs`, K3-N12 v20.10.1). Nové úložiště na Disk
  samo neodejde — zapisuje se do seznamu vědomě (test `test_zalohy.mjs` N6).
- **Kopii zapisuje prohlížeč správce** do složky, kterou vybere; server
  o kopii ví jen ze záznamu `kopie-disk`, který prohlížeč pošle. Od v20.10.2
  (K3-N1, rozhodnutí J. V. 20. 10. 2026) server záznam ze složky jiného
  jména než „_Zaloha Netlify DB“ odmítne (400) a klient do jiné složky
  vůbec nezapíše. Jméno složky hlásí klient — server ho ověřit nemůže.

### #151 N5 — retenci odemyká záznam od klienta (zmírněno v20.10.1, mez trvá)

- Retence nočních a ručních otisků smaže něco jen při záznamu kopie na Disk
  mladším 7 dní. Od v20.10.1 (K3-N1) musí záznam popisovat kopii
  **nočního otisku, který v úložišti je** (původ `nocni-otisk`, jméno
  souboru k němu, velikost > 0, platný SHA-256) — nepodložený záznam
  („aktuální stav“, velikost 0, bez otisku) retenci neodemkne.
- **Trvá:** server nemá jak ověřit, že soubor na Disku opravdu leží (Netlify
  na Disk nedosáhne). Kdo má relaci správce, může POSTem s věrohodnými poli
  retenci odemknout. Dopad omezuje pravidlo retence (nic před 20. 10. 2026,
  denní otisky až po 30 dnech, první v měsíci 12 měsíců, nejnovější nikdy).
- **v20.10.2 (K3-N1, rozhodnutí J. V. 20. 10. 2026):** záznam `kopie-disk`
  přijme server jen s **heslem přihlášeného správce** (`hesloSpravce`,
  stejný mechanismus a limit pokusů jako matice zobrazení a obnova — B77,
  B168) a jen ze složky „_Zaloha Netlify DB“; uložený záznam nese značku
  `potvrzeno: 'heslo-spravce'` a retenci odemkne jen takový. Kdo má jen
  cookie správce, retenci neodemkne. Záznamy zapsané před v20.10.2 značku
  nemají — retence počká na první novou kopii. Trvá: kdo zná heslo správce,
  může věrohodný záznam poslat i bez souboru na Disku.
- **Pojistka proti tiché ztrátě dat (K3-N13, rozhodnutí J. V. 20. 10. 2026):**
  nese-li nový noční otisk méně než 50 % zakázek nebo účtů proti
  předchozímu nočnímu, retence se ten den přeskočí, do logu jde varování
  a záznam `retence-varovani` ukáže hlídka v Nastavení → Databáze a po
  přihlášení správce (30 dní). Mez: pomalý úbytek (každou noc méně než
  o polovinu) pojistka nezachytí; porovnávají se jen počty, ne obsah.
- **Retence stojí do potvrzení (K4-N13, dávka O11, rozhodnutí J. V.
  21. 10. 2026):** do O11 stála retence jen tu jednu noc — další noc se nový
  otisk porovnal s už „chudým“ a retence mazala dobré otisky z doby před
  ztrátou, jak dosáhly 30 dní. Teď po poklesu retence **stojí, dokud správce
  varování nepotvrdí** tlačítkem „Úbytek byl záměrný“ v Nastavení → Databáze
  (`POST /api/zaloha_vynuceno { akce: 'retence-potvrdit', den, hesloSpravce }`
  — jen Administrátor, s heslem správce, `den` musí sedět s varováním, jinak
  409), **nejdéle 30 dní** od varování; pak běží normálně. Nečitelný záznam
  varování = nemazat. Nový pokles zapíše nové varování (a nových 30 dní).
  Meze: kdo zná heslo správce, retenci potvrzením odemkne (jako záznam kopie,
  #151 N5); po 30 dnech bez potvrzení retence maže i bez reakce správce
  (úložiště nesmí růst donekonečna); otisky před 20. 10. 2026 a první
  v měsíci se nemažou nikdy.

### #151 N1 — limit vynucených otisků (K3-N4, rozhodnutí J. V. 20. 10. 2026, v20.10.2)

- Ruční „Zálohovat teď“ a otisk při přihlášení správce mají dohromady limit
  **1 za 10 minut a 20 za 24 hodin** (klouzavě); nad limit server odpoví
  429 s hláškou, kdy to půjde znovu. Noční otisk a otisk před obnovou se
  nepočítají a limit je nezastaví. Počítá se z klíčů otisků v úložišti
  (čas je v klíči). ~~Mez: dva souběžné požadavky v téže sekundě mohou projít
  oba.~~ **Opraveno v O9 (K4-N5):** audit K4 ukázal, že limit šlo obejít po
  celou dobu pořizování otisku (klíč otisku vznikal až na konci — pokus:
  12 požadavků po 250 ms → 5× 200). Od O9 se před pořízením zapíše rezervace
  `vynucene-rezervace/<slot>~<náhoda>`, která se do limitu počítá jako otisk;
  v jedné instanci funkce se kontrola a rezervace řadí za sebe (`vyhradne`),
  mezi instancemi rozhoduje druhá kontrola po zápisu rezervace (kdo uvidí
  cizí rezervaci, svou smaže a odmítne — při souběhu dvou instancí se
  odmítnou obě). **Trvá:** Blobs nemají podmíněný zápis, takže úplně
  transakční to není — dvě instance, které zapíšou rezervaci a znovu čtou
  v řádu milisekund přesně proti sobě, se odmítnou obě (fail-closed, žádný
  otisk navíc). Rezervace po pádu funkce dožije 24 h a pak se uklidí.

### K3-N15 — zveřejnění Firmy jen s relací administrátora (vědomá mez, rozhodnutí J. V. 20. 10. 2026)

- `POST /api/firma` chce roli Administrátor, **ne heslo správce** (B168 se
  na Firmu nerozšiřuje — rozhodnutí J. V. „beze změny“). Firma od #367 nese
  i výchozí platební podmínky, pokuty, záruky a texty nabídky PROJ pro
  všechny NOVÉ nabídky; kdo má cookie správce, může je změnit bez hesla.
  **Odeslané nabídky (K4-N1; text opraven v O9, zmrazení doplněno v O10
  podle rozhodnutí J. V. 21. 10. 2026):** při prvním zamčení varianty se
  zmrazí věty kalendáře plateb a díly SoD (OCK, `kryci.zmrazenoPodminky.vety`),
  **od O10 i kapitoly nabídky OCK IV.–VI. (`FIRMA_NAB_POZADAVKY/TERMINY/PREDANI`)
  a doložky OCK** (`kryci.zmrazenoPodminky.kapitoly` — syrový text neprázdných
  polí ve všech jazycích a název firmy pro `{FIRMA}`; `{TERMIN}` je údaj
  zakázky a dosazuje se při tisku) a texty nabídky PROJ včetně doložek
  (`kryciProj.zmrazenoPodminky`). Dotisk zamčené varianty se snímkem tiskne
  znění z doby odeslání; snímek hlídá server porovnáním dat zámku (změna,
  smazání i dopsání snímku do zamčené varianty → 409). **Zbývající meze:**
  varianty zamčené před O10 (bez snímku kapitol) tisknou kapitoly a doložky
  OCK dál z aktuální Firmy — nic se zpětně nepřepočítává; ve zmrazených
  doložkách PROJ se `{FIRMA}` dosazuje z aktuálního názvu firmy; ostatní
  firemní údaje dokumentu (adresa, kontakty, logo) se nezmrazují.
  Rozpracované nabídky převezmou změnu vždy. Souhrnný strop podmínek
  500 kB (K3-N18) omezuje velikost záznamu.
- **Velikost zakázky (K4-N18, O9):** snímek podmínek se ukládá do každé
  zamčené varianty (a s ním celý výsledek, A1); od O10 v něm jsou i kapitoly
  OCK (výchozí texty ve 4 jazycích asi 8 kB, ukládají se jen neprázdná pole). Se Firmou u stropu 500 kB
  by asi 8 zamčených variant narazilo na strop zakázky 4 MB. Od O9 server
  při 413 vypíše, z čeho se velikost skládá (přílohy a fotky / zmrazené
  údaje odeslaných variant / ostatní) a u odeslaných variant poradí založit
  novou zakázku — zamčené varianty se zmenšit nedají. Dnešní texty mají
  jednotky kB, prakticky to nenastává.

### Audit K4 — opravy bez rozhodnutí J. V. (dávka O9, 21. 10. 2026)

- **K4-N14 — záznam kopie jen k čerstvému otisku:** retenci odemkne jen
  kopie jednoho ze 7 nejnovějších nočních otisků v úložišti (do O9 i kopie
  libovolně starého otisku — staré otisky se nemažou). Počítá se z klíčů,
  ne z hodin. Trvá mez #151 N5: kdo zná heslo správce, pošle věrohodný
  záznam i bez souboru na Disku.
- **K4-N15 — kopie na Disk jen po kliknutí:** automatika po přihlášení
  správce kopii nepořizuje ani se neptá na heslo, jen připomene tlačítko.
  `posledni_kopie.json` se na Disk zapíše až po přijetí záznamu serverem;
  soubor zálohy, který se zapsal před odmítnutím (špatné heslo), na Disku
  zůstane jako platná záloha, jen se nezapočítá.
- **K4-N16 — okno hesla správce od zadání:** heslo zadané u obnovy drží
  paměť stránky 10 minut od zadání, ne od konce obnovy; obnova delší než
  okno heslo neuloží. Riziko trvá jen spolu s XSS (B5, B192).
- **K4-N7 — „Zapsat výchozí hodnoty“ zveřejní jen podmínky:** liší-li se
  místní Firma od online kopie i jinde, odejde online kopie s novými
  podmínkami a ostatní rozdíly zůstanou jen místně (hláška je vyjmenuje).
  Bez online kopie se zveřejní celá Firma jako dosud (první zveřejnění).
- **K4-N12 — vstup záloh jako text:** pole těla `/api/zaloha_vynuceno` se
  berou jen jako řetězec / číslo (objekt s klíčem `toString` dřív dal 500).
- **K4-N6 — nabídka PROJ v7:** šablona se `{{PROJ_DPZ_UVOD}}` nebo
  `{{PROJ_TITUL_CINNOSTI}}` musí mít bloky `BLOK_STUDIE_*` ze seznamu
  k odstranění, jinak dokument nevznikne (fail-closed jako K3-N3).
- **K4-N21 — kokpit koordinace:** třídy z dat jen z povoleného seznamu,
  čísla jen jako čísla (do O9 šly do `class` a HTML bez escapu).

### Audit K4 — rozhodnutí J. V. 21. 10. 2026 (dávka O11)

- **K4-N4 — cena výjezdu technika PROJ jen s právem na náklady:** ruční
  přepis `PJ.vyjezdKcPrepis` (cestovné za 1 výjezd u akce mimo Prahu, přičítá
  se po přirážce, 0 = „cestu neúčtujeme“) smí jen role s právem
  `sloupce.naklad` — stejně jako přepis sazby a fixní částky. Server (B112,
  `uloB112PrepisyProj`) hodnotu porovná s uloženou verzí / jinou uloženou
  variantou: obchodník ji podvrženým uložením nezmění, nevloží ani nesmaže
  (403). Přepínač „Akce mimo Prahu“ smí obchodník (je to věc místa stavby,
  ne ceny); s ním se přičte jen ceníková nebo už sjednaná cena. Tvar čísla
  (B135) a zápor/strop hlídá `uloZaporneVZadani` pro všechny role — „100,5“
  → 400, v prohlížeči upozornění místo tichého 0. Mez: vypnutím přepínače
  obchodník cestovné z nabídky odebere (rozhodnutí J. V.; zámek odeslané
  nabídky ho drží).
- **K4-N13 — retence do potvrzení:** viz #151 N5 výše.
- **K4-N17 — výjimky B183 ve starém tvaru:** beze změny (rozhodnutí J. V.
  ponechat); mez nekrytého nárůstu < 1 m² u výjimek schválených před
  v20.10.5 trvá, dokud se nezmění obsah.

### B194 — zámek mutačních běhů (jen vývoj, ne produkce)

- Zámek `.mutace_bezi.json` chrání pracovní kopii před dvěma souběžnými
  mutačními běhy. Od v20.10.1 (K3-N5) vzniká atomicky (`linkSync`), mrtvý
  zámek smí smazat jen držitel výlučného zámku převzetí a záznam nese čas
  startu procesu (opětovné PID). **Mez:** bez `/proc` (jiný systém než Linux)
  se opětovné PID nepozná; zámek převzetí starší 10 s se považuje za
  mrtvý. Zámek chrání jen běhy v téže pracovní kopii, ne ruční zásahy do
  souborů během mutací.

## Controlling #447 — číselník skupin a mapování (dávka C1, 20. 10. 2026)

- **`/api/controlling` čte i zapisuje jen Vedoucí a Administrátor** (#923,
  rozhodnutí J. V. 16. 12. 2026: vedoucí obchodu má v Controllingu plný
  přístup jako administrátor; do té doby jen Administrátor — J7,
  20. 10. 2026). Obchodník 403. Hlídá server (`vyzadujRoli`), matice
  zobrazení na to vliv nemá; řádky v `netlify/test_prava_matice.mjs`
  (`VEDOUCI_A_ADMIN`), mutace „#447“ a „#923“.
  **Mez (#923):** vedoucí si hromadným exportem vyveze nákupní ceny a marže
  všech odeslaných nabídek firmy a vidí protokol exportů; každý jeho export
  v protokolu zůstane (kdo, kdy, rozsah). Deal id zakázky v kartě exportu
  mění dál jen administrátor nebo autor vlastní zakázky
  (`ctrlPdDealSmiMenit`) — vedoucí má pole u cizí zakázky jen ke čtení.
- **Zápis nechce heslo správce** (na rozdíl od matice, B168). Vědomě:
  mapování nepřiděluje práva ani nemění cenu, jen říká, do které kapitoly
  controllingu patří který klíč. Kdo má relaci správce, může mapování
  přeskládat — dopad je rozházený export, ne přístup k datům; každá verze
  nese autora z relace a předchozí verze zůstávají v historii (30).
- **Záloha a obnova:** záznam `program/controlling` je v záloze, v kopii na
  Disk (`KOPIE_DISK_CASTI`) i v obnově; obnova ho čistí touž kontrolou jako
  zápis (`ctrlDbOciste`) — mapování na neexistující skupinu ani prototypový
  klíč do databáze nepustí.
- **Export předkalkulace jedné varianty (C2) běží v prohlížeči** z dat
  otevřené zakázky — tlačítko je jen v záložce Controlling (vedoucí
  a administrátor, `ctrlUiPanelSmi`, #923) a mapování se čte
  z `/api/controlling` (vedoucí a administrátor). **Mez:** hranici tu drží
  jen klient; nákladová data zakázky v prohlížeči jsou už dnes (B88), takže
  se tím nic nového neodkrývá, ale XLSX je přenosný soubor s nákupními
  cenami a marží. Hromadný export za období (C3) běží na serveru s kontrolou
  role a protokolem exportů (viz níže).
- **CSV exportu** jde přes `csvBunka` (ochrana proti vzorcům, text „=…" se
  nespustí); čísla bez uvozovek s desetinnou čárkou.
- **Hromadný export za období (C3, 21. 10. 2026) počítá server:**
  `GET /api/controlling/export` jen Vedoucí a Administrátor (#923; `vyzadujRoli`, matice
  `test_prava`, mutace „#447 C3“); export i protokol exportů. Heslo správce
  se nežádá (rozhodnutí J. V. 21. 10. 2026, bod 4; export nic nemění).
  Parametry se ověří (`ctrlHromadnyFiltr`: datum RRRR-MM-DD, oblast a řada
  z výčtu — neznámá hodnota je 400, ne „obojí“). Mez délky období (400 dní)
  zrušil #508 (v23.10.2); volba **celá databáze** `vse=1` (bez od/do,
  s obdobím nebo jinou hodnotou 400) čte všechny zakázky z rejstříku —
  objem drží dávky (1000 × 150 = 150 000 zakázek; simulace 5 000 zakázek
  `test_controlling_objem.mjs`), protokol nese `vse`.
  **Meze `CTRL_HROMADNY` (stav po #504, v22.10.6; K7-W3):** strop počtu
  zakázek k přečtení ani v souboru NENÍ (600/150 z C3 zrušeny). Export běží
  po dávkách: dávka ≤ 150 zakázek, ≤ 3 MB dat a ≤ 5 s (rozebraná čtení
  doběhnou), souběžně 12 čtení; odpověď jedné dávky ≤ 5 MB, jinak 413
  s výzvou zúžit období — soubor se nikdy neořízne potichu. Počet dávek
  (≤ 1000) hlídá jen prohlížeč. Navazující dávka nese `export` (id záznamu
  protokolu) a kurzor `po` (jméno posledního souboru) **od klienta**: server
  ověří, že export patří témuž správci, filtr i mapování se nezměnily
  (jinak 409), ale kurzor nepřepočítává — mez K7-S8 níž. Kandidáti se
  vybírají z rejstříku (dny zámků a prodeje `ctrlDny`, rezerva ±2 dny)
  a od v23.10.1 i ze seznamu uložených zakázek `z/` (samooprava K7-S1).
  Nečitelná zakázka se vypíše v Popisu jako přeskočená. **Protokol:** každý
  export zapíše server (`program/controlling_exporty`, posledních 200; kdo
  z relace, kdy z hodin serveru, rozsah z ověřeného filtru); přerušený
  vícedávkový export zůstane v protokolu se stavem `probiha`. Protokol není
  v záloze — je to stopa přístupu, ne data k obnově. **Mez:** stažený XLSX je
  dál přenosný soubor
  s nákupními cenami a marží celé firmy za období; kam ho správce pošle
  (controlling), protokol nehlídá.
- **Pipedrive deal id zakázky (C4, 21. 10. 2026):** `zak.pdDealId` mění jen
  Administrátor — server (`zakazkaServerKontrola` → `ctrlPdDealKontrola`)
  vrátí 403 jiné roli při zadání, opravě i smazání, 400 každému při tvaru
  mimo kladné celé číslo ≤ 2147483647; mutace „#447 C4“. **Mez:** server
  neověřuje, že id v Pipedrive existuje (to by stálo dotaz do denního
  rozpočtu); admin může zadat překlep. Automatické převzetí z propojeného
  dealu zatím neexistuje.
- **Objednané příplatky (C6, 21. 10. 2026):** `zak.objednane` mimo zámek
  varianty; server (`objKontrola` → `zakazkaServerKontrola`) pustí jen
  příplatek nabídnutý v zamčené variantě, datum ne v budoucnosti, zápis
  obchodníkovi-autorovi, vedoucímu a adminovi; po podpisu SoD (ručně
  vyplněné datum podpisu ≤ dnes v ULOŽENÉ verzi) jen admin; kdo/kdy z relace
  (beze změny záznamu drží razítko uložené verze). Mutace „#447 C6“.
  **Mez:** datum podpisu je pole krycího listu — obchodník ho může (dokud
  smlouva podepsaná není) posunout do budoucna a objednané dál měnit.
  **Známá mez K6-S2 (rozhodnutí J. V. 22. 10. 2026 — PONECHAT):** obchodník
  může datum podpisu do tisku SoD i SMAZAT (podpis tím „vrátí") a pak objednané
  změnit, nebo zadat datum podpisu v budoucnosti; server změnu ani smazání
  uloženého data podpisu nehlídá. Upřesnění (K6-K4): PRVNÍ tisk SoD opíše do
  krycího listu datum podpisu = den tisku (kryciZmrazSod) a krycí list zamkne —
  od té chvíle je smlouva „podepsaná" a objednané mění jen admin; mez se tak
  týká jen doby před prvním tiskem SoD (a data v budoucnosti, které tisk
  nepřepíše).
  **Záznam tisku SoD (K6-K4, rozhodnutí J. V. 22. 10. 2026):** každý tisk SoD
  nese v `zamek.tisky[i].sod` otisk objednaných (`objOtisk`, klíče, datum)
  a cenu díla (měna dokumentu + Kč). U NOVĚ připsaného tisku ho server spočítá
  sám (`objSodZaznamyServer`; klient určí jen měnu), uložené záznamy drží
  (`uloZamekRazitkaDrz`). Dotisk SoD nese objednané a cenu díla z posledního
  záznamu (ne ze zakázky), export pro controlling sloupec „Cena díla dle SoD".
  Pozdější změnu objednaných u varianty s vytištěnou SoD zapíše server do
  `zak.objednaneZmeny` (kdo z relace, kdy z hodin serveru; začátek z uložené
  verze, klient ho nepřepíše). **Mez:** SoD vytištěná před v22.10.4 záznam
  nemá — dotisk se řídí záznamem zakázky; obnova ze souboru záznam přepočte
  z dat (B98), z otisku převezme.
  **Obnova ze souboru (K6-S7):** razítko `objednane.kdo/kdy` ze souboru platí
  jen při shodě s databází (týž záznam i razítko), jinak ho dostane obnovující
  administrátor z relace (vzor B98). Obnova z otisku přebírá razítka beze změny.
  **Datum prodeje (K6-S5, rozhodnutí J. V. — PONECHAT):** bez spodní meze —
  obchodník může prodej přesunout i do už vyexportovaného období `podle=prodej`.
- **Tlačítko „Export pro controlling“ v Přehledu (C3)** kreslí jen
  vedoucímu a administrátorovi online (#923) a ne v rolovém náhledu; export jedné varianty běží
  dál v prohlížeči (mez jako u C2 výše).

## Audit K7 — opravy O-K7 (roadmapa #507, v23.10.1, 23. 10. 2026)

Nálezy `podklady/K7_AUDIT_22_10.md`, které nepotřebovaly rozhodnutí J. V.

- **K7-K1 — tisk během běžícího ukládání (Z1-4) — OPRAVENO v23.10.1.**
  Uložení po tisku jde do fronty (`onlineUloz({ tiche, fronta })`) a po
  doběhnutí běžícího zápisu se provede, není-li zakázka už uložená celá.
  „Naposledy uloženo" (`ONLINE_STAV.posledni`) se bere z odeslaného těla
  (+ razítko serveru), změnila-li se zakázka během zápisu — autosave ji
  zapíše příště. **Mez:** zavře-li obchodník okno dřív, než fronta doběhne
  (sekundy), zámek zůstane jen v prohlížeči (koncept v historii) — jako
  každá neuložená změna.
- **K7-K2 — snímek odeslané nabídky do prvního uložení — OPRAVENO v23.10.1.**
  Snímek z okamžiku tisku se už nepřepočítává. Dokud zámek neleží na serveru
  (poslední verze ze serveru ho nemá), drží prohlížeč krycí listy a DPH té
  varianty zmrazené (bublina „čeká na uložení") a před odesláním srovná data
  podle snímku (`zamekSnimkyVrat`). Server snímek nového zámku ověřuje dál
  proti datům (409 radí otevřít zakázku znovu ze serveru). **Mez:** ze
  souboru (bez serveru) se snímek neověřuje — beze změny Z1.
- **K7-S1 — rejstřík zakázek při souběžném uložení — OPRAVENO v23.10.1
  (zbytková mez).** Rejstřík (`zakazky/_rejstrik`) je čtení–změna–zápis.
  Souběžná uložení a smazání v TÉŽE instanci funkce se řadí za sebe
  (`vyhradne`). Mezi instancemi podmíněný zápis (etag Blobs) naše vrstva
  úložiště nemá a náhrada pro testy ho neumí (stejně jako B4) — proto
  **samooprava exportu**: hromadný export doplní kandidáty o uložené zakázky
  (`seznam('z/')`), které v rejstříku chybí, čte je vždy a počet hlásí
  (`mimoRejstrik`). **Mez:** při souběhu dvou instancí může záznam rejstříku
  dál chybět v Přehledu (do příštího uložení té zakázky) nebo nést starší
  `ctrlDny` — zakázka zamčená v tom okně se pak v exportu `podle=zamceni`
  vybere podle starších dnů (rezerva ±2 dny, starší záznam bez dnů jde
  hrubým předvýběrem). Převod autora v `uzivatele.mjs` přepisuje rejstřík
  mimo frontu (jiná funkce, vzácná akce správce). Každé čtení `seznam('z/')`
  stojí jeden výpis úložiště na dávku exportu.
- **K7-S3 — protokol exportů** a **K7-S5 — čas nového zámku**: viz oddíl
  Controlling výš a CHANGELOG v23.10.1.
- **K7-S4, K7-S11 — tvar polí → 400 — OPRAVENO v23.10.1.** Objekt nebo pole
  v `data.cenikRazitko` (kterékoli pole razítka), v `data.cenikRada` a v textech
  hlavičky (`nazevAkce`, `adresa`, `objednatel`, `adresaObjednatele`, `ico`,
  `dic`, `kontakt`, `datum`) odmítne server 400 (`uloTypyProblemy`), dřív 500
  nebo tiché uložení. Čísla a texty starších dat (IČO jako číslo) projdou.
- **P1 — `/api/pd/stav` (K7-W3):** stav dealu čte každý přihlášený, který
  zakázku smí otevřít (bez práva `crm.pipedrive` — prozradí jen
  won/open/lost/deleted a čas načtení, totéž co GET zakázky); každé volání
  smí dotázat Pipedrive, strop 120 dotazů za hodinu na uživatele
  (`PD_STAV_MAX`, `lib/pd_stav.mjs`), firemní rozpočet = uživatelé × strop;
  mezi instancemi B158. **K7-S6 — OPRAVENO v23.10.2 (#508):** souběžné dotazy
  na týž zastaralý stav se v instanci funkce spojí do jednoho volání
  Pipedrive (sdílený promise v `pdStavObnov`); **mez:** mezi instancemi funkce
  se nespojují (B158) a strop čerstvých dotazů se počítá jen tomu, kdo volání
  spustil. Prohlížeč se ptá jen při otevření zakázky a při změně dealu, ne po
  každém autosave (K7-K6, v23.10.2).
- **K7-S2 — hlavička po odeslání CN přes přepnutí řídící varianty —
  OPRAVENO v23.10.2 (#508, J. V. 23. 10. 2026 „Zavřít").** Odeslaná varianta,
  která byla zamčená jako řídící, nese stopu `zamek.hlavicka` (mimo klíč
  zámku; u uloženého zámku ji drží server — `uloZamekRazitkaDrz` —
  a doplňuje ji sám nad ukládanou i uloženou řídící, `zamekZakHlavickaOznac`).
  Název akce a adresa (cesty `poCn`) zůstanou zmrazené, dokud taková varianta
  existuje — přepnutí řídící na nezamčený klon je neuvolní ani v témže
  uložení, ani dalším (`zamekZakZmeny` na serveru, `zamekZakStav` / `set()`
  v prohlížeči; `nastavRidici` stopu doplní i u starších dat).
- **K7-S7 — mez Z1-2 po opravě K7-S2 (vědomá mez, doplněno v23.10.2):**
  (1) odeslaná varianta, která řídící **nikdy nebyla** (CN klonu poslaná
  vedle nezamčené řídící), hlavičku nezmrazí — rozhodnutí J. V. Z1-2; její
  dotisk CN tiskne aktuální název a adresu (B161). Udělá-li se taková varianta
  řídící, hlavička se od toho uložení zmrazí, změna provedená předtím zůstane.
  (2) Starší zakázka, u které se řídící přepnula na klon **před** v23.10.2
  a od té doby se uložila, stopu nemá (server ji doplní jen podle řídící
  ukládané nebo uložené verze) — její hlavička je volná jako dřív.
  (3) Odemčení odeslané varianty správcem stopu ruší s ní (varianta už
  zamčená není). (4) Obnova ze souboru zálohy bere stopu ze souboru (B98).
- **K7-S8 — export není snímek (informativní):** kandidáti se počítají
  v každé dávce znovu a kurzor `po` přichází od klienta — zakázka nově
  zamčená mezi dávkami se jménem před kurzorem v souboru nebude (okno
  sekund); týž správce může vlastní export kurzorem „dokončit" dřív.
  **Rozhodnutí J. V. 23. 10. 2026: vědomá mez** — export po dávkách (i celé
  databáze, #508) není snímek jednoho okamžiku.
- **K7-S9 — doplňování `ctrlDny` — OPRAVENO v23.10.2 (#508):** záznam, jehož
  čtení při doplňování vyhodí, dostane „čti vždy" (`cist: true`) a nezůstane
  navždy na začátku dávky; export ho přečte a případně ohlásí jako přeskočený.
  Adresa takového záznamu se zkusí příště (beze změny P15).
- **K7-S10 — verze ceníku z prohlížeče (vědomá mez, J. V. 23. 10. 2026
  „ponechat"):** sloupec „Verze ceníku" je `data.cenikRazitko.verze` od klienta,
  server ji proti `cenikOtisk` neověřuje (B181); u zamčené varianty je zmrazená
  s daty. Že se verze nově uložené a zamčené varianty do exportu propisuje,
  hlídá `src/test_cenik_verze_online.js` (K7-S10, #505).
- **K7-W8 — historie gitu (vědomá mez, J. V. 23. 10. 2026):** údaje odstraněné
  ze stromu (telefon a e-mail z D5-3, částky K6-W6) ve veřejné historii
  zůstávají; historie se nepřepisuje (jako B79).
- **#487 / K5-K2 — snímek kapitol při zamčení (vědomá mez, J. V. 23. 10. 2026):**
  snímek kapitol IV.–VI. a doložek skládá prohlížeč, server ho proti online
  Firmě neporovnává; upravený klient může zamknout variantu s upravenými texty
  a dotisk je pak reprodukuje (papír, který odešel, nese týž text).
- **#488 / K5-S3 — souběh potvrzení retence záloh a nočního běhu (vědomá mez,
  J. V. 23. 10. 2026):** potvrzení retence dělá přečti–uprav–zapiš; zapíše-li
  noční běh mezi tím nové varování, přepíše se (následující noc ho zapíše
  znovu). Protokol exportů controllingu je od v23.10.1 ve `vyhradne()` (K7-S3),
  mezi instancemi B158.

## O-K8 #514 — opravy auditů K8 a S1 bez změny chování (v23.10.5, 24. 10. 2026)

Pokyn J. V. (dialog S1, SEC-7): opravit vše, co nemění fungování, vzhled ani
výpočet. Přehled oprav je v CHANGELOG v23.10.5; sem patří zbytkové meze.

- **SEC-S1 — souběh uložení nad `z/<soubor>` — OPRAVENO, zbytek mezi
  instancemi.** POST `/api/zakazky` čte, kontroluje a zapisuje zakázku
  ve `vyhradne('zakazky/z/<soubor>')` a těsně před zápisem ji přečte znovu:
  jiné razítko než u verze, ze které kontroly vyšly → 409 kolize (nic se
  nepřepíše). DELETE a převod/smazání účtu (`uzivatele.mjs`) sahají na
  zakázku v témže úseku. **Mez:** dvě instance funkce se výhradním úsekem
  nevidí; druhé čtení zužuje okno na dobu mezi čtením a zápisem Blobs
  (milisekundy), podmíněný zápis (`onlyIfMatch`) naše vrstva nemá (B4, B158).
  Obnova ze zálohy zapisuje zakázky mimo úsek (běží za zámkem obnovy).
- **SEC-N2 — dva začátky obnovy — OPRAVENO:** kontrola zámku a zápis tokenu
  ve `vyhradne('zalohy/obnova')`; po zápisu se ověří, že token je jediný živý,
  mezi instancemi ustoupí mladší (čas začátku, pak id) s 409.
- **SEC-I4 — klíč z adresy:** `soubor`/`klic` v GET a DELETE zakázek
  a zákazníků nesmí nést lomítko, zpětné lomítko ani řídicí znak a mít víc
  než 200 znaků (`klicZAdresyPlatny`). Přísný tvar z `uloKlicSouboru` se
  nepoužívá vědomě: obnova ze zálohy zapisuje klíče v původním znění a takové
  zakázky musí jít otevřít i smazat.
- **SEC-I9 — CSP s `'unsafe-inline'` (vědomá mez):** `script-src` povoluje
  vložené skripty a obsluhy (`onclick="…"`), takže proti vloženému HTML
  s obsluhou CSP nechrání; drží `eval`, `connect-src` a `img-src` ven.
  **Obranou je escapování** — `esc()` / `escJs()` u každého vkládaného údaje
  (hlídají `src/test_escape.js` a `overit_xss.mjs`). Dlouhodobě: delegované
  posluchače místo inline obsluh a hash skriptu v `build.py`.
- **SEC-I6 — `server/server.js`:** hlavičky srovnané s `netlify.toml`
  (HSTS, `Permissions-Policy`, `form-action`), tělo se skládá po bajtech,
  překročení stropu dostane 413. **Mez:** `/api/vypocet` kostry je bez
  přihlášení — poslech jen na 127.0.0.1 (B12); přihlášení by změnilo chování.
- **SEC-I3 — prototypové klíče:** server zahodí v přijaté zakázce `__proto__`
  vždy, `constructor`/`prototype` jen s objektem v hodnotě (text pod takovým
  klíčem — třeba název položky — zůstane).
- **K8-S4 — rozpočet tokenů stavu dealu:** strop `PD_STAV_MAX` = 120 je na
  **volání** `/api/pd/stav` za hodinu, ne na tokeny Pipedrive. Deal, který
  detail v2 nevrátí (404), stojí dvě volání Pipedrive (detail + seznam
  smazaných, ≈ 11 tokenů) → horní mez na uživatele ≈ 120 × 11 tokenů za
  hodinu. Deal id zadává jen administrátor.
- **K8-S5 — adresy v rejstříku u nečitelné zakázky (vědomá mez):** záznam,
  jehož čtení při doplňování vyhodí, adresu nedostane a zůstává mezi prvními
  25 záznamy bez adresy; při ≥ 25 trvale nečitelných se adresy ostatních
  nedoplní. Oprava by buď přidala do rejstříku nový klíč, nebo adresu vzdala
  i při přechodné chybě úložiště (zakázka by se podle adresy nenašla) — to
  je změna chování, čeká na J. V.
- **K8-S6 — `_rejstrik` mimo výhradní úsek:** rejstřík dál zapisují bez
  `vyhradne('zakazky/_rejstrik')` převod zakázek účtu a smazání účtu
  (`uzivatele.mjs`, akce `prevod` a `smaz`) a přestavba při obnově
  (`obnova.mjs`). Ztracený záznam opraví export (`mimoRejstrik`), Přehled ho
  neukáže do dalšího uložení zakázky.
- **SEC-N7 — supply chain CI:** checkout v `testy.yml` bez uložených
  přihlašovacích údajů (`persist-credentials: false`). **Zbývá:** Playwright
  se instaluje `npm i --no-save playwright@1.56.1` bez zámku s integritou —
  `ci/package.json` + `package-lock.json` vyrobí až sezení s přístupem
  k registru npm.


## O2 #517 — rozhodnutí J. V. z dialogu K8/S1 (v26.10.2, 26. 10. 2026)

- **SEC-I7 — rozsah B77 rozšířen (OPRAVENO v26.10.2):** smazání, vypnutí,
  archivace a snížení role účtu, který je **Administrátor** (a není to účet
  přihlášeného), chtějí v `uzivatele.mjs` pole `hesloSpravce`
  (`potvrdHesloSpravce`, stejná brzda pokusů). S ukradenou cookie správce
  tak už nejde nevratně smazat ostatní správce. **Mez:** zapnutí, návrat
  z archivu a zásah do účtů s jinou rolí heslo dál nechtějí (vratné, nebo
  bez správcovských práv); převod zakázek (`prevod`) heslo nechce — účet
  nemění. Hlídá `netlify/test_sec_i7.mjs` a 5 mutací „#517 SEC-I7“.
- **SEC-S3 — ruční úprava tiskového náhledu (zmírněno v26.10.2, vědomá
  mez):** v náhledu CN OCK a PROJ se zámkem mají buňky s částkou
  `contenteditable="false"` (od otevření, i po „Vrátit původní znění“).
  **Mez:** ostatní text dokumentu zůstává ručně upravitelný (záměrná funkce
  „Upravit text před tiskem“) a do zámku ani do `tisky[]` se úprava
  nezapisuje; částka v souvislém textu (věta, ne buňka tabulky) a úpravy
  přes vývojářské nástroje prohlížeče nebo hotového PDF ochranu obejdou —
  server je poznat nemůže (třída úpravy PDF po stažení). Hlídá
  `overit_tisk_ceny.mjs` a `src/test_tisk_ceny_skript.js`.
- **SEC-I8 — cookie relace bez prefixu `__Host-` (vědomá mez, až při
  vlastní doméně):** na `*.netlify.app` (Public Suffix List) cookie jiná
  subdoména podstrčit nemůže, takže dnes v pořádku. **Až aplikace dostane
  vlastní doménu** (s možnými dalšími subdoménami), přejmenovat cookie na
  `__Host-…` (`Secure`, `Path=/`, bez `Domain`) v `netlify/lib/sdilene.mjs`
  (`relaceCookie`) — jednorázově to odhlásí všechny uživatele, proto až při
  té změně (rozhodnutí J. V. 26. 10. 2026).
- **SEC-PD (SEC-S7, SEC-N9, SEC-I15, SEC-I16, SEC-I17):** podmínky pro zápis
  do Pipedrive jsou zapsané v zadání roadmapy #115 (hodnota dealu po SoD =
  cena díla, jinak cena nabídky). Dokud zápis neběží, nejsou útočnou plochou.

## O-SECM #542 — opravy security testu SEC-M (v1.11.1, 1. 11. 2026)

Zpráva `podklady/SEC_AUDIT_MAIN_28_10.md` (oddíl „Stav oprav“), testy
`netlify/test_secm.mjs`, `nastroje/test_pre_push.sh`, `src/test_kontrola_udaju.js`,
`netlify/test_prava.mjs` (SEC-M12, M13), 31 mutací „#542“.

- **SEC-M1 — kontrola údajů před pushem (OPRAVENO, proces):** hook `pre-push`
  (`nastroje/hooky/pre-push`, zapíná `nastroje/instaluj_hooky.sh` →
  `core.hooksPath`) pouští `kontrola_udaju.py --rozsah` nad **každým**
  pushovaným commitem (soubory i zprávy, i u tagu) a při nálezu push zastaví.
  Druhá vrstva: workflow `kontrola_udaju.yml` (push do všech větví a tagů `v*`).
  **Meze:** `git push --no-verify` hook obejde (v sezeních zakázané,
  CLAUDE.md); hook zapíná `testovaci_kolo.sh` a `pred_pushem.sh`, ne samo
  naklonování — `.claude/settings.json` (SessionStart) se záměrně neverzuje,
  zapnout ho může J. V. Workflow přijde až PO pushi (údaj už je venku) —
  jen ohlásí. Nálezy tajemství se ve výpisu maskují (log Actions je veřejný).
  Push protection GitHubu tvar `cshk_` nezná — vlastní vzor secret scanningu
  a zrušení sdílení odkazu jsou na J. V. (SEC-S4).
- **SEC-M11 — mezery detekce (OPRAVENO):** kontrola čte vše, co Git verzuje
  nebo by verzoval (`git ls-files -co --exclude-standard`), binární soubory
  přeskočí; nové vzory `npm_`, `_authToken`, `AIza`, JWT, `sk-`/`sk-proj-`,
  40 hex v konstantě s názvem klíče; výjimka zkušební hodnoty nekryje dlouhý
  hex. **Mez:** 40 hex bez názvu klíče (např. SHA commitu) se nehlásí — jinak
  by padaly odkazy na release a předávky; kořenové soubory v `.gitignore` se
  nečtou (do repa nejdou).
- **SEC-M2 (OPRAVENO):** hloubka těla nad 64 úrovní → 400 (`hloubkaChyba`
  v `lib/sdilene.mjs`, měří bez rekurze) ve 12 funkcích s tělem JSON.
- **SEC-M3, SEC-M4 (OPRAVENO):** `uloKlicSouboru` ořezává konec smyčkou
  (lineárně); délka čísla OCK i PROJ (`CISLO_MAX`) a tvar čísla PROJ se
  kontrolují před jménem souboru. **Mez:** ostatní kvadratické výrazy
  SEC-M17 (šablony, vstupy správce) zůstávají — viz níže.
- **SEC-M5 (OPRAVENO):** GET `/api/controlling/export` s cizím Origin → 403
  (jako `pd/*`); bez Origin (navigace, curl) projde jako dřív.
- **SEC-M6 (OPRAVENO):** objekt ve `faze` / `obnovaId` / `rezim` /
  `zdroj.otisk` obnovy → 400.
- **SEC-M7 (OPRAVENO):** prototypové klíče z těla `/api/program`, `/api/popisy`
  a z části `program` souboru zálohy se zahodí (`zakazkaBezPrototypovychKlicu`).
  `/api/controlling`, slovník a jejich obnova už takovou verzi odmítají celou
  (C3, #401) — tam se nic neořezává. **Mez:** obnova programu ze souboru dál
  nevolá `cenikZverejneniKontrola` ani `programZaznam` (strop obchodníka 1,
  `minMarze` 0 ze souboru se obnoví) — obnova vrací stav ze zálohy záměrně
  a smí ji jen správce s potvrzením; podvržený soubor správce = správce sám.
- **SEC-M8 (OPRAVENO):** jednorázová obnova drží po celou dobu token (zámek)
  jako obnova po dávkách (`zalozTokenObnovy`, týž výhradní úsek) a uvolní ho
  obal handleru ve `finally`. **Mez:** spadne-li funkce na limitu, token
  vyprší po hodině nečinnosti (nebo ho správce zahodí přes `zrusit`).
  Klíč otisku „před obnovou“ má dál rozlišení na sekundu — souběh dvou obnov
  zámek vylučuje; dvě obnovy po sobě v téže sekundě prakticky nevzniknou
  (otisk sám trvá déle).
- **SEC-M9 (OPRAVENO):** klíč zakázky ze souboru zálohy musí projít
  `klicZAdresyPlatny` a nesmí být `.`/`..` — jinak „přeskočeno“ s důvodem.
  Mapy (`obnovMapu`: šablony `data/plnaMoc/1`, zákazníci `z/<klíč>`) lomítka
  nesou záměrně a mají vlastní kontroly — beze změny.
- **SEC-M12, SEC-M13 (OPRAVENO, testy):** archivace hlavního účtu vedlejším
  správcem (i s heslem) → 400; statická kontrola `await pockej(zpozdeniMs(`
  v `mojeheslo` a `potvrdHesloSpravce`. Mutace R-M5, R-M7, R-M9 chycené.

**Posouzeno bez změny kódu:**

- **SEC-M10 (nízký, repo):** skrytý ref `refs/claude-teleport/83c754161ed65ad9`
  nese telefon ze SEC-V1. Z cloudového sezení ref smazat nejde (proxy 403,
  neobcházet) — **J. V.:** `git push origin --delete refs/claude-teleport/83c754161ed65ad9`.
  Hook `pre-push` ani workflow staré refy neprocházejí (kontrolují jen nové
  commity); `kontrola_udaju.py --vetve` přes `git ls-remote` nezavedeno.
- **SEC-M14 (info):** `PIPEDRIVE_DOMENA` bez ověření tvaru — nastavuje jen
  správce Netlify; přidat `^[a-z0-9-]{1,63}$` až s odesíláním do Pipedrive (#510).
- **SEC-M15 (info):** id organizace/osoby z odpovědi Pipedrive do cesty
  a `telo.error` do prohlížeče — skutečný Pipedrive vrací čísla a token
  neozvěnuje; ošetřit spolu s #510 (zápis).
- **SEC-M16 (OPRAVENO v3.11.4, #557, rozhodnutí J. V. 3. 11. 2026 „Ano, jen
  data:image“):** úvodní fotka nabídky OCK i PROJ (`uvodniFoto`,
  `uvodniFotoProj` — leží v **hlavičce zakázky**, ne v datech varianty) se
  přijímá jen ve tvaru `^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$`.
  Jedna kontrola `uvodniFotoPlatna` / `obrazekDataUrlPlatny` (`src/zakazka.js`,
  sdílí ji i logo firmy ve `firma.js`; podpis má totéž pravidlo PNG/JPEG
  v `podpisZkontroluj`). Jinou hodnotu (`http(s)://`, `javascript:`, SVG, GIF,
  přilepený atribut) **zahodí `importZakazka`** — tedy uložení na serveru
  (200 + `varovani`, neodmítá se 400), obnova ze zálohy (upozornění
  v bilanci), otevření souboru i zakázky ze složky (hláška). Zahodí se i název
  fotky, popisek zůstane. Klient fotku vykreslí (náhled karty, tisk HTML,
  Word) jen po téže kontrole; nahrání souborem a Ctrl+V beze změny, jen GIF
  a SVG odmítne hláškou, strop 2 MB beze změny. **Zámek:** fotka do dat
  varianty nepatří, takže zamčená (odeslaná) varianta se kvůli ní nikdy
  neodmítne; stará uložená zakázka s fotkou z odkazu se načte a uloží bez
  chyby zámku (fotka zmizí). **Mez:** fotku s webovou adresou je nutné
  nahrát znovu ze souboru. Testy `src/test_sec_m16_foto.js`,
  `netlify/test_sec_m16.mjs`, mutace „#557 SEC-M16“.
- **SEC-M17 (info):** 33 kvadratických výrazů nad šablonami a vstupy správce
  — jen při příležitosti (zpomalí vlastní prohlížeč).
- **SEC-M18 (info):** kontrola autora tokenu obnovy po dávce bez testu —
  okno úzké (jen správce, cizí token mezi dávkami). Test při příští změně obnovy.
- **SEC-M19 (info):** zdvojená pojistka hlavního účtu v obnově — ekvivalentní,
  nic.
- **SEC-M20 (info):** falešný verdikt pokusu `S1_pokusy/server/p3_zamek_soubeh.mjs`
  — platí náhrada `SECM_pokusy/regrese/r1_zamek_soubeh_main.mjs`; pokus S1 se
  nepouští do sad.
- **SEC-M21 (info):** `NODE_VERSION` pevně 22.23.2 — povýšit vědomě spolu
  s CI (návrh: kontrola při měsíčním kole).
- **SEC-M22 (info):** `@netlify/blobs` `^8.1.0`, zámek 8.2.0 = nejvyšší v `^8`
  — dnes nic neujíždí; přesná verze a major s Dependabotem (SEC-I13).

## PW #553 — webhook „Vygenerovat nabídku“ z Pipedrive (v3.11.4, 3. 11. 2026)

Varianta A podle rozhodnutí J. V. 3. 11. 2026. `POST /api/pd/webhook`
(`netlify/functions/pd_webhook.mjs`, logika `netlify/lib/pd_webhook.mjs`) je
jediná cesta, kterou **nevolá prohlížeč** — volá ji automatizace Pipedrive,
takže nemá cookie ani relaci. Místo přihlášení ji chrání tajný klíč.
Podmínky SEC-PD a K8-S3 z #115 jsou dodrženy: cena a hodnota dealu se z CRM
ani z webhooku neberou vůbec, deal id se bere z těla jen jako číslo a dál se
pracuje s dealem načteným ze Pipedrive, e-maily a telefony z CRM se ve
odpovědi nevracejí (odpověď nese jen názvy polí a odkaz). Dokumenty na
serveru nevznikají.

**Zápisy do CRM (upraveno K40c #581, 12. 11. 2026 — věta „zápis do CRM je
jediný (odkaz)“ už neplatí).** Kalkulátor do Pipedrive zapisuje tři věci:
(1) **odkaz na kalkulaci** do dealu (webhook, PATCH jen změněného pole),
(2) **vymazání našeho odkazu** z dealu při zrušení vazby (jen když v poli je
odkaz na tutéž kalkulaci; cizí hodnota zůstane) a (3) **opravu organizace
podle ARES** (název, adresa, DIČ) — jen na výslovný pokyn autora zakázky nebo
administrátora po potvrzení v dialogu (B209). Z webhooku se do organizace
nezapisuje nikdy.

**Vazba z webhooku (K40c, rozhodnutí J. V. 11. 11. 2026).** Webhook se chová
„jako dnes“: hned doplní hlavičku a krycí list a zapíše odkaz do dealu. Firmu
(zákazník, sídlo, IČO, DIČ) bere z ARES podle IČO organizace dealu (B208),
kontakt, adresu stavby, název akce a termín z dealu; zapisuje se jen prázdné
pole, nebo pole s hodnotou naposledy zapsanou webhookem (otisk). Navázání
EXISTUJÍCÍ kalkulace (podle čísla nabídky) se zapíše do protokolu zakázky
(`kdo: pipedrive-webhook`, jen názvy polí) a do `zak.pdVazbaWebhook`
(`stav: 'ceka'`); při otevření zakázky svítí upozornění (i u zamčené, prodané
a jen-ke-čtení) s tlačítky **V pořádku** (kdokoli; od RA #723 23. 11. 2026 jen administrátor — viz oddíl RA), **Zrušit vazbu** (jen autor
zakázky — `autor` z uložené verze = e-mail relace — a administrátor, ověřuje
server) a **Vazba je chybná** (ostatní; příznak vidí autor a administrátor
v upozornění a v Přehledu nabídek). **Zrušení je jen pojistka proti cizímu
dealu** (překlep v čísle nabídky): smaže `pdDealId`, `pdStav`, `pdZadani`
a index `pd_webhook/deal:<id>`, deal přidá do `zak.pdDealyOdmitnute` (strop 50)
a smaže náš odkaz v dealu. **Údaje doplněné webhookem se nevracejí**
(rozhodnutí J. V. 11. 11.) — protokol vypíše, která pole zůstala. Odmítnutý deal
webhook kontroluje **před** jakýmkoli zápisem (zakázka, index, PATCH dealu,
dotaz do ARES) → 409. `pdVazbaWebhook` a `pdDealyOdmitnute` píše jen server:
při uložení z prohlížeče i při obnově ze souboru se berou z uložené verze
(`pdVazbaDrz` v `netlify/lib/pd_vazba.mjs`), obnova z otisku je bere ze zálohy.
Deal zakázky ručně (C4) mění administrátor a autor u zakázky, kterou sám
založil; u zakázky založené webhookem dál jen administrátor.

### Nové meze

- **B199 — webhook bez přihlášení, jen klíč v hlavičce.** *(dříve B176, #553; přečíslováno K40a 11. 11. 2026 — číslo patřilo starší mezi)* `PIPEDRIVE_WEBHOOK_KLIC`
  (proměnná Netlify, nastavuje J. V., min. 32 znaků, kratší = nenastavený →
  503) se porovnává v konstantním čase (`tajneShodne`, sha256 +
  timingSafeEqual). Bez klíče nebo se špatným klíčem **401 dřív, než se čte
  tělo, než se sáhne do Pipedrive a než se sáhne do databáze** (hlídá statická
  kontrola v `netlify/test_prava.mjs`, blok KLICEM_CHRANENE). Klíč se přijímá
  jen z hlavičky `x-kalkulator-klic`, `Authorization: Bearer` nebo hesla
  Basic — **z adresy (query) nikdy**, adresy se logují.
  *Co to nedělá:* kdo klíč zná, může zakládat kalkulace z dealů, které jsou
  v CRM vidět tokenem integrace, a pálit tokeny Pipedrive do stropu (níž).
  Klíč je tedy tajemství stejné váhy jako token; mění se přepsáním proměnné
  a novým nasazením. Původ požadavku se nehlídá (`cizihoPuvodu` se nevolá) —
  Pipedrive hlavičku Origin neposílá.
- **B200 — strop volání webhooku 60/h, jen v instanci funkce.** *(dříve B177, #553; přečíslováno K40a 11. 11. 2026 — číslo patřilo starší mezi)* Počítadlo
  `pd_cache/strop:webhook:pipedrive-webhook` (`pdStropCerstvych`, výhradní úsek)
  je společné pro všechny dealy; nad stropem 429 bez dotazu do Pipedrive
  (souběh 100 doručení ověřen v sadě). *Co to nedělá:* mezi instancemi funkce
  platí tatáž mez jako u B158 — strop může přetéct o násobek počtu instancí.
  Dopad je jen rozpočet volání Pipedrive, ne data. Proti smyčce #117 je to
  pojistka, ne řešení: automatizace se **smí spouštět jen změnou pole
  „Vygenerovat nabídku“** (podklady/PIPEDRIVE_WEBHOOK_553.md, část 2).
- **B201 — webhook zapisuje do databáze zakázek bez člověka.** *(dříve B178, #553; přečíslováno K40a 11. 11. 2026 — číslo patřilo starší mezi)* Zakládá
  a aktualizuje zakázky pod razítkem `pipedrive-webhook` (není to účet, nejde
  se pod ním přihlásit). Pojistky: tvar nové zakázky projde `zakazkaPrijmi`
  (jméno souboru, id, délka čísla) jako uložení z prohlížeče; zamčená
  (odeslaná) varianta se nemění nikdy (`pdWebhookZamkyPoruseny` porovná
  všechny zamčené varianty bajt po bajtu, při porušení 500 a nic se neuloží)
  a se zamčenou variantou v zakázce se nemění ani hlavička; co obchodník
  v kalkulaci změnil ručně, se nepřepíše (otisky `zak.pdZadani`, pravidlo
  #113); čtení i zápis běží ve výhradním úseku zakázky s kontrolou razítka
  (vzor SEC-S1). *Co to nedělá:* `zakazkaServerKontrola` (slevy, marže, ceník,
  zámky) se nevolá — webhook ceník ani ceny nesahá a novou zakázku ukládá ve
  tvaru „bez ceníku“ (P12), takže ceník si doplní prohlížeč z platného
  zveřejněného. Od K40c (#581) se navázání, aktualizace a výsledek ARES
  zapisují do protokolu zakázky (jen názvy polí, žádné kontakty).
- **B202 — `pd_webhook/deal:<id>` se nezálohuje.** *(dříve B179, #553; přečíslováno K40a 11. 11. 2026 — číslo patřilo starší mezi)* Rejstřík deal → jméno
  kalkulace je jen zkratka hledání; vazbu nese sama zakázka (`pdDealId`)
  a ta v záloze je. Po obnově ze zálohy ho vyrobí první doručení (najde
  kalkulaci podle čísla nabídky). Záznam nese jméno souboru a čas, žádné
  osobní údaje; úklid `pdCacheUklid` ho nemaže (`pd_cache` je jiné úložiště) —
  roste nejvýš o jeden záznam na deal.

## RC #561 — ruční cena položky obchodníkem s potvrzením (v4.11.4, 4. 11. 2026)

Rozhodnutí J. V. 4. 11. 2026 (dialog k návrhu NV, oddíl B): obchodník zadává
**nákupní cenu z nabídky dodavatele** u kterékoli položky ceníku OCK s cenou
v Kč (B-Q2), aplikace k ní přičte přirážku (B-Q1); **vždy stačí potvrzení
obchodníkem**, žádné schvalování ani u snížení pod ceník (B-Q3); #425 se
nedělá (B-Q4). Model `src/rucni_ceny.js`, server `uloCenikProblemy`
(`src/uloziste.js`) a `rucniCenyServer` / `rucniCenyZamekProblem`
(`netlify/lib/zakazka_kontrola.mjs`).

**Co se hlídá:** B112 (`uloCenikProblemy`) uvolní jen cestu `C.…`, ke které
varianta nese záznam `rucniCeny` se **stejnou nezápornou hodnotou** (nula od #667, v19.11.1) a která je
položkou s cenou v Kč (`rucniCenaSmi` — ne hodiny, mm, kg, kurz EUR, přirážka,
DPH, PROJ); každá jiná změna ceníku varianty se odmítne 403 jako dřív. Server
odmítne 400 záznam, jehož hodnota nesedí s ceníkem varianty, cizí položku,
nečíselnou nebo zápornou cenu, text delší než 120 znaků nebo s řídicími
znaky a víc než 200 záznamů. Razítko `potvrdil` (jméno, e-mail, čas) píše
server z relace; klient posílá jen „potvrzeno“ a jeho obsah se zahodí.
Totéž potvrzení se stejným obsahem (hodnota + zdroj) se při dalším uložení
— i v klonu varianty (B154) — vezme z uložené verze; změna obsahu bez
nového potvrzení = nepotvrzeno. Nový zámek (tisk) s nepotvrzenou ruční cenou
odmítne server 403 u **každé role, i u administrátora** (zrcadlo zábrany
`rucniCenaNepotvrzena`). Zamčená varianta drží záznam v datech (kontrola dat
zámku).

### Nové meze

- **B195 — obchodník smí bez schválení snížit nákladovou sazbu kterékoli
  položky.** Je to rozhodnutí J. V. (B-Q2, B-Q3): stačí potvrzení s dokladem
  (dodavatel, číslo nabídky). Snížení nákladu snižuje prodejní cenu stejně
  jako sleva, ale nejde přes schvalování slev ani cenové výjimky. *Co to
  hlídá:* cena nesmí být záporná; **nula je povolená, ale jen se zdrojem**
  (#667, J. V. 18. 11. 2026; potvrzeno J. V. 21. 11. 2026, dávka BZ, roadmapa
  #701): ruční cena bez zdroje (dodavatel ani číslo nabídky) je cenová
  výjimka ke schválení (N3, `vyjimkyObsah` → `bezZdroje`) — nový zámek ji
  obchodníkovi i vedoucímu odmítne 403, odeslat ji smí jen administrátor
  (správce, `vyjimkyZamekProblem`). Každá změna shodí potvrzení, kdo a kdy
  potvrdil razí server, nový zámek bez potvrzení neprojde a **export
  controllingu** ukáže zdroj a odchylku od ceníku (Kč/jedn., %, celkem) —
  tam se zneužití pozná zpětně. Hlídá `netlify/test_bz_bezpecnost.mjs`
  (B195) a mutace [BZ]. *Co to nedělá:* doklad (nabídku dodavatele) aplikace
  neověřuje a příloha se nenahrává — zdroj o jednom znaku stačí (PoC auditu
  `poc_AZ_8_rucni_cena_nula`: 68 položek na nulu se zdrojem „x“ = nabídka za
  14 % ceníku bez schválení; vědomá mez, J. V. 21. 11. 2026); minimální marže
  se hlídá jen u platné slevy (#341, B71), ne u ruční ceny.
- **B196 — ceníková sazba v záznamu je vidět v datech zakázky (P12).** Záznam
  nese `zaklad` (sazba platného ceníku v okamžiku potvrzení, razí server)
  kvůli odchylce v controllingu a upozornění „ceník se změnil“. Kalkulace ji
  i odchylku ukazuje jen s právem `sloupce.naklad` (obchodník „Ceník: skryto“,
  pole ceny se nepředvyplňuje, okno přepočtu ruční cenu nevypisuje,
  upozornění na změnu ceníku je bez čísel). V JSONu zakázky
  (`GET /api/zakazky?soubor=`) ji ale obchodník přečte — patří to pod vědomou
  mez B162a („ceníky v online zakázkách zůstávají“; ceník varianty nese
  nákladové sazby i bez ruční ceny).
- **B197 — `zaklad` nepotvrzené ruční ceny je od klienta nebo z uložené
  verze.** Server ho razí jen při novém potvrzení (z platného ceníku pro řadu
  varianty); u nepotvrzeného záznamu ponechá uložený, jinak klientův. Do
  controllingu jde jen zamčená varianta, a ta má ruční cenu potvrzenou —
  tedy se základem od serveru. Bez zveřejněného ceníku (`program.platny`
  chybí) zůstane základ uložený / od klienta.
- **B198 — starší vlastní cena příplatku „dle nabídky“ = potvrzeno bez
  dokladu.** Rozhodnutí J. V. pro S13 (B-Q6 v zadání dávky): stará data se
  nepřevádějí (zamčené varianty by se změnily), čtou se tak — štítek
  „✓ potvrzeno bez dokladu“, tisk neblokují, server je dál pouští pravidlem
  S13 (`volnaDleNab`). Novou změnu takového příplatku u role bez práva
  `tab.cenik` aplikace zapíše jako ruční cenu k potvrzení; role s právem
  ceníku (správce) mění ceník přímo jako dřív.
- **Obnova ze zálohy** bere záznam ruční ceny jako doklad (jen očista tvaru,
  razítko se nepřepisuje) — stejně jako cenovou výjimku (vyjimky.js).

## AS #577 — noční kopie na Disk skriptem Google Apps Script (v10.11.1, 10. 11. 2026)

Rozhodnutí J. V. 10. 11. 2026: kopii nočního otisku na Disk Google dělá plně
automaticky skript Apps Script v jeho Google účtu (časový spouštěč, bez
prohlížeče a bez přihlášení; `nastroje/apps_script/kopie_disk.gs`, návod
`podklady/NAVOD_ZALOHA_APPS_SCRIPT.md`). Server: `GET/POST /api/zaloha_disk`
(`netlify/functions/zaloha_disk.mjs`, logika `netlify/lib/kopie_skript.mjs`).
Kopie z prohlížeče (heslo správce, K3-N1) zůstává jako záloha záloh beze změny.
Čísla B199–B209 drží K40 (B199–B202 přečíslované meze #553, B203–B205 K40a, B206–B207 K40b, B208–B209 K40c), proto B210+.

### Nové meze

- **B210 — kopie skriptem vydává ven noční zálohu celé databáze, chráněnou
  jen tokenem.** `KNG_DISK_TOKEN` (proměnná Netlify, nastavuje J. V., min.
  32 znaků; kratší nebo chybějící = cesta vypnutá → 403) je **samostatné
  tajemství** (ne heslo správce, ne `TAJEMSTVI_RELACE`) a žije jen v Netlify
  a ve vlastnostech skriptu (Script Properties) v Google účtu J. V. Obsah je
  totéž co kopie z prohlížeče: `otiskProDisk` — bez otisků hesel a bez podpisů,
  ale se zakázkami, ceníkem a zákazníky. *Co to nedělá:* kdo token získá
  (z Netlify, z projektu Apps Script, z účtu Google), stáhne si poslední noční
  zálohu. Token se mění přepsáním proměnné v Netlify (a novým nasazením)
  a vlastnosti ve skriptu; projekt Apps Script se nesdílí. Ochrana účtu Google
  (dvoufázové ověření) je tím součástí ochrany dat kalkulátoru.
- **B211 — token jen v hlavičce `Authorization: Bearer`, porovnání v konstantním
  čase.** `tajneShodne` (sha256 + timingSafeEqual) dřív než čtení těla,
  úložiště i přípravy zálohy (statická kontrola `netlify/test_prava.mjs`,
  KLICEM_CHRANENE). Parametr s tokenem v adrese (`token`, `access_token`,
  `key`, …) → 400 a nic se nezpracuje (adresy se logují). Požadavek s hlavičkou
  `Origin` (prohlížeč) → 403 i se správným tokenem — token do prohlížeče
  nepatří. Odpověď na chybějící token, špatný token i vypnutou cestu je
  stejná (403, stejný text) — z odpovědi nejde poznat, jestli je cesta zapnutá.
  Cookie žádné role (ani administrátora) tu nic neodemyká a token neplatí na
  žádné jiné cestě (401 na `/api/zaloha`, `/api/zaloha_vynuceno`).
- **B212 — omezení četnosti jen v instanci funkce.** Špatný token nejvýš
  10× za 15 min z jedné adresy (IPv6 po /64), pak 429; správný token tím
  zablokovaný není (zásada #92). Správný token nejvýš 300 požadavků za hodinu
  a 200 stažených kusů (~600 MB) za den. Počítadla v úložišti `disk_kopie`
  (`vyhradne`). *Co to nedělá:* mezi instancemi funkce platí mez B158 —
  počítadla mohou přetéct o násobek počtu instancí; dopad je přenos dat
  Netlify, ne data. Log (`zaloha_disk: …`) nese jen akci, otisk, číslo kusu,
  velikost a klíč adresy, nikdy obsah ani token.
- **B213 — token potvrdí kopii a odemkne tím retenci v Netlify.** Záznam
  `kopie-disk` se značkou `potvrzeno: 'token-skript'` bere `kopieDiskPodlozena`
  stejně jako záznam potvrzený heslem správce (rozhodnutí J. V. — kopie bez
  kliknutí). Omezení: token potvrdí **jen soubor, který server sám připravil**
  (shoda otisku, jména, SHA-256 a velikosti se stavem přípravy), jen nejnovější
  noční otisky (7 nejnovějších, K4-N14) a starší otisk nepřepíše záznam
  novějšího. Retence pak maže přesně podle dnešních pravidel (14 dní / 8 týdnů
  / 6 měsíců, nejnovější nikdy, pojistka úbytku drží). *Co to nedělá:* server
  nevidí do Disku — kdo token ukradne, může potvrdit kopii, která na Disku není
  (stáhne a nikam neuloží), a retence v Netlify pak smaže otisky starší než
  pravidla (ne nejnovější, ne denní za 14 dní). Stejné riziko nese dnes heslo
  správce (K3-N1). Mazat zálohy, potvrzovat úbytek dat, obnovovat ani mazat
  otisk „před obnovou“ token **neumí** (neznámá akce → 400).
- **B214 — token smí ohlásit úbytek dat na Disku.** `POST { akce: 'varovani' }`
  zapíše varování pojistky (jako `retence-varovani-disk` z prohlížeče) — jen
  pro právě připravený soubor a jen při skutečném poklesu (server přepočítá
  `retencePoklesPocty`). Varování jen ZASTAVUJE mazání; nepotvrzené se
  nepřepíše a další se řadí za něj (strop 20, K9-S2). *Co to nedělá:* kdo
  token ukradne, může mazání záloh zastavit (zálohy pak rostou, dokud hlavní
  správce varování nepotvrdí) — bezpečný směr.
- **Připravený soubor v Blobs.** `disk_kopie` drží kusy posledního
  připraveného souboru (~50 MB, jen nejnovější otisk; při novém otisku se staré
  kusy smažou) a do otisku nepatří (výjimka v `netlify/test_zalohy.mjs`, N4).
  Obsah je stejný jako kopie na Disku (bez hesel a podpisů). Poškozený kus
  server pozná (SHA-256 kusu) a připraví soubor znovu.
- **Skript na straně Google.** Token je ve vlastnostech skriptu, ne v kódu;
  adresa webu musí být `https://`; e-mail o chybě jde jen na adresu účtu, pod
  kterým skript běží (`Session.getEffectiveUser`), a nenese token. Soubor
  stejného jména se nepřepisuje; retence Disku je doslova `src/retence_zaloh.js`
  (`vloz_retenci.py`, hlídá `src/test_577_jmeno_kopie.js`) — jen kopie vlastního
  prostředí, nikdy nejnovější, při úbytku dat pod 90 % nebo nepotvrzeném
  varování nemaže a pošle e-mail; maže se do koše Disku (30 dní).

## K40a #579 — opravy kola 40 bez ceny, meze X3, S3, X4 (11. 11. 2026)

Dávka K40a (posudek poradce `podklady/K40_POSUDEK_FABLE.md`, rozhodnutí J. V. 11. 11. 2026). Meze #553
přečíslované na B199–B202 (výš). Čísla B206–B207 drží K40b, B208–B209 K40c.

### Nové meze

- **B203 — heslo z přihlášení správce potvrdí kopii zálohy na Disk bez dalšího dotazu (K40-X3, vědomá
  mez).** Hlavní cestou noční kopie je od AS #577 skript Apps Script s tokenem (B213); prohlížeč je záloha
  záloh. Když kopii nového nočního otisku skript nepotvrdil (`uloKopieDiskStav(…).potreba`), použije
  prohlížeč po přihlášení administrátora heslo, které právě zadal (`onlinePoPrihlaseni` →
  `onlineZalohaAuto(hesloPrihlaseni)` → `onlineKopieDiskAuto` → `kopieDiskProved`, `src/ui/online_ui.js`),
  k potvrzení kopie — a záznam kopie na serveru odemyká mazání starých záloh (retence, K3-N1). Heslo se
  nikam neukládá (jen parametr volání). Bez hesla z přihlášení (obnovená relace) se kopie nepořídí tiše:
  čeká na potvrzení heslem (`kopieDiskCeka('heslo', …)`, tlačítko „Zkopírovat zálohu na Disk teď“).
  *Co to nedělá:* správce po přihlášení není znovu dotázán; kdo ovládne jeho prohlížeč v okamžiku
  přihlášení, odemkne retenci stejně jako heslem (riziko jako B213 u tokenu).
- **B204 — po Prodáno a před prvním tiskem SoD smí číslo SoD a datum podpisu měnit kdokoli s právem
  ukládat (K40-S3, vědomá mez).** `ZAMEK_PRODANO_SOD_POLE` / `zamekProdanoSodVolne` (`src/zamek.js`,
  K37-N2, B157): pole SoD prodané varianty zůstávají zapisovatelná „podle běžných pravidel zámku“, dokud
  z varianty neodešla smlouva o dílo; po prvním tisku SoD se zamknou. Ostatní krycí list prodané varianty
  je zamčený. *Co to nedělá:* změnu čísla SoD nebo data podpisu v tom okně neomezuje role (jen právo
  ukládat zakázku); stopu nese protokol a razítko uložení.
- **B205 — srovnávací kopie na Disku jen s dnem menším než den nové kopie; budoucí jména se hlásí
  (K40-X4, OPRAVENO v K40a).** Pojistka úbytku (#523) srovnávala novou kopii s abecedně POSLEDNÍM jménem
  vlastního prostředí ve složce „_Zaloha Netlify DB“ — soubor s budoucím datem od kohokoli se zápisem do
  sdílené složky pojistku vyřadil (malý soubor = falešný úbytek, mazání stojí) nebo zakryl skutečný úbytek
  (velký soubor). Oprava: `retenceZalohDiskPredchozi(jmena, soubor, den, prostredi)` v
  `src/retence_zaloh.js` — jediná funkce pro prohlížeč (`kopieDiskUklid`) i skript
  (`nastroje/apps_script/kopie_disk.gs`, vkládá `vloz_retenci.py`); jména s budoucím dnem vrací zvlášť,
  úklid je ohlásí jako podezřelá a NEMAŽE je (retence je drží jako „denní“ se záporným věkem). *Co
  zbývá:* skript v účtu správce se sám neaktualizuje — dokud J. V. nevloží nový `kopie_disk.gs`
  (`podklady/NAVOD_ZALOHA_APPS_SCRIPT.md`), běží noční kopie se starým výběrem. Budoucí soubor dál zabírá
  místo na Disku, dokud ho člověk nesmaže. **Zbytková mez (revize K40a D3, 12. 11. 2026):** podvržený
  soubor s MINULÝM dnem (menším než den nové kopie) a pozdějším časem v názvu, než má skutečná předchozí
  kopie (např. `otisk_main_<včera>_2359.json.gz`), se dál vybere jako srovnávací — jméno řadí den i čas
  a obsah se neověřuje proti záznamu serveru. Malý takový soubor dá falešný úbytek (mazání stojí, správce
  potvrdí), velký zakryje skutečný úbytek proti té jedné kopii; noční pojistka serveru (#527, maximum za
  okno dní) to nezakryje. Den kopie, který není platné RRRR-MM-DD, úklid zastaví (D2: `neplatnyDen`,
  prohlížeč i skript nemažou a skript připomene e-mailem).
- **B205a — import zakázky s víc šachtami: migrace skla šachet 2+ jen u NEZAMČENÉ varianty (revize K40a
  D1, 12. 11. 2026, vědomá vlastnost).** `skloMigraceNazvu` (src/engine.js) od K40a migruje i zadání
  `ock.dalsi[].zadani`. `importZakazka` (src/zakazka.js) u ZAMČENÉ varianty volá `{ jenPrvni: true }` —
  šachty 2+ zůstanou, jak odešly (cena i ověření zámku = shoda; před K40a se nemigrovaly vůbec). Šachta 1
  zamčené varianty se migruje dál jako od K37 (beze změny). Nezamčená varianta: import přemapuje osiřelé
  vyřazení skla boků i u šachet 2+ stejně jako u šachty 1 od K37 (rozhodnutí koordinace) — cena
  rozpracované nabídky s takovým sirotkem se po otevření může změnit; přepočet na dnešní ceník ji mění
  stejně. Test `src/test_k40_celni_sklo.js` (7b).
- **B205b — sirotek čelního skla a přepnutí tam a zpět (K40-N1, vědomá vlastnost, rozhodnutí 2a).**
  Čelní sklo se přejmenuje jen přesnou dvojicí `predCelni → nový název` při skutečném přepnutí typu
  šachty nebo zasklení. Je-li v `nepocitat` vyřazené čelní sklo pod názvem, který k zadání nepatří
  (sirotek), přepnutí tam a zpět ho přenese na skutečný řádek — sklo pak zůstane vyřazené, i když před
  přepnutím vyřazené nebylo. Přenáší se vše (vyřazení, množství, cena, název) jako u boků od K37; kód
  se neměnil.
## K40b #580 — dolní mez data prodeje z razítka přijetí zámku, diagnostika rozdílu zámku (11. 11. 2026)

Rozhodnutí J. V. 4. 11. 2026 (K40-S1, K40-N3) a 11. 11. 2026 (otázky 3a, 4a posudku
`podklady/K40_POSUDEK_FABLE.md`). Čas zámku `kdy` píše prohlížeč a server ho
u nového zámku připustí až 400 dní zpět (K7-S5); dolní mez data prodeje
(K37-N4) z něj šla posunout chybnými hodinami počítače. Server proto při
**prvním přijetí** nového zámku zapíše vlastní čas `zamek.prijato`
(`netlify/lib/zakazka_kontrola.mjs`, příjem nového zámku); mez je
`max(den(kdy), den(prijato − 7 dní))` a nejvýš dnes (`prodDatumMez`
v `src/objednane.js` — touž funkcí počítá pole data v kartě Prodáno i server).

- `prijato` **není v klíči zámku** (`uloZamekKlic`) — starší klient, který ho
  nezná, ukládá bez 409. U uloženého zámku ho drží `uloZamekRazitkaDrz` (vedle
  `kdo`, `popis`, `sablona`, `slovnik`, `hlavicka`); zámek uložený před opravou
  ho od klienta nedostane. Příchozí hodnota se u nového zámku zahodí.
- `prodServer` běží dřív než `uloZamekRazitkaDrz`, proto bere razítko z **uložené**
  verze; u nového zámku v témže požadavku čas serveru. Z příchozích dat nikdy.
  `prodJedinaZmena` pole při porovnání vynechá. Odpověď uložení vrací
  `zamkyPrijato` a prohlížeč si razítko dopíše do místní kopie zámku.
- **Obnova:** z otisku se razítko přebírá (doklad, jen platný tvar); ze souboru
  se zahodí (otázka 3a) — nový zámek z obnovy ze souboru se chová jako starší
  (mez z `kdy`). Je-li tentýž zámek už v databázi, platí razítko z databáze.

### Nové meze

- **B206 — tolerance 7 dní a výjimka z dolní meze.** Prodej smí mít datum
  nejvýš 7 dní (`PROD_PRIJATO_TOLERANCE_DNI`) před přijetím zámku serverem —
  tisk bez sítě uložený později. Starší datum (nejdřív den odeslání nabídky)
  smí zapsat **vedoucí nebo administrátor s důvodem**: důvod (strop 500 znaků,
  řídicí znaky nahrazené mezerou, v UI přes `esc`) jde v `v.prodano.vyjimka`,
  server ho zapíše do `prodejHistorie` spolu s tím, kdo a kdy (z relace),
  a pole z prodeje zahodí. Obchodník dostane 400 i s důvodem. *Co to nedělá:*
  vedoucí nebo administrátor tak dál může zapsat prodej až ke dni odeslání
  (u antedatovaného tisku i do uzavřeného období) — vědomě, se stopou. Zámky
  uložené před v11.11 razítko nemají a jejich mez je dál jen den odeslání.
- **B207 — antedatovaný čas tisku dál určuje období odeslání v controllingu**
  (zbytková mez, otázka 4a: jen zapsat). K40-S1 opravuje jen datum prodeje;
  `src/controlling.js` (export za období, odeslané nabídky) čte `zamek.kdy`, který
  smí být až 400 dní zpět (K7-S5). Nabídka vytištěná s chybnými hodinami tak
  může v controllingu spadnout do staršího období odeslání. Přechod na
  `zamek.prijato` by byl samostatná položka roadmapy (otázka 4b).
- **K40-S2 (oprava výkonu, ne mez):** `zamekDataRozdilCesta` (hláška 409
  u zamčené varianty) kanonizuje data jednou a sestupuje jedním průchodem —
  dřív kanonizovala oba podstromy na každé úrovni (hloubka × velikost dat; s víc
  šachtami až deset celých zadání v `ock.dalsi`). Výstup beze změny (porovnání
  s referenční implementací na 3 000 náhodných párech, `src/test_k40b_zamek_prodej.js`).

## K40c #581 — vazba z webhooku, ARES ze serveru, oprava firmy v Pipedrive (12. 11. 2026)

Rozhodnutí J. V. 11. 11. 2026 (podklady/PROMPT_K40_OPRAVY_v3.md, prototyp
`podklady/k40_w1_prototyp` v4); popis vazby je v oddílu PW #553 výš. Kód:
`netlify/lib/ares_server.mjs` (+ `ares_modul.cjs`), `netlify/lib/pd_vazba.mjs`,
`netlify/functions/pd_webhook.mjs`, `pd_vazba.mjs`, `pd_organizace.mjs`,
`src/ui/pd_vazba_ui.js`. Sada `netlify/test_k40c_webhook.mjs`, mutace `[K40c]`.

### Nové meze

- **B208 — webhook volá ARES ze serveru.** Adresa je pevná (`ARES_ZAKLAD`
  z `src/ares.js`) + IČO, které po normalizaci (mezery pryč, číslo z Pipedrive
  doplněné nulami) projde kontrolní číslicí — nic jiného z dealu se do adresy
  nedostane, neplatné IČO se do ARES neposílá vůbec. **Jeden pokus, časový
  limit 3 s** (AbortController a závod s časovačem — platí i pro odpověď, která
  nepřijde), přesměrování se nepřijímá (`redirect: 'error'`), strop odpovědi
  200 kB (čte se po kouscích). Odpověď je nedůvěryhodný vstup: jen přes
  `aresZpracuj`, vrácené IČO musí být shodné s dotazovaným (jinak „nenalezeno“),
  jen řetězce, řídicí znaky pryč, název nejvýš 200 a adresa 300 znaků, DIČ jen
  tvaru `^[A-Z]{2}[0-9A-Z]{2,12}$` (jinak prázdné); prázdná hodnota nic nemaže;
  do zakázky jdou jen čtyři pole z `ARES_POLE`, v UI vše přes `esc`.
  **Výpadek webhook neshodí:** firma zůstane z dealu jako dřív, odpověď
  a protokol nesou varování a `pdVazbaWebhook.ares` ('neplatne' | 'nenalezeno'
  | 'vypadek'); upozornění nabídne „Najít firmu v ARES“. Bez přihlášení jde
  dotaz vyvolat jen klíčem webhooku (B199) a **nejvýš jednou na novou vazbu
  nebo změnu IČO** (otisk IČO ve vazbě; po výpadku se otisk neukládá, takže
  další doručení se zeptá znovu — revize K40c N1), u zmrazené hlavičky (zamčená varianta,
  po tisku SoD) vůbec. *Co to nedělá:* ARES je cizí služba bez smlouvy
  o dostupnosti — odpověď, která projde kontrolami, se bere jako pravdivá;
  pole, které člověk po uložení upravil, se nepřepíše nikdy (rozdíl jen
  v upozornění). CSP v `netlify.toml` řídí prohlížeč (`connect-src` ARES má už
  dřív), dotaz ze serveru neřídí; nová proměnná prostředí ani klíč nepřibyly.
  Pomalý ARES prodlouží jedno doručení webhooku nejvýš o 3 s (test měří celé
  doručení s mockem, který neodpoví).
- **B209 — zápis organizace do Pipedrive z kalkulátoru.** `POST /api/pd/organizace`
  (`nahled` → `zapis`): jen **autor zakázky** (autor z uložené verze = e-mail
  relace; u zakázky z webhooku nikdo) **nebo administrátor**, a k tomu právo
  Pipedrive z matice (B80); ostatní 403. Klientovi se nevěří nic kromě volby
  polí: deal bere server z uložené zakázky, organizaci z dealu (zápis nese id
  organizace z náhledu, jiné = 403), hodnoty z ARES načte sám a rozdíly spočítá
  znovu i při zápisu — zapíše jen pole, která člověk potvrdil a která se pořád
  liší (PATCH jen změněných polí, opakovaný klik bez rozdílů nic neposílá).
  **Shoda IČO:** náhled i zápis jen když IČO organizace dealu = IČO hlavičky
  **uložené** zakázky (normalizace, platná kontrolní číslice), jinak 409 bez
  dotazu do ARES i bez PATCH — připraveno na víc zákazníků v zakázce (poradce
  VZ). Oprava proto nikdy nemění IČ organizace; zapisuje název, adresu a DIČ —
  DIČ jen když účet takové vlastní pole má (`POLE_ORGANIZACE.dic`, dnes chybí;
  pole se **nikdy nezakládá**, dialog to oznámí). Zápis jde do protokolu zakázky,
  smaže cache detailu dealu a počítá se do denního rozpočtu Pipedrive; strop
  20 oprav za hodinu na uživatele. *Co to nedělá:* kdo smí zakázku s dealem
  navázat (administrátor, autor u vlastní zakázky — C4), tím určuje, kterou
  organizaci jde opravit; proti omylu chrání shoda IČO a potvrzení v dialogu,
  ne druhá osoba. Starý název a adresa organizace se nikde nezálohují
  (zůstávají jen v historii změn Pipedrive). **Tvar zápisu do Pipedrive**
  (`address: { value }` u organizace, `custom_fields: { <hash>: null }` při
  mazání odkazu v dealu) je ověřený **jen proti simulátoru** — před ostrým
  použitím zkušební zápis na testovacím webu s tokenem Pipedrive nad dealem
  TEST (revize K40c N6).
- **Doplnění B208/B209 (revize K40c, 12. 11. 2026).** Odmítnutý deal ze seznamu
  `pdDealyOdmitnute` vypadne, když ho autor nebo administrátor zakázce **ručně
  znovu zadá** (výslovná akce oprávněného, změnu pustí `ctrlPdDealKontrola`;
  N7). „Vazba je chybná“ jde u jedné vazby jen jednou (409, N4). U zakázky bez
  uloženého autora mění deal, ruší vazbu a opravuje firmu jen administrátor
  (N5). Náš odkaz v dealu se maže až po úspěšném zápisu zrušení do zakázky (N3).
  Vazba z doby před K40c dostane při prvním doručení stav „webhook“, ne „ceka“
  (N2) — to doručení ale smí nahradit pole, která dřív doplnil webhook z dealu,
  úředními údaji téže firmy z ARES.

## C5 #585 — nástroj obnovy testovací sady zakázek (v12.11.4, 12. 11. 2026)

Rozhodnutí J. V. 11. 11. 2026 (B0.9): TEST zakázky kol K28/K29/K36, které od 2.–3. 11. chybí v testovací
databázi (K39-I1), obnoví sám nástrojem `nastroje/test_sada_obnov.mjs` (jádro `nastroje/test_sada_jadro.mjs`,
návod `podklady/NAVOD_TEST_SADA_OBNOVA.md`). Kód aplikace a serveru se nemění. Nástroj je klient
veřejného API, žádnou zkratku do úložiště nemá. Čísla B203–B209 drží K40, proto B215–B216.

### Nové meze

- **B215 — nástroj zapisuje do databáze jako administrátor, mimo prohlížeč.** Co smí: přihlásit se
  účtem s rolí přesně `Administrátor` (jinak konec bez zápisu), přečíst rejstřík a zakázky a uložit
  **novou** zakázku přes `POST /api/zakazky`. Při tom prochází všemi kontrolami serveru jako prohlížeč.
  Volá jen `GET /api/zdravi`, `POST /api/prihlaseni`, `POST /api/odhlaseni`, `GET /api/zakazky`
  a `POST /api/zakazky`. Seznam je v kódu (`VOLANI`) a jiné volání vyhodí výjimku. Co nesmí: `DELETE`,
  `/api/obnova`, `/api/zaloha*`, Pipedrive, `prepsat: true`. Každý zápis nese `ocekavaneRazitko: ''`,
  takže server existující zakázku odmítne 409 (bez pole by ji tiše přepsal) a nástroj ji předem
  přeskočí podle rejstříku. Heslo a e-mail jdou jen z klávesnice, heslo bez ozvěny i ve skutečném terminálu
  (B1 revize 12. 11.: readline žije jen po dobu otázky, heslo se čte bez něj; test v pseudo-terminálu). Cookie relace drží jen v paměti,
  nikam ji nezapisuje ani nevypisuje. Na konci se nástroj odhlásí, a protože odhlášení zvedá verzi
  hesla účtu (B6), ukončí tím i přihlášení správce v prohlížeči (vědomě, stojí v návodu). Výchozí běh
  je náhled. Zápis jen s `--zapsat` a napsaným slovem `OBNOVIT`.
  *Co to nedělá:* jakožto administrátor nástroj smí ponechat cizího autora (u nové zakázky to server
  dovolí jen jemu). Kdo zná heslo administrátora, zapíše totéž i z prohlížeče, takže nástroj práva nerozšiřuje.
- **B216 — jen testovací web a jen TEST zakázky.** Cíl musí být **přesně** původ z povoleného seznamu
  `https://testengscalc.netlify.app` nebo `http://localhost:<port>` / `http://127.0.0.1:<port>`. Platí
  to bez cesty, dotazu, uživatele, velkých písmen, portu u https a tečky na konci hostu. Jiný testovací web
  se přidává úpravou `POVOLENE_WEBY` s revizí, ne přepínačem. Ostrý web (host přesně `engscalc.netlify.app`,
  `<nasazení>--engscalc.netlify.app` přes sdílenou `pdSimulatorOstryWeb`, cokoli se `schaftscalc`) se
  odmítne vlastní hláškou dřív, než se nástroj zeptá na heslo. Shodu se simulátorem Pipedrive hlídá test.
  `/api/zdravi` musí hlásit `prostredi === 'test'` třikrát: před přihlášením, po něm a těsně před
  prvním zápisem (nenastavená proměnná = `ostre` = konec). Všechna volání jdou s `redirect: 'error'`.
  Zpracuje se jen zakázka, jejíž číslo, čísla všech variant (`variantaCislo`), čísla v zámcích a vyplněné
  číslo PROJ začínají `TEST`, a jejich jméno souboru (`uloKlicSouboru`) začíná `TEST-`. Zámek bez čísla
  neprojde. Export s jedinou jinou zakázkou = nezapíše se nic. Z otisku zálohy (`--zaloha`) se vyberou jen
  vyhovující zakázky, zbytek (účty, ceník, ostatní zakázky) se dál nečte. Výpis nese jen čísla, počty
  a stav; hlášky serveru se čistí od e-mailů a částek.
  *Co to nedělá:* `/api/zdravi` je veřejné a nepodepsané. Web, který by se vydával za testovací
  (podvržené DNS na `testengscalc.netlify.app`), by heslo dostal. Proti tomu stojí jen https a povolený
  seznam. Číslo `TEST - …` je konvence, ne oprávnění: zakázka „TEST“ v ostré databázi by prošla filtrem,
  na ostrý web ale nástroj nepustí B216.

## Poznámka dealu se seznamem šachet (VSD, doplněk J. V. 11. 11. 2026)

- **B217 — uložení zakázky píše poznámku do Pipedrive.** Se ZAPNUTÝM
  vypínačem víc šachet, s navázaným dealem (`pdDealId`) a s řídící variantou
  s víc šachtami uložení zakázky (`POST /api/zakazky`, ve výhradním úseku, po
  druhém čtení SEC-S1) založí nebo upraví JEDNU poznámku u dealu
  (`lib/pd_poznamka.mjs`, v1 `/notes`). Zapisuje jen uživatel s právem
  `crm.pipedrive` (B80; administrátor vždy) — bez práva stav `bez-prava` bez
  varování a nejbližší uložení oprávněného to srovná. Id poznámky drží pole
  zakázky `pdPoznamkaSachty` { deal, id, otisk, kdy }, které píše jen server
  (hodnota z prohlížeče se zahodí, platí uložená verze téhož dealu). Text nese
  značku čísla zakázky („— nabídka <číslo>“). Před úpravou server poznámku
  přečte a přepíše ji jen, patří-li témuž dealu; bez id (nebo po 404 / cizím
  dealu) nejdřív prohledá poznámky dealu (`GET /v1/notes?deal_id=`) a převezme
  aktivní poznámku, která začíná „Šachty v nabídce: “ a končí značkou této
  zakázky — POST jen když taková není. Podvržené id (soubor obnovy) tedy cizí
  poznámku nepřepíše. Po návratu z Pipedrive se zakázka čte POTŘETÍ a jiné
  razítko vrátí 409 (N1); poznámku, jejíž id se tím ztratilo, příští uložení
  najde podle značky. Do Pipedrive se jde jen při změně textu (otisk SHA-256),
  nejvýš `PD_POZNAMKA_STROP` = 20 **pokusů** za hodinu na deal (čerpají
  i neúspěšné; počítadlo `pd_cache`, `strop:poznamka:deal:<id>`), každé volání
  jedním pokusem s tvrdým limitem `PD_POZNAMKA_VOLANI_MS` = 2,5 s a celý zápis
  nejvýš `PD_POZNAMKA_CELKEM_MS` = 6 s (N2); selhání ani vypršení uložení
  nezastaví (stav `chyba`, varování, otisk zůstane, zopakuje se příště). Text
  je escapovaný HTML, seznam nejvýš `PD_POZNAMKA_MAX` = 2 000 znaků + značka
  (číslo ≤ 120 znaků), jen názvy šachet, kusy a číslo nabídky. Přejde-li
  zakázka s poznámkou na jednu šachtu (ZAP, týž deal), poznámka se nemaže,
  upraví se na „Šachty v nabídce: 1 šachta“.
  *Co to nedělá:* poznámku nikdy nemaže. Při **změně dealu** zůstane stará
  poznámka u starého dealu (nová vznikne u nového); s **vypnutým vypínačem** se
  poznámka neupravuje ani nemaže (zůstane poslední stav). Souběžná uložení
  v RŮZNÝCH instancích funkce (mez B158) mohou poznámku založit dvakrát (obě
  instance hledají současně, žádná ji ještě nenajde) — zbytková mez; zakázka
  pak drží id té, která se uložila, druhá zůstane v dealu. Pipedrive vrací
  poznámky dealu po stránkách — prohledává se prvních 100 nejnovějších.

## VZ #598 — víc zákazníků na jedné zakázce (E0 = #599, v16.11.1, 16. 11. 2026)

Meze B220–B229 přidělila koordinace etapám VZ; E0 bere B220.

- **B220 — E0: data víc zákazníků hlídá server jen tvarem a vypínačem.**
  Zakázka smí nést `vzRidici` { id, pismeno, varianta } a `dalsiZakaznici[]`
  { id, pismeno, hlavicka (objednatel, adresaObjednatele, ico, dic, kontakt),
  zastupci, varianta, zalozen, platna } (`src/vice_zakazniku.js`). Server
  (`vzServerKontrola` v `lib/zakazka_kontrola.mjs`) s **vypnutým** vypínačem
  `viceZakazniku` (výchozí, `/api/funkce`, přepíná jen administrátor) odmítne
  každou změnu těchto klíčů proti uložené verzi (400) — zakázka s víc
  zákazníky na ostrém nevznikne, ani když se prohlížeč obejde; uložení beze
  změny projde a data se nemažou. Se **zapnutým** odmítne vadný tvar (400):
  id `z1`–`z999` a písmena B–Z jedinečná, ukazatel jen na existující
  variantu, nejvýš `VZ_DALSI_MAX` = 9 dalších, textová pole nejvýš
  `VZ_TEXT_MAX` = 500 znaků, neznámé klíče (import je tiše zahodí, vadný tvar
  zahodí celý a server pak odmítne). `platna` píše jen server (z uložené
  verze; obnova z otisku ze zálohy). Invariant „řídící varianta = varianta
  řídícího zákazníka“ server srovná podle příznaku `ridici` (neodmítá).
  *Co to v E0 nedělá:* se ZAPNUTÝM vypínačem smí kdokoli, kdo smí zakázku
  ukládat, zákazníky přidat, upravit, odstranit i vyměnit řídícího — práva
  (výměna řídícího jen autor a administrátor, odstranění zákazníka
  s odeslanou nabídkou jen administrátor), držení písmen a razítek tisků
  („komu“) a zákaz smazat zákazníka se zamčeným tiskem přinesou E3 (#602)
  a E4 (#603). Dokumenty ani obrazovka v E0 další zákazníky nečtou (tisk
  z pohledu zákazníka je E2 #601), takže do papíru se z nich nic nedostane.
  Funkci proto nezapínat mimo testovací web, dokud E3 a E4 nejsou sloučené.
  Po revizi Fable (16. 11. 2026): ukazatel zákazníka na smazanou variantu
  import přesměruje na řídící variantu (zákazník se nezahodí, N2); první
  `vzRidici` musí mít mezi zákazníky právě jeden { z1, '' } (N9, D1); pohled zákazníka nese jen
  varianty, které zákazník smí vidět (N3). S VYP se tím odmítne (400) i
  smazání varianty, na kterou ukazuje další zákazník (změní se ukazatel) —
  zábranu v UI přinese E1.
  *Otevřené pro E3 (#602):* N4 — `zalozen` { kdo, kdy } dosazuje prohlížeč,
  server ho má brát z relace a z uložené verze; N6 — `platna` se má počítat
  ze zámků (a rozhodnout, kde je „platná nabídka“ řídícího zákazníka, který
  položku v `dalsiZakaznici` nemá); N7 — obnova zakázky s víc zákazníky
  s VYP se odmítne (před obnovou takových zakázek administrátor vypínač
  zapne); N8 — `priponaMax` se po odstranění zákazníka s vlastní variantou
  nevrací (číslo přípony, které jednou padlo, se nepoužije znovu — #17).

- **B225 — E5 (#604): uložení zakázky píše poznámku „Další zákazníci na zakázce“
  do Pipedrive.** Se ZAPNUTÝM vypínačem `viceZakazniku`, s navázaným dealem
  a s víc zákazníky založí nebo upraví uložení zakázky (`POST /api/zakazky`,
  ve výhradním úseku, týmž mechanismem jako B217 — `lib/pd_poznamka.mjs`, druh
  `zakaznici`) JEDNU poznámku u dealu. **Co nese:** názvy DALŠÍCH zákazníků
  (řídící ne — deal vede on), číslo a den jejich poslední ODESLANÉ nabídky
  a její cenu bez DPH ze zmrazeného výsledku zámku (vedoucí strana), u
  rozpracované nové varianty „připravuje se nová <číslo>“, po prodeji
  „— neprodáno“. Kontakty, osoby, adresy, IČO, DIČ ani slevy nenese. **Kdo ji
  vidí:** každý, kdo v Pipedrive vidí deal — tedy i ceny nabídek ostatních
  zákazníků (obchodní rozhodnutí J. V. 16. 11. 2026, návrh § 7.2). Id drží
  pole `pdPoznamkaZakaznici` { deal, id, otisk, kdy } psané jen serverem;
  rozpoznání úvodem „Další zákazníci na zakázce:“ a značkou „— nabídka
  <číslo>“ (bez značek HTML, bílé znaky sjednocené); poznámka šachet se jí
  nikdy nepřepíše a naopak (i když uložené id ukazuje na poznámku druhého
  druhu). Právo `crm.pipedrive` (B80, bez práva `bez-prava`), strop
  `PD_POZNAMKA_STROP` = 20 pokusů/h na deal s VLASTNÍM počítadlem
  `strop:poznamka-zakaznici:deal:<id>`, jedno volání 2,5 s; obě poznámky
  (šachty první, zákazníci druzí) mají SPOLEČNÝ rozpočet `PD_POZNAMKA_CELKEM_MS`
  = 6 s a jedno třetí čtení zakázky (N1) — co se nestihne, je `chyba`
  s varováním a zkusí se při dalším uložení. Text escapovaný, řádky `<br>`,
  řídicí znaky pryč, seznam nejvýš 2 000 znaků („… a další N“) + značka.
  Po odstranění posledního dalšího zákazníka se poznámka nemaže, upraví se na
  „Další zákazníci na zakázce: žádní — nabídka <číslo>“; zakázka, která
  poznámku nemá, žádnou nedostane.
  *Co to nedělá:* zbytkové meze B217 platí i tady (dvojí založení při souběhu
  instancí, prohledává se prvních 100 poznámek dealu, změna dealu nechá starou
  poznámku u starého dealu, s vypnutým vypínačem se poznámka neupravuje ani
  nemaže, poznámka se nikdy nemaže). „Odeslaná nabídka“ se do sloučení E3
  (#602) bere z uložené `platna` (píše jen server) a jinak z razítek tisků
  `zamek.tisky[].zakaznik` v uložené verzi (drží je server, `uloZamekRazitkaDrz`);
  dokud E3 razítka „komu“ neplní, je každá nabídka dalšího zákazníka
  „zatím neodeslána“ a cena se nezapisuje. Měna je vždy Kč (bez `platna.mena`
  ze serveru) — cizojazyčná nabídka v EUR se v poznámce ukáže korunami ze
  zmrazeného výsledku. Organizaci dealu (E5b) poznámka nemění.
- **B226 — E5b (#605, 16. 11. 2026): aplikace poprvé ZAKLÁDÁ organizaci
  v Pipedrive a přepojuje deal na vítězného zákazníka.** Akce
  `POST /api/pd/organizace { soubor, akce: 'vitez' }` (`netlify/lib/pd_org_vitez.mjs`)
  běží jen se zapnutým `viceZakazniku`, u PRODANÉ zakázky s víc zákazníky
  (`vzRidici` v uložené verzi) a navázaným dealem; klientovi se nevěří nic
  kromě jména souboru. Smí ten, kdo prodal (`prodano.kdo` uložené verze =
  e-mail relace), autor zakázky nebo administrátor (jinak 403), a k tomu
  právo `crm.pipedrive` (B80) — bez něj stav `bez-prava` a do Pipedrive nic.
  Organizace se hledá podle IČO hlavičky (`/api/v2/organizations/search`,
  vlastní pole IČ, přesná shoda) a **každý kandidát se znovu načte a ověří**
  normalizovaným IČO s kontrolní číslicí — výsledku hledání se nevěří; víc
  ověřených shod = stav `vice` a nic se nezapisuje (server nehádá), víc než
  10 kandidátů = `chyba`. Žádná shoda → založení: název a adresa z ARES
  (3 s), při výpadku z hlavičky; IČ do pole z mapy, DIČ jen když účet pole
  má (pole se nikdy nezakládá); vlastník = vlastník dealu. Deal dostane
  `PATCH /api/v2/deals/<id>` jen `{ org_id }`. Meze: jedno volání 2,5 s,
  celá akce 9 s včetně ARES, strop 10 pokusů za hodinu na deal a 20 na
  uživatele (i neúspěšných), výhradní úsek dealu v instanci, druhé čtení
  zakázky před zápisem stavu. Stav `zak.pdOrgVitez` { deal, org, stav,
  zdroj, kdy, kdo, nazev, duvod, vice } píše jen server (z prohlížeče se
  zahodí, obnova ze souboru ho nepřebírá). Při `zapsano` jde do protokolu
  zakázky název organizace a věta „Doplňte v Pipedrive kontaktní osobu
  vítězného zákazníka před posunem dealu na Vyhráno.“ — jednou na zápis
  (opakované volání vrátí `shoda` a nic nepíše).
  *Co to nedělá:* neslučuje duplicitní organizace; osobu dealu nemění, nečte
  ani nekontroluje (žádné `/persons`, žádné `person_id`); původní organizaci
  nemění ani nemaže; hodnotu, pole ani fázi dealu nezapisuje (#597); při
  odemčení prodeje nic nevrací (`pdOrgVitez` zůstává jako stopa); ze
  webhooku se nespouští. **Zbytkové riziko:** souběh dvou instancí funkce
  může organizaci založit dvakrát (výhradní úsek drží jen v instanci, jako
  B217); zpožděný index hledání Pipedrive pokrývá jen zapamatované id
  organizace založené minulým pokusem téže zakázky — organizaci založenou
  jinou cestou těsně předtím hledání nemusí najít a vznikne duplicita.
  Totéž platí, když funkce spadne (nebo vyprší) **mezi založením organizace
  (`POST`) a zápisem stavu do zakázky**: id nové organizace se nezapamatuje,
  a zpozdí-li se index hledání, další pokus založí druhou organizaci (revize
  poradce P4). Prodej jinému zákazníkovi, než je řídící (`prodano.zakaznik`),
  akce odmítne 409 (P1); stejný neúspěšný stav se do zakázky znovu nezapisuje
  a strop se počítá před `bez-prava`/`bez-ico` (P2); ARES „nenalezeno“ =
  `chyba`, hlavička jen při výpadku ARES (P3); stav se zapíše jen do zakázky,
  která je po druhém čtení pořád prodaná a na témž dealu (P5).
  Název z ARES nebo hlavičky jde do Pipedrive jako text bez řídicích znaků
  (HTML neescapuje — Pipedrive název zobrazuje jako text; UI aplikace ho
  escapuje). Volání z obrazovky po prodeji (`vzPoProdejiPd`) zapojí háček
  E4 (#603); do té doby se akce volá jen tlačítkem „Zkusit zápis znovu“.
  Přijato J. V. 25. 11. 2026 jako zbytková mez (#636): duplicitní organizace se v Pipedrive sloučí ručně.
  **Revize B287 (KLP #847, potvrdil J. V. 1. 12. 2026: „při prodeji jinému zákazníkovi se
  kontakty dealu přepíší na osoby vítěze, nenalezené se vymažou, osoby se nezakládají“):**
  kontakty dealu po prodeji jinému zákazníkovi se mění — ale NE v `pd_org_vitez`
  (ten dál osoby nečte ani nemění), nýbrž v zápisu PRODEJE (`/api/pd/prodej`,
  `netlify/lib/pd_kontakty_vitez.mjs`), tedy jen po potvrzení náhledu „dnes /
  nově“ s otiskem (PATCH nese i `person_id`). Režim platí jen u víc zákazníků,
  když server sám zapsal organizaci vítěze (`pdOrgVitez` „zapsano“ pro tento
  deal) a deal ji pořád má (`org_id`); jeden zákazník = beze změny (kontakty
  jen do prázdného, PD2). „Shoda“ (organizace dealu už vítěz byla) = přepis jen,
  když kontaktní osoba dealu nebo některé pole režimu nese osobu JINÉ organizace
  než vítěz (KLP2 #858 K73-N1, J. V. 3. 12. 2026; server čte osoby dealu
  `GET /api/v2/persons/<id>`, smazaná osoba ani osoba BEZ organizace (org_id
  prázdné / 0; R3, J. V. 3. 12.) se nepočítá, chyba čtení = beze změny
  s větou — `pdKontaktyVitezShoda`). V režimu: Kontakt
  smluvní / obchodní / technický (osoba podle e-mailu z KL vítěze) a Druhý
  podepisující + Zmocnitel (podle jména) se zapíší i do vyplněného pole, ale
  jen osoba ORGANIZACE VÍTĚZE (`organization.id` z odpovědi hledání);
  nenalezená nebo víc shod = pole se vymaže s větou; nic se nezakládá;
  nedoběhlé hledání = beze změny. Kontaktní osoba dealu = smluvní kontakt
  vítěze; nenalezený = osoba se NEmaže (smazání by spustilo automatizaci,
  která vrací fázi — K70-B-I1), náhled varuje. Rozsah polí a mazání osoby dealu
  jsou konstanty (`pd_kontakty_vitez.mjs`; J. V. 1. 12.: D = ano, C = osobu dealu zatím
  nemazat). Do protokolu jen názvy polí. Aby osoba vítěze v KL šla opravit, jsou po
  prodeji do tisku SoD volní i zástupci zákazníka (`ZAMEK_PRODANO_ZAK_VOLNE`, otázka E).
- **B221 — E1 (#600, 16. 11. 2026): obrazovka víc zákazníků hlídá práva jen
  v prohlížeči.** Tlačítko „Přidat zákazníka“, formulář, přepínač a karta
  „Zákazníci zakázky“ (`src/ui/vice_zakazniku_ui.js`) se ukážou jen se
  zapnutým `viceZakazniku`; zápis odmítnou v režimu jen ke čtení, v náhledu
  za jiného uživatele a u prodané zakázky. Řídícího zákazníka a zákazníka,
  kterému se prodalo nebo kterému odešla nabídka (razítko tisku s jeho id
  nebo zamčená jeho vlastní varianta), E1 odstranit nedovolí — **ale jen
  v prohlížeči**: server dál hlídá jen tvar a vypínač (B220), práva přinesou
  E3 (#602) a E4 (#603). „Kdo smí ukládat“ = každý přihlášený (matice práv
  roli „jen čtení“ nemá). Údaje dalšího zákazníka se v E1 nezmrazují ani po
  tisku či SoD (zmrazení je jen u řídícího = hlavičky, jako dnes). Odpověď
  ARES ve formuláři nového zákazníka je nedůvěryhodný vstup: do stránky jde
  jen přes `esc`/`escJs` (`overit_xss.mjs`), převezme se až po potvrzení
  a do protokolu zakázky se píše jen název firmy (žádné kontakty, IČO ani
  osoby).
### VZ-E2 #601 (v16.11.4, 16. 11. 2026) — tisk z pohledu zákazníka

- **B223 — E2: únik mezi zákazníky hlídá vstup tisku v prohlížeči, ne server.**
  Každý dokument (Word CN, CN PROJ, SoD, plná moc, krycí listy, náhledy,
  porovnání, specifikace) vzniká z `vzTiskPohled(ZAK, otevřený zákazník)` —
  mělké kopie bez `dalsiZakaznici` / `vzRidici`, s hlavičkou a zástupci
  zvoleného zákazníka, jen s jeho variantami (u dalšího zákazníka s odvozeným
  `v.zakaznik`), číslo s písmenem (`…9940-B`). Pojistky: `dokumentVygeneruj`
  z celé zakázky s víc zákazníky hodí chybu (`vzTiskHlidej`), statická
  kontrola `nastroje/kontrola_vz_unik.sh` (generátory `dalsiZakaznici`
  nezmiňují), test s kanárky `src/test_vz_unik.js`, strukturní test vstupů
  `src/test_vz_tisk_vstupy.js`. *Co to nedělá:* dokumenty vznikají
  v prohlížeči — kdo prohlížeč obejde (konzole), vytiskne cokoli; server
  dokumenty netvoří. Soubor zakázky (Uložit do souboru), protokol (stažení
  .txt) a náhled Pipedrive nejsou dokumenty pro zákazníka a nesou celou
  zakázku. **Krycí list tiskne interní poznámky** (společné všem zákazníkům)
  — je to interní dokument; jméno jiného zákazníka v poznámce se do krycího
  listu dostane (návrh § 9: jen upozornit). Protokol zakázky (E1 do něj píše
  názvy zákazníků) se do pohledu přenáší, žádný generátor ho netiskne
  (ověřuje test úniku).
- **B224 — E2: zábrana cizího zákazníka v tištěném textu je jen HEURISTIKA (textová shoda).**
  `vzTiskZabrana` zastaví tisk, když název akce, adresa, popis záměru,
  název/popis úvodní fotky (OCK, PROJ), název varianty (u řídícího i sloupec
  Zákazník varianty) obsahuje název jiného zákazníka zakázky (bez diakritiky,
  velikosti písmen a interpunkce; i bez právní formy, nejméně 3 znaky) nebo
  jeho IČO (6+ číslic jako samostatné číslo). Vlastní název tištěného
  zákazníka se z textu nejdřív vyjme. *Co to nedělá:* zkratku, přezdívku,
  překlep, jméno kontaktní osoby ani adresu jiného zákazníka nepozná;
  obecné slovo shodné s krátkým názvem firmy může tisk zastavit zbytečně
  (oprava = přepsat text). Varianta, na kterou zákazník neukazuje (a která mu
  podle razítka tisku neodešla), se pro něj netiskne — i pro řídícího;
  dokumenty PROJ jen pro řídícího (R5); s vypnutou funkcí jen pro řídícího.
  Webhook najde zakázku i podle čísla s písmenem jen u strany OCK a jen když
  zakázka toto písmeno nese (jinak jako dřív); „…9940.2-B“ jen když má i
  variantu s příponou 2.
  Revize (U6): shoda podle názvu je heuristika, ne záruka — za obsah sdílených
  textů odpovídá obchodník; jistotou proti úniku je pohled zákazníka (B223).
  Revize (U1/U2): ruční pole zákazníka krycího listu sdílené varianty
  (sekce Zákazník a Zástupci, podpisy, kopie faktur, zmocnitel) a snímek
  zámku se tisknou jen zákazníkovi, který je vlastní (id u pole / snímku,
  zapisuje se jen u víc zákazníků; bez záznamu původní z1). Ostatním jsou
  prázdná (smlouva ukáže „……“). Ruční hodnoty zapisuje UI za řídícího —
  vlastní ruční hodnoty dalšího zákazníka přinese E3.
### VZ-E3 #602 (v16.11.6, 16. 11. 2026) — zámek po zákaznících

- **B227 — E3: razítko „komu“, platná nabídka a odstranění zákazníka hlídá server.**
  Každý záznam tisku `zamek.tisky[]` u zakázky s víc zákazníky nese
  `zakaznik` { id, pismeno, cislo, objednatel, ico } — snímek adresáta.
  Server (`vzServerRazitka`, `lib/zakazka_kontrola.mjs`) u NOVĚ připsaných
  záznamů (za uloženým začátkem, u nového zámku všechny) bere z prohlížeče
  jen id a snímek složí sám z ukládané zakázky; zákazník, který v zakázce
  není, nebo varianta, která mu nepatří (jeho varianta, varianta, kterou mu
  podle ULOŽENÝCH razítek už odešla, u řídícího i volná varianta), → 400.
  S vypnutou funkcí smí nový tisk jen řídící zákazník; s jedním zákazníkem
  klíč zmizí. Uložená razítka drží `uloZamekRazitkaDrz` (B62) — přepsat ani
  ubrat je nejde. `zamek.cislo` zůstává číslo varianty BEZ písmene (zámek je
  společný všem zákazníkům sdílené varianty, B56 beze změny); číslo dokladu
  zákazníka nese razítko. **Odstranění zákazníka, kterému odešla nabídka**
  (razítko s jeho id v zámku kterékoli varianty ULOŽENÉ verze; záznam bez
  razítka patří původnímu zákazníkovi z1), smí jen **role Administrátor
  z relace**, ostatní 403; řídícího a prodaného nikdo (jádro). Razítka
  zůstávají, zamčená varianta zůstává (zmizení zamčené varianty hlídá dál
  `uloKontrolaZamku` / `varianta.smazatUzamcenou`). Písmeno a id stávajícího
  zákazníka (i řídícího) se nemění (400, N9); nový zákazník nesmí dostat id
  ani písmeno z uložených razítek (400). `zalozen` { kdo, kdy } píše server
  (u existujícího id z uložené verze, u nového relace a čas serveru, N4).
  `platna` dalších zákazníků server při každém uložení přepočítá ze zámků
  (`vzPlatna`, N6); řídícímu se nikam neukládá (`vzRidici` nese jen id,
  písmeno a variantu) — jeho platnou nabídku počítá `vzPlatna` za běhu.
  *Co to nedělá:* id a písmeno zákazníka odstraněného BEZ odeslané nabídky
  se uvolní a nový zákazník je smí dostat (návrh § 1.1) — u takto znovu
  použitého id převezme server `zalozen` z uložené verze jen tehdy, když
  zákazník v ní ještě je (jinak nový z relace). Záznam tisku bez razítka se
  přičítá z1.
  **Doplněno VZ-E4 (#603, v17.11.1):** (Z2) doklad „odešla nabídka“ se bere
  i ze zámků v HISTORII ODEMČENÍ (`v.odemceni[].zamek.tisky`, drží ji server,
  B62): po odemčení varianty zákazníka dál odstraní jen administrátor a jeho
  písmeno ani id se neuvolní (`vzRazitkaZakazniku`, `vzOdeslanoKdykoli`;
  server N9 i odstranění). Smazat zamčenou variantu server nedovolí
  (`uloKontrolaZamku`), takže doklad zmizet nemůže. (Doplněk 3) Po výměně
  řídícího se zakázka NEVRÁTÍ k jednomu zákazníkovi, který není původní z1,
  dokud je v ní cokoli odeslané (zámek, tisk, historie odemčení) — tisky bez
  razítka (z1) by jinak připadly jemu a jeho čísla by ztratila písmeno; jádro
  (`vzOdstranKolapsDuvod`) i server (`vzServerKolaps`, 409; zbylý zákazník se
  pozná shodou názvu, IČO a sídla s uloženou položkou z1). Bez odeslaného
  návrat projde a ruční hodnoty polí zákazníka v krycích listech bez značky
  vlastníka (= z1) se novému jedinému zákazníkovi nepřipíší (výměna je
  zafixuje `vzKlZafixuj`, úklid `vzKlUklid`). (Z3) **Nový tisk bez
  `zakaznik.id` server připíše ŘÍDÍCÍMU zákazníkovi** (`vzServerRazitka`):
  prohlížeč, který id nepošle (starší okno, chyba), vytiskne nabídku řídícímu
  a server to od poctivého tisku řídícímu nerozezná — razítko pak nese
  řídícího, i kdyby obchodník měl otevřeného jiného zákazníka. Dokument sám
  vzniká z pohledu (`vzTiskVstup`), takže papír i razítko se shodují; nesedět
  může jen otevřený zákazník na obrazovce. (R2, revize poradce E4) **Právo na výměnu řídícího
  (autor, administrátor) jde PŘED prvním odesláním obejít:** kdo smí zakázku
  ukládat, může prohodit údaje hlavičky a položky v `dalsiZakaznici` bez
  změny id (`vzRidici.id` zůstane) — server to nepozná jako výměnu řídícího.
  Po odeslání nabídky to zastaví zmrazení údajů (hlavička řídícího po SoD /
  údaje dalšího zákazníka po odeslání jemu, 409); písmena a čísla odeslaných
  nabídek se nemění.
  Obnova zakázky (`/api/obnova`) razítka nových tisků neskládá — zámky
  v záloze jsou doklad (z otisku i `zalozen` a `platna` ze zálohy).
- **B228 — E3: zmrazení údajů po odeslání nabídky u víc zákazníků.**
  U zakázky s víc zákazníky zmrazí název akce a adresu stavby PRVNÍ odeslaná
  nabídka komukoli (kterákoli zamčená varianta; `zamekZakZmeny` → 409,
  v prohlížeči `zamekZakCestaZmrazena`). Dalšímu zákazníkovi se po odeslání
  nabídky JEMU (uložená verze) nemění název, sídlo, IČO a DIČ (409);
  kontaktní osoba a zástupci se měnit smí — snímek adresáta je v razítku
  a dotisk tiskne název a IČO z něj (`vzTiskPohled(zak, id, varianta)`).
  Razítka ostatních zákazníků se z tiskového pohledu vyjmou (D3). *Co to
  nedělá:* hlavičku ŘÍDÍCÍHO zákazníka hlídá dál jen zámek hlavičky jako
  dnes (po SoD) — jeho název se po odeslání CN měnit smí (dotisk ho vezme
  z razítka). Obnova (`/api/obnova`) zmrazení údajů neposuzuje.
  **N7 (revize E0):** obnova zakázky s víc zákazníky se s VYPNUTOU funkcí
  odmítne (400) — před obnovou takové zakázky administrátor vypínač
  `viceZakazniku` zapne (Nastavení → Zkušební funkce), obnoví a může ho
  zase vypnout.
  **Doplněno VZ-E4 (#603, v17.11.1) — řídící zákazník a Prodáno u zákazníka:**
  řídícího zákazníka (bez prodeje) mění jen **autor zakázky a administrátor**
  (z relace a ULOŽENÉ verze; zakázka založená webhookem jen administrátor —
  pravidlo K40c), ostatní 403 (`vzServerRidici`); u prodané zakázky nikdo
  (409) — odemčení prodeje řídícího nevrací. Prodej u zákazníka nese
  `prodano.zakaznik` (id); server ho přijme jen zákazníkovi, kterému ta
  varianta ODEŠLA (razítka uložené verze + tisky připsané v témže uložení,
  které orazítkoval server) — jinak 409, neexistující zákazník 400; prodej bez
  zákazníka u víc zákazníků patří řídícímu. Vítěze, který není řídící, udělá
  řídícím server sám (`vzProdejServer`, i za starší okno) a srovná invariant;
  uložený prodej drží `prodano.zakaznik` z uložené verze, obnova z otisku ho
  propustí (`prodOciste`). Výměna řídícího se v zámku hlavičky porovnává
  „u zákazníka“ (`zamekZakZmeny` s uloženou verzí srovnanou na téhož
  řídícího) — údaje se jen stěhují; údaje dalších zákazníků hlídá
  `vzServerZakaznici`. Webhook (`pd_webhook.mjs`) u víc zákazníků při
  NESHODĚ IČO organizace dealu a hlavičky pole firmy nepřepisuje ani prázdná
  nedoplňuje a ARES nevolá (`pdWebhookVzFirmaCizi`). Shodou je jen NEPRÁZDNÉ
  a stejné IČO na obou stranách (revize R1: prázdné IČO dealu nebo hlavičky
  = neshoda, firma se nemění). *Co to nedělá:* při shodném IČO dealu a nového
  řídícího webhook pole firmy doplňuje jako dřív.
  **Doplněno VZ-E6 (#606, v17.11.2) — SoD jen odeslanému i na serveru:**
  nový záznam tisku typu `sod` (i `sod_en`/`_de`/`_fr`) server přijme jen
  zákazníkovi, kterému nabídka TÉ varianty odešla — v zámku musí být dřívější
  tisk s jeho id (uložené razítko, nebo nové razítko téhož uložení, které
  server už ověřil); jinak 400 (`vzServerRazitka`). Dřív to hlídala jen brána
  tisku v prohlížeči (`vzTiskZabrana`). *Co to nedělá:* druh dokumentu
  (`tisky[].typ`) zapisuje prohlížeč — klient, který záznam smlouvy podvrhne
  jako tisk nabídky, projde (server neví, co se skutečně vytisklo; dokument
  vzniká v prohlížeči). Proti omylu a obejití brány tisku to stačí, proti
  záměrnému podvržení typu záznamu ne. Obnova (`/api/obnova`) razítka
  neposuzuje (doklad).
  **VZ-E6 — rejstřík:** klíč `zakaznici` (jen víc zákazníků) nese jen název,
  číslo nabídky s písmenem a stav; normalizace zahodí jiné klíče (ceny, IČO)
  a drží strop 10 položek × 300 znaků. Názvy dalších zákazníků tak vidí každý
  přihlášený jako dnes `objednatel` (návrh § 6).

## #679 ON — kdo je online (v19.11.8, 19. 11. 2026) — B230

- **B230 — čas poslední aktivity uživatele.** Server u přihlášeného uživatele ukládá jen ČAS poslední
  aktivity (`vyzadujRoli` a přihlášení) a čas odhlášení — žádnou IP adresu, prohlížeč ani cestu
  požadavku. Oddělené úložiště `aktivita` (`a/<e-mail>`, `o/<e-mail>`), mimo zálohu (provozní údaj);
  smazání účtu ho smaže. Ven jde jen ve výpisu `GET /api/uzivatele`, který smí jen Administrátor
  (Obchodník a Vedoucí 403, `/api/ja` údaj nenese — `test_prava.mjs`). Zápis je best-effort: nečeká
  se na něj a chyba se spolkne, takže výpadek úložiště požadavek nezdrží ani neshodí.
  *Co to nedělá:* rozestup (1 zápis za minutu na účet) drží paměť instance funkce — dvě instance se
  nevidí a zapíšou obě, studený start rozestup zapomene. Zápis spuštěný těsně před koncem odpovědi
  se může ztratit, když běhové prostředí funkci zmrazí; dožene ho další volání. „Online“ (aktivita
  v posledních 5 min bez pozdějšího odhlášení) je odhad: otevřená karta bez volání API zhasne po
  5 minutách, a relace ukončená změnou hesla nebo zásahem správce zhasne až po 5 minutách (bez
  záznamu odhlášení). Údaj je pro přehled správce, ne doklad o docházce ani o přítomnosti.

## BZ — opravy bezpečnostního auditu 20. 11. 2026 (dávka BZ, v22.11.3, 21.–22. 11. 2026)

Zpráva auditu `podklady/2026-11-20_BEZPECNOSTNI_AUDIT_v19.11.11.md`, rozhodnutí J. V. 21. 11. 2026
(`podklady/ROZHODNUTI_LOG.md`). Testy `netlify/test_bz_bezpecnost.mjs`, `netlify/test_bz_pipedrive.mjs`,
`netlify/test_prava.mjs` (B232, B234), mutace [BZ] (21). PoC auditu před opravou ZRANITELNÉ, po ODOLNÉ.
Roadmapa #696–#704 (pracovní čísla).

- **B231 — strana zakázky po zámku — OPRAVENO.** Příznaky `jenProj` / `jenOck` se u zakázky se zamčenou
  variantou nemění: server změnu odmítne 403 pro každou roli (`zamekStranaZmena`, zámek z ULOŽENÉ verze;
  varianta odemčená správcem v témže uložení se nepočítá). Nový zámek nese snímek `zamek.strana`
  (`jenProj`, `jenOck`, vyřazená strana) — razítko mimo klíč, píše a drží ho server (`uloZamekRazitkaDrz`).
  Klient zmrazí `ZAK.jenProj` / `ZAK.jenOck` (`zamekZakCestaZmrazena`). Dotisk dokumentu nové strany hlídá
  i nepotvrzenou ruční cenu (`rucniCenyZamekProblem`) — pro zakázky z doby před BZ. Revize Fable (R1, R2):
  server příznaky ukládá jen jako pravda / nepravda (pravdivá hodnota `1`, „ano“, `{}` dřív stranu přepnula
  a porovnání ji přehlédlo) a zmrazí se i **výsledná vyřazená strana** (`zakazkaVyrazenaStrana` uložené
  × ukládané verze) — změna strany číslem nabídky (např. „ÓVP“ místo „OVP“ = týž soubor, jiná strana)
  je taky 403, i pro administrátora. *Mez:* obnova ze zálohy příznak bere jako doklad.
- **B232 — přísné ověření zmrazeného výsledku — OPRAVENO.** Nový zámek: číslo jen v jednom z výsledků
  (vypuštěné, přidané) a objekt / pole s číslem proti čemukoli jinému (`null`, text, `true`; revize R3)
  je rozdíl → razítko „nesouhlasi“ a varování po uložení.
  Tolerance P6 (jiná verze stránky) platí jen pro texty, příznaky a klíče bez čísel. **Od RJ (J. V.
  22. 11. 2026, #704 (2)) server nový zámek s „nesouhlasi“ ODMÍTNE (409, viz oddíl RJ níž)**; zámek
  uložený dřív (nebo obnovený ze souboru) razítko nese dál, controlling a dokumenty čtou zmrazený výsledek.
- **B233 — počítadla pokusů o přihlášení při souběhu — OPRAVENO V INSTANCI.** Čtení–změna–zápis počítadel
  (e-mail i adresa) běží ve výhradním úseku nad klíčem (`vyhradne`, vzor B158). *Mez:* Netlify Blobs
  8.2.0 nemá podmíněný zápis — dvě různé instance funkce se navzájem nevidí, souběh mezi nimi může
  zápis ztratit (zbytek B4/B158; úplná oprava = novější `@netlify/blobs` s `onlyIfMatch`). **Přijato jako
  vědomá mez** (rozhodnutí J. V. 22. 11. 2026, #703 uzavřeno bez změny kódu): souběh dvou instancí pod
  náporem dovolí nejvýš jednotky pokusů navíc nad limit; povýšení Blobs se zadá samostatně, až bude důvod.
- **B234 — karta zákazníka — OPRAVENO.** Kartu ZALOŽÍ kdokoli přihlášený, MĚNÍ jen její autor
  a administrátor (`zakaznikSmiMenit`). Úprava od jiného se uloží jako **návrh změny** na kartě
  (`navrhy`, nejvýš 20; drží je server, klient je nepřepíše ani nesmaže); převezme / zamítne ho autor
  nebo administrátor (`akce: navrhPrijmout | navrhZamitnout`, jinak 403). Každá změna karty uloží
  předchozí verzi do **historie** `zakaznici/h/<klíč>` (nejvýš 50; čte každý přihlášený jako kartu;
  záloha celé úložiště, obnova touž očistou; smazání karty smaže i historii — revize R5). *Revize
  R6, R7 (#705) — opraveno v dávce NN:* dvojče karty pod jiným klíčem (shodné IČO, nebo shodný název
  u karty bez IČO) cizí osoba nezaloží (409); návrhy a historie se zapisují ve výhradním úseku nad klíčem
  karty (jen v instanci, jako B158). *Mez:* karta bez autora (data před B29) mění jen
  administrátor; mazání dál jen administrátor; strop počtu karet (2 000) a pole `zalozen` (B244) viz oddíl NN.
- **B235 / B236 — zápis do Pipedrive — OPRAVENO, ZÁPIS VYPNUTÝ.** Jednotný vypínač dřív neexistoval
  (zrušení vazby a odkaz z webhooku šly ven s pouhým tokenem). Teď `pdZavolej` — jediné místo, kde se
  sahá na síť — odmítne každé volání jiné než GET do skutečného Pipedrive bez proměnné Netlify
  **`PIPEDRIVE_ZAPIS` = „ano“** (503, žádný požadavek); výchozí stav = vypnuto (J. V. 21. 11. 2026:
  do opravy vypnuto; zapnout smí jen J. V., #704 (1)). Simulátor (#536) ven nejde, vypínač ho nehlídá.
  Statická pojistka v testu: každé zápisové volání jde přes `pdZavolej`. Před prvním zápisem poznámky
  do dealu (B235) a před přepojením organizace akcí `vitez` (B236) server ověří, že **deal patří
  zakázce** (`lib/pd_overeni.mjs`): živá vazba z webhooku, pole „Odkaz na kalkulaci“ míří na zakázku,
  nebo číslo nabídky v dealu (pole CN, jinak z názvu) sedí s číslem, ze kterého je **klíč souboru**
  zakázky (číslo OCK, jinak PROJ — revize R4: číslo PROJ vedle čísla OCK autor volně přepisuje; pravidlo
  webhooku `pdWebhookCisloSedi`, obě čísla neprázdná) — jinak stav „neovereno“ a nic se nezapíše. Strop prvních
  zápisů poznámek do nového dealu **na uživatele** 30/h (vedle 20/h na deal). *Mez:* poznámka, kterou
  server do téhož dealu už zapsal, se dál upravuje bez nového ověření. **Změněno v RJ (J. V. 22. 11.
  2026, oddíl RJ níž):** pravidlo „číslo nabídky v dealu“ zrušeno (#704 (7)), druhá zakázka na témž
  dealu zapisuje, má-li vlastní vazbu (#704 (6)), oprava firmy vazbu ověřuje (#704 (4)).
- **Nulová ruční cena (mez B195) — UPRAVENO (text meze).** Viz oddíl RC #561 výš: nula jen se zdrojem,
  bez zdroje jen administrátor. **J. V. 22. 11. 2026 (#704 (5)):** jako zdroj stačí jeden znak (minimální
  délka ani číslo nabídky dodavatele se nevyžaduje) — vědomě přijatá mez, kód beze změny.

## RJ — zapracování rozhodnutí J. V. z 22. 11. 2026 (dávka RJ, v22.11.7)

Rozhodnutí v `podklady/ROZHODNUTI_LOG.md`, roadmapa #704, #710, #714, #715. Testy
`netlify/test_rj_rozhodnuti.mjs`, `netlify/test_bz_pipedrive.mjs`, `netlify/test_vsd_pd_poznamka.mjs`,
`netlify/test_pripominky.mjs`, `src/test_665_vypracoval.js`; mutace [RJ].

- **B232 (doplněk) — nový zámek „nesouhlasi“ se ODMÍTÁ.** Nový zámek, jehož zmrazený výsledek přísně
  nesouhlasí s výpočtem serveru, server neuloží: 409, `kod: 'zamekNesouhlasi'`, hláška
  `zamekNesouhlasiText` (jádro `src/zamek.js`: počet rozdílů, verze klienta a serveru, rada obnovit
  stránku Ctrl+F5, otevřít zakázku znovu a vytisknout znovu; dokument z prvního tisku neposílat). Klient
  ukáže vlastní dialog (`onlineZamekNesouhlasiDialog`), automatické ukládání ho neopakuje. Tolerance P6
  (poctivý výsledek s textem / příznakem / klíčem bez čísla navíc = „shoda“) a stav „chyba“ (server
  nepřepočítal → jen varování) beze změny. *Mez:* obnova (otisk i soubor) zámek s „nesouhlasi“ dál
  zapíše a ohlásí v náhledu (data zálohy jsou doklad); nesouhlas při dotisku (zámek už uložený) se
  nepočítá znovu.
- **B232 / #665 (doplněk) — podpis původního zpracovatele v dotisku.** Při prvním přijetí zámku server
  zkopíruje sken podpisu PŘIHLÁŠENÉHO (z úložiště `podpisy`, ne od klienta) pod klíč `zamek/<otisk>`
  (32 hex SHA-256 obrázku) a do snímku `zamek.zpracovatel` zapíše jen `podpisOtisk` (drží ho
  `uloZamekRazitkaDrz`, klient ho nepodvrhne). Kopie se nemění ani nemaže — výměna nebo odebrání podpisu
  v účtu odeslanou nabídku nezmění; jde se zálohou a obnovou (jen ze serverového otisku, B27,
  `podpisZkontroluj`). Vydá ji jen `GET /api/zakazky?soubor=…&podpisZamku=<varianta>` — kdo smí číst
  zakázku, dostane podpis jejího zamčeného zpracovatele; server ověří, že obsah kopie sedí s otiskem.
  *Mez (vědomá):* sken podpisu smazaného účtu zůstává u jeho odeslaných nabídek (doklad toho, co
  zákazník dostal); každý přihlášený, kdo zakázku otevře, si sken stáhne (v tisku ho vidí tak jako tak).
- **B235 / B236 (změna) — vazba dealu jen z webhooku nebo z odkazu.** `lib/pd_overeni.mjs` uznává jen
  živou vazbu z webhooku na tento deal a pole „Odkaz na kalkulaci“ v dealu mířící na tuto zakázku.
  Pravidlo 3 (číslo nabídky v poli CN / v názvu dealu) **zrušeno** (#704 (7)): číslo nabídky si volí autor
  zakázky, novou zakázkou s číslem cizího dealu šlo psát do cizího dealu (PoC revize BZ 2. kola — teď
  regresní test „neovereno“). Druhá zakázka na témž dealu (jiné číslo) poznámku zapíše jako dřív (N3),
  má-li sama platnou vazbu (#704 (6)). *Mez:* dokud CRM nevyplní odkaz na kalkulaci ani nepošle webhook,
  zakázka s ručně zadaným dealem do Pipedrive nepíše (stav „neovereno“, varování, uložení projde).
  **Revize RJ N1 (v22.11.9):** vazba z webhooku dokládá zápis jen ve stavu „potvrzeno“, nebo „webhook“
  u zakázky založené webhookem (`pdVazbaDokladaZapis`); nepotvrzená „ceka“ na týž deal zápis zastaví i s odkazem
  v dealu (odkaz zapsal webhook sám); webhook dá „webhook“ jen kalkulaci, kterou zakládá (existující s ručně
  zadaným dealem = „ceka“). **Revize RJ R2:** deal odmítnutý u zakázky (`pdDealyOdmitnute`) nebo s vazbou
  „zruseno“ odkaz v dealu nedoloží (`PD_DEAL_ZRUSENO`) — mazání odkazu při zrušení vazby může selhat (chyba,
  časová mez 2,5 s, strop 20/h; zrušení se přesto dokončí) a odkaz od webhooku by po novém připojení dealu
  pustil zápis. *Mez R1 — VYŘEŠENO v RA #723 (J. V. 23. 11. 2026: potvrzuje jen administrátor):* „V pořádku“ smí stisknout kdokoli
  s přístupem k zakázce, i její autor (i cizí obchodník) — potvrzení vazby obchodníkem, který deal připojil
  sám, zápis pustí. **Návrh revize:** u kalkulace existující před webhookem (vazba „ceka“) nesmí potvrdit její
  autor — jen administrátor nebo jiný uživatel; případně potvrzení dokládat z CRM (např. pole v dealu).
  Vypínač `PIPEDRIVE_ZAPIS` dál VYPNUTÝ — zapíná jen J. V. (#704 (1)). S vypnutým zápisem poznámka dealu
  vrací stav „bez“ a varování `PD_ZAPIS_VYPNUTY` (jen má-li co psát a uživatel právo; nic se neodešle ani nečerpá).
- **B209 (doplněk) — oprava firmy ověřuje vazbu dealu.** `POST /api/pd/organizace` `akce: nahled | zapis`
  nejdřív `pdDealPatriZakazce` (totéž pravidlo jako poznámky a vítěz) — jinak 409, `stav: 'neovereno'`,
  do Pipedrive nic (#704 (4)).
- **B257 (doplněk) — klíč koordinace a uzavřené připomínky.** Připomínku, kterou uzavřel SPRÁVCE (stav
  hotovo / zamítnuto / duplicitní; kdo uzavřel = vstup do stavu v průběhu, bez průběhu = správce), klíč
  koordinace nevrátí do fronty ani nepřepíše odpověď → 403; číslo roadmapy doplnit smí. Uzavřenou
  koordinací si koordinace otevřít smí (#710 (4)) — jen dokud v témže stavu nepřibyl záznam správce
  (revize RJ N2). #710 (1)–(3) potvrzeno beze změny.

- **B257 (doplněk PP, 25. 11. 2026) — značky na snímku (#781) a zvětšení (#780).** Obchodník smí na snímku
  vyznačit místa (rámeček / kroužek). Značka je **jen vektor** `{tvar, x, y, w, h}` v promilích snímku —
  žádný text, barva ani obrázek. Server (`pripominkaZnackyZkontroluj`, src/pripominky.js) přijme jen seznam
  nejvýš 20 značek, tvar `ramecek` | `kruh`, celá čísla 0–1000, bez polí navíc, šířka i výška ≥ 5 ‰, bez
  přesahu snímku; cokoli jiného → 400 a nic se neuloží (ani číslo připomínky). Značky bez snímku → 400.
  Ukládají se **se snímkem** (`pripominky_snimky/<id>` = `{obrazek, znacky}`), ne do záznamu připomínky →
  stejně jako snímek: čte je jen Administrátor (`?snimek=`), nejdou do zálohy, kopie na Disk ani ke
  koordinaci. Při čtení se uložené značky ověří znovu (poškozený záznam = žádné značky). UI kreslí SVG jen
  z ověřených čísel a tvaru ze seznamu (`pripominkaZnackySvg`), escapovat není co. Limit snímku (700 kB)
  a těla (800 kB) beze změny. Zvětšení snímku je čistě klientské (transform), bez knihoven a bez požadavků
  mimo stránku. Testy `src/test_pp_pripominky.js`, `netlify/test_pp_znacky.mjs`, `overit_pp_pripominky.mjs`,
  mutace [PP] jádra i serveru.

## PR — připomínky z aplikace (dávka PR, 21. 11. 2026) — B257

- **B257 — připomínky z aplikace: klíč koordinace, snímky obrazovky, osobní údaje.**
  *Co to dělá:* `/api/pripominky` (funkce `netlify/functions/pripominky.mjs`, logika `src/pripominky.js`).
  Odesílá jen přihlášený s rolí povolenou v nastavení a jen při zapnuté funkci (výchozí VYPNUTO → 403
  `kod: vypnuto`); autor, čas, zdroj (ostrý / test podle `PROSTREDI`), stav `nova` a číslo `P-…` píše
  server, ne klient. Vstup projde očistou (`pripominkaNova`: známá pole, ořez, řídicí znaky pryč, kontext
  ≤ 8 kB, text 10–4000 znaků), tělo nad 800 kB → 413, nejvýš `limitDen` připomínek za den na účet
  (výchozí 20, strop 200; → 429). HTML se nikde neukládá „hotové“ — escapuje až UI (`esc`/`escJs`,
  hlídá `test_escape.js`); XSS v textu ověřuje `overit_pripominky.mjs` u správce i u autora.
  *Snímek obrazovky:* bez knihoven (CSP `script-src 'self' 'unsafe-inline'` nepustí žádné CDN a aplikace je
  jeden soubor): klient serializuje viditelnou část DOM do
  SVG `<foreignObject>`, vykreslí do `<canvas>` a pošle **JPEG** (šířka ≤ 1280 px, ≤ 700 kB). Server
  přijme jen `data:image/jpeg|png;base64` (žádné SVG — umí nést skript —, žádný odkaz). Hesla se do
  snímku neberou (pole `password` vyprázdněna), soubory a skripty se odstraní. Když prohlížeč vykreslení
  odmítne nebo trvá přes 4 s, připomínka odejde bez snímku; strukturovaný kontext (obrazovka, zakázka,
  označené místo, verze, prohlížeč; hodnota pole jen u označeného necenového pole) jde vždy.
  Snímek **může nést ceny a osobní údaje** (je to interní nástroj, ceny se nemažou) — proto: leží zvlášť
  v úložišti `pripominky_snimky`, čte ho **jen Administrátor** (`?snimek=` ostatním 403), **nejde do
  zálohy ani do kopie na Disk**, nikdy ke koordinaci. Snímky v repozitáři jen ze smyšlených dat.
  *Kdo co vidí:* autor jen svoje připomínky a jen stav, odpověď a průběh (`pripominkaProAutora`, bez
  kontextu, roadmapy a příznaků správce); správce vše. Stav mění jen správce (PATCH) — autor smí jen
  označit SVÉ nové odpovědi jako přečtené. Odložení a zamítnutí bez zdůvodnění server odmítne (400),
  autor ho vidí vždy (rozhodnutí J. V.).
  *Klíč koordinace:* vydává jen Administrátor s vlastním heslem (B77, `potvrdHesloSpravce`), klíč
  `kngpr_` + 256 bitů náhody se vrátí **jednou**, server drží jen SHA-256 v `program/pripominky_klic`
  (mimo zálohu — po obnově se vydá nový; ze zálohy se klíč nikdy neobnovuje). Klíč platí **jen** na
  `GET /api/pripominky?pro=koordinace&od=<ISO>[&stav=…]` a `PATCH` stavu, v hlavičce
  `Authorization: Bearer`; v adrese → 400, spolu s cookie relace → 400, jinde neplatí (žádná jiná funkce
  ho nezná; `test_pripominky.mjs` ověřuje `/api/zakazky` → 401). Čte jen připomínky, které správce pustil
  do fronty (stav ≠ `nova`), a dostane jen číslo, typ, text, stav, roadmapu, odpověď, obrazovku, označené
  místo a verzi — **ne autora, zakázku, hodnoty polí ani snímek** (`pripominkaProKoordinaci`). Mění jen
  stav (fronta/řeší se/test/hotovo/odloženo/zamítnuto), odpověď a číslo roadmapy, nikdy u nové
  připomínky. Porovnání v konstantním čase (`tajneShodne`). Cesta klíče se volí jen podle schématu `Bearer`
  nebo `?pro=koordinace` — hlavička `Authorization: Basic` (heslo webu, proxy) jde běžnou cestou relace
  (revize N3, 22. 11. 2026). **Označené místo** jde ke koordinaci jen jako popisek ze ŠTÍTKU pole (label,
  placeholder; klient ho značí `zdroj: 'stitek'`) a jen bez číslic a zavináče; title a aria-label (mohou
  nést jméno zákazníka bez číslic — tlačítka víc zákazníků), text ze stránky (obsah prvku, první buňka
  řádku — může nést cenu nebo jméno zákazníka) ani nadpis okna ke koordinaci nejdou, jen obrazovka
  a strukturální selektor bez `#id` (`pripominkaMistoProKoordinaci`, `pripominkaSelektorProKoordinaci`;
  revize N1, zbytek dávka NN). Zneužití: špatný klíč se počítá na adresu
  (10 za 15 min → 429), správný klíč nejvýš 300 požadavků za hodinu (→ 429); obojí jde do záznamu
  `pripominky_limit/klic_zaznam` (čas, událost, klíč počítadla adresy — bez obsahu, bez klíče), který
  vidí správce v Nastavení. Zrušení klíče okamžitě zastaví čtení.
  *Stav v prohlížeči:* odhlášení i nové přihlášení vynuluje celý stav připomínek (rozepsaný text, náhled
  snímku, seznam a snímky správce, záznam klíče); nově vydaný klíč se ukazuje jen dokud správce neopustí
  záložku Připomínky (revize N2). Snímek se pořizuje čerstvý při odeslání (revize N6).
  *Zálohy:* úložiště `pripominky` (záznamy, nastavení, počítadlo) je v nočním otisku, ruční záloze,
  kopii na Disk i obnově (obnova záznam znovu očistí `pripominkaObnovaOciste`, cizí klíče přeskočí);
  `pripominky_snimky` a `pripominky_limit` jsou výjimky (`test_zalohy.mjs` N4).
  *Uchovávání:* vyřízené (hotové, zamítnuté, duplicitní) se mažou po `uchovatDni` (výchozí 365, 0 =
  navždy) při čtení seznamu správcem, nejvýš 50 naráz, i se snímkem.
  *Co to nedělá:* počítadla (limit za den, číslo P-…, špatné klíče, hodinový limit) jsou čtení–změna–zápis
  řazené jen v jedné instanci funkce (`vyhradne`, jako B158) — dvě instance pod náporem mohou limit
  překročit o jednotky a číslo připomínky se pak hledá další volné (kolize se nepřepíše, ale počítadlo může
  přeskočit). E-mail správci aplikace neodesílá (není odesílání e-mailů) — volba se jen uloží, text je
  připravený (`pripominkaEmailText`), do logu jde jen předmět. Text připomínky píše obchodník volně a může
  v něm být cokoli (i jméno zákazníka nebo cena): koordinace ho **nesmí kopírovat do repozitáře ani do
  kokpitu doslova**, jen shrnutí bez cen a osobních údajů. Každý web má vlastní databázi; „zdroj“ filtru
  u správce rozlišuje jen záznamy uložené v tomto webu, obě databáze čte koordinace zvlášť (dvěma klíči).
  Snímek je obraz DOM v prohlížeči autora: obrázky z jiných domén, `<canvas>` a některé styly se v něm
  nemusí vykreslit; je to diagnostika, ne doklad. Počítadla v `pripominky_limit` (`spatne:`, `hodina/`,
  `den/`) plní i anonym; od dávky NN (#711) je uklízí čtení nastavení správcem (starší než 2 dny, nejvýš
  200 naráz) a vydání / zrušení klíče jde do odděleného záznamu `klic_spravce` (nejvýš 50), který anonymní
  pokusy nevytlačí. Do prvního čtení správcem počítadla rostou.

## NN — nízké nálezy auditu 20. 11. 2026 (B237–B256), revize BZ a PR (dávka NN, 22. 11. 2026)

Zpráva auditu `podklady/2026-11-20_BEZPECNOSTNI_AUDIT_v19.11.11.md` (tabulka „Nízká“), roadmapa #702, #703,
#705, #708, #711, #712. Testy `netlify/test_nn_nizke.mjs`, `netlify/test_nn_pipedrive.mjs`,
`netlify/test_nn_poc.mjs` (PoC auditu jako sada), `src/test_nn_nizke.js`, rozšířené `test_pripominky`,
`overit_pripominky.mjs`, `nastroje/test_pre_push.sh`, `nastroje/test_workflow_udaju.sh`; mutace [NN].

- **B237 — razítko verze zakázky — OPRAVENO.** Tělo bez `ocekavaneRazitko` nad existující zakázkou = 409
  (dřív výjimka „starší klient bez pole“). *Mez:* `prepsat: true` (vědomé přepsání po dotazu) zůstává —
  práva nerozšiřuje: zakázku smí uložit každý, kdo ji smí načíst, s razítkem načtené verze. *Revize Fable R5:*
  B237 je tím opravený jen částečně — tělo s `prepsat: true` dál přepíše cizí rozpracovanou zakázku bez
  kolize 409 (zůstává stopa `upravil`); J. V. 23. 11. 2026: vědomé riziko, ponechat (autor ani správce se neomezují).
- **B238 — snímek lhůt PROJ — OPRAVENO.** Snímek `data.kryciProj.lhutyProj` píše server
  (`lhutyProjServerDrz`): neprodaná varianta ho nenese (klientský se zahodí), varianta prodávaná tímto
  uložením dostane platnou tabulku Firmy ze serveru, prodaná dřív — změnu odmítne zámek. *Mez:* obnova ze
  zálohy snímek bere jako doklad (jako B231).
- **B239 — limity zakázky — OPRAVENO ČÁSTEČNĚ.** Nejvýš 50 variant, název varianty 300 znaků;
  `/api/vypocet` strop těla 1 MB, hloubka, tvar a strop variant. *Mez:* neznámé klíče a dlouhé texty
  uvnitř zakázky se dál ukládají do stropu velikosti 4 MB (`ZAKAZKA_MAX_B`) — strop velikosti je pojistka
  proti zahlcení; seznam povolených klíčů by rozbil migrace starších zakázek. *Mez (revize Fable R4):*
  stropy platí i pro obnovu ze zálohy — zakázka s víc než 50 variantami nebo delším názvem varianty se při
  obnově přeskočí s důvodem (dnešní zakázky stropů zdaleka nedosahují).
- **B240 — akce správce nad starým účtem — OPRAVENO.** Viz oprava popisu B156. *Mez:* mezi instancemi
  funkce jen druhé čtení (B158).
- **B241 — hádání hesla z více adres, síla hesla — MEZ (J. V. 23. 11. 2026: odloženo, #725).** Počítadlo e-mailu
  správné heslo nikdy neblokuje (jinak by útočník zamkl kohokoli); strop je jen na adresu (IPv6 po /64)
  a brzda. Útočník s mnoha adresami tak hádá bez stropu; síla hesla = jen délka 8. J. V. 23. 11. 2026: zatím
  nechat; úkol do budoucna #725 (síla hesla, případně druhý faktor pro administrátora).
- **B242 — adresa klienta mimo Netlify — MEZ.** Bez `x-nf-client-connection-ip` se bere první položka
  `X-Forwarded-For`, bez obou se limit adresy nevede. Na Netlify hlavičku nastavuje platforma a klient ji
  nepodvrhne; dopad jen při nasazení mimo Netlify (`server/` je nenasazovaná kostra, B262).
- **B243 — objekt místo textu — OPRAVENO.** Karta zákazníka s objektem v poli = 400; očista karty
  (`_txt`) a počty analytiky (`analytikaCislo`) objekt nezhroutí.
- **B244 — číselník zákazníků — OPRAVENO.** Nejvýš 2 000 karet; `zalozen` nové karty píše server, očista
  ho drží na 40 znacích. *Mez:* starší karty s dlouhým `zalozen` a jejich historie zůstávají, dokud se
  karta neupraví; seznam se dál čte kartu po kartě (karet jsou desítky).
- **B245 — PIPEDRIVE_DOMENA — OPRAVENO (SEC-M14).** Doména = jedno jméno subdomény; jinak chyba 500
  a žádné síťové volání.
- **B246 — časový limit Pipedrive — OPRAVENO.** Výchozí limit každého volání 8 s (504, bez opakování).
- **B247–B251 — šablony Word a jejich uložení — OPRAVENO.** Kontrola obsahu šablony (`src/sablona_obsah.js`,
  prohlížeč, generátor i server): vnější hypertextový odkaz jen na absolutní http(s):// nebo mailto: (B247);
  pole HYPERLINK smí cíl jen http(s):// / mailto:, odkaz na záložku (`\l`) smí (B247); Id vnějšího odkazu
  smí použít jen prvek odkazu (hyperlink, hlinkClick, hlinkHover, hlinkMouseOver), ne `a:blip r:link/r:embed`
  ani `v:imagedata` (B248); symbol `{{…}}` v kódu pole (instrText, fldSimple) šablonu odmítne (B249). Server:
  data šablony jen v kanonickém base64 (B250); název ≤ 255 znaků, poznámka ≤ 2000, bez řídicích znaků (B251).
  Testy `src/test_nn_sablony.js`, `netlify/test_sablony.mjs`, mutace [NN] 10 + 8. *Meze:* vztah hyperlink
  bez TargetMode External s relativním cílem projde (Word ho bere jako část balíčku); B248 hledá Id jen
  v atributech s prefixem; chování Wordu u B248 dál neověřeno. Obnova ze zálohy kanonický base64 ani strop
  názvu / poznámky nehlídá (obsah šablony ano) — obnovu dělá administrátor. Firemní šablony na serveru proti
  nové kontrole neověřeny: šablonu, která by kontrolou neprošla, generátor odmítne (bezpečný směr) —
  ověřit `src/test_sablona_obsah.js` s `KNG_PODKLADY` před nasazením.
- **PR-T1 — obsah okna Nastavení po odhlášení — OPRAVENO** (zkouška na testu v22.11.5). Odhlášení i nové
  přihlášení okno Nastavení zavře a vyprázdní (`nastaveniVyprazdni`) — záložka Připomínky s e-maily autorů
  a snímkem dřív zůstala ve skrytém DOM pro další účet v témže okně. *Mez:* stav v paměti JS (např.
  `ANL.prehled`) se nemaže; zobrazí se jen v záložkách, které nový účet smí otevřít.
- **B252–B254 — kontrola údajů — OPRAVENO.** Workflow srovnává novou větev nebo tag jen s `origin/main`
  a `origin/test` (dvě nové větve se stejnými commity naráz se zkontrolují); `kontrola_udaju.py` čte
  UTF-16, v rozsahu pushe i soubory ze složek dist/, _DB/…, zprávu anotovaného tagu, tajemství serveru
  bez uvozovek nebo s dvojtečkou, adresu Apps Script a heslo v adrese; nový řádek `*@doména`
  v povoleném seznamu je v rozsahu pushe nález.
- **B253–B255 — kontrola údajů — MEZE.** (1) Hook pre-push jde obejít i jinak než `--no-verify`:
  `git -c core.hooksPath=… push`, odpojení `core.hooksPath` nebo zápis přes API GitHubu (MCP `push_files`,
  `create_or_update_file`) — žádná z cest hook nespustí; zbývá workflow `kontrola_udaju.yml`, která údaj
  ohlásí až po zveřejnění. (2) Kontrola podle vzorů nepřečte zakódovaný obsah (base64, zip, gz), obrázky,
  PDF, `.pptx`, `.xlsm`, `.odt` ani části Office mimo výčet `ZIP_XML`. (3) Hook i workflow pouštějí
  `kontrola_udaju.py` a `povolene_kontakty.txt` z téhož pushe — přidání přesné adresy nebo úprava skriptu
  se hlídá jen revizí koordinace. (4) Nová větev nad starou historií s dříve přijatými výskyty může dát
  falešně červený běh (bezpečný směr). (5) Zprávu anotovaného tagu workflow přečte, jen když checkout
  zachová objekt tagu; hlavní vrstvou je hook, tagy jsou podle pravidel jednoduché. (6) Workflow běží
  jen pro tagy `v*` (B275).
- **B256 — escapování čísel ze serveru — OPRAVENO.** Analytika, náhled obnovy, mapa polí CRM a nanečisto
  vkládají počty přes `esc()` (druhá vrstva; server text do čísel nepouští).
- **#705 — karta zákazníka (revize BZ R6, R7) — OPRAVENO.** Viz B234. *Mez (revize Fable R3):* dvojče se
  u karty bez IČO pozná jen podle shody názvu (klíč z názvu bez diakritiky). Jiná firma stejného jména bez IČO
  tak dostane 409 („karta už existuje“) — cesta ven: doplnit IČO, nebo kartu založí autor původní karty či
  správce. Firma s jiným IČO dvojče není. Hláška jmenuje autora jménem z účtu, ne e-mailem (P7).
- **B238 doplněk (revize Fable R2) — MEZ:** zámek a Prodáno jedním uložením BEZ snímku lhůt projde (200)
  a prodaná varianta pak termíny počítá z aktuální tabulky Firmy (stav před D8). Odmítnout to nejde:
  skutečný klient snímek v cestě „Prodáno po neuloženém tisku klonu“ neposílá (`overit_klon_tisk` #555)
  a server ho doplnit nemůže — rozbil by snímek zámku spočítaný klientem. Podvržený (nesedící) snímek
  u nového zámku se odmítne 409. Úplná oprava = klient pošle snímek vždy (#722); J. V. 23. 11. 2026: neřešit, mez.
- **#711 — počítadla klíče koordinace — OPRAVENO.** Viz B257.
- **#712 — připomínky při VYP — OPRAVENO.** Přihlášení a `/api/ja` nesou `pripominky {zapnuto,
  smiOdesilat}`; při vypnuté funkci klient nic nenačítá a tlačítko do stránky nevkládá.
- **Zbytek N1 (PR) — OPRAVENO.** Viz B257 (jen štítek pole, strukturální selektor).
- **#703 — B233 zbytek — PŘIJATO JAKO MEZ** (J. V. 22. 11. 2026). Viz B233.

## SA — kontrola šablon Word B270–B272 (dávka SA, 23. 11. 2026, v23.11.6)

Zpráva auditu `podklady/2026-11-20_BEZPECNOSTNI_AUDIT_v19.11.11.md`, PoC `podklady/audit_2026-11-20/poc_DO_sablona_server.mjs`
(C5–C7, C12 → ODOLNÉ), roadmapa #719–#721. Test `src/test_sa_sablony.js`, mutace [SA] 10. Jen administrátor (zveřejnění šablony).

- **B270 — názvy položek ZIPu — OPRAVENO.** Kontrola obsahu šablony (`sablonaNazevVada`, prohlížeč, generátor i server)
  odmítne položku s `..` / `.` v cestě, absolutní cestou (`/x`, `C:x`), zpětným lomítkem nebo řídicím znakem — i zakódovanou
  (`%2e%2e`) — a dvě položky téhož jména (bez ohledu na velikost písmen a `%xx`; dvojí `word/document.xml`). *Mez:* prázdný
  segment (`word//x.xml`) projde — Word i zip ho berou jako běžný název uvnitř balíčku. *Revize SA R4/R5/R7 (opraveno):*
  `%xx` se dekóduje po bězích (neplatné `%` nevypne kontrolu), odmítne se segment jen z teček a mezer (`.. `,
  `..%20`), prázdný úsek `//` (kromě koncového lomítka složky), dvojtečka kdekoli a U+FFFD; duplicita se porovnává
  po sloučení lomítek, ořezu koncových teček a mezer a NFC. *Mez (revize R6, vrstva ZIP):* `zipPrecti` čte tolik
  položek, kolik říká počet v koncovém záznamu, a jméno v lokální hlavičce neporovnává — položku skrytou menším
  počtem kontrola nevidí; generátor ZIP zapisuje znovu z toho, co kontrola viděla (zákazník ji nedostane), týká se
  jen surové šablony v úložišti. Návrh do roadmapy.
- **B271 — pole s údaji počítače — OPRAVENO.** `FILENAME` (i `\p`), `USERNAME` a `AUTHOR` jsou mezi zakázanými poli
  (`SABLONA_POLE_ZAKAZANA`). **Revize SA R3 — OPRAVENO (rozhodnutí J. V. 24. 11. 2026, #751):** zakázaná jsou
  i rovnocenná pole `USERINITIALS`, `USERADDRESS`, `LASTSAVEDBY`, `TEMPLATE` (i `\p` — cesta k Normal.dotm v profilu
  uživatele), `INFO` a `DOCPROPERTY` (vlastnosti dokumentu — autor, firma, správce, název souboru; `INFO Author` dřív
  obešlo zákaz `AUTHOR`). Platí při nahrání šablony (server, průvodce) i při vyplňování nabídky
  (`docxObsahZkontroluj`), ve `fldSimple`, ve složeném poli i s kódem rozděleným do více běhů, bez ohledu na velikost
  písmen, uvozovky a přepínače; hláška „pole <TYP> (část)“. Kolo 54 ověřilo 31 firemních šablon test + main — mají
  jen pole `PAGE`. Test `src/test_sa_sablony.js`, mutace jádra [R3] 6. *Mez:* zakázán je celý typ `INFO`
  a `DOCPROPERTY`, ne jen argumenty s údaji osob — šablona s vlastností „Název“ z `DOCPROPERTY` neprojde (bezpečný
  směr; firemní šablony je nemají). Typ pole dodaný vnořeným polem se odmítá dál obecně (B115).
  Jméno autora nese i `docProps/core.xml` (`dc:creator`, `cp:lastModifiedBy`)
  a generátor ho kopíruje do každé nabídky — návrh do roadmapy.
- **B272 — strop jedné XML části — OPRAVENO.** `SABLONA_XML_CAST_MAX` = 8 MB: `zipPrecti(u8, { xmlCastMax })` zastaví
  rozbalení položky `.xml` / `.rels` nad strop hned (PoC C12: 60 MB část ~0,1 s místo ~1 s na serveru) a kontrola nad
  rozbalenými položkami odmítne i XML obsah nad strop bez přípony (generátor v prohlížeči). Firemní šablony mají zabalené
  ~1,4 MB i s obrázky; XML části v nich jsou v řádu stovek kB. *Mez:* strop neověřen na firemních šablonách
  (`KNG_PODKLADY` v sezení nebyl) — šablonu nad stropem server i generátor odmítnou (bezpečný směr); ověřit
  `src/test_sablona_obsah.js` s `KNG_PODKLADY` před nasazením. Kvadratické výrazy uvnitř 8 MB dál viz SEC-M17;
  ceníky v Excelu a obrázky strop části nemají (celkový strop rozbalení 64 MB beze změny). *Revize SA R1/R2
  (opraveno):* „je XML" se rozhoduje jednou z bajtů (přípona `.xml`/`.rels`, nebo první bajt `<` po BOM, bílých
  znacích a nulách) pro strop i rozbor; ne-XML část se nedekóduje vůbec, UTF-16 čte TextDecoder. XML obsah v části
  bez přípony `.xml` se rozbalí až do celkového stropu 64 MB a odmítne se po rozbalení (strop při rozbalení jen
  podle přípony). Legitimně narazí jen SVG obrázek nad 8 MB.

## RA — rozhodnutí J. V. 23. 11. 2026 (#723, #724, #726, log webhooku)

Větev `claude/ra-rozhodnuti` nad integrací `133a8f5`. Testy `netlify/test_k40c_webhook.mjs`,
`netlify/test_ra_rozhodnuti.mjs`, `src/test_ra_vazba_ui.js`, `src/test_ra_terminy_proj.js`, mutace [RA].

- **B258 — potvrzení vazby dealu z webhooku („V pořádku“) — OPRAVENO (#723).** Vazbu ve stavu „ceka“
  potvrzuje jen **administrátor** (`pdVazbaSmiPotvrdit` v `lib/pd_vazba.mjs`, role z relace); autor zakázky,
  cizí obchodník i vedoucí dostanou 403 a vazba zůstane „ceka“ (zápis do dealu dál neověřený, RJ N1).
  Klient tlačítko kreslí jen administrátorovi, ostatní vidí „čeká na potvrzení správcem“; „Vazba je chybná“
  a „Zrušit vazbu“ beze změny. Pořadí kontrol: neplatná akce 400 → bez živé vazby / už potvrzená 409 → role 403
  (bez vazby se role nezjišťuje — stejně jako u „Zrušit vazbu“). Uzavírá mez R1 (revize RJ).
  **Rozšířeno 30. 11. 2026 (J. V., `ROZHODNUTI_LOG` „Ruční navázání zakázky na deal“, NAV-A #835):** potvrzuje
  administrátor NEBO vedoucí obchodu (`PD_VAZBA_ROLE_SPRAVCE`); viz B284.
- **B259 — číslo PROJ po zámku a Prodáno — OPRAVENO (#724, BZ-I1).** K odeslané nebo prodané nabídce
  (kterákoli zamčená varianta) server odmítne doplnění, změnu i smazání `projHlavicka.cislo` (403, každá role
  — jako B231 příznaky strany; cesta ven = odemčení správcem nebo nová zakázka řady OVP). Porovnává se text bez
  okrajových mezer, nedopsaná předloha čísla = prázdno, cizí typ (číslo, objekt) jako JSON. Varianta odemčená
  v témže uložení se nepočítá. Klient cestu `ZAK.projHlavicka.cislo` zmrazí (`zamekZakCestaZmrazena`).
  *Mez:* obnova ze zálohy číslo bere jako doklad (jako B231).
- **Log webhooku Pipedrive (RA).** Po kroku 7 jeden řádek `pd_webhook: {dealId, akce, odkazDoDealu,
  varovani}` do logu funkce Netlify. Varování jsou naše texty (bez kontaktů a hodnot polí); text chyby
  Pipedrive (`popisStavu`, pole `error`) se do varování dostat může — zkrácen na 300 znaků, bez řídicích znaků.
  Bez tokenu, klíče webhooku, URL odkazu a obsahu kalkulace (test „v logu není e-mail … URL“).
- **#726 (VZD-N1) — jen upozornění.** Nastavení → Smlouvy / Šablony → Texty nabídky PROJ (Termíny) a karta Lhůty
  PROJ upozorní, když vlastní český text TERMÍNY nemá řádky `dpz+studie` a `dpz-studie`; data ani tisk se nemění.

## CN — číslo nabídky (#727, J. V. 23. 11. 2026)

Větev `claude/cn-cislo-nabidky` nad integrací `8411eb9`. Testy `netlify/test_cn_cislo_nabidky.mjs`,
`src/test_cn_cislo_nabidky.js`, mutace [CN]. Číslo B276 je pracovní (přidělí koordinace).

- **B276 — číslo prodané nabídky — OPRAVENO (#727 bod 5; rozhodnutí J. V. 23. 11. 2026, CN-O2).** Číslo **prodané**
  varianty (celé, i přípona) nezmění nikdo, ani administrátor: server 403 (`zamekCisloProdaneZmena` v `src/zamek.js`, volá
  `lib/zakazka_kontrola.mjs` před B56), klient cestu `ZAK.cislo` zmrazí (`zamekZakCestaZmrazena`). Nové číslo =
  nový záznam bez uložené verze, proto se porovnává s číslem v zámku ukládané prodané varianty (jako B56)
  a s uloženou verzí, existuje-li. Cesta ven = odemknout prodej (vedoucí / administrátor s důvodem), pak platí
  B56 (číslo odeslané nabídky jen administrátor). *Mez:* obnova ze zálohy se přeskakuje (doklad; hlídá ji B56).
  *Mez (revize S2, 23. 11. 2026):* pravidlo čte `zamek.cislo` **z těla požadavku** — nové číslo = nový soubor,
  uloženou verzi server nemá. „Nezmění nikdo“ proto platí pro **uložený** prodaný záznam (ten se nezmění žádnou
  rolí ani `prepsat: true`). Volání API mimo aplikaci umí poslat stav před prodejem s novým číslem, shodným
  `zamek.cislo` a `prodano` → vznikne NOVÝ prodaný záznam pod jiným číslem (razítka z relace, autor = volající).
  Není to eskalace práv — totéž jde legitimně (nová zakázka → odeslat → Prodáno); původní záznam zůstává, stopa =
  autor a razítka nového záznamu. Kopii stavu PO prodeji dnes zastaví jen snímek lhůt (409, CN-N1) — náhoda, ne
  pojistka. *Otázka pro J. V. (CN-O3):* tvrdší pojistka — odmítnout nový záznam, jehož zámek nebo deal Pipedrive
  už nese jiná zakázka — samostatná úloha, neprogramováno.
- **Dotaz na změnu čísla, nabídka hledání a duplicita (#727 body 1–3) jsou jen v prohlížeči.** Volání API mimo
  aplikaci číslo neprodané a neodeslané zakázky změní bez dotazu; cizí zakázku pod stejným číslem dál odmítne
  server (B10, 409 kolize). Stopou je protokol zakázky (B66) a `upravil`.

## PV — zápis prodeje do dealu (#597) a autor = vlastník dealu (#734) (dávka PV, 23. 11. 2026, v23.11.7)

Větev `claude/pv-pipedrive`, revize Fable `podklady/revize/REVIZE_PV.md` (SLOUČIT PO OPRAVÁCH; V1, S1–S4 opraveny).
Testy `netlify/test_pv_597_zapis.mjs`, `netlify/test_pv_734_autor.mjs`, `overit_pv_prodej.mjs`, mutace [PV].
Číslo B277 je pracovní (přidělí koordinace).

- **B277 — okno mezi čtením dealu a zápisem — PŘIJATO (revize PV, mez 3).** `POST /api/pd/prodej` přečte deal
  (`update_time` jde do otisku potvrzeného náhledu) a pak pošle PATCH. Pipedrive podmíněný zápis nemá, takže úprava
  dealu v Pipedrive během té chvíle (pod 3 s) se přepíše posílanými poli. Zúžení: posílají se jen pole, která se
  proti dealu mění; náhled ukazuje „dnes v Pipedrive“; souběh dvou zápisů z aplikace řadí výhradní úsek na deal
  (revize S2 — druhý vidí nový `update_time` → 409). Platí jen v instanci funkce; dvě instance Netlify se nevidí.
- **Texty krycího listu do dealu skládá server (revize V1 — OPRAVENO).** Z požadavku se `strany` nečtou; hodnoty jdou
  z uložené (po Prodáno zmrazené) zakázky, včetně Čísla nabídky = značky vlastníka dealu (#115 B).
- **Chyby Pipedrive do zakázky jen pevnou větou (revize S4 — OPRAVENO).** `v.prodano.pipedrive.duvod` a protokol nesou
  vlastní větu podle stavu (`pdProdejChybaVeta`); surový text Pipedrive jen v odpovědi (`podrobnost`) tomu, kdo zapisoval.
- *O1 rozhodnuto J. V. 24. 11. 2026: ano. O2 rozhodnuto J. V. 24. 11. 2026: varianta a — právo `crm.pipedrive` zůstává, popisek přejmenován (#742).* *Otázka pro J. V.:* O1 — vlastník dealu jako autor kalkulace z webhooku má práva autora (zrušit vazbu, změnit deal,
  opravit firmu; dřív u webhookové kalkulace jen administrátor); O2 — zápis prodeje hlídá právo `crm.pipedrive`
  („Pipedrive: čtení a zápis do vlastních obchodních případů“) + autor / kdo prodal / vedoucí / administrátor. Kód je zatím podle
  doporučení revize (O1 ano, O2 zatím stačí).

## DT — datum cenové nabídky = den tisku (#745, #746, dávka DT, 24. 11. 2026)

Větev `claude/dt-datum-tisku` nad `0fd6410`. Testy `src/test_dt_datum_tisku.js`, `netlify/test_dt_datum_tisku.mjs`,
mutace [DT]. Číslo B278 je pracovní (přidělí koordinace).

- **`zamek.datumNabidky`** (den na papíře odeslané nabídky) je **mimo klíč zámku** (`uloZamekKlic`) — cenu, číslo,
  otisk ani kontrolu shody (B59, B232) nemění. U uloženého zámku ho drží server (`uloZamekRazitkaDrz`: nepřepíše,
  nesmaže, nedopíše starému zámku). Nový zámek: server přijme jen platný den ≤ den `kdy` v Praze a nejvýš 7 dní před
  ním, jinak dosadí den `kdy`; obnova (otisk i soubor) datum mimo mez zahodí (dotisk pak tiskne datum založení).
- **B278 — mez data nabídky se měří od `zamek.kdy`, které určuje prohlížeč — VĚDOMÁ MEZ (rozhodnutí J. V.
  24. 11. 2026, revize DT N5: ponechat).** `kdy` smí být až 400 dní staré (tisk bez sítě, `zamekKdyProblem`), takže
  upravený klient s právem odeslat nabídku může nový zámek opatřit datem nabídky až ~407 dní zpět (do budoucnosti
  ne). Není to zhoršení proti stavu před DT: dřív nabídka tiskla `v.datum`, které klient psal bez jakékoli meze.
  Přísnější varianta (datum nejvýš N dní před časem přijetí serverem, `prijato`) by zpřísnila i tisk bez sítě —
  neprogramováno. Stopa: `zamek.prijato` (čas přijetí serverem) a `kdo` zámku.
## K54-N1 — smazaná kalkulace se uložením nevzkřísí (#750, rychlá cesta, 24. 11. 2026)

Větev `claude/rychla-K54-N1`, revize Fable `podklady/revize/REVIZE_K54N1.md` (větev `claude/revize-k54n1`; SLOUČIT
PO OPRAVÁCH — N1, N2, N3 (rozhodnutí J. V.), N5–N8 opraveny, N4 zapsáno sem). Testy `netlify/test_k54n1_smazana.mjs`,
`src/test_k54n1_smazani_ui.js`, mutace [K54N1].

- **Pojistka serveru chrání přímé uložení z okna, které kalkulaci načetlo.** `POST /api/zakazky` odmítne 409 `smazana`
  tělo s razítkem a `ocekavanySoubor` = cílové jméno, pod nímž nic neleží. Okno, které mazalo, kalkulaci zavře
  a zahodí kroky Zpět/Znovu i zálohu smazané v prohlížeči (N1/N2); okno, které dostalo 409, další uložení neposílá (N5).
- **PŘIJATO (revize N4) — vědomé kroky starou kopii založit umí.** Přečíslování v okně se smazanou kalkulací (druhá
  karta, kolega) ji uloží pod novým číslem i s `pdDealId`; import souboru JSON, duplikát a klon ji uloží jako novou
  zakázku (jediná cesta, jak smazanou kalkulaci z kopie vrátit). Kalkulace bez razítka (před B10), správcovská oprava
  přípon a ukázková data (těla bez `ocekavanySoubor`) beze změny. Souběh DELETE × POST ve dvou instancích funkce —
  známá mez Blobs bez podmíněného zápisu (viz K7-S1). Robustní varianta (náhrobek smazané kalkulace / totožnost
  záznamu) mění formát dat a zavřela by i záchranu importem — rozhodnutí J. V., samostatná položka roadmapy.
- **OPRAVENO (revize N3, J. V. 24. 11. 2026; dorevize D1/D2):** čerstvou kalkulaci z webhooku (`pdCerstva` na
  serveru) uloží jen okno s toutéž kalkulací — totožnost nese čas založení vazby `pdVazbaWebhook.kdy` (webhook ho při
  aktualizaci drží, nově založená kalkulace má jiný; razítko verze ne — mění ho aktualizace webhookem i zápis do
  složky). Jiná nebo žádná vazba (stará kopie smazané kalkulace, nová zakázka pod týmž číslem) → 409 `pdCerstvaJina`
  („Kalkulaci mezitím znovu založil Pipedrive …“) i s `prepsat`, bez kolize, takže se „Přepsat serverovou verzi“
  nenabídne. Stejná vazba → běžná cesta včetně kolize B10 s „Načíst znovu / Přepsat“.
- **PŘIJATO (dorevize D3): pojistka N3 je ochrana proti omylu, ne bezpečnostní mez.** Čas vazby je v načtené zakázce
  (kdo smí zakázku načíst, smí ji i uložit — NN B237); úmyslně sestavený požadavek ji obejde. Chrání před starou
  kopií v okně, ne před útočníkem.

## ER — příznak nové kalkulace `kalkVerze` (#757, #758, #761, dávka ER, 24. 11. 2026)

Větev `claude/er-engineering-rezerva`, revize Fable `podklady/revize/REVIZE_ER.md` (větev `claude/revize-er`; SLOUČIT
po opravách N1, N3, N5, N6 a dorevizi D1). Test `src/test_er_nova_kalkulace.js`, mutace jádra [ER].

- **Server odmítne změnu příznaku uložené varianty a šachty** (revize N3, J. V. 24. 11. 2026): `uloTypyProblemy`
  porovná `ock.zadani.kalkVerze` i `ock.dalsi[].zadani.kalkVerze` (šachta podle `id`) s uloženou verzí; jiná hodnota
  → 400 s větou o změně pravidel výpočtu. Platí i pro uloženou ZAMČENOU variantu (dorevize D1: odemčení a změna
  příznaku v jednom uložení neprojdou). Výjimky: obnova ze zálohy (`obnova`) a první uložení čerstvé kalkulace
  z Pipedrive (`pdCerstva` v uložené verzi). Tvar příznaku (jen 2) hlídá server u všech šachet.
- **PŘIJATO (dorevize ER): je to pojistka proti omylu a upravenému klientovi, ne hranice.** Příznak smí nést
  (a tedy nový výpočet dostat) **nová varianta nebo šachta s novým `id`**, **nová zakázka** a **obnova ze souboru
  administrátorem** — tam není uložený stav, se kterým porovnávat. Kdo smí zakázku uložit, smí ji takto založit znovu
  (NN B237); běžné cesty aplikace (klon, duplikát, kopie šachty) příznak jen kopírují. Zamčené (odeslané) nabídky
  chrání zmrazený výsledek zámku.
## ZK — zákazníci ze zakázek podle ARES (#755, dávka ZK, 24. 11. 2026)

Větev `claude/zk-zakaznici-ze-zakazek` nad `c89e872`. Testy `netlify/test_zk_zakaznici_ze_zakazek.mjs`,
`overit_zk_zakaznici.mjs`, matice `test_prava.mjs`, mutace [ZK]. Před sloučením revize Fable.

- **Jen administrátor:** `/api/zakaznici-ze-zakazek` volá `vyzadujRoli(req, 'Administrátor')` pro GET i POST (roli
  určuje účet, ne cookie; původ požadavku hlídá `prihlaseny`). Náhled nese název, sídlo a IČO firem ze všech zakázek —
  proto žádná jiná role, ani pro čtení. Kontakty ani jména souborů zakázek klient nedostane; čtou se až při zápisu.
- **Zápis nevěří klientovi:** karty se zakládají z náhledu uloženého na serveru (`zakaznici_hromadne/zk-navrh`,
  platí 24 h, id musí souhlasit), u každé položky se znovu přečte zakázka a ověří shoda s uloženým subjektem ARES;
  existující karta (klíč IČO, nebo karta bez IČO se stejným názvem) se nepřepíše. Strop `ZAKAZNICI_MAX` platí.
- **ARES:** jen platné IČO (kontrolní číslice), jen IČO bez karty; `aresNacti` (pevná adresa, 3 s, bez přesměrování,
  strop odpovědi). Nejvýš 10 dotazů na volání s pauzou 400 ms, 600 na jedno kolo náhledu („Zkusit znovu“ = další
  kolo, pokračuje zbytkem fronty), 1 500 za den (počítadlo `zk-den`). IČO, které nesedělo, se znovu neptá, dokud se
  nezmění jeho nejnovější zakázka (paměť `zk-nesedi`, nejvýš 30 dní; revize R3).
- **Zápis po kouscích (revize R1):** nejvýš 100 karet nebo 7 s na volání; protokol vzniká prvním voláním a nese
  průběžné počty, takže i přerušený zápis nechá stopu (nejvýš o jeden nedokončený kousek pozadu — karta z něj se při
  opakování pozná podle autora, poznámky a času a započte se jako založená). Propadlý náhled (24 h) se nevydá a smaže
  (R5); rozpracovaný zápis pak zůstane v protokolu jako „přerušen“.
- **Čtení karet (revize R2):** náhled ani zápis karty nečtou — existenci pozná z klíčů úložiště (klíč = IČO, bez
  IČO `n-<název>`); čte se jen karta téhož klíče těsně před zápisem. `GET /api/zakaznici` čte karty souběžně po 16
  (`ctiVsechny`). Skutečnou dobu seznamu po naplnění změří testovací sezení na testu.
- **D3 — změna meze (dorevize, k vědomí koordinace):** strop 600 dotazů platí na jedno KOLO náhledu, ne na celý
  náhled; „Zkusit znovu“ začne další kolo, takže jeden náhled se dá doklikat až do denního stropu 1 500. Denní mez drží.
- **D1 — karta s neplatným IČO a stejným názvem — PŘIJATO (dorevize):** existence se pozná z klíčů; karta, jejíž IČO
  neprojde kontrolní číslicí (překlep, klíč = číslice), se nehledá podle názvu, takže vedle ní vznikne karta z ARES
  (ta je správná). Hledat ji podle názvu by znamenalo číst karty (proti R2). Duplicitu správce smaže ručně.
- **D2 — paměť „nesedí“ nejde ručně obejít:** po opravě firmy v ARES je potřeba zakázku znovu uložit, jinak IČO vyjde
  „nesedí“ (s datem ověření) nejvýš 30 dní. Uvedeno v příručce správce.
- **R6 — novější zakázka mezi náhledem a zápisem — VĚDOMÁ MEZ:** zápis znovu ověří zakázku z náhledu proti subjektu
  ARES z náhledu (nejvýš 24 h starému), ale neověří, že je pořád nejnovější. Uloží-li mezitím někdo novější zakázku
  téže firmy s jiným kontaktem, karta dostane kontakt ze starší. Okno nejvýš 24 h; kontakt jde v kartě opravit (autor
  karty = správce). ARES se při zápisu znovu neptá.
- **Mez (vědomá):** výhradní úsek `vyhradne('zakaznici/hromadne')` a počítadlo dne jsou čtení–změna–zápis bez
  podmíněného zápisu — dvě instance funkce (dva správci naráz) se nevidí: náhled jednoho může přepsat náhled druhého
  (zápis pak skončí 409 a spustí se znovu) a denní strop může přetéct o jedno volání (≤ 10 dotazů). Karty chrání
  `vyhradne('zakaznici/<klíč>')` a kontrola existence těsně před zápisem (mez jako K7-S1).
- **R7 — banka a číslo účtu ze zakázky do karty — PŘIJATO (J. V. 24. 11. 2026: ponechat):** ARES je neověřuje; karta
  je pak předvyplňuje do dalších zakázek. Totéž dělá ruční „Založit z otevřené zakázky“; okruh lidí, kteří údaj vidí,
  se nemění (zakázky i karty čte každý přihlášený); autor karty je správce, obchodník změnu jen navrhne (B234).
- **Výjimka ze zálohy — PŘIJATO (J. V. 24. 11. 2026: ponechat, revize R9):** úložiště `zakaznici_hromadne` (náhled, počítadlo, paměť „nesedí“,
  protokol) se nezálohuje; po obnově zůstane stopa „kdo a kdy“ jen v kartách (autor, čas, poznámka s datem ověření).

## PO — zápis odeslání nabídky do dealu (#116 CRM-17, dávka PO, 24. 11. 2026)

Větev `claude/po-odeslani-pipedrive` nad `7339a9e`. Poradce Fable navrhl postup; revize před sloučením přes koordinaci.
Testy `netlify/test_po_116_odeslani.mjs` (simulátor), `src/test_po_116_ui.js`, `netlify/test_prava.mjs`, mutace [PO].
Čísla B279–B281 jsou pracovní (přidělí koordinace).

- **Stejná brána jako zápis prodeje (#597):** `POST /api/pd/odeslani` — přihlášení, vlastní původ, právo `crm.pipedrive`,
  k tomu autor zakázky / kdo nabídku odeslal (`zamek.zpracovatel.email`, snímek serveru z relace #665) / vedoucí /
  administrátor; deal jen z uložené zakázky a s platnou vazbou (`pd_overeni.mjs`); `PIPEDRIVE_ZAPIS` hlídá zápis
  dřív, než se sáhne na síť; strop pokusů na deal; časové meze; zápis do téhož dealu jeden po druhém (výhradní úsek).
  Pole, hodnotu, fázi a text poznámky skládá server z uložené zakázky; stav dealu (status) se neposílá nikdy.
- **Stav zápisu `zak.pdOdeslani` píše jen server** (`pdOdeslaniDrz`, vzor `pdOrgVitezDrz`): hodnota z prohlížeče se
  při uložení zahodí, obnova ze souboru ji nepřebírá, kopie zakázky (Duplikovat) ji maže.
- **B279 — obsah přiloženého Wordu server neověřuje proti nabídce — ZÚŽENO (revize PO R5, potvrdí J. V. #764).** Soubor
  posílá prohlížeč (Word vzniká v prohlížeči). Server ho rozbalí jako ZIP (`zipPrecti` z docxgen.js, týž čtecí kód
  jako kontrola šablon), vyžaduje `[Content_Types].xml` a `word/document.xml` a nad rozbalenými částmi pustí TUTÉŽ
  kontrolu jako u šablon (`sablonaObsahVadyZipu`, dorevize D1: makra, vložené objekty, ActiveX, vnější
  attachedTemplate, aFChunk, vnější vztahy, kódování UTF-16, %-kódované a duplicitní názvy); velikost nejvýš 4 MB,
  název složí sám (`CN_<číslo>_<datum>.docx`), soubor přijme až po zapsaných údajích dealu (potvrzená tabulka)
  a rozbalí ho až po kontrole práv k zakázce a stropu pokusů (dorevize D3; strop rozbalení B272 sdílený se
  šablonami). Zbývá: oprávněný uživatel s platnou vazbou může k vlastnímu dealu přiložit jiný (čistý) docx do 4 MB —
  zápis jde pod tokenem aplikace, ne pod jeho účtem Pipedrive. Stopa: protokol zakázky. J. V. mez přijal (#764).
- **Komu šel první tisk, říká prohlížeč — PŘIJATO (dorevize D2, třída B279).** Razítko `zamek.tisky[0].zakaznik`
  skládá server (`vzServerRazitka`), ale z id zákazníka, které pošle prohlížeč (bez id = řídící). Upravený prohlížeč
  tak může tisk pro dalšího zákazníka vydávat za tisk řídícímu a zastavení R4 obejít. Dosah: jen vlastní deal
  oprávněného uživatele a jeho vlastní záznam o tisku; id řídícího je stálé (`zak.vzRidici.id`), výměna řídícího
  stará razítka nepřepíše. Bez opravy.
- **B280 — přiložení souboru není idempotentní na straně Pipedrive — ZÚŽENO (revize PO R2, R9, R11).** Files API nemá
  klíč idempotence. Před KAŽDÝM nahráním se u dealu hledá soubor téhož názvu a velikosti (převezme se), před POST
  se zapíše stav `zahajeno` (bez zápisu se nenahrává — zámek mezitím odemčen). Zbývá: hledá se mezi prvními 100
  soubory dealu; soubor nahraný v jiné instanci funkce souběžně (výhradní úsek platí jen v instanci) — nanejvýš
  dvě kopie téhož Wordu u dealu.
- **Zastavení platí pro zápis i soubor (revize PO R1 — OPRAVENO):** ztracený / smazaný deal, cizí číslo nabídky,
  první tisk pro dalšího zákazníka (R4) → 409 i pro krok „soubor“.
- **Tělo požadavku (revize PO R10 — PŘIJATO):** tělo do 6 MB se přečte a rozparsuje i u náhledu a zápisu, mez 512 kB
  se uplatní až po parsování (jen přihlášení s právem, strop Netlify 6 MB; test 413).
- **B281 — okno mezi čtením dealu a zápisem — PŘIJATO (jako B277).** Otisk náhledu nese `update_time`, PATCH jde jen
  se změněnými poli.

## NAV-A — ruční navázání zakázky na deal (#835 krok A, dávka NAV-A, 30. 11. 2026)

Meze rozhodl J. V. 30. 11. 2026 (`podklady/ROZHODNUTI_LOG.md`, řádek „Ruční navázání zakázky na deal“): navazuje
administrátor i vedoucí obchodu (vedoucí tím i „V pořádku“, B258), vyhraný deal jen administrátor, přepis CN
volitelný (výchozí ano), hlavičku z dealu nedoplňovat. Návrh Fable `podklady/navrhy/NAVRH_NAVAZANI_DEALU.md`,
revize plánu Fable P1–P9 a revize rozdílu S1, N1, N2. Číslo meze B284 potvrdil J. V. 30. 11. 2026.

- **B284 — kdo si zvolí číslo dealu, získá do něj zápis — ZÚŽENO na správce (rozhodnuto J. V. 30. 11.).** Ruční navázání je cesta,
  kterou audit BZ zavíral (B235/B236): navázaný deal pak pustí odeslání, prodej, poznámky i organizaci. Proto:
  · smí jen **administrátor a vedoucí obchodu**, role z relace na serveru (`pdVazbaSmiNavazat`); obchodník ani
    autor zakázky ne. Kdo smí navazovat, smí i potvrdit vazbu z webhooku — „V pořádku“ (#723) teď smí i vedoucí
    obchodu (`pdVazbaSmiPotvrdit`), jinak by ruční cesta byla silnější než potvrzení (R2);
  · vyhraný deal jen administrátor, ztracený a smazaný nikdo; zakázka s jiným dealem nebo živou vazbou ne,
    obsazený deal (rejstřík webhooku deal → jiná zakázka, nebo „Odkaz na kalkulaci“ míří jinam) ne — přepojení
    je krok B; deal u zakázky odmítnutý (zrušená vazba) jen výslovným „Přesto navázat“;
  · dvoukrokově: náhled jen čte (deal, název organizace), potvrzení nese otisk (deal, `update_time`, oba možné
    PATCH, razítko zakázky, odmítnutí) a běží výhradně na deal (týž klíč jako webhook) i na zakázku;
  · do dealu jen **jeden PATCH**: odkaz na kalkulaci, a číslo nabídky (číslo řídící varianty) jen při nesouladu
    a se zaškrtnutím; hlavička zakázky se z dealu nedoplňuje; PATCH jde PŘED zápisem vazby — chyba Pipedrive
    nenechá vazbu bez odkazu v dealu (R4); bez `PIPEDRIVE_ZAPIS = ano` se navázání nepovolí (náhled ano);
  · pád zápisu zakázky PO úspěšném PATCH (P2) vrátí 500 `vazbaNeulozena` s větou „odkaz zapsán, vazbu opakujte“;
    opakování je idempotentní (odkaz míří sem = deal není obsazený, PATCH se podruhé nepošle);
  · po PATCH se deal znovu přečte (P6, R3): vrátí-li automatizace účtu CN nebo odkaz, varování do odpovědi
    a protokolu — vazba platí;
  · navrhované CN (P5): odeslaná řídící varianta = číslo z papíru; jinak základ vedoucí strany (jen PROJ = číslo
    PROJ) + přípona řídící varianty, u víc zákazníků bez písmene (deal vede řídící zákazník);
  · vazba `zdroj: 'rucne'`, `stav: 'potvrzeno'` píše jen server (`pdVazbaNorm`, `pdVazbaDrz`); protokol zakázky
    „ručně navázal“ bez údajů z Pipedrive kromě CN; strop 20 pokusů za hodinu na uživatele, 30 náhledů a 10
    potvrzení na deal; každé volání nejvýš 2,5 s, celý požadavek 8 s.
  **Co nehlídá:** správce, který se v čísle dealu splete a náhled odklikne, naváže cizí deal (náhled ukáže název
  dealu a organizace — IČO organizace proti zakázce se neporovnává); jiná zakázka, která má týž deal jen jako ručně
  zadané číslo obchodního případu (`pdDealId` z Controllingu, bez vazby, bez rejstříku webhooku a bez odkazu v dealu),
  se za obsazení dealu nepočítá — navázání ji nevidí (rejstřík zakázek deal nenese; revize Fable N2);
  autosave mezi PATCH a zápisem vazby se nepřepíše (vazba se nasadí na čerstvou kopii, S1); pád rejstříku
  deal → kalkulace = úspěch s varováním, další pokus ho doplní (N1); souběh ve dvou instancích funkce
  zachytí jen otisk (`update_time` dealu po prvním PATCH), ne výhradní úsek; automatizace účtu Pipedrive po přepisu
  CN (R3) aplikace nevidí — ověřit na dealu TEST. Stopa: protokol zakázky a log funkce (`pd_vazba:` jen číslo dealu).

## NAV-B — přepojení zakázky na jiný deal (#835 krok B, dávka NAV-B/C, 30. 11. 2026)

Meze rozhodl J. V. 30. 11. 2026 (`podklady/ROZHODNUTI_LOG.md`, řádek „Ruční navázání zakázky na deal“): přepojit
odeslanou nabídku smí administrátor i vedoucí obchodu. **Rozhodnuto J. V. 1. 12. 2026: prodanou přepojí
administrátor i vedoucí obchodu** (i po tisku SoD a s odemčeným prodejem; nahrazuje „prodanou jen administrátor“
z 30. 11.). Návrh
`podklady/navrhy/NAV_BC_navrh.md`, revize plánu Fable P1–P9. Čísla mezí B285 (přepojení)
a B286 (odpojení) přidělila koordinace 30. 11. 2026 (rozšíření B284).

- **B285 — přepojení přenáší zápis do dealu z jednoho dealu na jiný.** Přepojení je navázání (B284) se
  zakázkou, která už deal má — týž endpoint, týž otisk, tytéž role (`pdVazbaSmiNavazat`), týž strop a časový rozpočet. Navíc:
  · režim určí server (`pdPrepojeniPosud`); potvrzení musí nést echo starého dealu `prepojitZ` (jinak 409
    `prepojeni`) — náhled navázání nejde potvrdit jako přepojení; otisk nese i starý deal (P5);
  · prodanou zakázku i zakázku po tisku smlouvy o dílo přepojí administrátor i vedoucí obchodu (J. V. 1. 12.);
    stav (`pdPrepojeniStavZakazky`: „prodaná“ i z historie prodeje a zapsaného prodeje, P6b; SoD z tisků
    zamčené varianty) slouží jen upozornění náhledu: prodej zapsaný ve starém dealu se nepřenáší, v zakázce se
    vrátí na „čeká na zápis“ a je třeba ho zapsat do nového dealu znovu;
  · do každého dealu nejvýš jeden PATCH: nový deal odkaz (+ CN se zaškrtnutím), starý deal jen
    `{ odkaz: null }` a jen když v něm je odkaz na TUTO kalkulaci (ověří se těsně před zápisem; cizí hodnota
    zůstane); nic jiného (organizace, osoby, hodnota, fáze, poznámky) se v Pipedrive nemění;
  · pořadí (P1): čtení → razítko zakázky těsně před PATCH (P2) → PATCH nového dealu → zápis zakázky na čerstvou
    kopii, která se ZNOVU posoudí (P2: prodej / tisk SoD během potvrzení = 409, nic dalšího) → rejstřík webhooku
    (`deal:N` → zakázka, `deal:S` pryč) → teprve pak kontrolní čtení nového dealu a smazání odkazu ve starém,
    obojí jen varování; výsledek druhým zápisem do protokolu;
  · starý deal do `pdDealyOdmitnute` (webhook z něj zakázku znovu nenaváže); pole psaná serverem pro starý deal
    se vyčistí (P3): `pdStav`, `pdZadani`, `pdOdeslani` / `pdOrgVitez` / `pdOrgDealu` s jiným dealem, zápis
    prodeje se vrátí na „čeká na zápis“ (prodej ve starém dealu zůstane, Q3 a);
  · zámky (P7): `pd_webhook/deal:*` vzestupně podle čísla, pak `zakazky/z/*` — webhook, prodej, odeslání
    i organizace berou deal → zakázka, nikdy obráceně;
  · strop 10 potvrzení za hodinu i na starý deal.
  **Co nehlídá:** chyba Pipedrive nebo vyčerpaný čas u starého dealu = přepojení platí, náš odkaz tam zůstane
  (varování „smažte ručně“, protokol; Q4 a); prodej, hodnota, fáze a CN zapsané do starého dealu tam zůstávají
  (starý i nový deal mohou nést totéž číslo nabídky — náhled upozorní); souběh dvou instancí funkce jako u B284.
  Stopa: protokol zakázky („přepojil z dealu S na deal N“, výsledek starého dealu) a log `pd_vazba:` (čísla dealů).

## NAV-C — odpojení prázdné kalkulace založené webhookem (#835 krok C, dávka NAV-B/C, 30. 11. 2026)

J. V. 30. 11. 2026: odpojení prázdné kalkulace až druhá dávka (tato). Otázky Q1 (co je prázdná), Q2 (označení
k odstranění) a Q5 (smí i vedoucí obchodu — rozšíření B284, dnes „Zrušit vazbu“ u kalkulace z webhooku smí jen
administrátor) čekají na J. V.; postaveny doporučené varianty a). Revize plánu Fable P2, P4, P6a.

- **B286 — navázání smí odpojit cizí kalkulaci od dealu.** Jen v TÉMŽE potvrzení jako navázání / přepojení
  správné zakázky na týž deal; samostatná akce není. Kandidát E = kalkulace z rejstříku webhooku (s týmž
  dealem) nebo z NAŠEHO odkazu v dealu; ukazují-li rejstřík a odkaz na různé kalkulace, nebo je v dealu cizí
  adresa, nic se neodpojuje (409 `obsazeno`).
  · **prázdná** (`pdOdpojeniPrazdna`, z ULOŽENÉ verze): živá vazba `webhook` na tento deal založená webhookem
    (`zalozil` / autor webhooku); žádná zamčená, prodaná ani vytištěná varianta, žádná historie prodeje; právě
    jedna varianta; bez `pdOdeslani`, zapsané organizace-vítěze, objednaných, dalších zákazníků a bez čísla
    nabídky strany, kterou webhook nezakládal (P4). Uložení člověkem odpojení nebrání (Q1 a) — náhled ukáže,
    kdo a kdy ji naposledy uložil;
  · potvrzení musí nést echo `odpojit` = soubor E (jinak 409 `odpojit`); otisk nese soubor a razítko E;
    zámek i na E (zakázky podle jména, po dealech);
  · E se zapisuje PO PATCH dealu a PŘED zakázkou Z, na čerstvé kopii ZNOVU posouzené (P2): změnila-li se,
    nic dalšího se nezapíše (409 „odkaz v dealu už míří na zakázku …; kalkulace se mezitím změnila“);
  · E: vazba `zruseno`, bez `pdDealId` / `pdStav` / `pdZadani`, deal do `pdDealyOdmitnute`, protokol;
    **nic se nemaže**. Volitelně `kOdstraneni = { kdo, kdy, deal, duvod }` — výchozí zaškrtnuto jen u kalkulace,
    kterou od založení neuložil člověk (`upravil` = webhook). Příznak píše jen server (`pdVazbaDrz`: uložení
    i obnova ze souboru z uložené verze, z otisku ze zálohy, nová zakázka / klon bez něj), smaže ho nové
    navázání E a akce `odstraneni-zrusit` (jen administrátor). Štítek „k odstranění“ v Přehledu; smazání
    je dál jen administrátorovo DELETE s potvrzením odeslané nabídky.
  **Co nehlídá:** kalkulaci, kterou někdo po otevření rozpracoval (jedna varianta, nic neodesláno), odpojení
  vezme jako prázdnou — náhled ukáže, kdo ji uložil, a označení k odstranění pak není výchozí; odpojenou E jde
  znovu navázat jen výslovným „Přesto navázat“ (deal je u ní odmítnutý).

## KLP — krycí list → Pipedrive po prodeji (#844–#848, dávka KLP, 1. 12. 2026)

- **B287 — po prodeji jinému zákazníkovi se kontakty dealu přepíší na osoby vítěze (KLP #847, revize B226; potvrdil
  J. V. 1. 12. 2026).** Nenalezené se vymažou, osoby se nezakládají, kontaktní osoba dealu se zatím nemaže (varování).
  Podrobnosti v odstavci „Revize B287“ u B226 (`netlify/lib/pd_kontakty_vitez.mjs`).

## #850 — číslo nabídky z čísla dealu Pipedrive (dávka #850, 2. 12. 2026)

Rozhodnutí J. V. 1. a 2. 12. 2026 (O1–O10, P1, P3; `podklady/ROZHODNUTI_LOG.md`), návrh
`podklady/navrhy/NAVRH_CISLOVANI_Z_DEALU_2026-12-01.md` s revizí FABLE 2.

- **B289 — webhook zapisuje číslo nabídky do pole „Číslo nabídky (CN)“ dealu (O10).** Webhook „Vygenerovat nabídku“
  zapíše číslo kalkulace do pole CN hned (v témže PATCH jako odkaz na kalkulaci), ale **jen do prázdného pole nebo přes
  „CN-<id téhož dealu>“** od automatizace pojmenování (mezery a velikost písmen nerozhodují; přepis KL-I1). Jiná hodnota
  v poli se nepřepíše nikdy — webhook vrátí varování jasnou větou, proč číslo nezapsal. **Číslo kalkulace se odvozuje
  jen z id dealu** (`<ŘADA>-CN-<id>`, na testovacím webu `TEST-`); číslo z dealu n se do jiného dealu nezapíše
  (přepojená kalkulace, O9). Po zápisu webhook deal znovu přečte a nesoulad ohlásí (P3). Kód `pdWebhookCnZapis`
  (`netlify/lib/pd_webhook.mjs`) a krok 7 v `netlify/functions/pd_webhook.mjs`; test `netlify/test_850_cislo_deal.mjs`.
  Cizí ruční číslo v poli CN, které žádná kalkulace nenese, webhook kalkulaci nezaloží (409 s návodem) — jinak by deal
  a kalkulace nesly různá čísla natrvalo.
- **Invariant čísla z dealu (O7 / P1).** Tvar `ŘADA-CN-n` (i s `TEST-`, variantou a písmenem) smí nést jen kalkulace
  s `pdDealId = n`. Kontroluje se jen při VZNIKU čísla a jeho ZMĚNĚ — server (`cdInvariantZmena` v
  `zakazka_kontrola.mjs`, 409 `cisloZDealu`) i aplikace (dialog čísla nabídky, `cnZmenaPosud`). Obnova ze zálohy se
  neposuzuje. Kalkulace přepojená na jiný deal (O9) číslo nemění, a tak ji invariant nezastaví.
- **O9 — kalkulace s číslem z dealu, která o deal přijde.** Neodeslaná dostane po zrušení vazby, odpojení (NAV-C,
  povinně), přepojení i ruční změně `pdDealId` štítek „k odstranění“ (píše jen server); číslo se uvolní až smazáním
  a štítek nejde zrušit, dokud kalkulace svůj deal nemá. Webhook z dealu, jehož číslo drží taková kalkulace, nic
  nezaloží a řekne proč. **Odeslanou přepojí, odpojí nebo jí změní deal jen administrátor** (výjimka z NAV-B: vedoucí
  obchodu ne), náhled upozorní. Kód `cdZtrataDealu` (`src/cislo_deal.js`), `pdCisloZDealuPosud` (`pd_navazani.mjs`),
  `pd_vazba.mjs`; test `netlify/test_nav_bc.mjs`.

## SM8 #864 — mez marže u slevy je hranice schvalování (J. V. 3. 12. 2026; mění #341 / B71)

Do SM8 byla minimální marže tvrdá mez: platná sleva pod ní nemohla vzniknout
(#341, B71 — `schvalovaniServerMarze`). Od SM8 je to hranice, pod kterou
rozhoduje jen vedení; tvrdá pojistka zůstává jen u ztráty.

- **Pod mezí** platí sleva jen jako „schváleno automaticky“ od vedení ve stropu
  jeho role, nebo „schváleno“ vedením s razítkem `schvalenoPodMezi`. Rozhodnutí
  pod mezí smí jen vedoucí nebo administrátor (`schvalovaniServerKontrola`).
- **Ztráta** (`SLEVA_MEZ_ZTRATY` = 0, samostatná konstanta): platí jen sleva
  administrátora ve stropu nebo jeho schválení s razítkem `schvalenoZtrata`;
  ostatním zamítnuto. Hlídá se i bez nastavené meze (`minMarze` 0).
- **Rozhodnutí kryje jen to, o čem se rozhodovalo** (revize R1, varianta a):
  `schvalilRole`, `schvalenoPodMezi` a `schvalenoZtrata` razí server z relace
  a vlastního výpočtu. Spadne-li marže po schválení změnou zadání pod mez (do
  ztráty), schválení neplatí a žádost čeká; automatické schválení po takovém
  přechodu nechá platit jen role, která o něm smí rozhodnout.
- Příznaky `podMezi` / `ztrata` u žádosti razí server (R3); zamčená varianta
  je drží z uložené verze a nepřepočítává se.
- **Vědomá mez:** varianta, kterou jádro nespočítá, se bere „pod mezí“ pro
  rozhodnutí (rozhoduje vedení), ale kontrola platné slevy ji přeskočí (stav
  před SM8, I2). Číslo meze se v hláškách neuvádí.

## KLP2 — číslo z dealu: kdo ho založí, přepojení, prostředí (dávka KLP2, 3. 12. 2026)

Rozhodnutí J. V. 3. 12. 2026 po revizi #850 (Fable 2 N1–N3), `podklady/ROZHODNUTI_LOG.md`.

- **B289 / B284 — číslo z dealu vzniká jen webhookem nebo u správce vazby.** Číslo `ŘADA-CN-n` vzniká přes webhook
  „Vygenerovat nabídku“ (ten `/api/zakazky` nepoužívá) nebo při navázání na deal správcem vazby (role
  `PD_VAZBA_ROLE_SPRAVCE`: Administrátor, Vedoucí — B284). Přes `/api/zakazky` (uložení, přečíslování, PROJ hlavička)
  NOVÉ číslo z dealu v základním tvaru založí jen správce vazby (a invariant `pdDealId = n` platí dál); obchodník
  dostane 409 `cisloZDealu` s větou. Nové číslo s příponou varianty nebo písmenem (`….N`, `….N.X`) — kopie nebo
  přejmenování navázané kalkulace jako nový soubor — 409 pro všechny role: kopie číslo z dealu nepřevezme.
  Uložená kalkulace, která číslo už nese, se ukládá dál (kontroluje se jen číslo, které uložená verze nenesla; obnova
  ze zálohy se neposuzuje). Kód `cdVznikText` (`src/cislo_deal.js`), `zakazka_kontrola.mjs`, dialog čísla
  (`cnZmenaPosud`); test `netlify/test_nav_bc.mjs` (KLP2 N1/N2), `src/test_850_cislo_deal.js`.
  Správce založí číslo jen v KANONICKÉM tvaru (revize FABLE 3 R4): velká písmena, bez mezer a úvodních nul, řada podle
  hlavičky (OCK → `OPR`, PROJ → `OVP`), předpona `TEST-` jen na testovacím webu (`PROSTREDI=test`); jiný zápis
  (`OPR-CN-0n`, `opr-cn-n`, `TEST-…` na ostrém, `OVP-CN-n` v hlavičce OCK) = 409 s kanonickým tvarem ve větě.
  Prohlížeč (dialog čísla) prostředí nezná — hlídá jen zápis, řadu a `TEST-` hlídá server.
  **Co nehlídá:** správce vazby smí přes `/api/zakazky` založit novou zakázku s kanonickým číslem z dealu a `pdDealId`
  toho dealu i bez webhooku (vědomě — odpovídá ručnímu navázání B284); obsazené kanonické číslo hlídá jméno souboru
  (kolize B10). Přečíslování kalkulace z webhooku na starou ruční řadu s `pdDealId` téhož dealu (dvě kalkulace na
  jeden deal) KLP2 neřeší — roadmapa (I1 revize FABLE 3).
- **Mez přepojení — neodeslaná kalkulace s číslem z dealu se na jiný deal nepřepojí (NAV-B, J. V. 3. 12.).**
  Navázání / přepojení přes `pd_vazba` i ruční změna `pdDealId` na JINÝ deal = 409 `cisloZDealu` „Kalkulace nese
  číslo dealu N. Pro jiný deal založte kalkulaci tlačítkem Vygenerovat nabídku v novém dealu.“ — pro všechny role,
  bez štítku „k odstranění“, nic se nezmění (ani deal). Štítek „k odstranění“ zůstává jen pro ztrátu dealu bez
  náhrady (zrušení vazby, odpojení, odebrání `pdDealId`). Odeslanou přepojí dál jen administrátor (O9 beze změny).
  Posuzuje se KAŽDÁ změna `pdDealId` na neprázdný deal jiný než deal z čísla, i u kalkulace, která svůj deal už nemá
  (dvoukrok „odebrat deal, pak uložit s jiným“ přes `/api/zakazky` = 409; revize FABLE 3 R2). Návrat na vlastní deal
  projde.
  Kód `cdZtrataDealu` (`odmitnout`), `pdCisloZDealuPosud`, `zakazka_kontrola.mjs`; test `netlify/test_nav_bc.mjs`.
- **Pravidlo TEST — deal TEST ↔ kalkulace TEST (J. V. 3. 12. 2026, nahrazuje N3).** Deal TEST = název dealu po
  ořezání mezer a po volitelné předponě automatizace „CN-<číslo> “ / „CN-<číslo>-“ začíná SLOVEM „TEST“ s hranicí
  slova (velikost písmen nerozhoduje; „CN-458 TEST K70“ ano, „Testcom“, „TESTování“ ne — KLP3 D2); kalkulace TEST = číslo `TEST-…` (počítá se číslo OCK i PROJ,
  prázdné a nevyplněná předloha ne). Na obou webech jen dvojice deal TEST ↔ kalkulace TEST a ostrý deal ↔ ostrá
  kalkulace (ta jen na ostrém webu); testovací web (`PROSTREDI=test`) pracuje jen s dealem TEST. Křížení = 409 `parTest`
  s krátkou neutrální větou bez čísel a bez zmínky o jiném prostředí; do dealu se nic nezapíše. Hlídá webhook (nová
  kalkulace dostane předponu `TEST-` podle dealu, ne podle webu; nalezená kalkulace se páruje před zápisem), `pd_vazba`
  (příprava navázání i přepojení) a `/api/zakazky` (název dealu se čte z Pipedrive při nové zakázce s dealem nebo
  změně `pdDealId` na novou neprázdnou hodnotu, u kalkulace TEST a na testovacím webu i při změně TEST / ostrého
  čísla; běžné uložení bez změny dealu Pipedrive nečte; jeden pokus s limitem 2,5 s; deal, který Pipedrive nezná, je
  ostrý; chyba čtení = 502, nic se neuloží — KLP3 D3: na ostrém webu se OSTRÁ kalkulace při chybě čtení uloží a server
  zapíše stopu `zakazky: {"parTest":"neovereno",…}` do logu, 502 jen u čísla `TEST-…` a na testovacím webu; bez
  nastaveného Pipedrive se nekontroluje). R4: na ostrém webu smí správce založit `TEST-…` (dvojici pak
  hlídá toto pravidlo), na testovacím jen `TEST-…`. Kód `cdDealTest`, `cdParTestText` (`src/cislo_deal.js`),
  `pd_webhook.mjs`, `pd_vazba.mjs`, `zakazky.mjs` (`zakazkaParTest`); testy `netlify/test_850_cislo_deal.mjs`
  (webhook), `netlify/test_nav_bc.mjs` (pd_vazba, /api/zakazky), `src/test_850_cislo_deal.js`.
  **KLP3 D1 — zápisy do dealu:** odeslání (`pd_odeslani`), prodej (`pd_prodej`), organizace dealu (`pd_organizace`)
  a organizace vítěze (`pd_org_vitez`) ověří dvojici nad dealem, který před zápisem stejně čtou
  (`pdParTestZapis`, `pd_overeni.mjs`) — křížení = 409 `parTest` (vítěz stav `neovereno`), žádný PATCH ani POST.
  Poznámky při uložení deal nečtou: server drží poslední známý název dealu `zak.pdDealNazev` (píše ho jen server
  — webhook, navázání v `pd_vazba`, uložení se změnou dealu, ověření odkazem u poznámky; z prohlížeče se bere
  uložená verze, `pdDealNazevDrz`) a před zápisem poznámky ověří pravidlo (`pdParTestPoznamka`); název neznámý →
  ostrá kalkulace na ostrém webu jako dřív, kalkulace `TEST-…` a testovací web nezapíšou. **#907 (J. V. 16. 12. 2026):**
  `pdDealNazev` je jen pro server — GET `/api/zakazky?soubor=` ho vyjme (`pdDealNazevSkryj`), jinak by autor
  nové zakázky s cizím číslem dealu přečetl jeho název; test `netlify/test_907_deal_nazev.mjs`, mutace [907]. Testy
  `netlify/test_klp_pd_prodej.mjs` (6), `netlify/test_vz_organizace.mjs`, `netlify/test_vsd_pd_poznamka.mjs` (13).
  Výpis existujících křížení (jen čtení): `nastroje/vypis_krizeni_test.mjs`, test `netlify/test_klp3_vypis_krizeni.mjs`.
  **Co nehlídá:** kalkulaci bez dealu (číslo TEST- i ostré se ukládá volně); zobrazení kalkulací TEST v přehledech
  (#868); obnovu ze zálohy (jen administrátor, jiná cesta); u poznámek přejmenování dealu v Pipedrive, o kterém
  server ještě neví (platí poslední známý název, dokud se deal znovu nepřečte — webhook, navázání, změna dealu).
- **#859 R1 — režim DPH ve smlouvě a stará data (J. V. 3. 12., varianta a).** `sodDphRezim` je pole zákazníka, ale
  hodnota BEZ značky vlastníka (`kl.vzVlastnik`) platí jako sdílená pro všechny zákazníky varianty — dotisk SoD
  prodané zakázky (vítěz ≠ z1) dá touž větu o DPH jako před KLP2 a zápis prodeje do dealu touž sazbu. Po zákaznících
  se čte jen hodnota se značkou; nový zápis ji dostane (`vzKlZapisRucni`), `vzKlZafixuj` ji při výměně řídícího
  připíše z1 jen u NEZAMČENÉ varianty. Kód `vzKlSdileneBezZnacky`, `vzKlRucni`, `vzKlJenZakaznika`
  (`src/vice_zakazniku.js`); test `src/test_klp_n1_prodej_cteni.js` (H, H2).

## PN1 — „Pipedrive – nepřeneseno“ (#857, dávka PN1, 3. 12. 2026) — schváleno J. V. 4. 12. 2026

Návrh `podklady/navrhy/NAVRH_PN_NEPRENESENO_2026-12-02.md` § 7 (revize FABLE 2 P1–P8, U1–U4), rozhodnutí J. V. 2. 12.
O1–O8 v `podklady/ROZHODNUTI_LOG.md`. **Mez ke schválení J. V. před zapnutím Pipedrive na main** (číslo přidělí koordinace).

- **B??? (číslo přidělí koordinace) — záznam nepřenesených zápisů u zakázky a zrcadlo typu `pipedrive` zakládá jen
  server.** `zak.pdNeprenes` (záznamy `PN-<n>`, stopy, značka rejstříku) píše jen server ze spouštěčů návrhu § 2:
  tisk CN bez dealu (volba O5), prodej bez dealu, selhání a odmítnutí zápisu odeslání / prodeje / organizace vítěze,
  částečný zápis, kontakty vítěze, vrácená fáze, nezapsaný odkaz z webhooku, odvozené „nerozhodnuto“ a „ověření
  fáze nedoběhlo“ po 30 min. Hodnota z prohlížeče se zahodí (`pdNeprenesDrz`); obnova z otisku záznam převezme, ze
  souboru ne; zrcadla dorovná další uložení. Typ `pipedrive` z aplikace → 400 (není v `PRIPOMINKA_TYPY`); autor
  zrcadla je pevně `system` (mimo tvar e-mailu, účet s tímto jménem založit nejde); obnova připomínek pustí typ
  `pipedrive` jen s autorem `system`.
  · **Nikdy nebrzdí (P1):** výjimka v PN vrátí záznam do stavu před pokusem a zapíše větu do protokolu zakázky;
    uložení, tisk, prodej ani zápis do Pipedrive se nezastaví. Zrcadlo má pevnou mez 300 ms; chyba nebo překročení
    = řádek v logu funkce a dorovnání při dalším zápisu zakázky. Dorovnání čte jeden indexový dokument na zakázku
    (`pn/<soubor>` v úložišti připomínek) a připomínku jen u záznamu, jehož otisk se liší — uložení beze změny PN
    = 1 čtení (N1). Index se zapisuje PŘED připomínkou, pád mezi zápisy nezaloží osiřelé ani druhé zrcadlo (N2).
    Čas nasazení `pn_od` drží paměť instance, první čtení má mez 300 ms, po ní je PN pro to volání neaktivní (N4).
  · **Čtení nic nezapisuje (P2):** `GET /api/pd/neprenes` a otevření zakázky odvozené stavy jen spočítají; trvalým
    záznamem se stanou až při uložení zakázky (nebo jiném zápisu serverem).
  · **Klient záznam nevybírá (P5):** zakládá a uzavírá server po skutečném výsledku kroku (zakázka × druh ×
    varianta × zámek), parametr od klienta neexistuje. Volba O5 („zakázka deal mít nebude“) jde v těle uložení jako
    `pdNeprenesVolba` MIMO zámek (U1): server ji převezme jen u NOVÉHO zámku (zámek, který uložená verze nenesla),
    pak drží stopu z uložené verze; chybí-li = „deal doplním později“ (záznam vznikne). Dotisk ani pozdější uložení
    ji nezmění.
  · **Role (P6):** záznam a zrcadlo vidí vlastník zakázky (autor), vedoucí a administrátor; zrušit smí vedoucí
    nebo administrátor s důvodem 10–300 znaků (role z relace). „Nezapisovat“ (O4) smí, kdo smí zapsat odeslání.
    Dohrát (PN2) půjde dnešní branou místa.
  · **Kdo a čas (U2, U3):** u odvozeného záznamu je „kdo“ tiskař (`zamek.zpracovatel` / `zamek.kdo`) nebo
    prodávající (`prodano.kdo`), ne ten, kdo ukládal; lhůta 30 min se počítá z času serveru (`zamek.prijato`).
  · **Přepojení (U4):** změna dealu zruší otevřené záznamy starého dealu s pevným důvodem; pro nový deal běží
    lhůta znovu od přepojení (žádný záznam hned).
  · O2: se zápisem do Pipedrive vypnutým nebo nenastaveným nevzniká nic; O3: odvozené jen pro zámky a prodeje
    po nasazení (čas prvního zápisu `program/pn_od`).
  · Zrcadlo nenese ceny, hodnoty polí, osoby, e-maily z Pipedrive ani snímek (pevná šablona: číslo PN, druh,
    číslo nabídky, zakázka, číslo dealu, důvod) a ke koordinaci nikdy nejde (B257: GET i PATCH klíčem ho nevidí).
    Správce stav zrcadla ručně nemění (409); retence maže jen uzavřená zrcadla.
  · Stropy: 20 záznamů na zakázku (uzavřené vypadávají od nejstaršího, 21. otevřený se nezaloží — věta
    v protokolu); 200 nových zrcadel za den a 500 otevřených — nad stropem platí jen záznam a značka; na stropu
    se počet otevřených přepočítá ze seznamu připomínek (N3).
  · Nabídka jen pro dalšího zákazníka (první tisk jinému než řídícímu) záznam nezakládá ani odvozeně, ani při
    zastavení zápisu; věta záznamu při zastavení serverem je pevná, bez názvu zákazníka a cizího čísla (N5).
  · Stopa: protokol zakázky (založení, dohrání, zrušení, automatické zrušení), průběh zrcadla, log funkce (bez
    osobních údajů). Kód `src/pd_neprenes.js`, `netlify/lib/pd_neprenes.mjs`, `netlify/functions/pd_neprenes.mjs`,
    spouštěče v `pd_odeslani`, `pd_prodej`, `pd_org_vitez`, `pd_webhook`, `pd_vazba`; testy
    `netlify/test_pn_neprenes.mjs`, `src/test_pn_neprenes.js`; mutace [PN].
  **Co nehlídá:** vedoucí uvidí číslo zakázky i cizích obchodníků (totéž dnes v Přehledu nabídek). Odvozený stav se
  stane záznamem až uložením — zakázku, kterou nikdo neuloží, nese jen značka v rejstříku a seznam ji počítá.
  Souběh dvou instancí funkce může založit dva záznamy téhož klíče — sloučí je až ruční zrušení (B158 jako jinde).
  Neuložený zámek (upravený prohlížeč) záznam nezaloží. Řádek protokolu zapsaný serverem při uložení drží protokol
  zakázky jen do příštího uložení ze starší kopie v prohlížeči — trvalou stopu nese záznam sám (`kdy`, `uzavrel`).
  Vypnutý zápis a neověřená vazba při zápisu prodeje se jako záznam neberou (jen odpověď, PV N4) — pokryje je
  odvozené „nerozhodnuto“ po 30 min. Bez práva `crm.pipedrive` tiskař zápis nespustí — pokryje to taky „nerozhodnuto“
  (samostatný důvod `bezPrava` PN1 nezakládá). Word, který se po zápisu údajů vůbec nezačal přikládat, se
  neeviduje (zápis údajů záznam uzavře); Word „zahájený“ déle než 30 min ano (N6, doporučení revize — J. V. potvrdí).
  Zrušení vazby na deal u vytištěné nabídky zruší záznamy starého dealu s důvodem „vazba na deal byla zrušena“
  a nový záznam „bez dealu“ nezaloží (ten vzniká jen u nového zámku) — co zbylo nezapsané, pokryje až nové navázání
  a odvozené „nerozhodnuto“ (N7). Počítadlo otevřených zrcadel mimo strop může být nepřesné (přepočet jen na stropu).
  **D1 (dorevize FABLE 4, opraveno v PN2 #870):** přepočet na stropu 500 čte celý seznam připomínek (`p/`) — nově
  nejvýš jednou za 10 min (`PN_PREPOCET_MS`, čas posledního přepočtu nese `pn/otevrenych.prepocet`) a denní strop
  200 se testuje dřív (nad ním žádný přepočet). **Co nehlídá:** do 10 min po přepočtu se nové zrcadlo na stropu
  nezaloží, i když mezitím otevřená ubyla — dorovná ho další uložení po lhůtě (záznam u zakázky platí hned).
  **D2 (dorevize FABLE 4, opraveno v PN2 #870):** když kontext PN nedoběhne v mezi (čtení `pn_od` přes 300 ms, N4)
  se zapnutým zápisem a napojením (`nedobehl`), uloží server u NOVÉHO zámku bez dealu jen stopu volby O5 —
  „deal doplním později“ jako ČEKAJÍCÍ (`ceka: true`). Záznam „tisk bez dealu“ z ní založí nejbližší zápis zakázky
  serverem s aktivním PN; „kdo“ je tiskař ze stopy. Stopa přestane čekat po založení záznamu, po doplnění dealu (pak
  platí odvozené „nerozhodnuto“), po změně zámku nebo zmizení varianty. Čekající stopa z prohlížeče se zahodí (Drz).
  **Co nehlídá:** prodej bez dealu uložený s nedoběhlým kontextem záznam nezaloží (pokryje ho jen ruční kontrola);
  zakázku, kterou po tisku nikdo neuloží, nese jen čekající stopa (v seznamu se neukáže, dokud se zakázka neuloží).
  **N6:** Word, který se po zápisu údajů do dealu vůbec nezačal přikládat, se neeviduje — záznam odeslání uzavře
  zápis údajů (J. V. potvrdí).

## PN2 — rozhraní „Pipedrive – nepřeneseno“ (#870, dávka PN2, 4.–5. 12. 2026) — schváleno J. V. 16. 12. 2026 (i D1 a D2)

Rozšiřuje mez PN1 výše (nové číslo meze nezakládá; D1 a D2 jsou zapsané u PN1).
- **Volba O5 v prohlížeči** jde v těle PRVNÍHO uložení zámku (`zakazka.pdNeprenesVolba`) — server ji dál převezme jen
  u nového zámku (U1). Prohlížeč proto uložení zámku po prvním tisku CN bez dealu odloží do odpovědi (autosave mezitím
  stojí), nejdéle 60 s (`PN_UI_VOLBA_MAX_MS`), pak uloží bez volby (= „později“). Tisk tím nezdrží (dokument je hotový,
  P1). Pozdní „nikdy“ server nepřevezme — okno obchodníkovi řekne, ať požádá vedoucího o zrušení záznamu.
- **„Dohrát do Pipedrive“** nabízí UI jen administrátorovi a vedoucímu s `crm.pipedrive`; zápis jde DNEŠNÍ branou místa
  (`/api/pd/odeslani`, `/api/pd/prodej`, `/api/pd/organizace`, NAV-A `/api/pd/vazba`) s jejich vlastními kontrolami
  a záznam uzavírá server po úspěchu (P5) — klient o PN nic neposílá. **Co nehlídá:** obchodník smí dnešní branou
  zapsat odeslání / prodej své zakázky sám (tlačítko v kartě, „Zkusit zápis teď“) — tím záznam uzavře taky; omezení
  na vedoucí platí jen pro seznam (návrh § 5).
- **„Nezapisovat do Pipedrive“** je samostatné tlačítko karty odeslání s potvrzením (`POST akce: 'odmitnout'`, O4); „Zpět“
  v potvrzení zápisu nic neukládá.
- **Časový limit zápisu** z prohlížeče 30 s (`onlineApi(…, { casMs })`, jen zápis odeslání a prodeje); po limitu okno
  řekne „výsledek se nepotvrdil“ — server zápis mohl dokončit (záznam pak neplatí) nebo selhat (záznam založí sám).
- Seznam, čip, značka a okno jen zobrazují data serveru; kalkulace TEST na ostrém webu jen administrátorovi (#868, MD5).
  Značku `pn` v rejstříku (`GET /api/zakazky`) dostane jen vlastník zakázky, vedoucí a administrátor (revize N3).
- **Zavření stránky během otázky O5** (revize N1): `pagehide` / `beforeunload` uloží zámek hned bez volby (= „později“)
  požadavkem s keepalive. **Co nehlídá:** tělo nad 60 kB prohlížeč s keepalive neodešle — pak jen běžný požadavek, který
  zavření stránky může přerušit (zakázka zůstane v záloze prohlížeče); pád prohlížeče bez události `pagehide`.
- **Křížení TEST** (`parTest`, revize N2): odmítnutý zápis odeslání záznam „nepřeneseno“ nezakládá — dvojici deal ×
  kalkulace opraví člověk (vazba nebo číslo).

## MD5 — kalkulace TEST jen administrátorovi, deal obsazený (#866, #868, dávka MD5, 3.–4. 12. 2026)

- **#868 (J. V. 3. 12., revize FABLE 4 M2/M3):** na ostrém webu kalkulaci TEST (číslo `TEST-…` v čísle OCK, v hlavičce
  PROJ nebo ve jménu souboru) čte, zapisuje a obsluhuje přes funkce Pipedrive jen administrátor; ostatním 403
  `testJenAdmin` (rejstřík ji vynechá). Zápis se odmítne dřív než odpověď o kolizi (razítko, jméno, e-mail). Platí pro
  `/api/zakazky` (GET, POST), `/api/pd/vazba`, `/api/pd/stav`, `/api/pd/odeslani`, `/api/pd/prodej`,
  `/api/pd/organizace`, `/api/pd/neprenes` a zrcadla v `/api/pripominky`. Testovací web (`PROSTREDI=test`) ukazuje vše
  všem. Kód `netlify/lib/cd_viditelnost.mjs`, pravidlo `cdTestViditelne` / `cdZakazkaTest` v `src/cislo_deal.js`.
  Test `netlify/test_868_test_jen_admin.mjs`, mutace `[MD5] #868` a `[MD5] M2/M3`.
- **Co nehlídá:** vlastník dealu TEST (obchodník) kalkulaci TEST na ostrém webu neotevře ani z odkazu v dealu (403) —
  záměr #868, k potvrzení J. V. Webhook kalkulaci TEST dál zakládá (server, mimo role). Zrcadlo připomínek se pozná
  podle `pn.soubor` / `pn.cisloZakazky` / `pn.cislo`; kalkulace s `TEST-…` jen v hlavičce PROJ a ostrým jménem souboru
  tam projde, pokud záznam nenese číslo PROJ. Analytika a exporty jsou jen pro administrátora už dřív.
- **#866:** kalkulace, která si NOVĚ nese deal, který podle rejstříku deal → soubor (`pd_webhook/deal:<id>`, píše webhook
  a „Navázat na deal“) drží jiná kalkulace, se neuloží (409 `dealObsazeny`, všechny role). **Co nehlídá:** deal zadaný
  ručně bez navázání rejstřík nepíše — druhá kalkulace na témž dealu bez navázání projde (rozhodnutí #115-1 varianta B
  a RJ #704-6; revize FABLE 4 M1 navrhuje plošný zákaz — otázka pro J. V.). Zastaralý záznam rejstříku (kalkulace deal
  pustila nebo je smazaná) uložení neblokuje.

## OP30 — oprava vytištěné nabídky do 30 min (#853, dávka OP30, 3. 12. 2026)

Zadání J. V. 1. 12. 2026 (cesta B, `podklady/ROZHODNUTI_LOG.md`), návrh `podklady/navrhy/NAVRH_OP30_2026-12-03.md`.

- **Odemčení autorem v lhůtě (rozšíření B3).** Odeslanou variantu odemkne dál administrátor kdykoli. Nově ji smí
  odemknout i AUTOR zakázky (`zak.autor` z uložené verze), ale jen do 30 min od PRVNÍHO tisku. Čas určuje server:
  začátek = nejstarší `zamek.prijato` (K40-S1) přes aktuální zámek a zámky v `odemceni[]`, takže nový tisk lhůtu
  neprodlouží. Nikdy u prodané varianty ani zakázky a nikdy po tisku SoD v kterémkoli zámku varianty. Najednou jen
  jedno odemčení, vždy s důvodem. Záznam `odemceni[]` = { kdo, kdy, duvod, op30, lhutaOd, zamek }: kdo/kdy, `op30`,
  `lhutaOd` a kopii ULOŽENÉHO zámku píše server, klientskému obsahu záznamu se nevěří (platí i pro odemčení
  administrátorem). Číslo nabídky po odemčení k opravě mění jen administrátor (`op30CisloZmena`), i v témže uložení
  jako nový tisk (revize FABLE 4 R2). Odemčení opravou se zapíše i do protokolu zakázky (`kde` „Oprava v lhůtě
  30 min“); server tyto záznamy při každém uložení vrátí z uložené verze. Variantu s odemčením opravou nesmí
  ne-administrátor smazat ani jí změnit id (403) — jinak by nová varianta s týmž číslem dostala novou lhůtu a stopa
  první odeslané nabídky by zmizela (revize R1, doporučená varianta, J. V. potvrdí). Nový zámek nesmí ne-administrátor
  pořídit s číslem, které nese jiná varianta zakázky — její zámek nebo zámek v záznamu op30 (dorevize D1). Záznamy
  protokolu o opravě z těla požadavku server zahodí a bere je jen z uložené verze (D2).
  Kód `op30Posud` (`src/zamek.js`), `zakazka_kontrola.mjs`; test `netlify/test_op30_oprava.mjs`, `src/test_op30_zamek.js`.
  **Co nehlídá:** zámek bez `prijato` (pořízený před K40-S1 nebo obnovený ze souboru) lhůtu nemá — odemkne jen
  administrátor. Lhůta neověřuje, jestli nabídka už odešla zákazníkovi; to je na obchodníkovi (varování J. V.
  „Pokud už nabídka odešla zákazníkovi, vytvořte novou variantu.“). Vedoucí opravu v lhůtě nemá (není autor).
  „Autor“ = autor zakázky (`zak.autor`), ne kdo tiskl (O2, revize R otázka 2): nabídku vytištěnou vedoucím nebo
  administrátorem smí autor zakázky do 30 min odemknout; zakázku, jejímž autorem je technický účet (webhook bez
  účtu vlastníka dealu), neopraví v lhůtě nikdo — jen administrátor.
- **B290 — kalkulátor maže soubor u dealu v Pipedrive — KE SCHVÁLENÍ J. V. (pracovní číslo, přidělí koordinace).**
  Po opravě v lhůtě a novém tisku smaže krok „soubor“ (`POST /api/pd/odeslani`) starý Word u dealu
  (`DELETE /api/v1/files/{id}`), a to jen tehdy, když platí všechno:
  (1) id souboru kalkulátor SÁM uložil při nahrání (`soubor.nahrano`, přeneseno do `predchozi[]`),
  (2) zámek toho Wordu skončil odemčením OP30 (`odemceni[].op30`, záznam serveru),
  (3) nový Word je k dealu úspěšně přiložen,
  (4) detail souboru (`GET /api/v1/files/{id}`) sedí: týž deal, týž název, táž velikost, aktivní.
  Soubor převzatý podle názvu (nahrál ho člověk; v novém stavu `cizi`, při hledání shody se nepočítá — revize R3),
  přejmenovaný nebo jinak změněný soubor a Word po odemčení administrátorem se nemažou. Přechodná chyba mazání
  (`chyba`) se zopakuje dalším krokem „soubor“, 404/410 na DELETE = „už není“, zapsané „smazano“ souběh
  nepřepíše (revize R4); náhled slibuje smazání jen u stavu `ceka` / `chyba` (R5); výsledek jde do `predchozi[].stav`, protokolu zakázky a hlášky v kartě. Mazání
  podléhá `PIPEDRIVE_ZAPIS` a právům zápisu odeslání (#116). Kód `smazPredchozi` (`functions/pd_odeslani.mjs`),
  `pdOdeslaniPredchoziPosud` (`lib/pd_odeslani.mjs`); test `netlify/test_op30_oprava.mjs` (simulátor), mutace [OP30].
  **Co nehlídá:** soubor, který někdo v Pipedrive nahradil jiným se stejným názvem i velikostí pod týmž id (Files API
  to nedovoluje, id je nové); smazání je v Pipedrive vratné jen z koše účtu (ne z kalkulátoru).

## ZK2 — dialog „Uložit i do karty zákazníka“: autor zakázky přepíše kartu (#877, dávka ZK2, 7. 12. 2026) — schváleno J. V. 7. 12. 2026 (autor zakázky)

Vada z ostrého provozu: obchodník, který kartu nezaložil, klikl po uložení zakázky „Ano“, server uložil jen návrh
změny (B234), karta se dál lišila a dialog se vracel při každém uložení (~30×). J. V. 7. 12.: „kartu může měnit
i autor“ — **schváleno J. V. 7. 12. 2026: autor ZAKÁZKY** (pole `zak.autor`, píše ho server z relace, `zakazka_kontrola.mjs`).
**Mění B234** („kartu mění jen její autor a administrátor“) o jednu úzkou cestu:
- **Mez ZK2-1 — přímý zápis karty autorem zakázky.** `POST /api/zakaznici { zakaznik, zakazka }` přepíše cizí kartu
  přímo, jen když platí vše: (1) server si zakázku `zakazka` načte sám (jméno ověří `klicZAdresyPlatny`, klient nic
  nedokazuje), (2) relace je jejím autorem (`zak.autor`, bez rozlišení velikosti písmen), (3) zakázka je navázaná
  právě na tuto kartu (`zak.zakaznikId` = klíč karty), (3a) **pravidlo TEST / #868 (Z1)**: kalkulace TEST
  (`cdCisloTest` jména nebo `cdZakazkaTest`) jen tomu, kdo ji smí vidět (`cdTestViditelne`: administrátor, na
  testovacím webu všichni), a jen ke kartě TEST (název začíná slovem TEST, `cdDealTest`); ostrá kalkulace jen
  k ostré kartě — křížení = jen návrh, (4) **každá** měněná hodnota je přesně rozdíl uložené hlavičky
  zakázky proti kartě (`zakaznikRozdily`) — číslo účtu, poznámku ani mazání pole, které v zakázce není, tudy
  nepřepíše (to zůstává návrhem). Autor karty (`autor`, `zalozen`) a čekající návrhy kolegů zůstávají, předchozí
  verze jde do historie s `proc` „zakázka <jméno>“. Jinak dál návrh změny (B234).
- **Mez ZK2-2 — opakovaný návrh.** Tytéž změny od téhož člověka, které už na kartě čekají, se znovu neukládají
  (odpověď `navrh: true, opakovany: true` + zpráva); karta se nepřepíše.
- **Mez ZK2-3 — odpověď dialogu v zakázce (Z2).** Server (`zakazkaPrijmi` → `zakaznikKartaOdpovedOciste`) drží
  `zakaznikKartaOdpoved` jen v tvaru `{ otisk: text ≤ 4 kB, odpoved: 'ano'|'ne' }`, jinak pole zahodí (zakázka se
  uloží); klient posílá krátký hash (FNV-1a), ne hodnoty karty.
- **Klient** pamatuje odpověď (Ano i Ne) na konkrétní sadu rozdílů v zakázce (`zakaznikKartaOdpoved`, do dokumentů
  nejde) a ptá se znovu jen při jiné sadě; zprávu serveru o návrhu ukáže; chyba sítě = hláška, odpověď se zapomene.
  Kód `autorZakazkySmi`, `navrhStejny` (`netlify/functions/zakaznici.mjs`), `zakaznikNabidniAktualizaci`
  (`src/ui/zakaznici_ui.js`); testy `netlify/test_zk2_karta_autor.mjs`, `src/test_zk2_karta_dialog.js`, mutace [ZK2].
  **Co nehlídá:** autor zakázky smí přes vlastní zakázku do karty propsat cokoli, co si napíše do hlavičky své
  zakázky (kontakt, zástupce, bankovní spojení z hlavičky) — to je smysl rozhodnutí; stopa je v historii karty
  (kdo, ze které zakázky) a autor karty / správce verzi vrátí. Zakázka bez autora dostane autora z relace prvního
  ukládajícího (K40c N5, B73) — ten se pak stává „autorem zakázky“. Karta TEST = jen podle názvu (karta jiný
  příznak nemá). Souběh: zakázka se čte mimo výhradní úsek zakázek (zápis karty je ve výhradním
  úseku karty); autora existující zakázky mění jen server (B73) a administrátor převodem zakázek účtu
  (`uzivatele.mjs`), takže souběh nevadí. Zakázku z webhooku vlastní vlastník dealu (`pd_webhook.mjs`).

## ZK849 — další zákazník v Pipedrive: organizace a osoby (#849, dávka ZK849, 8. 12. 2026) — B288, schváleno J. V. 9. 12. 2026 (nadpis opraven #911 bod 5)

- **B288 — kalkulátor zakládá v Pipedrive organizaci a osoby DALŠÍHO zákazníka (rozhodnutí J. V. 1. 12. 2026,
  mez potvrzena).** `POST /api/pd/zakaznik` (`netlify/functions/pd_zakaznik.mjs`, logika `netlify/lib/pd_zakaznik.mjs`)
  s akcemi `nahled` (jen čte) a `zapis` (jen s otiskem náhledu; jiný otisk = 409 `zmeneno`, nic se nezaloží).
  **Kdy:** vypínač „Víc zákazníků“ zapnutý, právo crm.pipedrive, zakázka navázaná na deal, který jí patří
  (`pdDealPatriZakazce`), pravidlo TEST (`pdParTestZapis`), deal není ztracený ani smazaný, zápis do Pipedrive
  povolený (B235). Zákazník je (a) DALŠÍ zákazník, kterému odešla cenová nabídka (razítko tisku `zamek.tisky[].zakaznik`
  u zámku typu nabídka), nebo (b) záchrana při prodeji: vítěz = řídící po prodeji jinému zákazníkovi, organizaci dealu
  přepojil server (`pdOrgVitez` „zapsano“, nebo „shoda“ u zákazníka, který není původní `z1`) a deal ji pořád má.
  **Kdo:** administrátor, vedoucí, autor zakázky, kdo nabídku odeslal (zpracovatel zámku), u (b) i kdo prodal.
  (Širší než B226 — tam jen kdo prodal, autor a administrátor; schválil J. V. 9. 12. 2026, P11.)
  **Co:** (a) organizace podle IČO zákazníka (jedna ověřená → použije, žádná → založí z ARES, při výpadku ARES
  z hlavičky zákazníka; víc → nezaloží se NIC, ani osoby; bez platného IČO se organizace nezakládá a osoby vzniknou
  bez ní; účet bez pole IČ = nic); (b) organizace se nezakládá (= organizace dealu). Osoby krycího listu zákazníka
  (smluvní, obchodní, technický, kontakt — v tomto pořadí přednosti při stejném e-mailu) jen s platným e-mailem
  a jménem: osoba s tímto e-mailem v Pipedrive není → založí se (jméno ≤ 255 znaků, e-mail, telefon, organizace,
  vlastník = vlastník dealu); je jedna → použije se **beze změny** (u jiné organizace nebo bez ní s upozorněním);
  víc → nic a věta. Stav do `zak.pdZakaznici[<id zákazníka>]` jen s id a stavy (žádné e-maily, telefony, jména);
  protokol jen role; nepovedené založení = záznam „Pipedrive – nepřeneseno“ druhu `zakaznik`, úspěch ho uzavře.
  **Co nedělá:** deal nemění (žádný PATCH — kontaktní osobu dealu mění až zápis prodeje B287), existující osoby
  a organizace nemění ani neslučuje, nic nemaže, Word ani poznámku dealu pro dalšího zákazníka nepíše (poznámka
  „Další zákazníci na zakázce“ VZ-E5 zůstává), nespouští se samo ani z webhooku.
  **Zbytkové riziko (jako B226):** souběh dvou instancí funkce nebo zpožděný index hledání Pipedrive může osobu či
  organizaci založit dvakrát; id založených se pamatují a opakování je nejdřív ověří čtením (`GET /persons/{id}`,
  organizace jako `pd_org_vitez`); zápis čte zakázku znovu uvnitř zámku dealu (revize N1), takže druhý zápis
  v téže instanci použije id založená prvním. Pád funkce mezi `POST` a zápisem stavu id neuloží — volání Pipedrive
  mají dohromady nejvýš 7 s, aby zbyla rezerva do limitu funkce (revize N3). Text odmítnutí z Pipedrive (může
  nést e-mail či jméno) jde jen do odpovědi prohlížeči; do stavu, protokolu a záznamu PN jen obecná věta s kódem
  (revize N2). Náhled ukazuje jméno a organizaci existující osoby nalezené podle e-mailu každému, kdo smí
  zakládat — stejně jako Pipedrive uživateli s právem crm.pipedrive (revize N4). Tvar `POST /api/v2/persons`
  (`emails` / `phones` = `[{ value, primary, label }]`, `org_id`, `owner_id`) je podle dokumentace v2 a simulátoru —
  **ověřeno na testu 9. 12. 2026 proti skutečnému Pipedrive** (souhlas J. V.; deal TEST 456, osoby 2950 a 2951:
  e-mail i telefon s `label: work`, `primary: true`, vlastník = vlastník dealu, bez organizace u zákazníka bez IČO; opakovaný
  náhled je našel podle id, nic k založení) Správce Pipedrive ověřil
  automatizace na novou osobu a organizaci 1. 12. 2026.
  Testy `netlify/test_849_zakaznik.mjs`, `src/test_849_zakaznik_ui.js`, bod #849 v `netlify/test_klp_pd_kontakty.mjs`;
  mutace [849] (server i jádro).
- **B288 doplněk #885 KO885 — kontakty zákazníka DEALU (rozhodnutí J. V. 9. 12. 2026: účastník dealu + hlavní osoba jen
  zaškrtnutím; potvrzuje jako P11).** Tentýž `POST /api/pd/zakaznik`, zákazník = řídící (u jednoho zákazníka `z1`),
  navíc `varianta` (krycí list otevřené varianty z ULOŽENÉ zakázky) a u zápisu `volby` { hlavni, prepsat, mozna }
  ověřené proti náhledu (jinak 409 `volby`); vypínač „Víc zákazníků“ se pro řídícího nevyžaduje. Logika
  `netlify/lib/pd_kontakty_ridici.mjs`. **Co navíc proti (a)/(b):** organizace = organizace dealu (nezakládá se ani
  nemění; deal bez organizace = nic; IČ organizace v Pipedrive jiné než platné IČO zákazníka = nic); proti duplicitám
  hledání JMÉNEM u organizace dealu (jedna shoda = „možná už je“, obchodník volí použít existující / založit novou;
  víc shod = nic); osoby se přidají jako **účastníci dealu** (`POST /api/v1/deals/{id}/participants`); **jediná
  změna dealu** je jeden `PATCH /api/v2/deals/{id}` s `person_id` (jen zaškrtnutím, jen osoba s e-mailem i telefonem,
  ne u vyhraného dealu) a poli Kontakt smluvní / obchodní / technický (prázdné se doplní, vyplněné jinou osobou jen
  zaškrtnutím u řádku; u vyhraného dealu ne). Původní hlavní osoba se nemaže a po výměně zůstane účastníkem (přečte
  se znovu, případně přidá). Otisk náhledu nese i účastníky, hlavní osobu, hodnoty polí a kandidáty. **Zbytkové
  riziko:** tvar odpovědi a chování účastníků (zda Pipedrive původní hlavní osobu mezi účastníky ponechá) je podle
  dokumentace v1 a simulátoru — **ověřit na testu** nad dealem TEST; změna `person_id` může spustit automatizace
  účtu (proto jen osoba s e-mailem i telefonem — „Povinný kontakt v5“). Testy `netlify/test_885_kontakty.mjs`,
  `src/test_885_kontakty_ui.js`; mutace [885].
  **#908 (rozhodnutí J. V. 16. 12. 2026, audit v16.12.2):** osoba nalezená podle e-mailu u JINÉ organizace nebo
  BEZ organizace (`PD_KO_CIZI`, příznak `cizi` v náhledu) se do dealu nepřidá jako účastník, nedoplní do pole
  kontaktu ani nenastaví jako hlavní osoba, dokud ji obchodník u řádku výslovně nezvolí (zaškrtnutí „přesto použít
  tuto osobu pro deal“ → `volby.cizi`; hlavní osoba / přepis pole u takové osoby bez volby 409 `volby`, volba
  u jiného řádku 409). Bez volby ji zápis vynechá (`pdKoZapisDeal`); sama osoba se nikdy nemění. Taková osoba
  sama kartu po odeslání nenabízí (jen `volitelne`). Mutace [908].

---

## SA6 — opravy nálezů auditů 16. a 17. 12. 2026 a čísla B auditu 20. 11. (#928, dávka SA6, 17. 12. 2026)

**Meze oddílu SA6 schválil J. V. kartou 21. 12. 2026.**

Zprávy: `podklady/revize/REVIZE_905_SA3_BEZPECNOSTNI_AUDIT_2026-12-16.md` (#909–#911) a
`podklady/kola/STAV_TEST_SA5_2026-12-17.md` (#925, #926). Nová čísla jen `#` (CLAUDE.md).

**Opraveno v #928 (kód, každé s testem a mutací):**
- **#925** — hromadný export Controllingu (`controlling_export.mjs`) vyřadí kalkulaci TEST, když ji relace nesmí
  vidět (`cdTestVidi`, #868): jméno souboru / číslo z rejstříku před čtením, obsah (TEST jen v hlavičce PROJ) po něm.
  Skrytá kalkulace je „mimo výběr“, ne mezi přeskočenými. Na ostrém webu ji vyveze jen administrátor.
- **#926 bod 1** — hlavička `controlling_export.mjs`: export smí administrátor a vedoucí (#923).
- **#926 bod 2** — **retence času po účtech 12 měsíců (J. V. kartou 17. 12. 2026).** Rozpad `cas/<číslo>.poUzivateli`
  nese `den` posledního přičtení; souhrn administrátora rozpad starší 12 měsíců nevrátí a v úložišti smaže. Součet
  zakázky { ock, proj } zůstává (bez e-mailu). Záznamy bez dne se počítají od 16. 12. 2026. **Mez:** mazání běží při
  otevření souhrnu analytiky (ne časovačem) — dokud ho nikdo neotevře, prošlý rozpad v úložišti leží dál (nikomu
  se neukazuje; záloha ho nese do příštího souhrnu). Zpětný zápis souhrnu i přičtení času jsou ve výhradním úseku
  klíče (`vyhradne`, revize FABLE 4 N2) a souhrn záznam před zápisem čte znovu; **mez:** mezi instancemi funkcí
  souběh zůstává (jako B158) — nejhůř se ztratí sekundy jednoho přičtení.
- **#925 doplněk (revize FABLE 4 N1):** kalkulace TEST podle jména a čísla vyřadí už výběr kandidátů, takže kurzor
  dávky (`dalsi`) ani počet `kandidatu` je vedoucímu neprozradí. Protokol exportů (`?protokol=1`) ukazuje vedoucímu
  i záznamy administrátora (kdo, počty zakázek a řádků) — jen počty; platí od #923. **Změněno v SA7 (J. V. kartou
  21. 12. 2026):** záznam nese roli autora; vedoucí vidí jen záznamy vedoucích, administrátor vše; záznam bez role
  (před #923) vidí jen administrátor.
- **#926 bod 3 / B277** — `Cross-Origin-Opener-Policy: same-origin` a `Cross-Origin-Resource-Policy: same-origin`
  (od SA7 21. 12. 2026 v `netlify/_headers` → `dist/_headers`; z `netlify.toml` je Netlify nedoručil, v toml být
  nesmí — dvojí hodnota by se spojila čárkou). Platí pro statické soubory, ne pro odpovědi `/api/*`. Náhled tisku (`window.open('')`) je téže stránky, `window.opener` mu zůstává. Zbytek B277
  (`upgrade-insecure-requests`, HSTS `preload`) **přijato**: web jde jen po https a HSTS ho drží.
- **#910 / B278** — Node 22.24.0 v `netlify.toml` i Actions (J. V. kartou 17. 12. 2026). `@netlify/blobs` 8.2.0
  zůstává (přechod na 11.x a podmíněný zápis pro plnou opravu B233 je samostatná úloha).
- **#911 bod 3** — vlastní strop těla `/api/pd/vazba` 16 kB a `POST /api/pd/neprenes` 8 kB (413).
- **#911 bod 4** — PoC `poc_IN_pipedrive_klient` čeká na `PD_CAS_LIMIT_MS` (7/7 ODOLNÉ).
- **#911 bod 5** — nadpis B288 a odkaz „mez B???“ v `pd_neprenes.mjs` opraveny.
- **B259 (audit)** — `jadroChyba` vrací obecnou větu; text výjimky jen do logu funkce.
- **B260 (audit)** — `emailPlatny` odmítne řídicí znaky a znaky nulové šířky.
- **B267 (audit)** — `pd_deal.mjs`: `org_id` / `person_id` z odpovědi do cesty jen jako kladné celé číslo.
- **B273 (audit)** — `docxgen.js`: `r:id` ze šablony se před `RegExp` escapuje (běžné `rIdN` beze změny dokumentu).
- **B262 (audit)** — `server/server.js` a `server/NASAZENI.md` nesou výslovné „nenasazovat (bez přihlášení)“; soubor
  zůstává jako historie (smazání = rozhodnutí J. V.).

**#911 bod 1 — PŘIJATO jako mez PN2 (pohodlí, ne zábrana):** skrytí značky „Pipedrive – nepřeneseno“ (`pn`) ostatním
platí jen v rejstříku (`GET /api/zakazky`). Detail `GET /api/zakazky?soubor=` vrací každému, kdo zakázku smí otevřít,
celé `pdNeprenes` (kdo, kdy, věty) — klient ho potřebuje (`odeslani_pd_ui.js`, `pn_ui.js`). Nejde o cizí data: jen
o záznam k zakázce, kterou uživatel stejně čte celou.
**#911 bod 2 — přijato:** `GET /api/pd/neprenes` je pomalé (prochází index zrcadel), ne nebezpečné.
**#911 bod 6 / B241, B242, B195, B253–B255** — dál vedené jako meze (beze změny).

**B108 / B281 — klouzavé okno počítadla pokusů (VĚDOMÁ MEZ, zapsáno #928).** Počítadlo neúspěšných přihlášení
(e-mail i adresa) se vynuluje až 15 minut po POSLEDNÍM neúspěchu (`pokusyStavKlic`, `POKUSY_OKNO_MS`), ne 15 minut
po prvním. Kdo z jedné adresy zkouší dál, zůstává nad limitem adresy (429) bez konce; kdo sdílí stejnou adresu
(firemní síť za jedním NAT), čeká s ním. Počítadlo e-mailu správné heslo nezastaví (B241), takže cizí člověk z jiné
adresy majiteli účet nezamkne. Proč zůstává: pevné okno by dávalo nový příděl pokusů každých 15 minut; brzda na okraji
Netlify (#172) je druhá vrstva.

**B279 (audit) — doplněk SEC-I9 (VĚDOMÁ MEZ):** CSP neudrží odvod dat po případném XSS navigací (`window.open`,
`location`) — CSP to neumí zakázat (`navigate-to` prohlížeče nepodporují). Zábranou zůstává escapování (`esc`,
`escJs`, hlídač `src/test_escape.js`); `fetch`, obrázek a formulář ven CSP blokuje.

### Čísla B auditu 20. 11. 2026 → význam v těchto mezích (#909)

Audit 20. 11. (`podklady/2026-11-20_BEZPECNOSTNI_AUDIT_v19.11.11.md`) přidělil B257–B283 souběžně s dávkami, které
čísla od B257 použily jinak. **„Audit B2xx“ a „mez B2xx“ jsou dvě různé věci**; nové nálezy dostávají jen `#`.

| číslo | v auditu 20. 11. | v těchto mezích | stav nálezu auditu (17. 12. 2026) |
|---|---|---|---|
| B257 | schválení slevy na id varianty, ne obsah | připomínky z aplikace (PR) | opraveno #930 (J. V. 21. 12.: propadne při růstu slevy v Kč) |
| B258 | rejstřík žádostí čte nejvýš 500 zakázek | potvrzení vazby webhooku (#723) | trvá, informativní — #930 |
| B259 | text výjimky jádra anonymovi | číslo PROJ po zámku (#724) | opraveno #928 |
| B260 | `emailPlatny` pustí řídicí znaky | — | opraveno #928 |
| B261 | profil jiného správce bez `hesloSpravce` | — | opraveno #930 (J. V. 21. 12.: heslo správce) |
| B262 | `server/server.js` bez přihlášení | — | zúženo #928 (označeno; smazání J. V.) |
| B263 | oddělení cookie test × ostrý shodou okolností | — | trvá, informativní — #930 |
| B264 | pohled zákazníka B nese snímek adresáta A | — | přijato jako mez (do dokumentu se netiskne) |
| B265 | kontrola úniku víc zákazníků zná 8 souborů | — | trvá, nástroje kola — #930 |
| B266 | obnova karet přijme nesouhlasný klíč | — | trvá, jen administrátor — #930 |
| B267 | id z odpovědi v cestě bez `Number()` | — | opraveno #928 |
| B268 | odkaz do dealu z hostitele požadavku bez `URL` | — | přijato (Netlify `URL` nastavuje vždy) |
| B269 | `pd_org_vitez` bez mutací | — | opraveno dřív (30 mutací) |
| B270–B272 | názvy ZIPu, pole počítače, strop XML | totéž (SA, 23. 11.) | opraveno 23. 11. |
| B273 | `r:id` do `RegExp` | — | opraveno #928 |
| B274 | hlídač escapování (`T`, `nahled_word.js`) | — | trvá, nástroje kola — #930 |
| B275 | kontrola údajů jen pro tagy | — | opraveno dřív (push všech větví) |
| B276 | PNG ve stromu nikdo nečte | číslo prodané nabídky (#727) | opraveno dřív (PNG v repu nejsou) |
| B277 | COOP/CORP, `upgrade-insecure-requests`, HSTS preload | okno čtení → zápis dealu (PV) | COOP/CORP #928, zbytek přijat |
| B278 | Node 22.23.2, blobs 8.2.0 | mez data nabídky (`zamek.kdy`) | Node #928 (#910); blobs zvlášť |
| B279 | CSP po XSS (navigace ven) | obsah Wordu u dealu (PO) | přijato jako mez (doplněk SEC-I9) |
| B280 | staré B34–B132 bez popisu | idempotence přiložení (PO) | uzavřeno #930 (původní audity dohledány na Disku, viz níže) |
| B281 | B108 nezapsaný mezi mezemi | okno čtení → zápis (jako B277) | opraveno #928 (B108 výše) |
| B282 | staré PoC hlásí falešné FAIL | — | zčásti #928 (B246); zbytek #930 |
| B283 | mutace vzorů B131 / B17 pro nové funkce | — | trvá, nástroje kola — #930 |

### #930 — B257, B261 opraveny, B280 uzavřeno (21. 12. 2026)

- **Audit B257 (#930) — schválení slevy kryje slevu jen do schválené částky v Kč (J. V. 21. 12. 2026).** Při schválení
  server orazí `schvalenoKc` = sleva v Kč té části z vlastního výpočtu (nikdy z těla požadavku; při uložení
  beze změny rozhodnutí se obnoví z uložené verze). Vzroste-li později sleva v Kč nad tuto částku o víc než
  1 Kč (`SCHV_KC_TOLERANCE`, zaokrouhlení), schválení nekryje (`schvalovaniSchvaleniKryje`): prohlížeč
  i server vrátí žádost na „čeká na schválení“, do ceny nejde, tisk s novým zámkem dostane 409 (D1)
  a kontrola dokumentu má zábranu. Totéž platí, když server místo stavu z prohlížeče vrací uložené schválení
  (B101, cizí žádost — revize poradce N1). Pokles a stejná částka schválení nechají. **Mez:** schválení uložená před
  opravou razítko nemají a drží jako dřív (až do nového rozhodnutí); zamčená varianta se nepřepočítává.
  Zvýšení ceníku, které zvedne základ, schválení také zruší (sleva v Kč vzroste). Testy
  `netlify/test_930_b257_b261.mjs`, `src/test_schvalovani.js`; PoC `poc_AZ_6_schvaleni_obsah` ODOLNÉ.
- **Audit B261 (#930) — profil a podpis jiného správce jen s heslem správce (J. V. 21. 12. 2026).** Rozšíření SEC-I7:
  akce `profil` a `podpis` na jiný účet s rolí Administrátor chtějí `hesloSpravce` (401 s kódem
  `hesloSpravce`); okno Účty se na heslo zeptá. Vlastní profil a účty jiných rolí heslo nechtějí.
- **Audit B280 (#930) — uzavřeno s citací.** Původní audity jsou na Disku J. V. (`*_kalkulator_BEZPECNOSTNI_AUDIT_*.md`):
  9. 9. 2026 v8.9.1 (B26–B44), 30. 9. v29.9.7 (B113–B117), 2. 10. v1.10.2 (B118–B125), 6. 10. v2.10.1
  (B126–B132). Stav čtením kódu 21. 12. 2026: **B34** (`/api/odhlaseni` bez kontroly původu) opraveno
  (`cizihoPuvodu`); **B36** (CI bez `permissions`, akce na značce) opraveno (`permissions`, SHA pin);
  **B37** (a) `no-store` u funkcí opraveno (SEC-I1), (b) navigační odvod = B279 audit, přijato;
  **B38** (zip bomb šablony) opraveno stropem rozbalení (`docxgen.js`, `SABLONA_XML_CAST_MAX`);
  **B40** (heslo ve `value` formuláře) informativní, přijato (po přihlášení se maže);
  **B41** (`cizihoPuvodu` bez `Host` fail-open) informativní, přijato (Netlify `Host` posílá vždy);
  **B132** (testy B118 jen s jednou variantou) informativní, kód správně; **B109** (popis B72
  v CHANGELOG) a **B110** pocházejí z auditu 29. 9. (B100–B112), který na Disku není — vedené jen jako
  „odložené B100–B110“ (`podklady/PROMPT_oprava_sesti_nalezu_v29.9.1.md`), bez dopadu; uzavírají se jako
  nedohledatelné.

## REP1 — noční odeslání exportu Controlling do Reporting CZ (#937, návrh 21. 12. 2026) — mez schválena J. V. 21. 12. 2026, kód zatím není

- **B291 — kalkulátor sám, bez člověka, posílá nákupní ceny a marže do Reporting CZ (pracovní číslo, přidělí koordinace).**
  Schváleno kartou J. V. 21. 12. 2026 ve vlákně #937, varianta „Ano, zamčené řídící varianty“.
  **Co:** list Řádky exportu Controlling (#447) jen pro **zamčené řídící varianty** (všechny stavy Pipedrive; stav dealu
  a ID dealu jsou sloupce, vyhrané si filtruje reporting), bez e-mailů a jmen uživatelů kalkulátoru.
  **Kam:** jen adresa instance reportingu potvrzená správcem (otázka R-Q10), pevně v kódu, HTTPS s ověřeným certifikátem;
  žádná adresa z nastavení ani z požadavku.
  **Jak:** plánovaná funkce, plný přepis zvoleného období; token a název vlákna jen v proměnných Netlify, v logu nikdy.
  **Kdo zapíná:** jen administrátor vypínačem v Nastavení → Controlling, výchozí VYPNUTO; každý běh v protokolu
  `controlling_exporty`. Reporting do kalkulátoru nic nepíše ani nečte. Testovací web posílá jen do testovacího
  souboru / vlákna reportingu, nebo je vypnutý. Návrh `podklady/NAVRH_REPORTING_CZ_2026-12-21.md`.
