/* ============================================================
 * DATA ZE SESTAVENÍ – poznávací značka a text varování (#40)
 *
 * Od chvíle, kdy ze zdrojového kódu zmizely skutečné ceny a firemní
 * údaje (kvůli zálohování na GitHub), nese sestavení aplikace jen
 * náhradu za ně. Nebezpečné by bylo jediné – kdyby si někdo takového
 * výpočtu nevšiml a poslal ho zákazníkovi.
 *
 * Proto značka. Každý objekt, který není ostrý, má klíč `ukazkove: true`.
 * Nikdo ji nemusí mazat: skutečná data ze složky se nahrávají přes
 * konfigNahradVMiste(), který nejdřív zahodí celý obsah cílového objektu –
 * a protože skutečný `_program.json` ani `_nastaveni.json` klíč `ukazkove`
 * nemá, značka zmizí sama.
 *
 * ZMĚNA 30. 7. 2026 – ceníky v sestavení jsou PRÁZDNÉ, ne ukázkové.
 * Do té doby nesl `engine.js` vzorek s kulatými čísly, aby se dala
 * aplikace předvést i bez připojené složky. Zadání to ruší:
 *
 *   „Ukázkový ceník z aplikace prostě vymaž. S tím nabídka ven jít nesmí
 *    za žádnou cenu. Buď se z databáze natáhne ostrý ceník, anebo svítí
 *    všude nuly a není z čeho počítat."
 *
 * Takový ceník nese navíc klíč `prazdny: true` a chová se jinak než
 * ostatní vymyšlená data: firemní údaje ze sestavení jsou pořád jen
 * varování (nabídka s cizí adresou v hlavičce je opravitelná chyba),
 * ale ceník bez cen dokument BLOKUJE. Je to jediná výjimka z pravidla
 * „nic se neblokuje natvrdo" (KONTROLY_UROVEN = 2) a je udělená
 * výslovně – nulová cena není nabídka, je to omyl, který se nedá poslat
 * ani omylem.
 *
 * Čte se ze VŠECH ceníků, které jsou zrovna v ruce – tedy i z ceníku
 * varianty, ne jen z DEFAULT_CENIK. Ceník varianty je zmrazená kopie
 * (zakazka.js), takže varianta spočítaná bez ceníku si značku nese
 * s sebou. To je záměr: špatná je ta varianta, ne stav aplikace.
 *
 * OPRAVA 31. 7. 2026 – značka jde s čísly. Dokud se přepočet varianty staral
 * jen o ceny a značku nechával být, zůstala varianta označená i potom, co do ní
 * přišly ostré ceny ze složky: na obrazovce skutečné částky, a přes ně červená
 * lišta „není z čeho počítat" a zablokovaný dokument. Značku proto srovnává
 * ukazkoveSrovnejZnacku() vždy tam, kde se ceny přepisují (cenik_stari.js).
 *
 * Modul je čistá logika bez DOM – lišta je v ui/ukazkove_ui.js.
 * ============================================================ */

const UKAZKOVE_KLIC = 'ukazkove';
const PRAZDNY_KLIC = 'prazdny';

/* Nese objekt značku dat, která nejsou ostrá? */
function ukazkoveJe(o) {
  return !!(o && typeof o === 'object' && o[UKAZKOVE_KLIC]);
}

/* Je to prázdný ceník ze sestavení – samé nuly, není z čeho počítat? */
function ukazkovePrazdny(o) {
  return !!(o && typeof o === 'object' && o[PRAZDNY_KLIC]);
}

/* Odstraní značku na místě. Používá se před zápisem do složky: uložit
 * ceník do `_program.json` je vědomé prohlášení, že ceny jsou skutečné. */
function ukazkoveOcisti(o) {
  if (o && typeof o === 'object') { delete o[UKAZKOVE_KLIC]; delete o[PRAZDNY_KLIC]; }
  return o;
}

/* Srovná značku cíle podle zdroje, ze kterého do něj přišla čísla.
 *
 * Značka patří k CENÁM, ne k objektu, ve kterém zrovna leží. Ceník varianty je
 * zmrazená kopie (zakazka.js), takže varianta spočítaná bez připojené složky si
 * nese prázdný ceník i se značkou. Jakmile do ní přepočet zapíše ceny ze
 * skutečného ceníku, musí značka zmizet – jinak aplikace počítá z ostrých čísel
 * a přitom pořád tvrdí „není z čeho počítat": svítí červená lišta a dokument
 * zůstane zablokovaný nad správnou nabídkou. (Hlášeno 31. 7. 2026.)
 *
 * Platí to i opačně: když se varianta vrátí k prázdnému ceníku ze sestavení,
 * značku zase dostane. Souměrnost je tu schválně – jediné pravidlo „značka jde
 * s čísly" se pamatuje líp než dvě výjimky. */
function ukazkoveSrovnejZnacku(cil, zdroj) {
  if (!cil || typeof cil !== 'object') return cil;
  if (ukazkoveJe(zdroj)) cil[UKAZKOVE_KLIC] = true; else delete cil[UKAZKOVE_KLIC];
  if (ukazkovePrazdny(zdroj)) cil[PRAZDNY_KLIC] = true; else delete cil[PRAZDNY_KLIC];
  return cil;
}

/* Je v ceníku aspoň jedna nenulová hodnota? (P2, nálezy N2/N3, 21. 9. 2026.)
 *
 * Vynulovaný ceník ze sestavení pro GitHub má nuly VŠUDE — včetně sazby DPH
 * a stropů slev. Jediné nenulové číslo tedy znamená, že ceny odněkud přišly
 * a prázdný ceník to není. Texty (dodatkové popisy položek) se nepočítají:
 * popis u nulové sazby cenu nedělá. */
/* KLÍČE, KTERÉ NEJSOU CENY (nález N33 revize v22.9.9).
 *
 * Komentář výš počítal s tím, že vynulovaný ceník má nuly VŠUDE „včetně
 * sazby DPH". Sestavení v repozitáři ale nese skutečné sazby DPH (OCK
 * 12 % / 21 % předvolby, PROJ 21 %) — jsou to zákonné sazby, ne firemní
 * data, takže se nenulují. Jediné nenulové číslo tak bylo VŽDYCKY a každý
 * ceník „měl čísla": při každém otevření zakázky se značka prázdného ceníku
 * sundala — u uzamčené varianty natrvalo, i s červenou lištou a zábranou
 * tisku nad nulovými cenami.
 *
 * Za důkaz skutečných cen se proto nepočítají sazby a nastavení: sazba DPH
 * a její předvolby (`dph…`), přirážka (`marze`), procenta (`…Pct`) a kurz.
 * Nic z toho cenu položky neurčuje — ceník samých nul s vyplněnou sazbou
 * DPH je pořád ceník samých nul. */
const UKAZKOVE_NE_CENY = /^(dph.*|marze|kurzEurKc|.*Pct)$/;
function ukazkoveNeniCena(k) { return UKAZKOVE_NE_CENY.test(String(k)); }

/* CENA SE POČÍTÁ JEN V KLÍČÍCH VZORU (B136, audit 12. 10. 2026).
 *
 * Do 12. 10. stačilo k „ceník má ceny" číslo v LIBOVOLNÉM klíči. Ceník
 * sestavení (samé nuly) s volným klíčem `jenZahr: 5`, `popisyJazyky` nebo
 * `rada` tak prošel pojistkou #395 V3 (zamekNovyCenaProblem) — a B112/B113
 * tytéž klíče přeskakují (ULO_CENIK_VOLNE). Vlastní položka za 1 Kč pak
 * určila cenu nabídky (OCK −99,9 %, PROJ −100 %). Teď se číslo počítá jen
 * v klíči, který má vzor — ceník sestavení DEFAULT_CENIK / DEFAULT_CENIK_PROJ
 * (`vzor`; bez něj sjednocení obou, jsou-li k dispozici). Jádro jiné klíče
 * jako cenu nečte. */
function ukazkoveVzor() {
  const g = (n) => (typeof globalThis !== 'undefined' && globalThis[n]) || null;
  let oc = (typeof DEFAULT_CENIK !== 'undefined') ? DEFAULT_CENIK : g('DEFAULT_CENIK');
  let pc = (typeof DEFAULT_CENIK_PROJ !== 'undefined') ? DEFAULT_CENIK_PROJ : g('DEFAULT_CENIK_PROJ');
  if ((!oc || !pc) && typeof require === 'function') {
    try { oc = oc || require('./engine.js').DEFAULT_CENIK; } catch (e) { /* nic */ }
    try { pc = pc || require('./engine_proj.js').DEFAULT_CENIK_PROJ; } catch (e) { /* nic */ }
  }
  if (!oc && !pc) return null;
  return Object.assign({}, pc || {}, oc || {});
}
function ukazkoveMaCisla(o, vzor) {
  if (!o || typeof o !== 'object') return false;
  const vz = vzor === undefined ? ukazkoveVzor() : vzor;
  return Object.keys(o).some(k => {
    if (k === UKAZKOVE_KLIC || k === PRAZDNY_KLIC || k === 'popisy') return false;
    if (ukazkoveNeniCena(k)) return false;
    if (vz && !Object.prototype.hasOwnProperty.call(vz, k)) return false;   // volný klíč (B136)
    const h = o[k];
    if (typeof h === 'number') return isFinite(h) && h !== 0;
    if (h && typeof h === 'object') {
      if (!vz) return ukazkoveMaCisla(h, null);
      const vk = vz[k];
      return !!vk && typeof vk === 'object' && ukazkoveMaCisla(h, vk);
    }
    return false;
  });
}

/* Srovnání značky podle SKUTEČNÉHO OBSAHU ceníku (P2, nálezy N2/N3).
 *
 * `ukazkoveSrovnejZnacku` výš umí srovnat cíl podle ZDROJE, ze kterého čísla
 * přišla. To ale nestačí tam, kde žádný zdroj není: uzamčená varianta se při
 * otevření zakázky schválně nepřepočítává, takže chybnou značku, kterou jí
 * kdysi vtiskl server, nemá co smazat. Zůstala tam napořád a vypínala tisk
 * nabídky u zakázek, které ceník mají (ostré 0383 a 377).
 *
 * ZÁMĚRNĚ JEN ODEBÍRÁ, NIKDY NEPŘIDÁVÁ. Nenulové ceny dokazují, že ceník
 * prázdný ani ze sestavení není — to je tvrdý fakt a značka se smí zahodit.
 * Opačný směr by byl dohad: ceník samých nul může být rozdělaná práce, a
 * kdyby mu tahle funkce značku přidala, vypnula by tisk u zakázky, která
 * dnes funguje. Opravovat se má nález, ne zavádět nový.
 *
 * Vrací true, když se něco změnilo (volající pak ví, že má překreslit). */
function ukazkoveSrovnejSObsahem(o) {
  if (!o || typeof o !== 'object') return false;
  if (!ukazkoveMaCisla(o)) return false;
  const melo = ukazkoveJe(o) || ukazkovePrazdny(o);
  if (!melo) return false;
  ukazkoveOcisti(o);
  return true;
}

/* Kopie bez značky – tam, kde se originál přepsat nesmí. */
function ukazkoveBez(o) {
  if (!o || typeof o !== 'object') return o;
  const k = JSON.parse(JSON.stringify(o));
  delete k[UKAZKOVE_KLIC];
  delete k[PRAZDNY_KLIC];
  return k;
}

/* Stav pro celou aplikaci.
 * ctx = { cenik, cenikProj, firma, slevy } – co je k dispozici, to se
 * podívá; chybějící oddíl se nepočítá za čistý ani za vymyšlený. */
function ukazkoveStav(ctx) {
  ctx = ctx || {};
  const kde = [];
  if (ukazkoveJe(ctx.cenik)) kde.push('ceník OCK');
  if (ukazkoveJe(ctx.cenikProj)) kde.push('ceník projekce');
  if (ukazkoveJe(ctx.slevy)) kde.push('slevová politika');
  if (ukazkoveJe(ctx.firma)) kde.push('firemní údaje');
  const ceny = ukazkoveJe(ctx.cenik) || ukazkoveJe(ctx.cenikProj) || ukazkoveJe(ctx.slevy);
  const udaje = ukazkoveJe(ctx.firma);
  /* Prázdný ceník je horší případ než vymyšlený: nulami se nedá počítat.
   * Sleduje se zvlášť, protože jen on blokuje dokumenty. */
  const prazdneKde = [];
  if (ukazkovePrazdny(ctx.cenik)) prazdneKde.push('ceník OCK');
  if (ukazkovePrazdny(ctx.cenikProj)) prazdneKde.push('ceník projekce');
  return { jsou: kde.length > 0, ceny, udaje, kde,
           prazdne: prazdneKde.length > 0, prazdneKde };
}

/* Věta do lišty. Rozlišuje případy, protože každý znamená jinou práci:
 * chybí ceník úplně, jsou vymyšlené ceny, chybí firemní údaje. */
function ukazkoveText(stav, pripojeni, jmeno, bezSlozky) {
  if (!stav || !stav.jsou) return '';
  const co = stav.prazdne
    ? (stav.udaje
        ? 'Ceník není nahraný a firemní údaje nejsou skutečné.'
        : 'Ceník není nahraný – všude svítí nuly a není z čeho počítat.')
    : (stav.ceny && stav.udaje
        ? 'Ceny i firemní údaje jsou ukázkové, ne skutečné.'
        : (stav.ceny ? 'Ceny jsou ukázkové, ne skutečné.'
                     : 'Firemní údaje jsou ukázkové, ne skutečné.'));
  /* Bez složky (od 18. 8. 2026 pro všechny — #150) se rada volí podle toho,
   * co je opravdu špatně: zveřejnění ceníku nepomůže, když ceny sedí a
   * ukázkové jsou jen firemní údaje — ty se doplňují v Nastavení → Firma. */
  if (bezSlozky && !stav.prazdne && !stav.ceny)
    return co + ' Skutečné firemní údaje doplňuje administrátor v Nastavení → Firemní údaje.';
  return co + ' ' + ukazkoveKudy(pripojeni, jmeno, bezSlozky);
}

/* Druhá věta lišty: kudy ven. Liší se podle toho, co je opravdu potřeba
 * udělat – „připojte složku" je zbytečně velký úkol pro někoho, komu
 * prohlížeč jen po restartu zapomněl právo k zápisu do složky, kterou už
 * jednou vybral. */
function ukazkoveKudy(pripojeni, jmeno, bezSlozky) {
  /* Běžný uživatel (obchodník, vedoucí) složku _DB nemapuje – ceník mu chodí
   * z online databáze a zveřejňuje ho tam administrátor (zadání 4. 8. 2026:
   * „Přihlásil jsem se jako nový uživatel (obchodník) a přesto to po mně chce
   * připojit databázi."). Poslat ho pro složku na disku je slepá ulička:
   * nemá k ní přístup a chyba není u něj. Řekneme mu tedy jedinou větu,
   * se kterou se dá něco dělat – ozvat se administrátorovi. */
  if (bezSlozky)
    return 'Platný ceník zveřejňuje do online databáze administrátor. '
      + 'Požádejte ho o zveřejnění – hodnoty se pak načtou samy.';
  if (pripojeni === 'znovu')
    return 'Skutečná data leží ve složce „' + (jmeno || '_DB') + '", ale prohlížeč '
      + 'k ní po restartu zapomněl přístup. Vraťte ho tlačítkem vpravo '
      + 'a hodnoty se načtou samy.';
  if (pripojeni === 'vybrat')
    return 'Skutečná data leží ve složce _DB. Připojte ji tlačítkem vpravo '
      + '(nebo v Nastavení → Úložiště) a hodnoty se načtou samy.';
  return 'Skutečná data leží ve složce _DB. Připojte složku '
    + '(Nastavení → Úložiště) a hodnoty se načtou samy.';
}

/* Má lišta nabídnout tlačítko, a jaké?
 *   ''       – nemá (prohlížeč složky neumí, nebo složka běží a lišta
 *              svítí kvůli něčemu jinému, třeba zmrazenému ceníku varianty)
 *   'znovu'  – složku už uživatel jednou vybral, chybí jen právo zápisu
 *   'vybrat' – žádná složka není, je potřeba ji najít
 * Je to tady, a ne v UI, aby se dalo otestovat bez prohlížeče. */
function ukazkovePripojeni(uloStav, podporovano) {
  if (!podporovano) return '';
  if (!uloStav) return 'vybrat';
  if (uloStav.pripraveno) return '';
  return uloStav.koren ? 'znovu' : 'vybrat';
}

/* Kratší věta tam, kde je málo místa a dokument za chvíli odejde ven. */
function ukazkoveKratce(stav, bezSlozky) {
  if (!stav || !stav.jsou) return '';
  if (stav.prazdne)
    return bezSlozky
      ? 'Ceník není nahraný – všude jsou nuly. Dokument se nedá vytvořit, '
        + 'dokud administrátor nezveřejní platný ceník do online databáze.'
      : 'Ceník není nahraný – všude jsou nuly. Dokument se nedá vytvořit, '
        + 'dokud se nepřipojí složka _DB se skutečným ceníkem.';
  return stav.ceny
    ? 'Pozor: tento dokument je spočítaný z UKÁZKOVÝCH cen, ne ze skutečného ceníku. Neposílejte ho zákazníkovi.'
    : 'Pozor: v hlavičce jsou UKÁZKOVÉ firemní údaje, ne skutečné. Neposílejte dokument zákazníkovi.';
}

/* Smí z tohohle stavu vzniknout dokument, který jde k zákazníkovi?
 * Jediné tvrdé „ne" v celé aplikaci – zdůvodnění je v hlavičce modulu. */
function ukazkoveBraniDokumentu(stav) {
  return !!(stav && stav.prazdne);
}

/* Výčet oddílů do věty („ceník OCK, ceník projekce a firemní údaje"). */
function ukazkoveVyctem(stav) {
  const k = (stav && stav.kde) || [];
  if (!k.length) return '';
  if (k.length === 1) return k[0];
  return k.slice(0, -1).join(', ') + ' a ' + k[k.length - 1];
}

/* ---------- čekání lišty při startu (S5, v15.10.4) ----------
 * Zadání J. V. 15. 10. 2026: „pozdrž zobrazení červené lišty při načtení
 * aplikace o pár vteřin. Dnes se zobrazuje hned a teprve po ověření zmizí."
 *
 * Při startu nad serverem se ceník a firemní údaje teprve stahují z online
 * databáze (/api/ja → /api/program, /api/firma). Do té doby nese aplikace
 * prázdný vzorek ze sestavení, takže lišta „ceník není nahraný" blikla
 * každému přihlášenému — i tomu, komu se ceník za vteřinu nasadil.
 *
 * Proto lišta čeká, dokud DOBĚHNE PRVNÍ POKUS o načtení (úspěch i chyba),
 * nejdéle UKAZKOVE_CEKANI_MS od startu. Potom se stav vyhodnotí běžně
 * a lišta reaguje okamžitě jako dosud (změna ceníku, odhlášení).
 *
 * Čekání je JEN VZHLED LIŠTY. Zábrany dokumentů (ukazkoveBraniDokumentu,
 * dokumentZabrana, ukazkoveTiskLista) se na ně neptají — nad prázdným
 * ceníkem dokument nevznikne ani během čekání.
 *
 * `cekani` = { od: čas startu v ms | null, dobehlo: bool }. `od: null`
 * znamená, že se na nic nečeká (ze souboru file:// se online nic nenačítá).
 * Čas i „doběhlo" se předávají zvenčí, aby šlo rozhodnutí testovat bez
 * skutečných pěti vteřin. */
const UKAZKOVE_CEKANI_MS = 5000;

/* DALŠÍ DVĚ CHVÍLE, KDY SE TEPRVE OVĚŘUJE (PS #558, hlášení J. V. 4. 11. 2026:
 * „stále se nám při prvním načítání aplikace zobrazuje hláška o chybějícím
 * ceníku"). Čekání z S5 končilo doběhnutím prvního pokusu (zdraví → ja) —
 * jenže bez živé relace (první otevření, ráno po vypršení) ten pokus doběhne
 * za zlomek vteřiny s výsledkem „nikdo není přihlášený", a lišta naskočila
 * pod přihlašovacím oknem. Po přihlášení zůstala svítit, dokud se ceník
 * nestáhl a nenasadil. Totéž po pěti vteřinách při pomalém (studeném)
 * serveru, kdy relace byla, ale ceník ještě putoval. Ani jedno neznamenalo,
 * že ceník chybí — jen že se ještě neověřilo.
 *
 *   `prihlaseni: true`   — je vidět přihlašovací okno: aplikace se přes ně
 *                          stejně nepoužívá a ceník se bez přihlášení načíst
 *                          nedá. Bez stropu; okno samo je ta zpráva. Kdo zvolí
 *                          „Pokračovat bez přihlášení", lištu dostane hned.
 *   `overujeOd: číslo`   — po přihlášení se stahuje a nasazuje ceník (čas
 *                          začátku). Nejdéle UKAZKOVE_OVERENI_MS, pak se lišta
 *                          ukáže, i kdyby odpověď nepřišla. Chyba stažení nebo
 *                          nezveřejněný ceník čekání ukončí hned (UI). */
const UKAZKOVE_OVERENI_MS = 15000;

function ukazkoveCekaniTrva(cekani, ted) {
  if (!cekani) return false;
  if (cekani.prihlaseni === true) return true;
  if (typeof cekani.overujeOd === 'number' && (ted - cekani.overujeOd) < UKAZKOVE_OVERENI_MS) return true;
  if (cekani.od === null || cekani.od === undefined || cekani.dobehlo) return false;
  return (ted - cekani.od) < UKAZKOVE_CEKANI_MS;
}

/* 'neukazat' (data jsou skutečná) | 'ceka' (ještě se ověřuje) | 'ukazat'. */
function ukazkoveListaRozhodni(stav, cekani, ted) {
  if (!stav || !stav.jsou) return 'neukazat';
  return ukazkoveCekaniTrva(cekani, ted) ? 'ceka' : 'ukazat';
}

if (typeof module !== 'undefined')
  module.exports = { UKAZKOVE_KLIC, PRAZDNY_KLIC, ukazkoveJe, ukazkovePrazdny,
                     ukazkoveOcisti, ukazkoveSrovnejZnacku,
                     ukazkoveMaCisla, ukazkoveVzor, ukazkoveSrovnejSObsahem, ukazkoveNeniCena,
                     ukazkoveBez, ukazkoveStav, ukazkoveText,
                     ukazkoveKratce, ukazkoveVyctem, ukazkoveBraniDokumentu,
                     ukazkoveKudy, ukazkovePripojeni,
                     UKAZKOVE_CEKANI_MS, UKAZKOVE_OVERENI_MS, ukazkoveCekaniTrva, ukazkoveListaRozhodni };
