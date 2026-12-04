/* ============================================================
 * PN2 #870 — „PIPEDRIVE – NEPŘENESENO“ V PROHLÍŽEČI (src/ui/pn_ui.js)
 *   1. volba O5: kdy se ptá (jen první tisk CN bez dealu, PN aktivní, řídící,
 *      ne dalšímu zákazníkovi, ne po prodeji); uložení zámku počká na volbu
 *      a nese ji v `pdNeprenesVolba` (U1); autosave mezitím stojí; Escape =
 *      „později“; bez odpovědi se po limitu uloží samo (P1);
 *   2. informační okno: důvod z chyby (limit, síť, 5xx, 409), záznam PN-n,
 *      „Zkusit zápis teď“ jen u spojení / limitu a s právem;
 *   3. seznam: Dohrát jen vedoucí / administrátor s crm.pipedrive, Zrušit jen
 *      vedoucí / administrátor, obchodník jen „Otevřít“; escapování;
 *   4. značka v Přehledu (vlastník / správce, otevřené, kandidát po 30 min);
 *   5. cesta dohrání podle druhu (bez dealu → NAV-A);
 *   6. onlineApi s časovým limitem: síť a limit jako věta;
 *   7. zdroj: zamekPoTisku předá O5 modulu, autosave čeká, odeslání i prodej
 *      volají okno, „Nezapisovat“ = akce odmitnout.
 * Pojistka: před PN2 sada padá (src/ui/pn_ui.js neexistuje, háčky ve
 * zamek_ui / online_ui / odeslani_pd_ui / sod_ui chybí).
 * Spuštění: node src/test_pn_ui.js
 * ============================================================ */
const fs = require('fs');
const vm = require('vm');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };
const UI = f => fs.readFileSync(__dirname + '/ui/' + f, 'utf8');
const vyrizni = (zdroj, zacatek) => { const i = zdroj.indexOf(zacatek); return i < 0 ? '' : zdroj.slice(i, zdroj.indexOf('\n}\n', i) + 2); };
const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const cekej = ms => new Promise(h => setTimeout(h, ms));

let zdroj = '';
try { zdroj = UI('pn_ui.js'); } catch (e) { zdroj = ''; }
test('src/ui/pn_ui.js existuje a je v sestavení (build.py)', !!zdroj && /'ui\/pn_ui\.js'/.test(fs.readFileSync(__dirname + '/../build.py', 'utf8')));

function prostredi(o = {}) {
  const zaznam = { api: [], dlg: [], ulozeno: [], karta: [], casovace: [], posluchaci: [], odchod: [] };
  const zak = { varianty: [{ id: 'v1', ridici: true, zamek: { zamceno: true, typ: 'nabidka', kdy: '2026-12-04T10:00:00.000Z', cislo: '0870' } }],
    autor: 'obch@priklad.cz' };
  if (o.deal) zak.pdDealId = o.deal;
  const ctx = {
    ZAK: zak, esc, escJs: t => String(t), console,
    ONLINE_STAV: { ja: o.ja === null ? null : (o.ja || { email: 'obch@priklad.cz', role: 'Obchodník' }), soubor: 'Z-0870.json' },
    onlineMozne: () => true, pdnUiSmi: () => o.pravo !== false, ctrlPdDealIdNorm: d => String(d || '').trim(),
    odeslPdJinyZakaznik: () => (o.jiny ? 'B' : ''), prodStav: () => (o.prodano ? { v: zak.varianty[0] } : null),
    ridiciVarianta: z => z.varianty.find(v => v.ridici) || z.varianty[0],
    volba: (t, m, opt) => { zaznam.dlg.push({ druh: 'volba', text: t, moznosti: m.map(x => x.kod), nadpis: opt && opt.nadpis });
      return o.volba instanceof Promise ? o.volba : Promise.resolve(o.volba === undefined ? 'pozdeji' : o.volba); },
    hlaska: (t, opt) => { zaznam.dlg.push({ druh: 'hlaska', text: t, nadpis: opt && opt.nadpis }); return Promise.resolve(); },
    window: { addEventListener: (t) => zaznam.posluchaci.push(t) },
    onlineUloz: (opts) => { zaznam.odchod.push(Object.assign({ volba: JSON.parse(JSON.stringify(zak.pdNeprenesVolba || null)) }, opts)); return Promise.resolve(true); },
    zamekPoTiskuUloz: () => { zaznam.ulozeno.push(JSON.parse(JSON.stringify(zak.pdNeprenesVolba || null))); ctx.ZAMEK_ULOZ_SLIB = 'slib'; return true; },
    odeslPdPoZamku: (v, typ, slib) => zaznam.karta.push([v.id, typ, slib]),
    ODESL_PD: { info: '' }, render: () => {},
    onlineApi: (c, t) => { zaznam.api.push([c, t]); return Promise.resolve(o.seznam || { ok: true, aktivni: true, polozky: [], smazane: [] }); },
    setTimeout: (f, ms) => { zaznam.casovace.push({ f, ms }); return zaznam.casovace.length; }, clearTimeout: () => {},
    Date, JSON, Object, Array, String, Number, Math, Promise, Set, Error,
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(zdroj + '\n;this.PN_UI = PN_UI; this.PN_UI_TEXT = PN_UI_TEXT;', ctx);
  ctx.PN_UI.aktivni = o.aktivni === undefined ? true : o.aktivni;
  return { ctx, zak, zaznam };
}

(async () => {
if (zdroj) {
  /* ---------- 1. volba O5 ---------- */
  {
    let p = prostredi();
    test('O5 platí: první tisk CN bez dealu, PN aktivní, řídící varianta', p.ctx.pnUiO5Plati(p.zak.varianty[0], 'nabidka') === true);
    test('O5 neplatí: s dealem', prostredi({ deal: '870' }).ctx.pnUiO5Plati(p.zak.varianty[0], 'nabidka') === false);
    test('O5 neplatí: PN neaktivní (zápis vypnutý / neznámý — O2)', prostredi({ aktivni: false }).ctx.pnUiO5Plati(p.zak.varianty[0], 'nabidka') === false
      && prostredi({ aktivni: null }).ctx.pnUiO5Plati(p.zak.varianty[0], 'nabidka') === false);
    test('O5 neplatí: nabídka jen pro dalšího zákazníka / prodaná zakázka', prostredi({ jiny: true }).ctx.pnUiO5Plati(p.zak.varianty[0], 'nabidka') === false
      && prostredi({ prodano: true }).ctx.pnUiO5Plati(p.zak.varianty[0], 'nabidka') === false);
    test('O5 neplatí: SoD a plná moc (jen cenová nabídka)', p.ctx.pnUiO5Plati(p.zak.varianty[0], 'sod') === false && p.ctx.pnUiO5Plati(p.zak.varianty[0], 'plnaMoc') === false);
    test('O5 neplatí: nepřihlášený', prostredi({ ja: null }).ctx.pnUiO5Plati(p.zak.varianty[0], 'nabidka') === false);
    const ne = prostredi(); ne.zak.varianty.push({ id: 'v2', ridici: false, zamek: { zamceno: true, typ: 'nabidka', kdy: 'x' } });
    test('O5 neplatí: ne-řídící varianta („jen poznámka“)', ne.ctx.pnUiO5Plati(ne.zak.varianty[1], 'nabidka') === false);

    let pusť; const odpoved = new Promise(h => { pusť = h; });
    p = prostredi({ volba: odpoved });
    const prevzal = p.ctx.pnUiO5PoTisku(p.zak.varianty[0], 'nabidka');
    test('O5: modul převezme uložení zámku a zeptá se (dvě volby, nadpis)', prevzal === true && p.zaznam.dlg.length === 1
      && JSON.stringify(p.zaznam.dlg[0].moznosti) === '["pozdeji","nikdy"]' && /není navázaná na deal/.test(p.zaznam.dlg[0].nadpis));
    test('O5: do odpovědi se zámek NEUKLÁDÁ a autosave stojí (pnUiVolbaCeka)', p.zaznam.ulozeno.length === 0 && p.ctx.pnUiVolbaCeka() === true);
    pusť('nikdy'); await cekej(5);
    test('O5 „Zakázka deal mít nebude“: uložení zámku nese volbu nikdy (U1)', p.zaznam.ulozeno.length === 1
      && JSON.stringify(p.zaznam.ulozeno[0]) === JSON.stringify([{ varianta: 'v1', zamekKdy: '2026-12-04T10:00:00.000Z', volba: 'nikdy' }]), p.zaznam.ulozeno);
    test('O5: po odpovědi karta odeslání se slibem uložení, autosave zase běží', p.zaznam.karta.length === 1 && p.zaznam.karta[0][2] === 'slib'
      && p.ctx.pnUiVolbaCeka() === false && /deal mít nebude/.test(p.ctx.ODESL_PD.info));
    p = prostredi({ volba: null });
    p.ctx.pnUiO5PoTisku(p.zak.varianty[0], 'nabidka'); await cekej(5);
    test('O5: Escape / klik mimo = „Deal doplním později“ (výchozí serveru)', p.zaznam.ulozeno.length === 1 && p.zaznam.ulozeno[0][0].volba === 'pozdeji');
    /* Bez odpovědi: pojistka uloží zámek po limitu (bez volby) — tisk ani uložení nečekají věčně. */
    p = prostredi({ volba: new Promise(() => {}) });
    p.ctx.pnUiO5PoTisku(p.zak.varianty[0], 'nabidka');
    const pojistka = p.zaznam.casovace.find(c => c.ms === p.ctx.PN_UI_VOLBA_MAX_MS || c.ms === 60000);
    test('O5: pojistka nastavená na nejvýš 60 s', !!pojistka && pojistka.ms <= 60000);
    if (pojistka) pojistka.f();
    test('O5: po limitu se zámek uloží bez volby a autosave se uvolní', p.zaznam.ulozeno.length === 1 && p.zaznam.ulozeno[0] === null && p.ctx.pnUiVolbaCeka() === false);
    /* Pozdní „nikdy“ po pojistce: zámek se znovu neukládá, obchodník dostane vysvětlení. */
    let pusť2; const pozdni = new Promise(h => { pusť2 = h; });
    p = prostredi({ volba: pozdni });
    p.ctx.pnUiO5PoTisku(p.zak.varianty[0], 'nabidka');
    p.zaznam.casovace.find(c => c.ms === 60000).f();
    pusť2('nikdy'); await cekej(5);
    test('O5: pozdní „nikdy“ po uložení → jedno uložení, hláška o zrušení u vedoucího', p.zaznam.ulozeno.length === 1
      && p.zaznam.dlg.some(d => d.druh === 'hlaska' && /zrušení/.test(d.text)));
    /* N1 (revize Fable 3): zavření stránky během čekání → zámek se uloží hned, bez volby, s keepalive. */
    p = prostredi({ volba: new Promise(() => {}) });
    test('N1: posluchače beforeunload a pagehide registrované', p.zaznam.posluchaci.includes('beforeunload') && p.zaznam.posluchaci.includes('pagehide'), p.zaznam.posluchaci);
    test('N1: bez čekající volby odchod nic neukládá', p.ctx.pnUiPriOdchodu() === false && p.zaznam.odchod.length === 0);
    p.ctx.pnUiO5PoTisku(p.zak.varianty[0], 'nabidka');
    const odesel = p.ctx.pnUiPriOdchodu();
    test('N1: čekající volba + odchod → uložení zámku hned (keepalive, fronta, bez volby)', odesel === true && p.zaznam.odchod.length === 1
      && p.zaznam.odchod[0].keepalive === true && p.zaznam.odchod[0].fronta === true && p.zaznam.odchod[0].volba === null, p.zaznam.odchod);
    test('N1: autosave se uvolní a druhý odchod / pojistka už neukládají', p.ctx.pnUiVolbaCeka() === false && p.ctx.pnUiPriOdchodu() === false
      && (p.zaznam.casovace.find(c => c.ms === 60000).f(), p.zaznam.ulozeno.length === 0 && p.zaznam.odchod.length === 1));
    p = prostredi({ deal: '870' });
    test('O5: s dealem modul nic nepřevezme (obvyklá cesta zamekPoTisku)', p.ctx.pnUiO5PoTisku(p.zak.varianty[0], 'nabidka') === false && p.zaznam.dlg.length === 0);
    p = prostredi(); p.ctx.odeslPdJinyZakaznik = () => { throw new Error('rozbité'); };
    test('O5: výjimka uvnitř = obvyklá cesta, nic nehází (P1)', p.ctx.pnUiO5PoTisku(p.zak.varianty[0], 'nabidka') === false && p.ctx.pnUiVolbaCeka() === false);
  }

  /* ---------- 2. informační okno ---------- */
  {
    const p = prostredi();
    const D = (e) => p.ctx.pnUiDuvod(e);
    test('důvod: časový limit / 504 → casLimit, smí znovu', D({ casLimit: true }).kod === 'casLimit' && D({ stav: 504, message: 'x' }).kod === 'casLimit' && D({ stav: 504 }).znovu);
    test('důvod: síť / 502 / 503 → spojeni, smí znovu', D({ sit: true }).kod === 'spojeni' && D({ stav: 502 }).kod === 'spojeni' && D({ stav: 503 }).znovu);
    test('důvod: 409 zastaveno → odmítnuto serverem, znovu ne', D({ stav: 409, message: 'Deal je ztracený', data: { kod: 'zastaveno' } }).kod === 'odmitnuto'
      && !D({ stav: 409 }).znovu && /Server zápis odmítl: Deal je ztracený/.test(D({ stav: 409, message: 'Deal je ztracený' }).text));
    test('důvod: jiná chyba → Pipedrive zápis odmítl', D({ stav: 400, message: 'pole' }).kod === 'pipedrive');
    p.zak.pdNeprenes = { zaznamy: [{ id: 'PN-3', druh: 'odeslani', varianta: 'v1', zamekKdy: 'k', stav: 'otevreny' },
      { id: 'PN-2', druh: 'odeslani', varianta: 'v1', zamekKdy: 'k', stav: 'dohran' }, { id: 'PN-4', druh: 'prodej', varianta: 'v1', zamekKdy: 'k', stav: 'otevreny' }] };
    const z = p.ctx.pnUiZaznamU(p.zak, ['odeslani'], 'v1', 'k');
    test('záznam u zakázky: otevřený svého druhu, varianty a zámku', z && z.id === 'PN-3' && !p.ctx.pnUiZaznamU(p.zak, ['odeslani'], 'v2', 'k'));
    const t1 = p.ctx.pnUiOknoText('odeslani', D({ stav: 502 }), z);
    test('okno odeslání: „Nabídka je vytištěná a platí. Do Pipedrive se nepřenesla.“ + důvod + PN-3 + nic dalšího', t1.startsWith(p.ctx.PN_UI_TEXT.odeslaniNadpis)
      && /Důvod: Spojení se nepodařilo/.test(t1) && /\(PN-3\) je uložený u zakázky a v připomínkách/.test(t1) && /Nic dalšího dělat nemusíte/.test(t1), t1);
    const t2 = p.ctx.pnUiOknoText('prodej', D({ sit: true }), null);
    test('okno prodeje bez záznamu při výpadku sítě: „Prodej platí“ + založí se, jakmile bude spojení', t2.startsWith('Prodej platí. Do Pipedrive se nepřenesl.')
      && /jakmile bude spojení/.test(t2) && !/PN-/.test(t2), t2);
    const t3 = p.ctx.pnUiOknoText('odeslani', D({ stav: 409, message: 'x' }), null);
    test('okno bez záznamu a bez sítě (PN vypnuté) netvrdí, že záznam je', !/je uložený/.test(t3) && !/jakmile/.test(t3), t3);
    const okno = async (pravo, e) => { const q = prostredi({ pravo, volba: 'znovu' }); q.zak.pdNeprenes = p.zak.pdNeprenes;
      const r = await q.ctx.pnUiOknoNeprenos('odeslani', e, { varianta: 'v1', zamekKdy: 'k' }); return { r, dlg: q.zaznam.dlg }; };
    let w = await okno(true, { stav: 502 });
    test('okno: spojení + právo → [Rozumím] [Zkusit zápis teď], vrací „znovu“', w.r === 'znovu' && w.dlg[0].druh === 'volba'
      && JSON.stringify(w.dlg[0].moznosti) === '["ok","znovu"]' && /PN-3/.test(w.dlg[0].text));
    w = await okno(false, { stav: 502 });
    test('okno: bez práva crm.pipedrive jen „Rozumím“', w.r === '' && w.dlg[0].druh === 'hlaska');
    w = await okno(true, { stav: 409, message: 'zastaveno' });
    test('okno: odmítnutí serverem jen „Rozumím“ (zkoušet znovu nemá smysl)', w.r === '' && w.dlg[0].druh === 'hlaska');
    const q = prostredi(); q.ctx.volba = () => { throw new Error('dialog spadl'); };
    test('okno nikdy nehází (P1)', await q.ctx.pnUiOknoNeprenos('odeslani', { stav: 502 }, {}) === '');
  }

  /* ---------- 3. seznam a role ---------- */
  {
    const seznam = { ok: true, aktivni: true, polozky: [{ soubor: 'Z-<img src=x>.json', cisloZakazky: '<b>OPR</b>', autor: 'obch@priklad.cz',
      zaznamy: [{ id: 'PN-1', druh: 'odeslani', druhText: 'odeslání nabídky', duvod: 'bezDealu', duvodText: 'zakázka není navázaná na deal',
        varianta: 'v1', cislo: '"><script>x</script>', deal: '', kdo: { email: 'obch@priklad.cz', jmeno: 'Obch' }, kdy: '2026-12-04T10:00:00.000Z', pocet: 1,
        posledni: { veta: 'Nabídka <i>bez</i> dealu' } },
      { druh: 'odeslani', druhText: 'odeslání nabídky', duvod: 'nerozhodnuto', duvodText: 'nerozhodnuto', varianta: 'v1', zamekKdy: 'k', deal: '5', kdo: {}, odvozeny: true, pocet: 1, posledni: {} }] }],
      smazane: [{ soubor: 'Z-smaz.json', id: 'PN-9', pripominka: 'P-0001' }] };
    const html = async (ja, pravo) => { const p = prostredi({ ja, pravo, seznam }); await p.ctx.pnUiNacti(); return { h: p.ctx.pnUiSeznamHtml(), p }; };
    let r = await html({ email: 'obch@priklad.cz', role: 'Obchodník' }, true);
    test('seznam: počet = 2 záznamy + 1 smazaná', r.p.ctx.pnUiPocet() === 3);
    test('obchodník: jen „Otevřít zakázku“, ne Dohrát ani Zrušit', /data-pn-akce="otevrit"/.test(r.h) && !/data-pn-akce="dohrat"/.test(r.h) && !/data-pn-akce="zrusit"/.test(r.h));
    test('escapování: číslo zakázky, číslo nabídky i věta', !/<script>|<img src=x>|<b>OPR<\/b>|<i>bez<\/i>/.test(r.h) && /&lt;b&gt;OPR/.test(r.h));
    test('odvozený záznam: „odvozeně (po 30 min)“, smazaná zakázka: „dohrát nejde“', /odvozeně \(po 30 min\)/.test(r.h) && /dohrát nejde/.test(r.h));
    r = await html({ email: 'v@priklad.cz', role: 'Vedoucí' }, true);
    test('vedoucí s crm.pipedrive: Dohrát i Zrušit', /data-pn-akce="dohrat"/.test(r.h) && /data-pn-akce="zrusit"/.test(r.h));
    r = await html({ email: 'v@priklad.cz', role: 'Vedoucí' }, false);
    test('vedoucí BEZ crm.pipedrive: Zrušit ano, Dohrát ne', !/data-pn-akce="dohrat"/.test(r.h) && /data-pn-akce="zrusit"/.test(r.h));
    r = await html({ email: 'a@priklad.cz', role: 'Administrátor' }, true);
    test('administrátor: Dohrát i Zrušit', /data-pn-akce="dohrat"/.test(r.h) && /data-pn-akce="zrusit"/.test(r.h));
    r = await html({ email: 'v@priklad.cz', role: 'Vedoucí obchodu' }, true);
    test('starý název „Vedoucí obchodu“ = vedoucí', /data-pn-akce="dohrat"/.test(r.h));
    const vyp = prostredi({ ja: { email: 'a@priklad.cz', role: 'Administrátor' }, seznam: Object.assign({}, seznam, { aktivni: false }) });
    await vyp.ctx.pnUiNacti();
    test('zápis vypnutý (aktivni false): Dohrát se nenabízí, věta o vypnutí', !/data-pn-akce="dohrat"/.test(vyp.ctx.pnUiSeznamHtml()) && /na serveru vypnutý/.test(vyp.ctx.pnUiSeznamHtml()));
    test('lišta: tlačítko s počtem, bez záznamů nic', /pn-lista-btn/.test(r.p.ctx.pnUiListaTlacitko()) && prostredi().ctx.pnUiListaTlacitko() === '');
    test('čip v Připomínkách: id „pipedrive“, oddělený od „Nové“', /data-filtr="pipedrive"/.test(r.p.ctx.pnUiCipHtml(false, 'x()')) && !/data-filtr="nove"/.test(r.p.ctx.pnUiCipHtml(false, 'x()')));
    /* Zrušení: krátký důvod → bez volání serveru; platný → POST zrusit (id / odvozený). */
    const z = prostredi({ ja: { email: 'v@priklad.cz', role: 'Vedoucí' }, seznam });
    await z.ctx.pnUiNacti();
    z.ctx.pnUiZrusitOtevri(0, 0); z.ctx.PN_UI.zruseni.duvod = 'krátký';
    const pred = z.zaznam.api.length;
    await z.ctx.pnUiZrusit();
    test('zrušení: důvod pod 10 znaků → hláška, server se nevolá', z.zaznam.api.length === pred && /10–300/.test(z.ctx.PN_UI.hlaska));
    z.ctx.PN_UI.zruseni = { i: 0, j: 1, duvod: 'deal vznikl ručně, dohráno mimo kalkulátor' };
    await z.ctx.pnUiZrusit();
    const post = z.zaznam.api.find(a => a[1] && a[1].akce === 'zrusit');
    test('zrušení odvozeného: POST s odvozeny {druh, varianta, zamekKdy} a důvodem', post && post[1].odvozeny && post[1].odvozeny.druh === 'odeslani'
      && post[1].odvozeny.zamekKdy === 'k' && !post[1].id && post[1].duvod.length >= 10, post);
    const ob = prostredi({ seznam }); await ob.ctx.pnUiNacti();
    ob.ctx.pnUiZrusitOtevri(0, 0);
    test('obchodník zrušení neotevře', ob.ctx.PN_UI.zruseni === null);
  }

  /* ---------- 4. značka v Přehledu ---------- */
  {
    const p = prostredi();
    const s = (z) => p.ctx.pnUiRejstrikStitek(z);
    test('značka: vlastník, 2 otevřené → „⚠ Pipedrive 2“', /data-pn-stitek="2"/.test(s({ autor: 'obch@priklad.cz', pn: { otevrene: 2 } })));
    test('značka: cizí obchodník nevidí', s({ autor: 'jiny@priklad.cz', pn: { otevrene: 2 } }) === '');
    const v = prostredi({ ja: { email: 'v@priklad.cz', role: 'Vedoucí' } });
    test('značka: vedoucí vidí i cizí', /data-pn-stitek/.test(v.ctx.pnUiRejstrikStitek({ autor: 'jiny@priklad.cz', pn: { otevrene: 1 } })));
    test('značka: kandidát před 31 min ano, před 10 min ne, bez pn nic',
      /data-pn-stitek="0"/.test(s({ autor: 'obch@priklad.cz', pn: { otevrene: 0, kandidat: new Date(Date.now() - 31 * 60000).toISOString() } }))
      && s({ autor: 'obch@priklad.cz', pn: { otevrene: 0, kandidat: new Date(Date.now() - 10 * 60000).toISOString() } }) === ''
      && s({ autor: 'obch@priklad.cz' }) === '');
  }

  /* ---------- 5. cesta dohrání ---------- */
  {
    const p = prostredi();
    const C = (z, zak) => p.ctx.pnUiDohratCesta(z, zak).cesta;
    test('dohrání: odeslání s dealem → náhled odeslání; bez dealu → nejdřív NAV-A', C({ druh: 'odeslani' }, { pdDealId: '5' }) === 'odeslani' && C({ druh: 'odeslani' }, {}) === 'navazat');
    test('dohrání: prodej / kontakty → náhled prodeje; bez dealu NAV-A', C({ druh: 'prodej' }, { pdDealId: '5' }) === 'prodej' && C({ druh: 'kontakty' }, { pdDealId: '5' }) === 'prodej'
      && C({ druh: 'prodej' }, {}) === 'navazat');
    const pp = prostredi({ prodano: true });
    test('dohrání: fáze u prodané varianty → ověření prodeje, jinak odeslání', pp.ctx.pnUiDohratCesta({ druh: 'faze', varianta: 'v1' }, pp.zak).cesta === 'fazeProdej'
      && p.ctx.pnUiDohratCesta({ druh: 'faze', varianta: 'v1' }, p.zak).cesta === 'fazeOdeslani');
    test('dohrání: organizace → zápis organizace vítěze; odkaz → ručně', C({ druh: 'organizace' }, {}) === 'organizace' && C({ druh: 'odkaz' }, {}) === 'rucne');
    const o = prostredi(); await o.ctx.pnUiNacti();
    o.ctx.PN_UI.polozky = [{ soubor: 'a', zaznamy: [{ druh: 'odeslani' }] }];
    let otevreno = 0; o.ctx.onlineOtevri = () => { otevreno++; return Promise.resolve(true); };
    await o.ctx.pnUiDohrat(0, 0);
    test('Dohrát: obchodník nic neotevře (jen vedoucí / administrátor)', otevreno === 0);
  }
}

/* ---------- 6. onlineApi s časovým limitem ---------- */
{
  const kod = vyrizni(UI('online_ui.js'), 'function onlineApi(');
  test('onlineApi má volbu casMs (AbortController, casLimit / sit)', /volby\.casMs/.test(kod) && /casLimit = true/.test(kod) && /sit = true/.test(kod));
  const spust = async (fetchImpl, casMs) => {
    const ctx = { fetch: fetchImpl, AbortController, setTimeout, clearTimeout, ONLINE_STAV: { ja: null }, onlineZprava: () => {}, Promise, JSON, Error };
    vm.createContext(ctx); vm.runInContext(kod, ctx);
    try { await ctx.onlineApi('/api/x', { a: 1 }, undefined, { casMs }); return null; } catch (e) { return e; }
  };
  let e = await spust(() => Promise.reject(new TypeError('Failed to fetch')), 1000);
  test('síťová chyba → sit, česká věta (ne text prohlížeče)', e && e.sit === true && !/Failed to fetch/.test(e.message) && /Spojení se serverem/.test(e.message), e && e.message);
  e = await spust((u, o) => new Promise((h, r) => { o.signal.addEventListener('abort', () => r(new Error('AbortError'))); }), 30);
  test('limit → casLimit, věta „nepotvrdil“', e && e.casLimit === true && /nepotvrdil/.test(e.message), e && e.message);
  e = await spust(() => Promise.resolve({ ok: false, status: 502, json: () => Promise.resolve({ ok: false, chyba: 'Pipedrive neodpověděl' }) }), 1000);
  test('odpověď 502 dál jako dřív (stav 502, text serveru)', e && e.stav === 502 && e.message === 'Pipedrive neodpověděl');
  {
    const ctx2 = { fetch: (u, o) => { ctx2.o = o; return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true }) }); },
      AbortController, setTimeout, clearTimeout, ONLINE_STAV: { ja: null }, onlineZprava: () => {}, Promise, JSON, Error };
    vm.createContext(ctx2); vm.runInContext(kod, ctx2);
    await ctx2.onlineApi('/api/zakazky', { a: 1 }, undefined, { keepalive: true });
    const male = ctx2.o.keepalive === true;
    await ctx2.onlineApi('/api/zakazky', { a: 'x'.repeat(70000) }, undefined, { keepalive: true });
    test('N1: keepalive jen pro tělo pod 60 kB (mez prohlížeče)', male && !ctx2.o.keepalive);
  }
  test('N1: onlineUloz předá keepalive do onlineApi', /onlineApi\('\/api\/zakazky', telo, undefined, opts\.keepalive \? \{ keepalive: true \} : undefined\)/.test(UI('online_ui.js')));
  e = await spust(() => Promise.reject(new TypeError('Failed to fetch')), 0);
  test('bez casMs se chování nemění (text prohlížeče)', e && /Failed to fetch/.test(e.message) && !e.sit);
}

/* ---------- 7. háčky ve zdrojích ---------- */
{
  const zam = vyrizni(UI('zamek_ui.js'), 'function zamekPoTisku(');
  test('zamekPoTisku: první zámek předá volbu O5 modulu PŘED uložením', /if \(prvni && typeof pnUiO5PoTisku === 'function' && pnUiO5PoTisku\(v, typ\)\) return v\.zamek;/.test(zam)
    && zam.indexOf('pnUiO5PoTisku(v, typ)') < zam.indexOf('zamekPoTiskuUloz()'));
  const onl = UI('online_ui.js');
  test('autosave stojí, dokud čeká volba O5', /pnUiVolbaCeka === 'function' && pnUiVolbaCeka\(\)\) return;/.test(onl));
  test('po přihlášení se načte seznam, při odhlášení vynuluje; lišta a Přehled mají značku', /pnUiNacti\(\)/.test(onl) && /pnUiReset\(\)/.test(onl)
    && /pnUiListaTlacitko\(\)/.test(onl) && /pnUiRejstrikStitek\(z\)/.test(onl));
  const od = vyrizni(UI('odeslani_pd_ui.js'), 'async function odeslPdZapis(');
  test('odeslání: zápis s časovým limitem a okno PN po chybě', /casMs: typeof PN_UI_ZAPIS_MS/.test(od) && /pnUiOknoNeprenos\('odeslani'/.test(od));
  test('odeslání: v potvrzení už není „Nezapisovat“ (vědomá volba je zvláštní tlačítko)', !/ne: 'Nezapisovat'/.test(od));
  const nz = vyrizni(UI('odeslani_pd_ui.js'), 'async function odeslPdNezapisovatUI(');
  test('„Nezapisovat do Pipedrive“: potvrzení a POST akce odmitnout', /akce: 'odmitnout'/.test(nz) && /potvrd\(/.test(nz));
  const pr = vyrizni(UI('sod_ui.js'), 'async function prodPdUiZapis(');
  test('prodej: zápis s časovým limitem a okno PN po chybě', /casMs: typeof PN_UI_ZAPIS_MS/.test(pr) && /pnUiOknoNeprenos\('prodej'/.test(pr));
  const pp = UI('pripominky_ui.js');
  test('Připomínky: čip správce a záložka panelu „Pipedrive – nepřeneseno“', /pnUiCipHtml\(sp\.filtr === 'pipedrive'/.test(pp) && /tab\('pipedrive'/.test(pp)
    && /sp\.filtr === 'pipedrive' && typeof pnUiSeznamHtml/.test(pp));
}

/* ---------- 8. karta odeslání: tlačítko „Nezapisovat“ a stopa ---------- */
{
  const nacti = f => { const m = require(f); Object.keys(m).forEach(k => { global[k] = m[k]; }); return m; };
  nacti('./preklad.js'); nacti('./format.js'); nacti('./engine.js'); nacti('./engine_proj.js'); nacti('./techspec.js');
  const ZC = require('./zkusebni_cenik.js');
  global.DEFAULT_CENIK = ZC.zkusebniCenik(); global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
  const zk = nacti('./zakazka.js'), ZM = nacti('./zamek.js');
  const zak = zk.novaZakazka(); const v = zak.varianty[0];
  ZM.zamkniVariantu(v, { typ: 'nabidka', kdy: '2026-12-04T10:00:00.000Z', cislo: '0870' });
  zak.pdDealId = '870';
  const ctx = { ZAK: zak, aktivniVarianta: z => z.varianty[0], ONLINE_STAV: { soubor: 'Z-0870.json', ja: { email: 'a@priklad.cz' } },
    pdnUiOnline: () => true, pdnUiSmi: () => true, render: () => {}, esc, PDN_REZIM: {}, onlineApi: () => Promise.resolve({}), Promise, Object, Array, String, JSON };
  vm.createContext(ctx); vm.runInContext(UI('odeslani_pd_ui.js'), ctx);
  let h = ctx.odeslPdKarta();
  test('karta odeslání s dealem: tlačítko „Nezapisovat do Pipedrive“', /id="odeslPdNezapisovat"/.test(h));
  zak.pdNeprenes = { stopy: [{ druh: 'nezapisovat', varianta: v.id, zamekKdy: v.zamek.kdy }] };
  h = ctx.odeslPdKarta();
  test('po volbě „Nezapisovat“: stav „nezapisuje se“ a tlačítko zmizí', /nezapisuje se \(zvoleno „Nezapisovat“\)/.test(h) && !/id="odeslPdNezapisovat"/.test(h));
}

console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL výjimka v sadě', e && e.stack); process.exit(1); });
