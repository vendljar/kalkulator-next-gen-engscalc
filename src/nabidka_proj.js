/* ============================================================
 * NABÍDKA PROJ (OVP-CN) – cenová nabídka projekčních
 * a inženýrských činností podle VZORu ENGINEERS CZ
 * ------------------------------------------------------------
 * Předloha: „2026OVPCN01xx_Cenová nabídka_CN Engineers CZ … V Z O R.doc".
 * Struktura dokumentu (nadpisy, rozsahy činností, platební podmínky,
 * termíny) je přepsaná 1:1 z VZORu; CENY se dosazují z Kalkulace PROJ
 * (engine_proj.js), takže se nabídka nikdy nerozejde s kalkulací.
 *
 * Mapování sekcí VZOR → Kalkulace PROJ:
 *   ZAMĚŘENÍ (ZA)                → zamereni
 *   STUDIE PROVEDITELNOSTI část 1 → zamereni   (tatáž činnost jako ZA)
 *   STUDIE PROVEDITELNOSTI část 2 → studie
 *   STUDIE PROVEDITELNOSTI část 3 → projednani
 *   DPZ                          → dpz
 *   INŽENÝRSKÁ ČINNOST (IČ)      → ic
 *   DPS                          → dps
 *   EZC                          → ezc
 *   KOLAUDAČNÍ ŘÍZENÍ            → kolaudace
 *   GEODETICKÉ ZAMĚŘENÍ          → geodet
 *   AUTORSKÝ DOZOR (AD)          → paušál z NABIDKA_PROJ_SAZBY (není v kalkulaci)
 *
 * DŮLEŽITÉ: tento soubor NEMĚNÍ Kalkulaci PROJ ani její ceník. Je to jen
 * další „odběratel" jejího výsledku – stejně jako nabidka.js u OCK.
 *
 * Texty: obyčejný řetězec se překládá slovníkem (preklad.js), objekt
 * { cz: '…' } je souvislá právní/technická próza, která zůstává česky
 * (viz odstavec „Jazykové mutace" v roadmapě). Nic se nikdy nevymýšlí.
 * ============================================================ */

/* Paušály z VZORu, které nejsou položkou Kalkulace PROJ.
 * Drží se zvlášť, aby šly změnit bez zásahu do výpočetního jádra. */
const NABIDKA_PROJ_SAZBY = {
  variantaSpKc: 8500,        // každá další varianta řešení pro památkáře
  autorskyDozorKcMesic: 35000,
  autorskyDozorMaxHodin: 30,
  dphPct: 21,                // použije se, nemá-li varianta vlastní ceník
  /* Splatnost je od #367 (19. 10. 2026) firemní údaj (Nastavení → Firma,
   * podminky.proj.splatnostDni); getter ji čte odtamtud, ať starší volající
   * `NABIDKA_PROJ_SAZBY.splatnostDni` dostanou totéž co krycí list. */
  get splatnostDni() { return nabidkaProjPodmEf().proj.splatnostDni; },
  /* 12. 8. 2026: platnost nabídky dva měsíce (rozhodnutí J. V.); do té doby tři.
   * Číslo je tady i v krycím listu PROJ — bere si ho odsud, ať se nerozejdou. */
  platnostMesicu: 2,
};

/* `varianta` (K3-N2, J. V. 20. 10. 2026): zamčená varianta se snímkem
 * (`data.kryciProj.zmrazenoPodminky`, kryciProjZmrazPodminky) tiskne texty
 * nabídky z doby odeslání; bez snímku a bez varianty = aktuální Firma. */
function nabidkaProjPodmEf(varianta) {
  const P = (typeof PODMINKY !== 'undefined') ? PODMINKY
    : ((typeof require === 'function') ? require('./podminky.js').PODMINKY : null);
  const f = (typeof firmaAktualni === 'function') ? firmaAktualni() : {};
  const d = varianta && varianta.data;
  const snimek = varianta && varianta.zamek && varianta.zamek.zamceno && d && d.kryciProj && d.kryciProj.zmrazenoPodminky;
  if (snimek) return P.podminkyEfZmrazene(f, snimek);
  const ef = P.podminkyEf(f);
  /* D8 (J. V. 19. 11. 2026): čísla v textu termínů z tabulky lhůt PROJ
   * (Firma). Zamčená varianta bez snímku (odeslaná před v20.10.2) tiskne
   * výchozí tabulku — změna tabulky ji nemění. */
  const LM = (typeof lhutyProjEf === 'function') ? { lhutyProjEf, lhutyProjVychozi }
    : ((typeof require === 'function') ? require('./lhuty_proj.js') : null);
  if (LM) ef.lhutyProj = (varianta && varianta.zamek && varianta.zamek.zamceno) ? LM.lhutyProjVychozi() : LM.lhutyProjEf(f && f.lhutyProj);
  return ef;
}

/* AUTORSKÝ DOZOR JEN KDYŽ SE NABÍZÍ (připomínka obchodníka a obchodního technika,
 * rozhodnutí J. V. 14. 10. 2026). Do té doby nabídka PROJ, krycí list PROJ
 * i šablona Word tiskly blok AD (popis, měsíční sazba, platební podmínky)
 * vždy — i zákazníkovi, kterému se dozor nenabízel, a obchodník ho mazal
 * ve Wordu ručně. Volba „Nabízet autorský dozor" žije v zadání PROJ varianty
 * (`proj.zadani.nabizetAD`); NOVÁ varianta ji dostane rovnou s hodnotou
 * false (novaVariantaData v zakazka.js), takže výchozí je nenabízet.
 * Stará data volbu nemají — u nich platí chování jako dřív (AD se tiskne),
 * aby se už uložená ani odeslaná nabídka nezměnila. */
function nabidkaProjNabiziAD(varianta) {
  const z = varianta && varianta.data && varianta.data.proj && varianta.data.proj.zadani;
  return !(z && z.nabizetAD === false);
}

/* ÚVOD NABÍDKY PROJ PODLE ROZSAHU (P11 / K12-N45, schváleno J. V. 25. 9. 2026).
 *
 * Do 25. 9. byl odstavec „Naše NABÍDKA a doporučení" pevný: sliboval
 * zaměření, studii i projednání s Odborem památkové péče HMP i nabídkám,
 * které nic z toho neobsahovaly (12. kolo čtyři z pěti, 13. kolo K13-01
 * a K13-08), a nabídka jen na DPS začínala „v počáteční fázi nabízíme
 * ZAMĚŘENÍ…". Teď věta = sekce: tiskne se, jen když je sekce v rozsahu.
 * Věty se skládají do tří odstavců jako dřív (průzkum a studie; povolení;
 * provedení). První věta nabídky vždy začíná „V rámci zamýšlené VÝSTAVBY
 * VÝTAHU A VÝTAHOVÉ ŠACHTY" — proto má každá věta i podobu `prvni`. */
const NABIDKA_PROJ_UVOD = [
  [ { sekce: 'zamereni',
      cz: 'V rámci zamýšlené VÝSTAVBY VÝTAHU A VÝTAHOVÉ ŠACHTY v počáteční fázi nabízíme ZAMĚŘENÍ a ZPRACOVÁNÍ VÝSTUPŮ ZE ZAMĚŘENÍ uvažovaného umístění výtahu.',
      prvni: 'V rámci zamýšlené VÝSTAVBY VÝTAHU A VÝTAHOVÉ ŠACHTY v počáteční fázi nabízíme ZAMĚŘENÍ a ZPRACOVÁNÍ VÝSTUPŮ ZE ZAMĚŘENÍ uvažovaného umístění výtahu.' },
    { sekce: 'studie',
      cz: 'Z podkladů a prohlídky navrhneme varianty řešení a vybranou variantu zpracujeme ve STUDII PROVEDITELNOSTI.',
      /* původní věta — jen pro dotisk nabídky odeslané před #569 */
      czStare: 'Z výsledku zaměření navrhneme varianty řešení a vybranou variantu zpracujeme ve STUDII PROVEDITELNOSTI.',
      prvni: 'V rámci zamýšlené VÝSTAVBY VÝTAHU A VÝTAHOVÉ ŠACHTY navrhneme varianty řešení a vybranou variantu zpracujeme ve STUDII PROVEDITELNOSTI.' },
    { sekce: 'projednani',
      cz: 'Součástí nabídkové ceny je i projednání této studie s Odborem památkové péče HMP.',
      prvni: 'V rámci zamýšlené VÝSTAVBY VÝTAHU A VÝTAHOVÉ ŠACHTY nabízíme projednání STUDIE PROVEDITELNOSTI s Odborem památkové péče HMP.' } ],
  [ { sekce: 'dpz',
      cz: 'Po vyjasnění technických detailů vypracujeme PROJEKTOVOU DOKUMENTACI PRO POVOLENÍ ZÁMĚRU (DPZ) obsahující projekt pro řízení o povolení záměru.',
      prvni: 'V rámci zamýšlené VÝSTAVBY VÝTAHU A VÝTAHOVÉ ŠACHTY vypracujeme PROJEKTOVOU DOKUMENTACI PRO POVOLENÍ ZÁMĚRU (DPZ) obsahující projekt pro řízení o povolení záměru.' },
    { sekce: 'ic',
      cz: 'Součástí nabídky je i INŽENÝRSKÁ ČINNOST (vyřízení POVOLENÍ ZÁMĚRU).',
      prvni: 'V rámci zamýšlené VÝSTAVBY VÝTAHU A VÝTAHOVÉ ŠACHTY nabízíme INŽENÝRSKOU ČINNOST (vyřízení POVOLENÍ ZÁMĚRU).' } ],
  [ { sekce: 'dps',
      cz: 'Po získání rozhodnutí stavebního úřadu o povolení záměru lze pokračovat PROVÁDĚCÍM PROJEKTEM (DPS).',
      prvni: 'V rámci zamýšlené VÝSTAVBY VÝTAHU A VÝTAHOVÉ ŠACHTY nabízíme PROVÁDĚCÍ PROJEKT (DPS).' },
    { sekce: 'ezc',
      cz: 'Nabízíme i POLOŽKOVÝ ROZPOČET na samotnou realizaci stavby.',
      prvni: 'V rámci zamýšlené VÝSTAVBY VÝTAHU A VÝTAHOVÉ ŠACHTY nabízíme POLOŽKOVÝ ROZPOČET na samotnou realizaci stavby.' } ],
];
const NABIDKA_PROJ_UVOD_ZAVER = 'Všechny nabízené činnosti jsou popsány na dalších stránkách naší nabídky.';

/* ÚVOD UPRAVENÝ OBCHODNÍKEM (D2, rozhodnutí J. V. 20. 10. 2026, šablona
 * obchodníka). Úvod se dál předvyplní podle nabízených činností; obchodník
 * ho u varianty smí přepsat (`proj.zadani.uvodNabidkyRucne`, odstavce
 * oddělené koncem řádku) a tlačítkem „Vrátit výchozí" vrátit. S ručním
 * textem se ukládá i výchozí znění, ze kterého obchodník vycházel
 * (`uvodNabidkyZaklad`) — když se pak změní nabízené činnosti, aplikace
 * upozorní, že ruční text nemusí sedět. Zadání patří variantě, takže
 * zamčená (odeslaná) varianta drží svůj text. Ruční text je česky
 * a platí pro český dokument; EN/DE/FR tisknou výchozí přeložený úvod. */
function nabidkaProjUvodRucne(zadani) {
  const t = zadani && typeof zadani.uvodNabidkyRucne === 'string' ? zadani.uvodNabidkyRucne.trim() : '';
  return t;
}
/* true = ruční úvod vznikl nad jiným výchozím zněním, než jaké dávají
 * dnešní nabízené činnosti. `vychoziCz` = výchozí úvod (odstavce \n). */
/* `vychoziStareCz` (#569): výchozí úvod podle znění před přeformulováním
 * věty o studii — ruční úvod napsaný nad ním „nesedí" jen tehdy, když se
 * změnily činnosti, ne kvůli nové větě. */
function nabidkaProjUvodNesedi(zadani, vychoziCz, vychoziStareCz) {
  if (!nabidkaProjUvodRucne(zadani)) return false;
  const z = zadani.uvodNabidkyZaklad;
  if (typeof z !== 'string') return false;
  if (vychoziStareCz != null && z.trim() === String(vychoziStareCz).trim()) return false;
  return z.trim() !== String(vychoziCz || '').trim();
}

/* STUDIE PROVEDITELNOSTI BEZ SEKCE ZAMĚŘENÍ (#569, e-mail D. Sikory
 * 2. 11. 2026: „sekci zaměření prosím úplně vymaž ze studie proveditelnosti.
 * Zaměření budeme nabízet pouze jako samostatnou položku"). Studie má od té
 * doby dvě části (dřívější část 2 → 1, část 3 → 2), „část 1" se zaměřením
 * a její cena (odkaz na cenu ZA) se netisknou a věty, které předpokládaly
 * naše zaměření, mají neutrální znění. Cena se nemění.
 *   Odeslaná (zamčená) nabídka se nemění: znění se pozná podle razítka
 * `studieBezZamereni` ve zmrazeném výsledku PROJ (engine_proj.js). Nabídka
 * odeslaná dřív ho nemá → dotisk dá původní text. Rozpracovaná varianta
 * počítá živě, takže razítko má vždy. */
function nabidkaProjStudieBezZamereni(varianta) {
  if (!varianta) return true;
  const z = varianta.zamek;
  if (!(z && z.zamceno)) return true;               // rozpracovaná = nové znění
  const p = z.vysledek && z.vysledek.proj;         // otisk z okamžiku odeslání (zamekVysledek)
  return !!(p && p.studieBezZamereni === true);
}
/* DPZ BEZ NAŠEHO ZAMĚŘENÍ (#573, rozhodnutí J. V. 6. 11. 2026 po #569):
 * texty DPZ už nepředpokládají naše zaměření — dokumentace stávajícího
 * stavu vychází „z původní dokumentace a prohlídky" a termín hrubopisu DPZ
 * bez studie běží „od předání podkladů" (PODMINKY_TERMIN_DPZ). Cena se
 * nemění, samostatné zaměření (ZA) beze změny. Odeslaná (zamčená) nabídka
 * se nemění: rozhoduje razítko `dpzBezZamereni` ve zmrazeném výsledku PROJ
 * (engine_proj.js); nabídka odeslaná dřív ho nemá → dotisk dá původní text. */
function nabidkaProjDpzBezZamereni(varianta) {
  if (!varianta) return true;
  const z = varianta.zamek;
  if (!(z && z.zamceno)) return true;               // rozpracovaná = nové znění
  const p = z.vysledek && z.vysledek.proj;
  return !!(p && p.dpzBezZamereni === true);
}
/* Řádek „dokumentace stávajícího stavu" v rozsahu DPZ (část 1). */
const NABIDKA_PROJ_DPZ_STAVAJICI = {
  stare: 'dokumentace stávajícího stavu – stav vycházející ze zaměření a původní dokumentace',
  nove: 'dokumentace stávajícího stavu – stav vycházející z původní dokumentace a prohlídky',
};
/* Přečíslování částí studie v novém znění (online i Word, všechny jazyky
 * přes slovník). */
const NABIDKA_PROJ_STUDIE_CASTI = {
  'Studie proveditelnosti – část 2': 'Studie proveditelnosti – část 1',
  'Studie proveditelnosti – část 3': 'Studie proveditelnosti – část 2',
  'CENA ZA STUDII PROVEDITELNOSTI – část 2': 'CENA ZA STUDII PROVEDITELNOSTI – část 1',
  'CENA ZA STUDII PROVEDITELNOSTI – část 3': 'CENA ZA STUDII PROVEDITELNOSTI – část 2',
};
/* Neutrální znění řádku PŮVODNÍ STAV (studie už nevychází z našeho zaměření). */
const NABIDKA_PROJ_PUVODNI_STAV = {
  stare: 'PŮVODNÍ STAV – grafický výstup ze zaměření, průmět reality z průzkumu s původní dokumentací stavby',
  nove: 'PŮVODNÍ STAV – grafický výstup z podkladů a prohlídky, průmět reality z průzkumu s původní dokumentací stavby',
};

/* CESTOVNÉ U AKCE MIMO PRAHU (D2, rozhodnutí J. V. 20. 10. 2026, šablona
 * nabídky PROJ obchodníka rev. 33). `{X}` = cena 1 výjezdu technika
 * v měně dokumentu. U ZAMĚŘENÍ, STUDIE, DPZ a KOLAUDACE je výjezd v ceně
 * činnosti (přičítá ho engine_proj.js), u DPZ a KOLAUDACE s dovětkem
 * o dalších cestách; u IČ a AD se cena výjezdu jen uvede. Akce v Praze
 * (přepínač vypnutý) nebo bez ceny výjezdu = nic se netiskne. */
const NABIDKA_PROJ_CESTOVNE = {
  zahrnuje: 'Cena zahrnuje i cestovní náklady na 1 výjezd technika na stavbu ({X} bez DPH).',
  dalsi: 'Případné další cesty budou fakturovány individuálně.',
  ic: 'Cena NEZAHRNUJE cestovní náklady – případné cesty budou fakturovány individuálně ve výši {X} bez DPH za jeden výjezd.',
  ad: 'Cestovní náklady na každý 1 výjezd AD na stavbu ({X} bez DPH) budou fakturovány individuálně.',
};
/* Kde se co tiskne: klíč = sekce kalkulace (ad = autorský dozor), symbol =
 * {{PROJ_CESTOVNE_<symbol>}} šablony PROJ v8, vety = klíče z výčtu výš. */
const NABIDKA_PROJ_CESTOVNE_KDE = {
  zamereni: { symbol: 'ZAMERENI', vety: ['zahrnuje'], prictene: true },
  studie: { symbol: 'SP', vety: ['zahrnuje'], prictene: true },
  dpz: { symbol: 'DPZ', vety: ['zahrnuje', 'dalsi'], prictene: true },
  ic: { symbol: 'IC', vety: ['ic'] },
  kolaudace: { symbol: 'KOLAUDACE', vety: ['zahrnuje', 'dalsi'], prictene: true },
  ad: { symbol: 'AD', vety: ['ad'] },
};

/* Odstavce úvodu pro sekce v rozsahu. `vRozsahu(sekce)` rozhoduje stejně
 * jako u ostatních bloků nabídky (sekce s cenou). */
/* `stare` = znění z doby před #569 (dotisk odeslané nabídky). */
function nabidkaProjUvod(vRozsahu, P, stare) {
  const T = typeof P === 'function' ? P : (t => t);
  let prvni = true;
  const odst = [];
  NABIDKA_PROJ_UVOD.forEach(skupina => {
    const vety = skupina.filter(v => vRozsahu(v.sekce)).map(v => {
      const t = prvni ? v.prvni : ((stare && v.czStare) || v.cz); prvni = false; return T(t);
    });
    if (vety.length) odst.push(vety.join(' '));
  });
  if (odst.length) odst.push(T(NABIDKA_PROJ_UVOD_ZAVER));
  return odst;
}

/* Úvod rozsahu DPZ (D1, 20. 10. 2026): se studií v nabídce „navazuje na
 * vzájemně odsouhlasenou STUDII PROVEDITELNOSTI. Ta rozpracovává…", bez ní
 * DPZ „rozpracovává…" rovnou — nabídka nesmí navazovat na studii, kterou
 * zákazníkovi nenabízíme. */
const NABIDKA_PROJ_DPZ_UVOD = {
  studie: 'Dokumentace pro povolení záměru (DPZ) navazuje na vzájemně odsouhlasenou STUDII PROVEDITELNOSTI. Ta rozpracovává dokumentaci dle platné vyhlášky do legislativou požadované úrovně s autorizacemi inženýrů dle příslušných oborů.',
  bez: 'Dokumentace pro povolení záměru (DPZ) rozpracovává dokumentaci dle platné vyhlášky do legislativou požadované úrovně s autorizacemi inženýrů dle příslušných oborů.',
  zaver: 'Dokumentace pro povolení záměru obsahuje tyto části:',
};

/* PŘEDÁNÍ DÍLA JEN V PDF (#862, J. V. 3. 12. 2026 na žádost obchodu — tištěné
 * dokumenty se standardně už neposkytují). Věta pod cenou studie: nová (neodeslaná)
 * nabídka a odeslaná po #862 (značka predaniPdfTisk ve snímku podmínek PROJ) tisknou
 * `nove` — přeloženou slovníkem v EN/DE/FR. Nabídka odeslaná dřív se dotiskne, jak
 * odešla: `stare` jako souvislá próza { cz } (česky i v EN/DE/FR). */
const NABIDKA_PROJ_PREDANI = {
  stare: 'Zhotovitel předá objednateli dílo v počtu 2 paré tištěné dokumentace včetně elektronické podoby v PDF.',
  nove: 'Zhotovitel předá objednateli dílo v elektronické podobě ve formátu PDF. Tištěnou dokumentaci dodá na vyžádání objednatele.',
};
function nabidkaProjPredaniPdf(varianta) {
  if (!(varianta && varianta.zamek && varianta.zamek.zamceno)) return true;   // rozpracovaná = nové znění
  const kp = varianta.data && varianta.data.kryciProj;
  return !!(kp && kp.zmrazenoPodminky && kp.zmrazenoPodminky.predaniPdfTisk === 1);
}

/* Definice dokumentu – pořadí i znění podle VZORu.
 * typ: 'nadpis' | 'proza' | 'rozsah' | 'cena' | 'seznam' | 'pary' | 'pozn' */
const NABIDKA_PROJ_DEF = [
  { typ: 'proza', nadpis: 'Popis záměru', klic: 'popisZameru', odstavce: [] },

  /* Úvod se skládá z vět podle sekcí v rozsahu (P11 / K12-N45, schváleno
   * J. V. 25. 9. 2026) — viz NABIDKA_PROJ_UVOD a nabidkaProjUvod(). */
  { typ: 'proza', nadpis: 'Naše NABÍDKA a doporučení', klic: 'uvodNabidky', odstavce: [] },

  { typ: 'nadpis', text: 'ROZSAH NABÍDKY' },

  /* ---------------- ZAMĚŘENÍ (ZA) ---------------- */
  { typ: 'rozsah', nadpis: 'ZAMĚŘENÍ A ZPRACOVÁNÍ VÝSTUPŮ (ZA)', sekce: 'zamereni', radky: [
    ['Stavebně technický průzkum a zaměření', 'zajištění původní dokumentace stavby v potřebném rozsahu od investora nebo z archivu stavebního úřadu', 'zamereni'],
    ['Stavebně technický průzkum a zaměření', 'detailní zaměření 3D skenerem dotčených částí objektu (ověření reálných rozměrů pro eliminaci chyby původní PD k objektu)'],
    ['Stavebně technický průzkum a zaměření', 'zpracování výstupu ze zaměření', 'zamereni:Výstup'],
    ['Stavebně technický průzkum a zaměření', 'vizuální prohlídka objektu stavebně technických návazností, které mají vliv na úpravu výtahové šachty v objektu'],
    ['Stavebně technický průzkum a zaměření', 'pořízení detailní fotodokumentace', 'zamereni'],
  ] },
  { typ: 'cena', nadpis: 'CENA ZA ZAMĚŘENÍ A ZPRACOVÁNÍ VÝSTUPŮ', sekce: 'zamereni',
    popis: 'Cena ZAMĚŘENÍ zamýšleného prostoru pro umístění výtahu, stavebně technický průzkum a zpracování výstupů.' },

  /* ---------------- STUDIE PROVEDITELNOSTI (SP; do #935 „ST“) ---------------- */
  /* ST se řídí STUDIÍ, ne zaměřením (23. 8. 2026, hlášeno J. V.: „některé části
   * nabídky se nám propisují, i když v kalkulaci nejsou vybrané").
   * Zaměření je ve VZORu dvakrát — jednou samostatně jako ZA a podruhé jako
   * část 1 studie. Blok byl proto vázaný i na `zamereni`, takže zákazníkovi,
   * který si objednal jen zaměření, se vytiskla celá hlavička STUDIE
   * PROVEDITELNOSTI i s cenou za „část 1" — tedy nabídka na něco, co si
   * nekoupil, a tatáž částka podruhé. Řádky části 1 proto nesou 'studie':
   * jsou obsahem studie, ne samostatnou položkou. */
  { typ: 'rozsah', nadpis: 'STUDIE PROVEDITELNOSTI (SP)', sekce: ['studie', 'projednani'], uvod: [
    { cz: 'Studie proveditelnosti – podoba úprav domu, umístění výtahové šachty a technologie výtahu – se zpracovává jako prvotní dokumentace, do které se zapracují veškeré požadavky investora v kombinaci s realizovatelností záměru a legislativních požadavků. Tím se docílí podkladu, který poté slouží nejen pro projednání záměru na stavebním úřadě, ale je možné ho dále rozpracovat do dalších stupňů projektových dokumentací.' },
  ], radky: [
    /* Část 1 se zaměřením (4. prvek 'stare') se od #569 tiskne jen v dotisku
     * nabídky odeslané dřív — viz nabidkaProjStudieBezZamereni. */
    ['Studie proveditelnosti – část 1', '', 'studie', 'stare'],
    ['Stavebně technický průzkum a zaměření', 'zajištění původní dokumentace stavby v potřebném rozsahu od investora nebo z archivu stavebního úřadu', 'studie', 'stare'],
    ['Stavebně technický průzkum a zaměření', 'detailní zaměření 3D skenerem dotčených částí objektu', 'studie', 'stare'],
    ['Stavebně technický průzkum a zaměření', 'zpracování výstupu ze zaměření', 'studie', 'stare'],  /* část 1 studie – vlastní položka to není */
    ['Stavebně technický průzkum a zaměření', 'vizuální prohlídka objektu stavebně technických návazností', 'studie', 'stare'],
    ['Stavebně technický průzkum a zaměření', 'pořízení detailní fotodokumentace', 'studie', 'stare'],
    ['Studie proveditelnosti – část 2', '', 'studie'],
    ['Návrh grafické studie', NABIDKA_PROJ_PUVODNI_STAV.stare, 'studie'],
    ['Návrh grafické studie', 'ROZSAH BOURÁNÍ – grafické naznačení možného rozsahu bourání s ohledem na statiku objektu', 'studie'],
    ['Návrh grafické studie', 'NAVRHOVANÝ STAV – návrh na úpravy prostoru pro výtahovou šachtu, portálu dveří a dalších návazných nutných stavebních úprav', 'studie'],
    ['Návrh grafické studie', 'TECHNICKÁ ZPRÁVA – obsahující popis řešení', 'studie'],
    ['Studie proveditelnosti – část 3', '', 'projednani'],
    ['Projednání STUDIE PROVEDITELNOSTI', 'díky obsahu a zpracování je možné naši STUDII PROVEDITELNOSTI projednat v této fázi na odboru památkové péče HMP', 'projednani'],
    ['Projednání STUDIE PROVEDITELNOSTI', 'příprava podkladů pro jednání s odborem památkové péče HMP', 'projednani'],
    ['Projednání STUDIE PROVEDITELNOSTI', 'zajištění závazného stanoviska od odboru památkové péče HMP k předložené STUDII PROVEDITELNOSTI', 'projednani'],
  ] },
  /* Částka je ze zaměření (část 1 studie JE zaměření), ale řádek se ukáže jen
   * tehdy, když se studie nabízí — jinak by v nabídce stálo totéž číslo
   * dvakrát pod dvěma nadpisy. `jenSe` je právě na tenhle rozdíl: „počítej
   * z téhle sekce, ale ukazuj se podle jiné". */
  /* ČÁSTKA SE V NABÍDCE NEOPAKUJE (nález B z testování obchodníkem, 15. 9. 2026,
   * rozhodnutí J. V.: varianta (a)).
   *
   * `jenSe` z 23. 8. 2026 vyřešilo jeden směr: zákazníkovi, který si objednal
   * JEN zaměření, se přestala tisknout hlavička studie i s cenou za „část 1".
   * Druhý směr zůstal — když si objedná OBOJÍ, vytisknou se oba bloky a KAŽDÝ
   * nese tutéž částku. Rekapitulace ji přitom vede jen jednou, takže kdo si
   * sčítá řádky, dostane víc než celkem. Obchodník blok mazal ručně ve Wordu.
   *
   * Všimni si, že jinak to ani dopadnout nemohlo: „část 1" se tiskne jen
   * tehdy, když má cenu `zamereni` A ZÁROVEŇ studie nebo projednání — a blok
   * CENA ZA ZAMĚŘENÍ se tiskne, kdykoli má cenu `zamereni`. Tisk „části 1"
   * tedy tisk ZA VŽDY implikuje; duplicita nebyla okrajový případ, ale jediný
   * možný. Proto tu nestojí žádná podmínka: řádek částku nenese NIKDY.
   *
   * `odkaz` = „cena je jinde, tady je jen rozsah". Sekce zůstává `zamereni`,
   * protože vzorec #174 platí dál: odsud JE ta cena — jen se už jednou vypsala. */
  /* #569: v novém znění se netiskne (část 1 se zaměřením ze studie zmizela). */
  { typ: 'cena', nadpis: 'CENA ZA STUDII PROVEDITELNOSTI – část 1', sekce: 'zamereni', jenStare: true,
    jenSe: ['studie', 'projednani'], popis: 'ZAMĚŘENÍ a zpracování výstupů',
    odkaz: 'viz CENA ZA ZAMĚŘENÍ A ZPRACOVÁNÍ VÝSTUPŮ výše' },
  { typ: 'cena', nadpis: 'CENA ZA STUDII PROVEDITELNOSTI – část 2', sekce: 'studie',
    popis: 'Vypracování STUDIE PROVEDITELNOSTI' },
  { typ: 'cena', nadpis: 'CENA ZA STUDII PROVEDITELNOSTI – část 3', sekce: 'projednani',
    popis: 'Projednání STUDIE PROVEDITELNOSTI na odboru památkové péče HMP' },
  { typ: 'cena', nadpis: 'STUDIE PROVEDITELNOSTI – variantní řešení', sekce: 'studie', pausal: 'variantaSpKc',
    jednotka: '1 varianta', popis: 'Vypracování každé jedné další varianty řešení požadované Odborem památkové péče' },
  { typ: 'pozn', radky: [
    { cz: 'V případě, že se investor rozhodne pro zpracování STUDIE PROVEDITELNOSTI, navazující projekt pro POVOLENÍ ZÁMĚRU se zhotovuje rozšířením této studie do legislativně požadované úrovně. TATO SKUTEČNOST JE ZOHLEDNĚNA V CENĚ NAVAZUJÍCÍHO PROJEKTU.', sekce: 'studie' },
    /* #862: nová nabídka předává dílo jen v PDF (predaniPdf); odeslaná bez značky
     * predaniPdfTisk se dotiskne se starou větou (česky). */
    { cz: NABIDKA_PROJ_PREDANI.stare, predaniPdf: NABIDKA_PROJ_PREDANI.nove },
    { cz: 'Dokumentace bude zaslána v elektronické podobě objednateli na e-mailovou adresu. Objednatel má po předání díla 5 pracovních dní na případnou kontrolu a připomínky. V případě, že v této lhůtě nebudou zaslány žádné připomínky, je dohodnuto, že je dílo převzato bez výhrad.' },
  ] },

  /* ---------------- DPZ ---------------- */
  /* Úvod DPZ se odkazuje na studii, jen když se studie nabízí (D1, postřeh
   * obchodníka 19. 10. 2026: „pokud nenabízíme Studii proveditelnosti a přímo
   * začínáme s DPZ, je potřeba v textu CN vymazat"). `jinak` = znění bez
   * navázání; věty drží NABIDKA_PROJ_DPZ_UVOD (i pro Word {{PROJ_DPZ_UVOD}}). */
  { typ: 'rozsah', nadpis: 'DOKUMENTACE PRO POVOLENÍ ZÁMĚRU (DPZ)', sekce: 'dpz', uvod: [
    { cz: NABIDKA_PROJ_DPZ_UVOD.studie + ' ' + NABIDKA_PROJ_DPZ_UVOD.zaver, sekce: 'studie',
      jinak: NABIDKA_PROJ_DPZ_UVOD.bez + ' ' + NABIDKA_PROJ_DPZ_UVOD.zaver },
  ], radky: [
    ['Dokumentace pro povolení záměru – část 1', ''],
    ['Stavební část projektu', 'situace stavby – v rozsahu požadovaném pro řízení o povolení záměru'],
    ['Stavební část projektu', NABIDKA_PROJ_DPZ_STAVAJICI.stare],   /* #573: v novém znění bez zaměření (zneni) */
    ['Stavební část projektu', 'bourací dokumentace – zakreslení rozsahu a postupu bouracích prací'],
    ['Stavební část projektu', 'dokumentace nového stavu – návrh umístění výtahu u objektu, návrh šachty a stavebních úprav'],
    ['Stavební část projektu', 'průvodní, souhrnná a technická zpráva'],
    /* Části 2–4 se tisknou jen tehdy, když se ta KONKRÉTNÍ POLOŽKA kalkulace
     * počítá (5. 9. 2026). Do té doby stačilo, že má cenu celá sekce DPZ —
     * nabídka pak slibovala i to, co obchodník v kalkulaci vyřadil. */
    ['Dokumentace pro povolení záměru – část 2', '', 'dpz:PBŘ'],
    ['Požárně bezpečnostní řešení', 'posouzení nové konstrukce z požárního hlediska a případné rozdělení objektu na nové požární úseky', 'dpz:PBŘ'],
    ['Požárně bezpečnostní řešení', 'stanovení požadavků na novou konstrukci, technologii a požární úseky dle stávajících norem', 'dpz:PBŘ'],
    ['Požárně bezpečnostní řešení', 'technická zpráva požárně bezpečnostního řešení', 'dpz:PBŘ'],
    ['Dokumentace pro povolení záměru – část 3', '', 'dpz:Statika'],
    ['Statický výpočet realizovatelnosti záměru', 'statické výpočty nových konstrukcí', 'dpz:Statika'],
    ['Statický výpočet realizovatelnosti záměru', 'posouzení reakcí výtahu na okolní konstrukce', 'dpz:Statika'],
    ['Statický výpočet realizovatelnosti záměru', 'statické posouzení souvisejících stavebních úprav', 'dpz:Statika'],
    ['Statický výpočet realizovatelnosti záměru', 'technická zpráva statika', 'dpz:Statika'],
    ['Dokumentace pro povolení záměru – část 4', '', 'dpz:Elektro projekt'],
    ['Elektro projekt', 'návrh nového rozvodu a hlavního jističe pro připojení výtahové technologie', 'dpz:Elektro projekt'],
    ['Elektro projekt', 'technická zpráva elektro v rozsahu pro stavební povolení', 'dpz:Elektro projekt'],
    /* Studie osvitu je položka ceníku bez vlastního odstavce ve VZORu —
     * je-li zapnutá, řekne se to jednou větou, ať zákazník ví, co platí. */
    ['Dokumentace pro povolení záměru – část 5', '', 'dpz:Studie osvitu (Praha 4 a 6)'],
    ['Studie osvitu', 'posouzení oslunění a denního osvětlení dotčených prostor (požadavek Prahy 4 a 6)', 'dpz:Studie osvitu (Praha 4 a 6)'],
  ] },
  /* Výčet za „včetně" se skládá z položek, které se OPRAVDU počítají
   * (5. 9. 2026) — jinak by u ceny stálo „včetně ELEKTRO PROJEKTU" i tehdy,
   * když se elektro neúčtuje. `popisZ` je seznam [klíč položky, název do věty]. */
  { typ: 'cena', nadpis: 'CENA ZA DOKUMENTACI PRO POVOLENÍ ZÁMĚRU (DPZ)', sekce: 'dpz',
    popis: 'Zpracování projektu pro DPZ', popisPredpona: 'včetně',
    popisZ: [['dpz:PBŘ', 'PBŘ'], ['dpz:Statika', 'STATIKY'],
             ['dpz:Elektro projekt', 'ELEKTRO PROJEKTU'], ['dpz:Studie osvitu (Praha 4 a 6)', 'STUDIE OSVITU']],
    /* Hvězdička platí jen u nabídky se studií (D1, rozhodnutí J. V. 20. 10. 2026:
     * bez studie „vynechat" — jinak by zněla, jako by cena neplatila). */
    hvezdicka: 'Cena je platná v případě návaznosti na STUDII PROVEDITELNOSTI.', hvezdickaJenSe: 'studie' },

  /* ---------------- INŽENÝRSKÁ ČINNOST ---------------- */
  { typ: 'seznam', nadpis: 'INŽENÝRSKÁ ČINNOST (IČ)', sekce: 'ic', radky: [
    'Kompletace podkladů pro vyjádření dotčených orgánů včetně plných mocí',
    'Podání a projednání na dotčených orgánech a zajištění stanovisek dotčených orgánů požadovaných STAVEBNÍM ÚŘADEM (Hasičský záchranný sbor, Hygienická stanice, Odbor životního prostředí, Národní památkový ústav, Odbor památkové péče a případné další)',
    'Zkompletování podkladů potřebných pro POVOLENÍ ZÁMĚRU, podání žádosti',
    'V průběhu celého řízení komunikujeme s dotčenými orgány i stavebním úřadem a obratem řešíme případné dotazy, aby se nezdržel průběh řízení',
    'Vyřízení POVOLENÍ ZÁMĚRU (dle platného stavebního zákona a požadavků stavebního úřadu)',
  ] },
  { typ: 'cena', nadpis: 'CENA ZA INŽENÝRSKOU ČINNOST (IČ)', sekce: 'ic', popis: 'Vyřízení POVOLENÍ ZÁMĚRU' },

  /* ---------------- DPS ---------------- */
  { typ: 'rozsah', nadpis: 'DOKUMENTACE PRO PROVEDENÍ STAVBY (DPS)', sekce: 'dps', uvod: [
    { cz: 'Detailní prováděcí projekt, jehož zpracování doporučujeme, jasně určí rozsah, způsob provádění, detaily konstrukčních řešení a položky stavebních prací. Eliminuje vznik víceprací, nevhodný způsob provádění a zbytečné protažení realizace. Prováděcí projekt obsahuje tyto části:' },
  ], radky: [
    ['Dokumentace pro provedení stavby – část 1', ''],
    ['Stavební prováděcí část', 'detailní rozpracování stavební části projektu včetně potřebných konstrukčních detailů'],
    ['Stavební prováděcí část', 'popis a postup provádění stavebních prací'],
    ['Stavební prováděcí část', 'výpis nových prvků'],
    ['Stavební prováděcí část', 'realizační technická zpráva'],
    ['Dokumentace pro provedení stavby – část 2', '', 'dps:Statika'],
    ['Statická prováděcí část', 'výkresy armování, detaily kotvících prvků atd.', 'dps:Statika'],
    ['Statická prováděcí část', 'statická realizační zpráva', 'dps:Statika'],
    ['Dokumentace pro provedení stavby – část 3', '', 'dps:Elektro projekt'],
    ['Elektro prováděcí projekt', 'realizační projekt elektro pro návrh nového rozvodu a hlavního jističe pro připojení výtahové technologie', 'dps:Elektro projekt'],
    ['Elektro prováděcí projekt', 'realizační technická zpráva elektro', 'dps:Elektro projekt'],
  ] },
  { typ: 'cena', nadpis: 'CENA ZA DOKUMENTACI PRO PROVEDENÍ STAVBY (DPS)', sekce: 'dps',
    popis: 'Zpracování prováděcí dokumentace', popisPredpona: 'včetně',
    popisZ: [['dps:Statika', 'STATICKÉ ČÁSTI'], ['dps:Elektro projekt', 'ELEKTRO PROJEKTU']] },

  /* ---------------- EZC ---------------- */
  { typ: 'seznam', nadpis: 'EKONOMICKÁ ZADÁVACÍ ČÁST (EZC)', sekce: 'ezc', radky: [
    'ROZPOČET (oceněný výkaz výměr) jednotlivých profesí a všech stavebních prací',
    'VÝKAZ VÝMĚR (neoceněný výkaz výměr) pro nacenění prací od zhotovitele',
    'obsahuje kontrolu rozpočtu hlavním inženýrem projektu',
  ] },
  { typ: 'cena', nadpis: 'CENA ZA EKONOMICKOU ZADÁVACÍ ČÁST (EZC)', sekce: 'ezc',
    popis: 'Ekonomická zadávací část (rozpočet a výkaz výměr)' },

  /* ---------------- KOLAUDACE ---------------- */
  { typ: 'seznam', nadpis: 'ZAJIŠTĚNÍ KOLAUDAČNÍHO ŘÍZENÍ', sekce: 'kolaudace', radky: [
    'Zajištění termínu kolaudace se stavebním úřadem a s dotčenými orgány',
    'Kontrola kompletnosti dokladů ze strany zhotovitelů',
    'Vedení kolaudace bez nutnosti účasti stavebníka',
  ] },
  { typ: 'cena', nadpis: 'CENA ZA ZAJIŠTĚNÍ KOLAUDAČNÍHO ŘÍZENÍ', sekce: 'kolaudace', popis: 'KOLAUDAČNÍ ŘÍZENÍ',
    hvezdicka: 'Cena KOLAUDACE platí v případě uskutečnění KOLAUDACE do 2 let od nabytí právní moci povolení záměru.' },

  /* ---------------- GEODET ---------------- */
  { typ: 'seznam', nadpis: 'GEODETICKÉ ZAMĚŘENÍ', sekce: 'geodet', radky: [
    'Provedení zaměření geodetem',
    'Zpracování geometrického plánu',
  ] },
  { typ: 'cena', nadpis: 'CENA ZA GEODETICKÉ ZAMĚŘENÍ', sekce: 'geodet', popis: 'Geodetické zaměření a geometrický plán' },

  /* ---------------- ROZŠÍŘENÁ NABÍDKA ----------------
   * `ad: true` = blok autorského dozoru: tiskne se, jen když ho varianta
   * nabízí (nabidkaProjNabiziAD, 14. 10. 2026). Nadpis ROZŠÍŘENÁ NABÍDKA nese
   * v online nabídce jen AD, proto patří k němu. */
  { typ: 'nadpis', ad: true, text: 'ROZŠÍŘENÁ NABÍDKA' },
  /* Odstavec AD se od 14. 10. 2026 PŘEKLÁDÁ — byl { cz } z doby, kdy ho
   * slovník neznal; od překladu šablony PROJ ho zná (stejně jako poznámky
   * pod TERMÍNY, K18-N95). Online nabídka v EN/DE/FR ho nechávala česky. */
  { typ: 'proza', ad: true, nadpis: 'AUTORSKÝ DOZOR (AD)', odstavce: [
    'V případě požadavku účasti projektanta na kontrolních dnech nebo v případě požadavku klienta v průběhu realizace. Autorský dozor doporučujeme v rámci stavby objednat.',
  ] },
  { typ: 'cena', ad: true, nadpis: 'MĚSÍČNÍ SAZBA ZA AUTORSKÝ DOZOR (AD)', pausal: 'autorskyDozorKcMesic', jednotka: 'měsíc',
    popis: 'Sazbu je možné určit i celkovou částkou za určité období, hradí se měsíčně. Obsahuje maximálně 30 hodin výkonu AD za měsíc.' },

  /* ---------------- podmínky ---------------- */
  /* Texty z Nastavení → Firma (#367 fáze 2b, Q5): do 19. 10. 2026 tu stály
   * pevné řádky. `firma` = klíč textu v podminky.nabidkaProj; `radky` je
   * česká podoba z Firmy (továrna = dosavadní řádky), cizí jazyk skládá
   * nabidkaProjData přes podminkyTextProj (uložené znění, jinak slovník). */
  { typ: 'seznam', nadpis: 'CENA NEZAHRNUJE', firma: 'cenaNezahrnuje',
    get radky() { return nabidkaProjPodmEf().nabidkaProj.cenaNezahrnuje.cz; } },
  { typ: 'seznam', nadpis: 'POŽADOVÁNO OD INVESTORA', firma: 'pozadovano',
    get radky() { return nabidkaProjPodmEf().nabidkaProj.pozadovano.cz; } },
  { typ: 'pary', nadpis: 'DPH, SPLATNOST FAKTUR A PLATNOST NABÍDKY', klic: 'obchodni', radky: [] },

  /* PLÁN PLATEB (etapa B, #367, 30. 9. 2026): platební podmínky činností
   * z plánu plateb krycího listu PROJ — jen nabízené činnosti, řádky
   * „Platba <milník>" / „N % z nabídkové ceny za …". Pevné bloky níž
   * (`stary`) zůstávají pro odeslané nabídky z doby před plánem (tisknou se,
   * jak odešly). Autorský dozor je měsíčně a v plánu není — jeho blok platí
   * vždy, když se AD nabízí (nabidkaProjNabiziAD). */
  { typ: 'platby' },
  { typ: 'pary', stary: true, nadpis: 'PLATEBNÍ PODMÍNKY ZAMĚŘENÍ', sekce: 'zamereni', radky: [
    ['Platba po podpisu objednávky zaměření', '50 % z celkové ceny za zaměření'],
    ['Platba po ZHOTOVENÍ VÝSTUPŮ ze ZAMĚŘENÍ', '50 % z celkové ceny za zaměření'],
  ] },
  { typ: 'pary', stary: true, nadpis: 'PLATEBNÍ PODMÍNKY STUDIE PROVEDITELNOSTI (SP)', sekce: 'studie', radky: [
    ['Platba po podpisu objednávky studie proveditelnosti', '50 % z celkové ceny za studii'],
    ['Platba po předání studie proveditelnosti', '40 % z celkové ceny za studii'],
    ['Platba po předání vyjádření odboru památkové péče HMP', '10 % z celkové ceny za studii'],
  ] },
  { typ: 'pary', stary: true, nadpis: 'PLATEBNÍ PODMÍNKY DPZ', sekce: 'dpz', radky: [
    ['Platba po podpisu objednávky', '50 % z nabídkové ceny za DPZ'],
    ['Platba po dokončení dokumentace pro povolení záměru v rozsahu pro podání na dotčené orgány', '30 % z nabídkové ceny za DPZ'],
    ['Platba po dokončení dokumentace pro povolení záměru v rozsahu pro podání na stavební úřad', '20 % z nabídkové ceny za DPZ'],
  ] },
  { typ: 'pary', stary: true, nadpis: 'PLATEBNÍ PODMÍNKY INŽENÝRSKÉ ČINNOSTI (IČ)', sekce: 'ic', radky: [
    ['Platba po podpisu objednávky', '50 % z nabídkové ceny za IČ'],
    ['Platba po získání stanovisek dotčených orgánů a po podání dokumentace na stavební úřad a zahájení řízení', '30 % z nabídkové ceny za IČ'],
    ['Platba po vydání povolení záměru', '20 % z nabídkové ceny za IČ'],
  ] },
  { typ: 'pary', stary: true, nadpis: 'PLATEBNÍ PODMÍNKY DPS A EZC', sekce: ['dps', 'ezc'], radky: [
    ['Platba po podpisu objednávky dokumentace pro provedení stavby (DPS)', '50 % z nabídkové ceny za tuto činnost'],
    ['Platba po předání kompletní dokumentace pro provedení stavby (DPS)', '50 % z nabídkové ceny za tuto činnost'],
    ['Platba po podpisu objednávky ekonomické zadávací části (EZC)', '50 % z nabídkové ceny za tuto činnost'],
    ['Platba po předání ekonomické zadávací části (EZC)', '50 % z nabídkové ceny za tuto činnost'],
  ] },
  { typ: 'pary', stary: true, nadpis: 'PLATEBNÍ PODMÍNKY PRO ZAJIŠTĚNÍ KOLAUDAČNÍHO ŘÍZENÍ', sekce: 'kolaudace', radky: [
    ['Platba před zahájením kolaudačního řízení', '50 % z celkové ceny za tuto činnost'],
    ['Platba po vydání kolaudačního rozhodnutí', '50 % z celkové ceny za tuto činnost'],
  ] },
  { typ: 'pary', ad: true, nadpis: 'PLATEBNÍ PODMÍNKY AUTORSKÉHO DOZORU', radky: [
    ['Platba po zajištění autorského dozoru a součtu hodin', '100 % z celkové ceny za tuto činnost, fakturováno měsíčně'],
  ] },

  /* Termíny z Nastavení → Firma (#367 fáze 2b): [činnost, termín, sekce]. */
  { typ: 'pary', nadpis: 'TERMÍNY', firma: 'terminy',
    get radky() { return nabidkaProjPodmEf().nabidkaProj.terminy.cz; } },
  /* Poznámky pod TERMÍNY se od K18-N95 (30. 9. 2026) PŘEKLÁDAJÍ — do té doby
   * byly { cz } (souvislá próza zůstává česky) z doby, kdy je slovník neznal.
   * Od překladu šablony PROJ (25. 9. 2026) je zná a jazykové mutace Wordu je
   * tisknou přeložené; online nabídka v EN/DE/FR je nechávala česky. */
  /* Hvězdičku nesou jen řádky inženýrské činnosti (IČ) — poznámka k ní má
   * smysl, jen když se IČ nabízí (obchodník 2. 10. 2026: nabídka zaměření
   * a studie ji tiskla a musel ji mazat). `{ t, sekce }` = překládaný text
   * vázaný na činnost. */
  { typ: 'pozn', radky: [
    { t: '*) Termíny pro vyjádření dotčených orgánů a stavebního úřadu nejsou závazné. Jedná se o termíny, které nemůže zhotovitel z velké části ovlivnit.', sekce: 'ic' },
    'Termíny zpracování mohou být upraveny dle volných kapacit zhotovitele v okamžiku objednání.',
  ] },
  /* DALŠÍ UJEDNÁNÍ (PG #3, J. V. 19. 11. 2026): vlastní řádky obchodníka
   * („+ přidat vlastní řádek" v kartě Cenová nabídka (PROJ)) — text bez ceny,
   * popisek a hodnota jako DALŠÍ UJEDNÁNÍ v nabídce OCK. Data ve variantě:
   * `proj.zadani.dalsiUjednani` = [{ label, hodnota }]; bez řádků (i starší
   * zakázky bez pole) se sekce netiskne. Word: šablona PROJ v9 (blok
   * {{BLOK_DALSI_UJEDNANI_ZAC}}…{{…_KON}} se symboly PROJ_DALSI_UJEDNANI_*). */
  { typ: 'pary', nadpis: 'DALŠÍ UJEDNÁNÍ', klic: 'dalsiUjednani', radky: [] },
  /* Doložky nabídky PROJ (#367 fáze 2b, Q5): výchozí prázdné a VYPNUTÉ —
   * tisknou se, až je J. V. zapne (Nastavení → Smlouvy / Šablony → PROJ). */
  { typ: 'seznam', nadpis: 'DOLOŽKY', firma: 'dolozky', dolozky: true,
    get radky() { return nabidkaProjPodmEf().nabidkaProj.dolozky.cz; } },
];

/* Které sekce Kalkulace PROJ se v nabídce oceňují (pro rekapitulaci).
 * Pořadí = pořadí v dokumentu; 'zamereni' je jen jednou, i když ve VZORu
 * figuruje dvakrát (samostatně jako ZA a jako část 1 studie). */
const NABIDKA_PROJ_SEKCE = ['zamereni', 'studie', 'projednani', 'dpz', 'ic', 'dps', 'ezc', 'kolaudace', 'geodet'];

/* SYMBOL CENY ČINNOSTI V ŠABLONĚ PROJ (K18-N92, 30. 9. 2026). Šablona PROJ v3
 * pro cenu geodetického zaměření neměla místo, a tak Word ukázal jiné částky,
 * než kolik dávalo CELKEM (zakázka P09: ve Wordu vidět 18 200 Kč, CELKEM
 * 41 600 Kč). Mapa říká, kterým symbolem šablona cenu činnosti ukazuje —
 * podle ní kontrola `cenaWordProj` pozná šablonu, která cenu nabízené
 * činnosti neukáže. „Část 1" studie ({{PROJ_CENA_SP1}}) je zaměření podruhé
 * a má vlastní pravidlo (odkaz na cenu výše), proto v mapě není.
 *
 * Ke každému symbolu dostane šablona i podobu `…_BLOK`: PRÁZDNOU, když se
 * činnost nenabízí. Patří do bloku se značkami {{…_ZAC}}/{{…_KON}}, který pak
 * zmizí celý i s nadpisem (šablona PROJ v4 tak má blok CENA_GEODET). Pevný
 * odstavec bez značek nese dál {{PROJ_CENA_<X>}} s větou „není součástí této
 * nabídky" — prázdná buňka ceny by v něm vypadala jako chyba. */
const NABIDKA_PROJ_CENA_SYMBOL = {
  zamereni: 'PROJ_CENA_ZAMERENI', studie: 'PROJ_CENA_SP2', projednani: 'PROJ_CENA_SP3',
  dpz: 'PROJ_CENA_DPZ', ic: 'PROJ_CENA_IC', dps: 'PROJ_CENA_DPS', ezc: 'PROJ_CENA_EZC',
  kolaudace: 'PROJ_CENA_KOLAUDACE', geodet: 'PROJ_CENA_GEODET',
};

/* Bloky platebních podmínek z plánu plateb (etapa B): nadpis bloku, konec
 * věty „N % z nabídkové ceny za …" a jméno symbolu šablony PROJ v4
 * ({{PROJ_PLATBY_<symbol>}} mezi značkami {{PLATBY_<symbol>_ZAC/_KON}}).
 * Nadpisy navazují na dosavadní bloky; DPS a EZC mají od plánu každá svůj. */
const NABIDKA_PROJ_PLATBY = {
  zamereni: { nadpis: 'PLATEBNÍ PODMÍNKY ZAMĚŘENÍ', za: 'za zaměření', symbol: 'ZAMERENI' },
  studie: { nadpis: 'PLATEBNÍ PODMÍNKY STUDIE PROVEDITELNOSTI (SP)', za: 'za studii', symbol: 'STUDIE' },
  projednani: { nadpis: 'PLATEBNÍ PODMÍNKY PROJEDNÁNÍ STUDIE', za: 'za projednání', symbol: 'PROJEDNANI' },
  dpz: { nadpis: 'PLATEBNÍ PODMÍNKY DPZ', za: 'za DPZ', symbol: 'DPZ' },
  ic: { nadpis: 'PLATEBNÍ PODMÍNKY INŽENÝRSKÉ ČINNOSTI (IČ)', za: 'za IČ', symbol: 'IC' },
  dps: { nadpis: 'PLATEBNÍ PODMÍNKY DPS', za: 'za DPS', symbol: 'DPS' },
  ezc: { nadpis: 'PLATEBNÍ PODMÍNKY EZC', za: 'za EZC', symbol: 'EZC' },
  kolaudace: { nadpis: 'PLATEBNÍ PODMÍNKY PRO ZAJIŠTĚNÍ KOLAUDAČNÍHO ŘÍZENÍ', za: 'za tuto činnost', symbol: 'KOLAUDACE' },
  geodet: { nadpis: 'PLATEBNÍ PODMÍNKY GEODETICKÉHO ZAMĚŘENÍ', za: 'za geodetické zaměření', symbol: 'GEODET' },
};
/* Ze kterých pevných bloků se u odeslané nabídky z doby před plánem plní
 * symboly šablony v4 (DPS a EZC měly jeden společný blok — řádky 1–2 jsou
 * DPS, 3–4 EZC). Projednání a geodet pevný blok neměly. */
const NABIDKA_PROJ_PLATBY_STARE = { zamereni: ['PLATEBNÍ PODMÍNKY ZAMĚŘENÍ'], studie: ['PLATEBNÍ PODMÍNKY STUDIE PROVEDITELNOSTI (SP)'],
  dpz: ['PLATEBNÍ PODMÍNKY DPZ'], ic: ['PLATEBNÍ PODMÍNKY INŽENÝRSKÉ ČINNOSTI (IČ)'], dps: ['PLATEBNÍ PODMÍNKY DPS A EZC', 0, 2],
  ezc: ['PLATEBNÍ PODMÍNKY DPS A EZC', 2, 4], kolaudace: ['PLATEBNÍ PODMÍNKY PRO ZAJIŠTĚNÍ KOLAUDAČNÍHO ŘÍZENÍ'] };

/* CENY ČINNOSTÍ NABÍDKY PROJ (vyčleněno 30. 9. 2026 z nabidkaProjData pro
 * plán plateb — etapa B, #367). Jeden výpočet cen po sekcích před slevou
 * a po ní pro nabídku, krycí list i smlouvu o dílo: plán plateb dopočítává
 * splátky z TÉŽE ceny činnosti po slevě, jakou tiskne nabídka. Vrací
 * { r, mena, zaokrP, slevaPodilProj, pSleva, cenyPred, cenyPo }. */
function nabidkaProjCeny(varianta, lang) {
  const L = lang || 'cz';
  const d = (varianta && varianta.data) || {};
  const pj = d.proj || {};
  /* Odeslaná nabídka vydá svůj otisk (A1). */
  const r = (typeof vypocetProjZ === 'function' && varianta && varianta.zamek)
    ? vypocetProjZ(varianta)
    : vypocetProj(pj.zadani || DEFAULT_ZADANI_PROJ, pj.cenik || DEFAULT_CENIK_PROJ);

  /* #14 krok 3: formát bydlí ve format.js (záložka pro samostatný Node běh).
   * Měna (#155 + dorovnání 19. 8. večer): CZ = koruny; jiná mutace = eura
   * kurzem z ceníku varianty. Převádějí se ČÍSLA po sekcích (celá eura
   * nahoru, mena.na) a součty se sčítají z převedených sekcí — rozpad sedí
   * na euro. Kurz se v dokumentu neukazuje; bez kurzu chyba. */
  const mena = (typeof menaDokumentu === 'function') ? menaDokumentu(L, (typeof kurzEurZ === 'function') ? kurzEurZ(varianta, (pj.cenik || {}).kurzEurKc) : (pj.cenik || {}).kurzEurKc)
    : { eur: false, na: n => n,
        fmt: (typeof formatKc2 === 'function') ? formatKc2
          : n => (+n || 0).toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Kč' };

  /* ZAOKROUHLUJÍ SE POLOŽKY, NE CELEK (#135, 12. 8. 2026).
   *
   * Do 12. 8. 2026 se zaokrouhloval až součet a rozdíl se v rekapitulaci
   * ukázal řádkem „Obchodní zaokrouhlení + 49,00 Kč". V nabídce to vypadalo
   * jako přirážka za nic — zákazník čte položky, ne naše zaokrouhlovací
   * pravidlo. Zadání J. V.: řádek pryč, zaokrouhlovat rovnou jednotlivé
   * položky.
   *
   * Pořadí je proto: cena sekce → sleva → zaokrouhlení. Součet zaokrouhlených
   * sekcí je zase násobek kroku, takže celek vychází rovnou a žádný dorovnávací
   * řádek není potřeba. Sekce, která v kalkulaci není nebo vyšla nula, se
   * v nabídce označí jako neuvedená – nikdy se nedosazuje smyšlená částka.
   *
   * Sleva se rozpouští do sekcí týmž procentem, ne po korunách: kdyby se
   * odečetla až od součtu, nesouhlasil by součet vypsaných řádků s celkem. */
  const zaokrP = (typeof zaokrProjZ === 'function') ? zaokrProjZ(d) : d.zaokr;
  const zaokr = x => (typeof zaokrouhli === 'function') ? zaokrouhli(x, zaokrP) : x;
  /* SLEVA PROJEKCE (#134). Počítá se z ceny projekce — nikdy z ceny výtahové
   * šachty. Neschválená sleva se do dokumentu nepropíše (slevaPodil). */
  const slevaPodilProj = (typeof slevaPodil === 'function') ? slevaPodil(d.slevaProj || {}) : 0;
  const pSleva = Math.max(0, Math.min(1, slevaPodilProj || 0));

  const cenyPred = {}, cenyPo = {};
  r.sekce.forEach(s => {
    cenyPred[s.key] = zaokr(s.celkem);                 // cena sekce před slevou
    cenyPo[s.key] = zaokr(s.celkem * (1 - pSleva));    // a po ní
    if (mena.eur) {                                    // eura po SEKCÍCH — součty se pak sčítají
      cenyPred[s.key] = mena.na(cenyPred[s.key]);
      cenyPo[s.key] = mena.na(cenyPo[s.key]);
    }
  });
  return { r, mena, zaokrP, slevaPodilProj, pSleva, cenyPred, cenyPo };
}

/* CO NABÍDKA NABÍZÍ (#683, D8-I1 — technické sjednocení). Jediné pravidlo
 * „činnost je v nabídce": cena sekce PŘED slevou po obchodním zaokrouhlení
 * je nenulová — tak rozhoduje nabídka (vRozsahu / cenaSekce, CN vypisuje
 * činnosti za cenu před slevou a slevu zvlášť). Krycí list PROJ (rozsah
 * činností, dopočet termínů D8) se ptá TÉHOŽ pravidla — dřív bral cenu PO
 * slevě (`celkem > 0`), takže se slevou 100 % nabídka studii nabízela
 * a krycí list ne. Vrací key → bool (podmíněné klíče „dpz+studie" řeší
 * volající). */
function nabidkaProjNabizi(varianta, spoctene) {
  const c = spoctene || nabidkaProjCeny(varianta, 'cz');
  return key => { const x = c.cenyPred[key]; return x != null && !!x; };
}

/* PLÁN PLATEB ZAKÁZKY (etapa B, #367). Efektivní plán varianty
 * (planPlatebVarianty v plan_plateb.js) nad cenami činností PO SLEVĚ — týmiž,
 * které tiskne nabídka bez řádku slevy a smlouva o dílo; nabízená činnost =
 * činnost s cenou. V eurech platí jen dopočet (ruční částky smlouvy jsou
 * v korunách). Vrací { plan, firemni, zmrazeny, stary, ceny, eur, mena,
 * dopocet, kontrola } nebo null, když modul plánu v sestavení není.
 * `stary` = odeslaná nabídka z doby před plánem plateb: dokumenty tisknou
 * pevné bloky a ruční splátky jako dřív. */
function nabidkaProjPlatby(zak, varianta, lang, spoctene) {
  if (typeof planPlatebVarianty !== 'function') return null;
  /* Zámek strany (P6): u zakázky s vyřazenou PROJ plán plateb projekce
   * neexistuje — nic se nedopočítává ani nekontroluje. */
  if (typeof stranaZamcena === 'function' && stranaZamcena(zak, 'proj')) return null;
  const firma = (typeof firmaAktualni === 'function') ? firmaAktualni() : null;
  const ef = planPlatebVarianty(varianta, firma);
  const c = spoctene || nabidkaProjCeny(varianta, lang);
  const ceny = {};
  NABIDKA_PROJ_SEKCE.forEach(k => { const v = +c.cenyPo[k]; if (v > 0 && isFinite(v)) ceny[k] = v; });
  const plan = (ef.plan && c.mena.eur) ? Object.assign({}, ef.plan, { prepis: {} }) : ef.plan;
  return Object.assign({}, ef, { ceny, eur: !!c.mena.eur, mena: c.mena,
    dopocet: planPlatebDopocet(ceny, plan, ef.firemni),
    kontrola: ef.stary ? [] : planPlatebKontrola(ceny, plan, ef.firemni) });
}

/* Sestaví data nabídky PROJ z varianty zakázky.
 * lang = 'cz' | 'en' | 'de' | 'fr' – překládají se nadpisy a krátké popisky;
 * souvislá próza ({ cz: … }) zůstává česky (nic se nevymýšlí).
 * Vrací { placeholders, bloky, rekapitulace, souhrn, jazyk, nazevSouboru }.
 *
 * moznosti.slevaZvlast (výchozí true) — viz „ČINNOSTI ZA CENU PŘED SLEVOU" níž:
 * false = ceny činností po slevě (šablona bez řádku slevy, smlouva o dílo). */
/* Spojka ve výčtu „včetně A, B a C" u popisu ceny DPZ/DPS. Není ve slovníku:
 * heslo „a" by prekladNorm (malá písmena) použil i na samostatné „A". */
const NABIDKA_PROJ_SPOJKA = { cz: 'a', en: 'and', de: 'und', fr: 'et' };

/* DALŠÍ UJEDNÁNÍ nabídky PROJ (PG #3): vyplněné vlastní řádky zadání PROJ
 * varianty. Úplně prázdný řádek se vynechá; konec řádku v textu = mezera
 * (Word rozvíjí řádek tabulky po řádcích hodnoty). */
function nabidkaProjDalsiUjednani(zadani) {
  const jedenRadek = x => String(x == null ? '' : x).replace(/\s*[\r\n]+\s*/g, ' ').trim();
  return ((zadani && Array.isArray(zadani.dalsiUjednani)) ? zadani.dalsiUjednani : [])
    .filter(e => e && (jedenRadek(e.label) || jedenRadek(e.hodnota)))
    .map(e => ({ label: jedenRadek(e.label), hodnota: jedenRadek(e.hodnota) }));
}

/* DT #745: ISO den cenové nabídky PROJ (viz DATUM v nabidkaProjData). */
function nabidkaProjDatumIso(zak, varianta, h, moznosti) {
  const z = varianta && varianta.zamek;
  const zalozeni = typeof nabidkaDatum !== 'function'
    || !!(z && z.zamceno && !(typeof zamekDatumPlatne === 'function' && zamekDatumPlatne(z.datumNabidky)));
  if (!zalozeni) return nabidkaDatum(zak, varianta, moznosti && moznosti.ted);
  return (varianta && varianta.datum)
    || (typeof variantaDatum === 'function' ? variantaDatum(zak, varianta) : (h && h.datum))
    || (h && h.datum);
}

function nabidkaProjData(zak, varianta, lang, moznosti) {
  if (typeof vzTiskHlidej === 'function') vzTiskHlidej(zak);   // VZ-E2 (revize U3): jen z pohledu zákazníka
  /* Dotisk odeslané CN PROJ ze snímku zámku (Z1) — viz nabidkaData. */
  if (!(moznosti && moznosti.zive) && typeof zamekNabidkaPohled === 'function') varianta = zamekNabidkaPohled(varianta);
  const L = lang || 'cz';
  const P = t => (L !== 'cz' && typeof tr === 'function') ? tr(t, L) : t;
  /* PD3 #828: řádky rozsahu přes trPd3 — heslo „naši STUDII…“ jen u neodeslané
   * nabídky a odeslané po PD3 (značka pd3Tisk ve snímku podmínek PROJ). */
  const pd3 = !(varianta && varianta.zamek && varianta.zamek.zamceno)
    || !!(varianta.data && varianta.data.kryciProj && varianta.data.kryciProj.zmrazenoPodminky && varianta.data.kryciProj.zmrazenoPodminky.pd3Tisk === 1);
  const P3 = t => (L !== 'cz' && typeof trPd3 === 'function') ? trPd3(t, L, pd3) : P(t);
  const predaniPdf = nabidkaProjPredaniPdf(varianta);   // #862
  const d = (varianta && varianta.data) || {};
  const pj = d.proj || {};
  /* Otisk / výpočet, měna, obchodní zaokrouhlení, sleva a ceny sekcí před
   * slevou i po ní — viz nabidkaProjCeny (jeden zdroj i pro plán plateb). */
  const cenyNabidky = nabidkaProjCeny(varianta, L);
  const { r, mena, slevaPodilProj, cenyPred, cenyPo } = cenyNabidky;
  const kc = mena.fmt;
  /* Plán plateb (etapa B). Bez modulu plánu nebo u odeslané nabídky z doby
   * před plánem (`stary`) platí pevné bloky platebních podmínek jako dřív. */
  const platbyProj = (typeof nabidkaProjPlatby === 'function') ? nabidkaProjPlatby(zak, varianta, L, cenyNabidky) : null;
  const planStary = !platbyProj || !!platbyProj.stary;
  const datumCz = iso => {
    if (!iso) return '';
    const [y, m, dd] = String(iso).split('-');
    return dd && m && y ? `${dd}.${m}.${y}` : String(iso);
  };

  /* ČINNOSTI ZA CENU PŘED SLEVOU (29. 9. 2026, nález J. V.: „DPZ a IČ by
   * mělo být za cenu před slevou", „chyba v součtu při udělení slevy").
   * Nabídka, která slevu vypisuje vlastním řádkem (online nabídka, šablona
   * s {{PROJ_SLEVA_KC}}), ukazuje činnosti za cenu PŘED slevou: součet řádků
   * = cena před slevou, − sleva = celkem. Do té doby tu stály ceny po slevě
   * a rekapitulace se nesečetla (70 100 + 28 000 ≠ „cena před slevou 114 100").
   * Dokument BEZ řádku slevy (šablona PROJ v2, smlouva o dílo) nese dál ceny
   * po slevě (rozpuštěná sleva, #134) — tam musí činnosti dát cenu, kterou
   * zákazník platí. Celkem po slevě se počítá vždy z cen po slevě. */
  const slevaZvlast = !(moznosti && moznosti.slevaZvlast === false);
  const cenyZobr = slevaZvlast ? cenyPred : cenyPo;
  const cenaSekce = key => (cenyZobr[key] == null ? null : cenyZobr[key]);
  /* #683: „je v nabídce" = nabidkaProjNabizi (cena před slevou) — totéž
   * pravidlo čte krycí list PROJ. Dokument bez řádku slevy (smlouva o dílo,
   * slevaZvlast false) rozhoduje dál podle ceny po slevě jako dřív (beze změny
   * textu smlouvy). Částka pro dokument dál z cenaSekce. */
  const nabizi = slevaZvlast ? nabidkaProjNabizi(varianta, cenyNabidky) : (k => !!cenaSekce(k));

  /* DPH: přednost má vlastní sazba projekční části (ceník PROJ). Starší zakázky
   * ji nemají – tam se použije dosud platná sazba z ceníku OCK, ať se čísla
   * po aktualizaci nezmění. */
  const dphPct = (pj.cenik && pj.cenik.dph != null) ? Math.round(pj.cenik.dph * 100)
    : (d.cenik && d.cenik.dph != null) ? Math.round(d.cenik.dph * 100) : NABIDKA_PROJ_SAZBY.dphPct;

  /* Součty se skládají ze sekcí uvedených v TÉTO nabídce (ne z r.souhrn),
   * aby dokument dával součet sám v sobě. */
  const soucetSekci = NABIDKA_PROJ_SEKCE.reduce((a, k) => a + (cenyPred[k] || 0), 0);
  const celkemBezDph = NABIDKA_PROJ_SEKCE.reduce((a, k) => a + (cenaSekce(k) ? (cenyPo[k] || 0) : 0), 0);
  /* Sleva se vykazuje jako ROZDÍL zaokrouhlených částek, ne jako procento
   * z nezaokrouhleného základu. Jen tak platí „cena před slevou − sleva =
   * celkem" na korunu; jinak by v nabídce zbyl haléřový rozdíl, který nemá
   * kam patřit. */
  const slevaKcNum = Math.round((soucetSekci - celkemBezDph) * 100) / 100;
  /* #14 krok 1: DPH jedinou funkcí. V eurech se DPH počítá z PŘEVEDENÉHO
   * základu a zaokrouhluje nahoru — celkem s DPH je pak přesný součet. */
  const dphKc = mena.eur
    ? Math.ceil(celkemBezDph * dphPct / 100)
    : (typeof cenaSDph === 'function')
      ? cenaSDph(celkemBezDph, dphPct / 100).dphKc : celkemBezDph * dphPct / 100;

  /* Částka jedné činnosti pro šablonu. Prázdná (neoceněná) činnost se v
   * dokumentu pojmenuje slovy, ne nulou — viz komentář u symbolů níž. */
  const cenaSymbol = key => {
    const v = cenaSekce(key);
    return v ? kc(v) : P('není součástí této nabídky');
  };

  /* Podmínky z krycího listu PROJ ({{PODM_…}}) — spočítají se jednou a berou
   * je blok obchodních podmínek i symboly pro Word. */
  let podmProjCache = null;
  const podmProj = () => {
    if (!podmProjCache) podmProjCache = (typeof kryciProjPodminkoveSymboly === 'function')
      ? kryciProjPodminkoveSymboly(zak, varianta, P) : {};
    return podmProjCache;
  };

  /* --- rozbalení definice do bloků připravených k vykreslení --- */
  const proza = o => (o && typeof o === 'object' && o.cz !== undefined) ? o.cz
    : (o && typeof o === 'object' && o.t !== undefined) ? P(o.t) : P(o);

  /* SEKCE MIMO KALKULAČNÍ ROZSAH SE V NABÍDCE NEUVÁDĚJÍ VŮBEC (rozhodnutí
   * J. V. 17. 8. 2026) — ani popis, ani cena, ani platební podmínky či
   * termíny. Do 17. 8. platilo „neoceněná činnost = ‚není součástí této
   * nabídky'"; ta věta zůstává jen ve Wordu (pevná šablona neumí vypustit
   * své odstavce), tiskový náhled sekci vynechá celou. Bloky a řádky nesou
   * příslušnost k sekci (b.sekce, 3. prvek řádku) — co ji nemá, je obecné
   * a zůstává vždy. */
  /* POLOŽKOVÉ VYPÍNÁNÍ TEXTŮ (5. 9. 2026, hlášeno J. V.: „přestože mám ve
   * výpočtu elektroprojekt škrtnutý, zobrazuje se mi v cenové nabídce").
   *
   * Do 5. 9. se rozsah řídil jen SEKCÍ: když měla sekce cenu, vytiskl se celý
   * její text — včetně částí, které obchodník v kalkulaci vyřadil. U DPZ tak
   * nabídka slibovala elektro projekt, který se neúčtoval; a naopak, kdyby se
   * to řešilo vypuštěním celé sekce, zmizel by i zbytek dokumentace.
   *
   * Klíč `sekce:Název položky` proto říká „ukaž se, jen když se TAHLE položka
   * počítá". Položka se počítá, když není vyřazená a něco stojí — nula je
   * podle pravidla „vypnuto množstvím" totéž co vyřazení, jen z druhé strany.
   * Název se porovnává na PŮVODNÍ znění z DEFAULT_ZADANI_PROJ; přejmenovanou
   * položku (obchodník smí název přepsat) najde i tak, protože se hledá
   * i podle `origNazev`. */
  const polozkyMapa = {};
  (r.sekce || []).forEach(s => {
    (s.polozky || []).forEach(p => {
      const jmena = [p.origNazev, p.nazev].filter(Boolean).map(x => String(x).trim().toLowerCase());
      const pocita = !p.vyrazeno && Math.abs(+p.naklad || 0) > 0;
      jmena.forEach(j => {
        const klic = s.key + ':' + j;
        polozkyMapa[klic] = polozkyMapa[klic] || pocita;
      });
    });
  });
  const polozkaVRozsahu = klic => {
    const i = klic.indexOf(':');
    const sekce = klic.slice(0, i);
    const jmeno = klic.slice(i + 1).trim().toLowerCase();
    /* Neznámý název (položku někdo z kalkulace smazal) se bere jako
     * nepočítaný — text bez ceny je horší než chybějící text. */
    return nabizi(sekce) && !!polozkyMapa[sekce + ':' + jmeno];
  };
  /* Podmíněný klíč (D1, termín DPZ podle studie): „dpz+studie" = DPZ se
   * studií, „dpz-studie" = DPZ bez studie. */
  const vRozsahu = k => {
    const m = /^([a-z]+)([+-])([a-z]+)$/.exec(String(k));
    if (m) return nabizi(m[1]) && (m[2] === '+' ? nabizi(m[3]) : !nabizi(m[3]));
    return (String(k).indexOf(':') > 0) ? polozkaVRozsahu(String(k)) : nabizi(k);
  };
  /* `jenSe` = podmínka VIDITELNOSTI nezávislá na tom, odkud se bere částka.
   * Bez ní by šlo říct jen „ukaž se, když má tahle sekce cenu", což u částí
   * jedné dokumentace nestačí (viz CENA ZA STUDII – část 1). */
  const jenSeSplneno = b => !b.jenSe
    || (Array.isArray(b.jenSe) ? b.jenSe : [b.jenSe]).some(vRozsahu);
  const blokVRozsahu = b => {
    if (!jenSeSplneno(b)) return false;
    if (!b.sekce) return true;
    return (Array.isArray(b.sekce) ? b.sekce : [b.sekce]).some(vRozsahu);
  };
  /* #569: nové znění studie (bez zaměření), u odeslané nabídky podle razítka */
  const studieBezZam = nabidkaProjStudieBezZamereni(varianta);
  const radekVRozsahu = x => !Array.isArray(x) || x.length < 3
    || ((x[3] !== 'stare' || !studieBezZam) && vRozsahu(x[2]));
  /* text v novém znění: přečíslované části a neutrální PŮVODNÍ STAV */
  /* #569: dotisk nabídky odeslané dřív (bez snímku podmínek) dá původní
   * termín studie, ne nový výchozí — online i Word ({{PROJ_TERMINY_TERMIN}}). */
  const TS = ((typeof PODMINKY !== 'undefined') ? PODMINKY : require('./podminky.js').PODMINKY).PODMINKY_TERMIN_STUDIE;
  /* #573: totéž pro termín hrubopisu DPZ bez studie (razítko dpzBezZamereni) */
  const dpzBezZam = nabidkaProjDpzBezZamereni(varianta);
  const TD = ((typeof PODMINKY !== 'undefined') ? PODMINKY : require('./podminky.js').PODMINKY).PODMINKY_TERMIN_DPZ;
  const terminStudie = x => {
    if (!studieBezZam && TS && x[2] === 'studie' && x[1] === P(TS.nove)) return P(TS.stare);
    if (!dpzBezZam && TD && x[2] === 'dpz-studie' && x[1] === P(TD.nove)) return P(TD.stare);
    return x[1];
  };
  const zneni = t => {
    if (t === NABIDKA_PROJ_DPZ_STAVAJICI.stare) return dpzBezZam ? NABIDKA_PROJ_DPZ_STAVAJICI.nove : t;
    if (!studieBezZam) return t;
    if (NABIDKA_PROJ_STUDIE_CASTI[t]) return NABIDKA_PROJ_STUDIE_CASTI[t];
    return t === NABIDKA_PROJ_PUVODNI_STAV.stare ? NABIDKA_PROJ_PUVODNI_STAV.nove : t;
  };

  /* VLASTNÍ A TRVALÉ POLOŽKY V NABÍDCE (P4 / K14-N64, K15-N66, 25. 9. 2026).
   * Položka, kterou obchodník do sekce přidal sám („+ přidat položku"), nebo
   * trvalá z ceníku PROJ (kid) se promítla do ceny sekce, ale text nabídky
   * ji neznal — zákazník platil za činnost, o které v nabídce nestálo nic.
   * Vypisuje se u své sekce, jen když se počítá (není vyřazená, něco stojí)
   * a sekce je v nabídce. Název je text obchodníka — slovník ho přeloží,
   * jen když ho zná. */
  const navicMapa = {};
  (r.sekce || []).forEach(s => {
    if (!cenaSekce(s.key)) return;
    const jmena = (s.polozky || [])
      .filter(p => p && p.vlastni && !p.vyrazeno && Math.abs(+p.naklad || 0) > 0)
      .map(p => P(String(p.nazev || '').trim())).filter(Boolean);
    if (jmena.length) navicMapa[s.key] = jmena;
  });
  const navicVypsano = {};

  /* P11: úvod podle rozsahu; D2: ruční úvod obchodníka má v češtině přednost */
  const uvodVychoziCz = nabidkaProjUvod(vRozsahu, null, !studieBezZam).join('\n');
  const uvodStareCz = nabidkaProjUvod(vRozsahu, null, true).join('\n');
  const uvodRucne = L === 'cz' ? nabidkaProjUvodRucne(pj.zadani) : '';
  const uvodOdst = uvodRucne ? uvodRucne.split(/\n+/).map(x => x.trim()).filter(Boolean) : nabidkaProjUvod(vRozsahu, P, !studieBezZam);
  /* Cestovné u akce mimo Prahu (D2) — věty v jazyce dokumentu po činnostech. */
  const vyjezdJednotka = (typeof vyjezdTechnikaKc === 'function') ? vyjezdTechnikaKc(pj.zadani, pj.cenik || DEFAULT_CENIK_PROJ) : 0;
  const cestovne = k => {
    const def = NABIDKA_PROJ_CESTOVNE_KDE[k];
    if (!def || !(vyjezdJednotka > 0)) return [];
    let castka = vyjezdJednotka;
    if (k === 'ad') { if (!nabidkaProjNabiziAD(varianta)) return []; }
    else if (!cenaSekce(k)) return [];
    if (def.prictene) {
      /* přičtený výjezd bere z výsledku (u zamčené varianty z otisku) */
      const sek = (r.sekce || []).find(x => x.key === k);
      if (!sek || !(+sek.vyjezdKc > 0)) return [];
      castka = +sek.vyjezdKc;
    }
    const X = kc(mena.na(castka));
    return def.vety.map(v => String(P(NABIDKA_PROJ_CESTOVNE[v])).split('{X}').join(X));
  };
  const cestovneVypsano = {};
  /* studie nebo její projednání v nabídce — bloky studie ve Wordu v7 a titul (D1, Q3) */
  const nabiziStudii = vRozsahu('studie') || vRozsahu('projednani');
  /* Řádky plánu po činnostech — pro bloky online nabídky i symboly šablony v4. */
  const platbyRadky = {};
  if (!planStary) NABIDKA_PROJ_SEKCE.forEach(k => {
    if (!(+platbyProj.ceny[k] > 0) || !NABIDKA_PROJ_PLATBY[k]) return;
    platbyRadky[k] = planRadkyCinnosti(k, platbyProj.plan, platbyProj.firemni)
      .map(x => [P('Platba ' + (x.t || '(milník chybí)')), P(planPct(x.p) + ' z nabídkové ceny ' + NABIDKA_PROJ_PLATBY[k].za)]);
  });
  const platbyBloky = Object.keys(platbyRadky).map(k => ({ typ: 'pary', nadpis: P(NABIDKA_PROJ_PLATBY[k].nadpis), sekce: k, radky: platbyRadky[k] }));
  const nabiziAD = nabidkaProjNabiziAD(varianta);
  /* Texty nabídky PROJ z Firmy (#367 fáze 2b) v jazyce dokumentu; v doložkách
   * se {FIRMA} nahradí názvem firmy jako u doložek OCK. */
  const podmEf = nabidkaProjPodmEf(varianta);
  const nazevFirmy = String(((typeof firmaAktualni === 'function') ? firmaAktualni() : {}).nazev || '').trim();
  const textProj = klic => {
    const PD = (typeof PODMINKY !== 'undefined') ? PODMINKY : require('./podminky.js').PODMINKY;
    const r = PD.podminkyTextProj(podmEf, klic, L, P);
    /* K3-N16: náhrada funkcí — vzory „$&“, „$`“ v názvu firmy by vložily okolní text */
    return klic === 'dolozky' ? r.map(x => String(x).replace(/\{FIRMA\}/g, () => nazevFirmy || '{FIRMA}')) : r;
  };
  const dalsiUjednani = nabidkaProjDalsiUjednani(pj.zadani);   // PG #3
  const bloky = NABIDKA_PROJ_DEF.filter(b => b.klic !== 'uvodNabidky' || uvodOdst.length)
    .filter(b => !b.ad || nabiziAD)
    .filter(b => !b.dolozky || podmEf.nabidkaProj.dolozkyTisk)
    .filter(b => planStary ? b.typ !== 'platby' : !b.stary)
    .filter(b => !b.jenStare || !studieBezZam)
    .filter(blokVRozsahu).map(b => {
    if (b.typ === 'platby') return platbyBloky;
    if (b.typ === 'nadpis') return { typ: 'nadpis', text: P(b.text) };
    if (b.typ === 'pozn') return { typ: 'pozn',
      radky: b.radky.filter(x => !x.sekce || vRozsahu(x.sekce))
        .map(x => (x && typeof x === 'object' && x.predaniPdf && predaniPdf) ? P(x.predaniPdf) : proza(x)) };
    if (b.typ === 'proza') {
      const odst = b.odstavce.map(proza);
      if (b.klic === 'uvodNabidky') { odst.length = 0; uvodOdst.forEach(o => odst.push(o)); }
      if (b.klic === 'popisZameru') {
        const vlastni = (zak && zak.popisZameru || '').trim();
        odst.length = 0;
        odst.push(vlastni || P('Popis záměru zatím není vyplněn – doplňte jej v kartě Zakázka.'));
      }
      return { typ: 'proza', nadpis: P(b.nadpis), odstavce: odst, prazdny: b.klic === 'popisZameru' && !(zak && zak.popisZameru || '').trim() };
    }
    if (b.typ === 'seznam') return { typ: 'seznam', nadpis: P(b.nadpis),
      radky: b.firma ? textProj(b.firma) : b.radky.map(P) };
    if (b.typ === 'rozsah') {
      /* PŘESKLÁDÁNÍ ROZSAHU (17. 8. 2026 večer, zadání J. V.): podnadpis
       * části nese v závorce POPIS (společný levý štítek řádků pod ním) —
       * „Dokumentace pro povolení záměru – část 1 (Stavební část projektu)" —
       * a každý bod začíná pomlčkou přes celou šířku. Opakovat tentýž štítek
       * na každém řádku bylo hůř čitelné. Skupiny bez hlavičky části (blok
       * ZAMĚŘENÍ) dostanou podnadpis ze svého štítku. */
      const vstup = b.radky.filter(radekVRozsahu).map(x => [P3(zneni(x[0])), x[1] ? P3(zneni(x[1])) : '']);
      const radky = [];
      let i = 0;
      const jeHlavicka = r => !r[1];
      while (i < vstup.length) {
        if (jeHlavicka(vstup[i])) {
          const cast = vstup[i][0]; i++;
          const skupina = [];
          while (i < vstup.length && !jeHlavicka(vstup[i])) { skupina.push(vstup[i]); i++; }
          const stitky = [...new Set(skupina.map(r => r[0]).filter(Boolean))];
          radky.push([cast + (stitky.length === 1 ? ' (' + stitky[0] + ')' : ''), '']);
          skupina.forEach(r => radky.push(['', '– ' + r[1]]));
        } else {
          const stitek = vstup[i][0];
          const skupina = [];
          while (i < vstup.length && !jeHlavicka(vstup[i]) && vstup[i][0] === stitek) { skupina.push(vstup[i]); i++; }
          if (stitek) radky.push([stitek, '']);
          skupina.forEach(r => radky.push(['', '– ' + r[1]]));
        }
      }
      /* odstavec úvodu se sekcí platí, jen když je sekce v rozsahu; jinak jeho `jinak` (D1) */
      const uvod = (b.uvod || []).map(o => (o && o.sekce && !vRozsahu(o.sekce))
        ? (o.jinak !== undefined ? { cz: o.jinak } : null) : o).filter(Boolean);
      return { typ: 'rozsah', nadpis: P(b.nadpis), uvod: uvod.map(proza), radky };
    }
    if (b.typ === 'pary') {
      /* Splatnost a platnost z KRYCÍHO LISTU PROJ (P10.2, rozhodnutí J. V.
       * 29. 9. 2026: „splatnost by se měla tisknout z krycího listu"). Do té
       * doby tu stály konstanty, takže přepis v krycím listu (45 dní) viděl
       * Word ({{PODM_…}}), ale online nabídka ne. Prázdné pole krycího listu
       * nahradí výchozí hodnota, jako dosud. */
      if (b.klic === 'obchodni') {
        const podm = podmProj();
        const splatnost = String(podm.PODM_SPLATNOST_DNI == null ? '' : podm.PODM_SPLATNOST_DNI).trim();
        const platnost = String(podm.PODM_PLATNOST_NABIDKY == null ? '' : podm.PODM_PLATNOST_NABIDKY).trim();
        return { typ: 'pary', nadpis: P(b.nadpis), radky: [
          [P('Současně platná sazba DPH'), dphPct + ' %'],
          [P('Splatnost faktur'), /^\d+$/.test(splatnost) ? P(splatnost + ' dní')
            : (splatnost || P(NABIDKA_PROJ_SAZBY.splatnostDni + ' dní'))],
          [P('Platnost nabídky'), platnost || P(NABIDKA_PROJ_SAZBY.platnostMesicu + ' měsíce')],
        ] };
      }
      if (b.klic === 'dalsiUjednani') {
        /* PG #3: popisek i text přes slovník jako v nabídce OCK (neznámý text
         * zůstane, jak ho obchodník napsal). */
        return { typ: 'pary', nadpis: P(b.nadpis), klic: b.klic,
          radky: dalsiUjednani.map(e => [P(e.label), P(e.hodnota)]) };
      }
      if (b.firma === 'terminy') {
        /* #569: dotisk nabídky odeslané dřív (bez snímku podmínek) dá
         * původní termín studie, ne nový výchozí. */
        return { typ: 'pary', nadpis: P(b.nadpis),
          radky: textProj('terminy').filter(radekVRozsahu).map(x => [x[0], terminStudie(x)]) };
      }
      return { typ: 'pary', nadpis: P(b.nadpis),
        radky: b.radky.filter(radekVRozsahu).map(x => [P(x[0]), P(x[1])]) };
    }
    /* typ === 'cena' */
    const pausal = b.pausal ? NABIDKA_PROJ_SAZBY[b.pausal] : null;
    const hodnota = pausal != null ? mena.na(pausal) : cenaSekce(b.sekce);
    const neuvedena = pausal == null && !hodnota;
    /* Výčet „včetně …" se skládá z POČÍTANÝCH položek (5. 9. 2026). Když se
     * nepočítá žádná, věta se ukončí za základním popisem — půlka výčtu nebo
     * „včetně" bez pokračování by vypadaly jako chyba. */
    /* Celá česká věta má ve slovníku přednost před skládáním z dílů
     * (14. 10. 2026): „Zpracování projektu pro DPZ, včetně PBŘ, STATIKY
     * a ELEKTRO PROJEKTU" slovník znal i s překladem ze šablony PROJ, ale
     * hledaly se jen díly, takže v EN/DE/FR zůstala věta česky. Kombinace,
     * kterou slovník celou nezná, se složí z přeložených dílů. */
    const skladej = (T, jazyk) => {
      let s = T(b.popis);
      if (b.popisZ) {
        const casti = b.popisZ.filter(([klic]) => vRozsahu(klic)).map(([, jmeno]) => T(jmeno));
        if (casti.length) {
          const vycet = casti.length === 1 ? casti[0]
            : casti.slice(0, -1).join(', ') + ' ' + (NABIDKA_PROJ_SPOJKA[jazyk] || 'a') + ' ' + casti[casti.length - 1];
          s += ', ' + T(b.popisPredpona || 'včetně') + ' ' + vycet;
        }
      }
      return s;
    };
    let popis = skladej(P, L);
    /* Hledá se přímo v rejstříku, ne přes trStav: kombinace, kterou slovník
     * celou nezná, se nemá hlásit jako chybějící heslo — přeloží se z dílů. */
    if (b.popisZ && L !== 'cz' && typeof PREKLAD_IDX !== 'undefined' && typeof prekladNorm === 'function') {
      const cela = PREKLAD_IDX[prekladNorm(skladej(t => t, 'cz'))];
      const i = (typeof JAZYK_IDX !== 'undefined') ? JAZYK_IDX[L] : undefined;
      if (cela && i !== undefined && cela[i]) popis = cela[i];
    }
    /* Blok s `odkaz` ukazuje rozsah, ale částku už ne — ta stojí u bloku, na
     * který odkazuje (viz B). Nesmí spadnout do `neuvedena`: ten filtr níž
     * vyhazuje NEOCENĚNÉ činnosti, a tahle oceněná je — jen jinde. */
    const odkaz = b.odkaz && !neuvedena ? P(b.odkaz) : '';
    /* Vlastní položky sekce k PRVNÍMU jejímu cenovému bloku (P4) — ne
     * k paušálu a ne k odkazu na cenu uvedenou jinde. */
    let navic = [];
    if (b.sekce && !b.pausal && !odkaz && !neuvedena && navicMapa[b.sekce] && !navicVypsano[b.sekce]) {
      navic = navicMapa[b.sekce]; navicVypsano[b.sekce] = true;
    }
    /* Cestovné (D2) k prvnímu cenovému bloku činnosti (AD: k jeho sazbě). */
    let cestovneVety = [];
    const kCest = b.ad ? 'ad' : (b.sekce && !b.pausal && !odkaz && !neuvedena ? b.sekce : null);
    if (kCest && !cestovneVypsano[kCest]) {
      cestovneVety = cestovne(kCest);
      if (cestovneVety.length) cestovneVypsano[kCest] = true;
    }
    return { typ: 'cena', nadpis: P(zneni(b.nadpis)), popis, sekce: b.sekce || null, navic, cestovne: cestovneVety,
      castka: odkaz ? odkaz
        : (neuvedena ? P('není součástí této nabídky') : kc(hodnota)
            + (b.jednotka ? ' / ' + P(b.jednotka) : '')),
      odkaz: !!odkaz,
      neuvedena: neuvedena,
      hvezdicka: b.hvezdicka && (!b.hvezdickaJenSe || vRozsahu(b.hvezdickaJenSe)) ? P(b.hvezdicka) : '' };
  })
    /* blok 'platby' se rozvinul na blok za každou nabízenou činnost */
    .reduce((a, x) => a.concat(x), [])
    /* neoceněný cenový blok se od 17. 8. 2026 vynechává (dřív nesl větu
     * „není součástí této nabídky") a s ním i bloky/řádky jeho sekce výše;
     * prázdné zbytky (rozsah bez řádků) se neukazují také */
    .filter(b => !(b.typ === 'cena' && b.neuvedena))
    .filter(b => !((b.typ === 'rozsah' || b.typ === 'seznam' || b.typ === 'pary' || b.typ === 'pozn')
      && b.radky && b.radky.length === 0));

  const rekapitulace = NABIDKA_PROJ_SEKCE
    .filter(k => cenaSekce(k))
    .map(k => {
      const s = r.sekce.find(x => x.key === k);
      return [P(s ? s.nazev : k), kc(cenaSekce(k))];
    });

  /* hlavička nabídky PROJ je vlastní – nikoli hlavička OCK (viz zakazka.js).
   * Co v ní zůstalo prázdné, se dopíše z hlavičky OCK: nabídka bez názvu akce
   * a adresy je stejná vada jako v krycím listu PROJ. */
  const hZaklad = (typeof projHlavickaEfektivni === 'function') ? projHlavickaEfektivni(zak)
    : (typeof projHlavicka === 'function') ? projHlavicka(zak) : (zak || {});
  /* Číslo nabídky se bere z hlavičky OCK stejně jako v krycím listu PROJ
   * (zadání 29. 7. 2026) – kdyby to bylo jen v krycím listu, nesl by každý
   * ze dvou dokumentů jiné číslo. Kopie objektu, ať se do dat nic nezapíše. */
  const h = Object.assign({}, hZaklad);
  if (typeof projCisloNabidky === 'function') h.cislo = projCisloNabidky(zak);
  /* Číslo varianty ≥ 2 tečkou (…-555.2) — zadání 19. 8. 2026, OCK i PROJ. */
  if (typeof cisloSVariantou === 'function') h.cislo = cisloSVariantou(zak, varianta, h.cislo);
  const placeholders = {
    OBJEDNATEL: h.objednatel || '…',
    OBJEDNATEL_KONTAKT: h.kontakt || '…',
    /* Datum nese VARIANTA, ne hlavička (nález D2, 15. 9. 2026). Klon varianty
     * vzniká typicky po odeslané nabídce, takže datum založení zakázky by na
     * něm bylo staré o týdny. Varianta bez `datum` (všechny starší) spadne na
     * hlavičku přesně jako dosud — historické nabídky se nemění. */
    /* DT #745: datum nabídky = den tisku (Praha), odeslaná drží den odeslání
     * (nabidkaDatum). Zámek bez `datumNabidky` (před DT) beze změny — datum
     * založení varianty (nález D2: varianta, starší spadnou na hlavičku).
     * Totéž datum cituje smlouva o dílo („ze dne“, J. V. 24. 11. 2026). */
    DATUM: datumCz(nabidkaProjDatumIso(zak, varianta, h, moznosti)),
    NAZEV_AKCE: h.nazevAkce || '…',
    CISLO_NABIDKY: String(h.cislo || '').replace(/\s+/g, ''),
    ADRESA: h.adresa || '…',
    /* Úvodní odstavec nabídky – to, co obchodník napsal v kartě nabídky PROJ.
     * Ve Wordu nahrazuje popis stavby ze VZORu. Nevyplněný zůstává PRÁZDNÝ:
     * doplnit sem hlášku „nevyplněno" by znamenalo poslat ji zákazníkovi.
     * Online náhled má vlastní upozornění, tam ho vidí jen obchodník. */
    POPIS_ZAMERU: String((zak && zak.popisZameru) || '').trim(),
    /* Úvod „Naše NABÍDKA a doporučení" podle rozsahu (P11) — pro šablonu,
     * která místo pevného odstavce nese {{UVOD_NABIDKY_PROJ}}. Odstavce
     * odděluje nový řádek. */
    UVOD_NABIDKY_PROJ: uvodOdst.join('\n'),
    /* Úvod rozsahu DPZ (D1) pro šablonu PROJ v7, která místo pevné věty
     * „… navazuje na vzájemně odsouhlasenou STUDII PROVEDITELNOSTI. Ta …"
     * nese {{PROJ_DPZ_UVOD}}: bez studie v nabídce věta bez navázání. */
    PROJ_DPZ_UVOD: P(vRozsahu('studie') ? NABIDKA_PROJ_DPZ_UVOD.studie : NABIDKA_PROJ_DPZ_UVOD.bez)
      + ' ' + P(NABIDKA_PROJ_DPZ_UVOD.zaver),
    /* Hvězdička ceny DPZ jen se studií (D1, Q1): v7 má u nadpisu ceny
     * {{PROJ_DPZ_HVEZDICKA_ZNACKA}} a poznámku v bloku BLOK_DPZ_HVEZDICKA
     * se symbolem {{PROJ_DPZ_HVEZDICKA}} — prázdný symbol blok odstraní. */
    PROJ_DPZ_HVEZDICKA_ZNACKA: vRozsahu('studie') ? '*' : '',
    PROJ_DPZ_HVEZDICKA: vRozsahu('studie') ? P('* Cena je platná v případě návaznosti na STUDII PROVEDITELNOSTI') : '',
    /* Titul nabídky (D1, Q3): „STUDIE PROVEDITELNOSTI / Navazující PROJEKTOVÉ
     * a INŽENÝRSKÉ ČINNOSTI" jen se studií nebo jejím projednáním (jako blok
     * ST online), jinak „PROJEKTOVÉ a INŽENÝRSKÉ ČINNOSTI". */
    PROJ_TITUL_STUDIE: nabiziStudii ? String(P('STUDIE PROVEDITELNOSTI')).replace(/\s*:\s*$/, '') : '',
    PROJ_TITUL_CINNOSTI: P(nabiziStudii ? 'Navazující PROJEKTOVÉ a INŽENÝRSKÉ ČINNOSTI' : 'PROJEKTOVÉ a INŽENÝRSKÉ ČINNOSTI'),
    /* Ceny jednotlivých činností do šablony (#136, 12. 8. 2026). Wordová
     * nabídka PROJ je jinak sázená než ta online: text je natvrdo v šabloně
     * a doplňují se jen částky. Klíče odpovídají cenovým blokům v pořadí,
     * v jakém stojí ve vzoru — pojmenování drží skript, který ze vzoru
     * vyrobil šablonu (sablona_proj/vyrob_sablonu_proj.py).
     *
     * Neoceněná činnost NEDOSTANE nulu, ale větu „není součástí této
     * nabídky": nula v nabídce znamená „uděláme zdarma", což nikdo nemyslel. */
    PROJ_CENA_ZAMERENI: cenaSymbol('zamereni'),
    /* Ve Wordu stojí „část 1" v pevné šabloně, takže se z ní blok vypustit
     * nedá — dosadí se tedy aspoň odkaz místo druhé opsané částky (nález B).
     * Podmínka je táž jako `jenSe` u online bloku: odkazuje se jen tehdy,
     * když se studie opravdu nabízí a cena za zaměření už v dokumentu byla. */
    PROJ_CENA_SP1: (cenaSekce('zamereni') && (vRozsahu('studie') || vRozsahu('projednani')))
      ? P('viz CENA ZA ZAMĚŘENÍ A ZPRACOVÁNÍ VÝSTUPŮ výše')
      : cenaSymbol('zamereni'),
    PROJ_CENA_SP2: cenaSymbol('studie'),
    PROJ_CENA_SP3: cenaSymbol('projednani'),
    PROJ_CENA_DPZ: cenaSymbol('dpz'),
    PROJ_CENA_IC: cenaSymbol('ic'),
    PROJ_CENA_DPS: cenaSymbol('dps'),
    PROJ_CENA_EZC: cenaSymbol('ezc'),
    PROJ_CENA_KOLAUDACE: cenaSymbol('kolaudace'),
    PROJ_CENA_GEODET: cenaSymbol('geodet'),
    /* … a jejich podoba pro blok se značkami (K18-N92): u činnosti, která se
     * nenabízí, PRÁZDNÁ — blok {{CENA_<X>_ZAC}}…{{CENA_<X>_KON}} pak zmizí
     * celý (šablona PROJ v4: cena geodetického zaměření). */
    ...Object.keys(NABIDKA_PROJ_CENA_SYMBOL).reduce((o, k) => {
      const v = cenaSekce(k);
      o[NABIDKA_PROJ_CENA_SYMBOL[k] + '_BLOK'] = v ? kc(v) : '';
      return o;
    }, {}),
    /* Paušály z ceníku nabídky — ve vzoru byly napsané natvrdo v textu. */
    PROJ_CENA_VARIANTA: kc(mena.na(NABIDKA_PROJ_SAZBY.variantaSpKc)),
    PROJ_CENA_AD: kc(mena.na(NABIDKA_PROJ_SAZBY.autorskyDozorKcMesic)),
    /* Autorský dozor pro šablonu se značkami (PROJ v5, 14. 10. 2026): blok
     * {{BLOK_AD_ZAC}}…{{BLOK_AD_KON}} (popis a sazba) a {{PLATBY_AD_ZAC}}…
     * {{PLATBY_AD_KON}} (platební podmínky) zmizí, když AD varianta nenabízí.
     * Starší šablona bez značek tiskne AD dál — řekne to kontrola
     * „autorskyDozorWordProj". */
    PROJ_CENA_AD_BLOK: nabiziAD ? kc(mena.na(NABIDKA_PROJ_SAZBY.autorskyDozorKcMesic)) : '',
    /* Nadpis platebních podmínek AD je v šabloně v5 symbolem — blok
     * {{PLATBY_AD_ZAC}}…{{PLATBY_AD_KON}} jinak žádný symbol nenese a zmizet
     * by neuměl. Cizí jazyk bez dvojtečky, jak ho nesly přeložené šablony. */
    PROJ_PLATBY_AD_NADPIS: nabiziAD ? P('PLATEBNÍ PODMÍNKY AUTORSKÉHO DOZORU') + (L === 'cz' ? ':' : '') : '',
    PROJ_CELKEM_BEZ_DPH: kc(celkemBezDph),
    /* Vlastní a trvalé položky pro Word (P4): souhrnně (název sekce, pod ním
     * řádky „– položka") a po sekcích PROJ_NAVIC_<SEKCE>. Bez položek prázdné.
     * Šablona v2 je zatím nemá — kontrola `polozkyNavicWordProj` to řekne. */
    PROJ_POLOZKY_NAVIC: NABIDKA_PROJ_SEKCE.filter(k => navicMapa[k]).map(k => {
      const s = r.sekce.find(x => x.key === k);
      return P(s ? s.nazev : k) + ':\n' + navicMapa[k].map(n => '– ' + n).join('\n');
    }).join('\n'),
    ...NABIDKA_PROJ_SEKCE.reduce((o, k) => {
      o['PROJ_NAVIC_' + k.toUpperCase()] = (navicMapa[k] || []).map(n => '– ' + n).join('\n');
      return o;
    }, {}),
    /* Rozpad slevy projekce. Prázdné, dokud žádná schválená sleva není —
     * nula v dokumentu vypadá jako „slevu jsme dali a byla nulová". */
    PROJ_CENA_PRED_SLEVOU: slevaKcNum ? kc(soucetSekci) : '',
    PROJ_SLEVA_PROC: slevaKcNum ? (Math.round(slevaPodilProj * 10000) / 100).toLocaleString('cs-CZ') : '',
    PROJ_SLEVA_KC: slevaKcNum ? kc(slevaKcNum) : '',
    PROJ_DPH_SAZBA: String(dphPct),
    PROJ_DPH_KC: kc(dphKc),
    PROJ_CELKEM_S_DPH: kc(celkemBezDph + dphKc),
    /* Symbol zůstává kvůli starším šablonám, ale je VŽDY prázdný (#135):
     * zaokrouhlují se položky, takže žádný dorovnávací řádek nevzniká.
     * Kdyby se klíč zrušil, zůstal by v takové šabloně viset text {{…}}. */
    PROJ_ZAOKROUHLENI_KC: '',
    /* Texty nabídky z Nastavení → Firma (#367 fáze 2b). Šablony PROJ v3–v5
     * mají tyto bloky natvrdo, nese je PROJ v6 (nastroje/vyrob_sablony.js
     * --proj-v6, W1). Řádek = odrážka (v6: řádek tabulky); termíny „činnost
     * – termín" jen nabízených činností; doložky jen zapnuté. */
    PROJ_CENA_NEZAHRNUJE: textProj('cenaNezahrnuje').join('\n'),
    PROJ_POZADOVANO_OD_INVESTORA: textProj('pozadovano').join('\n'),
    PROJ_TERMINY: textProj('terminy').filter(radekVRozsahu).map(x => x[0] + ' – ' + x[1]).join('\n'),
    /* Šablona PROJ v6 tiskne termíny ve dvou sloupcích jako v5: řádek tabulky
     * za každou dvojici (docxgen rozvinRadkyZaRadek), činnost a termín na
     * stejném řádku hodnoty. */
    PROJ_TERMINY_CINNOST: textProj('terminy').filter(radekVRozsahu).map(x => x[0]).join('\n'),
    PROJ_TERMINY_TERMIN: textProj('terminy').filter(radekVRozsahu).map(x => terminStudie(x)).join('\n'),
    PROJ_DOLOZKY: podmEf.nabidkaProj.dolozkyTisk ? textProj('dolozky').join('\n') : '',
    /* DALŠÍ UJEDNÁNÍ (PG #3) pro šablonu PROJ v9: dvousloupcový řádek
     * {{PROJ_DALSI_UJEDNANI_NAZEV}} | {{PROJ_DALSI_UJEDNANI_TEXT}}, docxgen ho
     * zopakuje za každý vlastní řádek (rozvinRadkyZaRadek). Bez řádků prázdné —
     * blok {{BLOK_DALSI_UJEDNANI_ZAC}}…{{…_KON}} zmizí i s nadpisem. Šablona
     * bez symbolů (v8 a starší) řádky nevytiskne — řekne to kontrola
     * dalsiUjednaniWordProj. */
    PROJ_DALSI_UJEDNANI_NAZEV: dalsiUjednani.map(e => P(e.label)).join('\n'),
    PROJ_DALSI_UJEDNANI_TEXT: dalsiUjednani.map(e => P(e.hodnota)).join('\n'),
    /* Cestovné u akce mimo Prahu (D2) pro šablonu PROJ v8: věta (věty) pod
     * cenou činnosti, v bloku {{BLOK_CESTOVNE_<X>_ZAC}}…{{…_KON}} — prázdné
     * (akce v Praze, činnost se nenabízí) blok zmizí. */
    ...Object.keys(NABIDKA_PROJ_CESTOVNE_KDE).reduce((o, k) => {
      o['PROJ_CESTOVNE_' + NABIDKA_PROJ_CESTOVNE_KDE[k].symbol] = cestovne(k).join(' ');
      return o;
    }, {}),
  };
  if (typeof firmaPlaceholders === 'function')
    Object.assign(placeholders, firmaPlaceholders(
      typeof firmaAktualni === 'function' ? firmaAktualni() : null, P));

  /* Zpracovatel nabídky (#146) – u projekce platí totéž co u OCK. */
  if (typeof zpracovatelPlaceholders === 'function')
    Object.assign(placeholders, zpracovatelPlaceholders(
      typeof firmaAktualni === 'function' ? firmaAktualni() : null, varianta));   // #665: dotisk ze snímku zámku

  /* Smluvní a platební podmínky PROJ (#147) – tytéž symboly {{PODM_…}} jako
   * u OCK, jen ze druhého krycího listu. */
  Object.assign(placeholders, podmProj());

  /* PLATEBNÍ PODMÍNKY ČINNOSTÍ PRO ŠABLONU PROJ v4 (etapa B). Řádky
   * „Platba … – N % z nabídkové ceny za …" oddělené koncem řádku; u
   * nenabízené činnosti prázdné — blok {{PLATBY_<X>_ZAC}}…{{PLATBY_<X>_KON}}
   * i s nadpisem zmizí (odstranPrazdneBloky). Odeslaná nabídka z doby před
   * plánem plní symboly pevnými řádky, jaké odešly. Souhrn všech bloků
   * nese {{PROJ_PLATEBNI_PODMINKY}} pro šablonu s jedním místem. */
  const radkyStare = (k) => {
    const [nadpis, od, po] = NABIDKA_PROJ_PLATBY_STARE[k] || [];
    const b = nadpis && NABIDKA_PROJ_DEF.find(x => x.stary && x.nadpis === nadpis);
    if (!b || !vRozsahu(k)) return null;
    return b.radky.slice(od || 0, po || b.radky.length).map(x => [P(x[0]), P(x[1])]);
  };
  const souhrnPlateb = [];
  NABIDKA_PROJ_SEKCE.forEach(k => {
    const def = NABIDKA_PROJ_PLATBY[k];
    const radky = planStary ? radkyStare(k) : platbyRadky[k];
    placeholders['PROJ_PLATBY_' + def.symbol] = radky ? radky.map(x => x[0] + ' – ' + x[1]).join('\n') : '';
    if (radky) souhrnPlateb.push(P(def.nadpis) + ':\n' + placeholders['PROJ_PLATBY_' + def.symbol]);
  });
  placeholders.PROJ_PLATEBNI_PODMINKY = souhrnPlateb.join('\n\n');

  /* Název a popisek úvodní fotky jako textové symboly — obrázek jde zvlášť
   * (viz `obrazky` níž), tohle je popisek pod něj. */
  if (typeof uvodniFotoSymboly === 'function')
    Object.assign(placeholders, uvodniFotoSymboly(zak, 'proj'));

  /* Slovo „nabídka" v jazyce dokumentu (obchodník 3. 10. 2026), tvar podle
   * konvence #533: NABIDKA_<číslo>-PROJ[-zákazník]-<JAZYK> (nazvy_souboru.js). */
  const nazevSouboru = (typeof nazevExportu === 'function' ? nazevExportu : require('./nazvy_souboru.js').nazevExportu)('nabidka', { cislo: placeholders.CISLO_NABIDKY,
    oblast: 'proj', jazyk: L, zakaznik: varianta && varianta.zakaznik });

  /* Bloky studie šablony PROJ v7 (D1, Q3) — pevný text bez symbolu, zmizí
   * výslovně (docxgen blokyPryc). Starší šablona bloky nemá a nic se nestane.
   * Poznámka o studii jen se studií (jako online `pozn` se sekcí studie),
   * rozsah ST a ceny částí 1–3 se studií nebo projednáním (jako online blok ST). */
  const blokyPryc = [];
  if (!vRozsahu('studie')) blokyPryc.push('BLOK_STUDIE_POZN');
  if (!nabiziStudii) blokyPryc.push('BLOK_STUDIE_ROZSAH', 'BLOK_STUDIE_CENA');

  return { placeholders, bloky, rekapitulace, jazyk: L, nazevSouboru, platbyProj, blokyPryc,
    /* Úvod (D2): výchozí české znění, ruční text a zda ruční text sedí. */
    uvod: { vychoziCz: uvodVychoziCz, rucne: nabidkaProjUvodRucne(pj.zadani),
            nesedi: nabidkaProjUvodNesedi(pj.zadani, uvodVychoziCz, uvodStareCz) },
    /* #569: Word — část 1 studie se zaměřením a její cenu docxgen ze šablony
     * vyjme a části přečísluje (docxStudieBezZamereni). */
    studieBezZamereni: studieBezZam,
    /* #573: Word — věta o stávajícím stavu v rozsahu DPZ bez zaměření
     * (docxDpzBezZamereni; šablona PROJ v8 ji má natvrdo). */
    dpzBezZamereni: dpzBezZam,
    vyjezdKc: vyjezdJednotka,
    /* Sekce kalkulace, které tato nabídka oceňuje — rozsah díla SoD PROJ (#380 Q7). */
    nabizeneSekce: NABIDKA_PROJ_SEKCE.filter(k => !!cenaSekce(k)),
    /* Úvodní fotka nabídky PROJ. Je to VLASTNÍ fotka projekční nabídky
     * (zak.uvodniFotoProj), ne ta z nabídky OCK: obě nabídky odcházejí
     * samostatně a projekce se často prodává bez šachty. Když ji šablona
     * PROJ nemá kam dát, nic se nestane — obrázek se vymění jen tam, kde
     * je pro něj tvar. */
    obrazky: Object.assign({},
      typeof zpracovatelObrazky === 'function' ? zpracovatelObrazky(varianta) : {},
      typeof uvodniFotoObrazky === 'function' ? uvodniFotoObrazky(zak, 'proj') : {}),
    /* PD2 #771 V1, V2: nadpis fotky bez fotky a „Tel:“ bez čísla pryč (jako OCK) — jen
     * neodeslaná a odeslaná po PD2 (značka pd2Tisk ve snímku podmínek PROJ). */
    odstavceTextPryc: (!(varianta && varianta.zamek && varianta.zamek.zamceno)
      || !!(varianta.data && varianta.data.kryciProj && varianta.data.kryciProj.zmrazenoPodminky && varianta.data.kryciProj.zmrazenoPodminky.pd2Tisk === 1))
      && typeof docxPopiskyBezHodnoty === 'function' ? docxPopiskyBezHodnoty({ P,
      foto: typeof uvodniFotoObrazky === 'function' && !!uvodniFotoObrazky(zak, 'proj').UVODNI_FOTO, tel: placeholders.ZPRAC_TEL,
      /* TX #814 (K65-N2): i nadpis „POHLED NA OBJEKT“ v textovém poli rámečku fotky (šablona PROJ v9)
       * — jen neodeslaná a odeslaná po TX (značka txTisk ve snímku podmínek PROJ). */
      ramecek: !(varianta && varianta.zamek && varianta.zamek.zamceno)
        || !!(varianta.data && varianta.data.kryciProj && varianta.data.kryciProj.zmrazenoPodminky && varianta.data.kryciProj.zmrazenoPodminky.txTisk === 1) }) : [],
    /* RYCHLÁ #863 (L2): vyplněný popisek úvodní fotky PROJ nahradí nadpis nad fotkou
     * (i „POHLED NA OBJEKT“ v rámečku šablony PROJ v9); nepřekládá se. Jen neodeslaná
     * a odeslaná po L2 (značka l2Tisk ve snímku podmínek PROJ). */
    ...((!(varianta && varianta.zamek && varianta.zamek.zamceno)
      || !!(varianta.data && varianta.data.kryciProj && varianta.data.kryciProj.zmrazenoPodminky && varianta.data.kryciProj.zmrazenoPodminky.l2Tisk === 1))
      && typeof docxNadpisFotkyNahrada === 'function' ? (() => {
        const n = docxNadpisFotkyNahrada({ P, popisek: zak && zak.uvodniFotoProjPopis, ramecek: true,
          foto: typeof uvodniFotoObrazky === 'function' && !!uvodniFotoObrazky(zak, 'proj').UVODNI_FOTO });
        return n ? { odstavceTextNahrad: n } : {};
      })() : {}),
    souhrn: { bezDph: celkemBezDph, bezDphPred: soucetSekci, zaokrKc: 0,
              soucetSekci, slevaPct: slevaPodilProj, slevaKc: slevaKcNum,
              dphPct: dphPct, dphKc: dphKc, sDph: celkemBezDph + dphKc } };
}

/* Ukáže šablona slevu vlastním řádkem? Rozhoduje symbol {{PROJ_SLEVA_KC}}.
 * Bez informace o šabloně (náhled v aplikaci) platí ano. */
function nabidkaProjSlevaZvlast(sablona) {
  if (!sablona || !sablona.symboly) return true;
  const sym = sablona.symboly;
  return typeof sym.has === 'function' ? sym.has('PROJ_SLEVA_KC') : Array.from(sym).indexOf('PROJ_SLEVA_KC') >= 0;
}

/* registrace do jednotného registru dokumentů (dokumenty.js) */
if (typeof dokumentRegistruj === 'function')
  dokumentRegistruj('nabidkaProj', {
    nazev: 'Cenová nabídka PROJ (OVP-CN)', sablona: 'Sablona_NABIDKA_PROJ.docx',
    /* Šablona s řádkem slevy dostane činnosti za cenu před slevou, šablona
     * bez něj (PROJ v2) po slevě — dokument se pokaždé sečte sám v sobě. */
    sablonaSymboly: true,
    builder: (zak, varianta, jekly, lang, sablona) => nabidkaProjData(zak, varianta, lang,
      { slevaZvlast: nabidkaProjSlevaZvlast(sablona) }),
  });

if (typeof module !== 'undefined')
  module.exports = { nabidkaProjDatumIso, NABIDKA_PROJ_PREDANI, nabidkaProjPredaniPdf, nabidkaProjNabizi, nabidkaProjDalsiUjednani, nabidkaProjStudieBezZamereni, nabidkaProjDpzBezZamereni, NABIDKA_PROJ_DPZ_STAVAJICI, NABIDKA_PROJ_STUDIE_CASTI, NABIDKA_PROJ_PUVODNI_STAV, nabidkaProjData, nabidkaProjNabiziAD, nabidkaProjCeny, nabidkaProjPlatby, NABIDKA_PROJ_PLATBY, nabidkaProjSlevaZvlast, nabidkaProjUvod, nabidkaProjUvodRucne, nabidkaProjUvodNesedi, NABIDKA_PROJ_CESTOVNE, NABIDKA_PROJ_CESTOVNE_KDE, NABIDKA_PROJ_UVOD, NABIDKA_PROJ_UVOD_ZAVER, NABIDKA_PROJ_DPZ_UVOD, NABIDKA_PROJ_DEF, NABIDKA_PROJ_SAZBY, NABIDKA_PROJ_SEKCE, NABIDKA_PROJ_CENA_SYMBOL };
