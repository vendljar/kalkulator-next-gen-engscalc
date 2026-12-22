/* ============================================================
 * ZAKÁZKA A VARIANTY – datový model + serializace
 * Zakázka (číslo CN) má N variant; každá varianta nese kompletní
 * stav: zadání OCK, ceník, techn. specifikaci i kalkulaci PROJ.
 * Právě jedna varianta je „řídící“ (aktuálně platná).
 *
 * Ukládání: zatím JSON soubor (StorageAdapter 'file'). Rozhraní je
 * připravené pro budoucí backendy (Google Sheets / server+SQLite /
 * Pipedrive) – stačí implementovat save/load/list se stejným tvarem dat.
 * ============================================================ */

const ZAKAZKA_SCHEMA = 2;

/* ============================================================
 * CENÍK JAKO ZDROJ PRAVDY PRO PÁR POLÍ ZADÁNÍ (1. 9. 2026)
 *
 * Zadání J. V.: „hodnoty z ceníku se do atypů a režií nepropisují. Ceník má
 * být zdrojem pravdy. Ovšem tak to není."
 *
 * Od 31. 8. byly rozsahy práce a čísla pro ATYP v ceníku, ale používaly se jen
 * při ZALOŽENÍ zakázky a při zaškrtnutí ATYP. Změna ceníku se do rozdělané
 * kalkulace nepropsala — a to je proti tomu, k čemu ceník je.
 *
 * Pravidlo (stejné jako u globální přirážky, #184, jen o patro níž):
 *   – VYPLNĚNÁ ceníková položka řídí zakázku. Prázdná (nebo nula) neřídí nic
 *     a platí, co je v zakázce — viz cenikVychozi() v cenik.js.
 *   – Co obchodník v kalkulaci SÁM přepsal, zůstává jeho. Ruční změnu si
 *     poznamená `set()` do `data.zadaniRucni`.
 *   – Zamčené (odeslané) a kvitované varianty se nepřepisují nikdy; o to se
 *     stará volající (progSrovnejNedotcene).
 *
 * Pole ATYP se srovnávají jen u zakázky, která ATYP zaškrtnutý MÁ. U ostatních
 * by rezerva 30 % z ceníku znamenala tichou změnu ceny u standardní šachty.
 * ============================================================ */
const ZADANI_Z_CENIKU = [
  { z: 'montazZakladHod', c: 'vychMontazZakladHod', popis: 'Montáž – základ' },
  { z: 'projekceZakladHod', c: 'vychProjekceZakladHod', popis: 'Projekce – základ' },
  { z: 'oplechOstatniKg', c: 'vychOplechOstatniKg', popis: 'Oplechování ostatní – materiál' },
  { z: 'oplechOstatniHod', c: 'vychOplechOstatniHod', popis: 'Oplechování ostatní – práce' },
  /* #899 UIX1: obě rezervy z jedné sazby ceníku. Příplatky se k ní srovnají
   * jen u zakázky, která už má rezervy stejné (zadaniZCeniku, `jednaRezerva`);
   * uložená zakázka s dvěma různými hodnotami je drží (J. V. 9. 12. 2026:
   * „Ceny se samy nemění“), dokud obchodník pole REZERVA nepřepíše. */
  { z: 'rezervaZakladPct', c: 'atypRezervaZakladPct', popis: 'REZERVA základ', atyp: true },
  { z: 'rezervaPriplatkyPct', c: 'atypRezervaZakladPct', popis: 'REZERVA příplatky', atyp: true, jednaRezerva: true },
  { z: 'zamecnikAtypKc', c: 'atypZamecnikKc', popis: 'Zámečník atyp', atyp: true },
];
/* Hodiny navíc se nepočítají z ceníku přímo (jsou to podíly ze základu), ale
 * ruční přepis se u nich hlídá stejně.
 *
 * REZERVY PROFILŮ A PLECHŮ PŘIBYLY 15. 9. 2026 (nález C1). Přepínač ATYP je
 * odjakživa přepisoval, ale v tomhle seznamu nebyly — `zadaniRucniZnac` je
 * tedy odmítal označit a `zadaniRucniJe` u nich vracelo vždycky false.
 * Obchodník je mohl přepsat a aplikace o tom nevěděla; ATYP mu je pak beze
 * stopy vzal. Sazba z ceníku pro ně není (jsou natvrdo 0,30), proto stojí
 * tady a ne v ZADANI_Z_CENIKU. */
const ZADANI_RUCNI_KLICE = ZADANI_Z_CENIKU.map(x => x.z)
  .concat(['montazAtypHod', 'projekceAtypHod', 'rezervaProfilyPct', 'rezervaPlechyPct']);

/* Pole, na která sahá přepínač ATYP. Jeden seznam pro zapnutí i vypnutí —
 * dokud byly vypsané ručně na dvou místech, dvě z nich v jednom ze seznamů
 * chyběla a nikdo si toho půl měsíce nevšiml (C1). */
const ATYP_POLE = ['rezervaProfilyPct', 'rezervaPlechyPct', 'rezervaZakladPct',
  'rezervaPriplatkyPct', 'zamecnikAtypKc', 'montazAtypHod', 'projekceAtypHod'];
const ATYP_NULA = { rezervaProfilyPct: 0, rezervaPlechyPct: 0, rezervaZakladPct: 0,
  rezervaPriplatkyPct: 0, zamecnikAtypKc: null, montazAtypHod: 0, projekceAtypHod: 0 };

/* DATUM DOKUMENTU PATŘÍ VARIANTĚ (nález D2, 15. 9. 2026).
 *
 * Datum bylo vlastností ZAKÁZKY: `novaZakazka()` ho nastavilo jednou a už
 * nikdy. Každá další varianta pak nesla datum založení zakázky — na 0356
 * vyšla varianta z pozdějška s datem 2. 9. Zákazník tak dostal nabídku
 * s datem, které neodpovídá dni odeslání, a u nabídky s omezenou platností
 * to je právně nepříjemné. J. V. 15. 9. 2026: „nová varianta musí mít vždy
 * nové aktuální datum."
 *
 * Datum se proto ukládá na variantu (`v.datum`) a dokumenty čtou tuhle
 * funkci. HISTORICKÉ VARIANTY SE NEMĚNÍ, a to bez migrace: kdo `datum` nemá,
 * spadne na `zak.datum` přesně jako dosud. Nové pravidlo platí od téhle
 * verze dál, jak bylo zadáno — „historické varianty už neměň". */
function variantaDatum(zak, v) {
  const d = v && v.datum;
  return d || ((zak && zak.datum) || '');
}
function dnesIso() { return new Date().toISOString().slice(0, 10); }

/* CO PŘESNĚ UDĚLÁ PŘEPÍNAČ ATYP S HODNOTAMI (nálezy C1 a V39, 15. 9. 2026).
 *
 * Bydlí to tady, a ne v `atypPrepni()` v kalk_ock.js, schválně: v UI to jde
 * ověřit jen čtením zdrojáku jako textu, a takový test pozná změněný TVAR
 * kódu, ne změněné CHOVÁNÍ. První verze sady k tomuhle nálezu tak mlčky
 * prošla i nad mutací „vypnutí zase nuluje". Rozhodovací pravidlo je proto
 * funkce nad prostými daty; v UI zůstala jen ceníková předloha a překreslení.
 *
 * Pravidlo (rozhodnutí J. V.: „nic nenulovat, vracet do předchozího stavu",
 * upřesněné 16. 9. 2026 v 5. kole na tenhle sled):
 *
 *     ATYP zapnuto      → dosadí se předloha
 *     napíšu své číslo  → drží
 *     ATYP VYPNUTO      → drží
 *     zase zapnuto      → dosadí se předloha
 *     zase vypnuto      → drží
 *
 *  ZAPNUTÍ  – uloží snímek stávajících hodnot pro pozdější vypnutí a dosadí
 *             ceníkovou předlohu do VŠECH atypových polí, i do těch, která
 *             obchodník přepsal ručně. Přepínač tak vždycky něco udělá;
 *             kdyby ruční číslo přebíjelo předlohu, byl by pro takové pole
 *             od první ruční úpravy mrtvý.
 *  VYPNUTÍ  – ručně přepsaná pole nechá být, ostatní vrátí do snímku.
 *             Nenuluje; nula se použije jen u zakázky, která snímek nemá,
 *             protože přesně to v ní před zapnutím bylo.
 *
 * POZOR, TOHLE SI ODPORUJE SE STARŠÍ PŘIPOMÍNKOU. Obchodník 10. 9. 2026:
 * „pokud se ta částka změní, tak by ji to tlačítko ATYP měnit zpět na 25 000
 * nemělo." Podle sledu výš ji zpět mění. Rozpor je vědomý a rozhodl ho J. V.
 * 16. 9. 2026 jako pozdější zadání; hlavní důvod původní stížnosti ale trvá
 * splněný: opakované klikání už cenu NEPOSOUVÁ (dřív ubralo 64 000 na
 * 2026-OPR-CN-0290), protože předloha je pokaždé stejná.
 *
 * `predloha` = { klíč: hodnota } z ceníku. `data` je varianta.data kvůli
 * ručním značkám. Mutuje `Z` a nic nevrací — volající beztak překresluje. */
function atypHodnoty(Z, data, zap, predloha, opts) {
  if (!Z) return;
  const rucniJe = (k) => (typeof zadaniRucniJe === 'function') && zadaniRucniJe(data, k, Z);   // #766: po šachtách
  if (zap) {
    Z.atypPredchozi = {};
    ATYP_POLE.forEach(k => { Z.atypPredchozi[k] = Z[k]; });
    /* ZAPNUTÍ AUTOMATEM RUČNÍ POLE NECHÁ (#758, J. V. 24. 11. 2026). Automat
     * (standardAtypAutomat) zapíná ATYP i v témže kroku, kdy obchodník právě
     * napsal svou rezervu — a předloha ji přepsala (10 % → 30 %). Ruční klik
     * na ATYP dosadí předlohu do všech polí jako dosud (16. 9. 2026). */
    const automat = !!(opts && opts.automat);
    ATYP_POLE.forEach(k => { if (!(automat && rucniJe(k))) Z[k] = (predloha || {})[k]; });
    return;
  }
  /* RUČNĚ PŘEPSANÁ HODNOTA VYPNUTÍ ATYP PŘEŽIJE (16. 9. 2026, vyjádření J. V.
   * z 5. kola: „Pokud obchodník při zadání atyp změní položku ručně, pak jí
   * při vypnutí atyp zachovej.").
   *
   * Do teď se ručně přepsaná hodnota sice uložila stranou na příští zapnutí,
   * ale TEĎ se přesto přepsala zpátky. Obchodník tedy viděl, jak mu číslo,
   * které sám napsal, po vypnutí ATYP zmizelo — a jediné, co s tím mohl
   * dělat, bylo napsat ho znovu.
   *
   * Vrací se proto jen pole, kterých se nikdo nedotkl. Ručně přepsaným
   * zůstává i ZNAČKA ruční úpravy: hodnota, kterou obchodník vidí, se nemá
   * přepsat ani z ceníku, a plošné rušení značek (jak to dělal starý kód) by
   * ceníku přesně tohle dovolilo při nejbližším přepočtu. Značka přitom není
   * příslibem, že v poli je pořád obchodníkovo číslo — zapnutí ATYP ho
   * přebije předlohou a značka zůstane; říká jen „tohle pole si spravuje
   * zakázka, ne ceník".
   *
   * Značky se tu NERUŠÍ vůbec — vracená pole jsou z definice ta, která
   * značku nemají, takže by šlo o mazání neexistujícího. */
  const rucne = ATYP_POLE.filter(k => rucniJe(k));
  const vratit = ATYP_POLE.filter(k => rucne.indexOf(k) < 0);
  const pred = Z.atypPredchozi || {};
  vratit.forEach(k => {
    Z[k] = Object.prototype.hasOwnProperty.call(pred, k) ? pred[k] : ATYP_NULA[k];
  });
  delete Z.atypPredchozi;
}

/* S ČÍM ZAČÍNÁ NOVÁ NABÍDKA (9. 9. 2026, zadání J. V.).
 *
 * Nejdřív šlo o rozměry: „v kalkulaci OCK při tvorbě nové cenové nabídky
 * zadávej u vyznačených datových polí jako výchozí nulové hodnoty". Nová
 * nabídka do té doby začínala rozměry vzorové šachty (přejezd 2,7 m, zdvih
 * 17,325 m…), které vypadaly jako vyplněné, takže se přehlédly a v nabídce
 * zůstala cizí stavba. Nula je vidět a musí se přepsat.
 *
 * Týž den přibyly další předvolby: pět nástupišť místo šesti a přechodové
 * plechy i světlík nad šachetními dveřmi odškrtnuté — obojí je doplněk, ne
 * samozřejmost, a zaškrtnutý doplněk se v nabídce snadno přehlédne.
 *
 * DEFAULT_ZADANI se schválně NEMĚNÍ — je to výpočetní vzor, na kterém stojí
 * sada proti Excelu i ostatní testy jádra. Přepisuje se až kopie pro novou
 * variantu (novaVariantaData). Konstrukční předvolby, které se nemění se
 * stavbou (rozteč příčníků, počet sloupků), zůstávají. Klonu varianty ani
 * načtené zakázky se to netýká — ty si nesou svoje. */
const ZADANI_NOVA = {
  prejezd: 0, zdvih: 0, prohluben: 0, sirka: 0, hloubka: 0,   // rozměry vyplní obchodník
  nastupiste: 5,
  prechodovePlechy: false,
  svetlikNadDvermi: false,
  /* Nad dveřmi plechové nadpraží (N58, rozhodnutí J. V. 24. 9. 2026: výchozí
   * volba nové zakázky je plech — pole nad dveřmi nesmí zůstat neoceněné). */
  nadDvermi: 'plech',
  /* Světlíky na bocích dveří „bez" (#375, rozhodnutí J. V. 30. 9. 2026).
   * Je-li vedle dveří mezera, upozorní na ni kontrola před nabídkou. Počet
   * světlíků zůstává prázdný = automaticky nástupiště × 2, až se zvolí výplň. */
  bokyDveri: 'bez',
  /* NOVÁ KALKULACE (ER, rozhodnutí J. V. 24. 11. 2026): engineering jako
   * příplatek mimo nabídku (#757), rezerva příplatků v cenách položek (#758),
   * výstup ze zaměření vždy a statika opláštění podle opláštění (#761).
   * Stará data příznak nemají a počítají postaru (engine.js, kalkNova).
   * Import ani klon příznak nedoplňují. */
  kalkVerze: 2,
  priplatkyVynechat: ['vsgFolie', 'skn', 'engineering'],
};

/* ZÁKLAD PRO SLOUPEC VÝCHOZÍ (16. 9. 2026, nález J. V.: „stále nám nefunguje
 * zaškrtávání výchozích položek").
 *
 * Matice zobrazení ukládá jen ODCHYLKY od základu — hodnota shodná se základem
 * se maže. Základ proto musí být přesně ta hodnota, se kterou NOVÁ zakázka
 * doopravdy začíná; jinak sloupec ukazuje jedno a zakládá se druhé.
 *
 * U přechodových plechů se ty dvě strany rozešly: sloupec se kreslil proti
 * `DEFAULT_ZADANI.prechodovePlechy` (true), ale nová zakázka je bere
 * ze `ZADANI_NOVA` (false). Zaškrtávátko svítilo zapnuté, nová zakázka plechy
 * neměla, a přepnout to nešlo ani jedním směrem: zapnuto = shoda se základem,
 * neuloží se; vypnuto = uloží se false, což je zase totéž. Administrátor klikal
 * do prázdna.
 *
 * Pravidlo bydlí tady, a ne v UI, schválně: takhle se dá otestovat CHOVÁNÍ —
 * „základ se rovná tomu, co má nová zakázka" — a ne jen tvar zápisu.
 * Soubory v src/ui/ se v Node testech nenačítají (nález 16. 9. 2026 při havárii
 * v16.9.5), takže cokoli, co si zaslouží skutečný test, patří do jádra. */
function vychoziZakladVolitelne(key, vychoziZadani) {
  const D = vychoziZadani || (typeof DEFAULT_ZADANI !== 'undefined' ? DEFAULT_ZADANI : {}) || {};
  const ma = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  if (key === 'prechodove')
    return !!(ma(ZADANI_NOVA, 'prechodovePlechy') ? ZADANI_NOVA.prechodovePlechy : D.prechodovePlechy);
  const nv = ZADANI_NOVA.volitelne;
  return !!(ma(nv, key) ? nv[key] : (D.volitelne || {})[key]);
}

/* RUČNÍ ZNAČKY PO ŠACHTÁCH (#766, J. V. 25. 11. 2026). Do té doby jedna mapa
 * na variantu (`data.zadaniRucni`): ruční rezerva v šachtě 1 zabránila
 * automatu ATYP dosadit předlohu i v šachtě 2. Šachta 2+ NOVÉ kalkulace
 * (kalkNova, ER) nese vlastní mapu `zadani.zadaniRucni` — dostane ji při
 * založení / kopii (vsSachtaZadani). Šachta 1, stará kalkulace a šachta 2+
 * založená před #766 (bez vlastní mapy) dál čtou a značí mapu varianty.
 * `Z` je nepovinné: bez něj (nebo pro šachtu 1) platí mapa varianty. */
function zadaniRucniVlastni(data, Z) {
  return !!(Z && typeof Z === 'object' && data && data.ock && Z !== data.ock.zadani
    && typeof kalkNova === 'function' && kalkNova(Z)
    && Z.zadaniRucni && typeof Z.zadaniRucni === 'object' && !Array.isArray(Z.zadaniRucni));
}
function zadaniRucniMapa(data, Z) {
  if (zadaniRucniVlastni(data, Z)) return Z.zadaniRucni;
  if (!data || typeof data !== 'object') return {};
  if (!data.zadaniRucni || typeof data.zadaniRucni !== 'object') data.zadaniRucni = {};
  return data.zadaniRucni;
}
function zadaniRucniJe(data, klic, Z) {
  if (zadaniRucniVlastni(data, Z)) return !!Z.zadaniRucni[String(klic)];
  return !!(data && data.zadaniRucni && data.zadaniRucni[String(klic)]);
}
function zadaniRucniZnac(data, klic, Z) {
  if (ZADANI_RUCNI_KLICE.indexOf(String(klic)) < 0) return false;
  zadaniRucniMapa(data, Z)[String(klic)] = true;
  return true;
}
function zadaniRucniZrus(data, klice, Z) {
  const m = zadaniRucniMapa(data, Z);
  (klice || ZADANI_RUCNI_KLICE).forEach(k => { delete m[String(k)]; });
}

/* Srovná pole zadání s ceníkem varianty. Vrací { zmen, pole:[{klic,popis,stara,nova}] }. */
function zadaniZCeniku(data) {
  const out = { zmen: 0, pole: [] };
  if (!data || !data.ock || !data.ock.zadani || !data.cenik) return out;
  if (typeof cenikVychozi !== 'function') return out;
  const z = data.ock.zadani, c = data.cenik;
  const dveRezervy = Math.abs((+z.rezervaZakladPct || 0) - (+z.rezervaPriplatkyPct || 0)) > 1e-9;
  ZADANI_Z_CENIKU.forEach(m => {
    if (m.atyp && !z.atyp) return;
    if (m.jednaRezerva && dveRezervy) return;   // #899: uložené dvě rezervy se samy nemění
    if (zadaniRucniJe(data, m.z)) return;
    const nova = cenikVychozi(c, m.c, null);
    if (nova === null || nova === undefined) return;      // prázdná položka nic neřídí
    const stara = z[m.z];
    if (String(stara) === String(nova)) return;
    z[m.z] = nova;
    out.zmen++;
    out.pole.push({ klic: m.z, popis: m.popis, stara, nova });
  });
  return out;
}

function novaVariantaData() {
  const cenik = JSON.parse(JSON.stringify(DEFAULT_CENIK));
  const zadani = JSON.parse(JSON.stringify(DEFAULT_ZADANI));
  Object.assign(zadani, JSON.parse(JSON.stringify(ZADANI_NOVA)));   // předvolby nové nabídky (9. 9. 2026)
  const data = {
    /* VÝCHOZÍ JE MODEL 2 (17. 9. 2026, rozhodnutí J. V. po rozboru nálezu V9:
     * „souhlas s modelem 2, nově v aplikaci už nastav jako výchozí model 2").
     *
     * Do teď začínala nová zakázka Modelem 1, tedy 1:1 s excelovou předlohou
     * VČETNĚ jejích chyb. Ty se mezitím jedna po druhé doložily — u lakování
     * (V9) jsou to tři: předloha nelakuje lemování venkovní šachty, má
     * prohozenou podmínku int/ext u dvou řádků plechů a lakuje oplechování
     * podest, které venku není. Model 2 je všechny opravuje.
     *
     * STARŠÍ ZAKÁZKY SE NEMĚNÍ. `fixes` je pole UVNITŘ varianty, ne globální
     * nastavení, a uzamčené varianty navíc `set()` nepustí — takže tahle
     * změna platí jen pro nově zakládané. Model 1 zůstává v přepínači kvůli
     * porovnání s předlohou. */
    ock: { zadani, fixes: true },
    cenik,
    /* Řada ceníku (#181, 31. 8. 2026): nová zakázka i nová varianta jsou
     * VŽDY tuzemské (rozhodnutí J. V.); na zahraniční se přepíná vědomě
     * v hlavičce a přepnutí se nejdřív zeptá. */
    cenikRada: 'cr',
    /* Zakázkové hodnoty, které obchodník sám nastavil (31. 8. 2026). Nová
     * zakázka nemá nastaveno nic — přirážka i sazba DPH se proto berou
     * z platného ceníku, dokud se jich někdo nedotkne (viz cenik_stari.js). */
    cenikRucni: {},
    /* Autorský dozor nová varianta NENABÍZÍ (rozhodnutí J. V. 14. 10. 2026);
     * volba se dosazuje rovnou, aby šlo poznat starší data bez ní — ta
     * tisknou AD jako dřív (nabidkaProjNabiziAD v nabidka_proj.js). */
    proj: { zadani: Object.assign(JSON.parse(JSON.stringify(DEFAULT_ZADANI_PROJ)), { nabizetAD: false }),
            cenik: JSON.parse(JSON.stringify(DEFAULT_CENIK_PROJ)) },
    techspec: JSON.parse(JSON.stringify(DEFAULT_TECHSPEC)),
    kryci: { hodnoty: {} },   // krycí list zakázky OCK – ruční pole (prefill z kalkulace/techspec)
    kryciProj: { hodnoty: {} },   // krycí list zakázky PROJ – ruční pole (prefill z Kalkulace PROJ)
    /* Dvě slevy, každá nad svou cenou (#134, 12. 8. 2026). `sleva` patří
     * k výtahové šachtě, `slevaProj` k projekčním pracím. Mají stejný tvar
     * i stejná pravidla (strop dle role, schvalování nad strop, pojistka
     * minimální marže), ale nikdy se navzájem nepropisují — obě kalkulace
     * spolu nemusí vůbec souviset a většinou nesouvisí. */
    sleva: (typeof slevaDefault === 'function') ? slevaDefault() : null,
    slevaProj: (typeof slevaDefault === 'function') ? slevaDefault() : null,
    // #38: obchodní zaokrouhlení se nové variantě dosazuje ROVNOU, aby šlo
    // poznat zakázku uloženou před #38 (té pole chybí a zůstane vypnuté).
    // Od 4. 8. 2026 má každá část nabídky vlastní nastavení: zaokr = výtahová
    // šachta (OCK), zaokrProj = projekční práce. Obě začínají stejně, ale
    // obchodník je může vést zvlášť – přesně jako slevu a sazbu DPH.
    zaokr: (typeof zaokrDefault === 'function') ? zaokrDefault() : { krok: 100, smer: 'nahoru' },
    zaokrProj: (typeof zaokrDefault === 'function') ? zaokrDefault() : { krok: 100, smer: 'nahoru' },
    /* Co si obchodník v zadání přepsal sám (1. 9. 2026). Nová zakázka nemá
     * přepsané nic, takže ji ceník řídí celou — viz zadaniZCeniku(). */
    zadaniRucni: {},
  };
  /* NOVÁ ZAKÁZKA DOSTANE CENÍK UŽ SLOŽENÝ PRO TUZEMSKOU ŘADU (23. 9. 2026,
   * nález K9-N31 z 9. testovacího kola).
   *
   * Přepočet i přehled „liší se od dnešního ceníku" srovnávají variantu
   * s `cenikDnesniProRadu()`, která v tuzemské řadě nuluje položky „jen
   * zahraničí" (P4, nález N6). Nová zakázka ale brala holý DEFAULT_CENIK,
   * kde taková položka nese tuzemskou hodnotu — takže KAŽDÁ čerstvá
   * tuzemská zakázka hned po založení hlásila rozdíl o −100 % u položky,
   * kterou v tuzemsku nikdo nepočítá. Na cenu to vliv nemělo (výpočet
   * položku v tuzemské řadě vynechává), jen obchodník dostával planý
   * poplach. Teď se nuluje hned tady, stejně jako v přepočtu. */
  if (typeof cenikJenZahrVynuluj === 'function' && typeof CENIK_ZAHR !== 'undefined')
    cenikJenZahrVynuluj(data, CENIK_ZAHR);
  /* Rozsahy práce z ceníku (31. 8. 2026, zadání J. V.). Prázdná nebo nulová
   * ceníková položka nic neřídí a platí hodnota ze sestavení. */
  zadaniZCeniku(data);
  return data;
}

let _varCounter = 0;
function novaVarianta(nazev, data) {
  const ted = new Date().toISOString();
  return { id: 'v' + Date.now().toString(36) + (_varCounter++).toString(36),
           nazev: nazev || 'Varianta 1', zakaznik: '', pozn: '', ridici: false,
           vytvoreno: ted, upraveno: ted,
           data: data || novaVariantaData() };
}

/* Jedinečné id varianty v rámci zakázky (bezpečnostní audit 9. 9. 2026,
 * nález B29). Čas + počítadlo stačí v jednom běhu stránky; po načtení ze
 * složky nebo po obnovení stránky se počítadlo nuluje a dvě varianty
 * založené v téže milisekundě by mohly mít stejné id. Server duplicitní id
 * odmítá (uloIdProblemy), tak si ho klient hlídá sám: pokud id v zakázce
 * už je, přidá se pořadová přípona, dokud není volné. */
function zakazkaUnikatniId(zak, id) {
  const ids = new Set(((zak && zak.varianty) || []).map(v => v && v.id));
  let k = String(id || 'v'), n = 1;
  while (ids.has(k)) k = String(id) + '-' + (n++);
  return k;
}

/* Předloha čísla nabídky – obchodník k ní dopisuje pořadové číslo. Dokud v ní
 * žádné není, není to vyplněná hodnota (viz hlavickaVyplneno níže): v krycím
 * listu PROJ by se jinak místo skutečného čísla z hlavičky OCK ukazoval holý
 * útržek „2026 - OPR - CN - “ a na dokumentu to vypadá jako chybějící číslo. */
const ZAK_CISLO_PREDLOHA = '2026 - OPR - CN - ';

function novaZakazka() {
  const v = novaVarianta('Varianta 1');
  v.ridici = true;
  /* První varianta nese holé číslo od založení (P1 / K13-N53, 24. 9. 2026).
   * Bez pole `pripona` ji zajistiZamek po klonu založeném před prvním
   * uložením bral jako „chybějící" a dal jí .3 — i s vytištěnou nabídkou. */
  v.pripona = 0;
  return {
    schema: ZAKAZKA_SCHEMA,
    cislo: ZAK_CISLO_PREDLOHA,
    nazevAkce: '', adresa: '', objednatel: '', kontakt: '',
    /* Zakázka jen projekce (2. 8. 2026): projekce se někdy prodává samostatně.
     * Příznak vypíná hlídání a porovnávání části OCK; data OCK zůstávají,
     * jen se nikam nepočítají. */
    jenProj: false,
    jenOck: false,
    // IČO objednatele (zadání z 30. 7. 2026). V hlavičce stojí hned za kontaktní
    // osobou. Je to jediný údaj, kterým se objednatel dá jednoznačně určit –
    // název firmy se píše pokaždé jinak („Stavby s.r.o." / „STAVBY s. r. o.").
    // Odsud ho bere krycí list a odsud si ho vezme i dotažení z ARES (#10).
    ico: '',
    // DIČ objednatele (19. 8. 2026): potřebují ho smlouvy o dílo
    // ({{OBJEDNATEL_DIC}}); dotáhne se z ARES spolu s IČO a sídlem.
    dic: '',
    /* Zástupci a kontakty zákazníka (20. 8. 2026) — vstupy do smluv o dílo.
     * Jsou vlastností ZAKÁZKY, ne kalkulace: jednatel ani technik na stavbě
     * se nemění podle toho, jestli počítám šachtu, nebo projekci. Proto sedí
     * v hlavičce, která je od 19. 8. jedna společná pro OCK i PROJ — oba
     * krycí listy tak čtou a zapisují TÁŽ pole a jsou provázané samy od sebe.
     *
     * Telefon a e-mail mají VŽDY vlastní pole (zadání J. V. 20. 8.), nikdy
     * jeden slepenec „tel / mail": jen tak se s nimi dá dál pracovat
     * (proklik, hromadná korespondence, kontrola úplnosti).
     *
     * Osoba „ve věcech smluvních" je zároveň ta, která smlouvu podepisuje —
     * proto má i pozici a žádná zvláštní podpisová pole nejsou. */
    zastupci: {
      smluvniJmeno: '', smluvniPozice: '', smluvniTel: '', smluvniEmail: '',
      obchodniJmeno: '', obchodniTel: '', obchodniEmail: '',
      technickyJmeno: '', technickyTel: '', technickyEmail: '',
      fakturyEmail: '', fakturyTel: '',
      banka: '', ucet: '', zapis: '',
    },
    // KL-2: adresa stavby (`adresa`) a sídlo objednatele jsou dvě různé věci –
    // developer sídlí v Praze a staví v Ostravě. Krycí list potřebuje obě.
    // Prázdné = sídlo se neuvádí; nikdy se sem nedosazuje adresa stavby.
    adresaObjednatele: '',
    popisZameru: '',            // úvodní odstavec cenové nabídky PROJ (OVP-CN)
    // Úvodní fotka cenové nabídky OCK (data URL, aby se přenesla se zakázkou)
    uvodniFoto: '', uvodniFotoNazev: '', uvodniFotoPopis: '',
    /* Úvodní fotka cenové nabídky PROJ (12. 8. 2026) – VLASTNÍ pole, ne sdílené
     * s OCK. Obě nabídky jsou samostatné dokumenty a projekce se často prodává
     * bez šachty; jedno společné pole by znamenalo, že výměna fotky v jedné
     * nabídce tiše přepíše titulní stranu druhé. Přenos mezi částmi je jen
     * na tlačítko, stejně jako u hlaviček. */
    uvodniFotoProj: '', uvodniFotoProjNazev: '', uvodniFotoProjPopis: '',
    datum: new Date().toISOString().slice(0, 10),
    // Hlavička nabídky PROJ je VĚDOMĚ oddělená od hlavičky OCK: projekční část
    // má vlastní číslo nabídky, jinou náplň i jiného objednatele. Nic se mezi
    // nimi nepropisuje automaticky – přenos je jen na výslovné vyžádání
    // (zakazkaKopirujHlavicku / tlačítka u karty „Zakázka – hlavička PROJ" v
    // Přehledu cenových nabídek; z lišty kalkulací zmizela 5. 8. 2026).
    projHlavicka: {
      cislo: ZAK_CISLO_PREDLOHA,
      nazevAkce: '', adresa: '', objednatel: '', kontakt: '',
      ico: '', adresaObjednatele: '',
      datum: new Date().toISOString().slice(0, 10),
    },
    varianty: [v],
    aktivni: v.id,
    /* Číslování variant podle papíru (#320) platí od založení — nová zakázka
     * se nikdy nepřečísluje migrací ze zajistiZamek. Hodnota = PRIPONY_SCHEMA
     * v zamek.js (shodu hlídá test_zamek.js). */
    priponySchema: 2,
  };
}

/* ---------- hlavička OCK vs. hlavička PROJ: dvě nezávislé sady ----------
 * Obě sady mají stejná pole. OCK sedí přímo na zakázce (zak.cislo, …) kvůli
 * zpětné kompatibilitě uložených souborů, PROJ v zak.projHlavicka. */
/* ---------- úvodní fotka do dokumentu (11. 8. 2026) ----------
 *
 * Fotka se do zakázky nahrává už dřív a v online náhledu nabídky se ukazuje.
 * Do Wordu se ale nedostala — šablona měla na titulní straně natvrdo vloženou
 * fotografii jednoho konkrétního domu, takže KAŽDÁ nabídka odcházela s cizí
 * stavbou na první straně.
 *
 * Tohle je jediné místo, kde se skládá, co z fotky jde do dokumentu:
 * obrázek pod symbolem {{UVODNI_FOTO}} (vymění se za tvar v šabloně stejně
 * jako podpis) a k němu dva textové symboly, které si jde do šablony dopsat
 * kamkoli. Když fotka není nahraná, vrací se prázdno — a docxgen tvar ze
 * šablony odstraní. To je schválně: nabídka bez fotky je lepší než nabídka
 * s fotkou cizího objektu.
 *
 * `cast` = 'ock' (výchozí) nebo 'proj'. Každá nabídka má vlastní fotku, ale
 * symbol v šabloně se jmenuje v obou stejně — šablona OCK i šablona PROJ tak
 * zůstávají jednoduché a nemusí vědět, ze kterého pole se čerpá. */
function uvodniFotoPole(cast) {
  return cast === 'proj'
    ? { foto: 'uvodniFotoProj', nazev: 'uvodniFotoProjNazev', popis: 'uvodniFotoProjPopis' }
    : { foto: 'uvodniFoto', nazev: 'uvodniFotoNazev', popis: 'uvodniFotoPopis' };
}
function uvodniFotoObrazky(zak, cast) {
  const p = uvodniFotoPole(cast);
  const f = (zak && zak[p.foto]) || '';
  return uvodniFotoPlatna(f) ? { UVODNI_FOTO: f } : {};   // SEC-M16
}
function uvodniFotoSymboly(zak, cast) {
  const z = zak || {}, p = uvodniFotoPole(cast);
  return {
    UVODNI_FOTO_NAZEV: String(z[p.nazev] || ''),
    UVODNI_FOTO_POPIS: String(z[p.popis] || ''),
  };
}

/* ---------- obrázek jen jako datový zápis (SEC-M16, 3. 11. 2026) ----------
 *
 * Jedna kontrola tvaru pro obrázky, které putují se zakázkou nebo s firmou:
 * logo firmy (firma.js, B18) a úvodní fotka nabídky OCK i PROJ. Podpis má
 * na serveru totéž pravidlo v podpisZkontroluj (sdilene.mjs) — shodu všech
 * tří hlídá test_sec_m16_foto.js.
 *
 * Proč jen `data:image/…;base64,`: odkaz (http(s)://…) by se při každém
 * otevření nabídky stáhl z cizího serveru — v souboru otevřeném z disku
 * (bez CSP) jako sledovací pixel, a Word ho stejně zahodí. SVG je XML, které
 * umí nést skript. `javascript:` a podobné do `src` nepatří nikdy.
 * `typy` = povolené podtypy (výchozí PNG a JPEG jako logo a podpis); fotka
 * smí navíc WEBP, protože ji nahrávání z fotoaparátu/prohlížeče tak vrací. */
const OBRAZEK_TYPY_FOTO = ['png', 'jpeg', 'webp'];
function obrazekDataUrlPlatny(s, typy) {
  if (typeof s !== 'string' || !s) return false;
  const t = (Array.isArray(typy) && typy.length ? typy : ['png', 'jpeg']).join('|');
  return new RegExp('^data:image/(' + t + ');base64,[A-Za-z0-9+/=]+$').test(s);
}
function uvodniFotoPlatna(s) { return obrazekDataUrlPlatny(s, OBRAZEK_TYPY_FOTO); }
/* Zahodí úvodní fotku (OCK i PROJ), která není datový obrázek PNG/JPEG/WEBP.
 * Volá ji importZakazka — tedy otevření souboru, obnova ze zálohy i uložení
 * na serveru jdou touž cestou. Název fotky jde pryč s ní (patří k souboru),
 * popisek zůstává (je to text nabídky). Vrací seznam zahozených ('OCK',
 * 'PROJ'), ať volající může varovat. Zámek se to netýká: fotka leží
 * v hlavičce zakázky, ne v datech varianty. */
function uvodniFotoOcisti(zak) {
  const zahozene = [];
  if (!zak || typeof zak !== 'object') return zahozene;
  [['ock', 'OCK'], ['proj', 'PROJ']].forEach(([cast, nazev]) => {
    const p = uvodniFotoPole(cast);
    const f = zak[p.foto];
    if (f == null || f === '') return;
    if (uvodniFotoPlatna(f)) return;
    zak[p.foto] = ''; zak[p.nazev] = '';
    zahozene.push(nazev);
  });
  return zahozene;
}
function uvodniFotoVarovani(zahozene) {
  if (!Array.isArray(zahozene) || !zahozene.length) return '';
  return 'Úvodní fotka nabídky ' + zahozene.join(' a ') + ' nebyla obrázek nahraný ze souboru '
    + '(PNG, JPEG nebo WEBP) a byla odebrána. Nahrajte ji znovu ze souboru.';
}

const ZAK_HLAVICKA_POLE = ['cislo', 'nazevAkce', 'adresa', 'adresaObjednatele',
  'objednatel', 'kontakt', 'ico', 'datum'];

/* ---------- IČO objednatele ----------
 * Kontrolní číslice, ne délka. Osmimístné číslo s překlepem vypadá jako IČO
 * a projde přes každou kontrolu, která počítá jen znaky – teprve modulo 11
 * pozná, že takové IČO neexistuje. Používá to kontrola zadání (#33) a bude to
 * potřebovat i dotažení firmy z ARES (#10), aby se do rejstříku neposílal
 * dotaz, o kterém dopředu víme, že nemůže dopadnout.
 *
 * Lidé IČO píšou s mezerami („000 00 000"), tak jak ho vidí na faktuře –
 * mezery se proto zahazují, ne trestají. Nic jiného se ale netoleruje:
 * „CZ12345678" je DIČ, ne IČO, a tiché uříznutí prefixu by ze špatně
 * vyplněného pole udělalo správně vyplněné. */
function icoNormalizuj(v) {
  return String(v == null ? '' : v).replace(/\s+/g, '');
}

/* Napsal do pole vůbec někdo něco? (prázdné IČO není chyba – nabídka odchází
 * často dřív, než je objednatel potvrzený) */
function icoVyplneno(v) {
  return icoNormalizuj(v) !== '';
}

function icoPlatne(v) {
  const s = icoNormalizuj(v);
  if (!/^\d{8}$/.test(s)) return false;
  let soucet = 0;
  for (let i = 0; i < 7; i++) soucet += (+s[i]) * (8 - i);
  const zbytek = soucet % 11;
  const kontrolni = zbytek === 0 ? 1 : (zbytek === 1 ? 0 : 11 - zbytek);
  return kontrolni === +s[7];
}

/* Doplní hlavičku PROJ starší zakázce. Aby se při aktualizaci aplikace nic
 * neztratilo, převezme při prvním doplnění hodnoty z hlavičky OCK – od té
 * chvíle už žijí obě hlavičky vlastním životem. */
function zajistiProjHlavicku(zak) {
  if (!zak) return {};
  if (!zak.projHlavicka) zak.projHlavicka = {};
  ZAK_HLAVICKA_POLE.forEach(k => {
    if (zak.projHlavicka[k] == null) zak.projHlavicka[k] = zak[k] || '';
  });
  return zak.projHlavicka;
}

/* Čtení hlavičky PROJ (bez zápisu do dat – bezpečné i pro cizí/stará data). */
function projHlavicka(zak) {
  if (!zak) return {};
  if (zak.projHlavicka) return zak.projHlavicka;
  const h = {};
  ZAK_HLAVICKA_POLE.forEach(k => { h[k] = zak[k] || ''; });
  return h;
}

/* Hlavička PROJ pro VÝSTUPY (krycí list PROJ, nabídka PROJ): pole, které
 * v hlavičce PROJ zůstalo prázdné, se přečte z hlavičky OCK. Bez toho chybí
 * v krycím listu název akce a adresa stavby jen proto, že se hlavička ručně
 * nepřevzala – a obchodník to na dokumentu pozná až pozdě. Do dat se nic
 * nezapisuje: jakmile se pole v hlavičce PROJ vyplní, má přednost, a smazáním
 * se zase vrátí hodnota z OCK. */
/* Vyplněná hodnota hlavičky? Prázdno ani nedopsaná předloha čísla nabídky se
 * za vyplněné nepovažují – právě kvůli nim by dokument vyšel s prázdným
 * (nebo useknutým) údajem, přestože ho aplikace zná z druhé hlavičky. */
function hlavickaVyplneno(v) {
  const s = (v == null) ? '' : String(v).trim();
  return s !== '' && s !== ZAK_CISLO_PREDLOHA.trim();
}

function projHlavickaEfektivni(zak) {
  /* Od 19. 8. 2026 je hlavička JEDNA SPOLEČNÁ (zadání J. V.) — dokumenty PROJ
   * čtou tatáž pole jako OCK. Stará data v zak.projHlavicka se použijí jen
   * jako záchrana, když je společné pole prázdné (zakázky z doby dvou sad). */
  const p = projHlavicka(zak), h = {};
  ZAK_HLAVICKA_POLE.forEach(k => {
    h[k] = hlavickaVyplneno(zak && zak[k]) ? zak[k] : (hlavickaVyplneno(p[k]) ? p[k] : ((zak && zak[k]) || ''));
  });
  return h;
}

/* Číslo nabídky pro projekční část.
 * ZATÍM platí, že krycí list PROJ i cenová nabídka PROJ nesou číslo nabídky
 * z hlavičky OCK (rozhodnutí z 29. 7. 2026) – jedna zakázka, jedno číslo.
 * Není to natvrdo: kdyby OCK číslo nemělo, použije se vlastní číslo hlavičky
 * PROJ, protože dokument bez čísla je horší než číslo z druhé hlavičky.
 * Až se řada PROJ osamostatní, mění se jen tahle funkce – volající místa
 * (kryci_proj.js, nabidka_proj.js) zůstávají. */
function projCisloNabidky(zak) {
  if (hlavickaVyplneno(zak && zak.cislo)) return zak.cislo;
  const p = projHlavicka(zak);
  return hlavickaVyplneno(p && p.cislo) ? p.cislo : ((zak && zak.cislo) || '');
}

/* ---------- která strana zakázky nese cenovku (23. 8. 2026) ----------
 *
 * Zadání J. V.: „Pokud je na projektu spočítaná CN PROJ, neměla by se už
 * počítat CN OCK — buňky v druhé kalkulaci ať zešednou a číslo nabídky ať se
 * drží to kalkulované, aby bylo zřejmé, kde cenovka vznikla."
 *
 * Rozhoduje ČÍSLO NABÍDKY, ne cena: cena se dá spočítat i omylem (výchozí
 * šachta má nenulový základ, i když do ní nikdo nesáhl), kdežto vyplněné
 * číslo je vědomý krok obchodníka — od něj se odvíjí i jméno souboru
 * a záznam v rejstříku. Řada OVP patří projekci, ostatní čísla realizaci.
 *
 * ZÁMEK STRANY = UZAMČENÍ A VYNULOVÁNÍ (P6 / K19-N114, zadání J. V.
 * 1. 10. 2026, potvrzeno 13. 10. 2026): „V případě, že je kalkulace naceněna
 * v OCK, měla by se kalkulace projekce uzamknout a vynulovat. Toto platí
 * vice versa." a „Druhou stranu kalkulace už nebudeme umožňovat počítat —
 * v Pipedrive můžeme beztak evidovat pouze projekci anebo ocelovou
 * konstrukci vždy zvlášť v samostatných nabídkách pod unikátním číslem."
 *   – D6a: výjimka „Počítat i tuhle stranu" (`obeStrany`) se RUŠÍ — příznak
 *     ve starších datech zůstává, ale ignoruje se;
 *   – D6c (výchozí): spouštěč je číslo nabídky + `jenProj` / `jenOck`,
 *     ne cena;
 *   – D6e (výklad): čísla na obou stranách → vede OCK, protože číslo
 *     zakázky (`zak.cislo`) je to, pod kterým se zakázka eviduje;
 *   – bez čísla na obou stranách se počítají obě (obchodník se rozhoduje).
 * Pojem: ZÁMEK STRANY (OCK × PROJ jedné zakázky) nesouvisí se zámkem
 * VARIANTY po tisku (zamekPoTisku, zamek.js) ani se „stranami" dokumentů
 * v jeho otisku (dotisk OCK k zámku PROJ). */
function stranaCislo(zak, strana) {
  if (strana === 'proj') {
    const p = projHlavicka(zak) || {};
    const vlastni = String(p.cislo || '');
    if (hlavickaVyplneno(vlastni)) return vlastni;
    const spolecne = String((zak && zak.cislo) || '');
    return /ovp/i.test(spolecne) ? spolecne : '';
  }
  const c = String((zak && zak.cislo) || '');
  return /ovp/i.test(c) ? '' : c;
}

function stranaMaCislo(zak, strana) {
  return hlavickaVyplneno(stranaCislo(zak, strana));
}

/* Vedoucí (počítaná) strana: 'ock' | 'proj' | '' (bez čísla — počítají se
 * obě). Příznaky `jenProj` / `jenOck` mají přednost před číslem. */
function zakazkaVedouciStrana(zak) {
  if (zak && zak.jenProj) return 'proj';
  if (zak && zak.jenOck) return 'ock';
  if (stranaMaCislo(zak, 'ock')) return 'ock';      // D6e: i když číslo má i PROJ
  if (stranaMaCislo(zak, 'proj')) return 'proj';
  return '';
}

/* Vyřazená (uzamčená a vynulovaná) strana: 'proj' | 'ock' | ''. JEDNO
 * pravidlo pro klienta i server (D6g) — nikde se nesčítá, netiskne ani
 * nekontroluje. Vynulování je pravidlo ČTENÍ (D6b): zadání vyřazené strany
 * zůstává v datech beze změny a po smazání čísla se cena vrátí na korunu. */
function zakazkaVyrazenaStrana(zak) {
  const v = zakazkaVedouciStrana(zak);
  return v === 'ock' ? 'proj' : (v === 'proj' ? 'ock' : '');
}

/* ZÁLOŽKA KALKULACE PO NAČTENÍ ZAKÁZKY (#915 ZL3, zadání J. V. 16. 12. 2026:
 * „po otevření zakázky mě aplikace musí rovnou navést na odpovídající
 * kalkulaci — Kalkulace OCK anebo Kalkulace PROJ"). Rozhoduje vedoucí strana
 * (stejné pravidlo jako zámek strany): PROJ jen u počítané projekce (řada
 * OVP, příznak jenProj); OCK s vynulovanou PROJ částí i zakázka bez čísla
 * → Kalkulace OCK (sloupec Druh v okně ukazuje totéž).
 *   kdy 'nacist'     — otevření z okna Zakázky online / složky / souboru:
 *                      přepne vždy;
 *   kdy 'pokracovat' — Pokračovat v rozpracované zakázce (karta J. V.
 *                      16. 12.: „Načíst + Pokračovat mimo zakázku"): ze
 *                      záložek zakázky (kalkulace, detail, specifikace,
 *                      krycí listy) se nepřepíná, z ostatních (Zákazníci,
 *                      Přehled, Ceník, Schvalování) ano. */
const ZAKAZKA_TABY_ZAKAZKY = ['kalk', 'detail', 'spec', 'specdata', 'kryci', 'proj', 'detailproj', 'kryciproj'];
function zakazkaKalkulaceTab(zak) {
  return zakazkaVedouciStrana(zak) === 'proj' ? 'proj' : 'kalk';
}
function zakazkaTabPoOtevreni(zak, tab, kdy) {
  if (kdy === 'pokracovat' && ZAKAZKA_TABY_ZAKAZKY.indexOf(tab) >= 0) return tab;
  return zakazkaKalkulaceTab(zak);
}

function stranaZamcena(zak, strana) {
  return !!strana && zakazkaVyrazenaStrana(zak) === strana;
}

/* VÝSLEDEK STRANY PRO VÝSTUPY (P6): vyřazená strana → null (vzor dřívějšího
 * `jenProj ? null : …`), jinak vypocetZ / vypocetProjZ (otisk odeslané
 * nabídky, nebo výpočet z dat). vypocetZ / vypocetProjZ samy zůstávají
 * čisté — otisk se nemění (D6d). */
function vysledekStrany(zak, v, strana, jekly) {
  if (stranaZamcena(zak, strana)) return null;
  if (strana === 'proj') {
    if (typeof vypocetProjZ === 'function') return vypocetProjZ(v);
    const d = (v && v.data) || {};
    return d.proj ? vypocetProj(d.proj.zadani, d.proj.cenik) : null;
  }
  if (typeof vypocetZ === 'function') return vypocetZ(v, jekly);
  const d = (v && v.data) || {};
  return (d.ock && d.cenik) ? ((typeof vypocetOckDat === 'function') ? vypocetOckDat(d, jekly)
    : vypocet(d.ock.zadani, d.cenik, jekly, d.ock.fixes)) : null;
}

/* Zakázka, která DŘÍV počítala obě strany (P6, bod 9): vědomé „Počítat
 * i tuhle stranu" (`obeStrany: true`), nebo čísla na obou stranách, u nichž
 * se do 13. 10. 2026 nezamykalo nic. Příznaky jenProj / jenOck stranu
 * přikazovaly vždy, takže takové zakázky obě strany nepočítaly. */
function zakazkaDrivObeStrany(zak) {
  if (!zak || zak.jenProj || zak.jenOck) return false;
  if (zak.obeStrany === true) return true;
  return stranaMaCislo(zak, 'ock') && stranaMaCislo(zak, 'proj');
}

/* Číslo, kterým se zakázka prokazuje navenek: z počítané strany. */
function zakazkaCisloVedouci(zak) {
  const v = zakazkaVedouciStrana(zak);
  if (v) return stranaCislo(zak, v);
  return stranaMaCislo(zak, 'ock') ? stranaCislo(zak, 'ock') : stranaCislo(zak, 'proj');
}

const STRANA_NAZEV = { ock: 'Kalkulaci OCK', proj: 'Kalkulaci PROJ' };

/* Věta pro zábranu dokumentu a lištu vyřazené strany (P6, bod 6). */
function zakazkaVyrazenaText(zak) {
  const vyr = zakazkaVyrazenaStrana(zak);
  if (!vyr) return '';
  const ved = vyr === 'ock' ? 'proj' : 'ock';
  const cislo = zakazkaCisloVedouci(zak);
  const kod = vyr === 'proj' ? 'PROJ' : 'OCK';
  const jina = vyr === 'proj'
    ? 'Projekce se nabízí samostatnou zakázkou s vlastním číslem řady OVP'
    : 'Ocelová konstrukce se nabízí samostatnou zakázkou s vlastním číslem řady OPR';
  return 'Kalkulace ' + kod + ' je uzamčená a vynulovaná — cenovka zakázky vzniká v ' + STRANA_NAZEV[ved]
    + (hlavickaVyplneno(cislo) ? ' (číslo ' + cislo + ')' : '') + '. ' + jina
    + ' (Seznam zakázek → Duplikovat jako novou zakázku), protože Pipedrive eviduje každou nabídku zvlášť.';
}

/* ZAHRANIČNÍ ŘADA CENÍKU A „JEN REALIZACE" (P6 / K19-N114; dialog z 2. 10.
 * 2026, upraveno podle rozhodnutí J. V. 13. 10. 2026 — D6f, výchozí).
 * Projekci u zahraničních zakázek nerealizujeme (P11, 29. 9. 2026). Zakázka
 * s číslem OPR má PROJ vyřazenou už podle čísla, takže se jí dialog
 * NENABÍZÍ. Zbývá zahraniční zakázka BEZ čísla: po přepnutí na zahraniční
 * řadu se aplikace zeptá, zda ji rovnou nastavit jen jako realizaci
 * (`jenOck`); při návratu všech variant na tuzemský ceník nabídne zrušení
 * `jenOck` ('zrusitJenOck').
 *
 * `jenOck` je vlastnost ZAKÁZKY, řada ceníku vlastnost VARIANTY — dialog
 * to musí říct. Nenabízí se ani u čísla projekce (OVP, vědomá projekce).
 * `varianty` = pole řad ceníku všech variant ('cr' / 'zahr'). */
function zahrJenRealizaceNabidnout(zak, rada, varianty) {
  if (!zak) return null;
  /* ODESLANÁ VARIANTA (B129, audit 6. 10. 2026): `jenOck` je vlastnost
   * zakázky — přepnutí by změnilo i odeslanou nabídku (strana PROJ zešedne,
   * smlouva a plán plateb PROJ se k ní už nepoužijí), kterou zámek jinak
   * drží v podobě, v jaké odešla. U zakázky s odeslanou variantou se proto
   * nenabízí ani jedním směrem; rozhodne obchodník vědomě (šedá lišta PROJ)
   * nebo pokračuje novou zakázkou. */
  if (Array.isArray(zak.varianty) && zak.varianty.some(v => v && v.zamek && v.zamek.zamceno)) return null;
  const rady = Array.isArray(varianty) ? varianty : [];
  if (rada === 'zahr') {
    if (zak.jenOck || zak.jenProj) return null;
    if (zakazkaVyrazenaStrana(zak) === 'proj') return null;   // D6f: číslo OPR — PROJ už je vyřazená
    /* Číslo projekce: řada OVP ve společném čísle, nebo vlastní číslo
     * v (starší) hlavičce PROJ. Ne stranaMaCislo — ta u zakázky bez
     * projHlavicka bere společné číslo za číslo obou stran. */
    const ph = zak.projHlavicka;
    if (/ovp/i.test(String(zak.cislo || '')) || (ph && hlavickaVyplneno(ph.cislo))) return null;
    return 'jenOck';
  }
  /* zpět na tuzemskou: jen když už žádná varianta nepočítá zahraničním ceníkem */
  if (zak.jenOck && !rady.some(r => r === 'zahr')) return 'zrusitJenOck';
  return null;
}

/* ---------- číslo nabídky s číslem varianty (19. 8. 2026) ----------
 * Zadání J. V.: „Pokud má kalkulace variantu (např. varianta 2), pak se
 * v čísle nabídky označí jako tečka a číslo varianty (2026 - OPR - CN -
 * 555.2)." Platí pro dokumenty OCK i PROJ. První varianta příponu nemá;
 * pořadí určuje pole zak.varianty (varianta 2 = druhá v seznamu). Prázdné
 * číslo ani nedopsaná předloha se nedoplňují — přípona na útržku by budila
 * dojem hotového čísla. `zaklad` dovoluje předat už odvozené číslo
 * (projCisloNabidky), aniž by se sahalo na zakázku.
 *
 * JEDNO ČÍSLO VARIANTY (#320, 22. 9. 2026). Do té doby se tu přípona
 * počítala z POŘADÍ v zakázce, zatímco zámek, seznamy a server brali
 * příponu varianty — druhá varianta tak odešla jako …555.2 a v zámku stála
 * jako …555.1; a po smazání dřívější varianty se číslo odeslané nabídky při
 * dotisku posunulo. Teď se tiskne přípona varianty (variantaPriponaVZakazce
 * v zamek.js) — týž údaj, ze kterého číslo skládá variantaCislo. Starší
 * zakázky se na ni při načtení jednou přečíslují podle pořadí, tedy na číslo,
 * které jim dokumenty tiskly dosud. */
function cisloSVariantou(zak, varianta, zaklad) {
  const cislo = String(zaklad != null ? zaklad : ((zak && zak.cislo) || '')).trim();
  if (!cislo || !hlavickaVyplneno(cislo)) return cislo;
  let p;
  if (typeof variantaPriponaVZakazce === 'function') p = variantaPriponaVZakazce(zak, varianta);
  else {   // sestavení bez zamek.js (Node testy jader): podle pořadí, jako migrace
    const i = varianta ? ((zak && zak.varianty) || []).findIndex(v => v && v.id === varianta.id) : -1;
    p = i > 0 ? i + 1 : 0;
  }
  const c = p ? cislo + '.' + p : cislo;
  /* VZ-E2 (#601): v pohledu dalšího zákazníka (vzPohled) písmeno: …9940.2-B. */
  return (typeof vzPismenoPohledu === 'function' && vzPismenoPohledu(zak)) ? vzCisloSPismenem(c, vzPismenoPohledu(zak)) : c;
}

/* ---------- kontrola duplicit čísla a názvu (19. 8. 2026) ----------
 * Zadání J. V.: „zaveď kontrolu názvů a zejména číslování kalkulací, aby se
 * neduplikovaly." Porovnává otevřenou zakázku s online rejstříkem: číslo se
 * srovnává bez mezer a velikosti písmen, název bez diakritiky. Vlastní
 * soubor se přeskakuje (uložená zakázka není duplikát sebe sama). Vrací
 * jméno souboru první kolidující zakázky, nebo prázdno. Tvrdou pojistkou
 * zůstává server: cizí zakázku pod stejným číslem odmítne přepsat (razítko). */
function zakazkaDuplicita(zak, rejstrik, vlastniSoubor) {
  /* VZ-E2 (#601): písmeno zákazníka („…9940-B") číslo zakázky nemění — nabídka
   * dalšího zákazníka koliduje se zakázkou téhož základu. */
  const normC = x => {
    const t = String(x == null ? '' : x).replace(/\s+/g, '').toLowerCase();
    return typeof vzCisloRozloz === 'function' ? vzCisloRozloz(t.toUpperCase()).zaklad.toLowerCase() : t;
  };
  const normN = x => String(x == null ? '' : x).normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toLowerCase().trim();
  const out = { cislo: '', nazevAkce: '' };
  if (!Array.isArray(rejstrik)) return out;
  const c = hlavickaVyplneno(zak && zak.cislo) ? normC(zak.cislo) : '';
  const n = String((zak && zak.nazevAkce) || '').trim() ? normN(zak.nazevAkce) : '';
  for (const r of rejstrik) {
    if (!r || (vlastniSoubor && r.soubor === vlastniSoubor)) continue;
    if (c && !out.cislo && normC(r.cislo) === c) out.cislo = r.soubor || 'jiná zakázka';
    if (n && !out.nazevAkce && normN(r.nazevAkce) === n) out.nazevAkce = r.soubor || 'jiná zakázka';
  }
  return out;
}

/* Do 19. 8. 2026 popisek „z hlavičky OCK". Hlavička je teď jedna společná,
 * takže popisek nemá o čem informovat — vrací se vždy false (volající místa
 * v krycím listu PROJ tím zhasnou, nic se nemusí přepisovat). */
function projHlavickaZOck(zak, klic) {
  return false;
}

/* Ruční přenos celé hlavičky. smer: 'doProj' = z OCK do PROJ, 'doOck' = opačně.
 * Nikdy se nevolá samo od sebe – jen z tlačítka. */
function zakazkaKopirujHlavicku(zak, smer) {
  const p = zajistiProjHlavicku(zak);
  if (smer === 'doOck') ZAK_HLAVICKA_POLE.forEach(k => { zak[k] = p[k] || ''; });
  else ZAK_HLAVICKA_POLE.forEach(k => { p[k] = zak[k] || ''; });
  return zak;
}

/* Pole, která by kopie přepsala nenulovou odlišnou hodnotou (pro dotaz před přepisem). */
function zakazkaHlavickaKolize(zak, smer) {
  const p = projHlavicka(zak);
  return ZAK_HLAVICKA_POLE.filter(k => {
    const cil = smer === 'doOck' ? (zak[k] || '') : (p[k] || '');
    const zdroj = smer === 'doOck' ? (p[k] || '') : (zak[k] || '');
    return cil !== '' && cil !== zdroj;
  });
}

/* Shodují se obě hlavičky ve všech polích? (jen pro informativní štítek v UI) */
function zakazkaHlavickyShodne(zak) {
  const p = projHlavicka(zak);
  return ZAK_HLAVICKA_POLE.every(k => (p[k] || '') === (zak[k] || ''));
}

/* Právě jedna řídící varianta */
function nastavRidici(zak, id) {
  /* K7-S2 (#508): odeslaná řídící si před přepnutím i nová řídící po něm
   * nesou stopu „hlavička zmrazená" (zamek.js) — přepnutí ji neuvolní. */
  if (typeof zamekZakHlavickaOznac === 'function') zamekZakHlavickaOznac(zak);
  zak.varianty.forEach(v => { v.ridici = v.id === id; });
  if (typeof zamekZakHlavickaOznac === 'function') zamekZakHlavickaOznac(zak);
}
function ridiciVarianta(zak) {
  return zak.varianty.find(v => v.ridici) || zak.varianty[0];
}
function aktivniVarianta(zak) {
  return zak.varianty.find(v => v.id === zak.aktivni) || zak.varianty[0];
}

/* ČÍSLA ZADÁNÍ ULOŽENÁ JAKO TEXT (B186, audit 18. 10. 2026, dávka H1).
 *
 * Soubor ze starší verze nebo upravený ručně může nést číselné pole zadání
 * jako řetězec (`zdvih: "9"`). Jádro takové pole SČÍTÁ (`z.prejezd + z.zdvih`
 * dá „2.79" a výpočet NaN) a server zámek odeslané nabídky odmítne. Import
 * proto převede řetězec na číslo — jen tam, kde výchozí zadání má u téhož
 * klíče číslo, a jen řetězec, který celý JE číslo s desetinnou TEČKOU
 * („9", „ 9.5 ", „-1") — tedy přesně to, co serverová kontrola rozměrů
 * dosud propouštěla jako číslo. Desetinná čárka („9,5") se NEpřevádí:
 * tu server od B134/B137 odmítá (400) a obchodník ji má opravit vědomě.
 * Prázdný nebo nečíselný text zůstává, jak je (nic se neodhaduje; záporné
 * číslo odmítne serverová kontrola jako dosud). Vnořené objekty se neřeší.
 * Vrací počet převedených polí. */
function zadaniCislaZTextu(zadani, vzor) {
  if (!zadani || typeof zadani !== 'object' || !vzor || typeof vzor !== 'object') return 0;
  let n = 0;
  Object.keys(vzor).forEach(k => {
    if (typeof vzor[k] !== 'number' || typeof zadani[k] !== 'string') return;
    const t = zadani[k].trim();
    if (!/^-?\d+(\.\d+)?$/.test(t)) return;
    zadani[k] = Number(t);
    n++;
  });
  return n;
}

/* VZOR CENÍKU PRO MIGRACE ODESLANÉ VARIANTY (ZO2 #555b, hlášení J. V.
 * 3. 11. 2026 na test v3.11.3: tisk klonu → „Neuloženo: změnila by se data
 * uzamčené (odeslané) nabídky „Varianta 1" …, první rozdíl v datech: cenik").
 *
 * Varianta uložená starší verzí nemá klíče ceníku, které přibyly později;
 * import je doplní (cenikDoplnKlice, V38). V prohlížeči ale DEFAULT_CENIK
 * po přihlášení nese ZVEŘEJNĚNÝ ceník (progPouzij → konfigNahradVMiste) —
 * s jiným pořadím klíčů, jinými texty a bez klíčů, které zná jen sestavení.
 * Server tutéž uloženou verzi před porovnáním zámku migruje s ceníkem
 * SESTAVENÍ (staraPorovnani). Ceník odeslané varianty tak v prohlížeči
 * vypadal jinak než ten, se kterým ho server srovnával, a server odmítl
 * každé uložení zakázky — i když se pracovalo jen s klonem.
 *
 * Zamčená varianta se proto migruje se vzorem ze sestavení (PROG_BUILD,
 * uložený dřív, než ho cokoli přepíše) — stejně jako na serveru. Rozpracovaná
 * varianta dál s platným ceníkem (beze změny; po otevření se stejně
 * přepočítá na dnešní ceník). Na serveru a v Node testech PROG_BUILD není →
 * DEFAULT_CENIK, což je tam ceník sestavení. */
function zakImportVzorCeniku(v) {
  const zamcena = (typeof variantaUzamcena === 'function') ? variantaUzamcena(v)
    : !!(v && v.zamek && v.zamek.zamceno);
  let b = null;
  if (zamcena) { try { b = (typeof PROG_BUILD !== 'undefined' && PROG_BUILD) ? PROG_BUILD : null; } catch (e) { b = null; } }
  return {
    ock: (b && b.cenik) || ((typeof DEFAULT_CENIK !== 'undefined') ? DEFAULT_CENIK : null),
    proj: (b && b.cenikProj) || ((typeof DEFAULT_CENIK_PROJ !== 'undefined') ? DEFAULT_CENIK_PROJ : null),
  };
}

/* CENA Z NABÍDKY U STATIKY KRYJE I STATIKU OPLÁŠTĚNÍ (revize #667 N2,
 * dorevize R1, 18.–19. 11. 2026). Do #667 sdílely obě statiky sazbu
 * C.statikaKc, takže cena z nabídky u ní platila pro obě. Migrace sazbu
 * zkopíruje do statikaOplKc, záznam (doklad, potvrzení) se musí zkopírovat
 * také — jinak by hodnota bez záznamu vypadala jako změna ceníku (B112 403,
 * cenová výjimka). Platí pro NEZAMČENOU variantu (volá ji import i klon,
 * zamčená je doklad), jen když statikaOplKc i statikaKc nesou právě hodnotu
 * záznamu a statika opláštění vlastní záznam nemá. Vrací true při změně. */
function zakStatikaOplRucniDopln(d) {
  const rc = d && d.rucniCeny;
  if (!rc || typeof rc !== 'object' || Array.isArray(rc) || !d.cenik || typeof d.cenik !== 'object') return false;
  const a = rc['C.statikaKc'];
  if (!a || typeof a !== 'object' || rc['C.statikaOplKc']) return false;
  if (typeof a.hodnota !== 'number' || d.cenik.statikaOplKc !== a.hodnota || d.cenik.statikaKc !== a.hodnota) return false;
  rc['C.statikaOplKc'] = JSON.parse(JSON.stringify(a));
  return true;
}

/* Import: umí schema 2 (zakázka) i původní formát v1 {zadani, cenik, fixes} */
function importZakazka(obj) {
  if (obj && obj.schema >= 2 && Array.isArray(obj.varianty) && obj.varianty.length) {
    if (!obj.varianty.some(v => v.ridici)) obj.varianty[0].ridici = true;
    /* Soubor bez ceníků (P12 / #369): ceník se doplní z platného dřív, než
     * na něj sáhnou migrace níž — ty s ním počítají jako s objektem. */
    delete obj.cenikyVynechany;
    obj.varianty.forEach(v => {
      if (v && v.data && v.data.cenikVynechan)
        zakazkaCenikDopln(v, typeof cenikDnesniProVariantu === 'function' ? cenikDnesniProVariantu : null);
    });
    obj.varianty.forEach(v => {
      const d = v.data || {};
      const vzor = zakImportVzorCeniku(v);   // #555b: odeslaná varianta jako na serveru
      if (!d.proj) d.proj = { zadani: JSON.parse(JSON.stringify(DEFAULT_ZADANI_PROJ)),
                              cenik: JSON.parse(JSON.stringify(vzor.proj)) };
      /* B186: totéž u zadání projekce (počty a rozměry PROJ). */
      if (typeof DEFAULT_ZADANI_PROJ !== 'undefined') zadaniCislaZTextu(d.proj.zadani, DEFAULT_ZADANI_PROJ);
      if (!d.proj.cenik.fixy)   // migrace: fixní náklady sekcí přesunuty do ceníku PROJ
        d.proj.cenik.fixy = JSON.parse(JSON.stringify(vzor.proj.fixy));
      /* Migrace: PROJ má vlastní sazbu DPH (K40-N4, oprava komentáře 11. 11. 2026).
       * Dvě cesty, chování se nemění (strana PROJ zakázky naceněné v OCK se
       * zamyká a nuluje — rozhodnutí 1. 10.):
       *  - zakázka BEZ `data.proj`: celé `d.proj` výš vzniklo ze VZORU, včetně
       *    sazby DPH ceníku PROJ (vzor.proj.dph) — tahle větev se jí netýká;
       *  - zakázka s `data.proj`, jehož ceník sazbu nemá: převezme dosud
       *    platnou z ceníku OCK téže varianty (bez ní ze vzoru).
       * Obě cesty popisuje src/test_k40_dph_proj.js. */
      if (d.proj.cenik.dph == null)
        d.proj.cenik.dph = (d.cenik && d.cenik.dph != null) ? d.cenik.dph : vzor.proj.dph;
      /* Migrace 11. 8. 2026: tři fixní částky lešení se slučují do jedné
       * (C.leseniFix). Bez převzetí staré hodnoty by fixní část spadla na
       * nulu a cena zakázky by se po otevření tiše propadla. Guard kvůli
       * Node testům, které zakazka.js načítají bez engine.js. */
      /* Revize #667 N2: cena z nabídky u C.statikaKc kryla do #667 obě statiky.
       * Migrace sazbu zkopíruje do statikaOplKc — u nezamčené varianty i záznam
       * (doklad, potvrzení), jinak by nová hodnota bez záznamu vypadala jako
       * změna ceníku (B112 403, cenová výjimka). Zamčená varianta je doklad. */
      if (typeof cenikMigraceLeseni === 'function') cenikMigraceLeseni(d.cenik);
      /* Dorevize R1: i u varianty, která klíč už nese (klon staré odeslané
       * nabídky, zakázka migrovaná v prohlížeči) — viz zakStatikaOplRucniDopln. */
      if (!(v.zamek && v.zamek.zamceno)) zakStatikaOplRucniDopln(d);
      /* Migrace 14. 9. 2026 (nález V38): doplnit klíče ceníku, které v době
       * uložení zakázky ještě neexistovaly. Bez toho se zveřejněním ceníku
       * z takové zakázky položka z platného ceníku ZTRATÍ — mezi verzemi 24
       * a 25 takhle zmizelo „Sklo VSG 4.4.2". Doplňuje se jen chybějící klíč
       * a jen nulou, takže se cena zakázky nemění. */
      if (typeof cenikDoplnKlice === 'function') {
        if (vzor.ock) cenikDoplnKlice(d.cenik, vzor.ock);
        if (vzor.proj && d.proj)
          cenikDoplnKlice(d.proj.cenik, vzor.proj);
      }
      /* Migrace 9. 9. 2026: řádky skel se přejmenovaly (MATERIÁL VSG 4.4.1 /
       * 4.4.2). Ruční přepisy i seznam vyřazených položek se klíčují názvem,
       * takže bez přemapování by vyřazené sklo tiše vlezlo zpátky do ceny. */
      /* Víc šachet (K40a): nezamčená varianta migruje všechny šachty (jako
       * šachta 1 od K37); ZAMČENÁ jen šachtu 1 — šachty 2+ nechává, jak
       * odešly (revize K40a D1, mez B205a). */
      if (typeof skloMigraceNazvu === 'function') skloMigraceNazvu(d, {
        jenPrvni: (typeof variantaUzamcena === 'function') ? !!variantaUzamcena(v) : !!(v && v.zamek && v.zamek.zamceno) });
      /* Migrace 9. 9. 2026: průchozí šachta, stříška a patra.
       *
       * Do 9. 9. byla stříška zaškrtávátkem „Průchozí šachta" a počítala se
       * právě jedna, jen u exteriérové šachty. Nově je to počet kusů, takže
       * starší zakázce se dosadí přesně to, co dosud počítala — jinak by
       * cena tiše spadla o celou stříšku.
       *
       * Nástupiště A/C a patra dostanou hodnoty, při kterých vyjde součet
       * i výška podlaží stejně jako dosud (A = dosavadní počet nástupišť,
       * C = 0, patra = tentýž počet). Shodit je na nulu smí až obchodník
       * vlastním zaškrtnutím v aplikaci — u ULOŽENÉ nabídky by to znamenalo
       * tichou změnu ceny, a to migrace dělat nesmí. */
      /* VS #570: táž migrace i pro zadání šachet 2+ (ock.dalsi[i].zadani) —
       * každá šachta je celé zadání (R2). Jedna šachta: seznam je jen `zo`. */
      const zadaniSachet = [d.ock && d.ock.zadani].concat((d.ock && Array.isArray(d.ock.dalsi))
        ? d.ock.dalsi.map(s => s && typeof s === 'object' ? s.zadani : null) : []);
      zadaniSachet.forEach(zo => {
      if (zo && typeof zo === 'object') {
        /* B186: čísla uložená jako text převést dřív, než s nimi počítají migrace níž. */
        if (typeof DEFAULT_ZADANI !== 'undefined') zadaniCislaZTextu(zo, DEFAULT_ZADANI);
        if (zo.striskaKs == null)
          zo.striskaKs = (zo.pruchoziSachta && zo.typSachty !== 'interiérová') ? 1 : 0;
        if (zo.nastupisteA == null) zo.nastupisteA = +zo.nastupiste || 0;
        if (zo.nastupisteC == null) zo.nastupisteC = 0;
        if (zo.patra == null) zo.patra = +zo.nastupiste || 0;
        /* N57 (24. 9. 2026): bez objektu volitelných položek spadl výpočet.
         * Doplní se prázdný — nic se tiše nezaškrtne ani nepřidá do ceny. */
        if (!zo.volitelne || typeof zo.volitelne !== 'object' || Array.isArray(zo.volitelne)) zo.volitelne = {};
        /* Migrace 30. 9. 2026 (#375): světlíky na bocích dveří z počtu stran
         * na volbu jako nad dveřmi a počet světlíků — beze změny ceny (viz
         * svetlikyBokyMigrace v engine.js; ověřeno proti jádru v30.9.3).
         * Běží u VŠECH variant, i odeslaných, stejně jako převod stříšky
         * a nástupišť výš: jen doplní klíče, výsledek se nehne a zmrazený
         * otisk odeslané nabídky zůstává. Kdyby odeslanou vynechala, server
         * by při odemčení administrátorem porovnal převedená data odemčené
         * varianty s nepřevedenou uloženou verzí a uložení odmítl (409).
         * Guard kvůli Node testům, které zakazka.js načítají bez engine.js. */
        if (typeof svetlikyBokyMigrace === 'function') svetlikyBokyMigrace(zo);
      }
      });
      /* Migrace 12. 8. 2026 (#134): projekce dostala vlastní slevu.
       *
       * Do té doby žila „globální sleva projekce" v zadání jako `slevaPct`
       * (záporné číslo = sleva) a byla zamíchaná přímo do procenta každé
       * sekce. Kdyby se jen přestala číst, spadla by cena projekce zpátky
       * na plnou částku a rozpracované nabídky by po otevření podražily.
       *
       * Hodnota se proto převezme do nové slevy a označí jako SCHVÁLENÁ:
       * staré pole žádné schvalování nemělo a viděl ho jen administrátor,
       * takže to, co v něm stálo, už jednou někdo povolil. Kdo je podepsaný,
       * je vidět v kartě slevy. Cena se tím nemění ani o korunu.
       *
       * Kladná hodnota (přirážka) se nepřevádí — sleva umí jen slevu; do
       * ceny se propíše jako nula a v protokolu je vidět, že tam byla. */
      if (typeof slevaDefault === 'function') {
        if (!d.sleva) d.sleva = slevaDefault();
        if (!d.slevaProj) {
          d.slevaProj = slevaDefault();
          const stara = (d.proj && d.proj.zadani) ? +d.proj.zadani.slevaPct || 0 : 0;
          if (stara < 0) {
            d.slevaProj.procenta = Math.min(100, -stara);
            d.slevaProj.stav = 'schváleno';
            d.slevaProj.schvalil = 'převzato z dřívější globální slevy PROJ';
            d.slevaProj.poznamka = 'Sleva převedena 12. 8. 2026 z pole „Globální sleva PROJ".';
          }
        }
      }
      /* Staré pole se zahazuje, aby v datech nezůstal druhý zdroj slevy,
       * který už nikdo nečte a který by při příštím čtení mátl. */
      if (d.proj && d.proj.zadani) delete d.proj.zadani.slevaPct;
      if (!d.techspec) d.techspec = JSON.parse(JSON.stringify(DEFAULT_TECHSPEC));
      if (!d.kryci) d.kryci = { hodnoty: {} };
      if (!d.kryci.hodnoty) d.kryci.hodnoty = {};
      // KL-5: „Zádržné" se rozdělilo na dva řádky s procenty (kryci.js).
      // Guard kvůli Node testům, které zakazka.js načítají samostatně.
      if (typeof kryciMigraceZadrzne === 'function') kryciMigraceZadrzne(d.kryci.hodnoty);
      // KL-7: sazba DPH už není přepisovatelné pole – ruční hodnota ze starší
      // verze by se stejně nečetla, tak ať v datech neleží a nemate.
      if (typeof kryciMigraceSazbaDph === 'function') kryciMigraceSazbaDph(d.kryci.hodnoty);
      if (!d.kryciProj) d.kryciProj = { hodnoty: {} };   // migrace: krycí list PROJ přibyl později
      if (!d.kryciProj.hodnoty) d.kryciProj.hodnoty = {};
      if (typeof kryciProjMigraceSazbaDph === 'function') kryciProjMigraceSazbaDph(d.kryciProj.hodnoty);
      /* Migrace 4. 8. 2026: obchodní zaokrouhlení se rozdělilo na část OCK
       * a část PROJ. Starší varianta má jen společné pole – zaokrZajisti()
       * ho do obou dosadí, takže se cena nezmění ani o korunu. Guard kvůli
       * Node testům, které zakazka.js načítají bez zaokrouhleni.js. */
      if (typeof zaokrZajisti === 'function') zaokrZajisti(d);
      /* Migrace rolí (zjednodušení 2. 8. 2026): role u slevy se převádí jen
       * u NEZAMČENÝCH variant — zamčená nabídka je doklad a zůstává, jak
       * odešla (jméno role v ní je historie, ne aktivní oprávnění). */
      const zamceno = (typeof variantaUzamcena === 'function') && variantaUzamcena(v);
      if (!zamceno && d.sleva && typeof roleMigruj === 'function') {
        if (d.sleva.role) d.sleva.role = roleMigruj(d.sleva.role);
        if (d.sleva.schvalitel) d.sleva.schvalitel = roleMigruj(d.sleva.schvalitel);
      }
      v.data = d;
    });
    /* Duplicitní id variant (B29, 9. 9. 2026) se tu NEopravují: import žádné
     * id nevyrábí (novou variantu zakládá jen novaVarianta + zakazkaUnikatniId),
     * takže duplicita může vzniknout jen ručně upraveným souborem — a tu má
     * server odmítnout (uloIdProblemy → 400), ne tiše přejmenovat. Stejnou
     * cestou (importZakazka) totiž prochází i zakázka při ukládání na server. */
    if (!obj.varianty.some(v => v.id === obj.aktivni)) obj.aktivni = obj.varianty[0].id;
    if (obj.popisZameru == null) obj.popisZameru = '';   // migrace: pole přibylo s nabídkou PROJ
    // migrace: sídlo objednatele se oddělilo od adresy stavby (KL-2). Zůstává
    // PRÁZDNÉ – dosavadní hodnota v `adresa` je adresa stavby, ne sídlo, a
    // dosadit ji sem by jen zopakovalo chybu, kterou tato změna odstraňuje.
    if (obj.adresaObjednatele == null) obj.adresaObjednatele = '';
    if (obj.jenProj == null) obj.jenProj = false;   // migrace: příznak jen projekce (2. 8. 2026)
    if (obj.jenOck == null) obj.jenOck = false;     // migrace: příznak jen realizace (23. 8. 2026)
    /* Zakázky uložené před 31. 8. 2026 řadu ceníku nemají — jsou tuzemské. */
    (obj.varianty || []).forEach(v => {
      if (v && v.data && !v.data.cenikRada) v.data.cenikRada = 'cr';
      /* Zakázky uložené před 31. 8. 2026 nevědí, co v nich obchodník nastavil
       * ručně. Berou se proto všechny zakázkové hodnoty jako ruční — přepsat
       * přirážku ve starší nabídce by bylo horší než ji nechat být (#177). */
      if (v && v.data && !v.data.cenikRucni && typeof cenikRucniVsechny === 'function')
        v.data.cenikRucni = cenikRucniVsechny();
    });
    /* `obeStrany` (tlačítko „Počítat i tuhle stranu", 23. 8. 2026) se od P6
     * (J. V. 13. 10. 2026) nenastavuje ani nedoplňuje: starší zakázka ho
     * v datech nese dál (nic se nemaže), pravidlo zámku strany ho ignoruje
     * a pozná podle něj jen „dřív počítala obě strany" (zakazkaDrivObeStrany). */
    // migrace: IČO objednatele přibylo 30. 7. 2026. Zůstává PRÁZDNÉ – v žádném
    // dosavadním poli není nic, z čeho by se dalo odvodit, a odhadnuté IČO je
    // horší než žádné (skončilo by ve smlouvě).
    if (obj.ico == null) obj.ico = '';
    // migrace: DIČ objednatele přibylo 19. 8. 2026 (smlouvy o dílo). Zůstává
    // PRÁZDNÉ ze stejného důvodu jako IČO – odhadnuté DIČ je horší než žádné.
    if (obj.dic == null) obj.dic = '';
    /* migrace: zástupci a kontakty zákazníka přibyly 20. 8. 2026. Zůstávají
     * PRÁZDNÉ — z ničeho se nedají odvodit a odhadnutý zástupce by skončil
     * ve smlouvě. Doplňují se jednotlivě, ať starší zakázka nepřijde o nic,
     * co v ní už je. */
    if (!obj.zastupci || typeof obj.zastupci !== 'object') obj.zastupci = {};
    ['smluvniJmeno', 'smluvniPozice', 'smluvniTel', 'smluvniEmail',
     'obchodniJmeno', 'obchodniTel', 'obchodniEmail',
     'technickyJmeno', 'technickyTel', 'technickyEmail',
     'fakturyEmail', 'fakturyTel', 'banka', 'ucet', 'zapis']
      .forEach(k => { if (obj.zastupci[k] == null) obj.zastupci[k] = ''; });
    // migrace: úvodní fotka nabídky OCK přibyla později
    if (obj.uvodniFoto == null) obj.uvodniFoto = '';
    if (obj.uvodniFotoNazev == null) obj.uvodniFotoNazev = '';
    if (obj.uvodniFotoPopis == null) obj.uvodniFotoPopis = '';
    /* migrace: vlastní úvodní fotka nabídky PROJ přibyla 12. 8. 2026. Zůstává
     * PRÁZDNÁ – fotka z nabídky OCK se sem vědomě NEKOPÍRUJE. Zakázka může být
     * jen projekční a dosazená fotka šachty by tiše změnila titulní stranu
     * nabídky, kterou už zákazník viděl. Kdo ji chce mít v obou, přenese ji
     * tlačítkem. */
    if (obj.uvodniFotoProj == null) obj.uvodniFotoProj = '';
    if (obj.uvodniFotoProjNazev == null) obj.uvodniFotoProjNazev = '';
    if (obj.uvodniFotoProjPopis == null) obj.uvodniFotoProjPopis = '';
    /* SEC-M16: fotka jen jako datový obrázek. Seznam zahozených nese
     * zakázka jako NEVÝČTOVOU vlastnost — do souboru ani do databáze se
     * nezapíše, volající (otevření souboru, server) podle ní varuje. */
    { const zahozene = uvodniFotoOcisti(obj);
      if (zahozene.length) Object.defineProperty(obj, 'fotoZahozena', { value: zahozene, enumerable: false, configurable: true, writable: true }); }
    // #37: interní zápisník a přílohy. Zakázka uložená dřív pole nemá a první
    // zápis by spadl na undefined.push. Guard kvůli Node testům, které
    // zakazka.js načítají bez poznamky.js.
    if (typeof poznamkyZajisti === 'function') poznamkyZajisti(obj);
    /* VZ #598 (E0): další zákazníci — neznámé klíče pryč, jeden zákazník =
     * žádné klíče, vadný tvar = klíče pryč + nevýčtový seznam vad
     * (`vzZahozeno`, jako fotoZahozena; server podle něj odmítne 400).
     * Guard kvůli Node testům bez vice_zakazniku.js. */
    if (typeof vzOcisti === 'function') {
      /* VZ-E1 (dorevize E0, D2): kdo ukazoval na neexistující variantu,
       * toho vzOcisti přesměruje na řídící — názvy se poznamenají (nevýčtově,
       * `vzPresmerovano`), aby to obrazovka po načtení mohla říct. */
      const ids = new Set((Array.isArray(obj.varianty) ? obj.varianty : []).filter(v => v && typeof v === 'object').map(v => String(v.id)));
      const presm = (Array.isArray(obj.dalsiZakaznici) ? obj.dalsiZakaznici : [])
        .filter(d => d && typeof d === 'object' && !ids.has(String(d.varianta == null ? '' : d.varianta)))
        .map(d => String((d.hlavicka && d.hlavicka.objednatel) || '').trim() || '(bez názvu)');
      const vady = vzOcisti(obj);
      if (presm.length && !vady.length && Array.isArray(obj.dalsiZakaznici))
        Object.defineProperty(obj, 'vzPresmerovano', { value: presm, enumerable: false, configurable: true, writable: true });
      if (vady.length) Object.defineProperty(obj, 'vzZahozeno', { value: vady, enumerable: false, configurable: true, writable: true });
    }
    zajistiProjHlavicku(obj);   // migrace: hlavička PROJ se osamostatnila – převezme dosavadní údaje z OCK
    // #34: přípony čísel variant a prázdný zámek. Guard kvůli Node testům,
    // které zakazka.js načítají bez zamek.js.
    if (typeof zajistiZamek === 'function') zajistiZamek(obj);
    // #41: protokol o kalkulaci. Starší soubory ho nemají – založí se prázdný,
    // aby se do něj dalo zapisovat hned; zpětně se nic dopočítat nedá.
    if (typeof protokolZajisti === 'function') protokolZajisti(obj);
    return obj;
  }
  if (obj && obj.zadani && obj.cenik) {                 // starý formát v1
    const zak = novaZakazka();
    const v = zak.varianty[0];
    if (typeof DEFAULT_ZADANI !== 'undefined') zadaniCislaZTextu(obj.zadani, DEFAULT_ZADANI);   // B186
    v.data.ock = { zadani: obj.zadani, fixes: obj.fixes !== false };
    v.data.cenik = obj.cenik;
    zak.cislo = obj.zadani.cisloNabidky || zak.cislo;
    zak.nazevAkce = obj.zadani.nazevAkce || '';
    return zak;
  }
  throw new Error('Neznámý formát souboru – očekávám zakázku (schema 2) nebo staré zadání.');
}

/* ============================================================
 * ZAK-2 – POROVNÁNÍ VARIANT VEDLE SEBE (jen čtení)
 * Nemění výpočet ani data; jen skládá již spočtené výsledky do
 * tabulky „metrika × varianta" a dopočítává rozdíl proti řídící
 * variantě. Vstup `vypocty` je pole {id, ock, proj} (výsledky
 * vypocet() a vypocetProj()); UI je dodá přes spocitejVariantu(),
 * testy si je nastaví ručně – proto tu není žádná závislost na
 * engine.js ani na UI a funkce je plně testovatelná v node.
 * ============================================================ */

/* Metriky tabulky. `admin: true` = obsahuje náklad nebo marži,
 * UI je smí zobrazit jen administrátorovi (viz jeAdmin()). */
const POROVNANI_METRIKY = [
  { klic: 'ockZaklad',   popis: 'Základní cena OCK bez DPH',   format: 'kc'  },
  { klic: 'slevaPct',    popis: 'Schválená sleva OCK',         format: 'pct', bezRozdilu: true },
  { klic: 'slevaKc',     popis: 'Sleva OCK v Kč',              format: 'kc'  },
  { klic: 'ockPoSleve',  popis: 'Cena OCK po slevě',           format: 'kc'  },
  { klic: 'ockNaklad',   popis: 'Náklad OCK',                  format: 'kc',  admin: true },
  { klic: 'marzeKc',     popis: 'Marže OCK po slevě',          format: 'kc',  admin: true },
  { klic: 'marzePct',    popis: 'Marže OCK po slevě v %',      format: 'pct', admin: true, bezRozdilu: true },
  /* Projekce má vlastní slevu (#134, 12. 8. 2026) a v porovnání se vykazuje
   * stejně jako sleva OCK — každá u své ceny, aby bylo vidět, která je která. */
  { klic: 'projZaklad',    popis: 'Základní cena PROJ bez DPH', format: 'kc'  },
  { klic: 'slevaProjPct',  popis: 'Schválená sleva PROJ',       format: 'pct', bezRozdilu: true },
  { klic: 'slevaProjKc',   popis: 'Sleva PROJ v Kč',            format: 'kc'  },
  { klic: 'projCelkem',  popis: 'Kalkulace PROJ celkem',       format: 'kc'  },
  /* Řádek jen pro čtenáře: rozdíl už je v cenách výše započítaný, proto
   * „z toho". Když zaokrouhlení nikdo nepoužívá, porovnaniVariant() řádek
   * zahodí – prázdná nula je ve srovnávací tabulce jen šum. */
  { klic: 'zaokrKc',     popis: 'Z toho obchodní zaokrouhlení', format: 'kc', pozn: true },
  { klic: 'celkemBezDph', popis: 'Celkem bez DPH',             format: 'kc',  hlavni: true },
  /* DPH po částech (audit 1. 8. 2026, N3): hlavičky OCK a PROJ jsou dvě
   * nezávislé sady včetně sazby DPH, takže i tady se porovnává OCK s OCK
   * a PROJ s PROJ – každá část vlastním řádkem s vlastní sazbou. Jediná
   * společná sazba na součet dávala u rozdílných sazeb špatný celek s DPH
   * a špatné číslo se zapékalo i do otisku zámku. */
  { klic: 'dphOckSazba',  popis: 'Sazba DPH OCK',              format: 'pct', bezRozdilu: true },
  { klic: 'dphOckKc',     popis: 'DPH OCK v Kč',               format: 'kc'  },
  { klic: 'dphProjSazba', popis: 'Sazba DPH PROJ',             format: 'pct', bezRozdilu: true },
  { klic: 'dphProjKc',    popis: 'DPH PROJ v Kč',              format: 'kc'  },
  { klic: 'celkemSDph',  popis: 'Celkem s DPH',                format: 'kc',  hlavni: true },
  { klic: 'priplatky',   popis: 'Příplatky nad rámec základní ceny', format: 'kc', pozn: true },
];

/* FP #854 (J. V. 1. 12. 2026): `opts.zakladId` = varianta, vůči které se
 * počítá rozdíl (filtr porovnání); bez něj je základem řídící varianta jako
 * dřív. `opts.ridiciId` = skutečná řídící varianta, když `zak` je pohled
 * jen s vybranými variantami (porovnaniVyberPouzij). Sloupec nese `ridici`
 * (štítek „řídící") i `zaklad` (rozdíl proti němu) — bez opts jsou totožné. */
function porovnaniZaklad(zak, opts) {
  const ridId = opts.ridiciId || ridiciVarianta(zak).id;
  const zaklad = (opts.zakladId && zak.varianty.find(v => v.id === opts.zakladId))
    || zak.varianty.find(v => v.id === ridId) || ridiciVarianta(zak);
  return { ridId, zaklad };
}

function porovnaniVariant(zak, vypocty, opts) {
  opts = opts || {};
  const podil = opts.slevaPodil || (typeof slevaPodil === 'function' ? slevaPodil : () => 0);
  const mapa = {};
  (vypocty || []).forEach(x => { mapa[x.id] = x; });

  const { ridId, zaklad: rid } = porovnaniZaklad(zak, opts);
  /* Vyřazená strana (P6, zámek strany) se neporovnává: OCK u zakázky jen
   * projekce / s číslem OVP, PROJ u zakázky s číslem OPR / jen realizace. */
  const vyrazena = (typeof zakazkaVyrazenaStrana === 'function') ? zakazkaVyrazenaStrana(zak) : (zak.jenProj ? 'ock' : '');
  const bezOck = vyrazena === 'ock';
  const bezProj = vyrazena === 'proj';
  const varianty = zak.varianty.map(v => {
    const c = mapa[v.id] || {};
    const d = v.data || {};
    const h = {};
    let chyba = '';
    /* Obchodní zaokrouhlení (#38) se počítá stejnou funkcí jako v nabídce,
     * jinak by porovnání ukazovalo jiná čísla než dokumenty. Chybí-li modul
     * (starší test bez něj), cena zůstává nezaokrouhlená. */
    /* Od 4. 8. 2026 má každá část vlastní nastavení; u starších variant
     * zaokrProjZ() spadne na dosavadní společné pole, takže se porovnání
     * u archivních zakázek nezmění. */
    const zaokrOck = x => (typeof zaokrouhli === 'function') ? zaokrouhli(x, d.zaokr) : x;
    const zaokrProj = x => (typeof zaokrouhli === 'function')
      ? zaokrouhli(x, (typeof zaokrProjZ === 'function') ? zaokrProjZ(d) : d.zaokr) : x;
    let zaokrCelkem = null;

    /* Zakázka jen projekce (2. 8. 2026): část OCK se neporovnává a chybějící
     * výpočet OCK není chyba — šachtu nikdo neprodává. */
    if (bezOck) {
      // řádky OCK zůstanou prázdné (—)
    } else if (c.ock && c.ock.souhrn) {
      const s = c.ock.souhrn;
      const p = Math.max(0, Math.min(1, +podil(d.sleva || {}) || 0));
      /* SLEVA JAKO V DOKUMENTU (N55, hloubkový test 24. 9. 2026). Přehled
       * i otisk zámku do té doby nesly slevu jako „hrubý základ × %" s haléři
       * a nezaokrouhlený základ, kdežto nabídka tiskne zaokrouhlený základ
       * a slevu jako jeho rozdíl ke koncové ceně (cenaNabidkyOck, #135) —
       * fuzz našel rozdíl u 633 z 1000 zadání. Koncová cena se nemění.
       * Otisky zámků pořízené dřív zůstávají, jak byly. */
      const ockPred = s.zakladCena - s.zakladCena * p;
      h.slevaPct = p;
      h.ockPoSleve = zaokrOck(ockPred);
      h.ockZaklad = zaokrOck(s.zakladCena);
      h.slevaKc = Math.round((h.ockZaklad - h.ockPoSleve) * 100) / 100;
      zaokrCelkem = (zaokrCelkem || 0) + (h.ockPoSleve - ockPred);
      h.ockNaklad = s.zakladNaklad;
      h.marzeKc = h.ockPoSleve - s.zakladNaklad;
      h.marzePct = h.ockPoSleve > 0 ? h.marzeKc / h.ockPoSleve : null;
      h.priplatky = s.priplatkyCena;
    } else {
      chyba = 'kalkulaci OCK se nepodařilo spočítat';
    }

    if (!bezProj && c.proj && c.proj.souhrn) {
      /* Sleva projekce se odečítá od ceny PROJEKCE (#134). Používá se tentýž
       * `podil`, tedy tatáž pravidla schválení — jen nad druhým objektem
       * a druhou cenou. */
      h.projZaklad = c.proj.souhrn.celkem;
      const pp = Math.max(0, Math.min(1, +podil(d.slevaProj || {}) || 0));
      h.slevaProjPct = pp;
      h.slevaProjKc = h.projZaklad * pp;
      const projPred = h.projZaklad - h.slevaProjKc;
      /* Cenu projekce skládá cenaNabidkyProj — tam se od 12. 8. 2026
       * zaokrouhlují JEDNOTLIVÉ ČINNOSTI (#135), ne až součet. Kdyby si ji
       * porovnání počítalo po svém (a do 12. 8. si počítalo), ukázalo by
       * jiné číslo než nabídka a krycí list, a nikdo by nevěděl, které platí. */
      const cnp = (typeof cenaNabidkyProj === 'function')
        ? cenaNabidkyProj(c.proj, d.slevaProj, (typeof zaokrProjZ === 'function') ? zaokrProjZ(d) : d.zaokr)
        : null;
      h.projCelkem = cnp ? cnp.cena : zaokrProj(projPred);
      if (cnp) { h.projZaklad = cnp.zakladZaokr; h.slevaProjKc = cnp.slevaKcVykaz; }   // N55: jako v dokumentu
      zaokrCelkem = (zaokrCelkem || 0) + (h.projCelkem - projPred);
    } else {
      h.projZaklad = null;
      h.slevaProjPct = null;
      h.slevaProjKc = null;
      h.projCelkem = null;
    }
    h.zaokrKc = zaokrCelkem == null ? null : Math.round(zaokrCelkem * 100) / 100;
    if (!bezProj && (!c.proj || !c.proj.souhrn))
      chyba = chyba ? chyba + '; kalkulaci PROJ také ne' : 'kalkulaci PROJ se nepodařilo spočítat';

    // celkem = cena OCK po schválené slevě + PROJ (stejně jako v nabídce);
    // příplatky se do celku nezapočítávají, nabízejí se zvlášť
    const ockCast = h.ockPoSleve, projCast = h.projCelkem;
    h.celkemBezDph = (ockCast == null && projCast == null) ? null : (ockCast || 0) + (projCast || 0);
    /* DPH po částech (audit 1. 8. 2026, N3): OCK sazbou z ceníku OCK, PROJ
     * sazbou z ceníku PROJ (PC.dph). Starší zakázky bez vlastní sazby PROJ
     * migruje importZakazka; kdyby sem přesto přišla varianta bez ní, spadne
     * se na sazbu OCK – stejné chování, jaké platilo před rozdělením. */
    const sazbaOck = (d.cenik && typeof d.cenik.dph === 'number') ? d.cenik.dph : null;
    const sazbaProj = (d.proj && d.proj.cenik && typeof d.proj.cenik.dph === 'number')
      ? d.proj.cenik.dph : sazbaOck;
    h.dphOckSazba = bezOck ? null : sazbaOck;
    h.dphProjSazba = (projCast != null) ? sazbaProj : null;
    /* #14 krok 1: DPH jedinou funkcí (Node testy bez zaokrouhleni.js mají záložku) */
    const dphFn = (typeof cenaSDph === 'function') ? cenaSDph : (c, sz) => ({ dphKc: (+c || 0) * (sz || 0) });
    h.dphOckKc = (!bezOck && sazbaOck != null && ockCast != null) ? dphFn(ockCast, sazbaOck).dphKc : null;
    h.dphProjKc = (sazbaProj != null && projCast != null) ? dphFn(projCast, sazbaProj).dphKc : null;
    h.celkemSDph = (h.celkemBezDph != null && (h.dphOckKc != null || h.dphProjKc != null))
      ? h.celkemBezDph + (h.dphOckKc || 0) + (h.dphProjKc || 0) : null;

    return { id: v.id, nazev: v.nazev, zakaznik: v.zakaznik || '', pozn: v.pozn || '',
             ridici: v.id === ridId, zaklad: v.id === rid.id, aktivni: v.id === zak.aktivni, chyba, hodnoty: h };
  });

  const ridSloupec = varianty.find(x => x.zaklad) || varianty[0];

  /* Zaokrouhlení se v tabulce ukáže, jen když ho někdo použil. Zahazuje se tu,
   * a ne až v UI, aby to bylo testovatelné a aby to platilo i pro export. */
  const metriky = POROVNANI_METRIKY.filter(m => m.klic !== 'zaokrKc'
      || varianty.some(x => x.hodnoty.zaokrKc != null && Math.abs(x.hodnoty.zaokrKc) > 0.005)
    ).map(m => {
    const hodnoty = varianty.map(x => x.hodnoty[m.klic] ?? null);
    const zaklad = ridSloupec ? (ridSloupec.hodnoty[m.klic] ?? null) : null;
    const rozdily = varianty.map((x, i) => {
      if (m.bezRozdilu || x.zaklad) return null;
      const h = hodnoty[i];
      return (h == null || zaklad == null) ? null : h - zaklad;
    });
    const rozdilyPct = rozdily.map((r, i) =>
      (r == null || !zaklad) ? null : r / Math.abs(zaklad));
    return { ...m, hodnoty, rozdily, rozdilyPct };
  });

  const ridV = zak.varianty.find(v => v.id === ridId);
  /* Řídící mimo vybrané (pohled filtru): id platí dál, název z opts. */
  return { ridiciId: ridV ? ridV.id : (opts.ridiciId || (ridSloupec ? ridSloupec.id : null)),
           ridiciNazev: ridV ? ridV.nazev : (opts.ridiciId ? (opts.ridiciNazev || '') : (ridSloupec ? ridSloupec.nazev : '')),
           zakladId: ridSloupec ? ridSloupec.id : null,
           zakladNazev: ridSloupec ? ridSloupec.nazev : '',
           varianty, metriky };
}

/* ============================================================
 * ZAK-2b – detail konkrétních položek, které se mezi variantami liší.
 * Stejná pravidla jako porovnaniVariant(): čistá funkce, jen čte
 * už spočtené výsledky, nic nemění a na nic se neváže.
 * ============================================================ */

/* Skupiny položek, které se porovnávají. `zdroj` říká, odkud se v
 * výsledku vypocet() berou:
 *   sekce      → r.sekce[klic]
 *   katalog    → r.volitelneKatalog (nadmnožina r.sekce.volitelne,
 *                navíc s příznakem `zahrnuto`)
 *   priplatky  → r.priplatky (nabízejí se zvlášť, do celku nevstupují) */
const POROVNANI_SKUPINY = [
  { klic: 'hrubaOck',  popis: 'Hrubá stavba OCK',            zdroj: 'sekce' },
  { klic: 'oplasteni', popis: 'Opláštění',                   zdroj: 'sekce' },
  { klic: 'volitelne', popis: 'Volitelné položky',           zdroj: 'katalog' },
  { klic: 'rezie',     popis: 'Režie a přípravné práce',     zdroj: 'sekce' },
  { klic: 'priplatky', popis: 'Příplatky nad rámec základní ceny', zdroj: 'priplatky', mimoCelek: true },
];

/* Sledované vlastnosti položky. `tol` = tolerance porovnání,
 * `admin: true` = náklad, UI to smí ukázat jen administrátorovi. */
const POROVNANI_ATRIBUTY = [
  { klic: 'nazev',    popis: 'Název',            typ: 'text' },
  { klic: 'mnozstvi', popis: 'množství',         typ: 'cislo', tol: 1e-6 },
  { klic: 'cena',     popis: 'Jednotková cena',  typ: 'kc',    tol: 0.005 },
  { klic: 'sMarzi',   popis: 'Cena položky',     typ: 'kc',    tol: 0.005 },
  { klic: 'naklad',   popis: 'Náklad položky',   typ: 'kc',    tol: 0.005, admin: true },
];

/* Stabilní identita položky napříč variantami. Katalogové a příplatkové
 * položky mají vlastní klíč; ruční položky (`vlastni:idx`) se párují
 * podle názvu, protože jejich index se posunem seznamu mění. */
function polozkaKlic(p) {
  const k = p.key;
  if (k && !/^vlastni:/.test(k)) return k;
  return 'n:' + (p.origNazev || p.nazev || '');
}

/* Je položka ve variantě fakticky nabízena?
 *  – volitelné katalogové: rozhoduje zaškrtnutí `zahrnuto`
 *  – příplatky: nulové množství = nenabízí se
 *  – ostatní sekce: položka v seznamu = je v dodávce                     */
function polozkaPritomna(p, zdroj) {
  if (p == null) return false;
  if (zdroj === 'katalog') return p.zahrnuto !== false;
  if (zdroj === 'priplatky') return Math.abs(+p.mnozstvi || 0) > 1e-9;
  return true;
}

function polozkyZdroje(ock, sk) {
  if (!ock) return [];
  if (sk.zdroj === 'katalog') return Array.isArray(ock.volitelneKatalog) ? ock.volitelneKatalog : [];
  if (sk.zdroj === 'priplatky') return Array.isArray(ock.priplatky) ? ock.priplatky : [];
  const s = ock.sekce || {};
  return Array.isArray(s[sk.klic]) ? s[sk.klic] : [];
}

/* porovnaniPolozek(zak, vypocty) → které konkrétní položky se v každé
 * variantě liší proti řídící variantě: přidané, odebrané a změněné.
 * `vypocty` = [{ id, ock, proj }] – tytéž vstupy jako porovnaniVariant(). */
function porovnaniPolozek(zak, vypocty, opts) {
  opts = opts || {};
  const mapa = {};
  (vypocty || []).forEach(x => { mapa[x.id] = x; });

  const { ridId, zaklad: rid } = porovnaniZaklad(zak, opts);   // FP #854: rid = základ rozdílu
  const ridOck = (mapa[rid.id] || {}).ock || null;

  const sloupce = zak.varianty.map(v => ({
    id: v.id, nazev: v.nazev, ridici: v.id === ridId, zaklad: v.id === rid.id, aktivni: v.id === zak.aktivni,
    chyba: (mapa[v.id] && mapa[v.id].ock) ? '' : 'kalkulaci OCK se nepodařilo spočítat',
  }));

  /* index položek jedné varianty v jedné skupině: klíč → položka */
  const index = (ock, sk) => {
    const m = new Map();
    polozkyZdroje(ock, sk).forEach(p => { if (!m.has(polozkaKlic(p))) m.set(polozkaKlic(p), p); });
    return m;
  };

  const hodn = (p, a) => {
    if (p == null) return null;
    if (a.typ === 'text') return p.origNazev != null ? (p.nazev != null ? p.nazev : p.origNazev) : (p.nazev || '');
    const x = p[a.klic];
    return typeof x === 'number' ? x : (x == null ? null : +x || 0);
  };
  const shodne = (a, x, y) => {
    if (a.typ === 'text') return String(x == null ? '' : x) === String(y == null ? '' : y);
    if (x == null && y == null) return true;
    return Math.abs((+x || 0) - (+y || 0)) < a.tol;
  };

  const skupiny = POROVNANI_SKUPINY.map(sk => {
    const idxRid = index(ridOck, sk);

    const varianty = sloupce.map(sl => {
      const ock = (mapa[sl.id] || {}).ock || null;
      const idxVar = index(ock, sk);
      const pocty = { pridano: 0, odebrano: 0, zmeneno: 0, shodne: 0 };
      const polozky = [];
      let rozdilKc = 0;

      if (sl.zaklad || !ock || !ridOck)
        return { id: sl.id, nazev: sl.nazev, ridici: sl.ridici, zaklad: sl.zaklad, chyba: sl.chyba,
                 pocty, rozdilKc: 0, polozky: [] };

      const klice = [];
      const videno = new Set();
      idxRid.forEach((_, k) => { if (!videno.has(k)) { videno.add(k); klice.push(k); } });
      idxVar.forEach((_, k) => { if (!videno.has(k)) { videno.add(k); klice.push(k); } });

      klice.forEach(k => {
        const pr = idxRid.get(k) || null, pv = idxVar.get(k) || null;
        const jeR = polozkaPritomna(pr, sk.zdroj), jeV = polozkaPritomna(pv, sk.zdroj);
        if (!jeR && !jeV) return;

        const zdrojNazev = (jeV ? pv : pr) || pv || pr;
        const zaznam = {
          klic: k,
          vlastni: !!zdrojNazev.vlastni,
          mimoCelek: !!sk.mimoCelek,
          zmeny: [],
        };
        POROVNANI_ATRIBUTY.forEach(a => {
          zaznam[a.klic] = jeV ? hodn(pv, a) : null;
          zaznam[a.klic + 'Ridici'] = jeR ? hodn(pr, a) : null;
        });
        /* popis = co se ukáže v řádku; u odebrané položky název z řídící varianty */
        zaznam.popis = zaznam.nazev || zaznam.nazevRidici ||
                       zdrojNazev.origNazev || zdrojNazev.nazev || '';

        const cenaV = jeV ? (+zaznam.sMarzi || 0) : 0;
        const cenaR = jeR ? (+zaznam.sMarziRidici || 0) : 0;
        zaznam.rozdilKc = cenaV - cenaR;

        if (jeV && !jeR) zaznam.stav = 'pridano';
        else if (!jeV && jeR) zaznam.stav = 'odebrano';
        else {
          POROVNANI_ATRIBUTY.forEach(a => {
            if (!shodne(a, zaznam[a.klic], zaznam[a.klic + 'Ridici'])) zaznam.zmeny.push(a.klic);
          });
          zaznam.stav = zaznam.zmeny.length ? 'zmeneno' : 'shodne';
        }

        pocty[zaznam.stav]++;
        if (zaznam.stav !== 'shodne') { polozky.push(zaznam); rozdilKc += zaznam.rozdilKc; }
      });

      const poradi = { pridano: 0, odebrano: 1, zmeneno: 2 };
      polozky.sort((a, b) => (poradi[a.stav] - poradi[b.stav]) ||
                             (Math.abs(b.rozdilKc) - Math.abs(a.rozdilKc)) ||
                             String(a.popis).localeCompare(String(b.popis), 'cs'));

      return { id: sl.id, nazev: sl.nazev, ridici: sl.ridici, zaklad: sl.zaklad, chyba: sl.chyba,
               pocty, rozdilKc, polozky };
    });

    return { klic: sk.klic, popis: sk.popis, zdroj: sk.zdroj,
             mimoCelek: !!sk.mimoCelek, varianty };
  });

  /* souhrn za variantu napříč všemi skupinami */
  const souhrn = sloupce.map((sl, i) => {
    const p = { pridano: 0, odebrano: 0, zmeneno: 0, shodne: 0 };
    let rozdilKc = 0, rozdilMimoCelek = 0;
    skupiny.forEach(g => {
      const v = g.varianty[i];
      Object.keys(p).forEach(k => { p[k] += v.pocty[k]; });
      if (g.mimoCelek) rozdilMimoCelek += v.rozdilKc; else rozdilKc += v.rozdilKc;
    });
    return { id: sl.id, nazev: sl.nazev, ridici: sl.ridici, zaklad: sl.zaklad, chyba: sl.chyba,
             pocty: p, rozdilKc, rozdilMimoCelek,
             bezeZmen: !sl.zaklad && !sl.chyba &&
                       (p.pridano + p.odebrano + p.zmeneno) === 0 };
  });

  const ridV = zak.varianty.find(v => v.id === ridId);
  return { ridiciId: ridV ? ridV.id : ridId, ridiciNazev: ridV ? ridV.nazev : (opts.ridiciNazev || ''),
           zakladId: rid.id, zakladNazev: rid.nazev,
           sloupce, skupiny, souhrn };
}

/* StorageAdapter – jednotné rozhraní pro ukládání zakázek.
 * Dnes: 'file' (export/import JSON přes prohlížeč).
 * Budoucí implementace se stejným rozhraním:
 *   sheets: google.script.run → zápis do Google Sheets (číselná řada, historie)
 *   server: fetch() na malý backend + SQLite
 *   pipedrive: propis nabídky do CRM (deal + produkty)                       */
/* ---------- soubor zakázky BEZ CENÍKŮ (P12 / roadmapa #369, v15.10.3) ----------
 *
 * „Náklady zatím obchodník vidí, do budoucna je v jeho zobrazení vypnout"
 * (rozhodnutí J. V. 29. 9. 2026). Uložení zakázky do souboru (.json) neslo
 * v každé variantě CELÝ nákladový ceník OCK i PROJ — kdo soubor otevřel
 * v textovém editoru, měl nákupní ceník firmy. Roli bez práva
 * `naklady.ceniky` proto aplikace stáhne zakázku bez nich:
 *
 *   – U ROZPRACOVANÉ varianty se ceník OCK (`data.cenik`) i PROJ
 *     (`data.proj.cenik`) nahradí ODCHYLKAMI od ceníku, který právě platí
 *     (`data.cenikVynechan.rozdil`). Rozpracovaná varianta se s platným
 *     ceníkem srovnává sama (cenik_stari.js), takže v odchylkách zůstává jen
 *     to, co patří zakázce: zakázková přirážka a DPH, dohodnuté ceny
 *     („ceny jsou dohodnuté"), vybrané položky přepočtu. Bez nich by se
 *     zakázka po načtení tiše přecenila — a cena se kvůli souboru měnit
 *     nesmí (zadání: test otisku nabídky před/po).
 *   – ZAMČENÁ (odeslaná) varianta zůstává celá. Je to doklad o tom, co
 *     zákazník dostal; server data zámku hlídá (S10 v test_obchodnik.mjs)
 *     a zmrazený výsledek se k ceníku stejně vztahuje. Vědomá mez.
 *
 * Načtení (`importZakazka`) odchylky vrátí na ceník, který platí v době
 * načtení (`zakazkaCenikDopln`). Při stejném platném ceníku vznikne přesně
 * původní varianta; po zveřejnění nové verze se varianta chová, jako by se
 * mezitím přepočítala — totéž, co dělá otevření rozpracované zakázky.
 *
 * Odchylka je seznam listů: { c: ['cenik', 'plech', 'kc'], h: hodnota } nebo
 * { c: [...], smaz: true } (klíč, který varianta nemá a platný ceník ano).
 * Pole se berou jako celek. */
const ZAK_CENIK_VYNECHAN_SCHEMA = 1;

function zakCenikObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
function zakCenikKopie(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }

/* Listy, ve kterých se `a` (varianta) liší od `b` (platný ceník). */
function zakazkaCenikRozdil(a, b, cesta, out) {
  out = out || []; cesta = cesta || [];
  if (zakCenikObj(a) && zakCenikObj(b)) {
    Object.keys(b).forEach(k => {
      if (!Object.prototype.hasOwnProperty.call(a, k)) out.push({ c: cesta.concat(k), smaz: true });
    });
    Object.keys(a).forEach(k => {
      if (Object.prototype.hasOwnProperty.call(b, k)) zakazkaCenikRozdil(a[k], b[k], cesta.concat(k), out);
      else out.push({ c: cesta.concat(k), h: zakCenikKopie(a[k]) });
    });
    return out;
  }
  if (JSON.stringify(a) !== JSON.stringify(b)) out.push({ c: cesta, h: zakCenikKopie(a) });
  return out;
}

/* Platný ceník + odchylky = ceník varianty. Cesty z cizího souboru se berou
 * opatrně: jen řetězcové klíče, žádné prototypové. */
function zakazkaCenikPouzij(zaklad, rozdil) {
  const out = zakCenikKopie(zaklad) || {};
  const zakazane = ['__proto__', 'prototype', 'constructor'];
  (Array.isArray(rozdil) ? rozdil : []).forEach(x => {
    if (!x || !Array.isArray(x.c) || !x.c.length) return;
    if (x.c.some(k => typeof k !== 'string' || zakazane.indexOf(k) >= 0)) return;
    let o = out;
    for (let i = 0; i < x.c.length - 1; i++) {
      if (!zakCenikObj(o[x.c[i]])) { if (x.smaz) return; o[x.c[i]] = {}; }
      o = o[x.c[i]];
    }
    const k = x.c[x.c.length - 1];
    if (x.smaz) delete o[k]; else o[k] = zakCenikKopie(x.h);
  });
  return out;
}

/* Kopie zakázky pro soubor bez ceníků. `dnesniProVariantu(v)` vrací
 * { cenik, proj: { cenik } } ceníku, který pro variantu právě platí
 * (v prohlížeči cenikDnesniProVariantu). Originál se nemění. */
function zakazkaBezCeniku(zak, dnesniProVariantu) {
  const out = zakCenikKopie(zak);
  if (!out || !Array.isArray(out.varianty) || typeof dnesniProVariantu !== 'function') return out;
  out.varianty.forEach(v => {
    const d = v && v.data;
    if (!d || d.cenikVynechan) return;
    if (typeof variantaUzamcena === 'function' ? variantaUzamcena(v) : !!(v.zamek && v.zamek.zamceno)) return;
    const dnes = dnesniProVariantu(v) || {};
    const stav = { cenik: d.cenik, proj: d.proj ? d.proj.cenik : undefined };
    const zaklad = { cenik: dnes.cenik || {}, proj: (dnes.proj && dnes.proj.cenik) || {} };
    const rozdil = [];
    if (stav.cenik !== undefined) zakazkaCenikRozdil({ cenik: stav.cenik }, { cenik: zaklad.cenik }, [], rozdil);
    if (stav.proj !== undefined) zakazkaCenikRozdil({ proj: stav.proj }, { proj: zaklad.proj }, [], rozdil);
    d.cenikVynechan = {
      schema: ZAK_CENIK_VYNECHAN_SCHEMA,
      rada: (typeof cenikRadaVarianty === 'function') ? cenikRadaVarianty(d) : (d.cenikRada || 'cr'),
      ock: stav.cenik !== undefined, proj: stav.proj !== undefined,
      rozdil,
    };
    delete d.cenik;
    if (d.proj) delete d.proj.cenik;
  });
  out.cenikyVynechany = true;
  return out;
}

/* ZRUŠENÁ VOLBA SVĚTLÍKU „ZAJISTÍ STAVBA" (#560, rozhodnutí J. V.
 * 4. 11. 2026: „stavba" = „bez"). Převede ROZPRACOVANÉ varianty zakázky;
 * odeslaná (zamčená) varianta se nemění — její data i výpočet zůstávají,
 * jak odešly, a zámek tak nemá co hlásit (#555).
 *
 * SCHVÁLNĚ NENÍ V importZakazka: ten běží i na serveru nad příchozí
 * zakázkou. Při odemčení odeslané nabídky administrátorem server porovnává
 * data právě odemčené varianty s uloženou zamčenou verzí — převod uvnitř
 * importu by je rozešel a uložení by spadlo na 409. Převádí proto obrazovka
 * po otevření (uloSrovnejSPlatnymCenikem) a klon varianty (klonujVariantu).
 * Vrací počet převedených variant. */
function svetlikyStavbaPrevod(zak) {
  if (!zak || !Array.isArray(zak.varianty) || typeof svetlikyStavbaNaBez !== 'function') return 0;
  const zamcena = (v) => (typeof variantaUzamcena === 'function') ? variantaUzamcena(v)
    : !!(v && v.zamek && v.zamek.zamceno);
  let n = 0;
  zak.varianty.forEach(v => {
    if (!v || !v.data || zamcena(v)) return;
    const z = v.data.ock && v.data.ock.zadani;
    if (z && typeof z === 'object' && svetlikyStavbaNaBez(z)) n++;
  });
  return n;
}

/* ŠACHTA BEZ OPLÁŠTĚNÍ — NESOULAD PŘÍZNAKU (BO #837, Fable Z2). Příznak
 * `oplasteni.bez`, který nesedí na stěny a světlíky (starší karta je změnila),
 * se v ROZPRACOVANÝCH variantách zahodí i s úschovou — u všech šachet. Cena se
 * nemění (příznak výpočet nečte). Odeslané varianty se nemění nikdy.
 * Vrací počet změněných zadání. */
function oplasteniBezPrevod(zak) {
  if (!zak || !Array.isArray(zak.varianty) || typeof oplasteniBezSrovnej !== 'function') return 0;
  const zamcena = (v) => (typeof variantaUzamcena === 'function') ? variantaUzamcena(v)
    : !!(v && v.zamek && v.zamek.zamceno);
  let n = 0;
  zak.varianty.forEach(v => {
    const ock = v && v.data && v.data.ock;
    if (!ock || zamcena(v)) return;
    [ock.zadani].concat(Array.isArray(ock.dalsi) ? ock.dalsi.map(s => s && s.zadani) : []).forEach(z => {
      if (z && typeof z === 'object' && oplasteniBezSrovnej(z)) n++;
    });
  });
  return n;
}

/* SVĚTLÍK Z MATERIÁLU „BEZ — DODÁ STAVBA" (#560, rozhodnutí J. V. 4. 11. 2026)
 * počítá jádro jako „bez" — data se nemění, jen výsledek. Kolik ROZPRACOVANÝCH
 * variant se to týká (věta v liště po otevření); odeslané mají zmrazený
 * výsledek a nepočítají se. `jekly` = katalog profilů (JEKLY v prohlížeči). */
function svetlikyMaterialBezPocet(zak, jekly) {
  if (!zak || !Array.isArray(zak.varianty) || typeof vypocet !== 'function') return 0;
  const zamcena = (v) => (typeof variantaUzamcena === 'function') ? variantaUzamcena(v)
    : !!(v && v.zamek && v.zamek.zamceno);
  let n = 0;
  zak.varianty.forEach(v => {
    const d = v && v.data, z = d && d.ock && d.ock.zadani;
    if (!z || !d.cenik || zamcena(v)) return;
    if (z.nadDvermi !== 'material' && z.bokyDveri !== 'material') return;
    try {
      const m = ((vypocet(z, d.cenik, jekly, d.ock.fixes) || {}).zaskleni || {}).vypln;
      const bez = k => !!(m && m.material && m.material[k] && m.material[k].A
        && m.material[k].A.druh === 'bez' && m.material[k].A.typ === 'bez');
      if ((z.nadDvermi === 'material' && bez('nad')) || (z.bokyDveri === 'material' && bez('boky'))) n++;
    } catch (e) { /* rozbitá varianta se hlásí jinde */ }
  });
  return n;
}

/* KALKULACE ZALOŽENÁ WEBHOOKEM PIPEDRIVE PŘI PRVNÍM OTEVŘENÍ (#733, nález
 * K53-N2, J. V. 23. 11. 2026). Server ji zakládá `novaZakazka()` nad ceníkem
 * ze sestavení (v repu vynulovaný) a výchozí zaškrtnutí z matice zobrazení
 * nezná; zakázka má přitom číslo i název akce, takže by ji přepočet na platný
 * ceník bral jako rozdělanou práci a marži, sazbu DPH a ceny „dle nabídky“
 * by nechal na nule. Příznak `pdCerstva` (píše jen webhook, uložení z
 * prohlížeče ho zahodí) říká, že do ní ještě nikdo nesáhl — prohlížeč ji
 * proto připraví PŘESNĚ jako „Novou zakázku“: ceník OCK i PROJ, zadání
 * (předvolby a rozsahy z ceníku) z `novaVariantaData()` nad PLATNÝM ceníkem
 * a výchozí zaškrtnutí (`vychozi(zadaniOck, zadaniProj)` =
 * zobrazeniVychoziAplikuj). Hlavičku a krycí list (datum z dealu) nechává.
 * Volající musí mít platný ceník nasazený (onlineOtevri). Zamčená varianta
 * se nemění (u čerstvé žádná není). Vrací počet připravených variant;
 * příznak po přípravě zmizí, takže se nic neopakuje. */
function pdCerstvaPriprav(zak, opts) {
  opts = opts || {};
  if (!zak || zak.pdCerstva !== true || !Array.isArray(zak.varianty) || typeof novaVariantaData !== 'function') return 0;
  let n = 0;
  zak.varianty.forEach(v => {
    const d = v && v.data;
    if (!d) return;
    const odeslana = typeof variantaUzamcena === 'function' ? variantaUzamcena(v) : !!(v.zamek && v.zamek.zamceno);
    if (odeslana) return;
    const nova = novaVariantaData();
    d.cenik = nova.cenik;
    d.cenikRada = nova.cenikRada;
    d.cenikRucni = nova.cenikRucni;
    d.zadaniRucni = nova.zadaniRucni;
    delete d.cenikRazitko;
    if (!d.ock || typeof d.ock !== 'object') d.ock = {};
    d.ock.zadani = nova.ock.zadani;
    if (!d.proj || typeof d.proj !== 'object') d.proj = {};
    d.proj.zadani = nova.proj.zadani;
    d.proj.cenik = nova.proj.cenik;
    if (typeof opts.vychozi === 'function') opts.vychozi(d.ock.zadani, d.proj.zadani);
    n++;
  });
  delete zak.pdCerstva;
  return n;
}

/* Opak při načtení: doplní ceník z platného a vrátí odchylky. Volá ho
 * importZakazka; bez platného ceníku (Node bez prohlížeče) se bere ceník ze
 * sestavení (DEFAULT_CENIK, DEFAULT_CENIK_PROJ). */
function zakazkaCenikDopln(v, dnesniProVariantu) {
  const d = v && v.data;
  const z = d && d.cenikVynechan;
  if (!zakCenikObj(z)) return false;
  let dnes = null;
  const vzor = { data: { cenikRada: z.rada || d.cenikRada || 'cr' } };
  if (typeof dnesniProVariantu === 'function') { try { dnes = dnesniProVariantu(vzor); } catch (e) { dnes = null; } }
  if (!dnes) dnes = {
    cenik: (typeof DEFAULT_CENIK !== 'undefined') ? DEFAULT_CENIK : {},
    proj: { cenik: (typeof DEFAULT_CENIK_PROJ !== 'undefined') ? DEFAULT_CENIK_PROJ : {} },
  };
  const slozeno = zakazkaCenikPouzij({ cenik: dnes.cenik || {}, proj: (dnes.proj && dnes.proj.cenik) || {} }, z.rozdil);
  if (z.ock !== false && d.cenik === undefined) d.cenik = slozeno.cenik;
  if (z.proj !== false) {
    if (!d.proj) d.proj = {};
    if (d.proj.cenik === undefined) d.proj.cenik = slozeno.proj;
  }
  delete d.cenikVynechan;
  return true;
}

const StorageAdapter = {
  typ: 'file',
  exportuj(zak) { return JSON.stringify(zak, null, 2); },
  /* P12 (#369): soubor pro roli bez práva na náklady — viz zakazkaBezCeniku. */
  exportujBezCeniku(zak, dnesniProVariantu) { return JSON.stringify(zakazkaBezCeniku(zak, dnesniProVariantu), null, 2); },
  importuj(text) { return importZakazka(JSON.parse(text)); },
  /* #533: ZAKAZKA_<číslo>[-BEZ-CENIKU]_<verze>.json; načtení jméno nekontroluje,
   * takže staré „zakazka_….json" se otevřou dál. */
  nazevSouboru(zak, bezCeniku) {
    return (typeof nazevExportu === 'function' ? nazevExportu : require('./nazvy_souboru.js').nazevExportu)('zakazka', { cislo: zak && zak.cislo, bezCeniku: !!bezCeniku });
  },
};

/* Návrh dalšího čísla zakázky: zvýší POSLEDNÍ číselnou skupinu o jedna
 * a zachová vedoucí nuly i zbytek textu („2026 - OPR - CN - 0383" →
 * „2026 - OPR - CN - 0384"). Je to jen PŘEDVYPLNĚNÍ dialogu — skutečné
 * číslo volí člověk a duplicitu proti rejstříku hlídá `zakazkaDuplicita`
 * a server. Vymýšlet tu chytřejší logiku (hledat volné číslo v databázi)
 * by znamenalo, že dialog čeká na síť; to se nevyplatí.
 *
 * Číslo bez číselné skupiny se vrátí, jak přišlo — návrh pak není, ale
 * dialog se kvůli tomu neotevírat nemá. */
const _CD_ZK = (typeof cdRozloz !== 'function' && typeof module !== 'undefined' && typeof require === 'function')
  ? require('./cislo_deal.js') : null;
function _zkCd(n) { return (typeof globalThis !== 'undefined' && typeof globalThis[n] === 'function') ? globalThis[n] : (_CD_ZK ? _CD_ZK[n] : null); }
function zakazkaCisloDalsi(cislo) {
  const s = String(cislo == null ? '' : cislo);
  /* #850 (R3): u čísla z dealu žádný návrh — „OPR-CN-445" by byl číslo CIZÍHO
   * dealu. Nová zakázka dostane číslo z dealu jen z Pipedrive. */
  if (_zkCd('cdJeZDealu') && _zkCd('cdJeZDealu')(s)) return '';
  let konec = -1;
  for (let i = s.length - 1; i >= 0; i--) {
    if (s[i] >= '0' && s[i] <= '9') { konec = i; break; }
  }
  if (konec < 0) return s;
  let zacatek = konec;
  while (zacatek > 0 && s[zacatek - 1] >= '0' && s[zacatek - 1] <= '9') zacatek--;
  const cast = s.slice(zacatek, konec + 1);
  const dalsi = String(Number(cast) + 1);
  /* Vedoucí nuly se zachovají: „0383" → „0384", ne „384". Přetečení na víc
   * číslic (např. „999" → „1000") šířku prostě rozšíří. */
  const doplneno = dalsi.length < cast.length
    ? '0'.repeat(cast.length - dalsi.length) + dalsi : dalsi;
  return s.slice(0, zacatek) + doplneno + s.slice(konec + 1);
}

/* NÁVRH ČÍSLA SMLOUVY O DÍLO (#366, rozhodnutí J. V. 16. 10. 2026): „Aplikace
 * navrhne další číslo SoD z řady (podle čísla nabídky, např. 2026 - OPR -
 * SOD - 0412), obchodník může přepsat." Řada SoD se nikde nevede (server
 * čísla smluv neeviduje), takže návrh je číslo nabídky, ve kterém se kód
 * dokumentu CN vymění za SOD — pořadí, rok, řada (OPR / OVP), oddělovače
 * i přípona varianty (.2) zůstávají. Duplicitu tím hlídá číslo nabídky
 * (zakazkaDuplicita + server); dvě varianty jedné zakázky dostanou různá
 * čísla díky příponě.
 *
 * Starší číslo bez kódu CN („2025-OPR-0640") dostane SOD před poslední
 * číselnou skupinu se stejným oddělovačem. Nevyplněné číslo (jen předloha)
 * nebo číslo bez číslic návrh nedá — pole zůstane prázdné. */
function sodCisloNavrh(cislo) {
  const s = String(cislo == null ? '' : cislo).trim();
  if (!hlavickaVyplneno(s)) return '';
  /* #850 (O4): číslo z dealu → předpona SOD- před celým číslem nabídky
   * (SOD-OPR-CN-444, SOD-OPR-CN-445.2.B, na testu TEST-SOD-OPR-CN-444). */
  if (_zkCd('cdSodCislo')) { const d = _zkCd('cdSodCislo')(s); if (d) return d; }
  /* VZ-E2 (#601): písmeno zákazníka („…0640-B") se zachová za číslem. */
  const pismeno = /^(.*\d)-([B-Z])$/.exec(s);
  if (pismeno) { const n = sodCisloNavrh(pismeno[1]); return n ? n + '-' + pismeno[2] : ''; }
  const cn = /(^|[^A-Za-z\u00C0-\u017F])CN(?![A-Za-z\u00C0-\u017F])/i;
  if (cn.test(s)) return s.replace(cn, '$1SOD');
  const m = /^(.*?)(\d+)(\.\d+)?$/.exec(s);
  if (!m || !/\d/.test(m[2])) return '';
  const sep = (/[\s\-_/]+$/.exec(m[1]) || [''])[0];
  return m[1] + 'SOD' + (sep || '-') + m[2] + (m[3] || '');
}

/* ROZHODNUTÍ O SLEVĚ SE DO KOPIE NEPŘENÁŠÍ (duplikát; od 24. 9. 2026 i klon
 * varianty a alternativa — nález N44 hloubkového testu). Procenta a
 * poznámka zůstávají, zahodí se jen stav a schvalovatel. Převzaté „schváleno"
 * by server bral jako nové rozhodnutí: obchodník by zakázku neuložil (403)
 * a vedoucí by se uložením stal schvalovatelem slevy, kterou neviděl. */
function slevaRozhodnutiZahod(data) {
  ['sleva', 'slevaProj'].forEach(cast => {
    const s = data && data[cast];
    if (!s || typeof s !== 'object') return;
    s.stav = '';
    ['schvalil', 'schvalilEmail', 'schvalilKdy', 'schvalenoProc', 'schvalilRole', 'schvalenoPodMezi', 'schvalenoZtrata', 'schvalenoKc',
     'zamitl', 'zamitlEmail', 'zamitlKdy', 'zamitnutoProc'].forEach(k => { delete s[k]; });
  });
  /* Cenová výjimka (13. 10. 2026, vyjimky.js) se do kopie nepřenáší ze
   * stejného důvodu — o kopii se žádá a rozhoduje znovu. */
  if (data && typeof data === 'object' && 'cenovaVyjimka' in data) delete data.cenovaVyjimka;
  return data;
}

/* ---------- duplikace celé zakázky (P3, nález N5, 21. 9. 2026) ----------
 *
 * ZADÁNÍ: „Do Přehledu přidat akci Duplikovat jako novou zakázku (nové číslo
 * CN zadá uživatel; zkopíruje varianty bez zámků a tisků, poznámky ne),
 * vedle stávající kopie varianty ⧉."
 *
 * PROČ TO CHYBĚLO A PROČ TO NENÍ TOTÉŽ CO ⧉: kopie varianty zakládá DALŠÍ
 * VARIANTU TÉŽE zakázky (číslo 2026-OPR-CN-0383.2) — tedy další nabídku pro
 * tutéž akci. Když ale přijde nová poptávka, která se té staré podobá, je
 * potřeba NOVÁ ZAKÁZKA s vlastním číslem. Do 21. 9. 2026 na to nebyla cesta
 * a lidé to obcházeli tím, že otevřeli starou zakázku a přepsali jí číslo —
 * čímž si ji přepsali a o původní přišli.
 *
 * CO SE NEKOPÍRUJE A PROČ:
 *   – zámky a doklady o odeslání: nová zakázka nic neodeslala. Nést cizí
 *     doklad o tom, co dostal jiný zákazník, je nebezpečná lež;
 *   – poznámky a přílohy: jsou to zápisy o JEDNÁNÍ ke konkrétní akci
 *     (zadání J. V.), ne součást kalkulace;
 *   – razítko a autor: doplní je server při prvním uložení;
 *   – čísla variant se přečíslují od začátku — přípona .3 v nové zakázce,
 *     která má jedinou variantu, by nedávala smysl.
 *
 * CO SE KOPÍRUJE: hlavička (zákazník, adresa, IČO…), zadání i ceníky všech
 * variant. To je ta práce, kvůli které se duplikuje.
 *
 * Vrací NOVOU zakázku; předlohy se nedotýká. */
function zakazkaDuplikuj(zak, noveCislo) {
  if (!zak || typeof zak !== 'object') return null;
  const nova = JSON.parse(JSON.stringify(zak));
  nova.cislo = String(noveCislo == null ? '' : noveCislo);

  /* Identita uložené zakázky. Bez vynulování by se nová zakázka tvářila
   * jako uložená kopie té staré a první uložení by narazilo na razítko. */
  delete nova.uloRazitko;
  delete nova.uloSoubor;
  delete nova.autor;
  delete nova.autorJmeno;
  delete nova.upravil;
  /* Pipedrive eviduje každou nabídku zvlášť (#447 C4): nová zakázka deal
   * původní nepřebírá — jinak by ji obchodník ani neuložil (id mění jen
   * administrátor). */
  delete nova.pdDealId;
  delete nova.pdStav;   // stav patří dealu (P1, 22. 10. 2026)
  delete nova.pdZadani; // otisky zadání z webhooku patří dealu (#553)
  /* Prodej patří původní zakázce (#540): kopie není prodaná a stopu nedědí. */
  delete nova.prodejHistorie;
  delete nova.prodejOdemknout;
  /* Víc zákazníků (VZ #598, E0): kopie je pro JINÉHO zákazníka — další
   * zákazníci původní zakázky se nepřenášejí (únik údajů, R1). Pole psaná
   * serverem k nim (poznámka dealu, organizace vítěze) taky ne. */
  delete nova.vzRidici;
  delete nova.dalsiZakaznici;
  delete nova.pdPoznamkaZakaznici;
  delete nova.pdOrgVitez;
  delete nova.pdOdeslani;   // PO #116: stav zápisu odeslání do dealu patří původní zakázce
  delete nova.pdOrgDealu;   // VZ T1 (N3): skutečná organizace dealu patří dealu
  delete nova.pdZakaznici;  // #849: stav zakládání dalšího zákazníka v Pipedrive patří původní zakázce

  /* Zápisy o jednání patří k původní akci, ne sem. */
  nova.poznamky = [];
  nova.prilohy = [];
  nova.prilohySmazane = [];
  /* A TAKY JEDINÉ TEXTOVÉ POLE POZNÁMEK (nález B60 revize v22.9.9).
   *
   * Od #311 (22. 9. 2026) se interní poznámky píšou do jediného pole
   * `poznamkyText`. Duplikace vznikla o den dřív a nulovala jen seznamy
   * výš — nové pole se do kopie propsalo celé. Duplikát pro JINÉHO
   * zákazníka tak nesl zápisky o jednání s tím původním (slevy, sliby),
   * přestože dialog duplikace tvrdí „poznámky se nekopírují". Pole se
   * maže, ne nuluje: chybějící pole je pro zakázku výchozí stav
   * (poznamkyPoleText si ho odvodí ze seznamu, který je teď prázdný). */
  delete nova.poznamkyText;

  /* PROTOKOL O KALKULACI TAKY (oprava 21. 9. 2026, nezávislá revize).
   *
   * Protokol je záznam o tom, kdo a kdy co v TÉHLE zakázce počítal. Kopie
   * pro jiného zákazníka si ho nesla s sebou i s klíčem, takže popisoval
   * jednání, které se u ní nikdy nestalo. `protokolZajisti` založí nový. */
  nova.protokol = [];
  delete nova.protokolKlic;

  /* ČÍSLO NABÍDKY PROJ SE TAKY NEDĚDÍ (oprava 21. 9. 2026, druhé kolo revize).
   *
   * Přepisovalo se jen `nova.cislo` (řada OPR), zatímco `projHlavicka.cislo`
   * (řada OVP) je identifikátor JINÉHO dokumentu — a kopie si ho nesla dál.
   * Dvě zakázky pak vystupovaly navenek pod týmž číslem OVP a `zakazkaDuplicita`
   * to neodhalila: porovnává jen číslo a název akce strany OCK. Kopie proto
   * začíná s předlohovým číslem stejně jako nová zakázka — nevyplněné číslo je
   * vidět a doplní se, kdežto cizí číslo vypadá jako správné. */
  if (nova.projHlavicka && typeof ZAK_CISLO_PREDLOHA === 'string')
    nova.projHlavicka.cislo = ZAK_CISLO_PREDLOHA;

  nova.varianty = (Array.isArray(nova.varianty) ? nova.varianty : []).map((v, i) => {
    const n = v && typeof v === 'object' ? v : {};
    n.zamek = null;          // nová zakázka nic neodeslala
    delete n.odemceni;       // ani nic neodemykala
    delete n.prodano;        // ani neprodala (#540)
    delete n.klonZ;          // klon čeho? původní varianta tu není
    delete n.klonZCislo;
    /* Kopie je rozpracovaná: zrušená volba světlíku „zajistí stavba" → „bez"
     * (#560) — i z odeslané varianty předlohy. Jinak by ji server u nové
     * zakázky odmítl jako nově vzniklou. */
    if (typeof svetlikyStavbaNaBez === 'function' && n.data && n.data.ock) {
      svetlikyStavbaNaBez(n.data.ock.zadani);
      if (Array.isArray(n.data.ock.dalsi))   // VS #570: i další šachty
        n.data.ock.dalsi.forEach(s => { if (s && s.zadani) svetlikyStavbaNaBez(s.zadani); });
    }
    /* KVITANCE „CENY JSOU DOHODNUTÉ" SE NEDĚDÍ (oprava 21. 9. 2026,
     * nezávislá revize).
     *
     * Kvitance je vědomé prohlášení „u TÉHLE zakázky ceny držím" a vyřazuje
     * variantu z automatického přepočtu na platný ceník. Kopie pro jiného
     * zákazníka si ji brala s sebou — a protože se ceník kopíruje beze
     * změny, otisk seděl a přepočet se u ní NIKDY nespustil. Nová nabídka
     * tak bez jediného varování počítala z cen dohodnutých s někým jiným,
     * a od #284 se u ní neukázal ani dialog, který by na to upozornil. */
    delete n.cenikKvitance;
    /* SCHVÁLENÍ SLEVY SE NEDĚDÍ (oprava 21. 9. 2026, druhé kolo revize).
     *
     * Táž úvaha jako u kvitance, ale s tvrdšími následky. Sleva schválená
     * vedoucím pro jednoho zákazníka se do kopie propsala i s razítkem
     * („schváleno", kdo a kdy) a `slevaPlati` ji rovnou pustila do ceny.
     * Změřeno na dvou koncích:
     *   · obchodník duplikát VŮBEC NEULOŽÍ — server (schvalovani.js) nemá
     *     ke kopii starou verzi, takže rozhodnutí vidí jako nové a vrátí
     *     „Slevu 12 % smí schválit jen nadřízený…", aniž by aplikace řekla proč;
     *   · vedoucí, který kopii uloží, se stane schvalovatelem slevy, kterou
     *     nikdy neviděl — server přepíše `schvalil` jeho jménem.
     *
     * Procenta a poznámka zůstávají: obchodník s tou slevou nejspíš počítá.
     * Zahazuje se jen ROZHODNUTÍ. Dokud ho někdo nezopakuje, `slevaPlati`
     * vrací false, takže se sleva do ceny nepropíše — nic se tiše neuplatní
     * ani tiše neztratí. */
    slevaRozhodnutiZahod(n.data);
    /* RUČNÍ CENA POLOŽKY (#561): cena a zdroj zůstávají, POTVRZENÍ ne — nová
     * zakázka (jiný zákazník) ji musí potvrdit znovu. Klon varianty v téže
     * zakázce potvrzení nese (B154: stejný obsah). */
    if (n.data && n.data.rucniCeny && typeof n.data.rucniCeny === 'object')
      Object.keys(n.data.rucniCeny).forEach(k => { const r = n.data.rucniCeny[k]; if (r && typeof r === 'object') r.potvrdil = null; });
    /* PŘÍPONY PODLE POŘADÍ, NE SAMÉ NULY (nález N32 revize v22.9.9).
     *
     * Do 22. 9. 2026 tu stálo `n.pripona = 0` pro každou variantu. Komentář
     * slibovalo „čísluje se od začátku", jenže nula znamená HOLÉ ČÍSLO
     * zakázky — a `zajistiZamek` doplňuje přípony jen variantám, které
     * číslo nemají vůbec, takže tři nuly zůstaly třemi nulami. Duplikát se
     * třemi variantami měl v zámku, v seznamu variant i v hláškách tři
     * nabídky pod jedním číslem — přesně záměna, kterou číslování #17
     * odstraňovalo. Nově první varianta holé číslo, další podle pořadí
     * — od #320 .2, .3 … (číslo, které tisknou dokumenty; stejně jako
     * migrace v zajistiZamek). */
    n.pripona = i === 0 ? 0 : i + 1;
    n.datum = (typeof dnesIso === 'function')
      ? dnesIso() : new Date().toISOString().slice(0, 10);
    return n;
  });
  /* Nejvyšší přidělenou příponu si zakázka pamatuje (#17): číslo, které
   * jednou padlo, se nepoužije znovu. Kopie si nesla maximum PŘEDLOHY,
   * takže další klon v duplikátu dostal třeba .4 v zakázce se dvěma
   * variantami. Počítá se od nových přípon. */
  nova.priponaMax = nova.varianty.length > 1 ? nova.varianty.length : 0;
  nova.priponySchema = 2;   // přípony výš už jsou podle papíru (#320)
  if (nova.varianty.length) {
    /* Řídící musí zůstat právě jedna. Kdyby ji předloha neměla (starší
     * soubor), stane se jí první — stejně jako v importZakazka. */
    if (!nova.varianty.some(v => v.ridici)) nova.varianty[0].ridici = true;
    nova.aktivni = (nova.varianty.find(v => v.ridici) || nova.varianty[0]).id;
  }
  return nova;
}

if (typeof module !== 'undefined')
  module.exports = { pdCerstvaPriprav, zakStatikaOplRucniDopln, zadaniCislaZTextu, svetlikyStavbaPrevod, oplasteniBezPrevod, svetlikyMaterialBezPocet, zakImportVzorCeniku, zakazkaBezCeniku, zakazkaCenikDopln, zakazkaCenikRozdil, zakazkaCenikPouzij, slevaRozhodnutiZahod, zakazkaDuplikuj, zakazkaCisloDalsi, sodCisloNavrh, ZADANI_Z_CENIKU, ZADANI_RUCNI_KLICE, ATYP_POLE, ATYP_NULA, atypHodnoty, variantaDatum, dnesIso, ZADANI_NOVA, vychoziZakladVolitelne, zadaniRucniMapa, zadaniRucniJe, zadaniRucniVlastni,
                     zadaniRucniZnac, zadaniRucniZrus, zadaniZCeniku, uvodniFotoObrazky, uvodniFotoSymboly, uvodniFotoPole, obrazekDataUrlPlatny, uvodniFotoPlatna, uvodniFotoOcisti, uvodniFotoVarovani, OBRAZEK_TYPY_FOTO, ZAKAZKA_SCHEMA, novaZakazka, novaVarianta, novaVariantaData,
                     nastavRidici, ridiciVarianta, aktivniVarianta, importZakazka, StorageAdapter,
                     zakazkaUnikatniId,
                     ZAK_HLAVICKA_POLE, zajistiProjHlavicku, projHlavicka,
                     projHlavickaEfektivni, projHlavickaZOck, projCisloNabidky,
                     cisloSVariantou, zakazkaDuplicita,
                     stranaCislo, stranaMaCislo, zakazkaVedouciStrana, zakazkaKalkulaceTab, zakazkaTabPoOtevreni, ZAKAZKA_TABY_ZAKAZKY, zakazkaVyrazenaStrana, stranaZamcena, vysledekStrany,
                     zakazkaDrivObeStrany, zakazkaVyrazenaText, zahrJenRealizaceNabidnout,
                     zakazkaCisloVedouci, STRANA_NAZEV,
                     ZAK_CISLO_PREDLOHA, hlavickaVyplneno,
                     icoNormalizuj, icoVyplneno, icoPlatne,
                     zakazkaKopirujHlavicku, zakazkaHlavickaKolize, zakazkaHlavickyShodne,
                     porovnaniVariant, POROVNANI_METRIKY,
                     porovnaniPolozek, POROVNANI_SKUPINY, POROVNANI_ATRIBUTY, polozkaKlic };
