/* ============================================================
 * SOD – smlouvy o dílo a plná moc (#143, 14. 8. 2026)
 *
 * Buildery smluv jsou OBÁLKY nad daty cenových nabídek:
 *   sodData      = nabidkaData      (SoD realizace nese cenu nabídky OCK)
 *   sodProjData  = nabidkaProjData  (SoD projekce nese cenu nabídky PROJ)
 * Smlouva tedy NIKDY nemůže nést jinou cenu než nabídka, ze které vzešla —
 * není tu žádný druhý výpočet, jen jiná šablona a jiné jméno souboru.
 *
 * Symboly, které aplikace zná (hlavička zakázky, FIRMA_*, ZPRAC_*, PODM_*,
 * CENA_BEZ_DPH / PROJ_CELKEM_BEZ_DPH), se v šabloně vyplní samy. Co zakázka
 * nemá (termíny, zástupci objednatele, číslo smlouvy — SOD_* / SODP_* / PM_* /
 * OBJEDNATEL_*), buildery záměrně NEPLNÍ prázdnem — beze stopy by zmizelo
 * a chybějící termín by si nikdo nevšiml. Od C3 #584 (11. 11. 2026) dostane
 * takové místo ve Wordu tečky „……" (sodNevyplnene + docxgen `nevyplnene`)
 * a kontrola před tiskem i věta po tisku ho vyjmenují; do té doby zůstával
 * vidět symbol {{…}}.
 *
 * Plná moc není smlouva o ceně — je to administrativa k OBJEKTU. Nese jen
 * firemní údaje zmocněnce ({{FIRMA_*}}) a adresu stavby; údaje zmocnitele
 * ({{PM_*}}) se doplňují ručně. Proto plná moc variantu NEZAMYKÁ
 * (viz ZAMEK_DOKUMENTY v zamek.js), zatímco obě SoD ano — podepsaná
 * smlouva se stejně jako odeslaná nabídka zpětně needituje.
 * ============================================================ */

/* Údaje objednatele pro smlouvy (19. 8. 2026). Šablony SoD používají symboly
 * OBJEDNATEL_SIDLO / OBJEDNATEL_ICO / OBJEDNATEL_DIC, které nabídky neplní —
 * smlouva pak zela {{…}} i tam, kde zakázka údaje má. Plní se JEN neprázdné
 * hodnoty: prázdný symbol musí v dokumentu zůstat viditelný k ručnímu
 * doplnění, nikdy se nesmí beze stopy nahradit prázdnem (viz hlavička
 * souboru). Ostatní symboly objednatele (zástupci, banka, účet, zápis
 * v rejstříku) aplikace nezná a dál je záměrně NEplní. */
function sodObjednatelDoplna(placeholders, zak) {
  const z = zak || {};
  const za = z.zastupci || {};
  /* Kontakt do jednoho symbolu: šablona má „telefon / e-mail" na jednom
   * řádku, ale v aplikaci jsou to DVĚ pole (zadání J. V. 20. 8. 2026) — dá
   * se tak s nimi dál pracovat. Slepenec vzniká až tady, při plnění
   * dokumentu, a jen z toho, co je vyplněné. */
  const kontakt = (tel, mail) => [String(tel || '').trim(), String(mail || '').trim()]
    .filter(Boolean).join(' / ');
  /* Osoba ve věcech smluvních je zároveň ta, která smlouvu podepisuje
   * (zadání J. V.) — proto z ní plyne i podpisová doložka a žádná zvláštní
   * podpisová pole v krycím listu nejsou. */
  const smluvni = [String(za.smluvniJmeno || '').trim(), String(za.smluvniPozice || '').trim()]
    .filter(Boolean).join(', ');
  const dvojice = [
    ['OBJEDNATEL_SIDLO', z.adresaObjednatele],
    ['OBJEDNATEL_ICO', z.ico],
    ['OBJEDNATEL_DIC', z.dic],
    ['OBJEDNATEL_BANKA', za.banka],
    ['OBJEDNATEL_UCET', za.ucet],
    ['OBJEDNATEL_ZAPIS', za.zapis],
    ['OBJEDNATEL_ZASTUPCE_SMLUVNI', smluvni],
    ['OBJEDNATEL_ZASTUPCE_OBCHODNI', za.obchodniJmeno],
    ['OBJEDNATEL_ZASTUPCE_OBCHODNI_KONTAKT', kontakt(za.obchodniTel, za.obchodniEmail)],
    ['OBJEDNATEL_ZASTUPCE_TECHNICKY', za.technickyJmeno],
    ['OBJEDNATEL_ZASTUPCE_TECHNICKY_KONTAKT', kontakt(za.technickyTel, za.technickyEmail)],
    ['OBJEDNATEL_EMAIL_FAKTURY', za.fakturyEmail],
    ['OBJEDNATEL_KONTAKT_OSOBA', z.kontakt],
    ['OBJEDNATEL_TELEFON', za.smluvniTel],
    ['OBJEDNATEL_EMAIL', za.smluvniEmail],
    ['OBJEDNATEL_PODPIS_JMENO', za.smluvniJmeno],
    ['OBJEDNATEL_PODPIS_FUNKCE', za.smluvniPozice],
  ];
  for (const [symbol, hodnota] of dvojice) {
    const s = String(hodnota == null ? '' : hodnota).trim();
    if (s) placeholders[symbol] = s;
  }
  return placeholders;
}

/* Vedoucí montáží je FIREMNÍ údaj (Nastavení → Firma), ale ve smlouvě má
 * smluvní symboly {{SOD_VEDOUCI_MONTAZI*}} — firemní pole nesou prefix
 * FIRMA_ (hlídá test_firma.js), takže překlad patří sem. Plní se jen
 * neprázdné hodnoty; co chybí, zůstane v dokumentu vidět jako {{…}}. */
function sodVedouciMontaziDoplna(placeholders) {
  const p = placeholders || {};
  const kontakt = [String(p.FIRMA_VEDOUCI_MONTAZI_TEL || '').trim(),
                   String(p.FIRMA_VEDOUCI_MONTAZI_EMAIL || '').trim()].filter(Boolean).join(' / ');
  const jmeno = String(p.FIRMA_VEDOUCI_MONTAZI || '').trim();
  if (jmeno) p.SOD_VEDOUCI_MONTAZI = jmeno;
  if (kontakt) p.SOD_VEDOUCI_MONTAZI_KONTAKT = kontakt;
  return p;
}

/* SMLOUVA V CIZÍM JAZYCE (#157, rozhodnutí J. V. 16. 10. 2026). Pevný text
 * dodá jazyková šablona (překlad české šablony, Nastavení → Šablony → EN),
 * částky jsou v eurech podle pravidel nabídky (#155). Hodnoty z krycího
 * listu, které jsou volbou z nabídky (druh místa plnění), přeloží slovník;
 * vlastní znění obchodníka zůstane, jak ho napsal. */
const SOD_PREKLAD_HODNOT = ['SOD_MISTO_PLNENI_DRUH'];
function sodPrelozHodnoty(placeholders, L) {
  if (!placeholders || !L || L === 'cz' || typeof tr !== 'function') return placeholders;
  SOD_PREKLAD_HODNOT.forEach(k => { if (placeholders[k]) placeholders[k] = tr(placeholders[k], L); });
  return placeholders;
}

/* REŽIM DPH A SKLADNÉ (rozhodnutí J. V. 18. 10. 2026). Šablona v2 nesla
 * v čl. V natvrdo „DPH … v režimu přenesené daňové povinnosti" a hned za
 * tím prohlášení o snížené sazbě DPH pro bydlení — jedno vylučuje druhé.
 * Šablona v3 má místo nich symboly a věty skládá aplikace podle volby
 * „Režim DPH ve smlouvě" v krycím listu OCK:
 *   {{SOD_DPH_REZIM}}  odst. 2 — věta zvoleného režimu,
 *   {{SOD_DPH_PROHLASENI}}  odst. 3 — prohlášení o snížené sazbě jen při
 *                           české DPH a stavbě pro bydlení (bytový / rodinný
 *                           dům), jinak věta o oznámení změny (druhá věta
 *                           původního odstavce) — odstavec „3." musí zůstat,
 *                           čl. V a XIII odkazují na „bod 4" / „odst. 4".
 * Znění vět je ke kontrole účetní (podklady/SOD_EN_KONTROLA.md); cizí jazyk
 * přeloží slovník. Vlastní znění režimu v krycím listu aplikace nečte —
 * symboly pak zůstanou ve Wordu {{…}} k doplnění.
 * {{SOD_SKLADNE}} — skladné z Nastavení → Firma (Kč za den): česky
 * „N,- Kč" jako dřív v šabloně, jinak v měně smlouvy (#155, celá eura
 * nahoru). Bez částky symbol zůstane {{…}}. */
const SOD_DPH_REZIMY = ['ceska', 'prenesena', 'eu'];
const SOD_DPH_VETY = {
  ceska: 'K ceně díla bude připočtena DPH v zákonné sazbě platné ke dni uskutečnění zdanitelného plnění.',
  prenesena: 'DPH bude účtováno dle platných předpisů v režimu přenesené daňové povinnosti.',
  eu: 'Plnění není předmětem české DPH; daň přizná a odvede objednatel v režimu přenesení daňové povinnosti (reverse charge) podle čl. 196 směrnice Rady 2006/112/ES.',
};
const SOD_DPH_PROHLASENI_SNIZENA = 'Objednatel prohlašuje, že objekt, v němž je prováděno dílo, je ve smyslu § 48 zákona č. 235/2004 Sb., '
  + 'o dani z přidané hodnoty, ve znění pozdějších předpisů, dokončenou stavbou pro bydlení nebo stavbu pro sociální bydlení, a splňuje tak '
  + 'zákonné podmínky pro použití snížené sazby DPH. Objednatel se zavazuje, že o každé změně tohoto statutu bude zhotovitele písemně '
  + 'informovat do tří dnů ode dne, kdy taková změna nastane.';
const SOD_DPH_PROHLASENI_OZNAMENI = 'Objednatel se zavazuje, že o každé změně skutečností rozhodných pro režim DPH podle odst. 2 tohoto článku '
  + 'bude zhotovitele písemně informovat do tří dnů ode dne, kdy taková změna nastane.';
const SOD_BYDLENI = ['bytový dům', 'rodinný dům'];
function sodDphRezimKlic(text) {
  const t = String(text == null ? '' : text).trim().toLowerCase();
  const o = (typeof KRYCI_DPH_REZIMY !== 'undefined') ? KRYCI_DPH_REZIMY : [];
  const i = o.findIndex(x => x.toLowerCase() === t);
  return i >= 0 ? SOD_DPH_REZIMY[i] : null;
}
function sodDphSymboly(placeholders, rezimText, mistoText, L) {
  const P = (L && L !== 'cz' && typeof tr === 'function') ? (t => tr(t, L)) : (t => t);
  const k = sodDphRezimKlic(rezimText);
  if (!k || !placeholders) return placeholders;
  placeholders.SOD_DPH_REZIM = P(SOD_DPH_VETY[k]);
  const bydleni = SOD_BYDLENI.indexOf(String(mistoText == null ? '' : mistoText).trim().toLowerCase()) >= 0;
  placeholders.SOD_DPH_PROHLASENI = P(k === 'ceska' && bydleni ? SOD_DPH_PROHLASENI_SNIZENA : SOD_DPH_PROHLASENI_OZNAMENI);
  return placeholders;
}
/* ZÁBRANA: SMLOUVA BEZ ZVOLENÉHO REŽIMU DPH (B189, rozhodnutí J. V.
 * 19. 10. 2026). Zákazník s DIČ jiného státu (EU i mimo EU) nemá výchozí
 * režim — u prací na stavbě rozhoduje místo stavby, ne DIČ. Dokud obchodník
 * režim v krycím listu OCK nevybere, smlouva o dílo realizace nevznikne
 * (fail-closed; sodData hází, UI ukáže tutéž větu dřív). Vlastní znění
 * režimu se počítá jako volba — symboly pak doplní ve Wordu. Vrací větu pro
 * obchodníka, nebo '' (smí se tisknout). */
function sodDphZabrana(zak, varianta) {
  if (typeof kryciPoleHodnota !== 'function') return '';
  if (String(kryciPoleHodnota(zak, varianta, 'sodDphRezim') || '').trim()) return '';
  const dic = String((zak && zak.dic) || '').replace(/\s/g, '').toUpperCase();
  const pre = dic.slice(0, 2) === 'GR' ? 'EL' : dic.slice(0, 2);
  const eu = typeof KRYCI_EU_DIC !== 'undefined' && KRYCI_EU_DIC.indexOf(pre) >= 0;
  return 'Smlouva o dílo nevznikne: není zvolený režim DPH. Zákazník má DIČ ' + (eu ? 'z jiného státu EU' : 'mimo Českou republiku a EU')
    + (dic ? ' (' + dic + ')' : '') + ' a výchozí režim se u něj nevolí — rozhoduje místo stavby. '
    + 'Vyberte ho v Krycím listu zakázky OCK, sekce „Smlouva o dílo (SoD realizace)" → „Režim DPH ve smlouvě".';
}
/* Částka skladného z volného pole firmy (B190, audit kola 28, 18. 10. 2026).
 * Do v18.10.11 se brala první číslice regexem s tečkou jako desetinnou
 * čárkou — „1.500" (tisíce s tečkou) dalo 1,5 → „2,- Kč" a nikdo si toho
 * nevšiml. Přijme se jen celé číslo, nebo s 1–2 desetinnými místy za čárkou
 * či tečkou (mezery, koncové „,-" a „Kč" se pominou); cokoli jiného vrátí 0
 * a symbol zůstane ve Wordu vidět k doplnění. */
function sodSkladneKc(v) {
  const s = String(v == null ? '' : v).replace(/\s/g, '').replace(/(?:,-|\.-|,–|kč)+$/i, '');
  const m = s.match(/^(\d+)(?:[.,](\d{1,2}))?$/);
  return m ? +(m[1] + (m[2] ? '.' + m[2] : '')) : 0;
}
function sodSkladne(placeholders, firma, mena, L) {
  const kc = sodSkladneKc((firma || {}).skladneDenneKc);
  if (!(kc > 0) || !placeholders) return placeholders;
  if (!L || L === 'cz' || !mena || !mena.eur) placeholders.SOD_SKLADNE = Math.round(kc).toLocaleString('cs-CZ') + ',- Kč';
  else placeholders.SOD_SKLADNE = mena.fmt(mena.na(kc));
  return placeholders;
}

/* Bez jazykové šablony smlouva v cizím jazyce NEVZNIKNE (#157). U nabídky
 * se dřív tisklo z české šablony s upozorněním „pevný text zůstal český";
 * smlouva by tak měla český právní text s anglickými hodnotami a cenou
 * v eurech — dokument, který nejde podepsat. Vrací větu pro obchodníka,
 * nebo '' (smí se tisknout). */
const SOD_JAZYK_NAZEV = { en: 'anglická', de: 'německá', fr: 'francouzská' };
/* C7 (K48-N1, J. V. 18. 11. 2026): mutace nestačí, když je z velké části
 * česky (vyrobená z české verze) — `podilCestiny` (sablonaJazykPodil) nad
 * mezí SABLONA_CESTINA_MEZ tisk smlouvy i plné moci zastaví. */
function sodJazykZabrana(typ, L, maMutaci, podilCestiny) {
  if ((typ === 'sod' || typ === 'sodProj' || typ === 'plnaMoc') && L && L !== 'cz' && maMutaci && podilCestiny > 0) {
    let mez = typeof SABLONA_CESTINA_MEZ === 'number' ? SABLONA_CESTINA_MEZ : null;
    if (mez == null) { try { mez = require('./sablony_online.js').SABLONA_CESTINA_MEZ; } catch (e) { mez = 0.2; } }
    if (podilCestiny > mez)
      return 'Smlouva v jazyce ' + String(L).toUpperCase() + ' nevznikne: jazyková šablona je z velké části česky ('
        + Math.round(podilCestiny * 100) + ' % odstavců, povoleno nejvýš ' + Math.round(mez * 100) + ' %) — nejspíš vznikla '
        + 'z české šablony, ne překladem. Administrátor nahraje přeložený soubor v Nastavení → Šablony dokumentů → '
        + String(L).toUpperCase() + ' → „Nahrát přeložený soubor"; do té doby zvolte u tlačítka Jazyk tisku „česky".';
  }
  if ((typ !== 'sod' && typ !== 'sodProj') || !L || L === 'cz' || maMutaci) return '';
  const popis = typ === 'sod' ? 'Šablona smlouvy o dílo — REALIZACE (OCK)' : 'Šablona smlouvy o dílo — PROJEKČNÍ PRÁCE';
  return 'Smlouva o dílo v jazyce ' + String(L).toUpperCase() + ' nevznikne: ' + (SOD_JAZYK_NAZEV[L] || L.toUpperCase())
    + ' šablona smlouvy není zveřejněná a z české šablony by vyšel český právní text s cizojazyčnými hodnotami. '
    + 'Administrátor ji nahraje v Nastavení → Šablony dokumentů → „' + popis + '" → ' + String(L).toUpperCase()
    + '; do té doby zvolte u tlačítka Jazyk tisku „česky".';
}

/* K56-I2 (J. V. 24. 11. 2026): blok zpracovatele smlouvy = přihlášený, kdo
 * smlouvu tiskne; snímek zámku (#665) platí jen pro cenovou nabídku. */
function sodTiskne(d) {
  return (typeof zpracovatelTiskneDoklad === 'function') ? zpracovatelTiskneDoklad(d) : d;
}

/* SoD realizace (OCK) — stejná data jako nabídka OCK, jiné jméno souboru. */
function sodData(zak, varianta, jekly, lang, sablona) {
  const zabranaDph = sodDphZabrana(zak, varianta);   // B189: bez režimu DPH smlouva nevznikne
  if (zabranaDph) throw new Error(zabranaDph);
  const d = nabidkaData(zak, varianta, jekly, lang, undefined, { zive: true });   // Z1: SoD nese živé podmínky a DPH; DT #745: „nabídka ze dne“ = datum nabídky (nabidkaDatum)
  sodTiskne(d);   // K56-I2: smlouvu nese ten, kdo ji tiskne (snímek zámku jen pro nabídku)
  const L = d.jazyk || 'cz';
  /* Objednané příplatky (#447 C6) — cena díla = nabídka + objednané. */
  const objPryc = sodObjednaneSymboly(d, zak, varianta, jekly, L, sablona);
  const nazev = (typeof nazevExportu === 'function' ? nazevExportu : require('./nazvy_souboru.js').nazevExportu)('sod', { cislo: d.placeholders.CISLO_NABIDKY, oblast: 'ock',
    jazyk: L, zakaznik: varianta && varianta.zakaznik });   // #533
  sodObjednatelDoplna(d.placeholders, zak);
  sodVedouciMontaziDoplna(d.placeholders);
  /* Termíny, podpisy a kopie faktur z krycího listu OCK (P9.2, P9.4 —
   * rozhodnutí J. V. 29. 9. 2026), od 1. 10. 2026 i místo plnění, denní
   * pokuta a datum podpisu (Q2–Q4, Q10). Co obchodník nevyplnil, dostane tečky „……" (C3 #584). */
  if (typeof kryciSodSymboly === 'function') kryciSodSymboly(zak, varianta, jekly, d.placeholders);
  /* Režim DPH a skladné (18. 10. 2026) — místo plnění česky z krycího
   * listu (před překladem hodnot). */
  if (typeof kryciPoleHodnota === 'function')
    sodDphSymboly(d.placeholders, kryciPoleHodnota(zak, varianta, 'sodDphRezim'), kryciPoleHodnota(zak, varianta, 'sodMistoPlneni'), L);
  sodSkladne(d.placeholders, (typeof firmaAktualni === 'function') ? firmaAktualni() : null, d.mena, L);
  sodPrelozHodnoty(d.placeholders, L);
  /* VS-E5: předmět díla a rozpis šachet (jen víc šachet); C2 #583: u jedné
   * šachty odstavce šablony v5 se symboly šachet zmizí. */
  const sachtyPryc = sodSachtySymboly(d, zak, varianta, jekly, L, sablona);
  /* Splátky z platebního kalendáře krycího listu (K18-N100). */
  const odstavcePryc = objPryc.concat(sachtyPryc);
  if (typeof kryciSodPlatby === 'function') {
    const pl = kryciSodPlatby(zak, varianta, jekly, sablona, L);
    if (pl.chyba) throw new Error(pl.chyba);
    Object.assign(d.placeholders, pl.symboly);
    odstavcePryc.push(...pl.odstavcePryc);
  }
  /* Pokuta za prodlení zhotovitele = pokuta za prodlení dodávky (Q5). */
  if (typeof kryciPoleHodnota === 'function')
    odstavcePryc.push(...sodPokutaZhotovitele(d.placeholders, sablona, 'PODM_POKUTA_DODAVKA_PROC',
      kryciPoleHodnota(zak, varianta, 'pokutaDodavka')));
  /* C3 #584: nevyplněná místa smlouvy dostanou ve Wordu tečky „……". */
  const nevyplnene = sodNevyplnene(d.placeholders, sablona, odstavcePryc);
  /* #902 PZ1: Popis záměru OCK patří jen nabídce — smlouva o dílo ho nenese */
  const { popisOck: _pz1, ...dSod } = d;
  return Object.assign({}, dSod,
    { nazevSouboru: nazev.replace(/[\\/:*?"<>|]+/g, '-') }, odstavcePryc.length ? { odstavcePryc } : {},
    nevyplnene ? { nevyplnene } : {});
}

/* VÍC ŠACHET VE SMLOUVĚ O DÍLO (VS-E5 #595, návrh oddíl 4 a 5.2). Cena díla
 * je cena nabídky — součet šachet (CENA_BEZ_DPH beze změny, smlouva vzniká
 * z nabidkaData). Nové symboly jen u víc šachet (u jedné šachty se do dat
 * nic nepřidá — zlatá sada):
 *   {{SACHTY_SOD_PREDMET}}  „2 varianty šachet, celkem 3 ks (Výtah A 1 ks,
 *                           Výtah B 2 ks)" — předmět díla vyjmenuje varianty,
 *   {{SACHTY_SOD_ROZPIS}}   řádek na variantu „Výtah B – 2 ks – 2 082 502 Kč"
 *                           (rozpočet R7, ceny před slevou; v eurech po
 *                           položkách nahoru jako nabídka, #155).
 * Šablona SoD bez těch symbolů dostane jen celkovou cenu — předmět se pak
 * doplní ve Wordu (symboly zůstanou vidět jen v šabloně, která je má).
 * Čte výsledek strany OCK (u odeslané nabídky zmrazený), dotisk dá totéž. */
/* C2 #583 (rozhodnutí J. V. 11. 11. 2026, B0.4): šablona SoD realizace v5 má
 * oba symboly ve vlastních odstavcích. U jedné šachty se do dat nic nepřidá
 * a funkce vrátí symboly, které šablona OPRAVDU má (odstavcePryc → odstavce
 * zmizí, smlouva = v4 znak po znaku); bez informace o šabloně (náhled) se nic
 * nemaže. Víc šachet + známá šablona bez {{SACHTY_SOD_PREDMET}} → upozornění
 * (SOD_SACHTY_BEZ_SABLONY, totéž říká pravidlo kontrol vsSablonaSod); tisk
 * projde, předmět a rozpis doplní obchodník ve Wordu. */
const SOD_SACHTY_SYMBOLY = ['SACHTY_SOD_PREDMET', 'SACHTY_SOD_ROZPIS'];
const SOD_SACHTY_BEZ_SABLONY = 'Šablona smlouvy neumí vyjmenovat šachty — předmět díla a rozpis šachet doplňte ve Wordu, '
  + 'nebo ať administrátor nahraje šablonu SoD realizace v5 nebo novější.';
function sodSablonaMa(sablona, k) {
  const sym = sablona && sablona.symboly;
  return !!sym && (typeof sym.has === 'function' ? sym.has(k) : Array.from(sym).indexOf(k) >= 0);
}
/* Umí šablona (symboly) vyjmenovat šachty? null = nevíme. */
function sodSablonaUmiSachty(symboly) {
  if (!symboly) return null;
  return sodSablonaMa({ symboly }, 'SACHTY_SOD_PREDMET');
}
function sodSachtySymboly(d, zak, varianta, jekly, L, sablona) {
  const pryc = SOD_SACHTY_SYMBOLY.filter(k => sodSablonaMa(sablona, k));
  if (typeof vsVystup !== 'function' || !d || !d.placeholders) return pryc;
  let r = null;
  try {
    r = (typeof vysledekStrany === 'function') ? vysledekStrany(zak, varianta, 'ock', jekly)
      : (typeof vypocetZ === 'function' ? vypocetZ(varianta, jekly) : null);
  } catch (e) { r = null; }
  const vo = vsVystup(r);
  if (!vo) return pryc;
  if (sablona && sablona.symboly && !sodSablonaMa(sablona, 'SACHTY_SOD_PREDMET'))
    d.upozorneni = (d.upozorneni || []).concat([SOD_SACHTY_BEZ_SABLONY]);
  const P = t => (L && L !== 'cz' && typeof tr === 'function') ? tr(t, L) : t;
  const kc = (d.mena && typeof d.mena.fmt === 'function') ? d.mena.fmt
    : (n => Math.round(+n || 0).toLocaleString('cs-CZ') + ' Kč');
  const na = (d.mena && typeof d.mena.na === 'function') ? d.mena.na : (n => n);
  const k = vo.variant;
  const druh = k === 1 ? 'varianta šachty' : (k >= 2 && k <= 4 ? 'varianty šachet' : 'variant šachet');
  const ks = ' ' + P('ks');
  /* #648: výchozí název „Šachta N" v jazyce smlouvy (Shaft / Schacht / Gaine N) */
  const NZ = (typeof vsNazevPreloz === 'function') ? vsNazevPreloz : require('./vice_sachet.js').vsNazevPreloz;
  const nazvy = vo.sachty.map(x => NZ(x.nazev, L || 'cz'));
  const seznam = vo.sachty.map((x, i) => nazvy[i] + ' ' + x.ks + ks).join(', ');
  d.placeholders.SACHTY_SOD_PREDMET = k + ' ' + P(druh) + ', ' + P('celkem') + ' ' + vo.celkem + ks + ' (' + seznam + ')';
  /* Ceny šachet ve měně dokumentu. L3 (rozhodnutí J. V. 18. 11. 2026: „šachty
   * počítat jako nabídka"): v eurech rozpočet ceny před slevou do šachet
   * (rozpocetSachet, R7) už v eurech — jako tabulka šachet nabídky
   * (nabidkaVsData); součet řádků = cena před slevou na euro. Dřív se každá
   * šachta převáděla nahoru zvlášť a skoro každá smlouva dostala „Rounding –
   * € 1". V korunách beze změny (cenaRozpis). */
  const predSl = sodCenaPredSlevou(r, varianta, na);
  let castky = vo.sachty.map(x => na(x.cena));
  if (d.mena && d.mena.eur && predSl && isFinite(+predSl.cena) && r && Array.isArray(r.sachty) && r.sachty.length === vo.sachty.length) {
    const vahy = r.sachty.map(s => +(s && s.cenaPredZaokr) || 0);
    const rs = (typeof rozpocetSachet === 'function') ? rozpocetSachet : require('./vice_sachet.js').rozpocetSachet;
    if (vahy.some(v => v > 0)) castky = rs(+predSl.cena, vahy);
  }
  const radky = vo.sachty.map((x, i) => nazvy[i] + (x.mustky ? ', ' + P('vč. můstků') : '')
    + ' – ' + x.ks + ks + ' – ' + kc(castky[i]));
  const vyr = sodRozpisVyrovnani(d, castky, predSl);
  /* L4: znaménko zvlášť jako řádek slevy nabídky („− 292 700,00 Kč", U+2212) */
  if (vyr) radky.push(P(vyr.popis) + ' – ' + (vyr.castka < 0 ? '\u2212 ' + kc(Math.abs(vyr.castka)) : kc(vyr.castka)));
  d.placeholders.SACHTY_SOD_ROZPIS = radky.join('\n');
  return [];
}

/* VYROVNÁVACÍ ŘÁDEK ROZPISU ŠACHET (SL #589, rozhodnutí J. V. 16. 11. 2026:
 * „ano, doplň řádek slevy"). Řádky šachet jsou ceny PŘED slevou (rozpočet R7,
 * v eurech každý řádek nahoru), cena díla dle nabídky je PO slevě a po obchodním
 * zaokrouhlení — součet řádků se jí proto u slevy (a v eurech i bez ní)
 * nerovnal. Rozpis končí řádkem = cena díla dle nabídky ({{SOD_CENA_NABIDKY}},
 * u dotisku podle záznamu tisku jeho částka) − součet řádků šachet; jen při
 * nenulovém rozdílu. Popisek: „Sleva" (uplatněná sleva, řádky dávají přesně
 * cenu před slevou), „Sleva a zaokrouhlení" (sleva + rozdíl i bez ní),
 * „Zaokrouhlení" (bez slevy); velké písmeno jako řádky šachet a heslo
 * slovníku „Sleva". Výpočet ceny se nemění — jen text rozpisu.
 * Vrací { popis, castka } (česky; překlad dělá volající), nebo null. */
function sodRozpisVyrovnani(d, castky, predSl) {
  const c = d && d.ceny;
  if (!c || !Array.isArray(castky) || !castky.length) return null;
  /* L5: záznam tisku jen tam, kde z něj vzala cenu díla i sodObjednaneSymboly
   * — tj. jsou objednané příplatky (rozpis SOD_PRIPLATKY_OBJEDNANE neprázdný). */
  const z = d.sodZaznam;
  const zeZaznamu = !!(z && d.mena && String((d.placeholders || {}).SOD_PRIPLATKY_OBJEDNANE || '').trim()
    && z.mena === (d.mena.eur ? 'EUR' : 'CZK') && z.bezDph !== null && isFinite(+z.bezDph) && isFinite(+z.nabidka));
  const cil = zeZaznamu ? +z.nabidka : +c.bezDph;
  if (!isFinite(cil)) return null;
  const h = n => Math.round(n * 100) / 100;
  const soucet = h(castky.reduce((a, x) => a + (+x || 0), 0));
  const castka = h(cil - soucet);
  if (Math.abs(castka) < 0.005) return null;
  const sleva = !!(predSl && predSl.sleva);
  const pred = predSl ? +predSl.cena : NaN;
  const zaokr = isFinite(pred) ? Math.abs(h(pred - soucet)) >= 0.005 : false;
  const popis = sleva ? (zaokr ? 'Sleva a zaokrouhlení' : 'Sleva') : 'Zaokrouhlení';
  return { popis, castka };
}
/* Cena před slevou ve měně dokumentu a uplatněná sleva — touž cestou jako
 * nabídka (cenaNabidkyOck: zaokrouhlený základ, v eurech převedený nahoru).
 * Počítá se tady, ne v datech nabídky: data SoD zůstávají znak po znaku
 * stejná (zlatá sada VS). null = nevíme (pak popisek jen podle slevy). */
function sodCenaPredSlevou(r, varianta, na) {
  const dv = varianta && varianta.data;
  if (!r || !dv || typeof cenaNabidkyOck !== 'function') return null;
  const zaokr = (typeof zaokrOckZ === 'function') ? zaokrOckZ(dv) : dv.zaokr;
  const cn = cenaNabidkyOck(r, dv.sleva, zaokr);
  if (!cn) return null;
  return { cena: na(cn.zakladZaokr), sleva: cn.slevaPct > 0 };
}

/* OBJEDNANÉ PŘÍPLATKY VE SMLOUVĚ (#447 C6, rozhodnutí J. V. 21. 10. 2026,
 * Q1–Q2; šablona v4: podklady/SOD_V4_OBJEDNANE_PRIPLATKY_21_10.md).
 * Cena díla = cena nabídky po slevě + objednané příplatky v ceně vytištěné
 * v nabídce (sekce II.: bez slevy, v eurech po položkách nahoru); DPH z celku.
 * CENA_BEZ_DPH / DPH_KC / CENA_S_DPH pak nesou celkovou cenu díla, rozpis
 * nesou SOD_CENA_NABIDKY, SOD_PRIPLATKY_OBJEDNANE (řádek na příplatek)
 * a SOD_PRIPLATKY_KC. Bez objednaných příplatků se ceny nemění a odstavce
 * s rozpisem zmizí (vrací se jako odstavcePryc) — ale jen ty, které šablona
 * opravdu má; bez informace o šabloně (náhled) se nic nemaže, jako
 * u sodPokutaZhotovitele. */
const SOD_OBJ_SYMBOLY = ['SOD_CENA_NABIDKY', 'SOD_PRIPLATKY_OBJEDNANE', 'SOD_PRIPLATKY_KC'];
/* K6-K2 (rozhodnutí J. V. 22. 10. 2026): šablona bez rozpisu objednaných
 * (starší než v4) dostane jen celkovou cenu díla — obchodník to má vědět
 * dřív, než smlouvu pošle. Věta jde do stavu pod tlačítkem SoD. */
const SOD_OBJ_BEZ_ROZPISU = 'Šablona nemá rozpis objednaných příplatků — ve smlouvě bude jen celková cena.';
function sodObjednaneSymboly(d, zak, varianta, jekly, L, sablona) {
  const ph = d.placeholders;
  const sym = sablona && sablona.symboly;
  const ma = (k) => !!sym && (typeof sym.has === 'function' ? sym.has(k) : Array.from(sym).indexOf(k) >= 0);
  /* DOTISK PODLE ZÁZNAMU TISKU (K6-K4, rozhodnutí J. V. 22. 10. 2026):
   * po první SoD se záznamem nese každý další tisk objednané příplatky
   * a cenu díla z posledního záznamu tisku SoD — pozdější změna objednaných
   * (jen administrátor, zapsaná v objednaneZmeny) smlouvu nepřepíše. */
  const zaznam = (typeof objSodZaznam === 'function') ? objSodZaznam(varianta) : null;
  const obj = zaznam && typeof objPolozkyKlicu === 'function' ? objPolozkyKlicu(varianta, jekly, zaznam.klice)
    : ((typeof objObjednaneVarianty === 'function') ? objObjednaneVarianty(zak, varianta, jekly) : []);
  if (zaznam) d.sodZaznam = zaznam;
  if (!obj.length || !d.ceny || !d.mena) {
    SOD_OBJ_SYMBOLY.forEach(k => { ph[k] = ''; });
    return SOD_OBJ_SYMBOLY.filter(ma);
  }
  if (sym && !ma('SOD_PRIPLATKY_OBJEDNANE')) d.upozorneni = (d.upozorneni || []).concat([SOD_OBJ_BEZ_ROZPISU]);
  const mena = d.mena, kc = mena.fmt, sazba = d.ceny.dphSazba;
  const P = t => (L !== 'cz' && typeof tr === 'function') ? tr(t, L) : t;
  const castky = obj.map(p => mena.na(p.sMarzi));
  const prip = castky.reduce((a, x) => a + x, 0);
  const zaklad = d.ceny.bezDph;
  /* Cena díla ze záznamu, sedí-li měna (jinak přepočet týchž klíčů). */
  const zeZaznamu = zaznam && zaznam.mena === (mena.eur ? 'EUR' : 'CZK') && isFinite(+zaznam.bezDph) && zaznam.bezDph !== null;
  const zakladD = zeZaznamu ? +zaznam.nabidka : zaklad, pripD = zeZaznamu ? +zaznam.priplatky : prip;
  const celkem = zeZaznamu ? +zaznam.bezDph : zaklad + prip;
  /* DPH stejně jako nabídka: v eurech z převedeného základu nahoru, v korunách cenaSDph. */
  const dph = mena.eur ? Math.ceil(celkem * sazba)
    : ((typeof cenaSDph === 'function') ? cenaSDph(celkem, sazba).dphKc : celkem * sazba);
  ph.SOD_CENA_NABIDKY = kc(zakladD);
  /* Název na jeden řádek (K6-K6): `\n` z vlastního názvu by ve smlouvě
   * vypadal jako další položka. */
  ph.SOD_PRIPLATKY_OBJEDNANE = obj.map((p, i) => P(String(p.nazev).replace(/\s+/g, ' ').trim()) + ' – ' + kc(castky[i])).join('\n');
  ph.SOD_PRIPLATKY_KC = kc(pripD);
  ph.CENA_BEZ_DPH = kc(celkem);
  ph.DPH_KC = kc(dph);
  ph.CENA_S_DPH = kc(celkem + dph);
  return [];
}

/* NEVYPLNĚNÁ MÍSTA SMLOUVY — TEČKY „……" (C3 #584, rozhodnutí J. V.
 * 11. 11. 2026, B0.5; plná moc doplněk J. V. 11. 11.). Do v11.11 zůstal
 * symbol, který data nenesla, ve Wordu jako {{OBJEDNATEL_ICO}} — obchodník
 * ho našel, ale smlouva tak nesměla odejít. Teď dostane každé místo, které
 * šablona má a data nevyplnila (chybí nebo je prázdné), dvě výpustky „……"
 * (žluté podbarvení symbolu v šabloně zůstává). Seznam počítá JEDNA funkce —
 * z něj vznikají tečky v dokumentu (docxgen, volba `nevyplnene`, až po
 * odstranění odstavců a bloků) i výpis v kontrole sodNevyplneno a ve větě
 * po tisku, takže co kontrola vyjmenuje, to má v dokumentu tečky.
 *   – bez informace o šabloně (náhled, testy) vrací null = nic se nemění,
 *   – značky bloků a smyček (…_ZAC / …_KON) se nepočítají,
 *   – symboly z `odstavcePryc` (odstavec zmizí celý) se nepočítají. */
const SOD_TECKY = '\u2026\u2026';
const SOD_ZNACKA_RE = /_(?:ZAC|KON)$/;
function sodNevyplnene(placeholders, sablona, odstavcePryc) {
  const sym = sablona && sablona.symboly;
  if (!sym) return null;
  const ph = placeholders || {};
  const pryc = Array.isArray(odstavcePryc) ? odstavcePryc : [];
  const vse = Array.from(typeof sym.values === 'function' && !Array.isArray(sym) ? sym.values() : sym);
  return vse.filter((k, i) => vse.indexOf(k) === i && !SOD_ZNACKA_RE.test(k) && pryc.indexOf(k) < 0
    && (ph[k] == null || String(ph[k]).trim() === ''));
}
/* Lidský popis nevyplněného místa pro kontrolu před tiskem (C3 #584) — mapa
 * jménem polí krycího listu („zákazník", ne smluvní „objednatel" — tak se pole
 * v aplikaci jmenují a tam je obchodník doplní; overit_zobrazeni.mjs); mapa
 * na jednom místě; test hlídá, že popis mají všechny symboly šablon SoD
 * realizace v4/v5 a SoD projekce v4. Symbol bez popisu se vypíše jménem. */
const SOD_NEVYPLNENE_POPIS = {
  /* zákazník = objednatel (hlavička zakázky, krycí list — zástupci) */
  OBJEDNATEL: 'název zákazníka', OBJEDNATEL_SIDLO: 'sídlo zákazníka', OBJEDNATEL_ICO: 'IČO zákazníka',
  OBJEDNATEL_DIC: 'DIČ zákazníka', OBJEDNATEL_BANKA: 'banka zákazníka', OBJEDNATEL_UCET: 'číslo účtu zákazníka',
  OBJEDNATEL_ZAPIS: 'zápis zákazníka v rejstříku', OBJEDNATEL_ZASTUPCE_SMLUVNI: 'zástupce zákazníka ve věcech smluvních',
  OBJEDNATEL_ZASTUPCE_OBCHODNI: 'zástupce zákazníka ve věcech obchodních',
  OBJEDNATEL_ZASTUPCE_OBCHODNI_KONTAKT: 'kontakt zástupce zákazníka ve věcech obchodních',
  OBJEDNATEL_ZASTUPCE_TECHNICKY: 'zástupce zákazníka ve věcech technických',
  OBJEDNATEL_ZASTUPCE_TECHNICKY_KONTAKT: 'kontakt zástupce zákazníka ve věcech technických',
  OBJEDNATEL_EMAIL_FAKTURY: 'e-mail zákazníka pro faktury', OBJEDNATEL_KONTAKT_OSOBA: 'kontaktní osoba zákazníka',
  OBJEDNATEL_TELEFON: 'telefon zákazníka', OBJEDNATEL_EMAIL: 'e-mail zákazníka',
  OBJEDNATEL_KONTAKT_KOPIE1: 'faktury v kopii na (1)', OBJEDNATEL_KONTAKT_KOPIE2: 'faktury v kopii na (2)',
  OBJEDNATEL_PODPIS_JMENO: 'jméno podepisujícího za zákazníka', OBJEDNATEL_PODPIS_FUNKCE: 'funkce podepisujícího za zákazníka',
  OBJEDNATEL_PODPIS_FIRMA: 'firma zákazníka v podpisové doložce',
  OBJEDNATEL_PODPIS2_JMENO: 'druhý podepisující za zákazníka', OBJEDNATEL_PODPIS2_FUNKCE: 'funkce druhého podepisujícího za zákazníka',
  /* zhotovitel (Nastavení → Firma, zpracovatel nabídky) */
  FIRMA_NAZEV: 'název firmy (Nastavení → Firemní údaje)', FIRMA_SIDLO: 'sídlo firmy (Nastavení → Firemní údaje)', FIRMA_ICO: 'IČO firmy (Nastavení → Firemní údaje)',
  FIRMA_DIC: 'DIČ firmy (Nastavení → Firemní údaje)', FIRMA_BANKA: 'banka firmy (Nastavení → Firemní údaje)', FIRMA_UCET: 'účet firmy (Nastavení → Firemní údaje)',
  FIRMA_ZAPIS: 'zápis firmy v rejstříku (Nastavení → Firemní údaje)', FIRMA_ZASTUPCE_SMLUVNI: 'zástupce firmy ve věcech smluvních (Nastavení → Firemní údaje)',
  FIRMA_ZASTUPCE_SMLUVNI_EMAIL: 'e-mail zástupce firmy (Nastavení → Firemní údaje)', FIRMA_ZASTUPCE_SMLUVNI_JMENO: 'podepisující za firmu (Nastavení → Firemní údaje)',
  FIRMA_ZASTUPCE_TECHNICKY: 'technický zástupce firmy (Nastavení → Firemní údaje)',
  ZPRAC_JMENO: 'zpracovatel nabídky', ZPRAC_FUNKCE: 'funkce zpracovatele', ZPRAC_TEL: 'telefon zpracovatele', ZPRAC_EMAIL: 'e-mail zpracovatele',
  SOD_VEDOUCI_MONTAZI: 'vedoucí montáží (Nastavení → Firemní údaje)', SOD_VEDOUCI_MONTAZI_KONTAKT: 'kontakt vedoucího montáží (Nastavení → Firemní údaje)',
  /* zakázka a cena */
  ADRESA: 'adresa stavby', NAZEV_AKCE: 'název akce', CISLO_NABIDKY: 'číslo nabídky', DATUM: 'datum',
  CENA_BEZ_DPH: 'cena díla', PROJ_CELKEM_BEZ_DPH: 'cena díla',
  SOD_CENA_NABIDKY: 'cena díla dle nabídky', SOD_PRIPLATKY_OBJEDNANE: 'objednané příplatky', SOD_PRIPLATKY_KC: 'příplatky celkem',
  SACHTY_SOD_PREDMET: 'předmět díla – šachty', SACHTY_SOD_ROZPIS: 'rozpis ceny po šachtách',
  /* smlouva realizace (krycí list OCK) */
  SOD_CISLO_SMLOUVY: 'číslo smlouvy', SOD_DATUM_PODPISU: 'datum podpisu smlouvy', SOD_MISTO_PLNENI_DRUH: 'druh stavby (místo plnění)',
  SOD_TERMIN_PODKLADY_VYTAH: 'termín finálních podkladů od dodavatele výtahu', SOD_TERMIN_PRIPRAVENOST: 'termín stavební připravenosti',
  SOD_TERMIN_MONTAZ_OD: 'termín montáže od (převzetí staveniště)', SOD_TERMIN_MONTAZ_DO: 'termín montáže do',
  SOD_TERMIN_OPLASTENI_OD: 'termín opláštění od', SOD_TERMIN_OPLASTENI_DO: 'termín opláštění do',
  SOD_TERMIN_PREDANI_K_MONTAZI: 'termín předání montáži výtahu', SOD_TERMIN_DVERE: 'termín osazení šachetních dveří',
  SOD_TERMIN_DOKONCENI: 'termín konečného předání díla',
  SOD_DPH_REZIM: 'věta o režimu DPH (vlastní znění režimu)', SOD_DPH_PROHLASENI: 'prohlášení o sazbě DPH (vlastní znění režimu)',
  SOD_PLATEBNI_KALENDAR: 'splátky (platební kalendář)', SOD_SKLADNE: 'skladné (Nastavení → Podmínky a texty nabídky)',
  SOD_ZARUKA_MESICU: 'záruční doba (měsíce)', SOD_POKUTA_DENNI: 'denní pokuta',
  SOD_SPLATKA1_PROC: 'splátka 1 (%)', SOD_SPLATKA2_PROC: 'splátka 2 (%)', SOD_SPLATKA3_PROC: 'splátka 3 (%)', SOD_SPLATKA4_PROC: 'splátka 4 (%)',
  PODM_POKUTA_DODAVKA_PROC: 'pokuta za prodlení zhotovitele (vlastní znění bez procenta)',
  PODM_POKUTA_TERMIN_PROC: 'pokuta za prodlení zhotovitele (vlastní znění bez procenta)',
  PODM_POKUTA_SPLATNOST_PROC: 'pokuta za prodlení s placením', PODM_POKUTA_LIMIT_PROC: 'limit smluvních pokut',
  PODM_SPLATNOST_DNI_CISLO: 'splatnost faktur (dny)',
  /* smlouva projekce (krycí list PROJ) */
  SODP_ROZSAH_DILA: 'rozsah díla (žádná nabízená činnost)', SODP_DPZ_OD: 'začátek lhůty DPZ', SODP_PLATEBNI_KALENDAR: 'platby (plán plateb)',
  SODP_SPRAVNI_POPLATKY: 'správní poplatky', SODP_POKUTA_DENNI: 'pokuta za prodlení se součinností (za den)',
};
for (let i = 1; i <= 8; i++) SOD_NEVYPLNENE_POPIS['SODP_PLATBA' + i + '_KC'] = 'platba ' + i;
function sodNevyplnenePopisy(klice) {
  const p = (klice || []).map(k => SOD_NEVYPLNENE_POPIS[k] || k);
  return p.filter((x, i) => p.indexOf(x) === i);
}
/* NEPOVINNÁ MÍSTA SMLOUVY (SL, rozhodnutí J. V. 16. 11. 2026): kontrola před
 * tiskem SoD dělí nevyplněná místa na „Chybí" a „Nepovinné". Nepovinné jsou
 * JEN druhý podepisující za zákazníka a faktury v kopii (1) a (2) — a jen
 * u šablon, které ty symboly mají (seznam sodNevyplnene obsahuje jen symboly
 * šablony). Všechno ostatní, i DIČ, banka, číslo účtu a zástupce ve věcech
 * obchodních s kontaktem, je ve smlouvě povinné → „Chybí". Tečky ve Wordu
 * dostanou obě skupiny stejně; kontrola zůstává jen upozornění. */
const SOD_NEVYPLNENE_NEPOVINNE = ['OBJEDNATEL_PODPIS2_JMENO', 'OBJEDNATEL_PODPIS2_FUNKCE',
  'OBJEDNATEL_KONTAKT_KOPIE1', 'OBJEDNATEL_KONTAKT_KOPIE2'];
function sodNevyplneneRozdel(klice) {
  const k = klice || [];
  return { chybi: k.filter(x => SOD_NEVYPLNENE_NEPOVINNE.indexOf(x) < 0),
           nepovinne: k.filter(x => SOD_NEVYPLNENE_NEPOVINNE.indexOf(x) >= 0) };
}
/* Věta pro stav po tisku a pro kontrolu: „Ve smlouvě zůstala 2 místa
 * k doplnění (tečky „……"). Chybí: …. Nepovinné: …." — vyjmenuje každé místo
 * s tečkami. Prázdný seznam → ''. */
function sodNevyplneneText(klice) {
  const n = (klice || []).length;
  if (!n) return '';
  const mist = n === 1 ? 'místo' : (n >= 2 && n <= 4 ? 'místa' : 'míst');
  const r = sodNevyplneneRozdel(klice);
  return 'Ve smlouvě ' + (n >= 2 && n <= 4 ? 'zůstala ' : 'zůstalo ') + n + ' ' + mist + ' k doplnění (tečky „……").'
    + (r.chybi.length ? ' Chybí: ' + sodNevyplnenePopisy(r.chybi).join(', ') + '.' : '')
    + (r.nepovinne.length ? ' Nepovinné: ' + sodNevyplnenePopisy(r.nepovinne).join(', ') + '.' : '');
}

/* POKUTA ZA PRODLENÍ ZHOTOVITELE (rozhodnutí J. V. 1. 10. 2026 k návrhu SoD,
 * Q5 a Q6). Šablony v2 nesou ve větě o prodlení zhotovitele sazbu z krycího
 * listu — SoD realizace pokutu za prodlení dodávky {{PODM_POKUTA_DODAVKA_PROC}},
 * SoD projekce pokutu za nedodržení termínu {{PODM_POKUTA_TERMIN_PROC}}
 * (v1 tam měly symbol pokuty za prodlení s placením a mají ho dál).
 *   – „0" (bez pokuty): věta zmizí celá — vrátí se symbol pro odstavcePryc,
 *     ale JEN když ho šablona má (bez informace o šabloně se nic nemaže),
 *   – vlastní znění bez čitelného procenta: symbol se z dat vyřadí — ve Wordu
 *     dostane tečky „ve výši …… %" a kontrola ho vyjmenuje (C3 #584; prázdno
 *     by dalo „ve výši  % z ceny"),
 *   – procento: symbol se vyplní jako dosud (PODM_*_PROC z krycího listu).
 * Vrací seznam symbolů, jejichž odstavce do smlouvy nepatří. */
function sodPokutaZhotovitele(placeholders, sablona, symbol, text) {
  const sym = sablona && sablona.symboly;
  const ma = !!sym && (typeof sym.has === 'function' ? sym.has(symbol) : Array.from(sym).indexOf(symbol) >= 0);
  const stav = (typeof kryciPokutaStav === 'function') ? kryciPokutaStav(text) : 'necitelne';
  if (stav === 'nula') return ma ? [symbol] : [];
  if (stav !== 'procento' && placeholders) delete placeholders[symbol];
  return [];
}

/* SoD projekčních prací — stejná data jako nabídka PROJ (hlavička PROJ,
 * číslo OVP), jiné jméno souboru. */
function sodProjData(zak, varianta, lang, sablona) {
  /* Smlouva nese cenu díla: činnosti po slevě, ať se sečtou na cenu, kterou
   * objednatel platí (řádek slevy smlouva nemá). */
  const d = nabidkaProjData(zak, varianta, lang, { slevaZvlast: false, zive: true });   // Z1: živé podmínky a DPH; DT #745: „ze dne“ = datum nabídky
  sodTiskne(d);   // K56-I2: smlouvu nese ten, kdo ji tiskne (snímek zámku jen pro nabídku)
  /* Bloky studie jsou bloky NABÍDKY PROJ v7 (D1) — smlouva má vlastní seznam
   * (sodProjRozsah); cizí jméno by u šablony SoD v4 zastavilo dokument. */
  d.blokyPryc = [];
  const L = d.jazyk || 'cz';
  const nazev = (typeof nazevExportu === 'function' ? nazevExportu : require('./nazvy_souboru.js').nazevExportu)('sod', { cislo: d.placeholders.CISLO_NABIDKY, oblast: 'proj',
    jazyk: L, zakaznik: varianta && varianta.zakaznik });   // #533
  sodObjednatelDoplna(d.placeholders, zak);
  /* Splátky, správní poplatky, druhý podepisující a kopie faktur žijí
   * v krycím listu PROJ (23. 8. 2026) — smlouva si je odtud vyzvedne.
   * Co obchodník nevyplnil, zůstane ve Wordu vidět jako {{…}}. */
  if (typeof kryciProjSodSymboly === 'function') kryciProjSodSymboly(zak, varianta, d.placeholders);
  sodProjPlatby(d, sablona, L);
  sodProjRozsah(d, L, sablona);
  /* Pokuta za prodlení zhotovitele = pokuta za nedodržení termínu (Q6). */
  if (typeof kryciProjPoleHodnota === 'function') {
    const pryc = sodPokutaZhotovitele(d.placeholders, sablona, 'PODM_POKUTA_TERMIN_PROC',
      kryciProjPoleHodnota(zak, varianta, 'pokutaTermin'));
    if (pryc.length) d.odstavcePryc = (d.odstavcePryc || []).concat(pryc);
  }
  /* #916 (revize poradce): symboly jen ve větách nenabízených činností
   * (blokyPryc) zmizí s blokem — kontrola před tiskem je nemá hlásit. */
  const nevyplnene = sodNevyplnene(d.placeholders, sablona, (d.odstavcePryc || []).concat(sodProjSymbolyBloku(d.blokyPryc)));   // C3 #584: tečky
  return Object.assign({}, d,
    { nazevSouboru: nazev.replace(/[\\/:*?"<>|]+/g, '-') }, nevyplnene ? { nevyplnene } : {});
}

/* ROZSAH DÍLA SoD PROJ PODLE NABÍDKY (#380 Q7, rozhodnutí J. V. 17. 10. 2026,
 * varianta B). Šablona v3 měla v příloze č. 1 natvrdo „… na vypracování
 * dokumentace DPZ+DSP včetně zajištění inženýringu …" a v čl. II a III všech
 * sedm činností bez ohledu na nabídku. Šablona v4 má větu přílohy se symbolem
 * {{SODP_ROZSAH_DILA}} a každou činnost v čl. II i III ve značkách
 * {{CIN_<X>_ZAC}}/{{CIN_<X>_KON}}. Činnost, kterou nabídka neoceňuje, jde do
 * `blokyPryc` a zmizí z předmětu díla i z termínů (číslování odrážek dělá Word,
 * zůstane souvislé). Sekce kalkulace podle vět osmi plateb staré šablony
 * (PLAN_SODP_STARE_CINNOST): IČ DOSS i povolení záměru = inženýrská činnost,
 * výběr dodavatele navazuje na ekonomickou zadávací část. Studie, projednání,
 * kolaudaci ani geodetické zaměření šablona v předmětu díla nemá — do výčtu
 * nepatří. Názvy jsou plné jako v čl. II. Bez nabízené činnosti symbol zůstane
 * ve Wordu vidět k doplnění. Šablona v3 (bez značek a symbolu) se nemění. */
const SODP_CINNOSTI = [
  /* Název zaměření má vlastní překlad: slovník porovnává hesla bez ohledu
   * na velikost písmen a „ZAMĚŘENÍ a zpracování výstupů" (nadpis nabídky
   * PROJ, „SURVEY and processing of outputs") by ve smlouvě dal nadpisový
   * tvar. Ostatní názvy jsou ve slovníku (preklad.js, #380, 18. 10. 2026). */
  { blok: 'CIN_ZAMERENI', sekce: 'zamereni', nazev: 'Zaměření a zpracování výstupů',
    preklad: { en: 'Survey and processing of outputs', de: 'Aufmaß und Ausarbeitung der Ergebnisse', fr: 'Relevé et traitement des résultats' } },
  /* #916 SOD1 (šablona SoD PROJ v6, J. V. 16. 12. 2026): studie, projednání,
   * kolaudace a geodet mají bloky jen v čl. III šablony v6. Činnost s `v6`
   * se počítá JEN u šablony, která její blok má (sodProjMaBlok) — šablona v5
   * a starší (a náhled bez šablony) dostane přesně to co dřív. */
  { blok: 'CIN_STUDIE', sekce: 'studie', nazev: 'Studie proveditelnosti', v6: true,
    preklad: { en: 'Feasibility study', de: 'Machbarkeitsstudie', fr: 'Étude de faisabilité' } },
  { blok: 'CIN_PROJEDNANI', sekce: 'projednani', nazev: 'Projednání s odborem památkové péče HMP', v6: true },
  { blok: 'CIN_DPZ', sekce: 'dpz', nazev: 'Dokumentace pro povolení záměru' },
  { blok: 'CIN_IC_DOSS', sekce: 'ic', nazev: 'Inženýrská činnost DOSS' },
  { blok: 'CIN_POVOLENI', sekce: 'ic', nazev: 'Podání žádosti na příslušný stavební úřad a vyřízení povolení záměru' },
  { blok: 'CIN_DPS', sekce: 'dps', nazev: 'Dokumentace pro provedení stavby' },
  { blok: 'CIN_EZC', sekce: 'ezc', nazev: 'Ekonomická zadávací část' },
  { blok: 'CIN_VYBER', sekce: 'ezc', nazev: 'Výběr dodavatele pro realizaci záměru' },
  { blok: 'CIN_KOLAUDACE', sekce: 'kolaudace', nazev: 'Zajištění kolaudačního řízení', v6: true,
    preklad: { en: 'Arranging the final building approval procedure', de: 'Durchführung des Bauabnahmeverfahrens', fr: 'Organisation de la procédure de réception administrative des travaux' } },
  { blok: 'CIN_GEODET', sekce: 'geodet', nazev: 'Geodetické zaměření', v6: true,
    preklad: { en: 'Geodetic survey', de: 'Geodätische Vermessung', fr: 'Relevé géodésique' } },
];
/* Má šablona blok činnosti? Bez informace o šabloně (náhled) = ne. */
function sodProjMaBlok(sablona, blok, pripona) {
  const sym = sablona && sablona.symboly, k = blok + (pripona == null ? '_ZAC' : pripona);
  return !!sym && (typeof sym.has === 'function' ? sym.has(k) : Array.from(sym).indexOf(k) >= 0);
}
/* Symboly, které šablona v6 má jen ve větě činnosti (blok pryč = věta pryč). */
const SODP_SYMBOLY_BLOKU = { CIN_DPZ: ['SODP_DPZ_OD'] };
function sodProjSymbolyBloku(blokyPryc) { return (blokyPryc || []).reduce((a, b) => a.concat(SODP_SYMBOLY_BLOKU[b] || []), []); }
function sodProjCinnosti(sablona) { return SODP_CINNOSTI.filter(c => !c.v6 || sodProjMaBlok(sablona, c.blok)); }
/* POČÁTEK LHŮTY DPZ (#916 SOD1, šablona v6 čl. III: „Dokumentace pro povolení
 * záměru – do 12 týdnů od {{SODP_DPZ_OD}}."). S projednáním na OPP od
 * závazného stanoviska, jinak od výstupů ze zaměření, bez zaměření od předání
 * podkladů (návrh šablony v6 schválený J. V. 16. 12. 2026). */
const SODP_DPZ_OD_TEXT = {
  projednani: { cz: 'obdržení závazného stanoviska Odboru památkové péče HMP', en: 'receipt of the binding opinion of the Prague heritage preservation department',
    de: 'Erhalt der verbindlichen Stellungnahme des Denkmalschutzamtes der Hauptstadt Prag', fr: 'la réception de l’avis contraignant du service du patrimoine de la Ville de Prague' },
  zamereni: { cz: 'dokončení výstupů ze zaměření', en: 'completion of the survey outputs', de: 'Fertigstellung der Ergebnisse der Bestandsaufnahme', fr: 'l’achèvement des livrables du relevé' },
  podklady: { cz: 'předání podkladů objednatelem', en: 'handover of the documents by the Client', de: 'Übergabe der Unterlagen durch den Auftraggeber', fr: 'la remise des documents par le Client' },
};
function sodProjDpzOd(nab, L) {
  const k = nab.indexOf('projednani') >= 0 ? 'projednani' : (nab.indexOf('zamereni') >= 0 ? 'zamereni' : 'podklady');
  return SODP_DPZ_OD_TEXT[k][L] || SODP_DPZ_OD_TEXT[k].cz;
}
/* Výčet činností do věty přílohy: „zaměření a zpracování výstupů, …
 * a výběr dodavatele pro realizaci záměru". Kdyby J. V. chtěl zkratky
 * (DPZ, IČ, DPS, EZČ), mění se jen tahle funkce. */
function sodProjRozsahText(nazvy, L) {
  const P = t => (L && L !== 'cz' && typeof tr === 'function') ? tr(t, L) : t;
  const n = nazvy.map(t => { const c = SODP_CINNOSTI.find(x => x.nazev === t);
    return (c && c.preklad && L && c.preklad[L]) ? c.preklad[L] : P(t); }).map((t, i) => (L === 'de' ? t : t.charAt(0).toLowerCase() + t.slice(1)));
  const a = { en: ' and ', de: ' und ', fr: ' et ' }[L] || ' a ';
  return n.length < 2 ? (n[0] || '') : n.slice(0, -1).join(', ') + a + n[n.length - 1];
}
function sodProjRozsah(d, L, sablona) {
  const nab = (d && d.nabizeneSekce) || [];
  const cin = sodProjCinnosti(sablona);
  const ano = cin.filter(c => nab.indexOf(c.sekce) >= 0);
  const pryc = cin.filter(c => ano.indexOf(c) < 0).map(c => c.blok);
  if (ano.length) d.placeholders.SODP_ROZSAH_DILA = sodProjRozsahText(ano.map(c => c.nazev), L);
  if (nab.indexOf('dpz') >= 0 && sodProjMaBlok(sablona, 'SODP_DPZ_OD', '')) d.placeholders.SODP_DPZ_OD = sodProjDpzOd(nab, L);   // jen šablona v6 (v5 a náhled beze změny)
  if (pryc.length) d.blokyPryc = (d.blokyPryc || []).concat(pryc);
}

/* PLATBY SMLOUVY Z PLÁNU PLATEB (etapa B, P9.3 — rozhodnutí J. V. 29. 9. 2026).
 * Dopočet: procento × cena činnosti po slevě, splátky se stejným milníkem
 * sečtené, ruční částka z krycího listu platí. Nová šablona má seznam plateb
 * jedním symbolem {{SODP_PLATEBNI_KALENDAR}} (odstavec za platbu); stará
 * s osmi pevnými platbami dostane SODP_PLATBAn_KC u plateb se stejným
 * milníkem — a když plán obsahuje platbu, kterou stará šablona vyjádřit
 * neumí, smlouva nevznikne (nesouhlasila by s nabídkou ani s cenou díla).
 * Odeslaná nabídka z doby před plánem (`stary`) nese ruční splátky jako dřív
 * (SODP_PLATBAn_KC z krycího listu) a nová šablona z nich dostane seznam
 * plateb větou s milníky osmi pevných plateb staré šablony (revize etapy B,
 * 30. 9. 2026). Prázdný seznam symbol neplní — zůstane ve Wordu vidět.
 *
 * K18-N101 (ostrá v30.9.1, P18 bez zaměření; 1. 10. 2026): součet plateb se
 * se šablonou v ruce kontroluje proti ceně díla vždy (plán i ruční splátky
 * odeslané nabídky) a věta staré šablony o platbě, kterou zakázka nemá,
 * zmizí celá (`odstavcePryc` → docxgen). Ruční splátka k nenabízené
 * činnosti smlouvu zastaví s vysvětlením. */
function sodProjPlatby(d, sablona, lang) {
  const L = lang || 'cz';
  const P = (L !== 'cz' && typeof tr === 'function') ? (t => tr(t, L)) : null;   // #157: věty plateb v jazyce smlouvy
  const pl = d && d.platbyProj;
  if (!pl || typeof planSodKalendar !== 'function') return;
  const sym = sablona && sablona.symboly;
  const ma = (k) => !!sym && (typeof sym.has === 'function' ? sym.has(k) : Array.from(sym).indexOf(k) >= 0);
  /* STARÁ ŠABLONA = osm pevných vět s milníky, bez seznamu plateb. Bez
   * informace o šabloně (online náhled, testy) se nic neodmítá ani nemaže. */
  const stara = !!sym && !ma('SODP_PLATEBNI_KALENDAR')
    && PLAN_SODP_STARE.some((m, i) => ma('SODP_PLATBA' + (i + 1) + '_KC'));
  const kcFmt = (n) => (+n || 0).toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Kč';
  const nabizi = (m) => { const k = PLAN_SODP_STARE_CINNOST[m]; return !k || +((pl.ceny || {})[k]) > 0; };
  const odstavcePryc = [];
  if (pl.stary) {
    const radky = PLAN_SODP_STARE.map((m, i) => {
      const kc = d.placeholders['SODP_PLATBA' + (i + 1) + '_KC'];
      return kc ? { castka: kc, text: planMilnikText({ m }, PLAN_PROJ_VYCHOZI), m, i } : null;
    }).filter(Boolean);
    if (radky.length) d.placeholders.SODP_PLATEBNI_KALENDAR = planSodKalendar({ platby: radky }, x => String(x), P);
    if (sym) {
      /* K18-N101: ruční splátka u činnosti, kterou nabídka nemá, by ve
       * smlouvě nesla větu o cizí práci („… při předání 2D výstupů ze
       * zaměření" u projekce bez zaměření). */
      const cizi = radky.filter(r => !nabizi(r.m));
      if (cizi.length)
        throw new Error('Smlouva o dílo PROJ nevznikne: ruční splátka ' + cizi.map(r => (r.i + 1) + ' (' + r.castka + ', „' + r.text + '")').join(', ')
          + ' patří k činnosti, kterou nabídka nemá. Opravte splátky v krycím listu PROJ (Smlouva o dílo — splátky).');
      /* Součet ručních splátek = cena díla (K18-N101; v korunách — ruční
       * částky jsou v Kč, cizojazyčný dokument se nekontroluje). */
      if (radky.length && !pl.eur) {
        const necitelne = radky.filter(r => planCastkaZTextu(r.castka) === null);
        const soucet = radky.reduce((a, r) => a + (planCastkaZTextu(r.castka) || 0), 0);
        const cena = Object.keys(pl.ceny || {}).reduce((a, k) => a + (+pl.ceny[k] || 0), 0);
        if (necitelne.length || Math.round(soucet * 100) !== Math.round(cena * 100))
          throw new Error('Smlouva o dílo PROJ nevznikne: '
            + (necitelne.length ? 'ruční splátku ' + necitelne.map(r => '„' + r.castka + '"').join(', ') + ' nejde přečíst jako částku v Kč'
              : 'součet ručních splátek (' + kcFmt(soucet) + ') nesouhlasí s cenou díla (' + kcFmt(cena) + ')')
            + '. Opravte splátky v krycím listu PROJ (Smlouva o dílo — splátky).');
      }
      /* Věta nenabízené činnosti ze staré šablony zmizí. */
      if (stara) PLAN_SODP_STARE.forEach((m, i) => {
        if (!nabizi(m) && !d.placeholders['SODP_PLATBA' + (i + 1) + '_KC']) odstavcePryc.push('SODP_PLATBA' + (i + 1) + '_KC');
      });
    }
    if (odstavcePryc.length) d.odstavcePryc = odstavcePryc;
    return;
  }
  const fmt = (pl.mena && pl.mena.fmt) || null;
  const kalendar = planSodKalendar(pl.dopocet, fmt, P);
  if (kalendar) d.placeholders.SODP_PLATEBNI_KALENDAR = kalendar;
  const stare = planSodStareSymboly(pl.dopocet, fmt);
  Object.assign(d.placeholders, stare.symboly);
  if (!sym) return;
  /* Součet plateb = cena díla i bez kontroly před dokumentem (K18-N101).
   * Zábrana planPlatebSoucet totéž ukáže předem a zastaví tlačítko; tady je
   * pojistka builderu, ať smlouva s jiným součtem nevznikne žádnou cestou. */
  if (pl.dopocet && !pl.dopocet.sedi) {
    const f = fmt || kcFmt;
    throw new Error('Smlouva o dílo PROJ nevznikne: součet plateb (' + f(pl.dopocet.soucet) + ') nesouhlasí s cenou díla ('
      + f(pl.dopocet.cena) + '). Upravte ruční částky v krycím listu PROJ (Plán plateb) nebo vraťte dopočet (↺).');
  }
  if (stara && stare.navic.length)
    throw new Error('Šablona smlouvy o dílo PROJ má jen osm pevných plateb ({{SODP_PLATBA1_KC}} … {{SODP_PLATBA8_KC}}) '
      + 'a plán plateb má platby, které v ní nejsou (' + stare.navic.map(x => x.text || x.klic).join('; ') + '). '
      + 'Smlouva by nesouhlasila s nabídkou ani s cenou díla. Nahrajte šablonu SoD PROJ se seznamem plateb '
      + '{{SODP_PLATEBNI_KALENDAR}} (Nastavení → Šablony dokumentů), nebo upravte plán plateb v krycím listu PROJ.');
  /* Pevná věta staré šablony, ke které plán platbu nemá (nenabízená činnost,
   * předvolba bez té platby), zmizí celá — v dokumentu by zůstala věta
   * o práci, která se neplatí, s {{…}} místo částky (K18-N101). */
  if (stara) {
    PLAN_SODP_STARE.forEach((m, i) => { const k = 'SODP_PLATBA' + (i + 1) + '_KC'; if (!(k in stare.symboly)) odstavcePryc.push(k); });
    if (odstavcePryc.length) d.odstavcePryc = odstavcePryc;
  }
}

/* Plná moc — vyřizuje se pro OBJEKT (povolení, jednání s úřady), ne pro
 * konkrétní kalkulaci. Adresa stavby jde z hlavičky PROJ; když ji projekce
 * nemá, spadne na adresu z hlavičky OCK — objekt je jeden. */
function plnaMocData(zak, varianta, sablona) {
  /* #674 a: jako nabidkaData / sodData (přes nabídku) — jen z pohledu zákazníka;
   * se surovou zakázkou by krycí list PROJ vrátil cizí ruční hodnoty (zmocnitel). */
  if (typeof vzTiskHlidej === 'function') vzTiskHlidej(zak);
  const h = (typeof projHlavicka === 'function' ? projHlavicka(zak) : (zak.projHlavicka || {})) || {};
  const placeholders = Object.assign({},
    typeof firmaPlaceholders === 'function'
      ? firmaPlaceholders(typeof firmaAktualni === 'function' ? firmaAktualni() : null)
      : {});
  placeholders.ADRESA = h.adresa || zak.adresa || '';
  placeholders.NAZEV_AKCE = h.nazevAkce || zak.nazevAkce || '';
  /* Datum nese VARIANTA, ne zakázka (nález D2). */
  const datumDok = (typeof variantaDatum === 'function') ? variantaDatum(zak, varianta) : zak.datum;
  placeholders.DATUM = (typeof datumCz === 'function') ? datumCz(datumDok) : (datumDok || '');
  /* Údaje zmocnitele (jméno, datum narození, bytem) a jednající osoba
   * zhotovitele se od 23. 8. 2026 berou z krycího listu PROJ — do té doby
   * je musel obchodník dopisovat ve Wordu do žlutě podbarvených míst. */
  if (typeof kryciProjSodSymboly === 'function') kryciProjSodSymboly(zak, varianta, placeholders);
  /* Nevyplněné údaje zmocnitele — tečky „……" jako ve smlouvách (doplněk
   * J. V. 11. 11. 2026), bez kontroly před tiskem. */
  const nevyplnene = sodNevyplnene(placeholders, sablona, null);
  return { placeholders, jazyk: 'cz', obrazky: {}, ...(nevyplnene ? { nevyplnene } : {}),
    nazevSouboru: (typeof nazevExportu === 'function' ? nazevExportu : require('./nazvy_souboru.js').nazevExportu)('plna-moc', { cislo: plnaMocCislo(zak, varianta) }) };   // #533
}
/* Číslo do názvu souboru plné moci (VZF1-I1, VZ-F2): totéž číslo jako smlouva
 * o dílo PROJ, se kterou plná moc odchází (projCisloNabidky + přípona varianty,
 * nabidkaProjData). Do VZ-F2 bralo `projHlavicka.cislo || zak.cislo` — hlavička
 * PROJ s nedopsanou předlohou „2026 - OPR - CN - " dala soubor
 * PLNA-MOC_2026-OPR-CN-PROJ-CZ bez čísla zakázky. */
function plnaMocCislo(zak, varianta) {
  let c = typeof projCisloNabidky === 'function' ? projCisloNabidky(zak)
    : String((zak && zak.cislo) || ((zak && zak.projHlavicka) || {}).cislo || '');
  if (typeof cisloSVariantou === 'function') c = cisloSVariantou(zak, varianta, c);
  return String(c || '').replace(/\s+/g, '');
}

/* registrace do jednotného registru dokumentů (dokumenty.js) */
if (typeof dokumentRegistruj === 'function') {
  dokumentRegistruj('sod', {
    nazev: 'Smlouva o dílo — realizace (OCK)', sablona: 'Sablona_SOD_REALIZACE.docx',
    /* Symboly šablony: v1 (čtyři pevné splátky) × v2 se seznamem plateb (K18-N100). */
    sablonaSymboly: true,
    builder: (zak, varianta, jekly, lang, sablona) => sodData(zak, varianta, jekly, lang, sablona),
  });
  dokumentRegistruj('sodProj', {
    nazev: 'Smlouva o dílo — projekční práce', sablona: 'Sablona_SOD_PROJEKCE.docx',
    /* Symboly šablony: stará (8 pevných plateb) × nová se seznamem plateb. */
    sablonaSymboly: true,
    builder: (zak, varianta, jekly, lang, sablona) => sodProjData(zak, varianta, lang, sablona),
  });
  dokumentRegistruj('plnaMoc', {
    nazev: 'Plná moc', sablona: 'Sablona_PLNA_MOC.docx',
    sablonaSymboly: true,   // C3 #584 (doplněk J. V. 11. 11.): tečky místo nevyplněných {{PM_…}}
    builder: (zak, varianta, jekly, lang, sablona) => plnaMocData(zak, varianta, sablona),
  });
}

if (typeof module !== 'undefined')
  module.exports = { SOD_OBJ_BEZ_ROZPISU, sodData, sodProjData, sodProjRozsahText, SODP_CINNOSTI, sodProjCinnosti, sodProjDpzOd, plnaMocData, plnaMocCislo, sodObjednatelDoplna, sodVedouciMontaziDoplna, sodPokutaZhotovitele,
    sodJazykZabrana, sodPrelozHodnoty, sodSachtySymboly, sodRozpisVyrovnani, sodCenaPredSlevou, SOD_SACHTY_SYMBOLY, SOD_SACHTY_BEZ_SABLONY, sodSablonaUmiSachty,
    SOD_TECKY, sodNevyplnene, SOD_NEVYPLNENE_POPIS, sodNevyplnenePopisy, sodNevyplneneText, SOD_NEVYPLNENE_NEPOVINNE, sodNevyplneneRozdel, sodDphSymboly, sodDphZabrana, sodSkladne, SOD_OBJ_SYMBOLY, sodObjednaneSymboly, SOD_DPH_VETY, SOD_DPH_PROHLASENI_SNIZENA, SOD_DPH_PROHLASENI_OZNAMENI };
