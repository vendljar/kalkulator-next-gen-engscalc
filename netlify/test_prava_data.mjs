/* ============================================================
 * MATICE OPRÁVNĚNÍ — data zakázky na serveru: B26/B29 (kid, duplicitní id),
 * číslo po odeslání, pole mimo klíč zámku, dodatkové texty, B54 (ADMIN_EMAIL)
 *
 * ZT (8. 12. 2026): část rozdělené sady test_prava.mjs (řádky 3902–4405
 * původního souboru). Společná příprava je v netlify/pomoc_prava.mjs.
 * Spouští se `node netlify/test_prava_data.mjs`.
 * ============================================================ */

import {
  konec, CEN, UCTY, ZC, cAdmin, cenikJinak, get, obnova, pamet, popisy, post, program, stavPoCene, test, uzivatele, zakazkaCislo, zakazky, zam, zamkniJakoAplikace,
} from './pomoc_prava.mjs';
/* Cookie obchodníka z přípravy (v původní sadě definovaná v oddílu RELACE). */
const cObch = UCTY['Obchodník'].cookie;
/* Stav nastavení jako v původní sadě po oddílech ceny (test_prava_cena.mjs):
 * slevy bez minimální marže se stropy Obchodník 3 %, Vedoucí 10 %,
 * Administrátor 100 % a katalog trvalých položek #374 (pomoc_prava.mjs). */
await stavPoCene();
/* Platný ceník jako v původní sadě po oddílu ZAHRANIČNÍ CENÍK #181
 * (test_prava_ucty.mjs, v původním souboru poslední zveřejnění před touto
 * částí): jen dvě sazby + zahraniční odchylky. Zakázka z novaZakazka nese
 * výchozí volby (lak.rezim), které tenhle ceník nemá — B56 tak hlídá, že klíč
 * mimo platný ceník není cenová výjimka (mutace „výjimky: klíč, který platný
 * ceník nenese, je směs"; bez tohoto kroku ji po rozdělení nic nechytilo). */
{
  const r = await post(program, 'http://x/api/program', { cenik: { profilasKgKc: 80, montazHodKc: 750 },
    zahranicni: { ceny: { 'C.montazHodKc': 1000, 'X.podvrh': 999 }, jenZahr: { 'C.prekladyKc': true } } }, cAdmin);
  if (r.status !== 200) throw new Error('Příprava části data: zveřejnění ceníku vrátilo ' + r.status);
}

/* ============================================================
 * BEZPEČNOSTNÍ AUDIT 9. 9. 2026 — B26 (kid trvalých položek), B29 (duplicitní id)
 *
 * `kid` trvalé položky ceníku cestuje uvnitř uložené zakázky a administrátor
 * ho v obrazovce Ceník vkládá do onclick. Server ho do 9. 9. nekontroloval.
 * Duplicitní id varianty rozbilo párování zámků (první shoda) a každé další
 * uložení končilo 409. Obojí teď server odmítá 400.
 * ============================================================ */
console.log('\n===== AUDIT B26 / B29: KID TRVALÝCH POLOŽEK A DUPLICITNÍ ID =====\n');
{
  const uloz = (z) => post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cObch);
  const zProj = zakazkaCislo('2026 - OPR - CN - 0962');
  const d = zProj.varianty[0].data; d.proj = d.proj || {}; d.proj.cenik = d.proj.cenik || {};
  d.proj.cenik.vlastniPolozky = { zamereni: [{ kid: "pk1');fetch('/api/zaloha');//", nazev: 'x', typ: 'fix', cena: 1 }] };
  const r1 = await uloz(zProj);
  test('B26: kid trvalé položky PROJ s apostrofem server odmítne (400)', r1.status === 400, 'vrátil ' + r1.status);
  test('B26: odmítnutí jmenuje trvalou položku', /trvalá položka PROJ/.test(JSON.stringify(await r1.json())));
  const zOck = zakazkaCislo('2026 - OPR - CN - 0962');
  const d2 = zOck.varianty[0].data; d2.ock = d2.ock || {}; d2.ock.zadani = d2.ock.zadani || {};
  d2.ock.zadani.vlastniPolozky = { hrubaOck: [{ kid: "k1')x(", nazev: 'x', mnozstvi: 1, cena: 1 }] };
  test('B26: kid trvalé položky OCK se závorkou server odmítne', (await uloz(zOck)).status === 400);
  const zOk = zakazkaCislo('2026 - OPR - CN - 0962');
  const d3 = zOk.varianty[0].data; d3.proj = d3.proj || {}; d3.proj.cenik = d3.proj.cenik || {};
  d3.proj.cenik.vlastniPolozky = { zamereni: [{ kid: 'pk7', nazev: 'x', typ: 'fix', cena: 1 }, { nazev: 'ruční bez kid', typ: 'fix', cena: 1 }] };
  /* Trvalou položku do ceníku PROJ zakládá jen administrátor („+ přidat
   * položku trvale"); od B112 (29. 9. 2026) ji obchodník do ceníku varianty
   * nepřidá ani ručním požadavkem. Tvar kid se proto ověřuje pod správcem. */
  const rOk = await post(zakazky, 'http://x/api/zakazky', { zakazka: zOk }, cAdmin);
  test('B26: běžný kid (pk7) a ruční položka bez kid projdou', rOk.status === 200, 'vrátil ' + rOk.status);

  /* B51 (19. kolo, 14. 9. 2026): vlastní PŘÍPLATKY nesou kid taky. Kontrola
   * kryla `vlastniPolozky`, ale `priplatkyVlastni` ne — a klíč odtamtud
   * putuje tlačítkem 📌 do katalogu a do zveřejněného ceníku. */
  const zPrip = zakazkaCislo('2026 - OPR - CN - 0962');
  const dp = zPrip.varianty[0].data; dp.ock = dp.ock || {}; dp.ock.zadani = dp.ock.zadani || {};
  dp.ock.zadani.priplatkyVlastni = [{ kid: "k1');fetch('/api/zaloha');//", nazev: 'x', mnozstvi: 1, cena: 1 }];
  const rPrip = await uloz(zPrip);
  test('B51: kid vlastního příplatku s apostrofem server odmítne (400)', rPrip.status === 400, 'vrátil ' + rPrip.status);
  test('B51: odmítnutí jmenuje vlastní příplatek',
    /vlastní příplatek/.test(JSON.stringify(await rPrip.json())));
  const zPripOk = zakazkaCislo('2026 - OPR - CN - 0962');
  const dpo = zPripOk.varianty[0].data; dpo.ock = dpo.ock || {}; dpo.ock.zadani = dpo.ock.zadani || {};
  dpo.ock.zadani.priplatkyVlastni = [{ kid: 'k9', nazev: 'x', mnozstvi: 1, cena: 1 }, { nazev: 'ruční', mnozstvi: 1, cena: 1 }];
  /* Pod správcem (#374 / B114, 6. 10. 2026): obchodníkovi server od té doby
   * odmítne trvalý příplatek s cenou mimo katalog (k9 v katalogu není) —
   * tady se ověřuje jen tvar kid. */
  test('B51: běžný kid i ruční příplatek bez kid projdou',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: zPripOk }, cAdmin)).status === 200);

  /* B45 (19. kolo): délka názvu sekce PROJ. Druhá vrstva pod escapováním
   * v dvKrok() — název jde z dat rovnou do nadpisu Detailu výpočtu. */
  const zSekce = zakazkaCislo('2026 - OPR - CN - 0962');
  const ds = zSekce.varianty[0].data; ds.proj = ds.proj || {}; ds.proj.zadani = ds.proj.zadani || {};
  ds.proj.zadani.sekce = [{ key: 's', nazev: 'x'.repeat(201), polozky: [] }];
  const rSekce = await uloz(zSekce);
  test('B45: přehnaně dlouhý název sekce PROJ server odmítne (400)', rSekce.status === 400, 'vrátil ' + rSekce.status);
  test('B45: odmítnutí mluví o délce, ne o špatném tvaru',
    /příliš dlouhý text/.test(JSON.stringify(await rSekce.json())));
  const zSekceOk = zakazkaCislo('2026 - OPR - CN - 0962');
  const dso = zSekceOk.varianty[0].data; dso.proj = dso.proj || {}; dso.proj.zadani = dso.proj.zadani || {};
  dso.proj.zadani.sekce = [{ key: 's', nazev: 'DPZ – dokumentace pro povolení záměru (včetně PBŘ)', polozky: [] }];
  /* Pod správcem (#374 / B114): obchodníkovi server od 6. 10. 2026 odmítne
   * zadání PROJ bez standardních položek — tady se ověřuje jen text názvu. */
  test('B45: český název s interpunkcí projde',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: zSekceOk }, cAdmin)).status === 200);

  /* Zveřejnění ceníku: tudy by se podvržený kid propsal do každé nové nabídky. */
  test('B26: zveřejnění ceníku PROJ s podvrženým kid server odmítne (400)',
    (await post(program, 'http://x/api/program', { cenik: { profilasKgKc: 81 },
      cenikProj: { vlastniPolozky: { dpz: [{ kid: "pk1'", nazev: 'x', typ: 'fix' }] } } }, cAdmin)).status === 400);
  test('B26: katalog OCK s podvrženým kid server odmítne (400)',
    (await post(program, 'http://x/api/program', { cenik: { profilasKgKc: 82 },
      katalog: { polozky: { rezie: [{ kid: '<b>', nazev: 'x' }] } } }, cAdmin)).status === 400);

  const dup = zakazkaCislo('2026 - OPR - CN - 0963');
  dup.varianty.push(JSON.parse(JSON.stringify(dup.varianty[0])));
  const r29 = await uloz(dup);
  test('B29: duplicitní id varianty server odmítne (400)', r29.status === 400, 'vrátil ' + r29.status);
  test('B29: a řekne, že jde o duplicitu', /duplicit/i.test(JSON.stringify(await r29.json())));
  const dupP = zakazkaCislo('2026 - OPR - CN - 0963');
  dupP.poznamky = [{ id: 'pz1', text: 'a' }, { id: 'pz1', text: 'b' }];
  test('B29: duplicitní id poznámky server odmítne', (await uloz(dupP)).status === 400);
}

/* ---------- B56: ČÍSLO ODESLANÉ NABÍDKY ----------
 * (bezpečnostní audit 22. 9. 2026)
 *
 * Zákaz měnit číslo po odeslání žil jen v prohlížeči; server hlídal u čísla
 * jen délku. Číslo přitom určuje JMÉNO SOUBORU: se změněným číslem spadne
 * zakázka pod jiné jméno, uložená verze k porovnání neexistuje a všechny
 * kontroly zámku se přeskočí. */
{
  const puvodniCislo = '2026 - OPR - CN - 0990';
  const zOdeslana = zakazkaCislo(puvodniCislo);
  zamkniJakoAplikace(zOdeslana, zOdeslana.varianty[0], {
    typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv',
    cislo: zam.variantaCislo(zOdeslana, zOdeslana.varianty[0]),
  });
  test('B56: zakázku s odeslanou nabídkou lze uložit',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: zOdeslana }, cObch)).status === 200);

  /* Obchodník přepíše číslo — zakázka míří pod JINÉ jméno souboru. */
  const preclovane = JSON.parse(JSON.stringify(zOdeslana));
  preclovane.cislo = '2026 - OPR - CN - 0991';
  const odpObch = await post(zakazky, 'http://x/api/zakazky', { zakazka: preclovane }, cObch);
  test('B56: obchodníkovi server změnu čísla odmítne (403)',
    odpObch.status === 403, 'vrátil ' + odpObch.status);
  test('B56: a řekne, že to smí jen administrátor',
    /administrátor/i.test(JSON.stringify(await odpObch.json())));

  /* Administrátor smí (rozhodnutí J. V. 15. 9. 2026) a server si razítko
   * v zámku srovná, aby zakázka nezůstala v rozporu sama se sebou. */
  const adminPreclovane = JSON.parse(JSON.stringify(preclovane));
  const odpAdmin = await post(zakazky, 'http://x/api/zakazky', { zakazka: adminPreclovane }, cAdmin);
  test('B56: administrátorovi změna čísla projde', odpAdmin.status === 200,
    'vrátil ' + odpAdmin.status);
  const poUlozeni = await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0991.json',
                                     cAdmin)).json();
  const zamekPo = poUlozeni.zakazka && poUlozeni.zakazka.varianty[0].zamek;
  test('B56: a server srovná razítko čísla v zámku',
    zamekPo && zamekPo.cislo === '2026 - OPR - CN - 0991', zamekPo && zamekPo.cislo);
  test('B56: zámek jinak zůstal (nabídka je pořád odeslaná)',
    !!(zamekPo && zamekPo.zamceno));

  /* Zámky pořízené dřív než pole `cislo` ho mají prázdné — ty se
   * přeskakují, jinak by oprava zablokovala historické zakázky. */
  /* Takový zámek už v databázi LEŽÍ (vznikl před polem `cislo`) — zapisuje se
   * proto rovnou do úložiště. Přes API by to byl NOVÝ zámek a ten od 23. 9.
   * bez čísla neprojde (B61). */
  const starsi = zakazkaCislo('2026 - OPR - CN - 0992');
  zam.zamkniVariantu(starsi.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv' });
  starsi.varianty[0].zamek.cislo = '';
  delete starsi.varianty[0].zamek.cisloPapir;
  starsi.uloRazitko = '2026-09-18T08:00:00.000Z';   // NN B237: klient pošle razítko načtené verze
  pamet.set('zakazky/z/2026-OPR-CN-0992.json', JSON.stringify(starsi));
  test('B56: zámek bez razítka čísla se ukládá dál (starší zakázky)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: JSON.parse(JSON.stringify(starsi)) }, cObch)).status === 200);
  /* B61 (23. 9. 2026): pod JINÝM číslem je to jiný soubor, zámek je pro
   * server nový — a nový zámek bez čísla z papíru se odmítne. Dřív tudy
   * prošla „odeslaná" nabídka pod novým číslem bez jakéhokoli porovnání. */
  const starsiJinak = JSON.parse(JSON.stringify(starsi));
  starsiJinak.cislo = '2026 - OPR - CN - 0993';
  test('B61: starý zámek bez čísla pod novým číslem zakázky neprojde (409)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: starsiJinak }, cObch)).status === 409);
  test('B61: ani administrátorovi (jeho aplikace takový zámek vyrobit neumí)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: JSON.parse(JSON.stringify(starsiJinak)) }, cAdmin)).status === 409);
  test('B61: a soubor pod novým číslem nevznikl', !pamet.has('zakazky/z/2026-OPR-CN-0993.json'));
  /* Nový zámek s číslem, které data nedávají (upravený klient), taky ne. */
  const podvrh = zakazkaCislo('2026 - OPR - CN - 0994');
  zamkniJakoAplikace(podvrh, podvrh.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'x',
    cislo: '2026 - OPR - CN - 0001' });
  test('B61: nový zámek s cizím číslem obchodníkovi neprojde (B56, 403)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: JSON.parse(JSON.stringify(podvrh)) }, cObch)).status === 403);
  /* Administrátor číslo odeslané nabídky měnit smí (rozhodnutí 15. 9. 2026);
   * server mu razítko srovná podle dat, takže podvržené číslo v zámku nezůstane. */
  await post(zakazky, 'http://x/api/zakazky', { zakazka: podvrh }, cAdmin);
  const podvrhUl = JSON.parse(pamet.get('zakazky/z/2026-OPR-CN-0994.json') || 'null');
  test('B61: u administrátora server číslo v zámku srovná podle dat',
    !!podvrhUl && podvrhUl.varianty[0].zamek.cislo === '2026 - OPR - CN - 0994',
    podvrhUl && podvrhUl.varianty[0].zamek.cislo);
  const bezZnacky = zakazkaCislo('2026 - OPR - CN - 0995');
  zamkniJakoAplikace(bezZnacky, bezZnacky.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'x' });
  delete bezZnacky.varianty[0].zamek.cisloPapir;
  test('B61: nový zámek bez značky cisloPapir se odmítne (mírnější hlídání B56 si nevynutí)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: bezZnacky }, cObch)).status === 409);
}

/* ---------- B62: razítka existujícího zámku (23. 9. 2026) ----------
 * Pole mimo klíč zámku smí u uloženého zámku přepsat kdokoli — dřív ano,
 * teď je server vrátí podle uložené verze. Přidávat do tisky[] se smí. */
{
  const rz = zakazkaCislo('2026 - OPR - CN - 0996');
  zamkniJakoAplikace(rz, rz.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv',
    popis: 'Cenová nabídka OCK (Word)', sablona: { nazev: 'sablona-v10.docx' } });
  await post(zakazky, 'http://x/api/zakazky', { zakazka: rz }, cObch);
  const ul0 = JSON.parse(pamet.get('zakazky/z/2026-OPR-CN-0996.json'));
  const kdoPuvodne = ul0.varianty[0].zamek.kdo;
  const podvrh = JSON.parse(JSON.stringify(ul0));
  const z = podvrh.varianty[0].zamek;
  z.kdo = 'Podvržený Odesílatel'; z.popis = 'jiný dokument'; z.sablona = { nazev: 'cizi.docx' };
  z.tisky[0].kdo = 'Přepsaný tisk';
  z.tisky.push({ kdy: new Date().toISOString(), typ: 'nabidka', kdo: 'Dotisk' });   // přidat se smí
  const odp = await post(zakazky, 'http://x/api/zakazky', { zakazka: podvrh }, cObch);
  const ul = JSON.parse(pamet.get('zakazky/z/2026-OPR-CN-0996.json'));
  const zu = ul.varianty[0].zamek;
  test('B62: uložení s přepsanými razítky projde (poctivý klient je nemění, podvrh dostane pravdu)', odp.status === 200, 'vrátil ' + odp.status);
  test('B62: „kdo odeslal" zůstal podle uložené verze', zu.kdo === kdoPuvodne && zu.kdo !== 'Podvržený Odesílatel', zu.kdo);
  /* Šablona se zapisuje k záznamu tisku, v samotném zámku není — podvržená
   * `zamek.sablona` proto zmizí a platí ta z prvního tisku. */
  test('B62: popis zůstal a podvržená šablona se do zámku nedostala',
    zu.popis === 'Cenová nabídka OCK (Word)' && zu.sablona === undefined
      && zu.tisky[0].sablona && zu.tisky[0].sablona.nazev === 'sablona-v10.docx',
    JSON.stringify([zu.popis, zu.sablona, zu.tisky[0].sablona]));
  test('B62: dřívější záznam v tisky[] se přepsat nedá', zu.tisky[0].kdo !== 'Přepsaný tisk', JSON.stringify(zu.tisky[0]));
  test('B62: nový dotisk se do tisky[] přidat smí', zu.tisky.length === 2 && zu.tisky[1].kdo === 'Dotisk', JSON.stringify(zu.tisky));
  const ubrano = JSON.parse(JSON.stringify(ul));
  ubrano.varianty[0].zamek.tisky = [];
  await post(zakazky, 'http://x/api/zakazky', { zakazka: ubrano }, cObch);
  test('B62: ubrat záznamy z tisky[] nejde', JSON.parse(pamet.get('zakazky/z/2026-OPR-CN-0996.json')).varianty[0].zamek.tisky.length === 2);
}

/* ---------- #320: JEDNO ČÍSLO VARIANTY × B56 ----------
 * Zakázky uložené před #320 se při načtení přečíslují podle papíru (první
 * klon .1 → .2). Jejich STARÉ zámky ale v `cislo` drží příponu z dřívějška
 * (a zůstat jí musí — je v klíči zámku). Kdyby B56 porovnával celé číslo,
 * migrace sama by obchodníkovi zablokovala každé uložení zakázky se starou
 * odeslanou variantou (403). U starých zámků se proto hlídá jen ZÁKLAD;
 * u nových (značka cisloPapir) celé číslo včetně přípony. */
{
  const nactiZ = async (s) => (await (await get(zakazky, 'http://x/api/zakazky?soubor=' + s, cAdmin)).json()).zakazka;
  const legacy = zakazkaCislo('2026 - OPR - CN - 0860');
  delete legacy.priponySchema;                                   // uloženo před #320
  const l2 = JSON.parse(JSON.stringify(legacy.varianty[0]));
  l2.id = 'v-legacy-2'; l2.ridici = false; l2.pripona = 1;
  legacy.varianty[0].pripona = 0;
  legacy.varianty.push(l2);
  l2.zamek = { zamceno: true, kdy: '2026-09-18T08:00:00.000Z', typ: 'nabidka', popis: 'Cenová nabídka OCK (Word)',
               kdo: 'Matice práv', cislo: '2026 - OPR - CN - 0860.1', otisk: null,
               tisky: [{ kdy: '2026-09-18T08:00:00.000Z', typ: 'nabidka' }] };
  /* Zakázka s tímhle zámkem už v databázi je (uložená před #320). */
  legacy.uloRazitko = '2026-09-18T08:00:00.000Z';   // NN B237: klient pošle razítko načtené verze
  pamet.set('zakazky/z/2026-OPR-CN-0860.json', JSON.stringify(legacy));
  const odpL = await post(zakazky, 'http://x/api/zakazky', { zakazka: legacy }, cObch);
  test('#320: stará zakázka se starým zámkem (.1) se po přečíslování uloží (žádné 403)',
    odpL.status === 200, 'vrátil ' + odpL.status);
  const ulL = await nactiZ('2026-OPR-CN-0860.json');
  test('#320: server ji přečísloval podle papíru (0, 2) a dal jí značku',
    ulL.varianty.map(v => v.pripona).join(',') === '0,2' && ulL.priponySchema === 2,
    JSON.stringify([ulL.varianty.map(v => v.pripona), ulL.priponySchema]));
  test('#320: starý zámek zůstal, jak byl pořízen (.1 — je v klíči zámku)',
    ulL.varianty[1].zamek.cislo === '2026 - OPR - CN - 0860.1' && !ulL.varianty[1].zamek.cisloPapir);
  test('#320: další uložení téže zakázky projde',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: ulL }, cObch)).status === 200);
  const lJinyZaklad = JSON.parse(JSON.stringify(ulL)); lJinyZaklad.cislo = '2026 - OPR - CN - 0861';
  test('#320: u starého zámku se změna ZÁKLADU čísla pořád odmítne (403)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: lJinyZaklad }, cObch)).status === 403);

  /* Nový zámek: číslo z papíru, hlídá se celé. */
  const nova = zakazkaCislo('2026 - OPR - CN - 0862');
  const n2 = zam.klonujVariantu(nova, nova.varianty[0].id);
  zam.zamkniVariantu(n2, { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv',
                           cislo: zam.variantaCislo(nova, n2) });
  test('#320: nový zámek nese číslo z papíru (.2) a značku',
    n2.zamek.cislo === '2026 - OPR - CN - 0862.2' && n2.zamek.cisloPapir === true, n2.zamek.cislo);
  test('#320: zakázku s novým zámkem lze uložit',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: nova }, cObch)).status === 200);
  const precislovana = JSON.parse(JSON.stringify(nova));
  precislovana.varianty[1].pripona = 7;                            // .2 → .7 u odeslané nabídky
  const odpP = await post(zakazky, 'http://x/api/zakazky', { zakazka: precislovana }, cObch);
  test('#320: přečíslovat příponu odeslané nabídky obchodník nesmí (403)', odpP.status === 403,
    'vrátil ' + odpP.status);
  test('#320: po odmítnutí je v databázi pořád .2',
    (await nactiZ('2026-OPR-CN-0862.json')).varianty[1].pripona === 2);
  /* Sundat značku a tím si vynutit mírnější hlídání (jen základ) nejde:
   * značka je v klíči zámku, takže zámek „se změnil". */
  const bezZnacky = await nactiZ('2026-OPR-CN-0862.json');
  delete bezZnacky.varianty[1].zamek.cisloPapir;
  bezZnacky.varianty[1].pripona = 7;
  const odpZ = await post(zakazky, 'http://x/api/zakazky', { zakazka: bezZnacky }, cObch);
  test('#320: sundaná značka cisloPapir neprojde (zámek se změnil → 409)', odpZ.status === 409,
    'vrátil ' + odpZ.status);
}

/* ---------- P1 (K13-N53): KLON PŘED PRVNÍM ULOŽENÍM ----------
 * (test 13. kola, 24. 9. 2026) Varianta 1 vytištěná, klon založený dřív, než
 * se zakázka poprvé uložila. Starší klient posílá variantu 1 BEZ pole
 * `pripona` (novaZakazka ho nezakládala); server ji při importu přečísloval
 * na .3 a obchodníkovi uložení odmítl (B56, 403). Musí projít s holým
 * číslem v zámku — tak, jak šla nabídka na papír. */
for (const [popis, bezPripony] of [['starší klient (varianta 1 bez přípony)', true],
                                   ['dnešní klient', false]]) {
  const cislo = bezPripony ? '2026 - OPR - CN - 0870' : '2026 - OPR - CN - 0871';
  const z = zakazkaCislo(cislo);
  if (bezPripony) delete z.varianty[0].pripona;
  zamkniJakoAplikace(z, z.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv',
                                         cislo: zam.variantaCislo(z, z.varianty[0]) });
  zam.klonujVariantu(z, z.varianty[0].id);
  const odp = await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cObch);
  test('P1 ' + popis + ': obchodník uloží zakázku s odeslanou variantou 1 a klonem (200)',
    odp.status === 200, 'vrátil ' + odp.status);
  const soubor = cislo.replace(/ /g, '') + '.json';
  const ul = (await (await get(zakazky, 'http://x/api/zakazky?soubor=' + soubor, cAdmin)).json()).zakazka;
  test('P1 ' + popis + ': číslo v zámku se nezměnilo (holé)',
    ul && ul.varianty[0].zamek && ul.varianty[0].zamek.cislo === cislo, ul && ul.varianty[0].zamek);
  test('P1 ' + popis + ': přípony 0 a 2',
    ul && ul.varianty.map(v => v.pripona).join(',') === '0,2', ul && ul.varianty.map(v => v.pripona));
}

/* ---------- B55: POJISTKU ZVEŘEJNĚNÍ NEJDE VYPNOUT VYNECHÁNÍM POLE ----------
 * (bezpečnostní audit 22. 9. 2026)
 *
 * Druhá větev pojistky (shoda ČR ceny se zahraniční odchylkou u víc než pěti
 * položek) porovnávala výhradně proti odchylkám Z TÉHOŽ POŽADAVKU. Stačilo
 * tedy `zahranicni` neposlat a pojistka mlčky vypadla. Server přitom uložené
 * odchylky zná — leží v platné verzi, kterou sám vydal.
 *
 * Tady se to zkouší přes skutečnou cestu /api/program, ne jen nad modelem. */
{
  const cesty = ['C.montazHodKc', 'C.powertechInt', 'C.prekladyKc',
                 'C.cestovniKc', 'C.striskaDvurKc', 'C.lemovaniKgKc'];
  const odchylky = { ceny: {}, jenZahr: {} };
  cesty.forEach((c, i) => { odchylky.ceny[c] = 9000 + i; });

  /* 1) Administrátor řádně zveřejní ceník s odchylkami. */
  const zalozeni = await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), zahranicni: odchylky,
      slevy: { minMarze: 0.1 } }, cAdmin);
  test('B55: ceník se zahraničními odchylkami se zveřejní', zalozeni.status === 200,
    'vrátil ' + zalozeni.status);

  /* 2) Podklad, který má tytéž zahraniční ceny v ČR sloupci — a pole
   *    `zahranicni` v požadavku VYNECHANÉ. Přesně cesta z auditu. */
  const podvrh = cenikJinak();
  cesty.forEach(c => CEN.cenikSet(podvrh, c, odchylky.ceny[c]));
  const odpVynechane = await post(program, 'http://x/api/program',
    { cenik: podvrh, cenikProj: ZC.zkusebniCenikProj(), slevy: { minMarze: 0.1 } }, cAdmin);
  test('B55: zveřejnění s vynechanými odchylkami server odmítne (400)',
    odpVynechane.status === 400, 'vrátil ' + odpVynechane.status);
  const telo = await odpVynechane.json();
  test('B55: a řekne, že jde o shodu se zahraniční řadou', telo.kod === 'shoda', telo.kod);
  test('B55: a vypíše konkrétní položky', (telo.polozky || []).length === 6,
    (telo.polozky || []).length);

  /* 3) Běžné zveřejnění musí jít dál — pojistka nesmí zamknout ceník. */
  const bezne = await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), zahranicni: odchylky,
      slevy: { minMarze: 0.1 } }, cAdmin);
  test('B55: běžné zveřejnění jde dál', bezne.status === 200, 'vrátil ' + bezne.status);
}

/* ---------- DODATKOVÉ TEXTY POLOŽEK PRO CELOU APLIKACI ----------
 * (zadání J. V. 22. 9. 2026)
 *
 * „Texty, které jako administrátor zadám, mají zůstat v aplikaci uložené.
 * Ostatní uživatelé je mohou v případě potřeby upravovat, ale jen admin je
 * může zadat, resp. trvale přepisovat."
 *
 * Trvalé uložení je tahle cesta; úprava „jen pro svou zakázku" se odehrává
 * v ceníku zakázky a na server nejde vůbec, takže ji tady není co měřit.
 * Matice práv výš hlídá, kdo smí zapisovat; tenhle blok měří, co se uloží. */
{
  const ulozeni = await post(popisy, 'http://x/api/popisy',
    { texty: { 'Sklo SKN 176 (Ug=1,1) (EXT)': 'Provedení vnějších skel opláštění výtahové šachty' } },
    cAdmin);
  test('texty: administrátor uloží text pro celou aplikaci', ulozeni.status === 200,
    'vrátil ' + ulozeni.status);

  /* Přečíst je musí i obchodník — při jeho přihlášení se vlévají do
   * výchozího ceníku, jinak by text viděl jen ten, kdo ho napsal. */
  const cteni = await (await get(popisy, 'http://x/api/popisy', cObch)).json();
  test('texty: přečte je i obchodník',
    cteni.ok && cteni.popisy && cteni.popisy.texty['Sklo SKN 176 (Ug=1,1) (EXT)']
      === 'Provedení vnějších skel opláštění výtahové šachty', JSON.stringify(cteni.popisy));
  test('texty: u záznamu stojí, kdo a kdy ho uložil',
    !!cteni.popisy.kdo && /^\d{4}-\d{2}-\d{2}T/.test(cteni.popisy.kdy), JSON.stringify(cteni.popisy));

  /* Očista běží NA SERVERU, ne jen v prohlížeči: klient se dá obejít. */
  const dlouhy = 'a'.repeat(1000);
  await post(popisy, 'http://x/api/popisy',
    { texty: { 'X': dlouhy, 'Prázdný': '   ', 'Číslo': 7 } }, cAdmin);
  const po = (await (await get(popisy, 'http://x/api/popisy', cAdmin)).json()).popisy.texty;
  test('texty: server zkrátí příliš dlouhý text', po['X'] && po['X'].length === 300, (po['X'] || '').length);
  test('texty: prázdný text se neuloží', !('Prázdný' in po), JSON.stringify(po));
  test('texty: nepsaná hodnota se neuloží', !('Číslo' in po), JSON.stringify(po));

  /* Smazání textu = poslat mapu bez něj. Nesmí zůstat viset prázdný klíč.
   * Od 25. 9. 2026 smí celá mapa mazat jen s razítkem posledního stavu
   * (`ocekavaneKdy`) — mapa bez razítka jen doplňuje (texty se ztrácely,
   * viz blok DODATKOVÉ TEXTY SE NEZTRÁCEJÍ). */
  const bezRazitka = await post(popisy, 'http://x/api/popisy', { texty: {} }, cAdmin);
  const zustalo = (await (await get(popisy, 'http://x/api/popisy', cAdmin)).json()).popisy;
  test('texty: prázdná mapa BEZ razítka nic nesmaže',
    bezRazitka.status === 200 && Object.keys(zustalo.texty).length > 0, JSON.stringify(zustalo.texty));
  await post(popisy, 'http://x/api/popisy', { texty: {}, ocekavaneKdy: zustalo.kdy }, cAdmin);
  const prazdno = (await (await get(popisy, 'http://x/api/popisy', cAdmin)).json()).popisy.texty;
  test('texty: prázdnou mapou se text zruší', Object.keys(prazdno).length === 0, JSON.stringify(prazdno));
}

/* ---------- JAZYKOVÉ VARIANTY DODATKOVÝCH TEXTŮ (#379, nález K18-N96) ----------
 * (1. 10. 2026)
 *
 * Ručně psaný dodatkový text slovník nezná, takže v cizojazyčné nabídce
 * zůstával česky. Administrátor k němu teď vyplní EN/DE/FR. Server hlídá
 * totéž co u českého textu: kdo smí zapisovat (jen administrátor), tvar
 * (jen en/de/fr, jen řetězce), řídicí znaky a strop délky — a varianta bez
 * českého textu se neuloží. Texty jsou smyšlené. */
{
  const K = 'Ukázková položka N96';
  const cti = async (c) => (await (await get(popisy, 'http://x/api/popisy', c || cAdmin)).json()).popisy;
  const r1 = await post(popisy, 'http://x/api/popisy', { klic: K, text: 'Ukázkový dodatek SKN',
    jazyky: { en: 'Sample addendum', de: 'Beispiel\u0007zusatz\nSKN', fr: 7, it: 'testo', cz: 'x' } }, cAdmin);
  const p1 = await cti(cObch);
  const j1 = (p1 && p1.jazyky && p1.jazyky[K]) || {};
  test('N96 texty: administrátor uloží jazykové varianty a přečte je i obchodník',
    r1.status === 200 && j1.en === 'Sample addendum', JSON.stringify(p1 && p1.jazyky));
  test('N96 texty: jen klíče en/de/fr a jen řetězce (fr: 7, it, cz se zahodí)',
    JSON.stringify(Object.keys(j1).sort()) === '["de","en"]', JSON.stringify(j1));
  test('N96 texty: řídicí znaky pryč, zalomení řádku → mezera', j1.de === 'Beispielzusatz SKN', JSON.stringify(j1));

  await post(popisy, 'http://x/api/popisy', { klic: K, jazyky: { fr: 'f'.repeat(1000) } }, cAdmin);
  const p2 = await cti();
  test('N96 texty: zápis jedné varianty bez `text` nechá český text i ostatní jazyky',
    p2.texty[K] === 'Ukázkový dodatek SKN' && p2.jazyky[K].en === 'Sample addendum', JSON.stringify(p2));
  test('N96 texty: strop délky varianty jako u českého textu (300)',
    (p2.jazyky[K].fr || '').length === 300, (p2.jazyky[K].fr || '').length);

  await post(popisy, 'http://x/api/popisy', { klic: K, jazyky: { de: '' } }, cAdmin);
  const p3 = await cti();
  test('N96 texty: prázdná varianta jazyka se smaže, ostatní zůstanou',
    !('de' in p3.jazyky[K]) && p3.jazyky[K].en === 'Sample addendum', JSON.stringify(p3.jazyky));

  const r4 = await post(popisy, 'http://x/api/popisy', { klic: 'Položka bez textu N96', jazyky: { en: 'orphan' } }, cAdmin);
  const p4 = await cti();
  test('N96 texty: varianta bez českého textu se neuloží',
    r4.status === 200 && !('Položka bez textu N96' in (p4.jazyky || {})), JSON.stringify(p4.jazyky));

  const ro = await post(popisy, 'http://x/api/popisy', { klic: K, jazyky: { en: 'obchodník' } }, cObch);
  const p5 = await cti();
  test('N96 texty: obchodník varianty pro celou aplikaci nezapíše (403)',
    ro.status === 403 && p5.jazyky[K].en === 'Sample addendum', ro.status);

  await post(popisy, 'http://x/api/popisy', { texty: { [K]: 'Ukázkový dodatek SKN' }, jazyky: 'není objekt' }, cAdmin);
  const p6 = await cti();
  test('N96 texty: celá mapa s nesmyslnými variantami nic nerozbije ani nesmaže',
    p6.jazyky[K] && p6.jazyky[K].en === 'Sample addendum', JSON.stringify(p6.jazyky));

  await post(popisy, 'http://x/api/popisy', { klic: K, text: '' }, cAdmin);
  const p7 = await cti();
  test('N96 texty: smazání českého textu vezme varianty s sebou',
    !(K in p7.texty) && !(K in (p7.jazyky || {})), JSON.stringify(p7));
}

/* ---------- B54: SERVER BEZ ADRESY HLAVNÍHO ÚČTU ----------
 * (bezpečnostní audit 22. 9. 2026)
 *
 * Všechny ochrany hlavního účtu jsou psané jako `email === ADMIN_EMAIL`.
 * Když proměnná prostředí chybí, konstanta je prázdná a nerovná se jí žádná
 * skutečná adresa — ochrany tím TIŠE PŘESTANOU PLATIT a vedlejší správce smí
 * hlavnímu účtu změnit roli, vypnout ho, smazat ho i přepsat mu podpis.
 *
 * Tahle větev do 22. 9. 2026 v testech NIKDY NEBĚŽELA: CI i mutační běh
 * proměnnou vždy dosadí (`mutace.mjs` ji dokonce doplní, když chybí), takže
 * se chyba v nastavení nedala odhalit ničím jiným než provozem.
 *
 * Správné chování: chráněné cesty se neobsluhují (503). Přihlášení a změna
 * VLASTNÍHO hesla musí jít dál — bez nich by se závada nedala opravit
 * zevnitř. */
{
  const puvodni = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = '';

  const rRole = await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'role', email: 'terc@example.com', role: 'Administrátor' }, cAdmin);
  test('B54: bez ADMIN_EMAIL server odmítne změnu role (503)',
    rRole.status === 503, 'vrátil ' + rRole.status);
  test('B54: a řekne, že chybí nastavení, ne že chybí právo',
    /ADMIN_EMAIL|hlavního administrátorského/.test(JSON.stringify(await rRole.json())));

  test('B54: bez ADMIN_EMAIL server odmítne smazání účtu (503)',
    (await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'smaz', email: 'terc@example.com' }, cAdmin)).status === 503);
  test('B54: bez ADMIN_EMAIL server odmítne reset cizího hesla (503)',
    (await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'heslo', email: 'terc@example.com', heslo: 'NoveHeslo123' }, cAdmin)).status === 503);
  test('B54: bez ADMIN_EMAIL server odmítne zásah do cizího podpisu (503)',
    (await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'podpis', email: 'terc@example.com', obrazek: '' }, cAdmin)).status === 503);
  test('B54: bez ADMIN_EMAIL server odmítne seznam uživatelů (503)',
    (await get(uzivatele, 'http://x/api/uzivatele', cAdmin)).status === 503);
  test('B54: bez ADMIN_EMAIL server odmítne obnovu ze zálohy (503)',
    (await post(obnova, 'http://x/api/obnova', { faze: 'zahaj', nahled: true }, cAdmin)).status === 503);

  /* A co musí jít dál: bez tohohle by oprava zavřela i cestu k nápravě.
   * Schválně se zkouší se ŠPATNÝM starým heslem — odpověď „staré heslo
   * nesouhlasí" dokládá, že požadavek pojistkou prošel, a přitom se nezmění
   * heslo ani jeho verze (ta by zneplatnila relaci a další testy by padaly
   * na 401 z jiného důvodu, než který měří tenhle blok). */
  const rMoje = await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'mojeheslo', stare: 'Urcite.Spatne.Heslo', nove: 'JineHeslo123' }, cAdmin);
  test('B54: změna VLASTNÍHO hesla jde i bez ADMIN_EMAIL',
    rMoje.status !== 503, 'vrátil ' + rMoje.status);
  test('B54: a dojde až ke kontrole starého hesla',
    /staré heslo/i.test(JSON.stringify(await rMoje.json())));

  /* POJISTKA PROTI PRÁZDNÉMU TESTU: s doplněnou proměnnou se tytéž cesty
   * musí chovat normálně. Jinak by 503 mohla pocházet odkudkoli jinud.
   *
   * Vrací se PŘESNĚ původní stav (nález T5 revize v22.9.9): nenastavená
   * proměnná zůstane nenastavená. `process.env.X = undefined` totiž zapíše
   * ŘETĚZEC 'undefined' — neprázdnou „adresu", se kterou by další bloky
   * běžely proti jinému nastavení, než jaké sada dostala. */
  const vratPromennou = (nazev, hodnota) => {
    if (hodnota === undefined) delete process.env[nazev]; else process.env[nazev] = hodnota;
  };
  vratPromennou('KNG_ZKOUSKA_T5', undefined);
  test('T5: vrácení nenastavené proměnné ji nechá nenastavenou (ne řetězec „undefined")',
    !('KNG_ZKOUSKA_T5' in process.env));
  vratPromennou('ADMIN_EMAIL', puvodni);
  test('B54: s nastavenou ADMIN_EMAIL seznam uživatelů zase jde',
    (await get(uzivatele, 'http://x/api/uzivatele', cAdmin)).status === 200);
  const rRoleZpet = await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'role', email: 'terc@example.com', role: 'Vedoucí' }, cAdmin);
  test('B54: a změna role zase projde', rRoleZpet.status === 200, 'vrátil ' + rRoleZpet.status);
}

konec();
