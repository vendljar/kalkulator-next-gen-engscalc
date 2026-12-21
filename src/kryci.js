/* ============================================================
 * KRYCÍ LIST ZAKÁZKY – datový model (jeden zdroj pravdy)
 * Používá jej záložka Krycí list (kryci_ui.js) i generování do Wordu.
 * Každé pole má příslušnost k verzi: 'bo' (Backoffice) a/nebo 'techdata'
 * (Technické oddělení) – dle vzoru „..._BOvsTECH.xlsx". Word se generuje
 * VŽDY v obou verzích. Hodnota pole: ruční přepis > prefill > výchozí.
 * ============================================================ */

/* ---------- kdo nabídku vypracoval (#146) ----------
 * Přihlášený obchodní technik má přednost před firemními údaji; jeho profil
 * (titul, jméno, telefon) žije v modulu zpracovatel.js. Guard `typeof` je tu
 * kvůli Node testům a starším sestavením, kde modul nemusí být načtený –
 * tam se chová všechno jako dřív, tedy podle Nastavení → Firma. */
function kryciObchodnikJmeno(f) {
  return typeof zpracovatelJmenoProKryci === 'function'
    ? zpracovatelJmenoProKryci(f) : firmaHodnota(f, 'zpracoval');
}
function kryciObchodnikKontakt(f) {
  return typeof zpracovatelKontaktProKryci === 'function'
    ? zpracovatelKontaktProKryci(f)
    : [firmaHodnota(f, 'zpracoval'), firmaHodnota(f, 'zpracovalTelefon'),
       firmaHodnota(f, 'zpracovalEmail')].filter(Boolean).join(', ');
}

/* PLATEBNÍ PODMÍNKY Z FIRMY (#367 fáze 2, 19. 10. 2026). Výchozí hodnoty
 * platebních polí (splatnost, záloha a splátky, zádržné, záruka, pokuty,
 * limit) už v tomhle souboru nejsou — nese je Nastavení → Firma
 * (NAST.firma.podminky) a jediná továrna pro prázdné Nastavení je
 * PODMINKY_VYCHOZI v podminky.js. V prohlížeči je modul globální, v Node se
 * načte vedle (vzor firmaPlanModul). */
function kryciPodm() {
  if (typeof PODMINKY !== 'undefined') return PODMINKY;
  return (typeof require === 'function') ? require('./podminky.js').PODMINKY : null;
}
function kryciPodmEf(firma) {
  const f = firma !== undefined ? firma : ((typeof firmaAktualni === 'function') ? firmaAktualni() : {});
  return kryciPodm().podminkyEf(f);
}
const KRYCI_PODM_TOVARNA = kryciPodm().podminkyEf({});
/* Podmínky pro TISK varianty (K3-N2, rozhodnutí J. V. 20. 10. 2026): zamčená
 * varianta se snímkem (`data.kryci.zmrazenoPodminky`, kryciZmrazPodminky)
 * tiskne věty platebního kalendáře a díly vět SoD z doby odeslání; bez
 * snímku (zamčená před v20.10.2) a nezamčená = aktuální Firma. */
function kryciPodmEfVarianty(varianta) {
  const d = varianta && varianta.data;
  const snimek = varianta && varianta.zamek && varianta.zamek.zamceno && d && d.kryci && d.kryci.zmrazenoPodminky;
  const f = (typeof firmaAktualni === 'function') ? firmaAktualni() : {};
  return snimek ? kryciPodm().podminkyEfZmrazene(f, snimek) : kryciPodm().podminkyEf(f);
}

/* Nabídka sazeb smluvní pokuty (10. 8. 2026). První hodnota je předvyplněná.
 * Sdílí ji krycí list OCK i PROJ, aby se sazby nerozešly mezi dvěma seznamy.
 * Od #367 (19. 10. 2026) je to jen znění továrny — pole krycího listu berou
 * číselník z Firmy (kryciPokutySazby). */
const KRYCI_POKUTY = KRYCI_PODM_TOVARNA.sazbyPokut.slice();
function kryciPokutySazby(firma) { return kryciPodmEf(firma).sazbyPokut; }

/* Nabídka záloh (12. 8. 2026, rozhodnutí J. V.: „vybírání zálohy by mělo
 * fungovat z rolovacího seznamu"). U výtahové šachty nese každá volba i
 * milník, ke kterému se záloha váže — v podmínkách nestačí procento, musí
 * být jasné, kdy se fakturuje. Poslední volbu („jiné znění…") přidává
 * rozbalovátko samo, takže vlastní dohoda jde zapsat vždycky. */
const KRYCI_ZALOHY = kryciPodm().podminkyZalohyVolby(KRYCI_PODM_TOVARNA);   // znění továrny (#367)

/* Způsob fakturace OCK (P10.5, 29. 9. 2026). */
const KRYCI_FAKTURACE = ['Po milnících', 'Měsíční'];
const KRYCI_FAKTURACE_STARY_VYCHOZI = 'Náš standard / měsíční';

/* Limit smluvních pokut (12. 8. 2026). Do té doby volné pole s jediným
 * předvyplněným zněním. Obě varianty se v praxi používají a pletly se —
 * rozdíl mezi „UPLATNĚN" a „NEUPLATNĚN" je jedno slovo a znamená opak.
 * Výchozí je uplatněný limit: strop odpovědnosti chrání nás, ne zákazníka,
 * a vypustit ho má být vědomé rozhodnutí. */
const KRYCI_LIMIT_POKUT = kryciPodm().podminkyLimitVolby(KRYCI_PODM_TOVARNA);   // znění továrny (#367)
function kryciLimitVolby(firma) { return kryciPodm().podminkyLimitVolby(kryciPodmEf(firma)); }

/* Druh stavby v místě plnění smlouvy o dílo realizace (rozhodnutí J. V.
 * 1. 10. 2026, Q3): věta šablony „Místem provádění díla je
 * {{SOD_MISTO_PLNENI_DRUH}} na adrese {{ADRESA}}". Bez předvyplnění — druh
 * stavby zná jen obchodník; rozbalovátko přidá „jiné znění…" samo. */
const KRYCI_MISTO_PLNENI = ['bytový dům', 'rodinný dům', 'administrativní budova'];
/* Režim DPH ve smlouvě o dílo realizace (rozhodnutí J. V. 18. 10. 2026).
 * Pořadí = klíče SOD_DPH_REZIMY v sod.js. Výchozí podle DIČ objednatele
 * (kryciDphRezimVychozi, B189 — rozhodnutí J. V. 19. 10. 2026, V7-N2 —
 * rozhodnutí J. V. 20. 10. 2026: „zadej v ČR primárně přenesenou daňovou
 * povinnost a obchodník si může měnit"; otázka pro účetní se neřeší):
 *   DIČ CZ…   → přenesená daňová povinnost (tuzemsko, § 92e ZDPH) — jako
 *               šablona v2, kde byla natvrdo,
 *   bez DIČ   → taky přenesená daňová povinnost (tuzemsko) — do v20.10.5
 *               česká DPH; u nepodnikatele ji obchodník přepne sám,
 *   jiné DIČ  → BEZ výchozí volby (EU i mimo EU): u prací na stavbě rozhoduje
 *               místo stavby, ne DIČ — obchodník vybere sám a smlouva bez
 *               volby nevznikne (sodDphZabrana v sod.js).
 * Ruční volba má vždy přednost (kryciHodnota, ↺ vrátí výchozí); uložená
 * volba se nemění. */
const KRYCI_DPH_REZIMY = ['česká DPH v zákonné sazbě', 'přenesená daňová povinnost (tuzemsko)',
  'reverse charge EU (zákazník z jiného státu EU)'];
/* Země objednatele: zakázka nemá pole státu, pozná se z předpony DIČ
 * objednatele (formát VIES — CZ…, DE…, EL… pro Řecko). Seznam států EU
 * zůstává pro ostatní moduly; výchozí volbu od B189 neurčuje. */
const KRYCI_EU_DIC = ['AT', 'BE', 'BG', 'CY', 'DE', 'DK', 'EE', 'EL', 'ES', 'FI', 'FR', 'HR', 'HU', 'IE', 'IT',
  'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK'];
function kryciDphRezimVychozi(zak) {
  const dic = String((zak && zak.dic) || '').replace(/\s/g, '').toUpperCase();
  if (!dic) return KRYCI_DPH_REZIMY[1];   // V7-N2: bez DIČ jako tuzemsko
  return dic.slice(0, 2) === 'CZ' ? KRYCI_DPH_REZIMY[1] : '';
}

/* Datum tisku pro předvyplnění pole „Dne" (20. 8. 2026). Formát YYYY-MM-DD,
 * protože pole je typu date; ruční přepis má přednost jako u všech prefillů.
 * MD-4 (J. V. 25. 11. 2026): den v Europe/Prague (zamekDenPraha, jako datum
 * nabídky DT #745), ne den v pásmu prohlížeče. Bez zamek.js den prohlížeče. */
function kryciDnesIso() {
  if (typeof zamekDenPraha === 'function') return zamekDenPraha();
  const d = new Date();
  const dva = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + dva(d.getMonth() + 1) + '-' + dva(d.getDate());
}
/* „Dne" krycího listu = datum cenové nabídky (DT #745, J. V. 24. 11. 2026):
 * neodeslaná den tisku v Europe/Prague, odeslaná den odeslání
 * (nabidkaDatum). Zámek před DT (bez `datumNabidky`) beze změny: dnešní
 * den — u zámků od 29. 9. 2026 má stejně přednost zmrazená hodnota. */
function kryciDatumNabidky(c) {
  const v = c && c.varianta;
  const z = v && v.zamek;
  if (typeof nabidkaDatum !== 'function'
    || (z && z.zamceno && !(typeof zamekDatumPlatne === 'function' && zamekDatumPlatne(z.datumNabidky))))
    return kryciDnesIso();
  return nabidkaDatum(c.zak, v) || kryciDnesIso();
}

const KRYCI_SEKCE = [
  { sekce: 'Základní údaje', pole: [
    /* KL-4: obchodníka aplikace zná – od 5. 8. 2026 je to přihlášený uživatel
     * (#146), takže krycí list ukazuje téhož člověka jako cenová nabídka.
     * Bez přihlášení (offline) platí dál Nastavení → Firma. Ruční přepis
     * zůstává (↺ vrátí automatiku). */
    { id: 'obchodnik', label: 'Jméno obchodníka', verze: ['bo', 'techdata'], prefill: c => kryciObchodnikJmeno(c.firma), src: 'přihlášený uživatel / Nastavení → Firemní údaje' },
    { id: 'nazevAkce', label: 'Název akce', verze: ['bo', 'techdata'], bind: 'ZAK.nazevAkce', prefill: c => c.zak.nazevAkce, src: 'hlavička kalkulace' },
    { id: 'cisloCN', label: 'Číslo nabídky (CN)', verze: ['bo', 'techdata'], bind: 'ZAK.cislo',
      /* varianta ≥ 2 nese příponu .N (19. 8. 2026) */
      prefill: c => (typeof cisloSVariantou === 'function' ? cisloSVariantou(c.zak, c.varianta) : c.zak.cislo),
      src: 'hlavička kalkulace' },
    /* Číslo smlouvy o dílo realizace (zadání J. V. 15. 10. 2026, v15.10.9).
     * Od v17.10.2 (#366) předvyplněné NÁVRHEM z čísla nabídky (CN → SOD,
     * sodCisloNavrh); ruční přepis má přednost, ↺ vrátí návrh. Sekce není
     * v KRYCI_NABIDKA_SEKCE, takže se dá doplnit i po odeslání nabídky;
     * tisk SoD ho zamkne a návrh opíše do dat (kryciZmrazSod). Ve smlouvě
     * plní {{SOD_CISLO_SMLOUVY}}, prázdné pole nechá symbol vidět. */
    { id: 'cisloSod', pismenoZakaznika: true, label: 'Číslo SoD', verze: ['bo', 'techdata'], src: 'návrh z čísla nabídky', sod: 'SOD_CISLO_SMLOUVY',
      prefill: c => (typeof sodCisloNavrh === 'function'
        ? sodCisloNavrh(typeof cisloSVariantou === 'function' ? cisloSVariantou(c.zak, c.varianta) : c.zak.cislo) : '') },
    { id: 'adresaStavby', label: 'Adresa stavby', verze: ['bo', 'techdata'], bind: 'ZAK.adresa', prefill: c => c.zak.adresa, src: 'hlavička kalkulace' },
    /* KL-2: jen část OCK po slevě. Projekce má vlastní krycí list PROJ. */
    { id: 'hodnotaBezDph', label: 'Hodnota zakázky bez DPH', verze: ['bo', 'techdata'], prefill: c => c.hodnota, src: 'z nabídky OCK (po slevě)' },
    { id: 'priplatkyNabidka', label: 'Příplatky v nabídce', verze: ['bo', 'techdata'], prefill: c => c.priplatky, src: 'z nabídky' },
    /* RUČNÍ POLOŽKY V CENĚ (dávka RP, J. V. 23. 11. 2026, bod 5): počet –
     * název, množství jednotka, cena s marží (sekce kalkulace). `jenKdyz`:
     * řádek jen u zakázky, která ruční položku má — krycí listy ostatních
     * zakázek zůstávají beze změny. */
    { id: 'rucniPolozky', label: 'Ruční položky v ceně', verze: ['bo', 'techdata'], prefill: c => c.rucniText,
      jenKdyz: c => !!(c && c.rucniText), mimoPipedrive: true, src: 'z kalkulace OCK' },
    /* #447 C6 (21. 10. 2026): příplatky, které zákazník z odeslané nabídky
     * objednal (zaškrtávají se u Smlouvy o dílo níž, src/objednane.js). */
    /* `nezmrazovat` (K31-N1, #447 C6, 22. 10. 2026): objednané příplatky se
     * zapisují až k ODESLANÉ (zamčené) variantě (objNastav). Zmrazení P9.5
     * při tisku nabídky do 22. 10. opsalo „nic objednáno" a krycí list ho
     * u každé odeslané nabídky ukazoval dál, i když zákazník objednal (SoD
     * i objText počítaly správně). S příznakem se pole nezmrazuje a u starších
     * zámků se zmrazená hodnota nečte (kryciHodnota) — data se nepřepisují. */
    { id: 'priplatkyObjednane', label: 'Objednané příplatky', verze: ['bo', 'techdata'], prefill: c => c.objednane, src: 'Smlouva o dílo — objednáno zákazníkem', nezmrazovat: true },
  ] },
  /* SET-3 – firemní údaje se doplní automaticky z Nastavení → Firma;
   * ruční přepis v krycím listu je možný (např. jiná fakturační adresa). */
  { sekce: 'Dodavatel (naše firma)', pole: [
    { id: 'dodNazev', label: 'Zhotovitel', verze: ['bo', 'techdata'], prefill: c => firmaHodnota(c.firma, 'nazev'), src: 'Nastavení → Firemní údaje' },
    { id: 'dodIcoDic', label: 'IČO / DIČ zhotovitele', verze: ['bo'], prefill: c => firmaIcoDic(c.firma), src: 'Nastavení → Firemní údaje' },
    { id: 'dodSidlo', label: 'Sídlo zhotovitele', verze: ['bo'], prefill: c => firmaSidlo(c.firma), src: 'Nastavení → Firemní údaje' },
    { id: 'dodBanka', label: 'Bankovní spojení zhotovitele', verze: ['bo'], prefill: c => firmaBankaRadek(c.firma), src: 'Nastavení → Firemní údaje' },
    { id: 'dodKontakt', label: 'Kontakt na zhotovitele (telefon, e-mail)', verze: ['bo', 'techdata'], prefill: c => [firmaHodnota(c.firma, 'telefon'), firmaHodnota(c.firma, 'email')].filter(Boolean).join(', '), src: 'Nastavení → Firemní údaje' },
    { id: 'dodZpracoval', label: 'Nabídku vypracoval', verze: ['bo', 'techdata'], prefill: c => kryciObchodnikKontakt(c.firma), src: 'přihlášený uživatel / Nastavení → Firemní údaje' },
  ] },
  /* Terminologie (20. 8. 2026, zadání J. V.): v APLIKACI se všude říká
   * ZÁKAZNÍK. „Objednatel" je pojem smluvní a zůstává jen v dokumentech
   * a v symbolech šablon ({{OBJEDNATEL_…}}), kde ho vyžaduje právní text.
   *
   * Bankovní a rejstříkové údaje jsou od 20. 8. součástí TÉTO sekce, ne
   * vlastního předělu — patří k identifikaci zákazníka a samostatný nadpis
   * jen roztrhal jednu myšlenku na dvě obrazovky. */
  { sekce: 'Zákazník (smluvní partner)', pole: [
    { id: 'jmenoPrijmeni', label: 'Jméno a příjmení kontaktu', zakaznikPole: true, verze: ['bo'], prefill: c => c.zak.kontakt, src: 'z hlavičky zakázky' },
    { id: 'zakaznik', label: 'Zákazník (smluvní partner)', zakaznikPole: true, verze: ['bo', 'techdata'], prefill: c => c.zak.objednatel, src: 'z hlavičky zakázky' },
    { id: 'kontaktZakaznikTel', label: 'Telefon na zákazníka', verze: ['bo'] },
    { id: 'kontaktZakaznikEmail', label: 'E-mail na zákazníka', verze: ['bo'] },
    { id: 'ico', label: 'IČO', zakaznikPole: true, verze: ['bo'], prefill: c => c.zak.ico, src: 'z hlavičky zakázky' },
    { id: 'dic', label: 'DIČ', verze: ['bo'], bind: 'ZAK.dic', prefill: c => c.zak.dic, src: 'hlavička zakázky' },
    /* KL-1: sídlo zákazníka, NE adresa stavby. Developer sídlí jinde, než
     * staví; do smlouvy a na fakturu patří sídlo. Dokud není v hlavičce
     * vyplněné, zůstane pole prázdné – raději prázdné než špatné. */
    { id: 'adresaZakaznik', label: 'Adresa (sídlo) zákazníka', zakaznikPole: true, verze: ['bo'], prefill: c => c.zak.adresaObjednatele, src: 'z hlavičky zakázky (sídlo)' },
    { id: 'zastBanka', label: 'Bankovní spojení zákazníka', verze: ['bo'], bind: 'ZAK.zastupci.banka', src: 'hlavička zakázky' },
    { id: 'zastUcet', label: 'Číslo účtu / směrový kód', verze: ['bo'], bind: 'ZAK.zastupci.ucet', src: 'hlavička zakázky' },
    { id: 'zastZapis', label: 'Zápis v rejstříku (zákazník)', verze: ['bo'], bind: 'ZAK.zastupci.zapis', src: 'hlavička zakázky' },
    /* „Kontakt stavba (tel / email)" odstraněn 20. 8. 2026 (zadání J. V.):
     * je to týž člověk jako zástupce zákazníka ve věcech technických, který
     * má o sekci níž vlastní jméno, telefon i e-mail. Dvě místa pro totéž
     * znamenala dvě různé hodnoty. */
    /* KL-6: ve formuláři je odkaz, ne popis – proto typ 'link' (otevře se ↗) */
    { id: 'scoring', label: 'Scoring Cribis / Pipedrive', verze: ['bo'], typ: 'link', ph: 'https://…' },
  ] },
  /* Zástupci a kontakty ZÁKAZNÍKA (20. 8. 2026, zadání J. V.).
   *
   * Vstupy do smlouvy o dílo, které aplikace dosud neznala a dopisovaly se
   * ve Wordu. Všechna pole mají `bind` na hlavičku zakázky (`ZAK.zastupci.*`),
   * takže krycí list OCK a PROJ ukazují a zapisují TÁŽ data — provázání
   * vzniká samo, nic se nesynchronizuje.
   *
   * Telefon a e-mail jsou VŽDY dvě samostatná pole. Slepenec „tel / mail"
   * se nedá proklikat, vytřídit ani zkontrolovat.
   *
   * Osoba ve věcech smluvních je zároveň ta, která smlouvu PODEPISUJE —
   * proto má pozici a žádná zvláštní podpisová pole tu nejsou. */
  { sekce: 'Zástupci a kontakty zákazníka', pole: [
    { id: 'zastSmluvniJmeno', label: 'Ve věcech smluvních — jméno', verze: ['bo'], bind: 'ZAK.zastupci.smluvniJmeno', src: 'hlavička zakázky' },
    { id: 'zastSmluvniPozice', label: '— pozice (podepisuje smlouvu)', verze: ['bo'], bind: 'ZAK.zastupci.smluvniPozice', src: 'hlavička zakázky' },
    { id: 'zastSmluvniTel', label: '— telefon', verze: ['bo'], bind: 'ZAK.zastupci.smluvniTel', src: 'hlavička zakázky' },
    { id: 'zastSmluvniEmail', label: '— e-mail', verze: ['bo'], bind: 'ZAK.zastupci.smluvniEmail', src: 'hlavička zakázky' },
    { id: 'zastObchodniJmeno', label: 'Ve věcech obchodních — jméno', verze: ['bo'], bind: 'ZAK.zastupci.obchodniJmeno', src: 'hlavička zakázky' },
    { id: 'zastObchodniTel', label: '— telefon', verze: ['bo'], bind: 'ZAK.zastupci.obchodniTel', src: 'hlavička zakázky' },
    { id: 'zastObchodniEmail', label: '— e-mail', verze: ['bo'], bind: 'ZAK.zastupci.obchodniEmail', src: 'hlavička zakázky' },
    /* U technického zástupce chceme VŽDY aspoň jeden kontakt (zadání J. V.):
     * bez telefonu i e-mailu se na stavbě nemá kdo ozvat. Hlídá kontroly.js. */
    { id: 'zastTechnickyJmeno', label: 'Ve věcech technických — jméno', verze: ['bo', 'techdata'], bind: 'ZAK.zastupci.technickyJmeno', src: 'hlavička zakázky' },
    { id: 'zastTechnickyTel', label: '— telefon (nutný telefon NEBO e-mail)', verze: ['bo', 'techdata'], bind: 'ZAK.zastupci.technickyTel', src: 'hlavička zakázky' },
    { id: 'zastTechnickyEmail', label: '— e-mail (nutný telefon NEBO e-mail)', verze: ['bo', 'techdata'], bind: 'ZAK.zastupci.technickyEmail', src: 'hlavička zakázky' },
    { id: 'zastFakturyEmail', label: 'Fakturace — e-mail', verze: ['bo'], bind: 'ZAK.zastupci.fakturyEmail', src: 'hlavička zakázky' },
    { id: 'zastFakturyTel', label: 'Fakturace — telefon', verze: ['bo'], bind: 'ZAK.zastupci.fakturyTel', src: 'hlavička zakázky' },
  ] },

  { sekce: 'Typ smlouvy a produktu', pole: [
    { id: 'typSmlouvy', label: 'Typ smlouvy', verze: ['bo'], typ: 'radio', o: ['Naše bez úprav', 'Naše s úpravami', 'Cizí'],
      prefill: c => kryciPodmEf(c && c.firma).ock.typSmlouvy, src: 'Nastavení → Podmínky a texty nabídky' },
    /* KL-3: formulář zná i třetí možnost „Projekce". Čistě projekční zakázka
     * (OCK nula, PROJ oceněné) se nesmí označit jako šachta. Zůstává textové
     * pole, ne přepínač – kombinovaná zakázka se do tří škatulek nevejde. */
    { id: 'typProduktu', label: 'Typ produktu / služby', verze: ['bo', 'techdata'], prefill: c => c.typProduktu, src: 'z kalkulace (OCK + PROJ)' },
  ] },
  { sekce: 'Platební podmínky', pole: [
    { id: 'splatnostDni', label: 'Splatnost faktur (dní)', verze: ['bo'],
      prefill: c => String(kryciPodmEf(c && c.firma).ock.splatnostDni), src: 'Nastavení → Podmínky a texty nabídky' },
    /* #147: šablona nabídky měla platnost („2 měsíce") napsanou natvrdo, takže
     * ji nešlo u konkrétní zakázky změnit jinak než ručně ve Wordu. Pole nese
     * celé sousloví včetně jednotky, ne jen číslo — čeština skloňuje
     * („1 měsíc / 2 měsíce / 5 měsíců") a dopočítávat tvar by znamenalo hádat.
     * Krycí list PROJ má totéž pole už od začátku. */
    /* Firemní standardy (10. 8. 2026). Do té doby tu stála věta natvrdo v kódu
     * a obchodník ji v každé zakázce viděl jako pole k přepsání. Mění se ale
     * jednou za rok a pro celou firmu — proto se berou z Nastavení → Firma.
     * Náhradní hodnota zůstává pro starší konfigurace, kde to pole ještě není. */
    { id: 'platnostNabidky', label: 'Platnost nabídky', verze: ['bo'],
      prefill: c => firmaHodnota(c.firma, 'platnostNabidky') || '2 měsíce',
      src: 'Nastavení → Podmínky a texty nabídky' },
    /* Způsob fakturace výběrem (P10.5, rozhodnutí J. V. 29. 9. 2026: „náš
     * standard je 50, 40, 10"; „většinou po milnících, ale může být
     * i měsíční"). Milníky a procenta nesou pole záloha / dílčí / konečná
     * faktura níž. Dosavadní výchozí „Náš standard / měsíční" z Nastavení si
     * s milníky odporovalo — čte se jako „Po milnících". */
    { id: 'zpusobFakturace', label: 'Způsob fakturace', verze: ['bo'], typ: 'vyber', o: KRYCI_FAKTURACE,
      prefill: c => {
        const f = firmaHodnota(c.firma, 'zpusobFakturaceOck');
        return (!f || f === KRYCI_FAKTURACE_STARY_VYCHOZI) ? KRYCI_FAKTURACE[0] : f;
      },
      src: 'Nastavení → Podmínky a texty nabídky' },
    /* Volby, výchozí záloha a obě další splátky z Firmy (#367). `o` je
     * getter: rozbalovátko se kreslí z Firmy platné v okamžiku vykreslení. */
    { id: 'zaloha1', label: 'Záloha / dílčí faktura č. 1', verze: ['bo'], typ: 'vyber',
      get o() { return kryciPodm().podminkyZalohyVolby(kryciPodmEf()); },
      prefill: c => kryciPodm().podminkyZalohaVychozi(kryciPodmEf(c && c.firma)), src: 'Nastavení → Podmínky a texty nabídky' },
    { id: 'faktura2', label: 'Dílčí faktura č. 2', verze: ['bo'],
      prefill: c => kryciPodm().podminkyFaktura2(kryciPodmEf(c && c.firma)), src: 'Nastavení → Podmínky a texty nabídky' },
    { id: 'fakturaKonc', label: 'Konečná faktura', verze: ['bo'],
      prefill: c => kryciPodm().podminkyKonecna(kryciPodmEf(c && c.firma)), src: 'Nastavení → Podmínky a texty nabídky' },
    /* KL-5: ve formuláři jsou dva samostatné řádky, každý s vlastním procentem
     * („ANO do odstranění VaN | %" a „ANO po dobu záruky | %"). Původní id
     * `zadrzne` zůstává (nic se neodstraňuje), jen se zúžilo na první řádek;
     * starý volný text převede kryciMigraceZadrzne() níže. */
    { id: 'zadrzne', label: 'Zádržné – do odstranění vad a nedodělků', verze: ['bo'], typ: 'radio', o: ['Ano', 'Ne'],
      prefill: c => kryciPodmEf(c && c.firma).ock.zadrzneVan, src: 'Nastavení → Podmínky a texty nabídky' },
    /* Procenta zádržného do #367 předvyplněná nebyla. Zamčená varianta je
     * proto ani teď nedostane z Firmy — odešla bez nich (P9.5). */
    { id: 'zadrzneProc', label: 'Zádržné do odstranění VaN – %', verze: ['bo'], ph: 'např. 10',
      prefill: c => (c && c.zmrazeno) ? '' : String(kryciPodmEf(c && c.firma).ock.zadrzneVanProc), src: 'Nastavení → Podmínky a texty nabídky' },
    { id: 'zadrzneZaruka', label: 'Zádržné – po dobu záruky', verze: ['bo'], typ: 'radio', o: ['Ano', 'Ne'],
      prefill: c => kryciPodmEf(c && c.firma).ock.zadrzneZaruka, src: 'Nastavení → Podmínky a texty nabídky' },
    { id: 'zadrzneZarukaProc', label: 'Zádržné po dobu záruky – %', verze: ['bo'], ph: 'např. 5',
      prefill: c => (c && c.zmrazeno) ? '' : String(kryciPodmEf(c && c.firma).ock.zadrzneZarukaProc), src: 'Nastavení → Podmínky a texty nabídky' },
    /* Smluvní pokuty: od 10. 8. 2026 výběr, ne volné pole (rozhodnutí J. V.).
     * Volné pole svádělo k překlepu, který se propsal do nabídky i do krycího
     * listu — a pokuta je jediný údaj v podmínkách, který se v případě sporu
     * čte doslova. Předvyplněná je nula, tedy BEZ pokuty: dřív tu stálo
     * 0,05 % / den a sjednávalo se to i tam, kde to nikdo nechtěl.
     * Poslední volba nechá zapsat vlastní znění, ať jde vyhovět zákazníkovi,
     * který si prosadí jinou sazbu. */
    { id: 'pokutaDodavka', label: 'Smluvní pokuta – prodlení dodávky', verze: ['bo', 'techdata'],
      typ: 'vyber', get o() { return kryciPokutySazby(); },
      prefill: c => kryciPodmEf(c && c.firma).ock.pokutaDodavka, src: 'Nastavení → Podmínky a texty nabídky' },
    { id: 'pokutaSplatnost', label: 'Smluvní pokuta – prodlení splatnosti', verze: ['bo', 'techdata'],
      /* Předvyplněných 0,05 % / den od 12. 8. 2026 (rozhodnutí J. V.). Do té
       * doby nula, tedy bez pokuty — jenže prodlení se splatností je jediné
       * prodlení, které nezpůsobíme my, a nechávat ho bez sankce znamenalo
       * odesílat nabídky, kde na pozdní platbu není žádná páka. */
      typ: 'vyber', get o() { return kryciPokutySazby(); },
      prefill: c => kryciPodmEf(c && c.firma).ock.pokutaSplatnost, src: 'Nastavení → Podmínky a texty nabídky' },
    { id: 'pokutaLimit', label: 'Limit smluvních pokut', verze: ['bo', 'techdata'],
      typ: 'vyber', get o() { return kryciLimitVolby(); },
      prefill: c => { const ef = kryciPodmEf(c && c.firma); return kryciPodm().podminkyLimitText(ef, ef.ock.pokutaLimit); },
      src: 'Nastavení → Podmínky a texty nabídky' },
    { id: 'pokutyJine', label: 'Jiné', verze: ['bo'], typ: 'textarea' },
    { id: 'platceDph', label: 'Plátce DPH', verze: ['bo'], typ: 'radio', o: ['Ano', 'Ne'], prefill: () => 'Ano', src: 'výchozí' },
    /* KL-7 (hlášení 5. 8. 2026): „Sazba DPH nemůže být přepisovatelná, ale musí
     * být volitelná 12/21 % a navázaná na hlavičku kalkulace."
     * Do té doby to bylo obyčejné textové pole s předvyplněnou hodnotou —
     * dalo se do něj napsat cokoli a krycí list pak nesl jinou sazbu, než
     * jakou se v hlavičce počítalo „Celkem s DPH". Typ `dph` proto kreslí
     * výběr 12/21 % a `dphBind` říká, do které sazby v hlavičce zapisuje;
     * ruční přepis se u takového pole vůbec nečte (viz kryciHodnota). */
    { id: 'sazbaDph', label: 'Sazba DPH', verze: ['bo'], typ: 'dph', dphBind: 'C.dph',
      prefill: c => c.dph + ' %', src: 'z hlavičky kalkulace OCK' },
    { id: 'zarukaMesicu', label: 'Doba trvání záruky (měsíců)', verze: ['bo'],
      prefill: c => String(kryciPodmEf(c && c.firma).ock.zarukaMesicu), src: 'Nastavení → Podmínky a texty nabídky' },
  ] },
  /* TERMÍN DODÁNÍ (21. 8. 2026, zadání J. V.: „atyp = + 4 týdny v CN termín").
   * Vlastní sekce, ne řádek mezi datumovými termíny: jako jediná z termínů
   * patří do cenové nabídky (je v KRYCI_NABIDKA_SEKCE), takže z ní vzniká
   * symbol {{PODM_TERMIN_DODANI}} do šablony. Datumy převzetí a předání
   * se do nabídky nedávají — ty se domlouvají až u smlouvy. */
  { sekce: 'Termín dodání', pole: [
    { id: 'terminDodani', label: 'Termín dodání OCK', verze: ['bo', 'techdata'],
      prefill: c => kryciTerminDodani(c), src: 'Nastavení → Podmínky a texty nabídky (+ ATYP)',
      /* ruční „10" odejde jako „10 týdnů" (P8b) */
      normalizuj: v => kryciTerminSJednotkou(v) },
  ] },
  { sekce: 'Termíny', pole: [
    /* `sod`: termín jde i do smlouvy o dílo (P9.2, rozhodnutí J. V.
     * 29. 9. 2026 „data z krycího listu"). Prázdný zůstane ve Wordu {{…}}.
     *
     * Termíny smlouvy, které krycí list do 1. 10. 2026 neznal a obchodník je
     * dopisoval ve Wordu (rozhodnutí J. V. 1. 10. 2026 k návrhu SoD, Q2 + Q6):
     * nepovinné a BEZ předvyplnění — datum se nevymýšlí. Pořadí jde podle
     * průběhu stavby: podklady dodavatele výtahu potřebujeme už k výrobě,
     * stavební připravenost k převzetí staveniště, pak montáž, opláštění,
     * předání montáži výtahu, osazení dveří zákazníkem a konečné předání.
     * Podklady dodavatele výtahu nese jen šablona SoD realizace v2 (v1 tam
     * má pevné datum). */
    { id: 'terminPodkladyVytah', label: 'Finální podklady od dodavatele výtahu do', verze: ['bo', 'techdata'], typ: 'date',
      sod: 'SOD_TERMIN_PODKLADY_VYTAH' },
    { id: 'terminPripravenost', label: 'Stavební připravenost zákazníka do', verze: ['bo', 'techdata'], typ: 'date',
      sod: 'SOD_TERMIN_PRIPRAVENOST' },
    { id: 'terminPrevzeti', label: 'Převzetí staveniště k montáži šachty', verze: ['bo', 'techdata'], typ: 'date',
      sod: 'SOD_TERMIN_MONTAZ_OD' },
    { id: 'terminMontazDo', label: 'Konec montáže ocelové konstrukce', verze: ['bo', 'techdata'], typ: 'date',
      sod: 'SOD_TERMIN_MONTAZ_DO' },
    { id: 'terminOplasteniOd', label: 'Opláštění od', verze: ['bo', 'techdata'], typ: 'date',
      sod: 'SOD_TERMIN_OPLASTENI_OD' },
    { id: 'terminOplasteniDo', label: 'Opláštění do', verze: ['bo', 'techdata'], typ: 'date',
      sod: 'SOD_TERMIN_OPLASTENI_DO' },
    /* Do SoD jako „předání konstrukce k montáži výtahu k …" (rozbor šablon
     * SoD, 1. 10. 2026 — šablona SOD_REALIZACE v1 to pole nesla, aplikace ho
     * neplnila, ač krycí list datum má). */
    { id: 'terminMontaz', label: 'Ukončení montáže šachty a předání montáži výtahu', verze: ['bo', 'techdata'], typ: 'date',
      sod: 'SOD_TERMIN_PREDANI_K_MONTAZI' },
    { id: 'terminDvere', label: 'Osazení šachetních dveří zákazníkem do', verze: ['bo', 'techdata'], typ: 'date',
      sod: 'SOD_TERMIN_DVERE' },
    { id: 'terminPredani', label: 'Konečné předání díla', verze: ['bo', 'techdata'], typ: 'date',
      sod: 'SOD_TERMIN_DOKONCENI' },
    { id: 'terminJine', label: 'Jiné termíny', verze: ['bo', 'techdata'], typ: 'textarea' },
  ] },
  { sekce: 'Rozsah a odchylky', pole: [
    { id: 'odchylky', label: 'Jiné odchylky oproti smluvnímu standardu', verze: ['bo'], typ: 'textarea', ph: 'popis odchylek…' },
    /* KL-4: zaměření prostor je položka kalkulace (3D skener v režii OCK,
     * v technické specifikaci pole `sken3d`). Není důvod se na ně ptát znovu. */
    /* Od 30. 9. 2026 (J. V.: „když je v kalkulaci 0, tak je v krycím listu
     * položka automaticky ve stavu ne") je řádek ODVOZENÝ (`odvozene`) —
     * ruční přepis z dřívějška cenu nepřebije, viz kryciHodnota. */
    { id: 'zamereniStrojovna', label: 'Zaměření strojovna', verze: ['bo', 'techdata'], typ: 'radio', o: ['Ano', 'Ne'], prefill: c => c.sken3d, odvozene: true,
      src: 'z kalkulace OCK (Režie → ZAMĚŘENÍ 3D SKENEREM)' },
    { id: 'situacniFoto', label: 'Situační fotografie', verze: ['bo', 'techdata'], prefill: () => 'Ve složce', src: 'výchozí' },
    { id: 'cenaNezahrnuje', label: 'Cena nezahrnuje', verze: ['bo'],
      prefill: c => kryciPodmEf(c && c.firma).ock.cenaNezahrnuje, src: 'Nastavení → Podmínky a texty nabídky' },
    { id: 'rozsah', label: 'Rozsah', verze: ['bo'],
      prefill: c => firmaHodnota(c.firma, 'rozsahDefinice') || 'je definován přílohou ke smlouvě (specifikace)',
      src: 'Nastavení → Podmínky a texty nabídky' },
    { id: 'typProjektu', label: 'Typ projektu', verze: ['bo', 'techdata'], typ: 'radio', o: ['Nový projekt (novostavba)', 'Rekonstrukce objektu'], prefill: () => 'Nový projekt (novostavba)', src: 'výchozí' },
    /* KL-4: obojí je oceněná sekce kalkulace PROJ – prováděcí dokumentace je
     * DPS, DSP odpovídá dokumentaci pro povolení záměru (DPZ). Oceněná sekce
     * = ANO, neoceněná = NE. */
    { id: 'provadeciDok', label: 'Prováděcí dokumentace', verze: ['bo', 'techdata'], typ: 'radio', o: ['Ano', 'Ne'], prefill: c => c.projAno('dps'), src: 'z kalkulace PROJ (DPS)' },
    { id: 'dsp', label: 'DSP', verze: ['bo', 'techdata'], typ: 'radio', o: ['Ano', 'Ne'], prefill: c => c.projAno('dpz'), src: 'z kalkulace PROJ (DPZ)' },
  ] },
  { sekce: 'Technická specifika', pole: [
    { id: 'typSachty', label: 'Typ šachty', verze: ['techdata'], prefill: c => c.ext ? 'Exteriérová' : 'Interiérová', src: 'z kalkulace OCK' },
    { id: 'popisProjektu', label: 'Stručný popis projektu', verze: ['techdata'], typ: 'textarea', prefill: () => 'Viz info CN', src: 'výchozí' },
    { id: 'dodavatelStavby', label: 'Dodavatel stavby (kontakt email / telefon)', verze: ['techdata'] },
    { id: 'dodavatelVytahu', label: 'Dodavatel výtahu (kontakt email / telefon)', verze: ['techdata'] },
  ] },
  { sekce: 'Atypy OCK', pole: [
    /* #560: souhrn z karty Můstky (počet, rozměr, podlaha, zábradlí,
     * kotvení, sloupy) pro výrobu a montáž; přepsat jde jako dřív. */
    { id: 'atypMustky', label: 'Můstky (rozměr, napojení stavba ↔ OCK)', verze: ['techdata'], typ: 'textarea',
      prefill: c => c.mustky || '', src: 'z kalkulace OCK (karta Můstky)' },
    { id: 'atypOplasteni', label: 'Typ a způsob opláštění', verze: ['techdata'], typ: 'textarea' },
    { id: 'atypHlava', label: 'Napojení hlavy OCK', verze: ['techdata'], typ: 'textarea' },
    { id: 'atypStavbaVyska', label: 'Napojení na stavbu po výšce šachty', verze: ['techdata'], typ: 'textarea' },
    { id: 'atypPodchozi', label: 'Podchozí OCK', verze: ['techdata'], typ: 'textarea' },
    { id: 'atypProhluben', label: 'Atyp napojení u prohlubně', verze: ['techdata'], typ: 'textarea' },
    { id: 'atypTvar', label: 'Netradiční tvar OCK (např. 5 stěn)', verze: ['techdata'], typ: 'textarea' },
    { id: 'atypJiny', label: 'Jiný atyp (domluva na schůzce na stavbě)', verze: ['techdata'], typ: 'textarea' },
  ] },
  /* PODPISY A KOPIE DO SMLOUVY REALIZACE (P9.4, rozhodnutí J. V. 29. 9. 2026:
   * „podpisy a kontakty objednatele i do SoD OCK"). Dosud je nesl jen krycí
   * list PROJ, takže SoD realizace nechávala {{OBJEDNATEL_PODPIS2_*}}
   * a kopie faktur vždy prázdné. Co už obchodník vyplnil v krycím listu
   * PROJ, se sem předvyplní — objednatel je u obou smluv týž.
   *
   * Od 1. 10. 2026 (rozhodnutí J. V. k návrhu SoD) sem patří i místo plnění
   * (Q3), denní pokuta za prodlení zákazníka (Q4, obdoba `sodpPokutaDenni`
   * v krycím listu PROJ) a datum podpisu (Q10) — sekce se proto jmenuje
   * „Smlouva o dílo (SoD realizace)" (dřív „… — podpisy a kopie …"; hodnoty
   * se ukládají podle id pole, přejmenování na data nesahá). Do cenové
   * nabídky nic z toho nejde (sekce není v KRYCI_NABIDKA_SEKCE). */
  { sekce: 'Smlouva o dílo (SoD realizace)', pole: [
    /* Režim DPH (18. 10. 2026): věta čl. V odst. 2 a odst. 3 šablony v3
     * ({{SOD_DPH_REZIM}}, {{SOD_DPH_PROHLASENI}}) — skládá sod.js. */
    { id: 'sodDphRezim', label: 'Režim DPH ve smlouvě', verze: ['bo'], typ: 'vyber', o: KRYCI_DPH_REZIMY,
      prefill: c => kryciDphRezimVychozi(c && c.zak), src: 'podle DIČ zákazníka (CZ i bez DIČ → přenesená povinnost, cizí DIČ → vyberte podle místa stavby; jde přepsat)' },
    { id: 'sodMistoPlneni', label: 'Místo plnění — druh stavby', verze: ['bo'], typ: 'vyber', o: KRYCI_MISTO_PLNENI,
      sod: 'SOD_MISTO_PLNENI_DRUH', ph: 'např. polyfunkční dům',
      src: 'věta smlouvy „Místem provádění díla je … na adrese …"' },
    /* Částka bez předvyplnění — sazbu za den nikdo nevymýšlí (zásada 5).
     * Šablona ji dosazuje do dvou vět (stavební připravenost, převzetí díla)
     * a „za každý započatý den prodlení" píše sama. */
    { id: 'sodPokutaDenni', label: 'Pokuta za prodlení zákazníka (stavební připravenost, převzetí díla) — za den', verze: ['bo'],
      sod: 'SOD_POKUTA_DENNI', ph: 'částka za každý započatý den prodlení' },
    /* DATUM PODPISU = DATUM TISKU SMLOUVY (Q10 — J. V. 1. 10. 2026: „datum
     * podpisu ve smlouvě — předvyplňuj aktuální datum"). `nezmrazovat`: při
     * zamčení varianty (odeslání nabídky) se NEOPISUJE do zmrazených podmínek
     * (kryciZmrazPodminky) a zmrazená hodnota se nečte (kryciHodnota) — jinak
     * by smlouva tištěná později nesla datum odeslání nabídky. Ruční přepis
     * platí jako u každého pole. */
    { id: 'sodDatumPodpisu', label: 'Datum podpisu smlouvy', verze: ['bo'], typ: 'date', sod: 'SOD_DATUM_PODPISU',
      prefill: () => kryciDnesIso(), src: 'datum tisku', nezmrazovat: true },
    { id: 'objPodpisFirma', zakaznikPole: true, label: 'Zákazník — firma v podpisové doložce', verze: ['bo'], sod: 'OBJEDNATEL_PODPIS_FIRMA',
      prefill: c => kryciZKrycihoListuProj(c, 'objPodpisFirma')   // VZ-E2: KL PROJ je sdílený — jen vlastníkovi (kryciKlProjVlastni)
        || (c.zak && c.zak.objednatel) || '',
      src: 'krycí list PROJ / hlavička zakázky' },
    { id: 'objPodpis2Jmeno', label: 'Druhý podepisující za zákazníka — jméno', verze: ['bo'], sod: 'OBJEDNATEL_PODPIS2_JMENO',
      prefill: c => kryciZKrycihoListuProj(c, 'objPodpis2Jmeno'), src: 'u SVJ podepisují zpravidla dva členové výboru' },
    { id: 'objPodpis2Funkce', label: '— funkce druhého podepisujícího', verze: ['bo'], sod: 'OBJEDNATEL_PODPIS2_FUNKCE',
      prefill: c => kryciZKrycihoListuProj(c, 'objPodpis2Funkce'), src: 'krycí list PROJ' },
    { id: 'objKopie1', label: 'Faktury v kopii na (1)', verze: ['bo'], sod: 'OBJEDNATEL_KONTAKT_KOPIE1',
      prefill: c => kryciZKrycihoListuProj(c, 'objKopie1'), src: 'krycí list PROJ' },
    { id: 'objKopie2', label: 'Faktury v kopii na (2)', verze: ['bo'], sod: 'OBJEDNATEL_KONTAKT_KOPIE2',
      prefill: c => kryciZKrycihoListuProj(c, 'objKopie2'), src: 'krycí list PROJ' },
  ] },
  /* KL-7: patička z předlohy. 20. 8. 2026 (zadání J. V.) přejmenovaná na
   * „Ostatní" — nejsou to podpisy, ale doprovodné údaje listu; „Dne" se
   * předvyplňuje DATEM TISKU (ručně přepsatelné jako každé jiné pole)
   * a „Informován" se rozpadl na dvě oddělení, protože se běžně liší. */
  { sekce: 'Ostatní', pole: [
    { id: 'podpisDne', label: 'Dne', verze: ['bo', 'techdata'], typ: 'date',
      prefill: c => kryciDatumNabidky(c), src: 'datum cenové nabídky (den tisku)' },
    { id: 'podpisObchodnik', label: 'Obchodník', verze: ['bo', 'techdata'], prefill: c => kryciObchodnikJmeno(c.firma), src: 'přihlášený uživatel / Nastavení → Firemní údaje' },
    { id: 'podpisInformovanBo', label: 'Informováno Backoffice', verze: ['bo', 'techdata'], ph: 'kdo z BO byl o zakázce informován…' },
    { id: 'podpisInformovanTech', label: 'Informováno Technické odd.', verze: ['bo', 'techdata'], ph: 'kdo z technického oddělení byl informován…' },
  ] },
];
/* VZ-F1 (bod 2, rozhodnutí J. V. 18. 11. 2026): provázaná pole zástupců
 * (`bind: 'ZAK.zastupci.*'`) neměla předvyplnění, a tisk (kryciHodnota — bind
 * nečte ruční přepis) je proto vynechával: vytištěný krycí list měl prázdnou
 * sekci Zástupci i u jednoho zákazníka. Předvyplnění bere zástupce ze
 * zakázky kontextu — v tisku pohled zákazníka, pro kterého se tiskne. */
KRYCI_SEKCE.forEach(s => s.pole.forEach(p => {
  const m = /^ZAK\.zastupci\.([A-Za-z]+)$/.exec(p.bind || '');
  if (m && !p.prefill) p.prefill = c => String((((c && c.zak) || {}).zastupci || {})[m[1]] || '');
}));
/* VZ-E2 (revize U1): pole zákazníka v pohledu jen jejich vlastníkovi (vzKlOznacPole). */
if (typeof vzKlOznacPole === 'function') vzKlOznacPole(KRYCI_SEKCE);
else if (typeof require === 'function') { try { require('./vice_zakazniku.js').vzKlOznacPole(KRYCI_SEKCE); } catch (e) {} }


/* KL-5: převod starého jednořádkového „Zádržné" na nové rozdělené řádky.
 * Volá se při importu zakázky (zakazka.js). Hodnota bývala volný text typu
 * „ANO do odstranění vad a nedodělků"; přepínač zná jen Ano/Ne, takže text,
 * který se nedá bezpečně přeložit, se přesune do procentního pole, aby se
 * ručně zadaný údaj neztratil. */
/* Nabízené sazby DPH na jednom místě — hlavička kalkulace i řádek v podmínkách
 * je berou odsud, aby se při další změně sazeb nerozešly. Kdyby v hlavičce
 * byla uložená jiná sazba (starší zakázka, dřívější právní stav), výběr ji
 * ukáže navíc, aby ji přepnutím tiše nezměnil na jinou. */
const KRYCI_DPH_SAZBY = [12, 21];

/* KL-7: řádek „Sazba DPH" byl do 5. 8. 2026 volný text, takže v zakázkách
 * můžou být uložené ruční hodnoty („21%", „19 %"). Od té doby se nečtou, ale
 * není důvod je vozit zakázkou dál — jen by mátly při pohledu do dat. */
/* ---------- dopočet dílčí faktury č. 2 (19. 8. 2026) ----------
 * Záloha + dílčí č. 2 + konečná = 100 %. Zadání J. V.: prostřední fakturu
 * dopočítávej podle toho, kolik zbývá po volbě zálohy, resp. po změně
 * konečné faktury. Dovětek („– po zahájení montáže") se zachovává; když
 * procenta nejdou přečíst nebo zbytek nedává smysl, vrací se null a nic
 * se nepřepisuje — vymyšlené číslo do platebních podmínek nepatří. */
function kryciFaktura2Dopocet(zaloha1, fakturaKonc, stavajici) {
  const proc = t => {
    const s = String(t == null ? '' : t);
    if (/bez\s+zálohy/i.test(s)) return 0;
    const m = /^\s*(\d+(?:[.,]\d+)?)\s*%/.exec(s);
    return m ? parseFloat(m[1].replace(',', '.')) : null;
  };
  const a = proc(zaloha1), b = proc(fakturaKonc);
  if (a == null || b == null) return null;
  const zbytek = Math.round((100 - a - b) * 100) / 100;
  if (!(zbytek >= 0 && zbytek <= 100)) return null;
  const m = /^\s*\d+(?:[.,]\d+)?\s*%\s*(.*)$/.exec(String(stavajici == null ? '' : stavajici));
  const dovetek = (m && m[1].trim()) ? m[1].trim() : '– po zahájení montáže';
  const cislo = (zbytek % 1) ? String(zbytek).replace('.', ',') : String(zbytek);
  return cislo + ' % ' + dovetek;
}

/* Totéž nad ručními hodnotami krycího listu: kde ruční hodnota není, platí
 * výchozí znění polí z Firmy (#367; továrna záloha 50 %, konečná 10 %). */
function kryciFaktura2Sync(hodnoty) {
  const h = hodnoty || {};
  const ef = kryciPodmEf(), P = kryciPodm();
  const zal = (h.zaloha1 != null && h.zaloha1 !== '') ? h.zaloha1 : P.podminkyZalohaVychozi(ef);
  const kon = (h.fakturaKonc != null && h.fakturaKonc !== '') ? h.fakturaKonc : P.podminkyKonecna(ef);
  const sta = (h.faktura2 != null && h.faktura2 !== '') ? h.faktura2 : P.podminkyFaktura2(ef);
  return kryciFaktura2Dopocet(zal, kon, sta);
}

function kryciMigraceSazbaDph(h) {
  if (h && h.sazbaDph !== undefined) delete h.sazbaDph;
  return h;
}

function kryciMigraceZadrzne(h) {
  if (!h || h.zadrzne == null) return h;
  const p = String(h.zadrzne).trim();
  if (p === 'Ano' || p === 'Ne') return h;        // už převedeno
  if (/^\s*ano\b/i.test(p)) h.zadrzne = 'Ano';
  else if (/^\s*ne\b/i.test(p)) h.zadrzne = 'Ne';
  else if (p === '') { delete h.zadrzne; return h; }
  else { h.zadrzne = 'Ano'; }
  const proc = p.match(/(\d+(?:[.,]\d+)?)\s*%/);  // „ANO 10 %" → procento do vlastního pole
  if (proc && !h.zadrzneProc) h.zadrzneProc = proc[1];
  return h;
}

/* Celé koruny, jen když částka haléře nemá (N55, hloubkový test 24. 9.
 * 2026): při vypnutém obchodním zaokrouhlení nese cena haléře a nabídka je
 * tiskne, kdežto krycí list je zaokrouhlil na celé Kč — dva dokumenty téže
 * zakázky tak uváděly jinou cenu. */
const kryciKc = n => {
  const x = Math.round((+n || 0) * 100) / 100;
  return (Number.isInteger(x) ? x.toLocaleString('cs-CZ')
    : x.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) + ' Kč';
};

/* KL-4: „Zaměření strojovna" se v aplikaci už jednou zadává – jako 3D zaměření
 * v technické specifikaci. Čte se přes tsHodnota(), aby platilo stejné pořadí
 * jako v samotné technické specifikaci. Od 30. 9. 2026 (rozhodnutí J. V.) je
 * tam 3D zaměření ODVOZENÉ z ceny: položka ZAMĚŘENÍ 3D SKENEREM v Režii
 * s množstvím 0 (nebo vyřazená) dá „Ne" i přes ruční „ano" ve specifikaci.
 * Ruční přepis tohoto řádku v krycím listu zůstává, jak byl (kryciHodnota). */
function kryciSken3d(d, rOck) {
  try {
    if (typeof TECHSPEC_DEF === 'undefined' || typeof tsHodnota !== 'function') return '';
    let pole = null;
    TECHSPEC_DEF.forEach(s => (s.pole || []).forEach(p => { if (p.id === 'sken3d') pole = p; }));
    if (!pole) return '';
    const ts = d.techspec && d.techspec.hodnoty ? d.techspec : { hodnoty: {} };
    const t = String(tsHodnota(pole, ts, rOck, d.ock.zadani, d.cenik).text || '');
    return /^\s*ano/i.test(t) ? 'Ano' : (/^\s*ne/i.test(t) ? 'Ne' : '');
  } catch (e) { return ''; }
}

/* kontext pro prefill: zakázka + odvozené hodnoty z NABÍDKY (KL-1).
 * KL-2: hodnota zakázky = ocelová konstrukce po schválené slevě, tedy JEN
 * část OCK. Tenhle krycí list je podkladem pro objednávku / SoD na dodávku
 * konstrukce; projekční část má vlastní krycí list PROJ s vlastní hodnotou,
 * takže sčítat obě části by znamenalo mít stejné peníze ve dvou smlouvách.
 * Příplatky se do hodnoty nezapočítávají – nabízejí se zvlášť. */
function kryciCtx(zak, varianta, jekly) {
  /* #122: výpočet je schválně obalený v try/catch, aby rozbitá kalkulace
   * neshodila celý krycí list — jenže zadání a ceník se dřív četly MIMO ten
   * blok. Varianta bez ceníku (poškozený import, ručně sestavená zakázka)
   * proto neshodila jeden řádek, ale celou stránku, a obchodník neviděl ani
   * ta pole, která se z kalkulace vůbec neberou.
   *
   * Náhrady jsou prázdné objekty, ne vymyšlená čísla: chybějící ceník znamená
   * „nevíme", a to se v krycím listu projeví pomlčkou u hodnoty, ne nulou. */
  const d = (varianta && varianta.data) || {};
  const Zv = (d.ock && d.ock.zadani) || {};
  const Cv = d.cenik || {};
  let priplatky = '—', rucniText = '', ockKc = null, projKc = null, rOck = null, vs = null;
  const projSekce = {};
  try {
    /* Odeslaná nabídka vydá svůj otisk (A1). Vyřazená strana (P6, zámek
     * strany) se nepočítá — krycí list OCK nese jen vedoucí stranu. */
    rOck = (typeof vysledekStrany === 'function') ? vysledekStrany(zak, varianta, 'ock', jekly)
      : (typeof vypocetZ === 'function') ? vypocetZ(varianta, jekly)
      : vypocet(Zv, Cv, jekly, d.ock.fixes);
    /* Hodnota krycího listu musí být přesně to, co je v nabídce – tedy včetně
     * obchodního zaokrouhlení (#38). Skládá ji zaokrouhleni.js. */
    const cn = (typeof cenaNabidkyOck === 'function') ? cenaNabidkyOck(rOck, d.sleva || {}, d.zaokr) : null;
    const podil = (typeof slevaPodil === 'function') ? slevaPodil(d.sleva || {}) : 0;
    ockKc = cn ? cn.cena : rOck.souhrn.zakladCena * (1 - podil);
    const vynech = Zv.priplatkyVynechat || [];
    const zahrn = (rOck.priplatky || []).filter(pp => !vynech.includes(pp.key));
    priplatky = zahrn.length ? (zahrn.length + ' – ' + zahrn.map(pp => pp.nazev).join(', ')) : 'bez příplatků';
    try {   // RP: chyba ručních položek nesmí shodit zbytek krycího listu
      /* RP: ruční položky z výsledku (u odeslané nabídky ze zámku); víc šachet
       * po šachtách s názvem šachty v závorce u sekce */
      const RPk = (typeof rucniPolozkyVysledku === 'function') ? { rucniPolozkyVysledku, rpKryciText } : require('./rucni_polozky.js');
      if (Array.isArray(rOck.sachty) && rOck.sachty.length) {
        const zad = (typeof sachtyZ === 'function') ? sachtyZ(d.ock) : [];
        const vsN = (typeof vsNazev === 'function') ? vsNazev : ((z, i) => 'Šachta ' + (i + 1));
        const vse = [].concat(...rOck.sachty.map((s, i) => RPk.rucniPolozkyVysledku(s.vysl || rOck, (zad[i] || {}).zadani || Zv)
          .map(p => Object.assign({}, p, { ks: +s.ks || 1, sekceKalk: p.sekceKalk + ', ' + vsN(zad[i] || {}, i) }))));
        rucniText = vse.length ? RPk.rpKryciText(vse, kryciKc) : '';
      } else {
        const a = RPk.rucniPolozkyVysledku(rOck, Zv);
        rucniText = a.length ? RPk.rpKryciText(a, kryciKc) : '';
      }
    } catch (e) { rucniText = ''; }
    /* VS-E5 (#595): víc šachet — výběr do nabídky je po šachtách (R13),
     * u příplatku se vypíše, kterých šachet se týká. */
    vs = (typeof vsVystup === 'function') ? vsVystup(rOck) : null;
    if (vs) {
      const pv = vsPriplatkyVNabidce(rOck, d.ock, { poradiCeniku: typeof vsPriplatkyPoradiCeniku !== 'function' || vsPriplatkyPoradiCeniku(varianta) }) || [];  // #813
      priplatky = pv.length ? (pv.length + ' – ' + pv.map(pp => pp.nazev + ' (' + pp.sachty.join(', ') + ')').join(', ')) : 'bez příplatků';
    }
  } catch (e) {}
  try {
    /* P6 (zámek strany): u zakázky s vyřazenou PROJ (číslo OPR, jen
     * realizace) projekce do krycího listu OCK nejde — typ produktu bez
     * „+ projekce" a bez cen činností. */
    const rp = (typeof vysledekStrany === 'function') ? vysledekStrany(zak, varianta, 'proj', jekly)
      : (typeof vypocetProjZ === 'function' ? vypocetProjZ(varianta) : vypocetProj(d.proj.zadani, d.proj.cenik));
    rp.sekce.forEach(s => { projSekce[s.key] = s.celkem; });
    projKc = rp.souhrn.celkem;
  } catch (e) {}

  const hodnota = (ockKc != null) ? kryciKc(ockKc) : '—';
  // KL-3: čistě projekční zakázka není šachta
  const sachta = (Zv.typSachty === 'exteriérová') ? 'Exteriérová šachta' : 'Interiérová šachta';
  const typProduktu = (ockKc > 0)
    ? (projKc > 0 ? sachta + ' + projekce' : sachta)
    : (projKc > 0 ? 'Projekce' : sachta);

  const firma = (typeof firmaAktualni === 'function') ? firmaAktualni() : {};
  return {
    zak, varianta, ext: Zv.typSachty === 'exteriérová', dph: Math.round((Cv.dph || 0) * 100),
    /* ATYP z otevřené varianty — termín dodání se podle něj prodlužuje. */
    atyp: vs ? vsAtyp(d.ock) : !!Zv.atyp,   // VS-E5: atypická je zakázka, je-li atypická kterákoli šachta
    hodnota, priplatky, rucniText, firma, typProduktu,
    /* VS-E5 (#595, R9): rozpis šachet z výsledku (u odeslané nabídky ze
     * zámku) — null u jedné šachty. */
    vs,
    objednane: (typeof objText === 'function') ? objText(zak, varianta, jekly) : '—',
    sken3d: kryciSken3d(d, rOck),
    mustky: vs ? kryciMustkyPoSachtach(vs) : kryciMustkyText(rOck),
    projAno: key => (projSekce[key] > 0 ? 'Ano' : 'Ne'),
    /* Podmínky zmrazené při odeslání (P9.5) — platí jen, dokud je varianta
     * zamčená; po odemčení nebo v klonu se předvyplňuje zase z Nastavení. */
    zmrazeno: (varianta && varianta.zamek && varianta.zamek.zamceno && d.kryci && d.kryci.zmrazeno) || null,
    /* Zamčená varianta drží i u odvozených řádků to, co se odeslalo. */
    zamceno: !!(varianta && varianta.zamek && varianta.zamek.zamceno),
  };
}
/* SOUHRN MŮSTKŮ PRO KRYCÍ LIST (#560): „2 ks 1 600 × 1 000 mm, pochozí
 * plech, zábradlí kovové oboustranně, kotvení do stropní desky / věnce
 * budovy, sloupy navíc 2 ks × 3,2 m"; víc skupin oddělí středník. Model 1
 * a starý ceník jen počet a rozměr (provedení se v nich nepočítá). */
function kryciMustkyText(r) {
  const m = r && r.mustky;
  const sk = m && Array.isArray(m.skupiny) ? m.skupiny.filter(s => s.ks > 0) : [];
  if (!sk.length) return '';
  const volba = (seznam, k) => { const x = (typeof seznam !== 'undefined' && seznam || []).find(v => v[0] === k); return x ? x[1] : k; };
  const P = typeof MUSTEK_PODLAHY !== 'undefined' ? MUSTEK_PODLAHY : [];
  const Zb = typeof MUSTEK_ZABRADLI !== 'undefined' ? MUSTEK_ZABRADLI : [];
  const K = typeof MUSTEK_KOTVENI !== 'undefined' ? MUSTEK_KOTVENI : [];
  const cz = n => (Math.round((+n || 0) * 100) / 100).toLocaleString('cs-CZ');
  return sk.map(s => {
    const casti = [s.ks + ' ks ' + cz(s.sirkaEfMm) + ' × ' + cz(s.delkaEfMm) + ' mm'];
    if (m.skladebny) {
      casti.push(s.podlaha === 'jine' ? (s.podlahaNazev || 'podlaha jiná') : volba(P, s.podlaha));
      casti.push(s.zabradli === 'bez' ? 'bez zábradlí' : 'zábradlí ' + (s.zabradli === 'jine' ? (s.zabradliNazev || 'jiné') : volba(Zb, s.zabradli))
        + (s.zabradliStrany === 1 ? ' jednostranně' : ' oboustranně'));
      casti.push('kotvení ' + (s.kotveni === 'jine' ? (s.kotveniText || 'jiné') : volba(K, s.kotveni)));
    }
    if (m.sloupyKs && s.sloupyKs > 0) casti.push('sloupy navíc ' + s.sloupyKs + ' ks × ' + cz(s.vyskaSloupuM) + ' m');
    return casti.join(', ');
  }).join('; ');
}
/* MŮSTKY PO ŠACHTÁCH (VS-E5 #595): „Výtah A: 2 ks 1 600 × 1 000 mm, …;
 * Výtah B (2 ks): …" — jen šachty s můstky, každá ze SVÉHO výsledku
 * (popisný objekt `mustky` se v součtu nesčítá, návrh 3.2). */
function kryciMustkyPoSachtach(vs) {
  if (!vs || !Array.isArray(vs.sachty)) return '';
  return vs.sachty.map(s => {
    const t = kryciMustkyText(s.vysl);
    return t ? s.nazev + (s.ks > 1 ? ' (' + s.ks + ' ks)' : '') + ': ' + t : '';
  }).filter(Boolean).join('; ');
}
/* TABULKA ŠACHET KRYCÍHO LISTU (VS-E5 #595, R9 + R19): jeden krycí list za
 * variantu, za Základními údaji sekce se sloupci varianta šachty / ks / cena
 * bez DPH (rozpočet R7 — sedí na korunu na základ před slevou) a řádek
 * celkem s počtem variant a šachet celkem. Hodnota zakázky (po slevě)
 * zůstává v Základních údajích. null = jedna šachta (list jako dnes). */
const KRYCI_SACHTY_SEKCE = 'Šachty v nabídce';
function kryciSachtySekce(c) {
  const vs = c && c.vs;
  if (!vs) return null;
  const radky = vs.sachty.map(s => [s.nazev + (s.mustky ? ', vč. můstků' : ''), s.ks + ' ks', kryciKc(s.cena)]);
  radky.push(['Celkem před slevou — ' + vsVariantText(vs.variant) + ', šachet celkem', vs.celkem + ' ks', kryciKc(vs.zaklad)]);
  return { sekce: KRYCI_SACHTY_SEKCE, sloupce: ['Varianta šachty', 'Počet', 'Cena bez DPH'], radky };
}
/* ---------- termín dodání a přirážka za ATYP (21. 8. 2026) ----------
 *
 * Zadání J. V.: „atyp = + 4 týdny v CN termín." Standardní lhůta je firemní
 * údaj (Nastavení → Firma), o kolik ji ATYP prodlouží taky — v kódu není ani
 * jedno číslo, aby se to dalo změnit bez nové dávky.
 *
 * Prodlužuje se PRVNÍ ČÍSLO v textu, ne celý text: lhůta se píše jako věta
 * („12 týdnů od podpisu smlouvy") a zbytek věty musí zůstat, jak je.
 * Když v ní žádné číslo není (nebo lhůta není vyplněná vůbec), NIC SE
 * NEVYMÝŠLÍ — vrátí se, co tam je, a k tomu poznámka o atypu; termín pak
 * doplní člověk. Stejné pravidlo jako u cen. */
/* JEDNOTKA U HOLÉHO ČÍSLA (P8b, rozhodnutí J. V. 29. 9. 2026: „číslo
 * doplnit o týdnů"). Termín se v aplikaci počítá v týdnech (ATYP přičítá
 * týdny k prvnímu číslu), holé „12" tedy jsou týdny — jen to v nabídce
 * nestálo („Termín dodání: 12") a termín s ATYP se nedal přeložit. Doplňuje
 * se jen k holému číslu (případně „cca 12"); věta s vlastní jednotkou nebo
 * datem zůstává, jak ji kdo napsal. */
function kryciTydnu(n) {
  const k = Math.abs(parseInt(n, 10) || 0);
  return k === 1 ? 'týden' : (k >= 2 && k <= 4 ? 'týdny' : 'týdnů');
}
function kryciTerminSJednotkou(text) {
  const t = String(text == null ? '' : text).trim();
  const m = t.match(/^(cca\s*)?(\d+)$/i);
  return m ? (m[1] ? 'cca ' : '') + m[2] + ' ' + kryciTydnu(m[2]) : t;
}
function kryciTerminDodaniText(zakladniText, atyp, tydnyNavic) {
  const zaklad = kryciTerminSJednotkou(zakladniText);
  const navic = Math.round(+String(tydnyNavic == null ? '' : tydnyNavic).replace(',', '.')) || 0;
  if (!atyp || navic <= 0) return zaklad;
  const m = zaklad.match(/\d+/);
  if (!m) return zaklad ? (zaklad + ' + ' + navic + ' týdnů (ATYP)') : '';
  const nove = parseInt(m[0], 10) + navic;
  /* „2 týdny" + 4 = „6 týdnů": tvar slova za číslem se srovná s novým číslem. */
  const zbytek = zaklad.slice(m.index + m[0].length)
    .replace(/^(\s+)týd(?:en|ny|nů)(?=$|[\s,.;:)])/, (x, mezera) => mezera + kryciTydnu(nove));
  return zaklad.slice(0, m.index) + nove + zbytek + ' (vč. ' + navic + ' týdnů za ATYP)';
}

function kryciTerminDodani(c) {
  const f = (c && c.firma) || {};
  const zaklad = (typeof firmaHodnota === 'function') ? firmaHodnota(f, 'terminDodaniOck') : (f.terminDodaniOck || '');
  const tydny = (typeof firmaHodnota === 'function') ? firmaHodnota(f, 'terminAtypTydny') : (f.terminAtypTydny || '');
  return kryciTerminDodaniText(zaklad, !!(c && c.atyp), tydny);
}

/* hodnota pole: ruční přepis (data.kryci.hodnoty) > prefill > '' */
function kryciHodnota(pole, kl, c) {
  /* VZ-E2 #601: číslo SoD v pohledu zákazníka s písmenem nese jeho písmeno —
   * ruční přepis i snímek zámku sdílené varianty mají číslo řídícího. */
  if (pole.pismenoZakaznika && c && typeof vzPismenoPohledu === 'function' && vzPismenoPohledu(c.zak)) {
    const v = String(kryciHodnota(Object.assign({}, pole, { pismenoZakaznika: false }), kl, c) || '');
    return (v.trim() && !vzCisloRozloz(v).pismeno) ? vzCisloSPismenem(v, vzPismenoPohledu(c.zak)) : v;
  }
  /* Odvozený řádek (`odvozene`, 30. 9. 2026 — Zaměření strojovna): hodnotu
   * určuje kalkulace, ruční přepis se nečte (v datech zůstává). Zamčená
   * varianta jde starou cestou (drží, co se odeslalo), a když se hodnota
   * odvodit nedá, platí ruční přepis jako dřív. */
  if (pole.odvozene && pole.prefill && !(c && c.zamceno)) {
    try { const v = pole.prefill(c); if (v != null && v !== '') return v; } catch (e) {}
  }
  /* `dphBind` je totéž provázání jako `bind`, jen mířené do sazby DPH
   * v hlavičce kalkulace — ruční přepis se proto nečte ani tady. */
  /* VZ-E2 #601 (únik R1, revize U1/U2): pole zákazníka (`zakaznikPole`) v pohledu
   * zákazníka — ruční přepis a snímek zámku sdílené varianty jen jejich
   * vlastníkovi (vzKlVlastni, podle id); jinak předvyplnění z pohledu, nebo
   * prázdné (smlouva pak ukáže „……“). Mimo pohled beze změny. */
  if (pole.zakaznikPole && c && c.zak && c.zak.vzPohledZakaznika && typeof vzKlVlastni === 'function') {
    if (!pole.bind && !pole.dphBind) {
      /* VZ-E3 (U1): ruční hodnota TOHOTO zákazníka (vzKlRucni — vlastník
       * `hodnoty`, jinak `hodnotyZakaznika[id]`). */
      const r = typeof vzKlRucni === 'function' ? vzKlRucni(kl, c.zak.vzPohledZakaznika.id, pole.id) : undefined;
      if (r !== undefined) return typeof pole.normalizuj === 'function' ? pole.normalizuj(r) : r;
      if (c.zmrazeno && !pole.nezmrazovat && c.zmrazeno[pole.id] !== undefined && vzKlVlastni(c.zak, kl && kl.vzZmrazeno))
        return c.zmrazeno[pole.id];
    }
    if (pole.prefill) { try { const v = pole.prefill(c); return v == null ? '' : v; } catch (e) { return ''; } }
    return '';
  }
  if (!pole.bind && !pole.dphBind) {   // provázaná pole (bind) čtou přímo ze ZAK, ne z ručních přepisů
    const h = (kl && kl.hodnoty) || {};
    if (h[pole.id] !== undefined && h[pole.id] !== '')
      return typeof pole.normalizuj === 'function' ? pole.normalizuj(h[pole.id]) : h[pole.id];
    /* zamčená varianta: předvyplnění z doby odeslání (P9.5); pole
     * `nezmrazovat` (datum podpisu smlouvy, Q10) platí vždy ke dni tisku */
    if (c && c.zmrazeno && !pole.nezmrazovat && c.zmrazeno[pole.id] !== undefined) return c.zmrazeno[pole.id];
  }
  if (pole.prefill) { try { const v = pole.prefill(c); if (v != null && v !== '') return v; } catch (e) {} }
  return '';
}
/* data pro Word danou verzi: {nadpis, sekce:[{sekce,radky:[[label,val]]}], nazevSouboru} */
/* ============================================================
 * HODINY Z KALKULACE — konec krycího listu OCK i PROJ, verze Backoffice
 * (zadání J. V. 14. 10. 2026, návrh podklady/NAVRH_HODINY_KRYCI_LIST_
 * 2026-10-14.md odsouhlasen s výhradou „desetinná čísla neuváděj,
 * zaokrouhluj").
 *
 * KAŽDÝ LIST JEN SVOU STRANU (zadání J. V. 15. 10. 2026, v15.10.10 —
 * nahrazuje rozhodnutí v14.10.2 o jedné tabulce se sloupci OCK i PROJ):
 * krycí list OCK ukazuje jen hodiny z Kalkulace OCK, krycí list PROJ jen
 * z Kalkulace PROJ; tabulka má jeden sloupec hodnot. Vyřazená / uzamčená
 * strana (P6, vysledekStrany → null) tabulku ve svém listu nemá vůbec.
 *
 * Původně (14. 10.) jedna tabulka pro oba listy. Vypisují se hodiny ze
 * všech položek, které se NABÍZEJÍ: OCK z počítaných řádků výsledku
 * (`r.sekce.*` je už po filtru vyřazených a nepočítaných položek), hledané
 * podle ceníkové cesty (přejmenování položky je neschová); PROJ po
 * oceněných činnostech z hodinových položek (hodiny + rezerva), vyřazené
 * a nulové se přeskočí. Paušální činnosti bez hodin (IČ, EZC, kolaudace,
 * geodet) mají řádek „paušál (bez hodin)". Autorský dozor jen když se
 * nabízí — „max. 30 h / měsíc", do celku se nepočítá. Vyřazená strana
 * zakázky (P6) má sloupec „—".
 *
 * ZAOKROUHLUJE SE KAŽDÉ ČÍSLO NA CELÉ HODINY a řádek i celek se sčítají ze
 * zaokrouhlených částí — tabulka tak dává součet sama v sobě (stejný princip
 * jako #135 u cen). Odeslaná nabídka čte zmrazený otisk (vysledekStrany).
 *
 * Vrací { sloupce: ['', 'OCK'] | ['', 'PROJ'], radky: [[popis, hodnota]] }
 * nebo null, když strana listu nemá co ukázat (vyřazená, nic s hodinami). */
const KRYCI_HODINY_OCK = [
  { popis: 'montáž na stavbě', cesty: ['C.montazHodKc'], montaz: true },
  { popis: 'dílna — oplechování (práce)', cesty: ['C.oplechPracKc'] },
  { popis: 'projekce / konstrukce', cesty: ['C.projekceHodKc'] },
  { popis: 'statické posouzení', cesty: ['C.statikaKc', 'C.statikaOplKc'] },
  { popis: 'stavbyvedoucí', cesty: ['C.stavbyvedouciKc'] },
];
const KRYCI_HODINY_PROJ = { zamereni: 'zaměření', studie: 'studie', projednani: 'projednání studie', dpz: 'DPZ', ic: 'IČ',
  dps: 'DPS', ezc: 'EZC', kolaudace: 'kolaudace', geodet: 'geodetické zaměření' };
function kryciHodinyText(n) { return Math.round(+n || 0).toLocaleString('cs-CZ') + ' h'; }
function kryciHodiny(zak, varianta, jekly, strana) {
  if (strana !== 'ock' && strana !== 'proj') return null;
  let r = null;
  try { r = (typeof vysledekStrany === 'function') ? vysledekStrany(zak, varianta, strana, jekly) : null; } catch (e) { r = null; }
  const rOck = strana === 'ock' ? r : null, rProj = strana === 'proj' ? r : null;
  const radky = [];
  let celkem = null;
  if (rOck && rOck.sekce) {
    const pocitane = [].concat(rOck.sekce.hrubaOck || [], rOck.sekce.mustky || [], rOck.sekce.oplasteni || [], rOck.sekce.rezie || []);
    KRYCI_HODINY_OCK.forEach(def => {
      const casti = pocitane.filter(x => x && def.cesty.indexOf(x.cenaPath) >= 0)
        .map(x => Math.round(+x.mnozstvi || 0)).filter(h => h > 0);
      if (!casti.length) return;
      const h = casti.reduce((a, b) => a + b, 0);
      let detail = casti.length > 1 ? ' (' + casti.join(' + ') + ')' : '';
      if (def.montaz && rOck.montaz && rOck.montaz.hodCelkem > 0 && rOck.montaz.hod1osoba > 0) {
        const osob = Math.round(rOck.montaz.hodCelkem / rOck.montaz.hod1osoba);
        const jeden = Math.round(rOck.montaz.hod1osoba);
        if (osob > 1 && Math.round(rOck.montaz.hodCelkem) === h)
          detail = ' (' + osob + ' os.' + (osob * jeden === h ? ' × ' + jeden + ' h' : '') + ')';
      }
      radky.push([def.popis, kryciHodinyText(h) + detail]);
      celkem = (celkem || 0) + h;
    });
  }
  if (rProj && Array.isArray(rProj.sekce)) {
    const pausal = [];
    Object.keys(KRYCI_HODINY_PROJ).forEach(k => {
      const s = rProj.sekce.find(x => x && x.key === k);
      if (!s || !(+s.celkem > 0)) return;                 // činnost se nenabízí
      const casti = (s.polozky || []).filter(p => p && p.typ === 'hod' && !p.vyrazeno)
        .map(p => ({ n: String(p.nazev || '').trim(), h: Math.round((+p.hodiny || 0) + (+p.rezerva || 0)) }))
        .filter(x => x.h > 0);
      if (!casti.length) { pausal.push(KRYCI_HODINY_PROJ[k]); return; }
      const h = casti.reduce((a, x) => a + x.h, 0);
      const detail = casti.length > 1 ? ' (' + casti.map(x => x.n + ' ' + x.h).join(' + ') + ')' : '';
      radky.push([KRYCI_HODINY_PROJ[k], kryciHodinyText(h) + detail]);
      celkem = (celkem || 0) + h;
    });
    if (pausal.length) radky.push([pausal.join(' / '), 'paušál (bez hodin)']);
    const sazby = (typeof NABIDKA_PROJ_SAZBY !== 'undefined') ? NABIDKA_PROJ_SAZBY : null;
    if (typeof nabidkaProjNabiziAD === 'function' && nabidkaProjNabiziAD(varianta))
      radky.push(['autorský dozor', 'max. ' + ((sazby && sazby.autorskyDozorMaxHodin) || 30) + ' h / měsíc (do celku se nepočítá)']);
  }
  if (!radky.length) return null;
  radky.push(['celkem', celkem == null ? '—' : kryciHodinyText(celkem)]);
  return { sloupce: ['', strana === 'ock' ? 'OCK' : 'PROJ'], radky };
}
/* Sekce krycího listu s hodinami — jen verze Backoffice, jen strana listu. */
function kryciHodinySekce(zak, varianta, jekly, verze, strana) {
  if (verze !== 'bo') return null;
  const h = kryciHodiny(zak, varianta, jekly, strana);
  return h ? { sekce: 'Hodiny z kalkulace', sloupce: h.sloupce, radky: h.radky } : null;
}

function kryciData(zak, varianta, jekly, verze) {
  if (typeof vzTiskHlidej === 'function') vzTiskHlidej(zak);   // VZ-E2 (revize U3): jen z pohledu zákazníka
  const c = kryciCtx(zak, varianta, jekly);
  const kl = varianta.data.kryci || { hodnoty: {} };
  const sekce = KRYCI_SEKCE.map(s => {
    const radky = s.pole.filter(p => p.verze.includes(verze) && (!p.jenKdyz || p.jenKdyz(c))).map(p => [p.label, kryciTiskHodnota(p, kryciHodnota(p, kl, c))]);
    return radky.length ? { sekce: s.sekce, radky } : null;
  }).filter(Boolean);
  const sachty = kryciSachtySekce(c);    // VS-E5: za Základními údaji, jen víc šachet
  if (sachty) sekce.splice(sekce.findIndex(x => x.sekce === 'Základní údaje') + 1, 0, sachty);
  const hodiny = kryciHodinySekce(zak, varianta, jekly, verze, 'ock');   // konec listu BO, jen OCK (15. 10. 2026)
  if (hodiny) sekce.push(hodiny);
  const verzeNazev = verze === 'techdata' ? 'Techdata' : 'Backoffice';
  /* VZ-F1 (VZ-N4, #656): u dalšího zákazníka číslo jako v jeho CN — s příponou
   * varianty (…9801.2-C, cisloSVariantou). Řídící a jeden zákazník beze změny. */
  const pism = typeof vzPismenoPohledu === 'function' ? vzPismenoPohledu(zak) : '';
  const cisloKl = pism && typeof cisloSVariantou === 'function' ? String(cisloSVariantou(zak, varianta) || '').replace(/\s+/g, '')
    : (typeof vzPismenoPohledu === 'function' ? vzCisloSPismenem(zak.cislo, pism) : zak.cislo);
  const nazevSouboru = (typeof nazevExportu === 'function' ? nazevExportu : require('./nazvy_souboru.js').nazevExportu)('kryci-list', { cislo: cisloKl, oblast: 'ock', list: verzeNazev });   // VZ-E2: …-B   // #533
  return { nadpis: 'Krycí list zakázky OCK — ' + verzeNazev, sekce, nazevSouboru, verze, verzeNazev };
}

/* VÝSTUP KRYCÍHO LISTU = sekce + interní poznámky k zakázce (IK, J. V.
 * 4. 11. 2026). Pole „Interní poznámky k zakázce“ jde do tisku i Wordu obou
 * verzí (BO i Tech) krycího listu OCK i PROJ MEZI „Základní údaje“ a
 * „Dodavatel (naše firma)“ (změna zadání J. V. 4. 11. odpoledne — původně
 * první sekce); prázdné se netiskne. Schválně NENÍ v `kryciData().sekce` —
 * z té bere náhled zápisu do Pipedrive (prodPdZapis) a pole do CRM nepatří. */
const KRYCI_IK_ZA_SEKCI = 'Základní údaje';
function kryciVystupSekce(zak, sekce) {
  const f = (typeof poznamkyKryciSekce === 'function') ? poznamkyKryciSekce
    : (typeof require === 'function' ? require('./poznamky.js').poznamkyKryciSekce : null);
  const ik = f ? f(zak) : null;
  const s = (sekce || []).slice();
  if (!ik) return s;
  const i = s.findIndex(x => x && x.sekce === KRYCI_IK_ZA_SEKCI);
  s.splice(i + 1, 0, ik);          // bez Základních údajů (nemělo by nastat) na začátek
  return s;
}

/* registrace obou verzí do jednotného registru dokumentů (generují se od nuly) */
if (typeof dokumentRegistruj === 'function') {
  [['bo', 'Backoffice'], ['techdata', 'Techdata']].forEach(([verze, label]) => {
    dokumentRegistruj('kryci_' + verze, {
      nazev: 'Krycí list zakázky OCK – ' + label,
      generate: (zak, varianta, jekly) => {
        const d = kryciData(zak, varianta, jekly, verze);
        return { blob: docxDokumentBlob(d.nadpis, kryciVystupSekce(zak, d.sekce)), nazevSouboru: d.nazevSouboru, data: d };
      },
    });
  });
}

/* Které sekce krycího listu se zobrazují i v souhrnu cenové nabídky (pod
 * „Celkem s DPH"). Zadání 5. 8. 2026: obchodník má smluvní a platební podmínky
 * vidět a upravovat rovnou u nabídky, ne až v krycím listu. Není to kopie —
 * souhrn nabídky vykresluje TYTÉŽ řádky odsud a zapisuje do TÉHOŽ úložiště
 * (varianta.data.kryci.hodnoty), takže se změna projeví na obou místech.
 * Názvy musí přesně odpovídat `sekce` v KRYCI_SEKCE výše; test_nabidka_podminky.js
 * to hlídá, aby přejmenování sekce nabídku tiše nevyprázdnilo. */
const KRYCI_NABIDKA_SEKCE = ['Typ smlouvy a produktu', 'Platební podmínky', 'Termín dodání'];

/* ---------- symboly {{PODM_…}} do šablony nabídky (5. 8. 2026, #147) --------
 *
 * Zadání: „Navaž v šabloně % platebních podmínek a splatností na informaci
 * z kalkulace sekce smluvní a platební podmínky."
 *
 * Do teď byla procenta splátek (50 % / 40 % / zbytek) i splatnost (14 dní)
 * natvrdo vepsaná v .docx šabloně. Obchodník je mohl v souhrnu nabídky nebo
 * v krycím listu přepsat, jenže dokument o tom nevěděl — ze stejné zakázky pak
 * odešla nabídka s jinými podmínkami, než jaké nesl krycí list pro backoffice.
 *
 * Symboly se nevypisují ručně, ale odvozují se z KRYCI_NABIDKA_SEKCE, tedy
 * z týchž sekcí, které obchodník vidí pod „Celkem s DPH". Přidané pole tak
 * dostane symbol samo od sebe a nemůže zůstat bez vazby na šablonu.
 *
 * Ke každému poli vznikají tři podoby, protože v šabloně jsou tři různá místa:
 *   {{PODM_ZALOHA1}}        celý text pole tak, jak ho obchodník vidí
 *                           („50 % – po podpisu smlouvy")
 *   {{PODM_ZALOHA1_PROC}}   samotné procento („50 %") do věty, která už slovo
 *                           „ve výši" obsahuje
 *   {{PODM_ZALOHA1_CISLO}}  holé číslo („50") tam, kde za ním v šabloně stojí
 *                           jednotka („… {{PODM_SPLATNOST_DNI_CISLO}} dní …")
 */
const PODM_PREFIX = 'PODM_';

/* `splatnostDni` → `SPLATNOST_DNI`, `fakturaKonc` → `FAKTURA_KONC`.
 * Číslice se od písmen neoddělují, aby `zaloha1` zůstalo `ZALOHA1`. */
function kryciSymbolId(id) {
  return String(id == null ? '' : id).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();
}

/* První číslo v textu. Desetinná čárka zůstává česky — do dokumentu jde tak,
 * jak ji obchodník napsal, nic se nepřevádí na tečku. */
function kryciCisloZTextu(t) {
  const m = String(t == null ? '' : t).match(/-?\d+(?:[.,]\d+)?/);
  return m ? m[0] : '';
}

/* Procento se pozná POUZE podle znaku %. „14" ve splatnosti jsou dny; kdyby
 * z toho tahle funkce udělala „14 %", odešla by nabídka s platební podmínkou,
 * kterou nikdo nezadal. Totéž pravidlo jako u cen: co v datech není, se
 * nedopočítává — symbol zůstane prázdný a člověk to ve Wordu doplní. */
function kryciProcentoZTextu(t) {
  const m = String(t == null ? '' : t).match(/(-?\d+(?:[.,]\d+)?)\s*%/);
  return m ? m[1] + ' %' : '';
}

/* Společný stavitel symbolů pro OCK i PROJ. `hodnota(pole)` si každá strana
 * dodá vlastní (kryciHodnota / kryciProjHodnota nad svým úložištěm), aby se
 * podmínky obou částí zakázky nikde nepotkaly. */
function kryciSymbolyZeSekci(sekce, nazvy, hodnota, P) {
  const prelozit = (typeof P === 'function') ? P : (x => x);
  const pole = (sekce || [])
    .filter(s => (nazvy || []).indexOf(s.sekce) >= 0)
    .reduce((a, s) => a.concat(s.pole), []);
  const texty = pole.map(p => {
    let h = '';
    try { h = hodnota(p); } catch (e) { h = ''; }
    return String(h == null ? '' : h);
  });
  const out = {};
  /* Napřed skutečná pole. Teprve pak odvozené tvary, a jen pokud si tím
   * nepřepíšou pole se stejným jménem: krycí list má vedle přepínače
   * „Zádržné po dobu záruky" ještě samostatné pole `zadrzneZarukaProc`,
   * jehož symbol se jmenuje stejně jako odvozený _PROC symbol přepínače.
   * Vyhrát musí zadané číslo, ne prázdno odvozené ze slova „Ano". */
  pole.forEach((p, i) => { out[PODM_PREFIX + kryciSymbolId(p.id)] = prelozit(texty[i]); });
  pole.forEach((p, i) => {
    const zaklad = PODM_PREFIX + kryciSymbolId(p.id);
    if (!((zaklad + '_CISLO') in out)) out[zaklad + '_CISLO'] = kryciCisloZTextu(texty[i]);
    if (!((zaklad + '_PROC') in out)) out[zaklad + '_PROC'] = kryciProcentoZTextu(texty[i]);
  });
  return out;
}

/* Ruční hodnota z krycího listu PROJ téže varianty (P9.4 — podpisy a kopie
 * se do krycího listu OCK předvyplní, ať se nepíšou dvakrát). */
/* VZ-E2 (U1): je `id` pole zákazníka krycího listu OCK? (zápis vlastníka v UI) */
function kryciPoleZakaznika(id) {
  return KRYCI_SEKCE.some(s => s.pole.some(p => p.id === id && p.zakaznikPole));
}
/* VZ-E2 (U1): ruční hodnota KL PROJ pole zákazníka patří zákazníkovi pohledu? */
function kryciKlProjVlastni(c, id) {
  if (typeof vzKlVlastni !== 'function' || !c || !c.zak) return true;
  const d = (c.varianta && c.varianta.data) || {};
  const vl = d.kryciProj && d.kryciProj.vzVlastnik && typeof d.kryciProj.vzVlastnik === 'object' ? d.kryciProj.vzVlastnik[id] : '';
  return vzKlVlastni(c.zak, vl);
}
function kryciZKrycihoListuProj(c, id) {
  const d = (c && c.varianta && c.varianta.data) || {};
  /* VZ-E3 (U1): v pohledu zákazníka jeho vlastní ruční hodnota KL PROJ. */
  if (c && c.zak && c.zak.vzPohledZakaznika && typeof vzKlRucni === 'function') {
    const r = vzKlRucni(d.kryciProj, c.zak.vzPohledZakaznika.id, id);
    return String(r == null ? '' : r).trim();
  }
  if (!kryciKlProjVlastni(c, id)) return '';   // VZ-E2 (revize U1): ruční pole KL PROJ jen vlastníkovi
  const h = (d.kryciProj && d.kryciProj.hodnoty) || {};
  return String(h[id] == null ? '' : h[id]).trim();
}
/* #804 (K61-I3, 25. 11. 2026): pole typu datum (Dne, Datum podpisu smlouvy, termíny) se ve
 * výstupu krycího listu (tisk, Word, náhled zápisu prodeje) píše česky, ne ISO 2026-11-25
 * z pole formuláře. TX (J. V. 26. 11. 2026): tvar „25.11.2026" jako nabídka a SoD
 * (= kryciDatumCz). Uložená hodnota beze změny; jiný než ISO text (ruční přepis) projde, jak je. */
function kryciDatumTisk(iso) {
  return iso == null ? '' : kryciDatumCz(iso);
}
function kryciTiskHodnota(pole, v) { return pole && pole.typ === 'date' ? kryciDatumTisk(v) : v; }
function kryciDatumCz(iso) {
  const m = String(iso == null ? '' : iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? m[3] + '.' + m[2] + '.' + m[1] : String(iso == null ? '' : iso);
}

/* Symboly smlouvy o dílo realizace z krycího listu OCK (P9.2, P9.4): pole
 * s klíčem `sod`. Plní se jen neprázdné — co chybí, zůstane ve Wordu {{…}}
 * k doplnění (prázdné plnění by symbol beze stopy smazalo). Datum ve tvaru
 * jako v nabídce (DD.MM.RRRR). */
function kryciSodSymboly(zak, varianta, jekly, placeholders) {
  const P = placeholders || {};
  const c = kryciCtx(zak, varianta, jekly);
  const kl = (varianta && varianta.data && varianta.data.kryci) || { hodnoty: {} };
  KRYCI_SEKCE.forEach(s => s.pole.forEach(p => {
    if (!p.sod) return;
    let v = String(kryciHodnota(p, kl, c) || '').trim();
    if (v && p.typ === 'date') v = kryciDatumCz(v);
    if (v) P[p.sod] = v;
  }));
  /* Záruka (K18-N100): šablona píše „po dobu {{SOD_ZARUKA_MESICU}} měsíců",
   * do symbolu jde jen číslo z krycího listu (zamčená varianta z doby
   * odeslání). Bez čísla zůstane {{…}} k doplnění. */
  const pz = KRYCI_SEKCE.reduce((a, s) => a || s.pole.find(p => p.id === 'zarukaMesicu'), null);
  const zaruka = pz ? kryciCisloZTextu(kryciHodnota(pz, kl, c)) : '';
  if (zaruka) P.SOD_ZARUKA_MESICU = zaruka;
  return P;
}

/* ZÁMEK DRŽÍ I PŘEDVYPLNĚNÉ PODMÍNKY (P9.5, rozhodnutí J. V. 29. 9. 2026).
 * Po odeslání zamrzly jen ruční přepisy krycího listu (jsou v datech
 * varianty); co bylo předvyplněné z Nastavení (platnost, fakturace, termín,
 * obchodník, datum), se počítalo znovu — smlouva vystavená po změně
 * Nastavení tak mohla nést jiné podmínky, než jaké odešly v nabídce.
 * Při prvním zamčení se proto předvyplněné hodnoty opíšou do
 * data.kryci.zmrazeno; data zamčené varianty hlídá server, takže je nikdo
 * nepřepíše. Pole provázaná se zakázkou (bind) se nezmrazují — mají vlastní
 * zdroj. Nezmrazuje se ani pole `nezmrazovat` (datum podpisu smlouvy — platí
 * ke dni tisku smlouvy, ne odeslání nabídky; J. V. 1. 10. 2026, Q10).
 * Vrací počet zmrazených polí. */
function kryciZmrazPodminky(zak, varianta, jekly) {
  if (!varianta || !varianta.data) return 0;
  const d = varianta.data;
  if (!d.kryci || typeof d.kryci !== 'object') d.kryci = { hodnoty: {} };
  const h = d.kryci.hodnoty || {};
  const c = kryciCtx(zak, varianta, jekly);
  c.zmrazeno = null;                         // čerstvě z Nastavení, ne ze staršího zmrazení
  const out = {};
  KRYCI_SEKCE.forEach(s => s.pole.forEach(p => {
    if (p.bind || p.dphBind || p.nezmrazovat || typeof p.prefill !== 'function') return;
    /* ODVOZENÝ ŘÁDEK (Zaměření strojovna, Z1 — J. V. 22. 10. 2026): před
     * zámkem platí hodnota z kalkulace a ruční přepis se nečte. Do v22.10.2
     * ale zámek ten starý, neplatný přepis „oživil" (kryciHodnota ho u zamčené
     * varianty čte) a z řádku se stalo přepínátko bez vazby. Teď se při
     * zamčení zmrazí odvozená hodnota (předvyplnění) a starý přepis se zahodí;
     * po odeslání jde pole přepsat (tabulka J. V.: editovatelné) a ↺ vrátí
     * hodnotu z kalkulace. */
    if (p.odvozene) {
      let vo = '';
      try { vo = p.prefill(c); } catch (e) { vo = ''; }
      if (vo != null && vo !== '') { out[p.id] = String(vo); delete h[p.id]; return; }
    }
    if (h[p.id] !== undefined && h[p.id] !== '') return;      // ruční přepis už je v datech
    let v = '';
    try { v = p.prefill(c); } catch (e) { v = ''; }
    if (v != null && v !== '') out[p.id] = String(v);
  }));
  /* #902 PZ1: neupravený Popis záměru OCK zamrzne v podobě z okamžiku zamčení
   * (první odstavec bere i ZAK.popisZameru, které zámek jinak nedrží). */
  const h902 = d.kryci.hodnoty || {};
  if (!(typeof h902.popisZameruOck === 'string' && h902.popisZameruOck.trim())) {
    const fn = (typeof nabidkaPopisOckVychoziVarianty === 'function') ? nabidkaPopisOckVychoziVarianty
      : ((typeof require === 'function') ? (() => { try { return require('./nabidka.js').nabidkaPopisOckVychoziVarianty; } catch (e) { return null; } })() : null);
    const t = fn ? fn(zak, varianta, jekly) : '';
    if (t) d.kryci.zmrazenoPopisOck = t; else delete d.kryci.zmrazenoPopisOck;
  } else delete d.kryci.zmrazenoPopisOck;
  d.kryci.zmrazeno = out;
  if (typeof vzKlZmrazeno === 'function') vzKlZmrazeno(d.kryci, zak);   // VZ-E2 U2: čí je snímek (jen víc zákazníků)
  /* K3-N2: s předvyplněnými poli zamrznou i věty platebního kalendáře
   * nabídky a díly vět SoD z Firmy (kryciPodmEfVarianty). */
  d.kryci.zmrazenoPodminky = kryciPodm().podminkySnimek(c.firma, ['vety']);
  /* K4-N1 (O10, J. V. 21. 10. 2026): s větami zamrznou i kapitoly IV.–VI.
   * a doložky nabídky OCK (nabidkaKapitolyFirma v nabidka.js). */
  if (typeof firmaKapitolySnimek === 'function')
    d.kryci.zmrazenoPodminky.kapitoly = firmaKapitolySnimek(c.firma);
  /* Značka pravidel platebních podmínek, pod kterými nabídka odešla (D1/D2,
   * 30. 9. 2026) — zamčená varianta bez ní odešla dřív a tiskne se jako
   * dřív (kryciPlatbyStary). */
  d.kryci.pravidlaPlateb = KRYCI_PRAVIDLA_PLATEB;
  return Object.keys(out).length;
}

/* TISK SMLOUVY O DÍLO ZAMKNE ČÍSLO SoD A DATUM PODPISU (#366, V1,
 * 17. 10. 2026). Zmrazení P9.5 proběhne při PRVNÍM zamčení (obvykle
 * odeslání nabídky) a dvě pole smlouvy jím nezamrznou: datum podpisu
 * (`nezmrazovat` — platí ke dni tisku smlouvy) a číslo SoD u nabídky
 * odeslané před v17.10.2 (návrh tehdy neexistoval). Po tisku smlouvy by
 * krycí list i dotisk smlouvy ukazovaly dnešní datum místo data podpisu.
 * Proto se při PRVNÍM tisku smlouvy (zamekPrvniSmlouva) jejich hodnota
 * opíše do ručních hodnot — tytéž, které právě šly do smlouvy. Zápis
 * projde i serverem: pole nejsou v nabídce, takže jsou do tisku smlouvy
 * volná (zamekKryciPoleVolne). Vrací počet opsaných polí. */
const KRYCI_SOD_OPIS = ['cisloSod', 'sodDatumPodpisu'];
function kryciZmrazSod(zak, varianta, jekly) {
  if (!varianta || !varianta.data) return 0;
  const d = varianta.data;
  if (!d.kryci || typeof d.kryci !== 'object') d.kryci = { hodnoty: {} };
  if (!d.kryci.hodnoty || typeof d.kryci.hodnoty !== 'object') d.kryci.hodnoty = {};
  const h = d.kryci.hodnoty;
  const c = kryciCtx(zak, varianta, jekly);
  let n = 0;
  KRYCI_SOD_OPIS.forEach(id => {
    if (h[id] !== undefined && h[id] !== '') return;           // ruční hodnota už v datech je
    const p = KRYCI_SEKCE.reduce((a, s) => a || s.pole.find(x => x.id === id), null);
    if (!p) return;
    const v = kryciHodnota(p, d.kryci, c);
    if (v != null && v !== '') { h[id] = String(v); n++; }
  });
  return n;
}

/* ---------- PLATEBNÍ PODMÍNKY NABÍDKY OCK (etapa A, část 1 — 30. 9. 2026) ----------
 *
 * D1 (nález K18-N94): volba „Bez zálohy" dala ve Wordu větu „1. dílčí daňový
 * doklad ve výši  (bez DPH)…" bez procenta. Šablona CN v13 má tři pevné věty
 * a do první dosazuje {{PODM_ZALOHA1_PROC}}, které u „Bez zálohy" nic nenese.
 * Splátka s 0 % se proto vynechá celá a zbylé dílčí doklady se přečíslují
 * podle pořadí (návrh platebních podmínek 29. 9. 2026, oddíl 2: „doklad se
 * pojmenuje sám podle pořadí") — dílčí faktura 2 (100 % − záloha − konečná,
 * kryciFaktura2Dopocet) se pak tiskne jako 1. dílčí daňový doklad.
 *
 * D2 (rozhodnutí J. V. 29. 9. 2026, pokyn 30. 9.: „teď už by to mělo být
 * možné, prověř to a nastav"): měsíční fakturace z krycího listu se do
 * nabídky promítne schválenou větou místo vět o splátkách. Milníky zůstávají
 * tři firemní, věty o podmínce úhrady u 1. a 2. splátky jako dnes.
 *
 * Znění vět je znění šablony CN v13 — slovník (preklad.js) je zná, v cizím
 * jazyce je přeloží vzor s pořadím a procentem. Věty skládá aplikace pro
 * šablonu CN v14 ({{PODM_PLATEBNI_KALENDAR}} — řádek tabulky za větu,
 * {{PODM_FAKTURACE_MESICNE}} — tabulka měsíční fakturace; vyrábí je
 * nastroje/vyrob_sablony.js --cn-v14). Dosavadní symboly {{PODM_ZALOHA1_PROC}}
 * a spol. se plní beze změny, takže šablona v13 tiskne jako dřív; co
 * nevytiskne, hlásí kontrola platbyWordOck.
 *
 * ODESLANÁ NABÍDKA SE NEMĚNÍ (P9.5 / A1): zamčená varianta bez značky
 * `pravidlaPlateb` odešla pod dřívějším pravidlem („měsíční fakturace se do
 * nabídky nepromítne, tiskne se 50/40/10") a tiskne se dál přesně větami v13
 * (i s prázdným procentem, jak odešla). Značku zapíše kryciZmrazPodminky při
 * prvním zamčení. */
const KRYCI_PRAVIDLA_PLATEB = 1;
const KRYCI_FAKTURACE_MESICNE_VETA = 'Fakturace probíhá měsíčně podle skutečně provedených prací.';
const kryciVetaZalohy = (poradi, proc) => poradi + '. dílčí daňový doklad ve výši ' + proc
  + ' (bez DPH) z celkové ceny díla bude vystaven po podpisu SoD. Úhrada tohoto daňového dokladu je podmínkou pro dodržení předem dohodnutých realizačních termínů.';
const kryciVetaFaktury2 = (poradi, proc) => 'Po ukončení výroby, dodání materiálu na stavbu a po zahájení prací bude vystaven '
  + poradi + '. dílčí daňový doklad ve výši ' + proc + ' (bez DPH) z celkové ceny díla. Úhrada tohoto daňového dokladu je podmínkou pro předání díla objednateli.';
const KRYCI_VETA_KONECNA = 'Po ukončení všech výše uvedených prací a po řádném předání a převzetí celého díla předávacím protokolem '
  + 'bude vystaven konečný daňový doklad na zbývající část celkové ceny díla s vyúčtováním DPH v zákonné výši.';
/* Věty šablony CN v13 se symboly — klíče slovníku, ze kterých vznikly EN/DE/FR v13. */
const KRYCI_VETY_V13 = [kryciVetaZalohy(1, '{{PODM_ZALOHA1_PROC}}'), kryciVetaFaktury2(2, '{{PODM_FAKTURA2_PROC}}'), KRYCI_VETA_KONECNA];

/* Procento splátky z textu krycího listu: „Bez zálohy" = 0, jinak první číslo
 * se znakem % (kryciProcentoZTextu); text bez procenta = neznámé (null) —
 * nic se nedopočítává. */
function kryciPlatbaProcento(text) {
  const t = String(text == null ? '' : text);
  if (/bez\s+zálohy/i.test(t)) return { pct: 0, proc: '' };
  const proc = kryciProcentoZTextu(t);
  const pct = proc ? parseFloat(proc.replace(',', '.')) : NaN;
  return isFinite(pct) ? { pct, proc } : { pct: null, proc: '' };
}

/* Zamčená varianta, která odešla před pravidly D1/D2 (bez značky). */
function kryciPlatbyStary(varianta) {
  const d = (varianta && varianta.data) || {};
  return !!(varianta && varianta.zamek && varianta.zamek.zamceno) && !(d.kryci && +d.kryci.pravidlaPlateb >= 1);
}

/* PLATEBNÍ KALENDÁŘ NABÍDKY z krycího listu varianty:
 * { stary, mesicne, splatky: [{ id, text, pct, proc, poradi }], vynechane: [id],
 *   necitelne: [id], hodnoty: { zaloha1, faktura2, fakturaKonc, zpusobFakturace } }.
 * `poradi` = pořadí dílčího dokladu (1, 2), u konečného null. Kontext je
 * lehký: pole platebních podmínek předvyplňuje jen Firma a zmrazení
 * odeslané varianty — výpočet nabídky, který spouští kryciCtx, tu netřeba
 * (test_platby_ock.js hlídá, že hodnoty sedí se symboly {{PODM_…}}). */
function kryciPlatebniKalendar(zak, varianta, jekly) {
  const d = (varianta && varianta.data) || {};
  const kl = d.kryci || { hodnoty: {} };
  const c = { zak, varianta, firma: (typeof firmaAktualni === 'function') ? firmaAktualni() : {},
    zmrazeno: (varianta && varianta.zamek && varianta.zamek.zamceno && d.kryci && d.kryci.zmrazeno) || null };
  const pole = {};
  KRYCI_SEKCE.forEach(s => s.pole.forEach(p => { pole[p.id] = p; }));
  const hodn = id => {
    let v = '';
    try { v = pole[id] ? kryciHodnota(pole[id], kl, c) : ''; } catch (e) { v = ''; }
    return String(v == null ? '' : v);
  };
  const hodnoty = { zaloha1: hodn('zaloha1'), faktura2: hodn('faktura2'), fakturaKonc: hodn('fakturaKonc'),
    zpusobFakturace: hodn('zpusobFakturace') };
  const stary = kryciPlatbyStary(varianta);
  /* Jen volba „Měsíční" z výběru. Vlastní znění (i dřívější „Náš standard
   * / měsíční", P10.5) je dohoda, kterou aplikace nečte. */
  const mesicne = !stary && hodnoty.zpusobFakturace.trim().toLowerCase() === KRYCI_FAKTURACE[1].toLowerCase();
  const splatky = [], vynechane = [], necitelne = [];
  let poradi = 0;
  ['zaloha1', 'faktura2', 'fakturaKonc'].forEach(id => {
    const text = hodnoty[id];
    const konecna = id === 'fakturaKonc';
    const { pct, proc } = kryciPlatbaProcento(text);
    if (pct === 0) { vynechane.push(id); return; }
    if (pct === null && !konecna) {
      necitelne.push(id);
      if (!text.trim()) return;                    // prázdné pole se netiskne (prázdno není nula)
    }
    splatky.push({ id, text, pct, proc, poradi: konecna ? null : ++poradi });
  });
  /* PD2 #771 V4: konečná s pořadím a % jen u neodeslané nabídky a u odeslané se
   * snímkem podmínek, který nese značku `pd2Tisk` (odeslaná po PD2). */
  const sn = varianta && varianta.zamek && varianta.zamek.zamceno ? ((varianta.data && varianta.data.kryci && varianta.data.kryci.zmrazenoPodminky) || null) : undefined;
  const pd2Tisk = sn === undefined || !!(sn && sn.pd2Tisk === 1);
  /* TX: upřesněná věta konečné faktury jen u neodeslané a u odeslané po TX (značka txTisk). */
  const txTisk = sn === undefined || !!(sn && sn.txTisk === 1);
  const kal = { stary, mesicne, splatky, vynechane, necitelne, hodnoty, podmEf: kryciPodmEfVarianty(varianta) };
  /* Neviditelná vlastnost: data kalendáře (platbyOck v datech nabídky, otisky
   * porovnání) zůstanou u staré odeslané nabídky bajt po bajtu stejná. */
  Object.defineProperty(kal, 'pd2Tisk', { value: pd2Tisk, enumerable: false });
  Object.defineProperty(kal, 'txTisk', { value: txTisk, enumerable: false });
  return kal;
}

/* SPLÁTKY OCK = 100 % (SEC-S5, rozhodnutí J. V. 26. 10. 2026 = A, #517).
 * Záloha + dílčí faktura č. 2 + konečná faktura musí dát 100 % (jako
 * planPlateb100 u PROJ). Dopočet dílčí faktury č. 2 (kryciFaktura2Dopocet)
 * při záporném zbytku nic nepřepíše a ruční přepis se nedopočítává —
 * CN a SoD by si odporovaly (např. 70 / 40 / 40). Vrací hlášku, nebo ''.
 * Mlčí u měsíční fakturace, u nabídky odeslané před pravidly plateb
 * a když některé procento nejde přečíst (nic se neodhaduje). Konečná
 * faktura bez procenta („zbývající část") se hlásí jen při součtu nad 100 %. */
function kryciPlatbyOck100(kal) {
  if (!kal || kal.stary || kal.mesicne || !Array.isArray(kal.splatky)) return '';
  if ((kal.necitelne || []).length) return '';
  const konc = kal.splatky.find(s => s.id === 'fakturaKonc');
  const soucet = Math.round(kal.splatky.reduce((a, s) => a + (typeof s.pct === 'number' ? s.pct : 0), 0) * 100) / 100;
  if (konc && konc.pct === null ? soucet <= 100 : soucet === 100) return '';
  const p = id => { const s = kal.splatky.find(x => x.id === id); return s ? (s.pct === null ? '?' : String(s.pct).replace('.', ',')) : '0'; };
  const cislo = String(soucet).replace('.', ',');
  return 'Splátky OCK dávají ' + cislo + ' %, ne 100 % (záloha ' + p('zaloha1') + ' % + dílčí faktura č. 2 '
    + p('faktura2') + ' % + konečná faktura ' + p('fakturaKonc') + ' %). Dílčí faktura č. 2 se nedopočítala — '
    + 'upravte zálohu, dílčí fakturu č. 2 nebo konečnou fakturu v krycím listu OCK. '
    + 'Nabídka by si odporovala a smlouva o dílo nevznikne, dokud součet nebude 100 %.';
}

/* Symboly pro šablonu CN v14 (a online náhled) z kalendáře. P = překlad
 * hodnot do jazyka nabídky (tr), lang jen kvůli francouzské dvojtečce.
 * Konečný doklad nese větu „na zbývající část" — procento nepotřebuje;
 * dílčí doklad bez čitelného procenta dostane řádek „1. dílčí faktura:
 * <text krycího listu>" (vlastní znění zůstane, jak ho obchodník napsal). */
/* PD2 #771 V4 (posudek CN-432, J. V. 25. 11. 2026): očíslovat všechny splátky
 * a u konečné uvést procento. Záloha a dílčí faktura pořadí nesou ({PORADI}),
 * výchozí věta konečné faktury ne. Je-li věta konečné faktury VÝCHOZÍ (Firma
 * ji neupravila) a procento konečné faktury je známé, tiskne se tahle věta;
 * vlastní znění z Firmy a konečná „na zbývající část“ bez čísla beze změny.
 * Cizí jazyk: slovníkový vzor v preklad.js (jako věty záloh). */
const KRYCI_VETA_KONECNA_PROC = 'Po ukončení všech výše uvedených prací a po řádném předání a převzetí celého díla předávacím protokolem '
  + 'bude vystaven {PORADI} konečný daňový doklad ve výši {PROC} (bez DPH) z celkové ceny díla s vyúčtováním DPH v zákonné výši.';
/* TX (J. V. 26. 11. 2026, K65-I2): „bez DPH“ a „s vyúčtováním DPH“ v jedné větě se četlo
 * rozporně — nové znění. Věta PD2 výš = jen dotisk nabídek odeslaných po PD2 a před TX
 * (vznikly jen na testu; snímek podmínek se značkou pd2Tisk, bez txTisk); neschvalovalo se. */
const KRYCI_VETA_KONECNA_TX = 'Po ukončení všech výše uvedených prací a po řádném předání a převzetí celého díla předávacím protokolem '
  + 'bude vystaven {PORADI} konečný daňový doklad na zbývajících {PROC} ceny díla bez DPH, k níž bude připočtena DPH v zákonné výši.';
function kryciVetaKonecna(kal, s, lang, tr_, V) {
  const ef = kal.podmEf || kryciPodmEf();
  const PM = kryciPodm();
  const vlastni = ef && ef.vety && ef.vety.konecna && ef.vety.konecna.cz !== PM.PODMINKY_VYCHOZI.vety.konecna.cz;
  const vlastniJazyk = ef && ef.vety && ef.vety.konecna && lang !== 'cz' && ef.vety.konecna[lang];
  if (kal.pd2Tisk === false || vlastni || vlastniJazyk || typeof s.pct !== 'number' || !(s.pct > 0)) return V('konecna');
  const poradi = (kal.splatky || []).filter(x => x.id !== 'fakturaKonc').length + 1;
  const cesky = PM.podmDosad(kal.txTisk === false ? KRYCI_VETA_KONECNA_PROC : KRYCI_VETA_KONECNA_TX, 'cz', poradi, s.proc);
  return lang === 'cz' ? cesky : tr_(cesky);
}
function kryciPlatebniSymboly(kal, P, lang) {
  const tr_ = (typeof P === 'function') ? P : (x => x);
  if (!kal) return {};
  if (kal.stary) {
    const h = kal.hodnoty || {};
    const vety = KRYCI_VETY_V13.map(v => String(tr_(v))
      .replace('{{PODM_ZALOHA1_PROC}}', () => kryciProcentoZTextu(h.zaloha1))
      .replace('{{PODM_FAKTURA2_PROC}}', () => kryciProcentoZTextu(h.faktura2)));
    return { PODM_PLATEBNI_KALENDAR: vety.join('\n'), PODM_FAKTURACE_MESICNE: '' };
  }
  /* Věty z Firmy (#367 fáze 2b, Q3): česky znění Nastavení, cizí jazyk
   * uložené znění, jinak slovník nad výchozí větou (= dosavadní výstup). */
  const ef = kal.podmEf || kryciPodmEf(), V = (klic, s) => kryciPodm().podminkyVeta(ef, klic, lang, s && s.poradi, s && s.proc, tr_);
  if (kal.mesicne) return { PODM_PLATEBNI_KALENDAR: '', PODM_FAKTURACE_MESICNE: V('mesicne') };
  const dvojtecka = lang === 'fr' ? ' : ' : ': ';
  const vety = (kal.splatky || []).map(s => {
    if (s.id === 'fakturaKonc') return kryciVetaKonecna(kal, s, lang || 'cz', tr_, V);
    if (s.pct === null) return tr_(s.poradi + '. dílčí faktura') + dvojtecka + tr_(s.text);
    return V(s.id === 'zaloha1' ? 'zaloha' : 'faktura2', s);
  });
  return { PODM_PLATEBNI_KALENDAR: vety.join('\n'), PODM_FAKTURACE_MESICNE: '' };
}

/* ---------- SMLOUVA O DÍLO REALIZACE: ZÁRUKA A SPLÁTKY (K18-N100, 1. 10. 2026) ----------
 *
 * Ostrá v30.9.1 (C19, šablona SOD_REALIZACE v1): smlouva převzala cenu
 * a termíny, ale {{SOD_ZARUKA_MESICU}} a {{SOD_SPLATKA1–4_PROC}} zůstaly
 * k ručnímu doplnění, ač krycí list nese 60 měsíců a 50 / 40 / 10.
 * Rozhodnutí J. V. 29. 9. 2026: platební podmínky se dotahují z krycího
 * listu a při rozporu má krycí list přednost (#367, 10.3).
 *
 * Zdroj je TÝŽ platební kalendář jako u nabídky (kryciPlatebniKalendar):
 * „Bez zálohy" splátku vynechá, „Měsíční" dá větu o měsíční fakturaci,
 * zamčená varianta čte hodnoty z doby odeslání (zmrazeno).
 *
 * Šablona v2 (nastroje/vyrob_sablony.js --sod-real) má místo čtyř pevných
 * vět jeden odstavec {{SOD_PLATEBNI_KALENDAR}} — generátor ho zopakuje za
 * každou splátku. Šablona v1 má čtyři pevné věty s milníky smlouvy
 * (po podpisu / po montáži konstrukce / po opláštění / po předání):
 *   1 ← záloha, 2 ← dílčí faktura, 4 ← konečná („zbývajících …"),
 *   věta 3 (druhá dílčí platba, kterou krycí list nemá) a věta zálohy
 *   při „Bez zálohy" zmizí (`odstavcePryc`). Měsíční fakturaci ani víc
 *   dílčích plateb v1 vyjádřit neumí — smlouva pak nevznikne a řekne proč.
 * Splátka bez čitelného procenta zůstane ve v1 jako {{…}} k doplnění.
 * Vrací { symboly, odstavcePryc, chyba }. */
const KRYCI_SOD_VETA_ZALOHY = 'při uzavření této smlouvy o dílo';
const KRYCI_SOD_Z_CENY = 'z celkové ceny díla';
/* cizojazyčná smlouva (#157): konečná splátka jako milník + „zbývajících" */
const KRYCI_SOD_VETA_KONECNA_CIZI = 'po provedení celého díla zhotovitele a jeho předání a převzetí bez vad a nedodělků bránících provozu výtahu';
const KRYCI_SOD_ZBYVAJICI = 'zbývajících';
const KRYCI_SOD_VETA_KONECNA = 'po provedení celého díla zhotovitele a jeho předání a převzetí bez vad a nedodělků bránících provozu výtahu zbývajících';
function kryciSodMilnik(text) {
  /* „40 % – po zahájení montáže" → „po zahájení montáže"; text bez pomlčky
   * zůstane celý (vlastní znění obchodníka). */
  const t = String(text == null ? '' : text).trim();
  const m = t.match(/^\s*-?\d+(?:[.,]\d+)?\s*%\s*[–—-]\s*(.+)$/);
  return m ? m[1].trim() : t;
}
/* Smlouva v cizím jazyce (#157, 17. 10. 2026): řádky seznamu plateb se
 * skládají z týchž dílů přeložených slovníkem (tr) — milník, procento,
 * „z celkové ceny díla". Vlastní znění obchodníka zůstane, jak ho napsal,
 * když ho slovník nezná. */
function kryciSodPlatby(zak, varianta, jekly, sablona, lang) {
  const L = lang || 'cz';
  const P = t => (L !== 'cz' && typeof tr === 'function') ? tr(t, L) : t;
  const kal = kryciPlatebniKalendar(zak, varianta, jekly);
  /* Díly vět z Firmy (#367 fáze 2b): česky Nastavení, cizí uložené znění,
   * jinak slovník nad výchozím dílem (= dosavadní výstup). */
  const ef = kryciPodmEfVarianty(varianta), V = klic => kryciPodm().podminkyVeta(ef, klic, L, null, null, P);
  const sym = sablona && sablona.symboly;
  const ma = (k) => !!sym && (typeof sym.has === 'function' ? sym.has(k) : Array.from(sym).indexOf(k) >= 0);
  const symboly = {}, odstavcePryc = [];
  const cislo = (proc) => String(proc || '').replace(/\s*%\s*$/, '');
  /* seznam plateb (šablona v2, náhled) */
  const radky = kal.mesicne ? [V('mesicne')] : kal.splatky.map(sp => {
    if (sp.pct === null) return P(String(sp.text).trim());
    if (L !== 'cz') {
      /* „<milník> – [zbývajících] N % z celkové ceny díla" — pořadí, které
       * drží ve všech jazycích; čeština zůstává beze změny (níž). */
      const konecna = sp.id === 'fakturaKonc';
      const milnik = sp.id === 'zaloha1' ? V('sodZaloha') : konecna ? V('sodKonecna') : P(kryciSodMilnik(sp.text));
      return milnik + ' – ' + (konecna ? V('sodZbyvajici') + ' ' : '') + sp.proc + ' ' + V('sodZCeny');
    }
    const milnik = sp.id === 'zaloha1' ? V('sodZaloha') : sp.id === 'fakturaKonc' ? V('sodKonecna') + ' ' + V('sodZbyvajici') : kryciSodMilnik(sp.text);
    return milnik + ' ' + sp.proc + ' ' + V('sodZCeny');
  }).filter(Boolean);
  if (radky.length) symboly.SOD_PLATEBNI_KALENDAR = radky.join('\n');
  const stara = !!sym && !ma('SOD_PLATEBNI_KALENDAR') && ['SOD_SPLATKA1_PROC', 'SOD_SPLATKA2_PROC', 'SOD_SPLATKA3_PROC', 'SOD_SPLATKA4_PROC'].some(ma);
  /* šablona v1 (i bez informace o šabloně se symboly v1 plní — náhled) */
  const sp = id => kal.splatky.find(x => x.id === id);
  const z = sp('zaloha1'), f2 = sp('faktura2'), k = sp('fakturaKonc');
  if (!kal.mesicne) {
    if (z && z.pct !== null) symboly.SOD_SPLATKA1_PROC = cislo(z.proc);
    if (f2 && f2.pct !== null) symboly.SOD_SPLATKA2_PROC = cislo(f2.proc);
    if (k && k.pct !== null) symboly.SOD_SPLATKA4_PROC = cislo(k.proc);
  }
  /* Součet splátek ≠ 100 % (SEC-S5, #517): smlouva nevznikne. */
  let chyba = kryciPlatbyOck100(kal);
  if (stara && !chyba) {
    if (kal.mesicne)
      chyba = 'Šablona smlouvy o dílo realizace má čtyři pevné splátky a měsíční fakturaci z krycího listu OCK vyjádřit neumí. '
        + 'Nahrajte šablonu SoD realizace se seznamem plateb {{SOD_PLATEBNI_KALENDAR}} (Nastavení → Šablony dokumentů), nebo změňte způsob fakturace v krycím listu OCK.';
    else {
      if (kal.vynechane.indexOf('zaloha1') >= 0) odstavcePryc.push('SOD_SPLATKA1_PROC');
      if (kal.vynechane.indexOf('faktura2') >= 0) odstavcePryc.push('SOD_SPLATKA2_PROC');
      odstavcePryc.push('SOD_SPLATKA3_PROC');
    }
  }
  return { symboly, odstavcePryc, chyba, kalendar: kal };
}

/* ---------- POKUTA ZA PRODLENÍ ZHOTOVITELE VE SMLOUVĚ (1. 10. 2026) ----------
 *
 * Rozhodnutí J. V. k návrhu SoD (Q5): věta „Zhotovitel se zavazuje zaplatit
 * objednateli smluvní pokutu ve výši … % z ceny díla …" bere v šabloně SoD
 * realizace v2 sazbu z pokuty za prodlení DODÁVKY ({{PODM_POKUTA_DODAVKA_PROC}}),
 * ne ze splatnosti — v1 tam měla symbol pokuty za prodlení zákazníka
 * s placením. Co s větou udělat, řekne stav sazby z krycího listu:
 *   'nula'      volba „0" (bez pokuty), ručně „0 %" nebo „bez pokuty" —
 *               věta ve smlouvě nemá co říct a vypustí se celá (sod.js),
 *   'procento'  čitelné procento — symbol se vyplní,
 *   'necitelne' vlastní znění bez procenta (i prázdno) — symbol zůstane ve
 *               Wordu {{…}} k doplnění; prázdno by dalo „ve výši  % z ceny".
 * Totéž platí pro SoD projekce s pokutou za nedodržení termínu (Q6). */
function kryciPokutaStav(text) {
  const t = String(text == null ? '' : text).trim();
  if (/^0+(?:[.,]0+)?(?:\s*%.*)?$/.test(t) || /^bez\s+(?:smluvní\s+)?pokut/i.test(t)) return 'nula';
  const proc = kryciProcentoZTextu(t);
  if (!proc) return 'necitelne';
  return parseFloat(proc.replace(',', '.')) === 0 ? 'nula' : 'procento';
}

/* Hodnota jednoho pole krycího listu OCK bez výpočtu nabídky — lehký
 * kontext jako u platebního kalendáře (pole podmínek předvyplňuje jen Firma
 * a zmrazení odeslané varianty): ruční přepis > zmrazené > předvyplnění. */
function kryciPoleHodnota(zak, varianta, id) {
  const d = (varianta && varianta.data) || {};
  const c = { zak, varianta, firma: (typeof firmaAktualni === 'function') ? firmaAktualni() : {},
    zmrazeno: (varianta && varianta.zamek && varianta.zamek.zamceno && d.kryci && d.kryci.zmrazeno) || null };
  const p = KRYCI_SEKCE.reduce((a, s) => a || s.pole.find(x => x.id === id), null);
  if (!p) return '';
  let v = '';
  try { v = kryciHodnota(p, d.kryci || { hodnoty: {} }, c); } catch (e) { v = ''; }
  return String(v == null ? '' : v);
}

function kryciPodminkoveSymboly(zak, varianta, jekly, P) {
  const c = kryciCtx(zak, varianta, jekly);
  const kl = (varianta && varianta.data && varianta.data.kryci) || { hodnoty: {} };
  return kryciSymbolyZeSekci(KRYCI_SEKCE, KRYCI_NABIDKA_SEKCE, p => kryciHodnota(p, kl, c), P);
}

if (typeof module !== 'undefined')
  module.exports = { kryciMustkyText, kryciMustkyPoSachtach, kryciSachtySekce, KRYCI_SACHTY_SEKCE, kryciPlatbyOck100, kryciHodiny, kryciHodinySekce, KRYCI_HODINY_OCK, kryciKc, KRYCI_SEKCE, KRYCI_NABIDKA_SEKCE, KRYCI_DPH_SAZBY, KRYCI_POKUTY, KRYCI_ZALOHY, KRYCI_LIMIT_POKUT, kryciPokutySazby, kryciLimitVolby, kryciPodmEf, kryciPodmEfVarianty, KRYCI_FAKTURACE, kryciCtx, kryciHodnota,
    kryciData, kryciVystupSekce, KRYCI_IK_ZA_SEKCI, kryciMigraceZadrzne, kryciMigraceSazbaDph,
    PODM_PREFIX, kryciSymbolId, kryciCisloZTextu, kryciProcentoZTextu,
    kryciTerminDodani, kryciTerminDodaniText, kryciTerminSJednotkou, kryciTydnu,
    kryciSymbolyZeSekci, kryciPodminkoveSymboly, kryciSodSymboly, kryciZmrazPodminky, KRYCI_SOD_OPIS, kryciZmrazSod, kryciDatumCz,
    kryciZKrycihoListuProj,
    kryciFaktura2Dopocet, kryciFaktura2Sync,
    KRYCI_PRAVIDLA_PLATEB, KRYCI_FAKTURACE_MESICNE_VETA, KRYCI_VETY_V13, KRYCI_VETA_KONECNA_PROC, KRYCI_VETA_KONECNA_TX, kryciVetaKonecna, kryciPlatbaProcento, kryciPlatbyStary,
    kryciPlatebniKalendar, kryciPlatebniSymboly, kryciSodPlatby, kryciSodMilnik,
    KRYCI_MISTO_PLNENI, KRYCI_DPH_REZIMY, KRYCI_EU_DIC, kryciDphRezimVychozi, kryciDnesIso, kryciDatumNabidky, kryciPokutaStav, kryciPoleHodnota, kryciDatumTisk, kryciTiskHodnota };
