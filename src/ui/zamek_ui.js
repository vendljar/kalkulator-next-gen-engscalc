/* ================= ZÁMEK VYTIŠTĚNÉ NABÍDKY – UI (#34) =================
 *
 * Model je v zamek.js; tady je jen obsluha: zablokování editace, lišta se
 * stavem, klonování a odemčení správcem.
 *
 * PROČ SEZNAM FUNKCÍ A NE ZAMRAŽENÍ STRÁNKY:
 * nabídku lze tisknout jen ze stránek, na kterých se zároveň edituje
 * (Kalkulace OCK, Přehled cenových nabídek). Kdyby se zamčená varianta
 * „zmrazila" přes CSS (pointer-events:none), vypnula by se s ní i tlačítka
 * tisku, tedy to jediné, co má na zamčené variantě zůstat funkční.
 * Blokujeme proto adresně jednotlivé zapisující funkce.
 *
 * Sestavená aplikace je jeden <script>, takže deklarované funkce jsou
 * zapisovatelné vlastnosti window – obalení je pak jednořádkové a platí
 * i pro volání z atributů onclick v HTML.
 *
 * SEBEKONTROLA: přejmenovaná nebo nová zapisující funkce, která tu chybí,
 * by zámek tiše obešla. Proto overit_lista.mjs kontroluje, že každý název
 * ze ZAMEK_CHRANENE v běžící aplikaci existuje a je obalený (příznak
 * _zamek). Když někdo funkci přejmenuje, spadne test – ne zámek. */

const ZAMEK_CHRANENE = [
  // Kalkulace OCK – množství, ceny, vlastní položky, příplatky, pořadí
  'mnozstviSet', 'nazevSet', 'nazevReset', 'cenaSet',
  'vlastniAdd', 'vlastniDel', 'vlastniSet', 'vlastniDoCeniku',
  'rpJazykSet',   // RP: překlad ruční položky (EN/DE/FR) do zadání
  /* `volitelneVychoziSet` tu stála do 20. 8. 2026. Zanikla: sloupec Výchozí
   * už nezapisuje do zadání zakázky, ale do matice zobrazení (nastavení
   * aplikace pro nové zakázky) — a nastavení aplikace zámek varianty
   * neblokuje, stejně jako neblokuje volbu režimu sekce. */
  'volitelneToggle', 'viditelnostSet', 'presunRadek',
  /* Dodatkový text pod položkou (nález B63 revize v22.9.9). Do 22. 9. 2026
   * ho viděl jen administrátor; od #310 ho vidí a píše každý. `popisSet`
   * se sám ptal jen na zámek VARIANTY, takže v zakázce otevřené jen ke
   * čtení text přijal, zapsal do ceníku varianty a po F5 byl pryč — bez
   * jediného slova (třída N4). A v náhledu cizího uživatele by administrátor
   * zapsal text do zakázky i na server pod cizím pohledem. Obal přidá obě
   * kontroly, které funkce sama nemá: náhled a zámek čtení. */
  'popisSet',
  /* Návrh dodatkového textu do číselníku (D6, 19. 11. 2026): zapisuje do
   * varianty mimo `set()`. */
  'popisNavrhni',
  /* Opláštění po stěnách (#268, 3. krok, 21. 9. 2026). Zapisují do zadání
   * mimo `set()`, protože zakládají strukturu stěn a pásů — `set()` umí jen
   * dosadit hodnotu na existující cestu. Zámek je proto musí hlídat zvlášť,
   * jinak by šlo měnit plášť odeslané nabídky. */
  'oplRezimSet', 'oplCelaVyskaSet', 'oplOdSet', 'oplPasSet', 'oplPasPridej', 'oplPasSmaz',
  /* Zkratka „prosklít i prohlubeň" (P2 / K19-N104, 2. 10. 2026) — totéž. */
  'prohlubenSkloSet', 'prohlubenSet',
  /* Světlíky na bocích dveří (#375, 30. 9. 2026): před zápisem převádějí
   * starší zadání na nový tvar mimo `set()` — zámek musí stát před tím.
   * Šířka bočního světlíku (#381, 1. 10. 2026) totéž; `bokyKsZpet` navíc
   * mimo `set()` maže ruční šířku. */
  'bokyDveriSet', 'bokyKsSet', 'bokyKsZpet', 'bokySirkaSet', 'bokySirkaZpet', 'cenikPopisDoZakazky',
  'priplatekNabidka', 'priplatekVlastniAdd', 'priplatekVlastniDel',
  'priplatekVlastniSet', 'priplatekDoCeniku',
  'sirotciUklidVse', 'sirotekUklid',
  // Ceníky varianty (katalog, reset, import z Excelu)
  'katAdd', 'katSet', 'katDel', 'resetCenik', 'resetCenikProj', 'cenikImportPotvrd',
  // Technická specifikace + její data
  'tsSet', 'tsReset', 'tsSelect', 'tsExtraAdd', 'tsExtraDel', 'tsExtraSet',
  'sdItemSet', 'sdItemAdd', 'sdItemDel', 'sdItemMove', 'sdDefSet', 'sdDefVlastni', 'sdResetVse',
  // Krycí listy
  'klSet', 'klReset', 'klpSet', 'klpReset',
  /* Výběr z číselníku (O1, 14. 10. 2026). Volba „jiné znění" ruční hodnotu
   * maže mimo klSet / klpSet — u pole nabídky zamčené varianty tak zmizela
   * tiše a server pak uložení odmítl, aniž by obchodník věděl proč. */
  'klVyber', 'klpVyber',
  /* Plán plateb projekce v krycím listu PROJ (etapa B, 30. 9. 2026) —
   * zapisuje do data.kryciProj.planPlateb mimo klpSet (předvolba, splátky,
   * ruční částky plateb smlouvy). */
  'planKlpPredvolba', 'planKlpZaloha', 'planKlpProcento', 'planKlpMilnik', 'planKlpMilnikText',
  'planKlpPridej', 'planKlpOdeber', 'planKlpPosun', 'planKlpVratitCinnost', 'planKlpPrepis', 'planKlpPrepisZrus',
  // Kalkulace PROJ a text nabídky PROJ
  'pjSet', 'pjPolozkaAdd', 'pjPolozkaDel', 'nabidkaProjPopis',
  // Sleva (mění cenu, která už odešla zákazníkovi)
  // `slevaSetSchvalitel` a `slevaSchval` zanikly 5. 8. 2026 se stěhováním
  // schvalování do vlastní záložky. Rozhodování (schvRozhodni) se sem NEPŘIDÁVÁ:
  // zamekStop() se ptá na PRÁVĚ OTEVŘENOU variantu, kdežto v seznamu se
  // rozhoduje o libovolné – zámek si proto hlídá schvRozhodni samo na cílové
  // variantě, jinak by uzamčená otevřená varianta blokovala schválení všech
  // ostatních.
  // Od 12. 8. 2026 (#134) jsou slevy dvě – na výtahovou šachtu a na projekci.
  // Chráněné musí být obě, jinak by zamčenou variantu šlo přecenit tou druhou.
  // Pole „Globální sleva PROJ" (pjSlevaGlobal) tou změnou zaniklo.
  'slevaSet', 'slevaZrus', 'slevaProjSet', 'slevaProjZrus',
  // Obchodní zaokrouhlení (#38) – také mění koncovou cenu nabídky
  // Od 4. 8. 2026 je karta rozdělená na část OCK a část PROJ – chráněné
  // musí být obě, jinak by zamčenou variantu šlo přecenit přes Kalkulaci PROJ.
  'zaokrSetKrok', 'zaokrSetSmer', 'zaokrProjSetKrok', 'zaokrProjSetSmer',
];

/* Zapisující funkce krycích listů → který list (data.kryci / data.kryciProj).
 * Plán plateb PROJ (planKlp…) sem nepatří: jde do nabídky celý. */
const ZAMEK_KRYCI_FUNKCE = { klSet: 'kryci', klReset: 'kryci', klVyber: 'kryci',
  klpSet: 'kryciProj', klpReset: 'kryciProj', klpVyber: 'kryciProj' };
/* Plán plateb PROJ (planKlp…) je od Z1 (J. V. 22. 10. 2026) po tisku CN
 * editovatelný — odeslaná nabídka ho drží ve snímku zámku. Ptá se za něj
 * pole `planPredvolba` (zámek bez snímku ho dál drží zmrazený). */
const ZAMEK_KRYCI_PLAN = ['planKlpPredvolba', 'planKlpZaloha', 'planKlpProcento', 'planKlpMilnik', 'planKlpMilnikText',
  'planKlpPridej', 'planKlpOdeber', 'planKlpPosun', 'planKlpVratitCinnost', 'planKlpPrepis', 'planKlpPrepisZrus'];

/* Pole krycího listu ZAMČENÉ varianty, které se smí doplnit. U nezamčené
 * varianty vrací false — ta jde běžnou cestou (zámek čtení, …). */
function zamekKryciVolnePole(list, id) {
  const v = (typeof aktivniVarianta === 'function') ? aktivniVarianta(ZAK) : null;
  return !!(v && typeof zamekKryciPoleVolne === 'function' && variantaUzamcena(v) && zamekKryciPoleVolne(v, list, id));
}

/* Zakázka otevřená jen ke čtení: doplnění krycího listu odeslané nabídky ji
 * uvolní (odeslanou variantu nejde odemknout jinak než klonem, krycí list
 * by tak zůstal nedoplnitelný). Jen tomu, kdo ji smí upravovat
 * (zamekCteniSmiOdemknout — autor, vedoucí, administrátor). */
function zamekKryciCteniUvolni() {
  if (typeof zamekCteniJe !== 'function' || !zamekCteniJe()) return true;
  const ja = (typeof ONLINE_STAV !== 'undefined') ? ONLINE_STAV.ja : null;
  if (typeof zamekCteniSmiOdemknout === 'function' && !zamekCteniSmiOdemknout(ZAK, ja)) {
    if (typeof hlaska === 'function' && typeof zamekCteniDuvod === 'function') hlaska(zamekCteniDuvod(ZAK, ja));
    if (typeof render === 'function') render();
    return false;
  }
  zamekCteniVypni();
  if (typeof onlineZprava === 'function')
    onlineZprava('Krycí list odeslané nabídky se doplňuje — změny polí mimo cenovou nabídku se zase ukládají samy.');
  return true;
}

/* Poznámka nad krycím listem zamčené varianty: co se po odeslání nabídky
 * ještě doplňuje a co ne. `sekce` = názvy sekcí, které jdou do nabídky. */
function zamekKryciPoznamka(sekce) {
  const v = (typeof aktivniVarianta === 'function') ? aktivniVarianta(ZAK) : null;
  if (!v || !variantaUzamcena(v)) return '';
  const otevreny = typeof zamekKryciOtevreny === 'function' && zamekKryciOtevreny(v);
  return `<div class="note noprint kl-zamek-pozn" style="margin-bottom:6px">🔒 ${otevreny
    ? (typeof zamekSnimek === 'function' && zamekSnimek(v)
      ? 'Nabídka už odešla. Krycí list dál doplňujte — zmrazená (🔒, šedá) jsou jen pole, která se po odeslání nemění '
        + '(obchodník, název a adresa akce, hodnota zakázky, údaje zhotovitele, typ smlouvy, platnost nabídky). '
        + 'Změna platebních podmínek, DPH nebo termínu se projeví v krycím listu a ve smlouvě; dotisk odeslané nabídky zůstává, jak odešla.'
      : `Nabídka už odešla. Krycí list dál doplňujte — zamčená jsou jen pole, která jsou v cenové nabídce (${esc(sekce.join(', '))}).`)
    : 'Ze zakázky odešla smlouva o dílo — krycí list se už nemění (doplnit jde jen plná moc v krycím listu PROJ). Pokračujte klonem varianty.'}</div>`;
}

/* OZNAČENÍ ZMRAZENÉHO POLE (Z1, bod 5): atributy pro <input>/<select>/
 * <textarea> pole krycího listu nebo cesty hlavičky, které se po odeslání
 * nemění — šedé, neaktivní a s důvodem v bublině, ať obchodník nenaráží až
 * na dialog klonu. Vrací '' u volného pole. */
const ZAMEK_POLE_DUVOD = 'Nabídka už odešla — pole se po tisku cenové nabídky nemění (pokračujte klonem varianty).';
/* K7-K2: odeslaná nabídka, jejíž zámek ještě není v databázi. */
const ZAMEK_POLE_CEKA = 'Odeslaná nabídka se ještě neuložila do databáze — podmínky a DPH nabídky se do té doby nemění. '
  + 'Uložte zakázku (tlačítko Uložit zakázku; vypršelo-li přihlášení, nejdřív se znovu přihlaste); po uložení půjdou pole, která to dovolují, zase upravit.';
function zamekPoleAttr(list, id) {
  const v = (typeof aktivniVarianta === 'function' && typeof ZAK !== 'undefined') ? aktivniVarianta(ZAK) : null;
  if (!v || typeof zamekKryciPoleStav !== 'function' || !variantaUzamcena(v)) return '';
  const st = zamekKryciPoleStav(v, list, id);
  if (st === 'editovatelne') return '';
  const duvod = st === 'jen_admin' ? 'Číslo odeslané nabídky mění jen administrátor.'
    : zamekSnimekCekaNaServer(v) ? ZAMEK_POLE_CEKA
    : (zamekKryciOtevreny(v) ? ZAMEK_POLE_DUVOD
      : 'Ze zakázky odešla smlouva o dílo — krycí list se už nemění (pokračujte klonem varianty).');
  return ` disabled class="zmrazeno" title="${esc('🔒 ' + duvod)}"`;
}
function zamekZakAttr(cesta) {
  const duvod = (typeof zamekZakCestaZmrazena === 'function' && typeof ZAK !== 'undefined') ? zamekZakCestaZmrazena(ZAK, cesta) : '';
  return duvod ? ` disabled class="zmrazeno" title="${esc('🔒 ' + duvod)}"` : '';
}
function zamekDphAttr(cesta) {
  const v = (typeof aktivniVarianta === 'function' && typeof ZAK !== 'undefined') ? aktivniVarianta(ZAK) : null;
  if (!v || !variantaUzamcena(v) || typeof zamekDphVolna !== 'function' || zamekDphVolna(v, cesta)) return '';
  return ` disabled class="zmrazeno" title="${esc('🔒 ' + (zamekSnimekCekaNaServer(v) ? ZAMEK_POLE_CEKA : ZAMEK_POLE_DUVOD))}"`;
}

let _zamekNainstalovan = false;

function zamekChranFunkce() {
  if (_zamekNainstalovan || typeof window === 'undefined') return;
  _zamekNainstalovan = true;
  ZAMEK_CHRANENE.forEach(nazev => {
    const puvodni = window[nazev];
    if (typeof puvodni !== 'function') {
      console.warn('Zámek: funkce ' + nazev + ' neexistuje – zkontrolujte ZAMEK_CHRANENE.');
      return;
    }
    if (puvodni._zamek) return;
    const obal = function (...args) {
      /* Náhled cizího uživatele (20. 8. 2026) je JEN KE ČTENÍ — jinak by
       * v zakázce zůstala změna, o které nikdo neví, kdo ji udělal.
       * Ptá se dřív než zámek varianty: v náhledu neplatí ani to, co by
       * u vlastní odemčené varianty prošlo. */
      if (typeof nahledStop === 'function' && nahledStop(nazev)) return;
      /* Krycí list odeslané nabídky (J. V. 14. 10. 2026): pole, která nejdou
       * do cenové nabídky, se doplňují i po tisku — dokud neodešla smlouva
       * o dílo (model zamekKryciPoleVolne v zamek.js, server hlídá totéž). */
      const kryciList = ZAMEK_KRYCI_FUNKCE[nazev];
      const planVolny = ZAMEK_KRYCI_PLAN.indexOf(nazev) >= 0 && zamekKryciVolnePole('kryciProj', 'planPredvolba');
      if (planVolny || (kryciList && zamekKryciVolnePole(kryciList, args[0]))) {
        if (!zamekKryciCteniUvolni()) return;
        return puvodni.apply(this, args);
      }
      /* Zámek otevřené zakázky (jen ke čtení, 4. 9. 2026) — ptá se dřív než
       * zámek varianty: v zamčeném okně neprojde ani to, co by u odemčené
       * rozpracované varianty prošlo. */
      if (typeof zamekCteniStop === 'function' && zamekCteniStop()) return;
      if (zamekStop()) return;
      return puvodni.apply(this, args);
    };
    obal._zamek = true;
    obal._puvodni = puvodni;
    window[nazev] = obal;
  });
}

/* Vrací true, když je zápis zakázaný (a uživateli to vysvětlí). */
function zamekStop() {
  const v = aktivniVarianta(ZAK);
  if (variantaEditovatelna(v)) return false;
  zamekUpozorni(v);
  return true;
}

async function zamekUpozorni(v) {
  const z = zamekInfo(v);
  const kdy = ((z && z.kdy) || '').slice(0, 10);
  const cislo = variantaCisloDialog(ZAK, v);   // #825: u zakázky jen PROJ číslo PROJ
  /* Tlačítka nesou, co udělají (P7 / K15-N68, 25. 9. 2026). Text radil
   * „OK = založit klon…, Zrušit = nechat vše beze změny" — jenže modál
   * v aplikaci má tlačítka Ano / Ne, takže obchodník nevěděl, co zmáčknout. */
  const chce = await potvrd(
    `Varianta „${v.nazev}" (${cislo}) je uzamčená.\n\n`
    + `Byla ${kdy ? kdy + ' ' : ''}vytištěna jako ${(z && z.popis) || 'cenová nabídka'}, `
    + `a vytištěná nabídka se považuje za odeslanou zákazníkovi – proto se už needituje.\n\n`
    + `Chcete pokračovat v klonu varianty (${variantaCisloDalsi()})?`,
    { nadpis: 'Uzamčená varianta', ano: 'Založit klon a pokračovat v něm', ne: 'Nechat beze změny' });
  if (chce) zamekKlonUI(v.id);
  else render();   // vrátí do polí hodnoty ze zakázky (uživatel je mohl přepsat)
}

/* Náhled čísla, které dostane příští klon – jen pro text hlášky. */
function variantaCisloDalsi() {
  const p = dalsiPriponaVarianty(ZAK);
  return String(ZAK.cislo || '').replace(/\s+$/, '') + '.' + p;
}

/* ---------- klonování ---------- */

function zamekKlonUI(id) {
  const zdroj = ZAK.varianty.find(x => x.id === id) || aktivniVarianta(ZAK);
  if (!zdroj) return;
  /* KLONOVAT A POKRAČOVAT = I ODEMKNOUT OKNO (#404, 13. 10. 2026). U odeslané
   * nabídky se od #404 modrá lišta „jen ke čtení" obchodníkovi neukazuje —
   * pokračuje se klonem. Klon v zakázce jen ke čtení by se ale neuložil
   * (autosave v režimu čtení mlčí) a po F5 by byl pryč. Kdo zakázku smí
   * odemknout (zamekCteniSmiOdemknout), tomu ji klon odemkne; kdo nesmí
   * (cizí zakázka), dostane důvod a klon nevznikne. */
  if (typeof zamekCteniJe === 'function' && zamekCteniJe()) {
    const ja = (typeof ONLINE_STAV !== 'undefined') ? ONLINE_STAV.ja : null;
    if (typeof zamekCteniSmiOdemknout === 'function' && !zamekCteniSmiOdemknout(ZAK, ja)) {
      hlaska(zamekCteniDuvod(ZAK, ja) + '\n\nNovou nabídku založíte tlačítkem „Založit novou zakázku".');
      return;
    }
    zamekCteniOdemkniUI();
    if (zamekCteniJe()) return;   // odemknutí zastavil náhled (nahledStop)
  }
  const klon = klonujVariantu(ZAK, zdroj.id);
  if (!klon) return;
  syncVarianta();
  render();
  nabidkaStavTextBezpecne(`Založena nová varianta ${variantaCislo(ZAK, klon)} („${klon.nazev}") `
    + `jako kopie ${variantaCislo(ZAK, zdroj)}. Pokračujte v ní.`);
}

/* Stavový řádek nabídky nemusí být na stránce (jiná záložka) – nevadí. */
function nabidkaStavTextBezpecne(txt) {
  if (typeof nabidkaStavText === 'function') nabidkaStavText(txt);
}

/* ---------- odemčení (jen správce, vždy s důvodem) ---------- */

async function zamekOdemkniUI(id) {
  const v = ZAK.varianty.find(x => x.id === id);
  if (!v || !variantaUzamcena(v)) return;
  if (!smiZobrazit('zamek.odemknout')) {
    hlaska('Odemknout odeslanou nabídku může jen správce.\n\n'
      + 'Běžný postup je založit klon varianty a pokračovat v něm – '
      + 'původní nabídka tak zůstane přesně v podobě, v jaké odešla zákazníkovi.');
    return;
  }
  if (typeof nahledStop === 'function' && nahledStop('odemčení odeslané nabídky')) return;
  const duvod = await dotaz('Odemknutí odeslané nabídky ' + variantaCisloDialog(ZAK, v)
    + '.\n\nUveďte důvod (uloží se do zakázky):', '');
  if (duvod === null) return;
  const r = odemkniVariantu(v, { jeAdmin: true, duvod, kdo: zamekKdo() });
  if (!r.ok) { hlaska('Odemknutí neproběhlo: ' + r.duvod); return; }
  /* Modrý pruh „Odemknout k úpravám" (#404) odemyká odeslanou nabídku
   * i okno: záznam o odemčení se musí uložit (server ho ověří — B3)
   * a v režimu čtení by autosave mlčel. */
  if (typeof zamekCteniJe === 'function' && zamekCteniJe()) zamekCteniVypni();
  render();
}

/* ---------- OPRAVA V LHŮTĚ 30 MIN (OP30 #853, J. V. 1. 12. 2026) ----------
 * Autor zakázky smí odeslanou variantu sám odemknout do 30 min od PRVNÍHO
 * tisku (čas serveru — `zamek.prijato`; obrazovka jen ukazuje zbývající čas,
 * rozhoduje server). Odemčení se hned uloží; když ho server odmítne (lhůta
 * uplynula, prodej, SoD…), vrátí se zámek v prohlížeči zpět. Číslo zůstává. */
function zamekOp30Posud(v) {
  const ja = (typeof ONLINE_STAV !== 'undefined') ? ONLINE_STAV.ja : null;
  if (!ja || typeof op30Posud !== 'function') return { smi: false, duvod: 'oprava v lhůtě jde jen online a přihlášeně', zbyvaMs: 0 };
  return op30Posud(ZAK, v, ja, Date.now());
}
let ZAMEK_OP30_CASOVAC = null;
function zamekOp30Planuj() {
  if (ZAMEK_OP30_CASOVAC || typeof setTimeout !== 'function') return;
  ZAMEK_OP30_CASOVAC = setTimeout(() => { ZAMEK_OP30_CASOVAC = null; try { renderZamekLista(); } catch (e) { /* stránka bez lišty */ } }, 30000);
}
async function zamekOpravUI(id) {
  const v = ZAK.varianty.find(x => x.id === id);
  if (!v || !variantaUzamcena(v)) return;
  const p = zamekOp30Posud(v);
  if (!p.smi) { hlaska('Opravu odeslané nabídky nelze použít: ' + p.duvod + '.'); return; }
  if (typeof nahledStop === 'function' && nahledStop('oprava odeslané nabídky')) return;
  const duvod = await dotaz('Oprava odeslané nabídky ' + variantaCisloDialog(ZAK, v) + ' — zbývá asi '
    + op30ZbyvaText(p.zbyvaMs) + ' z lhůty 30 minut od prvního tisku.\n\n' + OP30_VAROVANI
    + '\n\nNabídka se odemkne se STEJNÝM číslem. Po opravě ji vytiskněte znovu — do Pipedrive se pak nabídne nový zápis '
    + 'a nový Word (starý Word, který přiložil kalkulátor, se smaže, pokud ho v Pipedrive nikdo nezměnil).\n\nUveďte důvod opravy (uloží se do zakázky):', '');
  if (duvod === null) return;
  if (!String(duvod).trim()) { hlaska('Bez uvedení důvodu se nabídka neodemkne.'); return; }
  const r = odemkniVariantu(v, { op30: true, duvod, kdo: zamekKdo() });
  if (!r.ok) { hlaska('Odemknutí neproběhlo: ' + r.duvod); return; }
  if (typeof zamekCteniJe === 'function' && zamekCteniJe()) zamekCteniVypni();
  render();
  const ok = typeof onlineUloz === 'function' ? await onlineUloz({}) : false;
  if (!ok) {
    /* Server odemčení nepřijal (nebo nešlo uložit) — zámek v prohlížeči zpět. */
    const o = Array.isArray(v.odemceni) ? v.odemceni[v.odemceni.length - 1] : null;
    if (o && o.op30 && !variantaUzamcena(v)) { v.odemceni.pop(); v.zamek = o.zamek; if (!v.odemceni.length) delete v.odemceni; }
    render();
    hlaska('Nabídka zůstala odeslaná (zamčená) — server opravu nepřijal. Důvod je v liště uložení; pokračujte novou variantou (Klonovat a pokračovat).');
  }
}

function zamekKdo() {
  return (typeof NAST !== 'undefined' && NAST.uzivatel) ? String(NAST.uzivatel) : '';
}

/* ---------- uzamčení tiskem ---------- */

/* TISK Z NABÍDKY OTEVŘENÉ JEN KE ČTENÍ (P2 / K13-N54, 24. 9. 2026).
 *
 * Tlačítka tisku leží mimo bloky, které zámek čtení šedí, takže dokument šlo
 * vytvořit i ze zakázky otevřené jen ke čtení. Zámek varianty pak vznikl jen
 * v prohlížeči — uložení v režimu čtení se odmítá — a když obchodník zakázku
 * zavřel, odeslaná nabídka zůstala na serveru odemčená.
 *
 * Varianta A (výchozí zadání): před dokumentem, který zamyká, se zeptat
 * stejně jako při uložení. „Odemknout a tisknout" zakázku odemkne a dokument
 * vznikne; zámek se pak uloží autosavem jako u každé jiné změny. Kdo
 * odemknout nesmí, dostane důvod a dokument nevznikne.
 *
 * Ptá se jen u varianty, která ještě zamčená NENÍ: dotisk už odeslané
 * nabídky nic nového nezamyká (zámek je v uložených datech) a čtení je pro
 * něj přesně ten správný režim. Vrací Promise<boolean> — true = tisknout. */
/* RAZÍTKO SLOVNÍKU (revize #401, 12. 10. 2026): kterým slovníkem překladů
 * dokument vzniká — zveřejněná verze (je-li) a otisk celého živého slovníku. */
function zamekSlovnikTed() {
  if (typeof slovnikRazitko !== 'function' || typeof PREKLAD === 'undefined') return null;
  const p = (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.slovnik && ONLINE_STAV.slovnik.platny) || null;
  return slovnikRazitko(PREKLAD, p ? p.verze : null);
}
/* Dotisk odeslané nabídky v cizím jazyce poté, co se slovník změnil: částky
 * jsou zmrazené, ale překlady se berou z dnešního slovníku — obsluha to musí
 * vědět dřív, než pošle zákazníkovi „tutéž" nabídku s jiným zněním. Zámky
 * bez razítka (pořízené před v12.10.3) se neptají. Vrací Promise<boolean>. */
async function tiskSlovnikUpozorni(typ, varianta) {
  const z = (varianta && typeof zamekInfo === 'function') ? zamekInfo(varianta) : null;
  const puv = z && (typeof slovnikRazitkoOciste === 'function') ? slovnikRazitkoOciste(z.slovnik) : null;
  if (!puv) return true;
  const L = (typeof tiskJazyk === 'function') ? tiskJazyk() : ((typeof jazyk === 'function') ? jazyk() : 'cz');
  if (!L || L === 'cz') return true;
  const ted = zamekSlovnikTed();
  if (!ted || ted.otisk === puv.otisk) return true;
  /* K70-N1: přidaná hesla, která dotisk staré nabídky nezmění (slovnik.js). */
  if (typeof slovnikRazitkoShoda === 'function' && typeof PREKLAD !== 'undefined'
      && slovnikRazitkoShoda(puv, PREKLAD, ted.verze, varianta && varianta.data)) return true;
  const popis = (typeof slovnikZmenaPopis === 'function') ? slovnikZmenaPopis(puv, ted)
    : 'při odeslání: ' + (puv.verze || '—') + ', teď: ' + (ted.verze || '—');
  return await potvrd('Slovník překladů se od odeslání této nabídky změnil (' + popis + ').\n\nDotisk v jazyce ' + L.toUpperCase() + ' ponese DNEŠNÍ znění překladů, '
    + 'takže se textem může lišit od dokumentu, který zákazník dostal. Částky jsou zmrazené a nemění se.',
    { nadpis: 'Dotisk se změněným slovníkem', ano: 'Tisknout', ne: 'Zrušit' });
}
async function tiskZamekCteniPovol(typ, varianta) {
  if (!(await tiskSlovnikUpozorni(typ, varianta))) return false;
  if (typeof zamekCteniJe !== 'function' || !zamekCteniJe()) return true;
  if (typeof dokumentZamyka !== 'function' || !dokumentZamyka(typ)) return true;
  if (varianta && typeof variantaUzamcena === 'function' && variantaUzamcena(varianta)) return true;
  const ja = (typeof ONLINE_STAV !== 'undefined') ? ONLINE_STAV.ja : null;
  const smi = (typeof zamekCteniSmiOdemknout !== 'function') || zamekCteniSmiOdemknout(ZAK, ja);
  const uvod = 'Tisk odešle nabídku a uzamkne variantu. K tomu je potřeba zakázku odemknout.';
  if (!smi) {
    const duvod = (typeof zamekCteniDuvod === 'function') ? zamekCteniDuvod(ZAK, ja) : '';
    await hlaska(uvod + (duvod ? '\n\n' + duvod : ''), { nadpis: 'Nabídka jen ke čtení' });
    return false;
  }
  const ano = await potvrd(uvod + '\n\nZakázka je otevřená jen ke čtení, takže by se zámek '
    + 'neuložil a odeslaná nabídka by na serveru zůstala odemčená.',
    { nadpis: 'Nabídka jen ke čtení', ano: 'Odemknout a tisknout', ne: 'Zrušit' });
  if (!ano) return false;
  zamekCteniOdemkniUI();
  return !zamekCteniJe();   // odemknutí mohl zastavit náhled (nahledStop)
}

/* SNÍMEK, KTERÝ JEŠTĚ NENÍ NA SERVERU (Z1; K7-K2, audit 23. 10. 2026).
 * Server snímek nového zámku ověří proti ukládaným datům. Do v22.10.6 se
 * snímek proto před každým odesláním PŘEPOČÍTAL z aktuálních dat — po
 * selhaném prvním uložení tak změna DPH či podmínek přepsala to, co zákazník
 * dostal, a po obnovení stránky naopak server vracel 409 bez cesty ven.
 * Nově je snímek z okamžiku tisku pravda:
 *   – dokud zámek na serveru neleží (zamekSnimekCekaNaServer), jsou pole
 *     snímku (krycí listy, DPH) zmrazená — zamekKryciPoleStav v zamek.js;
 *   – před odesláním se data varianty srovnají PODLE snímku
 *     (zamekSnimkyVrat), kdyby se mezitím přece jen rozešla (starší koncept,
 *     obnovená záloha). Snímek sám se nikdy nepřepočítává. */
const ZAMEK_SNIMEK_NEULOZENY = new Set();
const _zamekServerZamky = { text: null, jmeno: null, ids: null };
/* Co víme o zámcích otevřené zakázky na serveru (K8-K1, #516):
 *   – Set id variant zamčených v poslední verzi ze serveru (uložené nebo
 *     načtené — ONLINE_STAV.posledni), ale JEN když ta verze patří téže
 *     zakázce (stejné jméno souboru, uloJmenoSouboru). Po otevření jiné
 *     zakázky ze souboru nebo obnově zálohy může `posledni` patřit zakázce,
 *     která byla v okně předtím — do v25.10.1 se podle ní zámek uložený na
 *     serveru tvářil jako čekající a krycí list se před odesláním tiše vrátil
 *     na stav z tisku CN;
 *   – prázdný Set, když zakázka v rejstříku serveru vůbec není (nic z ní na
 *     serveru neleží, každý zámek je nový);
 *   – null = nevíme (rejstřík nenačtený, zakázka v něm je, poslední verze je
 *     cizí). Pak se nečeká: zmrazení a vrácení by smazalo úpravy po CN,
 *     kdežto nový zámek s rozešlými daty server sám odmítne (409). */
function zamekServerZamcene() {
  const t = (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.posledni) || '';
  const jmeno = (typeof uloJmenoSouboru === 'function' && typeof ZAK !== 'undefined' && ZAK) ? uloJmenoSouboru(ZAK) : '';
  if (_zamekServerZamky.text !== t) {
    let z = null;
    try { z = t ? JSON.parse(t) : null; } catch (e) { z = null; }   // nečitelné = nic nevíme
    const ids = new Set();
    ((z && Array.isArray(z.varianty)) ? z.varianty : []).forEach(x => { if (x && variantaUzamcena(x)) ids.add(x.id); });
    _zamekServerZamky.text = t; _zamekServerZamky.ids = ids;
    _zamekServerZamky.jmeno = (z && typeof uloJmenoSouboru === 'function') ? uloJmenoSouboru(z) : null;
  }
  if (_zamekServerZamky.jmeno && _zamekServerZamky.jmeno === jmeno) return _zamekServerZamky.ids;
  const rej = (typeof ONLINE_STAV !== 'undefined' && Array.isArray(ONLINE_STAV.rejstrik)) ? ONLINE_STAV.rejstrik : [];
  if (jmeno && rej.length && !rej.some(r => r && r.soubor === jmeno)) return new Set();
  return null;
}
function zamekSnimekCekaNaServer(v) {
  if (!v || !variantaUzamcena(v) || !v.zamek.snimek) return false;
  /* Ze souboru se nic neukládá — server snímek neověřuje (Z1 beze změny);
   * paměť tisků by se tu nikdy nevyprázdnila, proto se ptá první. */
  if (typeof onlineMozne !== 'function' || !onlineMozne()) return false;
  /* Bez přihlášení (a tedy i v režimu složky) se do databáze nic neukládá —
   * zmrazení „do uložení" by trvalo navždy (K8-K4, #517). Jako ze souboru. */
  if (typeof ONLINE_STAV === 'undefined' || !ONLINE_STAV || !ONLINE_STAV.ja) return false;
  if (ZAMEK_SNIMEK_NEULOZENY.has(v.id)) return true;
  const ids = zamekServerZamcene();
  return !!ids && !ids.has(v.id);
}
/* Srovná data čekajících variant podle snímku; vrací id čekajících (po
 * úspěšném uložení je zamekSnimkyUlozeno vyřadí). */
function zamekSnimkyVrat() {
  const ids = [], vraceno = [];
  ((typeof ZAK !== 'undefined' && ZAK.varianty) || []).forEach(v => {
    if (!zamekSnimekCekaNaServer(v)) { if (v) ZAMEK_SNIMEK_NEULOZENY.delete(v.id); return; }
    ids.push(v.id);
    const s = v.zamek.snimek;
    const cerstvy = zamekSnimekSpocti(v);
    if (JSON.stringify(cerstvy) === JSON.stringify(s)) return;
    /* KK896 (#896): liší-li se data od snímku JEN kontaktní osobou zákazníka
     * (volná i před uložením zámku), opíše se kontakt do snímku — nic se
     * nevrací a server snímek přijme (ověřuje ho proti týmž datům). */
    if (typeof zamekSnimekBezKontaktu === 'function' && zamekSnimekBezKontaktu(cerstvy) === zamekSnimekBezKontaktu(s)) {
      v.zamek.snimek = cerstvy;
      return;
    }
    const kopie = x => JSON.parse(JSON.stringify(x));
    vraceno.push(v.nazev || v.id);
    v.data = v.data || {};
    ['kryci', 'kryciProj'].forEach(k => { if (s[k] == null) delete v.data[k]; else v.data[k] = kopie(s[k]); });
    if (typeof s.dph === 'number' && v.data.cenik) v.data.cenik.dph = s.dph;
    if (typeof s.dphProj === 'number' && v.data.proj && v.data.proj.cenik) v.data.proj.cenik.dph = s.dphProj;
  });
  /* Srovnání podle snímku se ohlásí (K8-K1) — nikdy potichu. */
  if (vraceno.length && typeof onlineZprava === 'function')
    try { onlineZprava(ZAMEK_SNIMEK_VRACENO + vraceno.join(', ') + '.', 'varovani'); } catch (e) { /* nevadí */ }
  return ids;
}
const ZAMEK_SNIMEK_VRACENO = 'Odeslaná nabídka ještě není na serveru: krycí list a DPH se před uložením vrátily '
  + 'na stav z tisku cenové nabídky (server jinak zámek nepřijme) — varianta ';
/* Smlouva vytištěná dřív, než se zámek nabídky uložil (K7-K2, K8-K6): do
 * snímku se opíšou JEN pole, která SoD do krycích listů doplnila (číslo SoD,
 * datum podpisu) — zbytek snímku zůstává z tisku CN. */
function zamekSnimekDoplnSod(v) {
  const s = v && v.zamek && v.zamek.snimek;
  if (!s || !v.data) return;
  const kopie = x => JSON.parse(JSON.stringify(x));
  [['kryci', typeof KRYCI_SOD_OPIS !== 'undefined' ? KRYCI_SOD_OPIS : []],
   ['kryciProj', typeof KRYCI_PROJ_SOD_OPIS !== 'undefined' ? KRYCI_PROJ_SOD_OPIS : []]].forEach(([list, opis]) => {
    const h = v.data[list] && v.data[list].hodnoty;
    if (!h) return;
    opis.forEach(id => {
      if (h[id] === undefined) return;
      if (!s[list] || typeof s[list] !== 'object') s[list] = { hodnoty: {} };
      if (!s[list].hodnoty || typeof s[list].hodnoty !== 'object') s[list].hodnoty = {};
      s[list].hodnoty[id] = kopie(h[id]);
    });
  });
}
function zamekSnimkyUlozeno(ids) { (ids || []).forEach(id => ZAMEK_SNIMEK_NEULOZENY.delete(id)); }

/* Volá se ze dvou míst: po stažení nabídky do Wordu a z tiskového náhledu
 * (okno náhledu si sáhne přes window.opener). Zamykají jen dokumenty, které
 * jdou zákazníkovi – viz ZAMEK_DOKUMENTY v zamek.js. */
function zamekPoTisku(typ, varId, sablona, navic) {
  if (!dokumentZamyka(typ)) return null;
  const v = (varId && ZAK.varianty.find(x => x.id === varId)) || aktivniVarianta(ZAK);
  if (!v) return null;
  const prvni = !variantaUzamcena(v);
  let otisk = null, vysledek = null;
  /* První smlouva o dílo zamkne číslo SoD a datum podpisu (#366): opíšou
   * se do krycích listů dřív, než zámek pole uzavře. */
  if (typeof zamekPrvniSmlouva === 'function' && zamekPrvniSmlouva(v, typ)) {
    try { if (typeof kryciZmrazSod === 'function') kryciZmrazSod(ZAK, v, JEKLY); } catch (e) {}
    try { if (typeof kryciProjZmrazSod === 'function') kryciProjZmrazSod(ZAK, v); } catch (e) {}
    /* Smlouva vytištěná dřív, než se zámek nabídky uložil (K7-K2): opsané
     * číslo SoD a datum podpisu nejsou v nabídce, snímek je ale nese celý —
     * jinak by se data od snímku rozešla a server by uložení odmítl. */
    if (!prvni && zamekSnimekCekaNaServer(v)) zamekSnimekDoplnSod(v);
  }
  if (prvni) {
    try { otisk = zamekOtiskZPorovnani(porovnaniData(), v.id); } catch (e) { otisk = null; }
    /* CELÝ VÝSLEDEK SE BERE PŘI PRVNÍM ZAMČENÍ (nálezy A1 a D1, rozhodnutí
     * J. V. 15. 9. 2026). Tohle je ten jediný okamžik, kdy nabídka odchází —
     * od téhle chvíle se má chovat jako PDF. Bere se celý výsledek OCK i PROJ
     * a kurz EUR; bez kurzu by se cizojazyčný dotisk téže nabídky už nedal
     * vyrobit, protože doplnit ho do zamčené varianty nelze.
     *
     * Každý další tisk téže varianty sem nesahá (`prvni`), takže se otisk
     * nepřepíše novějším výpočtem a zakázka neroste.
     *
     * Výsledek skládá zamekVysledekSpocti — TÝŽ kód, kterým ho server při
     * prvním uložení zámku ověřuje (B59). */
    vysledek = zamekVysledekSpocti(v, JEKLY, (typeof buildVerze === 'function') ? buildVerze() : '');
    /* S nabídkou zamrznou i podmínky krycích listů předvyplněné z Nastavení
     * (P9.5, rozhodnutí J. V. 29. 9. 2026) — pozdější smlouva ani dotisk
     * nesmí nést jiné podmínky, než jaké odešly. */
    try { if (typeof kryciZmrazPodminky === 'function') kryciZmrazPodminky(ZAK, v, JEKLY); } catch (e) {}
    try { if (typeof kryciProjZmrazPodminky === 'function') kryciProjZmrazPodminky(ZAK, v); } catch (e) {}
  }
  /* Snímek krycích listů a DPH odeslané nabídky (Z1) — až PO zmrazení
   * podmínek, aby nesl i předvyplněné věty. Server ho u nového zámku
   * spočítá z dat znovu (klientskému nevěří). */
  const snimek = (prvni && typeof zamekSnimekSpocti === 'function') ? zamekSnimekSpocti(v) : null;
  if (snimek) ZAMEK_SNIMEK_NEULOZENY.add(v.id);
  /* VZ-E3 (#602): razítko „komu" (jen víc zákazníků) — zákazník z okamžiku,
   * kdy dokument vznikl (navic.zakaznik), jinak otevřený. `zamek.cislo`
   * zůstává číslo varianty bez písmene (společné všem zákazníkům varianty,
   * B56); číslo s písmenem nese razítko. */
  let komu = null;
  if (typeof vzRezim === 'function' && vzRezim(ZAK) && typeof vzRazitkoSnimek === 'function') {
    const kid = (navic && typeof navic.zakaznik === 'string' && navic.zakaznik) ? navic.zakaznik
      : (typeof vzTiskId === 'function' ? vzTiskId() : '');
    komu = vzRazitkoSnimek(ZAK, kid || vzRidiciId(ZAK), v, typ);   // K58-N1: číslo podle dokumentu (PROJ)
  }
  /* #665: snímek zpracovatele (přihlášený) — server ho při uložení přepíše z relace. */
  const zpracovatel = (prvni && typeof zamekZpracovatelSnimek === 'function' && typeof zpracovatelAktualni === 'function')
    ? zamekZpracovatelSnimek(zpracovatelAktualni()) : null;
  /* DT #745: den na papíře odeslané nabídky — z tiskového náhledu ten, který
   * náhled ukazuje (navic.datumNabidky), jinak dnešek v Europe/Prague
   * (Word vzniká těsně před zámkem; zámek tiskem SoD = den odeslání). */
  const datumNabidky = !prvni ? null
    : (navic && typeof zamekDatumNabidkyProblem === 'function' && !zamekDatumNabidkyProblem(navic.datumNabidky, new Date().toISOString()))
      ? navic.datumNabidky : (typeof zamekDenPraha === 'function' ? zamekDenPraha() : null);
  /* PDE #830: jazyk prvního tisku cenové nabídky (měnu z něj odvodí zámek i server);
   * náhled bez údaje = česky (skript náhledu ho nese jen u cizího jazyka). */
  const jazyk = !prvni ? '' : (navic && typeof navic.jazyk === 'string' && navic.jazyk) ? navic.jazyk : 'cz';
  zamkniVariantu(v, Object.assign({ typ, kdo: zamekKdo(), cislo: zamekCisloPapir(ZAK, v, typ), otisk, vysledek, snimek, zpracovatel, datumNabidky, jazyk,
                      sablona: sablona || null, slovnik: zamekSlovnikTed(), sod: (navic && navic.sod) || null }, komu ? { zakaznik: komu } : {}));
  render();
  /* PN2 #870 (O5): první tisk cenové nabídky BEZ DEALU — volba „deal doplním později“ /
   * „zakázka deal mít nebude“ jde v těle prvního uložení zámku (U1); uložení i karta
   * odeslání proto počkají na odpověď (tisk je už hotový, nic ho nezastaví — P1). */
  if (prvni && typeof pnUiO5PoTisku === 'function' && pnUiO5PoTisku(v, typ)) return v.zamek;
  const ulozeni = zamekPoTiskuUloz() ? globalThis.ZAMEK_ULOZ_SLIB : null;
  /* PO #116: první zámek cenovou nabídkou = odeslání — karta „Odeslání do
   * Pipedrive“ po uložení zámku ukáže, co se zapíše (tisk nikdy neblokuje). */
  if (prvni && typeof odeslPdPoZamku === 'function') { try { odeslPdPoZamku(v, typ, ulozeni); } catch (e) { /* tisk pokračuje */ } }
  return v.zamek;
}

/* TISK = HNED ULOŽIT (Z1-4, rozhodnutí J. V. 22. 10. 2026). Odeslaný dokument
 * se zapíše do databáze rovnou, ne až autosavem — mezi tiskem a uložením tak
 * nevznikne okno, ve kterém by se změna podmínek dostala do snímku zámku.
 * Jen online a přihlášeně; ze souboru z disku beze změny (onlineMozne).
 * Souběh se zápisem, který už běží, řeší fronta v onlineUloz (`fronta: true`,
 * K7-K1 — bez ní se tiché uložení během autosave zahodilo a zámek zůstal jen
 * v prohlížeči). */
function zamekPoTiskuUloz() {
  if (typeof onlineMozne !== 'function' || !onlineMozne()) return false;
  if (typeof ONLINE_STAV === 'undefined' || !ONLINE_STAV.ja || typeof onlineUloz !== 'function') return false;
  /* PO #116: slib uložení si bere karta odeslání do Pipedrive (čeká na zámek na serveru). */
  try { globalThis.ZAMEK_ULOZ_SLIB = onlineUloz({ tiche: true, fronta: true }); } catch (e) { globalThis.ZAMEK_ULOZ_SLIB = null; return false; }
  return true;
}

/* ---------- UIX5 #929: křížek k zavření informačních lišt ----------
 * Zadání J. V. 17. 12. 2026: „přidej na levou stranu informativních lišt křížek
 * k jejich zavírání — někdy nepotřebuji žádnou volbu a chci je jen zhasnout."
 * Zavření lištu JEN SKRYJE v tomto okně: nic se neukládá, zámek ani data
 * zakázky se nemění. Platí pro tutéž zakázku (stejný objekt ZAK, nebo stejné
 * číslo — uložení online zakázku znovu načte) — po načtení / založení jiné
 * zakázky, po F5 nebo když se stav lišty změní (nový tisk, jiná varianta,
 * novější záloha) se lišta ukáže znovu. Varovné lišty (zápis do složky
 * selhal, ukázková data, náhled uživatele, prostředí) křížek nemají záměrně. */
function listaZavrenaStav() {
  let st = globalThis.LISTY_ZAVRENE;
  const cislo = (typeof ZAK !== 'undefined' && ZAK && ZAK.cislo) || '';
  if (!st || !(st.zak === ZAK || (cislo && st.cislo === cislo))) {
    st = globalThis.LISTY_ZAVRENE = { zak: (typeof ZAK !== 'undefined') ? ZAK : null, cislo, klice: new Set() };
  }
  st.zak = (typeof ZAK !== 'undefined') ? ZAK : null;
  return st;
}
function listaZavrena(klic) { return listaZavrenaStav().klice.has(klic); }
function listaZavriUI(klic) {
  listaZavrenaStav().klice.add(klic);
  if (typeof renderZamekLista === 'function') renderZamekLista();
}
/* Křížek stojí vlevo, před ikonou; třída cteni-ok = živý i v režimu jen ke čtení. */
function listaKrizek(klic, co) {
  return `<button class="lista-krizek cteni-ok" onclick="listaZavriUI('${escJs(klic)}')"
      title="zavřít ${esc(co || 'lištu')} — jen skryje v tomto okně, nic se nemění; po načtení jiné zakázky se ukáže znovu"
      aria-label="Zavřít lištu">✕</button>`;
}

/* ---------- lišta se stavem zámku ---------- */

function zamekLista() {
  const v = aktivniVarianta(ZAK);
  const z = zamekInfo(v);
  if (!z) return '';
  const kdy = (z.kdy || '').slice(0, 10);
  const pocet = Array.isArray(z.tisky) ? z.tisky.length : 1;
  /* Razítko serveru o ověření zmrazeného výsledku (B59) — ukazuje se jen
   * rozpor nebo neověření; shoda je běžný stav a lištu nezatěžuje. */
  const overeni = (typeof zamekOvereniText === 'function') ? zamekOvereniText(z.overeni) : '';
  /* Částky bez zmrazeného výsledku počítá dnešní jádro (B130) — řekne se to. */
  /* Jen strany, které zakázka počítá (jen OCK / jen PROJ — revize 13. 10.). */
  const dnes = ((typeof zamekPrepoctenoDnes === 'function') ? zamekPrepoctenoDnes(v) : [])
    .filter(s => !(s === 'proj' && ZAK.jenOck) && !(s === 'ock' && ZAK.jenProj));
  const dnesText = dnes.length ? 'Částky ' + (dnes.length === 2 ? 'OCK i PROJ' : dnes[0].toUpperCase())
    + ' nejsou u zámku zmrazené — zobrazují se přepočtené dnes '
    + 'a od odeslaného dokumentu se mohou lišit.' : '';
  /* JEDNOŘÁDKOVÁ INFORMACE (#404, J. V. 13. 10. 2026): „Odeslaná nabídka …
   * (vytištěno …) — needituje se" a dvě tlačítka, bez dlouhého textu.
   * Řádky B59 (rozpor ověření) a B130 (částky nejsou zmrazené) zůstávají —
   * nesou varování, ne návod. Odemknutí správcem má vlastní modrý pruh. */
  const st = listaZakazkyStav();
  const modra = st.lista === 'odeslana' && st.modra;
  /* OP30 #853: autor v lhůtě 30 min od prvního tisku — pruh se zbývajícím časem. */
  const op30 = zamekOp30Posud(v);
  if (op30.smi) zamekOp30Planuj();
  /* UIX5 #929: klíče zavřených lišt — nový tisk / jiná varianta = lišta znovu. */
  const kZamek = 'zamek|' + v.id + '|' + (z.kdy || '') + '|' + pocet;
  const kOdemk = 'odemknout|' + v.id + '|' + (z.kdy || '');
  const kOp30 = 'op30|' + v.id + '|' + (z.kdy || '');
  const ukazZamek = !listaZavrena(kZamek);
  const ukazModra = modra && !listaZavrena(kOdemk);
  const ukazOp30 = op30.smi && !listaZavrena(kOp30);
  return `${ukazZamek ? `<div class="zamek-lista">
    ${listaKrizek(kZamek, 'lištu odeslané nabídky')}
    <span class="ikona">🔒</span>
    <span><b>Odeslaná nabídka ${esc(v.nazev)} (${esc((typeof vzCisloDokladu === 'function' && vzCisloDokladu(ZAK, v)) || (typeof zamekCisloPapir === 'function' && zamekCisloPapir(ZAK, v, v.zamek && v.zamek.typ)) || variantaCislo(ZAK, v))})</b>
      (vytištěno ${esc(kdy)} jako ${esc(z.popis || 'cenová nabídka')}${pocet > 1 ? `, výtisků: ${pocet}` : ''}) — needituje se.${overeni
        ? `<span class="zamek-overeni">⚠ ${esc(overeni)}</span>` : ''}${dnesText
        ? `<span class="zamek-overeni zamek-dnes">⚠ ${esc(dnesText)}</span>` : ''}</span>
    <span class="sp"></span>
    <button class="cteni-ok" onclick="zamekKlonUI('${escJs(v.id)}')"
      title="založit novou variantu jako kopii odeslané a pokračovat v ní — odeslaná zůstane, jak odešla">Klonovat a pokračovat</button>
    <!-- Založit novou zakázku (8. 9. 2026, zadání J. V.: „když chci začít novou
         zakázku, musím nejprve klonovat tu starou, což je hloupost"). Táž cesta
         jako tlačítko ✚ Nová zakázka v liště — potvrzení, prázdná zakázka. -->
    <!-- ZL2 #898 (J. V. 9. 12. 2026): modré (primary) je jen Založit novou, ostatní šedá. -->
    <button class="primary cteni-ok" onclick="novaZakazkaUI()"
      title="začít novou prázdnou zakázku — tahle zůstane uložená tak, jak odešla">Založit novou zakázku</button>
    <!-- ZL2 #898 (J. V. 9. 12. 2026): tlačítko načtení zakázky všude, kde je
         založení nové — táž cesta jako ve žluté liště (#865). -->
    ${listaNactiTlacitko()}
  </div>` : ''}${ukazModra ? `
  <div class="zamek-lista zamek-cteni zamek-odemknout">
    ${listaKrizek(kOdemk, 'lištu odemčení')}
    <span class="ikona">🔓</span>
    <span class="sp"><b>Odeslanou nabídku můžete odemknout k úpravám.</b>
      Odemčení se zapíše do zakázky i s důvodem; obchodník tuhle možnost nemá.</span>
    <button class="primary cteni-ok" onclick="zamekOdemkniUI('${escJs(v.id)}')">Odemknout k úpravám</button>
  </div>` : ''}${ukazOp30 ? `
  <div class="zamek-lista zamek-cteni zamek-op30" id="zamekOp30">
    ${listaKrizek(kOp30, 'lištu opravy nabídky')}
    <span class="ikona">🕒</span>
    <span class="sp"><b>Opravit nabídku — zbývá ${esc(op30ZbyvaText(op30.zbyvaMs))}</b> z lhůty 30 minut od prvního tisku
      (čas určuje server). ${esc(OP30_VAROVANI)}</span>
    <button class="cteni-ok" onclick="zamekOpravUI('${escJs(v.id)}')"
      title="odemknout odeslanou nabídku k opravě se stejným číslem — jen autor, jen do 30 minut od prvního tisku">Opravit nabídku</button>
  </div>` : ''}`;
}

function renderZamekLista() {
  const el = document.getElementById('zamekLista');
  if (el) el.innerHTML = zamekLista() + ((typeof odeslPdKarta === 'function') ? odeslPdKarta() : '');   // PO #116
  renderListaZakazky();
}

/* ---------- JEDINÁ ŽLUTÁ LIŠTA ROZPRACOVANÉ ZAKÁZKY (#404, 13. 10. 2026) ----------
 *
 * Nahrazuje dvě lišty: žlutou „V prohlížeči je rozpracovaná kalkulace…
 * Obnovit / Zahodit zálohu" (dřív v historie.js) a modrou „Nabídka je
 * otevřená jen ke čtení… Odemknout k úpravám" (dřív zamekCteniLista
 * v common.js nad kalkulacemi a ceníky). Kterou lištu ukázat, rozhoduje
 * model listaZakazkyRozhodni (zamek.js, test_lista_zakazky.js); tady se jen
 * kreslí a obsluhují tlačítka. Lišta je jedna nad záložkami, takže je vidět
 * na každé záložce (dřív ji musely nést jednotlivé stránky). */
function listaZakazkyStav() {
  const ja = (typeof ONLINE_STAV !== 'undefined') ? ONLINE_STAV.ja : null;
  /* HIST žije v historie.js (poslední soubor sestavení) — při render() před
   * jeho vyhodnocením by i `typeof` na const v mrtvé zóně spadl. */
  let zaloha = null;
  try { zaloha = HIST.nabidka || null; } catch (e) { zaloha = null; }
  let otevrena = '';
  if (zaloha) { try { otevrena = JSON.stringify(ZAK); } catch (e) { /* cyklus – nevadí */ } }
  const prava = { odemknout: typeof smiZobrazit === 'function' && smiZobrazit('zamek.odemknout') };
  const cteni = (typeof zamekCteniJe === 'function') && zamekCteniJe();
  return listaZakazkyRozhodni(ZAK, zaloha, ja, prava, { cteni, otevrena });
}

function listaKdyText(kdy) {
  const t = Date.parse(kdy || '');
  return Number.isNaN(t) ? '' : new Date(t).toLocaleString('cs-CZ');
}

/* UIX5 #929: klíč žluté lišty — novější záloha nebo jiná zakázka ji ukáže znovu. */
function listaZakazkyKlic(r) {
  return 'rozpracovana|' + (r.co || '') + '|' + (r.kdy || '') + '|' + (r.jinaZaloha ? (r.jinaZaloha.kdy || '1') : '');
}

function listaZakazkyHtml(r) {
  if (r.lista !== 'rozpracovana') return '';
  const kdy = listaKdyText(r.kdy);
  const zdroj = r.obnovit && !(typeof zamekCteniJe === 'function' && zamekCteniJe())
    ? ' (záloha v prohlížeči)' : '';
  const jina = r.jinaZaloha
    ? `<button class="odkaz" onclick="listaObnovJinouUI()" title="otevřít místo téhle zakázky rozpracovanou práci uloženou v prohlížeči">obnovit zálohu jiné kalkulace (${esc(r.jinaZaloha.co)}${
        listaKdyText(r.jinaZaloha.kdy) ? ', ' + esc(listaKdyText(r.jinaZaloha.kdy)) : ''})</button>` : '';
  return `${listaKrizek(listaZakazkyKlic(r), 'lištu rozpracované zakázky')}<span>✎ <b>Rozpracovaná zakázka</b> ${esc(r.co)}${zdroj}${kdy ? ', naposledy ' + esc(kdy) : ''}.${
      r.cizi ? ' ' + esc(r.cizi) : ''}</span>
    <span class="sp"></span>
    ${r.pokracovat ? `<button class="cteni-ok" onclick="listaPokracujUI()"
      title="${r.obnovit ? 'obnovit rozpracovanou práci z prohlížeče a pokračovat v ní' : 'odemknout zakázku k úpravám — změny se pak zase ukládají samy'}">Pokračovat v rozpracované zakázce</button>` : ''}
    <button class="primary cteni-ok" onclick="listaZalozNovouUI()" title="začít novou prázdnou zakázku">Založit novou zakázku</button>
    ${listaNactiTlacitko()}
    ${jina}
    ${r.zahodit ? '<button class="odkaz" onclick="historieZahodZalohu()" title="smazat zálohu rozpracované kalkulace uloženou v prohlížeči">Zahodit zálohu</button>' : ''}`;
}

/* Načíst existující zakázku (ZL #865, zadání J. V. 3. 12. 2026) — tlačítko
 * napravo od Pokračovat / Založit novou. Bere TUTÉŽ cestu jako 📂 Načíst
 * zakázku v liště zakázky (zakNactiUI: přihlášený → okno Zakázky online,
 * složka _DB → okno úložiště, jinak výběr souboru); proto i stejná viditelnost:
 * kde ta funkce v sestavení není, tlačítko se nekreslí. Samotné otevření okna
 * na zálohu v prohlížeči nesahá — kdo z okna nic nenačte, o zálohu nepřijde. */
function listaNactiTlacitko() {
  if (typeof zakNactiUI !== 'function') return '';
  return '<button class="cteni-ok" onclick="zakNactiUI()" title="otevřít okno se seznamem existujících zakázek">Načíst existující zakázku</button>';
}

function renderListaZakazky() {
  const el = document.getElementById('obnovaLista');
  if (!el || typeof ZAK === 'undefined') return;
  let r = listaZakazkyStav();
  /* Záloha odeslané nebo přežité zakázky se tiše zahodí (#404, bod 2) —
   * a model se zeptá znovu, už bez ní. */
  if (r.zahoditTise && typeof historieZalohaZahodTise === 'function') {
    historieZalohaZahodTise(HIST.nabidka);
    r = listaZakazkyStav();
  }
  /* UIX5 #929: zavřená žlutá lišta (táž zakázka, táž záloha) se nekreslí. */
  const html = (r.lista === 'rozpracovana' && listaZavrena(listaZakazkyKlic(r))) ? '' : listaZakazkyHtml(r);
  el.innerHTML = html;
  el.classList.toggle('zobraz', !!html);
}

/* Pokračovat v rozpracované zakázce (do ZL #865 „…kalkulaci“) = odemknout režim jen ke čtení
 * (smí-li to uživatel — B-pravidlo zamekCteniSmiOdemknout, náhled zastaví)
 * a je-li v prohlížeči novější záloha, obnovit ji. */
function listaPokracujUI() {
  const r = listaZakazkyStav();
  if (r.lista !== 'rozpracovana' || !r.pokracovat) return;
  if (typeof zamekCteniJe === 'function' && zamekCteniJe()) {
    zamekCteniOdemkniUI();
    if (zamekCteniJe()) return;   // zastavil náhled nebo právo
  }
  if (r.obnovit) {
    /* Záloha JINÉ zakázky než té, která je otevřená pod jménem souboru
     * (typicky po startu, když se mezitím otevřela poslední zakázka):
     * obnova nesmí zdědit jméno souboru, jinak by se cizí práce uložila
     * přes otevřenou zakázku. */
    const zal = HIST.nabidka;
    const pojmenovana = (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.soubor)
      || (typeof ULO_STAV !== 'undefined' && ULO_STAV.soubor);
    if (pojmenovana && !listaZalohaStejna(ZAK, zal) && typeof zakOdpojUlozeni === 'function') zakOdpojUlozeni();
    historieObnovZalohu();
  } else historieSkryjListu();
  render();
  /* #915 ZL3: ze Zákazníků, Přehledu, Ceníku či Schvalování na kalkulaci zakázky. */
  if (typeof zakPrepniNaKalkulaci === 'function') zakPrepniNaKalkulaci('pokracovat');
}

/* Obnova zálohy jiné kalkulace z liště otevřené zakázky (odkaz, #404). */
async function listaObnovJinouUI() {
  const r = listaZakazkyStav();
  if (!r.jinaZaloha) return;
  if (!await potvrd('Obnovit rozpracovanou kalkulaci ' + r.jinaZaloha.co + ' ze zálohy v prohlížeči?\n\n'
    + 'Otevřená zakázka se zavře (v databázi zůstane, jak je); obnovená kalkulace zatím není uložená.',
    { nadpis: 'Obnovit zálohu jiné kalkulace', ano: 'Obnovit zálohu', ne: 'Zrušit' })) return;
  if (typeof zakOdpojUlozeni === 'function') zakOdpojUlozeni();
  historieObnovZalohu();
  render();
}

/* Založit novou zakázku (do ZL #865 „…kalkulaci“) — táž cesta jako ✚ Nová zakázka (potvrzení,
 * prázdná zakázka). Nabídka zálohy se tím vyřídí jen tehdy, když nová
 * zakázka opravdu vznikla; záloha v prohlížeči zůstává, dokud ji nepřepíše
 * nová práce. */
async function listaZalozNovouUI() {
  const pred = ZAK;
  await novaZakazkaUI();
  if (ZAK !== pred && typeof historieSkryjListu === 'function') historieSkryjListu();
}

/* Stav varianty do přehledové tabulky (sloupec „Stav"). */
function zamekStavText(v) {
  const z = zamekInfo(v);
  if (z) return `<span class="zamek-stav zamceno" title="${esc((z.popis || '') + ' · ' + (z.kdy || '').slice(0, 10))}">🔒 odeslána</span>`;
  if (Array.isArray(v.odemceni) && v.odemceni.length)
    return `<span class="zamek-stav odemceno" title="odemkl správce – viz historie v souboru zakázky">🔓 odemčena</span>`;
  return `<span class="zamek-stav">rozpracovaná</span>`;
}
