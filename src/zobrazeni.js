/* ============================================================
 * NASTAVENÍ ZOBRAZENÍ PODLE ROLÍ (zadání 5. 8. 2026)
 *
 * „Vytvořit v nastavení položku nastavení zobrazení, ve které bude podle rolí
 *  možné přiřazovat jednotlivá nastavení sloupců a funkcí v rozhraní napříč
 *  aplikací."
 *
 * Do dneška bylo v aplikaci jediné dělítko: `jeAdmin()`. Buď je někdo
 * administrátor a vidí všechno, nebo není a nevidí ceníky, náklady, marže,
 * Detail výpočtu, data specifikace a Nastavení. Role „Vedoucí" existovala jen
 * jako jméno v seznamu uživatelů a jako vyšší strop slevy — v rozhraní
 * neznamenala nic. Tenhle soubor to mění: každý skrytý prvek dostal jméno
 * (klíč) a u každého se dá zvlášť říct, jestli ho vidí Obchodník a jestli ho
 * vidí Vedoucí. Od 27. 10. 2026 (#539) má matice i sloupec Administrátor:
 * správce si smí skrýt, co nepotřebuje, kromě prvků nutných k návratu
 * (`adminZamek`, viz níž). Skrytí je jen zobrazení — práva serveru se
 * nemění, proto `zobrazeniSmi` (práva) a `zobrazeniVidi` (obrazovka) jsou
 * dvě funkce.
 *
 * PROČ SEZNAM V KÓDU A NE JEN V NASTAVENÍ
 * Kdyby prvky existovaly jen jako klíče v uložené konfiguraci, nikdo by po
 * čase nevěděl, co který klíč ovládá, a hlavně by se nedalo vypsat, co je
 * dnes skryté. Seznam je proto tady, s popisem a s tím, kde v aplikaci prvek
 * je — a souhrn „co je jen pro admina" (zadání téhož dne) se z něj generuje,
 * takže se dokument s aplikací nemůže rozejít.
 *
 * PROČ NĚKTERÉ PRVKY PŘIDĚLIT NEJDE (`pevne: true`)
 * Zobrazení je věc pohodlí, ne bezpečnosti. Skutečnou hranici drží server:
 * zveřejnit platný ceník, spravovat uživatele, měnit firemní údaje nebo
 * pořídit otisk databáze smí podle `netlify/functions/*` jen role
 * Administrátor a upravený prohlížeč s tím nic nesvede. Kdyby šlo takový
 * prvek „přidělit" v tomhle nastavení, aplikace by slibovala právo, které
 * server vzápětí odmítne — obchodník by viděl tlačítko a dostal by chybu 403.
 * Takové prvky jsou v seznamu vedené, aby byl přehled úplný, ale mají
 * `pevne: true` a v matici se nepřepínají.
 *
 * VÝCHOZÍ STAV = DNEŠEK, PŘESNĚ
 * `vychozi` u každého prvku popisuje, co která role vidí dnes, před zavedením
 * téhle matice. U drtivé většiny prvků to znamená „Obchodník ne, Vedoucí ne",
 * protože Vedoucí dnes v rozhraní žádnou výhodu nemá. Kdo tedy nastavení
 * neotevře, nepozná, že přibylo — a to je záměr. Návrh, co komu přidat, je
 * v poli `navrh` a slouží jako podklad k rozhodnutí, ne jako výchozí hodnota;
 * aplikace se podle `navrh` nikdy neřídí.
 * ============================================================ */

const ZOBRAZENI_ROLE_VZDY = 'Administrátor';   // smí vše (práva); zobrazení řídí jeho sloupec
const ZOBRAZENI_ROLE_PRIDELITELNE = ['Obchodník', 'Vedoucí'];
/* Sloupce matice (#539, 27. 10. 2026): přidělitelné role + Administrátor.
 * Sloupec Administrátor řídí JEN to, co správce vidí na obrazovce; práva
 * (zobrazeniSmi, server) zůstávají „smí vždy". Chybějící hodnota = vidí,
 * takže uložená matice z doby před sloupcem nic neskryje. */
const ZOBRAZENI_ROLE_MATICE = ZOBRAZENI_ROLE_PRIDELITELNE.concat([ZOBRAZENI_ROLE_VZDY]);

/* Skupiny jen kvůli přehlednosti matice i vygenerovaného souhrnu. */
const ZOBRAZENI_SKUPINY = [
  { klic: 'zalozky', nazev: 'Záložky aplikace' },
  { klic: 'cisla', nazev: 'Náklady, přirážka a marže' },
  { klic: 'nastaveni', nazev: 'Nastavení (ozubené kolo)' },
  { klic: 'data', nazev: 'Data, ceník a úložiště' },
  { klic: 'zakazky', nazev: 'Zakázky, zámek a slevy' },
];

/* Jeden prvek = jedna věc, kterou jde v rozhraní vidět nebo nevidět.
 *   klic     – ustálené jméno, pod kterým se ukládá volba (nikdy nepřejmenovávat)
 *   skupina  – viz ZOBRAZENI_SKUPINY
 *   nazev    – jak se prvek jmenuje v matici
 *   kde      – kde ho uživatel v aplikaci najde (aby bylo co ukázat)
 *   popis    – co konkrétně se skryje/ukáže a co to znamená v praxi
 *   pevne    – true = drží server, přidělit nejde (viz hlavička)
 *   adminZamek – true = administrátorovi nejde skrýt (#539): bez prvku by se
 *              nedostal zpět k Nastavení → Zobrazení, k účtům nebo k záloze
 *              a obnově; server matici, která ho odebírá, odmítne
 *   vychozi  – co která role vidí DNES; { 'Obchodník': bool, 'Vedoucí': bool }
 *              (Administrátor neuveden = vidí)
 *   navrh    – doporučení k rozhodnutí; { 'Obchodník': bool, 'Vedoucí': bool,
 *              'Administrátor'?: bool } (Administrátor neuveden = vidí)
 *   proc     – proč to doporučení; text do souhrnu pro rozhodnutí
 */
const ZOBRAZENI_PRVKY = [
  /* ---------- záložky ---------- */
  {
    klic: 'tab.cenik', skupina: 'zalozky', nazev: 'Záložka Ceník nákladů OCK',
    kde: 'horní lišta záložek',
    popis: 'Celá záložka s nákupními cenami materiálu, prací a režií pro ocelovou konstrukci.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false },
    proc: 'Nákupní ceny jsou to nejcitlivější, co aplikace obsahuje. Vedoucí je potřebuje spíš '
        + 'číst než měnit — pokud je má vidět, doporučuji to řešit až samostatným právem „jen '
        + 'čtení", ne otevřením celé záložky, kde se ceník i edituje a zveřejňuje.',
  },
  {
    klic: 'tab.cenikproj', skupina: 'zalozky', nazev: 'Záložka Ceník nákladů PROJ',
    kde: 'horní lišta záložek',
    popis: 'Totéž pro projekční práce: hodinové sazby, stupně dokumentace, přirážka PROJ.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false },
    proc: 'Stejný důvod jako u ceníku OCK. Navíc je tu pole s přirážkou PROJ, jehož změna '
        + 'okamžitě mění cenu všech nových nabídek.',
  },
  {
    klic: 'tab.detail', skupina: 'zalozky', nazev: 'Záložka Detail výpočtu',
    kde: 'horní lišta záložek',
    popis: 'Krok za krokem, jak vznikla cena: počty rámů, spojek, kotev, mezisoučty, '
         + 'vzorce a rezervy.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Detail neukazuje nákupní ceny, ale ukazuje, z čeho se cena poskládala. Vedoucímu '
        + 'to dá možnost zkontrolovat podezřele levnou nabídku dřív, než odejde k zákazníkovi. '
        + 'Obchodníkovi to k jeho práci nepomůže a svádí to k dohadování o vzorcích.',
  },
  {
    klic: 'tab.specdata', skupina: 'zalozky', nazev: 'Záložka Technická specifikace OCK Data',
    kde: 'horní lišta záložek',
    popis: 'Editace číselníků a výchozích textů, ze kterých se skládá technická specifikace.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false },
    proc: 'Je to nastavení produktu, ne práce na zakázce. Změna se propíše do všech budoucích '
        + 'specifikací — patří k jednomu člověku, který za znění ručí.',
  },

  /* ---------- náklady a marže ---------- */
  /* Zbývající záložky (20. 8. 2026, nález J. V.: „nastavení → zobrazení
   * nereflektuje aktuální stav aplikace — nemůžu ovládat zhasínání
   * schvalování slev"). Do 20. 8. měla matice jen čtyři záložky a zbytek se
   * dal skrýt výhradně globálním přepínačem v Nastavení → Obecné, který
   * ale platil VŠEM včetně administrátora. Teď má každá záložka svůj klíč.
   * Výchozí hodnoty jsou nastavené tak, aby se dnešní chování nezměnilo:
   * co dnes vidí všichni, zůstává zapnuté. Kalkulace OCK klíč nemá
   * schválně — je to domovská záložka a náhrada za každou skrytou; kdyby
   * se dala skrýt, neměl by se uživatel kam vrátit. */
  {
    klic: 'tab.spec', skupina: 'zalozky', nazev: 'Záložka Technická specifikace OCK',
    kde: 'horní lišta záložek',
    popis: 'Technický popis šachty a na jejím konci tisk cenové nabídky OCK.',
    vychozi: { 'Obchodník': true, 'Vedoucí': true },
    navrh: { 'Obchodník': true, 'Vedoucí': true },
    proc: 'Obchodník bez ní neudělá nabídku — tisk nabídky OCK je na jejím konci. '
        + 'Skrývat ji dává smysl leda někomu, kdo dělá výhradně projekci.',
  },
  {
    klic: 'tab.kryci', skupina: 'zalozky', nazev: 'Záložka Krycí list zakázky OCK',
    kde: 'horní lišta záložek',
    popis: 'Podklad pro objednávku a smlouvu o dílo OCK; na konci vzniká smlouva.',
    vychozi: { 'Obchodník': true, 'Vedoucí': true },
    navrh: { 'Obchodník': true, 'Vedoucí': true },
    proc: 'Krycí list vyplňuje obchodník. Bez něj nemá kde zadat platební podmínky '
        + 'ani zástupce zákazníka, které pak jdou do smlouvy.',
  },
  {
    klic: 'tab.proj', skupina: 'zalozky', nazev: 'Záložka Kalkulace PROJ',
    kde: 'horní lišta záložek',
    popis: 'Celá kalkulace projekčních prací a tisk nabídky PROJ.',
    vychozi: { 'Obchodník': true, 'Vedoucí': true },
    navrh: { 'Obchodník': true, 'Vedoucí': true },
    proc: 'Kdo prodává jen ocelovou konstrukci, projekci nepotřebuje — a naopak. '
        + 'Skrytí je tu proto, aby šlo rozhraní zúžit podle toho, co kdo dělá.',
  },
  {
    klic: 'tab.detailproj', skupina: 'zalozky', nazev: 'Záložka Detail výpočtu PROJ',
    kde: 'horní lišta záložek',
    popis: 'Rozpad ceny projekčních prací po sekcích a hodinách.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Do 20. 8. 2026 se řídil týmž právem jako Detail výpočtu OCK. Dostal vlastní '
        + 'klíč, protože se ty dvě věci reálně přidělují zvlášť: projekční detail ukazuje '
        + 'hodinové sazby, konstrukční nikoli.',
  },
  {
    klic: 'tab.kryciproj', skupina: 'zalozky', nazev: 'Záložka Krycí list zakázky PROJ',
    kde: 'horní lišta záložek',
    popis: 'Podklad pro smlouvu o dílo na projekci a plnou moc.',
    vychozi: { 'Obchodník': true, 'Vedoucí': true },
    navrh: { 'Obchodník': true, 'Vedoucí': true },
    proc: 'Stejný důvod jako u krycího listu OCK: vyplňuje ho obchodník a bez něj '
        + 'nemá kde zadat podmínky, které pak jdou do smlouvy o dílo na projekci.',
  },
  {
    klic: 'tab.zakazka', skupina: 'zalozky', nazev: 'Záložka Přehled cenových nabídek',
    kde: 'horní lišta záložek',
    popis: 'Seznam uložených zakázek a variant, načítání, klonování, porovnání.',
    vychozi: { 'Obchodník': true, 'Vedoucí': true },
    navrh: { 'Obchodník': true, 'Vedoucí': true },
    proc: 'Bez ní se obchodník nedostane ke svým dřívějším nabídkám. Skrývat ji '
        + 'nedoporučuji — spíš omezit, co v ní kdo smí (mazání, odemykání).',
  },
  {
    klic: 'tab.zakaznici', skupina: 'zalozky', nazev: 'Záložka Zákazníci',
    kde: 'horní lišta záložek',
    popis: 'Databáze zákazníků: identifikace, bankovní údaje, zástupci a kontakty, '
         + 'které se odtud přenášejí do hlavičky zakázky a do krycích listů.',
    vychozi: { 'Obchodník': true, 'Vedoucí': true },
    navrh: { 'Obchodník': true, 'Vedoucí': true },
    proc: 'Kartu vyplňuje obchodník u zákazníka — bez záložky by databáze nikdy nevznikla. '
        + 'Mazat karty smí i tak jen administrátor, to hlídá server.',
  },
  {
    klic: 'tab.schvalovani', skupina: 'zalozky', nazev: 'Záložka Schvalování slev',
    kde: 'horní lišta záložek',
    popis: 'Fronta žádostí o slevu nad strop role a rozhodování o nich.',
    vychozi: { 'Obchodník': true, 'Vedoucí': true },
    navrh: { 'Obchodník': true, 'Vedoucí': true },
    proc: 'Obchodník tu vidí, jak dopadla jeho žádost, vedoucí tu rozhoduje. '
        + 'Samotné právo rozhodnout drží zvlášť „Schvalování slevy nad strop role" — '
        + 'skrytí záložky tedy nikomu právo nebere, jen mu ji vezme z očí.',
  },
  {
    klic: 'sloupce.naklad', skupina: 'cisla', nazev: 'Sloupce Náklad a Přirážka v kalkulaci',
    kde: 'Kalkulace OCK i PROJ – tabulka cenové kalkulace',
    popis: 'U každé položky se ukáže nákupní cena a kolik je na ní přirážky.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Z těchto sloupců se dá nákupní ceník odvodit položku po položce. Vedoucí, který '
        + 'schvaluje slevy, ale bez nich nepozná, kde je v nabídce prostor. Obchodníkovi stačí '
        + 'vidět, že je nabídka pod minimální marží (viz varovná lišta níž).',
  },
  {
    klic: 'kalk.pridatPolozku', skupina: 'cisla', nazev: 'Přidávání vlastních položek do sekcí kalkulace',
    kde: 'Kalkulace OCK i PROJ – tlačítko „+ přidat položku do sekce"',
    popis: 'Vlastní řádek s názvem, množstvím/hodinami a jednotkovou cenou; platí jen pro otevřenou zakázku, ceník nemění.',
    vychozi: { 'Obchodník': true, 'Vedoucí': true },
    navrh: { 'Obchodník': true, 'Vedoucí': true },
    proc: 'Zadání 19. 8. 2026: obchodník i vedoucí potřebují do nabídky doplnit práci, kterou ceník '
        + 'nezná, aniž by čekali na administrátora. Zapsaná jednotková cena je cena té položky '
        + 'v této zakázce — nákladový ceník firmy tím zůstává skrytý i nedotčený.',
  },
  {
    klic: 'pole.prirazka', skupina: 'cisla', nazev: 'Pole Globální přirážka',
    kde: 'Kalkulace OCK i PROJ – karta souhrnu',
    popis: 'Procento, o které se zvedá nákup na prodejní cenu. Změna přepočítá celou nabídku.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false },
    proc: 'Přirážka je cenová politika firmy. Kdo ji smí měnit, obchází tím slevové stropy — '
        + 'nižší přirážka vypadá jinak než sleva, ale na výsledku je k nerozeznání.',
  },
  {
    klic: 'kpi.marze', skupina: 'cisla', nazev: 'Ukazatele Náklad / Hrubý zisk / Marže v hlavičce',
    kde: 'horní souhrn nad kalkulací',
    popis: 'Čtyři velká čísla nad kalkulací. Dnes se zapínají zvlášť v Nastavení '
         + '(NAST.kpiViditelne) a admin je vidí vždy.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Souhrnné číslo marže neprozradí jednotlivé nákupní ceny, ale řekne, jestli je '
        + 'zakázka zdravá. To je přesně to, co potřebuje vedoucí při schvalování slevy.',
  },
  {
    klic: 'porovnani.naklad', skupina: 'cisla', nazev: 'Řádky s nákladem a marží v porovnání variant',
    kde: 'Přehled cenových nabídek – Porovnání variant vedle sebe',
    popis: 'V tabulce porovnání se objeví i řádky Náklad, Hrubý zisk a Marže pro každou variantu.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Doporučuji držet stejně jako sloupce v kalkulaci — jinak by tatáž informace byla '
        + 'na jedné obrazovce skrytá a o dvě dál vidět.',
  },
  {
    klic: 'kontroly.cisla', skupina: 'cisla', nazev: 'Částky v kontrolách před odesláním',
    kde: 'Přehled cenových nabídek – panel Kontroly',
    popis: 'Kontroly hlásí problémy vždy všem. Tohle právo rozhoduje jen o tom, jestli se '
         + 'v hlášce ukáže konkrétní částka („marže 6,2 % proti minimu 10 %").',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Varování musí vidět i obchodník — nabídku posílá on. Číslo za varováním už je '
        + 'informace o nákladech.',
  },
  {
    klic: 'protokol.cisla', skupina: 'cisla', nazev: 'Částky v protokolu změn',
    kde: 'Přehled cenových nabídek – protokol o zásazích do zakázky',
    popis: 'Protokol zaznamenává, kdo co změnil. S tímto právem jsou u záznamů vidět i částky '
         + 'před změnou a po ní.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Protokol je nástroj kontroly. Kdo kontroluje, potřebuje čísla; kdo je kontrolovaný, '
        + 'je nepotřebuje.',
  },
  {
    klic: 'marze.lista', skupina: 'cisla', nazev: 'Čísla ve varovné liště marže',
    kde: 'lišta pod hlavičkou, když je nabídka pod minimální marží',
    popis: 'Lišta se rozsvítí vždy. Právo rozhoduje, jestli je v ní vidět o kolik a z jakých '
         + 'nákladů — bez něj hlásí jen „nabídka je pod minimální marží".',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Totéž jako u kontrol: samotné varování je bezpečnostní pojistka pro všechny, '
        + 'čísla za ním jsou nákladová informace.',
  },
  /* P12 / roadmapa #369 (v15.10.3). Rozhodnutí J. V. 15. 10. 2026: „náklady
   * zatím pro obchodníky nechat zobrazené s tím, že je administrátor
   * v budoucnu skryje" — výchozí je proto VŠEM ZAPNUTO (dnešní stav) a skrývá
   * se odškrtnutím v Nastavení → Zobrazení. Vlastní klíč, ne `sloupce.naklad`
   * (to by s sebou vzalo i náklad a přirážku položek). Server se na tentýž
   * klíč ptá u GET /api/program (historie verzí ceníku). */
  {
    klic: 'naklady.ceniky', skupina: 'cisla', nazev: 'Nákladové sazby PROJ, ceníky v souboru zakázky a historie ceníku',
    kde: 'Kalkulace PROJ (sloupec Sazba, souhrn), Uložit zakázku do souboru, ceník ze serveru',
    popis: 'S tímto právem je v Kalkulaci PROJ vidět nákladová sazba (Kč/h · fix) a souhrn s náklady, '
         + 'stažený soubor zakázky nese celé ceníky variant a server pošle i starší verze ceníku. '
         + 'Bez něj je místo nákladové sazby prodejní (s přirážkou) a soubor nese jen to, čím se '
         + 'varianta liší od platného ceníku.',
    vychozi: { 'Obchodník': true, 'Vedoucí': true },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Nákladová sazba vedle ceny prozradí přirážku a stažený soubor celý nákupní ceník. '
        + 'Obchodníkovi k nabídce stačí prodejní sazba a cena; vedoucí s náklady pracuje při '
        + 'schvalování slev. Do rozhodnutí administrátora zůstává zapnuto všem (stav před v15.10.3).',
  },

  /* ---------- nastavení ---------- */
  {
    klic: 'nastaveni.otevrit', skupina: 'nastaveni', nazev: 'Ozubené kolo – vstup do Nastavení',
    kde: 'pravý horní roh',
    popis: 'Bez tohoto práva se do Nastavení nedostane vůbec nikdo mimo administrátora — '
         + 'ostatní práva ve skupině pak nemají co ovlivňovat.',
    adminZamek: true,
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Má smysl jen tehdy, když má vedoucí uvnitř aspoň jednu záložku (např. Slevy). '
        + 'Jinak by otevřel prázdné okno.',
  },
  {
    klic: 'nastaveni.slevy', skupina: 'nastaveni', nazev: 'Nastavení → Slevy a marže',
    kde: 'Nastavení, stránka Slevy a marže',
    popis: 'Slevová schémata, stropy jednotlivých rolí, pojistka minimální marže.',
    vychozi: { 'Obchodník': true, 'Vedoucí': true },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Dnešní stav je nedopatření: záložka se dovnitř kreslí i bez role admina, jen se '
        + 'k ní běžný uživatel nedostane, protože je zamčené celé ozubené kolo. Až se '
        + 'Nastavení vedoucímu otevře, je namístě stropy zpřístupnit jemu, ne obchodníkovi — '
        + 'ten by si mohl zvednout vlastní strop.',
  },
  {
    klic: 'nastaveni.uzivatele', skupina: 'nastaveni', nazev: 'Nastavení → Uživatelé',
    kde: 'Nastavení, stránka Uživatelé',
    popis: 'Seznam účtů, role, zakládání a deaktivace, reset cizího hesla.',
    pevne: true,
    adminZamek: true,
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false },
    proc: 'Server (netlify/functions/uzivatele.mjs) pouští k seznamu i ke změnám jen roli '
        + 'Administrátor a reset hesla je vědomě jen jeho. Zobrazit tu záložku někomu jinému '
        + 'by znamenalo ukázat tlačítka, která skončí chybou.',
  },
  {
    klic: 'nastaveni.firma', skupina: 'nastaveni', nazev: 'Nastavení → Firemní údaje',
    kde: 'Nastavení, stránka Firemní údaje',
    popis: 'IČO, DIČ, sídlo, bankovní spojení, logo — propisuje se do všech dokumentů.',
    pevne: true,
    adminZamek: true,
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false },
    proc: 'Zveřejnění firemních údajů online drží server (netlify/functions/firma.mjs) na roli '
        + 'Administrátor. Chybné IČO nebo účet v nabídce je problém, který se hledá dlouho.',
  },
  {
    klic: 'nastaveni.sablony', skupina: 'nastaveni', nazev: 'Nastavení → Šablony dokumentů a Podmínky a texty nabídky',
    kde: 'Nastavení, stránky Šablony dokumentů a Podmínky a texty nabídky',
    popis: 'Nahrané .docx šablony nabídek, ze kterých generátor skládá dokumenty.',
    vychozi: { 'Obchodník': true, 'Vedoucí': true },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Šablona určuje, jak vypadá vše, co odejde ven. Vedoucímu dává smysl (zaskočí za '
        + 'administrátora), obchodníkovi ne.',
  },
  {
    klic: 'nastaveni.konfigurace', skupina: 'nastaveni', nazev: 'Nastavení → Export a import (konfigurace)',
    kde: 'Nastavení, stránka Export a import',
    popis: 'Export a import celé konfigurace aplikace jedním souborem.',
    adminZamek: true,
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false },
    proc: 'Export konfigurace je nejrychlejší cesta, jak dostat nastavení firmy ven ze dveří; '
        + 'import je nejrychlejší cesta, jak ho přepsat. Zůstává u administrátora.',
  },
  {
    klic: 'nastaveni.slovnik', skupina: 'nastaveni', nazev: 'Nastavení → Slovník překladů',
    kde: 'Nastavení, stránka Slovník překladů',
    popis: 'Porovnání překladového slovníku aplikace s tabulkou Vocabulary a přenos změn.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false },
    proc: 'Údržba překladů se dělá dávkově a proti externí tabulce; do běžné práce '
        + 'na zakázce nepatří.',
  },
  {
    klic: 'nastaveni.atyp', skupina: 'nastaveni', nazev: 'Sazba přirážky za ATYP',
    kde: 'pole „Přirážka za ATYP" (sazba je součástí ceníku)',
    popis: 'Procento, kterým se u nestandardní zakázky navyšuje celá sekce Režie. '
         + 'Ukládá se u konkrétní zakázky.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Na rozdíl od globální přirážky je tohle rozhodnutí o jedné zakázce — „tahle je '
        + 'nestandardní o tolik". Vedoucí to u složité šachty posoudí líp než ceník.',
  },
  {
    klic: 'nastaveni.standard', skupina: 'nastaveni', nazev: 'Nastavení → Standard OCK',
    kde: 'Nastavení (ozubené kolo) → Standard OCK',
    popis: 'Tabulka limitů firemního standardu OCK: povolené profily, výšky, šířky, hloubky, '
         + 'opláštění a rozměry můstku — a vypínač celé kontroly.',
    vychozi: { 'Obchodník': false, 'Vedoucí': true },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Standard je obchodní i technické rozhodnutí firmy, ne věc jedné zakázky '
        + '(zadání J. V. 21. 8. 2026: měnit ho smí administrátor a vedoucí). Obchodník '
        + 'výsledek vidí jako štítek v kalkulaci, ale limity nenastavuje.',
  },
  {
    klic: 'nastaveni.zobrazeni', skupina: 'nastaveni', nazev: 'Nastavení → Co kdo vidí (tato matice)',
    kde: 'Nastavení, stránka Co kdo vidí',
    popis: 'Sama tato tabulka práv — tedy rozhodnutí o tom, co která role v aplikaci vidí.',
    pevne: true,
    adminZamek: true,
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false },
    proc: 'Kdo mění práva, může si přidat všechna ostatní. Zůstává u administrátora, '
        + 'jinak by celá matice nic neznamenala.',
  },

  /* ---------- data, ceník, úložiště ---------- */
  {
    klic: 'cenik.zverejnit', skupina: 'data', nazev: 'Zveřejnit platný ceník online',
    kde: 'Ceník nákladů OCK / PROJ – karta online databáze',
    popis: 'Nahrání ceníku jako platného pro celou firmu; od té chvíle podle něj počítají všichni.',
    pevne: true,
    adminZamek: true,
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false },
    proc: 'Pravidlo dané zadáním („zveřejnit platný ceník smí jen administrátor") a hlídané '
        + 'serverem v netlify/functions/program.mjs. Přidělit nejde.',
  },
  {
    klic: 'cenik.import', skupina: 'data', nazev: 'Import a export ceníku (Excel)',
    kde: 'Ceník nákladů OCK / PROJ – tlačítka nad tabulkou',
    popis: 'Načtení ceníku z tabulky a vyvedení do tabulky.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false },
    proc: 'Export ceníku do Excelu je hotový soubor s nákupními cenami mimo aplikaci. '
        + 'To je přesně ta věc, která nemá opustit okruh administrátora.',
  },
  {
    klic: 'uloziste.slozka', skupina: 'data', nazev: 'Karta úložiště a připojení složky _DB',
    kde: 'Přehled cenových nabídek – karta úložiště; lišta „Připojit složku _DB"',
    popis: 'Mapování místní složky s databází zakázek a ceníků.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false, 'Administrátor': false },
    proc: 'Obchodníkovi teče ceník z online databáze; složku na disku správce nemá a mít nemá '
        + '(rozhodnuto 4. 8. 2026). U vedoucího by platilo totéž. Administrátorovi ji doporučuji '
        + 'skrýt také: složková databáze se nepřipojuje, jediná databáze je online.',
  },
  {
    klic: 'uloziste.mazani', skupina: 'data', nazev: 'Mazání zakázek ze složky a přestavba rejstříku',
    kde: 'karta úložiště',
    popis: 'Odstranění uloženého souboru zakázky a znovuvytvoření rejstříku úložiště.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false, 'Administrátor': false },
    proc: 'Nevratné zásahy do dat. Drží se pravidla „nic se nemaže bez dotazu" — a mazat '
        + 'smí jeden člověk. Týká se jen složkové databáze, která se nepřipojuje, proto '
        + 'ji doporučuji skrýt i administrátorovi.',
  },
  /* B80 (15. 10. 2026): čtení z Pipedrive drží server (netlify/lib/pipedrive.mjs,
   * pdPristup) — na rozdíl od ostatních prvků tu matice NENÍ jen pohodlí,
   * server se na ni ptá. Výchozí stav „všichni" je rozhodnutí J. V.
   * 15. 10. 2026 (v15.10.7): „zatím přidej všem uživatelům, časem to možná
   * v nastavení změním". Před velkým stahováním chrání strop a cache. */
  {
    klic: 'crm.pipedrive', skupina: 'data', nazev: 'Pipedrive: čtení a zápis do vlastních obchodních případů',
    kde: 'serverové rozhraní /api/pd/* (výběr zakázky z CRM; v rozhraní zatím není)',
    popis: 'Seznam a detail obchodních případů z CRM včetně objednatele, IČO a kontaktů '
         + '(jméno, e-mail, telefon) a mapa vlastních polí CRM.',
    vychozi: { 'Obchodník': true, 'Vedoucí': true },
    navrh: { 'Obchodník': true, 'Vedoucí': true },
    proc: 'Server pouští čtení jen roli s tímto právem (audit B80). Podle rozhodnutí J. V. '
        + '15. 10. 2026 ho zatím mají všichni uživatelé; před vytěžením celého CRM a vyčerpáním '
        + 'denního limitu Pipedrive chrání strop načtení na uživatele. Odebrat ho jde tady.',
  },
  {
    klic: 'zaloha.vynucena', skupina: 'data', nazev: 'Vynucená záloha databáze',
    kde: 'karta online databáze',
    popis: 'Okamžitý otisk celé databáze (zakázky, ceníky, uživatelé bez hesel).',
    pevne: true,
    adminZamek: true,
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false },
    proc: 'Server (netlify/functions/zaloha_vynuceno.mjs) vyžaduje roli Administrátor. '
        + 'Otisk obsahuje všechna data firmy pohromadě.',
  },

  /* ---------- zakázky, zámek, slevy ---------- */
  {
    klic: 'zamek.odemknout', skupina: 'zakazky', nazev: 'Odemknutí odeslané nabídky',
    kde: 'Lišta odeslané nabídky – modrý pruh „Odemknout k úpravám" (#404)',
    popis: 'Vytištěná (odeslaná) nabídka se zamkne, aby zůstal doklad o tom, co zákazník '
         + 'dostal. Odemknutí ji zase zpřístupní k úpravě — s důvodem do protokolu.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Nastane to běžně (zákazník si vyžádá změnu) a čekat na administrátora zdržuje. '
        + 'Důvod se zapisuje do protokolu, takže je dohledatelné, kdo zámek sundal a proč.',
  },
  {
    klic: 'varianta.smazatUzamcenou', skupina: 'zakazky', nazev: 'Smazání uzamčené (odeslané) varianty',
    kde: 'Přehled cenových nabídek – tlačítko Smazat u varianty',
    popis: 'Smazání varianty, která už odešla zákazníkovi, i s dokladem o odeslání.',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': false },
    proc: 'Tady jde o zahlazení stopy, ne o práci s nabídkou. Odemknout a přepsat stačí; '
        + 'mazat doklad by měl smět jediný člověk.',
  },
  {
    klic: 'sleva.schvalovani', skupina: 'zakazky', nazev: 'Schvalování slevy nad strop role',
    kde: 'karta Sleva; nová záložka Schvalování slev',
    /* Od 13. 10. 2026 totéž právo rozhoduje i o cenové výjimce varianty
     * (směs ceníku, pás „jiné" pod ceníkovou sazbou — vyjimky.js). */
    popis: 'Odklepnutí slevy, která přesahuje strop role zadavatele, a cenové výjimky varianty '
      + '(ceník je směsí platného a starších cen, pás opláštění „jiné" pod ceníkovou sazbou).',
    vychozi: { 'Obchodník': false, 'Vedoucí': false },
    navrh: { 'Obchodník': false, 'Vedoucí': true },
    proc: 'Přesně tohle je smysl role Vedoucí a dnes to v rozhraní neumí nikdo jiný než '
        + 'administrátor. Meze zůstávají v jeho stropu — nad ten půjde žádost dál.',
  },
];

/* ---------- pravidla ---------- */

/* Výchozí matice = přesně dnešní chování. Bere se z `vychozi` u prvků, aby
 * existovalo jediné místo, kde je „dnešek" popsaný. */
function zobrazeniVychozi() {
  const m = {};
  ZOBRAZENI_PRVKY.forEach(p => {
    m[p.klic] = {};
    ZOBRAZENI_ROLE_MATICE.forEach(r => { m[p.klic][r] = zobrazeniPredloha(p, r, 'vychozi'); });
  });
  return m;
}

/* Hodnota předlohy (`vychozi` = dnešek, `navrh` = doporučení) pro jednu
 * buňku matice. Pevný prvek ostatním nikdy, zamčený administrátorovi vždy;
 * administrátor bez uvedené hodnoty vidí (dnešek = vidí všechno). */
function zobrazeniPredloha(p, role, ktera) {
  const zdroj = (p && p[ktera === 'navrh' ? 'navrh' : 'vychozi']) || {};
  if (role === ZOBRAZENI_ROLE_VZDY)
    return (p && p.adminZamek) ? true : (zdroj[role] === undefined ? true : !!zdroj[role]);
  return (p && p.pevne) ? false : !!zdroj[role];
}

/* Prvky, které administrátorovi skrýt nejde (#539). */
function zobrazeniAdminZamcene() {
  return ZOBRAZENI_PRVKY.filter(p => p.adminZamek).map(p => p.klic);
}

/* Které zamčené prvky by matice administrátorovi odebrala? Server podle
 * toho uložení odmítne (prázdné pole = v pořádku). Chybějící hodnota
 * odebrání není — stará matice sloupec vůbec nemá. */
function zobrazeniAdminZamekPorusen(mat) {
  if (!mat || typeof mat !== 'object') return [];
  return zobrazeniAdminZamcene().filter(k => {
    const r = mat[k];
    return !!r && typeof r === 'object' && r[ZOBRAZENI_ROLE_VZDY] !== undefined && !r[ZOBRAZENI_ROLE_VZDY];
  });
}

/* Klíč „práva na náklady" pro P12 (#369) — jedno jméno pro prohlížeč i server. */
const ZOBRAZENI_KLIC_NAKLADY = 'naklady.ceniky';

function zobrazeniPrvek(klic) {
  return ZOBRAZENI_PRVKY.find(p => p.klic === klic) || null;
}

/* Smí role vidět prvek?
 *   role  – 'Obchodník' | 'Vedoucí' | 'Administrátor' (cokoli jiného = nejmenší práva)
 *   klic  – klíč prvku
 *   mat   – uložená matice (může být neúplná i undefined)
 *
 * Administrátor smí vždy (i u neznámého klíče — o ovládání nepřijde).
 * Neznámý klíč ostatním NEPOVOLUJE (B176, audit 15. 10., zadání 18. 10. 2026):
 * do v18.10.5 vracel true, aby překlep neutnul kus UI — jenže na matici se
 * ptá i server (CRM, náklady, ceník v zakázce) a překlep v konstantě práva
 * by právo otevřel všem. Že každý klíč, na který se kód ptá, v seznamu je,
 * hlídá test_zobrazeni.js (statická kontrola src/ i netlify/). */
function zobrazeniSmi(role, klic, mat) {
  if (role === ZOBRAZENI_ROLE_VZDY) return true;
  const p = zobrazeniPrvek(klic);
  if (!p) return false;                            // B176: fail-closed
  if (p.pevne) return false;                       // drží server, nepřiděluje se
  if (ZOBRAZENI_ROLE_PRIDELITELNE.indexOf(role) < 0) return false;
  const r = mat && mat[klic];
  if (!r || r[role] === undefined) return !!(p.vychozi || {})[role];
  return !!r[role];
}

/* Má se prvek roli UKÁZAT na obrazovce? (#539, 27. 10. 2026)
 * Pro obchodníka a vedoucího totéž co zobrazeniSmi. Administrátor se řídí
 * svým sloupcem matice — chybějící hodnota (stará matice) i neznámý klíč =
 * vidí, zamčený prvek vidí vždy. Na tuhle funkci se ptá jen prohlížeč
 * (smiZobrazit); server a práva dál volají zobrazeniSmi, takže skrytím si
 * správce žádné právo nevezme. */
function zobrazeniVidi(role, klic, mat) {
  if (role !== ZOBRAZENI_ROLE_VZDY) return zobrazeniSmi(role, klic, mat);
  const p = zobrazeniPrvek(klic);
  if (!p || p.adminZamek) return true;
  const r = mat && mat[klic];
  if (!r || typeof r !== 'object' || r[role] === undefined) return true;
  return !!r[role];
}

/* Uloženou matici je potřeba umět přijmout i starou/poškozenou: doplní chybějící
 * prvky výchozí hodnotou, zahodí neznámé klíče (přejmenovaný prvek by jinak
 * zůstal navěky), u pevných prvků drží false a u prvků zamčených pro
 * administrátora true (#539; stará matice bez sloupce = vše viditelné). */
function zobrazeniOciste(mat) {
  const out = zobrazeniVychozi();
  if (!mat || typeof mat !== 'object') return out;
  ZOBRAZENI_PRVKY.forEach(p => {
    const r = mat[p.klic];
    if (!r || typeof r !== 'object') return;
    ZOBRAZENI_ROLE_MATICE.forEach(role => {
      if (r[role] === undefined) return;
      if (role === ZOBRAZENI_ROLE_VZDY) out[p.klic][role] = p.adminZamek ? true : !!r[role];
      else out[p.klic][role] = p.pevne ? false : !!r[role];
    });
  });
  /* volby sekcí kalkulace (19. 8. 2026): projdou jen platné volby platných
   * oblastí; 'zobrazit' se neukládá, klíč `sekce` vzniká jen když je co nést */
  if (mat.sekce && typeof mat.sekce === 'object') {
    const s = {};
    Object.keys(mat.sekce).forEach(k => {
      const v = mat.sekce[k];
      if ((v === 'skryt' || v === 'srolovat') && /^(ock|proj)\.[A-Za-z0-9_.-]+$/.test(k)) s[k] = v;
    });
    if (Object.keys(s).length) out.sekce = s;
  }
  /* výchozí zaškrtnutí položek (20. 8. 2026): jen booleany u platných klíčů;
   * klíč `vychozi` vzniká jen tehdy, když je co nést (viz blok níže) */
  if (mat.vychozi && typeof mat.vychozi === 'object') {
    const v = {};
    Object.keys(mat.vychozi).forEach(k => {
      const h = mat.vychozi[k];
      if (typeof h === 'boolean' && ZOBRAZENI_VYCHOZI_KLIC.test(k)) v[k] = h;
    });
    if (Object.keys(v).length) out.vychozi = v;
  }
  return out;
}

/* ---------- režimy sekcí kalkulace (zadání 19. 8. 2026 večer) ----------
 *
 * Administrátor u KAŽDÉ sekce kalkulace OCK i PROJ volí, jak sekci uvidí
 * obchodník (a vedoucí):
 *   zobrazit – normálně (výchozí; do matice se neukládá),
 *   skryt    – sekce se jim vůbec nekreslí,
 *   srolovat – sekce je sbalená a jde rozbalit.
 * Volby žijí v téže matici pod klíčem `sekce` ({ 'ock.rezie': 'skryt', … }),
 * takže na server cestují stejnou cestou (/api/zobrazeni, očista týmž kódem)
 * a přežijí obnovení stránky. Administrátor vidí vždy vše — volba je pro něj
 * jen ovládací prvek. Výpočtu se nic z toho nedotýká: skrytá sekce se dál
 * počítá, jen není vidět (stejné pravidlo jako sloupec Viditelné u položek). */

const ZOBRAZENI_SEKCE_VOLBY = ['zobrazit', 'skryt', 'srolovat'];

function zobrazeniSekceVolba(mat, klic) {
  const s = mat && mat.sekce;
  const v = s && s[klic];
  return (v === 'skryt' || v === 'srolovat') ? v : 'zobrazit';
}

function zobrazeniSekceNastav(mat, klic, volba) {
  if (!mat || typeof mat !== 'object') return mat;
  if (!mat.sekce || typeof mat.sekce !== 'object') mat.sekce = {};
  if (volba === 'skryt' || volba === 'srolovat') mat.sekce[klic] = volba;
  else delete mat.sekce[klic];    // 'zobrazit' (i nesmysl) = výchozí, neukládá se
  return mat;
}

/* ---------- výchozí zaškrtnutí položek (zadání 20. 8. 2026) ----------
 *
 * Sloupec „Výchozí“ u položek kalkulace (OCK volitelné, PROJ všechny řádky)
 * do 20. 8. 2026 jen ležel v zadání otevřené zakázky (`Z.volitelneVychozi`)
 * a NIC nedělal: nikdo ho nečetl, takže zaškrtnutí zmizelo s další zakázkou.
 * Teď má stejný domov jako režimy sekcí — matici zobrazení, klíč `vychozi`.
 * Znamená to: „takhle má vypadat NOVÁ zakázka pro všechny".
 *
 * Klíče:  ock.<klíč volitelné položky>            např. ock.leseniVnejsi
 *         proj.<klíč sekce>.<kid nebo název>      např. proj.zamereni.Zaměření
 * Hodnota je boolean „počítat / zaškrtnuto ve výchozím stavu".
 *
 * Ukládá se JEN odchylka od tvrdého výchozího stavu z DEFAULT_ZADANI(_PROJ):
 * když se admin vrátí na původní hodnotu, klíč z matice zmizí. Matice tak
 * nese jen to, co někdo opravdu přenastavil, a změna tvrdého výchozího stavu
 * v kódu se propíše i do zakázek, kde nikdo nic neměnil. */

/* Klíč `ock.pocitat:<původní název položky>` má vlastní tvar: názvy položek
 * nesou tečky („PLECHY - OPLECH. DVEŘÍ…"), takže by přes tečkové omezení
 * neprošly a sloupec Výchozí by u nich tiše nefungoval. */
const ZOBRAZENI_VYCHOZI_KLIC = /^(ock|proj)\.([^.]+(\.[^.]+)?|(pocitat|priplatek):.+)$/;

/* Předpona klíče pro „počítá se v nové zakázce" u běžné (nevolitelné)
 * položky kalkulace OCK. */
const ZOBRAZENI_POCITAT = 'ock.pocitat:';
/* A pro příplatkovou položku: „jde v nové zakázce do cenové nabídky"
 * (sloupec Nabídka). Klíč příplatku tečku neobsahuje, ale vlastní tvar
 * má i tak — ať se obě věci nepletou. */
const ZOBRAZENI_PRIPLATEK = 'ock.priplatek:';
/* Příplatky, které v NOVÉ zakázce do nabídky NEJDOU, i když je matice
 * nezná (#757, engineering — J. V. 24. 11. 2026: obchodník ho zaškrtne).
 * Kódový základ sloupce Výchozí: matice nese jen odchylku (výslovné true). */
const ZOBRAZENI_PRIPLATEK_ZAKLAD_MIMO = ['engineering'];
function zobrazeniPriplatekZaklad(key) {
  return ZOBRAZENI_PRIPLATEK_ZAKLAD_MIMO.indexOf(String(key)) < 0;
}

function zobrazeniPolozkaVychozi(mat, klic, zaklad) {
  const v = mat && mat.vychozi && mat.vychozi[klic];
  return typeof v === 'boolean' ? v : !!zaklad;
}

function zobrazeniPolozkaVychoziNastav(mat, klic, hodnota, zaklad) {
  if (!mat || typeof mat !== 'object') return mat;
  if (!ZOBRAZENI_VYCHOZI_KLIC.test(klic)) return mat;
  if (!mat.vychozi || typeof mat.vychozi !== 'object') mat.vychozi = {};
  if (!!hodnota === !!zaklad) delete mat.vychozi[klic];   // shoda s kódem = neukládá se
  else mat.vychozi[klic] = !!hodnota;
  if (!Object.keys(mat.vychozi).length) delete mat.vychozi;
  return mat;
}

/* Klíč položky PROJ: trvalá položka z ceníku má kid (přežije přejmenování),
 * ostatní se poznají podle názvu — ten je v DEFAULT_ZADANI_PROJ stabilní. */
function zobrazeniProjKlic(sekceKey, polozka) {
  const p = polozka || {};
  return 'proj.' + sekceKey + '.' + (p.kid || p.nazev || '');
}

/* Vtiskne výchozí zaškrtnutí do ČERSTVÉHO zadání nové zakázky.
 * Volá se hned po novaZakazka(), kdy zadání ještě nese tvrdé výchozí hodnoty
 * z kódu — ty slouží jako `zaklad`, proti kterému se matice porovnává.
 * Nikdy se nepouští na rozpracovanou zakázku: přepsalo by to práci
 * obchodníka. Vrací počet změněných položek (pro testy). */
function zobrazeniVychoziAplikuj(mat, zadaniOck, zadaniProj) {
  let zmen = 0;
  if (zadaniOck && typeof zadaniOck === 'object') {
    /* přechodové plechy mají v zadání vlastní pole, ne položku ve `volitelne` */
    const pl = zobrazeniPolozkaVychozi(mat, 'ock.prechodove', zadaniOck.prechodovePlechy);
    if (!!pl !== !!zadaniOck.prechodovePlechy) { zadaniOck.prechodovePlechy = pl; zmen++; }
    const vol = zadaniOck.volitelne || {};
    Object.keys(vol).forEach(k => {
      /* `prechodove` SEM NEPATŘÍ — vyřídilo se výš vlastním polem
       * `prechodovePlechy` (nález J. V. 16. 9. 2026: „stále nám nefunguje
       * zaškrtávání výchozích položek").
       *
       * Klíč `volitelne.prechodove` v zadání existuje a má výchozí hodnotu
       * `null`, což jádro čte jako „řiď se zadáním šachty". Tenhle cyklus ho
       * ale přepsal na true/false — a tím tu zálohu umlčel: od té chvíle měl
       * `volitelne.prechodove` přednost a zaškrtávátko, které píše do
       * `prechodovePlechy`, přestalo cokoli dělat. Matice tedy zapisovala
       * TOTÉŽ rozhodnutí na dvě místa a to druhé zabilo první. */
      if (k === 'prechodove') return;
      /* `prechMont` sem nepatří ze stejného důvodu, jen z druhé strany:
       * nenulová hodnota v tom poli znamená „tahle zakázka je z dob, kdy
       * měla montáž vlastní přepínač". Kdyby ji sem zapsala matice, tvářila
       * by se tak i zakázka právě založená a rovnou by vypadla z pravidla
       * o dvojici (J. V. 16. 9. 2026: nové pravidlo jen pro nové zakázky).
       * Montáž se ve sloupci Výchozí přepíná klíčem materiálu. */
      if (k === 'prechMont') return;
      const v = zobrazeniPolozkaVychozi(mat, 'ock.' + k, vol[k]);
      if (!!v !== !!vol[k]) { vol[k] = v; zmen++; }
    });
    /* Běžné (nevolitelné) položky kalkulace OCK: sloupec Výchozí říká, jestli
     * se položka v NOVÉ zakázce vůbec počítá. Matice nese jen odchylky, tedy
     * výhradně položky VYPNUTÉ — základ je „počítá se". */
    const mv = (mat && mat.vychozi) || {};
    const vyrazene = Object.keys(mv)
      .filter(k => k.indexOf(ZOBRAZENI_POCITAT) === 0 && mv[k] === false)
      .map(k => k.slice(ZOBRAZENI_POCITAT.length));
    const dnes = Array.isArray(zadaniOck.nepocitat) ? zadaniOck.nepocitat : [];
    if (vyrazene.join('\u0000') !== dnes.join('\u0000')) {
      zadaniOck.nepocitat = vyrazene;
      zmen += Math.abs(vyrazene.length - dnes.length) || 1;
    }
    /* Příplatky: matice nese jen ty, které se do nabídky dávat NEMAJÍ —
     * základ je „jde do nabídky". V zadání je to `priplatkyVynechat`. */
    const vynechane = Object.keys(mv)
      .filter(k => k.indexOf(ZOBRAZENI_PRIPLATEK) === 0 && mv[k] === false)
      .map(k => k.slice(ZOBRAZENI_PRIPLATEK.length));
    /* #757: příplatek se základem „mimo nabídku" zůstane mimo, dokud ho
     * matice výslovně nezapne — ale jen v zadání, které ho z kódu nese
     * (nová kalkulace s příznakem kalkVerze ≥ 2, viz kalkNova v engine.js). */
    ZOBRAZENI_PRIPLATEK_ZAKLAD_MIMO.forEach(k => {
      if (mv[ZOBRAZENI_PRIPLATEK + k] === true || vynechane.indexOf(k) >= 0) return;
      if (k === 'engineering' && !(Number.isInteger(zadaniOck.kalkVerze) && zadaniOck.kalkVerze >= 2)) return;
      vynechane.push(k);
    });
    const dnesP = Array.isArray(zadaniOck.priplatkyVynechat) ? zadaniOck.priplatkyVynechat : [];
    if (vynechane.join('\u0000') !== dnesP.join('\u0000')) {
      zadaniOck.priplatkyVynechat = vynechane;
      zmen += Math.abs(vynechane.length - dnesP.length) || 1;
    }
    /* Lešení pro dokončení hlavy šachty se řídí i typem šachty (#546). */
    zmen += zobrazeniLeseniHlavaTyp(mat, zadaniOck);
  }
  if (zadaniProj && Array.isArray(zadaniProj.sekce)) {
    zadaniProj.sekce.forEach(s => {
      (s.polozky || []).forEach(p => {
        const pocitat = zobrazeniPolozkaVychozi(mat, zobrazeniProjKlic(s.key, p), !p.vyrazeno);
        if (pocitat === !!p.vyrazeno) {          // liší se od dnešního stavu
          if (pocitat) delete p.vyrazeno; else p.vyrazeno = true;
          zmen++;
        }
      });
    });
  }
  return zmen;
}

/* LEŠENÍ PRO DOKONČENÍ HLAVY ŠACHTY JEN U INTERIÉROVÉ ŠACHTY (#546,
 * požadavek obchodu 29. 10. 2026: „Lešení pro dokončení hlavy šachty se
 * používá pouze pro interiérovou šachtu. Venkovní přístavba to nepotřebuje.
 * Pro venkovní to můžeš vždy nechat prázdné bez výběru jak v základní ceně,
 * tak i v příplatcích.")
 *
 * Výchozí stav položky podle typu šachty:
 *   exteriérová — NEvybraná v základní ceně (`volitelne.leseniHlava = false`)
 *     a v příplatcích mimo nabídku (`'leseniHlava'` v `priplatkyVynechat`);
 *   interiérová — jako dosud podle sloupce Výchozí (matice `ock.leseniHlava`
 *     a `ock.priplatek:leseniHlava`, bez odchylky hodnota z kódu).
 *
 * Je to VÝCHOZÍ STAV, ne zákaz: obchodník položku ručně zaškrtnout smí.
 * Jeho ruční volbu nese zadání v příznaku `leseniHlavaRucne` (píše ho UI při
 * kliknutí na položku ve Volitelných nebo ve sloupci Nabídka) a tahle funkce
 * se pak položky nedotkne.
 *
 * Volá se jen na ČERSTVÉ zadání (zobrazeniVychoziAplikuj — nová zakázka)
 * a při přepnutí typu šachty (typSachtyPrepni). Při otevření uložené zakázky
 * NE: starou exteriérovou variantu by to tiše zlevnilo. Vrací počet změn. */
/* Výchozí stav lešení hlavy pro typ šachty (K39-N1, kolo 39): čistá funkce,
 * kterou sdílí pravidlo níž i kontrola ruční volby v typSachtyPrepni. */
function zobrazeniLeseniHlavaVychozi(mat, typ) {
  const ext = typ === 'exteriérová';   // jako engine.js
  const DZ = (typeof DEFAULT_ZADANI !== 'undefined' && DEFAULT_ZADANI) || {};
  const zakladKod = !!((DZ.volitelne || {}).leseniHlava);
  return {
    vZaklade: ext ? false : zobrazeniPolozkaVychozi(mat, 'ock.leseniHlava', zakladKod),
    vNabidce: ext ? false : zobrazeniPolozkaVychozi(mat, ZOBRAZENI_PRIPLATEK + 'leseniHlava', true),
  };
}

/* Odpovídá stav lešení hlavy v zadání výchozímu stavu pro daný typ? Porovnává
 * obojí: zaškrtnutí v základní ceně i vynechání z nabídky příplatků (K39-N1).
 * Zakázka uložená před v2.11.3 nemá příznak `leseniHlavaRucne`, i když ji
 * obchodník přenastavil — odchylka od výchozího stavu je pak jediná stopa
 * po ruční volbě. */
function zobrazeniLeseniHlavaJeVychozi(mat, zadaniOck, typ) {
  if (!zadaniOck || typeof zadaniOck !== 'object') return true;
  const v = zobrazeniLeseniHlavaVychozi(mat, typ);
  const vZaklade = !!((zadaniOck.volitelne || {}).leseniHlava);
  const vyn = Array.isArray(zadaniOck.priplatkyVynechat) ? zadaniOck.priplatkyVynechat : [];
  const vNabidce = vyn.indexOf('leseniHlava') < 0;
  return vZaklade === v.vZaklade && vNabidce === v.vNabidce;
}

function zobrazeniLeseniHlavaTyp(mat, zadaniOck) {
  if (!zadaniOck || typeof zadaniOck !== 'object' || zadaniOck.leseniHlavaRucne) return 0;
  const { vZaklade, vNabidce } = zobrazeniLeseniHlavaVychozi(mat, zadaniOck.typSachty);
  let zmen = 0;
  if (!zadaniOck.volitelne || typeof zadaniOck.volitelne !== 'object') zadaniOck.volitelne = {};
  if (!!zadaniOck.volitelne.leseniHlava !== vZaklade) { zadaniOck.volitelne.leseniHlava = vZaklade; zmen++; }
  const vyn = Array.isArray(zadaniOck.priplatkyVynechat) ? zadaniOck.priplatkyVynechat : [];
  const jeVynechan = vyn.indexOf('leseniHlava') >= 0;
  if (jeVynechan === vNabidce) {
    zadaniOck.priplatkyVynechat = vNabidce ? vyn.filter(k => k !== 'leseniHlava') : vyn.concat(['leseniHlava']);
    zmen++;
  }
  return zmen;
}

/* Je zadání pořád takové, jaké ho vyrobil kód — tedy se sloupcem Výchozí ještě
 * nikdo nic neudělal a nikdo do něj nesáhl?
 *
 * NÁLEZ 10. 9. 2026 (hlásil J. V.: „jaktože mám u nové zakázky předvybrané
 * příplatky, když ve výchozím výběru má být pouze lešení?"). Matice se do
 * zakázky vtiskne jen v `novaZakazkaUI()`. Jenže aplikace startuje zakázkou
 * založenou hned při načtení skriptu (`let ZAK = novaZakazka()`) — dávno
 * předtím, než se po přihlášení stáhne matice ze serveru. Kdo po otevření
 * aplikace rovnou začal počítat, dostal zakázku podle tvrdých hodnot z kódu
 * a sloupec Výchozí jako by neexistoval.
 *
 * Matici tedy jde vtisknout i dodatečně, ale JEN do zakázky, se kterou ještě
 * nikdo nepracoval. Porovnává se proti čerstvě vyrobenému vzoru a jen v těch
 * polích, která matice vůbec mění: co si obchodník nastavil sám, se nesmí
 * přepsat. Vzor si dodá volající (`novaVariantaData()`), aby tenhle modul
 * nemusel znát zakazka.js. */
function zobrazeniVychoziNedotcene(zadaniOck, zadaniProj, vzorOck, vzorProj) {
  const seznamSedi = (a, b) => JSON.stringify((Array.isArray(a) ? a : []).slice().sort())
    === JSON.stringify((Array.isArray(b) ? b : []).slice().sort());
  const zd = zadaniOck || {}, vz = vzorOck || {};
  if (!seznamSedi(zd.priplatkyVynechat, vz.priplatkyVynechat)) return false;
  if (!seznamSedi(zd.nepocitat, vz.nepocitat)) return false;
  if (!!zd.prechodovePlechy !== !!vz.prechodovePlechy) return false;
  const vol = zd.volitelne || {}, volVz = vz.volitelne || {};
  const klice = Object.keys(vol).concat(Object.keys(volVz));
  for (const k of klice) if (!!vol[k] !== !!volVz[k]) return false;
  /* PROJ: matice sahá jen na příznak `vyrazeno` u položek sekcí. */
  const sekce = (zadaniProj && Array.isArray(zadaniProj.sekce)) ? zadaniProj.sekce : null;
  const sekceVz = (vzorProj && Array.isArray(vzorProj.sekce)) ? vzorProj.sekce : null;
  if (sekce && sekceVz) {
    if (sekce.length !== sekceVz.length) return false;
    for (let i = 0; i < sekce.length; i++) {
      const p = sekce[i].polozky || [], pv = sekceVz[i].polozky || [];
      if (p.length !== pv.length) return false;
      for (let j = 0; j < p.length; j++) if (!!p[j].vyrazeno !== !!pv[j].vyrazeno) return false;
    }
  }
  return true;
}

/* Liší se matice od dnešního stavu? Používá se v souhrnu Nastavení, aby bylo
 * na první pohled vidět, že někdo něco přenastavil. */
function zobrazeniZmeny(mat) {
  const v = zobrazeniVychozi(), m = zobrazeniOciste(mat), zm = [];
  ZOBRAZENI_PRVKY.forEach(p => ZOBRAZENI_ROLE_MATICE.forEach(r => {
    if (v[p.klic][r] !== m[p.klic][r]) zm.push({ klic: p.klic, role: r, nyni: m[p.klic][r] });
  }));
  return zm;
}

if (typeof module !== 'undefined')
  module.exports = {
    ZOBRAZENI_PRVKY, ZOBRAZENI_SKUPINY, ZOBRAZENI_ROLE_VZDY, ZOBRAZENI_ROLE_PRIDELITELNE,
    ZOBRAZENI_ROLE_MATICE,
    zobrazeniVychozi, zobrazeniPrvek, zobrazeniSmi, zobrazeniOciste, zobrazeniZmeny,
    zobrazeniVidi, zobrazeniPredloha, zobrazeniAdminZamcene, zobrazeniAdminZamekPorusen,
    ZOBRAZENI_KLIC_NAKLADY,
    ZOBRAZENI_SEKCE_VOLBY, zobrazeniSekceVolba, zobrazeniSekceNastav,
    ZOBRAZENI_POCITAT, ZOBRAZENI_PRIPLATEK, ZOBRAZENI_PRIPLATEK_ZAKLAD_MIMO, zobrazeniPriplatekZaklad,
    zobrazeniPolozkaVychozi, zobrazeniPolozkaVychoziNastav,
    zobrazeniProjKlic, zobrazeniVychoziAplikuj, zobrazeniVychoziNedotcene,
    zobrazeniLeseniHlavaTyp, zobrazeniLeseniHlavaVychozi, zobrazeniLeseniHlavaJeVychozi,
  };
