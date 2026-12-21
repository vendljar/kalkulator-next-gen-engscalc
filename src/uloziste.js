/* ============================================================
 * ÚLOŽIŠTĚ ZAKÁZEK VE SLOŽCE – model (mezikrok před online databází)
 *
 * Dnes se zakázka ukládá ručně: stáhne se JSON a uživatel si ho někam
 * odloží. Tenhle modul je první polovina náhrady – čistý model složkové
 * databáze, kde jedna zakázka = jeden soubor a vedle nich leží malý
 * rejstřík (_rejstrik.json) se stručnými údaji o všech zakázkách.
 *
 * Proč rejstřík: měření na skutečném Disku Google ukázalo 270–390 ms na
 * jeden soubor. Tabulka zakázek, která by kvůli výpisu otevřela pět set
 * souborů, by se načítala minuty. Rejstřík má pro pět set zakázek 57 kB
 * a přečte se za milisekundu.
 *
 * Do rejstříku se ZÁMĚRNĚ neukládají žádné částky. Cena je výsledek
 * výpočtu nad aktuálním ceníkem; opsaná do rejstříku by se rozešla s
 * kalkulací v okamžiku, kdy se ceník přepočítá, a nikdo by nepoznal,
 * které z těch dvou čísel platí.
 *
 * Tenhle soubor je čistý model: žádné DOM, žádné souborové API, žádné
 * globální stavy aplikace. Práci se skutečnou složkou (výběr složky,
 * zápis, oprávnění) dělá ui/uloziste_ui.js, protože File System Access
 * API existuje jen v prohlížeči a v Node se testovat nedá.
 * ============================================================ */

const ULO_PRIPONA = '.json';
const ULO_REJSTRIK_SOUBOR = '_rejstrik.json';
const ULO_SCHEMA = 1;

/* ---------- drobné pomůcky ------------------------------------------- */

/* Normalizace pro hledání. Sdílí se se seznamem variant (seznam.js), aby
 * „Novák" a „novak" znamenaly totéž; v Node testech bez seznam.js se
 * použije shodná záložní implementace. */
function uloNorm(s) {
  if (typeof seznamNorm === 'function') return seznamNorm(s);
  return String(s == null ? '' : s)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/ß/g, 'ss').trim();
}

function uloSlova(dotaz) {
  if (typeof seznamSlova === 'function') return seznamSlova(dotaz);
  return uloNorm(dotaz).split(/\s+/).filter(Boolean);
}

/* Číslo zakázky je „vyplněné" jen tehdy, když k předloze někdo doplnil
 * pořadové číslo – jinak by všechny nové zakázky mířily na jeden soubor. */
function uloCisloVyplneno(cislo) {
  if (typeof hlavickaVyplneno === 'function') return hlavickaVyplneno(cislo);
  const s = String(cislo == null ? '' : cislo).trim();
  const predloha = (typeof ZAK_CISLO_PREDLOHA === 'string') ? ZAK_CISLO_PREDLOHA.trim() : '';
  return s !== '' && s !== predloha;
}

/* Jméno souboru musí projít Windows, Diskem Google i URL, takže se drží
 * jen písmen bez diakritiky, číslic, tečky, pomlčky a podtržítka.
 * Tečka zůstává schválně: číslo klonované varianty má tvar …-0500.1. */
function uloKlicSouboru(text) {
  const k = String(text == null ? '' : text)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-.]+/, '');
  /* Koncové „-" a „." ořezat SMYČKOU, ne výrazem /[-.]+$/ (SEC-M3, #542):
   * ten na textu „A-.-.-.…x" zkouší shodu od každé pozice znovu — kvadratický
   * čas, 100 000 znaků čísla nabídky drželo funkci serveru 5 s. */
  let konec = k.length;
  while (konec > 0 && (k[konec - 1] === '-' || k[konec - 1] === '.')) konec--;
  return k.slice(0, konec);
}

/* Zakázka bez čísla se ukládat musí (rozdělaná práce je taky práce), ale
 * nesmí přebít cizí soubor – proto do jména jde datum a id první varianty,
 * které je v rámci aplikace jedinečné. Po doplnění čísla se zakázka uloží
 * pod správným jménem a starý soubor se nabídne ke smazání.
 *
 * Od 4. 8. 2026 se sahá i po čísle nabídky PROJ: zakázka vedená jen jako
 * projekce (hlavička OCK zůstala prázdná) by jinak skončila jako
 * „bez-cisla-…" a v rejstříku by ji nikdo nenašel. Hlavičky zůstávají dvě
 * nezávislé sady – tohle je jen pořadí, ve kterém se hledá jméno souboru. */
function uloJmenoSouboru(zak) {
  const p = (zak && zak.projHlavicka) || {};
  let zaklad = uloCisloVyplneno(zak && zak.cislo) ? uloKlicSouboru(zak.cislo)
    : (uloCisloVyplneno(p.cislo) ? uloKlicSouboru(p.cislo) : '');
  if (!zaklad) {
    const v = ((zak && zak.varianty) || [])[0];
    const datum = uloKlicSouboru((zak && zak.datum) || '') || 'bez-data';
    zaklad = 'bez-cisla-' + datum + (v && v.id ? '-' + uloKlicSouboru(v.id) : '');
  }
  return zaklad + ULO_PRIPONA;
}

/* Do složky přibývají i soubory, které aplikace nezaložila. Disk Google
 * při souběžné úpravě ze dvou počítačů uloží druhou verzi vedle jako
 * „… (konfliktní kopie …).json" a synchronizace umí nechat dočasné
 * soubory. Nic z toho není zakázka a rejstřík to nesmí spolknout.
 * Filtr je proto přísný: jen znaky, které sama aplikace do jména dává. */
function uloJeZakazkovySoubor(jmeno) {
  const j = String(jmeno == null ? '' : jmeno);
  if (!/\.json$/i.test(j)) return false;
  const zaklad = j.slice(0, -ULO_PRIPONA.length);
  if (!zaklad) return false;
  if (zaklad.charAt(0) === '_' || zaklad.charAt(0) === '.') return false;   // _rejstrik.json a skryté
  return /^[A-Za-z0-9._-]+$/.test(zaklad);
}

/* ---------- kdy zakázka smí do databáze ------------------------------ */

/* Zadání 4. 8. 2026: „Každá nová zakázka by se měla automaticky ukládat do
 * databáze. Pro potřeby tohoto kroku budeme vždy zakázku ukládat po vyplnění
 * hlavičky. Systém musí uživatele informovat, že je třeba hlavičku vyplnit
 * a zakázku uložit."
 *
 * Do 4. 8. rozhodovaly o samočinném ukládání dvě podmínky roztroušené v UI
 * (ONLINE_STAV.soubor / ULO_STAV.soubor). Obě znamenaly „už jsme jednou
 * uložili ručně", takže nová zakázka se sama neuložila nikdy – a uživatel
 * si toho neměl jak všimnout. Rozhodnutí proto bydlí tady, v modelu:
 * jedno místo, testovatelné bez prohlížeče, společné pro online i složku.
 *
 * Minimum je číslo nabídky a název akce. Objednatel ani adresa v seznamu
 * chybět můžou (rozdělaná poptávka je taky práce), ale bez čísla by soubor
 * neměl jméno a bez názvu akce by se v rejstříku nedal poznat. */
const ULO_HLAVICKA_POLE = [
  { klic: 'cislo', popis: 'Číslo nabídky (CN)' },
  { klic: 'nazevAkce', popis: 'Název akce' },
];

/* kde: 'ock' (výchozí) | 'proj' – hlavičky jsou dvě nezávislé sady. */
function uloHlavickaChybi(zak, kde) {
  const h = (kde === 'proj') ? ((zak && zak.projHlavicka) || {}) : (zak || {});
  return ULO_HLAVICKA_POLE.filter(p => !uloCisloVyplneno(h[p.klic])).map(p => p.popis);
}

/* Do databáze stačí jedna vyplněná hlavička: obchodník začíná jednou
 * z kalkulací a druhou třeba nikdy neotevře. */
function uloHlavickaVyplnena(zak) {
  return uloHlavickaChybi(zak, 'ock').length === 0 || uloHlavickaChybi(zak, 'proj').length === 0;
}

/* BEZ ČÍSLA NABÍDKY SE NEUKLÁDÁ (P5 / K15-N69, 25. 9. 2026).
 *
 * Jméno souboru v databázi se skládá z čísla nabídky (`uloJmenoSouboru`).
 * Zakázka bez čísla proto skončila jako „bez-cisla-<datum>-<id>.json" —
 * záznam, který v seznamu nikdo nenajde a který po doplnění čísla zůstane
 * ležet jako sirotek vedle správného souboru. Tudy vedly dvě cesty:
 * ruční uložení mimo tlačítko v liště (karta Databáze, dialog „Otevřít
 * jinou zakázku → Uložit změny") a autosave uložené zakázky, které někdo
 * číslo vymazal — ten nepsal do jejího souboru, ale založil nový.
 *
 * Stačí číslo z jedné z hlaviček (stejné pořadí jako `uloJmenoSouboru`). */
function uloMaCislo(zak) {
  return uloCisloVyplneno(zak && zak.cislo)
    || uloCisloVyplneno(((zak && zak.projHlavicka) || {}).cislo);
}

/* Čas posledního uložení jako „HH:MM". Nečitelný nebo chybějící čas vrací
 * prázdno — v liště je lepší čas neuvést než uvést vymyšlený; obchodník se
 * podle něj rozhoduje, jestli může zavřít notebook. */
function uloCasHhMm(kdy) {
  if (kdy == null || kdy === '') return '';
  const d = (kdy instanceof Date) ? kdy : new Date(kdy);
  if (isNaN(d.getTime())) return '';
  const dv = n => (n < 10 ? '0' : '') + n;
  return dv(d.getHours()) + ':' + dv(d.getMinutes());
}

/* Vstup: { zakazka, ulozeno (jméno souboru v databázi, '' = ještě nikdy),
 *          zmeneno (čeká neuložená změna), prihlasen, dostupne,
 *          kdy (čas posledního úspěšného uložení; smí chybět) }
 * Výstup: { stav, text, muzeSam, chybi, cas }
 *
 * `muzeSam` je jediné svolení k samočinnému zápisu. `blokuje` se úmyslně
 * nevrací – KONTROLY_UROVEN = 2 znamená informovat, ne zavírat cestu
 * (jediná zábrana v aplikaci je ukázkový ceník v dokumentech). */
function uloUlozeniStav(vstup) {
  const v = vstup || {};
  const zak = v.zakazka || null;
  const ulozeno = String(v.ulozeno || '');
  const chybi = uloHlavickaChybi(zak, 'ock');
  const chybiProj = uloHlavickaChybi(zak, 'proj');
  const vyplneno = chybi.length === 0 || chybiProj.length === 0;
  const nejmensi = chybi.length <= chybiProj.length ? chybi : chybiProj;
  const cas = uloCasHhMm(v.kdy);

  if (!v.dostupne)
    return { stav: 'nedostupne', muzeSam: false, chybi: nejmensi, cas,
      text: 'Zakázka není v databázi – aplikace neběží proti serveru. '
        + 'Uložte ji do souboru, ať o práci nepřijdete.' };
  if (!v.prihlasen)
    return { stav: 'neprihlasen', muzeSam: false, chybi: nejmensi, cas,
      text: 'Zakázka se do databáze neukládá – nejste přihlášeni. Přihlaste se v Nastavení → Databáze a zálohy.' };
  if (ulozeno && !v.zmeneno)
    return { stav: 'ulozeno', muzeSam: true, chybi: nejmensi, cas,
      text: 'Uloženo v databázi jako ' + ulozeno + (cas ? ' v ' + cas : '') + '.' };
  /* Uložená zakázka s vymazaným číslem (P5 / K15-N69): změny by nešly do
   * jejího souboru, ale do nového „bez-cisla-…" — proto se nečeká, že se
   * uloží samy, a řekne se, co chybí. */
  if (ulozeno && !uloMaCislo(zak))
    return { stav: 'vyplnit', muzeSam: false, chybi: ['Číslo nabídky (CN)'], cas,
      text: 'Zakázka nemá číslo nabídky, takže se změny neukládají (bez čísla by vznikl záznam, '
        + 'který v seznamu nejde najít). Vyplňte číslo v hlavičce.' };
  if (ulozeno)
    return { stav: 'ceka', muzeSam: true, chybi: nejmensi, cas,
      text: 'Změny se za chvíli uloží samy do databáze (' + ulozeno + ')'
        + (cas ? '; naposledy uloženo v ' + cas : '') + '.' };
  if (!vyplneno)
    return { stav: 'vyplnit', muzeSam: false, chybi: nejmensi, cas,
      text: 'Zakázka ještě není v databázi. Vyplňte v hlavičce: ' + nejmensi.join(', ')
        + ' – pak zakázku uložte (dál už se ukládá sama).' };
  return { stav: 'ulozit', muzeSam: true, chybi: nejmensi, cas,
    text: 'Zakázka ještě není v databázi – uložte ji. Dál se bude ukládat sama po každé změně.' };
}

/* ---------- záloha rozpracované práce v prohlížeči -------------------- */

/* Prohlížeč si po každé změně odkládá stav zakázky do svého úložiště (třetí
 * pojistka vedle databáze a souboru – viz ui/historie.js). Při startu se pak
 * ukazovala lišta „V prohlížeči je rozpracovaná kalkulace… Chcete ji obnovit?".
 *
 * Problém, který uživatel nahlásil 4. 8. 2026: ta lišta se hlásila POKAŽDÉ.
 * Stačilo, aby v úložišti něco leželo – klidně týden stará zkušební zakázka,
 * kterou si nikdo nepamatuje – a aplikace při každém spuštění chtěla
 * rozhodnout „obnovit / zahodit / teď ne". Pojistka proti ztrátě práce se tím
 * změnila v otravný rituál, který se překlikává bez čtení; a přesně takový
 * rituál pak jednou přepíše skutečnou práci.
 *
 * Ptát se má smysl jen tehdy, když je co obnovovat a člověk se k tomu ještě
 * nevyjádřil. Rozhodnutí je tady v modelu (ne v UI), aby se dalo otestovat
 * bez prohlížeče a aby platilo stejně pro OCK i PROJ.
 *
 * Vstup:  zaznam = { kdy, cislo, nazevAkce, zakazka } z úložiště prohlížeče
 *         ctx    = { ted, otevrena (JSON právě otevřené zakázky), odlozeno
 *                    (razítko zálohy, kterou už uživatel odložil) }
 * Výstup: { nabidnout, smazat, duvod }
 *
 * `smazat` je úklid, ne mazání práce: týká se jen záloh, které se stejně
 * nedají nabídnout (prázdná, bez hlavičky, starší než týden). Zálohu, o které
 * má smysl se ptát, nesmaže nikdy nic než uživatel – nebo úspěšný zápis do
 * databáze, po kterém je táž práce na serveru. */
const ULO_ZALOHA_STARI_DNI = 7;

/* Vrací stáří ve dnech, nebo null, když se čas nedá přečíst. Nečitelný čas
 * není důvod zálohu zahodit – radši se zeptáme, než abychom mazali. */
function uloZalohaStariDni(kdy, ted) {
  const t = Date.parse(kdy || '');
  if (!kdy || Number.isNaN(t)) return null;
  const ted2 = Date.parse(ted || '') || Date.now();
  return (ted2 - t) / 86400000;
}

/* Je záloha odeslaná nabídka? Čte se jen ze záznamu (JSON zakázky), bez
 * zamek.js — model zálohy musí jít použít i samostatně. Nečitelný záznam
 * se za odeslaný nepovažuje (radši se zeptat, než mazat). */
function uloZalohaOdeslana(z) {
  try {
    const zak = (z && typeof z.zakazka === 'string') ? JSON.parse(z.zakazka) : (z && z.zakazka);
    const vs = (zak && Array.isArray(zak.varianty)) ? zak.varianty : [];
    const v = vs.find(x => x && x.id === zak.aktivni) || vs[0];
    return !!(v && v.zamek && v.zamek.zamceno);
  } catch (e) { return false; }
}

function uloZalohaRozhodni(zaznam, ctx) {
  const c = ctx || {};
  const z = zaznam || null;
  if (!z || !z.zakazka)
    return { nabidnout: false, smazat: !!z, duvod: 'prázdná záloha' };

  /* #913 PRIH1 (16. 12. 2026): záloha patří účtu, pod kterým vznikla
   * (`z.ucet`). Jinému přihlášenému se nenabídne a smaže se; bez přihlášení
   * čeká (nabídne se, až se její účet přihlásí). Záloha bez značky — z doby
   * před #913 nebo z práce bez přihlášení — se řídí pravidly níž. */
  const zUcet = String(z.ucet || '').trim().toLowerCase();
  const ctxUcet = String(c.ucet || '').trim().toLowerCase();
  if (zUcet && zUcet !== ctxUcet)
    return ctxUcet ? { nabidnout: false, smazat: true, duvod: 'záloha jiného účtu' }
      : { nabidnout: false, smazat: false, duvod: 'záloha čeká na přihlášení svého účtu' };

  /* Bez čísla nabídky i bez názvu akce se v liště nedá napsat, CO se má
   * obnovit („bez názvu“) – a od zadání ze 4. 8. 2026 se každá zakázka
   * zakládá vyplněnou hlavičkou. Takový záznam je zbytek starého provozu. */
  if (!uloCisloVyplneno(z.cislo) && !uloCisloVyplneno(z.nazevAkce))
    return { nabidnout: false, smazat: true, duvod: 'záloha bez čísla i názvu akce' };

  /* ZÁLOHA ODESLANÉ NABÍDKY SE NENABÍZÍ (#404, rozhodnutí J. V. 13. 10. 2026:
   * „jen za předpokladu, že kalkulace nebyla vytištěna = odeslána zákazníkovi,
   * protože v takovém případě už není třeba jí obchodníkovi připomínat").
   * Odeslaná = otevřená (aktivní) varianta zálohy je zamčená tiskem; do ní se
   * stejně psát nedá, takže by obnova nevrátila žádnou práci. Tiše se uklidí. */
  if (uloZalohaOdeslana(z))
    return { nabidnout: false, smazat: true, duvod: 'záloha odeslané nabídky' };

  const stari = uloZalohaStariDni(z.kdy, c.ted);
  if (stari !== null && stari > ULO_ZALOHA_STARI_DNI)
    return { nabidnout: false, smazat: true,
             duvod: 'záloha je starší než ' + ULO_ZALOHA_STARI_DNI + ' dní' };

  /* Totéž, co je právě na obrazovce – obnovovat by nebylo co. */
  if (c.otevrena && c.otevrena === z.zakazka)
    return { nabidnout: false, smazat: false, duvod: 'shodná s otevřenou zakázkou' };

  /* „Teď ne" platí, dokud se záloha nezmění. Jakmile v ní přibude nová práce,
   * změní se razítko a aplikace se zeptá znovu – to už je jiná nabídka. */
  if (c.odlozeno && c.odlozeno === String(z.kdy || ''))
    return { nabidnout: false, smazat: false, duvod: 'uživatel ji už odložil' };

  return { nabidnout: true, smazat: false, duvod: 'rozpracovaná práce k obnovení' };
}

/* Zadání 19. 8. 2026: po obnovení stránky se online přihlášení a načtení
 * ceníku tiše dotknou čerstvě založené PRÁZDNÉ zakázky – autosave by tou
 * prázdnou zakázkou přepsal zálohu s rozpracovanou prací dřív, než uživatel
 * stihne v liště kliknout „Obnovit rozpracovanou kalkulaci". Pravidlo:
 * zakázka bez čísla nabídky i bez názvu akce nesmí přepsat zálohu, která
 * obsah má. Jakmile uživatel cokoli z toho vyplní, píše se normálně –
 * to už je vědomá nová práce, ne cizí start aplikace. */
function uloZalohaSmiPrepsat(stavajici, ctx) {
  const c = ctx || {};
  const novaPrazdna = !uloCisloVyplneno(c.cislo) && !uloCisloVyplneno(c.nazevAkce);
  if (!novaPrazdna) return true;
  const s = stavajici || null;
  const stavajiciMaObsah = !!(s && s.zakazka
    && (uloCisloVyplneno(s.cislo) || uloCisloVyplneno(s.nazevAkce)));
  return !stavajiciMaObsah;
}

/* ---------- razítko posledního zápisu -------------------------------- */

/* Každý zápis do složky si do zakázky poznamená čas. Podle něj se pozná,
 * že soubor mezitím přepsal někdo jiný (nebo jiné okno téhle aplikace). */
function uloRazitkoNove(kdy) {
  return String(kdy || new Date().toISOString());
}

function uloRazitko(zak) {
  const r = zak && zak.uloRazitko;
  return (typeof r === 'string') ? r : '';
}

/* Kolize = na disku leží něco jiného, než z čeho jsme vyšli.
 * Prázdné očekávané razítko znamená „tuhle zakázku jsme odsud nenačetli",
 * což je taky důvod se zeptat – pod stejným jménem může být cizí práce. */
function uloKolize(naDisku, ocekavaneRazitko) {
  if (!naDisku) return { kolize: false, naDisku: '' };
  const disk = uloRazitko(naDisku);
  const ock = (typeof ocekavaneRazitko === 'string') ? ocekavaneRazitko : '';
  return { kolize: !ock || disk !== ock, naDisku: disk };
}

/* ---------- rejstřík -------------------------------------------------- */

/* ADRESA V REJSTŘÍKU SE STROPEM DÉLKY A KONTROLOU TYPU (B121, audit
 * 2. 10. 2026). Rejstřík se čte při každém výpisu zakázek a přepisuje při
 * každém uložení; adresa stavby (P15) do něj šla jako String(cokoli) bez
 * stropu — dlouhý řetězec nebo objekt v hlavičce zakázky by nafoukl soubor,
 * který čtou všichni (třída zbytku B32). Text se ořízne na
 * ULO_REJSTRIK_ADRESA_MAX znaků, jiný typ než text (a konečné číslo) dá
 * prázdnou adresu — hledání ji pak nenajde, zakázka sama zůstane celá. */
const ULO_REJSTRIK_ADRESA_MAX = 300;
function uloRejstrikAdresa(x) {
  const s = (typeof x === 'string') ? x : ((typeof x === 'number' && isFinite(x)) ? String(x) : '');
  return s.slice(0, ULO_REJSTRIK_ADRESA_MAX);
}
/* Totéž pro ostatní textová pole rejstříku (nezávislá revize 6. 10. 2026,
 * N4: strop dostala jen adresa) — číslo, název akce, objednatel, autor,
 * jméno autora, datum, razítko úpravy. */
const uloRejstrikText = uloRejstrikAdresa;

function uloRejstrikZaznam(zak, opts) {
  opts = opts || {};
  const varianty = (zak && zak.varianty) || [];
  const zamcena = v => (typeof variantaUzamcena === 'function')
    ? variantaUzamcena(v) : !!(v && v.zamek && v.zamek.zamceno);
  let upraveno = String(opts.razitko || uloRazitko(zak) || '');
  if (!upraveno)
    varianty.forEach(v => {
      if (v && typeof v.upraveno === 'string' && v.upraveno > upraveno) upraveno = v.upraveno;
    });
  return {
    soubor: String(opts.soubor || uloJmenoSouboru(zak)),
    /* Autor (11. 8. 2026) — v rejstříku proto, aby šlo vypsat „zakázky po
     * kolegovi" bez čtení všech souborů zvlášť. Prázdno u starších zakázek
     * je v pořádku: znamená to jen „vzniklo dřív, než se autor zapisoval". */
    autor: uloRejstrikText(zak && zak.autor),
    /* Jméno obchodníka (21. 8. 2026, zadání J. V.: „přidej do seznamu zakázek
     * i jméno obchodníka"). V rejstříku, ne dohledávané z účtů: seznam se
     * musí vypsat jedním čtením a jméno je jediné, co z účtu potřebuje.
     * Prázdno u starších zakázek je v pořádku — seznam pak ukáže e-mail. */
    autorJmeno: uloRejstrikText(zak && zak.autorJmeno),
    cislo: uloCisloVyplneno(zak && zak.cislo) ? uloRejstrikText(String(zak.cislo).trim()) : '',
    nazevAkce: uloRejstrikText(zak && zak.nazevAkce),
    /* Adresa stavby (P15 / K16-N85, 25. 9. 2026): obchodník hledá zakázku
     * podle místa, ne podle čísla. Prázdný řetězec je platná hodnota
     * („zakázka adresu nemá") — záznam bez klíče je starší, viz
     * uloRejstrikBezAdresy. */
    adresa: uloRejstrikAdresa(zak && zak.adresa),
    objednatel: uloRejstrikText(zak && zak.objednatel),
    datum: uloRejstrikText(zak && zak.datum),
    /* Druh zakázky pro filtr OCK × PROJ v přehledu nabídek. Od P6 (zámek
     * strany, 13. 10. 2026) podle vedoucí strany — číslo OVP i příznak
     * „jen projekce" (bez cen, jen druh). */
    jenProj: !!(zak && ((typeof zakazkaVedouciStrana === 'function') ? zakazkaVedouciStrana(zak) === 'proj' : zak.jenProj)),
    /* Řada ceníku řídící varianty (#181, 31. 8. 2026): v přehledu se ukáže
     * štítkem, aby šly zahraniční zakázky poznat i vypsat zvlášť. Tuzemská
     * se nezapisuje — je výchozí a starší rejstříky ji nemají. */
    rada: (() => {
      const rid = (typeof ridiciVarianta === 'function') ? ridiciVarianta(zak) : (varianty[0] || null);
      const r = (typeof cenikRadaVarianty === 'function' && rid) ? cenikRadaVarianty(rid.data) : 'cr';
      return r === 'zahr' ? 'zahr' : '';
    })(),
    /* Víc šachet řídící varianty (VS-E6 #596): štítek „2 varianty / 3 ks"
     * v Přehledu cenových nabídek. Jen u zakázky s víc šachtami — u jedné
     * šachty klíč chybí a rejstřík je beze změny (zlatá sada). */
    ...uloRejstrikSachty(zak),
    /* Víc zákazníků (VZ-E6 #606): názvy, čísla nabídek a stavy zákazníků —
     * jen u zakázky s víc zákazníky, BEZ cen a kontaktů. */
    ...uloRejstrikZakaznici(zak),
    /* Vazba z webhooku nahlášená jako chybná (K40c #581): autor a administrátor
     * ji vidí v Přehledu cenových nabídek. Klíč jen u nahlášené živé vazby. */
    ...((zak && zak.pdVazbaWebhook && typeof zak.pdVazbaWebhook === 'object' && zak.pdVazbaWebhook.nahlaseno
      && zak.pdVazbaWebhook.stav !== 'zruseno') ? { pdNahlaseno: true } : {}),
    /* #857 PN1: „Pipedrive – nepřeneseno“ — počet otevřených záznamů a čas
     * čekajícího odvozeného spouštěče (píše jen server). Klíč jen u zakázky,
     * která ho má — jinak je rejstřík beze změny. */
    ...((typeof pdNeprenesRejstrik === 'function') ? pdNeprenesRejstrik(zak) : {}),
    /* NAV-C #835: odpojená prázdná kalkulace označená k odstranění (příznak píše jen server). */
    ...((zak && zak.kOdstraneni && typeof zak.kOdstraneni === 'object' && !Array.isArray(zak.kOdstraneni)) ? { kOdstraneni: true } : {}),
    variant: varianty.length,
    odeslane: varianty.filter(zamcena).length,
    upraveno,
    /* Dny zámků a prodeje pro hromadný export controllingu (#504, 22. 10.
     * 2026): server podle nich vybere jen zakázky z období a nečte celou
     * databázi. Počítá je controlling.js (ctrlRejstrikDny); bez něj (sady,
     * které ho nenačítají) klíč chybí a export použije hrubý předvýběr. */
    ...((typeof ctrlRejstrikDny === 'function') ? { ctrlDny: ctrlRejstrikDny(zak) } : {}),
  };
}

/* Víc šachet v rejstříku (VS-E6 #596, bod 8 předávky E5): { sachty:
 * { variant, celkem } } podle ŘÍDÍCÍ varianty, nebo {} (jedna šachta, sady
 * bez vice_sachet.js). Data víc šachet vzniknou jen se zapnutým vypínačem
 * (server je s vypnutým odmítne, R21) — s vypnutým je tedy rejstřík beze
 * změny; štítek v Přehledu se navíc kreslí jen se zapnutým. */
const ULO_REJSTRIK_VS_VARIANT_MAX = 10;   // = VS_VARIANT_MAX (R10)
const ULO_REJSTRIK_VS_KS_MAX = 20;        // = VS_KS_MAX
function uloRejstrikSachty(zak) {
  if (typeof rezimViceSachet !== 'function' || typeof vsPocty !== 'function') return {};
  const varianty = (zak && Array.isArray(zak.varianty)) ? zak.varianty : [];
  const rid = (typeof ridiciVarianta === 'function') ? ridiciVarianta(zak) : (varianty[0] || null);
  const ock = rid && rid.data && rid.data.ock;
  if (!ock || !rezimViceSachet(ock)) return {};
  const p = vsPocty(ock);
  return { sachty: { variant: p.variant, celkem: p.celkem } };
}
/* Tvar klíče `sachty` v rejstříku: celá čísla v mezích R10 a víc šachet
 * (víc variant nebo víc kusů). Cokoli jiného → undefined (klíč zmizí). */
function uloRejstrikSachtyTvar(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return undefined;
  const v = x.variant, c = x.celkem;
  if (!Number.isInteger(v) || !Number.isInteger(c)) return undefined;
  if (v < 1 || v > ULO_REJSTRIK_VS_VARIANT_MAX || c < v || c > v * ULO_REJSTRIK_VS_KS_MAX) return undefined;
  if (v === 1 && c === 1) return undefined;
  return { variant: v, celkem: c };
}
/* Text štítku: „1 varianta / 3 ks", „2 varianty / 3 ks", „5 variant / 7 ks". */
function uloRejstrikSachtyText(z) {
  const s = uloRejstrikSachtyTvar(z && z.sachty);
  if (!s) return '';
  const slovo = s.variant === 1 ? 'varianta' : (s.variant <= 4 ? 'varianty' : 'variant');
  return s.variant + ' ' + slovo + ' / ' + s.celkem + ' ks';
}

/* Víc zákazníků v rejstříku (VZ-E6 #606, návrh § 6): { zakaznici:
 * [{ nazev, cislo, stav }] } — řídící první, pak další v pořadí karty — nebo {}
 * (jeden zákazník, sady bez vice_zakazniku.js). `objednatel` záznamu zůstává
 * řídící zákazník. Rejstřík čtou všichni přihlášení: nese jen NÁZEV, číslo
 * nabídky s písmenem a stav (rozpracovaná / odeslaná / prodáno) — žádné ceny,
 * IČO, sídla ani kontakty (test_vz_unik.js). Data víc zákazníků vzniknou jen se
 * zapnutým vypínačem (server je s vypnutým odmítne), s vypnutým je rejstřík
 * beze změny; štítek v Přehledu se kreslí jen se zapnutým. */
const ULO_REJSTRIK_VZ_MAX = 10;           // = 1 řídící + VZ_DALSI_MAX (9 dalších)
const ULO_REJSTRIK_VZ_STAVY = ['rozpracovana', 'odeslana', 'prodano'];
function uloRejstrikZakaznici(zak) {
  if (typeof vzRezim !== 'function' || typeof vzZakaznici !== 'function' || !vzRezim(zak)) return {};
  const prodano = (typeof vzProdanoKomu === 'function') ? vzProdanoKomu(zak) : '';
  const varianty = Array.isArray(zak.varianty) ? zak.varianty : [];
  const out = vzZakaznici(zak).slice(0, ULO_REJSTRIK_VZ_MAX).map(z => {
    const v = varianty.find(x => x && String(x.id) === z.varianta) || null;
    const platna = (typeof vzPlatna === 'function') ? vzPlatna(zak, z.id) : null;
    const zaklad = v && typeof variantaCislo === 'function' ? variantaCislo(zak, v) : String(zak.cislo || '');
    const cislo = (platna && platna.cislo) ? platna.cislo
      : ((typeof vzCisloSPismenem === 'function') ? vzCisloSPismenem(zaklad, z.pismeno) : zaklad);
    const stav = (prodano && prodano === z.id) ? 'prodano' : (platna ? 'odeslana' : 'rozpracovana');
    return { nazev: uloRejstrikText(z.hlavicka.objednatel),
      cislo: uloCisloVyplneno(cislo) ? uloRejstrikText(String(cislo).trim()) : '', stav };
  });
  return out.length > 1 ? { zakaznici: out } : {};
}
/* Tvar klíče `zakaznici` v rejstříku: 2–10 položek { nazev, cislo, stav },
 * texty se stropem délky, stav ze seznamu; jiné klíče (ceny, IČO…) se
 * zahodí. Cokoli jiného → undefined (klíč zmizí). */
function uloRejstrikZakazniciTvar(x) {
  if (!Array.isArray(x) || x.length < 2 || x.length > ULO_REJSTRIK_VZ_MAX) return undefined;
  if (!x.every(z => z && typeof z === 'object' && !Array.isArray(z) && typeof z.nazev === 'string')) return undefined;
  return x.map(z => ({ nazev: uloRejstrikText(z.nazev), cislo: uloRejstrikText(z.cislo),
    stav: ULO_REJSTRIK_VZ_STAVY.includes(z.stav) ? z.stav : 'rozpracovana' }));
}
/* Text štítku: „2 zákazníci", „4 zákazníci", „5 zákazníků". */
function uloRejstrikZakazniciText(z) {
  const s = uloRejstrikZakazniciTvar(z && z.zakaznici);
  if (!s) return '';
  return s.length + (s.length <= 4 ? ' zákazníci' : ' zákazníků');
}

/* Tvar `ctrlDny` v rejstříku (#504): { zamky: [{ den, rada }], prodej: { den, rada } | null }
 * nebo { cist: true } = „z rejstříku nerozhodnu, zakázku přečti". Cokoli
 * jiného (starší záznam, poškozený tvar) → undefined, tedy hrubý předvýběr. */
const ULO_REJSTRIK_DNY_MAX = 50;
function uloRejstrikCtrlDny(x) {
  if (!x || typeof x !== 'object') return undefined;
  if (x.cist === true) return { cist: true };
  if (!Array.isArray(x.zamky) || x.zamky.length > ULO_REJSTRIK_DNY_MAX) return undefined;
  const den = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  const rada = r => r === 'zahr' ? 'zahr' : 'cr';
  if (!x.zamky.every(z => z && den(z.den))) return undefined;
  if (x.prodej != null && !(x.prodej && den(x.prodej.den))) return undefined;
  return { zamky: x.zamky.map(z => ({ den: z.den, rada: rada(z.rada) })),
    prodej: x.prodej ? { den: x.prodej.den, rada: rada(x.prodej.rada) } : null };
}

/* #857 PN1: značka „Pipedrive – nepřeneseno“ v rejstříku { otevrene, kandidat? }. */
function uloRejstrikPnTvar(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return undefined;
  const otevrene = (typeof x.otevrene === 'number' && isFinite(x.otevrene)) ? Math.max(0, Math.min(20, Math.floor(x.otevrene))) : 0;
  const t = typeof x.kandidat === 'string' ? Date.parse(x.kandidat) : NaN;
  if (!otevrene && !Number.isFinite(t)) return undefined;
  return Object.assign({ otevrene }, Number.isFinite(t) ? { kandidat: new Date(t).toISOString() } : {});
}

/* Rejstřík je soubor na sdíleném disku – může být poškozený, prázdný,
 * ručně upravený nebo v tvaru z jiné verze. Nikde jinde se proto nesmí
 * předpokládat, že má správný tvar; všechno prochází tudy. */
function uloRejstrikNormalizuj(x) {
  let pole = x;
  if (pole && !Array.isArray(pole) && Array.isArray(pole.zakazky)) pole = pole.zakazky;
  if (!Array.isArray(pole)) return [];
  const cislo = (h) => (typeof h === 'number' && isFinite(h)) ? Math.max(0, Math.floor(h)) : 0;
  return pole
    .filter(z => z && typeof z === 'object' && typeof z.soubor === 'string' && z.soubor)
    .map(z => ({
      soubor: z.soubor,
      autor: uloRejstrikText(z.autor),
      autorJmeno: uloRejstrikText(z.autorJmeno),
      cislo: uloRejstrikText(z.cislo),
      nazevAkce: uloRejstrikText(z.nazevAkce),
      /* Adresa jen tam, kde záznam klíč nese: chybějící klíč znamená starší
       * záznam, kterému ji server teprve doplní (P15). */
      ...(typeof z.adresa === 'string' ? { adresa: uloRejstrikAdresa(z.adresa) } : {}),
      objednatel: uloRejstrikText(z.objednatel),
      datum: uloRejstrikText(z.datum),
      jenProj: !!z.jenProj,
      rada: z.rada === 'zahr' ? 'zahr' : '',      // #181: řada ceníku, prázdno = tuzemsko
      /* VS-E6 #596: počty šachet řídící varianty jen v platném tvaru. */
      ...(uloRejstrikSachtyTvar(z.sachty) ? { sachty: uloRejstrikSachtyTvar(z.sachty) } : {}),
      /* VZ-E6 #606: zákazníci zakázky jen v platném tvaru (bez cen). */
      ...(uloRejstrikZakazniciTvar(z.zakaznici) ? { zakaznici: uloRejstrikZakazniciTvar(z.zakaznici) } : {}),
      ...(z.pdNahlaseno === true ? { pdNahlaseno: true } : {}),   // K40c #581
      ...(z.kOdstraneni === true ? { kOdstraneni: true } : {}),   // NAV-C #835
      ...(uloRejstrikPnTvar(z.pn) ? { pn: uloRejstrikPnTvar(z.pn) } : {}),   // #857 PN1
      variant: cislo(z.variant),
      odeslane: cislo(z.odeslane),
      upraveno: uloRejstrikText(z.upraveno),
      /* #504: dny zámků a prodeje jen v platném tvaru — jinak klíč chybí. */
      ...(uloRejstrikCtrlDny(z.ctrlDny) ? { ctrlDny: uloRejstrikCtrlDny(z.ctrlDny) } : {}),
    }));
}

/* Druh zakázky pro vyhledávání v přehledu nabídek (21. 8. 2026).
 * Pořadí je záměrné: příznak „jen projekce" je pravda ze zakázky, číslo je
 * jen vodítko pro starší záznamy, které příznak v rejstříku ještě nemají
 * (projekční nabídky nesou v čísle OVP, konstrukční OPR). Když nesedí ani
 * jedno, je to zakázka s ocelovou konstrukcí — tak jich je většina. */
function uloDruhZakazky(z) {
  if (z && z.jenProj) return 'PROJ';
  if (/ovp/i.test(String((z && z.cislo) || ''))) return 'PROJ';
  return 'OCK';
}

/* Jméno obchodníka do seznamu: jméno, jinak e-mail, jinak pomlčka. */
function uloObchodnik(z) {
  const j = String((z && z.autorJmeno) || '').trim();
  if (j) return j;
  const e = String((z && z.autor) || '').trim();
  return e || '—';
}

function uloRejstrikSloucit(rejstrik, zaznam) {
  const pole = uloRejstrikNormalizuj(rejstrik);
  const norm = uloRejstrikNormalizuj([zaznam])[0];
  if (!norm) return pole;
  const i = pole.findIndex(z => z.soubor === norm.soubor);
  if (i >= 0) pole[i] = norm; else pole.push(norm);
  return pole;
}

function uloRejstrikOdeber(rejstrik, soubor) {
  return uloRejstrikNormalizuj(rejstrik).filter(z => z.soubor !== String(soubor));
}

/* STARŠÍ ZÁZNAMY BEZ ADRESY STAVBY (P15 / K16-N85, 25. 9. 2026).
 * Rejstřík vznikal postupně při ukládání, takže zakázky uložené před touhle
 * změnou adresu v rejstříku nemají — a hledání by je podle adresy nenašlo.
 * Server je proto doplňuje po dávkách při každém uložení (jedno čtení na
 * zakázku, najednou nejvýš `max`). Vrací jména souborů, jejichž záznam klíč
 * `adresa` vůbec nenese; prázdná adresa je hotová hodnota, ne „chybí". */
const ULO_ADRESY_DAVKA = 25;
function uloRejstrikBezAdresy(rejstrik, max) {
  const lim = (typeof max === 'number' && max >= 0) ? max : ULO_ADRESY_DAVKA;
  return uloRejstrikNormalizuj(rejstrik).filter(z => !('adresa' in z)).slice(0, lim).map(z => z.soubor);
}

/* STARŠÍ ZÁZNAMY BEZ DNŮ ZÁMKŮ (#504, 22. 10. 2026) — stejný dopočet jako
 * u adres: server je doplňuje po dávkách při ukládání (ULO_ADRESY_DAVKA
 * najednou). Do té doby je hromadný export vybírá hrubým předvýběrem. */
function uloRejstrikBezDnu(rejstrik, max) {
  const lim = (typeof max === 'number' && max >= 0) ? max : ULO_ADRESY_DAVKA;
  return uloRejstrikNormalizuj(rejstrik).filter(z => !z.ctrlDny).slice(0, lim).map(z => z.soubor);
}

/* Nejnovější nahoře – po otevření složky chce člověk nejčastěji to,
 * na čem dělal naposledy. */
function uloRejstrikSerad(rejstrik) {
  return uloRejstrikNormalizuj(rejstrik).sort((a, b) => {
    const ka = a.upraveno || a.datum, kb = b.upraveno || b.datum;
    if (ka !== kb) return ka < kb ? 1 : -1;
    return uloNorm(a.cislo) < uloNorm(b.cislo) ? 1 : -1;
  });
}

function uloHledej(rejstrik, dotaz) {
  const pole = uloRejstrikNormalizuj(rejstrik);
  const slova = uloSlova(dotaz);
  if (!slova.length) return pole;
  return pole.filter(z => {
    /* Hledá se i ve jménu obchodníka (21. 8. 2026) — v seznamu je jeho
     * sloupec, takže se podle něj lidé přirozeně ptají. */
    /* …a v adrese stavby (P15 / K16-N85, 25. 9. 2026). */
    /* …a v názvech a číslech dalších zákazníků (VZ-E6 #606). */
    const vz = Array.isArray(z.zakaznici) ? z.zakaznici.map(x => x.nazev + ' ' + x.cislo) : [];
    const text = uloNorm([z.cislo, z.nazevAkce, z.adresa, z.objednatel, z.datum, z.soubor,
      z.autorJmeno, z.autor].concat(vz).join(' '));
    return slova.every(s => text.includes(s));
  });
}

/* ---------- pojistka na uzamčené varianty (#34) ----------------------- */

/* Vytištěná nabídka je odeslaná a nesmí se změnit. Automatické ukládání
 * do složky je ale zápis bez zeptání, takže potřebuje pojistku: než se
 * soubor přepíše, porovná se to, co v něm je, s tím, co se chystá ven.
 * Uzamčená varianta, která by přišla o zámek, zmizela nebo se jí změnil
 * otisk odeslaných částek, zápis zastaví a rozsvítí varování (Ad2 –
 * nikde se nic tvrdě neblokuje, ale tenhle zápis se neprovede sám). */
const ULO_PROBLEMY = {
  chybi:    'uzamčená varianta v ukládané zakázce chybí',
  odemcena: 'varianta byla uzamčená, teď zamčená není',
  zmenena:  'zámek uzamčené varianty se liší (jiné datum, číslo nebo částky)',
};

function uloZamekKlic(v) {
  const z = v && v.zamek;
  if (!z || !z.zamceno) return '';
  /* ZMRAZENÝ VÝSLEDEK PATŘÍ DO OTISKU ZÁMKU (nález B53, audit 22. 9. 2026).
   *
   * Od 15. 9. 2026 si zámek vedle souhrnného `otisk` ukládá CELÝ výsledek
   * výpočtu (`zamek.vysledek`) a všechny dokumenty i přehledy berou čísla
   * odtud — `vypocetZ()` a `vypocetProjZ()` vracejí zmrazená data, pokud
   * existují. Do klíče se ale `vysledek` nepočítal.
   *
   * Dvě varianty lišící se POUZE ve `vysledek` tedy měly shodný klíč,
   * `uloKontrolaZamku()` vrátila ok a serverová pojistka v zakazky.mjs
   * porovnávala jen `data` — ta jsou shodná. Kdo si stáhl vlastní zakázku
   * z GET /api/zakazky, přepsal v JSONu `varianty[i].zamek.vysledek.ock`
   * a poslal ji zpět, změnil částky UŽ ODESLANÉ nabídky. Tisk téže
   * „neměnné" nabídky, krycí list i přehled pak ukazovaly jiné peníze, než
   * jaké dostal zákazník — a bez jediné stopy, protože `tisky[]` ani
   * `odemceni[]` nepřibyly.
   *
   * Změřeno před opravou: cena v zámku 912 000 → 1, klíč SHODNÝ,
   * `uloKontrolaZamku` ok, `data` shodná.
   *
   * DO KLÍČE JDE CELÝ VÝSLEDEK, NE JEHO OTISK. První verze téhle opravy
   * vkládala krátký otisk (FNV-1a, 32 bitů), aby se nepracovalo s 25 kB
   * na variantu. Jenže FNV není kryptografická funkce a její kód je
   * v každé vydané stránce: kdo chce částky přepsat, dopočítá si k nim
   * výplň se shodným otiskem. U bezpečnostní kontroly je to málo. Přesné
   * porovnání žádnou takovou skulinu nemá a je to totéž, čím se o řádek
   * vedle porovnávají `data` uzamčené varianty (zakazky.mjs).
   *
   * Cena za to je snesitelná: klíč se skládá jen při ULOŽENÍ (server
   * zakazky.mjs a obnova.mjs, v prohlížeči uloziste_ui.js), ne při
   * vykreslování, a celá zakázka se u téhož uložení stejně serializuje.
   *
   * Starší zámky bez `vysledek` to nerozbije — klíč se skládá čerstvě pro
   * obě strany porovnání, takže `null` proti `null` sedí. */
  /* `cisloPapir` (#320): značka, že `cislo` je číslo z papíru. V klíči je,
   * aby ji klient nemohl sundat a tím serveru přepnout hlídání čísla
   * odeslané nabídky na mírnější (u starých zámků jen základ, B56). */
  return JSON.stringify({ kdy: z.kdy || '', typ: z.typ || '', cislo: z.cislo || '',
                          otisk: z.otisk || null, cisloPapir: !!z.cisloPapir,
                          vysledek: z.vysledek || null,
                          /* Snímek odeslané nabídky (Z1) — z něj tiskne dotisk CN. */
                          snimek: z.snimek || null });
}

/* RAZÍTKA EXISTUJÍCÍHO ZÁMKU DRŽÍ SERVER (23. 9. 2026, nález B62).
 *
 * Klíč zámku (uloZamekKlic) hlídá čísla a data. Pole MIMO klíč — kdo
 * nabídku odeslal, popis dokumentu, šablona, historie tisků `tisky[]`
 * a starší záznamy o odemčení `odemceni[]` — ale mohl u uloženého zámku
 * přepsat kterýkoli přihlášený: zakázky nemají vlastníka a server
 * porovnával jen `data`. Razítko „kdo odeslal" tak nebylo nezměnitelné.
 *
 * Teď: u varianty, která už na serveru byla zamčená a zamčená zůstává,
 * se `kdo`, `popis` a `sablona` vezmou z uložené verze a z `tisky[]`
 * i `odemceni[]` platí uložený ZAČÁTEK — přidávat se smí, přepsat ani ubrat
 * ne. Neodmítá se: poctivý klient tahle pole nemění, takže oprava potká jen
 * podvržený požadavek, a ten dostane zpátky pravdu. Vrací počet oprav. */
function uloZamekRazitkaDrz(naDisku, kUlozeni) {
  let oprav = 0;
  const nove = (kUlozeni && kUlozeni.varianty) || [];
  const stejne = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
  const zacatek = (stare, nove) => {
    const s = Array.isArray(stare) ? stare : [];
    const n = Array.isArray(nove) ? nove : [];
    const out = s.map(x => JSON.parse(JSON.stringify(x))).concat(n.slice(s.length));
    return { out, zmena: !stejne(out, n) };
  };
  ((naDisku && naDisku.varianty) || []).forEach(sv => {
    const nv = nove.find(v => v && v.id === sv.id);
    if (!nv) return;
    if (Array.isArray(sv.odemceni) && sv.odemceni.length) {
      const r = zacatek(sv.odemceni, nv.odemceni);
      if (r.zmena) { nv.odemceni = r.out; oprav++; }
    }
    const sz = sv.zamek, nz = nv.zamek;
    if (!(sz && sz.zamceno && nz && nz.zamceno)) return;
    /* `slovnik` (revize #401): razítko slovníku, kterým nabídka odešla — drží ho server jako kdo/popis/šablonu.
     * `hlavicka` (K7-S2, #508): zámek byl řídící — klient ho nesundá (doplnit ho umí server, zamekZakHlavickaOznac).
     * `prijato` (K40-S1, #580): čas, kdy server zámek poprvé přijal — dolní mez data prodeje (prodDatumMez);
     * mimo klíč zámku (uloZamekKlic), takže starší klient, který ho nezná, ukládá bez 409. */
    /* `zpracovatel` (#665): blok „Vypracoval" odeslané nabídky — píše ho server při prvním přijetí zámku.
     * `strana` (B231): příznaky strany zakázky v okamžiku zámku — doklad, píše jen server. */
    /* `datumNabidky` (DT #745): den na papíře odeslané nabídky — po prvním přijetí ho klient nepřepíše ani nedopíše. */
    ['kdo', 'popis', 'sablona', 'slovnik', 'hlavicka', 'prijato', 'zpracovatel', 'strana', 'datumNabidky'].forEach(k => {
      if (!stejne(sz[k], nz[k])) {
        if (sz[k] === undefined) delete nz[k]; else nz[k] = JSON.parse(JSON.stringify(sz[k]));
        oprav++;
      }
    });
    /* `jazyk`, `mena` (PDE #830): jazyk a měna odeslané nabídky — doklad pro zápis do Pipedrive, po přijetí je klient nezmění. */
    ['jazyk', 'mena'].forEach(k => {
      if (!stejne(sz[k], nz[k])) {
        if (sz[k] === undefined) delete nz[k]; else nz[k] = sz[k];
        oprav++;
      }
    });
    if (Array.isArray(sz.tisky) && sz.tisky.length) {
      const r = zacatek(sz.tisky, nz.tisky);
      if (r.zmena) { nz.tisky = r.out; oprav++; }
    }
  });
  return oprav;
}

function uloPocetOdemceni(v) {
  return (v && Array.isArray(v.odemceni)) ? v.odemceni.length : 0;
}

function uloKontrolaZamku(naDisku, kUlozeni) {
  const problemy = [];
  const nove = (kUlozeni && kUlozeni.varianty) || [];
  ((naDisku && naDisku.varianty) || []).forEach(sv => {
    const klicDisk = uloZamekKlic(sv);
    if (!klicDisk) return;                       // nezamčená varianta se přepsat smí
    const cislo = (typeof variantaCislo === 'function')
      ? variantaCislo(naDisku, sv) : String((naDisku && naDisku.cislo) || '');
    const nv = nove.find(v => v && v.id === sv.id);
    if (!nv) { problemy.push({ id: sv.id, cislo, duvod: 'chybi' }); return; }
    const klicNovy = uloZamekKlic(nv);
    if (!klicNovy) {
      // Řádné odemčení správcem se zapisuje do odemceni[] – to není ztráta
      // zámku, ale doložený krok, a přepsat soubor se v tom případě smí.
      if (uloPocetOdemceni(nv) > uloPocetOdemceni(sv)) return;
      problemy.push({ id: sv.id, cislo, duvod: 'odemcena' }); return;
    }
    if (klicNovy !== klicDisk) problemy.push({ id: sv.id, cislo, duvod: 'zmenena' });
  });
  return { ok: problemy.length === 0, problemy };
}

function uloProblemPopis(p) {
  const t = ULO_PROBLEMY[p && p.duvod] || 'neznámý rozdíl';
  return (p && p.cislo) ? t + ' (' + p.cislo + ')' : t;
}

/* ---------- kdo odemkl (bezpečnostní audit 22. 8. 2026, nález B3) --------
 *
 * uloKontrolaZamku přijímá zmizení zámku, když v nové variantě přibyl záznam
 * v `odemceni[]` — to je správně, řádné odemčení správcem je doložený krok.
 * Jenže KDO ten krok udělal, hlídal do 22. 8. jen prohlížeč (odemkniVariantu
 * s `jeAdmin`). Upravený klient obchodníka poslal `zamek: null` + jeden
 * záznam navíc a server to vzal. Tahle funkce vrátí varianty, u kterých
 * se počet odemčení zvedl; server pak u nich vyžaduje roli administrátora
 * a razítko `kdo`/`kdy` doplní sám z relace, ne z toho, co přišlo. */
function uloOdemceniPribylo(naDisku, kUlozeni) {
  const nove = (kUlozeni && kUlozeni.varianty) || [];
  const stare = (naDisku && naDisku.varianty) || [];
  return nove.filter(nv => {
    if (!nv) return false;
    const sv = stare.find(v => v && v.id === nv.id);
    return uloPocetOdemceni(nv) > uloPocetOdemceni(sv);
  });
}

/* ---------- tvar identifikátorů (bezpečnostní audit 22. 8. 2026, B1) ------
 *
 * Identifikátory variant, poznámek a příloh vyrábí aplikace (v<čas><pořadí>,
 * pz…, pr…) a jsou to jediné hodnoty ze zakázky, které se v obrazovce
 * vkládají přímo do `onclick="…('${id}')"`. Server je do 22. 8. přebíral,
 * jak přišly — upravený klient tak mohl do id schovat skript, který by se
 * spustil tomu, kdo zakázku otevře (administrátor: klik na „nastavit jako
 * řídící"). Obrazovka od té doby escapuje, a server navíc nebezpečný tvar
 * odmítne: písmena, číslice, tečka, podtržítko, pomlčka, nejvýš 80 znaků.
 * Starší uložené zakázky mají id právě v tomhle tvaru, nic se nemigruje. */
const ULO_ID_TVAR = /^[A-Za-z0-9._-]{1,80}$/;
function uloIdBezpecne(id) { return ULO_ID_TVAR.test(String(id == null ? '' : id)); }

/* Trvalé položky ceníku (bezpečnostní audit 9. 9. 2026, nález B26).
 *
 * `kid` katalogové položky (OCK: k…, PROJ: pk…) cestuje UVNITŘ uložené
 * zakázky — ceník PROJ i vlastní položky OCK jsou součástí varianty — a
 * administrátor ho v obrazovce Ceník vkládá do onclick tlačítka ✕. Do 9. 9.
 * ho server nekontroloval vůbec: obchodník mohl do zakázky uložit položku
 * s `kid` „x');fetch(…)//", administrátor by na ni klikl a skript by běžel
 * pod jeho relací; „Zveřejnit ceník" by ho pak propsal všem. Kontroluje se
 * proto na všech místech, kde kid v zakázce leží (vlastní položky obou
 * částí, položky sekcí projekce, seznamy odebraných). Prázdný kid je
 * v pořádku — ruční položka bez vazby na katalog ho nemá. */
function uloKidSeznam(mapa, kde, out) {
  if (!mapa || typeof mapa !== 'object') return;
  Object.keys(mapa).forEach(sek => {
    const arr = mapa[sek];
    if (!Array.isArray(arr)) return;
    arr.forEach(p => {
      if (p && p.kid != null && p.kid !== '' && !uloIdBezpecne(p.kid)) out.push({ kde: kde + ' (kid)', id: p.kid });
    });
  });
}
/* Ploché pole položek s `kid` (nález B51, 14. 9. 2026).
 *
 * `uloKidSeznam` čeká MAPU sekce → pole, protože tak jsou uložené trvalé
 * položky kalkulace. Vlastní příplatky ale žádné sekce nemají — je to jedno
 * ploché pole. Vlastní funkce je poctivější než ohýbat tu první: kdyby
 * `uloKidSeznam` brala obojí, prošla by jí i mapa, kterou někdo omylem
 * uložil jako pole, a nikdo by se to nedozvěděl. */
function uloKidPole(arr, kde, out) {
  (Array.isArray(arr) ? arr : []).forEach(p => {
    if (p && p.kid != null && p.kid !== '' && !uloIdBezpecne(p.kid)) out.push({ kde: kde + ' (kid)', id: p.kid });
  });
}
function uloKidOdebrane(arr, kde, out) {
  (Array.isArray(arr) ? arr : []).forEach(kid => {
    if (kid != null && kid !== '' && !uloIdBezpecne(kid)) out.push({ kde: kde + ' (odebraný kid)', id: kid });
  });
}
function uloKidProblemyVarianty(v, out) {
  const d = v && v.data;
  if (!d || typeof d !== 'object') return;
  const ockZ = d.ock && d.ock.zadani;
  if (ockZ && typeof ockZ === 'object') {
    uloKidSeznam(ockZ.vlastniPolozky, 'trvalá položka OCK', out);
    uloKidOdebrane(ockZ.katalogOdebrane, 'trvalá položka OCK', out);
    /* VLASTNÍ PŘÍPLATKY NESOU `kid` TAKY (nález B51, 14. 9. 2026).
     *
     * Kontrola kryla `vlastniPolozky` (trvalé položky kalkulace), ale
     * `priplatkyVlastni` — vlastní příplatkové řádky, které se tlačítkem 📌
     * ukládají natrvalo do ceníku — ne. Klíč odtamtud přitom putuje do
     * katalogu a do zveřejněného ceníku, takže nepovolený tvar by prošel
     * až tam, kde ho čte celá firma. */
    uloKidPole(ockZ.priplatkyVlastni, 'vlastní příplatek OCK', out);
  }
  const proj = d.proj;
  if (proj && typeof proj === 'object') {
    if (proj.cenik && typeof proj.cenik === 'object') uloKidSeznam(proj.cenik.vlastniPolozky, 'trvalá položka PROJ', out);
    if (proj.zadani && typeof proj.zadani === 'object') {
      uloKidOdebrane(proj.zadani.katalogOdebrane, 'trvalá položka PROJ', out);
      (Array.isArray(proj.zadani.sekce) ? proj.zadani.sekce : []).forEach(s => {
        /* DÉLKA NÁZVU SEKCE PROJ (nález B45, 14. 9. 2026).
         *
         * Escapování v `dvKrok()` je hlavní obrana, tohle je druhá vrstva:
         * název sekce jde z dat varianty rovnou do nadpisu Detailu výpočtu
         * a do dokumentů. Omezuje se JEN délka, ne znaky — obchodník si
         * sekci smí pojmenovat česky a s interpunkcí. Dvě stě znaků je
         * nadpis, víc už je pokus něco propašovat. */
        if (s && typeof s.nazev === 'string' && s.nazev.length > 200)
          out.push({ kde: 'název sekce PROJ', id: s.nazev.slice(0, 40) + '…', duvod: 'delka' });
        (s && Array.isArray(s.polozky) ? s.polozky : []).forEach(p => {
          if (p && p.kid != null && p.kid !== '' && !uloIdBezpecne(p.kid)) out.push({ kde: 'položka sekce PROJ (kid)', id: p.kid });
        });
      });
    }
  }
}
/* Totéž pro to, co jde do platného ceníku programu (/api/program a obnova
 * části `program`): katalog OCK (`polozky.<sekce>[].kid`) a ceník PROJ
 * (`vlastniPolozky.<sekce>[].kid`). Zveřejněný ceník se propíše do každé
 * nové nabídky — tudy by se podvržený kid dostal ke všem. */
function uloKidProblemyProgramu(cenikProj, katalog) {
  const out = [];
  if (cenikProj && typeof cenikProj === 'object') uloKidSeznam(cenikProj.vlastniPolozky, 'ceník PROJ', out);
  if (katalog && typeof katalog === 'object') uloKidSeznam(katalog.polozky, 'katalog OCK', out);
  return out;
}

/* Duplicitní id (bezpečnostní audit 9. 9. 2026, nález B29). Kontroly zámku
 * párují varianty přes `varianty.find(v => v.id === sv.id)` — první shoda.
 * Kopie uzamčené varianty se stejným id, jinými daty a cizím `zamek.kdo`
 * do 9. 9. prošla: rejstřík pak hlásil dvě odeslané a každé další uložení
 * končilo 409, protože se k uzamčené variantě „ztratil" pár. Jedinečnost
 * se hlídá u variant, poznámek i příloh; server odmítá 400. */
function uloDuplicity(arr, kde, out) {
  const videno = new Set();
  (Array.isArray(arr) ? arr : []).forEach(x => {
    if (!x || x.id == null) return;
    const id = String(x.id);
    if (videno.has(id)) out.push({ kde, id, duvod: 'duplicita' });
    videno.add(id);
  });
}
/* OBSAH PŘÍLOHY SMÍ BÝT JEN data: ADRESA (nález B82 hloubkového testu
 * 24. 9. 2026). Tlačítko „Stáhnout" dává `p.data` do odkazu a klikne na
 * něj — zakázka s `javascript:…` v příloze tak spustila skript tomu, kdo
 * přílohu stahoval. Přílohy vznikaly jen přes FileReader.readAsDataURL,
 * takže skutečná příloha vždy začíná `data:`. Prázdný obsah se toleruje
 * (starší záznamy bez dat), stažení ho stejně odmítne. */
function uloPrilohaDataBezpecna(data) {
  if (data == null || data === '') return true;
  return typeof data === 'string' && /^data:[\w.+-]*\/?[\w.+-]*(;[\w.+-]+=[^;,]*)*(;base64)?,/i.test(data);
}
function uloIdProblemy(zak) {
  const out = [];
  if (!zak) return out;
  (Array.isArray(zak.varianty) ? zak.varianty : []).forEach(v => {
    if (v && !uloIdBezpecne(v.id)) out.push({ kde: 'varianta', id: v.id });
    uloKidProblemyVarianty(v, out);
  });
  (Array.isArray(zak.poznamky) ? zak.poznamky : []).forEach(p => {
    if (p && !uloIdBezpecne(p.id)) out.push({ kde: 'poznámka', id: p.id });
  });
  (Array.isArray(zak.prilohy) ? zak.prilohy : []).forEach(p => {
    if (p && !uloIdBezpecne(p.id)) out.push({ kde: 'příloha', id: p.id });
    if (p && !uloPrilohaDataBezpecna(p.data)) out.push({ kde: 'příloha', id: p.id, duvod: 'priloha' });
  });
  if (zak.aktivni != null && zak.aktivni !== '' && !uloIdBezpecne(zak.aktivni))
    out.push({ kde: 'aktivní varianta', id: zak.aktivni });
  uloDuplicity(zak.varianty, 'varianta', out);
  uloDuplicity(zak.poznamky, 'poznámka', out);
  uloDuplicity(zak.prilohy, 'příloha', out);
  return out;
}
/* TYPY POLÍ ZAKÁZKY HLÍDÁ SERVER (#340, návrh P1 hloubkového testu
 * 24. 9. 2026). Server do té doby kontroloval jen id, kid, velikost a zámky;
 * čísla a volby zadání i ceníku mohly nést libovolný JSON. Na několika
 * místech se taková hodnota kreslí do HTML (B69, B70) — escapování v UI je
 * první vrstva, tohle je druhá, která kryje celou třídu i u zakázek, které
 * už v databázi leží.
 *
 * Vzorem je výchozí zadání a ceník (DEFAULT_ZADANI, DEFAULT_ZADANI_PROJ,
 * DEFAULT_CENIK, DEFAULT_CENIK_PROJ): kde vzor nese ČÍSLO, smí přijít číslo,
 * prázdno ('' — „prázdno není nula"), null nebo text, který je číslem
 * („12", „3,5"); kde nese PRAVDU/NEPRAVDU, smí přijít boolean, 0/1 nebo
 * prázdno. Volby s pevným výčtem (typ šachty, portál, zasklení, režim
 * opláštění, typ pásu, lakování) musí být z výčtu; dimenze profilu má tvar
 * „80x80". Nic se nepřevádí — hodnota, která nesedí, zakázku zastaví
 * a hláška řekne kde (převod by mlčky měnil data a Model 1 musí zůstat 1:1).
 *
 * Klíče, které vzor nezná, se nekontrolují (ruční přepisy, starší pole).
 * Varianta zamčená už v uložené verzi se přeskakuje: odeslaná nabídka je
 * doklad, její data server nemění ani neposuzuje (hlídá je B53) — a starší
 * zámek může nést tvar dat z doby před změnou vzoru. */
const ULO_CISLO_TEXT = /^\s*-?\d+(?:[.,]\d+)?\s*$/;
const ULO_TOKEN = /^[A-Za-z0-9_.-]{0,80}$/;
const ULO_DIMENZE = /^\d{1,4}(?:[x×]\d{1,4}){1,2}$/;
const ULO_VYCTY = {
  'ock.zadani.typSachty': ['exteriérová', 'interiérová'],
  'ock.zadani.typPortalu': ['zapuštěný', 'předsazený'],
  'ock.zadani.zaskleni': ['na terče', 'mezi příčníky'],
  'ock.zadani.oplasteni.rezim': ['standard', 'poStenach'],
  'cenik.lak.rezim': ['tomas', 'lakovna'],
};
/* Pole, která vzor vede jako '' nebo null, ale jsou to čísla. Šířka bočního
 * světlíku (#381) se kreslí do `value` pole v zadání — text místo čísla
 * se proto nepřijme ani tady. */
const ULO_CISLA_NAVIC = ['ock.zadani.mustekHloubkaMm', 'ock.zadani.mustekSirkaMm',
                         'ock.zadani.zamecnikAtypKc', 'ock.zadani.svetlikyBokyKs',
                         'ock.zadani.svetlikyBokySirkaMm'];
/* Volby výplně nad dveřmi a na bocích dveří (N58, #375). Ve vzoru (DEFAULT_ZADANI)
 * schválně nejsou — chybějící volba znamená starší zakázku, kterou jádro čte
 * po staru —, proto se hlídají zvlášť, jen když v zadání jsou. Seznam je
 * NAD_DVERMI_VOLBY z engine.js (shodu hlídá test_svetliky_boky.js). */
const ULO_VYPLN_DVERI = ['bez', 'sklo', 'plech', 'material', 'stavba'];
/* Zaškrtnutí statiky opláštění (#667): jen true / false; chybí = výchozí stav. */
/* Příznak nové kalkulace (ER #757, #758, #761): jen 2; chybí = stará kalkulace. */
const ULO_VYCTY_MIMO_VZOR = { nadDvermi: ULO_VYPLN_DVERI, bokyDveri: ULO_VYPLN_DVERI, statikaOpl: [true, false],
  kalkVerze: [2] };
/* ZRUŠENÁ VOLBA „ZAJISTÍ STAVBA" (#560, rozhodnutí J. V. 4. 11. 2026: „stavba"
 * = „bez"). Ve výčtu výš zůstává, protože ji nesou STARÁ data — odeslaná
 * nabídka i rozpracovaná varianta, kterou ještě nikdo neotevřel novou verzí.
 * NOVĚ vzniknout nesmí: rozpracovaná varianta ji smí nést jen tehdy, když ji
 * v tomtéž poli měla už uložená verze téže varianty (nová varianta, nová
 * zakázka nebo změna volby na „stavba" → 400 s vlastní větou). Zamčené
 * varianty uložené verze uloTypyProblemy přeskakuje celé (doklad). */
const ULO_VYPLN_ZRUSENE = ['stavba'];
function uloVyplnDveriZrusena(z, sz, k) {
  const x = z && z[k];
  if (ULO_VYPLN_ZRUSENE.indexOf(x) < 0) return false;
  const bylo = sz && typeof sz === 'object' ? sz[k] : undefined;
  /* Starší tvar boků (počet stran + `bokyVypln`) převádí na `bokyDveri`
   * import zakázky — uložená verze ho může nést ještě po staru. */
  const byloBoky = k === 'bokyDveri' && sz && typeof sz === 'object' && sz.bokyDveri === undefined
    && (+sz.svetlikyBoky || 0) > 0 ? sz.bokyVypln : undefined;
  return bylo !== x && byloBoky !== x;
}
function uloCisloSedi(h) {
  return h === null || h === undefined || h === ''
    || (typeof h === 'number' && isFinite(h))
    || (typeof h === 'string' && ULO_CISLO_TEXT.test(h));
}
/* ČÍSLO TAK, JAK HO ČTE JÁDRO (B135 / B145, audit 12. 10. 2026).
 *
 * `uloCisloSedi` pouští i text s desetinnou čárkou („3,5"). Jádro ale ceník
 * a přepisy čte přes `+x` (engine.js `+c.klic || 0`) a pro ně je „100,0"
 * NaN → 0. B112 přitom text převáděl na číslo (100,0 = 100), takže ceník
 * varianty s 25 klíči „…,0" prošel kontrolou jako beze změny a cena OCK
 * klesla o 87 % — nový zámek s razítkem „shoda". Ve VSTUPECH JÁDRA
 * (ceník varianty, přepisy, vlastní položky, procenta a počty zadání, která
 * jádro násobí) proto smí přijít jen to, co `+x` přečte stejně jako člověk:
 * číslo, prázdno, nebo text s desetinnou TEČKOU. Prohlížeč tam text nikdy
 * nepíše (pole type=number ukládá `+this.value`), text s čárkou mohl přijít
 * jen ručním požadavkem nebo importem — a i tak jádro počítalo s nulou. */
const ULO_CISLO_TEXT_JADRO = /^\s*-?\d+(?:\.\d+)?\s*$/;
function uloCisloJadro(h) {
  return h === null || h === undefined || h === ''
    || (typeof h === 'number' && isFinite(h))
    || (typeof h === 'string' && ULO_CISLO_TEXT_JADRO.test(h));
}
function uloPravdaSedi(h) {
  return h === null || h === undefined || h === '' || typeof h === 'boolean' || h === 0 || h === 1;
}
function uloTypyStrom(vzor, h, cesta, out, jadro) {
  if (h === null || h === undefined) return;
  const sedi = jadro ? uloCisloJadro : uloCisloSedi;
  if (typeof h !== 'object' || Array.isArray(h)) { out.push({ kde: cesta, duvod: 'typ' }); return; }
  Object.keys(vzor).forEach(k => {
    const v = vzor[k], x = h[k], c = cesta + '.' + k;
    if (ULO_VYCTY[c]) {
      if (x !== undefined && x !== null && x !== '' && ULO_VYCTY[c].indexOf(x) < 0) out.push({ kde: c, duvod: 'typ' });
    } else if (ULO_CISLA_NAVIC.indexOf(c) >= 0 || typeof v === 'number') {
      if (!sedi(x)) out.push({ kde: c, duvod: 'typ' });
    } else if (typeof v === 'boolean') {
      if (!uloPravdaSedi(x)) out.push({ kde: c, duvod: 'typ' });
    } else if (Array.isArray(v)) {
      if (x !== undefined && x !== null && !Array.isArray(x)) out.push({ kde: c, duvod: 'typ' });
    } else if (v && typeof v === 'object') {
      uloTypyStrom(v, x, c, out, jadro);
    }
  });
}
/* Části, které vzor nepopíše (null nebo pole ve vzoru), mají vlastní pravidla. */
function uloTypyOplasteni(opl, cesta, out) {
  const steny = opl && opl.steny;
  if (steny === null || steny === undefined) return;
  if (typeof steny !== 'object' || Array.isArray(steny)) { out.push({ kde: cesta, duvod: 'typ' }); return; }
  const typy = (typeof OPLASTENI_TYPY !== 'undefined') ? OPLASTENI_TYPY.map(t => t.id) : null;
  Object.keys(steny).forEach(k => {
    const st = steny[k], c = cesta + '.' + k;
    if (st === null || st === undefined) return;
    if (typeof st !== 'object' || Array.isArray(st)) { out.push({ kde: c, duvod: 'typ' }); return; }
    if (!uloCisloSedi(st.odM)) out.push({ kde: c + '.odM', duvod: 'typ' });
    if (st.pasy === null || st.pasy === undefined) return;
    if (!Array.isArray(st.pasy)) { out.push({ kde: c + '.pasy', duvod: 'typ' }); return; }
    st.pasy.forEach((p, i) => {
      const cp = c + '.pasy[' + i + ']';
      if (!p || typeof p !== 'object') { out.push({ kde: cp, duvod: 'typ' }); return; }
      if (typy ? typy.indexOf(p.typ) < 0 : !ULO_TOKEN.test(String(p.typ || ''))) out.push({ kde: cp + '.typ', duvod: 'typ' });
      if (!uloCisloSedi(p.doM)) out.push({ kde: cp + '.doM', duvod: 'typ' });
    });
  });
}
/* ŠACHTA BEZ OPLÁŠTĚNÍ (BO #837, Fable Z2/Z3). Příznak `oplasteni.bez` jen
 * true / false / chybí; úschova stěn (`stenyPred`) má tvar živých stěn
 * (uloTypyOplasteni) a jen klíče A–D; úschova světlíků (`svetlikyPred`) jen
 * klíče světlíků s hodnotami jako v zadání. NESOULAD příznaku se stěnami
 * nebo světlíky se NEHLÁSÍ — starší karta prohlížeče ho může uložit a nový
 * kód ho při otevření srovná (oplasteniBezSrovnej). Hlídá se u šachty 1
 * i u šachet 2+ (ock.dalsi[i].zadani). Úschovu nečte výpočet ani dokument. */
const ULO_OPL_BEZ_STENY = ['A', 'B', 'C', 'D'];
const ULO_OPL_BEZ_SVETLIKY = {
  nadDvermi: 'vypln', bokyDveri: 'vypln', bokyVypln: 'boky', svetlikNadDvermi: 'pravda',
  svetlikyBoky: 'cislo', svetlikyBokyKs: 'cislo', svetlikyBokySirkaMm: 'cislo' };
function uloTypyOplBez(opl, cesta, out) {
  if (!opl || typeof opl !== 'object' || Array.isArray(opl)) return;
  const x = opl.bez;
  if (x !== undefined && x !== null && x !== true && x !== false) out.push({ kde: cesta + '.bez', duvod: 'typ' });
  const sp = opl.stenyPred;
  if (sp !== undefined && sp !== null) {
    if (typeof sp !== 'object' || Array.isArray(sp) || Object.keys(sp).some(k => ULO_OPL_BEZ_STENY.indexOf(k) < 0))
      out.push({ kde: cesta + '.stenyPred', duvod: 'typ' });
    else uloTypyOplasteni({ steny: sp }, cesta + '.stenyPred', out);
  }
  const sv = opl.svetlikyPred;
  if (sv === undefined || sv === null) return;
  if (typeof sv !== 'object' || Array.isArray(sv)) { out.push({ kde: cesta + '.svetlikyPred', duvod: 'typ' }); return; }
  Object.keys(sv).forEach(k => {
    const druh = ULO_OPL_BEZ_SVETLIKY[k], h = sv[k], c = cesta + '.svetlikyPred.' + (ULO_TOKEN.test(k) ? k : '?');
    const prazdne = h === undefined || h === null || h === '';
    const sedi = druh === 'vypln' ? (prazdne || ULO_VYPLN_DVERI.indexOf(h) >= 0)
      : druh === 'boky' ? (prazdne || ['sklo', 'plech', 'material', 'stavba'].indexOf(h) >= 0)
      : druh === 'pravda' ? uloPravdaSedi(h)
      : druh === 'cislo' ? uloCisloJadro(h) : false;
    if (!sedi) out.push({ kde: c, duvod: 'typ' });
  });
}
function uloTypyProfily(profily, cesta, out) {
  if (!profily || typeof profily !== 'object') return;
  Object.keys(profily).forEach(k => {
    const p = profily[k];
    if (p && typeof p === 'object' && p.dim !== undefined && p.dim !== null && p.dim !== ''
        && !ULO_DIMENZE.test(String(p.dim))) out.push({ kde: cesta + '.' + k + '.dim', duvod: 'typ' });
  });
}
const ULO_PROJ_CISLA = ['hodiny', 'rezerva', 'sazbaKc', 'cena', 'naklad', 'sazbaPrepis', 'cenaPrepis'];
function uloTypyProj(zadani, cesta, out) {
  const sekce = zadani && zadani.sekce;
  if (sekce === null || sekce === undefined) return;
  if (!Array.isArray(sekce)) { out.push({ kde: cesta + '.sekce', duvod: 'typ' }); return; }
  const klice = new Set();
  sekce.forEach((s, i) => {
    const cs = cesta + '.sekce[' + i + ']';
    if (!s || typeof s !== 'object') { out.push({ kde: cs, duvod: 'typ' }); return; }
    /* Duplicitní klíč sekce (revize 6. 10. 2026, S1): kontroly B112/B114
     * by viděly jen poslední sekce téhož klíče, jádro počítá všechny. */
    if (s.key != null && s.key !== '') {
      if (klice.has(String(s.key))) out.push({ kde: cs + '.key', duvod: 'typ' });
      klice.add(String(s.key));
    }
    if (!ULO_TOKEN.test(String(s.key || ''))) out.push({ kde: cs + '.key', duvod: 'typ' });
    if (!uloCisloSedi(s.prirazkaPct)) out.push({ kde: cs + '.prirazkaPct', duvod: 'typ' });
    if (s.doprava && typeof s.doprava === 'object')
      ['km', 'pausal'].forEach(k => { if (!uloCisloSedi(s.doprava[k])) out.push({ kde: cs + '.doprava.' + k, duvod: 'typ' }); });
    if (s.polozky === null || s.polozky === undefined) return;
    if (!Array.isArray(s.polozky)) { out.push({ kde: cs + '.polozky', duvod: 'typ' }); return; }
    s.polozky.forEach((p, j) => {
      const cp = cs + '.polozky[' + j + ']';
      if (!p || typeof p !== 'object') { out.push({ kde: cp, duvod: 'typ' }); return; }
      ULO_PROJ_CISLA.forEach(k => { if (!uloCisloSedi(p[k])) out.push({ kde: cp + '.' + k, duvod: 'typ' }); });
      ['typ', 'sazba', 'fixKey'].forEach(k => {
        if (p[k] !== undefined && p[k] !== null && !ULO_TOKEN.test(String(p[k]))) out.push({ kde: cp + '.' + k, duvod: 'typ' });
      });
      if (!uloPravdaSedi(p.vyrazeno)) out.push({ kde: cp + '.vyrazeno', duvod: 'typ' });
    });
  });
}
/* HODNOTY KRYCÍHO LISTU (B152, audit 15. 10. 2026): ruční hodnota pole
 * (`kryci.hodnoty`, `kryciProj.hodnoty`) je text z formuláře — u starších
 * dat i číslo nebo pravda. Objekt nebo pole se nedá převést na text:
 * `esc()` při vykreslení krycího listu i data pro Word pak vyhodí výjimku.
 * Hodnota beze změny proti uložené verzi se neposuzuje (starší data). */
function uloKryciHodnotaSedi(x) {
  return typeof x === 'string' || typeof x === 'boolean' || (typeof x === 'number' && isFinite(x));
}
function uloTypyKryci(d, sd) {
  const out = [];
  ['kryci', 'kryciProj'].forEach(list => {
    const l = d && d[list];
    if (l === undefined || l === null) return;
    const h = (typeof l === 'object' && !Array.isArray(l)) ? l.hodnoty : undefined;
    if (h === undefined || h === null) return;
    if (typeof h !== 'object' || Array.isArray(h)) { out.push(list + '.hodnoty'); return; }
    const sh = (sd && sd[list] && typeof sd[list].hodnoty === 'object' && sd[list].hodnoty) || {};
    Object.keys(h).forEach(k => {
      if (uloKryciHodnotaSedi(h[k])) return;
      if (Object.prototype.hasOwnProperty.call(sh, k) && JSON.stringify(sh[k]) === JSON.stringify(h[k])) return;
      out.push(list + '.hodnoty.' + k);
    });
  });
  return out;
}

/* Popis varianty do hlášky (K8-S1, #514): jen text nebo číslo — objekt
 * `{"toString":1}` v názvu shodil převod na text a s ním celé uložení (500). */
function uloVariantaPopis(v) {
  const jedn = (x) => (typeof x === 'string' || typeof x === 'number') ? x : '';
  return String(jedn(v && v.nazev) || jedn(v && v.id) || '?');
}
/* Textová pole hlavičky zakázky (K7-S11) — jen jednoduchá hodnota. */
const ULO_TYPY_HLAVICKA = ['nazevAkce', 'adresa', 'objednatel', 'adresaObjednatele', 'ico', 'dic', 'kontakt', 'datum'];
function uloTypyProblemy(zak, stara, opts) {
  /* `opts.obnova` (#560): obnova ze zálohy nese stará data — zrušená volba
   * „zajistí stavba" v nich je doklad minulosti, ne nová volba. */
  const obnova = !!(opts && opts.obnova);
  const out = [];
  if (!zak || !Array.isArray(zak.varianty)) return out;
  const g = (n) => (typeof globalThis !== 'undefined' && globalThis[n]) || null;
  const vzZad = (typeof DEFAULT_ZADANI !== 'undefined') ? DEFAULT_ZADANI : g('DEFAULT_ZADANI');
  const vzCen = (typeof DEFAULT_CENIK !== 'undefined') ? DEFAULT_CENIK : g('DEFAULT_CENIK');
  const vzCenP = (typeof DEFAULT_CENIK_PROJ !== 'undefined') ? DEFAULT_CENIK_PROJ : g('DEFAULT_CENIK_PROJ');
  const stare = (stara && Array.isArray(stara.varianty)) ? stara.varianty : [];
  /* Objekt nebo pole tam, kde je text či číslo (K7-S4, K7-S11, audit
   * 23. 10. 2026): `{"toString":1}` shodil převod na text (500), pole
   * `["zahr"]` prošlo jako „zahr". Textová pole hlavičky i razítko a řada
   * ceníku proto jen jako jednoduchá hodnota — i u zamčené varianty
   * (neplatný tvar není doklad). */
  const slozene = (x) => x !== null && typeof x === 'object';
  ULO_TYPY_HLAVICKA.forEach(k => { if (slozene(zak[k])) out.push({ kde: k, duvod: 'typ' }); });
  zak.varianty.forEach(v => {
    if (!v || !v.data || typeof v.data !== 'object') return;
    const sv = stare.find(x => x && x.id === v.id);
    const d = v.data, pred = 'varianta ' + uloVariantaPopis(v) + ': ';
    if (d.cenikRada != null && typeof d.cenikRada !== 'string') out.push({ kde: pred + 'cenikRada', duvod: 'typ' });
    const rz = d.cenikRazitko;
    if (rz != null && (typeof rz !== 'object' || Array.isArray(rz) || Object.keys(rz).some(k => slozene(rz[k]))))
      out.push({ kde: pred + 'cenikRazitko', duvod: 'typ' });
    /* Ruční hodnoty krycího listu (B152) — i u zamčené varianty, protože
     * volná pole odeslané nabídky se doplňují dál (v14.10.5). */
    uloTypyKryci(d, sv && sv.data).forEach(k => out.push({ kde: pred + k, duvod: 'typ' }));
    /* PŘÍZNAK NOVÉ KALKULACE SE NEMĚNÍ (revize ER N3, schválil J. V. 24. 11. 2026).
     * Přidat nebo ubrat `kalkVerze` u uložené varianty / šachty by tiše
     * přepnulo pravidla ceny. Běžná cesta příznak nemění nikdy (klon,
     * duplikát, šachta 2+ = kopie). Výjimky: obnova ze zálohy a první
     * uložení čerstvé kalkulace z Pipedrive (pdCerstvaPriprav ji skládá
     * znovu z nové kalkulace). Stojí PŘED přeskočením zamčené varianty
     * (dorevize ER D1): odemčení a změna příznaku v jednom uložení neprojdou.
     * Meze (nové id, nová zakázka, obnova souborem) v BEZPECNOST_MEZE.md. */
    if (sv && !obnova && !(stara && stara.pdCerstva === true) && d.ock && typeof d.ock === 'object') {
      const kv = (z) => (z && typeof z === 'object' && z.kalkVerze != null && z.kalkVerze !== '') ? z.kalkVerze : null;
      const so = (sv.data && sv.data.ock) || {};
      if (so.zadani && kv(d.ock.zadani) !== kv(so.zadani))
        out.push({ kde: pred + 'ock.zadani.kalkVerze', duvod: 'kalkVerze' });
      const stDalsi = Array.isArray(so.dalsi) ? so.dalsi : [];
      (Array.isArray(d.ock.dalsi) ? d.ock.dalsi : []).forEach((x, i) => {
        const st = x && stDalsi.find(t => t && t.id === x.id);
        if (st && kv(x.zadani) !== kv(st.zadani)) out.push({ kde: pred + 'ock.dalsi.' + i + '.zadani.kalkVerze', duvod: 'kalkVerze' });
      });
    }
    if (sv && sv.zamek && sv.zamek.zamceno) return;                // doklad — nesahat
    const vlastni = [];
    if (d.ock && typeof d.ock === 'object') {
      if (vzZad) uloTypyStrom(vzZad, d.ock.zadani, 'ock.zadani', vlastni);
      const z = d.ock.zadani;
      if (z && typeof z === 'object') {
        const sz = sv && sv.data && sv.data.ock && sv.data.ock.zadani;
        Object.keys(ULO_VYCTY_MIMO_VZOR).forEach(k => {
          const x = z[k];
          if (x !== undefined && x !== null && x !== '' && ULO_VYCTY_MIMO_VZOR[k].indexOf(x) < 0)
            vlastni.push({ kde: 'ock.zadani.' + k, duvod: 'typ' });
          else if (!obnova && uloVyplnDveriZrusena(z, sz, k))
            vlastni.push({ kde: 'ock.zadani.' + k, duvod: 'zrusenaVolba' });   // #560
        });
        uloTypyOplasteni(z.oplasteni, 'ock.zadani.oplasteni.steny', vlastni);
        uloTypyOplBez(z.oplasteni, 'ock.zadani.oplasteni', vlastni);   // BO #837
        uloTypyProfily(z.profily, 'ock.zadani.profily', vlastni);
      }
      /* Příznak nové kalkulace i u šachet 2+ (ER, revize Fable N3): jádro
       * počítá každou šachtu podle jejího zadání. */
      (Array.isArray(d.ock.dalsi) ? d.ock.dalsi : []).forEach((s, i) => {
        const x = s && s.zadani && typeof s.zadani === 'object' ? s.zadani.kalkVerze : undefined;
        if (x !== undefined && x !== null && x !== '' && ULO_VYCTY_MIMO_VZOR.kalkVerze.indexOf(x) < 0)
          vlastni.push({ kde: 'ock.dalsi.' + i + '.zadani.kalkVerze', duvod: 'typ' });
        /* BO #837 (Fable Z3): nová pole „bez opláštění" i u šachet 2+. */
        if (s && s.zadani && typeof s.zadani === 'object')
          uloTypyOplBez(s.zadani.oplasteni, 'ock.dalsi.' + i + '.zadani.oplasteni', vlastni);
      });
    }
    /* Ceník varianty je celý vstup jádra — čísla jen ve tvaru, který jádro
     * čte jako člověk (B135). */
    if (vzCen) uloTypyStrom(vzCen, d.cenik, 'cenik', vlastni, true);
    /* Značky jen zahraniční řady (revize #398, N1): objekt cesta → true. */
    const jz = d.cenik && typeof d.cenik === 'object' ? d.cenik.jenZahr : null;
    if (jz !== null && jz !== undefined
        && (typeof jz !== 'object' || Array.isArray(jz) || Object.keys(jz).some(k => jz[k] !== true || !ULO_TOKEN.test(k))))
      vlastni.push({ kde: 'cenik.jenZahr', duvod: 'typ' });
    /* Model výpočtu (revize #398): pravda/nepravda. */
    if (d.ock && typeof d.ock === 'object' && !uloPravdaSedi(d.ock.fixes)) vlastni.push({ kde: 'ock.fixes', duvod: 'typ' });
    if (d.proj && typeof d.proj === 'object') {
      uloTypyProj(d.proj.zadani, 'proj.zadani', vlastni);
      if (vzCenP) uloTypyStrom(vzCenP, d.proj.cenik, 'proj.cenik', vlastni, true);
    }
    vlastni.forEach(p => out.push({ kde: pred + p.kde, duvod: (p.duvod === 'zrusenaVolba' || p.duvod === 'kalkVerze') ? p.duvod : 'typ' }));   // #560, ER N3
  });
  return out;
}

/* SPOLEČNÝ PRŮCHOD VARIANTAMI PRO SERVEROVÉ KONTROLY ZAKÁZKY (29. 9. 2026,
 * B111 / B96 / B112 — třída „koncová cena bez schválení").
 *
 * Tři kontroly volané v zakazkaServerKontrola hned za uloTypyProblemy
 * (záporné částky, krok zaokrouhlení, ceník a přepisy proti uložené verzi)
 * potřebují totéž: projít varianty, přeskočit variantu zamčenou už
 * v uložené verzi (odeslaná nabídka je doklad — server ji neposuzuje, hlídá
 * ji B53) a nalezené cesty uvést variantou ve tvaru #340
 * („varianta X: <cesta>"). `fn(v, sv, out)` dostane variantu, její uloženou
 * podobu (nebo null) a pole, do kterého přidá { kde, duvod }. */
function uloGlobal(n) {
  return (typeof globalThis !== 'undefined' && globalThis[n] !== undefined) ? globalThis[n] : null;
}
function uloProVarianty(zak, stara, fn) {
  const out = [];
  if (!zak || !Array.isArray(zak.varianty)) return out;
  const stare = (stara && Array.isArray(stara.varianty)) ? stara.varianty : [];
  zak.varianty.forEach(v => {
    if (!v || !v.data || typeof v.data !== 'object') return;
    const sv = stare.find(x => x && x.id === v.id) || null;
    if (sv && sv.zamek && sv.zamek.zamceno) return;                // doklad — nesahat
    const vlastni = [];
    fn(v, sv, vlastni);
    const pred = 'varianta ' + uloVariantaPopis(v) + ': ';
    vlastni.forEach(p => out.push(Object.assign({}, p, { kde: pred + p.kde })));
  });
  return out;
}

/* ZÁPORNÁ ČÁSTKA, MNOŽSTVÍ NEBO HODINY (B111, 29. 9. 2026).
 *
 * Obchodník v běžném UI přidal vlastní položku s cenou −302 167 Kč a cena
 * nabídky OCK spadla o 37 % bez schválení: záporná položka sníží vykázaný
 * náklad i cenu stejným poměrem, takže marže vypadá dál zdravě (B71 ji
 * nepozná) a v dokumentu po ní nezůstane stopa. Snížení ceny patří do slevy,
 * která jde přes schvalování. Hlídá se:
 *   – cena a množství vlastních položek OCK (vlastniPolozky.<sekce>[],
 *     starší volitelneVlastni[], priplatkyVlastni[]), včetně typu;
 *   – ruční přepisy množství a ceny (mnozstviPrepis, cenyPrepis);
 *   – hodiny N56 (montáž, projekce) — N56 je do dneška drželo jen UI;
 *   – u PROJ cena, hodiny, rezerva, cenaPrepis a sazbaPrepis položek.
 * Výjimku nemá nikdo, ani administrátor (dobropis ne — výchozí návrh
 * J. V. 29. 9. 2026 jako u N56, čeká na potvrzení). Cesty přepisů se
 * uvádějí pořadím, ne názvem položky — název je text od uživatele.
 *
 * uloZaporneVZadani je čistá funkce nad zadáním; volá ji i pravidlo
 * zapornaPolozka v kontroly.js (zábrana dokumentu u už uložených zakázek). */
function uloZaporne(h) {
  if (typeof h === 'number') return h < 0;
  if (typeof h === 'string' && ULO_CISLO_TEXT.test(h)) return parseFloat(h.replace(',', '.')) < 0;
  return false;
}
/* Strop ručního přepisu množství a ceny (B127): miliarda je víc, než kdy
 * bude položka šachty stát nebo vážit. */
const ULO_PREPIS_MAX = 1e9;
const ULO_HODINY_N56 = ['montazZakladHod', 'montazAtypHod', 'projekceZakladHod', 'projekceAtypHod'];
/* sazbaKc a naklad od revize 6. 10. 2026 (V2): vlastní hodinová položka
 * se sazbou mimo ceník a zápornou sazbaKc snižovala náklad sekce. */
const ULO_PROJ_BEZ_ZAPORU = ['cena', 'hodiny', 'rezerva', 'cenaPrepis', 'sazbaPrepis', 'sazbaKc', 'naklad'];
/* PROCENTA A POČTY ZADÁNÍ OCK, KTERÉ JÁDRO NÁSOBÍ (B134, audit 12. 10. 2026).
 *
 * Záporné procentní rezervy nehlídal nikdo: `rezervaZakladPct = -0.999`
 * a nový zámek dal 200 s razítkem „shoda" a cenou OCK −99,9 % — a prošlo to
 * i v běžném UI (pole % nemělo min). Jádro rezervy násobí (engine.js
 * rezervaProfilyPct, rezervaPlechyPct, rezervaZakladPct,
 * rezervaPriplatkyPct) a stejně tak množství ostatních položek zadání
 * (oplechování ostatní kg/hod, engineering, stříšky, atypická zámečnická
 * práce a její sazba, počty světlíků a nástupišť). Nic z toho nemá smysl
 * záporné; snížení ceny patří do slevy. Seznam drží test
 * (src/test_uloziste.js): každé číselné pole DEFAULT_ZADANI musí být tady,
 * v ULO_HODINY_N56, mezi rozměry šachty (kontrolyRozmery, B137), nebo
 * v ULO_ZADANI_MIMO_JADRO. Hlídá se i tvar čísla podle jádra (B135). */
const ULO_ZADANI_BEZ_ZAPORU = ['rezervaProfilyPct', 'rezervaPlechyPct', 'rezervaZakladPct', 'rezervaPriplatkyPct',
  'oplechOstatniKg', 'oplechOstatniHod', 'engineeringKs', 'zamecnikAtypKs', 'zamecnikAtypKc', 'striskaKs',
  'nastupiste', 'nastupisteA', 'nastupisteC', 'patra', 'svetlikyBoky', 'svetlikyBokyKs', 'svetlikyBokySirkaMm', 'mustkyKs'];
/* Skupiny můstků (#560) — seznamy shodné s MUSTEK_PODLAHY / _ZABRADLI /
 * _KOTVENI a MUSTKY_SKUPIN_MAX / MUSTEK_TEXT_MAX v engine.js (uloziste.js se
 * načítá i bez jádra; shodu hlídá src/test_560_mustky_sekce.js). */
const ULO_MUSTKY_MAX = 20;
const ULO_MUSTKY_TEXT = 120;
/* RP (revize N6): ruční položka — jednotka (ks/bm/m²/kpl), dodatkový text
 * a překlad názvu / dodatku EN/DE/FR. */
const ULO_RP_JEDNOTKA_MAX = 10;
const ULO_RP_NAZEV_MAX = 500;
const ULO_RP_TEXT_MAX = 2000;
const ULO_MUSTKY_CISLA = ['ks', 'sirkaMm', 'delkaMm', 'zabradliStrany', 'sloupyKs', 'sloupVyskaM'];
const ULO_MUSTKY_VOLBY = { podlaha: ['plech', 'pororost', 'vana', 'jine'], zabradli: ['kov', 'sklo', 'bez', 'jine'],
  kotveni: ['deska', 'sloupy', 'konzola', 'jine'] };
const ULO_MUSTKY_TEXTY = ['podlahaNazev', 'zabradliNazev', 'kotveniText'];
const ULO_MUSTKY_KLICE = ULO_MUSTKY_CISLA.concat(Object.keys(ULO_MUSTKY_VOLBY), ULO_MUSTKY_TEXTY);
/* Číselná pole vzoru, která do ceny nevstupují (evidence pro standard OCK). */
const ULO_ZADANI_MIMO_JADRO = ['mustekHloubkaMm', 'mustekSirkaMm'];
/* Tolerance porovnání začátku opláštění s dnem prohlubně — táž jako
 * OPL_PROHLUBEN_TOL v engine.js (uloziste.js se načítá i bez jádra). */
const ULO_ODM_TOL = 1e-9;
function uloZaporneVZadani(z, zp) {
  const out = [];
  /* Pořadí: nejdřív typ (není to číslo vůbec), pak zápor (i „-5000,5" je
   * záporné), nakonec tvar čísla podle jádra (B135/B145: „12,5" jádro
   * čte jako NaN). */
  const hlidej = (h, kde) => {
    if (!uloCisloSedi(h)) out.push({ kde, duvod: 'typ' });
    else if (uloZaporne(h)) out.push({ kde, duvod: 'zaporne' });
    else if (!uloCisloJadro(h)) out.push({ kde, duvod: 'typ' });
  };
  /* B144 (audit 12. 10. 2026): vlastní položky OCK a PROJ se stropem jako
   * přepisy — 1e300 × 1e300 dalo v ceně Infinity / NaN. */
  const strop = (h, kde) => {
    const n = typeof h === 'number' ? h : (typeof h === 'string' && ULO_CISLO_TEXT.test(h) ? parseFloat(h.replace(',', '.')) : NaN);
    if (isFinite(n) && Math.abs(n) > ULO_PREPIS_MAX) out.push({ kde, duvod: 'typ' });
  };
  const radky = (pole, kde) => {
    if (pole === null || pole === undefined) return;
    if (!Array.isArray(pole)) { out.push({ kde, duvod: 'typ' }); return; }
    pole.forEach((p, i) => {
      const c = kde + '[' + i + ']';
      if (!p || typeof p !== 'object' || Array.isArray(p)) { out.push({ kde: c, duvod: 'typ' }); return; }
      hlidej(p.cena, c + '.cena'); strop(p.cena, c + '.cena');
      hlidej(p.mnozstvi, c + '.mnozstvi'); strop(p.mnozstvi, c + '.mnozstvi');
      /* RP #736/#740 (revize N6): jednotka, dodatkový text a překlad ruční
       * položky — typ a strop délky jako u ostatních textů zadání. */
      const text = (h, kde, max) => {
        if (h === undefined || h === null) return;
        if (typeof h !== 'string') out.push({ kde, duvod: 'typ' });
        else if (h.length > max) out.push({ kde, id: h.slice(0, 40) + '…', duvod: 'delka' });
      };
      text(p.jednotka, c + '.jednotka', ULO_RP_JEDNOTKA_MAX);
      text(p.dodatek, c + '.dodatek', ULO_RP_TEXT_MAX);
      /* NZ #869: volby ruční položky v nabídce — cena samostatně (bool) a řádek
       * specifikace (id pole technické specifikace). */
      if (p.cenaSamostatne !== undefined && p.cenaSamostatne !== null && typeof p.cenaSamostatne !== 'boolean')
        out.push({ kde: c + '.cenaSamostatne', duvod: 'typ' });
      if (p.radekTs !== undefined && p.radekTs !== null && (typeof p.radekTs !== 'string' || !/^[A-Za-z0-9]{0,40}$/.test(p.radekTs)))
        out.push({ kde: c + '.radekTs', duvod: 'typ' });
      if (p.jazyky !== undefined && p.jazyky !== null) {
        if (typeof p.jazyky !== 'object' || Array.isArray(p.jazyky)) out.push({ kde: c + '.jazyky', duvod: 'typ' });
        else Object.keys(p.jazyky).forEach(j => {
          const cj = c + '.jazyky.' + (/^(en|de|fr)$/.test(j) ? j : '?');
          const v = p.jazyky[j];
          if (!/^(en|de|fr)$/.test(j) || !v || typeof v !== 'object' || Array.isArray(v)) { out.push({ kde: cj, duvod: 'typ' }); return; }
          text(v.nazev, cj + '.nazev', ULO_RP_NAZEV_MAX);
          text(v.dodatek, cj + '.dodatek', ULO_RP_TEXT_MAX);
        });
      }
    });
  };
  if (z && typeof z === 'object') {
    const vp = z.vlastniPolozky;
    if (vp !== null && vp !== undefined) {
      if (typeof vp !== 'object' || Array.isArray(vp)) out.push({ kde: 'ock.zadani.vlastniPolozky', duvod: 'typ' });
      else Object.keys(vp).forEach(s => radky(vp[s], 'ock.zadani.vlastniPolozky.' + (ULO_TOKEN.test(s) ? s : '?')));
    }
    radky(z.volitelneVlastni, 'ock.zadani.volitelneVlastni');
    radky(z.priplatkyVlastni, 'ock.zadani.priplatkyVlastni');
    /* Přepisy: stejná kontrola čísla jako vlastní položky (B127, audit
     * 6. 10. 2026 — dřív jen záporné číslo; text s exponentem „-1e3", pole
     * nebo nečíselný text prošly roli s právem na nákladové sloupce
     * i administrátorovi a jádro z nich udělalo NaN nebo zápornou cenu)
     * a strop ULO_PREPIS_MAX (obří hodnota → nekonečno v ceně). */
    ['mnozstviPrepis', 'cenyPrepis'].forEach(k => {
      const m = z[k];
      if (m === null || m === undefined) return;
      if (typeof m !== 'object' || Array.isArray(m)) { out.push({ kde: 'ock.zadani.' + k, duvod: 'typ' }); return; }
      Object.keys(m).forEach((nazev, i) => {
        const c = 'ock.zadani.' + k + '[' + i + ']';
        hlidej(m[nazev], c);
        const n = typeof m[nazev] === 'number' ? m[nazev] : parseFloat(String(m[nazev]).replace(',', '.'));
        if (uloCisloSedi(m[nazev]) && isFinite(n) && Math.abs(n) > ULO_PREPIS_MAX) out.push({ kde: c, duvod: 'typ' });
      });
    });
    /* SKUPINY MŮSTKŮ (#560). Pole objektů (nejvýš ULO_MUSTKY_MAX), čísla
     * nezáporná se stropem, volby jen ze seznamů jádra, texty do
     * ULO_MUSTKY_TEXT znaků. Jádro neznámou volbu čte jako výchozí, ale
     * doklad (zámek, nabídka) má nést jen platná data. */
    if (z.mustky !== null && z.mustky !== undefined) {
      if (!Array.isArray(z.mustky) || z.mustky.length > ULO_MUSTKY_MAX) out.push({ kde: 'ock.zadani.mustky', duvod: 'typ' });
      else z.mustky.forEach((g, i) => {
        const c = 'ock.zadani.mustky[' + i + ']';
        if (!g || typeof g !== 'object' || Array.isArray(g)) { out.push({ kde: c, duvod: 'typ' }); return; }
        ULO_MUSTKY_CISLA.forEach(k => { hlidej(g[k], c + '.' + k); strop(g[k], c + '.' + k); });
        Object.keys(ULO_MUSTKY_VOLBY).forEach(k => {
          if (g[k] !== undefined && g[k] !== null && g[k] !== '' && ULO_MUSTKY_VOLBY[k].indexOf(g[k]) < 0) out.push({ kde: c + '.' + k, duvod: 'typ' });
        });
        ULO_MUSTKY_TEXTY.forEach(k => {
          if (g[k] !== undefined && g[k] !== null && (typeof g[k] !== 'string' || g[k].length > ULO_MUSTKY_TEXT)) out.push({ kde: c + '.' + k, duvod: 'typ' });
        });
        Object.keys(g).forEach(k => { if (ULO_MUSTKY_KLICE.indexOf(k) < 0) out.push({ kde: c + '.' + (ULO_TOKEN.test(k) ? k : '?'), duvod: 'typ' }); });
      });
    }
    ULO_HODINY_N56.forEach(k => hlidej(z[k], 'ock.zadani.' + k));
    ULO_ZADANI_BEZ_ZAPORU.forEach(k => hlidej(z[k], 'ock.zadani.' + k));
    /* Opláštění po stěnách: výšky pásů (odM, doM) — záporná výška zmenší
     * plochu (B134, revize vstupů jádra). */
    /* ZAČÁTEK OPLÁŠTĚNÍ SMÍ JÍT DO PROHLUBNĚ (K23T-N1, 14. 10. 2026).
     * Zkratka P2 „Opláštit i prohlubeň" (oplasteniProhlubenNastav v engine.js)
     * dává stěnám odM = −prohlubeň — opláštění začíná pod spodní stanicí.
     * B134 hlídal odM jako „nesmí být záporné", takže taková zakázka nešla
     * uložit ani vytisknout (kolo 23: 6 ze 118 zakázek s prosklenou
     * prohlubní). Záporné odM je chyba až pod dnem prohlubně (s tolerancí
     * jako OPL_PROHLUBEN_TOL); bez prohlubně jako dosud. Nález nese
     * `podProhlubni` a stěnu, aby hláška řekla, o co jde. */
    const hlProhlub = (typeof z.prohluben === 'number' || (typeof z.prohluben === 'string' && ULO_CISLO_TEXT.test(z.prohluben)))
      ? Math.max(0, parseFloat(String(z.prohluben).replace(',', '.')) || 0) : 0;
    const steny = z.oplasteni && typeof z.oplasteni === 'object' ? z.oplasteni.steny : null;
    if (steny && typeof steny === 'object' && !Array.isArray(steny)) Object.keys(steny).forEach(k => {
      const st = steny[k], c = 'ock.zadani.oplasteni.steny.' + (ULO_TOKEN.test(k) ? k : '?');
      if (!st || typeof st !== 'object') return;
      const odM = st.odM;
      if (uloCisloSedi(odM) && uloZaporne(odM) && hlProhlub > 0) {
        const n = typeof odM === 'number' ? odM : parseFloat(String(odM).replace(',', '.'));
        if (n < -hlProhlub - ULO_ODM_TOL)
          out.push({ kde: c + '.odM', duvod: 'zaporne', podProhlubni: true, stena: ULO_TOKEN.test(k) ? k : '?' });
        else if (!uloCisloJadro(odM)) out.push({ kde: c + '.odM', duvod: 'typ' });
      } else hlidej(odM, c + '.odM');
      /* Ruční sazba pásu „jiné" (revize #398, N3): záporná −3 000 Kč/m² na
       * čtyřech stěnách srazila cenu OCK o 43 % (zámek „shoda"). */
      if (Array.isArray(st.pasy)) st.pasy.forEach((p, i) => {
        if (!p || typeof p !== 'object') return;
        hlidej(p.doM, c + '.pasy[' + i + '].doM');
        hlidej(p.naklad, c + '.pasy[' + i + '].naklad');
      });
    });
  }
  /* Cena 1 výjezdu technika (K4-N4, O11 — rozhodnutí J. V. 21. 10. 2026):
   * jádro ji čte přes `+x` a přičítá k ceně po přirážce, takže „100,5"
   * by tiše dalo 0 (= cestu neúčtujeme). Tvar čísla, zápor i strop jako
   * u ostatních přepisů PROJ; kdo ji smí přepsat, hlídá B112. */
  if (zp && typeof zp === 'object') {
    hlidej(zp.vyjezdKcPrepis, 'proj.zadani.vyjezdKcPrepis');
    strop(zp.vyjezdKcPrepis, 'proj.zadani.vyjezdKcPrepis');
  }
  const sekce = zp && typeof zp === 'object' ? zp.sekce : null;
  if (Array.isArray(sekce)) sekce.forEach((s, i) => {
    /* Doprava sekce (revize 6. 10. 2026, V1): km a ruční příplatek nikdy záporné. */
    if (s && typeof s === 'object' && s.doprava && typeof s.doprava === 'object')
      ['km', 'pausal'].forEach(k => hlidej(s.doprava[k], 'proj.zadani.sekce[' + i + '].doprava.' + k));
    if (!s || typeof s !== 'object') return;
    /* Vlastní % sekce: jádro z něj dělá přirážku sekce (engine_proj.js
     * `prirazkaPct / 100`). Zápor se tu NEHLÍDÁ — přirážku (i zápornou)
     * smí nastavit administrátor a role s právem sloupce.naklad, ostatním
     * ji drží B112 proti uložené verzi (vědomá mez, BEZPECNOST_MEZE.md).
     * Hlídá se jen tvar čísla podle jádra (B135): „-50,0" by jádro četlo
     * jako NaN. */
    if (!uloCisloJadro(s.prirazkaPct)) out.push({ kde: 'proj.zadani.sekce[' + i + '].prirazkaPct', duvod: 'typ' });
    if (!Array.isArray(s.polozky)) return;
    s.polozky.forEach((p, j) => {
      if (!p || typeof p !== 'object') return;
      ULO_PROJ_BEZ_ZAPORU.forEach(k => {
        hlidej(p[k], 'proj.zadani.sekce[' + i + '].polozky[' + j + '].' + k);
        strop(p[k], 'proj.zadani.sekce[' + i + '].polozky[' + j + '].' + k);   // B144
      });
    });
  });
  return out;
}
/* Věta o opláštění pod dnem prohlubně (K23T-N1) pro server i kontroly. */
function uloPodProhlubniText(nal) {
  const steny = [...new Set((nal || []).map(p => p.stena))];
  return 'Opláštění ' + (steny.length > 1 ? 'stěn ' + steny.join(', ') + ' začíná' : 'stěny ' + steny[0] + ' začíná')
    + ' níž, než je dno prohlubně — začátek opláštění („od") smí jít nejvýš do hloubky prohlubně';
}
function uloZaporneProblemy(zak, stara) {
  return uloProVarianty(zak, stara, (v, sv, out) => {
    const d = v.data;
    uloZaporneVZadani(d.ock && d.ock.zadani, d.proj && d.proj.zadani).forEach(p => out.push(p));
  });
}

/* ROZMĚRY ŠACHTY NA SERVERU (B137, audit 12. 10. 2026).
 *
 * Zdvih, rozteč nebo hloubka −1 prošly uložením i novým zámkem (cena −31 až
 * −46 %, razítko „shoda"); hlídala je jen zábrana v prohlížeči. Pravidla
 * dává kontrolyRozmery z kontroly.js — tatáž funkce jako zábrana „rozmery",
 * ať se nerozejdou. Při uložení se odmítá jen NESMYSLNÉ ČÍSLO (záporné,
 * nečitelné pro jádro, zdvih nad 99 m) — nula a prázdno jsou u rozpracované
 * zakázky běžné (nová zakázka začíná s nulovými rozměry). Nulu a prázdno
 * odmítne až nový zámek (`naZamek`, volá zakazka_kontrola.mjs). */
function uloRozmeryFn() {
  const f = uloGlobal('kontrolyRozmery');
  if (typeof f === 'function') return f;
  if (typeof require === 'function') { try { return require('./kontroly.js').kontrolyRozmery; } catch (e) { /* nic */ } }
  return null;
}
function uloRozmeryVZadani(z, naZamek) {
  const f = uloRozmeryFn();
  if (!f || !z || typeof z !== 'object') return [];
  const r = f(z);
  const out = r.spatne.map(x => ({ kde: 'ock.zadani.' + x[0], duvod: 'rozmer' }));
  if (r.vysoky) out.push({ kde: 'ock.zadani.zdvih', duvod: 'rozmer' });
  /* Zdvih, šířka a hloubka pod 0,6 m (rozhodnutí J. V. 13. 10. 2026) —
   * jen nový zámek, rozpracovaná zakázka se s nimi uloží. */
  if (naZamek) r.nula.concat(r.chybi, r.male || []).forEach(x => out.push({ kde: 'ock.zadani.' + x[0], duvod: 'rozmer' }));
  return out;
}
function uloRozmeryProblemy(zak, stara) {
  return uloProVarianty(zak, stara, (v, sv, out) => {
    uloRozmeryVZadani(v.data.ock && v.data.ock.zadani, false).forEach(p => out.push(p));
  });
}

/* MODEL VÝPOČTU A VYŘAZENÉ ŘÁDKY OCK MĚNÍ JEN ADMINISTRÁTOR (revize #398,
 * 12. 10. 2026 — nálezy N2 a „Model 1" nezávislé revize).
 *
 *  – `ock.zadani.nepocitat` (řádky kalkulace OCK, které se v zakázce
 *    nepočítají) plní jen sloupec Výchozí z matice správce u NOVÉ zakázky
 *    (zobrazeniVychoziAplikuj); obchodník ho v UI nemění. Server ho nehlídal
 *    a `['MONTÁŽ NA STAVBĚ', …]` srazilo cenu OCK o 5–19 % se zámkem
 *    „shoda". Pravidlo: role mimo administrátora smí mít jen PODMNOŽINU
 *    seznamu z uložené verze téže varianty, z jiné uložené varianty (klon),
 *    nebo z matice `vychozi` uložené na serveru (nová zakázka). Méně
 *    vyřazených řádků cenu jen zvýší, proto podmnožina.
 *  – `ock.fixes` falešné = Model 1, zmrazený pro všechny kromě
 *    administrátora (#332, J. V. 24. 9. 2026) — pojistka byla jen v set()
 *    v UI. Role mimo administrátora smí Model 1 jen tam, kde ho nese
 *    uložená verze téže varianty (nebo u nové varianty jiná uložená
 *    varianta — klon). Převod Model 1 → 2 smí každý.
 * `opts`: { role, matice, importuj, pocitatKlic }. */
function uloModelProblemy(zak, stara, opts) {
  opts = opts || {};
  if (String(opts.role || '') === 'Administrátor') return [];
  let sp = stara;
  if (stara && typeof opts.importuj === 'function') {
    try { sp = opts.importuj(JSON.parse(JSON.stringify(stara))); } catch (e) { sp = stara; }
  }
  const ulozene = (sp && Array.isArray(sp.varianty)) ? sp.varianty.filter(v => v && v.data && typeof v.data === 'object') : [];
  const nep = (d) => { const z = d && d.ock && d.ock.zadani; return Array.isArray(z && z.nepocitat) ? z.nepocitat.map(String) : []; };
  const model1 = (d) => !!(d && d.ock && typeof d.ock === 'object') && !d.ock.fixes;
  const pref = String(opts.pocitatKlic || 'ock.pocitat:');
  const mv = opts.matice && opts.matice.vychozi && typeof opts.matice.vychozi === 'object' ? opts.matice.vychozi : {};
  const zMatice = Object.keys(mv).filter(k => k.indexOf(pref) === 0 && mv[k] === false).map(k => k.slice(pref.length));
  return uloProVarianty(zak, stara, (v, sv, out) => {
    const d = v.data;
    const svm = ulozene.find(x => x.id === v.id) || null;
    const jine = ulozene.filter(x => x !== svm);
    const z = d.ock && d.ock.zadani;
    if (z && z.nepocitat !== undefined && z.nepocitat !== null && !Array.isArray(z.nepocitat))
      out.push({ kde: 'ock.zadani.nepocitat', duvod: 'typ' });
    const ted = nep(d);
    if (ted.length) {
      const reference = (svm ? [nep(svm.data)] : []).concat(jine.map(x => nep(x.data)), [zMatice]);
      if (!reference.some(r => ted.every(n => r.indexOf(n) >= 0))) out.push({ kde: 'ock.zadani.nepocitat', duvod: 'model' });
    }
    if (model1(d)) {
      const smi = svm ? model1(svm.data) : jine.some(x => model1(x.data));
      if (!smi) out.push({ kde: 'ock.fixes', duvod: 'model' });
    }
  });
}

/* KROK A SMĚR OBCHODNÍHO ZAOKROUHLENÍ (B96, 29. 9. 2026).
 *
 * Výčet ZAOKR_KROKY (0–10 000 Kč) a ZAOKR_SMERY platil jen pro <select>
 * v UI; jádro (zaokrKrok) bere jakékoli kladné číslo. Obchodník uložil
 * variantu bez slevy s krokem ⌊z/2⌋+1 směrem dolů a cena nabídky OCK
 * klesla z 980 000 na 490 001 Kč (marže −66 %) — bez schválení, nový zámek
 * dostal „shoda" (zaokrouhlení do výsledku jádra nevstupuje) a dokument
 * tiskne už zaokrouhlený základ. Sémantika zaokrKrok se NEMĚNÍ (změnila by
 * cenu už odeslaných nabídek); hranicí je server: data.zaokr i
 * data.zaokrProj musí být objekt s krokem z výčtu (číslo i číslo jako
 * text) a směrem z výčtu. Chybějící nastavení (null) nebo chybějící směr
 * se toleruje — čte se jako „bez zaokrouhlení" / „dolů". Nic se nepřevádí.
 * Výčty se čtou přes globalThis (na serveru je načítá jadro_moduly.cjs). */
function uloZaokrVycty() {
  let kroky = (typeof ZAOKR_KROKY !== 'undefined') ? ZAOKR_KROKY : uloGlobal('ZAOKR_KROKY');
  let smery = (typeof ZAOKR_SMERY !== 'undefined') ? ZAOKR_SMERY : uloGlobal('ZAOKR_SMERY');
  /* V Node bez jádra v globalThis (jednotkové testy) si výčty načte sám;
   * bez nich by kontrola mlčky pustila všechno. */
  if ((!kroky || !smery) && typeof require === 'function') {
    try { const zr = require('./zaokrouhleni.js'); kroky = kroky || zr.ZAOKR_KROKY; smery = smery || zr.ZAOKR_SMERY; } catch (e) { /* nic */ }
  }
  return { kroky: kroky || [], smery: smery || [] };
}
function uloZaokrVadne(z) {
  if (z === null || z === undefined) return false;
  if (typeof z !== 'object' || Array.isArray(z)) return true;
  const vycty = uloZaokrVycty();
  const kroky = vycty.kroky, smery = vycty.smery;
  const k = z.krok;
  if (k !== null && k !== undefined && k !== '') {
    if (!uloCisloSedi(k)) return true;
    const n = typeof k === 'number' ? k : parseFloat(String(k).replace(',', '.'));
    if (!kroky.some(x => x.krok === n)) return true;
  }
  const s = z.smer;
  if (s !== null && s !== undefined && s !== '' && !smery.some(x => x.smer === s)) return true;
  return false;
}
function uloZaokrProblemy(zak, stara) {
  return uloProVarianty(zak, stara, (v, sv, out) => {
    if (uloZaokrVadne(v.data.zaokr)) out.push({ kde: 'zaokr.krok', duvod: 'zaokr' });
    if (uloZaokrVadne(v.data.zaokrProj)) out.push({ kde: 'zaokrProj.krok', duvod: 'zaokr' });
  });
}

/* CENÍK VARIANTY A SKRYTÉ PŘEPISY PODLE ROLE (B112, 29. 9. 2026 — zápisová
 * strana B88, #345).
 *
 * Kdo smí měnit ceník varianty a ruční přepisy, řídila jen matice zobrazení
 * v UI („zobrazení je věc pohodlí, ne bezpečnosti", src/zobrazeni.js).
 * Obchodník ručním požadavkem snížil přirážku varianty 0,20 → −0,10 (cena
 * OCK −25 %), přirážku PROJ na −0,30 (−41,7 %), cenu profilů 100 → 1 Kč/kg
 * (−14 %), přepsal množství hlavních položek a vlastní % sekce PROJ — vše
 * 200, bez schválení a beze stopy. Pravidlo pro roli bez práva
 * (administrátor smí vždy; jinak rozhoduje matice uložená na serveru,
 * chybí-li, výchozí hodnoty):
 *
 *  – CENÍK (d.cenik bez práva tab.cenik, d.proj.cenik bez tab.cenikproj):
 *    každá hodnota ceníku musí být táž jako v uložené verzi téže varianty,
 *    nebo jako ve zveřejněném ceníku (platná i dřívější verze, složená pro
 *    řadu varianty — nová zakázka, přepočet na platný ceník i přepočet jen
 *    vybraných položek, který nechává směs), nebo jako v jiné variantě
 *    uložené zakázky (klon). Porovnává se po položkách, ne celý ceník
 *    najednou: přepočet vybraných položek je běžná práce. Vynechávají se
 *    dodatkové texty (popisy — smí měnit každý), sazba DPH (vybírá ji
 *    v hlavičce každý; na cenu bez DPH, kterou hlídá schvalování, nemá vliv),
 *    značky řady a ukázkového ceníku. Přirážka (marze) se vynechá, jen když
 *    má role právo pole.prirazka.
 *  – PŘEPISY (mnozstviPrepis, cenyPrepis; u PROJ prirazkaPct sekce,
 *    sazbaPrepis a cenaPrepis položek): v UI se zadávají jen ve sloupcích,
 *    které ukazuje právo sloupce.naklad (kalkSloupce → col.admin) — včetně
 *    ručního množství příplatků (zadání J. V. 2. 9. 2026; v UI je dnes
 *    také jen pod tímto právem). Role bez něj je proti uložené verzi
 *    nezmění; nová varianta nese jen výchozí hodnoty, nebo hodnoty jiné
 *    uložené varianty (klon).
 *
 * Varianta zamčená už v uložené verzi se přeskakuje (doklad) — společná
 * uloProVarianty(). Porovnává se s uloženou verzí po téže migraci (N43),
 * proto `opts.importuj`. Obnova ze zálohy je administrátorská, kontrolu
 * tedy fakticky nepotřebuje, ale jde toutéž cestou (B72/P4). */
function uloB112Zdroj(n, soubor) {
  const f = (typeof globalThis !== 'undefined' && typeof globalThis[n] === 'function') ? globalThis[n] : null;
  if (f) return f;
  if (typeof require === 'function') {
    try { const m = require(soubor); if (typeof m[n] === 'function') return m[n]; } catch (e) { /* nic */ }
  }
  return null;
}
/* `jenZahr` se po listech neporovnává — hlídá ho zvlášť uloJenZahrNavic
 * (revize #398, N1) jako podmnožinu povolených značek. */
/* `dleNabidky` (S13) je metadata — příznak se bere jen z PLATNÉHO ceníku
 * (uloCenikProblemy níž), mapa ve variantě se neporovnává ani nepočítá. */
const ULO_CENIK_VOLNE = ['popisy', 'popisyJazyky', 'dph', 'rada', 'jenZahr', 'ukazkove', 'prazdny', 'dleNabidky'];
/* ZNAČKY „JEN ZAHRANIČNÍ ŘADA" (revize #398, N1, 12. 10. 2026). Jádro
 * v tuzemské kalkulaci vyřadí každý řádek, jehož cenaPath značka nese
 * (engine.js `jenTetoRady`), takže `jenZahr: { 'C.montazHodKc': true }`
 * skryl drahé řádky a nový zámek prošel s cenou −26 až −88 %. Víc značek =
 * nižší tuzemská cena, proto smí ceník varianty nést jen značky, které nese
 * některý kandidát (uložená verze, jiná uložená varianta, zveřejněná verze
 * — její ceník i zahraniční odchylky), nebo které jádro vyřazuje vždy
 * (CENIK_JEN_ZAHR). Vrací seznam značek navíc. */
function uloJenZahrNavic(cenik, kandidati) {
  const jz = cenik && typeof cenik === 'object' && cenik.jenZahr && typeof cenik.jenZahr === 'object' ? cenik.jenZahr : {};
  const vzdy = uloGlobal('CENIK_JEN_ZAHR') || (() => {
    if (typeof require === 'function') { try { return require('./cenik.js').CENIK_JEN_ZAHR || []; } catch (e) { return []; } }
    return [];
  })();
  const povolene = new Set(vzdy);
  kandidati.forEach(c => {
    const k = c && typeof c === 'object' && c.jenZahr && typeof c.jenZahr === 'object' ? c.jenZahr : {};
    Object.keys(k).forEach(x => { if (k[x]) povolene.add(x); });
  });
  return Object.keys(jz).filter(x => jz[x] && !povolene.has(x));
}
/* Prázdno („", null, chybí) je jedna hodnota; číslo i číslo jako text se
 * porovnávají číselně — TAK, JAK HO ČTE JÁDRO (`+x`, B135, 12. 10. 2026):
 * text „100,0" je pro jádro NaN (→ 0), ne 100. Dřív se převáděl čárkou na
 * tečku a ceník s „100,0" vypadal jako beze změny. */
function uloB112Hodnota(x) {
  if (x === null || x === undefined || x === '') return '';
  if (typeof x === 'number') return isFinite(x) ? x : String(x);
  if (typeof x === 'string' && ULO_CISLO_TEXT.test(x)) { const n = +x; return isFinite(n) ? n : 'NaN'; }
  return typeof x === 'object' ? JSON.stringify(x) : x;
}
function uloB112Listy(cenik, bezMarze) {
  const out = {};
  const seg = (k) => (ULO_TOKEN.test(String(k)) ? String(k) : '?');
  const projdi = (x, cesta) => {
    if (x !== null && typeof x === 'object') {
      if (Array.isArray(x)) { x.forEach((v, i) => projdi(v, cesta + '[' + i + ']')); return; }
      const klice = Object.keys(x);
      if (!klice.length) { out[cesta] = ''; return; }
      klice.forEach(k => projdi(x[k], cesta + '.' + seg(k)));
      return;
    }
    out[cesta] = uloB112Hodnota(x);
  };
  if (cenik && typeof cenik === 'object' && !Array.isArray(cenik))
    Object.keys(cenik).forEach(k => {
      if (ULO_CENIK_VOLNE.indexOf(k) >= 0 || (bezMarze && k === 'marze')) return;
      projdi(cenik[k], seg(k));
    });
  return out;
}
/* Cesty, kde se `listy` neshodují s žádným z kandidátů. `povinne` jsou
 * listy, jejichž cesty se hlídají, i když v příchozím ceníku chybí —
 * smazaná položka by jádro počítalo jako nulu. */
function uloB112Rozdily(listy, kandidati, pred, povinne) {
  const cesty = new Set(Object.keys(listy));
  if (povinne) Object.keys(povinne).forEach(c => cesty.add(c));
  const out = [];
  cesty.forEach(c => {
    const h = c in listy ? listy[c] : '';
    if (!kandidati.some(k => (c in k ? k[c] : '') === h)) out.push(pred + c);
  });
  return out;
}
function uloB112PrepisyOck(z) {
  const out = {};
  ['mnozstviPrepis', 'cenyPrepis'].forEach(k => {
    const m = z && z[k];
    if (m && typeof m === 'object' && !Array.isArray(m))
      Object.keys(m).forEach(n => { const h = uloB112Hodnota(m[n]); if (h !== '') out[k + '\u0000' + n] = h; });
  });
  return out;
}
function uloB112PrepisyProj(zp) {
  const out = {};
  /* Ruční cena výjezdu technika (K4-N4, O11): přepis ceny jako sazba
   * a fixní částka — smí jen role s právem sloupce.naklad. Přepínač
   * `akceMimoPrahu` je věc místa stavby a hlídá se jen zámkem nabídky. */
  const hv = uloB112Hodnota(zp && typeof zp === 'object' ? zp.vyjezdKcPrepis : '');
  if (hv !== '') out['#zadani\u0000vyjezdKcPrepis'] = { h: hv, kde: 'proj.zadani.vyjezdKcPrepis' };
  const sekce = zp && Array.isArray(zp.sekce) ? zp.sekce : [];
  sekce.forEach((s, i) => {
    if (!s || typeof s !== 'object') return;
    const sk = String(s.key || i);
    const h = uloB112Hodnota(s.prirazkaPct);
    if (h !== '') out[sk + '\u0000prirazkaPct'] = { h, kde: 'proj.zadani.sekce[' + i + '].prirazkaPct' };
    const vyskyt = {};
    (Array.isArray(s.polozky) ? s.polozky : []).forEach((p, j) => {
      if (!p || typeof p !== 'object') return;
      const id = String(p.kid || p.fixKey || ((p.typ || '') + ':' + (p.nazev || '')));
      vyskyt[id] = (vyskyt[id] || 0) + 1;
      ['sazbaPrepis', 'cenaPrepis'].forEach(k => {
        const hp = uloB112Hodnota(p[k]);
        if (hp !== '') out[sk + '\u0000' + id + '#' + vyskyt[id] + '\u0000' + k] = { h: hp, kde: 'proj.zadani.sekce[' + i + '].polozky[' + j + '].' + k };
      });
    });
  });
  return out;
}
/* IDENTITA POLOŽEK PROJ A CENA TRVALÝCH POLOŽEK (#374 / B114, 6. 10. 2026).
 *
 * Audit 30. 9. 2026: B112 hlídal jen přepisová pole. Jádro PROJ ale bere
 * hodnotu z DAT zakázky, když ceník klíč nemá (engine_proj.js: sazba
 * `c.sazby[p.sazba] ?? p.sazbaKc`, fix `c.fixy[p.fixKey] ?? p.cena`), takže
 * obchodník ručním požadavkem přepsal klíč sazby na neexistující +
 * sazbaKc=1, odebral fixKey + cena=1 nebo vynuloval hodiny a rezervu —
 * PROJ −35 až −65 %, vše 200. Totéž cena trvalé položky s `kid` (OCK
 * i PROJ). V UI to všechno smí jen role s právem sloupce.naklad (hodiny,
 * rezerva, sazba, fix), trvalé řádky jen administrátor.
 *
 * Podpis položky = pole, ze kterých jádro bere cenu (ULO_PROJ_IDENTITA).
 * Standardní položka (ne vlastní, bez kid) se páruje podle sekce a fixKey,
 * jinak podle typu a názvu (+ pořadí výskytu) — odebraný nebo změněný
 * fixKey, přejmenování i přeznačení na vlastní se tak projeví jako
 * odebraná položka. Trvalá položka (kid) smí chybět (smazání jen v této
 * zakázce je legitimní), přítomná musí nést podpis z uložené verze, jiné
 * uložené varianty nebo z katalogu (PROJ: ceník varianty a zveřejněné
 * ceníky; OCK: zveřejněný katalog a katalog sestavení). U OCK se hlídá jen
 * jednotková cena — množství trvalé položky upravit smí i obchodník.
 * Vlastní položka (vlastni:true bez kid) se nehlídá: přidává ji a oceňuje
 * obchodník (kalk.pridatPolozku). Vyřazení položky (vyrazeno) mění rozsah,
 * ne cenu, a v nabídce je vidět — nehlídá se. */
const ULO_PROJ_IDENTITA = ['typ', 'sazba', 'sazbaKc', 'fixKey', 'cena', 'hodiny', 'rezerva'];
/* Čísla v podpisu tak, jak je čte jádro (`+x`): text „24,0" je pro jádro
 * NaN → 0, takže nesmí projít jako 24 (revize 6. 10. 2026, N1). */
const ULO_PROJ_IDENTITA_TEXT = ['typ', 'sazba', 'fixKey'];
function uloB114Cislo(x) {
  if (x === null || x === undefined || x === '') return '';
  const n = +x;
  return isFinite(n) ? n : 'NaN';
}
function uloB114Podpis(p) {
  return ULO_PROJ_IDENTITA.map(k => ULO_PROJ_IDENTITA_TEXT.indexOf(k) >= 0 ? uloB112Hodnota(p && p[k]) : uloB114Cislo(p && p[k]));
}
/* Doprava sekce jako podpis (revize 6. 10. 2026, V1): km, ruční příplatek
 * a příznak mimo Prahu — v UI je zadává jen správce. */
function uloB114Doprava(s) {
  const d = s && s.doprava && typeof s.doprava === 'object' ? s.doprava : null;
  return d ? [uloB114Cislo(d.km), uloB114Cislo(d.pausal), d.mimoPrahu ? 1 : '', 'D'] : ['', '', '', ''];
}
/* Trvalá položka (kid) se hlídá v KAŽDÉM výskytu (#395 N2, 8. 10. 2026):
 * dřív se brala jen první a druhá položka s týmž kid nesla libovolnou cenu.
 * Kandidát proto nese všechny podpisy svého kid (`hs`), příchozí zakázka
 * seznam všech výskytů (`kidVse`). */
const uloB114Pridej = (mapa, k, h, kde) => {
  if (!(k in mapa)) mapa[k] = { h, kde, hs: [] };
  mapa[k].hs.push(h);
};
const uloB114Ma = (c, k, h) => !!c && k in c && (c[k].hs || [c[k].h]).some(x => uloB114Shoda(x, h));
function uloB114PolozkyProj(zp) {
  const std = {}, kid = {}, kidVse = [];
  const sekce = zp && Array.isArray(zp.sekce) ? zp.sekce : [];
  sekce.forEach((s, i) => {
    if (!s || typeof s !== 'object') return;
    const sk = String(s.key || i);
    const vyskyt = {};
    std[sk + '\u0000doprava'] = { h: uloB114Doprava(s), kde: 'proj.zadani.sekce[' + i + '].doprava' };
    (Array.isArray(s.polozky) ? s.polozky : []).forEach((p, j) => {
      if (!p || typeof p !== 'object') return;
      const kde = 'proj.zadani.sekce[' + i + '].polozky[' + j + ']';
      if (p.kid != null && p.kid !== '') {
        const k = sk + '\u0000' + String(p.kid);
        uloB114Pridej(kid, k, uloB114Podpis(p), kde);
        kidVse.push({ k, h: uloB114Podpis(p), kde });
        return;
      }
      if (p.vlastni) return;
      const id = p.fixKey != null && p.fixKey !== '' ? 'f=' + String(p.fixKey) : 'n=' + (p.typ || '') + ':' + (p.nazev || '');
      vyskyt[id] = (vyskyt[id] || 0) + 1;
      std[sk + '\u0000' + id + '#' + vyskyt[id]] = { h: uloB114Podpis(p), kde };
    });
  });
  return { std, kid, kidVse };
}
/* Trvalé položky ceníku PROJ tak, jak je do zadání vloží projKatalogAplikuj. */
function uloB114KatalogProj(cp) {
  const out = {};
  const m = cp && cp.vlastniPolozky && typeof cp.vlastniPolozky === 'object' ? cp.vlastniPolozky : {};
  Object.keys(m).forEach(sk => (Array.isArray(m[sk]) ? m[sk] : []).forEach(k => {
    if (!k || k.kid == null || k.kid === '') return;
    const p = { typ: k.typ === 'hod' ? 'hod' : 'fix' };
    if (p.typ === 'hod') { p.sazba = k.sazba || 'projektant'; p.hodiny = +k.hodiny || 0; p.rezerva = +k.rezerva || 0; }
    else p.cena = +k.cena || 0;
    uloB114Pridej(out, sk + '\u0000' + String(k.kid), uloB114Podpis(p));
  }));
  return out;
}
/* Trvalé položky OCK v zadání: kid → jednotková cena. `vse` (pole) dostane
 * každý výskyt. Hlídá se i starší pole volitelneVlastni (#395 N2) — jádro ho
 * čte, když sekce Volitelné vlastní položky nemá. */
function uloB114KidOck(z, vse) {
  const out = {};
  const pridej = (arr, kde) => (Array.isArray(arr) ? arr : []).forEach((p, j) => {
    if (!p || typeof p !== 'object' || p.kid == null || p.kid === '') return;
    const k = String(p.kid), h = uloB112Hodnota(p.cena), kd = kde + '[' + j + '].cena';
    uloB114Pridej(out, k, h, kd);
    if (Array.isArray(vse)) vse.push({ k, h, kde: kd });
  });
  const vl = z && z.vlastniPolozky && typeof z.vlastniPolozky === 'object' ? z.vlastniPolozky : {};
  Object.keys(vl).forEach(sek => pridej(vl[sek], 'ock.zadani.vlastniPolozky.' + (ULO_TOKEN.test(sek) ? sek : '?')));
  pridej(z && z.priplatkyVlastni, 'ock.zadani.priplatkyVlastni');
  pridej(z && z.volitelneVlastni, 'ock.zadani.volitelneVlastni');
  return out;
}
/* Katalog OCK (zveřejněný nebo ze sestavení): kid → cena, jak ji do zadání
 * vloží katalogAplikuj. */
function uloB114KatalogOck(kat) {
  const out = {};
  const pol = kat && kat.polozky && typeof kat.polozky === 'object' ? kat.polozky : {};
  Object.keys(pol).forEach(sek => (Array.isArray(pol[sek]) ? pol[sek] : []).forEach(k => {
    if (k && k.kid != null && k.kid !== '') uloB114Pridej(out, String(k.kid), uloB112Hodnota(+k.cena || 0));
  }));
  return out;
}
const uloB114Shoda = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function uloCenikProblemy(zak, stara, opts) {
  opts = opts || {};
  const role = String(opts.role || '');
  if (role === 'Administrátor') return [];
  const smiF = uloB112Zdroj('zobrazeniSmi', './zobrazeni.js');
  const smi = (klic) => !!(smiF && smiF(role, klic, opts.matice || null));
  const okCenik = smi('tab.cenik'), okCenikProj = smi('tab.cenikproj');
  const okPrirazka = smi('pole.prirazka'), okPrepisy = smi('sloupce.naklad');
  if (okCenik && okCenikProj && okPrepisy) return [];

  /* Uložená verze po téže migraci jako příchozí zakázka (N43). */
  let sp = stara;
  if (stara && typeof opts.importuj === 'function') {
    try { sp = opts.importuj(JSON.parse(JSON.stringify(stara))); } catch (e) { sp = stara; }
  }
  const ulozene = (sp && Array.isArray(sp.varianty)) ? sp.varianty.filter(v => v && v.data && typeof v.data === 'object') : [];

  /* Zveřejněné ceníky (platná a dřívější verze) složené pro řadu varianty —
   * stejně jako je aplikace dává nové zakázce a přepočtu (progPouzij,
   * cenikDnesniProRadu). */
  const prog = opts.program || null;
  const verze = prog ? [prog.platny].concat(Array.isArray(prog.historie) ? prog.historie : []).filter(x => x && x.cenik) : [];
  /* Dokud se žádný ceník nezveřejnil, není s čím porovnávat: aplikace
   * počítá z ceníku sestavení (v repozitáři samé nuly) a nabídku nepustí
   * zábrana ukazkovyCenik. Ceník se pak nehlídá, přepisy ano. Ceník
   * sestavení se za kandidáta nebere schválně — nula by prošla u každé
   * položky. */
  const cenikHlidat = verze.length > 0;
  const proRadu = uloB112Zdroj('cenikDnesniProRadu', './cenik_rady.js');
  const zahrOciste = uloB112Zdroj('cenikZahrOciste', './cenik_rady.js');
  const radaVar = uloB112Zdroj('cenikRadaVarianty', './cenik_rady.js');
  const migrace = uloB112Zdroj('cenikMigraceLeseni', './engine.js');
  const doplnKlice = uloB112Zdroj('cenikDoplnKlice', './engine.js');
  const vzor = (n) => {
    if (typeof globalThis !== 'undefined' && globalThis[n]) return globalThis[n];
    if (typeof require === 'function') { try { return require('./engine.js')[n] || null; } catch (e) { return null; } }
    return null;
  };
  /* Doplnění chybějících klíčů HODNOTOU vzoru (ne nulou jako cenikDoplnKlice). */
  const doplnHodnotou = (c, v) => {
    if (!c || typeof c !== 'object' || !v || typeof v !== 'object' || Array.isArray(v)) return;
    Object.keys(v).forEach(k => {
      if (!Object.prototype.hasOwnProperty.call(c, k)) c[k] = JSON.parse(JSON.stringify(v[k]));
      else if (v[k] && typeof v[k] === 'object' && !Array.isArray(v[k])) doplnHodnotou(c[k], v[k]);
    });
  };
  /* Výchozí zadání PROJ a katalog OCK ze sestavení (B114). */
  const vzorZadaniProj = (() => {
    if (typeof globalThis !== 'undefined' && globalThis.DEFAULT_ZADANI_PROJ) return globalThis.DEFAULT_ZADANI_PROJ;
    if (typeof require === 'function') { try { return require('./engine_proj.js').DEFAULT_ZADANI_PROJ || null; } catch (e) { return null; } }
    return null;
  })();
  const katalogSestaveni = (() => {
    if (typeof globalThis !== 'undefined' && globalThis.KATALOG) return globalThis.KATALOG;
    if (typeof require === 'function') { try { return require('./katalog.js').KATALOG || null; } catch (e) { return null; } }
    return null;
  })();
  const zverejnene = {};
  /* Každá zveřejněná verze dává DVA kandidáty: klíč, který verze nemá,
   * jednou s nulou (tak ho doplní importZakazka zakázce založené z verze)
   * a jednou s hodnotou ceníku sestavení (zakázka založená před přihlášením
   * ji nese a přepočet ji nemá čím nahradit). Na klíče, které zveřejněný
   * ceník má, to vliv nemá. */
  const zverejneneProRadu = (rada) => {
    if (zverejnene[rada]) return zverejnene[rada];
    const vc0 = vzor('DEFAULT_CENIK'), vcp0 = vzor('DEFAULT_CENIK_PROJ');
    zverejnene[rada] = [].concat(...verze.map(z => [false, true].map(sHodnotou => {
      const d = { cenik: JSON.parse(JSON.stringify(z.cenik || {})), proj: { cenik: JSON.parse(JSON.stringify(z.cenikProj || {})) } };
      if (sHodnotou) { doplnHodnotou(d.cenik, vc0); doplnHodnotou(d.proj.cenik, vcp0); }
      /* Tytéž migrace, kterými importZakazka provede ceník varianty (lešení
       * 11. 8., fixy PROJ, doplnění chybějících klíčů nulou V38) — jinak by
       * klíč, který zveřejněný ceník nemá a import variantě doplní nulou,
       * vypadal jako změna. */
      if (migrace) { try { migrace(d.cenik); } catch (e) { /* nic */ } }
      const vc = vzor('DEFAULT_CENIK'), vcp = vzor('DEFAULT_CENIK_PROJ');
      if (vcp && !d.proj.cenik.fixy && vcp.fixy) d.proj.cenik.fixy = JSON.parse(JSON.stringify(vcp.fixy));
      if (doplnKlice) {
        try { if (vc) doplnKlice(d.cenik, vc); if (vcp) doplnKlice(d.proj.cenik, vcp); } catch (e) { /* nic */ }
      }
      let s = d;
      if (proRadu) { try { s = proRadu(d, zahrOciste ? zahrOciste(z.zahranicni) : z.zahranicni, rada); } catch (e) { s = d; } }
      return s;
    })));
    return zverejnene[rada];
  };
  /* Ceník sestavení celý (zakázka založená bez načteného ceníku — v repozitáři
   * samé nuly se značkou ukázkových dat, nabídku zastaví zábrana
   * ukazkovyCenik). Bere se jen jako CELEK části, nikdy po položkách. */
  const sestaveni = {};
  const sestaveniProRadu = (rada) => {
    if (rada in sestaveni) return sestaveni[rada];
    const vc = vzor('DEFAULT_CENIK'), vcp = vzor('DEFAULT_CENIK_PROJ');
    let d = vc ? { cenik: JSON.parse(JSON.stringify(vc)), proj: { cenik: JSON.parse(JSON.stringify(vcp || {})) } } : null;
    if (d && proRadu) { try { d = proRadu(d, null, rada); } catch (e) { /* nic */ } }
    sestaveni[rada] = d;
    return d;
  };

  return uloProVarianty(zak, stara, (v, sv, out) => {
    const d = v.data;
    const svm = ulozene.find(x => x.id === v.id) || null;          // tatáž varianta po migraci
    const jine = ulozene.filter(x => x !== svm);
    const rada = radaVar ? radaVar(d) : 'cr';
    const casti = [
      { ok: okCenik, pred: 'cenik.', vezmi: (x) => x && x.cenik },
      { ok: okCenikProj, pred: 'proj.cenik.', vezmi: (x) => x && x.proj && x.proj.cenik },
    ];
    casti.forEach(c => {
      if (c.ok || !cenikHlidat) return;
      /* Značky jen zahraniční řady (N1): jen podmnožina kandidátů. */
      const kandJz = [svm && c.vezmi(svm.data)].concat(jine.map(x => c.vezmi(x.data)),
        verze.map(z => c.pred === 'cenik.' ? z.cenik : z.cenikProj), verze.map(z => z.zahranicni),
        zverejneneProRadu(rada).map(z => c.vezmi(z)));
      uloJenZahrNavic(c.vezmi(d), kandJz).forEach(x => out.push({ kde: c.pred + 'jenZahr.' + (ULO_TOKEN.test(x) ? x : '?'), duvod: 'cenik' }));
      const listy = uloB112Listy(c.vezmi(d), okPrirazka);
      const kSvm = svm ? uloB112Listy(c.vezmi(svm.data), okPrirazka) : null;
      const kZv = zverejneneProRadu(rada).map(z => uloB112Listy(c.vezmi(z), okPrirazka));
      const kJine = jine.map(x => uloB112Listy(c.vezmi(x.data), okPrirazka));
      /* CENÍK JAKO CELEK JEDNÉ VERZE (B128, audit 6. 10. 2026). Dřív stačilo,
       * aby KAŽDÁ položka zvlášť seděla s kterýmkoli kandidátem — šlo tak
       * složit platný ceník s hodinami statiky opláštění ze starší verze,
       * která klíč neměla (doplněno nulou), a cena klesla bez slevy. Teď
       * musí ceník části sedět s jednou SKUPINOU: uložená verze varianty
       * (nebo jiná uložená varianta — klon) po položkách s PLATNÝM ceníkem
       * (přepočet vybraných položek na dnešní ceník, cenik_stari.js), anebo
       * kterákoli zveřejněná verze CELÁ. Chybějící klíč se hlídá proti
       * prvnímu členu skupiny. V hlášce rozdíly proti nejbližší skupině. */
      const kPlatny = verze.length && prog && prog.platny && prog.platny.cenik ? kZv.slice(0, 2) : [];
      /* CENÍK SESTAVENÍ NENÍ ZÁKLAD PRO SMĚS (B133, audit 12. 10. 2026).
       * Dvoukrok: (1) nová zakázka s celým ceníkem sestavení projde výjimkou
       * B113 níž; (2) druhé uložení nese platný ceník s vybranými drahými
       * položkami = 0 — a skupina „uložená verze + platný ceník" ji pustila,
       * protože nula seděla s uloženou verzí (samé nuly). Pak nový zámek:
       * OCK −55,7 %, PROJ přes klon −64,6 %. Varianta, jejíž část je celý
       * ceník sestavení (uložená verze i jiná varianta), proto do skupin po
       * položkách nevstupuje: smí zůstat CELÁ sestavením (výjimka níž), nebo
       * přejít na CELOU zveřejněnou verzi (skupiny kZv). */
      const kSRada = (r) => {
        const sdr = sestaveniProRadu(r);
        return sdr ? uloB112Listy(c.vezmi(sdr), okPrirazka) : null;
      };
      const jeSestaveniRady = (lst, r) => { const k = kSRada(r); return !!k && !!lst && !uloB112Rozdily(lst, [k], c.pred, k).length; };
      const skupiny = (kSvm && !jeSestaveniRady(kSvm, rada) ? [[kSvm].concat(kPlatny)] : [])
        .concat(jine.map((x, i) => ({ x, k: kJine[i] }))
          .filter(o => !jeSestaveniRady(o.k, radaVar ? radaVar(o.x.data) : 'cr'))
          .map(o => [o.k].concat(kPlatny)), kZv.map(k => [k]));
      /* KLÍČ, KTERÝ STARŠÍ VERZE NEMĚLA (B138, audit 12. 10. 2026). Zakázka
       * založená ze starší zveřejněné verze nese klíč, který ta verze neměla,
       * jako nulu (doplnil ho import). Ve skupině „uložená verze + platný
       * ceník" ta nula seděla s uloženou verzí — dvoukrok: (1) starší verze
       * celá, (2) platný ceník + ten klíč = 0, i se zámkem (−0,7 až −1,7 %).
       * Rozhodnutí J. V. 12. 10.: ve SMĚSI (ceník už se od uložené verze
       * liší) nesmí taková nula zůstat — ani při přepočtu vybraných položek.
       * Uložení beze změny ceníku (žádná směs) projde dál.
       * Revize 13. 10.: (a) výjimka „nulu nesla některá zveřejněná verze"
       * zrušena — aplikace od V38 zveřejňuje chybějící klíč výslovnou nulou
       * (progKontext), takže výjimka pouštěla tentýž útok; (b) hlídají se jen
       * položky, které klient umí přepočítat (cenikSledovane, bez zakázkových
       * hodnot) — mrtvý klíč (např. dopravaPausalKc) by jinak zakázku po
       * přepočtu zablokoval natrvalo. */
      const sledovane = (typeof cenikSledovane === 'function') ? (() => {
        const pref = c.pred === 'cenik.' ? 'C.' : 'PC.';
        return new Set(cenikSledovane().map(x => x.cesta)
          .filter(x => x.indexOf(pref) === 0 && !/^(C|PC)\.(marze|dph)$/.test(x))
          .map(x => x.slice(pref.length)));
      })() : null;
      const doplnenaNula = (g) => {
        if (g.length < 2) return [];
        /* Skupinu se základem v ceníku sestavení hlídá B133 (do skupin ji
         * vůbec nepustí) — tady se nekontroluje, ať má každá pojistka své
         * pole a mutace B133 zůstanou chycené. */
        if (jeSestaveniRady(g[0], rada)) return [];
        const ref = g[0], hod = (k, p) => (p in k ? k[p] : '');
        const cesty = new Set(Object.keys(listy).concat(Object.keys(ref)));
        if (![...cesty].some(p => hod(listy, p) !== hod(ref, p))) return [];   // žádná směs
        const out = [];
        cesty.forEach(p => {
          const h = hod(listy, p);
          if (h !== 0 && h !== '') return;
          if (hod(ref, p) !== h) return;                                       // nula není z uložené verze
          if (g.slice(1).some(k => hod(k, p) === h)) return;                   // nulu nese i platný ceník
          if (sledovane && !sledovane.has(p)) return;                          // klient ji přepočítat neumí
          out.push(c.pred + p);
        });
        return out;
      };
      /* CENA DLE NABÍDKY (S13, J. V. 16. 10. 2026): položku OCK, kterou PLATNÝ
       * ceník označil příznakem, zadává obchodník podle nabídky — jakoukoli
       * nezápornou cenu. Příznak jen z platného záznamu programu, nikdy
       * z ceníku zakázky (podstrčená mapa nic nepovolí, viz ULO_CENIK_VOLNE).
       * Záporná nebo nečíselná hodnota se hlídá dál. */
      const dleNabJe = uloB112Zdroj('cenikDleNabidkyJe', './cenik.js');
      const platnyC = prog && prog.platny && prog.platny.cenik;
      const volnaDleNab = (kde) => {
        if (c.pred !== 'cenik.' || !dleNabJe || !platnyC) return false;
        const p = kde.slice(c.pred.length);
        if (!dleNabJe(platnyC, 'C.' + p)) return false;
        const h = listy[p];
        return typeof h === 'number' && isFinite(h) && h >= 0;
      };
      /* RUČNÍ CENA POLOŽKY S DOKLADEM (#561, J. V. 4. 11. 2026). Obchodník
       * smí změnit nákupní cenu KONKRÉTNÍ položky ceníku OCK s cenou v Kč
       * (rucniCenaSmi), když k ní varianta nese záznam `rucniCeny` se STEJNOU
       * kladnou hodnotou. Uvolní se jen ta jedna cesta — ostatní sazby ceníku
       * se hlídají dál beze změny. Potvrzení k uložení třeba není (rozpracovaná
       * zakázka); bez něj nevznikne nový zámek (rucniCenyZamekProblem). */
      const rcPlati = uloB112Zdroj('rucniCenaPlati', './rucni_ceny.js');
      const volnaRucni = (kde) => {
        if (c.pred !== 'cenik.' || !rcPlati) return false;
        return rcPlati(d, 'C.' + kde.slice(c.pred.length));
      };
      let rozdily = null;
      for (const g of skupiny) {
        const r = uloB112Rozdily(listy, g, c.pred, g[0]).concat(doplnenaNula(g));
        for (let i = r.length - 1; i >= 0; i--) if (volnaDleNab(r[i]) || volnaRucni(r[i])) r.splice(i, 1);
        if (!rozdily || r.length < rozdily.length) rozdily = r;
        if (!r.length) break;
      }
      if (!rozdily) rozdily = [];   // bez skupin (nic zveřejněného) se ceník nehlídá — viz cenikHlidat
      if (!rozdily.length) return;
      /* Celý ceník sestavení (B113, 6. 10. 2026) jen u NOVÉ zakázky, nebo
       * u varianty, jejíž uložená verze ho sama nese. Jinak by obchodník
       * nahradil ceník uložené varianty nulami (server značky ukázkového
       * ceníku před uložením strhne, takže je nenese ani uložená verze)
       * a projekce by šla ven za 0 Kč. Klon (NOVÁ varianta) smí ceník
       * sestavení nést, jen když ho celý nese i jiná uložená varianta (B133:
       * ze skupin po položkách taková varianta vypadla, klon by jinak neprošel).
       * Ceník sestavení je bezpečný jen CELÝ — nový zámek z něj nevznikne
       * (#395 V3) a dokument zastaví zábrana ukazkovyCenik. */
      const sd = sestaveniProRadu(rada);
      const kS = sd ? uloB112Listy(c.vezmi(sd), okPrirazka) : null;
      const jeSestaveni = (lst) => !uloB112Rozdily(lst, [kS], c.pred, kS).length;
      const klonSestaveni = !svm && kJine.some(k => jeSestaveni(k));
      if (kS && jeSestaveni(listy) && (ulozene.length === 0 || (kSvm && jeSestaveni(kSvm)) || klonSestaveni)) return;
      rozdily.forEach(kde => out.push({ kde, duvod: 'cenik' }));
    });
    if (okPrepisy) return;
    /* Přepisy OCK: klíč = název položky; v hlášce jen pořadí, ne název. */
    const po = uloB112PrepisyOck(d.ock && d.ock.zadani);
    const kandO = (svm ? [svm] : []).concat(jine).map(x => uloB112PrepisyOck(x.data.ock && x.data.ock.zadani));
    const klicO = new Set(Object.keys(po));
    if (kandO[0] && svm) Object.keys(kandO[0]).forEach(k => klicO.add(k));
    let iO = 0;
    klicO.forEach(k => {
      const h = k in po ? po[k] : '';
      const shoda = kandO.length ? kandO.some(x => (k in x ? x[k] : '') === h) : h === '';
      if (!shoda) out.push({ kde: 'ock.zadani.' + k.split('\u0000')[0] + '[' + (iO) + ']', duvod: 'cenik' });
      iO++;
    });
    /* Přepisy PROJ: sekce podle klíče, položka podle kid/fixKey/názvu. */
    const pp = uloB112PrepisyProj(d.proj && d.proj.zadani);
    const kandP = (svm ? [svm] : []).concat(jine).map(x => uloB112PrepisyProj(x.data.proj && x.data.proj.zadani));
    const klicP = new Set(Object.keys(pp));
    if (kandP[0] && svm) Object.keys(kandP[0]).forEach(k => klicP.add(k));
    klicP.forEach(k => {
      const h = k in pp ? pp[k].h : '';
      const shoda = kandP.length ? kandP.some(x => (k in x ? x[k].h : '') === h) : h === '';
      if (!shoda) out.push({ kde: k in pp ? pp[k].kde : 'proj.zadani (' + k.split('\u0000').pop() + ' odebrán)', duvod: 'cenik' });
    });

    /* Identita standardních položek PROJ (B114). Kandidáti: uložená verze,
     * jiné uložené varianty (klon), u nové varianty výchozí zadání. Cesty se
     * hlídají i u položky, která v příchozí zakázce chybí. */
    const ip = uloB114PolozkyProj(d.proj && d.proj.zadani);
    const kandI = (svm ? [svm] : []).concat(jine).map(x => uloB114PolozkyProj(x.data.proj && x.data.proj.zadani));
    const vzorI = !svm && vzorZadaniProj ? uloB114PolozkyProj(vzorZadaniProj) : null;
    if (vzorI) kandI.push(vzorI);
    const klicI = new Set(Object.keys(ip.std));
    const povinneI = svm ? kandI[0] : vzorI;
    if (povinneI) Object.keys(povinneI.std).forEach(k => klicI.add(k));
    klicI.forEach(k => {
      const h = k in ip.std ? ip.std[k].h : '';
      if (kandI.some(x => uloB114Shoda(k in x.std ? x.std[k].h : '', h))) return;
      if (!(k in ip.std)) { out.push({ kde: 'proj.zadani.sekce.' + (ULO_TOKEN.test(k.split('\u0000')[0]) ? k.split('\u0000')[0] : '?') + ' (odebraná položka)', duvod: 'cenik' }); return; }
      /* V hlášce pole, ve kterém se položka liší od uložené (výchozí) verze. */
      const vz = kandI.find(x => k in x.std);
      const pole = vz && !/\u0000doprava$/.test(k) ? ULO_PROJ_IDENTITA.filter((_, n) => !uloB114Shoda(vz.std[k].h[n], h[n])) : [];
      out.push({ kde: ip.std[k].kde + (pole.length ? '.' + pole.join('/') : ''), duvod: 'cenik' });
    });
    /* Trvalé položky PROJ (kid): jen přítomné. */
    /* Katalog z ceníku varianty (projKatalogAplikuj): z ULOŽENÝCH variant —
     * příchozí ceník B112 hlídá po listech, takže by šel složit z cen jiné
     * varianty (#395 N3). Příchozí jen pro roli, která ceník PROJ měnit smí. */
    const kandK = kandI.map(x => x.kid)
      .concat((okCenikProj ? [d] : ulozene.map(x => x.data)).map(x => uloB114KatalogProj(x && x.proj && x.proj.cenik)),
        verze.map(z => uloB114KatalogProj(z.cenikProj)));
    ip.kidVse.forEach(x => {
      if (!kandK.some(c => uloB114Ma(c, x.k, x.h))) out.push({ kde: x.kde + ' (trvalá položka)', duvod: 'cenik' });
    });
    /* Trvalé položky OCK (kid): jednotková cena. */
    const io = [];
    uloB114KidOck(d.ock && d.ock.zadani, io);
    const kandOk = (svm ? [svm] : []).concat(jine).map(x => uloB114KidOck(x.data.ock && x.data.ock.zadani))
      .concat(verze.map(z => uloB114KatalogOck(z.katalog)), katalogSestaveni ? [uloB114KatalogOck(katalogSestaveni)] : []);
    io.forEach(x => {
      if (!kandOk.some(c => uloB114Ma(c, x.k, x.h))) out.push({ kde: x.kde + ' (trvalá položka)', duvod: 'cenik' });
    });
  });
}
function uloCenikProblemyText(problemy) {
  const p = problemy || [];
  return 'Ceník varianty smí měnit jen administrátor nebo role, které to povoluje matice zobrazení — '
    + 'týká se i přirážky, ručních přepisů množství, cen a sazeb, hodin, sazeb a fixních částek položek projekce '
    + 'a cen trvalých položek ('
    + p.slice(0, 5).map(x => x.kde).join(', ') + (p.length > 5 ? ' a další ' + (p.length - 5) : '')
    + '). Ponechte ceník a přepisy z uložené zakázky nebo ze zveřejněného ceníku; '
    + 'snížení ceny zadejte jako slevu, ta jde přes schvalování';
}

/* Věta pro odmítnutí (server i obnova): tvar a duplicita se hlásí zvlášť,
 * aby člověk věděl, co má opravit. */
function uloIdProblemyText(problemy) {
  const dupl = problemy.filter(p => p.duvod === 'duplicita');
  const delka = problemy.filter(p => p.duvod === 'delka');
  const priloha = problemy.filter(p => p.duvod === 'priloha');
  const typ = problemy.filter(p => p.duvod === 'typ');
  /* Opláštění pod dnem prohlubně má vlastní větu (K23T-N1) — „záporná
   * částka" by obchodníka poslala hledat slevu. */
  const podProhlubni = problemy.filter(p => p.duvod === 'zaporne' && p.podProhlubni);
  const zaporne = problemy.filter(p => p.duvod === 'zaporne' && !p.podProhlubni);
  const zaokr = problemy.filter(p => p.duvod === 'zaokr');
  const rozmer = problemy.filter(p => p.duvod === 'rozmer');
  const model = problemy.filter(p => p.duvod === 'model');
  const zrusena = problemy.filter(p => p.duvod === 'zrusenaVolba');
  const kalkVerze = problemy.filter(p => p.duvod === 'kalkVerze');
  const tvar = problemy.filter(p => p.duvod !== 'duplicita' && p.duvod !== 'delka' && p.duvod !== 'priloha'
    && p.duvod !== 'typ' && p.duvod !== 'zaporne' && p.duvod !== 'zaokr' && p.duvod !== 'rozmer' && p.duvod !== 'model'
    && p.duvod !== 'zrusenaVolba' && p.duvod !== 'kalkVerze');
  const casti = [];
  if (tvar.length) casti.push('identifikátor v nepovoleném tvaru (' + tvar.map(x => x.kde).join(', ')
    + ') — povolená jsou písmena, číslice, tečka, podtržítko a pomlčka');
  if (dupl.length) casti.push('duplicitní id (' + dupl.map(x => x.kde + ' ' + x.id).join(', ') + ')');
  /* Délka se hlásí zvlášť (B45): není to špatný tvar, je to příliš dlouhý
   * text — a člověk má vědět, že stačí zkrátit, ne přepsat znaky. */
  if (delka.length) casti.push('příliš dlouhý text (' + delka.map(x => x.kde).join(', ')
    + ') — nejvýš 200 znaků');
  if (priloha.length) casti.push('přílohu s nepovoleným obsahem (' + priloha.map(x => x.id).join(', ')
    + ') — příloha smí nést jen data souboru');
  /* Typy polí (#340): cesty, ne hodnoty — hodnota může být právě ten skript. */
  if (typ.length) casti.push('hodnotu nesprávného typu (' + typ.slice(0, 5).map(x => x.kde).join(', ')
    + (typ.length > 5 ? ' a další ' + (typ.length - 5) : '')
    + ') — číselné pole nese text, nebo volba není z nabídky');
  /* #560: zrušená volba světlíku — nová „zajistí stavba" nesmí vzniknout. */
  if (zrusena.length) casti.push('zrušenou volbu světlíku „zajistí stavba" (' + zrusena.slice(0, 5).map(x => x.kde).join(', ')
    + ') — od 4. 11. 2026 se volí „bez" (prostor světlíku dozdí stavba); otevřete zakázku znovu, převede se sama');
  /* ER N3: příznak nové kalkulace uložené varianty se nemění. */
  if (kalkVerze.length) casti.push('změnu pravidel výpočtu uložené kalkulace (' + kalkVerze.slice(0, 5).map(x => x.kde).join(', ')
    + ') — kalkulace založená před 24. 11. 2026 počítá postaru a nová podle nových pravidel; jinou verzi výpočtu založte jako novou kalkulaci');
  /* B111: záporná částka, množství nebo hodiny — cesty jako u typů. */
  if (zaporne.length) casti.push('zápornou částku nebo množství (' + zaporne.slice(0, 5).map(x => x.kde).join(', ')
    + (zaporne.length > 5 ? ' a další ' + (zaporne.length - 5) : '')
    + ') — cena, množství ani hodiny nesmějí být záporné; snížení ceny zadejte jako slevu, ta jde přes schvalování');
  if (podProhlubni.length) casti.push('opláštění pod dnem prohlubně (' + podProhlubni.map(x => x.kde).join(', ') + '): '
    + uloPodProhlubniText(podProhlubni));
  /* B96: krok nebo směr obchodního zaokrouhlení mimo nabídku. */
  if (zaokr.length) casti.push('obchodní zaokrouhlení mimo nabídku (' + zaokr.map(x => x.kde).join(', ')
    + ') — krok i směr zaokrouhlení musí být z nabídky v kartě „Obchodní zaokrouhlení"; větší snížení ceny je sleva, ta jde přes schvalování');
  /* B137: rozměr šachty, který nedává smysl. */
  if (rozmer.length) casti.push('rozměr šachty, který nedává smysl (' + rozmer.slice(0, 5).map(x => x.kde).join(', ')
    + (rozmer.length > 5 ? ' a další ' + (rozmer.length - 5) : '')
    + ') — zdvih, šířka, hloubka, rozteč, čistý vstup, šířka rámu a počet sloupků musí být kladné, přejezd a prohlubeň nezáporné, zdvih nejvýš 99 m, u odeslané nabídky zdvih, šířka i hloubka aspoň 0,6 m');
  /* Revize #398: model výpočtu a vyřazené řádky OCK. */
  if (model.length) casti.push('změnu, kterou smí jen administrátor (' + model.slice(0, 5).map(x => x.kde).join(', ')
    + ') — model výpočtu (Model 1 je zmrazený) a řádky kalkulace OCK, které se nepočítají, nastavuje správce');
  return casti.join('; ');
}

/* SKLÁDÁNÍ ZÁLOHY ZE STRÁNEK (#522 Z1, 26. 10. 2026). Server vydává zálohu
 * po stránkách (/api/zaloha?strana=1…, nejvýš ~4 MB na odpověď — Netlify
 * víc nevydá). Stránka nese mapy (zakázky, šablony, zákazníci, podpisy,
 * kniha smazaných) jako dílčí mapy a účty jako dílčí pole; jednozáznamové
 * části a razítko celé. Složený objekt má tvar dřívější celé zálohy.
 * Razítko (porizena, zdroj, kdo, web) platí z PRVNÍ stránky. Čistá funkce:
 * `cil` doplní a vrátí. */
const ULO_ZALOHA_MAPY = ['zakazky', 'sablony', 'zakaznici', 'podpisy', 'smazani'];
const ULO_ZALOHA_RAZITKO = ['porizena', 'zdroj', 'kdo', 'web'];
function uloZalohaSloz(cil, strana) {
  const o = cil && typeof cil === 'object' ? cil : {};
  Object.keys(strana && typeof strana === 'object' ? strana : {}).forEach(k => {
    const v = strana[k];
    if (ULO_ZALOHA_RAZITKO.includes(k)) { if (o[k] === undefined) o[k] = v; return; }
    if (k === 'uzivatele') { o[k] = (Array.isArray(o[k]) ? o[k] : []).concat(Array.isArray(v) ? v : []); return; }
    if (ULO_ZALOHA_MAPY.includes(k)) {
      if (v && typeof v === 'object') o[k] = Object.assign(o[k] && typeof o[k] === 'object' ? o[k] : {}, v);
      else if (o[k] === undefined) o[k] = v;
      return;
    }
    o[k] = v;
  });
  return o;
}

/* HLÍDKA NOČNÍ ZÁLOHY (#152, 24. 9. 2026).
 *
 * Noční funkce (zaloha_nocni) pořizuje otisk databáze sama. Kdyby přestala
 * běžet, nikdo by si toho nevšiml: administrátor při přihlášení dnešní
 * otisk dopořídí sám (onlineZalohaAuto) a přehled záloh pak vypadá zdravě.
 * Hlídá se proto zvlášť NOČNÍ otisk (zdroj „nocni-otisk") — když je
 * poslední starší než 48 hodin, zmeškala se aspoň dvě noci po sobě.
 *
 * Čistá funkce nad souhrny z /api/zaloha_vynuceno (bez dat), `ted`
 * v milisekundách, aby šla zkoušet bez hodin. */
const ULO_NOCNI_ZALOHA_MAX_HODIN = 48;
function uloZalohaHlidka(otisky, ted) {
  const seznam = Array.isArray(otisky) ? otisky : [];
  const cas = o => { const t = Date.parse(o.porizena || o.den || ''); return isFinite(t) ? t : NaN; };
  const nocni = seznam.filter(o => o && o.zdroj === 'nocni-otisk' && isFinite(cas(o)))
    .sort((a, b) => cas(b) - cas(a));
  const posledni = nocni[0] || null;
  if (!posledni) {
    return { posledni: null, hodin: null, stara: true,
      text: 'Noční záloha databáze: mezi ' + seznam.length + ' posledními zálohami není žádná noční. '
        + 'Zkontrolujte v Netlify naplánovanou funkci zaloha_nocni — zálohy pořízené ručně '
        + 'nebo při přihlášení administrátora její výpadek zakrývají.' };
  }
  const hodin = Math.max(0, Math.floor(((+ted || Date.now()) - cas(posledni)) / 3600000));
  const kdy = new Date(cas(posledni)).toLocaleString('cs-CZ');
  const stara = hodin > ULO_NOCNI_ZALOHA_MAX_HODIN;
  return { posledni, hodin, stara,
    text: stara
      ? 'Noční záloha databáze naposledy proběhla ' + kdy + ' — před ' + Math.floor(hodin / 24) + ' dny. '
        + 'Noční funkce zřejmě neběží; zálohy pořízené ručně nebo při přihlášení administrátora to zakrývají. '
        + 'Zkontrolujte v Netlify naplánovanou funkci zaloha_nocni.'
      : 'Poslední noční záloha: ' + kdy + '.' };
}

/* KOPIE ZÁLOH NA DISK GOOGLE (#151 N6, rozhodnutí J. V. 19. 10. 2026).
 *
 * Otisky leží ve stejném Netlify Blobs jako ostrá data — smazání webu by
 * vzalo obojí. Netlify na Disk nedosáhne, proto kopii píše prohlížeč
 * správce do vybrané složky „_Zaloha Netlify DB" (sourozenec složky _DB).
 * Od #554 (J. V. 3. 11. 2026) každý den: po přihlášení správce, jakmile
 * v Netlify leží noční otisk novější než ten v poslední kopii tohoto
 * prostředí (je-li složka vybraná a právo udělené), kdykoli tlačítkem;
 * hlídka varuje, je-li poslední kopie starší než 3 dny (dřív 7 / 14 dní).
 * Od #523 Z2 (26. 10. 2026) je kopie komprimovaná
 * (`otisk_<prostředí>_RRRR-MM-DD_HHMM.json.gz`, #552) a po úspěšné kopii prohlížeč ve složce
 * uklidí staré kopie (src/retence_zaloh.js, kopieDiskUklid v online_ui.js).
 * Čisté funkce nad záznamem ze serveru (GET /api/zaloha_vynuceno →
 * kopieDisk), `ted` v ms. */
const ULO_KOPIE_DISK_SLOZKA = '_Zaloha Netlify DB';
const ULO_KOPIE_DISK_HLIDKA_DNU = 3;   // #554: shodně s ranní kontrolou záloh (dřív 14)
/* JMÉNO KOPIE (#552, J. V. 2. 11. 2026): ostrý i testovací web píšou do téže
 * složky, proto `otisk_<prostředí>_RRRR-MM-DD_HHMM.json(.gz)` — prostředí
 * main | test | jiny hlásí server (odpověď /api/zaloha?zdroj=nocni), čas je
 * pořízení zálohy v Europe/Prague. Rozbor a úklid: src/retence_zaloh.js
 * (RETENCE_ZALOH_DISK_JMENO). Do v2.11.3 bylo jméno otisk_RRRR-MM-DD.json(.gz)
 * a jedna společná posledni_kopie.json — obě prostředí se přepisovala. */
const ULO_KOPIE_DISK_PROSTREDI = ['main', 'test', 'jiny'];
function uloKopieDiskProstredi(p) {
  const x = String(p == null ? '' : p).trim().toLowerCase();
  return ULO_KOPIE_DISK_PROSTREDI.includes(x) ? x : null;
}
/* Den a čas v Europe/Prague: { den: 'RRRR-MM-DD', hhmm: 'HHMM' } nebo null. */
function uloPrahaCas(kdy) {
  const t = kdy instanceof Date ? kdy.getTime() : (typeof kdy === 'number' ? kdy : Date.parse(String(kdy || '')));
  if (!Number.isFinite(t)) return null;
  try {
    const c = {};
    for (const x of new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t))) c[x.type] = x.value;
    if (!c.year || !c.hour) return null;
    return { den: c.year + '-' + c.month + '-' + c.day, hhmm: c.hour + c.minute };
  } catch (e) { return null; }
}
/* BARVA STAVOVÝCH ŘÁDKŮ ZÁLOH (MD-5, J. V. 25. 11. 2026) — Nastavení → Databáze,
 * karta ONLINE DATABÁZE: „Poslední záloha databáze", „Poslední noční záloha",
 * „Poslední kopie záloh na Disku Google".
 *   zelená   = záloha je a je v pořádku: stáří ≤ ULO_ZALOHA_OK_HODIN a bez chyby;
 *   oranžová = problém (starší než ULO_ZALOHA_OK_HODIN nebo hlášená chyba /
 *              nepořízená kopie), stáří nejvýš ULO_ZALOHA_CERVENA_DNU dní;
 *   červená  = záloha / kopie chybí, nebo je starší než ULO_ZALOHA_CERVENA_DNU dní.
 * Barva není jediný nosič informace — `stitek` je krátký text na začátek řádku.
 * `kdy` = ISO čas (nebo jen den RRRR-MM-DD = půlnoc v Europe/Prague), `ted` v ms. */
const ULO_ZALOHA_OK_HODIN = 36;
const ULO_ZALOHA_CERVENA_DNU = 5;
function uloZalohaCas(kdy) {
  if (typeof kdy === 'number') return Number.isFinite(kdy) ? kdy : NaN;
  const x = String(kdy == null ? '' : kdy).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(x)) {
    const t = Date.parse(x + 'T00:00:00Z');
    const p = Number.isFinite(t) ? uloPrahaCas(t) : null;   // UTC půlnoc → 01:00 (SEČ) / 02:00 (SELČ) v Praze
    return p ? t - parseInt(p.hhmm.slice(0, 2), 10) * 3600000 : t;
  }
  return x ? Date.parse(x) : NaN;
}
function uloZalohaBarva(kdy, ted, chyba) {
  const t = uloZalohaCas(kdy);
  if (!Number.isFinite(t)) return { barva: 'cervena', hodin: null, stitek: 'Chybí — zkontrolujte' };
  const ms = Math.max(0, (Number.isFinite(+ted) && ted !== null ? +ted : Date.now()) - t);
  const hodin = Math.floor(ms / 3600000), dnu = Math.floor(hodin / 24);
  const pred = hodin < 48 ? 'před ' + hodin + ' h' : 'před ' + dnu + ' dny';
  if (ms > ULO_ZALOHA_CERVENA_DNU * 86400000) return { barva: 'cervena', hodin, stitek: 'Stará (' + pred + ') — zkontrolujte' };
  if (ms > ULO_ZALOHA_OK_HODIN * 3600000) return { barva: 'oranzova', hodin, stitek: 'Starší (' + pred + ') — zkontrolujte' };
  if (chyba) return { barva: 'oranzova', hodin, stitek: 'Chyba — zkontrolujte' };
  return { barva: 'zelena', hodin, stitek: 'V pořádku (' + pred + ')' };
}
/* `den` = den nočního otisku (klíč v Blobs; jinak dnešek v Praze), `prostredi`
 * ze serveru, `kdy` = čas pořízení zálohy (noční otisk: porizena). Bez platného
 * prostředí jméno nevznikne (vrací '') — kopie se pak nezapíše. */
function uloKopieDiskJmeno(den, gzip, prostredi, kdy) {
  const p = uloKopieDiskProstredi(prostredi);
  if (!p) return '';
  const cas = uloPrahaCas(kdy == null ? Date.now() : kdy) || uloPrahaCas(Date.now());
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(den || '')) ? String(den) : cas.den;
  return 'otisk_' + p + '_' + d + '_' + cas.hhmm + '.json' + (gzip ? '.gz' : '');
}
/* Záznam o poslední kopii na Disku — jeden pro každé prostředí (#552). */
function uloKopieDiskPosledniJmeno(prostredi) {
  const p = uloKopieDiskProstredi(prostredi);
  return p ? 'posledni_kopie_' + p + '.json' : '';
}
/* NEJNOVĚJŠÍ NOČNÍ OTISK v přehledu záloh (GET /api/zaloha_vynuceno →
 * otisky: { den, porizena, zdroj }) — { den: 'RRRR-MM-DD', t } nebo null.
 * Vynucené otisky (ruční, při přihlášení, před obnovou) se nepočítají: na
 * Disk jde noční otisk (/api/zaloha?zdroj=nocni). */
function uloKopieDiskNocni(otisky) {
  let nej = null;
  for (const o of (Array.isArray(otisky) ? otisky : [])) {
    if (!o || o.zdroj !== 'nocni-otisk') continue;
    const den = String(o.den || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(den)) continue;
    const t = Date.parse(o.porizena || den);
    if (!nej || den > nej.den || (den === nej.den && t > nej.t)) nej = { den, t: isFinite(t) ? t : NaN };
  }
  return nej;
}
/* `prostredi` (#552) = prostředí tohoto webu ze serveru; záznam kopie JINÉHO
 * prostředí se bere jako žádná kopie (hláška ukazuje jen vlastní kopii),
 * starý záznam bez prostředí platí (na webu ho psal jen ten web).
 *
 * KDY KOPÍROVAT (#554, J. V. 3. 11. 2026 — kopie každý den): `potreba`, když
 * v Netlify leží noční otisk NOVĚJŠÍ, než jaký nese poslední kopie tohoto
 * prostředí (`otisky` = přehled záloh ze serveru). Porovnává se den otisku
 * (`kopie.otisk`), ne stáří kopie: s intervalem „1 den" podle
 * floor((ted − kdy) / 24 h) by se ráno po včerejší odpolední kopii nic
 * nezkopírovalo, přestože v noci vznikl nový otisk. Kopie bez dne otisku
 * (aktuální stav, když noční chyběl) se porovná časem: noční otisk pořízený
 * po ní = kopírovat. Žádný nový noční otisk (noční záloha neproběhla) →
 * nekopírovat; to hlásí hlídka noční zálohy (uloZalohaHlidka). Žádná vlastní
 * kopie → kopírovat. `nocni` ve výsledku = den nejnovějšího nočního otisku. */
function uloKopieDiskStav(kopie, ted, prostredi, otisky) {
  const p = uloKopieDiskProstredi(prostredi);
  if (kopie && p && kopie.prostredi !== undefined && kopie.prostredi !== p) kopie = null;
  const kde = p ? ' (prostředí ' + p + ')' : '';
  const t = kopie && Date.parse(kopie.kdy || '');
  const nocni = uloKopieDiskNocni(otisky);
  if (!kopie || !isFinite(t)) {
    return { dnu: null, potreba: true, stara: true, nocni: nocni ? nocni.den : null,
      text: 'Kopie záloh na Disku Google' + kde + ' (složka „' + ULO_KOPIE_DISK_SLOZKA + '") zatím žádná není. '
        + 'Pořiďte ji tlačítkem „Zkopírovat zálohu na Disk teď".' };
  }
  const dnu = Math.max(0, Math.floor(((+ted || Date.now()) - t) / 86400000));
  const stara = dnu > ULO_KOPIE_DISK_HLIDKA_DNU;
  const kdy = new Date(t).toLocaleString('cs-CZ');
  const denKopie = /^\d{4}-\d{2}-\d{2}$/.test(String(kopie.otisk || '')) ? String(kopie.otisk) : '';
  const potreba = !!nocni && (denKopie ? nocni.den > denKopie : (isFinite(nocni.t) && nocni.t > t));
  /* #577 AS (J. V. 10. 11. 2026): noční kopii dělá skript Google Apps Script
   * (záznam se zdrojem „skript", potvrzený tokenem). Když skript kopii
   * nejnovějšího nočního otisku potvrdil, `potreba` je false — prohlížeč
   * kopii nedělá ani nestraší. Hláška říká, kdo kopii pořídil. */
  const skript = kopie.zdroj === 'skript' || kopie.potvrzeno === 'token-skript';
  if (skript) return { dnu, potreba, stara, skript, nocni: nocni ? nocni.den : null,
    text: stara
      ? 'Kopie záloh na Disku Google' + kde + ' je stará ' + dnu + ' dní (naposledy ' + kdy + ', ' + String(kopie.soubor || '') + ', skript). '
        + 'Noční kopii dělá skript Google Apps Script — zkontrolujte e-mail o chybě a spouštěč na script.google.com '
        + '(návod podklady/NAVOD_ZALOHA_APPS_SCRIPT.md); zálohu záloh pořídíte tlačítkem „Zkopírovat zálohu na Disk teď".'
      : 'Poslední kopie na Disku' + kde + ': ' + kdy + ' (' + String(kopie.soubor || '') + ') (skript).' };
  return { dnu, potreba, stara, skript: false, nocni: nocni ? nocni.den : null,
    text: stara
      ? 'Kopie záloh na Disku Google' + kde + ' je stará ' + dnu + ' dní (naposledy ' + kdy + ', ' + String(kopie.soubor || '') + '). '
        + 'Kopie se dělá každý den sama po přihlášení správce, jen v prohlížeči s vybranou složkou „' + ULO_KOPIE_DISK_SLOZKA
        + '" a povoleným zápisem — jinak ji pořiďte tlačítkem „Zkopírovat zálohu na Disk teď".'
      : 'Poslední kopie záloh na Disku Google' + kde + ': ' + kdy + ' (' + String(kopie.soubor || '') + ').' };
}

/* POJISTKA RETENCE (K3-N13, rozhodnutí J. V. 20. 10. 2026; #523 Z2
 * 26. 10. 2026). Noční funkce přeskočí mazání starých otisků, když nový
 * noční otisk nese proti předchozímu méně dat (velikost < 90 %, zakázek či
 * účtů < 95 %, šablon či podpisů méně — src/retence_zaloh.js); totéž hlásí
 * prohlížeč, když je kopie na Disku menší než předchozí. Záznam ze serveru
 * (GET /api/zaloha_vynuceno → retenceVarovani) hlídka ukazuje, DOKUD ho
 * správce nepotvrdí tlačítkem „Úbytek byl záměrný" — do #523 zhasla sama po
 * 30 dnech, teď mazání stojí bez časového omezení (pokyn J. V.). Vrací null
 * nebo { dnu, text }. */
function uloRetenceVarovani(v, ted) {
  if (v === null || v === undefined) return null;
  /* #529 (postřeh T1 #528): záznam, který není objekt (poškozený), drží
   * retenci na serveru i úklid Disku — dřív tu mlčel (fail-open). */
  if (typeof v !== 'object' || Array.isArray(v))
    return { dnu: 0, poskozeny: true, dalsi: 0, text: 'Pozor: záznam varování pojistky záloh je poškozený (nejde přečíst). '
      + 'Mazání starých záloh v Netlify i na Disku proto stojí. Zkontrolujte, že se data neztratila, a záznam potvrďte '
      + 'tlačítkem „Úbytek byl záměrný" — potvrdit ho může jen hlavní správce svým heslem.' };
  /* K4-N13 (O11): potvrzený úbytek už nesvítí — retence zase maže.
   * O-K9 #527 (K9-S2): nepotvrzená další varování (`dalsi`) za ním ano —
   * server je po potvrzení posune na místo nejstaršího. */
  const dalsi = Array.isArray(v.dalsi) ? v.dalsi.filter(x => x && typeof x === 'object').length : 0;
  if (v.potvrzeno) return null;
  /* K9-N2: záznam bez platného data retenci drží (server), proto svítí taky */
  const t = Date.parse(typeof v.kdy === 'string' ? v.kdy : '');
  const dnu = isFinite(t) ? Math.max(0, Math.floor(((+ted || Date.now()) - t) / 86400000)) : 0;
  const pocty = (a, b) => [a && b && a.pocetZakazek !== b.pocetZakazek ? 'zakázek ' + (+a.pocetZakazek || 0) + ' → ' + (+b.pocetZakazek || 0) : '',
    a && b && a.pocetUctu !== b.pocetUctu ? 'účtů ' + (+a.pocetUctu || 0) + ' → ' + (+b.pocetUctu || 0) : ''].filter(Boolean).join(', ');
  const co = typeof v.text === 'string' && v.text ? v.text
    : 'noční záloha ' + String(v.den || '') + ' nese proti ' + String(v.predchozi || '') + ' méně dat (' + pocty(v.pred, v.nove) + ')';
  return { dnu, text: 'Pozor: ' + co + '. Mazání starých záloh v Netlify i na Disku stojí, dokud úbytek nepotvrdíte tlačítkem '
    + '„Úbytek byl záměrný"' + (dnu > 0 ? ' (stojí už ' + dnu + (dnu === 1 ? ' den' : dnu < 5 ? ' dny' : ' dní') + ')' : '') + '. Zkontrolujte, jestli se data neztratila — '
    + 'starší zálohy jsou pro obnovu k dispozici (Obnovit ze zálohy…).'
    + (dalsi ? ' Po potvrzení čeká ještě ' + dalsi + (dalsi === 1 ? ' další varování' : dalsi < 5 ? ' další varování' : ' dalších varování')
      + ' — potvrzují se postupně od nejstaršího.' : ''), dalsi };
}

/* ============================================================
 * VÍC ŠACHET V NABÍDCE NA SERVERU (VS #570, E1 = #591, 10. 11. 2026)
 *
 * Funkce je ZKUŠEBNÍ a stojí za vypínačem správce (rozhodnutí J. V.
 * 10. 11. 2026): server ho čte z úložiště programu (klíč `funkce`,
 * /api/funkce), výchozí VYPNUTO. Pravidla:
 *   – vypnuto (R21, J. V. 10. 11. 2026): šachtová část varianty (`ock.dalsi`,
 *     `ock.ks`, `ock.nazev`) se nesmí změnit proti uložené verzi — nová
 *     zakázka nebo varianta s víc šachtami, přidání, úprava i smazání šachty
 *     → 409. Zakázka, která víc šachet UŽ MÁ, se dál počítá a tiskne podle dat
 *     (vypnutí nemění cenu uložené nabídky) a ostatní změny včetně zámku po
 *     tisku se uloží. Zakázka bez víc šachet = dnešní chování;
 *   – tvar `ock.dalsi` / `ock.ks` / `ock.nazev` (vsTvarProblemy): ≤ 10 variant
 *     šachet (R10), ks celé číslo 1–20, název ≤ 80 znaků — jinak by šlo
 *     poslat zakázku s tisíci šachet a zahltit výpočet;
 *   – víc šachet jen v Modelu 2 (R3);
 *   – 409, když uložená verze varianty další šachty MÁ a posílaná klíč
 *     `dalsi` vůbec nenese (starší otevřená karta prohlížeče by je zahodila).
 *     Vědomé smazání šachet posílá prázdné pole `dalsi: []`.
 * Zadání šachet 2+ prověří volající (zakazka_kontrola.mjs) TÝMIŽ kontrolami
 * jako šachtu 1 přes vsRozvinZakazku (vice_sachet.js).
 * Vrací { status, chyba } nebo null.
 * ============================================================ */
function uloVsVarianty(zak) {
  return (zak && Array.isArray(zak.varianty)) ? zak.varianty.filter(v => v && v.data && v.data.ock && typeof v.data.ock === 'object') : [];
}
function uloVsMaData(zak) {
  return typeof vsMaData === 'function' && uloVsVarianty(zak).some(v => vsMaData(v.data.ock));
}
const ULO_VS_VYPNUTO = 'Zakázka má víc šachet — funkce je v Nastavení vypnutá. Šachty (počet variant, kusy, '
  + 'názvy a zadání dalších šachet) teď nejde měnit; zapnout je může administrátor (Nastavení → Zkušební funkce).';
/* Šachtová část varianty pro porovnání s uloženou verzí ('' = jedna šachta). */
function uloVsPodpis(v) {
  const o = v && v.data && v.data.ock;
  if (!o || typeof vsMaData !== 'function' || !vsMaData(o)) return '';
  return JSON.stringify({ nazev: o.nazev, ks: o.ks, dalsi: o.dalsi });
}
function uloVsProblemy(zak, stara, opts) {
  const o = opts || {};
  if (!o.zapnuto) {
    /* Uložená verze přes tutéž migraci jako příchozí (N43) — jinak by nový
     * klíč doplněný importem vypadal jako změna šachty. */
    let st = stara;
    if (st && typeof o.importuj === 'function') { try { st = o.importuj(JSON.parse(JSON.stringify(st))); } catch (e) { st = stara; } }
    const ulozene = new Map(uloVsVarianty(st).map(v => [String(v.id), uloVsPodpis(v)]));
    for (const v of uloVsVarianty(zak)) {
      if (uloVsPodpis(v) !== (ulozene.get(String(v.id)) || '')) return { status: 409, chyba: ULO_VS_VYPNUTO };
      ulozene.delete(String(v.id));
    }
    return null;
  }
  if (typeof vsTvarProblemy !== 'function') return null;
  const popis = v => (v.nazev ? '„' + String(v.nazev).slice(0, 60) + '"' : String(v.id || ''));
  for (const v of uloVsVarianty(zak)) {
    const p = vsTvarProblemy(v.data.ock);
    if (p.length) {
      const limit = p.some(x => x.duvod === 'limit');
      return { status: 400, chyba: 'Varianta ' + popis(v) + ': ' + (limit
        ? 'víc šachet, než dovoluje limit (nejvýš ' + VS_VARIANT_MAX + ' variant šachet).'
        : 'neplatný údaj víc šachet (' + p.slice(0, 3).map(x => x.kde).join(', ')
          + ') — počet kusů celé číslo 1–' + VS_KS_MAX + ', název nejvýš ' + VS_NAZEV_MAX + ' znaků.') };
    }
    if (v.data.ock.fixes === false && vsMaData(v.data.ock))
      return { status: 400, chyba: 'Varianta ' + popis(v) + ': víc šachet počítá jen Model 2 — přepněte variantu na Model 2.' };
  }
  const nove = new Map(uloVsVarianty(zak).map(v => [String(v.id), v]));
  for (const sv of uloVsVarianty(stara)) {
    if (!Array.isArray(sv.data.ock.dalsi) || !sv.data.ock.dalsi.length) continue;
    const v = nove.get(String(sv.id));
    if (v && v.data.ock.dalsi === undefined)
      return { status: 409, chyba: 'Uložení by zahodilo další šachty varianty ' + popis(sv)
        + ' — nejspíš je otevřená ve starší verzi aplikace. Obnovte stránku (Ctrl+F5) a zakázku načtěte znovu.' };
  }
  return null;
}

if (typeof module !== 'undefined')
  module.exports = { uloTypyOplBez, uloZalohaBarva, uloZalohaCas, ULO_ZALOHA_OK_HODIN, ULO_ZALOHA_CERVENA_DNU, uloVsProblemy, uloVsMaData, ULO_VS_VYPNUTO, uloZalohaSloz, ULO_MUSTKY_MAX, ULO_MUSTKY_TEXT, ULO_MUSTKY_VOLBY, ULO_MUSTKY_KLICE, ULO_TYPY_HLAVICKA, uloRetenceVarovani, uloPodProhlubniText, ULO_ODM_TOL, ULO_REJSTRIK_ADRESA_MAX, uloRejstrikAdresa, uloTypyProblemy, ULO_VYPLN_DVERI, uloProVarianty, uloGlobal, uloZaporneVZadani, uloZaporneProblemy, ULO_ZADANI_BEZ_ZAPORU, ULO_ZADANI_MIMO_JADRO, ULO_HODINY_N56, uloCisloJadro, uloRozmeryVZadani, uloRozmeryProblemy, uloModelProblemy, uloZaokrVadne, uloZaokrProblemy, uloCenikProblemy, uloCenikProblemyText, ULO_VYCTY, uloPrilohaDataBezpecna, uloZalohaHlidka, ULO_NOCNI_ZALOHA_MAX_HODIN, uloKopieDiskStav, uloKopieDiskJmeno, uloKopieDiskProstredi, uloKopieDiskPosledniJmeno, uloPrahaCas, ULO_KOPIE_DISK_PROSTREDI, ULO_KOPIE_DISK_SLOZKA, ULO_KOPIE_DISK_HLIDKA_DNU, uloKopieDiskNocni, uloZamekRazitkaDrz, ULO_PRIPONA, ULO_REJSTRIK_SOUBOR, ULO_SCHEMA, ULO_PROBLEMY,
                     uloNorm, uloSlova, uloCisloVyplneno, uloKlicSouboru,
                     uloJmenoSouboru, uloJeZakazkovySoubor,
                     ULO_HLAVICKA_POLE, uloHlavickaChybi, uloHlavickaVyplnena, uloMaCislo, uloUlozeniStav,
                     uloCasHhMm,
                     ULO_ZALOHA_STARI_DNI, uloZalohaStariDni, uloZalohaRozhodni, uloZalohaOdeslana,
                     uloZalohaSmiPrepsat,
                     uloRazitkoNove, uloRazitko, uloKolize,
                     uloRejstrikZaznam, uloRejstrikNormalizuj, uloRejstrikSloucit, uloRejstrikSachty, uloRejstrikSachtyTvar, uloRejstrikSachtyText,
                     uloRejstrikZakaznici, uloRejstrikZakazniciTvar, uloRejstrikZakazniciText,
                     uloDruhZakazky, uloObchodnik,
                     uloRejstrikOdeber, uloRejstrikSerad, uloHledej, uloRejstrikBezAdresy, ULO_ADRESY_DAVKA,
                     uloRejstrikCtrlDny, uloRejstrikBezDnu, ULO_REJSTRIK_DNY_MAX,
                     uloZamekKlic, uloPocetOdemceni, uloKontrolaZamku, uloProblemPopis,
                     uloOdemceniPribylo, ULO_ID_TVAR, uloIdBezpecne, uloIdProblemy,
                     uloIdProblemyText, uloKidProblemyProgramu };
