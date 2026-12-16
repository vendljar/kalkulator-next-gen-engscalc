/* PoC A1 (audit 16. 12. 2026, #905): obchodník zjistí NÁZEV libovolného dealu Pipedrive
 * uložením vlastní nové zakázky s pdDealId = číslo cizího dealu (zakazkaParTest čte deal
 * a uloží zak.pdDealNazev; GET /api/zakazky ho vrátí). Bez práva crm.pipedrive i s ním.
 * Jen lokálně: paměťové úložiště + simulátor Pipedrive, síť zakázaná.
 * Spuštění z kořene repa: node podklady/audit_2026-12-16/poc_A1_nazev_ciziho_dealu.mjs */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.ADMIN_EMAIL = 'spravce@priklad.cz';
for (const k of ['PIPEDRIVE_TOKEN', 'PIPEDRIVE_DOMENA', 'PROSTREDI', 'URL']) delete process.env[k];
process.env.PIPEDRIVE_SIMULATOR = '1';
const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(p) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (p || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});
globalThis.fetch = async (u) => { throw new Error('síť zakázaná: ' + u); };
const { default: prihlaseni } = await import('../../netlify/functions/prihlaseni.mjs');
const { default: program } = await import('../../netlify/functions/program.mjs');
const { default: zakazky } = await import('../../netlify/functions/zakazky.mjs');
const { default: uzivatele } = await import('../../netlify/functions/uzivatele.mjs');
const { default: zobrazeni } = await import('../../netlify/functions/zobrazeni.mjs');
const SIM = await import('../../netlify/lib/pipedrive_simulator.mjs');
const { jadro } = await import('../../netlify/lib/jadro.mjs');
await jadro();
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
const zk = require('../../src/zakazka.js');
const ZC = require('../../src/zkusebni_cenik.js');
const post = (fn, url, telo, c) => fn(new Request(url, { method: 'POST', headers: c ? { cookie: c } : {}, body: JSON.stringify(telo) }));
const get = (fn, url, c) => fn(new Request(url, { headers: c ? { cookie: c } : {} }));
const login = async (e, h) => ((await post(prihlaseni, 'http://x/api/prihlaseni', { email: e, heslo: h })).headers.get('set-cookie') || '').split(';')[0];
SIM.pdSimReset();
const cA = await login('spravce@priklad.cz', 'Docasne.Heslo.123');
await post(program, 'http://x/api/program', { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(), slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: 'poc' }, cA);
await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'obch@priklad.cz', jmeno: 'Obch', role: 'Obchodník', heslo: 'Heslo12345x' }, cA);
const cO = await login('obch@priklad.cz', 'Heslo12345x');
const zr = await (await get(zobrazeni, 'http://x/api/zobrazeni', cO)).json().catch(() => ({}));
const cizi = SIM.pdSimStav().data.dealy.find((d) => d.status === 'open');
const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - 7001'; z.nazevAkce = 'PoC A1'; z.pdDealId = String(cizi.id);
const v = z.varianty[0];
Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
v.data.cenik = ZC.zkusebniCenik(); v.data.proj.cenik = ZC.zkusebniCenikProj();
const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cO)).json();
const g = u.ok ? await (await get(zakazky, 'http://x/api/zakazky?soubor=' + encodeURIComponent(u.soubor), cO)).json() : {};
const nazev = g.zakazka && g.zakazka.pdDealNazev && g.zakazka.pdDealNazev.nazev;
console.log('uložení:', u.ok, u.chyba || '', '| deal', cizi.id, 'vlastník', cizi.owner_id || cizi.user_id);
console.log('pdDealNazev v GET:', JSON.stringify(g.zakazka && g.zakazka.pdDealNazev));
console.log('skutečný název dealu:', cizi.title);
console.log(nazev && nazev === cizi.title ? 'ZRANITELNÉ: obchodník přečetl název cizího dealu' : 'ODOLNÉ');
