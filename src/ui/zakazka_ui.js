/* ================= ZÁLOŽKA PŘEHLED CENOVÝCH NABÍDEK =================
 * (dříve „Zakázka a varianty") Správa variant řešení/zákazníků v rámci
 * jedné zakázky (číslo CN) + obě cenové nabídky – OCK i PROJ – na jednom
 * místě. Právě jedna varianta je „řídící“ = aktuálně platná pro nabídku.
 * Vše se ukládá do jednoho JSON souboru zakázky (StorageAdapter). */

/* #803 (K61-N4): „1 položka, 2–4 položky, 0 / 5+ položek“. */
function zakPolozekText(n) {
  const k = Math.max(0, Math.floor(+n) || 0);
  return k + ' ' + (k === 1 ? 'položka' : (k >= 2 && k <= 4 ? 'položky' : 'položek'));
}
/* Nová varianta = klon otevřené. Od #34 jde přes klonujVariantu, aby dostala
 * vlastní příponu čísla nabídky (.1, .2 …) a nezdědila zámek zdroje. */
function varNova() {
  /* NOVÁ VARIANTA V ZAMČENÉ ZAKÁZCE SE TIŠE ZTRÁCELA (P3, nález N4,
   * 21. 9. 2026). Zakázka otevřená z databáze je jen ke čtení, ale tohle
   * tlačítko zámek neznalo: variantu vyrobilo, na obrazovce se objevila
   * a vypadala jako hotová práce — jenže autosave i „Uložit zakázku"
   * v zamčeném stavu mlčely, takže po Ctrl+F5 byla pryč.
   *
   * `zamekCteniStop()` nabídne odemknutí. Varianta se ani po odemknutí
   * nezaloží sama: člověk klikne znovu, už v odemčené zakázce. Dodatečné
   * provedení akce, kterou dialog jen odklepl, je přesně ten druh
   * překvapení, kterému se tu vyhýbáme. */
  if (typeof zamekCteniStop === 'function' && zamekCteniStop()) return;
  const zdroj = aktivniVarianta(ZAK);
  /* Název dá klonujVariantu podle PŘÍPONY („Varianta 3" = …555.3, #320).
   * Do 25. 9. 2026 se sem posílal název podle počtu variant — po smazání
   * jedné tak vznikly dvě „Varianta 3" a název neodpovídal číslu (N54). */
  const v = (typeof klonujVariantu === 'function') ? klonujVariantu(ZAK, zdroj.id) : null;
  if (!v) {   // pojistka pro sestavení bez zamek.js
    const p = (typeof dalsiPriponaVarianty === 'function') ? dalsiPriponaVarianty(ZAK) : ZAK.varianty.length + 1;
    const z = novaVarianta('Varianta ' + p,
      JSON.parse(JSON.stringify(zdroj.data)));
    if (typeof zakazkaUnikatniId === 'function') z.id = zakazkaUnikatniId(ZAK, z.id);   // B29
    if (typeof svetlikyStavbaNaBez === 'function' && z.data && z.data.ock) svetlikyStavbaNaBez(z.data.ock.zadani);   // #560
    ZAK.varianty.push(z); ZAK.aktivni = z.id;
  }
  syncVarianta(); render();
}
function varAktivuj(id) { ZAK.aktivni = id; syncVarianta(); render(); }
function varRidici(id) {
  /* T1: u 2+ zákazníků se zapnutou funkcí jako výběr „Řídící varianta" v hlavičce. */
  if (typeof vzT1VarRidici === 'function' && vzT1VarRidici(id)) return;
  /* PR #563: prodaná varianta je vždy řídící — jinam až po odemčení prodeje
   * (server by přepnutí při uložení stejně vrátil, prodServer). */
  const proc = (typeof prodRidiciZamceno === 'function') ? prodRidiciZamceno(ZAK, id) : '';
  if (proc) { if (typeof hlaska === 'function') hlaska(proc); render(); return; }
  nastavRidici(ZAK, id); render();
}
/* VZ-E1 #600 (revize E0, N2): variantu, na kterou ukazuje některý zákazník
 * zakázky, nejde smazat — zákazník by zůstal bez nabídky. Vrací hlášku, nebo ''.
 * Platí i s vypnutou funkcí (data víc zákazníků se nemažou ani nepřepisují). */
function vzSmazaniVariantyDuvod(zak, id) {
  if (!zak || typeof vzRezim !== 'function' || !vzRezim(zak)) return '';
  const kdo = vzZakaznici(zak).filter(z => z.varianta === String(id));
  if (!kdo.length) return '';
  const jm = kdo.map(z => (z.hlavicka.objednatel || '').trim() || '(bez názvu)').join(', ');
  return 'Na variantu ukazuje zákazník ' + jm + ' — nejdřív mu přiřaďte jinou variantu nebo ho odstraňte.';
}
/* VZ-E1 #600 (revize E0, N2): import zahodil vadná data víc zákazníků
 * (`vzZahozeno`, nevýčtové jako fotoZahozena) — říct to. '' = nic. */
function vzZahozenoVarovani(vady) {
  if (!Array.isArray(vady) || !vady.length) return '';
  return 'Údaje dalších zákazníků v souboru nebyly platné (' + vady.length + ' '
    + (vady.length === 1 ? 'vada' : vady.length < 5 ? 'vady' : 'vad') + ') a byly odebrány — zakázka má jen zákazníka z hlavičky. '
    + 'Další zákazníky přidejte znovu.';
}
/* VZ-E1 (dorevize E0, D2): po načtení srovnat ukazatele zákazníků
 * (vzSrovnej) a říct, kdo přešel na řídící variantu — import je přesměruje
 * sám (vzPresmerovano), vzSrovnej chytí zbytek. Vrací text upozornění, nebo ''.
 * Mění data (ukazatel) — volá se jen po načtení zakázky. */
function vzPoNacteniVarovani(zak) {
  if (!zak || typeof zak !== 'object') return '';
  const jm = Array.isArray(zak.vzPresmerovano) ? zak.vzPresmerovano.slice() : [];
  if (typeof vzSrovnej === 'function' && typeof vzRezim === 'function' && vzRezim(zak)) {
    const pred = (zak.dalsiZakaznici || []).map(d => d && d.varianta);
    const opravy = vzSrovnej(zak);
    opravy.forEach(o => {
      const m = /^dalsiZakaznici\[(\d+)\]\.varianta$/.exec(o);
      const d = m && zak.dalsiZakaznici[+m[1]];
      if (d && pred[+m[1]] !== d.varianta) jm.push(String((d.hlavicka && d.hlavicka.objednatel) || '').trim() || '(bez názvu)');
    });
  }
  const t = jm.map(n => 'Zákazník ' + n + ' přešel na řídící variantu — mění se mu cena.');
  return [vzZahozenoVarovani(zak.vzZahozeno)].concat(t).filter(Boolean).join(' ');
}
async function varSmaz(id) {
  if (ZAK.varianty.length <= 1) { await hlaska('Poslední variantu nelze smazat.'); return; }
  const vzDuvod = vzSmazaniVariantyDuvod(ZAK, id);
  if (vzDuvod) { await hlaska(vzDuvod); return; }
  const v = ZAK.varianty.find(x => x.id === id);
  // #34: odeslanou nabídku běžný uživatel nemaže – je to doklad o tom, co
  // zákazník dostal. Správce ano (má i odemknutí), ale s výslovným varováním.
  if (typeof variantaUzamcena === 'function' && variantaUzamcena(v)) {
    if (!smiZobrazit('varianta.smazatUzamcenou')) {
      await hlaska(`Varianta „${v.nazev}" (${variantaCislo(ZAK, v)}) je uzamčená jako odeslaná nabídka `
        + 'a nelze ji smazat.\n\nZáznam o tom, co odešlo zákazníkovi, musí v zakázce zůstat.');
      return;
    }
    if (!await potvrd(`Varianta „${v.nazev}" (${variantaCislo(ZAK, v)}) je UZAMČENÁ – byla vytištěna `
      + 'jako cenová nabídka, tedy odeslána zákazníkovi.\n\nOpravdu ji smazat i s dokladem o odeslání?',
      { nadpis: 'Smazat uzamčenou variantu?', vychoziNe: true })) return;
  } else if (!await potvrd(`Smazat variantu „${v.nazev}“?`)) return;
  ZAK.varianty = ZAK.varianty.filter(x => x.id !== id);
  if (!ZAK.varianty.some(x => x.ridici)) ZAK.varianty[0].ridici = true;
  if (ZAK.aktivni === id) ZAK.aktivni = ZAK.varianty[0].id;
  syncVarianta(); render();
}
/* Pole v přehledové tabulce (název, zákazník, poznámka). Zámek se tu řeší
 * ručně, ne obecným obalením: varSet pracuje s libovolnou variantou podle id,
 * ne jen s otevřenou. */
async function varSet(id, k, val) {
  const v = ZAK.varianty.find(x => x.id === id);
  if (typeof variantaUzamcena === 'function' && variantaUzamcena(v)) {
    await hlaska(`Varianta „${v.nazev}" (${variantaCislo(ZAK, v)}) je uzamčená jako odeslaná nabídka `
      + '– její údaje se už nemění.\n\nPokračujte tlačítkem „Klonovat" na jejím řádku.');
    render();   // vrátí do políčka uloženou hodnotu
    return;
  }
  v[k] = val; v.upraveno = new Date().toISOString();
  render();
}
async function novaZakazkaUI() {
  /* O neuložených změnách se mluví, jen když nějaké jsou (P5 / K14-N65,
   * 25. 9. 2026) — do té doby to dialog tvrdil pokaždé, i nad zakázkou
   * právě uloženou, a upozornění tím ztrácelo váhu. */
  const neulozene = (typeof historieNeulozeno === 'function') && historieNeulozeno();
  if (!await potvrd('Založit novou prázdnou zakázku?'
    + (neulozene ? ' Neuložené změny aktuální zakázky se ztratí.' : ''),
    { nadpis: 'Nová zakázka' })) return;
  zakNovaZakazkaProved();
}
/* Samotné založení prázdné zakázky bez dotazu (K54-N1, #750): volá ho
 * tlačítko Nová zakázka po potvrzení a Seznam zakázek po smazání právě
 * otevřené kalkulace (J. V. 24. 11. 2026: „zavřít jako Nová zakázka“). */
function zakNovaZakazkaProved(opts) {
  ZAK = novaZakazka(); syncVarianta();
  /* Výchozí zaškrtnutí položek (20. 8. 2026): sloupec Výchozí v kalkulaci
   * OCK i PROJ platí právě a jen tady — na ČERSTVÉM zadání, kde jsou ještě
   * tvrdé hodnoty z kódu. Na rozpracovanou ani načtenou zakázku se nikdy
   * nepouští, přepsalo by to práci obchodníka. */
  if (typeof zobrazeniVychoziAplikuj === 'function') {
    const d = aktivniVarianta(ZAK).data || {};
    zobrazeniVychoziAplikuj(NAST.zobrazeni, (d.ock || {}).zadani, (d.proj || {}).zadani);
  }
  /* Nová zakázka nesmí zdědit jméno té předchozí – jinak by ji brána
   * automatického ukládání považovala za „už uloženou" a hned by ji sama
   * zapsala do databáze jako záznam bez čísla (4. 8. 2026). */
  if (typeof zakOdpojUlozeni === 'function') zakOdpojUlozeni();
  if (typeof seznamReset === 'function') seznamReset();   // #18 – viz nactiZakazku
  /* Ze Seznamu zakázek (smazání otevřené, revize Fable N6) se karta nepřepíná —
   * administrátor tam může dál uklízet. */
  render(); if (!(opts && opts.bezPrepnuti)) prepniTab('kalk');
  /* ČERSTVÁ ZAKÁZKA NEMÁ NEULOŽENÉ ZMĚNY (P5 / K14-N65, 25. 9. 2026).
   * Otisk „naposledy uloženo" nesl předchozí zakázku, takže se nová
   * porovnávala s ní — lišila se id varianty a klíčem protokolu a prohlížeč
   * při zavření okna varoval před ztrátou změn, které nikdo neudělal.
   * Posouvá se až po překreslení, aby zahrnul i to, co render dopočítá. */
  if (typeof historieOznacUlozeno === 'function') historieOznacUlozeno();
}

/* #18: tabulka variant má vlastní modul (seznam.js + ui/seznam_ui.js), protože
 * k ní přibylo řazení, filtr a hledání. Tady zůstala jen hlavička zakázky,
 * nabídky a souhrny. */
function renderZakazka() {
  const rid = ridiciVarianta(ZAK);
  const rc = spocitejVariantu(rid);
  const ridOck = rc.ock ? rc.ock.souhrn.zakladCena : 0;
  const ridOckDph = rc.ock ? rc.ock.souhrn.zakladSDph : 0;
  const ridProj = rc.proj ? rc.proj.souhrn.celkem : 0;

  zajistiProjHlavicku(ZAK);   // starší zakázka hlavičku PROJ ještě nemá

  document.getElementById('page-zakazka').innerHTML =
    /* PŘESKLÁDÁNO 21. 8. 2026 večer (zadání J. V.). Záložka byla dlouhá
     * a z velké části zdvojená: hlavička zakázky, nastavení PROJ, obě cenové
     * nabídky i smluvní a platební podmínky se vyplňují v kalkulacích a
     * v krycích listech, kde k nim patří vstupy. Tady zůstává to, co se
     * jinde nedělá — NAJÍT nabídku a PODÍVAT SE, jak zakázka dopadla:
     *
     *   1. vyhledání nabídek OCK / PROJ   (nové, nahradilo kartu hlavičky)
     *   2. souhrn řídící varianty          (hned pod hledáním, pokyn J. V.)
     *   3. varianty zakázky, porovnání, protokol
     *
     * Co se odsud ODSTRANILO a kde to je (nic nezaniklo):
     *   – Zakázka – hlavička OCK        → lišta „Zakázka a varianta" nad kalkulacemi
     *   – Zakázka PROJ — nastavení      → přepínač „jen projekce" v Kalkulaci PROJ
     *   – Interní poznámky a přílohy    → konec záložky Kalkulace OCK
     *   – Cenová nabídka OCK (CN)       → konec záložky Technická specifikace OCK
     *   – Cenová nabídka PROJ (OVP-CN)  → Kalkulace PROJ
     *   – Smluvní a platební podmínky, Typ smlouvy a produktu, Platební podmínky
     *     (obě verze)                   → krycí listy OCK / PROJ a karty nabídek
     *   – Online databáze, Zakázky ve složce → Nastavení → Databáze */
    (typeof prehledHledaniKarta === 'function' ? prehledHledaniKarta() : '') +
    /* VZ-E1 #600: karta Zákazníci zakázky (jen u 2+ zákazníků). */
    (typeof vzKarta === 'function' ? vzKarta('zakazka') : '') +
    card('Souhrn řídící varianty — ' + esc(rid.nazev),
      `<div class="grand">
        <div class="kpi"><div class="l">OCK bez DPH</div><div class="v">${fmt0(ridOck)}</div></div>
        <div class="kpi"><div class="l">OCK s DPH</div><div class="v">${fmt0(ridOckDph)}</div></div>
        <div class="kpi"><div class="l">PROJ celkem</div><div class="v">${fmt0(ridProj)}</div></div>
        <div class="kpi main"><div class="l">OCK + PROJ bez DPH</div><div class="v">${fmt0(ridOck + ridProj)}</div></div>
      </div>`) +
    seznamKarta() +
    porovnaniKarta() +
    porovnaniPolozkyKarta() +
    /* #41 – protokol o kalkulaci. Stojí naopak úplně dole: není to nástroj
     * k práci, ale doklad, do kterého se chodí, když se někdo ptá zpětně. */
    (typeof protokolKarta === 'function'
      ? card('Protokol o kalkulaci (kdo, kdy a co změnil)', protokolKarta(), true) : '') +
    /* Soubor je záchrana pro každého: funguje i bez serveru a bez složky.
     * Karta je schválně poslední a sbalená — do databáze zakázku ukládá
     * tlačítko „Uložit zakázku" v liště nad kalkulací. */
    card('Zakázka jako soubor (záloha)',
      `<div class="btns" style="margin-top:2px">
        <button onclick="ulozZakazku()">Uložit do souboru (JSON)</button>
        <button onclick="document.getElementById('fileIn').click()">Načíst ze souboru</button>
      </div>
      <div class="note">Soubor zakázky obsahuje všechny varianty včetně zadání OCK, technické specifikace,
      kalkulace PROJ i ceníků. Starší soubory „zadání" z předchozí verze aplikace lze také načíst –
      převedou se na zakázku s jednou variantou. <b>Do databáze</b> zakázku uloží tlačítko
      „Uložit zakázku" v liště nad kalkulací; po prvním uložení se ukládá sama po každé změně.</div>`);

  /* Tělo seznamu se plní až po vložení karty do stránky – ovládací lišta
   * je v HTML výše, ale řádky doplňuje renderSeznam, aby se stejnou cestou
   * překreslovaly i při psaní do hledání (bez globálního render()). */
  renderSeznam();
  /* Totéž u vyhledávání nabídek: tělo se plní až teď, aby šlo při psaní
   * překreslit samotnou tabulku a kurzor zůstal v políčku. */
  if (typeof renderPrehledHledaniTelo === 'function') renderPrehledHledaniTelo();
  // Stejný důvod jako u seznamu: tělo protokolu se plní až po vložení karty
  // do stránky, aby šlo překreslit samotný protokol i mimo globální render().
  if (typeof renderProtokol === 'function') renderProtokol();
}

/* ============================================================
 * ZAK-2 – POROVNÁNÍ VARIANT VEDLE SEBE
 * Jen čtení: bere hotové výsledky ze spocitejVariantu() a skládá je
 * funkcí porovnaniVariant() (zakazka.js). Nemění žádná data ani výpočet.
 * Sloupec rozdílu se počítá proti variantě zvolené ve filtru (FP #854;
 * výchozí = starší ze dvou nejnověji vytvořených variant).
 * ============================================================ */

function porovnaniData(zak, vyber) {
  const z = zak || ZAK;   // VZ-E2 #601: tisk dává pohled zákazníka
  /* FP #854: s výběrem filtru jen vybrané varianty a rozdíl proti základu;
   * bez něj (otisk zámku, zamek_ui.js) celá zakázka proti řídící jako dřív. */
  if (vyber) {
    const u = porovnaniVyberPouzij(z, vyber);
    const vyp = u.zak.varianty.map(v => ({ id: v.id, ...spocitejVariantu(v) }));
    return porovnaniVariant(u.zak, vyp, { zakladId: u.zakladId, ridiciId: ridiciVarianta(z).id, ridiciNazev: ridiciVarianta(z).nazev });
  }
  const vypocty = z.varianty.map(v => ({ id: v.id, ...spocitejVariantu(v) }));
  return porovnaniVariant(z, vypocty);
}

/* ============================================================
 * FP #854 – FILTR POROVNÁNÍ VARIANT (J. V. 1. 12. 2026)
 * Jeden výběr pro obě karty i oba tisky. Logika je v porovnani_vyber.js;
 * tady jen paměť prohlížeče a pruh. Výběr je JEN ZOBRAZENÍ — nic se
 * nepřepočítá ani neuloží do zakázky ani na server. Prohlížeč si ho
 * pamatuje pro zakázku (localStorage, klíč porovnaniVyberKlic); bez
 * úložiště (sandbox) platí výchozí stav a filtr funguje do překreslení.
 * ============================================================ */
const FP_STAV = { klic: '', vyber: null, hlaska: '' };

function fpVyber() {
  const klic = porovnaniVyberKlic(ZAK);
  if (FP_STAV.klic !== klic) {
    let ul = null;
    try { const t = window.localStorage.getItem(klic); ul = t ? JSON.parse(t) : null; } catch (e) { ul = null; }
    FP_STAV.klic = klic; FP_STAV.vyber = (ul && typeof ul === 'object') ? ul : null; FP_STAV.hlaska = '';
  }
  return porovnaniVyberPlatny(ZAK.varianty, FP_STAV.vyber);
}

function fpZapis(vyber, hlaska) {
  FP_STAV.klic = porovnaniVyberKlic(ZAK);
  FP_STAV.vyber = vyber ? { ids: vyber.ids.slice(), zakladId: vyber.zakladId } : null;
  FP_STAV.hlaska = hlaska || '';
  try {
    if (FP_STAV.vyber) window.localStorage.setItem(FP_STAV.klic, JSON.stringify(FP_STAV.vyber));
    else window.localStorage.removeItem(FP_STAV.klic);
  } catch (e) { /* úložiště zakázané nebo plné — výběr platí do překreslení */ }
  fpPrekresli();
}

function fpPrepni(id) { const r = porovnaniVyberPrepni(ZAK.varianty, fpVyber(), id); fpZapis(r.vyber, r.hlaska); }
function fpZaklad(id) { fpZapis(porovnaniVyberZaklad(ZAK.varianty, fpVyber(), id)); }
function fpVse() { fpZapis(porovnaniVyberVse(ZAK.varianty, fpVyber())); }
function fpOdeslane() {
  const r = porovnaniVyberOdeslane(ZAK.varianty, fpVyber(), v => typeof variantaUzamcena === 'function' && variantaUzamcena(v));
  fpZapis(r.vyber, r.hlaska);
}
function fpVychozi() { fpZapis(null); }

/* Překreslí jen obě karty (ne celou stránku): pozice a rozbalení zůstanou. */
function fpPrekresli() {
  const a = document.getElementById('kartaPorovnani'), b = document.getElementById('kartaPorovnaniPolozky');
  if (!a || !b) { if (typeof render === 'function') render(); return; }
  a.outerHTML = porovnaniKarta();
  b.outerHTML = porovnaniPolozkyKarta();
}

/* „(3 z 5)" na tlačítku tisku, je-li výběr užší než celá zakázka */
function fpTiskPocet(vyber) {
  return vyber.ids.length < ZAK.varianty.length ? ` (${vyber.ids.length} z ${ZAK.varianty.length})` : '';
}

function fpNazev(id) {
  const v = ZAK.varianty.find(x => x.id === id);
  return v ? v.nazev : '';
}

/* souhrn vpravo v nadpisu karty */
function fpSouhrn(vyber) {
  return `<span class="fp-souhrn">Zobrazeno ${vyber.ids.length} z ${ZAK.varianty.length} variant · rozdíl vůči ${esc(fpNazev(vyber.zakladId))}</span>`;
}

/* pruh filtru mezi nadpisem a tabulkou */
function fpPruh(vyber) {
  const rid = ridiciVarianta(ZAK);
  const stitky = ZAK.varianty.map(v => {
    const zap = vyber.ids.indexOf(v.id) >= 0, zakl = v.id === vyber.zakladId;
    const odesl = typeof variantaUzamcena === 'function' && variantaUzamcena(v);
    return `<button type="button" class="fp-chip" data-id="${esc(v.id)}" aria-pressed="${zap}"
      ${zakl ? 'disabled title="Základ rozdílu — změňte ho v poli Rozdíl počítat vůči"' : ''}
      onclick="fpPrepni(this.dataset.id)"><span class="fp-box"></span>${esc(v.nazev)}${v.id === rid.id ? ' <span class="fp-t">řídící</span>' : ''}${zakl ? ' <span class="fp-z">· základ</span>' : ''}${odesl ? '' : ' <span class="fp-z">· neodeslaná</span>'}</button>`;
  }).join('');
  const moznosti = ZAK.varianty.filter(v => vyber.ids.indexOf(v.id) >= 0).map(v =>
    `<option value="${esc(v.id)}"${v.id === vyber.zakladId ? ' selected' : ''}>${esc(v.nazev)}${v.id === rid.id ? ' (řídící)' : ''}</option>`).join('');
  const vychozi = porovnaniVyberJeVychozi(ZAK.varianty, vyber);
  return `<div class="fp-filtr" role="group" aria-label="Filtr porovnání">
    <div class="fp-rad"><span class="fp-lbl">Porovnávané varianty</span>${stitky}</div>
    <div class="fp-rad"><span class="fp-lbl">Rozdíl počítat vůči</span>
      <select class="fp-zaklad" aria-label="Základ pro rozdíl" onchange="fpZaklad(this.value)">${moznosti}</select>
      <span class="fp-mezera"></span>
      <button type="button" class="fp-lnk" onclick="fpVse()">Vybrat všechny</button>
      <button type="button" class="fp-lnk" onclick="fpOdeslane()">Jen odeslané</button>
      <button type="button" class="fp-lnk" onclick="fpVychozi()"${vychozi ? ' disabled' : ''}>Výchozí</button></div>
    <div class="fp-pozn">${FP_STAV.hlaska ? `<b class="fp-hlaska">${esc(FP_STAV.hlaska)}</b>`
      : 'Výběr je jen pro zobrazení — nic se nepřepočítá ani neuloží. Kalkulátor si ho pamatuje pro tuto zakázku v tomto prohlížeči. Výchozí: dvě naposledy vytvořené varianty, rozdíl vůči starší z nich.'}</div>
  </div>`;
}

/* metriky, které smí vidět uživatel podle role (náklad a marže jen admin) */
function porovnaniMetriky(p) {
  return p.metriky.filter(m => !m.admin || smiZobrazit('porovnani.naklad'));
}

const pctFmt = (n, d = 1) =>
  n == null ? '—' : (n * 100).toLocaleString('cs-CZ', { maximumFractionDigits: d }) + ' %';

function porovnaniHodnota(m, h) {
  if (h == null) return '—';
  return m.format === 'pct' ? pctFmt(h) : fmt0(h);
}

/* rozdíl proti řídící variantě: znaménko + barva; u ceny je „+" dráž */
function porovnaniRozdil(m, r, rPct) {
  if (r == null || Math.abs(r) < 0.5) return '<span class="note">—</span>';
  const znak = r > 0 ? '+' : '−';
  const txt = znak + fmt0(Math.abs(r)).replace('-', '');
  const pct = (rPct != null && Math.abs(rPct) > 0.0005)
    ? ` <span class="note">(${znak}${(Math.abs(rPct) * 100).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} %)</span>` : '';
  return `<span class="${r > 0 ? 'neg' : 'pos'}">${txt}</span>${pct}`;
}

/* VS #570 (E3): u varianty s víc šachtami „N variant / X ks" pod názvem —
 * porovnávají se součty šachet. */
function vsPorovnaniStitek(id) {
  if (typeof vsStitekVarianty !== 'function') return '';
  const v = ZAK.varianty.find(x => x.id === id);
  const t = v ? vsStitekVarianty(v) : '';
  return t ? `<div>${t}</div>` : '';
}

function porovnaniKarta() {
  if (ZAK.varianty.length < 2)
    return card('Porovnání variant vedle sebe',
      `<div class="note">Zakázka má zatím jedinou variantu, není co porovnávat.
       Tlačítkem <b>+ Nová varianta</b> výše vytvoříte kopii otevřené varianty a tabulka se objeví.</div>`,
      false, 'kartaPorovnani');

  const vyb = fpVyber();   // FP #854: jen vybrané varianty, rozdíl proti základu z filtru
  const p = porovnaniData(ZAK, vyb);
  const met = porovnaniMetriky(p);
  const vs = p.varianty;

  /* Zvýrazněný sloupec patří ZÁKLADU; řídící nese dál štítek „řídící". */
  const hlavicka = vs.map(v =>
    `<th class="${v.zaklad ? 'ridici' : ''}">${esc(v.nazev)}${v.ridici ? ' <span class="tag">řídící</span>' : ''}${v.zaklad && !v.ridici ? ' <span class="tag">základ</span>' : ''}
     ${v.zakaznik ? `<div class="note">${esc(v.zakaznik)}</div>` : ''}${vsPorovnaniStitek(v.id)}</th>
     ${v.zaklad ? '' : '<th class="rozdil">rozdíl</th>'}`).join('');

  const telo = met.map(m => {
    const bunky = vs.map((v, i) => {
      const h = m.hodnoty[i];
      return `<td class="${v.zaklad ? 'ridici' : ''}">${porovnaniHodnota(m, h)}</td>`
        + (v.zaklad ? '' : `<td class="rozdil">${m.bezRozdilu ? '<span class="note">—</span>'
            : porovnaniRozdil(m, m.rozdily[i], m.rozdilyPct[i])}</td>`);
    }).join('');
    return `<tr class="${m.hlavni ? 'hlavni' : ''}${m.pozn ? ' pozn' : ''}">
      <th class="lbl">${esc(m.popis)}</th>${bunky}</tr>`;
  }).join('');

  const chyby = vs.filter(v => v.chyba)
    .map(v => `<div class="neg">Varianta „${esc(v.nazev)}": ${esc(v.chyba)}.</div>`).join('');

  return card('Porovnání variant vedle sebe' + fpSouhrn(vyb),
    `${fpPruh(vyb)}
     <div style="overflow-x:auto"><table class="portbl">
       <tr><th class="lbl"></th>${hlavicka}</tr>
       ${telo}
     </table></div>
     ${chyby}
     <div class="btns" style="margin-top:10px">
       <button onclick="porovnaniTisk()">🖨 Tisk / PDF porovnání${fpTiskPocet(vyb)}</button>
     </div>
     <div class="note">Tabulka je <b>jen ke čtení</b> – nic nepřepočítává ani neukládá, jen ukazuje
     už spočtené hodnoty jednotlivých variant. Sloupec <b>rozdíl</b> je vždy proti variantě zvolené
     ve filtru – teď „${esc(p.zakladNazev)}" (červeně dráž, zeleně levněji). <b>Celkem</b> = cena OCK po schválené
     slevě + kalkulace PROJ, stejně jako v cenové nabídce; <b>příplatky</b> se do celku nezapočítávají,
     nabízejí se zvlášť. Sazba DPH se přebírá z ceníku dané varianty a použije se i na část PROJ.
     ${smiZobrazit('porovnani.naklad') ? 'Řádky s nákladem a marží vidí jen role, které na ně mají právo.' : ''}</div>`,
    false, 'kartaPorovnani');
}

/* ============================================================
 * ZAK-2b – DETAIL KONKRÉTNÍCH POLOŽEK, KTERÉ SE LIŠÍ
 * Opět jen čtení: porovnaniPolozek() (zakazka.js) porovná položky
 * každé varianty proti ŘÍDÍCÍ variantě a označí je jako přidané,
 * odebrané nebo změněné. Nic se nepřepočítává ani neukládá.
 * ============================================================ */

function porovnaniPolozkyData(zak, vyber) {
  const z = zak || ZAK;   // VZ-E2 #601: tisk dává pohled zákazníka
  if (vyber) {   // FP #854: jen vybrané varianty proti základu z filtru
    const u = porovnaniVyberPouzij(z, vyber);
    const vyp = u.zak.varianty.map(v => ({ id: v.id, ...spocitejVariantu(v) }));
    return porovnaniPolozek(u.zak, vyp, { zakladId: u.zakladId, ridiciId: ridiciVarianta(z).id, ridiciNazev: ridiciVarianta(z).nazev });
  }
  const vypocty = z.varianty.map(v => ({ id: v.id, ...spocitejVariantu(v) }));
  return porovnaniPolozek(z, vypocty);
}

/* atributy, které smí vidět uživatel podle role (náklad jen admin) */
function porovnaniAtributy() {
  return POROVNANI_ATRIBUTY.filter(a => a.typ !== 'text' && a.klic !== 'sMarzi' &&
                                        (!a.admin || smiZobrazit('porovnani.naklad')));
}

const POR_STAV_POPIS = { pridano: 'přidáno', odebrano: 'odebráno', zmeneno: 'změněno', shodne: 'beze změny' };
const POR_STAV_ZNAK = { pridano: '+', odebrano: '−', zmeneno: '≠', shodne: '=' };

/* „100,00 → 118,50"; chybějící strana se ukáže jako pomlčka */
function porovnaniDvojice(sr, sv, format, zvyrazni) {
  const f = v => v == null ? '—' : (format === 'kc' ? fmt0(v)
    : (+v).toLocaleString('cs-CZ', { maximumFractionDigits: 2 }));
  if (sr == null && sv == null) return '<span class="note">—</span>';
  if (sr == null) return `<span class="note">—</span> → <b>${f(sv)}</b>`;
  if (sv == null) return `${f(sr)} → <span class="note">—</span>`;
  if (!zvyrazni) return f(sv);
  return `<span class="note">${f(sr)}</span> → <b>${f(sv)}</b>`;
}

function porovnaniPolozkyKarta() {
  if (ZAK.varianty.length < 2)
    return card('Detail položek – co se mezi variantami liší',
      `<div class="note">Zakázka má zatím jedinou variantu, není co porovnávat.</div>`,
      false, 'kartaPorovnaniPolozky');

  const vyb = fpVyber();   // FP #854: týž výběr jako karta Porovnání
  const p = porovnaniPolozkyData(ZAK, vyb);
  const atr = porovnaniAtributy();

  const bloky = p.souhrn.map((s, idx) => {
    if (s.zaklad) return '';
    if (s.chyba)
      return `<div class="neg" style="margin-top:8px">Varianta „${esc(s.nazev)}": ${esc(s.chyba)}.</div>`;

    const stitky = ['pridano', 'odebrano', 'zmeneno']
      .filter(k => s.pocty[k] > 0)
      .map(k => `<span class="stav ${k}">${POR_STAV_ZNAK[k]} ${s.pocty[k]} ${esc(POR_STAV_POPIS[k])}</span>`)
      .join(' ') || '<span class="note">beze změn v položkách</span>';

    const skupiny = p.skupiny.map(g => {
      const v = g.varianty[idx];
      if (!v.polozky.length) return '';
      const radky = v.polozky.map(it => {
        const zm = k => it.zmeny.indexOf(k) >= 0;
        const bunky = atr.map(a =>
          `<td>${porovnaniDvojice(it[a.klic + 'Ridici'], it[a.klic],
             a.typ === 'kc' ? 'kc' : 'cislo', it.stav === 'zmeneno' && zm(a.klic))}</td>`).join('');
        const cena = porovnaniDvojice(it.sMarziRidici, it.sMarzi, 'kc',
                                      it.stav === 'zmeneno' && zm('sMarzi'));
        const prejm = (it.stav === 'zmeneno' && zm('nazev'))
          ? `<div class="note">dříve: ${esc(it.nazevRidici || '')}</div>` : '';
        return `<tr class="st-${it.stav}">
          <td class="stavc"><span class="stav ${it.stav}">${POR_STAV_ZNAK[it.stav]} ${esc(POR_STAV_POPIS[it.stav])}</span></td>
          <td class="lbl">${esc(it.popis)}${it.vlastni ? ' <span class="tag">ruční</span>' : ''}${prejm}</td>
          ${bunky}<td>${cena}</td>
          <td class="rozdil">${porovnaniRozdil({ format: 'kc' }, it.rozdilKc, null)}</td></tr>`;
      }).join('');
      const souhrnG = `<span class="${v.rozdilKc > 0 ? 'neg' : (v.rozdilKc < 0 ? 'pos' : 'note')}">
          ${v.rozdilKc > 0 ? '+' : (v.rozdilKc < 0 ? '−' : '')}${fmt0(Math.abs(v.rozdilKc))} Kč</span>`;
      return `<tr class="skup"><th class="lbl" colspan="${3 + atr.length}">${esc(g.popis)}
                ${g.mimoCelek ? '<span class="tag">mimo celkovou cenu</span>' : ''}</th>
              <th class="rozdil">${souhrnG}</th></tr>${radky}`;
    }).join('');

    const hlavicka = `<tr><th>Stav</th><th class="lbl">Položka</th>
      ${atr.map(a => `<th>${esc(a.popis)}</th>`).join('')}
      <th>Cena položky</th><th class="rozdil">rozdíl</th></tr>`;

    const telo = skupiny || `<tr><td colspan="${4 + atr.length}" class="note">
      Varianta je položkově shodná se základem porovnání „${esc(p.zakladNazev)}".</td></tr>`;

    const celkem = `<div class="note" style="margin:6px 0 2px">
      Rozdíl v ceně porovnávaných položek: <b class="${s.rozdilKc > 0 ? 'neg' : (s.rozdilKc < 0 ? 'pos' : '')}">
      ${s.rozdilKc > 0 ? '+' : (s.rozdilKc < 0 ? '−' : '')}${fmt0(Math.abs(s.rozdilKc))} Kč</b>
      ${Math.abs(s.rozdilMimoCelek) >= 0.5 ? `· příplatky mimo celkovou cenu:
        <b>${s.rozdilMimoCelek > 0 ? '+' : '−'}${fmt0(Math.abs(s.rozdilMimoCelek))} Kč</b>` : ''}
      · shodných položek: ${s.pocty.shodne}</div>`;

    return `<details class="pordet" ${s.bezeZmen ? '' : 'open'}>
      <summary><b>${esc(s.nazev)}</b> proti „${esc(p.zakladNazev)}" &nbsp; ${stitky}</summary>
      ${celkem}
      <div style="overflow-x:auto"><table class="portbl poltbl">${hlavicka}${telo}</table></div>
    </details>`;
  }).join('');

  const nDalsich = vyb.ids.length - 1;
  return card('Detail položek – co se mezi variantami liší'
      + `<span class="fp-souhrn">${nDalsich} ${nDalsich === 1 ? 'varianta' : (nDalsich < 5 ? 'varianty' : 'variant')} proti „${esc(p.zakladNazev)}"</span>`,
    `${bloky}
     <div class="btns" style="margin-top:10px">
       <button onclick="porovnaniPolozkyTisk()">🖨 Tisk / PDF detailu položek${fpTiskPocet(vyb)}</button>
     </div>
     <div class="note">Přehled je <b>jen ke čtení</b> a ukazuje varianty vybrané ve filtru karty Porovnání.
     Každá se porovnává proti variantě zvolené ve filtru – teď „${esc(p.zakladNazev)}": <b>+ přidáno</b> = položka je navíc, <b>− odebráno</b> = ve variantě není,
     <b>≠ změněno</b> = liší se množství, jednotková cena nebo název. Položky beze změny se neuvádějí,
     jejich počet je v souhrnu. <b>Volitelné položky</b> se řídí zaškrtnutím v kalkulaci, u <b>příplatků</b>
     znamená nulové množství, že se nenabízejí. Ceny položek jsou <b>s marží, bez DPH</b>; příplatky se
     do celkové ceny nezapočítávají.${smiZobrazit('porovnani.naklad') ? ' Sloupec Náklad položky vidí jen role, které na něj mají právo.' : ''}</div>`,
    false, 'kartaPorovnaniPolozky');
}

/* Tiskový pohled detailu položek – popisky v jazyce dokumentů */
function porovnaniPolozkyTisk() {
  const vt = vzTiskVstup('porovnani');   // VZ-E2 #601: detail položek jen z variant otevřeného zákazníka
  if (!vt) return;
  const TZ = vt.zak;
  const p = porovnaniPolozkyData(TZ, fpVyber());   // FP #854: tiskne jen výběr filtru
  const atr = porovnaniAtributy();
  const L = jazyk();
  const f0 = v => v == null ? '—' : fmt0(v);
  const fn = v => v == null ? '—' : (+v).toLocaleString('cs-CZ', { maximumFractionDigits: 2 });
  /* Základ = řídící: texty jako dřív. Jiný základ: „základ porovnání". */
  const protiRidici = p.zakladId === p.ridiciId;
  const shodnaTxt = protiRidici ? 'Varianta je položkově shodná s řídící variantou.'
    : 'Varianta je položkově shodná se základem porovnání.';

  const bloky = p.souhrn.map((s, idx) => {
    if (s.zaklad || s.chyba) return '';
    const skupiny = p.skupiny.map(g => {
      const v = g.varianty[idx];
      if (!v.polozky.length) return '';
      const radky = v.polozky.map(it => {
        const bunky = atr.map(a => `<td>${a.typ === 'kc'
          ? (f0(it[a.klic + 'Ridici']) + ' → ' + f0(it[a.klic]))
          : (fn(it[a.klic + 'Ridici']) + ' → ' + fn(it[a.klic]))}</td>`).join('');
        const r = it.rozdilKc;
        return `<tr><td>${esc(T(POR_STAV_POPIS[it.stav]))}</td><th>${esc(it.popis)}</th>${bunky}
          <td>${f0(it.sMarziRidici)} → ${f0(it.sMarzi)}</td>
          <td>${Math.abs(r) < 0.5 ? '—' : (r > 0 ? '+' : '−') + fmt0(Math.abs(r))}</td></tr>`;
      }).join('');
      return `<tr class="skup"><th colspan="${4 + atr.length}">${esc(T(g.popis))}</th></tr>${radky}`;
    }).join('');

    const pocty = ['pridano', 'odebrano', 'zmeneno']
      .map(k => `${esc(T(POR_STAV_POPIS[k]))}: ${s.pocty[k]}`).join(' · ');

    return `<h2>${esc(s.nazev)}</h2><div class="sub">${pocty} · ${esc(T('beze změny'))}: ${s.pocty.shodne}</div>
      <table><tr><th>${esc(T('Stav'))}</th><th>${esc(T('Položka'))}</th>
        ${atr.map(a => `<th>${esc(T(a.popis))}</th>`).join('')}
        <th>${esc(T('Cena položky'))}</th><th>${esc(T('rozdíl'))}</th></tr>
        ${skupiny || `<tr><td colspan="${4 + atr.length}">${esc(T(shodnaTxt))}</td></tr>`}
      </table>`;
  }).join('');

  const w = oknoNahledu();   // null = prohlížeč okno zablokoval, hláška už svítí (K6)
  if (!w) return;
  w.document.write(`<!DOCTYPE html><html lang="${esc(L)}"><head><meta charset="utf-8">
    <title>${esc(nazevExportu('detail-polozek', { cislo: vzTiskCislo(TZ) }))}</title>
    <style>body{font:12px/1.5 "Segoe UI",sans-serif;color:#1a2332;max-width:1100px;margin:24px auto;padding:0 16px}
    h1{font-size:19px;margin-bottom:2px} h2{font-size:15px;margin:18px 0 2px}
    .sub{color:#6b7686;margin-bottom:8px}
    table{width:100%;border-collapse:collapse;margin-top:6px}
    th,td{border:1px solid #dfe4ec;padding:4px 8px;text-align:right;vertical-align:top}
    th:nth-child(2),td:nth-child(2){text-align:left}
    tr:first-child th{text-align:center;background:#eef2f8}
    tr.skup th{text-align:left;background:#f6f8fc;font-weight:700}
    .bar{position:sticky;top:0;background:#fff;border-bottom:1px solid #e5e9f0;padding:8px 0;margin-bottom:8px}
    .bar button{font:13px "Segoe UI";padding:6px 14px;border:1px solid #1d4ed8;background:#1d4ed8;color:#fff;border-radius:6px;cursor:pointer}
    @page{size:A4 landscape;margin:0} @media print{.noprint{display:none} body{margin:0;max-width:none;padding:12mm}}</style></head><body>
    <div class="bar noprint"><button onclick="window.print()">🖨 ${esc(T('Tisk / Uložit jako PDF'))}</button></div>
    <h1>${esc(T('Detail položek'))}${TZ.cislo ? ' – ' + esc(vzTiskCislo(TZ)) : ''}</h1>
    <div class="sub">${esc(TZ.nazevAkce || '')}${TZ.objednatel ? ' · ' + esc(TZ.objednatel) : ''} ·
      ${esc(T('řídící varianta'))}: ${esc(p.ridiciNazev)}${protiRidici ? ''
        : ` · ${esc(T('základ porovnání'))}: ${esc(p.zakladNazev)}`}</div>
    ${bloky || `<p class="sub">${esc(T(shodnaTxt))}</p>`}
    <p class="sub">${esc(T(protiRidici ? 'Rozdíl je počítán proti řídící variantě.' : 'Rozdíl je počítán proti základu porovnání.'))} ${esc(T('Ceny jsou v Kč.'))}
       ${esc(T('Položky beze změny se neuvádějí.'))}</p>
    </body></html>`);
  w.document.close();
}

/* Tiskový pohled – popisky v jazyce dokumentů (Nastavení → jazyk) */
function porovnaniTisk() {
  const vt = vzTiskVstup('porovnani');   // VZ-E2 #601: jen varianty otevřeného zákazníka
  if (!vt) return;
  const TZ = vt.zak;
  const p = porovnaniData(TZ, fpVyber());   // FP #854: tiskne jen výběr filtru
  const met = porovnaniMetriky(p);
  const vs = p.varianty;
  const L = jazyk();
  const protiRidici = p.zakladId === p.ridiciId;

  const hlavicka = vs.map(v =>
    `<th>${esc(v.nazev)}${v.ridici ? `<br><span class="tag">${esc(T('řídící varianta'))}</span>` : ''}${v.zaklad && !v.ridici
      ? `<br><span class="tag">${esc(T('základ porovnání'))}</span>` : ''}</th>`
    + (v.zaklad ? '' : `<th>${esc(T('rozdíl'))}</th>`)).join('');

  const telo = met.map(m => {
    const bunky = vs.map((v, i) => {
      const h = m.hodnoty[i];
      const r = m.rozdily[i];
      const rTxt = (m.bezRozdilu || r == null || Math.abs(r) < 0.5) ? '—'
        : (r > 0 ? '+' : '−') + fmt0(Math.abs(r)).replace('-', '');
      return `<td>${porovnaniHodnota(m, h)}</td>` + (v.zaklad ? '' : `<td>${rTxt}</td>`);
    }).join('');
    return `<tr class="${m.hlavni ? 'hlavni' : ''}"><th>${esc(T(m.popis))}</th>${bunky}</tr>`;
  }).join('');

  const w = oknoNahledu();   // null = prohlížeč okno zablokoval, hláška už svítí (K6)
  if (!w) return;
  w.document.write(`<!DOCTYPE html><html lang="${esc(L)}"><head><meta charset="utf-8">
    <title>${esc(nazevExportu('porovnani', { cislo: vzTiskCislo(TZ) }))}</title>
    <style>body{font:13px/1.5 "Segoe UI",sans-serif;color:#1a2332;max-width:1000px;margin:24px auto;padding:0 16px}
    h1{font-size:19px;margin-bottom:2px} .sub{color:#6b7686;margin-bottom:14px}
    table{width:100%;border-collapse:collapse;margin-top:10px}
    th,td{border:1px solid #dfe4ec;padding:5px 9px;text-align:right;vertical-align:top}
    th:first-child{text-align:left;width:34%;font-weight:600;background:#f6f8fc}
    thead th,tr:first-child th{text-align:center;background:#eef2f8}
    tr.hlavni td,tr.hlavni th{font-weight:700;background:#f2f6ff}
    .tag{font-weight:400;font-size:11px;color:#1d4ed8}
    .bar{position:sticky;top:0;background:#fff;border-bottom:1px solid #e5e9f0;padding:8px 0;margin-bottom:8px}
    .bar button{font:13px "Segoe UI";padding:6px 14px;border:1px solid #1d4ed8;background:#1d4ed8;color:#fff;border-radius:6px;cursor:pointer}
    @page{size:A4 landscape;margin:0} @media print{.noprint{display:none} body{margin:0;max-width:none;padding:12mm}}</style></head><body>
    <div class="bar noprint"><button onclick="window.print()">🖨 ${esc(T('Tisk / Uložit jako PDF'))}</button></div>
    <h1>${esc(T('Porovnání variant'))}${TZ.cislo ? ' – ' + esc(vzTiskCislo(TZ)) : ''}</h1>
    <div class="sub">${esc(TZ.nazevAkce || '')}${TZ.objednatel ? ' · ' + esc(TZ.objednatel) : ''}</div>
    <table><tr><th></th>${hlavicka}</tr>${telo}</table>
    <p class="sub">${esc(T(protiRidici ? 'Rozdíl je počítán proti řídící variantě.' : 'Rozdíl je počítán proti základu porovnání.'))} ${esc(T('Ceny jsou v Kč.'))}</p>
    </body></html>`);
  w.document.close();
}

/* #902 PZ1 (J. V. 16. 12. 2026): pole Popis záměru nabídky OCK — vlastní text varianty
 * (data.kryci.hodnoty.popisZameruOck), předvyplněný záměrem investora a třemi odstavci
 * nabídky. Neupravený text sleduje specifikaci; ruční úprava se nepřepíše, nesoulad
 * s opláštěním jen ohlásí. Nabídka PROJ má svůj Popis záměru (ZAK.popisZameru). */
/* výchozí text a věta o opláštění z posledního vykreslení (do atributu by se konce řádků nevešly) */
const PZ1_UI = { vychozi: '', oplCz: '' };
function pz1PopisKl() {
  const v = aktivniVarianta(ZAK);
  if (!v.data.kryci || typeof v.data.kryci !== 'object') v.data.kryci = { hodnoty: {} };
  if (!v.data.kryci.hodnoty) v.data.kryci.hodnoty = {};
  return v.data.kryci;
}
function pz1PopisZmeneno() {
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  if (typeof oznacZmenu === 'function') oznacZmenu();
  render();
}
/* Uloží text pole; text shodný s výchozím (bez ohledu na mezery) = zase výchozí. */
function pz1PopisUloz(val) {
  const vychozi = PZ1_UI.vychozi;
  const kl = pz1PopisKl();
  const n = t => String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
  if (!n(val) || n(val) === n(vychozi)) delete kl.hodnoty.popisZameruOck; else kl.hodnoty.popisZameruOck = String(val).replace(/\r/g, '');
  pz1PopisZmeneno();
}
function pz1PopisVychozi() { delete pz1PopisKl().hodnoty.popisZameruOck; pz1PopisZmeneno(); }
function pz1PopisOpl() {
  const kl = pz1PopisKl();
  kl.hodnoty.popisZameruOck = nabidkaPopisOckSOplVetou(kl.hodnoty.popisZameruOck || '', PZ1_UI.oplCz);
  pz1PopisZmeneno();
}
function pz1PopisBlok(po, v) {
  const nadpis = t => `<div class="note" style="font-weight:600;margin-top:10px">${t}</div>`;
  if (!po) {
    /* nabídka odeslaná před PZ1 — dotiskne se, jak odešla */
    return nadpis('Popis záměru (úvodní text nabídky OCK):')
      + '<div class="note">Nabídka odešla před zavedením tohoto pole — Popis záměru se dotiskne v původní podobě.</div>';
  }
  PZ1_UI.vychozi = po.vychoziCz; PZ1_UI.oplCz = po.oplCz;
  const zmr = typeof zamekPoleAttr === 'function' ? zamekPoleAttr('kryci', 'popisZameruOck') : '';
  const zamceno = !!(v && v.zamek && v.zamek.zamceno);
  const stitek = po.rucne
    ? '<span class="pill pz1-stitek" style="background:#fff2d6;color:#8a5a00">upraveno ručně</span>'
    : (zamceno ? '<span class="pill mut pz1-stitek">zmrazeno s odeslanou nabídkou</span>'
      : '<span class="pill pz1-stitek" style="background:#e4f3ea;color:#1d6b3b" title="Věta o opláštění se řídí technickou specifikací, první odstavec Popisem záměru PROJ (prázdný = věta podle typu šachty).">výchozí · sleduje specifikaci a Popis záměru PROJ</span>');
  const radku = Math.min(14, Math.max(6, po.textCz.split('\n').length + 2));
  const tlacitka = (po.rucne && !zamceno) ? `<div class="btns" style="margin-top:6px">
      <button class="mini" onclick="pz1PopisVychozi()">↺ Vrátit výchozí text</button>
      ${po.varovani.some(t => /opláštění/i.test(t)) ? `<button class="mini" onclick="pz1PopisOpl()">Doplnit větu o opláštění ze specifikace</button>` : ''}
    </div>` : '';
  const varovani = po.varovani.filter(t => /opláštění/i.test(t))
    .map(t => `<div class="warn pz1-varovani" role="alert" style="margin-top:6px">⚠ ${esc(t)} Text se sám nepřepíše.</div>`).join('');
  return `<div class="pz1-popis" style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:10px">
      <div class="note" style="font-weight:600;margin:0">Popis záměru (úvodní text nabídky OCK):</div>${stitek}</div>
    <textarea class="pz1-text" rows="${radku}" style="width:100%;font-family:inherit;line-height:1.45"${zmr}
      onchange="pz1PopisUloz(this.value)">${esc(po.textCz)}</textarea>
    ${tlacitka}${varovani}`;
}

/* Náhled dat nabídky + kontrola vyplnění – vždy z OTEVŘENÉ varianty */
function nabidkaKarta() {
  const akt = aktivniVarianta(ZAK), rid = ridiciVarianta(ZAK);
  /* Prázdný ceník zhasíná tlačítka, která vyrábějí dokument pro zákazníka. */
  const zab = (typeof ukazkoveZabranaAttr === 'function') ? ukazkoveZabranaAttr() : '';
  let ph = null, chyba = '', priplNahled = 0, popisOck = null;
  /* VZ-E2 #601: živý náhled z pohledu otevřeného zákazníka (jeden zákazník = ZAK). */
  const TZ = typeof vzTiskZakTicho === 'function' ? vzTiskZakTicho() : ZAK;
  const aktT = (typeof vzTiskVarianta === 'function' ? vzTiskVarianta(TZ, akt) : akt) || akt;
  try { const nd = nabidkaData(TZ, aktT, JEKLY); ph = nd.placeholders; priplNahled = nd.priplatky.length; popisOck = nd.popisOck || null; }
  catch (e) { chyba = e.message; }
  const pole = (nazev, hodnota, povinne) => {
    const prazdne = !hodnota || hodnota === '…';
    return `<tr><td style="font-weight:600">${nazev}</td>
      <td class="${prazdne && povinne ? 'neg' : ''}" style="text-align:left">${prazdne ? (povinne ? 'NEVYPLNĚNO – doplňte v kartě Zakázka výše' : '—') : esc(hodnota)}</td></tr>`;
  };
  const nahled = ph ? `<table style="max-width:640px">
      ${pole('Objednatel', ph.OBJEDNATEL, true)}
      ${pole('Kontaktní osoba', ph.OBJEDNATEL_KONTAKT, false)}
      ${pole('Datum', ph.DATUM, false)}
      ${pole('Název akce', ph.NAZEV_AKCE, true)}
      ${pole('Číslo nabídky', ph.CISLO_NABIDKY, true)}
      ${pole('Adresa stavby', ph.ADRESA, true)}
      ${pole('Cena bez DPH', ph.CENA_BEZ_DPH, false)}
      ${pole('DPH ' + ph.DPH_SAZBA + ' %', ph.DPH_KC, false)}
      ${pole('Celkem s DPH', ph.CENA_S_DPH, false)}
      ${pole('Příplatky do nabídky', zakPolozekText(priplNahled) + ' (výběr sloupcem „Nabídka" v kalkulaci OCK)', false)}
    </table>` : `<div class="neg">Chyba výpočtu: ${esc(chyba)}</div>`;
  return `${typeof vzTiskPruhHtml === 'function' ? vzTiskPruhHtml() : ''}<!-- #900 UIX2: úvodní odstavec karty CN odstraněn (J. V. 9. 12. 2026). -->${akt.id !== rid.id
      /* #901 UIX3: z úvodního odstavce zůstává jen varování, že otevřená varianta není řídící. */
      ? `<div class="note">Pozor, nabídka se generuje z otevřené varianty „${esc(akt.nazev)}“, řídící je „${esc(rid.nazev)}“; při generování dostanete na výběr.</div>` : ''}
    ${pz1PopisBlok(popisOck, akt)}
    <div class="note" style="font-weight:600;margin-top:8px">Co se vyplní do nabídky (živý náhled):</div>
    ${nahled}
    ${typeof kryciPodminkyBlok === 'function' ? kryciPodminkyBlok() : ''}
    <div class="btns" style="margin-top:12px">
      <button style="background:#86e8ad;color:#0B2E6B;border-color:#5fcf92"
        onclick="prepniTab('spec'); window.scrollTo(0, 0)">Přejít na technickou specifikaci</button>
    </div>
`;
}

/* Blok generování dokumentů OCK (úvodní fotka, kontroly, tisk nabídky, Word,
 * smlouva o dílo). Do 19. 8. 2026 stál na konci karty Cenová nabídka (CN);
 * na pokyn J. V. se přestěhoval na KONEC záložky Technická specifikace OCK —
 * obchodník projde specifikaci a rovnou pod ní dokument vytvoří. */
function nabidkaDokumentyBlok() {
  /* Typ dokumentu (#377): zábrany z kontroly před nabídkou (zdvih, profil,
   * záporná položka, nulová cena, sleva nad stropem) zhasnou tlačítka OCK. */
  const zabTisk = (typeof ukazkoveZabranaAttr === 'function') ? ukazkoveZabranaAttr('nabidkaTisk') : '';
  const zab = (typeof ukazkoveZabranaAttr === 'function') ? ukazkoveZabranaAttr('nabidka') : '';
  return `${nabidkaFotoKarta()}
    ${typeof kontrolyPanel === 'function' ? kontrolyPanel() : ''}
    ${typeof ukazkoveZabranaPanel === 'function' ? ukazkoveZabranaPanel() : ''}
    ${typeof cdBezDealuLista === 'function' ? cdBezDealuLista('ock') : ''}
    <div class="btns" style="margin-top:10px">
      <!-- PG #1 (J. V. 19. 11. 2026): pořadí zleva náhled podkladů → Word (modrý,
           hlavní cesta) → náhled a tisk (bez barvy). Zábrany zůstávají u svých tlačítek. -->
      <button onclick="nabidkaNahled()">Kompletní náhled podkladů</button>
      <button class="primary"${zab} onclick="nabidkaWord()">Vytvořit nabídku (Word)</button>
      <button${zabTisk} onclick="nabidkaOckDokument()">Kompletní náhled a tisk nabídky</button>
      ${typeof tiskJazykVyber === 'function' ? tiskJazykVyber('ock') : ''}
    </div>
    <div class="note nabidkaStav">${SABLONA_DOCX ? 'Šablona načtena (' + esc(SABLONA_DOCX.nazev) + ').' : ''}</div>
    <!-- Smlouva o dílo se 20. 8. 2026 přestěhovala na KONEC záložky Krycí list
         zakázky OCK (pokyn J. V.): platební podmínky, termíny a zástupci, které
         smlouva potřebuje, se vyplňují právě tam — ať se dokument tvoří na místě,
         kde jsou jeho vstupy, ne o dvě záložky dál. Tady zůstává jen cesta k nim. -->
    <div class="btns" style="margin-top:12px">
      <button style="background:#86e8ad;color:#0B2E6B;border-color:#5fcf92"
        onclick="prepniTab('kryci'); window.scrollTo(0, 0)">Přejít na krycí list</button>
    </div>
`;
}

/* Stavový řádek nabídky OCK je v aplikaci dvakrát (Kalkulace OCK i Přehled
 * cenových nabídek). Kdyby zůstal na id, hlášky o průběhu generování by
 * doputovaly jen do první kopie – proto se nastavují přes třídu na všech. */
function nabidkaStavText(txt) { document.querySelectorAll('.nabidkaStav').forEach(e => { e.textContent = txt; }); }
function nabidkaStavHtml(html) { document.querySelectorAll('.nabidkaStav').forEach(e => { e.innerHTML = html; }); }

/* Varianta pro generování: otevřená; liší-li se od řídící, dá na výběr */
async function nabidkaVarianta() {
  const akt = aktivniVarianta(ZAK), rid = ridiciVarianta(ZAK);
  if (akt.id === rid.id) return akt;
  return await potvrd(`Otevřená varianta „${akt.nazev}" není řídící (řídící je „${rid.nazev}").\n\n`
    + `Ano = generovat z OTEVŘENÉ varianty (přesně to, co teď vidíte v záložkách)\n`
    + `Ne = generovat z ŘÍDÍCÍ varianty „${rid.nazev}"`,
    { nadpis: 'Ze které varianty generovat?' }) ? akt : rid;
}

/* ---------- generování nabídky do Wordu (lokálně, bez Apps Script) ---------- */
let SABLONA_DOCX = null;   // {nazev, data:ArrayBuffer} – drží se jen po dobu otevřené aplikace

function nabidkaWord() {
  /* Odkud vzít šablonu, rozhoduje sablonaProTisk (#139): přednost má platná
   * šablona ze serveru; místní cesta (Nastavení / výběr souboru) zůstává jen
   * pro měkký režim a pro práci bez serveru. Přísný režim tady může skončit
   * odmítnutím — česká věta z něj jde rovnou do stavového řádku. */
  const L = (typeof tiskJazyk === 'function') ? tiskJazyk() : jazyk();
  sablonaProTisk('nabidka', L).then(srv => {
    if (srv) { nabidkaWordGeneruj(srv); return; }
    // místní cesta – přednost má šablona nahraná v Nastavení → Šablony (SET-6)
    if (typeof SABLONY !== 'undefined' && SABLONY.nabidka) SABLONA_DOCX = SABLONY.nabidka;
    if (SABLONA_DOCX) { nabidkaWordGeneruj(null); return; }
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.docx';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      f.arrayBuffer().then(buf => {
        SABLONA_DOCX = { nazev: f.name, data: buf };
        if (typeof SABLONY !== 'undefined') SABLONY.nabidka = SABLONA_DOCX;   // zapamatuj pro další generování
        nabidkaWordGeneruj(null);
      });
    };
    inp.click();
  }).catch(err => nabidkaStavText('Chyba: ' + err.message));
}

async function nabidkaWordGeneruj(srv) {
  // jazyk dokumentu – volba „Jazyk tisku" u tlačítka (#143), jinak Nastavení;
  // pevný text jen tehdy, existuje-li jazyková mutace šablony (server/Nastavení)
  const L = (typeof tiskJazyk === 'function') ? tiskJazyk() : jazyk();
  const mutace = (!srv && L !== 'cz' && typeof SABLONY !== 'undefined') ? SABLONY['nabidka_' + L] : null;
  const sablona = srv ? srv.data : (mutace ? mutace.data : SABLONA_DOCX.data);
  const mutaceChybi = srv ? srv.mutaceChybi : (L !== 'cz' && !mutace);
  /* Razítko šablony do zámku varianty (#139): u serverové verze číslo
   * a otisk, u místní jméno souboru — dohledatelné v obou případech. */
  const sablonaInfo = srv
    ? { zdroj: 'server', typ: srv.typ, verze: srv.verze, otisk: srv.otisk, nazev: srv.nazev }
    : { zdroj: 'mistni', nazev: (mutace || SABLONA_DOCX).nazev || '' };
  nabidkaStavText('Vyplňuji šablonu…' + (L !== 'cz' ? ' (' + L.toUpperCase() + ')' : '')
    + (srv ? ' [serverová verze ' + srv.verze + ']' : ''));
  // varianta se určuje jednou dopředu – potřebujeme ji i pro zámek (#34)
  const varianta = await nabidkaVarianta();
  if (typeof onlinePodpisZamkuPriprav === 'function') await onlinePodpisZamkuPriprav();   // #665 (RJ): podpis původního zpracovatele
  /* Zábrany z kontroly před nabídkou (#377) — hláška dřív než chyba z registru. */
  if (typeof dokumentZabranaHlas === 'function' && dokumentZabranaHlas('nabidka', varianta, nabidkaStavText)) return;
  if (typeof tiskZamekCteniPovol === 'function' && !(await tiskZamekCteniPovol('nabidka', varianta))) { nabidkaStavText('Dokument nevznikl — nabídka je otevřená jen ke čtení.'); return; }   // P2 (K13-N54)
  // jednotný registr dokumentů (dokumenty.js) – stejná cesta jako krycí list apod.
  const vt = vzTiskVstup('nabidka', varianta, nabidkaStavText);   // VZ-E2 #601: pohled zákazníka
  if (!vt) return;
  dokumentVygeneruj('nabidka', sablona.slice(0), vt.zak, vt.varianta, JEKLY, L)
    .then(res => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(res.blob);
      a.download = res.nazevSouboru + '.docx';
      a.click();
      // stažený .docx je hotová nabídka pro zákazníka → varianta se uzamyká
      let zamcenoText = '';
      if (typeof odeslPdSoubor === 'function') odeslPdSoubor(varianta.id, res.blob);   // PO #116: Word k dealu po potvrzení
      if (typeof zamekPoTisku === 'function') {
        const z = zamekPoTisku('nabidka', varianta.id, sablonaInfo, Object.assign({ jazyk: L }, vzTiskZamekNavic(vt)));   // VZ-E3: razítko „komu“; PDE #830 jazyk
        if (z) zamcenoText = ' Varianta ' + (z.cislo || '') + ' je nyní uzamčená jako odeslaná nabídka; '
          + 'pokračujte jejím klonem.';
      }
      nabidkaStavText('Hotovo – soubor ' + res.nazevSouboru + '.docx je ve Stažených. '
        + 'Uložte jej do složky _CN, doupravte ve Wordu a vytiskněte do PDF.'
        + (srv ? ' Použita centrální šablona (verze ' + srv.verze + ').'
               : (sablonyOnlineAktivni() ? ' POZOR: použita MÍSTNÍ šablona (měkký režim) – do zámku se to zapsalo.' : ''))
        + (mutaceChybi ? ' Pozor: pevný text šablony zůstal český – jazykovou mutaci šablony '
          + 'vyrobíte v Nastavení → Šablony dokumentů.' : '')
        + (srv && srv.mutaceZastarala ? ' POZOR: ' + srv.mutaceZastarala : '')
        + (srv && srv.cestina && srv.cestina.varovani ? ' POZOR: ' + srv.cestina.varovani : '')   // C7: jen upozornění
        + zamcenoText);
    })
    .catch(err => {
      SABLONA_DOCX = null;
      nabidkaStavText('Chyba: ' + err.message);
    });
}

/* Cesta přes Apps Script (tlačítko „Google Docs" a jeho obsluha) byla
 * odstraněna 2. 8. 2026 na pokyn uživatele – nabídky se generují výhradně
 * lokálně (Word / tiskový náhled). Byla to jediná cesta k dokumentu bez
 * zábrany ukázkového ceníku (audit, N9); teď žádná taková výjimka není. */

/* „Kompletní náhled podkladů" (nabidkaNahled) je od 19. 11. 2026 (dávka NP)
 * náhled ve vzhledu Wordu CN v17 — src/nahled_word.js (obsah) a
 * src/ui/nahled_word_ui.js (okno, stránky, pruh). */

/* ============================================================================
 * ÚVODNÍ FOTKA CENOVÉ NABÍDKY (OCK i PROJ)
 *
 * Fotka objektu (nebo vizualizace) na úvod nabídky. Ukládá se jako data URL
 * přímo do zakázky, takže se přenese spolu se souborem zakázky a nabídka jde
 * vytisknout i na jiném počítači.
 *
 * Od 12. 8. 2026 má KAŽDÁ z obou nabídek vlastní fotku (`cast` = 'ock' /
 * 'proj', pole drží zakazka.js → uvodniFotoPole). Důvod je stejný jako
 * u hlaviček: nabídka na šachtu a nabídka na projekci odcházejí samostatně
 * a projekce se často prodává bez šachty. Jedno sdílené pole by znamenalo,
 * že výměna fotky v jedné nabídce potichu změní titulní stranu druhé —
 * a všimne si toho až zákazník. Přenést fotku mezi částmi jde tlačítkem.
 * ============================================================================ */
function nabidkaFotoPole(cast) {
  return (typeof uvodniFotoPole === 'function')
    ? uvodniFotoPole(cast)
    : { foto: 'uvodniFoto', nazev: 'uvodniFotoNazev', popis: 'uvodniFotoPopis' };
}
const NABIDKA_FOTO_NAZVY = { ock: 'OCK', proj: 'PROJ' };

/* Přijetí souboru z dialogu i ze schránky (Ctrl+V) — jedna cesta pro obojí,
 * aby limit velikosti a pojmenování platily stejně. Výstřižek ze schránky
 * jméno souboru nemá, tak se dopíše, odkud přišel a kdy. */
/* Fotka k vykreslení (SEC-M16, 3. 11. 2026): jen datový obrázek PNG/JPEG/WEBP,
 * jinak ''. Stará zakázka s odkazem (http(s)://…) nebo `javascript:` by se
 * jinak stáhla z cizího serveru (sledovací pixel v souboru z disku bez CSP).
 * Kontrola je společná se serverem a importem (uvodniFotoPlatna v zakazka.js). */
function nabidkaFotoPlatna(s) {
  return (typeof uvodniFotoPlatna === 'function')
    ? uvodniFotoPlatna(s)
    : (typeof s === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s));
}
function nabidkaFotoSrc(cast) {
  const f = ZAK[nabidkaFotoPole(cast).foto];
  return nabidkaFotoPlatna(f) ? f : '';
}

function nabidkaFotoPrijmi(cast, f, zeSchranky) {
  const p = nabidkaFotoPole(cast);
  if (!f) return;
  if (!/^image\//.test(f.type || ''))
    return hlaska('Vložit jde jen obrázek (JPG, PNG nebo WEBP).');
  if (f.size > 2 * 1024 * 1024) return hlaska('Fotka je příliš velká (' + Math.round(f.size / 1024)
    + ' kB). Použijte obrázek do 2 MB – ukládá se přímo do souboru zakázky.');
  const fr = new FileReader();
  fr.onload = () => {
    /* SEC-M16: uloží se jen to, co server i tisk přijmou (GIF, SVG, BMP ne). */
    if (!nabidkaFotoPlatna(fr.result)) return hlaska('Vložit jde jen obrázek JPG, PNG nebo WEBP.');
    ZAK[p.foto] = fr.result;
    ZAK[p.nazev] = f.name || (zeSchranky
      ? 'ze schránky ' + new Date().toISOString().slice(0, 16).replace('T', ' ') : 'fotka');
    render();
  };
  fr.onerror = () => hlaska('Obrázek se nepodařilo načíst.');
  fr.readAsDataURL(f);
}

function nabidkaFotoNahraj(cast) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/webp';
  inp.onchange = () => nabidkaFotoPrijmi(cast, inp.files && inp.files[0], false);
  inp.click();
}

/* Cíle pro Ctrl+V. Registrují se jednou; zóna v kartě je označená atributem
 * `data-vlozobrazek`, mimo ni rozhoduje otevřená záložka (viz common.js). */
if (typeof vlozObrazekCil === 'function') {
  vlozObrazekCil('fotoOck', (f) => nabidkaFotoPrijmi('ock', f, true));
  vlozObrazekCil('fotoProj', (f) => nabidkaFotoPrijmi('proj', f, true));
}
async function nabidkaFotoSmaz(cast) {
  const p = nabidkaFotoPole(cast);
  if (!await potvrd('Odebrat úvodní fotku z cenové nabídky ' + (NABIDKA_FOTO_NAZVY[cast] || 'OCK') + '?')) return;
  ZAK[p.foto] = ''; ZAK[p.nazev] = '';
  render();
}
/* Přenos fotky mezi nabídkami – vědomý, na tlačítko, jako u hlaviček.
 * Přepisuje se cíl, zdroj zůstává; obě nabídky tak můžou mít i nadále
 * každá svou. */
async function nabidkaFotoPrevezmi(cast) {
  const cil = nabidkaFotoPole(cast);
  const zdroj = nabidkaFotoPole(cast === 'proj' ? 'ock' : 'proj');
  if (!nabidkaFotoSrc(cast === 'proj' ? 'ock' : 'proj')) return hlaska('Druhá nabídka žádnou úvodní fotku nahranou nemá.');
  if (ZAK[cil.foto] && !await potvrd('Nahradit fotku této nabídky fotkou z druhé nabídky?')) return;
  ZAK[cil.foto] = ZAK[zdroj.foto];
  ZAK[cil.nazev] = ZAK[zdroj.nazev];
  ZAK[cil.popis] = ZAK[zdroj.popis];
  render();
}
/* popisek pod fotkou – bez překreslení, aby při psaní neutíkal kurzor.
 * RYCHLÁ #863: v tisku nahradí nadpis nad fotkou; nejvýš 120 znaků (= DOCX_POPISEK_FOTKY_MAX v docxgen;
 * číslo přímo ve funkcích — sady je vyřezávají ze souboru samotné). Starý delší popisek
 * v datech zůstane (tisk ho ořízne), nový se uloží zkrácený. */
function nabidkaFotoPopis(val, cast) { ZAK[nabidkaFotoPole(cast).popis] = String(val == null ? '' : val).slice(0, 120); }

/* Fotka do tiskového dokumentu (prázdné, není-li nahraná). */
function nabidkaFotoHtml(cast) {
  const p = nabidkaFotoPole(cast);
  const src = nabidkaFotoSrc(cast);
  if (!src) return '';
  const popis = (ZAK[p.popis] || '').trim();
  return `<figure class="uvod-foto"><img src="${esc(src)}" alt="">`
    + (popis ? `<figcaption>${esc(popis)}</figcaption>` : '') + `</figure>`;
}

/* Ovládání úvodní fotky v kartě nabídky (Kalkulace OCK / Kalkulace PROJ). */
function nabidkaFotoKarta(cast) {
  const c = cast === 'proj' ? 'proj' : 'ock';
  const p = nabidkaFotoPole(c);
  const arg = `'${c}'`;
  const druha = nabidkaFotoPole(c === 'proj' ? 'ock' : 'proj');
  const druhaNazev = c === 'proj' ? 'OCK' : 'PROJ';
  const src = nabidkaFotoSrc(c);
  const nahled = src
    ? `<img src="${esc(src)}" alt="úvodní fotka"
         style="max-height:120px;max-width:260px;border:1px solid var(--line);border-radius:6px;padding:3px">`
    : '<span class="note">Fotka zatím nenahraná – nabídka se vytiskne bez ní.</span>';
  return `<div class="note" style="font-weight:600;margin-top:10px">Úvodní fotka nabídky
      ${NABIDKA_FOTO_NAZVY[c]}:</div>
    <div ${c === 'proj' ? 'data-vlozobrazek="fotoProj"' : 'data-vlozobrazek="fotoOck"'}
      title="fotku jde vložit i klávesami Ctrl+V ze schránky"
      style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:4px">
      ${nahled}
      <div class="btns"><button onclick="nabidkaFotoNahraj(${arg})">${ZAK[p.foto] ? 'Vyměnit fotku' : 'Nahrát fotku'}</button>
        ${ZAK[p.foto] ? `<button class="mini" onclick="nabidkaFotoSmaz(${arg})">Odebrat</button>` : ''}
        ${ZAK[druha.foto] ? `<button class="mini" onclick="nabidkaFotoPrevezmi(${arg})">⇦ Převzít fotku z nabídky ${druhaNazev}</button>` : ''}</div>
      ${ZAK[p.nazev] ? `<span class="note">${esc(ZAK[p.nazev])}</span>` : ''}
      <span class="note"><b>Fotku jde vložit klávesami Ctrl+V</b></span>
    </div>
    <input type="text" style="width:100%;margin-top:6px;text-align:left" maxlength="120"
      placeholder="Popisek fotky (nepovinné, nejvýš 120 znaků) – např. Letecký pohled na dotčený objekt"
      title="Vyplněný popisek se v nabídce vytiskne místo nadpisu „Pohled na objekt z ulice:“ (nepřekládá se). Prázdný = dnešní nadpis."
      value="${esc(ZAK[p.popis] || '')}" oninput="nabidkaFotoPopis(this.value, ${arg})">
`;   /* #900 UIX2: vysvětlující odstavec pod fotkou odstraněn, „Ctrl+V“ stojí u názvu souboru. */
}

/* ============================================================================
 * CENOVÁ NABÍDKA OCK – kompletní dokument k tisku a ruční úpravě
 *
 * Totéž, co umí nabídka PROJ: celý dokument v aplikaci, lišta „✏️ Upravit text
 * před tiskem" nad obsahem v <div id="dok"> a tisk do PDF. Word (šablona
 * Sablona_NABIDKA_CN.docx) i „Kompletní náhled podkladů" zůstávají beze změny
 * jako druhá cesta – nic se neodebralo.
 * ============================================================================ */
async function nabidkaOckDokument() {
  /* Pojistka pro případ, že by se sem někdo dostal jinudy než tlačítkem
   * (zhasnutým) – tiskový náhled je dokument pro zákazníka jako každý jiný. */
  if (typeof dokumentZabrana === 'function') {
    const duvod = dokumentZabrana();
    if (duvod) { hlaska(duvod, { nadpis: 'Dokument nelze vytvořit' }); return; }
  }
  const L = (typeof tiskJazyk === 'function') ? tiskJazyk()
    : ((typeof jazyk === 'function') ? jazyk() : 'cz');   // volba „Jazyk tisku" (#143)
  const P = t => (L !== 'cz' && typeof tr === 'function') ? tr(t, L) : t;
  const varianta = await nabidkaVarianta();   // drží se kvůli zámku (#34)
  /* Zábrany z kontroly před nabídkou nad variantou, ze které náhled vzniká (#377). */
  if (typeof dokumentZabranaHlas === 'function' && dokumentZabranaHlas('nabidkaTisk', varianta, nabidkaStavText)) return;
  /* Ptát se PŘED otevřením okna náhledu (P2): tisk z náhledu zamyká. */
  if (typeof tiskZamekCteniPovol === 'function' && !(await tiskZamekCteniPovol('nabidkaTisk', varianta))) { return; }   // P2 (K13-N54)
  /* #518: sběr textů bez překladu až po všech otázkách (await). */
  const sleduj = typeof neprelozenoZacni === 'function' && neprelozenoZacni(L);
  let data;
  const vt = vzTiskVstup('nabidkaTisk', varianta);   // VZ-E2 #601: pohled zákazníka
  if (!vt) { if (sleduj) neprelozenoKonec(); return; }
  try { data = nabidkaData(vt.zak, vt.varianta, JEKLY, L); } catch (e) { if (sleduj) neprelozenoKonec(); throw e; }
  const p = data.placeholders;

  /* sekce z nabidka.js: [0] hlavička (tiskne se jako tabulka nahoře),
   * pak technická část, obchodní část (rozepsaná níže vlastní tabulkou)
   * a nakonec nepovinný Dodavatel. */
  const vse = nabidkaNahledSekce(p, L, data.platbyOck, data.tsExtra, data.sachty, data.rucni, { tx: !!data.txTisk, nzZaruka: data.nzZaruka || null });   // NZ #869: kapitola VI. ZÁRUKA   // TX J1   // platební kalendář OCK (D1/D2)
  let iObchod = vse.findIndex(s => s.radky.some(r => r[1] === p.CENA_S_DPH));
  if (iObchod < 0) iObchod = vse.length - 1;
  const radek = (l, v) => `<tr><td>${esc(l)}</td><td>${esc(v).replace(/\n/g, '<br>')}</td></tr>`;   // RP: dodatkový text pod množstvím
  const sekceHtml = vse.slice(1, iObchod).map(s =>
    `<h2>${esc(s.sekce)}</h2><table>${s.radky.map(r => radek(r[0], r[1])).join('')}</table>`).join('');
  const dodavatelHtml = vse.slice(iObchod + 1).map(s =>
    `<h2>${esc(s.sekce)}</h2><table>${s.radky.map(r => radek(r[0], r[1])).join('')}</table>`).join('');

  /* obchodní část – cena, případná schválená sleva, DPH, celkem */
  const slevaRadky = (p.SLEVA_PROC && p.SLEVA_PROC !== '0')
    ? `<tr><td>${esc(P('Cena před slevou'))}</td><td class="castka">${esc(p.CENA_PRED_SLEVOU)}</td></tr>
       <tr><td>${esc(P('Sleva'))} ${esc(p.SLEVA_PROC)} %</td><td class="castka">− ${esc(p.SLEVA_KC)}</td></tr>` : '';
  /* VÍC ŠACHET (VS-E4 #570, R4/R12/R14): řádek za variantu šachty — název
   * (u šachty s můstky „vč. můstků"), počet kusů a cena všech kusů před
   * slevou; součet řádků = cena před slevou. Jedna šachta: nic (jako dnes). */
  const sachtyRadky = data.sachty ? data.sachty.map(s => `<tr><td><b>${esc(s.nazevTisk)}</b><br><span class="popis">${esc(s.ph.SACHTA_POPIS)}</span></td>
       <td class="castka">${esc(s.cena)}<br><span class="popis">${esc(P('bez DPH'))}</span></td></tr>`).join('') : '';
  /* RUČNÍ POLOŽKY (dávka RP): rozpis před slevou šachta / můstky / ruční
   * položky (součet = cena před slevou), konec „Cena celkem". */
  const rpCeny = (!data.sachty && data.rucni && data.rucni.ceny && data.rucni.ceny.length) ? data.rucni.ceny : null;
  const rpRadek = (n, c) => `<tr><td><b>${esc(n)}</b></td><td class="castka">${esc(c)}<br><span class="popis">${esc(P('bez DPH'))}</span></td></tr>`;
  const rucniRadky = rpCeny ? rpRadek(P('VÝTAHOVÁ ŠACHTA'), p.CENA_SACHTA_BEZ_DPH)
    + (p.CENA_MUSTKY_BEZ_DPH ? rpRadek(P('MŮSTKY MEZI BUDOVOU A OCK'), p.CENA_MUSTKY_BEZ_DPH) : '')
    + rpCeny.map(x => rpRadek(x.nazev, x.cena)).join('') : '';
  /* Řádek „obchodní zaokrouhlení" v nabídce od 12. 8. 2026 NENÍ (#135):
   * zaokrouhlují se rovnou položky, takže součet vychází sám. Zákazník čte
   * položky, ne naše zaokrouhlovací pravidlo. */
  const cenaHtml = `<table class="rekap">
      ${sachtyRadky}${rucniRadky}
      ${slevaRadky}
      <tr class="tot"><td><b>${esc((data.sachty || rpCeny) ? P('Cena celkem (bez DPH)') : P('Výtahová šachta (bez DPH)'))}</b>${data.sachty
        ? `<br><span class="popis">${esc(p.SACHTY_CELKEM_POPIS)}</span>` : ''}</td><td class="castka"><b>${esc(p.CENA_BEZ_DPH)}</b></td></tr>
      <tr class="dph-radek"><td>${esc(P('DPH'))} ${esc(p.DPH_SAZBA)} % (${esc(p.DPH_NAZEV)} ${esc(P('sazba'))})</td><td class="castka">${esc(p.DPH_KC)}</td></tr>
      <tr class="tot dph-radek"><td><b>${esc(P('CELKEM za nabídku (včetně DPH)'))}</b></td><td class="castka"><b>${esc(p.CENA_S_DPH)}</b></td></tr>
    </table>`;

  const nadpisPripl = `<h2>${esc('II. ' + P('ROZŠÍŘENÍ CENOVÉ NABÍDKY – PŘÍPLATKY'))}</h2>`;
  const priplatkyHtml = data.priplatky.length
    ? `${nadpisPripl}<table>${data.priplatky.map(pr =>
        `<tr><td><b>${esc(pr.nazev)}</b><br><span class="popis">${esc(pr.popis)}</span></td>
         <td class="castka">${esc(pr.cena)}<br><span class="popis">${esc(P('bez DPH'))}</span></td></tr>`).join('')}</table>`
    : `${nadpisPripl}<p class="popis">${esc(P('žádné příplatky nejsou vybrány'))}</p>`;

  // logo a patička – shodné pro nabídku OCK i PROJ (common.js), vždy uvedeny
  const logoHtml = dokLogoHtml();
  const patickaHtml = dokPatickaHtml(P);

  const w = oknoNahledu();   // null = prohlížeč okno zablokoval, hláška už svítí (K6)
  if (!w) { if (sleduj) neprelozenoKonec(); return; }
  w.document.write(`<!DOCTYPE html><html lang="${esc(L === 'cz' ? 'cs' : L)}"><head><meta charset="utf-8">
    <title>${esc(data.nazevSouboru)}</title>
    <style>body{font:13px/1.55 "Segoe UI",sans-serif;color:#1a2332;max-width:860px;margin:24px auto;padding:0 16px}
    h1{font-size:20px;margin:6px 0} h1.sekce{font-size:15px;background:#1d4ed8;color:#fff;padding:7px 10px;margin:26px 0 10px;
      text-transform:uppercase;letter-spacing:.04em;page-break-after:avoid}
    h2{font-size:13px;background:#eef2f8;padding:6px 10px;margin:20px 0 6px;text-transform:uppercase;
      letter-spacing:.03em;page-break-after:avoid}
    p{margin:6px 0;text-align:justify}
    table{width:100%;border-collapse:collapse;margin:6px 0;page-break-inside:avoid}
    td{border-bottom:1px solid #eef1f6;padding:4px 8px;vertical-align:top}
    td:first-child{width:46%}
    .castka{text-align:right;font-weight:700;white-space:nowrap}
    .popis{font-weight:400;font-size:11px;color:#6b7686}
    table.rekap td{border-bottom:1px solid #dfe4ec} table.rekap tr.tot td{background:#f2f6ff}
    .hlav td{border-bottom:0;padding:2px 8px}
    figure.uvod-foto{margin:14px 0 18px;text-align:center;page-break-inside:avoid}
    figure.uvod-foto img{max-width:100%;max-height:320px;border-radius:6px}
    figure.uvod-foto figcaption{font-size:11px;color:#6b7686;margin-top:5px}
    .bar{position:sticky;top:0;background:#fff;border-bottom:1px solid #e5e9f0;padding:8px 0;margin-bottom:8px;z-index:5}
    .bar button{font:13px "Segoe UI";padding:6px 14px;border:1px solid #1d4ed8;background:#1d4ed8;color:#fff;border-radius:6px;cursor:pointer}
    ${dokHlavickaCss()}
    ${tiskListaCss()}
    ${sleduj ? neprelozenoCss() : ''}
    /* margin:0 — Chrome tiskne svou hlavičku (čas, název stránky) a patičku
       (about:blank) DO OKRAJE STRÁNKY; s nulovým okrajem nemá kam. Okraj
       dokumentu proto dělá padding uvnitř body (5. 9. 2026, zadání J. V.). */
    @page{size:A4;margin:0} @media print{.noprint{display:none} body{margin:0;padding:14mm}}</style></head><body>
    ${tiskListaHtml({
      tisk: P('Tisk / Uložit jako PDF'),
      upravy: P('Upravit text před tiskem'),
      vratit: P('Vrátit původní znění'),
      pozn: P('Nabídku lze před uložením do PDF ručně upravit; do kalkulace se změny nepropíšou.'),
      zamekTyp: 'nabidkaTisk',
    })}
    ${sleduj ? neprelozenoLegendaHtml(L) : ''}
    <div id="dok" class="bez-dph">
    ${logoHtml}
    <h1>${esc(P('CENOVÁ NABÍDKA'))} ${esc(p.CISLO_NABIDKY)}</h1>
    <table class="hlav">
      <tr><td>${esc(P('Objednatel'))}</td><td><b>${esc(p.OBJEDNATEL)}</b></td></tr>
      <tr><td>${esc(P('Kontaktní osoba'))}</td><td>${esc(p.OBJEDNATEL_KONTAKT)}</td></tr>
      <tr><td>${esc(P('Název akce'))}</td><td>${esc(p.NAZEV_AKCE)}</td></tr>
      <tr><td>${esc(P('Adresa stavby'))}</td><td>${esc(p.ADRESA)}</td></tr>
      <tr><td>${esc(P('Datum'))}</td><td>${esc(p.DATUM)}</td></tr>
    </table>
    ${nabidkaFotoHtml()}
    ${/* Popis záměru a věta o opláštění (P6 / K13-N57, schváleno J. V.
       * 25. 9. 2026) — stejné znění jako v šabloně v12, text z hlavičky
       * zakázky, jinak podle typu šachty. */
      /* #902 PZ1: odstavce z pole Popis záměru OCK */
      data.popisOck ? (data.popisOck.odstavce.length ? `<h2>${esc(P('Popis záměru'))}</h2>`
        + data.popisOck.odstavce.map(x => `<p>${esc(x.text).replace(/\n/g, '<br>')}</p>`).join('') : '') :
      p.POPIS_ZAMERU_OCK ? `<h2>${esc(P('Popis záměru'))}</h2><p>${esc(p.POPIS_ZAMERU_OCK)}</p>`
        + (p.OPLASTENI_VETA ? `<p>${esc(p.OPLASTENI_VETA)}</p>` : '') : ''}
    <h1 class="sekce">${esc('I. ' + P('TECHNICKÁ ČÁST – SPECIFIKACE DODÁVKY'))}</h1>
    ${sekceHtml}
    <h1 class="sekce">${esc(P('B. OBCHODNÍ ČÁST – CENOVÁ NABÍDKA'))}</h1>
    ${cenaHtml}
    ${priplatkyHtml}
    ${dodavatelHtml}
    ${typeof dokPodpisHtml === 'function' ? dokPodpisHtml(P, vt.varianta) : ''}
    ${patickaHtml}
    </div>
    ${tiskListaSkript({
      zap: P('Úpravy zapnuté – klikněte do dokumentu a pište. Změny platí jen pro tento výtisk.'),
      vyp: P('Úpravy vypnuté. Ruční změny zůstávají, jen se do dokumentu už nedá psát.'),
      vraceno: P('Vráceno původní znění z kalkulace.'),
      zamceno: P('Varianta byla uzamčena jako odeslaná nabídka. Další úpravy provádějte v jejím klonu.'),
    }, Object.assign({ typ: 'nabidkaTisk', varId: varianta.id, jazyk: L,
      datumNabidky: typeof zamekDatumZeSymbolu === 'function' ? zamekDatumZeSymbolu(p.DATUM) : '' }, vzTiskZamekNavic(vt)))}`);
  w.document.write((sleduj ? neprelozenoSkript(L, neprelozenoKonec(), neprelozenoRucne([
    p.OBJEDNATEL, p.OBJEDNATEL_KONTAKT, p.NAZEV_AKCE, p.ADRESA,
    ...(data.popisOck ? data.popisOck.odstavce.filter(x => x.rucni).map(x => x.text) : [vt.zak.popisZameru])])) : '')   // #902 revize N3
    + '</body></html>');
  w.document.close();
}
