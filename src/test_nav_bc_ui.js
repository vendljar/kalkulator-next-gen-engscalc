/* NAV-B #835 krok B (rozhodnutí J. V. 30. 11. 2026) — „Přepojit na jiný deal…“
 * v hlavičce zakázky (src/ui/pd_vazba_ui.js) v pískovišti:
 *   – tlačítko vidí administrátor a vedoucí obchodu u zakázky s dealem (živá
 *     vazba nebo jen číslo dealu), obchodník ne;
 *   – dialog: číslo NOVÉHO dealu (bez předvyplnění) → náhled → text „dnes / nově“
 *     se starým dealem a jeho odkazem → potvrzení nese echo prepojitZ;
 *   – volby se jmenují „Přepojit …“, hláška po úspěchu „přepojená z dealu …“.
 * Server hlídá netlify/test_nav_bc.mjs.
 * Pojistka: před NAV-B se u zakázky s vazbou tlačítko nevykreslí a dialog se
 * neotevře (sada padá).
 *
 * Spuštění: cd src && node test_nav_bc_ui.js */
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

const NAHLED = (o = {}) => Object.assign({ ok: true, deal: { id: 4711, nazev: 'CN-9 Hotel', stav: 'open', organizace: 'Zkušební a.s.' },
  cn: { dnes: 'CN-CIZI', nove: 'CN-9', sedi: false, chybi: 0, cisloZakazky: 'CN-9' }, odkaz: { dnes: 'prazdne', nove: 'https://x/?zakazka=Z1.json' },
  odmitnuty: false, otisk: 'a'.repeat(32), zapisPovolen: true, varovani: [] }, o);
const reset = () => { S.api = []; S.hlasky = []; S.otevreno = 0; S.volbaMoznosti = null; S.potvrdOpts = null; };

(async () => {
  test('administrátor: u zakázky s vazbou „Přepojit na jiný deal…“', /data-pd-vazba="prepojit"/.test(tl(ADMIN, ziva)) && /Přepojit na jiný deal…/.test(tl(ADMIN, ziva)));
  test('vedoucí: vidí také', /data-pd-vazba="prepojit"/.test(tl(VED, ziva)));
  test('obchodník (autor): nevidí', tl(OBCH, ziva) === '');
  test('jen číslo dealu (bez vazby) = taky přepojení', /data-pd-vazba="prepojit"/.test(tl(ADMIN, { autor: 'a@priklad.cz', pdDealId: '88' })));
  test('bez dealu = navázání, ne přepojení', /data-pd-vazba="navazat"/.test(tl(ADMIN, bez)) && !/prepojit/.test(tl(ADMIN, bez)));

  const PREP = (o = {}) => NAHLED(Object.assign({ typ: 'prepojeni', deal: { id: 5000, nazev: 'CN-9 Hotel nový', stav: 'open', organizace: 'Zkušební a.s.' },
    stary: { id: 4711, stav: 'open', odkaz: 'nas', nove: 'smazat' }, zakazka: { odeslana: false, prodana: false, sod: false } }, o));
  ctx.ONLINE_STAV.ja = VED; ctx.ONLINE_STAV.soubor = 'Z1.json'; ctx.ZAK = ziva;
  let dotazVychozi = null;
  const dotaz0 = ctx.dotaz;
  ctx.dotaz = async (t, v) => { dotazVychozi = [t, v]; return S.dotaz; };
  reset(); S.dotaz = '5000'; S.nahled = PREP(); S.volba = (m) => m.find((x) => x.primary).kod;
  let zprava = '';
  ctx.onlineZprava = (t) => { zprava = t; };
  const api0 = ctx.onlineApi;
  ctx.onlineApi = async (c, telo) => (telo.akce === 'navazat' ? (S.api.push(telo), { ok: true, deal: 5000, zapsano: { odkaz: true, cn: true }, stary: { id: 4711, odkaz: 'smazano' }, varovani: [] })
    : api0(c, telo));
  await f('pdNavazatUI')();
  ctx.onlineApi = api0; ctx.dotaz = dotaz0;
  test('dotaz na NOVÝ deal bez předvyplnění starého čísla', /NOVÉHO dealu/.test(dotazVychozi[0]) && dotazVychozi[1] === '', dotazVychozi);
  test('potvrzení nese echo prepojitZ = starý deal', S.api.length === 2 && S.api[1].akce === 'navazat' && S.api[1].prepojitZ === '4711' && S.api[1].otisk === 'a'.repeat(32), S.api);
  test('text: přepojení dnes → nově a starý deal „míří sem → smaže se“', /PŘEPOJENÍ: zakázka je dnes navázaná na deal 4711 \(open\) → nově deal 5000/.test(S.volbaText)
    && /Starý deal 4711 — odkaz na kalkulaci: míří sem → smaže se/.test(S.volbaText) && /Nový deal 5000/.test(S.volbaText), S.volbaText);
  test('volby „Přepojit a přepsat CN“ (výchozí) / „Přepojit bez přepisu CN“', S.volbaMoznosti[0].popis === 'Přepojit a přepsat CN' && S.volbaMoznosti[0].primary
    && S.volbaMoznosti[1].popis === 'Přepojit bez přepisu CN', S.volbaMoznosti);
  test('hláška po úspěchu: „přepojená z dealu 4711 na deal 5000“', /přepojená z dealu 4711 na deal 5000/.test(zprava), zprava);

  reset(); S.dotaz = '5000'; S.nahled = PREP({ stary: { id: 4711, stav: 'won', odkaz: 'cizi', nove: 'ponechat' } }); S.volba = 'bez';
  await f('pdNavazatUI')();
  test('cizí odkaz ve starém dealu: text „ponechá se“', /míří na jinou kalkulaci → ponechá se/.test(S.volbaText), S.volbaText);

  reset(); S.dotaz = '5000'; S.nahled = PREP({ varovani: ['Zakázka je prodaná: prodej zapsaný do dealu 4711 tam zůstává'] }); S.volba = '';
  await f('pdNavazatUI')();
  test('varování náhledu (prodaná) je v textu; Zrušit → nic', /prodej zapsaný do dealu 4711 tam zůstává/.test(S.volbaText) && S.api.length === 1);

  reset(); ctx.ONLINE_STAV.ja = OBCH; S.dotaz = '5000'; S.nahled = PREP();
  await f('pdNavazatUI')();
  test('obchodník: dialog přepojení se neotevře', S.api.length === 0);

  console.log(`\n${ok} prošlo, ${fail} selhalo`);
  process.exit(fail ? 1 : 0);
})();
