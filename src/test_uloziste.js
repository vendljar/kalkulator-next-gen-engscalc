/* Test – složková databáze zakázek (uloziste.js).
 *
 * Testuje se model, ne souborové API: výběr složky a zápis na disk umí
 * jen prohlížeč a ověřily ho sondy (pokus_db*.mjs) plus zkušební stránka
 * na uživatelově počítači. Tady jde o pravidla, na kterých to stojí –
 * jak se jmenuje soubor, co se ještě považuje za zakázku, co drží
 * rejstřík a kdy se soubor nesmí přepsat kvůli uzamčené nabídce.
 *
 * Konvence projektu: prohlížeč má jeden jmenný prostor, Node ne. Funkce
 * sdílené mezi moduly se musí globalizovat ručně, jinak guardy
 * `typeof fn === 'function'` tiše spadnou do záložní větve a test by
 * ověřoval jinou cestu kódem, než jaká poběží v aplikaci. */
const eng = require('./engine.js');
const ZC = require('./zkusebni_cenik.js');
global.vypocet = eng.vypocet; global.DEFAULT_ZADANI = eng.DEFAULT_ZADANI; global.DEFAULT_CENIK = ZC.zkusebniCenik();
const ep = require('./engine_proj.js');
global.DEFAULT_ZADANI_PROJ = ep.DEFAULT_ZADANI_PROJ; global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
const tsm = require('./techspec.js');
global.TECHSPEC_DEF = tsm.TECHSPEC_DEF; global.tsHodnota = tsm.tsHodnota; global.DEFAULT_TECHSPEC = tsm.DEFAULT_TECHSPEC;
const sl = require('./sleva.js');
global.slevaPodil = sl.slevaPodil; global.slevaDefault = sl.slevaDefault;
const zk = require('./zakazka.js');
global.novaVarianta = zk.novaVarianta; global.novaVariantaData = zk.novaVariantaData;
global.aktivniVarianta = zk.aktivniVarianta; global.ridiciVarianta = zk.ridiciVarianta;
global.hlavickaVyplneno = zk.hlavickaVyplneno; global.ZAK_CISLO_PREDLOHA = zk.ZAK_CISLO_PREDLOHA;
const zm = require('./zamek.js');
global.zajistiZamek = zm.zajistiZamek; global.variantaCislo = zm.variantaCislo;
global.variantaUzamcena = zm.variantaUzamcena; global.zamekInfo = zm.zamekInfo;
global.dokumentZamyka = zm.dokumentZamyka; global.dokumentPopis = zm.dokumentPopis;
const sez = require('./seznam.js');
global.seznamNorm = sez.seznamNorm; global.seznamSlova = sez.seznamSlova;

const { novaZakazka } = zk;
const { zamkniVariantu, odemkniVariantu, klonujVariantu } = zm;
const U = require('./uloziste.js');
const { uloJmenoSouboru, uloJeZakazkovySoubor, uloKlicSouboru,
        uloRejstrikZaznam, uloRejstrikNormalizuj, uloRejstrikSloucit,
        uloRejstrikOdeber, uloRejstrikSerad, uloHledej,
        uloKontrolaZamku, uloProblemPopis, uloKolize, uloRazitko,
        uloRazitkoNove, ULO_REJSTRIK_SOUBOR,
        uloIdBezpecne, uloIdProblemy, uloOdemceniPribylo, uloIdProblemyText, uloKidProblemyProgramu,
        uloZalohaRozhodni, uloZalohaStariDni, ULO_ZALOHA_STARI_DNI,
        uloZalohaSmiPrepsat } = U;

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, info || ''); } };

const zakazka = (cislo, opts) => {
  opts = opts || {};
  const z = novaZakazka();
  if (cislo != null) z.cislo = cislo;
  if (opts.nazevAkce != null) z.nazevAkce = opts.nazevAkce;
  if (opts.objednatel != null) z.objednatel = opts.objednatel;
  if (opts.datum != null) z.datum = opts.datum;
  if (opts.adresa != null) z.adresa = opts.adresa;
  return z;
};

/* ---------- 1) jméno souboru ---------- */

test('číslo zakázky dá čisté jméno souboru',
  uloJmenoSouboru(zakazka('2026 - OPR - CN - 0500')) === '2026-OPR-CN-0500.json',
  uloJmenoSouboru(zakazka('2026 - OPR - CN - 0500')));

test('diakritika a lomítka ve jménu nepřežijí',
  uloJmenoSouboru(zakazka('2026/OPR Žďár – CN 12')) === '2026-OPR-Zdar-CN-12.json',
  uloJmenoSouboru(zakazka('2026/OPR Žďár – CN 12')));

test('tečka přípony varianty zůstává (číslování #17)',
  uloKlicSouboru('2026 - OPR - CN - 0500.2') === '2026-OPR-CN-0500.2',
  uloKlicSouboru('2026 - OPR - CN - 0500.2'));

const bezCisla = zakazka(null, { datum: '2026-07-30' });
test('zakázka s nevyplněnou předlohou čísla dostane náhradní jméno',
  /^bez-cisla-2026-07-30-v[A-Za-z0-9]+\.json$/.test(uloJmenoSouboru(bezCisla)),
  uloJmenoSouboru(bezCisla));

test('dvě nevyplněné zakázky se nepřepíšou navzájem',
  uloJmenoSouboru(zakazka(null, { datum: '2026-07-30' })) !== uloJmenoSouboru(bezCisla));

test('jméno vyrobené z čísla projde vlastním filtrem',
  uloJeZakazkovySoubor(uloJmenoSouboru(zakazka('2026 - OPR - CN - 0500'))));

test('náhradní jméno bez čísla projde vlastním filtrem',
  uloJeZakazkovySoubor(uloJmenoSouboru(bezCisla)));

/* ---------- 2) co je a co není soubor zakázky ---------- */

test('běžný soubor zakázky projde', uloJeZakazkovySoubor('2026-OPR-CN-0500.json'));
test('velké .JSON projde taky', uloJeZakazkovySoubor('2026-OPR-CN-0500.JSON'));
test('rejstřík se za zakázku nepovažuje', !uloJeZakazkovySoubor(ULO_REJSTRIK_SOUBOR));
test('soubor bez přípony neprojde', !uloJeZakazkovySoubor('2026-OPR-CN-0500'));
test('jiná přípona neprojde', !uloJeZakazkovySoubor('2026-OPR-CN-0500.txt'));
test('dočasný soubor synchronizace neprojde', !uloJeZakazkovySoubor('.tmp-0500.json'));
test('prázdné jméno neprojde', !uloJeZakazkovySoubor('.json'));
test('konfliktní kopie z Disku Google neprojde',
  !uloJeZakazkovySoubor('2026-OPR-CN-0500 (konfliktní kopie počítače notebook-jv 2026-07-30).json'));
test('kopie s pořadím v závorce neprojde', !uloJeZakazkovySoubor('2026-OPR-CN-0500 (1).json'));
test('mezera ve jménu neprojde', !uloJeZakazkovySoubor('2026 OPR CN 0500.json'));
test('null neprojde', !uloJeZakazkovySoubor(null));

/* ---------- 3) záznam v rejstříku ---------- */

const z1 = zakazka('2026 - OPR - CN - 0500', { nazevAkce: 'Výtah Ostrava', objednatel: 'Novák s.r.o.', datum: '2026-07-20' });
klonujVariantu(z1, z1.varianty[0].id);
zamkniVariantu(z1.varianty[0], { typ: 'nabidka', cislo: '2026 - OPR - CN - 0500' });
const r1 = uloRejstrikZaznam(z1, { razitko: '2026-07-30T10:00:00.000Z' });

test('záznam nese soubor, číslo, akci a objednatele',
  r1.soubor === '2026-OPR-CN-0500.json' && r1.cislo === '2026 - OPR - CN - 0500'
  && r1.nazevAkce === 'Výtah Ostrava' && r1.objednatel === 'Novák s.r.o.' && r1.datum === '2026-07-20',
  JSON.stringify(r1));
test('záznam počítá varianty i odeslané', r1.variant === 2 && r1.odeslane === 1, JSON.stringify(r1));
test('záznam přebírá razítko zápisu', r1.upraveno === '2026-07-30T10:00:00.000Z');
test('v záznamu nejsou žádné částky',
  !Object.keys(r1).some(k => /cena|castka|celkem|marze|naklad|sleva/i.test(k)), Object.keys(r1).join(','));
test('nevyplněná předloha čísla se do rejstříku nepíše',
  uloRejstrikZaznam(zakazka(null)).cislo === '');
test('bez razítka se vezme poslední úprava varianty',
  uloRejstrikZaznam(zakazka('2026 - OPR - CN - 1')).upraveno !== '');

/* ---------- 4) rejstřík: normalizace, slučování, odebírání ---------- */

test('z null je prázdný rejstřík', uloRejstrikNormalizuj(null).length === 0);
test('z textu je prázdný rejstřík', uloRejstrikNormalizuj('{}').length === 0);
test('obal { zakazky: [...] } se rozbalí',
  uloRejstrikNormalizuj({ zakazky: [{ soubor: 'a.json' }] }).length === 1);
test('záznam bez souboru se zahodí',
  uloRejstrikNormalizuj([{ cislo: 'x' }, null, 7, { soubor: 'a.json' }]).length === 1);
test('chybějící pole se doplní na prázdná',
  (() => { const z = uloRejstrikNormalizuj([{ soubor: 'a.json' }])[0];
           return z.cislo === '' && z.variant === 0 && z.odeslane === 0 && z.upraveno === ''; })());
test('nesmyslný počet variant se srovná na nulu',
  uloRejstrikNormalizuj([{ soubor: 'a.json', variant: 'pět' }])[0].variant === 0);

let R = uloRejstrikSloucit([], r1);
test('sloučení do prázdného rejstříku přidá záznam', R.length === 1);
R = uloRejstrikSloucit(R, uloRejstrikZaznam(z1, { razitko: '2026-07-30T11:00:00.000Z' }));
test('opakované uložení téže zakázky záznam přepíše, nezdvojí',
  R.length === 1 && R[0].upraveno === '2026-07-30T11:00:00.000Z', JSON.stringify(R));
const z2 = zakazka('2026 - OPR - CN - 0501', { nazevAkce: 'Šachta Brno', objednatel: 'Dvořák a syn', datum: '2026-07-25' });
R = uloRejstrikSloucit(R, uloRejstrikZaznam(z2, { razitko: '2026-07-29T08:00:00.000Z' }));
test('jiná zakázka se přidá vedle', R.length === 2);
test('sloučení nemění vstupní pole', uloRejstrikSloucit(R, uloRejstrikZaznam(zakazka('2026 - OPR - CN - 0502'))).length === 3 && R.length === 2);
test('odebrání smaže právě jeden záznam',
  uloRejstrikOdeber(R, '2026-OPR-CN-0501.json').length === 1);
test('odebrání neznámého souboru nic neudělá',
  uloRejstrikOdeber(R, 'neexistuje.json').length === 2);

test('řazení dá nejnovější nahoru',
  uloRejstrikSerad(R)[0].soubor === '2026-OPR-CN-0500.json', JSON.stringify(uloRejstrikSerad(R)));

/* ---------- 5) hledání ---------- */

test('prázdný dotaz vrátí všechno', uloHledej(R, '').length === 2);
test('hledání podle čísla', uloHledej(R, '0501').length === 1);
test('hledání podle objednatele bez diakritiky',
  uloHledej(R, 'dvorak').length === 1, JSON.stringify(uloHledej(R, 'dvorak')));
test('hledání podle akce s diakritikou', uloHledej(R, 'Šachta').length === 1);
test('dvě slova musí sedět obě', uloHledej(R, 'brno dvorak').length === 1);
test('dvě slova z různých zakázek nevrátí nic', uloHledej(R, 'brno novak').length === 0);
test('neznámé slovo nevrátí nic', uloHledej(R, 'xyz').length === 0);

/* ---------- 5b) adresa stavby v rejstříku a v hledání (P15 / K16-N85, 25. 9. 2026) ----------
 * Obchodník hledá zakázku podle místa („ta na Kornpfortstraße"), ne podle
 * čísla. Rejstřík adresu stavby nenesl, takže ji hledání nemohlo najít. */
{
  const za = zakazka('2026 - OPR - CN - 0510', { nazevAkce: 'Bytový dům', objednatel: 'Stavby a. s.',
    datum: '2026-07-26', adresa: 'Kornpfortstraße 12, Koblenz' });
  const ra = uloRejstrikZaznam(za, { razitko: '2026-07-31T08:00:00.000Z' });
  test('P15: záznam rejstříku nese adresu stavby', ra.adresa === 'Kornpfortstraße 12, Koblenz', JSON.stringify(ra));
  test('P15: adresa přežije normalizaci', uloRejstrikNormalizuj([ra])[0].adresa === 'Kornpfortstraße 12, Koblenz');
  const RA = uloRejstrikSloucit(R, ra);
  test('P15: hledání podle adresy stavby (malými, bez diakritiky)', uloHledej(RA, 'kornpfortstra').length === 1,
    JSON.stringify(uloHledej(RA, 'kornpfortstra')));
  /* Německé „ß" se píše i jako „ss" — obojí musí najít totéž. */
  test('P15: „strasse" najde „Straße" i naopak', uloHledej(RA, 'kornpfortstrasse').length === 1
    && uloHledej(RA, 'Kornpfortstraße').length === 1, JSON.stringify(uloHledej(RA, 'kornpfortstrasse')));
  test('P15: hledání podle města z adresy', uloHledej(RA, 'koblenz').length === 1);
  test('P15: slovo z adresy se kombinuje s ostatními poli', uloHledej(RA, 'koblenz stavby').length === 1
    && uloHledej(RA, 'koblenz dvorak').length === 0);
  test('P15: zakázka bez adresy má v záznamu prázdnou adresu (ne chybějící)',
    uloRejstrikZaznam(zakazka('2026 - OPR - CN - 0511')).adresa === '');
  /* Starší záznamy adresu nemají — server je doplní postupně, takže je musí
   * umět odlišit od záznamu, jehož zakázka adresu prázdnou opravdu má. */
  const stary = uloRejstrikNormalizuj([{ soubor: 'stary.json', cislo: 'x' }])[0];
  test('P15: starší záznam bez adresy zůstane po normalizaci BEZ klíče adresa', !('adresa' in stary), JSON.stringify(stary));
  test('P15: uloRejstrikBezAdresy vrátí starší záznamy (bez nových i prázdných)',
    JSON.stringify(U.uloRejstrikBezAdresy([{ soubor: 'stary.json' }, ra, { soubor: 'prazdna.json', adresa: '' }]))
      === JSON.stringify(['stary.json']));
  test('P15: uloRejstrikBezAdresy bere nejvýš zadaný počet',
    U.uloRejstrikBezAdresy([{ soubor: 'a.json' }, { soubor: 'b.json' }, { soubor: 'c.json' }], 2).length === 2);
}

/* ---------- 6) pojistka na uzamčené varianty ---------- */

const naDisku = () => JSON.parse(JSON.stringify(z1));

test('shodná zakázka projde', uloKontrolaZamku(naDisku(), naDisku()).ok);

const bezZamcene = naDisku();
bezZamcene.varianty = bezZamcene.varianty.filter(v => !v.zamek);
let k = uloKontrolaZamku(naDisku(), bezZamcene);
test('zmizelá uzamčená varianta se pozná',
  !k.ok && k.problemy.length === 1 && k.problemy[0].duvod === 'chybi', JSON.stringify(k));
test('problém nese číslo varianty', k.problemy[0].cislo === '2026 - OPR - CN - 0500', JSON.stringify(k.problemy[0]));
test('popis problému je věta v češtině', /uzamčená varianta/.test(uloProblemPopis(k.problemy[0])), uloProblemPopis(k.problemy[0]));

const potichuOdemcena = naDisku();
potichuOdemcena.varianty[0].zamek = null;
k = uloKontrolaZamku(naDisku(), potichuOdemcena);
test('tiše ztracený zámek se pozná',
  !k.ok && k.problemy[0].duvod === 'odemcena', JSON.stringify(k));

const radneOdemcena = naDisku();
test('řádné odemčení správcem projde',
  odemkniVariantu(radneOdemcena.varianty[0], { jeAdmin: true, duvod: 'chyba v ceně, po dohodě se zákazníkem' }).ok
  && uloKontrolaZamku(naDisku(), radneOdemcena).ok,
  JSON.stringify(uloKontrolaZamku(naDisku(), radneOdemcena)));

const prepsanyZamek = naDisku();
prepsanyZamek.varianty[0].zamek.otisk = { ockZaklad: 1 };
k = uloKontrolaZamku(naDisku(), prepsanyZamek);
test('změněný otisk odeslaných částek se pozná',
  !k.ok && k.problemy[0].duvod === 'zmenena', JSON.stringify(k));

/* ZMRAZENÝ VÝSLEDEK JE SOUČÁSTÍ ZÁMKU (nález B53, audit 22. 9. 2026).
 *
 * Od 15. 9. 2026 si zámek vedle souhrnného `otisk` drží CELÝ výsledek
 * výpočtu a dokumenty i přehledy berou částky odtud. Do klíče se ale
 * nepočítal, takže dvě varianty lišící se POUZE ve `vysledek` měly klíč
 * shodný a přepsání částek už odeslané nabídky neprošlo nikde. */
const sVysledkem = naDisku();
sVysledkem.varianty[0].zamek.vysledek = { ock: { souhrn: { zakladCena: 912000, celkem: 1103520 } } };
test('shodný zmrazený výsledek projde',
  uloKontrolaZamku(sVysledkem, JSON.parse(JSON.stringify(sVysledkem))).ok);

const prepsanyVysledek = JSON.parse(JSON.stringify(sVysledkem));
prepsanyVysledek.varianty[0].zamek.vysledek.ock.souhrn.zakladCena = 1;
k = uloKontrolaZamku(sVysledkem, prepsanyVysledek);
test('přepsaná částka ve zmrazeném výsledku se pozná (B53)',
  !k.ok && k.problemy[0].duvod === 'zmenena', JSON.stringify(k));

/* Pojistka proti prázdnému testu: podvrh se smí lišit VÝHRADNĚ ve zmrazeném
 * výsledku. Kdyby se lišil i jinde, chytila by ho jiná kontrola a tenhle
 * test by B53 neměřil. */
const bezVysledku = (z) => {
  const c = JSON.parse(JSON.stringify(z));
  c.varianty.forEach(v => { if (v.zamek) delete v.zamek.vysledek; });
  return JSON.stringify(c);
};
test('podvrh se liší jedině ve zmrazeném výsledku',
  bezVysledku(sVysledkem) === bezVysledku(prepsanyVysledek));

/* Zámky pořízené před 15. 9. 2026 `vysledek` nemají. Klíč se skládá čerstvě
 * pro obě strany porovnání, takže jim chybějící pole nic nerozbije. */
const starsiZamek = JSON.parse(JSON.stringify(sVysledkem));
starsiZamek.varianty.forEach(v => { if (v.zamek) delete v.zamek.vysledek; });
test('starší zámek bez zmrazeného výsledku projde',
  uloKontrolaZamku(starsiZamek, JSON.parse(JSON.stringify(starsiZamek))).ok);

const zmenenaNezamcena = naDisku();
zmenenaNezamcena.varianty[1].nazev = 'Přejmenováno';
test('změna nezamčené varianty nevadí', uloKontrolaZamku(naDisku(), zmenenaNezamcena).ok);

test('prázdný soubor na disku nic neblokuje', uloKontrolaZamku(null, naDisku()).ok);

/* ---------- 7) kolize souběžného zápisu ---------- */

test('nic na disku není kolize', uloKolize(null, '').kolize === false);
const sRazitkem = naDisku(); sRazitkem.uloRazitko = '2026-07-30T09:00:00.000Z';
test('shodné razítko není kolize', uloKolize(sRazitkem, '2026-07-30T09:00:00.000Z').kolize === false);
test('jiné razítko je kolize', uloKolize(sRazitkem, '2026-07-30T08:00:00.000Z').kolize === true);
test('soubor, který jsme odsud nenačetli, je taky kolize', uloKolize(sRazitkem, '').kolize === true);
test('kolize hlásí, co je na disku', uloKolize(sRazitkem, '').naDisku === '2026-07-30T09:00:00.000Z');
test('razítko chybí u zakázky uložené ručním exportem', uloRazitko(naDisku()) === '');
test('nové razítko je ISO čas', /^\d{4}-\d{2}-\d{2}T/.test(uloRazitkoNove()));
test('nové razítko lze předat zvenčí', uloRazitkoNove('2026-01-01T00:00:00.000Z') === '2026-01-01T00:00:00.000Z');

/* ---------- 8) záloha rozpracované práce v prohlížeči ----------------
 *
 * Zadání 4. 8. 2026: „odstraň nějakou historickou nabídku, která vždy při
 * spuštění vyžaduje potvrzení o rozpracovanosti nebo zahození". Lišta
 * s dotazem se do teď ukázala pokaždé, když v prohlížeči ležela jakákoli
 * záloha – bez ohledu na to, jak byla stará, jestli už je táž zakázka
 * dávno v databázi a jestli se uživatel minule vyjádřil. Rozhodnutí, kdy
 * má smysl se ptát, patří sem do modelu, aby šlo otestovat bez prohlížeče. */

const TED = '2026-08-04T12:00:00.000Z';
const pred = (dni, hodin) => new Date(Date.parse(TED) - ((dni * 24 + (hodin || 0)) * 3600e3)).toISOString();
const zaloha = (uprav) => Object.assign({
  verze: 1, kdy: pred(0, 1), cislo: '2026 - OPR - CN - 5', nazevAkce: 'Šachta Ostrava',
  zakazka: '{"cislo":"2026 - OPR - CN - 5"}',
}, uprav || {});

test('prázdné úložiště se neptá', uloZalohaRozhodni(null, { ted: TED }).nabidnout === false);
test('záznam bez zakázky se neptá a uklidí se',
  uloZalohaRozhodni({ kdy: TED }, { ted: TED }).smazat === true);

/* #913 PRIH1: záloha patří účtu (z.ucet). Pojistka: před opravou model
 * značku neznal a zálohu jiného účtu nabízel (nabidnout === true). */
{
  const jeho = zaloha({ ucet: 'spravce@priklad.cz' });
  const jiny = uloZalohaRozhodni(jeho, { ted: TED, ucet: 'vedouci.913@priklad.cz' });
  test('#913: záloha jiného účtu se nenabídne a smaže', jiny.nabidnout === false && jiny.smazat === true, jiny);
  const nikdo = uloZalohaRozhodni(jeho, { ted: TED, ucet: '' });
  test('#913: bez přihlášení záloha s účtem čeká (nenabízí, nemaže)', nikdo.nabidnout === false && nikdo.smazat === false, nikdo);
  const tyz = uloZalohaRozhodni(jeho, { ted: TED, ucet: ' Spravce@Priklad.cz ' });
  test('#913: témuž účtu se nabídne (bez ohledu na velikost písmen)', tyz.nabidnout === true, tyz);
  const bez = uloZalohaRozhodni(zaloha(), { ted: TED, ucet: 'vedouci.913@priklad.cz' });
  test('#913: záloha bez značky účtu se řídí dosavadními pravidly', bez.nabidnout === true, bez);
}

const cerstva = uloZalohaRozhodni(zaloha(), { ted: TED });
test('čerstvá rozpracovaná zakázka se nabídne', cerstva.nabidnout === true, JSON.stringify(cerstva));
test('čerstvá záloha se nemaže', cerstva.smazat === false);

const stara = uloZalohaRozhodni(zaloha({ kdy: pred(8) }), { ted: TED });
test('záloha starší než týden se nenabízí', stara.nabidnout === false, JSON.stringify(stara));
test('záloha starší než týden se uklidí sama', stara.smazat === true);
test('týden stará záloha se ještě nabídne',
  uloZalohaRozhodni(zaloha({ kdy: pred(6, 23) }), { ted: TED }).nabidnout === true);

const bezHlavicky = uloZalohaRozhodni(zaloha({ cislo: '', nazevAkce: '' }), { ted: TED });
test('záloha bez čísla i názvu se nenabízí (nedá se poznat, co to je)',
  bezHlavicky.nabidnout === false, JSON.stringify(bezHlavicky));
test('záloha bez čísla i názvu se uklidí', bezHlavicky.smazat === true);
test('stačí název akce, číslo chybět může',
  uloZalohaRozhodni(zaloha({ cislo: '' }), { ted: TED }).nabidnout === true);

const shodna = uloZalohaRozhodni(zaloha(), { ted: TED, otevrena: '{"cislo":"2026 - OPR - CN - 5"}' });
test('záloha shodná s otevřenou zakázkou se nenabízí', shodna.nabidnout === false, JSON.stringify(shodna));
test('záloha shodná s otevřenou zakázkou se ale nemaže', shodna.smazat === false);

const odlozena = uloZalohaRozhodni(zaloha({ kdy: '2026-08-04T09:00:00.000Z' }),
  { ted: TED, odlozeno: '2026-08-04T09:00:00.000Z' });
test('jednou odložená a od té doby nezměněná záloha se už neptá',
  odlozena.nabidnout === false, JSON.stringify(odlozena));
test('odložená záloha se nemaže – uživatel ji nezahodil', odlozena.smazat === false);
test('novější záloha se po odložení té starší zeptá znovu',
  uloZalohaRozhodni(zaloha({ kdy: pred(0, 1) }), { ted: TED, odlozeno: '2026-08-04T09:00:00.000Z' }).nabidnout === true);

test('záloha bez času se posuzuje jako čerstvá (radši se zeptat)',
  uloZalohaRozhodni(zaloha({ kdy: '' }), { ted: TED }).nabidnout === true);
test('nesmyslný čas zálohu nezahodí',
  uloZalohaRozhodni(zaloha({ kdy: 'včera odpoledne' }), { ted: TED }).smazat === false);

/* ---------- 9) kdy smí autosave přepsat zálohu (zadání 19. 8. 2026) ----
 *
 * Po obnovení stránky se online přihlášení a načtení ceníku tiše dotknou
 * čerstvě založené PRÁZDNÉ zakázky – autosave by pak přepsal zálohu
 * s rozpracovanou prací dřív, než uživatel stihne kliknout „Obnovit
 * rozpracovanou kalkulaci". Pravidlo: prázdná zakázka (bez čísla i názvu
 * akce) nesmí přepsat zálohu, která obsah má. */

test('funkce uloZalohaSmiPrepsat existuje', typeof uloZalohaSmiPrepsat === 'function');

test('prázdná nová zakázka NEsmí přepsat zálohu s rozpracovanou prací',
  uloZalohaSmiPrepsat(zaloha(), { cislo: '', nazevAkce: '' }) === false);
test('prázdná nová zakázka nesmí přepsat ani zálohu jen s názvem akce',
  uloZalohaSmiPrepsat(zaloha({ cislo: '' }), { cislo: '', nazevAkce: '' }) === false);
test('prázdná nová zakázka nesmí přepsat ani zálohu jen s číslem',
  uloZalohaSmiPrepsat(zaloha({ nazevAkce: '' }), { cislo: '', nazevAkce: '' }) === false);
test('předloha čísla („zadejte číslo…") se počítá jako nevyplněné číslo',
  uloZalohaSmiPrepsat(zaloha(), { cislo: ZAK_CISLO_PREDLOHA, nazevAkce: '' }) === false);

test('zakázka s číslem smí zálohu přepsat vždy',
  uloZalohaSmiPrepsat(zaloha(), { cislo: '2026 - OPR - CN - 6', nazevAkce: '' }) === true);
test('zakázka s názvem akce smí zálohu přepsat vždy',
  uloZalohaSmiPrepsat(zaloha(), { cislo: '', nazevAkce: 'Šachta Brno' }) === true);

test('prázdnou zálohu smí přepsat i prázdná zakázka (o nic se nepřijde)',
  uloZalohaSmiPrepsat(zaloha({ cislo: '', nazevAkce: '' }), { cislo: '', nazevAkce: '' }) === true);
test('žádná stávající záloha = zapsat se smí',
  uloZalohaSmiPrepsat(null, { cislo: '', nazevAkce: '' }) === true);
test('záznam bez těla zakázky nechrání nic',
  uloZalohaSmiPrepsat({ cislo: '2026 - OPR - CN - 5', nazevAkce: 'X', zakazka: '' },
                      { cislo: '', nazevAkce: '' }) === true);
test('chybějící ctx se bere jako prázdná zakázka (radši nepřepisovat)',
  uloZalohaSmiPrepsat(zaloha(), null) === false);


/* ---------- bezpečnostní audit 22. 8. 2026: B1 (tvar id) a B3 (kdo odemkl) ---- */
console.log('\n--- tvar identifikátorů (B1) ---');
test('běžná id aplikace jsou v povoleném tvaru',
  uloIdBezpecne('v' + Date.now().toString(36) + 'a') && uloIdBezpecne('pz1abc') && uloIdBezpecne('pr_1-2.3'));
test('id se skriptem (apostrof, závorky) je nepřípustné',
  !uloIdBezpecne("x');fetch('/api/zaloha');//") && !uloIdBezpecne('<img onerror=1>') && !uloIdBezpecne(''));
test('id delší než 80 znaků je nepřípustné', !uloIdBezpecne('a'.repeat(81)) && uloIdBezpecne('a'.repeat(80)));
const zakId = { varianty: [{ id: 'v1' }, { id: "v2');alert(1);//" }],
                poznamky: [{ id: 'pz1' }], prilohy: [{ id: 'pr<1>' }], aktivni: 'v1' };
const probl = uloIdProblemy(zakId);
test('uloIdProblemy najde špatnou variantu i přílohu, dobré nechá',
  probl.length === 2 && probl[0].kde === 'varianta' && probl[1].kde === 'příloha', JSON.stringify(probl));
test('čistá zakázka nemá žádný problém s id',
  uloIdProblemy({ varianty: [{ id: 'v1' }], poznamky: [], prilohy: [], aktivni: 'v1' }).length === 0);
test('prázdná zakázka nepadá', uloIdProblemy(null).length === 0 && uloIdProblemy({}).length === 0);
/* B82 (hloubkový test 24. 9. 2026): obsah přílohy jen jako data: adresa. */
{
  const zP = d => ({ varianty: [{ id: 'v1' }], prilohy: [{ id: 'pr1', nazev: 'a.pdf', data: d }], aktivni: 'v1' });
  for (const zle of ['javascript:alert(1)', ' JavaScript:alert(1)', 'https://utocnik.example/x', 'vbscript:x', 'data', 42]) {
    const pr = uloIdProblemy(zP(zle));
    test('B82: příloha s obsahem ' + JSON.stringify(zle) + ' se odmítne', pr.length === 1 && pr[0].duvod === 'priloha', JSON.stringify(pr));
  }
  for (const dobre of ['data:application/pdf;base64,JVBERi0=', 'data:application/octet-stream;base64,AA==',
                       'data:image/png;base64,iVBOR', 'data:text/plain;charset=utf-8;base64,YQ==', 'data:,', '', undefined]) {
    test('B82: příloha s obsahem ' + JSON.stringify(dobre) + ' projde', uloIdProblemy(zP(dobre)).length === 0);
  }
  const t = uloIdProblemyText(uloIdProblemy(zP('javascript:alert(1)')));
  test('B82: odmítnutí řekne proč (ne „identifikátor")', /nepovoleným obsahem/.test(t) && !/identifikátor/.test(t), t);
}

console.log('\n--- přibylé odemčení (B3) ---');
const naDiskuB3 = { varianty: [{ id: 'v1', zamek: { zamceno: true, kdy: 'k', typ: 'nabidka' }, odemceni: [] },
                             { id: 'v2' }] };
const odemknuta = { varianty: [{ id: 'v1', zamek: null, odemceni: [{ kdo: 'x', duvod: 'd' }] }, { id: 'v2' }] };
test('uloOdemceniPribylo vrátí variantu, u které přibyl záznam odemčení',
  uloOdemceniPribylo(naDiskuB3, odemknuta).map(v => v.id).join() === 'v1');
test('beze změny počtu odemčení nevrací nic',
  uloOdemceniPribylo(naDiskuB3, naDiskuB3).length === 0);
test('nová varianta s odemčením (na disku není) se také počítá jako přibylé',
  uloOdemceniPribylo(naDiskuB3, { varianty: [{ id: 'v9', odemceni: [{}] }] }).map(v => v.id).join() === 'v9');
test('uloKontrolaZamku odemčení přes odemceni[] samo propouští (roli hlídá server)',
  uloKontrolaZamku(naDiskuB3, odemknuta).ok === true);

console.log('\n--- kid trvalých položek uvnitř zakázky (B26, 9. 9. 2026) ---');
const zakKid = (proj, ock, sekce) => ({ varianty: [{ id: 'v1', data: {
  ock: { zadani: { vlastniPolozky: ock || {} } },
  proj: { cenik: { vlastniPolozky: proj || {} }, zadani: { sekce: sekce || [] } } } }], aktivni: 'v1' });
test('kid PROJ s apostrofem a závorkou je problém',
  uloIdProblemy(zakKid({ zamereni: [{ kid: "pk1');fetch('/x');//", nazev: 'x' }] })).some(p => /PROJ/.test(p.kde) && /kid/.test(p.kde)));
test('kid OCK se značkou je problém',
  uloIdProblemy(zakKid(null, { hrubaOck: [{ kid: '<img onerror=1>', nazev: 'x' }] })).some(p => /OCK/.test(p.kde)));
test('kid položky sekce projekce se hlídá taky',
  uloIdProblemy(zakKid(null, null, [{ polozky: [{ kid: "a'b", nazev: 'x' }] }])).some(p => /sekce PROJ/.test(p.kde)));
test('odebraný kid (katalogOdebrane) se hlídá',
  uloIdProblemy({ varianty: [{ id: 'v1', data: { ock: { zadani: { katalogOdebrane: ["k1')x("] } } } }] }).some(p => /odebraný/.test(p.kde)));
test('běžné kid (k12, pk3) a prázdný kid ruční položky projdou',
  uloIdProblemy(zakKid({ zamereni: [{ kid: 'pk3', nazev: 'x' }, { kid: '', nazev: 'ruční' }, { nazev: 'bez kid' }] },
    { hrubaOck: [{ kid: 'k12', nazev: 'y' }] })).length === 0);
/* --- B51 (14. 9. 2026): vlastní PŘÍPLATKY nesou kid taky ---
 * Kontrola kryla `vlastniPolozky`, ale `priplatkyVlastni` ne. Klíč odtamtud
 * přitom putuje tlačítkem 📌 do katalogu a do zveřejněného ceníku, takže
 * nepovolený tvar by prošel až tam, kde ho čte celá firma. */
const zakPrip = (pole) => ({ varianty: [{ id: 'v1', data: {
  ock: { zadani: { priplatkyVlastni: pole } } } }], aktivni: 'v1' });
test('B51: kid vlastního příplatku s apostrofem je problém',
  uloIdProblemy(zakPrip([{ kid: "k1');fetch('/x');//", nazev: 'x' }]))
    .some(p => /příplatek/.test(p.kde)),
  JSON.stringify(uloIdProblemy(zakPrip([{ kid: "k1');fetch('/x');//", nazev: 'x' }]))));
test('B51: kid vlastního příplatku se značkou je problém',
  uloIdProblemy(zakPrip([{ kid: '<img onerror=1>', nazev: 'x' }])).some(p => /příplatek/.test(p.kde)));
test('B51: běžný i prázdný kid příplatku projde',
  uloIdProblemy(zakPrip([{ kid: 'k12', nazev: 'x' }, { kid: '', nazev: 'ruční' }, { nazev: 'bez kid' }])).length === 0);
test('B51: chybějící pole příplatků nepadá', uloIdProblemy(zakPrip(undefined)).length === 0);

/* --- B45 (14. 9. 2026): délka názvu sekce PROJ ---
 * Druhá vrstva pod escapováním v dvKrok(). Omezuje se JEN délka, ne znaky:
 * obchodník si sekci smí pojmenovat česky a s interpunkcí. */
const zakSekce = (nazev) => ({ varianty: [{ id: 'v1', data: {
  proj: { zadani: { sekce: [{ key: 's', nazev, polozky: [] }] } } } }], aktivni: 'v1' });
test('B45: název sekce PROJ nad 200 znaků je problém',
  uloIdProblemy(zakSekce('x'.repeat(201))).some(p => /název sekce PROJ/.test(p.kde)));
test('B45: přesně 200 znaků ještě projde', uloIdProblemy(zakSekce('x'.repeat(200))).length === 0);
test('B45: český název s interpunkcí projde',
  uloIdProblemy(zakSekce('DPZ – dokumentace pro povolení záměru (včetně PBŘ)')).length === 0);
test('B45: délka se hlásí jako délka, ne jako špatný tvar',
  /příliš dlouhý text/.test(uloIdProblemyText(uloIdProblemy(zakSekce('x'.repeat(201)))))
  && !/nepovoleném tvaru/.test(uloIdProblemyText(uloIdProblemy(zakSekce('x'.repeat(201))))),
  uloIdProblemyText(uloIdProblemy(zakSekce('x'.repeat(201)))));

test('uloKidProblemyProgramu hlídá katalog OCK i ceník PROJ programu',
  uloKidProblemyProgramu({ vlastniPolozky: { dpz: [{ kid: "pk1'" }] } }, { polozky: { rezie: [{ kid: 'k1' }, { kid: 'k2)' }] } }).length === 2
  && uloKidProblemyProgramu({ vlastniPolozky: { dpz: [{ kid: 'pk1' }] } }, { polozky: { rezie: [{ kid: 'k1' }] } }).length === 0
  && uloKidProblemyProgramu(null, undefined).length === 0);

console.log('\n--- duplicitní id (B29, 9. 9. 2026) ---');
const dupl = uloIdProblemy({ varianty: [{ id: 'v1' }, { id: 'v2' }, { id: 'v1' }], poznamky: [{ id: 'p1' }, { id: 'p1' }],
  prilohy: [{ id: 'r1' }], aktivni: 'v1' });
test('duplicitní id varianty i poznámky se ohlásí s důvodem „duplicita"',
  dupl.length === 2 && dupl.every(p => p.duvod === 'duplicita') && dupl[0].kde === 'varianta' && dupl[1].kde === 'poznámka', JSON.stringify(dupl));
test('věta pro odmítnutí rozliší tvar a duplicitu',
  /duplicitní id \(varianta v1/.test(uloIdProblemyText(dupl)) && !/nepovoleném tvaru/.test(uloIdProblemyText(dupl))
  && /nepovoleném tvaru/.test(uloIdProblemyText(uloIdProblemy({ varianty: [{ id: "x'" }] }))));
test('různá id nejsou duplicita', uloIdProblemy({ varianty: [{ id: 'v1' }, { id: 'v2' }], aktivni: 'v1' }).length === 0);

/* ---------- hlídka noční zálohy (#152, 24. 9. 2026) ----------
 * Administrátor při přihlášení dnešní otisk dopořídí sám, takže přehled
 * záloh vypadá zdravě, i když noční funkce týdny neběží. Hlídá se proto
 * zvlášť poslední NOČNÍ otisk; starší než 48 hodin = zmeškané dvě noci. */
{
  const H = U.uloZalohaHlidka;
  const ted = Date.parse('2026-09-24T10:00:00Z');
  const o = (den, zdroj, porizena) => ({ den, zdroj, porizena: porizena || den + 'T02:00:00Z', pocetZakazek: 3, pocetUctu: 2 });
  const vcera = H([o('2026-09-24', 'vynuceno', '2026-09-24T08:00:00Z'), o('2026-09-23', 'nocni-otisk')], ted);
  test('#152: noční záloha z minulé noci je v pořádku', vcera.stara === false && vcera.posledni.den === '2026-09-23', vcera);
  test('#152: text jmenuje poslední noční zálohu', /^Poslední noční záloha: /.test(vcera.text), vcera.text);
  const hranice = H([o('2026-09-22', 'nocni-otisk', '2026-09-22T10:00:00Z')], ted);
  test('#152: přesně 48 hodin je ještě v pořádku (jedna zmeškaná noc se nehlásí)', hranice.stara === false && hranice.hodin === 48, hranice);
  const stara = H([o('2026-09-24', 'vynuceno', '2026-09-24T08:00:00Z'), o('2026-09-23', 'vynuceno'), o('2026-09-20', 'nocni-otisk')], ted);
  test('#152: noční záloha starší než 48 h se hlásí, i když ruční zálohy jsou čerstvé', stara.stara === true, stara);
  test('#152: hláška říká, kdy naposledy, a kde to zkontrolovat',
    /před 4 dny/.test(stara.text) && /zaloha_nocni/.test(stara.text) && /zakrývají/.test(stara.text), stara.text);
  const zadna = H([o('2026-09-24', 'vynuceno'), o('2026-09-23T101010-pred-obnovou', 'pred-obnovou', '2026-09-23T10:10:10Z')], ted);
  test('#152: bez jediné noční zálohy se hlásí taky (otisk před obnovou se nepočítá)',
    zadna.stara === true && zadna.posledni === null && /není žádná noční/.test(zadna.text), zadna);
  test('#152: prázdný nebo rozbitý vstup nic neshodí',
    H(null, ted).stara === true && H([null, {}, { zdroj: 'nocni-otisk', den: 'x' }], ted).stara === true);
  test('#152: bere nejnovější noční zálohu, ne první v seznamu',
    H([o('2026-09-10', 'nocni-otisk'), o('2026-09-23', 'nocni-otisk')], ted).posledni.den === '2026-09-23');
}

console.log('\n--- #340 (P1): typy polí zadání a ceníku ---');
{
  global.OPLASTENI_TYPY = eng.OPLASTENI_TYPY;
  const T = U.uloTypyProblemy;
  const nova = () => zk.novaZakazka();
  const s1 = (fn) => { const z = nova(); fn(z.varianty[0].data); return T(z); };
  test('#340: čerstvá zakázka projde', T(nova()).length === 0, JSON.stringify(T(nova())));
  const XSS = '<img src=x onerror=alert(1)>';
  test('#340: B69 — skript v sazbě DPH (číslo) neprojde', s1(d => { d.cenik.dph = XSS; }).some(p => /cenik\.dph/.test(p.kde)));
  test('#340: B69 — skript v typu portálu (výčet) neprojde', s1(d => { d.ock.zadani.typPortalu = XSS; }).some(p => /typPortalu/.test(p.kde)));
  test('#340: B69 — skript v zasklení neprojde', s1(d => { d.ock.zadani.zaskleni = '"><b>'; }).length === 1);
  test('#340: skript v poli ano/ne (pravda) neprojde',
    s1(d => { const k = Object.keys(d.ock.zadani).find(x => typeof eng.DEFAULT_ZADANI[x] === 'boolean'); d.ock.zadani[k] = XSS; }).length === 1);
  test('#340: B70 — skript v typu pásu opláštění neprojde', s1(d => {
    d.ock.zadani.oplasteni = { rezim: 'poStenach', steny: { A: { odM: 0, pasy: [{ typ: "x');alert(1);//", doM: null }] } } };
  }).some(p => /pasy\[0\]\.typ/.test(p.kde)));
  test('#340: platný pás opláštění projde', s1(d => {
    d.ock.zadani.oplasteni = { rezim: 'poStenach', steny: { A: { odM: 0, pasy: [{ typ: 'C.cetrisKc', doM: 2.5 }, { typ: 'bez', doM: null }] } } };
  }).length === 0);
  test('#340: dimenze profilu jiného tvaru neprojde', s1(d => { d.ock.zadani.profily.sloupek.dim = '80x80<svg>'; }).length === 1);
  test('#340: PROJ — text místo hodin neprojde', s1(d => { d.proj.zadani.sekce[0].polozky[0].hodiny = XSS; }).some(p => /hodiny/.test(p.kde)));
  test('#340: PROJ — skript v sazbě položky neprojde', s1(d => { d.proj.zadani.sekce[0].polozky[0].sazba = XSS; }).length === 1);
  test('#340: PROJ ceník — objekt místo čísla neprojde', s1(d => { const k = Object.keys(d.proj.cenik).find(x => typeof d.proj.cenik[x] === 'number'); d.proj.cenik[k] = { a: 1 }; }).length === 1);
  test('#340: prázdno není nula — "" v čísle projde', s1(d => { d.cenik.dph = ''; d.ock.zadani.mustekSirkaMm = ''; }).length === 0);
  /* Od B135 (12. 10. 2026) smí ceník varianty nést číslo jako text jen
   * s desetinnou TEČKOU — jádro čte ceník přes `+x` a „0,21" je pro ně NaN.
   * Zadání mimo vstupy jádra (můstek) dál snese „3,5". */
  test('#340: číslo jako text („12", „3,5", ceník „0.21") projde', s1(d => { d.ock.zadani.mustekSirkaMm = '1200,5'; d.cenik.dph = '0.21'; }).length === 0);
  test('B135: ceník varianty — číslo jako text s čárkou („0,21") neprojde', s1(d => { d.cenik.dph = '0,21'; }).some(p => /cenik\.dph/.test(p.kde)));
  test('B135: ceník PROJ — číslo jako text s čárkou neprojde', s1(d => { const k = Object.keys(d.proj.cenik).find(x => typeof d.proj.cenik[x] === 'number'); d.proj.cenik[k] = '100,0'; }).length === 1);
  test('#340: volba Ano/Ne uložená jako 0/1 projde', s1(d => { const k = Object.keys(d.ock.zadani).find(x => typeof eng.DEFAULT_ZADANI[x] === 'boolean'); d.ock.zadani[k] = 1; }).length === 0);
  test('#340: klíče mimo vzor se nekontrolují', s1(d => { d.ock.zadani.nejakyNovyKlic = XSS; }).length === 0);
  const zam = nova(); zam.varianty[0].data.cenik.dph = 'starý tvar'; zam.varianty[0].zamek = { zamceno: true };
  test('#340: varianta zamčená už v uložené verzi se neposuzuje (doklad)', T(zam, JSON.parse(JSON.stringify(zam))).length === 0);
  test('#340: NOVĚ zamčená varianta se posuzuje', T(zam, null).length === 1);
  const t = U.uloIdProblemyText(s1(d => { d.cenik.dph = XSS; }));
  test('#340: hláška jmenuje cestu, ne hodnotu', /cenik\.dph/.test(t) && t.indexOf('<img') < 0, t);
  test('#340: nesmyslné vstupy nepadají', T(null).length === 0 && T({ varianty: [null, {}, { data: 5 }, { data: { ock: 7, proj: 'x' } }] }).length >= 0);
}

/* B96 (29. 9. 2026): krok a směr obchodního zaokrouhlení musí být z výčtu
 * (ZAOKR_KROKY, ZAOKR_SMERY) — jádro bere jakékoli kladné číslo a krok
 * 490 001 Kč srazil cenu nabídky na polovinu bez schválení. Před opravou
 * funkce uloZaokrProblemy neexistovala. */
{
  const Z = U.uloZaokrProblemy;
  test('B96: funkce uloZaokrProblemy existuje', typeof Z === 'function');
  if (typeof Z === 'function') {
    const zz = (zaokr, zaokrProj) => { const z = novaZakazka(); z.cislo = '2026 - OPR - CN - 0596';
      z.varianty[0].nazev = 'A'; z.varianty[0].data.zaokr = zaokr; if (zaokrProj !== undefined) z.varianty[0].data.zaokrProj = zaokrProj; return z; };
    const p1 = Z(zz({ krok: 490001, smer: 'dolu' }));
    test('B96: krok mimo výčet se nahlásí s cestou „varianta A: zaokr.krok"', p1.length === 1 && p1[0].kde === 'varianta A: zaokr.krok', JSON.stringify(p1));
    test('B96: hláška mluví o zaokrouhlení', /zaokrouhlení/.test(U.uloIdProblemyText(p1)), U.uloIdProblemyText(p1));
    test('B96: krok mimo výčet v zaokrProj se nahlásí zvlášť', Z(zz({ krok: 100, smer: 'nahoru' }, { krok: 12345, smer: 'dolu' })).map(x => x.kde).join() === 'varianta A: zaokrProj.krok');
    test('B96: směr mimo výčet („dolů" s diakritikou) se nahlásí', Z(zz({ krok: 100, smer: 'dolů' })).length === 1);
    test('B96: záporný krok se nahlásí', Z(zz({ krok: -100, smer: 'dolu' })).length === 1);
    test('B96: nastavení, které není objekt, se nahlásí', Z(zz(5)).length === 1);
    const ZR = require('./zaokrouhleni.js');
    test('B96: všechny kombinace výčtu projdou',
      ZR.ZAOKR_KROKY.every(k => ZR.ZAOKR_SMERY.every(s => Z(zz({ krok: k.krok, smer: s.smer }, { krok: k.krok, smer: s.smer })).length === 0)));
    test('B96: krok jako text („1000") a chybějící nastavení se tolerují', Z(zz({ krok: '1000', smer: 'dolu' })).length === 0
      && Z(zz(null, null)).length === 0 && Z(zz({ krok: 0 })).length === 0);
    const stara = zz({ krok: 490001, smer: 'dolu' }); zamkniVariantu(stara.varianty[0], { typ: 'nabidka', kdo: 'Test' });
    const nova = JSON.parse(JSON.stringify(stara));
    test('B96: varianta zamčená už v uložené verzi se přeskočí (doklad)', Z(nova, stara).length === 0);
    test('B96: bez uložené verze se táž zamčená varianta posoudí', Z(nova, null).length === 1);
  }
}

/* #398 / B134 (12. 10. 2026): každé číselné pole výchozího zadání OCK je
 * buď hlídaný vstup jádra (zápor, tvar čísla), rozměr šachty (B137), nebo
 * vědomě mimo jádro. Nové pole bez zařazení test zastaví — jinak by se
 * vrátila třída B134 (záporné číslo, které jádro násobí, nikdo nehlídá). */
{
  const kt = require('./kontroly.js');
  const rozmery = kt.KONTROLY_ROZMERY_KLADNE.concat(kt.KONTROLY_ROZMERY_NEZAPORNE).map(x => x[0]);
  const zarazene = new Set([].concat(U.ULO_ZADANI_BEZ_ZAPORU, U.ULO_HODINY_N56, U.ULO_ZADANI_MIMO_JADRO, rozmery));
  const ciselna = Object.keys(eng.DEFAULT_ZADANI).filter(k => typeof eng.DEFAULT_ZADANI[k] === 'number'
    || ['svetlikyBokyKs', 'svetlikyBokySirkaMm', 'zamecnikAtypKc', 'mustekHloubkaMm', 'mustekSirkaMm'].indexOf(k) >= 0);
  const chybi = ciselna.filter(k => !zarazene.has(k));
  test('B134: každé číselné pole DEFAULT_ZADANI je zařazené (vstup jádra / rozměr / mimo jádro)', chybi.length === 0, chybi.join(', '));
  const f = U.uloZaporneVZadani;
  test('B134: záporná rezerva → zaporne', f({ rezervaZakladPct: -0.999 }, null).some(p => p.duvod === 'zaporne' && /rezervaZakladPct/.test(p.kde)));
  test('B134: kladná rezerva projde', f({ rezervaZakladPct: 0.3, rezervaPriplatkyPct: '0.3' }, null).length === 0);
  test('B135: rezerva „0,3" (jádro čte NaN) → typ', f({ rezervaZakladPct: '0,3' }, null).some(p => p.duvod === 'typ'));
  test('B145: přepis „12,5" → typ, „12.5" projde', f({ mnozstviPrepis: { a: '12,5' } }, null).some(p => p.duvod === 'typ')
    && f({ mnozstviPrepis: { a: '12.5' } }, null).length === 0);
  test('B111: „-5000,5" je dál hlášené jako záporné (ne jen typ)', f({ vlastniPolozky: { hrubaOck: [{ cena: '-5000,5', mnozstvi: 1 }] } }, null)
    .some(p => p.duvod === 'zaporne'));
  test('B137: uloRozmeryVZadani — při uložení jen nesmyslné číslo, u zámku i nula a prázdno',
    U.uloRozmeryVZadani({ zdvih: 0, sirka: '', hloubka: 1, roztec: 1, cistyVstupMm: 800, sirkaRamuMm: 100, rohoveSloupky: 4, prejezd: 0, prohluben: 0 }, false).length === 0
    && U.uloRozmeryVZadani({ zdvih: 0, sirka: '', hloubka: 1, roztec: 1, cistyVstupMm: 800, sirkaRamuMm: 100, rohoveSloupky: 4, prejezd: 0, prohluben: 0 }, true).length === 2
    && U.uloRozmeryVZadani({ zdvih: -1, sirka: 1, hloubka: 1, roztec: 1, cistyVstupMm: 800, sirkaRamuMm: 100, rohoveSloupky: 4, prejezd: 0, prohluben: 0 }, false).length === 1);
  test('B135: uloCisloJadro — číslo, prázdno, „12.5" ano; „12,5", „1e3" ne',
    U.uloCisloJadro(3) && U.uloCisloJadro('') && U.uloCisloJadro(null) && U.uloCisloJadro('12.5') && !U.uloCisloJadro('12,5') && !U.uloCisloJadro('1e3'));
}

/* K4-N4 (O11, rozhodnutí J. V. 21. 10. 2026): ruční cena výjezdu technika
 * PROJ (`vyjezdKcPrepis`) — tvar čísla podle jádra (B135), zápor a strop
 * jako u ostatních přepisů PROJ. Pojistka: před O11 pole nikdo nehlídal,
 * všechny tři první kontroly selžou. */
{
  const f = U.uloZaporneVZadani;
  const v = (h) => f(null, { vyjezdKcPrepis: h, sekce: [] }).filter(p => p.kde === 'proj.zadani.vyjezdKcPrepis');
  test('K4-N4: cena výjezdu „100,5" (jádro čte NaN → 0) → typ', v('100,5').some(p => p.duvod === 'typ'));
  test('K4-N4: cena výjezdu −1 → zaporne', v(-1).some(p => p.duvod === 'zaporne'));
  test('K4-N4: cena výjezdu 1e300 → typ (strop přepisů)', v(1e300).some(p => p.duvod === 'typ'));
  test('K4-N4: 0, 3500, „3500.5", prázdno a null projdou', [0, 3500, '3500.5', '', null, undefined].every(h => v(h).length === 0));
}

console.log('\n' + ok + ' prošlo, ' + fail + ' selhalo');
process.exit(fail ? 1 : 0);
