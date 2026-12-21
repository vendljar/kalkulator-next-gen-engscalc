/* #923 UIX4 krok 2 (prototyp schválený J. V. 16. 12. 2026): nové rozvržení
 * Nastavení — levý panel s Přehledem a pěti skupinami místo patnácti záložek.
 *
 * Hlídá: skupiny a stránky v pořadí z prototypu (Controlling v „Napojení
 * a data“); staré id `obecne` vede na Přehled; vysvětlivky jsou schované pod
 * ikonou „i“ a po kliknutí zůstanou otevřené i po překreslení; hledání najde
 * stránku i podle dřívějšího jména záložky; vedoucí vidí Firemní údaje jen ke
 * čtení, obchodník vůbec; obsah rozdělených záložek je na správné stránce.
 * Podklady nepotřebuje, běží v kole vždy (glob overit_*.mjs).
 * Pojistka: nad sestavením před úpravou (51cbbbef) padá hned v první kontrole
 * — NAST_SKUPINY neexistuje. */
import { chromium } from 'playwright';
import path from 'path';
const soubor = 'file://' + path.resolve('dist/kalkulacka.html');
let ok = 0, fail = 0;
const zkus = (p, c, d) => { if (c) { ok++; console.log('  ✓ ' + p); } else { fail++; console.log('  ✕ ' + p + (d ? '  → ' + d : '')); } };
const b = await chromium.launch();
const s = await b.newPage({ viewport: { width: 1500, height: 1000 } });
const chyby = [];
s.on('pageerror', e => chyby.push(String(e)));
await s.goto(soubor); await s.waitForTimeout(400);

const je = await s.evaluate(() => typeof NAST_SKUPINY !== 'undefined' && typeof nastHledej === 'function' && typeof nastVysvPrepni === 'function');
zkus('nové rozvržení je v sestavení (NAST_SKUPINY, hledání, vysvětlivky)', je);
if (!je) { await b.close(); console.log(`\n${ok} prošlo, ${fail} selhalo`); process.exit(1); }

/* --- 1) skupiny a stránky --- */
const stav = await s.evaluate(() => ({
  skupiny: NAST_SKUPINY.map(g => g.nazev),
  stranky: NAST_SKUPINY.map(g => NAST_PANELY.filter(x => x.skupina === g.id).map(x => x.nazev)),
  bezSkupiny: NAST_PANELY.filter(x => !NAST_SKUPINY.some(g => g.id === x.skupina)).map(x => x.id),
  bezPopisu: NAST_PANELY.filter(x => !x.popis).map(x => x.id),
  ids: NAST_PANELY.map(x => x.id),
}));
const CEKANE = [
  ['Přehled'],
  ['Uživatelé', 'Co kdo vidí', 'Náhled a moje obrazovka'],
  ['Firemní údaje', 'Šablony dokumentů', 'Podmínky a texty nabídky', 'Slovník překladů'],
  ['Slevy a marže', 'Standard OCK'],
  ['Databáze a zálohy', 'Controlling', 'Pipedrive – mapa polí', 'Export a import', 'Údržba dat'],
  ['Připomínky', 'Analytika', 'Zkušební funkce'],
];
zkus('skupiny v pořadí z prototypu', JSON.stringify(stav.skupiny) === JSON.stringify(['', 'Lidé a práva', 'Firma a dokumenty', 'Ceny a pravidla', 'Napojení a data', 'Provoz']), JSON.stringify(stav.skupiny));
const jmena = stav.stranky.map(a => a.map(n => n.replace(/^💬\s*/, '').replace(/\s*\(\d+\)$/, '')));
zkus('stránky ve skupinách podle prototypu (Controlling v „Napojení a data“)', JSON.stringify(jmena) === JSON.stringify(CEKANE), JSON.stringify(jmena));
zkus('každá stránka má skupinu a popis', !stav.bezSkupiny.length && !stav.bezPopisu.length, JSON.stringify([stav.bezSkupiny, stav.bezPopisu]));
zkus('id stránek jsou jedinečná', new Set(stav.ids).size === stav.ids.length);

/* --- 2) okno administrátora --- */
await s.evaluate(() => { NAST.jeAdmin = true; NAST.panel = 'prehled'; otevriNastaveni(); });
await s.waitForTimeout(200);
const okno = await s.evaluate(() => {
  const nav = document.querySelector('#nastaveni-panel .nast-nav');
  return { nav: !!nav, skupiny: [...nav.querySelectorAll('.nast-skupina')].map(e => e.textContent.trim()),
    prvni: (nav.querySelector('button') || {}).textContent, akt: (nav.querySelector('button.act') || {}).textContent,
    nadpis: (document.querySelector('#nastaveni-panel .nast-nadpis') || {}).textContent,
    hledat: !!document.getElementById('nastHledat'),
    zavrit: [...document.querySelectorAll('#nastaveni-panel button')].filter(x => x.textContent.trim() === 'Zavřít').length };
});
zkus('levý panel se skupinami a hledáním', okno.nav && okno.hledat && okno.skupiny.length >= 4 && okno.skupiny[0] === 'Lidé a práva', JSON.stringify(okno));
zkus('první a výchozí stránka je Přehled', okno.prvni === 'Přehled' && okno.akt === 'Přehled' && okno.nadpis === 'Přehled', JSON.stringify(okno));
zkus('Zavřít je nahoře i dole', okno.zavrit === 2, String(okno.zavrit));
const vsechny = await s.evaluate(() => nastPanelyViditelne().map(x => { nastPanel(x.id);
  return { id: x.id, akt: nastPanelAktivni().id, delka: document.querySelector('#nastaveni-panel .nast-telo').innerHTML.length }; }));
zkus('každá viditelná stránka se vykreslí', vsechny.length >= 10 && vsechny.every(x => x.akt === x.id && x.delka > 150), JSON.stringify(vsechny));
const alias = await s.evaluate(() => { nastPanel('obecne'); const a = nastPanelAktivni().id; NAST.panel = 'nesmysl'; renderNastaveni(); return [a, nastPanelAktivni().id]; });
zkus('staré id „obecne“ i neznámé id vedou na Přehled', alias[0] === 'prehled' && alias[1] === 'prehled', JSON.stringify(alias));

/* --- 3) vysvětlivky pod ikonou „i“ --- */
const vysv = await s.evaluate(() => {
  nastPanel('slovnik');
  const telo = document.querySelector('#nastaveni-panel .nast-telo');
  const v = () => [...telo.querySelectorAll('.note.vysv')];
  const out = { pocet: v().length, schovane: v().every(x => x.hidden), ikon: telo.querySelectorAll('button.nast-i').length,
    textPred: telo.innerText.includes('Nic se nezapíše samo') };
  const i = telo.querySelector('button.nast-i'); const id = i.getAttribute('data-vysv');
  i.click();
  const moje = () => [...document.querySelectorAll('#nastaveni-panel .note.vysv')].filter(x => x.getAttribute('data-vysv') === id);
  out.poKliku = moje().length > 0 && moje().every(x => !x.hidden) && i.getAttribute('aria-expanded') === 'true';
  renderNastaveni();
  out.poPrekresleni = moje().length > 0 && moje().every(x => !x.hidden);
  document.querySelector('#nastaveni-panel button.nast-i[data-vysv="' + id + '"]').click();
  out.zavrene = moje().every(x => x.hidden);
  return out;
});
zkus('vysvětlivky jsou napřed schované a mají ikonu „i“', vysv.pocet > 0 && vysv.schovane && vysv.ikon > 0 && !vysv.textPred, JSON.stringify(vysv));
zkus('klik na „i“ vysvětlivku ukáže a překreslení ji nezavře', vysv.poKliku && vysv.poPrekresleni, JSON.stringify(vysv));
zkus('druhý klik ji zase schová', vysv.zavrene);

/* --- 4) hledání --- */
const hled = await s.evaluate(() => {
  const nav = () => [...document.querySelectorAll('#nastaveni-panel .nast-nav button')].map(x => x.textContent.trim());
  const out = {};
  nastHledej('slovn'); out.slovnik = nav();
  nastHledej('Smlouvy'); out.stare = nav();
  nastHledej('xyzq'); out.nic = nav().length === 0 && /Nic nenalezeno/.test(document.querySelector('#nastaveni-panel .nast-nav').textContent);
  nastHledej(''); out.vse = nav().length;
  return out;
});
zkus('hledání zúží levý panel', JSON.stringify(hled.slovnik) === JSON.stringify(['Slovník překladů']), JSON.stringify(hled.slovnik));
zkus('hledání najde stránky i podle dřívějšího jména „Smlouvy / Šablony“', hled.stare.includes('Šablony dokumentů') && hled.stare.includes('Podmínky a texty nabídky') && hled.stare.length === 2, JSON.stringify(hled.stare));
zkus('nic nenalezeno a návrat', hled.nic && hled.vse >= 10, JSON.stringify(hled));

/* --- 5) rozdělené záložky --- */
const obsah = await s.evaluate(() => {
  const h = id => { nastPanel(id); return document.querySelector('#nastaveni-panel .nast-telo').innerHTML; };
  const sab = h('sablony'), tex = h('texty'), fir = h('firma'), db = h('databaze'), exp = h('konfigurace');
  return { sab: sab.includes('<div class="sec-title">Šablony dokumentů') && !sab.includes('Platební podmínky OCK') && !sab.includes('Smluvní standardy'),
    tex: tex.includes('Platební podmínky OCK') && tex.includes('Smluvní standardy') && !tex.includes('<div class="sec-title">Šablony dokumentů'),
    logo: fir.includes('>Logo firmy<') && !sab.includes('>Logo firmy<') && !tex.includes('>Logo firmy<'),
    db: !db.includes('konfigurace.json'), exp: exp.includes('konfigurace.json') };
});
zkus('Šablony dokumentů bez podmínek', obsah.sab);
zkus('Podmínky a texty nabídky bez šablon', obsah.tex);
zkus('logo je u Firemních údajů', obsah.logo);
zkus('export nastavení je na stránce Export a import, ne v Databázi', obsah.db && obsah.exp, JSON.stringify(obsah));

/* --- 6) vedoucí a obchodník (náhled role) --- */
const role = await s.evaluate(() => {
  const jako = r => { NAST.jeAdmin = false; NAST.nahledRole = r; NAST.panel = 'firma'; renderNastaveni();
    const telo = document.querySelector('#nastaveni-panel .nast-telo');
    const pole = [...telo.querySelectorAll('input, textarea, select')];
    return { role: zobrazeniRole(), vidi: nastPanelyViditelne().map(x => x.id), akt: nastPanelAktivni().id,
      poli: pole.length, zamcena: pole.every(x => x.disabled),
      tlacitka: /firmaLogoNahraj|firmaSet\(|onlineFirmaZverejni/.test([...telo.querySelectorAll('button')].map(x => x.getAttribute('onclick') || '').join(' ')) }; };
  const v = jako('Vedoucí'), o = jako('Obchodník');
  NAST.nahledRole = ''; NAST.jeAdmin = true; NAST.panel = 'firma'; renderNastaveni();
  const a = [...document.querySelectorAll('#nastaveni-panel .nast-telo input[type=text]')];
  return { v, o, adminMeni: a.length > 5 && a.some(x => !x.disabled) };
});
zkus('vedoucí: Firemní údaje vidí', role.v.role === 'Vedoucí' && role.v.vidi.includes('firma') && role.v.akt === 'firma', JSON.stringify(role.v));
zkus('vedoucí: všechna pole jen ke čtení, žádné tlačítko zápisu', role.v.poli > 5 && role.v.zamcena && !role.v.tlacitka, JSON.stringify(role.v));
zkus('vedoucí: Uživatele ani „Co kdo vidí“ nevidí', !role.v.vidi.includes('uzivatele') && !role.v.vidi.includes('zobrazeni'), JSON.stringify(role.v.vidi));
zkus('obchodník: Firemní údaje nevidí', role.o.role === 'Obchodník' && !role.o.vidi.includes('firma') && role.o.akt !== 'firma', JSON.stringify(role.o));
zkus('administrátor: pole Firemních údajů jdou měnit', role.adminMeni);

/* --- 7) krok 3 (J. V. 21. 12. 2026): jednotný řádek stavu uložení a Náhled u řádku uživatele ---
 * Pojistka: nad v17.12.8 (a126544e) padá — nastStavRadek neexistuje a řádek účtu tlačítko Náhled nemá. */
const k3 = await s.evaluate(() => {
  if (typeof nastStavRadek !== 'function') return { chybi: true };
  const pred = { mozne: window.onlineFirmaZverejnitMozne, shoda: window.onlineFirmaShoda, ja: ONLINE_STAV.ja };
  const pata = id => { nastPanel(id); const p = document.querySelector('#nastaveni-panel .nast-pata');
    return { text: p ? p.innerText.replace(/\s+/g, ' ').trim() : '', tl: p ? [...p.querySelectorAll('button')].map(b => b.textContent.trim()) : [],
      onclick: p ? [...p.querySelectorAll('button')].map(b => b.getAttribute('onclick')).join(' ') : '' }; };
  const out = {};
  NAST.jeAdmin = true; NAST.nahledRole = '';
  out.offline = pata('firma');
  out.jina = pata('slevy');
  try {
    window.onlineFirmaZverejnitMozne = () => true;
    window.onlineFirmaShoda = () => ({ maOnline: true, shodne: true, rozdily: [] });
    out.shodne = pata('firma');
    window.onlineFirmaShoda = () => ({ maOnline: true, shodne: false, rozdily: ['Název firmy', 'IČO'] });
    out.lisi = pata('texty');
    NAST.jeAdmin = false; NAST.nahledRole = 'Vedoucí'; out.vedouci = pata('firma');
  } finally { window.onlineFirmaZverejnitMozne = pred.mozne; window.onlineFirmaShoda = pred.shoda; NAST.jeAdmin = true; NAST.nahledRole = ''; }
  /* řádek účtu */
  ONLINE_STAV.ja = { email: 'spravce923@priklad.cz', role: 'Administrátor' };
  const u = (email, dalsi) => Object.assign({ email, jmeno: 'Zkušební', role: 'Obchodník', aktivni: true }, dalsi || {});
  const ma = h => /class="mini uz-nahled"/.test(h) && /nahledZapni\(/.test(h);
  try {
    out.radekCizi = ma(onlineRadekUzivatele(u('obchodnik923@priklad.cz')));
    out.radekJa = ma(onlineRadekUzivatele(u('spravce923@priklad.cz', { role: 'Administrátor' })));
    out.radekVypnuty = ma(onlineRadekUzivatele(u('vypnuty923@priklad.cz', { aktivni: false })));
    out.radekArchiv = ma(onlineRadekUzivatele(u('archiv923@priklad.cz', { archiv: true })));
  } catch (e) { out.radekChyba = String(e); }
  ONLINE_STAV.ja = pred.ja; renderNastaveni();
  return out;
});
zkus('krok 3: řádek stavu uložení existuje', !k3.chybi);
if (!k3.chybi) {
  zkus('Firemní údaje bez serveru: „uloženo jen v této aplikaci“, bez tlačítka zveřejnění', /Uloženo jen v této aplikaci/.test(k3.offline.text) && k3.offline.tl.join() === 'Zavřít', JSON.stringify(k3.offline));
  zkus('stránka bez zveřejňování (Slevy a marže) řádek nemá', k3.jina.text === 'Zavřít', JSON.stringify(k3.jina));
  zkus('shodné s online: „Uloženo online“, bez tlačítka', /✓ Uloženo online/.test(k3.shodne.text) && k3.shodne.tl.join() === 'Zavřít', JSON.stringify(k3.shodne));
  zkus('liší se: „Neuloženo online — liší se 2 údaje“ a tlačítko Zveřejnit změny online (i na Podmínkách)', /Neuloženo online — liší se 2 údaje/.test(k3.lisi.text)
    && k3.lisi.tl.includes('Zveřejnit změny online') && /onlineZverejniFirmu\(\)/.test(k3.lisi.onclick), JSON.stringify(k3.lisi));
  zkus('vedoucí: jen ke čtení, žádné tlačítko zveřejnění', /Jen ke čtení/.test(k3.vedouci.text) && k3.vedouci.tl.join() === 'Zavřít', JSON.stringify(k3.vedouci));
  zkus('řádek cizího aktivního účtu má tlačítko Náhled', k3.radekCizi === true, JSON.stringify(k3));
  zkus('vlastní, vypnutý a archivovaný účet tlačítko Náhled nemá', k3.radekJa === false && k3.radekVypnuty === false && k3.radekArchiv === false, JSON.stringify(k3));
}

await s.evaluate(() => zavriNastaveni());
zkus('žádná chyba stránky', chyby.length === 0, chyby.join(' | '));
await b.close();
console.log(`\n${ok} prošlo, ${fail} selhalo`);
process.exit(fail ? 1 : 0);
