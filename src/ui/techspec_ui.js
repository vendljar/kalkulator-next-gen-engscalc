/* ================= ZÁLOŽKA TECHNICKÁ SPECIFIKACE =================
 * Dokument „Technická specifikace výtahové šachty“ (příloha SoD).
 * Pole s prefill se plní živě z kalkulace OCK; ruční úprava má přednost
 * (badge „ručně“, tlačítko ↺ vrátí automatiku). */

/* ---------- VÍC ŠACHET (VS-E4 #570) ----------
 * Specifikace má u víc šachet přepínač šachty. Sekce, které POPISUJÍ ŠACHTU
 * (tsSekceSachty), se kreslí pro vybranou šachtu z jejího zadání a výsledku;
 * ruční hodnoty šachty 2+ jdou do ock.dalsi[i].techspec.hodnoty. Ostatní
 * sekce (stavba, práce, co není součástí) jsou za zakázku a zapisují se
 * jako dosud do TS (v.data.techspec). Jedna šachta = obrazovka jako dnes. */
let TS_SACHTA = 0;
/* NZ #869: názvy ručních položek zadání `Zx`, které se zapisují do řádku `id`. */
function tsRpDoRadku(Zx, id) {
  const vp = (Zx && Zx.vlastniPolozky) || {};
  const out = [];
  Object.keys(vp).forEach(sek => (Array.isArray(vp[sek]) ? vp[sek] : []).forEach(p => {
    if (p && !p.kid && p.radekTs === id && String(p.nazev || '').trim() && typeof RP_SEKCE_TS !== 'undefined'
      && typeof rpRadekSymbol === 'function' && rpRadekSymbol(RP_SEKCE_TS[sek], id)) out.push(String(p.nazev).trim());
  }));
  return out;
}
function tsVsKontext() {
  if (typeof rezimViceSachet !== 'function' || typeof OCK === 'undefined' || !OCK || OCK.fixes === false || !rezimViceSachet(OCK)) return null;
  const sachty = sachtyZ(OCK);
  /* VS-E3: se zapnutou funkcí je šachta specifikace TÁŽ jako otevřená
   * šachta zadání (VS_UI.akt, E2) — jeden výběr pro celou aplikaci. */
  if (typeof vsZap === 'function' && vsZap() && typeof VS_UI !== 'undefined') TS_SACHTA = VS_UI.akt;
  if (TS_SACHTA >= sachty.length || TS_SACHTA < 0) TS_SACHTA = 0;
  return { sachty, i: TS_SACHTA };
}
/* Kam se zapisuje ruční hodnota pole: šachta 2+ a pole šachty → její techspec. */
function tsHodnotyCil(id) {
  const k = tsVsKontext();
  if (!k || !k.i || !tsPoleSachty(id)) return TS.hodnoty;
  const s = OCK.dalsi[k.i - 1];
  if (!s.techspec || typeof s.techspec !== 'object') s.techspec = { hodnoty: {} };
  if (!s.techspec.hodnoty || typeof s.techspec.hodnoty !== 'object') s.techspec.hodnoty = {};
  return s.techspec.hodnoty;
}
/* S vypnutou funkcí víc šachet (R21) server změnu šachet 2+ odmítne — pole
 * šachty 2+ jsou jen ke čtení. */
function tsSachtaJenCteni(id) {
  const k = tsVsKontext();
  return !!(k && k.i && tsPoleSachty(id) && typeof viceSachetZapnuto === 'function' && !viceSachetZapnuto());
}
function tsSachtaPrepni(i) {
  /* Zapnuto: přepne i zadání a kalkulaci (vsAkt); vypnuto: jen náhled specifikace (šachty 2+ jen ke čtení). */
  if (typeof vsZap === 'function' && vsZap() && typeof vsAkt === 'function') { vsAkt(+i || 0); return; }
  TS_SACHTA = +i || 0; render();
}
function tsSachtyLista(k) {
  if (!k) return '';
  return `<div class="noprint" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:8px 0">
    <b>Šachta:</b><span class="rada-prep">${k.sachty.map((s, i) => `<button type="button" class="${i === k.i ? 'on' : ''}"
      onclick="tsSachtaPrepni(${i})">${esc(vsNazev(s, i))}${s.ks > 1 ? ' · ' + s.ks + ' ks' : ''}</button>`).join('')}</span>
    <span class="note" style="margin:0">Sekce popisující šachtu platí pro vybranou šachtu; stavební a projekční práce a to, co není součástí dodávky, jsou za celou nabídku.</span>
  </div>`;
}

/* ŠACHTA BEZ OPLÁŠTĚNÍ (BO #837, Q2 — J. V. 30. 11. 2026 po ukázkách:
 * „Rozsah opláštění OCK, portálů i nadsvětlíků stačí jen textem ‚bez
 * opláštění', pokud je NOVĚ vybráno opláštění ‚bez opláštění'."). Oddíl
 * OPLÁŠTĚNÍ ŠACHTY technické specifikace (krycí list) má pak jen řádky
 * TS_OPL_BEZ_RADKY s textem „bez opláštění"; ostatní řádky oddílu se
 * nekreslí ani netisknou. Řídí se NOVOU volbou (oplasteniBezPlati), ne
 * stěnami: staré zakázky „po stěnách, vše bez" ukazují oddíl jako dřív.
 * Jen obrazovka a tisk stránky specifikace — nabídka (#800, symboly TS_*)
 * a pole specifikace (tsHodnota) se nemění. */
const TS_OPL_BEZ_RADKY = ['typOplasteni', 'rozsahOplasteni', 'oplasteniPortalu', 'oplasteniNadsvetliku', 'svetlikyDveri'];
const TS_OPL_BEZ_TEXT = 'bez opláštění';
const TS_OPL_BEZ_POZN = 'Šachta bez opláštění (volba v Zadání šachty) — ostatní řádky oddílu se nedávají.';
function tsOplBezUi(rX, Zx) {
  return typeof oplasteniBezPlati === 'function' && oplasteniBezPlati(Zx);
}

function tsSet(id, val) {
  if (tsSachtaJenCteni(id)) { if (typeof hlaska === 'function') hlaska('Funkce víc šachet je vypnutá — šachty 2 a další teď nejde měnit.'); render(); return; }
  const h = tsHodnotyCil(id);
  if (val === '') delete h[id]; else h[id] = val;
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  render();
}
function tsReset(id) {
  if (tsSachtaJenCteni(id)) { render(); return; }
  delete tsHodnotyCil(id)[id]; render();
}
/* výběr z rozbalovacího seznamu; „vlastní text…" umožní libovolnou hodnotu */
async function tsSelect(id, sel) {
  if (sel.value === '__VLASTNI__') {
    const t = await dotaz('Vlastní text položky:', sel.getAttribute('data-cur') || '');
    if (t != null && t.trim() !== '') tsSet(id, t); else render();
    return;
  }
  /* #886 (J. V. 9. 12. 2026, karta „Opravdu vyprázdnit řádek“): „— nevyplněno —“
   * uloží ruční prázdnou hodnotu (pomlčku, jako číselníky) — řádek je prázdný,
   * štítek „ručně“, nabídka ho vynechá. Automatiku vrací jen ↺ (tsReset). */
  tsSet(id, sel.value === '' ? TS_NEVYPLNENO : sel.value);
}
const TS_NEVYPLNENO = ' -';
function tsExtraAdd() { TS.extra.push({ label: 'NOVÁ POLOŽKA', hodnota: '' }); render(); }
function tsExtraDel(i) { TS.extra.splice(i, 1); render(); }
function tsExtraSet(i, k, val) {
  /* PG #2: sekce vlastního řádku. Výchozí (bez klíče) = DALŠÍ UJEDNÁNÍ —
   * starší zakázky pole nemají a zůstávají beze změny; 'neni' = řádek patří
   * na konec sekce SOUČÁSTÍ DODÁVKY NENÍ. Výchozí volba klíč smaže. */
  /* #889: i název kterékoli sekce specifikace (tsExtraSekceUloz). */
  if (k === 'sekce') { const v = tsExtraSekceUloz(val); if (v) TS.extra[i].sekce = v; else delete TS.extra[i].sekce; }
  else TS.extra[i][k] = val;
  render();
}
/* PG #2, #889: řádky jedné cílové sekce (název, nebo TS_EXTRA_DALSI) s původním
 * indexem (kvůli tsExtraSet/tsExtraDel). U víc šachet jdou řádky sekcí šachty
 * do DALŠÍ UJEDNÁNÍ (tsExtraCil) — stejně jako v dokumentech. */
function tsExtraSekce(nazev, jeSekce) {
  const vs = !!tsVsKontext();
  return TS.extra.map((e, i) => ({ e, i })).filter(x => tsExtraCil(x.e, vs, jeSekce) === nazev);
}

/* ---------- jazykové mutace (N1) ----------
 * Editace probíhá vždy v češtině; přepnutím jazyka se zobrazí přeložený
 * náhled dokumentu určený k tisku / předání zákazníkovi. Fráze, ke kterým
 * ve slovníku překlad není, zůstávají česky a jsou vyznačené. */

function tsJazykBar() {
  const akt = jazyk();
  const btns = JAZYKY.map(j =>
    `<button class="mini${j.kod === akt ? ' aktivni' : ''}" title="${esc(j.nazev)}"
       onclick="tsJazykPrepni('${escJs(j.kod)}')">${j.vlajka}</button>`).join(' ');
  const pokr = akt === 'cz' ? null : prekladPokryti(tsVsechnyFraze(), akt);
  const stav = pokr
    ? `<span class="pill ${pokr.procenta >= 90 ? 'ok' : 'warn'}" title="přeloženo ${pokr.prelozeno} z ${pokr.celkem} frází">
         přeloženo ${pokr.procenta} %</span>` : '';
  const dopl = (pokr && pokr.chybi.length && jeAdmin())
    ? ` <button class="mini noprint" title="stáhnout seznam nepřeložených frází pro překladatele"
         onclick="tsChybejiciExport()">⤓ chybí ${pokr.chybi.length}</button>` : '';
  return `<div class="btns noprint" style="margin-bottom:10px;align-items:center">
    <span class="mut">Jazyk dokumentu:</span> ${btns} ${stav}${dopl}</div>`;
}

/* JT (J. V. 22. 11. 2026): přepnutí jazyka v hlavičce specifikace nastaví
 * zároveň Jazyk tisku nabídky OCK (stejná hodnota) — EN náhled tiskne rovnou
 * anglickou nabídku, zpět CZ tiskne česky. Opačný směr: tiskJazykNastavOck
 * v common.js. Tisk pak čte tiskJazyk() jako dřív. */
function tsJazykPrepni(k) {
  tiskJazykNastav(k);
  jazykSet(k);
}

/* všechny fráze dokumentu (popisky i hodnoty) – podklad pro měření pokrytí */
function tsVsechnyFraze() {
  let r = null;
  try { r = vypocetAkt(); } catch (e) {}
  const out = [];
  TECHSPEC_DEF.forEach(sk => {
    out.push(sk.sekce);
    if (sk.pozn) out.push(sk.pozn);
    sk.pole.forEach(p => {
      out.push(p.label);
      /* Hodnota, kterou si pole přeloží samo (`jazykSam`), do měření pokrytí
       * ani do seznamu chybějících frází NEPATŘÍ: slovník ji nemá znát. */
      const h = tsHodnota(p, TS, r, Z, C, jazyk());
      if (!h.prelozeno) out.push(h.text);
    });
  });
  TS.extra.forEach(e => { out.push(e.label); out.push(e.hodnota); });
  return out;
}

/* CSV se seznamem nepřeložených frází (pro překladatele; jen admin) */
function tsChybejiciExport() {
  const lang = jazyk();
  const chybi = prekladPokryti(tsVsechnyFraze(), lang).chybi;
  const q = csvBunka;   // B83: ochrana vzorců
  const csv = '\ufeff' + ['čeština;' + lang.toUpperCase() + ' (doplňte)']
    .concat(chybi.map(t => q(t) + ';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = nazevExportu('neprelozene', { jazyk: lang });   // #533: NEPRELOZENE_<den>-SPECIFIKACE-<JAZYK>
  a.click();
}

/* ---------- TS-1: kontrola vyplnění (jen upozornění, nic neblokuje) ----------
 * Pruh nad dokumentem ukáže počet nevyplněných povinných položek a vyjmenuje
 * je. Tisk, export ani uložení se nikdy nezastaví – uživatel může dokument
 * vytisknout i s prázdnými poli, jen o tom ví. */

function tsKontrolaStav() {
  let r = null;
  try { r = vypocetAkt(); } catch (e) {}
  return tsKontrolaBezOpl(tsKontrola(TS, r, Z, C, ZAK), r, Z);
}

/* BO #837 N1 (Fable, koordinace 30. 11. 2026): u platné volby „bez opláštění“
 * se řádky oddílu Opláštění šachty mimo TS_OPL_BEZ_RADKY nekreslí ani netisknou,
 * takže je kontrola vyplnění nehlásí (obchodník je nemá jak vyplnit). Jen lišta
 * kontroly — tsKontrola i tsHodnota (jádro dokumentu) zůstávají beze změny. */
function tsKontrolaBezOpl(k, rX, Zx) {
  if (!k || !tsOplBezUi(rX, Zx)) return k;
  const chybi = k.chybi.filter(x => !(x.druh === 'pole' && x.sekce === 'OPLÁŠTĚNÍ ŠACHTY'
    && TS_OPL_BEZ_RADKY.indexOf(x.id) < 0));
  return Object.assign({}, k, {
    ok: chybi.length === 0, pocet: chybi.length, chybi: chybi,
    hlavicka: chybi.filter(x => x.druh === 'hlavicka'), pole: chybi.filter(x => x.druh === 'pole'),
  });
}

function tsKontrolaBar() {
  const k = tsKontrolaStav();
  if (k.ok) return `<div class="ts-kontrola noprint">
    <span class="pill ok">✓ ${esc(T('Kontrola vyplnění'))}</span>
    <span class="mut">${esc(T('Všechna povinná pole jsou vyplněna.'))}</span></div>`;

  const skupiny = {};
  k.chybi.forEach(x => { (skupiny[x.sekce] = skupiny[x.sekce] || []).push(x.label); });
  const seznam = Object.keys(skupiny).map(s =>
    `<div class="ts-kontrola-sekce"><b>${esc(T(s))}:</b> ${skupiny[s].map(l => esc(T(l))).join(', ')}</div>`).join('');

  return `<div class="ts-kontrola warn noprint">
    <div><span class="pill warn">⚠ ${esc(T('Nevyplněná povinná pole'))}: ${k.pocet}</span>
      <span class="mut">${esc(T('Upozornění nic neblokuje – dokument lze vytisknout i takto.'))}</span></div>
    ${seznam}</div>`;
}

/* je povinné pole prázdné? (pro zvýraznění řádku ve formuláři) */
function tsChybi(pole, text) {
  return TS_POVINNE.indexOf(pole.id) >= 0 && tsPrazdna(text);
}

/* přeložený řádek náhledu; nepřeložené fráze označí tečkovaně */
function tsPrelozText(t) {
  const st = trStav(t, jazyk());
  return st.prelozeno ? esc(st.text)
    : `<span class="neprelozeno" title="zatím není ve slovníku – zobrazeno česky">${esc(st.text)}</span>`;
}

/* náhled dokumentu v cizím jazyce (jen ke čtení a tisku) */
function renderTechspecPreklad() {
  let r = null;
  try { r = vypocetAkt(); } catch (e) {}
  const lang = jazyk();

  /* `hotovo` = hodnota už JE v cílovém jazyce a nesmí přes ni jet `tr()`
   * podruhé. Týká se polí s příznakem `jazykSam` — dnes věty o rozsahu
   * opláštění po stěnách, která se skládá z proměnlivého počtu kusů, takže
   * ji slovník nemůže trefit celou. Do 21. 9. 2026 se jazyk `tsHodnota`
   * vůbec nepředával, takže se ta věta v EN/DE/FR specifikaci tiskla ČESKY
   * — a navíc se objevovala v exportu „chybějící překlady" (nález revize). */
  const row = (lbl, val, hotovo) => `<div class="spec-row ro"><div class="lbl">${tsPrelozText(lbl)}</div>
    <div>${hotovo ? esc(val) : tsPrelozText(val)}</div><div></div></div>`;

  const kreslene = TECHSPEC_DEF.filter(sk => !sk.jen || sk.jen(r, Z));
  const jeSekce = n => kreslene.some(sk => sk.sekce === n);
  const extra = tsExtraSekce(TS_EXTRA_DALSI, jeSekce).map(x => row(x.e.label, x.e.hodnota)).join('');
  const extraSekce = nazev => tsExtraSekce(nazev, jeSekce).map(x => row(x.e.label, x.e.hodnota)).join('');
  const sekce = kreslene.map(sk =>
    `<h3>${tsPrelozText(sk.sekce)}</h3>` +
    /* BO #837: šachta bez opláštění — jen typ (jako nabídka, #800). */
    ((sk.sekce === 'OPLÁŠTĚNÍ ŠACHTY' && tsOplBezUi(r, Z))
      ? sk.pole.filter(p => TS_OPL_BEZ_RADKY.indexOf(p.id) >= 0).map(p => row(p.label, TS_OPL_BEZ_TEXT)).join('') :
    sk.pole.map(p => {
      const h = tsHodnota(p, TS, r, Z, C, jazyk());
      /* Odvozený prázdný řádek do dokumentu nepatří (lešení kolem OCK, když
       * je v ceně) — cizojazyčný náhled je tiskový, takže ho vynechá celý. */
      if (h.odvozeno && h.text === '') return '';
      return row(p.label, h.text, h.prelozeno);
    }).join('')) +
    extraSekce(sk.sekce) +   // PG #2, #889: vlastní řádky na konci sekce
    (sk.pozn ? `<div class="note">${tsPrelozText(sk.pozn)}</div>` : '')
  ).join('');


  document.getElementById('page-spec').innerHTML = `
    <div class="spec-doc">
      ${tsJazykBar()}
      ${tsKontrolaBar()}
      <h1>${tsPrelozText('Technická specifikace výtahové šachty')}</h1>
      <div class="sub">${tsPrelozText('(tato technická specifikace bude použita jako příloha Smlouvy o dílo nebo závazné objednávky)')}</div>
      ${row('ČÍSLO NABÍDKY', vzTiskCislo(vzTiskZakTicho()))}
      ${row('OBJEDNATEL', vzTiskZakTicho().objednatel)}
      ${row('DATUM', ZAK.datum)}
      ${(() => { const na = tsNazevAkce(TS, ZAK);
        /* převzatý název akce je vlastní jméno zakázky — slovníkem se nepřekládá */
        return row('NÁZEV AKCE', na.text, !na.rucne); })()}
      ${row('ADRESA STAVBY', ZAK.adresa)}
      ${sekce}
      ${extra ? `<h3>${tsPrelozText('DALŠÍ UJEDNÁNÍ')}</h3>` + extra : ''}
      <div class="btns noprint" style="margin-top:14px">
        <button onclick="prepniTab('spec'); ${vzTiskSpecOnclick('jazyk()')}">${esc(T('Tisk specifikace / PDF'))}</button>
      </div>
      <div class="note noprint">Náhled v cizím jazyce je jen ke čtení – obsah se edituje v české verzi
      (přepněte na CZ). Tečkovaně zvýrazněné fráze zatím nemají překlad ve slovníku a zůstávají česky.
      Nabídku v tomto jazyce vytisknete rovnou tlačítky níže (Jazyk tisku se nastavil sám).</div>
    </div>
    ${tsNabidkaKarta()}`;
}

/* NÁZEV AKCE (14. 10. 2026): výchozí z hlavičky zakázky, ruční přepis se
 * štítkem „ručně" a ↺ zpět na převzatý. Zápis jde přes set() — zámek
 * odeslané nabídky ho hlídá jako každé pole specifikace. */
function tsNazevAkceRadek() {
  const na = tsNazevAkce(TS, ZAK);
  const badge = na.rucne
    ? '<span class="pill warn src" title="ruční přepis — hlavička zakázky se nepřebírá">ručně</span>'
      + ` <button class="mini noprint" title="vrátit název akce z hlavičky zakázky" onclick="tsNazevAkceVrat()">↺</button>`
    : '<span class="pill src" title="převzato z hlavičky zakázky">z hlavičky zakázky</span>';
  const chybi = tsPrazdna(na.text);
  const varovani = chybi ? ` <span class="pill warn" title="povinná položka dokumentu – zatím nevyplněno">${esc(T('nevyplněno'))}</span>` : '';
  return `<div class="spec-row${chybi ? ' chybi' : ''}"><div class="lbl">NÁZEV AKCE</div>
      <div><input type="text" id="tsNazevAkce" list="tsNazevAkceNavrhy" value="${esc(na.text)}" onchange="tsNazevAkceNastav(this.value)">
        <datalist id="tsNazevAkceNavrhy">${TS_C.nazevAkce.map(o => `<option value="${esc(o)}">`).join('')}</datalist></div>
      <div>${badge}${varovani}</div></div>`;
}
function tsNazevAkceNastav(v) {
  /* Zapsaný stejný text jako v hlavičce = žádný přepis, převzatý zůstává. */
  if (!tsNazevAkce(TS, ZAK).rucne && String(v) === String(ZAK.nazevAkce || '')) return;
  set('TS.nazevAkce', v);
  if (TS.nazevAkce === v) set('TS.nazevAkceRucne', true);
}
function tsNazevAkceVrat() { set('TS.nazevAkceRucne', false); }

function renderTechspec() {
  if (jazyk() !== 'cz') return renderTechspecPreklad();
  let r = null;
  try { r = vypocetAkt(); } catch (e) {}
  /* VS-E4: vybraná šachta (zadání a výsledek té šachty, její ruční hodnoty).
   * Šachta 1 = OCK.zadani (ne globální Z — ten může ukazovat jinou šachtu). */
  const vsK = tsVsKontext();
  let sZ = Z, sR = r, sTS = TS;
  if (vsK) {
    /* Sekce za zakázku nad součtem šachet a sekce šachty nad výsledkem té
     * šachty — obojí přes vypocetZ (zamčená varianta = otisk, ne nový výpočet;
     * hlídá test_zamek_otisk), jako cenová nabídka. */
    let rS = null;
    try { rS = vypocetZ(aktivniVarianta(ZAK), JEKLY); } catch (e) {}
    if (rS) r = rS;
    sZ = vsK.sachty[vsK.i].zadani;
    sR = (rS && Array.isArray(rS.sachty) && rS.sachty[vsK.i] && rS.sachty[vsK.i].vysl) || r;
    sTS = tsSachtaTechspec(aktivniVarianta(ZAK).data, vsK.i);
  }

  const specRow = (pole, sachty) => {
    const TSx = sachty ? sTS : TS, rX = sachty ? sR : r, Zx = sachty ? sZ : Z;
    const jenCteni = sachty && tsSachtaJenCteni(pole.id) ? ' disabled' : '';
    const h = tsHodnota(pole, TSx, rX, Zx, C);
    /* ODVOZENÉ POLE (22. 9. 2026 večer): hodnotu určuje cena, takže se nedá
     * přepsat a obrazovka řekne, kde se to mění. Ruční hodnota ze starší
     * zakázky se nemaže — jen se ukáže, že neplatí, jinak by uživatel nevěděl,
     * proč se jeho „ne" do dokumentu nedostalo. Prázdná odvozená hodnota =
     * řádek do dokumentu nepatří; na obrazovce zůstane (ať je vidět proč),
     * ale do tisku ne. */
    if (h.odvozeno) {
      const stara = TSx.hodnoty[pole.id];
      const neplati = (stara != null && String(stara) !== h.text)
        ? `<div class="note noprint" style="margin:2px 0 0">Ruční hodnota „${esc(stara)}“ se nepoužije — řádek se řídí cenou.</div>` : '';
      const vynechano = h.text === '';
      return `<div class="spec-row${vynechano ? ' noprint' : ''}"><div class="lbl">${esc(pole.label)}</div>
      <div><div class="spec-odvozene">${vynechano ? '<i>do dokumentu se nedává</i>' : esc(h.text)}</div>
        ${pole.odvozenePopis ? `<div class="note noprint" style="margin:2px 0 0">${esc(pole.odvozenePopis)}</div>` : ''}${neplati}</div>
      <div><span class="pill src" title="hodnotu určuje cena v Kalkulaci OCK, ručně se nemění">z kalkulace</span></div>
    </div>`;
    }
    const rucne = TSx.hodnoty[pole.id] != null;
    const badge = rucne ? '<span class="pill warn src">ručně</span>'
      : (h.zdroj === 'z kalkulace' ? '<span class="pill src">z kalkulace</span>' : '<span class="pill mut src">výchozí</span>');
    let control;
    if (pole.ciselnik) {
      /* <select> vždy nabídne kompletní číselník (na rozdíl od <datalist>,
       * který Chrome filtruje podle aktuální hodnoty a část variant skryl). */
      /* #886: prázdná hodnota (i ruční pomlčka z „nevyplněno“) = „— nevyplněno —“, ne „ - (vlastní)“. */
      const cur = tsPrazdna(h.text) ? '' : h.text;
      const vlastni = cur !== '' && !pole.ciselnik.includes(cur);
      const opts = ['<option value="">— nevyplněno —</option>']
        .concat(pole.ciselnik.map(o =>
          `<option value="${esc(o)}"${o === cur ? ' selected' : ''}>${esc(o)}</option>`));
      if (vlastni) opts.push(`<option value="${esc(cur)}" selected>${esc(cur)} (vlastní)</option>`);
      opts.push(`<option value="__VLASTNI__">✎ vlastní text…</option>`);
      control = `<select data-cur="${esc(cur)}"${jenCteni} onchange="tsSelect('${escJs(pole.id)}', this)">${opts.join('')}</select>`;
    } else {
      control = `<input type="text" value="${esc(h.text)}"${jenCteni} onchange="tsSet('${escJs(pole.id)}', this.value)">`;
    }
    /* TS-1: povinné a prázdné pole se jen označí – zápis ani tisk se neblokuje */
    const chybi = tsChybi(pole, h.text);
    const varovani = chybi
      ? ` <span class="pill warn" title="povinná položka dokumentu – zatím nevyplněno">${esc(T('nevyplněno'))}</span>` : '';
    /* NZ #869 bod 2: ruční položky kalkulace zapsané do tohoto řádku — u ručního
     * textu upozornění (ruční text má přednost), jinak co se k řádku připíše. */
    const rpSem = tsRpDoRadku(Zx, pole.id);
    /* #886 N1: prázdný ruční řádek („nevyplněno“) ruční položce nebrání */
    const rucniText = rucne && !(typeof rpRadekPrazdny === 'function' && rpRadekPrazdny(TSx.hodnoty[pole.id]));
    const rpPozn = !rpSem.length ? '' : `<div class="note noprint rp-do-radku" style="margin:2px 0 0${rucniText ? ';color:#b45309' : ''}">${rucniText
      ? '⚠ Ruční text má přednost — ruční položka ' + esc(rpSem.join(', ')) + ' se do nabídky nevypíše (vymažte ruční text ↺, nebo u položky zvolte vlastní řádek).'
      : 'V nabídce se k řádku připíše ruční položka: ' + esc(rpSem.join(', '))}</div>`;
    return `<div class="spec-row${chybi ? ' chybi' : ''}"><div class="lbl">${esc(pole.label)}</div>
      <div>${control}${rpPozn}</div>
      <div>${badge}${varovani}${rucne && !jenCteni ? ` <button class="mini noprint" title="vrátit automatické plnění" onclick="tsReset('${escJs(pole.id)}')">↺</button>` : ''}</div>
    </div>`;
  };

  /* `jen` (#560): sekce, která se zakázky netýká (MŮSTKY mimo skladebný model), se nekreslí. */
  /* VS-E4: sekce šachty s výsledkem vybrané šachty (a `jen` podle něj —
   * šachta bez skladebných můstků sekci MŮSTKY nemá), nadpis s názvem šachty. */
  const vsNazevAkt = vsK ? vsNazev(vsK.sachty[vsK.i], vsK.i) : '';
  /* Vlastní řádek (+ přidat vlastní řádek). PG #2 (J. V. 19. 11. 2026):
   * obchodník u řádku volí sekci — DALŠÍ UJEDNÁNÍ (výchozí, i u starších
   * zakázek) nebo SOUČÁSTÍ DODÁVKY NENÍ (řádek pak stojí na konci té sekce
   * ve specifikaci, v náhledu i ve Wordu nabídky). */
  const extraRadek = ({ e, i }) =>
    `<div class="spec-row"><div class="lbl"><input type="text" style="font-weight:600" value="${esc(e.label)}"
        onchange="tsExtraSet(${i}, 'label', this.value)"></div>
     <div><input type="text" value="${esc(e.hodnota)}" onchange="tsExtraSet(${i}, 'hodnota', this.value)"></div>
     <div class="ts-extra-akce"><select class="mini noprint tsExtraSekce" title="Sekce, na jejíž konec vlastní řádek patří"
        onchange="tsExtraSet(${i}, 'sekce', this.value)">${tsExtraVolby(e)}</select>
        <button class="mini noprint" onclick="tsExtraDel(${i})">✕</button></div></div>`;
  /* #889: volby sekce — všechny sekce specifikace + DALŠÍ UJEDNÁNÍ (výchozí).
   * U víc šachet jsou sekce šachty zakázané (řádek je za zakázku). */
  const vsExtra = !!vsK;
  const tsExtraVolby = e => {
    const cil = tsExtraCil(e, false);
    return TECHSPEC_DEF.map(s => {
      const hodn = s.sekce === 'SOUČÁSTÍ DODÁVKY NENÍ' ? 'neni' : s.sekce;
      /* revize N5: sekce, která se u zakázky nekreslí (MŮSTKY mimo skladebný
       * model), se nenabízí — řádek by tiše skončil v DALŠÍ UJEDNÁNÍ. */
      const zak = vsExtra && tsSekceSachty(s.sekce) ? ' (u víc šachet ne)' : (!jeSekce(s.sekce) ? ' (u této zakázky není)' : '');
      return `<option value="${esc(hodn)}"${cil === s.sekce ? ' selected' : ''}${zak ? ' disabled' : ''}>${esc(s.sekce)}${zak}</option>`;
    }).concat(`<option value="dalsi"${cil === TS_EXTRA_DALSI ? ' selected' : ''}>${TS_EXTRA_DALSI}</option>`).join('');
  };
  const kreslene = TECHSPEC_DEF.filter(s => {
    const sach = vsK && tsSekceSachty(s.sekce);
    return !s.jen || s.jen(sach ? sR : r, sach ? sZ : Z);
  });
  const jeSekce = n => kreslene.some(s => s.sekce === n);
  const extra = tsExtraSekce(TS_EXTRA_DALSI, jeSekce).map(extraRadek).join('');
  const extraVSekci = nazev => tsExtraSekce(nazev, jeSekce).map(extraRadek).join('');
  const sekce = kreslene.map(s => {
    const sach = !!(vsK && tsSekceSachty(s.sekce));
    /* BO #837: šachta bez opláštění — vybrané řádky pevně „bez opláštění". */
    if (s.sekce === 'OPLÁŠTĚNÍ ŠACHTY' && tsOplBezUi(sach ? sR : r, sach ? sZ : Z))
      return `<h3>${esc(s.sekce)}${sach ? ' – ' + esc(vsNazevAkt) : ''}</h3>`
        + s.pole.filter(p => TS_OPL_BEZ_RADKY.indexOf(p.id) >= 0).map((p, i) =>
          `<div class="spec-row"><div class="lbl">${esc(p.label)}</div><div><div class="spec-odvozene">${esc(TS_OPL_BEZ_TEXT)}</div>`
          + (i === 0 ? `<div class="note noprint" style="margin:2px 0 0">${esc(TS_OPL_BEZ_POZN)}</div>` : '') + `</div>`
          + `<div><span class="pill src" title="šachta bez opláštění v Zadání šachty">z kalkulace</span></div></div>`).join('') + extraVSekci(s.sekce);
    return `<h3>${esc(s.sekce)}${sach ? ' – ' + esc(vsNazevAkt) : ''}</h3>` + s.pole.map(p => specRow(p, sach)).join('') +
      extraVSekci(s.sekce);   // PG #2, #889: vlastní řádky na konci sekce
    /* #900 UIX2 (J. V. 9. 12. 2026): poznámky „* Uvažované rozměry…“ a „** parametry
     * profilů…“ (TECHSPEC_DEF[].pozn) se na obrazovce neukazují. Tisk stránky je
     * nevynášel ani dřív (.note je v @media print skrytá); do nabídky a Wordu
     * je dává nahled_word.js a šablona — beze změny. */
  }).join('');


  document.getElementById('page-spec').innerHTML = `
    <div class="spec-doc">
      ${tsJazykBar()}
      ${tsKontrolaBar()}
      <!-- Štítek Standardu OCK (#163, 21. 8. 2026) i tady: specifikace je
           papír, který jde k zákazníkovi jako příloha smlouvy — je užitečné
           vidět, jestli popisuje standardní výrobek, ještě než se vytiskne.
           Do vytištěného dokumentu štítek nejde (noprint): je to naše
           interní informace, ne údaj pro zákazníka. -->
      <div class="noprint" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0">
        <h1 style="margin:0;flex:1">Technická specifikace výtahové šachty</h1>
        ${typeof standardPill === 'function' ? standardPill() : ''}
      </div>
      ${typeof standardRozpis === 'function' ? standardRozpis() : ''}
      ${tsSachtyLista(vsK)}
      <div class="sub">(tato technická specifikace bude použita jako příloha Smlouvy o dílo nebo závazné objednávky)</div>
      ${vzTiskJinyZakaznik()
        /* VZ-E2 #601: specifikace dalšího zákazníka — číslo s písmenem a jeho název, jen ke čtení. */
        ? `<div class="spec-row"><div class="lbl">ČÍSLO NABÍDKY</div><div><input type="text" value="${esc(vzTiskCislo(vzTiskZakTicho()))}" disabled></div><div></div></div>
      <div class="spec-row"><div class="lbl">OBJEDNATEL</div><div><input type="text" value="${esc(vzTiskZakTicho().objednatel)}" disabled></div><div></div></div>`
        : `<div class="spec-row"><div class="lbl">ČÍSLO NABÍDKY</div><div><input type="text" value="${esc(ZAK.cislo)}" onchange="set('ZAK.cislo', this.value)"></div><div></div></div>
      <div class="spec-row"><div class="lbl">OBJEDNATEL</div><div><input type="text" value="${esc(ZAK.objednatel)}" onchange="set('ZAK.objednatel', this.value)"></div><div></div></div>`}
      <div class="spec-row"><div class="lbl">DATUM</div><div><input type="date" style="text-align:left" value="${esc(ZAK.datum)}" onchange="set('ZAK.datum', this.value)"></div><div></div></div>
      ${tsNazevAkceRadek()}
      <div class="spec-row"><div class="lbl">ADRESA STAVBY</div><div><input type="text" value="${esc(ZAK.adresa)}" onchange="set('ZAK.adresa', this.value)"${typeof zamekZakAttr === 'function' ? zamekZakAttr('ZAK.adresa') : ''}></div><div></div></div>
      ${sekce}
      ${extra ? '<h3>DALŠÍ UJEDNÁNÍ</h3>' + extra : ''}
      <div class="btns noprint" style="margin-top:14px">
        <button onclick="tsExtraAdd()">+ přidat vlastní řádek</button>
        <button onclick="prepniTab('spec'); ${vzTiskSpecOnclick("'cz'")}">Tisk specifikace / PDF</button>
      </div>
      <div class="note noprint">Pole se štítkem „z kalkulace“ se přepočítávají podle zadání OCK.
      Jakmile pole přepíšete, platí ruční hodnota (štítek „ručně“); tlačítkem ↺ vrátíte automatiku.
      Vlastní hodnoty lze psát do všech polí, rozbalovací návrhy odpovídají číselníkům ze šablony.</div>
    </div>
    ${tsNabidkaKarta()}`;
}

/* Karta „Cenová nabídka (OCK)" pod specifikací — v české verzi i v náhledu
 * EN/DE/FR (JT, J. V. 22. 11. 2026) TÝŽ blok: úvodní fotka, kontroly před
 * odesláním (žlutý blok „Než nabídku odešlete…"), zábrany a tři tlačítka
 * tisku se svými funkcemi. Nic se neobchází, tisk jde v tiskJazyk(). */
function tsNabidkaKarta() {
  return typeof nabidkaDokumentyBlok === 'function'
    ? `<div class="noprint" style="margin-top:14px">${card('Cenová nabídka (OCK)', nabidkaDokumentyBlok())}</div>`
    : '';
}
