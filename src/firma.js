/* ============================================================
 * FIRMA (SET-3) – firemní údaje pro dokumenty
 *
 * Jedno místo, kde jsou uložené údaje NAŠÍ firmy (zhotovitele):
 * název, IČO, DIČ, zápis v OR, sídlo, korespondenční adresa,
 * bankovní spojení, telefon, e-mail, web, logo a zpracovatel nabídky.
 *
 * Údaje se propisují:
 *   – do cenové nabídky (nabidka.js) přes zástupné symboly {{FIRMA_…}},
 *   – do krycího listu (kryci.js) jako sekce „Dodavatel (naše firma)“,
 *   – do tiskových náhledů (hlavička s logem).
 *
 * Uložení: NAST.firma → konfigurace.json, sekce „nastaveni“ (SET-2).
 * Editace: Nastavení → Firma – JEN ADMINISTRÁTOR.
 *
 * Modul je čistá logika bez DOM, aby šel testovat v Node (test_firma.js).
 * ============================================================ */

/* Definice polí. symbol = název zástupného symbolu {{…}} v .docx šabloně. */
const FIRMA_POLE = [
  /* --- identifikace --- */
  { id: 'nazev', sekce: 'Identifikace', label: 'Název firmy', symbol: 'FIRMA_NAZEV', povinne: true },
  { id: 'ico', sekce: 'Identifikace', label: 'IČO', symbol: 'FIRMA_ICO', povinne: true },
  { id: 'dic', sekce: 'Identifikace', label: 'DIČ', symbol: 'FIRMA_DIC' },
  { id: 'zapis', sekce: 'Identifikace', label: 'Zápis v obchodním rejstříku', symbol: 'FIRMA_ZAPIS' },
  /* Druhý řádek patičky nabídek (17. 9. 2026, zadání J. V.). Je to text, který
   * se v čase mění — firma si obory přidává a ubírá — a proto patří do
   * nastavení, ne do kódu. Prázdné pole znamená jednořádkovou patičku. */
  { id: 'oborCinnosti', sekce: 'Identifikace', label: 'Obor činnosti (2. řádek patičky)',
    symbol: 'FIRMA_OBOR', typ: 'text' },

  /* --- sídlo --- */
  { id: 'sidloUlice', sekce: 'Sídlo', label: 'Ulice a číslo popisné', symbol: 'FIRMA_SIDLO_ULICE', povinne: true },
  { id: 'sidloPsc', sekce: 'Sídlo', label: 'PSČ', symbol: 'FIRMA_SIDLO_PSC', povinne: true },
  { id: 'sidloMesto', sekce: 'Sídlo', label: 'Město', symbol: 'FIRMA_SIDLO_MESTO', povinne: true },
  { id: 'sidloZeme', sekce: 'Sídlo', label: 'Země', symbol: 'FIRMA_SIDLO_ZEME' },

  /* --- korespondenční adresa (nepovinná; prázdná = shodná se sídlem) --- */
  { id: 'korShodna', sekce: 'Korespondenční adresa', label: 'Korespondenční adresa je shodná se sídlem', typ: 'check' },
  { id: 'korUlice', sekce: 'Korespondenční adresa', label: 'Ulice a číslo popisné', symbol: 'FIRMA_KOR_ULICE' },
  { id: 'korPsc', sekce: 'Korespondenční adresa', label: 'PSČ', symbol: 'FIRMA_KOR_PSC' },
  { id: 'korMesto', sekce: 'Korespondenční adresa', label: 'Město', symbol: 'FIRMA_KOR_MESTO' },
  { id: 'korZeme', sekce: 'Korespondenční adresa', label: 'Země', symbol: 'FIRMA_KOR_ZEME' },

  /* --- bankovní spojení --- */
  { id: 'banka', sekce: 'Bankovní spojení', label: 'Banka', symbol: 'FIRMA_BANKA' },
  { id: 'ucet', sekce: 'Bankovní spojení', label: 'Číslo účtu', symbol: 'FIRMA_UCET' },
  { id: 'iban', sekce: 'Bankovní spojení', label: 'IBAN', symbol: 'FIRMA_IBAN' },
  { id: 'swift', sekce: 'Bankovní spojení', label: 'SWIFT / BIC', symbol: 'FIRMA_SWIFT' },

  /* --- kontakty --- */
  { id: 'telefon', sekce: 'Kontakty', label: 'Telefon', symbol: 'FIRMA_TELEFON', povinne: true },
  { id: 'email', sekce: 'Kontakty', label: 'E-mail', symbol: 'FIRMA_EMAIL' },
  { id: 'web', sekce: 'Kontakty', label: 'Web', symbol: 'FIRMA_WEB' },

  /* --- smluvní standardy (10. 8. 2026) ---
   *
   * Tři věty, které stály natvrdo v kódu jako výchozí hodnota krycího listu
   * a obchodník je v každé zakázce viděl jako pole k přepsání. Přitom to
   * nejsou údaje zakázky, ale firemní standard: mění se jednou za rok a pro
   * všechny naráz. Odtud je berou krycí listy OCK i PROJ.
   *
   * Způsob fakturace je záměrně dvakrát: u ocelové konstrukce se fakturuje
   * po měsících podle postupu montáže, u projekce po odevzdaných stupních
   * dokumentace. Jedno pole na obojí by nutilo psát obecnou větu, která by
   * neseděla ani na jedno. */
  { id: 'platnostNabidky', sekce: 'Smluvní standardy', label: 'Platnost nabídky', symbol: 'FIRMA_PLATNOST_NABIDKY' },
  { id: 'zpusobFakturaceOck', sekce: 'Smluvní standardy', label: 'Způsob fakturace — OCK', symbol: 'FIRMA_FAKTURACE_OCK' },
  /* PD2 (#782, J. V. 25. 11. 2026): nastavení ZRUŠENO — platby projekce nese
   * jen plán plateb. Pole se v Nastavení neukazuje (`zruseno`), uložená
   * hodnota se nečte; symbol zůstává s výchozí větou, aby šablona, která by ho
   * snad nesla, nevytiskla syrové {{…}}. Odeslané nabídky čtou svou větu ze
   * snímku krycího listu (kryciProj.zmrazeno). */
  { id: 'zpusobFakturaceProj', sekce: 'Smluvní standardy', label: 'Způsob fakturace — projekce', symbol: 'FIRMA_FAKTURACE_PROJ', zruseno: true },
  { id: 'rozsahDefinice', sekce: 'Smluvní standardy', label: 'Rozsah díla — čím je definován', symbol: 'FIRMA_ROZSAH' },
  /* Termín dodání OCK (21. 8. 2026, zadání J. V. „atyp = + 4 týdny v CN
   * termín"). Standardní lhůta je firemní údaj, ne údaj zakázky — mění se
   * jednou za čas a pro všechny. V krycím listu i v nabídce se předvyplní
   * a jde přepsat. ŽÁDNÉ VÝCHOZÍ ČÍSLO SE NEVYMÝŠLÍ: dokud tu lhůta není,
   * zůstane pole v nabídce prázdné (stejné pravidlo jako u cen). */
  { id: 'terminDodaniOck', sekce: 'Smluvní standardy', label: 'Termín dodání OCK — standardní lhůta', symbol: 'FIRMA_TERMIN_DODANI_OCK' },
  { id: 'terminAtypTydny', sekce: 'Smluvní standardy', label: '— o kolik týdnů ho prodlužuje ATYP', symbol: 'FIRMA_TERMIN_ATYP_TYDNY' },
  /* Skladné (rozhodnutí J. V. 18. 10. 2026): smlouva o dílo realizace
   * (šablona v3) účtuje při prodlení zákazníka se stavební připraveností
   * skladovací poplatek za den. Do v2 stál natvrdo v šabloně v Kč; od v3 ho
   * dosazuje aplikace — česky v Kč, v cizojazyčné smlouvě v eurech kurzem
   * ceníku (#155, celá eura nahoru). Částka je firemní údaj, ne údaj
   * zakázky. ŽÁDNÉ VÝCHOZÍ ČÍSLO: prázdné pole nechá ve smlouvě {{…}}. */
  { id: 'skladneDenneKc', sekce: 'Smluvní standardy', label: 'Skladné při prodlení zákazníka se stavební připraveností — Kč za den (smlouva o dílo)', symbol: 'FIRMA_SKLADNE_DENNE_KC' },

  /* --- zástupci zhotovitele (20. 8. 2026) ---
   *
   * Symboly, které smlouvy o dílo dosud nechávaly prázdné a dopisovaly se
   * ve Wordu. Nejsou to údaje zakázky, ale firmy — jednatel se nemění podle
   * stavby, takže by nemělo smysl psát ho do každé zakázky znovu. V krycím
   * listu se jen předvyplní a jde přepsat, když u konkrétní zakázky
   * podepisuje někdo jiný (stejné pravidlo jako u ostatních firemních polí).
   *
   * Telefon a e-mail mají VŽDY vlastní pole (zadání J. V.), nikdy jeden
   * slepenec — jinak se s nimi nedá dál pracovat.
   *
   * „Ve věcech obchodních" tu schválně NENÍ: tím je vždy zpracovatel
   * nabídky, tedy přihlášený uživatel (zpracovatel.js). */
  { id: 'zastupceSmluvni', sekce: 'Zástupci zhotovitele', label: 'Ve věcech smluvních — jméno a funkce', symbol: 'FIRMA_ZASTUPCE_SMLUVNI' },
  { id: 'zastupceSmluvniJmeno', sekce: 'Zástupci zhotovitele', label: '— samotné jméno (do podpisové doložky)', symbol: 'FIRMA_ZASTUPCE_SMLUVNI_JMENO' },
  { id: 'zastupceSmluvniEmail', sekce: 'Zástupci zhotovitele', label: '— e-mail', symbol: 'FIRMA_ZASTUPCE_SMLUVNI_EMAIL' },
  { id: 'zastupceSmluvniTel', sekce: 'Zástupci zhotovitele', label: '— telefon', symbol: 'FIRMA_ZASTUPCE_SMLUVNI_TEL' },
  { id: 'zastupceTechnicky', sekce: 'Zástupci zhotovitele', label: 'Ve věcech technických (projekce)', symbol: 'FIRMA_ZASTUPCE_TECHNICKY' },
  { id: 'zastupceTechnickyEmail', sekce: 'Zástupci zhotovitele', label: '— e-mail', symbol: 'FIRMA_ZASTUPCE_TECHNICKY_EMAIL' },
  { id: 'zastupceTechnickyTel', sekce: 'Zástupci zhotovitele', label: '— telefon', symbol: 'FIRMA_ZASTUPCE_TECHNICKY_TEL' },
  /* Vedoucí montáží jde do smlouvy o dílo na realizaci. Kontakt na něj je
   * firemní údaj (zadání J. V. 20. 8. 2026) — v krycím listu OCK se
   * předvyplní a u zakázky, kde jede někdo jiný, se přepíše.
   * Symbol je FIRMA_* (všechna firemní pole mají tenhle prefix, hlídá to
   * test_firma.js); na smluvní {{SOD_VEDOUCI_MONTAZI*}} ho překládá sod.js. */
  { id: 'vedouciMontazi', sekce: 'Zástupci zhotovitele', label: 'Vedoucí montáží — jméno', symbol: 'FIRMA_VEDOUCI_MONTAZI' },
  { id: 'vedouciMontaziEmail', sekce: 'Zástupci zhotovitele', label: '— e-mail', symbol: 'FIRMA_VEDOUCI_MONTAZI_EMAIL' },
  { id: 'vedouciMontaziTel', sekce: 'Zástupci zhotovitele', label: '— telefon', symbol: 'FIRMA_VEDOUCI_MONTAZI_TEL' },

  /* Sekce „Zpracovatel nabídky" zrušena 19. 8. 2026 (zadání J. V.):
   * zpracovatel se vždy bere z přihlášeného uživatele (zpracovatel.js),
   * symboly FIRMA_ZPRACOVAL* plní on — firemní pole by jen mátla. */

  /* --- KAPITOLY III.–VI. CENOVÉ NABÍDKY (#282, nález N15/N16 kola 6) ---
   *
   * Wordová šablona má kapitoly III. PLATEBNÍ PODMÍNKY, IV. POŽADAVKY PRO
   * PROVEDENÍ REALIZACE, V. TERMÍNY REALIZACE a VI. PŘEDÁNÍ DÍLA; aplikace
   * je neuměla, takže tiskla nabídku bez nich. Obchodník to hlásil slovy
   * „nám tam schází úplně".
   *
   * KAPITOLA III. SE TADY NEVYPLŇUJE. Skládá se z údajů zakázky, které už
   * existují (zálohy, splatnost, platnost nabídky v krycím listu) — dvakrát
   * zapsaná splatnost by se dřív nebo později rozešla.
   *
   * Zbylé tři kapitoly a doložky jsou firemní standard: mění se jednou za
   * čas a pro všechny naráz, proto tady a ne v každé zakázce. Jeden řádek
   * textu = jedna odrážka v nabídce; prázdný řádek se přeskočí.
   *
   * KAŽDÝ JAZYK MÁ VLASTNÍ POLE. Jsou to smluvní podmínky a ty se
   * nepřekládají strojově — stejné pravidlo jako u cen: co nikdo nenapsal,
   * si aplikace nevymyslí. Nevyplněný jazyk se v nabídce pozná (viz
   * nabidka.js), nenahradí se tiše češtinou.
   *
   * Značka {FIRMA} se při tisku nahradí názvem firmy z Nastavení → Firma.
   * Výchozí texty jsou v repozitáři schválně bez názvu firmy — stejně jako
   * ostatní firemní údaje jsou ukázkové a skutečné bydlí v `_nastaveni.json`. */
  { id: 'kapPozadavky', sekce: 'Kapitoly nabídky', label: 'IV. Požadavky pro provedení realizace — česky', symbol: 'FIRMA_NAB_POZADAVKY', typ: 'textarea' },
  { id: 'kapPozadavkyEn', sekce: 'Kapitoly nabídky', label: 'IV. Požadavky pro provedení realizace — anglicky', symbol: 'FIRMA_NAB_POZADAVKY_EN', typ: 'textarea' },
  { id: 'kapPozadavkyDe', sekce: 'Kapitoly nabídky', label: 'IV. Požadavky pro provedení realizace — německy', symbol: 'FIRMA_NAB_POZADAVKY_DE', typ: 'textarea' },
  { id: 'kapPozadavkyFr', sekce: 'Kapitoly nabídky', label: 'IV. Požadavky pro provedení realizace — francouzsky', symbol: 'FIRMA_NAB_POZADAVKY_FR', typ: 'textarea' },
  { id: 'kapTerminy', sekce: 'Kapitoly nabídky', label: 'V. Termíny realizace — česky', symbol: 'FIRMA_NAB_TERMINY', typ: 'textarea' },
  { id: 'kapTerminyEn', sekce: 'Kapitoly nabídky', label: 'V. Termíny realizace — anglicky', symbol: 'FIRMA_NAB_TERMINY_EN', typ: 'textarea' },
  { id: 'kapTerminyDe', sekce: 'Kapitoly nabídky', label: 'V. Termíny realizace — německy', symbol: 'FIRMA_NAB_TERMINY_DE', typ: 'textarea' },
  { id: 'kapTerminyFr', sekce: 'Kapitoly nabídky', label: 'V. Termíny realizace — francouzsky', symbol: 'FIRMA_NAB_TERMINY_FR', typ: 'textarea' },
  { id: 'kapPredani', sekce: 'Kapitoly nabídky', label: 'VI. Předání díla — česky', symbol: 'FIRMA_NAB_PREDANI', typ: 'textarea' },
  { id: 'kapPredaniEn', sekce: 'Kapitoly nabídky', label: 'VI. Předání díla — anglicky', symbol: 'FIRMA_NAB_PREDANI_EN', typ: 'textarea' },
  { id: 'kapPredaniDe', sekce: 'Kapitoly nabídky', label: 'VI. Předání díla — německy', symbol: 'FIRMA_NAB_PREDANI_DE', typ: 'textarea' },
  { id: 'kapPredaniFr', sekce: 'Kapitoly nabídky', label: 'VI. Předání díla — francouzsky', symbol: 'FIRMA_NAB_PREDANI_FR', typ: 'textarea' },
  { id: 'dolozky', sekce: 'Kapitoly nabídky', label: 'Doložky pod nabídkou — česky', symbol: 'FIRMA_NAB_DOLOZKY', typ: 'textarea' },
  { id: 'dolozkyEn', sekce: 'Kapitoly nabídky', label: 'Doložky pod nabídkou — anglicky', symbol: 'FIRMA_NAB_DOLOZKY_EN', typ: 'textarea' },
  { id: 'dolozkyDe', sekce: 'Kapitoly nabídky', label: 'Doložky pod nabídkou — německy', symbol: 'FIRMA_NAB_DOLOZKY_DE', typ: 'textarea' },
  { id: 'dolozkyFr', sekce: 'Kapitoly nabídky', label: 'Doložky pod nabídkou — francouzsky', symbol: 'FIRMA_NAB_DOLOZKY_FR', typ: 'textarea' },
];

/* ---------- KAPITOLY III.–VI. NABÍDKY (#282) ----------
 *
 * Čtyři bloky textu, které se do nabídky propisují jako odrážky. Klíč pole
 * v NAST.firma je `base` pro češtinu a `base + 'En' / 'De'` pro překlady —
 * jeden zdroj pro formulář, pro tisk i pro testy. */
const FIRMA_KAPITOLY = [
  { base: 'kapPozadavky', cislo: 'IV.', nadpis: 'POŽADAVKY PRO PROVEDENÍ REALIZACE' },
  { base: 'kapTerminy',   cislo: 'V.',  nadpis: 'TERMÍNY REALIZACE' },
  { base: 'kapPredani',   cislo: 'VI.', nadpis: 'PŘEDÁNÍ DÍLA' },
  { base: 'dolozky',      cislo: '',    nadpis: 'DOLOŽKY' },
];
/* Jazyky, ve kterých kapitoly existují. Francouzština přibyla 24. 9. 2026
 * (N41c, dávka E4) jako POLE bez výchozího textu — smluvní podmínky se
 * nevymýšlejí, francouzské znění dodá administrátor. Dokud ho nedodá,
 * platí pro FR dosavadní chování: český text s upozorněním v nabídce
 * (viz FIRMA_KAP_ZALOHA_CZ). */
const FIRMA_KAP_JAZYK = { cz: '', en: 'En', de: 'De', fr: 'Fr' };
/* Jazyky, u kterých se prázdné pole nahradí češtinou s upozorněním místo
 * vypuštění kapitoly. U FR proto, že do 24. 9. 2026 FR nabídka češtinu
 * s upozorněním tiskla a vyplněná FR pole zatím nikde nejsou — vypuštění
 * kapitol by bylo horší než dosavadní stav. EN a DE mají výchozí texty,
 * u nich prázdné pole znamená vědomé vypuštění (a hlásí ho kontrola). */
const FIRMA_KAP_ZALOHA_CZ = { fr: true };

/* Vrátí odrážky kapitoly pro daný jazyk.
 *
 * DVA RŮZNÉ STAVY, KTERÉ SE NESMÍ SLÍT DOHROMADY:
 *
 *   `prazdne`     — pole pro ten jazyk nikdo nevyplnil. Nabídka kapitolu
 *                   vypustí i s nadpisem; prázdný nadpis vypadá jako
 *                   nedodělek.
 *   `jazykChybi`  — aplikace ten jazyk u kapitol vůbec nezná (dnes
 *                   francouzština). Vrátí se ČESKÝ text a nabídka na to
 *                   musí upozornit. Tiché vytištění češtiny cizímu
 *                   zákazníkovi je horší: nikdo se to nedozví.
 *
 * Při prvním pokusu byly obě věci jedním příznakem `chybi` a prázdná česká
 * kapitola pak hlásila „překlad nebyl dodán" (21. 9. 2026).
 *
 * Prázdné řádky se zahazují; `{FIRMA}` se nahradí názvem firmy, aby název
 * nemusel být v kódu. Bez vyplněného názvu značka ZŮSTANE vidět — prázdné
 * místo v doložce o autorských právech by vypadalo jako chyba sazby. */
/* `termin` (nepovinný) dodá text za značku {TERMIN}: řetězec, nebo funkce
 * (jazykTextu) → řetězec — jazyk TEXTU, ne tisku: FR bez vlastního znění
 * tiskne český text a ten potřebuje český termín. Bez `termin` (symboly
 * firmaPlaceholders mimo zakázku) platí firmaTerminZaloha(). */
function firmaKapitola(f, base, jazyk, termin) {
  const firma = f || {};
  const jaz = String(jazyk || 'cz').toLowerCase();
  let znamy = Object.prototype.hasOwnProperty.call(FIRMA_KAP_JAZYK, jaz);
  let klic = base + (znamy ? FIRMA_KAP_JAZYK[jaz] : '');
  const nazev = String(firma.nazev || '').trim();
  const terminPro = jazTextu => {
    const t = String((typeof termin === 'function' ? termin(jazTextu) : termin) || '').trim();
    return t || firmaTerminZaloha(firma, jazTextu);
  };
  const rozloz = (k, jazTextu) => String(firma[k] == null ? '' : firma[k]).split('\n')
      .map(r => r.replace(/\{FIRMA\}/g, () => nazev || '{FIRMA}'))   // K3-N16: funkcí — „$&“ v názvu se nerozvine
      .map(r => r.indexOf(FIRMA_KAP_TERMIN) < 0 ? r : r.split(FIRMA_KAP_TERMIN).join(terminPro(jazTextu)))
      .map(r => r.trim())
      .filter(r => r !== '');
  let radky = rozloz(klic, jaz);
  /* Prázdné francouzské znění → česky s upozorněním (FIRMA_KAP_ZALOHA_CZ). */
  if (znamy && !radky.length && FIRMA_KAP_ZALOHA_CZ[jaz]) {
    znamy = false; klic = base; radky = rozloz(base, 'cz');
  }
  return { radky, prazdne: radky.length === 0, jazykChybi: !znamy,
           chybi: !znamy || radky.length === 0, jazyk: jaz, klic,
           termin: String(firma[klic] == null ? '' : firma[klic]).indexOf(FIRMA_KAP_TERMIN) >= 0 };
}

/* ZNAČKA {TERMIN} V TEXTU KAPITOLY (dávka O3 / TD1, 19. 10. 2026, rozšíření
 * koordinace po „TD1 vymysli, jak zohlednit").
 *
 * Výchozí text kapitoly V. říkal pevné „cca 12 týdnů" a nabídka nad něj od
 * #330 dávala termín dodání ze zakázky (s ATYP +4 týdny) — atypická zakázka
 * tak nesla 12 i 16 týdnů. Teď text nese značku a ta se nahradí termínem
 * dodání zakázky (tentýž, co {{PODM_TERMIN_DODANI}}, přeložený). Obsahuje-li
 * kapitola V. značku, samostatná odrážka „Termín dodání" se už nepřidává.
 * Starý text bez značky se chová jako dřív (odrážka + kontrola terminAtyp).
 *
 * Značka nikdy nezůstane vidět: bez termínu zakázky platí standardní lhůta
 * z Firmy (terminDodaniOck), bez ní „dle dohody" (kontrola to hlásí). */
const FIRMA_KAP_TERMIN = '{TERMIN}';
function firmaTerminZaloha(f, jazyk) {
  let t = String((f || {}).terminDodaniOck == null ? '' : f.terminDodaniOck).trim();
  if (t && typeof kryciTerminSJednotkou === 'function') t = kryciTerminSJednotkou(t);
  if (!t) t = 'dle dohody';
  const jaz = String(jazyk || 'cz').toLowerCase();
  return (jaz !== 'cz' && typeof tr === 'function') ? tr(t, jaz) : t;
}

/* VÝCHOZÍ TEXTY KAPITOL DO ULOŽENÉ FIRMY (dávka O3, 19. 10. 2026, v19.10.3).
 *
 * Zadání J. V. „Doplň výchozí texty do Nastavení rovnou." — v produkci byly
 * kapitoly IV.–VI. a doložky v Nastavení prázdné, ač DEFAULT_FIRMA texty má.
 * Příčina (rozbor V8, podklady/367_NASTAVENI_FIRMA_NAVRH.md, oddíl 8):
 * uložená firma (online záznam i `_nastaveni.json`) pochází z doby před
 * #282 a klíče kapitol VŮBEC NEMÁ; konfigNahradVMiste() ji při načtení
 * kopíruje celou, takže výchozí texty zmizí, a KONFIG_DOPLNIT_KLICE firmu
 * záměrně vynechává (ukázková adresa do skutečné firmy nepatří).
 *
 * Proto se po každém načtení firmy doplní CHYBĚJÍCÍ klíče z bílé listiny
 * FIRMA_KAP_VYCHOZI_KLICE (kapitoly CZ/EN/DE/FR — FR výchozí texty od #367 fáze 2b,
 * rozhodnutí J. V. k Q3 „žádný prázdný jazyk s českou zálohou“).
 * PRÁZDNÝ ŘETĚZEC SE NECHÁVÁ: „" znamená, že administrátor kapitolu vědomě
 * vymazal — žádná zvláštní značka není potřeba (výchozí volba koordinace
 * 19. 10. 2026). Identifikace firmy se nikdy nedoplňuje. */
const FIRMA_KAP_VYCHOZI_KLICE = [];
FIRMA_KAPITOLY.forEach(kap => ['', 'En', 'De', 'Fr'].forEach(suf => FIRMA_KAP_VYCHOZI_KLICE.push(kap.base + suf)));

/* iPrazdne = false … jen chybějící klíče (undefined/null) — při načtení firmy;
 * iPrazdne = true  … i prázdná pole (jen bílé znaky) — tlačítko „Doplnit
 *                    všechny prázdné". Vlastní text se nepřepisuje nikdy.
 * Vrací seznam doplněných klíčů. */
function firmaDoplnVychoziTexty(f, iPrazdne) {
  if (!f || typeof f !== 'object') return [];
  const doplneno = [];
  FIRMA_KAP_VYCHOZI_KLICE.forEach(klic => {
    const v = f[klic];
    const chybi = v === undefined || v === null;
    const prazdne = typeof v === 'string' && !v.trim();
    if (!chybi && !(iPrazdne && prazdne)) return;
    f[klic] = DEFAULT_FIRMA[klic];
    doplneno.push(klic);
  });
  return doplneno;
}

/* Tlačítko „Doplnit výchozí text" u jedné kapitoly a jazyka: přepíše pole
 * výchozím zněním (UI se před přepsáním vlastního textu ptá). Jen klíče
 * z bílé listiny. Vrací true, když se pole změnilo. */
function firmaDoplnVychoziText(f, klic) {
  if (!f || typeof f !== 'object' || FIRMA_KAP_VYCHOZI_KLICE.indexOf(klic) < 0) return false;
  if (f[klic] === DEFAULT_FIRMA[klic]) return false;
  f[klic] = DEFAULT_FIRMA[klic];
  return true;
}

/* Kapitoly, které v nabídce v daném jazyce CHYBĚT BUDOU (23. 9. 2026,
 * nález K9-N32 z 9. testovacího kola).
 *
 * Prázdná kapitola se z nabídky vypouští i s nadpisem — záměrně, prázdný
 * nadpis vypadá jako nedodělek. Jenže tím zmizela beze stopy: na testovacím
 * webu nebyly kapitoly IV.–VI. ve Firmě vyplněné a zákazník dostal nabídku
 * bez požadavků, termínů i předání díla, aniž si toho kdo všiml. Tahle
 * funkce je jediné místo, které to umí říct; ptá se jí kontrola před
 * nabídkou (kontroly.js) i Nastavení → Firma.
 *
 * Jazyk, který kapitoly nemají (FR), bere český text — prázdný je tedy,
 * když je prázdná čeština (stejné pravidlo jako firmaKapitola). */
function firmaKapitolyPrazdne(f, jazyk) {
  return FIRMA_KAPITOLY.filter(kap => firmaKapitola(f, kap.base, jazyk).prazdne)
    .map(kap => ({ base: kap.base, cislo: kap.cislo, nadpis: kap.nadpis,
                   popis: (kap.cislo ? kap.cislo + ' ' : '') + kap.nadpis.toLowerCase() }));
}

/* Jazykové symboly kapitol ({{FIRMA_NAB_DOLOZKY_DE}} …) — přepíše jen ty,
 * které už v `out` jsou (firmaPlaceholders je založí z FIRMA_POLE). Volá ji
 * i nabídka OCK nad zmrazenými kapitolami odeslané varianty (K4-N1). */
function firmaKapitolyJazykoveSymboly(f, out) {
  FIRMA_KAPITOLY.forEach(kap => {
    const zaklad = 'FIRMA_NAB_' + kap.base.replace(/^kap/, '').toUpperCase();
    Object.keys(FIRMA_KAP_JAZYK).forEach(jaz => {
      const suf = FIRMA_KAP_JAZYK[jaz];
      const sym = zaklad + (suf ? '_' + suf.toUpperCase() : '');
      if (!(sym in out)) return;
      out[sym] = firmaKapitola(f, kap.base, jaz).radky.join('\n');
    });
  });
  return out;
}

/* ZMRAZENÍ KAPITOL IV.–VI. A DOLOŽEK OCK (K4-N1, dávka O10, rozhodnutí J. V.
 * 21. 10. 2026). Dotisk odeslané nabídky OCK četl kapitoly z aktuální Firmy;
 * teď se při PRVNÍM zamčení varianty opíšou do snímku podmínek
 * (kryciZmrazPodminky → data.kryci.zmrazenoPodminky.kapitoly) stejně jako
 * věty kalendáře (K3-N2). Kvůli stropu zakázky 4 MB (K4-N18) jde do snímku
 * jen syrový text NEPRÁZDNÝCH polí (chybějící klíč = kapitola byla prázdná
 * a vypustila se) a název firmy pro {FIRMA}. {TERMIN} se dosazuje dál při
 * tisku — termín je údaj zakázky, ten zámek drží sám. */
function firmaKapitolySnimek(f) {
  const firma = f || {};
  const out = { v: 1 };
  const nazev = String(firma.nazev || '').trim();
  if (nazev) out.nazev = nazev;
  FIRMA_KAP_VYCHOZI_KLICE.forEach(k => {
    const t = firma[k];
    if (typeof t === 'string' && t.trim()) out[k] = t;
  });
  return out;
}
/* Firma pro tisk kapitol: aktuální Firma, přes ni texty a název ze snímku.
 * Bez snímku (varianta zamčená před O10 nebo nezamčená) = aktuální Firma.
 * Poškozené pole (ne řetězec) = prázdné, nikdy výjimka. */
function firmaKapitolyZeSnimku(f, snimek) {
  if (!snimek || typeof snimek !== 'object' || Array.isArray(snimek)) return f;
  const out = Object.assign({}, f || {});
  FIRMA_KAP_VYCHOZI_KLICE.forEach(k => { out[k] = typeof snimek[k] === 'string' ? snimek[k] : ''; });
  out.nazev = typeof snimek.nazev === 'string' ? snimek.nazev : '';
  return out;
}

/* Pořadí sekcí ve formuláři i v náhledech. */
const FIRMA_SEKCE = ['Identifikace', 'Sídlo', 'Korespondenční adresa', 'Bankovní spojení',
  'Kontakty', 'Zástupci zhotovitele', 'Smluvní standardy', 'Kapitoly nabídky'];

/* UKÁZKOVÉ ÚDAJE, NE SKUTEČNÉ.
 *
 * Skutečné firemní údaje – název, IČO, adresa, telefony i jméno
 * zpracovatele nabídky – jsou osobní a firemní data a ve zdrojovém kódu
 * nemají co dělat. Bydlí v `_nastaveni.json` ve složce `_DB`, odkud se
 * načtou při spuštění a tyhle hodnoty přepíšou (viz nastaveni_db.js).
 * Kdo pracuje bez připojené složky, přepíše si je v Nastavení → Firma.
 *
 * Vzor je vyplněný záměrně celý: kdyby byl prázdný, nešlo by na první
 * pohled poznat, které pole kam v hlavičce a patičce dokumentu patří. */
const DEFAULT_FIRMA = {
  /* Značka vymyšlených dat (#40, ukazkove.js). Zmizí sama, jakmile se
   * ze složky načte `_nastaveni.json` – ten se do NAST.firma kopíruje
   * přes konfigNahradVMiste(), který nejdřív zahodí celý starý obsah.
   * Ruční přepsání údajů v Nastavení → Firma ji smaže taky (firmaSet). */
  ukazkove: true,
  nazev: 'Ukázková firma s.r.o.',
  ico: '000 00 000',
  dic: '',
  zapis: '',

  sidloUlice: 'Vzorová 1',
  sidloPsc: '100 00',
  sidloMesto: 'Praha',
  sidloZeme: 'Česká republika',

  korShodna: true,
  korUlice: '', korPsc: '', korMesto: '', korZeme: '',

  banka: '', ucet: '', iban: '', swift: '',

  telefon: '+420 000 000 000',
  email: '',
  web: 'www.priklad.cz',

  /* Smluvní standardy — výchozí znění je to, které do 10. 8. 2026 stálo
   * natvrdo v kryci.js a kryci_proj.js. Kdo si je v Nastavení → Firma
   * přepíše, změní je jednou pro celou firmu. */
  platnostNabidky: '2 měsíce',
  zpusobFakturaceOck: 'Po milnících',   // P10.5 (29. 9. 2026): dřív „Náš standard / měsíční"
  zpusobFakturaceProj: 'po dokončení jednotlivých stupňů dokumentace',
  rozsahDefinice: 'je definován přílohou ke smlouvě (specifikace)',
  /* Prázdná lhůta = „nemáme ji nastavenou"; nabídka pak termín neuvádí
   * a doplní se ručně. Prodloužení za ATYP je 4 týdny (zadání J. V.). */
  terminDodaniOck: '',
  terminAtypTydny: '4',
  skladneDenneKc: '',


  /* Kapitoly III.–VI. nabídky (#282). Na rozdíl od ostatních firemních polí
   * NEJSOU ukázkové: je to obchodní standard bez cen i osobních údajů, takže
   * v repozitáři být může a nová instalace rovnou tiskne úplnou nabídku.
   * Název firmy v doložce zastupuje značka {FIRMA} — ten do kódu nepatří. */
  kapPozadavky: "Pro dokončení projekční části je nutné poskytnout finální dispoziční výkresy výtahové technologie\nDohoda ohledně termínů realizace a součinnosti s dodavatelem technologie výtahu\nNutná koordinace s celkovým harmonogramem stavby.\nZajištění přístupu na místo realizace a do všech prostor s realizací díla souvisejících včetně transportních cest (nutné dojednat před zahájením přípravných prací)\nOchrana proti pádu nesmí bránit naší instalaci\nZajištění montážního lešení\nProstor pro skladování materiálu a nářadí během montáže\nParkovací místo v bezprostřední blízkosti stavby pro potřeby montáže a vykládání materiálu.\nPřipojení na elektřinu 230V\nBez časového omezení v běžné pracovní době, možnost práce o víkendech\nWC\nStatika objektu a zkušební statika",
  kapPozadavkyEn: "Final and approved layour drawings of elevator technology is needed to complete shaft design.\nInstallation time schedule for key project milestones will be aligned with elevator supplier.\nCoordination with overall site installation schedule is mandatory.\nEnsuring access to the site and to all areas related to installation, including transport routes (to be arranged before the start of pre-work).\nFall protection must not impede our installation.\nProvide installation scaffolding.\nStorage location for materials and tools during installation.\nParking space next to the building for the purpose of installation and unloading of material.\nElectric power line of 230V for installation needs.\nNo time restrictions during normal working hours, possibility of working at weekends.\nWC\nBuilding statics and test statics.",
  kapPozadavkyDe: "Endgültige und genehmigte Drehzeichnungen der Aufzugstechnik sind erforderlich, um die Schachtplanung abzuschließen.\nDer Zeitplan für die Installation wichtiger Projektmeilensteine wird mit dem Aufzugslieferanten abgestimmt.\nDie Koordinierung mit dem gesamten Zeitplan für die Installation vor Ort ist obligatorisch.\nSicherstellung des Zugangs zur Baustelle und zu allen mit der Installation zusammenhängenden Bereichen, einschließlich der Transportwege (vor Beginn der Vorarbeiten zu vereinbaren).\nDie Absturzsicherung darf unsere Montage nicht behindern.\nBereitstellung eines Montagegerüsts.\nLagerplatz für Material und Werkzeug während der Montage.\nParkplatz neben dem Gebäude für die Montage und das Abladen des Materials.\nStromanschluss mit 230 V für die Installation.\nKeine zeitlichen Einschränkungen während der normalen Arbeitszeiten, Möglichkeit der Arbeit an Wochenenden.\nWC\nGebäudestatik und Prüfstatik.",
  kapTerminy: "Zahájení montáže {TERMIN} po podpisu SoD a odsouhlasení finálních dispozičních výkresů celé technologie výtahu a šachty.\nMontáž ocelové konstrukce výtahové šachty cca 1-2 týdny.\nNásledné opláštění konstrukce šachty cca 1-2 týdny.\nDokončovací práce do cca 2 týdny po ukončení montáže technologie výtahu – šachetních dveří.\nHarmonogram montáže bude vypracován cca 3 týdny po podpisu smlouvy.",
  kapTerminyEn: "Installation will start {TERMIN} from contract signature AND final approved elevator and shaft layout drawings.\nInstallation of steel shaft cunstruction need 1-2 weeks time.\nShaft cladding installation need 1-2 weeks time.\nFinishing work (mainly landing door entrance portals) will be done within 2 weeks after elevator installation is completed.\nThe shaft installation schedule will be compiled within cca 3 weeks after the contract is signed.",
  kapTerminyDe: "Die Installation beginnt {TERMIN} nach Vertragsunterzeichnung UND endgültiger Genehmigung der Aufzugs- und Schachtgrundrisszeichnungen.\nDie Montage der Stahlschachtkonstruktion dauert 1-2 Wochen.\nDie Montage der Schachtverkleidung dauert 1-2 Wochen.\nDie abschließenden Arbeiten (vor allem die Protokolle der Schachttüren) werden innerhalb von 2 Wochen nach Abschluss der Aufzugsinstallation durchgeführt.\nDer Zeitplan für die Schachtinstallation wird innerhalb von ca. 3 Wochen nach Vertragsunterzeichnung erstellt.",
  kapPredani: "1.  předávací protokol bude požadován po dokončení montáže ocelové konstrukce\n2.  předávací protokol bude požadován po provedení opláštění výtahové šachty\n3.  předávací protokol bude požadován po provedení dokončovacích prací při předání a převzetí díla.",
  kapPredaniEn: "1.  Handover protocol will be used when shaft steel structure is completed.\n2.  Handover protocol will be used when shaft cladding is completed.\n3.  Handover protocol will be used when finishing works are done for final handover of completed shaft.",
  kapPredaniDe: "1. Das Übergabeprotokoll wird verwendet, wenn die Schachtstahlkonstruktion fertiggestellt ist.\n2. Das Übergabeprotokoll wird verwendet, wenn die Schachtverkleidung abgeschlossen ist.\n3. Das Übergabeprotokoll wird verwendet, wenn die Abschlussarbeiten für die endgültige Übergabe des fertigen Schachtes durchgeführt werden.",
  dolozky: "Zjevné chyby v nabídkovém řízení mohou být opraveny před podpisem smlouvy.\nAutorská práva – {FIRMA} si vyhrazuje vlastnické a autorské právo k ilustracím, výkresům, skicám a jiným dokumentům a vzorkům. Tyto musí být na požádání neprodleně vráceny a nesmí být předány třetím stranám bez souhlasu {FIRMA}.",
  dolozkyEn: "Obvious errors in the tendering procedure may be corrected before the contract is signed.\nCopyright - {FIRMA} reserves the ownership and copyright of illustrations, drawings, sketches and other documents and samples. These must be returned immediately on request and may not be passed on to third parties without {FIRMA}'s consent.",
  dolozkyDe: "Offenbare Angebotsfehler können vor Auftragsannahme berichtigt werden.\nUrheberrechte - An Abbildungen, Zeichnungen, Skizzen, sonstigen Unterlagen und Mustern behält sich {FIRMA} die Eigentums- und Urheberrechte vor; sie sind auf Verlangen unverzüglich zurückzusenden und dürfen nicht an Dritte ohne Einverständnis von {FIRMA} weitergegeben werden.",

  /* FRANCOUZŠTINA (#367 fáze 2b, rozhodnutí J. V. 19. 10. 2026 k Q3:
   * „prázdný jazyk přelož — žádný prázdný jazyk s českou zálohou"). Do té
   * doby FR výchozí text neměla a nabídka tiskla češtinu s upozorněním.
   * Překlad podle CZ/EN/DE výše; KE KONTROLE rodilým mluvčím —
   * podklady/367_PREKLADY_KONTROLA.md. Věta o záruce v kapitole V. není
   * (P10.7, Q6: záruka z krycího listu). */
  kapPozadavkyFr: "Les plans d’implantation définitifs et approuvés de la technologie de l’ascenseur sont nécessaires pour achever la conception de la gaine.\nLe calendrier de montage des étapes clés du projet sera coordonné avec le fournisseur de l’ascenseur.\nLa coordination avec le calendrier général du chantier est obligatoire.\nGarantir l’accès au chantier et à toutes les zones liées au montage, y compris les voies de transport (à convenir avant le début des travaux préparatoires).\nLa protection antichute ne doit pas gêner notre montage.\nMise à disposition d’un échafaudage de montage.\nEspace de stockage pour le matériel et l’outillage pendant le montage.\nPlace de stationnement à proximité immédiate du bâtiment pour le montage et le déchargement du matériel.\nRaccordement électrique 230 V pour les besoins du montage.\nAucune restriction horaire pendant les heures de travail normales, possibilité de travailler le week-end.\nWC\nStatique du bâtiment et statique d’essai.",
  kapTerminyFr: "Le montage commencera {TERMIN} après la signature du contrat ET l’approbation des plans d’implantation définitifs de l’ascenseur et de la gaine.\nLe montage de la structure métallique de la gaine dure 1 à 2 semaines.\nLe montage du bardage de la gaine dure 1 à 2 semaines.\nLes travaux de finition (principalement les encadrements des portes palières) seront réalisés dans les 2 semaines suivant l’achèvement du montage de l’ascenseur.\nLe planning de montage de la gaine sera établi environ 3 semaines après la signature du contrat.",
  kapPredaniFr: "1.  Un procès-verbal de réception sera établi à l’achèvement de la structure métallique de la gaine.\n2.  Un procès-verbal de réception sera établi à l’achèvement du bardage de la gaine.\n3.  Un procès-verbal de réception sera établi à l’achèvement des travaux de finition, lors de la réception définitive de la gaine terminée.",
  dolozkyFr: "Les erreurs manifestes dans l’offre peuvent être corrigées avant la signature du contrat.\nDroits d’auteur – {FIRMA} se réserve la propriété et les droits d’auteur sur les illustrations, plans, croquis et autres documents et échantillons. Ceux-ci doivent être restitués sans délai sur demande et ne peuvent être transmis à des tiers sans l’accord de {FIRMA}.",

  /* logo: data URL (obrázek se ukládá přímo v konfiguraci, aby šel přenést) */
  logo: '', logoNazev: '',
};

function firmaDefault() { return JSON.parse(JSON.stringify(DEFAULT_FIRMA)); }

/* aktuální firemní údaje: z NAST (prohlížeč), jinak výchozí (Node / testy) */
function firmaAktualni() {
  if (typeof NAST !== 'undefined' && NAST && NAST.firma) return NAST.firma;
  return firmaDefault();
}

function firmaPole(id) { return FIRMA_POLE.find(p => p.id === id) || null; }
const FIRMA_ZRUSENA = { zpusobFakturaceProj: 'po dokončení jednotlivých stupňů dokumentace' };
function firmaHodnota(f, id) {
  /* Zrušené nastavení (PD2): uložená hodnota se nečte, platí pevná věta. */
  if (Object.prototype.hasOwnProperty.call(FIRMA_ZRUSENA, id)) return FIRMA_ZRUSENA[id];
  const v = (f || {})[id];
  return v == null ? '' : (typeof v === 'boolean' ? v : String(v).trim());
}

/* jednořádková adresa: „Vzorová 1, 100 00 Praha“ (země se přidá, liší-li se od ČR) */
function firmaAdresaRadek(f, pref) {
  const g = k => firmaHodnota(f, pref + k);
  const ulice = g('Ulice'), psc = g('Psc'), mesto = g('Mesto'), zeme = g('Zeme');
  const mesto2 = [psc, mesto].filter(Boolean).join(' ');
  const zakl = [ulice, mesto2].filter(Boolean).join(', ');
  if (!zakl) return '';
  return zeme && !/^(česká republika|cesko|česko|cz)$/i.test(zeme) ? zakl + ', ' + zeme : zakl;
}
function firmaSidlo(f) { return firmaAdresaRadek(f, 'sidlo'); }
/* korespondenční adresa; při „shodná se sídlem“ (nebo prázdné) vrací sídlo */
function firmaKorespondencni(f) {
  if (firmaHodnota(f, 'korShodna')) return firmaSidlo(f);
  return firmaAdresaRadek(f, 'kor') || firmaSidlo(f);
}
/* bankovní spojení jako jeden řádek: „Banka, ú. 123/0800, IBAN …“ */
function firmaBankaRadek(f) {
  const banka = firmaHodnota(f, 'banka'), ucet = firmaHodnota(f, 'ucet');
  const iban = firmaHodnota(f, 'iban'), swift = firmaHodnota(f, 'swift');
  const casti = [];
  if (banka) casti.push(banka);
  if (ucet) casti.push('č. ú. ' + ucet);
  if (iban) casti.push('IBAN ' + iban);
  if (swift) casti.push('SWIFT ' + swift);
  return casti.join(', ');
}
/* identifikace na jeden řádek: „IČO: 000 00 000, DIČ: CZ…“ */
function firmaIcoDic(f) {
  const ico = firmaHodnota(f, 'ico'), dic = firmaHodnota(f, 'dic');
  return [ico ? 'IČO: ' + ico : '', dic ? 'DIČ: ' + dic : ''].filter(Boolean).join(', ');
}
/* PATIČKA NABÍDEK — DVA ŘÁDKY (17. 9. 2026, zadání J. V.):
 *
 *   ENGINEERS CZ s.r.o. V Háji 1092/15, 170 00, Praha 7, IČ: 241 27 663
 *   projekční činnost ve výstavbě, statika staveb, …
 *
 * Proti dosavadnímu znění zmizely telefon, e-mail a web — v nabídce je nese
 * podpisový blok zpracovatele, takže v patičce byly podruhé. Přibyl obor
 * činnosti jako druhý řádek.
 *
 * `IČ:` schválně, ne `IČO:`. Patička je tištěná hlavička firmy a má znít
 * tak, jak si ji firma píše; `firmaIcoDic()` s „IČO: … , DIČ: …“ zůstává
 * beze změny pro smlouvy a krycí listy, kde se čte jako údaj, ne jako
 * součást hlavičky.
 *
 * Vrací řádky oddělené `\n`. Kdo je vykresluje, ať si je rozdělí — Word
 * z toho udělá dva odstavce, obrazovka dva řádky. Spojovat je do jednoho
 * řetězce s čárkou by druhý řádek schovalo doprostřed prvního. */
/* CIZOJAZYČNÁ PATIČKA (#551, nález K37-I2, rozhodnutí J. V. 2. 11. 2026):
 * v DE/EN/FR nabídce zůstávalo česky „IČ:". `prekl` = funkce překladu
 * (P z nabídky); popisek jde přes slovník — „Company ID (IČ):",
 * „Identifikationsnummer (IČ):", „Numéro d’identification (IČ) :". Číslo,
 * název ani adresa se nepřekládají. Bez `prekl` (čeština) beze změny. */
function firmaPaticka(f, prekl) {
  const P = typeof prekl === 'function' ? prekl : (x => x);
  const ico = firmaHodnota(f, 'ico');
  const prvni = [firmaHodnota(f, 'nazev') + (firmaSidlo(f) ? ' ' + firmaSidlo(f) : ''),
    ico ? P('IČ:') + ' ' + ico : ''].filter(Boolean).join(', ');
  const druhy = firmaHodnota(f, 'oborCinnosti');
  return [prvni, druhy].filter(Boolean).join('\n');
}

/* Zástupné symboly {{…}} pro .docx šablony. prekl = funkce překladu hodnot
 * (překládá se jen země – vlastní jména a adresy se nikdy nepřekládají). */
function firmaPlaceholders(f, prekl) {
  f = f || firmaAktualni();
  const P = typeof prekl === 'function' ? prekl : (x => x);
  const out = {};
  FIRMA_POLE.forEach(p => {
    if (!p.symbol) return;
    let v = firmaHodnota(f, p.id);
    if (p.id === 'sidloZeme' || p.id === 'korZeme') v = v ? P(v) : v;
    out[p.symbol] = v;
  });
  /* KAPITOLY SE NEVYDÁVAJÍ SYROVÉ (oprava 21. 9. 2026, nezávislá revize).
   *
   * Obecná smyčka výš vzala hodnotu pole tak, jak leží — tedy i se značkou
   * `{FIRMA}` a s prázdnými řádky. Kdo do wordové šablony vložil
   * {{FIRMA_NAB_DOLOZKY_DE}}, dostal v dokumentu „…von {FIRMA} weitergegeben…".
   * Formulář v Nastavení přitom ty jazykové symboly nabízí jako ty správné.
   *
   * Prožene se to proto touž funkcí, kterou používá nabídka. Jazyk se bere
   * ze SUFFIXU symbolu, ne z jazyka dokumentu: kdo si do šablony napíše
   * `_DE`, chce němčinu bez ohledu na to, v jakém jazyce se tiskne. */
  firmaKapitolyJazykoveSymboly(f, out);

  out.FIRMA_SIDLO = firmaSidlo(f);
  out.FIRMA_KORESPONDENCNI = firmaKorespondencni(f);
  out.FIRMA_BANKA_RADEK = firmaBankaRadek(f);
  out.FIRMA_ICO_DIC = firmaIcoDic(f);
  out.FIRMA_PATICKA = firmaPaticka(f, P);   // #551: „IČ:" v jazyce dokumentu
  return out;
}
/* seznam všech symbolů, které firma poskytuje (nápověda v Nastavení + testy) */
function firmaSymboly() {
  return FIRMA_POLE.filter(p => p.symbol).map(p => p.symbol)
    .concat(['FIRMA_SIDLO', 'FIRMA_KORESPONDENCNI', 'FIRMA_BANKA_RADEK', 'FIRMA_ICO_DIC', 'FIRMA_PATICKA']);
}

/* Řádky [popisek, hodnota] pro náhledy a krycí list; prázdné se vynechají.
 * prekl = funkce překladu POPISKŮ (hodnoty zůstávají tak, jak jsou zadané). */
function firmaRadky(f, prekl) {
  f = f || firmaAktualni();
  const P = typeof prekl === 'function' ? prekl : (x => x);
  const radky = [];
  const pridej = (label, val) => { if (val) radky.push([P(label), val]); };
  pridej('Název firmy', firmaHodnota(f, 'nazev'));
  pridej('IČO', firmaHodnota(f, 'ico'));
  pridej('DIČ', firmaHodnota(f, 'dic'));
  pridej('Zápis v obchodním rejstříku', firmaHodnota(f, 'zapis'));
  pridej('Sídlo', firmaSidlo(f));
  const kor = firmaKorespondencni(f);
  if (kor && kor !== firmaSidlo(f)) pridej('Korespondenční adresa', kor);
  pridej('Bankovní spojení', firmaBankaRadek(f));
  pridej('Telefon', firmaHodnota(f, 'telefon'));
  pridej('E-mail', firmaHodnota(f, 'email'));
  pridej('Web', firmaHodnota(f, 'web'));
  /* „Vypracoval" tu byl do 19. 8. 2026 — teď ho nese přihlášený uživatel
   * (zpracovatel.js), do firemního výpisu nepatří. */
  return radky;
}

/* Kontrola vyplnění – NEBLOKUJE, vrací jen seznam chybějících povinných polí. */
function firmaKontrola(f) {
  f = f || firmaAktualni();
  const chybi = FIRMA_POLE.filter(p => p.povinne && !firmaHodnota(f, p.id));
  return { chybi: chybi.map(p => p.label), pocet: chybi.length, ok: chybi.length === 0 };
}

/* ---------- firemní údaje do online databáze (4. 8. 2026) ----------
 *
 * Obchodník složku _DB nemapuje (zadání: „Přihlásil jsem se jako nový uživatel
 * (obchodník) a přesto to po mně chce připojit databázi."), takže do jeho
 * aplikace se skutečné údaje odjinud než ze serveru nedostanou. Ceník už online
 * chodí; firemní údaje v online databázi dosud nebyly – proto obchodníkovi
 * i po zveřejnění ceníku svítila červená lišta „Firemní údaje jsou ukázkové"
 * a v hlavičce nabídky by měl vzorovou adresu. Zveřejňuje je administrátor
 * stejným gestem jako ceník.
 *
 * Kontrola je tady (čistá logika), aby ji beze změny použil prohlížeč
 * i serverová funkce – jediná pravda o tom, co se smí zveřejnit. */
function firmaLzeZverejnit(f) {
  if (!f || typeof f !== 'object')
    return { ok: false, duvod: 'Firemní údaje nejsou vyplněné.' };
  /* Klíč `ukazkove` (ukazkove.js). Čte se přímo, aby modul zůstal bez
   * závislosti a šel testovat samostatně v Node. */
  if (f.ukazkove)
    return { ok: false, duvod: 'Firemní údaje jsou pořád ukázkové ze sestavení. '
      + 'Nejdřív je přepište skutečnými (Nastavení → Firemní údaje), teprve pak se zveřejňují.' };
  const k = firmaKontrola(f);
  if (!k.ok)
    return { ok: false, duvod: 'Chybí povinné údaje: ' + k.chybi.join(', ') + '.' };
  /* TYP A DÉLKA POLÍ (23. 9. 2026, nález B68). Texty kapitol IV.–VI.
   * a doložek se do té doby ukládaly bez kontroly typu i délky. Zapisuje jen
   * administrátor a výstup je všude escapovaný, ale záznam firmy se čte při
   * každém přihlášení každého uživatele — objekt místo textu nebo megabajt
   * v jednom poli by zpomalil nebo shodil všechny. Stropy jsou velkorysé:
   * dlouhý odstavec kapitoly se vejde, omyl se zarazí. */
  const spatne = FIRMA_POLE.filter(p => {
    const v = f[p.id];
    if (v === undefined || v === null) return false;
    if (typeof v === 'boolean' || (typeof v === 'number' && isFinite(v))) return false;
    if (typeof v !== 'string') return true;
    return v.length > (p.typ === 'textarea' ? FIRMA_TEXT_MAX : FIRMA_POLE_MAX);
  });
  if (spatne.length)
    return { ok: false, duvod: 'Pole ' + spatne.map(p => '„' + p.label + '“').join(', ')
      + ' nemá platný tvar nebo je příliš dlouhé (nejvýš ' + FIRMA_POLE_MAX + ' znaků, u textů kapitol '
      + FIRMA_TEXT_MAX + ').' };
  /* PLÁN PLATEB PROJEKCE (etapa B, 30. 9. 2026) — není textové pole
   * formuláře, ale strukturovaný výchozí plán; tvar hlídá plan_plateb.js
   * (táž funkce na serveru). Chybějící plán nevadí — platí výchozí z kódu. */
  /* PLATEBNÍ PODMÍNKY OCK / PROJ (#367 fáze 2, 19. 10. 2026) — tvar a součet
   * splátek hlídá podminky.js (táž funkce na serveru). Chybějící objekt
   * nevadí — platí továrna PODMINKY_VYCHOZI. */
  const vadyPodm = firmaPodmVady(f.podminky);
  if (vadyPodm.length)
    return { ok: false, duvod: 'Platební podmínky (Nastavení → Podmínky a texty nabídky) nejsou v pořádku: '
      + vadyPodm.slice(0, 5).join('; ') + (vadyPodm.length > 5 ? ' …' : '') + '.' };
  const vadyPlanu = firmaPlanVady(f.planPlatebProj);
  if (vadyPlanu.length)
    return { ok: false, duvod: 'Plán plateb projekce (Nastavení → Podmínky a texty nabídky) nemá platný tvar: '
      + vadyPlanu.slice(0, 5).join('; ') + (vadyPlanu.length > 5 ? ' …' : '') + '.' };
  /* LHŮTY PROJ (D8, J. V. 19. 11. 2026) — tvar hlídá lhuty_proj.js (táž
   * funkce na serveru). Chybějící tabulka nevadí — platí výchozí lhůty. */
  const vadyLhut = firmaLhutyVady(f.lhutyProj);
  if (vadyLhut.length)
    return { ok: false, duvod: 'Lhůty PROJ (Nastavení → Podmínky a texty nabídky) nemají platný tvar: '
      + vadyLhut.slice(0, 5).join('; ') + (vadyLhut.length > 5 ? ' …' : '') + '.' };
  return { ok: true, duvod: '' };
}
/* lhuty_proj.js — v prohlížeči globální, v Node vedle (vzor firmaPlanModul). */
function firmaLhutyModul() {
  if (typeof lhutyProjVady === 'function') return { lhutyProjVady, lhutyProjCisty };
  return (typeof require === 'function') ? require('./lhuty_proj.js') : null;
}
function firmaLhutyVady(x) {
  const m = firmaLhutyModul();
  return m ? m.lhutyProjVady(x) : [];
}
/* plan_plateb.js je v prohlížeči globální (CORE), v Node se načte vedle —
 * vzor kontroly.js (uloZaporneVZadani). */
function firmaPlanModul() {
  if (typeof planPlatebFirmaVady === 'function')
    return { planPlatebFirmaVady, planPlatebFirmaCisty };
  return (typeof require === 'function') ? require('./plan_plateb.js') : null;
}
function firmaPlanVady(plan) {
  const m = firmaPlanModul();
  return m ? m.planPlatebFirmaVady(plan) : [];
}
const FIRMA_POLE_MAX = 2000, FIRMA_TEXT_MAX = 20000;
/* podminky.js — v prohlížeči globální, v Node vedle (vzor firmaPlanModul). */
function firmaPodmModul() {
  if (typeof PODMINKY !== 'undefined') return PODMINKY;
  return (typeof require === 'function') ? require('./podminky.js').PODMINKY : null;
}
function firmaPodmVady(p) {
  const m = firmaPodmModul();
  return m ? m.podminkyVady(p) : [];
}

/* Kopie pro zápis na server: bez značek vymyšlených dat a bez klíčů,
 * které do firemních údajů nepatří (server ukládá jen známá pole).
 *
 * POZOR NA POŘADÍ: firmaLzeZverejnit() se musí ptát PŮVODNÍCH údajů, ne téhle
 * kopie. Kopie značku `ukazkove` neopisuje, takže by na ní kontrola vždycky
 * dopadla dobře a ukázková firma by se rozeslala všem jako skutečná. */
function firmaKZverejneni(f) {
  const out = {};
  FIRMA_POLE.forEach(p => { if (f && f[p.id] !== undefined) out[p.id] = f[p.id]; });
  /* Logo jen jako datový zápis PNG/JPEG (audit 22. 8. 2026, B18) — stejné
   * pravidlo jako u podpisu: SVG umí nést skript, odkaz prozradí otevření
   * nabídky. Cokoli jiného se tiše zahodí (logo je volitelné). */
  /* SEC-M16: společná kontrola tvaru se zakázkou (obrazekDataUrlPlatny
   * v zakazka.js); Node testy načítají firma.js i samostatně — pak tatáž
   * podmínka přímo. */
  const logoOk = (typeof obrazekDataUrlPlatny === 'function')
    ? obrazekDataUrlPlatny(f && f.logo, ['png', 'jpeg'])
    : /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(String(f && f.logo));
  if (f && f.logo && logoOk)
    { out.logo = f.logo; out.logoNazev = f.logoNazev || ''; }
  /* Platební podmínky jen platné a jen čistá kopie (známé klíče, #367). */
  if (f && f.podminky && !firmaPodmVady(f.podminky).length) {
    const m = firmaPodmModul();
    const ciste = m ? m.podminkyCiste(f.podminky) : null;
    if (ciste) out.podminky = ciste;
  }
  /* Plán plateb projekce jen platný a jen čistá kopie (známé klíče). */
  if (f && f.planPlatebProj && !firmaPlanVady(f.planPlatebProj).length) {
    const m = firmaPlanModul();
    if (m) out.planPlatebProj = m.planPlatebFirmaCisty(f.planPlatebProj);
  }
  /* Lhůty PROJ (D8) jen platné a jen čistá kopie (známé klíče). */
  if (f && f.lhutyProj && !firmaLhutyVady(f.lhutyProj).length) {
    const m = firmaLhutyModul();
    const ciste = m ? m.lhutyProjCisty(f.lhutyProj) : null;
    if (ciste) out.lhutyProj = ciste;
  }
  return out;
}

/* ---------- shoda místních údajů se zveřejněnou kopií (5. 8. 2026, #142) ----
 *
 * Zadání: „Proč musím pořád zveřejňovat firemní údaje? Ty už jsem nahrál
 * a zveřejnil."
 *
 * Server si zveřejněnou kopii drží spolehlivě – v tom chyba nebyla. Chyběla
 * věta. Administrátor otevřel Nastavení → Firma a viděl tam pokaždé plné modré
 * tlačítko „Zveřejnit firemní údaje online", tedy přesně to gesto, které už
 * jednou udělal. Nic mu neřeklo, že nahoře leží táž firma. Poznámka
 * „· právě platí v aplikaci" mu nepomůže: ta se rozsvítí jen tomu, komu se
 * online kopie do aplikace opravdu nasadila – a administrátorovi s připojenou
 * složkou _DB má přednost složka, takže se nerozsvítí nikdy.
 *
 * Tahle funkce odpovídá na otázku „je nahoře totéž, co mám tady?". Srovnává se
 * přes firmaKZverejneni(), protože právě tu kopii server ukládá; srovnávat celý
 * NAST.firma by hlásilo rozdíl kvůli klíčům, které nahoru nikdy neputují.
 *
 * Se značkou `ukazkove` tohle nemá co dělat – na tu se ptá firmaLzeZverejnit()
 * a panel se jí ptá dřív. */
function firmaSrovnatelna(f, p) {
  const v = f ? f[p.id] : undefined;
  /* Zaškrtávátko je ano/ne, ne text: `true`, `1` i `'ano'` znamenají totéž
   * a rozdíl dělat nesmí. */
  if (p.typ === 'check') return v ? '1' : '';
  /* Prázdno se dá zapsat třemi způsoby (chybí klíč, prázdný řetězec, mezera).
   * Pro člověka je to pořád „nevyplněno". */
  return String(v === undefined || v === null ? '' : v).trim();
}

function firmaShodaSOnline(mistni, online) {
  if (!online || typeof online !== 'object')
    return { maOnline: false, shodne: false, rozdily: [] };
  const a = firmaKZverejneni(mistni || {});
  const b = firmaKZverejneni(online);
  const rozdily = FIRMA_POLE
    .filter(p => firmaSrovnatelna(a, p) !== firmaSrovnatelna(b, p))
    .map(p => p.label);
  /* Logo není v FIRMA_POLE (není to textové pole formuláře), ale do dokumentů
   * jde a zveřejňuje se s sebou – vyměněné logo je změna jako každá jiná. */
  if (String((a.logo || '')).trim() !== String((b.logo || '')).trim()) rozdily.push('Logo');
  if (JSON.stringify(a.planPlatebProj || null) !== JSON.stringify(b.planPlatebProj || null))
    rozdily.push('Plán plateb projekce');
  if (JSON.stringify(a.podminky || null) !== JSON.stringify(b.podminky || null))
    rozdily.push('Platební podmínky');
  if (JSON.stringify(a.lhutyProj || null) !== JSON.stringify(b.lhutyProj || null))
    rozdily.push('Lhůty PROJ');
  return { maOnline: true, shodne: rozdily.length === 0, rozdily };
}

/* „ZAPSAT VÝCHOZÍ HODNOTY" ZVEŘEJNÍ JEN PODMÍNKY (K4-N7, dávka O9 21. 10. 2026).
 * Tlačítko na záložce Smlouvy / Šablony slibuje platební podmínky, ale do O9
 * odeslalo celou místní Firmu — s ní i nezveřejněné úpravy jiných polí
 * (např. z místně importované konfigurace). Teď: liší-li se místní Firma od
 * online kopie i jinde než v podmínkách, zveřejní se ONLINE kopie s novými
 * podmínkami a ostatní rozdíly zůstanou jen místně (`ostatni`). Bez online
 * kopie vrací null — pak jde o první zveřejnění celé Firmy (jako dosud). */
function firmaJenPodminky(mistni, online) {
  if (!online || typeof online !== 'object' || !mistni || typeof mistni !== 'object') return null;
  const ostatni = firmaShodaSOnline(mistni, online).rozdily.filter(r => r !== 'Platební podmínky');
  if (!ostatni.length) return { udaje: mistni, ostatni };
  const udaje = JSON.parse(JSON.stringify(online));
  if (mistni.podminky === undefined) delete udaje.podminky;
  else udaje.podminky = JSON.parse(JSON.stringify(mistni.podminky));
  return { udaje, ostatni };
}

if (typeof module !== 'undefined')
  module.exports = { FIRMA_KAPITOLY, FIRMA_KAP_JAZYK, firmaKapitola, firmaKapitolyPrazdne,
    firmaKapitolyJazykoveSymboly, firmaKapitolySnimek, firmaKapitolyZeSnimku,
    FIRMA_KAP_VYCHOZI_KLICE, firmaDoplnVychoziTexty, firmaDoplnVychoziText, FIRMA_KAP_TERMIN, firmaTerminZaloha,
    FIRMA_POLE, FIRMA_SEKCE, DEFAULT_FIRMA, firmaDefault, firmaAktualni,
    firmaPole, firmaHodnota, firmaAdresaRadek, firmaSidlo, firmaKorespondencni, firmaBankaRadek,
    firmaIcoDic, firmaPaticka, firmaPlaceholders, firmaSymboly, firmaRadky, firmaKontrola,
    firmaLzeZverejnit, firmaKZverejneni, firmaShodaSOnline, firmaJenPodminky };
