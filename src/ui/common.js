/* Autor programu Jaroslav Vendl (2026) */
/* ================= SPOLEČNÝ ZÁKLAD UI =================
 * Stav aplikace: ZAK (zakázka) + reference na data aktivní varianty.
 * Z, C   – zadání a ceník OCK        OCK – {zadani, fixes}
 * PJ, PC – zadání a ceník PROJ       TS  – technická specifikace
 * Reference míří přímo do ZAK.varianty[aktivní].data, takže každá
 * změna přes set() se ukládá rovnou do varianty. */

let ZAK = novaZakazka();
let Z, C, OCK, PJ, PC, TS, KL, KLP, SL, SLP, ZO, ZOP;
/* VÍC ŠACHET (VS #570, E2): stav obrazovky — která šachta varianty je
 * v zadání otevřená (0 = šachta 1 = OCK.zadani), pohled kalkulace
 * ('akt' / 'soucet') a čekající potvrzení mazání šachet (R18). Do dat se
 * neukládá. Logika je v ui/vice_sachet_ui.js; tady stojí jen proto, že
 * syncVarianta() běží už při načtení souboru. */
const VS_UI = { vid: null, akt: 0, pohled: 'akt', potvrdit: null };

/* Kurz EUR je od 2. 9. 2026 JEDEN pro celou zakázku (pokyn J. V.). Edituje se
 * v ceníku OCK (`C.kurzEurKc`); ceník projekce si ho jen zrcadlí, protože
 * dokumenty projekce (nabidka_proj.js) čtou kurz ze svého ceníku. Bez zrcadla
 * by cizojazyčná nabídka počítala projekci jiným kurzem než stavební část —
 * a na dokumentu se kurz neukazuje, takže by si toho nikdo nevšiml. */
function kurzZrcadli(data) {
  if (!data || !data.cenik || !data.proj || !data.proj.cenik) return;
  const zdroj = +data.cenik.kurzEurKc || 0;
  if (zdroj > 0) data.proj.cenik.kurzEurKc = zdroj;
}

function syncVarianta() {
  const v = aktivniVarianta(ZAK);
  ZAK.aktivni = v.id;
  if (!(typeof variantaUzamcena === 'function' && variantaUzamcena(v))) kurzZrcadli(v.data);
  if (!v.data.kryci) v.data.kryci = { hodnoty: {} };
  if (!v.data.kryci.hodnoty) v.data.kryci.hodnoty = {};
  if (!v.data.kryciProj) v.data.kryciProj = { hodnoty: {} };     // krycí list PROJ (KLP-1)
  if (!v.data.kryciProj.hodnoty) v.data.kryciProj.hodnoty = {};
  if (!v.data.sleva) v.data.sleva = slevaDefault();
  /* #134: projekce má vlastní slevu. Variantě uložené dřív se dosadí
   * prázdná – hodnotu ze zrušeného pole „Globální sleva PROJ" převede
   * migrace v zakazka.js, aby se cena nezměnila. */
  if (!v.data.slevaProj) v.data.slevaProj = slevaDefault();
  // #38: obchodní zaokrouhlení. Nová varianta si nastavení nese už z
  // novaVariantaData(); chybí-li pole úplně, jde o zakázku uloženou ještě
  // před #38 – té se cena otevřením v novější verzi měnit nesmí, proto
  // vypnuto, ne výchozí nastavení.
  // Od 4. 8. 2026 má každá část nabídky vlastní nastavení (ZO = výtahová
  // šachta, ZOP = projekční práce). Variantě, která zná jen společné pole,
  // se dosadí dosavadní hodnota do obou – cena se rozdělením nemění.
  if (!v.data.zaokr) v.data.zaokr = zaokrVypnuto();
  zaokrZajisti(v.data);
  OCK = v.data.ock; Z = v.data.ock.zadani; C = v.data.cenik;
  PJ = v.data.proj.zadani; PC = v.data.proj.cenik; TS = v.data.techspec;
  KL = v.data.kryci; KLP = v.data.kryciProj; SL = v.data.sleva; SLP = v.data.slevaProj;
  ZO = v.data.zaokr; ZOP = v.data.zaokrProj;
  /* ZAMČENÁ VARIANTA SE NEDOPLŇUJE (N43, 24. 9. 2026). Trvalé položky
   * ceníku zavedené PO odeslání nabídky do ní nepatří — u zámku bez
   * zmrazeného výsledku by změnily cenu dotisku a server by uložení
   * odmítl (data zamčené nabídky by se změnila). */
  const zamcena = typeof variantaUzamcena === 'function' && variantaUzamcena(v);
  /* VS #570 (E2): Z míří na zadání otevřené šachty varianty (šachta 1 =
   * OCK.zadani jako dosud); bez víc šachet se nic nemění. */
  if (typeof vsSyncZ === 'function') vsSyncZ(v, zamcena);
  // trvalé (katalogové) položky ceníku → do zadání; idempotentní, páruje přes kid
  if (!zamcena) katalogAplikuj(KATALOG, Z);
  // totéž pro PROJ (19. 8. 2026): trvalé položky ceníku PROJ → do zadání PROJ
  if (!zamcena && typeof projKatalogAplikuj === 'function') projKatalogAplikuj(PC, PJ);
  /* K37-N1: názvy řádků skla podle aktuálního typu šachty / zasklení / ceníku. */
  if (!zamcena) skloMigraceAkt(v);
}

/* NÁZEV SKLA SE MĚNÍ I BEZ ZNOVUOTEVŘENÍ (K37-N1, kolo 37, 2. 11. 2026).
 *
 * Řádek skla boků se jmenuje podle typu šachty, zasklení a názvu výrobku
 * v ceníku (skloVolba v engine.js) — a vyřazení (`nepocitat`) i ruční přepisy
 * množství, ceny a názvu se klíčují NÁZVEM. Do 2. 11. 2026 je na nový název
 * přemapovalo jen otevření zakázky (importZakazka → skloMigraceNazvu). Po
 * přepnutí typu šachty se tak vyřazené sklo znovu počítalo (cena vyskočila
 * o stovky tisíc, vytištěná nabídka ji nesla) a po znovuotevření se zase
 * vyřadilo — ověření zámku pak hlásilo „nesouhlasí". Migrace se proto pouští
 * po každé změně zadání nebo ceníku (set) a po každé výměně dat varianty
 * (syncVarianta: přepnutí typu, převzetí verze ceníku, přepočet na dnešní
 * ceník, řada ČR/zahr). Je idempotentní; zamčené varianty se nedotkne. */
function skloMigraceAkt(v, opts) {
  v = v || aktivniVarianta(ZAK);
  if (!v || !v.data || typeof skloMigraceNazvu !== 'function') return 0;
  if (typeof variantaUzamcena === 'function' && variantaUzamcena(v)) return 0;
  return skloMigraceNazvu(v.data, opts);
}
syncVarianta();

/* ---------- nastavení aplikace (ozubené kolo, jen admin) ---------- */
const NAST = {
  jeAdmin: true,               // dnes je vše admin; přepínač role je v Nastavení
  /* `tabViditelnost` je od 20. 8. 2026 MRTVÉ POLE. Býval to druhý, globální
   * vypínač záložek v Nastavení → Obecné: platil všem včetně administrátora,
   * žil jen v paměti prohlížeče a dělal totéž co matice zobrazení — jen hůř.
   * Pole zůstává kvůli uloženým konfiguracím (nic se nemaže bez dotazu),
   * ale `tabViditelny()` ho už nečte. */
  tabViditelnost: { kalk: true, detail: true, spec: true, specdata: true, kryci: true, proj: true, detailproj: true, kryciproj: true, cenik: true, cenikproj: true, zakazka: true, schvalovani: true },
  zobrazitNaklady: true,       // sloupce Náklad/Přirážka v tabulce kalkulace (jen admin)
  kpiViditelne: { naklad: false, hrubyZisk: false, sleva: false, marze: false }, // KPI v hlavičce viditelné i běžnému uživateli
  panel: 'prehled',            // aktivní stránka Nastavení (id z NAST_PANELY)
  /* Matice „co která role vidí" (#136). Seznam prvků i pravidla jsou v
   * src/zobrazeni.js; tady leží jen zvolené hodnoty. Výchozí matice se rovná
   * dnešnímu chování, takže dokud ji administrátor neotevře, nikdo nepozná,
   * že přibyla. Platí pro celou firmu, proto se zveřejňuje na server
   * (/api/zobrazeni) stejnou cestou jako firemní údaje. */
  zobrazeni: typeof zobrazeniVychozi === 'function' ? zobrazeniVychozi() : {},
  /* Kterou rolí se administrátor právě dívá, když si vypnul pohled
   * administrátora. Prázdno = Obchodník. Běžného uživatele se to netýká –
   * jeho role chodí ze serveru a předstírat cizí nejde. */
  nahledRole: '',
  /* Náhled KONKRÉTNÍHO uživatele (20. 8. 2026). Náhled role výše říká „co
   * uvidí nějaký obchodník"; tohle říká „co uvidí Petr Novák". Drží
   * { email, jmeno, role }; null = dívám se svýma očima. Přepíná se v pravém
   * horním rohu klikem na jméno a v Nastavení → Zobrazení. Náhled je vždy
   * JEN KE ČTENÍ (zamek_ui.js) a po odhlášení i po obnovení stránky se ruší:
   * nikdo se nesmí omylem dívat cizíma očima a myslet si, že jsou jeho. */
  /* Firemní standard OCK (#163, 21. 8. 2026). Výchozí znění je v
   * standard_ock.js; zveřejňuje se na server jako ceník a matice zobrazení.
   * Kontrola je ve výchozím stavu VYPNUTÁ. */
  standard: (typeof STANDARD_VYCHOZI !== 'undefined')
    ? JSON.parse(JSON.stringify(STANDARD_VYCHOZI)) : {},
  nahledUzivatel: null,
  nahledMenu: false,           // rozbalená nabídka náhledu pod jménem v liště
  jazyk: 'cz',                 // jazyk dokumentů: cz | en | de | fr (N1 – jazykové mutace)

  // --- Firemní údaje pro dokumenty (SET-3; jen admin) – viz firma.js ---
  firma: firmaDefault(),

  // --- Uživatelé (příprava účtů; zatím jen náhled, bez přihlášení – viz SET-1) ---
  /* Tři role (zjednodušení 2. 8. 2026, příprava na online #24). Starší data
   * se čtyřmi rolemi převádí roleMigruj/stropyMigruj ve sleva.js. */
  role: ['Obchodník', 'Vedoucí', 'Administrátor'],
  uzivatele: [
    { jmeno: 'Vzorový obchodník', email: 'obchodnik@priklad.cz', role: 'Obchodník', aktivni: true },
  ],

  // --- Slevy (návrh schémat + stropy dle role + schvalování) ---
  // UKÁZKOVÉ HODNOTY. Skutečná sleva­vá politika – kolik smí která role dát
  // bez schválení a pod jakou marži se nesmí jít – je obchodní tajemství a
  // patří do verzovaného `_program.json` ve složce `_DB`, kde je u každé
  // změny vidět kdo, kdy a proč. Odtud se načte při spuštění a tyhle
  // hodnoty přepíše. Čísla níž jsou schválně kulatá, aby si je nikdo
  // nespletl se skutečnými.
  slevy: {  // STROPY VYNULOVÁNY pro GitHub (pripravit_github.py). minMarze a maxGlobalni
            // NENULOVAT: jsou to ukázková kulatá čísla a marze.js (MARZE_MIN_VYCHOZI) i
            // test_kontroly.js je zrcadlí – nula by rozešla dvě „minima" (CI 7. 9. 2026).
    ukazkove: true,            // #40 – vymyšlené hodnoty; zhasne načtením _program.json
    minMarze: 0.10,            // pojistka: sleva nesmí stlačit marži pod tuto hranici
    /* Maximum globální slevy (zadání 2. 8. 2026: „nastav maximální globální
     * slevu na 30 %"). Hlídá pole „Globální sleva PROJ" – sleva ZAK-10 má
     * vlastní stropy dle role výše. Zákonná třicítka to není, proto je
     * editovatelná v Nastavení → Slevy; záloha v kontroly.js se s ní musí
     * shodovat (hlídá test_kontroly.js). */
    maxGlobalni: 0.30,
    stropy: {                  // max sleva bez schválení dle role (podíl z ceny bez DPH)
      'Obchodník': 0, 'Vedoucí': 0, 'Administrátor': 0,
    },
    schemata: [
      { nazev: 'Standardní obchodní sleva', typ: 'percentage', popis: 'Běžná vyjednávací sleva na cenu bez DPH.' },
      { nazev: 'Množstevní / více šachet', typ: 'percentage', popis: 'Při více kusech OCK v jedné zakázce.' },
      { nazev: 'Partnerská / opakovaný zákazník', typ: 'percentage', popis: 'Stálý partner, rámcová spolupráce.' },
      { nazev: 'Akční (časově omezená)', typ: 'percentage', popis: 'Kampaň, konec kvartálu apod.' },
      { nazev: 'Mimořádná sleva', typ: 'percentage', popis: 'Nad rámec stropu role → vyžaduje schválení nadřízeným.' },
    ],
  },
};

/* Otisk výchozí podoby nastavení, pořízený dřív, než ho stihne cokoli
 * přepsat (import konfigurace, _DB/_nastaveni.json, matice ze serveru).
 * Slouží jako vzor pro konfigDorovnejNast(): když přijde nastavení uložené
 * starší verzí, dorovnají se z něj přepínače, které tehdy ještě nebyly.
 * Bez něj by se s každou novou záložkou opakovalo hlášení z 5. 8. 2026
 * („nevidím záložku schvalování slev") – stará konfigurace klíč nenesla,
 * a protože se nastavení nahrazuje celé, prostě zmizel. */
const NAST_VYCHOZI = JSON.parse(JSON.stringify({
  tabViditelnost: NAST.tabViditelnost,
  kpiViditelne: NAST.kpiViditelne,
  zobrazeni: NAST.zobrazeni,
}));

function jeAdmin() { return !!NAST.jeAdmin; }
/* Smí si přihlášený zapnout pohled administrátora? Pravidlo je v
 * `src/prava.js` a má vlastní testy; tady se jen dohledá, kdo je
 * přihlášený. Guardy `typeof` jsou kvůli pořadí sestavení — render()
 * může proběhnout dřív, než se online vrstva ohlásí. */
function smiPohledAdmina() {
  const ja = (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV) ? ONLINE_STAV.ja : null;
  return typeof pravaSmiAdmin === 'function' ? pravaSmiAdmin(ja) : true;
}
/* ---------- kdo se dívá a co smí vidět (#136) ----------
 * Do 5. 8. 2026 mělo rozhraní jediné dělítko: `jeAdmin()`. Buď administrátor
 * a vidí vše, nebo běžný uživatel a nevidí ceníky, náklady ani Nastavení.
 * Role „Vedoucí" přitom existovala — jen v rozhraní neznamenala nic.
 *
 * Teď se každý skrytý prvek ptá `smiZobrazit('klic')` a odpověď skládá
 * `zobrazeniSmi()` ze src/zobrazeni.js z matice v NAST.zobrazeni. Výchozí
 * matice odpovídá dosavadnímu chování do posledního prvku, takže se změnou
 * samotnou nikomu nic nepřibylo ani neubylo.
 *
 * Skutečnou hranici drží dál server: zveřejnit ceník, spravovat účty nebo
 * pořídit otisk databáze smí podle netlify/functions/* jen administrátor
 * a upravený prohlížeč s tím nic nesvede. Tohle je vrstva pohodlí — co má
 * kdo na obrazovce, ne co smí provést. */
/* ---------- náhled pohledem konkrétního uživatele (20. 8. 2026) ---------- */

function nahledAktivni() { return !!(NAST.nahledUzivatel && NAST.nahledUzivatel.email); }
/* Jakýkoli náhled — účtu i role (P13 / K16-N77, 25. 9. 2026). Rolový náhled
 * zápis dál neblokuje (administrátor v něm ladí), ale AUTOMATICKÉ ukládání
 * v něm stojí: během náhledu „Obchodník" autosave uložil zakázku pod
 * administrátorem, aniž by o tom kdo věděl. */
function nahledJakykoli() { return nahledAktivni() || !!NAST.nahledRole; }

/* Zapnutí: role vybraného účtu se stane rolí rozhraní. Pohled administrátora
 * se zhasne (`NAST.jeAdmin = false`), jinak by matice vůbec nezačala platit —
 * stejná mechanika jako u náhledu role, jen s konkrétním člověkem. */
function nahledZapni(email) {
  if (typeof smiPohledAdmina === 'function' && !smiPohledAdmina()) return;
  const u = ((typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.uzivatele) || [])
    .find(x => x.email === email);
  if (!u) return;
  NAST.nahledUzivatel = { email: u.email, jmeno: u.jmeno || u.email, role: u.role || 'Obchodník' };
  NAST.nahledRole = NAST.nahledUzivatel.role;
  NAST.jeAdmin = false;
  NAST.nahledMenu = false;
  render();
}

function nahledVypni() {
  NAST.nahledUzivatel = null;
  NAST.nahledRole = '';
  NAST.jeAdmin = true;
  NAST.nahledMenu = false;
  render();
}

/* Zápis se v náhledu neprovede. Vrací true = „zastaveno", takže volající
 * funkce se vrátí bez změny. Stejný tvar jako zamekStop() v zamek.js. */
function nahledStop(popis) {
  if (!nahledAktivni()) return false;   // rolový náhled zápis neblokuje (chová se jako dosud)
  const kdo = NAST.nahledUzivatel.jmeno || NAST.nahledUzivatel.email;
  hlaska('Prohlížíte aplikaci jako ' + kdo + ' — v náhledu se nic nezapisuje.\n\n'
    + (popis ? 'Akce: ' + popis + '\n\n' : '')
    + 'Náhled ukončíte kliknutím na jméno vpravo nahoře; pak se změna zapíše pod vaším jménem.');
  return true;
}

/* Červený pruh TESTOVACÍHO webu (20. 8. 2026).
 *
 * Testovací kalkulačka běží na vlastní Netlify site, a má tedy i vlastní
 * databázi (Blobs jsou per-site) — data se s ostrým provozem nepotkají.
 * Zbývá jediné riziko: dvě stejně vypadající kalkulačky vedle sebe svádějí
 * k tomu udělat nabídku v testu a poslat ji zákazníkovi. Pruh je proto
 * NEPŘEHLÉDNUTELNÝ a je na každé záložce. Ostrý web nemá nic navíc:
 * bez proměnné PROSTREDI=test se nekreslí. */
function renderProstrediLista() {
  const el = document.getElementById('prostrediLista');
  if (!el) return;
  const t = (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV) ? ONLINE_STAV : {};
  /* Jméno prostředí i do TITULKU KARTY prohlížeče (21. 8. 2026). Pruh je
   * vidět, jen když je aplikace na obrazovce; v přepínači oken a v seznamu
   * karet se ostrá a testovací kalkulačka bez tohohle nerozeznají. */
  if (typeof document !== 'undefined') {
    const zaklad = 'Kalkulátor OCK + PROJ';
    document.title = (t.prostredi === 'test') ? ('[TEST] ' + zaklad) : zaklad;
    /* CELÉ TÉMA, NE JEN PRUH (16. 9. 2026, zadání J. V.). Pruh se odroluje;
     * barva zůstane. Třída přepíná CSS proměnné v app_template.html —
     * rozložení ani chování se nemění, aby se v testu zkoušelo totéž, co
     * pak pojede ostře. */
    if (document.body) document.body.classList.toggle('prostredi-test', t.prostredi === 'test');
    /* ČERVENÝ FAVICON NA TESTU (16. 9. 2026, zadání J. V.: „ať je i v liště
     * zřejmé, že jde o test"). Pruh i barvy jsou vidět až po přepnutí do
     * okna; v liště záložek a v přepínači oken rozhoduje ikona. Oba obrázky
     * jsou zapečené v `<link>`u, mění se jen `href` — sestavení je jedno pro
     * oba weby, takže vybírat při buildu by znamenalo dvě různá sestavení. */
    const fav = document.getElementById('favikona');
    if (fav) {
      const kam = (t.prostredi === 'test') ? fav.dataset.test : fav.dataset.ostra;
      if (kam && fav.getAttribute('href') !== kam) fav.setAttribute('href', kam);
    }
    const favA = document.getElementById('favikonaApple');
    if (favA && fav) {
      const kam = (t.prostredi === 'test') ? fav.dataset.test : fav.dataset.ostra;
      if (kam && favA.getAttribute('href') !== kam) favA.setAttribute('href', kam);
    }
  }
  if (t.prostredi !== 'test') { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="prostredi-pruh">🧪
    <span><b>TESTOVACÍ PROSTŘEDÍ</b> — vlastní databáze, ostrých dat se nedotkne.
      ${esc(t.prostrediPopis || 'Nabídky odsud neposílejte zákazníkům.')}</span></div>`;
}

/* Oranžový pruh přes celou šířku — je vidět na každé záložce, takže se nedá
 * zapomenout, že se člověk dívá cizíma očima. */
function renderNahledLista() {
  const el = document.getElementById('nahledLista');
  if (!el) return;
  const rolovy = !nahledAktivni() && !NAST.jeAdmin
    && typeof smiPohledAdmina === 'function' && smiPohledAdmina();
  if (!nahledAktivni() && !rolovy) { el.innerHTML = ''; return; }
  /* Od 20. 8. 2026 pokrývá pruh OBA náhledy — konkrétního uživatele
   * i obecnou roli. Do té doby měl náhled role vlastní tlačítko v horní
   * liště („← Ukončit náhled uživatele"), takže při náhledu uživatele
   * svítily dvě cesty ven vedle sebe. Tlačítko je pryč, pruh zůstal. */
  const kdoHtml = nahledAktivni()
    ? `<b>Náhled: ${esc(NAST.nahledUzivatel.jmeno || NAST.nahledUzivatel.email)}</b>`
      + ` (${esc(NAST.nahledUzivatel.role)}) — vidíte přesně to, co on.`
    : `<b>Náhled role: ${esc(NAST.nahledRole || 'Obchodník')}</b> — vidíte to, co uvidí tahle role.`;
  el.innerHTML = `<div class="nahled-pruh">
    <span style="display:inline-flex;color:#92400e">${typeof IKONA_OKO === 'string' ? IKONA_OKO : '·'}</span>
    <span>${kdoHtml} Zápis je vypnutý.</span>
    <button class="mini" style="margin-left:auto" onclick="nahledVypni()">Ukončit náhled</button></div>`;
}

function zobrazeniRole() {
  const ja = (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV) ? ONLINE_STAV.ja : null;
  /* Náhled cizí role smí zapnout jen ten, kdo má nárok na pohled
   * administrátora (přihlášený admin nebo offline záložní soubor).
   * Obchodníkovi se role bere ze serveru — vlastní přepínač by byl k ničemu,
   * protože přidat si práva by stejně nešlo, a jen by ho mátl. */
  if (typeof smiPohledAdmina === 'function' && smiPohledAdmina())
    return NAST.jeAdmin ? 'Administrátor' : (NAST.nahledRole || 'Obchodník');
  return (ja && ja.role) ? ja.role : 'Obchodník';
}
/* Od #539 (27. 10. 2026) se ptá `zobrazeniVidi`: administrátor se řídí svým
 * sloupcem matice (prvky nutné k návratu vidí vždy). Je to jen obrazovka —
 * práva drží server přes `zobrazeniSmi`, kde administrátor smí vždy. */
function smiZobrazit(klic) {
  if (typeof zobrazeniVidi !== 'function') return true;   // pojistka při sestavení
  return zobrazeniVidi(zobrazeniRole(), klic, NAST.zobrazeni);
}
/* Některá místa skrývají celý blok až tehdy, když je skrytý každý jeho kus —
 * třeba řádek tlačítek ceníku nemá smysl kreslit prázdný. */
function smiZobrazitVse(klice) { return klice.every(k => smiZobrazit(k)); }

/* ---------- režimy sekcí kalkulace: zobrazit / skrýt / srolovat ----------
 * (zadání 19. 8. 2026 večer) Administrátor u každé sekce kalkulace OCK i
 * PROJ malým selectem v nadpisu volí, jak sekci uvidí obchodník a vedoucí.
 * Volba žije v matici zobrazení (NAST.zobrazeni.sekce, model zobrazeni.js),
 * ukládá se na server (/api/zobrazeni) hned při změně — platí pro všechny
 * a přežije obnovení stránky. Administrátor vidí vždy vše. */

/* Režim sekce tak, jak se má PRÁVĚ TEĎ vykreslit přihlášenému uživateli.
 *
 * Změna 20. 8. 2026 (zadání J. V. „když nastavím srolování sekce, sroluj ji
 * i u mě"): srolování platí pro VŠECHNY včetně administrátora — jinak admin
 * nevidí, co vlastně nastavil, a musel by se přihlašovat za obchodníka.
 * Skrytí zůstává výjimkou: administrátorovi se skrytá sekce dál kreslí,
 * protože v jejím nadpisu je jediný ovládací prvek, kterým jde skrytí
 * vrátit — kdyby zmizela, nešlo by ji už nikdy zobrazit. Že je skrytá
 * ostatním, mu říká štítek vedle selectu (sekceRezimSelect). */
function sekceRezim(oblast, sekceKey) {
  if (typeof zobrazeniSekceVolba !== 'function') return 'zobrazit';
  const v = zobrazeniSekceVolba(NAST.zobrazeni, oblast + '.' + sekceKey);
  if (v === 'skryt' && jeAdmin()) return 'zobrazit';      // admin o ovládání nepřijde
  return v;
}

/* Rozbalení srolované sekce je stav TÉTO obrazovky, ne nastavení — proto
 * obyčejný objekt v paměti, žádné úložiště. */
const SEKCE_ROZBALENO = {};
function sekceRozbal(klic) { SEKCE_ROZBALENO[klic] = !SEKCE_ROZBALENO[klic]; render(); }
function sekceSbalena(oblast, sekceKey) {
  return sekceRezim(oblast, sekceKey) === 'srolovat' && !SEKCE_ROZBALENO[oblast + '.' + sekceKey];
}

/* Odeslání matice zobrazení na server. Sdílí ji volba režimu sekce
 * i sloupec Výchozí (20. 8. 2026) — obojí je jedno zaškrtnutí, ne celá
 * matice, takže se ukládá hned a bez potvrzovacího okna. */
function zobrazeniMaticiUloz(coSeNepovedlo) {
  if (typeof onlineZobrazeniPost === 'function' && typeof jeAdminOnline === 'function' && jeAdminOnline()) {
    /* B168: přes onlineZobrazeniPost — server chce heslo správce. Zrušený
     * dialog skončí hláškou níž, ne tichým neuložením. */
    onlineZobrazeniPost()
      .then(() => { if (typeof onlineNactiZobrazeni === 'function') onlineNactiZobrazeni(); })
      .catch(e => { if (typeof onlineZprava === 'function') {
        onlineZprava(coSeNepovedlo + ' se nepodařilo uložit na server: ' + e.message, 'varovani'); render();
      } });
  } else if (typeof onlineZprava === 'function') {
    onlineZprava(coSeNepovedlo + ' platí jen do obnovení stránky – na server ji uloží až přihlášený administrátor.', 'varovani');
  }
}

function sekceRezimSet(klic, volba) {
  if (!jeAdmin() || typeof zobrazeniSekceNastav !== 'function') return;
  if (!NAST.zobrazeni) NAST.zobrazeni = (typeof zobrazeniVychozi === 'function') ? zobrazeniVychozi() : {};
  zobrazeniSekceNastav(NAST.zobrazeni, klic, volba);
  /* Rozbalení je stav obrazovky: po přepnutí na „srolovat" se sekce má
   * opravdu srolovat i tomu, kdo ji měl před chvílí ručně rozbalenou. */
  delete SEKCE_ROZBALENO[klic];
  zobrazeniMaticiUloz('Volbu zobrazení sekce');
  render();
}

/* ---------- sloupec „Výchozí“ u položek kalkulace (20. 8. 2026) ----------
 * Zaškrtnutí neplatí pro otevřenou zakázku, ale pro VŠECHNY NOVÉ: ukládá se
 * do matice zobrazení (klíč `vychozi`, model v zobrazeni.js) a nová zakázka
 * si ho vyzvedne v zobrazeniVychoziAplikuj(). Do 20. 8. 2026 sloupec zapisoval
 * do zadání otevřené zakázky, kde ho nikdo nečetl — proto „nefungoval". */
function vychoziPolozkaSet(klic, hodnota, zaklad) {
  if (!jeAdmin() || typeof zobrazeniPolozkaVychoziNastav !== 'function') return;
  if (!NAST.zobrazeni) NAST.zobrazeni = (typeof zobrazeniVychozi === 'function') ? zobrazeniVychozi() : {};
  zobrazeniPolozkaVychoziNastav(NAST.zobrazeni, klic, hodnota, zaklad);
  zobrazeniMaticiUloz('Výchozí zaškrtnutí položky');
  render();
}

/* Zaškrtávátko do sloupce Výchozí. `zaklad` = tvrdá výchozí hodnota z kódu
 * (DEFAULT_ZADANI / DEFAULT_ZADANI_PROJ) — proti ní se měří odchylka. */
function vychoziPolozkaChk(klic, zaklad, popis) {
  if (typeof zobrazeniPolozkaVychozi !== 'function') return '';
  const v = zobrazeniPolozkaVychozi(NAST.zobrazeni, klic, zaklad);
  const zmeneno = !!v !== !!zaklad;
  /* Do 20. 8. 2026 měla přenastavená položka tmavší zaškrtávátko
   * (accent-color). Vypadalo to jako porucha vykreslování, ne jako
   * informace — zaškrtávátka v jednom sloupci mají být stejná.
   * Že je hodnota přenastavená proti kódu, se dozvíte z nápovědy. */
  return `<input type="checkbox" class="noprint" ${v ? 'checked' : ''}
    onchange="vychoziPolozkaSet('${escJs(klic)}', this.checked, ${zaklad ? 'true' : 'false'})"
    title="${esc(popis || 'výchozí stav v NOVÉ zakázce (platí pro všechny)')}${zmeneno ? ' — přenastaveno oproti výchozímu stavu aplikace' : ''}">`;
}

/* Malý select do pravé části nadpisu sekce (kreslí se JEN administrátorovi). */
function sekceRezimSelect(oblast, sekceKey) {
  if (!jeAdmin() || typeof zobrazeniSekceVolba !== 'function') return '';
  const klic = oblast + '.' + sekceKey;
  const v = zobrazeniSekceVolba(NAST.zobrazeni, klic);
  const opt = (val, text) => `<option value="${val}" ${v === val ? 'selected' : ''}>${esc(text)}</option>`;
  /* 20. 8. 2026: srolovaná sekce se roluje i administrátorovi, takže vedle
   * selectu potřebuje i tlačítko rozbalení; u skryté sekce (kterou admin
   * jediný pořád vidí) svítí štítek, aby si nemyslel, že ji vidí i ostatní. */
  const doplnek = v === 'srolovat' ? ' ' + sekceRozbalBtn(oblast, sekceKey)
    : (v === 'skryt' ? ` <span class="pill mut" title="obchodník ani vedoucí tuhle sekci nevidí; počítá se dál">skrytá ostatním</span>` : '');
  return `<select class="mini noprint sekce-rezim" onchange="sekceRezimSet('${escJs(klic)}', this.value)"
      title="jak tuhle sekci uvidí obchodník a vedoucí (skrytou sekci vidí dál jen administrátor)">
      ${opt('zobrazit', 'zobrazit')}${opt('skryt', 'skrýt')}${opt('srolovat', 'srolovat')}</select>${doplnek}`;
}

/* Tlačítko rozbalení pro obchodníka/vedoucího u srolované sekce. */
function sekceRozbalBtn(oblast, sekceKey) {
  const klic = oblast + '.' + sekceKey;
  const sbaleno = !SEKCE_ROZBALENO[klic];
  return `<button class="mini noprint" onclick="sekceRozbal('${escJs(klic)}')"
      title="${sbaleno ? 'rozbalit sekci' : 'srolovat sekci'}">${sbaleno ? '▸ rozbalit' : '▾ srolovat'}</button>`;
}

/* aktivní jazyk dokumentů a zkratka pro překlad (viz preklad.js) */
function jazyk() { return NAST.jazyk || 'cz'; }
function jazykSet(k) { NAST.jazyk = JAZYK_IDX[k] === undefined && k !== 'cz' ? 'cz' : k;
  if (typeof nastdbZmeneno === 'function') nastdbZmeneno(); render(); }
function T(cz) { return tr(cz, jazyk()); }

/* Jazyk TISKU dokumentů (#143). Nastavení → jazyk dokumentů platí pro celou
 * aplikaci; tady jde o jednorázovou volbu „tuhle nabídku vytiskni anglicky"
 * přímo u tlačítka, bez cesty do Nastavení a zpět. Prázdná hodnota = řídí se
 * Nastavením (výchozí stav). Volba je jen pro relaci – neukládá se, aby po
 * jedné německé nabídce neodcházely německy i všechny další. */
let TISK_JAZYK = '';
function tiskJazyk() { return TISK_JAZYK || jazyk(); }
function tiskJazykNastav(v) {
  TISK_JAZYK = (v && (v === 'cz' || JAZYK_IDX[v] !== undefined)) ? v : '';
}
/* JT (J. V. 22. 11. 2026): u nabídky OCK jdou Jazyk tisku a jazyk náhledu
 * technické specifikace („Jazyk dokumentu: CZ / EN / DE / FR") SPOLU, ať se
 * nerozcházejí. Volba Jazyka tisku u tlačítek nabídky OCK přepne i náhled
 * specifikace (jazykSet = totéž, co tlačítko v hlavičce); opačný směr dělá
 * tsJazykPrepni v techspec_ui.js. „dle Nastavení" nic nepřepíná — tisk se už
 * řídí jazykem dokumentu. Uložení se nemění: Jazyk tisku jen pro relaci,
 * jazyk dokumentu v Nastavení jako dosud. PROJ a SoD volají tiskJazykVyber()
 * bez parametru a chovají se jako dřív. */
function tiskJazykNastavOck(v) {
  tiskJazykNastav(v);
  if (TISK_JAZYK && TISK_JAZYK !== jazyk()) jazykSet(TISK_JAZYK);
}
function tiskJazykVyber(ock) {
  const moznosti = [['', 'dle Nastavení (' + jazyk().toUpperCase() + ')'],
    ['cz', 'česky'], ['en', 'anglicky'], ['de', 'německy'], ['fr', 'francouzsky']];
  return '<label class="note" style="margin-left:8px">Jazyk tisku:&nbsp;<select class="cteni-ok tiskJazyk" '
    + 'onchange="' + (ock === 'ock' ? 'tiskJazykNastavOck' : 'tiskJazykNastav') + '(this.value)" title="Jazyk tohoto výtisku – pevný text dodá jazyková mutace šablony, hodnoty přeloží aplikace'
    + (ock === 'ock' ? '; přepne i jazyk náhledu technické specifikace' : '') + '">'
    + moznosti.map(([v, t]) => '<option value="' + v + '"' + (v === TISK_JAZYK ? ' selected' : '')
      + '>' + t + '</option>').join('')
    + '</select></label>';
}
function kpiVidSet(k, v) { if (!NAST.kpiViditelne) NAST.kpiViditelne = {}; NAST.kpiViditelne[k] = !!v;
  if (typeof nastdbZmeneno === 'function') nastdbZmeneno(); render(); }

/* Úložiště nahraných šablon dokumentů (SET-6). Relace; { typ: {nazev, data:ArrayBuffer} }.
 * Generátor (nabídka, budoucí SoD) je bere odtud místo výběru souboru pokaždé.
 * Od #139 (13. 8. 2026) je to NOUZOVÁ cesta — přednost mají centrální šablony
 * ze serveru (viz sablonaProTisk níž). */
const SABLONY = {};

/* ---------- odkud vzít šablonu pro tisk (#139, 13. 8. 2026) ----------
 *
 * Jediné místo, které rozhoduje, ze které šablony se generuje Word. Pravidla:
 *
 *  1) Běží-li aplikace online a uživatel je přihlášen, bere se PLATNÁ šablona
 *     ze serveru (v jazyce dokumentů, když má server mutaci; jinak česká
 *     s upozorněním). Obchodník tak NIKDY netiskne ze staré verze.
 *  2) Když serverová šablona není nebo se nedá stáhnout, rozhoduje režim:
 *     PŘÍSNÝ (výchozí) — dokument nevznikne, stejně jako nevznikne bez
 *     platného ceníku. MĚKKÝ — povolí se místní soubor, ale tisk dostane
 *     do zámku varianty razítko „místní šablona", aby nešel zapřít.
 *  3) Nad file:// (jednosouborová kopie bez serveru) platí dosavadní chování:
 *     místní šablona z Nastavení, nebo výběr souboru.
 *
 * Vrací Promise: objekt { data, nazev, zdroj:'server', verze, otisk, typ,
 * mutaceChybi } — nebo null („pokračuj místní cestou"; jen mimo přísný
 * režim) — nebo odmítnutí s českou větou, kterou jde rovnou ukázat. */
/* ZASTARALÁ JAZYKOVÁ MUTACE (#334, nález K10-N36 z 10. kola, 24. 9. 2026).
 * Mutace EN/DE/FR je přeložený soubor nahraný k české šabloně (od C7 #615 se z češtiny nevyrábí) a zveřejní
 * zvlášť. Když se pak zveřejní novější česká šablona, mutace zůstane stará
 * — v ostré to byla v8 proti české v10: 31 řádků česky a chybějící řádek
 * soklu. Aplikace to nepoznala, protože mutace „existovala".
 * Od 24. 9. 2026 (#348) nese mutace otisk české šablony, ze které vznikla
 * (`zdrojOtisk`): zastaralá je, když ten otisk nepatří platné české šabloně.
 * Starší mutace bez otisku se posuzují postaru — zveřejněná DŘÍV než platná
 * česká šablona = zastaralá. Chybí-li čas zveřejnění, nerozhoduje se. */
function sablonaMutaceZastarala(meta, metaJ) {
  if (!meta || !metaJ) return false;
  if (metaJ.zdrojOtisk) return metaJ.zdrojOtisk !== meta.otisk;
  const a = Date.parse(meta.kdy || ''), b = Date.parse(metaJ.kdy || '');
  return isFinite(a) && isFinite(b) && b < a;
}
function sablonyOnlineAktivni() {
  return typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.bezi && !!ONLINE_STAV.ja;
}
/* Čeština v jazykové verzi šablony před tiskem (C7, K48-N1): výsledek
 * sablonaCestinaKontrola (podil, zabrana u smluv, varovani u ostatních),
 * nebo null (česky / nejde přečíst). Volá sablonaProTisk i místní cesta. */
async function sablonaCestinaTisku(typ, L, data) {
  if (!L || L === 'cz' || !data || typeof sablonaCestinaKontrola !== 'function' || typeof docxTextSablony !== 'function') return null;
  try { return sablonaCestinaKontrola(typ + '_' + L, await docxTextSablony(data.slice(0))); } catch (e) { return null; }
}
function sablonaProTisk(typ, lang) {
  if (!sablonyOnlineAktivni()) return Promise.resolve(null);
  const L = lang || 'cz';
  const rezim = (typeof onlineSablonyRezim === 'function') ? onlineSablonyRezim() : 'prisny';
  const typJazyk = L !== 'cz' ? typ + '_' + L : null;
  const metaJ = typJazyk && onlineSablonaMeta(typJazyk);
  const meta = onlineSablonaMeta(typ);
  const popis = (typeof dokumentPopis === 'function' && dokumentPopis(typ)) || typ;

  if (metaJ && meta && sablonaMutaceZastarala(meta, metaJ)) {
    const jazyk = { en: 'Anglická', de: 'Německá', fr: 'Francouzská' }[L] || L.toUpperCase();
    const zprava = jazyk + ' mutace šablony „' + popis + '" (verze ' + metaJ.verze + ') je starší než platná '
      + 'česká šablona (verze ' + meta.verze + ') — dokument by vyšel ze starého znění, zčásti česky. '
      + 'Administrátor k ní nahraje nový překlad: Nastavení → Šablony dokumentů → ' + L.toUpperCase() + ' → Nahrát přeložený soubor.';
    /* Přísný režim zastaví (tiskla by se neaktuální smluvní nabídka);
     * měkký tiskne dál, ale hlášku dostane volající v `mutaceZastarala`. */
    if (rezim === 'prisny') return Promise.reject(new Error(zprava));
    return onlineSablonaStahni(typJazyk)
      .then(async v => ({ data: v.data, nazev: v.nazev, zdroj: 'server', verze: v.verze, otisk: v.otisk,
                    typ: typJazyk, mutaceChybi: false, mutaceZastarala: zprava,
                    cestina: await sablonaCestinaTisku(typ, L, v.data) }))
      .catch(() => null);
  }
  if (metaJ || meta) {
    const vybrany = metaJ ? typJazyk : typ;
    return onlineSablonaStahni(vybrany)
      .then(async v => ({ data: v.data, nazev: v.nazev, zdroj: 'server', verze: v.verze,
                    otisk: v.otisk, typ: vybrany, mutaceChybi: !!(typJazyk && !metaJ),
                    cestina: metaJ ? await sablonaCestinaTisku(typ, L, v.data) : null }))
      .catch(err => {
        if (rezim === 'prisny')
          throw new Error('Šablonu „' + popis + '" se nepodařilo stáhnout ze serveru ('
            + err.message + '). V přísném režimu se dokument z místních souborů negeneruje – '
            + 'zkuste to za chvíli znovu, nebo ať administrátor přepne šablony do měkkého režimu '
            + '(Nastavení → Šablony dokumentů).');
        return null;
      });
  }
  if (rezim === 'prisny')
    return Promise.reject(new Error('Na serveru zatím není zveřejněná šablona „' + popis + '". '
      + 'V přísném režimu se dokument z místních souborů negeneruje – šablonu zveřejní '
      + 'administrátor v Nastavení → Šablony dokumentů.'));
  return Promise.resolve(null);
}
/* je záložka viditelná? (skryté ceníky/detaily pro běžného uživatele) */
/* Detail výpočtu PROJ (17. 8. 2026) se řídí TÝMŽ právem jako detail OCK —
 * oba rozepisují nákladové sazby a rozdávat je zvlášť by jen mátlo. */
/* Každá záložka má od 20. 8. 2026 svůj klíč v matici zobrazení (nález J. V.:
 * „nastavení → zobrazení nereflektuje aktuální stav aplikace"). Do té doby
 * měly klíč jen čtyři a zbytek se dal zhasnout výhradně přepínačem
 * v Nastavení → Obecné — jenže ten platil VŠEM VČETNĚ ADMINISTRÁTORA a byl
 * jen v paměti prohlížeče. Tenhle druhý mechanismus je proto pryč
 * (viz `NAST.tabViditelnost`); rozhoduje výhradně matice, která se
 * zveřejňuje na server a jde nastavit po rolích.
 * `kalk` klíč nemá schválně: je domovská a náhrada za každou skrytou. */
const TAB_ZOBRAZENI_KLIC = {
  cenik: 'tab.cenik', cenikproj: 'tab.cenikproj', detail: 'tab.detail',
  detailproj: 'tab.detailproj', specdata: 'tab.specdata', spec: 'tab.spec',
  kryci: 'tab.kryci', proj: 'tab.proj', kryciproj: 'tab.kryciproj',
  zakazka: 'tab.zakazka', zakaznici: 'tab.zakaznici', schvalovani: 'tab.schvalovani',
};
function tabViditelny(t) {
  const k = TAB_ZOBRAZENI_KLIC[t];
  if (k && !smiZobrazit(k)) return false;
  return true;
}

/* #14 krok 3: pravidla formátů bydlí ve format.js — tady jen krátká jména.
 *
 * VYNULOVANÁ STRANA (P6 / K19-N114, 13. 10. 2026): při kreslení obrazovek
 * vyřazené strany zakázky (stranaNulujKresli) ukazují částky 0 Kč — zadání
 * zůstává vidět (jen pro čtení), ale nikde se pro ni neukáže nenulová cena.
 * Vynulování je pravidlo čtení: data ani výpočet se nemění. */
const STRANA_NULOVANI = { aktivni: false };
const fmt = n => formatKc2(STRANA_NULOVANI.aktivni ? 0 : n);
const fmt0 = n => formatKc0(STRANA_NULOVANI.aktivni ? 0 : n);
/* CENA V EUR V DLAŽDICI „Základní cena bez DPH" (D5, zadání J. V. 22. 10. 2026).
 * Zahraniční zakázka = varianta na řadě ceníku Zahraničí, nebo jazyk tisku
 * jiný než česky (eurová nabídka). Pod hlavní částkou malým písmem vpravo
 * táž částka v eurech TÝMŽ převodem jako cenová nabídka v eurech
 * (menaDokumentu: kurz odeslané nabídky přes kurzEurZ, celá eura nahoru).
 * Bez kurzu se euro nevymýšlí — dlaždice řekne, že kurz chybí. Tuzemská
 * zakázka nic. Ukazuje se každému, kdo vidí dlaždici (cena, ne náklad). */
function zakazkaZahranicni(v) {
  if (v && v.data && String(v.data.cenikRada || 'cr') === 'zahr') return true;
  return typeof tiskJazyk === 'function' && tiskJazyk() !== 'cz';
}
const KPI_EUR_BUBLINA = 'přepočet základní ceny do eur kurzem z ceníku varianty (celá eura nahoru) — cena v cenové nabídce může být obchodně zaokrouhlená, a pak se od tohoto čísla liší';
function kpiEurHtml(castkaKc, v, kurzZaklad) {
  if (!zakazkaZahranicni(v)) return '';
  const kurz = (typeof kurzEurZ === 'function') ? kurzEurZ(v, kurzZaklad) : kurzZaklad;
  let t;
  try { const m = menaDokumentu('en', kurz); t = m.fmt(m.na(STRANA_NULOVANI.aktivni ? 0 : castkaKc)); }
  catch (e) { t = '€ — chybí kurz EUR'; }
  /* K7-K5 (#508, J. V. 23. 10. 2026): bublina nesmí slibovat „jako v nabídce" — dlaždice
   * převádí základní cenu, nabídka může být obchodně zaokrouhlená (zakladZaokr). */
  return `<div class="v-eur" title="${esc(KPI_EUR_BUBLINA)}">${esc(t)}</div>`;
}
function stranaNulujKresli(strana, kresli) {
  const pred = STRANA_NULOVANI.aktivni;
  STRANA_NULOVANI.aktivni = (typeof stranaZamcena === 'function' && typeof ZAK !== 'undefined')
    ? stranaZamcena(ZAK, strana) : false;
  try { return kresli(); } finally { STRANA_NULOVANI.aktivni = pred; }
}
/* Štítek ke vynulovaným částkám vyřazené strany (souhrn, sekce, detail). */
function stranaNulovanaStitek(strana) {
  if (typeof stranaZamcena !== 'function' || typeof ZAK === 'undefined' || !stranaZamcena(ZAK, strana)) return '';
  const ved = strana === 'ock' ? 'proj' : 'ock';
  return `<div class="strana-nulovana" data-strana="${strana}"><b>0 Kč — vynulováno</b>, cenovka vzniká v ${esc(STRANA_NAZEV[ved] || '')}.</div>`;
}
const num = (n, d = 2) => formatCislo(n, d);
/* ---------- escapování textu vkládaného do HTML (#6) ----------
 * Celé UI se skládá jako řetězec a přiřazuje přes innerHTML. Do těch řetězců
 * se dostávají jména položek ceníku, názvy variant, poznámky, popisky ze
 * specifikace, hlášky výjimek – tedy text, který napsal uživatel nebo přišel
 * z importu. Bez escapování stačí, aby se někdo do názvu položky strefil
 * znakem `<` nebo uvozovkou, a rozpadne se rozvržení stránky (v horším případě
 * se spustí cizí kód). Proto platí pravidlo: do šablony nepatří holá hodnota.
 *
 * esc()   – text i obsah atributů v uvozovkách. Escapuje i apostrof a `>`,
 *           aby byl bezpečný i v atributu psaném apostrofy.
 * escJs() – argument předávaný do obslužné rutiny v atributu, např.
 *           onclick="neco('${escJs(klic)}')". Tady nestačí HTML entita:
 *           prohlížeč nejdřív rozkóduje entity a teprve výsledek čte jako
 *           JavaScript, takže z `&#39;` vznikne apostrof, který ukončí řetězec.
 *           Escapujeme proto nejdřív pro JavaScript (zpětné lomítko) a až
 *           potom pro HTML. */
const esc = s => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
/* Konce řádků a U+2028/2029 (SEC-N3, #514, audit S1 23. 10. 2026): holý
 * `\n` v řetězci obsluhy je neplatný JavaScript — tlačítko (třeba výběr
 * karty zákazníka s koncem řádku v názvu) mlčky nefungovalo. */
const escJs = s => esc(String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'")
  .replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'));

/* Nadpis bez informativních závorek. Od 17. 8. 2026 večer platí UŽŠÍ pravidlo
 * (oprava zadání): u NÁZVŮ SEKCÍ kalkulace závorky ZŮSTÁVAJÍ („pro 1 ks
 * výtahu", „celý projekt" jsou věcná informace) — bez závorek jsou jen
 * nadpisy karet s interními čísly úkolů (Sleva, Obchodní zaokrouhlení). */
const nazevBezZavorek = t => String(t || '').replace(/\s*\([^)]*\)/g, '').trim();

function rootObj() { return { Z, C, OCK, PJ, PC, TS, ZAK, SL }; }
/* CESTA DO DAT NESMÍ SAHAT NA PROTOTYP (B70, 24. 9. 2026). Cesty vznikají
 * i z dat zakázky (typ pásu opláštění → sazba v ceníku); `C.__proto__.x`
 * by jinak zapsal do Object.prototype celé stránky. */
const CESTA_ZAKAZANE = new Set(['__proto__', 'constructor', 'prototype']);
function cestaBezpecna(path) {
  return typeof path === 'string' && path.split('.').every(k => k !== '' && !CESTA_ZAKAZANE.has(k));
}
function get(path) { return path.split('.').reduce((o, k) => o[k], rootObj()); }
/* Zápis do dat aktivní varianty. Zámek (#34): do vytištěné = odeslané nabídky
 * se už nepíše. Cesty začínající „ZAK." jsou výjimka – to jsou údaje zakázky
 * (číslo, zákazník, hlavička), ne obsah konkrétní varianty; ty musí jít
 * upravit i tehdy, když je některá varianta zamčená. */
/* ZÁPORNÉ HODINY RUČNĚ ZADAT NEJDE (N56, rozhodnutí J. V. 24. 9. 2026:
 * „záporné hodiny nemůže být možné zadat ručně"). Týká se hodin montáže
 * a projekce v OCK (základ i ATYP) a hodin a rezervy položek PROJ. Výpočet
 * sám do minusu nejde (korekce montáže od referenční šachty zůstávají
 * kladné); záporná částka v nabídce dřív vznikla jen překlepem. */
/* B111 (29. 9. 2026): totéž platí pro částku položky PROJ (polozky.N.cena)
 * — záporná vlastní fixní položka snížila cenu PROJ o 40 % bez schválení.
 * Hranicí je server (uloZaporneProblemy); tohle je jen hláška na místě. */
const HODINY_BEZ_ZAPORU = /^(Z\.(montazZakladHod|montazAtypHod|projekceZakladHod|projekceAtypHod)|polozky\.\d+\.(hodiny|rezerva|cena))$/;
function hodinyZaporneOdmitni(path, v) {
  if (!HODINY_BEZ_ZAPORU.test(String(path)) || !(typeof v === 'number' && v < 0)) return false;
  if (typeof hlaska === 'function') hlaska('Hodiny nemohou být záporné. Zadejte 0 nebo kladné číslo.');
  if (typeof render === 'function') render();
  return true;
}
/* ZÁPORNÁ ČÁSTKA NEBO MNOŽSTVÍ (B111, 29. 9. 2026): vlastní položky,
 * příplatky a ruční přepisy množství a ceny. Záporná položka snižovala cenu
 * nabídky bez schválení a beze stopy v dokumentu; snížení ceny patří do
 * slevy, která jde přes schvalování. Server stejnou věc odmítne sám
 * (uloZaporneProblemy) — tady jde jen o srozumitelnou hlášku hned u pole. */
function zaporneOdmitni(v) {
  const n = (typeof v === 'number') ? v : (typeof v === 'string' && v.trim() !== '' ? +String(v).replace(',', '.') : NaN);
  if (!(n < 0)) return false;
  if (typeof hlaska === 'function')
    hlaska('Částka ani množství nemohou být záporné. Snížení ceny zadejte jako slevu — ta jde přes schvalování.');
  if (typeof render === 'function') render();
  return true;
}
function set(path, v) {
  if (!cestaBezpecna(path)) return;
  if (hodinyZaporneOdmitni(path, v)) return;
  /* Zámek čtení platí i na hlavičku (ZAK.*) — viz komentář u ZAMEK_CTENI. */
  /* Sazba DPH odeslané nabídky se snímkem (Z1, J. V. 22. 10. 2026) se smí
   * změnit — dotisk CN ji drží ze snímku zámku. Jde cestou krycího listu
   * (zámek čtení ji uvolní stejně jako doplnění pole krycího listu). */
  const dphVolna = (path === 'C.dph' || path === 'PC.dph') && typeof zamekDphVolna === 'function'
    && typeof variantaUzamcena === 'function' && variantaUzamcena(aktivniVarianta(ZAK)) && zamekDphVolna(aktivniVarianta(ZAK), path);
  /* KL-N2 / otázka E: zástupce zákazníka po prodeji (do tisku SoD) doplní i zakázka
   * otevřená jen ke čtení — jako pole krycího listu (zámek čtení uvolní, bez klonu). */
  const zastVolny = !dphVolna && typeof zamekZakProdanoVolna === 'function' && zamekZakProdanoVolna(ZAK, path)
    && typeof variantaUzamcena === 'function' && variantaUzamcena(aktivniVarianta(ZAK));
  if (dphVolna || zastVolny) { if (typeof zamekKryciCteniUvolni === 'function' && !zamekKryciCteniUvolni()) return; }
  else if (typeof zamekCteniStop === 'function' && zamekCteniStop()) return;
  if (!path.startsWith('ZAK.') && !dphVolna && typeof zamekStop === 'function' && zamekStop()) return;
  /* HLAVIČKA ODESLANÉ ZAKÁZKY (Z1): název akce a adresa stavby po tisku CN,
   * ostatní pole krycích listů v hlavičce po tisku SoD — model
   * zamekZakCestaZmrazena v zamek.js, server hlídá totéž (zamekZakZmeny). */
  if (path.startsWith('ZAK.') && typeof zamekZakCestaZmrazena === 'function') {
    const duvod = zamekZakCestaZmrazena(ZAK, path);
    if (duvod) {
      if (typeof hlaska === 'function') hlaska(duvod);
      else if (typeof progZprava === 'function') progZprava(duvod, 'varovani');
      render();
      return;
    }
  }
  /* VZ-E3 (#602): údaje dalšího zákazníka po odeslání nabídky jemu
   * (vzCestaZmrazena — jen cesty ZAK.dalsiZakaznici.*; jeden zákazník beze změny). */
  if (path.startsWith('ZAK.dalsiZakaznici.') && typeof vzCestaZmrazena === 'function') {
    const duvod = vzCestaZmrazena(path);
    if (duvod) {
      if (typeof hlaska === 'function') hlaska(duvod);
      render();
      return;
    }
  }
  /* VZ-F2 (#660): IČO jiného zákazníka zakázky se nezapíše (řídící i další;
   * server totéž odmítne 400 — tady hláška hned u pole, ne až při uložení). */
  if ((path === 'ZAK.ico' || path.startsWith('ZAK.dalsiZakaznici.')) && typeof vzIcoCestaDuvod === 'function') {
    const duvod = vzIcoCestaDuvod(path, v);
    if (duvod) {
      if (typeof hlaska === 'function') hlaska(duvod);
      render();
      return;
    }
  }
  /* ČÍSLO ODESLANÉ NABÍDKY MĚNÍ JEN ADMINISTRÁTOR (nález A3, rozhodnutí
   * J. V. 15. 9. 2026: „Pouze administrátor").
   *
   * Hlavička je ze zámku varianty vyjmutá schválně — zámek chrání cenu, ne
   * adresu zákazníka. U ČÍSLA to ale neplatí: je to identifikátor dokumentu,
   * který odešel zákazníkovi, a otisk zámku ho neobsahuje, takže se dosud dal
   * přepsat beze stopy. (Na 0356 nese číslo rok 2025 proti datu vytvoření
   * 2. 9. 2026 — aplikace rok negeneruje, napsal ho člověk.)
   *
   * Omezuje se AŽ PO ODESLÁNÍ. Dokud nic neodešlo, obchodník číslo vyplňuje
   * volně — nová zakázka má jen předlohu „2026 - OPR - CN - " a bez dopsání
   * pořadí by nabídka nešla vytvořit vůbec.
   *
   * Změna se zapisuje do protokolu zakázky, takže je dohledatelné kdo, kdy
   * a z čeho na co. Tichý přepis by byl horší než zákaz. */
  /* MODEL 1 JE ZMRAZENÝ (rozhodnutí J. V. 24. 9. 2026, #332: „model 1 zmraz
   * pro použití mimo administrátory, tedy nepůjde na něj už přepnout").
   * Dál se rozvíjí jen Model 2. Na Model 1 přepne jen administrátor;
   * zakázka, která v Modelu 1 už je, se počítá dál beze změny ceny
   * a obchodník ji smí převést na Model 2 — zpátky už ne. Pojistka je
   * tady, ne jen v přepínači, aby ji neobešlo žádné jiné volání set(). */
  /* VÍC ŠACHET POČÍTÁ JEN MODEL 2 (VS #570, R3, plán E2): Model 1 je
   * předloha Excel pro jednu šachtu. */
  if (path === 'OCK.fixes' && !v && typeof rezimViceSachet === 'function' && rezimViceSachet(OCK)) {
    const t = 'Víc šachet počítá jen Model 2. Na Model 1 lze přepnout až u varianty s jednou šachtou '
      + '(Počet variant šachet v nabídce 1 a Počet kusů 1).';
    if (typeof hlaska === 'function') hlaska(t);
    render();
    return;
  }
  if (path === 'OCK.fixes' && !v && (typeof jeAdmin !== 'function' || !jeAdmin())) {
    const t = 'Model 1 (1:1 jako Excel) je zmrazený — přepnout na něj smí jen administrátor. '
      + 'Nové nabídky se počítají Modelem 2.';
    if (typeof hlaska === 'function') hlaska(t);
    else if (typeof progZprava === 'function') progZprava(t, 'varovani');
    render();
    return;
  }
  /* CN #727: změna čísla nabídky — potvrzení u uložené zakázky, nabídka
   * hledání u textu bez tvaru čísla, duplicita z rejstříku (cislo_nabidky_ui.js). */
  if (path === 'ZAK.cislo' && typeof cnZmenaUI === 'function' && cnZmenaUI(v)) return;
  if (path === 'ZAK.cislo' && typeof zakazkaMaOdeslanou === 'function' && zakazkaMaOdeslanou(ZAK)) {
    if (typeof jeAdmin !== 'function' || !jeAdmin()) {
      if (typeof progZprava === 'function')
        progZprava('Zakázka už má odeslanou (uzamčenou) nabídku, takže číslo smí změnit '
          + 'jen administrátor. Požádejte ho o opravu — změna se zapíše do protokolu zakázky.', 'varovani');
      render();
      return;
    }
    const pred = get(path);
    if (String(pred) !== String(v) && typeof protokolZapis === 'function') {
      protokolZapis(ZAK, { co: 'Číslo nabídky změněno u zakázky s odeslanou nabídkou',
        kde: 'hlavička zakázky', kdo: (typeof NAST !== 'undefined' && NAST.uzivatel) || '',
        pred: String(pred), po: String(v) });
    }
  }
  const ks = path.split('.'); const last = ks.pop();
  const predRc = path.startsWith('C.') ? get(path) : undefined;
  /* K40-N1: název čelního skla PŘED změnou typu šachty nebo zasklení — jen
   * tady je známý, a jen tady se smí vyřazení a přepisy čelního skla
   * přejmenovat (import a otevření zakázky staré záznamy nechávají být). */
  const skloPred = (path === 'Z.typSachty' || path === 'Z.zaskleni') && typeof skloVolba === 'function'
    ? { predCelni: skloVolba(Z, C).celni.nazev, zadani: Z } : undefined;
  ks.reduce((o, k) => o[k], rootObj())[last] = v;
  aktivniVarianta(ZAK).upraveno = new Date().toISOString();
  /* RUČNÍ CENA POLOŽKY (#561): změna čísla v buňce ceny srovná záznam a shodí
   * potvrzení; příplatek „cena dle nabídky" (S13) bez záznamu dostane u role
   * bez práva ceníku záznam k potvrzení (B-Q6 — stejné potvrzení se zdrojem). */
  if (path.startsWith('C.') && typeof rucniCenaPoSet === 'function')
    rucniCenaPoSet(aktivniVarianta(ZAK).data, path, v, {
      dleNabidky: typeof cenikDleNabidkyJe === 'function' && typeof DEFAULT_CENIK !== 'undefined' && cenikDleNabidkyJe(DEFAULT_CENIK, path),
      smiCenik: typeof smiZobrazit === 'function' && smiZobrazit('tab.cenik'), puvodni: predRc });
  /* Ceník je zdroj pravdy pro pár polí zadání (1. 9. 2026): ruční přepis
   * pole se poznamená, aby ho ceník nepřebil, a naopak změna ŘÍDÍCÍ ceníkové
   * položky se hned propíše do kalkulace — jinak by administrátor zadal číslo
   * do ceníku a v kalkulaci se nestalo nic (přesně to hlásil J. V.). */
  if (path === 'C.kurzEurKc' && typeof kurzZrcadli === 'function')
    kurzZrcadli(aktivniVarianta(ZAK).data);
  if (path.startsWith('Z.') && typeof zadaniRucniZnac === 'function')
    zadaniRucniZnac(aktivniVarianta(ZAK).data, path.slice(2), Z);   // #766: značka šachty, kterou obchodník edituje
  if (path.startsWith('C.') && typeof ZADANI_Z_CENIKU !== 'undefined'
    && typeof cenikDoZadani === 'function') {
    const klic = path.slice(2);
    const ridici = ZADANI_Z_CENIKU.some(m => m.c === klic)
      || klic === 'atypMontazPct' || klic === 'atypProjekcePct';
    if (ridici) cenikDoZadani(aktivniVarianta(ZAK));
  }
  /* Zakázkové hodnoty (globální přirážka, sazba DPH): ruční změna se
   * poznamená. Poznámka slouží OBĚMA směry — zveřejnění ceníku nepřepíše to,
   * co obchodník sám nastavil (#177), a naopak do hodnoty, které se nikdo
   * nedotkl, se ceník natáhnout SMÍ (31. 8. 2026, „přirážka se z ceníku
   * nenačítá"). Platí to i pro pole v ceníku — je to totéž pole nad týmiž daty. */
  if (typeof cenikPatriZakazce === 'function' && cenikPatriZakazce(path)
    && typeof cenikRucniZnac === 'function')
    cenikRucniZnac(aktivniVarianta(ZAK).data, path);
  /* Změna zadání může posunout šachtu mimo standard — ATYP se pak zaškrtne
   * sám (zadání J. V. 21. 8. 2026 večer). Stojí to TADY, ne v render():
   * render se volá i z míst, kde se nic nemění, a zápis do dat uvnitř
   * vykreslování je cesta k nekonečné smyčce. */
  if (path.startsWith('Z.') && typeof standardAtypAutomat === 'function') standardAtypAutomat();
  /* K37-N1: typ šachty, zasklení i název skla v ceníku mění název řádku skla. */
  if (path.startsWith('Z.') || path.startsWith('C.')) skloMigraceAkt(undefined, skloPred);
  render();
}

/* Klíč položky pro administrátora (1. 9. 2026, zadání J. V.: „přidej k textu
 * položek v ceníku a v kalkulaci jen pro administrátora malým textem klíč,
 * který bude vzájemným klíčem mezi těmito položkami").
 *
 * Slouží k jedinému: aby šlo bez hádání říct, která ceníková položka stojí za
 * kterým řádkem kalkulace — a hlavně aby bylo VIDĚT, když za řádkem nestojí
 * žádná (pak klíč chybí). Obchodník ho nevidí a do tisku nejde. */
function klicChip(klic, titulek) {
  if (!klic || typeof jeAdmin !== 'function' || !jeAdmin()) return '';
  /* V kalkulaci se ukazuje JEN KLÍČ, ne celá vazba (2. 9. 2026, pokyn J. V.:
   * „zobrazuj jen klíče s měrnou jednotkou, ne celé výpočty, pak to zabírá
   * zbytečně moc místa"). Vazba `Z.montazZakladHod ← C.vychMontazZakladHod`
   * se tedy zkrátí na `Z.montazZakladHod` a celá zůstane v bublině. */
  const cely = String(klic);
  const zobraz = cely.split('←')[0].trim();
  const popis = titulek || (zobraz === cely
    ? 'klíč ceníku — stejný klíč najdete u odpovídající položky v Ceníku nákladů'
    : 'řídí se z ceníku: ' + cely);
  return ` <span class="klic" title="${esc(popis)}">${esc(zobraz)}</span>`;
}

function inp(path, opts = {}) {
  const val = get(path);
  if (opts.klic) opts = Object.assign({}, opts, { l: opts.l + klicChip(opts.klic) });
  const step = opts.step ?? 'any', u = opts.u ?? '';
  if (opts.type === 'check')
    return `<div class="row"><label>${opts.l}</label><input type="checkbox" ${val ? 'checked' : ''} onchange="set('${escJs(path)}', this.checked)"><span class="u"></span></div>`;
  if (opts.type === 'sel')
    return `<div class="row"><label>${opts.l}</label><select onchange="set('${escJs(path)}', this.value)">${opts.o.map(o =>
      `<option ${String(o[0]) === String(val) ? 'selected' : ''} value="${o[0]}">${o[1]}</option>`).join('')}</select><span class="u"></span></div>`;
  if (opts.type === 'text')
    return `<div class="row"><label>${opts.l}</label><input type="text" style="width:170px;text-align:left" value="${esc(val)}" onchange="set('${escJs(path)}', this.value)"><span class="u"></span></div>`;
  if (opts.type === 'date')
    return `<div class="row"><label>${opts.l}</label><input type="date" value="${esc(val)}" onchange="set('${escJs(path)}', this.value)"><span class="u"></span></div>`;
  if (opts.type === 'anone')   // rolovací Ano / Ne; ukládá se 1 / 0 (17. 8. 2026 večer)
    return `<div class="row"><label>${opts.l}</label><select onchange="set('${escJs(path)}', +this.value)">
      <option value="1" ${val ? 'selected' : ''}>Ano</option>
      <option value="0" ${!val ? 'selected' : ''}>Ne</option></select><span class="u"></span></div>`;
  /* `min` u procent (B134, 12. 10. 2026): rezervy zadání OCK nesmějí být
   * záporné — server zápornou rezervu neuloží a zábrana zapornaPolozka
   * zastaví dokument; `min="0"` jen nepustí šipky pod nulu. Globální
   * přirážku v ceníku min nemá (smí ji měnit jen administrátor). */
  if (opts.type === 'pct') {  // uloženo jako desetinné číslo (0,30), zobrazeno a zadáváno v % (30)
    const minPct = opts.min != null ? ` min="${esc(opts.min)}"` : '';
    return `<div class="row"><label>${opts.l}</label><input ${CISLO_POLE} step="${opts.step ?? 1}"${minPct} value="${Math.round(val * 10000) / 100}" onchange="set('${escJs(path)}', (+this.value) / 100)"><span class="u">%</span></div>`;
  }
  /* `t` = tooltip nad polem. Přibylo 10. 9. 2026, když se popisné texty
   * odstěhovaly ze Zadání šachty do Detailu výpočtu (zadání J. V.) — vysvětlení
   * se tím neztratilo, jen přestalo zabírat řádek pod každým polem. */
  const tit = opts.t ? ` title="${esc(opts.t)}"` : '';
  const min = opts.min != null ? ` min="${esc(opts.min)}"` : '';
  /* `max` (30. 9. 2026, K17-N91 — zdvih nejvýš 99 m): prohlížeč jen nepustí
   * šipky přes hranici; napsané číslo se uloží, jak je (tiché oříznutí by
   * z překlepu udělalo jinou nabídku). Co je nad hranicí, řekne volající. */
  const max = opts.max != null ? ` max="${esc(opts.max)}"` : '';
  return `<div class="row"><label>${opts.l}</label><input ${CISLO_POLE} step="${step}"${min}${max} value="${esc(val)}"${tit} onchange="set('${escJs(path)}', +this.value)"><span class="u">${u}</span></div>`;
}

/* NULA SE NEMUSÍ MAZAT (10. 9. 2026, zadání J. V.: „nastav buňky tak, aby když
 * je v nich nula a kliknu do nich, tak jsem tu nulu nemusel mazat, ale mohl ji
 * rovnou přepsat").
 *
 * Nulové výchozí hodnoty (nová nabídka je má u všech rozměrů) se jinak zadávají
 * dvakrát: nejdřív smazat nulu, pak napsat číslo. Kdo nulu nesmaže, dostane
 * „025" místo „25". Označí se proto celý obsah, takže první stisk klávesy nulu
 * přepíše.
 *
 * Označuje se JEN nula, ne každá hodnota — u vyplněného pole je čekávané, že
 * kliknutím nastavím kurzor a opravím jednu číslici, ne že smažu celé číslo.
 *
 * `setTimeout` je nutný: při kliknutí myší přijde `focus` dřív, než prohlížeč
 * postaví kurzor, a ten by označení hned zrušil. */
function nulaOznac(el) {
  if (!el || el.tagName !== 'INPUT' || el.readOnly || el.disabled) return;
  if (el.type !== 'number' && el.type !== 'text') return;
  if (!/^0(?:[.,]0+)?$/.test(String(el.value).trim())) return;
  try { el.select(); } catch (e) { /* pole bez podpory výběru (např. date) */ }
}
/* ============================================================================
 * VLOŽENÍ OBRÁZKU ZE SCHRÁNKY (Ctrl+V) — 10. 9. 2026, zadání J. V.:
 * „umožni vkládání fotek do cenových nabídek (a kamkoliv jinam, jestli ještě
 * někde je ta možnost) formou příkazu ctrl+v; obchodník většinou fotku jenom
 * vystřihne v google maps a potřebuje ji vložit rovnou."
 *
 * Dosud vedla jediná cesta přes dialog výběru souboru, takže výstřižek se
 * musel nejdřív někam uložit jako soubor. Nově stačí Ctrl+V.
 *
 * Zóna se označí atributem `data-vlozobrazek="<název cíle>"`; cíl se registruje
 * funkcí `vlozObrazekCil(název, funkce)`. Když se vloží mimo zónu, rozhodne
 * otevřená záložka (VLOZ_OBRAZEK_TAB) — obchodník obvykle nic „nezaměří",
 * jen zkopíruje výstřižek a zmáčkne Ctrl+V.
 *
 * Do textového pole se nezasahuje: tam Ctrl+V znamená vložit text.
 * ========================================================================== */
const VLOZ_OBRAZEK_CIL = {};
const VLOZ_OBRAZEK_TAB = { kalk: 'fotoOck', proj: 'fotoProj' };
function vlozObrazekCil(nazev, fn) { VLOZ_OBRAZEK_CIL[nazev] = fn; }

/* První obrázek ze schránky. Chrome dává výstřižek jako `items` typu file,
 * některé aplikace jako `files` — zkoušejí se obě cesty. */
function schrankaObrazek(ev) {
  const dt = ev && (ev.clipboardData || (ev.originalEvent && ev.originalEvent.clipboardData));
  if (!dt) return null;
  const items = dt.items ? Array.prototype.slice.call(dt.items) : [];
  for (let i = 0; i < items.length; i++) {
    if (items[i].kind === 'file' && /^image\//.test(items[i].type || '')) {
      const f = items[i].getAsFile();
      if (f) return f;
    }
  }
  const files = dt.files ? Array.prototype.slice.call(dt.files) : [];
  for (let i = 0; i < files.length; i++) if (/^image\//.test(files[i].type || '')) return files[i];
  return null;
}

/* Píše se právě do textu? Pak Ctrl+V patří textu, ne obrázku. */
function vlozPoleEditace(el) {
  if (!el) return false;
  if (el.isContentEditable) return true;
  const t = String(el.tagName || '').toUpperCase();
  if (t === 'TEXTAREA') return true;
  if (t !== 'INPUT') return false;
  const typ = String(el.type || 'text').toLowerCase();
  return ['checkbox', 'radio', 'button', 'submit', 'file', 'range', 'color'].indexOf(typ) < 0;
}

function vlozObrazekZona(el) {
  for (let n = el; n && n.getAttribute; n = n.parentElement) {
    const z = n.getAttribute('data-vlozobrazek');
    if (z) return z;
  }
  return (typeof TAB !== 'undefined') ? (VLOZ_OBRAZEK_TAB[TAB] || null) : null;
}

function vlozObrazekStart() {
  if (typeof document === 'undefined' || !document.addEventListener) return;   // sady v Node
  document.addEventListener('paste', (ev) => {
    if (vlozPoleEditace(document.activeElement)) return;
    const zona = vlozObrazekZona(ev.target);
    if (!zona) return;
    const fn = VLOZ_OBRAZEK_CIL[zona];
    if (typeof fn !== 'function') return;
    const f = schrankaObrazek(ev);
    if (!f) return;
    ev.preventDefault();
    fn(f);
  });
}
vlozObrazekStart();

function nulaOznacStart() {
  if (typeof document === 'undefined' || !document.addEventListener) return;   // sady v Node
  document.addEventListener('focusin', ev => {
    const el = ev.target;
    setTimeout(() => { if (document.activeElement === el) nulaOznac(el); }, 0);
  });
}
nulaOznacStart();

/* OTEVŘENÁ KARTA ZŮSTANE OTEVŘENÁ (9. 9. 2026, hlášeno J. V.: „když zadávám
 * úpravu dimenzí profilů, tak po každé změně se mi pole skryje; když ho
 * otevřu, mělo by zůstat otevřené, dokud ho neskryju").
 *
 * Otevřenost karty držel jen DOM (`classList.toggle`), jenže každá změna
 * zadání překreslí celou stránku a karta se vrátila do výchozího stavu.
 * U Dimenzí profilů, které jsou schválně sbalené, to znamenalo zavřít se po
 * každém jednom profilu — a těch je šest. Stav se proto pamatuje podle `id`
 * karty; zapíše se, teprve když do ní člověk sáhne, takže výchozí chování
 * ostatních karet zůstává. Vydrží do obnovení stránky, ne dál: po refreshi
 * má být aplikace v uklizeném stavu. */
const KARTY_OTEVRENE = {};
function kartaPrepni(nadpis) {
  const karta = nadpis && nadpis.parentElement;
  if (!karta) return;
  karta.classList.toggle('closed');
  if (karta.id) KARTY_OTEVRENE[karta.id] = !karta.classList.contains('closed');
}
function kartaZavrena(id, closed) {
  return (id && Object.prototype.hasOwnProperty.call(KARTY_OTEVRENE, id))
    ? !KARTY_OTEVRENE[id] : closed;
}

function card(title, inner, closed = false, id = '') {
  // id slouží kotvám v klouzající liště kalkulací (kalkLista) – kliknutí sroluje na kartu
  return `<div class="card ${kartaZavrena(id, closed) ? 'closed' : ''}"${id ? ` id="${id}"` : ''}><h2 onclick="kartaPrepni(this)">${title}</h2><div class="body">${inner}</div></div>`;
}

/* Štítek stavu otevřené varianty vedle čísla nabídky (21. 8. 2026, zadání
 * J. V.: „vždy zobrazuj, zda je nabídka aktivní nebo uzamčená").
 *
 * Zámek se dosud poznal jen podle lišty nad kalkulací, která se dá přerolovat
 * — a rozdíl mezi „tuhle nabídku ještě můžu měnit" a „tahle už odešla
 * zákazníkovi" je to nejdůležitější, co o otevřené variantě potřebujete
 * vědět. Štítek je proto přímo v nadpisu, v OCK i v PROJ. */
function variantaStavPill() {
  const v = (typeof aktivniVarianta === 'function') ? aktivniVarianta(ZAK) : null;
  if (!v) return '';
  /* PRODANÁ VARIANTA (PS #558, hlášení J. V. 4. 11. 2026): po „Prodáno"
   * zůstával červený štítek „Nabídka uzamčena" — tahle funkce prodej
   * (`v.prodano`, `variantaProdana` v src/zamek.js) vůbec nečetla, znala jen
   * zámek odeslání. Prodaná je pořád i odeslaná (prodat jde jen zamčenou
   * variantu), proto se ptá dřív než na zámek — a dřív i než na okno jen ke
   * čtení: to má přednost proto, aby štítek „aktivní" nesliboval úpravy
   * (P3), a „prodána" nic takového neslibuje. Po znovuotevření z databáze
   * (okno jen ke čtení) tak štítek říká totéž co hned po kliknutí; zámek
   * okna připomene bublina a lišta nahoře. Barva = tmavě modrá firemní
   * (#0B2E6B, táž jako text štítku „✔ Prodáno" na krycím listu). Stav se
   * bere z otevřené varianty, stejně jako zámek. */
  if (typeof variantaProdana === 'function' && variantaProdana(v)) {
    const d = v.prodano.datum;
    const dText = (typeof prodUiDatumText === 'function') ? prodUiDatumText(d) : String(d || '');
    const cteni = (typeof zamekCteniJe === 'function' && zamekCteniJe())
      ? ' Zakázka je teď otevřená jen ke čtení — jiné změny se neuloží, dokud ji neodemknete (lišta nahoře).' : '';
    return `<span class="stav-pill prodana" title="Nabídka je prodaná${dText ? ' (' + esc(dText) + ')' : ''}. `
      + `Odeslaná nabídka se zpětně needituje; krycí list i hlavička zakázky jsou zamčené. `
      + `Odemknout prodej smí vedoucí nebo administrátor (krycí list → Prodej).${cteni}"
      >✔ Nabídka prodána</span>`;
  }
  /* JEN KE ČTENÍ MÁ PŘEDNOST PŘED STAVEM VARIANTY (P3, nález N4,
   * 21. 9. 2026). Stav zakázky se dosud hlásil jen lištou nahoře, která
   * po odrolování zmizela — a štítek vedle čísla nabídky přitom tvrdil
   * „● Nabídka aktivní", tedy pravý opak toho, co se s prací stane.
   * Zámek okna je silnější zpráva než stav varianty: dokud platí, neuloží
   * se nic, ať je varianta v jakémkoli stavu. */
  if (typeof zamekCteniJe === 'function' && zamekCteniJe())
    /* Odkaz na „Odemknout a uložit" odsud zmizel 22. 9. 2026 (N25): tlačítko
     * se v režimu čtení nenabízí a odemyká se na jednom místě, v liště
     * zámku nahoře. */
    return `<span class="stav-pill cteni" title="Zakázka je otevřená z databáze jen ke čtení — `
      + `dokud ji vědomě neodemknete, žádná změna se neuloží. Jak pokračovat, nabízí lišta `
      + `nahoře."
      >🔒 Jen ke čtení — neukládá se</span>`;
  const z = (typeof zamekInfo === 'function') ? zamekInfo(v) : null;
  /* Text je celá věta (21. 8. 2026, zadání J. V.): samotné „aktivní" vedle
   * čísla nabídky se dalo číst i jako stav zakázky nebo účtu. Štítek sedí
   * v tlačítkové liště nad kalkulací, kde je vidět i po odrolování. */
  if (z) {
    const kdy = String(z.kdy || '').slice(0, 10);
    return `<span class="stav-pill zamcena" title="Odeslaná nabídka se zpětně needituje.${
      z.popis ? ' ' + esc(z.popis) : ''}${kdy ? ' (' + esc(kdy) + ')' : ''} Pokračujte klonem varianty."
      >🔒 Nabídka uzamčena</span>`;
  }
  return `<span class="stav-pill aktivni" title="Rozpracovaná varianta — dá se měnit a počítá se z ní nabídka."
    >● Nabídka aktivní</span>`;
}

/* ---------- štítek Standard OCK (#163, 21. 8. 2026) ----------
 * Vyhodnocení drží čistá funkce `standardVyhodnot` v src/standard_ock.js;
 * tady je jen štítek do lišty a rozpis pod ním. Kontrola nic neblokuje
 * a nic nepřepočítává — je to informace, ne zábrana. Když je vypnutá
 * (výchozí stav), štítek se vůbec nekreslí. */
/* VÝSLEDEK OTEVŘENÉ VARIANTY (nálezy A1 a D1, 15. 9. 2026).
 *
 * Obrazovky si výsledek dosud počítaly každá sama: `vypocet(Z, C, JEKLY,
 * OCK.fixes)` na dvanácti místech. U rozpracované nabídky je to správně —
 * musí reagovat na každé ťuknutí do zadání. U ODESLANÉ nabídky ale ne:
 * zadání i ceník jsou sice zmrazené, jenže jádro ne, takže změna vzorce
 * přepsala cenu nabídky, kterou zákazník už držel v ruce (V29, 8. 9. 2026).
 *
 * `vypocetAkt()` se ptá zámku: odeslaná varianta vydá svůj otisk, rozpracovaná
 * se spočítá. Obrazovky proto volají tohle a ne `vypocet()` přímo — jedno
 * místo, jedno rozhodnutí. Kdo zavolá `vypocet()` sám, obejde zámek; hlídá to
 * test_zamek_otisk.js.
 *
 * Varianty odeslané před 15. 9. 2026 otisk nemají a počítají se dál jako
 * dosud — dopočítat ho zpětně nejde, byl by to dnešní výpočet vydávaný za
 * tehdejší. */
function vypocetAkt() {
  const v = (typeof aktivniVarianta === 'function' && typeof ZAK !== 'undefined')
    ? aktivniVarianta(ZAK) : null;
  if (v && typeof vypocetZ === 'function') {
    const r = vypocetZ(v, JEKLY);
    if (r) return r;
  }
  return vypocet(Z, C, JEKLY, OCK.fixes);
}

/* VÝSLEDEK OTEVŘENÉ ŠACHTY (VS #570, E2). Zadání šachty (bubliny světlíků,
 * opláštění, ATYP, standard, řádky kalkulace) popisuje JEDNU šachtu, kdežto
 * `vypocetAkt()` dává u víc šachet součet varianty. Bez víc šachet je to
 * tentýž objekt jako vypocetAkt() — nic se nemění. */
function vypocetSachtyAkt() {
  const r = vypocetAkt();
  if (r && Array.isArray(r.sachty)) {
    const s = r.sachty[VS_UI.akt] || r.sachty[0];
    if (s && s.vysl) return s.vysl;
  }
  return r;
}

/* Totéž pro Kalkulaci PROJ — a právě tam nález A1 vznikl: zamčená nabídka
 * 2025-OVP-CN-0356 měla sekci ZAMĚŘENÍ za 195 800 Kč a po změně vzorce
 * ukazovala 208 104. Zapomenout na tuhle polovinu by znamenalo zmrazit
 * šachtu a projekci nechat plavat. */
function vypocetProjAkt() {
  const v = (typeof aktivniVarianta === 'function' && typeof ZAK !== 'undefined')
    ? aktivniVarianta(ZAK) : null;
  if (v && typeof vypocetProjZ === 'function') {
    const r = vypocetProjZ(v);
    if (r) return r;
  }
  return vypocetProj(PJ, PC);
}

let STD_ROZPIS = false;      // je rozpis nálezů rozbalený? (stav obrazovky)

function standardVysledek() {
  if (typeof standardVyhodnot !== 'function') return null;
  let r;
  try { r = vypocetSachtyAkt(); } catch (e) { r = null; }
  const vyska = r && r.odvozene ? r.odvozene.vyskaSachty : null;
  /* Jednotypovost zasklení: názvy skel, která opravdu jdou do nabídky.
   * „Zvolené" znamená dvě věci najednou — příplatek NENÍ vyškrtnutý ze
   * sloupce Nabídka a má nenulové množství. Bez druhé podmínky by se
   * hlásilo míchání skel i u šachty, kde je druhé sklo jen v ceníku
   * s nulou. Míchání dvou druhů není standard (rozhodnutí J. V. 21. 8.). */
  const vynechane = Z.priplatkyVynechat || [];
  const skla = (r && r.priplatky ? r.priplatky : [])
    .filter(x => x && /sklo/i.test(String(x.nazev || ''))
      && vynechane.indexOf(x.key) < 0 && (+x.mnozstvi || 0) > 0)
    .map(x => x.nazev);
  return standardVyhodnot(Z, vyska, NAST.standard, skla);
}

function standardPill() {
  const v = standardVysledek();
  if (!v || v.stav === 'vypnuto') return '';
  const tridy = { standard: 'ok', atyp: 'atyp', nelze: 'nejisto' };
  const popis = {
    standard: 'Šachta odpovídá firemnímu standardu OCK. Kliknutím rozbalíte, co se kontrolovalo.',
    atyp: 'Šachta je mimo firemní standard. Kliknutím rozbalíte nálezy.',
    nelze: 'K posouzení chybí údaj. Kliknutím rozbalíte, který.',
  };
  /* RUČNÍ ATYP U STANDARDNÍ ŠACHTY SE ŘEKNE NAHLAS (nález V36, 14. 9. 2026).
   * Automat ruční zaškrtnutí nikdy nevypíná — důvodů k atypu je víc než
   * rozměry. Jenže pak stojí vedle sebe odznak „STANDARD OCK" a přirážka za
   * atyp a vypadá to jako chyba aplikace. Tahle věta říká, že to je vědomé
   * rozhodnutí člověka, a kde se vypíná. */
  const rucniAtyp = (v.stav === 'standard' && Z && Z.atyp && !Z.atypAutomat)
    ? `<span class="std-pill nejisto" title="ATYP zaškrtl člověk, ne automat — kontrola standardu žádný nález nehlásí. Odškrtne se v Zadání šachty."
        style="margin-left:6px">ATYP zaškrtnut ručně</span>` : '';
  return `<span class="std-pill ${tridy[v.stav]}" onclick="standardRozpisPrepni()"
    title="${esc(popis[v.stav])}">${esc(standardPopis(v))} ${STD_ROZPIS ? '▴' : '▾'}</span>${rucniAtyp}`;
}

function standardRozpisPrepni() { STD_ROZPIS = !STD_ROZPIS; render(); }

/* ---------- ATYP se u nestandardní šachty zaškrtne sám (21. 8. 2026 večer) ----
 *
 * Zadání J. V.: „pokud je zakázka vyhodnocena jako nestandardní, automaticky
 * zaškrtni políčko ATYP." Je to vědomý ústup od zásady „přirážku zapíná
 * vždycky člověk" (návrh z 21. 8. ráno) — proto tři pojistky, aby se z toho
 * nestal stroj, který obchodníkovi přepisuje práci:
 *
 *  1. VYPÍNÁ JEN SVOJE. Vrátí-li se šachta do standardu, automat odškrtne
 *     ATYP, který sám zaškrtl (`Z.atypAutomat`). ATYPu zaškrtnutého ČLOVĚKEM
 *     se nedotkne — důvodů k atypu je víc než rozměry a ty aplikace nezná.
 *  2. RUČNÍ ODŠKRTNUTÍ SE RESPEKTUJE. Kdo ATYP u nestandardní šachty vypne,
 *     řekl tím „vím o tom". Zapamatuje se to v zadání (`atypRucneVypnut`)
 *     a automat na tu zakázku už nesáhne, dokud se šachta nevrátí
 *     do standardu. Bez toho by se zaškrtávátko po každé změně vracelo
 *     a nešlo by vypnout vůbec.
 *  3. NESAHÁ NA ZAMČENOU VARIANTU ANI V NÁHLEDU. Odeslaná nabídka se nemění
 *     nikdy a náhled cizíma očima je jen ke čtení.
 *
 * Vrací true, když opravdu přepnul (pro testy a pro hlášku). */
function standardAtypAutomat(opts) {
  const jenVypnout = !!(opts && opts.jenVypnout);
  if (typeof standardVysledek !== 'function' || typeof atypPrepni !== 'function') return false;
  if (typeof nahledAktivni === 'function' && nahledAktivni()) return false;
  if (typeof variantaUzamcena === 'function' && variantaUzamcena(aktivniVarianta(ZAK))) return false;

  let v = null;
  try { v = standardVysledek(); } catch (e) { return false; }
  if (!v || v.stav === 'vypnuto') return false;
  /* ROZDĚLANÉ ZADÁNÍ SE NEPOSUZUJE (nález V36, 14. 9. 2026). Dokud chybí
   * šířka, hloubka nebo zdvih, automat nesahá na nic — ani nezapíná, ani
   * nevypíná. Zapnout by znamenalo přirážku za nevyplněný formulář, vypnout
   * by sebralo ATYP, který někdo zapnul vědomě. */
  if (v.rozmeryChybi) return false;

  if (v.stav !== 'atyp') {
    /* Zpátky ve standardu: ruční „ne" ztrácí platnost, aby příští odchylka
     * zase zabrala. */
    if (Z.atypRucneVypnut) delete Z.atypRucneVypnut;
    /* A pomine-li potřeba atypu, automat SVOJE zaškrtnutí zase vypne
     * (21. 8. 2026 večer, zadání J. V.: „když pomine potřeba atyp,
     * automaticky tlačítko zase vypni"). Ručně zaškrtnutý ATYP zůstává —
     * ten značku `atypAutomat` nenese. */
    if (Z.atyp && Z.atypAutomat) { atypPrepni(false, { automat: true }); return true; }
    return false;
  }
  /* Při otevření zakázky se smí jen VYPÍNAT (zadání 22. 8. 2026): tiché
   * zapnutí by zdražilo nabídku jen tím, že ji někdo otevřel. */
  if (jenVypnout) return false;
  if (Z.atyp || Z.atypRucneVypnut) return false;
  atypPrepni(true, { automat: true });
  return true;
}

/* Zbylo po otevřené zakázce automaticky zaškrtnuté ATYP, přestože kontrola
 * standardu už nic nehlásí? (nález V36, 14. 9. 2026)
 *
 * Automat běží jen při ZMĚNĚ zadání (`set`). Když se zadání vrátilo do
 * standardu cestou, která přes `set` nevede — přepnutím typu šachty, které
 * přepíše profily, nebo přepočtem na dnešní ceník —, ATYP i s přirážkou
 * zůstal zapnutý a odznak přitom hlásil STANDARD OCK. Na fiktivní 9003 to
 * dělalo +33 % ceny. Proto se po otevření zakázky uklidí i to, co zbylo.
 *
 * Vypíná se JEN automatem zaškrtnuté ATYP (`atypAutomat`); ručního se nikdo
 * nedotkne. A protože je to změna ceny, říká se nahlas. */
function standardAtypUklid() {
  if (typeof standardAtypAutomat !== 'function') return false;
  if (!Z || !Z.atyp || !Z.atypAutomat) return false;
  const zmena = standardAtypAutomat({ jenVypnout: true });
  if (zmena && typeof progZprava === 'function')
    progZprava('ATYP byl zaškrtnutý automaticky, ale kontrola standardu už žádný nález nehlásí — '
      + 'odškrtnut a atypové vstupy vráceny na výchozí. Cena se tím snížila; '
      + 'potřebujete-li přirážku i tak, zaškrtněte ATYP ručně.', 'varovani');
  return zmena;
}

/* Rozpis pod lištou — kreslí se jen rozbalený a jen tam, kde má smysl
 * (Kalkulace OCK a Technická specifikace). */
function standardRozpis() {
  if (!STD_ROZPIS) return '';
  const v = standardVysledek();
  if (!v || v.stav === 'vypnuto') return '';
  const barva = v.stav === 'standard' ? 'background:#dcfce7;color:#166534'
    : (v.stav === 'atyp' ? 'background:#fee2e2;color:#991b1b' : 'background:#fff7e6;color:#92400e');
  const radky = v.nalezy.length
    ? v.nalezy.map(n => `<tr><td>${esc(n.co)}</td><td>${esc(n.limit)}</td>
        <td style="font-weight:600">${esc(n.zadano)}${n.stav === 'nelze' ? ' <span class="pill mut">nelze posoudit</span>' : ''}</td></tr>`).join('')
    : `<tr><td colspan="3">Všech ${v.kontrol} kontrolovaných pravidel sedí.</td></tr>`;
  /* Nabídka zapnout ATYP se ukazuje jen u skutečného atypu a jen tomu, kdo
   * na to má právo. Nikdy se nezapíná sama — přirážka mění cenu. */
  /* Věta u tlačítka přepsána 22. 8. 2026 („co znamená ať přirážku
   * nezapínáme sami? nerozumím" — J. V.): má říkat, CO tlačítko udělá
   * a PROČ tu vůbec je, když jindy ATYP zaškrtává automat. Automat sahá
   * na zakázku jen při ZMĚNĚ zadání — u zakázky, která se nestandardní
   * teprve NAČETLA (nebo kde byl ATYP ručně odškrtnut), by tiché zapnutí
   * změnilo cenu bez vědomí obchodníka. */
  const nabidka = (v.stav === 'atyp' && !Z.atyp && smiZobrazit('sloupce.naklad'))
    ? `<div style="padding:8px 12px;border-top:1px solid var(--line)">
         <button class="mini" onclick="atypPrepni(true)">Zapnout ATYP a přirážku</button>
         <span class="note" style="margin-left:8px">Zaškrtne ATYP v zadání a přidá do Režie přirážku
           za projekční a koordinační práce — cena se zvýší. U načtené zakázky to necháváme
           na vás, aby se cena nezměnila jen otevřením souboru.</span>
       </div>` : '';
  return `<div class="std-panel noprint">
    <div class="hd" style="${barva}">${esc(standardPopis(v))} — kontrolováno ${v.kontrol} pravidel</div>
    <table><tr><th>Pravidlo</th><th>Standard</th><th>V zadání</th></tr>${radky}</table>${nabidka}</div>`;
}

/* Karta s režimem sekce (20. 8. 2026, zadání J. V.).
 *
 * Volba zobrazit / skrýt / srolovat byla do 20. 8. jen u sekcí UVNITŘ tabulky
 * kalkulace (řádek tr.sechd). Karty jako „Příplatkové položky" nebo „Detail
 * mezivýpočtů" ji neměly — přitom jsou to z pohledu obchodníka úplně stejné
 * bloky a admin je potřebuje řídit stejně. Tahle obálka nad card() jim ji dává:
 * v nadpisu je pro admina týž `<select class="sekce-rezim">`, skrytá karta se
 * obchodníkovi nekreslí a srolovaná se otevře kliknutím na nadpis (mechanika
 * card(closed) zůstává).
 *
 * `event.stopPropagation()` u selectu je nutné: nadpis karty sám o sobě
 * sbaluje a rozbaluje, takže bez něj by každá změna volby kartu i překlopila. */
function kartaRezim(oblast, sekceKey, title, inner, id = '', closed = false, navic = '') {
  const rezim = sekceRezim(oblast, sekceKey);
  if (rezim === 'skryt') return '';
  const vpravo = jeAdmin() ? sekceRezimSelect(oblast, sekceKey)
    : (rezim === 'srolovat' ? sekceRozbalBtn(oblast, sekceKey) : '');
  /* `navic` = prvek v nadpisu vlevo od výběru zobrazení (VS #570: Počet
   * variant šachet, Počet kusů); prázdný = nadpis jako dosud. */
  const nadpis = `<span style="flex:1">${title}</span>` + (navic || '')
    + (vpravo ? `<span onclick="event.stopPropagation()" style="font-weight:400">${vpravo}</span>` : '');
  /* `closed` = karta je ve výchozím stavu sbalená i bez volby „srolovat"
   * (Dimenze profilů, 19. 8. 2026); ruční rozbalení nadpisem platí dál. */
  const zavreno = kartaZavrena(id, sekceSbalena(oblast, sekceKey) || closed);
  return `<div class="card ${zavreno ? 'closed' : ''}"${id ? ` id="${id}"` : ''}>
    <h2 onclick="kartaPrepni(this)"
      style="display:flex;align-items:center;gap:12px">${nadpis}</h2>
    <div class="body">${inner}</div></div>`;
}

/* Krátké názvy kotev v liště PROJ (zadání z 29. 7. 2026). Mapuje se přes `key`
 * sekce, ne přes pořadí – kdyby se sekce někdy prohodily nebo přibyla nová,
 * kotvy se nerozjedou a chybějící klíč prostě spadne zpátky na název sekce.
 * Názvy samotných karet sekcí zůstávají beze změny. */
const KOTVY_PROJ = {
  zamereni: 'Zaměření', studie: 'Studie', projednani: 'Projednání studie',
  dpz: 'DPZ', ic: 'IČ', dps: 'DPS', ezc: 'EZC',
  kolaudace: 'Kolaudace', geodet: 'Geodetické zaměření',
};

/* ---------- klouzající lišta kalkulací (OCK i PROJ) ----------
 * Duplikáty Zpět/Znovu (třídy jsHistZpet/jsHistZnovu drží historie.js
 * ve stejném stavu jako tlačítka ve vrchní liště) + kotvy na sekce dané
 * záložky. Lišta je position:sticky, proto stojí ZA kartou hlavičky,
 * ne v ní – .card má overflow:hidden a sticky by uvnitř nefungovalo. */
function kalkLista(ock) {
  /* Třetí prvek = klíč režimu sekce (a u sekcí tabulky i karta, ve které
   * leží). Kotva na SKRYTOU sekci by obchodníkovi ukazovala do prázdna
   * a prozrazovala, že tam něco je — proto z lišty zmizí i ona (23. 9. 2026). */
  const chips = ock
    ? [['ock-zadani', 'Zadání šachty', ['zadani']], ['ock-profily', 'Dimenze profilů', ['profily']],
       ['ock-prace', 'Práce a režie', ['prace']], ['ock-kalkulace', 'Cenová kalkulace', ['kalkulace']],
       ['ock-sek-hrubaOck', 'Hrubá OCK', ['kalkulace', 'hrubaOck']], ['ock-sek-oplasteni', 'Opláštění', ['kalkulace', 'oplasteni']],
       ['ock-sek-volitelne', 'Volitelné', ['kalkulace', 'volitelne']], ['ock-sek-rezie', 'Režie', ['kalkulace', 'rezie']],
       ['ock-priplatky', 'Příplatky', ['priplatky']], ['ock-sleva', 'Sleva', ['sleva']], ['ock-nabidka', 'Cenová nabídka', ['nabidka']]]
        .filter(([, , kl]) => kl.every(k => sekceRezim('ock', k) !== 'skryt'))
    : PJ.sekce.map((s, i) => ['proj-sek-' + i, KOTVY_PROJ[s.key] || s.nazev, s.key])
        .filter(([, , k]) => sekceRezim('proj', k) !== 'skryt')
        .concat([['proj-sleva', 'Sleva'], ['proj-souhrn', 'Souhrn'], ['proj-nabidka', 'Cenová Nabídka']]);
  return `<div class="kalk-lista noprint">
    <button class="hist2 jsHistZpet" disabled onclick="historieZpet()">↶ Zpět</button>
    <button class="hist2 jsHistZnovu" disabled onclick="historieZnovu()">↷ Znovu</button>
    <span class="odd"></span>
    ${chips.map(([id, t]) => `<a class="dv-kotva" href="#${id}">${esc(t)}</a>`).join('')}
    <span style="margin-left:auto;display:inline-flex;gap:8px;align-items:center">${
      typeof variantaStavPill === 'function' ? variantaStavPill() : ''}${
      typeof standardPill === 'function' ? standardPill() : ''}</span>
  </div>`;
}

/* ---------- sdílená hlavička: zakázka + přepínač otevřené varianty ----------
 * Zobrazuje se na začátku záložek Kalkulace OCK i Kalkulace PROJ, aby byl
 * kontext (jaká zakázka a která varianta se počítá) vždy na očích.
 * Kompletní správa a přehled variant zůstává v záložce „Přehled cenových nabídek". */
/* ---------- Stav Pipedrive (P1, rozhodnutí J. V. 22. 10. 2026) ----------
 * Úplně nahoře v pravém sloupci sdílené hlavičky (OCK i PROJ): štítek v barvě
 * stavu u popisku + pole stejné šířky jako ostatní. JEN KE ČTENÍ PRO VŠECHNY
 * (select je vždy disabled, nic nezapisuje), vidí ho každý, nic neovlivňuje
 * (cena, zámek, SoD, export filtry). Stav plní server (/api/pd/stav při
 * otevření zakázky, pdStavObnovUI v online_ui.js). Žádný šedý text pod polem.
 * Třída štítku jen z výčtu; text i čas jdou přes esc(). */
const PD_STAV_PILL = { open: 'pd-open', lost: 'pd-lost', won: 'pd-won', deleted: 'pd-deleted' };
function pdStavRadek(zak) {
  const maDeal = typeof ctrlPdDealIdNorm === 'function' && !!ctrlPdDealIdNorm(zak && zak.pdDealId);
  const st = (maDeal && typeof pdStavNorm === 'function') ? pdStavNorm(zak.pdStav) : null;
  const trida = (st && Object.prototype.hasOwnProperty.call(PD_STAV_PILL, st.status)) ? PD_STAV_PILL[st.status] : 'mut';
  const nazev = st ? PD_STAV_TEXT[st.status] : '';
  const stitek = st ? nazev : (maDeal ? 'neznámý' : 'nepropojeno');
  const pole = !maDeal ? '— zakázka nemá deal —' : (st ? nazev : '— stav zatím neznámý —');
  const kdy = (st && typeof ctrlDenPraha === 'function') ? ctrlDenPraha(st.nacteno) : '';
  const titul = 'stav obchodu v Pipedrive — jen ke čtení, mění se v Pipedrive'
    + (kdy ? ' (načteno ' + kdy + ')' : '');
  /* K40c #581: „Opravit firmu v Pipedrive“ i u řádku stavu (autor a administrátor). */
  const oprava = (maDeal && typeof pdVazbaOpravaTlacitko === 'function') ? pdVazbaOpravaTlacitko(zak, pdVazbaZivaUI(zak)) : '';
  /* VZ-E5b: organizace dealu = vítězný zákazník (jen VZ ZAP + víc zákazníků, jinak ''). */
  const vzOrg = typeof vzOrgVitezHtml === 'function' ? vzOrgVitezHtml(zak) : '';
  return `<div class="row pd-stav-radek"><label>Stav Pipedrive<span class="pill ${trida}" style="margin-left:12px">${esc(stitek)}</span></label>
    <select class="pd-stav${maDeal ? '' : ' bez-dealu'}" disabled title="${esc(titul)}"><option selected>${esc(pole)}</option></select></div>${
    vzOrg}${oprava ? `<div class="row"><label></label>${oprava}</div>` : ''}`;
}

function zakazkaHlavicka(ock) {
  const akt = aktivniVarianta(ZAK), rid = ridiciVarianta(ZAK);
  zajistiProjHlavicku(ZAK);   // starší zakázka hlavičku PROJ ještě nemá – doplní se
  /* VZ-F1 (VZ-N2): u víc zákazníků jen varianty otevřeného zákazníka. */
  const opts = ((typeof vzVariantyHlavicka === 'function' && vzVariantyHlavicka()) || ZAK.varianty).map(v =>
    `<option value="${esc(v.id)}" ${v.id === akt.id ? 'selected' : ''}>${esc(v.nazev)}${v.ridici ? ' · řídící' : ''}</option>`).join('');
  const txt = (path, label, pill) => `<div class="row"><label>${label}${pill || ''}</label>
    <input type="text" value="${esc(get(path))}" onchange="set('${escJs(path)}', this.value)"${
      typeof zamekZakAttr === 'function' ? zamekZakAttr(path) : ''}></div>`;

  /* Pole „Zákazník" našeptává z kartotéky i z rejstříku zakázek (22. 8. 2026,
   * zadání J. V.). `kde` je 'ock' nebo 'proj' — obě hlavičky jsou v dokumentu
   * zároveň, takže box potřebuje vlastní id. Zapisuje se přes onchange jako
   * dosud; našeptávač jen nabízí, nic nevyplňuje sám. */
  /* Pole Zákazník s našeptávačem. Od 22. 8. 2026 se výběrem (i ručním
   * dopsáním celého jména) dotáhnou z kartotéky i prázdné údaje hlavičky —
   * kontaktní osoba, IČO, adresa, zástupci. Vyplněné pole se nepřepisuje,
   * na to je tlačítko „Vybrat z databáze zákazníků". Kartotéka se při
   * prvním kliknutí do pole doptá serveru, jinak by našeptávač nabízel jen
   * jména z dřívějších zakázek a dotahovat by neměl z čeho. */
  /* VZ-E1 #600: tlačítko „Přidat zákazníka" stojí ZA popiskem (po jeho
   * odebrání je řádek znak po znaku jako dřív); hodnota a zmrazení podle
   * otevřeného zákazníka (vzCesta — u řídícího beze změny). */
  const vzC = p => (typeof vzCesta === 'function' ? vzCesta(p) : p);
  const zakaznikRow = (kde) => `<div class="row"><label>Zákazník</label>${typeof vzPridatTlacitko === 'function' ? vzPridatTlacitko(kde) : ''}
    <span class="nasept-wrap" style="flex:1"><input type="text" style="width:100%" autocomplete="off"
      value="${esc(get(vzC('ZAK.objednatel')))}"${typeof zamekZakAttr === 'function' ? zamekZakAttr(vzC('ZAK.objednatel')) : ''}${typeof vzPoleAttr === 'function' ? vzPoleAttr(vzC('ZAK.objednatel')) : ''}
      title="Při psaní se nabízejí zákazníci z databáze a z dřívějších zakázek. Výběrem se doplní prázdná pole hlavičky (kontaktní osoba, IČO, adresa); už vyplněné údaje zůstanou a celou hlavičku přepíše tlačítko „Vybrat z databáze zákazníků“."
      onchange="if(typeof naseptavacZakVyber==='function')naseptavacZakVyber(this.value,'${kde}'); else set('ZAK.objednatel', this.value)"
      oninput="naseptavacZakKresli('${kde}', this.value)"
      onfocus="if(typeof zakazniciNactiProNaseptavac==='function')zakazniciNactiProNaseptavac(); naseptavacZakKresli('${kde}', this.value)"
      onblur="naseptavacZakSchovej('${kde}')"
      onkeydown="if(event.key==='Escape')naseptavacZakSchovej('${kde}')">
    <span class="nasept-box" id="naseptBoxZak_${kde}" style="display:none"></span></span></div>`;

  /* Kontrola duplicit (19. 8. 2026): číslo i název se porovnávají s online
   * rejstříkem zakázek; kolize svítí štítkem hned u pole, kde se opravuje.
   * Tvrdá pojistka je na serveru (cizí zakázku pod stejným číslem odmítne). */
  const dup = (typeof zakazkaDuplicita === 'function' && typeof ONLINE_STAV !== 'undefined')
    ? zakazkaDuplicita(ZAK, ONLINE_STAV.rejstrik, ONLINE_STAV.soubor)
    : { cislo: '', nazevAkce: '' };
  const dupPill = (soubor, co) => !soubor ? '' : `<span class="pill warn" style="margin-left:12px"
    title="Stejné ${co} už má uložená zakázka ${esc(soubor)}. Server uložení pod cizím číslem odmítne — zvolte vlastní.">duplicitní</span>`;
  const dupCislo = dupPill(dup.cislo, 'číslo nabídky');
  const dupNazev = dupPill(dup.nazevAkce, 'název akce');

  /* Hlavička je od 19. 8. 2026 JEDNA SPOLEČNÁ pro OCK i PROJ (zadání J. V.:
   * „prostě je to stejná hlavička jako v OCK… to že svítí stejná hlavička
   * v obou kalkulacích není problém"). Obě kalkulace čtou i píší tatáž pole
   * ZAK.* — obchodník v každé záložce jen počítá odpovídající část. */

  /* IČO objednatele (zadání z 30. 7. 2026) – v hlavičce stojí mezi kontaktní
   * osobou a sazbou DPH. Vedle popisku svítí štítek, když je vyplněné IČO
   * neplatné podle kontrolní číslice. NEBLOKUJE se nic: pole jde uložit
   * i s chybou a nabídka se z něj vytiskne. Stejná chyba se objeví i v panelu
   * kontrol (#33) – tady je hned u pole, kde se opravuje. */
  const icoRow = (path, kdeAres) => {
    const h = get(path);
    const spatne = (typeof icoVyplneno === 'function') && icoVyplneno(h) && !icoPlatne(h);
    const pill = spatne ? `<span class="pill warn" style="margin-left:12px"
      title="osm číslic a kontrolní číslice nesedí – zkontrolujte překlep">neplatné IČO</span>` : '';
    /* Pod polem stojí dotaz do rejstříku (#10). Je to nabídka, ne krok
     * v postupu – hlavička se dá vyplnit ručně a nabídka odejde i tak. */
    const kde = kdeAres || (path.indexOf('projHlavicka') >= 0 ? 'proj' : 'ock');
    /* Vedle ARES stojí od 20. 8. 2026 cesta do databáze zákazníků (#162):
     * u zákazníka, kterého už jednou někdo vyplnil, se všechno přenese
     * jedním kliknutím. Je to nabídka, ne krok v postupu — hlavička se dá
     * pořád vyplnit ručně. */
    /* Tlačítka databáze zákazníků stojí od 21. 8. 2026 v TÉMŽE řádku jako
     * „Najít firmu v ARES" (zadání J. V.) — jsou to tři varianty jedné věci:
     * odkud vzít údaje o firmě. Na vlastním řádku pod ARES vypadala jako
     * něco jiného a odsouvala datum o kus níž. */
    /* Řádek „odkud vzít údaje o firmě" (21. 8. 2026, zadání J. V.):
     * VŠECHNA tři tlačítka v jednom řádku, v pořadí databáze → uložit → ARES,
     * zarovnaná zleva s popiskem „IČO zákazníka" a zprava s koncem pole IČO.
     * Proto vlastní řádek s `justify-content:space-between`, ne mřížka .row
     * s prázdným popiskem — ta začínala až u pole a tlačítka se lámala. */
    /* Tlačítka databáze zákazníků se kreslí VŽDY (22. 8. 2026, hlášeno
     * J. V.: „v offline html se nám nezobrazují"). Databáze žije na
     * serveru, takže bez přihlášení fungovat nemůžou — ale zmizelé
     * tlačítko vypadá jako chyba. Zhasnuté tlačítko s důvodem v bublině
     * říká pravdu: funkce existuje, jen tady není k dispozici. */
    const zakMozne = typeof zakazniciMozne === 'function' && zakazniciMozne();
    const zakDuvod = zakMozne ? ''
      : (typeof onlineMozne === 'function' && !onlineMozne()
        ? ' — databáze zákazníků žije na serveru; v souboru spuštěném z disku není dostupná'
        : ' — nejdřív se přihlaste k databázi (Nastavení → Databáze a zálohy)');
    const zakVyp = zakMozne ? '' : ' disabled';
    /* Tlačítka jsou od 22. 8. 2026 v OBOU hlavičkách (zadání J. V.: „tato
     * funkce má být přístupná i v kalkulaci proj"). Hlavička je jedna
     * společná — obě kalkulace čtou a píší tatáž pole ZAK.* —, takže
     * omezení na OCK nedávalo smysl: kdo zakládal zakázku z Kalkulace PROJ,
     * musel kvůli zákazníkovi přepnout do OCK. */
    const zakDbBtns = `<button class="mini noprint"${zakVyp} onclick="prepniTab('zakaznici')"
           title="vybrat zákazníka z databáze — přenese hlavičku i kontakty do krycích listů${esc(zakDuvod)}"
           >Vybrat z databáze zákazníků</button>
         <button class="mini noprint"${zakVyp} onclick="zakaznikZeZakazkyUI()"
           title="uložit údaje z téhle hlavičky jako novou kartu zákazníka${esc(zakDuvod)}">Uložit jako zákazníka</button>`;
    const aresBtns = (typeof aresRadek === 'function') ? aresRadek(kde, false, zakDbBtns) : zakDbBtns;
    return `<div class="row"><label>IČO zákazníka${pill}</label>
      <input type="text" value="${esc(h)}" placeholder="8 číslic"${typeof zamekZakAttr === 'function' ? zamekZakAttr(path) : ''}${typeof vzPoleAttr === 'function' ? vzPoleAttr(path) : ''}
        title="IČO zákazníka; přebírá ho krycí list. Prázdné pole se nikde nehlásí."
        onchange="set('${escJs(path)}', this.value)"></div>${aresBtns}`;
  };

  // indikátor řídící varianty přímo za popiskem „Otevřená varianta" (odsazený)
  /* Stav Pipedrive úplně nahoře v pravém sloupci (P1) — OCK i PROJ. */
  const pdStavRow = pdStavRadek(ZAK);
  const ridiciPill = `<span class="pill ${akt.ridici ? '' : 'mut'}" style="margin-left:12px" title="řídící = aktuálně platná varianta pro nabídku">${akt.ridici ? '✓ řídící' : 'není řídící'}</span>`;
  const variantaRow = `<div class="row"><label>Otevřená varianta${ridiciPill}</label>
    <select class="cteni-ok" onchange="varAktivuj(this.value)" title="přepnout počítanou variantu">${opts}</select></div>`;
  /* PR #563: u prodané zakázky je řídící prodaná varianta — tlačítko se
   * nenabízí, místo něj krátké vysvětlení (uvolní ho odemčení prodeje). */
  const ridiciZamceno = (!akt.ridici && typeof prodRidiciZamceno === 'function') ? prodRidiciZamceno(ZAK, akt.id) : '';
  const ridiciBtn = akt.ridici ? '' : ridiciZamceno
    ? `<div class="row"><label></label><span class="note noprint" data-pr-ridici="1" title="${esc(ridiciZamceno)}">řídící je prodaná varianta „${esc(rid.nazev)}"</span></div>`
    : `<div class="row"><label></label><button class="mini noprint" onclick="varRidici('${escJs(akt.id)}')">nastavit jako řídící (platná je „${esc(rid.nazev)}")</button></div>`;
  /* T1 (rozhodnutí J. V. 18. 11. 2026): u 2+ zákazníků se ZAPNUTOU funkcí
   * nahrazuje tlačítko výběr „Řídící varianta" a „Řídící zákazník" a pod
   * Stavem Pipedrive přibude blok, když organizace dealu nesedí na řídícího
   * (vice_zakazniku_ui.js). Jinak null — hlavička znak po znaku jako dřív. */
  const t1 = typeof vzT1Hlavicka === 'function' ? vzT1Hlavicka() : null;
  /* Model 1 je od 24. 9. 2026 zmrazený (#332): ne-administrátor ho v nabídce
   * nemá. U zakázky, která v něm už je, vidí „Model 1 (zmrazený)" a může ji
   * převést na Model 2; administrátor přepíná jako dřív. */
  /* VS #570: u víc šachet se na Model 1 přepnout nedá (pojistka v set()). */
  const vsM1Zakazano = OCK.fixes && typeof rezimViceSachet === 'function' && rezimViceSachet(OCK);
  const rezimRow = (jeAdmin() || !OCK.fixes) ? `<div class="row"><label>Režim výpočtu</label>
    <select class="rezim-vypoctu" onchange="set('OCK.fixes', this.value==='fix')" title="${jeAdmin()
      ? 'přepnutí Model 2 – opravený / Model 1 – 1:1 jako Excel (Model 1 je zmrazený, přepnout na něj smí jen administrátor)'
      : 'zakázka se počítá zmrazeným Modelem 1 — převést na Model 2 lze, zpět ne'}">
      <option value="fix" ${OCK.fixes ? 'selected' : ''}>Model 2 – opravený</option>
      <option value="compat" ${!OCK.fixes ? 'selected' : ''}${vsM1Zakazano ? ' disabled' : ''}>Model 1 – 1:1 jako Excel${jeAdmin() ? '' : ' (zmrazený)'}${vsM1Zakazano ? ' (jen jedna šachta)' : ''}</option></select></div>`
    : `<div class="row"><label>Režim výpočtu</label><div><span class="pill rezim-vypoctu" title="Model 1 je zmrazený; nové nabídky se počítají Modelem 2">Model 2 – opravený</span></div></div>`;
  const datumRow = `<div class="row na-konec"><label>Datum vytvoření</label>
    <input type="date" value="${esc(ZAK.datum)}" onchange="set('ZAK.datum', this.value)"></div>`;

  // globální přirážka (admin) + DPH ve světlých polích 2. sloupce
  /* Globální přirážka je nákladové číslo — kdo ji vidí, dopočítá si z ceny
   * náklad. Proto se řídí právem `pole.prirazka` a řádek se nekreslí vůbec;
   * dřívější třída `admin-only` uměla jen „admin / neadmin", ne přidělení roli. */
  const prirazkaRow = !smiZobrazit('pole.prirazka') ? '' : `<div class="row"><label>Globální přirážka</label>
    <span class="pct-wrap"><input ${CISLO_POLE} step="1" value="${Math.round(C.marze * 10000) / 100}" onchange="set('C.marze', (+this.value) / 100)"> %</span></div>`;

  /* ---------- řada ceníku: ČR / Zahraničí (#181, 31. 8. 2026) ----------
   * Zadání J. V.: „v pravém rohu hlavičky přepínač ČR / Zahraničí, který se
   * bude jemně podbarvovat a definovat výpočet v tuzemských nebo zahraničních
   * cenách." Stojí vedle režimu výpočtu a globální přirážky — je to volba
   * k zakázce, ne nastavení programu. Zahraniční režim podbarví celou
   * hlavičku, aby se zakázka poznala i letmým pohledem.
   *
   * Volba patří VARIANTĚ: jde tak postavit tuzemskou a zahraniční variantu
   * téže nabídky vedle sebe. Nová zakázka i nová varianta začínají tuzemsky. */
  const radaTed = (typeof cenikRadaVarianty === 'function')
    ? cenikRadaVarianty(akt.data) : 'cr';
  const radaRow = (typeof CENIK_RADY === 'undefined') ? '' : `<div class="row"><label>Ceník</label>
    <span class="rada-prep">${CENIK_RADY.map(r => `<button type="button"
      class="${radaTed === r.id ? 'on' : ''}${r.id === 'zahr' ? ' zahr' : ''}"
      title="${esc(r.popis)} — přepnutí se nejdřív zeptá a ukáže, čeho se dotkne"
      onclick="cenikRadaPrepniUI('${escJs(r.id)}')">${esc(r.nazev)}</button>`).join('')}</span></div>`;
  /* Kurz je společný pro obě řady (rozhodnutí J. V.), u zahraniční zakázky
   * se ale ukazuje — ať je vidět, s čím se bude počítat cizojazyčná nabídka.
   *
   * MĚNIT ho smí jen ten, kdo smí do ceníku (3. 9. 2026, zadání J. V.:
   * „obchodníkům odeber možnost editovat kurz"). Je to ceníková hodnota
   * jako každá jiná — kdyby ji přepsal obchodník v hlavičce, rozejde se
   * celá zahraniční nabídka s ceníkem a nikde by to nebylo vidět. Ostatní
   * ho vidí jako text, aby věděli, s čím dokument počítá. */
  const kurzEd = smiZobrazit('tab.cenik');
  const kurzRow = (radaTed !== 'zahr' || !smiZobrazit('pole.prirazka')) ? ''
    : `<div class="row"><label>Kurz pro nabídku</label>
       <span class="pct-wrap">${kurzEd
        ? `<input ${CISLO_POLE} step="0.01" value="${esc(C.kurzEurKc || 0)}"
         title="kurz z ceníku; v dokumentu se neukazuje, jen se jím převádí"
         onchange="set('C.kurzEurKc', +this.value)">`
        : `<b title="kurz z ceníku – mění se v Ceníku OCK, sekce CIZÍ MĚNA">${esc(C.kurzEurKc || 0)}</b>`} Kč/€</span></div>`;
  /* Sazby DPH jsou od 1. 9. 2026 PŘEDVOLBY Z CENÍKU (zadání J. V.: „přidej do
   * obou ceníků sekci DPH … a samozřejmě je potřebujeme editovat, kdyby se
   * změnil zákon"). Nabídka v hlavičce se tedy skládá z ceníku; sazba samotné
   * zakázky zůstává zakázkovou hodnotou a zveřejnění ceníku ji nepřepíše
   * (#177). Prázdná nebo nulová předvolba znamená nenastaveno a platí dnešní
   * zákonná sazba — jinak by po nasazení z vynulovaného repozitáře nabízela
   * hlavička samé nuly. */
  const dphPredvolby = (c, dnesniSazba) => {
    const v = (klic, zaklad) => (typeof cenikVychozi === 'function')
      ? cenikVychozi(c, klic, zaklad) : zaklad;
    const nula = (c && typeof c.dphNulova === 'number' && c.dphNulova > 0) ? c.dphNulova : 0;
    return [
      { h: v('dphZakladni', 0.21), l: 'základní' },
      { h: v('dphSnizena', 0.12), l: 'snížená' },
      { h: nula, l: 'bez DPH' },
    ].concat((dnesniSazba != null && ![v('dphZakladni', 0.21), v('dphSnizena', 0.12), nula]
      .some(x => Math.abs(x - dnesniSazba) < 1e-9))
      ? [{ h: dnesniSazba, l: 'vlastní sazba zakázky' }] : []);
  };
  /* Bez klíče v popisku schválně: hlavička má pevné rozvržení a klíč v tomhle
   * řádku posunul „Datum vytvoření" o čtyři pixely (chytil overit_lista.mjs).
   * Vazba je zřejmá z ceníku, kde sekce SAZBY DPH klíče nese. */
  /* Na konci sloupce (`na-konec`, P2 23. 10. 2026, oprava z větve
   * claude/eager-carson-1xznt2) jako datum vytvoření: od řádku „Stav
   * Pipedrive" bývá nejvyšší třetí sloupec a u zahraniční zakázky s kurzem
   * by datum sjelo o 38 px pod úroveň sazby DPH. */
  const dphSelect = (cesta, c, sazba) => `<div class="row na-konec"><label>Sazba DPH</label>
    <select onchange="set('${escJs(cesta)}', +this.value)"${typeof zamekDphAttr === 'function' ? zamekDphAttr(cesta) : ''}>${dphPredvolby(c, sazba).map(o =>
      /* Sazba ze zakázky jde do value jen jako ČÍSLO (B69, 24. 9. 2026):
       * uložená zakázka může nést v sazbě řetězec s HTML. */
      `<option value="${esc(+o.h || 0)}" ${Math.abs((+sazba || 0) - (+o.h || 0)) < 1e-9 ? 'selected' : ''}>${
        Math.round((+o.h || 0) * 10000) / 100} % ${esc(o.l)}</option>`).join('')}</select></div>`;
  const dphRow = dphSelect('C.dph', C, C.dph);
  // PROJ má vlastní sazbu DPH (ceník PROJ) – projekční práce bývají v jiné sazbě než stavební část
  /* Předvolby DPH bere projekce z ceníku OCK (2. 9. 2026: jeden zdroj pravdy).
   * Vybraná sazba zůstává projekci vlastní — `PC.dph`. */
  const dphRowProj = dphSelect('PC.dph', C, PC.dph);
  /* datumRowProj zanikl 19. 8. 2026 — hlavička je jedna společná (ZAK.datum). */

  /* Globální přirážka PROJ (zadání 31. 7. 2026) – stejné místo i chování jako
   * v hlavičce OCK. Do 31. 7. se nastavovala jen v záložce Ceník nákladů PROJ,
   * takže při počítání nabídky nebyla vidět a nikdo si jí nevšiml. */
  const prirazkaRowProj = !smiZobrazit('pole.prirazka') ? '' : `<div class="row"><label>Globální přirážka</label>
    <span class="pct-wrap"><input ${CISLO_POLE} step="1" value="${Math.round(PC.marze * 10000) / 100}" onchange="set('PC.marze', (+this.value) / 100)"> %</span></div>`;

  /* #17 – varianta převzatá z historické kalkulace nese větu o původu.
   * Bez ní by se po pár dnech nedalo poznat, že se nepočítalo od nuly, a
   * hlavně kterým ceníkem se počítalo. */
  const puvodVeta = (typeof puvodPopis === 'function') ? puvodPopis(akt) : '';
  const puvodRadek = puvodVeta ? `<div class="zak-puvod noprint">⤺ ${esc(puvodVeta)}</div>` : '';
  /* Načíst, Nová zakázka, Přehled i přepínač varianty nesou třídu cteni-ok:
   * v režimu čtení (zámek okna) zůstávají živé, protože nic nezapisují — bez
   * ní by je CSS .cteni-zamceno vypnulo spolu s poli (hlášení J. V. 7. 9. 2026:
   * „nemůžu načíst starou ani otevřít novou").
   *
   * Tlačítko „↩ Historická kalkulace…" (okno archivu, #17) bylo 13. 10. 2026
   * na pokyn J. V. odstraněno („Myslím, že už k ničemu není."). Varianty, které
   * jím dřív vznikly, si původ nesou dál (v.puvod → puvodPopis, značka ⤺). */

  /* Tlačítko „Převzít údaje z hlavičky OCK/PROJ" v liště obou kalkulací bylo
   * 5. 8. 2026 na pokyn zrušeno. Lišta kalkulace má nést jen to, co se dělá
   * pořád (uložit / načíst / nová zakázka, varianty), ne jednorázový úkon při
   * zakládání zakázky. Přenos hlavičky zůstal tam, kde se hlavičky vyplňují —
   * v Přehledu cenových nabídek u karty „Zakázka – hlavička PROJ“. */

  if (!ock) {   // Kalkulace PROJ – vlastní, na OCK nezávislá hlavička
    // Režim výpočtu se zde záměrně nezobrazuje: řídí ho engine OCK (vypocet),
    // nikoli vypocetProj, a nastavuje se v Kalkulaci OCK. Globální přirážka PROJ
    // (PC.marze) naopak od 31. 7. 2026 v hlavičce je – stejně jako v OCK –,
    // aby byla vidět při počítání nabídky; sazby zůstávají v Ceníku nákladů PROJ.
    const inner = `<div class="zak-head">
        <div class="zak-head-col">
          ${txt('ZAK.cislo', 'Číslo nabídky (CN)', dupCislo)}${txt('ZAK.nazevAkce', 'Název akce', dupNazev)}${txt('ZAK.adresa', 'Adresa stavby')}${datumRow}
        </div>
        <div class="zak-head-col">
          ${typeof vzPrepinacRadek === 'function' ? vzPrepinacRadek('proj') : ''}${zakaznikRow('proj')}${txt(vzC('ZAK.kontakt'), 'Kontaktní osoba')}${icoRow(vzC('ZAK.ico'), 'proj')}${dphRowProj}
        </div>
        <div class="zak-head-col">${pdStavRow}${t1 ? t1.blok : ''}${variantaRow}${t1 ? t1.radky : ridiciBtn}${prirazkaRowProj}</div>
      </div>${typeof vzFormularBlok === 'function' ? vzFormularBlok('proj') : ''}${puvodRadek}
      <div class="zak-cena noprint">
        ${zakTrojice()}
        <span class="zak-cena-del"></span>
        <button class="mini" onclick="varNova()">+ Nová varianta (kopie otevřené)</button>
        <button class="mini cteni-ok" onclick="prepniTab('zakazka')">Přehled cenových nabídek →</button>${typeof pdNavazatTlacitko === 'function' ? pdNavazatTlacitko(ZAK) : ''}
      </div>${zakUlozeniRadek()}`;
    return `<div class="card zak-bar${radaTed === 'zahr' ? ' rada-zahr' : ''}${
      (typeof zamekCteniJe === 'function' && zamekCteniJe()) ? ' cteni-zamceno' : ''}">
        <div class="zak-bar-h">Zakázka a varianta${radaTed === 'zahr'
          ? ' <span class="rada-stitek">zahraniční ceník</span>' : ''}</div>
        <div class="body">${typeof pdVazbaUpozorneni === 'function' ? pdVazbaUpozorneni(ZAK) : ''}${inner}</div></div>`
      + kalkLista(false);
  }

  const inner = `<div class="zak-head">
      <div class="zak-head-col">
        ${txt('ZAK.cislo', 'Číslo nabídky (CN)', dupCislo)}${txt('ZAK.nazevAkce', 'Název akce', dupNazev)}${txt('ZAK.adresa', 'Adresa stavby')}${datumRow}
      </div>
      <div class="zak-head-col">
        ${typeof vzPrepinacRadek === 'function' ? vzPrepinacRadek('ock') : ''}${zakaznikRow('ock')}${txt(vzC('ZAK.kontakt'), 'Kontaktní osoba')}${icoRow(vzC('ZAK.ico'), 'ock')}${dphRow}
      </div>
      <div class="zak-head-col">
        ${pdStavRow}${t1 ? t1.blok : ''}${variantaRow}${t1 ? t1.radky : ridiciBtn}${rezimRow}${prirazkaRow}${radaRow}${kurzRow}
      </div>
    </div>${typeof vzFormularBlok === 'function' ? vzFormularBlok('ock') : ''}${puvodRadek}
    <div class="zak-cena noprint">
      ${zakTrojice()}
      <span class="zak-cena-del"></span>
      <button class="mini" onclick="varNova()">+ Nová varianta (kopie otevřené)</button>
      <button class="mini cteni-ok" onclick="prepniTab('zakazka')">Přehled cenových nabídek →</button>${typeof pdNavazatTlacitko === 'function' ? pdNavazatTlacitko(ZAK) : ''}
    </div>${zakUlozeniRadek()}`;
  return `<div class="card zak-bar${radaTed === 'zahr' ? ' rada-zahr' : ''}${
      (typeof zamekCteniJe === 'function' && zamekCteniJe()) ? ' cteni-zamceno' : ''}">
      <div class="zak-bar-h">Zakázka a varianta${radaTed === 'zahr'
        ? ' <span class="rada-stitek">zahraniční ceník</span>' : ''}</div>
      <div class="body">${typeof pdVazbaUpozorneni === 'function' ? pdVazbaUpozorneni(ZAK) : ''}${inner}</div></div>`
    /* VZ-E1 #600: karta Zákazníci zakázky hned pod hlavičkou (před lištou
     * kalkulace, jako v prototypu) — jen u 2+ zákazníků, jinak ''. */
    + (typeof vzKarta === 'function' ? vzKarta('ock') : '')
    + (typeof vzPoznamkaKarta === 'function' ? vzPoznamkaKarta('ock') : '')   // T1: náhled poznámky dealu (jen ZAP + 2+)
    + kalkLista(true);
}

/* Ruční přenos hlavičky mezi OCK a PROJ. Ptá se, jen pokud by přepsal
 * neprázdná a odlišná pole – pak vypíše, kterých se to týká. */
async function zakHlavickaKopiruj(smer) {
  const doProj = smer === 'doProj';
  const cil = doProj ? 'Kalkulace PROJ' : 'Kalkulace OCK';
  const zdroj = doProj ? 'Kalkulace OCK' : 'Kalkulace PROJ';
  if (zakazkaHlavickyShodne(ZAK)) {
    hlaska('Obě hlavičky už mají shodné údaje – není co přenášet.');
    return;
  }
  const nazvy = { cislo: 'Číslo nabídky', nazevAkce: 'Název akce', adresa: 'Adresa stavby',
                  objednatel: 'Zákazník', kontakt: 'Kontaktní osoba',
                  ico: 'IČO zákazníka', datum: 'Datum vytvoření' };
  const kolize = zakazkaHlavickaKolize(ZAK, smer);
  if (kolize.length && !await potvrd('Přenést údaje z hlavičky ' + zdroj + ' do hlavičky ' + cil + '?\n\n'
      + 'Přepíše se ' + kolize.length + ' již vyplněné pole:\n· '
      + kolize.map(k => nazvy[k] || k).join('\n· ')
      + '\n\nPo přenosu můžete kterékoli pole ručně upravit.')) return;
  zakazkaKopirujHlavicku(ZAK, smer);
  render();
}
/* Štítek režimu výpočtu v hlavičce (#2).
 * Výchozí režim je fixes:false, tedy 1:1 se šablonou v Excelu VČETNĚ jejích
 * osmi zdokumentovaných chyb. To je záměr (čísla musí sedět se starými
 * nabídkami), ale z obrazovky to dřív nešlo poznat – štítek psal jen
 * „kompatibilní s Excelem", což zní jako přednost, ne jako varování.
 * Proto je teď režim 1:1 označený oranžově a s vysvětlením v tooltipu.
 * Obnovuje se z render(), ne z renderOutputs(): kdyby výpočet spadl na chybě
 * v zadání, renderOutputs skončí předčasně a štítek by zůstal viset na
 * předchozí hodnotě – tedy lhal by přesně v okamžiku, kdy na tom záleží. */
function renderRezimPill() {
  const el = document.getElementById('rezimPill');
  if (!el) return;
  const opraveno = !!(OCK && OCK.fixes);
  el.textContent = opraveno ? 'výpočet: Model 2 – opravený' : 'výpočet: Model 1 – 1:1 jako Excel (vč. jeho chyb)';
  el.className = 'pill' + (opraveno ? '' : ' warn');
  el.title = opraveno
    ? 'Model 2 – opravený režim: odstraněny známé chyby vzorců v šabloně. Výsledky se mohou lišit od starých nabídek počítaných v Excelu.'
    : 'Model 1 – režim shody s Excelem: vzorce se chovají přesně jako šablona VZOR, včetně jejích osmi zdokumentovaných chyb. Vhodné pro porovnání se staršími nabídkami. Přepnout lze v hlavičce kalkulace.';
}

/* Hlídka nasazené verze (19. 8. 2026): otevřená stránka × verze na serveru.
 * Serverovou verzi plní online_ui ze sondy /api/zdravi (při startu a pak
 * každých 10 minut) — porovnání dělá buildVerzeHlaska v build_info.js. */
function renderVerzePill() {
  const el = document.getElementById('verzePill');
  if (!el) return;
  const veta = (typeof buildVerzeHlaska === 'function')
    ? buildVerzeHlaska(typeof buildVerze === 'function' ? buildVerze() : '',
        (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.serverVerze) || '')
    : '';
  el.style.display = veta ? '' : 'none';
  el.textContent = veta;
  el.title = veta ? 'Nasazení nové dávky otevřenou stránku samo nepřekreslí — obnovte ji. '
    + 'Zakázka je uložená online, obnovením o nic nepřijdete.' : '';
  renderVerzeOverlay(veta);
}

/* VYNUCENÉ OBNOVENÍ (8. 9. 2026, zadání J. V.: „při nasazení nové verze bude
 * uživatel nucen provést refresh — nebude možné jakkoliv pracovat s programem,
 * bez toho aby stránku obnovil"). Štítek v hlavičce zůstává, ale nad celou
 * aplikaci se položí překryv, který pustí jen jedno tlačítko. Důvod: na staré
 * stránce se počítá starým jádrem a ukládá starým klientem — a hlášky, které
 * jdou přehlédnout, se přehlížejí (8. 9. se na v8.9.2 pracovalo ještě hodinu
 * po nasazení v8.9.3). Rozpracovaná práce se neztrácí: uložená zakázka je na
 * serveru, neuložené změny drží záloha v prohlížeči (historie.js) a před
 * obnovením se ještě zkusí tiše zapsat. */
/* NEJDŘÍV ULOŽIT, POTOM VYNUTIT OBNOVENÍ (9. 9. 2026, zadání J. V.: „pokud
 * v průběhu práce obchodníka na cenové nabídce dojde k nahrání nové verze
 * buildu, umožni uložit nabídku ve stavu, ve kterém aktuálně je, a teprve
 * potom vynuť refresh… ať se obchodníkovi nic neztratí").
 *
 * Do 9. 9. se rozpracovaná práce ukládala až po kliknutí na „Obnovit
 * stránku". Kdo tlačítko nestiskl (odešel od počítače, zavřel záložku),
 * spoléhal jen na zálohu v prohlížeči. Teď se uloží HNED, jakmile se nová
 * verze objeví, a překryv říká, jak to dopadlo. Tlačítko je do té doby
 * zhasnuté, aby obnovení nepřišlo doprostřed zápisu.
 *
 * Uložení má tři možné konce a všechny se musí říct nahlas: uloženo, nebylo
 * co ukládat (nic rozpracovaného, nepřihlášen, uzamčená varianta), nebo se
 * nepovedlo — pak zůstává záloha v prohlížeči, kterou aplikace po obnovení
 * sama nabídne. */
const VERZE_ULOZ = { stav: '', text: '' };

function verzeUlozDuvod() {
  if (typeof historieNeulozeno !== 'function' || !historieNeulozeno()) return 'nic rozpracovaného';
  if (typeof onlineUloz !== 'function' || typeof ONLINE_STAV === 'undefined') return 'online databáze není k dispozici';
  if (!ONLINE_STAV.ja) return 'nejste přihlášen k online databázi';
  if (!ONLINE_STAV.soubor) return 'zakázka zatím není v databázi (chybí číslo nabídky, nebo se ještě neuložila)';
  if (typeof zamekCteniJe === 'function' && zamekCteniJe()) return 'zakázka je otevřená jen ke čtení';
  return '';
}

function verzeUlozPredObnovou() {
  if (VERZE_ULOZ.stav) return Promise.resolve(VERZE_ULOZ.stav);   // jednou stačí
  const duvod = verzeUlozDuvod();
  if (duvod) {
    VERZE_ULOZ.stav = 'neni-co';
    VERZE_ULOZ.text = duvod === 'nic rozpracovaného'
      ? 'Rozpracované změny nemáte — uložená zakázka je na serveru a obnovením o nic nepřijdete.'
      : 'Uložit teď nejde (' + duvod + '). Rozpracované změny drží záloha v prohlížeči a aplikace je po obnovení nabídne.';
    verzeOverlayPrekresli();      // bez toho by tlačítko zůstalo zhasnuté a text „Zjišťuji…"
    return Promise.resolve(VERZE_ULOZ.stav);
  }
  VERZE_ULOZ.stav = 'uklada';
  VERZE_ULOZ.text = 'Ukládám rozpracovanou nabídku…';
  verzeOverlayPrekresli();
  let p;
  try { p = Promise.resolve(onlineUloz({ tiche: true })); } catch (e) { p = Promise.reject(e); }
  return p.then(ok => {
    VERZE_ULOZ.stav = ok ? 'ulozeno' : 'chyba';
    VERZE_ULOZ.text = ok
      ? 'Rozpracovaná nabídka je uložená v online databázi. Teď můžete stránku obnovit.'
      : 'Uložení se nepovedlo. Změny zůstávají v záloze prohlížeče a aplikace je po obnovení nabídne.';
    return VERZE_ULOZ.stav;
  }).catch(e => {
    VERZE_ULOZ.stav = 'chyba';
    VERZE_ULOZ.text = 'Uložení se nepovedlo (' + ((e && e.message) || e) + '). Změny zůstávají v záloze '
      + 'prohlížeče a aplikace je po obnovení nabídne.';
    return VERZE_ULOZ.stav;
  }).then(stav => { verzeOverlayPrekresli(); return stav; });
}

function verzeOverlayTelo() {
  const cekame = VERZE_ULOZ.stav === 'uklada' || VERZE_ULOZ.stav === '';
  const trida = VERZE_ULOZ.stav === 'chyba' ? 'note warn' : 'note';
  return `<div class="${trida}" id="verze-uloz-stav">${VERZE_ULOZ.stav === 'uklada'
    ? '⏳ ' : (VERZE_ULOZ.stav === 'ulozeno' ? '✓ ' : '')}${esc(VERZE_ULOZ.text || 'Zjišťuji, co je rozpracované…')}</div>
    <div class="btns" style="margin-top:14px">
      <button class="primary" onclick="verzeObnovUI()" ${cekame ? 'disabled' : 'autofocus'}
        title="${cekame ? 'počkejte, než se rozpracovaná nabídka uloží' : 'aplikace se načte v nové verzi'}">Obnovit stránku</button>
    </div>`;
}

function verzeOverlayPrekresli() {
  const box = document.querySelector('#verze-overlay .verze-box .verze-telo');
  if (box) box.innerHTML = verzeOverlayTelo();
}

function renderVerzeOverlay(veta) {
  let ov = document.getElementById('verze-overlay');
  if (!veta) { if (ov) ov.style.display = 'none'; return; }
  const uzStoji = !!ov && ov.style.display === 'flex';
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'verze-overlay';
    ov.className = 'prihlaseni-overlay verze-overlay noprint';
    document.body.appendChild(ov);
  }
  ov.innerHTML = `<div class="prihlaseni-box verze-box" role="dialog" aria-modal="true">
    <h1>Nová verze aplikace</h1>
    <div class="note" style="margin:6px 0 12px">${esc(veta)}</div>
    <div class="note">Dokud stránku neobnovíte, nejde v aplikaci pokračovat — počítalo by se starším
      jádrem a ukládalo starším klientem.</div>
    <div class="verze-telo">${verzeOverlayTelo()}</div></div>`;
  ov.style.display = 'flex';
  /* Uložení se pouští při PRVNÍM zobrazení překryvu, ne při každém překreslení
   * (render() chodí často). Podruhé se vrátí hotový stav. */
  if (!uzStoji) setTimeout(() => { verzeUlozPredObnovou(); }, 0);
}

function verzeObnovUI() {
  const b = document.querySelector('#verze-overlay button');
  if (b) { b.disabled = true; b.textContent = 'Obnovuji…'; }
  /* Uložení už proběhlo při zobrazení překryvu; tohle je pojistka pro případ,
   * že se překryv objevil jinudy nebo se mezitím něco změnilo. */
  return verzeUlozPredObnovou().then(() => { window.location.reload(); return true; });
}

function renderKalkHlavicka() {
  const el = document.getElementById('kalk-hlavicka');
  /* Lišta „jen ke čtení" tu stála do 13. 10. 2026 — od #404 ji nahrazuje
   * jediná žlutá lišta nad záložkami (renderListaZakazky v zamek_ui.js). */
  if (el) el.innerHTML = zakazkaHlavicka(true) + zamekStranyLista('ock');
  zamekStranyNasad('ock');
  zamekCteniNasad('ock');
}

/* ---------- přepnutí řady ceníku (#181, 31. 8. 2026) ----------
 *
 * Přepnutí MĚNÍ CENY otevřené varianty, takže se nejdřív zeptá a ukáže,
 * kolika položek se to dotkne a co to udělá s nákladem. Tiché přepsání cen
 * je přesně ta věc, kvůli které se 31. 8. 2026 opravovalo srovnávání
 * s ceníkem (#177) — tady se stejná chyba dělat nebude.
 *
 * Uzamčená (odeslaná) varianta se nepřepíná vůbec: její ceny jsou doklad
 * o tom, co odešlo zákazníkovi. */
async function cenikRadaPrepniUI(rada) {
  if (typeof cenikRadaPlatna !== 'function') return;
  const r = cenikRadaPlatna(rada);
  const v = aktivniVarianta(ZAK);
  const d = v && v.data;
  if (!d) return;
  if (cenikRadaVarianty(d) === r) return;
  if (typeof zamekStop === 'function' && zamekStop()) return;
  if (typeof nahledStop === 'function' && nahledStop('přepnutí řady ceníku')) return;

  /* Celý datový objekt, ne jen ceník OCK: odchylku smí mít i přirážka
   * projekce (`PC.marze`, 3. 9. 2026) a ta se hledá v ceníku PROJ. */
  const cr = (typeof cenikDnesniData === 'function') ? cenikDnesniData() : { cenik: DEFAULT_CENIK };
  const zahr = (typeof CENIK_ZAHR !== 'undefined') ? CENIK_ZAHR : null;
  const rozdily = (typeof cenikRadaRozdily === 'function') ? cenikRadaRozdily(cr, zahr) : [];
  /* Odmítá se podle VÝSLOVNÝCH odchylek ceníku, ne podle výchozí nulové
   * sazby DPH (22. 9. 2026 večer). Ta se doplní vždycky, takže by jinak
   * přepnutí prošlo i nad zahraničním ceníkem, který administrátor ještě
   * nezaložil — a zakázka by se tvářila jako zahraniční s tuzemskými cenami. */
  if (!rozdily.some(x => !x.vychozi) && r === 'zahr') {
    hlaska('Zahraniční ceník zatím nemá žádnou odchylku — ceny by se nezměnily.\n\n'
      + 'Zadejte je v záložce Ceník nákladů OCK ve sloupci „Zahraničí" '
      + '(smí je zadat a zveřejnit jen administrátor).');
    return;
  }
  const nazev = cenikRadaNazev(r);
  const vypis = rozdily.slice(0, 8).map(x => '• ' + x.popis).join('\n')
    + (rozdily.length > 8 ? '\n• … a další ' + (rozdily.length - 8) : '');
  if (!await potvrd('Přepnout výpočet na ' + (r === 'zahr' ? 'ZAHRANIČNÍ' : 'TUZEMSKÝ') + ' ceník?\n\n'
    + 'Dotkne se to ' + rozdily.length + ' ceníkových položek:\n' + vypis
    /* Sazba DPH má v zahraniční řadě výchozí nulu (22. 9. 2026 večer) —
     * dialog to říká nahlas, protože se tím mění cena s DPH v nabídce. */
    + '\n\nRuční přepisy v zakázce se nemění. Sazba DPH jde v zahraničí na 0 % '
    + '(pokud ceník neurčuje jinou), při návratu do tuzemska zpět na tuzemskou; globální '
    + 'přirážka se přepne, když pro ni ceník odchylku má. Co jste si v téhle nabídce '
    + 'nastavil sám, zůstává.'
    /* P11 (rozhodnutí J. V. 29. 9. 2026): projekce se u zahraničí nedělá.
     * Od P6 (K19-N114, 2. 10. 2026) se na „jen realizace" hned zeptá. */
    + (r === 'zahr' && typeof zahrJenRealizaceNabidnout === 'function' && zahrJenRealizaceNabidnout(ZAK, 'zahr', []) === 'jenOck'
      ? '\n\nProjekci u zahraničních zakázek nerealizujeme. Zahraniční '
      + 'ceník u ní mění jen přirážku a DPH, sazby a fixy zůstávají tuzemské — po přepnutí se '
      + 'zeptám, zda zakázku nastavit jen jako realizaci.' : ''))) return;

  const vysl = cenikRadaPrepni(d, cr, zahr, r);
  v.upraveno = new Date().toISOString();
  if (typeof protokolZapis === 'function')
    protokolZapis(ZAK, { kde: 'Kalkulace OCK', varianta: v.id, variantaNazev: v.nazev,
      kdo: (typeof zamekKdo === 'function') ? zamekKdo() : '',
      co: 'Ceník přepnut na ' + nazev + ' (' + vysl.zmen + ' změněných cen)'
        + (vysl.chranene && vysl.chranene.length
          ? ', ponecháno ručně nastavených: ' + vysl.chranene.length : '') });
  syncVarianta(); render();
  await zahrJenRealizaceDotaz(r);
  /* Co se NEZMĚNILO, je stejně důležité jako co se změnilo: obchodník jinak
   * čeká zahraniční přirážku a v nabídce má pořád svou vlastní. */
  if (vysl.chranene && vysl.chranene.length)
    hlaska('Ceník je přepnutý na ' + nazev + '.\n\nBeze změny zůstalo, co jste si v téhle '
      + 'nabídce nastavil sám:\n' + vysl.chranene.map(x => '• ' + x.popis).join('\n')
      + '\n\nChcete-li i tady hodnotu z ceníku, přepište ji ručně.');
}

/* P6 (K19-N114, rozhodnutí J. V. 2. 10. 2026, upraveno 13. 10. 2026 — D6f):
 * po přepnutí na zahraniční řadu nabídne zahraniční zakázce BEZ čísla
 * „zakázka jen realizace" (výchozí Ano); zakázka s číslem OPR má PROJ
 * vyřazenou už podle čísla. Po návratu všech variant do tuzemska nabídne
 * zrušení `jenOck`. Rozhoduje zahrJenRealizaceNabidnout (zakazka.js);
 * zápis jde přes set(), takže ho hlídá zámek i náhled jako každý jiný. */
async function zahrJenRealizaceDotaz(rada) {
  if (typeof zahrJenRealizaceNabidnout !== 'function') return;
  const rady = (ZAK.varianty || []).map(x => (typeof cenikRadaVarianty === 'function') ? cenikRadaVarianty(x && x.data) : 'cr');
  const co = zahrJenRealizaceNabidnout(ZAK, rada, rady);
  if (!co) return;
  const v = aktivniVarianta(ZAK);
  const zapis = (text) => { if (typeof protokolZapis === 'function')
    protokolZapis(ZAK, { kde: 'Kalkulace OCK', varianta: v && v.id, variantaNazev: v && v.nazev,
      kdo: (typeof zamekKdo === 'function') ? zamekKdo() : '', co: text }); };
  if (co === 'jenOck') {
    if (!await potvrd('Zakázka jen realizace — projekci nepočítat?\n\n'
      + 'Projekci u zahraničních zakázek nerealizujeme. Kalkulace PROJ se uzamkne a vynuluje (krycí list PROJ, '
      + 'nabídka, smlouva PROJ a plán plateb PROJ nevzniknou) a kontroly projekce přestanou hlásit.\n\n'
      + 'Platí pro celou zakázku, tedy pro všechny její varianty. Vrátit jde v Kalkulaci PROJ '
      + 'odškrtnutím „Zakázka je jen realizace (bez PROJ)" — nebo návratem všech variant na tuzemský ceník.',
      { ano: 'Ano, jen realizace', ne: 'Ne, projekci ponechat' })) return;
    set('ZAK.jenOck', true);
    if (ZAK.jenOck === true) zapis('Zakázka nastavena jen jako realizace (zahraniční ceník)');
  } else if (co === 'zrusitJenOck') {
    if (!await potvrd('Všechny varianty teď počítají s tuzemským ceníkem.\n\n'
      + 'Zakázka je nastavená jen jako realizace. Počítat zase i projekci?',
      { ano: 'Ano, počítat i projekci', ne: 'Ne, ponechat jen realizaci', vychoziNe: true })) return;
    set('ZAK.jenOck', false);
    if (ZAK.jenOck === false) zapis('Zakázka zase počítá i projekci (tuzemský ceník)');
  }
}

/* ---------- ZÁMEK OTEVŘENÉ ZAKÁZKY: JEN PRO ČTENÍ (4. 9. 2026) ----------
 *
 * Zadání J. V. spolu s nálezem V23: „zakázka má být po otevření uzamčená
 * (read-only) a odemykat se vědomým krokem." Model (kdo smí odemknout) je
 * v `zamek.js`; tady je stav okna a jeho kreslení.
 *
 * ZÁMEK PATŘÍ OKNU, NE DATŮM. Do zakázky se nezapisuje nic — po zavření
 * a novém otevření je zakázka zase jen ke čtení, což je přesně to chtěné.
 *
 * CO ZŮSTÁVÁ ŽIVÉ: přepínání záložek, tisk, porovnání variant, hledání
 * a samozřejmě tlačítko Odemknout. Blokuje se ZÁPIS DO DAT — a to včetně
 * hlavičky: kdyby šla editovat, psal by do ní obchodník změny, které se
 * (protože autosave v zamčeném stavu mlčí) nikam neuloží. To by byla horší
 * past než ta, kterou zavíráme. */
const ZAMEK_CTENI = { zamceno: false };

function zamekCteniJe() { return !!ZAMEK_CTENI.zamceno; }

/* Volá se po otevření ULOŽENÉ zakázky (online i ze složky). Obnovení
 * rozpracované zálohy zamčené NENÍ — to je vlastní nedokončená práce,
 * do které chce uživatel rovnou psát. */
function zamekCteniZapni() { ZAMEK_CTENI.zamceno = true; }
function zamekCteniVypni() { ZAMEK_CTENI.zamceno = false; }

/* Vrací true, když je zápis kvůli zámku čtení zakázaný (a řekne to). */
/* #733 (dorevize PD N1): kalkulace z Pipedrive, která se ještě nepřipravila
 * nad platným ceníkem (příznak pdCerstva), se neodemyká — uložila by se
 * s marží 0 natrvalo. Vrací větu proč, nebo ''. */
function zamekCteniCerstvaDuvod() {
  return (typeof ZAK !== 'undefined' && ZAK && ZAK.pdCerstva === true)
    ? 'Kalkulace z Pipedrive ještě není připravená nad platným ceníkem (ceník se nenačetl). '
      + 'Obnovte stránku (F5) — po načtení ceníku se připraví sama.' : '';
}

function zamekCteniStop() {
  if (!zamekCteniJe()) return false;
  /* Jeden dialog najednou: psaní do pole volá set() při každé změně a bez
   * pojistky by se dialogy vrstvily. Zápis je zablokovaný tak jako tak. */
  if (ZAMEK_CTENI.dialog) return true;
  ZAMEK_CTENI.dialog = true;
  const hotovo = () => { ZAMEK_CTENI.dialog = false; };
  const ja = (typeof ONLINE_STAV !== 'undefined') ? ONLINE_STAV.ja : null;
  const cerstva = zamekCteniCerstvaDuvod();
  if (cerstva) {
    if (typeof hlaska === 'function') Promise.resolve(hlaska(cerstva)).then(hotovo, hotovo); else hotovo();
    return true;
  }
  const smi = (typeof zamekCteniSmiOdemknout !== 'function') || zamekCteniSmiOdemknout(ZAK, ja);
  /* ODESLANÁ NABÍDKA SE NEODEMYKÁ, POKRAČUJE SE KLONEM (#404, J. V. 13. 10.
   * 2026). Obchodník u odeslané nabídky lištu „jen ke čtení" s Odemknout
   * nemá — dialog proto nabídne totéž co oranžová lišta: klon varianty
   * (zamekKlonUI okno odemkne, smí-li). Odemknout odeslanou nabídku smí jen
   * role s právem zamek.odemknout, a to modrým pruhem. */
  const v = (typeof aktivniVarianta === 'function') ? aktivniVarianta(ZAK) : null;
  if (v && typeof variantaUzamcena === 'function' && variantaUzamcena(v) && typeof zamekUpozorni === 'function') {
    Promise.resolve(zamekUpozorni(v)).then(hotovo, hotovo);
    return true;
  }
  if (smi && typeof potvrd === 'function') {
    /* Do 8. 9. 2026 dialog jen posílal „nahoru na Odemknout k úpravám" — jenže
     * na záložkách Ceník žádné takové tlačítko nebylo a přirážka se po každém
     * zadání vracela zpět (hlášení J. V.). Odemknutí se proto nabízí rovnou
     * tady; hodnotu pak člověk zadá znovu — ten jeden zablokovaný zápis se
     * dodatečně neprovádí, aby se do odemčené nabídky nezapsalo nic, co by
     * dialog jen odklepl. Od #404 (13. 10. 2026) mluví dialog jazykem žluté
     * lišty: „Pokračovat v rozpracované zakázce" (do ZL #865 „…kalkulaci") dělá totéž co její tlačítko
     * (odemkne a obnoví novější zálohu z prohlížeče, je-li). */
    potvrd('Rozpracovaná zakázka je otevřená jen ke čtení — změna se neuložila.\n\n'
      + 'Pokračovat v rozpracované zakázce teď? Hodnotu pak zadejte znovu; od té chvíle se změny zase '
      + 'ukládají samy. Dokud ji jen prohlížíte, nic se do databáze nezapisuje — otevřít si ji '
      + 'a jen se podívat je bezpečné.',
      { nadpis: 'Zakázka jen ke čtení', ano: 'Pokračovat v rozpracované zakázce', ne: 'Zůstat jen ke čtení' })
      /* ZŮSTAT ZNAMENÁ, ŽE SE ZMĚNA NEPROVEDE — A MUSÍ TO BÝT VIDĚT
       * (P3, nález N4, 21. 9. 2026). Zablokovaný zápis se dodatečně
       * neprovádí, jenže napsaná hodnota zůstávala v políčku a tvářila se
       * jako uložená; po obnovení stránky byla pryč. `render()` vrátí do
       * polí to, co je v datech, takže obrazovka zase říká pravdu. */
      .then(ano => {
        hotovo();
        if (ano) { if (typeof listaPokracujUI === 'function') listaPokracujUI(); else zamekCteniOdemkniUI(); }
        else if (typeof render === 'function') render();
      }, hotovo);
  } else if (typeof hlaska === 'function') {
    const duvod = (typeof zamekCteniDuvod === 'function') ? zamekCteniDuvod(ZAK, ja) : '';
    hlaska('Zakázka je otevřená jen ke čtení.' + (duvod ? '\n\n' + duvod : '')
      + '\n\nNovou zakázku založíte tlačítkem „Založit novou zakázku" v liště nahoře, jinou existující '
      + 'otevřete tlačítkem „Načíst existující zakázku". '
      + 'Dokud ji jen prohlížíte, nic se do databáze neukládá.')
      .then(hotovo, hotovo);
  } else hotovo();
  return true;
}

/* `zamekCteniLista()` — modrá lišta „Nabídka je otevřená jen ke čtení…
 * Odemknout k úpravám" nad Kalkulací OCK, PROJ a ceníky — zanikla 13. 10.
 * 2026 (#404). Režim čtení ovládá jediná žlutá lišta rozpracované kalkulace
 * (renderListaZakazky v zamek_ui.js) a u odeslané nabídky modrý pruh
 * „Odemknout k úpravám" jen pro roli s právem zamek.odemknout. */

/* Třída na kontejnery s daty. Lišta ani hlavička okna v nich nejsou, takže
 * tlačítko Odemknout zůstane klikatelné. */
function zamekCteniNasad(strana) {
  const zamceno = zamekCteniJe();
  const ids = strana === 'ock'
    ? ['kalk-souhrn', 'inputs', 'outputs', 'kalk-nabidka']
    : ['proj-telo'];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('cteni-zamceno', zamceno);
  });
}

function zamekCteniOdemkniUI() {
  const ja = (typeof ONLINE_STAV !== 'undefined') ? ONLINE_STAV.ja : null;
  const cerstva = zamekCteniCerstvaDuvod();
  if (cerstva) { hlaska(cerstva); return; }
  if (typeof zamekCteniSmiOdemknout === 'function' && !zamekCteniSmiOdemknout(ZAK, ja)) {
    hlaska(zamekCteniDuvod(ZAK, ja));
    return;
  }
  if (typeof nahledStop === 'function' && nahledStop('odemčení nabídky k úpravám')) return;
  zamekCteniVypni();
  if (typeof onlineZprava === 'function')
    onlineZprava('Pokračujete v rozpracované zakázce — od téhle chvíle se změny zase ukládají samy.');
  render();
}

/* ---------- zámek nepočítané strany zakázky (23. 8. 2026) ----------
 *
 * Zadání J. V.: „Pokud je na projektu spočítaná CN PROJ, neměla by se už
 * počítat CN OCK — buňky v druhé kalkulaci ať zešednou a číslo nabídky ať se
 * drží to kalkulované." Pravidlo samotné (podle čeho se pozná počítaná
 * strana) bydlí v `zakazka.js`; tady se jen kreslí lišta a přepíná třída.
 *
 * Hlavička ani lišta se nezamykají — číslo nabídky se musí dát vyplnit
 * i v zamčené straně, jinak by z ní nešlo vystoupit. */
function zamekStranyLista(strana) {
  if (typeof stranaZamcena !== 'function' || !stranaZamcena(ZAK, strana)) return '';
  const vedouci = zakazkaVedouciStrana(ZAK);
  const cislo = zakazkaCisloVedouci(ZAK);
  const kam = vedouci === 'proj' ? 'proj' : 'kalk';
  /* P6 (K19-N114, J. V. 1. a 13. 10. 2026): vyřazená strana je uzamčená
   * A VYNULOVANÁ a druhou stranu počítat nejde (D6a — tlačítko „Počítat
   * i tuhle stranu" zmizelo). Druhá strana = samostatná zakázka. */
  const jina = strana === 'proj'
    ? 'Projekce se nabízí samostatnou zakázkou s vlastním číslem řady OVP'
    : 'Ocelová konstrukce se nabízí samostatnou zakázkou s vlastním číslem řady OPR';
  return `<div class="zamek-lista noprint" data-strana-vyrazena="${strana}">
    <span><b>Cenovka téhle zakázky vzniká v ${esc(STRANA_NAZEV[vedouci] || '')}</b>${cislo ? ' (' + esc(cislo) + ')' : ''}.
      Tahle kalkulace je uzamčená a vynulovaná (0 Kč) — zadání zůstává jen ke čtení a nikam se nepočítá.
      ${esc(jina)} (Seznam zakázek → Duplikovat jako novou zakázku), protože Pipedrive eviduje každou nabídku zvlášť.</span>
    <button class="mini" onclick="prepniTab('${kam}')">Přejít do počítané kalkulace</button>
    ${strana === 'proj' && ZAK.jenOck ? `<label class="mini" title="příznak zakázky „jen realizace“ (zahraniční zakázka bez čísla); odškrtnutím se Kalkulace PROJ zase počítá, pokud ji nevyřazuje číslo nabídky">
      <input type="checkbox" checked onchange="set('ZAK.jenOck', this.checked)"> Zakázka je jen realizace (bez PROJ)</label>` : ''}
  </div>`;
}

/* Panel místo obrazovky, která patří jen vyřazené straně (krycí list) —
 * nese jen ceny a údaje strany, která se nenabízí (P6). */
function stranaVyrazenaPanel(strana, nazev) {
  if (typeof stranaZamcena !== 'function' || !stranaZamcena(ZAK, strana)) return '';
  return `<div class="card strana-vyrazena-panel" data-strana-vyrazena="${strana}"><div class="body">
    <b>${esc(nazev)} — kalkulace ${strana === 'proj' ? 'PROJ' : 'OCK'} je uzamčená a vynulovaná (0 Kč).</b>
    <div class="note" style="margin-top:6px">${esc(typeof zakazkaVyrazenaText === 'function' ? zakazkaVyrazenaText(ZAK) : '')}</div>
  </div></div>`;
}

/* Přepnutí třídy na kontejnerech s výpočtem. Hlavička (#kalk-hlavicka)
 * a lišta v ní zůstávají mimo — viz komentář výš. */
function zamekStranyNasad(strana) {
  if (typeof stranaZamcena !== 'function') return;
  const zamceno = stranaZamcena(ZAK, strana);
  const ids = strana === 'ock'
    ? ['kalk-souhrn', 'inputs', 'outputs', 'kalk-nabidka']
    : ['proj-telo'];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('strana-zamcena', zamceno);
  });
}

function renderNabidkaOck() {
  const el = document.getElementById('kalk-nabidka');
  if (el) el.innerHTML = slevaKarta() + zaokrKarta()
    + kartaRezim('ock', 'nabidka', 'Cenová nabídka (CN)', nabidkaKarta(), 'ock-nabidka');
}

/* ---------- Sleva (ZAK-10): zadání, stropy dle role, schvalování ----------
 *
 * DVĚ SLEVY, DVĚ CENY (#134, 12. 8. 2026).
 *
 * Do 12. 8. 2026 tu byla jedna sleva a její karta se vykreslovala dvakrát —
 * pod výpočtem OCK a znovu pod výpočtem PROJ. V projekci tedy stálo „Cena
 * před slevou" s částkou za výtahovou šachtu a pod ní marže a strop role
 * spočítané z ceny, se kterou projekce nemá nic společného. Projekce k tomu
 * měla ještě druhou, úplně jinou slevu (pole „Globální sleva PROJ") bez
 * schvalování a bez stropu.
 *
 * Nově má každá kalkulace svou vlastní slevu nad svou vlastní cenou:
 *   SL  … sleva na cenu výtahové šachty (OCK)
 *   SLP … sleva na cenu projekčních prací (PROJ)
 * Pravidla jsou pro obě stejná (strop dle role, schvalování nad strop,
 * pojistka minimální marže), ale čísla se nikdy nemíchají. Obě kalkulace
 * spolu nemusí souviset a většinou nesouvisí.
 *
 * Karta se proto skládá jednou funkcí nad popisem části — kdyby existovaly
 * dvě kopie, rozejdou se. */

/* Popis jedné části: kde má data, z čeho se počítá základ a náklad, jak se
 * jmenují její obslužné funkce a kam se v aplikaci kotví. */
function slevaCast(cast) {
  const proj = cast === 'proj';
  return {
    cast: proj ? 'proj' : 'ock',
    proj,
    obj: proj ? (typeof SLP !== 'undefined' ? SLP : null) : (typeof SL !== 'undefined' ? SL : null),
    /* Interní čísla úkolů v nadpisech skončila 17. 8. 2026 (zadání J. V.:
     * „Odstraň v nadpisech sekcí informativní text v závorkách.") */
    nazev: proj ? 'Sleva na nabídku PROJ' : 'Sleva na nabídku OCK',
    kotva: proj ? 'proj-sleva' : 'ock-sleva',
    /* Dva tvary, aby věty dávaly česky smysl: „cena projekčních prací"
     * (2. pád) a „platí jen pro projekční práce" (4. pád). */
    coJe: proj ? 'projekčních prací' : 'výtahové šachty',
    coJeAkuz: proj ? 'projekční práce' : 'výtahovou šachtu',
    fn: proj ? 'slevaProjSet' : 'slevaSet',
    zrus: proj ? 'slevaProjZrus()' : 'slevaZrus()',
  };
}

/* Základ a náklad té části, ze které se sleva počítá. Vrací null, když se
 * výpočet nepodařil — cena se nikdy neodhaduje. */
function slevaZaklad(cast) {
  if (cast === 'proj') {
    let r = null; try { r = vypocetProjAkt(); } catch (e) {}
    if (!r || !r.souhrn) return null;
    /* Náklad projekce zahrnuje dopravu — cena ji obsahuje, tak ji musí
     * obsahovat i náklad, se kterým se poměřuje (audit 1. 8. 2026, N2). */
    return { zaklad: r.souhrn.celkem, naklad: r.souhrn.naklad + (r.souhrn.doprava || 0) };
  }
  let r = null; try { r = vypocetAkt(); } catch (e) {}
  if (!r || !r.souhrn) return null;
  return { zaklad: r.souhrn.zakladCena, naklad: r.souhrn.zakladNaklad };
}

/* Přepočte a uloží stav slevy dané části; ruční rozhodnutí drží, dokud se
 * nezmění %.
 *
 * Samotný stavový automat („do stropu projde sám, nad strop čeká, pod marží
 * nelze") se 5. 8. 2026 přestěhoval do `schvalovani.js` – tady visel uvnitř
 * vykreslovací funkce, takže se nedal prověřit bez prohlížeče a schvalování
 * v nové záložce by muselo pravidla opsat podruhé. Dvě kopie stejného pravidla
 * se dřív nebo později rozejdou; proto jen jedna, v CORE, s vlastní testovou
 * sadou (`test_schvalovani.js`).
 *
 * Uzamčená varianta se nepřepočítává: co odešlo zákazníkovi, je doklad. Stav
 * slevy se v ní jen zobrazí tak, jak byl v okamžiku tisku. */
function slevaRefreshStavCast(cast) {
  const c = slevaCast(cast);
  const z = slevaZaklad(c.cast);
  if (!z || !c.obj) return null;
  const v = slevaVyhodnot(z.zaklad, z.naklad, c.obj, NAST.slevy);
  const zamceno = (typeof variantaUzamcena === 'function')
    && variantaUzamcena(aktivniVarianta(ZAK));
  if (!zamceno) schvalovaniPrepocti(c.obj, v);
  return v;
}
/* Zpětně kompatibilní jméno pro slevu OCK – používá ho zbytek aplikace. */
function slevaRefreshStav() { return slevaRefreshStavCast('ock'); }
function slevaProjRefreshStav() { return slevaRefreshStavCast('proj'); }

/* Settery. Obě části mají vlastní jména, protože ochrana zamčené varianty
 * (zamek_ui.js) je vypisuje jmenovitě — a seznam, ve kterém by jedno jméno
 * zastupovalo dvě různé slevy, se špatně kontroluje.
 *
 * render() i u poznámky: karta je v aplikaci na dvou místech a instance,
 * ve které se poznámka NEnapsala, by jinak při nejbližším překreslení vrátila
 * starý text (audit 1. 8. 2026, N5). onchange pálí až při opuštění pole,
 * takže překreslení kurzor nekrade. */
/* ROLE SLEVY = ROLE PŘIHLÁŠENÉHO (P1 / K16-N73, 25. 9. 2026). Výběr
 * „Role zadavatele" z karty zmizel — obchodník si jím „schválil" slevu nad
 * strop. Kdo mění procenta, je autor slevy; jeho role se zapíše do slevy
 * (server ji stejně přepíše z relace). Bez přihlášení (soubor offline) zůstává
 * role, jakou sleva má. Roli jinak změnit nejde. */
function slevaRolePrihlaseneho() {
  const ja = (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV) ? ONLINE_STAV.ja : null;
  return (ja && ja.role) || null;
}
function slevaNastav(obj, pole, val) {
  if (!obj || pole === 'role') return false;
  if (pole === 'procenta') {
    const nove = Math.max(0, +val || 0);
    /* SM8 #864: sleva „zamítnutá výpočtem" (ztráta, dřív pod minimální
     * marží) se po změně procent posoudí od začátku — jinak by ji přepočet
     * nechal čekat (bod 5: sama se neschválí jen bez změny procent). */
    if (nove !== (+obj.procenta || 0) && obj.stav === 'zamítnuto' && !obj.zamitl) obj.stav = '';
    obj.procenta = nove;
    const r = slevaRolePrihlaseneho();
    if (r) obj.role = r;
  } else obj[pole] = val;
  return true;
}
function slevaSet(pole, val) {
  if (slevaNastav(typeof SL !== 'undefined' ? SL : null, pole, val)) render();
}
function slevaProjSet(pole, val) {
  if (slevaNastav(typeof SLP !== 'undefined' ? SLP : null, pole, val)) render();
}
/* `slevaSetSchvalitel` a `slevaSchval` tu skončily 5. 8. 2026: schvalování
 * má vlastní záložku (`ui/schvalovani_ui.js`). Pole `SL.schvalitel` ve
 * starých zakázkách zůstává – migrace rolí v `zakazka.js` ho dál převádí,
 * aby se archivní data nerozbila. */
function slevaZrus() { Object.assign(SL, slevaDefault()); render(); }
function slevaProjZrus() { Object.assign(SLP, slevaDefault()); render(); }

/* Maximum globální slevy v % pro UI (výchozích 30 %; nastavuje se
 * v Nastavení → Slevy jako podíl, stejně jako minMarze). */
function slevaGlobalniMaxPct() {
  const v = NAST && NAST.slevy ? NAST.slevy.maxGlobalni : null;
  const podil = (typeof v === 'number' && isFinite(v) && v >= 0) ? v : 0.30;
  return Math.round(podil * 1000) / 10;
}

/* PÁS ZÓN SLEVY (SM8 #864, náhled J. V. 3. 12. 2026). Osa 0 % → kousek nad
 * hranicí ztráty; každý úsek se obarví podle toho, jak by dopadla sleva
 * v jeho středu: projde sama / ke schválení / jen vedoucí nebo administrátor
 * (pod mezí marže) / ztráta. Hranice jsou strop role zadavatele, mez marže
 * (pMez) a hranice ztráty (pZtrata) — z výsledku slevaVyhodnot, takže pás
 * ukazuje totéž pravidlo, podle kterého se stav opravdu počítá. */
const SLEVA_ZONY = {
  auto: ['#15803d', 'projde sama'],
  schvaleni: ['#d97706', 'ke schválení'],
  vedeni: ['#b91c1c', 'jen vedoucí nebo administrátor'],
  ztrata: ['#4b5563', 'ztráta (jen administrátor)'],
};
function slevaZona(p, v) {
  if (p > v.pZtrata + 1e-9) return (v.smiZtratu && p <= v.strop + 1e-9) ? 'auto' : 'ztrata';
  if (p > v.pMez + 1e-9) return (v.smiPodMez && p <= v.strop + 1e-9) ? 'auto' : 'vedeni';
  return p > v.strop + 1e-9 ? 'schvaleni' : 'auto';
}
function slevaPasZon(v) {
  if (!v || !isFinite(v.pMez) || !isFinite(v.pZtrata)) return '';
  if (!(v.cenaPoSleve + v.slevaKc > 0)) return '';      // bez ceny není co ukázat
  const osa = Math.min(1, Math.max(v.pZtrata + 0.03, v.procenta + 0.02, 0.05));
  const hr = [0, v.strop, v.pMez, v.pZtrata, osa].map(x => Math.min(osa, Math.max(0, +x || 0)))
    .sort((a, b) => a - b);
  const useky = [];
  for (let i = 0; i < hr.length - 1; i++) {
    if (hr[i + 1] - hr[i] < 1e-9) continue;
    const z = slevaZona((hr[i] + hr[i + 1]) / 2, v);
    const posl = useky[useky.length - 1];
    if (posl && posl.z === z) posl.do = hr[i + 1]; else useky.push({ z, od: hr[i], do: hr[i + 1] });
  }
  const span = useky.map(u => `<span title="${esc(SLEVA_ZONY[u.z][1])}" style="display:inline-block;height:100%;`
    + `width:${((u.do - u.od) / osa * 100).toFixed(2)}%;background:${esc(SLEVA_ZONY[u.z][0])};opacity:.55"></span>`).join('');
  const jezdec = `<span style="position:absolute;top:-3px;left:${(Math.min(v.procenta, osa) / osa * 100).toFixed(2)}%;`
    + 'width:3px;height:16px;background:#111827;border-radius:2px;transform:translateX(-1px)"></span>';
  const popisHtml = Object.keys(SLEVA_ZONY).filter(k => useky.some(u => u.z === k))
    .map(k => `<span style="margin-right:12px"><i style="display:inline-block;width:10px;height:10px;border-radius:2px;`
      + `background:${esc(SLEVA_ZONY[k][0])};opacity:.55;margin-right:4px;vertical-align:-1px"></i>${esc(SLEVA_ZONY[k][1])}</span>`).join('');
  return `<div class="sleva-pas" style="max-width:520px;margin:6px 0">
      <div style="position:relative;height:10px">
        <div style="position:absolute;inset:0;border-radius:5px;overflow:hidden;display:flex">${span}</div>${jezdec}</div>
      <div class="note" style="margin-top:4px">${popisHtml}</div></div>`;
}

/* Karta stojí pod výpočtem OCK i pod výpočtem PROJ (zadání 1. 8. 2026:
 * „sekce sleva na nabídku … tak jak to máme v kalkulaci OCK, tzn. pod
 * výpočetním oknem"). Od 12. 8. 2026 jsou to ale DVĚ karty nad DVĚMA
 * slevami — každá počítá z ceny své vlastní kalkulace. */
function slevaKarta(kontext) {
  const c = slevaCast(kontext);
  const SLC = c.obj;
  const v = slevaRefreshStavCast(c.cast);

  /* Bez výpočtu není co ukázat – cena se neodhaduje. Dřív se v projekci
   * karta vykreslovala i tak, protože nesla globální slevu PROJ; ta je
   * zrušená, takže tahle výjimka padla s ní. */
  if (!v || !SLC) return '';

  const schemata = NAST.slevy.schemata || [];
  const schemaOpts = ['<option value="">— schéma slevy —</option>']
    .concat(schemata.map(s => `<option ${s.nazev === SLC.schema ? 'selected' : ''}>${esc(s.nazev)}</option>`)).join('');
  const strop = v.strop;

  /* „Zamítnuto" znamená dvě různé věci: buď by cena po slevě klesla pod
   * náklady (ztráta — rozhodnout o ní nemůže nikdo), nebo ji někdo konkrétní
   * zamítl (a po snížení procenta půjde znovu). Sleva pod mezí marže od SM8
   * #864 čeká na vedení (kategorie podMarzi). Rozliší je kategorie ze
   * `schvalovani.js` – v kartě se to musí poznat, protože rada uživateli je
   * v každém případě jiná. */
  const kat = schvalovaniKategorie(SLC);
  const pct = x => (Math.round(x * 10000) / 100).toLocaleString('cs-CZ') + ' %';
  const mezTxt = pct(v.minMarze);
  /* Revize SM8 R4: skutečný limit bez schválení pro přihlášenou roli
   * (procenta zadá ona) — menší ze stropu role a meze marže. */
  const bezSchv = (() => {
    const z = slevaZaklad(c.cast);
    /* Procenta zadá přihlášený (slevaNastav); offline zůstává role slevy. */
    const roleTed = slevaRolePrihlaseneho() || SLC.role
      || ((typeof zobrazeniRole === 'function') ? zobrazeniRole() : '');
    return z ? slevaMaxBezSchvaleni(z.zaklad, z.naklad, roleTed, NAST.slevy) : { max: 0, duvod: 'strop' };
  })();
  const stavMap = {
    bez: ['mut', 'bez slevy'],
    auto: ['', '✓ schváleno automaticky (v mezích role)'],
    schvaleno: ['', '✓ schváleno – ' + esc(SLC.schvalil || 'nadřízený')],
    ceka: ['warn', '⏳ čeká na rozhodnutí – záložka Schvalování slev'],
    podMarzi: ['warn', '⏳ pod mezí marže – rozhodne vedoucí nebo administrátor'],
    zamitnuto: ['neg', '✕ zamítnuto – ' + esc(SLC.zamitl || 'nadřízeným')],
    ztrata: ['neg', '✕ ztráta – cena po slevě pod náklady, smí jen administrátor'],
  };
  const [pillCls, pillTxt] = stavMap[kat] || ['mut', String(SLC.stav || '')];
  const pas = slevaPasZon(v);

  const dopad = +SLC.procenta > 0 ? `<table class="sd-tbl" style="max-width:520px;margin-top:6px">
      <tr><td>Cena ${esc(c.coJe)} před slevou (bez DPH)</td><td style="text-align:right">${fmt0(v.cenaPoSleve + v.slevaKc)}</td></tr>
      <tr><td>Sleva ${pct(v.procenta)}</td><td style="text-align:right;color:#b91c1c">− ${fmt0(v.slevaKc)}</td></tr>
      <tr><td><b>Cena po slevě (bez DPH)</b></td><td style="text-align:right;font-weight:700">${fmt0(v.cenaPoSleve)}</td></tr>
      <tr><td>Marže po slevě <span class="note">(min. ${pct(v.minMarze)})</span></td>
        <td style="text-align:right;color:${v.podMarzi ? '#b91c1c' : '#15803d'}">${pct(v.marzePoSleve)}</td></tr>
      <tr><td>Strop role „${esc(SLC.role)}"</td><td style="text-align:right">${pct(strop)}</td></tr>
      <tr><td>Sleva, při které marže klesne na ${mezTxt}</td><td style="text-align:right">${pct(v.pMez)}</td></tr>
      ${v.ztrata ? `<tr><td style="color:#b91c1c;font-weight:700">Ztráta: − ${fmt0(-v.cenaPoSleve * v.marzePoSleve)} (marže ${pct(v.marzePoSleve)})</td>
        <td style="text-align:right;color:#b91c1c;font-weight:700">− ${fmt0(-v.cenaPoSleve * v.marzePoSleve)}</td></tr>` : ''}
    </table>` : `<div class="note">Zadej slevu v % z ceny ${esc(c.coJe)} bez DPH. Do stropu role projde automaticky, nad strop půjde ke schválení.</div>`;

  /* Rozhodnutí o slevě se odsud 5. 8. 2026 přestěhovalo do vlastní záložky.
   * Do té doby tu stálo tlačítko „Schválit slevu" i rozbalovací seznam
   * „Schvaluje (nadřízený)" – kdokoli měl kartu na obrazovce, odklepl si
   * vlastní žádost sám a do zakázky se zapsala jen ROLE, ne člověk. Tady
   * proto zůstává jen stav a odkaz, kde se rozhoduje; rozhodovat smí ten,
   * komu administrátor přidělil právo „Schvalování slevy nad strop role". */
  const kdoMuze = schvalovaniKdoMuze(+SLC.procenta || 0, NAST.slevy, NAST.role, kat === 'podMarzi', !!SLC.ztrata);
  const schvalBlok = (kat === 'ceka' || kat === 'podMarzi')
    ? `<div class="note" style="margin-top:6px">${kat === 'podMarzi'
         ? (SLC.ztrata ? '<b style="color:#b91c1c">Cena by klesla pod náklady – rozhodne jen administrátor.</b>'
           : `<b style="color:#b91c1c">Marže by klesla pod ${mezTxt} – rozhodne vedoucí nebo administrátor.</b>`)
         : `Sleva přesahuje strop role „${esc(SLC.role)}" (${pct(strop)}), takže čeká na rozhodnutí.`}
         Rozhoduje se v záložce
         <b>Schvalování slev</b>${kdoMuze.length
           ? ' – o téhle slevě může rozhodnout: ' + esc(kdoMuze.join(', ')) : ''}.
         ${tabViditelny('schvalovani')
           ? '<button class="mini" style="margin-left:6px" onclick="prepniTab(\'schvalovani\')">Přejít na schvalování</button>' : ''}</div>`
    : (kat === 'schvaleno' && SLC.schvalilKdy
        ? `<div class="note">Schválil: <b>${esc(SLC.schvalil)}</b> · ${new Date(SLC.schvalilKdy).toLocaleString('cs-CZ')}</div>`
        : (kat === 'schvaleno'
            ? `<div class="note">Schválil: <b>${esc(SLC.schvalil)}</b></div>`
            : (kat === 'zamitnuto'
                ? `<div class="note">Zamítl: <b>${esc(SLC.zamitl || 'nadřízený')}</b>${SLC.zamitlKdy
                    ? ' · ' + new Date(SLC.zamitlKdy).toLocaleString('cs-CZ') : ''}${SLC.zamitnutoDuvod
                    ? ' – ' + esc(SLC.zamitnutoDuvod) : ''}. Sníženou slevu lze poslat ke schválení znovu.</div>` : '')));

  /* Věta, proč tahle sleva nesahá na tu druhou část. Stojí tu proto, že
   * dokud se obě karty tvářily stejně, hledal každý, kam se procento zadané
   * v jedné z nich ztratilo. */
  const oddeleni = `<div class="note" style="margin-top:8px">Tahle sleva platí jen pro
      ${esc(c.coJeAkuz)} a počítá se z ${c.proj ? 'jejich' : 'její'} ceny. ${c.proj
        ? 'Výtahová šachta (OCK) má vlastní slevu v záložce Kalkulace OCK'
        : 'Projekční práce mají vlastní slevu v záložce Kalkulace PROJ'} – slevy se
      nepropisují jedna do druhé a v nabídce i v krycím listu se vykazují zvlášť.</div>`;

  const inner = `<div class="zak-head" style="grid-template-columns:1fr 1fr 1fr">
      <div class="row"><label>Schéma slevy</label><select onchange="${c.fn}('schema', this.value)">${schemaOpts}</select></div>
      <div class="row"><label>Zadal (role)</label><span title="Role slevy se bere z přihlášeného uživatele, který zadal procenta; určuje strop, do kterého se sleva schválí sama.">${esc(SLC.role || '—')}</span></div>
      <div class="row"><label>Sleva</label><span class="pct-wrap"><input ${CISLO_POLE} step="0.5" min="0" value="${+SLC.procenta || 0}" onchange="${c.fn}('procenta', this.value)"> %</span>
        ${v.cenaPoSleve + v.slevaKc > 0 ? `<span class="note sleva-mez">bez schválení max. ${pct(bezSchv.max)}${bezSchv.duvod === 'mez' ? ` (marže ${mezTxt})` : (bezSchv.duvod === 'ztrata' ? ' (cena nad náklady)' : '')}</span>` : ''}</div>
    </div>
    ${pas}
    <div class="row" style="max-width:100%"><label>Poznámka ke slevě</label>
      <input type="text" value="${esc(SLC.poznamka || '')}" onchange="${c.fn}('poznamka', this.value)" placeholder="důvod, kampaň, partner…"></div>
    <div style="margin-top:6px">Stav: <span class="pill ${pillCls}">${pillTxt}</span>
      ${slevaPlati(SLC) ? '<span class="note" style="margin-left:8px">propíše se do ceny nabídky ↓</span>' : (+SLC.procenta > 0 ? '<span class="note" style="margin-left:8px">neschválená sleva se do nabídky nepropíše</span>' : '')}</div>
    ${!c.proj && typeof vsSlevaPoznamka === 'function' ? vsSlevaPoznamka() : ''}${dopad}${schvalBlok}${oddeleni}
    ${+SLC.procenta > 0 ? `<div class="btns" style="margin-top:6px"><button class="mini" onclick="${c.zrus}">Zrušit slevu</button></div>` : ''}`;
  /* Režim sekce i u slevy OCK (23. 9. 2026, zadání J. V.: „přidej skrývací
   * a rolovací tlačítka do všech sekcí kalkulace OCK"). PROJ zůstává beze
   * změny — zadání mířilo na OCK. */
  return c.proj ? card(c.nazev, inner, false, c.kotva)
    : kartaRezim('ock', 'sleva', c.nazev, inner, c.kotva);
}

/* Výsledky výpočtů pro libovolnou variantu (pro přehledy) */
function spocitejVariantu(v) {
  let ock = null, proj = null;
  /* Zámek strany (P6 / K19-N114): vyřazená strana zakázky se v přehledech
   * nepočítá — souhrn řídící varianty, porovnání i seznam ji ukážou jako
   * „—" / 0 Kč. Jedno pravidlo: vysledekStrany (zakazka.js). */
  const vyr = (typeof zakazkaVyrazenaStrana === 'function' && typeof ZAK !== 'undefined') ? zakazkaVyrazenaStrana(ZAK) : '';
  try { ock = vyr === 'ock' ? null : (typeof vypocetZ === 'function' ? vypocetZ(v, JEKLY) : vypocet(v.data.ock.zadani, v.data.cenik, JEKLY, v.data.ock.fixes)); } catch (e) {}
  try { proj = vyr === 'proj' ? null : (typeof vypocetProjZ === 'function' ? vypocetProjZ(v) : vypocetProj(v.data.proj.zadani, v.data.proj.cenik)); } catch (e) {}
  return { ock, proj };
}

/* ================= TISKOVÝ NÁHLED S RUČNÍMI ÚPRAVAMI (TISK-1) =================
 * Náhledy dokumentů (cenová nabídka, krycí listy, detail výpočtu) se otevírají
 * v samostatném okně a tisknou se do PDF. Před uložením je často potřeba text
 * ještě doladit – dopsat větu, upravit formulaci, škrtnout odstavec.
 *
 * Lišta níže proto umí přepnout náhled do režimu ruční úpravy (contenteditable
 * nad obsahem v <div id="dok">) a kdykoli vrátit původní znění vygenerované
 * z kalkulace. ÚPRAVY PLATÍ JEN PRO TENTO VÝTISK – do zakázky ani do kalkulace
 * se nepropisují, takže se čísla v aplikaci nemohou nepozorovaně rozejít.
 *
 * Použití v náhledu: tiskListaCss() do <style>, tiskListaHtml() na začátek
 * <body>, obsah zabalit do <div id="dok">…</div> a na konec tiskListaSkript().
 * ============================================================================ */

/* CSS pro lištu a vizuální označení rozepsaného dokumentu (do <style> náhledu) */
function tiskListaCss() {
  return `/* Řádky s DPH se ve výchozím stavu netisknou (5. 9. 2026) — dokument
     nese třídu bez-dph, kterou sundá přepínač v liště. Skrývá se tím
     i řádek „Celkem s DPH"; obojí je označené třídou dph-radek. */
    #dok.bez-dph .dph-radek{display:none}
    #dok.editace{outline:2px dashed #93b4f7;outline-offset:8px;border-radius:6px;background:#fdfeff}
    #dok.editace:focus{outline-color:#1d4ed8}
    #dok.editace .cena-zamcena{background:#f3f4f6;cursor:not-allowed}
    @media print{#dok.editace .cena-zamcena{background:transparent}}
    .bar .stav{margin-left:12px;color:#6b7686;font-size:11.5px}
    .bar label.edit{margin-left:12px;font-size:12.5px;display:inline-flex;align-items:center;gap:5px;cursor:pointer;user-select:none}
    .bar button.sek{background:#fff;color:#1d4ed8}
    .zamek-tisk{background:#fff7ed;border:1px solid #fdba74;color:#7c2d12;border-radius:6px;
      padding:7px 11px;margin:0 0 8px;font-size:12px;line-height:1.5}
    .cenik-stari{background:#fef3c7;border:1px solid #fcd34d;color:#78350f;border-radius:6px;
      padding:7px 11px;margin:0 0 8px;font-size:12px;line-height:1.5}
    .marze-lista{background:#fff1f2;border:1px solid #fda4af;color:#881337;border-radius:6px;
      padding:7px 11px;margin:0 0 8px;font-size:12px;line-height:1.5}
    .kontroly-tisk{background:#fffbeb;border:1px solid #fbbf24;color:#78350f;border-radius:6px;
      padding:7px 11px;margin:0 0 8px;font-size:12px;line-height:1.5}
    @media print{#dok.editace{outline:0;background:#fff}}`;
}

/* Ovládací lišta náhledu. Popisky lze přeložit (v cizojazyčné mutaci nabídky).
 *
 * o.zamekTyp – typ dokumentu podle ZAMEK_DOKUMENTY (#34). Je-li vyplněný a jde
 * o dokument, který jde zákazníkovi, doplní lišta viditelné upozornění, že
 * tiskem se varianta uzamkne. Upozornění patří sem, nad tlačítko tisku:
 * zámek se armuje na otevření tiskového dialogu, takže i zrušený Ctrl+P
 * variantu zamkne – a to musí uživatel vědět předem, ne až potom. */
function tiskListaHtml(o) {
  o = o || {};
  const btnTisk = o.tisk || 'Tisk / Uložit jako PDF';
  const btnUpravy = o.upravy || 'Upravit text před tiskem';
  const btnVratit = o.vratit || 'Vrátit původní znění';
  const pozn = o.pozn || '';
  const zamyka = o.zamekTyp && typeof dokumentZamyka === 'function' && dokumentZamyka(o.zamekTyp);
  const varovani = zamyka
    ? `<div class="zamek-tisk noprint">🔒 ${esc(o.zamekPozn
        || 'Tisk se bere jako odeslání nabídky – varianta se tím uzamkne proti dalším úpravám. '
         + 'Pokračovat se pak dá jejím klonem (další číslo nabídky). Zámek se aktivuje už otevřením '
         + 'tiskového dialogu, tedy i když tisk nakonec zrušíte.')}</div>`
    : '';
  /* #35 – poslední místo, kde má smysl na starý ceník upozornit: za chvíli to
   * odejde ven. Tlačítka se sem nedávají, náhled běží ve vlastním okně a na
   * funkce aplikace by nedosáhl – opravuje se to na záložce Ceník. */
  const stari = (typeof cenikStariLista === 'function')
    ? cenikStariLista({ bezTlacitek: true }) : '';
  /* #40 – a úplně nahoru to nejhorší, co se může stát: dokument spočítaný
   * z vymyšlených cen na cestě k zákazníkovi. */
  const ukazka = (typeof ukazkoveTiskLista === 'function') ? ukazkoveTiskLista() : '';
  /* #36 – totéž pro marži. Náhled odchází ven, takže se tu čísla o nákladech
   * neukazují nikomu; kdo na ně má právo, vidí je v kalkulaci. */
  const marze = (typeof marzeLista === 'function')
    ? marzeLista({ bezCisel: true }) : '';
  /* #33 – deset otázek, které by položil kolega přes rameno. Tady je poslední
   * místo, kde je ještě co zastavit; bez čísel, náhled odchází ven. */
  /* o.kontrolyTyp (D3-N2): okno dokumentu ukáže jen kontroly, které se ho týkají. */
  const kontroly = (typeof kontrolyTiskLista === 'function') ? kontrolyTiskLista(o.kontrolyTyp) : '';
  /* #850 (O1): nabídka bez čísla z dealu se tiskne, jen s upozorněním (noprint). */
  const bezDealu = (/^nabidka/.test(String(o.zamekTyp || '')) && typeof cdBezDealuLista === 'function')
    ? cdBezDealuLista(/Proj/.test(String(o.zamekTyp)) ? 'proj' : 'ock') : '';
  /* Přepínač zobrazení DPH (5. 9. 2026, zadání J. V.). Nabídka se generuje
   * BEZ DPH — zákazník ji dostává v cenách bez daně a řádky s DPH mátly.
   * Zapnout je jde jedním zaškrtnutím; volba platí pro tenhle výtisk, do
   * zakázky se nezapisuje (je to způsob zobrazení, ne rozhodnutí o ceně). */
  const dphChk = o.dph === false ? '' :
    `<label class="edit"><input type="checkbox" id="tiskDphCheck" onchange="tiskDph(this.checked)">
       ${esc(o.dphPopisek || 'Zobrazit DPH a cenu s DPH')}</label>`;
  return `${ukazka}${varovani}${stari}${marze}${kontroly}${bezDealu}<div class="bar noprint">
    <button onclick="window.print()">🖨 ${esc(btnTisk)}</button>
    ${dphChk}
    <label class="edit"><input type="checkbox" id="tiskEditCheck" onchange="tiskEditace(this.checked)"> ✏️ ${esc(btnUpravy)}</label>
    <button class="sek" onclick="tiskVratPuvodni()">↺ ${esc(btnVratit)}</button>
    <span class="stav" id="tiskStav">${esc(pozn)}</span>
  </div>`;
}

/* Skript vkládaný do okna náhledu (ne do aplikace – proto je zapsaný jako text).
 * Značka scr+ipt je níže rozdělená, aby neukončila skript v sestavené aplikaci. */
/* zamek = { typ, varId } – viz #34. Náhled běží ve vlastním okně, do aplikace
 * si sáhne přes window.opener. Posloucháme beforeprint, ne kliknutí na tlačítko:
 * tisknout jde i přes Ctrl+P nebo nabídku prohlížeče a nezamčená odeslaná
 * nabídka je horší chyba než zámek navíc (klon je jedno kliknutí). */
function tiskListaSkript(hlasky, zamek) {
  const h = Object.assign({
    zap: 'Úpravy zapnuté – klikněte do dokumentu a pište. Změny platí jen pro tento výtisk.',
    vyp: 'Úpravy vypnuté. Ruční změny zůstávají, jen se do dokumentu už nedá psát.',
    vraceno: 'Vráceno původní znění z kalkulace.',
    zamceno: 'Varianta byla uzamčena jako odeslaná nabídka. Další úpravy provádějte v jejím klonu.',
    cena: 'Částky odeslané nabídky se ručně neupravují — tisk je zmrazí v zámku varianty. Změňte je v kalkulaci.',
  }, hlasky || {});
  const z = (zamek && zamek.typ && typeof dokumentZamyka === 'function' && dokumentZamyka(zamek.typ))
    ? { typ: zamek.typ, varId: zamek.varId || '' } : null;
  /* VZ-E3 (#602): zákazník, pro kterého náhled vznikl (jen víc zákazníků) —
   * u jednoho zákazníka se skript nemění ani o znak. */
  if (z && typeof zamek.zakaznik === 'string' && zamek.zakaznik) z.zakaznik = zamek.zakaznik;
  /* DT #745: den, který náhled nabídky tiskne — zámek ho převezme (náhled
   * může být otevřený přes půlnoc). Bez něj se skript nemění. */
  if (z && typeof zamek.datumNabidky === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(zamek.datumNabidky)) z.datumNabidky = zamek.datumNabidky;
  /* PDE #830: jazyk náhledu cenové nabídky — jen cizí (EN/DE/FR); český náhled se nemění. */
  if (z && typeof zamek.jazyk === 'string' && /^(en|de|fr)$/.test(zamek.jazyk)) z.jazyk = zamek.jazyk;
  const navicJs = (z && (z.zakaznik || z.datumNabidky || z.jazyk))
    ? ',null,{' + [z.zakaznik ? 'zakaznik:TISK_ZAMEK.zakaznik' : '', z.datumNabidky ? 'datumNabidky:TISK_ZAMEK.datumNabidky' : '',
      z.jazyk ? 'jazyk:TISK_ZAMEK.jazyk' : ''].filter(Boolean).join(',') + '}'
    : '';
  /* JSON uvnitř skriptu (B84, hloubkový test 24. 9. 2026): uzavírací značka
   * skriptu v hlášce nebo id by skript ukončila a zbytek by se četl jako
   * HTML. (Samotná značka tu v komentáři stát nesmí — aplikace je jeden
   * vložený skript a ukončila by ho taky.) `<` se
   * proto píše jako \u003c — pro JavaScript je to tentýž znak. */
  const js = (x) => JSON.stringify(x).replace(/</g, '\\u003c');
  return '<scr' + 'ipt>'
    + 'var TISK_PUVODNI = null;\n'
    + 'var TISK_HLASKY = ' + js(h) + ';\n'
    + 'var TISK_ZAMEK = ' + js(z) + ';\n'
    + 'var TISK_ZAMEK_KDY = 0;\n'
    + 'function tiskStav(t){var s=document.getElementById("tiskStav");if(s)s.textContent=t||"";}\n'
    + 'function tiskZamkni(){if(!TISK_ZAMEK)return;'
    // beforeprint umí v některých prohlížečích přijít vícekrát za jeden tisk;
    // druhý záznam do historie výtisků by pak byl falešný.
    + 'var t=Date.now();if(t-TISK_ZAMEK_KDY<3000)return;TISK_ZAMEK_KDY=t;'
    + 'try{if(window.opener&&!window.opener.closed&&typeof window.opener.zamekPoTisku==="function"){'
    + 'window.opener.zamekPoTisku(TISK_ZAMEK.typ,TISK_ZAMEK.varId' + navicJs
    + ');tiskStav(TISK_HLASKY.zamceno);}}catch(e){}}\n'
    + 'window.addEventListener("beforeprint",tiskZamkni);\n'
    + 'function tiskDph(zap){var d=document.getElementById("dok");if(!d)return;'
    + 'if(zap)d.classList.remove("bez-dph");else d.classList.add("bez-dph");}\n'
    /* CENY SE V NÁHLEDU SE ZÁMKEM NEPŘEPISUJÍ (SEC-S3, J. V. 26. 10. 2026, A).
     * Tisk nabídky zamyká variantu se zmrazeným výsledkem; ručně přepsaná
     * částka by odešla zákazníkovi a zámek, dotisk, controlling i Pipedrive
     * by nesly jinou. Buňky s částkou (.castka a buňky tabulek s měnou)
     * dostanou contenteditable="false" hned při otevření — takže je nese
     * i „původní znění" pro návrat. Ostatní text zůstává upravitelný. */
    + 'var TISK_CENA_RE=/\\d[\\s\\u00a0\\u202f]*(Kč|€|EUR)|(EUR|€)[\\s\\u00a0\\u202f]*\\d/;\n'
    + 'function tiskCenyZamkni(){if(!TISK_ZAMEK)return;var d=document.getElementById("dok");if(!d)return;'
    + 'var el=d.querySelectorAll(".castka,td,th");for(var i=0;i<el.length;i++){var e=el[i];'
    + 'if(e.classList.contains("castka")||(!e.querySelector("td,table")&&TISK_CENA_RE.test(e.textContent||""))){'
    + 'e.setAttribute("contenteditable","false");e.classList.add("cena-zamcena");'
    + 'e.title=TISK_HLASKY.cena||"";}}}\n'
    + 'tiskCenyZamkni();\n'
    + 'function tiskEditace(zap){var d=document.getElementById("dok");if(!d)return;'
    + 'tiskCenyZamkni();'
    + 'if(TISK_PUVODNI===null)TISK_PUVODNI=d.innerHTML;'
    + 'd.contentEditable=zap?"true":"false";'
    + 'if(zap)d.classList.add("editace");else d.classList.remove("editace");'
    + 'tiskStav(zap?TISK_HLASKY.zap:TISK_HLASKY.vyp);if(zap)d.focus();}\n'
    + 'function tiskVratPuvodni(){var d=document.getElementById("dok");'
    + 'if(d&&TISK_PUVODNI!==null)d.innerHTML=TISK_PUVODNI;tiskStav(TISK_HLASKY.vraceno);}\n'
    + '<\/scr' + 'ipt>';
}

/* ============================================================================
 * JEDNOTNÁ HLAVIČKA (LOGO) A PATIČKA TISKOVÝCH DOKUMENTŮ
 *
 * Logo i patička jsou u OBOU cenových nabídek – OCK i PROJ – shodné a berou se
 * z firemních údajů (Nastavení → Firma), tedy ze zdroje cenové nabídky OCK.
 * Musí být uvedeny VŽDY: není-li nahrané logo, vypíše se aspoň název firmy;
 * nejsou-li vyplněné kontakty, patička obsahuje aspoň název firmy.
 * Jedno místo pro obojí = obě nabídky se nemohou rozejít.
 * ============================================================================ */

/* CSS loga a patičky do <style> tiskového náhledu */
/* #897 OBJP (J. V. 9. 12. 2026): název firmy (bez nahraného loga) černě ve všech tiscích. */
function dokHlavickaCss() {
  return `.logo{max-height:60px;max-width:250px;display:block;margin-bottom:10px}
    .logo-text{font-size:17px;font-weight:700;letter-spacing:.04em;color:#000;margin-bottom:10px}
    .paticka{margin-top:22px;padding-top:8px;border-top:1px solid #e5e9f0;font-size:11px;color:#6b7686;text-align:center}`;
}

/* Logo firmy do hlavičky dokumentu; bez nahraného loga alespoň název firmy. */
function dokLogoHtml() {
  const f = (typeof firmaAktualni === 'function') ? firmaAktualni() : null;
  if (!f) return '';
  const nazev = (typeof firmaHodnota === 'function') ? firmaHodnota(f, 'nazev') : (f.nazev || '');
  if (f.logo) return `<img class="logo" src="${esc(f.logo)}" alt="${esc(nazev)}">`;
  return nazev ? `<div class="logo-text">${esc(nazev)}</div>` : '';
}

/* Patička dokumentu (firemní údaje + zpracovatel). prekl = funkce překladu popisků. */
function dokPatickaHtml(prekl) {
  const P = typeof prekl === 'function' ? prekl : (t => t);
  const f = (typeof firmaAktualni === 'function') ? firmaAktualni() : null;
  if (!f) return '';
  const h = id => (typeof firmaHodnota === 'function') ? firmaHodnota(f, id) : (f[id] || '');
  const text = ((typeof firmaPaticka === 'function') ? firmaPaticka(f, P) : '') || h('nazev');   // #551
  if (!text) return '';
  const zprac = h('zpracoval');
  const kontakt = zprac ? [zprac, h('zpracovalTelefon'), h('zpracovalEmail')].filter(Boolean).join(', ') : '';
  /* Patička je od 17. 9. 2026 dvouřádková (název + adresa + IČ, pod tím obor
   * činnosti) — `firmaPaticka()` vrací řádky oddělené `\n`. Escapuje se po
   * řádcích, aby se z oddělovače stal `<br>` a ne viditelný znak. */
  const radky = String(text).split('\n').filter(Boolean).map(esc).join('<br>');
  return `<div class="paticka">${radky}${kontakt
    ? '<br>' + esc(P('Vypracoval') + ': ' + kontakt) : ''}</div>`;
}

/* ============================================================================
 * ZVÝRAZNĚNÍ NEPŘELOŽENÝCH A RUČNĚ ZAPSANÝCH TEXTŮ V NÁHLEDU (#518)
 *
 * Podnět obchodníka 24. 10. 2026, zadání J. V. 26. 10.: v cizojazyčné nabídce
 * zůstal ručně zapsaný název akce česky a nikdo si toho před tiskem nevšiml.
 * Náhled nabídky v EN/DE/FR proto žlutě podbarví každý text, který nepochází
 * z překladu:
 *   – ručně zapsané údaje hlavičky (zákazník, kontakt, název akce, adresa,
 *     vlastní popis záměru) — ty se nepřekládají nikdy,
 *   – texty, pro které slovník ani vzor neměly překlad (sbírá je trStav
 *     v preklad.js, jediné místo, kde překlad padá na češtinu),
 *   – odstavce ručně upravené v náhledu („Upravit text před tiskem").
 *
 * JEN NA OBRAZOVCE. Značka je <span> kolem textového uzlu v okně náhledu
 * (žádný znak navíc), @media print ji zruší a legenda nese noprint. Data
 * nabídky (placeholders), Word ani snímek zámku se nemění — snímek se bere
 * z dat varianty, ne z HTML náhledu. Česká nabídka značky nedostane vůbec.
 * ============================================================================ */
function neprelozenoZacni(L) {
  if (!L || L === 'cz' || typeof prekladSledujZacni !== 'function') return false;
  prekladSledujZacni();
  return true;
}
function neprelozenoKonec() {
  return (typeof prekladSledujKonec === 'function') ? prekladSledujKonec() : [];
}

/* Ručně zapsané údaje hlavičky dokumentu. Prázdné pole („…") a čísla či kódy
 * (prekladNeutral) se nehlásí — nemají jazyk. */
function neprelozenoRucne(hodnoty) {
  return (hodnoty || []).map(x => String(x == null ? '' : x).trim())
    .filter(x => x && x !== '…' && !(typeof prekladNeutral === 'function' && prekladNeutral(x)));
}

function neprelozenoCss() {
  return `.neprelozeno{background:#fef08a;box-shadow:0 0 0 1px #facc15;border-radius:2px;cursor:help}
    .neprelozeno.nepr-aktivni{outline:3px solid #f59e0b;outline-offset:1px}
    .nepr-legenda{background:#fefce8;border:1px solid #facc15;color:#713f12;border-radius:6px;
      padding:7px 11px;margin:0 0 8px;font-size:12.5px;line-height:1.5;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
    .nepr-legenda b{white-space:nowrap}
    .nepr-legenda button{font:12px "Segoe UI",sans-serif;padding:3px 10px;border:1px solid #ca8a04;background:#fff;
      color:#713f12;border-radius:5px;cursor:pointer}
    .nepr-legenda .vzor{background:#fef08a;box-shadow:0 0 0 1px #facc15;border-radius:2px;padding:0 4px}
    @media print{.neprelozeno{background:none!important;box-shadow:none!important;outline:0!important}
      .nepr-legenda{display:none!important}}`;
}

/* Prázdný rámeček legendy; plní ho skript podle skutečného počtu značek. */
function neprelozenoLegendaHtml(L) {
  if (!L || L === 'cz') return '';
  return '<div class="nepr-legenda noprint" id="neprLegenda" style="display:none"></div>';
}

/* Skript do okna náhledu. nepr = české originály bez překladu (hledají se
 * jako celá slova uvnitř textu), rucne = ručně zapsané hodnoty hlavičky
 * (jen celý text uzlu — adresa stavby „Praha" nesmí obarvit patičku firmy).
 * Česká nabídka dostane prázdný řetězec. */
function neprelozenoSkript(L, nepr, rucne) {
  if (!L || L === 'cz') return '';
  const js = (x) => JSON.stringify(x).replace(/</g, '\\u003c');
  return '<scr' + 'ipt>(function(){'
    /* Bez písmene („12 %", „3×") to není jazyk — značka by jen strašila. */
    + 'var NEPR=' + js((nepr || []).filter(x => String(x).length >= 2 && /\p{L}/u.test(x))) + ';'
    + 'var RUCNE=' + js(rucne || []) + ';'
    + 'var T_NEPR=' + js('Text bez překladu – v nabídce zůstal tak, jak byl zapsán (nejspíš česky). Před tiskem ho zkontrolujte nebo upravte.') + ';'
    + 'var T_RUCNE=' + js('Ručně zapsaný údaj – do cizího jazyka se nepřekládá. Zkontrolujte, že je napsaný v jazyce nabídky.') + ';'
    + 'var T_UPRAV=' + js('Ručně upravený text – do cizího jazyka se nepřekládá. Zkontrolujte ho před tiskem.') + ';'
    + 'function rx(s){return s.replace(/[.*+?^${}()|[\\]\\\\]/g,"\\\\$&");}'
    + 'NEPR.sort(function(a,b){return b.length-a.length;});'
    + 'var RE=NEPR.length?new RegExp("(^|[^\\\\p{L}\\\\p{N}])("+NEPR.map(rx).join("|")+")(?=$|[^\\\\p{L}\\\\p{N}])","u"):null;'
    + 'var hlid=false,idx=-1;'
    + 'function koren(){return document.getElementById("dok")||document.body;}'
    + 'function oznac(){var k=koren();if(!k)return;hlid=true;'
    + 'var w=document.createTreeWalker(k,NodeFilter.SHOW_TEXT,null),u,uzly=[];'
    + 'while((u=w.nextNode()))uzly.push(u);'
    + 'uzly.forEach(function(n){var t=(n.nodeValue||"").trim();if(!t)return;var p=n.parentNode;'
    + 'if(!p||!p.closest||p.closest(".noprint,script,style,.neprelozeno"))return;'
    + 'var titul=RUCNE.indexOf(t)>=0?T_RUCNE:(RE&&RE.test(n.nodeValue)?T_NEPR:"");if(!titul)return;'
    + 'var s=document.createElement("span");s.className="neprelozeno";s.title=titul;'
    + 'p.insertBefore(s,n);s.appendChild(n);});'
    + 'hlid=false;}'
    + 'function viditelne(){return Array.prototype.filter.call(koren().querySelectorAll(".neprelozeno"),'
    + 'function(e){return e.getClientRects().length>0;});}'
    + 'function tvar(n){return n===1?"text":(n>=2&&n<=4?"texty":"textů");}'
    + 'function legenda(){var l=document.getElementById("neprLegenda");if(!l)return;var v=viditelne();'
    + 'if(!v.length){l.style.display="none";l.innerHTML="";return;}l.style.display="flex";'
    + 'l.innerHTML="<b>⚠ "+v.length+" "+tvar(v.length)+" bez překladu — zkontrolujte</b>"'
    + '+"<span><span class=\\"vzor\\">žlutě</span> jsou texty zapsané ručně nebo bez překladu; do tisku se označení nedostane.</span>"'
    + '+"<button type=\\"button\\" id=\\"neprSkok\\">"+(idx<0?"Přejít na první":"Další")+" ▸</button>";'
    + 'document.getElementById("neprSkok").onclick=skok;}'
    + 'function skok(){var v=viditelne();if(!v.length)return;idx=(idx+1)%v.length;'
    + 'Array.prototype.forEach.call(document.querySelectorAll(".nepr-aktivni"),function(e){e.classList.remove("nepr-aktivni");});'
    + 'var e=v[idx];e.classList.add("nepr-aktivni");e.scrollIntoView({block:"center"});legenda();}'
    + 'window.neprSkok=skok;window.neprLegenda=legenda;'
    /* Ručně upravený odstavec: blok, do kterého se v náhledu píše, dostane
     * značku celý (td, odstavec, položka seznamu, nadpis). */
    + 'document.addEventListener("input",function(ev){var k=koren();if(!k||!k.isContentEditable)return;'
    + 'var sel=window.getSelection(),n=sel&&sel.anchorNode;if(!n)return;var el=n.nodeType===1?n:n.parentNode;'
    + 'var b=el&&el.closest?el.closest("td,p,li,h1,h2,h3,figcaption"):null;'
    + 'if(!b||!k.contains(b)||b.classList.contains("neprelozeno")||b.closest(".neprelozeno"))return;'
    + 'b.classList.add("neprelozeno");b.title=T_UPRAV;legenda();},true);'
    + 'oznac();legenda();'
    /* Přepínač DPH a „Vrátit původní znění" mění, co je vidět — legenda
     * se po každé změně dokumentu přepočítá. */
    + 'if(window.MutationObserver){var k=koren();if(k)new MutationObserver(function(){if(!hlid)legenda();})'
    + '.observe(k,{attributes:true,attributeFilter:["class"],childList:true,subtree:false});}'
    + '})();<\/scr' + 'ipt>';
}

/* Podpisový blok obchodníka na KONEC tiskové nabídky (zadání 17. 8. 2026):
 * jméno, funkce a kontakt PŘIHLÁŠENÉHO zpracovatele + sken podpisu s razítkem,
 * je-li nahraný v profilu (Můj profil). Ve Wordu totéž dělají symboly ZPRAC_*
 * a {{ZPRAC_PODPIS}} v šabloně — tohle je táž informace pro online tisk.
 * Bez přihlášení se blok skládá z firemních údajů (offline build).
 *
 * Velikost skenu se 23. 8. 2026 zdvojnásobila (84 → 168 px na výšku, 250 → 500
 * na šířku) na pokyn J. V.: razítko s podpisem bylo v tisku tak malé, že se
 * text v razítku nedal přečíst. Jsou to STROPY, ne rozměry — sken s jiným
 * poměrem stran se pořád vejde a nedeformuje se. */
/* #665: `varianta` = tištěná varianta; zamčená se snímkem tiskne zpracovatele
 * z doby odeslání (zpracovatelZeZamku). */
function dokPodpisHtml(prekl, varianta) {
  const P = typeof prekl === 'function' ? prekl : (t => t);
  const f = (typeof firmaAktualni === 'function') ? firmaAktualni() : null;
  const p = (typeof zpracovatelPlaceholders === 'function') ? zpracovatelPlaceholders(f, varianta) : {};
  const obr = (typeof zpracovatelObrazky === 'function') ? zpracovatelObrazky(varianta) : {};
  if (!p.ZPRAC_JMENO && !obr.ZPRAC_PODPIS) return '';
  const kontakt = [p.ZPRAC_FUNKCE, p.ZPRAC_TEL, p.ZPRAC_EMAIL].filter(Boolean).join(' · ');
  return `<div class="podpis-blok" style="margin:28px 0 10px;page-break-inside:avoid">
    <div style="font-size:11px;color:#6b7686;text-transform:uppercase;letter-spacing:.03em">${esc(P('Vypracoval'))}</div>
    ${obr.ZPRAC_PODPIS ? `<img src="${esc(obr.ZPRAC_PODPIS)}" alt=""
      style="max-height:336px;max-width:1000px;width:auto;display:block;margin:10px 0 4px">` : ''}
    <div style="font-weight:700">${esc(p.ZPRAC_JMENO || '')}</div>
    ${kontakt ? `<div style="font-size:12px;color:#42506b">${esc(kontakt)}</div>` : ''}
  </div>`;
}

/* ---------- záložky ---------- */
let TAB = 'kalk';
const TABY = ['kalk', 'detail', 'spec', 'specdata', 'kryci', 'proj', 'detailproj', 'kryciproj', 'cenik', 'cenikproj', 'zakazka', 'zakaznici', 'schvalovani'];
function prepniTab(t) {
  if (!tabViditelny(t)) t = 'kalk';
  TAB = t;
  /* Přepnutí záložky jen přepíná viditelnost, NEVYKRESLUJE (21. 8. 2026).
   * Záložka Zákazníci si data stahuje až při otevření — bez tohohle řádku
   * zůstala viset na „Načítám zákazníky…", dokud uživatel neobnovil stránku
   * (hlášeno J. V.). Načtení si samo zavolá překreslení, až dorazí. */
  if (t === 'zakaznici' && typeof zakazniciNacti === 'function'
      && typeof ZAK_DB !== 'undefined' && !ZAK_DB.nacteno) zakazniciNacti();
  /* Přehled cenových nabídek je od 21. 8. 2026 večer především VYHLEDÁVÁNÍ
   * nabídek (zadání J. V.), takže při jeho otevření má smysl mít čerstvý
   * rejstřík — kolega mohl mezitím uložit další. Selhání se neřeší:
   * seznam se prostě vypíše z toho, co je v paměti. */
  if (t === 'zakazka' && typeof onlineNactiRejstrik === 'function'
      && typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.ja)
    onlineNactiRejstrik().then(() => { if (TAB === 'zakazka') renderPrehledHledaniTelo(); }).catch(() => {});
  TABY.forEach(x => {
    document.getElementById('page-' + x).style.display = x === t ? '' : 'none';
    document.getElementById('tab-' + x).className = (x === t ? 'act' : '') + (tabViditelny(x) ? '' : ' skryt');
  });
  document.body.dataset.tab = t;
  /* Interní poznámky (IK): výška pole podle obsahu jde změřit jen na viditelné stránce. */
  if (typeof poznamkyPoleVyskaVse === 'function') poznamkyPoleVyskaVse();
}
/* #915 ZL3: po načtení zakázky (kdy 'nacist') nebo Pokračovat v rozpracované
 * (kdy 'pokracovat') přepnout na její kalkulaci — pravidlo zakazkaTabPoOtevreni
 * (zakazka.js). Skrytá záložka PROJ spadne v prepniTab na Kalkulaci OCK. */
function zakPrepniNaKalkulaci(kdy) {
  if (typeof zakazkaTabPoOtevreni !== 'function' || typeof ZAK === 'undefined') return;
  const t = zakazkaTabPoOtevreni(ZAK, TAB, kdy);
  if (t !== TAB) prepniTab(t);
}
/* promítne viditelnost záložek (Nastavení) do navigace */
function aplikujViditelnostTabu() {
  TABY.forEach(x => {
    const b = document.getElementById('tab-' + x);
    if (b) b.style.display = tabViditelny(x) ? '' : 'none';
  });
  if (!tabViditelny(TAB)) prepniTab('kalk');
}

/* ---------- #42: neúspěšný zápis do složky ----------
 *
 * Složka na disku není databáze se serverem – zápis může selhat, protože
 * Drive zrovna nesynchronizuje, oprávnění vypršelo nebo je disk plný.
 * Aplikace to nesmí spolknout: dokud se soubor nezapíše, změna existuje
 * jen v paměti okna a se zavřením zmizí.
 *
 * Proto tenhle pruh přes celou hlavičku. Karty v Nastavení nestačí – kdo
 * ceník zveřejní a přepne se do kalkulace, už se na ni nepodívá. */

function zapisTridaHlasky(typ) {
  if (typ === 'chyba') return 'seznam-chyba';
  if (typ === 'varovani') return 'seznam-varovani';
  return 'seznam-prazdno';
}

/* Co se právě nepodařilo uložit. Vrací pole popisů; prázdné = klid. */
function zapisSelhani() {
  const s = [];
  if (typeof NASTDB_STAV !== 'undefined' && NASTDB_STAV.zapisSelhal)
    s.push({ co: 'nastavení', soubor: (typeof NASTDB_SOUBOR !== 'undefined') ? NASTDB_SOUBOR : '_nastaveni.json',
             akce: 'nastdbUlozHned()', stahni: 'nastdbStahni()' });
  if (typeof PROG_STAV !== 'undefined' && PROG_STAV.zapisSelhal)
    s.push({ co: 'ceník programu', soubor: (typeof PROG_SOUBOR !== 'undefined') ? PROG_SOUBOR : '_program.json',
             akce: 'progZverejni()', stahni: 'progStahni()' });
  return s;
}

function zapisLista() {
  const s = zapisSelhani();
  if (!s.length) return '';
  const co = s.map(x => x.co).join(' a ');
  const soubory = s.map(x => x.soubor).join(', ');
  const tlacitka = s.map(x => `<button class="mini" onclick="${x.akce}">Zkusit znovu (${esc(x.soubor)})</button>
      <button class="mini" onclick="${x.stahni}">Stáhnout ${esc(x.soubor)}</button>`).join(' ');
  return `<div class="zapis-lista">
    <span class="ikona">⛔</span>
    <span>Uložení do složky selhalo – ${esc(co)} se nepodařilo zapsat do ${esc(soubory)}.
      Změny zatím nejsou na disku a se zavřením okna se ztratí. Zkuste to znovu,
      nebo si soubor stáhněte a nakopírujte do složky <b>_DB</b> ručně.</span>
    <span class="sp"></span>
    ${tlacitka}
  </div>`;
}

function renderZapisLista() {
  const el = document.getElementById('zapisLista');
  if (el) el.innerHTML = zapisLista();
}

/* Nabídne text ke stažení jako soubor. Používá se jako záchranná cesta,
 * když zápis do složky selže (#42): data se dají stáhnout do Stažených a
 * ručně nakopírovat do _DB, takže rozdělaná práce nepřijde vniveč. */
function souborKeStazeni(jmeno, text, typ) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: typ || 'application/json' }));
  a.download = jmeno;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

/* Tisk hlavního okna s navrženým jménem PDF (#533): prohlížeč nabízí jako
 * jméno souboru titulek stránky, takže se na dobu tisku vymění a vrátí. */
function tiskSNazvem(nazev) {
  const puvodni = document.title;
  if (nazev) document.title = nazev;
  try { window.print(); } finally { document.title = puvodni; }
}

/* ---------- uložit / načíst zakázku (StorageAdapter 'file') ---------- */
function ulozZakazku() {
  // #41: co je rozepsané, se do protokolu dopíše ještě před exportem –
  // uložený soubor má nést protokol k okamžiku uložení, ne o dvě vteřiny starší.
  if (typeof protokolZapisTed === 'function') protokolZapisTed();
  /* Bez práva na náklady (P12 / #369, v15.10.3) jde soubor bez ceníků
   * rozpracovaných variant — jen jejich odchylky od platného ceníku; při
   * načtení se ceník doplní z platného (zakazkaCenikDopln v zakazka.js). */
  const bezCeniku = typeof StorageAdapter.exportujBezCeniku === 'function'
    && typeof cenikDnesniProVariantu === 'function' && !smiZobrazit(ZOBRAZENI_KLIC_NAKLADY);
  const blob = new Blob([bezCeniku ? StorageAdapter.exportujBezCeniku(ZAK, cenikDnesniProVariantu)
    : StorageAdapter.exportuj(ZAK)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = StorageAdapter.nazevSouboru(ZAK, bezCeniku);   // #533: ZAKAZKA_<číslo>[-BEZ-CENIKU]_<verze>.json
  a.click();
  // od téhle chvíle je stav na disku – varování při odchodu už není na místě
  if (typeof historieOznacUlozeno === 'function') historieOznacUlozeno();
  // a nouzová záloha v prohlížeči tím ztratila smysl (jinak se na ni aplikace
  // ptá při každém dalším spuštění, i když je práce dávno v souboru)
  if (typeof historieZalohaHotovo === 'function') historieZalohaHotovo();
}
function nactiZakazku(ev) {
  const f = ev.target.files[0]; if (!f) return;
  f.text().then(t => {
    try {
      ZAK = StorageAdapter.importuj(t);
      /* #560: zrušená volba světlíku „zajistí stavba" → „bez" v rozpracovaných variantách. */
      const stavba = (typeof svetlikyStavbaPrevod === 'function') ? svetlikyStavbaPrevod(ZAK) : 0;
      /* BO #837 (Fable Z2): nesedící příznak „bez opláštění" se zahodí (cena beze změny). */
      if (typeof oplasteniBezPrevod === 'function') oplasteniBezPrevod(ZAK);
      syncVarianta();
      /* SEC-M16: fotka s odkazem se při importu zahodila — říct to. */
      const fotoVar = (typeof uvodniFotoVarovani === 'function') ? uvodniFotoVarovani(ZAK.fotoZahozena) : '';
      const stavbaVeta = (stavba && typeof uloSvetlikyStavbaVeta === 'function') ? uloSvetlikyStavbaVeta({ svetlikyStavba: stavba }) : '';
      /* VZ-E1 (revize E0, N2): zahozená data dalších zákazníků — říct to. */
      const vzVar = (typeof vzPoNacteniVarovani === 'function') ? vzPoNacteniVarovani(ZAK) : '';
      if (fotoVar || stavbaVeta || vzVar) hlaska([fotoVar, stavbaVeta, vzVar].filter(Boolean).join(' '));
      // #18: hledání a filtr patří k oknu, ne k datům – jiná zakázka se musí
      // ukázat celá, ne přes zúžení nastavené nad tou předchozí.
      if (typeof seznamReset === 'function') seznamReset();
      render();
      zakPrepniNaKalkulaci('nacist');   // #915 ZL3
      if (typeof historieOznacUlozeno === 'function') historieOznacUlozeno();
      /* Stav dealu Pipedrive i u zakázky ze souboru (P2, 23. 10. 2026). */
      if (typeof pdStavObnovZak === 'function') pdStavObnovZak();
      // #35: nejčastější případ starého ceníku je právě tenhle – otevřel se
      // soubor odložený před půl rokem. Věta jde do stavového řádku nabídky,
      // opravit se to dá na záložce Ceník; nic se neblokuje.
      if (typeof cenikPrehledAkt === 'function') {
        const p = cenikPrehledAkt();
        if (p && p.varovat && typeof nabidkaStavTextBezpecne === 'function')
          nabidkaStavTextBezpecne(cenikVarovaniText(p) + ' Rozdíly a přepočet najdete na záložce Ceník.');
      }
    }
    catch (e) { hlaska('Soubor se nepodařilo načíst: ' + e.message); }
    ev.target.value = '';
  });
}

/* ---------- hlavní render ---------- */
/* Přihlášení se kreslí ODDĚLENĚ od zbytku aplikace.
 *
 * Poučení z 5. 8. 2026: přihlašovací lištu i celoplošný překryv kreslil až
 * onlineTik() jako úplně poslední krok render(). Když se cokoli mezitím
 * pokazilo, uživateli zůstala hlavička bez panáčka, bez „Přihlásit se"
 * a bez překryvu – aplikace vypadala funkčně, ale k přihlášení nevedla
 * žádná cesta. Přihlášení je jediný ovládací prvek, přes který se dá
 * z rozbitého stavu dostat ven, takže se kreslí PRVNÍ a nesmí záviset na
 * tom, že se povedlo překreslit tabulky. */
function renderPrihlaseniNejdriv() {
  try {
    if (typeof renderPrihlaseni === 'function') renderPrihlaseni();
    if (typeof renderOnlineLista === 'function') renderOnlineLista();
  } catch (e) { /* i tohle smí selhat – zbytek aplikace se překreslí dál */ }
}

/* Viditelné hlášení místo tiché poloviční obrazovky. Chyba se navíc vyhodí
 * asynchronně dál, aby ji zachytily testy (pageerror) i konzole prohlížeče –
 * skrytá chyba je horší než hlášená. */
function renderChybaBanner(e) {
  let el = document.getElementById('render-chyba');
  if (!el) {
    el = document.createElement('div');
    el.id = 'render-chyba';
    el.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:300;background:#b00020;'
      + 'color:#fff;padding:8px 12px;font:13px/1.45 system-ui,sans-serif';
    document.body.appendChild(el);
  }
  el.textContent = 'Překreslení skončilo chybou: ' + ((e && e.message) || e)
    + ' — část obrazovky může být neaktuální. Uložte rozpracovanou zakázku a obnovte stránku (F5).';
  el.style.display = 'block';
}

/* ---------- ROZEPSANÁ HODNOTA PŘEŽIJE PŘEKRESLENÍ (31. 8. 2026) ----------
 *
 * Hlášeno J. V.: „uživatelé musejí zadávat data do buňky několikrát, protože
 * se ručně přepsaná hodnota neuloží napoprvé."
 *
 * Příčina: aplikace překresluje celé záložky přes `innerHTML`. Když mezitím
 * doběhne cokoli, co volá `render()` — automatické uložení, načtený rejstřík,
 * odpověď serveru —, políčko se vymění za nové s PŮVODNÍ hodnotou. Co měl
 * uživatel rozepsané, zmizí i s kurzorem, a protože `change` se nikdy
 * nespustil, do dat se nic nezapsalo. Vypadá to, jako by aplikace zápis
 * spolkla; ve skutečnosti ho nikdy nedostala.
 *
 * Řešení: před překreslením si zapamatovat zaostřené políčko a po něm ho
 * najít znovu a vrátit do něj rozepsanou hodnotu i kurzor. Políčko se pozná
 * podle své obsluhy (`onchange`/`oninput`) — ta je pro každou buňku jiná
 * a překreslení ji nemění. Rozepsanost se pozná z `defaultValue`: to je
 * hodnota, se kterou se pole vykreslilo, takže `value !== defaultValue`
 * znamená „uživatel do toho psal a ještě to nepotvrdil".
 *
 * Číselná pole nemají výběr (setSelectionRange na nich vyhodí výjimku),
 * proto se kurzor vrací jen tam, kde to jde. */
function renderKlicPole(el) {
  if (!el || !el.getAttribute) return '';
  const t = (el.tagName || '').toUpperCase();
  if (t !== 'INPUT' && t !== 'TEXTAREA' && t !== 'SELECT') return '';
  const typ = String(el.type || 'text').toLowerCase();
  if (['checkbox', 'radio', 'button', 'submit', 'file'].indexOf(typ) >= 0) return '';
  const obsluha = (el.getAttribute('onchange') || '') + '\u0000' + (el.getAttribute('oninput') || '');
  if (!obsluha.replace(/\u0000/g, '').trim()) return '';   // pole bez obsluhy nemá co obnovovat
  return t + '\u0000' + typ + '\u0000' + obsluha;
}

/* TABULÁTOR PO ZADÁNÍ HODNOTY (nález J. V. 16. 9. 2026).
 *
 * „Tabulátor přeskakuje správně, pokud do datového okna nic nevpisuju. Ve
 * chvíli, kdy tam cokoliv zadám, mě po stisku tabulátoru systém přenese do
 * první buňky (typ šachty) a začínám znovu."
 *
 * Proč: Tab z vyplněného pole spustí `change` → `set()` → `render()`, a ten
 * přepíše `#inputs` novým HTML. Původní políčko tím ZANIKNE. Prohlížeč má
 * ale přesun fokusu už rozjetý a míří na prvek, který v dokumentu není —
 * skončí tedy na `<body>` a další Tab začíná od začátku stránky. Ověřeno
 * skutečnou klávesou: po zápisu hodnoty a Tabu je `document.activeElement`
 * rovno `document.body`.
 *
 * `renderSFokusem` fokus obnovovalo odjakživa, jenže vracelo ho na TOTÉŽ
 * pole — což je správně při překreslení z jiného důvodu (přepočet, kliknutí
 * jinam), ale ne při Tabu: uživatel chtěl o pole dál.
 *
 * Řešení: zapamatovat si, že poslední klávesou byl Tab, a po překreslení
 * poslat fokus na SOUSEDNÍ pole místo na totéž. Shift+Tab míří opačně.
 * Značka platí jen okamžik — po pár stovkách milisekund se na ni zapomene,
 * aby překreslení z úplně jiného podnětu fokus nikam neposouvalo.
 *
 * POLE SI PAMATUJEME UŽ PŘI STISKU KLÁVESY, ne až při překreslení. Měřením
 * na běžící aplikaci se ukázalo, že v okamžiku, kdy `render()` proběhne, je
 * `document.activeElement` už `BODY`: prohlížeč pole opustí dřív, než se
 * `change` vyřídí. Dosavadní obnova fokusu se proto u Tabu vůbec nespustila —
 * hned na prvním řádku zjistila, že aktivní prvek není pole, a odešla.
 * Při `keydown` ale fokus ještě v poli je, takže se dá zapamatovat. */
let RENDER_TAB = null;
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => {
    RENDER_TAB = (e.key === 'Tab')
      ? { zpet: !!e.shiftKey, kdy: Date.now(), klic: renderKlicPole(document.activeElement) }
      : null;
  }, true);
}
function renderTabCerstvy() {
  return !!(RENDER_TAB && RENDER_TAB.klic && (Date.now() - RENDER_TAB.kdy) < 400);
}

/* Prvky, na které umí skočit tabulátor, v pořadí dokumentu. Záporný
 * `tabindex` a skryté nebo zakázané prvky se přeskakují stejně jako
 * v prohlížeči — jinak by fokus skončil na něčem, co uživatel nevidí. */
function renderTabovatelne() {
  const vyber = 'input, select, textarea, button, a[href], [tabindex]';
  return [...document.querySelectorAll(vyber)].filter(el => {
    if (el.disabled || el.getAttribute('aria-hidden') === 'true') return false;
    if ((el.getAttribute('tabindex') || '0').trim().charAt(0) === '-') return false;
    if (el.type === 'hidden') return false;
    return el.offsetParent !== null || el.tagName === 'BODY';
  });
}

/* #886 (J. V. 9. 12. 2026): ROZBALOVACÍ SEZNAM NENÍ NIKDY ROZEPSANÝ.
 * `<select>` nemá `defaultValue` (je undefined), takže se dřív bral za
 * rozepsaný VŽDY a po překreslení dostal zpátky to, co v něm bylo vybrané
 * — i když data řekla jinak (volba „nevyplněno“ = automatika, zámek odeslané
 * nabídky změnu odmítl). Obrazovka pak lhala až do dalšího překreslení.
 * Výběr ze seznamu se zapisuje hned (`change`), rozepsaný být nemůže. */
function renderSFokusem(kresli) {
  const a = document.activeElement;
  const klic = renderKlicPole(a);
  const tab = renderTabCerstvy() ? RENDER_TAB : null;

  /* Odchod tabulátorem: pole už fokus nemá (je na `BODY`), ale víme, ze
   * kterého se odcházelo. Po překreslení ho najdeme podle téhož klíče
   * a pošleme fokus na SOUSEDA — tam, kam uživatel mířil. */
  if (!klic && tab) {
    RENDER_TAB = null;
    kresli();
    const odkud = [...document.querySelectorAll('input, textarea, select')]
      .find(x => renderKlicPole(x) === tab.klic);
    if (!odkud) return;
    const seznam = renderTabovatelne();
    const i = seznam.indexOf(odkud);
    const soused = (i >= 0) ? seznam[i + (tab.zpet ? -1 : 1)] : null;
    /* Není-li soused (poslední pole), zůstane se v poli, ze kterého se
     * odcházelo. Pořád je to lepší než spadnout na `<body>` a začínat
     * příštím Tabem od začátku stránky. */
    const kam = soused || odkud;
    try { kam.focus({ preventScroll: true }); if (kam.select) kam.select(); } catch (e) {}
    return;
  }

  if (!klic) { kresli(); return; }
  /* U číselného pole (CA #575) se porovnává a vrací to, co je opravdu
   * napsané — `value` vrací normalizovaný text a rozepsané „17," by po
   * překreslení přišlo o čárku. */
  const surove = typeof cisloPoleSurove === 'function' && typeof cisloPoleJe === 'function' && cisloPoleJe(a);
  const hodnota = surove ? cisloPoleSurove(a) : a.value;
  const rozepsano = hodnota !== a.defaultValue && String(a.tagName || '').toUpperCase() !== 'SELECT';   // #886
  let zac = null, kon = null;
  try { zac = a.selectionStart; kon = a.selectionEnd; } catch (e) {}
  kresli();
  const cil = [...document.querySelectorAll('input, textarea, select')]
    .find(x => renderKlicPole(x) === klic);
  if (!cil) return;
  if (rozepsano) {
    if (surove && cisloPoleJe(cil)) cisloPoleSuroveNastav(cil, hodnota); else cil.value = hodnota;
  }
  try {
    cil.focus({ preventScroll: true });
    if (rozepsano && zac != null && cil.setSelectionRange) cil.setSelectionRange(zac, kon);
  } catch (e) {}
}

function render() {
  renderPrihlaseniNejdriv();
  try {
    renderSFokusem(renderTelo);
    const b = document.getElementById('render-chyba');
    if (b) b.style.display = 'none';
    /* heat mapa (#26) jede s uživatelem: každé překreslení aplikace
     * překreslí i ji — jinak by po přepnutí záložky ukazovala staré prvky */
    if (typeof heatPoRenderu === 'function') heatPoRenderu();
    /* Interní poznámky (IK, J. V. 4. 11. 2026): pole roste s obsahem. */
    if (typeof poznamkyPoleVyskaVse === 'function') poznamkyPoleVyskaVse();
    /* Otevřené okno Nastavení se překresluje SPOLU s aplikací (21. 8. 2026
     * večer). Do té doby ho obnovoval jen `nastRefresh()` — jenže od chvíle,
     * kdy se do Nastavení přestěhovala karta Databáze, sedí v modálním okně
     * tlačítka („Zálohovat teď", „Uložit online", „Odhlásit"), jejichž obsluhy
     * volají obyčejný `render()`. Ten okno neznal, takže se po kliknutí
     * viditelně nestalo nic — hlášku i nový stav nikdo nevykreslil.
     * Hlášeno J. V.: „tlačítko zálohovat teď databázi nefunguje." */
    if (typeof nastOtevreno === 'function' && nastOtevreno()
        && typeof renderNastaveni === 'function') renderNastaveni();
  } catch (e) {
    renderChybaBanner(e);
    renderPrihlaseniNejdriv();          // ať zůstane cesta k přihlášení
    setTimeout(() => { throw e; });
  }
}

function renderTelo() {
  document.body.classList.toggle('role-user', !NAST.jeAdmin);
  document.body.classList.toggle('muze-admin', smiPohledAdmina());
  /* Ozubené kolo je jediný prvek, který se dál schovává třídou (je v šabloně,
   * ne v generovaném HTML). Dřív se řídilo třídou `role-user`; teď právem
   * `nastaveni.otevrit`, aby šlo Nastavení otevřít i vedoucímu. */
  /* #933 (J. V. 17. 12. 2026): kolo vidí i ten, kdo má v Nastavení stránku
   * danou natvrdo rolí (vedoucí → Controlling) — viz nastOtevritSmi. */
  document.body.classList.toggle('smi-nastaveni', typeof nastOtevritSmi === 'function' ? nastOtevritSmi() : smiZobrazit('nastaveni.otevrit'));
  /* „Zobrazit náklady" je přepínač uživatele, `sloupce.naklad` je právo od
   * administrátora. Sloupce se ukážou jen když platí obojí — bez práva zůstává
   * přepínač bez účinku, aby si obchodník nemohl nákladovou cenu odemknout sám. */
  document.body.classList.toggle('skryt-naklady', !(smiZobrazit('sloupce.naklad') && NAST.zobrazitNaklady));
  // #34: obalení zapisujících funkcí je jednorázové, ale musí proběhnout až
  // po sestavení celé aplikace – proto tady, ne na úrovni souboru.
  if (typeof zamekChranFunkce === 'function') zamekChranFunkce();
  if (typeof variantaUzamcena === 'function')
    document.body.classList.toggle('zamceno', variantaUzamcena(aktivniVarianta(ZAK)));
  if (typeof renderZamekLista === 'function') renderZamekLista();
  if (typeof renderNahledLista === 'function') renderNahledLista();
  if (typeof renderProstrediLista === 'function') renderProstrediLista();
  if (typeof renderZapisLista === 'function') renderZapisLista();
  if (typeof renderUkazkoveLista === 'function') renderUkazkoveLista();
  if (typeof renderBuildLista === 'function') renderBuildLista();
  renderRezimPill();
  renderVerzePill();
  renderKalkHlavicka();
  /* Obrazovky vyřazené strany (P6, zámek strany) se kreslí s vynulovanými
   * částkami — stranaNulujKresli; mimo vyřazenou stranu beze změny. */
  stranaNulujKresli('ock', () => {
    renderInputs(); renderOutputs();
    renderNabidkaOck();
    renderDetail();
    renderTechspec();
    renderSpecData();
    renderKryci();
  });
  stranaNulujKresli('proj', () => {
    if (typeof renderDetailProj === 'function') renderDetailProj();
    renderProj();
    renderKryciProj();
  });
  renderCenik();
  renderCenikProj();
  renderZakazka();
  if (typeof renderZakaznici === 'function') renderZakaznici();
  if (typeof renderSchvalovani === 'function') renderSchvalovani();
  aplikujViditelnostTabu();
  // #41: protokol o kalkulaci. Musí být PŘED historií – zapsaný řádek je změna
  // zakázky jako každá jiná a historie ho má vidět ve stejném překreslení,
  // jinak by „Zpět" vracelo nejdřív zápis do protokolu místo práce uživatele.
  if (typeof protokolTik === 'function') protokolTik();
  // Poslední krok: zaznamenat změnu do historie („Zpět") a naplánovat zálohu.
  // Musí být až tady – historie porovnává stav po dokončení všech úprav.
  if (typeof historieTik === 'function') historieTik();
  // Stejný důvod jako u historie: automatické uložení do složky se plánuje až
  // ze stavu po dokončení všech úprav, jinak by se ukládal rozpracovaný mezistav.
  if (typeof uloTik === 'function') uloTik();
  // Online databáze: nasazení platného ceníku (složka má přednost) a
  // automatické uložení online – stejné načasování jako u složky.
  if (typeof onlineTik === 'function') onlineTik();
}
