/* ================= ZÁLOŽKA KALKULACE OCK ================= */

/* PRŮCHOZÍ ŠACHTA (9. 9. 2026, zadání J. V.).
 *
 * Zaškrtnutí odemkne rozpad nástupišť na čelní (A) a zadní (C) stěnu a pole
 * pro počet pater. Celkový počet nástupišť se pak dopočítává z A + C, takže
 * se přestane zadávat ručně — dvě čísla o téže věci by se dřív nebo později
 * rozešla. Počet pater je vlastní údaj, protože u průchozí šachty nepadne
 * na jedno patro jedno nástupiště, ale klidně dvě; výška podlaží se počítá
 * z pater (viz engine.js).
 *
 * Při zaškrtnutí se A ani C nepředvyplňují — J. V. 9. 9. 2026: „v případě
 * zaškrtnutí průchozí šachty na rozpracované zakázce klidně shoď celkový
 * počet nástupišť na nulu". Obchodník je hned vyplní a vidí, že to musí
 * udělat; předvyplnění by naopak vypadalo jako hotová práce. */
function pruchoziPrepni(zap) {
  set('Z.pruchoziSachta', !!zap);
  render();
}

/* Dvě úzká pole vedle sebe: A (čelní stěna) a C (zadní stěna). */
function nastupisteACRadek() {
  if (!Z.pruchoziSachta) return '';
  const pole = (klic, ozn, titulek) => `<span class="ozn" title="${esc(titulek)}">${ozn}</span>`
    + `<input ${CISLO_POLE} step="1" min="0" value="${esc(+Z[klic] || 0)}"`
    + ` title="${esc(titulek)}" onchange="set('Z.${escJs(klic)}', +this.value)">`;
  return `<div class="row"><label>Počet nástupišť</label>
      <span class="par">${pole('nastupisteA', 'A', 'nástupiště na čelní stěně')}${pole('nastupisteC', 'C', 'nástupiště na zadní stěně')}</span>
      <span class="u">ks</span></div>`
    + `<div class="row"><label>Počet pater</label>
        <input ${CISLO_POLE} step="1" min="0" value="${esc(+Z.patra || 0)}"
          title="z počtu pater se počítá výška podlaží; u průchozí šachty nejde odvodit z nástupišť"
          onchange="set('Z.patra', +this.value)"><span class="u">ks</span></div>`
    + (patraVarovani() || '');
}

/* Celkový počet nástupišť. U průchozí šachty je dopočítaný z A + C, takže se
 * ukazuje jen ke čtení — ručně zadaná hodnota by si s tím součtem odporovala
 * a jedna z nich by musela vyhrát potichu. */
function nastupisteRadek() {
  if (!Z.pruchoziSachta) return inp('Z.nastupiste', { l: 'Počet nástupišť', step: 1, u: 'ks' });
  const celkem = (typeof nastupisteCelkem === 'function') ? nastupisteCelkem(Z) : (+Z.nastupiste || 0);
  return `<div class="row"><label>Počet nástupišť</label>
      <input ${CISLO_POLE} value="${esc(celkem)}" readonly
        title="dopočítáno z nástupišť A + C (${+Z.nastupisteA || 0} + ${+Z.nastupisteC || 0})"><span class="u">ks</span></div>`;
}

/* Výška podlaží se počítá jako zdvih / (patra − 1). Pod dvě patra to nedává
 * číslo, se kterým jde počítat, takže se to říká nahlas — jinak by obchodník
 * viděl jen tiše nulové rozměry. */
function patraVarovani() {
  if (!Z.pruchoziSachta) return '';
  const p = +Z.patra || 0;
  if (p >= 2) return '';
  return `<div class="note warn" style="margin:-2px 0 8px">Zadejte počet pater (aspoň 2) — bez něj
    se nedá spočítat výška podlaží a rozměry vycházejí nulové.</div>`;
}

/* HORNÍ HRANICE ZDVIHU (K17-N91, rozhodnutí J. V. 30. 9. 2026: „Nastav
 * maximální zdvih na 99 m."). Zdvih 1 000 000 000 m dal nabídku za
 * 51,6 bil. Kč bez varování. Pole má max (šipky přes hranici nepustí), ale
 * napsané číslo se NEOŘEZÁVÁ — tiché oříznutí by z překlepu udělalo jinou
 * nabídku, než jakou obchodník zadal. Místo toho se u pole řekne nahlas, co
 * je špatně; zábranu hlásí kontrola „rozmery" (kontroly.js). Hranice je
 * jedna konstanta KONTROLY_ZDVIH_MAX_M. */
function zdvihVarovani() {
  const v = +Z.zdvih;
  if (!(v > KONTROLY_ZDVIH_MAX_M)) return '';
  return `<div class="note warn zdvih-nad-max" style="margin:-2px 0 8px">Zdvih je nad nejvyšším povoleným
    zdvihem ${esc(KONTROLY_ZDVIH_MAX_M)} m — nejspíš překlep (zdvih se zadává v metrech). Kontrola před
    nabídkou to hlásí jako zábranu, opravte zadání.</div>`;
}

/* Přepnutí typu šachty dosadí výchozí dimenze profilů (9. 9. 2026, zadání
 * J. V.). Interiérová a exteriérová šachta se liší profily i zasklením, a
 * obchodník je dosud musel po přepnutí přenastavovat ručně — tedy na ně
 * pravidelně zapomínal. Změna se říká nahlas, protože mění cenu; kdo si
 * dimenze upravil po svém, přepíšou se mu, a musí to vědět. */
/* LEŠENÍ – DOKONČENÍ HLAVY ŠACHTY PODLE TYPU (#546, požadavek obchodu
 * 29. 10. 2026). Interiér → exteriér položku odznačí v základní ceně
 * i v nabídce příplatků, exteriér → interiér vrátí výchozí stav interiéru
 * (sloupec Výchozí). Ruční volbu obchodníka (`Z.leseniHlavaRucne`) nemění.
 * Pravidlo je v jádře: zobrazeniLeseniHlavaTyp (zobrazeni.js). */
/* K39-N1 (kolo 39): zakázka uložená před v2.11.3 nemá `leseniHlavaRucne`,
 * i když lešení hlavy obchodník přenastavil. Před změnou typu se proto zjistí
 * (leseniHlavaRucneZjisti), zda stav odpovídá výchozímu stavu PŮVODNÍHO typu;
 * odchylka = ruční volba → příznak se dopíše a pravidlo se nepustí.
 * Vrací text pro hlášku, když pravidlo stav změnilo, jinak ''. */
function leseniHlavaRucneZjisti(typPred) {
  if (Z.leseniHlavaRucne || typeof zobrazeniLeseniHlavaJeVychozi !== 'function') return !!Z.leseniHlavaRucne;
  return !zobrazeniLeseniHlavaJeVychozi((typeof NAST !== 'undefined' && NAST) ? NAST.zobrazeni : null, Z, typPred);
}
function leseniHlavaPodleTypu(rucne) {
  if (typeof zobrazeniLeseniHlavaTyp !== 'function') return '';
  if (rucne) { Z.leseniHlavaRucne = true; return ''; }
  if (!zobrazeniLeseniHlavaTyp((typeof NAST !== 'undefined' && NAST) ? NAST.zobrazeni : null, Z)) return '';
  const zakl = !!(Z.volitelne && Z.volitelne.leseniHlava);
  const nab = !(Array.isArray(Z.priplatkyVynechat) && Z.priplatkyVynechat.includes('leseniHlava'));
  const stav = zakl ? 'zařazeno do základní ceny'
    : nab ? 'mimo základní cenu, nabízeno jako příplatek' : 'mimo základní cenu i nabídku příplatků';
  return 'Lešení pro dokončení hlavy šachty: ' + stav + ' podle typu šachty (mění cenu).';
}

function typSachtyPrepni(typ) {
  const t = (typ === 'interiérová') ? 'interiérová' : 'exteriérová';
  const puvodni = JSON.stringify(Z.profily);
  const typPred = Z.typSachty;
  /* K39-N1: ruční volbu lešení hlavy zjistit ještě nad PŮVODNÍM typem. */
  const lesRucne = (typPred !== t) && typeof leseniHlavaRucneZjisti === 'function'
    && leseniHlavaRucneZjisti(typPred);
  set('Z.typSachty', t);
  /* ZAMČENÁ VARIANTA SE NEMĚNÍ ANI V PROHLÍŽEČI (#555, hlášení J. V.
   * 3. 11. 2026). `set` u odeslané nabídky změnu odmítne a jen NABÍDNE klon
   * (dialog doběhne později) — výchozí profily se ale dosazovaly dál, přímo
   * do zadání odeslané varianty. Klon pak vznikl už ze změněných dat
   * a uložení po tisku klonu server odmítl („změnila by se data uzamčené
   * nabídky"). Totéž u zakázky otevřené jen ke čtení. Když `set` typ
   * nezměnil, nemění se nic dalšího. */
  if (Z.typSachty !== t) return;
  /* #546: lešení hlavy šachty podle typu — jen když `set` typ opravdu změnil
   * (zamčenou variantu nepustí, cena odeslané nabídky se nehne). */
  const zpravy = [];
  if (Z.typSachty === t && typPred !== t) {
    const lesZprava = leseniHlavaPodleTypu(lesRucne);
    if (lesZprava) zpravy.push(lesZprava);
  }
  if (typeof PROFILY_VYCHOZI !== 'undefined' && PROFILY_VYCHOZI[t]) {
    Z.profily = JSON.parse(JSON.stringify(PROFILY_VYCHOZI[t]));
    if (JSON.stringify(Z.profily) !== puvodni)
      zpravy.unshift('Typ šachty „' + t + '": dosazeny výchozí dimenze profilů podle typu. '
        + 'Pokud jste si je upravil, nastavte je znovu.');
  }
  /* progZprava drží jen jednu hlášku — obě změny ceny se řeknou najednou. */
  if (zpravy.length && typeof progZprava === 'function') progZprava(zpravy.join(' '), 'varovani');
  /* DÍRA V AUTOMATU ATYP (nález V36, 14. 9. 2026). `set` výš pustil kontrolu
   * standardu ještě nad STARÝMI profily; nové se dosazují až tady, přímo do
   * zadání, takže o nich automat nevěděl. Kdo přepnul typ šachty ze stavu,
   * v němž byl ATYP zaškrtnutý automatem, měl pak ATYP i přirážku zapnutou
   * u šachty, kterou odznak hlásil jako STANDARD. Kontrola se proto pustí
   * znovu, až jsou profily na místě. */
  if (typeof standardAtypAutomat === 'function') standardAtypAutomat();
  /* K37-N1: vyřazení a přepisy skla boků na název podle nového typu — stejně
   * jako po znovuotevření (importZakazka). Bez toho se vyřazené sklo po
   * přepnutí znovu počítalo a vytištěná nabídka nesla jinou cenu. Čelní sklo
   * (K40-N1) přejmenoval už `set('Z.typSachty')` výš — jen tam je známý název
   * před změnou; tohle volání je idempotentní dorovnání boků. */
  if (typeof skloMigraceAkt === 'function') skloMigraceAkt();
  syncVarianta(); render();
}

function renderInputs() {
  const dims = Object.keys(JEKLY);
  const ext = Z.typSachty === 'exteriérová';
  const profRow = (key, label) => {
    const p = Z.profily[key];
    /* Lemování je jen exteriérová položka — u interiérové šachty se do
     * výpočtu vůbec nedostane (engine: `ext ? mkItem('PROFILY - LEMOVÁNÍ…')`).
     * Místo dimenzí, které nic neovlivní, se proto ukáže pomlčka (9. 9. 2026,
     * zadání J. V.). Dimenze v datech zůstávají platné: nula by v nich byla
     * neplatný klíč do katalogu jeklů a rozbila by výpočet po přepnutí zpět. */
    if (key === 'lemovani' && !ext)
      return `<div class="row"><label>${label}</label>
        <span class="note" style="width:158px;display:inline-block">— (jen exteriérová šachta)</span><span class="u"></span></div>`;
    /* NEZNÁMÝ ROZMĚR NEBO TLOUŠŤKA (#372, nález A2-1). Rozměr mimo katalog
     * jeklů shodil celé vykreslení (`JEKLY[p.dim].kg`). Teď výběr ukáže pravdu:
     * navíc volbu „neznámý rozměr: …" (zvýrazněnou), ostatní volby jsou platné
     * rozměry; po výběru platného dosadí zkontrolujTl platnou tloušťku.
     * Dokument s neznámým profilem zastaví kontrola „profilNeznamy". */
    const j = JEKLY[p.dim];
    const tls = j ? Object.keys(j.kg) : [];
    const tlZnama = tls.includes(String(p.tl));
    const nezn = !j || !tlZnama;
    return `<div class="row"><label>${label}</label>
      <select style="width:86px"${j ? '' : ' class="neg"'} onchange="set('Z.profily.${escJs(key)}.dim', this.value); zkontrolujTl('${escJs(key)}')">${
        j ? '' : `<option selected class="neg" value="${esc(p.dim)}">neznámý rozměr: ${esc(p.dim)}</option>`}${dims.map(d =>
        `<option ${d === p.dim ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select>
      <select style="width:64px"${tlZnama ? '' : ' class="neg"'} onchange="set('Z.profily.${escJs(key)}.tl', +this.value)">${
        tlZnama ? '' : `<option selected class="neg" value="${esc(p.tl)}">neznámá: ${esc(p.tl)}</option>`}${tls.map(t =>
        `<option ${+t === p.tl ? 'selected' : ''} value="${esc(t)}">${esc(t)}</option>`).join('')}</select>${
        nezn ? ' <span class="pill neg" title="Rozměr nebo tloušťka není v katalogu jeklů — vyberte platný. Dokument nevznikne, dokud se to neopraví.">mimo katalog</span>' : ''}</div>`;
  };
  /* ZADÁNÍ ŠACHTY VE ČTYŘECH PEVNÝCH SLOUPCÍCH (9. 9. 2026, zadání J. V.,
   * odsouhlaseno nad vizuálním návrhem).
   *
   * Do 9. 9. se pole sypala za sebou a zalamovala podle šířky okna, takže
   * jejich pořadí záviselo na velikosti obrazovky a obchodník je pokaždé
   * hledal jinde. Teď stojí na svém: 1) šachta jako celek a výšky,
   * 2) půdorys a nástupiště, 3) opláštění a doplňky, 4) dveře a ATYP.
   *
   * Karta má vlastní třídu `zadani-ctyri`, protože `.inputs .card .body`
   * skládá pole vlastním gridem (auto-fill) — bez přebití by vznikl grid
   * v gridu a sloupce by se zúžily tak, že se popisky lámou. */
  const sl = (obsah) => `<div>${obsah}</div>`;
  /* Výsledek jádra jednou pro celé zadání — bubliny u světlíků z něj čtou,
   * čím se světlík vyplní (#375). Spadne-li výpočet, zadání se vykreslí
   * i bez nich. */
  let rAkt = null;
  try { rAkt = vypocetSachtyAkt(); } catch (e) { rAkt = null; }
  /* VS #570 (E2): karta Šachty varianty před zadáním, název šachty a pole
   * Počet variant / Počet kusů v nadpisu. S vypnutou funkcí a jednou šachtou
   * prázdné — zadání se kreslí přesně jako dosud. */
  const vsKarta = typeof vsKartaSachty === 'function' ? vsKartaSachty() : '';
  const vsTitul = typeof vsZadaniTitul === 'function' ? vsZadaniTitul() : '';
  const vsNavic = typeof vsZadaniNavic === 'function' ? vsZadaniNavic() : '';
  document.getElementById('inputs').innerHTML = vsKarta +
    kartaRezim('ock', 'zadani', 'Zadání šachty' + vsTitul,
      `<div class="zadani-ctyri">`
      + sl(
        /* Vlastní obsluha (9. 9. 2026): přepnutí typu dosadí výchozí profily. */
        `<div class="row"><label>Typ šachty</label>
          <select onchange="typSachtyPrepni(this.value)">
            <option ${ext ? 'selected' : ''} value="exteriérová">exteriérová</option>
            <option ${ext ? '' : 'selected'} value="interiérová">interiérová</option>
          </select><span class="u"></span></div>`
        + inp('Z.zdvih', { l: 'Zdvih', u: 'm', max: KONTROLY_ZDVIH_MAX_M })
        + zdvihVarovani()
        + inp('Z.prejezd', { l: 'Horní přejezd', u: 'm' })
        /* Prohlubeň + zkratka „prosklít i prohlubeň" (P2 / K19-N104,
         * 2. 10. 2026). Vlastní obsluha: změna hloubky posune dolní meze
         * stěn, dokud zkratka platí (oplasteniProhlubenSleduj). */
        + `<div class="row"><label>Prohlubeň</label>
            <input ${CISLO_POLE} step="any" value="${esc(Z.prohluben)}"
              title="Opláštění i v prohlubni: zaškrtněte „Opláštit i prohlubeň“ — všechny stěny pak začínají v −prohlubeň (opláštění po stěnách)."
              onchange="prohlubenSet(this.value)"><span class="u">m</span></div>`
        + (oplBez() ? '' : prohlubenSkloRadek())   // BO #837: bez opláštění není co opláštit
        + `<div class="row"><label>Průchozí šachta</label>
            <input type="checkbox" ${Z.pruchoziSachta ? 'checked' : ''}
              onchange="pruchoziPrepni(this.checked)"><span class="u"></span></div>`
        + nastupisteACRadek())
      + sl(
        inp('Z.sirka', { l: 'Vnitřní šířka', u: 'm' })
        + inp('Z.hloubka', { l: 'Vnitřní hloubka', u: 'm' })
        /* Pořadí polí 25. 9. 2026 (zadání J. V. obrázkem): nástupiště na místě
         * typu portálů, pod ně počet sloupků; typ portálů ve 3. sloupci
         * za opláštěním, přechodové plechy ve 4. sloupci za čistým vstupem. */
        + nastupisteRadek()
        + inp('Z.rohoveSloupky', { l: 'Počet sloupků', step: 1, u: 'ks' })
        /* Popisný text pod polem se 10. 9. 2026 přestěhoval do Detailu výpočtu
         * (zadání J. V.); v zadání zůstal jako tooltip, aby nezabíral řádek. */
        + inp('Z.striskaKs', {
          l: 'Stříška nad nástupiště', step: 1, u: 'ks',
          t: 'počet kusů; nula znamená bez stříšky, každý kus násobí cenu i náklad',
        }))
      + sl(
        inp('Z.zaskleni', { type: 'sel', l: 'Způsob zasklení', o: [['na terče', 'na terče'], ['mezi příčníky', 'mezi příčníky (lišty)']] })
        /* OPLÁŠTĚNÍ PO STĚNÁCH (#268, 3. krok). Přepínač stojí tady, mezi
         * zasklením a sloupky, protože to je místo, kde se o plášti rozhoduje.
         * Vlastní stěny jsou ve zvláštní kartě, která se kreslí až po
         * přepnutí — ve standardním režimu o nich obchodník nemá vědět. */
        + `<div class="row"><label>Opláštění</label>
            <select style="width:150px" onchange="oplRezimSet(this.value)" title="${esc(oplasteniNapoveda(Z, oplPoStenach()))}">
              <option value="standard" ${oplVolbaUi() === 'standard' ? 'selected' : ''}>jednotné (standard)</option>
              <option value="poStenach" ${oplVolbaUi() === 'poStenach' ? 'selected' : ''}>po stěnách A–D</option>
              <option value="bez" ${oplVolbaUi() === 'bez' ? 'selected' : ''}>bez opláštění</option>
            </select><span class="u"></span></div>`
        + oplBezPoznamka()
        + inp('Z.typPortalu', { type: 'sel', l: 'Typ portálů', o: [['zapuštěný', 'zapuštěný'], ['předsazený', 'předsazený']] })
        /* CO JE NAD DVEŘMI A VEDLE NICH (N58, N58b, zadání J. V. 24. 9. 2026).
         * Světlík nad dveřmi se přesunul sem (mezi typ portálů a boční světlíky)
         * a je z něj rolovací menu výplně. Hodnota se čte přes
         * nadDvermiVypln(): stará zakázka bez volby ukáže to, co znamenalo
         * její zaškrtávátko (sklo / bez). */
        + `<div class="row"><label>Světlík nad šachetními dveřmi</label>
            <select style="width:150px" onchange="nadDvermiSet(this.value)" title="${esc(svetlikVyplnTitulek('nad', rAkt))}">${svetlikVolbyHtml(nadDvermiVypln(Z))}
            </select><span class="u"></span></div>`
        /* SVĚTLÍKY NA BOCÍCH DVEŘÍ (#375, rozhodnutí J. V. 30. 9. 2026): tytéž
         * volby jako nad dveřmi (dřív počet stran a pod ním „Výplň boků
         * dveří"). Pod volbou počet světlíků, jen když boky nejsou „bez". */
        + `<div class="row"><label>Světlíky na bocích dveří</label>
            <select style="width:150px" onchange="bokyDveriSet(this.value)" title="${esc(svetlikVyplnTitulek('boky', rAkt))}">${svetlikVolbyHtml(bokyVypln(Z))}
            </select><span class="u"></span></div>`
        + bokyKsRadek()
        /* Šířka bočního světlíku (#381): jen Model 2 a ruční počet. */
        + bokySirkaRadek(rAkt))
      + sl(
        inp('Z.roztec', { l: 'Svislá rozteč příčníků', u: 'm' })
        + inp('Z.sirkaRamuMm', { l: 'Šířka rámu dveří', step: 5, u: 'mm' })
        + inp('Z.cistyVstupMm', { l: 'Čistý vstup – šířka', step: 10, u: 'mm' })
        /* MŮSTKY MEZI BUDOVOU A OCK (#163; od 25. 9. 2026 počet kusů, zadání
         * J. V.). 0 = žádný, jiné číslo = kolik jich na šachtě je. Stojí hned
         * pod čistým vstupem, nad přechodovými plechy. Rozměry se ptají, jen
         * když můstky jsou; prázdné pole znamená „nevyplněno", ne nulu. */
        + `<div class="row"><label>Můstky mezi budovou a OCK</label>
            <input ${CISLO_POLE} step="1" min="0" value="${esc(mustkyPocet(Z))}" ${Array.isArray(Z.mustky) && Z.mustky.length > 1 ? 'disabled' : ''}
              title="${Array.isArray(Z.mustky) && Z.mustky.length > 1 ? 'součet skupin z karty Můstky' : 'počet můstků; 0 = šachta nemá žádný; rozměry a provedení v kartě Můstky'}" onchange="mustkySet(this.value)"><span class="u">ks</span></div>`
        /* #560: délka, šířka, provedení, kotvení a sloupy jsou v kartě
         * „Můstky" pod zadáním (mustkyKarta) — zadávají se po skupinách. */
        + inp('Z.prechodovePlechy', { type: 'check', l: 'Přechodové plechy' })

        /* ATYP má vlastní obsluhu (17. 8. večer): zaškrtnutí předvyplní všechny
         * čtyři rezervy a Zámečníka atyp z ceníku; odškrtnutí vrací pole, do
         * kterých nikdo ručně nesáhl — atypové přirážky bez atypu nemají co
         * dělat. Když ceník některou sazbu nemá, dosadí se náhrada z kódu —
         * a `atypNahradyHtml()` to řekne nahlas (#263). */
        + `<div class="row"><label>ATYP (nestandardní zakázka)</label>
            <input type="checkbox" ${Z.atyp ? 'checked' : ''} onchange="atypPrepni(this.checked)"><span class="u">${atypNahradyHtml()}</span></div>`)
      + `</div>` +
      /* SAZBA ATYP UŽ V ZADÁNÍ ŠACHTY NENÍ (9. 9. 2026, zadání J. V.:
       * „přirážku za atyp v zadání šachty skryj a ponech pouze v ceníku“).
       * Cestovala sem 20. 8. 2026 z Nastavení, protože je to parametr TÉTO
       * zakázky, ne aplikace — jenže zadání šachty popisuje stavbu, ne ceny,
       * a dlouhé vysvětlení pod ním kartu jen natahovalo. Sazba zůstává
       * v ceníku varianty (`C.atypPrirazka`, sekce REŽIE), takže se pořád
       * mění u jednotlivé nabídky a starší nabídky se nepřepočítávají;
       * mění ji ten, kdo vidí ceník. */
      '', 'ock-zadani', false, vsNavic) +
    /* Stěny stojí hned za zadáním šachty: navazují na přepínač Opláštění
       o pár polí výš a patří k popisu stavby, ne k cenám. */
    oplasteniKarta() +
    mustkyKarta(rAkt) +
    kartaRezim('ock', 'profily', 'Dimenze profilů',
      profRow('sloupek', 'Sloupek') + profRow('precnikBok', 'Příčníky bok/zadek') + profRow('sloupekPortal', 'Sloupek portálu') +
      profRow('precnikPortal', 'Příčníky portálu') + profRow('spojka', 'Spojka sloupků') + profRow('lemovani', 'Lemování ext. šachty') +
      /* Rezervy se zadávají v PROCENTECH (17. 8. večer): 30 = +30 % k množství
       * profilů/plechů. V datech zůstává desetinný podíl (0,30) — staré
       * zakázky se počítají beze změny, jen zadávání je lidské. */
      inp('Z.rezervaProfilyPct', { type: 'pct', min: 0, l: 'Rezerva profily (atyp)' }) +
      /* Karta je od 19. 8. 2026 ve výchozím stavu SBALENÁ (zadání J. V.):
       * dimenze se mění zřídka a obchodníka při běžné práci jen ruší.
       * Kliknutím na nadpis se karta kdykoli rozbalí. */
      inp('Z.rezervaPlechyPct', { type: 'pct', min: 0, l: 'Rezerva plechy (atyp)' }), 'ock-profily', true) +
    kartaRezim('ock', 'prace', 'Práce a režie',
      inp('Z.montazZakladHod', { min: 0, l: 'Montáž – základ (1 os.)', step: 1, u: 'hod', klic: 'Z.montazZakladHod ← C.vychMontazZakladHod' }) +
      inp('Z.montazAtypHod', { min: 0, l: 'Montáž – atyp navíc', step: 1, u: 'hod', klic: 'Z.montazAtypHod ← C.atypMontazPct' }) +
      inp('Z.projekceZakladHod', { min: 0, l: 'Projekce – základ', step: 1, u: 'hod', klic: 'Z.projekceZakladHod ← C.vychProjekceZakladHod' }) +
      inp('Z.projekceAtypHod', { min: 0, l: 'Projekce – atyp navíc', step: 1, u: 'hod', klic: 'Z.projekceAtypHod ← C.atypProjekcePct' }) +
      inp('Z.oplechOstatniKg', { min: 0, l: 'Oplechování ostatní – materiál', step: 1, u: 'kg', klic: 'Z.oplechOstatniKg ← C.vychOplechOstatniKg' }) +
      inp('Z.oplechOstatniHod', { min: 0, l: 'Oplechování ostatní – práce', step: 1, u: 'hod', klic: 'Z.oplechOstatniHod ← C.vychOplechOstatniHod' }) +
      /* Zámečník atyp je od 17. 8. večer JEDNA částka: pole „množství" zmizelo,
       * v kalkulaci je řádek s množstvím vždy 1 a hodnotou z tohoto pole.
       * Prázdné pole = řádek není (příp. ceníková sazba u starých zakázek
       * s uloženými kusy); zaškrtnutí ATYP předvyplní 50 000 Kč. */
      inp('Z.zamecnikAtypKc', { l: 'Zámečník atyp (prázdné = žádný)', step: 1000, u: 'Kč', klic: 'Z.zamecnikAtypKc ← C.atypZamecnikKc (sazba: C.zamecnikAtypKc)' }) +
      /* NOVÁ KALKULACE (ER, J. V. 24. 11. 2026, kalkNova): engineering je
       * v příplatcích (#757), výstup ze zaměření vždy a statika opláštění podle
       * opláštění (#761) — přepínače tu zůstávají jen u starých kalkulací. */
      /* #899 UIX1: u nové kalkulace řádek „Engineering — v příplatkových
       * položkách“ zmizel (je samostatným řádkem příplatků, #757). */
      (kalkNova(Z) ? ''
        : inp('Z.engineeringKs', { type: 'anone', l: 'Engineering' }) +
          inp('Z.vystupZamereni', { type: 'anone', l: 'Výstup ze zaměření pro zákazníka' }) +
          statikaOplRadek(rAkt)) +
      /* REZERVA (#899 UIX1, J. V. 9. 12. 2026): jedno pole pro základ
       * i příplatky — zápis přes rezervaJednaNastav() plní obě pole dat. */
      rezervaJednaRadek(), 'ock-prace');
}

/* JEDNA REZERVA (#899 UIX1). V datech dál dvě pole (engine, controlling,
 * zámky a otisky je čtou beze změny); obrazovka má jedno, které zapíše obě. */
function rezervaJednaRadek() {
  const val = +(Z.rezervaZakladPct || 0);
  const l = 'REZERVA (základ i příplatky)' + klicChip('Z.rezervaZakladPct');
  /* Uložená zakázka s dvěma různými rezervami (J. V. 9. 12. 2026: ceny se
   * samy nemění) drží obě hodnoty, dokud obchodník pole nepřepíše; řádek to
   * řekne, aby 10 % v poli nezakrylo jinou rezervu příplatků. */
  const prip = +(Z.rezervaPriplatkyPct || 0);
  const t = Math.abs(prip - val) > 1e-9
    ? ` title="Uloženo dříve: rezerva příplatků ${Math.round(prip * 10000) / 100} %. Přepsáním pole platí jedna hodnota pro obojí."` : '';
  const priplPct = String(Math.round(prip * 10000) / 100);
  return `<div class="row"${t}><label>${l}</label><input ${CISLO_POLE} step="1" min="0" value="${Math.round(val * 10000) / 100}" onchange="rezervaJednaNastav((+this.value) / 100)"><span class="u">%${t ? ` · <span class="note">příplatky ${esc(priplPct)} %</span>` : ''}</span></div>`;
}
function rezervaJednaNastav(v) {
  set('Z.rezervaZakladPct', v);
  if (Z.rezervaZakladPct === v) set('Z.rezervaPriplatkyPct', v);
}

/* STATICKÉ POSOUZENÍ OPLÁŠTĚNÍ — Ano / Ne (#667, J. V. 18. 11. 2026).
 * Výchozí stav (klíč v zadání chybí) = Ano u šachty s opláštěním, jinak Ne;
 * volba se uloží do zadání šachty jako true / false. Řádek se ukáže jen
 * s ceníkem, který hodiny statiky opláštění má (jinak by volba nic neměnila). */
function statikaOplRadek(r) {
  const c = (typeof C !== 'undefined' && C) ? C : {};
  if (!((+c.statikaOplHod || 0) > 0)) return '';
  const plocha = r && r.oplasteni ? r.oplasteni.plochaCelkem : 0;
  const tit = 'Řádek STATICKÉ POSOUZENÍ OPLÁŠTĚNÍ v Režii. Výchozí: Ano u šachty s opláštěním. '
    + 'Statiku opláštění nevyžadují všichni dodavatelé výtahů — pak zvolte Ne.';
  /* Revize #667 N4: „výchozí" vrátí volbu řízenou opláštěním (null). */
  return `<div class="row"><label title="${esc(tit)}">Statické posouzení opláštění</label>
    <select class="statika-opl" title="${esc(tit)}" onchange="set('Z.statikaOpl', this.value === '' ? null : this.value === '1')">
      ${statikaOplVolby(Z, plocha).map(o => `<option value="${esc(o.hodnota)}" ${o.vybrano ? 'selected' : ''}>${esc(o.text)}</option>`).join('')}
    </select><span class="u"></span></div>`;
}

/* ---- ceník → zadání pro jednu variantu (1. 9. 2026) ----
 *
 * Zadání J. V.: „hodnoty z ceníku se do atypů a režií nepropisují. Ceník má
 * být zdrojem pravdy." Tohle je ta ruka, která to dělá: srovná pole zadání
 * s ceníkem varianty. Jednoduchá pole umí jádro (zadaniZCeniku v zakazka.js),
 * tady se k nim přidávají HODINY NAVÍC — ty se nepřebírají, ale počítají
 * z podílu v ceníku, a k tomu je potřeba výpočet (hodiny navíc dle konstrukce),
 * který v jádru zakázky není.
 *
 * Nesahá na to, co obchodník přepsal sám (`data.zadaniRucni`), a volá se jen
 * nad rozpracovanou variantou — zamčené a kvitované vynechává volající. */
function cenikDoZadani(v) {
  const d = v && v.data;
  if (!d || typeof zadaniZCeniku !== 'function') return 0;
  let zmen = zadaniZCeniku(d).zmen;
  const z = d.ock && d.ock.zadani, c = d.cenik;
  if (!z || !c || !z.atyp || typeof cenikVychozi !== 'function') return zmen;
  /* SAZBA SE BERE Z CENÍKU V OBOU CESTÁCH (rozhodnutí J. V. 22. 9. 2026,
   * uzavírá #298 / nález N24).
   *
   * Do 22. 9. se tyhle dvě cesty lišily NE vzorcem, ale zdrojem sazby:
   *   · zaškrtnutí ATYP (`atypPrepni`) sáhlo při chybějící sazbě po náhradě
   *     ze sestavení (ATYP_NAHRADA) a hodiny spočítalo,
   *   · přepočet na platný ceník (tahle funkce) dostal `null` a hodiny
   *     nechal, jak byly.
   * Táž zakázka proto vycházela jednou na 5 a jednou na 6 hodin podle toho,
   * kudy se k ATYP došlo. Rozhodnutí J. V.: „sazba by se měla brát vždy
   * z ceníku, ať už se atyp spustí automaticky nebo manuálně. To, že si to
   * pak obchodník přepíše, už je jeho věc."
   *
   * Obě cesty tedy nově čtou touž hodnotu týmž způsobem. Ruční přepis
   * obchodníka zůstává nedotčený — hlídá ho `zadaniRucniJe` o řádek níž —
   * a uzamčené a kvitované varianty se sem vůbec nedostanou
   * (`progSrovnejNedotcene` je vynechává), takže odeslanými nabídkami to
   * nehne. */
  const pm = cenikVychozi(c, 'atypMontazPct', ATYP_NAHRADA.atypMontazPct);
  const pp = cenikVychozi(c, 'atypProjekcePct', ATYP_NAHRADA.atypProjekcePct);
  if (pm != null && !zadaniRucniJe(d, 'montazAtypHod')) {
    let navic = 0;
    try { navic = vypocet(z, c, JEKLY, (d.ock || {}).fixes).montaz.hodinyNavicCelkem || 0; } catch (e) { navic = 0; }
    const nova = Math.round(pm * ((+z.montazZakladHod || 0) + navic));
    if (z.montazAtypHod !== nova) { z.montazAtypHod = nova; zmen++; }
  }
  if (pp != null && !zadaniRucniJe(d, 'projekceAtypHod')) {
    const nova = Math.round(pp * (+z.projekceZakladHod || 0));
    if (z.projekceAtypHod !== nova) { z.projekceAtypHod = nova; zmen++; }
  }
  return zmen;
}

/* SAZBY ATYP, KTERÉ MAJÍ PŘIJÍT Z CENÍKU (nález #263, 17. 9. 2026).
 *
 * Když je ceník nemá vyplněné, dosadí se číslo natvrdo odsud. Do 17. 9. se
 * to dělo POTICHU: obchodník dostal u zámečníka dvojnásobek toho, co má
 * testovací ceník, a neměl jak poznat, že to číslo nikdo nezadal. Je to
 * stejná třída vady jako V38 u skla, kde padlo, že tichá náhrada musí pryč.
 *
 * Náhrada se ale NERUŠÍ. Není odsud vidět, jestli má ostrý ceník těch pět
 * sazeb vyplněných — a kdyby neměl, znamenalo by zrušení náhrady nulové
 * rezervy, tedy tichou změnu ceny opačným směrem. Zvolena proto varianta
 * „dosadit a viditelně označit": hodnota zůstává, jen se o ní ví.
 *
 * Jeden seznam pro předlohu i pro upozornění. Dvě kopie by se rozešly a
 * upozornění by mlčelo přesně o tom, co se dosadilo. */
const ATYP_SAZBY = [
  { klic: 'atypZamecnikKc', nahrada: 50000, popis: 'zámečník atyp' },
  { klic: 'atypRezervaZakladPct', nahrada: 0.30, popis: 'rezerva základ' },
  { klic: 'atypRezervaPriplatkyPct', nahrada: 0.30, popis: 'rezerva příplatky' },
  { klic: 'atypMontazPct', nahrada: 0.30, popis: 'montážní hodiny' },
  { klic: 'atypProjekcePct', nahrada: 0.30, popis: 'projekční hodiny' },
];
const ATYP_NAHRADA = ATYP_SAZBY.reduce((m, s) => { m[s.klic] = s.nahrada; return m; }, {});

/* Ptá se SAMOTNÉHO CENÍKU, ne vlastní kopie pravidla: pošle mu značku, kterou
 * ceníková hodnota nikdy být nemůže, a když ji dostane zpátky, je jasné, že
 * sazba chybí. Kdyby se `cenikVychozi` někdy začal rozhodovat jinak (třeba
 * začal brát i nulu), pozná to tohle samo. */
function atypSazbaChybi(klic) {
  if (typeof cenikVychozi !== 'function') return true;
  const znacka = {};
  return cenikVychozi(typeof C === 'undefined' ? null : C, klic, znacka) === znacka;
}

/* Štítek vedle přepínače ATYP. Ukazuje se jen při zapnutém ATYP — u vypnuté
 * zakázky by to bylo varování před něčím, co se neděje. Netiskne se. */
function atypNahradyHtml() {
  if (typeof Z === 'undefined' || !Z || !Z.atyp) return '';
  const chybi = ATYP_SAZBY.filter(s => atypSazbaChybi(s.klic));
  if (!chybi.length) return '';
  const vse = chybi.length === ATYP_SAZBY.length;
  const titulek = 'V ceníku (sekce ATYP) ' + (vse ? 'nejsou vyplněné tyto sazby' : 'chybí')
    + ': ' + chybi.map(s => s.popis).join(', ')
    + '. Dosadily se náhradní hodnoty ze sestavení aplikace, ne z ceníku — '
    + 'zkontrolujte je, nebo sazby doplňte v Ceníku.';
  return ` <span class="pill warn noprint" title="${esc(titulek)}">`
    + (vse ? 'sazby ATYP nejsou v ceníku' : 'část sazeb ATYP není v ceníku') + '</span>';
}

/* Zaškrtnutí ATYP: předvyplnění rezerv a zámečníka (17. 8. 2026 večer).
 * Stojí MIMO renderInputs — volá se z onchange, musí být globální. */
function atypPrepni(zap, opts) {
  if (typeof zamekStop === 'function' && zamekStop()) return;
  /* Ruční odškrtnutí u nestandardní šachty je rozhodnutí člověka a automat
   * (standardAtypAutomat v common.js) ho musí respektovat — jinak by se
   * zaškrtávátko po každé změně zadání vracelo zpátky. Zapamatuje se
   * v zadání, takže putuje se zakázkou. Zapnutí značku zase maže. */
  if (opts && opts.automat) {
    /* Značka „tohle zaškrtl automat" — jen svoje vlastní zaškrtnutí smí
     * automat později zase vypnout, až potřeba atypu pomine (21. 8. 2026
     * večer, zadání J. V.). Ručního ATYPu se nikdy nedotkne: důvodů k němu
     * je víc než rozměry a ty aplikace nezná. */
    if (zap) Z.atypAutomat = true; else delete Z.atypAutomat;
  } else {
    delete Z.atypAutomat;
    if (zap) delete Z.atypRucneVypnut;
    else Z.atypRucneVypnut = true;
  }
  Z.atyp = !!zap;
  /* ATYP UŽ NIC NEPŘEPISUJE NATVRDO (nálezy C1 a V39, rozhodnutí J. V.
   * 15. 9. 2026: „nic nenulovat, vracet do předchozího stavu").
   *
   * Do 15. 9. přepnutí bezpodmínečně přepsalo sedm polí zadání — a k tomu
   * zrušilo ruční značky, aby si na to nikdo nemohl stěžovat. Obchodník
   * (obchodník, 10. 9.) to popsal přesně: „pokud se ta částka změní, tak by
   * ji to tlačítko ATYP měnit zpět na 25 000 nemělo." Na 2026-OPR-CN-0290 to
   * po několikerém prokliknutí srazilo cenu o 64 000.
   *
   * SAMOTNÉ PRAVIDLO TADY NENÍ — bydlí v `atypHodnoty()` v zakazka.js. Je to
   * kvůli testu: logiku uvnitř UI jde ověřit jen čtením zdrojáku jako textu
   * a takový test pozná změněný TVAR kódu, ne změněné CHOVÁNÍ. První verze
   * sady k tomuhle nálezu proto mlčky prošla i nad mutací „vypnutí zase
   * nuluje". Tady zůstalo jen to, co se bez ceníku a výpočtu spočítat nedá:
   * ceníková předloha. */
  const vData = aktivniVarianta(ZAK).data;
  /* Čím se ATYP předvyplní, bere ceník (31. 8. 2026, zadání J. V.: „do ceníku
   * OCK v sekci atyp přidej ještě možnost editovat atypické položky").
   * Prázdná nebo nulová ceníková položka znamená nenastaveno a platí hodnota
   * ze sestavení — proto ta druhá čísla ve volání. */
  const vych = (klic, zaklad) => (typeof cenikVychozi === 'function')
    ? cenikVychozi(C, klic, zaklad) : zaklad;
  const S = (klic) => vych(klic, ATYP_NAHRADA[klic]);
  let predloha = null;
  if (zap) {
    /* Hodiny navíc při ATYP (zadání 19. 8. 2026): projekce +30 % ze základních
     * hodin; montáž +30 % z CELKOVÝCH hodin potřebných pro montáž (základ +
     * hodiny navíc vypočtené z konstrukce — světlíky, přechody atd.). */
    let navic = 0;
    try { navic = vypocetSachtyAkt().montaz.hodinyNavicCelkem || 0; } catch (e) { navic = 0; }
    predloha = {
      rezervaProfilyPct: 0.30,
      rezervaPlechyPct: 0.30,
      rezervaZakladPct: S('atypRezervaZakladPct'),
      /* #899 UIX1 (J. V. 9. 12. 2026): jedna rezerva — i příplatky ze sazby
       * „ATYP: rezerva“ (dříve C.atypRezervaPriplatkyPct, už se nečte). */
      rezervaPriplatkyPct: S('atypRezervaZakladPct'),
      zamecnikAtypKc: S('atypZamecnikKc'),
      montazAtypHod: Math.round(S('atypMontazPct') * ((+Z.montazZakladHod || 0) + navic)),
      projekceAtypHod: Math.round(S('atypProjekcePct') * (+Z.projekceZakladHod || 0)),
    };
  }
  atypHodnoty(Z, vData, zap, predloha, { automat: !!(opts && opts.automat) });
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}

/* ---- klíč položky (původní název) do onchange handleru bezpečně ----
 * Dřív se apostrof nahrazoval entitou &#39;. To ale nepomůže: prohlížeč
 * entitu rozkóduje ještě před tím, než obsah atributu předá JavaScriptu,
 * takže apostrof v názvu položky rozbil řetězec v handleru. escJs()
 * escapuje nejdřív pro JavaScript a teprve potom pro HTML (viz common.js). */
function keyAttr(s) { return escJs(s); }

/* ---- ruční přepis množství (klíčem je PŮVODNÍ název položky) ---- */
function mnozstviSet(nazev, v) {
  if (typeof zaporneOdmitni === 'function' && zaporneOdmitni(v)) return;   // B111
  if (!Z.mnozstviPrepis) Z.mnozstviPrepis = {};
  if (v === '' || v == null) delete Z.mnozstviPrepis[nazev]; else Z.mnozstviPrepis[nazev] = +v;
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}
/* ---- přejmenování položky ---- */
function nazevSet(orig, v) {
  if (!Z.nazvyPrepis) Z.nazvyPrepis = {};
  const nv = (v || '').trim();
  if (!nv || nv === orig) delete Z.nazvyPrepis[orig]; else Z.nazvyPrepis[orig] = nv;
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}
function nazevReset(orig) { if (Z.nazvyPrepis) delete Z.nazvyPrepis[orig]; render(); }
/* Dodatkový text k ceníkové položce (#267, 18. 9. 2026). Píše se do CENÍKU
 * varianty, ne do zadání — proto `C`, a ne `Z`. Zámek varianty se hlídá
 * stejně jako u ostatních zápisů; bez něj by šlo do uzamčené odeslané
 * nabídky dopsat větu, kterou zákazník nikdy neviděl.
 *
 * DVĚ ÚROVNĚ OD 22. 9. 2026 (zadání J. V.):
 *   • ZAKÁZKA — píše každý, platí jen pro tuhle nabídku (`C.popisy`);
 *   • APLIKACE — píše jen administrátor, platí pro všechny budoucí zakázky
 *     (`/api/popisy`, vlévá se do `DEFAULT_CENIK.popisy` při přihlášení).
 *
 * Administrátorův zápis jde do obou: v otevřené zakázce se text projeví
 * hned a zároveň se uloží jako nový výchozí. Ostatním se ukládá jen do
 * zakázky, takže výchozí text nikdo nepřepíše nedopatřením. Do 22. 9. pole
 * viděl jen administrátor a text nepřežil ani zavření zakázky, pokud
 * nezveřejnil celý ceník. */
function popisSet(cesta, v) {
  if (typeof zamekStop === 'function' && zamekStop()) return;
  if (typeof cenikPopisNastav !== 'function') return;
  cenikPopisNastav(C, cesta, v);
  /* Smazaný text, ke kterému existuje společný text aplikace, se zapíše jako
   * prázdný řetězec — vědomé „tady text nechci". Bez toho by ho doplnění
   * společných textů (`popisyDoplnChybejici`, 25. 9. 2026) při dalším
   * otevření zakázky vrátilo. Administrátor tím zároveň společný text maže
   * (onlinePopisUloz níž), takže u něj značka nezůstává. */
  const prazdny = String(v == null ? '' : v).trim() === '';
  const admin = typeof jeAdmin === 'function' && jeAdmin();
  if (prazdny && !admin && typeof DEFAULT_CENIK !== 'undefined' && DEFAULT_CENIK.popisy
    && typeof DEFAULT_CENIK.popisy[cesta] === 'string' && DEFAULT_CENIK.popisy[cesta].trim()) {
    if (!C.popisy) C.popisy = {};
    C.popisy[cesta] = '';
  }
  /* Jazykové varianty (#379, K18-N96) patří ke konkrétnímu znění: nový
   * text = staré překlady pryč, návrat na společný text = společné překlady.
   * Administrátorův text se právě stává společným, proto se srovnává s ním. */
  if (typeof popisJazykySrovnej === 'function' && typeof DEFAULT_CENIK !== 'undefined') {
    const t = String(v == null ? '' : v).trim();
    const spol = admin ? Object.assign({}, DEFAULT_CENIK.popisy || {}, { [cesta]: t }) : (DEFAULT_CENIK.popisy || {});
    const spolJ = (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.popisy && ONLINE_STAV.popisy.jazyky)
      || DEFAULT_CENIK.popisyJazyky || null;
    popisJazykySrovnej(C, cesta, spol, spolJ);
  }
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  if (admin && typeof onlinePopisUloz === 'function') {
    /* Viditelné potvrzení (D6, J. V. 19. 11. 2026): text se ukládá do
     * číselníku po opuštění pole a dosud o tom nic neříkalo. Ukáže se, až
     * server zápis potvrdí; chybu hlásí onlinePopisUloz sám. */
    const sl = onlinePopisUloz(cesta, v);
    if (sl && typeof sl.then === 'function') sl.then(ok => { if (ok) popisUlozenoUkaz(cesta); });
  }
  render();
}

/* Krátké „uloženo pro všechny nové zakázky" u pole (D6). Stav se drží
 * i přes překreslení (`popisRadekHtml` ho čte), po čtyřech vteřinách se
 * text z pole tiše odebere — bez překreslení, aby nevypadl kurzor. */
let POPIS_ULOZENO = { klic: null, doKdy: 0 };
const POPIS_ULOZENO_TEXT = 'uloženo pro všechny nové zakázky';
function popisUlozenoUkaz(klic) {
  POPIS_ULOZENO = { klic: String(klic), doKdy: Date.now() + 4000 };
  const nastav = (txt) => {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('[data-popis-stav]').forEach(el => {
      if (el.getAttribute('data-popis-stav') === String(klic)) el.textContent = txt;
    });
  };
  nastav(POPIS_ULOZENO_TEXT);
  setTimeout(() => {
    if (POPIS_ULOZENO.klic === String(klic) && Date.now() >= POPIS_ULOZENO.doKdy) {
      POPIS_ULOZENO = { klic: null, doKdy: 0 };
      nastav('');
    }
  }, 4100);
}

/* NÁVRH TEXTU DO ČÍSELNÍKU (D6, minimální varianta). Obchodník svým textem
 * mění jen tuhle zakázku; „navrhnout do číselníku" text označí v zakázce
 * jako návrh (`varianta.popisyNavrhy`). Administrátor ho uvidí v Ceník →
 * číselník dodatkových textů po „Najít texty v uložených zakázkách" se
 * štítkem „návrh" a převezme ho tlačítkem „převzít". Nic se tím nemění na
 * ceně ani na ukládání textu; zámek varianty stojí před funkcí. */
function popisNavrhni(klic) {
  if (typeof zamekStop === 'function' && zamekStop()) return;
  const v = aktivniVarianta(ZAK);
  if (!v) return;
  const t = String((typeof cenikPopis === 'function') ? cenikPopis(C, klic) : '').trim();
  if (!t) return;
  if (!v.popisyNavrhy || typeof v.popisyNavrhy !== 'object' || Array.isArray(v.popisyNavrhy)) v.popisyNavrhy = {};
  v.popisyNavrhy[String(klic)] = t;
  v.upraveno = new Date().toISOString();
  render();
}
function popisNavrzeno(klic, t) {
  const v = (typeof ZAK !== 'undefined' && ZAK) ? aktivniVarianta(ZAK) : null;
  const n = v && v.popisyNavrhy && typeof v.popisyNavrhy === 'object' ? v.popisyNavrhy[String(klic)] : null;
  return typeof n === 'string' && n === t;
}
/* Řádek s dodatkovým textem pod položkou. Jeden pro příplatky i pro
 * volitelné — dvě kopie by se rozešly v popisku i v tom, kdo pole vidí.
 *
 * Pole vidí KAŽDÝ (zadání J. V. 22. 9. 2026: „ostatní uživatelé je mohou
 * v případě potřeby upravovat"). Vlastní položka zakázky ceníkovou položku
 * nemá, ke které by se text vázal, a v příští nabídce stejně nevznikne.
 * Samotné pole se netiskne: je zadávací, ne obsah kalkulace. */
function popisRadekHtml(r, cols) {
  if (!r || r.vlastni || !r.cenaPath) return '';
  /* Klíčem je PŮVODNÍ NÁZEV položky, ne ceníková cesta — dvě různé položky
   * můžou sdílet tutéž sazbu (madla boční × zadní) a v nabídce jsou to dva
   * různé výrobky. Podrobně u `popisZCeniku` v engine.js. */
  const klic = r.origNazev || r.nazev;
  const t = (typeof cenikPopis === 'function') ? cenikPopis(C, klic) : '';
  const admin = (typeof jeAdmin === 'function') && jeAdmin();
  const naped = admin
    ? 'Tiskne se v nabídce pod názvem položky místo množství. Jako administrátor ho ukládáte '
      + 'pro celou aplikaci — předvyplní se i v nabídkách ostatních.'
    : 'Tiskne se v nabídce pod názvem položky místo množství. Změna platí jen pro tuhle '
      + 'zakázku; výchozí text pro celou aplikaci zadává administrátor.';
  /* D6 (19. 11. 2026): komu text patří, je vidět u pole, ne jen v bublině.
   * Administrátor po uložení dostane „uloženo pro všechny nové zakázky",
   * obchodník trvalou poznámku „jen pro tuto zakázku" a — liší-li se jeho
   * text od číselníku a je přihlášený — tlačítko „navrhnout do číselníku". */
  let pata;
  if (admin) {
    const ted = POPIS_ULOZENO.klic === String(klic) && Date.now() < POPIS_ULOZENO.doKdy;
    pata = `<span class="note popis-stav" data-popis-stav="${esc(klic)}" style="margin:0;color:#15803d">${
      ted ? esc(POPIS_ULOZENO_TEXT) : ''}</span>`;
  } else {
    const spol = (typeof cenikPopisySpolecne === 'function') ? (cenikPopisySpolecne()[klic] || '') : '';
    const online = typeof ONLINE_STAV !== 'undefined' && !!ONLINE_STAV.ja;
    const navrh = !t || t === spol || !online ? ''
      : (popisNavrzeno(klic, t)
        ? ' · <span class="popis-navrzeno">navrženo do číselníku — administrátor ho uvidí po uložení zakázky</span>'
        : ` <button class="mini noprint popis-navrhnout" onclick="popisNavrhni('${keyAttr(klic)}')"
            title="Text zůstane v téhle zakázce a administrátor ho uvidí v Ceník → číselník dodatkových textů jako návrh pro všechny nové zakázky.">navrhnout do číselníku</button>`);
    pata = `<span class="note popis-jen-zakazka" style="margin:0">jen pro tuto zakázku${navrh}</span>`;
  }
  return `<tr class="noprint"><td colspan="${cols}" style="padding-top:0">
    <input type="text" style="width:100%" value="${esc(t)}" maxlength="${POPISY_MAX_TEXT}"
      placeholder="dodatkový text do cenové nabídky (nepovinné)"
      title="${esc(naped)}"
      onchange="popisSet('${keyAttr(klic)}', this.value)">${pata}${popisJazykyStitek(klic, t)}</td></tr>`;
}
/* Které překlady text v téhle zakázce má (#379, K18-N96) — aby obchodník
 * věděl, že do cizí nabídky nepůjde česká věta. Vyplňují se v číselníku
 * dodatkových textů (Ceník nákladů OCK), ne tady. */
function popisJazykyStitek(klic, t) {
  if (!t || typeof cenikPopisJazyk !== 'function') return '';
  const jazyky = (typeof POPISY_JAZYKY !== 'undefined') ? POPISY_JAZYKY : ['en', 'de', 'fr'];
  const ma = jazyky.filter(l => cenikPopisJazyk(C, klic, l));
  /* Bez překladu se nic nepíše: většina nabídek je česká a trvalá věta pod
   * každým textem by se přestala číst. Cizí nabídku pohlídá „dodatekCesky". */
  if (!ma.length) return '';
  return `<div class="note popis-jazyky-stitek" style="margin:1px 0 0">Překlad do nabídky: ${esc(ma.map(l => l.toUpperCase()).join(', '))}${
    ma.length < jazyky.length ? ' (ostatní jazyky ponesou český text)' : ''}</div>`;
}
function popisRadekVol(r, cols) {
  return popisRadekHtml(r, cols);
}
/* ---- ruční přepis jedn. ceny u položek bez ceníkové vazby ---- */
function cenaSet(orig, v) {
  if (typeof zaporneOdmitni === 'function' && zaporneOdmitni(v)) return;   // B111
  if (!Z.cenyPrepis) Z.cenyPrepis = {};
  if (v === '' || v == null) delete Z.cenyPrepis[orig]; else Z.cenyPrepis[orig] = +v;
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}

/* ================= OPLÁŠTĚNÍ PO STĚNÁCH (#268, 3. krok, 21. 9. 2026) =======
 *
 * Výpočet, typy i kontrola standardu přišly ve dvou dávkách 18. 9. 2026
 * (plocha rozpojená na stěny A–D beze změny výsledku, pak pásy a sazby).
 * Chyběla obrazovka — režim se zapínal jedině ruční úpravou JSON, takže ho
 * obchodník neměl jak použít. Tohle je ta obrazovka.
 *
 * DATOVÝ TVAR (rozhodnutí z návrhu, dodatek 3): stěna nese JEDNU dolní mez
 * a SEZNAM PÁSŮ se stropem, ne dvě nezávislé dvojice od–do.
 *
 *   B: { odM: -1.2, pasy: [ {typ, doM: 2.2}, {typ, doM: null} ] }
 *
 * Pás začíná tam, kde skončil předchozí; poslední má `doM: null` = až
 * nahoru. Překryv ani mezera nejdou zapsat — není je z čeho složit. Mezera
 * se zadává jako pás typu „bez — dodá stavba", aby v zadání zůstalo vidět,
 * že se na to myslelo.
 *
 * Záporná dolní mez sahá do prohlubně; tam výpočet bere skutečnou šířku
 * stěny, protože nad ní není z čeho brát podíl.
 *
 * SEKCE JE SKRYTÁ, DOKUD SE REŽIM NEZAPNE (návrh, oddíl B): ve standardním
 * režimu obchodník o čtyřech stěnách vůbec neví. */

/* Popisky stěn pro obrazovku. Pořadí a klíče drží jádro (OPLASTENI_STENY),
 * tady je jen to, co se o nich píše člověku. */
const OPL_STENY_POPIS = { A: 'čelní stěna (dveře a světlíky)', B: 'boční stěna',
                          C: 'zadní stěna', D: 'boční stěna' };
const OPL_STENY = (typeof OPLASTENI_STENY !== 'undefined' ? OPLASTENI_STENY : ['A', 'B', 'C', 'D'])
  .map(k => ({ k, popis: OPL_STENY_POPIS[k] || '' }));

/* ZAMČENÁ VARIANTA SE JEN ČTE (N41d z revize v22.9.9, ověřeno 24. 9. 2026).
 * oplZadani() a oplStena() doplňovaly chybějící opláštění, stěny a pásy
 * PŘÍMO do zadání — a volá je vykreslení obrazovky. U zamčené (odeslané)
 * varianty tak pouhé otevření přepsalo data dokladu. U zamčené varianty
 * se proto výchozí podoba jen spočítá a vrátí jako kopie; zapisuje se
 * výhradně do varianty, kterou jde upravovat. */
function oplJenCist() {
  const v = (typeof aktivniVarianta === 'function' && typeof ZAK !== 'undefined') ? aktivniVarianta(ZAK) : null;
  return !!(v && typeof variantaEditovatelna === 'function' && !variantaEditovatelna(v));
}
function oplZadani() {
  if (!Z.oplasteni || typeof Z.oplasteni !== 'object') {
    const vych = { rezim: 'standard', steny: null };
    if (oplJenCist()) return vych;
    Z.oplasteni = vych;
  }
  return Z.oplasteni;
}
function oplPoStenach() { return oplZadani().rezim === 'poStenach'; }
/* BO #837 (J. V. 30. 11. 2026): šachta bez opláštění = po stěnách, vše „bez",
 * světlíky „bez" + příznak jen pro rozhraní (oplasteniBezPlati v jádře).
 * Karta stěn se nekreslí, světlíky jsou vždy „bez". Cenu příznak nemění. */
function oplBez() { return typeof oplasteniBezPlati === 'function' && oplasteniBezPlati(Z); }
function oplVolbaUi() {
  if (typeof oplasteniVolba === 'function') return oplasteniVolba(Z);
  return oplPoStenach() ? 'poStenach' : 'standard';
}
const OPL_BEZ_NAPOVEDA = 'Šachta bez opláštění: stěny A–D i světlíky u dveří jsou bez opláštění. '
  + 'Původní rozdělení stěn a volby světlíků se při přepnutí zpět vrátí.';
const OPL_BEZ_SVETLIKY_HLASKA = 'Šachta bez opláštění má světlíky u dveří vždy „bez". '
  + 'Světlík zvolíte po přepnutí Opláštění na „po stěnách A–D".';
/* Upozornění pod volbou (Q4, Fable B6/Z6): stará kalkulace (bez kalkVerze 2)
 * nechává v ceně plastové kotvy, cestovné a čištění — K58-I2 platí jen pro
 * novou kalkulaci. Cena se tu nemění, jen se to řekne. */
function oplBezPoznamka() {
  if (!oplBez()) return '';
  const stara = typeof kalkNova === 'function' && !kalkNova(Z);
  return `<div class="note noprint" style="margin:2px 0 6px">${esc(OPL_BEZ_NAPOVEDA)}`
    + (stara ? `<br><b>Stará kalkulace:</b> plastové kotvy, cestovné a čištění opláštění zůstávají v ceně `
      + `(bez nich počítá jen nová kalkulace).` : '') + `</div>`;
}

/* Stěna vždy existuje a vždy má aspoň jeden pás — obrazovka se tak nemusí
 * ptát na prázdno na deseti místech. Výchozí typ bere `oplasteniVychoziTyp`
 * z jádra, takže sedí na to, co by na stěně bylo ve standardním režimu. */
function oplStena(k) {
  const o = oplZadani();
  const jenCist = oplJenCist();
  const ulozena = o.steny && typeof o.steny === 'object' && o.steny[k] && typeof o.steny[k] === 'object'
    ? o.steny[k] : null;
  /* U zamčené varianty chybějící nebo prázdnou stěnu jen dopočítat. */
  if (jenCist && !(ulozena && Array.isArray(ulozena.pasy) && ulozena.pasy.length)) {
    const vych = (typeof oplasteniStenyVychozi === 'function')
      ? oplasteniStenyVychozi(Z, aktivniVarianta(ZAK).data.cenik)[k]
      : { odM: 0, pasy: [{ typ: 'bez', doM: null }] };
    return { odM: ulozena && ulozena.odM != null ? ulozena.odM : (vych.odM != null ? vych.odM : 0),
             pasy: JSON.parse(JSON.stringify(vych.pasy)) };
  }
  if (!o.steny || typeof o.steny !== 'object') o.steny = {};
  if (!o.steny[k] || typeof o.steny[k] !== 'object') o.steny[k] = { odM: 0, pasy: [] };
  const st = o.steny[k];
  if (!Array.isArray(st.pasy) || !st.pasy.length) {
    /* Výchozí podobu stěny skládá JÁDRO (`oplasteniStenyVychozi`), ne tahle
     * obrazovka — jedině tak platí slib dávky #268, že zapnutí režimu beze
     * změny zadání nehne cenou. Viz komentář u té funkce. */
    const vych = (typeof oplasteniStenyVychozi === 'function')
      ? oplasteniStenyVychozi(Z, aktivniVarianta(ZAK).data.cenik)[k]
      : { odM: 0, pasy: [{ typ: 'bez', doM: null }] };
    st.pasy = vych.pasy;
    if (st.odM == null) st.odM = vych.odM;
  }
  if (st.odM == null) st.odM = 0;
  return st;
}

/* „Po celé výšce" = jediný pás až nahoru. Není to zvláštní příznak
 * v datech: kdyby byl, musel by se držet v souladu s pásy a dřív nebo
 * později by se rozešel. Odvozuje se z nich.
 *
 * ZAČÁTEK OPLÁŠTĚNÍ NEROZHODUJE (D1, rozhodnutí J. V. 19. 11. 2026). Do té
 * doby platilo „dolní mez 0 a jediný pás" — „Opláštit i prohlubeň" posunul
 * začátek na −hloubku prohlubně a políčko zmizelo, ruční zaškrtnutí zase
 * vrátilo začátek na 0 a opláštění prohlubně tím zrušilo. Stěna z jednoho
 * materiálu je „po celé výšce" i tehdy, když sahá do prohlubně. */
function oplCelaVyska(k) {
  const st = oplStena(k);
  return st.pasy.length === 1 && st.pasy[0].doM == null;
}

function oplZmeneno() {
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  /* Automat ATYP pouští `set()`; tady se na něj musí sáhnout zvlášť, protože
   * zapisujeme mimo něj. Samotný režim po stěnách ani materiál stěny atyp
   * od 30. 9. 2026 nedělají (rozhodnutí J. V., viz standard_ock.js), stěny
   * ale mění plochu skel, a tím i příplatky, které kontrola standardu čte
   * (jednotypovost zasklení). A přepnutí musí umět vypnout ATYP, který
   * automat zaškrtl dřív — i ten podle pravidla platného do 30. 9. */
  if (typeof standardAtypAutomat === 'function') standardAtypAutomat();
  render();
}

/* Volby výplně nad dveřmi a vedle nich (N58, N58b). Hodnoty jsou z jádra
 * (NAD_DVERMI_VOLBY), popisky podle zadání J. V. Od #375 (30. 9. 2026) mají
 * světlíky na bocích dveří TYTÉŽ volby — dřívější „Výplň boků dveří" bez
 * volby „bez" zanikla. */
const NAD_DVERMI_POPISY = [['bez', 'bez'], ['sklo', 'sklo'], ['plech', 'plech'],
                           ['material', 'materiál opláštění']];
/* „Zajistí stavba" se nenabízí (#560, rozhodnutí J. V. 4. 11. 2026: stavba
 * dozdí prostor světlíku = „bez"). Rozpracovaná varianta se po otevření
 * převede na „bez"; volbu tak nese už jen ODESLANÁ nabídka (jen ke čtení).
 * Aby výběr u ní neukazoval „bez", které neplatí pro její cenu, dostane
 * zrušenou volbu jako vypnutou položku — vybrat ji znovu nejde. */
function svetlikVolbyHtml(akt) {
  /* BO #837: šachta bez opláštění má světlíky vždy „bez" (Q1, J. V. 30. 11. 2026). */
  if (typeof oplBez === 'function' && oplBez()) return `<option value="bez" selected title="${esc(OPL_BEZ_SVETLIKY_HLASKA)}">${esc('bez')}</option>`;
  const volby = NAD_DVERMI_POPISY.map(([v, t]) =>
    `<option value="${v}" ${akt === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
  return akt === 'stavba'
    ? volby + `<option value="stavba" selected disabled>${esc('zajistí stavba (zrušená volba)')}</option>` : volby;
}

/* Bublina u volby světlíků (#375): co volby znamenají a čím se světlík TEĎ
 * vyplní. Materiál se bere z výsledku jádra (`vypocetAkt`, u odeslané
 * nabídky zmrazený otisk), ne z vlastního přepočtu obrazovky — jinak by
 * bublina při první změně pravidel tvrdila něco jiného, než z čeho je cena.
 * Otisk z doby před #375 materiál nenese; pak zůstane jen vysvětlení. */
function svetlikVyplnTitulek(kde, r) {
  const zaklad = 'sklo = sklo stěny s dveřmi a její zasklení; materiál opláštění = materiál stěn B, C, D '
    + '(liší-li se, převažující podle plochy)';
  const m = r && r.zaskleni && r.zaskleni.vypln && r.zaskleni.vypln.material
    && r.zaskleni.vypln.material[kde] && r.zaskleni.vypln.material[kde].A;
  if (!m) return zaklad;
  const co = (m.druh === 'sklo' || m.druh === 'deska') ? oplTypNazev(m.typ, m.nazev)
    : (m.druh === 'bez' && m.typ === 'bez' ? 'nic — stěny B, C, D jsou „bez opláštění", světlík se počítá jako „bez" (#560)'
      : ({ plech: 'plech', stavba: 'zajistí stavba (výplň 0 Kč)', bez: 'nic' })[m.druh] || '');
  return zaklad + (co ? '. Teď: ' + co : '');
}

/* Počet světlíků na bocích dveří (#375). Prázdno = automaticky počet
 * nástupišť × 2 (jde se změnou nástupišť); číslo = ruční přepis, který
 * obrazovka označí a ↺ ho vrátí na výpočet — stejně jako přepis množství
 * v kalkulaci. Víc než dva na dveře se uloží, jen na to upozorní kontrola. */
function bokyKsRadek() {
  if (bokyVypln(Z) === 'bez') return '';
  const auto = bokyPocetAuto(Z), n = bokyPocet(Z), rucne = bokyPocetRucne(Z);
  return `<div class="row"><label>Celkem světlíků na bocích dveří${rucne
      ? ' <span class="pill mut" title="zadáno ručně — výpočet by dal ' + esc(auto) + '">ručně</span>' : ''}</label>
      <span class="par"><input ${CISLO_POLE} step="1" min="0" value="${esc(n)}"
        title="${esc(rucne ? 'zadáno ručně; výpočet: počet nástupišť × 2 = ' + auto
          : 'počet nástupišť × 2 — přepište, když jich je jinak')}"
        onchange="bokyKsSet(this.value)">${rucne
        ? `<button class="mini noprint" title="${esc('vrátit výpočet: počet nástupišť × 2 = ' + auto)}" onclick="bokyKsZpet()">↺</button>` : ''}</span>
      <span class="u">ks</span></div>`;
}

/* Zápisy do boků (#375). Starší zakázka (počet stran) se nejdřív převede na
 * nový tvar — jinak by nová volba bez uloženého počtu spadla na automatiku
 * a jedna strana by se potichu zdvojila. Převod mění jen tvar dat, ne cenu.
 * Funkce jsou v ZAMEK_CHRANENE: převod i zápis projdou jen u varianty, do
 * které se smí psát (zámek, náhled). */
function bokyDveriSet(v) {
  if (NAD_DVERMI_NABIDKA.indexOf(v) < 0) return;   // #560: „stavba" už nevzniká
  if (typeof oplBez === 'function' && oplBez() && v !== 'bez') { hlaska(OPL_BEZ_SVETLIKY_HLASKA); render(); return; }   // BO #837
  if (typeof svetlikyBokyMigrace === 'function') svetlikyBokyMigrace(Z);
  set('Z.bokyDveri', v);
}
function bokyKsSet(v) {
  if (typeof svetlikyBokyMigrace === 'function') svetlikyBokyMigrace(Z);
  const s = String(v == null ? '' : v).trim().replace(',', '.');
  /* Prázdné pole = automatika; záporné číslo = 0 (jako u můstků). */
  set('Z.svetlikyBokyKs', s === '' ? '' : Math.max(0, Math.floor(+s || 0)));
}
function bokyKsZpet() {
  if (typeof svetlikyBokyMigrace === 'function') svetlikyBokyMigrace(Z);
  /* ↺ u počtu vrací automatiku celou — ruční šířka bočního světlíku (#381)
   * patří k ručnímu počtu, takže se zahodí taky (zapisuje se před set(),
   * aby obojí prošlo jedním překreslením; zámek hlídá obal funkce). */
  if (Z.svetlikyBokySirkaMm !== undefined && Z.svetlikyBokySirkaMm !== '') Z.svetlikyBokySirkaMm = '';
  set('Z.svetlikyBokyKs', '');
}

/* ŠÍŘKA BOČNÍHO SVĚTLÍKU (#381, rozhodnutí J. V. 1. 10. 2026: „s návrhem
 * šířky bočního světlíku souhlasím, zapracuj ho pro model 2 (modelu 1 nic
 * neměň)").
 *
 * Řádek stojí hned pod počtem a ukáže se JEN v Modelu 2, u výplně jiné než
 * „bez", při RUČNÍM počtu a aspoň jednom světlíku (otázka 1 návrhu).
 * Hodnota = ruční šířka, nebo předpočítaná zaokrouhlená na mm — ta, při
 * které vyjde plocha jako dřív (jeden světlík u dveří = celá mezera, dva =
 * polovina, smíšené = průměr). Ruční šířka nese štítek „ručně" a ↺.
 * Všechna čísla bere z výsledku jádra (`vypocetAkt`, u odeslané nabídky
 * zmrazený otisk) — nápověda tak nemůže tvrdit nic jiného než cena; věty
 * o nálezu jsou tytéž jako v kontrole před nabídkou (kontrolyBokySirka). */
function bokySirkaDvere(n) { return n + (n >= 1 && n <= 4 ? ' dveře' : ' dveří'); }
function bokySirkaRadek(r) {
  if (typeof OCK === 'undefined' || !OCK || !OCK.fixes) return '';
  if (bokyVypln(Z) === 'bez' || !bokyPocetRucne(Z)) return '';
  const n = bokyPocet(Z);
  if (!(n > 0)) return '';
  const v = (r && r.zaskleni && r.zaskleni.vypln) || null;
  /* Otisk z doby před #381 předpočítanou šířku nenese — plocha v něm je
   * právě ta podle rozložení, takže se z ní dopočítá. */
  const pred = v ? (v.sirkaPredpocitana != null ? +v.sirkaPredpocitana : (+v.bokyKs > 0 ? +v.bokyM2 / (2.2 * +v.bokyKs) : NaN)) : NaN;
  const predMm = isFinite(pred) ? Math.round(pred * 1000) : null;
  const rucniMm = bokySirkaRucniMm(Z);
  const rucne = rucniMm != null;
  const hodnota = rucne ? rucniMm : (predMm != null ? predMm : '');
  const mezMm = v && isFinite(+v.mezera) ? Math.round(+v.mezera * 1000) : null;
  let napoveda = '';
  /* Šířka SKLA přes sloupky (#442, rozhodnutí J. V. 20. 10. 2026): výpočet
   * beze změny, popisek říká, že tabule přesahuje sloupky — světlo vedle
   * dveří je užší (postřeh obchodníka 19. 10.). */
  if (rucne) napoveda = 'zadáno ručně' + (predMm != null ? '; předpočítaná šířka skla přes sloupky ' + predMm + ' mm' : '');
  else if (v && mezMm != null) {
    const dva = +v.dvereDva || 0, jeden = +v.dvereJeden || 0, bez = +v.dvereBez || 0;
    const slozeni = [];
    if (dva) slozeni.push(bokySirkaDvere(dva) + ' se dvěma (po ' + Math.round(+v.mezera * 500) + ' mm)');
    if (jeden) slozeni.push(bokySirkaDvere(jeden) + ' s jedním (' + mezMm + ' mm)');
    if (bez) slozeni.push(bokySirkaDvere(bez) + ' bez světlíku');
    napoveda = 'šířka skla přes sloupky, předpočítaná z mezery vedle dveří ' + mezMm + ' mm: ' + slozeni.join(', ') + (dva && jeden ? ' → průměr' : '');
  }
  const k = (typeof kontrolyBokySirka === 'function') ? kontrolyBokySirka(r) : { zabrana: [], upozorneni: [] };
  const titulPred = predMm != null ? 'předpočítaná šířka skla přes sloupky ' + predMm + ' mm' : 'předpočítaná šířka skla přes sloupky';
  return `<div class="row boky-sirka"><label>Šířka skla bočního světlíku (přes sloupky)${rucne
      ? ' <span class="pill mut" title="' + esc('zadáno ručně; ' + titulPred) + '">ručně</span>' : ''}</label>
      <span class="par"><input ${CISLO_POLE} step="1" min="0" value="${esc(hodnota)}"
        title="${esc(rucne ? 'zadáno ručně; ' + titulPred
          : 'šířka skla jednoho bočního světlíku přes sloupky (tabule přesahuje sloupky, světlo vedle dveří je užší) — přepište, když je jiná (plocha boků = počet × šířka × 2,2 m)')}"
        onchange="bokySirkaSet(this.value)">${rucne
        ? `<button class="mini noprint" title="${esc('vrátit ' + titulPred)}" onclick="bokySirkaZpet()">↺</button>` : ''}</span>
      <span class="u">mm</span></div>`
    + (napoveda ? `<div class="note boky-sirka-napoveda" style="margin:-2px 0 6px">${esc(napoveda)}</div>` : '')
    + k.zabrana.map(t => `<div class="note boky-sirka-zabrana" style="margin:-2px 0 6px;color:#b91c1c;font-weight:600">${esc(t)}</div>`).join('')
    + k.upozorneni.map(t => `<div class="note boky-sirka-upozorneni" style="margin:-2px 0 6px;color:var(--warn)">${esc(t)}</div>`).join('');
}
/* Zápis šířky (#381). Prázdné pole = předpočítaná (prázdno není nula);
 * jinak celé mm, záporné = 0. Starší zadání se nejdřív převede na nový tvar
 * jako u počtu. Obě funkce jsou v ZAMEK_CHRANENE (zámek varianty, náhled). */
function bokySirkaSet(v) {
  if (typeof svetlikyBokyMigrace === 'function') svetlikyBokyMigrace(Z);
  const s = String(v == null ? '' : v).trim().replace(',', '.');
  set('Z.svetlikyBokySirkaMm', s === '' || !isFinite(+s) ? '' : Math.max(0, Math.round(+s)));
}
function bokySirkaZpet() {
  if (typeof svetlikyBokyMigrace === 'function') svetlikyBokyMigrace(Z);
  set('Z.svetlikyBokySirkaMm', '');
}

/* Volba nad dveřmi. Staré zaškrtávátko `svetlikNadDvermi` se drží v souladu
 * (sklo i materiál = pole je sklo stěny), aby ho nepoplety starší části
 * dat a čtenáři mimo jádro. Zapisuje se AŽ po set(): když zápis zastaví
 * zámek, nesmí se změnit ani to druhé pole. */
/* Počet můstků (25. 9. 2026). Celé nezáporné číslo; staré zaškrtávátko
 * `mustek` se drží v souladu (kontrola standardu i starší data ho čtou).
 * Zapisuje se AŽ po set() — když zápis zastaví zámek, nemění se nic. */
/* #871 (MT5): poznámka pod tabulkou kalkulace — ruční položka sekce Můstky
 * u zakázky bez skladebných můstků se nepočítá (cena beze změny). U víc
 * šachet po šachtách s názvem šachty. */
function mustkyOsirelePoznamka(r) {
  if (!r || typeof rpMustkyOsirele !== 'function') return '';
  let vety = [];
  try {
    const ock = (aktivniVarianta(ZAK).data || {}).ock;
    if (Array.isArray(r.sachty) && r.sachty.length && ock && typeof sachtyZ === 'function') {
      const zad = sachtyZ(ock);
      r.sachty.forEach((x, i) => {
        const v = rpMustkyOsireleVeta(rpMustkyOsirele((zad[i] || {}).zadani, x.vysl || r));
        if (v) vety.push((zad[i] && zad[i].nazev ? zad[i].nazev : 'Šachta ' + (i + 1)) + ': ' + v);
      });
    } else {
      const v = rpMustkyOsireleVeta(rpMustkyOsirele(Z, r));
      if (v) vety.push(v);
    }
  } catch (e) { vety = []; }
  return vety.length ? '<div class="note varovani rp-mustky-osirele">' + vety.map(esc).join('<br>') + '</div>' : '';
}
function mustkySet(v) {
  const n = Math.max(0, Math.floor(+v || 0));
  /* #560: zadání po skupinách — počet v zadání šachty mění první skupinu
   * (běžně jediná); u více skupin je pole jen součet (mění se v kartě). */
  /* Starší tvar (mustkyKs + mustekHloubkaMm) se převede na skupinu — délka
   * zůstane; jedna skupina počítá na haléř stejně (test_560_mustky_sekce.js). */
  const sk = mustkySkupinyKopie();
  if (sk.length > 1) { render(); return; }
  if (!sk.length) sk.push(mustekSkupinaNova(n)); else sk[0].ks = n;
  mustkyUloz(n > 0 ? sk : []);
}

/* KARTA MŮSTKY (#560, rozhodnutí J. V. 4. 11. 2026, A-Q1/A-Q2/A-Q7).
 * Zadání po skupinách stejných můstků (`Z.mustky[]`). Starší zakázka
 * (`mustkyKs` + `mustekHloubkaMm`) se převede na jednu skupinu až první
 * úpravou v kartě — do té doby se nic nepřepisuje (stará data počítají
 * na haléř stejně). Model 1 zná jen počet a délku (vzorec #354), proto
 * karta ukáže jen ty a upozorní, že provedení se počítá jen v Modelu 2.
 * Každý zápis jde přes set('Z.mustky', …), takže ho hlídá zámek varianty
 * i náhled. */
function mustkySkupinyKopie() {
  return mustkySkupiny(Z).map(x => Object.assign({}, x));
}
function mustkyUloz(sk) {
  set('Z.mustky', sk);
  /* staré klíče až po úspěšném zápisu (zámek zápis zastaví) */
  if (Z.mustky === sk) { delete Z.mustkyKs; delete Z.mustek; delete Z.mustekHloubkaMm; }
}
function mustekPoleSet(i, pole, v) {
  const sk = mustkySkupinyKopie();
  if (!sk[i]) return;
  sk[i][pole] = v;
  sk[i] = mustekSkupinaOciste(sk[i]);
  mustkyUloz(sk);
}
function mustekSkupinaPridej() {
  const sk = mustkySkupinyKopie();
  if (sk.length >= MUSTKY_SKUPIN_MAX) return;
  sk.push(mustekSkupinaNova(1));
  mustkyUloz(sk);
}
function mustekSkupinaOdeber(i) {
  const sk = mustkySkupinyKopie();
  if (!sk[i]) return;
  sk.splice(i, 1);
  mustkyUloz(sk);
}
/* MU2 (#560, J. V. 6. 11. 2026: „zadání můstků je nečitelné a ovládací
 * prvky … rozmístěny chaoticky"). Tělo karet zadání je mřížka sloupců po
 * 300 px (`.inputs .card .body`) a tabulka, tlačítko i upozornění se do ní
 * dřív sázely jako samostatné buňky — tlačítko a upozornění tak stály
 * VEDLE tabulky přes její sloupce. Teď je všechno v jednom obalu přes celou
 * šířku (`.mustky-karta`): upozornění jako lišta nad tabulkou, tabulka ve
 * vlastním vodorovně posuvném kontejneru (posouvá se jen karta, ne stránka),
 * „+ další provedení" malé tlačítko pod ní vlevo. Volby mají v kartě krátké
 * popisky (MUSTKY_UI_POPISKY), ať se select nemusí zkracovat; dokument
 * (specifikace, nabídka) dál bere plné znění z jádra. */
const MUSTKY_UI_POPISKY = {
  podlaha: { plech: 'pochozí plech', pororost: 'pororošt', vana: 'ocelová vana (beton stavba)', jine: 'jiná…' },
  zabradli: { kov: 'kovové', sklo: 'skleněné', bez: 'bez zábradlí', jine: 'jiné…' },
  kotveni: { deska: 'do stropní desky / věnce', sloupy: 'do sloupů (na terén)', konzola: 'konzolově jen z OCK', jine: 'jiné…' },
};
function mustkyKarta(rAkt) {
  if (!(mustkyPocet(Z) > 0)) return '';
  const m2 = !!(typeof OCK !== 'undefined' && OCK && OCK.fixes);
  const skladebny = !!(rAkt && rAkt.mustky && rAkt.mustky.skladebny);
  const sk = mustkySkupiny(Z);
  const sirkaSachty = Math.round((+Z.sirka || 0) * 1000);
  /* MU3 (#560): prázdná výška sloupu = délka rohového sloupku šachty
   * (prohlubeň + zdvih + přejezd − 0,2 m, mustekSloupVychoziM v jádru);
   * nápověda v poli i v bublině s českou desetinnou čárkou. */
  const sloupVych = mustekSloupVychoziM(Z);
  const cz = n => (typeof formatCislo === 'function' ? formatCislo(n) : String(Math.round(n * 100) / 100).replace('.', ','));
  const sel = (i, pole, seznam, hodnota, popisky, tit) => `<select class="mu-${pole}" title="${esc(tit)}" onchange="mustekPoleSet(${i}, '${pole}', this.value)">`
    + seznam.map(([k, t]) => `<option value="${esc(k)}" ${String(hodnota) === String(k) ? 'selected' : ''}>${esc((popisky && popisky[k]) || t)}</option>`).join('') + '</select>';
  /* Číselné pole karty = týž prvek jako pole Zadání šachty (inp() v common.js:
   * `<input ${CISLO_POLE}>` z ui/cislo_pole.js — od CA #575 ukáže českou
   * desetinnou čárku a přijme čárku i tečku v každém prohlížeči). Šedá
   * nápověda jde přes formatCislo (MU3, J. V. 6. 11.: „používáš
   * tečku místo čárky"). */
  const cis = (i, pole, hodnota, opts) => `<input ${CISLO_POLE} class="mu-${pole}" min="0" step="${opts.step || 1}"
      value="${esc(hodnota === '' || hodnota == null ? '' : hodnota)}" placeholder="${esc(opts.ph == null || opts.ph === '' ? '' : (typeof opts.ph === 'number' ? cz(opts.ph) : opts.ph))}"
      title="${esc(opts.t || '')}" onchange="mustekPoleSet(${i}, '${pole}', this.value)">`;
  const txt = (i, pole, hodnota, ph) => `<input type="text" class="mu-text" maxlength="${MUSTEK_TEXT_MAX}" value="${esc(hodnota || '')}"
      placeholder="${esc(ph)}" onchange="mustekPoleSet(${i}, '${pole}', this.value)">`;
  const hlava = m2
    ? '<tr><th>ks</th><th>šířka [mm]</th><th>délka [mm]</th><th>podlaha</th><th>zábradlí</th><th>kotvení</th><th>sloupy navíc [ks × m]</th><th></th></tr>'
    : '<tr><th>ks</th><th>délka [mm]</th><th></th></tr>';
  const radky = sk.map((s, i) => {
    const odeber = sk.length > 1 ? `<button class="mini mu-odebrat noprint" title="odebrat skupinu" onclick="mustekSkupinaOdeber(${i})">✕</button>` : '';
    const ks = cis(i, 'ks', s.ks, { t: 'počet stejných můstků v této skupině; 0 = skupina se nepočítá' });
    const delka = cis(i, 'delkaMm', s.delkaMm, { step: 10, ph: MUSTEK_DELKA_VYCHOZI_MM, t: 'vzdálenost mezi budovou a OCK; prázdné = 1 000 mm; standard max 1 000 mm' });
    if (!m2) return `<tr><td>${ks}</td><td>${delka}</td><td class="mu-akce">${odeber}</td></tr>`;
    return `<tr>
      <td>${ks}</td>
      <td>${cis(i, 'sirkaMm', s.sirkaMm, { step: 10, ph: sirkaSachty > 0 ? sirkaSachty : 'jako šachta', t: 'šířka můstku; prázdné = šířka šachty' })}</td>
      <td>${delka}</td>
      <td>${sel(i, 'podlaha', MUSTEK_PODLAHY, s.podlaha, MUSTKY_UI_POPISKY.podlaha, 'provedení podlahy můstku')}${s.podlaha === 'jine' ? txt(i, 'podlahaNazev', s.podlahaNazev, 'jaká podlaha') : ''}</td>
      <td><span class="mu-dvojice">${sel(i, 'zabradli', MUSTEK_ZABRADLI, s.zabradli, MUSTKY_UI_POPISKY.zabradli, 'typ zábradlí')}${s.zabradli !== 'bez' ? sel(i, 'zabradliStrany', [['2', 'obě strany'], ['1', 'jedna strana']], String(s.zabradliStrany), null, 'zábradlí na obou stranách, nebo jen na jedné') : ''}</span>${s.zabradli === 'jine' ? txt(i, 'zabradliNazev', s.zabradliNazev, 'jaké zábradlí') : ''}</td>
      <td>${sel(i, 'kotveni', MUSTEK_KOTVENI, s.kotveni, MUSTKY_UI_POPISKY.kotveni, 'kotvení můstku')}${s.kotveni === 'jine' ? txt(i, 'kotveniText', s.kotveniText, 'jak kotvit') : ''}</td>
      <td><span class="mu-dvojice">${cis(i, 'sloupyKs', s.sloupyKs || '', { ph: 0, t: 'sloupy navíc pod můstky — počítají se jako rohové sloupky šachty (profil sloupku z Dimenze profilů)' })}<span class="mu-krat">×</span>${cis(i, 'sloupVyskaM', s.sloupVyskaM, { step: 0.1, ph: sloupVych || '', t: 'výška sloupu v m; prázdné = výška šachty (prohlubeň + zdvih + přejezd) − 0,2 m jako rohový sloupek'
        + (sloupVych > 0 ? ' = ' + cz(sloupVych) + ' m' : '') })}</span></td>
      <td class="mu-akce">${odeber}</td></tr>`;
  }).join('');
  const lista = !m2
    ? '<div class="mustky-lista">Model 1 počítá můstky vzorcem předlohy: jen počet a délka, šířka = šířka šachty. '
      + 'Šířka, podlaha, zábradlí, kotvení a sloupy navíc se zadávají a počítají jen v Modelu 2.</div>'
    : (skladebny ? '<div class="mustky-lista">Cena se skládá z nosné konstrukce, podlahy, zábradlí, kotvení, sloupů a montáže '
        + '(sekce MŮSTKY v kalkulaci); v cenové nabídce má vlastní řádek. Ocelová vana: betonáž zajistí stavba.</div>'
      : '<div class="mustky-lista varovani">Platný ceník nemá sazby skladebného modelu můstků — cena se počítá jako pochozí plech '
        + 's kovovým zábradlím; sloupy navíc se počítají jako sloupky šachty.</div>');
  const pridat = (m2 && sk.length < MUSTKY_SKUPIN_MAX)
    ? '<div class="mustky-pridat noprint"><button class="mini" onclick="mustekSkupinaPridej()">+ další provedení</button></div>' : '';
  return kartaRezim('ock', 'mustky', 'Můstky mezi budovou a OCK',
    `<div class="mustky-karta">${lista}<div class="mustky-scroll"><table class="mustky-tbl"><thead>${hlava}</thead><tbody>${radky}</tbody></table></div>${pridat}</div>`, 'ock-mustky');
}

function nadDvermiSet(v) {
  if (NAD_DVERMI_NABIDKA.indexOf(v) < 0) return;   // #560: „stavba" už nevzniká
  if (typeof oplBez === 'function' && oplBez() && v !== 'bez') { hlaska(OPL_BEZ_SVETLIKY_HLASKA); render(); return; }   // BO #837
  set('Z.nadDvermi', v);
  if (Z.nadDvermi === v) Z.svetlikNadDvermi = (v === 'sklo' || v === 'material');
}

/* PROSKLÍT I PROHLUBEŇ (P2 / K19-N104, rozhodnutí J. V. 2. 10. 2026).
 * Popisek „Opláštit i prohlubeň" (dřív „Prosklít…") — J. V. 13. 10. 2026:
 * opláštění stěny nemusí být sklo, název má říkat, co zkratka dělá.
 * Zaškrtávátko pod polem Prohlubeň. Stav se odvozuje z dolních mezí stěn
 * (oplasteniProhlubenVse v jádře), žádný příznak v datech. Zapnutí přepne
 * jednotné opláštění na po stěnách s výchozími typy stěn — to není cenově
 * úplně neutrální (pásy a skutečné šířky stěn), proto jen po vědomém
 * zaškrtnutí a s větou v nápovědě. */
function prohlubenSkloRadek() {
  const hl = +Z.prohluben || 0;
  const cis = v => (typeof formatCislo === 'function') ? formatCislo(v) : String(Math.round(v * 100) / 100);
  const ano = (typeof oplasteniProhlubenVse === 'function') && oplasteniProhlubenVse(Z);
  const tit = hl > 0
    ? 'Všem čtyřem stěnám nastaví „Opláštění začíná" = −' + cis(hl) + ' m (opláštění i v prohlubni). '
      + 'Jednotné opláštění se tím přepne na opláštění po stěnách A–D s výchozími typy stěn. '
      + 'Změna hloubky prohlubně meze posune, dokud je zaškrtnuto; ruční změna u jedné stěny zkratku zruší.'
    : 'Prohlubeň je nulová — není co opláštit.';
  return `<div class="row"><label style="font-weight:400">Opláštit i prohlubeň</label>
    <input type="checkbox" ${ano ? 'checked' : ''} title="${esc(tit)}"
      onchange="prohlubenSkloSet(this.checked)"><span class="u"></span></div>`;
}
function prohlubenSkloSet(ano) {
  /* Nulová prohlubeň: není co opláštit. Zaškrtávátko se schválně
   * nezakazuje (`disabled`) — vstupy kalkulace mají zůstat živé, hlídá to
   * overit_lista.mjs — jen se vysvětlí a vrátí. */
  if (ano && !((+Z.prohluben || 0) > 0)) {
    hlaska('Prohlubeň je nulová — není co opláštit. Nejdřív vyplňte hloubku prohlubně.');
    render();
    return;
  }
  const v = aktivniVarianta(ZAK);
  oplasteniProhlubenNastav(Z, v && v.data && v.data.cenik, !!ano);
  oplZmeneno();
}
function prohlubenSet(val) {
  const stara = +Z.prohluben || 0;
  set('Z.prohluben', +val);
  /* Zámek nebo náhled zápis zastaví — pak se meze stěn nesmí hnout. */
  if (+Z.prohluben === +val && typeof oplasteniProhlubenSleduj === 'function'
      && oplasteniProhlubenSleduj(Z, stara)) oplZmeneno();
}

function oplRezimSet(rezim) {
  oplZadani();
  /* Stěny se při zapnutí založí hned, ať se dá rovnou psát. Při vypnutí se
   * NEMAŽOU: kdo režim omylem vypne a zase zapne, nesmí přijít o rozdělení
   * stěn. Výpočet je ve standardním režimu stejně ignoruje.
   * BO #837: „bez opláštění" a návrat z něj (úschova stěn a světlíků) řeší
   * jádro (oplasteniVolbaNastav). */
  const v = aktivniVarianta(ZAK);
  oplasteniVolbaNastav(Z, rezim, v && v.data && v.data.cenik);
  if (Z.oplasteni.rezim === 'poStenach' && !oplBez()) OPL_STENY.forEach(s => oplStena(s.k));
  oplZmeneno();
}

/* Kopie pásu pro rozdělení stěny a pro „+ přidat pás".
 *
 * Bere s sebou ruční název a sazbu typu „jiné". Bez toho se nový pás tváří
 * jako „jiné" bez ceny a počítá se za nula — a protože se pásy při slučování
 * berou podle pořadí, zmizelo by tím i to, co obchodník napsal. Dělicí výška
 * se NEKOPÍRUJE: tu si každý pás určuje sám. */
function oplPasKopie(p) {
  const zdroj = p || {};
  const novy = { typ: zdroj.typ, doM: null };
  if (zdroj.nazev != null) novy.nazev = zdroj.nazev;
  if (zdroj.naklad != null) novy.naklad = zdroj.naklad;
  return novy;
}

/* PÁS „BEZ OPLÁŠTĚNÍ" DOSTANE DĚLICÍ VÝŠKU 0 (D2, rozhodnutí J. V.
 * 19. 11. 2026). Typický pás bez opláštění je spodek stěny v prohlubni:
 * končí na úrovni nástupu. Obchodník tu nulu dřív musel dopisovat sám
 * a do té doby svítilo žluté „pás nemá dělicí výšku". Předvyplňuje se jen
 * PRÁVĚ ZVOLENÉMU pásu (změna typu, přidání, rozdělení stěny) a jen
 * prázdná výška — přepsanou hodnotu ani uložené zakázky to nemění.
 * Poslední pás sahá vždy až nahoru, výšku nemá.
 *
 * Cena se tím nemění: prázdnou dělicí výšku nižšího pásu jádro bere jako 0
 * (`oplasteniPasyMeze`: `+null || 0`), takže pás vychází stejně. */
function oplBezPredvypln(st, i) {
  const p = st && st.pasy && st.pasy[i];
  if (!p || p.typ !== 'bez' || i >= st.pasy.length - 1 || p.doM != null) return;
  p.doM = 0;
}

function oplCelaVyskaSet(k, ano) {
  const st = oplStena(k);
  if (ano) {
    /* Zpátky na jeden pás: ponechá se typ PRVNÍHO pásu, protože ten pokrývá
     * spodek stěny, na který se obchodník dívá nejdřív. Začátek opláštění
     * (`odM`) se NEMĚNÍ (D1, J. V. 19. 11. 2026): do té doby se tu vracel
     * na 0, a tím se tiše rušilo opláštění prohlubně. */
    st.pasy = [{ typ: st.pasy[0].typ, nazev: st.pasy[0].nazev, naklad: st.pasy[0].naklad, doM: null }];
  } else if (st.pasy.length === 1) {
    /* ODŠKRTNUTÍ MUSÍ STĚNU OPRAVDU ROZDĚLIT. „Po celé výšce" je ODVOZENÝ
     * stav (dolní mez 0, jediný pás až nahoru), ne příznak v datech — do
     * 21. 9. 2026 se tady pásy jen přepsaly na jeden jediný, takže se ze
     * stejných dat odvodilo zase „po celé výšce" a zaškrtávátko se okamžitě
     * vrátilo zpátky. Rozdělit stěnu na pásy nešlo vůbec; celá funkce po
     * stěnách byla tím nedostupná (nález J. V. při prvním proklikání testu).
     *
     * Druhý pás se přidá stejně jako tlačítkem „+ přidat pás": nad ten
     * stávající a s týmž typem. Dělicí výška zůstává prázdná — vymyslet ji
     * za obchodníka by znamenalo tvrdit něco o stavbě — a obrazovka rovnou
     * řekne, že ji má vyplnit.
     *
     * KOPÍRUJE SE CELÝ PÁS, ne jen typ. Do 21. 9. 2026 (revize téhož dne) se
     * zakládal holý `{ typ, doM }` — a protože zaškrtnutí zpět bere PRVNÍ
     * pás, zahodilo se tím u typu „jiné" jméno materiálu i ruční sazba.
     * Dvě kliknutí tak stěnu tiše zlevnila na nulu: v kalkulaci zůstal řádek
     * „JINÉ" za 0 Kč. */
    st.pasy.splice(0, 0, oplPasKopie(st.pasy[0]));
    oplBezPredvypln(st, 0);
  }
  oplZmeneno();
}

function oplOdSet(k, val) {
  const st = oplStena(k);
  const s = String(val == null ? '' : val).trim().replace(',', '.');
  st.odM = s === '' ? 0 : (+s || 0);
  oplZmeneno();
}

function oplPasSet(k, i, pole, val) {
  const st = oplStena(k);
  const p = st.pasy[i];
  if (!p) return;
  if (pole === 'doM') {
    const s = String(val == null ? '' : val).trim().replace(',', '.');
    p.doM = s === '' ? null : (+s || 0);
  } else if (pole === 'naklad') {
    const s = String(val == null ? '' : val).trim().replace(',', '.');
    p.naklad = s === '' ? null : (+s || 0);
  } else if (pole === 'typ') {
    p.typ = String(val || '');
    /* Přepnutím na jiný typ ztrácí ruční název a sazba smysl — nechat je
     * viset by znamenalo, že se po návratu na „jiné" objeví cizí čísla. */
    if (p.typ !== 'jine') { delete p.nazev; delete p.naklad; }
    oplBezPredvypln(st, i);
  } else if (pole === 'nazev') {
    p.nazev = String(val || '');
  }
  oplZmeneno();
}

/* Nový pás se vkládá NAD poslední: poslední vždy sahá až nahoru, takže nový
 * dělí to, co bylo pod ním. Dělicí výška se nepředvyplňuje — vymyslet ji za
 * obchodníka by znamenalo tvrdit něco o stavbě. */
function oplPasPridej(k) {
  const st = oplStena(k);
  const posledni = st.pasy[st.pasy.length - 1];
  /* Celá kopie včetně názvu a sazby u typu „jiné" — viz `oplPasKopie`. */
  st.pasy.splice(st.pasy.length - 1, 0, oplPasKopie(posledni));
  oplBezPredvypln(st, st.pasy.length - 2);
  oplZmeneno();
}

function oplPasSmaz(k, i) {
  const st = oplStena(k);
  if (st.pasy.length <= 1) return;        // stěna bez pásu neexistuje
  st.pasy.splice(i, 1);
  st.pasy[st.pasy.length - 1].doM = null;  // poslední vždycky až nahoru
  oplZmeneno();
}

/* Dělicí výšky musí růst a ležet nad dolní mezí. Výpočet si to hlídá sám
 * (pás s nulovou nebo zápornou výškou prostě přeskočí), ale mlčky — a tiché
 * přeskočení pásu je přesně ten druh chyby, který se pozná až u zákazníka.
 * Vrací text varování, nebo prázdno. */
function oplStenaVarovani(k, opl) {
  const st = oplStena(k);
  const cis = v => (typeof formatCislo === 'function') ? formatCislo(v) : String(v);

  /* „JINÉ" BEZ SAZBY SE POČÍTÁ ZA NULU. Platí i u stěny po celé výšce, proto
   * se to zkouší PŘED odbočkou níž. V kalkulaci z toho je řádek „JINÉ"
   * s cenou 0 Kč — vypadá jako hotová položka, ne jako nedodělek. */
  for (let i = 0; i < st.pasy.length; i++) {
    const p = st.pasy[i];
    if (String(p.typ) === 'jine' && !(+p.naklad > 0))
      return 'Pás ' + (i + 1) + ' je „jiné" bez sazby — dokud ji nevyplníte, počítá se za 0 Kč.';
  }

  /* STĚNA, ZE KTERÉ SE DO CENY NEDOSTANE NIC (nález J. V. 21. 9. 2026).
   *
   * POZOR, NÁSLEDUJÍCÍ ODSTAVCE POPISUJÍ STAV PŘED #295 a N46 — nechávají
   * se kvůli historii. Od 24. 9. 2026 platí pravidlo nástupišť (N46): patro
   * s dveřmi nese jen světlíky, patro bez dveří se opláští celé; stěna
   * s dveřmi v každém patře má bez světlíků plochu 0 m² a varování níž to
   * vysvětlí.
   *
   * Plocha se v režimu po stěnách bere z dosavadního výpočtu (`skloSteny`)
   * a pásy si ji dělí poměrem výšek — aby zapnutí režimu nehnulo cenou.
   * U ČELNÍ STĚNY je ale tou dosavadní plochou jen SVĚTLÍK nad dveřmi a po
   * stranách, protože zbytek čelní stěny zabírají dveře a portály. Bez
   * světlíků je tedy plocha čelní stěny NULA — a obchodník si může vybrat
   * sklo přes celou stěnu, nákres mu ji vybarví celou, specifikace ji
   * zákazníkovi slíbí, a v ceně nebude ani koruna.
   *
   * Změřeno: šachta bez světlíků, stěna A celá ze skla od −2 m do 23 m →
   * 0 m² nad nulou (do ceny jde jen část pod nulou, tedy prohlubeň),
   * zatímco stěny B, C a D dají přes 40 m² každá.
   *
   * Tohle varování ten nesoulad pojmenuje. Čím plochu čelní stěny NAHRADIT
   * je obchodní rozhodnutí (kolik z ní ukrojí dveře a portály), ne otázka
   * pro kód — dokud nepadne, musí být aspoň vidět.
   *
   * POŘADÍ: hlásí se AŽ NAPOSLED. Chybějící dělicí výška nebo „jiné" bez
   * sazby jsou konkrétní chyby zadání, se kterými obchodník něco udělá hned;
   * tohle je vlastnost výpočtu, kterou sám nespraví. Kdyby to bylo naopak,
   * zakrylo by to hlášky, na které se dá reagovat. Počítá se ale už tady,
   * aby se dalo vrátit i u stěny po celé výšce, která má vlastní odbočku. */
  let nulova = '';
  if (opl && Array.isArray(opl.pasy)) {
    const nadNulou = opl.pasy.filter(p => p.stena === k && (+p.doM || 0) > 0);
    const m2 = nadNulou.reduce((a, p) => a + (+p.m2 || 0), 0);
    const jenBez = nadNulou.length > 0 && nadNulou.every(p => String(p.typ) === 'bez');
    /* TEXT PODLE DNEŠNÍHO VÝPOČTU (nález N39 revize v22.9.9). Do 22. 9. 2026
     * tu stálo, že se plocha čelní stěny bere ze světlíků — to platilo před
     * #295. Od té doby je čelní stěna celá stěna MÍNUS otvory dveří
     * a portálů a od #296 se stejně počítá i zadní stěna průchozí šachty.
     * Nula tedy u těch dvou stěn znamená jediné: otvory zaberou celou
     * stěnu (nízká šachta s mnoha nástupišti). Stará věta posílala
     * obchodníka hledat světlíky, které s tím nemají nic společného. */
    /* OD 24. 9. 2026 (N46, pravidlo nástupišť): patro s dveřmi je nástupiště
     * — dveře, portál s plechy, nástupní plech a světlíky; opláštění nese jen
     * světlíky. Stěna s dveřmi v každém patře (čelní stěna běžné šachty)
     * má proto bez světlíků plochu 0 m² — to je správně, ne chyba. Hláška
     * to vysvětlí, aby si obchodník nemyslel, že sklo přes celou stěnu je
     * zdarma. */
    const sDvermi = k === 'A' || (k === 'C' && !!(Z && Z.pruchoziSachta) && (+(Z && Z.nastupisteC) || 0) > 0);
    /* Od #375 (30. 9. 2026) se světlíky u dveří do pásů nepočítají — mají
     * vlastní materiál. Stěna, která nese světlíky, tedy není „bez ceny". */
    const svetM2 = (Array.isArray(opl.svetliky) ? opl.svetliky : [])
      .filter(x => x.stena === k).reduce((a, x) => a + (+x.m2 || 0), 0);
    if (nadNulou.length && !jenBez && m2 < 0.005 && svetM2 < 0.005)
      nulova = 'Z téhle stěny se do ceny nedostane nic: nad úrovní nástupiště vychází 0 m². '
        + (sDvermi
          ? 'Stěna má dveře v každém patře, takže je celá nástupiště: kolem dveří je portál s plechy '
            + 'a nástupní plech, opláštění nese jen světlíky. Bez světlíků je plocha 0 m² — tak to má být. '
            + 'Chcete-li nad dveřmi sklo, zvolte u „Světlík nad šachetními dveřmi" volbu sklo.'
          : 'Zkontrolujte rozměry šachty — výpočet u téhle stěny žádnou plochu nedává.');
  }

  /* Horní hrana opláštění. Bere se z jádra (`r.oplasteni.vyska`), ne ze
   * zadání — jádro na ni dělicí výšky ořezává, takže se tím pozná pás,
   * který se do ceny vůbec nedostane. */
  const vyska = (opl && +opl.vyska > 0) ? +opl.vyska : null;
  const odM = +st.odM || 0;

  /* DOLNÍ MEZ MIMO ŠACHTU. Nad horní hranou stěna z ceny zmizí celá; pod dnem
   * prohlubně se připočítává plocha, která neexistuje. Výpočet obojí spolkne
   * bez hlesnutí (nález revize 21. 9. 2026). */
  if (vyska != null && odM >= vyska)
    return 'Opláštění začíná v ' + cis(odM) + ' m, ale stěna končí v ' + cis(vyska)
      + ' m — takhle se z ní nepočítá nic.';
  const dno = -(+Z.prohluben || 0);
  if (odM < dno - 1e-9)
    return 'Opláštění začíná v ' + cis(odM) + ' m, tedy pod dnem prohlubně ('
      + cis(dno) + ' m). Plocha pod dnem se počítá, přestože tam žádná stěna není.';

  /* Stěna po celé výšce nemá dělicí výšky. Odbočka stojí až ZA kontrolou
   * dolní meze (D1, 19. 11. 2026): stěna z jednoho materiálu může začínat
   * i jinde než na nule, a začátek mimo šachtu se musí ohlásit i u ní. */
  if (oplCelaVyska(k)) return nulova;

  let dolni = odM;
  for (let i = 0; i < st.pasy.length - 1; i++) {
    const doM = st.pasy[i].doM;
    if (doM == null) return 'Pás ' + (i + 1) + ' nemá dělicí výšku — vyplňte ji, nebo pás odeberte.';
    if (+doM <= dolni) return 'Dělicí výšky musí růst: ' + cis(+doM) + ' m není nad ' + cis(dolni) + ' m.';
    /* Dělicí výška nad horní hranou: jádro ji ořízne a pásy nad ní zmizí,
     * ale technická specifikace je zákazníkovi dál slibuje. */
    if (vyska != null && +doM >= vyska)
      return 'Dělicí výška ' + cis(+doM) + ' m je nad horní hranou stěny (' + cis(vyska)
        + ' m) — pás ' + (i + 2) + ' a výš se do ceny nedostanou.';
    dolni = +doM;
  }
  return nulova;
}

function oplTypSelect(k, i) {
  const st = oplStena(k);
  const p = st.pasy[i];
  const ext = Z.typSachty !== 'interiérová';
  const typy = (typeof oplasteniTypy === 'function') ? oplasteniTypy(ext) : [];
  /* Uložený typ, který se do nabídky nevejde (změnil se typ šachty), se
   * přidá navrch — jinak by select tiše ukázal něco jiného, než je v datech,
   * a při nejbližším překreslení by se to do dat i zapsalo. */
  const zname = typy.some(t => t.id === p.typ);
  const navic = zname ? '' : `<option value="${esc(p.typ)}" selected>${esc(p.typ)} (z jiného typu šachty)</option>`;
  return `<select class="opl-s1" style="width:190px" onchange="oplPasSet('${escJs(k)}', ${+i}, 'typ', this.value)">
      ${navic}${typy.map(t => `<option value="${esc(t.id)}" ${t.id === p.typ ? 'selected' : ''}>${esc(t.nazev)}</option>`).join('')}
    </select>`;
}

function oplJineHtml(k, i) {
  const p = oplStena(k).pasy[i];
  if (p.typ !== 'jine') return '';
  /* Ruční název i sazba patří do zadání, ne do ceníku: je to jednorázové
   * řešení téhle zakázky. Do ceníku se nepropisují schválně — jinak by se
   * jednorázovost stala sazbou pro všechny. */
  /* Řádek ve sloupcích stěny (1. 10. 2026): název pod materiálem, sazba pod
   * výškou — do té doby volný kus řádku pod pásem, mimo sloupce. */
  return `<div class="row opl-jine"><label></label><span class="par opl-sloupce">
      <input class="opl-s1" type="text" style="width:190px" placeholder="název opláštění"
        value="${esc(p.nazev || '')}" onchange="oplPasSet('${escJs(k)}', ${+i}, 'nazev', this.value)">
      <input class="opl-s2" ${CISLO_POLE} step="any" min="0" style="width:90px" placeholder="sazba"
        title="náklad za m²; ruční sazba znamená atyp"
        value="${esc(p.naklad == null ? '' : p.naklad)}" onchange="oplPasSet('${escJs(k)}', ${+i}, 'naklad', this.value)">
      <span class="opl-s3 opl-jednotka">Kč/m²</span>
    </span><span class="u"></span></div>`;
}

/* ---------- NÁKRES STĚNY (#281) ----------
 *
 * Tabulka pásů řekne, co je zadané; neřekne, jak stěna VYPADÁ. Při prvním
 * proklikání (J. V., 21. 9. 2026) se ukázalo, že čtyři stěny po dvou pásech
 * jsou jako text nepřehledné — člověk si musí v hlavě skládat, co je nahoře
 * a co dole, a záporná dolní mez v prohlubni se z čísel nepozná vůbec.
 *
 * Nákres proto kreslí PÁSY, KTERÉ SPOČÍTALO JÁDRO (`r.oplasteni.pasy`), ne
 * vlastní přepočet zadání. Jádro dělicí výšku ořezává (pás nesmí pod
 * předchozí ani nad horní hranu) a plochu pod nulou bere jinak než nad ní;
 * obrázek, který by si to počítal po svém, by při první změně pravidel
 * ukazoval něco jiného, než z čeho vyšla cena. */
const OPL_BARVY = {
  'C.skloBokyKc':   '#bfdbfe',
  'C.skloCelniKc':  '#a7f3d0',
  'C.skloVsg442Kc': '#5eead4',
  'C.cetrisKc':     '#e7d5bb',
  'jine':           '#ddd6fe',
};
/* Neznámý typ dostane šedou, ať nákres přežije, když v jádru přibude
 * materiál — chybějící barva nesmí shodit obrazovku. */
function oplBarva(typ) { return OPL_BARVY[typ] || '#e5e7eb'; }

function oplTypNazev(typ, nazev) {
  if (typ === 'jine') return nazev || 'jiné';
  const t = (typeof OPLASTENI_TYPY !== 'undefined' ? OPLASTENI_TYPY : []).find(x => x.id === typ);
  return t ? t.nazev : String(typ || '');
}

const OPL_NAKRES_PX = 150;

function oplNakresStena(k, opl) {
  const pasy = ((opl && opl.pasy) || []).filter(p => p.stena === k);
  if (!pasy.length) return '';
  const dole = +pasy[0].odM || 0;
  const nahore = +opl.vyska || 0;
  const rozsah = nahore - dole;
  if (!(rozsah > 0)) return '';
  /* VÝŠKY PÁSŮ A KÓTY SE POČÍTAJÍ ZE STEJNÉ TABULKY (oprava 21. 9. 2026,
   * revize téhož dne).
   *
   * Každý pás má minimum 2 px, aby tenký pás nezmizel úplně. Když jich je
   * takových víc, součet přeroste stanovených 150 px — a protože `.opl-bar`
   * má `overflow:hidden`, spodní pás se tiše ořízne. Změřeno: čtyři pásy
   * daly součet 154 px a nejspodnější nebyl vidět.
   *
   * Pruh proto NEMÁ pevnou výšku: je tak vysoký, jak vyšly pásy, a kóty se
   * umisťují podle KUMULOVANÝCH výšek týchž pásů, ne lineárním přepočtem
   * z metrů. Jedině tak kóta sedí přesně na hranu pásu i tehdy, když se
   * minimum uplatnilo. */
  const odshora = pasy.slice().reverse().map(p => ({
    p, vys: Math.max(2, ((+p.doM || 0) - (+p.odM || 0)) / rozsah * OPL_NAKRES_PX),
  }));
  const celkemPx = odshora.reduce((a, x) => a + x.vys, 0);

  const kusy = odshora.map(({ p, vys }) => {
    const jmeno = oplTypNazev(p.typ, p.nazev);
    const m2 = (typeof formatCislo === 'function') ? formatCislo(p.m2) : String(Math.round(p.m2 * 100) / 100);
    return `<div class="opl-pas${p.typ === 'bez' ? ' opl-pas-bez' : ''}"
        style="height:${vys.toFixed(1)}px;background:${esc(oplBarva(p.typ))}"
        title="${esc(jmeno + ' · ' + m2 + ' m²')}"
      >${vys >= 18 ? `<span>${esc(jmeno)}</span>` : ''}</div>`;
  }).join('');

  /* Kóty: horní hrana a pak dolní hrana každého pásu odshora dolů.
   * `videne` kvůli stěně o jednom pásu, kde by se horní hrana opakovala. */
  const videne = [];
  const koty = [];
  let off = 0;
  const kotaHtml = (v, px) => {
    if (videne.some(x => Math.abs(x - v) < 1e-9)) return;
    videne.push(v);
    koty.push(`<span class="opl-kota${v < 0 ? ' opl-kota-pod' : ''}" style="top:${px.toFixed(1)}px">${
      esc((typeof formatCislo === 'function' ? formatCislo(v) : String(v)))}</span>`);
  };
  kotaHtml(nahore, 0);
  odshora.forEach(({ p, vys }) => { off += vys; kotaHtml(+p.odM || 0, off); });

  /* Čára úrovně nástupu: bez ní se z obrázku nepozná, co je prohlubeň.
   * Hledá se uvnitř pásu, ve kterém nula leží, aby seděla i po uplatnění
   * minimální výšky. */
  let nulaPx = null;
  let bezi = 0;
  odshora.forEach(({ p, vys }) => {
    const h = +p.doM || 0, d = +p.odM || 0;
    if (nulaPx === null && d <= 0 && 0 <= h && h > d)
      nulaPx = bezi + (h - 0) / (h - d) * vys;
    bezi += vys;
  });
  const nula = (dole < 0 && nahore > 0 && nulaPx !== null)
    ? `<span class="opl-nula" style="top:${nulaPx.toFixed(1)}px" title="úroveň nástupu (0 m)"></span>` : '';

  /* PLOCHA STĚNY POD OBRÁZKEM. Bez ní by obrázek mohl lhát: čelní stěna nese
   * dveřní portály, takže její plocha k opláštění jsou jen světlíky nad
   * dveřmi — a bez nich vyjde NULA. Barevné pásy by pak slibovaly materiál,
   * za který se nic nepočítá. S číslem je to na první pohled vidět. */
  const stenaM2 = pasy.reduce((a, p) => a + (p.typ === 'bez' ? 0 : (+p.m2 || 0)), 0);
  const cis = v => (typeof formatCislo === 'function') ? formatCislo(v) : String(Math.round(v * 100) / 100);
  /* Světlíky u dveří na téhle stěně (#375) se oceňují zvlášť svým materiálem,
   * ne pásy — pod obrázkem se připíšou, jinak by čelní stěna ukazovala
   * „bez plochy", ačkoli se v ní světlíky platí. */
  const svetM2 = ((opl && opl.svetliky) || []).filter(x => x.stena === k).reduce((a, x) => a + (+x.m2 || 0), 0);
  const popisek = `<div class="opl-nakres-pata${stenaM2 > 0 || svetM2 > 0 ? '' : ' opl-nakres-nic'}">${
    stenaM2 > 0 ? esc(cis(stenaM2)) + ' m²' : (svetM2 > 0 ? '' : 'bez plochy k opláštění')}${
    svetM2 > 0 ? (stenaM2 > 0 ? ' + ' : '') + 'světlíky u dveří ' + esc(cis(svetM2)) + ' m²' : ''}</div>`;

  return `<div class="opl-nakres">
      <div class="opl-bar" style="height:${celkemPx.toFixed(1)}px">${kusy}</div>
      <div class="opl-koty" style="height:${celkemPx.toFixed(1)}px">${koty.join('')}${nula}</div>
      ${popisek}
    </div>`;
}

/* Souhrn ploch podle typu — totéž číslo, které jde do kalkulace. */
function oplSouhrnHtml(opl) {
  const podle = (opl && opl.podleTypu) || [];
  if (!podle.length) return '';
  const cis = v => (typeof formatCislo === 'function') ? formatCislo(v) : String(Math.round(v * 100) / 100);
  const bunky = podle.map(t => `<span class="opl-legenda-kus">
      <i style="background:${esc(oplBarva(t.typ))}"></i>${esc(oplTypNazev(t.typ, t.nazev))}
      <b>${esc(cis(t.m2))} m²</b></span>`).join('');
  return `<div class="opl-legenda">${bunky}
    <span class="opl-legenda-kus opl-legenda-soucet">celkem k opláštění
      <b>${esc(cis(opl.plochaCelkem || 0))} m²</b></span></div>`;
}

function oplStenaHtml(s, opl) {
  const k = s.k;
  const st = oplStena(k);
  const cela = oplCelaVyska(k);
  const varovani = oplStenaVarovani(k, opl);
  /* Varování patří i ke stěně po celé výšce: „jiné" bez sazby se počítá
   * za nulu bez ohledu na to, jestli je stěna rozdělená. */
  const varovaniHtml = varovani
    ? `<div class="seznam-varovani">Stěna ${esc(k)}: ${esc(varovani)}</div>` : '';
  /* SLOUPCE STĚNY (zadání J. V. 1. 10. 2026: „Zarovnej datová pole u různého
   * opláštění zprava"). Každý řádek stěny skládá svá pole do týchž tří
   * sloupců (`.opl-sloupce` v app_template.html): materiál | výška | křížek.
   * Dokud stála pole za sebou, posunul každý jinak široký prvek ty před sebou
   * — materiál pásu „až nahoru" (vedle něj „po horní hranu" místo pole
   * výšky) stál o kus jinde než u ostatních pásů a u stěny po celé výšce,
   * „Opláštění začíná" jinde než dělicí výšky. Řádek bez materiálu
   * (hlavička rozdělené stěny, „+ přidat pás", „Opláštění začíná") má jen
   * sloupce výška | křížek (`opl-bez1`) — popisek smí zabrat i místo
   * prvního sloupce a nezalomí se zbytečně, výška stojí pořád pod výškou. */
  const hlava = `<div class="row"><label title="${esc(s.popis)}">Stěna ${esc(k)}
      <span class="note" style="font-weight:400"> — ${esc(s.popis)}</span></label>
    <span class="par opl-sloupce${cela ? '' : ' opl-bez1'}">
      ${cela ? oplTypSelect(k, 0) : ''}
      <label class="opl-s23" style="font-weight:400" title="celá stěna je z jednoho materiálu">
        <input type="checkbox" ${cela ? 'checked' : ''}
          onchange="oplCelaVyskaSet('${escJs(k)}', this.checked)"> po celé výšce</label>
    </span><span class="u"></span></div>`
    + (cela ? oplJineHtml(k, 0) : '');
  /* Pole vlevo, nákres vpravo. Nákres se kreslí i u stěny po celé výšce —
   * i tam nese informaci (materiál a výšku), a hlavně se tím čtyři stěny
   * vedle sebe čtou stejně. */
  const obal = (obsah) => `<div class="opl-stena-in">
      <div class="opl-pole">${obsah}</div>${oplNakresStena(k, opl)}</div>`;
  /* „Opláštění začíná" i u stěny po celé výšce (D1, 19. 11. 2026): začátek
   * už s „po celé výšce" nesouvisí (prohlubeň), takže musí jít vidět
   * a změnit i bez rozdělení stěny na pásy. */
  const zacatek = `<div class="row"><label style="font-weight:400">Opláštění začíná</label>
        <span class="par opl-sloupce opl-bez1"><input class="opl-s2" ${CISLO_POLE} step="0.01" style="width:90px"
          title="výška, od které se opláštění počítá; záporná hodnota sahá do prohlubně"
          value="${esc(st.odM)}" onchange="oplOdSet('${escJs(k)}', this.value)"><span class="opl-s3 opl-jednotka">m</span></span><span class="u"></span></div>`;
  if (cela) return obal(hlava + zacatek + varovaniHtml);

  /* Pásy se vypisují ODSHORA DOLŮ, protože tak se na stěnu člověk dívá;
   * ukládají se zdola nahoru (viz jádro). Proto to obrácené pořadí. */
  const pasy = st.pasy.map((p, i) => {
    const posledni = (i === st.pasy.length - 1);
    return `<div class="row"><label style="font-weight:400">Pás ${i + 1}${posledni ? ' (až nahoru)' : ''}</label>
      <span class="par opl-sloupce">${oplTypSelect(k, i)}
        ${posledni ? '<span class="note opl-s2">po horní hranu</span>'
          : `<input class="opl-s2" ${CISLO_POLE} step="0.01" style="width:90px" placeholder="do (m)"
              title="dělicí výška — kde tenhle pás končí a začíná další"
              value="${esc(p.doM == null ? '' : p.doM)}"
              onchange="oplPasSet('${escJs(k)}', ${+i}, 'doM', this.value)">`}
        ${st.pasy.length > 1 ? `<button class="mini opl-s3" title="odebrat pás"
          onclick="oplPasSmaz('${escJs(k)}', ${+i})">✕</button>` : ''}
      </span><span class="u"></span></div>`
      + oplJineHtml(k, i);
  }).reverse().join('');

  /* POŘADÍ ŘÁDKŮ ODPOVÍDÁ STĚNĚ (zadání J. V. 21. 9. 2026).
   *
   * Pásy se čtou odshora dolů, takže „Opláštění začíná" — spodní hrana
   * opláštění — patří až pod ně, ne nad ně. Dokud stálo nahoře, čtl se
   * sloupec zdola nahoru a pak zase shora dolů, a nákres vedle toho šel
   * opačně než text. Tlačítko „+ přidat pás" zůstává hned pod pásy, protože
   * se týká jich. */
  return obal(hlava
    + pasy
    + `<div class="row"><label></label><span class="par opl-sloupce opl-bez1">
        <button class="mini opl-s23 opl-vpravo" onclick="oplPasPridej('${escJs(k)}')">+ přidat pás</button></span><span class="u"></span></div>`
    + zacatek
    + varovaniHtml);
}

/* Karta se kreslí JEN v režimu po stěnách (návrh, oddíl B). */
function oplasteniKarta() {
  if (!oplPoStenach() || oplBez()) return '';
  /* Pásy z JÁDRA, jednou pro celou kartu. Zámek respektuje `vypocetAkt()`:
   * u odeslané nabídky vydá zmrazený otisk, takže nákres ukazuje stěnu tak,
   * jak ji viděl zákazník, ne jak by vyšla dnes. Kdyby výpočet z nějakého
   * důvodu spadl, karta se musí vykreslit i bez obrázku — zadání je
   * důležitější než ilustrace.
   *
   * Volá se VÝHRADNĚ `vypocetAkt()`. Záloha přes `vypocet()` by obcházela
   * zámek: odeslaná nabídka by se překreslila dnešním jádrem místo svého
   * otisku (nález A1). Hlídá to `test_zamek_otisk.js` — a chytil to hned. */
  let opl = null;
  try { opl = (vypocetSachtyAkt() || {}).oplasteni || null; } catch (e) { opl = null; }
  return kartaRezim('ock', 'oplasteniSteny', 'Opláštění po stěnách (A–D)',
    /* Každá stěna je JEDEN blok. Bez toho ji `.inputs .card .body` rozseká:
     * ten grid sází do sloupců každý `.row` zvlášť, takže hlavičky čtyř stěn
     * stály vedle sebe v ~290px sloupcích (popisek se lámal do svislého
     * proužku) a po rozdělení stěny na pásy by se hlavička, dolní mez a pásy
     * rozletěly do různých sloupců. Viz `.opl-steny` v app_template.html. */
    `<div class="opl-steny">`
    + OPL_STENY.map(s => `<div class="opl-stena">${oplStenaHtml(s, opl)}</div>`).join('')
    + `</div>`
    + oplSouhrnHtml(opl)
    + `<div class="note">Stěny se počítají po pásech a do kalkulace se sčítají <b>podle typu</b>,
      ne podle stěny — nabídka se tím nerozdrobí na osm skoro stejných řádků.
      Pás začíná tam, kde skončil předchozí, takže překryv ani mezera nemůžou vzniknout.
      Úsek, který se oplášťovat nemá, zadejte jako pás typu <b>„bez opláštění"</b>;
      zůstane tak vidět, že se na to myslelo.</div>`
    /* OPRAVENO 21. 9. 2026 (revize téhož dne). Stálo tu „Terče a lišty se
     * počítají jen z pásů se sklem" — a nebyla to pravda: `terceKs`
     * i `listyCelkBm` se počítají z rozměrů šachty a na `z.oplasteni` vůbec
     * nesahají. Změřeno: u čtyř stěn ze skla, z Cetrisu i „bez" vyjde řádek
     * PLECHY - ZASKLENÍ (TERČE/LIŠTY) stejně. Slib v obrazovce, který kód
     * neplní, je horší než mlčení — obchodník podle něj čeká u Cetrisu nižší
     * cenu, která nepřijde. Jestli se terče a lišty MAJÍ vázat na sklo, je
     * otázka na J. V. (zapsáno v roadmapě). */
    /* Věta o standardu přepsána 30. 9. 2026 (rozhodnutí J. V.: „je to záměr?
     * Ne není. Toto změň na standard."). Do té doby tu stálo „Režim po
     * stěnách je vždy mimo standard" a kontrola standardu u něj hlásila atyp
     * i se čtyřmi stejnými stěnami — viz standard_ock.js. */
    + `<div class="note">Záporná hodnota u „Opláštění začíná" sahá <b>do prohlubně</b>.
      <b>Terče, lišty a plastové kotvy</b> se počítají z rozměrů šachty —
      typ opláštění s nimi zatím nehýbe; jen světlík u dveří z desky (materiál opláštění = Cetris
      nebo jiné) terče ani lišty nemá.
      <b>Světlíky u dveří</b> se do pásů stěny nepočítají: oceňují se zvlášť podle volby v zadání
      šachty — sklo = sklo stěny s dveřmi (není-li stěna ze skla, sklo čelní stěny ze standardu),
      materiál opláštění = převažující materiál stěn B, C, D.
      Režim po stěnách sám o sobě atyp nedělá — <b>standard OCK</b> se posuzuje stejně
      jako u jednotného opláštění (profil sloupku, rozměry, způsob zasklení, počet sloupků, můstek).</div>`,
    'ock-oplasteni-steny');
}

/* ---- vlastní ruční položky v jednotlivých sekcích ---- */
function vlastniPolozkyArr(sekce) {
  if (!Z.vlastniPolozky) Z.vlastniPolozky = { hrubaOck: [], atyp: [], oplasteni: [], volitelne: [], rezie: [], spojovaci: [], lakovani: [] };
  if (!Array.isArray(Z.vlastniPolozky[sekce])) Z.vlastniPolozky[sekce] = [];
  // migrace starší sekce Volitelné (volitelneVlastni) do nové struktury
  if (sekce === 'volitelne' && Array.isArray(Z.volitelneVlastni) && Z.volitelneVlastni.length && !Z.vlastniPolozky.volitelne.length) {
    Z.vlastniPolozky.volitelne = Z.volitelneVlastni; Z.volitelneVlastni = [];
  }
  return Z.vlastniPolozky[sekce];
}
function vlastniAdd(sekce) { vlastniPolozkyArr(sekce).push({ nazev: 'Nová položka', mnozstvi: 1, cena: 0 }); aktivniVarianta(ZAK).upraveno = new Date().toISOString(); render(); }
async function vlastniDel(sekce, i) {
  const p = vlastniPolozkyArr(sekce)[i];
  // katalogovou (trvalou) položku si zapamatuj jako odebranou, ať se v této zakázce nevrátí
  if (p && p.kid) {
    if (!await potvrd('Položka „' + p.nazev + '" je trvalá (z ceníku).\n\nSmazat ji jen v této zakázce?\nV ceníku a v nových nabídkách zůstane.')) return;
    katalogZapamatujOdebrani(Z, p);
  }
  vlastniPolozkyArr(sekce).splice(i, 1);
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}
/* lokální položku uložit natrvalo do ceníku (katalogu) → bude ve všech nových nabídkách */
function vlastniDoCeniku(sekce, i) {
  katalogUloz(KATALOG, Z, sekce, i);
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}
/* Textové vlastnosti ruční položky (dávka RP: jednotka, dodatkový text) se
 * neberou jako číslo; jednotka jen ze seznamu RP_JEDNOTKY. */
const RP_TEXT_POLE = ['nazev', 'jednotka', 'dodatek', 'radekTs'];
function vlastniSet(sekce, i, k, v) {
  const p = vlastniPolozkyArr(sekce)[i];
  if (!p) return;
  const text = RP_TEXT_POLE.indexOf(k) >= 0;
  if (!text && typeof zaporneOdmitni === 'function' && zaporneOdmitni(v)) return;   // B111
  if (k === 'jednotka' && RP_JEDNOTKY.indexOf(v) < 0) return;
  const puvodni = p.nazev;
  p[k] = text ? String(v == null ? '' : v) : +v;
  if (k === 'dodatek' && !p.dodatek.trim()) delete p.dodatek;
  /* NZ #869: řádek specifikace jen z řádků cílové sekce; prázdný = vlastní řádek */
  if (k === 'radekTs' && (!p.radekTs || !rpRadekSymbol(RP_SEKCE_TS[sekce], p.radekTs))) delete p.radekTs;
  // přejmenování vlastní položky – přestěhuj ruční přepisy klíčované názvem (#4)
  if (k === 'nazev' && puvodni && puvodni !== p.nazev) prepisyPrejmenuj(Z, puvodni, p.nazev);
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}

/* ---- RUČNÍ POLOŽKA V NABÍDCE (dávka RP, J. V. 23. 11. 2026) ----
 * Pod každou ruční položkou (vlastní řádek bez `kid`) řádek s jednotkou,
 * dodatkovým textem do cenové nabídky a sekcí specifikace, do které se
 * položka vytiskne (pevný převod RP_SEKCE_TS — obchodník ho nevolí).
 * „překlad EN/DE/FR" rozbalí pole názvu a dodatkového textu v cizích
 * jazycích (vzor #379); prázdné pole = slovník, jinak česky a kontrola
 * „rucniPolozkaCesky" upozorní. */
const RP_UI = { preklad: new Set() };
function rpPrekladToggle(klic) {
  if (RP_UI.preklad.has(klic)) RP_UI.preklad.delete(klic); else RP_UI.preklad.add(klic);
  render();
}
function rpJazykSet(sekce, i, jaz, pole, v) {
  const p = vlastniPolozkyArr(sekce)[i];
  if (!p || ['en', 'de', 'fr'].indexOf(jaz) < 0 || ['nazev', 'dodatek'].indexOf(pole) < 0) return;
  const t = String(v == null ? '' : v).trim();
  if (!p.jazyky || typeof p.jazyky !== 'object') p.jazyky = {};
  if (!p.jazyky[jaz]) p.jazyky[jaz] = {};
  if (t) p.jazyky[jaz][pole] = t; else delete p.jazyky[jaz][pole];
  if (!Object.keys(p.jazyky[jaz]).length) delete p.jazyky[jaz];
  if (!Object.keys(p.jazyky).length) delete p.jazyky;
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}
/* NZ #869 (J. V. 3. 12. 2026, bod 1): „zobrazit v nabídce samostatně s cenou"
 * (výchozí ne — cena je v řádku VÝTAHOVÁ ŠACHTA). Ukládá se jen zapnutá. */
function rpCenaSamostatneSet(sekce, i, v) {
  const p = vlastniPolozkyArr(sekce)[i];
  if (!p) return;
  if (v) p.cenaSamostatne = true; else delete p.cenaSamostatne;
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}
/* Ruční hodnoty technické specifikace zobrazené šachty (víc šachet: tsVsKontext). */
function rpTsHodnotyAkt() {
  try {
    const vsK = typeof tsVsKontext === 'function' ? tsVsKontext() : null;
    const ts = vsK ? tsSachtaTechspec(aktivniVarianta(ZAK).data, vsK.i) : TS;
    return (ts && ts.hodnoty) || {};
  } catch (e) { return {}; }
}
/* NZ #869 bod 2: výběr „zapsat do řádku specifikace" a upozornění, když má
 * zvolený řádek ruční text (ten má přednost, text položky se netiskne). */
function rpRadekVolba(r, p, sek, i, dis) {
  const sekceTs = RP_SEKCE_TS[r.sekce];
  const radky = (typeof RP_RADKY_TS !== 'undefined' && RP_RADKY_TS[sekceTs]) || [];
  if (!radky.length) return '';
  const pole = {};
  (typeof TECHSPEC_DEF !== 'undefined' ? TECHSPEC_DEF : []).forEach(sk => sk.pole.forEach(x => { pole[x.id] = x.label; }));
  const zvolen = p.radekTs && rpRadekSymbol(sekceTs, p.radekTs) ? p.radekTs : '';
  /* revize Fable 3 R1: nabízet jen řádky, které se u téhle šachty tisknou (stejná
   * pravidla jako nabídka: skladebné můstky, šachta bez opláštění, sekce šachty) */
  const rS = RP_UI.rS || null;
  const mSk = !!(rS && rS.mustky && rS.mustky.skladebny);
  const netiskne = rpRadkyNetisknute({ mustkySk: mSk,
    bezOpl: typeof nabidkaBezOplasteni === 'function' && !!rS && nabidkaBezOplasteni(rS, Z) });
  const sekceNe = (sekceTs === 'MŮSTKY MEZI BUDOVOU A OCK' && !mSk) || (RP_UI.vs && RP_SEKCE_SACHTY.indexOf(sekceTs) < 0);
  const tiskne = id => !sekceNe && netiskne.indexOf(id) < 0;
  const sel = `<select class="rp-radek-ts"${dis} onchange="vlastniSet('${sek}', ${i}, 'radekTs', this.value)">`
    + `<option value=""${zvolen ? '' : ' selected'}>— vlastní řádek —</option>`
    + radky.filter(([id]) => tiskne(id) || id === zvolen)
      .map(([id]) => `<option value="${esc(id)}"${id === zvolen ? ' selected' : ''}>${esc(pole[id] || id)}${tiskne(id) ? '' : ' (netiskne se)'}</option>`).join('') + '</select>';
  const rucne = zvolen && rpTsHodnotyAkt()[zvolen] != null;
  const pozn = (zvolen && !tiskne(zvolen))
    ? `<span class="note rp-radek-netiskne" style="color:#b45309">⚠ Řádek „${esc(pole[zvolen] || zvolen)}" se u této šachty v nabídce netiskne — položka dostane vlastní řádek.</span>`
    : rucne ? `<span class="note rp-radek-rucne" style="color:#b45309">⚠ Řádek „${esc(pole[zvolen] || zvolen)}" má ruční text v technické specifikaci — v nabídce se vytiskne ten, text této položky ne (ruční text má přednost).</span>` : '';
  return `<label class="rp-radek">zapsat do řádku specifikace ${sel}</label>${pozn}`;
}
function rpPodRadek(r, NC) {
  if (!r || !r.vlastni || r.kid || !r.sekce || !RP_SEKCE_TS[r.sekce]) return '';
  const edit = jeAdmin() || smiZobrazit('kalk.pridatPolozku');
  const p = vlastniPolozkyArr(r.sekce)[r.idx];
  if (!p) return '';
  const sek = escJs(r.sekce), i = r.idx, klic = r.sekce + ':' + i;
  const jed = rpJednotka(p);
  const dis = edit ? '' : ' disabled';
  const sel = `<select class="rp-jednotka"${dis} onchange="vlastniSet('${sek}', ${i}, 'jednotka', this.value)">${
    RP_JEDNOTKY.map(j => `<option value="${esc(j)}"${j === jed ? ' selected' : ''}>${esc(j)}</option>`).join('')}</select>`;
  const pocet = p.jazyky ? ['en', 'de', 'fr'].filter(j => p.jazyky[j] && (p.jazyky[j].nazev || p.jazyky[j].dodatek)).length : 0;
  const otevreno = RP_UI.preklad.has(klic);
  const jaz = otevreno ? `<div class="rp-jazyky">${['en', 'de', 'fr'].map(j => {
    const v = (p.jazyky && p.jazyky[j]) || {};
    return `<div class="rp-jazyk"><b>${j.toUpperCase()}</b>
      <input type="text" class="rp-j-nazev" maxlength="500" placeholder="název ${j.toUpperCase()}" value="${esc(v.nazev || '')}"${dis} onchange="rpJazykSet('${sek}', ${i}, '${j}', 'nazev', this.value)">
      <input type="text" class="rp-j-dodatek" maxlength="2000" placeholder="dodatkový text ${j.toUpperCase()}" value="${esc(v.dodatek || '')}"${dis} onchange="rpJazykSet('${sek}', ${i}, '${j}', 'dodatek', this.value)"></div>`;
  }).join('')}</div>` : '';
  return `<tr class="rp-pod noprint"><td colspan="${NC}"><div class="rp-pod-in">
    <label class="rp-jed">jednotka ${sel}</label>
    <label class="rp-dodatek">Dodatkový text do cenové nabídky (nepovinné)
      <input type="text" class="rp-dodatek-in" maxlength="2000" value="${esc(p.dodatek || '')}"${dis} onchange="vlastniSet('${sek}', ${i}, 'dodatek', this.value)"></label>
    <span class="note rp-sekce" title="ruční položka se vytiskne vždy, do sekce technické specifikace podle sekce kalkulace">v nabídce: ${esc(RP_SEKCE_TS[r.sekce])}</span>
    ${rpRadekVolba(r, p, sek, i, dis)}
    <label class="rp-cena-samostatne" title="Bez zaškrtnutí je cena položky v řádku VÝTAHOVÁ ŠACHTA (položka Můstků v řádku MŮSTKY). Krycí list a smlouva ukazují ruční položky s cenou vždy."><input type="checkbox" class="rp-cena-samostatne-in"${p.cenaSamostatne === true ? ' checked' : ''}${dis} onchange="rpCenaSamostatneSet('${sek}', ${i}, this.checked)"> zobrazit v nabídce samostatně s cenou</label>
    <button class="mini rp-preklad" onclick="rpPrekladToggle('${escJs(klic)}')">překlad EN/DE/FR${pocet ? ' (' + pocet + ')' : ''} ${otevreno ? '▴' : '▾'}</button>
  </div>${jaz}</td></tr>`;
}

/* ---- zaškrtnutí volitelné položky do základní ceny ---- */
function volitelneToggle(key, v) {
  /* Materiál i MONTÁŽ přechodových plechů se přepínají jedním zaškrtávátkem
   * (16. 9. 2026): plechy mají vždy dvě položky, viz `prechMontAno` v jádře.
   * Kliknutí na kteroukoli z těch dvou řádek tedy míří na týž zdroj —
   * jinak by zůstalo zaškrtávátko, které nic nedělá. */
  if (key === 'prechodove' || key === 'prechMont') {
    /* Jednotný zdroj pravdy je `Z.prechodovePlechy`. Jenže `Z.volitelne.prechodove`
     * má u jádra PŘEDNOST, kdykoli není null — a starší zakázky ho nenulové
     * mají, protože ho tam do 16. 9. 2026 zapisovala matice Výchozí. Na takové
     * zakázce bylo zaškrtávátko úplně mrtvé: psalo do pole, které nikdo nečetl.
     * Příčinu řeší zobrazeni.js; tímhle se uzdraví i zakázky, které už
     * poškozené jsou — první kliknutí tu zálohu zase uvolní.
     *
     * Spolu s tím se zahazuje `Z.volitelne.prechMont`. Starší zakázka, ve
     * které někdo montáž ručně vypnul, si to pole nese dál a jádro ho ctí —
     * nové pravidlo o dvojici platí jen pro nové zakázky (J. V. 16. 9. 2026:
     * „zpětně neřeš"). Jenže samostatné zaškrtávátko montáže už neexistuje,
     * takže dokud tam to pole je, nejde montáž nijak vrátit. Uvolní se tedy
     * ve chvíli, kdy obchodník na plechy sáhne: od té chvíle se zakázka řídí
     * materiálem jako každá nová. Dokud na ně nesáhne, cena se jí nemění.
     *
     * Pořadí je schválně takhle: `set()` sám hlídá zámek varianty, takže na
     * uzamčené zakázce neprojde ani jedno volání a stav zůstane, jak byl.
     * Kdybych pole vynuloval napřímo, zámek bych obešel. */
    set('Z.volitelne.prechodove', null);
    set('Z.volitelne.prechMont', null);
    set('Z.prechodovePlechy', v);
    return;
  }
  set('Z.volitelne.' + key, v);
  /* #546: ruční volba lešení hlavy šachty — přepnutí typu ji pak nepřepíše. */
  if (key === 'leseniHlava' && Z.volitelne && !!Z.volitelne.leseniHlava === !!v) Z.leseniHlavaRucne = true;
}

/* ---- buňky editovatelných sloupců (sdílené pro všechny sekce) ---- */
function bunkaNazev(r, sekceKey) {
  const origJs = keyAttr(r.origNazev);
  const del = r.vlastni ? ` <button class="mini noprint" title="smazat položku" onclick="vlastniDel('${sekceKey}', ${r.idx})">✕</button>` : '';
  /* Špendlík „uložit natrvalo do ceníku" zmizel 1. 9. 2026 se stejným
   * odůvodněním jako tlačítko „+ přidat položku trvale": trvalé položky se
   * zakládají v ceníku, ne v kalkulaci. Funkce vlastniDoCeniku() zůstává —
   * volá ji katalog při propisu — jen z kalkulace na ni nevede tlačítko. */
  const pin = '';
  const reset = (!r.vlastni && r.nazevPrepsan) ? ` <button class="mini noprint" title="vrátit původní název (${esc(r.origNazev)})" onclick="nazevReset('${origJs}')">↺</button>` : '';
  const onch = r.vlastni ? `vlastniSet('${sekceKey}', ${r.idx}, 'nazev', this.value)` : `nazevSet('${origJs}', this.value)`;
  const pozn = r.pozn ? ` <span class="note">(${esc(r.pozn)})</span>` : '';
  /* Klíč ceníkové položky za tímhle řádkem (1. 9. 2026) — vidí ho jen
   * administrátor. Řádek BEZ klíče je řádek, který se v ceníku neopírá
   * o nic: buď je vlastní (přidaný v zakázce), nebo se cena počítá jinak. */
  /* Souhrnný řádek (spojovací materiál, lakování) nemá jednu ceníkovou cenu,
   * ale celou skupinu — `cenaSkupina` nese `C.spojovaci.*`, ať je i u nich
   * vidět, kam v ceníku sáhnout (1. 9. 2026). */
  const klic = r.vlastni ? '' : klicChip(r.cenaPath || r.cenaSkupina,
    r.cenaSkupina && !r.cenaPath
      ? 'řádek je součet celé skupiny ceníku — jednu cenu nemá'
      : undefined);
  const tit = 'název položky lze přepsat' + (jeRadekSkla(r) ? '. ' + SKLO_JINE_NAPOVEDA : '');
  return `<input type="text" class="nazev-ed" value="${esc(r.nazev)}" onchange="${onch}" title="${esc(tit)}">${reset}${pin}${del}${klic}${pozn}`;
}
/* JINÉ SKLO = OPLÁŠTĚNÍ PO STĚNÁCH (P4 / K19-N107, rozhodnutí J. V.
 * 2. 10. 2026 — výchozí návrh B). Druh skla ve standardním režimu určuje
 * typ šachty a způsob zasklení (skloVolba); jiné sklo jde přes opláštění po
 * stěnách, kde stěna může mít jinou položku skla z ceníku nebo typ „jiné"
 * s vlastním názvem a sazbou. Tahle věta to říká u řádku skla, u volby
 * opláštění a v Detailu výpočtu. */
const SKLO_JINE_NAPOVEDA = 'Jiné sklo, než dává typ šachty a způsob zasklení: v zadání šachty zvolte '
  + 'Opláštění „po stěnách A–D" a u stěn typ skla z ceníku, nebo „jiné" s vlastním názvem a sazbou '
  + '(stejné sklo pro všechny stěny = stejný typ u všech čtyř).';
/* NÁPOVĚDA U VOLBY OPLÁŠTĚNÍ PODLE ZVOLENÉ HODNOTY (#741, rozhodnutí J. V.
 * 24. 11. 2026, varianta A). Po stěnách: „Jiný typ zasklení viz níže."
 * Standard: zasklení, které se opravdu počítá — typ skla ze skloVolba (čelní
 * sklo), u exteriérové šachty (boky a zadní stěna = položka ceníku „Izolační
 * dvojsklo – typ", C.skloBokyKc) „+ Izolační dvojsklo". Vychází tak:
 * exteriér „Zasklení VSG 4.4.1 + Izolační dvojsklo", interiér mezi příčníky
 * „Zasklení VSG 4.4.1", interiér na terče „Zasklení VSG 4.4.2". Zadání se po
 * změně typu šachty i zasklení překreslí (set → render), title tedy sleduje
 * volbu. Řádek skla v tabulce a Detail výpočtu dál nesou SKLO_JINE_NAPOVEDA.
 * Hlídá src/test_ut_741_napoveda_opl.js. */
function oplasteniNapoveda(z, poStenach) {
  /* BO #837: šachta bez opláštění (stěny i světlíky „bez" + příznak). */
  if (typeof oplasteniBezPlati === 'function' && oplasteniBezPlati(z)) return OPL_BEZ_NAPOVEDA;
  if (poStenach) return 'Jiný typ zasklení viz níže.';
  if (typeof skloVolba !== 'function') return SKLO_JINE_NAPOVEDA;
  const sv = skloVolba(z, {});
  const typ = String(sv.celni.nazev).replace(/^MATERIÁL\s+/, '');
  return 'Zasklení ' + typ + (sv.boky.cesta === 'C.skloBokyKc' ? ' + Izolační dvojsklo' : '');
}
function jeRadekSkla(r) {
  if (!r || r.vlastni || oplPoStenach() || typeof skloVolba !== 'function') return false;
  const v = aktivniVarianta(ZAK);
  const sv = skloVolba(Z, v && v.data && v.data.cenik);
  return r.origNazev === sv.boky.nazev || r.origNazev === sv.celni.nazev;
}
function bunkaMnozstvi(r) {
  if (r.vlastni)
    return `<input ${CISLO_POLE} step="any" min="0" style="width:86px" value="${+(+r.mnozstvi).toFixed(3)}" onchange="vlastniSet('${escJs(r.sekce)}', ${r.idx}, 'mnozstvi', this.value)">`;
  const origJs = keyAttr(r.origNazev);
  return `<input ${CISLO_POLE} step="any" min="0" style="width:86px" value="${+(+r.mnozstvi).toFixed(3)}" onchange="mnozstviSet('${origJs}', this.value)" title="množství lze ručně přepsat">` +
    (r.prepsano ? ` <button class="mini noprint" title="vrátit vypočtené množství (${num(r.mnozstviAuto, 3)})" onclick="mnozstviSet('${origJs}', '')">↺</button>` : '');
}
function bunkaCena(r) {
  if (r.vlastni)
    return `<input ${CISLO_POLE} step="any" min="0" style="width:96px" value="${+(+r.cena).toFixed(2)}" onchange="vlastniSet('${escJs(r.sekce)}', ${r.idx}, 'cena', this.value)">`;
  if (r.cenaPath)
    return `<input ${CISLO_POLE} step="any" min="0" style="width:96px" value="${+(+r.cena).toFixed(2)}" onchange="set('${escJs(r.cenaPath)}', +this.value)" title="jedn. cena z ceníku – změna se propíše i do Ceníku nákladů (obousměrně)">`;
  const origJs = keyAttr(r.origNazev);
  return `<input ${CISLO_POLE} step="any" min="0" style="width:96px" value="${+(+r.cena).toFixed(2)}" onchange="cenaSet('${origJs}', this.value)" title="jedn. cena – ruční přepis (bez ceníkové vazby)">` +
    (r.cenaPrepsana ? ` <button class="mini noprint" title="vrátit vypočtenou cenu (${fmt(r.cenaAuto)})" onclick="cenaSet('${origJs}', '')">↺</button>` : '');
}
/* ---- stabilní klíč řádku (pro pořadí a viditelnost) ---- */
function radekKey(r) {
  if (r.key) return r.key;                                   // volitelné katalog má vlastní klíč
  return r.vlastni ? ('vlastni:' + r.sekce + ':' + r.idx) : r.origNazev;
}
function jeSkryta(key) { return (Z.skryteProUzivatele || []).includes(key); }
function viditelnostSet(key, viditelne) {
  if (!Z.skryteProUzivatele) Z.skryteProUzivatele = [];
  Z.skryteProUzivatele = Z.skryteProUzivatele.filter(k => k !== key);
  if (!viditelne) Z.skryteProUzivatele.push(key);
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}
/* Výchozí zaškrtnutí volitelné položky (sloupec Výchozí).
 *
 * Do 20. 8. 2026 se zapisovalo do `Z.volitelneVychozi` — do zadání OTEVŘENÉ
 * zakázky, kde ho ale nikdo nečetl: sloupec se dal zaškrtat a nestalo se nic
 * (hlášeno J. V. 20. 8.). Hodnota teď žije v matici zobrazení (klíč `vychozi`)
 * a platí pro každou NOVOU zakázku — viz zobrazeniVychoziAplikuj v zobrazeni.js.
 * Pole `volitelneVychozi` v zadání zůstává kvůli starším uloženým zakázkám,
 * nic se z něj ale nečte. */
/* ZÁKLAD JE TO, S ČÍM NOVÁ ZAKÁZKA OPRAVDU ZAČÍNÁ (16. 9. 2026, nález J. V.:
 * „stále nám nefunguje zaškrtávání výchozích položek").
 *
 * Matice ukládá jen ODCHYLKY od základu — shoda se základem se maže
 * (zobrazeniPolozkaVychoziNastav). Základ tedy musí být přesně ta hodnota,
 * proti které se pak matice aplikuje, jinak se celý sloupec rozjede.
 *
 * A přesně to se dělo u přechodových plechů. Sloupec je kreslil proti
 * `DEFAULT_ZADANI.prechodovePlechy` (= true), jenže nová zakázka začíná
 * z `ZADANI_NOVA`, kde je `false`. Zaškrtávátko proto svítilo zapnuté,
 * ale nová zakázka plechy neměla — a zaškrtnutím se nic neuložilo, protože
 * „true se rovná základu". Sloupec se nedal přepnout ANI JEDNÍM směrem:
 * zapnuto = neukládá se, vypnuto = uloží false, což je totéž jako nic.
 * Administrátor tedy klikal do prázdna.
 *
 * `ZADANI_NOVA` přebíjí `DEFAULT_ZADANI` jen u pár polí zadání; sekce
 * `volitelne` v něm není, takže ostatní položky dopadnou stejně jako dřív. */
function volitelneVychoziZaklad(key) {
  return vychoziZakladVolitelne(key);
}
/* seřazení řádků sekce dle uloženého pořadí (Z.poradi[sekce]); neuvedené na konec */
function serazSekci(rows, sekceKey) {
  const poradi = Z.poradi && Z.poradi[sekceKey];
  if (!poradi || !poradi.length) return rows;
  const idx = k => { const i = poradi.indexOf(k); return i < 0 ? 1e9 : i; };
  return rows.map((r, i) => ({ r, i })).sort((a, b) => (idx(radekKey(a.r)) - idx(radekKey(b.r))) || (a.i - b.i)).map(x => x.r);
}
/* ---- přetahování řádků v rámci sekce (jen admin) ---- */
let _dragKey = null, _dragSek = null;
function dragStart(e, sek, key) { _dragSek = sek; _dragKey = key; if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', key); } catch (_) {} } }
function dragOver(e) { if (_dragKey != null) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'; } }
function dragDrop(e, sek, key) { e.preventDefault(); if (_dragSek === sek && _dragKey != null && _dragKey !== key) presunRadek(sek, _dragKey, key); _dragKey = null; _dragSek = null; }
function presunRadek(sekceKey, fromKey, toKey) {
  let r; try { r = vypocetSachtyAkt(); } catch (e) { return; }
  const zdroj = sekceKey === 'volitelne' ? r.volitelneKatalog : (r.sekce[sekceKey] || []);
  let ord = serazSekci(zdroj, sekceKey).map(radekKey).filter(k => k !== fromKey);
  const ti = ord.indexOf(toKey);
  ord.splice(ti < 0 ? ord.length : ti, 0, fromKey);
  if (!Z.poradi) Z.poradi = {};
  Z.poradi[sekceKey] = ord;
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}

/* viditelnost sloupců podle role/nastavení + koncové admin sloupce (viditelnost, výchozí) */
function kalkSloupce() {
  /* Dřív `jeAdmin()`. Sloupce s nákladem a přirážkou (a s nimi koncové
   * sloupce Viditelnost / Výchozí) teď stojí na právu `sloupce.naklad`, aby
   * je šlo přidělit vedoucímu bez zbytku administrátorských funkcí. Výchozí
   * matice právo nikomu nedává, takže se dnešní chování nemění. */
  const admin = smiZobrazit('sloupce.naklad');
  const showCost = admin && NAST.zobrazitNaklady;
  /* Sloupec „Výchozí" nastavuje CELOU APLIKACI (co uvidí v nové zakázce
   * všichni), ne tuhle zakázku — proto ho od 3. 9. 2026 (zadání J. V.:
   * „obchodníci vidí tlačítka Výchozí v kalkulacích a to by neměli") vidí
   * jen administrátor. Nestačilo by ho pověsit na `sloupce.naklad`: to je
   * právo přidělitelné obchodníkovi i vedoucímu, a kdo smí vidět nákupní
   * cenu, ještě nemá přenastavovat program všem ostatním. */
  const spravce = (typeof zobrazeniRole === 'function')
    ? zobrazeniRole() === 'Administrátor' : !!NAST.jeAdmin;
  /* Od 3. 9. 2026 (druhé zadání J. V.: „sloupec Viditelné obchodníkům také
   * skryj") jsou ADMINISTRÁTORSKÉ OBA koncové sloupce: „Viditelné" i „Výchozí"
   * nastavují program všem uživatelům, ne tuhle zakázku. Kdo má jen právo
   * `sloupce.naklad`, vidí náklad a přirážku — ale nepřenastavuje aplikaci. */
  const adminExtra = (admin && spravce) ? 2 : 0;
  return { admin, spravce, showCost, adminExtra,
    NC: 2 + (admin ? 1 : 0) + (showCost ? 2 : 0) + 1 + adminExtra };
}
function poznHtml(r) { return r.pozn ? ` <span class="note">(${esc(r.pozn)})</span>` : ''; }
/* Atypická položka bez ceny (#7). Nula v ceníku vypadá v tabulce úplně stejně
 * jako skutečná nula a v součtu po ní nezůstane stopa – nabídka by práci navíc
 * rozdala zdarma a přišlo by se na to až při fakturaci. Proto je vidět přímo
 * u řádku, nejen v kontrolách před nabídkou, a vidí ji i běžný uživatel:
 * je to on, kdo nabídku skládá. Částku odznak nenese (běžný uživatel náklady
 * nevidí, #36) a do tisku nejde – je to poznámka pro nás, ne pro zákazníka. */
function bezCenyHtml(r) {
  return r && r.bezCeny ? ' <span class="pill warn noprint" title="Atypická práce nemá cenu – doplňte sazbu v ceníku (sekce ATYP), nebo položku odeberte.">bez ceny</span>' : '';
}
function gripHtml(r, sekceKey) {
  return `<span class="grip" draggable="true" ondragstart="dragStart(event,'${sekceKey}','${keyAttr(radekKey(r))}')" title="přetáhnout řádek">⠿</span>`;
}
function adminKoncBunky(r, sekceKey) {
  if (!kalkSloupce().spravce) return '';        // oba sloupce jsou administrátorské
  const key = radekKey(r), ka = keyAttr(key);
  const vis = `<td class="admincol"><input type="checkbox" ${jeSkryta(key) ? '' : 'checked'} onchange="viditelnostSet('${ka}', this.checked)" title="viditelné pro běžného uživatele"></td>`;
  /* Sloupec Výchozí. Od 21. 8. 2026 večer ho mají VŠECHNY položky kalkulace
   * (zadání J. V.), ne jen volitelné — u sekcí Hrubá OCK, Opláštění a Režie
   * říká, jestli se položka v NOVÉ zakázce vůbec počítá.
   *
   * Dvě různá úložiště pro jednu otázku, protože jde o dvě různé věci:
   *   volitelná položka → `ock.<klíč>`      = je rovnou v základní ceně,
   *   běžná položka     → `ock.pocitat:<název>` = počítá se vůbec.
   * Vlastní řádek zakázky sloupec nemá: v nové zakázce vůbec nevznikne,
   * takže není co přednastavovat. */
  let vych = '';
  if (sekceKey === 'volitelne' && !r.vlastni) {
    /* Montáž přechodových plechů nemá vlastní přednastavení: od 16. 9. 2026
     * se řídí materiálem (J. V.: „Plechy mají vždy 2 položky"). Kdyby si
     * nesla vlastní klíč, byl by ze sloupce Výchozí u toho řádku mrtvý
     * přepínač — zaškrtnutí by se uložilo a nová zakázka by ho ignorovala.
     * Obě řádky proto píší do `ock.prechodove`: přepnutím kterékoliv z nich
     * se přednastaví dvojice. */
    const vychKey = (key === 'prechMont') ? 'prechodove' : key;
    vych = vychoziPolozkaChk('ock.' + vychKey, volitelneVychoziZaklad(vychKey),
      'zaškrtnuto = položka je v NOVÉ zakázce rovnou v základní ceně (platí pro všechny)');
  } else if (!r.vlastni) {
    vych = vychoziPolozkaChk(ZOBRAZENI_POCITAT + String(r.origNazev || r.nazev), true,
      'zaškrtnuto = položka se v NOVÉ zakázce počítá (platí pro všechny); '
      + 'odškrtnutím ji z každé nové kalkulace vyřadíte. Otevřená zakázka se nemění.');
  }
  return vis + `<td class="admincol">${vych}</td>`;
}
/* Štítek u položky vypnuté ručním množstvím 0 (nález V22, 4. 9. 2026).
 * Stejný typ štítku jako „skrytá ostatním" nebo „bez ceny" — jeden vzhled
 * pro jednu třídu sdělení. Netiskne se: je to poznámka pro nás, ne pro
 * zákazníka (obchodník ostatně vypnutou položku do nabídky nedává). */
/* ---------- RUČNÍ CENA POLOŽKY S POTVRZENÍM (#561, J. V. 4. 11. 2026) ----------
 * Model a pravidla v src/rucni_ceny.js. Obchodník u položky ceníku OCK
 * s cenou v Kč (i bez sloupce s náklady) otevře „✎ cena z nabídky", zadá
 * NÁKUPNÍ cenu z nabídky dodavatele (přirážka se přičte jako jinde), zdroj
 * a „Potvrdit cenu". Ceníkovou sazbu vidí jen role s právem sloupce.naklad
 * (P12) — obchodník „Ceník: skryto". Razítko kdo/kdy po uložení přepíše
 * server z relace. Zamčená varianta: jen štítek, bez úprav. */
const RC_UI = { otevrene: new Set(), vykresleno: new Set(), lak: null };
function rcVarianta() { return (typeof ZAK !== 'undefined' && ZAK) ? aktivniVarianta(ZAK) : null; }
function rcZamcena(v) { return !!(v && typeof variantaUzamcena === 'function' && variantaUzamcena(v)); }
function rcCestaJs(c) { return escJs(String(c)); }
/* Ceníková sazba platného ceníku pro řadu varianty (bez zveřejněného ceníku
 * neznámá — upozornění „ceník se změnil" pak mlčí). */
function rcDnesniF(v) {
  const platny = (typeof vyjPlatnyZaznam === 'function') ? vyjPlatnyZaznam() : null;
  if (!platny || typeof cenikDnesniProVariantu !== 'function') return null;
  let dn = null;
  try { dn = cenikDnesniProVariantu(v); } catch (e) { dn = null; }
  if (!dn || !dn.cenik) return null;
  return (cesta) => { const h = cenikGet(dn.cenik, cesta); return typeof h === 'number' && isFinite(h) ? h : undefined; };
}
function rcDleNabidkyF(cesta) {
  return typeof cenikDleNabidkyJe === 'function' && typeof DEFAULT_CENIK !== 'undefined' && cenikDleNabidkyJe(DEFAULT_CENIK, cesta);
}
/* Stav pro kontroly (kontroly_ui.js): zábrana rucniCenaNepotvrzena,
 * upozornění rucniCenaProsla a rucniCenaCenik. Zamčená varianta odešla. */
function rucniCenyStavVarianty(v) {
  if (!v || !v.data || typeof rucniCenyPrehled !== 'function' || rcZamcena(v)) return null;
  try { return rucniCenyPrehled(v.data, { dnesniF: rcDnesniF(v), dleNabidkyF: rcDleNabidkyF }); }
  catch (e) { return null; }
}
function rcSmiNaklad() { return typeof smiZobrazit === 'function' && smiZobrazit('sloupce.naklad'); }
/* Cesta ruční ceny řádku: ceníková `cenaPath`, nebo částka souhrnného
 * řádku (#666 lakování, rucniCenaCestaRadku). */
function rcCestaRadku(r) {
  if (!r || r.vlastni) return '';
  const c = typeof rucniCenaCestaRadku === 'function' ? rucniCenaCestaRadku(r) : (r.cenaPath || '');
  return c && typeof rucniCenaSmi === 'function' && rucniCenaSmi(c) ? c : '';
}
function rcStitek(r) {
  const cesta = rcCestaRadku(r);
  if (!cesta) return '';
  const v = rcVarianta(); if (!v || !v.data) return '';
  const rec = rucniCenaZaznam(v.data, cesta);
  const zamceno = rcZamcena(v);
  let h = '';
  if (rec) {
    if (rucniCenaStav(rec) === RC_POTVRZENO) {
      const p = rec.potvrdil || {};
      const tit = 'potvrdil ' + (p.jmeno || p.email || '?') + (p.kdy ? ', ' + String(p.kdy).slice(0, 16).replace('T', ' ') : '')
        + (p.lokalne ? ' (razítko doplní server po uložení)' : '')
        + (rec.dodavatel ? ' · ' + rec.dodavatel : '') + (rec.cislo ? ' · nabídka ' + rec.cislo : '');
      h += ` <span class="pill ok noprint rc-potvrzeno" title="${esc(tit)}">✓ potvrzeno</span>`;
    } else if (rucniCenaStav(rec) === RC_BEZ_ZDROJE) {
      /* N3 (J. V. 18. 11. 2026): bez zdroje nejde potvrdit — schválení nadřízeného. */
      h += ` <span class="pill warn noprint rc-bez-zdroje" title="ruční cena bez zdroje — ${esc(RC_ZDROJ_HLASKA)} a cenu potvrďte; ${r.cenaPath ? 'bez zdroje ji musí schválit nadřízený' : 'bez zdroje nejde nabídku vytisknout'}">ručně – chybí zdroj</span>`;
    } else {
      h += ` <span class="pill warn noprint rc-nepotvrzeno" title="ruční cena z nabídky dodavatele — bez potvrzení nejde tisknout">ručně – nepotvrzeno</span>`;
    }
    if (rucniCenaProsla(rec)) h += ` <span class="pill warn noprint rc-prosla" title="platnost nabídky dodavatele skončila ${esc(rec.platnostDo)}">nabídka prošla</span>`;
  } else if (r.cenaPath && rcDleNabidkyF(r.cenaPath)) {
    const dn = rcDnesniF(v);
    const d = dn ? dn(r.cenaPath) : undefined;
    if (typeof d === 'number' && Math.abs((+r.cena || 0) - d) > 1e-9)
      h += ` <span class="pill ok noprint rc-bez-dokladu" title="starší vlastní cena příplatku dle nabídky — bere se jako potvrzená bez dokladu">✓ potvrzeno bez dokladu</span>`;
  }
  if (!zamceno && !RC_UI.otevrene.has(cesta))
    h += ` <button class="mini noprint rc-otevri" title="${r.cenaPath ? 'zadat nákupní cenu z nabídky dodavatele' : 'zadat částku řádku z nabídky lakovny'}" onclick="rcOtevri('${escJs(cesta)}')">✎ cena z nabídky</button>`;
  return h;
}
function rcRadekPod(r, NC) {
  const cesta = rcCestaRadku(r);
  if (!cesta) return '';
  const v = rcVarianta(); if (!v || !v.data || rcZamcena(v)) return '';
  const castka = typeof rucniCenaCastkaRadku === 'function' && rucniCenaCastkaRadku(cesta);
  const rec = rucniCenaZaznam(v.data, cesta);
  const otevreno = RC_UI.otevrene.has(cesta) || (rec && rucniCenaStav(rec) !== RC_POTVRZENO);
  if (!otevreno || RC_UI.vykresleno.has(cesta)) return '';
  RC_UI.vykresleno.add(cesta);
  const cj = rcCestaJs(cesta);
  const jed = rucniCenaJednotka(cesta);
  const pole = (k, typ, popis, sirka) => `<label class="rc-pole">${popis} <input type="${typ}" class="rc-${k}" style="width:${sirka}"
      value="${esc(rec ? rec[k] || '' : '')}" ${rec ? '' : 'disabled'} onchange="rcZdroj('${cj}', '${k}', this.value)"></label>`;
  /* P12: ceníkovou sazbu a odchylku jen s právem na náklady. */
  let info = 'Ceník: skryto';
  if (rcSmiNaklad()) {
    const dn = rcDnesniF(v);
    /* #666: částka řádku v ceníku není — srovnání s výpočtem z ceníku. */
    const L = RC_UI.lak;
    const lak = castka && L ? (L.dleCeniku !== undefined ? L.dleCeniku : (+L.pouzito || 0) - (+L.vlastniKc || 0)) : undefined;
    const z = castka ? lak : (rec && typeof rec.zaklad === 'number' ? rec.zaklad : (dn ? dn(cesta) : undefined));
    const o = rec ? rucniCenaOdchylka(Object.assign({}, rec, { zaklad: z })) : null;
    info = (castka ? 'Výpočet z ceníku: ' : 'Ceník: ') + (typeof z === 'number' ? fmt(z) + ' ' + esc(jed) : 'neznámý')
      + (o ? ' · odchylka ' + (o.kc > 0 ? '+' : '') + fmt(o.kc) + (o.pct != null ? ' (' + (o.pct > 0 ? '+' : '') + num(o.pct, 1) + ' %)' : '') : '');
  }
  const potvrzeno = rec && rucniCenaStav(rec) === RC_POTVRZENO;
  const p = potvrzeno ? rec.potvrdil : null;
  return `<tr class="rc-radek noprint" data-cesta="${esc(cesta)}"><td colspan="${NC}" style="white-space:normal">
    <div class="rc-box" style="display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;padding:6px 8px;border:1px solid var(--line, #dde3ea);border-radius:8px">
      <b>✎ ${castka ? 'Cena z nabídky lakovny (částka řádku)' : 'Cena z nabídky dodavatele'}</b>
      ${castka ? `<span class="note rc-castka-pozn" style="flex-basis:100%">Částka nahradí výpočet lakování z ceníku (za šachtu; u více šachet se počítá u každé šachty × ks). Vlastní položky lakování se přičítají dál. Bez dodavatele nebo čísla nabídky nejde nabídku vytisknout.</span>` : ''}
      <label class="rc-pole">Nákupní cena <input ${CISLO_POLE} step="any" min="0" class="rc-hodnota" style="width:96px"
        value="${rec ? +(+rec.hodnota).toFixed(2) : ''}" placeholder="z nabídky" onchange="rcHodnota('${cj}', this.value)"> ${esc(jed)}</label>
      ${pole('dodavatel', 'text', 'Dodavatel', '170px')}${pole('cislo', 'text', 'Č. nabídky', '110px')}
      ${pole('datum', 'date', 'Datum nabídky', '140px')}${pole('platnostDo', 'date', 'Platnost do', '140px')}
      <button class="mini rc-potvrdit" ${rec && !potvrzeno && rucniCenaMaZdroj(rec) ? '' : 'disabled'}
        title="${rec && !rucniCenaMaZdroj(rec) ? 'Nejdřív ' + esc(RC_ZDROJ_HLASKA) + (castka ? ' — bez zdroje nejde nabídku vytisknout' : ' — bez zdroje cenu schvaluje nadřízený') : 'potvrdit nákupní cenu z nabídky'}"
        onclick="rcPotvrd('${cj}')">Potvrdit cenu</button>
      ${rec && !rucniCenaMaZdroj(rec) ? `<span class="note rc-zdroj-hlaska" style="color:var(--warn,#b45309)">Pro potvrzení ${esc(RC_ZDROJ_HLASKA)}. ${castka ? 'Bez zdroje nejde nabídku vytisknout.' : 'Bez zdroje cenu schvaluje nadřízený (Schvalování).'}</span>` : ''}
      ${rec ? `<button class="mini rc-vratit" title="${castka ? 'smaže částku z nabídky — lakování se spočítá z ceníku' : 'smaže ruční cenu a vrátí ceníkovou sazbu'}" onclick="rcVrat('${cj}')">↺ vrátit na ceník</button>` : ''}
      ${!rec ? `<button class="mini rc-zavrit" onclick="rcZavri('${cj}')">zavřít</button>` : ''}
      <span class="note rc-info">${info}</span>
      ${p ? `<span class="note rc-razitko">Potvrdil ${esc(p.jmeno || p.email || '?')}${p.kdy ? ', ' + esc(String(p.kdy).slice(0, 16).replace('T', ' ')) : ''}${p.lokalne ? ' — razítko doplní server po uložení' : ''}</span>` : ''}
    </div></td></tr>`;
}
function rcZmena(v, cesta) {
  v.upraveno = new Date().toISOString();
  const klic = String(cesta).slice(2);
  if (typeof ZADANI_Z_CENIKU !== 'undefined' && typeof cenikDoZadani === 'function' && ZADANI_Z_CENIKU.some(m => m.c === klic))
    cenikDoZadani(v);
  render();
}
function rcStop() {
  if (typeof zamekCteniStop === 'function' && zamekCteniStop()) return true;
  return typeof zamekStop === 'function' && zamekStop();
}
function rcOtevri(cesta) { if (rcStop()) return; RC_UI.otevrene.add(String(cesta)); render(); }
function rcZavri(cesta) { RC_UI.otevrene.delete(String(cesta)); render(); }
function rcHodnota(cesta, hodnota) {
  if (rcStop()) return;
  const v = rcVarianta(); if (!v || !v.data) return;
  if (!rucniCenaNastav(v.data, cesta, hodnota)) {
    if (!(String(hodnota).trim() !== '' && +hodnota >= 0) && typeof hlaska === 'function')
      hlaska('Nákupní cena z nabídky musí být číslo 0 nebo větší. Ruční cenu zrušíte tlačítkem ↺ vrátit na ceník.');
    render(); return;
  }
  RC_UI.otevrene.add(String(cesta));
  rcZmena(v, cesta);
}
function rcZdroj(cesta, pole, hodnota) {
  if (rcStop()) return;
  const v = rcVarianta(); if (!v || !v.data) return;
  if (rucniCenaZdrojNastav(v.data, cesta, pole, hodnota)) rcZmena(v, cesta); else render();
}
function rcPotvrd(cesta) {
  if (rcStop()) return;
  const v = rcVarianta(); if (!v || !v.data) return;
  const kdo = (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV && ONLINE_STAV.ja && (ONLINE_STAV.ja.jmeno || ONLINE_STAV.ja.email))
    || (typeof NAST !== 'undefined' && NAST.uzivatel) || '';
  if (rucniCenaPotvrd(v.data, cesta, kdo, new Date().toISOString())) { RC_UI.otevrene.delete(String(cesta)); rcZmena(v, cesta); }
  else {
    if (!rucniCenaMaZdroj(rucniCenaZaznam(v.data, cesta)) && typeof hlaska === 'function')
      hlaska('Cenu z nabídky nejde potvrdit bez zdroje: ' + RC_ZDROJ_HLASKA + '. '
        + (typeof rucniCenaCastkaRadku === 'function' && rucniCenaCastkaRadku(cesta) ? 'Bez zdroje nejde nabídku vytisknout.' : 'Bez zdroje ji musí schválit nadřízený (záložka Schvalování).'));
    render();
  }
}
function rcVrat(cesta) {
  if (rcStop()) return;
  const v = rcVarianta(); if (!v || !v.data) return;
  const dn = rcDnesniF(v);
  if (rucniCenaVrat(v.data, cesta, dn ? dn(cesta) : undefined)) { RC_UI.otevrene.delete(String(cesta)); rcZmena(v, cesta); }
}
/* Štítky „cena dle nabídky" / „vlastní cena" u příplatku (S13, J. V.
 * 16. 10. 2026). Příznak se bere z PLATNÉHO ceníku (DEFAULT_CENIK = platný
 * po progPouzij) — týž zdroj, ze kterého ho bere server; ceník varianty ho
 * nesmí přidat. „Vlastní cena" = cena v zakázce se liší od orientační
 * z platného ceníku. Do tisku nejdou. */
function dleNabidkyStitky(x) {
  if (!x || x.vlastni || !x.cenaPath || typeof cenikDleNabidkyJe !== 'function') return '';
  if (typeof DEFAULT_CENIK === 'undefined' || !cenikDleNabidkyJe(DEFAULT_CENIK, x.cenaPath)) return '';
  const orient = +cenikGet(DEFAULT_CENIK, x.cenaPath) || 0;
  const vlastni = Math.abs((+x.cena || 0) - orient) > 1e-9;
  return ` <span class="pill ok noprint dle-nabidky" title="cenu zadáváte podle nabídky — ruční cena není odchylka od ceníku, schválení nepotřebuje; z ceníku se předvyplňuje orientační cena">cena dle nabídky</span>`
    + (vlastni ? ` <span class="pill warn noprint vlastni-cena" title="cena se liší od orientační ceny z ceníku (${esc(fmt(orient))})">vlastní cena</span>` : '');
}
function vypnutoHtml(r) {
  return (typeof radekVypnutyNulou === 'function' && radekVypnutyNulou(r))
    ? ` <span class="pill vyp noprint" title="${esc(VYPNUTO_POPIS)}">vypnuto (množství 0)</span>` : '';
}
/* Třída řádku. Ztlumuje se BARVOU textu, ne opacity — opacity rodiče se
 * násobí na potomky a zesvětlila by i zaškrtávátka admin sloupců (týž nález
 * jsme měli u .vyrazeno i u .nezahrnuto). */
function vypnutoTrida(r) {
  return (typeof radekVypnutyNulou === 'function' && radekVypnutyNulou(r)) ? ' vypnuto-nulou' : '';
}

function radekKalk(r, sekceKey) {
  const { admin, showCost } = kalkSloupce();
  const key = radekKey(r);
  const dz = admin ? ` ondragover="dragOver(event)" ondrop="dragDrop(event,'${sekceKey}','${keyAttr(key)}')"` : '';
  /* Vlastní položku smí upravit i ten, kdo ji směl přidat (19. 8. 2026,
   * právo kalk.pridatPolozku) — jinak by obchodník přidal řádek, který sám
   * nedokáže pojmenovat ani ocenit. Jednotková cena vlastní položky se mu
   * ukazuje přímo u názvu (nákladové sloupce nevidí). */
  /* Trvalý řádek z ceníku (kid) — jednotkovou cenu mění jen admin (#374 /
   * B114, 6. 10. 2026; server ji roli bez práva sloupce.naklad proti uložené
   * verzi a katalogu nepustí). Obchodník u něj smí množství a smazání jen
   * v této zakázce — stejně jako u trvalých řádků PROJ. Do 6. 10. tu cena
   * trvalé položky šla obchodníkovi přepsat (u volitelných ne). */
  const vlastniEd = !admin && r.vlastni && !r.kid && smiZobrazit('kalk.pridatPolozku');
  const trvalaEd = !admin && r.vlastni && !!r.kid && smiZobrazit('kalk.pridatPolozku');
  let c = `<td style="white-space:normal">${admin
    ? `<div class="vol-name">${gripHtml(r, sekceKey)}${bunkaNazev(r, sekceKey)}${bezCenyHtml(r)}${vypnutoHtml(r)}${rcStitek(r)}</div>`
    : vlastniEd
      ? `<input type="text" class="nazev-ed" style="width:55%" value="${esc(r.nazev)}" onchange="vlastniSet('${escJs(r.sekce)}', ${r.idx}, 'nazev', this.value)">
         à <input ${CISLO_POLE} step="any" min="0" style="width:96px" value="${+(+r.cena).toFixed(2)}" title="jednotková cena této položky (jen pro tuto zakázku)"
           onchange="vlastniSet('${escJs(r.sekce)}', ${r.idx}, 'cena', this.value)"> Kč
         <button class="mini noprint" title="odebrat vlastní položku" onclick="vlastniDel('${escJs(r.sekce)}', ${r.idx})">✕</button>`
      : esc(r.nazev) + poznHtml(r) + bezCenyHtml(r) + vypnutoHtml(r) + rcStitek(r)
        + (trvalaEd ? ` <button class="mini noprint" title="smazat trvalou položku jen v této zakázce" onclick="vlastniDel('${escJs(r.sekce)}', ${r.idx})">✕</button>` : '')}</td>`;
  c += `<td style="white-space:nowrap">${(admin || vlastniEd || trvalaEd) ? bunkaMnozstvi(r) : num(r.mnozstvi, 3)}</td>`;
  if (admin) c += `<td style="white-space:nowrap">${bunkaCena(r)}</td>`;
  if (showCost) c += `<td>${fmt(r.naklad)}</td><td>${fmt(r.marze)}</td>`;
  c += `<td>${fmt(r.sMarzi)}</td>`;
  if (admin) c += adminKoncBunky(r, sekceKey);
  return `<tr${dz} class="${vypnutoTrida(r).trim()}">${c}</tr>` + rpPodRadek(r, kalkSloupce().NC) + rcRadekPod(r, kalkSloupce().NC);
}
function radekPridat(sekceKey, popis) {
  const { NC } = kalkSloupce();
  return `<tr class="pridat noprint"><td colspan="${NC}"><button class="mini" onclick="vlastniAdd('${sekceKey}')">+ ${popis}</button></td></tr>`;
}
/* Sjednocený řádek přidávání (zadání 19. 8. 2026 večer): v KAŽDÉ sekci
 * kalkulace stojí vedle sebe
 *   „+ přidat položku"        — obchodník, vedoucí i admin (právo
 *                               kalk.pridatPolozku); řádek jen této zakázky,
 *   „+ přidat položku trvale" — JEN administrátor; zapíše položku do
 *                               ceníku (katalogu), takže platí pro všechny
 *                               budoucí zakázky,
 * a v Hrubé OCK navíc historické „+ přidat atypickou položku (práce navíc)"
 * — funkčně beze změny, jen vizuálně ve stejném řádku vedle obou tlačítek. */
function radekPridatSekce(sekceKey) {
  const { NC } = kalkSloupce();
  const admin = jeAdmin();
  const btns = [];
  if (admin || smiZobrazit('kalk.pridatPolozku'))
    btns.push(`<button class="mini" title="vlastní řádek jen této zakázky" onclick="vlastniAdd('${sekceKey}')">+ přidat položku</button>`);
  /* „+ přidat položku trvale" z kalkulace ZMIZELO 1. 9. 2026 (pokyn J. V.:
   * „nově už budeme trvalé položky přidávat pouze v cenících"). Důvod je
   * pořádek ve zdroji pravdy: trvalá položka je ceníková věc a měnit ceník
   * uprostřed počítání nabídky svádí k tomu udělat to omylem. Přidává se
   * v záložce Ceník nákladů tlačítkem „+ přidat trvalou položku do sekce"
   * — sekce ceníku jsou tytéž jako sekce kalkulace. */
  /* Tlačítko „+ přidat atypickou položku (práce navíc)" bylo z Hrubé OCK
   * ODEBRÁNO 20. 8. 2026 na pokyn J. V. — od sjednocení přidávání (19. 8.)
   * dělalo totéž co „+ přidat položku", jen řádek posílalo do sekce atyp.
   * Sekce `atyp` v zadání i ve výpočtu zůstává beze změny (nese předvyplnění
   * ATYP a starší zakázky s atypickými řádky se počítají dál) — zmizelo jen
   * tlačítko, kterým se nové řádky zakládaly. */
  if (!btns.length) return '';
  return `<tr class="pridat noprint"><td colspan="${NC}">${btns.join(' ')}</td></tr>`;
}
/* „+ přidat položku trvale" (jen admin): rovnou do katalogu ceníku, odkud se
 * propíše do této i každé nové zakázky (existující mechanismus vlastniDoCeniku
 * / katalogPridejVc — stejná cesta jako tlačítko + v záložce Ceník). */
function vlastniAddTrvale(sekce) {
  if (!jeAdmin()) return;
  katalogPridejVc(KATALOG, Z, sekce, { nazev: 'Nová položka', mnozstvi: 1, cena: 0 });
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}
function sumRadek(cls, label, sum, rows) {
  const { admin, showCost, adminExtra } = kalkSloupce();
  /* Kolik položek sekce je vypnutých nulou — ať je to vidět i u SBALENÉ
   * sekce, kde se jednotlivé řádky nekreslí (zadání J. V. 4. 9. 2026). */
  const vyp = (typeof vypnutychVSekci === 'function') ? vypnutychVSekci(rows) : 0;
  const pozn = vyp ? ` <span class="note" style="font-weight:400">· ${vyp} ${
    vyp === 1 ? 'položka vypnuta' : (vyp < 5 ? 'položky vypnuty' : 'položek vypnuto')}</span>` : '';
  let c = `<td>${label}${pozn}</td><td></td>`;
  if (admin) c += `<td></td>`;
  if (showCost) c += `<td>${fmt(sum.naklad)}</td><td>${fmt(sum.marze)}</td>`;
  c += `<td>${fmt(sum.sMarzi)}</td>`;
  c += '<td class="admincol"></td>'.repeat(adminExtra);
  return `<tr class="${cls}">${c}</tr>`;
}
function tbl(rows, sum, nazevSekce, sekceKey) {
  const { admin, spravce, NC } = kalkSloupce();
  /* Režim sekce (19. 8. 2026 večer): skrytou sekci obchodník/vedoucí vůbec
   * nedostane (počítá se dál!), srolovaná ukáže jen nadpis + CELKEM a jde
   * rozbalit. Administrátor vidí vždy vše a v nadpisu má select s volbou. */
  const rezim = sekceRezim('ock', sekceKey);
  if (rezim === 'skryt') return '';
  const sbaleno = sekceSbalena('ock', sekceKey);
  const vpravo = admin ? sekceRezimSelect('ock', sekceKey)
    : (rezim === 'srolovat' ? sekceRozbalBtn('ock', sekceKey) : '');
  rows = serazSekci(rows, sekceKey);
  if (!spravce) rows = rows.filter(r => !jeSkryta(radekKey(r)));  // skryté vidí jen ten, kdo je umí odkrýt
  // id řádku s názvem sekce = cíl kotvy v klouzající liště (kalkLista)
  return `<tr class="sechd" id="ock-sek-${sekceKey}"><td colspan="${NC}"><div style="display:flex;align-items:center;gap:12px"><span style="flex:1">${nazevSekce}</span>${vpravo}</div></td></tr>` +
    (sbaleno ? '' : rows.map(r => radekKalk(r, sekceKey)).join('')) +
    /* ATYP má vlastní sekci v zadání i v ceníku, ale v kalkulaci a v nabídce
     * spadá do HRUBÉ OCK – zákazník má vidět jednu ocelovou konstrukci, ne
     * účet za „něco navíc". Tlačítko je proto tady, ne ve vlastní tabulce (#7).
     * Od 19. 8. 2026 večer jsou všechna přidávací tlačítka sekce v JEDNOM
     * řádku (radekPridatSekce): položku / položku trvale / atypickou. */
    (sbaleno ? '' : radekPridatSekce(sekceKey)) +
    sumRadek('sectot', nazevSekce + ' CELKEM', sum, rows);
}
/* Volitelné položky – zaškrtávátkem přímo v hlavním sloupci (jako příplatky) */
function tblVolitelne(katalog, sum) {
  const { admin, spravce, showCost, NC } = kalkSloupce();
  /* režim sekce (19. 8. 2026 večer) — viz tbl() */
  const rezimV = sekceRezim('ock', 'volitelne');
  if (rezimV === 'skryt') return '';
  const sbalenoV = sekceSbalena('ock', 'volitelne');
  const vpravoV = admin ? sekceRezimSelect('ock', 'volitelne')
    : (rezimV === 'srolovat' ? sekceRozbalBtn('ock', 'volitelne') : '');
  let rows = serazSekci(katalog, 'volitelne');
  /* NÁLEZ 20. 8. 2026 (J. V.): obchodník tu neměl zaškrtávátka a viděl JEN
   * položky, které už zahrnuté byly — nemohl tedy žádnou přidat ani ubrat,
   * a v seznamu mu chyběly i položky, které měl podle sloupce Viditelné
   * vidět. Filtr `r.zahrnuto` byl chybný: zahrnutí je VOLBA OBCHODNÍKA
   * (levé zaškrtávátko), kdežto co vůbec smí vidět, řídí výhradně sloupec
   * Viditelné (jeSkryta) — ten nastavuje vedoucí nebo admin vpravo.
   * Teď tedy: uživatel vidí všechny NESKRYTÉ položky a každou si může
   * zaškrtnout; sloupce Viditelné a Výchozí zůstávají jen administrátorovi
   * (3. 9. 2026 — dřív je viděl každý s právem `sloupce.naklad`). */
  if (!spravce) rows = rows.filter(r => !jeSkryta(radekKey(r)));
  if (sbalenoV) rows = [];
  return `<tr class="sechd" id="ock-sek-volitelne"><td colspan="${NC}"><div style="display:flex;align-items:center;gap:12px"><span style="flex:1">VOLITELNÉ POLOŽKY DO ZÁKLADNÍ CENY <span class="note" style="font-weight:400">(zaškrtnuté se počítají do základní ceny)</span></span>${vpravoV}</div></td></tr>` +
    rows.map(r => {
      const key = radekKey(r);
      const dz = admin ? ` ondragover="dragOver(event)" ondrop="dragDrop(event,'volitelne','${keyAttr(key)}')"` : '';
      let c;
      if (admin) {
        const chk = r.vlastni ? '<span class="vol-spacer"></span>'
          : `<input type="checkbox" ${r.zahrnuto ? 'checked' : ''} onchange="volitelneToggle('${escJs(r.key)}', this.checked)" title="zahrnout do základní ceny">`;
        c = `<td style="white-space:normal"><div class="vol-name">${gripHtml(r, 'volitelne')} ${chk}${bunkaNazev(r, 'volitelne')}${vypnutoHtml(r)}</div></td>`;
        c += `<td style="white-space:nowrap">${bunkaMnozstvi(r)}</td><td style="white-space:nowrap">${bunkaCena(r)}</td>`;
      } else {
        /* Vlastní volitelnou položku smí upravit i ten, kdo ji směl přidat
         * (19. 8. 2026, právo kalk.pridatPolozku) — stejné pravidlo jako
         * v ostatních sekcích (radekKalk). Trvalé (kid) upravuje jen admin. */
        const vlEdV = r.vlastni && !r.kid && smiZobrazit('kalk.pridatPolozku');
        /* Zaškrtávátko „počítat do základní ceny" má i obchodník (20. 8. 2026).
         * Vlastní řádek zakázky se nezaškrtává — ten se počítá vždycky,
         * proto jen mezera, aby text řádků lícoval. */
        const chkU = r.vlastni ? '<span class="vol-spacer"></span>'
          : `<input type="checkbox" ${r.zahrnuto ? 'checked' : ''} onchange="volitelneToggle('${escJs(r.key)}', this.checked)" title="zahrnout do základní ceny"> `;
        c = vlEdV
          ? `<td style="white-space:normal">${chkU}<input type="text" class="nazev-ed" style="width:55%" value="${esc(r.nazev)}" onchange="vlastniSet('volitelne', ${r.idx}, 'nazev', this.value)">
               à <input ${CISLO_POLE} step="any" min="0" style="width:96px" value="${+(+r.cena).toFixed(2)}" title="jednotková cena této položky (jen pro tuto zakázku)"
                 onchange="vlastniSet('volitelne', ${r.idx}, 'cena', this.value)"> Kč
               <button class="mini noprint" title="odebrat vlastní položku" onclick="vlastniDel('volitelne', ${r.idx})">✕</button></td>
             <td style="white-space:nowrap"><input ${CISLO_POLE} step="any" min="0" style="width:86px" value="${+(+r.mnozstvi).toFixed(3)}" onchange="vlastniSet('volitelne', ${r.idx}, 'mnozstvi', this.value)"></td>`
          : `<td style="white-space:normal">${chkU}${esc(r.nazev) + poznHtml(r) + vypnutoHtml(r)}</td><td style="white-space:nowrap">${num(r.mnozstvi, 3)}</td>`;
      }
      /* NEZAŠKRTNUTÝ ŘÁDEK NEUKAZUJE ČÁSTKU (16. 9. 2026, nález J. V.:
       * „volitelné položky nám zřejmě také stále nefungují podle
       * zaškrtávátek").
       *
       * Jádro spočítá každou položku katalogu bez ohledu na zaškrtnutí —
       * do součtu pustí jen zaškrtnuté, ale samotný řádek si svou částku
       * nese pořád. U většiny položek to nebylo vidět náhodou: mají
       * množství 0, takže se stejně vypsala nula. Lešení má ale FIXNÍ
       * část, a tak u odškrtnutého řádku svítilo 20 000 Kč, přestože se
       * nikam nepočítalo. Vypadalo to, že zaškrtávátko nefunguje.
       *
       * Pomlčka místo nuly je záměr: nula by tvrdila „tahle položka nic
       * nestojí", což není pravda — jen se nepočítá SEM. Kolik stojí, se
       * dozvíte v Příplatcích, kam odškrtnutá položka spadne. Stejnou
       * pomlčku ze stejného důvodu ukazuje i opačný případ v tabulce
       * příplatků (priplatkyZakladniCena). Množství a jednotková cena
       * v řádku zůstávají, takže je pořád z čeho odhadnout dopad. */
      const castka = (x) => r.zahrnuto ? fmt(x) : '—';
      if (showCost) c += `<td>${castka(r.naklad)}</td><td>${castka(r.marze)}</td>`;
      c += `<td>${castka(r.sMarzi)}</td>`;
      if (admin) c += adminKoncBunky(r, 'volitelne');
      /* Ztlumení nezahrnuté položky řídí třída, ne inline opacity (20. 8.
       * 2026): opacity rodiče se násobila i na zaškrtávátka admin sloupců
       * a ta pak vypadala „světle modře“ — stejný nález jako u .vyrazeno. */
      /* Tři různé stavy vedle sebe: nezahrnutá do základní ceny × vypnutá
       * nulou. Můžou nastat oba naráz, proto se třídy skládají. */
      const tridy = (r.zahrnuto ? '' : 'nezahrnuto') + vypnutoTrida(r);
      /* Dodatkový text i u volitelných položek (#267) — zadání J. V. mluví
       * o „příplatkových a volitelných položkách“, takže obojí. */
      return `<tr${dz}${tridy.trim() ? ` class="${tridy.trim()}"` : ''}>${c}</tr>`
        + rpPodRadek(r, NC) + popisRadekVol(r, NC);
    }).join('') +
    (sbalenoV ? '' : radekPridatSekce('volitelne')) +
    sumRadek('sectot', 'VOLITELNÉ CELKEM (jen zaškrtnuté)', sum, rows);
}

/* Výběr příplatků, které se propíší do cenové nabídky */
/* ŘÁDEK, KTERÝ SE NENABÍZÍ, SE NESMÍ JEN TAK ZTRATIT (nález J. V. 16. 9. 2026:
 * „myslím, že mi u příplatkové výbavy chybí minimálně dva řádky lešení").
 *
 * Lešení je v aplikaci na dvou místech: ve VOLITELNÝCH (je v základní ceně)
 * a v PŘÍPLATCÍCH (zákazník si ho může doobjednat). Aby se nezapočítalo
 * dvakrát, vypadne z příplatků to, co je zaškrtnuté ve Volitelných —
 * `engine.js` to dělá řádky `v.leseniVnejsi ? null : mkPrip(...)`.
 *
 * Věcně je to správně a nic se tím neztrácí. Jenže řádek prostě ZMIZÍ a nikde
 * není poznat proč: v ceníku variant se z ničeho nic nedá najít položka, která
 * tam včera byla. Vysvětlující věta pod tabulkou to říkala obecně, což při
 * hledání konkrétní položky nepomůže.
 *
 * Tenhle řádek proto vyjmenuje, CO PRÁVĚ TEĎ vypadlo a kam se pro to jít
 * podívat. Nic nepočítá a do žádného dokumentu nejde — je to jen odpověď na
 * otázku „kde je lešení". */
/* ŘÁDKY, KTERÉ VYPADLY DO VOLITELNÝCH, VIDÍ SPRÁVCE V TABULCE (J. V.
 * 16. 9. 2026: „ty položky by měly být každopádně viditelné minimálně pro
 * administrátora a to nejsou").
 *
 * Ověřeno v prohlížeči na testovacím webu: v matici Výchozí je zveřejněno
 * `ock.leseniHlava=true`, `ock.leseniVnejsi=true`, `ock.sokl=true`
 * a `ock.prechMont=true`, takže tyhle položky patří do základní ceny a jádro
 * je z příplatků správně vynechá. Správce ale kouká do ceníku variant a tři
 * řádky z něj beze stopy zmizí — a nemá kde ověřit, že se to nepočítá
 * dvakrát, ani z čeho se ta částka skládá.
 *
 * Řádky se proto vypisují znovu, ale ZTLUMENÉ a bez zaškrtávátka Nabídka:
 * jsou to údaje, ne položky. Do `r.priplatky` nepatří, takže se do žádného
 * součtu ani dokumentu nepromítnou — dvojí započtení tudy nehrozí. Vidí je
 * jen správce; obchodníkovi by v ceníku pro zákazníka jen překážely, tomu
 * stačí věta pod tabulkou. */
function priplatkyZakladniCena(r, col) {
  if (!col.admin) return '';
  const kat = (r && r.volitelneKatalog) || [];
  /* Katalog je už profiltrovaný podle dostupnosti (jádro do něj nepustí
   * položku, která se u téhle šachty nenabízí), takže stačí `zahrnuto`.
   * Ověřeno v prohlížeči: `dostupne` se do katalogu vůbec nepřenáší —
   * filtrovat na něj by vrátilo prázdno, což se mi napoprvé stalo.
   *
   * `prip` navíc (16. 9. 2026): smysl tohohle bloku je ukázat řádky, které
   * z tabulky příplatků ZMIZELY. Vlastní volitelná položka zakázky tu nikdy
   * nebyla, takže se nemá kde ztratit — vypisovat ji sem by byl jen šum. */
  const v = kat.filter(x => x.zahrnuto && x.prip);
  if (!v.length) return '';
  const sirka = (col.admin ? 1 : 0) + 2 + (col.admin ? 1 : 0) + (col.showCost ? 1 : 0) + 1 + col.adminExtra;
  /* SBALENO (#887, J. V. 9. 12. 2026 na kartě: „Sbalit, rozbalit
   * kliknutím"). Výpis mátl — nadpis „nepočítá se sem" a čtyři ztlumené
   * řádky vypadaly jako příplatky navíc. Ve výchozím stavu je proto jen
   * jeden řádek s počtem; seznam se ukáže po kliknutí a stav drží
   * PRIP_ZAKLAD_ROZBALENO (jen obrazovka, nic se neukládá do zakázky). */
  const n = v.length;
  const slovo = n === 1 ? 'položka je' : (n < 5 ? 'položky jsou' : 'položek je');
  const otevreno = !!PRIP_ZAKLAD_ROZBALENO;
  const hlava = `<tr class="subhead prip-zaklad-hlava noprint" style="cursor:pointer" tabindex="0" role="button"
      aria-expanded="${otevreno ? 'true' : 'false'}" title="${otevreno ? 'sbalit' : 'rozbalit'} seznam"
      onclick="priplatkyZakladniPrepni()" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();priplatkyZakladniPrepni()}">
    <td colspan="${sirka}">${otevreno ? '▾' : '▸'} V ZÁKLADNÍ CENĚ (sekce Volitelné): ${n} ${slovo} zaškrtnut${n === 1 ? 'á' : 'é'} ve Volitelných, proto se jako příplatek ${n === 1 ? 'nenabízí' : 'nenabízejí'}
      <span class="note" style="display:inline;margin:0">— ${otevreno ? 'sbalit' : 'rozbalit'}</span></td></tr>`;
  if (!otevreno) return hlava;
  return hlava
    + v.map(x => {
      const m = (+x.mnozstvi || 0), c = (+x.cena || 0);
      return `<tr class="nezahrnuto">
        <td></td>
        <td>${esc(x.nazev)} <span class="pill mut" title="položka je zaškrtnutá v sekci Volitelné, tedy už v základní ceně">v základní ceně</span></td>
        <td>${num(m, 3)}</td>
        <td>${num(c, 0)}</td>
        ${col.showCost ? `<td>${fmt0(x.naklad)}</td>` : ''}
        <td>—</td>
        ${'<td class="admincol"></td>'.repeat(col.adminExtra)}
      </tr>`;
    }).join('');
}

/* #887: sbalení výpisu „V základní ceně" v příplatcích (jen obrazovka). */
var PRIP_ZAKLAD_ROZBALENO = false;
function priplatkyZakladniPrepni() { PRIP_ZAKLAD_ROZBALENO = !PRIP_ZAKLAD_ROZBALENO; render(); }

function priplatkyVeVolitelnych(r) {
  const kat = (r && r.volitelneKatalog) || [];
  /* Rozhoduje příznak `prip` z jádra (klíč zastupujícího příplatku), ne
   * název. Do 16. 9. 2026 se tu hledalo `/LEŠENÍ/i`, takže věta mlčela
   * o přechodových plechách — ty jsou dvojdomé úplně stejně. Od téhož dne
   * jsou dvojdomé i háky, zábradlí a sokl; podle názvu by se to muselo
   * dopisovat pokaždé znovu a na jedno by se zapomnělo. */
  const skryte = kat.filter(x => x.zahrnuto && x.prip);
  if (!skryte.length) return '';
  /* Názvy se spojí NEJDŘÍV a escapují se jedním voláním. Escapovat po
   * položkách a slepit je `</b>, <b>` by bylo stejně bezpečné, ale statický
   * hlídač v test_escape.js vidí jen vnější výraz — a `join()` mu bezpečný
   * nepřipadá. Obejít ho zápisem do PROVERENO kvůli tučnému písmu nestojí za
   * to: hlídač, který má výjimky pro kosmetiku, přestane být hlídačem. */
  const nazvy = esc(skryte.map(x => x.nazev).join(', '));
  const jedna = skryte.length === 1;
  return `<div class="note" style="margin-top:6px">V příplatcích se nenabízí
    <b>${nazvy}</b> — ${jedna ? 'tahle položka je zaškrtnutá' : 'tyhle položky jsou zaškrtnuté'}
    v sekci <b>Volitelné</b>, tedy už v základní ceně. Odškrtnutím tam se
    ${jedna ? 'vrátí' : 'vrátí'} sem jako příplatek.</div>`;
}

/* MATERIÁL A MONTÁŽ PŘECHODOVÝCH PLECHŮ JEDNÍM STISKEM (D5, rozhodnutí
 * J. V. 19. 11. 2026). Zaškrtnutí i odškrtnutí MATERIÁLU v příplatcích
 * nese s sebou montáž — plechy se bez montáže nabízejí výjimečně. Montáž
 * jde potom samostatně odškrtnout (provede ji stavební dodavatel)
 * i samostatně zaškrtnout bez materiálu; klik na montáž materiálem nehne.
 * Je to chování obrazovky, ne výpočtu: uložené `priplatkyVynechat` se
 * nepřepisuje, dokud na materiál nikdo neklikne, a zámek varianty stojí
 * před funkcí (zamek_ui.js), takže odeslaná nabídka se nezmění. */
function priplatekNabidka(key, zahrnout) {
  if (!Z.priplatkyVynechat) Z.priplatkyVynechat = [];
  /* Páry „materiál → montáž" (jen tenhle jeden; jiné páry příplatků nejsou). */
  const pary = { prechMat: ['prechMont'] };
  const klice = [key].concat(pary[key] || []);
  Z.priplatkyVynechat = Z.priplatkyVynechat.filter(k => klice.indexOf(k) < 0);
  if (!zahrnout) Z.priplatkyVynechat.push(...klice);
  if (key === 'leseniHlava') Z.leseniHlavaRucne = true;   // #546, viz volitelneToggle
  render();
}
/* Vlastní příplatkové položky */
function priplatekVlastniAdd() { if (!Z.priplatkyVlastni) Z.priplatkyVlastni = []; Z.priplatkyVlastni.push({ nazev: 'Nový příplatek', mnozstvi: 1, cena: 0 }); aktivniVarianta(ZAK).upraveno = new Date().toISOString(); render(); }
async function priplatekVlastniDel(i) {
  const p = Z.priplatkyVlastni[i];
  if (p && p.kid) {
    if (!await potvrd('Příplatek „' + p.nazev + '" je trvalý (z ceníku).\n\nSmazat jen v této zakázce?\nV ceníku a v nových nabídkách zůstane.')) return;
    katalogZapamatujOdebrani(Z, p);
  }
  Z.priplatkyVlastni.splice(i, 1);
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}
/* „+ přidat položku trvale" u příplatků (19. 8. 2026): rovnou do katalogu
 * ceníku (sekce priplatky) – stejná cesta jako 📌 u existujícího řádku. */
function priplatekVlastniAddTrvale() {
  if (!jeAdmin()) return;
  katalogPridejVc(KATALOG, Z, 'priplatky', { nazev: 'Nový příplatek', mnozstvi: 1, cena: 0 });
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}
/* vlastní příplatek uložit natrvalo do ceníku */
function priplatekDoCeniku(i) {
  katalogUloz(KATALOG, Z, 'priplatky', i);
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}
function priplatekVlastniSet(i, k, v) {
  const p = Z.priplatkyVlastni[i];
  if (!p) return;
  if (k !== 'nazev' && typeof zaporneOdmitni === 'function' && zaporneOdmitni(v)) return;   // B111
  const puvodni = p.nazev;
  p[k] = k === 'nazev' ? v : +v;
  if (k === 'nazev' && puvodni && puvodni !== p.nazev) prepisyPrejmenuj(Z, puvodni, p.nazev);
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}

/* ---------- sirotčí ruční přepisy (#4) ----------
 * Přepis množství / ceny / názvu je klíčovaný názvem položky. Když položka
 * z výpočtu zmizí nebo se přejmenuje mimo hlídané cesty (import staršího
 * souboru, ruční úprava JSONu, změna ceníku ve starší verzi), přepis zůstane
 * v datech, ale už se na nic nenaváže – navenek to vypadá, že se ruční úprava
 * ztratila. Kartu ukazujeme jen administrátorovi a úklid je vždy jeho vědomé
 * rozhodnutí: sirotek může být dočasný (položka je jen vypnutá nastavením
 * šachty a po přepnutí se vrátí i s přepisem). */
async function sirotciUklidVse() {
  let r; try { r = vypocetSachtyAkt(); } catch (e) { return; }
  const s = prepisySirotci(Z, r.nazvyPolozek);
  if (!s.length) return render();
  if (!await potvrd('Smazat ' + s.length + ' nepoužitý ruční přepis/y?\n\nTýká se jen přepisů, které v tomto výpočtu nemají odpovídající položku. Vrátit zpět to lze tlačítkem „Zpět“ (Ctrl+Z).')) return;
  prepisyUklid(Z, s);
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}
function sirotekUklid(mapa, klic) {
  prepisyUklid(Z, [{ mapa, klic }]);
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}
function sirotciKarta(r) {
  if (!jeAdmin()) return '';
  const s = prepisySirotci(Z, r.nazvyPolozek);
  if (!s.length) return '';
  const radky = s.map(x => `<tr>
      <td style="white-space:normal">${esc(x.klic)}</td>
      <td>${esc(x.popis)}</td>
      <td style="white-space:nowrap">${esc(prepisHodnotaText(x))}</td>
      <td class="noprint"><button class="mini" title="smazat tento přepis" onclick="sirotekUklid('${escJs(x.mapa)}', '${escJs(x.klic)}')">✕</button></td>
    </tr>`).join('');
  return card(`Nepoužité ruční přepisy (${s.length})`,
    `<div class="note">Tyto ruční úpravy jsou uložené u položek, které se v aktuálním výpočtu nevyskytují –
       typicky proto, že se položka přejmenovala nebo ji vyřadilo jiné nastavení šachty. <b>Na výslednou cenu
       nemají vliv.</b> Pokud jde o položku, která se sem ještě vrátí, nechte je být; jinak je můžete uklidit.</div>
     <table><tr><th>Položka (klíč přepisu)</th><th>Druh přepisu</th><th>Hodnota</th><th class="noprint"></th></tr>
       ${radky}</table>
     <div class="noprint" style="margin-top:8px"><button class="mini" onclick="sirotciUklidVse()">Uklidit všechny nepoužité přepisy</button></div>`);
}

function renderOutputs() {
  RC_UI.vykresleno = new Set();   // řádek ruční ceny (#561) jen pod prvním řádkem s danou cestou
  let r, rS;
  try { r = vypocetAkt(); rS = (typeof vsKalkVysledek === 'function') ? vsKalkVysledek(r) : r; RP_UI.rS = rS; RP_UI.vs = !!(r && Array.isArray(r.sachty) && r.sachty.length); }
  catch (e) {
    const elS = document.getElementById('kalk-souhrn'); if (elS) elS.innerHTML = '';
    document.getElementById('outputs').innerHTML = `<div class="card"><div class="body neg">Chyba výpočtu: ${esc(e.message)}</div></div>`; return; }
  // štítek režimu výpočtu se obnovuje v render() (viz renderRezimPill v common.js),
  // aby zůstal správný i tehdy, když výpočet spadne a tahle funkce skončí dřív
  /* VS #570: `r` = celá varianta (hlavička ceny, sleva, zaokrouhlení),
   * `rS` = tabulky kalkulace — otevřená šachta, nebo pohled Součet (jen ke
   * čtení). Bez víc šachet je rS === r. */
  const s = rS.souctySekci;
  /* Detail mezivýpočtů a nepoužité přepisy popisují jednu šachtu (i v Součtu). */
  const rD = (typeof vsDetailVysledek === 'function') ? vsDetailVysledek(r) : r;
  RC_UI.lak = rD && rD.lakovani ? rD.lakovani : null;   // #666: srovnání s výpočtem z ceníku (jen právo nákladů)
  const o = rD.odvozene, p = rD.parametry;
  const vsRez = (x) => (typeof vsRezervaPopis === 'function') ? vsRezervaPopis(x)
    : (Z.rezervaZakladPct ? `REZERVA (${num(Z.rezervaZakladPct * 100)} %)` : '');
  const vsF = (fn, ...a) => (typeof window !== 'undefined' && typeof window[fn] === 'function') ? window[fn](...a) : '';

  const col = kalkSloupce();
  // hodnoty hlavičky – zohlední schválenou slevu (jinak podíl 0)
  // koncovou cenu skládá zaokrouhleni.js (#38), ať hlavička ukazuje totéž co nabídka
  const cn = (typeof cenaNabidkyOck === 'function') ? cenaNabidkyOck(r, SL, ZO) : null;
  const podil = cn ? cn.slevaPct : ((typeof slevaPodil === 'function') ? slevaPodil(SL) : 0);
  const zaklad = r.souhrn.zakladCena;
  const slevaKc = cn ? cn.slevaKc : zaklad * podil;
  const cenaPoSleve = cn ? cn.cena : zaklad - slevaKc;
  const _dph = cenaSDph(cenaPoSleve, C.dph), dphKc = _dph.dphKc, celkemSDph = _dph.sDph;   // #14 krok 1
  const naklad = r.souhrn.zakladNaklad, hrubyZisk = cenaPoSleve - naklad;
  const marze = cenaPoSleve > 0 ? hrubyZisk / cenaPoSleve : 0;
  const kv = NAST.kpiViditelne || {};
  /* Ukazatele Náklad / Hrubý zisk / Marže řídí právo `kpi.marze` z matice
   * zobrazení (oprava 22. 8. 2026, hlášení J. V.: obchodník je v náhledu viděl,
   * protože se do té doby ptaly na `sloupce.naklad` — jiné právo, které má
   * obchodník kvůli přirážce položek). Zaškrtávátko u ukazatele je ruční
   * výjimka pro všechny („zviditelnit pro běžného uživatele") a smí ho jen
   * skutečný administrátor — ne kdokoli se sloupci nákladů. */
  const kpiAdmin = zobrazeniRole() === 'Administrátor';
  /* Administrátor se od #539 řídí svým sloupcem matice (výchozí = vidí);
   * ruční výjimka kv[k] je pro ostatní, správci ukazatel nevrací. */
  const vidKpi = k => kpiAdmin ? smiZobrazit('kpi.marze') : (smiZobrazit('kpi.marze') || kv[k]);
  const kpiChk = k => kpiAdmin ? `<input type="checkbox" class="kpi-chk" ${kv[k] ? 'checked' : ''} onchange="kpiVidSet('${k}', this.checked)" title="zviditelnit pro běžného uživatele">` : '';
  const kpiLine = (k, label, val) => vidKpi(k)
    ? `<div class="kpi-line"><span class="kl">${label}${kpiChk(k)}</span><span class="kv">${val}</span></div>` : '';
  const pct = x => (Math.round(x * 1000) / 10).toLocaleString('cs-CZ') + ' %';
  const box3 = kpiLine('naklad', 'Náklad', fmt0(naklad)) + kpiLine('hrubyZisk', 'Hrubý zisk', fmt0(hrubyZisk));
  const box4 = kpiLine('sleva', 'Poskytnutá sleva', pct(podil)) + kpiLine('marze', 'Marže', pct(marze));
  /* Obchodní zaokrouhlení (#38) vidí každý – je to cena, ne náklad. Ukazuje se
   * jen když opravdu něco změnilo, jinak by hlavička nesla prázdný řádek. */
  const zaokrLine = (cn && cn.zaokrKc && typeof zaokrKc === 'function')
    ? `<div class="kpi-line"><span class="kl">Obchodní zaokrouhlení</span><span class="kv">${esc(zaokrKc(cn.zaokrKc))}</span></div>`
      + `<div class="kpi-line"><span class="kl">Cena nabídky bez DPH</span><span class="kv">${fmt0(cenaPoSleve)}</span></div>`
    : '';
  const hlava = `<div class="kalk-title">${ZAK.cislo ? `<span class="kt-cislo">${esc(ZAK.cislo)}</span>` : ''}${esc(ZAK.nazevAkce || 'Bez názvu akce')}</div>
  ${typeof stranaNulovanaStitek === 'function' ? stranaNulovanaStitek('ock') : ''}
  <div class="grand">
    <div class="kpi main"><div class="l">Základní cena bez DPH</div><div class="v">${fmt0(zaklad)}</div>${kpiEurHtml(zaklad, aktivniVarianta(ZAK), C.kurzEurKc)}</div>
    <div class="kpi kpi-multi">
      ${zaokrLine}
      <div class="kpi-line"><span class="kl">DPH ${Math.round(C.dph * 100)} %</span><span class="kv">${fmt0(dphKc)}</span></div>
      <div class="kpi-line"><span class="kl">Celkem s DPH</span><span class="kv">${fmt0(celkemSDph)}</span></div>
    </div>
    ${box3 ? `<div class="kpi kpi-multi">${box3}</div>` : ''}
    ${box4 ? `<div class="kpi kpi-multi">${box4}</div>` : ''}
  </div>${vsF('vsRozpisHlavicka', r)}`;

  const thCena = col.admin ? 'Cena vč. přirážky' : 'Cena';
  const adminTh = (col.admin && col.spravce)
    ? '<th class="admincol" title="viditelné pro běžného uživatele">Viditelné</th>'
      + '<th class="admincol" title="výchozí stav položky v NOVÉ zakázce: u volitelných „rovnou v základní ceně“, u ostatních „počítá se“">Výchozí</th>'
    : '';
  const adminTd = '<td class="admincol"></td>'.repeat(col.adminExtra);
  const kalkulace = `<table>
    <tr><th>Položka</th><th>Množství</th>${col.admin ? '<th>Jedn. cena</th>' : ''}${col.showCost ? '<th>Náklad</th><th>Přirážka</th>' : ''}<th>${thCena}</th>${adminTh}</tr>
    ${tbl(rS.sekce.hrubaOck, s.hrubaOck, 'HRUBÁ OCK', 'hrubaOck')}
    ${rS.sekce.mustky ? tbl(rS.sekce.mustky, s.mustky, 'MŮSTKY MEZI BUDOVOU A OCK', 'mustky') : ''}
    ${tbl(rS.sekce.oplasteni, s.oplasteni, 'OPLÁŠTĚNÍ', 'oplasteni')}
    ${tblVolitelne(rS.volitelneKatalog, s.volitelne)}
    ${tbl(rS.sekce.rezie, s.rezie, 'REŽIE', 'rezie')}
    ${vsRez(rS) ? `<tr><td>${vsRez(rS)}</td><td></td>${col.admin ? '<td></td>' : ''}${col.showCost ? `<td>${fmt(rS.rezerva.naklad)}</td><td>${fmt(rS.rezerva.marze)}</td>` : ''}<td>${fmt(rS.rezerva.sMarzi)}</td>${adminTd}</tr>` : ''}
    <tr class="tot"><td>${vsCelkemPopis(rS)}</td><td></td>${col.admin ? '<td></td>' : ''}${col.showCost ? `<td>${fmt(rS.souhrn.zakladNaklad)}</td><td>${fmt(rS.souhrn.zakladMarze)}</td>` : ''}<td>${vsCelkemBunka(rS)}</td>${adminTd}</tr>
  </table>
  ${mustkyOsirelePoznamka(r)}
  ${col.admin ? `<div class="note">Řádky přetáhnete úchopem <b>⠿</b> vlevo (v rámci sekce).${col.spravce ? ` Zaškrtávátko <b>Viditelné</b> určuje,
  zda položku vidí běžný uživatel. Zaškrtávátko <b>Výchozí</b> platí pro <b>nové</b> zakázky, ne pro tuhle:
    u volitelné položky znamená „je rovnou v základní ceně", u ostatních „počítá se". Odškrtnutá položka
    se v každé nové kalkulaci vynechá; otevřená zakázka se tím nemění.` : ''} Název i jednotkovou cenu
  lze přepsat přímo v tabulce (cena s ceníkovou vazbou obousměrně s Ceníkem).</div>` : ''}`;

  const vynech = Z.priplatkyVynechat || [];
  const pripNazev = (x) => {
    const origJs = keyAttr(x.origNazev);
    if (x.vlastni) {
      const i = +String(x.key).split(':')[1];
      const pinP = (!x.kid && jeAdmin())
        ? ` <button class="mini noprint" title="uložit natrvalo do ceníku – bude ve všech nových nabídkách" onclick="priplatekDoCeniku(${i})">📌</button>` : '';
      const trv = x.kid ? ' <span class="pill ok" title="trvalá položka z ceníku">trvalá</span>' : '';
      return `<input type="text" class="nazev-ed" value="${esc(x.nazev)}" onchange="priplatekVlastniSet(${i}, 'nazev', this.value)" title="název příplatku">${trv}${pinP}
        <button class="mini noprint" title="smazat příplatek" onclick="priplatekVlastniDel(${i})">✕</button>`;
    }
    const reset = x.nazevPrepsan ? ` <button class="mini noprint" title="vrátit původní název" onclick="nazevReset('${origJs}')">↺</button>` : '';
    /* Klíč ceníkové položky i u příplatku (2. 9. 2026): řádky kalkulace ho mají
     * od 1. 9., příplatky na něj tehdy zapomněly — a přitom je to jediné místo,
     * kde je vidět, ze které ceníkové položky se cena bere. */
    return `<input type="text" class="nazev-ed" value="${esc(x.nazev)}" onchange="nazevSet('${origJs}', this.value)" title="název příplatku lze přepsat">${reset}${klicChip(x.cenaPath)}${vypnutoHtml(x)}${dleNabidkyStitky(x)}${rcStitek(x)}`;
  };
  /* Množství u příplatku jde od 2. 9. 2026 PŘEPSAT (zadání J. V. po testu
   * Kornpfortstraße): předloha má u některých položek pod čarou nulu, aby se
   * nenabízely, a obchodník se se zákazníkem běžně domluví na jiném počtu.
   * Pole je stejné jako u řádků kalkulace (bunkaMnozstvi) včetně tlačítka ↺,
   * které vrátí vypočtené množství; prázdné pole = platí výpočet. */
  const pripMnozstvi = (x) => {
    if (x.vlastni)
      return `<input ${CISLO_POLE} step="any" min="0" style="width:80px" value="${+(+x.mnozstvi).toFixed(3)}" onchange="priplatekVlastniSet(${+String(x.key).split(':')[1]}, 'mnozstvi', this.value)">`;
    const origJs = keyAttr(x.origNazev);
    return `<input ${CISLO_POLE} step="any" style="width:80px" value="${+(+x.mnozstvi).toFixed(3)}" onchange="mnozstviSet('${origJs}', this.value)" title="množství lze ručně přepsat (prázdné = vypočtené)">`
      + (x.prepsano ? ` <button class="mini noprint" title="vrátit vypočtené množství (${num(x.mnozstviAuto, 3)})" onclick="mnozstviSet('${origJs}', '')">↺</button>` : '');
  };
  const pripCena = (x) => x.vlastni
    ? `<input ${CISLO_POLE} step="any" min="0" style="width:96px" value="${+(+x.cena).toFixed(2)}" onchange="priplatekVlastniSet(${+String(x.key).split(':')[1]}, 'cena', this.value)">`
    : (x.cenaPath
        ? `<input ${CISLO_POLE} step="any" style="width:96px" value="${+(+x.cena).toFixed(2)}" onchange="set('${escJs(x.cenaPath)}', +this.value)" title="jedn. cena z ceníku – propíše se i do Ceníku (obousměrně)">`
        : fmt(x.cena));
  const pripHlava = (col.admin ? '<th title="zaškrtnuté položky se propíší do cenové nabídky">Nabídka</th>' : '')
    + '<th>Položka</th><th>Množství</th>' + (col.admin ? '<th>Jedn. cena</th>' : '')
    + (col.showCost ? '<th>Náklad</th>' : '') + '<th>Cena vč. přirážky</th>'
    + ((col.admin && col.spravce)
      ? '<th class="admincol" title="viditelné pro běžného uživatele">Viditelné</th>'
        + '<th class="admincol" title="výchozí stav sloupce Nabídka v NOVÉ zakázce">Výchozí</th>' : '');
  /* Dodatkový text pod příplatkem (#267) — táž funkce jako u volitelných. */
  const popisRadek = (x, cols) => popisRadekHtml(x, cols);
  const pripRadek = (x) => {
    let c = '';
    if (col.admin) c += `<td style="text-align:center"><input type="checkbox" ${vynech.includes(x.key) ? '' : 'checked'}
        onchange="priplatekNabidka('${keyAttr(x.key)}', this.checked)" title="propsat do cenové nabídky"></td>`;
    c += `<td style="white-space:normal">${col.admin ? pripNazev(x) : esc(x.nazev) + vypnutoHtml(x) + dleNabidkyStitky(x) + rcStitek(x)}${vsF('vsSachtyPopis', x)}</td>`;
    c += `<td style="white-space:nowrap">${col.admin ? pripMnozstvi(x) : num(x.mnozstvi, 3)}</td>`;
    if (col.admin) c += `<td style="white-space:nowrap">${pripCena(x)}</td>`;
    if (col.showCost) c += `<td>${fmt(x.naklad)}</td>`;
    c += `<td>${fmt0(x.sMarzi)}</td>`;
    if (col.spravce) {
      c += `<td class="admincol"><input type="checkbox" ${jeSkryta(x.key) ? '' : 'checked'} onchange="viditelnostSet('${keyAttr(x.key)}', this.checked)" title="viditelné pro běžného uživatele"></td>`;
      /* Sloupec Výchozí i u příplatků (21. 8. 2026 večer, zadání J. V.):
       * říká, jestli se příplatek v NOVÉ zakázce propíše do cenové nabídky
       * (sloupec Nabídka vlevo). Vlastní příplatek zakázky ho nemá — ten
       * v nové zakázce vůbec nevznikne. */
      c += `<td class="admincol">${x.vlastni ? ''
        : vychoziPolozkaChk(ZOBRAZENI_PRIPLATEK + x.key,
          (typeof zobrazeniPriplatekZaklad === 'function') ? zobrazeniPriplatekZaklad(x.key) : true,
          'zaškrtnuto = příplatek jde v NOVÉ zakázce do cenové nabídky (platí pro všechny); '
          + 'otevřená zakázka se nemění')}</td>`;
    }
    const radek = `<tr class="${vypnutoTrida(x).trim()}">${c}</tr>`;
    return radek + rcRadekPod(x, pripCols) + popisRadek(x, pripCols);
  };
  /* Skryté položky vidí ten, kdo je umí odkrýt — tedy administrátor.
   * Vedoucímu s právem na náklady by jinak v tabulce svítily řádky, které
   * nemá jak vrátit zpátky a které v nabídce stejně nejsou. */
  const pripRows = col.spravce ? rS.priplatky : rS.priplatky.filter(x => !jeSkryta(x.key));
  const pripCols = (col.admin ? 1 : 0) + 2 + (col.admin ? 1 : 0) + (col.showCost ? 1 : 0) + 1 + col.adminExtra;
  const prip = `<table>
    <tr>${pripHlava}</tr>
    ${pripRows.map(pripRadek).join('')}
    ${priplatkyZakladniCena(rS, col)}
    ${col.admin ? `<tr class="pridat noprint"><td colspan="${pripCols}">
      <button class="mini" title="vlastní příplatek jen této zakázky" onclick="priplatekVlastniAdd()">+ přidat položku</button></td></tr>` : ''}
    <tr class="tot"><td colspan="${pripCols - 1 - col.adminExtra}">PŘÍPLATKY CELKEM (pokud vše)</td><td>${fmt0(rS === r ? r.souhrn.priplatkyCena : vsPriplatkyCelkem(rS))}</td>${'<td class="admincol"></td>'.repeat(col.adminExtra)}</tr>
  </table>
  ${priplatkyVeVolitelnych(rS)}
  <div class="note">Příplatkové položky jsou ceník variant pro zákazníka – do základní ceny se nezapočítávají.${col.admin ? `
  Název, množství i jedn. cenu lze přepsat (↺ vrátí vypočtené množství), tlačítkem lze přidat vlastní příplatek. Sloupec <b>Nabídka</b> určuje, které
  příplatky se propíší do generované cenové nabídky (sekce II.). Položky zvolené ve „Volitelné" se zde
  automaticky nenabízejí podruhé, aby nedošlo k dvojímu započtení.` : ''}</div>`;

  const det = `
    <table><tr class="subhead"><td colspan="4">Odvozené parametry</td></tr>
    <tr><td>Výška šachty</td><td>${num(o.vyskaSachty, 3)} m</td><td>Výška podlaží</td><td>${num(o.vyskaPodlazi, 3)} m</td></tr>
    <tr><td>Světlá výška nástupiště</td><td>${num(o.svetlaVyska, 3)} m</td><td>Výška prosklené části</td><td>${num(o.vyskaProsklene, 3)} m</td></tr>
    <tr><td>Šířka otvoru š. dveří</td><td>${num(o.sirkaDveri, 3)} m</td><td>Lešení věž / U-dokola</td><td>${num(o.leseniVez, 2)} m / ${num(o.leseniU, 2)} m²</td></tr>
    <tr class="subhead"><td colspan="4">Konstrukce</td></tr>
    <tr><td>Počet rámů</td><td>${esc(p.ramy)}</td><td>Portálové příčníky</td><td>${esc(p.portPricniky)}</td></tr>
    <tr><td>Spojky sloupků</td><td>${esc(p.spojky)}</td><td>Počet čílek (int)</td><td>${esc(p.pocetCilek)}</td></tr>
    <tr class="subhead"><td colspan="4">Materiál</td></tr>
    <tr><td>Profily celkem</td><td>${num(rD.profily.celkemM, 2)} m · ${num(rD.profily.celkemKg, 1)} kg</td>
        <td>Lemování ext</td><td>${num(rD.profily.lemovani.m, 2)} m · ${num(rD.profily.lemovani.kg, 1)} kg</td></tr>
    <tr><td>Konstrukční plechy</td><td>${esc(rD.plechy.ks)} ks · ${num(rD.plechy.kg, 1)} kg</td>
        <td>Terče / lišty</td><td>${esc(rD.dily.terceKs)} ks / ${num(rD.dily.listyBm, 1)} bm</td></tr>
    <tr><td>Oplechování dveří</td><td>${esc(rD.dily.oplDvereKs)} ks · ${num(rD.dily.oplDvereKg, 1)} kg</td>
        <td>Přechodové plechy</td><td>${esc(rD.dily.prechKs)} ks · ${num(rD.dily.prechKg, 1)} kg</td></tr>
    <tr class="subhead"><td colspan="4">Zasklení (rozměr skla ${num(rD.zaskleni.rozmer.sir, 3)}×${num(rD.zaskleni.rozmer.vys, 3)} m)</td></tr>
    <tr><td>Zadní stěna</td><td>${esc(rD.zaskleni.zadni.ks)} ks · ${num(rD.zaskleni.zadni.m2, 2)} m²</td>
        <td>Boční stěny</td><td>${esc(rD.zaskleni.bocni.ks)} ks · ${num(rD.zaskleni.bocni.m2, 2)} m²</td></tr>
    <tr><td>Světlíky</td><td>${esc(rD.zaskleni.svetliky.ks + rD.zaskleni.svetlikyBoky.ks)} ks · ${num(rD.zaskleni.svetliky.m2 + rD.zaskleni.svetlikyBoky.m2, 2)} m²</td>
        <td><b>Zasklení celkem</b></td><td><b>${num(rD.zaskleni.celkemM2, 2)} m²</b></td></tr>
    <tr class="subhead"><td colspan="4">Práce</td></tr>
    <tr><td>Montáž – hodiny navíc</td><td>${num(rD.montaz.hodinyNavicCelkem, 2)} h</td>
        <td>Montáž celkem (4 os.)</td><td>${num(rD.montaz.hodCelkem, 1)} h · ${num(rD.montaz.dni, 1)} dní</td></tr>
    <tr><td>Lakování – lakovna B</td><td>${fmt(rD.lakovani.tomas)}</td><td>Lakování – lakovna</td><td>${fmt(rD.lakovani.lakovna)}</td></tr>
    <tr><td>Spojovací materiál</td><td>${fmt(rD.spojovaci.celkem)}</td><td>Nýtování</td><td>${esc(rD.spojovaci.nytovaniKs)} ks</td></tr>
    </table>`;

  /* Souhrn (základní cena, DPH, náklad, marže) stojí NAD zadáním šachty —
   * rozvržení 3. 8. 2026: souhrn → zadání → dimenze → práce a režie →
   * cenová kalkulace, vše na plnou šířku jako v kalkulaci PROJ. */
  /* INTERNÍ POZNÁMKY STOJÍ HNED POD SOUHRNEM (zadání J. V. 22. 9. 2026).
   *
   * Do 22. 9. visely úplně dole, pod Detailem mezivýpočtů — obchodník k nim
   * musel projet celou kalkulaci a psal proto dál do e-mailu. Teď jsou tam,
   * kam se dívá jako první. Schválně do `kalk-souhrn`, ne do `inputs`:
   * `.inputs .card .body` skládá obsah vlastním gridem pro dvojice
   * popisek/pole a textové pole by se v něm zalomilo do sloupce.
   *
   * Táž karta se vykresluje i v Kalkulaci PROJ (kalk_proj.js) — je to jeden
   * zápisník zakázky, ne dva. */
  const kartaPoznamek = (typeof poznamkyKarta === 'function')
    ? kartaRezim('ock', 'poznamky', 'Interní poznámky k zakázce (netisknou se do nabídky; tisknou se jen na krycím listu)',
                 poznamkyKarta('ock'), 'ock-poznamky')
    : '';
  const elSouhrn = document.getElementById('kalk-souhrn');
  if (elSouhrn) elSouhrn.innerHTML =
    (typeof standardRozpis === 'function' ? standardRozpis() : '')
    + `<div class="card"><div class="body">${hlava}${marzeLista({ cast: 'ock' })}</div></div>`
    + kartaPoznamek;
  document.getElementById('outputs').innerHTML =
    (elSouhrn ? '' : `<div class="card"><div class="body">${hlava}${marzeLista({ cast: 'ock' })}</div></div>`
      + kartaPoznamek) +
    kartaRezim('ock', 'kalkulace', 'Cenová kalkulace', vsF('vsKalkPoznamka', r) + (typeof vsKalkObal === 'function' ? vsKalkObal(r, kalkulace) : kalkulace),
      'ock-kalkulace', false, vsF('vsKalkPrepinac', r)) +
    /* Obě karty mají od 20. 8. 2026 režim sekce (zobrazit/skrýt/srolovat)
     * stejně jako sekce v tabulce kalkulace — dřív ho neměly, ačkoli je
     * obchodník vidí jako úplně stejné bloky. */
    kartaRezim('ock', 'priplatky', 'Příplatkové položky (ceník variant)',
      vsF('vsPriplatkyPoznamka', r) + (typeof vsKalkObal === 'function' ? vsKalkObal(r, prip) : prip), 'ock-priplatky') +
    sirotciKarta(rD) +
    (col.admin ? kartaRezim('ock', 'detailMezivypoctu', 'Detail mezivýpočtů', det, 'ock-detail') : '');
}

function zkontrolujTl(key) {
  /* Tolerantně (#372): u rozměru mimo katalog tloušťku nechá, jak je
   * (neznámý rozměr zůstává vidět a hlídá ho kontrola), u platného dosadí
   * platnou tloušťku jako dřív. */
  const p = Z.profily[key], j = JEKLY[p.dim], tls = j ? Object.keys(j.kg) : [];
  if (tls.length && !tls.includes(String(p.tl))) p.tl = +tls[Math.floor(tls.length / 2)];
  render();
}
