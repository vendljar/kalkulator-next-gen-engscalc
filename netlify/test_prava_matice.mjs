/* ============================================================
 * KŘÍŽOVÁ MATICE OPRÁVNĚNÍ ONLINE VRSTVY (bezpečnostní audit 5. 8. 2026)
 *
 * PROČ TAHLE SADA EXISTUJE VEDLE test_funkce.mjs
 *
 * test_funkce.mjs ověřuje, že online vrstva DĚLÁ, co má: ceník se zveřejní,
 * zakázka se uloží, záloha se pořídí. Práva v ní jsou ověřená jen tam, kudy
 * zrovna vedla cesta příběhu — „obchodník NEspravuje uživatele", „záloha jen
 * pro administrátora". To je málo. Díra v právech nevzniká na cestě, kterou
 * jsme šli; vzniká na té, na kterou nikdo nesáhl.
 *
 * Tahle sada proto jde systematicky: KAŽDÁ serverová cesta × KAŽDÁ role
 * × nepřihlášený, jedno políčko = jeden test. Když někdo přidá funkci
 * a nezapíše ji do matice, spadne kontrola úplnosti na konci — matice se
 * porovnává se seznamem souborů ve `functions/`. Tím se drží pravidlo, že
 * nová cesta ven se nedá zavést mlčky.
 *
 * ROLE: Obchodník / Vedoucí / Administrátor (sdilene.mjs → ROLE).
 * Vedoucí dnes NEMÁ na serveru žádné právo navíc oproti obchodníkovi —
 * jeho role se uplatňuje jen ve schvalování slev v prohlížeči. Matice to
 * říká nahlas, aby se z toho nestal nepsaný předpoklad.
 *
 * ZT (8. 12. 2026): část rozdělené sady test_prava.mjs (řádky 227–790
 * původního souboru). Společná příprava je v netlify/pomoc_prava.mjs.
 * Spouští se `node netlify/test_prava_matice.mjs`.
 * ============================================================ */

import {
  konec, FIRMA, KOREN, UCTY, ZC, analytikaFn, cenikJinak, controllingExportFn, controllingFn, firma, funkceFn, get, ja, obnova, odhlaseni, pdDeal, pdDealy, pdNanecistoFn, pdNeprenesFn, pdOdeslaniFn, pdOrganizaceFn, pdZakaznikFn, pdPole, pdProdejFn, pdStavFn, pdVazbaFn, pdWebhookFn, popisy, post, prihlas, prihlaseni, pripominkyFn, program, readdirSync, require, resolve, sablonyFn, schvalovaniFn, slovnikFn, test, ulozena, uzivatele, vypocet, zakazkaCislo, zakazky, zakazniciFn, zakazniciZeZakazekFn, zaloha, zalohaDiskFn, zalohaVynuceno, zdravi, zobrazeni,
} from './pomoc_prava.mjs';

/* ============================================================
 * MATICE
 *
 * ocekavani: co má vrátit nepřihlášený / Obchodník / Vedoucí / Administrátor
 *   'ok'      → 2xx (akce se povoluje)
 *   401 / 403 → přesný stav (401 = nepřihlášen, 403 = nedostatečná role)
 *   'verejne' → cesta je veřejná ZÁMĚRNĚ (přihlašovací a stavové cesty)
 * ============================================================ */

const R = ['nepřihlášený', 'Obchodník', 'Vedoucí', 'Administrátor'];
const cookieRole = (r) => (r === 'nepřihlášený' ? null : UCTY[r].cookie);
/* Vlastní heslo role do pole `hesloSpravce` (B77, 13. 10. 2026) — matice se
 * ptá na ROLI, takže správce musí poslat správné heslo, aby řádek měřil
 * právo, a ne potvrzení heslem (to hlídá blok AUDIT B77 níž). */
const hesloRole = (r) => (UCTY[r] ? UCTY[r].heslo : '');

const PRIHLASENY_OK = { 'nepřihlášený': 401, 'Obchodník': 'ok', 'Vedoucí': 'ok', 'Administrátor': 'ok' };
const JEN_ADMIN = { 'nepřihlášený': 401, 'Obchodník': 403, 'Vedoucí': 403, 'Administrátor': 'ok' };
/* #923 (J. V. 16. 12. 2026): Controlling smí i vedoucí obchodu. */
const VEDOUCI_A_ADMIN = { 'nepřihlášený': 401, 'Obchodník': 403, 'Vedoucí': 'ok', 'Administrátor': 'ok' };

/* Šablona pro řádek zveřejnění: skutečný .docx (B99 — server obsah rozbalí
 * a zkontroluje; samotná hlavička „UEsDB" už neprojde). */
const DOCX_MATICE = Buffer.from(await require('../src/docxgen.js')
  .docxDokumentBlob('Šablona matice {{FIRMA_NAZEV}}', []).arrayBuffer()).toString('base64');
const MATICE = [
  { fn: zdravi, soubor: 'zdravi.mjs', nazev: 'zdraví (GET /api/zdravi)', metoda: 'GET',
    url: 'http://x/api/zdravi',
    proc: 'stavová cesta pro kontrolu, že server žije — nesmí nést nic z databáze',
    prava: { 'nepřihlášený': 'verejne', 'Obchodník': 'verejne', 'Vedoucí': 'verejne', 'Administrátor': 'verejne' } },

  { fn: prihlaseni, soubor: 'prihlaseni.mjs', nazev: 'přihlášení (POST /api/prihlaseni)', metoda: 'POST',
    url: 'http://x/api/prihlaseni', telo: () => ({ email: 'nikdo@example.com', heslo: 'ChybneHeslo1' }),
    proc: 'jediná cesta, která MUSÍ být otevřená všem — jinak se nikdo nepřihlásí',
    prava: { 'nepřihlášený': 401, 'Obchodník': 401, 'Vedoucí': 401, 'Administrátor': 401 },
    poznamka: 'se špatným heslem vrací 401 každému, i už přihlášenému' },

  { fn: odhlaseni, soubor: 'odhlaseni.mjs', nazev: 'odhlášení (POST /api/odhlaseni)', metoda: 'POST',
    url: 'http://x/api/odhlaseni', telo: () => ({}),
    proc: 'smazání cookie musí projít i nepřihlášenému — jinak by šlo uvíznout v rozbité relaci',
    prava: { 'nepřihlášený': 'verejne', 'Obchodník': 'verejne', 'Vedoucí': 'verejne', 'Administrátor': 'verejne' } },

  { fn: ja, soubor: 'ja.mjs', nazev: 'já (GET /api/ja)', metoda: 'GET', url: 'http://x/api/ja',
    proc: 'kdo je přihlášen — po obnovení stránky se tím obnovuje stav aplikace',
    prava: PRIHLASENY_OK },

  { fn: uzivatele, soubor: 'uzivatele.mjs', nazev: 'uživatelé — seznam (GET /api/uzivatele)', metoda: 'GET',
    url: 'http://x/api/uzivatele',
    proc: 'seznam kolegů s rolemi je interní údaj',
    prava: JEN_ADMIN },

  { fn: uzivatele, nazev: 'uživatelé — založení účtu (POST akce=zaloz)', metoda: 'POST',
    url: 'http://x/api/uzivatele',
    telo: (r) => ({ akce: 'zaloz', email: 'novy.' + r.replace(/\W/g, '') + '@example.com',
                    jmeno: 'Nový', role: 'Obchodník', heslo: 'NovyHeslo123' }),
    proc: 'zakládat účty smí jen administrátor — jinak by si kdokoli udělal druhý účet s vyšší rolí',
    prava: JEN_ADMIN },

  { fn: uzivatele, nazev: 'uživatelé — reset cizího hesla (POST akce=heslo)', metoda: 'POST',
    url: 'http://x/api/uzivatele',
    telo: (r) => ({ akce: 'heslo', email: 'terc@example.com', heslo: 'ResetHeslo123', hesloSpravce: hesloRole(r) }),
    proc: 'rozhodnutí 3. 8. 2026: reset hesla dělá vždy administrátor',
    prava: JEN_ADMIN },

  { fn: uzivatele, nazev: 'uživatelé — založení správce (POST akce=zaloz, role Administrátor)', metoda: 'POST',
    url: 'http://x/api/uzivatele',
    telo: (r) => ({ akce: 'zaloz', email: 'novy.spravce.' + r.replace(/\W/g, '') + '@example.com',
                    jmeno: 'Nový správce', role: 'Administrátor', heslo: 'NovyHeslo123', hesloSpravce: hesloRole(r) }),
    proc: 'nový správcovský účet je klíč od celé aplikace (B77: i s vlastním heslem zakládajícího)',
    prava: JEN_ADMIN },

  { fn: uzivatele, nazev: 'uživatelé — povýšení na Administrátora (POST akce=role)', metoda: 'POST',
    url: 'http://x/api/uzivatele',
    telo: (r) => ({ akce: 'role', email: 'povys.terc@example.com', role: 'Administrátor', hesloSpravce: hesloRole(r) }),
    proc: 'povýšení na správce je převzetí aplikace (B77: i s vlastním heslem povyšujícího)',
    prava: JEN_ADMIN },

  { fn: uzivatele, nazev: 'uživatelé — změna role (POST akce=role)', metoda: 'POST',
    url: 'http://x/api/uzivatele',
    telo: () => ({ akce: 'role', email: 'terc@example.com', role: 'Obchodník' }),
    proc: 'povýšení sebe sama je klasická cesta k převzetí aplikace',
    prava: JEN_ADMIN },

  { fn: uzivatele, nazev: 'uživatelé — zapnutí/vypnutí účtu (POST akce=aktivni)', metoda: 'POST',
    url: 'http://x/api/uzivatele',
    telo: () => ({ akce: 'aktivni', email: 'terc@example.com', aktivni: true }),
    proc: 'vypnutím cizího účtu by šlo vyřadit kolegu z práce',
    prava: JEN_ADMIN },

  /* Mazání účtu (11. 8. 2026). V matici je schválně vedle archivace a převodu:
   * je to nejsilnější akce nad cizím účtem a jediná nevratná — kdyby ji směl
   * kdokoli, dal by se kolega odstranit z firmy jedním požadavkem. Role se
   * kontroluje dřív než existence účtu, takže první tři průchody účet nesmažou. */
  { fn: uzivatele, nazev: 'uživatelé — smazání účtu (POST akce=smaz)', metoda: 'POST',
    url: 'http://x/api/uzivatele',
    telo: () => ({ akce: 'smaz', email: 'smaz.terc@example.com' }),
    proc: 'nevratné odstranění kolegy z databáze patří jen administrátorovi',
    prava: JEN_ADMIN },

  { fn: uzivatele, nazev: 'moje heslo (POST akce=mojeheslo)', metoda: 'POST',
    url: 'http://x/api/uzivatele',
    telo: (r) => (r === 'nepřihlášený'
      ? { akce: 'mojeheslo', stare: 'CokoliHeslo1', nove: 'CokoliHeslo2' }
      : { akce: 'mojeheslo', stare: UCTY[r].heslo, nove: UCTY[r].heslo }),
    proc: 'vlastní heslo si mění každý sám, ale jen se znalostí toho starého',
    prava: PRIHLASENY_OK },

  /* Profil a podpis (#145): údaje, kterými se člověk podepisuje pod cenovou
   * nabídkou. Svoje si spravuje každý sám — kdyby to musel dělat správce,
   * v praxi by se telefon nezměnil nikdy a z nabídek by odcházel starý
   * kontakt. Cizí profil je JEN_ADMIN a hlídá ho samostatná sada
   * (netlify/test_profil.mjs), protože se pozná až podle pole `email`. */
  { fn: uzivatele, nazev: 'můj profil — titul, funkce, telefon (POST akce=profil)', metoda: 'POST',
    url: 'http://x/api/uzivatele',
    telo: () => ({ akce: 'profil', titul: 'Ing.', funkce: 'Obchodní technik',
                   telefon: '+420 602 000 000' }),
    proc: 'jméno a kontakt pod nabídkou patří tomu, kdo ji dělal — musí si je změnit sám',
    prava: PRIHLASENY_OK },

  /* Úprava existujícího účtu správcem (#UE, J. V. 18. 11. 2026, tlačítko
   * Upravit…): titul, jméno, funkce a telefon CIZÍHO účtu — jen správce.
   * Obchodník ani vedoucí by jinak přepsali jméno kolegy pod jeho nabídkami. */
  { fn: uzivatele, nazev: 'úprava cizího účtu — titul, jméno, funkce, telefon (POST akce=profil s e-mailem)', metoda: 'POST',
    url: 'http://x/api/uzivatele',
    telo: () => ({ akce: 'profil', email: 'terc@example.com', titul: 'Ing.', jmeno: 'Terč Upravený',
                   funkce: 'Obchodní technik', telefon: '+420 000 000 001' }),
    proc: 'jméno a kontakt kolegy pod jeho nabídkami opraví jen správce',
    prava: JEN_ADMIN },

  { fn: uzivatele, nazev: 'můj podpis s razítkem (POST akce=podpis)', metoda: 'POST',
    url: 'http://x/api/uzivatele',
    telo: () => ({ akce: 'podpis', obrazek: '' }),
    proc: 'sken podpisu je osobní věc — nahrát ho smí každý jen sám sobě',
    prava: PRIHLASENY_OK },

  { fn: program, soubor: 'program.mjs', nazev: 'program — čtení ceníku (GET /api/program)', metoda: 'GET',
    url: 'http://x/api/program',
    proc: 'platný ceník potřebuje ke kalkulaci každý obchodník',
    prava: PRIHLASENY_OK },

  { fn: program, nazev: 'program — zveřejnění ceníku (POST /api/program)', metoda: 'POST',
    url: 'http://x/api/program',
    telo: () => ({ cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), slevy: { minMarze: 0.1 } }),
    proc: 'pravidlo: platný ceník smí zveřejnit jen administrátor',
    prava: JEN_ADMIN },

  { fn: firma, soubor: 'firma.mjs', nazev: 'firma — čtení údajů (GET /api/firma)', metoda: 'GET',
    url: 'http://x/api/firma',
    proc: 'hlavičku nabídky potřebuje každý, kdo nabídku tiskne',
    prava: PRIHLASENY_OK },

  /* Vypínače zkušebních funkcí (VS #570, 10. 11. 2026): číst je musí každý
   * (aplikace podle nich ukáže rozhraní víc šachet), přepnout jen správce.
   * Tělo vypíná — matice tím nic nezapne. */
  { fn: funkceFn, soubor: 'funkce.mjs', nazev: 'funkce — čtení vypínačů (GET /api/funkce)', metoda: 'GET',
    url: 'http://x/api/funkce',
    proc: 'aplikace podle vypínače ukáže nebo schová zkušební funkci každému přihlášenému',
    prava: PRIHLASENY_OK },

  { fn: funkceFn, nazev: 'funkce — přepnutí vypínače (POST /api/funkce)', metoda: 'POST',
    url: 'http://x/api/funkce',
    telo: () => ({ viceSachet: false }),
    proc: 'zkušební funkci (víc šachet v nabídce) zapíná pro celý program jen administrátor',
    prava: JEN_ADMIN },

  { fn: firma, nazev: 'firma — zveřejnění údajů (POST /api/firma)', metoda: 'POST',
    url: 'http://x/api/firma',
    telo: (r) => ({ udaje: { ...FIRMA, nazev: FIRMA.nazev + ' / ' + r } }),
    proc: 'firemní údaje jdou do hlavičky každé nabídky — mění je jen administrátor',
    prava: JEN_ADMIN },

  /* Matice zobrazení (#136). Záměrně stejná dvojice práv jako u firmy: číst ji
   * musí i obchodník — právě jemu podle ní rozhraní schová sloupce a záložky,
   * a kdyby ji nedostal, viděl by výchozí (nejpřísnější) stav a administrátor
   * by mu nic nepřidělil. Zapisovat ji smí jen administrátor: je to rozhodnutí
   * za celou firmu, ne osobní předvolba. */
  /* Seznam zákazníků (#162, 20. 8. 2026). Kartu vyplňuje obchodník přímo
   * u zákazníka, takže číst i zapisovat smí každý přihlášený; MAZAT jen
   * administrátor — se smazanou kartou zmizí i všechno, co si u toho
   * zákazníka někdo jednou dohledal. */
  { fn: zakazniciFn, soubor: 'zakaznici.mjs', nazev: 'zákazníci — seznam (GET /api/zakaznici)', metoda: 'GET',
    url: 'http://x/api/zakaznici',
    proc: 'kontakty a zástupci zákazníků jsou interní údaj, ale potřebuje je každý, kdo dělá nabídku',
    prava: PRIHLASENY_OK },

  { fn: zakazniciFn, nazev: 'zákazníci — uložení karty (POST /api/zakaznici)', metoda: 'POST',
    url: 'http://x/api/zakaznici',
    telo: () => ({ zakaznik: { nazev: 'Zkušební zákazník', ico: '12345679' } }),
    proc: 'kartu zakládá obchodník u zákazníka — kdyby na to potřeboval admina, nevznikla by; cizí kartu mění jen autor a administrátor, ostatním se úprava uloží jako návrh (B234, test níž)',
    prava: PRIHLASENY_OK },

  { fn: zakazniciFn, nazev: 'zákazníci — smazání karty (DELETE /api/zakaznici)', metoda: 'DELETE',
    url: 'http://x/api/zakaznici?klic=12345679',
    proc: 'smazaná karta bere s sebou i dohledané údaje — nevratné, proto jen administrátor',
    prava: JEN_ADMIN },

  /* ZK #755 (24. 11. 2026): hromadné naplnění databáze zákazníků ze zakázek
   * podle ARES — čte VŠECHNY zakázky a ptá se ARES, proto jen administrátor.
   * V matici jen volání bez dotazu do ARES (zrušení náhledu, zápis s cizím
   * id = 409); náhled a zápis hlídá netlify/test_zk_zakaznici_ze_zakazek.mjs. */
  { fn: zakazniciZeZakazekFn, soubor: 'zakaznici_ze_zakazek.mjs', nazev: 'zákazníci ze zakázek — stav a protokol (GET /api/zakaznici-ze-zakazek)',
    metoda: 'GET', url: 'http://x/api/zakaznici-ze-zakazek',
    proc: 'náhled nese firmy ze všech zakázek — jen administrátor',
    prava: JEN_ADMIN },
  { fn: zakazniciZeZakazekFn, nazev: 'zákazníci ze zakázek — zrušení náhledu (POST akce=zrusit)',
    metoda: 'POST', url: 'http://x/api/zakaznici-ze-zakazek', telo: () => ({ akce: 'zrusit' }),
    proc: 'hromadná akce nad databází zákazníků — jen administrátor',
    prava: JEN_ADMIN },
  { fn: zakazniciZeZakazekFn, nazev: 'zákazníci ze zakázek — zápis karet (POST akce=zalozit, cizí id)',
    metoda: 'POST', url: 'http://x/api/zakaznici-ze-zakazek', telo: () => ({ akce: 'zalozit', id: 'neexistuje' }),
    proc: 'hromadné založení karet jen administrátor (409 = náhled neexistuje)',
    prava: { 'nepřihlášený': 401, 'Obchodník': 403, 'Vedoucí': 403, 'Administrátor': 409 } },

  { fn: zobrazeni, soubor: 'zobrazeni.mjs', nazev: 'zobrazení — čtení matice (GET /api/zobrazeni)', metoda: 'GET',
    url: 'http://x/api/zobrazeni',
    proc: 'podle matice si rozhraní skládá sám prohlížeč — potřebuje ji každý přihlášený',
    prava: PRIHLASENY_OK },

  { fn: zobrazeni, nazev: 'zobrazení — zveřejnění matice (POST /api/zobrazeni)', metoda: 'POST',
    url: 'http://x/api/zobrazeni',
    telo: (r) => ({ matice: { 'tab.detail': { 'Obchodník': false, 'Vedoucí': true } }, hesloSpravce: hesloRole(r) }),
    proc: 'kdo co v aplikaci vidí, rozhoduje administrátor za celou firmu',
    prava: JEN_ADMIN },

  { fn: popisy, soubor: 'popisy.mjs', nazev: 'dodatkové texty — čtení (GET /api/popisy)', metoda: 'GET',
    url: 'http://x/api/popisy',
    proc: 'texty se vlévají do výchozího ceníku při přihlášení — potřebuje je každý přihlášený',
    prava: PRIHLASENY_OK },

  { fn: popisy, nazev: 'dodatkové texty — uložení pro celou aplikaci (POST /api/popisy)', metoda: 'POST',
    url: 'http://x/api/popisy',
    telo: () => ({ texty: { 'Sklo VSG s mléčnou fólií': 'Provedení vnějších skel.' } }),
    proc: 'text se předvyplní do nabídek všech obchodníků — zadat ho smí jen administrátor '
      + '(zadání J. V. 22. 9. 2026: ostatní ho smí ve své zakázce upravit, trvale přepsat ne)',
    prava: JEN_ADMIN },

  /* Zveřejněný slovník překladů (#401, 12. 10. 2026) — stejná dvojice práv
   * jako ceník: číst každý přihlášený, zveřejnit jen administrátor. */
  { fn: slovnikFn, soubor: 'slovnik.mjs', nazev: 'slovník — čtení platné verze (GET /api/slovnik)', metoda: 'GET',
    url: 'http://x/api/slovnik',
    proc: 'platným slovníkem překládá každý, kdo tiskne cizojazyčnou nabídku',
    prava: PRIHLASENY_OK },

  { fn: slovnikFn, nazev: 'slovník — zveřejnění (POST /api/slovnik)', metoda: 'POST',
    url: 'http://x/api/slovnik',
    telo: (r) => ({ hesla: { 'Zkušební heslo matice': ['Matrix test ' + r, '', ''] }, poznamka: 'matice' }),
    proc: 'zveřejněný slovník překládá nabídky všech — mění ho jen administrátor (zadání J. V. 12. 10. 2026: „jako ceník")',
    prava: JEN_ADMIN },

  /* Controlling (#447, C1): číselník nákladových skupin a mapování klíčů
   * ceníku — čtení i zápis vedoucí a administrátor (#923, J. V. 16. 12. 2026; dřív jen administrátor, J7). */
  { fn: controllingFn, soubor: 'controlling.mjs', nazev: 'controlling — čtení (GET /api/controlling)', metoda: 'GET',
    url: 'http://x/api/controlling',
    proc: 'controlling a export předkalkulace jsou pro vedoucího a správce (#923, 16. 12. 2026)',
    prava: VEDOUCI_A_ADMIN },

  { fn: controllingFn, nazev: 'controlling — zápis (POST /api/controlling)', metoda: 'POST',
    url: 'http://x/api/controlling',
    telo: (r) => { const d = require('../src/controlling.js').ctrlVychozi();
      d.skupiny[0].nazev = 'Cestovné ' + r; return { data: d, poznamka: 'matice' }; },
    proc: 'mapování určuje, do které kapitoly controllingu jde který náklad — mění ho vedoucí a administrátor (#923)',
    prava: VEDOUCI_A_ADMIN },

  /* C3 (21. 10. 2026): hromadný export předkalkulace za období a protokol
   * exportů — nákupní ceny a marže celé firmy, vedoucí a administrátor (#923). */
  { fn: controllingExportFn, soubor: 'controlling_export.mjs', nazev: 'controlling — hromadný export (GET /api/controlling/export)', metoda: 'GET',
    url: 'http://x/api/controlling/export?od=2026-10-01&do=2026-10-31',
    proc: 'export nese nákupní ceny a marže všech odeslaných nabídek za období — vedoucí a správce (#923, J. V. 16. 12. 2026)',
    prava: VEDOUCI_A_ADMIN },

  { fn: controllingExportFn, nazev: 'controlling — protokol exportů (GET /api/controlling/export?protokol=1)', metoda: 'GET',
    url: 'http://x/api/controlling/export?protokol=1',
    proc: 'protokol říká, kdo si kdy vyvezl náklady — vidí ho vedoucí a správce',
    prava: VEDOUCI_A_ADMIN },

  { fn: zakazky, soubor: 'zakazky.mjs', nazev: 'zakázky — rejstřík (GET /api/zakazky)', metoda: 'GET',
    url: 'http://x/api/zakazky',
    proc: 'společná databáze zakázek firmy — vidí do ní každý přihlášený',
    prava: PRIHLASENY_OK },

  { fn: zakazky, nazev: 'zakázky — načtení jedné (GET /api/zakazky?soubor=…)', metoda: 'GET',
    url: 'http://x/api/zakazky?soubor=' + encodeURIComponent(ulozena.soubor),
    proc: 'zakázky se ve firmě sdílejí; omezení „jen své" nikdo nezadal',
    prava: PRIHLASENY_OK },

  { fn: zakazky, nazev: 'zakázky — uložení (POST /api/zakazky)', metoda: 'POST',
    url: 'http://x/api/zakazky',
    telo: (r) => ({ zakazka: zakazkaCislo('2026 - OPR - CN - 09' + (10 + R.indexOf(r))) }),
    proc: 'ukládat zakázky je běžná práce obchodníka',
    prava: PRIHLASENY_OK },

  /* Mazání zakázek (21. 8. 2026). Smazaná kalkulace je pryč i s historií
   * cen — proto jako jediná operace nad zakázkami JEN ADMINISTRÁTOR. */
  { fn: zakazky, nazev: 'zakázky — smazání (DELETE /api/zakazky?soubor=…)', metoda: 'DELETE',
    url: 'http://x/api/zakazky?soubor=neexistujici-zakazka.json',
    proc: 'smazaná zakázka je pryč i s historií cen; rozhodnutí patří administrátorovi',
    prava: JEN_ADMIN },

  { fn: vypocet, soubor: 'vypocet.mjs', nazev: 'výpočet (POST /api/vypocet)', metoda: 'POST',
    url: 'http://x/api/vypocet',
    telo: () => ({ zakazka: zakazkaCislo('2026 - OPR - CN - 0999'), program: {} }),
    proc: 'serverový výpočet je práce navíc pro server a patří dovnitř aplikace, ne ven',
    prava: PRIHLASENY_OK },

  { fn: zaloha, soubor: 'zaloha.mjs', nazev: 'záloha ke stažení (GET /api/zaloha)', metoda: 'GET',
    url: 'http://x/api/zaloha',
    proc: 'jedním požadavkem vydá celou databázi — nejcitlivější cesta v aplikaci',
    prava: JEN_ADMIN },

  { fn: zalohaVynuceno, soubor: 'zaloha_vynuceno.mjs', nazev: 'vynucená záloha — přehled (GET /api/zaloha_vynuceno)',
    metoda: 'GET', url: 'http://x/api/zaloha_vynuceno',
    proc: 'kdy naposledy vznikla záloha je provozní údaj správce',
    prava: JEN_ADMIN },

  { fn: zalohaVynuceno, nazev: 'vynucená záloha — pořízení (POST /api/zaloha_vynuceno)', metoda: 'POST',
    url: 'http://x/api/zaloha_vynuceno', telo: () => ({ duvod: 'matice' }),
    proc: 'zálohu vyvolává správce; běžný uživatel by tím jen zatěžoval server',
    prava: JEN_ADMIN },

  /* Obnova databáze ze zálohy (7. 9. 2026). Matice posílá jen NÁHLED nad
   * prázdnou zálohou — ten nic nezapíše, a přesto musí být jen pro správce:
   * i náhled prozradí, co v databázi je a co ne. */
  { fn: obnova, soubor: 'obnova.mjs', nazev: 'obnova databáze — náhled (POST /api/obnova)', metoda: 'POST',
    url: 'http://x/api/obnova',
    telo: () => ({ nahled: true, rezim: 'doplnit',
                   zdroj: { soubor: { porizena: new Date().toISOString(), zakazky: {} } } }),
    proc: 'jedním požadavkem přepíše celou databázi — opak zálohy a stejně citlivá cesta',
    prava: JEN_ADMIN },


  /* Napojení na Pipedrive (#16). Od B80 (15. 10. 2026) jen s právem z matice
   * zobrazení `crm.pipedrive`; výchozí matice ho dává všem (rozhodnutí J. V.
   * 15. 10. 2026, v15.10.7). Odebrané právo, původ a strop načtení hlídá
   * netlify/test_pd_pristup.mjs.
   * V téhle sadě není nastavené napojení, takže funkce odpovídají „napojení
   * není nastavené" — a právě to je i jejich zkouška: bez tokenu se nesmí
   * rozbít ani prozradit, jestli token vůbec existuje. */
  { fn: pdDealy, soubor: 'pd_dealy.mjs', nazev: 'Pipedrive — seznam případů (GET /api/pd/dealy)',
    metoda: 'GET', url: 'http://x/api/pd/dealy',
    proc: 'seznam případů z CRM s právem crm.pipedrive (B80) — výchozí matice ho dává všem',
    prava: PRIHLASENY_OK },

  { fn: pdDeal, soubor: 'pd_deal.mjs', nazev: 'Pipedrive — detail případu (GET /api/pd/deal)',
    metoda: 'GET', url: 'http://x/api/pd/deal?id=1',
    proc: 'detail nese kontakty objednatele (B80) — s právem crm.pipedrive, výchozí všem',
    prava: PRIHLASENY_OK },

  /* Sdílený rejstřík žádostí o slevu (#102). Čte ho každý přihlášený —
   * rozhodnutí z 10. 8. 2026 zní, že všichni vidí všechny zakázky (#103),
   * a rejstřík navíc nenese žádnou částku. Rozhodovat o žádosti je jiná věc:
   * to hlídá strop role. */
  { fn: schvalovaniFn, soubor: 'schvalovani.mjs',
    nazev: 'schvalování — sdílený rejstřík (GET /api/schvalovani)',
    metoda: 'GET', url: 'http://x/api/schvalovani',
    proc: 'schvalovatel musí vidět, že někde vznikla žádost, aniž by tu zakázku otevíral',
    prava: PRIHLASENY_OK },

  /* Stav dealu Pipedrive u zakázky (P1, 22. 10. 2026): vidí ho každý, kdo
   * vidí zakázku — bez práva crm.pipedrive; deal id bere server z uložené
   * zakázky. Podrobnosti hlídá test_pd_stav.mjs. */
  { fn: pdStavFn, soubor: 'pd_stav.mjs', nazev: 'Pipedrive — stav dealu zakázky (GET /api/pd/stav)',
    metoda: 'GET', url: 'http://x/api/pd/stav?soubor=' + encodeURIComponent(ulozena.soubor),
    proc: 'jen { status, nacteno } dealu uložené zakázky — informace pro všechny, kdo zakázku vidí',
    prava: PRIHLASENY_OK },

  { fn: pdPole, soubor: 'pd_pole.mjs', nazev: 'Pipedrive — mapa vlastních polí (GET /api/pd/pole)',
    metoda: 'GET', url: 'http://x/api/pd/pole',
    proc: 'přehled mapy polí v Nastavení — hashe polí CRM jen pro správce (#114, 26. 10. 2026)',
    prava: JEN_ADMIN },

  /* Suchý běh zápisu do Pipedrive (#536, 27. 10. 2026): jen čte, nic
   * neodesílá; s právem crm.pipedrive jako ostatní čtení z CRM. Bez napojení
   * odpovídá podle dohodnuté tabulky polí. Podrobnosti test_pd_nanecisto.mjs. */
  { fn: pdNanecistoFn, soubor: 'pd_nanecisto.mjs', nazev: 'Pipedrive — suchý běh zápisu (POST /api/pd/nanecisto)',
    metoda: 'POST', url: 'http://x/api/pd/nanecisto',
    telo: () => ({ strany: { ock: { hodnoty: { splatnostDni: '14', cisloCN: 'CN-1' } } } }),
    proc: 'náhled „co by se zapsalo" k zakázce — s právem crm.pipedrive, výchozí všem; do CRM nic nepíše',
    prava: PRIHLASENY_OK },

  /* Webhook „Vygenerovat nabídku" (#553, 3. 11. 2026): volá ho Pipedrive, ne
   * prohlížeč — místo relace tajný klíč v hlavičce. Cookie žádné role nestačí:
   * bez klíče 401 každému. Podrobnosti test_553_webhook.mjs. */
  { fn: pdWebhookFn, soubor: 'pd_webhook.mjs', nazev: 'Pipedrive — webhook Vygenerovat nabídku (POST /api/pd/webhook)',
    metoda: 'POST', url: 'http://x/api/pd/webhook', telo: () => ({ dealId: 1 }),
    proc: 'zakládá kalkulace z dealu — chrání ho klíč PIPEDRIVE_WEBHOOK_KLIC, relace ne',
    prava: { 'nepřihlášený': 401, 'Obchodník': 401, 'Vedoucí': 401, 'Administrátor': 401 } },

  /* Vazba z webhooku (K40c #581): V pořádku jen administrátor (RA #723), Vazba je
   * chybná každý přihlášený, zrušení jen autor zakázky a administrátor (rozhoduje
   * uložená zakázka). Tady zakázka vazbu nemá → 409 všem přihlášeným.
   * Podrobnosti netlify/test_k40c_webhook.mjs. */
  { fn: pdVazbaFn, soubor: 'pd_vazba.mjs', nazev: 'Pipedrive — vazba z webhooku (POST /api/pd/vazba)',
    metoda: 'POST', url: 'http://x/api/pd/vazba', telo: () => ({ soubor: ulozena.soubor, akce: 'potvrdit' }),
    proc: 'potvrzení, nahlášení a zrušení vazby kalkulace na deal z webhooku',
    prava: { 'nepřihlášený': 401, 'Obchodník': 409, 'Vedoucí': 409, 'Administrátor': 409 } },
  /* Oprava firmy v Pipedrive podle ARES (K40c #581, B209): právo Pipedrive
   * z matice (B80) a k tomu autor zakázky nebo administrátor. */
  { fn: pdOrganizaceFn, soubor: 'pd_organizace.mjs', nazev: 'Pipedrive — oprava firmy podle ARES (POST /api/pd/organizace)',
    metoda: 'POST', url: 'http://x/api/pd/organizace', telo: () => ({ soubor: ulozena.soubor, akce: 'nahled' }),
    proc: 'zápis názvu, adresy a DIČ organizace dealu po potvrzení — autor zakázky a administrátor s právem Pipedrive',
    prava: { 'nepřihlášený': 401, 'Obchodník': 403, 'Vedoucí': 403, 'Administrátor': 409 } },
  /* Zápis prodeje do dealu (PV #597): právo Pipedrive z matice (B80) a k tomu
   * prodaná zakázka (kdo prodal, autor, vedoucí, administrátor). Tady zakázka
   * prodaná není → 409 všem přihlášeným s právem.
   * Podrobnosti netlify/test_pv_597_zapis.mjs. */
  { fn: pdProdejFn, soubor: 'pd_prodej.mjs', nazev: 'Pipedrive — zápis prodeje do dealu (POST /api/pd/prodej)',
    metoda: 'POST', url: 'http://x/api/pd/prodej', telo: () => ({ soubor: ulozena.soubor, akce: 'nahled' }),
    proc: 'po Prodáno a potvrzení obchodníkem zapíše krycí list, hodnotu a fázi dealu — s právem Pipedrive',
    prava: { 'nepřihlášený': 401, 'Obchodník': 409, 'Vedoucí': 409, 'Administrátor': 409 } },
  /* Další zákazník v Pipedrive (#849, B288): právo Pipedrive z matice (B80), vypínač
   * „Víc zákazníků“ a zakázka s dalším zákazníkem, kterému odešla nabídka (autor, kdo
   * odeslal, vedoucí, administrátor). Tady vypínač / zákazník chybí → 409 všem s právem.
   * Podrobnosti netlify/test_849_zakaznik.mjs. */
  { fn: pdZakaznikFn, soubor: 'pd_zakaznik.mjs', nazev: 'Pipedrive — další zákazník: organizace a osoby (POST /api/pd/zakaznik)',
    metoda: 'POST', url: 'http://x/api/pd/zakaznik', telo: () => ({ soubor: ulozena.soubor, zakaznik: 'z2', akce: 'nahled' }),
    proc: 'po odeslání nabídky dalšímu zákazníkovi a potvrzení založí jeho organizaci a osoby v Pipedrive — s právem Pipedrive',
    prava: { 'nepřihlášený': 401, 'Obchodník': 409, 'Vedoucí': 409, 'Administrátor': 409 } },
  /* Zápis odeslání nabídky do dealu (PO #116): právo Pipedrive z matice (B80)
   * a k tomu odeslaná varianta (autor, kdo odeslal, vedoucí, administrátor).
   * Tady varianta v zakázce není → 404 všem přihlášeným s právem.
   * Podrobnosti netlify/test_po_116_odeslani.mjs. */
  { fn: pdOdeslaniFn, soubor: 'pd_odeslani.mjs', nazev: 'Pipedrive — zápis odeslání nabídky do dealu (POST /api/pd/odeslani)',
    metoda: 'POST', url: 'http://x/api/pd/odeslani', telo: () => ({ soubor: ulozena.soubor, varianta: 'neni', zamekKdy: 'x', akce: 'nahled' }),
    proc: 'po prvním tisku cenové nabídky a potvrzení obchodníkem zapíše krycí list, hodnotu, fázi, poznámku a Word k dealu — s právem Pipedrive',
    prava: { 'nepřihlášený': 401, 'Obchodník': 404, 'Vedoucí': 404, 'Administrátor': 404 } },

  /* #857 PN1: „Pipedrive – nepřeneseno“ — seznam čte každý přihlášený (obchodník jen své
   * zakázky), zrušit smí vedoucí a administrátor. Tady záznam neexistuje → 404 správcům,
   * 403 obchodníkovi. Podrobnosti netlify/test_pn_neprenes.mjs. */
  { fn: pdNeprenesFn, soubor: 'pd_neprenes.mjs', nazev: 'Pipedrive – nepřeneseno — seznam (GET /api/pd/neprenes)',
    metoda: 'GET', url: 'http://x/api/pd/neprenes',
    proc: 'seznam nepřenesených zápisů — obchodník vidí své zakázky, vedoucí a administrátor všechny',
    prava: PRIHLASENY_OK },
  { fn: pdNeprenesFn, nazev: 'Pipedrive – nepřeneseno — zrušení (POST akce=zrusit)',
    metoda: 'POST', url: 'http://x/api/pd/neprenes', telo: () => ({ akce: 'zrusit', soubor: ulozena.soubor, id: 'PN-99', duvod: 'zrušení v testu práv' }),
    proc: 'zrušit záznam smí jen vedoucí nebo administrátor (s důvodem)',
    prava: { 'nepřihlášený': 401, 'Obchodník': 403, 'Vedoucí': 404, 'Administrátor': 404 } },

  /* Noční kopie na Disk skriptem Apps Script (#577 AS, 10. 11. 2026): volá ji
   * skript v Google účtu správce s tokenem KNG_DISK_TOKEN v hlavičce
   * Authorization — relace žádné role nestačí (403, ani administrátorovi).
   * Podrobnosti netlify/test_577_kopie_skript.mjs. */
  { fn: zalohaDiskFn, soubor: 'zaloha_disk.mjs', nazev: 'kopie na Disk skriptem — metadata (GET /api/zaloha_disk)',
    metoda: 'GET', url: 'http://x/api/zaloha_disk',
    proc: 'vydává noční zálohu celé databáze — chrání ji token KNG_DISK_TOKEN, relace ne',
    prava: { 'nepřihlášený': 403, 'Obchodník': 403, 'Vedoucí': 403, 'Administrátor': 403 } },
  { fn: zalohaDiskFn, nazev: 'kopie na Disk skriptem — potvrzení (POST akce=potvrdit)',
    metoda: 'POST', url: 'http://x/api/zaloha_disk', telo: () => ({ akce: 'potvrdit', kopie: {} }),
    proc: 'záznam kopie odemyká retenci záloh — jen token skriptu',
    prava: { 'nepřihlášený': 403, 'Obchodník': 403, 'Vedoucí': 403, 'Administrátor': 403 } },

  /* Centrální šablony dokumentů (#139). Číst smí každý přihlášený — obchodník
   * z platné šablony tiskne. Zveřejnit a přepínat režim smí JEN administrátor:
   * kdyby šablonu mohl vyměnit kdokoli, celé centrální řízení by nic neřídilo. */
  { fn: sablonyFn, soubor: 'sablony.mjs', nazev: 'šablony — rejstřík (GET /api/sablony)',
    metoda: 'GET', url: 'http://x/api/sablony',
    proc: 'obchodník tiskne z platné šablony, musí ji tedy umět stáhnout',
    prava: PRIHLASENY_OK },

  { fn: sablonyFn, soubor: 'sablony.mjs', nazev: 'šablony — zveřejnění (POST /api/sablony)',
    metoda: 'POST', url: 'http://x/api/sablony',
    telo: () => ({ akce: 'zverejnit', typ: 'nabidka', nazev: 'x.docx', data: DOCX_MATICE }),
    proc: 'výměna šablony mění dokumenty celé firmy — to je rozhodnutí administrátora',
    prava: JEN_ADMIN },

  { fn: sablonyFn, soubor: 'sablony.mjs', nazev: 'šablony — přepnutí režimu (POST /api/sablony)',
    metoda: 'POST', url: 'http://x/api/sablony',
    telo: () => ({ akce: 'rezim', rezim: 'mekky' }),
    proc: 'měkký režim vypíná záruku „nikdo netiskne ze staré verze" — jen administrátor',
    prava: JEN_ADMIN },

  /* Připomínky z aplikace (dávka PR, 21. 11. 2026, B257). Funkce je
   * výchozí VYPNUTÁ — odeslání vrací přihlášeným 403 (kod vypnuto), dokud ji
   * správce nezapne. Čtení: autor svoje, správce vše. Stav mění jen správce
   * (nebo klíč koordinace — ten relace nenahradí: cookie žádné role na čtení
   * pro koordinaci nestačí). Podrobnosti netlify/test_pripominky.mjs. */
  { fn: pripominkyFn, soubor: 'pripominky.mjs', nazev: 'připomínky — seznam (GET /api/pripominky)',
    metoda: 'GET', url: 'http://x/api/pripominky',
    proc: 'autor vidí svoje připomínky a odpovědi, správce všechny',
    prava: PRIHLASENY_OK },
  { fn: pripominkyFn, nazev: 'připomínky — nastavení (GET ?nastaveni=1)',
    metoda: 'GET', url: 'http://x/api/pripominky?nastaveni=1',
    proc: 'klient musí vědět, jestli má ukázat tlačítko Připomínka',
    prava: PRIHLASENY_OK },
  { fn: pripominkyFn, nazev: 'připomínky — snímek obrazovky (GET ?snimek=)',
    metoda: 'GET', url: 'http://x/api/pripominky?snimek=P-0001',
    proc: 'snímek může nést ceny a osobní údaje — vidí ho jen správce (404 = připomínka neexistuje)',
    prava: { 'nepřihlášený': 401, 'Obchodník': 403, 'Vedoucí': 403, 'Administrátor': 404 } },
  { fn: pripominkyFn, nazev: 'připomínky — čtení pro koordinaci (GET ?pro=koordinace)',
    metoda: 'GET', url: 'http://x/api/pripominky?pro=koordinace',
    proc: 'jen klíčem koordinace v hlavičce Authorization; s cookie relace 400, bez ní 401',
    prava: { 'nepřihlášený': 401, 'Obchodník': 400, 'Vedoucí': 400, 'Administrátor': 400 } },
  { fn: pripominkyFn, nazev: 'připomínky — nová (POST, funkce výchozí vypnutá)',
    metoda: 'POST', url: 'http://x/api/pripominky',
    telo: () => ({ typ: 'chyba', text: 'Zkušební připomínka z matice práv.' }),
    proc: 'odesílá každý přihlášený s povolenou rolí, až správce funkci zapne',
    prava: { 'nepřihlášený': 401, 'Obchodník': 403, 'Vedoucí': 403, 'Administrátor': 403 } },
  { fn: pripominkyFn, nazev: 'připomínky — nastavení (POST akce=nastaveni)',
    metoda: 'POST', url: 'http://x/api/pripominky',
    telo: () => ({ akce: 'nastaveni', nastaveni: { zapnuto: false } }),
    proc: 'vypínač funkce, role, limity — rozhodnutí správce',
    prava: JEN_ADMIN },
  { fn: pripominkyFn, nazev: 'připomínky — klíč koordinace (POST akce=klic)',
    metoda: 'POST', url: 'http://x/api/pripominky', telo: () => ({ akce: 'klic' }),
    proc: 'klíč vydává jen správce a jen s vlastním heslem (bez hesla 401 kod hesloSpravce)',
    prava: { 'nepřihlášený': 401, 'Obchodník': 403, 'Vedoucí': 403, 'Administrátor': 401 } },
  { fn: pripominkyFn, nazev: 'připomínky — změna stavu (PATCH)',
    metoda: 'PATCH', url: 'http://x/api/pripominky', telo: () => ({ id: 'P-0999', akce: 'fronta' }),
    proc: 'stav a odpověď mění jen správce (404 = připomínka neexistuje)',
    prava: { 'nepřihlášený': 401, 'Obchodník': 403, 'Vedoucí': 403, 'Administrátor': 404 } },

  { fn: analytikaFn, soubor: 'analytika.mjs', nazev: 'analytika — stav sběru (GET ?akce=rezim)',
    metoda: 'GET', url: 'http://x/api/analytika?akce=rezim',
    proc: 'klient musí vědět, jestli má sbírat, dřív než cokoli pošle',
    prava: PRIHLASENY_OK },

  { fn: analytikaFn, nazev: 'analytika — souhrn (GET /api/analytika)',
    metoda: 'GET', url: 'http://x/api/analytika',
    proc: 'čísla provozu a časy zakázek vidí JEN administrátor (rozhodnutí 17. 8. 2026)',
    prava: JEN_ADMIN },

  { fn: analytikaFn, nazev: 'analytika — dávka událostí (POST akce=udalosti)',
    metoda: 'POST', url: 'http://x/api/analytika',
    telo: () => ({ akce: 'udalosti', den: { kliky: {}, zdrz: {}, zalozky: {}, pocty: {} } }),
    proc: 'agregáty posílá každý přihlášený klient — bez toho by nebylo co měřit',
    prava: PRIHLASENY_OK },

  { fn: analytikaFn, nazev: 'analytika — vypínač sběru (POST akce=rezim)',
    metoda: 'POST', url: 'http://x/api/analytika',
    telo: () => ({ akce: 'rezim', sber: false }),
    proc: 'globální vypínač měření je rozhodnutí administrátora',
    prava: JEN_ADMIN },
];

console.log('\n===== KŘÍŽOVÁ MATICE: cesta × role =====\n');

for (const radek of MATICE) {
  for (const role of R) {
    const c = cookieRole(role);
    /* 20. 8. 2026: matice zná i DELETE (mazání karty zákazníka). Dřív uměla
     * jen GET a POST a všechno ostatní posílala jako POST — nová cesta by
     * se tak „ověřila" úplně jinou metodou, než jakou se volá. */
    const odpoved = radek.metoda === 'GET'
      ? await get(radek.fn, radek.url, c)
      : radek.metoda === 'DELETE'
        ? await radek.fn(new Request(radek.url, { method: 'DELETE', headers: c ? { cookie: c } : {} }))
      : radek.metoda === 'PATCH'   /* PR (21. 11. 2026): změna stavu připomínky */
        ? await radek.fn(new Request(radek.url, { method: 'PATCH', headers: c ? { cookie: c } : {}, body: JSON.stringify(radek.telo ? radek.telo(role) : {}) }))
        : await post(radek.fn, radek.url, radek.telo ? radek.telo(role) : {}, c);
    const cekano = radek.prava[role];
    const stav = odpoved.status;
    /* Změna hesla zneplatní dosavadní relace (B6, 22. 8. 2026) a server
     * vrací novou cookie — prohlížeč ji převezme, matice taky. */
    const novaCookie = (odpoved.headers.get('set-cookie') || '').split(';')[0];
    if (/^relace=.+/.test(novaCookie) && UCTY[role]) UCTY[role].cookie = novaCookie;   // odhlášení maže → nebrat
    /* Odhlášení zneplatní relace účtu i na serveru (B6, 13. 10. 2026) —
     * matice se jím přihlásí znovu, jako by to udělal uživatel. */
    if (radek.fn === odhlaseni && UCTY[role]) UCTY[role].cookie = await prihlas(UCTY[role].email, UCTY[role].heslo);
    let sedi, popis;
    if (cekano === 'ok' || cekano === 'verejne') { sedi = stav < 400; popis = 'projde (2xx)'; }
    else { sedi = stav === cekano; popis = 'odmítnuto ' + cekano; }
    test(`${radek.nazev} · ${role} → ${popis}`, sedi, 'vrátil ' + stav);
  }
}

/* Kontrola úplnosti: každý soubor ve functions/ musí být v matici zastoupen.
 * Bez toho by nová cesta ven mohla přibýt, aniž by se kdy ověřilo, kdo na ni smí. */
const souboryFunkci = readdirSync(resolve(KOREN, 'functions')).filter(f => f.endsWith('.mjs'));
const vMatici = new Set(MATICE.map(r => r.soubor).filter(Boolean));
vMatici.add('zaloha_nocni.mjs');   // plánovaná funkce, nemá cestu — ověřuje se níž zvlášť
const chybi = souboryFunkci.filter(f => !vMatici.has(f));
test('matice pokrývá všechny serverové funkce', chybi.length === 0,
  'v matici chybí: ' + chybi.join(', '));


konec();
