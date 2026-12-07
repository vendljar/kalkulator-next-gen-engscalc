/* ============================================================
 * ZK2 #877 (7. 12. 2026) — DIALOG „ULOŽIT I DO KARTY ZÁKAZNÍKA“, SERVER
 *
 * Vada z ostrého provozu: obchodník, který kartu nezaložil, klikl v dialogu
 * po uložení zakázky „Ano“, server uložil jen návrh změny (B234), karta se
 * dál lišila a dialog se vracel při každém uložení. J. V. 7. 12. 2026: „kartu
 * může měnit i autor“ — výklad koordinace: autor ZAKÁZKY.
 *
 *  – autor zakázky přepíše kartu přímo, ale jen hodnotami z uložené hlavičky
 *    zakázky navázané na tuto kartu; historie verzí zapíše „zakázka …“;
 *  – cizí uživatel (i s podvrženým jménem cizí zakázky) → dál jen návrh;
 *  – autor zakázky s hodnotou, která v zakázce není (číslo účtu) → návrh;
 *  – zakázka navázaná na jinou kartu → návrh; neplatné jméno → návrh, ne 500;
 *  – tentýž návrh od téhož člověka se podruhé neuloží (karta beze změny).
 *
 * Pojistka: se serverem z acd650e 13 OK / 4 FAIL (přímý zápis autora zakázky,
 * historie, opakovaný návrh ×2); po opravě 17 OK / 0 FAIL.
 * Smyšlené kontakty …@priklad.cz. Spuštění: `node netlify/test_zk2_karta_autor.mjs`.
 * ============================================================ */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';

const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});

import './pomoc_test_admin.mjs';
import prihlaseni from './functions/prihlaseni.mjs';
import program from './functions/program.mjs';
import zakazky from './functions/zakazky.mjs';
import uzivatele from './functions/uzivatele.mjs';
import zakaznici from './functions/zakaznici.mjs';
import { ADMIN_EMAIL } from './lib/sdilene.mjs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const zk = require('../src/zakazka.js');
const ZC = require('../src/zkusebni_cenik.js');

let ok = 0, fail = 0;
function test(nazev, podminka, detail) {
  if (podminka) { ok++; console.log('  ✓ ' + nazev); }
  else { fail++; console.log('  ✗ ' + nazev + (detail ? ' — ' + detail : '')); }
}
const post = (fn, url, telo, cookie) => fn(new Request(url, { method: 'POST',
  headers: cookie ? { cookie } : {}, body: JSON.stringify(telo) }));
async function prihlas(e, h) {
  const r = await post(prihlaseni, 'http://x/api/prihlaseni', { email: e, heslo: h });
  const t = await r.clone().json(); if (!t.ok) throw new Error(e + ' ' + JSON.stringify(t));
  return (r.headers.get('set-cookie') || '').split(';')[0];
}
const cA = await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.123');
{
  const rp = await (await post(program, 'http://x/api/program', { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(),
    slevy: { minMarze: 0, maxGlobalni: 1, stropy: { 'Obchodník': 0.03, 'Vedoucí': 0.12, 'Administrátor': 1 } }, poznamka: 'ZK2' }, cA)).json();
  if (!rp.ok) throw new Error('program ' + JSON.stringify(rp));
  for (const [e, j] of [['zk2.obch1@priklad.cz', 'Obch Jedna'], ['zk2.obch2@priklad.cz', 'Obch Dva']]) {
    const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: e, jmeno: j, role: 'Obchodník', heslo: 'Heslo12345x' }, cA)).json();
    if (!x.ok) throw new Error('uzivatel ' + JSON.stringify(x));
  }
}
const c1 = await prihlas('zk2.obch1@priklad.cz', 'Heslo12345x');
const c2 = await prihlas('zk2.obch2@priklad.cz', 'Heslo12345x');

const karta = async (telo, c) => { const r = await post(zakaznici, 'http://x/api/zakaznici', telo, c); return { status: r.status, ...(await r.json()) }; };
const ulozena = (klic) => JSON.parse(pamet.get('zakaznici/z/' + klic) || 'null');
let n = 8770;
async function zakazka(c, hlavicka) {
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - ' + (n++) + ' - TEST'; z.nazevAkce = 'TEST ZK2';
  Object.assign(z, hlavicka);
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  v.data.cenik = ZC.zkusebniCenik(); v.data.proj.cenik = ZC.zkusebniCenikProj();
  const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, c);
  const t = await r.json(); if (!t.ok) throw new Error('zakazka ' + JSON.stringify(t).slice(0, 300));
  return t.soubor;
}

console.log('\n===== ZK2 #877: AUTOR ZAKÁZKY × KARTA ZÁKAZNÍKA =====\n');
/* Kartu založí administrátor (autor karty = admin), obchodníci ji měnit nesmějí (B234). */
const ICO = '98770001';
const r0 = await karta({ zakaznik: { nazev: 'TEST – ZK2 KARTA s.r.o.', ico: ICO, kontaktOsoba: 'Stará Osoba', ucet: '111-1/0100' } }, cA);
const klic = r0.klic;
test('příprava: karta založená administrátorem', r0.status === 200 && klic === ICO && r0.zakaznik.autor === ADMIN_EMAIL, JSON.stringify(r0).slice(0, 200));
const hlav = { objednatel: 'TEST – ZK2 KARTA s.r.o.', ico: ICO, kontakt: 'Nová Osoba', zakaznikId: ICO };
const s1 = await zakazka(c1, hlav);                                       // autor: obch1
const sJina = await zakazka(c1, Object.assign({}, hlav, { zakaznikId: '98770002' }));   // obch1, jiná karta
const s2 = await zakazka(c2, hlav);                                       // autor: obch2

/* 1) Cizí uživatel s podvrženým jménem cizí zakázky → jen návrh. */
const zmena = Object.assign({}, r0.zakaznik, { kontaktOsoba: 'Nová Osoba' });
const rP = await karta({ zakaznik: zmena, zakazka: s1 }, c2);
test('cizí uživatel s cizí zakázkou (podvržené jméno) kartu NEpřepíše', ulozena(klic).kontaktOsoba === 'Stará Osoba', ulozena(klic).kontaktOsoba);
test('… jeho úprava je návrh se zprávou', rP.status === 200 && rP.navrh === true && /návrh/.test(rP.zprava || ''), JSON.stringify(rP).slice(0, 200));
/* 2) Tentýž návrh podruhé → karta se nepřepíše, návrh se nezdvojí. */
const predOpak = pamet.get('zakaznici/z/' + klic);
const rP2 = await karta({ zakaznik: zmena, zakazka: s1 }, c2);
test('tentýž návrh podruhé se neuloží (karta beze změny)', pamet.get('zakaznici/z/' + klic) === predOpak, '');
test('… odpověď nese navrh + zprávu a příznak opakovany', rP2.status === 200 && rP2.navrh === true && rP2.opakovany === true && !!rP2.zprava, JSON.stringify(rP2).slice(0, 200));
test('… na kartě je jediný návrh', (ulozena(klic).navrhy || []).length === 1, JSON.stringify(ulozena(klic).navrhy));
/* 3) Autor zakázky, ale s hodnotou, která v zakázce není → návrh. */
const rU = await karta({ zakaznik: Object.assign({}, zmena, { ucet: '999-UTOCNIK/0100' }), zakazka: s1 }, c1);
test('autor zakázky NEpřepíše pole, které v zakázce není (číslo účtu)', ulozena(klic).ucet === '111-1/0100' && rU.navrh === true, JSON.stringify(rU).slice(0, 160));
/* 4) Autor zakázky navázané na jinou kartu → návrh. */
const rJ = await karta({ zakaznik: zmena, zakazka: sJina }, c1);
test('zakázka navázaná na jinou kartu → jen návrh', rJ.navrh === true && ulozena(klic).kontaktOsoba === 'Stará Osoba', JSON.stringify(rJ).slice(0, 160));
/* 5) Neplatné jméno zakázky / bez zakázky → návrh, ne 500. */
const rN = await karta({ zakaznik: zmena, zakazka: '../_rejstrik' }, c1);
test('neplatné jméno zakázky → návrh (ne 500)', rN.status === 200 && rN.navrh === true, JSON.stringify(rN).slice(0, 160));
const rO = await karta({ zakaznik: zmena, zakazka: { soubor: s1 } }, c1);
test('jméno zakázky jako objekt → návrh (ne 500)', rO.status === 200 && rO.navrh === true, JSON.stringify(rO).slice(0, 160));
const rB = await karta({ zakaznik: zmena }, c1);
test('bez jména zakázky platí B234 (návrh)', rB.navrh === true && ulozena(klic).kontaktOsoba === 'Stará Osoba', JSON.stringify(rB).slice(0, 160));
const n1 = (ulozena(klic).navrhy || []).find(x => x.kdo === 'zk2.obch1@priklad.cz');
test('stejné změny od JINÉHO kolegy nejsou opakovaný návrh (návrh obch1 je jeho vlastní)', n1 && JSON.stringify(n1.zmeny) === JSON.stringify({ kontaktOsoba: 'Nová Osoba' })
  && (ulozena(klic).navrhy || []).length === 2, JSON.stringify(ulozena(klic).navrhy));
/* 6) Autor zakázky s hodnotami z její hlavičky → přímý zápis. */
const rA = await karta({ zakaznik: zmena, zakazka: s1 }, c1);
const po = ulozena(klic);
test('autor zakázky přepíše kartu přímo (kontaktní osoba)', rA.status === 200 && !rA.navrh && po.kontaktOsoba === 'Nová Osoba', JSON.stringify(rA).slice(0, 200));
test('… autor karty zůstává (administrátor), číslo účtu beze změny', po.autor === ADMIN_EMAIL && po.ucet === '111-1/0100', po.autor + ' ' + po.ucet);
test('… čekající návrhy kolegů zůstávají', (po.navrhy || []).length >= 1, JSON.stringify(po.navrhy));
const h = JSON.parse(pamet.get('zakaznici/h/' + klic) || '[]');
test('… historie verzí: předchozí verze, kdo a ze které zakázky', h.length === 1 && h[0].verze.kontaktOsoba === 'Stará Osoba'
  && h[0].kdo === 'zk2.obch1@priklad.cz' && h[0].proc === 'zakázka ' + s1, JSON.stringify(h).slice(0, 240));
/* 7) Autora zakázky píše server z relace — obch2 je autorem své, ne obch1. */
const z2 = JSON.parse(pamet.get('zakazky/z/' + s2));
test('příprava: zakázka obch2 má autora obch2', String(z2.autor) === 'zk2.obch2@priklad.cz', z2.autor);

console.log('\n' + (fail ? '✗' : '✓') + ' ZK2 server: ' + ok + ' OK, ' + fail + ' FAIL');
process.exitCode = fail ? 1 : 0;
