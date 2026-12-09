/* ============================================================
 * MATICE OPRÁVNĚNÍ — zámek odeslané nabídky (B53, B59, RJ, P6)
 *
 * ZT (8. 12. 2026): část rozdělené sady test_prava.mjs (řádky 1046–1419
 * původního souboru). Společná příprava je v netlify/pomoc_prava.mjs.
 * Spouští se `node netlify/test_prava_zamek.mjs`.
 * ============================================================ */

import {
  konec, JEKLY_T, UCTY, get, nactiB59, odesliB59, pamet, post, require, test, zakazkaCislo, zakazkaSCeny, zakazky, zam, zamkniJakoAplikace, zdravi,
} from './pomoc_prava.mjs';
/* Cookie obchodníka z přípravy (v původní sadě definovaná v oddílu RELACE). */
const cObch = UCTY['Obchodník'].cookie;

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
const VERZE_SERVERU = (await (await get(zdravi, 'http://x/api/zdravi')).json()).verze;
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


konec();
