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
 * Spouští se `node netlify/test_prava.mjs`.
 * ============================================================ */

process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.PIPEDRIVE_WEBHOOK_KLIC = 'matice-prav-klic-webhooku-0123456789abcdef';   // #553: řádek matice čeká 401, ne 503

const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) {
    return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || '')))
      .map(x => x.slice(nazev.length + 1));
  },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});

import './pomoc_test_admin.mjs'; // K40c N8: výchozí smyšlený ADMIN_EMAIL dřív než sdilene.mjs (samostatné spuštění)
import prihlaseni from './functions/prihlaseni.mjs';
import odhlaseni from './functions/odhlaseni.mjs';
import ja from './functions/ja.mjs';
import uzivatele from './functions/uzivatele.mjs';
import program from './functions/program.mjs';
import firma from './functions/firma.mjs';
import funkceFn from './functions/funkce.mjs';
import zakazky from './functions/zakazky.mjs';
import vypocet from './functions/vypocet.mjs';
import zaloha from './functions/zaloha.mjs';
import zalohaNocniBeh from './functions/zaloha_nocni.mjs';
/* #522: noční funkce pořizuje od v26.10.8 otisk jednou za den (běhy v okně
 * 2:00–3:45 navazují). Sada volá „noc" opakovaně a čeká pokaždé nový otisk
 * i retenci — každé volání je tu proto nová noc. Navazování hlídá
 * test_zalohy_objem.mjs. */
const NOVA_NOC = async () => { const z = globalThis.__TEST_ULOZISTE('zalohy');
  await z.smaz(new Date(Date.now()).toISOString().slice(0, 10)); await z.smaz('nocni-dokonceno'); };
const zalohaNocni = async (...a) => { await NOVA_NOC(); return zalohaNocniBeh(...a); };
import zalohaVynuceno from './functions/zaloha_vynuceno.mjs';
import obnova from './functions/obnova.mjs';
import zdravi from './functions/zdravi.mjs';
import zobrazeni from './functions/zobrazeni.mjs';
import popisy from './functions/popisy.mjs';
import slovnikFn from './functions/slovnik.mjs';
import controllingFn from './functions/controlling.mjs';
import controllingExportFn from './functions/controlling_export.mjs';
import zakazniciFn from './functions/zakaznici.mjs';
import zakazniciZeZakazekFn from './functions/zakaznici_ze_zakazek.mjs';
import schvalovaniFn from './functions/schvalovani.mjs';
import sablonyFn from './functions/sablony.mjs';
import analytikaFn from './functions/analytika.mjs';
import pdPole from './functions/pd_pole.mjs';
import pdDealy from './functions/pd_dealy.mjs';
import pdDeal from './functions/pd_deal.mjs';
import pdNanecistoFn from './functions/pd_nanecisto.mjs';
import pdWebhookFn from './functions/pd_webhook.mjs';
import pdVazbaFn from './functions/pd_vazba.mjs';
import pdOrganizaceFn from './functions/pd_organizace.mjs';
import pdProdejFn from './functions/pd_prodej.mjs';
import pdOdeslaniFn from './functions/pd_odeslani.mjs';
import pdZakaznikFn from './functions/pd_zakaznik.mjs';   // #849
import pdNeprenesFn from './functions/pd_neprenes.mjs';
import zalohaDiskFn from './functions/zaloha_disk.mjs';
import pdStavFn from './functions/pd_stav.mjs';
import pripominkyFn from './functions/pripominky.mjs';
import { config as configNocni } from './functions/zaloha_nocni.mjs';
import { ADMIN_EMAIL, ROLE, POKUSY_MAX, POKUSY_IP_MAX, zpozdeniMs, pokusyReset,
         uloziste, PODPIS_ULOZISTE, aktivitaDobehni } from './lib/sdilene.mjs';

import { createHmac } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const KOREN = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { ANALYTIKA_MAX_KLIC_ZNAKU, ANALYTIKA_MAX_HODNOTA } = require('../src/analytika.js');
const zk = require('../src/zakazka.js');
const ZC = require('../src/zkusebni_cenik.js');
const fmod = require('../src/firma.js');
const CEN = require('../src/cenik.js');
const zam = require('../src/zamek.js');
const katalogAplikujNode = require('../src/katalog.js').katalogAplikuj;
/* Zámek jako v aplikaci (zamek_ui.js): nese číslo z papíru. Od 23. 9. 2026
 * (nález B61) server nový zámek bez něj odmítne. Výslovně zadané `cislo`
 * v testu přebije výchozí. */
const zamkniJakoAplikace = (z, v, info) => zam.zamkniVariantu(v,
  Object.assign({ cislo: zam.variantaCislo(z, v) }, info || {}));


let ok = 0, fail = 0;
const selhalo = [];
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; selhalo.push(n); console.log('FAIL ' + n, info === undefined ? '' : info); }
};

/* NN B237: razítko verze jako skutečný klient (netlify/pomoc_razitko.mjs). */
import { doplnRazitko } from './pomoc_razitko.mjs';
const post = (fn, url, telo, cookie) => fn(new Request(url, {
  method: 'POST', headers: cookie ? { cookie } : {}, body: JSON.stringify(doplnRazitko(url, telo, pamet)) }));
const get = (fn, url, cookie) => fn(new Request(url, { headers: cookie ? { cookie } : {} }));
const smaz = (fn, url, cookie) => fn(new Request(url,
  { method: 'DELETE', headers: cookie ? { cookie } : {} }));

async function prihlas(email, heslo) {
  const r = await post(prihlaseni, 'http://x/api/prihlaseni', { email, heslo });
  const t = await r.clone().json();
  if (!t.ok) throw new Error('Přihlášení selhalo pro ' + email + ': ' + JSON.stringify(t));
  return (r.headers.get('set-cookie') || '').split(';')[0];
}

/* ============================================================
 * PŘÍPRAVA: jeden účet od každé role + data, na kterých se dá pracovat
 * ============================================================ */

const cAdmin = await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.123');
/* B77 (13. 10. 2026): založení správce, povýšení na správce a reset cizího
 * hesla chtějí vlastní heslo přihlášeného správce v poli `hesloSpravce`. */
const HESLO_ADMIN = 'Docasne.Heslo.123';

const UCTY = {
  'Obchodník': { email: 'matice.obchodnik@example.com', heslo: 'MaticeHeslo1' },
  'Vedoucí': { email: 'matice.vedouci@example.com', heslo: 'MaticeHeslo2' },
  'Administrátor': { email: 'matice.admin@example.com', heslo: 'MaticeHeslo3' },
};
for (const role of ROLE) {
  const u = UCTY[role];
  const r = await (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'zaloz', email: u.email, jmeno: 'Matice ' + role, role, heslo: u.heslo, hesloSpravce: HESLO_ADMIN }, cAdmin)).json();
  if (!r.ok) throw new Error('Účet ' + role + ' se nezaložil: ' + JSON.stringify(r));
  u.cookie = await prihlas(u.email, u.heslo);
}

/* Obětní účet, na kterém se zkouší správa cizích účtů (reset hesla, změna
 * role, vypnutí) — nikdy na účtech, kterými se matice sama přihlašuje. */
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'terc@example.com', jmeno: 'Terč', role: 'Obchodník', heslo: 'TercHeslo1' }, cAdmin);

/* Třetí obětní účet — pro řádek matice „povýšení na Administrátora" (B77).
 * Povýšený terč by změnil, co ostatní řádky na tercovi měří. */
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'povys.terc@example.com', jmeno: 'Terč povýšení', role: 'Obchodník', heslo: 'PovysHeslo1' }, cAdmin);

/* Druhý obětní účet — jen pro řádek matice „smazání účtu". Mazání je nevratné,
 * takže se nesmí dělat na tercovi, se kterým pracují ostatní řádky. Účet je
 * bez zakázek: matice se ptá výhradně na to, KDO smí akci vyvolat, ne co
 * všechno se přitom kontroluje (to hlídá oddíl MAZÁNÍ ÚČTŮ níž). */
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'smaz.terc@example.com', jmeno: 'Terč ke smazání',
    role: 'Obchodník', heslo: 'SmazTercHeslo1' }, cAdmin);

/* Skutečná firma (ne ukázková) a platný ceník, aby „povolená" políčka
 * matice opravdu něco udělala a nespadla na chybějících datech. */
const FIRMA = fmod.firmaDefault();
delete FIRMA.ukazkove;
FIRMA.nazev = 'Zkušební firma pro matici s.r.o.';
FIRMA.ico = '12345678';
await post(firma, 'http://x/api/firma', { udaje: FIRMA }, cAdmin);

let cenikPoradi = 0;
function cenikJinak() {
  const c = ZC.zkusebniCenik();
  /* Pokaždé jiná cena profilů → server nesmí odpovědět „beze změny". Musí to
   * být políčko, které se počítá do otisku (cenikSet nad C.profilasKgKc);
   * přilepený vlastní klíč by se při normalizaci zahodil a matice by pak
   * hlásila 400 tam, kde ve skutečnosti práva drží. */
  CEN.cenikSet(c, 'C.profilasKgKc',
    (CEN.cenikGet(c, 'C.profilasKgKc') || 0) + (++cenikPoradi));
  return c;
}
await post(program, 'http://x/api/program',
  { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), slevy: { minMarze: 0.1 } }, cAdmin);

/* Jedna uložená zakázka, aby šlo testovat čtení konkrétního souboru. */
/* Ceník varianty jako v aplikaci (29. 9. 2026, B112): po přihlášení nese
 * nová zakázka PLATNÝ ZVEŘEJNĚNÝ ceník (progPouzij → novaZakazka). Fixtura
 * do té doby brala ceník sestavení (samé nuly), který aplikace přihlášenému
 * nikdy nepošle — a od B112 ho server obchodníkovi neuloží, protože není
 * uložený, zveřejněný ani z jiné varianty. Čte se přímo z paměťového
 * úložiště, tedy vždy verze, která právě platí. */
function cenikPlatnyTed() {
  const db = pamet.has('program/db') ? JSON.parse(pamet.get('program/db')) : null;
  return db && db.platny && db.platny.cenik ? db.platny : null;
}
/* Rozměry šachty (B137, 12. 10. 2026): nová zakázka začíná s nulovými
 * rozměry a nový zámek z nich server neuloží (zrcadlo zábrany „rozmery").
 * Fixtura proto nese rozměry vyplněné, jako by je zadal obchodník. */
const ROZMERY_TEST = { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2 };
function zakazkaCislo(cislo) {
  const z = zk.novaZakazka();
  Object.assign(z.varianty[0].data.ock.zadani, ROZMERY_TEST);
  z.cislo = cislo;
  z.nazevAkce = 'Matice práv';
  const p = cenikPlatnyTed();
  if (p) {
    z.varianty[0].data.cenik = JSON.parse(JSON.stringify(p.cenik));
    z.varianty[0].data.proj.cenik = JSON.parse(JSON.stringify(p.cenikProj || {}));
  }
  return z;
}
const ulozena = await (await post(zakazky, 'http://x/api/zakazky',
  { zakazka: zakazkaCislo('2026 - OPR - CN - 0901') }, cAdmin)).json();
if (!ulozena.ok) throw new Error('Přípravná zakázka se neuložila: ' + JSON.stringify(ulozena));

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
   * ceníku — čtení i zápis jen administrátor (rozhodnutí J. V. 20. 10. 2026, J7). */
  { fn: controllingFn, soubor: 'controlling.mjs', nazev: 'controlling — čtení (GET /api/controlling)', metoda: 'GET',
    url: 'http://x/api/controlling',
    proc: 'controlling a export předkalkulace jsou jen pro správce (J7, 20. 10. 2026)',
    prava: JEN_ADMIN },

  { fn: controllingFn, nazev: 'controlling — zápis (POST /api/controlling)', metoda: 'POST',
    url: 'http://x/api/controlling',
    telo: (r) => { const d = require('../src/controlling.js').ctrlVychozi();
      d.skupiny[0].nazev = 'Cestovné ' + r; return { data: d, poznamka: 'matice' }; },
    proc: 'mapování určuje, do které kapitoly controllingu jde který náklad — mění ho jen administrátor (J7)',
    prava: JEN_ADMIN },

  /* C3 (21. 10. 2026): hromadný export předkalkulace za období a protokol
   * exportů — nákupní ceny a marže celé firmy, jen administrátor (J7). */
  { fn: controllingExportFn, soubor: 'controlling_export.mjs', nazev: 'controlling — hromadný export (GET /api/controlling/export)', metoda: 'GET',
    url: 'http://x/api/controlling/export?od=2026-10-01&do=2026-10-31',
    proc: 'export nese nákupní ceny a marže všech odeslaných nabídek za období — jen správce (J7, rozhodnutí J. V. 21. 10. 2026)',
    prava: JEN_ADMIN },

  { fn: controllingExportFn, nazev: 'controlling — protokol exportů (GET /api/controlling/export?protokol=1)', metoda: 'GET',
    url: 'http://x/api/controlling/export?protokol=1',
    proc: 'protokol říká, kdo si kdy vyvezl náklady — vidí ho jen správce',
    prava: JEN_ADMIN },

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
  /* Zápis odeslání nabídky do dealu (PO #116): právo Pipedrive z matice (B80)
   * a k tomu odeslaná varianta (autor, kdo odeslal, vedoucí, administrátor).
   * Tady varianta v zakázce není → 404 všem přihlášeným s právem.
   * Podrobnosti netlify/test_po_116_odeslani.mjs. */
  /* Další zákazník v Pipedrive (#849, B288): právo Pipedrive z matice (B80), vypínač
   * „Víc zákazníků“ a zakázka s dalším zákazníkem, kterému odešla nabídka (autor, kdo
   * odeslal, vedoucí, administrátor). Tady vypínač / zákazník chybí → 409 všem s právem.
   * Podrobnosti netlify/test_849_zakaznik.mjs. */
  { fn: pdZakaznikFn, soubor: 'pd_zakaznik.mjs', nazev: 'Pipedrive — další zákazník: organizace a osoby (POST /api/pd/zakaznik)',
    metoda: 'POST', url: 'http://x/api/pd/zakaznik', telo: () => ({ soubor: ulozena.soubor, zakaznik: 'z2', akce: 'nahled' }),
    proc: 'po odeslání nabídky dalšímu zákazníkovi a potvrzení založí jeho organizaci a osoby v Pipedrive — s právem Pipedrive',
    prava: { 'nepřihlášený': 401, 'Obchodník': 409, 'Vedoucí': 409, 'Administrátor': 409 } },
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

/* ============================================================
 * RELACE: co všechno se NESMÍ dát vydávat za přihlášení
 * ============================================================ */

console.log('\n===== RELACE A PODVRŽENÍ =====\n');

const cObch = UCTY['Obchodník'].cookie;
const telo64 = cObch.replace('relace=', '').split('.')[0];
const podpis64 = cObch.split('.')[1];

test('podvržená relace s cizím podpisem neprojde',
  (await get(ja, 'http://x/api/ja', 'relace=' + telo64 + '.' + 'x'.repeat(podpis64.length))).status === 401);

const telaAdmin = Buffer.from(JSON.stringify({
  email: UCTY['Obchodník'].email, role: 'Administrátor', exp: Date.now() + 3600000 })).toString('base64url');
test('přepsaná role v těle relace bez platného podpisu neprojde',
  (await get(zaloha, 'http://x/api/zaloha', 'relace=' + telaAdmin + '.' + podpis64)).status === 401);

const podpisJinym = (t) => createHmac('sha256', 'uplne-jine-tajemstvi-nez-server').update(t).digest('base64url');
test('relace podepsaná jiným tajemstvím neprojde',
  (await get(ja, 'http://x/api/ja', 'relace=' + telaAdmin + '.' + podpisJinym(telaAdmin))).status === 401);

const podpisSpravnym = (t) => createHmac('sha256', process.env.TAJEMSTVI_RELACE).update(t).digest('base64url');
/* Hlavní účet: jeho heslo se v sadě nemění, takže verze hesla (B6) sedí
 * a jediný důvod k odmítnutí zůstává prošlé `exp`. Od B107 (13. 10. 2026)
 * má bootstrapovaný účet verzi = čas založení, ne 0 — bere se z úložiště,
 * jinak by cookie neprošla kvůli verzi a mutace „platnost relace se
 * neověřuje" zůstala nechycená (kolo 13. 10.). */
const hvHlavni = (JSON.parse(pamet.get('uzivatele/' + ADMIN_EMAIL) || '{}').hesloVerze) || 0;
const teloProsle = Buffer.from(JSON.stringify({
  email: ADMIN_EMAIL, role: 'Administrátor', hv: hvHlavni, exp: Date.now() - 1000 })).toString('base64url');
test('prošlá relace neprojde, i když je podepsaná správně',
  (await get(ja, 'http://x/api/ja', 'relace=' + teloProsle + '.' + podpisSpravnym(teloProsle))).status === 401);

test('nesmyslný obsah cookie neshodí server (vrátí 401)',
  (await get(ja, 'http://x/api/ja', 'relace=tohle.neni.relace')).status === 401);
test('prázdná cookie relace neprojde',
  (await get(ja, 'http://x/api/ja', 'relace=')).status === 401);

/* Role se bere VÝHRADNĚ z podepsané relace. Kdyby ji šlo poslat v těle nebo
 * v hlavičce, stačilo by k převzetí aplikace přepsat jeden řádek požadavku. */
test('role poslaná v těle požadavku roli nepovýší',
  (await post(program, 'http://x/api/program',
    { role: 'Administrátor', cenik: cenikJinak() }, cObch)).status === 403);
test('role poslaná v hlavičce roli nepovýší',
  (await zaloha(new Request('http://x/api/zaloha',
    { headers: { cookie: cObch, 'x-role': 'Administrátor', role: 'Administrátor' } }))).status === 403);

const prihlaseniOdpoved = await post(prihlaseni, 'http://x/api/prihlaseni',
  { email: UCTY['Obchodník'].email, heslo: UCTY['Obchodník'].heslo, role: 'Administrátor' });
test('role vnucená při přihlášení se ignoruje (platí role účtu)',
  (await prihlaseniOdpoved.json()).role === 'Obchodník');

const setCookie = prihlaseniOdpoved.headers.get('set-cookie') || '';
test('cookie relace je HttpOnly (nepřečte ji JavaScript stránky)', /HttpOnly/i.test(setCookie), setCookie);
test('cookie relace je Secure (nejde po nešifrovaném spojení)', /Secure/i.test(setCookie), setCookie);
test('cookie relace je SameSite=Lax (brání cizí stránce poslat požadavek za uživatele)',
  /SameSite=Lax/i.test(setCookie), setCookie);
test('cookie relace má omezenou platnost', /Max-Age=\d+/.test(setCookie), setCookie);

/* ============================================================
 * ÚČET SE MEZITÍM ZMĚNIL — relace platí 12 hodin, stav účtu se ale mění hned
 *
 * Tohle je jádro auditu. Role i příznak „aktivní" jsou zapečené v cookie
 * v okamžiku přihlášení. Kdyby se práva odvozovala JEN z cookie, znamenalo by
 * to: vypnutý účet pracuje dál až 12 hodin a snížená role si až 12 hodin drží
 * stará práva. Pro firmu je to přesně ten okamžik, kdy na právech záleží —
 * kolega odchází a jeho účet se vypíná.
 * ============================================================ */

console.log('\n===== ZMĚNA ÚČTU BĚHEM PLATNÉ RELACE =====\n');

await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'degradovany@example.com', jmeno: 'Bývalý správce',
    role: 'Administrátor', heslo: 'DegradHeslo1', hesloSpravce: HESLO_ADMIN }, cAdmin);
const cDegrad = await prihlas('degradovany@example.com', 'DegradHeslo1');
test('správce zálohu stáhne, dokud správcem je',
  (await get(zaloha, 'http://x/api/zaloha', cDegrad)).status === 200);
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'role', email: 'degradovany@example.com', role: 'Obchodník', hesloSpravce: HESLO_ADMIN }, cAdmin);   // SEC-I7
test('po snížení role stará relace na zálohu už nesmí',
  (await get(zaloha, 'http://x/api/zaloha', cDegrad)).status === 403);
test('po snížení role stará relace nesmí ani zveřejnit ceník',
  (await post(program, 'http://x/api/program', { cenik: cenikJinak() }, cDegrad)).status === 403);

await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'vypnuty@example.com', jmeno: 'Odešel',
    role: 'Obchodník', heslo: 'VypnutyHeslo1' }, cAdmin);
const cVypnuty = await prihlas('vypnuty@example.com', 'VypnutyHeslo1');
test('účet před vypnutím normálně pracuje',
  (await get(zakazky, 'http://x/api/zakazky', cVypnuty)).status === 200);
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'aktivni', email: 'vypnuty@example.com', aktivni: false }, cAdmin);
test('vypnutý účet se znovu nepřihlásí',
  (await post(prihlaseni, 'http://x/api/prihlaseni',
    { email: 'vypnuty@example.com', heslo: 'VypnutyHeslo1' })).status === 401);
test('vypnutý účet nepracuje dál ani s už vydanou relací',
  (await get(zakazky, 'http://x/api/zakazky', cVypnuty)).status === 401);
test('vypnutý účet se nedozví ani, kdo je přihlášen',
  (await get(ja, 'http://x/api/ja', cVypnuty)).status === 401);

/* DVĚ NEZÁVISLÉ POJISTKY, DVA TESTY (26. 9. 2026). Vypnutí přes /api/uzivatele
 * od B76 zvedá i verzi hesla, takže tři testy výš by prošly i bez kontroly
 * příznaku `aktivni` — relaci by odmítla verze. Mutace „vypnutý účet se
 * nepozná" (if (false) místo if (ucet.aktivni === false)) proto v prvním kole
 * 26. 9. 2026 přežila (186 z 187). Tady se účet vypne PŘÍMO V ÚLOŽIŠTI bez
 * změny verze — tak vypadá záznam upravený ručně, obnovený ze zálohy nebo
 * vypnutý starší cestou — a relace musí skončit jen na tom příznaku. */
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'vypnuty.primo@example.com', jmeno: 'Vypnutý v úložišti',
    role: 'Obchodník', heslo: 'VypnutyHeslo2' }, cAdmin);
const cVypnutyPrimo = await prihlas('vypnuty.primo@example.com', 'VypnutyHeslo2');
test('účet vypnutý přímo v úložišti: před vypnutím pracuje',
  (await get(ja, 'http://x/api/ja', cVypnutyPrimo)).status === 200);
{
  const u = globalThis.__TEST_ULOZISTE('uzivatele');
  const ucet = await u.cti('vypnuty.primo@example.com');
  ucet.aktivni = false;                       // verze hesla zůstává — jediná pojistka je příznak
  await u.zapis('vypnuty.primo@example.com', ucet);
}
test('účet vypnutý přímo v úložišti (verze hesla beze změny) nepracuje dál s vydanou relací',
  (await get(zakazky, 'http://x/api/zakazky', cVypnutyPrimo)).status === 401);
test('účet vypnutý přímo v úložišti se nedozví ani, kdo je přihlášen',
  (await get(ja, 'http://x/api/ja', cVypnutyPrimo)).status === 401);

/* Opačný směr: povýšení se má projevit hned, jinak by správce musel kolegu
 * posílat, ať se odhlásí a přihlásí — a to nikdo neudělá. */
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'povyseny@example.com', jmeno: 'Nový správce',
    role: 'Obchodník', heslo: 'PovysenyHeslo1' }, cAdmin);
const cPovyseny = await prihlas('povyseny@example.com', 'PovysenyHeslo1');
test('obchodník na zálohu nesmí', (await get(zaloha, 'http://x/api/zaloha', cPovyseny)).status === 403);
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'role', email: 'povyseny@example.com', role: 'Administrátor', hesloSpravce: HESLO_ADMIN }, cAdmin);
test('po povýšení platí nová role hned, bez odhlášení',
  (await get(zaloha, 'http://x/api/zaloha', cPovyseny)).status === 200);

/* Relace na účet, který v databázi není (smazaný nebo z jiné instalace). */
const teloDuch = Buffer.from(JSON.stringify({
  email: 'duch@example.com', role: 'Administrátor', exp: Date.now() + 3600000 })).toString('base64url');
test('relace na neexistující účet neprojde',
  (await get(zaloha, 'http://x/api/zaloha', 'relace=' + teloDuch + '.' + podpisSpravnym(teloDuch))).status === 401);

/* ============================================================
 * CO SE NESMÍ DOSTAT VEN
 * ============================================================ */

console.log('\n===== ÚNIK ÚDAJŮ =====\n');

const seznamUctu = await (await get(uzivatele, 'http://x/api/uzivatele', cAdmin)).json();
test('seznam účtů nenese otisky hesel',
  !JSON.stringify(seznamUctu).includes('heslo'), JSON.stringify(seznamUctu).slice(0, 200));

const jaObch = await (await get(ja, 'http://x/api/ja', cObch)).json();
test('/api/ja nenese otisk hesla ani cizí účty',
  jaObch.heslo === undefined && JSON.stringify(jaObch).indexOf(ADMIN_EMAIL) === -1,
  JSON.stringify(jaObch));

const zdraviTelo = await (await get(zdravi, 'http://x/api/zdravi')).json();
const zdraviText = JSON.stringify(zdraviTelo);
test('/api/zdravi neprozradí tajemství relace', !zdraviText.includes(process.env.TAJEMSTVI_RELACE));
test('/api/zdravi neprozradí zaváděcí heslo administrátora', !zdraviText.includes(process.env.ADMIN_INIT_HESLO));
/* B57 + #278 (23. 9. 2026): příznak „hlavní správce nastaven" nesmí jít
 * anonymně ze /api/zdravi; dostane ho jen administrátor v /api/ja. */
test('B57: /api/zdravi anonymně nehlásí, jestli je nastavený hlavní správce',
  zdraviTelo.spravceNastaven === undefined && !/spravce/i.test(zdraviText), zdraviText);
test('B57: obchodník v /api/ja příznak nedostane', jaObch.spravceNastaven === undefined, JSON.stringify(jaObch));
{
  const jaAdm = await (await get(ja, 'http://x/api/ja', cAdmin)).json();
  test('#278: administrátor v /api/ja příznak dostane (tady nastaveno)', jaAdm.spravceNastaven === true, JSON.stringify(jaAdm));
}
/* #ON (J. V. 19. 11. 2026): čas poslední aktivity a „online" vidí jen
 * Administrátor ve výpisu účtů. Obchodník a Vedoucí ho nedostanou nikudy:
 * výpis účtů 403, /api/ja bez údaje. Pojistka: správce ho ve výpisu má. */
{
  await aktivitaDobehni();
  const POLE_ON = ['posledniAktivita', 'odhlaseni', 'online'];
  const sAdm = await (await get(uzivatele, 'http://x/api/uzivatele', cAdmin)).json();
  const rAdm = (sAdm.uzivatele || []).find(u => u.email === ADMIN_EMAIL);
  test('#ON: Administrátor ve výpisu účtů vidí poslední aktivitu a online',
    !!rAdm && POLE_ON.every(p => p in rAdm) && rAdm.online === true && !!rAdm.posledniAktivita, JSON.stringify(rAdm));
  for (const role of ['Obchodník', 'Vedoucí']) {
    const r = await get(uzivatele, 'http://x/api/uzivatele', cookieRole(role));
    const t = await r.text();
    test('#ON: ' + role + ' výpis účtů s aktivitou nedostane (403, bez údaje)',
      r.status === 403 && !POLE_ON.some(p => t.includes('"' + p + '"')), r.status + ' ' + t.slice(0, 200));
    const tJa = await (await get(ja, 'http://x/api/ja', cookieRole(role))).text();
    test('#ON: ' + role + ' v /api/ja údaj o aktivitě nedostane',
      !POLE_ON.some(p => tJa.includes('"' + p + '"')) && !tJa.includes(rAdm ? rAdm.posledniAktivita : 'x'), tJa.slice(0, 200));
  }
}
test('/api/zdravi nenese data z databáze',
  !zdraviText.includes('Matice práv') && !zdraviText.includes(FIRMA.ico), zdraviText);

const chybaNeplatnyJson = await uzivatele(new Request('http://x/api/uzivatele',
  { method: 'POST', headers: { cookie: cAdmin }, body: 'tohle{není}json' }));
test('neplatný JSON vrátí 400, ne pád serveru', chybaNeplatnyJson.status === 400);
test('chybová hláška neprozrazuje vnitřek serveru',
  !/at \/|node:internal|\.mjs:\d+/.test(JSON.stringify(await chybaNeplatnyJson.json())));

/* Klíč zakázky se skládá jako 'z/' + jméno souboru. Kdyby se dal podvrhnout,
 * šlo by číst rejstřík nebo klíče jiného úložiště. */
for (const podvrh of ['../_rejstrik', '_rejstrik', '../../uzivatele/' + ADMIN_EMAIL, 'z/../_rejstrik']) {
  const o = await get(zakazky, 'http://x/api/zakazky?soubor=' + encodeURIComponent(podvrh), cObch);
  const t = await o.json();
  test('podvržené jméno souboru nic nevydá: ' + podvrh,
    /* 400 = klíč z adresy odmítnutý už tvarem (SEC-I4, #514) — taky nic nevydá. */
    o.status === 404 || (o.status === 400 && !t.zakazka) || (t.ok === true && t.zakazka === null), JSON.stringify(t).slice(0, 160));
}

/* ============================================================
 * POJISTKY SPRÁVY ÚČTŮ
 *
 * Doplněno po mutačním testu 5. 8. 2026: schválně rozbité pojistky
 * („hlavní administrátor jde vypnout", „jde mu snížit role", „účet
 * s vymyšlenou rolí projde") tehdy prošly zeleně — tyhle zábrany
 * nikdo nehlídal. Nejsou to zábrany proti útočníkovi zvenčí, ale proti
 * omylu administrátora, který si jinak zamkne dveře od vlastní databáze.
 * ============================================================ */

console.log('\n===== POJISTKY SPRÁVY ÚČTŮ =====\n');

const vypniHlavniho = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'aktivni', email: ADMIN_EMAIL, aktivni: false }, cAdmin)).json();
test('hlavní administrátorský účet nejde vypnout',
  vypniHlavniho.ok === false, JSON.stringify(vypniHlavniho));

const snizHlavniho = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'role', email: ADMIN_EMAIL, role: 'Obchodník' }, cAdmin)).json();
test('hlavnímu administrátorovi nejde snížit role',
  snizHlavniho.ok === false, JSON.stringify(snizHlavniho));

/* Od B15 (22. 8. 2026) chrání vlastní účet i obecný guard „sám sebe ne";
 * pojistka hlavního účtu se proto musí zkoušet z CIZÍHO správcovského účtu. */
test('hlavní administrátorský účet nevypne ani jiný správce',
  (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'aktivni', email: ADMIN_EMAIL, aktivni: false }, UCTY['Administrátor'].cookie)).status === 400);
test('hlavnímu administrátorovi nesníží roli ani jiný správce',
  (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'role', email: ADMIN_EMAIL, role: 'Obchodník' }, UCTY['Administrátor'].cookie)).status === 400);

test('hlavní administrátor po obou pokusech dál funguje',
  (await get(zaloha, 'http://x/api/zaloha', cAdmin)).status === 200);

const vymyslenaRole = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'vymyslena.role@example.com', jmeno: 'Kdosi',
    role: 'Ředitel vesmíru', heslo: 'NejakeHeslo1' }, cAdmin)).json();
test('účet s neznámou rolí se nezaloží',
  vymyslenaRole.ok === false, JSON.stringify(vymyslenaRole));

const zmenaNaVymyslenou = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'role', email: 'terc@example.com', role: 'Ředitel vesmíru' }, cAdmin)).json();
test('role se nedá přepsat na neznámou',
  zmenaNaVymyslenou.ok === false, JSON.stringify(zmenaNaVymyslenou));

/* ============================================================
 * ZÁMEK ODESLANÉ NABÍDKY
 *
 * Zámek není otázka rolí — obchodník smí zakázky ukládat. Je to otázka
 * důvěryhodnosti toho, co už odešlo zákazníkovi: uzamčená varianta se
 * nesmí přepsat ani odemknout tím, že klient pošle záznam bez zámku.
 * Mutační test ukázal, že vypnutí kontroly `uloKontrolaZamku` samo o sobě
 * nikdo nezachytil — hlídala se jen změna dat pod zámkem, ne zmizení zámku.
 * ============================================================ */

console.log('\n===== ZÁMEK ODESLANÉ NABÍDKY =====\n');

const zamcena = zakazkaCislo('2026 - OPR - CN - 0905');
zamkniJakoAplikace(zamcena, zamcena.varianty[0],
  { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv' });
const ulozZamcenou = await (await post(zakazky, 'http://x/api/zakazky',
  { zakazka: zamcena }, cObch)).json();
test('zakázku s uzamčenou variantou lze uložit',
  ulozZamcenou.ok === true, JSON.stringify(ulozZamcenou));

const bezZamku = JSON.parse(JSON.stringify(zamcena));
delete bezZamku.varianty[0].zamek;
test('zámek nesmí zmizet tím, že klient pošle záznam bez něj',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: bezZamku }, cObch)).status === 409);

const jineId = JSON.parse(JSON.stringify(zamcena));
jineId.varianty[0].id = 'podvrzene-id';
test('uzamčená varianta nesmí zmizet ze zakázky',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: jineId }, cObch)).status === 409);

/* Nesmyslný vstup nesmí funkci shodit: pád by na Netlify skončil holou 502
 * bez vysvětlení a mohl by v odpovědi vynést kus vnitřku serveru. */
const nesmyslZakazka = await post(zakazky, 'http://x/api/zakazky',
  { zakazka: { tohle: 'není zakázka' } }, cObch);
test('nesmyslná zakázka vrátí 400, ne pád serveru', nesmyslZakazka.status === 400);
test('odmítnutí nesmyslné zakázky neprozradí vnitřek serveru',
  !/at \/|node:internal|\.mjs:\d+|\.js:\d+/.test(JSON.stringify(await nesmyslZakazka.json())));

const jinyZamek = JSON.parse(JSON.stringify(zamcena));
jinyZamek.varianty[0].zamek = { ...jinyZamek.varianty[0].zamek,
  kdy: new Date(Date.now() + 60000).toISOString() };
test('zámek nesmí být potichu vyměněn za jiný',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: jinyZamek }, cObch)).status === 409);

/* ---------- O10 / K4-N1: SNÍMEK KAPITOL ZAMČENÉ VARIANTY ----------
 * Kapitoly IV.–VI. a doložky OCK zamrznou při prvním zamčení do
 * `data.kryci.zmrazenoPodminky.kapitoly`. Obchodník nesmí snímek odeslané
 * varianty změnit ani dopsat do varianty zamčené před O10 (bez snímku). */
{
  const sKap = zakazkaCislo('2026 - OPR - CN - 0469');
  const v0 = sKap.varianty[0];
  v0.data.kryci = Object.assign({}, v0.data.kryci, { zmrazenoPodminky: { v: 1,
    kapitoly: { v: 1, nazev: 'Zkušební firma s.r.o.', dolozky: 'Doložka z doby odeslání.' } } });
  zamkniJakoAplikace(sKap, v0, { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv' });
  test('O10: zakázku se snímkem kapitol uložit lze',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: sKap }, cObch)).status === 200);
  const zmeneny = JSON.parse(JSON.stringify(sKap));
  zmeneny.varianty[0].data.kryci.zmrazenoPodminky.kapitoly.dolozky = 'PODVRŽENÁ doložka.';
  test('O10: obchodník nezmění zmrazenou doložku zamčené varianty → 409',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: zmeneny }, cObch)).status === 409);
  const bezSnimku = JSON.parse(JSON.stringify(sKap));
  delete bezSnimku.varianty[0].data.kryci.zmrazenoPodminky.kapitoly;
  test('O10: obchodník snímek kapitol zamčené varianty nesmaže (tisk by spadl na aktuální Firmu) → 409',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: bezSnimku }, cObch)).status === 409);
  const dopsany = JSON.parse(JSON.stringify(zamcena));
  dopsany.varianty[0].data.kryci = Object.assign({}, dopsany.varianty[0].data.kryci,
    { zmrazenoPodminky: { v: 1, kapitoly: { v: 1, dolozky: 'Dopsaná doložka.' } } });
  test('O10: do varianty zamčené bez snímku se snímek kapitol dopsat nedá → 409',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: dopsany }, cObch)).status === 409);
}

/* ---------- B53: ZMRAZENÝ VÝSLEDEK ODESLANÉ NABÍDKY ----------
 * (bezpečnostní audit 22. 9. 2026, vysoká závažnost)
 *
 * Od 15. 9. 2026 si zámek ukládá CELÝ výsledek výpočtu (`zamek.vysledek`)
 * a všechny dokumenty berou čísla odtud — `vypocetZ()` vrací zmrazená data,
 * pokud existují. Otisk zámku ho ale nezahrnoval a server porovnával jen
 * `data`. Dvě varianty lišící se POUZE ve `vysledek` tedy měly shodný klíč
 * a zápis prošel.
 *
 * CESTA ZNEUŽITÍ, kterou audit popsal a která se tu zkouší doslova:
 * obchodník si stáhne VLASTNÍ zakázku, v JSONu změní jedině
 * `varianty[i].zamek.vysledek.ock` (data i zbytek zámku nechá být) a pošle
 * ji zpět. Od té chvíle tisk téže „neměnné" nabídky, krycí list i přehled
 * ukazují jiné peníze, než jaké dostal zákazník — bez jediné stopy, protože
 * `tisky[]` ani `odemceni[]` nepřibudou.
 *
 * Změřeno před opravou: cena v zámku 912 000 → 1, klíč zámku SHODNÝ,
 * `uloKontrolaZamku` ok, `data` shodná. Zápis prošel. */
const sVysledkem = zakazkaCislo('2026 - OPR - CN - 0906');
/* RJ (#704-2, J. V. 22. 11. 2026): nový zámek s výsledkem, který nesouhlasí
 * s výpočtem serveru, server odmítá (409) — zmrazený výsledek je proto
 * poctivý (z jádra); B53 měří až jeho PŘEPIS po uložení. */
zamkniJakoAplikace(sVysledkem, sVysledkem.varianty[0], {
  typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv',
  vysledek: zam.zamekVysledekSpocti(sVysledkem.varianty[0], require('../src/jekly.json'), 'v-b53'),
});
const ulozSVysledkem = await (await post(zakazky, 'http://x/api/zakazky',
  { zakazka: sVysledkem }, cObch)).json();
test('B53: zakázku se zmrazeným výsledkem lze uložit',
  ulozSVysledkem.ok === true, JSON.stringify(ulozSVysledkem));

const podvrh = JSON.parse(JSON.stringify(sVysledkem));
podvrh.varianty[0].zamek.vysledek.ock.souhrn.zakladCena = 1;
/* POJISTKA PROTI PRÁZDNÉMU TESTU: podvrh se od originálu smí lišit VÝHRADNĚ
 * ve zmrazeném výsledku. Kdyby se lišil i v datech nebo ve zbytku zámku,
 * zápis by zastavila jiná kontrola a tenhle test by neměřil B53. */
test('B53: podvrh mění opravdu jen zmrazený výsledek',
  JSON.stringify(podvrh.varianty[0].data) === JSON.stringify(sVysledkem.varianty[0].data)
  && podvrh.varianty[0].zamek.kdy === sVysledkem.varianty[0].zamek.kdy
  && JSON.stringify(podvrh.varianty[0].zamek.otisk) === JSON.stringify(sVysledkem.varianty[0].zamek.otisk));
const odpVysledek = await post(zakazky, 'http://x/api/zakazky', { zakazka: podvrh }, cObch);
test('B53: přepsaný zmrazený výsledek odeslané nabídky server odmítne',
  odpVysledek.status === 409, String(odpVysledek.status));
test('B53: a řekne proč (uzamčená nabídka)',
  /uzamčen|odeslan/i.test(JSON.stringify(await odpVysledek.json())));

/* A naopak: zakázka BEZ zmrazeného výsledku (starší zámky ho nemají) se
 * ukládat musí dál — klíč zámku se skládá čerstvě pro obě strany porovnání,
 * takže null proti null sedí. Bez tohohle by oprava zablokovala historické
 * zakázky. */
const starsiZamek = zakazkaCislo('2026 - OPR - CN - 0907');
zamkniJakoAplikace(starsiZamek, starsiZamek.varianty[0],
  { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv' });
delete starsiZamek.varianty[0].zamek.vysledek;
await post(zakazky, 'http://x/api/zakazky', { zakazka: starsiZamek }, cObch);
const starsiZnovu = JSON.parse(JSON.stringify(starsiZamek));
starsiZnovu.kontakt = 'Jiný kontakt, zámku se to netýká';   // Z1: název akce je po odeslání zmrazený
const odpStarsi = await post(zakazky, 'http://x/api/zakazky', { zakazka: starsiZnovu }, cObch);
test('B53: zámek bez zmrazeného výsledku se ukládá dál (starší zakázky)',
  odpStarsi.status === 200, String(odpStarsi.status));

/* ---------- B59: VÝSLEDEK NOVÉHO ZÁMKU OVĚŘÍ SERVER ----------
 * (revize v22.9.9, 22. 9. 2026, střední závažnost)
 *
 * B53 chrání zmrazený výsledek PO zamčení; při VZNIKU zámku ho ale server
 * převzal od klienta, jak přišel. Upravený klient tedy mohl zamknout nabídku
 * s jinými čísly, než dávají data, a B53 ji pak chránil jako pravdu.
 *
 * Server teď výsledek nového zámku přepočítá týmž jádrem a porovnání zapíše
 * do zámku jako razítko `overeni` ('shoda' / 'nesouhlasi' / 'chyba').
 * Do RJ uložení NEODMÍTLO (papír už odešel), rozpor jen zapsalo a ohlásilo.
 * Od RJ (#704-2, J. V. 22. 11. 2026) server nový zámek s rozporem ODMÍTNE
 * (409, rada Ctrl+F5 a tisk znovu); u uloženého zámku razítko drží dál.
 *
 * Změřeno před opravou: podvržený výsledek (celkem s DPH 1 Kč) se uložil
 * jako řádný zámek, bez jediné stopy. */
const JEKLY_T = require('../src/jekly.json');
const VERZE_SERVERU = (await (await get(zdravi, 'http://x/api/zdravi')).json()).verze;
function zakazkaSCeny(cislo) {
  const z = zakazkaCislo(cislo);
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  /* Ceník: platný zveřejněný (zakazkaCislo) — zkušební ceník se liší jen
   * cenou profilů (cenikJinak). Bez zveřejněného ceníku zkušební. */
  if (!cenikPlatnyTed()) { v.data.cenik = ZC.zkusebniCenik(); v.data.proj.cenik = ZC.zkusebniCenikProj(); }
  return z;
}
/* Zamčení přesně tak, jak ho dělá prohlížeč (zamekPoTisku). `uprav` smí
 * výsledek pozměnit — to je ten upravený klient. */
function odesliB59(z, uprav) {
  const v = z.varianty[0];
  const vysledek = zam.zamekVysledekSpocti(v, JEKLY_T, 'v-klient-matice');
  if (uprav) uprav(vysledek);
  zam.zamkniVariantu(v, { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv',
    cislo: zam.variantaCislo(z, v), vysledek });
  return z;
}
const nactiB59 = async (soubor) => (await (await get(zakazky,
  'http://x/api/zakazky?soubor=' + soubor, cAdmin)).json()).zakazka;
/* RJ (#704-2, J. V. 22. 11. 2026): NOVÝ zámek, jehož výsledek nesouhlasí
 * s výpočtem serveru, server ODMÍTNE (409, kód zamekNesouhlasi) a nic neuloží
 * — dřív ho uložil s razítkem „nesouhlasi" a jen varoval. Rozdíly (stav,
 * cesty) se proto čtou z téže funkce, kterou server volá (zamekOvereni přísně). */
async function odmitnutyB59(z) {
  const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cObch);
  const odp = await r.json();
  const ov = globalThis.zamekOvereni(z.varianty[0], JEKLY_T, VERZE_SERVERU, undefined, { prisne: true });
  return { status: r.status, odp, ov, ulozeno: pamet.has('zakazky/z/' + globalThis.uloJmenoSouboru(z)) };
}
const odmitnutoOk = (o) => o.status === 409 && o.odp.kod === 'zamekNesouhlasi' && !o.ulozeno
  && /nesouhlasí/.test(String(o.odp.chyba || '')) && /Ctrl\+F5/.test(String(o.odp.chyba || ''));

{
  const poctiva = odesliB59(zakazkaSCeny('2026 - OPR - CN - 0850'));
  test('B59: příprava — výsledek z jádra má skutečná čísla',
    poctiva.varianty[0].zamek.vysledek.ock.souhrn.zakladCena > 0,
    poctiva.varianty[0].zamek.vysledek.ock.souhrn.zakladCena);
  const odp = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: poctiva }, cObch)).json();
  test('B59: poctivý zámek se uloží bez varování', odp.ok === true && !odp.varovani, JSON.stringify(odp));
  const ov = (await nactiB59('2026-OPR-CN-0850.json')).varianty[0].zamek.overeni;
  test('B59: server poctivý výsledek ověří (shoda)', ov && ov.stav === 'shoda' && ov.rozdilu === 0,
    JSON.stringify(ov));
  test('B59: razítko nese verzi serveru i verzi, která výsledek spočítala',
    ov && ov.server === VERZE_SERVERU && ov.klient === 'v-klient-matice', JSON.stringify(ov));
}
{
  const podvrh = odesliB59(zakazkaSCeny('2026 - OPR - CN - 0851'),
    (r) => { r.ock.souhrn.zakladSDph = 1; });
  /* POJISTKA PROTI PRÁZDNÉMU TESTU: data jsou poctivá — liší se jen výsledek. */
  test('B59: podvrh mění opravdu jen zmrazený výsledek',
    zam.zamekVysledekRozdily(podvrh.varianty[0].zamek.vysledek,
      zam.zamekVysledekSpocti(podvrh.varianty[0], JEKLY_T, '')).pocet === 1);
  const o = await odmitnutyB59(podvrh);
  test('B59 + RJ #704-2: podvržený výsledek nového zámku server odmítne (409, nic neuloženo)', odmitnutoOk(o), JSON.stringify(o));
  test('B59 + RJ: hláška jmenuje nabídku a radí obnovit stránku (Ctrl+F5)', /0851/.test(String(o.odp.chyba || ''))
    && /Ctrl\+F5/.test(String(o.odp.chyba || '')), o.odp.chyba);
  test('B59: rozpor = nesouhlasi, 1 rozdíl', o.ov && o.ov.stav === 'nesouhlasi' && o.ov.rozdilu === 1, JSON.stringify(o.ov));
  test('B59: razítko jmenuje, kde se výsledek rozchází',
    o.ov && o.ov.cesty.indexOf('ock.souhrn.zakladSDph') >= 0, JSON.stringify(o.ov));
}
{
  /* Klient razítko nepřepíše ani nesmaže: u zámku, který už v databázi je
   * (s „nesouhlasi" z doby před RJ nebo z obnovy ze souboru), se bere z uložené
   * verze. Stav „před RJ" se zapíše přímo do úložiště. */
  const poctiva = odesliB59(zakazkaSCeny('2026 - OPR - CN - 0856'));
  const o0 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: poctiva }, cObch)).json();
  test('B59: příprava — poctivý zámek uložen', o0.ok === true, JSON.stringify(o0));
  const klic = 'zakazky/z/2026-OPR-CN-0856.json';
  const raw = JSON.parse(pamet.get(klic));
  raw.varianty[0].zamek.overeni = { stav: 'nesouhlasi', rozdilu: 1, cesty: ['ock.souhrn.zakladSDph'], kdy: raw.varianty[0].zamek.kdy, server: 'starsi', klient: 'v-klient-matice' };
  pamet.set(klic, JSON.stringify(raw));
  const ulozena = await nactiB59('2026-OPR-CN-0856.json');
  const prepis = JSON.parse(JSON.stringify(ulozena));
  prepis.kontakt = 'Jiný kontakt, zámku se to netýká';   // Z1: název akce je po odeslání zmrazený
  prepis.varianty[0].zamek.overeni = { stav: 'shoda', rozdilu: 0, cesty: [], server: 'x', klient: 'x' };
  const odpPrepis = await post(zakazky, 'http://x/api/zakazky', { zakazka: prepis }, cObch);
  test('B59: uložení s podvrženým razítkem projde (razítko se zahodí)', odpPrepis.status === 200,
    String(odpPrepis.status));
  test('B59: podvržená „shoda" rozpor nepřepíše',
    (await nactiB59('2026-OPR-CN-0856.json')).varianty[0].zamek.overeni.stav === 'nesouhlasi');
  const bez = JSON.parse(JSON.stringify(await nactiB59('2026-OPR-CN-0856.json')));
  delete bez.varianty[0].zamek.overeni;
  await post(zakazky, 'http://x/api/zakazky', { zakazka: bez }, cObch);
  const poSmazani = (await nactiB59('2026-OPR-CN-0856.json')).varianty[0].zamek.overeni;
  test('B59: vynechané razítko rozpor nesmaže', poSmazani && poSmazani.stav === 'nesouhlasi',
    JSON.stringify(poSmazani));
}

/* ---------- B119: NOVÝ ZÁMEK SE OVĚŘUJE PŘÍSNĚ (audit 2. 10. 2026) ----------
 * Uvolnění P6 přeskakovalo řádek bez protějšku: příplatek s vymyšleným
 * `origNazev` a jinou cenou se nespároval, nikdo ho neporovnal a razítko
 * bylo „shoda" — dotisk odeslané nabídky pak bral podvrženou cenu. Když
 * výsledek spočítala tatáž verze jako server, nespárovaný řádek je rozdíl
 * a jádro nese i součty příplatků a volitelných. Před opravou 3 OK / 5 FAIL,
 * po opravě 8 / 0. */
{
  const odesliVerzi = (z, build, uprav) => {
    const v = z.varianty[0];
    const vysledek = zam.zamekVysledekSpocti(v, JEKLY_T, build);
    if (uprav) uprav(vysledek);
    zam.zamkniVariantu(v, { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv',
      cislo: zam.variantaCislo(z, v), vysledek });
    return z;
  };
  const tataz = 'v' + VERZE_SERVERU;
  /* poctivý výsledek téže verze: přísné porovnání nesmí hlásit falešný rozpor */
  const poctiva = odesliVerzi(zakazkaSCeny('2026 - OPR - CN - 1191'), tataz);
  const o1 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: poctiva }, cObch)).json();
  const ov1 = (await nactiB59('2026-OPR-CN-1191.json')).varianty[0].zamek.overeni;
  test('B119: poctivý zámek téže verze = shoda (přísné porovnání bez falešného rozporu)',
    o1.ok === true && !o1.varovani && ov1 && ov1.stav === 'shoda' && !ov1.volne, JSON.stringify(ov1));
  /* podvržená cena příplatku pod unikátním názvem */
  const podvrh = (r) => {
    const p = r.ock.priplatky[0];
    p.origNazev = p.nazev = p.key = 'Příplatek, který server nezná';
    p.sMarzi = 1; p.naklad = 1;
  };
  const z2 = odesliVerzi(zakazkaSCeny('2026 - OPR - CN - 1192'), tataz, podvrh);
  test('B119: pojistka — volné porovnání (P6) podvrh nepozná',
    zam.zamekVysledekRozdily(z2.varianty[0].zamek.vysledek, zam.zamekVysledekSpocti(z2.varianty[0], JEKLY_T, '')).pocet === 0);
  const o2 = await odmitnutyB59(z2), ov2 = o2.ov;
  test('B119: podvržený příplatek s unikátním názvem → nesouhlasí', ov2 && ov2.stav === 'nesouhlasi',
    JSON.stringify(ov2));
  test('B119 + RJ #704-2: server ho odmítne (409, nic neuloženo)', odmitnutoOk(o2), JSON.stringify(o2.odp));
  /* řádek navíc (levný příplatek pod vymyšleným názvem), součty beze změny:
   * chytí ho jen to, že nespárovaný řádek zámku je rozdíl */
  const z5 = odesliVerzi(zakazkaSCeny('2026 - OPR - CN - 1195'), tataz, (r) => {
    r.ock.priplatky.push(Object.assign({}, r.ock.priplatky[0], { origNazev: 'Navíc', nazev: 'Navíc', key: 'navic', sMarzi: 1, naklad: 1 })); });
  const o5 = await odmitnutyB59(z5), ov5 = o5.ov;
  test('B119: řádek navíc ve zmrazeném výsledku → nesouhlasí (odmítnuto 409)', ov5 && ov5.stav === 'nesouhlasi' && odmitnutoOk(o5), JSON.stringify(ov5));
  /* vynechaný součet příplatků (jádro přísného porovnání) */
  const z3 = odesliVerzi(zakazkaSCeny('2026 - OPR - CN - 1193'), tataz, (r) => { delete r.ock.souhrn.priplatkyCena; });
  const o3 = await odmitnutyB59(z3), ov3 = o3.ov;
  test('B119: chybějící součet příplatků → nesouhlasí (odmítnuto 409)', ov3 && ov3.stav === 'nesouhlasi' && odmitnutoOk(o3)
    && ov3.cesty.indexOf('ock.souhrn.priplatkyCena') >= 0, JSON.stringify(ov3));
  /* Verzi ve výsledku posílá klient — jiný `build` nesmí přepnout na volné
   * porovnání (revize 6. 10. 2026: obchvat B119). */
  const z4 = odesliVerzi(zakazkaSCeny('2026 - OPR - CN - 1194'), 'v-starsi-stranka', podvrh);
  const o4 = await odmitnutyB59(z4), ov4 = o4.ov;
  test('B119: podvrh s jinou verzí ve výsledku → nesouhlasí (verze z klienta režim neurčuje; odmítnuto 409)',
    ov4 && ov4.stav === 'nesouhlasi' && !ov4.volne && odmitnutoOk(o4), JSON.stringify(ov4));
  const z6 = odesliVerzi(zakazkaSCeny('2026 - OPR - CN - 1196'), 'v-starsi-stranka');
  await post(zakazky, 'http://x/api/zakazky', { zakazka: z6 }, cObch);
  const ov6 = (await nactiB59('2026-OPR-CN-1196.json')).varianty[0].zamek.overeni;
  test('B119: poctivý výsledek s jinou verzí = shoda (stejný tvar výsledku)', ov6 && ov6.stav === 'shoda', JSON.stringify(ov6));
  /* B146 (audit 12. 10. 2026): pole řádků mimo jádro (ock.priplatky)
   * nahrazené objektem, null nebo vynechané se v přísném porovnání nepočítalo
   * jako rozdíl — podvržené řádky šly schovat změnou tvaru. Před opravou
   * „shoda" u všech tří, po opravě „nesouhlasí". */
  let cisloB146 = 1197;
  for (const [popis, uprav, cesta] of [['objektem', r => { r.ock.priplatky = {}; }], ['null', r => { r.ock.priplatky = null; }],
    ['vynechané', r => { delete r.ock.priplatky; }], ['navíc (jen v zámku)', r => { r.ock.radkyNavic = [{ nazev: 'x', sMarzi: 1 }]; }, 'ock.radkyNavic']]) {
    const c = String(cisloB146++);
    const z = odesliVerzi(zakazkaSCeny('2026 - OPR - CN - ' + c), tataz, uprav);
    const o = await odmitnutyB59(z), ov = o.ov;
    test('B146: pole řádků ' + popis + ' → nesouhlasí (odmítnuto 409)', ov && ov.stav === 'nesouhlasi' && odmitnutoOk(o)
      && ov.cesty.indexOf(cesta || 'ock.priplatky') >= 0, JSON.stringify(ov));
  }
  /* Volné porovnání (starý zámek, P6) tvar dál nehlídá — jiná verze aplikace. */
  { const z = odesliVerzi(zakazkaSCeny('2026 - OPR - CN - 1201'), tataz);
    const v = z.varianty[0], kl = JSON.parse(JSON.stringify(v.zamek.vysledek)); kl.ock.priplatky = {};
    test('B146: volné porovnání jiný tvar pole dál nepočítá (jiná verze aplikace)',
      zam.zamekVysledekRozdily(kl, zam.zamekVysledekSpocti(v, JEKLY_T, '')).pocet === 0); }
}
{
  /* Podvržené razítko u NOVÉHO zámku: server ho spočítá sám. */
  const z = odesliB59(zakazkaSCeny('2026 - OPR - CN - 0852'), (r) => { r.ock.souhrn.zakladCena += 1000; });
  z.varianty[0].zamek.overeni = { stav: 'shoda', rozdilu: 0, cesty: [], server: 'x', klient: 'x' };
  const o = await odmitnutyB59(z);
  test('B59: podvržená „shoda" u nového zámku neprojde — server spočítá svou a odmítne (RJ 409)',
    odmitnutoOk(o) && o.ov && o.ov.stav === 'nesouhlasi' && o.ov.server === VERZE_SERVERU, JSON.stringify(o.odp));
}
{
  /* Zámek bez zmrazeného výsledku (starší klient, chyba výpočtu v prohlížeči):
   * dokumenty počítají z dat, která server hlídá sám — razítko nevzniká
   * a podvržené se zahodí. */
  const z = zakazkaSCeny('2026 - OPR - CN - 0853');
  zamkniJakoAplikace(z, z.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv',
    cislo: zam.variantaCislo(z, z.varianty[0]) });
  z.varianty[0].zamek.overeni = { stav: 'shoda' };
  const odp = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cObch)).json();
  test('B59: zámek bez výsledku se uloží bez varování', odp.ok === true && !odp.varovani, JSON.stringify(odp));
  test('B59: a razítko nedostane (ani podvržené)',
    !('overeni' in (await nactiB59('2026-OPR-CN-0853.json')).varianty[0].zamek));
}
{
  /* P6 (K15-N67, 25. 9. 2026): poctivá nabídka ze stránky načtené před
   * nasazením nové verze. Čísla sedí, liší se jen tvar — klíč navíc, klíč,
   * který starší verze neměla, jiný text položky. Do opravy to server
   * razítkoval „nesouhlasí" a lišta zámku strašila u každého, kdo nabídku
   * otevřel. */
  /* B232 (dávka BZ, J. V. 21. 11. 2026): přísné ověření nového zámku vyžaduje
   * všechna čísla — klíč s ČÍSLEM jen na jedné straně je od BZ rozdíl (test
   * níž). Tolerance P6 dál platí pro texty, příznaky a klíče bez čísel. */
  const z = odesliB59(zakazkaSCeny('2026 - OPR - CN - 0854'), (r) => {
    r.ock.klicZeStarsiVerze = { poznamka: 'jen ve starší verzi', priznak: true };
    const sekce = Object.keys(r.ock.sekce).find(k => Array.isArray(r.ock.sekce[k]) && r.ock.sekce[k].length);
    r.ock.sekce[sekce][0].popisNabidka = 'Dodatkový text z jiné verze';
  });
  const odp = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cObch)).json();
  const ov = (await nactiB59('2026-OPR-CN-0854.json')).varianty[0].zamek.overeni;
  test('P6: jiný tvar výsledku při stejných číslech = shoda (bez varování)',
    odp.ok === true && !odp.varovani && ov && ov.stav === 'shoda', JSON.stringify({ odp, ov }));
}
{
  /* B232: číslo navíc / vypuštěná čísla (odvozené rozměry) = nesouhlasí. */
  const z = odesliB59(zakazkaSCeny('2026 - OPR - CN - 0857'), (r) => {
    r.ock.klicZeStarsiVerze = { pocet: 3 };
    delete r.ock.odvozene;
  });
  const o = await odmitnutyB59(z), ov = o.ov;
  test('B232 + RJ #704-2: číslo jen v jednom výsledku nového zámku = nesouhlasí → odmítnuto 409',
    odmitnutoOk(o) && ov && ov.stav === 'nesouhlasi'
      && ov.cesty.indexOf('ock.klicZeStarsiVerze') >= 0 && ov.cesty.indexOf('ock.odvozene') >= 0, JSON.stringify(ov));
}
{
  /* …ale podvrh, který jádro dokumentu vynechá, shodu nedostane. */
  const z = odesliB59(zakazkaSCeny('2026 - OPR - CN - 0855'), (r) => { delete r.ock.souhrn; });
  const o = await odmitnutyB59(z), ov = o.ov;
  test('P6: výsledek bez souhrnu OCK = nesouhlasí (jádro dokumentu chybí; RJ: odmítnuto 409)',
    odmitnutoOk(o) && ov && ov.stav === 'nesouhlasi' && ov.cesty.indexOf('ock.souhrn.zakladCena') >= 0, JSON.stringify(ov));
}

/* ============================================================
 * BEZPEČNOSTNÍ AUDIT 22. 8. 2026 — nálezy B1, B2, B3
 *
 * Tři místa, kde server do té doby věřil tomu, co poslal klient: tvar
 * identifikátorů (B1 — id šlo do onclick), rozhodnutí o slevě (B2 — stav
 * „schváleno" psal prohlížeč) a odemčení odeslané nabídky (B3 — roli
 * správce ověřoval jen prohlížeč). Každý test tu posílá přesně ten
 * požadavek, který by poslal upravený klient.
 * ============================================================ */

console.log('\n===== AUDIT B1: TVAR IDENTIFIKÁTORŮ =====\n');

const xssZak = zakazkaCislo('2026 - OPR - CN - 0960');
xssZak.varianty[0].id = "x');fetch('/api/zaloha');//";
xssZak.aktivni = xssZak.varianty[0].id;
const xssOdp = await post(zakazky, 'http://x/api/zakazky', { zakazka: xssZak }, cObch);
test('B1: id varianty se skriptem server odmítne (400)', xssOdp.status === 400, 'vrátil ' + xssOdp.status);
test('B1: odmítnutí je srozumitelné a bez vnitřku serveru',
  /identifik/i.test(JSON.stringify(await xssOdp.json())));
const xssMin = zakazkaCislo('2026 - OPR - CN - 0960');
xssMin.varianty[0].id = "v1')x(";     // nejmenší nutná sada: apostrof a závorky
test('B1: stačí apostrof a závorky v id a server odmítne',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: xssMin }, cObch)).status === 400);
const xssPozn = zakazkaCislo('2026 - OPR - CN - 0961');
xssPozn.poznamky = [{ id: "p');alert(1);//", text: 'x' }];
test('B1: id poznámky se skriptem server odmítne',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: xssPozn }, cObch)).status === 400);
const xssPril = zakazkaCislo('2026 - OPR - CN - 0961');
xssPril.prilohy = [{ id: '<img src=x onerror=alert(1)>', nazev: 'a' }];
test('B1: id přílohy se značkou server odmítne',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: xssPril }, cObch)).status === 400);
const ciste = zakazkaCislo('2026 - OPR - CN - 0961');
ciste.poznamky = [{ id: 'pz1abc', text: 'x' }]; ciste.prilohy = [{ id: 'pr_1-2.3', nazev: 'a' }];
test('B1: běžné identifikátory aplikace projdou',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: ciste }, cObch)).status === 200);

console.log('\n===== AUDIT B3: ODEMČENÍ ODESLANÉ NABÍDKY =====\n');

const odemZak = zakazkaCislo('2026 - OPR - CN - 0962');
zamkniJakoAplikace(odemZak, odemZak.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Obchodník' });
test('B3: příprava — zamčená zakázka uložena',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: odemZak }, cObch)).status === 200);
const odemPodvrh = JSON.parse(JSON.stringify(odemZak));
odemPodvrh.varianty[0].odemceni = [{ kdy: new Date().toISOString(), kdo: 'Podvržený správce', duvod: 'x',
                                     zamek: odemPodvrh.varianty[0].zamek }];
odemPodvrh.varianty[0].zamek = null;
test('B3: obchodník nemůže odemknout přes odemceni[] (403)',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: odemPodvrh }, cObch)).status === 403);
test('B3: ani vedoucí ne (403)',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: odemPodvrh }, UCTY['Vedoucí'].cookie)).status === 403);
const poPokusu = await (await get(zakazky,
  'http://x/api/zakazky?soubor=2026-OPR-CN-0962.json', cAdmin)).json();
test('B3: po odmítnutém pokusu je zámek v databázi nedotčen',
  zam.variantaUzamcena(poPokusu.zakazka.varianty[0]));
const odemAdmin = await post(zakazky, 'http://x/api/zakazky', { zakazka: odemPodvrh }, cAdmin);
test('B3: administrátor odemkne', odemAdmin.status === 200, 'vrátil ' + odemAdmin.status);
const poOdemceni = await (await get(zakazky,
  'http://x/api/zakazky?soubor=2026-OPR-CN-0962.json', cAdmin)).json();
const zaznamOdem = poOdemceni.zakazka.varianty[0].odemceni.slice(-1)[0];
test('B3: razítko „kdo odemkl" píše server z relace, ne z těla',
  zaznamOdem.kdo !== 'Podvržený správce' && zaznamOdem.kdo.includes(ADMIN_EMAIL), JSON.stringify(zaznamOdem));
/* Druhý krok útoku: po odemčení přepsat data. Teď už zakázka zamčená není,
 * takže obchodník data změnit smí — to je správně, odemčení bylo doložené
 * správcem. Útok stál na tom, že KROK 1 udělal obchodník sám. */

console.log('\n===== AUDIT B2: ROZHODNUTÍ O SLEVĚ =====\n');

/* Stropy pro tuhle sadu: program má z přípravy jen minMarze; doplníme
 * ukázkové stropy (obchodník 3 %, vedoucí 10 %), jako v test_schvalovani.js.
 * Minimální marže je tu VYPNUTÁ (0): sada prověřuje strop role a zkušební
 * zakázka má marži tak nízkou, že by slevy 6 a 15 % od 25. 9. 2026 (#341)
 * odmítla už kontrola marže. Marži prověřuje vlastní sada níž. */
await post(program, 'http://x/api/program',
  { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(),
    slevy: { minMarze: 0, stropy: { 'Obchodník': 0.03, 'Vedoucí': 0.10, 'Administrátor': 1 } } }, cAdmin);
function slevaPodvrh(p) {
  return { procenta: p, schema: '', role: 'Obchodník', poznamka: '', stav: 'schváleno',
           schvalenoProc: p, schvalil: 'Vedoucí Podvržený', schvalilKdy: '2026-08-22T00:00:00Z' };
}
const slZak = zakazkaCislo('2026 - OPR - CN - 0963');
slZak.varianty[0].data.sleva = slevaPodvrh(6);
const slOdp = await post(zakazky, 'http://x/api/zakazky', { zakazka: slZak }, cObch);
test('B2: obchodník nemůže uložit slevu jako schválenou (403)', slOdp.status === 403, 'vrátil ' + slOdp.status);
const slProj = zakazkaCislo('2026 - OPR - CN - 0963');
slProj.varianty[0].data.slevaProj = slevaPodvrh(6);
test('B2: totéž pro slevu PROJ',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: slProj }, cObch)).status === 403);
const slAuto = zakazkaCislo('2026 - OPR - CN - 0963');
slAuto.varianty[0].data.sleva = { ...slevaPodvrh(6), stav: 'schváleno automaticky', schvalil: '', schvalenoProc: undefined };
test('B2: obchodník nemůže označit slevu nad stropem jako „schváleno automaticky"',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: slAuto }, cObch)).status === 403);
const slCeka = zakazkaCislo('2026 - OPR - CN - 0963');
slCeka.varianty[0].data.sleva = { ...slevaPodvrh(6), stav: 'čeká na schválení', schvalil: '', schvalenoProc: undefined };
test('B2: žádost „čeká na schválení" obchodník uloží',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: slCeka }, cObch)).status === 200);
const slVed = await post(zakazky, 'http://x/api/zakazky', { zakazka: slZak }, UCTY['Vedoucí'].cookie);
test('B2: vedoucí slevu 6 % schválí', slVed.status === 200, 'vrátil ' + slVed.status);
const slPo = await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0963.json', cAdmin)).json();
test('B2: jméno schvalovatele píše server z relace',
  slPo.zakazka.varianty[0].data.sleva.schvalil !== 'Vedoucí Podvržený'
  && slPo.zakazka.varianty[0].data.sleva.schvalilEmail === UCTY['Vedoucí'].email,
  JSON.stringify(slPo.zakazka.varianty[0].data.sleva));
test('B2: obchodník pak zakázku se schválenou slevou beze změny uloží',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: slPo.zakazka }, cObch)).status === 200);
const slVedNad = zakazkaCislo('2026 - OPR - CN - 0964');
slVedNad.varianty[0].data.sleva = slevaPodvrh(15);
test('B2: vedoucí nemůže schválit slevu nad svůj strop (403)',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: slVedNad }, UCTY['Vedoucí'].cookie)).status === 403);
test('B2: administrátor schválí i slevu nad stropem vedoucího',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: slVedNad }, cAdmin)).status === 200);

console.log('\n===== #341 (B71): MINIMÁLNÍ MARŽE U SLEVY HLÍDÁ SERVER =====\n');
{
  /* Hranici dopočítáme týmž jádrem, které běží na serveru (načetlo se prvním
   * voláním funkce), ať test nezávisí na konkrétním ceníku. */
  /* SM8 #864 (3. 12. 2026): mez marže je hranice schvalování, ne zákaz.
   * Obchodník má v téhle sadě neomezený strop, aby se poznalo, že ho pod mezí
   * zastaví právě mez (rozhoduje jen vedení), ne strop role. */
  const NAST_SL = { minMarze: 0.02, stropy: { 'Obchodník': 1, 'Vedoucí': 1, 'Administrátor': 1 } };
  await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), slevy: NAST_SL }, cAdmin);
  const JEK = require('../src/jekly.json');
  const vzor = zakazkaCislo('2026 - OPR - CN - 0971');
  const z = globalThis.schvalovaniZakladCasti(vzor.varianty[0], JEK, 'ock');
  let pod = 0, ztr = 0;
  for (let p = 1; p <= 95 && !pod; p++)
    if (globalThis.slevaVyhodnot(z.zakladCena, z.zakladNaklad, { procenta: p }, NAST_SL).podMarzi) pod = p;
  for (let p = 1; p <= 95 && !ztr; p++)
    if (globalThis.slevaVyhodnot(z.zakladCena, z.zakladNaklad, { procenta: p }, NAST_SL).ztrata) ztr = p;
  test('#341: příprava — hranice marže i ztráty se daly dopočítat', pod > 0 && ztr > pod, JSON.stringify([z, pod, ztr]));
  const auto = (p) => ({ procenta: p, schema: '', role: 'Obchodník', poznamka: '', stav: 'schváleno automaticky' });
  const podvrhM = zakazkaCislo('2026 - OPR - CN - 0971');
  podvrhM.varianty[0].data.sleva = auto(pod);
  const odp = await post(zakazky, 'http://x/api/zakazky', { zakazka: podvrhM }, cObch);
  const telo = await odp.json();
  test('#341/SM8: slevu pod mezí marže „schváleno automaticky" od obchodníka server neuloží (403)',
    odp.status === 403 && /mezí marže/.test(telo.chyba || ''), odp.status + ' ' + JSON.stringify(telo));
  const ulozeno = await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0971.json', cAdmin);
  test('#341: odmítnutá zakázka v databázi nevznikla', ulozeno.status === 404, 'vrátil ' + ulozeno.status);
  test('SM8: vedoucí pod mezí ve svém stropu uloží „schváleno automaticky" (200)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: podvrhM }, UCTY['Vedoucí'].cookie)).status === 200);
  const ok = zakazkaCislo('2026 - OPR - CN - 0972');
  ok.varianty[0].data.sleva = auto(pod - 1);
  test('#341: sleva těsně nad mezí se obchodníkovi uloží automaticky',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: ok }, cObch)).status === 200);
  const zam = zakazkaCislo('2026 - OPR - CN - 0973');
  zam.varianty[0].data.sleva = { ...auto(ztr), stav: 'zamítnuto', zamitl: '' };
  test('#341: automaticky zamítnutá ztrátová sleva se uloží (do ceny se nepropíše)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: zam }, cObch)).status === 200);
  /* SM8: schválení pod mezí jen vedení, i když má obchodník strop. */
  const ceka = zakazkaCislo('2026 - OPR - CN - 0974');
  ceka.varianty[0].data.sleva = { ...auto(pod), stav: 'čeká na schválení', podMezi: true };
  test('SM8: žádost pod mezí („čeká") obchodník uloží',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: ceka }, cObch)).status === 200);
  const schv = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0974.json', cAdmin)).json()).zakazka;
  Object.assign(schv.varianty[0].data.sleva, { stav: 'schváleno', schvalenoProc: pod, schvalil: 'já', schvalilRole: 'Administrátor' });
  delete schv.varianty[0].data.sleva.podMezi;
  const odpO = await post(zakazky, 'http://x/api/zakazky', { zakazka: schv }, cObch);
  const teloO = await odpO.json();
  test('SM8: obchodník (i s neomezeným stropem) slevu pod mezí neschválí (403)',
    odpO.status === 403 && /vedoucí nebo administrátor/.test(teloO.chyba || ''), odpO.status + ' ' + JSON.stringify(teloO));
  const odpV = await post(zakazky, 'http://x/api/zakazky', { zakazka: schv }, UCTY['Vedoucí'].cookie);
  const poV = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0974.json', cAdmin)).json()).zakazka;
  test('SM8: vedoucí slevu pod mezí schválí a server zapíše roli schvalovatele z relace',
    odpV.status === 200 && poV.varianty[0].data.sleva.stav === 'schváleno'
    && poV.varianty[0].data.sleva.schvalilRole === 'Vedoucí', odpV.status + ' ' + JSON.stringify(poV.varianty[0].data.sleva));
  /* Ztráta (J. V. 3. 12. přes koordinaci): obchodník a vedoucí ne, administrátor smí. */
  const ztrZ = zakazkaCislo('2026 - OPR - CN - 0978');
  ztrZ.varianty[0].data.sleva = { ...auto(ztr) };
  const odpZ = await post(zakazky, 'http://x/api/zakazky', { zakazka: ztrZ }, UCTY['Vedoucí'].cookie);
  const teloZ = await odpZ.json();
  test('SM8: ztrátovou slevu „automaticky" vedoucí neuloží ani s neomezeným stropem (403)',
    odpZ.status === 403 && /náklady/.test(teloZ.chyba || ''), odpZ.status + ' ' + JSON.stringify(teloZ));
  test('SM8: ztrátovou slevu „automaticky" obchodník neuloží (403)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: ztrZ }, cObch)).status === 403);
  test('SM8: ztrátovou slevu administrátor ve svém stropu uloží (200)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: ztrZ }, cAdmin)).status === 200);
  const ztrC = zakazkaCislo('2026 - OPR - CN - 0979');
  ztrC.varianty[0].data.sleva = { ...auto(ztr), stav: 'čeká na schválení', podMezi: true, ztrata: true };
  await post(zakazky, 'http://x/api/zakazky', { zakazka: ztrC }, cObch);
  const ztrS = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0979.json', cAdmin)).json()).zakazka;
  Object.assign(ztrS.varianty[0].data.sleva, { stav: 'schváleno', schvalenoProc: ztr, schvalil: 'já' });
  const odpZV = await post(zakazky, 'http://x/api/zakazky', { zakazka: ztrS }, UCTY['Vedoucí'].cookie);
  const teloZV = await odpZV.json();
  test('SM8: ztrátovou žádost vedoucí neschválí (403, jen administrátor)',
    odpZV.status === 403 && /administrátor/.test(teloZV.chyba || ''), odpZV.status + ' ' + JSON.stringify(teloZV));
  const odpZA = await post(zakazky, 'http://x/api/zakazky', { zakazka: ztrS }, cAdmin);
  const poZA = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0979.json', cAdmin)).json()).zakazka;
  test('SM8: ztrátovou žádost administrátor schválí a server zapíše jeho roli',
    odpZA.status === 200 && poZA.varianty[0].data.sleva.schvalilRole === 'Administrátor', odpZA.status + ' ' + JSON.stringify(poZA.varianty[0].data.sleva));
  /* Revize SM8 R1 (sonda poradce): vedoucí schválí slevu NAD mezí, obchodník
   * pak změní zdvih a marže po slevě spadne pod mez. Schválení pokles nekryje:
   * uložení projde, ale sleva čeká a do ceny nejde. */
  const zdvihZ = zakazkaCislo('2026 - OPR - CN - 0966');
  const zd0 = zdvihZ.varianty[0].data.ock.zadani.zdvih;
  const podMarziPri = (zd, p) => {
    const kop = JSON.parse(JSON.stringify(zdvihZ.varianty[0])); kop.data.ock.zadani.zdvih = zd;
    const zz = globalThis.schvalovaniZakladCasti(kop, JEK, 'ock');
    return !!zz && globalThis.slevaVyhodnot(zz.zakladCena, zz.zakladNaklad, { procenta: p }, NAST_SL).podMarzi;
  };
  let pR1 = 0, zdR1 = 0;
  for (const f of [0.5, 0.7, 1.3, 1.6, 2, 3]) {
    for (let p = 1; p <= 95 && !pR1; p++)
      if (!podMarziPri(zd0, p) && podMarziPri(+(zd0 * f).toFixed(3), p)) { pR1 = p; zdR1 = +(zd0 * f).toFixed(3); }
    if (pR1) break;
  }
  test('revize SM8 R1: příprava — změna zdvihu stáhne marži pod mez', pR1 > 0, JSON.stringify([zd0, pR1, zdR1]));
  zdvihZ.varianty[0].data.sleva = { ...auto(pR1), role: 'Obchodník', stav: 'čeká na schválení' };
  await post(zakazky, 'http://x/api/zakazky', { zakazka: zdvihZ }, cObch);
  const zdS = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0966.json', cAdmin)).json()).zakazka;
  Object.assign(zdS.varianty[0].data.sleva, { stav: 'schváleno', schvalenoProc: pR1, schvalil: 'já' });
  const odpZS = await post(zakazky, 'http://x/api/zakazky', { zakazka: zdS }, UCTY['Vedoucí'].cookie);
  const zdV = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0966.json', cAdmin)).json()).zakazka;
  test('revize SM8 R1: vedoucí schválí slevu nad mezí (razítko „pod mezí" nemá)',
    odpZS.status === 200 && zdV.varianty[0].data.sleva.stav === 'schváleno' && !zdV.varianty[0].data.sleva.schvalenoPodMezi,
    odpZS.status + ' ' + JSON.stringify(zdV.varianty[0].data.sleva));
  zdV.varianty[0].data.ock.zadani.zdvih = zdR1;     // obchodník změní zadání, sleva beze změny
  const odpZO = await post(zakazky, 'http://x/api/zakazky', { zakazka: zdV }, cObch);
  const zdO = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0966.json', cAdmin)).json()).zakazka;
  const slO = zdO.varianty[0].data.sleva;
  test('revize SM8 R1: po poklesu pod mez změnou zadání sleva čeká a neplatí (dřív 200 a platila)',
    odpZO.status === 200 && slO.stav === 'čeká na schválení' && !globalThis.slevaPlati(slO) && slO.podMezi === true,
    odpZO.status + ' ' + JSON.stringify(slO));
  /* Revize SM8 D1: neaktuální prohlížeč vytiskne nabídku se schválením, které
   * pokles pod mez nekryje, a uloží nový zámek se „schváleno“ → 409, nic se
   * neuloží (zámek na serveru není). Bez nového zámku tiché „čeká“ (viz výš). */
  const d1Z = zakazkaCislo('2026 - OPR - CN - 0967');
  d1Z.varianty[0].data.sleva = { ...auto(pR1), role: 'Obchodník', stav: 'čeká na schválení' };
  await post(zakazky, 'http://x/api/zakazky', { zakazka: d1Z }, cObch);
  const d1S = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0967.json', cAdmin)).json()).zakazka;
  Object.assign(d1S.varianty[0].data.sleva, { stav: 'schváleno', schvalenoProc: pR1, schvalil: 'já' });
  await post(zakazky, 'http://x/api/zakazky', { zakazka: d1S }, UCTY['Vedoucí'].cookie);
  const d1V = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0967.json', cAdmin)).json()).zakazka;
  d1V.varianty[0].data.ock.zadani.zdvih = zdR1;     // změna zadání pod mez, prohlížeč stav nepřepočítal
  zamkniJakoAplikace(d1V, d1V.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Obchodník D1' });
  const odpD1 = await post(zakazky, 'http://x/api/zakazky', { zakazka: d1V }, cObch);
  const teloD1 = await odpD1.json();
  const poD1 = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0967.json', cAdmin)).json()).zakazka;
  test('revize SM8 D1: tisk (nový zámek) se schválením, které pokles pod mez nekryje → 409 a věta o mezi',
    odpD1.status === 409 && /klesla pod mez/.test(teloD1.chyba || ''), odpD1.status + ' ' + JSON.stringify(teloD1));
  test('revize SM8 D1: po 409 zámek na serveru není a schválení i zadání zůstaly',
    !(poD1.varianty[0].zamek && poD1.varianty[0].zamek.zamceno) && poD1.varianty[0].data.sleva.stav === 'schváleno'
    && poD1.varianty[0].data.ock.zadani.zdvih !== zdR1, JSON.stringify([poD1.varianty[0].zamek, poD1.varianty[0].data.sleva.stav]));
  /* Zpět na nastavení sady B2 (minimum vypnuté, ukázkové stropy): další sady
   * ukládají slevu 6 % nad zkušebním ceníkem a prověřují jiné věci než marži. */
  await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(),
      slevy: { minMarze: 0, stropy: { 'Obchodník': 0.03, 'Vedoucí': 0.10, 'Administrátor': 1 } } }, cAdmin);
}

console.log('\n===== #340 (P1): TYPY POLÍ ZAKÁZKY HLÍDÁ SERVER =====\n');
{
  const typ = zakazkaCislo('2026 - OPR - CN - 0975');
  typ.varianty[0].data.cenik.dph = '<img src=x onerror=alert(1)>';
  const odp = await post(zakazky, 'http://x/api/zakazky', { zakazka: typ }, cObch);
  const telo = await odp.json();
  test('#340: skript v číselném poli ceníku server odmítne (400)',
    odp.status === 400 && /nesprávného typu/.test(telo.chyba || '') && /cenik\.dph/.test(telo.chyba || ''),
    odp.status + ' ' + JSON.stringify(telo));
  test('#340: hláška nevrací samotnou hodnotu', !/onerror/.test(telo.chyba || ''));
  const vycet = zakazkaCislo('2026 - OPR - CN - 0976');
  vycet.varianty[0].data.ock.zadani.typPortalu = "x' onmouseover='alert(1)";
  const odpV = await post(zakazky, 'http://x/api/zakazky', { zakazka: vycet }, cObch);
  test('#340: volbu mimo výčet server odmítne (400)', odpV.status === 400,
    odpV.status + ' ' + JSON.stringify(await odpV.json()));
  const dobra = zakazkaCislo('2026 - OPR - CN - 0977');
  dobra.varianty[0].data.cenik.dph = '';
  test('#340: prázdno v čísle („prázdno není nula") se uloží',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: dobra }, cObch)).status === 200);
}

console.log('\n===== B96: KROK OBCHODNÍHO ZAOKROUHLENÍ HLÍDÁ SERVER =====\n');
{
  /* 21. kolo (29. 9. 2026): obchodník uložil variantu bez slevy s krokem
   * ⌊z/2⌋+1 směrem dolů a cena nabídky OCK klesla z 980 000 na 490 001 Kč
   * (marže −66 %) — výčet kroků platil jen pro <select> v UI. Stropy jako
   * v zadání: Obchodník 3 %, Vedoucí 10 %, minimální marže 10 %. Před
   * opravou útoky vracely 200. */
  const NAST_B96 = { minMarze: 0.10, stropy: { 'Obchodník': 0.03, 'Vedoucí': 0.10, 'Administrátor': 1 } };
  await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), slevy: NAST_B96 }, cAdmin);
  const ZR = require('../src/zaokrouhleni.js');
  let cisloB96 = 9601;   // vlastní rozsah 9601–9640 (0980–0999 patří dalším oddílům)
  const novaB96 = () => zakazkaSCeny('2026 - OPR - CN - ' + (cisloB96++));
  const ulozB96 = async (z, c, extra) => { const r = await post(zakazky, 'http://x/api/zakazky', Object.assign({ zakazka: z }, extra || {}), c);
    return { status: r.status, ...(await r.json()) }; };
  const vzor = novaB96();
  const zaklad = globalThis.vypocet(vzor.varianty[0].data.ock.zadani, vzor.varianty[0].data.cenik, JEKLY_T, {}).souhrn.zakladCena;
  const krokUtok = Math.floor(zaklad / 2) + 1;
  const cenaUtok = ZR.zaokrouhli(zaklad, { krok: krokUtok, smer: 'dolu' });
  test('B96: příprava — základ OCK zkušební zakázky ' + zaklad + ' Kč, krok ' + krokUtok + ' dolů by dal ' + cenaUtok + ' Kč',
    zaklad > 0 && cenaUtok < zaklad * 0.51, { zaklad, krokUtok, cenaUtok });

  /* 1) útok: krok mimo výčet u OCK */
  const z1 = novaB96(); z1.varianty[0].data.zaokr = { krok: krokUtok, smer: 'dolu' };
  const r1 = await ulozB96(z1, cObch);
  test('B96: obchodník s krokem ⌊z/2⌋+1 (mimo výčet) → 400 s cestou „varianta …: zaokr.krok"',
    r1.status === 400 && /varianta [^:]+: zaokr\.krok/.test(r1.chyba || ''), r1);
  test('B96: odmítnutá zakázka v databázi nevznikla (GET → 404)',
    (await get(zakazky, 'http://x/api/zakazky?soubor=' + encodeURIComponent(z1.cislo.replace(/\s+/g, '') + '.json'), cAdmin)).status === 404);
  /* 2) totéž u PROJ */
  const z2 = novaB96(); z2.varianty[0].data.zaokrProj = { krok: 12345, smer: 'dolu' };
  const r2 = await ulozB96(z2, cObch);
  test('B96: krok mimo výčet v zaokrProj → 400', r2.status === 400 && /zaokrProj\.krok/.test(r2.chyba || ''), r2);
  /* 3) směr mimo výčet */
  for (const smer of ['x', 'dolů']) {
    const z3 = novaB96(); z3.varianty[0].data.zaokr = { krok: 1000, smer };
    const r3 = await ulozB96(z3, cObch);
    test('B96: směr „' + smer + '" mimo výčet → 400', r3.status === 400, r3);
  }
  /* 4) oprava nesmí zablokovat běžnou práci: celý výčet projde */
  let vse = 0, zle = [];
  for (const k of ZR.ZAOKR_KROKY) for (const s of ZR.ZAOKR_SMERY) {
    const z4 = novaB96(); z4.varianty[0].data.zaokr = { krok: k.krok, smer: s.smer }; z4.varianty[0].data.zaokrProj = { krok: k.krok, smer: s.smer };
    const r4 = await ulozB96(z4, cObch); vse++; if (r4.status !== 200) zle.push(k.krok + '/' + s.smer + ': ' + r4.status + ' ' + (r4.chyba || ''));
  }
  test('B96: všech ' + vse + ' kombinací ZAOKR_KROKY × ZAOKR_SMERY (OCK i PROJ) se uloží (200)', vse === ZR.ZAOKR_KROKY.length * ZR.ZAOKR_SMERY.length && !zle.length, zle);
  const z4t = novaB96(); z4t.varianty[0].data.zaokr = { krok: '1000', smer: 'nahoru' };
  test('B96: krok zapsaný jako text („1000") se toleruje (200)', (await ulozB96(z4t, cObch)).status === 200);
  /* 5) nový zámek s krokem mimo výčet nevznikne (žádné „shoda") */
  const z5 = novaB96(); z5.varianty[0].data.zaokr = { krok: krokUtok, smer: 'dolu' }; odesliB59(z5);
  const r5 = await ulozB96(z5, cObch);
  test('B96: nový zámek (odeslání) s krokem mimo výčet → 400, zámek nevznikne', r5.status === 400, r5);
  /* 6) doklad: varianta zamčená už v uložené verzi s krokem mimo výčet
   * (vložená přímo do úložiště, jako by vznikla před opravou) */
  const z6 = novaB96(); const r6 = await ulozB96(z6, cAdmin);
  const klic6 = 'zakazky/z/' + r6.soubor;
  const ul6 = JSON.parse(pamet.get(klic6)); ul6.varianty[0].data.zaokr = { krok: krokUtok, smer: 'dolu' };
  zam.zamkniVariantu(ul6.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Historie', cislo: zam.variantaCislo(ul6, ul6.varianty[0]),
    vysledek: zam.zamekVysledekSpocti(ul6.varianty[0], JEKLY_T, 'v-historie') });
  pamet.set(klic6, JSON.stringify(ul6));
  const g6 = await nactiB59(r6.soubor);
  const a6 = zk.importZakazka(JSON.parse(JSON.stringify(g6))); a6.kontakt = (a6.kontakt || '') + ' (poznámka)';   // Z1: název akce je po odeslání zmrazený
  const r6a = await ulozB96(a6, cObch, { ocekavaneRazitko: g6.uloRazitko });
  test('B96: varianta zamčená už v uložené verzi s krokem mimo výčet se beze změny uloží (200 — doklad)', r6a.status === 200, r6a);
  const g6b = await nactiB59(r6.soubor);
  const b6 = zk.importZakazka(JSON.parse(JSON.stringify(g6b))); b6.varianty[0].data.zaokr = { krok: krokUtok + 1, smer: 'dolu' };
  const r6b = await ulozB96(b6, cObch, { ocekavaneRazitko: g6b.uloRazitko });
  test('B96: změna téže zamčené varianty → 409 (hlídá zámek, ne kontrola kroku)', r6b.status === 409, r6b);
  /* 6b) detekční skript najde zamčenou variantu s krokem mimo výčet */
  const { detekuj } = await import('../nastroje/detekce_zneuziti.mjs');
  const nal6 = detekuj({ zakazky: { [r6.soubor]: await nactiB59(r6.soubor) } });
  test('B96: detekční skript najde v záloze zamčenou variantu s krokem mimo výčet',
    nal6.length === 1 && nal6[0].kontrola === 'B96' && nal6[0].zamcena && nal6[0].mista[0].indexOf('zaokr: krok ' + krokUtok) === 0, nal6);
  /* 7) obnova ze zálohy: nezamčená varianta s krokem mimo výčet se přeskočí */
  const z7 = novaB96(); z7.varianty[0].data.zaokr = { krok: krokUtok, smer: 'dolu' };
  const jm7 = z7.cislo.replace(/\s+/g, '') + '.json';
  const o7 = await (await post(obnova, 'http://x/api/obnova', { zdroj: { soubor: { porizena: new Date().toISOString(), zakazky: { [jm7]: z7 } } },
    rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cAdmin)).json();
  const zk7 = o7.casti && o7.casti.zakazky;
  test('B96: obnova ze zálohy s krokem mimo výčet → zakázka přeskočena s důvodem (zaokr.krok)',
    !!zk7 && zk7.preskocene === 1 && /zaokr\.krok/.test(JSON.stringify(zk7.duvody || [])) && !pamet.has('zakazky/z/' + jm7), zk7 || o7);
  await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), slevy: { ...NAST_B96, minMarze: 0 } }, cAdmin);
}

console.log('\n===== B112: CENÍK VARIANTY A SKRYTÉ PŘEPISY PODLE ROLE HLÍDÁ SERVER =====\n');
{
  /* 21. kolo (29. 9. 2026), zápisová strana B88: obchodník ručním
   * požadavkem snížil cenu nabídky o 25–42 % — přirážka varianty 0,20 →
   * −0,10 (OCK −25 %), PROJ −0,30 (−41,7 %), cena profilů 100 → 1 (−14 %),
   * přepis množství a vlastní % sekce PROJ −50. Ceník a přepisy hlídalo jen
   * UI (matice zobrazení). Před opravou vše 200. Pravidlo: role bez práva
   * (tab.cenik, tab.cenikproj, pole.prirazka, sloupce.naklad — matice na
   * serveru, jinak výchozí) smí mít v ceníku jen hodnoty z uložené verze,
   * ze zveřejněného ceníku (i dřívější verze) nebo z jiné uložené varianty. */
  const NAST_B112 = { minMarze: 0, stropy: { 'Obchodník': 0.03, 'Vedoucí': 0.10, 'Administrátor': 1 } };
  const zverejni = async (c, cp) => (await (await post(program, 'http://x/api/program',
    { cenik: c, cenikProj: cp, slevy: NAST_B112 }, cAdmin)).json());
  const zv = await zverejni(ZC.zkusebniCenik(), ZC.zkusebniCenikProj());
  test('B112: příprava — zveřejněn zkušební ceník', zv.ok === true, zv);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: {} }, cAdmin);
  let cisloB112 = 9641;   // vlastní rozsah 9641–9699
  const novaB112 = () => zakazkaSCeny('2026 - OPR - CN - ' + (cisloB112++));
  const ulozB112 = async (z, c, extra) => { const r = await post(zakazky, 'http://x/api/zakazky', Object.assign({ zakazka: z }, extra || {}), c);
    return { status: r.status, ...(await r.json()) }; };
  /* Administrátor uloží zakázku, role `cookie` ji otevře, provede `zmena`
   * a uloží. Vrací odpověď serveru. */
  const upravB112 = async (zmena, cookie, priprava) => {
    const z = novaB112(); if (priprava) priprava(z);
    const r = await ulozB112(z, cAdmin);
    if (r.status !== 200) return { status: 'příprava ' + r.status, chyba: r.chyba };
    const g = await nactiB59(r.soubor);
    const a = zk.importZakazka(JSON.parse(JSON.stringify(g)));
    zmena(a);
    return ulozB112(a, cookie, { ocekavaneRazitko: g.uloRazitko });
  };
  const d0 = (a) => a.varianty[0].data;
  const cObchB = cObch, cVedB = UCTY['Vedoucí'].cookie;

  /* 1–8) útoky ručním požadavkem → 403 */
  const r1 = await upravB112(a => { d0(a).cenik.marze = 0.05; }, cObchB);
  test('B112: obchodník sníží přirážku varianty 0,20 → 0,05 → 403 „Ceník varianty smí měnit jen …"',
    r1.status === 403 && /Ceník varianty/.test(r1.chyba || '') && /cenik\.marze/.test(r1.chyba || ''), r1);
  const r2 = await upravB112(a => { d0(a).cenik.marze = -0.10; }, cObchB);
  test('B112: přirážka −0,10 → 403', r2.status === 403, r2);
  const r3 = await upravB112(a => { d0(a).cenik.profilasKgKc = 1; }, cObchB);
  test('B112: cena profilů 100 → 1 Kč/kg → 403', r3.status === 403 && /profilasKgKc/.test(r3.chyba || ''), r3);
  const r3b = await upravB112(a => { delete d0(a).cenik.profilasKgKc; }, cObchB);
  test('B112: smazaná položka ceníku (jádro by počítalo nulu) → 403', r3b.status === 403, r3b);
  const r4 = await upravB112(a => { d0(a).proj.cenik.marze = -0.30; }, cObchB);
  test('B112: přirážka PROJ −0,30 → 403', r4.status === 403 && /proj\.cenik\.marze/.test(r4.chyba || ''), r4);
  const r5 = await upravB112(a => { d0(a).ock.zadani.mnozstviPrepis = { 'MONTÁŽ NA STAVBĚ': 0 }; }, cObchB);
  test('B112: přepis množství hlavní položky na 0 → 403', r5.status === 403 && /mnozstviPrepis/.test(r5.chyba || ''), r5);
  const r5b = await upravB112(a => { d0(a).ock.zadani.cenyPrepis = { 'LIBOVOLNÁ POLOŽKA': 1 }; }, cObchB);
  test('B112: přepis jednotkové ceny (cenyPrepis) → 403', r5b.status === 403, r5b);
  const r6 = await upravB112(a => { d0(a).proj.zadani.sekce[0].prirazkaPct = -50; }, cObchB);
  test('B112: vlastní % sekce PROJ −50 → 403', r6.status === 403 && /prirazkaPct/.test(r6.chyba || ''), r6);
  const r7 = await upravB112(a => { const p = d0(a).proj.zadani.sekce.flatMap(s => s.polozky).find(x => x.typ === 'hod'); p.sazbaPrepis = 1; }, cObchB);
  test('B112: přepis sazby PROJ (sazbaPrepis) → 403', r7.status === 403 && /sazbaPrepis/.test(r7.chyba || ''), r7);
  const r7b = await upravB112(a => { const p = d0(a).proj.zadani.sekce.flatMap(s => s.polozky).find(x => x.fixKey); p.cenaPrepis = 1; }, cObchB);
  test('B112: přepis fixní částky PROJ (cenaPrepis) → 403', r7b.status === 403 && /cenaPrepis/.test(r7b.chyba || ''), r7b);
  const r8 = await upravB112(a => { d0(a).cenik.marze = 0.05; }, cVedB);
  test('B112: vedoucí (bez práva v matici) sníží přirážku → 403', r8.status === 403, r8);

  /* K4-N4 (O11, rozhodnutí J. V. 21. 10. 2026): ruční cena výjezdu technika
   * PROJ je přepis ceny jako sazba — smí jen role s právem sloupce.naklad.
   * „Akce mimo Prahu" smí obchodník. Pojistka: před O11 r8a–r8c vrátily 200
   * (pole v B112 chybělo) a „100,5" od administrátora také 200. */
  const sAkci = (z) => { d0(z).proj.zadani.akceMimoPrahu = true; };
  const r8a = await upravB112(a => { d0(a).proj.zadani.akceMimoPrahu = true; d0(a).proj.zadani.vyjezdKcPrepis = 0; }, cObchB);
  test('K4-N4: obchodník přepíše cenu výjezdu na 0 („cestu neúčtujeme") → 403', r8a.status === 403 && /vyjezdKcPrepis/.test(r8a.chyba || ''), r8a);
  const r8b = await upravB112(a => { d0(a).proj.zadani.vyjezdKcPrepis = 1; }, cObchB, z => { sAkci(z); d0(z).proj.zadani.vyjezdKcPrepis = 5000; });
  test('K4-N4: obchodník změní sjednanou cenu výjezdu 5000 → 1 → 403', r8b.status === 403, r8b);
  const r8c = await upravB112(a => { delete d0(a).proj.zadani.vyjezdKcPrepis; }, cObchB, z => { sAkci(z); d0(z).proj.zadani.vyjezdKcPrepis = 5000; });
  test('K4-N4: obchodník smaže sjednanou cenu výjezdu → 403', r8c.status === 403, r8c);
  const r8d = await upravB112(a => { d0(a).proj.zadani.akceMimoPrahu = true; }, cObchB);
  test('K4-N4: obchodník zapne „Akce mimo Prahu" (cena z ceníku) → 200', r8d.status === 200, r8d);
  const r8e = await upravB112(a => { d0(a).proj.zadani.akceMimoPrahu = false; a.kontakt = (a.kontakt || '') + ' (x)'; /* Z1: název akce je po odeslání zmrazený */ }, cObchB, z => { sAkci(z); d0(z).proj.zadani.vyjezdKcPrepis = 5000; });
  test('K4-N4: obchodník s nezměněnou sjednanou cenou vypne akci a uloží → 200', r8e.status === 200, r8e);
  const r8f = await upravB112(a => { d0(a).proj.zadani.vyjezdKcPrepis = 4200; }, cAdmin, sAkci);
  test('K4-N4: administrátor cenu výjezdu přepíše → 200', r8f.status === 200, r8f);
  const r8g = await upravB112(a => { d0(a).proj.zadani.vyjezdKcPrepis = '100,5'; }, cAdmin, sAkci);
  test('K4-N4: cena výjezdu „100,5" (jádro by četlo 0) i od administrátora → 400', r8g.status === 400 && /vyjezdKcPrepis/.test(r8g.chyba || ''), r8g);

  /* 9–14) oprava nesmí blokovat běžnou práci */
  const r9 = await upravB112(a => { d0(a).cenik.marze = 0.05; d0(a).cenik.profilasKgKc = 1; d0(a).proj.cenik.marze = 0.1;
    d0(a).ock.zadani.mnozstviPrepis = { 'MONTÁŽ NA STAVBĚ': 10 }; d0(a).proj.zadani.sekce[0].prirazkaPct = -50; }, cAdmin);
  test('B112: administrátor smí ceník i přepisy změnit (200)', r9.status === 200, r9);
  const r10 = await upravB112(a => { a.kontakt = (a.kontakt || '') + ' (upraveno)'; /* Z1: název akce je po odeslání zmrazený */ d0(a).ock.zadani.zdvih = 12; }, cObchB);
  test('B112: obchodník s nezměněným ceníkem uloží změnu zadání (200)', r10.status === 200, r10);
  const r11 = await ulozB112(novaB112(), cObchB);
  test('B112: nová zakázka obchodníka s ceníkem shodným se zveřejněným (200)', r11.status === 200, r11);
  const r12 = await upravB112(a => { d0(a).cenik.popisy = Object.assign({}, d0(a).cenik.popisy, { 'C.profilasKgKc': 'Dodatkový text obchodníka' }); }, cObchB);
  test('B112: změna jen dodatkových textů ceníku (popisy) projde (200)', r12.status === 200, r12);
  /* #379 (K18-N96): jazykové varianty dodatků jsou text jako `popisy` —
   * nová zakázka si je odnese z výchozího ceníku, i když je zveřejněný
   * ceník nemá; obchodníkovi se kvůli nim uložení nesmí odmítnout. */
  const r12j = await upravB112(a => { d0(a).cenik.popisyJazyky = { 'Ukázková položka': { de: 'Beispielzusatz' } }; }, cObchB);
  test('B112: jazykové varianty dodatků (popisyJazyky) obchodník uloží (200)', r12j.status === 200, r12j);
  const r12b = await upravB112(a => { d0(a).cenik.dph = 0; d0(a).proj.cenik.dph = 0; }, cObchB);
  test('B112: sazbu DPH (hlavička zakázky) smí obchodník změnit (200)', r12b.status === 200, r12b);
  const r13 = await upravB112(a => { a.varianty[0].nazev = 'A'; zam.klonujVariantu(a, a.varianty[0].id); }, cObchB,
    z => { d0(z).cenik.marze = 0.30; d0(z).ock.zadani.mnozstviPrepis = { 'MONTÁŽ NA STAVBĚ': 40 }; d0(z).proj.zadani.sekce[0].prirazkaPct = 15; });
  test('B112: klon uložené varianty s ceníkem a přepisy od administrátora projde (200)', r13.status === 200, r13);
  const r13b = await upravB112(a => { zam.klonujVariantu(a, a.varianty[0].id); a.varianty[1].data.cenik.marze = 0.01; }, cObchB);
  test('B112: klon s vlastní přirážkou (nová varianta mimo zveřejněný ceník) → 403', r13b.status === 403, r13b);

  /* 15–17) právo v matici uložené na serveru */
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: { 'pole.prirazka': { 'Obchodník': true, 'Vedoucí': false } } }, cAdmin);
  const r15 = await upravB112(a => { d0(a).cenik.marze = 0.05; d0(a).proj.cenik.marze = 0.1; }, cObchB);
  test('B112: obchodník s právem pole.prirazka v matici smí změnit přirážku (200)', r15.status === 200, r15);
  const r15b = await upravB112(a => { d0(a).cenik.profilasKgKc = 1; }, cObchB);
  test('B112: … ale ne jednotkovou cenu ceníku (403)', r15b.status === 403, r15b);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: { 'tab.cenik': { 'Obchodník': true, 'Vedoucí': false } } }, cAdmin);
  const r16 = await upravB112(a => { d0(a).cenik.profilasKgKc = 1; }, cObchB);
  test('B112: obchodník s právem tab.cenik smí změnit ceník OCK (200)', r16.status === 200, r16);
  const r16b = await upravB112(a => { d0(a).proj.cenik.marze = -0.30; }, cObchB);
  test('B112: … ale ne ceník PROJ (403)', r16b.status === 403, r16b);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: { 'sloupce.naklad': { 'Obchodník': true, 'Vedoucí': false } } }, cAdmin);
  const r17 = await upravB112(a => { d0(a).ock.zadani.mnozstviPrepis = { 'MONTÁŽ NA STAVBĚ': 10 }; d0(a).proj.zadani.sekce[0].prirazkaPct = 5; }, cObchB);
  test('B112: obchodník s právem sloupce.naklad (sloupce, kde se přepisy zadávají) smí přepsat (200)', r17.status === 200, r17);
  const r17v = await upravB112(a => { d0(a).proj.zadani.vyjezdKcPrepis = 0; }, cObchB, sAkci);
  test('K4-N4: obchodník s právem sloupce.naklad smí přepsat cenu výjezdu (200)', r17v.status === 200, r17v);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: {} }, cAdmin);

  /* 18) přepočet po položkách na novou verzi ceníku: směs uložené a zveřejněné */
  const z18 = novaB112(); const r18a = await ulozB112(z18, cAdmin);
  const novy = ZC.zkusebniCenik(); novy.profilasKgKc = 120; novy.montazHodKc = (+novy.montazHodKc || 0) + 50;
  const zv2 = await zverejni(novy, ZC.zkusebniCenikProj());
  const g18 = await nactiB59(r18a.soubor); const a18 = zk.importZakazka(JSON.parse(JSON.stringify(g18)));
  d0(a18).cenik.profilasKgKc = 120;   // jen jedna položka převzata z nové verze
  const r18 = await ulozB112(a18, cObchB, { ocekavaneRazitko: g18.uloRazitko });
  test('B112: přepočet vybrané položky na novou verzi ceníku (směs uložené a zveřejněné) projde (200)', zv2.ok && r18.status === 200, [zv2.ok, r18]);
  /* 21) nová zakázka založená ještě ze starší zveřejněné verze */
  const r21 = await ulozB112(novaB112(), cObchB);
  test('B112: nová zakázka s ceníkem dřívější zveřejněné verze projde (200)', r21.status === 200, r21);

  /* 19) nový zámek se změněnou přirážkou */
  const r19 = await upravB112(a => { d0(a).cenik.marze = 0.05; odesliB59(a); }, cObchB);
  test('B112: odeslání (nový zámek) se sníženou přirážkou → 403', r19.status === 403, r19);
  /* 20) doklad: zamčená varianta s ceníkem mimo pravidla (vložená do úložiště) */
  const z20 = novaB112(); const r20a = await ulozB112(z20, cAdmin);
  const k20 = 'zakazky/z/' + r20a.soubor; const u20 = JSON.parse(pamet.get(k20));
  u20.varianty[0].data.cenik.marze = 0.01;
  zam.zamkniVariantu(u20.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Historie', cislo: zam.variantaCislo(u20, u20.varianty[0]),
    vysledek: zam.zamekVysledekSpocti(u20.varianty[0], JEKLY_T, 'v-historie') });
  pamet.set(k20, JSON.stringify(u20));
  const g20 = await nactiB59(r20a.soubor); const a20 = zk.importZakazka(JSON.parse(JSON.stringify(g20))); a20.kontakt = (a20.kontakt || '') + ' (poznámka)';   // Z1: název akce je po odeslání zmrazený
  const r20 = await ulozB112(a20, cObchB, { ocekavaneRazitko: g20.uloRazitko });
  test('B112: odeslaná varianta s ceníkem mimo pravidla se beze změny uloží (200 — doklad)', r20.status === 200, r20);

  await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), slevy: { ...NAST_B112, minMarze: 0 } }, cAdmin);
}

console.log('\n===== #374 (B113, B114): KONCOVÁ CENA BEZ SCHVÁLENÍ — IDENTITA POLOŽEK A CENÍK SESTAVENÍ =====\n');
{
  /* Audit 30. 9. 2026 (22. kolo): B112 hlídá jen přepisová pole. Obchodník
   * ručním požadavkem snížil cenu projekce bez schvalování slevy:
   *   B114 — identita standardní položky PROJ (klíč sazby na neexistující
   *          + sazbaKc=1, odebraný fixKey + cena=1, vynulované hodiny
   *          a rezerva) a cena trvalé položky s kid (OCK i PROJ);
   *   B113 — celý ceník varianty nahrazený ceníkem sestavení (samé nuly).
   * Před opravou vše 200. Pravidlo: role bez práva sloupce.naklad nezmění
   * proti uložené verzi (u nové varianty proti výchozímu zadání, katalogu
   * a jiné uložené variantě) nic z toho; vlastní položka (vlastni:true bez
   * kid) dál smí; trvalou položku smí smazat (jen v této zakázce).
   * Výjimka „celý ceník sestavení" platí jen pro novou zakázku a pro
   * variantu, jejíž uložená verze ceník sestavení sama nese. */
  const NAST_374 = { minMarze: 0, stropy: { 'Obchodník': 0.03, 'Vedoucí': 0.10, 'Administrátor': 1 } };
  const KAT_374 = { verze: 1, seq: 2, polozky: { hrubaOck: [{ kid: 'k1', nazev: 'Trvalá položka 374', mnozstvi: 1, cena: 10000 }],
    atyp: [], oplasteni: [], volitelne: [], rezie: [], spojovaci: [], lakovani: [],
    priplatky: [{ kid: 'k2', nazev: 'Trvalý příplatek 374', mnozstvi: 1, cena: 5000 }] } };
  const zv = await (await post(program, 'http://x/api/program',
    { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(), katalog: KAT_374, slevy: NAST_374 }, cAdmin)).json();
  test('#374: příprava — zveřejněn zkušební ceník s katalogem', zv.ok === true, zv);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: {} }, cAdmin);
  let cislo374 = 9701;   // vlastní rozsah 9701–9799
  const nova374 = () => zakazkaSCeny('2026 - OPR - CN - ' + (cislo374++));
  const uloz374 = async (z, c, extra) => { const r = await post(zakazky, 'http://x/api/zakazky', Object.assign({ zakazka: z }, extra || {}), c);
    return { status: r.status, ...(await r.json()) }; };
  const uprav374 = async (zmena, cookie, priprava) => {
    const z = nova374(); if (priprava) priprava(z);
    const r = await uloz374(z, cAdmin);
    if (r.status !== 200) return { status: 'příprava ' + r.status, chyba: r.chyba };
    const g = await nactiB59(r.soubor);
    const a = zk.importZakazka(JSON.parse(JSON.stringify(g)));
    zmena(a);
    return uloz374(a, cookie, { ocekavaneRazitko: g.uloRazitko });
  };
  const d0 = (a) => a.varianty[0].data;
  const pol = (a, sek) => d0(a).proj.zadani.sekce.find(s => s.key === sek).polozky;
  const hod = (a) => pol(a, 'studie')[0];                       // Studie, sazba projektant
  const fix = (a) => pol(a, 'projednani')[0];                   // Památkáři, fixKey pamatkari
  const cVed = UCTY['Vedoucí'].cookie;
  const je403 = (r, re) => r.status === 403 && (!re || re.test(r.chyba || ''));

  /* B114 — identita standardních položek PROJ */
  const a1 = await uprav374(a => { hod(a).sazba = 'neexistuje'; hod(a).sazbaKc = 1; }, cObch);
  test('B114: obchodník — klíč sazby na neexistující + sazbaKc=1 → 403', je403(a1, /proj\.zadani\.sekce/), a1);
  const a2 = await uprav374(a => { delete fix(a).fixKey; fix(a).cena = 1; }, cObch);
  test('B114: obchodník — odebraný fixKey + cena=1 → 403', je403(a2), a2);
  const a3 = await uprav374(a => { d0(a).proj.zadani.sekce.forEach(s => s.polozky.forEach(p => { if (p.typ === 'hod') { p.hodiny = 0; p.rezerva = 0; } })); }, cObch);
  test('B114: obchodník — vynulované hodiny a rezerva → 403', je403(a3, /hodiny/), a3);
  const a3b = await uprav374(a => { hod(a).rezerva = 0; hod(a).hodiny = 1; }, cObch);
  test('B114: obchodník — snížené hodiny jedné položky → 403', je403(a3b), a3b);
  const a4 = await uprav374(a => { fix(a).fixKey = 'geodet'; }, cObch);
  test('B114: obchodník — fixKey na jinou (levnější) částku → 403', je403(a4), a4);
  const a5 = await uprav374(a => { hod(a).vlastni = true; hod(a).hodiny = 0; }, cObch);
  test('B114: obchodník — standardní položka přeznačená na vlastní → 403', je403(a5), a5);
  const a6 = await uprav374(a => { pol(a, 'studie').splice(0, 1); }, cObch);
  test('B114: obchodník — smazaná standardní položka → 403', je403(a6), a6);
  const a7 = await uprav374(a => { hod(a).sazba = 'neexistuje'; hod(a).sazbaKc = 1; }, cVed);
  test('B114: vedoucí (bez práva v matici) — klíč sazby → 403', je403(a7), a7);
  const a8 = await uprav374(a => { hod(a).sazba = 'statik'; hod(a).hodiny = 30; delete fix(a).fixKey; fix(a).cena = 1; }, cAdmin);
  test('B114: administrátor smí identitu položek změnit (200)', a8.status === 200, a8);

  /* #447 C4 (21. 10. 2026): Pipedrive deal id zakázky zadává a opravuje jen
   * administrátor — hlídá server; tvar (kladné celé číslo) platí všem. */
  const pd1 = await uprav374(a => { a.pdDealId = '4711'; }, cObch);
  test('C4: obchodník deal id do uložené zakázky nezadá (403)', je403(pd1, /deal id/), pd1);
  const pdN = nova374(); pdN.pdDealId = '4711';
  const pd2 = await uloz374(pdN, cObch);
  /* K40c #581 (J. V. 11. 11. 2026): deal mění i autor — u zakázky, kterou sám
   * zakládá nebo založil. Nová zakázka patří tomu, kdo ji ukládá. */
  test('C4/K40c: obchodník založí vlastní zakázku s deal id (200 — je její autor)', pd2.status === 200, pd2);
  const pd3 = await uprav374(a => { a.pdDealId = '4712'; }, cVed);
  test('C4: vedoucí deal id nezadá (403)', je403(pd3, /deal id/), pd3);
  const pd4 = await uprav374(a => { a.pdDealId = '4713'; }, cAdmin);
  test('C4: administrátor deal id zadá (200)', pd4.status === 200, pd4);
  const pd5 = await uprav374(a => { a.nazevAkce = 'jiný název'; }, cObch, z => { z.pdDealId = '4714'; });
  test('C4: obchodník uloží zakázku s deal id od správce beze změny (200)', pd5.status === 200, pd5);
  const pd6 = await uprav374(a => { a.pdDealId = '4716'; }, cObch, z => { z.pdDealId = '4715'; });
  test('C4: obchodník deal id od správce neopraví (403)', je403(pd6, /deal id/), pd6);
  const pd7 = await uprav374(a => { delete a.pdDealId; }, cObch, z => { z.pdDealId = '4717'; });
  test('C4: obchodník deal id nesmaže (403)', je403(pd7, /deal id/), pd7);
  const pd8 = await uprav374(a => { a.pdDealId = '12ab'; }, cAdmin);
  test('C4: neplatný tvar deal id neuloží ani správce (400)', pd8.status === 400 && /deal id/.test(pd8.chyba || ''), pd8);
  /* K5-S1 (O13): deal id jako objekt (JSON {"toString":1}) nebo pole shodilo
   * uložení na HTTP 500 (String(x) vyhodí TypeError) — má být 400 s českou větou. */
  const pd9 = await uprav374(a => { a.pdDealId = { toString: 1 }; }, cObch).catch(e => ({ status: 500, chyba: e.message }));
  test('K5-S1: deal id jako objekt → 400, ne 500', pd9.status === 400 && /deal id/.test(pd9.chyba || ''), pd9);
  const pd10 = await uprav374(a => { a.pdDealId = ['4718']; }, cAdmin).catch(e => ({ status: 500, chyba: e.message }));
  test('K5-S1: deal id jako pole neuloží ani správce (400)', pd10.status === 400 && /deal id/.test(pd10.chyba || ''), pd10);

  /* #447 C6 (21. 10. 2026): objednané příplatky — mimo zámek nabídky, jen
   * nabídnuté příplatky zamčené varianty, kdo/kdy z relace, po vytištěné SoD
   * mění jen administrátor. */
  {
    const zO = odesliB59(nova374());
    const r0 = await uloz374(zO, cObch);
    test('C6: příprava — obchodník uloží odeslanou nabídku (200)', r0.status === 200, r0);
    const nacti6 = async () => { const g = await nactiB59(r0.soubor); return { g, a: zk.importZakazka(JSON.parse(JSON.stringify(g))) }; };
    /* Jednotlivé příplatky — přechodové plechy jdou objednat jen celé (K6-K3, blok D5 níž). */
    const nab6 = globalThis.objNabidnute((await nacti6()).a.varianty[0], JEKLY_T).map(p => p.key)
      .filter(k => !globalThis.OBJ_SKUPINY.some(g => g.klice.includes(k)));
    test('C6: příprava — nabídka nabízí aspoň dva příplatky', nab6.length >= 2, nab6);
    const zapis6 = async (zmena, c) => { const { g, a } = await nacti6(); zmena(a); return uloz374(a, c, { ocekavaneRazitko: g.uloRazitko }); };
    const dnes6 = globalThis.objDnes();
    const o1 = await zapis6(a => { a.objednane = { varianta: a.varianty[0].id, klice: [nab6[0]], datum: dnes6, kdo: 'podvrh@priklad.cz', kdy: '2000-01-01' }; }, cObch);
    const ul1 = (await nacti6()).g.objednane || {};
    test('C6: obchodník zakázky zapíše objednaný příplatek (200), kdo z relace', o1.status === 200
      && ul1.kdo === UCTY['Obchodník'].email && ul1.kdy !== '2000-01-01' && ul1.klice.join() === nab6[0], { o1, ul1 });
    const o2 = await zapis6(a => { a.objednane.klice = ['neexistujici']; }, cObch);
    test('C6: nenabídnutý příplatek → 400', o2.status === 400 && /nabídnut/.test(o2.chyba || ''), o2);
    const o3 = await zapis6(a => { a.objednane.datum = '2999-01-01'; }, cObch);
    test('C6: datum prodeje v budoucnosti → 400', o3.status === 400, o3);
    const o4 = await zapis6(a => { a.kontakt = 'jiný kontakt C6'; /* Z1: název akce je po odeslání zmrazený */ a.objednane.kdo = 'podvrh@priklad.cz'; }, cVed);
    test('C6: uložení beze změny objednaných drží razítko (kdo se nepřepíše)', o4.status === 200
      && (await nacti6()).g.objednane.kdo === UCTY['Obchodník'].email, o4);
    const o5 = await zapis6(a => { a.objednane.klice = [nab6[0], nab6[1]]; }, cVed);
    test('C6: vedoucí objednané změní (200)', o5.status === 200, o5);
    /* Podpis SoD (Q3: ručně vyplněné datum podpisu v krycím listu ≤ dnes) — dál jen administrátor. */
    const o6 = await zapis6(a => { const d = a.varianty[0].data; d.kryci = Object.assign({ hodnoty: {} }, d.kryci);
      d.kryci.hodnoty = Object.assign({}, d.kryci.hodnoty, { sodDatumPodpisu: dnes6 }); }, cObch);
    test('C6: příprava — datum podpisu SoD uloženo (200)', o6.status === 200, o6);
    const o7 = await zapis6(a => { a.objednane.klice = [nab6[1]]; }, cObch);
    test('C6: po podpisu SoD obchodník objednané nezmění (403)', o7.status === 403 && /podepsaná/.test(o7.chyba || ''), o7);
    const o8 = await zapis6(a => { delete a.objednane; }, cVed);
    test('C6: po podpisu SoD vedoucí objednané nesmaže (403)', o8.status === 403, o8);
    const o9 = await zapis6(a => { a.objednane.klice = [nab6[1]]; }, cAdmin);
    test('C6: po podpisu SoD administrátor změní (200)', o9.status === 200 && (await nacti6()).g.objednane.klice.join() === nab6[1], o9);
    const n10 = nova374(); n10.objednane = { varianta: n10.varianty[0].id, klice: [nab6[0]], datum: dnes6 };
    const o10 = await uloz374(n10, cObch);
    test('C6: objednané k nezamčené variantě → 400', o10.status === 400, o10);
    /* K6-S1, K6-S3 (D3): objekt v klice/varianta/datum shodil uložení na
     * HTTP 500 (String({"toString":1}) v objOtisk), varianta jako pole
     * ["<id>"] prošla a skryla prodej z exportu — má být 400. */
    const chyt = p => p.catch(e => ({ status: 500, chyba: e.message }));
    const s1 = await chyt(zapis6(a => { a.objednane.klice = [{ toString: 1 }]; }, cAdmin));
    test('K6-S1: objekt v objednane.klice → 400, ne 500', s1.status === 400 && /tvar/.test(s1.chyba || ''), s1);
    const s2 = await chyt(zapis6(a => { a.objednane.varianta = { toString: 1 }; }, cAdmin));
    test('K6-S1: objekt v objednane.varianta → 400, ne 500', s2.status === 400 && /tvar/.test(s2.chyba || ''), s2);
    const s3 = await chyt(zapis6(a => { a.objednane.datum = { toString: 1 }; }, cAdmin));
    test('K6-S1: objekt v objednane.datum → 400, ne 500', s3.status === 400 && /tvar/.test(s3.chyba || ''), s3);
    const s4 = await chyt(zapis6(a => { a.objednane.varianta = [a.objednane.varianta]; }, cAdmin));
    test('K6-S3: objednane.varianta jako pole → 400', s4.status === 400 && /tvar/.test(s4.chyba || ''), s4);
    /* K6-S4 (D3): server uloží záznam jen z povolených polí (cizí pole
     * a vlastní klíč "__proto__" z JSON zahodí). */
    const s5 = await zapis6(a => { a.objednane = JSON.parse(JSON.stringify(Object.assign({}, a.objednane, { cizi: 'x'.repeat(1000) }))
      .replace(/^\{/, '{"__proto__":{"podvrh":1},')); }, cAdmin);
    const ul5 = (await nacti6()).g.objednane || {};
    test('K6-S4: objednane se uloží jen s poli varianta, klice, datum, kdo, kdy', s5.status === 200
      && Object.keys(ul5).sort().join() === 'datum,kdo,kdy,klice,varianta', { s5, klice: Object.keys(ul5) });
    /* K6-S1 v obnově (D3): výjimka by přerušila dávku uprostřed — zakázka se
     * má přeskočit s důvodem a ostatní obnovit. */
    const gO = (await nacti6()).g;
    const zlaO = JSON.parse(JSON.stringify(gO)); zlaO.cislo = '2026 - OPR - CN - 9798'; zlaO.objednane.klice = [{ toString: 1 }];
    const dobraO = JSON.parse(JSON.stringify(gO)); dobraO.objednane.cizi = 'y';
    const jmO = c => c.replace(/\s+/g, '') + '.json';
    const rO = await chyt(post(obnova, 'http://x/api/obnova', { zdroj: { soubor: { porizena: new Date().toISOString(),
      zakazky: { [jmO(zlaO.cislo)]: zlaO, [r0.soubor]: dobraO } } }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cAdmin)
      .then(async r => ({ status: r.status, ...(await r.json()) })));
    const bO = (rO.casti && rO.casti.zakazky) || {};
    const obO = (JSON.parse(pamet.get('zakazky/z/' + r0.soubor) || '{}')).objednane || {};
    test('K6-S1: obnova s objektem v objednane.klice zakázku přeskočí (tvar), ostatní obnoví', rO.status === 200
      && bO.preskocene === 1 && /tvar/.test(JSON.stringify(bO.duvody || [])) && !pamet.has('zakazky/z/' + jmO(zlaO.cislo))
      && bO.prepsane === 1, { status: rO.status, chyba: rO.chyba, bO });
    test('K6-S4: obnova uloží objednane bez cizích polí', !('cizi' in obO) && obO.klice && obO.klice.length === 1, obO);
    /* K6-K1 (D3): vlastní příplatek varianty (klíč `vlastni:N`) — celá cesta
     * klient (objNabidnute + objNastav jako karta SoD) → server. Před opravou
     * 400 „neplatný nebo zdvojený klíč“. */
    const zV = nova374(); zV.varianty[0].data.ock.zadani.priplatkyVlastni = [{ nazev: 'Vlastní příplatek K6', mnozstvi: 1, cena: 1000 }];
    const rV = await uloz374(odesliB59(zV), cObch);
    const gV = rV.status === 200 ? await nactiB59(rV.soubor) : null;
    const aV = gV ? zk.importZakazka(JSON.parse(JSON.stringify(gV))) : null;
    const nabV = aV ? globalThis.objNabidnute(aV.varianty[0], JEKLY_T).map(p => p.key) : [];
    test('K6-K1: příprava — odeslaná nabídka nabízí vlastní příplatek vlastni:0', nabV.includes('vlastni:0'), { rV, nabV });
    if (aV) {
      const chV = globalThis.objNastav(aV, aV.varianty[0], ['vlastni:0'], dnes6, { kdo: UCTY['Obchodník'].email });
      const oV = await uloz374(aV, cObch, { ocekavaneRazitko: gV.uloRazitko });
      const ulV = (await nactiB59(rV.soubor)).objednane || {};
      test('K6-K1: objednaný vlastní příplatek se uloží (200)', chV === '' && oV.status === 200
        && (ulV.klice || []).join() === 'vlastni:0', { chV, oV, ulV });
      const oV2 = await uloz374(Object.assign(JSON.parse(JSON.stringify(aV)), { objednane: Object.assign({}, aV.objednane, { klice: ['vlastni:x'] }) }),
        cObch, { ocekavaneRazitko: (await nactiB59(rV.soubor)).uloRazitko });
      test('K6-K1: jiný tvar s dvojtečkou (vlastni:x) dál 400', oV2.status === 400 && /klíč/.test(oV2.chyba || ''), oV2);
    }
  }
  /* C4 #540 (rozhodnutí J. V. 27. 10. 2026): tlačítko „Prodáno". Prodat smí,
   * kdo smí ukládat (obchodník zakázky, vedoucí, administrátor), jen odeslanou
   * nabídku; kdo/kdy a stav Pipedrive „čeká" píše server; po Prodáno server
   * odmítne změnu krycího listu i volných polí; odemknout smí jen vedoucí
   * a administrátor s důvodem, stopa v prodejHistorie. Pojistka: nad 2ad47f4
   * (před C4) 6 FAIL (podvržené razítko projde, změna volného pole i hlavičky
   * po Prodáno projde, prodej nezamčené nabídky projde) a výjimka (prodOdemkni chybí). */
  {
    const chyt = p => p.catch(e => ({ status: 500, chyba: e.message }));
    const r0 = await uloz374(odesliB59(nova374()), cObch);
    test('#540: příprava — obchodník uloží odeslanou nabídku (200)', r0.status === 200, r0);
    const nacti = async () => { const g = await nactiB59(r0.soubor); return { g, a: zk.importZakazka(JSON.parse(JSON.stringify(g))) }; };
    const zapis = async (zmena, c) => { const { g, a } = await nacti(); zmena(a); return chyt(uloz374(a, c, { ocekavaneRazitko: g.uloRazitko })); };
    const dnes = globalThis.objDnes();
    const volne = (a, hodnota) => { const d = a.varianty[0].data; d.kryci = Object.assign({ hodnoty: {} }, d.kryci);
      /* Odchylky, ne pole SoD ani kontakt zákazníka: ty jsou po Prodáno volné (K37-N2, KL-N2 #845). */
      d.kryci.hodnoty = Object.assign({}, d.kryci.hodnoty, { odchylky: 'Odchylka ' + hodnota }); };
    const v0 = await zapis(a => volne(a, '2026-01-02'), cObch);
    test('#540: před Prodáno se volné pole krycího listu odeslané nabídky doplní (200)', v0.status === 200, v0);
    const nez = nova374(); nez.varianty[0].prodano = { datum: dnes };
    const p0 = await chyt(uloz374(nez, cObch));
    test('#540: prodej neodeslané (nezamčené) nabídky → 400', p0.status === 400 && /zamčen/.test(p0.chyba || ''), p0);
    const p1 = await zapis(a => { a.varianty[0].prodano = { datum: dnes, kdo: 'podvrh@priklad.cz', kdy: '2000-01-01', pipedrive: { stav: 'odeslano' } }; }, cObch);
    const u1 = (await nactiB59(r0.soubor));
    const pr1 = u1.varianty[0].prodano || {};
    test('#540: obchodník zakázky prodá (200), kdo/kdy z relace, Pipedrive „čeká na odeslání"', p1.status === 200
      && pr1.kdo === UCTY['Obchodník'].email && pr1.kdy !== '2000-01-01' && pr1.pipedrive && pr1.pipedrive.stav === 'ceka', { p1, pr1 });
    test('#540: stopa prodeje v historii zakázky (server)', Array.isArray(u1.prodejHistorie) && u1.prodejHistorie.length === 1
      && u1.prodejHistorie[0].akce === 'prodano' && u1.prodejHistorie[0].kdo === UCTY['Obchodník'].email, u1.prodejHistorie);
    const p2 = await zapis(a => volne(a, '2026-01-03'), cAdmin);
    test('#540: po Prodáno server odmítne změnu volného pole krycího listu — i správci (409)', p2.status === 409, p2);
    const p3 = await zapis(a => { a.ico = '87654321'; }, cVed);
    test('#540: po Prodáno se hlavička (IČO) nemění (409)', p3.status === 409, p3);
    const p4 = await zapis(a => { a.varianty[0].prodano.datum = '2026-01-01'; a.prodejHistorie = []; }, cAdmin);
    const u4 = await nactiB59(r0.soubor);
    test('#540: datum ani historii prodeje klient nepřepíše (uloží se uložené)', p4.status === 200
      && u4.varianty[0].prodano.datum === dnes && u4.prodejHistorie.length === 1, { p4, d: u4.varianty[0].prodano, h: u4.prodejHistorie });
    const o1 = await zapis(a => { globalThis.prodOdemkni(a, a.varianty[0], 'zákazník chce jinou variantu'); }, cObch);
    test('#540: obchodník prodej neodemkne (403)', o1.status === 403 && /vedoucí/.test(o1.chyba || ''), o1);
    const o2 = await zapis(a => { delete a.varianty[0].prodano; }, cVed);
    test('#540: odemčení bez důvodu → 400', o2.status === 400 && /důvod/.test(o2.chyba || ''), o2);
    const o3 = await zapis(a => { globalThis.prodOdemkni(a, a.varianty[0], 'zákazník chce jinou variantu'); }, cVed);
    const u3 = await nactiB59(r0.soubor);
    const h3 = (u3.prodejHistorie || [])[1] || {};
    test('#540: vedoucí odemkne s důvodem (200), stopa „odemceno" s důvodem a kdo z relace', o3.status === 200 && !u3.varianty[0].prodano
      && h3.akce === 'odemceno' && h3.duvod === 'zákazník chce jinou variantu' && h3.kdo === UCTY['Vedoucí'].email && !('prodejOdemknout' in u3), { o3, h: u3.prodejHistorie });
    const o4 = await zapis(a => volne(a, '2026-01-04'), cObch);
    test('#540: po odemčení se volné pole zase doplní (200)', o4.status === 200, o4);
    const o5 = await zapis(a => { a.varianty[0].prodano = { datum: dnes }; }, cVed);
    const o6 = await zapis(a => { globalThis.prodOdemkni(a, a.varianty[0], 'oprava data prodeje'); }, cAdmin);
    test('#540: znovu prodáno vedoucím a odemčeno správcem (200, 200), stopa 4 záznamy', o5.status === 200 && o6.status === 200
      && (await nactiB59(r0.soubor)).prodejHistorie.length === 4, { o5, o6 });
    const s1 = await zapis(a => { a.varianty[0].prodano = { datum: { toString: 1 } }; }, cAdmin);
    test('#540: datum prodeje jako objekt → 400, ne 500', s1.status === 400, s1);
    const s2 = await zapis(a => { a.varianty[0].prodano = { datum: '2999-01-01' }; }, cAdmin);
    test('#540: datum prodeje v budoucnosti → 400', s2.status === 400, s2);
  }
  /* D5 (22. 10. 2026, rozhodnutí J. V. k auditu K6): K6-K3 přechodové plechy
   * jen celé, K6-K4 záznam tisku SoD a historie změn po něm drží server,
   * K6-S7 razítko objednaných z obnovy ze souboru jen při shodě s databází.
   * Před opravou 2 OK / 6 FAIL (plechy po půlce 200, snímek od klienta, bez
   * historie, razítko ze souboru převzaté), po opravě 8 / 0. */
  {
    const chyt = p => p.catch(e => ({ status: 500, chyba: e.message }));
    const r0 = await uloz374(odesliB59(nova374()), cObch);
    const nacti = async () => { const g = await nactiB59(r0.soubor); return { g, a: zk.importZakazka(JSON.parse(JSON.stringify(g))) }; };
    const zapis = async (zmena, c) => { const { g, a } = await nacti(); zmena(a); return chyt(uloz374(a, c, { ocekavaneRazitko: g.uloRazitko })); };
    const vsech = globalThis.objNabidnute((await nacti()).a.varianty[0], JEKLY_T).map(p => p.key);
    const jedno = vsech.filter(k => !['prechMat', 'prechMont'].includes(k));
    const dnes = globalThis.objDnes();
    const p1 = await zapis(a => { a.objednane = { varianta: a.varianty[0].id, klice: ['prechMat'], datum: dnes }; }, cObch);
    test('K6-K3: obchodník objedná jen materiál přechodových plechů → 400 „jen celé"', p1.status === 400 && /celé/.test(p1.chyba || ''), p1);
    const p2 = await zapis(a => { a.objednane = { varianta: a.varianty[0].id, klice: ['prechMat', 'prechMont', jedno[0]], datum: dnes }; }, cObch);
    test('K6-K3: celá dvojice projde (200)', p2.status === 200, p2);
    /* tisk SoD s podvrženým snímkem (cena 1 €, cizí klíče) */
    const p3 = await zapis(a => { zam.zamkniVariantu(a.varianty[0], { typ: 'sod', kdo: 'x',
      sod: { objOtisk: 'podvrh', klice: ['podvrh'], mena: 'CZK', nabidka: 1, priplatky: 0, bezDph: 1, bezDphKc: 1 } }); }, cObch);
    const t3 = (await nacti()).g.varianty[0].zamek.tisky;
    const sn = (t3[t3.length - 1] || {}).sod || {};
    const cena = globalThis.objCenaDila((await nacti()).a, (await nacti()).a.varianty[0], JEKLY_T, 'cz');
    test('K6-K4: snímek tisku SoD spočítá server (otisk objednaných, cena díla), klientův zahodí', p3.status === 200
      && sn.klice && sn.klice.join() === ['prechMat', 'prechMont', jedno[0]].join() && sn.bezDph !== 1 && !!cena
      && sn.bezDph === cena.bezDph && sn.bezDphKc === cena.bezDphKc && sn.objOtisk === globalThis.objOtisk((await nacti()).g.objednane), { p3, sn });
    const p4 = await zapis(a => { a.objednane.klice = [jedno[0], jedno[1]]; }, cAdmin);
    const g4 = (await nacti()).g;
    test('K6-K4: změna objednaných po tisku SoD se zapíše do historie (kdo/kdy z relace)', p4.status === 200
      && Array.isArray(g4.objednaneZmeny) && g4.objednaneZmeny.length === 1 && g4.objednaneZmeny[0].kdo === process.env.ADMIN_EMAIL
      && g4.objednaneZmeny[0].klice.join() === [jedno[0], jedno[1]].join(), { p4, h: g4.objednaneZmeny });
    const p5 = await zapis(a => { a.objednaneZmeny = []; a.kontakt = 'jiný kontakt D5'; /* Z1: název akce je po odeslání zmrazený */ }, cAdmin);
    test('K6-K4: historii změn klient nesmaže', p5.status === 200 && ((await nacti()).g.objednaneZmeny || []).length === 1, p5);
    const t4 = g4.varianty[0].zamek.tisky; const sn4 = t4[t4.length - 1].sod;
    test('K6-K4: záznam tisku SoD se změnou objednaných nemění', JSON.stringify(sn4) === JSON.stringify(sn), sn4);
    /* K6-S7: obnova ze souboru — podvržené razítko objednaných → relace obnovujícího */
    const gS = (await nacti()).g;
    const zly = JSON.parse(JSON.stringify(gS)); zly.kontakt = 'obnova D5 podvrh'; zly.objednane.kdo = 'podvrh@priklad.cz'; zly.objednane.kdy = '2000-01-01T00:00:00Z';
    const obn = async (z) => chyt(post(obnova, 'http://x/api/obnova', { zdroj: { soubor: { porizena: new Date().toISOString(),
      zakazky: { [r0.soubor]: z } } }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cAdmin)
      .then(async r => ({ status: r.status, ...(await r.json()) })));
    const o1 = await obn(zly);
    const u1 = (JSON.parse(pamet.get('zakazky/z/' + r0.soubor) || '{}')).objednane || {};
    test('K6-S7: obnova ze souboru s cizím razítkem objednaných → razítko obnovujícího administrátora', o1.status === 200
      && u1.kdo === process.env.ADMIN_EMAIL && u1.kdy !== '2000-01-01T00:00:00Z', { o1: o1.status, u1 });
    const shoda = JSON.parse(JSON.stringify(JSON.parse(pamet.get('zakazky/z/' + r0.soubor))));
    shoda.kontakt = 'obnova D5 shoda';
    const o2 = await obn(shoda);
    const u2 = (JSON.parse(pamet.get('zakazky/z/' + r0.soubor) || '{}')).objednane || {};
    test('K6-S7: obnova ze souboru s razítkem shodným s databází ho zachová', o2.status === 200
      && u2.kdo === u1.kdo && u2.kdy === u1.kdy && (JSON.parse(pamet.get('zakazky/z/' + r0.soubor))).kontakt === 'obnova D5 shoda', { o2: o2.status, u2, u1 });
  }
  const n1 = nova374(); hod(n1).sazba = 'neexistuje'; hod(n1).sazbaKc = 1;
  const a9 = await uloz374(n1, cObch);
  test('B114: nová zakázka obchodníka s pozměněnou položkou → 403 (proti výchozímu zadání)', je403(a9), a9);

  /* Revize 6. 10. 2026 (nezávislá revize #374): doprava sekce PROJ (V1),
   * záporná sazbaKc vlastní položky (V2), duplicitní klíč sekce (S1) a text
   * s čárkou, který jádro čte jako 0 (N1). Před opravou 1 OK / 6 FAIL,
   * po opravě 7 / 0. */
  const sek = (a, k) => d0(a).proj.zadani.sekce.find(s => s.key === k);
  const r1 = await uprav374(a => { sek(a, 'dpz').doprava = { km: 0, mimoPrahu: false }; }, cObch,
    z => { sek(z, 'dpz').doprava = { km: 120, mimoPrahu: true }; });
  test('revize V1: obchodník — doprava sekce vynulovaná → 403', je403(r1, /doprava/), r1);
  const r2 = await uprav374(a => { sek(a, 'dpz').doprava = { km: -500, mimoPrahu: false }; }, cObch);
  test('revize V1: obchodník — doprava přidaná se zápornými km → 403/400', r2.status === 403 || r2.status === 400, r2);
  const r2b = await uprav374(a => { sek(a, 'dpz').doprava = { km: 50, mimoPrahu: false, pausal: -9000 }; }, cAdmin);
  test('revize V1: ani administrátor nesmí zápornou dopravu (400)', r2b.status === 400, r2b);
  const r3 = await uprav374(a => { pol(a, 'studie').push({ nazev: 'Vlastní hod', typ: 'hod', sazba: 'zz', sazbaKc: -50000, hodiny: 1, rezerva: 0, vlastni: true }); }, cObch);
  test('revize V2: vlastní položka se zápornou sazbaKc → 400', r3.status === 400, r3);
  const r4 = await uprav374(a => { const s = sek(a, 'studie'); const kopie = JSON.parse(JSON.stringify(s));
    s.polozky.forEach(p => { if (p.typ === 'hod') p.hodiny = 1; }); kopie.polozky.forEach(p => { p.vyrazeno = true; });
    d0(a).proj.zadani.sekce.push(kopie); }, cObch);
  test('revize S1: duplicitní klíč sekce PROJ → 400', r4.status === 400, r4);
  const r5 = await uprav374(a => { const h = hod(a); h.hodiny = String(h.hodiny) + ',0'; }, cObch);
  test('revize N1: hodiny jako text s čárkou (jádro je čte jako 0) → 403/400', r5.status === 403 || r5.status === 400, r5);
  const r6 = await uprav374(a => { sek(a, 'dpz').doprava = { km: 300, mimoPrahu: true }; }, cAdmin);
  test('revize V1: administrátor dopravu změnit smí (200)', r6.status === 200, r6);

  /* legitimní toky */
  const b1 = await uprav374(a => {
    pol(a, 'studie').push({ nazev: 'Vlastní fix', typ: 'fix', cena: 4000, vlastni: true });
    pol(a, 'dps').push({ nazev: 'Vlastní hod', typ: 'hod', sazba: 'projektant', hodiny: 3, rezerva: 0, vlastni: true });
    a.kontakt = (a.kontakt || '') + ' (vlastní)'; /* Z1: název akce je po odeslání zmrazený */ }, cObch);
  test('B114: obchodník přidá vlastní položky (200)', b1.status === 200, b1);
  const b2 = await uprav374(a => { const p = pol(a, 'studie').find(x => x.vlastni); p.cena = 1; p.nazev = 'Přejmenováno'; }, cObch,
    z => { pol(z, 'studie').push({ nazev: 'Vlastní fix', typ: 'fix', cena: 4000, vlastni: true }); });
  test('B114: obchodník změní cenu a název vlastní položky (200)', b2.status === 200, b2);
  const b3 = await uprav374(a => { pol(a, 'studie').splice(pol(a, 'studie').findIndex(x => x.vlastni), 1); }, cObch,
    z => { pol(z, 'studie').push({ nazev: 'Vlastní fix', typ: 'fix', cena: 4000, vlastni: true }); });
  test('B114: obchodník smaže vlastní položku (200)', b3.status === 200, b3);
  const b4 = await uprav374(a => { a.varianty[0].nazev = 'A'; zam.klonujVariantu(a, a.varianty[0].id); }, cObch,
    z => { hod(z).hodiny = 40; delete fix(z).fixKey; fix(z).cena = 7000; });
  test('B114: klon varianty s položkami upravenými administrátorem (200)', b4.status === 200, b4);
  const b5 = await uprav374(a => { pol(a, 'zamereni').forEach(p => { delete p.vyrazeno; }); a.kontakt = (a.kontakt || '') + ' (zaměření)'; /* Z1: název akce je po odeslání zmrazený */ }, cObch);
  test('B114: zahrnutí/vyřazení položky (rozsah, ne cena) se nehlídá (200)', b5.status === 200, b5);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: { 'sloupce.naklad': { 'Obchodník': true, 'Vedoucí': false } } }, cAdmin);
  const b6 = await uprav374(a => { hod(a).hodiny = 2; }, cObch);
  test('B114: obchodník s právem sloupce.naklad smí hodiny změnit (200)', b6.status === 200, b6);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: {} }, cAdmin);

  /* B114 — cena trvalé položky s kid (PROJ i OCK) */
  const sKid = (z) => {   // trvalá položka PROJ: v ceníku varianty i v zadání (projKatalogAplikuj)
    d0(z).proj.cenik.vlastniPolozky = { studie: [{ kid: 'pk1', nazev: 'Trvalá PROJ', typ: 'fix', cena: 20000 }] };
    pol(z, 'studie').push({ kid: 'pk1', nazev: 'Trvalá PROJ', typ: 'fix', cena: 20000, vlastni: true });
    d0(z).ock.zadani.vlastniPolozky = Object.assign({}, d0(z).ock.zadani.vlastniPolozky,
      { hrubaOck: [{ kid: 'k1', nazev: 'Trvalá položka 374', mnozstvi: 1, cena: 10000 }] });
    d0(z).ock.zadani.priplatkyVlastni = [{ kid: 'k2', nazev: 'Trvalý příplatek 374', mnozstvi: 1, cena: 5000 }];
  };
  const kP = (a) => pol(a, 'studie').find(p => p.kid === 'pk1');
  const c1 = await uprav374(a => { kP(a).cena = 1; }, cObch, sKid);
  test('B114: obchodník — cena trvalé položky PROJ (kid) 20 000 → 1 → 403', je403(c1), c1);
  const c2 = await uprav374(a => { d0(a).ock.zadani.vlastniPolozky.hrubaOck[0].cena = 1; }, cObch, sKid);
  test('B114: obchodník — cena trvalé položky OCK (kid) 10 000 → 1 → 403', je403(c2, /vlastniPolozky/), c2);
  const c3 = await uprav374(a => { d0(a).ock.zadani.priplatkyVlastni[0].cena = 1; }, cObch, sKid);
  test('B114: obchodník — cena trvalého příplatku OCK (kid) → 403', je403(c3), c3);
  const c4 = await uprav374(a => { const i = pol(a, 'studie').findIndex(p => p.kid === 'pk1');
    pol(a, 'studie').splice(i, 1); d0(a).proj.zadani.katalogOdebrane = ['pk1'];
    d0(a).ock.zadani.vlastniPolozky.hrubaOck = []; d0(a).ock.zadani.katalogOdebrane = ['k1']; }, cObch, sKid);
  test('B114: obchodník smaže trvalou položku jen v této zakázce (200)', c4.status === 200, c4);
  const c5 = await uprav374(a => { d0(a).ock.zadani.vlastniPolozky.hrubaOck[0].mnozstvi = 3; }, cObch, sKid);
  test('B114: obchodník změní množství trvalé položky OCK (200)', c5.status === 200, c5);
  const c6 = await uprav374(a => { kP(a).cena = 1; d0(a).ock.zadani.vlastniPolozky.hrubaOck[0].cena = 1; }, cAdmin, sKid);
  test('B114: administrátor smí cenu trvalé položky změnit (200)', c6.status === 200, c6);
  const n2 = nova374(); katalogAplikujNode(KAT_374, d0(n2).ock.zadani);
  const c7 = await uloz374(n2, cObch);
  test('B114: nová zakázka obchodníka s trvalými položkami z katalogu (200)', c7.status === 200, c7);
  const n3 = nova374(); katalogAplikujNode(KAT_374, d0(n3).ock.zadani); d0(n3).ock.zadani.vlastniPolozky.hrubaOck[0].cena = 1;
  const c8 = await uloz374(n3, cObch);
  test('B114: nová zakázka obchodníka s levnější trvalou položkou OCK → 403', je403(c8), c8);

  /* #395 N2/N3 (revize 6. 10. 2026, oprava 8. 10. 2026): kontrola trvalých
   * položek brala jen PRVNÍ výskyt kid (druhý se stejným kid nesl libovolnou
   * cenu), starší pole volitelneVlastni vůbec a za katalog PROJ uznala ceník
   * z příchozí zakázky — ten B112 hlídá po listech, takže šel složit
   * z cen jiné uložené varianty. Před opravou 200. */
  const d1 = await uprav374(a => { pol(a, 'studie').push({ kid: 'pk1', nazev: 'Trvalá PROJ', typ: 'fix', cena: 1, vlastni: true }); }, cObch, sKid);
  test('#395 N2: obchodník — druhá položka PROJ se stejným kid a jinou cenou → 403', je403(d1), d1);
  const d2 = await uprav374(a => { d0(a).ock.zadani.vlastniPolozky.hrubaOck.push({ kid: 'k1', nazev: 'Trvalá položka 374', mnozstvi: 1, cena: 1 }); }, cObch, sKid);
  test('#395 N2: obchodník — druhá položka OCK se stejným kid a jinou cenou → 403', je403(d2), d2);
  const d3 = await uprav374(a => { d0(a).ock.zadani.volitelneVlastni = [{ kid: 'k1', nazev: 'Trvalá položka 374', mnozstvi: 1, cena: 1 }]; }, cObch, sKid);
  test('#395 N2: obchodník — trvalá položka v poli volitelneVlastni s jinou cenou → 403', je403(d3, /volitelneVlastni/), d3);
  const d4 = await uprav374(a => {
    d0(a).proj.cenik.vlastniPolozky.studie[0].cena = 100; kP(a).cena = 100; }, cObch, z => {
    sKid(z); z.varianty[0].nazev = 'A'; zam.klonujVariantu(z, z.varianty[0].id);
    const v2 = z.varianty[1].data;
    v2.proj.cenik.vlastniPolozky = { studie: [{ kid: 'pk2', nazev: 'Levná PROJ', typ: 'fix', cena: 100 }] };
    v2.proj.zadani.sekce.find(s => s.key === 'studie').polozky = v2.proj.zadani.sekce.find(s => s.key === 'studie').polozky
      .filter(p => p.kid !== 'pk1').concat([{ kid: 'pk2', nazev: 'Levná PROJ', typ: 'fix', cena: 100, vlastni: true }]); });
  test('#395 N3: obchodník — katalog PROJ složený z cen jiné varianty (cena trvalé položky 20 000 → 100) → 403', je403(d4), d4);
  const d5 = await uprav374(a => { d0(a).ock.zadani.vlastniPolozky.hrubaOck.push({ kid: 'k1', nazev: 'Trvalá položka 374', mnozstvi: 2, cena: 10000 }); }, cObch, sKid);
  test('#395 N2: druhý výskyt trvalé položky se stejnou cenou projde (200)', d5.status === 200, d5);

  /* B113 — celý ceník sestavení */
  const sestaveni = (a) => { d0(a).cenik = JSON.parse(JSON.stringify(globalThis.DEFAULT_CENIK));
    d0(a).proj.cenik = JSON.parse(JSON.stringify(globalThis.DEFAULT_CENIK_PROJ)); };
  const e1 = await uprav374(a => { sestaveni(a); }, cObch);
  test('B113: obchodník nahradí ceník uložené zakázky ceníkem sestavení → 403', je403(e1), e1);
  const e2 = await uprav374(a => { d0(a).proj.cenik = JSON.parse(JSON.stringify(globalThis.DEFAULT_CENIK_PROJ)); }, cObch);
  test('B113: … jen ceník PROJ (projekce za 0 Kč) → 403', je403(e2, /proj\.cenik/), e2);
  const e3 = await uprav374(a => { a.varianty[0].nazev = 'A'; zam.klonujVariantu(a, a.varianty[0].id); sestaveni({ varianty: [a.varianty[1]] }); }, cObch);
  test('B113: nová varianta uložené zakázky s ceníkem sestavení → 403', je403(e3), e3);
  const n4 = nova374(); sestaveni(n4);
  const e4 = await uloz374(n4, cObch);
  test('B113: nová zakázka s ceníkem sestavení projde (200 — dokument zastaví zábrana)', e4.status === 200, e4);
  const e5 = await uprav374(a => { a.kontakt = (a.kontakt || '') + ' (poznámka)'; /* Z1: název akce je po odeslání zmrazený */ d0(a).ock.zadani.zdvih = 12; }, cObch, z => sestaveni(z));
  test('B113: uložená zakázka, která ceník sestavení sama nese, se obchodníkovi uloží (200)', e5.status === 200, e5);
  const e6 = await uprav374(a => { sestaveni(a); }, cAdmin);
  test('B113: administrátor ceník sestavení uloží (200)', e6.status === 200, e6);

  /* #395 V3 (revize 6. 10. 2026, oprava 8. 10. 2026): nová zakázka obchodníka
   * s ceníkem sestavení (samé nuly) projde (B113 výš) — a protože server
   * značky prázdného ceníku před uložením strhne, klient po znovuotevření
   * zábranu ukazkovyCenik nevidí. Vlastní položka pak určí cenu celé
   * nabídky a zámek se uloží. Pravidlo: NOVÝ zámek role bez práva ceníku
   * nevznikne z ceníku bez cen ani s cenou nabídky ≤ 0 (zrcadlo zábran
   * ukazkovyCenik a cenaNula). Před opravou útoky 200. */
  const zamkni395 = (z, typ) => { const v = z.varianty[0];
    zam.zamkniVariantu(v, { typ, kdy: new Date().toISOString(), kdo: 'Test 395',
      cislo: zam.variantaCislo(z, v), vysledek: zam.zamekVysledekSpocti(v, JEKLY_T, 'v-395') });
    return z; };
  const vlastni395 = (z) => {
    d0(z).ock.zadani.vlastniPolozky = Object.assign({}, d0(z).ock.zadani.vlastniPolozky,
      { hrubaOck: [{ nazev: 'Vlastní 395', mnozstvi: 1, cena: 123456 }] });
    pol(z, 'studie').push({ nazev: 'Vlastní fix 395', typ: 'fix', cena: 54321, vlastni: true });
  };
  const n5 = nova374(); sestaveni(n5); vlastni395(n5); zamkni395(n5, 'nabidka');
  const v1 = await uloz374(n5, cObch);
  /* Od 13. 10. 2026 by zámek odmítla i cenová výjimka (směs) — testy čtou větu V3. */
  test('#395 V3: nová zakázka obchodníka — ceník sestavení + vlastní položka + nový zámek OCK → 403', je403(v1, /ceníku bez cen/), v1);
  /* Od P6 (zámek strany, 13. 10. 2026) nabídka PROJ patří zakázce s číslem
   * OVP — u čísla OPR je PROJ vyřazená a zámek odmítne už P6. */
  const n6 = nova374(); n6.cislo = n6.cislo.replace('OPR', 'OVP'); sestaveni(n6); vlastni395(n6); zamkni395(n6, 'nabidkaProj');
  const v2 = await uloz374(n6, cObch);
  test('#395 V3: … totéž s nabídkou PROJ (číslo OVP) → 403', je403(v2, /ceníku bez cen/), v2);
  const v3 = await uprav374(a => { vlastni395(a); zamkni395(a, 'nabidka'); }, cObch, z => sestaveni(z));
  test('#395 V3: uložená zakázka s ceníkem sestavení — nový zámek obchodníka → 403', je403(v3, /ceníku bez cen/), v3);
  const n7 = nova374(); n7.jenProj = true; pol(n7, 'studie'); d0(n7).proj.zadani.sekce.forEach(s => s.polozky.forEach(p => { p.vyrazeno = true; }));
  zamkni395(n7, 'nabidkaProj');
  const v4 = await uloz374(n7, cObch);
  test('#395 V3: nový zámek obchodníka s cenou nabídky 0 Kč (jen projekce, vše vyřazeno) → 403', je403(v4, /nulov/), v4);
  const n8 = nova374(); vlastni395(n8); zamkni395(n8, 'nabidka');
  const v5 = await uloz374(n8, cObch);
  test('#395 V3: nový zámek obchodníka z platného ceníku s vlastní položkou (200)', v5.status === 200, v5);
  const n9 = nova374(); sestaveni(n9); vlastni395(n9); zamkni395(n9, 'nabidka');
  const v6 = await uloz374(n9, cAdmin);
  test('#395 V3: administrátor zámek z ceníku sestavení uloží (200 — smí ceník měnit)', v6.status === 200, v6);
  const v7 = await uprav374(a => { a.kontakt = (a.kontakt || '') + ' (po odeslání)'; /* Z1: název akce je po odeslání zmrazený */ }, cObch, z => { sestaveni(z); zamkni395(z, 'nabidka'); });
  test('#395 V3: zámek, který už v uložené verzi je, se obchodníkovi neposuzuje (200)', v7.status === 200, v7);

  /* B126 (audit 6. 10. 2026): profil, který není objekt (null, chybějící
   * klíč, profily = {}), prošel kontrolou typů i pojistkou #372 — jádro
   * dosadilo nulovou hmotnost a cena klesla bez schvalování. Před opravou
   * útoky 200. */
  const p1 = nova374(); d0(p1).ock.zadani.profily.sloupek = null;
  const w1 = await uloz374(p1, cObch);
  test('B126: nová zakázka obchodníka s profilem null → 400', w1.status === 400 && /profilu|katalogu jeklů/.test(w1.chyba || ''), w1);
  const p2 = nova374(); d0(p2).ock.zadani.profily = {};
  const w2 = await uloz374(p2, cObch);
  test('B126: … s profily = {} → 400', w2.status === 400, w2);
  const w3 = await uprav374(a => { delete d0(a).ock.zadani.profily.spojka; zamkni395(a, 'nabidka'); }, cObch);
  test('B126: uložená zakázka — chybějící profil + nový zámek → 400', w3.status === 400, w3);
  const w4 = await uprav374(a => { d0(a).ock.zadani.profily.precnikBok = null; }, cAdmin);
  test('B126: ani administrátor profil null neuloží (400)', w4.status === 400, w4);

  /* B131 (audit 6. 10. 2026): tělo JSON `null` od přihlášeného → neošetřená
   * výjimka (500). Před opravou 500 u všech níže kromě přihlášení. */
  for (const [jm, fn, url, c] of [['zakazky', zakazky, '/api/zakazky', cObch], ['zakaznici', zakazniciFn, '/api/zakaznici', cObch],
    ['uzivatele', uzivatele, '/api/uzivatele', cAdmin], ['program', program, '/api/program', cAdmin], ['firma', firma, '/api/firma', cAdmin],
    ['zobrazeni', zobrazeni, '/api/zobrazeni', cAdmin], ['popisy', popisy, '/api/popisy', cAdmin], ['sablony', sablonyFn, '/api/sablony', cAdmin],
    ['slovnik', slovnikFn, '/api/slovnik', cAdmin], ['controlling', controllingFn, '/api/controlling', cAdmin],
    ['obnova', obnova, '/api/obnova', cAdmin], ['analytika', analytikaFn, '/api/analytika', cObch],
    ['funkce', funkceFn, '/api/funkce', cAdmin]]) {
    /* B150 (12. 10. 2026): i pole a číslo — kontrola má odmítnout každé
     * tělo, které není objekt (pole by např. matici zobrazení vynulovalo). */
    for (const telo of [null, [], 5]) {
      let st;
      try { st = (await post(fn, 'http://x' + url, telo, c)).status; } catch (e) { st = 'výjimka ' + e.message; }
      test('B131: ' + jm + ' s tělem JSON ' + JSON.stringify(telo) + ' → 400', st === 400, st);
    }
  }

  /* B128 (audit 6. 10. 2026): kontrola ceníku (B112) brala u KAŽDÉ položky
   * kteroukoli zveřejněnou verzi a klíč, který starší verze nemá, doplnila
   * nulou. Po zveřejnění hodin statiky opláštění (P5) tak obchodník uložil
   * novou variantu s nulovými hodinami a platným zbytkem ceníku — směs verzí.
   * Pravidlo: ceník varianty jako CELEK odpovídá jedné verzi (uložené,
   * zveřejněné, jiné uložené variantě). Před opravou útok 200. */
  const C128 = ZC.zkusebniCenik(); C128.statikaOplHod = 6; C128.montazHodKc = (+C128.montazHodKc || 0) + 100;
  const z128 = await (await post(program, 'http://x/api/program',
    { cenik: C128, cenikProj: ZC.zkusebniCenikProj(), katalog: KAT_374, slevy: NAST_374 }, cAdmin)).json();
  test('B128: příprava — zveřejněna verze s hodinami statiky opláštění', z128.ok === true, z128);
  const n128 = nova374(); d0(n128).cenik.statikaOplHod = 0;
  const x1 = await uloz374(n128, cObch);
  test('B128: nová zakázka obchodníka — platný ceník, ale hodiny statiky 0 ze starší verze → 403', je403(x1, /statikaOplHod/), x1);
  const n128b = nova374();
  const x2 = await uloz374(n128b, cObch);
  test('B128: nová zakázka s platným ceníkem celým (200)', x2.status === 200, x2);
  const n128c = nova374(); d0(n128c).cenik = ZC.zkusebniCenik();
  const x3 = await uloz374(n128c, cObch);
  test('B128: nová zakázka se starší zveřejněnou verzí celou (200)', x3.status === 200, x3);

  await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), slevy: { ...NAST_374, minMarze: 0 } }, cAdmin);
}

/* ============================================================
 * BEZPEČNOSTNÍ AUDIT 22. 8. 2026 — 2. dávka: B4, B6, B7, B8, B9, B13
 * ============================================================ */

console.log('\n===== AUDIT B6: ZMĚNA HESLA ODHLÁSÍ STARÉ RELACE =====\n');
{
  await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'zaloz', email: 'verze@example.com', jmeno: 'Verze Hesla', role: 'Obchodník', heslo: 'VerzeHeslo1' }, cAdmin);
  const c1 = await prihlas('verze@example.com', 'VerzeHeslo1');
  const c2 = await prihlas('verze@example.com', 'VerzeHeslo1');      // druhý prohlížeč (útočník s cookie)
  test('B6: obě relace před změnou hesla platí',
    (await get(ja, 'http://x/api/ja', c1)).status === 200 && (await get(ja, 'http://x/api/ja', c2)).status === 200);
  const zmena = await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'mojeheslo', stare: 'VerzeHeslo1', nove: 'VerzeHeslo2' }, c1);
  test('B6: změna hesla projde a vrací novou cookie', zmena.status === 200
    && /^relace=.+/.test((zmena.headers.get('set-cookie') || '').split(';')[0]));
  const c1b = (zmena.headers.get('set-cookie') || '').split(';')[0];
  test('B6: druhá (ukradená) relace po změně hesla NEPLATÍ (401)',
    (await get(ja, 'http://x/api/ja', c2)).status === 401);
  test('B6: stará cookie prvního prohlížeče také neplatí',
    (await get(ja, 'http://x/api/ja', c1)).status === 401);
  test('B6: nová cookie z odpovědi platí',
    (await get(ja, 'http://x/api/ja', c1b)).status === 200);
  const c3 = await prihlas('verze@example.com', 'VerzeHeslo2');
  await post(uzivatele, 'http://x/api/uzivatele', { akce: 'heslo', email: 'verze@example.com', heslo: 'VerzeHeslo3', hesloSpravce: HESLO_ADMIN }, cAdmin);
  test('B6: reset hesla správcem odhlásí dosavadní relaci dotyčného',
    (await get(ja, 'http://x/api/ja', c3)).status === 401);
  test('B6: po resetu jde přihlásit novým heslem', !!(await prihlas('verze@example.com', 'VerzeHeslo3')));
  test('B6: účty a cookie bez verze hesla spolu dál sedí (nasazení nikoho neodhlásí)',
    (await get(ja, 'http://x/api/ja', cAdmin)).status === 200);
}

console.log('\n===== AUDIT B7: HESLO HLAVNÍHO ÚČTU =====\n');
{
  const r = await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'heslo', email: ADMIN_EMAIL, heslo: 'PrevzateHeslo1' }, UCTY['Administrátor'].cookie);
  test('B7: vedlejší administrátor nemůže resetovat heslo hlavního účtu (403)', r.status === 403, 'vrátil ' + r.status);
  test('B7: hlavní účet se dál přihlásí svým heslem', !!(await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.123')));
  test('B7: vedlejší administrátor dál resetuje hesla ostatním',
    (await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'heslo', email: 'terc@example.com', heslo: 'TercHeslo2', hesloSpravce: UCTY['Administrátor'].heslo },
      UCTY['Administrátor'].cookie)).status === 200);
  /* B77-zbytek (13. 10. 2026): reset na VLASTNÍ účet obešel 'mojeheslo' —
   * bez starého hesla a bez brzdy. Před opravou 200 (vedlejší i hlavní). */
  { const em2 = UCTY['Administrátor'].email;
    const r1 = await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'heslo', email: em2, heslo: 'PrevzateHeslo9' }, UCTY['Administrátor'].cookie);
    test('B77-zbytek: správce si reset na vlastní účet neudělá (403)', r1.status === 403, 'vrátil ' + r1.status);
    const cH = await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.123');
    const r2 = await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'heslo', email: ADMIN_EMAIL, heslo: 'PrevzateHeslo9' }, cH);
    test('B77-zbytek: ani hlavní účet si heslo nezmění bez starého (403)', r2.status === 403, 'vrátil ' + r2.status);
    test('B77-zbytek: hlavní účet se dál přihlásí původním heslem', !!(await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.123')));
  }
  /* B77 (13. 10. 2026): reset hlavního účtu vedlejším správcem je 403 i se
   * správným vlastním heslem — B7 platí dál, heslo správce ho neobchází. */
  test('B77/B7: ani s vlastním heslem vedlejší správce hlavní účet neresetuje (403)',
    (await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'heslo', email: ADMIN_EMAIL, heslo: 'PrevzateHeslo1', hesloSpravce: UCTY['Administrátor'].heslo },
      UCTY['Administrátor'].cookie)).status === 403);
  /* L28 (23. 8. 2026): profil a podpis hlavního účtu smí měnit jen on sám. */
  test('L28: vedlejší administrátor nezmění profil hlavního účtu (403)',
    (await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'profil', email: ADMIN_EMAIL, jmeno: 'Podvrh' }, UCTY['Administrátor'].cookie)).status === 403);
  test('L28: vedlejší administrátor nenahraje podpis hlavního účtu (403)',
    (await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'podpis', email: ADMIN_EMAIL, obrazek: 'data:image/png;base64,iVBORw0KGgo=' }, UCTY['Administrátor'].cookie)).status === 403);
  test('L28: hlavní administrátor si vlastní profil změní',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'profil', jmeno: 'Jaroslav Vendl' }, cAdmin)).status === 200);
}

console.log('\n===== AUDIT B4: LIMIT NA ADRESU =====\n');
{
  const zAdresy = (email, heslo, ip) => prihlaseni(new Request('http://x/api/prihlaseni', {
    method: 'POST', headers: { 'x-nf-client-connection-ip': ip }, body: JSON.stringify({ email, heslo }) }));
  let posledni = 0;
  for (let i = 0; i < POKUSY_IP_MAX + 1; i++)
    posledni = (await zAdresy('nikdo' + i + '@example.com', 'spatne-heslo', '203.0.113.7')).status;
  test('B4: jedno heslo na ' + (POKUSY_IP_MAX + 1) + ' e-mailů z jedné adresy skončí 429', posledni === 429, posledni);
  test('B4: jiná adresa není dotčená',
    (await zAdresy('nikdo999@example.com', 'spatne-heslo', '203.0.113.8')).status === 401);
  /* Od B75 (25. 9. 2026) je limit ADRESY tvrdý: nad ním 429 bez ověření
   * hesla i majiteli — ten se přihlásí odjinud nebo za čtvrt hodiny. Zásada
   * #92 (správné heslo vždy projde) platí dál pro počítadlo E-MAILU, viz
   * oddíl brzdy níž a netlify/test_prihlaseni.mjs. */
  const spravne = await zAdresy(UCTY['Obchodník'].email, UCTY['Obchodník'].heslo, '203.0.113.7');
  test('B75: z adresy nad limitem se odmítne i správné heslo (429)', spravne.status === 429, spravne.status);
  test('B75: z jiné adresy se majitel přihlásí (limit adresy není zámek účtu)',
    (await zAdresy(UCTY['Obchodník'].email, UCTY['Obchodník'].heslo, '203.0.113.9')).status === 200);
}

console.log('\n===== AUDIT B8: OČISTA DÁVKY ANALYTIKY =====\n');
{
  const dnesKlic = 'den/' + new Date().toISOString().slice(0, 10);
  await post(analytikaFn, 'http://x/api/analytika', { akce: 'rezim', sber: true }, cAdmin);   // ať se dávka opravdu ukládá
  const sAn = await uloziste('analytika');
  const pred = (await sAn.cti(dnesKlic)) || {};
  const predCizi = ((pred.poUzivateli || {})['kolega@example.com'] || {}).chyby || 0;
  /* B35 (13. 10. 2026): klíč cas/ vzniká jen pro zakázku z rejstříku. Aby
   * kontrola TVARU (B8) byla dál vidět sama za sebe, rejstřík nese zakázku
   * PŘESNĚ s cizím číslem — číslo nabídky je volný text do 60 znaků
   * (CISLO_MAX), takže taková zakázka uložit jde. Od B151 (15. 10. 2026) se
   * poslané číslo s rejstříkem porovnává přesně; dřívější kotva přes jméno
   * souboru („x-fetch.json") tvarovou kontrolu přestala pokrývat (S10). */
  const sZak = await uloziste('zakazky');
  const rejPred = await sZak.cti('_rejstrik');
  await sZak.zapis('_rejstrik', { schema: 1, zakazky: ((rejPred && rejPred.zakazky) || []).concat([{ soubor: 'x-fetch.json', cislo: "x');fetch('/')" }]) });
  const r = await post(analytikaFn, 'http://x/api/analytika', { akce: 'udalosti',
    den: { pocty: { chyby: -500, zakazky: 'AAAA' }, zalozky: { ['x'.repeat(5000)]: 3 },
           kliky: { 'btn': 1e12 },
           poUzivateli: { 'kolega@example.com': { chyby: 500, zakazky: -200 } } },
    casy: { "x');fetch('/')": { ock: 10 }, '2026-OPR-CN-0001': { ock: -5, proj: 'zz' } } }, cObch);
  test('B8: dávka projde (ok:true)', r.status === 200);
  const po = await sAn.cti(dnesKlic);
  test('B8: poUzivateli od klienta se nepřičítá',
    (((po.poUzivateli || {})['kolega@example.com'] || {}).chyby || 0) === predCizi, JSON.stringify(po.poUzivateli));
  test('B8: záporné a nečíselné hodnoty se nepřičítají',
    typeof po.pocty.chyby === 'number' && po.pocty.chyby >= (pred.pocty ? pred.pocty.chyby : 0)
    && typeof po.pocty.zakazky === 'number');
  test('B8: klíč je oříznutý na rozumnou délku',
    Object.keys(po.zalozky).every(k => k.length <= ANALYTIKA_MAX_KLIC_ZNAKU), Object.keys(po.zalozky).map(k => k.length).join(','));
  const predKliky = Object.values(pred.kliky || {}).reduce((a, b) => a + b, 0);
  const poKliky = Object.values(po.kliky || {}).reduce((a, b) => a + b, 0);
  test('B8: hodnota má strop (1e12 kliknutí se přičte nejvýš jako ' + ANALYTIKA_MAX_HODNOTA + ')',
    poKliky - predKliky <= ANALYTIKA_MAX_HODNOTA && poKliky > predKliky, (poKliky - predKliky));
  const casKlice = await sAn.seznam('cas/');
  test('B8: klíč času zakázky s cizím tvarem se nezaloží',
    !casKlice.some(k => k.includes('fetch')), casKlice.join(','));
  if (rejPred) await sZak.zapis('_rejstrik', rejPred); else await sZak.smaz('_rejstrik');
}

console.log('\n===== ZVEŘEJNĚNÝ SLOVNÍK (#401, 12. 10. 2026) =====\n');
{
  /* Zadání J. V. 12. 10.: „slovník se má ukládat stejným způsobem jako
   * ceník". Server klientovi nevěří: roli bere z relace, tvar hesel
   * kontroluje sám (prototypové klíče, délky, řídicí znaky, počet), tělo
   * má strop. Surové tělo (postSurove) je tu proto, aby šel poslat klíč
   * `__proto__` doslova — JSON.stringify by ho z literálu nevyrobil. */
  const postSurove = (text, cookie) => slovnikFn(new Request('http://x/api/slovnik', {
    method: 'POST', headers: cookie ? { cookie } : {}, body: text }));
  const zverejni = async (telo, c) => { const r = await post(slovnikFn, 'http://x/api/slovnik', telo, c || cAdmin);
    return { status: r.status, ...(await r.json()) }; };
  const cVed = UCTY['Vedoucí'].cookie;

  const g0 = await get(slovnikFn, 'http://x/api/slovnik');
  test('#401: nepřihlášený GET → 401', g0.status === 401, g0.status);
  const H1 = { 'Odlišné heslo #401': ['Different entry', 'Anderer Eintrag', 'Entrée différente'] };
  const o1 = await zverejni({ hesla: H1, poznamka: 'pokus obchodníka' }, cObch);
  test('#401: obchodník POST → 403', o1.status === 403, o1);
  const o2 = await zverejni({ hesla: H1, role: 'Administrátor' }, cVed);
  test('#401: vedoucí POST (i s rolí v těle) → 403', o2.status === 403, o2);

  const a1 = await zverejni({ hesla: H1, poznamka: 'tabulka J. V.', kdo: 'podvrh@example.com' });
  test('#401: administrátor zveřejní (200, verze)', a1.status === 200 && a1.ok === true && a1.verze >= 1, a1);
  const db1 = (await (await get(slovnikFn, 'http://x/api/slovnik', cObch)).json()).db;
  test('#401: obchodník čte platnou verzi s hesly', !!db1 && db1.platny.verze === a1.verze
    && JSON.stringify(db1.platny.hesla) === JSON.stringify(H1), db1);
  test('#401: autor je z relace, ne z těla', db1 && db1.platny.kdo === ADMIN_EMAIL, db1 && db1.platny.kdo);
  test('#401: poznamka se uloží', db1 && db1.platny.poznamka === 'tabulka J. V.');

  const a2 = await zverejni({ hesla: H1 });
  test('#401: totéž podruhé → 400 „neliší se"', a2.status === 400 && /neliší/.test(a2.chyba || ''), a2);
  const H2 = Object.assign({}, H1, { 'Druhé heslo #401': ['Second', 'Zweites', 'Deuxième'] });
  const a3 = await zverejni({ hesla: H2, poznamka: 'druhá' });
  test('#401: nová verze má o jedno vyšší číslo', a3.status === 200 && a3.verze === a1.verze + 1, a3);
  const db2 = (await (await get(slovnikFn, 'http://x/api/slovnik', cObch)).json()).db;
  test('#401: předchozí verze je v historii s datem konce platnosti',
    db2.historie.length >= 1 && db2.historie[0].verze === a1.verze && !!db2.historie[0].platnoDo, db2.historie);
  test('#401: GET vydá historii bez hesel', db2.historie.every(h => !('hesla' in h)), db2.historie);
  const ulozeno = await (await uloziste('program')).cti('slovnik');
  test('#401: úložiště drží v historii i hesla (pro zálohu)', !!ulozeno.historie[0].hesla);

  /* Validace — každá varianta 400 a nic se nezapíše. */
  const pred = JSON.stringify(await (await uloziste('program')).cti('slovnik'));
  const spatne = [
    ['klíč __proto__', '{"hesla":{"__proto__":["a","b","c"]}}'],
    ['klíč constructor', '{"hesla":{"constructor":["a","b","c"]}}'],
    ['klíč prototype', '{"hesla":{"prototype":["a","b","c"]}}'],
    ['prázdný klíč', '{"hesla":{"   ":["a","b","c"]}}'],
    ['klíč nad 1000 znaků', JSON.stringify({ hesla: { ['k'.repeat(1001)]: ['a', 'b', 'c'] } })],
    ['hodnota není pole', '{"hesla":{"Heslo":"text"}}'],
    ['pole o dvou prvcích', '{"hesla":{"Heslo":["a","b"]}}'],
    ['prvek není text', '{"hesla":{"Heslo":["a",2,"c"]}}'],
    ['překlad nad 2000 znaků', JSON.stringify({ hesla: { Heslo: ['x'.repeat(2001), '', ''] } })],
    ['řídicí znak v překladu', JSON.stringify({ hesla: { Heslo: ['a\u0001b', '', ''] } })],
    ['hesla jako pole', '{"hesla":[["Heslo",["a","b","c"]]]}'],
    ['hesla chybí', '{"poznamka":"bez hesel"}'],
    /* B160 (audit 25): název vlastnosti Object.prototype by v PREKLAD zastínil metodu. */
    ['B160: klíč hasOwnProperty', '{"hesla":{"hasOwnProperty":["a","b","c"]}}'],
    ['B160: klíč toString', '{"hesla":{"toString":["a","b","c"]}}'],
  ];
  for (const [jm, telo] of spatne) {
    const r = await postSurove(telo, cAdmin);
    test('#401: ' + jm + ' → 400', r.status === 400, r.status + ' ' + JSON.stringify(await r.json()));
  }
  const mnoho = {}; for (let i = 0; i <= 5000; i++) mnoho['heslo ' + i] = ['e', '', ''];
  const r5001 = await zverejni({ hesla: mnoho });
  test('#401: 5001 hesel → 400', r5001.status === 400 && /5000/.test(r5001.chyba || ''), r5001);
  const velke = await postSurove(JSON.stringify({ hesla: H1, poznamka: 'x'.repeat(1100 * 1024) }), cAdmin);
  test('#401: tělo nad strop 1 MB → 413', velke.status === 413, velke.status);
  const velkeHl = await slovnikFn(new Request('http://x/api/slovnik', { method: 'POST',
    headers: { cookie: cAdmin, 'content-length': String(2 * 1024 * 1024) }, body: '{}' }));
  test('#401: hlášená délka nad strop → 413 bez čtení těla', velkeHl.status === 413, velkeHl.status);
  test('#401: odmítnuté pokusy nic nezapsaly',
    JSON.stringify(await (await uloziste('program')).cti('slovnik')) === pred);
  test('#401: prototyp objektu zůstal nedotčený', ({}).hasOwnProperty('a') === false && Object.prototype.a === undefined);

  /* Historie má strop počtu (a velikosti) — záznam musí projít jednou dávkou obnovy. */
  for (let i = 0; i < 25; i++) await zverejni({ hesla: { ['Heslo historie ' + i]: ['v' + i, '', ''] } });
  const dbH = await (await uloziste('program')).cti('slovnik');
  test('#401: historie drží nejvýš 20 starších verzí', dbH.historie.length === 20, dbH.historie.length);

  /* ---- nálezy nezávislé revize #401 (12. 10. 2026) ---- */
  const predRev = JSON.stringify(await (await uloziste('program')).cti('slovnik'));
  for (const [jm, telo] of [
    ['N2: klíč „__proto__:" (po normalizaci __proto__)', '{"hesla":{"__proto__:":["a","b","c"]}}'],
    ['N2: klíč „__proto__."', '{"hesla":{"__proto__.":["a","b","c"]}}'],
    ['N3: U+FFFE v překladu', JSON.stringify({ hesla: { Heslo: ['a\uFFFEb', '', ''] } })],
    ['N3: U+FFFF v hesle', JSON.stringify({ hesla: { ['Heslo\uFFFF']: ['a', '', ''] } })],
    ['N4: prázdný přepis zabudovaného hesla', JSON.stringify({ hesla: { 'POVRCHOVÁ ÚPRAVA KONSTRUKCE': ['', '', ''] } })],
    ['N4: vymazaný jeden jazyk zabudovaného hesla', JSON.stringify({ hesla: { 'POVRCHOVÁ ÚPRAVA KONSTRUKCE': ['STEEL', '', 'FINITION'] } })],
  ]) {
    const r = await postSurove(telo, cAdmin);
    const o = await r.json();
    test('rev #401 ' + jm + ' → 400', r.status === 400 && o.ok === false, r.status + ' ' + JSON.stringify(o));
  }
  const r4 = await postSurove(JSON.stringify({ hesla: { 'POVRCHOVÁ ÚPRAVA KONSTRUKCE': ['STEEL', '', 'FINITION'] } }), cAdmin);
  test('rev #401 N4: odmítnutí vysvětluje, že vymazat zabudovaný překlad nejde', /vymazat/.test((await r4.json()).chyba || ''));
  test('rev #401: odmítnuté pokusy revize nic nezapsaly', JSON.stringify(await (await uloziste('program')).cti('slovnik')) === predRev);
  const r4ok = await zverejni({ hesla: { 'POVRCHOVÁ ÚPRAVA KONSTRUKCE': ['STEEL', 'STAHL', 'ACIER'], 'Heslo mimo kód #401': ['', '', ''] } });
  test('rev #401 N4: změna znění zabudovaného hesla i prázdné heslo mimo kód projdou (200)', r4ok.status === 200, r4ok);
  /* N6: bez content-length se strop měří v bajtech — 600 000 × „č" = 1,2 MB, ale jen 0,6 M znaků */
  const rB = await postSurove(JSON.stringify({ hesla: { Heslo: ['a', '', ''] }, poznamka: 'č'.repeat(600000) }), cAdmin);
  test('rev #401 N6: tělo pod stropem ve znacích, nad ním v bajtech → 413', rB.status === 413, rB.status);
}

/* Revize #401 N1: razítko slovníku v zámku odeslané nabídky drží server
 * jako kdo/popis/šablonu (B62) — podvržené razítko se nahradí uloženým. */
{
  const rz = zakazkaCislo('2026 - OPR - CN - 0987');
  zamkniJakoAplikace(rz, rz.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv',
    popis: 'Cenová nabídka OCK (Word)', slovnik: { verze: 3, otisk: '0123abcd' } });
  const u0 = await post(zakazky, 'http://x/api/zakazky', { zakazka: rz }, cObch);
  const ul0 = JSON.parse(pamet.get('zakazky/z/2026-OPR-CN-0987.json') || 'null');
  test('rev #401 N1: zámek s razítkem slovníku se uloží (200) a razítko nese',
    u0.status === 200 && !!ul0 && ul0.varianty[0].zamek.slovnik && ul0.varianty[0].zamek.slovnik.otisk === '0123abcd', u0.status);
  const podvrh = JSON.parse(JSON.stringify(ul0));
  podvrh.varianty[0].zamek.slovnik = { verze: 9, otisk: 'ffffffff' };
  podvrh.varianty[0].zamek.tisky[0].slovnik = { verze: 9, otisk: 'ffffffff' };
  await post(zakazky, 'http://x/api/zakazky', { zakazka: podvrh }, cObch);
  const zu = JSON.parse(pamet.get('zakazky/z/2026-OPR-CN-0987.json')).varianty[0].zamek;
  test('rev #401 N1: podvržené razítko slovníku zámku server nahradí uloženým',
    zu.slovnik.otisk === '0123abcd' && zu.tisky[0].slovnik.otisk === '0123abcd', JSON.stringify([zu.slovnik, zu.tisky[0].slovnik]));
}

console.log('\n===== AUDIT B9: ÚPLNOST ZÁLOHY =====\n');
{
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: {} }, cAdmin);
  await post(popisy, 'http://x/api/popisy', { texty: { 'Sklo VSG': 'Věta do zálohy.' } }, cAdmin);
  await post(zakazniciFn, 'http://x/api/zakaznici', { zakaznik: { nazev: 'Záloha s.r.o.', ico: '12345678' } }, cObch);
  await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'podpis', email: UCTY['Obchodník'].email, obrazek: 'data:image/png;base64,iVBORw0KGgo=' }, cObch);
  const z = (await (await get(zaloha, 'http://x/api/zaloha', cAdmin)).json()).zaloha;
  test('B9: záloha nese matici zobrazení', 'zobrazeni' in z);
  /* Nový klíč v úložišti `program` (22. 9. 2026). Přesně kvůli tomuhle B9
   * vzniklo: co záloha nenese, to obnova tiše smaže. */
  test('B9: záloha nese dodatkové texty položek',
    !!z.popisy && z.popisy.texty && z.popisy.texty['Sklo VSG'] === 'Věta do zálohy.',
    JSON.stringify(z.popisy));
  /* #401 (12. 10. 2026): zveřejněný slovník leží v `program/slovnik` —
   * poučení z B9 a B104: co záloha nenese, obnova tiše smaže. */
  test('#401: záloha nese zveřejněný slovník i s historií',
    !!z.slovnik && !!z.slovnik.platny && z.slovnik.platny.verze >= 1 && Array.isArray(z.slovnik.historie)
    && !!z.slovnik.platny.hesla, JSON.stringify(z.slovnik && z.slovnik.platny && z.slovnik.platny.verze));
  test('B9: záloha nese kartotéku zákazníků', !!z.zakaznici && Object.keys(z.zakaznici).length >= 1, JSON.stringify(Object.keys(z.zakaznici || {})));
  test('B9: záloha nese podpisy', !!z.podpisy && Object.keys(z.podpisy).length >= 1);
  test('B9: záloha pořád nenese otisky hesel', !JSON.stringify(z.uzivatele).includes('heslo'));
  const { porizOtisk } = await import('./lib/zalohovani.mjs');
  const o = await porizOtisk('test', 'test');
  const otisk = await (await import('./lib/zalohovani.mjs')).ctiOtisk(await uloziste('zalohy'), o.den);
  test('B9: noční otisk nese zákazníky, podpisy i zobrazení',
    !!otisk.zakaznici && !!otisk.podpisy && 'zobrazeni' in otisk);
  test('B9: a taky dodatkové texty', 'popisy' in otisk && !!otisk.popisy);
  test('#401: noční otisk nese zveřejněný slovník', !!otisk.slovnik && !!otisk.slovnik.platny);
}

console.log('\n===== DODATKOVÉ TEXTY SE NEZTRÁCEJÍ (25. 9. 2026) =====\n');
{
  /* Hlášení J. V.: „z aplikace se mi v čase ztrácí dodatkové texty". Do
   * 25. 9. POST přepsal celou mapu tím, co poslal prohlížeč — druhá karta se
   * starší mapou smazala texty zapsané jinde. */
  const cti = async () => (await (await get(popisy, 'http://x/api/popisy', cObch)).json()).popisy;
  await post(popisy, 'http://x/api/popisy', { klic: 'Text A', text: 'První okno.' }, cAdmin);
  await post(popisy, 'http://x/api/popisy', { klic: 'Text B', text: 'Druhé okno.' }, cAdmin);
  let p = await cti();
  test('zápis po jednom textu: druhé okno nesmaže text prvního',
    p.texty['Text A'] === 'První okno.' && p.texty['Text B'] === 'Druhé okno.', p.texty);
  test('a nesmaže ani starší texty (B9)', p.texty['Sklo VSG'] === 'Věta do zálohy.', p.texty);

  /* Starší prohlížeč (stránka otevřená před nasazením) posílá celou mapu bez
   * razítka — ta smí jen doplnit a změnit, ne mazat. */
  await post(popisy, 'http://x/api/popisy', { texty: { 'Text A': 'Opraveno starým oknem.' } }, cAdmin);
  p = await cti();
  test('celá mapa bez razítka nic nesmaže', p.texty['Text B'] === 'Druhé okno.'
    && p.texty['Sklo VSG'] === 'Věta do zálohy.' && p.texty['Text A'] === 'Opraveno starým oknem.', p.texty);

  const r409 = await post(popisy, 'http://x/api/popisy', { texty: {}, ocekavaneKdy: '2000-01-01T00:00:00Z' }, cAdmin);
  test('celá mapa se zastaralým razítkem → 409, nic se nepřepíše', r409.status === 409, r409.status);
  p = await cti();
  test('po 409 texty zůstaly', Object.keys(p.texty).length >= 3, p.texty);

  await post(popisy, 'http://x/api/popisy', { klic: 'Text B', text: '' }, cAdmin);
  p = await cti();
  test('prázdný text po jednom klíč smaže (a jen ten)',
    !('Text B' in p.texty) && p.texty['Text A'] === 'Opraveno starým oknem.', p.texty);

  const hist = await (await uloziste('program')).cti('popisy_historie');
  test('předchozí stavy se drží v historii (dohledání bez zálohy)',
    Array.isArray(hist) && hist.length >= 3 && hist.some(h => h.texty && h.texty['Text B'] === 'Druhé okno.'),
    hist && hist.length);

  const ro = await post(popisy, 'http://x/api/popisy', { klic: 'Text A', text: 'obchodník' }, cObch);
  test('obchodník text po jednom neuloží (403)', ro.status === 403, ro.status);

  /* Záchrana: text zapsaný v zakázce, který společná mapa nemá. */
  const zz = zakazkaCislo('2026 - OPR - CN - 0990');
  zz.varianty[0].data.cenik.popisy = { 'Ztracený text': 'Leží jen v zakázce.', 'Text A': 'Opraveno starým oknem.' };
  await post(zakazky, 'http://x/api/zakazky', { zakazka: zz }, cObch);
  const sb = await get(popisy, 'http://x/api/popisy?sber=1', cAdmin);
  const nalez = (await sb.json()).nalez || {};
  test('hledání v zakázkách najde text, který číselník nemá',
    Array.isArray(nalez['Ztracený text']) && nalez['Ztracený text'][0].text === 'Leží jen v zakázce.'
    && /0990/.test(nalez['Ztracený text'][0].cislo), nalez['Ztracený text']);
  test('a nehlásí text, který číselník má stejný', !nalez['Text A'], nalez['Text A']);
  const sbO = await get(popisy, 'http://x/api/popisy?sber=1', cObch);
  test('hledání v zakázkách jen pro administrátora (403)', sbO.status === 403, sbO.status);

  /* D6 (19. 11. 2026): obchodník text „navrhne do číselníku" (varianta
   * nese `popisyNavrhy`); zakázka se jím uloží beze změny pravidel a sběr
   * návrh označí a řadí napřed. Změněný text už návrhem není. */
  const zn = zakazkaCislo('2026 - OPR - CN - 0661');
  zn.varianty[0].data.cenik.popisy = { 'Ztracený text': 'Návrh obchodníka.', 'Jiný text': 'Jen v zakázce.' };
  zn.varianty[0].popisyNavrhy = { 'Ztracený text': 'Návrh obchodníka.', 'Jiný text': 'Starší znění.' };
  const uzn = await post(zakazky, 'http://x/api/zakazky', { zakazka: zn }, cObch);
  test('D6: obchodník uloží zakázku s návrhem textu', uzn.status === 200, uzn.status);
  const nz = (await (await get(popisy, 'http://x/api/popisy?sber=1', cAdmin)).json()).nalez || {};
  const zt = nz['Ztracený text'] || [];
  test('D6: sběr označí návrh obchodníka a řadí ho napřed',
    zt.length === 2 && zt[0].text === 'Návrh obchodníka.' && zt[0].navrh === true && !zt[1].navrh, zt);
  /* Návrh starší než jiný text téže položky jde pořád napřed (mutace
   * „návrhy nejdou napřed" — bez toho by řazení dalo nejnovější). */
  const zs = zakazkaCislo('2026 - OPR - CN - 0662');
  zs.varianty[0].data.cenik.popisy = { 'Starý návrh': 'Navrženo dávno.' };
  zs.varianty[0].popisyNavrhy = { 'Starý návrh': 'Navrženo dávno.' };
  zs.varianty[0].upraveno = '2026-01-01T00:00:00.000Z';
  await post(zakazky, 'http://x/api/zakazky', { zakazka: zs }, cObch);
  const zs2 = zakazkaCislo('2026 - OPR - CN - 0663');
  zs2.varianty[0].data.cenik.popisy = { 'Starý návrh': 'Novější text bez návrhu.' };
  zs2.varianty[0].upraveno = '2099-01-01T00:00:00.000Z';
  await post(zakazky, 'http://x/api/zakazky', { zakazka: zs2 }, cObch);
  const ns = ((await (await get(popisy, 'http://x/api/popisy?sber=1', cAdmin)).json()).nalez || {})['Starý návrh'] || [];
  test('D6: starší návrh jde napřed před novějším textem bez návrhu',
    ns.length === 2 && ns[0].navrh === true && ns[0].text === 'Navrženo dávno.' && ns[1].kdy > ns[0].kdy, ns);
  test('D6: text, který se od návrhu změnil, návrhem není',
    Array.isArray(nz['Jiný text']) && nz['Jiný text'][0].navrh === undefined, nz['Jiný text']);
}

console.log('\n===== AUDIT B13: RAZÍTKA PŘI ZALOŽENÍ =====\n');
{
  const cizi = zakazkaCislo('2026 - OPR - CN - 0970');
  cizi.autor = UCTY['Vedoucí'].email;
  await post(zakazky, 'http://x/api/zakazky', { zakazka: cizi }, cObch);
  const ul = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0970.json', cAdmin)).json()).zakazka;
  test('B13: obchodník nemůže založit zakázku „za" vedoucího — autor je z relace',
    ul.autor === UCTY['Obchodník'].email, ul.autor);
  const obnova = zakazkaCislo('2026 - OPR - CN - 0971');
  obnova.autor = UCTY['Vedoucí'].email;
  await post(zakazky, 'http://x/api/zakazky', { zakazka: obnova }, cAdmin);
  const ul2 = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0971.json', cAdmin)).json()).zakazka;
  test('B13: administrátor smí při obnově ponechat cizího autora', ul2.autor === UCTY['Vedoucí'].email, ul2.autor);
  const zam2 = zakazkaCislo('2026 - OPR - CN - 0972');
  zamkniJakoAplikace(zam2, zam2.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Podvržený Odesílatel' });
  await post(zakazky, 'http://x/api/zakazky', { zakazka: zam2 }, cObch);
  const ul3 = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0972.json', cAdmin)).json()).zakazka;
  test('B13: razítko nového zámku píše server z relace',
    ul3.varianty[0].zamek.kdo !== 'Podvržený Odesílatel' && ul3.varianty[0].zamek.kdo.includes(UCTY['Obchodník'].email),
    ul3.varianty[0].zamek.kdo);
  test('B13: existující zámek se při dalším uložení nepřepisuje',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: ul3 }, cAdmin)).status === 200
    && (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0972.json', cAdmin)).json())
         .zakazka.varianty[0].zamek.kdo === ul3.varianty[0].zamek.kdo);
}

/* ============================================================
 * BEZPEČNOSTNÍ AUDIT 22. 8. 2026 — 3. dávka: B10, B14, B15, B16, B17
 * ============================================================ */

console.log('\n===== AUDIT B10: RAZÍTKO VERZE =====\n');
{
  const z = zakazkaCislo('2026 - OPR - CN - 0980');
  const prvni = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: '' }, cObch)).json();
  test('B10: nová zakázka s prázdným razítkem projde', prvni.ok === true && !!prvni.razitko, JSON.stringify(prvni));
  const cizi = zakazkaCislo('2026 - OPR - CN - 0980');
  const kol = await post(zakazky, 'http://x/api/zakazky', { zakazka: cizi, ocekavaneRazitko: '' }, UCTY['Vedoucí'].cookie);
  test('B10: stejné číslo bez razítka (cizí zakázka) → 409 s příznakem kolize',
    kol.status === 409 && (await kol.clone().json()).kolize === true, kol.status);
  const nactena = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0980.json', cObch)).json()).zakazka;
  const ok2 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: nactena, ocekavaneRazitko: prvni.razitko }, cObch)).json();
  test('B10: uložení se správným razítkem projde a vrátí nové', ok2.ok === true && ok2.razitko !== prvni.razitko);
  const stare = await post(zakazky, 'http://x/api/zakazky', { zakazka: nactena, ocekavaneRazitko: prvni.razitko }, cObch);
  test('B10: uložení se zastaralým razítkem (kolega mezitím uložil) → 409', stare.status === 409);
  test('B10: vědomé přepsání (prepsat:true) projde',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: nactena, ocekavaneRazitko: prvni.razitko, prepsat: true }, cObch)).status === 200);
  test('B10: starší klient bez pole ocekavaneRazitko se nezastaví',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: nactena }, cObch)).status === 200);
}
{
  /* P7 (K16-N87, 25. 9. 2026): kolize verzí jmenuje, KDO zakázku mezitím
   * uložil — jménem z účtu, ne e-mailem. Týž účet (jiné okno, jiná
   * záložka) se pozná zvlášť. */
  const cVed = UCTY['Vedoucí'].cookie;
  const nova = await (await post(zakazky, 'http://x/api/zakazky',
    { zakazka: zakazkaCislo('2026 - OPR - CN - 0981'), ocekavaneRazitko: '' }, cObch)).json();
  const soubor = 'http://x/api/zakazky?soubor=2026-OPR-CN-0981.json';
  const zVed = (await (await get(zakazky, soubor, cVed)).json()).zakazka;
  zVed.nazevAkce = 'Změna od vedoucího';
  const ulozVed = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zVed, ocekavaneRazitko: nova.razitko }, cVed)).json();
  test('K16-N87: příprava — vedoucí uložil novější verzi', ulozVed.ok === true, JSON.stringify(ulozVed));
  const zObch = (await (await get(zakazky, soubor, cObch)).json()).zakazka;
  test('K16-N87: server si ke „kdo naposledy uložil" píše jméno z relace',
    zObch.upravilJmeno === 'Matice Vedoucí', zObch.upravilJmeno);
  const kol = await post(zakazky, 'http://x/api/zakazky', { zakazka: zObch, ocekavaneRazitko: nova.razitko }, cObch);
  const k = await kol.json();
  test('K16-N87: kolize jmenuje kolegu jménem, e-mail nese zvlášť',
    kol.status === 409 && k.kdo === 'Matice Vedoucí' && k.kdoEmail === UCTY['Vedoucí'].email && k.kdoVy === false, JSON.stringify(k));
  test('K16-N87: a hláška serveru mluví jménem, ne e-mailem',
    /Matice Vedoucí/.test(k.chyba) && !/@/.test(k.chyba), k.chyba);
  /* Týž účet ve dvou oknech. */
  const ted = (await (await get(zakazky, soubor, cObch)).json()).zakazka;
  const okno1 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: ted, ocekavaneRazitko: ulozVed.razitko }, cObch)).json();
  const k2 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: ted, ocekavaneRazitko: ulozVed.razitko }, cObch)).json();
  test('K16-N87: kolize s vlastním jiným oknem se pozná (kdoVy)',
    okno1.ok === true && k2.kolize === true && k2.kdoVy === true && k2.kdo === 'Matice Obchodník', JSON.stringify(k2));
  /* Starší zakázka bez `upravilJmeno` (uložená před opravou): jméno se dohledá
   * v účtech. Simulace: jméno z uložené verze se smaže přímo v úložišti. */
  const s = await uloziste('zakazky');
  const surova = await s.cti('z/2026-OPR-CN-0981.json');
  delete surova.upravilJmeno; await s.zapis('z/2026-OPR-CN-0981.json', surova);
  const k3 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: ted, ocekavaneRazitko: ulozVed.razitko }, cVed)).json();
  test('K16-N87: u starší zakázky bez jména se jméno dohledá v účtech',
    k3.kolize === true && k3.kdo === 'Matice Obchodník' && k3.kdoVy === false, JSON.stringify(k3));
  /* Jméno do razítka píše server z relace — klient ho nepodvrhne. */
  const podvrh = (await (await get(zakazky, soubor, cObch)).json()).zakazka;
  podvrh.upravilJmeno = 'Podvržené Jméno';
  await post(zakazky, 'http://x/api/zakazky', { zakazka: podvrh }, cObch);
  test('K16-N87: jméno „kdo naposledy uložil" nejde podvrhnout z klienta',
    (await (await get(zakazky, soubor, cObch)).json()).zakazka.upravilJmeno === 'Matice Obchodník');
  /* Stejné číslo, cizí zakázka (bez razítka): autor jménem. */
  const cizi = await (await post(zakazky, 'http://x/api/zakazky',
    { zakazka: zakazkaCislo('2026 - OPR - CN - 0981'), ocekavaneRazitko: '' }, cVed)).json();
  test('K16-N87: „stejné číslo už používá…" jmenuje autora jménem',
    cizi.kolize === true && /Matice Obchodník/.test(cizi.chyba) && !/@/.test(cizi.chyba), cizi.chyba);
}

console.log('\n===== AUDIT B14: VELIKOST ZAKÁZKY =====\n');
{
  const obr = zakazkaCislo('2026 - OPR - CN - 0981');
  obr.prilohy = [{ id: 'pr1', nazev: 'a', data: 'A'.repeat(4 * 1024 * 1024 + 10) }];
  const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: obr }, cObch);
  test('B14: zakázka nad 4 MB se odmítne (413)', r.status === 413, r.status);
  /* K4-N18 (O9): hláška řekne, z čeho se velikost skládá, a poradí podle
   * největší části. Pojistka: před opravou jen „Zmenšete přílohy." (2 FAIL). */
  const rj = await r.json();
  test('K4-N18: přílohy přes strop → rozpis velikosti a rada zmenšit přílohy',
    /přílohy a fotky \d+ kB/.test(rj.chyba) && /strop 4096 kB/.test(rj.chyba) && /Zmenšete nebo odeberte přílohy/.test(rj.chyba), rj.chyba);
  const zamc = zakazkaCislo('2026 - OPR - CN - 0982');
  const v0 = zamc.varianty[0];
  zamc.varianty = Array.from({ length: 9 }, (_, i) => { const v = JSON.parse(JSON.stringify(v0)); v.id = 'v' + i;
    v.zamek = { zamceno: true, kdy: '2026-10-20T10:00:00Z', vysledek: { text: 'B'.repeat(200 * 1024) } };
    v.data.kryci = Object.assign({}, v.data.kryci, { zmrazenoPodminky: { vety: { text: 'P'.repeat(300 * 1024) } } }); return v; });
  const r2 = await post(zakazky, 'http://x/api/zakazky', { zakazka: zamc }, cObch);
  const r2j = await r2.json();
  test('K4-N18: mnoho zamčených variant se snímky podmínek → 413 s počtem odeslaných variant a radou založit novou zakázku',
    r2.status === 413 && /zmrazené údaje 9 odeslaných variant \d+ kB/.test(r2j.chyba) && /novou zakázku/.test(r2j.chyba)
    && !/Zmenšete nebo odeberte přílohy/.test(r2j.chyba), [r2.status, r2j.chyba]);
  const hl = await zakazky(new Request('http://x/api/zakazky', { method: 'POST', headers: { cookie: cObch, 'content-length': String(9 * 1024 * 1024) }, body: '{}' }));
  test('K4-N18: hlášená délka nad dvojnásobek stropu → 413 bez čtení těla', hl.status === 413 && /strop 4096 kB/.test((await hl.json()).chyba));
  const dlouhe = zakazkaCislo('2026 - OPR - CN - ' + '9'.repeat(70));
  test('B14: číslo nabídky nad 60 znaků se odmítne (400)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: dlouhe }, cObch)).status === 400);
}

console.log('\n===== AUDIT L27: NEPLATNÝ STAV PIPEDRIVE =====\n');
{
  /* Od B80 čte seznam jen role s právem crm.pipedrive; administrátor ho má
   * vždy, ať výsledek nezávisí na matici, kterou sada jinde mění. */
  const spatny = await get(pdDealy, 'http://x/api/pd/dealy?stav=cokoli', cAdmin);
  test('L27: neplatný stav vrátí 400 (i bez napojení na Pipedrive)', spatny.status === 400, spatny.status);
  const platny = await get(pdDealy, 'http://x/api/pd/dealy?stav=won', cAdmin);
  test('L27: platný stav projde (bez napojení nastaveno:false)', platny.status === 200, platny.status);
}

console.log('\n===== AUDIT L29: AUTOR KARTY ZÁKAZNÍKA =====\n');
{
  await post(zakazniciFn, 'http://x/api/zakaznici',
    { zakaznik: { nazev: 'L29 s.r.o.', ico: '27074358', autor: 'kolega@example.com' } }, cObch);
  const list = await (await get(zakazniciFn, 'http://x/api/zakaznici', cAdmin)).json();
  const k = (list.zakaznici || []).find(z => z.ico === '27074358');
  test('L29: autor nové karty je z relace, ne z těla požadavku',
    !!k && k.autor === UCTY['Obchodník'].email, k && k.autor);
  /* B234 (dávka BZ, J. V. 21. 11. 2026): cizí kartu mění jen autor a administrátor;
   * jiná role (i Vedoucí) ji nepřepíše — úprava se uloží jako návrh změny. */
  const klic = '27074358';
  const zmen = async (c, ucet) => (await post(zakazniciFn, 'http://x/api/zakaznici',
    { zakaznik: Object.assign({}, k, { ucet }) }, c)).json();
  const cti = async () => (await (await get(zakazniciFn, 'http://x/api/zakaznici?klic=' + klic, cAdmin)).json()).zakaznik;
  const rv = await zmen(UCTY['Vedoucí'].cookie, '1-VEDOUCI/0100');
  test('B234: Vedoucí cizí kartu nepřepíše — návrh změny', rv.ok && rv.navrh === true && (await cti()).ucet !== '1-VEDOUCI/0100', JSON.stringify(rv).slice(0, 160));
  const ro = await zmen(UCTY['Obchodník'].cookie, '2-AUTOR/0100');
  test('B234: autor (Obchodník) svou kartu změní', ro.ok && !ro.navrh && (await cti()).ucet === '2-AUTOR/0100', JSON.stringify(ro).slice(0, 160));
  const ra = await zmen(cAdmin, '3-SPRAVCE/0100');
  test('B234: Administrátor cizí kartu změní', ra.ok && !ra.navrh && (await cti()).ucet === '3-SPRAVCE/0100', JSON.stringify(ra).slice(0, 160));
  const nv = (await cti()).navrhy || [];
  const rp = await (await post(zakazniciFn, 'http://x/api/zakaznici', { akce: 'navrhPrijmout', klic, id: (nv[0] || {}).id }, UCTY['Vedoucí'].cookie)).json();
  test('B234: návrh nepřevezme ten, kdo kartu nesmí měnit', rp.ok === false, JSON.stringify(rp));
}

console.log('\n===== AUDIT B77: CITLIVÉ AKCE SPRÁVCE S VLASTNÍM HESLEM =====\n');
/* Rozhodnutí J. V. 13. 10. 2026 („Ano"). Kdo má cookie správce, nesmí bez
 * jeho hesla založit správce, povýšit účet na správce ani resetovat cizí
 * heslo. Brzda je táž jako u 'mojeheslo' (#92: správné heslo projde vždy).
 * Před opravou: všechny „bez hesla" a „špatné heslo" řádky vracely 200. */
{
  const EM = 'b77.spravce@example.com', HS = 'B77Spravce.Heslo1';
  const zal = await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'zaloz', email: EM, jmeno: 'B77 správce', role: 'Administrátor', heslo: HS, hesloSpravce: HESLO_ADMIN }, cAdmin);
  test('B77: správce se založí s heslem zakládajícího (200)', zal.status === 200, zal.status);
  const cS = await prihlas(EM, HS);
  const akce = (telo) => post(uzivatele, 'http://x/api/uzivatele', telo, cS);
  const ucty = globalThis.__TEST_ULOZISTE('uzivatele');

  /* (a) založení účtu s rolí Administrátor */
  const aBez = await akce({ akce: 'zaloz', email: 'b77.novy@example.com', jmeno: 'x', role: 'Administrátor', heslo: 'NovyHeslo123' });
  const aBezT = await aBez.json();
  test('B77 (a): založení správce bez hesla správce → 401 s kódem hesloSpravce',
    aBez.status === 401 && aBezT.kod === 'hesloSpravce', aBez.status + ' ' + JSON.stringify(aBezT));
  const aSpatne = await akce({ akce: 'zaloz', email: 'b77.novy@example.com', jmeno: 'x', role: 'Administrátor', heslo: 'NovyHeslo123', hesloSpravce: 'Urcite.Spatne1' });
  test('B77 (a): se špatným heslem → 401', aSpatne.status === 401, aSpatne.status);
  test('B77 (a): účet po odmítnutí nevznikl', !(await ucty.cti('b77.novy@example.com')));
  test('B77 (a): odmítnutí heslem správce neodhlásí (relace platí)', (await get(ja, 'http://x/api/ja', cS)).status === 200);
  const aOk = await akce({ akce: 'zaloz', email: 'b77.novy@example.com', jmeno: 'x', role: 'Administrátor', heslo: 'NovyHeslo123', hesloSpravce: HS });
  test('B77 (a): se správným heslem → 200 a účet je správce', aOk.status === 200
    && ((await ucty.cti('b77.novy@example.com')) || {}).role === 'Administrátor', aOk.status);
  const aObch = await akce({ akce: 'zaloz', email: 'b77.obch@example.com', jmeno: 'x', role: 'Obchodník', heslo: 'NovyHeslo123' });
  test('B77 (a): obchodníka správce založí i bez hesla (200)', aObch.status === 200, aObch.status);

  /* (b) změna role na Administrátora */
  const bBez = await akce({ akce: 'role', email: 'b77.obch@example.com', role: 'Administrátor' });
  test('B77 (b): povýšení na správce bez hesla → 401', bBez.status === 401, bBez.status);
  const bSpatne = await akce({ akce: 'role', email: 'b77.obch@example.com', role: 'Administrátor', hesloSpravce: 'Urcite.Spatne1' });
  test('B77 (b): se špatným heslem → 401 a role zůstala', bSpatne.status === 401
    && ((await ucty.cti('b77.obch@example.com')) || {}).role === 'Obchodník', bSpatne.status);
  const bVed = await akce({ akce: 'role', email: 'b77.obch@example.com', role: 'Vedoucí' });
  test('B77 (b): role pod správcem jde bez hesla (200)', bVed.status === 200, bVed.status);
  const bOk = await akce({ akce: 'role', email: 'b77.obch@example.com', role: 'Administrátor', hesloSpravce: HS });
  test('B77 (b): se správným heslem → 200 a účet je správce', bOk.status === 200
    && ((await ucty.cti('b77.obch@example.com')) || {}).role === 'Administrátor', bOk.status);
  const bZnovu = await akce({ akce: 'role', email: 'b77.obch@example.com', role: 'Administrátor' });
  test('B77 (b): správce zůstává správcem i bez hesla (nic se nezvyšuje, 200)', bZnovu.status === 200, bZnovu.status);
  /* Od SEC-I7 (#517, J. V. 26. 10. 2026) chce snížení role SPRÁVCE heslo. */
  const bDoluBez = await akce({ akce: 'role', email: 'b77.obch@example.com', role: 'Obchodník' });
  test('SEC-I7: snížení role jiného správce bez hesla → 401', bDoluBez.status === 401, bDoluBez.status);
  const bDolu = await akce({ akce: 'role', email: 'b77.obch@example.com', role: 'Obchodník', hesloSpravce: HS });
  test('B77 (b): snížení role s heslem správce projde (200)', bDolu.status === 200, bDolu.status);

  /* (c) reset cizího hesla */
  const cBez = await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo7' });
  test('B77 (c): reset cizího hesla bez hesla správce → 401', cBez.status === 401, cBez.status);
  const cSpatne = await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo7', hesloSpravce: 'Urcite.Spatne1' });
  test('B77 (c): se špatným heslem → 401', cSpatne.status === 401, cSpatne.status);
  test('B77 (c): heslo kolegy se nezměnilo', (await post(prihlaseni, 'http://x/api/prihlaseni',
    { email: 'b77.obch@example.com', heslo: 'NovyHeslo123' })).status === 200);
  const cOk = await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo7', hesloSpravce: HS });
  test('B77 (c): se správným heslem → 200 a nové heslo platí', cOk.status === 200
    && (await post(prihlaseni, 'http://x/api/prihlaseni', { email: 'b77.obch@example.com', heslo: 'PrevzateHeslo7' })).status === 200, cOk.status);
  /* reset JINÉHO správce — přesně ten případ ze zadání */
  const cSpr = await akce({ akce: 'heslo', email: 'b77.novy@example.com', heslo: 'PrevzateHeslo8' });
  test('B77 (c): reset jiného správce bez hesla → 401', cSpr.status === 401, cSpr.status);

  /* Brzda (#92): POKUSY_MAX špatných → 401, další → 429; správné projde
   * i nad limitem a počítadlo vynuluje. */
  await pokusyReset(EM);
  const stavyB = [];
  for (let i = 0; i < POKUSY_MAX; i++)
    stavyB.push((await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo9', hesloSpravce: 'Spatne.' + i })).status);
  test('B77 brzda: prvních ' + POKUSY_MAX + ' špatných hesel → 401', stavyB.every(x => x === 401), stavyB.join(','));
  const nad = await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo9', hesloSpravce: 'Spatne.nad' });
  test('B77 brzda: nad limitem → 429', nad.status === 429, nad.status);
  const nadOk = await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo9', hesloSpravce: HS });
  test('B77 brzda: správné heslo projde i nad limitem (#92)', nadOk.status === 200, nadOk.status);
  const poUspechu = await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo9', hesloSpravce: 'Spatne.po' });
  test('B77 brzda: úspěch počítadlo vynuluje (další špatné je zase 401)', poUspechu.status === 401, poUspechu.status);
  /* Chybějící pole se nepočítá jako pokus — nic se nehádá. */
  await pokusyReset(EM);
  for (let i = 0; i <= POKUSY_MAX + 1; i++) await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo9' });
  const poBez = await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo9', hesloSpravce: 'Spatne.x' });
  test('B77 brzda: požadavky bez pole hesla limit nevyčerpají', poBez.status === 401, poBez.status);
  await pokusyReset(EM);
  /* Limit ADRESY (B75) jako u 'mojeheslo': z adresy, odkud přišlo přes
   * POKUSY_IP_MAX špatných hesel, se 429 vrací hned — i správnému heslu
   * (není to zámek účtu, majitel to zkusí odjinud). */
  const zIp = (heslo) => uzivatele(new Request('http://x/api/uzivatele', { method: 'POST',
    headers: { cookie: cS, 'x-nf-client-connection-ip': '198.51.100.77' },
    body: JSON.stringify({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo9', hesloSpravce: heslo }) }));
  for (let i = 0; i < POKUSY_IP_MAX; i++) { await zIp('Spatne.ip' + i); await pokusyReset(EM); }
  const ipNad = await zIp(HS);
  test('B77 brzda: nad limitem adresy → 429 i se správným heslem', ipNad.status === 429, ipNad.status);
  await pokusyReset(EM);
  await (await uloziste('pokusy')).zapis('ip:198.51.100.77', { n: 0, posledni: 0 });
}

console.log('\n===== AUDIT B15: SEBEUZAMČENÍ A ARCHIV =====\n');
{
  const cA = UCTY['Administrátor'].cookie, eA = UCTY['Administrátor'].email;
  test('B15: správce si nesníží vlastní roli',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'role', email: eA, role: 'Obchodník' }, cA)).status === 400);
  test('B15: správce si nevypne vlastní účet',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'aktivni', email: eA, aktivni: false }, cA)).status === 400);
  /* B74 (hloubkový test 24. 9. 2026): pojistky hlídaly `=== false`, zápis
   * bral `!!aktivni` — nula nebo prázdný řetězec účet vypnuly. */
  for (const hod of [0, '', null, 'false']) {
    test('B74: aktivni=' + JSON.stringify(hod) + ' vlastního účtu → 400',
      (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'aktivni', email: eA, aktivni: hod }, cA)).status === 400);
    test('B74: aktivni=' + JSON.stringify(hod) + ' hlavního účtu → 400',
      (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'aktivni', email: ADMIN_EMAIL, aktivni: hod }, cA)).status === 400);
  }
  test('B74: archiv=1 → 400 (jen true/false)',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'archiv', email: 'terc@example.com', archiv: 1 }, cAdmin)).status === 400);
  test('B74: hlavní účet se po pokusech pořád přihlásí', (await get(ja, 'http://x/api/ja', cAdmin)).status === 200);
  test('B15: správce je po obou pokusech pořád správce', (await get(ja, 'http://x/api/ja', cA)).status === 200);
  await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'archiv@example.com', jmeno: 'Archiv', role: 'Obchodník', heslo: 'ArchivHeslo1' }, cAdmin);
  await post(uzivatele, 'http://x/api/uzivatele', { akce: 'archiv', email: 'archiv@example.com', archiv: true }, cAdmin);
  test('B15: archivovaný účet nejde zapnout bez zrušení archivu',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'aktivni', email: 'archiv@example.com', aktivni: true }, cAdmin)).status === 400);
  const pokus = await post(prihlaseni, 'http://x/api/prihlaseni', { email: 'archiv@example.com', heslo: 'ArchivHeslo1' });
  test('B15: archivovaný účet se nepřihlásí', pokus.status === 401);
  /* L31 (23. 8. 2026): vlastní účet si správce nearchivuje (archiv = vypnutí). */
  test('L31: správce si nearchivuje vlastní účet',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'archiv', email: eA, archiv: true }, cA)).status === 400);
  test('L31: správce po pokusu dál funguje', (await get(ja, 'http://x/api/ja', cA)).status === 200);
}

console.log('\n===== AUDIT B16: DÉLKY A TVAR =====\n');
{
  test('B16: e-mail bez @ se při založení odmítne',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'bez-zavinace', jmeno: 'x', role: 'Obchodník', heslo: 'HesloHeslo1' }, cAdmin)).status === 400);
  test('B16: e-mail s mezerou/lomítkem se odmítne',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'a b/c@example.com', jmeno: 'x', role: 'Obchodník', heslo: 'HesloHeslo1' }, cAdmin)).status === 400);
  test('B16: heslo nad 200 znaků se odmítne',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'dlouhe@example.com', jmeno: 'x', role: 'Obchodník', heslo: 'H'.repeat(201) }, cAdmin)).status === 400);
  const p = await post(prihlaseni, 'http://x/api/prihlaseni', { email: 'x'.repeat(300) + '@example.com', heslo: 'abc12345' });
  test('B16: přihlášení s obřím e-mailem vrátí obyčejné 401 (nic nezakládá)', p.status === 401);
  const sPokusy = await uloziste('pokusy');
  test('B16: obří e-mail nezaložil klíč v počítadle pokusů',
    !(await sPokusy.seznam()).some(k => k.length > 260));
  /* Obří HESLO u platného e-mailu (29. 9. 2026): strop délky ho odmítne dřív,
   * než se pokus započítá — počítadlo e-mailu nevznikne. Od B97 obří e-mail
   * nezaloží počítadlo ani bez stropu (neplatný tvar), takže jen tahle
   * kontrola pozná, že zmizel strop délky (mutace „B16: délky bez stropu"). */
  const ph = await post(prihlaseni, 'http://x/api/prihlaseni', { email: 'obri.heslo@example.com', heslo: 'H'.repeat(201) });
  test('B16: obří heslo vrátí 401 a nezaloží počítadlo e-mailu (strop délky je před počítáním pokusů)',
    ph.status === 401 && !(await sPokusy.seznam()).some(k => /obri\.heslo@example\.com/.test(k)));
}

console.log('\n===== AUDIT B17: PŮVOD POŽADAVKU =====\n');
{
  const cizi = await zakazky(new Request('http://x/api/zakazky', { method: 'POST',
    headers: { cookie: cObch, origin: 'https://utocnik.example', host: 'kalkulator.example',
      'content-type': 'application/json' },   // JSON: hlídá původ, ne typ těla (B159)
    body: JSON.stringify({ zakazka: zakazkaCislo('2026 - OPR - CN - 0982') }) }));
  test('B17: POST s cizím Origin se odmítne jako nepřihlášený (401)', cizi.status === 401, cizi.status);
  const vlastni = await zakazky(new Request('http://x/api/zakazky', { method: 'POST',
    headers: { cookie: cObch, origin: 'https://kalkulator.example', host: 'kalkulator.example',
      'content-type': 'application/json' },
    body: JSON.stringify({ zakazka: zakazkaCislo('2026 - OPR - CN - 0982') }) }));
  test('B17: POST s vlastním Origin projde', vlastni.status === 200, vlastni.status);
  const ctení = await zakazky(new Request('http://x/api/zakazky', {
    headers: { cookie: cObch, origin: 'https://utocnik.example', host: 'kalkulator.example' } }));
  test('B17: GET se na Origin neptá (čtení cizí stránce stejně nevydá — CORS)', ctení.status === 200);
  test('B17: odhlášení na GET vrátí 405',
    (await odhlaseni(new Request('http://x/api/odhlaseni', { headers: { cookie: cObch } }))).status === 405);

  /* B159 (audit 25, 15. 10. 2026): `Origin: null` (sandboxovaný rámec, data:
   * stránka) a tělo `text/plain` (jednoduchý požadavek bez preflightu) prošly
   * u zápisových bodů — bránilo jen SameSite=Lax. Prohlížeč posílá Origin
   * u každého POST/DELETE; aplikace posílá JSON (onlineApi). Bez Origin
   * (curl, testy) se dál nic neodmítá. */
  const H = { origin: 'https://kalkulator.example', host: 'kalkulator.example' };
  const zapis = (fn, url, hlavicky, telo, cookie) => fn(new Request(url, { method: 'POST',
    headers: { cookie, ...hlavicky }, body: JSON.stringify(telo) }));
  const profil = { akce: 'profil', telefon: '+420 000 000 159' };
  const slovnik = { hesla: {}, poznamka: 'B159' };
  const nulZ = await zapis(zakazky, 'http://x/api/zakazky', { origin: 'null', host: 'kalkulator.example',
    'content-type': 'application/json' }, { zakazka: zakazkaCislo('2026 - OPR - CN - 0982') }, cObch);
  test('B159: zakázka z Origin „null" → 401', nulZ.status === 401, nulZ.status);
  const nulP = await zapis(uzivatele, 'http://x/api/uzivatele', { origin: 'null', host: 'kalkulator.example',
    'content-type': 'application/json' }, profil, cObch);
  test('B159: profil z Origin „null" → 401', nulP.status === 401, nulP.status);
  const nulS = await zapis(slovnikFn, 'http://x/api/slovnik', { origin: 'null', host: 'kalkulator.example',
    'content-type': 'application/json' }, slovnik, cAdmin);
  test('B159: slovník z Origin „null" → 401', nulS.status === 401, nulS.status);
  const txtP = await zapis(uzivatele, 'http://x/api/uzivatele', { ...H, 'content-type': 'text/plain' }, profil, cObch);
  test('B159: profil s tělem text/plain z vlastního původu → 401', txtP.status === 401, txtP.status);
  const txtS = await zapis(slovnikFn, 'http://x/api/slovnik', { ...H, 'content-type': 'text/plain;charset=UTF-8' },
    slovnik, cAdmin);
  test('B159: slovník s tělem text/plain → 401', txtS.status === 401, txtS.status);
  const formP = await zapis(uzivatele, 'http://x/api/uzivatele',
    { ...H, 'content-type': 'application/x-www-form-urlencoded' }, profil, cObch);
  test('B159: profil s formulářovým tělem → 401', formP.status === 401, formP.status);
  const jsonP = await zapis(uzivatele, 'http://x/api/uzivatele',
    { ...H, 'content-type': 'application/json; charset=utf-8' }, profil, cObch);
  test('B159: profil s JSON z vlastního původu projde (jako onlineApi)', jsonP.status === 200, jsonP.status);
  const bezOrigin = await zapis(uzivatele, 'http://x/api/uzivatele', { 'content-type': 'text/plain' }, profil, cObch);
  test('B159: bez Origin (curl, testy) se na typ těla neptá', bezOrigin.status === 200, bezOrigin.status);
  const smazBezTela = await zakazniciFn(new Request('http://x/api/zakaznici?klic=neexistuje-b159',
    { method: 'DELETE', headers: { cookie: cObch, ...H } }));
  test('B159: DELETE bez těla z vlastního původu se neodmítne jako nepřihlášený (mazání karty zákazníka)',
    smazBezTela.status !== 401, smazBezTela.status);
  const getNul = await zakazky(new Request('http://x/api/zakazky', { headers: { cookie: cObch, origin: 'null' } }));
  test('B159: GET z Origin „null" dál projde (čtení CORS nevydá)', getNul.status === 200, getNul.status);
}

/* B78 (hloubkový test 24. 9. 2026): přihlášení relaci teprve zakládá, takže
 * ho `prihlaseny()` nechránil — cizí stránka mohla prohlížeč přihlásit do
 * účtu útočníka. */
{
  const U = UCTY['Obchodník'];
  const prihl = (hlavicky, telo) => prihlaseni(new Request('http://x/api/prihlaseni', { method: 'POST',
    headers: hlavicky, body: telo === undefined ? JSON.stringify({ email: U.email, heslo: U.heslo }) : telo }));
  const cizi = await prihl({ origin: 'https://utocnik.example', host: 'kalkulator.example', 'content-type': 'application/json' });
  test('B78: přihlášení s cizím Origin → 403 bez cookie', cizi.status === 403 && !cizi.headers.get('set-cookie'), cizi.status);
  const nul = await prihl({ origin: 'null', host: 'kalkulator.example', 'content-type': 'application/json' });
  test('B78: přihlášení z Origin „null" (sandbox) → 403', nul.status === 403, nul.status);
  const form = await prihl({ 'content-type': 'application/x-www-form-urlencoded' }, 'email=a&heslo=b');
  test('B78: formulářové tělo → 403', form.status === 403, form.status);
  const multi = await prihl({ 'content-type': 'multipart/form-data; boundary=x' }, '--x--');
  test('B78: multipart tělo → 403', multi.status === 403, multi.status);
  const vlastni = await prihl({ origin: 'https://kalkulator.example', host: 'kalkulator.example', 'content-type': 'application/json' });
  test('B78: přihlášení z vlastní adresy projde', vlastni.status === 200 && !!vlastni.headers.get('set-cookie'), vlastni.status);
  const bez = await prihl({});
  test('B78: bez Origin (curl, testy) projde', bez.status === 200, bez.status);
}

/* B82 (hloubkový test 24. 9. 2026): příloha s `javascript:` obsahem se neuloží. */
{
  const z = zakazkaCislo('2026 - OPR - CN - 0983');
  z.prilohy = [{ id: 'pr1', nazev: 'smlouva.pdf', velikost: 10, data: 'javascript:alert(document.cookie)' }];
  const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cObch);
  const t = await r.json();
  test('B82: zakázka s přílohou javascript: → 400', r.status === 400 && /nepovoleným obsahem/.test(t.chyba || ''), t);
  z.prilohy[0].data = 'data:application/pdf;base64,JVBERi0=';
  test('B82: s platnou přílohou se uloží', (await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cObch)).status === 200);
}

/* ============================================================
 * PLÁNOVANÁ FUNKCE
 * ============================================================ */

console.log('\n===== PLÁNOVANÁ NOČNÍ ZÁLOHA =====\n');

test('noční záloha nemá veřejnou cestu (nejde vyvolat z internetu)',
  !configNocni || configNocni.path === undefined, JSON.stringify(configNocni));
test('noční záloha je plánovaná (má schedule)',
  !!(configNocni && configNocni.schedule), JSON.stringify(configNocni));
const nocniVysledek = await (await zalohaNocni()).json();
test('noční záloha proběhne i bez přihlášení (spouští ji Netlify, ne uživatel)',
  nocniVysledek.ok === true, JSON.stringify(nocniVysledek));

/* ============================================================
 * ZDROJOVÁ KONTROLA: každá cesta ven má u sebe kontrolu přihlášení
 *
 * Testy výš ověřují chování. Tahle kontrola hlídá tvar kódu: kdyby někdo
 * přidal funkci a zapomněl na `vyzadujRoli` / `prihlaseny`, chytí se to i bez
 * toho, aby ji někdo doplnil do matice.
 * ============================================================ */

/* ============================================================
 * BRZDA PROTI HÁDÁNÍ HESEL A ČAS ODPOVĚDI (#92 a #93, 9. 8. 2026)
 *
 * Obě opatření mají společné to, že se dají zavést špatně a vypadat dobře.
 *
 * #92: zámek účtu po N pokusech je zbraň, kterou lze obrátit proti majiteli
 * — stačí zkoušet hesla k cizímu účtu a jeho majitel se ten den nepřihlásí.
 * Proto se tady netestuje jen „po deseti pokusech to přestane pouštět", ale
 * hlavně opak: že SPRÁVNÉ heslo projde i uprostřed útoku.
 *
 * #93: hláška je správně neurčitá, ale čas odpovědi ji prozradí. Měří se
 * proto skutečné trvání obou větví, ne jen text hlášky.
 * ============================================================ */

/* ============================================================
 * SDÍLENÝ REJSTŘÍK ŽÁDOSTÍ O SLEVU (#102 a #103, 10. 8. 2026)
 *
 * Dvě rozhodnutí z 10. 8. 2026, zapsaná sem, aby se nezměnila mlčky:
 *
 * #103 — „všichni vidí všechny zakázky, resp. kalkulace." Zapsáno doslova,
 * protože je to rozhodnutí, které se dělá tím, že se neudělá: dosud to tak
 * server dělal, ale nikde nestálo, že to tak MÁ být.
 *
 * #102 — fronta schvalování jde napříč zakázkami. Právě proto tu je celá
 * druhá půlka téhle sady: přehled napříč zakázkami je jediné místo, kde jde
 * jedním požadavkem obejít matici zobrazení. Kdyby rejstřík vozil částky,
 * uviděl by cenu i ten, komu ji administrátor v zakázce nepřidělil.
 * ============================================================ */

/* ============================================================
 * ARCHIVACE ÚČTŮ A PŘEVOD ZAKÁZEK (11. 8. 2026)
 *
 * Účet po odchodu kolegy se dosud jen vypnul a zůstal v seznamu navždy.
 * Smazat ho nejde — jeho jméno je podepsané pod odeslanými nabídkami.
 * Archiv je proto odsunutí z očí, ne mazání; a protože práce po kolegovi
 * musí mít nového hospodáře, jde k tomu převést autorství zakázek.
 * ============================================================ */

console.log('\n===== ARCHIVACE ÚČTŮ A PŘEVOD ZAKÁZEK =====\n');

await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'odchazi@example.com', jmeno: 'Odcházející',
    role: 'Obchodník', heslo: 'OdchaziHeslo1' }, cAdmin);
const cOdchazi = await prihlas('odchazi@example.com', 'OdchaziHeslo1');

/* Dvě zakázky založené odcházejícím kolegou — autor se razítkuje serverem. */
for (const c of ['2026 - OPR - CN - 0930', '2026 - OPR - CN - 0931'])
  await post(zakazky, 'http://x/api/zakazky', { zakazka: zakazkaCislo(c) }, cOdchazi);
const rejPred = await (await get(zakazky, 'http://x/api/zakazky', cAdmin)).json();
const mojeOdchazi = rejPred.rejstrik.zakazky.filter(z => z.autor === 'odchazi@example.com');
test('server zapíše autora zakázky sám', mojeOdchazi.length === 2,
  JSON.stringify(rejPred.rejstrik.zakazky.map(z => z.autor)));

/* Autor se razítkuje jen jednou. Kdyby ho přepsal každý, kdo zakázku uloží,
 * stal by se „autorem" ten, kdo si ji naposledy otevřel. */
const znovu = await (await get(zakazky,
  'http://x/api/zakazky?soubor=2026-OPR-CN-0930.json', cAdmin)).json();
await post(zakazky, 'http://x/api/zakazky', { zakazka: znovu.zakazka }, cAdmin);
const poUlozeni = await (await get(zakazky,
  'http://x/api/zakazky?soubor=2026-OPR-CN-0930.json', cAdmin)).json();
test('autor se uložením cizí rukou nepřepíše',
  poUlozeni.zakazka.autor === 'odchazi@example.com', poUlozeni.zakazka.autor);
test('kdo naposledy uložil, se ale zaznamená',
  poUlozeni.zakazka.upravil === ADMIN_EMAIL, poUlozeni.zakazka.upravil);

test('archivovat účet smí jen administrátor',
  (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'archiv', email: 'odchazi@example.com', archiv: true }, cObch)).status === 403);
const arch = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'archiv', email: 'odchazi@example.com', archiv: true }, cAdmin)).json();
test('archivace projde', arch.ok === true, JSON.stringify(arch));
test('archivovaný účet se nepřihlásí',
  (await post(prihlaseni, 'http://x/api/prihlaseni',
    { email: 'odchazi@example.com', heslo: 'OdchaziHeslo1' })).status === 401);
const seznamA = await (await get(uzivatele, 'http://x/api/uzivatele', cAdmin)).json();
const zaznamA = seznamA.uzivatele.find(x => x.email === 'odchazi@example.com');
test('seznam účtů archiv přizná', zaznamA && zaznamA.archiv === true && zaznamA.aktivni === false);
test('účet se archivací nesmazal', !!zaznamA);

/* Hlavní administrátorský účet nejde archivovat — jinak by nezůstal nikdo,
 * kdo archiv vrátí zpět. */
test('hlavní administrátorský účet nejde archivovat',
  (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'archiv', email: ADMIN_EMAIL, archiv: true }, cAdmin)).status === 400);
/* SEC-M12 (#542, security test SEC-M 28. 10. 2026): test výš volá s cookie
 * HLAVNÍHO správce, takže 400 vrátí už strážce „vlastní účet si nearchivujte"
 * a strážce hlavního účtu (uzivatele.mjs) nehlídal nikdo — mutant R-M5 prošel.
 * Tady VEDLEJŠÍ správce i se správným vlastním heslem (SEC-I7 ho pustí dál):
 * 400 a účet zůstane nearchivovaný. S mutantem R-M5: 200 a archiv true. */
{
  const vedl = UCTY['Administrátor'];
  vedl.cookie = (await prihlas(vedl.email, vedl.heslo)) || vedl.cookie;
  const r = await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'archiv', email: ADMIN_EMAIL, archiv: true, hesloSpravce: vedl.heslo }, vedl.cookie);
  const hl = JSON.parse(pamet.get('uzivatele/' + ADMIN_EMAIL) || '{}');
  test('SEC-M12: vedlejší správce hlavní účet nearchivuje ani s heslem (400)', r.status === 400, 'vrátil ' + r.status);
  test('SEC-M12: hlavní účet zůstal nearchivovaný a zapnutý', !hl.archiv && hl.aktivni !== false, hl.archiv);
}

test('převádět sám na sebe nedává smysl a neprojde',
  (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'prevod', email: 'odchazi@example.com', na: 'odchazi@example.com' }, cAdmin)).status === 400);
/* Cíl musí být ČINNÝ účet. Převod na další archivovaný by práci po kolegovi
 * ztratil podruhé — a přišlo by se na to zase až za rok. */
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'odesel.driv@example.com', jmeno: 'Odešel dřív',
    role: 'Obchodník', heslo: 'OdeselHeslo1' }, cAdmin);
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'archiv', email: 'odesel.driv@example.com', archiv: true }, cAdmin);
test('převádět na archivovaný účet nejde',
  (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'prevod', email: 'odchazi@example.com', na: 'odesel.driv@example.com' }, cAdmin)).status === 400);
test('převádět na neexistující účet nejde',
  (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'prevod', email: 'odchazi@example.com', na: 'nikdo.takovy@example.com' }, cAdmin)).status === 404);
const prev = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'prevod', email: 'odchazi@example.com', na: UCTY['Obchodník'].email }, cAdmin)).json();
test('převod ohlásí, kolik zakázek přepsal', prev.ok && prev.prevedeno === 2,
  JSON.stringify(prev));
const rejPo = await (await get(zakazky, 'http://x/api/zakazky', cAdmin)).json();
test('po převodu nemá odcházející v rejstříku žádnou zakázku',
  rejPo.rejstrik.zakazky.every(z => z.autor !== 'odchazi@example.com'));
/* „aspoň dvě" schválně: obchodník má v téhle sadě i vlastní zakázky
 * z křížové matice, takže přesné číslo by test svazovalo s cizím oddílem. */
test('a nový hospodář je má',
  rejPo.rejstrik.zakazky.filter(z => z.autor === UCTY['Obchodník'].email).length >= 2,
  rejPo.rejstrik.zakazky.filter(z => z.autor === UCTY['Obchodník'].email).length);
const zakPo = await (await get(zakazky,
  'http://x/api/zakazky?soubor=2026-OPR-CN-0931.json', cAdmin)).json();
test('autor se přepsal i v samotné zakázce, nejen v rejstříku',
  zakPo.zakazka.autor === UCTY['Obchodník'].email, zakPo.zakazka.autor);
test('převod smí jen administrátor',
  (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'prevod', email: 'odchazi@example.com', na: ADMIN_EMAIL }, cObch)).status === 403);

/* Archiv jde vzít zpět — kolega se může vrátit. */
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'archiv', email: 'odchazi@example.com', archiv: false }, cAdmin);
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'aktivni', email: 'odchazi@example.com', aktivni: true }, cAdmin);
test('vrácení z archivu účet zase pustí dovnitř',
  (await post(prihlaseni, 'http://x/api/prihlaseni',
    { email: 'odchazi@example.com', heslo: 'OdchaziHeslo1' })).status === 200);

/* ============================================================
 * MAZÁNÍ ÚČTŮ (11. 8. 2026)
 *
 * Zadání majitele: „Uživatele bych ještě potřeboval mít i možnost mazat."
 * Mazání je jediná nevratná akce nad účtem, takže se tu neověřuje jen to,
 * že se povedlo, ale hlavně čtyři věci, které se povést NESMÍ:
 *   · smaže to někdo bez role Administrátor,
 *   · zmizí hlavní administrátorský účet nebo ten, kdo zrovna maže,
 *   · zmizí účet i s prací, která pak zůstane podepsaná duchem,
 *   · účet sice zmizí ze seznamu, ale někudy jinudy pořád projde
 *     (přihlášení, stará cookie, záloha) nebo po sobě nechá podpis.
 *
 * Poslední bod je jádro věci. Úložiště klíč odstranit neumí, takže se účet
 * maže NÁHROBKEM — na jeho klíč se zapíše prázdno. Testy níž proto chodí
 * na všechny cesty, kudy se účet čte, ne jen na seznam.
 * ============================================================ */

console.log('\n===== MAZÁNÍ ÚČTŮ =====\n');

/* Nejmenší platný datový zápis PNG — obsah nikoho nezajímá, jde o to, že
 * podpis v úložišti opravdu je a po smazání účtu tam být nesmí. */
const PODPIS_PNG = 'data:image/png;base64,iVBORw0KGgo=';

await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'mazany@example.com', jmeno: 'Ke smazání',
    role: 'Vedoucí', heslo: 'MazanyHeslo1' }, cAdmin);   // vedoucí: smí sám schválit slevu do stropu (B2)
const cMazany = await prihlas('mazany@example.com', 'MazanyHeslo1');
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'podpis', email: 'mazany@example.com', obrazek: PODPIS_PNG }, cAdmin);
const podpisUloziste = await uloziste(PODPIS_ULOZISTE);
test('příprava: mazaný účet má nahraný podpis',
  !!(await podpisUloziste.cti('mazany@example.com')));

/* Dvě zakázky, a na jedné z nich RAZÍTKA: zámek odeslané nabídky a podpis
 * pod rozhodnutím o slevě. Obojí musí smazání účtu přežít beze změny —
 * říkají, kdo co tehdy udělal, a to se nepřepisuje. */
const razitkova = zakazkaCislo('2026 - OPR - CN - 0940');
/* Od 22. 8. 2026 (B2) rozhodnutí ověřuje server: razítko schvalovatele si
 * napíše sám z relace. Proto tu účet je vedoucí a sleva je pod jeho stropem. */
razitkova.varianty[0].data.sleva = { procenta: 6, role: 'Vedoucí',
  stav: 'schváleno', schvalenoProc: 6, schvalil: 'mazany@example.com',
  schvalilKdy: new Date().toISOString(), poznamka: '' };
zamkniJakoAplikace(razitkova, razitkova.varianty[0],
  { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'mazany@example.com' });
await post(zakazky, 'http://x/api/zakazky', { zakazka: razitkova }, cMazany);
await post(zakazky, 'http://x/api/zakazky',
  { zakazka: zakazkaCislo('2026 - OPR - CN - 0941') }, cMazany);

test('smazat účet smí jen administrátor',
  (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'smaz', email: 'mazany@example.com' }, cObch)).status === 403);
test('a nepomůže ani role vedoucího',
  (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'smaz', email: 'mazany@example.com' }, UCTY['Vedoucí'].cookie)).status === 403);

/* Hlavní účet a vlastní účet — dvě pojistky proti omylu správce, ne proti
 * útočníkovi. Obě končí tím, že by v aplikaci nezbyl nikdo, kdo ji spravuje. */
/* Maže DRUHÝ administrátor, ne hlavní účet sám sebe. Kdyby se hlavní účet
 * rušil vlastní rukou, zastavila by ho už zábrana „sám sebe smazat nelze"
 * a o pojistce na ADMIN_EMAIL by test neřekl vůbec nic. (Přišlo se na to
 * mutačním testem: vypnutá pojistka na hlavním účtu prošla zeleně.) */
const smazHlavniho = await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'smaz', email: ADMIN_EMAIL }, UCTY['Administrátor'].cookie);
test('hlavní administrátorský účet nejde smazat ani jinému administrátorovi',
  smazHlavniho.status === 400, smazHlavniho.status);
test('a odmítnutí vysvětlí proč, ne jen „nelze"',
  /dveře|zamkl/i.test((await smazHlavniho.json()).chyba || ''));
test('hlavní administrátor po pokusu o smazání dál funguje',
  (await get(zaloha, 'http://x/api/zaloha', cAdmin)).status === 200);

const smazSebe = await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'smaz', email: UCTY['Administrátor'].email }, UCTY['Administrátor'].cookie);
test('sám sebe smazat nejde', smazSebe.status === 400);
test('a správce, který to zkusil, pracuje dál',
  (await get(ja, 'http://x/api/ja', UCTY['Administrátor'].cookie)).status === 200);

test('smazat neexistující účet vrátí 404, ne tichý souhlas',
  (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'smaz', email: 'nikdo.takovy@example.com' }, cAdmin)).status === 404);

/* Účet s prací na sobě se nesmaže rovnou — jinak by zakázky zůstaly
 * podepsané e-mailem, který už neexistuje. */
const odmitnuto = await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'smaz', email: 'mazany@example.com' }, cAdmin);
const odmitnutoT = await odmitnuto.json();
test('účet se zakázkami se bez převodu nesmaže', odmitnuto.status === 409,
  odmitnuto.status);
test('odmítnutí řekne, kolik zakázek na účtu visí',
  odmitnutoT.zakazek === 2 && /2 zakázky/.test(odmitnutoT.chyba || ''),
  JSON.stringify(odmitnutoT));
test('odmítnutí poradí, že se má nejdřív převést',
  /převe/i.test(odmitnutoT.chyba || ''), odmitnutoT.chyba);
test('a odmítnutý účet se opravdu nesmazal — pořád se jím jde přihlásit',
  (await post(prihlaseni, 'http://x/api/prihlaseni',
    { email: 'mazany@example.com', heslo: 'MazanyHeslo1' })).status === 200);

const prevodPredSmazanim = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'prevod', email: 'mazany@example.com', na: UCTY['Vedoucí'].email }, cAdmin)).json();
test('převod před smazáním přepíše obě zakázky',
  prevodPredSmazanim.ok === true && prevodPredSmazanim.prevedeno === 2,
  JSON.stringify(prevodPredSmazanim));

const smazano = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'smaz', email: 'mazany@example.com' }, cAdmin)).json();
test('po převodu už smazání projde',
  smazano.ok === true && smazano.smazano === true, JSON.stringify(smazano));

/* --- a teď všechny cesty, kudy se účet čte --- */

test('smazaný účet se nepřihlásí',
  (await post(prihlaseni, 'http://x/api/prihlaseni',
    { email: 'mazany@example.com', heslo: 'MazanyHeslo1' })).status === 401);
const seznamPoSmazani = await (await get(uzivatele, 'http://x/api/uzivatele', cAdmin)).json();
test('smazaný účet není v seznamu účtů',
  seznamPoSmazani.uzivatele.every(x => x.email !== 'mazany@example.com'),
  seznamPoSmazani.uzivatele.map(x => x.email).join(','));
test('v seznamu nezůstal ani prázdný řádek po náhrobku',
  seznamPoSmazani.uzivatele.every(x => !!x.email && !x.smazano));

/* Relace žije 12 hodin, účet ne. Cookie cMazany byla vydaná PŘED smazáním —
 * kdyby s ní šlo dál pracovat, znamenalo by smazání účtu půl dne nic. */
test('smazaný účet neprojde ani s cookie vydanou před smazáním (/api/ja)',
  (await get(ja, 'http://x/api/ja', cMazany)).status === 401);
test('smazaný účet neprojde ani na zakázky',
  (await get(zakazky, 'http://x/api/zakazky', cMazany)).status === 401);
test('smazaný účet neuloží zakázku',
  (await post(zakazky, 'http://x/api/zakazky',
    { zakazka: zakazkaCislo('2026 - OPR - CN - 0949') }, cMazany)).status === 401);

test('podpis se smazal spolu s účtem (nezůstal v úložišti podpisů)',
  !(await podpisUloziste.cti('mazany@example.com')),
  JSON.stringify(await podpisUloziste.cti('mazany@example.com')).slice(0, 80));

/* Záloha čte úložiště účtů po klíčích. Kdyby si s náhrobkem neporadila,
 * vrátila by se smazaný účet do databáze při první obnově ze zálohy. */
const zalohaPoSmazani = await (await get(zaloha, 'http://x/api/zaloha', cAdmin)).json();
test('smazaný účet neveze ani záloha ke stažení',
  zalohaPoSmazani.zaloha.uzivatele.every(x => x && x.email !== 'mazany@example.com'),
  zalohaPoSmazani.zaloha.uzivatele.map(x => x && x.email).join(','));
test('a v seznamu účtů zálohy nezůstal prázdný záznam',
  zalohaPoSmazani.zaloha.uzivatele.every(x => x && !!x.email));

/* Náhrobek: úložiště klíč odstranit neumí, takže klíč zůstane — ale čte se
 * jako prázdno. Kdyby na něm zůstal jakýkoli obsah, choval by se někde
 * v aplikaci jako účet. */
const uctyUloziste = await uloziste('uzivatele');
test('klíč smazaného účtu v úložišti zůstal (mazat klíče API neumí)',
  (await uctyUloziste.seznam()).includes('mazany@example.com'));
test('ale čte se jako neexistující účet (náhrobek je prázdný)',
  (await uctyUloziste.cti('mazany@example.com')) == null,
  JSON.stringify(await uctyUloziste.cti('mazany@example.com')));
const kniha = await (await uloziste('smazani')).cti('mazany@example.com');
test('v knize smazaných účtů je zapsáno kdo a kdy',
  !!kniha && kniha.smazano === true && kniha.kdo === ADMIN_EMAIL && !!kniha.kdy,
  JSON.stringify(kniha));

/* Razítka pod odeslanými nabídkami a podpisy pod rozhodnutími o slevách se
 * NEPŘEPISUJÍ. Autor („kdo to má dnes na starost") se převodem změnil,
 * razítko („kdo to tehdy udělal") zůstalo. */
const razitkaPo = await (await get(zakazky,
  'http://x/api/zakazky?soubor=2026-OPR-CN-0940.json', cAdmin)).json();
test('zámek odeslané nabídky nese pořád jméno toho, kdo ji tehdy odeslal',
  razitkaPo.zakazka.varianty[0].zamek.kdo.includes('mazany@example.com'),   // od B13 razítko ze serveru
  JSON.stringify(razitkaPo.zakazka.varianty[0].zamek));
test('podpis pod rozhodnutím o slevě zůstal taky beze změny',
  razitkaPo.zakazka.varianty[0].data.sleva.schvalilEmail === 'mazany@example.com'
  && /Ke smazání/.test(razitkaPo.zakazka.varianty[0].data.sleva.schvalil),
  JSON.stringify(razitkaPo.zakazka.varianty[0].data.sleva));
test('autor zakázky je ale nový hospodář, ne smazaný účet',
  razitkaPo.zakazka.autor === UCTY['Vedoucí'].email, razitkaPo.zakazka.autor);

/* E-mail se po smazání dá použít znovu — a nový člověk NESMÍ zdědit
 * podpis po tom předchozím. */
const znovuZalozen = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'mazany@example.com', jmeno: 'Někdo jiný',
    role: 'Obchodník', heslo: 'ZnovuHeslo1' }, cAdmin)).json();
test('smazaný e-mail jde použít pro nový účet', znovuZalozen.ok === true,
  JSON.stringify(znovuZalozen));
const znovuPrihlasen = await (await post(prihlaseni, 'http://x/api/prihlaseni',
  { email: 'mazany@example.com', heslo: 'ZnovuHeslo1' })).json();
test('nový účet se stejným e-mailem nedostane podpis po předchůdci',
  znovuPrihlasen.ok === true && !znovuPrihlasen.podpis,
  String(znovuPrihlasen.podpis || '').slice(0, 40));

/* --- přebití přepínačem: smazat i se zakázkami --- */

await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'mazany2@example.com', jmeno: 'Ke smazání i s prací',
    role: 'Obchodník', heslo: 'Mazany2Heslo1' }, cAdmin);
const cMazany2 = await prihlas('mazany2@example.com', 'Mazany2Heslo1');
await post(zakazky, 'http://x/api/zakazky',
  { zakazka: zakazkaCislo('2026 - OPR - CN - 0942') }, cMazany2);

test('i tady platí, že se účet se zakázkami bez převodu nesmaže',
  (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'smaz', email: 'mazany2@example.com' }, cAdmin)).status === 409);
const smazSeZakazkami = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'smaz', email: 'mazany2@example.com', i_se_zakazkami: true }, cAdmin)).json();
test('přepínač „i se zakázkami" smazání povolí a řekne, kolik jich odepsal',
  smazSeZakazkami.ok === true && smazSeZakazkami.odepsano === 1,
  JSON.stringify(smazSeZakazkami));
const zakBezAutora = await (await get(zakazky,
  'http://x/api/zakazky?soubor=2026-OPR-CN-0942.json', cAdmin)).json();
test('zakázka po smazaném účtu nezmizela', !!zakBezAutora.zakazka);
test('ale autor je prázdný, ne odkaz na neexistující účet',
  zakBezAutora.zakazka.autor === '', JSON.stringify(zakBezAutora.zakazka.autor));
const rejPoSmazani = await (await get(zakazky, 'http://x/api/zakazky', cAdmin)).json();
test('ani rejstřík nenese odkaz na smazaný účet',
  rejPoSmazani.rejstrik.zakazky.every(z => z.autor !== 'mazany2@example.com'),
  rejPoSmazani.rejstrik.zakazky.map(z => z.autor).join(','));
test('smazaný účet i s prací se nepřihlásí',
  (await post(prihlaseni, 'http://x/api/prihlaseni',
    { email: 'mazany2@example.com', heslo: 'Mazany2Heslo1' })).status === 401);
test('a neprojde ani se svou původní cookie',
  (await get(ja, 'http://x/api/ja', cMazany2)).status === 401);

console.log('\n===== SDÍLENÝ REJSTŘÍK ŽÁDOSTÍ O SLEVU =====\n');

function zakazkaSeSlevou(cislo, procenta, stav) {
  const z = zk.novaZakazka();
  z.cislo = cislo;
  z.nazevAkce = 'Zkušební akce ' + procenta + ' %';
  const v = z.varianty[0];
  v.data.sleva = { procenta, role: 'Obchodník', stav, poznamka: '' };
  return z;
}
/* Zakládá administrátor — obchodník ji pak musí v rejstříku vidět (#103). */
await post(zakazky, 'http://x/api/zakazky',
  { zakazka: zakazkaSeSlevou('2026 - OPR - CN - 0910', 18, 'čeká na schválení') }, cAdmin);
await post(zakazky, 'http://x/api/zakazky',
  { zakazka: zakazkaSeSlevou('2026 - OPR - CN - 0911', 3, 'schváleno automaticky') }, cAdmin);

const rej = await (await get(schvalovaniFn, 'http://x/api/schvalovani', cObch)).json();
test('rejstřík vrátí čekající žádost i z cizí zakázky',
  rej.ok && rej.zadosti.some(z => z.cislo === '2026 - OPR - CN - 0910'),
  JSON.stringify(rej).slice(0, 200));
test('žádost nese číslo zakázky, název akce i procento',
  rej.zadosti.every(z => z.cislo && z.nazevAkce && typeof z.sleva.procenta === 'number'));
test('výchozí přehled ukazuje jen to, co čeká na rozhodnutí',
  rej.zadosti.every(z => z.sleva.stav === 'čeká na schválení'),
  rej.zadosti.map(z => z.sleva.stav).join(','));

const rejVse = await (await get(schvalovaniFn, 'http://x/api/schvalovani?vse=1', cObch)).json();
test('na vyžádání se ukážou i rozhodnuté žádosti',
  rejVse.zadosti.some(z => z.sleva.stav === 'schváleno automaticky'));
test('rejstřík řekne, kolik žádostí čeká a kolik jich je celkem',
  rejVse.pocetCeka >= 1 && rejVse.pocetCelkem >= 2, rejVse.pocetCeka + '/' + rejVse.pocetCelkem);

/* #103 doslova: obchodník vidí i zakázku, kterou nezaložil. */
test('obchodník vidí v rejstříku i cizí zakázku (rozhodnutí #103)',
  rejVse.zadosti.some(z => z.cislo === '2026 - OPR - CN - 0911'));
test('vedoucí vidí totéž co obchodník',
  (await (await get(schvalovaniFn, 'http://x/api/schvalovani?vse=1',
    UCTY['Vedoucí'].cookie)).json()).zadosti.length === rejVse.zadosti.length);

/* Jádro věci: v rejstříku nesmí být žádná částka. */
const REJ_KLICE = ['klic', 'cislo', 'nazevAkce', 'variantaId', 'variantaNazev',
  'cast', 'ridici', 'zamceno', 'upraveno', 'sleva'];
const REJ_SLEVA = ['procenta', 'role', 'schema', 'poznamka', 'stav', 'schvalil', 'schvalilKdy',
  'schvalenoProc', 'zamitl', 'zamitlKdy', 'zamitnutoProc', 'zamitnutoDuvod',
  'podMezi', 'ztrata'];   // SM8 #864: příznaky bez čísla — kdo o žádosti rozhodne
const naviec = [];
rejVse.zadosti.forEach((z) => {
  Object.keys(z).forEach(k => { if (!REJ_KLICE.includes(k)) naviec.push(k); });
  Object.keys(z.sleva || {}).forEach(k => { if (!REJ_SLEVA.includes(k)) naviec.push('sleva.' + k); });
});
test('rejstřík nenese nic nad rámec vyjmenovaných údajů', naviec.length === 0, naviec.join(','));
const rejText = JSON.stringify(rejVse);
test('rejstřík neveze cenu, náklad ani marži',
  !/cena|naklad|marze|zaklad/i.test(rejText),
  (rejText.match(/cena|naklad|marze|zaklad/i) || [])[0]);
test('rejstřík neveze data kalkulace ani ceník',
  !rejText.includes('profilas') && !rejText.includes('cenik'));

console.log('\n===== BRZDA PROTI HÁDÁNÍ HESEL =====\n');

test('zpozdeniMs: první dva překlepy se netrestají čekáním',
  zpozdeniMs(0) === 0 && zpozdeniMs(1) === 0 && zpozdeniMs(2) === 0);
test('zpozdeniMs: od třetího neúspěchu zpoždění roste',
  zpozdeniMs(3) > 0 && zpozdeniMs(5) > zpozdeniMs(3));
test('zpozdeniMs: zpoždění má strop (funkce se musí vejít do časového limitu)',
  zpozdeniMs(50) === zpozdeniMs(1000) && zpozdeniMs(50) <= 2000);

await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'brzda@example.com', jmeno: 'Terč útoku',
    role: 'Obchodník', heslo: 'BrzdaHeslo1' }, cAdmin);

const spatne = (email) => post(prihlaseni, 'http://x/api/prihlaseni',
  { email, heslo: 'urcite-spatne-heslo' });

let stavy = [];
for (let i = 0; i < POKUSY_MAX; i++) stavy.push((await spatne('brzda@example.com')).status);
test('prvních ' + POKUSY_MAX + ' špatných pokusů dostane obyčejné odmítnutí (401)',
  stavy.every(s => s === 401), stavy.join(','));
const pres = await spatne('brzda@example.com');
test('pokus nad limit se odmítne s 429 (Too Many Requests)', pres.status === 429, pres.status);
test('odmítnutí nad limit říká, že jde o počet pokusů, ne o špatné heslo',
  /mnoho/i.test((await pres.json()).chyba || ''));

/* Jádro věci: útočník vyčerpal limit, majitel se přesto dostane dovnitř. */
const poUtoku = await post(prihlaseni, 'http://x/api/prihlaseni',
  { email: 'brzda@example.com', heslo: 'BrzdaHeslo1' });
test('správné heslo projde i po vyčerpání limitu (útočník majitele nezamkne)',
  poUtoku.status === 200, poUtoku.status);
test('úspěšné přihlášení počítadlo vynuluje',
  (await spatne('brzda@example.com')).status === 401);

/* Totéž pro hlavní administrátorský účet — u něj by zámek byl nejhorší,
 * protože není nikdo, kdo by ho odemkl. */
for (let i = 0; i <= POKUSY_MAX + 1; i++) await spatne(ADMIN_EMAIL);
const adminPoUtoku = await post(prihlaseni, 'http://x/api/prihlaseni',
  { email: ADMIN_EMAIL, heslo: 'Docasne.Heslo.123' });
test('účet hlavního administrátora nejde zamknout hádáním hesel',
  adminPoUtoku.status === 200, adminPoUtoku.status);

/* Počítadlo běží i na e-mail, který v databázi není. Kdyby se počítaly jen
 * existující účty, prozradila by brzda sama, které adresy u nás jsou. */
let stavyNeznamy = [];
for (let i = 0; i <= POKUSY_MAX; i++) stavyNeznamy.push((await spatne('nikdo@example.com')).status);
test('brzda platí i pro neznámý e-mail (jinak by prozradila, kdo u nás je)',
  stavyNeznamy[stavyNeznamy.length - 1] === 429, stavyNeznamy.join(','));

console.log('\n===== ČAS ODPOVĚDI NEPROZRADÍ EXISTUJÍCÍ ÚČTY =====\n');

await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'merene@example.com', jmeno: 'Měřený',
    role: 'Obchodník', heslo: 'MereneHeslo1' }, cAdmin);

/* Měří se mediánem, ne průměrem: jediné zaškobrtnutí sběrače paměti by
 * průměr vychýlilo o víc než celý rozdíl, který hledáme. */
async function medianMs(email) {
  const casy = [];
  for (let i = 0; i < 10; i++) {
    const t0 = process.hrtime.bigint();
    await post(prihlaseni, 'http://x/api/prihlaseni', { email, heslo: 'jineSpatneHeslo' });
    casy.push(Number(process.hrtime.bigint() - t0) / 1e6);
    await pokusyReset(email);   /* ať do měření nezasáhne brzda */
  }
  return casy.sort((a, b) => a - b)[5];
}
const tExistuje = await medianMs('merene@example.com');
const tNeexistuje = await medianMs('vubec.neexistuje@example.com');
test('neexistující účet a špatné heslo vrací tutéž hlášku i stavový kód',
  (await (await spatne('vubec.neexistuje2@example.com')).json()).chyba
  === (await (await spatne('merene@example.com')).json()).chyba);
test('rozdíl časů obou větví je pod 50 ms (neprozradí existující účty)',
  Math.abs(tExistuje - tNeexistuje) < 50,
  'existující ' + tExistuje.toFixed(1) + ' ms vs neexistující ' + tNeexistuje.toFixed(1) + ' ms');
await pokusyReset('merene@example.com');

console.log('\n===== HLAVNÍ ÚČET POZNÁ SERVER, NE PROHLÍŽEČ (#95) =====\n');

const seznamHlavni = await (await get(uzivatele, 'http://x/api/uzivatele', cAdmin)).json();
const radekHlavni = (seznamHlavni.uzivatele || []).filter(x => x.hlavni);
test('seznam účtů označuje právě jeden účet jako hlavní', radekHlavni.length === 1,
  radekHlavni.length);
test('a je to účet z ADMIN_EMAIL', radekHlavni[0] && radekHlavni[0].email === ADMIN_EMAIL);
const jaHlavni = await (await get(ja, 'http://x/api/ja', cAdmin)).json();
test('/api/ja řekne hlavnímu administrátorovi, že hlavní je', jaHlavni.hlavni === true);
const jaObycejny = await (await get(ja, 'http://x/api/ja', cObch)).json();
test('/api/ja u běžného účtu hlavní příznak nenastavuje', jaObycejny.hlavni === false);

console.log('\n===== ZDROJOVÁ KONTROLA =====\n');

const VEREJNE_ZAMERNE = ['prihlaseni.mjs', 'odhlaseni.mjs', 'zdravi.mjs', 'zaloha_nocni.mjs'];
/* Funkce chráněné klíčem místo relace (#553): volá je Pipedrive. Klíč se musí
 * ověřit dřív, než se čte tělo nebo sahá do Pipedrive či databáze. */
/* #577 AS: /api/zaloha_disk volá skript Apps Script s tokenem KNG_DISK_TOKEN —
 * token (tajneShodne) dřív než tělo, úložiště a příprava či vydání zálohy. */
const KLICEM_CHRANENE = {
  'pd_webhook.mjs': ['pdWebhookKlicSedi(', ['req.text()', 'pdZavolej(', 'uloziste(', 'pdStropCerstvych(']],
  'zaloha_disk.mjs': ['tajneShodne(', ['req.json()', 'uloziste(', 'kopieSkriptKrok(', 'kopieSkriptKus(', 'await info()', 'potvrdit(req', 'varovani(req', 'cetnostZapocti(']],
};
for (const [f, [klic, pozdeji]] of Object.entries(KLICEM_CHRANENE)) {
  const kod = readFileSync(resolve(KOREN, 'functions', f), 'utf8');
  const hlavni = kod.slice(kod.indexOf('export default'));
  const i = hlavni.indexOf(klic);
  test('funkce ' + f + ' ověřuje klíč dřív než tělo, Pipedrive a databázi', i > 0
    && pozdeji.every(x => hlavni.indexOf(x) < 0 || hlavni.indexOf(x) > i));
}
for (const f of souboryFunkci) {
  if (VEREJNE_ZAMERNE.includes(f) || Object.prototype.hasOwnProperty.call(KLICEM_CHRANENE, f)) continue;
  const kod = readFileSync(resolve(KOREN, 'functions', f), 'utf8');
  test('funkce ' + f + ' kontroluje přihlášení',
    /vyzadujRoli\s*\(/.test(kod) || /prihlaseny\s*\(/.test(kod) || /pdPristup\s*\(/.test(kod));
}
/* /api/pd/* ověřují přihlášení přes pdPristup (B80) — ten musí volat vyzadujRoli. */
test('pdPristup (lib/pipedrive.mjs) ověřuje přihlášení přes vyzadujRoli',
  /export async function pdPristup[\s\S]{0,200}vyzadujRoli\s*\(req\)/
    .test(readFileSync(resolve(KOREN, 'lib', 'pipedrive.mjs'), 'utf8')));
test('seznam záměrně veřejných cest je krátký a beze změny',
  VEREJNE_ZAMERNE.length === 4 && VEREJNE_ZAMERNE.every(f => souboryFunkci.includes(f)));

const sdilene = readFileSync(resolve(KOREN, 'lib', 'sdilene.mjs'), 'utf8');
test('vyzadujRoli si ověřuje účet v databázi, ne jen cookie',
  /vyzadujRoli[\s\S]{0,900}uloziste\('uzivatele'\)/.test(sdilene));
/* Nestačí, že se slovo timingSafeEqual v souboru někde vyskytne — je i
 * v seznamu importů. Musí být uvnitř hesloSedi, protože tam se rozhoduje.
 * (Doplněno po mutačním testu: záměna za `hash === b.toString('hex')`
 * původní kontrolou prošla, přestože z doby porovnání jde heslo uhodnout
 * znak po znaku.) */
test('hesla se porovnávají časově bezpečně (timingSafeEqual)',
  /function hesloSedi[\s\S]{0,500}timingSafeEqual\s*\(/.test(sdilene));
/* Totéž pro podpis relace (audit 22. 8. 2026, B22). */
test('podpis relace se porovnává časově bezpečně (timingSafeEqual v relaceOver)',
  /function relaceOver[\s\S]{0,700}timingSafeEqual\s*\(/.test(sdilene));
/* Sůl se hledá UVNITŘ otiskHesla, ne kdekoli v souboru. Volné hledání
 * `randomBytes(` přestalo platit ve chvíli, kdy soubor začal náhodná data
 * používat i jinde (zástupný otisk pro #93) — mutace „sůl je pro všechny
 * stejná" pak procházela, protože slovo v souboru pořád bylo. */
test('hesla se ukládají jen jako scrypt otisk se solí',
  /scryptSync/.test(sdilene)
  && /function otiskHesla[\s\S]{0,300}randomBytes\(\d+\)/.test(sdilene));
test('tajemstvi relace se bere z prostředí, není v kódu',
  /process\.env\.TAJEMSTVI_RELACE/.test(sdilene)
  && !/TAJEMSTVI_RELACE\s*=\s*['"]/.test(sdilene.replace(/process\.env\./g, '')));
/* Záložní hodnota „aby to běželo i bez proměnné" je pohodlná a je to díra:
 * tajemství zapsané v kódu si přečte každý, kdo vidí repozitář, a podepíše
 * si vlastní relaci. Raději ať server křičí, že proměnná chybí. */
test('tajemství relace nemá záložní hodnotu v kódu',
  !/TAJEMSTVI_RELACE\s*\|\|/.test(sdilene));

/* Zpoždění se v testech přeskakuje (jinak by sada běžela o minuty déle),
 * takže žádný test výš nedokáže, že se na ně na serveru opravdu čeká.
 * Hlídá to tahle statická kontrola. */
const kodPrihlaseni = readFileSync(resolve(KOREN, 'functions', 'prihlaseni.mjs'), 'utf8');
test('přihlášení se u neúspěchu skutečně zdrží (pockej + zpozdeniMs)',
  /pockej\s*\([\s\S]{0,40}zpozdeniMs\s*\(/.test(kodPrihlaseni));
/* SEC-M13 (#542): totéž u změny vlastního hesla (`mojeheslo`) a u ověření
 * hesla správce (potvrdHesloSpravce) — mutanty R-M7 a R-M9 (bez čekání) do
 * #542 prošly. Kontroluje se úsek kódu dané cesty, ne celý soubor. */
{
  const kodUziv = readFileSync(resolve(KOREN, 'functions', 'uzivatele.mjs'), 'utf8');
  const i = kodUziv.indexOf("if (t.akce === 'mojeheslo')");
  const usekMoje = i >= 0 ? kodUziv.slice(i, kodUziv.indexOf('hesloSedi(', i) + 1 || i + 1) : '';
  test('SEC-M13: mojeheslo se u pokusu zdrží (await pockej(zpozdeniMs) před ověřením hesla)',
    /await\s+pockej\s*\(\s*zpozdeniMs\s*\(/.test(usekMoje), usekMoje.length);
  const j = sdilene.indexOf('export async function potvrdHesloSpravce(');
  const usekSpr = j >= 0 ? sdilene.slice(j, sdilene.indexOf('hesloSedi(', j) + 1 || j + 1) : '';
  test('SEC-M13: potvrdHesloSpravce se u pokusu zdrží (await pockej(zpozdeniMs) před ověřením hesla)',
    /await\s+pockej\s*\(\s*zpozdeniMs\s*\(/.test(usekSpr), usekSpr.length);
}
/* Pořadí je celá podstata #92: rozhodnutí o ODMÍTNUTÍ (429) musí přijít až po
 * ověření hesla — jinak by se dal majitel účtu zamknout deseti špatnými
 * pokusy. Od 22. 8. 2026 (B4) se pokus ZAPOČÍTÁ a ČEKÁ ještě před ověřením
 * (proti souběhu), ale 429 se pořád rozhoduje až za hesloSedi. */
test('pokus se započítá před ověřením hesla (B4 — souběh)',
  kodPrihlaseni.indexOf('pokusyZacatek(') < kodPrihlaseni.indexOf('hesloSedi('));
test('o odmítnutí 429 se rozhoduje až po ověření hesla (#92)',
  kodPrihlaseni.indexOf('hesloSedi(') < kodPrihlaseni.indexOf('> POKUSY_MAX'));
test('u neznámého účtu se scrypt počítá proti zástupnému otisku (#93)',
  /hesloSedi\([\s\S]{0,120}FALESNY_OTISK/.test(kodPrihlaseni));

/* ---------- mazání zakázek (21. 8. 2026, hromadné mazání v přehledu) ------- */
console.log('\n===== MAZÁNÍ ZAKÁZEK =====\n');
{
  await post(zakazky, 'http://x/api/zakazky', { zakazka: zakazkaCislo('2026 - OPR - CN - 0950') }, cAdmin);
  const pred = await (await get(zakazky, 'http://x/api/zakazky', cAdmin)).json();
  test('zakázka ke smazání je v rejstříku',
    pred.rejstrik.zakazky.some(z => z.soubor === '2026-OPR-CN-0950.json'));

  test('obchodník zakázku smazat nesmí',
    (await smaz(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0950.json', cObch)).status === 403);
  const porad = await (await get(zakazky, 'http://x/api/zakazky', cAdmin)).json();
  test('a odmítnutí ji opravdu nechalo být',
    porad.rejstrik.zakazky.some(z => z.soubor === '2026-OPR-CN-0950.json'));

  const o = await smaz(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0950.json', cAdmin);
  test('administrátor zakázku smaže', o.status === 200);
  const po = await (await get(zakazky, 'http://x/api/zakazky', cAdmin)).json();
  test('zmizí ze seznamu i z rejstříku',
    !po.rejstrik.zakazky.some(z => z.soubor === '2026-OPR-CN-0950.json'));
  test('a samotná zakázka se už nenačte',
    (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0950.json', cAdmin)).status === 404);
  test('smazat neexistující zakázku není chyba (hromadné mazání se nesmí zaseknout)',
    (await smaz(zakazky, 'http://x/api/zakazky?soubor=neni-tam.json', cAdmin)).status === 200);

  /* Odeslaná (uzamčená) nabídka je doklad — smaže se jen na druhé potvrzení. */
  const sZamkem = zakazkaCislo('2026 - OPR - CN - 0951');
  /* K37-N5: čas odeslání relativně k hodinám — pevné datum by po ZAMEK_KDY_STARI_DNI
   * (zamekKdyProblem) server odmítl jako staré a test by kolem 25. 9. 2027 spadl. */
  sZamkem.varianty[0].zamek = { zamceno: true, kdy: new Date(Date.now() - 86400000).toISOString(), kdo: ADMIN_EMAIL,
    cislo: zam.variantaCislo(sZamkem, sZamkem.varianty[0]), cisloPapir: true };   // jako z aplikace (B61)
  await post(zakazky, 'http://x/api/zakazky', { zakazka: sZamkem }, cAdmin);
  const odmitnuto = await smaz(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0951.json', cAdmin);
  test('zakázku s odeslanou nabídkou server napoprvé odmítne', odmitnuto.status === 409);
  test('a řekne, kolik odeslaných nabídek v ní je',
    (await odmitnuto.json()).zamcenych === 1);
  test('s výslovným potvrzením se smaže',
    (await smaz(zakazky,
      'http://x/api/zakazky?soubor=2026-OPR-CN-0951.json&ismazatOdeslane=1', cAdmin)).status === 200);
}

/* ---------- oddělení testovacího a ostrého prostředí (21. 8. 2026) ----------
 * Kdyby testovací web dostal omylem stejné TAJEMSTVI_RELACE jako ostrý,
 * platila by cookie z testu i v ostré aplikaci. Do podpisu proto vstupuje
 * i jméno prostředí — a ostrý provoz (bez proměnné PROSTREDI) se přitom
 * nesmí změnit, jinak by nasazení všechny odhlásilo. */
{
  const { relaceVytvor, relaceOver } = await import('./lib/sdilene.mjs');
  const cookie = t => 'relace=' + t;
  delete process.env.PROSTREDI;
  const ostra = relaceVytvor('kdo@example.com', 'Administrátor');
  test('ostrá relace platí v ostrém prostředí', !!relaceOver(cookie(ostra)));

  process.env.PROSTREDI = 'test';
  const testovaci = relaceVytvor('kdo@example.com', 'Administrátor');
  test('relace z testu platí v testu', !!relaceOver(cookie(testovaci)));
  test('ostrá relace v testu NEPLATÍ (stejné tajemství nestačí)',
    relaceOver(cookie(ostra)) === null);

  delete process.env.PROSTREDI;
  test('a relace z testu neplatí v ostrém provozu', relaceOver(cookie(testovaci)) === null);
  /* A hlavně: relace vydaná PŘED touhle úpravou (tedy bez PROSTREDI) platí
   * v ostrém provozu dál — nasazení nikoho neodhlásí. */
  test('ostrá relace platí i po přepnutí prostředí tam a zpět', !!relaceOver(cookie(ostra)));
}

console.log('\n===== ZAHRANIČNÍ CENÍK (#181) =====\n');
/* Zveřejnit ceník — obě řady najednou — smí jen administrátor; obchodník ani
 * vedoucí ne. Odchylky se navíc očistí: cizí klíč se do databáze nedostane. */
{
  const cenik = { profilasKgKc: 80, montazHodKc: 750 };
  const zahranicni = { ceny: { 'C.montazHodKc': 1000, 'X.podvrh': 999 },
                       jenZahr: { 'C.prekladyKc': true } };
  test('zahraniční ceník nezveřejní obchodník',
    (await post(program, 'http://x/api/program', { cenik, zahranicni }, cObch)).status === 403);
  test('ani vedoucí',
    (await post(program, 'http://x/api/program', { cenik, zahranicni }, UCTY['Vedoucí'].cookie)).status === 403);
  const r = await post(program, 'http://x/api/program', { cenik, zahranicni }, cAdmin);
  test('administrátor zveřejní obě řady najednou', r.status === 200, r.status);
  const db = await (await get(program, 'http://x/api/program', cObch)).json();
  const z = db && db.db && db.db.platny && db.db.platny.zahranicni;
  test('zahraniční odchylky se uložily se stejnou verzí',
    !!z && z.ceny['C.montazHodKc'] === 1000, JSON.stringify(z));
  test('cizí klíč server zahodil', !!z && z.ceny['X.podvrh'] === undefined);
  test('značka „jen pro zahraničí" se uložila', !!z && z.jenZahr['C.prekladyKc'] === true);
}

/* ============================================================
 * BEZPEČNOSTNÍ AUDIT 9. 9. 2026 — B26 (kid trvalých položek), B29 (duplicitní id)
 *
 * `kid` trvalé položky ceníku cestuje uvnitř uložené zakázky a administrátor
 * ho v obrazovce Ceník vkládá do onclick. Server ho do 9. 9. nekontroloval.
 * Duplicitní id varianty rozbilo párování zámků (první shoda) a každé další
 * uložení končilo 409. Obojí teď server odmítá 400.
 * ============================================================ */
console.log('\n===== AUDIT B26 / B29: KID TRVALÝCH POLOŽEK A DUPLICITNÍ ID =====\n');
{
  const uloz = (z) => post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cObch);
  const zProj = zakazkaCislo('2026 - OPR - CN - 0962');
  const d = zProj.varianty[0].data; d.proj = d.proj || {}; d.proj.cenik = d.proj.cenik || {};
  d.proj.cenik.vlastniPolozky = { zamereni: [{ kid: "pk1');fetch('/api/zaloha');//", nazev: 'x', typ: 'fix', cena: 1 }] };
  const r1 = await uloz(zProj);
  test('B26: kid trvalé položky PROJ s apostrofem server odmítne (400)', r1.status === 400, 'vrátil ' + r1.status);
  test('B26: odmítnutí jmenuje trvalou položku', /trvalá položka PROJ/.test(JSON.stringify(await r1.json())));
  const zOck = zakazkaCislo('2026 - OPR - CN - 0962');
  const d2 = zOck.varianty[0].data; d2.ock = d2.ock || {}; d2.ock.zadani = d2.ock.zadani || {};
  d2.ock.zadani.vlastniPolozky = { hrubaOck: [{ kid: "k1')x(", nazev: 'x', mnozstvi: 1, cena: 1 }] };
  test('B26: kid trvalé položky OCK se závorkou server odmítne', (await uloz(zOck)).status === 400);
  const zOk = zakazkaCislo('2026 - OPR - CN - 0962');
  const d3 = zOk.varianty[0].data; d3.proj = d3.proj || {}; d3.proj.cenik = d3.proj.cenik || {};
  d3.proj.cenik.vlastniPolozky = { zamereni: [{ kid: 'pk7', nazev: 'x', typ: 'fix', cena: 1 }, { nazev: 'ruční bez kid', typ: 'fix', cena: 1 }] };
  /* Trvalou položku do ceníku PROJ zakládá jen administrátor („+ přidat
   * položku trvale"); od B112 (29. 9. 2026) ji obchodník do ceníku varianty
   * nepřidá ani ručním požadavkem. Tvar kid se proto ověřuje pod správcem. */
  const rOk = await post(zakazky, 'http://x/api/zakazky', { zakazka: zOk }, cAdmin);
  test('B26: běžný kid (pk7) a ruční položka bez kid projdou', rOk.status === 200, 'vrátil ' + rOk.status);

  /* B51 (19. kolo, 14. 9. 2026): vlastní PŘÍPLATKY nesou kid taky. Kontrola
   * kryla `vlastniPolozky`, ale `priplatkyVlastni` ne — a klíč odtamtud
   * putuje tlačítkem 📌 do katalogu a do zveřejněného ceníku. */
  const zPrip = zakazkaCislo('2026 - OPR - CN - 0962');
  const dp = zPrip.varianty[0].data; dp.ock = dp.ock || {}; dp.ock.zadani = dp.ock.zadani || {};
  dp.ock.zadani.priplatkyVlastni = [{ kid: "k1');fetch('/api/zaloha');//", nazev: 'x', mnozstvi: 1, cena: 1 }];
  const rPrip = await uloz(zPrip);
  test('B51: kid vlastního příplatku s apostrofem server odmítne (400)', rPrip.status === 400, 'vrátil ' + rPrip.status);
  test('B51: odmítnutí jmenuje vlastní příplatek',
    /vlastní příplatek/.test(JSON.stringify(await rPrip.json())));
  const zPripOk = zakazkaCislo('2026 - OPR - CN - 0962');
  const dpo = zPripOk.varianty[0].data; dpo.ock = dpo.ock || {}; dpo.ock.zadani = dpo.ock.zadani || {};
  dpo.ock.zadani.priplatkyVlastni = [{ kid: 'k9', nazev: 'x', mnozstvi: 1, cena: 1 }, { nazev: 'ruční', mnozstvi: 1, cena: 1 }];
  /* Pod správcem (#374 / B114, 6. 10. 2026): obchodníkovi server od té doby
   * odmítne trvalý příplatek s cenou mimo katalog (k9 v katalogu není) —
   * tady se ověřuje jen tvar kid. */
  test('B51: běžný kid i ruční příplatek bez kid projdou',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: zPripOk }, cAdmin)).status === 200);

  /* B45 (19. kolo): délka názvu sekce PROJ. Druhá vrstva pod escapováním
   * v dvKrok() — název jde z dat rovnou do nadpisu Detailu výpočtu. */
  const zSekce = zakazkaCislo('2026 - OPR - CN - 0962');
  const ds = zSekce.varianty[0].data; ds.proj = ds.proj || {}; ds.proj.zadani = ds.proj.zadani || {};
  ds.proj.zadani.sekce = [{ key: 's', nazev: 'x'.repeat(201), polozky: [] }];
  const rSekce = await uloz(zSekce);
  test('B45: přehnaně dlouhý název sekce PROJ server odmítne (400)', rSekce.status === 400, 'vrátil ' + rSekce.status);
  test('B45: odmítnutí mluví o délce, ne o špatném tvaru',
    /příliš dlouhý text/.test(JSON.stringify(await rSekce.json())));
  const zSekceOk = zakazkaCislo('2026 - OPR - CN - 0962');
  const dso = zSekceOk.varianty[0].data; dso.proj = dso.proj || {}; dso.proj.zadani = dso.proj.zadani || {};
  dso.proj.zadani.sekce = [{ key: 's', nazev: 'DPZ – dokumentace pro povolení záměru (včetně PBŘ)', polozky: [] }];
  /* Pod správcem (#374 / B114): obchodníkovi server od 6. 10. 2026 odmítne
   * zadání PROJ bez standardních položek — tady se ověřuje jen text názvu. */
  test('B45: český název s interpunkcí projde',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: zSekceOk }, cAdmin)).status === 200);

  /* Zveřejnění ceníku: tudy by se podvržený kid propsal do každé nové nabídky. */
  test('B26: zveřejnění ceníku PROJ s podvrženým kid server odmítne (400)',
    (await post(program, 'http://x/api/program', { cenik: { profilasKgKc: 81 },
      cenikProj: { vlastniPolozky: { dpz: [{ kid: "pk1'", nazev: 'x', typ: 'fix' }] } } }, cAdmin)).status === 400);
  test('B26: katalog OCK s podvrženým kid server odmítne (400)',
    (await post(program, 'http://x/api/program', { cenik: { profilasKgKc: 82 },
      katalog: { polozky: { rezie: [{ kid: '<b>', nazev: 'x' }] } } }, cAdmin)).status === 400);

  const dup = zakazkaCislo('2026 - OPR - CN - 0963');
  dup.varianty.push(JSON.parse(JSON.stringify(dup.varianty[0])));
  const r29 = await uloz(dup);
  test('B29: duplicitní id varianty server odmítne (400)', r29.status === 400, 'vrátil ' + r29.status);
  test('B29: a řekne, že jde o duplicitu', /duplicit/i.test(JSON.stringify(await r29.json())));
  const dupP = zakazkaCislo('2026 - OPR - CN - 0963');
  dupP.poznamky = [{ id: 'pz1', text: 'a' }, { id: 'pz1', text: 'b' }];
  test('B29: duplicitní id poznámky server odmítne', (await uloz(dupP)).status === 400);
}

/* ---------- B56: ČÍSLO ODESLANÉ NABÍDKY ----------
 * (bezpečnostní audit 22. 9. 2026)
 *
 * Zákaz měnit číslo po odeslání žil jen v prohlížeči; server hlídal u čísla
 * jen délku. Číslo přitom určuje JMÉNO SOUBORU: se změněným číslem spadne
 * zakázka pod jiné jméno, uložená verze k porovnání neexistuje a všechny
 * kontroly zámku se přeskočí. */
{
  const puvodniCislo = '2026 - OPR - CN - 0990';
  const zOdeslana = zakazkaCislo(puvodniCislo);
  zamkniJakoAplikace(zOdeslana, zOdeslana.varianty[0], {
    typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv',
    cislo: zam.variantaCislo(zOdeslana, zOdeslana.varianty[0]),
  });
  test('B56: zakázku s odeslanou nabídkou lze uložit',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: zOdeslana }, cObch)).status === 200);

  /* Obchodník přepíše číslo — zakázka míří pod JINÉ jméno souboru. */
  const preclovane = JSON.parse(JSON.stringify(zOdeslana));
  preclovane.cislo = '2026 - OPR - CN - 0991';
  const odpObch = await post(zakazky, 'http://x/api/zakazky', { zakazka: preclovane }, cObch);
  test('B56: obchodníkovi server změnu čísla odmítne (403)',
    odpObch.status === 403, 'vrátil ' + odpObch.status);
  test('B56: a řekne, že to smí jen administrátor',
    /administrátor/i.test(JSON.stringify(await odpObch.json())));

  /* Administrátor smí (rozhodnutí J. V. 15. 9. 2026) a server si razítko
   * v zámku srovná, aby zakázka nezůstala v rozporu sama se sebou. */
  const adminPreclovane = JSON.parse(JSON.stringify(preclovane));
  const odpAdmin = await post(zakazky, 'http://x/api/zakazky', { zakazka: adminPreclovane }, cAdmin);
  test('B56: administrátorovi změna čísla projde', odpAdmin.status === 200,
    'vrátil ' + odpAdmin.status);
  const poUlozeni = await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0991.json',
                                     cAdmin)).json();
  const zamekPo = poUlozeni.zakazka && poUlozeni.zakazka.varianty[0].zamek;
  test('B56: a server srovná razítko čísla v zámku',
    zamekPo && zamekPo.cislo === '2026 - OPR - CN - 0991', zamekPo && zamekPo.cislo);
  test('B56: zámek jinak zůstal (nabídka je pořád odeslaná)',
    !!(zamekPo && zamekPo.zamceno));

  /* Zámky pořízené dřív než pole `cislo` ho mají prázdné — ty se
   * přeskakují, jinak by oprava zablokovala historické zakázky. */
  /* Takový zámek už v databázi LEŽÍ (vznikl před polem `cislo`) — zapisuje se
   * proto rovnou do úložiště. Přes API by to byl NOVÝ zámek a ten od 23. 9.
   * bez čísla neprojde (B61). */
  const starsi = zakazkaCislo('2026 - OPR - CN - 0992');
  zam.zamkniVariantu(starsi.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv' });
  starsi.varianty[0].zamek.cislo = '';
  delete starsi.varianty[0].zamek.cisloPapir;
  starsi.uloRazitko = '2026-09-18T08:00:00.000Z';   // NN B237: klient pošle razítko načtené verze
  pamet.set('zakazky/z/2026-OPR-CN-0992.json', JSON.stringify(starsi));
  test('B56: zámek bez razítka čísla se ukládá dál (starší zakázky)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: JSON.parse(JSON.stringify(starsi)) }, cObch)).status === 200);
  /* B61 (23. 9. 2026): pod JINÝM číslem je to jiný soubor, zámek je pro
   * server nový — a nový zámek bez čísla z papíru se odmítne. Dřív tudy
   * prošla „odeslaná" nabídka pod novým číslem bez jakéhokoli porovnání. */
  const starsiJinak = JSON.parse(JSON.stringify(starsi));
  starsiJinak.cislo = '2026 - OPR - CN - 0993';
  test('B61: starý zámek bez čísla pod novým číslem zakázky neprojde (409)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: starsiJinak }, cObch)).status === 409);
  test('B61: ani administrátorovi (jeho aplikace takový zámek vyrobit neumí)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: JSON.parse(JSON.stringify(starsiJinak)) }, cAdmin)).status === 409);
  test('B61: a soubor pod novým číslem nevznikl', !pamet.has('zakazky/z/2026-OPR-CN-0993.json'));
  /* Nový zámek s číslem, které data nedávají (upravený klient), taky ne. */
  const podvrh = zakazkaCislo('2026 - OPR - CN - 0994');
  zamkniJakoAplikace(podvrh, podvrh.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'x',
    cislo: '2026 - OPR - CN - 0001' });
  test('B61: nový zámek s cizím číslem obchodníkovi neprojde (B56, 403)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: JSON.parse(JSON.stringify(podvrh)) }, cObch)).status === 403);
  /* Administrátor číslo odeslané nabídky měnit smí (rozhodnutí 15. 9. 2026);
   * server mu razítko srovná podle dat, takže podvržené číslo v zámku nezůstane. */
  await post(zakazky, 'http://x/api/zakazky', { zakazka: podvrh }, cAdmin);
  const podvrhUl = JSON.parse(pamet.get('zakazky/z/2026-OPR-CN-0994.json') || 'null');
  test('B61: u administrátora server číslo v zámku srovná podle dat',
    !!podvrhUl && podvrhUl.varianty[0].zamek.cislo === '2026 - OPR - CN - 0994',
    podvrhUl && podvrhUl.varianty[0].zamek.cislo);
  const bezZnacky = zakazkaCislo('2026 - OPR - CN - 0995');
  zamkniJakoAplikace(bezZnacky, bezZnacky.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'x' });
  delete bezZnacky.varianty[0].zamek.cisloPapir;
  test('B61: nový zámek bez značky cisloPapir se odmítne (mírnější hlídání B56 si nevynutí)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: bezZnacky }, cObch)).status === 409);
}

/* ---------- B62: razítka existujícího zámku (23. 9. 2026) ----------
 * Pole mimo klíč zámku smí u uloženého zámku přepsat kdokoli — dřív ano,
 * teď je server vrátí podle uložené verze. Přidávat do tisky[] se smí. */
{
  const rz = zakazkaCislo('2026 - OPR - CN - 0996');
  zamkniJakoAplikace(rz, rz.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv',
    popis: 'Cenová nabídka OCK (Word)', sablona: { nazev: 'sablona-v10.docx' } });
  await post(zakazky, 'http://x/api/zakazky', { zakazka: rz }, cObch);
  const ul0 = JSON.parse(pamet.get('zakazky/z/2026-OPR-CN-0996.json'));
  const kdoPuvodne = ul0.varianty[0].zamek.kdo;
  const podvrh = JSON.parse(JSON.stringify(ul0));
  const z = podvrh.varianty[0].zamek;
  z.kdo = 'Podvržený Odesílatel'; z.popis = 'jiný dokument'; z.sablona = { nazev: 'cizi.docx' };
  z.tisky[0].kdo = 'Přepsaný tisk';
  z.tisky.push({ kdy: new Date().toISOString(), typ: 'nabidka', kdo: 'Dotisk' });   // přidat se smí
  const odp = await post(zakazky, 'http://x/api/zakazky', { zakazka: podvrh }, cObch);
  const ul = JSON.parse(pamet.get('zakazky/z/2026-OPR-CN-0996.json'));
  const zu = ul.varianty[0].zamek;
  test('B62: uložení s přepsanými razítky projde (poctivý klient je nemění, podvrh dostane pravdu)', odp.status === 200, 'vrátil ' + odp.status);
  test('B62: „kdo odeslal" zůstal podle uložené verze', zu.kdo === kdoPuvodne && zu.kdo !== 'Podvržený Odesílatel', zu.kdo);
  /* Šablona se zapisuje k záznamu tisku, v samotném zámku není — podvržená
   * `zamek.sablona` proto zmizí a platí ta z prvního tisku. */
  test('B62: popis zůstal a podvržená šablona se do zámku nedostala',
    zu.popis === 'Cenová nabídka OCK (Word)' && zu.sablona === undefined
      && zu.tisky[0].sablona && zu.tisky[0].sablona.nazev === 'sablona-v10.docx',
    JSON.stringify([zu.popis, zu.sablona, zu.tisky[0].sablona]));
  test('B62: dřívější záznam v tisky[] se přepsat nedá', zu.tisky[0].kdo !== 'Přepsaný tisk', JSON.stringify(zu.tisky[0]));
  test('B62: nový dotisk se do tisky[] přidat smí', zu.tisky.length === 2 && zu.tisky[1].kdo === 'Dotisk', JSON.stringify(zu.tisky));
  const ubrano = JSON.parse(JSON.stringify(ul));
  ubrano.varianty[0].zamek.tisky = [];
  await post(zakazky, 'http://x/api/zakazky', { zakazka: ubrano }, cObch);
  test('B62: ubrat záznamy z tisky[] nejde', JSON.parse(pamet.get('zakazky/z/2026-OPR-CN-0996.json')).varianty[0].zamek.tisky.length === 2);
}

/* ---------- #320: JEDNO ČÍSLO VARIANTY × B56 ----------
 * Zakázky uložené před #320 se při načtení přečíslují podle papíru (první
 * klon .1 → .2). Jejich STARÉ zámky ale v `cislo` drží příponu z dřívějška
 * (a zůstat jí musí — je v klíči zámku). Kdyby B56 porovnával celé číslo,
 * migrace sama by obchodníkovi zablokovala každé uložení zakázky se starou
 * odeslanou variantou (403). U starých zámků se proto hlídá jen ZÁKLAD;
 * u nových (značka cisloPapir) celé číslo včetně přípony. */
{
  const nactiZ = async (s) => (await (await get(zakazky, 'http://x/api/zakazky?soubor=' + s, cAdmin)).json()).zakazka;
  const legacy = zakazkaCislo('2026 - OPR - CN - 0860');
  delete legacy.priponySchema;                                   // uloženo před #320
  const l2 = JSON.parse(JSON.stringify(legacy.varianty[0]));
  l2.id = 'v-legacy-2'; l2.ridici = false; l2.pripona = 1;
  legacy.varianty[0].pripona = 0;
  legacy.varianty.push(l2);
  l2.zamek = { zamceno: true, kdy: '2026-09-18T08:00:00.000Z', typ: 'nabidka', popis: 'Cenová nabídka OCK (Word)',
               kdo: 'Matice práv', cislo: '2026 - OPR - CN - 0860.1', otisk: null,
               tisky: [{ kdy: '2026-09-18T08:00:00.000Z', typ: 'nabidka' }] };
  /* Zakázka s tímhle zámkem už v databázi je (uložená před #320). */
  legacy.uloRazitko = '2026-09-18T08:00:00.000Z';   // NN B237: klient pošle razítko načtené verze
  pamet.set('zakazky/z/2026-OPR-CN-0860.json', JSON.stringify(legacy));
  const odpL = await post(zakazky, 'http://x/api/zakazky', { zakazka: legacy }, cObch);
  test('#320: stará zakázka se starým zámkem (.1) se po přečíslování uloží (žádné 403)',
    odpL.status === 200, 'vrátil ' + odpL.status);
  const ulL = await nactiZ('2026-OPR-CN-0860.json');
  test('#320: server ji přečísloval podle papíru (0, 2) a dal jí značku',
    ulL.varianty.map(v => v.pripona).join(',') === '0,2' && ulL.priponySchema === 2,
    JSON.stringify([ulL.varianty.map(v => v.pripona), ulL.priponySchema]));
  test('#320: starý zámek zůstal, jak byl pořízen (.1 — je v klíči zámku)',
    ulL.varianty[1].zamek.cislo === '2026 - OPR - CN - 0860.1' && !ulL.varianty[1].zamek.cisloPapir);
  test('#320: další uložení téže zakázky projde',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: ulL }, cObch)).status === 200);
  const lJinyZaklad = JSON.parse(JSON.stringify(ulL)); lJinyZaklad.cislo = '2026 - OPR - CN - 0861';
  test('#320: u starého zámku se změna ZÁKLADU čísla pořád odmítne (403)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: lJinyZaklad }, cObch)).status === 403);

  /* Nový zámek: číslo z papíru, hlídá se celé. */
  const nova = zakazkaCislo('2026 - OPR - CN - 0862');
  const n2 = zam.klonujVariantu(nova, nova.varianty[0].id);
  zam.zamkniVariantu(n2, { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv',
                           cislo: zam.variantaCislo(nova, n2) });
  test('#320: nový zámek nese číslo z papíru (.2) a značku',
    n2.zamek.cislo === '2026 - OPR - CN - 0862.2' && n2.zamek.cisloPapir === true, n2.zamek.cislo);
  test('#320: zakázku s novým zámkem lze uložit',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: nova }, cObch)).status === 200);
  const precislovana = JSON.parse(JSON.stringify(nova));
  precislovana.varianty[1].pripona = 7;                            // .2 → .7 u odeslané nabídky
  const odpP = await post(zakazky, 'http://x/api/zakazky', { zakazka: precislovana }, cObch);
  test('#320: přečíslovat příponu odeslané nabídky obchodník nesmí (403)', odpP.status === 403,
    'vrátil ' + odpP.status);
  test('#320: po odmítnutí je v databázi pořád .2',
    (await nactiZ('2026-OPR-CN-0862.json')).varianty[1].pripona === 2);
  /* Sundat značku a tím si vynutit mírnější hlídání (jen základ) nejde:
   * značka je v klíči zámku, takže zámek „se změnil". */
  const bezZnacky = await nactiZ('2026-OPR-CN-0862.json');
  delete bezZnacky.varianty[1].zamek.cisloPapir;
  bezZnacky.varianty[1].pripona = 7;
  const odpZ = await post(zakazky, 'http://x/api/zakazky', { zakazka: bezZnacky }, cObch);
  test('#320: sundaná značka cisloPapir neprojde (zámek se změnil → 409)', odpZ.status === 409,
    'vrátil ' + odpZ.status);
}

/* ---------- P1 (K13-N53): KLON PŘED PRVNÍM ULOŽENÍM ----------
 * (test 13. kola, 24. 9. 2026) Varianta 1 vytištěná, klon založený dřív, než
 * se zakázka poprvé uložila. Starší klient posílá variantu 1 BEZ pole
 * `pripona` (novaZakazka ho nezakládala); server ji při importu přečísloval
 * na .3 a obchodníkovi uložení odmítl (B56, 403). Musí projít s holým
 * číslem v zámku — tak, jak šla nabídka na papír. */
for (const [popis, bezPripony] of [['starší klient (varianta 1 bez přípony)', true],
                                   ['dnešní klient', false]]) {
  const cislo = bezPripony ? '2026 - OPR - CN - 0870' : '2026 - OPR - CN - 0871';
  const z = zakazkaCislo(cislo);
  if (bezPripony) delete z.varianty[0].pripona;
  zamkniJakoAplikace(z, z.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv',
                                         cislo: zam.variantaCislo(z, z.varianty[0]) });
  zam.klonujVariantu(z, z.varianty[0].id);
  const odp = await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cObch);
  test('P1 ' + popis + ': obchodník uloží zakázku s odeslanou variantou 1 a klonem (200)',
    odp.status === 200, 'vrátil ' + odp.status);
  const soubor = cislo.replace(/ /g, '') + '.json';
  const ul = (await (await get(zakazky, 'http://x/api/zakazky?soubor=' + soubor, cAdmin)).json()).zakazka;
  test('P1 ' + popis + ': číslo v zámku se nezměnilo (holé)',
    ul && ul.varianty[0].zamek && ul.varianty[0].zamek.cislo === cislo, ul && ul.varianty[0].zamek);
  test('P1 ' + popis + ': přípony 0 a 2',
    ul && ul.varianty.map(v => v.pripona).join(',') === '0,2', ul && ul.varianty.map(v => v.pripona));
}

/* ---------- B55: POJISTKU ZVEŘEJNĚNÍ NEJDE VYPNOUT VYNECHÁNÍM POLE ----------
 * (bezpečnostní audit 22. 9. 2026)
 *
 * Druhá větev pojistky (shoda ČR ceny se zahraniční odchylkou u víc než pěti
 * položek) porovnávala výhradně proti odchylkám Z TÉHOŽ POŽADAVKU. Stačilo
 * tedy `zahranicni` neposlat a pojistka mlčky vypadla. Server přitom uložené
 * odchylky zná — leží v platné verzi, kterou sám vydal.
 *
 * Tady se to zkouší přes skutečnou cestu /api/program, ne jen nad modelem. */
{
  const cesty = ['C.montazHodKc', 'C.powertechInt', 'C.prekladyKc',
                 'C.cestovniKc', 'C.striskaDvurKc', 'C.lemovaniKgKc'];
  const odchylky = { ceny: {}, jenZahr: {} };
  cesty.forEach((c, i) => { odchylky.ceny[c] = 9000 + i; });

  /* 1) Administrátor řádně zveřejní ceník s odchylkami. */
  const zalozeni = await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), zahranicni: odchylky,
      slevy: { minMarze: 0.1 } }, cAdmin);
  test('B55: ceník se zahraničními odchylkami se zveřejní', zalozeni.status === 200,
    'vrátil ' + zalozeni.status);

  /* 2) Podklad, který má tytéž zahraniční ceny v ČR sloupci — a pole
   *    `zahranicni` v požadavku VYNECHANÉ. Přesně cesta z auditu. */
  const podvrh = cenikJinak();
  cesty.forEach(c => CEN.cenikSet(podvrh, c, odchylky.ceny[c]));
  const odpVynechane = await post(program, 'http://x/api/program',
    { cenik: podvrh, cenikProj: ZC.zkusebniCenikProj(), slevy: { minMarze: 0.1 } }, cAdmin);
  test('B55: zveřejnění s vynechanými odchylkami server odmítne (400)',
    odpVynechane.status === 400, 'vrátil ' + odpVynechane.status);
  const telo = await odpVynechane.json();
  test('B55: a řekne, že jde o shodu se zahraniční řadou', telo.kod === 'shoda', telo.kod);
  test('B55: a vypíše konkrétní položky', (telo.polozky || []).length === 6,
    (telo.polozky || []).length);

  /* 3) Běžné zveřejnění musí jít dál — pojistka nesmí zamknout ceník. */
  const bezne = await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), zahranicni: odchylky,
      slevy: { minMarze: 0.1 } }, cAdmin);
  test('B55: běžné zveřejnění jde dál', bezne.status === 200, 'vrátil ' + bezne.status);
}

/* ---------- DODATKOVÉ TEXTY POLOŽEK PRO CELOU APLIKACI ----------
 * (zadání J. V. 22. 9. 2026)
 *
 * „Texty, které jako administrátor zadám, mají zůstat v aplikaci uložené.
 * Ostatní uživatelé je mohou v případě potřeby upravovat, ale jen admin je
 * může zadat, resp. trvale přepisovat."
 *
 * Trvalé uložení je tahle cesta; úprava „jen pro svou zakázku" se odehrává
 * v ceníku zakázky a na server nejde vůbec, takže ji tady není co měřit.
 * Matice práv výš hlídá, kdo smí zapisovat; tenhle blok měří, co se uloží. */
{
  const ulozeni = await post(popisy, 'http://x/api/popisy',
    { texty: { 'Sklo SKN 176 (Ug=1,1) (EXT)': 'Provedení vnějších skel opláštění výtahové šachty' } },
    cAdmin);
  test('texty: administrátor uloží text pro celou aplikaci', ulozeni.status === 200,
    'vrátil ' + ulozeni.status);

  /* Přečíst je musí i obchodník — při jeho přihlášení se vlévají do
   * výchozího ceníku, jinak by text viděl jen ten, kdo ho napsal. */
  const cteni = await (await get(popisy, 'http://x/api/popisy', cObch)).json();
  test('texty: přečte je i obchodník',
    cteni.ok && cteni.popisy && cteni.popisy.texty['Sklo SKN 176 (Ug=1,1) (EXT)']
      === 'Provedení vnějších skel opláštění výtahové šachty', JSON.stringify(cteni.popisy));
  test('texty: u záznamu stojí, kdo a kdy ho uložil',
    !!cteni.popisy.kdo && /^\d{4}-\d{2}-\d{2}T/.test(cteni.popisy.kdy), JSON.stringify(cteni.popisy));

  /* Očista běží NA SERVERU, ne jen v prohlížeči: klient se dá obejít. */
  const dlouhy = 'a'.repeat(1000);
  await post(popisy, 'http://x/api/popisy',
    { texty: { 'X': dlouhy, 'Prázdný': '   ', 'Číslo': 7 } }, cAdmin);
  const po = (await (await get(popisy, 'http://x/api/popisy', cAdmin)).json()).popisy.texty;
  test('texty: server zkrátí příliš dlouhý text', po['X'] && po['X'].length === 300, (po['X'] || '').length);
  test('texty: prázdný text se neuloží', !('Prázdný' in po), JSON.stringify(po));
  test('texty: nepsaná hodnota se neuloží', !('Číslo' in po), JSON.stringify(po));

  /* Smazání textu = poslat mapu bez něj. Nesmí zůstat viset prázdný klíč.
   * Od 25. 9. 2026 smí celá mapa mazat jen s razítkem posledního stavu
   * (`ocekavaneKdy`) — mapa bez razítka jen doplňuje (texty se ztrácely,
   * viz blok DODATKOVÉ TEXTY SE NEZTRÁCEJÍ). */
  const bezRazitka = await post(popisy, 'http://x/api/popisy', { texty: {} }, cAdmin);
  const zustalo = (await (await get(popisy, 'http://x/api/popisy', cAdmin)).json()).popisy;
  test('texty: prázdná mapa BEZ razítka nic nesmaže',
    bezRazitka.status === 200 && Object.keys(zustalo.texty).length > 0, JSON.stringify(zustalo.texty));
  await post(popisy, 'http://x/api/popisy', { texty: {}, ocekavaneKdy: zustalo.kdy }, cAdmin);
  const prazdno = (await (await get(popisy, 'http://x/api/popisy', cAdmin)).json()).popisy.texty;
  test('texty: prázdnou mapou se text zruší', Object.keys(prazdno).length === 0, JSON.stringify(prazdno));
}

/* ---------- JAZYKOVÉ VARIANTY DODATKOVÝCH TEXTŮ (#379, nález K18-N96) ----------
 * (1. 10. 2026)
 *
 * Ručně psaný dodatkový text slovník nezná, takže v cizojazyčné nabídce
 * zůstával česky. Administrátor k němu teď vyplní EN/DE/FR. Server hlídá
 * totéž co u českého textu: kdo smí zapisovat (jen administrátor), tvar
 * (jen en/de/fr, jen řetězce), řídicí znaky a strop délky — a varianta bez
 * českého textu se neuloží. Texty jsou smyšlené. */
{
  const K = 'Ukázková položka N96';
  const cti = async (c) => (await (await get(popisy, 'http://x/api/popisy', c || cAdmin)).json()).popisy;
  const r1 = await post(popisy, 'http://x/api/popisy', { klic: K, text: 'Ukázkový dodatek SKN',
    jazyky: { en: 'Sample addendum', de: 'Beispiel\u0007zusatz\nSKN', fr: 7, it: 'testo', cz: 'x' } }, cAdmin);
  const p1 = await cti(cObch);
  const j1 = (p1 && p1.jazyky && p1.jazyky[K]) || {};
  test('N96 texty: administrátor uloží jazykové varianty a přečte je i obchodník',
    r1.status === 200 && j1.en === 'Sample addendum', JSON.stringify(p1 && p1.jazyky));
  test('N96 texty: jen klíče en/de/fr a jen řetězce (fr: 7, it, cz se zahodí)',
    JSON.stringify(Object.keys(j1).sort()) === '["de","en"]', JSON.stringify(j1));
  test('N96 texty: řídicí znaky pryč, zalomení řádku → mezera', j1.de === 'Beispielzusatz SKN', JSON.stringify(j1));

  await post(popisy, 'http://x/api/popisy', { klic: K, jazyky: { fr: 'f'.repeat(1000) } }, cAdmin);
  const p2 = await cti();
  test('N96 texty: zápis jedné varianty bez `text` nechá český text i ostatní jazyky',
    p2.texty[K] === 'Ukázkový dodatek SKN' && p2.jazyky[K].en === 'Sample addendum', JSON.stringify(p2));
  test('N96 texty: strop délky varianty jako u českého textu (300)',
    (p2.jazyky[K].fr || '').length === 300, (p2.jazyky[K].fr || '').length);

  await post(popisy, 'http://x/api/popisy', { klic: K, jazyky: { de: '' } }, cAdmin);
  const p3 = await cti();
  test('N96 texty: prázdná varianta jazyka se smaže, ostatní zůstanou',
    !('de' in p3.jazyky[K]) && p3.jazyky[K].en === 'Sample addendum', JSON.stringify(p3.jazyky));

  const r4 = await post(popisy, 'http://x/api/popisy', { klic: 'Položka bez textu N96', jazyky: { en: 'orphan' } }, cAdmin);
  const p4 = await cti();
  test('N96 texty: varianta bez českého textu se neuloží',
    r4.status === 200 && !('Položka bez textu N96' in (p4.jazyky || {})), JSON.stringify(p4.jazyky));

  const ro = await post(popisy, 'http://x/api/popisy', { klic: K, jazyky: { en: 'obchodník' } }, cObch);
  const p5 = await cti();
  test('N96 texty: obchodník varianty pro celou aplikaci nezapíše (403)',
    ro.status === 403 && p5.jazyky[K].en === 'Sample addendum', ro.status);

  await post(popisy, 'http://x/api/popisy', { texty: { [K]: 'Ukázkový dodatek SKN' }, jazyky: 'není objekt' }, cAdmin);
  const p6 = await cti();
  test('N96 texty: celá mapa s nesmyslnými variantami nic nerozbije ani nesmaže',
    p6.jazyky[K] && p6.jazyky[K].en === 'Sample addendum', JSON.stringify(p6.jazyky));

  await post(popisy, 'http://x/api/popisy', { klic: K, text: '' }, cAdmin);
  const p7 = await cti();
  test('N96 texty: smazání českého textu vezme varianty s sebou',
    !(K in p7.texty) && !(K in (p7.jazyky || {})), JSON.stringify(p7));
}

/* ---------- B54: SERVER BEZ ADRESY HLAVNÍHO ÚČTU ----------
 * (bezpečnostní audit 22. 9. 2026)
 *
 * Všechny ochrany hlavního účtu jsou psané jako `email === ADMIN_EMAIL`.
 * Když proměnná prostředí chybí, konstanta je prázdná a nerovná se jí žádná
 * skutečná adresa — ochrany tím TIŠE PŘESTANOU PLATIT a vedlejší správce smí
 * hlavnímu účtu změnit roli, vypnout ho, smazat ho i přepsat mu podpis.
 *
 * Tahle větev do 22. 9. 2026 v testech NIKDY NEBĚŽELA: CI i mutační běh
 * proměnnou vždy dosadí (`mutace.mjs` ji dokonce doplní, když chybí), takže
 * se chyba v nastavení nedala odhalit ničím jiným než provozem.
 *
 * Správné chování: chráněné cesty se neobsluhují (503). Přihlášení a změna
 * VLASTNÍHO hesla musí jít dál — bez nich by se závada nedala opravit
 * zevnitř. */
{
  const puvodni = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = '';

  const rRole = await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'role', email: 'terc@example.com', role: 'Administrátor' }, cAdmin);
  test('B54: bez ADMIN_EMAIL server odmítne změnu role (503)',
    rRole.status === 503, 'vrátil ' + rRole.status);
  test('B54: a řekne, že chybí nastavení, ne že chybí právo',
    /ADMIN_EMAIL|hlavního administrátorského/.test(JSON.stringify(await rRole.json())));

  test('B54: bez ADMIN_EMAIL server odmítne smazání účtu (503)',
    (await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'smaz', email: 'terc@example.com' }, cAdmin)).status === 503);
  test('B54: bez ADMIN_EMAIL server odmítne reset cizího hesla (503)',
    (await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'heslo', email: 'terc@example.com', heslo: 'NoveHeslo123' }, cAdmin)).status === 503);
  test('B54: bez ADMIN_EMAIL server odmítne zásah do cizího podpisu (503)',
    (await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'podpis', email: 'terc@example.com', obrazek: '' }, cAdmin)).status === 503);
  test('B54: bez ADMIN_EMAIL server odmítne seznam uživatelů (503)',
    (await get(uzivatele, 'http://x/api/uzivatele', cAdmin)).status === 503);
  test('B54: bez ADMIN_EMAIL server odmítne obnovu ze zálohy (503)',
    (await post(obnova, 'http://x/api/obnova', { faze: 'zahaj', nahled: true }, cAdmin)).status === 503);

  /* A co musí jít dál: bez tohohle by oprava zavřela i cestu k nápravě.
   * Schválně se zkouší se ŠPATNÝM starým heslem — odpověď „staré heslo
   * nesouhlasí" dokládá, že požadavek pojistkou prošel, a přitom se nezmění
   * heslo ani jeho verze (ta by zneplatnila relaci a další testy by padaly
   * na 401 z jiného důvodu, než který měří tenhle blok). */
  const rMoje = await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'mojeheslo', stare: 'Urcite.Spatne.Heslo', nove: 'JineHeslo123' }, cAdmin);
  test('B54: změna VLASTNÍHO hesla jde i bez ADMIN_EMAIL',
    rMoje.status !== 503, 'vrátil ' + rMoje.status);
  test('B54: a dojde až ke kontrole starého hesla',
    /staré heslo/i.test(JSON.stringify(await rMoje.json())));

  /* POJISTKA PROTI PRÁZDNÉMU TESTU: s doplněnou proměnnou se tytéž cesty
   * musí chovat normálně. Jinak by 503 mohla pocházet odkudkoli jinud.
   *
   * Vrací se PŘESNĚ původní stav (nález T5 revize v22.9.9): nenastavená
   * proměnná zůstane nenastavená. `process.env.X = undefined` totiž zapíše
   * ŘETĚZEC 'undefined' — neprázdnou „adresu", se kterou by další bloky
   * běžely proti jinému nastavení, než jaké sada dostala. */
  const vratPromennou = (nazev, hodnota) => {
    if (hodnota === undefined) delete process.env[nazev]; else process.env[nazev] = hodnota;
  };
  vratPromennou('KNG_ZKOUSKA_T5', undefined);
  test('T5: vrácení nenastavené proměnné ji nechá nenastavenou (ne řetězec „undefined")',
    !('KNG_ZKOUSKA_T5' in process.env));
  vratPromennou('ADMIN_EMAIL', puvodni);
  test('B54: s nastavenou ADMIN_EMAIL seznam uživatelů zase jde',
    (await get(uzivatele, 'http://x/api/uzivatele', cAdmin)).status === 200);
  const rRoleZpet = await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'role', email: 'terc@example.com', role: 'Vedoucí' }, cAdmin);
  test('B54: a změna role zase projde', rRoleZpet.status === 200, 'vrátil ' + rRoleZpet.status);
}

console.log(`\n${ok} prošlo, ${fail} selhalo`);
if (fail) { console.log('\nSelhalo:\n - ' + selhalo.join('\n - ')); }
process.exit(fail ? 1 : 0);
