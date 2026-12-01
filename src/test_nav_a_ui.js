/* NAV-A #835 krok A (rozhodnutí J. V. 30. 11. 2026) — tlačítko „Navázat na deal…“
 * v hlavičce zakázky a dialog navázání (src/ui/pd_vazba_ui.js) v pískovišti:
 *   – tlačítko vidí jen administrátor a vedoucí obchodu, jen u online zakázky
 *     bez živé vazby (přepojení je krok B),
 *   – dialog: číslo dealu → náhled ze serveru → volba, výchozí (první, primární)
 *     „Navázat a přepsat CN“ → potvrzení s otiskem náhledu a prepisCn,
 *   – CN sedí → přepis se nenabízí; vypnutý zápis → jen hláška, nic se neposílá,
 *   – odmítnutý deal → navíc „Přesto navázat“ (výchozí Ne),
 *   – hlavička zakázky se z dealu nedoplňuje (dialog to říká, server to hlídá).
 * Server hlídá netlify/test_nav_a_navazani.mjs.
 * Pojistka: před NAV-A funkce pdNavazatTlacitko / pdNavazatUI neexistují (sada padá).
 *
 * Spuštění: cd src && node test_nav_a_ui.js */
const fs = require('fs');
const vm = require('vm');
let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };

const S = { api: [], dotaz: null, volba: null, volbaMoznosti: null, potvrd: null, potvrdOpts: null, hlasky: [], otevreno: 0, nahled: null };
const ctx = {
  console, ONLINE_STAV: { ja: null, soubor: 'Z1.json' }, ZAK: null,
  esc: (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
  escJs: (s) => String(s), ctrlPdDealIdNorm: (x) => String(x == null ? '' : x).trim(), ctrlDenPraha: (k) => String(k).slice(0, 10),
  historieNeulozeno: () => false, historieOznacUlozeno: () => {}, render: () => {}, onlineZprava: () => {},
  onlineOtevri: async () => { S.otevreno++; },
  dotaz: async () => S.dotaz,
  volba: async (text, moznosti) => { S.volbaText = text; S.volbaMoznosti = moznosti; return typeof S.volba === 'function' ? S.volba(moznosti) : S.volba; },
  potvrd: async (text, opts) => { S.potvrdOpts = opts; return S.potvrd; },
  hlaska: async (t) => { S.hlasky.push(t); },
  onlineApi: async (cesta, telo) => { S.api.push(telo); if (telo.akce === 'navazat-nahled') return S.nahled; return { ok: true, deal: Number(telo.deal), zapsano: { odkaz: true, cn: !!telo.prepisCn } }; },
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/ui/pd_vazba_ui.js', 'utf8'), ctx, { filename: 'ui/pd_vazba_ui.js' });
const f = (n) => vm.runInContext(n, ctx);
const ADMIN = { email: 'spravce@priklad.cz', role: 'Administrátor' };
const VED = { email: 'vedouci@priklad.cz', role: 'Vedoucí' };
const OBCH = { email: 'autor@priklad.cz', role: 'Obchodník' };
const bez = { autor: 'autor@priklad.cz', varianty: [] };
const ziva = { autor: 'autor@priklad.cz', pdDealId: '4711', pdVazbaWebhook: { deal: '4711', stav: 'potvrzeno', cislo: 'CN-1', strana: 'ock' } };
const tl = (ja, zak, soubor = 'Z1.json') => { ctx.ONLINE_STAV.ja = ja; ctx.ONLINE_STAV.soubor = soubor; return f('pdNavazatTlacitko')(zak); };

test('administrátor: tlačítko „Navázat na deal…“ u zakázky bez vazby', /data-pd-vazba="navazat"/.test(tl(ADMIN, bez)) && /Navázat na deal…/.test(tl(ADMIN, bez)));
test('vedoucí obchodu: tlačítko vidí', /data-pd-vazba="navazat"/.test(tl(VED, bez)));
test('obchodník (i autor): tlačítko nevidí', tl(OBCH, bez) === '');
test('odhlášený: nic', tl(null, bez) === '');
test('zakázka s živou vazbou: místo navázání „Přepojit na jiný deal…“ (NAV-B)', /data-pd-vazba="prepojit"/.test(tl(ADMIN, ziva)) && !/data-pd-vazba="navazat"/.test(tl(ADMIN, ziva)));
test('zrušená vazba: tlačítko zase je', /navazat/.test(tl(ADMIN, { pdVazbaWebhook: { deal: '5', stav: 'zruseno' } })));
test('zakázka mimo online databázi: nic', tl(ADMIN, bez, '') === '');
test('tlačítko má cteni-ok (jde i u zamčené zakázky) a noprint', /cteni-ok/.test(tl(ADMIN, bez)) && /noprint/.test(tl(ADMIN, bez)));
test('hlavička zakázky (common.js) tlačítko vykresluje v OCK i PROJ', (fs.readFileSync(__dirname + '/ui/common.js', 'utf8')
  .match(/pdNavazatTlacitko\(ZAK\)/g) || []).length === 2);

const NAHLED = (o = {}) => Object.assign({ ok: true, deal: { id: 4711, nazev: 'CN-9 Hotel', stav: 'open', organizace: 'Zkušební a.s.' },
  cn: { dnes: 'CN-CIZI', nove: 'CN-9', sedi: false, chybi: 0, cisloZakazky: 'CN-9' }, odkaz: { dnes: 'prazdne', nove: 'https://x/?zakazka=Z1.json' },
  odmitnuty: false, otisk: 'a'.repeat(32), zapisPovolen: true, varovani: [] }, o);
const reset = () => { S.api = []; S.hlasky = []; S.otevreno = 0; S.volbaMoznosti = null; S.potvrdOpts = null; };

(async () => {
  ctx.ONLINE_STAV.ja = VED; ctx.ONLINE_STAV.soubor = 'Z1.json'; ctx.ZAK = bez;
  /* Výchozí volba = první primární „Navázat a přepsat CN“. */
  reset(); S.dotaz = ' 4711 '; S.nahled = NAHLED(); S.volba = (m) => m.find((x) => x.primary).kod;
  await f('pdNavazatUI')();
  test('dialog: náhled s číslem dealu, pak potvrzení s otiskem', S.api.length === 2 && S.api[0].akce === 'navazat-nahled' && S.api[0].deal === '4711'
    && S.api[1].akce === 'navazat' && S.api[1].otisk === 'a'.repeat(32), S.api);
  test('výchozí (primární, první) volba = přepsat CN → prepisCn true', S.volbaMoznosti[0].kod === 'cn' && S.volbaMoznosti[0].primary === true
    && S.api[1].prepisCn === true, S.volbaMoznosti);
  test('text náhledu: dnes / nově u CN i odkazu, hlavička se nedoplňuje', /dnes CN-CIZI → nově CN-9/.test(S.volbaText)
    && /Odkaz na kalkulaci: dnes prázdný/.test(S.volbaText) && /nedoplňuje/.test(S.volbaText), S.volbaText);
  test('po navázání se zakázka načte znovu', S.otevreno === 1);

  reset(); S.volba = 'cn';
  const api0 = ctx.onlineApi;
  ctx.onlineApi = async (c, telo) => (telo.akce === 'navazat' ? { ok: true, deal: 4711, zapsano: { odkaz: true, cn: true },
    varovani: ['Po zápisu má deal jiné hodnoty — nejspíš automatizace v Pipedrive.'] } : api0(c, telo));
  await f('pdNavazatUI')();
  ctx.onlineApi = api0;
  test('P6: varování po zápisu (automatizace) se ukáže hláškou', S.hlasky.some((x) => /automatizace/.test(x)), S.hlasky);

  reset(); S.volba = 'bez';
  await f('pdNavazatUI')();
  test('„Navázat bez přepisu CN“ → prepisCn false', S.api.length === 2 && S.api[1].prepisCn === false, S.api);

  reset(); S.nahled = NAHLED({ cn: { dnes: 'CN-9', nove: '', sedi: true, chybi: 0, cisloZakazky: 'CN-9' } }); S.volba = (m) => m[0].kod;
  await f('pdNavazatUI')();
  test('CN sedí: přepis se nenabízí (jen Navázat / Zrušit), prepisCn false', S.volbaMoznosti.map((x) => x.kod).join() === 'bez,'
    && S.api[1].prepisCn === false, S.volbaMoznosti);

  reset(); S.nahled = NAHLED({ zapisPovolen: false, varovani: ['Zápis do Pipedrive je vypnutý.'] });
  await f('pdNavazatUI')();
  test('zápis vypnutý: jen hláška s náhledem, potvrzení se neposílá', S.api.length === 1 && S.hlasky.length === 1 && /vypnutý/.test(S.hlasky[0]), S.api);

  reset(); S.nahled = NAHLED(); S.volba = '';
  await f('pdNavazatUI')();
  test('Zrušit → nic se neposílá', S.api.length === 1);

  reset(); S.dotaz = '12a';
  await f('pdNavazatUI')();
  test('neplatné číslo dealu → hláška, na server nic', S.api.length === 0 && /celé číslo/.test(S.hlasky[0] || ''));
  reset(); S.dotaz = null;
  await f('pdNavazatUI')();
  test('zrušený vstup → nic', S.api.length === 0 && !S.hlasky.length);

  reset(); S.dotaz = '4711'; S.nahled = NAHLED({ odmitnuty: true }); S.volba = 'cn'; S.potvrd = false;
  await f('pdNavazatUI')();
  test('odmítnutý deal: „Přesto navázat“ s výchozím Ne; Ne → nic', S.potvrdOpts && S.potvrdOpts.vychoziNe === true && S.api.length === 1);
  reset(); S.potvrd = true;
  await f('pdNavazatUI')();
  test('… Ano → odmitnutyPresto true', S.api.length === 2 && S.api[1].odmitnutyPresto === true, S.api);

  reset(); ctx.ONLINE_STAV.ja = OBCH; S.dotaz = '4711'; S.nahled = NAHLED(); S.volba = 'cn';
  await f('pdNavazatUI')();
  test('obchodník: dialog se vůbec neotevře', S.api.length === 0);
  /* Zakázka s živou vazbou: dialog přepojení (podrobně src/test_nav_bc_ui.js). */
  reset(); ctx.ONLINE_STAV.ja = ADMIN; ctx.ZAK = ziva; S.dotaz = '5000';
  S.nahled = NAHLED({ typ: 'prepojeni', stary: { id: 4711, stav: 'open', odkaz: 'nas', nove: 'smazat' } }); S.volba = 'bez';
  await f('pdNavazatUI')();
  test('zakázka s živou vazbou: otevře se přepojení s echem starého dealu', S.api.length === 2 && S.api[1].prepojitZ === '4711', S.api);

  console.log(`\n${ok} prošlo, ${fail} selhalo`);
  process.exit(fail ? 1 : 0);
})();
