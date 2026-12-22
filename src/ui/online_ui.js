/* ========== ONLINE DATABÁZE – prohlížečová část (4. 8. 2026) ==========
 *
 * Zadání: „Ještě by to chtělo nějak vyřešit online databázi. Zatím se stále
 * mapuje Google drive a to asi není žádoucí. Na google drive se má odlévat
 * záloha databáze."
 *
 * Serverová strana žije v netlify/functions (Netlify Blobs) a testuje se
 * v Node (netlify/test_funkce.mjs). Tady je obsluha v prohlížeči:
 *
 *  - přihlášení e-mailem a heslem (relace = HttpOnly cookie, 12 hodin),
 *  - platný ceník se po přihlášení načte ze serveru a použije stejnou
 *    cestou jako ceník ze složky (progPouzij) — žádná druhá pravda,
 *  - zakázky se ukládají a otevírají online (server hlídá zámky
 *    odeslaných nabídek stejným kódem jako složka),
 *  - správa účtů (jen administrátor; reset hesla vždy administrátorem),
 *  - záloha databáze se ODLÉVÁ na Disk Google: po přihlášení administrátora
 *    se jednou denně sama zapíše do připojené složky, a kdykoli jde pořídit
 *    ručně (do složky i jako stažený soubor).
 *
 * KDO MÁ PŘEDNOST, KDYŽ JE PŘIPOJENÁ I SLOŽKA (přechodné období):
 * složka. Dokud je připojená složka _DB s databází programu, platí ceník
 * z ní — přesně jako dosud. Jakmile složka připojená není (cílový stav),
 * platí ceník online. Rozhoduje se to na jednom místě (onlineTik), takže
 * po odpojení složky se online ceník nasadí sám a aplikace nikdy nezůstane
 * stát na prázdném ceníku ze sestavení, když je odkud brát.
 *
 * NA file:// SE NIC NEVOLÁ: bez http(s) není odkud brát /api, sonda se
 * nespouští a karta jen vysvětlí, že online část ožije na serveru.
 * Harnessy nad file:// tak zůstávají bez síťových chyb v konzoli.
 * ======================================================================= */

const ONLINE_STAV = {
  bezi: false,       // /api/zdravi odpovědělo → běžíme na serveru s funkcemi
  prostredi: 'ostre',   // 'ostre' | 'test' – z /api/zdravi (proměnná PROSTREDI)
  prostrediPopis: '',   // volitelný text do pruhu (PROSTREDI_POPIS)
  sondaHotova: false,// první dotaz na /api/zdravi už doběhl (ať tak, či tak)
  serverVerze: '',   // verze nasazená na serveru (hlídka zastaralé stránky, 19. 8. 2026)
  nouzove: false,    // uživatel vědomě pokračuje bez přihlášení (server neběží)
  /* { email, jmeno, titul, funkce, telefon, role, podpis } po přihlášení.
   * Od 5. 8. 2026 (#145) nese účet i to, čím se člověk podepisuje pod cenovou
   * nabídkou — titul před jménem, funkci, telefon a sken podpisu s razítkem.
   * Dřív byl tenhle blok zapečený v šabloně, takže každá nabídka odcházela
   * pod jménem jednoho kolegy, ať ji dělal kdokoli. */
  ja: null,
  db: null,          // normalizovaná databáze programu ze serveru
  cenikPouzit: false,// online ceník je právě nasazený v aplikaci
  firma: null,       // { udaje, kdo, kdy } – firemní údaje ze serveru
  firmaPouzita: false,// online firemní údaje jsou právě nasazené v aplikaci
  /* Matice zobrazení ze serveru (#136): { matice, kdo, kdy }. Na rozdíl od
   * ceníku a firemních údajů tu není dvojka „ze serveru / ze složky" — matice
   * má jediný domov (server), takže se po načtení rovnou nasadí do NAST. */
  zobrazeni: null,
  rejstrik: [],      // rejstřík online zakázek
  otisky: [],        // souhrny záloh databáze (jen administrátor; bez dat)
  otiskyNacteno: false,
  kopieDisk: null,   // záznam poslední kopie otisku na Disk (#151 N6) — ze serveru, bez dat
  kopieDiskCeka: null,   // #571 DZ: { duvod, text } — denní kopie na Disk se po přihlášení nepořídila (proč)
  cenikCeka: null,   // #883: { soubor, text } — otevřená zakázka čeká na platný ceník (varování z onlineOtevri)
  prostrediZalohy: null,   // #552: prostředí záloh main | test | jiny — ze serveru (GET /api/zaloha_vynuceno)
  retenceVarovani: null,   // pojistka retence přeskočila mazání (K3-N13) — ze serveru
  zalohySmi: null,   // O-K9 #527: { potvrditUbytek, smazatPredObnovou } — rozhoduje server
  soubor: '',        // pod jakým jménem je otevřená zakázka online
  razitko: '',
  /* Kolize verzí při zápisu (nález V27, 8. 9. 2026): { soubor, kdo, naDisku,
   * kdy } dokud uživatel nezvolí „načíst znovu" nebo „přepsat". Dokud tu
   * něco je, autosave stojí a ruční uložení jen zopakuje hlášku. */
  kolize: null,
  ukladaBeh: null,   // právě běžící zápis (Promise) — druhý se za něj zařadí, autosave počká na příště
  posledni: '',      // co jsme naposledy zapsali (proti zbytečným zápisům)
  /* Kdy se naposledy povedl zápis do databáze. Lišta z toho ukazuje
   * „uloženo v HH:MM" – bez času vypadá stejně ráno i večer a obchodník
   * z ní nepozná, jestli tam poslední úprava opravdu je. Otevření zakázky
   * čas NENASTAVUJE: otevřít není totéž co uložit. */
  kdyUlozeno: null,
  /* Stav vyhledávání nabídek v záložce Přehled cenových nabídek (21. 8. 2026).
   * Je to nastavení okna, ne dat — do zakázky se neukládá. */
  prehled: { hledat: '', druh: 'vse', vybrane: [] },
  auto: true,
  timer: null,
  /* SÁM OD SEBE SE NIC NEUKLÁDÁ (nález V23-B, 4. 9. 2026).
   * Autosave zapisoval při každé změně obsahu ZAK — tedy i tehdy, když
   * zakázku změnila aplikace sama (srovnání s platným ceníkem hned po
   * otevření). Stačilo si starší nabídku „jen otevřít" a uložená verze byla
   * tiše přepsaná, bez jediného kliknutí a bez varování. Od téhle značky
   * platí: zápis až po SKUTEČNÉ editaci uživatele. Nastavuje ji
   * `onlineZmenaUzivatele()` z posluchačů na input/change a na kliknutí do
   * ovládacího prvku; otevření zakázky i uložení ji zase shodí. */
  zmenaUzivatele: false,
  sledujeme: false,       // posluchače událostí jsou nasazené (jen jednou)
  hledat: '',
  uzivatele: [],
  uzivateleNacteno: false, // seznam účtů už byl (aspoň jednou) vyžádán
  /* Formulář „založit účet" žije ve stavu, ne jen v polích: panel se při
   * každé akci překresluje a hodnoty v DOM by se ztratily. Maže se až po
   * ÚSPĚŠNÉM založení — po chybě zůstává vyplněný (4. 8. 2026 večer). */
  uzForm: { email: '', jmeno: '', titul: '', funkce: 'Obchodní technik', telefon: '',
            role: 'Obchodník', heslo: '' },
  /* Okno „Můj profil" (#145). Drží rozpracované hodnoty stejně jako uzForm:
   * panel se překresluje po každé akci (třeba po nahrání podpisu) a rozepsaný
   * telefon v poli DOM by se ztratil. */
  profil: null,
  profilHlaska: '',
  profilTyp: '',
  hesloPro: '',      // e-mail účtu, u kterého je rozbalený reset hesla
  kontaktPro: '',    // e-mail účtu, u kterého je rozbalená úprava kontaktu (titul, funkce, telefon)
  formEmail: '',     // přihlašovací formulář přežívá překreslení
  formHeslo: '',
  hlaska: '',
  hlaskaTyp: '',     // '' | 'varovani' | 'chyba'
  hesloHlaska: '',   // hláška v okně změny vlastního hesla
  pracuje: false,
};

/* Počet zakázek česky: 1 zakázka, 2–4 zakázky, jinak (i 0) zakázek. */
function onlinePocetText(n) {
  return onlineSklon(n, 'zakázka', 'zakázky', 'zakázek');
}
/* Počet s podstatným jménem česky (#529, „1 účtů" v Nastavení → Databáze):
 * 1 → jedna, 2–4 → dve, jinak (0, 5+, záporné, desetinné) → pet. */
function onlineSklon(n, jedna, dve, pet) {
  return n + ' ' + (n === 1 ? jedna : (n >= 2 && n < 5 && n === Math.floor(n) ? dve : pet));
}

function onlineMozne() {
  return typeof location !== 'undefined' && /^https?:$/.test(location.protocol)
    && typeof fetch === 'function';
}

/* Adresa serveru do textů v UI (nadpis karty Online databáze). Bere se
 * z adresy stránky, ne z konstanty: tentýž build běží na
 * engscalc.netlify.app, na sesterském schaftscalc i na testovacím webu,
 * a napevno zapsaná doména (do 7. 9. 2026) platila jen pro jeden z nich.
 * Ze souboru (file://) adresa není — vrací ''. */
function onlineAdresa() {
  return onlineMozne() ? location.host : '';
}

function onlineZprava(text, typ) {
  ONLINE_STAV.hlaska = text || '';
  ONLINE_STAV.hlaskaTyp = typ || '';
}

/* #883 (K878-I1, ověření #878 na testu 8. 12. 2026): varování „Platný ceník
 * se zatím nenačetl" z otevření zakázky u správce přepsala souhrnná hláška
 * záloh po přihlášení („Denní kopie zálohy na Disk čeká…"). Varování
 * o ceníku má přednost: dokud otevřená zakázka na platný ceník čeká, předřadí
 * se hlášce, která ho přepsala (obě zůstanou vidět). Jakmile platný ceník
 * je, nebo je otevřená jiná zakázka, nic se nepřidává. */
function onlineCenikCekaPredrad() {
  const c = ONLINE_STAV.cenikCeka;
  if (!c || !c.text || c.soubor !== ONLINE_STAV.soubor || onlineVerzeInfo().verze != null) return false;
  const h = ONLINE_STAV.hlaska || '';
  if (h.indexOf(c.text) >= 0) return false;
  onlineZprava(c.text + (h ? ' ' + h : ''), 'varovani');
  return true;
}

function jeAdminOnline() {
  return !!(ONLINE_STAV.ja && ONLINE_STAV.ja.role === 'Administrátor');
}

/* Jedno místo pro všechna volání /api. Vypršelá relace (401) se pozná tady:
 * stav přihlášení se shodí, aby karta nelhala, a chyba se předá dál. */
/* `metoda` (20. 8. 2026) je nepovinná — potřebuje ji jen mazání karty
 * zákazníka (DELETE). Bez ní se chová přesně jako dosud: bez těla GET,
 * s tělem POST. */
/* `volby.casMs` (PN2 #870, návrh § 9): časový limit jen pro zápisy do Pipedrive.
 * Po limitu chyba s `casLimit: true`; síťová chyba (fetch neodpověděl) s `sit: true`
 * a českou větou místo textu prohlížeče. Bez `volby` beze změny. */
function onlineApi(cesta, telo, metoda, volby) {
  const o = { credentials: 'same-origin' };
  if (telo !== undefined && telo !== null) {
    o.method = 'POST';
    o.headers = { 'Content-Type': 'application/json' };
    o.body = JSON.stringify(telo);
  }
  if (metoda) o.method = metoda;
  /* `volby.keepalive` (PN2 N1): požadavek přežije zavření stránky — prohlížeč ho pustí jen do 64 kB těla. */
  if (volby && volby.keepalive && o.body && o.body.length < 60000) o.keepalive = true;
  const casMs = volby && +volby.casMs > 0 ? +volby.casMs : 0;
  let casovac = null, ac = null;
  if (casMs && typeof AbortController === 'function') { ac = new AbortController(); o.signal = ac.signal; casovac = setTimeout(() => ac.abort(), casMs); }
  let pozadavek = fetch(cesta, o);
  if (casMs) {
    pozadavek = pozadavek.then(r => { clearTimeout(casovac); return r; }, e => {
      clearTimeout(casovac);
      const vyprselo = !!(ac && ac.signal.aborted);
      const x = new Error(vyprselo ? 'Server neodpověděl do ' + Math.round(casMs / 1000) + ' s — výsledek zápisu se nepotvrdil.'
        : 'Spojení se serverem se nepodařilo (síť).');
      if (vyprselo) x.casLimit = true; else x.sit = true;
      x.data = {}; x.stav = 0;
      throw x;
    });
  }
  return pozadavek.then(r => r.json().catch(() => ({})).then(d => {
    /* 401 s kódem `hesloSpravce` (B77, 13. 10. 2026) je špatné heslo
     * k potvrzení citlivé akce, ne vypršelé přihlášení — relace platí dál. */
    if (r.status === 401 && ONLINE_STAV.ja && d.kod !== 'hesloSpravce') {
      ONLINE_STAV.ja = null; ONLINE_STAV.db = null; ONLINE_STAV.cenikPouzit = false;
      onlineZprava('Přihlášení vypršelo – přihlaste se prosím znovu.', 'varovani');
    }
    if (!r.ok || d.ok === false) {
      const e = new Error(d.chyba || ('server odpověděl ' + r.status));
      /* Celá odpověď jde s chybou dál (`e.data`). Odmítnutí občas nese vedle
       * hlášky i údaj, se kterým se dá pracovat — třeba počet zakázek, kvůli
       * kterým nešlo smazat účet. Bez toho by ho volající musel luštit z textu. */
      e.data = d; e.stav = r.status;
      throw e;
    }
    return d;
  }));
}

/* ---------- start a přihlášení ---------- */

/* Uživatel opravdu něco udělal — od téhle chvíle smí autosave zapisovat.
 * Záměrně se nesleduje `set()` ani jiná datová cesta: zakázkou hýbe i sama
 * aplikace (přepočet, migrace, zrcadlení kurzu) a právě to se nemá ukládat.
 * Sledují se proto UDÁLOSTI OD ČLOVĚKA. */
function onlineZmenaUzivatele(ev) {
  if (onlineUdalostZPrihlaseni(ev)) return;
  ONLINE_STAV.zmenaUzivatele = true;
}
/* PŘIHLAŠOVACÍ FORMULÁŘ NENÍ PRÁCE NA ZAKÁZCE (nález N34 revize v22.9.9).
 *
 * Posluchače níž sedí na celém dokumentu v zachycovací fázi — a přihlašovací
 * okno je v tomtéž dokumentu. Kdo po vypršení relace napsal e-mail a heslo
 * a klikl „Přihlásit", měl značku „uživatel něco udělal" nastavenou dřív, než
 * se vůbec přihlásil. Návrat k poslední zakázce (#302) se pak neprovedl
 * (`onlineObnovPosledni` na značku čeká) a otisk uložení se neposunul, takže
 * aplikace hlásila neuložené změny, které nikdo neudělal. Oprava N12/N13 tím
 * platila jen pro F5 se živou relací — přesně to, co měřil harness.
 *
 * Značka má dál chránit rozdělanou práci, proto se nemaže po přihlášení
 * (kdo pracoval offline a pak se přihlásil, o ochranu nepřijde). Jen se
 * nepočítají události, které vznikly uvnitř přihlašovacího okna. */
function onlineUdalostZPrihlaseni(ev) {
  const t = ev && ev.target;
  return !!(t && typeof t.closest === 'function' && t.closest('#prihlaseni-overlay'));
}

/* Zavolá se jednou při startu (z onlineStart). Posluchače jsou v zachycovací
 * fázi, aby je nezastavil žádný stopPropagation po cestě. */
function onlineSledujUzivatele() {
  if (ONLINE_STAV.sledujeme || typeof document === 'undefined') return;
  ONLINE_STAV.sledujeme = true;
  ['input', 'change'].forEach(t => document.addEventListener(t, onlineZmenaUzivatele, true));
  /* Tlačítka mění data taky (přidat položku, ↺, zaškrtnutí v tabulce);
   * pouhé přepnutí záložky ale změnou není — proto se ptáme na ovládací
   * prvek, ne na jakýkoli klik. Samotná značka nestačí k zápisu: obsah
   * zakázky se pořád musí lišit od toho, co je uložené. */
  document.addEventListener('click', ev => {
    const t = ev.target;
    if (t && typeof t.closest === 'function' && t.closest('button, input, select, textarea'))
      onlineZmenaUzivatele(ev);
  }, true);
}

function onlineStart() {
  if (!onlineMozne()) return;
  ONLINE_STAV.sondaHotova = false;
  renderPrihlaseni();
  fetch('/api/zdravi').then(r => (r.ok ? r.json() : null)).then(z => {
    if (!z || !z.ok) return null;
    ONLINE_STAV.bezi = true;
    ONLINE_STAV.serverVerze = z.verze || '';
    /* Testovací web se musí poznat na první pohled (20. 8. 2026) — viz
     * renderProstrediLista(). */
    ONLINE_STAV.prostredi = z.prostredi || 'ostre';
    ONLINE_STAV.prostrediPopis = z.popisProstredi || '';
    onlineVerzeHlidkaStart();
    // Cookie relace mohla přežít obnovení stránky – zeptáme se, kdo jsme.
    return fetch('/api/ja', { credentials: 'same-origin' })
      .then(r => (r.ok ? r.json() : null))
      .then(ja => (ja && ja.ok ? onlinePoPrihlaseni(ja) : null))
      .catch(() => null);
  }).catch(() => null)
    .then(() => {
      ONLINE_STAV.sondaHotova = true;
      if (typeof render === 'function') render();
      /* První pokus o načtení doběhl — červená lišta ukázkových dat smí
       * přestat čekat (S5, v15.10.4; viz ukazkoveCekaniKonec). */
      if (typeof ukazkoveCekaniKonec === 'function') ukazkoveCekaniKonec();
    });
}

/* Hlídka nasazené verze (19. 8. 2026): stránka zůstává otevřená celé dny,
 * nasazení nové dávky ji samo nepřekreslí. Každých 10 minut se server zeptáme
 * na verzi; rozdíl ukáže červený štítek v hlavičce (renderVerzePill). */
let onlineVerzeCasovac = null;
function onlineVerzeHlidkaStart() {
  if (onlineVerzeCasovac) return;
  /* Od 8. 9. 2026 rozdíl verzí stránku zablokuje (renderVerzeOverlay), tak
   * ať se na něj nečeká deset minut: dotaz každé 3 minuty a navíc při každém
   * návratu do záložky nebo okna — přesně tehdy se s aplikací začne pracovat. */
  onlineVerzeCasovac = setInterval(() => { onlineVerzeTik(); onlineZobrazeniObnov(); }, 3 * 60 * 1000);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { onlineVerzeTik(); onlineZobrazeniObnov(); } });
    window.addEventListener('focus', () => { onlineVerzeTik(); onlineZobrazeniObnov(); });
  }
}

/* NASTAVENÍ ZOBRAZENÍ SE PŘIHLÁŠENÉMU OBCHODNÍKOVI OBNOVUJE SAMO
 * (23. 9. 2026, hlášeno J. V.: „když vyberu skrýt, tak obchodník sekci
 * stále vidí").
 *
 * Matice se dosud četla jen při přihlášení. Obchodník, který měl aplikaci
 * otevřenou, tedy skrytou sekci viděl dál — až do obnovení stránky, a to
 * i celé dny (stránka zůstává otevřená, viz hlídka verze výš). Teď se
 * matice přečte znovu spolu s hlídkou verze: každé 3 minuty a při návratu
 * do okna, nejčastěji jednou za minutu. Překresluje se, JEN když se něco
 * změnilo — jinak by návrat do okna zbytečně sahal do obrazovky.
 *
 * Administrátora to vynechává: matici sám upravuje a ukládá (včetně
 * odloženého uložení panelu za 800 ms), takže stažení by mu mohlo přepsat
 * zaškrtnutí, které ještě neodešlo. */
let onlineZobrazeniObnovCas = 0;
function onlineZobrazeniObnov(vynutit) {
  if (typeof ONLINE_STAV === 'undefined' || !ONLINE_STAV.ja || jeAdminOnline()) return Promise.resolve(false);
  const ted = Date.now();
  if (!vynutit && ted - onlineZobrazeniObnovCas < 60 * 1000) return Promise.resolve(false);
  onlineZobrazeniObnovCas = ted;
  return onlineApi('/api/zobrazeni').then(o => {
    const nova = (o.zobrazeni && o.zobrazeni.matice) ? o.zobrazeni : null;
    const otisk = z => JSON.stringify(z ? z.matice : null);
    if (otisk(nova) === otisk(ONLINE_STAV.zobrazeni)) return false;
    ONLINE_STAV.zobrazeni = nova;
    onlineZobrazeniNasad(nova ? nova.matice : null);
    if (typeof render === 'function') render();
    return true;
  }).catch(() => false);      // ticho: platí dál, co je načtené; hlásí se až chyba při přihlášení
}
function onlineVerzeTik() {
  return fetch('/api/zdravi').then(r => (r.ok ? r.json() : null)).then(z => {
    if (!z || !z.ok) return false;
    const nova = z.verze || '';
    if (nova === ONLINE_STAV.serverVerze) return false;
    ONLINE_STAV.serverVerze = nova;
    if (typeof renderVerzePill === 'function') renderVerzePill();
    return true;
  }).catch(() => false);
}

function onlinePrihlas() {
  const email = String(ONLINE_STAV.formEmail || '').trim();
  const heslo = String(ONLINE_STAV.formHeslo || '');
  if (!email || !heslo) { onlineZprava('Zadejte e-mail i heslo.', 'varovani'); render(); return Promise.resolve(false); }
  ONLINE_STAV.pracuje = true; render();
  /* #571 DZ: o právo zápisu do složky kopie na Disk se žádá TEĎ, ve stejném
   * gestu (klik / Enter) a ještě před `await` přihlášení — po něm už prohlížeč
   * žádost bez kliknutí odmítne. Výsledek si vezme onlineKopieDiskAuto. */
  kopieDiskPravoPredem();
  return onlineApi('/api/prihlaseni', { email, heslo })
    /* #554: heslo jen předané samočinné kopii na Disk (onlineKopieDiskAuto),
     * nikam se neukládá; obnovené sezení (F5) ho nemá → jen připomínka. */
    .then(o => { ONLINE_STAV.formHeslo = ''; return onlinePoPrihlaseni(o, heslo).then(() => true); })
    .catch(e => { onlineZprava('Přihlášení se nepodařilo: ' + e.message, 'varovani'); return false; })
    .then(v => { ONLINE_STAV.pracuje = false; render(); return v; });
}

/* Po přihlášení se aplikace srovná podle serveru: jméno do razítek a
 * protokolu, role do viditelnosti záložek (skutečná práva beztak hlídá
 * server – upravenému klientovi role v prohlížeči nepomůže). */
function onlinePoPrihlaseni(ja, hesloPrihlaseni) {
  nastaveniVyprazdni();                            // NN PR-T1: nic z okna Nastavení předchozího účtu
  /* #913 PRIH1: jiný účet než naposledy v tomhle prohlížeči = čisté okno
   * (Nová zakázka, Kalkulace OCK, bez kroků Zpět a cizí zálohy). Před
   * nastavením ONLINE_STAV.ja, ať se nic z toho nepřipíše novému účtu. */
  const predchoziUcet = onlinePredchoziUcet();
  if (onlineJinyUcet(predchoziUcet, ja && ja.email)) onlinePracovniStavZapomen(predchoziUcet, ja.email);
  onlineUcetZapamatuj(ja && ja.email);
  ONLINE_STAV.ja = { email: ja.email, jmeno: ja.jmeno || '', role: ja.role,
    titul: ja.titul || '', funkce: ja.funkce || '', telefon: ja.telefon || '',
    podpis: ja.podpis || '',
    /* Jen u administrátora (#278, B57); jinde undefined = server to neřekl. */
    spravceNastaven: (typeof ja.spravceNastaven === 'boolean') ? ja.spravceNastaven : undefined,
    /* NN #712: stav připomínek ze serveru (při VYP klient nic nenačítá). */
    pripominky: ja.pripominky && typeof ja.pripominky === 'object' ? { zapnuto: ja.pripominky.zapnuto !== false,
      smiOdesilat: !!ja.pripominky.smiOdesilat } : undefined };
  ONLINE_STAV.uzivateleNacteno = false;   // seznam účtů se načte čerstvý
  if (typeof NAST !== 'undefined') {
    NAST.uzivatel = ja.jmeno || ja.email;
    NAST.jeAdmin = ja.role === 'Administrátor';
  }
  onlineZprava('Přihlášen: ' + (ja.jmeno || ja.email) + ' (' + ja.role + ').');
  /* Matice zobrazení se načítá spolu s ostatním — a hlavně PŘED prvním
   * překreslením, aby rozhraní hned napoprvé odpovídalo roli. Kdyby dorazila
   * později, obchodník by na okamžik zahlédl ceníky a pak by mu zmizely. */
  /* CO DO ZAKÁZKY NASYPALO SAMO PŘIHLÁŠENÍ, NENÍ NEULOŽENÁ PRÁCE UŽIVATELE
   * (nálezy N12 a N13, 22. 9. 2026).
   *
   * Načtení níž vtiskne čerstvé zakázce PLATNÝ CENÍK (`progSrovnejNedotcene`
   * uvnitř `onlineNactiProgram`) a MATICI ZOBRAZENÍ
   * (`onlineZobrazeniDoCerstveZakazky` uvnitř `onlineNactiZobrazeni`).
   * `HIST.ulozenoJako` přitom nese otisk pořízený PŘI STARTU stránky, tedy
   * ještě s hodnotami z kódu — od téhle chvíle tedy `historieNeulozeno()`
   * vrací true, přestože se člověk ničeho nedotkl.
   *
   * Platilo to na DVOU místech naráz a obě bolela:
   *   · `onlineObnovPosledni()` se na to ptala a návrat k poslední zakázce
   *     odmítla — po F5 dostal obchodník prázdný formulář (N13),
   *   · `onlineOtevri()` na to otevře DIALOG „máte neuložené změny", takže
   *     i když se návrat spustil, čekal na odpověď na otázku, která nedávala
   *     smysl.
   *
   * Protože obě načtení běží v jednom `Promise.all`, záleželo na jejich
   * pořadí — sada `overit_prirazka_cenik.mjs` proto padala jednou ze tří,
   * což je ten nejhorší druh chyby: ta, které se přestane věřit.
   *
   * Otisk se proto posune AŽ PO všech načteních a JEN TEHDY, když člověk
   * před přihlášením do formuláře nesáhl. `zmenaUzivatele` nastavují
   * posluchače na `input`/`change`/klik, tedy události od člověka; kdo měl
   * rozdělanou práci, o ni nepřijde. */
  const byloOdUzivatele = !!ONLINE_STAV.zmenaUzivatele;
  /* Červená lišta „ceník není nahraný" počká, než se ceník stáhne a nasadí
   * (PS #558) — jinak po přihlášení svítila, dokud nepřišel. */
  if (typeof ukazkoveOvereniZacni === 'function') ukazkoveOvereniZacni();
  if (ONLINE_STAV.funkce) delete ONLINE_STAV.funkce;
  /* VS #570 (E2): vypínač se čte po přihlášení — se ZAPNUTOU funkcí má
   * i zakázka s jednou šachtou v zadání pole Počet variant a Počet kusů
   * (R17, R20). Chyba načtení = vypnuto (onlineNactiFunkce ji spolkne). */
  return Promise.all([onlineNactiProgram(), onlineNactiFirmu(), onlineNactiZobrazeni(), onlineNactiRejstrik(),
                      onlineNactiFunkce(),
                      onlineNactiSablony(),
                      /* připomínky z aplikace (PR) — chybu spolknou samy */
                      typeof pripominkyPoPrihlaseni === 'function' ? pripominkyPoPrihlaseni() : Promise.resolve(),
                      /* PN2 #870: seznam „Pipedrive – nepřeneseno“ a stav zápisu (volba O5) — chybu spolkne sám */
                      typeof pnUiNacti === 'function' ? pnUiNacti() : Promise.resolve(),
                      /* #894 UA1: úkoly administrátora (schvalování) a časovač obnovy — chybu spolkne samo */
                      typeof ukolyPoPrihlaseni === 'function' ? ukolyPoPrihlaseni().catch(() => false) : Promise.resolve(),
                      /* zveřejněný slovník překladů (#401) — na ceníku nezávisí */
                      onlineNactiSlovnik(),
                      /* controlling (#447) — přednačtení jen administrátorovi (kvůli
                       * upozornění u ceníku); vedoucímu (#923) se načte líně při
                       * otevření záložky. Chyba načtení přihlášení nezastaví. */
                      (typeof ctrlUiNacti === 'function' && typeof jeAdminOnline === 'function' && jeAdminOnline())
                        ? ctrlUiNacti() : Promise.resolve(),
                      /* analytika (#27): zjistit, jestli je sběr zapnutý, a nastartovat ho */
                      typeof analytikaPoPrihlaseni === 'function' ? analytikaPoPrihlaseni() : Promise.resolve()])
    /* SPOLEČNÉ DODATKOVÉ TEXTY AŽ PO CENÍKU, NE VEDLE NĚJ (22. 9. 2026).
     * `onlineNactiProgram` vyměňuje obsah DEFAULT_CENIK na místě
     * (`progPouzij` → `konfigNahradVMiste`). Kdyby se texty vlévaly souběžně
     * v témže `Promise.all`, rozhodovalo by pořadí a při nešťastném pořadí by
     * je výměna ceníku smazala. Tahle chyba by se přitom projevila jednou za
     * čas a vypadala jako „texty se občas neukážou" — přesně ten druh
     * nestability, který 22. 9. ráno řešila dávka 2. */
    .then(() => onlineNactiPopisy())
    .then(() => {
      if (!byloOdUzivatele && typeof historieOznacUlozeno === 'function') historieOznacUlozeno();
    })
    /* #913 PRIH1: záloha označená účtem se nabízí až po jeho přihlášení. */
    .then(() => { if (typeof historieZalohaPoPrihlaseni === 'function') historieZalohaPoPrihlaseni(); })
    .then(() => onlineObnovPosledni())
    /* P2 (23. 10. 2026): stav dealu zakázky, která byla otevřená už před
     * přihlášením (ze souboru, ze zálohy). Návrat k poslední zakázce se ptá
     * sám; tady se pak druhý dotaz nepošle (pdStavObnovZak, K7-K6). */
    .then(() => { pdStavObnovZak(); })
    .then(() => { if (jeAdminOnline()) onlineZalohaAuto(hesloPrihlaseni); });
}

/* SLEVY ZE SERVERU (revize 13. 10. 2026, B101/B105). Server rozhodnutí
 * o slevě razí (čas) nebo vrací uložené (rozhodnutí bez práva). Převezme se
 * jen u varianty, jejíž slevu uživatel mezi odesláním a odpovědí neměnil. */
function onlineSlevyOtisk(zak) {
  const out = {};
  ((zak && zak.varianty) || []).forEach(v => {
    if (v && v.data) out[v.id] = JSON.stringify([v.data.sleva || null, v.data.slevaProj || null, v.data.cenovaVyjimka || null,
      v.data.rucniCeny || null]);
  });
  return out;
}
function onlineSlevyZeServeru(slevy, odeslane) {
  if (!Array.isArray(slevy) || !ZAK || !Array.isArray(ZAK.varianty)) return 0;
  const ted = onlineSlevyOtisk(ZAK);
  let zmen = 0;
  slevy.forEach(s => {
    const v = s && ZAK.varianty.find(x => x && x.id === s.id);
    if (!v || !v.data || !odeslane || ted[v.id] !== odeslane[v.id]) return;
    /* Cenová výjimka (13. 10. 2026) — razí ji server jako slevu; starší
     * server pole neposílá, pak se nechá, jak je. */
    const sVyj = ('cenovaVyjimka' in s) ? (s.cenovaVyjimka || null) : (v.data.cenovaVyjimka || null);
    /* Ruční ceny položek (#561): razítko potvrzení z relace. */
    const sRc = ('rucniCeny' in s) ? (s.rucniCeny || null) : (v.data.rucniCeny || null);
    const novy = JSON.stringify([s.sleva || null, s.slevaProj || null, sVyj, sRc]);
    if (novy === ted[v.id]) return;
    if (sRc) v.data.rucniCeny = JSON.parse(JSON.stringify(sRc));
    else delete v.data.rucniCeny;
    if (s.sleva) v.data.sleva = JSON.parse(JSON.stringify(s.sleva));
    if (s.slevaProj) v.data.slevaProj = JSON.parse(JSON.stringify(s.slevaProj));
    if (sVyj) v.data.cenovaVyjimka = JSON.parse(JSON.stringify(sVyj));
    else delete v.data.cenovaVyjimka;
    zmen++;
  });
  if (zmen && typeof syncVarianta === 'function') { try { syncVarianta(); render(); } catch (e) { /* nevadí */ } }
  return zmen;
}

/* RAZÍTKO PŘIJETÍ ZÁMKU ZE SERVERU (K40-S1, #580). `zamek.prijato` píše jen
 * server při prvním přijetí nového zámku; odpověď uložení ho vrací
 * (`zamkyPrijato: { <id varianty>: <ISO> }`) a prohlížeč si ho dopíše do
 * místní kopie zámku — pole data v kartě Prodáno pak bere mez touž funkcí
 * jako server (prodDatumMez). Starší server pole neposílá → nic. Mění `zak`
 * (objekt), vrací počet doplněných zámků. */
function onlinePrijatoZeServeru(zak, mapa) {
  if (!zak || !Array.isArray(zak.varianty) || !mapa || typeof mapa !== 'object') return 0;
  let n = 0;
  zak.varianty.forEach(v => {
    const p = v && Object.prototype.hasOwnProperty.call(mapa, v.id) ? mapa[v.id] : undefined;
    if (typeof p !== 'string' || !v.zamek || !v.zamek.zamceno || v.zamek.prijato === p) return;
    v.zamek.prijato = p; n++;
  });
  return n;
}

/* AUTOR ZE SERVERU (#890 OP30-N1, 9. 12. 2026). Autora zakázky (a jeho jméno)
 * píše jen server — u nové zakázky z relace při prvním uložení. Odpověď uložení
 * ho vrací a prohlížeč si ho převezme; bez toho zůstal ZAK.autor prázdný a autor
 * nové zakázky neviděl po tisku pruh „Opravit nabídku“ (op30Posud) až do
 * znovuotevření. Starší server pole neposílá → nic. Vrací true, když se něco změnilo. */
function onlineAutorZeServeru(zak, o) {
  if (!zak || typeof zak !== 'object' || !o || typeof o !== 'object' || typeof o.autor !== 'string') return false;
  let zmena = false;
  if (zak.autor !== o.autor) { zak.autor = o.autor; zmena = true; }
  if (typeof o.autorJmeno === 'string') { if (zak.autorJmeno !== o.autorJmeno) { zak.autorJmeno = o.autorJmeno; zmena = true; } }
  else if ('autorJmeno' in zak) { delete zak.autorJmeno; zmena = true; }
  return zmena;
}

/* B171 (audit 15. 10. 2026, dávka H1): odhlášení zvedá verzi hesla
 * (B6, functions/odhlaseni.mjs), takže ukončí relace tohoto účtu na VŠECH
 * zařízeních. Tlačítko to říká v nápovědě a panel online i větou — jinak
 * uživatel nechápe, proč je odhlášený i v telefonu. UI je jen česky
 * (překlady EN/DE/FR se týkají dokumentů, ne rozhraní). */
const ODHLASIT_TITULEK = 'Odhlásí vás na všech zařízeních, kde jste tímto účtem přihlášeni (počítač, telefon, tablet).';

/* NN PR-T1 (zkouška na testu v22.11.5): okno Nastavení se vykresluje při
 * otevření (otevriNastaveni → renderNastaveni), ale skryté zůstávalo v DOM —
 * po odhlášení správce v něm ležela záložka Připomínky s e-maily autorů
 * a plným snímkem (~157 kB) a další účet ve stejném okně ji našel. Při
 * odhlášení i novém přihlášení se okno zavře a jeho obsah vyprázdní. */
function nastaveniVyprazdni() {
  if (typeof document === 'undefined') return;
  const o = document.getElementById('nastaveni-overlay'); if (o) o.style.display = 'none';
  const p = document.getElementById('nastaveni-panel'); if (p) p.innerHTML = '';
}

function onlineOdhlas() {
  return onlineApi('/api/odhlaseni', {}).catch(() => null).then(() => {
    const vladlOnline = ONLINE_STAV.cenikPouzit;
    const vladlaFirma = ONLINE_STAV.firmaPouzita;
    /* #913 PRIH1: okno po odhlášení neukazuje zakázku ani kartu odhlášeného
     * účtu. Rozepsaná záloha se nejdřív dopíše (patří jemu — po jeho
     * přihlášení se nabídne, jiný účet ji smaže). */
    const odhlasenyUcet = typeof onlinePredchoziUcet === 'function'
      ? (onlineUcetNorm(ONLINE_STAV.ja && ONLINE_STAV.ja.email) || onlinePredchoziUcet()) : '';
    if (typeof HIST !== 'undefined' && HIST.autoTimer && typeof historieZalohaZapis === 'function') historieZalohaZapis();
    ONLINE_STAV.ja = null; ONLINE_STAV.db = null; ONLINE_STAV.cenikPouzit = false;
    ONLINE_STAV.firma = null; ONLINE_STAV.firmaPouzita = false;
    ONLINE_STAV.cenikCeka = null;   // #883
    /* Matice zpět na výchozí: odhlášený nemá čím doložit, komu co přidělil
     * administrátor, a výchozí stav je ten opatrnější (navíc nevidí nikdo). */
    ONLINE_STAV.zobrazeni = null; onlineZobrazeniNasad(null);
    onlineZobrazeniHesloZapomen();                 // B168: heslo k matici jen v rámci přihlášení
    if (typeof NAST !== 'undefined') NAST.nahledRole = '';
    ONLINE_STAV.rejstrik = []; ONLINE_STAV.soubor = ''; ONLINE_STAV.razitko = ''; ONLINE_STAV.posledni = '';
    ONLINE_STAV.smazana = ''; ONLINE_STAV.smazanaText = '';   // K54-N1 dorevize D4
    onlinePoslednizapamatuj('');   // po odhlášení se nikam nevracíme
    ONLINE_STAV.kdyUlozeno = null;
    ONLINE_STAV.uzivatele = []; ONLINE_STAV.uzivateleNacteno = false; ONLINE_STAV.formHeslo = '';
    /* Připomínky (N2 revize PR): rozepsaný text, snímek i klíč nesmí přežít odhlášení. */
    if (typeof pripominkyReset === 'function') pripominkyReset();
    if (typeof pnUiReset === 'function') pnUiReset();   // PN2 #870
    if (typeof ukolyReset === 'function') ukolyReset();   // #894 UA1
    nastaveniVyprazdni();                          // NN PR-T1: vykreslené Nastavení nesmí přežít odhlášení
    /* Náhled cizího uživatele se odhlášením ruší — po přihlášení nikdy
     * nikdo nesmí zdědit cizí pohled po předchozím sezení (20. 8. 2026). */
    if (typeof nahledVypni === 'function' && NAST.nahledUzivatel) { NAST.nahledUzivatel = null; NAST.nahledRole = ''; NAST.nahledMenu = false; }
    ONLINE_STAV.otisky = []; ONLINE_STAV.otiskyNacteno = false;
    ONLINE_STAV.sablonyRejstrik = null;   // šablony patří přihlášeným (#139)
    if (typeof onlinePracovniStavZapomen === 'function') onlinePracovniStavZapomen(odhlasenyUcet, '');   // #913 PRIH1
    /* Zveřejněný slovník (#401) patří přihlášeným stejně jako ceník: po
     * odhlášení se jeho hesla vrátí na znění zabudované v aplikaci. */
    if (ONLINE_STAV.slovnikPolozeno && ONLINE_STAV.slovnikPolozeno.length && typeof slovnikPoloz === 'function')
      onlineSlovnikPoloz({});
    ONLINE_STAV.slovnik = null;
    /* analytika (#26): případná zapnutá heat mapa po odhlášení zhasne
     * a sběr se zastaví (analytikaBezi bez přihlášení nic nepustí) */
    if (typeof ANL !== 'undefined' && ANL.heat) {
      ANL.heat = false;
      if (typeof heatSmaz === 'function') { heatSmaz(); heatPanelSmaz(); }
    }
    if (ONLINE_STAV.timer) { clearTimeout(ONLINE_STAV.timer); ONLINE_STAV.timer = null; }
    /* Když v aplikaci vládl online ceník, po odhlášení k němu už není zdroj –
     * návrat k ceníku ze sestavení, stejná úvaha jako při odpojení složky. */
    if (vladlOnline && typeof progJede === 'function' && !progJede()
      && typeof progZpetNaBuild === 'function') progZpetNaBuild();
    /* Totéž s firemními údaji: odhlášený uživatel nemá čím doložit, že v
     * hlavičce nabídky je skutečná firma. Vrátí se vzorek ze sestavení
     * i s červenou lištou — raději viditelně vymyšlené než tiše zastaralé. */
    if (vladlaFirma && typeof NAST !== 'undefined' && typeof konfigNahradVMiste === 'function')
      konfigNahradVMiste(NAST.firma, firmaDefault());
    onlineZprava('Odhlášeno. Aplikace se vrátila k cenám, které má odkud doložit '
      + '(složka, jinak ceník ze sestavení).');
    render();
  });
}

/* ---------- platný ceník ze serveru ---------- */

function onlineNactiProgram() {
  return onlineApi('/api/program').then(o => {
    ONLINE_STAV.db = o.db ? programNormalizuj(o.db) : null;
    /* Nasazení nechává na onlineTik – tam je jediné místo, které ví,
     * jestli zrovna nevládne složka. */
    ONLINE_STAV.cenikPouzit = false;
    /* Žádný zveřejněný ceník → není co čekat, chybí opravdu (PS #558). */
    if (!(ONLINE_STAV.db && ONLINE_STAV.db.platny) && typeof ukazkoveOvereniKonec === 'function') ukazkoveOvereniKonec();
    return true;
  }).catch(e => {
    onlineZprava('Platný ceník se ze serveru nepodařilo načíst: ' + e.message, 'varovani');
    if (typeof ukazkoveOvereniKonec === 'function') ukazkoveOvereniKonec();
    return false;
  });
}

function onlineVerzeInfo() {
  const p = ONLINE_STAV.db && ONLINE_STAV.db.platny;
  return p ? { verze: p.verze, platnoOd: p.platnoOd || '' } : { verze: null, platnoOd: '' };
}

/* Zveřejnění online – stejná úvaha jako progZverejni nad složkou, jen zápis
 * jde na server (a server si admina i „beze změny" zkontroluje ještě sám). */
async function onlineZverejni(preddanaPozn) {
  if (!jeAdminOnline()) { onlineZprava('Zveřejnit ceník smí jen administrátor.', 'varovani'); render(); return Promise.resolve(false); }
  const ctx = progKontext('');
  /* Táž zábrana jako u složkové cesty (P1). Obě cesty berou podklad ze
   * `progKontext`, takže by bez ní online zveřejnění zůstalo otevřené —
   * a právě tudy odešla vadná verze 27. */
  if (typeof progZverejniPojistka === 'function' && !progZverejniPojistka(ctx))
    return Promise.resolve(false);
  if (ONLINE_STAV.db && programBezeZmeny(ONLINE_STAV.db, ctx)) {
    onlineZprava('Ceník této varianty se od online verze neliší – není co zveřejňovat.');
    render(); return Promise.resolve(false);
  }
  /* #548 (K10-S2): nulová nebo nepřevedená cena můstku jen na potvrzení. */
  if (typeof progMustkyPotvrd === 'function' && !await progMustkyPotvrd(ctx))
    return Promise.resolve(false);
  const zahrPocet = (ctx.zahranicni && ctx.zahranicni.ceny)
    ? Object.keys(ctx.zahranicni.ceny).length : 0;
  const pozn = (typeof preddanaPozn === 'string') ? preddanaPozn
    : await dotaz('Zveřejnit ceník aktivní varianty jako platný ONLINE pro celý program?\n\n'
    + progZverejniRozpis(ONLINE_STAV.db, ctx)
    + (zahrPocet ? '\n\nZahraniční řada nese celkem ' + zahrPocet + ' odchylek.' : '')
    + '\n\nOd této chvíle z něj budou vycházet nové nabídky všech přihlášených.\n'
    + 'Rozpracované nabídky se přepočítají samy, vytištěné (uzamčené) zůstanou beze změny.'
    + '\n\nČím se změna zdůvodňuje (nepovinné):', '');
  if (pozn === null) return Promise.resolve(false);

  ONLINE_STAV.pracuje = true; render();
  return onlineApi('/api/program', {
    cenik: ctx.cenik, cenikProj: ctx.cenikProj, zahranicni: ctx.zahranicni,
    katalog: ctx.katalog,
    /* Řada varianty se posílá schválně, i když si ji server umí odvodit
     * z klíče `rada` v ceníku: ten z podkladu odstraňuje `progKontext`,
     * takže bez tohohle pole by serveru zbyla jen nepřímá pojistka (P1). */
    rada: ctx.rada,
    slevy: ctx.slevy, poznamka: pozn, build: ctx.build,
    mustkyPotvrzeno: ctx.mustkyPotvrzeno === true,
  }).then(o => {
    onlineZprava('Zveřejněno online – platí verze ' + o.verze + '.');
    return onlineNactiProgram().then(() => true);
  }).catch(e => { onlineZprava('Zveřejnit online se nepodařilo: ' + e.message, 'chyba'); return false; })
    .then(v => { ONLINE_STAV.pracuje = false; render(); return v; });
}

/* ---------- centrální šablony dokumentů (#139, 13. 8. 2026) ----------
 *
 * Rejstřík (verze, otisky, režim) se načítá hned po přihlášení; SOUBORY
 * šablon se stahují až ve chvíli generování a drží se v paměti podle
 * typu a verze — nová verze na serveru se tedy projeví okamžitě, protože
 * má jiný klíč a stará se z paměti prostě přestane používat. */
const SABLONY_ONLINE_CACHE = {};

function onlineNactiSablony() {
  return onlineApi('/api/sablony').then(o => {
    ONLINE_STAV.sablonyRejstrik = o.rejstrik || null;
    return true;
  }).catch(e => {
    /* Nenačtený rejstřík NENÍ „žádné šablony": v přísném režimu se z něj
     * rozhoduje o zákazu tisku, proto se rozlišuje null (nevím — server
     * nedostupný) a rejstřík bez šablon (vím, že nic není). */
    ONLINE_STAV.sablonyRejstrik = null;
    return false;
  });
}

function onlineSablonyRezim() {
  const r = ONLINE_STAV.sablonyRejstrik;
  return (r && r.rezim) === 'mekky' ? 'mekky' : 'prisny';
}

function onlineSablonaMeta(typ) {
  return (typeof sablonaPlatna === 'function')
    ? sablonaPlatna(ONLINE_STAV.sablonyRejstrik, typ) : null;
}

/* Stažení platné šablony daného typu → Promise<{nazev, verze, otisk, data:ArrayBuffer}>.
 * Vrací null, když šablona na serveru není (o zákazu tisku rozhoduje volající
 * podle režimu — tahle funkce jen přináší data). */
function onlineSablonaStahni(typ) {
  const meta = onlineSablonaMeta(typ);
  if (!meta) return Promise.resolve(null);
  const klic = typ + '/' + meta.verze;
  if (SABLONY_ONLINE_CACHE[klic]) return Promise.resolve(SABLONY_ONLINE_CACHE[klic]);
  return onlineApi('/api/sablony?typ=' + encodeURIComponent(typ)).then(o => {
    const bin = atob(o.data);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const v = { nazev: o.nazev, verze: o.verze, otisk: o.otisk, data: u8.buffer };
    SABLONY_ONLINE_CACHE[klic] = v;
    return v;
  });
}

/* Zveřejnění šablony — volá obrazovka Nastavení → Šablony. Soubor jde na
 * server v base64; verzi, otisk i odmítnutí ne-Wordu řeší server. */
function onlineSablonaZverejni(typ, nazev, arrayBuffer, poznamka, zdrojOtisk) {
  /* převod sdílí s průvodcem šablon (sablonaAbNaB64, #474) — otisk vyjde stejný */
  const telo = { akce: 'zverejnit', typ, nazev, data: sablonaAbNaB64(arrayBuffer), poznamka: String(poznamka || '') };
  if (zdrojOtisk) telo.zdrojOtisk = zdrojOtisk;           // jazyková verze: ze které češtiny (#348)
  return onlineApi('/api/sablony', telo).then(o => onlineNactiSablony().then(() => o));
}

/* Vrácení starší verze (#349): server ji zveřejní znovu jako novou verzi. */
function onlineSablonaVrat(typ, verze, poznamka) {
  return onlineApi('/api/sablony', { akce: 'vratit', typ, verze: +verze, poznamka: String(poznamka || '') })
    .then(o => onlineNactiSablony().then(() => o));
}

function onlineSablonyRezimNastav(rezim) {
  return onlineApi('/api/sablony', { akce: 'rezim', rezim })
    .then(() => onlineNactiSablony());
}

/* ---------- firemní údaje ze serveru (4. 8. 2026) ----------
 *
 * Dokud byly firemní údaje jen v `_DB/_nastaveni.json`, měl je odkud vzít
 * pouze administrátor — složku nikdo jiný nemapuje. Obchodníkovi proto
 * zůstávala „Ukázková firma s.r.o." v hlavičce nabídky a červená lišta
 * „Firemní údaje jsou ukázkové" nešla zhasnout ničím, co by mohl udělat.
 * Online cesta je pro něj jediná — stejná jako u ceníku. */

/* ---------- vypínače zkušebních funkcí (VS #570, 10. 11. 2026) ----------
 * Stav drží server (/api/funkce, výchozí vypnuto); prohlížeč ho jen čte,
 * přepíná ho administrátor v Nastavení → Zkušební funkce. Nepřihlášený
 * nebo neúspěšné načtení = vypnuto. NAČÍTÁ SE JEN, KDYŽ JE POTŘEBA
 * (zakázka s daty víc šachet, panel Zkušební funkce): s jednou šachtou
 * aplikace neodešle ani požadavek navíc — přesně jako před VS. */
/* Stav vypínačů z odpovědi serveru (VZ #598: i viceZakazniku). */
function onlineFunkceZOdpovedi(o) {
  const f = (o && o.funkce) || {};
  return { viceSachet: f.viceSachet === true, viceZakazniku: f.viceZakazniku === true, kdo: (o && o.kdo) || '', kdy: (o && o.kdy) || '' };
}
function onlineNactiFunkce() {
  return onlineApi('/api/funkce').then(o => {
    ONLINE_STAV.funkce = onlineFunkceZOdpovedi(o);
    return true;
  }).catch(() => { ONLINE_STAV.funkce = { viceSachet: false, viceZakazniku: false }; return false; });
}
function onlineFunkceZapnuta(k) {
  return !!(ONLINE_STAV.ja && ONLINE_STAV.funkce && ONLINE_STAV.funkce[k] === true);
}
function viceSachetZapnuto() { return onlineFunkceZapnuta('viceSachet'); }
/* Víc zákazníků na zakázce (VZ #598, E0): výchozí VYP, zapíná jen
 * administrátor v Nastavení → Zkušební funkce; rozhoduje server. */
function viceZakaznikuZapnuto() { return onlineFunkceZapnuta('viceZakazniku'); }
const ONLINE_FUNKCE_TEXTY = {
  viceSachet: { nazev: 'Víc šachet v nabídce',
    zap: 'Obchodníci budou moci zakládat nabídky s víc šachtami. Na ostrém webu nechte funkci vypnutou.',
    vyp: 'Zakázky s víc šachtami se dál počítají a tisknou podle dat, jejich šachty ale nepůjde měnit.' },
  viceZakazniku: { nazev: 'Víc zákazníků na zakázce',
    zap: 'Obchodníci budou moci přidat k zakázce dalšího zákazníka. Funkce se dodává po etapách — na ostrém webu ji nechte vypnutou.',
    vyp: 'Zakázky s víc zákazníky zůstanou, jak jsou, jejich zákazníky ale nepůjde měnit.' },
};
async function onlineFunkceNastav(k, zapnout) {
  if (!jeAdminOnline()) { onlineZprava('Zkušební funkce přepíná jen administrátor.', 'varovani'); render(); return false; }
  const tx = ONLINE_FUNKCE_TEXTY[k] || ONLINE_FUNKCE_TEXTY.viceSachet;
  if (!await potvrd((zapnout ? 'Zapnout' : 'Vypnout') + ' zkušební funkci „' + tx.nazev + '" pro celý program?\n\n'
    + (zapnout ? tx.zap : tx.vyp))) return false;
  const telo = {}; telo[k] = !!zapnout;
  return onlineApi('/api/funkce', telo).then(o => {
    ONLINE_STAV.funkce = onlineFunkceZOdpovedi(o);
    onlineZprava(tx.nazev + ': ' + (ONLINE_STAV.funkce[k] ? 'zapnuto.' : 'vypnuto.'));
    return true;
  }).catch(e => { onlineZprava('Vypínač se nepodařilo uložit: ' + e.message, 'chyba'); return false; })
    .then(v => { render(); if (typeof renderNastaveni === 'function') renderNastaveni(); return v; });
}
function nastFunkce() {
  if (!jeAdminOnline()) return '<div class="note">Zkušební funkce přepíná jen přihlášený administrátor.</div>';
  if (!ONLINE_STAV.funkce) {
    onlineNactiFunkce().then(() => { if (typeof renderNastaveni === 'function') renderNastaveni(); });
    return '<div class="note">Načítám stav ze serveru…</div>';
  }
  const f = ONLINE_STAV.funkce || {};
  const zap = f.viceSachet === true;
  return `<div class="sec-title">Víc šachet v nabídce — zkušební funkce</div>
    <div class="note">Víc variant šachet a počet kusů v jedné nabídce OCK (#570). Funkce se dodává po etapách
      a zkouší se na testovacím webu — <b>na ostrém webu ji nechte vypnutou</b>. S vypnutou funkcí se aplikace
      chová přesně jako dosud: novou zakázku s víc šachtami nejde založit; zakázka, která víc šachet už má, se dál
      počítá a tiskne podle dat, jen její šachty nejde měnit.</div>
    <div class="note">Stav: ${zap ? '<b>zapnuto</b>' : '<b>vypnuto</b>'}${f.kdy ? ' (naposledy změnil ' + esc(f.kdo || '?') + ' '
      + esc(String(f.kdy).slice(0, 10)) + ')' : ''}.</div>
    <div class="btns"><button class="mini" id="vsVypinac" onclick="onlineFunkceNastav('viceSachet', ${zap ? 'false' : 'true'})">
      ${zap ? 'Vypnout' : 'Zapnout'} víc šachet v nabídce</button></div>
    ${nastFunkceVz(f)}`;
}
/* Druhý vypínač: víc zákazníků na zakázce (VZ #598, E0). */
function nastFunkceVz(f) {
  const zap = f.viceZakazniku === true;
  return `<div class="sec-title">Víc zákazníků na zakázce — zkušební funkce</div>
    <div class="note">Stejnou zakázku může poptat víc zákazníků — každý dostane nabídku se svým písmenem
      (…-B, …-C) a deal v Pipedrive vede řídící zákazník (#598). Funkce se dodává po etapách
      — <b>na ostrém webu ji nechte vypnutou</b>. S vypnutou funkcí se aplikace chová přesně jako dosud.</div>
    <div class="note">Stav: ${zap ? '<b>zapnuto</b>' : '<b>vypnuto</b>'}.</div>
    <div class="btns"><button class="mini" id="vzVypinac" onclick="onlineFunkceNastav('viceZakazniku', ${zap ? 'false' : 'true'})">
      ${zap ? 'Vypnout' : 'Zapnout'} víc zákazníků na zakázce</button></div>`;
}

function onlineNactiFirmu() {
  return onlineApi('/api/firma').then(o => {
    ONLINE_STAV.firma = (o.firma && o.firma.udaje) ? o.firma : null;
    /* Nasazení dělá onlineTik — jen tam se ví, jestli nevládne složka. */
    ONLINE_STAV.firmaPouzita = false;
    return true;
  }).catch(e => {
    onlineZprava('Firemní údaje se ze serveru nepodařilo načíst: ' + e.message, 'varovani');
    return false;
  });
}

/* Srovnání toho, co je v aplikaci, se zveřejněnou kopií (#142).
 * Logika je ve firma.js, tady jen sáhnutí na živý stav. */
function onlineFirmaShoda() {
  if (typeof firmaShodaSOnline !== 'function')
    return { maOnline: false, shodne: false, rozdily: [] };
  return firmaShodaSOnline(typeof NAST !== 'undefined' ? NAST.firma : null,
    ONLINE_STAV.firma ? ONLINE_STAV.firma.udaje : null);
}

/* Krátký popis stavu do Nastavení → Firma. */
function onlineFirmaPopis() {
  if (!ONLINE_STAV.ja) return 'Nepřihlášen – online firemní údaje se načtou po přihlášení.';
  if (!ONLINE_STAV.firma)
    return 'V online databázi firemní údaje zatím nejsou. Dokud je tam nezveřejníte, '
      + 'mají obchodníci v hlavičce nabídky ukázkovou firmu ze sestavení.';
  /* Zadání 5. 8. 2026 (#142): „Proč musím pořád zveřejňovat firemní údaje?
   * Ty už jsem nahrál a zveřejnil." Věta musí sama říct, jestli je nahoře
   * totéž. Dosavadní „· právě platí v aplikaci" na to neodpovídalo: rozsvítilo
   * se jen tomu, komu se online kopie do aplikace opravdu nasadila, a tomu, kdo
   * má připojenou složku _DB, se nenasazuje nikdy – tedy právě administrátorovi,
   * který se ptá. */
  const sh = onlineFirmaShoda();
  return 'Online zveřejněno ' + String(ONLINE_STAV.firma.kdy || '').slice(0, 16).replace('T', ' ')
    + ' (' + (ONLINE_STAV.firma.kdo || '?') + ') · ' + (ONLINE_STAV.firma.udaje.nazev || '')
    + (sh.shodne ? ' · shodné s tím, co máte v Nastavení → Firemní údaje'
                 : ' · liší se od toho, co máte tady')
    + (ONLINE_STAV.firmaPouzita ? ' · právě platí v aplikaci' : '');
}

/* Zveřejnění – posílá se to, co je právě v Nastavení → Firma. Posílají se
 * ÚDAJE TAK, JAK JSOU (i se značkou ukázkových dat): server si musí umět sám
 * říct ne, kdyby prohlížeč někdo obešel. Čistou kopii si udělá on. */
/* `bezPotvrzeni` (U1, 20. 10. 2026): „Zapsat výchozí hodnoty" na záložce
 * Smlouvy / Šablony zveřejňuje rovnou — stisk sám je to rozhodnutí (J. V.:
 * „zapisuj je rovnou stiskem"). Kontroly zůstávají stejné. Výsledek se
 * pamatuje v ONLINE_STAV.firmaVysledek, aby ho záložka ukázala u sebe. */
/* `udaje` (K4-N7, O9): co odeslat — výchozí NAST.firma; „Zapsat výchozí
 * hodnoty" posílá online kopii s novými podmínkami (firmaJenPodminky). */
async function onlineZverejniFirmu(bezPotvrzeni, udaje, poznamka) {
  const vysledek = (ok, text) => { ONLINE_STAV.firmaVysledek = { ok, text }; };
  const posli = udaje || (typeof NAST !== 'undefined' ? NAST.firma : null);
  if (!jeAdminOnline()) {
    onlineZprava('Firemní údaje smí zveřejnit jen administrátor.', 'varovani');
    vysledek(false, 'Firemní údaje smí zveřejnit jen administrátor.'); render();
    return Promise.resolve(false);
  }
  const lze = firmaLzeZverejnit(posli);
  if (!lze.ok) {
    onlineZprava('Zveřejnit se nedají: ' + lze.duvod, 'varovani');
    vysledek(false, 'Online zveřejnit nešly: ' + lze.duvod); render();
    if (typeof nastRefresh === 'function') nastRefresh();
    return Promise.resolve(false);
  }
  if (!bezPotvrzeni && !await potvrd('Zveřejnit firemní údaje online pro celý program?\n\n'
    + (NAST.firma.nazev || '') + ', ' + firmaSidlo(NAST.firma) + '\n\n'
    + 'Od této chvíle je uvidí v hlavičce nabídky všichni přihlášení, i ti, '
    + 'kdo nemají připojenou složku _DB.')) return Promise.resolve(false);

  ONLINE_STAV.pracuje = true; render();
  return onlineApi('/api/firma', { udaje: posli })
    .then(() => onlineNactiFirmu().then(() => {
      onlineZprava('Firemní údaje jsou zveřejněné online – obchodníci je uvidí po přihlášení.' + (poznamka ? ' ' + poznamka : ''));
      vysledek(true, 'Zveřejněno online – obchodníci to uvidí po přihlášení.' + (poznamka ? ' ' + poznamka : ''));
      return true;
    }))
    .catch(e => {
      onlineZprava('Zveřejnit firemní údaje se nepodařilo: ' + e.message, 'chyba');
      vysledek(false, 'Zveřejnit online se nepodařilo: ' + e.message);
      return false;
    })
    .then(v => { ONLINE_STAV.pracuje = false; render(); if (typeof nastRefresh === 'function') nastRefresh(); return v; });
}

/* „Zapsat výchozí hodnoty" (K4-N7, O9): zveřejní jen platební podmínky.
 * Ostatní rozdíly místní Firmy proti online kopii zůstanou nezveřejněné
 * a hláška je vyjmenuje. Bez online kopie není co zachovat — zveřejní se
 * Firma jako dosud (první zveřejnění, stisk sám je rozhodnutí, U1). */
async function onlineZverejniPodminky() {
  const online = ONLINE_STAV.firma ? ONLINE_STAV.firma.udaje : null;
  const jen = typeof firmaJenPodminky === 'function' ? firmaJenPodminky(NAST.firma, online) : null;
  if (!jen || !jen.ostatni.length) return onlineZverejniFirmu(true);
  return onlineZverejniFirmu(true, jen.udaje, 'Zveřejněné jsou jen platební podmínky; ostatní změny Firmy ('
    + jen.ostatni.join(', ') + ') zůstaly jen tady — zveřejníte je tlačítkem v Nastavení → Firemní údaje.');
}

/* Zveřejnit firemní údaje jde jen na serveru a jen administrátorovi. */
function onlineFirmaZverejnitMozne() {
  return onlineMozne() && ONLINE_STAV.bezi && jeAdminOnline();
}

/* Stav zveřejnění a tlačítko — sdílí panel v Nastavení → Firma a záložka
 * Smlouvy / Šablony (U1, 20. 10. 2026: J. V. po „Zapsat výchozí hodnoty do
 * Firmy" tlačítko „Zveřejnit" na záložce nenašel; bylo jen dole ve Firmě). */
function onlineFirmaZverejnitBlok(popisek) {
  const lze = firmaLzeZverejnit(typeof NAST !== 'undefined' ? NAST.firma : null);
  const sh = onlineFirmaShoda();
  /* Když je nahoře totéž, co má administrátor u sebe, nemá se po něm chtít
   * gesto, které už jednou udělal (#142). Tlačítko nezmizí – jen přestane být
   * tím hlavním, co panel nabízí, a řekne rovnou, k čemu je: zveřejnit znovu
   * má smysl leda po ruční opravě na serveru. Zmizet nesmí proto, že jediná
   * cesta, jak online kopii přepsat, vede právě tudy. */
  const hotovo = sh.shodne;
  const rozdilVeta = (sh.maOnline && !sh.shodne)
    ? 'Oproti online kopii se liší: ' + sh.rozdily.slice(0, 6).join(', ')
      + (sh.rozdily.length > 6 ? ' a další' : '') + '.'
    : '';
  return {
    poznamky: `${lze.ok ? '' : `<div class="note" style="color:var(--warn)">⚠ ${esc(lze.duvod)}</div>`}
    ${hotovo ? `<div class="note" style="color:var(--ok)">✓ Online databáze má přesně tyhle údaje.
      Zveřejňovat je znovu není potřeba.</div>` : ''}
    ${rozdilVeta ? `<div class="note" style="color:var(--warn)">⚠ ${esc(rozdilVeta)}
      Dokud je nezveřejníte, platí pro ostatní pořád ta starší verze.</div>` : ''}`,
    tlacitko: `<button class="${hotovo ? 'mini' : 'primary'}" onclick="onlineZverejniFirmu()"
        ${ONLINE_STAV.pracuje || !lze.ok ? 'disabled' : ''}>${hotovo
          ? 'Zveřejnit znovu (není potřeba)' : (popisek || 'Zveřejnit firemní údaje online')}</button>`,
    hotovo, rozdilVeta, lze,
  };
}

/* Věta do hlášek po změně firemních údajů na záložce Smlouvy / Šablony:
 * tlačítko je na téže záložce nahoře; když tu zveřejnit nejde, proč. */
function onlineFirmaKdeZverejnit() {
  if (onlineFirmaZverejnitMozne())
    return 'Online je zveřejníte tlačítkem „Zveřejnit změny online" nahoře na této záložce (pod oddílem „Společné pro OCK i PROJ").';
  return 'Zapsáno jen v této aplikaci — online zveřejnit teď nejde, ' + onlineFirmaProcNe()
    + '. Ostatním začnou platit, až je zveřejníte z aplikace na serveru přihlášen jako administrátor.';
}
function onlineFirmaProcNe() {
  return !onlineMozne() ? 'aplikace neběží na serveru (je otevřená ze souboru)'
    : !ONLINE_STAV.bezi ? 'server teď neodpovídá'
    : 'nejste přihlášen k online databázi jako administrátor';
}

/* Panel do Nastavení → Firma (jen administrátor, jen na serveru). */
function onlineFirmaPanel() {
  if (!onlineFirmaZverejnitMozne()) return '';
  const z = onlineFirmaZverejnitBlok();
  return `<div class="sec-title">Firemní údaje v online databázi</div>
    <div class="note" style="margin-top:0">${esc(onlineFirmaPopis())}</div>
    ${z.poznamky}
    <div class="btns" style="margin-top:8px">
      ${z.tlacitko}
      <button class="mini" onclick="onlineNactiFirmu().then(function(){render();nastRefresh()})">Načíst online znovu</button>
    </div>
    <div class="note">Obchodník ani vedoucí složku <code>_DB</code> nemapují – hlavičku nabídky
      mají odkud vzít jedině odsud. Dokud je připojená složka, má v aplikaci přednost ona;
      bez ní platí tahle online verze.</div>`;
}

/* ---------- matice zobrazení ze serveru (5. 8. 2026, #136) ----------
 *
 * Rozhodnutí „co uvidí obchodník a co vedoucí" je pravidlo pro celou firmu.
 * Kdyby leželo v `_DB/_nastaveni.json`, dostal by se k němu jen administrátor
 * — tedy právě ten, komu je jedno, protože vidí všechno. Proto server, stejně
 * jako u firemních údajů.
 *
 * Nasazení je oproti ceníku i firmě jednoduché: matice se po načtení rovnou
 * zapíše do NAST.zobrazeni. Nemá totiž konkurenci ze složky, kterou by mohla
 * nechtěně přepsat, a když na serveru ještě nic není, platí výchozí matice —
 * ta se do posledního prvku rovná dosavadnímu chování (jediné dělítko
 * `jeAdmin()`), takže se nepřihlášenému ani novému programu nic nemění. */

function onlineZobrazeniNasad(matice) {
  if (typeof NAST === 'undefined') return;
  const m = (typeof zobrazeniOciste === 'function')
    ? zobrazeniOciste(matice)
    : (typeof zobrazeniVychozi === 'function' ? zobrazeniVychozi() : {});
  /* Nahrazení NA MÍSTĚ: na NAST.zobrazeni se drží odkazy jinde v aplikaci
   * (panel Nastavení → Zobrazení pracuje přímo s objektem). */
  if (typeof konfigNahradVMiste === 'function' && NAST.zobrazeni) konfigNahradVMiste(NAST.zobrazeni, m);
  else NAST.zobrazeni = m;
  onlineZobrazeniDoCerstveZakazky();
}

/* Vtiskne stažený sloupec Výchozí do zakázky, se kterou ještě nikdo nepracoval.
 *
 * NÁLEZ 10. 9. 2026 (J. V.: „jaktože mám u nové zakázky předvybrané příplatky,
 * když ve výchozím výběru má být pouze lešení?"). Matice se dosud vtiskla jen
 * v `novaZakazkaUI()`. Aplikace ale startuje zakázkou, kterou založí `common.js`
 * hned při načtení skriptu — tehdy žádná matice není, přijde až po přihlášení.
 * Kdo tedy po otevření aplikace rovnou začal počítat, měl zaškrtnuto všechno.
 *
 * Přepsat rozpracovanou práci nesmíme, proto se sahá jen na zakázku, která
 * nemá číslo ani název, má jedinou variantu a v polích, kterých se matice týká,
 * pořád nese hodnoty z kódu. */
function onlineZobrazeniDoCerstveZakazky() {
  if (typeof ZAK === 'undefined' || !ZAK) return false;
  if (typeof zobrazeniVychoziAplikuj !== 'function'
    || typeof zobrazeniVychoziNedotcene !== 'function'
    || typeof novaVariantaData !== 'function'
    || typeof aktivniVarianta !== 'function') return false;
  /* ČÍSLO NOVÉ ZAKÁZKY NENÍ PRÁZDNÉ (nález J. V. 16. 9. 2026: „po refreshi
   * stránky se stále počítají příplatkové položky, které mají být ve výchozím
   * nastavení nepočítané; když založím novou zakázku, tak už je vše OK").
   *
   * Tady byla oprava z 10. 9. celou dobu mrtvá. `novaZakazka()` nastaví číslo
   * na PŘEDLOHU „2026 - OPR - CN - " — neprázdný řetězec — takže podmínka
   * `ZAK.cislo` byla u startovní zakázky vždycky pravdivá a funkce se otočila
   * na prvním řádku. Matice se do ní tedy nikdy nevtiskla a po každém načtení
   * stránky měl obchodník zaškrtnuté všechny příplatky. Přes tlačítko Nová
   * zakázka to bylo správně, protože `novaZakazkaUI()` matici nasazuje samo —
   * proto se ta chyba schovala právě do refreshe.
   *
   * `hlavickaVyplneno()` je na tohle v zakazka.js odjakživa: předlohu za
   * vyplněnou hodnotu nepovažuje. Sem se prostě nedostala. */
  const vyplneno = (typeof hlavickaVyplneno === 'function')
    ? hlavickaVyplneno : (v => String(v == null ? '' : v).trim() !== '');
  if (vyplneno(ZAK.cislo) || vyplneno(ZAK.nazevAkce) || vyplneno(ZAK.objednatel)) return false;
  if (!Array.isArray(ZAK.varianty) || ZAK.varianty.length !== 1) return false;
  const d = (aktivniVarianta(ZAK) || {}).data || {};
  const zo = (d.ock || {}).zadani, zp = (d.proj || {}).zadani;
  if (!zo) return false;
  let vzor;
  try { vzor = novaVariantaData(); } catch (e) { return false; }
  if (!zobrazeniVychoziNedotcene(zo, zp, vzor.ock.zadani, vzor.proj.zadani)) return false;
  const zmen = zobrazeniVychoziAplikuj(NAST.zobrazeni, zo, zp);
  /* VLASTNÍ ZÁSAH SE NESMÍ TVÁŘIT JAKO NEULOŽENÁ PRÁCE UŽIVATELE
   * (22. 9. 2026, při řešení N12/N13).
   *
   * Tahle funkce právě přepsala `priplatkyVynechat` (a spol.) podle matice
   * zobrazení. `HIST.ulozenoJako` ale nese otisk pořízený PŘI STARTU, ještě
   * s hodnotami z kódu — od téhle chvíle se tedy ZAK od otisku liší
   * a `historieNeulozeno()` vrací true, přestože se uživatel ničeho nedotkl.
   * Prohlížeč pak při zavření okna varuje před ztrátou změn, které nikdo
   * neudělal.
   *
   * Otisk se proto posouvá na nový stav. Je to bezpečné právě tady: funkce
   * sahá VÝHRADNĚ na čerstvou zakázku bez čísla, názvu a objednatele, u níž
   * `zobrazeniVychoziNedotcene()` výš potvrdilo, že v dotčených polích pořád
   * stojí hodnoty z kódu. Co se tu změnilo, tedy nikdy nebyla práce člověka.
   *
   * POZOR, NENÍ TO OPRAVA N13. Návrat k poslední zakázce blokoval týž
   * mechanismus, ale i z druhé strany (platný ceník z `progSrovnejNedotcene`),
   * takže se řeší u zdroje — v `onlineObnovPosledni()`, která se nově ptá na
   * `zmenaUzivatele` místo na otisk. Tohle je samostatná drobnost: falešné
   * varování „máte neuložené změny". */
  if (zmen && typeof historieOznacUlozeno === 'function') historieOznacUlozeno();
  if (zmen && typeof render === 'function') render();
  return zmen > 0;
}

function onlineNactiZobrazeni() {
  return onlineApi('/api/zobrazeni').then(o => {
    ONLINE_STAV.zobrazeni = (o.zobrazeni && o.zobrazeni.matice) ? o.zobrazeni : null;
    onlineZobrazeniNasad(ONLINE_STAV.zobrazeni ? ONLINE_STAV.zobrazeni.matice : null);
    return true;
  }).catch(e => {
    onlineZprava('Nastavení zobrazení se ze serveru nepodařilo načíst: ' + e.message
      + ' Platí výchozí rozdělení (vše navíc vidí jen administrátor).', 'varovani');
    onlineZobrazeniNasad(null);
    return false;
  });
}

/* ---------- společné dodatkové texty položek (22. 9. 2026) --------------
 *
 * Zadání J. V.: text, který pod příplatkem nebo volitelnou položkou napíše
 * ADMINISTRÁTOR, má zůstat uložený v aplikaci; ostatní ho smí ve své zakázce
 * upravit, ale trvale přepsat ne.
 *
 * Texty se vlévají do VÝCHOZÍHO ceníku (`DEFAULT_CENIK.popisy`) a jen tam,
 * kde zveřejněný ceník vlastní text nemá — zveřejněná verze je konkrétnější
 * zdroj a nesmí ji přebít nic mimo ni. Každá nová zakázka si pak text odnese
 * ve své kopii ceníku, takže odeslaná nabídka se pozdější změnou nezmění.
 *
 * Selhání načtení není důvod cokoli hlásit nahlas: texty jsou pohodlí, ne
 * podmínka kalkulace. Zůstane, co je v ceníku. */
function onlineNactiPopisy() {
  if (typeof popisyVlij !== 'function' || typeof DEFAULT_CENIK === 'undefined')
    return Promise.resolve(false);
  return onlineApi('/api/popisy').then(o => {
    ONLINE_STAV.popisy = (o && o.popisy) ? o.popisy : null;
    onlinePopisyVlijZnovu();
    return true;
  }).catch(() => { ONLINE_STAV.popisy = null; return false; });
}

/* ---------- zveřejněný slovník překladů (#401, 12. 10. 2026) ----------
 *
 * Zadání J. V.: „potřebuji, aby se slovník ukládal stejným způsobem jako
 * ceník". Po přihlášení se platný slovník ze serveru položí přes zabudovaný
 * (`slovnikPoloz` → `prekladImport`), stejně jako `progPouzij` nasadí platný
 * ceník. Server nese jen odchylky od zabudovaného; hesla, která neprojdou
 * kontrolou tvaru (`slovnikHeslaKontrola`), se nepoloží vůbec — PREKLAD je
 * obyčejný objekt a klíč `__proto__` by v něm sáhl na prototyp.
 *
 * ONLINE_STAV.slovnik = { platny, historie } ze serveru (null = nezveřejněn),
 * ONLINE_STAV.slovnikPolozeno = klíče, které položila poslední verze —
 * aby šly při další verzi nebo odhlášení vrátit na zabudované znění. */
function onlineNactiSlovnik() {
  if (typeof slovnikPoloz !== 'function' || typeof PREKLAD_ZABUDOVANY === 'undefined')
    return Promise.resolve(false);
  return onlineApi('/api/slovnik').then(o => {
    ONLINE_STAV.slovnik = (o && o.db && o.db.platny) ? o.db : null;
    onlineSlovnikPoloz(ONLINE_STAV.slovnik ? ONLINE_STAV.slovnik.platny.hesla : {});
    return true;
  }).catch(e => {
    /* Bez slovníku se dá pracovat (platí zabudovaný), ale říct se to musí:
     * cizojazyčná nabídka by jinak tiše vyšla se starším zněním. */
    ONLINE_STAV.slovnik = null;
    onlineZprava('Platný slovník překladů se ze serveru nepodařilo načíst (' + e.message
      + ') — překládá se slovníkem zabudovaným v aplikaci.', 'varovani');
    return false;
  });
}
function onlineSlovnikPoloz(hesla) {
  const r = slovnikPoloz(hesla || {}, ONLINE_STAV.slovnikPolozeno || [], PREKLAD_ZABUDOVANY,
    { importuj: prekladImport, smaz: prekladSmaz });
  if (!r.ok) {
    onlineZprava('Zveřejněný slovník má neplatný tvar (' + r.chyba + ') — nepoužije se.', 'varovani');
    return false;
  }
  ONLINE_STAV.slovnikPolozeno = r.polozeno;
  return true;
}
/* Kolik hesel živého slovníku se liší od platné zveřejněné verze (nebo od
 * zabudovaného, když zveřejněná není) — „nezveřejněné změny" v Nastavení. */
function onlineSlovnikNezverejneno() {
  if (typeof slovnikOdchylky !== 'function') return 0;
  const ted = slovnikOdchylky(PREKLAD, PREKLAD_ZABUDOVANY);
  const platna = (ONLINE_STAV.slovnik && ONLINE_STAV.slovnik.platny && ONLINE_STAV.slovnik.platny.hesla) || {};
  const ks = {};
  Object.keys(ted).concat(Object.keys(platna)).forEach(k => { ks[k] = 1; });
  const ma = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  return Object.keys(ks).filter(k => JSON.stringify(ma(ted, k) ? ted[k] : null)
    !== JSON.stringify(ma(platna, k) ? platna[k] : null)).length;
}
/* Zveřejnění — stejná úvaha jako onlineZverejni u ceníku: dotaz s poznámkou,
 * zápis na server (ten si roli, tvar i „beze změny" zkontroluje sám), pak
 * čerstvé načtení platné verze. */
async function onlineZverejniSlovnik(preddanaPozn) {
  if (!jeAdminOnline()) { onlineZprava('Zveřejnit slovník smí jen administrátor.', 'varovani'); render(); return false; }
  const hesla = slovnikOdchylky(PREKLAD, PREKLAD_ZABUDOVANY);
  const k = slovnikHeslaKontrola(hesla);
  if (!k.ok) { onlineZprava('Slovník nejde zveřejnit: ' + k.chyba, 'chyba'); render(); return false; }
  const prazdne = slovnikPrazdnePrepisy(hesla, PREKLAD_ZABUDOVANY);
  if (prazdne.length) { onlineZprava('Slovník nejde zveřejnit: ' + slovnikPrazdnePrepisyText(prazdne), 'chyba'); render(); return false; }
  if (ONLINE_STAV.slovnik && slovnikBezeZmeny(ONLINE_STAV.slovnik, hesla)) {
    onlineZprava('Slovník se od platné online verze neliší – není co zveřejňovat.'); render(); return false;
  }
  const p = ONLINE_STAV.slovnik && ONLINE_STAV.slovnik.platny;
  const pozn = (typeof preddanaPozn === 'string') ? preddanaPozn
    : await dotaz('Zveřejnit slovník překladů jako platný ONLINE pro celý program?\n\n'
      + (p ? 'Dosud platí verze ' + p.verze + '. ' : 'Zatím žádná verze zveřejněná není. ')
      + 'Nová verze ponese ' + k.pocet + ' hesel odlišných od slovníku zabudovaného v aplikaci'
      + ' (změněno proti platné verzi: ' + onlineSlovnikNezverejneno() + ').\n\n'
      + 'Od této chvíle se jím budou překládat dokumenty všech přihlášených. Už vytištěné '
      + 'dokumenty se nemění; nově vygenerované (i ze starší zakázky) ponesou nové znění.'
      + '\n\nČím se změna zdůvodňuje (nepovinné):', '');
  if (pozn === null) return false;
  ONLINE_STAV.pracuje = true; render();
  return onlineApi('/api/slovnik', { hesla, poznamka: String(pozn || '') }).then(o => {
    onlineZprava('Slovník zveřejněn online – platí verze ' + o.verze + ' (' + o.pocet + ' hesel odlišných od zabudovaného).');
    return onlineNactiSlovnik().then(() => true);
  }).catch(e => { onlineZprava('Zveřejnit slovník se nepodařilo: ' + e.message, 'chyba'); return false; })
    .then(v => { ONLINE_STAV.pracuje = false; render(); if (typeof nastRefresh === 'function') nastRefresh(); return v; });
}

/* VLITÍ TEXTŮ DO VÝCHOZÍHO CENÍKU — i po každé jeho výměně (nález N35
 * revize v22.9.9).
 *
 * `onlineNactiProgram` platný ceník jen stáhne; nasazuje ho až `onlineTik`
 * při dalším překreslení (`progPouzij` → `konfigNahradVMiste`, která
 * VŠECHNY klíče výchozího ceníku smaže a naplní znovu). Texty vlité po
 * přihlášení tak smazalo nasazení ceníku, které doběhlo později — podle
 * toho, který požadavek byl rychlejší. A po zveřejnění nového ceníku se to
 * stalo pokaždé: každá nová zakázka až do dalšího přihlášení vznikala bez
 * textů. Proto se vlévají i na konci `progPouzij`, tedy po každé výměně —
 * pořadí požadavků pak nerozhoduje. */
function onlinePopisyVlijZnovu(cerstvy) {
  if (typeof popisyVlij !== 'function' || typeof DEFAULT_CENIK === 'undefined') return false;
  if (!ONLINE_STAV.popisy) return false;
  /* S jazykovými variantami (#379, K18-N96) — jdou jen k týmž českým textům. */
  /* Číselník má přednost před textem zveřejněného ceníku (1. 10. 2026);
   * texty, kterými se zveřejněný ceník liší, si pamatuje ONLINE_STAV.popisyZCeniku
   * — ukazuje je číselník. `cerstvy` = výchozí ceník se právě vyměnil za
   * zveřejněný (progPouzij), seznam se sestaví znovu. */
  if (cerstvy || !ONLINE_STAV.popisyZCeniku) ONLINE_STAV.popisyZCeniku = {};
  popisyVlij(DEFAULT_CENIK, ONLINE_STAV.popisy.texty, ONLINE_STAV.popisy.jazyky || null, ONLINE_STAV.popisyZCeniku);
  return true;
}

/* Uložení JEDNOHO textu pro celou aplikaci. Smí jen administrátor — server
 * to hlídá znovu (403), tohle je jen to, aby se ostatním tlačítko nenabízelo.
 *
 * POSÍLÁ SE JEN TEN JEDEN TEXT (25. 9. 2026, hlášení J. V. „dodatkové texty
 * se mi v čase ztrácí"). Do té doby šla na server CELÁ mapa, jak si ji
 * prohlížeč načetl při přihlášení — druhá karta nebo okno otevřené od rána
 * tak při dalším zápisu smazalo všechno, co se mezitím zapsalo jinde, a po
 * neúspěšném načtení mapy dokonce všechno kromě právě psaného textu.
 * Server teď změnu sloučí se svým stavem a vrátí celou aktuální mapu. */
function onlinePopisUloz(klic, text) {
  if (!jeAdminOnline()) return Promise.resolve(false);
  const t = String(text == null ? '' : text).trim();
  return onlineApi('/api/popisy', { klic: String(klic), text: t }).then(o => {
    ONLINE_STAV.popisy = (o && o.popisy) ? o.popisy
      : { texty: Object.assign({}, (ONLINE_STAV.popisy || {}).texty || {}), kdo: '', kdy: '' };
    if (typeof popisyVlij === 'function' && typeof DEFAULT_CENIK !== 'undefined') {
      /* Vlití samo by starý text nepřepsalo (ceník má přednost), takže se
       * u tohohle jednoho klíče srovná výchozí ceník natvrdo — administrátor
       * právě řekl, jak má znít. Ostatní texty z odpovědi se doplní, kdyby
       * je mezitím zapsal někdo jiný. */
      if (!DEFAULT_CENIK.popisy) DEFAULT_CENIK.popisy = {};
      if (t) DEFAULT_CENIK.popisy[String(klic)] = t; else delete DEFAULT_CENIK.popisy[String(klic)];
      onlinePopisJazykyDoVychoziho(klic);
      onlinePopisyVlijZnovu();
    }
    return true;
  }).catch(e => {
    onlineZprava('Dodatkový text se nepodařilo uložit pro celou aplikaci: ' + e.message
      + ' V téhle zakázce zůstává zapsaný.', 'varovani');
    return false;
  });
}

/* Jazykové varianty společného textu do výchozího ceníku natvrdo (#379):
 * administrátor je právě změnil, takže vlití („jen kde chybí") nestačí.
 * Varianta patří jen k témuž českému textu, jinak se z výchozího ceníku
 * u položky zahodí. */
function onlinePopisJazykyDoVychoziho(klic) {
  if (typeof DEFAULT_CENIK === 'undefined' || !ONLINE_STAV.popisy) return;
  const k = String(klic);
  const sp = ONLINE_STAV.popisy;
  const j = sp.jazyky && sp.jazyky[k];
  const cz = DEFAULT_CENIK.popisy && DEFAULT_CENIK.popisy[k];
  if (j && cz && sp.texty && sp.texty[k] === cz) {
    if (!DEFAULT_CENIK.popisyJazyky) DEFAULT_CENIK.popisyJazyky = {};
    DEFAULT_CENIK.popisyJazyky[k] = Object.assign({}, j);
  } else if (DEFAULT_CENIK.popisyJazyky) delete DEFAULT_CENIK.popisyJazyky[k];
}

/* Uložení JAZYKOVÝCH VARIANT jednoho textu (#379, nález K18-N96). Posílá
 * se jen to, co se změnilo ({ en } / { de } / { fr }; prázdný text variantu
 * smaže), server ji sloučí se svým stavem — stejně jako u českého textu.
 * Český text se tím nemění. Jen administrátor; server to hlídá znovu. */
function onlinePopisJazykyUloz(klic, jazyky) {
  if (!jeAdminOnline()) return Promise.resolve(false);
  return onlineApi('/api/popisy', { klic: String(klic), jazyky: jazyky || {} }).then(o => {
    if (o && o.popisy) ONLINE_STAV.popisy = o.popisy;
    onlinePopisJazykyDoVychoziho(klic);
    return true;
  }).catch(e => {
    onlineZprava('Překlad dodatkového textu se nepodařilo uložit: ' + e.message, 'varovani');
    return false;
  });
}

/* Krátký popis stavu do Nastavení → Zobrazení. */
function onlineZobrazeniPopis() {
  if (!ONLINE_STAV.ja) return 'Nepřihlášen – nastavení zobrazení se načte po přihlášení.';
  if (!ONLINE_STAV.zobrazeni)
    return 'V online databázi zatím žádné rozdělení není. Platí výchozí: obchodník '
      + 'i vedoucí vidí totéž co dosud, všechno ostatní zůstává administrátorovi.';
  return 'Online zveřejněno ' + String(ONLINE_STAV.zobrazeni.kdy || '').slice(0, 16).replace('T', ' ')
    + ' (' + (ONLINE_STAV.zobrazeni.kdo || '?') + ')';
}

/* Uložení matice BEZ PTANÍ (22. 8. 2026, hlášeno J. V.: „neukládají se nám
 * zobrazení v nastavení, při novém buildu se zaškrtnutí resetuje").
 *
 * Do dneška se zaškrtnutí drželo jen v paměti prohlížeče a na server odešlo
 * teprve tlačítkem „Zveřejnit". Kdo tlačítko nestiskl, přišel o práci hned
 * při dalším načtení stránky — matice se totiž při každém přihlášení bere ze
 * serveru, takže neuložené zaškrtnutí nemá kde přežít. Panel proto ukládá
 * sám, krátce po poslední změně; tahle funkce je to samotné uložení.
 *
 * Očistu si server dělá vlastní (týmž kódem), aby ani upravený prohlížeč
 * nepřidělil prvek, který server stejně nepustí. */
function onlineUlozZobrazeniTise() {
  if (!jeAdminOnline()) return Promise.reject(new Error('nastavení zobrazení smí ukládat jen administrátor'));
  return onlineZobrazeniPost()
    .then(() => onlineNactiZobrazeni())
    .then(() => true);
}

/* MATICE JEN S HESLEM SPRÁVCE (B168, audit 15. 10. 2026, zadání 18. 10. 2026).
 * Server zápis matice pustí jen s polem `hesloSpravce` — matice řídí i
 * serverová práva (CRM, nákladový ceník, ceník v zakázce). Heslo se ptá
 * týmž dialogem jako citlivé akce účtů (B77).
 *
 * Panel ukládá sám 800 ms po změně, takže dialog u každého zaškrtnutí by
 * byl k nepřežití. Výchozí volba dávky (J. V. se v sezení neptal): ověřené
 * heslo drží jen paměť této stránky ZOBRAZENI_HESLO_MS po posledním
 * úspěšném uložení; nikam se nezapisuje, odhlášením a odmítnutím serverem
 * se zahodí. Ochrana proti ukradené cookie tím platí dál — kdo má jen
 * cookie, heslo nemá. Souběžná uložení sdílí jeden dialog.
 *
 * OKNO SE NEPRODLUŽUJE (B192, audit kola 28; dávka H2 19. 10. 2026,
 * výchozí volba): ZOBRAZENI_HESLO_MS se počítá od ZADÁNÍ hesla, ne od
 * posledního uložení — dřív každé uložení matice okno posunulo a heslo
 * v čitelné podobě mohlo v paměti stránky ležet libovolně dlouho (XSS na
 * stránce by ho přečetl; mez v BEZPECNOST_MEZE.md, B168/B192). Po vypršení
 * se panel zeptá znovu.
 *
 * Zrušený dialog nebo špatné heslo tiše neselže: volající dostane chybu
 * s hláškou (panel ji ukáže u „Uložit teď", ostatní místa přes onlineZprava)
 * a matice zůstane v paměti k dalšímu pokusu. */
const ZOBRAZENI_HESLO_MS = 10 * 60 * 1000;
const ZOBRAZENI_HESLO = { h: '', plati: 0, dotaz: null, casovac: null };
function onlineZobrazeniHesloZapomen() {
  ZOBRAZENI_HESLO.h = ''; ZOBRAZENI_HESLO.plati = 0;
  if (ZOBRAZENI_HESLO.casovac) { clearTimeout(ZOBRAZENI_HESLO.casovac); ZOBRAZENI_HESLO.casovac = null; }
}
/* K3-N8 (audit K3, dávka O5 20. 10. 2026): heslo se po vypršení okna MAŽE
 * (časovač + při každém dotazu) — dřív leželo čitelné do odhlášení, jen se
 * nepoužilo. Okno se nastavuje jen čerstvě zadanému heslu. */
/* K4-N16 (O9): `kdy` = čas ZADÁNÍ hesla (obnova ho předává; dřív okno běželo
 * od konce obnovy). Okno, které už uplynulo, heslo neuloží vůbec. */
function onlineZobrazeniHesloZapamatuj(h, kdy) {
  onlineZobrazeniHesloZapomen();
  const zadano = Number.isFinite(kdy) ? Math.min(kdy, Date.now()) : Date.now();
  const zbyva = zadano + ZOBRAZENI_HESLO_MS - Date.now();
  if (zbyva <= 0) return;
  ZOBRAZENI_HESLO.h = h; ZOBRAZENI_HESLO.plati = zadano + ZOBRAZENI_HESLO_MS;
  ZOBRAZENI_HESLO.casovac = setTimeout(onlineZobrazeniHesloZapomen, zbyva + 1000);
}
function onlineZobrazeniHesloPlatne() {
  if (ZOBRAZENI_HESLO.h && Date.now() >= ZOBRAZENI_HESLO.plati) onlineZobrazeniHesloZapomen();
  return !!ZOBRAZENI_HESLO.h;
}
/* Obnova s maticí: heslo z paměti okno neprodlužuje (cesta, kterou B192 nepokryl). */
function onlineZobrazeniHesloPoObnove(h, zPameti, kdyZadano) {
  if (h && !zPameti) onlineZobrazeniHesloZapamatuj(h, kdyZadano);
}
function onlineZobrazeniHeslo(text) {
  if (onlineZobrazeniHesloPlatne()) return Promise.resolve(ZOBRAZENI_HESLO.h);
  if (!ZOBRAZENI_HESLO.dotaz) {
    ZOBRAZENI_HESLO.dotaz = Promise.resolve(dotazHeslo(text || ('Změna nastavení zobrazení řídí i to, kam server '
      + 'pustí obchodníka a vedoucího (CRM, náklady, ceník v zakázce). Potvrďte ji svým heslem '
      + '(tím, kterým se přihlašujete do aplikace).'), { nadpis: 'Potvrzení heslem správce' }))
      .then(h => { ZOBRAZENI_HESLO.dotaz = null; return h || ''; },
            e => { ZOBRAZENI_HESLO.dotaz = null; throw e; });
  }
  return ZOBRAZENI_HESLO.dotaz;
}
async function onlineZobrazeniPost() {
  const zPameti = onlineZobrazeniHesloPlatne();
  const h = await onlineZobrazeniHeslo();
  if (!h) throw new Error('Nastavení zobrazení se neuložilo — bez vašeho hesla ho nelze potvrdit. '
    + 'Uložte ho znovu („Uložit teď" v Nastavení → Co kdo vidí) a heslo zadejte.');
  try {
    const d = await onlineApi('/api/zobrazeni', { matice: NAST.zobrazeni, hesloSpravce: h });
    if (!zPameti) onlineZobrazeniHesloZapamatuj(h);   // B192: jen čerstvě zadané heslo
    return d;
  } catch (e) {
    if (e && e.data && e.data.kod === 'hesloSpravce') onlineZobrazeniHesloZapomen();
    throw e;
  }
}

/* Zveřejnění s dotazem – zůstává pro hromadné přepsání tabulky předlohou,
 * kde se vyplatí říct nahlas, kolik odchylek se právě posílá všem. */
async function onlineZverejniZobrazeni() {
  if (!jeAdminOnline()) {
    onlineZprava('Nastavení zobrazení smí zveřejnit jen administrátor.', 'varovani'); render();
    return Promise.resolve(false);
  }
  const zmeny = (typeof zobrazeniZmeny === 'function') ? zobrazeniZmeny(NAST.zobrazeni) : [];
  if (!await potvrd('Zveřejnit nastavení zobrazení online pro celý program?\n\n'
    + (zmeny.length
      ? zmeny.length + ' odchylek od výchozího rozdělení.'
      : 'Beze změny proti výchozímu rozdělení.')
    + '\n\nOd této chvíle platí všem přihlášeným – projeví se jim po dalším '
    + 'přihlášení nebo po načtení stránky.')) return Promise.resolve(false);

  ONLINE_STAV.pracuje = true; render();
  return onlineZobrazeniPost()
    .then(() => onlineNactiZobrazeni().then(() => {
      onlineZprava('Nastavení zobrazení je zveřejněné online.');
      return true;
    }))
    .catch(e => { onlineZprava('Zveřejnit nastavení zobrazení se nepodařilo: ' + e.message, 'chyba'); return false; })
    .then(v => { ONLINE_STAV.pracuje = false; render(); if (typeof nastRefresh === 'function') nastRefresh(); return v; });
}

/* ---------- zakázky online ---------- */

function onlineNactiRejstrik() {
  return onlineApi('/api/zakazky').then(o => {
    ONLINE_STAV.rejstrik = uloRejstrikSerad(uloRejstrikNormalizuj(o.rejstrik));
    return true;
  }).catch(e => { onlineZprava('Seznam online zakázek se nepodařilo načíst: ' + e.message, 'varovani'); return false; });
}

/* opts.tiche = automatické uložení (neruší prací hláškou, při chybě varuje) */
/* Liší se otevřená zakázka od té uložené VÝHRADNĚ zápisníkem? Pravidlo samo
 * bydlí v poznamky.js, aby ho autosave i ruční uložení četly z jednoho místa.
 * Bez uložené předlohy (`posledni`) vrací false: zakázku, se kterou se nemám
 * s čím porovnat, v režimu čtení raději neukládám. */
function onlineJenZapisnik() {
  if (typeof poznamkyJedinaZmena !== 'function' || !ONLINE_STAV.posledni) return false;
  try { return poznamkyJedinaZmena(JSON.stringify(ZAK), ONLINE_STAV.posledni); }
  catch (e) { return false; }
}
/* Jedinou změnou proti uložené verzi je záznam prodeje (PB #547) — zápis
 * Prodáno / odemčení prodeje je povolená akce nad odeslanou nabídkou
 * otevřenou jen ke čtení (model prodJedinaZmena v objednane.js; server
 * hlídá zmrazená data i práva sám, prodServer + porovnání zamčených dat). */
function onlineJenProdej() {
  if (typeof prodJedinaZmena !== 'function' || !ONLINE_STAV.posledni) return false;
  try { return prodJedinaZmena(JSON.stringify(ZAK), ONLINE_STAV.posledni); }
  catch (e) { return false; }
}

/* TX #808 (K62-N1): jedinou změnou je záznam dotisku odeslané nabídky (zamek.tisky + protokol)
 * — uloží se i nad zakázkou jen ke čtení (model zamekJenDotisk v zamek.js; zmrazená data
 * zámku hlídá server sám). Dřív záznam zůstal jen v okně a při přepnutí zmizel. */
function onlineJenDotisk() {
  if (typeof zamekJenDotisk !== 'function' || !ONLINE_STAV.posledni) return false;
  try { return zamekJenDotisk(JSON.stringify(ZAK), ONLINE_STAV.posledni); }
  catch (e) { return false; }
}
/* #914 SCHV1: jedinou změnou je rozhodnutí o slevě (Schválit / Zamítnout / Vrátit
 * rozhodnutí) — uloží se i nad zakázkou jen ke čtení (model schvalovaniJedinaZmena
 * ve schvalovani.js; právo rozhodnout a jméno schvalovatele hlídá server). Dřív
 * rozhodnutí zůstalo jen v okně a po znovuotevření sleva zase čekala. */
function onlineJenSchvaleni() {
  if (typeof schvalovaniJedinaZmena !== 'function' || !ONLINE_STAV.posledni) return false;
  try { return schvalovaniJedinaZmena(JSON.stringify(ZAK), ONLINE_STAV.posledni); }
  catch (e) { return false; }
}

/* CHYBA ULOŽENÍ ČESKY (K7-K4, audit 23. 10. 2026). Výpadek sítě hlásí
 * prohlížeč anglicky („Failed to fetch", „NetworkError…", „Load failed") jako
 * TypeError — obchodník z toho nepoznal, co se stalo. Hláška serveru jde
 * dál doslova. */
function onlineChybaText(e) {
  const m = (e && e.message) ? String(e.message) : String(e || '');
  if ((e && e.name === 'TypeError') || /failed to fetch|networkerror|load failed|network request failed/i.test(m))
    return 'server je teď nedostupný (výpadek sítě nebo přerušené spojení). Zakázka zůstává v tomto okně; '
      + 'uložte ji znovu, až bude připojení.';
  return m;
}
const ONLINE_TISK_NEULOZEN = 'Dokument se vytiskl, ale zakázka se se záznamem odeslání nabídky do databáze neuložila. '
  + 'Nezavírejte okno a uložte zakázku znovu (tlačítko Uložit zakázku), jakmile bude server dostupný — '
  + 'do té doby jsou podmínky a DPH odeslané nabídky zmrazené.';
/* Uložení po tisku (`fronta`) skončilo bez zápisu jinak než chybou serveru —
 * kolizí verzí nebo v náhledu role (K8-K2, #517). Zámek a záznam odeslání
 * jsou zatím jen v okně; obchodník to musí vědět hned, ne z panelu. */
function onlineTiskNeulozenDialog(duvod) {
  if (typeof hlaska !== 'function') return;
  /* #555: důvod na vlastním řádku — u odmítnutí zamčených dat nese server
   * název a číslo zamčené varianty a první rozdílnou cestu v datech. */
  try { Promise.resolve(hlaska(ONLINE_TISK_NEULOZEN + '\n\nDůvod: ' + duvod,
    { nadpis: 'Odeslaná nabídka není uložená' })).catch(() => {}); } catch (x) { /* nevadí */ }
}
/* RJ (#704-2, J. V. 22. 11. 2026): server odmítl nový zámek, protože čísla
 * odeslané nabídky nesouhlasí s jeho výpočtem (B232) — typicky stránka se
 * starším jádrem po nasazení. Cesta ven: Ctrl+F5 a tisk znovu. */
function onlineZamekNesouhlasi(e) { return !!(e && e.stav === 409 && e.data && e.data.kod === 'zamekNesouhlasi'); }
const ONLINE_ZAMEK_NESOUHLASI = 'Server odeslanou nabídku nepřijal: její čísla nesouhlasí s výpočtem serveru. '
  + 'Nejčastěji to znamená, že stránka běží ve starší verzi aplikace (mezitím vyšla nová).\n\n'
  + 'Co udělat: 1) obnovte stránku klávesami Ctrl+F5, 2) otevřete zakázku znovu ze serveru, '
  + '3) nabídku vytiskněte znovu. Dokument z tohoto tisku zákazníkovi neposílejte.';
function onlineZamekNesouhlasiDialog(duvod) {
  if (typeof hlaska !== 'function') return;
  try { Promise.resolve(hlaska(ONLINE_ZAMEK_NESOUHLASI + '\n\nPodrobnosti: ' + duvod,
    { nadpis: 'Odeslaná nabídka nesouhlasí — obnovte stránku (Ctrl+F5)' })).catch(() => {}); } catch (x) { /* nevadí */ }
}
const ONLINE_TISK_KOLIZE = 'zakázku mezitím uložil někdo jiný nebo jiné okno — zvolte „Přepsat serverovou verzi", '
  + 'jinak se záznam odeslání vytištěné nabídky ztratí';
const ONLINE_TISK_NAHLED = 'díváte se na aplikaci v náhledu — ukončete náhled a uložte zakázku';

/* Otisk odeslané zakázky doplněný o razítko, které vrátil server (K7-K1) —
 * stejně, jako ho onlineUloz vtiskne do ZAK. Zbytek změn provedených během
 * zápisu tak zůstane rozdílem a autosave ho zapíše příště. */
function onlineOdeslanoSRazitkem(text, razitko, zamkyPrijato, odpoved) {
  if (!razitko) return text;
  try { const z = JSON.parse(text); z.uloRazitko = razitko;
    if (typeof onlinePrijatoZeServeru === 'function') onlinePrijatoZeServeru(z, zamkyPrijato);
    if (typeof onlineAutorZeServeru === 'function') onlineAutorZeServeru(z, odpoved);   // #890
    return JSON.stringify(z); }
  catch (e) { return text; }
}

/* #665 (RJ, J. V. 22. 11. 2026): zmrazené kopie skenu podpisu PŮVODNÍHO
 * zpracovatele zamčených variant otevřené zakázky (zpracovatel.js). Po
 * načtení se překreslí (online tisk). Vrací Promise s počtem načtených. */
function onlinePodpisZamkuPriprav() {
  if (typeof zpracovatelPodpisPriprav !== 'function' || !ONLINE_STAV.ja || !ONLINE_STAV.soubor || typeof ZAK === 'undefined') return Promise.resolve(0);
  const soubor = ONLINE_STAV.soubor;
  return zpracovatelPodpisPriprav(ZAK, id => onlineApi('/api/zakazky?soubor=' + encodeURIComponent(soubor)
    + '&podpisZamku=' + encodeURIComponent(id)))
    .then(n => { if (n && typeof render === 'function') render(); return n; }).catch(() => 0);
}

function onlineUloz(opts) {
  opts = opts || {};
  if (!ONLINE_STAV.ja) {
    if (!opts.tiche) { onlineZprava('Nejdřív se přihlaste.', 'varovani'); render(); }
    return Promise.resolve(false);
  }
  /* P13 (K16-N77): tiché (automatické) uložení během náhledu nic nezapíše —
   * i když ho naplánovala změna těsně před zapnutím náhledu. Ruční uložení
   * v rolovém náhledu se zeptá: zapíše se pod administrátorem, ne pod rolí,
   * kterou se právě díváte. (Náhled účtu zápis blokuje celý, nahledStop.) */
  if (typeof nahledJakykoli === 'function' && nahledJakykoli()) {
    if (opts.tiche) {
      if (opts.fronta) onlineTiskNeulozenDialog(ONLINE_TISK_NAHLED);   // K8-K2
      return Promise.resolve(false);
    }
    if (NAST.nahledRole && !opts.nahledPotvrzeno && typeof potvrd === 'function')
      return potvrd('Díváte se na aplikaci jako role „' + NAST.nahledRole + '", ale zakázka se uloží '
        + 'pod vaším administrátorským účtem. Uložit?')
        .then(ok => ok ? onlineUloz(Object.assign({}, opts, { nahledPotvrzeno: true })) : false);
  }
  /* BEZ ČÍSLA NABÍDKY SE NEUKLÁDÁ (P5 / K15-N69, 25. 9. 2026). Tlačítko
   * v liště to hlídalo samo (stav „vyplnit"), ale do `onlineUloz()` vede
   * víc cest — karta Databáze, dialog „Otevřít jinou zakázku → Uložit
   * změny", autosave zakázky, které někdo číslo vymazal. Server pak založil
   * „bez-cisla-….json", který v seznamu nikdo nenajde. Pravidlo drží model
   * (`uloMaCislo`), stráž stojí u zápisu, ne u tlačítka. */
  if (typeof uloMaCislo === 'function' && !uloMaCislo(ZAK)) {
    if (!opts.tiche) {
      onlineZprava('Zakázku nelze uložit bez čísla nabídky — vznikl by záznam, který v seznamu '
        + 'nejde najít. Vyplňte číslo nabídky v hlavičce zakázky a uložte znovu.', 'varovani');
      render();
    }
    return Promise.resolve(false);
  }
  /* T1 (víc zákazníků): zvolená sdílená řídící varianta bez řídícího
   * zákazníka — neukládá se nic (ani autosave); ručně hláška i dialog. */
  if (typeof vzT1UlozStop === 'function' && vzT1UlozStop(!opts.tiche || !!opts.fronta)) return Promise.resolve(false);
  /* JEDEN ZÁPIS NAJEDNOU (nález V27, 8. 9. 2026). Ruční uložení, tlačítko
   * „Uložit online" v kartě a autosave se uměly sejít: druhý požadavek vyšel
   * se starým razítkem, server ho správně odmítl 409 a klient se ptal
   * modálem, který nikdo neviděl — tlačítko zůstalo v „Ukládám…" a autosave
   * sypal 409 dál. Autosave do rozpracovaného zápisu nevstupuje vůbec
   * (ozve se příště), ruční uložení počká, až předchozí doběhne. */
  /* VÝJIMKA `fronta` (K7-K1, audit 23. 10. 2026): tiché uložení po tisku
   * (Z1-4) se zahodit nesmí — nese zámek a záznam odeslání. Počká, až běžící
   * zápis doběhne, a uloží, pokud mezitím zakázku neuložil někdo jiný. */
  if (ONLINE_STAV.ukladaBeh) {
    if (opts.tiche && !opts.fronta) return Promise.resolve(false);
    const znovu = () => (opts.tiche && ONLINE_STAV.posledni && JSON.stringify(ZAK) === ONLINE_STAV.posledni)
      ? true : onlineUloz(opts);
    return ONLINE_STAV.ukladaBeh.then(znovu, znovu);
  }
  /* K54-N1 (#750, revize Fable N5): kalkulace mezitím smazaná na serveru
   * (409 smazana) se už neukládá — žádné opakování, autosave stojí, hláška
   * drží. Značku ruší jen jiná zakázka (otevření, Nová zakázka, duplikát). */
  /* Dorevize D4: okno bez jména záznamu (nová zakázka pod číslem čerstvé) se
   * porovnává se jménem, které by uložení dalo. */
  if (ONLINE_STAV.smazana && ONLINE_STAV.smazana === (ONLINE_STAV.soubor
      || (typeof uloJmenoSouboru === 'function' ? uloJmenoSouboru(ZAK) : ''))) {
    if (!opts.tiche) { onlineZprava(onlineSmazanaText(), 'varovani'); render(); }
    if (opts.fronta) onlineTiskNeulozenDialog(onlineSmazanaText());
    return Promise.resolve(false);
  }
  /* Po kolizi verzí se nic neukládá, dokud uživatel nezvolí jednu z cest
   * (načíst znovu / přepsat) — jinak by se 409 sypaly do konzole dál. */
  if (ONLINE_STAV.kolize) {
    if (!opts.tiche) { onlineZprava(onlineKolizeText(), 'varovani'); render(); }
    if (opts.fronta) onlineTiskNeulozenDialog(ONLINE_TISK_KOLIZE);   // K8-K2
    return Promise.resolve(false);
  }
  /* ČTECÍ ZÁMEK PLATÍ I NA RUČNÍ ULOŽENÍ (nález V41, 15. 9. 2026).
   *
   * Do 15. 9. se `zamekCteniJe()` testovalo v celém online_ui.js na JEDINÉM
   * místě — v autosave. `onlineUloz()` strážce neměl, takže zakázku otevřenou
   * „jen ke čtení" šlo uložit sedmi cestami: tlačítkem „Uložit změny" v dialogu
   * při přepnutí (tam si toho všiml O7), viditelným tlačítkem „Uložit online"
   * v kartě, přes kartu ukládání a dalšími. Zapsal se přitom výpočet, který
   * aplikace sama změnila (ATYP automaticky odškrtnutý) — nad zakázkou, o níž
   * o řádek výš tvrdila „nic se neukládá, dokud ji vědomě neodemknete".
   *
   * Skrýt tlačítko v dialogu (varianta B) by zavřelo jedny dveře ze sedmi;
   * proto strážce stojí tady, u zápisu, ne u ovládacího prvku.
   *
   * VÝJIMKA JE JEDINÁ: zápisník. Ten je ze zámku vyňatý schválně (poznamky.js)
   * a nález C6 byl přesně o tom, že ho autosave přes tenhle zámek zahazoval.
   * Rozhoduje `poznamkyJedinaZmena()` — ne „je mezi změnami poznámka?", ale
   * „je poznámka JEDINÁ změna?". */
  if (typeof zamekCteniJe === 'function' && zamekCteniJe() && !onlineJenZapisnik() && !onlineJenProdej() && !onlineJenDotisk() && !onlineJenSchvaleni()) {
    if (!opts.tiche) {
      onlineZprava('Zakázka je otevřená jen ke čtení, takže se výpočet neukládá. '
        + 'Chcete-li změny zapsat, nejdřív ji vědomě odemkněte. '
        + '(Interní poznámky a přílohy se ukládají i tak.)', 'varovani');
      render();
    }
    return Promise.resolve(false);
  }
  /* Ze souboru (file://) se neodesílá nic (Z1, 22. 10. 2026; časovač autosave zůstává). */
  if (typeof onlineMozne === 'function' && !onlineMozne()) {
    if (!opts.tiche) { onlineZprava('Online databáze není dostupná — aplikace běží ze souboru.', 'varovani'); render(); }
    return Promise.resolve(false);
  }
  /* PR #563: starší zakázka s prodanou neřídící variantou se srovná při
   * uložení (při načtení se nemigruje) — server by řídící stejně přepnul
   * (prodServer); okno tak drží totéž, co leží v databázi. */
  if (typeof prodRidiciSrovnej === 'function' && prodRidiciSrovnej(ZAK) && typeof progZprava === 'function')
    progZprava('Prodaná varianta ' + variantaCislo(ZAK, ridiciVarianta(ZAK)) + ' je teď řídící.');
  // #41: rozepsané změny do protokolu hned – uložený záznam nese protokol
  // k okamžiku uložení (stejně jako ukládání do složky).
  if (typeof protokolZapisTed === 'function') protokolZapisTed();
  /* Razítko verze jde se zakázkou (B10, 22. 8. 2026): server odmítne přepsat
   * verzi, ze které jsme nevyšli. Kolizi řeší hláška s dvěma tlačítky (V27);
   * `prepsat: true` zůstává jako výslovná cesta pro volajícího. */
  const snimkyNove = (typeof zamekSnimkyVrat === 'function') ? zamekSnimkyVrat() : [];   // Z1, K7-K2
  /* K54-N1 (#750): i jméno záznamu, ze kterého okno vyšlo — server podle něj
   * pozná kalkulaci mezitím smazanou a nezaloží ji znovu (409 smazana). */
  const telo = { zakazka: ZAK, ocekavaneRazitko: ONLINE_STAV.razitko || '', ocekavanySoubor: ONLINE_STAV.soubor || '' };
  /* CO SE SKUTEČNĚ ODESLALO (K7-K1). „Naposledy uloženo" se bere z tohohle
   * otisku, ne z ZAK v okamžiku odpovědi — změna provedená během letícího
   * zápisu (typicky zámek po tisku) by se jinak tvářila jako uložená. */
  const odeslanoText = JSON.stringify(ZAK);
  if (opts.prepsat) telo.prepsat = true;
  const slevyOdeslane = onlineSlevyOtisk(ZAK);
  /* K70-N3 (30. 11. 2026, tlačítka záloh šedá i po F5): `pracuje` až těsně
   * před odesláním a synchronní výjimka (příprava výše, JSON.stringify těla
   * v onlineApi) jako odmítnutý slib — jinak by pracuje = true zůstalo bez
   * .then, které ho vrací, a všechna tlačítka s `pracuje ? disabled` by
   * zůstala šedá až do zavření karty. */
  ONLINE_STAV.pracuje = true;
  let odeslani;
  try { odeslani = onlineApi('/api/zakazky', telo, undefined, opts.keepalive ? { keepalive: true } : undefined); } catch (e) { odeslani = Promise.reject(e); }
  const beh = odeslani.then(o => {
    const zmenaBehem = JSON.stringify(ZAK) !== odeslanoText;   // K7-K1
    ONLINE_STAV.soubor = o.soubor; ONLINE_STAV.razitko = o.razitko || '';
    if (typeof zamekSnimkyUlozeno === 'function') zamekSnimkyUlozeno(snimkyNove);
    onlineSlevyZeServeru(o.slevy, slevyOdeslane);
    if (typeof onlinePrijatoZeServeru === 'function') onlinePrijatoZeServeru(ZAK, o.zamkyPrijato);   // K40-S1
    if (typeof onlineAutorZeServeru === 'function') onlineAutorZeServeru(ZAK, o);   // #890 OP30-N1: pruh opravy u nové zakázky
    /* Razítko i do zakázky samé, ať kopie v okně odpovídá tomu, co leží na
     * serveru — a ať se počítá do „naposledy zapsaného" o řádek níž. */
    if (o.razitko) ZAK.uloRazitko = o.razitko;
    /* VZ T1 (N3): skutečnou organizaci dealu píše jen server — převzít, ať hlavička a náhled poznámky sedí na zápis. */
    if (Object.prototype.hasOwnProperty.call(o, 'pdOrgDealu')) { if (o.pdOrgDealu) ZAK.pdOrgDealu = o.pdOrgDealu; else delete ZAK.pdOrgDealu; }
    ONLINE_STAV.kolize = null;
    ONLINE_STAV.smazana = ''; ONLINE_STAV.smazanaText = '';   // dorevize D4: uloženo = značka neplatí
    onlinePoslednizapamatuj(o.soubor);   // po refreshi se sem vrátíme
    ONLINE_STAV.posledni = zmenaBehem ? onlineOdeslanoSRazitkem(odeslanoText, o.razitko, o.zamkyPrijato, o) : JSON.stringify(ZAK);
    ONLINE_STAV.kdyUlozeno = new Date();
    /* Server může uložení přijmout s varováním — typicky rozpor zmrazeného
     * výsledku nově odeslané nabídky s jeho přepočtem (B59). Takové varování
     * nesmí zaniknout pod běžným „Uloženo". */
    onlineZprava('Uloženo online jako ' + o.soubor + ' (' + new Date().toLocaleTimeString('cs-CZ') + ').'
      + (o.varovani ? ' ' + o.varovani : ''), o.varovani ? 'varovani' : '');
    /* „Uloženo" = co skutečně odešlo (K8-K3, #517). Změna během letu (typicky
     * zámek po tisku) na serveru neleží: varování při zavření okna musí dál
     * platit a záloha v prohlížeči zůstat. */
    if (typeof historieOznacUlozeno === 'function') historieOznacUlozeno(zmenaBehem ? ONLINE_STAV.posledni : undefined);
    /* Zakázka je v databázi – nouzová záloha v prohlížeči už nemá co chránit.
     * Kdyby se nechala ležet, ptá se na ni aplikace při každém dalším spuštění
     * i za měsíc („V prohlížeči je rozpracovaná kalkulace…"). */
    if (!zmenaBehem && typeof historieZalohaHotovo === 'function') historieZalohaHotovo();
    /* Nově propojený deal (správce zadal deal id) — stav dealu se načte hned
     * po uložení, ne až při příštím otevření (P1). K7-K6 (#508, J. V. 23. 10.):
     * jen při změně dealu — dřív se při neznámém stavu ptal každý autosave. */
    if (ZAK.pdDealId && !ZAK.pdStav && ONLINE_STAV.pdStavDeal
        !== String((typeof ctrlPdDealIdNorm === 'function' ? ctrlPdDealIdNorm(ZAK.pdDealId) : ZAK.pdDealId) || '')) pdStavObnovUI(o.soubor);
    /* Liší-li se hlavička od karty zákazníka, aplikace to NABÍDNE (#162,
     * 20. 8. 2026) — nikdy nezapíše potichu. Selhání nabídky nesmí shodit
     * uložení zakázky, proto .catch(() => {}). */
    /* ZK2 #877: s jménem uložené zakázky — jejímu autorovi server kartu přepíše přímo. */
    if (typeof zakaznikNabidniAktualizaci === 'function') {
      try { Promise.resolve(zakaznikNabidniAktualizaci(o.soubor)).catch(() => {}); } catch (e) { /* nevadí */ }
    }
    return onlineNactiRejstrik().then(() => true);
  }).catch(e => {
    /* Kolize verzí (B10 + V27): žádný modál. Stav se uloží, tlačítko se vrátí
     * do klidu, autosave se zastaví a pod lištou i v kartě svítí hláška se
     * dvěma tlačítky — „Načíst znovu ze serveru" a „Přepsat serverovou
     * verzi". Volba platí jen pro tuhle zakázku. */
    if (e && e.data && e.data.kolize) {
      ONLINE_STAV.kolize = { soubor: ONLINE_STAV.soubor, kdo: String(e.data.kdo || ''),
                             naDisku: String(e.data.naDisku || ''), kdy: new Date().toISOString() };
      if (ONLINE_STAV.timer) { clearTimeout(ONLINE_STAV.timer); ONLINE_STAV.timer = null; }
      ONLINE_STAV.kolize.kdoVy = e.data.kdoVy === true;   // týž účet, jiné okno (P7 / K16-N87)
      onlineZprava(onlineKolizeText(), 'varovani');
      if (opts.fronta) onlineTiskNeulozenDialog(ONLINE_TISK_KOLIZE);   // K8-K2
      return false;
    }
    /* Server odmítá i pokus přepsat odeslanou (uzamčenou) nabídku – jeho
     * zdůvodnění se ukáže doslova, je z téhož kódu jako hláška u složky.
     * Selhání zápisu nikdy nekončí tichem. */
    /* K54-N1 (N5): kalkulace byla mezitím smazána — trvalý stav, ne chyba k opakování.
     * N3 (J. V. 24. 11.): totéž, když pod jménem mezitím leží čerstvá kalkulace
     * z Pipedrive (pdCerstvaJina) — hláška je pak ta ze serveru. */
    if (e && e.data && (e.data.smazana || e.data.pdCerstvaJina)) {
      ONLINE_STAV.smazana = ONLINE_STAV.soubor || String(e.data.soubor || '')
        || (typeof uloJmenoSouboru === 'function' ? uloJmenoSouboru(ZAK) : '');
      ONLINE_STAV.smazanaText = e.data.pdCerstvaJina ? String(e.data.chyba || '') : '';
      if (ONLINE_STAV.timer) { clearTimeout(ONLINE_STAV.timer); ONLINE_STAV.timer = null; }
      onlineZprava(onlineSmazanaText(), 'varovani');
      if (opts.fronta) onlineTiskNeulozenDialog(onlineSmazanaText());
      return false;
    }
    /* RJ (#704-2): nový zámek s čísly, která nesouhlasí s výpočtem serveru (409,
     * kód zamekNesouhlasi) — „uložte znovu" nepomůže; vlastní dialog s radou Ctrl+F5. */
    if (onlineZamekNesouhlasi(e)) {
      onlineZprava(onlineChybaText(e), 'varovani');
      if (opts.fronta || !opts.tiche) onlineZamekNesouhlasiDialog(onlineChybaText(e));   // automatické ukládání dialog neopakuje
      return false;
    }
    onlineZprava('Neuloženo online: ' + onlineChybaText(e), 'varovani');
    /* Uložení po tisku (Z1-4) nevyšlo (K7-K4): vytištěný dokument zatím nemá
     * v databázi záznam odeslání — obchodník to musí vědět hned, ne z panelu. */
    if (opts.fronta) onlineTiskNeulozenDialog(onlineChybaText(e));
    return false;
  }).then(v => { ONLINE_STAV.pracuje = false; ONLINE_STAV.ukladaBeh = null; render(); return v; },
          e => { ONLINE_STAV.pracuje = false; ONLINE_STAV.ukladaBeh = null; render(); throw e; });
  ONLINE_STAV.ukladaBeh = beh;
  return beh;
}

/* K54-N1 (N5): text pro okno, jehož kalkulaci mezitím někdo smazal. */
function onlineSmazanaText() {
  if (ONLINE_STAV.smazanaText) return ONLINE_STAV.smazanaText;   // N3: hláška serveru
  const c = String((typeof ZAK !== 'undefined' && ZAK && ZAK.cislo) || '').trim();
  return 'Kalkulace ' + (c ? c + ' ' : '') + 'byla mezitím smazána — neuloženo. Chcete-li práci zachovat, '
    + 'uložte ji jako novou zakázku (Duplikovat zakázku), jinak ji zavřete (Nová zakázka).';
}

/* ---------- kolize verzí při zápisu (nález V27, 8. 9. 2026) ---------- */

/* KDO A KDY (P7 / K16-N87, 25. 9. 2026): server posílá jméno z účtu (ne
 * e-mail) a příznak `kdoVy`, když jde o týž účet v jiném okně či záložce —
 * obchodník tak ví, jestli volat kolegovi, nebo zavřít druhou záložku.
 * Čas je čas uložení verze, která na serveru leží. */
function onlineKolizeText() {
  const k = ONLINE_STAV.kolize;
  const cas = (k && k.naDisku && typeof uloCasHhMm === 'function') ? uloCasHhMm(k.naDisku) : '';
  const kdo = (k && k.kdo)
    ? k.kdo + (k.kdoVy ? ' (váš účet — jiné okno nebo záložka)' : '')
    : 'někdo jiný (nebo jiná záložka)';
  return 'Zakázku mezitím uložil(a) ' + kdo + (cas ? ' v ' + cas : '')
    + ' — neuloženo. Zvolte: „Načíst znovu ze serveru" (moje změny se zahodí), '
    + 'nebo „Přepsat serverovou verzi" (moje změny přepíší tu na serveru).';
}

/* Dvě tlačítka k hlášce — kreslí se pod lištou zakázky i v kartě Online
 * databáze. cteni-ok: musí jít stisknout i v zamčeném okně. */
function onlineKolizeTlacitka() {
  if (!ONLINE_STAV.kolize) return '';
  const dis = ONLINE_STAV.pracuje ? 'disabled' : '';
  return `<div class="btns" style="margin-top:6px">
    <button class="mini cteni-ok" onclick="onlineKolizeNacti()" ${dis}
      title="zahodí moje neuložené změny a otevře verzi, která je na serveru">Načíst znovu ze serveru</button>
    <button class="mini primary cteni-ok" onclick="onlineKolizePrepsat()" ${dis}
      title="uloží moje změny přes verzi na serveru (s jejím aktuálním razítkem)">Přepsat serverovou verzi</button></div>`;
}

/* Varianty zamčené v okně, které v naposledy uložené / načtené verzi zamčené
 * nejsou — typicky tisk během kolize (K8-K2, #517). Jejich záznam odeslání
 * by „Načíst znovu ze serveru" zahodil. */
function onlineKolizeNoveZamky() {
  let p = null;
  try { p = ONLINE_STAV.posledni ? JSON.parse(ONLINE_STAV.posledni) : null; } catch (e) { p = null; }
  const ulozene = new Set(((p && Array.isArray(p.varianty)) ? p.varianty : [])
    .filter(v => v && variantaUzamcena(v)).map(v => v.id));
  return ((ZAK && ZAK.varianty) || []).filter(v => v && variantaUzamcena(v) && !ulozene.has(v.id))
    .map(v => v.nazev || v.id);
}

/* Vědomá volba: neuložené změny se zahazují bez další otázky — kromě
 * záznamu odeslání vytištěné nabídky, který na serveru není (K8-K2). */
function onlineKolizeNacti() {
  const k = ONLINE_STAV.kolize;
  if (!k) return Promise.resolve(false);
  const nove = (typeof variantaUzamcena === 'function') ? onlineKolizeNoveZamky() : [];
  if (nove.length && typeof potvrd === 'function') {
    return Promise.resolve(potvrd('V tomto okně je vytištěná (odeslaná) nabídka, jejíž záznam odeslání na serveru '
      + 'není — varianta ' + nove.join(', ') + '. Načtením ze serveru se zámek i záznam odeslání zahodí '
      + '(dokument už ale u zákazníka může být). Raději zvolte „Přepsat serverovou verzi". Přesto načíst ze serveru?'))
      .then(ano => ano ? onlineKolizeNactiTed(k) : false);
  }
  return onlineKolizeNactiTed(k);
}
function onlineKolizeNactiTed(k) {
  ONLINE_STAV.kolize = null;
  ONLINE_STAV.posledni = JSON.stringify(ZAK);
  if (typeof historieOznacUlozeno === 'function') historieOznacUlozeno();
  return onlineOtevri(k.soubor, { prepnout: false }).then(v => {   // #915: táž zakázka, záložka zůstává
    if (v) onlineZprava('Načteno znovu ze serveru: ' + k.soubor + '. Moje neuložené změny byly zahozeny.');
    return v;
  });
}

/* Ukládá se s razítkem verze, která TEĎ leží na serveru: kdyby se mezitím
 * změnila znovu, server to zase odmítne — bez slepého `prepsat`. */
function onlineKolizePrepsat() {
  const k = ONLINE_STAV.kolize;
  if (!k) return Promise.resolve(false);
  ONLINE_STAV.kolize = null;
  if (k.naDisku) ONLINE_STAV.razitko = k.naDisku;
  return onlineUloz(k.naDisku ? {} : { prepsat: true });
}

/* ---------- naposledy otevřená zakázka (31. 8. 2026) ----------
 *
 * Hlášeno J. V.: „globální přirážka se resetuje i při refreshi stránky."
 * Přirážka se neresetovala — obnovení stránky prostě začalo NOVOU prázdnou
 * zakázkou a ta má přirážku z ceníku. Rozdělaná práce zůstala v pořádku
 * uložená na serveru, jen se k ní nikdo nevrátil.
 *
 * Aplikace si proto pamatuje, na které zakázce se naposledy pracovalo, a po
 * přihlášení ji sama otevře. Ukládá se jen JMÉNO souboru, nic z obsahu —
 * data zůstávají na serveru. Když zakázka mezitím zmizela nebo úložiště
 * prohlížeče není k dispozici, nic se neděje a začíná se prázdnou. */
const ONLINE_POSLEDNI_KLIC = 'kng_posledni_zakazka_v1';

function onlinePoslednizapamatuj(soubor) {
  try {
    if (typeof Uloziste === 'undefined' || !Uloziste.kDispozici()) return;
    if (soubor) Uloziste.zapis(ONLINE_POSLEDNI_KLIC, String(soubor));
    else Uloziste.smaz(ONLINE_POSLEDNI_KLIC);
  } catch (e) {}
}

function onlinePosledniZapamatovana() {
  try {
    if (typeof Uloziste === 'undefined' || !Uloziste.kDispozici()) return '';
    return Uloziste.cti(ONLINE_POSLEDNI_KLIC) || '';
  } catch (e) { return ''; }
}

/* ---------- stav okna patří účtu, ne počítači (#913 PRIH1, 16. 12. 2026) ----------
 *
 * Hlášeno J. V.: po přihlášení kolegyně na jeho počítači se jí ukázala jeho
 * poslední záložka (Schvalování slev) i jeho otevřená zakázka, s jeho kroky
 * Zpět. Odhlášení (i vypršelá relace) shodilo účet, ceník a matici, ale
 * otevřená zakázka, karta, historie kroků, záloha v prohlížeči a načtené
 * přehledy zůstaly v okně a další účet je převzal. Server sice každou žádost
 * hlídá podle role, jenže tohle už leželo v paměti stránky — kalkulaci TEST
 * nebo nikde neuloženou rozpracovanou práci by jinak další účet neviděl.
 *
 * Pravidlo: přihlásí-li se JINÝ účet, než který v tomhle prohlížeči pracoval
 * naposledy, začíná se čistě — prázdná Nová zakázka, karta Kalkulace OCK,
 * bez kroků Zpět, bez cizí zálohy a bez načtených přehledů. Stejný účet
 * (obnova po F5, nové přihlášení po vypršení relace) pokračuje tam, kde byl.
 * Účet se pamatuje i v úložišti prohlížeče (jen e-mail), aby platilo i po
 * zavření okna: jinak by návrat k „poslední zakázce" otevřel cizí zakázku. */
const ONLINE_UCET_KLIC = 'kng_posledni_ucet_v1';

function onlineUcetNorm(email) { return String(email || '').trim().toLowerCase(); }

/* Účet, který v tomhle okně / prohlížeči pracoval naposledy ('' = nevíme). */
function onlinePredchoziUcet() {
  if (ONLINE_STAV.predchoziUcet) return ONLINE_STAV.predchoziUcet;
  try {
    if (typeof Uloziste === 'undefined' || !Uloziste.kDispozici()) return '';
    return onlineUcetNorm(Uloziste.cti(ONLINE_UCET_KLIC));
  } catch (e) { return ''; }
}

function onlineUcetZapamatuj(email) {
  const u = onlineUcetNorm(email);
  ONLINE_STAV.predchoziUcet = u;
  try { if (u && typeof Uloziste !== 'undefined' && Uloziste.kDispozici()) Uloziste.zapis(ONLINE_UCET_KLIC, u); } catch (e) {}
}

/* Jiný účet = předchozí je známý a liší se. Neznámý předchozí (první
 * přihlášení v prohlížeči) za jiný účet nepovažujeme — nic cizího tu není. */
function onlineJinyUcet(predchozi, novy) {
  const p = onlineUcetNorm(predchozi), n = onlineUcetNorm(novy);
  return !!p && !!n && p !== n;
}

/* Zapomene vše, co v okně zůstalo po předchozím účtu. Volá se z
 * onlinePoPrihlaseni (jiný účet) a z onlineOdhlas (okno po odhlášení nemá
 * ukazovat zakázku nikomu). `predchozi` = e-mail účtu, kterému stav patřil,
 * `novy` = přihlašovaný účet ('' při odhlášení — záloha odhlášeného zůstane). */
function onlinePracovniStavZapomen(predchozi, novy) {
  if (ONLINE_STAV.timer) { clearTimeout(ONLINE_STAV.timer); ONLINE_STAV.timer = null; }
  ONLINE_STAV.zmenaUzivatele = false;
  /* Prázdná Nová zakázka (zapomene jméno, razítko, zámek čtení i „kam se vrátit
   * po F5") a karta Kalkulace OCK — stejná cesta jako tlačítko Nová zakázka. */
  if (typeof zakNovaZakazkaProved === 'function') zakNovaZakazkaProved();
  else if (typeof prepniTab === 'function') prepniTab('kalk');
  /* Kroky Zpět/Znovu a záloha v prohlížeči předchozího účtu. */
  if (typeof historieZapomenUcet === 'function') historieZapomenUcet(predchozi, novy);
  /* Přehledy načtené pod předchozím účtem se načtou znovu pod novým. */
  if (typeof SCHV_CIZI !== 'undefined') { SCHV_CIZI.rozsah = 'zakazka'; SCHV_CIZI.stav = 'nic'; SCHV_CIZI.zadosti = []; SCHV_CIZI.chyba = ''; SCHV_CIZI.vse = false; }
  if (typeof ZAK_DB !== 'undefined') { ZAK_DB.seznam = []; ZAK_DB.nacteno = false; ZAK_DB.otevreny = null; ZAK_DB.novy = false; ZAK_DB.historie = null; ZAK_DB.hledat = ''; ZAK_DB.hlaska = ''; }
  if (typeof CTRL_STAV !== 'undefined') { CTRL_STAV.nacteno = false; CTRL_STAV.db = null; CTRL_STAV.data = null; CTRL_STAV.puvodni = ''; CTRL_STAV.protokol = null; CTRL_STAV.import = null; }
  if (typeof PDM_STAV !== 'undefined') { PDM_STAV.nacteno = false; PDM_STAV.data = null; PDM_STAV.chyba = ''; }
  if (typeof PDN_UI !== 'undefined') { PDN_UI.data = null; PDN_UI.zak = null; PDN_UI.podklad = null; PDN_UI.otisk = ''; }
  if (typeof PROD_UI !== 'undefined') { PROD_UI.data = null; PROD_UI.zak = null; PROD_UI.info = ''; PROD_UI.infoZak = null; }
}

/* Po přihlášení: vrátit se tam, kde uživatel skončil. Otevírá se jen do
 * PRÁZDNÉ zakázky — kdyby už měl rozdělanou práci (obnovená záloha z historie),
 * měla by přednost a nikdo o ni nesmí přijít. */
/* ODKAZ NA KALKULACI Z PIPEDRIVE (#553, 3. 11. 2026): webhook „Vygenerovat
 * nabídku" vrací do dealu adresu <web>/?zakazka=<soubor>. Po přihlášení se
 * otevře tahle zakázka místo poslední — stejnou cestou a se stejnými
 * pojistkami (rejstřík, rozdělaná práce). Jen tvar jména souboru; parametr se
 * z adresy hned odebere, aby ho F5 neotevíral znovu. */
function onlineOdkazZakazka() {
  try {
    if (typeof location === 'undefined' || !location.search) return '';
    const s = new URLSearchParams(location.search).get('zakazka') || '';
    if (s && typeof history !== 'undefined' && history.replaceState) {
      const u = new URL(location.href);
      u.searchParams.delete('zakazka');
      history.replaceState(null, '', u.pathname + (u.search || '') + (u.hash || ''));
    }
    return /^[A-Za-z0-9._-]{1,200}$/.test(s) ? s : '';
  } catch (e) { return ''; }
}

/* #733: platný online ceník nasadit HNED (ne až odloženě v onlineTik), aby
 * se kalkulace z webhooku doplnila a připravila nad ním. Vládne-li složka, je
 * její ceník nasazený už od načtení. Vrací true, když platný ceník platí. */
function onlineCenikNasadHned() {
  const p = ONLINE_STAV.ja && ONLINE_STAV.db && ONLINE_STAV.db.platny;
  if (!p) return false;
  if (typeof progJede === 'function' && progJede()) return true;
  const pouzita = (typeof PROG_STAV !== 'undefined' && PROG_STAV) ? PROG_STAV.pouzita : null;
  if (pouzita && pouzita.verze === p.verze) return true;
  if (typeof progPouzij !== 'function') return false;
  progPouzij(p);
  /* Revize Fable N3: nasazeno — onlineTik ho už podruhé nenasazuje. */
  ONLINE_STAV.cenikPouzit = true;
  if (typeof UKAZKOVE_CEKANI !== 'undefined') UKAZKOVE_CEKANI.overujeOd = null;
  return true;
}

/* Revize Fable N1: čerstvá kalkulace, která se při otevření nepřipravila
 * (platný ceník se nenačetl), se připraví, jakmile ceník onlineTik nasadí.
 * Dorevize N2: rozhoduje zámek čtení — zamčeným oknem uživatel nic změnit
 * nemohl (srovnání s otiskem nešlo: překreslení doplní slevy, stav dealu…);
 * odemknout nepřipravenou nejde (zamekCteniCerstvaDuvod, server 409).
 * Dorevize N3: jen nad NASAZENOU platnou verzí, ne nad ceníkem ze sestavení.
 * Okno zůstává jen ke čtení. */
function onlineCerstvaDopriprav() {
  if (typeof ZAK === 'undefined' || !ZAK || ZAK.pdCerstva !== true || !ONLINE_STAV.soubor
    || typeof pdCerstvaPriprav !== 'function') return 0;
  if (!(typeof zamekCteniJe === 'function' && zamekCteniJe())) return 0;
  const p = ONLINE_STAV.db && ONLINE_STAV.db.platny;
  if (!p) return 0;
  const pouzita = (typeof PROG_STAV !== 'undefined' && PROG_STAV) ? PROG_STAV.pouzita : null;
  if (!((typeof progJede === 'function' && progJede()) || (pouzita && pouzita.verze === p.verze))) return 0;
  const n = pdCerstvaPriprav(ZAK, { vychozi: (ock, proj) => {
    if (typeof zobrazeniVychoziAplikuj === 'function' && typeof NAST !== 'undefined') zobrazeniVychoziAplikuj(NAST.zobrazeni, ock, proj);
  } });
  if (!n) return 0;
  if (typeof syncVarianta === 'function') syncVarianta();
  if (typeof uloSrovnejSPlatnymCenikem === 'function') uloSrovnejSPlatnymCenikem();
  try { ONLINE_STAV.posledni = JSON.stringify(ZAK); } catch (e) { /* nechat */ }
  if (typeof historieOznacUlozeno === 'function') historieOznacUlozeno();
  onlineZprava('Kalkulace z Pipedrive připravena jako nová zakázka (platný ceník a výchozí zaškrtnutí).');
  return n;
}

function onlineObnovPosledni() {
  const zOdkazu = onlineOdkazZakazka();
  const soubor = zOdkazu || onlinePosledniZapamatovana();
  if (!soubor || ONLINE_STAV.soubor) return Promise.resolve(false);
  const jeVRejstriku = (ONLINE_STAV.rejstrik || []).some(z => z.soubor === soubor);
  if (!jeVRejstriku) {
    if (zOdkazu) { onlineZprava('Kalkulace z odkazu (' + zOdkazu + ') v databázi není.', 'varovani'); return Promise.resolve(false); }
    onlinePoslednizapamatuj(''); return Promise.resolve(false);
  }
  /* PTÁME SE, JESTLI NĚCO UDĚLAL ČLOVĚK — ne jestli se zakázka liší od otisku
   * (nálezy N12 a N13, 19. testovací kolo, 22. 9. 2026).
   *
   * Do téhle chvíle tu stálo `historieNeulozeno()`, tedy porovnání ZAK proti
   * otisku pořízenému při startu stránky. Jenže mezi startem a tímhle místem
   * proběhne přihlášení, a to do čerstvé zakázky samo nasype PLATNÝ CENÍK
   * (`progSrovnejNedotcene`) a matici zobrazení (`onlineZobrazeniDoCerstveZakazky`).
   * Zakázka se tím od otisku liší VŽDY — a návrat k poslední zakázce se tedy
   * neprovedl NIKDY. Po každém F5 dostal obchodník prázdný formulář, přestože
   * jeho zakázka ležela na serveru.
   *
   * Změřeno po refreshi: rozdíl proti otisku byl `cenik.marze` 0 → 0,42,
   * `montazHodKc` 0 → 1234, zmizely značky `ukazkove`/`prazdny` a přibylo
   * `cenikRazitko`. Ani jedné z těch změn se uživatel nedotkl.
   *
   * Tím padaly OBA nálezy naráz: zakázka se neotevřela (N13) a s ní se
   * „ztratila" i ruční přirážka (N12) — ve skutečnosti pořád ležela na
   * serveru, jen se k ní nikdo nevrátil a obchodník viděl firemní 0,42.
   *
   * `ONLINE_STAV.zmenaUzivatele` je na tohle v souboru odjakživa: nastavují
   * ho posluchače na `input`/`change`/klik, tedy UDÁLOSTI OD ČLOVĚKA, a
   * schválně ne `set()` — „zakázkou hýbe i sama aplikace (přepočet, migrace,
   * zrcadlení kurzu) a právě to se nemá ukládat". Táž věta platí i tady.
   *
   * Ochrana rozdělané práce zůstává: kdo do formuláře sáhl nebo si kliknutím
   * obnovil zálohu z prohlížeče, má příznak nastavený a jeho práci nic
   * nepřepíše. */
  if (ONLINE_STAV.zmenaUzivatele) return Promise.resolve(false);
  return onlineOtevri(soubor, { zOdkazu: !!zOdkazu }).then(v => {
    /* Revize #878 N1: varování z otevření (čeká se na platný ceník, vadná data
     * zákazníků…) se úvodní větou nepřepíše — připojí se za ni a zůstane varováním. */
    const varovani = (v && ONLINE_STAV.hlaskaTyp === 'varovani') ? ONLINE_STAV.hlaska : '';
    if (v) onlineZprava((zOdkazu ? 'Otevřena kalkulace z odkazu Pipedrive: ' + soubor + '.'
      : 'Otevřena zakázka, na které jste naposledy pracoval: ' + soubor + '.')
      + (varovani ? ' ' + varovani : ''), varovani ? 'varovani' : '');
    return v;
  }).catch(() => false);
}

async function onlineOtevri(soubor, volby) {
  volby = volby || {};
  if (!ONLINE_STAV.ja) return Promise.resolve(false);
  /* #915 ZL3: z okna Zakázky online (Načíst existující zakázku, 📂 Načíst
   * zakázku, Nastavení) se po otevření přepne na kalkulaci zakázky; tlačítko
   * Otevřít v řádku seznamu (okno i Přehled cenových nabídek, J. V. 21. 12.)
   * přepíná vždy ({ prepnout: true }). Ostatní cesty (klik na řádek
   * v Přehledu — detail se ukáže níž, znovunačtení po Pipedrive,
   * schvalování, návrat k poslední zakázce) záložku nemění. Zjišťuje se
   * hned, okno se zavírá až po načtení. */
  const prepnout = volby.prepnout !== undefined ? !!volby.prepnout
    : (typeof onlineOknoOtevrene === 'function' && onlineOknoOtevrene());
  /* PŘEPNUTÍ NA JINOU ZAKÁZKU SE PTÁ NA TŘI CESTY (nález V35, 14. 9. 2026).
   *
   * Do 14. 9. tu stálo jen „Otevřít jinou a ty změny zahodit?" — tedy zahodit
   * nebo zůstat. Kdo chtěl změny uložit, musel dialog zrušit, uložit ručně
   * a otevřít znovu; kdo to nevěděl, o práci přišel. Třetí tlačítko to řeší.
   * Escape a kliknutí mimo znamená „Zůstat", protože to je jediná volba,
   * po které se nic neztratí. */
  if (typeof historieNeulozeno === 'function' && historieNeulozeno()) {
    /* NAD ZAKÁZKOU JEN KE ČTENÍ SE „ULOŽIT ZMĚNY" NENABÍZÍ (nález V41,
     * rozhodnutí J. V. 15. 9. 2026, varianta A).
     *
     * Ty „neuložené změny" si často nenapsal člověk — udělala je aplikace sama
     * (automatické odškrtnutí ATYP po otevření, přepočet na dnešní ceník).
     * Nabídnout k nim „Uložit" nad zakázkou, která o sobě tvrdí, že se
     * neukládá, je past: O7 tak na fiktivní 9003 málem zapsal cenu o 217 000
     * nižší. Uložení odmítne i strážce v onlineUloz(), ale tlačítko, které
     * nic neudělá, je horší než tlačítko, které tam není.
     *
     * Zůstává „Zahodit" a „Zůstat" a věta, co dál — odemknout a uložit vědomě.
     * Zápisník se v tomhle dialogu neřeší: ten se ukládá průběžně sám. */
    const jenCteni = typeof zamekCteniJe === 'function' && zamekCteniJe();
    /* TX #808: neuložený je jen záznam dotisku (uložení po tisku selhalo — síť, kolize) —
     * nesvádět na ATYP; „Uložit" nabídnout (onlineUloz ho nad zakázkou jen ke čtení pustí). */
    const jenDotisk = jenCteni && onlineJenDotisk();
    const otazka = jenDotisk
      ? 'Záznam o dotisku odeslané nabídky se zatím neuložil do databáze. Uložit ho teď? '
        + '(Jiné změny zakázka nemá; odeslaná nabídka se tím nemění.)'
      : jenCteni
      ? 'Zakázka je otevřená jen ke čtení a její výpočet se liší od uloženého '
        + '(část změn udělala aplikace sama — například automatické odškrtnutí ATYP). '
        + 'Uložit je odsud nejde; chcete-li je zapsat, zůstaňte tady, zakázku vědomě '
        + 'odemkněte a uložte. Co teď?'
      : 'Otevřená zakázka má neuložené změny. Co s nimi?';
    const moznosti = jenDotisk
      ? [{ kod: 'ulozit', popis: 'Uložit záznam a otevřít jinou', primary: true },
         { kod: 'zahodit', popis: 'Zahodit záznam' },
         { kod: 'zustat', popis: 'Zůstat tady' }]
      : jenCteni
      ? [{ kod: 'zahodit', popis: 'Zahodit změny a otevřít jinou' },
         { kod: 'zustat', popis: 'Zůstat tady', primary: true }]
      : [{ kod: 'ulozit', popis: 'Uložit změny', primary: true },
         { kod: 'zahodit', popis: 'Zahodit změny' },
         { kod: 'zustat', popis: 'Zůstat tady' }];
    const co = (typeof volba === 'function')
      ? await volba(otazka, moznosti, { nadpis: 'Otevřít jinou zakázku' })
      : (await potvrd('Otevřená zakázka má neuložené změny. Otevřít jinou a ty změny zahodit?')
        ? 'zahodit' : 'zustat');
    if (co !== 'ulozit' && co !== 'zahodit') return false;
    if (co === 'ulozit') {
      const uspech = await onlineUloz();
      /* Neuložilo se (kolize verzí, zamčená nabídka, výpadek sítě)? Pak se
       * nikam nepřepíná — jinak by se změny ztratily přesně tam, kde je
       * uživatel chtěl zachránit. */
      if (!uspech) {
        onlineZprava('Změny se nepodařilo uložit, zakázka zůstává otevřená.', 'varovani');
        render();
        return false;
      }
    }
  }
  /* Naplánovaný autosave patřil PŘEDCHOZÍ zakázce (V35). Kdyby doběhl až po
   * přepnutí, zapsal by na server obsah okna pod novým jménem — a razítko
   * i ceníkovou verzi by to změnilo bez jediného kliknutí. */
  if (ONLINE_STAV.timer) { clearTimeout(ONLINE_STAV.timer); ONLINE_STAV.timer = null; }
  ONLINE_STAV.zmenaUzivatele = false;
  ONLINE_STAV.pracuje = true; renderOnlinePanel();
  return onlineApi('/api/zakazky?soubor=' + encodeURIComponent(soubor)).then(o => {
    /* #733: kalkulace čerstvě založená webhookem Pipedrive se připraví jako
     * Nová zakázka — nad PLATNÝM ceníkem, proto se nasadí dřív než import
     * (onlineTik ho nasazuje odloženě a jinak by se doplnil ceník ze sestavení). */
    const cerstva = !!(o && o.zakazka && o.zakazka.pdCerstva === true);
    /* K77-N1 (kolo 77, 8. 12. 2026): platný ceník se nasazuje HNED u KAŽDÉ
     * zakázky, ne jen u čerstvé. Otevření odkazem ?zakazka= (i návrat
     * k poslední) běží hned po přihlášení a závodilo s odloženým nasazením
     * v onlineTik — v 5 z 6 běhů se rozpracované varianty srovnaly
     * s ceníkem ze sestavení a dialog nabídl cenu o čtyři pětiny nižší. */
    const cenikNasazen = onlineCenikNasadHned();
    ZAK = importZakazka(o.zakazka);
    const pripraveno = cerstva && cenikNasazen && typeof pdCerstvaPriprav === 'function'
      ? pdCerstvaPriprav(ZAK, { vychozi: (ock, proj) => {
        if (typeof zobrazeniVychoziAplikuj === 'function' && typeof NAST !== 'undefined') zobrazeniVychoziAplikuj(NAST.zobrazeni, ock, proj);
      } }) : 0;
    syncVarianta();
    ONLINE_STAV.soubor = soubor;
    ONLINE_STAV.kolize = null;
    ONLINE_STAV.smazana = ''; ONLINE_STAV.smazanaText = '';   // K54-N1 (N5): načtená zakázka na serveru leží
    onlinePoslednizapamatuj(soubor);
    ONLINE_STAV.razitko = (typeof uloRazitko === 'function') ? uloRazitko(ZAK) : '';
    ONLINE_STAV.posledni = JSON.stringify(ZAK);
    ONLINE_STAV.kdyUlozeno = null;
    onlinePodpisZamkuPriprav();   // #665 (RJ): sken podpisu původního zpracovatele odeslaných nabídek
    /* Otevřená zakázka je JEN KE ČTENÍ, dokud ji uživatel vědomě neodemkne
     * (zadání J. V. 4. 9. 2026). Zapíná se PŘED přepočtem i renderem. */
    /* #728 (J. V. 23. 11. 2026): kalkulace z dealu, kterou webhook založil
     * a nikdo ji ještě neuložil, se z odkazu v dealu otevře rovnou k úpravám
     * — jen když ji uživatel smí odemknout (zamekCteniSmiOdemknout). */
    /* Revize Fable N1: jen PŘIPRAVENÁ (nad platným ceníkem) — jinak by první
     * úprava uložila marži 0 a server by příznak zahodil natrvalo. N4: ne
     * v náhledu role / účtu (ruční odemčení ho taky zastaví). */
    const odemknout = volby.zOdkazu === true && cerstva && pripraveno > 0
      && !(typeof nahledJakykoli === 'function' && nahledJakykoli())
      && (typeof zamekCteniSmiOdemknout !== 'function' || zamekCteniSmiOdemknout(ZAK, ONLINE_STAV.ja));
    if (odemknout && typeof zamekCteniVypni === 'function') zamekCteniVypni();
    else if (typeof zamekCteniZapni === 'function') zamekCteniZapni();
    if (typeof seznamReset === 'function') seznamReset();
    /* Otevřít se musí nad ceníkem, který právě platí – rozpracované varianty
     * se srovnají, uzamčené se nedotknou (stejné pravidlo jako u složky). */
    const prep = (typeof uloSrovnejSPlatnymCenikem === 'function') ? uloSrovnejSPlatnymCenikem() : null;
    /* PŘEPOČET NA DNEŠNÍ CENÍK NENÍ NEULOŽENÁ ZMĚNA (nález V35, 14. 9. 2026).
     *
     * Otisk pro autosave se bral PŘED přepočtem, takže se otevřená zakázka
     * hned lišila od „naposledy uloženého" — a první klik kamkoli spustil
     * zápis na server. Zakázka se tím sama uložila s novým razítkem a novou
     * ceníkovou verzí, aniž by do ní kdokoli sáhl. Otisk se proto bere až
     * po přepočtu: uloží se, teprve když do zakázky někdo opravdu zasáhne. */
    /* Úklid po V36 (14. 9. 2026): automaticky zaškrtnutý ATYP, který už nemá
     * oporu v kontrole standardu, se odškrtne — a řekne se to nahlas, protože
     * to mění cenu. Ručně zaškrtnutého ATYPu se to netýká. Běží PŘED otiskem
     * ze stejného důvodu jako přepočet: otevření zakázky se samo neukládá. */
    if (typeof standardAtypUklid === 'function') standardAtypUklid();
    ONLINE_STAV.posledni = JSON.stringify(ZAK);
    /* #883: věta o čekání na ceník se pamatuje — souhrn záloh správce ji nepřepíše. */
    const cenikVeta = (cerstva && !pripraveno ? 'Kalkulace z Pipedrive čeká na platný ceník — zůstává jen ke čtení; připraví se, jakmile se ceník načte (jinak obnovte stránku F5).' : '')
      /* K77-N1: bez platného ceníku se nepřepočítává — říct to nahlas. */
      + (prep && prep.cekaNaCenik && !(cerstva && !pripraveno) ? 'Platný ceník se zatím nenačetl — ceny rozpracovaných variant se nepřepočítaly (obnovte stránku F5).' : '');
    ONLINE_STAV.cenikCeka = cenikVeta ? { soubor, text: cenikVeta } : null;
    onlineZprava('Otevřeno online: ' + soubor + '.'
      + (pripraveno ? ' Kalkulace z Pipedrive připravena jako nová zakázka (platný ceník a výchozí zaškrtnutí).' : '')
      + (cerstva && !pripraveno ? ' ' + cenikVeta : '')
      + (prep && (prep.prepocteno || prep.svetlikyStavba || prep.svetlikyMaterialBez) && typeof uloPrepocetVeta === 'function' ? ' ' + uloPrepocetVeta(prep) : '')
      + (cenikVeta && !(cerstva && !pripraveno) ? ' ' + cenikVeta : ''),
      (prep && prep.cekaNaCenik) || (cerstva && !pripraveno) ? 'varovani' : '');
    /* VS #570 (R21): zakázka s víc šachtami a vypnutá funkce — lišta; vypínač
     * se ze serveru čte jen u takové zakázky. */
    /* VZ-E1 #600: totéž pro víc zákazníků (lišta R21, otevřený = řídící). */
    if (typeof vzPoOtevreni === 'function') vzPoOtevreni(ZAK);
    /* VZ-E1 (revize E0, N2): import zahodil vadná data dalších zákazníků. */
    const vzVar = (typeof vzPoNacteniVarovani === 'function') ? vzPoNacteniVarovani(ZAK) : '';
    if (vzVar) onlineZprava(vzVar, 'varovani');
    if (typeof vsZakazkaMaData === 'function' && vsZakazkaMaData(ZAK)) {
      const zak = ZAK;
      onlineNactiFunkce().then(() => {
        const vs = ZAK === zak ? vsVypnutoHlaska(ZAK, viceSachetZapnuto()) : '';
        if (vs) { onlineZprava(vs, 'varovani'); render(); }
      });
    }
    zavriOnline();
    render();
    if (prepnout && typeof zakPrepniNaKalkulaci === 'function') zakPrepniNaKalkulaci('nacist');
    if (typeof historieOznacUlozeno === 'function') historieOznacUlozeno();
    /* Dialog o přepočtu (#284) — týž, jaký se ukáže při otevření ze složky.
     * Až po překreslení, aby za ním byla vidět zakázka, o které se
     * rozhoduje; případné vrácení cen si obnoví i ONLINE_STAV.posledni. */
    if (typeof uloPrepocetDialog === 'function') uloPrepocetDialog(prep);
    /* Otevření není editace: značka se shodí AŽ TEĎ, po přepočtu i po
     * překreslení, aby ji nenastavil klik, kterým se zakázka otevřela. */
    ONLINE_STAV.zmenaUzivatele = false;
    /* Stav dealu Pipedrive (P1) — na pozadí, otevření na něj nečeká. */
    pdStavObnovUI(soubor);
    return true;
  }).catch(e => { onlineZprava('Zakázku se nepodařilo otevřít: ' + e.message, 'varovani'); renderOnlinePanel(); return false; })
    .then(v => { ONLINE_STAV.pracuje = false; return v; });
}

/* ---------- stav dealu Pipedrive (P1, 22. 10. 2026) ----------
 * Po otevření zakázky se zeptá serveru na stav propojeného dealu
 * (/api/pd/stav — deal id server bere z uložené zakázky). Výsledek je
 * poslední známý stav: vloží se do ZAK.pdStav a hlavička se překreslí.
 * Chyby (výpadek, nenastavené napojení, zakázka mezitím přepnutá) se
 * NEHLÁSÍ — zůstane, co bylo. Nová hodnota NENÍ neuložená změna: když byla
 * zakázka čistá, otisky pro autosave i „neuloženo" se posunou s ní
 * (stejná zásada jako u přepočtu na dnešní ceník, V35). Do uložení stav
 * stejně dosazuje server (lib/pd_stav.mjs). */
function pdStavObnovUI(soubor, deal) {
  if (!soubor || typeof onlineApi !== 'function' || typeof pdStavNorm !== 'function') return Promise.resolve(false);
  /* K7-K6: pro který deal se stav naposledy ptal (otevření zakázky nebo změna dealu). */
  /* Normalizované id (K8-K7, #516) — pdStavObnovZak porovnává normalizované,
   * u dealu s mezerou se jinak dotaz při každém otevření opakoval. */
  const dealZak = (typeof ZAK !== 'undefined' && ZAK && ZAK.pdDealId) || '';
  ONLINE_STAV.pdStavDeal = String((typeof ctrlPdDealIdNorm === 'function' ? ctrlPdDealIdNorm(dealZak) : dealZak) || '');
  ONLINE_STAV.pdStavZak = (typeof ZAK !== 'undefined') ? ZAK : null;
  /* P2: s `deal` (zakázka ze souboru nebo zálohy) rozhoduje, že je otevřená
   * TATÁŽ zakázka se stejným dealem — ne jméno online souboru, ten nemusí
   * být nastavený. Server stav vrátí jen pro deal, který má uložená verze. */
  const zak = ONLINE_STAV.pdStavZak;
  const dotaz = '/api/pd/stav?soubor=' + encodeURIComponent(soubor) + (deal ? '&deal=' + encodeURIComponent(deal) : '');
  return onlineApi(dotaz).then(o => {
    if (!o || o.ok !== true) return false;
    if (deal ? (ZAK !== zak || String(ctrlPdDealIdNorm(ZAK.pdDealId) || '') !== deal) : ONLINE_STAV.soubor !== soubor) return false;
    const novy = pdStavNorm(o.pdStav);
    if (!novy) return false;
    if (JSON.stringify(pdStavNorm(ZAK.pdStav) || null) === JSON.stringify(novy)) return false;
    const pred = JSON.stringify(ZAK);
    const autosaveCisty = ONLINE_STAV.posledni === pred;
    const histCista = typeof historieNeulozeno === 'function' && !historieNeulozeno();
    ZAK.pdStav = novy;
    if (autosaveCisty) ONLINE_STAV.posledni = JSON.stringify(ZAK);
    if (histCista && typeof historieOznacUlozeno === 'function') historieOznacUlozeno();
    render();
    return true;
  }).catch(() => false);
}

/* STAV I PO OTEVŘENÍ ZE SOUBORU, OBNOVĚ ZÁLOHY A PŘIHLÁŠENÍ (P2, 23. 10. 2026;
 * oprava převzatá z větve claude/eager-carson-1xznt2, tam `pdStavHlidej`).
 * P1 se ptala jen při otevření z online databáze a po uložení se změnou
 * dealu. Zakázka otevřená ze souboru nebo obnovená ze zálohy (nebo otevřená
 * ještě před přihlášením) tak ukazovala stav z doby, kdy se naposledy
 * uložila. Teď se zeptá i v těchto chvílích — pod jménem, pod kterým by se
 * zakázka uložila (uloJmenoSouboru), a s dealem, aby server stav cizího
 * dealu nevrátil. Jednou pro zakázku a deal (K7-K6: ne po překreslení ani
 * po autosave); souběžné žádosti sdílí jeden dotaz. Bez přihlášení ticho. */
function pdStavObnovZak() {
  if (typeof ZAK === 'undefined' || !ZAK || typeof ONLINE_STAV === 'undefined' || !ONLINE_STAV.ja
      || typeof ctrlPdDealIdNorm !== 'function') return Promise.resolve(false);
  const deal = String(ctrlPdDealIdNorm(ZAK.pdDealId) || '');
  if (!deal) return Promise.resolve(false);
  if (ONLINE_STAV.pdStavZak === ZAK && ONLINE_STAV.pdStavDeal === deal) return ONLINE_STAV.pdStavBezi || Promise.resolve(false);
  const soubor = ONLINE_STAV.soubor || (typeof uloJmenoSouboru === 'function' ? uloJmenoSouboru(ZAK) : '');
  const p = pdStavObnovUI(soubor, deal);
  ONLINE_STAV.pdStavBezi = p;
  return p.then(v => { if (ONLINE_STAV.pdStavBezi === p) ONLINE_STAV.pdStavBezi = null; return v; });
}

/* ---------- záloha („odlévání" na Disk Google) ---------- */

/* #533: ZALOHA_<den>-ONLINE-DB_<verze>.json (dřív zaloha_online_<den>.json).
 * Obnova jméno nekontroluje; úklid Disku bere jen otisk_… (retence_zaloh.js). */
function onlineZalohaJmeno() {
  return nazevExportu('zaloha', {});
}

/* doSlozky=true → zapsat do připojené složky (na Disku Google se pak
 * synchronizuje sama); jinak stažení souborem. */
function onlineZaloha(doSlozky) {
  if (!jeAdminOnline()) { onlineZprava('Zálohu smí pořídit jen administrátor.', 'varovani'); render(); return Promise.resolve(false); }
  ONLINE_STAV.pracuje = true; render();
  /* Po stránkách (#522): celá databáze se do jedné odpovědi serveru nevejde. */
  return onlineZalohaStrankami('/api/zaloha', (n) => { onlineZprava('Stahuji zálohu… stránka ' + n + '.'); render(); }).then(o => {
    const jmeno = onlineZalohaJmeno();
    const text = JSON.stringify(o.zaloha, null, 1);
    if (doSlozky && typeof ULO_STAV !== 'undefined' && ULO_STAV.pripraveno) {
      return uloZapisSoubor(jmeno, text).then(() => {
        onlineZprava('Záloha online databáze odlita do složky „' + ULO_STAV.jmeno + '" jako '
          + jmeno + ' – Disk Google si ji zálohuje sám.');
        return true;
      });
    }
    souborKeStazeni(jmeno, text);
    onlineZprava('Záloha ' + jmeno + ' je ve Staženích. Uložte ji na Disk Google.');
    return true;
  }).catch(e => { onlineZprava('Zálohu se nepodařilo pořídit: ' + e.message, 'varovani'); return false; })
    .then(v => { ONLINE_STAV.pracuje = false; render(); return v; });
}

/* ---------- otisky databáze na serveru (vynucená i noční záloha) ---------- */

/* POTVRZENÍ ÚBYTKU DAT (K4-N13, O11, rozhodnutí J. V. 21. 10. 2026; #523).
 * Po úbytku dat v noční záloze nebo v kopii na Disku stojí mazání starých
 * záloh, dokud to správce nepotvrdí (od #523 bez časového uvolnění). Potvrzení odemyká mazání, proto
 * heslem správce; server ověří, že jde o totéž varování (`den`). */
async function onlineRetencePotvrd() {
  const v = ONLINE_STAV.retenceVarovani;
  if (v === null || v === undefined || !jeAdminOnline()) return false;
  /* #529: poškozený záznam (není objekt) drží retenci taky; potvrdí ho jen hlavní správce */
  const poskozeny = typeof v !== 'object' || Array.isArray(v);
  const ano = await potvrd(poskozeny ? 'Záznam varování pojistky záloh je poškozený, takže mazání starých záloh stojí. '
    + 'Zkontrolujte, že se data neztratila (přehled záloh, počty zakázek). Po potvrzení se záznam nahradí čitelným a mazání '
    + 'starých záloh se znovu rozběhne podle pravidel retence.' : 'Opravdu data ubyla záměrně (smazané zakázky, účty, šablony, podpisy nebo přílohy)? Po potvrzení se mazání starých záloh '
    + 'znovu rozběhne a zálohy z doby před úbytkem začnou postupně mizet podle pravidel retence.',
    { nadpis: poskozeny ? 'Poškozený záznam varování' : 'Úbytek dat v noční záloze', ano: poskozeny ? 'Ano, potvrdit' : 'Ano, úbytek byl záměrný', ne: 'Zpět' });
  if (!ano) return false;
  const hesloSpravce = await dotazHeslo('Potvrzení odemyká mazání starých záloh na serveru. '
    + 'Potvrďte ho svým heslem (tím, kterým se přihlašujete do aplikace).', { nadpis: 'Potvrzení heslem správce' });
  if (!hesloSpravce) return false;
  ONLINE_STAV.pracuje = true; render();
  try {
    /* `kdy` (O-K9, K9-N1): server potvrdí jen přesně to varování, které správce viděl */
    const o = await onlineApi('/api/zaloha_vynuceno', { akce: 'retence-potvrdit', den: poskozeny ? '' : String(v.den || ''),
      ...(!poskozeny && typeof v.kdy === 'string' ? { kdy: v.kdy } : {}), hesloSpravce });
    ONLINE_STAV.retenceVarovani = (o && o.retenceVarovani !== undefined) ? o.retenceVarovani : null;
    const dalsi = ONLINE_STAV.retenceVarovani && !ONLINE_STAV.retenceVarovani.potvrzeno;
    onlineZprava(dalsi ? 'Varování potvrzeno. Čeká další varování o úbytku dat — zkontrolujte ho a potvrďte také, jinak mazání starých záloh stojí dál.'
      : 'Úbytek dat potvrzen — mazání starých záloh poběží zase podle pravidel retence.', dalsi ? 'varovani' : '');
    return true;
  } catch (e) {
    onlineZprava('Potvrzení se nepovedlo: ' + e.message, 'varovani');
    return false;
  } finally { ONLINE_STAV.pracuje = false; render(); }
}

/* Přehled otisků: kdy záloha naposledy vznikla a odkud. Seznam vozí JEN
 * souhrny (den, čas, zdroj, počty) – obsah otisků z něj vytáhnout nejde,
 * viz netlify/lib/zalohovani.mjs. */
function onlineOtiskyNacti() {
  if (!jeAdminOnline()) return Promise.resolve(false);
  return onlineApi('/api/zaloha_vynuceno').then(o => {
    ONLINE_STAV.otisky = o.otisky || [];
    ONLINE_STAV.kopieDisk = o.kopieDisk || null;
    ONLINE_STAV.prostrediZalohy = o.prostredi || null;   // #552: main | test | jiny (server)
    ONLINE_STAV.retenceVarovani = o.retenceVarovani !== undefined ? o.retenceVarovani : null;   // #529: i poškozený záznam
    ONLINE_STAV.otiskStav = o.otiskStav || null;          // #522: poslední pokus o zálohu
    ONLINE_STAV.rozpracovane = o.rozpracovane || [];
    ONLINE_STAV.zalohySmi = o.smi || null;                // O-K9 #527: potvrdit úbytek / smazat otisk před obnovou
    ONLINE_STAV.otiskyNacteno = true;
    return true;
  }).catch(e => {
    ONLINE_STAV.otiskyNacteno = true;
    onlineZprava('Přehled záloh se nepodařilo načíst: ' + e.message, 'varovani');
    return false;
  });
}

/* POSLEDNÍ POKUS O ZÁLOHU (#522 Z1). Do v26.10.8 obrazovka u nepovedené
 * zálohy říkala jen „zatím žádná" — ostrý engscalc tak týdny neměl zálohu
 * a nebylo vidět proč. Server si pamatuje poslední pokus (hotovo /
 * rozpracováno / chyba s důvodem); ukáže se, když je novější než poslední
 * hotová záloha. */
function onlineOtiskPokusText() {
  const st = ONLINE_STAV.otiskStav;
  if (!st || !st.stav || st.stav === 'hotovo') return '';
  const posledni = (ONLINE_STAV.otisky || [])[0];
  if (posledni && posledni.porizena && String(st.kdy || '') <= String(posledni.porizena)) return '';
  const kdy = st.kdy ? new Date(st.kdy).toLocaleString('cs-CZ') : '';
  const p = st.postup || {};
  if (st.stav === 'chyba') return 'Poslední pokus o zálohu (' + kdy + ') selhal: ' + String(st.chyba || 'bez udaného důvodu')
    + ' — podrobnosti v Netlify → Logs → Functions.';
  return 'Záloha se pořizuje po částech (' + kdy + ', zpracováno ' + (p.hotovo || 0) + ' z ' + (p.celkem || 0)
    + ' záznamů) — noční se dokončí sama v dalším běhu, ruční tlačítkem „Zálohovat teď".';
}

function onlineOtiskPopis() {
  if (!ONLINE_STAV.otiskyNacteno) return 'Zálohy databáze: zjišťuje se…';
  const o = (ONLINE_STAV.otisky || [])[0];
  const pokus = onlineOtiskPokusText();
  if (!o) return 'Zálohy databáze: zatím žádná – pořiďte ji tlačítkem „Zálohovat teď".' + (pokus ? ' ' + pokus : '');
  const kdy = o.porizena ? new Date(o.porizena).toLocaleString('cs-CZ') : o.den;
  /* #529: otisk při přihlášení správce (`…-auto`) je „automaticky", ne „ručně" */
  const zdroj = /-auto$/.test(String(o.den || '')) ? 'automaticky po přihlášení' : /vynuc/.test(o.zdroj) ? 'ručně' : 'sama v noci';
  return 'Poslední záloha databáze: ' + kdy + ' (' + zdroj + ', '
    + onlinePocetText(o.pocetZakazek) + ', ' + onlineSklon(o.pocetUctu, 'účet', 'účty', 'účtů') + ') · '
    + 'v přehledu ' + onlineSklon(ONLINE_STAV.otisky.length, 'poslední', 'poslední', 'posledních') + '.' + (pokus ? ' ' + pokus : '');
}

/* VYNUCENÁ ZÁLOHA (4. 8. 2026). Do té doby otisk uměla jen plánovaná funkce
 * bez cesty – nešel vyvolat ani ověřit, odtud „vynucené zálohování
 * nefunguje". Teď je to jeden POST; složka u toho nemusí být vůbec. */
function onlineZalohaTed() {
  if (!jeAdminOnline()) { onlineZprava('Zálohu smí pořídit jen administrátor.', 'varovani'); render(); return Promise.resolve(false); }
  /* #529: jedno kliknutí = jedna záloha — druhé volání během běhu se připojí k prvnímu */
  if (ONLINE_STAV.zalohaTedBezi) return ONLINE_STAV.zalohaTedBezi;
  ONLINE_STAV.pracuje = true; render();
  const p = onlineOtiskDopor(onlineApi('/api/zaloha_vynuceno', { duvod: 'rucne' }),
    (p) => { onlineZprava('Zálohuji databázi po částech… zpracováno ' + p.hotovo + ' z ' + p.celkem + ' záznamů.'); render(); }).then(o => {
    onlineZprava('Záloha databáze pořízena (' + o.den + ', ' + onlinePocetText(o.pocetZakazek)
      + ', ' + onlineSklon(o.pocetUctu, 'účet', 'účty', 'účtů') + '). Leží na serveru; na Disk Google ji odlije tlačítko vedle.');
    return onlineOtiskyNacti();
  }).catch(e => {
    const info = onlineZalohaLimitText(e);
    onlineZprava(info || ('Zálohu se nepodařilo pořídit: ' + e.message), info ? '' : 'varovani');
    return onlineOtiskyNacti().then(() => false); })
    .then(v => { ONLINE_STAV.pracuje = false; ONLINE_STAV.zalohaTedBezi = null; render(); return v; });
  ONLINE_STAV.zalohaTedBezi = p;
  return p;
}

/* LIMIT RUČNÍ ZÁLOHY NENÍ PORUCHA (#529, nález J. V. 27. 10. 2026). Když
 * server odmítne kvůli 10minutovému odstupu (429 limitZalohy) a záloha,
 * kvůli které to nejde, je hotová (nebo se právě pořizuje), dostane správce
 * informaci (šedě), ne „Zálohu se nepodařilo pořídit". Jinak (denní strop,
 * starší server bez `posledni`) '' a platí varování. */
function onlineZalohaLimitText(e) {
  const d = e && e.stav === 429 && e.data;
  if (!d || d.kod !== 'limitZalohy' || !d.posledni || !d.dalsi) return '';
  const t = Date.parse(d.posledni), dalsi = Date.parse(d.dalsi);
  if (!isFinite(t) || !isFinite(dalsi) || dalsi - t > 10 * 60 * 1000 + 1000) return '';
  const hm = (x) => new Date(x).toLocaleTimeString('cs-CZ', { hour: 'numeric', minute: '2-digit' });
  return (d.posledniHotova ? 'Poslední záloha z ' + hm(t) + ' je hotová.' : 'Záloha z ' + hm(t) + ' se právě pořizuje.')
    + ' Další ruční záloha půjde v ' + hm(dalsi) + '.';
}

/* SAMOČINNÁ ZÁLOHA po přihlášení administrátora.
 *
 * Co bylo špatně do 4. 8. 2026: první řádek zněl „není-li připojená složka,
 * nedělej nic". Složka se ale mezitím stala věcí administrátora a běžně
 * připojená není – automatická záloha tedy nikdy neproběhla a případná
 * chyba se navíc ztratila v `.catch(() => false)`. Rozhodovalo se to podle
 * NÁSTROJE (složka), ne podle toho, co je potřeba (aby dnešní otisk byl).
 *
 * Nové pořadí: 1) zjisti, jestli dnešní otisk na serveru je; 2) když není,
 * pořiď ho (server, žádná složka); 3) je-li navíc připojená složka, odlij
 * do ní kopii pro Disk Google. Krok 3 je bonus – když selže, otisk na
 * serveru už existuje a hlásí se to jen tiše jako varování. */
function onlineZalohaAuto(hesloPrihlaseni) {
  if (!jeAdminOnline()) return Promise.resolve(false);
  const dnes = new Date().toISOString().slice(0, 10);
  let chybaZalohy = '';
  return onlineOtiskyNacti().then((nacteno) => {
    /* #529: přehled záloh se nenačetl → nevíme, jestli dnešní záloha je;
     * automatika radši nic nepořizuje (hláška o načtení už svítí). */
    if (nacteno === false) return false;
    /* Od 19. 10. 2026 (#151 N1) má vynucený otisk vlastní klíč s časem
     * (`<den>T<hhmmss>-rucne|-auto`); dnešní je tedy noční i vynucený,
     * jen otisk před obnovou ne — ten stav databáze nezálohuje. */
    const mameDnesni = (ONLINE_STAV.otisky || []).some(o => String(o.den || '').slice(0, 10) === dnes
      && !/pred-obnovou/.test(o.den));
    if (mameDnesni) return false;
    /* #522: rozpracovaný dnešní vynucený otisk (zavřená karta, limit
     * požadavku) se dopořídí, nový se nezakládá (limit by ho stejně odmítl). */
    const roz = (ONLINE_STAV.rozpracovane || []).find(r => r && r.zdroj === 'vynuceno' && String(r.den || '').slice(0, 10) === dnes);
    const prvni = roz ? onlineApi('/api/zaloha_vynuceno', { akce: 'pokracovat', klic: roz.den })
      : onlineApi('/api/zaloha_vynuceno', { duvod: 'auto' });
    return onlineOtiskDopor(prvni, null)
      .then(o => onlineOtiskyNacti().then(() => {
        onlineZprava('Dnešní záloha databáze se pořídila sama (' + o.den + ', '
          + onlinePocetText(o.pocetZakazek) + ').');
        return true;
      }))
      .catch(e => {
        /* K3-N4: limit vynucených otisků (429) není porucha — dnešní záloha
         * vznikla před chvílí jinde (jiná karta, jiný správce); mlčí se. */
        if (e && e.stav === 429) return false;
        /* #522: hláška o selhání se nesmí ztratit pod varováním hlídky níž. */
        chybaZalohy = 'Dnešní zálohu databáze se nepodařilo pořídit: ' + e.message;
        onlineZprava(chybaZalohy, 'varovani'); return false;
      });
  }).then(v => onlineZalohaDoSlozkyAuto().then(() => {
    /* Hlídka noční zálohy (#152). Dopořízený dnešní otisk je „vynucený",
     * noční otisky nepřepíše ani nezakryje — hlídka se proto smí ptát až
     * teď. Hláška jde přes onlineZprava AŽ NAKONEC, aby ji nepřepsala
     * zpráva o dnešní záloze; administrátor ji uvidí hned po přihlášení,
     * ne až v Nastavení → Databáze. */
    return onlineKopieDiskAuto(hesloPrihlaseni).catch(() => false).then(() => {
      const hl = (typeof uloZalohaHlidka === 'function') ? uloZalohaHlidka(ONLINE_STAV.otisky, Date.now()) : null;
      /* Hlídka kopie na Disku (#151 N6; #554: starší než 3 dny) → varování. */
      const kd = (typeof uloKopieDiskStav === 'function') ? uloKopieDiskStav(ONLINE_STAV.kopieDisk, Date.now(), ONLINE_STAV.prostrediZalohy, ONLINE_STAV.otisky) : null;
      /* Pojistka retence (K3-N13): pokles dat v noční záloze. */
      const rv = (typeof uloRetenceVarovani === 'function') ? uloRetenceVarovani(ONLINE_STAV.retenceVarovani, Date.now()) : null;
      /* #571 DZ: důvod, proč se denní kopie na Disk nepořídila, se nesmí
       * ztratit pod dalšími varováními (dřív ho souhrnná hláška přepsala). */
      const ceka = ONLINE_STAV.kopieDiskCeka ? ONLINE_STAV.kopieDiskCeka.text : '';
      const varovani = [chybaZalohy, ceka, rv ? rv.text : '', hl && hl.stara ? hl.text : '', kd && kd.stara && !ceka ? kd.text : ''].filter(Boolean);
      if (varovani.length) onlineZprava(varovani.join(' '), 'varovani');
      if (typeof onlineCenikCekaPredrad === 'function') onlineCenikCekaPredrad();   // #883: čekání na platný ceník má přednost
      render(); return v;
    });
  }));
}

/* DOPOŘÍZENÍ OTISKU PO KROCÍCH (#522 Z1). Server udělá v jednom požadavku
 * jen tolik, kolik stihne do limitu funkce, a vrátí `hotovo: false`
 * s postupem; prohlížeč posílá { akce: 'pokracovat' }, dokud není hotovo.
 * Odpověď bez `hotovo` (starší server) se bere jako hotová. Strop počtu
 * kroků brání nekonečné smyčce, kdyby server přestal postupovat. */
const ONLINE_OTISK_KROKU_MAX = 400;
async function onlineOtiskDopor(prvni, prubeh) {
  let o = await prvni, kroku = 1;
  while (o && o.hotovo === false) {
    if (++kroku > ONLINE_OTISK_KROKU_MAX) throw new Error('záloha se nedokončila ani po ' + ONLINE_OTISK_KROKU_MAX
      + ' krocích (zpracováno ' + ((o.postup && o.postup.hotovo) || 0) + ' z ' + ((o.postup && o.postup.celkem) || 0) + ' záznamů)');
    if (prubeh && o.postup) prubeh(o.postup);
    /* běží-li krok jinde (druhá karta), chvíli počkat */
    if (o.bezi) await new Promise(r => setTimeout(r, 3000));
    o = await onlineApi('/api/zaloha_vynuceno', { akce: 'pokracovat', klic: o.den });
  }
  return o;
}

/* ---------- KOPIE ZÁLOH NA DISK GOOGLE (#151 N6, 19. 10. 2026) ----------
 *
 * Rozhodnutí J. V.: kopie posledního nočního otisku mimo
 * Netlify, do složky „_Zaloha Netlify DB" na Disku Google (sourozenec
 * složky _DB). Netlify na Disk nedosáhne, takže kopii píše prohlížeč
 * správce přes File System Access — stejně jako dřív odlévání do _DB, jen
 * s VLASTNÍ složkou: složka _DB je od #150 vypnutá (ULO_SLOZKA_POVOLENA)
 * a k sourozenci se z jejího odkazu dostat nejde. Složka se vybírá jednou
 * tlačítkem a pamatuje se v IndexedDB (klíč „zalohaDisk"); prohlížeč se
 * na právo zápisu může po restartu znovu zeptat — zeptat se smí jen po
 * kliknutí, proto automatika po přihlášení bez uděleného práva mlčí a
 * zbude hlídka (3 dny, #554). Od #554 (J. V. 3. 11. 2026) každý den — jakmile
 * je v Netlify noční otisk novější, než jaký nese poslední kopie
 * (uloKopieDiskStav); dřív jednou týdně.
 *
 * Obsah (J. V.): BEZ otisků hesel a BEZ podpisů — server ho vydá očištěný
 * (GET /api/zaloha?zdroj=nocni). Soubor
 * `otisk_<prostředí>_RRRR-MM-DD_HHMM.json.gz` (#552: prostředí main | test |
 * jiny ze serveru, den nočního otisku, čas jeho pořízení v Europe/Prague)
 * + `posledni_kopie_<prostředí>.json` (datum, velikost, SHA-256, prostředí);
 * stejný záznam si poznamená server, aby hlídka fungovala všude. Ostrý
 * i testovací web píšou do téže složky — jméno s prostředím je odliší.
 * Kopie je komprimovaná (gzip, umí ho načíst obnova ze souboru) —
 * a po každé ÚSPĚŠNÉ kopii se staré kopie ve složce uklidí podle pravidla
 * src/retence_zaloh.js (7 dní, týdenní 8 týdnů, měsíční 6 měsíců), viz
 * kopieDiskUklid. */
/* ZÁLOHA PO STRÁNKÁCH (#522 Z1). Server vydá nejvýš ~4 MB na odpověď;
 * stránky se skládají uloZalohaSloz (src/uloziste.js) do tvaru dřívější
 * celé zálohy. U kopie na Disk drží první odpověď klíč otisku a další
 * stránky ho posílají, aby se nepřeskočilo na jiný otisk. Vrací
 * { ok, zaloha, puvod, otisk } jako dřív jedna odpověď. */
const ONLINE_ZALOHA_STRAN_MAX = 2000;
async function onlineZalohaStrankami(adresa, prubeh) {
  const zaloha = {};
  let po = '', otisk = null, puvod, prostredi = null, porizena = '', n = 0;
  do {
    if (++n > ONLINE_ZALOHA_STRAN_MAX) throw new Error('záloha má víc než ' + ONLINE_ZALOHA_STRAN_MAX + ' stránek');
    if (prubeh) prubeh(n);
    const o = await onlineApi(adresa + (adresa.includes('?') ? '&' : '?') + 'strana=1'
      + (otisk ? '&otisk=' + encodeURIComponent(otisk) : '') + (po ? '&po=' + encodeURIComponent(po) : ''));
    if (!o || !o.ok || !o.zaloha) throw new Error((o && o.chyba) || 'server zálohu nevydal');
    if (n === 1) { otisk = o.otisk || null; puvod = o.puvod; prostredi = o.prostredi || null; porizena = o.porizena || ''; }   // #552
    uloZalohaSloz(zaloha, o.zaloha);
    po = o.dalsi || '';
  } while (po);
  return { ok: true, zaloha, puvod, otisk, prostredi, porizena };
}

/* K70-N3 (30. 11. 2026): časové limity kroků tlačítka „Zkopírovat zálohu na
 * Disk teď" (ms). Krok, který neodpoví (prohlížeč dotaz neukáže, Disk Google
 * se zasekne, síť visí), nesmí nechat ONLINE_STAV.pracuje = true — tlačítka
 * záloh by zůstala šedá. Interaktivní kroky (právo, výběr složky) mají limit
 * velkorysý, aby nepřerušily člověka, který zrovna vybírá. */
const KOPIE_DISK = { slozka: null, nacteno: false, pravoPredem: null, bezi: null,
  limitMs: { slozka: 15000, sonda: 30000, pravo: 180000, vyber: 300000, kopie: 900000 } };
const KOPIE_DISK_IDB_KLIC = 'zalohaDisk';

function kopieDiskIdb(hodnota) {
  if (typeof uloDb !== 'function') return Promise.resolve(null);
  return uloDb().then(db => new Promise((res, rej) => {
    const zapis = hodnota !== undefined;
    const t = db.transaction(ULO_DB_STORE, zapis ? 'readwrite' : 'readonly');
    const st = t.objectStore(ULO_DB_STORE);
    const q = zapis ? st.put(hodnota, KOPIE_DISK_IDB_KLIC) : st.get(KOPIE_DISK_IDB_KLIC);
    if (zapis) { t.oncomplete = () => res(true); t.onerror = () => rej(t.error); }
    else { q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error); }
  }));
}

function kopieDiskSlozka() {
  if (KOPIE_DISK.slozka || KOPIE_DISK.nacteno) return Promise.resolve(KOPIE_DISK.slozka);
  return kopieDiskIdb().catch(() => null).then(h => {
    KOPIE_DISK.nacteno = true;
    if (h && !KOPIE_DISK.slozka) KOPIE_DISK.slozka = h;
    return KOPIE_DISK.slozka;
  });
}

/* #574 DZ2 (hlášení J. V. 6. 11. 2026): zapamatovaná složka, která na tom
 * místě v počítači už není (složka nebo nadřazená přesunutá či přejmenovaná,
 * Disk Google připojený jinak nebo neběží). Na zastaralém handlu projde
 * h.name i queryPermission; selže až práce se složkou — DOMException
 * NotFoundError „A requested file or directory could not be found…". Do
 * v5.11.3 se to ukázalo až po hesle a stažení zálohy, handle se nezapomněl
 * a tlačítko nikdy znovu nenabídlo výběr složky.
 * Sonda: první položka z h.values(). Ověřeno v Chromiu: na živé složce
 * projde (i prázdné), na zmizelé hodí NotFoundError. getFileHandle bez
 * create to nerozliší — NotFoundError hází i živá složka bez souboru.
 * Nic se nezapisuje. Vrací 'ok' | 'nenalezena' | 'pravo' (bez práva čtení
 * se nedá říct; rozhodne se po žádosti o právo). Jiná chyba = 'ok' (ukáže
 * se až při kopii, jako dřív). */
const KOPIE_DISK_NENALEZENA_CHYBY = ['NotFoundError', 'InvalidStateError', 'NotReadableError'];
function kopieDiskNenalezena(e) {
  return !!e && KOPIE_DISK_NENALEZENA_CHYBY.indexOf(String(e.name || '')) >= 0;
}
async function kopieDiskSonda(h) {
  if (!h || typeof h.values !== 'function') return 'ok';
  try {
    const it = h.values();
    await it.next();
    if (typeof it.return === 'function') { try { await it.return(); } catch (e) { /* jen úklid */ } }
    return 'ok';
  } catch (e) {
    if (kopieDiskNenalezena(e)) return 'nenalezena';
    if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) return 'pravo';
    return 'ok';
  }
}
function kopieDiskZapomen() {
  KOPIE_DISK.slozka = null;
  kopieDiskIdb(null).catch(() => false);
}
function kopieDiskNenalezenaText(jmeno) {
  return 'Složka „' + String(jmeno || ULO_KOPIE_DISK_SLOZKA) + '" na tomto počítači už není (přesunutá nebo přejmenovaná,'
    + ' případně Disk Google na počítači neběží). Klikněte znovu na „Zkopírovat zálohu na Disk teď" a vyberte složku „'
    + ULO_KOPIE_DISK_SLOZKA + '" na Disku Google.';
}
/* Chyba práce se složkou → u nenalezené složky ji zapomene a vrátí českou
 * chybu (e.nenalezena), jinak chybu beze změny. */
function kopieDiskChybaSlozky(e, h) {
  if (!kopieDiskNenalezena(e)) return e;
  kopieDiskZapomen();
  const x = new Error(kopieDiskNenalezenaText(h && h.name));
  x.nenalezena = true;
  return x;
}

async function kopieDiskSha256(data) {
  if (typeof crypto === 'undefined' || !crypto.subtle) return '';
  const b = await crypto.subtle.digest('SHA-256', typeof data === 'string' ? new TextEncoder().encode(data) : data);
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

async function kopieDiskZapisSoubor(h, jmeno, data) {
  const fh = await h.getFileHandle(jmeno, { create: true });
  const w = await fh.createWritable();
  await w.write(data); await w.close();
  const f = await fh.getFile();
  return f.size;
}

/* KOMPRESE KOPIE (#523 Z2). Měření (nastroje/mereni_komprese_otisku.mjs):
 * gzip zmenší kopii blízkou engscalc o 32–41 % (text zakázek o ~99 %,
 * base64 příloh o ~25 %). Prohlížeč bez CompressionStream zapíše kopii
 * jako dřív nekomprimovanou (.json). Vrací { data: Uint8Array, gzip }. */
async function kopieDiskData(text) {
  const surova = new TextEncoder().encode(text);
  if (typeof CompressionStream !== 'function' || typeof Blob !== 'function' || typeof Response !== 'function')
    return { data: surova, gzip: false, velikostDatB: surova.length };
  const gz = await new Response(new Blob([surova]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  return { data: new Uint8Array(gz), gzip: true, velikostDatB: surova.length };
}

/* Nekomprimovaná velikost kopie na Disku (#523): u .json velikost souboru,
 * u .json.gz se soubor rozbalí proudem a jen se sečtou bajty (do paměti se
 * nebere celý). Pojistka porovnává DATA, ne soubory — gzip a JSON by se
 * jinak srovnávaly nesrovnatelně. */
async function kopieDiskDatB(h, jmeno) {
  const f = await (await h.getFileHandle(jmeno)).getFile();
  if (!/\.gz$/.test(jmeno)) return f.size;
  if (typeof DecompressionStream !== 'function') throw new Error('prohlížeč neumí rozbalit ' + jmeno);
  const cteni = f.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  let n = 0;
  for (;;) { const { done, value } = await cteni.read(); if (done) break; n += value.length; }
  return n;
}

/* ÚKLID STARÝCH KOPIÍ NA DISKU (#523 Z2, rozhodnutí J. V. 26. 10. 2026).
 * Volá se JEN po úspěšné kopii, kterou server přijal. Pojistky:
 *   - jen ve složce „_Zaloha Netlify DB" (jméno se ověří znovu);
 *   - nejdřív se znovu přečte právě zapsaný soubor a musí sedět velikost
 *     i SHA-256 — neúplná nebo neověřitelná kopie = nic se nemaže;
 *   - maže se jen soubor přesně tvaru otisk_<prostředí>_RRRR-MM-DD_HHMM.json(.gz)
 *     VLASTNÍHO prostředí (#552) podle retenceZalohDiskVyber
 *     (src/retence_zaloh.js); nikdy právě zapsaná kopie, nikdy nejnovější
 *     kopie vlastního prostředí, nikdy kopie druhého webu, nikdy starý tvar
 *     otisk_RRRR-MM-DD.json(.gz) bez prostředí, nikdy nic jiného (podsložky,
 *     posledni_kopie…, „otisk_… (1).json").
 * Disk Google smazané soubory drží 30 dní v koši. Vrací { smazano, chyby }
 * nebo { smazano: [], duvod } — chyba úklidu kopii nezpochybní. */
const KOPIE_DISK_HODINY_TOLERANCE_MS = 86400000;
async function kopieDiskUklid(h, kopie, ted) {
  const nic = (duvod) => ({ smazano: [], chyby: [], duvod });
  if (String(h && h.name || '') !== ULO_KOPIE_DISK_SLOZKA) return nic('složka se nejmenuje „' + ULO_KOPIE_DISK_SLOZKA + '"');
  if (!kopie || !/^[0-9a-f]{64}$/.test(String(kopie.sha256 || '')) || !(kopie.velikostB > 0))
    return nic('kopii nejde ověřit (chybí SHA-256 nebo velikost)');
  if (typeof h.values !== 'function' || typeof h.removeEntry !== 'function') return nic('prohlížeč neumí procházet složku');
  const f = await (await h.getFileHandle(kopie.soubor)).getFile();
  if (f.size !== kopie.velikostB) return nic('zapsaný soubor má ' + f.size + ' B místo ' + kopie.velikostB + ' B');
  if ((await kopieDiskSha256(new Uint8Array(await f.arrayBuffer()))) !== kopie.sha256) return nic('kontrolní součet zapsaného souboru nesedí');
  const jmena = [];
  for await (const e of h.values()) if (e && e.kind === 'file') jmena.push(String(e.name));
  /* POJISTKA PROTI ÚBYTKU (#523, pokyn J. V. 26. 10. 2026): nepotvrzené
   * varování (z noci nebo z Disku) zastaví i úklid Disku; nová kopie s daty
   * pod 90 % předchozí kopie se ohlásí serveru a nic se nesmaže. Varování
   * potvrzené pro tentýž den mazání pustí. */
  const v = ONLINE_STAV.retenceVarovani;
  /* #552: jen kopie VLASTNÍHO prostředí v novém tvaru — test proti ostrému
   * by hlásil nesmyslný úbytek, starý tvar nejde přiřadit žádnému webu. */
  const r = retenceZalohDiskRozeber(kopie.soubor);
  const prostredi = r && !r.stary ? r.prostredi : null;
  if (!prostredi) return nic('jméno kopie nenese prostředí');
  const den = String(kopie.otisk || r.den);
  if (v !== null && v !== undefined && (typeof v !== 'object' || Array.isArray(v)))
    return nic('záznam varování pojistky je poškozený — mazání stojí, dokud ho hlavní správce nepotvrdí');   // #529
  if (v && !v.potvrzeno) return nic('nepotvrzený úbytek dat (' + String(v.text || v.den || '') + ') — mazání stojí, dokud ho nepotvrdíte');
  /* K40-X4 (B205): srovnává se jen s kopií se dnem MENŠÍM než den nové kopie;
   * jména s budoucím dnem jsou podezřelá — ohlásí se a nemažou. */
  const vyber = retenceZalohDiskPredchozi(jmena, kopie.soubor, den, prostredi);
  /* Revize K40a D2: neplatný den kopie = pojistku nejde provést → nemazat. */
  if (vyber.neplatnyDen) return nic('den kopie nejde určit (' + den + ') — pojistku úbytku nejde provést, staré kopie se nemažou');
  const predchozi = vyber.predchozi;
  const podezrela = vyber.budouci;
  const sPodezrelymi = (o) => (podezrela.length ? Object.assign(o, { podezrela }) : o);
  if (predchozi && kopie.velikostDatB > 0) {
    const predB = await kopieDiskDatB(h, predchozi);
    const co = retenceZalohPokles({ velikostB: predB }, { velikostB: kopie.velikostDatB });
    if (co && !(v && v.potvrzeno && v.den === den)) {
      const o = await onlineApi('/api/zaloha_vynuceno', { akce: 'retence-varovani-disk',
        disk: { den, predSoubor: predchozi, novySoubor: kopie.soubor, predVelikostB: predB, novaVelikostB: kopie.velikostDatB } });
      ONLINE_STAV.retenceVarovani = (o && o.retenceVarovani) || ONLINE_STAV.retenceVarovani;
      return sPodezrelymi(nic('nová kopie má proti ' + predchozi + ' méně dat (' + co.join(', ') + ') — nic se nesmazalo, úbytek potvrďte v Nastavení → Databáze a zálohy'));
    }
  }
  /* DNEŠEK ZE SERVERU (O-K9 #527, nález K9-S6). Do O-K9 bral úklid dnešek
   * z hodin počítače správce — hodiny o rok napřed smazaly 31 z 33 kopií.
   * `ted` = čas serveru z přijatého záznamu kopie; bez něj, nebo když se
   * hodiny počítače od serveru liší o víc než KOPIE_DISK_HODINY_TOLERANCE_MS,
   * se nesmaže nic. */
  const tedServer = +ted;
  if (!Number.isFinite(tedServer) || tedServer <= 0) return sPodezrelymi(nic('chybí čas serveru — staré kopie se tentokrát nemažou'));
  if (Math.abs(Date.now() - tedServer) > KOPIE_DISK_HODINY_TOLERANCE_MS)
    return sPodezrelymi(nic('hodiny tohoto počítače se liší od serveru o víc než den — staré kopie se nemažou, zkontrolujte datum a čas v počítači'));
  const dnes = new Date(tedServer).toISOString().slice(0, 10);
  const smazano = [], chyby = [];
  for (const j of retenceZalohDiskVyber(jmena, dnes, [kopie.soubor].concat(podezrela), prostredi)) {
    try { await h.removeEntry(j); smazano.push(j); }
    catch (e) { chyby.push(j + ': ' + (e && e.message || e)); }
  }
  return sPodezrelymi({ smazano, chyby });
}

/* Vlastní kopie do složky `h` (právo zápisu už musí být udělené).
 *
 * K3-N1 (rozhodnutí J. V. 20. 10. 2026): záznam kopie odemyká na serveru
 * mazání starých záloh, proto ho server přijme jen s heslem správce a jen ze
 * složky „_Zaloha Netlify DB". Složka se kontroluje DŘÍV, než se cokoli
 * zapíše (jinak by na Disku ležela kopie, o které server neví), a heslo se
 * ptá dřív, než se stahuje záloha — zrušený dialog nic nezapíše.
 * `heslo` = už zadané heslo (tlačítko), jinak se zeptá. */
async function kopieDiskProved(h, heslo) {
  if (String(h && h.name || '') !== ULO_KOPIE_DISK_SLOZKA) {
    KOPIE_DISK.slozka = null;                 // příště se vybere znovu
    kopieDiskIdb(null).catch(() => false);
    throw new Error('vybraná složka „' + String(h && h.name || '') + '" se nejmenuje „' + ULO_KOPIE_DISK_SLOZKA
      + '" — kopie se počítá jen v ní. Klikněte znovu na „Zkopírovat zálohu na Disk teď" a vyberte složku „'
      + ULO_KOPIE_DISK_SLOZKA + '" na Disku Google');
  }
  const hesloSpravce = heslo || await dotazHeslo('Kopie zálohy na Disk odemyká na serveru mazání starých záloh. '
    + 'Potvrďte ji svým heslem (tím, kterým se přihlašujete do aplikace).', { nadpis: 'Potvrzení heslem správce' });
  if (!hesloSpravce) throw new Error('bez vašeho hesla se kopie nepořídila');
  const o = await onlineZalohaStrankami('/api/zaloha?zdroj=nocni', null);
  if (!o || !o.ok || !o.zaloha) throw new Error((o && o.chyba) || 'server zálohu nevydal');
  /* #552: prostředí hlásí server; bez něj (starší server) se nezapíše nic —
   * jméno bez prostředí by se přepisovalo s druhým webem. */
  const prostredi = uloKopieDiskProstredi(o.prostredi);
  if (!prostredi) throw new Error('server nehlásí prostředí zálohy (main / test) — obnovte stránku a zkuste to znovu');
  const { data, gzip, velikostDatB } = await kopieDiskData(JSON.stringify(o.zaloha));
  const jmeno = uloKopieDiskJmeno(o.otisk, gzip, prostredi, o.porizena || (o.zaloha && o.zaloha.porizena) || Date.now());
  const ocekavano = data.length;
  const sha256 = await kopieDiskSha256(data);
  /* #574: složka zmizela mezi sondou a zápisem → zapomenout + česká hláška */
  let velikostB;
  try { velikostB = await kopieDiskZapisSoubor(h, jmeno, data); } catch (e) { throw kopieDiskChybaSlozky(e, h); }
  /* Kontrola zápisu: soubor na Disku musí mít celou délku, jinak se kopie
   * nezapočítá (hlídka by jinak mlčela nad useknutým souborem). */
  if (velikostB !== ocekavano) throw new Error('soubor ' + jmeno + ' se nezapsal celý (' + velikostB + ' z ' + ocekavano + ' B)');
  const kopie = { soubor: jmeno, velikostB, sha256, otisk: o.otisk || null, puvod: o.puvod, slozka: String(h.name || ''), prostredi };
  /* K4-N15 (O9): posledni_kopie.json až PO přijetí záznamu serverem — při
   * špatném hesle dřív tvrdil kopii, o které server neví. Samotný soubor
   * zálohy na Disku zůstane (je to platná záloha), jen se nezapočítá. */
  const z = await onlineApi('/api/zaloha_vynuceno', { akce: 'kopie-disk', kopie, hesloSpravce });
  ONLINE_STAV.kopieDisk = (z && z.kopieDisk) || ONLINE_STAV.kopieDisk;
  if (z && z.retenceVarovani !== undefined) ONLINE_STAV.retenceVarovani = z.retenceVarovani;   // #523: čerstvá pojistka
  try {
    await kopieDiskZapisSoubor(h, uloKopieDiskPosledniJmeno(prostredi),
      JSON.stringify(Object.assign({ kdy: (z && z.kopieDisk && z.kopieDisk.kdy) || new Date().toISOString() }, kopie), null, 1));
  } catch (e) { throw kopieDiskChybaSlozky(e, h); }
  /* #523 Z2: úklid starých kopií — jen když server kopii přijal. */
  let uklid;
  if (!z || !z.ok) uklid = { smazano: [], chyby: [], duvod: 'server kopii nepotvrdil' };
  else { try { uklid = await kopieDiskUklid(h, Object.assign({ velikostDatB }, kopie), Date.parse((z.kopieDisk && z.kopieDisk.kdy) || '')); }   // K9-S6: čas serveru
    catch (e) { uklid = { smazano: [], chyby: [String(e && e.message || e)] }; } }
  return Object.assign({}, kopie, { uklid });
}

/* Věta o úklidu do hlášky po kopii (#523). */
function kopieDiskUklidText(u) {
  if (!u) return '';
  /* K40-X4 (B205): jména kopií s budoucím datem — podezřelá, nemažou se. */
  const pod = (u.podezrela && u.podezrela.length) ? ' Podezřelé kopie s budoucím datem (nesmazány, nesrovnávají se — zkontrolujte '
    + 'a případně smažte ručně): ' + u.podezrela.join(', ') + '.' : '';
  if (u.duvod) return ' Staré kopie na Disku se nemazaly: ' + u.duvod + '.' + pod;
  const n = u.smazano.length;
  return (n ? ' Na Disku smazáno ' + n + ' ' + (n === 1 ? 'starší kopie' : (n < 5 ? 'starší kopie' : 'starších kopií'))
      + ' podle pravidla (7 dní, týdenní 8 týdnů, měsíční 6 měsíců): ' + u.smazano.join(', ') + '.'
    : ' Starší kopie na Disku: nic ke smazání.')
    + (u.chyby.length ? ' Nepodařilo se smazat: ' + u.chyby.join('; ') + '.' : '') + pod;
}

function kopieDiskVelikost(b) {
  return b >= 1048576 ? (b / 1048576).toLocaleString('cs-CZ', { maximumFractionDigits: 1 }) + ' MB'
    : Math.max(1, Math.round(b / 1024)) + ' kB';
}

/* Tlačítko „Zkopírovat zálohu na Disk teď" — první běh i kdykoli potom.
 * Ke kliknutí smí prohlížeč ukázat výběr složky i dotaz na právo zápisu. */
async function onlineKopieDiskTed() {
  if (!jeAdminOnline()) { onlineZprava('Kopii zálohy na Disk smí pořídit jen administrátor.', 'varovani'); render(); return false; }
  /* MD2 (#836 N1): opuštěná kopie (limit 15 min) ještě píše → druhý klik odmítnout. */
  if (KOPIE_DISK.bezi) { kopieDiskTedVysledek(KOPIE_DISK_BEZI_TEXT, 'varovani'); render(); return false; }
  ONLINE_STAV.pracuje = true;
  try {
    render();
    let h = await kopieDiskLimit(kopieDiskSlozka(), 'slozka', 'zapamatovanou složku se nepodařilo načíst z prohlížeče do 15 s');
    /* #574 DZ2: zapamatovaná složka, která v počítači už není, se pozná
     * DŘÍV, než se ptá na heslo a stahuje záloha — zapomene se a v témže
     * kliknutí se nabídne výběr složky (aktivace kliknutím ještě platí). */
    let zmizela = '', pravoOk = null;
    if (h) {
      let sonda = await kopieDiskLimit(kopieDiskSonda(h), 'sonda', KOPIE_DISK_SONDA_KROK);
      if (sonda === 'pravo') { pravoOk = await kopieDiskLimit(uloPravo(h, false), 'pravo', KOPIE_DISK_PRAVO_KROK);
        if (pravoOk) sonda = await kopieDiskLimit(kopieDiskSonda(h), 'sonda', KOPIE_DISK_SONDA_KROK); }
      if (sonda === 'nenalezena') { zmizela = String(h.name || ULO_KOPIE_DISK_SLOZKA); kopieDiskZapomen(); h = null; pravoOk = null; }
    }
    if (!h) {
      if (typeof window === 'undefined' || typeof window.showDirectoryPicker !== 'function')
        throw new Error('tenhle prohlížeč neumí zapisovat do složky — použijte Chrome nebo Edge na počítači s Diskem Google');
      try { h = await kopieDiskLimit(window.showDirectoryPicker({ id: 'kng-zaloha-disk', mode: 'readwrite' }), 'vyber',
        'výběr složky se nedokončil do 5 min'); }
      catch (e) {
        if (e && e.limit) throw e;
        if (zmizela) {   // #574: nikdy jen anglická systémová hláška
          return kopieDiskTedSelhani(kopieDiskNenalezenaText(zmizela) + (e && e.name === 'AbortError' ? ' (Výběr složky byl zrušen.)' : ''));
        }
        if (e && e.name === 'AbortError') return kopieDiskTedSelhani('Kopie na Disk se nepořídila — složka nebyla vybrána. Klikněte znovu'
          + ' na „Zkopírovat zálohu na Disk teď" a vyberte složku „' + ULO_KOPIE_DISK_SLOZKA + '" na Disku Google.');
        throw e;
      }
      KOPIE_DISK.slozka = h;
      kopieDiskIdb(h).catch(() => false);      // zapamatování je pohodlí, ne podmínka
    }
    if (!(pravoOk !== null ? pravoOk : await kopieDiskLimit(uloPravo(h, false), 'pravo', KOPIE_DISK_PRAVO_KROK))) {
      /* #571 DZ: zapamatovanou složku zapomenout — příští klik nabídne výběr
       * složky znovu (jinak by se tlačítko točilo na zamítnutém právu). */
      KOPIE_DISK.slozka = null; kopieDiskIdb(null).catch(() => false);
      throw new Error('prohlížeč nepovolil zápis do složky „' + h.name + '" — klikněte znovu na „Zkopírovat zálohu na Disk teď",'
        + ' vyberte složku „' + ULO_KOPIE_DISK_SLOZKA + '" na Disku Google a zápis povolte (nejlépe „Povolit při každé návštěvě")');
    }
    /* Revize FABLE 2 N2: během výběru složky / dotazu na právo mohla začít jiná
     * kopie (po přihlášení) — znovu ověřit těsně před zápisem. */
    if (KOPIE_DISK.bezi) { kopieDiskTedVysledek(KOPIE_DISK_BEZI_TEXT, 'varovani'); return false; }
    const k = await kopieDiskLimit(kopieDiskBezi(kopieDiskProved(h)), 'kopie', 'stažení a zápis zálohy na Disk se nedokončily do 15 min');
    ONLINE_STAV.kopieDiskCeka = null;
    kopieDiskTedVysledek('Záloha zkopírována na Disk: ' + h.name + '/' + k.soubor + ' (' + kopieDiskVelikost(k.velikostB) + ', '
      + (k.puvod === 'nocni-otisk' ? 'noční otisk ' + k.otisk : 'aktuální stav — noční otisk za posledních 7 dní chybí') + ').'
      + kopieDiskUklidText(k.uklid), '');
    return true;
  } catch (e) {
    if (e && e.limit) return kopieDiskTedSelhani(e.message);   // K70-N3: krok visel
    const x = kopieDiskChybaSlozky(e, KOPIE_DISK.slozka);   // #574: i NotFoundError odjinud → zapomenout, česky
    return kopieDiskTedSelhani(x && x.nenalezena ? x.message : 'Kopii zálohy na Disk se nepodařilo pořídit: ' + (x && x.message || x));
  } finally { ONLINE_STAV.pracuje = false; render(); }
}

/* K70-N3 (TESTOVÁNÍ 4, J. V. 30. 11. 2026: klik na „⚠ Zkopírovat zálohu na
 * Disk teď" v liště nahoře a „nic se nestalo"). Výsledek ručního pokusu šel
 * jen do ONLINE_STAV.hlaska, kterou lišta nekreslí — každé selhání bylo
 * neviditelné a žlutý pruh zůstal. Proto:
 *   - mimo otevřenou kartu Nastavení → Databáze se výsledek (chyba i úspěch)
 *     ukáže modálem hlaska() (v kartě Databáze stačí dnešní hláška, bez zdvojení);
 *   - selhání zapíše poslední důvod do ONLINE_STAV.kopieDiskCeka (duvod 'chyba'),
 *     takže ho ukáže bublina tlačítka v liště i karta Databáze. */
function kopieDiskVDatabazi() {
  try {
    return typeof nastOtevreno === 'function' && nastOtevreno()
      && typeof nastPanelAktivni === 'function' && nastPanelAktivni().id === 'databaze';
  } catch (e) { return false; }
}
function kopieDiskTedVysledek(text, typ) {
  onlineZprava(text, typ);
  if (!kopieDiskVDatabazi() && typeof hlaska === 'function')
    hlaska(text, { nadpis: typ === 'varovani' ? 'Kopie zálohy na Disk se nepořídila' : 'Kopie zálohy na Disk' });
}
/* K70-N3: krok, který do limitu neodpoví, skončí chybou „Kopie se
 * nedokončila — …" (e.limit). Bez limitu (KOPIE_DISK.limitMs chybí) beze
 * změny. Opuštěný krok může doběhnout později; výsledek se už nehlásí. */
const KOPIE_DISK_SONDA_KROK = 'složka „_Zaloha Netlify DB" neodpověděla do 30 s (Disk Google se možná synchronizuje nebo neběží)';
const KOPIE_DISK_PRAVO_KROK = 'prohlížeč do 3 min neodpověděl na dotaz o právo zápisu do složky';
function kopieDiskLimit(p, klic, krok) {
  const ms = KOPIE_DISK.limitMs && KOPIE_DISK.limitMs[klic];
  if (!(ms > 0)) return p;
  let t = null;
  const casovac = new Promise((_, odmitni) => {
    t = setTimeout(() => {
      const e = new Error('Kopie se nedokončila — ' + krok + '. Tlačítka záloh jsou znovu volná; klikněte znovu,'
        + ' případně obnovte stránku (F5).');
      e.limit = true;
      odmitni(e);
    }, ms);
  });
  return Promise.race([Promise.resolve(p), casovac]).finally(() => clearTimeout(t));
}
/* MD2 (#836 N1, revize Fable K70-N3): limit kroku slib nezruší — opuštěné
 * „stažení a zápis" (15 min) běží dál a může ještě psát soubor na Disk. Druhá
 * kopie by psala TÝŽ soubor (jméno podle otisku) souběžně. Příznak
 * KOPIE_DISK.bezi drží slib kopie bez ohledu na limit; uvolní se, až slib
 * skončí (splněný i odmítnutý). Platí pro tlačítko i kopii po přihlášení. */
const KOPIE_DISK_BEZI_TEXT = 'Předchozí kopie ještě dobíhá — stažení a zápis zálohy na Disk běží dál i po vypršení limitu'
  + ' a druhá kopie by psala do téhož souboru. Počkejte, až doběhne, a klikněte znovu, nebo obnovte stránku (F5)'
  + ' a zkuste to znovu.';
/* Revize FABLE 2 N1: kopie, která uvízne natrvalo (slib nikdy neskončí),
 * by příznak držela až do F5. Strop = 2× limit kroku kopie (30 min), pak se
 * příznak uvolní i bez konce slibu. Bez limitu (limitMs chybí) bez stropu. */
function kopieDiskBezi(p) {
  KOPIE_DISK.bezi = p;
  const ms = KOPIE_DISK.limitMs && KOPIE_DISK.limitMs.kopie;
  let t = null;
  const konec = () => { if (t) clearTimeout(t); if (KOPIE_DISK.bezi === p) KOPIE_DISK.bezi = null; };
  if (ms > 0) t = setTimeout(konec, 2 * ms);
  p.then(konec, konec);
  return p;
}
function kopieDiskTedSelhani(text) {
  ONLINE_STAV.kopieDiskCeka = { duvod: 'chyba', text: text + (/[.)]$/.test(text) ? '' : '.') };
  kopieDiskTedVysledek(text, 'varovani');
  return false;
}

/* SAMOČINNÁ KOPIE PO PŘIHLÁŠENÍ (#554, J. V. 3. 11. 2026: kopie každý den).
 * Kopíruje se, když v Netlify leží noční otisk novější, než jaký nese
 * poslední kopie tohoto prostředí (uloKopieDiskStav → potreba), složka je
 * v tomhle prohlížeči vybraná a právo zápisu udělené.
 *
 * Heslo (K3-N1: záznam kopie odemyká retenci, server ho chce s heslem
 * správce) se bere z PRÁVĚ PROBĚHLÉHO přihlášení — `hesloPrihlaseni`
 * předává onlinePrihlas jen sem, nikam se neukládá. Dialog s heslem se po
 * přihlášení dál neotevírá (K4-N15). Selhání kopie přihlášení nezastaví.
 *
 * #571 DZ (hlášení J. V. 5. 11. 2026): na ostrém webu se kopie po přihlášení
 * neudělala a nic se neohlásilo. Právo zápisu ke složce prohlížeč po
 * restartu vrací do stavu „prompt" a do v4.11.8 se tu jen TIŠE zjišťovalo
 * (uloPravo(h, true)) → funkce mlčky skončila. Hlídka „starší než 3 dny"
 * mlčela taky (kopie z 2. 11. byla stará 2 dny). Od #571:
 *   - o právo se žádá už při kliknutí na „Přihlásit" (kopieDiskPravoPredem,
 *     ve stejném gestu, před `await` přihlášení) — tady se jen převezme;
 *   - když kopie potřeba je a nejde ji pořídit, NIKDY se nemlčí: hláška
 *     řekne proč (není vybraná složka / prohlížeč nepovolil zápis / chybí
 *     heslo / chyba kopie) a v Nastavení → Databáze i v liště nahoře se
 *     ukáže tlačítko „Zkopírovat zálohu na Disk teď" (ONLINE_STAV.kopieDiskCeka). */
async function onlineKopieDiskAuto(hesloPrihlaseni) {
  const predem = KOPIE_DISK.pravoPredem;
  KOPIE_DISK.pravoPredem = null;
  if (!jeAdminOnline() || typeof uloKopieDiskStav !== 'function') return false;
  if (!uloKopieDiskStav(ONLINE_STAV.kopieDisk, Date.now(), ONLINE_STAV.prostrediZalohy, ONLINE_STAV.otisky).potreba) {
    ONLINE_STAV.kopieDiskCeka = null;
    return false;
  }
  const h = await kopieDiskSlozka();
  if (!h) return kopieDiskCeka('slozka', 'v tomhle prohlížeči není vybraná složka „' + ULO_KOPIE_DISK_SLOZKA
    + '" (prohlížeč si ji pamatuje pro každou adresu webu zvlášť)');
  const pravo = await kopieDiskPravoStav(h, predem);
  /* #574 DZ2: složka, která v počítači už není → zapomenout a říct proč */
  if ((await kopieDiskSonda(h)) === 'nenalezena') {
    kopieDiskZapomen();
    return kopieDiskCeka('nenalezena', kopieDiskNenalezenaDuvod(h.name));
  }
  if (pravo !== 'granted') return kopieDiskCeka('pravo', pravo === 'denied'
    ? 'prohlížeč zápis do složky „' + h.name + '" zakázal'
    : 'prohlížeč nepovolil zápis do složky „' + h.name + '" (po restartu prohlížeče se na právo ptá znovu)');
  if (!hesloPrihlaseni) return kopieDiskCeka('heslo', 'chybí heslo — přihlášení proběhlo z uložené relace '
    + '(obnovení stránky), bez hesla správce server kopii nepřijme');
  if (KOPIE_DISK.bezi) return kopieDiskCeka('chyba', 'předchozí kopie ještě dobíhá — počkejte, až doběhne,'
    + ' nebo obnovte stránku (F5) a zkuste to znovu');   // MD2 (#836 N1)
  try {
    const k = await kopieDiskBezi(kopieDiskProved(h, hesloPrihlaseni));
    ONLINE_STAV.kopieDiskCeka = null;
    onlineZprava('Denní kopie zálohy se sama uložila na Disk: ' + h.name + '/' + k.soubor + ' ('
      + kopieDiskVelikost(k.velikostB) + ').' + kopieDiskUklidText(k.uklid));
    return true;
  } catch (e) {
    if (e && e.nenalezena) return kopieDiskCeka('nenalezena', kopieDiskNenalezenaDuvod(h.name));
    return kopieDiskCeka('chyba', 'kopii se nepodařilo pořídit: ' + (e && e.message || e));
  }
}

/* #571 DZ: žádost o právo zápisu ve stejném gestu jako klik na „Přihlásit".
 * Prohlížeč (Chrome, Edge) žádost bez čerstvého kliknutí odmítne; aktivace
 * kliknutím vydrží pár sekund, na načtení složky z IndexedDB stačí. Žádá se
 * jen, když tenhle prohlížeč složku pro kopii už má a právo je ve stavu
 * „prompt" — bez složky se nic neotevírá (výběr složky je věc tlačítka).
 * Vrací slib stavu práva ('granted' | 'prompt' | 'denied' | '') a uloží ho
 * do KOPIE_DISK.pravoPredem pro onlineKopieDiskAuto. Nikdy nevyhodí. */
function kopieDiskPravoPredem() {
  const o = { mode: 'readwrite' };
  const p = Promise.resolve().then(() => kopieDiskSlozka()).then(h => {
    if (!h) return '';
    if (typeof h.queryPermission !== 'function') return 'granted';
    return h.queryPermission(o).then(s => (s === 'prompt' && typeof h.requestPermission === 'function')
      ? h.requestPermission(o) : s);
  }).catch(() => '');
  KOPIE_DISK.pravoPredem = p;
  return p;
}

/* #571 DZ: stav práva zápisu ke složce `h` — výsledek žádosti z kliknutí na
 * „Přihlásit" (`predem`), jinak jen zjištění (žádat bez kliknutí nejde). */
async function kopieDiskPravoStav(h, predem) {
  if (predem) { try { if ((await predem) === 'granted') return 'granted'; } catch (e) { /* zjistí se níž */ } }
  if (!h || typeof h.queryPermission !== 'function') return 'granted';
  try { return String(await h.queryPermission({ mode: 'readwrite' })); } catch (e) { return ''; }
}

/* #574 DZ2: důvod do hlášky automatiky po přihlášení. */
function kopieDiskNenalezenaDuvod(jmeno) {
  return 'složka „' + String(jmeno || ULO_KOPIE_DISK_SLOZKA) + '" nenalezena — na tomto počítači už není'
    + ' (přesunutá nebo přejmenovaná, případně Disk Google neběží), vyberte ji znovu';
}

/* #571 DZ: denní kopie čeká — důvod do hlášky i do trvalého řádku
 * s tlačítkem (Nastavení → Databáze, lišta nahoře). Vrací false. */
function kopieDiskCeka(duvod, proc) {
  const dal = (duvod === 'slozka' || duvod === 'nenalezena') ? ' a vyberte složku „' + ULO_KOPIE_DISK_SLOZKA + '" na Disku Google (pak povolte zápis)'
    : duvod === 'pravo' ? ' a zápis do složky povolte (nejlépe „Povolit při každé návštěvě")'
      : duvod === 'heslo' ? ' a potvrďte ji svým heslem (po přihlášení heslem se pořídí sama)' : '';
  const text = 'Denní kopie zálohy na Disk čeká: ' + proc + '. Klikněte na „Zkopírovat zálohu na Disk teď"'
    + ' (Nastavení → Databáze a zálohy nebo lišta nahoře)' + dal + '.';
  ONLINE_STAV.kopieDiskCeka = { duvod, text };
  onlineZprava(text, 'varovani');
  return false;
}

/* Odlití kopie na Disk Google. Jen když je složka opravdu připojená a
 * dnešní soubor v ní ještě neleží; jinak se mlčky přeskočí. */
function onlineZalohaDoSlozkyAuto() {
  if (typeof ULO_STAV === 'undefined' || !ULO_STAV.pripraveno) return Promise.resolve(false);
  const jmeno = onlineZalohaJmeno();
  return uloCtiSoubor(jmeno).then(t => {
    if (t != null) return false;
    return onlineZalohaStrankami('/api/zaloha', null)
      .then(o => uloZapisSoubor(jmeno, JSON.stringify(o.zaloha, null, 1)))
      .then(() => {
        onlineZprava('Dnešní záloha online databáze se sama odlila do složky „'
          + ULO_STAV.jmeno + '" (' + jmeno + ').');
        return true;
      });
  }).catch(() => false);
}

/* ---------- správa účtů (jen administrátor) ---------- */

function onlineUzivateleNacti() {
  return onlineApi('/api/uzivatele')
    .then(o => { ONLINE_STAV.uzivatele = o.uzivatele || []; return true; })
    .catch(e => { onlineZprava('Seznam účtů se nepodařilo načíst: ' + e.message, 'varovani'); return false; })
    .then(v => { ONLINE_STAV.uzivateleNacteno = true; return v; });
}

/* Správa účtů se vykresluje v panelu Nastavení (záložka Uživatelé). Po každé
 * akci se překreslí ten, kdo je zrovna otevřený. */
function onlineUzivateleObnov() {
  if (typeof nastOtevreno === 'function' && nastOtevreno() && typeof renderNastaveni === 'function')
    renderNastaveni();
}

/* opts.poUspechu(odpoved) se provede po úspěchu JEŠTĚ PŘED novým načtením
 * seznamu — výsledek akce se promítne do obrazovky okamžitě z odpovědi
 * serveru a nezávisí na tom, kdy se zápis propíše do výpisu úložiště. */
function onlineUzAkce(telo, hotovo, opts) {
  opts = opts || {};
  ONLINE_STAV.pracuje = true; onlineUzivateleObnov();
  return onlineApi('/api/uzivatele', telo)
    .then(o => {
      if (opts.poUspechu) opts.poUspechu(o);
      onlineZprava(hotovo);
      return onlineUzivateleNacti();
    })
    .catch(e => {
      /* opts.priChybe(e) dostane celou chybu i s odpovědí serveru (e.data) —
       * použije se tam, kde odmítnutí není konec, ale rozcestí (mazání účtu
       * se zakázkami nabídne převod). Kdo ho nezadá, dostane hlášku jako dřív. */
      if (opts.priChybe) opts.priChybe(e); else onlineZprava(e.message, 'varovani');
      return false;
    })
    .then(v => { ONLINE_STAV.pracuje = false; onlineUzivateleObnov(); return v; });
}

/* POTVRZENÍ CITLIVÉ AKCE VLASTNÍM HESLEM (B77, 13. 10. 2026, rozhodnutí J. V.).
 * Založení správce, povýšení na správce, reset cizího hesla a obnova účtů
 * z otisku chtějí na serveru heslo přihlášeného správce (`hesloSpravce`) —
 * kdo má jen jeho cookie, je neprovede. Vrací heslo, nebo null, když správce
 * dialog zrušil (pak se nic neposílá). Špatné heslo hlásí server (401). */
async function onlineHesloSpravce(co) {
  const h = await dotazHeslo('Akce „' + co + '" je citlivá. Potvrďte ji svým heslem '
    + '(tím, kterým se přihlašujete do aplikace).', { nadpis: 'Potvrzení heslem správce' });
  if (h === null || h === '') {
    onlineZprava('Akce „' + co + '" se neprovedla — bez vašeho hesla ji nelze potvrdit.', 'varovani');
    onlineUzivateleObnov();
    return null;
  }
  return h;
}

/* Je účet JINÝ správce než přihlášený? Smazání, vypnutí, archivace a snížení
 * role takového účtu chtějí na serveru heslo správce (SEC-I7, J. V.
 * 26. 10. 2026, #517). Vrací {} (heslo netřeba), { hesloSpravce }, nebo null
 * (správce dialog zrušil — nic se neposílá). */
async function onlineUzHesloJinySpravce(email, co) {
  const ucet = (ONLINE_STAV.uzivatele || []).find(u => u.email === email);
  const ja = ONLINE_STAV.ja && ONLINE_STAV.ja.email;
  if (!(ucet && ucet.role === 'Administrátor' && email !== ja)) return {};
  const h = await onlineHesloSpravce(co + ' správcovského účtu ' + email);
  return h === null ? null : { hesloSpravce: h };
}

async function onlineUzZaloz() {
  const f = ONLINE_STAV.uzForm;
  const email = String(f.email || '').trim().toLowerCase();
  /* Stejná pravidla jako na serveru, ale s hláškou hned a bez smazání
   * formuláře — serverové odmítnutí vypadalo jako „nic se nestalo". */
  if (!email || email.indexOf('@') < 1) {
    onlineZprava('Vyplňte platný e-mail (bude sloužit jako uživatelské jméno).', 'varovani');
    onlineUzivateleObnov(); return Promise.resolve(false);
  }
  if (!f.heslo || f.heslo.length < 8) {
    onlineZprava('Počáteční heslo musí mít aspoň 8 znaků.', 'varovani');
    onlineUzivateleObnov(); return Promise.resolve(false);
  }
  /* Titul, funkce a telefon jdou na server rovnou při založení účtu (#145):
   * kolega jinak udělá první nabídku dřív, než si profil vyplní, a zákazníkovi
   * odejde patička bez telefonu. Povinné nejsou – kdo je nezná, doplní je později. */
  const profil = { titul: String(f.titul || '').trim(), funkce: String(f.funkce || '').trim(),
                   telefon: String(f.telefon || '').trim() };
  /* Nový správce jen s heslem zakládajícího (B77). */
  let hesloSpravce;
  if (f.role === 'Administrátor') {
    hesloSpravce = await onlineHesloSpravce('založení účtu správce');
    if (hesloSpravce === null) return false;
  }
  return onlineUzAkce({ akce: 'zaloz', email, jmeno: String(f.jmeno || '').trim(),
      role: f.role, heslo: f.heslo, ...profil, ...(hesloSpravce ? { hesloSpravce } : {}) },
    'Účet ' + email + ' (' + f.role + ') je založený. Heslo předejte osobně – e-mailem se neposílá.',
    { poUspechu: () => {
      /* nový účet do tabulky hned z odpovědi; formulář se maže až teď */
      if (!ONLINE_STAV.uzivatele.some(u => u.email === email))
        ONLINE_STAV.uzivatele.push({ email, jmeno: String(f.jmeno || '').trim(),
          ...profil, role: f.role, aktivni: true });
      ONLINE_STAV.uzForm = { email: '', jmeno: '', titul: '', funkce: 'Obchodní technik',
        telefon: '', role: 'Obchodník', heslo: '' };
    } });
}

function onlineUzHesloPanel(email) {
  ONLINE_STAV.hesloPro = (ONLINE_STAV.hesloPro === email) ? '' : email;
  onlineUzivateleObnov();
}

async function onlineUzHesloUloz(email) {
  const el = document.getElementById('onlineUzNoveHeslo');
  const heslo = el ? el.value : '';
  if (!heslo || heslo.length < 8) { onlineZprava('Nové heslo musí mít aspoň 8 znaků.', 'varovani'); onlineUzivateleObnov(); return false; }
  /* Reset cizího hesla jen s vlastním heslem správce (B77). Při zrušení
   * zůstane panel otevřený i s napsaným novým heslem. */
  const hesloSpravce = await onlineHesloSpravce('reset hesla účtu ' + email);
  if (hesloSpravce === null) return false;
  ONLINE_STAV.hesloPro = '';
  return onlineUzAkce({ akce: 'heslo', email, heslo, hesloSpravce },
    'Heslo účtu ' + email + ' je nastavené. Předejte ho osobně.');
}

/* ÚPRAVA KONTAKTU ÚČTU SPRÁVCEM (12. 10. 2026, pokyn J. V.). Telefon
 * v bloku „Vypracoval" nabídky se bere z účtu zpracovatele; v tabulce účtů
 * byl jen vidět a opravit ho mohl jen sám uživatel v Můj profil — obchodník
 * s chybným číslem tak posílal nabídky se špatným telefonem a správce to
 * neměl jak spravit. Server úpravu cizího profilu správcem umí od #145
 * (akce 'profil' s e-mailem; hlavní účet jen on sám). */
function onlineUzKontaktPanel(email) {
  ONLINE_STAV.kontaktPro = (ONLINE_STAV.kontaktPro === email) ? '' : email;
  onlineUzivateleObnov();
}
async function onlineUzKontaktUloz(email) {
  const hod = id => { const el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
  const profil = { titul: hod('onlineUzKTitul'), jmeno: hod('onlineUzKJmeno'), funkce: hod('onlineUzKFunkce'),
                   telefon: hod('onlineUzKTelefon') };
  /* B261 (#930, J. V. 21. 12. 2026): údaje JINÉHO správce jen s vlastním heslem. */
  const heslo = await onlineUzHesloJinySpravce(email, 'úprava údajů');
  if (heslo === null) return false;
  ONLINE_STAV.kontaktPro = '';
  return onlineUzAkce(Object.assign({ akce: 'profil', email }, profil, heslo),
    'Údaje účtu ' + email + ' jsou uložené. Do dalších nabídek půjdou nové údaje.',
    { poUspechu: (o) => {
      /* Vlastní účet: blok „Vypracoval" musí platit hned, ne až po obnovení stránky. */
      if (ONLINE_STAV.ja && ONLINE_STAV.ja.email === email && o)
        Object.assign(ONLINE_STAV.ja, { jmeno: o.jmeno || '', titul: o.titul || '', funkce: o.funkce || '',
          telefon: o.telefon || '' });
      /* Tabulka účtů hned z odpovědi serveru (jako u založení). */
      const radek = (ONLINE_STAV.uzivatele || []).find(x => x.email === email);
      if (radek && o) Object.assign(radek, { jmeno: o.jmeno || '', titul: o.titul || '', funkce: o.funkce || '',
        telefon: o.telefon || '' });
    } });
}

async function onlineUzRoleZmen(email, role) {
  /* Povýšení na správce jen s vlastním heslem (B77). Účet, který správcem
   * už je, ani snížení role heslo nechtějí — server to posuzuje stejně. */
  const ucet = (ONLINE_STAV.uzivatele || []).find(u => u.email === email);
  let hesloSpravce;
  if (role === 'Administrátor' && !(ucet && ucet.role === 'Administrátor')) {
    hesloSpravce = await onlineHesloSpravce('povýšení účtu ' + email + ' na správce');
    if (hesloSpravce === null) return false;
  } else if (role !== 'Administrátor') {
    const h = await onlineUzHesloJinySpravce(email, 'snížení role');   // SEC-I7
    if (h === null) return false;
    hesloSpravce = h.hesloSpravce;
  }
  return onlineUzAkce({ akce: 'role', email, role, ...(hesloSpravce ? { hesloSpravce } : {}) },
    'Účet ' + email + ' má roli ' + role + '.');
}

/* ---------- archivace účtu a převod zakázek (11. 8. 2026) ----------
 *
 * Účet po odchodu kolegy se dosud jen vypnul a zůstal v seznamu navždy.
 * Smazat ho nejde: jeho jméno je podepsané pod odeslanými nabídkami a pod
 * rozhodnutími o slevách. Archiv je proto odsunutí z očí — a protože práce
 * po kolegovi musí mít nového hospodáře, nabídne se rovnou převod zakázek.
 *
 * Ptáme se ve dvou krocích schválně: archivace je vratná jedním kliknutím,
 * ale převod autorství se sám nevrátí. Sloučit obojí do jediného „ano" by
 * znamenalo, že si správce nevšimne, co vlastně odklepl. */
async function onlineUzArchiv(email, archiv) {
  if (!archiv) {
    onlineApi('/api/uzivatele', { akce: 'archiv', email, archiv: false })
      .then(() => { onlineZprava('Účet ' + email + ' je zpátky v seznamu. '
        + 'Přihlásit se jím půjde, až ho zapnete.'); onlineUzivateleNacti(); })
      .catch(e => onlineZprava('Nepodařilo se vrátit z archivu: ' + e.message, 'varovani'));
    return;
  }
  if (!await potvrd('Archivovat účet ' + email + '?\n\n'
    + 'Účet se nesmaže — jen zmizí z běžného seznamu a nepůjde se jím přihlásit. '
    + 'Razítka pod odeslanými nabídkami zůstanou beze změny.')) return;
  const heslo = await onlineUzHesloJinySpravce(email, 'archivace');   // SEC-I7
  if (heslo === null) return;
  onlineApi('/api/uzivatele', Object.assign({ akce: 'archiv', email, archiv: true }, heslo))
    .then(() => {
      onlineZprava('Účet ' + email + ' je v archivu.');
      onlineUzivateleNacti();
      onlineUzPrevodNabidni(email);
    })
    .catch(e => onlineZprava('Archivace se nepovedla: ' + e.message, 'varovani'));
}

/* Nabídka převodu hned po archivaci — je to jediná chvíle, kdy správce ví,
 * proč to dělá. Když ji odmítne, zakázky zůstanou podepsané odcházejícím
 * a dá se to udělat kdykoli později. */
async function onlineUzPrevodNabidni(email) {
  const cinni = (ONLINE_STAV.uzivatele || [])
    .filter(u => u.email !== email && !u.archiv && u.aktivni);
  if (!cinni.length) return;
  const seznam = cinni.map((u, i) => (i + 1) + ') ' + u.email).join('\n');
  const volba = await dotaz('Převést zakázky po ' + email + ' na jiného kolegu?\n\n'
    + seznam + '\n\nNapište číslo kolegy, nebo nechte prázdné a nic se nestane.');
  const n = Number(String(volba || '').trim());
  if (!n || !cinni[n - 1]) return;
  const na = cinni[n - 1].email;
  onlineApi('/api/uzivatele', { akce: 'prevod', email, na })
    .then(o => onlineZprava('Převedeno: ' + o.prevedeno + ' zakázek má nově na starost ' + na
      + '. Razítka pod odeslanými nabídkami zůstala beze změny.'))
    .catch(e => onlineZprava('Převod se nepovedl: ' + e.message, 'varovani'));
}

/* ---------- smazání účtu (11. 8. 2026) ----------
 *
 * Zadání majitele: „Uživatele bych ještě potřeboval mít i možnost mazat."
 *
 * Na rozdíl od archivace je tohle NEVRATNÉ, takže se ptáme jinak: dotaz
 * vypisuje zvlášť, co zmizí, a zvlášť, co zůstane. Správce se u mazání
 * kolegy bojí hlavně toho, že přijde o odeslané nabídky — a to se nestane;
 * kdyby to ale v dotazu nestálo, netroufne si a bude mít v seznamu bývalé
 * kolegy dál. Zároveň se rovnou nabízí archiv jako mírnější varianta.
 *
 * Když server odmítne kvůli zakázkám (409 a `zakazek` v odpovědi), není to
 * konec, ale rozcestí: ukáže se serverová hláška s počtem a hned nato
 * nabídka převodu na jiného kolegu — přesně ta, kterou zná archivace. */
async function onlineUzSmaz(email) {
  if (!await potvrd('Opravdu SMAZAT účet ' + email + '?\n\n'
    + 'CO ZMIZÍ: účet z databáze i ze seznamu, přihlášení (i s už otevřeným '
    + 'oknem) a jeho sken podpisu s razítkem. Vrátit to nejde.\n\n'
    + 'CO ZŮSTANE: razítka pod odeslanými nabídkami a podpisy pod rozhodnutími '
    + 'o slevách — ta říkají, kdo co tehdy udělal, a nepřepisují se. Zakázky '
    + 'zůstanou taky; server smazání odmítne, dokud je nepřevedete na kolegu.\n\n'
    + 'Jde-li jen o odchod kolegy, zvolte raději „Archivovat…" — to je vratné.')) return;
  const heslo = await onlineUzHesloJinySpravce(email, 'smazání');   // SEC-I7
  if (heslo === null) return;
  onlineUzAkce(Object.assign({ akce: 'smaz', email }, heslo),
    'Účet ' + email + ' je smazaný i s podpisem. Razítka pod odeslanými nabídkami '
    + 'a pod rozhodnutími o slevách zůstala beze změny.',
    { priChybe: async (e) => {
      onlineZprava(e.message, 'varovani');
      /* Nabídka převodu se odkládá o tik: await dotaz() by jinak zakryl obrazovku
       * dřív, než se stihne vykreslit hláška serveru — a správce by se
       * rozhodoval, aniž by věděl, proč se ho aplikace ptá. */
      if (e.data && e.data.zakazek) setTimeout(() => onlineUzPrevodNabidni(email), 0);
    } });
}

async function onlineUzAktivni(email, aktivni) {
  const heslo = aktivni ? {} : await onlineUzHesloJinySpravce(email, 'vypnutí');   // SEC-I7
  if (heslo === null) return;
  return onlineUzAkce(Object.assign({ akce: 'aktivni', email, aktivni }, heslo),
    aktivni ? 'Účet ' + email + ' je zapnutý.' : 'Účet ' + email + ' je vypnutý – přihlášení mu nepůjde.');
}

/* ---------- pravidelný krok (volá se z render) ---------- */

/* Dvě povinnosti:
 * 1) JEDINÉ místo, které rozhoduje, čí ceník platí. Složka má přednost;
 *    bez ní se nasadí online verze. Nasazuje se odloženě (setTimeout),
 *    protože onlineTik běží uvnitř render() a progPouzij si o překreslení
 *    říká sám – synchronně by se render volal rekurzivně.
 * 2) automatické uložení online po chvíli klidu (stejný rytmus jako složka). */
function onlineTik() {
  /* Posluchače „uživatel opravdu něco udělal" se nasadí při prvním
   * překreslení a jen jednou. Schválně tady, ne v `onlineStart()`: ten se
   * nad souborem (file://) vůbec nespustí, a brána ukládání má fungovat
   * stejně všude. */
  onlineSledujUzivatele();
  /* Přihlašovací stránka a roh hlavičky se udržují při každém překreslení –
   * obě místa jen čtou stav, takže je to levné. */
  renderPrihlaseni();
  renderOnlineLista();

  const slozkaVladne = (typeof progJede === 'function') && progJede();
  if (ONLINE_STAV.ja && ONLINE_STAV.db && !slozkaVladne) {
    if (!ONLINE_STAV.cenikPouzit) {
      ONLINE_STAV.cenikPouzit = true;
      setTimeout(() => {
        progPouzij(ONLINE_STAV.db.platny);
        onlineCerstvaDopriprav();   // revize Fable N1 (#733)
        onlineZprava('Platí online ceník – ' + programPopisVerze(ONLINE_STAV.db.platny) + '.');
        /* ceník je nasazený — lišta se teď rozhoduje nad skutečnými daty (PS #558) */
        if (typeof UKAZKOVE_CEKANI !== 'undefined') UKAZKOVE_CEKANI.overujeOd = null;
        render();
      }, 0);
      /* Do 4. 8. 2026 se tu končilo `return` a autosave čekal na další tik.
       * Nasazení ceníku ale běží až v setTimeout, takže tenhle průchod
       * o zakázce nic neví a klidně naplánovat zápis může – návratem se
       * jen zahazovala jedna příležitost uložit rozpracovanou práci. */
    }
  } else if (ONLINE_STAV.cenikPouzit) {
    /* složka se (znovu) připojila, nebo jsme odhlášení – online ceník už
     * nevládne a příště se smí nasadit znovu */
    ONLINE_STAV.cenikPouzit = false;
  }

  /* Firemní údaje ze serveru. Pravidlo je úmyslně opatrné: nasadí se JEN
   * tehdy, když je v aplikaci pořád vzorek ze sestavení (nese značku
   * ukázkových dat). Cokoli skutečného – ze složky _nastaveni.json i ručně
   * přepsaného v Nastavení → Firma – má přednost a online verze ho nepřepíše.
   * Značka po nasazení zmizí sama (konfigNahradVMiste zahodí celý obsah),
   * takže se to nemůže opakovat ani přepsat pozdější práci administrátora. */
  if (ONLINE_STAV.ja && ONLINE_STAV.firma && !ONLINE_STAV.firmaPouzita
      && typeof NAST !== 'undefined' && typeof ukazkoveJe === 'function'
      && ukazkoveJe(NAST.firma) && typeof konfigNahradVMiste === 'function') {
    ONLINE_STAV.firmaPouzita = true;
    setTimeout(() => {
      konfigNahradVMiste(NAST.firma, ONLINE_STAV.firma.udaje);
      /* Online záznam z doby před kapitolami (#282) jejich klíče nemá —
       * doplní se výchozí texty (dávka O3; prázdné „" = vědomé vypuštění
       * zůstává). Administrátor je pak jen zkontroluje a zveřejní (panel
       * ukáže rozdíl proti online kopii). */
      if (typeof firmaDoplnVychoziTexty === 'function') firmaDoplnVychoziTexty(NAST.firma, false);
      render();
    }, 0);
    /* Bez `return` ze stejného důvodu jako u ceníku výše. */
  }

  /* BRÁNA AUTOMATICKÉHO UKLÁDÁNÍ (přepsána 4. 8. 2026).
   * Dřív zněla `… || !ONLINE_STAV.soubor || …`, tedy: ukládej samo jen
   * zakázku, která už v databázi jednou byla. Nová zakázka se tam ale
   * nedostala jinak než ručním kliknutím na „Uložit online" o dvě karty
   * níž — a protože o tom tlačítku nikdo nevěděl, neukládalo se nic.
   * Nově: dokud zakázka v databázi není, stačí vyplněná hlavička
   * (číslo nabídky + název akce, viz uloHlavickaVyplnena) a zakázka se
   * založí sama; od té chvíle se ukládá po každé změně jako dřív.
   * Hlavička se hlídá proto, aby v databázi nevznikaly záznamy
   * „bez-cisla-…", které se pak nedají najít. */
  if (!ONLINE_STAV.auto || !ONLINE_STAV.ja || ONLINE_STAV.pracuje) return;
  /* Bez zásahu uživatele se nezapisuje (nález V23-B) — viz `zmenaUzivatele`. */
  if (!ONLINE_STAV.zmenaUzivatele) return;
  /* Během náhledu (role i účtu) se automaticky neukládá (P13 / K16-N77). */
  if (typeof nahledJakykoli === 'function' && nahledJakykoli()) return;
  /* V zakázce otevřené jen ke čtení se zapisuje JEN zápisník (nález C6).
   *
   * Dřív tu stálo prosté `return` s vysvětlením „zamčené okno stejně žádnou
   * editaci nepustí". To neplatilo: karta Interní poznámky je ze zámku vyňatá
   * schválně, takže obchodník do ní psal a autosave to mlčky zahazoval —
   * text zmizel při nejbližším načtení stránky (a protože se stránka načítá
   * hlavně kvůli novému buildu, vypadalo to, že za to může build). */
  if (typeof zamekCteniJe === 'function' && zamekCteniJe() && !onlineJenZapisnik()) return;
  /* Po kolizi verzí (V27) autosave stojí, dokud uživatel nezvolí cestu. */
  if (ONLINE_STAV.kolize) return;
  /* PN2 #870 (O5): první zámek CN bez dealu se uloží až s volbou obchodníka (U1) — do té
   * doby autosave nečeká, jen nezapisuje (nejdéle PN_UI_VOLBA_MAX_MS, pak se uloží sám). */
  if (typeof pnUiVolbaCeka === 'function' && pnUiVolbaCeka()) return;
  if (!ONLINE_STAV.soubor && !uloHlavickaVyplnena(ZAK)) return;
  /* Uložená zakázka s vymazaným číslem by se zapsala do nového souboru
   * „bez-cisla-…" (P5 / K15-N69) — počká, až číslo zase bude. */
  if (typeof uloMaCislo === 'function' && !uloMaCislo(ZAK)) return;
  let text = '';
  try { text = JSON.stringify(ZAK); } catch (e) { return; }
  if (text === ONLINE_STAV.posledni) return;
  if (ONLINE_STAV.timer) clearTimeout(ONLINE_STAV.timer);
  ONLINE_STAV.timer = setTimeout(() => {
    ONLINE_STAV.timer = null;
    onlineUloz({ tiche: true });
  }, ULO_PRODLEVA);
}

function onlineAutoPrepni(zap) {
  ONLINE_STAV.auto = !!zap;
  if (!ONLINE_STAV.auto && ONLINE_STAV.timer) { clearTimeout(ONLINE_STAV.timer); ONLINE_STAV.timer = null; }
  renderZakazka();
}

/* ---------- karta na záložce Zakázka ---------- */

function onlineStavPopis() {
  if (!onlineMozne())
    return 'Aplikace běží ze souboru – online část ožije na serveru.';
  if (!ONLINE_STAV.bezi)
    return 'Serverová část (/api) zatím neodpověděla.';
  if (!ONLINE_STAV.ja)
    return 'Server běží. Přihlaste se e-mailem a heslem.';
  return 'Přihlášen: ' + (ONLINE_STAV.ja.jmeno || ONLINE_STAV.ja.email) + ' (' + ONLINE_STAV.ja.role + ') · '
    + onlinePocetText(ONLINE_STAV.rejstrik.length)
    + ' online · otevřeno: ' + (ONLINE_STAV.soubor || 'zatím neuloženo online');
}

/* ---------- přihlašovací stránka (celoplošná, jen nad http/https) ---------- */

/* Kdy stránku ukázat: běžíme nad http(s), nikdo není přihlášený a uživatel
 * vědomě nezvolil nouzový režim (server neodpovídá). Ze souboru nikdy. */
function prihlaseniViditelne() {
  return onlineMozne() && !ONLINE_STAV.ja && !ONLINE_STAV.nouzove;
}

function onlineNouzove() {
  ONLINE_STAV.nouzove = true;
  onlineZprava('Pokračujete bez přihlášení – online databáze není dostupná. '
    + 'Zakázky lze ukládat jen ručně souborem.', 'varovani');
  render();
}

function onlineZpetKPrihlaseni() {
  ONLINE_STAV.nouzove = false;
  onlineZprava('');
  if (!ONLINE_STAV.bezi) onlineStart();
  render();
}

function renderPrihlaseni() {
  const o = document.getElementById('prihlaseni-overlay');
  const box = document.getElementById('prihlaseni-box');
  if (!o || !box) return;
  if (!prihlaseniViditelne()) { o.style.display = 'none'; return; }
  o.style.display = 'flex';

  const hlaska = ONLINE_STAV.hlaska
    ? `<div class="${zapisTridaHlasky(ONLINE_STAV.hlaskaTyp)}">${esc(ONLINE_STAV.hlaska)}</div>` : '';
  let telo;
  if (!ONLINE_STAV.sondaHotova) {
    telo = `<div class="note">Připojuji se k serveru…</div>`;
  } else if (!ONLINE_STAV.bezi) {
    telo = `${hlaska}
      <div class="seznam-varovani">Serverová část (/api) neodpovídá. Zkuste to za chvíli znovu;
        pokud výpadek trvá, dejte vědět administrátorovi.</div>
      <div class="btns" style="margin-top:12px">
        <button class="primary" onclick="onlineStart()">Zkusit znovu</button>
        <button onclick="onlineNouzove()">Pokračovat bez přihlášení</button>
      </div>`;
  } else {
    telo = `${hlaska}
      <div class="row"><label>E-mail (uživatelské jméno)</label>
        <input type="email" id="onlineEmail" value="${esc(ONLINE_STAV.formEmail)}" autocomplete="username"
          oninput="ONLINE_STAV.formEmail=this.value"
          onkeydown="if(event.key==='Enter')onlinePrihlas()"><span class="u"></span></div>
      <div class="row"><label>Heslo</label>
        <input type="password" id="onlineHeslo" value="${esc(ONLINE_STAV.formHeslo)}" autocomplete="current-password"
          oninput="ONLINE_STAV.formHeslo=this.value"
          onkeydown="if(event.key==='Enter')onlinePrihlas()"><span class="u"></span></div>
      <div class="btns" style="margin-top:14px">
        <button class="primary" onclick="onlinePrihlas()" ${ONLINE_STAV.pracuje ? 'disabled' : ''}>Přihlásit</button>
      </div>
      <div class="note" style="margin-top:12px">Účty zakládá a hesla nastavuje administrátor – žádná
        samoobslužná registrace ani obnova hesla e-mailem. Zapomenuté heslo vám administrátor resetuje.</div>`;
  }
  box.innerHTML = `<h1>Kalkulátor Next Gen</h1>
    <span class="ver">${esc((typeof buildVerze === 'function' && buildVerze()) || '')} · ENGINEERS CZ</span>
    ${telo}`;
}

/* ---------- pravý horní roh: kdo je přihlášený ---------- */

/* Ikony v liště. Emoji (👤 / 👁) měla vlastní barvu z fontu a nešla sladit
 * se jménem vedle sebe — proto vlastní SVG s `fill="currentColor"`. */
const IKONA_OSOBA = `<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"
  style="vertical-align:-2px;fill:currentColor"><circle cx="8" cy="4.6" r="3.1"/>
  <path d="M8 9c-3.3 0-6 2-6 4.5V15h12v-1.5C14 11 11.3 9 8 9z"/></svg>`;
const IKONA_OKO = `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"
  style="vertical-align:-2px;fill:currentColor"><path d="M8 3C4.4 3 1.5 5.6 0.5 8c1 2.4 3.9 5 7.5 5
  s6.5-2.6 7.5-5c-1-2.4-3.9-5-7.5-5zm0 8.2A3.2 3.2 0 1 1 8 4.8a3.2 3.2 0 0 1 0 6.4z"/>
  <circle cx="8" cy="8" r="1.6"/></svg>`;

function renderOnlineLista() {
  const el = document.getElementById('onlineLista');
  if (!el) return;
  if (typeof pripFabKresli === 'function') pripFabKresli();   // PR: plovoucí tlačítko Připomínka (mimo překreslovaný strom)
  if (!onlineMozne()) { el.innerHTML = ''; return; }
  if (!ONLINE_STAV.ja) {
    /* Tlačítko svítí VŽDY, když nikdo není přihlášený – ne jen v nouzovém
     * režimu. Normálně ho stejně zakryje přihlašovací překryv, takže nikoho
     * neruší; smysl má právě ve chvíli, kdy se překryv z jakéhokoli důvodu
     * nevykreslí. Přesně na tohle narazil uživatel 5. 8. 2026: v hlavičce
     * nebyl ani panáček, ani „Přihlásit se", ani překryv, a k přihlášení
     * nevedla žádná cesta než tvrdé obnovení stránky. */
    el.innerHTML = `<button class="mini" onclick="onlineZpetKPrihlaseni()">Přihlásit se</button>`;
    return;
  }
  /* Titul se ukazuje i v liště: člověk tak hned vidí, v jaké podobě půjde
   * jeho jméno do nabídky, a nemusí kvůli kontrole nic generovat. */
  /* Pořadí a barvy (17. 8. 2026 večer): jméno s funkcí SVĚTLE ZELENĚ, ať je
   * na tmavé liště vidět; přepínač heat mapy stojí až ZA „Změnit heslo". */
  const funkce = ONLINE_STAV.ja.funkce ? ' · ' + ONLINE_STAV.ja.funkce : '';
  /* Jméno v liště je od 20. 8. 2026 zároveň PŘEPÍNAČ NÁHLEDU (zadání J. V.).
   * Klik na postavičku/jméno rozbalí seznam účtů; v náhledu se zelená
   * postavička 👤 změní na červené oko 👁 a v liště stojí jméno toho,
   * jehož očima se administrátor dívá — aby si to nešlo splést s vlastním
   * pohledem. Nabídka se kreslí jen tomu, kdo má nárok na pohled admina. */
  const smiNahled = typeof smiPohledAdmina === 'function' && smiPohledAdmina();
  const nahled = typeof nahledAktivni === 'function' && nahledAktivni();
  const kdo = nahled ? (NAST.nahledUzivatel.jmeno || NAST.nahledUzivatel.email)
    : (onlineJmenoSTitulem() || ONLINE_STAV.ja.email);
  const role = nahled ? NAST.nahledUzivatel.role : ONLINE_STAV.ja.role;
  const barva = nahled ? '#f87171' : '#86e8ad';
  /* Ikona je SVG s `fill: currentColor`, ne emoji (20. 8. 2026): emoji si
   * nese vlastní barvu z fontu, takže postavička zůstávala fialová vedle
   * zeleného jména. SVG se obarví přesně tak jako text. */
  const ikona = nahled ? IKONA_OKO : IKONA_OSOBA;
  const titulek = nahled
    ? 'náhled cizího pohledu — kliknutím ho ukončíte'
    : (smiNahled ? 'kliknutím se podíváte na aplikaci očima jiného uživatele' : '');
  const jmenoHtml = smiNahled
    ? `<button class="mini" onclick="nahledMenuPrepni()" title="${esc(titulek)}"
         style="background:transparent;border-color:${barva};color:${barva};font-weight:700">
         ${ikona} ${esc(kdo)}${esc(nahled ? '' : funkce)} (${esc(role)})</button>`
    : `<b style="color:${barva}">${ikona} ${esc(kdo)}${esc(funkce)}</b>
       <span style="color:${barva};opacity:.85">(${esc(role)})</span>`;
  /* #571 DZ: denní kopie na Disk čeká → tlačítko rovnou v liště (hláška
   * v Nastavení → Databáze by po přihlášení nikdo neviděl). */
  const kc = jeAdminOnline() && !nahled && ONLINE_STAV.kopieDiskCeka;
  const kopieTl = kc ? `<button class="mini" id="online-lista-kopie-disk" onclick="onlineKopieDiskTed()"
       title="${esc(kc.text)}" style="border-color:#fbbf24;color:#fbbf24">⚠ Zkopírovat zálohu na Disk teď</button>` : '';
  /* #894 UA1: administrátor má jedno tlačítko „Úkoly“ (připomínky, Pipedrive – nepřeneseno,
   * schvalování, zálohy); samostatná tlačítka Připomínky a PN mu nahrazuje. */
  const ukolyTl = typeof ukolyListaTlacitko === 'function' ? ukolyListaTlacitko() : '';
  const pripTl = !ukolyTl && typeof pripominkyListaTlacitko === 'function' ? pripominkyListaTlacitko() : '';   // PR: jen správce
  const pnTl = !ukolyTl && typeof pnUiListaTlacitko === 'function' ? pnUiListaTlacitko() : '';   // PN2 #870: kdo má co vidět
  el.innerHTML = jmenoHtml + nahledMenuHtml() + ukolyTl + kopieTl + pripTl + pnTl + `
    <button class="mini" onclick="otevriMujProfil()">Můj profil</button>
    <button class="mini" onclick="otevriZmenaHesla()">Změnit heslo</button>
    ${typeof heatPrepinacHtml === 'function' ? heatPrepinacHtml() : ''}
    <button class="mini" onclick="onlineOdhlas()" title="${esc(ODHLASIT_TITULEK)}">Odhlásit</button>`;
}

/* Rozbalení nabídky náhledu. Seznam účtů si vyžádá, když ho ještě nemá —
 * jinak by nabídka byla prázdná pro každého, kdo neotevřel Nastavení. */
function nahledMenuPrepni() {
  if (typeof smiPohledAdmina !== 'function' || !smiPohledAdmina()) return;
  NAST.nahledMenu = !NAST.nahledMenu;
  if (NAST.nahledMenu && !ONLINE_STAV.uzivateleNacteno && typeof onlineUzivateleNacti === 'function') {
    Promise.resolve(onlineUzivateleNacti()).then(() => render()).catch(() => render());
  }
  render();
}

/* Nabídka pod jménem: „já" + všechny účty kromě mého. */
function nahledMenuHtml() {
  if (!NAST.nahledMenu) return '';
  const nahled = typeof nahledAktivni === 'function' && nahledAktivni();
  const ja = ONLINE_STAV.ja || {};
  const ucty = (ONLINE_STAV.uzivatele || []).filter(u => u.email && u.email !== ja.email);
  const radek = (text, popis, onclick, aktivni) => `<button class="mini" onclick="${onclick}"
    style="display:block;width:100%;text-align:left;margin:2px 0;${aktivni ? 'font-weight:700' : ''}">
    ${esc(text)}${popis ? ` <span class="note" style="display:inline">${esc(popis)}</span>` : ''}</button>`;
  const seznam = ucty.length
    ? ucty.map(u => radek((u.jmeno || u.email), '· ' + (u.role || 'Obchodník'),
        `nahledZapni('${escJs(u.email)}')`, nahled && NAST.nahledUzivatel.email === u.email)).join('')
    : `<div class="note" style="padding:4px 2px">${ONLINE_STAV.uzivateleNacteno
        ? 'Žádný další účet – uživatele založíte v Nastavení → Uživatelé.'
        : 'Načítám účty…'}</div>`;
  return `<div class="nahled-menu noprint">
    <div class="note" style="font-weight:600;margin-bottom:4px">Prohlížet aplikaci jako:</div>
    ${radek('Já (' + (ja.jmeno || ja.email) + ')', '· skutečný pohled', 'nahledVypni()', !nahled)}
    ${seznam}
    <div class="note" style="margin-top:6px">V náhledu je aplikace jen ke čtení. Server dál ví,
      že jste administrátor — náhledem se práva nezískávají.</div>
  </div>`;
}

/* Jméno tak, jak patří pod nabídku: „Ing. Jan Zkušební". Titul je nepovinný,
 * takže se nikdy nelepí prázdná mezera navíc. */
function onlineJmenoSTitulem(u) {
  const x = u || ONLINE_STAV.ja || {};
  return [String(x.titul || '').trim(), String(x.jmeno || '').trim()].filter(Boolean).join(' ');
}

/* ---------- změna vlastního hesla (staré + nové, viz server 'mojeheslo') ---------- */

function otevriZmenaHesla() {
  ONLINE_STAV.hesloHlaska = '';
  renderZmenaHesla();
  const o = document.getElementById('heslo-overlay');
  if (o) o.style.display = 'flex';
  const el = document.getElementById('hesloStare');
  if (el) el.focus();
}

function zavriZmenaHesla() {
  const o = document.getElementById('heslo-overlay');
  if (o) o.style.display = 'none';
}

function renderZmenaHesla() {
  const el = document.getElementById('heslo-panel');
  if (!el) return;
  el.innerHTML = `<h2>Změna hesla
      <button class="mini" style="margin-left:auto" onclick="zavriZmenaHesla()">Zavřít</button></h2>
    <div class="body">
      ${ONLINE_STAV.hesloHlaska ? `<div class="seznam-varovani">${esc(ONLINE_STAV.hesloHlaska)}</div>` : ''}
      <div class="row"><label>Staré heslo</label>
        <input type="password" id="hesloStare" autocomplete="current-password"><span class="u"></span></div>
      <div class="row"><label>Nové heslo (min. 8 znaků)</label>
        <input type="password" id="hesloNove" autocomplete="new-password" minlength="8"
          placeholder="alespoň 8 znaků" title="Heslo musí mít alespoň 8 znaků."><span class="u"></span></div>
      <div class="row"><label>Nové heslo znovu</label>
        <input type="password" id="hesloNove2" autocomplete="new-password"
          placeholder="alespoň 8 znaků"
          onkeydown="if(event.key==='Enter')onlineZmenHeslo()"><span class="u"></span></div>
      <div class="note" style="margin-top:2px">Heslo musí mít <b>alespoň 8 znaků</b>.</div>
      <div class="btns" style="margin-top:12px">
        <button class="primary" onclick="onlineZmenHeslo()" ${ONLINE_STAV.pracuje ? 'disabled' : ''}>Změnit heslo</button>
      </div>
      <div class="note">Staré heslo se vyžaduje schválně: relace je jen cookie a bez něj by heslo
        mohl změnit kdokoli u odemčeného počítače. Zapomenuté heslo řeší administrátor resetem.</div>
    </div>`;
}

function onlineZmenHeslo() {
  const g = id => { const el = document.getElementById(id); return el ? el.value : ''; };
  const stare = g('hesloStare'), nove = g('hesloNove'), nove2 = g('hesloNove2');
  if (!nove || nove.length < 8) { ONLINE_STAV.hesloHlaska = 'Nové heslo musí mít aspoň 8 znaků.'; renderZmenaHesla(); return; }
  if (nove !== nove2) { ONLINE_STAV.hesloHlaska = 'Nová hesla se neshodují.'; renderZmenaHesla(); return; }
  ONLINE_STAV.pracuje = true; renderZmenaHesla();
  onlineApi('/api/uzivatele', { akce: 'mojeheslo', stare, nove })
    .then(() => {
      zavriZmenaHesla();
      onlineZprava('Heslo je změněné. Od teď platí to nové.');
    })
    .catch(e => { ONLINE_STAV.hesloHlaska = e.message; })
    .then(() => { ONLINE_STAV.pracuje = false; renderZmenaHesla(); render(); });
}

/* ======================================================================
 * MŮJ PROFIL — údaje pod cenovou nabídku (5. 8. 2026, #145)
 *
 * Zadání: „V cenové nabídce se musí zobrazovat jméno a kontaktní údaje
 * obchodníka = Obchodního technika, která nabídku tvořil. … doplnit i titul
 * před jménem a telefonní číslo … Zároveň tam přidej možnost uživateli nahrát
 * snímek s podpisem a rozítkem."
 *
 * Blok „Vypracoval: Ing. Jan Zkušební / Obchodní technik / Tel: … / Email: …"
 * byl v šabloně vepsaný natvrdo a pod ním zapečený obrázek podpisu s razítkem.
 * Ať nabídku dělal kdokoli, odešla pod jménem jednoho kolegy — a kdo ji
 * posílal za sebe, přepisoval to po každém vygenerování ručně ve Wordu.
 * Teď si každý svoje údaje jednou uloží a dokument si je bere sám.
 * ====================================================================== */

/* Strop na velikost obrázku. Musí sedět se serverem (PODPIS_MAX v sdilene.mjs)
 * — jinak by uživatel narazil až po odeslání, po zbytečném čekání. */
const PODPIS_MAX_ZNAKU = 900000;
/* Na jakou šířku se sken zmenšuje, když je moc velký. 1400 bodů na podpis
 * s razítkem bohatě stačí (ve Wordu to vyjde na několik centimetrů) a soubor
 * spadne z několika megabajtů na desítky kilobajtů. */
const PODPIS_SIRKA = 1400;

function otevriMujProfil() {
  const j = ONLINE_STAV.ja || {};
  ONLINE_STAV.profil = { jmeno: j.jmeno || '', titul: j.titul || '',
    funkce: j.funkce || '', telefon: j.telefon || '', podpis: j.podpis || '' };
  ONLINE_STAV.profilHlaska = ''; ONLINE_STAV.profilTyp = '';
  renderMujProfil();
  const o = document.getElementById('profil-overlay');
  if (o) o.style.display = 'flex';
}

function zavriMujProfil() {
  const o = document.getElementById('profil-overlay');
  if (o) o.style.display = 'none';
}

function renderMujProfil() {
  const el = document.getElementById('profil-panel');
  if (!el || !ONLINE_STAV.profil) return;
  const p = ONLINE_STAV.profil;
  const email = (ONLINE_STAV.ja && ONLINE_STAV.ja.email) || '';
  /* Náhled ukazuje přesně to, co půjde do dokumentu. Podpis se kreslí na bílé
   * ploše se slabým rámečkem: sken bývá průhledný nebo skoro bílý a na šedém
   * pozadí panelu by vypadal jinak než ve Wordu. */
  const nahled = p.podpis
    ? `<div style="border:1px solid #ccc;background:#fff;padding:6px;display:inline-block;max-width:100%">
         <img src="${esc(p.podpis)}" alt="podpis a razítko" style="max-width:320px;max-height:160px;display:block"></div>
       <div class="btns" style="margin-top:6px">
         <button class="mini" onclick="onlineOdeberPodpis()">Odebrat podpis</button></div>`
    : `<div class="note">Zatím nemáte nahraný žádný podpis. Nabídka se vygeneruje bez něj —
         nic se nedoplňuje ani nekreslí za vás.</div>`;

  el.innerHTML = `<h2>Můj profil
      <button class="mini" style="margin-left:auto" onclick="zavriMujProfil()">Zavřít</button></h2>
    <div class="body">
      ${ONLINE_STAV.profilHlaska ? `<div class="${zapisTridaHlasky(ONLINE_STAV.profilTyp)}">${esc(ONLINE_STAV.profilHlaska)}</div>` : ''}
      <div class="note">Tyhle údaje jdou do bloku <b>„Vypracoval"</b> v cenové nabídce — pod ni se
        podepisujete vy, ne firma. E-mail se bere z přihlášení a měnit ho tady nejde.</div>
      <div class="row"><label>Titul před jménem</label>
        <input type="text" id="profilTitul" value="${esc(p.titul)}" placeholder="Ing."
          oninput="ONLINE_STAV.profil.titul=this.value"><span class="u"></span></div>
      <div class="row"><label>Jméno a příjmení</label>
        <input type="text" id="profilJmeno" value="${esc(p.jmeno)}" placeholder="Jan Zkušební"
          oninput="ONLINE_STAV.profil.jmeno=this.value"><span class="u"></span></div>
      <div class="row"><label>Funkce</label>
        <input type="text" id="profilFunkce" value="${esc(p.funkce)}" placeholder="Obchodní technik"
          oninput="ONLINE_STAV.profil.funkce=this.value"><span class="u"></span></div>
      <div class="row"><label>Telefon</label>
        <input type="text" id="profilTelefon" value="${esc(p.telefon)}" placeholder="+420 602 590 945"
          oninput="ONLINE_STAV.profil.telefon=this.value"
          onkeydown="if(event.key==='Enter')onlineUlozProfil()"><span class="u"></span></div>
      <div class="row"><label>E-mail</label>
        <input type="text" value="${esc(email)}" disabled><span class="u"></span></div>
      <div class="note" style="margin-top:10px"><b>Podpis s razítkem</b> — sken nebo fotka
        v PNG či JPEG. Nejlépe na bílém papíře, ořízlé kolem podpisu; velký obrázek si aplikace
        sama zmenší.</div>
      ${nahled}
      <div class="btns" style="margin-top:8px">
        <input type="file" id="profilPodpisSoubor" accept="image/png,image/jpeg"
          onchange="onlineNahrajPodpis(this)" style="max-width:280px">
      </div>
      <div class="btns" style="margin-top:12px">
        <button class="primary" onclick="onlineUlozProfil()" ${ONLINE_STAV.pracuje ? 'disabled' : ''}>Uložit profil</button>
      </div>
      <div class="note">Podpis se ukládá u vašeho účtu na serveru a použije se jen ve vašich
        nabídkách. Cizí podpis nahrát nejde — hlídá to server, aby nešlo poslat nabídku
        jménem kolegy.</div>
    </div>`;
}

function onlineUlozProfil() {
  const p = ONLINE_STAV.profil || {};
  ONLINE_STAV.pracuje = true; renderMujProfil();
  return onlineApi('/api/uzivatele', { akce: 'profil', jmeno: p.jmeno, titul: p.titul,
    funkce: p.funkce, telefon: p.telefon })
    .then(o => {
      Object.assign(ONLINE_STAV.ja, { jmeno: o.jmeno || '', titul: o.titul || '',
        funkce: o.funkce || '', telefon: o.telefon || '' });
      /* Jméno razítkuje zámky i protokol — po změně musí platit hned to nové,
       * jinak by se zbytek dne podepisovaly zápisy starým tvarem. */
      if (typeof NAST !== 'undefined') NAST.uzivatel = o.jmeno || ONLINE_STAV.ja.email;
      ONLINE_STAV.profilHlaska = 'Profil je uložený. Do dalších nabídek půjde '
        + (onlineJmenoSTitulem() || ONLINE_STAV.ja.email) + '.';
      ONLINE_STAV.profilTyp = '';
    })
    .catch(e => { ONLINE_STAV.profilHlaska = e.message; ONLINE_STAV.profilTyp = 'chyba'; })
    .then(() => { ONLINE_STAV.pracuje = false; renderMujProfil(); render(); });
}

/* Načtení souboru z disku. Prohlížeč umí obrázek přečíst jako datový zápis,
 * takže se nikam nenahrává „na půl cesty" — buď se uloží celý k účtu, nebo
 * se neuloží nic. */
function onlineNahrajPodpis(vstup) {
  const soubor = vstup && vstup.files && vstup.files[0];
  if (!soubor) return Promise.resolve(false);
  if (!/^image\/(png|jpeg)$/.test(soubor.type)) {
    ONLINE_STAV.profilHlaska = 'Podpis musí být obrázek PNG nebo JPEG. Formát „'
      + (soubor.type || 'neznámý') + '" použít nejde.';
    ONLINE_STAV.profilTyp = 'chyba'; renderMujProfil(); return Promise.resolve(false);
  }
  ONLINE_STAV.pracuje = true;
  ONLINE_STAV.profilHlaska = 'Zpracovávám obrázek…'; ONLINE_STAV.profilTyp = '';
  renderMujProfil();
  return new Promise((hotovo, chyba) => {
    const c = new FileReader();
    c.onload = () => hotovo(String(c.result || ''));
    c.onerror = () => chyba(new Error('Soubor se nepodařilo přečíst.'));
    c.readAsDataURL(soubor);
  })
    .then(podpisZmensi)
    .then(obrazek => onlineApi('/api/uzivatele', { akce: 'podpis', obrazek })
      .then(() => {
        ONLINE_STAV.profil.podpis = obrazek;
        ONLINE_STAV.ja.podpis = obrazek;
        ONLINE_STAV.profilHlaska = 'Podpis je uložený (' + Math.round(obrazek.length / 1024)
          + ' kB). Objeví se v každé vaší další nabídce.';
        ONLINE_STAV.profilTyp = '';
        return true;
      }))
    .catch(e => { ONLINE_STAV.profilHlaska = e.message; ONLINE_STAV.profilTyp = 'chyba'; return false; })
    .then(v => { ONLINE_STAV.pracuje = false; renderMujProfil(); return v; });
}

/* Fotka z mobilu má klidně 4 MB; do dokumentu i do databáze je to zbytečné
 * a server takový obrázek odmítne. Zmenšení dělá prohlížeč sám — uživatel
 * nemá důvod hledat grafický program kvůli tomu, aby mohl nahrát podpis.
 * Malý obrázek se NEPŘEKRESLUJE: překódováním by se jen ztratila kvalita. */
function podpisZmensi(dataUrl) {
  const s = String(dataUrl || '');
  if (s.length <= PODPIS_MAX_ZNAKU) return Promise.resolve(s);
  if (typeof Image === 'undefined' || typeof document === 'undefined') return Promise.resolve(s);
  return new Promise((hotovo, chyba) => {
    const obr = new Image();
    obr.onload = () => {
      const pomer = Math.min(1, PODPIS_SIRKA / (obr.naturalWidth || PODPIS_SIRKA));
      const platno = document.createElement('canvas');
      platno.width = Math.max(1, Math.round((obr.naturalWidth || PODPIS_SIRKA) * pomer));
      platno.height = Math.max(1, Math.round((obr.naturalHeight || PODPIS_SIRKA) * pomer));
      const k = platno.getContext('2d');
      /* Bílé pozadí: JPEG průhlednost neumí a bez podkladu by se z ní stala
       * černá plocha přes celý podpis. */
      k.fillStyle = '#fff'; k.fillRect(0, 0, platno.width, platno.height);
      k.drawImage(obr, 0, 0, platno.width, platno.height);
      let out = platno.toDataURL('image/png');
      if (out.length > PODPIS_MAX_ZNAKU) out = platno.toDataURL('image/jpeg', 0.85);
      if (out.length > PODPIS_MAX_ZNAKU)
        return chyba(new Error('Obrázek je i po zmenšení příliš velký. Ořízněte ho prosím '
          + 'jen na podpis s razítkem a zkuste to znovu.'));
      hotovo(out);
    };
    obr.onerror = () => chyba(new Error('Obrázek se nepodařilo načíst — je soubor v pořádku?'));
    obr.src = s;
  });
}

function onlineOdeberPodpis() {
  ONLINE_STAV.pracuje = true; renderMujProfil();
  return onlineApi('/api/uzivatele', { akce: 'podpis', obrazek: '' })
    .then(() => {
      ONLINE_STAV.profil.podpis = ''; ONLINE_STAV.ja.podpis = '';
      ONLINE_STAV.profilHlaska = 'Podpis je odebraný. Další nabídky se vygenerují bez něj.';
      ONLINE_STAV.profilTyp = '';
    })
    .catch(e => { ONLINE_STAV.profilHlaska = e.message; ONLINE_STAV.profilTyp = 'chyba'; })
    .then(() => { ONLINE_STAV.pracuje = false; renderMujProfil(); });
}

function renderOnlineKarta() {
  const hlaska = ONLINE_STAV.hlaska
    ? `<div class="${zapisTridaHlasky(ONLINE_STAV.hlaskaTyp)}">${esc(ONLINE_STAV.hlaska)}</div>` : '';

  let telo = '';
  if (!onlineMozne()) {
    telo = `<div class="note">Zakázky i ceník má aplikace na serveru; ukládá se tam po přihlášení
      e-mailem a heslem. Ze souboru (dvojklikem) běží aplikace jako dřív – se složkou, nebo ručním
      ukládáním souborů.</div>`;
  } else if (!ONLINE_STAV.bezi) {
    telo = `${hlaska}<div class="btns" style="margin-top:10px">
      <button onclick="onlineZpetKPrihlaseni()">Zkusit spojení znovu</button></div>`;
  } else if (!ONLINE_STAV.ja) {
    /* Přihlášení řeší celoplošná přihlašovací stránka – sem se nepřihlášený
     * dostane jen v nouzovém režimu (server neběžel). */
    telo = `${hlaska}
      <div class="btns" style="margin-top:10px">
        <button class="primary" onclick="onlineZpetKPrihlaseni()">Přihlásit se</button>
      </div>`;
  } else {
    const adminTlacitka = jeAdminOnline()
      ? `<button onclick="otevriNastaveni();nastPanel('uzivatele')">Uživatelé…</button>
         <button onclick="onlineZalohaTed()" ${ONLINE_STAV.pracuje ? 'disabled' : ''}
           title="pořídí otisk celé databáze na serveru – stejný, jaký si server bere každou noc">Zálohovat teď</button>
         ${typeof ULO_STAV !== 'undefined' && ULO_STAV.pripraveno
    ? `<button onclick="onlineZaloha(true)" ${ONLINE_STAV.pracuje ? 'disabled' : ''}>Odlít zálohu do složky (Disk)</button>` : ''}
         <button onclick="onlineKopieDiskTed()" ${ONLINE_STAV.pracuje ? 'disabled' : ''}
           title="zkopíruje poslední noční zálohu (bez hesel a podpisů) do složky „_Zaloha Netlify DB“ na Disku Google; po přihlášení heslem se to děje samo každý den, jakmile je nová noční záloha">Zkopírovat zálohu na Disk teď</button>
         <button onclick="onlineZaloha(false)" ${ONLINE_STAV.pracuje ? 'disabled' : ''}>Stáhnout zálohu</button>
         <button onclick="onlineObnovaOtevri()" ${ONLINE_STAV.pracuje ? 'disabled' : ''}
           title="nalije zálohu zpátky do online databáze – nejdřív náhled, teprve pak obnova">Obnovit ze zálohy…</button>` : '';
    /* Hlídka noční zálohy (#152): řádek s poslední noční zálohou, při
     * výpadku delším než 48 hodin jako varování. */
    const hlidka = (jeAdminOnline() && ONLINE_STAV.otiskyNacteno && typeof uloZalohaHlidka === 'function')
      ? uloZalohaHlidka(ONLINE_STAV.otisky, Date.now()) : null;
    /* Hlídka kopie na Disku (#151 N6; #554: starší než 3 dny) → varování. */
    const kopieHl = (jeAdminOnline() && ONLINE_STAV.otiskyNacteno && typeof uloKopieDiskStav === 'function')
      ? uloKopieDiskStav(ONLINE_STAV.kopieDisk, Date.now(), ONLINE_STAV.prostrediZalohy, ONLINE_STAV.otisky) : null;
    /* Pojistka retence (K3-N13): noční záloha s poklesem dat pod polovinu. */
    const retenceHl = (jeAdminOnline() && ONLINE_STAV.otiskyNacteno && typeof uloRetenceVarovani === 'function')
      ? uloRetenceVarovani(ONLINE_STAV.retenceVarovani, Date.now()) : null;
    /* MD-5 (J. V. 25. 11. 2026): barva řádků záloh podle stáří a chyby
     * (uloZalohaBarva: ≤ 36 h zelená, problém ≤ 5 dní oranžová, jinak / chybí
     * červená) + krátký štítek, aby barva nebyla jediný nosič informace. */
    const barvaRadku = (b) => b ? 'zaloha-stav zaloha-' + b.barva : 'note';
    const stitek = (b) => b ? `<b class="zaloha-stitek">${esc(b.stitek)}:</b> ` : '';
    const posledniOtisk = (ONLINE_STAV.otisky || [])[0];
    const bDb = (ONLINE_STAV.otiskyNacteno && typeof uloZalohaBarva === 'function')
      ? uloZalohaBarva(posledniOtisk ? (posledniOtisk.porizena || posledniOtisk.den) : null, Date.now(),
        !!(ONLINE_STAV.otiskStav && ONLINE_STAV.otiskStav.stav === 'chyba' && onlineOtiskPokusText())) : null;
    const bNoc = (hlidka && typeof uloZalohaBarva === 'function')
      ? uloZalohaBarva(hlidka.posledni ? (hlidka.posledni.porizena || hlidka.posledni.den) : null, Date.now(), false) : null;
    const bDisk = (kopieHl && typeof uloZalohaBarva === 'function')
      ? uloZalohaBarva(kopieHl.dnu === null ? null : (ONLINE_STAV.kopieDisk && ONLINE_STAV.kopieDisk.kdy), Date.now(),
        !!ONLINE_STAV.kopieDiskCeka) : null;
    const zalohaRadek = jeAdminOnline()
      ? `<div class="${barvaRadku(bDb)}" id="online-zalohy">${stitek(bDb)}${esc(onlineOtiskPopis())}</div>`
        + (hlidka ? `<div id="online-zalohy-nocni" class="${barvaRadku(bNoc)}">${stitek(bNoc)}${esc(hlidka.text)}</div>` : '')
        + (kopieHl ? `<div id="online-kopie-disk" class="${barvaRadku(bDisk)}">${stitek(bDisk)}${esc(kopieHl.text)}</div>` : '')
        /* #571 DZ: denní kopie se nepořídila — proč, a tlačítko hned u toho */
        + (ONLINE_STAV.kopieDiskCeka ? `<div id="online-kopie-disk-ceka" class="seznam-varovani">${esc(ONLINE_STAV.kopieDiskCeka.text)}
            <button class="mini" onclick="onlineKopieDiskTed()" ${ONLINE_STAV.pracuje ? 'disabled' : ''}>Zkopírovat zálohu na Disk teď</button></div>` : '')
        + (retenceHl ? `<div id="online-retence-varovani" class="seznam-varovani">${esc(retenceHl.text)}
            ${ONLINE_STAV.zalohySmi && ONLINE_STAV.zalohySmi.potvrditUbytek === false
              ? `<span class="note" id="online-retence-jen-hlavni">Potvrdit úbytek může jen hlavní správce.</span>`
              : `<button class="mini" id="online-retence-potvrdit" onclick="onlineRetencePotvrd()" ${ONLINE_STAV.pracuje ? 'disabled' : ''}
              title="potvrdí, že data ubyla záměrně (smazané zakázky, účty) — mazání starých záloh se znovu rozběhne">Úbytek byl záměrný</button>`}</div>` : '')
      : '';
    telo = `${hlaska}${onlineKolizeTlacitka()}${zalohaRadek}
      <div class="btns" style="margin-top:10px">
        <!-- V režimu čtení je tlačítko vypnuté a řekne proč (V41). Strážce
             v onlineUloz() by uložení odmítl i tak, ale tlačítko, které jde
             zmáčknout a nic neudělá, vypadá jako rozbitá aplikace. -->
        <button class="primary" onclick="onlineUloz()"
          ${ONLINE_STAV.pracuje || (typeof zamekCteniJe === 'function' && zamekCteniJe()) ? 'disabled' : ''}
          ${(typeof zamekCteniJe === 'function' && zamekCteniJe())
            ? 'title="Zakázka je otevřená jen ke čtení – nejdřív ji vědomě odemkněte. Interní poznámky se ukládají i tak."' : ''}
          >Uložit online</button>
        <button onclick="otevriOnline()">Zakázky online…</button>
        ${adminTlacitka}
        <button onclick="onlineOdhlas()" title="${esc(ODHLASIT_TITULEK)}">Odhlásit</button>
      </div>
      <div class="note" data-odhlaseni-vsude>Odhlášení platí pro všechna zařízení: odhlásí vás i na ostatních počítačích a v telefonu, kde jste tímto účtem přihlášeni.</div>
      <div class="row" style="margin-top:10px"><label>Ukládat online samo po chvíli klidu</label>
        <input type="checkbox" ${ONLINE_STAV.auto ? 'checked' : ''} onchange="onlineAutoPrepni(this.checked)"><span class="u"></span></div>
      <div class="note">Zakázky i platný ceník žijí na serveru – ke stejným datům se dostanete
        z libovolného počítače po přihlášení. <b>Vytištěná (odeslaná) nabídka se nikdy nepřepíše</b> –
        hlídá to přímo server, stejným pravidlem jako složka. Server si každou noc ukládá
        otisk databáze a jeho kopie jde <b>na Disk Google</b> (složka „_Zaloha Netlify DB“): každou noc ji tam
        bez přihlášení uloží skript Google Apps Script v účtu správce (když je nastavený, #577). Jako záloha záloh
        ji po přihlášení administrátora heslem uloží i prohlížeč — jen když kopii nového nočního otisku skript
        nepotvrdil (Chrome nebo Edge s vybranou složkou a povoleným zápisem); tlačítky ji lze pořídit kdykoli.
        ${typeof ULO_STAV !== 'undefined' && ULO_STAV.koren
    ? 'Dokud je připojená složka, platí ceník i zakázky ze složky jako dosud (přechodné období).'
    : 'Složku už není potřeba připojovat – slouží jen jako cíl zálohy.'}</div>`;
  }

  return card('Online databáze' + (onlineAdresa() ? ' (' + onlineAdresa() + ')' : ''),
    `<div class="note" style="margin-top:0">${esc(onlineStavPopis())}</div>${telo}${renderOnlineObnova()}`);
}

/* ---------- obnova databáze ze zálohy (7. 9. 2026) ----------
 * Do 7. 9. 2026 byla záloha jednosměrná: stáhnout / otisknout ano, nalít
 * zpátky ne. Obrazovka je schválně přísná: bez náhledu je obnova zhasnutá,
 * každá změna volby náhled zahodí (čísla platí jen pro kombinaci zdroje,
 * režimu a částí, pro kterou se počítala) a před ostrou obnovou se ptá
 * dialog, který říká, co se stane. Pojistky drží server
 * (netlify/functions/obnova.mjs) — tady se jen nic neusnadňuje. */
const OBNOVA_CASTI = [
  ['program', 'Ceník, katalog a slevová politika'],
  ['firma', 'Firemní údaje'],
  ['zobrazeni', 'Matice zobrazení'],
  ['popisy', 'Dodatkové texty položek'],
  ['slovnik', 'Slovník překladů (zveřejněné verze)'],
  ['controlling', 'Controlling – nákladové skupiny a mapování'],
  ['zakazky', 'Zakázky (rejstřík se přestaví sám)'],
  ['uzivatele', 'Účty uživatelů (jen ze serverového otisku)'],
  ['sablony', 'Šablony dokumentů'],
  ['zakaznici', 'Kartotéka zákazníků'],
  ['podpisy', 'Podpisy a razítka'],
  ['pripominky', 'Připomínky z aplikace (bez snímků obrazovky)'],
];

function onlineObnovaStav() {
  if (!ONLINE_STAV.obnova) {
    const casti = {};
    OBNOVA_CASTI.forEach(([k]) => { casti[k] = true; });
    ONLINE_STAV.obnova = { otevreno: false, zdrojTyp: 'otisk', otiskDen: '', soubor: null, souborJmeno: '',
      rezim: 'doplnit', casti, nahled: null, pracuje: false, hlaska: '', hlaskaTyp: '' };
  }
  return ONLINE_STAV.obnova;
}

function onlineObnovaOtevri() {
  const o = onlineObnovaStav();
  o.otevreno = !o.otevreno; o.nahled = null; o.hlaska = '';
  if (o.otevreno && jeAdminOnline())
    onlineOtiskyNacti().then(() => {
      if (!o.otiskDen && ONLINE_STAV.otisky[0]) o.otiskDen = ONLINE_STAV.otisky[0].den;
      render();
    });
  render();
}

/* Každá změna volby zahodí náhled — čísla platí jen pro kombinaci zdroje,
 * režimu a částí, pro kterou se počítala. */
function onlineObnovaZmena(pole, hodnota) {
  const o = onlineObnovaStav();
  o[pole] = hodnota; o.nahled = null; o.hlaska = '';
  render();
}
function onlineObnovaCast(klic, zapnuto) {
  const o = onlineObnovaStav();
  o.casti[klic] = !!zapnuto; o.nahled = null; o.hlaska = '';
  render();
}

/* Soubor z tlačítka „Stáhnout zálohu" je samotná záloha; kdyby někdo uložil
 * celou odpověď /api/zaloha ({ ok, zaloha }), vezme se z ní ta záloha. */
function onlineObnovaSoubor(ev) {
  const o = onlineObnovaStav();
  const f = ev && ev.target && ev.target.files && ev.target.files[0];
  if (!f) return;
  /* Velký soubor (20 MB) se čte a parsuje i sekundu — bez okamžité odezvy to
   * vypadá, že se „nic neděje" (hlášení J. V. 7. 9. 2026). */
  o.soubor = null; o.souborJmeno = ''; o.nahled = null;
  o.hlaska = 'Načítám soubor ' + f.name + ' (' + (f.size / 1048576).toFixed(1) + ' MB)…'; o.hlaskaTyp = '';
  render();
  return onlineObnovaSouborText(f).then(text => {
    let z = JSON.parse(text);
    if (z && z.zaloha && typeof z.zaloha === 'object') z = z.zaloha;
    if (!z || typeof z !== 'object' || typeof z.porizena !== 'string') throw new Error('chybí razítko pořízení');
    o.soubor = z; o.souborJmeno = f.name; o.hlaska = '';
  }).catch(e => {
    o.soubor = null; o.souborJmeno = '';
    o.hlaska = 'Soubor nevypadá jako záloha kalkulátoru (' + (e && e.message || e) + ').'; o.hlaskaTyp = 'varovani';
  }).then(() => { o.nahled = null; render(); });
}

/* Text souboru zálohy. Kopie na Disku je od #523 Z2 komprimovaná
 * (`otisk_RRRR-MM-DD.json.gz`) — pozná se podle prvních dvou bajtů gzip
 * (1f 8b), ne podle přípony (Disk ani prohlížeč příponu nehlídají), a rozbalí
 * se v prohlížeči. Nekomprimovaná záloha (Stáhnout zálohu, starší kopie
 * na Disku) se čte jako dřív. */
async function onlineObnovaSouborText(f) {
  const b = new Uint8Array(await f.arrayBuffer());
  if (b.length >= 2 && b[0] === 0x1f && b[1] === 0x8b) {
    if (typeof DecompressionStream !== 'function') throw new Error('prohlížeč neumí rozbalit komprimovanou zálohu .gz — použijte Chrome nebo Edge');
    return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  return new TextDecoder().decode(b);
}

function onlineObnovaPripraveno() {
  const o = onlineObnovaStav();
  const zdroj = o.zdrojTyp === 'soubor' ? !!o.soubor : !!o.otiskDen;
  return zdroj && OBNOVA_CASTI.some(([k]) => o.casti[k]);
}

function onlineObnovaCasti() {
  const o = onlineObnovaStav();
  return OBNOVA_CASTI.map(([k]) => k).filter(k => o.casti[k]);
}

/* Nese soubor zálohy matici zobrazení, kterou by server zapsal (B188)?
 * Stejná podmínka jako `obnovaNeseMatici` v netlify/functions/obnova.mjs. */
function onlineObnovaNeseMatici(z) {
  return !!z && Object.prototype.hasOwnProperty.call(z, 'zobrazeni') && z.zobrazeni != null && typeof z.zobrazeni === 'object';
}

function onlineObnovaTelo(nahled, zdroj) {
  const o = onlineObnovaStav();
  const t = { zdroj: zdroj || (o.zdrojTyp === 'soubor' ? { soubor: o.soubor } : { otisk: o.otiskDen }),
              rezim: o.rezim, casti: onlineObnovaCasti(), nahled: !!nahled };
  if (!nahled) t.potvrzeni = 'OBNOVIT';
  return t;
}

/* OBNOVA PO DÁVKÁCH (7. 9. 2026 večer). Netlify přijme v jednom požadavku
 * nejvýš ~6 MB; záloha se šablonami, podpisy a přílohami zakázek má klidně
 * 20 MB (záloha ze schaftscalc: 19 MB). Soubor se proto dělí na dávky —
 * každá nese razítko zálohy a část záznamů — a server drží obnovu jako
 * celek: 'zacatek' pořídí otisk a vydá token, dávky nesou token, 'konec'
 * přestaví rejstřík. Otisk na serveru se neposílá vůbec, ten si server čte
 * sám. Limit je pod polovinou toho, co Netlify unese, protože JSON se při
 * přenosu ještě obaluje a čísla se nedají spočítat na bajt přesně. */
const OBNOVA_DAVKA_MAX_B = 3.5 * 1024 * 1024;
const OBNOVA_DAVKA_MAX_ZAZNAMU = 15;
function onlineObnovaVelikost(x) { return new TextEncoder().encode(JSON.stringify(x === undefined ? null : x)).length; }

/* Rozdělí zálohu na dávky podle vybraných částí. Jednozáznamové části
 * (ceník, firma, zobrazení, účty) jdou pohromadě, mapy (zakázky, zákazníci,
 * šablony, podpisy) po klíčích a každá zvlášť. Záznam, který se nevejde
 * ani sám, se do dávek nedostane a vrátí se v `prilisVelke`. */
function onlineObnovaDavky(zaloha, casti) {
  const hlava = { porizena: zaloha.porizena, zdroj: zaloha.zdroj || '' };
  const davky = [], prilisVelke = [];
  let d = { ...hlava }, velikost = onlineObnovaVelikost(d);
  const neprazdna = () => Object.keys(d).length > Object.keys(hlava).length;
  const uzavri = () => { if (neprazdna()) davky.push(d); d = { ...hlava }; velikost = onlineObnovaVelikost(d); };
  for (const k of ['program', 'firma', 'zobrazeni', 'popisy', 'slovnik', 'controlling', 'uzivatele'].filter(k => casti.includes(k))) {
    const v = zaloha[k] === undefined ? null : zaloha[k];
    const s = onlineObnovaVelikost(v);
    if (s > OBNOVA_DAVKA_MAX_B) { prilisVelke.push({ cast: k, klic: k, velikost: s }); continue; }
    if (velikost + s > OBNOVA_DAVKA_MAX_B && neprazdna()) uzavri();
    d[k] = v; velikost += s;
  }
  uzavri();
  for (const k of ['zakazky', 'zakaznici', 'sablony', 'podpisy', 'pripominky'].filter(k => casti.includes(k))) {
    const mapa = zaloha[k];
    if (!mapa || typeof mapa !== 'object' || Array.isArray(mapa)) { d[k] = mapa === undefined ? null : mapa; uzavri(); continue; }
    let pocet = 0;
    for (const [klic, hodnota] of Object.entries(mapa)) {
      const s = onlineObnovaVelikost(hodnota) + klic.length + 8;
      if (s > OBNOVA_DAVKA_MAX_B) { prilisVelke.push({ cast: k, klic, velikost: s }); continue; }
      if (d[k] && (velikost + s > OBNOVA_DAVKA_MAX_B || pocet >= OBNOVA_DAVKA_MAX_ZAZNAMU)) { uzavri(); pocet = 0; }
      if (!d[k]) d[k] = {};
      d[k][klic] = hodnota; velikost += s; pocet++;
    }
    if (d[k]) uzavri();
  }
  return { davky, prilisVelke };
}

/* Součet odpovědí z více dávek do jednoho náhledu / výsledku. */
function onlineObnovaSecti(cil, d) {
  Object.keys((d && d.casti) || {}).forEach(k => {
    const b = d.casti[k];
    const c = cil.casti[k] || (cil.casti[k] = { nove: 0, prepsane: 0, bezeZmeny: 0, preskocene: 0, duvody: [] });
    c.nove += b.nove; c.prepsane += b.prepsane; c.bezeZmeny += b.bezeZmeny; c.preskocene += b.preskocene;
    c.duvody.push(...(b.duvody || []));
    (b.poznamky || []).forEach(t => { c.poznamky = c.poznamky || []; if (!c.poznamky.includes(t)) c.poznamky.push(t); });   // #529
  });
  (d.upozorneni || []).forEach(u => { if (!cil.upozorneni.includes(u)) cil.upozorneni.push(u); });
  if (d.zdroj) cil.zdroj = d.zdroj;
  if (d.otiskPred) cil.otiskPred = d.otiskPred;
  if (d.rejstrik) cil.rejstrik = { existujicich: d.rejstrik.existujicich, prestaven: !!d.rejstrik.prestaven,
    nove: cil.casti.zakazky ? cil.casti.zakazky.nove : 0,
    zakazek: d.rejstrik.existujicich + (cil.casti.zakazky ? cil.casti.zakazky.nove : 0) };
}
function onlineObnovaPrilisVelke(cil, prilisVelke) {
  prilisVelke.forEach(p => {
    const c = cil.casti[p.cast] || (cil.casti[p.cast] = { nove: 0, prepsane: 0, bezeZmeny: 0, preskocene: 0, duvody: [] });
    c.preskocene++;
    c.duvody.push({ klic: p.klic, duvod: 'záznam je příliš velký na jeden požadavek (' + (p.velikost / 1048576).toFixed(1) + ' MB)' });
  });
}

function onlineObnovaSouhrn(d) {
  const s = { nove: 0, prepsane: 0, bezeZmeny: 0, preskocene: 0 };
  Object.keys((d && d.casti) || {}).forEach(k => {
    const b = d.casti[k];
    s.nove += b.nove || 0; s.prepsane += b.prepsane || 0;
    s.bezeZmeny += b.bezeZmeny || 0; s.preskocene += b.preskocene || 0;
  });
  return s;
}

/* OBNOVA Z OTISKU PO ČÁSTECH (#522 Z1). Otisk pořízený od v26.10.8 má
 * v přehledu počet částí (`casti`). Každá část (≤ 4 MB) se posílá po
 * výřezech 15 záznamů — tolik, kolik nese dávka souboru
 * (OBNOVA_DAVKA_MAX_ZAZNAMU); server vrátí, kolik záznamů část má
 * (`zdroj.zaznamu`).
 * STARÝ JEDNOLITÝ OTISK (do v26.10.7, v přehledu bez `casti`, od O-K9
 * `stary: true`) = jedna „část" 0 — server ji vydá celou a výřez z ní
 * ukrojí (O-K9 #527, nález K9-V1). Do O-K9 šel náhled i obnova starého
 * otisku jedním požadavkem: u 792 zakázek 54 s, funkce spadla na limitu
 * 10 s a náhled nevznikl. 0 = otisk v přehledu není (jeden požadavek). */
function onlineObnovaCastiOtisku() {
  const o = onlineObnovaStav();
  if (o.zdrojTyp === 'soubor') return 0;
  const ot = (ONLINE_STAV.otisky || []).find(x => x && x.den === o.otiskDen);
  return ot ? (+ot.casti > 0 ? +ot.casti : 1) : 0;
}
async function onlineObnovaPoCastech(casti, posli) {
  const o = onlineObnovaStav();
  for (let i = 0; i < casti; i++) {
    for (let od = 0, zaznamu = 1; od < zaznamu; od += OBNOVA_DAVKA_MAX_ZAZNAMU) {
      const d = await posli({ otisk: o.otiskDen, cast: i, od, kolik: OBNOVA_DAVKA_MAX_ZAZNAMU },
        'část ' + (i + 1) + ' z ' + casti + (od ? ', od záznamu ' + (od + 1) : ''));
      zaznamu = (d && d.zdroj && +d.zdroj.zaznamu) || 0;
    }
  }
}
/* Začátek obnovy: token a otisk před obnovou — u velké databáze po
 * krocích ({ faze: 'otisk' }), dokud není hotový (bez něj se neobnovuje). */
async function onlineObnovaZacni(o) {
  /* K9-S5 (O-K9 #527): zdroj do tokenu — noční retence ho po dobu obnovy nesmaže */
  const zdroj = o.zdrojTyp === 'soubor' ? { zdrojSoubor: true } : { zdrojOtisk: String(o.otiskDen || '') };
  let zac = await onlineApi('/api/obnova', { faze: 'zacatek', rezim: o.rezim, potvrzeni: 'OBNOVIT', ...zdroj });
  let kroku = 0;
  while (zac && zac.otiskHotovo === false) {
    if (++kroku > ONLINE_OTISK_KROKU_MAX) throw new Error('otisk před obnovou se nedokončil — obnova se neprovedla');
    const p = zac.postup || {};
    o.hlaska = 'Obnova: pořizuji otisk současného stavu (cesta zpátky)… ' + (p.hotovo || 0) + ' z ' + (p.celkem || 0) + ' záznamů';
    o.hlaskaTyp = ''; render();
    zac = await onlineApi('/api/obnova', { faze: 'otisk', obnovaId: zac.obnovaId });
  }
  return zac;
}

async function onlineObnovaNahled() {
  const o = onlineObnovaStav();
  if (!jeAdminOnline() || !onlineObnovaPripraveno() || o.pracuje) return false;
  o.pracuje = true; o.nahled = null; o.hlaska = ''; render();
  try {
    const castiOtisku = onlineObnovaCastiOtisku();
    if (o.zdrojTyp !== 'soubor' && !castiOtisku) {
      o.nahled = await onlineApi('/api/obnova', onlineObnovaTelo(true));
    } else if (o.zdrojTyp !== 'soubor') {
      /* #522: otisk po částech — náhled po výřezech (jako dávky souboru) */
      const cil = { nahled: true, casti: {}, upozorneni: [], zdroj: null, rejstrik: null, otiskPred: null, davek: 0 };
      await onlineObnovaPoCastech(castiOtisku, (zdroj, popis) => {
        o.hlaska = 'Náhled: ' + popis + '…'; o.hlaskaTyp = ''; render();
        return onlineApi('/api/obnova', onlineObnovaTelo(true, zdroj)).then(d => { onlineObnovaSecti(cil, d); cil.davek++; return d; });
      });
      o.hlaska = '';
      o.nahled = cil;
    } else {
      const { davky, prilisVelke } = onlineObnovaDavky(o.soubor, onlineObnovaCasti());
      const cil = { nahled: true, casti: {}, upozorneni: [], zdroj: null, rejstrik: null, otiskPred: null, davek: davky.length };
      onlineObnovaPrilisVelke(cil, prilisVelke);
      let i = 0;
      for (const davka of davky) {
        /* Průběh: každá dávka je jeden požadavek na server a trvá i pár vteřin;
         * bez počitadla to při deseti dávkách vypadá jako zaseknutí. */
        o.hlaska = 'Náhled: posílám dávku ' + (++i) + ' z ' + davky.length + '…'; o.hlaskaTyp = ''; render();
        onlineObnovaSecti(cil, await onlineApi('/api/obnova', onlineObnovaTelo(true, { soubor: davka })));
      }
      o.hlaska = '';
      o.nahled = cil;
    }
    return true;
  } catch (e) {
    o.hlaska = 'Náhled se nepovedl: ' + e.message; o.hlaskaTyp = 'varovani'; return false;
  } finally { o.pracuje = false; render(); }
}

function onlineObnovaProved() {
  const o = onlineObnovaStav();
  if (!jeAdminOnline() || !o.nahled || !onlineObnovaPripraveno() || o.pracuje) return Promise.resolve(false);
  const s = onlineObnovaSouhrn(o.nahled);
  const text = 'Obnovit databázi ze zálohy (' + (o.zdrojTyp === 'soubor' ? o.souborJmeno : 'otisk ' + o.otiskDen)
    + ', režim „' + (o.rezim === 'prepsat' ? 'přepsat' : 'doplnit') + '")?\n\n'
    + 'Zapíše se ' + onlineSklon(s.nove + s.prepsane, 'záznam', 'záznamy', 'záznamů') + ' (' + onlineSklon(s.nove, 'nový', 'nové', 'nových') + ', ' + onlineSklon(s.prepsane, 'přepsaný', 'přepsané', 'přepsaných') + '), '
    + s.preskocene + ' se přeskočí. Před obnovou se pořídí otisk současného stavu na serveru (cesta zpátky). '
    + 'Uzamčené (odeslané) nabídky se nepřepíšou a nic se nemaže.';
  return potvrd(text).then(async ano => {
    if (!ano) return false;
    /* Účty z otisku jen s heslem správce (B77, 13. 10. 2026): obnova jim
     * přepíše otisky hesel. Ze souboru se účty nezapisují (B27) — heslo
     * se proto chce jen u otisku se zaškrtnutou částí účtů. */
    /* Matice zobrazení ze zálohy jen s heslem správce (B188, 18. 10. 2026):
     * server ho chce u souboru i u otisku, kdykoli by matici zapsal. Ptá se
     * týmž dialogem a s toutéž 10min pamětí jako panel Zobrazení (B168);
     * u otisku obsah klient nezná, heslo se proto chce vždy. */
    const casti = onlineObnovaCasti();
    const hesloUcty = o.zdrojTyp !== 'soubor' && casti.includes('uzivatele');
    const hesloMatice = casti.includes('zobrazeni') && (o.zdrojTyp !== 'soubor' || onlineObnovaNeseMatici(o.soubor));
    let hesloSpravce, hesloZPameti = false, hesloKdy = 0;
    if (hesloUcty) {
      hesloSpravce = await dotazHeslo('Obnova vrátí účtům uživatelů stav z otisku včetně hesel'
        + (hesloMatice ? ' a nastavení zobrazení (práva obchodníka a vedoucího)' : '') + '. '
        + 'Potvrďte ji svým heslem (tím, kterým se přihlašujete do aplikace).', { nadpis: 'Potvrzení heslem správce' });
      hesloKdy = Date.now();
      if (!hesloSpravce) {
        o.hlaska = 'Obnova se neprovedla — účty se bez vašeho hesla neobnovují.'; o.hlaskaTyp = 'varovani'; render();
        return false;
      }
    } else if (hesloMatice) {
      hesloZPameti = onlineZobrazeniHesloPlatne();
      hesloSpravce = await onlineZobrazeniHeslo('Obnova přepíše nastavení zobrazení, které řídí i to, kam server '
        + 'pustí obchodníka a vedoucího (CRM, náklady, ceník v zakázce). Potvrďte ji svým heslem '
        + '(tím, kterým se přihlašujete do aplikace).');
      hesloKdy = Date.now();
      if (!hesloSpravce) {
        o.hlaska = 'Obnova se neprovedla — nastavení zobrazení se bez vašeho hesla neobnovuje '
          + '(nebo odškrtněte část „zobrazení").'; o.hlaskaTyp = 'varovani'; render();
        return false;
      }
    }
    const sHeslem = hesloSpravce ? { hesloSpravce } : {};
    o.pracuje = true; render();
    try {
      let r, upoz, otiskPred;
      if (o.zdrojTyp !== 'soubor') {
        /* #522: i obnova z otisku jde přes začátek → dávky → konec. Otisk
         * před obnovou se u velké databáze pořizuje po krocích a jedna
         * obnova celého otisku by limit požadavku nestihla. */
        const zac = await onlineObnovaZacni(o);
        otiskPred = zac.otiskPred || '';
        const castiOtisku = onlineObnovaCastiOtisku();
        let chybaDavky = null, hotovo = 0;
        try {
          if (castiOtisku) await onlineObnovaPoCastech(castiOtisku, (zdroj, popis) => {
            o.hlaska = 'Obnova: ' + popis + '…'; o.hlaskaTyp = ''; render();
            return onlineApi('/api/obnova', { ...onlineObnovaTelo(false, zdroj), obnovaId: zac.obnovaId, ...sHeslem }).then(d => { hotovo++; return d; });
          });
          else { await onlineApi('/api/obnova', { ...onlineObnovaTelo(false), obnovaId: zac.obnovaId, ...sHeslem }); hotovo++; }
        } catch (e) { chybaDavky = e; }
        o.hlaska = 'Obnova: přestavuji rejstřík…'; render();
        const kon = await onlineApi('/api/obnova', { faze: 'konec', obnovaId: zac.obnovaId });
        o.hlaska = '';
        r = { ...kon.souhrn }; upoz = [...(kon.upozorneni || [])];
        if (chybaDavky && chybaDavky.data && chybaDavky.data.kod === 'hesloSpravce') onlineZobrazeniHesloZapomen();
        if (chybaDavky) throw new Error('dávka ' + (hotovo + 1) + ' selhala (' + chybaDavky.message
          + '); zapsáno bylo ' + hotovo + ' dávek, rejstřík je přestavený a stav před obnovou leží v otisku ' + otiskPred + '.');
      } else {
        /* Po dávkách: začátek (otisk + token) → dávky → konec (rejstřík).
         * Když dávka selže, 'konec' se zavolá stejně, aby rejstřík odpovídal
         * tomu, co se stihlo zapsat — a chyba řekne, kde to skončilo. */
        const { davky, prilisVelke } = onlineObnovaDavky(o.soubor, onlineObnovaCasti());
        const zac = await onlineObnovaZacni(o);
        otiskPred = zac.otiskPred || '';
        let hotovo = 0, chybaDavky = null;
        try {
          for (const davka of davky) {
            o.hlaska = 'Obnova: zapisuji dávku ' + (hotovo + 1) + ' z ' + davky.length + '…'; o.hlaskaTyp = ''; render();
            await onlineApi('/api/obnova', { ...onlineObnovaTelo(false, { soubor: davka }), obnovaId: zac.obnovaId, ...sHeslem });
            hotovo++;
          }
        } catch (e) { chybaDavky = e; }
        o.hlaska = 'Obnova: přestavuji rejstřík…'; render();
        const kon = await onlineApi('/api/obnova', { faze: 'konec', obnovaId: zac.obnovaId });
        o.hlaska = '';
        r = { ...kon.souhrn, preskocene: (kon.souhrn.preskocene || 0) + prilisVelke.length };
        upoz = [...(kon.upozorneni || [])];
        if (prilisVelke.length) upoz.push((prilisVelke.length === 1 ? '1 záznam se nevešel' : onlineSklon(prilisVelke.length, 'záznam', 'záznamy', 'záznamů')
          + (prilisVelke.length < 5 ? ' se nevešly' : ' se nevešlo')) + ' do jednoho požadavku a ' + (prilisVelke.length === 1 ? 'přeskočil' : prilisVelke.length < 5 ? 'přeskočily' : 'přeskočilo') + ' se: '
          + prilisVelke.map(p => p.cast + '/' + p.klic).join(', ') + '.');
        if (chybaDavky && chybaDavky.data && chybaDavky.data.kod === 'hesloSpravce') onlineZobrazeniHesloZapomen();
        if (chybaDavky) throw new Error('dávka ' + (hotovo + 1) + ' z ' + davky.length + ' selhala (' + chybaDavky.message
          + '); zapsáno bylo ' + hotovo + ' dávek, rejstřík je přestavený a stav před obnovou leží v otisku ' + otiskPred + '.');
      }
      if (hesloMatice) onlineZobrazeniHesloPoObnove(hesloSpravce, hesloZPameti, hesloKdy);   // K3-N8, K4-N16
      o.nahled = null;
      const zprava = 'Databáze obnovena: zapsáno ' + onlineSklon(r.nove + r.prepsane, 'záznam', 'záznamy', 'záznamů') + ' (' + onlineSklon(r.nove, 'nový', 'nové', 'nových') + ', '
        + onlineSklon(r.prepsane, 'přepsaný', 'přepsané', 'přepsaných') + '), ' + r.preskocene + ' přeskočeno. ' + upoz.join(' ');
      /* Výsledek zůstává ve stavu (panel ho ukáže i po překreslení) — hláška
       * karty je pomíjivá, přepíše ji první další načtení. */
      o.posledni = { kdy: new Date().toISOString(), souhrn: r, otiskPred, zprava };
      onlineZprava(zprava);
      /* Okno drží starý svět — znovu se načte, co se mohlo změnit. Selhání
       * jednoho načtení nesmí shodit ostatní, a hláška o obnově se po nich
       * zopakuje, aby ji nepřekryla hláška některého z načtení. */
      const znovu = [onlineNactiProgram, onlineNactiFirmu, onlineNactiRejstrik,
                     onlineNactiSablony, onlineNactiZobrazeni, onlineOtiskyNacti]
        .map(f => { try { return Promise.resolve(f()).catch(() => false); } catch (e) { return Promise.resolve(false); } });
      await Promise.all(znovu);
      onlineZprava(zprava);
      return true;
    } catch (e) {
      /* 409 „obnova už běží" (B28, 9. 9. 2026) není obecná chyba: server
       * říká, kdo a kdy obnovu zahájil, a panel nabídne dokončit ji, nebo
       * ji zahodit — bez toho by správce jen četl chybu a zkoušel to znovu. */
      if (e && e.data && e.data.kod === 'hesloSpravce') onlineZobrazeniHesloZapomen();
      if (e.stav === 409 && e.data && e.data.obnovaBezi) {
        o.bezici = e.data.obnovaBezi;
        o.hlaska = 'Obnova už běží: ' + e.message; o.hlaskaTyp = 'varovani';
      } else {
        o.hlaska = 'Obnova se neprovedla: ' + e.message; o.hlaskaTyp = 'varovani';
      }
      onlineOtiskyNacti().catch(() => false);
      return false;
    } finally { o.pracuje = false; render(); }
  });
}

/* Rozpracovaná obnova někoho jiného (nebo vlastní po výpadku prohlížeče):
 * 'konec' ji smí uzavřít jen ten, kdo ji zahájil (server vrátí 403 jinému);
 * 'zrusit' smí kterýkoli administrátor. V obou případech se rejstřík
 * přestaví a stav před obnovou zůstává v otisku. */
async function onlineObnovaBeziciDokonci() {
  const o = onlineObnovaStav();
  if (!o.bezici || o.pracuje) return false;
  o.pracuje = true; render();
  try {
    const d = await onlineApi('/api/obnova', { faze: 'konec', obnovaId: o.bezici.obnovaId });
    o.bezici = null; o.hlaska = ''; o.nahled = null;
    o.posledni = { kdy: new Date().toISOString(), souhrn: d.souhrn || {}, otiskPred: d.otiskPred || '',
      zprava: 'Rozpracovaná obnova dokončena (' + (d.davek || 0) + ' dávek), rejstřík přestavěn. ' + (d.upozorneni || []).join(' ') };
    onlineZprava(o.posledni.zprava);
    await Promise.all([onlineNactiRejstrik, onlineOtiskyNacti].map(f => Promise.resolve(f()).catch(() => false)));
    return true;
  } catch (e) {
    o.hlaska = (e.stav === 403 ? 'Rozpracovanou obnovu může dokončit jen ten, kdo ji zahájil (' + o.bezici.kdo + '). Můžete ji zahodit. '
      : 'Dokončení se nepovedlo: ') + (e.stav === 403 ? '' : e.message);
    o.hlaskaTyp = 'varovani';
    return false;
  } finally { o.pracuje = false; render(); }
}
async function onlineObnovaBeziciZahod() {
  const o = onlineObnovaStav();
  if (!o.bezici || o.pracuje) return false;
  if (!await potvrd('Zahodit rozpracovanou obnovu (' + o.bezici.kdo + ')?\n\nCo už stihla zapsat, zůstane zapsané; rejstřík se přestaví '
    + 'a stav před obnovou zůstává v otisku ' + o.bezici.otiskPred + '.')) return false;
  o.pracuje = true; render();
  try {
    const d = await onlineApi('/api/obnova', { faze: 'zrusit', obnovaId: o.bezici.obnovaId });
    o.bezici = null; o.hlaska = (d.upozorneni || []).join(' '); o.hlaskaTyp = '';
    await Promise.all([onlineNactiRejstrik, onlineOtiskyNacti].map(f => Promise.resolve(f()).catch(() => false)));
    return true;
  } catch (e) {
    if (e.stav === 404) { o.bezici = null; o.hlaska = 'Rozpracovaná obnova už neexistuje — můžete pokračovat.'; o.hlaskaTyp = ''; return true; }
    o.hlaska = 'Zahození se nepovedlo: ' + e.message; o.hlaskaTyp = 'varovani';
    return false;
  } finally { o.pracuje = false; render(); }
}

/* RUČNÍ SMAZÁNÍ OTISKU „PŘED OBNOVOU" (O-K9 #527, nález K9-I3, výchozí
 * volba koordinace). Otisky stavu před obnovou retence maže až po 6 měsících
 * (#529, nejnovější nikdy); každá obnova velké databáze ale nechá v Netlify
 * ~80 MB. Dřív je jde smazat jen tady, po jednom, s heslem správce — server
 * odmítne, když zrovna běží obnova. */
async function onlineOtiskPredObnovouSmaz() {
  const o = onlineObnovaStav();
  const klic = String(o.otiskDen || '');
  if (!jeAdminOnline() || o.pracuje || !/-pred-obnovou$/.test(klic)) return false;
  const ano = await potvrd('Smazat otisk ' + klic + ' (stav databáze před obnovou)?\n\nJe to cesta zpátky k obnově, která ho pořídila. '
    + 'Smazání je nevratné — ze serveru zmizí celý i se všemi částmi. Ostatní zálohy zůstanou.',
    { nadpis: 'Smazat otisk před obnovou', ano: 'Ano, smazat', ne: 'Zpět' });
  if (!ano) return false;
  const hesloSpravce = await dotazHeslo('Smazání otisku před obnovou je nevratné. Potvrďte ho svým heslem '
    + '(tím, kterým se přihlašujete do aplikace).', { nadpis: 'Potvrzení heslem správce' });
  if (!hesloSpravce) return false;
  o.pracuje = true; render();
  try {
    const d = await onlineApi('/api/zaloha_vynuceno', { akce: 'smazat-pred-obnovou', klic, hesloSpravce });
    if (d && Array.isArray(d.otisky)) ONLINE_STAV.otisky = d.otisky;
    const dalsi = (ONLINE_STAV.otisky || [])[0];
    o.otiskDen = dalsi ? dalsi.den : '';
    o.nahled = null;
    o.hlaska = 'Otisk ' + klic + ' je smazaný.'; o.hlaskaTyp = '';
    return true;
  } catch (e) {
    o.hlaska = 'Otisk se nesmazal: ' + e.message; o.hlaskaTyp = 'varovani';
    return false;
  } finally { o.pracuje = false; render(); }
}

function renderOnlineObnova() {
  const o = onlineObnovaStav();
  if (!o.otevreno || !jeAdminOnline()) return '';
  const dis = o.pracuje ? 'disabled' : '';
  const otisky = ONLINE_STAV.otisky || [];
  const popisOtisku = (x) => x.den + ' · '
    + (/pred-obnovou/.test(x.zdroj) ? 'stav před obnovou' : /-auto$/.test(x.den) ? 'při přihlášení'
      : /vynuc/.test(x.zdroj) ? 'ručně' : 'noční')
    + ' · ' + onlinePocetText(x.pocetZakazek) + ', ' + onlineSklon(x.pocetUctu, 'účet', 'účty', 'účtů');
  const volby = otisky.map(x => `<option value="${esc(x.den)}" ${x.den === o.otiskDen ? 'selected' : ''}>${esc(popisOtisku(x))}</option>`).join('');
  /* O-K9 #527 (K9-I3): ruční smazání vybraného otisku „před obnovou" */
  const smazPred = o.zdrojTyp === 'otisk' && /-pred-obnovou$/.test(String(o.otiskDen || ''))
    && ONLINE_STAV.zalohySmi && ONLINE_STAV.zalohySmi.smazatPredObnovou
    ? ` <button class="mini" id="online-smazat-pred-obnovou" onclick="onlineOtiskPredObnovouSmaz()" ${dis}
         title="smaže tento otisk stavu před obnovou (cesta zpátky) — jen ručně a s vaším heslem; nevratné">Smazat tento otisk…</button>` : '';
  const zdrojTelo = o.zdrojTyp === 'otisk'
    ? (otisky.length
      ? `<select onchange="onlineObnovaZmena('otiskDen', this.value)" ${dis}>${volby}</select>${smazPred}`
      : `<span class="note">${ONLINE_STAV.otiskyNacteno
        ? 'Na serveru zatím žádný otisk není – pořiďte ho tlačítkem „Zálohovat teď".' : 'Zjišťuje se…'}</span>`)
    : `<input type="file" accept=".json,.gz,application/json,application/gzip" onchange="onlineObnovaSoubor(event)" ${dis}>
       ${o.souborJmeno ? `<span class="note">${esc(o.souborJmeno)}${o.soubor && o.soubor.porizena
    ? ' · pořízena ' + esc(new Date(o.soubor.porizena).toLocaleString('cs-CZ')) : ''}${o.soubor && o.soubor.zdroj
    ? ' · z webu ' + esc(o.soubor.zdroj) : ''}</span>` : ''}`;
  const casti = OBNOVA_CASTI.map(([k, l]) =>
    `<label style="display:inline-block;margin-right:12px"><input type="checkbox" ${o.casti[k] ? 'checked' : ''} ${dis}
       onchange="onlineObnovaCast('${k}', this.checked)"> ${esc(l)}</label>`).join('');
  const hlaska = (o.hlaska ? `<div class="${zapisTridaHlasky(o.hlaskaTyp)}">${esc(o.hlaska)}</div>` : '')
    + (o.bezici ? `<div class="note" id="online-obnova-bezici" style="border-left:3px solid #f0b429;padding-left:8px">
        <b>Rozpracovaná obnova:</b> zahájil ${esc(o.bezici.kdo)} ${esc(new Date(o.bezici.zacatek).toLocaleString('cs-CZ'))},
        zapsáno ${+o.bezici.davek || 0} dávek, stav před ní v otisku ${esc(o.bezici.otiskPred || '')}.
        <div class="btns" style="margin-top:6px">
          <button onclick="onlineObnovaBeziciDokonci()" ${dis} title="přestaví rejstřík a obnovu uzavře — jen ten, kdo ji zahájil">Dokončit rozpracovanou</button>
          <button onclick="onlineObnovaBeziciZahod()" ${dis} title="zahodí token rozpracované obnovy; co se stihlo zapsat, zůstává">Zahodit rozpracovanou</button>
        </div></div>` : '');
  let nahled = '';
  if (o.nahled) {
    const n = o.nahled;
    const td = 'style="padding:2px 8px;border-bottom:1px solid #ddd"';
    const radky = OBNOVA_CASTI.filter(([k]) => n.casti && n.casti[k]).map(([k, l]) => {
      const b = n.casti[k];
      return `<tr><td ${td}>${esc(l)}</td><td ${td}>${esc(b.nove)}</td><td ${td}>${esc(b.prepsane)}</td><td ${td}>${esc(b.bezeZmeny)}</td><td ${td}>${esc(b.preskocene)}</td></tr>`;   // NN B256
    }).join('');
    const duvody = [], poznamky = [];
    OBNOVA_CASTI.forEach(([k, l]) => {
      const b = n.casti && n.casti[k];
      if (b) b.duvody.forEach(d => duvody.push(l + ' – ' + d.klic + ': ' + d.duvod));
      if (b && b.poznamky) b.poznamky.forEach(t => poznamky.push(l + ': ' + t));   // #529: neutrální, ne „přeskočeno"
    });
    /* #529 (C): rejstřík = zakázky na serveru teď + nové ze zálohy (obnova nic
     * nemaže, takže zakázky jen na serveru v něm zůstanou) */
    const rj = n.rejstrik;
    const rejText = rj ? '; rejstřík by pak měl ' + onlinePocetText(rj.zakazek)
      + (typeof rj.existujicich === 'number' ? ' (na serveru teď ' + esc(rj.existujicich) + ', nových ze zálohy ' + esc(rj.zakazek - rj.existujicich)
        + ' — obnova nic nemaže, zakázky, které má jen server, zůstanou)' : '') : '';
    const s = onlineObnovaSouhrn(n);
    nahled = `<table style="margin-top:8px;border-collapse:collapse"><thead><tr><th ${td}>Část</th><th ${td}>Nové</th><th ${td}>Přepsané</th><th ${td}>Beze změny</th><th ${td}>Přeskočené</th></tr></thead>
      <tbody>${radky}</tbody></table>
      <div class="note">Zdroj: ${esc(n.zdroj.typ === 'otisk' ? 'otisk ' + n.zdroj.klic : 'soubor')}${n.zdroj.porizena
    ? ', pořízen ' + esc(new Date(n.zdroj.porizena).toLocaleString('cs-CZ')) : ''}${n.zdroj.web ? ' na ' + esc(n.zdroj.web) : ''}.
        Zapsalo by se ${esc(s.nove + s.prepsane)} záznamů, ${esc(s.preskocene)} se přeskočí${rejText}${n.davek > 1
    ? '; soubor se pošle po ' + esc(n.davek) + ' dávkách' : ''}.</div>
      ${poznamky.length ? `<div class="note" id="online-obnova-poznamky">${poznamky.map(esc).join('<br>')}</div>` : ''}
      ${duvody.length ? `<div class="note" style="border-left:3px solid #f0b429;padding-left:8px"><b>Přeskočené a proč:</b><br>${duvody.slice(0, 20).map(esc).join('<br>')}${duvody.length > 20
    ? '<br>… a dalších ' + (duvody.length - 20) : ''}</div>` : ''}
      ${(o.rezim === 'doplnit' && duvody.some(d => /doplnit/.test(d)))
    ? `<div class="note">⚠ Režim <b>doplnit</b> nenahrazuje nic, co na serveru už je — ceník, firemní údaje, matici
        zobrazení ani existující zakázky. Má-li platit obsah zálohy, zvolte <b>přepsat</b> a náhled zopakujte.</div>` : ''}
      ${(n.upozorneni || []).map(u => `<div class="note">⚠ ${esc(u)}</div>`).join('')}`;
  }
  return `<div id="online-obnova" style="margin-top:12px;border-top:1px solid #ddd;padding-top:10px">
    <b>Obnova ze zálohy</b>
    <div class="note">Opak zálohy: zapíše obsah zálohy do online databáze. Nejdřív náhled (nic nezapíše),
      teprve pak obnova. Před obnovou se pořídí otisk současného stavu, uzamčené (odeslané) nabídky se
      nepřepíšou a nic se nemaže. Účty a podpisy jdou obnovit jen ze serverového otisku – stažený soubor otisky
      hesel nenese a dá se upravit v editoru; smazané účty obnova neoživí a stav účtu (aktivní / archiv) drží server.</div>
    <div class="row" style="margin-top:8px"><label>Zdroj</label>
      <label><input type="radio" name="obnovaZdroj" ${o.zdrojTyp === 'otisk' ? 'checked' : ''} ${dis}
        onchange="onlineObnovaZmena('zdrojTyp', 'otisk')"> otisk na serveru</label>
      <label style="margin-left:10px"><input type="radio" name="obnovaZdroj" ${o.zdrojTyp === 'soubor' ? 'checked' : ''} ${dis}
        onchange="onlineObnovaZmena('zdrojTyp', 'soubor')"> stažený soubor</label></div>
    <div class="row">${zdrojTelo}</div>
    <div class="row"><label>Režim</label>
      <label><input type="radio" name="obnovaRezim" ${o.rezim === 'doplnit' ? 'checked' : ''} ${dis}
        onchange="onlineObnovaZmena('rezim', 'doplnit')"> doplnit (jen co na serveru chybí)</label>
      <label style="margin-left:10px"><input type="radio" name="obnovaRezim" ${o.rezim === 'prepsat' ? 'checked' : ''} ${dis}
        onchange="onlineObnovaZmena('rezim', 'prepsat')"> přepsat (vše ze zálohy přes stávající)</label></div>
    <div class="row"><label>Části</label><div>${casti}</div></div>
    ${hlaska}
    ${o.posledni ? `<div class="note" id="online-obnova-posledni">Poslední obnova ${esc(new Date(o.posledni.kdy).toLocaleString('cs-CZ'))}:
      ${esc(o.posledni.zprava)}</div>` : ''}
    <div class="btns" style="margin-top:8px">
      <button onclick="onlineObnovaNahled()" ${(!onlineObnovaPripraveno() || o.pracuje) ? 'disabled' : ''}>Zobrazit náhled</button>
      <button class="primary" onclick="onlineObnovaProved()" ${(!o.nahled || o.pracuje) ? 'disabled' : ''}
        title="${o.nahled ? 'zapíše přesně to, co ukazuje náhled' : 'nejdřív zobrazte náhled'}">Obnovit databázi</button>
      <button onclick="onlineObnovaOtevri()" ${dis}>Zavřít</button>
    </div>
    ${nahled}
  </div>`;
}

/* ---------- karta na záložkách Ceník (jen administrátor) ---------- */

function renderOnlineCenikKarta() {
  if (!onlineMozne() || !ONLINE_STAV.bezi) return '';
  const stav = !ONLINE_STAV.ja
    ? 'Nepřihlášen – online ceník se načte po přihlášení (Nastavení → Databáze a zálohy).'
    : (ONLINE_STAV.db
      ? 'Online ' + programSouhrn(ONLINE_STAV.db)
      + (ONLINE_STAV.cenikPouzit ? ' · právě platí v aplikaci' : ' · v aplikaci teď platí ceník ze složky')
      : 'Online databáze programu zatím není – založí se prvním zveřejněním.');
  const tlacitka = ONLINE_STAV.ja
    ? `<button class="primary" onclick="onlineZverejni()" ${ONLINE_STAV.pracuje ? 'disabled' : ''}>Zveřejnit ceník této varianty online</button>
       <button onclick="onlineNactiProgram().then(function(){render()})">Načíst online znovu</button>` : '';
  return card('Online ceník programu',
    `<div class="note" style="margin-top:0">${esc(stav)}</div>
     <div class="btns" style="margin-top:10px">${tlacitka}</div>
     <div class="note">Zveřejnění online je totéž co zveřejnění do složky – verzuje se stejným
       mechanismem, starší verze zůstávají v historii a rozpracované nabídky všech přihlášených se
       přepočítají. Dokud je připojená složka <code>_DB</code>, má v aplikaci přednost; bez ní platí
       online verze.</div>`);
}

/* ---------- overlay: zakázky online ---------- */

function otevriOnline() {
  onlineNactiRejstrik().then(() => renderOnlinePanel());
  renderOnlinePanel();
  const o = document.getElementById('online-overlay');
  if (o) o.style.display = 'flex';
}

/* Je okno Zakázky online vidět? (#915 ZL3) */
function onlineOknoOtevrene() {
  if (typeof document === 'undefined') return false;
  const o = document.getElementById('online-overlay');
  return !!(o && o.style && o.style.display === 'flex');
}

function zavriOnline() {
  const o = document.getElementById('online-overlay');
  if (o) o.style.display = 'none';
}

function onlineHledatSet(v) {
  ONLINE_STAV.hledat = v;
  renderOnlineZakTelo();
}

/* Hlavička seznamu zakázek. Jedna pro obě místa, kde se seznam kreslí
 * (okno „Zakázky online" a vyhledávání v Přehledu cenových nabídek) — jinak
 * by se sloupce mezi nimi rozešly.
 *
 * Obchodník stojí od 21. 8. 2026 večer na KONCI řádku (zadání J. V.):
 * uprostřed rozrážel čísla a data, podle kterých se zakázka hledá nejčastěji. */
function onlineHlavickaZakazek(vyber) {
  return `<tr>${vyber ? '<th style="width:28px"></th>' : ''}
      <th style="text-align:left">Číslo</th><th style="text-align:left">Akce</th>
      <th style="text-align:left">Zákazník</th>
      <th>Druh</th><th>Datum</th><th>Variant</th>
      <th>Odesláno</th><th>Uloženo</th>
      <th style="text-align:left" title="kdo zakázku založil">Obchodník</th>
      <th></th></tr>`;
}

/* Klik na ŘÁDEK otevře zakázku (22. 8. 2026, zadání J. V.: „při kliku na
 * vybranou nabídku potřebuji, aby se zobrazily její detaily a varianty
 * v následujících sekcích"). Otevření naplní souhrn řídící varianty
 * i seznam kalkulací pod hledáním — jsou to živé pohledy na otevřenou
 * zakázku. Kliky na zaškrtávátko, tlačítko nebo políčko se nehijackují
 * a neuložené změny hlídá onlineOtevri (ptá se, nic nezahazuje samo). */
function prehledRadekOtevri(ev, soubor) {
  const cil = ev && ev.target;
  if (cil && /^(INPUT|BUTTON|SELECT|A|LABEL)$/.test(cil.tagName)) return;
  onlineOtevri(soubor);
}

/* SLOUPEC AKCE: ADRESA NAHOŘE (D7, rozhodnutí J. V. 19. 11. 2026).
 * Obchodníci zakázku poznávají podle místa stavby, ne podle popisu akce:
 * tučně adresa, pod ní šedě název akce. Bez adresy zůstane jen název akce
 * (tučně, ať řádky vypadají stejně). Hledání ani řazení se nemění — čtou
 * tatáž pole rejstříku. Jedna funkce pro seznam online i seznam ve složce. */
function rejstrikAkceBunka(z) {
  const adresa = String((z && z.adresa) || '').trim();
  const akce = String((z && z.nazevAkce) || '').trim();
  if (!adresa) return `<b class="rejstrik-hlavni">${esc(akce || '—')}</b>`;
  return `<b class="rejstrik-hlavni rejstrik-adresa">${esc(adresa)}</b>${akce
    ? `<div class="rejstrik-akce" style="font-size:11px;color:#6b7686">${esc(akce)}</div>` : ''}`;
}

function onlineRadekZakazky(z, vyber) {
  const otevrena = z.soubor === ONLINE_STAV.soubor;
  const odeslane = z.odeslane ? `<span title="odeslané (vytištěné) nabídky">🔒 ${z.odeslane}</span>` : '';
  /* Obchodník = autor zakázky (21. 8. 2026, zadání J. V.). Jméno chodí
   * z rejstříku; server ho doplňuje z účtů, takže e-mail zůstane jen tam,
   * kde účet jméno vyplněné nemá — nic se nevymýšlí. */
  const kdo = (typeof uloObchodnik === 'function') ? uloObchodnik(z) : (z.autor || '—');
  const druh = (typeof uloDruhZakazky === 'function') ? uloDruhZakazky(z) : '';
  /* Zahraniční zakázka nese štítek (#181) — tuzemská ne, ta je výchozí. */
  const rada = z.rada === 'zahr'
    ? ' <span class="rada-stitek" title="počítáno zahraničním ceníkem">Zahraničí</span>' : '';
  /* Víc šachet řídící varianty (VS-E6 #596) — jen se zapnutou funkcí. */
  const vsText = (typeof uloRejstrikSachtyText === 'function' && typeof viceSachetZapnuto === 'function' && viceSachetZapnuto())
    ? uloRejstrikSachtyText(z) : '';
  const sachty = vsText ? ` <span class="pill vs-stitek" title="víc šachet v řídící variantě">${esc(vsText)}</span>` : '';
  /* Víc zákazníků (VZ-E6 #606) — štítek „3 zákazníci" u zákazníka, jen se
   * zapnutou funkcí; v titulku názvy ostatních zákazníků (rejstřík ceny nenese). */
  const vzText = (typeof uloRejstrikZakazniciText === 'function' && typeof viceZakaznikuZapnuto === 'function' && viceZakaznikuZapnuto())
    ? uloRejstrikZakazniciText(z) : '';
  const zakaznici = vzText ? ` <span class="pill vz-stitek" title="${esc('Zákazníci zakázky: ' + z.zakaznici.map(x => x.nazev).join(', '))}">${esc(vzText)}</span>` : '';
  const chk = vyber
    ? `<td><input type="checkbox" ${onlineVybrano(z.soubor) ? 'checked' : ''}
        onchange="onlineVyberPrepni('${escJs(z.soubor)}', this.checked)"
        title="vybrat ke smazání"></td>` : '';
  return `<tr class="${otevrena ? 'aktivni' : ''} radek-klik" onclick="prehledRadekOtevri(event, '${escJs(z.soubor)}')"
    title="kliknutím otevřete zakázku — souhrn a varianty se ukážou v sekcích níž">${chk}
    <td style="text-align:left">${esc(z.cislo || '(bez čísla)')}</td>
    <td style="text-align:left;white-space:normal">${rejstrikAkceBunka(z)}</td>
    <td style="text-align:left;white-space:normal">${esc(z.objednatel || '—')}${zakaznici}</td>
    <td><span class="pill mut">${esc(druh)}</span>${rada}${sachty}${typeof pdVazbaRejstrikStitek === 'function' ? pdVazbaRejstrikStitek(z) : ''}${typeof pnUiRejstrikStitek === 'function' ? pnUiRejstrikStitek(z) : ''}</td>
    <td>${esc(z.datum || '')}</td>
    <td>${z.variant}</td>
    <td>${odeslane}</td>
    <td>${esc((z.upraveno || '').slice(0, 16).replace('T', ' '))}</td>
    <td style="text-align:left;white-space:normal">${esc(kdo)}</td>
    <td><button class="mini" onclick="onlineOtevri('${escJs(z.soubor)}', { prepnout: true })"
      title="načíst zakázku a přejít na její kalkulaci">Otevřít</button></td>
  </tr>`;
}

/* ============================================================
 * VYHLEDÁVÁNÍ NABÍDEK v záložce Přehled cenových nabídek
 * (21. 8. 2026 večer, zadání J. V.: „uprav hlavičku tak, aby primárně
 * sloužila k vyhledávání nabídek OCK nebo PROJ").
 *
 * Do té doby začínala záložka kartou „Zakázka – hlavička OCK" — týmiž poli,
 * která jsou v liště nad kalkulací. Kdo hledal starší nabídku, musel otevřít
 * okno „Zakázky online" o dvě karty níž. Teď je hledání první věcí na
 * stránce a okno zůstává, kde bylo (nic se nemaže).
 *
 * Tělo se překresluje SAMO O SOBĚ (renderPrehledHledaniTelo), ne globálním
 * render() — hledá se při psaní a kurzor by z políčka po prvním písmenu
 * vyskočil. Stejná úvaha jako u seznamu variant (seznam_ui.js).
 * ============================================================ */

function prehledHledatSet(v) { ONLINE_STAV.prehled.hledat = v; renderPrehledHledaniTelo(); }
function prehledDruhSet(v) { ONLINE_STAV.prehled.druh = v; renderPrehledHledaniTelo(); }

function prehledNabidky() {
  const p = ONLINE_STAV.prehled;
  const radky = (typeof uloHledej === 'function')
    ? uloHledej(ONLINE_STAV.rejstrik, p.hledat) : (ONLINE_STAV.rejstrik || []);
  if (p.druh === 'vse') return radky;
  return radky.filter(z => uloDruhZakazky(z) === p.druh);
}

/* ---------- hromadný výběr a mazání (21. 8. 2026, jen administrátor) ----------
 *
 * Zadání J. V.: „do přehledu cenových nabídek přidej možnost hromadného
 * vybírání a mazání pro administrátora."
 *
 * Výběr žije v paměti okna, ne v datech — je to volba, ne vlastnost zakázky.
 * Maže se PO JEDNÉ (server neumí a nemá umět dávku): když jedna zakázka
 * selže, ostatní se tím nezruší a v hlášce je vidět, která zůstala. */
/* ---------- našeptávání ve vyhledávání (22. 8. 2026, zadání J. V.) ----------
 *
 * PRVNÍ VERZE byla nativní <datalist> — jenže Chrome u něj nabídku
 * spolehlivě NEZUŽUJE při dalším psaní (hlášeno J. V. týž den: „teď bere
 * v úvahu jen první písmeno"). Proto vlastní malý našeptávač: filtruje
 * TOUTÉŽ logikou jako samotné hledání (uloSlova/uloNorm — bez diakritiky,
 * každé napsané slovo musí sedět), takže co našeptávač nabídne, to hledání
 * opravdu najde. Nabízí se nejvýš 10 hodnot; vybírá se myší (mousedown,
 * aby předběhl blur), Esc nebo klik jinam nabídku schová. */
function naseptavacHodnoty() {
  const videno = {};
  const hodnoty = [];
  (ONLINE_STAV.rejstrik || []).forEach(z => {
    /* Adresa stavby (P15 / K16-N85): co hledání najde, to má našeptávač nabídnout. */
    [z.cislo, z.nazevAkce, z.adresa, z.objednatel,
      (typeof uloObchodnik === 'function' ? uloObchodnik(z) : z.autorJmeno)].forEach(h => {
      const t = String(h || '').trim();
      if (!t || t === '—' || videno[t.toLowerCase()]) return;
      videno[t.toLowerCase()] = true;
      hodnoty.push(t);
    });
  });
  return hodnoty;
}

function naseptavacFiltr(dotaz) {
  const slova = (typeof uloSlova === 'function') ? uloSlova(dotaz) : [];
  if (!slova.length) return [];
  return naseptavacHodnoty().filter(h => {
    const t = uloNorm(h);
    /* Hodnota, kterou už uživatel napsal celou (doslova, jen na velikosti
     * písmen nezáleží), se nenabízí — překážela by nad výsledky. Porovnává
     * se BEZ očisty diakritiky: kdo napsal „sachta", tomu se „Šachta"
     * nabídnout má. */
    return h.toLowerCase() !== String(dotaz).trim().toLowerCase()
      && slova.every(x => t.indexOf(x) >= 0);
  }).slice(0, 10);
}

/* Vykreslení nabídky pod políčkem. `cil` říká, kterému hledání vybraná
 * hodnota patří ('prehled' | 'online'). */
function naseptavacKresli(boxId, dotaz, cil) {
  const el = document.getElementById(boxId);
  if (!el) return;
  const n = naseptavacFiltr(dotaz);
  if (!n.length) { el.style.display = 'none'; el.innerHTML = ''; return; }
  el.innerHTML = n.map(h => `<div class="nasept-radek"
    onmousedown="naseptavacVyber('${cil}', '${escJs(h)}')">${esc(h)}</div>`).join('');
  el.style.display = '';
}

function naseptavacSchovej(boxId) {
  /* Odloženě — kliknutí na řádek nabídky (mousedown) musí stihnout doběhnout
   * dřív, než blur políčka nabídku schová. */
  setTimeout(() => {
    const el = document.getElementById(boxId);
    if (el) { el.style.display = 'none'; }
  }, 150);
}

function naseptavacVyber(cil, hodnota) {
  if (cil === 'prehled') {
    const inp = document.querySelector('#page-zakazka input.seznam-hledat');
    if (inp) inp.value = hodnota;
    prehledHledatSet(hodnota);
    naseptavacSchovej('naseptBoxPrehled');
  } else {
    const inp = document.getElementById('onlineZakHledat');
    if (inp) inp.value = hodnota;
    onlineHledatSet(hodnota);
    naseptavacSchovej('naseptBoxOnline');
  }
}

function onlineVybrano(soubor) { return (ONLINE_STAV.prehled.vybrane || []).indexOf(soubor) >= 0; }

function onlineVyberPrepni(soubor, zap) {
  const v = ONLINE_STAV.prehled.vybrane || (ONLINE_STAV.prehled.vybrane = []);
  const i = v.indexOf(soubor);
  if (zap && i < 0) v.push(soubor);
  if (!zap && i >= 0) v.splice(i, 1);
  renderPrehledHledaniTelo();
}

function onlineVyberVse(zap) {
  const videt = prehledNabidky().map(z => z.soubor);
  ONLINE_STAV.prehled.vybrane = zap ? videt : [];
  renderPrehledHledaniTelo();
}

function onlineVyberZrus() { ONLINE_STAV.prehled.vybrane = []; renderPrehledHledaniTelo(); }

async function onlineSmazVybrane() {
  if (!jeAdminOnline()) { onlineZprava('Mazat zakázky smí jen administrátor.', 'varovani'); render(); return; }
  const vybrane = (ONLINE_STAV.prehled.vybrane || []).slice();
  if (!vybrane.length) return;
  const zaznamy = (ONLINE_STAV.rejstrik || []).filter(z => vybrane.indexOf(z.soubor) >= 0);
  const odeslanych = zaznamy.reduce((a, z) => a + (z.odeslane || 0), 0);
  const seznam = zaznamy.slice(0, 12).map(z => '• ' + (z.cislo || '(bez čísla)')
    + (z.nazevAkce ? ' — ' + z.nazevAkce : '')).join('\n')
    + (zaznamy.length > 12 ? '\n• … a další ' + (zaznamy.length - 12) : '');
  /* K54-N1 (revize Fable N6): je-li mezi vybranými právě otevřená kalkulace,
   * potvrzení řekne předem, že se zavře (a s ní neuložené změny). */
  /* K54-N1 (#750, J. V. 24. 11. 2026): otevřená kalkulace, která se právě
   * smazala, se hned ZAVŘE (prázdná Nová zakázka, jako tlačítko Nová zakázka).
   * Do v24.11.1 ji aplikace v paměti držela dál a jen „zapomněla“, kam patří —
   * první uložení ji pak na serveru založilo znovu ze staré kopie. */
  const otevrena = ONLINE_STAV.soubor && vybrane.indexOf(ONLINE_STAV.soubor) >= 0 ? ONLINE_STAV.soubor : '';
  const zaznamOtevrene = otevrena ? zaznamy.find(z => z.soubor === otevrena) : null;
  const cisloOtevrene = String((zaznamOtevrene && zaznamOtevrene.cislo) || (ZAK && ZAK.cislo) || otevrena || '').trim();
  const vetaOtevrena = otevrena
    ? '\n\nMezi vybranými je právě otevřená kalkulace ' + cisloOtevrene + ' — po smazání se zavře'
      + ((typeof historieNeulozeno === 'function' && historieNeulozeno()) ? ' a její neuložené změny se ztratí.' : '.')
    : '';
  if (!await potvrd('Opravdu smazat ' + vybrane.length + ' '
    + (vybrane.length === 1 ? 'zakázku' : (vybrane.length < 5 ? 'zakázky' : 'zakázek')) + ' z databáze?\n\n'
    + seznam + '\n\nSmazané zakázky jsou pryč i s historií cen a variant. '
    + 'Vrátit je jde jen ze zálohy databáze.' + vetaOtevrena)) return;
  /* Druhé potvrzení JEN tam, kde v zakázce leží vytištěná nabídka. */
  let iOdeslane = false;
  if (odeslanych) {
    if (!await potvrd('Pozor: ve výběru je ' + odeslanych + ' ODESLANÁ (vytištěná) nabídka.\n\n'
      + 'Odeslaná nabídka je doklad o tom, co odešlo zákazníkovi. Opravdu smazat i ji?')) return;
    iOdeslane = true;
  }
  /* K54-N1 (revize Fable N7): naplánovaný autosave otevřené kalkulace se zruší
   * a rozběhnuté uložení se nechá doběhnout — jeho odpověď by jinak dorazila
   * až po zavření a zapsala jméno a razítko do nové prázdné zakázky. */
  if (otevrena) {
    if (ONLINE_STAV.timer) { clearTimeout(ONLINE_STAV.timer); ONLINE_STAV.timer = null; }
    if (ONLINE_STAV.ukladaBeh) { try { await ONLINE_STAV.ukladaBeh; } catch (e) { /* výsledek uložení tu nerozhoduje */ } }
  }
  ONLINE_STAV.pracuje = true; render();
  const nepovedlo = [];
  let hotovo = 0;
  let otevrenaSmazana = false;
  const dalsi = (i) => {
    if (i >= vybrane.length) return Promise.resolve();
    const s = vybrane[i];
    return onlineApi('/api/zakazky?soubor=' + encodeURIComponent(s)
      + (iOdeslane ? '&ismazatOdeslane=1' : ''), null, 'DELETE')
      .then(() => { hotovo++; if (otevrena && s === otevrena) otevrenaSmazana = true; })
      .catch(e => { nepovedlo.push(s + ' (' + e.message + ')'); })
      .then(() => dalsi(i + 1));
  };
  dalsi(0).then(() => {
    ONLINE_STAV.prehled.vybrane = [];
    /* Zavírá se jen opravdu smazaná a jen pokud je pořád otevřená ta, která
     * byla otevřená při potvrzení. Bez dotazu na neuložené změny — kalkulace
     * už v databázi není a uložit ji znovu nejde (server ji odmítne). */
    if (otevrenaSmazana && ONLINE_STAV.soubor === otevrena) {
      zakNovaZakazkaProved({ bezPrepnuti: true });
      /* Revize Fable N1/N2: krok Zpět ani záloha v prohlížeči smazanou nevrátí. */
      historieZapomen(otevrena, cisloOtevrene);
    }
    return onlineNactiRejstrik();
  }).then(() => {
    const souhrn = nepovedlo.length
      ? ('Smazáno ' + hotovo + ', nepovedlo se: ' + nepovedlo.join('; '))
      : ('Smazáno ' + hotovo + ' '
        + (hotovo === 1 ? 'zakázka' : (hotovo < 5 ? 'zakázky' : 'zakázek')) + '.');
    onlineZprava(otevrenaSmazana
      ? ('Kalkulace ' + cisloOtevrene + ' byla smazána.' + (hotovo > 1 || nepovedlo.length ? ' ' + souhrn : ''))
      : souhrn, nepovedlo.length ? 'varovani' : '');
  }).then(() => { ONLINE_STAV.pracuje = false; render(); });
}

function renderPrehledHledaniTelo() {
  const el = document.getElementById('prehledHledaniTelo');
  if (!el) return;
  const radky = prehledNabidky();
  /* Hromadný výběr a „Smazat vybrané…" jen tomu, kdo smí mazat PODLE
   * ZOBRAZENÍ — v rolovém náhledu „Obchodník" je administrátor pořád
   * administrátorem serveru, ale tlačítko obchodníkovi nepatří (P16 / K16-N89). */
  const vyber = jeAdminOnline() && smiZobrazit('uloziste.mazani');
  const vybranych = (ONLINE_STAV.prehled.vybrane || []).length;
  const lista = vyber
    ? `<div class="prehled-vyber noprint">
        <label style="display:flex;align-items:center;gap:6px">
          <input type="checkbox" ${radky.length && vybranych === radky.length ? 'checked' : ''}
            onchange="onlineVyberVse(this.checked)"> vybrat vše (zobrazené)</label>
        <span class="note">${vybranych ? 'vybráno ' + vybranych : 'nic není vybráno'}</span>
        <button class="mini" ${vybranych ? '' : 'disabled'} onclick="onlineSmazVybrane()"
          title="smazat vybrané zakázky z databáze">Smazat vybrané…</button>
        <button class="mini" ${vybranych ? '' : 'disabled'} onclick="onlineVyberZrus()">Zrušit výběr</button>
      </div>` : '';
  el.innerHTML = lista + (radky.length
    ? `<div class="prehled-seznam"><table class="vartbl archtbl">${onlineHlavickaZakazek(vyber)}
        ${radky.map(z => onlineRadekZakazky(z, vyber)).join('')}</table></div>`
    : `<div class="seznam-prazdno">${(ONLINE_STAV.rejstrik || []).length
      ? 'Tomuhle hledání neodpovídá žádná nabídka.'
      : 'V databázi zatím není žádná uložená zakázka.'}</div>`);
  const p = document.getElementById('prehledHledaniPocet');
  if (p) p.textContent = radky.length + ' z ' + (ONLINE_STAV.rejstrik || []).length;
}

/* CN #727 (J. V. 23. 11. 2026): pole „Najít zakázku" do lišty NE — hledání
 * zůstává v okně Načíst zakázku / Zakázky online a v Přehledu cenových
 * nabídek, ale musí být VIDĚT, že nehledá jen podle čísla nabídky (obchodník
 * 21. 11. psal hledaný text do pole Číslo nabídky). Jeden text pro obě místa;
 * popisek nad polem, nápověda v bublině a příklad. Pole, ve kterých se hledá,
 * jsou tatáž jako v uloHledej (uloziste.js). */
const HLEDANI_TITULEK = 'Hledá se v čísle nabídky, názvu akce, adrese stavby, zákazníkovi (i dalších zákaznících zakázky), '
  + 'datu i jménu obchodníka. Stačí část slova, velikost písmen a diakritika nevadí; víc slov = všechna musí sedět. '
  + 'Při psaní se nabídka průběžně zužuje.';
function hledaniNapovedaHtml() {
  return `<div class="hledani-napoveda" style="margin:0 0 6px;font-size:13px">🔍 <b>Hledejte podle čísla nabídky,
    názvu akce, adresy stavby, zákazníka nebo obchodníka</b> — stačí část slova, diakritika nevadí.
    <span class="note">Např. „Vinohradská", „Novák", „0500" nebo „bytový dům Praha".</span></div>`;
}

function prehledHledaniKarta() {
  /* Ovládání se kreslí VŽDY, i bez přihlášení: jinak by záložka po odhlášení
   * (nebo při běhu ze souboru) začínala prázdnem a vypadala rozbitě.
   * Nepřihlášenému se jen nahoře řekne, proč je seznam prázdný. */
  const bezDb = (!onlineMozne() || !ONLINE_STAV.ja)
    ? `<div class="note" style="margin-top:0">Seznam uložených nabídek se načte po přihlášení
        k databázi (Nastavení → Databáze a zálohy). Otevřená zakázka a její varianty jsou vidět níž.</div>`
    : '';
  const p = ONLINE_STAV.prehled;
  const volba = (id, popis) => `<option value="${esc(id)}" ${p.druh === id ? 'selected' : ''}>${esc(popis)}</option>`;
  return card('Vyhledání nabídek',
    bezDb + `<div class="noprint">${hledaniNapovedaHtml()}</div><div class="seznam-ovladani noprint">
      <span class="nasept-wrap"><input type="search" class="seznam-hledat"
        placeholder="Hledat číslo, akci, adresu stavby, zákazníka, obchodníka…"
        title="${esc(HLEDANI_TITULEK)}"
        value="${esc(p.hledat)}" autocomplete="off"
        oninput="prehledHledatSet(this.value); naseptavacKresli('naseptBoxPrehled', this.value, 'prehled')"
        onfocus="naseptavacKresli('naseptBoxPrehled', this.value, 'prehled')"
        onblur="naseptavacSchovej('naseptBoxPrehled')"
        onkeydown="if(event.key==='Escape')naseptavacSchovej('naseptBoxPrehled')">
      <span class="nasept-box" id="naseptBoxPrehled" style="display:none"></span></span>
      <select onchange="prehledDruhSet(this.value)" title="druh nabídky">
        ${volba('vse', 'OCK i PROJ')}${volba('OCK', 'jen OCK')}${volba('PROJ', 'jen PROJ')}</select>
      <button class="mini" onclick="prehledHledatSet('');prehledDruhSet('vse')"
        title="zrušit hledání i filtr">Zrušit zúžení</button>
      <span class="sp"></span>
      <span class="note" id="prehledHledaniPocet"></span>
    </div>
    <div id="prehledHledaniTelo"></div>
    <div class="note">Seznam ukazuje pět řádků a dál se roluje. Druh se pozná podle přepínače
      <b>„jen projekce"</b> v zakázce; u starších zakázek podle čísla nabídky (OVP = projekce).
      Kliknutím na <b>Otevřít</b> se zakázka načte do aplikace — rozpracovanou práci si předtím uložte.</div>`);
}

/* Okno „Zakázky online" (tlačítko v Nastavení → Databáze). Kreslí týž seznam
 * jako vyhledávání v Přehledu, jen bez hromadného výběru — mazání patří na
 * jedno místo, aby se omylem neklikalo ve dvou různých oknech. */
function onlinePanelZakazky() {
  const radky = uloHledej(ONLINE_STAV.rejstrik, ONLINE_STAV.hledat);
  /* Tělo seznamu má vlastní obal (#onlineZakTelo) a při psaní se překresluje
   * JEN ono (onlineHledatSet) — kdyby se stavěl celý panel, políčko by při
   * každém písmenu přišlo o kurzor a našeptávač by zmizel. Stejný vzor jako
   * seznam variant (seznam_ui.js). */
  return `${hledaniNapovedaHtml()}<div class="seznam-ovladani">
      <span class="nasept-wrap"><input type="text" class="seznam-hledat" id="onlineZakHledat"
             placeholder="Hledat číslo, akci, adresu stavby, zákazníka, obchodníka…"
             title="${esc(HLEDANI_TITULEK)}"
             value="${esc(ONLINE_STAV.hledat)}" autocomplete="off"
             oninput="onlineHledatSet(this.value); naseptavacKresli('naseptBoxOnline', this.value, 'online')"
             onfocus="naseptavacKresli('naseptBoxOnline', this.value, 'online')"
             onblur="naseptavacSchovej('naseptBoxOnline')"
             onkeydown="if(event.key==='Escape')naseptavacSchovej('naseptBoxOnline')">
      <span class="nasept-box" id="naseptBoxOnline" style="display:none"></span></span>
      <span class="note" id="onlineZakPocet"></span>
    </div>
    <div id="onlineZakTelo"></div>
    <div class="note">Seznam se čte z rejstříku na serveru. <b>Mazat zakázky</b> jde od 21. 8. 2026
      v záložce <b>Přehled cenových nabídek</b> — hromadně a jen administrátorovi; smazaná zakázka
      je pryč i s historií cen a vrátit ji lze jen ze zálohy databáze.</div>`;
}

function renderOnlineZakTelo() {
  const el = document.getElementById('onlineZakTelo');
  if (!el) return;
  const radky = uloHledej(ONLINE_STAV.rejstrik, ONLINE_STAV.hledat);
  el.innerHTML = radky.length
    ? `<div class="tab-scroll" tabindex="0" aria-label="Seznam zakázek (roluje se)"><table class="vartbl archtbl">${onlineHlavickaZakazek(false)}
        ${radky.map(z => onlineRadekZakazky(z, false)).join('')}</table></div>`
    : `<div class="seznam-prazdno">${ONLINE_STAV.rejstrik.length
      ? 'Hledání „' + esc(ONLINE_STAV.hledat) + '" nic nenašlo.'
      : 'Online zatím není žádná zakázka. Uložte tu otevřenou tlačítkem „Uložit online".'}</div>`;
  const poc = document.getElementById('onlineZakPocet');
  if (poc) poc.textContent = radky.length + ' z ' + ONLINE_STAV.rejstrik.length;
}

/* KDO JE ONLINE (#ON, J. V. 19. 11. 2026). Údaje posílá server jen
 * správci ve výpisu účtů: `online` (aktivita v posledních 5 minutách bez
 * pozdějšího odhlášení — počítá server), `posledniAktivita` a `odhlaseni`.
 * Zelená tečka = online; text relativně, přesný čas v `title`. Starší
 * server bez údajů → „—" a žádná tečka. */
function onlineUzAktivitaBunka(u) {
  const kdy = String(u.posledniAktivita || '');
  const presne = formatCasPresny(kdy);
  const odhl = formatCasPresny(String(u.odhlaseni || ''));
  const title = (presne ? 'Naposledy aktivní ' + presne : 'Zatím bez zaznamenané aktivity')
    + (odhl ? ' · odhlášen(a) ' + odhl : '');
  const tecka = u.online === true
    ? '<span class="uz-online" style="color:#1a7f37;font-size:1.1em" aria-label="online">●</span> ' : '';
  return `<td class="uz-aktivita" style="text-align:left;white-space:nowrap" title="${esc(title)}">${tecka}${esc(formatNaposledy(kdy, Date.now()))}${u.online === true ? ' <span class="note" style="margin:0;display:inline">online</span>' : ''}</td>`;
}

function onlineRadekUzivatele(u) {
  /* Kdo je hlavní účet, rozhoduje server (#95, 9. 8. 2026) — posílá to
   * v seznamu jako `hlavni`. Prohlížeč adresu neluští; kdyby ji znal,
   * byla by ve zdrojácích podruhé a při změně na serveru by se rozešly. */
  const hlavni = !!u.hlavni;
  const roleSel = `<select class="mini" onchange="onlineUzRoleZmen('${escJs(u.email)}', this.value)" ${hlavni ? 'disabled' : ''}>
    ${['Obchodník', 'Vedoucí', 'Administrátor'].map(r => `<option ${r === u.role ? 'selected' : ''}>${r}</option>`).join('')}
  </select>`;
  const resetRadek = ONLINE_STAV.hesloPro === u.email
    ? `<tr><td colspan="8" style="text-align:left;padding:6px 10px">
        Nové heslo pro ${esc(u.email)} (min. 8 znaků):
        <input type="password" id="onlineUzNoveHeslo" style="width:180px" minlength="8"
          placeholder="alespoň 8 znaků" title="Heslo musí mít alespoň 8 znaků."
          onkeydown="if(event.key==='Enter')onlineUzHesloUloz('${escJs(u.email)}')">
        <button class="mini" onclick="onlineUzHesloUloz('${escJs(u.email)}')">Uložit heslo</button>
        <button class="mini" onclick="onlineUzHesloPanel('')">Zrušit</button></td></tr>` : '';
  /* ÚPRAVA ÚČTU (#UE, J. V. 18. 11. 2026): dřív „Kontakt…" jen s titulem,
   * funkcí a telefonem — jméno existujícího účtu opravit nešlo. Teď jsou tu
   * všechny údaje bloku „Vypracoval". E-mail je jen ke čtení: je to
   * přihlašovací jméno a klíč účtu a odkazují na něj zakázky (autor),
   * prodeje (prodano.kdo) i razítka zámků („jméno <e-mail>"). Meze délek
   * drží maxlength stejně jako server (jmeno 120, titul 40, funkce 80,
   * telefon 40). */
  const kontaktRadek = ONLINE_STAV.kontaktPro === u.email
    ? `<tr><td colspan="8" style="text-align:left;padding:6px 10px">
        Úprava účtu <b>${esc(u.email)}</b> — údaje do bloku „Vypracoval":
        <input type="text" id="onlineUzKTitul" style="width:70px" maxlength="40" placeholder="titul" title="Titul před jménem"
          value="${esc(u.titul || '')}">
        <input type="text" id="onlineUzKJmeno" style="width:170px" maxlength="120" placeholder="jméno a příjmení"
          title="Jméno a příjmení" value="${esc(u.jmeno || '')}">
        <input type="text" id="onlineUzKFunkce" style="width:180px" maxlength="80" placeholder="funkce" value="${esc(u.funkce || '')}">
        <input type="text" id="onlineUzKTelefon" style="width:150px" maxlength="40" placeholder="+420 602 000 000"
          value="${esc(u.telefon || '')}" onkeydown="if(event.key==='Enter')onlineUzKontaktUloz('${escJs(u.email)}')">
        <button class="mini" onclick="onlineUzKontaktUloz('${escJs(u.email)}')">Uložit údaje</button>
        <button class="mini" onclick="onlineUzKontaktPanel('')">Zrušit</button>
        <div class="note" style="margin:4px 0 0">E-mail <input type="text" id="onlineUzKEmail" value="${esc(u.email)}" readonly
          disabled style="width:220px"> se neupravuje. E-mail je přihlašovací jméno; pro změnu založte nový účet
          a převeďte zakázky. Nové údaje dostanou jen nově vytištěné nabídky — odeslané (zamčené) se nemění.</div></td></tr>` : '';
  const ja = ONLINE_STAV.ja && ONLINE_STAV.ja.email === u.email;
  /* Titul, funkce a telefon jsou v tabulce vidět proto, že přesně tyhle údaje
   * odcházejí zákazníkovi v bloku „Vypracoval" pod cenovou nabídkou (#145).
   * Administrátor tak na jednom místě pozná, komu chybí telefon, a nabídka
   * neodejde s poloprázdnou patičkou. Funkce je pod jménem drobným písmem,
   * aby tabulka nenarostla o další sloupec. */
  return `<tr>
    <td style="text-align:left">${esc(u.email)}${hlavni ? ' <b>·</b> hlavní' : ''}</td>
    <td style="text-align:left">${esc(u.titul || '—')}</td>
    <td style="text-align:left">${esc(u.jmeno || '—')}${u.funkce
      ? `<div class="note" style="margin:0">${esc(u.funkce)}</div>` : ''}</td>
    <td style="text-align:left">${esc(u.telefon || '—')}</td>
    ${onlineUzAktivitaBunka(u)}
    <td>${roleSel}</td>
    <td><input type="checkbox" ${u.aktivni ? 'checked' : ''} ${hlavni ? 'disabled' : ''}
        onchange="onlineUzAktivni('${escJs(u.email)}', this.checked)"></td>
    <td>${/* Vlastní heslo jen se starým (B77-zbytek) — reset je pro cizí účty. */ ''}${ja
        ? '<button class="mini" onclick="otevriZmenaHesla()">Změnit heslo…</button>'
        : `<button class="mini" onclick="onlineUzHesloPanel('${escJs(u.email)}')">Nové heslo…</button>`}
      ${/* Profil hlavního účtu mění jen on sám (B28) — jiným správcům tlačítko nepatří. */ ''}
      ${(hlavni && !ja) ? '' : `<button class="mini" title="Upravit titul, jméno, funkci a telefon" onclick="onlineUzKontaktPanel('${escJs(u.email)}')">Upravit…</button>`}
      ${/* #923 krok 3: náhled pohledem tohoto účtu rovnou z řádku (dřív jen výběrem
            na stránce Náhled). Stejné podmínky jako nahledZapni. */ ''}
      ${(!ja && u.aktivni && !u.archiv && typeof smiPohledAdmina === 'function' && smiPohledAdmina())
        ? `<button class="mini uz-nahled" title="Zobrazit aplikaci tak, jak ji vidí tento uživatel — v náhledu se nic nezapisuje" onclick="nahledZapni('${escJs(u.email)}')">Náhled</button>` : ''}
      ${hlavni ? '' : (u.archiv
        ? `<button class="mini" onclick="onlineUzArchiv('${escJs(u.email)}', false)">Vrátit z archivu</button>`
        : `<button class="mini" onclick="onlineUzArchiv('${escJs(u.email)}', true)">Archivovat…</button>`)}
      ${/* Mazat nejde hlavní účet ani sám sebe — hlídá to server, ale tlačítko,
            které vždycky skončí odmítnutím, do tabulky nepatří. */ ''}
      ${(hlavni || (ONLINE_STAV.ja && ONLINE_STAV.ja.email === u.email)) ? ''
        : `<button class="mini" onclick="onlineUzSmaz('${escJs(u.email)}')">Smazat…</button>`}</td>
  </tr>${resetRadek}${kontaktRadek}`;
}

/* HTML správy účtů. Vykresluje se v panelu Nastavení (vnitřní záložka
 * Uživatelé) – tam, kde uživatel správu hledá (zadání 4. 8. 2026). */
/* Je na serveru nastavený hlavní správce? (23. 9. 2026, #278)
 *
 * J. V. se 21. 9. ptal, kde to zjistí; odpověď „napište si do adresy
 * /api/zdravi" nebyla odpověď. Bez proměnné ADMIN_EMAIL neplatí ochrany
 * hlavního účtu a server zastaví správu uživatelů i obnovu ze zálohy (B54) —
 * a to se administrátor musí dozvědět tady, kde uživatele spravuje.
 * Údaj posílá server jen administrátorovi (B57). */
function onlineSpravceStavHtml() {
  const v = ONLINE_STAV.ja ? ONLINE_STAV.ja.spravceNastaven : undefined;
  if (v === true) return `<div class="note spravce-stav" style="margin:0 0 8px">✔ Hlavní správce je na serveru
    nastavený — ochrany hlavního účtu platí.</div>`;
  if (v === false) return `<div class="cenik-stari spravce-stav" style="margin:0 0 8px">⚠ <b>Hlavní správce není na serveru
    nastavený</b> (proměnná <code>ADMIN_EMAIL</code> v nastavení webu v Netlify). Ochrany hlavního účtu
    neplatí a server proto odmítne správu uživatelů i obnovu ze zálohy. Doplňte proměnnou a web nasaďte znovu.</div>`;
  return '';
}

function onlineUzivateleHtml() {
  const f = ONLINE_STAV.uzForm;
  /* Hláška (úspěch i odmítnutí serverem) se ukazuje PŘÍMO TADY — dřív šla
   * jen do karty na jiné záložce a založení účtu vypadalo, že nic nedělá. */
  return `${onlineSpravceStavHtml()}${ONLINE_STAV.hlaska ? `<div class="${zapisTridaHlasky(ONLINE_STAV.hlaskaTyp)}">${esc(ONLINE_STAV.hlaska)}</div>` : ''}
    <div class="tab-scroll"><table class="vartbl archtbl">
      <tr><th style="text-align:left">E-mail</th><th style="text-align:left">Titul</th>
          <th style="text-align:left">Jméno / funkce</th><th style="text-align:left">Telefon</th>
          <th style="text-align:left" title="Zelená tečka = online (aktivita v posledních 5 minutách)">Naposledy aktivní</th>
          <th>Role</th><th>Aktivní</th><th></th></tr>
      ${ONLINE_STAV.uzivatele.map(onlineRadekUzivatele).join('')}</table></div>
    <div class="note" style="margin-top:12px"><b>Založit nový účet</b> – heslo je počáteční
      (min. 8 znaků), předejte ho osobně (e-mailem se nic neposílá):</div>
    <div class="row"><label>E-mail</label><input type="email" id="onlineUzEmail" value="${esc(f.email)}"
      oninput="ONLINE_STAV.uzForm.email=this.value"><span class="u"></span></div>
    <div class="row"><label>Titul před jménem</label><input type="text" id="onlineUzTitul" value="${esc(f.titul || '')}"
      placeholder="např. Ing." maxlength="40"
      oninput="ONLINE_STAV.uzForm.titul=this.value"><span class="u"></span></div>
    <div class="row"><label>Jméno a příjmení</label><input type="text" id="onlineUzJmeno" value="${esc(f.jmeno)}"
      oninput="ONLINE_STAV.uzForm.jmeno=this.value"><span class="u"></span></div>
    <div class="row"><label>Funkce</label><input type="text" id="onlineUzFunkce" value="${esc(f.funkce || '')}"
      placeholder="Obchodní technik" maxlength="80"
      oninput="ONLINE_STAV.uzForm.funkce=this.value"><span class="u"></span></div>
    <div class="row"><label>Telefon</label><input type="text" id="onlineUzTelefon" value="${esc(f.telefon || '')}"
      placeholder="+420 602 000 000" maxlength="40"
      oninput="ONLINE_STAV.uzForm.telefon=this.value"><span class="u"></span></div>
    <div class="note" style="margin:2px 0 8px">Titul, funkce a telefon se tisknou v nabídce do bloku
      <b>„Vypracoval"</b>. Nejsou povinné a každý si je později opraví sám v okně
      <b>Můj profil</b> – tam si taky nahraje sken podpisu s razítkem.</div>
    <div class="row"><label>Role</label><select id="onlineUzRole" onchange="ONLINE_STAV.uzForm.role=this.value">
      ${['Obchodník', 'Vedoucí', 'Administrátor'].map(r => `<option ${r === f.role ? 'selected' : ''}>${r}</option>`).join('')}
    </select><span class="u"></span></div>
    <div class="row"><label>Počáteční heslo (min. 8 znaků)</label>
      <input type="password" id="onlineUzHeslo" value="${esc(f.heslo)}" minlength="8"
      placeholder="alespoň 8 znaků" title="Heslo musí mít alespoň 8 znaků."
      oninput="ONLINE_STAV.uzForm.heslo=this.value"
      onkeydown="if(event.key==='Enter')onlineUzZaloz()"><span class="u"></span></div>
    <div class="note" style="margin-top:2px">Heslo musí mít <b>alespoň 8 znaků</b>. Kratší heslo
      server odmítne a účet nevznikne.</div>
    <div class="btns" style="margin-top:8px"><button class="primary" onclick="onlineUzZaloz()"
      ${ONLINE_STAV.pracuje ? 'disabled' : ''}>Založit účet</button></div>
    <div class="note"><b>Archivovat…</b> účet odsune z očí a je to vratné; <b>Smazat…</b> ho
      odstraní z databáze i s podpisem a vratné to není. Účet, který má na sobě zakázky,
      server smazat nedá – nejdřív nabídne převod na jiného kolegu, aby práce po odcházejícím
      nezůstala podepsaná adresou, která už neexistuje. Razítka pod odeslanými nabídkami
      a podpisy pod rozhodnutími o slevách zůstávají v obou případech beze změny.</div>
    <div class="note">Hlavnímu administrátorskému účtu nejde snížit role ani ho vypnout – hlídá to
      server, aby si správce omylem nezamkl dveře. Reset hesla dělá vždy administrátor tady;
      žádná obnova e-mailem není. Každý uživatel si navíc může změnit vlastní heslo sám
      (tlačítko „Změnit heslo" vpravo nahoře – vyžaduje znalost starého hesla).</div>`;
}

function renderOnlinePanel() {
  const el = document.getElementById('online-panel');
  if (!el) return;
  el.innerHTML = `<h2>Zakázky online
      <span class="note" style="font-weight:400">${esc(ONLINE_STAV.ja ? (ONLINE_STAV.ja.jmeno || ONLINE_STAV.ja.email) : '')}</span>
      <button class="mini" style="margin-left:auto" onclick="zavriOnline()">Zavřít</button></h2>
    <div class="body">
      ${ONLINE_STAV.hlaska ? `<div class="${zapisTridaHlasky(ONLINE_STAV.hlaskaTyp)}">${esc(ONLINE_STAV.hlaska)}</div>` : ''}
      ${onlinePanelZakazky()}
    </div>`;
  renderOnlineZakTelo();
}

/* Spuštění: sonda /api běží jen nad http(s); ze souboru se nevolá nic. */
onlineStart();
