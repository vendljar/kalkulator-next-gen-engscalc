/* ============================================================
 * SPOLEČNÁ PŘÍPRAVA KŘÍŽOVÉ MATICE OPRÁVNĚNÍ (netlify/test_prava_*.mjs)
 *
 * ZT (8. 12. 2026): sada test_prava.mjs (1 091 ověření) je rozdělená na
 * části podle oblastí — mutace serveru tak pouští jen malou část místo
 * celých ~16 s. Tady je to, co měla původní sada na začátku: náhradní
 * úložiště, přihlášení, účty všech rolí, firma, ceník a uložená zakázka.
 * Každá část si modul importuje a dostane vlastní čerstvý stav (každá sada
 * běží ve vlastním procesu). Soubor nezačíná na test_, takže se sám jako
 * sada nespouští. Souhrn „N prošlo, M selhalo" vypíše konec().
 * Původní hlavička sady (proč matice existuje) je v test_prava_matice.mjs.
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


/* Zamčení a načtení zakázky jako v aplikaci (B59) — používají části „zámek" i „cena". */
const JEKLY_T = require('../src/jekly.json');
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

/* Stav nastavení po oddílech ceny (v původní sadě ř. 1940–1949 a 2429–2430):
 * části, které v původní sadě běžely až po nich, ho potřebují (slevy schválené
 * vedoucím do 10 %, katalog trvalých položek). */
export async function stavPoCene() {
  const NAST_374 = { minMarze: 0, stropy: { 'Obchodník': 0.03, 'Vedoucí': 0.10, 'Administrátor': 1 } };
  const KAT_374 = { verze: 1, seq: 2, polozky: { hrubaOck: [{ kid: 'k1', nazev: 'Trvalá položka 374', mnozstvi: 1, cena: 10000 }],
    atyp: [], oplasteni: [], volitelne: [], rezie: [], spojovaci: [], lakovani: [],
    priplatky: [{ kid: 'k2', nazev: 'Trvalý příplatek 374', mnozstvi: 1, cena: 5000 }] } };
  await post(program, 'http://x/api/program',
    { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(), katalog: KAT_374, slevy: NAST_374 }, cAdmin);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: {} }, cAdmin);
  await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), slevy: { ...NAST_374, minMarze: 0 } }, cAdmin);
}

/* Souhrn části ve tvaru, který čte mutace.mjs („N prošlo, M selhalo"). */
export function konec() {
  console.log(`\n${ok} prošlo, ${fail} selhalo`);
  if (fail) { console.log('\nSelhalo:\n - ' + selhalo.join('\n - ')); }
  process.exit(fail ? 1 : 0);
}

export {
  pamet, prihlaseni, odhlaseni, ja, uzivatele, program, firma, funkceFn, zakazky, vypocet, zaloha, zalohaNocniBeh, NOVA_NOC, zalohaNocni, zalohaVynuceno, obnova, zdravi, zobrazeni, popisy, slovnikFn, controllingFn, controllingExportFn, zakazniciFn, zakazniciZeZakazekFn, schvalovaniFn, sablonyFn, analytikaFn, pdPole, pdDealy, pdDeal, pdNanecistoFn, pdWebhookFn, pdVazbaFn, pdOrganizaceFn, pdProdejFn, pdOdeslaniFn, pdZakaznikFn, pdNeprenesFn, zalohaDiskFn, pdStavFn, pripominkyFn, configNocni, ADMIN_EMAIL, ROLE, POKUSY_MAX, POKUSY_IP_MAX, zpozdeniMs, pokusyReset, uloziste, PODPIS_ULOZISTE, aktivitaDobehni, createHmac, readFileSync, readdirSync, dirname, resolve, fileURLToPath, createRequire, KOREN, require, ANALYTIKA_MAX_KLIC_ZNAKU, ANALYTIKA_MAX_HODNOTA, zk, ZC, fmod, CEN, zam, katalogAplikujNode, zamkniJakoAplikace, test, doplnRazitko, post, get, smaz, prihlas, cAdmin, HESLO_ADMIN, UCTY, FIRMA, cenikJinak, cenikPlatnyTed, ROZMERY_TEST, zakazkaCislo, ulozena, JEKLY_T, zakazkaSCeny, odesliB59, nactiB59,
};
