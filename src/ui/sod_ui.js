/* ============================================================
 * SMLOUVY O DÍLO A PLNÁ MOC – UI (#143, 15. 8. 2026)
 *
 * Jedna společná obsluha pro tři dokumenty: SoD realizace (typ `sod`,
 * karta v Kalkulaci OCK), SoD projekčních prací (`sodProj`) a plná moc
 * (`plnaMoc`, obojí v Kalkulaci PROJ). Cesta k souboru je stejná jako
 * u nabídek: napřed platná centrální šablona ze serveru (#139), místní
 * soubor jen v měkkém režimu nebo bez přihlášení; generuje jednotný
 * registr dokumentů (dokumenty.js), zamyká zamekPoTisku — plnou moc
 * zámek sám přeskočí (ZAMEK_DOKUMENTY: plnaMoc nezamyká).
 *
 * Ceny ve smlouvě jsou VŽDY ceny nabídky — buildery v sod.js jsou obálky
 * nad nabidkaData/nabidkaProjData, žádný druhý výpočet neexistuje.
 * Údaje, které zakázka nemá (SOD_*, SODP_*, PM_*, OBJEDNATEL_*), dostanou
 * v dokumentu tečky „……" (C3 #584, 11. 11. 2026) a doplní se ve Wordu;
 * u smluv je kontrola i věta po tisku vyjmenuje.
 * ============================================================ */

/* místní šablony pro relaci – jen nouzová cesta (měkký režim / bez serveru) */
const SOD_DOCX = {};   // { typ: {nazev, data:ArrayBuffer} }

/* Stavový řádek každého typu zvlášť (třídou, ne id – karta OCK je v aplikaci
 * dvakrát: Kalkulace OCK i Přehled cenových nabídek, stejně jako u nabídky). */
function sodStavText(typ, txt) {
  document.querySelectorAll('.sodStav_' + typ).forEach(e => { e.textContent = txt; });
}

/* Plná moc je jednojazyčný úřední dokument pro ČESKÉ úřady – volba jazyka
 * tisku se na ni nevztahuje; smlouvy jazyk tisku respektují (mutace šablony).
 * Od #157 (17. 10. 2026) má karta smlouvy vlastní výběr „Jazyk tisku" (týž
 * jako u nabídek) a smlouva v cizím jazyce bez jazykové šablony nevznikne
 * (sodJazykZabrana) — český právní text s anglickými hodnotami nejde podepsat. */
function sodJazyk(typ) {
  if (typ === 'plnaMoc') return 'cz';
  return (typeof tiskJazyk === 'function') ? tiskJazyk()
    : ((typeof jazyk === 'function') ? jazyk() : 'cz');
}

function sodWord(typ) {
  const L = sodJazyk(typ);
  sablonaProTisk(typ, L).then(async srv => {
    const zabrana = (typeof sodJazykZabrana === 'function' && srv)
      ? sodJazykZabrana(typ, L, !srv.mutaceChybi, srv.cestina ? srv.cestina.podil : 0) : '';   // C7: i podíl češtiny
    if (zabrana) { sodStavText(typ, 'Chyba: ' + zabrana); return; }
    if (srv) { sodWordGeneruj(typ, srv); return; }
    /* místní cesta (měkký režim / bez serveru): jazyková šablona z Nastavení */
    if (L !== 'cz' && typeof sodJazykZabrana === 'function') {
      const m = typeof SABLONY !== 'undefined' ? SABLONY[typ + '_' + L] : null;
      const c = m && typeof sablonaCestinaTisku === 'function' ? await sablonaCestinaTisku(typ, L, m.data) : null;
      const z = sodJazykZabrana(typ, L, !!m, c ? c.podil : 0);
      if (z) { sodStavText(typ, 'Chyba: ' + z); return; }
    }
    // místní cesta – přednost má šablona nahraná v Nastavení → Šablony (SET-6)
    if (typeof SABLONY !== 'undefined' && SABLONY[typ]) SOD_DOCX[typ] = SABLONY[typ];
    if (SOD_DOCX[typ]) { sodWordGeneruj(typ, null); return; }
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.docx';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      f.arrayBuffer().then(buf => {
        SOD_DOCX[typ] = { nazev: f.name, data: buf };
        if (typeof SABLONY !== 'undefined') SABLONY[typ] = SOD_DOCX[typ];   // zapamatuj pro další generování
        sodWordGeneruj(typ, null);
      });
    };
    inp.click();
  }).catch(err => sodStavText(typ, 'Chyba: ' + err.message));
}

async function sodWordGeneruj(typ, srv) {
  const L = sodJazyk(typ);
  const mutace = (!srv && L !== 'cz' && typeof SABLONY !== 'undefined') ? SABLONY[typ + '_' + L] : null;
  const sablona = srv ? srv.data : (mutace ? mutace.data : SOD_DOCX[typ].data);
  const mutaceChybi = srv ? srv.mutaceChybi : (L !== 'cz' && !mutace);
  /* Razítko šablony do zámku varianty (#139) – u smlouvy je doložitelnost
   * ještě důležitější než u nabídky: podepisuje se. */
  const sablonaInfo = srv
    ? { zdroj: 'server', typ: srv.typ, verze: srv.verze, otisk: srv.otisk, nazev: srv.nazev }
    : { zdroj: 'mistni', nazev: (mutace || SOD_DOCX[typ]).nazev || '' };
  const popis = (typeof dokumentPopis === 'function' && dokumentPopis(typ)) || typ;
  sodStavText(typ, 'Vyplňuji šablonu…' + (L !== 'cz' ? ' (' + L.toUpperCase() + ')' : '')
    + (srv ? ' [serverová verze ' + srv.verze + ']' : ''));
  /* Stejná otázka „otevřená, nebo řídící varianta?" jako u nabídek – smlouva
   * se nikdy nesmí vytisknout z jiné varianty, než jakou má obchodník před
   * sebou (a jakou nese odeslaná nabídka). */
  const varianta = (typeof nabidkaVarianta === 'function')
    ? await nabidkaVarianta()
    : ((typeof aktivniVarianta === 'function') ? aktivniVarianta(ZAK) : (ZAK.varianty || [])[0]);
  /* Zábrany (#377, plán plateb) — hláška dřív než chyba z registru. */
  if (typeof dokumentZabranaHlas === 'function' && dokumentZabranaHlas(typ, varianta, t => sodStavText(typ, t))) return;
  if (typeof tiskZamekCteniPovol === 'function' && !(await tiskZamekCteniPovol(typ, varianta))) { sodStavText(typ, 'Dokument nevznikl — nabídka je otevřená jen ke čtení.'); return; }   // P2 (K13-N54)
  const vt = vzTiskVstup(typ, varianta, t => sodStavText(typ, t));   // VZ-E2 #601: pohled zákazníka
  if (!vt) return;
  dokumentVygeneruj(typ, sablona.slice(0), vt.zak, vt.varianta, JEKLY, L)
    .then(res => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(res.blob);
      a.download = res.nazevSouboru + '.docx';
      a.click();
      let zamcenoText = '';
      if (typeof zamekPoTisku === 'function') {
        /* K6-K4: do záznamu tisku SoD otisk objednaných a cena díla (dotisk
         * nese stav posledního tisku, viz sodObjednaneSymboly). */
        const navic = (typ === 'sod' && typeof objSodSnimek === 'function')
          ? { sod: objSodSnimek(ZAK, varianta, JEKLY, L, objSodZaznam(varianta)) } : null;
        const z = zamekPoTisku(typ, varianta.id, sablonaInfo, vzTiskZamekNavic(vt) ? Object.assign({}, navic, vzTiskZamekNavic(vt)) : navic);   // VZ-E3   // plnou moc přeskočí sám
        if (z) zamcenoText = ' Varianta ' + (z.cislo || '') + ' je nyní uzamčená; pokračujte jejím klonem.';
      }
      const upoz = sodUpozorneniText(res);
      if (upoz) hlaska(upoz, { nadpis: 'Smlouva o dílo' });
      /* C3 #584: smlouva vyjmenuje místa s tečkami (plná moc jen tečky, bez výpisu). */
      const tecky = (typ !== 'plnaMoc') ? sodTeckyText(res) : '';
      sodStavText(typ, (upoz ? '⚠ ' + upoz + ' ' : '') + 'Hotovo – soubor ' + res.nazevSouboru + '.docx je ve Stažených. '
        + (tecky ? '⚠ ' + tecky + ' ' : '')
        + 'Místa označená tečkami „……" doplňte ve Wordu.'
        + (srv ? ' Použita centrální šablona (verze ' + srv.verze + ').'
               : (sablonyOnlineAktivni() ? ' POZOR: použita MÍSTNÍ šablona (měkký režim) – do zámku se to zapsalo.' : ''))
        + (mutaceChybi ? ' Pozor: pevný text šablony zůstal český – jazykovou mutaci šablony '
          + 'zveřejní administrátor v Nastavení → Šablony.' : '')
        + (srv && srv.mutaceZastarala ? ' POZOR: ' + srv.mutaceZastarala : '')
        + zamcenoText);
    })
    .catch(err => {
      /* Zahodit schválně – nejčastější příčina je vybraný špatný soubor;
       * kdyby zůstal v paměti, nešlo by vybrat jiný. */
      delete SOD_DOCX[typ];
      sodStavText(typ, 'Chyba: ' + err.message);
    });
}

/* Věta „Ve smlouvě zůstalo N míst k doplnění: …" z míst, která v dokumentu
 * opravdu dostala tečky (C3 #584), nebo ''. */
function sodTeckyText(res) {
  const d = res && res.data;
  const n = d && Array.isArray(d.nevyplneneVDokumentu) ? d.nevyplneneVDokumentu : [];
  return (n.length && typeof sodNevyplneneText === 'function') ? sodNevyplneneText(n) : '';
}
/* Upozornění builderu SoD (K6-K2: šablona bez rozpisu objednaných) jednou větou, nebo ''. */
function sodUpozorneniText(res) {
  const u = res && res.data && Array.isArray(res.data.upozorneni) ? res.data.upozorneni : [];
  return Array.from(new Set(u)).join(' ');
}

/* ---------- objednané příplatky (#447 C6, rozhodnutí J. V. 21. 10. 2026) ----------
 * Obchodník při vystavení SoD zaškrtne, které příplatky z odeslané nabídky
 * zákazník objednal. Zapisuje se do zakázky (ZAK.objednane, src/objednane.js),
 * NE do zamčené varianty — odeslaná nabídka se nemění. Server hlídá, že jde
 * o nabídnutý příplatek a že po podpisu SoD (datum podpisu v krycím listu ≤ dnes)
 * mění jen administrátor. */
function objUiVarianta() { return (typeof ZAK !== 'undefined' && ZAK) ? aktivniVarianta(ZAK) : null; }
function objUiSmi(v) {
  if (!v || !v.zamek || !v.zamek.zamceno) return false;
  const admin = typeof jeAdmin === 'function' && jeAdmin();
  return admin || !objPodepsano(v);
}
function objUiUloz(klice, datum) {
  const v = objUiVarianta();
  if (!objUiSmi(v)) return;
  const kopie = JSON.parse(JSON.stringify(ZAK));
  const ja = (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.ja) ? ONLINE_STAV.ja.email : '';
  const chyba = objNastav(kopie, v, klice, datum, { kdo: ja });
  if (chyba) { hlaska(chyba); return; }
  set('ZAK.objednane', kopie.objednane || null);
}
/* Přepnutí položky (klíč nebo dvojice klíčů — přechodové plechy jdou jen
 * celé, K6-K3). Záznam patří k jiné zamčené variantě → nejdřív potvrzení
 * (K6-K5, rozhodnutí J. V. 22. 10. 2026); bez něj se nic nemění. */
async function objUiPrepni(klic, zap) {
  const o = objStav(ZAK);
  const v = objUiVarianta();
  if (o && v && o.varianta !== v.id) {
    const jina = (ZAK.varianty || []).find(x => x && x.id === o.varianta);
    const cislo = jina ? variantaCislo(ZAK, jina) : String(o.varianta || '');
    if (!await potvrd(objUiNahraditText(cislo), { nadpis: 'Objednané příplatky' })) { render(); return false; }
  }
  const klice = (o && v && o.varianta === v.id) ? o.klice.slice() : [];
  const sada = Array.isArray(klic) ? klic : [klic];
  sada.forEach(k => {
    const i = klice.indexOf(k);
    if (zap && i < 0) klice.push(k);
    if (!zap && i >= 0) klice.splice(i, 1);
  });
  objUiUloz(klice, o && o.varianta === (v && v.id) ? o.datum : '');
  return true;
}
function objUiNahraditText(cislo) {
  return 'Objednané příplatky varianty ' + cislo + ' budou nahrazeny objednanými příplatky této varianty. '
    + 'Zakázka nese objednané příplatky jen jedné odeslané nabídky.';
}
function objUiDatum(datum) {
  const o = objStav(ZAK);
  if (!o) return;
  objUiUloz(o.klice, datum);
}
/* Měna karty = měna smlouvy (K6-K9): jazyk tisku ≠ česky → eura kurzem
 * odeslané nabídky, celá eura nahoru po položkách (menaDokumentu, jako SoD). */
function objUiMena(v) {
  const L = (typeof sodJazyk === 'function') ? sodJazyk('sod') : 'cz';
  const kurz = (typeof kurzEurZ === 'function') ? kurzEurZ(v, v && v.data && v.data.cenik && v.data.cenik.kurzEurKc) : 0;
  try { return Object.assign({ chyba: '' }, menaDokumentu(L, kurz)); }
  catch (e) { return { eur: true, chyba: 'chybí kurz EUR', na: n => n, fmt: () => '€ —' }; }
}
function objKarta() {
  const v = objUiVarianta();
  if (!v) return '';
  if (!v.zamek || !v.zamek.zamceno) return `<div class="note" id="objKarta">Objednané příplatky jde zaznamenat až
      k <b>odeslané (zamčené)</b> nabídce.</div>`;
  const jekly = typeof JEKLY !== 'undefined' ? JEKLY : null;
  const nab = objPolozky(objNabidnute(v, jekly));
  if (!nab.length) return `<div class="note" id="objKarta">Odeslaná nabídka žádné příplatky nenabízela.</div>`;
  const o = objStav(ZAK);
  const moje = o && o.varianta === v.id ? o : null;
  const smi = objUiSmi(v);
  const dis = smi ? '' : ' disabled';
  const mena = objUiMena(v);
  const cena = p => mena.chyba ? `€ — (${esc(mena.chyba)})` : esc(mena.fmt(mena.na(p.sMarzi)));
  const jsKlic = p => p.klice.length > 1 ? `[${p.klice.map(k => `'${escJs(k)}'`).join(',')}]` : `'${escJs(p.key)}'`;
  const radky = nab.map(p => `<label style="display:flex;gap:6px;align-items:center" data-obj-klic="${esc(p.key)}">
      <input type="checkbox"${dis} ${moje && p.klice.every(k => moje.klice.includes(k)) ? 'checked' : ''}
        onchange="objUiPrepni(${jsKlic(p)}, this.checked)"> ${esc(p.nazev)}
      <span class="note">${cena(p)} bez DPH</span></label>`).join('');
  const jina = o && !moje ? (ZAK.varianty || []).find(x => x && x.id === o.varianta) : null;
  const sod = typeof objZmenenoPoSod === 'function' ? objZmenenoPoSod(ZAK, v) : null;
  const zm = Array.isArray(ZAK.objednaneZmeny) ? ZAK.objednaneZmeny[ZAK.objednaneZmeny.length - 1] : null;
  return `<div id="objKarta" style="margin:10px 0;padding:8px 10px;border:1px solid var(--line);border-radius:8px">
      <div class="sec-title">Objednané příplatky</div>
      <div class="note">Zaškrtněte příplatky z odeslané nabídky, které zákazník <b>objednal</b> — <b>před tiskem smlouvy</b>
        (smlouva i její dotisk nesou objednané z tisku). Nabídka se tím nemění; objednané příplatky jdou do krycího listu
        a do exportu pro controlling. Ceny jsou v měně smlouvy (jazyk tisku).
        ${smi ? '' : '<b>Smlouva o dílo je podepsaná (datum podpisu v krycím listu výše) — měnit smí jen administrátor.</b>'}</div>
      ${jina ? `<div class="note obj-jina">Zakázka nese objednané příplatky varianty ${esc(variantaCislo(ZAK, jina))} — zaškrtnutím
        je nahradíte (aplikace se zeptá).</div>` : ''}
      ${sod ? `<div class="note obj-po-sod" style="color:#b45309">⚠ Objednané se od tisku smlouvy o dílo změnily${zm
        ? ` (${esc(zm.kdo || '')}, ${esc(String(zm.kdy || '').slice(0, 10))})` : ''} — smlouva i její dotisk nesou cenu díla
        z tisku${sod.mena && sod.bezDph != null ? ` (${esc(sod.mena === 'EUR' ? '€ ' + Math.round(sod.bezDph).toLocaleString('cs-CZ') : fmt0(sod.bezDph))} bez DPH)` : ''}.</div>` : ''}
      ${radky}
      ${moje ? `<label style="margin-top:6px;display:inline-flex;gap:6px;align-items:center">Datum prodeje (podpisu SoD)
        <input type="date" id="objDatum"${dis} value="${esc(moje.datum || '')}" onchange="objUiDatum(this.value)"></label>` : ''}
    </div>`;
}

/* ---------- karta v Kalkulaci OCK: smlouva o dílo — realizace ---------- */
function sodKarta() {
  const zab = (typeof ukazkoveZabranaAttr === 'function') ? ukazkoveZabranaAttr('sod') : '';   // #377
  return `<div class="note" style="font-weight:600;margin-top:14px">Smlouva o dílo — realizace (Word):</div>
    <div class="note">Smlouva se plní <b>stejnými daty jako cenová nabídka</b> (hlavička zakázky, cena bez DPH,
      platební podmínky z krycího listu, firemní údaje) – cenu si nikdy nepočítá sama, takže se s nabídkou
      nemůže rozejít. <b>Objednané příplatky</b> (níž) se k ceně díla přičtou v ceně z nabídky (bez slevy);
      DPH se počítá z celku. <b>Zástupci a kontakty zákazníka</b> i bankovní údaje se od 20. 8. 2026 berou z krycího
      listu výše. Co v zakázce chybí (např. <b>termíny, číslo smlouvy, IČO zákazníka</b>), dostane v dokumentu
      tečky <b>„……"</b> – místa označená …… doplňte ve Wordu; kontrola před tiskem i věta po tisku je vyjmenují.
      U <b>víc šachet</b> vyjmenuje smlouva šachty v předmětu díla i v rozpisu ceny (šablona SoD realizace v5 a novější).
      Vytištěná smlouva variantu <b>uzamkne</b> stejně jako odeslaná nabídka.</div>
    ${objKarta()}
    <div class="btns" style="margin-top:6px">
      <button class="primary"${zab} onclick="sodWord('sod')">Vytvořit smlouvu o dílo (Word)</button>
      ${typeof tiskJazykVyber === 'function' ? tiskJazykVyber() : ''}
    </div>
    ${sodDphZabranaNote()}
    <div class="note">Anglická smlouva (Jazyk tisku „anglicky") vzniká z anglické šablony smlouvy (překlad české,
      Nastavení → Šablony → EN) s cenou v eurech; bez ní aplikace smlouvu v angličtině nevytvoří.</div>
    <div class="note sodStav_sod" style="margin-top:4px"></div>`;
}

/* B189 (19. 10. 2026): bez zvoleného režimu DPH (zákazník s cizím DIČ)
 * svítí pod tlačítkem důvod a odkaz přímo na volbu v krycím listu výše. */
function sodDphZabranaNote() {
  if (typeof sodDphZabrana !== 'function' || typeof ZAK === 'undefined') return '';
  let duvod = '';
  try { duvod = sodDphZabrana(ZAK, aktivniVarianta(ZAK)); } catch (e) { duvod = ''; }
  if (!duvod) return '';
  return `<div class="note sod-dph-zabrana" style="color:#b91c1c;font-weight:600;margin-top:4px">⛔ ${esc(duvod)}
    <button class="mini noprint" onclick="sodDphNaVolbu()">Přejít na volbu režimu DPH</button></div>`;
}
function sodDphNaVolbu() {
  const el = document.querySelector('select[onchange^="klVyber(\'sodDphRezim\'"]');
  if (!el) return;
  if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'center' });
  el.focus();
}

/* ---------- karta v krycím listu PROJ: objednávka + plná moc + SoD projekce ----------
 * #792 (J. V. 25. 11. 2026): objednávka PROJ (PDF i Word) je ve společné kartě se
 * smlouvou o dílo a plnou mocí. Pořadí tlačítek: Náhled a tisk objednávky (PDF),
 * Vytvořit objednávku (Word), Vytvořit plnou moc (Word), Vytvořit smlouvu o dílo
 * PROJ (Word) jako poslední; výběr jazyka tisku zůstává u smlouvy. */
const SOD_PROJ_KARTA_NAZEV = 'Objednávka, smlouva o dílo a plná moc (PROJ)';
function sodProjKarta() {
  /* #377: SoD PROJ hlídá zábrany projekce, plná moc jen prázdný ceník. */
  const zab = (typeof ukazkoveZabranaAttr === 'function') ? ukazkoveZabranaAttr('sodProj') : '';
  const zabPm = (typeof ukazkoveZabranaAttr === 'function') ? ukazkoveZabranaAttr('plnaMoc') : '';
  const obj = typeof objednavkaProjTlacitka === 'function';
  return `<div class="note" style="font-weight:600;margin-top:14px">${obj ? 'Objednávka, plná moc a smlouva o dílo:' : 'Smlouva o dílo a plná moc (Word):'}</div>
    ${obj ? objednavkaProjPopis() : ''}
    <div class="note"><b>Plná moc</b> je administrativa k objektu – nese firemní údaje zmocněnce a adresu stavby (z hlavičky
      PROJ, případně OCK); chybějící údaje zmocnitele mají tečky „……", doplní se ručně a varianta se <b>nezamyká</b>.
      <b>Smlouva o dílo</b> na projekční práce nese <b>cenu z nabídky PROJ</b> (číslo nabídky, celkem
      bez DPH, podmínky z krycího listu PROJ). Co v zakázce chybí, dostane tečky <b>„……"</b> – místa označená ……
      doplňte ve Wordu; vytištěná smlouva variantu <b>uzamkne</b>.</div>
    <div class="btns" style="margin-top:6px">
      ${obj ? objednavkaProjTlacitka() : ''}
      <button class="primary"${zabPm} onclick="sodWord('plnaMoc')">Vytvořit plnou moc (Word)</button>
      <button class="primary"${zab} onclick="sodWord('sodProj')">Vytvořit smlouvu o dílo PROJ (Word)</button>
      ${typeof tiskJazykVyber === 'function' ? tiskJazykVyber() : ''}
    </div>
    <div class="note">Jazyk tisku platí pro smlouvu (anglicky jen s anglickou šablonou smlouvy PROJ, cena v eurech);
      objednávka a plná moc jsou vždy česky.</div>
    ${obj && typeof objednavkaProjStavHtml === 'function' ? objednavkaProjStavHtml() : ''}
    <div class="note sodStav_sodProj" style="margin-top:4px"></div>
    <div class="note sodStav_plnaMoc"></div>`;
}

/* ---------- PRODÁNO (#540, rozhodnutí J. V. 27. 10. 2026) ----------
 * Karta na konci krycího listu OCK i PROJ. „Prodáno" u odeslané (zamčené)
 * varianty zapíše datum prodeje a prodanou variantu (controlling bere prodej
 * odsud), definitivně zamkne krycí list i hlavičku a připraví zápis do
 * Pipedrive (data krycího listu + přesun dealu do fáze „Vyhrané k podpisu
 * SoD"; stav dealu se nemění — #545, J. V. 2. 11. 2026). Zápis do dealu
 * (PV #597) jde až po POTVRZENÍ obchodníkem v tabulce „pole / dnes v Pipedrive
 * / nová hodnota" (POST /api/pd/prodej, náhled → zápis); selhání prodej
 * nezastaví — „Zkusit zápis znovu". Odemknout smí vedoucí a administrátor s důvodem.
 * Pravidla i razítka drží server (src/objednane.js prodServer). */
function prodUiRole() {
  return (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.ja && ONLINE_STAV.ja.role) ? String(ONLINE_STAV.ja.role) : '';
}
function prodUiSmiOdemknout() { return PROD_ROLE_ODEMKNOUT.includes(prodUiRole()); }
function prodUiDatumText(d) {
  return objDatumPlatne(d) ? d.split('-').reverse().map(x => String(+x)).join('. ') : String(d || '');
}
/* Náhled zápisu prodeje (P3 #536): online se ptá suchého běhu
 * POST /api/pd/nanecisto s přesunem fáze „prodano" (#545) — tatáž převodní logika jako
 * budoucí zápis (pdZamyslenyZapis), nic se neodesílá. Podklad se skládá
 * za PRODÁVANOU variantu (pdnPodklad bere řídící, proto kopie zakázky).
 * Připravený zápis se do zakázky NEUKLÁDÁ jako hotové tělo PATCH — server
 * ho při odeslání (#510) spočítá znovu ze zmrazených dat (klientovi se
 * nevěří); zakázka nese jen stav „čeká na odeslání". */
const PROD_UI = { nacita: false, chyba: '', data: null, zak: null, varianta: '', info: '', infoZak: null };
function prodUiPodklad(v) {
  const kopie = JSON.parse(JSON.stringify(ZAK));
  (kopie.varianty || []).forEach(x => { x.ridici = !!x && x.id === v.id; });
  kopie.aktivni = v.id;
  return pdnPodklad(kopie, typeof JEKLY !== 'undefined' ? JEKLY : null, { faze: 'prodano' });
}
function prodUiNahledSpust() {
  const v = aktivniVarianta(ZAK);
  if (PROD_UI.nacita || !v) return Promise.resolve(false);
  const p = prodUiPodklad(v);
  if (!p.ok) { PROD_UI.chyba = p.chyba; render(); return Promise.resolve(false); }
  PROD_UI.nacita = true; PROD_UI.chyba = ''; render();
  return onlineApi('/api/pd/nanecisto', pdnTelo(p))
    .then(d => { PROD_UI.data = d; PROD_UI.zak = ZAK; PROD_UI.varianta = v.id; return true; })
    .catch(e => { PROD_UI.chyba = (e && e.message) || String(e); PROD_UI.data = null; return false; })
    .then(x => { PROD_UI.nacita = false; render(); return x; });
}
function prodUiNahledP3(v, strana) {
  if (typeof pdnPodklad !== 'function' || typeof pdnUiOnline !== 'function' || !pdnUiOnline()
      || (typeof pdnUiSmi === 'function' && !pdnUiSmi())) return '';
  if (PROD_UI.zak !== ZAK || PROD_UI.varianta !== v.id) { PROD_UI.data = null; PROD_UI.chyba = ''; }
  const d = PROD_UI.data;
  const btn = `<button class="mini" id="prodNahled_${esc(strana)}" onclick="prodUiNahledSpust()" ${PROD_UI.nacita ? 'disabled' : ''}>
      ${PROD_UI.nacita ? '⏳ Skládám náhled…' : (d ? 'Spustit znovu' : 'Ukázat, co by se zapsalo (deal → fáze Vyhrané k podpisu SoD)')}</button>`;
  const chybaBlok = PROD_UI.chyba ? `<div class="note" style="color:var(--red, #c0392b)">${esc(PROD_UI.chyba)}</div>` : '';
  const tab = d ? `<div class="note">Režim: ${esc((typeof PDN_REZIM !== 'undefined' && PDN_REZIM[d.rezim]) || d.rezim || '')}.
      <b>Nic se neodeslalo.</b></div>${d.zastaveno ? `<div class="note" style="color:var(--red, #c0392b)"><b>Zápis by se neprovedl:</b> ${esc(d.zastaveno)}</div>` : ''}${typeof pdnUiTabulka === 'function' ? pdnUiTabulka(d, 'prod_' + strana) : ''}` : '';
  return `<details class="prod-nahled" style="margin-top:6px" open><summary>Co by se zapsalo do Pipedrive</summary>
    ${chybaBlok}${tab}<div class="btns" style="margin:6px 0">${btn}</div></details>`;
}
function prodUiNahledHtml(v, strana) {
  /* #793: sbalovací „Co by se zapsalo do Pipedrive" u Prodeje jen pro administrátora. */
  if (typeof pdnUiNahledSmi === 'function' && !pdnUiNahledSmi()) return '';
  const p3 = prodUiNahledP3(v, strana);
  if (p3) return p3;
  const z = prodPdZapis(ZAK, v, typeof JEKLY !== 'undefined' ? JEKLY : null);
  if (!z) return '';
  const kc = n => (typeof fmtKc === 'function') ? fmtKc(n) : (Math.round(n).toLocaleString('cs-CZ') + ' Kč');
  const radky = [['Deal Pipedrive', z.dealId ? z.dealId : 'zakázka zatím nemá deal id — doplní správce (Nastavení → Controlling)'],
    ['Fáze dealu', z.fazeDealuText], ['Prodaná varianta', z.varianta], ['Datum prodeje', prodUiDatumText(z.datumProdeje)]]
    .concat(z.hodnota.map(h => ['Hodnota ' + h.oblast + ' bez DPH', kc(h.bezDphKc)]));
  const kryci = z.kryci.map(k => `<div class="note" style="font-weight:600;margin-top:6px">Krycí list ${esc(k.list)} (Backoffice)</div>
    <table class="tbl" style="font-size:11px">${k.sekce.map(s => `<tr><th colspan="2" style="text-align:left">${esc(s.sekce)}</th></tr>`
      + s.radky.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')).join('')}</table>`).join('');
  return `<details class="prod-nahled" style="margin-top:6px"><summary>Co by se zapsalo do Pipedrive</summary>
    <table class="tbl" style="font-size:11px">${radky.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</table>
    ${kryci}
    <div class="note">Převod na pole Pipedrive udělá až zápis po zapnutí napojení; prázdná pole se nezapisují.</div></details>`;
}
/* ZÁPIS PRODEJE DO DEALU (PV #597). Náhled skládá SERVER z uložené zakázky
 * (hodnota dealu, kalendář, strany — K8-S3); prohlížeč posílá jen texty
 * krycího listu prodané varianty (prodUiPodklad). Potvrzení nese otisk
 * náhledu: změní-li se mezitím deal (update_time) nebo podklad, server
 * nic nezapíše (409) a náhled se složí znovu. Cizí číslo nabídky v dealu
 * (#115 B) zápis zastaví — převzít jde jen vědomým tlačítkem s potvrzením.
 * Výsledek (zapsáno / chyba s důvodem) píše server do záznamu prodeje. */
const PROD_PD = { nacita: false, chyba: '', data: null, zak: null, soubor: '', varianta: '', telo: null };
function prodPdUiMuze() {
  return typeof pdnPodklad === 'function' && typeof pdnUiOnline === 'function' && pdnUiOnline()
    && !(typeof pdnUiSmi === 'function' && !pdnUiSmi()) && typeof ONLINE_STAV !== 'undefined' && !!ONLINE_STAV.soubor;
}
function prodPdUiNahled() {
  const p = prodStav(ZAK);
  if (PROD_PD.nacita || !p || !prodPdUiMuze()) return Promise.resolve(false);
  const pod = prodUiPodklad(p.v);
  if (!pod.ok) { PROD_PD.chyba = pod.chyba; render(); return Promise.resolve(false); }
  /* Revize PV V1: texty krycího listu skládá server z uložené zakázky — posílají se jen popisky zdroje. */
  const telo = { soubor: ONLINE_STAV.soubor, akce: 'nahled', zdroje: pod.zdroje };
  PROD_PD.nacita = true; PROD_PD.chyba = ''; render();
  return onlineApi('/api/pd/prodej', telo)
    .then(d => { PROD_PD.data = d; PROD_PD.zak = ZAK; PROD_PD.soubor = telo.soubor; PROD_PD.varianta = p.v.id; PROD_PD.telo = telo; return true; })
    .catch(e => { PROD_PD.chyba = (e && e.message) || String(e); PROD_PD.data = null; return false; })
    .then(x => { PROD_PD.nacita = false; render(); return x; });
}
async function prodPdUiZapis(prevzit) {
  const d = PROD_PD.data, t = PROD_PD.telo;
  if (!d || !t || PROD_PD.nacita || (typeof pdMenaBlokuje === 'function' && pdMenaBlokuje(d))) return;   // PDE #830
  if (typeof nahledStop === 'function' && nahledStop('zápis prodeje do Pipedrive')) return;
  const posle = (d.radky || []).filter(r => r.posle).map(r => '· ' + r.nazev + ': ' + (r.vCrm || '(prázdné)') + ' → ' + r.hodnotaText);
  const otazka = prevzit
    ? 'Deal ' + d.deal.id + ' v Pipedrive patří nabídce ' + d.cizi.cislo + '. Převzít ho pro tuto nabídku a zapsat prodej?\n\n'
      + 'K dealu se zapíše poznámka (kdo, kdy, z jaké nabídky) a převzetí půjde do protokolu zakázky.'
      + (posle.length ? '\n\n' + posle.join('\n') : '')
    : 'Zapsat do dealu ' + d.deal.id + ' v Pipedrive?\n\n' + (posle.length ? posle.join('\n')
      : 'Deal už má všechny hodnoty — nic se nezmění, zápis se jen označí jako hotový.')
      + '\n\nStav dealu (Vyhrané) se nemění — přepne se v Pipedrive až po doručení podepsané SoD.';
  if (!await potvrd(otazka, { nadpis: prevzit ? 'Převzít deal' : 'Zapsat prodej do Pipedrive', ano: prevzit ? 'Převzít a zapsat' : 'Zapsat', ne: 'Nezapisovat' })) return;
  PROD_PD.nacita = true; render();
  let zprava = '', chyba = '', znovu = false, overitZa = 0, chybaObj = null;
  const soubor = ONLINE_STAV.soubor;
  try {
    /* PN2 #870: zápis s časovým limitem (síťová chyba i limit jako věta). */
    const o = await onlineApi('/api/pd/prodej', Object.assign({}, t, { akce: 'zapis', otisk: d.otisk }, prevzit ? { prevzit: true } : {}, typeof pdMenaTelo === 'function' ? pdMenaTelo(d) : {}),   // PDE #830
      undefined, { casMs: typeof PN_UI_ZAPIS_MS !== 'undefined' ? PN_UI_ZAPIS_MS : 30000 });
    /* #826: přesunutou fázi server nehlásí jako zapsanou — ověří se čtením dealu na pozadí. */
    if (o.faze === 'overuje') overitZa = +o.overeniZaMs || 3000;
    zprava = 'Prodej zapsán do Pipedrive' + (o.zapsano && o.zapsano.length ? ': ' + o.zapsano.join(', ') : (overitZa ? '' : ' (deal už měl všechny hodnoty)')) + '.'
      + (overitZa ? ' Fázi dealu ověřuji v Pipedrive…' : '')
      + ((o.varovani || []).filter(v => !/SIMULÁTOR/.test(v)).length ? ' ' + o.varovani.filter(v => !/SIMULÁTOR/.test(v)).join(' ') : '');
  } catch (e) {
    chyba = (e && e.message) || String(e); chybaObj = e;
    znovu = !!(e && e.data && (e.data.kod === 'zmeneno' || e.data.kod === 'ciziCislo'));
  }
  PROD_PD.nacita = false; PROD_PD.data = null;
  try { if (typeof onlineOtevri === 'function') await onlineOtevri(ONLINE_STAV.soubor); } catch (e) { /* zakázka zůstane, jak je */ }
  if (zprava && typeof onlineZprava === 'function') onlineZprava(zprava);
  if (overitZa) prodPdUiOverPlanuj(soubor, overitZa, 0);
  /* PN2 #870 (návrh § 3): okno „Prodej platí. Do Pipedrive se nepřenesl.“ s důvodem a záznamem. */
  if (chyba && !znovu && typeof pnUiOknoNeprenos === 'function') {
    if (await pnUiOknoNeprenos('prodej', chybaObj, {}) === 'znovu') { await prodPdUiNahled(); return; }
  } else if (chyba) { await hlaska('Zápis do Pipedrive se nepovedl: ' + chyba + (znovu ? '' : '\n\nProdej platí dál — zápis můžete zkusit znovu.')); }
  if (znovu) await prodPdUiNahled(); else render();
}
/* OVĚŘENÍ FÁZE PO ZÁPISU (#826, K70-B-I1). Automatizace v účtu Pipedrive vrací
 * deal bez kontaktní osoby s telefonem a e-mailem z fáze „Vyhrané k podpisu
 * SoD“ zpět — asynchronně, za pár sekund. Prohlížeč se proto po zápisu na
 * POZADÍ (setTimeout, UI se neblokuje) zeptá serveru (akce „overeni“, server
 * deal přečte a rozhodne podle času zápisu ze svého záznamu): „overuje“ = zeptat
 * se znovu za `dalsiZaMs`, „vracena“ = upozornění přesným textem J. V.,
 * „overena“ = krátká zpráva. Výsledek zapisuje server do záznamu prodeje
 * a protokolu; zavřená stránka nechá „ověřuje se“ a karta nabídne tlačítko. */
const PROD_PD_OVER = { bezi: false };
const PROD_PD_OVER_POKUSU = 4;
function prodPdUiOverPlanuj(soubor, zaMs, pokus) {
  if (pokus >= PROD_PD_OVER_POKUSU) {
    if (typeof onlineZprava === 'function') onlineZprava('Fázi dealu v Pipedrive se zatím nepodařilo ověřit — ověřte ji tlačítkem „Ověřit fázi v Pipedrive“ u prodeje.', 'varovani');
    return;
  }
  setTimeout(() => { prodPdUiOver(soubor, pokus, false); }, Math.max(500, +zaMs || 3000));
}
async function prodPdUiOver(soubor, pokus, rucne) {
  if (PROD_PD_OVER.bezi || !soubor) return;
  PROD_PD_OVER.bezi = true;
  if (rucne) render();
  let o = null, chyba = '';
  try { o = await onlineApi('/api/pd/prodej', { soubor, akce: 'overeni' }); }
  catch (e) { chyba = (e && e.message) || String(e); }
  PROD_PD_OVER.bezi = false;
  const tady = typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.soubor === soubor;
  if (chyba) {
    const t = 'Fázi dealu v Pipedrive se nepodařilo ověřit: ' + chyba;
    if (rucne) await hlaska(t); else if (typeof onlineZprava === 'function') onlineZprava(t, 'varovani');
    render();
    return;
  }
  if (o.faze === 'overuje') {
    prodPdUiOverPlanuj(soubor, o.dalsiZaMs, (+pokus || 0) + 1);
    if (rucne) render();
    return;
  }
  /* Server změnil záznam prodeje (nové razítko) — načíst, ať další uložení nenarazí;
   * rozpracované změny se nezahazují (načte se až s dalším otevřením). */
  if (tady && o.razitko && !(typeof historieNeulozeno === 'function' && historieNeulozeno())) {
    try { if (typeof onlineOtevri === 'function') await onlineOtevri(soubor); } catch (e) { /* zůstane, jak je */ }
  }
  if (o.faze === 'vracena') {
    const t = (tady ? '' : 'Zakázka ' + soubor + ': ') + (o.upozorneni || PROD_PD_FAZE_VRACENA);
    if (typeof onlineZprava === 'function') onlineZprava(t, 'varovani');
    render();
    await hlaska(t);
    return;
  }
  if (typeof onlineZprava === 'function' && (tady || rucne)) onlineZprava('Fáze dealu v Pipedrive ověřena — deal zůstal ve fázi Vyhrané k podpisu SoD.');
  render();
}
function prodPdUiTabulka(d) {
  const radky = (d.radky || []).filter(r => r.stav !== 'prazdne');
  const tr = radky.map(r => {
    const nova = r.stav === 'zapise' ? `<b>${esc(r.hodnotaText)}</b>` : '<span class="note">—</span>';
    /* PD2: „ponechá se“ = vyplněné pole dealu se nepřepisuje / platby mimo pole. */
    const stitekHtml = r.posle ? '<span class="pill">zapíše se</span>' : r.bezeZmeny ? '<span class="pill mut">beze změny</span>'
      : r.stav === 'ponechano' ? `<span class="pill mut">ponechá se</span>${r.duvod ? `<div class="note">${esc(r.duvod)}</div>` : ''}`
      : `<span class="pill bad">nezapíše se</span>${r.duvod ? `<div class="note">${esc(r.duvod)}</div>` : ''}`;
    return `<tr data-prodpd-pole="${esc(r.klic)}" data-prodpd-posle="${r.posle ? 1 : 0}"><td>${esc(r.nazev)}</td>
      <td class="note">${esc(r.vCrm || '')}</td><td>${nova}</td><td>${stitekHtml}</td></tr>`;
  }).join('');
  return `<div style="overflow-x:auto"><table id="prodPdTabulka" class="ceniktbl" style="font-size:11px"><thead><tr><th>Pole v Pipedrive</th>
    <th>Dnes v Pipedrive</th><th>Nová hodnota</th><th></th></tr></thead><tbody>${tr}</tbody></table></div>`;
}
function prodPdUiHtml(p) {
  const pd = (p.prodano && p.prodano.pipedrive) || {};
  const stav = prodPdStavText(p.prodano) || 'čeká na zápis';
  const kdy = pd.kdy && pd.stav === 'zapsano' ? ' (' + esc(String(pd.kdy).slice(0, 10).split('-').reverse().map(x => String(+x)).join('. ')) + ')' : '';
  /* #826: výsledek ověření fáze; „vracena“ červeně přesným textem, tlačítko ověřit (znovu). */
  const fz = pd.stav === 'zapsano' && pd.faze && typeof prodPdFazeOciste === 'function' ? prodPdFazeOciste(pd.faze) : null;
  const fazeText = fz && typeof prodPdFazeText === 'function' ? prodPdFazeText(p.prodano) : '';
  const fazeBlok = fz ? `<div class="note" id="prodPdFaze" data-prodpd-faze="${esc(fz.stav)}"${fz.stav === 'vracena' ? ' style="color:var(--red, #c0392b)"' : ''}>
      ${fz.stav === 'vracena' ? '<b>⚠ ' + esc(fazeText) + '</b>' : esc(fazeText)}
      ${fz.stav !== 'overena' && prodPdUiMuze() ? `<button class="mini" id="prodPdOverit" onclick="prodPdUiOver(ONLINE_STAV.soubor, 0, true)" ${PROD_PD_OVER.bezi ? 'disabled' : ''}>
        ${PROD_PD_OVER.bezi ? '⏳ Ověřuji…' : 'Ověřit fázi v Pipedrive'}</button>` : ''}</div>` : '';
  const hlava = `<div class="note" id="prodPdStav" data-prodpd-stav="${esc(pd.stav || 'ceka')}">Zápis do Pipedrive (údaje krycího listu,
    hodnota dealu a přesun do fáze Vyhrané k podpisu SoD; stav dealu „Vyhrané“ se mění až po doručení podepsané SoD
    v Pipedrive): <b>${esc(stav)}</b>${kdy}${pd.stav === 'chyba' && pd.duvod ? ` — ${esc(pd.duvod)}` : ''}</div>${fazeBlok}`;
  if (!prodPdUiMuze()) return hlava + `<div class="note">Zápis do Pipedrive jde online s právem „Pipedrive: čtení a zápis do vlastních obchodních případů“.</div>`;
  /* KL-I3 (#848): náhled patří ZAKÁZCE (soubor) a variantě, ne objektu ZAK —
   * uložení / znovunačtení téže zakázky (autosave, onlineOtevri, Zpět) objekt
   * vymění a načtený náhled se dřív tiše zahodil (karta zůstala bez náhledu
   * a bez chyby). Otisk náhledu hlídá server (změna dealu i podkladu → 409). */
  const soubor = typeof ONLINE_STAV !== 'undefined' ? String(ONLINE_STAV.soubor || '') : '';
  if (PROD_PD.soubor !== soubor || PROD_PD.varianta !== p.v.id) { PROD_PD.data = null; PROD_PD.chyba = ''; PROD_PD.telo = null; PROD_PD.soubor = soubor; PROD_PD.varianta = p.v.id; }
  PROD_PD.zak = ZAK;
  const d = PROD_PD.data;
  const popisBtn = pd.stav === 'chyba' ? 'Zkusit zápis znovu' : pd.stav === 'zapsano' ? 'Porovnat s Pipedrive znovu' : 'Načíst náhled zápisu';
  const btnNahled = `<button class="mini" id="prodPdNahled" onclick="prodPdUiNahled()" ${PROD_PD.nacita ? 'disabled' : ''}>
    ${PROD_PD.nacita ? '⏳ Pracuji…' : (d ? 'Načíst znovu' : popisBtn)}</button>`;
  const chybaBlok = PROD_PD.chyba ? `<div class="note" id="prodPdChyba" style="color:var(--red, #c0392b)">${esc(PROD_PD.chyba)}</div>` : '';
  /* KL-I3: bez náhledu karta řekne proč a nabídne ho načíst (dřív prázdno). */
  const bezNahledu = PROD_PD.nacita || PROD_PD.chyba ? '' : `<div class="note" id="prodPdBezNahledu">Náhled zápisu do Pipedrive ${pd.stav === 'zapsano'
    ? 'se po zápisu nenačítá sám' : 'se zatím nenačetl'} — načtěte ho tlačítkem „${pd.stav === 'ceka' || !pd.stav ? 'Načíst náhled zápisu' : popisBtn}“.</div>`;
  if (!d) return hlava + chybaBlok + bezNahledu + `<div class="btns" style="margin:6px 0">${btnNahled}</div>`;
  const nelze = d.zastaveno ? 'Zápis se neprovede: ' + d.zastaveno : !d.zapisPovolen ? 'Zápis do Pipedrive je na serveru vypnutý (PIPEDRIVE_ZAPIS) — nic se neodešle.' : '';
  const cizi = d.cizi ? `<div class="note" id="prodPdCizi" style="color:var(--red, #c0392b)"><b>Deal patří nabídce ${esc(d.cizi.cislo)}</b>
    (Číslo nabídky v dealu). Zápis se zastaví — deal jde převzít jen vědomě tlačítkem „Převzít deal a zapsat“.</div>` : '';
  const mena = typeof pdMenaPotvrzeniHtml === 'function' ? pdMenaPotvrzeniHtml(d, 'prodPdMena', 'prodPdMena') : '';   // PDE #830
  const menaBlok = typeof pdMenaBlokuje === 'function' && pdMenaBlokuje(d) ? 'disabled' : '';
  const potvrdit = d.cizi
    ? `<button class="primary" id="prodPdPrevzit" onclick="prodPdUiZapis(true)" ${nelze || PROD_PD.nacita ? 'disabled' : menaBlok}>Převzít deal a zapsat</button>`
    : `<button class="primary" id="prodPdZapsat" onclick="prodPdUiZapis(false)" ${nelze || PROD_PD.nacita ? 'disabled' : menaBlok}>Potvrdit a zapsat do Pipedrive</button>`;
  return hlava + `<div class="note">Deal ${esc(d.deal.id)} „${esc(d.deal.nazev)}“ · ${esc((typeof PDN_REZIM !== 'undefined' && PDN_REZIM[d.rezim]) || d.rezim || '')}
      ${d.hodnotaZdroj === 'sod' ? ' · hodnota dealu = cena díla podle SoD (s objednanými příplatky)' : ''}.
      Zapíšou se jen pole označená „zapíše se“; nic se nemaže.</div>
    ${d.rezim === 'simulator' ? '<div class="note" style="color:var(--red, #c0392b)"><b>SIMULÁTOR PIPEDRIVE</b> — smyšlená data.</div>' : ''}
    ${d.podkladZmenen ? `<div class="note" id="prodPdPodkladZmenen"><b>Krycí list se od posledního zápisu prodeje změnil</b> — zkontrolujte řádky „zapíše se“ a zapište znovu.</div>` : ''}
    ${cizi}${nelze ? `<div class="note" id="prodPdNelze" style="color:var(--red, #c0392b)"><b>${esc(nelze)}</b></div>` : ''}${chybaBlok}
    ${prodPdUiTabulka(d)}${mena}${typeof prodPdZakaznikHtml === "function" ? prodPdZakaznikHtml(d) : ""}
    <div class="btns" style="margin:6px 0">${potvrdit} ${btnNahled}</div>`;
}
/* #849 (záchrana při prodeji): osoba vítěze v Pipedrive chybí → blok „Zákazník v Pipedrive“
 * z karty odeslání (odeslani_pd_ui.js zakPdHtml) pro vítěze; po založení se náhled prodeje načte znovu. */
function prodPdZakaznikHtml(d) {
  const zid = d && typeof d.zakaznikZalozit === 'string' ? d.zakaznikZalozit : '';
  if (!zid || typeof zakPdHtml !== 'function') return '';
  return `<div class="note" id="prodPdZakaznik"><b>Osoba vítěze v Pipedrive chybí</b> — kontakty dealu by se vymazaly.
    Založte osoby vítěze v Pipedrive a pak načtěte náhled zápisu znovu.</div>${zakPdHtml(zid)}`;
}
function prodPdMena(ano) { if (PROD_PD.data) { PROD_PD.data.menaPotvrzena = !!ano; render(); } }   // PDE #830
function prodejKarta(strana) {
  if (typeof ZAK === 'undefined' || !ZAK) return '';
  const v = aktivniVarianta(ZAK);
  if (!v) return '';
  const p = prodStav(ZAK);
  const historie = Array.isArray(ZAK.prodejHistorie) ? ZAK.prodejHistorie : [];
  const stopa = historie.length ? `<details style="margin-top:6px"><summary>Historie prodeje (${historie.length})</summary>
    <ul class="note">${historie.slice().reverse().map(h => `<li>${h.akce === 'prodano' ? 'Prodáno' : 'Odemčeno'}
      ${esc(h.cislo || '')} ${h.datum ? '(' + esc(prodUiDatumText(h.datum)) + ')' : ''} — ${esc(h.kdo || '')}, ${esc(String(h.kdy || '').slice(0, 10))}
      ${h.duvod ? ' — důvod: ' + esc(h.duvod) : ''}</li>`).join('')}</ul></details>` : '';
  if (p && p.v.id === v.id) {
    return `<div id="prodejKarta_${esc(strana)}" class="prod-karta">
      <div><span class="pill" style="background:#86e8ad;color:#0B2E6B">✔ Prodáno ${esc(prodUiDatumText(p.prodano.datum))}</span>
        <span class="note">${esc(p.prodano.kdo || '')}</span></div>
      ${PROD_UI.info && PROD_UI.infoZak === ZAK ? `<div class="note" data-pr-info="1"><b>${esc(PROD_UI.info)}</b></div>` : ''}
      <div class="note" data-pr-ridici="1">Prodaná varianta je vždy <b>řídící</b> (hlavička, Pipedrive a controlling se řídí jí);
        jinou variantu jako řídící jde nastavit až po odemčení prodeje.</div>
      <div class="note">Krycí list i hlavička zakázky jsou <b>definitivně zamčené</b>.</div>
      ${prodPdUiHtml(p)}${prodPdUiMuze() ? "" : prodUiNahledHtml(v, strana)}
      ${prodUiSmiOdemknout() ? `<div class="btns" style="margin-top:6px"><button class="mini" onclick="prodejUiOdemkni()">Odemknout prodej</button></div>`
        : '<div class="note">Odemknout prodej smí vedoucí nebo administrátor.</div>'}
      ${stopa}</div>`;
  }
  const proc = prodNelzeProdat(ZAK, v);
  const dnes = objDnes();
  /* Dolní mez (K40-S1): touž funkcí jako server; vedoucí a administrátor smějí
   * s důvodem níž, nejvýš ke dni odeslání (`tvrda`). */
  const mez = prodDatumMez(v);
  const minD = prodUiSmiOdemknout() && mez.tvrda ? mez.tvrda : mez.od;
  const titulD = 'Od ' + (mez.od ? prodUiDatumText(mez.od) : 'odeslání nabídky') + ' do dneška'
    + (mez.od && mez.tvrda && mez.tvrda < mez.od ? (prodUiSmiOdemknout()
      ? '; starší datum (nejdřív ' + prodUiDatumText(mez.tvrda) + ') jen s důvodem'
      : '; starší datum smí s důvodem zapsat vedoucí nebo administrátor') : '');
  return `<div id="prodejKarta_${esc(strana)}" class="prod-karta">
    <div class="note">Až zákazník nabídku přijme, stiskněte <b>Prodáno</b>: zapíše se datum prodeje a prodaná varianta
      (podle nich bere zakázku controlling), krycí list se <b>definitivně zamkne</b> a ukáže se, co se zapíše do Pipedrive:
      údaje krycího listu, hodnota dealu a přesun dealu do fáze <b>Vyhrané k podpisu SoD</b> — zapíše se až po vašem
      potvrzení; stav dealu (Vyhrané) se mění až po doručení podepsané SoD v Pipedrive. Odemknout smí jen vedoucí nebo administrátor.</div>
    ${proc ? `<div class="note"><b>${esc(proc)}</b></div>` : ''}
    <div class="btns" style="margin-top:6px">
      <label class="note">Datum prodeje <input type="date" id="prodejDatum_${esc(strana)}" value="${esc(dnes)}" max="${esc(dnes)}"${minD ? ' min="' + esc(minD) + '"' : ''}${proc ? ' disabled' : ''}
        title="${esc(titulD)}"></label>
      <button class="primary" ${proc ? 'disabled title="' + esc(proc) + '"' : ''} onclick="prodejUiProdej('${escJs(strana)}')">Prodáno</button>
    </div>
    ${proc ? '' : prodUiNahledHtml(v, strana)}
    ${stopa}</div>`;
}
async function prodejUiProdej(strana) {
  const v = aktivniVarianta(ZAK);
  if (typeof nahledStop === 'function' && nahledStop('zápis prodeje')) return;
  const el = document.getElementById('prodejDatum_' + strana);
  const datum = el && el.value ? el.value : objDnes();
  const proc = prodNelzeProdat(ZAK, v);
  if (proc) { hlaska(proc); return; }
  /* VZ-E4 (#603): u víc zákazníků se prodává zákazníkovi (karta Zákazníci
   * zakázky, potvrzení před → po) — zákazník podle otevřeného. */
  if (typeof vzProdejZKryciho === 'function' && vzProdejZKryciho(v)) return;
  if (!await potvrd('Označit variantu ' + variantaCisloDialog(ZAK, v) + ' jako PRODANOU k ' + prodUiDatumText(datum) + '?\n\n'
    + '– krycí list i hlavička zakázky se definitivně zamknou (odemknout smí jen vedoucí nebo administrátor),\n'
    + '– controlling vezme zakázku jako prodanou k tomuto datu,\n'
    + '– pak se ukáže, co se zapíše do Pipedrive (údaje krycího listu, hodnota dealu, přesun do fáze Vyhrané '
    + 'k podpisu SoD); zapíše se až po vašem potvrzení. Stav dealu (Vyhrané) se mění až po doručení podepsané SoD '
    + 'v Pipedrive.', { nadpis: 'Prodáno' })) return;
  const ja = (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.ja) ? ONLINE_STAV.ja.email : '';
  /* Výjimka z dolní meze (K40-S1): datum před mezí jen vedoucí nebo
   * administrátor s důvodem (zapíše se do historie prodeje). */
  let duvod = '';
  const od = prodDatumOd(v);
  if (od && datum < od && prodUiSmiOdemknout() && !prodDatumProblem(datum, v, undefined, { role: prodUiRole(), duvod: 'xxx' })) {
    const t = await dotaz('Datum prodeje ' + prodUiDatumText(datum) + ' je víc než ' + PROD_PRIJATO_TOLERANCE_DNI
      + ' dní před přijetím odeslané nabídky serverem (běžná mez ' + prodUiDatumText(od) + '). Napište důvod výjimky '
      + '(zapíše se do historie prodeje):', '');
    if (t === null || t === undefined) return;
    duvod = prodVyjimkaText(String(t));
    if (duvod.length < PROD_DUVOD_MIN) { hlaska('Bez důvodu nejde datum prodeje před mezí zapsat.'); return; }
  }
  const lhutyPred = v.data && v.data.kryciProj ? v.data.kryciProj.lhutyProj : undefined;   // D8: návrat při neúspěchu
  const chyba = prodNastav(ZAK, v, datum, { kdo: ja, role: prodUiRole(), duvod });
  if (chyba) { hlaska(chyba); return; }
  /* PR #563: prodaná varianta je vždy řídící — přepne se v TÉMŽE uložení.
   * Neuloží-li se prodej, vrátí se i řídící a stopa hlavičky (zamek.hlavicka). */
  const predRidici = ZAK.varianty.map(x => ({ x, ridici: x.ridici, hl: x.zamek ? x.zamek.hlavicka : undefined }));
  const novaRidici = (typeof prodRidiciSrovnej === 'function') ? prodRidiciSrovnej(ZAK) : '';
  if (novaRidici) ZAK.aktivni = v.id;
  if (typeof onlineZmenaUzivatele === 'function') onlineZmenaUzivatele({});
  const r = await prodUiUloz();
  if (!r.ok) {
    delete v.prodano;
    if (v.data && v.data.kryciProj) {
      if (lhutyPred === undefined) delete v.data.kryciProj.lhutyProj; else v.data.kryciProj.lhutyProj = lhutyPred;
    }
    if (novaRidici) predRidici.forEach(p => {
      p.x.ridici = p.ridici;
      if (p.x.zamek) { if (p.hl === undefined) delete p.x.zamek.hlavicka; else p.x.zamek.hlavicka = p.hl; }
    });
    hlaska(prodNeulozenoText('prodej', r.duvod));
  } else {
    if (novaRidici) {
      const t = 'Prodaná varianta ' + variantaCisloDialog(ZAK, v) + ' je teď řídící.';
      PROD_UI.info = t; PROD_UI.infoZak = ZAK;
      if (typeof progZprava === 'function') progZprava(t);
    }
    /* PV #597: hned po uložení prodeje ukázat tabulku zápisu do Pipedrive k potvrzení. */
    if (prodPdUiMuze() && ZAK.pdDealId) { render(); await prodPdUiNahled(); return; }
  }
  render();
}
/* ULOŽENÍ PRODEJE / ODEMČENÍ (PB #547). Prodáno je povolená akce nad
 * odeslanou (zamčenou) variantou: u zakázky otevřené jen ke čtení se uloží
 * bez dialogu klonu, je-li záznam prodeje jedinou změnou (onlineJenProdej).
 * Nese-li okno jen ke čtení i jiné neuložené změny, prodej se neuloží
 * a hláška řekne proč (zámek čtení je sám neodemyká — zapsalo by se
 * i něco, co obchodník neviděl). Vrací { ok, duvod } se SKUTEČNOU příčinou
 * neúspěchu: odmítnutí serveru / zprávu lišty, ne poslední stavovou zprávu
 * („Otevřeno online: …"). */
async function prodUiUloz() {
  if (typeof zakUlozUI !== 'function') return { ok: true, duvod: '' };
  const online = typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.ja;
  if (online && typeof zamekCteniJe === 'function' && zamekCteniJe()
      && !(typeof onlineJenProdej === 'function' && onlineJenProdej()))
    return { ok: false, duvod: 'zakázka je otevřená jen ke čtení a kromě prodeje nese i jiné neuložené změny '
      + '(nebo ještě nebyla uložena do databáze). Načtěte ji znovu z databáze a stiskněte Prodáno znovu.' };
  if (online) onlineZprava('');
  if (typeof zakUlozeniZprava === 'function') zakUlozeniZprava('');
  let ok;
  try { ok = await zakUlozUI(); }
  catch (e) { return { ok: false, duvod: (typeof onlineChybaText === 'function') ? onlineChybaText(e) : String((e && e.message) || e) }; }
  if (ok !== false) return { ok: true, duvod: '' };
  const kandidati = [
    online && ONLINE_STAV.kolize && typeof onlineKolizeText === 'function' ? onlineKolizeText() : '',
    online && ONLINE_STAV.hlaskaTyp === 'varovani' ? ONLINE_STAV.hlaska : '',
    typeof ZAKULO_STAV !== 'undefined' && ZAKULO_STAV.hlaskaTyp === 'varovani' ? ZAKULO_STAV.hlaska : '',
    typeof ZAKULO_STAV !== 'undefined' && ZAKULO_STAV.uklada ? 'zakázka se právě ukládá — počkejte na dokončení a zkuste to znovu' : ''];
  return { ok: false, duvod: kandidati.find(Boolean) || '' };
}
async function prodejUiOdemkni() {
  const p = prodStav(ZAK);
  if (!p) return;
  if (!prodUiSmiOdemknout()) { hlaska('Odemknout prodej smí vedoucí nebo administrátor.'); return; }
  if (typeof nahledStop === 'function' && nahledStop('odemčení prodeje')) return;
  const duvod = await dotaz('Odemčení prodeje varianty ' + variantaCisloDialog(ZAK, p.v)
    + '.\n\nUveďte důvod (uloží se do historie zakázky):', '');
  if (duvod === null) return;
  const zaloha = JSON.parse(JSON.stringify(p.prodano));
  const chyba = prodOdemkni(ZAK, p.v, duvod);
  if (chyba) { hlaska(chyba); return; }
  if (typeof onlineZmenaUzivatele === 'function') onlineZmenaUzivatele({});
  const r = await prodUiUloz();
  if (!r.ok) {
    p.v.prodano = zaloha; delete ZAK.prodejOdemknout;
    hlaska(prodNeulozenoText('odemceni', r.duvod));
  }
  render();
}
