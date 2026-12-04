/* Kontrola v prohlížeči: záložka Schvalování slev (#137).
 *
 * Proč to nestačí ověřit v Node: pravidla rozhodování má `src/test_schvalovani.js`
 * (38 kontrol) — ta ale běží nad holými objekty. Tady jde o to, jestli je
 * celý řetěz opravdu propojený:
 *
 *   obchodník zadá slevu nad strop      →  stav „čeká na rozhodnutí"
 *   → záložka Schvalování slev            seznam žádostí za celou zakázku
 *   → tlačítko Schválit                 →  zápis KDO a KDY do varianty
 *   → zvýšení procenta                  →  schválení padá zpět na „čeká"
 *   → náhled cizí role                  →  tlačítka mizí i s vysvětlením
 *
 * Zvlášť se hlídají dvě věci, které se v jednotkových testech poznat nedají:
 * že se rozhodnutí podepisuje přihlášeným člověkem (dřív se do zakázky psala
 * jen ROLE, takže po půl roce nešlo zjistit, kdo slevu pustil), a že uzamčená
 * varianta — tedy nabídka, která už odešla zákazníkovi — nejde přeschválit.
 *
 * Aplikace tu běží OFFLINE, bez serveru: schvalování je práce s otevřenou
 * zakázkou v okně, žádné volání API k němu nepatří. Role se přepínají
 * náhledem administrátora (Nastavení → Zobrazení → „Zobrazit jako"), stejně
 * jako v overit_role_nahled.mjs.
 *
 * Spuštění: NODE_PATH=$(npm root -g) node overit_schvalovani.mjs
 */
import { createRequire } from 'module';
import { createServer } from 'http';
import { readFileSync } from 'fs';
import path from 'path';

/* Dialogy jsou od 2. 9. 2026 v aplikaci (src/ui/dialog.js), ne nativní —
 * `page.on('dialog')` už tedy nic nechytí. Harness si proto potvrzování
 * zjednoduší: potvrd/hlaska/dotaz se nahradí funkcemi, které si text
 * zapamatují a rovnou odpoví „ano". Skutečný modál (kliknutí, Esc, Enter,
 * ovladatelnost stránky po zavření) ověřuje samostatný overit_dialogy.mjs. */
const dlgStub = async (page) => page.evaluate(() => {
  window.__dlgTexty = [];
  window.potvrd = (t) => { window.__dlgTexty.push(String(t)); return Promise.resolve(true); };
  window.hlaska = (t) => { window.__dlgTexty.push(String(t)); return Promise.resolve(); };
  window.dotaz = (t, v) => { window.__dlgTexty.push(String(t)); return Promise.resolve(v == null ? '' : v); };
});
const dlgPosledni = async (page) => page.evaluate(() =>
  (window.__dlgTexty && window.__dlgTexty.length) ? window.__dlgTexty[window.__dlgTexty.length - 1] : '');


const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) {
  console.error('Playwright není k dispozici. NODE_PATH=$(npm root -g) node overit_schvalovani.mjs');
  process.exit(2);
}

let ok = 0, fail = 0;
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : info); }
};

const html = readFileSync(path.resolve('dist/kalkulacka.html'));
const server = createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ADRESA = 'http://127.0.0.1:' + server.address().port;

const prohlizec = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await prohlizec.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
let poslednihlaska = '';
/* Od 2. 9. 2026 in-app modál — text se čte z dlgPosledni(). */
const chyby = [];
page.on('pageerror', e => chyby.push(String(e)));
/* Offline: server neexistuje, volání API má tiše selhat. */
await page.route('**/api/**', route => route.fulfill({ status: 503, body: '{"ok":false}' }));

await page.goto(ADRESA);
await page.waitForFunction(() => typeof window.render === 'function');
await page.waitForTimeout(600);

await dlgStub(page);

/* ---------- nouzový režim bez serveru ----------
 * Stránka se tu podává z opravdového http serveru (kvůli file:// omezením),
 * takže aplikace považuje online provoz za možný a při mrtvém /api rozprostře
 * přes celé okno přihlašovací plachtu. Ta by každý klik v záložce spolkla –
 * Playwright hlásí „prihlaseni-overlay intercepts pointer events". Klikneme
 * proto na totéž tlačítko, které by v takové chvíli zmáčkl uživatel:
 * „Pokračovat bez přihlášení" (onlineNouzove()). Schvalování je práce
 * s otevřenou zakázkou v okně, žádné volání API k němu nepatří. */
await page.evaluate(() => onlineNouzove());
await page.waitForTimeout(200);
test('nouzový režim schová přihlašovací plachtu',
  await page.evaluate(() => document.getElementById('prihlaseni-overlay').style.display === 'none'));

/* ---------- zkušební ceník do běžícího sestavení ----------
 * Sestavení nese PRÁZDNÝ ceník (samé nuly) — ostré ceny do repozitáře nepatří.
 * Z nul se ale sleva vyhodnotit nedá: cena i náklad jsou nula, marže tedy
 * neexistuje a každá žádost by skončila jako „pod minimální marží". Podstrčí
 * se proto tentýž zkušební ceník, ze kterého počítají jednotkové testy —
 * čte se tady v Node a do stránky jde jako obyčejná data, do sestavení nevede.
 *
 * Zkušební ceník dává marži kolem 17 %, takže při firemním minimu 10 % by se
 * pod minimum propadla už sleva kolem 8 % a žádosti by se místo rozhodování
 * zase jen zamítaly. Minimum se proto pro průchod snižuje; samotnou hranici
 * marže prověřuje test_sleva.js. */
const ZC = require(path.resolve('src/zkusebni_cenik.js'));
await page.evaluate(([c, cp]) => {
  Object.assign(DEFAULT_CENIK, c); delete DEFAULT_CENIK.prazdny;
  Object.assign(DEFAULT_CENIK_PROJ, cp); delete DEFAULT_CENIK_PROJ.prazdny;
  ZAK = novaZakazka(); syncVarianta();
  NAST.slevy.minMarze = 0.02;
  NAST.slevy.stropy = { 'Obchodník': 0.05, 'Vedoucí': 0.15, 'Administrátor': 1 };
  render();
}, [ZC.zkusebniCenik(), ZC.zkusebniCenikProj()]);
await page.waitForTimeout(300);

const stav = () => page.evaluate(() => ({
  stav: SL.stav, procenta: SL.procenta, schvalil: SL.schvalil, schvalilKdy: SL.schvalilKdy,
  zamitl: SL.zamitl, zamitlKdy: SL.zamitlKdy, duvod: SL.zamitnutoDuvod,
  schvalenoProc: SL.schvalenoProc, zamitnutoProc: SL.zamitnutoProc,
  kategorie: schvalovaniKategorie(SL),
}));
const textZalozky = async () => {
  await page.evaluate(() => prepniTab('schvalovani'));
  await page.waitForTimeout(150);
  return page.locator('#page-schvalovani').innerText();
};
const tlacitko = (popis) => page.locator(`#page-schvalovani button:text-is("${popis}")`);

/* ---------- 1) záložka existuje a je propojená ---------- */

test('v liště je tlačítko záložky „Schvalování slev"',
  await page.locator('#tab-schvalovani').isVisible());
test('stránka záložky je v šabloně', await page.locator('#page-schvalovani').count() === 1);
test('záložka je v seznamu TABY',
  await page.evaluate(() => TABY.includes('schvalovani')));
/* 20. 8. 2026 (nález J. V. „nemůžu ovládat zhasínání schvalování slev"):
 * viditelnost záložky se řídí MATICÍ ZOBRAZENÍ, ne bývalým globálním
 * přepínačem v Nastavení → Obecné. */
test('viditelnost záložky se řídí maticí zobrazení (klíč tab.schvalovani)',
  await page.evaluate(() => {
    const p = zobrazeniPrvek('tab.schvalovani');
    if (!p) return false;
    const bylo = tabViditelny('schvalovani');
    NAST.zobrazeni['tab.schvalovani'] = { 'Obchodník': false, 'Vedoucí': false };
    NAST.jeAdmin = false; NAST.nahledRole = 'Obchodník';
    const poVypnuti = tabViditelny('schvalovani');
    NAST.jeAdmin = true; NAST.nahledRole = '';
    const admin = tabViditelny('schvalovani');
    NAST.zobrazeni['tab.schvalovani'] = { 'Obchodník': true, 'Vedoucí': true };
    return bylo === true && poVypnuti === false && admin === true;
  }));
test('render() záložku vykresluje',
  await page.evaluate(() => document.getElementById('page-schvalovani').innerHTML.length > 0));

/* ---------- 2) bez zadané slevy je seznam prázdný a vysvětlený ---------- */

let t = await textZalozky();
test('bez slevy se napíše, že není o čem rozhodovat', /není o čem rozhodovat/.test(t), t.slice(0, 200));
test('a poradí se, kde se sleva zadává', /Sleva na nabídku/.test(t));

/* ---------- 3) sleva nad strop role zadavatele → žádost ---------- */

await page.evaluate(() => { prepniTab('kalk'); slevaSet('role', 'Obchodník'); slevaSet('procenta', 8); });
await page.waitForTimeout(250);
let s = await stav();
test('sleva 8 % nad stropem obchodníka (5 %) čeká na rozhodnutí', s.kategorie === 'ceka', JSON.stringify(s));
test('karta slevy v kalkulaci odkáže na novou záložku',
  (await page.locator('#ock-sleva').innerText()).includes('Schvalování slev'));
test('a nabídne tlačítko pro přechod',
  await page.locator('#ock-sleva button:text-is("Přejít na schvalování")').isVisible());
test('staré tlačítko „Schválit slevu" v kartě už není',
  await page.locator('#ock-sleva button:text-is("Schválit slevu")').count() === 0);
test('a zmizel i rozbalovací seznam „Schvaluje (nadřízený)"',
  !(await page.locator('#ock-sleva').innerText()).includes('Schvaluje (nadřízený)'));

t = await textZalozky();
test('žádost je v seznamu vidět', /čeká na rozhodnutí/.test(t), t.slice(0, 300));
test('seznam ukazuje počty žádostí', /čeká: 1/.test(t));
test('a napíše, že neschválená sleva se do nabídky nepropíše',
  /nepropíše/.test(t));
test('administrátor má tlačítko Schválit', await tlacitko('Schválit').isVisible());
test('a tlačítko Zamítnout', await tlacitko('Zamítnout').isVisible());
test('rozhodnutí se podepisuje jménem, ne rolí',
  /Rozhodnutí se podepisuje jako/.test(t), t.slice(-300));

/* ---------- 4) schválení: kdo, kdy, a co se stane po zvýšení procenta ---------- */

await tlacitko('Schválit').click();
await page.waitForTimeout(250);
s = await stav();
test('po schválení je stav „schváleno"', s.kategorie === 'schvaleno', JSON.stringify(s));
test('zapsalo se KDO rozhodl', !!s.schvalil, s.schvalil);
test('zapsalo se KDY rozhodl', !!s.schvalilKdy, s.schvalilKdy);
test('schválení se váže na konkrétní procento', s.schvalenoProc === 8, s.schvalenoProc);

await page.evaluate(() => { prepniTab('kalk'); render(); });
await page.waitForTimeout(200);
test('schválení přežije překreslení', (await stav()).kategorie === 'schvaleno');

await page.evaluate(() => slevaSet('procenta', 12));
await page.waitForTimeout(250);
s = await stav();
test('zvýšení slevy sráží schválení zpět na „čeká"', s.kategorie === 'ceka', JSON.stringify(s));
test('a jméno schvalovatele se smaže', !s.schvalil, s.schvalil);

/* ---------- 5) zamítnutí s důvodem ---------- */

await textZalozky();
await page.evaluate(() => {
  const id = ZAK.aktivni;
  schvDuvod(id, 'Zákazník neposlal objednávku.');
});
await tlacitko('Zamítnout').click();
await page.waitForTimeout(250);
s = await stav();
test('po zamítnutí je stav „zamítnuto"', s.kategorie === 'zamitnuto', JSON.stringify(s));
test('zapsalo se KDO zamítl', !!s.zamitl, s.zamitl);
test('zapsal se i důvod', s.duvod === 'Zákazník neposlal objednávku.', s.duvod);
test('zamítnutí se váže na procento', s.zamitnutoProc === 12, s.zamitnutoProc);
t = await textZalozky();
test('důvod zamítnutí je v seznamu vidět', /neposlal objednávku/.test(t));
test('zamítnutou žádost lze vrátit', await tlacitko('Vrátit rozhodnutí').isVisible());

await tlacitko('Vrátit rozhodnutí').click();
await page.waitForTimeout(250);
s = await stav();
test('vrácení uvolní žádost zpět na „čeká"', s.kategorie === 'ceka', JSON.stringify(s));
test('a smaže stopu po zamítnutí', !s.zamitl && s.zamitnutoProc === undefined, JSON.stringify(s));

/* ---------- 6) náhled cizí role: obchodník nerozhoduje ---------- */

await page.evaluate(() => zobrNahled('Obchodník'));
await page.waitForTimeout(300);
t = await textZalozky();
test('obchodník svou žádost v seznamu vidí', /čeká na rozhodnutí/.test(t), t.slice(0, 200));
test('ale tlačítko Schválit nemá', await tlacitko('Schválit').count() === 0);
test('a dozví se, kdo o slevě rozhoduje', /rozhoduje vedoucí nebo administrátor/.test(t));
test('otevřít variantu v kalkulaci smí i tak', await tlacitko('Otevřít v kalkulaci').isVisible());

/* Obchvat z konzole nesmí projít — právo se kontroluje i v obsluze. */
await page.evaluate(() => { window.__dlgTexty = []; });
await page.evaluate(() => schvRozhodni(ZAK.aktivni, 'schvalit'));
await page.waitForTimeout(250);
poslednihlaska = await dlgPosledni(page);
s = await stav();
test('schválení z konzole bez práva neprojde', s.kategorie === 'ceka', JSON.stringify(s));
test('a řekne se proč', /Schvalování slevy nad strop role/.test(poslednihlaska), poslednihlaska);

/* ---------- 7) vedoucí: rozhoduje jen do svého stropu ---------- */

await page.evaluate(() => { zobrNahled(''); zobrSet('sleva.schvalovani', 'Vedoucí', true); });
await page.waitForTimeout(200);
test('administrátor smí právo schvalování přidělit vedoucímu',
  await page.evaluate(() => zobrazeniSmi('Vedoucí', 'sleva.schvalovani', NAST.zobrazeni) === true));

/* 16 %: nad stropem vedoucího (15 %), pod mezí marže, ale ještě ne ztráta
 * (SM8 #864: 20 % by u zkušebního ceníku byla ztráta → zamítnuto výpočtem). */
await page.evaluate(() => { prepniTab('kalk'); slevaSet('procenta', 16); });
await page.waitForTimeout(250);
await page.evaluate(() => zobrNahled('Vedoucí'));
await page.waitForTimeout(300);
t = await textZalozky();
test('sleva 16 % je nad stropem vedoucího (15 %) – tlačítko Schválit nemá',
  await tlacitko('Schválit').count() === 0);
test('a seznam napíše, kdo o ní rozhodne', /přesahuje strop role/.test(t), t.slice(0, 400));
test('SM8: pod mezí marže – pilulka „jen vedoucí nebo administrátor“ a rozhodne administrátor',
  /pod mezí marže – jen vedoucí nebo administrátor/.test(t) && /rozhodne Administrátor/.test(t), t.slice(0, 600));
await page.evaluate(() => { zobrNahled(''); prepniTab('kalk'); });
await page.waitForTimeout(200);
const kartaSl = await page.locator('#ock-sleva').innerText();
/* Revize SM8 R4: u pole skutečný limit bez schválení pro roli, která procenta
 * zadá (offline role slevy = obchodník): menší ze stropu a meze marže. */
const r4 = await page.evaluate(() => {
  const z = slevaZaklad('ock'); const lim = slevaMaxBezSchvaleni(z.zaklad, z.naklad, SL.role, NAST.slevy);
  return { role: SL.role, txt: (Math.round(lim.max * 10000) / 100).toLocaleString('cs-CZ') + ' %', duvod: lim.duvod };
});
test('SM8: karta slevy ukáže mez u pole, řádek dopadu a pás zón',
  new RegExp('bez schválení max\\. ' + r4.txt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    + (r4.duvod === 'mez' ? ' \\(marže 2 %\\)' : '')).test(kartaSl)
  && /Sleva, při které marže klesne na 2 %/.test(kartaSl)
  && /jen vedoucí nebo administrátor/.test(kartaSl), JSON.stringify(r4) + ' ' + kartaSl.slice(0, 600));

/* Revize SM8 R2: ztrátovou žádost obchodníka (20 % = ztráta) schválí
 * administrátor přímo v záložce Schvalování. */
await page.evaluate(() => { zobrNahled(''); prepniTab('kalk'); slevaSet('procenta', 20); });
await page.waitForTimeout(250);
s = await stav();
const r2pred = s.kategorie;
t = await textZalozky();
const r2tl = await tlacitko('Schválit').count();
if (r2tl) { await tlacitko('Schválit').first().click(); await page.waitForTimeout(250); }
s = await stav();
test('revize SM8 R2: administrátor ztrátovou žádost obchodníka v záložce schválí',
  r2pred === 'ztrata' && r2tl === 1 && s.kategorie === 'schvaleno' && s.stav === 'schváleno',
  JSON.stringify([r2pred, r2tl, s]) + ' ' + t.slice(0, 300));

await page.evaluate(() => { zobrNahled(''); prepniTab('kalk'); slevaSet('procenta', 10); });
await page.waitForTimeout(250);
await page.evaluate(() => zobrNahled('Vedoucí'));
await page.waitForTimeout(300);
/* Poslední prepniTab('kalk') nechal otevřenou kalkulaci – stránka schvalování
 * je tím pádem skrytá a tlačítko v ní by nešlo kliknout, i když v DOM je. */
t = await textZalozky();
test('sleva 10 % je v jeho stropu – tlačítko Schválit má',
  await tlacitko('Schválit').isVisible(), t.slice(0, 300));
await tlacitko('Schválit').click();
await page.waitForTimeout(250);
s = await stav();
test('vedoucí slevu do svého stropu schválí', s.kategorie === 'schvaleno', JSON.stringify(s));
test('a podepíše se rolí Vedoucí', /Vedoucí/.test(s.schvalil || ''), s.schvalil);

/* ---------- 8) uzamčená varianta se nepřeschvaluje ---------- */

await page.evaluate(() => {
  zobrNahled('');
  zamkniVariantu(aktivniVarianta(ZAK), { typ: 'CN', cislo: 'ZK-000/25' });
  render();
});
await page.waitForTimeout(300);
t = await textZalozky();
test('uzamčená varianta je v seznamu označená', /uzamčená/.test(t), t.slice(0, 300));
test('a rozhodovat u ní nejde', await tlacitko('Zamítnout').count() === 0);
test('vysvětlí se to větou, ne prázdným sloupcem', /uzamčená jako odeslaná nabídka/.test(t));

await page.evaluate(() => { window.__dlgTexty = []; });
await page.evaluate(() => schvRozhodni(ZAK.aktivni, 'zamitnout'));
await page.waitForTimeout(250);
poslednihlaska = await dlgPosledni(page);
s = await stav();
test('ani obchvatem z konzole', s.kategorie === 'schvaleno', JSON.stringify(s));
test('a řekne se proč', /uzamčená/.test(poslednihlaska), poslednihlaska);
test('přepočet uzamčenou variantu nepřepisuje',
  (await stav()).schvalenoProc === 10, JSON.stringify(await stav()));

/* ---------- P1 kola 16 (K16-N73): role slevy = role přihlášeného ---------- */
const p1 = await page.evaluate(() => {
  const puvodni = ONLINE_STAV.ja;
  const s = slevaDefault();
  ONLINE_STAV.ja = { email: 'v@x.cz', jmeno: 'Ved', role: 'Vedoucí' };
  slevaNastav(s, 'procenta', 7);
  const poZmene = s.role;
  slevaNastav(s, 'role', 'Administrátor');
  const poVolbe = s.role;
  ONLINE_STAV.ja = null;
  slevaNastav(s, 'procenta', 9);
  const offline = s.role;
  ONLINE_STAV.ja = puvodni;
  return { poZmene, poVolbe, offline };
});
test('P1: změna procent zapíše roli přihlášeného', p1.poZmene === 'Vedoucí', JSON.stringify(p1));
test('P1: roli slevy nejde zvolit', p1.poVolbe === 'Vedoucí', JSON.stringify(p1));
test('P1: bez přihlášení zůstává role slevy', p1.offline === 'Vedoucí', JSON.stringify(p1));
await page.evaluate(() => { prepniTab('kalk'); render(); });
test('P1: karta slevy už nenabízí výběr „Role zadavatele"',
  !(await page.locator('#ock-sleva').innerText()).includes('Role zadavatele'));

/* ---------- 9) cenové výjimky (rozhodnutí J. V. 13. 10. 2026) ----------
 * Směs platného ceníku a starších cen a pás „jiné" pod ceníkovou sazbou:
 * obchodník bez schválení dokument nevytvoří (zábrana „cenovaVyjimka"),
 * požádá v záložce, nadřízený schválí, změna směsi schválení zruší.
 * Platný ceník = záznam programu ze „složky" (PROG_STAV), týž, ze kterého
 * počítá server. Vedoucí má z oddílu 7 právo sleva.schvalovani. */
await page.evaluate(([c, cp]) => {
  zobrNahled('');
  PROG_STAV.db = { platny: { verze: 2, cenik: JSON.parse(JSON.stringify(c)), cenikProj: JSON.parse(JSON.stringify(cp)),
    zahranicni: { ceny: {}, jenZahr: {} } } };
  ZAK = novaZakazka(); ZAK.cislo = '2026 - CN - 0777'; syncVarianta();
  const d = aktivniVarianta(ZAK).data;
  d.cenik = JSON.parse(JSON.stringify(c)); d.proj.cenik = JSON.parse(JSON.stringify(cp)); syncVarianta();
  d.cenik.profilasKgKc = (+d.cenik.profilasKgKc || 0) + 5;     // starší cena ve směsi
  render();
}, [ZC.zkusebniCenik(), ZC.zkusebniCenikProj()]);
await page.waitForTimeout(250);
const vyjStav = () => page.evaluate(() => {
  const k = kontrolyStavAkt();
  const d = aktivniVarianta(ZAK).data;
  return { brani: k.kodyBrani.includes('cenovaVyjimka'), text: kontrolyZabranaDokumentu(k, 'nabidka'),
    proj: !!kontrolyZabranaDokumentu(k, 'nabidkaProj'), rec: d.cenovaVyjimka || null };
});
await page.evaluate(() => zobrNahled('Obchodník'));
await page.waitForTimeout(250);
let vs = await vyjStav();
test('výjimky: obchodník — směs ceníku zastaví nabídku OCK i PROJ', vs.brani && vs.proj && /směs/.test(vs.text) && /Schvalování/.test(vs.text), vs);
t = await textZalozky();
test('výjimky: karta „Cenové výjimky" ukazuje variantu a co se liší (bez částek)',
  /Cenové výjimky/i.test(t) && /Profily/.test(t) && /bez žádosti/.test(t), t.slice(-700));
test('výjimky: obchodník má „Požádat o schválení", ne „Schválit"',
  await tlacitko('Požádat o schválení').isVisible() && await tlacitko('Schválit').count() === 0);
await page.evaluate(() => { window.__dlgTexty = []; vyjRozhodni(ZAK.aktivni, 'schvalit'); });
await page.waitForTimeout(200);
test('výjimky: schválení z konzole bez práva neprojde', !(await vyjStav()).rec && /nadřízený/.test(await dlgPosledni(page)), await dlgPosledni(page));
await tlacitko('Požádat o schválení').click();
await page.waitForTimeout(250);
vs = await vyjStav();
test('výjimky: žádost zapsána (čeká), zábrana trvá', vs.rec && vs.rec.stav === 'čeká na schválení' && !!vs.rec.obsah && vs.brani, vs);
await page.evaluate(() => zobrNahled('Vedoucí'));
await page.waitForTimeout(250);
t = await textZalozky();
test('výjimky: vedoucí s právem schvalovat má „Schválit"', await tlacitko('Schválit').isVisible(), t.slice(-500));
await tlacitko('Schválit').click();
await page.waitForTimeout(250);
await page.evaluate(() => zobrNahled('Obchodník'));
await page.waitForTimeout(250);
vs = await vyjStav();
test('výjimky: po schválení zábrana mlčí (obchodník smí tisknout)', vs.rec && vs.rec.stav === 'schváleno' && /Vedoucí/.test(vs.rec.schvalil || '') && !vs.brani, vs);
await page.evaluate(() => { aktivniVarianta(ZAK).data.cenik.profilasKgKc += 1; render(); });
await page.waitForTimeout(250);
vs = await vyjStav();
test('výjimky: změna směsi po schválení — zábrana zpět', vs.brani, vs);
t = await textZalozky();
test('výjimky: záložka schválení k jinému obsahu vrátí do „čeká"', /čeká na rozhodnutí/.test(t) && (await vyjStav()).rec.stav === 'čeká na schválení', t.slice(-500));
await page.evaluate(() => zobrNahled(''));
await page.waitForTimeout(250);
test('výjimky: administrátor — zábrana mlčí (právo ceníku)', !(await vyjStav()).brani);
/* Pás „jiné" pod ceníkovou sazbou, ceník jinak platný. */
await page.evaluate(() => {
  const d = aktivniVarianta(ZAK).data;
  d.cenik.profilasKgKc = PROG_STAV.db.platny.cenik.profilasKgKc; delete d.cenovaVyjimka;
  d.ock.zadani.oplasteni = { rezim: 'poStenach', steny: { A: { odM: 0, pasy: [{ typ: 'jine', nazev: 'Deska', naklad: 1, doM: null }] } } };
  /* Od B178 (v17.10.4) nese výjimka meze po ořezu na zdvih + přejezd —
   * šachta bez rozměrů (nová zakázka) pás nemá. Smyšlené rozměry. */
  Object.assign(d.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2 });
  zobrNahled('Obchodník'); render();
});
await page.waitForTimeout(250);
vs = await vyjStav();
test('výjimky: pás „jiné" 1 Kč/m² zastaví nabídku obchodníka', vs.brani && /„jiné"/.test(vs.text), vs);
await page.evaluate(() => { PROG_STAV.db = null; zobrNahled(''); render(); });

test('žádná chyba JavaScriptu', chyby.length === 0, chyby.slice(0, 2).join(' | '));

await prohlizec.close();
server.close();

console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
