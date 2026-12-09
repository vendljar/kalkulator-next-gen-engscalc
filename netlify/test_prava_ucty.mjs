/* ============================================================
 * MATICE OPRÁVNĚNÍ — noční záloha, archivace a mazání účtů, rejstřík slev,
 * brzda hesel, zdrojová kontrola, mazání zakázek, zahraniční ceník
 *
 * ZT (8. 12. 2026): část rozdělené sady test_prava.mjs (řádky 3197–3901
 * původního souboru). Společná příprava je v netlify/pomoc_prava.mjs.
 * Spouští se `node netlify/test_prava_ucty.mjs`.
 * ============================================================ */

import {
  konec, ADMIN_EMAIL, KOREN, PODPIS_ULOZISTE, POKUSY_MAX, UCTY, cAdmin, configNocni, get, ja, pamet, pokusyReset, post, prihlas, prihlaseni, program, readFileSync, readdirSync, resolve, schvalovaniFn, smaz, stavPoCene, test, uloziste, uzivatele, zakazkaCislo, zakazky, zaloha, zalohaNocni, zam, zamkniJakoAplikace, zk, zpozdeniMs,
} from './pomoc_prava.mjs';
/* Cookie obchodníka z přípravy (v původní sadě definovaná v oddílu RELACE). */
const cObch = UCTY['Obchodník'].cookie;
/* Seznam serverových funkcí (v původní sadě definovaný u kontroly úplnosti matice). */
const souboryFunkci = readdirSync(resolve(KOREN, 'functions')).filter(f => f.endsWith('.mjs'));
/* Stav nastavení jako v původní sadě po oddílech ceny (test_prava_cena.mjs):
 * slevy bez minimální marže se stropy Obchodník 3 %, Vedoucí 10 %,
 * Administrátor 100 % a katalog trvalých položek #374 (pomoc_prava.mjs). */
await stavPoCene();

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


konec();
