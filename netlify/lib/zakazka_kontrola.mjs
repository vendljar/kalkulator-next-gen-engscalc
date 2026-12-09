/* ============================================================
 * JEDNA KONTROLNÍ FUNKCE ZAKÁZKY PRO ULOŽENÍ I OBNOVU (P4 / B72, 25. 9. 2026)
 *
 * PROČ. Hloubkový test 24. 9. 2026 (nález B72): obnova ze zálohy měla vlastní,
 * menší sadu pojistek než běžné uložení přes /api/zakazky. Uložení hlídalo
 * rozhodnutí o slevě (B2), minimální marži (B71), číslo odeslané nabídky
 * (B56, B61), razítka zámku (B62), ověření zmrazeného výsledku (B59)
 * a značky ukázkového ceníku; obnova jen tvar id, typy polí a zámky.
 * Pokusem tak obnovou prošla sleva 60 % „schválená" vymyšleným jménem
 * a záloha ve starším tvaru (se značkou ukázkového ceníku v zamčené
 * variantě) hlásila „změnila by se data uzamčené nabídky", protože uložení
 * značky na obou stranách porovnání čistí a obnova ne (nález A3 z 25. 9.).
 * Dvě kopie pojistek se rozešly a rozcházely by se dál s každou další.
 *
 * Proto stojí pojistky NA JEDNOM MÍSTĚ a volají je obě cesty:
 *   functions/zakazky.mjs  (POST /api/zakazky)   … rezim 'ulozeni'
 *   functions/obnova.mjs   (POST /api/obnova)    … rezim 'obnova'
 *
 * ROZDÍLY MEZI REŽIMY (a proč):
 *   – v obnově je zakázka DOKLAD ze zálohy: razítka (kdo odeslal, kdo odemkl,
 *     autor, kdo schválil slevu) se nepřepisují osobou, která obnovu spouští;
 *     rozhodnutí o slevě se posoudí nad kopií a zapíše se, jak leží v záloze;
 *   – číslo odeslané nabídky, které nesedí s údaji zakázky, obnova
 *     nepřepisuje (uložení ho administrátorovi srovná) — zakázka se přeskočí
 *     s důvodem;
 *   – pojistka B61 (nový zámek musí nést číslo z papíru) platí jen pro
 *     uložení: zámek pořízený před #320 je v záloze historie, ne nový zámek;
 *   – hlášky: uložení mluví k obchodníkovi („Neuloženo: … Pokračujte klonem
 *     varianty."), obnova vrací důvod přeskočení do přehledu.
 * Všechno ostatní je společné: typy polí, očista značek, odemčení jen
 * administrátor, zámky a data odeslané nabídky (N43: obě strany po téže
 * migraci), razítka existujícího zámku z uložené verze, sleva a marže,
 * ověření výsledku zámku.
 *
 * Kontext `ctx`: { ULO, SCHV, JEKLY, slevyNast, verzeServeru, rezim }.
 * Vrací { ok:true, zak, sporne } nebo { ok:false, status, chyba }.
 * ============================================================ */

export const ZAKAZKA_MAX_B = 4 * 1024 * 1024;
/* OP30 #853 (revize R1): „kde“ záznamu protokolu o opravě v lhůtě 30 min. */
export const OP30_PROTOKOL_KDE = 'Oprava v lhůtě 30 min';

/* HLÁŠKA PŘI PŘEKROČENÍ STROPU (K4-N18, dávka O9 21. 10. 2026). Od K3-N2 nese
 * každá zamčená varianta snímek podmínek (a od A1 celý výsledek) — zakázka
 * s mnoha odeslanými variantami může narazit na strop i bez příloh, a pak
 * rada „Zmenšete přílohy" nepomůže. Hláška proto řekne, z čeho se velikost
 * skládá (přílohy a obrázky / zmrazené údaje zamčených variant / ostatní)
 * a poradí podle největší části. Čistá funkce, `zak` = příchozí zakázka. */
export function zakazkaVelikostHlaska(zak, bajtu) {
  const kB = (n) => Math.round(n / 1024) + ' kB';
  const delka = (x) => { try { return x === undefined ? 0 : JSON.stringify(x).length; } catch (e) { return 0; } };
  let obrazky = 0;
  const projdi = (x, hloubka) => {
    if (hloubka > 40 || x == null) return;
    if (typeof x === 'string') { if (x.length > 256 && /^data:/.test(x)) obrazky += x.length; return; }
    if (typeof x !== 'object') return;
    for (const k of Object.keys(x)) projdi(x[k], hloubka + 1);
  };
  const z = (zak && typeof zak === 'object') ? zak : {};
  projdi(z.prilohy, 0); projdi(z.uvodniFoto, 0); projdi(z.uvodniFotoProj, 0);
  const prilohy = Math.max(obrazky, delka(z.prilohy));
  let zmrazene = 0, zamcenych = 0;
  for (const v of (Array.isArray(z.varianty) ? z.varianty : [])) {
    if (!v || !v.zamek) continue;
    zamcenych++;
    const d = v.data || {};
    zmrazene += delka(v.zamek) + delka(d.kryci && d.kryci.zmrazenoPodminky) + delka(d.kryciProj && d.kryciProj.zmrazenoPodminky);
  }
  const celkem = Math.max(+bajtu || 0, delka(z));
  const ostatni = Math.max(0, celkem - prilohy - zmrazene);
  const rada = prilohy >= zmrazene && prilohy >= ostatni ? 'Zmenšete nebo odeberte přílohy a fotky.'
    : zmrazene >= ostatni ? 'Většinu tvoří odeslané (zamčené) varianty, které se zmenšit nedají — další nabídku '
      + 'založte jako novou zakázku.'
    : 'Smažte nepotřebné varianty nebo založte novou zakázku.';
  return 'Zakázka je příliš velká (' + kB(celkem) + ', strop ' + kB(ZAKAZKA_MAX_B) + '): přílohy a fotky ' + kB(prilohy)
    + ', zmrazené údaje ' + zamcenych + ' odeslaných variant ' + kB(zmrazene) + ', ostatní ' + kB(ostatni) + '. ' + rada;
}
import { pdVazbaDrz, PD_VAZBA_ROLE_SPRAVCE } from './pd_vazba.mjs';
import { pdOrgVitezDrz, pdOrgDealuDrz } from './pd_org_vitez.mjs';
import { pdDealNazevDrz } from './pd_overeni.mjs';
import { pdOdeslaniDrz } from './pd_odeslani.mjs';
import { pdZakaznikDrz } from './pd_zakaznik.mjs';   // #849
import { pdNeprenesDrz, pdNeprenesPriUlozeni } from './pd_neprenes.mjs';
import { razitkoKdo } from './sdilene.mjs';

export const CISLO_MAX = 60;
/* NN B239 (22. 11. 2026): strop počtu variant zakázky a délky názvu varianty.
 * Dřív neomezeno (PoC AZ-5: 401 variant, název 300 000 znaků). Skutečné
 * zakázky mají jednotky variant; 50 je pojistka proti zahlcení, ne provozní mez. */
export const ZAKAZKA_VARIANT_MAX = 50;
export const VARIANTA_NAZEV_MAX = 300;

/* Značky ukázkového a prázdného ceníku se do databáze neukládají (P2, nálezy
 * N2/N3, 21. 9. 2026). Čistí se OBĚ strany porovnání zamčených variant —
 * příchozí zakázka i kopie uložené verze (zapisuje se jen příchozí). */
export function ocistiZnacky(z) {
  if (!z || typeof globalThis.ukazkoveOcisti !== 'function') return;
  for (const v of (z.varianty || [])) {
    const d = (v && v.data) || null;
    if (!d) continue;
    globalThis.ukazkoveOcisti(d.cenik);
    if (d.proj) globalThis.ukazkoveOcisti(d.proj.cenik);
  }
}

/* PROTOTYPOVÉ KLÍČE (SEC-I3, #514, audit S1 23. 10. 2026). JSON.parse z těla
 * udělá z `"__proto__"` vlastní vlastnost a ta se uložila; `Object.prototype`
 * zůstal čistý, ale klient, který by takový objekt slil přes `Object.assign`,
 * by si prototyp přepsal. `__proto__` se proto zahazuje vždy, `constructor`
 * a `prototype` jen s objektem v hodnotě (vektor `constructor.prototype`) —
 * text pod takovým klíčem (třeba název položky) zůstane. Do hloubky, na místě. */
export function zakazkaBezPrototypovychKlicu(x, hloubka = 0) {
  if (!x || typeof x !== 'object' || hloubka > 64) return x;
  for (const k of Object.keys(x)) {
    const v = x[k];
    if (k === '__proto__' || ((k === 'constructor' || k === 'prototype') && v !== null && typeof v === 'object')) {
      delete x[k]; continue;
    }
    if (v && typeof v === 'object') zakazkaBezPrototypovychKlicu(v, hloubka + 1);
  }
  return x;
}

/* PŘIJETÍ ZAKÁZKY: migrace (importZakazka), jméno souboru, délka čísla, tvar
 * a jedinečnost identifikátorů (B1, B26, B29, B45, B82). importZakazka na
 * nesmyslném vstupu vyhodí výjimku — bez obalu by z ní byla holá 502. */
/* ZK2 #877 (revize koordinace Z2, 7. 12. 2026): zapamatovaná odpověď na dialog
 * „Uložit i do karty zákazníka“ (src/ui/zakaznici_ui.js) se ukládá se zakázkou.
 * Server drží jen tvar { otisk: text ≤ 4 kB, odpoved: 'ano' | 'ne' }; cokoli
 * jiného zahodí (zakázka se uloží bez pole, klient se příště zeptá znovu). */
export const ZAK_KARTA_OTISK_MAX_B = 4096;
export function zakaznikKartaOdpovedOciste(zak) {
  if (!zak || typeof zak !== 'object' || !Object.prototype.hasOwnProperty.call(zak, 'zakaznikKartaOdpoved')) return;
  const o = zak.zakaznikKartaOdpoved;
  if (o && typeof o === 'object' && !Array.isArray(o) && typeof o.otisk === 'string' && o.otisk
      && Buffer.byteLength(o.otisk, 'utf8') <= ZAK_KARTA_OTISK_MAX_B && (o.odpoved === 'ano' || o.odpoved === 'ne'))
    zak.zakaznikKartaOdpoved = { otisk: o.otisk, odpoved: o.odpoved };
  else delete zak.zakaznikKartaOdpoved;
}

export function zakazkaPrijmi(telo, ULO) {
  /* Číslo nabídky a název/id varianty jen jako jednoduchá hodnota (K8-S1,
   * #514, audit K8 24. 10. 2026) — zbytek třídy K7-S4/K7-S11: `{"toString":1}`
   * shodil převod na text v uloCisloVyplneno, uloIdBezpecne a typové kontrole
   * na HTTP 500, pole v `cislo` prošlo jako text. Kontrola stojí před
   * importem, protože ten už s hodnotami pracuje. */
  const slozene = (x) => x !== null && typeof x === 'object';
  if (telo && typeof telo === 'object') {
    if (slozene(telo.cislo)) return { ok: false, status: 400, chyba: 'Číslo nabídky musí být text.' };
    if (Array.isArray(telo.varianty) && telo.varianty.some(v => v && typeof v === 'object' && (slozene(v.nazev) || slozene(v.id))))
      return { ok: false, status: 400, chyba: 'Název a označení varianty musí být text.' };
    if (Array.isArray(telo.varianty) && telo.varianty.length > ZAKAZKA_VARIANT_MAX)
      return { ok: false, status: 400, chyba: 'Zakázka má příliš mnoho variant (nejvýš ' + ZAKAZKA_VARIANT_MAX + ').' };
    if (Array.isArray(telo.varianty) && telo.varianty.some(v => v && typeof v === 'object' && String(v.nazev == null ? '' : v.nazev).length > VARIANTA_NAZEV_MAX))
      return { ok: false, status: 400, chyba: 'Název varianty je příliš dlouhý (nejvýš ' + VARIANTA_NAZEV_MAX + ' znaků).' };
  }
  let zak;
  try { zak = globalThis.importZakazka(telo || {}); }
  /* Interní text výjimky do odpovědi nepatří (K8-S8, #514) — jen obecná věta. */
  catch (e) { return { ok: false, status: 400, chyba: 'Zakázku se nepodařilo přečíst — zakázka má neplatný tvar.' }; }
  /* SEC-M16 (3. 11. 2026): úvodní fotku, která není datový obrázek
   * PNG/JPEG/WEBP, zahodí už importZakazka (uvodniFotoOcisti) — zakázka se
   * uloží bez ní a volající to ohlásí. Neodmítá se (400): starou zakázku
   * s fotkou z odkazu, i zamčenou, musí jít uložit; fotka leží v hlavičce,
   * ne v datech varianty, takže zámek se nemění. */
  const fotoZahozena = Array.isArray(zak && zak.fotoZahozena) ? zak.fotoZahozena.slice() : [];
  zakazkaBezPrototypovychKlicu(zak);
  zakaznikKartaOdpovedOciste(zak);   // ZK2 #877 Z2
  /* Délka čísla PŘED jménem souboru (SEC-M3, #542): uloJmenoSouboru číslo
   * normalizuje regulárními výrazy — 200 000 znaků tam stálo sekundy času
   * funkce, než přišlo 400. A strop i na číslo PROJ (SEC-M4): zakázka bez
   * čísla OCK bere jméno souboru z `projHlavicka.cislo` a ten délku hlídanou
   * neměl — klíč o 50 000 znacích se zapsal, GET ho pak odmítl (400), takže
   * zakázku nešlo otevřít ani smazat. */
  if (String(zak.cislo || '').length > CISLO_MAX)
    return { ok: false, status: 400, chyba: 'Číslo nabídky je příliš dlouhé (nejvýš ' + CISLO_MAX + ' znaků).' };
  const projCislo = zak.projHlavicka && typeof zak.projHlavicka === 'object' ? zak.projHlavicka.cislo : '';
  if (projCislo !== null && typeof projCislo === 'object')
    return { ok: false, status: 400, chyba: 'Číslo nabídky PROJ musí být text.' };
  if (String(projCislo || '').length > CISLO_MAX)
    return { ok: false, status: 400, chyba: 'Číslo nabídky PROJ je příliš dlouhé (nejvýš ' + CISLO_MAX + ' znaků).' };
  const jmeno = ULO.uloJmenoSouboru(zak);
  if (!jmeno) return { ok: false, status: 400, chyba: 'Zakázka nemá vyplněné číslo nabídky.' };
  const spatnaId = ULO.uloIdProblemy(zak);
  if (spatnaId.length)
    return { ok: false, status: 400, chyba: 'Zakázka nese ' + ULO.uloIdProblemyText(spatnaId) + '.' };
  return { ok: true, zak, jmeno, fotoZahozena };
}

/* NOVÝ ZÁMEK Z CENÍKU BEZ CEN NEBO ZA NULU (#395 V3, 8. 10. 2026).
 *
 * Nová zakázka smí přijít s ceníkem sestavení (samé nuly — zakázka založená
 * před načtením ceníku, výjimka B113). Server jí ale značky prázdného ceníku
 * strhne (ocistiZnacky) a klient je podle obsahu nikdy nepřidává, takže po
 * znovuotevření zábrana ukazkovyCenik mlčí. Vlastní položka pak určí cenu
 * celé nabídky (standardní stojí 0) a tisk ji uzamkne — odeslaná nabídka
 * za libovolnou cenu bez schválení (revize 6. 10. 2026).
 *
 * Výměnu ceníku sestavení za zveřejněný na serveru (původní návrh) server
 * udělat nemůže: zakázku klientovi nevrací, ten by dál držel nuly a další
 * uložení by B113 odmítl. Hlídá se proto NOVÝ ZÁMEK — zrcadlo dokumentových
 * zábran ukazkovyCenik (ceník bez cen zastaví všechny dokumenty) a cenaNula
 * (nulová cena zastaví dokumenty své strany). Legitimní tisk tím neprojde
 * stejně (zábrany v prohlížeči), takže se nic poctivého nerozbije.
 * Administrátor a role s právem obou ceníků ceník měnit smí — nehlídá se;
 * část (OCK, PROJ), jejíž platný zveřejněný ceník nemá ceny, také ne
 * (stejně jako B113: dokud není s čím porovnat, počítá z nul každý).
 * Vrací větu důvodu, nebo ''. */
export function zamekNovyCenaProblem(zak, v, relace, matice, jekly, program) {
  /* Administrátor smí vždy (zobrazeniSmi), jiná role s právem obou ceníků taky. */
  const role = String((relace && relace.role) || '');
  const smi = (k) => typeof globalThis.zobrazeniSmi === 'function' && !!globalThis.zobrazeniSmi(role, k, matice || null);
  if (smi('tab.cenik') && smi('tab.cenikproj')) return '';
  /* Hlídá se jen část (OCK, PROJ), jejíž PLATNÝ zveřejněný ceník má ceny
   * (jako cenikHlidat v uloCenikProblemy): dokud takový není, počítá z nul
   * každý a nemá se čím nahradit. */
  /* Ceny se počítají jen v klíčích vzoru dané části (B136, 12. 10. 2026):
   * volný klíč `jenZahr: 5` v ceníku sestavení už „ceník s cenami" nedělá. */
  const maCislaF = typeof globalThis.ukazkoveMaCisla === 'function' ? globalThis.ukazkoveMaCisla : () => true;
  const vzorOck = globalThis.DEFAULT_CENIK || null, vzorProj = globalThis.DEFAULT_CENIK_PROJ || null;
  const maOck = (c) => maCislaF(c, vzorOck), maProj = (c) => maCislaF(c, vzorProj);
  const platny = program && program.platny && program.platny.cenik ? program.platny : null;
  if (!platny) return '';
  const d = (v && v.data) || {};
  /* Zámek strany (P6 / K19-N114, D6g): vyřazená strana zakázky (číslo
   * nabídky, jenProj, jenOck — zakazkaVyrazenaStrana, totéž pravidlo jako
   * klient) se nikde nesčítá ani netiskne, takže její data (ceník bez cen,
   * nulová cena) nový zámek vedoucí strany neodmítnou. */
  const vyrazena = zakazkaVyrazena(zak);
  const hlidatOck = maOck(platny.cenik) && vyrazena !== 'ock', hlidatProj = maProj(platny.cenikProj) && vyrazena !== 'proj';
  if ((hlidatOck && !maOck(d.cenik)) || (hlidatProj && !maProj(d.proj && d.proj.cenik)))
    return 'odeslaná nabídka by vznikla z ceníku bez cen (ceník ze sestavení aplikace). '
      + 'Přepočítejte variantu podle platného ceníku a nabídku vytiskněte znovu';
  const z = v.zamek || {};
  const strany = new Set([z.typ].concat((Array.isArray(z.tisky) ? z.tisky : []).map(t => t && t.typ))
    .map(t => typeof globalThis.kontrolyDokumentStrana === 'function' ? globalThis.kontrolyDokumentStrana(t) : '').filter(Boolean));
  if (!strany.size) { strany.add('ock'); strany.add('proj'); }   // neznámý typ dokumentu: obě strany
  const jenProj = vyrazena === 'ock';
  const spatne = [];
  if (hlidatOck && strany.has('ock') && !jenProj) {
    let o;
    try { o = globalThis.vypocetOckDat(d, jekly).souhrn.zakladCena; } catch (e) { o = NaN; }   // VS #570: přes obal
    if (!(Number(o) > 0)) spatne.push('výtahová šachta (OCK)');
  }
  if (hlidatProj && strany.has('proj')) {
    let pv = null;
    try { pv = globalThis.vypocetProj(d.proj.zadani, d.proj.cenik); } catch (e) { pv = null; }
    const pj = pv && pv.souhrn ? Number(pv.souhrn.celkem) : NaN;
    const prodava = jenProj || (typeof globalThis.kontrolyProjProdava === 'function' && globalThis.kontrolyProjProdava(pv));
    if (!isFinite(pj) || pj < 0 || (prodava && !(pj > 0))) spatne.push('projekční práce (PROJ)');
  }
  return spatne.length ? 'cena odeslané nabídky vyšla nulová nebo to není číslo (' + spatne.join(', ') + ')' : '';
}

/* NOVÝ ZÁMEK A ROZMĚRY ŠACHTY (B137, 12. 10. 2026). Zámek, jehož dokument
 * patří ke straně OCK (nebo neznámý typ), u zakázky, která není jen projekce,
 * nesmí vzniknout z nulového ani prázdného rozměru — zábrana „rozmery" by
 * takový dokument v prohlížeči nepustila. Vrací seznam problémů (tvar #340). */
export function zamekNovyRozmeryProblem(zak, v, ULO) {
  /* OCK vyřazená (P6, zámek strany): jen projekce i číslo OVP — šachtu
   * nikdo neprodává, její rozměry nový zámek neposuzuje. */
  if (zakazkaVyrazena(zak) === 'ock') return [];
  const z = v.zamek || {};
  const strany = new Set([z.typ].concat((Array.isArray(z.tisky) ? z.tisky : []).map(t => t && t.typ))
    .map(t => typeof globalThis.kontrolyDokumentStrana === 'function' ? globalThis.kontrolyDokumentStrana(t) : '').filter(Boolean));
  if (strany.size && !strany.has('ock')) return [];
  /* S2 (#838): každá šachta zakázky — zábrana „rozmery" v prohlížeči platí
   * po šachtě (KONTROLY_PO_SACHTE), šachta 2+ s nulovým rozměrem dřív
   * nový zámek prošla. Cesta šachty 2+ nese její pořadí. */
  const out = [];
  for (const s of zakazkaSachtyZadani(v)) {
    ULO.uloRozmeryVZadani(s.zadani, true).forEach(p => out.push(s.poradi > 1 ? Object.assign({}, p, { kde: s.popis + ': ' + p.kde }) : p));
  }
  return out;
}

/* ZADÁNÍ VŠECH ŠACHET VARIANTY (S2 #838, nález Fable): serverové kontroly
 * zadání, které čtou `v.data.ock.zadani`, viděly jen šachtu 1 — šachta 2+
 * (víc šachet, #617) s neplatnou hodnotou prošla a výpočet ji vzal jako
 * výchozí. Seznam [{ poradi, popis, zadani }]: šachta 1 vždy (i bez zadání,
 * jako dřív), další šachty z `ock.dalsi` v pořadí, jen objekty (tvar hlídá
 * vsTvarProblemy). `popis` = „šachta N" (+ název) do hlášky. */
export function zakazkaSachtyZadani(v) {
  const ock = v && v.data && v.data.ock;
  const out = [{ poradi: 1, popis: 'šachta 1', zadani: ock && ock.zadani }];
  if (!ock || typeof ock !== 'object' || !Array.isArray(ock.dalsi)) return out;
  ock.dalsi.forEach((s, i) => {
    if (!s || typeof s !== 'object' || Array.isArray(s)) return;
    const jm = typeof s.nazev === 'string' && s.nazev.trim() ? ' „' + s.nazev.trim().slice(0, 80) + '“' : '';
    out.push({ poradi: i + 2, popis: 'šachta ' + (i + 2) + jm, zadani: s.zadani });
  });
  return out;
}

/* Vyřazená strana zakázky ('ock' | 'proj' | '') — sdílené pravidlo
 * src/zakazka.js (zakazkaVyrazenaStrana); bez něj jen příznak jenProj. */
export function zakazkaVyrazena(zak) {
  if (typeof globalThis.zakazkaVyrazenaStrana === 'function') return globalThis.zakazkaVyrazenaStrana(zak) || '';
  return (zak && zak.jenProj) ? 'ock' : '';
}

/* NOVÝ ZÁMEK VYŘAZENÉ STRANY (P6 / K19-N114, D6d + D6g). Dokument strany,
 * která je u zakázky uzamčená a vynulovaná, v prohlížeči nevznikne
 * (kontrolyStranaZabrana) — server proto nepustí nový zámek ani nový
 * dotisk takového dokumentu. `typy` = typy dokumentů nového zámku nebo
 * nově připsaných tisků. Vrací větu důvodu, nebo ''. */
export function zamekVyrazenaStranaProblem(zak, typy) {
  const vyr = zakazkaVyrazena(zak);
  if (!vyr || typeof globalThis.kontrolyDokumentStrana !== 'function') return '';
  const zle = (typy || []).filter(t => globalThis.kontrolyDokumentStrana(t) === vyr);
  if (!zle.length) return '';
  return 'dokument strany ' + (vyr === 'proj' ? 'PROJ' : 'OCK') + ' (' + zle.join(', ') + ') — kalkulace '
    + (vyr === 'proj' ? 'PROJ' : 'OCK') + ' je u téhle zakázky uzamčená a vynulovaná (cenovka vzniká v Kalkulaci '
    + (vyr === 'proj' ? 'OCK' : 'PROJ') + ')';
}

/* Zadání šachet 2+ (VS #570) TÝMIŽ kontrolami jako šachta 1: zakázka se
 * rozvine na stínové varianty se zadáním další šachty (vsRozvinZakazku)
 * a prožene kontrolami id, typů, záporných hodnot (vč. skupin můstků),
 * rozměrů, ceníku / přepisů podle role a modelu (vyřazené řádky). Bez
 * dalších šachet nedělá nic. Vrací { status, chyba } nebo null. */
export function vsKontrolaSachet(stara, zak, relace, ctx, obnova) {
  const G = globalThis, ULO = ctx.ULO;
  if (typeof G.vsRozvinZakazku !== 'function') return null;
  const zr = G.vsRozvinZakazku(zak);
  if (!zr || !Array.isArray(zr.varianty) || !zr.varianty.length) return null;
  const sr = stara ? G.vsRozvinZakazku(stara) : stara;
  const text = p => 'Další šachta nese ' + ULO.uloIdProblemyText(p) + '.';
  let p = ULO.uloIdProblemy(zr);
  if (p.length) return { status: 400, chyba: text(p) };
  p = ULO.uloTypyProblemy(zr, sr, { obnova });
  if (p.length) return { status: 400, chyba: text(p) };
  p = ULO.uloZaporneProblemy(zr, sr);
  if (p.length) return { status: 400, chyba: text(p) };
  p = ULO.uloRozmeryProblemy(zr, sr);
  if (p.length) return { status: 400, chyba: text(p) };
  p = ULO.uloCenikProblemy(zr, sr, { role: relace.role, matice: ctx.matice, program: ctx.program, importuj: G.importZakazka });
  if (p.length) return { status: 403, chyba: 'Další šachta: ' + ULO.uloCenikProblemyText(p) };
  p = ULO.uloModelProblemy(zr, sr, { role: relace.role, matice: ctx.matice, importuj: G.importZakazka, pocitatKlic: G.ZOBRAZENI_POCITAT });
  if (p.length) return { status: 403, chyba: text(p) };
  return null;
}

/* VÍC ZÁKAZNÍKŮ NA ZAKÁZCE NA SERVERU (VZ #598, E0 = #599, 16. 11. 2026).
 *   – vadný tvar zahozený už importem (`vzZahozeno`, importZakazka) → 400
 *     (ZAP i VYP: prohlížeč neposlal, co tvrdí, že poslal);
 *   – VYPNUTO (vzor VS R21, J. V.): `vzRidici` / `dalsiZakaznici` se nesmí
 *     změnit proti uložené verzi (podpis bez `platna`) → 400. Uložení beze
 *     změny těchto klíčů projde — zakázka, která víc zákazníků UŽ MÁ, se dál
 *     ukládá, data se nemažou;
 *   – ZAPNUTO: vadný tvar (vzTvarProblemy: id, písmena, ukazatele na
 *     varianty, strop 9 dalších, délky, neznámé klíče) → 400;
 *   – `platna` píše jen server (vzPlatnaDrz: z uložené verze; obnova
 *     z otisku ji bere ze zálohy);
 *   – invariant „řídící varianta = varianta řídícího zákazníka“ se po
 *     kontrolách srovná (vzSrovnej), neodmítá se (vzor prodRidiciSrovnej).
 * Uložená verze jde přes tutéž migraci (N43). Vrací { status, chyba } nebo null. */
export function vzServerKontrola(stara, zak, volby = {}) {
  const G = globalThis;
  if (typeof G.vzTvarProblemy !== 'function' || !zak || typeof zak !== 'object') return null;
  if (Array.isArray(zak.vzZahozeno) && zak.vzZahozeno.length)
    return { status: 400, chyba: 'Zakázka nese ' + G.vzTvarText(zak.vzZahozeno) };
  let st = stara;
  if (st && typeof G.importZakazka === 'function') { try { st = G.importZakazka(JSON.parse(JSON.stringify(st))); } catch (e) { st = stara; } }
  /* KLP N1: ruční hodnoty KL jen existujících zákazníků — i s vypnutou funkcí. */
  if (typeof G.vzServerKlHodnoty === 'function') {
    const kl = G.vzServerKlHodnoty(st, zak, { obnova: volby.obnova });
    if (kl) return kl;
  }
  if (!volby.zapnuto) {
    if (G.vzPodpis(zak) !== G.vzPodpis(st)) {
      /* D4 (dorevize Fable): nejčastější příčina s VYP je smazaná varianta,
       * na kterou ukazuje další zákazník (import ukazatel přesměroval) — říct to lidsky. */
      const ids = new Set((Array.isArray(zak.varianty) ? zak.varianty : []).filter(v => v && typeof v === 'object').map(v => String(v.id)));
      const smazana = (st && Array.isArray(st.dalsiZakaznici) ? st.dalsiZakaznici : [])
        .some(d => d && typeof d === 'object' && d.varianta && !ids.has(String(d.varianta)));
      return { status: 400, chyba: smazana ? G.VZ_VYPNUTO_VARIANTA : G.VZ_VYPNUTO };
    }
  } else {
    /* N9 + D1 (revize Fable): když uložená verze data víc zákazníků nemá,
     * musí mezi zákazníky (vzRidici + dalsiZakaznici) být právě jeden
     * { id: 'z1', pismeno: '' } — původní řídící. Nemusí už být řídící:
     * přidat zákazníka a v témž uložení ho udělat řídícím je poctivý postup. */
    const r = zak.vzRidici;
    if (r && typeof r === 'object' && !(st && st.vzRidici)) {
      const vsichni = [r].concat(Array.isArray(zak.dalsiZakaznici) ? zak.dalsiZakaznici : []).filter(x => x && typeof x === 'object');
      if (vsichni.filter(x => x.id === G.VZ_RIDICI_ID && x.pismeno === '').length !== 1)
        return { status: 400, chyba: 'Zakázka nese neplatné zákazníky (původní řídící zákazník z1 bez písmena chybí).' };
    }
    /* Druhá pojistka: po importZakazka je tvar vždy čistý (vadný zahodí
     * vzOcisti → vzZahozeno výš); hlídá volajícího, který import obejde. */
    const p = G.vzTvarProblemy(zak);
    if (p.length) return { status: 400, chyba: 'Zakázka nese ' + G.vzTvarText(p) };
    /* E3 (#602): písmena a id stávajících zákazníků (N9), odstranění zákazníka
     * s odeslanou nabídkou jen administrátor (B221, rozhodnutí J. V.), zmrazené
     * údaje po odeslání, `zalozen` ze serveru (N4). Role z RELACE. */
    if (typeof G.vzServerZakaznici === 'function') {
      const z = G.vzServerZakaznici(st, zak, volby.relace, { obnova: volby.obnova, zeSouboru: volby.zeSouboru });
      if (z) return z;
    }
  }
  /* E3: razítko „komu" u NOVĚ připsaných tisků skládá server sám (z prohlížeče
   * jen id); obnova bere zámky ze zálohy jako doklad. S VYP smí nový tisk
   * jen řídící zákazník. */
  if (!volby.obnova && typeof G.vzServerRazitka === 'function') {
    if (!volby.zapnuto && G.vzRezim(zak)) {
      const sv = new Map(((st && st.varianty) || []).filter(v => v && typeof v === 'object').map(v => [String(v.id), v]));
      for (const v of (zak.varianty || [])) {
        const t = (v && v.zamek && v.zamek.zamceno && Array.isArray(v.zamek.tisky)) ? v.zamek.tisky : [];
        const s0 = sv.get(String(v && v.id));
        const od = (s0 && s0.zamek && s0.zamek.zamceno && Array.isArray(s0.zamek.tisky)) ? s0.zamek.tisky.length : 0;
        if (t.slice(od).some(x => x && x.zakaznik && typeof x.zakaznik === 'object' && x.zakaznik.id && x.zakaznik.id !== G.vzRidiciId(zak)))
          return { status: 400, chyba: G.VZ_VYPNUTO };
      }
    }
    const r = G.vzServerRazitka(st, zak);
    if (r) return r;
  }
  /* `platna` z prohlížeče se nedrží zde: od E3 (N6) ji vzPlatnaPrepocti na konci kontroly spočítá ze zámků. */
  /* E3 (N4): `zalozen` ze serveru (uložená verze / relace) — i s VYP. */
  if (typeof G.vzZalozenDrz === 'function') G.vzZalozenDrz(st, zak, volby.relace, { obnova: volby.obnova, zeSouboru: volby.zeSouboru });
  G.vzSrovnej(zak);
  return null;
}

export function zakazkaServerKontrola(stara, zak, relace, ctx) {
  const { ULO, SCHV, JEKLY } = ctx;
  const obnova = ctx.rezim === 'obnova';
  /* Obnova ze SOUBORU (B98, 29. 9. 2026): soubor zálohy jde upravit
   * v editoru (zásada B27), razítka z něj proto nejsou doklad — ověření
   * nového zámku se spočítá znovu a odemčení, které v databázi není, se
   * neobnoví. Obnova z OTISKU (serverová záloha, klient ji upravit nemůže)
   * razítka přebírá, jak byla. */
  const zeSouboru = obnova && ctx.zeSouboru === true;
  const slevyNast = ctx.slevyNast || {};
  const verzeServeru = ctx.verzeServeru || '';
  relace = relace || {};
  const odmitni = (status, chyba, kod) => (kod ? { ok: false, status, chyba, kod } : { ok: false, status, chyba });
  /* Věta odmítnutí: obchodníkovi „Neuloženo: … Pokračujte klonem varianty.",
   * do přehledu obnovy jen důvod. */
  /* #674 c: důvod s vlastní předponou („Neuloženo: …") ji nezdvojí. */
  const veta = (duvod, klon) => {
    const d = String(duvod == null ? '' : duvod).replace(/^Neuloženo:\s*/, '');
    return obnova ? d : 'Neuloženo: ' + d + (klon ? '. Pokračujte klonem varianty.' : '');
  };
  const zamcena = (v) => !!(globalThis.variantaUzamcena && globalThis.variantaUzamcena(v));
  const cisloVarianty = (z, v) => String((globalThis.variantaCislo && globalThis.variantaCislo(z, v)) || '');

  /* VÍC ŠACHET V NABÍDCE (VS #570, E1): vypínač správce (ctx.viceSachet,
   * výchozí vypnuto), tvar a limity, Model 2, 409 při ztrátě `dalsi`. Zadání
   * šachet 2+ pak projdou TÝMIŽ kontrolami jako šachta 1 (vsKontrolaSachet). */
  const vs = ULO.uloVsProblemy ? ULO.uloVsProblemy(zak, stara, { zapnuto: ctx.viceSachet === true, importuj: globalThis.importZakazka }) : null;
  if (vs) return odmitni(vs.status, veta(vs.chyba));
  /* VÍC ZÁKAZNÍKŮ (VZ #598, E0): vypínač správce (ctx.viceZakazniku, výchozí
   * vypnuto), tvar, `platna` jen ze serveru, invariant řídícího. */
  {
    const p = vzServerKontrola(stara, zak, { zapnuto: ctx.viceZakazniku === true, obnova, zeSouboru, relace });
    if (p) return odmitni(p.status, veta(p.chyba));
  }
  {
    const p = vsKontrolaSachet(stara, zak, relace, ctx, obnova);
    if (p) return odmitni(p.status, veta(p.chyba));
  }

  /* Typy polí zadání a ceníku (#340, návrh P1): čísla, pravdy a volby musí
   * mít tvar, jaký dává výchozí zadání. Varianty zamčené už v uložené verzi
   * se přeskakují — doklad se neposuzuje. */
  const spatneTypy = ULO.uloTypyProblemy(zak, stara, { obnova });   // #560: obnova smí nést starou „stavba“
  if (spatneTypy.length)
    return odmitni(400, 'Zakázka nese ' + ULO.uloIdProblemyText(spatneTypy) + '.');
  /* Záporná částka, množství nebo hodiny (B111, 29. 9. 2026) — nikomu. */
  const zaporne = ULO.uloZaporneProblemy(zak, stara);
  if (zaporne.length) return odmitni(400, 'Zakázka nese ' + ULO.uloIdProblemyText(zaporne) + '.');
  /* Pipedrive deal id (#447 C4, rozhodnutí J. V. 21. 10. 2026): tvar
   * hlídá každému, ruční zadání a opravu pustí jen administrátorovi. */
  const pdDeal = globalThis.ctrlPdDealKontrola ? globalThis.ctrlPdDealKontrola(stara, zak, relace.role, relace.email) : null;
  if (pdDeal) return odmitni(pdDeal.status, veta(pdDeal.chyba));
  /* Vazba z webhooku a odmítnuté dealy (K40c #581): pole psaná JEN serverem —
   * z uložené verze (obnova ze souboru je nepřebírá, z otisku ano), mění je
   * jen výslovná akce (functions/pd_vazba.mjs, pd_organizace.mjs, webhook). */
  /* #733 (dorevize PD N1): příznak „čerstvá z webhooku“ v těle = kalkulace
   * z Pipedrive, kterou prohlížeč ještě nepřipravil nad platným ceníkem
   * (připravená ho nenese). Uložit ji by znamenalo marži 0 natrvalo — odmítnout. */
  if (!obnova && zak.pdCerstva === true)
    return odmitni(409, 'Kalkulace z Pipedrive ještě není připravená nad platným ceníkem — obnovte stránku (F5) a otevřete ji znovu.');
  pdVazbaDrz(stara, zak, { obnova, zeSouboru });
  /* #850 (O7 / P1, J. V. 1. 12. 2026): číslo nabídky ve tvaru z dealu
   * (OPR-CN-n, OVP-CN-n) smí nést jen kalkulace s pdDealId = n — hlídá se
   * jen při VZNIKU čísla a jeho ZMĚNĚ (nové jméno souboru = stara null, nebo
   * číslo, které uložená verze nenesla). Obnova ze zálohy číslo nemění. */
  if (!obnova && typeof globalThis.cdInvariantZmena === 'function') {
    const inv = globalThis.cdInvariantZmena(stara, zak);
    if (inv) return odmitni(409, veta(inv), 'cisloZDealu');
  }
  /* KLP2 (#850 N1/N2, J. V. 3. 12. 2026): číslo z dealu uložením zakázky
   * založí / přejmenuje jen správce vazby (B284) a jen v základním tvaru;
   * kopie / přejmenování na „….N“ nebo „….N.X“ nikdo. Webhook tudy nejde. */
  if (!obnova && typeof globalThis.cdVznikText === 'function') {
    const vz = globalThis.cdVznikText(stara, zak, PD_VAZBA_ROLE_SPRAVCE.includes(relace.role),
      String(process.env.PROSTREDI || '').trim().toLowerCase() === 'test');   // R4: kanonický tvar pro prostředí serveru
    if (vz) return odmitni(409, veta(vz), 'cisloZDealu');
  }
  /* #850 (O9): ruční změna pdDealId u kalkulace s číslem z dealu n, která
   * na deal n navázaná byla — odeslanou jen administrátor, neodeslaná
   * dostane štítek „k odstranění“ (píše server, číslo se uvolní smazáním). */
  if (!obnova && stara && typeof globalThis.cdZtrataDealu === 'function') {
    const n = (x) => (globalThis.ctrlPdDealIdNorm ? globalThis.ctrlPdDealIdNorm(x) : String(x == null ? '' : x).trim()) || '';
    const r = typeof globalThis.cdZakazkaRozklad === 'function' ? globalThis.cdZakazkaRozklad(stara) : null;
    if (r && n(stara.pdDealId) === r.deal && n(zak.pdDealId) !== r.deal) {
      const z = globalThis.cdZtrataDealu(stara, n(zak.pdDealId));
      /* KLP2 (NAV-B): neodeslaná na jiný deal = odmítnout s radou, bez štítku. */
      if (z.tyka && z.odmitnout) return odmitni(409, veta(z.odmitnout), 'cisloZDealu');
      if (z.tyka && z.jenAdmin && relace.role !== 'Administrátor')
        return odmitni(403, veta('Kalkulace nese číslo z dealu ' + r.deal + ' a nabídka z ní už odešla — deal jí změní jen administrátor'));
      if (z.tyka && z.kOdstraneni)
        zak.kOdstraneni = { kdo: String(relace.email || ''), kdy: new Date().toISOString(), deal: r.deal, duvod: 'číslo z dealu ' + r.deal + ', deal změněn ručně' };
    } else if (r && n(zak.pdDealId) && n(zak.pdDealId) !== n(stara.pdDealId) && n(zak.pdDealId) !== r.deal) {
      /* R2 (revize FABLE 3 KLP2): každá změna pdDealId na JINÝ deal, než nese
       * číslo, se posuzuje i u kalkulace, která svůj deal už nemá (dvoukrok
       * „odebrat deal, pak nastavit jiný“). Návrat na vlastní deal projde. */
      const z = globalThis.cdZtrataDealu(stara, n(zak.pdDealId));
      if (z.tyka && z.odmitnout) return odmitni(409, veta(z.odmitnout), 'cisloZDealu');
      if (z.tyka && z.jenAdmin && relace.role !== 'Administrátor')
        return odmitni(403, veta('Kalkulace nese číslo z dealu ' + r.deal + ' a nabídka z ní už odešla — deal jí změní jen administrátor'));
    }
  }
  /* Organizace dealu = vítěz (VZ-E5b #605): `pdOrgVitez` píše jen akce
   * POST /api/pd/organizace { akce: 'vitez' } — při uložení z uložené verze. */
  pdOrgVitezDrz(stara, zak, { obnova, zeSouboru });
  /* VZ T1 (N3): skutečná organizace dealu `pdOrgDealu` — jen server, z uložené verze. */
  pdOrgDealuDrz(stara, zak, { obnova, zeSouboru });
  /* KLP3 D1: poslední známý název dealu `pdDealNazev` — jen server, z uložené verze. */
  pdDealNazevDrz(stara, zak, { obnova, zeSouboru });
  /* PO #116: stav zápisu odeslání nabídky do dealu `pdOdeslani` — jen server, z uložené verze. */
  pdOdeslaniDrz(stara, zak, { obnova, zeSouboru });
  /* #849: další zákazník v Pipedrive `pdZakaznici` — jen server, z uložené verze. */
  pdZakaznikDrz(stara, zak, { obnova, zeSouboru });
  /* #857 PN1: „Pipedrive – nepřeneseno“ `pdNeprenes` — jen server, z uložené verze
   * (obnova z otisku ano, ze souboru ne); volba O5 z těla jen u nového zámku (U1). */
  const pnVolba = pdNeprenesDrz(stara, zak, { obnova, zeSouboru });
  /* Stav dealu Pipedrive (P1, 22. 10. 2026): jen tvar { status, nacteno }
   * z whitelistu — objekt jiného tvaru nebo cizí typ → 400, ne 500.
   * Obsah při uložení dosazuje server (lib/pd_stav.mjs), obnova ho bere ze zálohy. */
  const pdStav = globalThis.pdStavKontrola ? globalThis.pdStavKontrola(zak) : null;
  if (pdStav) return odmitni(pdStav.status, veta(pdStav.chyba));
  /* Objednané příplatky (#447 C6, rozhodnutí J. V. 21. 10. 2026): jen
   * nabídnuté příplatky zamčené varianty, datum ne v budoucnosti, po
   * vytištěné SoD mění jen administrátor. Kdo a kdy píše server z relace
   * (u obnovy zůstává, jak bylo zálohováno). */
  if (globalThis.objKontrola) {
    const obj = globalThis.objKontrola(stara, zak, relace, { jekly: JEKLY });
    if (obj) return odmitni(obj.status, veta(obj.chyba));
    if (zak.objednane && globalThis.objOtisk(zak.objednane)) {
      const o = zak.objednane;
      const beze = globalThis.objOtisk(o) === globalThis.objOtisk(stara && stara.objednane);
      const txt = x => (typeof x === 'string' ? x : '');
      /* Záznam jen z povolených polí (K6-S4) — cizí pole ani `__proto__` se
       * neuloží. Beze změny drží razítko uložené verze, klient ho nepřepíše. */
      /* Obnova ze SOUBORU (K6-S7, rozhodnutí J. V. 22. 10. 2026; vzor B98):
       * razítko ze souboru platí jen při shodě s databází (týž záznam i kdo/kdy),
       * jinak ho dostane obnovující administrátor z relace. Obnova z otisku
       * razítka přebírá, jak byla zálohována. */
      const sedi = !!stara && !!stara.objednane && beze
        && txt(o.kdo) === String(stara.objednane.kdo || '') && txt(o.kdy) === String(stara.objednane.kdy || '');
      const zeZalohy = obnova && (!zeSouboru || sedi);
      zak.objednane = { varianta: o.varianta, klice: o.klice.slice(), datum: o.datum,
        kdo: zeZalohy ? txt(o.kdo) : beze && !obnova ? String(stara.objednane.kdo || '') : String(relace.email || ''),
        kdy: zeZalohy ? txt(o.kdy) : beze && !obnova ? String(stara.objednane.kdy || '') : new Date().toISOString() };
    } else if (zak.objednane !== undefined) delete zak.objednane;
    /* Historie změn objednaných po tisku SoD (K6-K4) drží server: obnova
     * z otisku ji bere ze zálohy (jen povolená pole), jinak začátek z databáze
     * + záznam o změně z relace. */
    if (obnova && !zeSouboru) {
      const h = globalThis.objZmenyOciste(zak.objednaneZmeny);
      if (h.length) zak.objednaneZmeny = h; else delete zak.objednaneZmeny;
    } else globalThis.objZmenyServer(stara, zak, relace);
  }
  /* PRODÁNO (#540, rozhodnutí J. V. 27. 10. 2026): prodej zapisuje, kdo smí
   * ukládat, odemyká jen vedoucí a administrátor s důvodem; razítka, stav
   * Pipedrive („čeká na odeslání") a stopu v prodejHistorie píše server.
   * Zmrazení krycího listu prodané varianty hlídá porovnání níž (zamek.js). */
  /* Jeden čas serveru pro razítko přijetí nového zámku (K40-S1) i mez prodeje v témže požadavku. */
  const tedServer = new Date().toISOString();
  if (globalThis.prodServer) {
    const prod = globalThis.prodServer(stara, zak, relace, { obnova, zeSouboru, kdy: tedServer });
    if (prod) return odmitni(prod.status, veta(prod.chyba));
  }
  /* Rozměr šachty, který nedává smysl (B137, 12. 10. 2026) — záporný,
   * nečitelný pro jádro nebo zdvih nad 99 m — nikomu. Nulu a prázdno
   * (rozpracovaná zakázka) odmítne až nový zámek níž. */
  const rozmery = ULO.uloRozmeryProblemy(zak, stara);
  if (rozmery.length) return odmitni(400, 'Zakázka nese ' + ULO.uloIdProblemyText(rozmery) + '.');
  /* Krok a směr obchodního zaokrouhlení z výčtu (B96, 29. 9. 2026). */
  const zaokr = ULO.uloZaokrProblemy(zak, stara);
  if (zaokr.length) return odmitni(400, 'Zakázka nese ' + ULO.uloIdProblemyText(zaokr) + '.');
  /* Ceník varianty a skryté přepisy podle role a matice (B112, 29. 9. 2026). */
  const cenik = ULO.uloCenikProblemy(zak, stara, { role: relace.role, matice: ctx.matice, program: ctx.program, importuj: globalThis.importZakazka });
  if (cenik.length) return odmitni(403, veta(ULO.uloCenikProblemyText(cenik)));
  /* Model výpočtu (Model 1 zmrazený) a vyřazené řádky OCK (`nepocitat`)
   * mění jen administrátor (revize #398). Obnova je administrátorská. */
  const model = ULO.uloModelProblemy(zak, stara, { role: relace.role, matice: ctx.matice,
    importuj: globalThis.importZakazka, pocitatKlic: globalThis.ZOBRAZENI_POCITAT });
  if (model.length) return odmitni(403, veta('Zakázka nese ' + ULO.uloIdProblemyText(model)));

  /* NEZNÁMÝ ROZMĚR PROFILU (#372, nález A2-1 z 26. 9. 2026). Zakázka
   * s rozměrem mimo katalog jeklů (nebo s tloušťkou, kterou rozměr nemá) se
   * dřív uložila i obnovila — a pak se nikomu neotevřela. Neuzamčená varianta
   * s takovým profilem se odmítne; uzamčená (odeslaná) se nemění, a proto se
   * nekontroluje — jinak by zakázka po změně katalogu nešla uložit vůbec.
   * Katalog je týž JEKLY, se kterým server počítá, a seznam dává táž funkce
   * jádra jako výpočet (profilyNezname).
   *
   * „Uzamčená" znamená ZAMČENÁ UŽ V ULOŽENÉ VERZI (P1 / K19-N102, 1. 10.
   * 2026). Do té doby se přeskakovala každá varianta, která PŘIŠLA zamčená —
   * zámek, který server ještě neviděl, ale ověřuje až níž (B61, B59)
   * a porovnání s uloženou verzí bere jen varianty zamčené v ní. Tisk se
   * zámkem tak v ostré v30.9.1 uložil 10 zakázek s profilem mimo katalog
   * a v testu v1.10.1 prošla záměrná zkouška K19T-C070 (zámek bez
   * dokumentu). Nově zamčená varianta se proto kontroluje jako nezamčená.
   * Obnova bere zámek ze zálohy jako doklad (viz hlavička souboru) —
   * u ní platí zámek z příchozích dat jako dřív. */
  const zamcenaDriv = (v) => {
    if (obnova) return zamcena(v);
    const sv = stara ? (stara.varianty || []).find(x => x && x.id === v.id) : null;
    return !!sv && zamcena(sv);
  };
  const nezname = [];
  for (const v of (zak.varianty || [])) {
    if (!v || zamcenaDriv(v)) continue;
    /* S2 (#838): profily KAŽDÉ šachty — šachta 2+ s profilem mimo katalog
     * (nebo bez rozměru, B126) dřív prošla a jádro ji počítalo s nulovou
     * hmotností. Šachta 2+ v hlášce s pořadím. */
    for (const s of zakazkaSachtyZadani(v)) {
      const nez = globalThis.profilyNezname(s.zadani, JEKLY);
      if (nez.length) nezname.push((cisloVarianty(zak, v) || v.nazev || v.id) + (s.poradi > 1 ? ', ' + s.popis : '') + ' — ' + nez.join(', '));
    }
  }
  if (nezname.length)
    return odmitni(400, veta('rozměr profilu není v katalogu jeklů (' + nezname.join('; ')
      + '). Vyberte v zadání šachty platný rozměr'));

  /* Revize Fable R1 (B231): příznaky strany se ukládají jen jako pravda /
   * nepravda — pravdivá nebooleovská hodnota (1, "ano", {}) jinak stranu
   * přepnula a porovnání ji mohlo přehlédnout. */
  for (const k of ['jenProj', 'jenOck']) if (zak && Object.prototype.hasOwnProperty.call(zak, k)) zak[k] = !!zak[k];

  ocistiZnacky(zak);
  ocistiZnacky(stara);

  /* Uložená verze PO TÉŽE MIGRACI (N43): porovnává se s ní obsah zamčených
   * variant i rozhodnutí o slevě — „stejné rozhodnutí, jaké už v databázi
   * je" musí znamenat totéž, co z databáze udělá dnešní import. Zakázka
   * z doby před vlastní slevou PROJ (12. 8. 2026) nese slevu jen jako
   * `slevaPct`; import z ní udělá schválenou slevu s razítkem „převzato",
   * a kdyby se porovnávala se syrovou uloženou verzí, vypadala by při
   * každém uložení jako NOVÉ rozhodnutí: server by ji obchodníkovi nad
   * stropem odmítl a jinak by razítko přepsal jménem toho, kdo ukládá —
   * i uvnitř odeslané nabídky. */
  let staraPorovnani = stara;
  if (stara) {
    try { staraPorovnani = globalThis.importZakazka(JSON.parse(JSON.stringify(stara))); ocistiZnacky(staraPorovnani); }
    catch (e) { staraPorovnani = stara; }
  }

  /* Odemčení ze souboru, které v databázi není (B98): i u zakázky, která
   * v databázi vůbec není — uloOdemceniPribylo(null, …) vrátí každou
   * variantu s odemčením v historii. Výchozí návrh J. V.: přeskočit
   * s důvodem (orazítkovat relací obnovujícího by tvrdilo, že odemkl on). */
  if (zeSouboru && ULO.uloOdemceniPribylo(stara, zak).length)
    return odmitni(409, 'odemčení odeslané nabídky, které v databázi není, se ze souboru neobnovuje '
      + '(soubor zálohy jde upravit, razítko odemčení z něj není doklad) — obnovte zakázku ze serverového otisku');

  /* Dorevize OP30 D2: záznamy protokolu o opravě v lhůtě píše jen server — z těla
   * požadavku se zahodí (podvržené i přepsané) a vrací se z uložené verze (níž). */
  if (!obnova && zak && Array.isArray(zak.protokol))
    zak.protokol = zak.protokol.filter(x => !(x && typeof x === 'object' && x.kde === OP30_PROTOKOL_KDE));

  if (stara) {
    /* Odemčení odeslané nabídky smí jen administrátor (B3); razítko kdo/kdy
     * píše server z relace — v obnově z otisku zůstává razítko ze zálohy
     * (doklad), obnova ze souboru sem s novým odemčením nedojde (B98). */
    /* OP30 (#853, J. V. 1. 12. 2026): AUTOR smí odeslanou variantu sám odemknout
     * k opravě do 30 min od PRVNÍHO tisku — čas serveru (op30Posud nad ULOŽENOU
     * variantou: nejstarší `zamek.prijato`), nikdy prodanou ani po tisku SoD,
     * jen jedno odemčení najednou, s důvodem. Záznam dostane od serveru kdo/kdy,
     * `op30`, `lhutaOd` a kopii ULOŽENÉHO zámku (klientské `prijato` ani
     * „op30“ se nepřebírá). Administrátor odemyká dál kdykoli (B3). */
    const odemcene = ULO.uloOdemceniPribylo(stara, zak);
    if (odemcene.length) {
      const G = globalThis;
      const tedMs = Date.now();
      for (const v of odemcene) {
        const sv = (stara.varianty || []).find(x => x && x.id === v.id) || null;
        const pribylo = v.odemceni.length - (sv && Array.isArray(sv.odemceni) ? sv.odemceni.length : 0);
        const posledni = v.odemceni[v.odemceni.length - 1];
        const chceOp30 = !!posledni && typeof posledni === 'object' && posledni.op30 === true;
        const posud = (sv && typeof G.op30Posud === 'function') ? G.op30Posud(stara, sv, relace, tedMs)
          : { smi: false, duvod: 'varianta není odeslaná (zamčená)' };
        if (relace.role !== 'Administrátor') {
          if (!chceOp30)
            return odmitni(403, 'Odemknout odeslanou (uzamčenou) nabídku smí jen '
              + 'administrátor. Pokračujte klonem varianty.');
          if (pribylo !== 1 || !posledni || typeof posledni !== 'object')
            return odmitni(403, 'Neuloženo: odeslanou nabídku jde k opravě odemknout jen jednou najednou.');
          if (!posud.smi) return odmitni(403, 'Neuloženo: ' + posud.duvod + '.');
          if (!String(posledni.duvod || '').trim())
            return odmitni(403, 'Neuloženo: bez uvedení důvodu se odeslaná nabídka k opravě neodemkne.');
        }
        if (obnova || !posledni || typeof posledni !== 'object') continue;
        posledni.kdo = razitkoKdo(relace);   // B95
        posledni.kdy = new Date(tedMs).toISOString();
        if (typeof posledni.duvod === 'string') posledni.duvod = posledni.duvod.trim().slice(0, 500);
        if (chceOp30 && posud.smi) { posledni.op30 = true; posledni.lhutaOd = posud.lhutaOd; }
        else { delete posledni.op30; delete posledni.lhutaOd; }
        /* Doklad: zámek, který odemčení ukončilo, z ULOŽENÉ verze (ne od klienta). */
        if (sv && zamcena(sv)) posledni.zamek = JSON.parse(JSON.stringify(sv.zamek));
        /* Revize OP30 R1: oprava v lhůtě i do protokolu zakázky (stopa nezávisí jen na variantě). */
        if (posledni.op30 === true && typeof G.protokolZapis === 'function')
          G.protokolZapis(zak, { kdo: posledni.kdo, kdy: posledni.kdy, kde: OP30_PROTOKOL_KDE, varianta: v.id,
            co: 'Odemčeno k opravě v lhůtě 30 min: nabídka ' + String((sv && sv.zamek && sv.zamek.cislo) || cisloVarianty(stara, v))
              + ' (první tisk ' + posud.lhutaOd + '), důvod: ' + String(posledni.duvod || '').slice(0, 300) });
      }
    }
    /* Revize OP30 R1 (J. V. potvrdí, doporučeno „autor nesmí smazat“): variantu
     * odemčenou k opravě v lhůtě (záznam op30 v uložené verzi) nesmí ne-administrátor
     * smazat ani jí změnit id — jinak by nová varianta s týmž číslem dostala novou
     * lhůtu a ze zakázky by zmizela stopa první odeslané nabídky. Záznamy protokolu
     * o opravě se z uložené verze vrací (klient je neodstraní). */
    if (!obnova) {
      if (relace.role !== 'Administrátor') {
        for (const sv of (stara.varianty || [])) {
          if (!sv || !Array.isArray(sv.odemceni) || !sv.odemceni.some(o => o && o.op30 === true)) continue;
          if ((zak.varianty || []).some(v => v && v.id === sv.id)) continue;
          return odmitni(403, 'Neuloženo: variantu ' + (cisloVarianty(stara, sv) || sv.nazev || sv.id)
            + ' odemčenou k opravě v lhůtě 30 minut smí smazat jen administrátor — záznam o odeslané nabídce musí v zakázce zůstat.');
        }
      }
      if (typeof globalThis.protokolDopln === 'function' && Array.isArray(stara.protokol)) {
        const op30Zaznamy = stara.protokol.filter(x => x && x.kde === OP30_PROTOKOL_KDE);
        if (op30Zaznamy.length) globalThis.protokolDopln(zak, op30Zaznamy);
      }
    }
    /* Vytištěná (odeslaná) nabídka se nikdy nepřepíše: 1) táž kontrola
     * zámků jako u složky, 2) u zamčené varianty se nesmí změnit ani data. */
    const k = ULO.uloKontrolaZamku(stara, zak);
    if (!k.ok)
      return odmitni(409, obnova
        ? 'uzamčená (odeslaná) nabídka: ' + k.problemy.map(ULO.uloProblemPopis).join('; ')
        : 'Neuloženo: ' + k.problemy.map(ULO.uloProblemPopis).join('; ') + '. Pokračujte klonem varianty.');
    /* STARŠÍ TVAR DAT NESMÍ ZABLOKOVAT ODESLANOU NABÍDKU (N43, 24. 9. 2026).
     * Příchozí zakázka prošla `importZakazka`, uložená verze je v úložišti
     * ve starém tvaru — porovnává se proto s KOPIÍ uložené verze, která
     * prošla toutéž migrací a očistou (výš). Zapisuje se dál jen `zak`. */
    for (const sv of (staraPorovnani.varianty || [])) {
      if (!zamcena(sv)) continue;
      const nv = (zak.varianty || []).find(v => v && v.id === sv.id);
      /* Pole krycího listu mimo cenovou nabídku se smějí doplňovat (J. V.
       * 14. 10. 2026, zamekDataPorovnani v zamek.js) — zámek se bere
       * z ULOŽENÉ verze (sv), takže si ho klient nemůže povolit sám. */
      const porovnej = typeof globalThis.zamekDataPorovnani === 'function'
        ? d => globalThis.zamekDataPorovnani(d, sv) : d => JSON.stringify(d);
      if (nv && porovnej(nv.data) !== porovnej(sv.data)) {
        /* #555: KTERÁ varianta a KDE (první rozdílná cesta, bez hodnot) —
         * „změnila by se data" bez vodítka nikomu nepomohlo. */
        const cesta = typeof globalThis.zamekDataRozdilCesta === 'function'
          ? globalThis.zamekDataRozdilCesta(nv.data, sv.data, sv) : '';
        const cislo = cisloVarianty(stara, sv);
        const kdo = '„' + String(sv.nazev || sv.id || '').slice(0, 80) + '"' + (cislo ? ' (' + cislo + ')' : '');
        const kde = cesta ? ', první rozdíl v datech: ' + cesta : '';
        return odmitni(409, obnova
          ? 'změnila by se data uzamčené (odeslané) nabídky ' + kdo + kde
          : 'Neuloženo: změnila by se data uzamčené (odeslané) nabídky ' + kdo + kde + '. Pokračujte klonem varianty.');
      }
    }
    /* HLAVIČKA ODESLANÉ ZAKÁZKY (Z1, J. V. 22. 10. 2026): název akce
     * a adresa stavby po tisku CN, pole krycích listů v hlavičce po tisku
     * SoD — zámek z ULOŽENÉ verze (zamekZakZmeny v zamek.js, klient hlídá
     * totéž v set()). */
    /* STRANA ZAKÁZKY PO ZÁMKU (B231, J. V. 21. 11. 2026): příznaky jenProj /
     * jenOck se u zakázky se zamčenou variantou nemění — pro žádnou roli
     * (zamekStranaZmena v zamek.js, klient hlídá totéž v set()). Obnova bere
     * zakázku ze zálohy jako doklad. */
    if (!obnova && typeof globalThis.zamekStranaZmena === 'function') {
      const strana = globalThis.zamekStranaZmena(staraPorovnani, zak);
      if (strana) return odmitni(403, 'Neuloženo: ' + strana);
    }
    const zmenyZak = typeof globalThis.zamekZakZmeny === 'function' ? globalThis.zamekZakZmeny(staraPorovnani, zak) : [];
    if (zmenyZak.length)
      return odmitni(409, (obnova ? 'změnila by se hlavička zakázky s odeslanou nabídkou' : 'Neuloženo: zakázka má odeslanou nabídku, a hlavička')
        + ' (' + zmenyZak.map(c => c.replace(/^ZAK\./, '')).join(', ') + ') se už nemění. Pokračujte klonem varianty nebo novou zakázkou.');
    /* Razítka mimo klíč zámku (kdo, popis, šablona, tisky[], odemceni[])
     * se u existujícího zámku berou z uložené verze (B62). */
    ULO.uloZamekRazitkaDrz(stara, zak);
  }
  /* K7-S2 (#508): stopa „zámek byl řídící" (zamek.hlavicka) — server ji doplní
   * sám nad ukládanou i uloženou řídící variantou, klientovi nevěří. */
  if (typeof globalThis.zamekZakHlavickaOznac === 'function') globalThis.zamekZakHlavickaOznac(zak, stara ? staraPorovnani : null);
  /* Záznam tisku SoD (K6-K4): otisk objednaných a cenu díla u NOVĚ připsaného
   * tisku `sod` spočítá server sám (klient dodá jen měnu dokumentu). Obnova
   * z otisku záznamy přebírá; ze souboru se počítají znovu (B98). */
  if (globalThis.objSodZaznamyServer && (!obnova || zeSouboru)) globalThis.objSodZaznamyServer(stara, zak, JEKLY);

  /* ČÍSLO PRODANÉ NABÍDKY NEMĚNÍ NIKDO (CN #727 bod 5, J. V. 23. 11. 2026):
   * ani administrátor — cesta ven je odemknout prodej. Obnova nese prodej
   * i číslo ze zálohy (doklad) a hlídá ji B56 níž, proto se přeskakuje. */
  if (!obnova && typeof globalThis.zamekCisloProdaneZmena === 'function') {
    const d = globalThis.zamekCisloProdaneZmena(staraPorovnani, zak);
    if (d) return odmitni(403, veta(d));
  }

  /* ČÍSLO ODESLANÉ NABÍDKY MĚNÍ JEN ADMINISTRÁTOR (B56): zámek nese číslo
   * z okamžiku odeslání. Zámek od #320 se hlídá celý (cisloPapir), starší
   * jen v základu čísla. Administrátorovi uložení razítko srovná; obnova
   * nic nepřepisuje a zakázku přeskočí. */
  const jineCislo = [];
  for (const v of (zak.varianty || [])) {
    if (!zamcena(v)) continue;
    const bylo = String((v.zamek && v.zamek.cislo) || '');
    if (!bylo) continue;
    /* K58-N1: zámek PROJ podle papíru PROJ; starý zámek PROJ s číslem OCK se toleruje (nemigruje). */
    const ted = String(globalThis.zamekCisloPapir(zak, v, v.zamek.typ) || '');
    const sedi = globalThis.zamekCisloSedi(zak, v);
    if (!sedi) jineCislo.push({ v, bylo, ted });
  }
  /* OP30 (#853): varianta odemčená k opravě v lhůtě drží číslo odemčené nabídky
   * (op30CisloZmena) — jiné číslo smí jen administrátor (jako B56). */
  if (!obnova && relace.role !== 'Administrátor' && typeof globalThis.op30CisloZmena === 'function') {
    for (const v of (zak.varianty || [])) {
      const d = v ? globalThis.op30CisloZmena(zak, v) : '';
      if (d) return odmitni(403, 'Neuloženo: ' + d + '. Číslo smí změnit jen administrátor.');
    }
  }
  if (jineCislo.length) {
    if (obnova)
      return odmitni(409, 'odeslaná (uzamčená) nabídka nese jiné číslo (' + jineCislo[0].bylo + ') než údaje zakázky ('
        + jineCislo[0].ted + ') — obnova číslo nepřepisuje');
    if (relace.role !== 'Administrátor')
      return odmitni(403, 'Neuloženo: zakázka má odeslanou (uzamčenou) nabídku '
        + 'číslo ' + jineCislo[0].bylo + ', takže číslo smí změnit jen administrátor. '
        + 'Požádejte ho o opravu — změna se zapisuje do protokolu zakázky.');
    for (const x of jineCislo) x.v.zamek.cislo = x.ted;
  }

  /* Rozhodnutí o slevě (B2) hlídá SCHV.schvalovaniServerKontrola proti
   * stropům z programu a roli z relace; razítka píše server. V obnově se
   * posuzuje kopie — razítka v záloze jsou doklad a zůstávají. */
  const cil = obnova ? JSON.parse(JSON.stringify(zak)) : zak;
  /* SM8 #864: pod mezí marže rozhoduje jen vedení — mez počítá server jádrem. */
  const podMez = (v, cast) => SCHV.schvalovaniMezCasti(v, JEKLY, cast, slevyNast);
  const rozhodnuti = SCHV.schvalovaniServerKontrola(staraPorovnani, cil, relace, slevyNast, podMez, { obnova });
  /* Revize SM8 D1: tisk (nový zámek) se slevou, kterou schválení už nekryje → 409, nic se neuloží. */
  if (!rozhodnuti.ok) return odmitni(rozhodnuti.status || 403, veta(rozhodnuti.chyba));
  /* Minimální marže u platné slevy (#341, B71): strop role nestačí, marži
   * přepočítá server týmž jádrem jako prohlížeč. */
  const marze = SCHV.schvalovaniServerMarze(staraPorovnani, zak, JEKLY, slevyNast);
  if (!marze.ok) return odmitni(403, veta(marze.chyba));
  /* Cenová výjimka varianty (13. 10. 2026, src/vyjimky.js): rozhodnutí
   * smí jen nadřízený, razítka a otisk píše server; bez práva se platné
   * rozhodnutí nepřepíše. Obnova bere záznam ze zálohy jako doklad. */
  if (!obnova) {
    const vyj = globalThis.vyjimkyServerKontrola(staraPorovnani, zak, relace,
      { matice: ctx.matice, program: ctx.program, zamcenaDriv, jekly: JEKLY });
    if (!vyj.ok) return odmitni(vyj.status || 403, veta(vyj.chyba));
  }
  /* Ruční cena položky s potvrzením (#561, J. V. 4. 11. 2026, src/rucni_ceny.js):
   * tvar záznamů, hodnota = ceník varianty, razítko „kdo a kdy" z relace
   * (klientskému se nevěří). V obnově je záznam doklad ze zálohy — jen tvar. */
  if (typeof globalThis.rucniCenyServer === 'function') {
    const rc = globalThis.rucniCenyServer(staraPorovnani, zak, relace, { program: ctx.program, zamcenaDriv, obnova });
    if (!rc.ok) return odmitni(rc.status || 400, veta(rc.chyba));
  }

  if (!obnova && stara && typeof globalThis.poznamkySmiPsat === 'function') {
    /* INTERNÍ POZNÁMKY K ZAKÁZCE (IK, J. V. 4. 11. 2026): píše každý, kdo smí
     * upravovat zakázku (autor, vedoucí, administrátor — zamekCteniSmiOdemknout),
     * a to VŽDY: zámek odeslané nabídky, SoD ani Prodáno je neblokují (pole
     * leží na zakázce mimo data variant a mimo hlídané cesty hlavičky Z1).
     * Kdo zakázku jen čte, je změnit nesmí. Porovnává se text, který pole
     * ukazuje (i odvozený ze starších poznámek), aby první zápis téhož textu
     * nebyl změnou. Autor z ULOŽENÉ verze, ne z těla požadavku. */
    const ptext = x => (typeof globalThis.poznamkyPoleText === 'function')
      ? String(globalThis.poznamkyPoleText(x) || '') : String((x && x.poznamkyText) || '');
    if (ptext(zak) !== ptext(stara) && !globalThis.poznamkySmiPsat(stara, relace))
      return odmitni(403, 'Neuloženo: interní poznámky k zakázce smí upravovat jen ten, kdo smí upravovat zakázku '
        + '(její autor, vedoucí nebo administrátor).');
  }

  if (!obnova) {
    /* Autor: nová zakázka dostane autora z relace (cizího smí ponechat jen
     * administrátor — obnova ze souboru); u existující je autor ten
     * z uložené verze, z těla požadavku se nebere (B13, B73). */
    if (!stara) {
      if (!zak.autor || zak.autor === relace.email || relace.role !== 'Administrátor')
        zak.autor = relace.email;
    } else {
      zak.autor = stara.autor || relace.email;
    }
    zak.upravil = relace.email;
    /* Jméno do razítka „kdo naposledy uložil" (P7 / K16-N87) — z relace, ne
     * od klienta; kolize verzí ho pak ukáže místo e-mailu. V obnově zůstává
     * razítko ze zálohy jako ostatní. */
    if (relace.jmeno) zak.upravilJmeno = String(relace.jmeno); else delete zak.upravilJmeno;
  }

  /* Zámky: u zámku, který už v uložené verzi byl, se razítko ověření
   * převezme z ní (klientské se zahodí, B59). NOVÝ zámek při uložení musí
   * nést číslo z papíru (B61), `kdo` z relace (B13) a server mu výsledek
   * ověří (B59). V obnově je zámek ze zálohy doklad: číslo se nehlídá
   * (zámky před #320 značku nemají), `kdo` zůstává, ověření se doplní jen
   * tam, kde chybí. */
  const sporne = [];
  for (const v of (zak.varianty || [])) {
    if (!v || !v.zamek || !v.zamek.zamceno) continue;
    const sv = stara ? (stara.varianty || []).find(x => x && x.id === v.id) : null;
    if (sv && sv.zamek && sv.zamek.zamceno) {                   // zámek už byl — nesahat
      if (sv.zamek.overeni) v.zamek.overeni = sv.zamek.overeni;
      else delete v.zamek.overeni;
      /* DOTISK DOKUMENTU JINÉ STRANY (revize #398, N4). K uloženému zámku
       * smí klient připsat tisk (uloZamekRazitkaDrz drží začátek `tisky`
       * a nové připojí). Zámek nabídky PROJ z nulových rozměrů OCK nebo
       * z ceníku bez cen OCK projde (posuzuje se jen strana PROJ) — a dotisk
       * nabídky OCK by pak zábrany strany OCK obešel. Nová strana z dotisku
       * se proto posoudí jako nový zámek. */
      if (!obnova) {
        const strana = (t) => (typeof globalThis.kontrolyDokumentStrana === 'function' ? globalThis.kontrolyDokumentStrana(t) : '') || '?';
        const stareTisky = [sv.zamek.typ].concat((Array.isArray(sv.zamek.tisky) ? sv.zamek.tisky : []).map(t => t && t.typ));
        const stareStrany = new Set(stareTisky.map(strana));
        const pripsane = (Array.isArray(v.zamek.tisky) ? v.zamek.tisky : []).slice(Array.isArray(sv.zamek.tisky) ? sv.zamek.tisky.length : 0)
          .map(t => t && t.typ);
        /* P6 (D6d): nový dotisk dokumentu vyřazené strany se nepustí — ani
         * do zámku, který tu stranu nese z doby před změnou. */
        const vyrDotisk = zamekVyrazenaStranaProblem(zak, pripsane);
        if (vyrDotisk) return odmitni(403, 'Neuloženo: dotisk dokumentu odeslané nabídky — ' + vyrDotisk + '.');
        const nove = pripsane.filter(t => !stareStrany.has(strana(t)));
        if (nove.length) {
          const pseudo = Object.assign({}, v, { zamek: { typ: nove[0], tisky: nove.map(typ => ({ typ })) } });
          const cenaDotisk = zamekNovyCenaProblem(zak, pseudo, relace, ctx.matice, JEKLY, ctx.program);
          if (cenaDotisk) return odmitni(403, 'Neuloženo: dotisk dokumentu odeslané nabídky — ' + cenaDotisk + '.');
          const rozmerDotisk = zamekNovyRozmeryProblem(zak, pseudo, ULO);
          if (rozmerDotisk.length)
            return odmitni(400, 'Neuloženo: dotisk dokumentu odeslané nabídky nese ' + ULO.uloIdProblemyText(rozmerDotisk)
              + '. Pokračujte klonem varianty.');
          /* B153 (audit 15. 10. 2026): strana vyřazená při zámku (jenProj /
           * jenOck) se na cenovou výjimku ani marži slevy neposuzovala — po
           * vypnutí příznaku by dotiskem odešla bez schválení. Nová strana
           * se proto posoudí i tady (data zamčené varianty se už nezmění,
           * takže schválení muselo vzniknout před zámkem). */
          const noveStrany = [...new Set(nove.map(strana))];
          /* B231: i nepotvrzená ruční cena (dřív jen u nového zámku) — strana
           * vyřazená při zámku z doby před B231 by jinak dotiskem odešla bez potvrzení. */
          if ((noveStrany.includes('ock') || noveStrany.includes('?')) && typeof globalThis.rucniCenyZamekProblem === 'function') {
            const rcDotisk = globalThis.rucniCenyZamekProblem(zak, pseudo);
            if (rcDotisk) return odmitni(403, 'Neuloženo: dotisk dokumentu odeslané nabídky — ' + rcDotisk + '.');
          }
          const vyjDotisk = globalThis.vyjimkyZamekProblem(zak, pseudo, relace,
            { matice: ctx.matice, program: ctx.program, strany: noveStrany, jekly: JEKLY });
          if (vyjDotisk) return odmitni(403, 'Neuloženo: dotisk dokumentu odeslané nabídky — ' + vyjDotisk + '. Pokračujte klonem varianty.');
          for (const cast of ['ock', 'proj']) {
            if (!noveStrany.includes(cast) && !noveStrany.includes('?')) continue;
            const marzeDotisk = SCHV.schvalovaniMarzeCasti(v, JEKLY, cast, slevyNast);
            if (marzeDotisk) return odmitni(403, 'Neuloženo: dotisk dokumentu odeslané nabídky — ' + marzeDotisk + ' Pokračujte klonem varianty.');
          }
        }
      }
      continue;
    }
    if (obnova) {
      /* Ze souboru se ověření počítá VŽDY znovu (B98) — podvržená „shoda" na
       * jméno jiného správce by jinak prošla. Nesouhlas se zapíše, jak je
       * („nesouhlasi"), a obnova ho ohlásí v náhledu (sporne). Z otisku se
       * doplní jen tam, kde chybí. */
      /* Razítko přijetí (K40-S1): z otisku se přebírá (doklad, jen platný tvar),
       * ze souboru se zahodí (otázka 3a) — zámek se pak chová jako starší (mez z `kdy`). */
      if (zeSouboru || !(typeof v.zamek.prijato === 'string' && globalThis.zamekKdyProblem
        && !globalThis.zamekKdyProblem(v.zamek.prijato, Date.parse(v.zamek.prijato)))) delete v.zamek.prijato;
      /* DT #745: datum nabídky z otisku i ze souboru jen platné vůči `kdy` (doklad papíru). */
      if (v.zamek.datumNabidky !== undefined && typeof globalThis.zamekDatumNabidkyProblem === 'function'
        && globalThis.zamekDatumNabidkyProblem(v.zamek.datumNabidky, v.zamek.kdy)) delete v.zamek.datumNabidky;
      /* PDE #830: jazyk a měna odeslané nabídky — jen platný tvar, měna z jazyka. */
      if (typeof globalThis.zamekJazykServer === 'function') globalThis.zamekJazykServer(v);
      if (zeSouboru || !v.zamek.overeni) {
        const ov = globalThis.zamekOvereni(v, JEKLY, verzeServeru);
        if (ov) v.zamek.overeni = ov; else if (zeSouboru) delete v.zamek.overeni;
        if (zeSouboru && ov && ov.stav !== 'shoda') sporne.push({ cislo: v.zamek.cislo || cisloVarianty(zak, v), ov });
      }
      continue;
    }
    /* Čas nového zámku (K7-S5): tvar ISO, ne v budoucnosti, ne starší než 400 dní. */
    const kdyProblem = globalThis.zamekKdyProblem ? globalThis.zamekKdyProblem(v.zamek.kdy) : '';
    if (kdyProblem) return odmitni(400, 'Neuloženo: ' + kdyProblem + '. Obnovte stránku (Ctrl+F5) a nabídku vytiskněte znovu.');
    /* DT #745: den na papíře odeslané nabídky — platný den, ne po odeslání a nejvýš
     * týden před ním (náhled otevřený přes půlnoc). Jinak den odeslání v Praze;
     * chybí-li (starší klient), zůstane chybět a dotisk tiskne datum založení. */
    if (v.zamek.datumNabidky !== undefined && typeof globalThis.zamekDatumNabidkyProblem === 'function'
      && globalThis.zamekDatumNabidkyProblem(v.zamek.datumNabidky, v.zamek.kdy))
      v.zamek.datumNabidky = globalThis.zamekDenPraha(Date.parse(v.zamek.kdy));
    /* PDE #830: jazyk prvního tisku cenové nabídky — klient říká jen jazyk; měnu
     * odvodí server, neplatný tvar, jiný dokument nebo eura bez kurzu = bez údaje (CZK). */
    if (typeof globalThis.zamekJazykServer === 'function') globalThis.zamekJazykServer(v);
    /* K58-N1: číslo z papíru podle dokumentu (PROJ = projCisloNabidky); starý klient
     * s číslem OCK u zámku PROJ se toleruje (J. V. 25. 11. 2026). */
    const cisloMaBy = String(globalThis.zamekCisloPapir(zak, v, v.zamek.typ) || '');
    /* Revize OP30 R2: nový zámek po opravě v lhůtě nese TOTÉŽ číslo jako odemčená
     * nabídka (op30CisloZmena nad kopií bez zámku) — i když se v témže uložení
     * mění přípona a zamyká. Administrátor smí (jako B56). */
    if (relace.role !== 'Administrátor' && typeof globalThis.op30CisloZmena === 'function') {
      const d30 = globalThis.op30CisloZmena(zak, Object.assign({}, v, { zamek: null }));
      if (d30) return odmitni(403, 'Neuloženo: ' + d30 + '. Číslo smí změnit jen administrátor.');
      /* Dorevize OP30 D1: nový zámek nesmí nést číslo, které už nese jiná varianta téže
       * zakázky — její aktuální zámek nebo zámek v záznamu opravy (op30). Jinak by druhá
       * varianta s toutéž příponou, rovnou zamčená, obnovila lhůtu. */
      const cisloNove = String(v.zamek.cislo || '');
      const jinaNese = cisloNove && [].concat((stara && stara.varianty) || [], zak.varianty || []).some(w => w && w.id !== v.id
        && ((w.zamek && w.zamek.zamceno && String(w.zamek.cislo || '') === cisloNove)
          || (Array.isArray(w.odemceni) && w.odemceni.some(o => o && o.op30 === true && o.zamek && String(o.zamek.cislo || '') === cisloNove))));
      if (jinaNese)
        return odmitni(403, 'Neuloženo: číslo nabídky ' + cisloNove + ' už nese jiná varianta této zakázky (odeslaná nebo opravená v lhůtě) — '
          + 'nová odeslaná nabídka musí mít vlastní číslo. Pokračujte klonem varianty.');
    }
    if (v.zamek.cisloPapir !== true || !globalThis.zamekCisloSedi(zak, v))
      return odmitni(409, 'Neuloženo: nová odeslaná (uzamčená) nabídka nese jiné číslo ('
        + (v.zamek.cislo || 'prázdné') + '), než dávají údaje zakázky (' + (cisloMaBy || 'prázdné')
        + '). Obnovte stránku (Ctrl+F5) a nabídku vytiskněte znovu.');
    /* SNÍMEK ODESLANÉ NABÍDKY (Z1): krycí listy a sazby DPH, ze kterých tiskne
     * dotisk CN. Klíčové pole zámku server nepřepisuje (klient by pak u příštího
     * uložení narazil na rozdíl klíče), proto ho OVĚŘÍ proti ukládaným datům.
     * Zámek bez snímku (starší klient) se bere jako zámek před Z1 — pole
     * nabídky pak zůstávají zmrazená celá. */
    if (v.zamek.snimek != null && typeof globalThis.zamekSnimekSpocti === 'function'
      && JSON.stringify(v.zamek.snimek) !== JSON.stringify(globalThis.zamekSnimekSpocti(v)))
      return odmitni(409, 'Neuloženo: snímek podmínek nové odeslané nabídky nesedí s daty varianty. '
        /* K7-K4: „vytiskněte znovu" u lokálně zamčené varianty nejde — cesta
         * ven vede přes verzi ze serveru (bez neuloženého tisku). */
        /* MD N2 (#778): stránka načtená před nasazením počítá snímek postaru —
         * bez obnovení stránky by se 409 opakovala. */
        + 'Obnovte stránku (Ctrl+F5), otevřete zakázku znovu ze serveru (Přehled cenových nabídek; neuložený tisk se tím zahodí) '
        + 'a nabídku vytiskněte znovu.');
    /* P6 (D6g): nový zámek dokumentu vyřazené strany se nepustí. */
    const vyrProblem = zamekVyrazenaStranaProblem(zak, [v.zamek.typ].concat((Array.isArray(v.zamek.tisky) ? v.zamek.tisky : []).map(t => t && t.typ)));
    if (vyrProblem) return odmitni(403, 'Neuloženo: ' + vyrProblem + '.');
    const cenaProblem = zamekNovyCenaProblem(zak, v, relace, ctx.matice, JEKLY, ctx.program);
    if (cenaProblem) return odmitni(403, 'Neuloženo: ' + cenaProblem + '.');
    /* Směs ceníku nebo pás „jiné" pod ceníkovou sazbou u role bez práva
     * ceníku — nový zámek jen s platným schválením (13. 10. 2026). */
    const vyjProblem = globalThis.vyjimkyZamekProblem(zak, v, relace, { matice: ctx.matice, program: ctx.program, jekly: JEKLY });
    if (vyjProblem) return odmitni(403, 'Neuloženo: ' + vyjProblem + '.');
    /* Nepotvrzená ruční cena položky (#561) — zrcadlo zábrany
     * rucniCenaNepotvrzena; platí pro každého, i administrátora. */
    const rcProblem = typeof globalThis.rucniCenyZamekProblem === 'function' ? globalThis.rucniCenyZamekProblem(zak, v) : '';
    if (rcProblem) return odmitni(403, 'Neuloženo: ' + rcProblem + '.');
    /* Nový zámek strany OCK z nulového nebo nevyplněného rozměru (B137) —
     * zrcadlo zábrany „rozmery"; platí pro každého, i administrátora
     * (zábranu v prohlížeči nepřekročí ani on). */
    const rozmerProblem = zamekNovyRozmeryProblem(zak, v, ULO);
    if (rozmerProblem.length)
      return odmitni(400, 'Neuloženo: odeslaná nabídka nese ' + ULO.uloIdProblemyText(rozmerProblem)
        + '. Doplňte rozměry šachty a nabídku vytiskněte znovu.');
    v.zamek.kdo = razitkoKdo(relace);   // B95
    /* B231: stav příznaků strany v okamžiku zámku (doklad; píše jen server). */
    if (typeof globalThis.zamekStranaSnimek === 'function') v.zamek.strana = globalThis.zamekStranaSnimek(zak);
    /* #665: blok „Vypracoval" odeslané nabídky = profil účtu z RELACE (ne od
     * klienta); dál ho drží uloZamekRazitkaDrz. Bez e-mailu klíč pryč. */
    { const zs = typeof globalThis.zamekZpracovatelSnimek === 'function' ? globalThis.zamekZpracovatelSnimek(relace) : null;
      /* #665 (RJ, J. V. 22. 11. 2026): otisk zmrazené kopie skenu podpisu
       * (připraví functions/zakazky.mjs z úložiště podpisů, ne klient). */
      if (zs && /^[0-9a-f]{32}$/.test(String(ctx.podpisOtisk || ''))) zs.podpisOtisk = ctx.podpisOtisk;
      if (zs) v.zamek.zpracovatel = zs; else delete v.zamek.zpracovatel; }
    /* K40-S1 (#580): čas PRVNÍHO přijetí zámku serverem — dolní mez data
     * prodeje; příchozí hodnota se zahodí (píše ho jen server). */
    v.zamek.prijato = tedServer;
    /* Nový zámek se ověřuje přísně (B119): nespárovaný řádek zmrazeného
     * výsledku je rozdíl a jádro nese i součty příplatků a volitelných —
     * vždy, bez ohledu na verzi, kterou výsledek uvádí (tu posílá klient). */
    const ov = globalThis.zamekOvereni(v, JEKLY, verzeServeru, undefined, { prisne: true });
    /* RJ (#704-2, J. V. 22. 11. 2026; mez B232): nový zámek, jehož zmrazený výsledek
     * NESOUHLASÍ s výpočtem serveru, se ODMÍTNE (409) — dřív se uložil s razítkem
     * „nesouhlasi" a jen varoval (B59). Typicky stránka se starším jádrem po
     * nasazení: rada obnovit stránku a vytisknout znovu. Tolerance P6 platí dál
     * (poctivý výsledek s textem či příznakem navíc = „shoda"); „chyba" (server
     * nepřepočítal) dál jen varuje. Obnova (výše) se nemění. */
    if (ov && ov.stav === 'nesouhlasi')
      return odmitni(409, globalThis.zamekNesouhlasiText(v.zamek.cislo || cisloMaBy, ov), 'zamekNesouhlasi');
    if (ov) v.zamek.overeni = ov; else delete v.zamek.overeni;
    if (ov && ov.stav !== 'shoda') sporne.push({ cislo: v.zamek.cislo || cisloMaBy, ov });
  }

  /* VZ-E3 (#602, revize E0 N6): `platna` dalších zákazníků = poslední odeslaná
   * nabídka ze zámků — až po držení razítek (uloZamekRazitkaDrz), klientovi
   * se nevěří. Obnova z otisku ji bere ze zálohy. */
  if (!(obnova && !zeSouboru) && typeof globalThis.vzPlatnaPrepocti === 'function') globalThis.vzPlatnaPrepocti(zak);

  if (!obnova) {
    /* Jméno obchodníka do rejstříku: z RELACE, ne od klienta (21. 8. 2026);
     * u cizí zakázky z uložené verze (B73). */
    if (zak.autor === relace.email && relace.jmeno) zak.autorJmeno = relace.jmeno;
    else if (stara && stara.autor === zak.autor) {
      if (stara.autorJmeno) zak.autorJmeno = stara.autorJmeno; else delete zak.autorJmeno;
    } else if (relace.role !== 'Administrátor') delete zak.autorJmeno;
  }

  /* #857 PN1: spouštěče při uložení (tisk / prodej bez dealu, odvozené po 30 min,
   * zastaralé) — až po všech kontrolách, nad hotovou zakázkou. Nikdy nebrzdí (P1). */
  if (!obnova && ctx.pn) pdNeprenesPriUlozeni(stara, zak, relace, ctx.pn, pnVolba);

  return { ok: true, zak, sporne };
}
