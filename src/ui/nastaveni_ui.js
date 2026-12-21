/* ================= NASTAVENÍ (ozubené kolo, jen administrátor) =================
 * Modální panel s vnitřními záložkami:
 *   Obecné      – role/přístup, viditelnost záložek, zobrazení nákladů, přístupová práva.
 *   Uživatelé   – příprava správy účtů (zatím náhled, bez přihlášení – viz SET-1).
 *   Slevy       – návrh slevových schémat, stropy dle role, schvalování (viz ZAK-10).
 *   Šablony     – nahrané .docx šablony + jejich jazykové mutace (N1).
 *   Konfigurace – export/import konfigurace.json (N3 / SET-2), jen administrátor.
 * Vše je zatím v rámci relace (NAST v common.js); konfigurace.json je most, než
 * bude skutečné úložiště. */

function otevriNastaveni() { renderNastaveni(); document.getElementById('nastaveni-overlay').style.display = 'flex'; }
function zavriNastaveni() { document.getElementById('nastaveni-overlay').style.display = 'none';
  if (typeof pripominkyOpustit === 'function') pripominkyOpustit(); }   // PR N2: nový klíč jen na záložce
function nastOtevreno() { const o = document.getElementById('nastaveni-overlay'); return o && o.style.display !== 'none'; }
function nastRefresh() {
  // změna v Nastavení = důvod zapsat do složky (se zpožděním, viz ui/nastaveni_db_ui.js)
  if (typeof nastdbZmeneno === 'function') nastdbZmeneno();
  /* render() si otevřené okno Nastavení překreslí sám (od 21. 8. 2026
   * večer) — druhé volání by jen zdvojilo práci. */
  render();
}
/* Vnitřní záložky Nastavení (#136). Do 5. 8. 2026 se skládaly ručně přímo
 * v renderNastaveni() a dvě z nich (Firma, Konfigurace, Slovník) měly kolem
 * sebe `jeAdmin() ? … : ''`. Od zavedení matice zobrazení se každá záložka
 * ptá na svůj klíč, takže se dá vedoucímu přidělit třeba Slovník bez toho,
 * aby dostal zbytek administrátorských funkcí. Seznam je tu jako data,
 * protože ho potřebují dvě místa (proužek záložek i výběr těla panelu)
 * a rozejít se nesmí — jinak by šlo otevřít panel, ke kterému není tlačítko.
 *
 * Záložky bez klíče (Obecné) vidí každý, kdo se do Nastavení dostal. */
/* #923 UIX4 (16. 12. 2026, prototyp schválený J. V.): místo patnácti záložek
 * ve dvou řadách levý panel s pěti skupinami a úvodním Přehledem. Id panelů,
 * které jen změnily jméno nebo skupinu, zůstávají (odkazy z aplikace i testů
 * na nastPanel('firma') apod. platí dál); zaniklé `obecne` vede na Přehled. */
const NAST_SKUPINY = [
  { id: 'uvod', nazev: '' },
  { id: 'lide', nazev: 'Lidé a práva' },
  { id: 'firma', nazev: 'Firma a dokumenty' },
  { id: 'ceny', nazev: 'Ceny a pravidla' },
  { id: 'data', nazev: 'Napojení a data' },
  { id: 'provoz', nazev: 'Provoz' },
];
const NAST_PANEL_ALIAS = { obecne: 'prehled', prenos: 'konfigurace' };
/* Dřívější jména záložek — jen pro hledání v levém panelu: hlášky aplikace
 * a příručky na ně ještě odkazují („Nastavení → Smlouvy / Šablony“). */
const NAST_DRIVE = { prehled: 'Obecné', nahled: 'Obecné Zobrazení', zobrazeni: 'Zobrazení', firma: 'Firma',
  sablony: 'Smlouvy / Šablony', texty: 'Smlouvy / Šablony Firma', databaze: 'Databáze', pdmapa: 'Mapa polí CRM',
  konfigurace: 'Konfigurace Databáze', udrzba: 'Databáze' };
const NAST_PANELY = [
  { id: 'prehled', skupina: 'uvod', nazev: 'Přehled', popis: 'Co v nastavení čeká na pozornost.', telo: () => nastPrehled() },
  { id: 'uzivatele', skupina: 'lide', nazev: 'Uživatelé', popis: 'Účty, role a hesla.', klic: 'nastaveni.uzivatele', telo: () => nastUzivatele() },
  { id: 'zobrazeni', skupina: 'lide', nazev: 'Co kdo vidí', popis: 'Které části aplikace vidí obchodník, vedoucí a administrátor.',
    klic: 'nastaveni.zobrazeni', telo: () => nastZobrazeni() },
  /* Bez klíče: vypínač „Moje obrazovka“ je pro každého, kdo se do Nastavení
   * dostal (dřív na záložce Obecné); náhled cizí role uvnitř jen správci. */
  { id: 'nahled', skupina: 'lide', nazev: 'Náhled a moje obrazovka', popis: 'Pohled jiné role a vypínače pro tuto obrazovku.', telo: () => nastNahled() },
  /* Firemní údaje: měnit smí jen administrátor (klíč drží server); vedoucí je
   * od #923 vidí jen ke čtení. */
  { id: 'firma', skupina: 'firma', nazev: 'Firemní údaje', popis: 'Údaje zhotovitele pro nabídku, smlouvu a krycí list.',
    smi: () => nastFirmaSmi(), telo: () => nastFirma() },
  { id: 'sablony', skupina: 'firma', nazev: 'Šablony dokumentů', popis: 'Soubory Wordu, ze kterých tisknou všichni přihlášení.',
    klic: 'nastaveni.sablony', telo: () => nastSablony() },
  { id: 'texty', skupina: 'firma', nazev: 'Podmínky a texty nabídky', popis: 'Platební podmínky, smluvní věty, lhůty a texty kapitol III.–VI.',
    klic: 'nastaveni.sablony', telo: () => nastTexty() },
  { id: 'slovnik', skupina: 'firma', nazev: 'Slovník překladů', popis: 'Překlady hodnot v cizojazyčných dokumentech.',
    klic: 'nastaveni.slovnik', telo: () => nastSlovnik() },
  { id: 'slevy', skupina: 'ceny', nazev: 'Slevy a marže', popis: 'Stropy slev podle role a spodní mez marže.', klic: 'nastaveni.slevy', telo: () => nastSlevy() },
  { id: 'standard', skupina: 'ceny', nazev: 'Standard OCK', popis: 'Limity, podle kterých je šachta standard, nebo atyp.',
    klic: 'nastaveni.standard', telo: () => nastStandard() },
  /* Databáze vidí každý přihlášený: jsou v ní tlačítka „Uložit online",
   * „Zakázky online…" a odhlášení (21. 8. 2026). */
  { id: 'databaze', skupina: 'data', nazev: 'Databáze a zálohy', popis: 'Spojení s online databází, ukládání a zálohy.', telo: () => nastDatabaze() },
  /* Controlling (#447, C2) — vedoucí a administrátor (#923, rozhodnutí J. V.
   * 16. 12. 2026; do té doby jen administrátor, J7). Natvrdo, ne přes matici;
   * hranici drží /api/controlling. */
  { id: 'controlling', skupina: 'data', nazev: 'Controlling', popis: 'Nákladové skupiny, mapování položek a export předkalkulace.',
    smi: () => typeof ctrlUiPanelSmi === 'function' && ctrlUiPanelSmi(),
    telo: () => nastControlling() },
  /* Mapa polí CRM (#114) — JEN administrátor, natvrdo; hranici drží /api/pd/pole. */
  { id: 'pdmapa', skupina: 'data', nazev: 'Pipedrive – mapa polí', popis: 'Která pole kalkulace se zapisují do kterých polí v Pipedrive.',
    jenAdmin: true, telo: () => nastPdMapa() },
  { id: 'konfigurace', skupina: 'data', nazev: 'Export a import', popis: 'Přenos nastavení a ceníku souborem, složka na disku.',
    smi: () => nastPrenosSmi(), telo: () => nastPrenos() },
  { id: 'udrzba', skupina: 'data', nazev: 'Údržba dat', popis: 'Jednorázové kontroly a opravy uložených zakázek.',
    smi: () => nastUdrzbaSmi(), telo: () => nastUdrzba() },
  /* Připomínky z aplikace (dávka PR) — JEN administrátor, natvrdo; hranici
   * drží /api/pripominky. Název nese počet nepřečtených, proto getter. */
  { id: 'pripominky', skupina: 'provoz', get nazev() { return typeof pripominkyZalozkaNazev === 'function' ? pripominkyZalozkaNazev() : '💬 Připomínky'; },
    popis: 'Podněty, které uživatelé poslali z aplikace.', jenAdmin: true, telo: () => nastPripominky() },
  /* Analytika (#25+#26+#27) — JEN administrátor, natvrdo (rozhodnutí 17. 8. 2026). */
  { id: 'analytika', skupina: 'provoz', nazev: 'Analytika', popis: 'Jak se aplikace používá a kolik času zabírají kalkulace.',
    jenAdmin: true, telo: () => nastAnalytika() },
  /* Zkušební funkce (VS #570) — JEN administrátor, natvrdo; hranici drží /api/funkce. */
  { id: 'funkce', skupina: 'provoz', nazev: 'Zkušební funkce', popis: 'Funkce ve vývoji. Na ostrém webu je nechte vypnuté.',
    jenAdmin: true, telo: () => nastFunkce() },
];
function nastPanelSmi(x) {
  if (x.smi) return !!x.smi();
  if (x.jenAdmin && !(typeof jeAdmin === 'function' && jeAdmin())) return false;
  return !x.klic || typeof smiZobrazit !== 'function' || smiZobrazit(x.klic);
}
/* #933 (hlášení J. V. 17. 12. 2026 z v17.12.2): vedoucí má od #923 Controlling
 * natvrdo rolí, ale ozubené kolo se řídilo jen právem `nastaveni.otevrit`
 * (výchozí: vedoucí ne) — ke stránce se tak neměl jak dostat. Kolo proto vidí
 * i ten, komu Controlling patří; ostatní stránky dál řídí matice. */
function nastOtevritSmi() {
  return !!(smiZobrazit('nastaveni.otevrit') || (typeof ctrlUiPanelSmi === 'function' && ctrlUiPanelSmi()));
}
function nastPanelyViditelne() { return NAST_PANELY.filter(nastPanelSmi); }
/* Vybraný panel se dohledává přes „smí ho vidět" — kdyby v NAST.panel zůstal
 * z dřívějška panel, na který uživatel po změně matice nárok nemá (nebo se
 * funkce zavolala z konzole), spadne to zpátky na Obecné, ne na prázdno. */
function nastPanelAktivni() {
  const p = NAST_PANEL_ALIAS[NAST.panel] || NAST.panel || 'prehled';
  return nastPanelyViditelne().find(x => x.id === p) || NAST_PANELY[0];
}
/* #ON (19. 11. 2026): přepnutí na Uživatele načte seznam účtů znovu na
 * pozadí — ať tečka „online“ a „Naposledy aktivní“ nejsou z doby přihlášení.
 * Do příchodu odpovědi zůstane vidět dosavadní seznam (žádné „Načítám…"). */
function nastPanel(p) {
  p = NAST_PANEL_ALIAS[p] || p;
  const obnovUcty = p === 'uzivatele' && NAST.panel !== 'uzivatele' && typeof ONLINE_STAV !== 'undefined'
    && ONLINE_STAV.uzivateleNacteno && ONLINE_STAV.bezi && typeof jeAdminOnline === 'function' && jeAdminOnline();
  if (p !== 'pripominky' && typeof pripominkyOpustit === 'function') pripominkyOpustit();   // PR N2
  NAST.panel = NAST_PANEL_ALIAS[p] || p; renderNastaveni();
  if (obnovUcty) onlineUzivateleNacti().then(() => {
    if (nastOtevreno() && NAST.panel === 'uzivatele') renderNastaveni(); });
}

/* Přepínač rolí je z doby před přihlašováním – byl to náhled pro toho,
 * kdo si soubor otevřel na svém disku. Od chvíle, kdy role chodí ze
 * serveru, se přes něj nesmí zapnout pohled administrátora nikomu, komu
 * ho server nepřiznal: skryté záložky Ceník OCK a Ceník projekce se
 * schovávají právě podle `NAST.jeAdmin` a data v prohlížeči už jsou.
 * Skrýt tlačítko nestačí, funkce jde zavolat i z konzole. */
function nastSetAdmin(v) {
  if (v && typeof smiPohledAdmina === 'function' && !smiPohledAdmina()) {
    hlaska('Pohled administrátora má jen účet s rolí Administrátor. '
      + 'Potřebujete-li vidět ceník, požádejte administrátora.');
    return;
  }
  NAST.jeAdmin = !!v; nastRefresh();
}
/* `nastToggleTab` zanikla 20. 8. 2026 spolu s duplicitním seznamem záložek
 * v Nastavení → Obecné. Viditelnost záložek řídí výhradně matice zobrazení
 * (Nastavení → Zobrazení), která platí po rolích a bydlí na serveru. */
function nastSetNaklady(v) { NAST.zobrazitNaklady = !!v; nastRefresh(); }

/* ---- Uživatelé ---- */
function uzAdd() { NAST.uzivatele.push({ jmeno: 'Nový uživatel', email: '', role: NAST.role[0], aktivni: true }); nastRefresh(); }
function uzDel(i) { NAST.uzivatele.splice(i, 1); nastRefresh(); }
function uzSet(i, k, v) { NAST.uzivatele[i][k] = v; nastRefresh(); }

/* ---- Firemní údaje (SET-3) – jen administrátor ---- */
function firmaSet(id, v) {
  if (!jeAdmin()) return;
  if (!NAST.firma) NAST.firma = firmaDefault();
  NAST.firma[id] = v;
  /* #40 – kdo si údaje přepsal ručně, už nepracuje se vzorkem. Značku
   * ukázkových dat sundáváme při první změně, ne až po vyplnění všech
   * polí: rozdělaná pravda je pořád pravda, jen neúplná. */
  if (typeof ukazkoveOcisti === 'function') ukazkoveOcisti(NAST.firma);
  nastRefresh();
}
/* Jedna cesta pro dialog i pro Ctrl+V (10. 9. 2026, zadání J. V. — vkládání
 * obrázků ze schránky „a kamkoliv jinam, jestli ještě někde je ta možnost"). */
function firmaLogoPrijmi(f, zeSchranky) {
  if (!jeAdmin()) return hlaska('Firemní údaje smí měnit jen administrátor.');
  if (!f) return;
  if (!/^image\//.test(f.type || '')) return hlaska('Vložit jde jen obrázek (PNG, JPG nebo SVG).');
  if (f.size > 400 * 1024) return hlaska('Logo je příliš velké (' + Math.round(f.size / 1024)
    + ' kB). Použijte obrázek do 400 kB – ukládá se přímo do konfigurace.');
  const fr = new FileReader();
  fr.onload = () => {
    NAST.firma.logo = fr.result;
    NAST.firma.logoNazev = f.name || (zeSchranky ? 'logo ze schránky' : 'logo');
    nastRefresh();
  };
  fr.onerror = () => hlaska('Obrázek se nepodařilo načíst.');
  fr.readAsDataURL(f);
}
function firmaLogoNahraj() {
  if (!jeAdmin()) return hlaska('Firemní údaje smí měnit jen administrátor.');
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/svg+xml';
  inp.onchange = () => firmaLogoPrijmi(inp.files && inp.files[0], false);
  inp.click();
}
if (typeof vlozObrazekCil === 'function')
  vlozObrazekCil('logo', (f) => firmaLogoPrijmi(f, true));
function firmaLogoSmaz() { if (!jeAdmin()) return; NAST.firma.logo = ''; NAST.firma.logoNazev = ''; nastRefresh(); }
async function firmaObnovVychozi() {
  if (!jeAdmin()) return hlaska('Firemní údaje smí měnit jen administrátor.');
  if (!await potvrd('Vrátit firemní údaje na výchozí hodnoty? Ruční změny se ztratí.')) return;
  konfigNahradVMiste(NAST.firma, firmaDefault());
  /* Vzorek nese značku ukázkových dat, a onlineTik má nasazovat online firmu
   * právě podle ní – bez tohohle řádku by se do vteřiny vrátila zpátky a
   * tlačítko by vypadalo rozbitě. Vědomé vrácení vzorku má přednost;
   * online verze se nasadí zas až po novém přihlášení nebo „Načíst online
   * znovu". (4. 8. 2026) */
  if (typeof ONLINE_STAV !== 'undefined') ONLINE_STAV.firmaPouzita = true;
  nastRefresh();
}

/* ---- Slevy ---- */
function slMinMarze(v) { NAST.slevy.minMarze = (+v) / 100; nastRefresh(); }
function slMaxGlobalni(v) { NAST.slevy.maxGlobalni = Math.max(0, (+v) / 100); nastRefresh(); }
function slStrop(role, v) { NAST.slevy.stropy[role] = (+v) / 100; nastRefresh(); }
function slSchemaAdd() { NAST.slevy.schemata.push({ nazev: 'Nové schéma', typ: 'percentage', popis: '' }); nastRefresh(); }
function slSchemaDel(i) { NAST.slevy.schemata.splice(i, 1); nastRefresh(); }
function slSchemaSet(i, k, v) { NAST.slevy.schemata[i][k] = v; nastRefresh(); }

const NAST_TAB_LABELS = {
  detail: 'Detail výpočtu', spec: 'Technická specifikace OCK', specdata: 'Technická specifikace OCK Data',
  kryci: 'Krycí list zakázky OCK',
  proj: 'Kalkulace PROJ', detailproj: 'Detail výpočtu PROJ', kryciproj: 'Krycí list zakázky PROJ',
  cenik: 'Ceník nákladů OCK', cenikproj: 'Ceník nákladů PROJ', zakazka: 'Přehled cenových nabídek',
  schvalovani: 'Schvalování slev',
};

/* ---------- sazba přirážky za ATYP (#22) ----------
 * Sazba je součástí ceníku (C.atypPrirazka), takže cestuje se zakázkou – dvě
 * starší zakázky se stejným zaškrtnutým ATYP se tedy nepřepočítají zpětně, když
 * firma sazbu změní. Měnit ji smí jen administrátor, stejně jako ostatní ceny. */
function atypSazbaProc() {
  const s = (C && C.atypPrirazka != null) ? +C.atypPrirazka : 0.30;
  return Math.round(s * 1000) / 10;
}
function nastSetAtyp(v) {
  if (!jeAdmin()) return hlaska('Sazbu přirážky za ATYP smí měnit jen administrátor.');
  let proc = parseFloat(String(v).replace(',', '.'));
  if (!isFinite(proc) || proc < 0) proc = 0;
  if (proc > 300) proc = 300;          // pojistka proti překlepu (3000 místo 30)
  C.atypPrirazka = proc / 100;
  nastRefresh();
}

/* ---------- vnitřní záložka: Standard OCK (#163, 21. 8. 2026) ----------
 * Tabulka limitů, podle které kalkulace i technická specifikace rozhodují,
 * jestli je šachta standardní, nebo atyp. Vědomě je v Nastavení, ne v kódu:
 * standard se mění a měnit ho musí jít bez nové dávky.
 * Měnit ho smí administrátor a vedoucí (rozhodnutí J. V. 21. 8. 2026) —
 * proto vlastní právo `nastaveni.standard` v matici zobrazení. */
function stdData() {
  if (!NAST.standard || typeof NAST.standard !== 'object')
    NAST.standard = (typeof STANDARD_VYCHOZI !== 'undefined')
      ? JSON.parse(JSON.stringify(STANDARD_VYCHOZI)) : {};
  return NAST.standard;
}

function stdPrepniKontrolu() {
  const s = stdData();
  s.zapnuto = !s.zapnuto;
  nastRefresh();
}

function stdSet(cesta, hodnota) {
  const s = stdData();
  const ks = cesta.split('.'); const last = ks.pop();
  const cil = ks.reduce((o, k) => (o[k] = o[k] || {}), s);
  cil[last] = hodnota;
  nastRefresh();
}

/* Řádek tabulky limitů. Od 21. 8. 2026 večer má TENTÝŽ tvar exteriér
 * i interiér (zadání J. V.: „sjednoť vizuál nastavení standardu OCK podle
 * vnitřní šachty") — proto jedna sada obsluh s parametrem větve, ne dvě. */
function stdRadaSet(vetev, i, klic, hodnota) {
  const s = stdData();
  if (!s[vetev] || !Array.isArray(s[vetev].profily)) return;
  const r = s[vetev].profily[i];
  if (!r) return;
  if (klic === 'profil') r.profil = String(hodnota).trim();
  else {
    /* Prázdné pole znamená „limit se nehlídá", ne nulu — „prázdno není nula". */
    const t = String(hodnota == null ? '' : hodnota).trim().replace(',', '.');
    const n = t === '' ? null : +t;
    r[klic] = (n !== null && isFinite(n) && n > 0) ? n : null;
  }
  nastRefresh();
}

function stdRadaPridej(vetev) {
  const s = stdData();
  if (!s[vetev] || !Array.isArray(s[vetev].profily)) return;
  const vzor = vetev === 'exterier'
    ? { profil: '', vyskaMaxM: 30, sirkaMaxMm: 2000, hloubkaMaxMm: 2000 }
    : { profil: '', vyskaMaxM: 25, sirkaMaxMm: 1800, hloubkaMaxMm: 1800 };
  s[vetev].profily.push(vzor);
  nastRefresh();
}

function stdRadaSmaz(vetev, i) {
  const s = stdData();
  if (!s[vetev] || !Array.isArray(s[vetev].profily)) return;
  s[vetev].profily.splice(i, 1);
  nastRefresh();
}

/* Povolený způsob zasklení interiéru (terče × sklo do rámečku). Seznam,
 * ne dvě zaškrtávátka natvrdo: standard se může rozšířit o další způsob
 * a nemá se kvůli tomu vydávat nová dávka. */
function stdZaskleniPrepni(vetev, hodnota, zapnuto) {
  const s = stdData();
  if (!s[vetev]) return;
  const pole = Array.isArray(s[vetev].zaskleniPovolene) ? s[vetev].zaskleniPovolene.slice() : [];
  const i = pole.indexOf(hodnota);
  if (zapnuto && i < 0) pole.push(hodnota);
  if (!zapnuto && i >= 0) pole.splice(i, 1);
  s[vetev].zaskleniPovolene = pole;
  nastRefresh();
}

async function stdObnovVychozi() {
  if (!await potvrd('Vrátit celý standard na výchozí znění z 21. 8. 2026?')) return;
  NAST.standard = JSON.parse(JSON.stringify(STANDARD_VYCHOZI));
  nastRefresh();
}

/* Štítek u pole, které aplikace zatím NEUMÍ posoudit z dat kalkulace
 * (zadání J. V. 21. 8. 2026 večer: „v sekci můstky označ pole, která
 * v technické specifikaci, resp. v zadání kalkulace zatím nehlídáme").
 * Je to poctivost vůči tomu, kdo standard nastavuje: číslo si tu vyplní,
 * ale žádný štítek se podle něj nerozsvítí. */
function stdNehlidame(proc) {
  return `<span class="pill warn" style="margin-left:8px" title="${esc(proc)}">zatím nehlídáme</span>`;
}

/* Důvody stojí v konstantě, ne přímo ve volání: dlouhý literál uvnitř
 * `${…}` v šabloně vypadá pro kontrolu escapování (test_escape.js) jako
 * neošetřená hodnota, a ta kontrola má být přísná. */
const STD_NEHLIDAME = {
  mustekReseni: 'Standard připouští jediné konstrukční řešení můstku a mění se u něj pouze '
    + 'hloubkový rozměr. Zadání kalkulace ani technická specifikace dnes nenesou údaj, podle '
    + 'kterého by šlo jiné řešení poznat — hlídá se proto jen hloubka a šířka.',
};

function nastStandard() {
  if (!smiZobrazit('nastaveni.standard'))
    return `<div class="note">Firemní standard OCK smí měnit <b>administrátor a vedoucí</b>.</div>`;
  const s = standardOciste(stdData());
  NAST.standard = s;
  const zap = s.zapnuto;

  const cis = v => (v == null ? '' : v);
  const radaHtml = (vetev) => (r, i) => `<tr>
    <td><input type="text" style="width:100px" value="${esc(r.profil)}" onchange="stdRadaSet('${vetev}', ${i}, 'profil', this.value)"></td>
    <td><input ${CISLO_POLE} step="0.5" style="width:78px" value="${esc(cis(r.vyskaMaxM))}" onchange="stdRadaSet('${vetev}', ${i}, 'vyskaMaxM', this.value)"> m</td>
    <td><input ${CISLO_POLE} step="10" style="width:90px" value="${esc(cis(r.sirkaMaxMm))}" onchange="stdRadaSet('${vetev}', ${i}, 'sirkaMaxMm', this.value)"> mm</td>
    <td><input ${CISLO_POLE} step="10" style="width:90px" value="${esc(cis(r.hloubkaMaxMm))}" onchange="stdRadaSet('${vetev}', ${i}, 'hloubkaMaxMm', this.value)"> mm</td>
    <td><button class="mini" onclick="stdRadaSmaz('${vetev}', ${i})" title="odebrat řádek">✕</button></td></tr>`;

  const tabulka = (vetev) => `<table class="sd-tbl"><thead><tr><th>Profil sloupku</th><th>Výška max</th>
      <th>Vnitřní šířka max</th><th>Vnitřní hloubka max</th><th></th></tr></thead>
      <tbody>${(s[vetev].profily || []).map(radaHtml(vetev)).join('')}</tbody></table>
    <div class="btns"><button class="mini" onclick="stdRadaPridej('${vetev}')">+ přidat profil</button></div>`;

  /* Povolené způsoby zasklení — v OBOU větvích stejně (21. 8. 2026 večer,
   * zadání J. V.). Popisná textová pole („Opláštění", „Popis opláštění")
   * z nastavení zmizela: nikde se nekontrolovala a jen svádělo k dojmu,
   * že se podle nich něco hlídá. Volby odpovídají poli „Způsob zasklení"
   * v zadání šachty — seznam je jeden, v `standard_ock.js`. */
  const zaskleniChk = (vetev) => STANDARD_ZASKLENI.map(v => {
    const je = (s[vetev].zaskleniPovolene || []).indexOf(v.hodnota) >= 0;
    return `<label style="display:flex;align-items:center;gap:8px;margin:4px 0">
      <input type="checkbox" ${je ? 'checked' : ''}
        onchange="stdZaskleniPrepni('${vetev}', '${escJs(v.hodnota)}', this.checked)"> ${esc(v.popis)}</label>`;
  }).join('');
  const zaskleniBlok = (vetev) => `<div class="note vysv" style="margin:8px 0 2px"><b>Povolené způsoby
      zasklení</b> — odpovídají volbě „Způsob zasklení" v zadání šachty. Nezaškrtnutý způsob je atyp;
      když nezaškrtnete žádný, zasklení se nekontroluje vůbec.</div>${zaskleniChk(vetev)}`;

  /* POČET SLOUPKŮ (17. 9. 2026, zadání J. V.: „ve standardu to jsou 4,
   * jakékoliv jiné číslo = atyp"). Na rozdíl od rozměrů to není strop, ale
   * přesná hodnota — proto „přesně", ne „max". Prázdné pole kontrolu vypne;
   * je to platná volba, takže se nedoplňuje výchozí čtyřkou. */
  const sloupkyBlok = (vetev) => `<div class="row"><label>Počet sloupků ve standardu</label>
      <input ${CISLO_POLE} step="1" min="0" style="width:100px"
        value="${esc(s[vetev].sloupkyStandard == null ? '' : s[vetev].sloupkyStandard)}"
        placeholder="nekontrolovat"
        title="Přesný počet sloupků ve standardu. Jakýkoli jiný počet je atyp. Prázdné pole kontrolu vypne."
        onchange="stdSet('${vetev}.sloupkyStandard', this.value)"><span class="u">ks</span></div>
    <div class="note vysv" style="margin:2px 0 0">Hlídá se <b>přesná</b> hodnota, ne strop — méně sloupků
      je stejně nestandardní jako víc. Prázdné pole kontrolu vypne.</div>`;

  return `<div class="note vysv" style="margin-top:0">Podle téhle tabulky se v <b>Kalkulaci OCK</b>
      i v <b>Technické specifikaci</b> rozhoduje, jestli je šachta <b>standardní</b>, nebo <b>atyp</b>.
      Kontrola <b>nikdy nic neblokuje</b> — ukazuje štítek a seznam nálezů; od 21. 8. 2026 večer
      navíc u nálezu <b>zaškrtne ATYP</b> (zadání J. V.), a to jde kdykoli vrátit ručně.
      Rozměry se posuzují jako <b>vnitřní</b>, výška jako <b>celková výška konstrukce</b>
      (zdvih + horní přejezd + prohlubeň) a o typu konstrukce rozhoduje <b>profil sloupku</b>.</div>

    <div class="sec-title">Kontrola standardu</div>
    <div class="btns">
      <button class="${zap ? 'primary' : ''}" onclick="stdPrepniKontrolu()">
        Kontrola STD: ${zap ? 'Aktivní' : 'Neaktivní'}</button>
      <span class="note" style="margin-left:8px">${zap
    ? 'Štítek STANDARD OCK / ATYP OCK svítí v liště kalkulace i ve specifikaci.'
    : 'Vypnuto — nikde se nic nekreslí a ATYP se sám nezaškrtává.'}</span>
    </div>

    <div class="sec-title">Exteriér (venkovní šachta) — limity podle profilu</div>
    ${tabulka('exterier')}
    ${zaskleniBlok('exterier')}
    ${sloupkyBlok('exterier')}

    <div class="sec-title">Můstek mezi budovou a OCK</div>
    <div class="note vysv" style="margin-top:0">Platí pro <b>venkovní i vnitřní</b> šachtu — limity jsou
      společné, proto stojí mimo obě tabulky (rozhodnutí J. V. 17. 9. 2026). Hlídá se jen tehdy,
      když má zakázka v zadání šachty aspoň jeden můstek (pole Můstky mezi budovou a OCK).</div>
    <div class="row"><label>Délka max <span class="note">(mezi budovou a OCK)</span></label>
      <input ${CISLO_POLE} step="10" style="width:100px" value="${esc(s.mustek.hloubkaMaxMm)}"
        onchange="stdSet('mustek.hloubkaMaxMm', +this.value)"><span class="u">mm</span></div>
    <div class="note vysv" style="margin-top:0">Šířka můstku je šířka šachty, proto se nehlídá (#354, 26. 10. 2026).</div>
    <div class="row"><label>Konstrukční řešení ${stdNehlidame(STD_NEHLIDAME.mustekReseni)}</label>
      <input type="text" value="jedno řešení, mění se pouze hloubkový rozměr" disabled><span class="u"></span></div>

    <div class="sec-title">Interiér (vnitřní šachta) — limity podle profilu</div>
    ${tabulka('interier')}
    ${zaskleniBlok('interier')}
    ${sloupkyBlok('interier')}

    <div class="sec-title">Společná pravidla</div>
    <label style="display:flex;align-items:center;gap:8px;margin:6px 0">
      <input type="checkbox" ${s.jedenTypZaskleni ? 'checked' : ''}
        onchange="stdSet('jedenTypZaskleni', this.checked)"> Standard je <b>jeden typ zasklení</b> — míchání druhů skel je atyp</label>
    <div class="note vysv" style="margin-top:2px">Dva druhy skla v nabídce hlásí aplikace jako
      <b>„nelze posoudit"</b>, ne jako atyp: z dat nepozná rozdíl mezi dvěma variantami na výběr
      pro zákazníka a dvěma skly na jedné šachtě.</div>

    <div class="btns" style="margin-top:12px">
      <button class="mini" onclick="stdObnovVychozi()">↺ Vrátit výchozí znění</button>
    </div>
    <div class="note vysv" style="margin-top:6px">Standard se ukládá do konfigurace aplikace stejně jako
      firemní údaje. Zakázka si při uložení pamatuje jen svoje zadání — vyhodnocení se počítá
      vždy podle <b>aktuálního</b> znění standardu, takže po jeho změně se štítky u starších
      nabídek přepočítají.</div>`;
}

/* ---------- vnitřní záložka: Databáze (21. 8. 2026) ----------
 * Nic vlastního nekreslí — jen dá dohromady karty, které do 21. 8. 2026
 * stály na začátku Přehledu cenových nabídek. Složková databáze je mrtvý
 * archiv (rozhodnutí #150) a vidí ji jen ten, kdo na ni má právo. */
function nastDatabaze() {
  return (typeof renderOnlineKarta === 'function') ? renderOnlineKarta() : '';
}

/* ---------- Export a import (#923): přenosy souborem na jednom místě ----------
 * Konfigurace (dřív vlastní záložka), přenos ceníku a složka na disku (dřív
 * v Databázi), stav nastavení ve složce (dřív v Obecné). Každá část si dál
 * hlídá své právo sama; stránka se ukáže, když má uživatel aspoň jednu. */
function nastPrenosCasti() {
  const konfig = smiZobrazit('nastaveni.konfigurace') && jeAdmin() ? nastKonfigurace() : '';
  const cenik = (typeof cenikPrenosKarta === 'function') ? cenikPrenosKarta() : '';
  const slozka = (smiZobrazit('uloziste.slozka') && typeof renderUlozisteKarta === 'function') ? renderUlozisteKarta() : '';
  const nastdb = (jeAdmin() && typeof nastdbBlok === 'function') ? nastdbBlok() : '';
  return { konfig, cenik, slozka, nastdb };
}
function nastPrenosSmi() { const c = nastPrenosCasti(); return !!(c.konfig || c.cenik || c.slozka || c.nastdb); }
function nastPrenos() {
  const { konfig, cenik, slozka, nastdb } = nastPrenosCasti();
  const hlava = konfig ? '<div class="sec-title">Nastavení (konfigurace.json)</div>' : '';
  return hlava + konfig + cenik + slozka + nastdb;
}

/* ---------- Údržba dat (#923): jednorázové kontroly, dřív v Databázi ---------- */
function nastUdrzbaCasti() {
  return { pripony: (typeof priponyKarta === 'function') ? priponyKarta() : '',
    testdata: (typeof testDataKarta === 'function') ? testDataKarta() : '' };
}
function nastUdrzbaSmi() { const c = nastUdrzbaCasti(); return !!(c.pripony || c.testdata); }
function nastUdrzba() { const c = nastUdrzbaCasti(); return c.pripony + c.testdata; }

/* ---------- kontrola přípony první varianty (K13-P1, 25. 9. 2026) ----------
 *
 * J. V. k postupu „stáhnout zálohu, spustit skript, poslat výpis": „jak to
 * mám udělat? nemůžeš to provést ty?" Skript nad zálohou potřeboval Node
 * a příkazovou řádku; tahle karta dělá totéž v aplikaci. Kontrola jen čte.
 * Oprava ukládá běžnou cestou (server hlídá zámky i razítko verze) a jen
 * u neodeslaných variant; odeslanou nejdřív administrátor odemkne. */
const PRIPONY = { bezi: false, hotovo: false, nalezy: [], zprava: '', prohledano: 0 };

function priponyKarta() {
  if (!(typeof jeAdminOnline === 'function' && jeAdminOnline())) return '';
  const radky = PRIPONY.nalezy.map(n => `<tr><td>${esc(n.cislo)}</td><td>${esc(n.nazev)}</td>
      <td>.${n.pripona}</td><td>${n.opraveno ? '<b class="ok">✓ opraveno</b>'
        : n.zamcena ? 'odeslaná — v zakázce ji odemkněte, pak znovu Opravit a nabídku znovu vytiskněte'
        : n.holeZabrane ? 'holé číslo má jiná varianta — rozhodnout ručně'
        : n.chyba ? '<span style="color:#b00">' + esc(n.chyba) + '</span>' : 'lze opravit'}</td></tr>`).join('');
  const lze = PRIPONY.nalezy.filter(n => !n.opraveno && !n.zamcena && !n.holeZabrane).length;
  return `<div class="card"><h2 style="cursor:default">Kontrola čísla první varianty (K13-P1)</h2><div class="body">
    <div class="note vysv" style="margin-top:0">Zakázky uložené před 24. 9. 2026 můžou mít u první varianty
      příponu (např. „…555.3") místo holého čísla, které je na odeslaném papíře. Kontrola projde
      všechny uložené zakázky a <b>nic nemění</b>. Oprava vrátí první variantě holé číslo — jen
      u neodeslaných variant, ukládá se běžnou cestou (server hlídá zámky).</div>
    <div class="btns" style="margin:6px 0">
      <button onclick="priponyKontrola()" ${PRIPONY.bezi ? 'disabled' : ''}>Zkontrolovat zakázky</button>
      ${lze ? `<button class="primary" onclick="priponyOprav()" ${PRIPONY.bezi ? 'disabled' : ''}>Opravit neodeslané (${lze})</button>` : ''}
    </div>
    ${PRIPONY.zprava ? `<div class="note">${esc(PRIPONY.zprava)}</div>` : ''}
    ${radky ? `<table class="ceniktbl"><tr><th>Zakázka</th><th>Varianta</th><th>Přípona</th><th>Stav</th></tr>${radky}</table>` : ''}
  </div></div>`;
}

async function priponyNactiZakazku(soubor) {
  const o = await onlineApi('/api/zakazky?soubor=' + encodeURIComponent(soubor));
  let z = o && o.zakazka;
  if (typeof z === 'string') z = JSON.parse(z);
  return z;
}

async function priponyKontrola() {
  if (PRIPONY.bezi || typeof priponaPrvniNalez !== 'function') return;
  Object.assign(PRIPONY, { bezi: true, hotovo: false, nalezy: [], zprava: 'Načítám seznam zakázek…', prohledano: 0 });
  nastRefresh();
  try {
    const o = await onlineApi('/api/zakazky');
    const seznam = ((o && o.rejstrik && o.rejstrik.zakazky) || []).map(r => r.soubor).filter(Boolean);
    for (let i = 0; i < seznam.length; i += 8) {
      const davka = await Promise.all(seznam.slice(i, i + 8).map(soubor =>
        priponyNactiZakazku(soubor).then(z => [soubor, z], () => [soubor, null])));
      davka.forEach(([soubor, z]) => {
        PRIPONY.prohledano++;
        const n = z && priponaPrvniNalez(z);
        if (n) PRIPONY.nalezy.push(Object.assign({ soubor, cislo: String(z.cislo || soubor) }, n));
      });
      PRIPONY.zprava = 'Prohledáno ' + PRIPONY.prohledano + ' z ' + seznam.length + ' zakázek…';
      nastRefresh();
    }
    PRIPONY.zprava = 'Prohledáno ' + PRIPONY.prohledano + ' zakázek, první varianta s příponou: '
      + PRIPONY.nalezy.length + '.';
  } catch (e) { PRIPONY.zprava = 'Kontrola selhala: ' + e.message; }
  PRIPONY.bezi = false; PRIPONY.hotovo = true;
  nastRefresh();
}

async function priponyOprav() {
  if (PRIPONY.bezi) return;
  const k = PRIPONY.nalezy.filter(n => !n.opraveno && !n.zamcena && !n.holeZabrane);
  if (!k.length) return;
  if (!await potvrd('Vrátit první variantě holé číslo u ' + k.length + ' zakázek?\n\n'
    + k.map(n => n.cislo + ' (.' + n.pripona + ')').join('\n'))) return;
  PRIPONY.bezi = true; nastRefresh();
  let ok = 0;
  for (const n of k) {
    try {
      /* Otevřená zakázka by po opravě na serveru měla v prohlížeči zastaralé
       * razítko a další uložení by hlásilo kolizi — tu vynechat. */
      if (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.soubor === n.soubor) {
        n.chyba = 'zakázka je právě otevřená — zavřete ji a opravte znovu'; continue;
      }
      const z = await priponyNactiZakazku(n.soubor);
      const r = priponaPrvniOprav(z);
      if (!r.opraveno) { n.chyba = r.duvod; continue; }
      await onlineApi('/api/zakazky', { zakazka: z,
        ocekavaneRazitko: (typeof uloRazitko === 'function') ? uloRazitko(z) : String(z.uloRazitko || '') });
      n.opraveno = true; delete n.chyba; ok++;
    } catch (e) { n.chyba = 'neuloženo: ' + e.message; }
  }
  PRIPONY.zprava = 'Opraveno ' + ok + ' z ' + k.length + ' zakázek.';
  PRIPONY.bezi = false; nastRefresh();
}

/* ---------- vnitřní záložka: Obecné ---------- */
/* Přehled (#923): co v nastavení čeká na pozornost. Jen z dat, která už
 * aplikace má načtená — nic se kvůli němu ze serveru nestahuje — a jen pro
 * stránky, na které uživatel smí. Dlaždice vede na stránku. */
function nastPrehledDlazdice() {
  const d = [];
  const smi = id => { const x = NAST_PANELY.find(y => y.id === id); return !!x && nastPanelSmi(x); };
  const pridej = (id, stav, nadpis, text) => { if (smi(id)) d.push({ id, stav, nadpis, text }); };
  const ON = (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV) ? ONLINE_STAV : {};
  const f = NAST.firma || null;
  if (typeof PRIP !== 'undefined' && PRIP && PRIP.sp && PRIP.sp.neprectenych > 0)
    pridej('pripominky', 'chyba', 'Nepřečtené připomínky: ' + PRIP.sp.neprectenych, 'od uživatelů z aplikace');
  if (f && typeof firmaKontrola === 'function' && jeAdmin()) {
    const k = firmaKontrola(f);
    if (!k.ok) pridej('firma', 'pozor', 'Firemní údaje: nevyplněná povinná pole (' + k.pocet + ')', k.chybi.join(', '));
  }
  if (f && typeof firmaKapitolyPrazdne === 'function') {
    const pr = firmaKapitolyPrazdne(f, 'cz');
    if (pr.length) pridej('texty', 'pozor', 'Texty nabídky: česky nevyplněno (' + pr.length + ')',
      pr.map(k => k.popis).join(', ') + '. Nabídka tyto kapitoly vypustí.');
  }
  if (jeAdmin() && typeof onlineFirmaZverejnitMozne === 'function' && onlineFirmaZverejnitMozne() && typeof onlineFirmaShoda === 'function') {
    const sh = onlineFirmaShoda();
    if (!sh.shodne) pridej('firma', 'pozor', 'Firemní údaje a podmínky nejsou zveřejněné online',
      sh.maOnline ? 'liší se od zveřejněné verze' : 'online zatím není žádná verze');
  }
  if (typeof ctrlUiNezarazene === 'function' && typeof CTRL_STAV !== 'undefined' && CTRL_STAV.data) {
    const n = ctrlUiNezarazene().length;
    if (n) pridej('controlling', 'pozor', 'Controlling: nezařazené položky (' + n + ')', 'chybí nákladová skupina');
  }
  if (typeof onlineSlovnikNezverejneno === 'function' && ON.ja && onlineSlovnikNezverejneno() > 0)
    pridej('slovnik', 'pozor', 'Slovník: nezveřejněné změny (' + onlineSlovnikNezverejneno() + ')', 'ostatním se projeví až po zveřejnění');
  pridej('databaze', ON.ja ? 'ok' : 'pozor', ON.ja ? 'Databáze připojena' : 'Nejste přihlášen k online databázi',
    ON.ja ? (ON.ja.email || '') + ' · ' + (ON.ja.role || '') : 'změny se ukládají jen v tomto prohlížeči');
  if (Array.isArray(ON.uzivatele) && ON.uzivatele.length)
    pridej('uzivatele', 'ok', 'Účtů: ' + ON.uzivatele.length, 'správa účtů, rolí a hesel');
  return d;
}
function nastPrehled() {
  const d = nastPrehledDlazdice();
  const poradi = { chyba: 0, pozor: 1, ok: 2 };
  d.sort((a, b) => poradi[a.stav] - poradi[b.stav]);
  if (!d.length) return '<div class="note">Nic nečeká na pozornost.</div>';
  return `<div class="nast-prehled">${d.map(x => `<button type="button" class="nast-dlazdice ${esc(x.stav)}"
      onclick="nastPanel('${escJs(x.id)}')"><b>${esc(x.nadpis)}</b><span>${esc(x.text || '')}</span></button>`).join('')}</div>`;
}

/* Náhled a moje obrazovka (#923): náhled role a účtu (dřív v Zobrazení,
 * duplicitně i jako přepínač v Obecné) a vypínač sloupců Náklad / Přirážka
 * (dřív Obecné → Moje obrazovka). Náhled cizí role jen tomu, kdo smí pohled
 * administrátora — ostatním zůstane jen Moje obrazovka. */
function nastNahled() {
  const chk = (checked, on) => `<input type="checkbox" ${checked ? 'checked' : ''} onchange="${on}">`;
  const smiNahled = typeof smiPohledAdmina === 'function' ? smiPohledAdmina() : jeAdmin();
  const ON = (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV) ? ONLINE_STAV : {};
  const nahled = !smiNahled ? '' : `<div class="sec-title">Prohlížet aplikaci jako</div>
    <div class="note vysv">Náhled přepíná jen to, co je vidět na obrazovce, a je <b>jen ke čtení</b> —
      v cizím pohledu se nic nezapíše, aby v zakázce nezůstala změna bez jasného autora.
      Co se smí skutečně provést, hlídá server podle role účtu — náhledem se práva nezískávají.
      <b>Administrátor (skutečný pohled)</b> se řídí sloupcem Administrátor na stránce Co kdo vidí.
      Náhled se dá zapnout i <b>klikem na vlastní jméno vpravo nahoře</b>.</div>
    <div class="kl-radio">
      <label><input type="radio" name="nastNahled" ${NAST.jeAdmin ? 'checked' : ''}
        onchange="zobrNahled('')"> Administrátor (skutečný pohled)</label>
      ${ZOBRAZENI_ROLE_PRIDELITELNE.map(r => `<label><input type="radio" name="nastNahled"
        ${!NAST.jeAdmin && !nahledAktivni() && NAST.nahledRole === r ? 'checked' : ''}
        onchange="zobrNahled('${escJs(r)}')"> ${esc(r)} (obecný náhled role)</label>`).join('')}
    </div>
    <div class="row" style="margin-top:8px">
      <label>Prohlížet aplikaci jako konkrétní účet</label>
      <select onchange="this.value ? nahledZapni(this.value) : nahledVypni()">
        <option value="">— skutečný pohled —</option>
        ${(ON.uzivatele || []).filter(u => u.email && u.email !== (ON.ja || {}).email)
          .map(u => `<option value="${esc(u.email)}" ${nahledAktivni() && NAST.nahledUzivatel.email === u.email ? 'selected' : ''}>${esc(u.jmeno || u.email)} · ${esc(u.role || 'Obchodník')}</option>`).join('')}
      </select><span class="u"></span>
    </div>`;
  return `${nahled}
    <div class="sec-title">Moje obrazovka</div>
    <div class="note vysv">Tohle <b>není</b> nastavení práv a nikoho jiného se netýká — je to vypínač
      pro <b>tuhle obrazovku a tuhle relaci</b>, hodí se, když si k monitoru sedne zákazník.
      Kdo nákladové sloupce vidí vůbec, se nastavuje na stránce <b>Co kdo vidí</b> (prvek
      „Sloupce Náklad a Přirážka v kalkulaci").</div>
    <label style="display:flex;align-items:center;gap:8px">${chk(NAST.zobrazitNaklady, 'nastSetNaklady(this.checked)')} Zobrazovat sloupce <b>Náklad</b> a <b>Přirážka</b> v kalkulaci</label>`;
}

/* ---------- vnitřní záložka: Firma (SET-3) ---------- */
function nastFirma() {
  const ro = !jeAdmin();
  if (ro && !nastFirmaSmi()) return `<div class="note">Firemní údaje pro dokumenty smí měnit <b>jen administrátor</b>.</div>`;
  const f = NAST.firma || (NAST.firma = firmaDefault());
  const kontrola = firmaKontrola(f);

  const poleHtml = p => {
    if (p.typ === 'check')
      return `<label style="display:flex;align-items:center;gap:8px;margin:6px 0">
        <input type="checkbox" ${f[p.id] ? 'checked' : ''}${ro ? ' disabled' : ''} onchange="firmaSet('${escJs(p.id)}', this.checked)"> ${esc(p.label)}</label>`;
    const chybi = p.povinne && !String(f[p.id] || '').trim();
    return `<div class="row"><label>${esc(p.label)}${p.povinne ? ' <span class="mut">*</span>' : ''}</label>
      <input type="text" value="${esc(f[p.id] == null ? '' : f[p.id])}"
        ${chybi ? 'style="border-color:var(--warn)"' : ''}${ro ? ' disabled' : ''}
        onchange="firmaSet('${escJs(p.id)}', this.value)">
      ${p.symbol ? `<span class="note" style="flex:none;width:210px;font-size:11.5px"><code>{{${p.symbol}}}</code></span>` : '<span style="flex:none;width:210px"></span>'}</div>`;
  };

  /* Smluvní standardy a Logo firmy se 20. 8. 2026 (zadání J. V.) přestěhovaly
   * na začátek záložky **Smlouvy / Šablony** — patří k dokumentům, ne
   * k identifikaci firmy, a v seznamu firemních polí jen odtlačovaly dolů to,
   * co obchodník hledá. Data zůstávají tam, kde byla (NAST.firma), takže
   * uložené konfigurace se nemění. */
  /* „Kapitoly nabídky" (#282) patří k dokumentům, ne k identifikaci firmy —
   * stejně jako smluvní standardy se vyplňují na záložce Smlouvy / Šablony.
   * Data leží pořád v NAST.firma. */
  const sekce = FIRMA_SEKCE.filter(s => s !== 'Smluvní standardy' && s !== 'Kapitoly nabídky').map(s => {
    const pole = FIRMA_POLE.filter(p => p.sekce === s);
    const skryt = s === 'Korespondenční adresa' && f.korShodna;
    return `<div class="sec-title">${esc(s)}</div>
      ${pole.filter(p => !(skryt && p.id !== 'korShodna')).map(poleHtml).join('')}
      ${skryt ? '<div class="note">Použije se sídlo firmy.</div>' : ''}`;
  }).join('');

  const symboly = firmaSymboly().map(s => `<code>{{${s}}}</code>`).join(' ');

  return `<div class="note vysv">Údaje <b>naší firmy</b> (zhotovitele). Propisují se do <b>cenové nabídky</b>
      (zástupné symboly <code>{{FIRMA_…}}</code> v šabloně a v tiskovém náhledu) a do <b>krycího listu</b>
      (sekce „Dodavatel (naše firma)"). Ukládají se do <code>konfigurace.json</code>, sekce Nastavení.
      Editace = <b>jen administrátor</b>.</div>

    ${kontrola.ok ? '' : `<div class="note" style="margin-top:8px;color:var(--warn)">
      ⚠ Nevyplněná povinná pole (${kontrola.pocet}): ${esc(kontrola.chybi.join(', '))}.
      Dokumenty se vygenerují i tak – na těchto místech zůstane prázdno.</div>`}

    ${sekce}

    ${nastLogo(ro)}

    <details class="nast-symboly"><summary>Zástupné symboly do .docx šablon</summary>
    <div class="note" style="line-height:1.9">${symboly}</div>
    <div class="note" style="margin-top:6px">Odvozené symboly skládají více polí do jednoho řádku:
      <code>{{FIRMA_SIDLO}}</code>, <code>{{FIRMA_KORESPONDENCNI}}</code>, <code>{{FIRMA_BANKA_RADEK}}</code>,
      <code>{{FIRMA_ICO_DIC}}</code> a <code>{{FIRMA_PATICKA}}</code> (celá firemní patička dokumentu).</div></details>

    ${!ro && typeof onlineFirmaPanel === 'function' ? onlineFirmaPanel() : ''}

    ${ro ? '' : '<div class="btns" style="margin-top:12px"><button class="mini" onclick="firmaObnovVychozi()">↺ Obnovit výchozí údaje</button></div>'}`;
}
/* Kdo stránku Firemní údaje vidí (#923): kdo na ni má právo v matici
 * (klíč drží server — jen administrátor), a navíc vedoucí, jen ke čtení. */
function nastFirmaSmi() {
  return smiZobrazit('nastaveni.firma') || (typeof zobrazeniRole === 'function' && zobrazeniRole() === 'Vedoucí');
}
/* Logo firmy (20. 8. 2026 u šablon, #923 zpět u firemních údajů). */
function nastLogo(ro) {
  const f = NAST.firma || (NAST.firma = firmaDefault());
  return `<div class="sec-title">Logo firmy</div>
    <div class="note vysv"><b>Logo jde vložit klávesami Ctrl+V</b> ze schránky.
      PNG / JPG / SVG do 400 kB. Ukládá se přímo do konfigurace (data URL),
      aby se přeneslo spolu s ostatním nastavením. Logo se zobrazuje v hlavičce tiskových náhledů.</div>
    <div data-vlozobrazek="logo" title="logo jde vložit i klávesami Ctrl+V ze schránky"
      style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
      ${f.logo ? `<img src="${esc(f.logo)}" alt="logo" style="max-height:56px;max-width:220px;border:1px solid var(--line);border-radius:6px;padding:4px">` : '<span class="note">Logo zatím nenahráno.</span>'}
      ${ro ? '' : `<div class="btns"><button onclick="firmaLogoNahraj()">Nahrát logo</button>
        ${f.logo ? '<button class="mini" onclick="firmaLogoSmaz()">Odebrat</button>' : ''}</div>`}
      ${f.logoNazev ? `<span class="note">${esc(f.logoNazev)}</span>` : ''}
    </div>`;
}

/* ---------- vnitřní záložka: Uživatelé ----------
 * Od 4. 8. 2026 je tohle SKUTEČNÁ správa účtů online databáze (na serveru):
 * založení uživatele s rolí a počátečním heslem, reset hesla, změna role,
 * vypnutí účtu. Obsluhu i vykreslení dodává ui/online_ui.js – táž logika,
 * kterou hlídá server. Bez spojení se serverem (nouzovka ze souboru) zůstává
 * jen vysvětlení; místní seznam NAST.uzivatele se dál nikde needituje, ale
 * v datech se ponechává (nic se nemaže bez dotazu). */
function nastUzivatele() {
  const online = typeof onlineMozne === 'function' && onlineMozne()
    && typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.bezi;
  if (!online)
    return `<div class="note">Účty žijí v online databázi na serveru – spravují se tam,
      kde se proti nim lidé přihlašují. Tady v nouzovém režimu (aplikace spuštěná ze souboru,
      bez serveru) se účty spravovat nedají.</div>`;
  if (!(typeof jeAdminOnline === 'function' && jeAdminOnline()))
    return `<div class="note">Správa účtů je přístupná jen přihlášenému administrátorovi.</div>`;
  if (!ONLINE_STAV.uzivateleNacteno) {
    // seznam se donačte jednou a panel si o překreslení řekne sám
    onlineUzivateleNacti().then(() => { if (nastOtevreno()) renderNastaveni(); });
    return `<div class="note">Načítám seznam účtů…</div>`;
  }
  return onlineUzivateleHtml();
}

/* ---------- vnitřní záložka: Slevy ---------- */
function nastSlevy() {
  const pct = v => (Math.round(v * 10000) / 100);
  const stropRows = NAST.role.map(r => `
    <tr>
      <td>${esc(r)}</td>
      <td style="text-align:right">
        ${r === 'Administrátor'
          ? '<span class="pill">bez limitu (jen pojistka marže)</span>'
          : `<input ${CISLO_POLE} step="0.5" style="width:80px;text-align:right" value="${pct(NAST.slevy.stropy[r] || 0)}" onchange="slStrop('${escJs(r)}', this.value)"> %`}
      </td>
    </tr>`).join('');
  const schemaRows = NAST.slevy.schemata.map((s, i) => `
    <tr>
      <td><input type="text" value="${esc(s.nazev)}" onchange="slSchemaSet(${i},'nazev',this.value)"></td>
      <td><select onchange="slSchemaSet(${i},'typ',this.value)">
        <option value="percentage" ${s.typ === 'percentage' ? 'selected' : ''}>% z ceny</option>
        <option value="amount" ${s.typ === 'amount' ? 'selected' : ''}>pevná částka</option></select></td>
      <td><input type="text" value="${esc(s.popis)}" onchange="slSchemaSet(${i},'popis',this.value)"></td>
      <td style="text-align:center"><button class="mini noprint" onclick="slSchemaDel(${i})">✕</button></td>
    </tr>`).join('');

  return `
    <div class="sec-title">Mez marže</div>
    <div class="row" style="max-width:420px"><label>Minimální marže po slevě</label>
      <span class="pct-wrap"><input ${CISLO_POLE} step="0.5" style="width:80px;text-align:right" value="${pct(NAST.slevy.minMarze)}" onchange="slMinMarze(this.value)"> %</span></div>
    <div class="note vysv">Pod tuto hranici smí slevu schválit jen vedoucí nebo administrátor; zadá-li ji sám ve stropu
      své role, projde automaticky. Z hranice aplikace u každé nabídky spočítá slevu, při které marže klesne na mez,
      a ukáže ji u pole Sleva. Slevu, po které by cena klesla pod náklady (ztráta), smí zadat nebo schválit jen administrátor.</div>

    <div class="row" style="max-width:420px;margin-top:8px"><label>Maximální globální sleva</label>
      <span class="pct-wrap"><input ${CISLO_POLE} step="0.5" style="width:80px;text-align:right" value="${pct(NAST.slevy.maxGlobalni != null ? NAST.slevy.maxGlobalni : 0.30)}" onchange="slMaxGlobalni(this.value)"> %</span></div>
    <div class="note vysv">Strop pole „Globální sleva PROJ" v kartě slevy (zadání 2. 8. 2026, výchozích 30 %).
      Sleva na nabídku ZAK-10 má vlastní stropy dle role níže. Hodnota nad strop se při zadání přistřihne;
      přijde-li vyšší importem starší zakázky, rozsvítí se kontrola.</div>

    <div class="sec-title">Strop slevy bez schválení</div>
    <table class="sd-tbl" style="max-width:480px">
      <thead><tr><th>Role</th><th style="text-align:right">Max sleva bez schválení</th></tr></thead>
      <tbody>${stropRows}</tbody>
    </table>
    <div class="note vysv">Do stropu si sleva „projde" sama. Nad strop → stav <b>„Čeká na schválení"</b> a putuje nadřízenému.</div>

    <div class="sec-title">Schémata slev</div>
    <table class="sd-tbl">
      <thead><tr><th>Název schématu</th><th>Typ</th><th>Popis</th><th></th></tr></thead>
      <tbody>${schemaRows}</tbody>
    </table>
    <div class="noprint" style="margin-top:8px"><button class="mini" onclick="slSchemaAdd()">+ přidat schéma</button></div>`;
}

/* ---------- vnitřní záložka: Šablony dokumentů (SET-6) ---------- */
function sablonaNahraj(typ) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.docx';
  inp.onchange = () => { const f = inp.files[0]; if (!f) return; f.arrayBuffer().then(buf => { SABLONY[typ] = { nazev: f.name, data: buf }; nastRefresh(); }); };
  inp.click();
}
function sablonaSmaz(typ) {
  delete SABLONY[typ];
  ['en', 'de', 'fr'].forEach(l => { delete SABLONY[typ + '_' + l]; });   // mutace bez originálu nedávají smysl
  nastRefresh();
}

/* ---------- jazykové mutace šablony (N1) – jen administrátor ----------
 * Do C7 (K48-N1, rozhodnutí J. V. 18. 11. 2026) tlačítko EN/DE/FR vyrobilo
 * mutaci překladem české šablony slovníkem — u smlouvy zůstala většina textu
 * česky. Teď se mutace jen NAHRAJE jako přeložený soubor (stejně jako
 * v online správě šablon) a projde kontrolou češtiny: smlouva nad mezí se
 * nepřijme, u nabídky a ostatních jen upozornění. */
function sablonaPrelozStav(typ, lang, text) {
  const el = document.getElementById('sablStav-' + typ);
  if (el) el.textContent = text;
}
function sablonaNahrajMutaci(typ, lang) {
  if (!jeAdmin()) return hlaska('Jazykové mutace šablon smí nahrávat jen administrátor.');
  if (!SABLONY[typ]) return hlaska('Nejdřív nahrajte českou šablonu .docx.');
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.docx';
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    f.arrayBuffer().then(async buf => {
      const k = (typeof sablonaCestinaKontrola === 'function' && typeof docxTextSablony === 'function')
        ? sablonaCestinaKontrola(typ + '_' + lang, await docxTextSablony(buf.slice(0))) : null;
      if (k && k.zabrana) { sablonaPrelozStav(typ, lang, 'Nepřijato: ' + k.zabrana); return hlaska(k.zabrana); }
      SABLONY[typ + '_' + lang] = { nazev: f.name, data: buf };
      nastRefresh();
      sablonaPrelozStav(typ, lang, lang.toUpperCase() + ': nahráno ' + f.name + (k && k.varovani ? ' — upozornění: ' + k.varovani : '.'));
    }).catch(err => sablonaPrelozStav(typ, lang, 'Chyba: ' + err.message));
  };
  inp.click();
}
/* seznam nepřeložených frází z poslední mutace → CSV pro překladatele */
function sablonaChybejiciCsv(typ, lang) {
  const s = SABLONY[typ]; if (!s) return;
  const stat = {};
  docxPrelozSablonu(s.data.slice(0), lang, stat).then(async () => {
    const csv = '﻿' + ['český text;překlad (' + lang.toUpperCase() + ')']
      .concat(stat.chybi.map(t => csvBunka(t) + ';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = nazevExportu('neprelozene', { sablona: typ, jazyk: lang });   // #533
    a.click();
  }).catch(err => sablonaPrelozStav(typ, lang, 'Chyba: ' + err.message));
}

/* ---------- zveřejnění šablony online (#139) – jen administrátor ---------- */
function sablonaOnlineStav(text, chyba) {
  const el = document.getElementById('sablOnlineStav');
  if (el) { el.textContent = text || ''; el.style.color = chyba ? 'var(--red, #c0392b)' : ''; }
}
async function sablonaZverejniOnline(typ) {
  if (!jeAdmin()) return hlaska('Zveřejnit šablonu smí jen administrátor.');
  const s = SABLONY[typ];
  if (!s) return hlaska('Nejdřív nahrajte .docx soubor šablony.');
  /* Zveřejňuje se česká šablona A VŠECHNY hotové jazykové mutace najednou —
   * zveřejnit jen češtinu by znamenalo, že anglická nabídka pojede z jiné
   * (starší) verze než česká, což je přesně to, čemu má centrála zabránit. */
  const mutace = ['en', 'de', 'fr'].filter(l => SABLONY[typ + '_' + l]);
  if (!await potvrd('Zveřejnit „' + s.nazev + '" jako platnou šablonu pro celý program?'
    + (mutace.length ? '\nSpolu s ní se zveřejní jazykové mutace: ' + mutace.map(l => l.toUpperCase()).join(', ') + '.' : '')
    + '\n\nOd této chvíle z ní budou tisknout všichni přihlášení.')) return;
  const pozn = await dotaz('Čím se změna zdůvodňuje (nepovinné):', '') || '';
  sablonaOnlineStav('Zveřejňuji…');
  let fronta = Promise.resolve();
  const vysledky = [];
  [[typ, s]].concat(mutace.map(l => [typ + '_' + l, SABLONY[typ + '_' + l]])).forEach(([t, sab]) => {
    fronta = fronta
      .then(() => onlineSablonaZverejni(t, sab.nazev, sab.data.slice(0), pozn))
      .then(o => vysledky.push(t + ' → verze ' + o.verze))
      .catch(e => {
        /* „Beze změny" není chyba zveřejnění, jen informace. */
        vysledky.push(t + ': ' + e.message);
      });
  });
  fronta.then(() => { sablonaOnlineStav('Hotovo: ' + vysledky.join(' · ')); nastRefresh(); });
}
async function sablonyRezimUI(rezim) {
  if (!jeAdmin()) return;
  if (rezim === 'mekky' && !await potvrd('Přepnout šablony do MĚKKÉHO režimu?\n\n'
    + 'Obchodníci pak budou moci tisknout i z místních souborů. Používejte jen při výpadku '
    + 'online části; po jeho odeznění přepněte zpět na přísný.')) { nastRefresh(); return; }
  onlineSablonyRezimNastav(rezim)
    .then(() => { sablonaOnlineStav('Režim přepnut.'); nastRefresh(); })
    .catch(e => { sablonaOnlineStav('Chyba: ' + e.message, true); nastRefresh(); });
}

/* Bloky přestěhované 20. 8. 2026 z Nastavení → Firma na začátek záložky
 * Smlouvy / Šablony: firemní smluvní standardy (věty, které jdou do každé
 * nabídky a smlouvy) a logo do hlaviček dokumentů. Obojí se pořád ukládá do
 * NAST.firma — přestěhovalo se jen místo, kde se to vyplňuje. */
/* KAPITOLY III.–VI. CENOVÉ NABÍDKY (#282, nálezy N15 a N16 kola 6).
 *
 * Wordová šablona je měla, aplikace ne — nabídka z aplikace se tedy
 * s dokumentem, který zákazník dostal, neshodovala. Texty jsou firemní
 * standard, mění se jednou za čas a pro všechny naráz, proto sem.
 *
 * KAPITOLA III. SE TU NEVYPLŇUJE: skládá se z údajů zakázky (zálohy,
 * splatnost, platnost nabídky), které už v krycím listu jsou. Druhý opis
 * týchž vět by se dřív nebo později rozešel s tím, co obchodník nastavil.
 *
 * Každý jazyk má VLASTNÍ pole. Smluvní podmínky se nepřekládají strojově —
 * co nikdo nenapsal, si aplikace nevymyslí. Nevyplněný jazyk nabídka řekne
 * nahlas, místo aby tiše vytiskla češtinu.
 *
 * Kapitoly jsou v `<details>`, ne za sebou: dvanáct rozbalených polí by
 * z téhle záložky udělalo nepřehlednou zeď a hledá se v nich jednou za rok. */
function nastKapitolyNabidky() {
  const f = NAST.firma || (NAST.firma = firmaDefault());
  const JAZ = [['', 'česky'], ['En', 'anglicky'], ['De', 'německy'], ['Fr', 'francouzsky']];   // FR od #367 fáze 2b (výchozí FR texty)
  const blok = kap => {
    const pola = JAZ.map(([suf, jmeno]) => {
      const id = kap.base + suf;
      const hodnota = f[id] == null ? '' : String(f[id]);
      const pocet = hodnota.split('\n').filter(r => r.trim()).length;
      /* „Doplnit výchozí text" jen tam, kde výchozí text existuje (ne FR)
       * a pole ho už nemá (dávka O3). */
      const maVychozi = typeof FIRMA_KAP_VYCHOZI_KLICE !== 'undefined' && FIRMA_KAP_VYCHOZI_KLICE.indexOf(id) >= 0
        && typeof DEFAULT_FIRMA !== 'undefined' && f[id] !== DEFAULT_FIRMA[id];
      return `<div class="row" style="align-items:flex-start">
        <label style="flex:none;width:86px;padding-top:6px">${esc(jmeno)}</label>
        <textarea rows="${Math.min(14, Math.max(4, pocet + 1))}" style="flex:1;min-width:0;font-family:inherit"
          onchange="firmaSet('${escJs(id)}', this.value)">${esc(hodnota)}</textarea>
        <span class="note" style="flex:none;width:150px;font-size:11.5px;padding-top:6px">
          <code>{{${esc('FIRMA_NAB_' + kap.base.replace(/^kap/, '').toUpperCase() + (suf ? '_' + suf.toUpperCase() : ''))}}}</code><br>
          ${pocet ? pocet + ' odrážek' : '<span class="pill mut">nevyplněno</span>'}
          ${maVychozi ? `<br><button class="mini" style="margin-top:4px" onclick="firmaKapitolaVychozi('${escJs(id)}')">↺ Doplnit výchozí text</button>` : ''}</span></div>`;
    }).join('');
    return `<details style="margin:6px 0;border:1px solid var(--line);border-radius:6px;padding:6px 10px">
      <summary style="cursor:pointer;font-weight:600">${esc((kap.cislo ? kap.cislo + ' ' : '') + kap.nadpis)}</summary>
      ${pola}</details>`;
  };
  /* Varování nahoře (23. 9. 2026, K9-N32): prázdná česká kapitola se
   * z nabídky tiše vypustí — tady je to vidět dřív, než odejde nabídka. */
  const prazdneCz = (typeof firmaKapitolyPrazdne === 'function') ? firmaKapitolyPrazdne(f, 'cz') : [];
  const varovani = prazdneCz.length
    ? `<div class="cenik-stari kapitoly-chybi" style="margin:4px 0 8px">⚠ Česky nevyplněno: ${
        esc(prazdneCz.map(k => k.popis).join(', '))}. Nabídka tyto kapitoly <b>vypustí</b> i s nadpisem
        (Word jen se šablonou CN v13 a novější, starší nechá nadpis a prázdný rámeček) —
        zákazník je nedostane. Vyplňte je níž.</div>` : '';
  return `<div class="sec-title">Kapitoly nabídky III.–VI.</div>${varovani}
    <div class="note vysv" style="margin-top:0">Texty, které se tisknou pod cenou v <b>každé</b> nabídce.
      <b>Jeden řádek = jedna odrážka</b>, prázdné řádky se přeskočí.
      <b>Kapitola III. Platební podmínky se tady nevyplňuje</b> — skládá se ze zálohy, splatnosti
      a platnosti nabídky z krycího listu, aby se dvě místa nemohla rozejít.
      Každý jazyk má vlastní pole: smluvní podmínky se <b>nepřekládají strojově</b>. Jazyk, který
      necháte prázdný, nabídka <b>vypustí i s nadpisem</b> (Word od šablony CN v13); prázdná francouzština vytiskne
      češtinu s upozorněním (výchozí FR texty ke kontrole: podklady/367_PREKLADY_KONTROLA.md). Značka <code>{FIRMA}</code> se nahradí názvem firmy, značka
      <code>{TERMIN}</code> (kapitola V.) termínem dodání ze zakázky — z krycího listu, u atypické
      zakázky i s prodloužením; s ní nabídka samostatnou odrážku „Termín dodání“ nepřidává.
      Firma uložená dřív, než kapitoly existovaly, dostane při načtení <b>výchozí texty</b>
      (česky, anglicky, německy, francouzsky); pole, které <b>vymažete</b>, zůstane prázdné — to je vědomé
      vypuštění kapitoly.</div>
    ${(typeof FIRMA_KAPITOLY !== 'undefined' ? FIRMA_KAPITOLY : []).map(blok).join('')}
    <div class="btns" style="margin-top:6px"><button class="mini" onclick="firmaKapitolyVychozi()">↺ Doplnit všechny prázdné</button>
      <span class="note">doplní výchozí znění do prázdných kapitol ve všech jazycích; vlastní texty
      nemění</span></div>`;
}

/* Ruční doplnění výchozích textů kapitol (dávka O3, 19. 10. 2026) — jen
 * administrátor. „Doplnit všechny prázdné" vlastní texty nepřepíše; tlačítko
 * u jednoho pole se před přepsáním vlastního textu zeptá. Značku ukázkových
 * dat to nesundává: výchozí text kapitol z firmy skutečnou nedělá. Zveřejnění
 * online: tlačítko „Zveřejnit změny online" nahoře na téže záložce (U1). */
function firmaKapitolyVychozi() {
  if (!jeAdmin()) return hlaska('Firemní údaje smí měnit jen administrátor.');
  if (!NAST.firma) NAST.firma = firmaDefault();
  const zmeneno = firmaDoplnVychoziTexty(NAST.firma, true);
  hlaska(zmeneno.length ? 'Doplněno výchozích textů: ' + zmeneno.length + '. '
      + (typeof onlineFirmaKdeZverejnit === 'function' ? onlineFirmaKdeZverejnit() : '')
    : 'Žádná kapitola (česky, anglicky, německy, francouzsky) není prázdná.');
  nastRefresh();
}
async function firmaKapitolaVychozi(id) {
  if (!jeAdmin()) return hlaska('Firemní údaje smí měnit jen administrátor.');
  if (!NAST.firma) NAST.firma = firmaDefault();
  if (String(NAST.firma[id] == null ? '' : NAST.firma[id]).trim()
    && !await potvrd('Přepsat vlastní text této kapitoly výchozím zněním?')) return;
  firmaDoplnVychoziText(NAST.firma, id);
  nastRefresh();
}

/* `sablonyBlok` (NS, pokyn J. V. 18. 11. 2026): správa šablon stojí hned pod
 * přepínačem OCK | PROJ, nad platebními podmínkami — přepínač ji filtruje
 * (PODM_SABLONY_CAST), tak má být u něj. */
function nastTexty() {
  const f = NAST.firma || (NAST.firma = firmaDefault());
  /* #367 fáze 2 (19. 10. 2026): platnost nabídky je ve společném bloku nad
   * přepínačem OCK | PROJ, způsob fakturace PROJ na kartě PROJ, ostatní
   * smluvní standardy patří k OCK. */
  const cast = typeof podmCast === 'function' ? podmCast() : 'ock';
  /* PD2 (#782): „Způsob fakturace — projekce“ zrušen (`zruseno`) — karta PROJ
   * smluvní standardy nemá; platby projekce nese plán plateb. */
  const PROJ_STD = ['zpusobFakturaceProj'];
  const pole = FIRMA_POLE.filter(p => p.sekce === 'Smluvní standardy' && p.id !== 'platnostNabidky' && !p.zruseno
    && (cast === 'proj') === (PROJ_STD.indexOf(p.id) >= 0));
  /* Prázdné pole neznamená „nic" — krycí list má pro ten případ záložní větu
   * napsanou v kódu. Do 20. 8. 2026 to nebylo nikde vidět, takže formulář
   * vypadal jako nevyplněný duplikát krycího listu (dotaz J. V.). Teď se
   * záložní věta ukazuje jako nápověda v poli i pod ním. */
  const ZALOHA = {
    platnostNabidky: '2 měsíce',
    zpusobFakturaceOck: 'Po milnících',
    zpusobFakturaceProj: 'po dokončení jednotlivých stupňů dokumentace',
    rozsahDefinice: 'je definován přílohou ke smlouvě (specifikace)',
  };
  const radek = p => {
    const prazdne = !String(f[p.id] || '').trim();
    return `<div class="row"><label>${esc(p.label)}</label>
      <input type="text" value="${esc(f[p.id] == null ? '' : f[p.id])}"
        placeholder="${esc(ZALOHA[p.id] || '')}"
        onchange="firmaSet('${escJs(p.id)}', this.value)">
      <span class="note" style="flex:none;width:210px;font-size:11.5px"><code>{{${p.symbol}}}</code>${
        prazdne ? ' <span class="pill mut">platí záložní věta</span>' : ''}</span></div>`;
  };
  const hlava = typeof nastPodminkyHlava === 'function' ? nastPodminkyHlava() : '';
  const podminky = typeof nastPodminkyOck !== 'function' ? '' : (cast === 'proj' ? nastPodminkyProj() : nastPodminkyOck());
  return `${hlava}${podminky}${!pole.length ? '' : `<div class="sec-title">Smluvní standardy${cast === 'proj' ? ' PROJ' : ' OCK'}</div>
    <div class="note vysv" style="margin-top:0">Věty, které platí pro celou firmu a propisují se do
      <b>každé</b> nabídky, smlouvy i krycího listu. Mění se jednou za čas a pro všechny naráz —
      proto tady, a ne v každé zakázce zvlášť. <b>Nejsou to duplicitní pole ke krycímu listu:</b>
      tohle je jejich <b>zdroj</b>, krycí list je jen předvyplní a v konkrétní zakázce jdou
      přepsat (↺ vrátí hodnotu odsud). Necháte-li pole prázdné, použije se
      <b>záložní věta napsaná v kódu</b> — je vidět jako šedá nápověda v poli.</div>
    ${pole.map(radek).join('')}`}

    ${cast === 'proj' && typeof nastPlanPlatebProj === 'function' ? nastPlanPlatebProj() : ''}

    ${cast === 'ock' ? nastKapitolyNabidky() : ''}

    ${cast === 'proj' && typeof lhutyProjKarta === 'function' ? lhutyProjKarta() : ''}`;
}

/* Popisek filtru šablon podle přepínače OCK | PROJ (#367) + volba „všechny". */
function nastSablonyFiltr() {
  if (typeof podmCast !== 'function') return '';
  const vse = !!NAST.sablonyVse;
  return `<span style="text-transform:none;letter-spacing:0;font-weight:400">— ${vse ? 'všechny'
    : 'jen ' + podmCast().toUpperCase()} <label style="margin-left:8px"><input type="checkbox" ${vse ? 'checked' : ''}
    onchange="podmSablonyVse(this.checked)"> všechny šablony</label></span>`;
}

function nastSablony() {
  /* Řádek platné serverové verze daného typu (#139). Ukazuje se každému
   * přihlášenému — obchodník má vědět, ze které verze se tiskne. */
  const onlineInfo = (typ) => {
    if (!sablonyOnlineAktivni()) return '';
    const kusy = [typ].concat(['en', 'de', 'fr'].map(l => typ + '_' + l)).map(t => {
      const m = (typeof onlineSablonaMeta === 'function') ? onlineSablonaMeta(t) : null;
      if (!m) return null;
      const j = t === typ ? '' : ' ' + t.slice(-2).toUpperCase();
      /* Mutace starší než česká šablona (#334) — tisk z ní v přísném režimu
       * neprojde, tak ať to administrátor vidí dřív než obchodník. */
      const zastarala = t !== typ && typeof sablonaMutaceZastarala === 'function'
        && sablonaMutaceZastarala(onlineSablonaMeta(typ), m);
      return `verze ${m.verze}${j} (${esc(m.nazev)}, zveřejnil ${esc(m.zverejnil)} ${esc((m.kdy || '').slice(0, 10))})`
        + (zastarala ? ' <b class="sablona-zastarala" style="color:#b45309">⚠ zastaralá — starší než česká šablona, nahrajte nový překlad a zveřejněte</b>' : '');
    }).filter(Boolean);
    return `<div class="note" style="margin-top:6px">☁ Na serveru: ${kusy.length
      ? kusy.join(' · ') : '<b>žádná šablona zatím zveřejněná</b>'}</div>`;
  };
  const radek = (typ, label, pozn) => {
    /* filtr přepínačem OCK | PROJ (#367) */
    if (typeof podmSablonaViditelna === 'function' && !podmSablonaViditelna(typ)) return '';
    const s = SABLONY[typ];
    const mutace = ['en', 'de', 'fr'].map(l => {
      const m = SABLONY[typ + '_' + l];
      return `<button class="mini ${m ? 'aktivni' : ''}" onclick="sablonaNahrajMutaci('${escJs(typ)}','${l}')"
        title="${m ? 'nahráno: ' + esc(m.nazev) + ' – kliknutím nahrajete jiný soubor' : 'nahrát přeložený soubor ' + l.toUpperCase()}"
        >${m ? '✓ ' : ''}Nahrát ${l.toUpperCase()}</button>`;
    }).join('');
    return `<div style="margin:8px 0;padding:10px;border:1px solid var(--line);border-radius:8px">
      <b>${label}</b> ${pozn ? `<span class="note">— ${pozn}</span>` : ''}<br>
      <span class="${s ? '' : 'note'}" style="font-size:12.5px">${s ? '✓ nahráno: ' + esc(s.nazev) : 'zatím nenahráno (použije se výběr souboru při generování)'}</span>
      <div class="btns" style="margin-top:6px"><button onclick="sablonaNahraj('${escJs(typ)}')">Nahrát .docx</button>
        ${s ? `<button class="mini" onclick="sablonaSmaz('${escJs(typ)}')">Odebrat</button>` : ''}
        ${s && jeAdmin() && sablonyOnlineAktivni()
          ? `<button class="primary" onclick="sablonaZverejniOnline('${escJs(typ)}')">☁ Zveřejnit online jako platnou</button>` : ''}</div>
      ${onlineInfo(typ)}
      ${s && jeAdmin() ? `<div style="margin-top:8px;border-top:1px dashed var(--line);padding-top:8px">
        <span class="note">Jazyková mutace šablony (N1) — jen přeložený soubor, z češtiny se nevyrábí:</span>
        <div class="btns" style="margin-top:4px">${mutace}
          <button class="mini" onclick="sablonaChybejiciCsv('${escJs(typ)}','en')">⤓ chybí EN</button>
          <button class="mini" onclick="sablonaChybejiciCsv('${escJs(typ)}','de')">⤓ chybí DE</button>
          <button class="mini" onclick="sablonaChybejiciCsv('${escJs(typ)}','fr')">⤓ chybí FR</button></div>
        <div id="sablStav-${typ}" class="note" style="margin-top:6px"></div></div>` : ''}
      </div>`;
  };
  /* Přepínač režimu (#139) — jen administrátor, jen online. Věty u voleb
   * říkají důsledek, ne mechanismus: administrátor rozhoduje o tom, co se
   * stane obchodníkovi u tisku. */
  const rezimBlok = () => {
    if (!sablonyOnlineAktivni()) return '';
    const rezim = (typeof onlineSablonyRezim === 'function') ? onlineSablonyRezim() : 'prisny';
    const r = ONLINE_STAV.sablonyRejstrik || {};
    if (!jeAdmin())
      return `<div class="note" style="margin-top:8px">Režim šablon: <b>${rezim === 'prisny'
        ? 'přísný — tiskne se výhradně z centrálních šablon' : 'měkký — při výpadku lze použít místní soubor'}</b>.</div>`;
    return `<div style="margin:10px 0;padding:10px;border:1px solid var(--line);border-radius:8px">
      <b>Režim centrálních šablon</b>
      <div class="btns" style="margin-top:6px">
        <select onchange="sablonyRezimUI(this.value)">
          <option value="prisny" ${rezim === 'prisny' ? 'selected' : ''}>PŘÍSNÝ — bez serverové šablony dokument nevznikne (doporučeno)</option>
          <option value="mekky" ${rezim === 'mekky' ? 'selected' : ''}>MĚKKÝ — při výpadku serveru lze tisknout z místního souboru</option>
        </select></div>
      <div class="note vysv" style="margin-top:6px">Přísný režim zaručuje, že žádný obchodník netiskne ze staré verze.
        Měkký je nouzová výjimka pro výpadek online části — každý tisk z místního souboru se zapíše do zámku
        varianty jako „místní šablona", takže zůstává dohledatelný.
        ${r.rezimZmenil ? `Naposledy přepnul ${esc(r.rezimZmenil)} ${esc((r.rezimKdy || '').slice(0, 10))}.` : ''}</div>
      <div id="sablOnlineStav" class="note" style="margin-top:6px"></div></div>`;
  };
  /* Přihlášený online: nová správa šablon (#349, sablony_sprava_ui.js).
   * Stará obrazovka níž zůstává pro práci bez serveru. */
  if (sablonyOnlineAktivni() && typeof sablonySpravaHtml === 'function')
    return (typeof podmPrepinac === 'function' ? podmPrepinac() : '') + (`
    <div class="sec-title">Šablony dokumentů ${nastSablonyFiltr()}</div>
    <div class="note vysv">Platí to, co je zveřejněné na serveru — z toho tisknou všichni přihlášení. Jazykové verze
      (EN/DE/FR) se nahrávají jako přeložené soubory — z české šablony se nevyrábějí. Každá jazyková verze ví, ke které
      české verzi patří; po nové české verzi je potřeba nahrát nový překlad. Smlouvu, která je z víc než
      ${Math.round((typeof SABLONA_CESTINA_MEZ === 'number' ? SABLONA_CESTINA_MEZ : 0.2) * 100)} % česky, nejde zveřejnit ani vytisknout.
      ${jeAdmin() ? 'Klikněte na dokument v tabulce: dole se ukáže jeho detail, jazykové verze a historie.' : ''}</div>
    ${sablonySpravaHtml()}
    ${rezimBlok()}`);
  return (typeof podmPrepinac === 'function' ? podmPrepinac() : '') + (`
    <div class="sec-title">Šablony dokumentů ${nastSablonyFiltr()}</div>
    <div class="note vysv">Šablony <b>.docx</b> se od 13. 8. 2026 řídí <b>centrálně</b> (#139): administrátor je zveřejní
    na serveru a všichni přihlášení z nich automaticky tisknou — nikdo nemůže omylem použít starou verzi. Nahrání
    souboru níže je příprava (a nouzová cesta pro práci bez serveru); teprve <b>„Zveřejnit online"</b> ji učiní platnou
    pro všechny. Šablony se plní zástupnými symboly <code>{{KLÍČ}}</code> a jsou součástí všech záloh.</div>
    ${rezimBlok()}
    ${radek('nabidka', 'Šablona cenové nabídky OCK', 'používá se pro „Vytvořit nabídku (Word)" v Kalkulaci OCK')}
    ${radek('nabidkaProj', 'Šablona cenové nabídky PROJ (OVP-CN)',
      'používá se pro „Vytvořit nabídku PROJ (Word)" v Kalkulaci PROJ – je to jiný dokument než nabídka OCK')}
    ${radek('sod', 'Šablona smlouvy o dílo — REALIZACE (OCK)',
      'Sablona_SOD_REALIZACE.docx – strany, cena, podmínky a termíny přes symboly {{…}}')}
    ${radek('sodProj', 'Šablona smlouvy o dílo — PROJEKČNÍ PRÁCE',
      'Sablona_SOD_PROJEKCE.docx – strany, cena, sankce a platby po fázích přes symboly {{…}}')}
    ${radek('plnaMoc', 'Šablona plné moci',
      'Sablona_PLNA_MOC.docx – zmocnitel, nemovitost a firemní údaje přes symboly {{…}}')}
    <div class="note vysv" style="margin-top:10px">Mutace je <b>přeložený soubor</b> šablony (od překladatele); z české šablony
      se nevyrábí. Seznam nepřeložených frází (CSV) je podklad pro překladatele. <b>Hodnoty</b> dosazované do <code>{{…}}</code> se překládají zvlášť podle
      jazyka zvoleného v technické specifikaci. Nahrávání mutací a export seznamů = <b>jen administrátor</b>.</div>`);
}

/* ================= KONFIGURACE (N3 / SET-2) – jen administrátor =================
 * Export a import souboru konfigurace.json (logika je v konfigurace.js).
 * Umožňuje přenést nastavení aplikace, číselníky specifikace, katalog ceníku
 * a slovník překladů mezi počítači / relacemi, dokud nemáme skutečné úložiště.
 * Výběr sekcí je stav dialogu (ne nastavení), proto žije mimo NAST. */
const KONFIG_VOLBY = {};
KONFIG_SEKCE.forEach(s => { KONFIG_VOLBY[s.kod] = true; });

function konfigBuild() {
  const h = document.querySelector('h1');
  const m = h && h.textContent.match(/v[\d.]+/);
  return m ? m[0] : '';
}
function konfigVolba(kod, v) { KONFIG_VOLBY[kod] = !!v; konfigStav(''); }
function konfigStav(text, chyba) {
  const el = document.getElementById('konfigStav');
  if (!el) return;
  el.textContent = text || '';
  el.style.color = chyba ? 'var(--red, #c0392b)' : '';
}
function konfigCtx() {
  return { NAST, TS_C, TECHSPEC_DEF, KATALOG, SABLONY, build: konfigBuild(),
    datum: new Date().toISOString().slice(0, 10) };
}

function konfigExportSoubor() {
  if (!jeAdmin()) return hlaska('Export konfigurace smí spustit jen administrátor.');
  if (!KONFIG_SEKCE.some(s => KONFIG_VOLBY[s.kod])) return konfigStav('Vyberte aspoň jednu sekci.', true);
  try {
    const data = konfiguraceExport(konfigCtx(), KONFIG_VOLBY);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    a.download = konfiguraceNazevSouboru(konfigBuild(), KONFIG_VOLBY);   // #533: vybrané sekce v názvu
    a.click();
    konfigStav('Uloženo: ' + a.download + ' — ' + konfiguracePopis(data).map(r => r.text).join('; '));
  } catch (err) { konfigStav('Chyba exportu: ' + err.message, true); }
}

function konfigImportSoubor() {
  if (!jeAdmin()) return hlaska('Import konfigurace smí spustit jen administrátor.');
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    const fr = new FileReader();
    fr.onload = async () => {
      let data;
      try { data = JSON.parse(fr.result); }
      catch (e) { return konfigStav('Soubor není platný JSON: ' + e.message, true); }
      const popis = konfiguracePopis(data).filter(r => KONFIG_VOLBY[r.kod]);
      if (!popis.length) return konfigStav('Soubor neobsahuje žádnou z vybraných sekcí.', true);
      const otazka = 'Soubor: ' + f.name + '\n' + (data.build ? 'Build: ' + data.build + '\n' : '')
        + (data.vytvoreno ? 'Vytvořeno: ' + data.vytvoreno + '\n' : '')
        + '\nPŘEPÍŠE se:\n' + popis.map(r => '• ' + r.text).join('\n')
        + '\n\nSoučasná nastavení v těchto sekcích budou nahrazena.'
        + ((typeof nastdbSlozkaJede === 'function' && nastdbSlozkaJede())
            ? '\nSložka je připojená, takže se přepíše i ' + NASTDB_SOUBOR + ' v ní.'
            + (data.katalog || data.slevy ? '\nKatalog a slevové stropy se z konfigurace do složky nepřenášejí'
              + ' – ty se mění zveřejněním ceníku (databáze programu).' : '')
            : '')
        + '\n\nPokračovat?';
      if (!await potvrd(otazka)) return konfigStav('Import zrušen.');
      try {
        const v = konfiguraceImport(data, konfigCtx(), KONFIG_VOLBY);
        nastRefresh();                       // překreslí panel – stav se doplní až potom
        // nastRefresh() naplánuje zápis do složky; u importu nemá smysl čekat
        if (typeof nastdbUlozHned === 'function') nastdbUlozHned();
        konfigStav('Načteno: ' + (v.zmeneno.join('; ') || 'nic')
          + (v.varovani.length ? ' — POZOR: ' + v.varovani.join('; ') : ''));
      } catch (err) { konfigStav('Chyba importu: ' + err.message, true); }
    };
    fr.readAsText(f, 'utf-8');
  };
  inp.click();
}

function nastKonfigurace() {
  if (!jeAdmin()) return `<div class="note">Export a import konfigurace je dostupný <b>jen administrátorovi</b>.</div>`;
  const sekce = KONFIG_SEKCE.map(s => `<div class="row" style="align-items:flex-start">
      <label style="flex:none;width:auto"><input type="checkbox" ${KONFIG_VOLBY[s.kod] ? 'checked' : ''}
        onchange="konfigVolba('${escJs(s.kod)}', this.checked)"> ${esc(s.nazev)}</label></div>`).join('');
  return `<div class="note vysv">Přenos nastavení mezi relacemi a počítači jedním souborem
      <code>konfigurace.json</code>. Vyberte, co má soubor obsahovat (výběr platí i pro import –
      z načteného souboru se použijí jen zaškrtnuté sekce).
      <b>Zakázka se sem neukládá</b>, ta má vlastní soubor. Export i import = <b>jen administrátor</b>.</div>
    <div class="note vysv">Od chvíle, kdy je připojená složka, je zdrojem pravdy ona: nastavení si drží
      <code>${esc(typeof NASTDB_SOUBOR !== 'undefined' ? NASTDB_SOUBOR : '_nastaveni.json')}</code>,
      ceny, slevové stropy a katalog verzovaný <code>_program.json</code>. Konfigurace zůstává
      <b>cestou mezi počítači</b> – vezme se ze složky, přenese a na druhé straně se do složky zase zapíše.
      Katalog a slevy se přitom do složky nepřenesou; ty se mění zveřejněním ceníku, aby u nich zůstalo
      datum, autor a zdůvodnění.</div>
    <div style="margin:10px 0;padding:10px;border:1px solid var(--line);border-radius:8px">${sekce}</div>
    <div class="btns"><button class="primary" onclick="konfigExportSoubor()">⤓ Uložit konfiguraci do souboru</button>
      <button onclick="konfigImportSoubor()">⤒ Načíst konfiguraci ze souboru</button></div>
    <div id="konfigStav" class="note" style="margin-top:8px"></div>
    <div class="note vysv" style="margin-top:12px">Šablony <code>.docx</code> se přenášejí <b>jen názvem</b> – binární obsah
      by soubor neúměrně nafoukl, po importu je nahrajte znovu v záložce Šablony. Role administrátora se z konfigurace
      nikdy nepřebírá.</div>`;
}

/* ================= SLOVNÍK ↔ VOCABULARY XLSX (#5) – jen administrátor =========
 * Porovnání běží nad souborem, který uživatel vybere; nic se nikam neposílá
 * a nic se nezapisuje samo. Logika porovnání je v CORE (slovnik.js), tady je
 * jen výběr souboru, výpis a tlačítka. Zápis do slovníku je import dat, takže
 * platí stejné pravidlo jako jinde: smí ho spustit jen administrátor. */
let SLOV_STAV = null;          // { soubor, list, polozky, rozdil } – výsledek posledního porovnání
const SLOV_LIMIT = 150;        // kolik řádků vypsat; zbytek se jen spočítá (viz poznámka pod tabulkou)

function slovStav(text, chyba) {
  const el = document.getElementById('slovStav');
  if (!el) return;
  el.textContent = text || '';
  el.style.color = chyba ? 'var(--red, #c0392b)' : '';
}
function slovNacti() {
  if (!jeAdmin()) return hlaska('Porovnání slovníku smí spustit jen administrátor.');
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.xlsx';
  inp.onchange = () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    slovStav('Načítám ' + f.name + '…');
    f.arrayBuffer()
      .then(buf => xlsxPrecti(new Uint8Array(buf)))
      .then(sheets => {
        const vyber = slovnikVyberList(sheets);
        if (!vyber) throw new Error('V sešitu není list se sloupci CZ a aspoň jedním cizím jazykem. Zkontrolujte, že jde o soubor Vocabulary.');
        const rozdil = slovnikPorovnej(PREKLAD, vyber.rozbor.polozky, prekladNorm);
        // polozky si držíme kvůli přepočtu po každém zápisu (slovPrepocti) –
        // soubor už v ruce nemáme a znovu ho po uživateli chtít nebudeme
        SLOV_STAV = { soubor: f.name, list: vyber.list, polozky: vyber.rozbor.polozky, rozdil };
        nastRefresh();
      })
      .catch(err => slovStav('Chyba čtení souboru: ' + err.message, true));
  };
  inp.click();
}
async function slovDoplnitVse() {
  if (!jeAdmin() || !SLOV_STAV) return;
  const zm = SLOV_STAV.rozdil.doplnit;
  if (!zm.length) return;
  if (!await potvrd('Doplnit ' + zm.length + ' chybějící překlad/y z tabulky?\n\nPřepisuje se jen tam, kde aplikace překlad nemá – nic hotového se nepřepíše.')) return;
  const n = slovnikAplikuj(zm, prekladNastav);
  slovPrepocti('Doplněno ' + n + ' překladů.');
}
/* Hromadné převzetí odlišného znění (12. 10. 2026, zadání J. V.). Do té doby
 * tu tlačítko schválně nebylo (převzetí řádek po řádku, aby se rozhodovalo
 * u každého hesla). J. V. si ale tabulku kontroluje mimo aplikaci a pak chce
 * převzít celou — u 44 řádků bylo klikání po jednom zbytečná dřina. Jedno
 * potvrzení s počtem stačí: kdo tabulce nevěří, převezme po řádcích. */
async function slovPrevzitVse() {
  if (!jeAdmin() || !SLOV_STAV) return;
  const zm = SLOV_STAV.rozdil.rozdilne;
  if (!zm.length) return;
  if (!await potvrd('Převzít všech ' + zm.length + ' odlišných znění z tabulky?\n\nU každého řádku bloku „Odlišné znění“ se překlad v aplikaci nahradí zněním z tabulky.')) return;
  const n = slovnikAplikuj(zm.slice(), prekladNastav);
  slovPrepocti('Převzato z tabulky ' + n + ' odlišných znění. Pro všechny a natrvalo je uložíte tlačítkem „Zveřejnit slovník“.');
}
function slovVezmi(kategorie, i) {
  if (!jeAdmin() || !SLOV_STAV) return;
  const z = (SLOV_STAV.rozdil[kategorie] || [])[i];
  if (!z) return;
  slovnikAplikuj([z], prekladNastav);
  slovPrepocti('Převzato z tabulky: ' + z.cz + ' (' + z.jazyk.toUpperCase() + ')');
}
async function slovPridejNove() {
  if (!jeAdmin() || !SLOV_STAV) return;
  const zm = slovnikNoveJakoZmeny(SLOV_STAV.rozdil.nove);
  if (!zm.length) return;
  if (!await potvrd('Přidat do slovníku ' + SLOV_STAV.rozdil.nove.length + ' hesel z tabulky (' + zm.length + ' překladů)?\n\nJsou to hesla, která aplikace zatím nezná. Nic stávajícího se nepřepíše.')) return;
  const n = slovnikAplikuj(zm, prekladNastav);
  slovPrepocti('Přidáno ' + n + ' překladů v nových heslech.');
}
/* Po každém zápisu porovnáme znovu proti témuž souboru – bez toho by tabulka
 * ukazovala stav před zápisem a uživatel by klikal do prázdna. Původní položky
 * z listu si držíme v SLOV_STAV.polozky. */
function slovPrepocti(hlaska) {
  if (SLOV_STAV && SLOV_STAV.polozky) SLOV_STAV.rozdil = slovnikPorovnej(PREKLAD, SLOV_STAV.polozky, prekladNorm);
  nastRefresh();
  slovStav(hlaska || '');
}
function slovCsvJenVApp() {
  if (!SLOV_STAV) return;
  const csv = slovnikCsvJenVApp(SLOV_STAV.rozdil.jenVApp);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = nazevExportu('slovnik-jen-v-aplikaci', {});   // #533
  a.click();
  slovStav('Uloženo: ' + a.download + ' — pošlete překladatelům k doplnění do tabulky.');
}

/* Stažení celého slovníku do Excelu (16. 9. 2026, zadání J. V.).
 *
 * Nepotřebuje načtenou tabulku Vocabulary — na rozdíl od porovnání jde
 * o prostý výpis toho, co aplikace právě umí. Proto je tlačítko vidět vždycky
 * a ne až po výběru souboru.
 *
 * Datum v názvu souboru je schválně: slovník se reviduje po kolech a bez data
 * se ve složce překladatele sejdou tři „slovnik.xlsx" a nikdo nepozná, který
 * je poslední. */
function slovXlsxExport() {
  try {
    const sheets = slovnikToSheets(PREKLAD, JAZYKY.filter(j => j.kod !== 'cz'));
    const p = slovnikPrehled(PREKLAD, JAZYKY.filter(j => j.kod !== 'cz'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(xlsxZapis(sheets));
    a.download = nazevExportu('slovnik', { jazyky: p.jazyky.map(j => j.kod) });   // #533: SLOVNIK_<den>-CZ+EN+DE+FR_<verze>.xlsx
    a.click();
    slovStav('Uloženo: ' + a.download + ' — ' + p.hesel + ' hesel, '
      + p.jazyky.map(j => j.kod.toUpperCase() + ' ' + j.prelozeno).join(', ')
      + '. Soubor je ve Stažených.');
  } catch (e) { slovStav('Stažení slovníku se nepovedlo: ' + e.message); }
}

function slovTabulka(rows, kategorie, tlacitko) {
  const vypsat = rows.slice(0, SLOV_LIMIT);
  const telo = vypsat.map((z, i) => `<tr>
      <td style="white-space:normal">${esc(z.cz)}</td>
      <td>${z.jazyk.toUpperCase()}</td>
      <td style="white-space:normal">${z.aplikace ? esc(z.aplikace) : '<span class="note">— chybí —</span>'}</td>
      <td style="white-space:normal">${esc(z.tabulka)}</td>
      <td class="noprint">${tlacitko ? `<button class="mini" title="převzít znění z tabulky" onclick="slovVezmi('${kategorie}', ${i})">převzít</button>` : ''}</td>
    </tr>`).join('');
  const zbytek = rows.length > vypsat.length
    ? `<div class="note">Vypsáno prvních ${vypsat.length} z ${rows.length} – zbytek se zpracuje hromadným tlačítkem.</div>` : '';
  return `<table class="ceniktbl"><tr><th>České heslo</th><th>Jazyk</th><th>V aplikaci</th><th>V tabulce</th><th class="noprint"></th></tr>
    ${telo}</table>${zbytek}`;
}

/* Platný slovník online (#401, 12. 10. 2026): kdo, kdy a kterou verzi
 * zveřejnil, kolik změn v relaci ještě zveřejněných není, tlačítko
 * „Zveřejnit slovník" a krátká historie verzí. Bez přihlášení jen pravda
 * o tom, kam se změny dají uložit. */
function nastSlovnikOnline() {
  const ON = (typeof ONLINE_STAV !== 'undefined') ? ONLINE_STAV : null;
  const ram = (obsah) => `<div style="margin:10px 0;padding:10px;border:1px solid var(--line);border-radius:8px">
      <div class="sec-title">Platný slovník (online)</div>${obsah}</div>`;
  if (!ON || !ON.ja) return ram(`<div class="note" id="slovOnlineInfo">Nejste přihlášen k online databázi.
      Převzaté změny teď platí v této relaci; trvale je uložíte <b>zveřejněním slovníku</b> po přihlášení
      (jako ceník: verze, datum, autor a poznámka). Bez online databáze je přenese export konfigurace
      (záložka <b>Konfigurace</b>) nebo připojená složka.</div>`);
  const p = ON.slovnik && ON.slovnik.platny;
  const datum = (x) => { const d = new Date(x); return isNaN(d) ? esc(x || '') : esc(d.toLocaleString('cs-CZ')); };
  const nezv = (typeof onlineSlovnikNezverejneno === 'function') ? onlineSlovnikNezverejneno() : 0;
  const info = p
    ? `Platný slovník: <b>verze ${esc(p.verze)}</b>, zveřejněno ${datum(p.kdy)}, ${esc(p.kdo || '')}
       — ${esc(p.pocet != null ? p.pocet : Object.keys(p.hesla || {}).length)} hesel odlišných od slovníku zabudovaného v aplikaci.
       ${p.poznamka ? `<br>Poznámka: ${esc(p.poznamka)}` : ''}`
    : `Zatím není zveřejněná žádná verze — všichni překládají slovníkem zabudovaným v aplikaci.`;
  const hist = (ON.slovnik && Array.isArray(ON.slovnik.historie) ? ON.slovnik.historie : []).slice(0, 5);
  const histHtml = hist.length ? `<div class="note" style="margin-top:6px">Starší verze: ${hist.map(h =>
      `v${esc(h.verze)} (${datum(h.kdy)}, ${esc(h.kdo || '')}${h.poznamka ? ' — ' + esc(h.poznamka) : ''})`).join(' · ')}</div>` : '';
  const admin = (typeof jeAdminOnline === 'function') && jeAdminOnline();
  return ram(`<div class="note" id="slovOnlineInfo">${info}</div>${histHtml}
    <div class="note" id="slovNezverejneno" style="margin-top:6px">${nezv
      ? `V této relaci je <b>${nezv}</b> ${nezv === 1 ? 'heslo změněné' : 'hesel změněných'} proti platné verzi — ostatním
         se projeví až po zveřejnění.`
      : 'Slovník v této relaci odpovídá platné verzi.'}</div>
    ${admin ? `<div class="btns" style="margin-top:8px"><button class="primary" id="slovZverejnit"
      onclick="onlineZverejniSlovnik()" ${nezv ? '' : 'disabled'}>⤒ Zveřejnit slovník</button></div>` : ''}`);
}

function nastSlovnik() {
  if (!jeAdmin()) return `<div class="note">Porovnání slovníku s tabulkou Vocabulary je dostupné <b>jen administrátorovi</b>.</div>`;
  const uvod = `<div class="note vysv">Slovník aplikace (<code>PREKLAD</code>) a tabulka
      <code>EngineersCZ_Vocabulary_*.xlsx</code> se časem rozejdou. Vyberte soubor a aplikace ukáže, kde se liší.
      <b>Nic se nezapíše samo</b> – doplnění i převzetí odlišného znění je vždy vaše kliknutí. Soubor zůstává
      ve vašem počítači, nikam se neodesílá. Převzaté změny platí hned v této relaci; <b>pro všechny
      a natrvalo</b> je uložíte tlačítkem <b>Zveřejnit slovník</b> níž — stejně jako ceník vznikne verze
      s datem, autorem a poznámkou a každý přihlášený ji dostane po přihlášení.</div>
    ${nastSlovnikOnline()}
    <div class="btns"><button class="primary" onclick="slovNacti()">⤒ Vybrat tabulku Vocabulary (.xlsx)</button>
      <button onclick="slovXlsxExport()">⤓ Stáhnout celý slovník (.xlsx)</button>
      ${SLOV_STAV ? `<button onclick="slovCsvJenVApp()">⤓ Hesla jen v aplikaci (CSV pro překladatele)</button>` : ''}</div>
    <div class="note vysv">Stažený sešit má list <b>PŘEHLED</b> se všemi jazyky vedle sebe a pak list
      <b>EN</b>, <b>DE</b> a <b>FR</b> zvlášť — překladateli se posílá jeho jazyk, ne tabulka se třemi
      cizími sloupci. Sloupec <b>stav</b> odlišuje přeložená hesla od chybějících, aby šlo v Excelu
      filtrovat, co ještě není hotové. Exportuje se <b>živý stav</b> slovníku: máte-li načtenou
      konfiguraci s upraveným zněním, je v souboru ta.</div>
    <div id="slovStav" class="note" style="margin-top:8px"></div>`;
  if (!SLOV_STAV) return uvod + `<div class="note" style="margin-top:12px">Aktuálně slovník obsahuje
      <b>${prekladPocet()}</b> hesel — EN ${prekladPocet('en')}, DE ${prekladPocet('de')}, FR ${prekladPocet('fr')}.</div>`;

  const d = SLOV_STAV.rozdil, s = d.souhrn;
  const blok = (nadpis, popis, obsah) => `<div style="margin:14px 0;padding:10px;border:1px solid var(--line);border-radius:8px">
      <div class="sec-title">${nadpis}</div><div class="note">${popis}</div>${obsah}</div>`;

  return uvod + `<div class="note" style="margin-top:10px">Soubor <b>${esc(SLOV_STAV.soubor)}</b>, list
      <b>${esc(SLOV_STAV.list)}</b> — ${s.vTabulce} řádků proti ${s.vAplikaci} heslům aplikace,
      shodných překladů ${s.shodne}.</div>`
    + (s.doplnit ? blok(`Chybí v aplikaci (${s.doplnit})`,
        `Tabulka překlad má, aplikace ne. Doplnění je bezpečné – nic hotového se nepřepíše.`,
        slovTabulka(d.doplnit, 'doplnit', true)
        + `<div class="btns" style="margin-top:8px"><button class="primary" onclick="slovDoplnitVse()">Doplnit všech ${s.doplnit}</button></div>`) : '')
    + (s.rozdilne ? blok(`Odlišné znění (${s.rozdilne})`,
        `Obě strany překlad mají a neshodují se. <b>Tady rozhodujete vy</b> – aplikace nemusí být pozadu,
         někdo mohl znění vědomě upravit. Převzít jde po řádcích, nebo – máte-li tabulku zkontrolovanou –
         všechno najednou tlačítkem pod tabulkou.`,
        slovTabulka(d.rozdilne, 'rozdilne', true)
        + `<div class="btns" style="margin-top:8px"><button class="primary" id="slovPrevzitVse" onclick="slovPrevzitVse()">Převzít všech ${esc(s.rozdilne)} z tabulky</button></div>`) : '')
    + (s.nove ? blok(`Hesla jen v tabulce (${s.nove})`,
        `Aplikace je zatím nezná. Přidat je můžete, ale slovník tím poroste i o výrazy, které se nikde nepoužijí.`,
        `<div class="note">${d.nove.slice(0, 40).map(x => esc(x.cz)).join(' · ')}${d.nove.length > 40 ? ' …' : ''}</div>
         <div class="btns" style="margin-top:8px"><button onclick="slovPridejNove()">Přidat všech ${s.nove} do slovníku</button></div>`) : '')
    + (s.jenVApp ? blok(`Hesla jen v aplikaci (${s.jenVApp})`,
        `V tabulce chybí. Tlačítkem nahoře je vyexportujete do CSV a pošlete překladatelům (souvisí s bodem 32 –
         kontrola rodilým mluvčím).`,
        `<div class="note">${d.jenVApp.slice(0, 40).map(x => esc(x.klic)).join(' · ')}${d.jenVApp.length > 40 ? ' …' : ''}</div>`) : '')
    + (!s.doplnit && !s.rozdilne && !s.nove && !s.jenVApp
        ? `<div class="note" style="margin-top:10px"><b>Slovník a tabulka jsou v souladu.</b></div>` : '');
}

/* ---------- vnitřní záložka: Zobrazení (#136) ----------
 *
 * „Vytvořit v nastavení položku nastavení zobrazení, ve které bude podle rolí
 *  možné přiřazovat jednotlivá nastavení sloupců a funkcí v rozhraní napříč
 *  aplikací."
 *
 * Panel je tabulka: řádek = jeden prvek rozhraní, sloupec = role. Seznam
 * prvků i pravidla jsou v src/zobrazeni.js (a mají vlastní testy), tady se
 * jen kreslí a přepíná. Ke každému prvku se ukazuje i to, KDE v aplikaci je
 * a PROČ byl dosud skrytý — bez toho by se u dvaceti klíčů po půl roce
 * nedalo rozhodnout, co je bezpečné pustit ven.
 *
 * Pořadí kroků, které panel předpokládá: administrátor zaškrtá → „Zveřejnit
 * online" (jinak platí jen jemu a po odhlášení se to ztratí). Proto je stav
 * zveřejnění vidět hned nahoře a ne až dole pod tabulkou. */

function zobrMatice() {
  if (!NAST.zobrazeni) NAST.zobrazeni = (typeof zobrazeniVychozi === 'function') ? zobrazeniVychozi() : {};
  return NAST.zobrazeni;
}
/* AUTOMATICKÉ UKLÁDÁNÍ MATICE (22. 8. 2026, hlášeno J. V.: „neukládají se
 * nám zobrazení v nastavení, při novém buildu se zaškrtnutí resetuje").
 *
 * Zaškrtnutí se do dneška drželo jen v paměti prohlížeče a na server odešlo
 * až tlačítkem „Zveřejnit". Jenže matice se při každém přihlášení znovu bere
 * ze serveru — takže co se nestihlo odeslat, to se při dalším načtení
 * stránky tiše přepsalo zpátky. Panel proto ukládá sám: 800 ms po poslední
 * změně (aby proklikání dvaceti políček byl jeden zápis, ne dvacet).
 *
 * Stav ukládání je vidět nahoře v panelu. Beze zprávy by se opakovala táž
 * chyba jako u ukládání zakázky (#166): uživatel neví, jestli se něco děje,
 * a klikne znovu. */
const ZOBR_ULOZ_PRODLEVA = 800;
const ZOBR_ULOZ = { cas: null, stav: '', kdy: '', chyba: '' };

function zobrUlozMozne() {
  return typeof onlineUlozZobrazeniTise === 'function'
    && typeof jeAdminOnline === 'function' && jeAdminOnline();
}

function zobrUlozBrzy() {
  if (!jeAdmin()) return;
  if (!zobrUlozMozne()) { ZOBR_ULOZ.stav = 'offline'; return; }
  ZOBR_ULOZ.stav = 'ceka';
  if (ZOBR_ULOZ.cas) clearTimeout(ZOBR_ULOZ.cas);
  ZOBR_ULOZ.cas = setTimeout(zobrUlozHned, ZOBR_ULOZ_PRODLEVA);
}

function zobrUlozHned() {
  if (ZOBR_ULOZ.cas) { clearTimeout(ZOBR_ULOZ.cas); ZOBR_ULOZ.cas = null; }
  if (!jeAdmin()) return Promise.resolve(false);
  if (!zobrUlozMozne()) { ZOBR_ULOZ.stav = 'offline'; nastRefresh(); return Promise.resolve(false); }
  ZOBR_ULOZ.stav = 'uklada'; ZOBR_ULOZ.chyba = ''; nastRefresh();
  return onlineUlozZobrazeniTise()
    .then(() => {
      ZOBR_ULOZ.stav = 'ulozeno';
      ZOBR_ULOZ.kdy = new Date().toTimeString().slice(0, 5);
      return true;
    })
    .catch(e => { ZOBR_ULOZ.stav = 'chyba'; ZOBR_ULOZ.chyba = e.message || String(e); return false; })
    .then(v => { nastRefresh(); return v; });
}

/* Věta o stavu ukládání do panelu. */
function zobrUlozPopis() {
  switch (ZOBR_ULOZ.stav) {
    case 'ceka':   return '⏳ Změna se za okamžik uloží…';
    case 'uklada': return '⏳ Ukládám do databáze…';
    case 'ulozeno': return '✓ Uloženo online v ' + ZOBR_ULOZ.kdy + ' — platí všem po dalším načtení stránky.';
    case 'chyba':  return '⚠ Uložit se nepodařilo: ' + ZOBR_ULOZ.chyba + ' Zkuste „Uložit teď".';
    case 'offline': return '⚠ Bez přihlášení k databázi se zaškrtnutí neuloží — platí jen do zavření stránky.';
    default: return '';
  }
}

function zobrSet(klic, role, v) {
  if (!jeAdmin()) return;
  /* #539: prvek nutný k návratu administrátorovi skrýt nejde (zamčené
   * zaškrtávátko; server by takovou matici stejně odmítl). */
  const p = (typeof zobrazeniPrvek === 'function') ? zobrazeniPrvek(klic) : null;
  if (role === ZOBRAZENI_ROLE_VZDY && p && p.adminZamek && !v) return;
  const m = zobrMatice();
  if (!m[klic]) m[klic] = {};
  m[klic][role] = !!v;
  zobrUlozBrzy();
  nastRefresh();
}
/* Hromadné přepnutí. `navrh` = doporučení sepsané u každého prvku (podklad
 * k rozhodnutí, ne výchozí stav), `vychozi` = dnešek před zavedením matice. */
async function zobrPredloha(ktera) {
  if (!jeAdmin()) return;
  if (!await potvrd(ktera === 'navrh'
    ? 'Přepsat celou tabulku doporučením?\n\nDoporučení je návrh, co dát obchodníkovi, vedoucímu '
      + 'a co nechat administrátorovi. Vaše dosavadní zaškrtnutí se ztratí a doporučení se hned uloží.'
    : 'Vrátit celou tabulku na stav před zavedením tohoto nastavení?\n\n'
      + 'Tedy: administrátor vidí všechno, obchodník i vedoucí nic navíc.')) return;
  const m = zobrMatice();
  ZOBRAZENI_PRVKY.forEach(p => {
    if (!m[p.klic]) m[p.klic] = {};
    ZOBRAZENI_ROLE_MATICE.forEach(r => { m[p.klic][r] = zobrazeniPredloha(p, r, ktera); });
  });
  zobrUlozBrzy();
  nastRefresh();
}
/* Náhled cizí role: administrátor si přepne, co uvidí obchodník nebo vedoucí,
 * aniž by se musel odhlašovat a přihlašovat cizím účtem. Pohled se zapíná
 * přes `nastSetAdmin(false)` — tím se z NAST.jeAdmin stane false a rozhraní
 * začne chodit maticí; `nahledRole` řekne, ČÍ pohled to je. */
function zobrNahled(role) {
  /* Volba ROLE a náhled konkrétního účtu jsou dvě podoby téhož přepínače —
   * proto se navzájem ruší (20. 8. 2026). Jinak by v liště svítilo jméno
   * uživatele, ale rozhraní by se řídilo jinou rolí. */
  NAST.nahledUzivatel = null;
  NAST.nahledRole = role || '';
  if (role) nastSetAdmin(false); else nastSetAdmin(true);
}

function nastZobrazeni() {
  if (!jeAdmin())
    return `<div class="note">Rozdělení, co která role vidí, nastavuje <b>jen administrátor</b>.
      Tady vidíte, co bylo přiděleno vám.</div>`;
  const m = zobrMatice();
  const zmen = (typeof zobrazeniZmeny === 'function') ? zobrazeniZmeny(m) : [];
  const online = typeof onlineZobrazeniPopis === 'function' ? onlineZobrazeniPopis() : '';

  const bunka = (p, r) => {
    if (r === ZOBRAZENI_ROLE_VZDY && p.adminZamek)
      return `<td style="text-align:center" class="zobr-zamek" title="Zamčeno: bez tohoto prvku by se administrátor nedostal zpět do Nastavení → Co kdo vidí, k účtům nebo k záloze a obnově."><input type="checkbox" checked disabled> 🔒</td>`;
    if (r === ZOBRAZENI_ROLE_VZDY)
      return `<td style="text-align:center"><input type="checkbox" ${zobrazeniVidi(r, p.klic, m) ? 'checked' : ''}
      onchange="zobrSet('${escJs(p.klic)}', '${escJs(r)}', this.checked)"></td>`;
    if (p.pevne)
      return `<td style="text-align:center" title="Drží server – přidělit nejde">—</td>`;
    return `<td style="text-align:center"><input type="checkbox" ${m[p.klic] && m[p.klic][r] ? 'checked' : ''}
      onchange="zobrSet('${escJs(p.klic)}', '${escJs(r)}', this.checked)"></td>`;
  };

  const skupiny = ZOBRAZENI_SKUPINY.map(s => {
    const prvky = ZOBRAZENI_PRVKY.filter(p => p.skupina === s.klic);
    if (!prvky.length) return '';
    const radky = prvky.map(p => `<tr>
      <td>
        <b>${esc(p.nazev)}</b>${p.pevne ? ' <span class="note" style="display:inline">(drží server)</span>' : ''}${p.adminZamek ? ' <span class="note" style="display:inline">(administrátorovi nejde skrýt)</span>' : ''}
        <div class="note vysv" style="margin:2px 0 0">${esc(p.kde)}</div>
        <div class="note vysv" style="margin:2px 0 0">${esc(p.popis)}</div>
        <div class="note vysv" style="margin:2px 0 0;font-style:italic">${esc(p.proc)}</div>
      </td>
      ${ZOBRAZENI_ROLE_MATICE.map(r => bunka(p, r)).join('')}
      <td class="note" style="font-size:11.5px">${ZOBRAZENI_ROLE_MATICE
        .filter(r => zobrazeniPredloha(p, r, 'navrh')).map(r => esc(r)).join(', ') || '—'}</td>
    </tr>`).join('');
    return `<div class="sec-title">${esc(s.nazev)}</div>
      <table class="sd-tbl"><thead><tr>
        <th style="width:52%">Prvek rozhraní</th>
        ${ZOBRAZENI_ROLE_MATICE.map(r => `<th style="text-align:center">${esc(r)}</th>`).join('')}
        <th>Doporučení</th>
      </tr></thead><tbody>${radky}</tbody></table>`;
  }).join('');

  return `<div class="note vysv" style="margin-top:0">Tabulka říká, co uvidí <b>obchodník</b>, <b>vedoucí</b>
      a <b>administrátor</b>. Sloupec Administrátor je jen o tom, co máte na obrazovce — co smíte provést,
      se skrytím nemění. Prvky se zámkem 🔒 administrátorovi skrýt nejde: bez nich by se nedostal zpátky
      sem, k účtům ani k zálohám a obnově. Tlačítka <b>Použít doporučení</b> a <b>Vrátit na dnešní stav</b>
      jsou tu proto vždy po ruce.
      Prvky označené <b>(drží server)</b> se nepřidělují: zveřejnit ceník, spravovat účty nebo pořídit
      otisk databáze hlídá i server, takže by tlačítko sice svítilo, ale skončilo by chybou.</div>

    <div class="sec-title">Stav v online databázi</div>
    <div class="note" style="margin-top:0">${esc(online)}</div>
    <div class="note"><b>${esc(zobrUlozPopis() || 'Zaškrtnutí se ukládá samo — hned po změně.')}</b></div>
    <div class="note">${zmen.length
      ? esc('Proti výchozímu rozdělení máte v tabulce ' + zmen.length + ' odchylek.')
      : 'V tabulce zatím není žádná odchylka od výchozího rozdělení.'}</div>
    <div class="btns" style="margin-top:8px">
      <button class="primary" onclick="zobrUlozHned()">Uložit teď</button>
      <button class="mini" onclick="zobrPredloha('navrh')">Použít doporučení</button>
      <button class="mini" onclick="zobrPredloha('vychozi')">Vrátit na dnešní stav</button>
    </div>
    <div class="note vysv">Zaškrtnutí se ukládá samo krátce po změně; tlačítko <b>Uložit teď</b> je jen
      pro jistotu, když nechcete čekat. Matice bydlí na serveru, protože obchodník ani vedoucí
      složku <code>_DB</code> nemapují — a proto se zaškrtnutí, které se neuloží, při dalším
      načtení stránky ztratí.</div>

    <div class="btns"><button class="mini" onclick="nastPanel('nahled')">Vyzkoušet v náhledu role…</button></div>

    ${skupiny}`;
}

/* Vysvětlivky pod ikonou „i“ (#923, rozhodnutí J. V. 16. 12. 2026): odstavec
 * s třídou `note vysv` se po vykreslení schová a před něj (nebo do nadpisu
 * oddílu nad ním) přijde tlačítko „i“. Sousední vysvětlivky sdílejí jedno
 * tlačítko. Varování a stavy třídu nemají a zůstávají vidět. Co je rozbalené,
 * si okno pamatuje do zavření stránky (překreslení po změně pole nesbalí). */
const NAST_VYSV = {};
let NAST_HLEDAT = '';   // hledání v levém panelu — jen do zavření stránky, do konfigurace nepatří
function nastVysvPrepni(id) {
  NAST_VYSV[id] = !NAST_VYSV[id];
  const el = document.getElementById('nastaveni-panel'); if (!el) return;
  el.querySelectorAll('.note.vysv').forEach(v => { if (v.getAttribute('data-vysv') === id) v.hidden = !NAST_VYSV[id]; });
  el.querySelectorAll('button.nast-i').forEach(b => { if (b.getAttribute('data-vysv') === id) b.setAttribute('aria-expanded', NAST_VYSV[id] ? 'true' : 'false'); });
}
function nastVysvUprav(el, panel) {
  if (!el || !el.querySelectorAll) return;
  let n = 0, posledni = null, id = '';
  el.querySelectorAll('.note.vysv').forEach(v => {
    if (!(posledni && v.previousElementSibling === posledni)) {
      id = panel + ':' + (n++);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'nast-i'; b.textContent = 'i';
      b.title = 'Vysvětlivka'; b.setAttribute('aria-label', 'Vysvětlivka');
      b.setAttribute('data-vysv', id); b.setAttribute('aria-expanded', NAST_VYSV[id] ? 'true' : 'false');
      b.setAttribute('onclick', "nastVysvPrepni('" + id + "')");
      const pred = v.previousElementSibling;
      const k = pred && pred.classList;
      if (k && (k.contains('sec-title') || k.contains('nast-popis') || k.contains('btns'))) pred.appendChild(b);
      else v.parentNode.insertBefore(b, v);
    }
    v.setAttribute('data-vysv', id); v.hidden = !NAST_VYSV[id];
    posledni = v;
  });
}
/* Jednotný řádek stavu uložení (#923 krok 3, J. V. 21. 12. 2026): u stránek,
 * jejichž obsah se zveřejňuje online jako firemní údaje (Firemní údaje,
 * Podmínky a texty nabídky), stojí dole vždy na stejném místě vedle „Zavřít“
 * — uloženo / neuloženo online a tlačítko „Zveřejnit změny online“. Stav
 * i zveřejnění bere z téhož místa jako dosavadní blok na stránce
 * (onlineFirmaShoda, onlineZverejniFirmu); ostatní stránky řádek nemají. */
const NAST_STAV_FIRMA = ['firma', 'texty'];
function nastStavRadek(akt) {
  if (!akt || NAST_STAV_FIRMA.indexOf(akt.id) < 0) return '';
  if (typeof onlineFirmaShoda !== 'function' || typeof onlineFirmaZverejnitMozne !== 'function') return '';
  const obal = (trida, text, tlacitko) => `<span class="nast-stav ${esc(trida)}">${esc(text)}</span>${tlacitko || ''}`;
  if (!jeAdmin()) return obal('', 'Jen ke čtení — měnit a zveřejňovat smí administrátor.');
  if (!onlineFirmaZverejnitMozne())
    return obal('', 'Uloženo jen v této aplikaci — online zveřejnit teď nejde, ' + onlineFirmaProcNe() + '.');
  const sh = onlineFirmaShoda();
  if (sh.shodne) return obal('ok', '✓ Uloženo online');
  const lze = firmaLzeZverejnit(NAST.firma);
  const kolik = sh.maOnline && sh.rozdily.length ? ' — liší se ' + sh.rozdily.length + ' ' + (sh.rozdily.length === 1 ? 'údaj' : sh.rozdily.length < 5 ? 'údaje' : 'údajů') : '';
  return obal('warn', '⚠ Neuloženo online' + kolik,
    `<button class="primary" onclick="onlineZverejniFirmu()" ${ONLINE_STAV.pracuje || !lze.ok ? 'disabled' : ''}>Zveřejnit změny online</button>`);
}
function nastHledej(v) {
  NAST_HLEDAT = String(v || '');
  renderNastaveni();
  const q = document.getElementById('nastHledat');
  if (q) { q.focus(); try { q.setSelectionRange(q.value.length, q.value.length); } catch (e) { /* starý prohlížeč */ } }
}
function renderNastaveni() {
  const el = document.getElementById('nastaveni-panel'); if (!el) return;
  const akt = nastPanelAktivni();
  const hledat = String(NAST_HLEDAT || '').trim().toLowerCase();
  const sedi = x => !hledat || (String(x.nazev) + ' ' + (x.popis || '') + ' ' + (NAST_DRIVE[x.id] || '')).toLowerCase().indexOf(hledat) >= 0;
  const tab = x => `<button class="${akt.id === x.id ? 'act' : ''}" onclick="nastPanel('${escJs(x.id)}')">${esc(x.nazev)}</button>`;
  const viditelne = nastPanelyViditelne();
  const zalozky = NAST_SKUPINY.map(g => {
    const ps = viditelne.filter(x => x.skupina === g.id && sedi(x));
    return ps.length ? (g.nazev ? `<div class="nast-skupina">${esc(g.nazev)}</div>` : '') + ps.map(tab).join('') : '';
  }).join('');
  const skupina = NAST_SKUPINY.find(g => g.id === akt.skupina);
  const body = akt.telo();
  const komu = jeAdmin() ? '— jen administrátor' : '— vidíte části, které vám přidělil administrátor';

  el.innerHTML = `
    <h2>⚙ Nastavení <span class="note" style="font-weight:400">${esc(komu)}</span>
      <button class="noprint" style="margin-left:auto" onclick="zavriNastaveni()">Zavřít</button></h2>
    <div class="nast-okno">
      <div class="nast-tabs nast-nav noprint">
        <input type="text" id="nastHledat" placeholder="Hledat v nastavení…" aria-label="Hledat v nastavení"
          value="${esc(NAST_HLEDAT)}" oninput="nastHledej(this.value)">
        ${zalozky || '<div class="note">Nic nenalezeno.</div>'}
      </div>
      <div class="body nast-telo">
        <div class="nast-drobek">${esc((skupina && skupina.nazev) || 'Nastavení')}</div>
        <h3 class="nast-nadpis">${esc(akt.nazev)}</h3>
        ${akt.popis ? `<div class="nast-popis">${esc(akt.popis)}</div>` : ''}
        ${body}
        <div class="btns nast-pata" style="margin-top:18px"><button class="primary" onclick="zavriNastaveni()">Zavřít</button>${nastStavRadek(akt)}</div>
      </div>
    </div>`;
  nastVysvUprav(el, akt.id);
}
