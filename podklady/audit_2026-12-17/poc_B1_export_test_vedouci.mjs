/* PoC B1 (audit 17. 12. 2026, #924 SA5): od #923 smí hromadný export Controllingu i vedoucí.
 * Export (controlling_export.mjs) nefiltruje kalkulace TEST (#868: na ostrém webu jen administrátorovi),
 * takže vedoucí na ostrém webu dostane v exportu i zamčenou kalkulaci TEST-….
 * Jen lokálně: paměťové úložiště, PROSTREDI ostré (nenastavené), síť zakázaná.
 * Platí od #923 (v17.12.2, větev test); na stromu bez #923 dostane vedoucí 403 → „ODOLNÉ“.
 * Spuštění z kořene repa: node podklady/audit_2026-12-17/poc_B1_export_test_vedouci.mjs */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.ADMIN_EMAIL = 'spravce@priklad.cz';
for (const k of ['PIPEDRIVE_TOKEN', 'PIPEDRIVE_DOMENA', 'PROSTREDI', 'URL']) delete process.env[k];
const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(p) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (p || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});
globalThis.fetch = async (u) => { throw new Error('síť zakázaná: ' + u); };
const { default: prihlaseni } = await import('../../netlify/functions/prihlaseni.mjs');
const { default: uzivatele } = await import('../../netlify/functions/uzivatele.mjs');
const { default: zakazky } = await import('../../netlify/functions/zakazky.mjs');
const { default: controllingExport } = await import('../../netlify/functions/controlling_export.mjs');
const { jadro } = await import('../../netlify/lib/jadro.mjs');
await jadro();
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
const JEKLY = require('../../src/jekly.json');
const G = globalThis;
const post = (fn, url, telo, c) => fn(new Request(url, { method: 'POST', headers: c ? { cookie: c } : {}, body: JSON.stringify(telo) }));
const get = (fn, url, c) => fn(new Request(url, { headers: c ? { cookie: c } : {} }));
const login = async (e, h) => ((await post(prihlaseni, 'http://x/api/prihlaseni', { email: e, heslo: h })).headers.get('set-cookie') || '').split(';')[0];
const cA = await login('spravce@priklad.cz', 'Docasne.Heslo.123');
await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'vedouci@priklad.cz', jmeno: 'Ved', role: 'Vedoucí', heslo: 'VedouciHeslo1' }, cA);
const cV = await login('vedouci@priklad.cz', 'VedouciHeslo1');
const s = G.__TEST_ULOZISTE('zakazky');
const rejstrik = [];
for (const cislo of ['2026 - OPR - CN - 0801', 'TEST-2026-OPR-CN-0802']) {
  const zak = G.novaZakazka(); zak.cislo = cislo; zak.nazevAkce = 'PoC B1 ' + cislo; zak.objednatel = 'Zkušební s.r.o.';
  const v = zak.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2 });
  G.zamkniVariantu(v, { cislo: G.variantaCislo(zak, v), kdo: 'spravce@priklad.cz', typ: 'nabidka', vysledek: G.zamekVysledekSpocti(v, JEKLY, 'test') });
  v.zamek.kdy = '2026-10-05T09:00:00Z';
  const soubor = G.uloJmenoSouboru(zak);
  await s.zapis('z/' + soubor, zak);
  rejstrik.push(G.uloRejstrikZaznam(zak, { soubor, razitko: '2026-10-05T09:01:00Z' }));
}
await s.zapis('_rejstrik', { schema: 1, zakazky: rejstrik });
const rej = await (await get(zakazky, 'http://x/api/zakazky', cV)).json();
const vRejstriku = (rej.rejstrik.zakazky || []).map(z => z.cislo);
const r = await get(controllingExport, 'http://x/api/controlling/export?od=2026-10-01&do=2026-10-31&pd=vse&podle=zamceni', cV);
const o = await r.json();
const cisla = (o.exporty || []).map(e => e.strany[0].cislo);
console.log('rejstřík pro vedoucího:', vRejstriku.join(', '));
console.log('export pro vedoucího:', r.status, cisla.join(', '));
console.log(cisla.some(c => /TEST/.test(c)) ? 'ZRANITELNÉ: vedoucí na ostrém webu vyvezl kalkulaci TEST (rejstřík ji skrývá)' : 'ODOLNÉ');
