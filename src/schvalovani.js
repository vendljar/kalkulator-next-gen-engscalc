/* ============================================================
 * SCHVALOVÁNÍ SLEV (zadání 5. 8. 2026: „Vytvoř novou záložku
 * ‚schvalování slev'.")
 *
 * CO SE TÍM ŘEŠÍ
 * Sleva se dosud schvalovala přímo v kartě „Sleva na nabídku" pod výpočtem:
 * kdo měl kartu na obrazovce, ten viděl tlačítko „Schválit slevu", vybral si
 * v rozbalovacím seznamu roli nadřízeného a odklepl si vlastní žádost sám.
 * Rozhraní tedy schvalování jen předstíralo — nebyl v něm ani pracovní seznam
 * žádostí, ani žádná zábrana. Tenhle modul je věcná část nové záložky:
 * z variant zakázky složí seznam žádostí a řekne, kdo o které smí rozhodnout.
 *
 * PROČ ODDĚLENĚ OD sleva.js
 * sleva.js počítá DOPAD slevy (kolik Kč, jaká marže, jaký strop role). To je
 * čistá matematika a nesmí ji zajímat, kdo sedí u počítače. Schvalování je
 * naproti tomu rozhodovací proces nad hotovým číslem: kdo smí odklepnout,
 * co se s rozhodnutím stane, když obchodník potom procento změní, a co se
 * ukáže v pracovním seznamu. Kdyby to bylo v jednom souboru, každá změna
 * pravidel schvalování by nutila znovu prověřovat výpočet ceny.
 *
 * KDO SMÍ ROZHODNOUT
 * Rozhoduje ten, jehož vlastní strop požadovanou slevu pokrývá. Obchodník má
 * strop 5 %, vedoucí 15 % — vedoucí tedy odklepne žádost na 8 %, ale žádost
 * na 20 % musí jít dál k administrátorovi. Je to stejné pravidlo, podle
 * kterého se sleva do stropu schvaluje sama; jen se místo zadavatele ptá na
 * posuzovatele. Administrátor rozhoduje vždy, i kdyby mu někdo strop
 * v _program.json snížil — jinak by šlo konfigurací dostat zakázku do stavu,
 * kdy o slevě nesmí rozhodnout vůbec nikdo a není odkud to spravit.
 *
 * PROČ ROZHODNUTÍ PLATÍ JEN PRO SVÉ PROCENTO
 * Razítko se váže na číslo, které se schvalovalo (`schvalenoProc`), a stejně
 * tak zamítnutí (`zamitnutoProc`). Kdyby razítko drželo i po změně procenta,
 * stačilo by nechat si schválit 6 % a pak přepsat pole na 20 % — a nabídka by
 * odešla se slevou, kterou nikdo neviděl. Po každé změně procenta proto
 * žádost padá zpět do stavu „čeká na schválení".
 *   Zamítnutí musí držet ze stejného důvodu obráceně: bez `zamitnutoProc` by
 * přepočet odmítnutou žádost vrátil do „čeká na schválení" a vedoucí by tutéž
 * slevu odmítal donekonečna.
 *
 * ZAMÍTNUTÍ VÝPOČTEM vs. ZAMÍTNUTÍ ČLOVĚKEM
 * Stav „zamítnuto" má dvě příčiny, které vypadají stejně, ale znamenají něco
 * jiného: sleva, po které by cena klesla pod náklady (ztráta — to říká výpočet
 * a nikdo to nepřebije), a sleva odmítnutá nadřízeným (rozhodnutí, které jde
 * vzít zpět). Rozlišuje je právě `zamitnutoProc` — a záložka podle toho píše
 * jiné vysvětlení.
 *
 * MEZ MARŽE (SM8 #864, J. V. 3. 12. 2026)
 * Do 3. 12. 2026 končila „zamítnuto" i sleva pod minimální marží. Nově taková
 * sleva čeká na schválení s příznakem `podMezi` (kategorie `podMarzi`) a
 * rozhodnout o ní smí jen vedení (SLEVA_ROLE_POD_MEZI v sleva.js), i kdyby
 * jiná role měla strop i právo schvalovat nad strop. Schválení nese roli
 * schvalovatele (`schvalilRole`, razí server); po poklesu marže pod mez drží
 * jen schválení od vedení.
 *   Ztráta (cena po slevě pod náklady) je zamítnutá pro všechny kromě
 * administrátora (SLEVA_ROLE_ZTRATA): ten ji smí zadat i schválit; čekající
 * ztrátovou žádost (příznak `ztrata`) schválí jen on.
 * ============================================================ */

/* Jména stavů jsou textová a ukládají se do zakázky — nikdy je nepřejmenovávat,
 * starší uložené nabídky by přestaly dávat smysl. */
const SCHV_BEZ = '';
const SCHV_AUTO = 'schváleno automaticky';
const SCHV_CEKA = 'čeká na schválení';
const SCHV_SCHVALENO = 'schváleno';
const SCHV_ZAMITNUTO = 'zamítnuto';

/* Pořadí kategorií v pracovním seznamu: nahoru patří to, co čeká na člověka,
 * dolů hotové věci. Záložka je pracovní seznam, ne archiv. */
const SCHV_PORADI = { ceka: 0, podMarzi: 1, zamitnuto: 2, ztrata: 3, schvaleno: 4, auto: 5, bez: 6 };

const SCHV_POPIS = {
  ceka: 'čeká na rozhodnutí',
  schvaleno: 'schváleno nadřízeným',
  auto: 'schváleno automaticky (do stropu role)',
  zamitnuto: 'zamítnuto nadřízeným',
  podMarzi: 'pod mezí marže – rozhodne vedoucí nebo administrátor',
  ztrata: 'zamítnuto – cena po slevě pod náklady',
  bez: 'bez slevy',
};

/* Do jaké kategorie žádost patří. Bere se výhradně z uloženého stavu slevy,
 * takže funguje i tam, kde není po ruce výpočet (rozbité zadání OCK). */
function schvalovaniKategorie(sleva) {
  if (!sleva || !(+sleva.procenta > 0)) return 'bez';
  switch (sleva.stav) {
    case SCHV_CEKA: return sleva.podMezi ? 'podMarzi' : 'ceka';
    case SCHV_SCHVALENO: return 'schvaleno';
    case SCHV_AUTO: return 'auto';
    case SCHV_ZAMITNUTO:
      return sleva.zamitnutoProc === +sleva.procenta ? 'zamitnuto' : 'ztrata';
    default: return 'bez';
  }
}

/* Strop role jako podíl (0..1). Chybějící role = nulový strop; mlčky ji
 * dosadit na cokoli jiného by znamenalo přidělit oprávnění překlepem. */
function schvalovaniStrop(role, nast) {
  const st = (nast && nast.stropy) || {};
  return st[role] != null ? Math.max(0, +st[role] || 0) : 0;
}

/* Role, které smějí rozhodnout o slevě pod mezí marže (SM8 #864). Jediný
 * zdroj je SLEVA_ROLE_POD_MEZI v sleva.js; záloha jen pro prostředí bez něj. */
function schvalovaniRolePodMezi(role) {
  const sez = (typeof SLEVA_ROLE_POD_MEZI !== 'undefined') ? SLEVA_ROLE_POD_MEZI : ['Vedoucí', 'Administrátor'];
  return !!role && sez.indexOf(role) >= 0;
}

function schvalovaniRoleZtrata(role) {
  const sez = (typeof SLEVA_ROLE_ZTRATA !== 'undefined') ? SLEVA_ROLE_ZTRATA : ['Administrátor'];
  return !!role && sez.indexOf(role) >= 0;
}

/* Smí `role` rozhodnout o slevě `procenta` (v %)? `podMez` = sleva je pod
 * mezí marže: pak navíc jen vedení (SM8 #864), i s dostatečným stropem.
 * `ztrata` = cena po slevě pod náklady: jen administrátor. */
function schvalovaniSmiRozhodnout(role, procenta, nast, podMez, ztrata) {
  if (!role) return false;
  if (ztrata && !schvalovaniRoleZtrata(role)) return false;
  if (podMez && !schvalovaniRolePodMezi(role)) return false;
  if (role === 'Administrátor') return true;
  const p = Math.max(0, +procenta || 0) / 100;
  return p <= schvalovaniStrop(role, nast) + 1e-9;
}

/* Které role žádost odklepnou. Seznam rolí se předává, aby modul nezávisel
 * na NAST (v testech i na serveru je jiné). */
function schvalovaniKdoMuze(procenta, nast, role, podMez, ztrata) {
  return (Array.isArray(role) ? role : [])
    .filter(r => schvalovaniSmiRozhodnout(r, procenta, nast, podMez, ztrata));
}

/* Odstraní stopu ručního zamítnutí. Používá se všude, kde zamítnutí přestává
 * platit — po schválení i po změně procenta. */
function schvalovaniSmazZamitnuti(sleva) {
  delete sleva.zamitnutoProc;
  sleva.zamitl = ''; sleva.zamitlKdy = ''; sleva.zamitnutoDuvod = '';
}
function schvalovaniSmazSchvaleni(sleva) {
  delete sleva.schvalenoProc; delete sleva.schvalilRole;
  delete sleva.schvalenoPodMezi; delete sleva.schvalenoZtrata; delete sleva.schvalenoKc;
  sleva.schvalil = ''; sleva.schvalilKdy = '';
}

/* Kryje schválení stav pod mezí marže / ve ztrátě? (revize SM8 R1, varianta a)
 * Rozhodnutí kryje jen to, o čem se rozhodovalo: schválení dané nad mezí
 * pozdější pokles pod mez nekryje, schválení pod mezí nekryje ztrátu.
 * `schvalenoPodMezi` / `schvalenoZtrata` razí server z vlastního výpočtu. */
/* B257 (audit 20. 11. 2026, J. V. 21. 12. 2026, #930): schválení se dřív
 * vázalo jen na variantu a procento. Obchodník pak pod týmž id zvětšil šachtu
 * a schválených 10 % platilo dál z několikanásobné ceny. Teď schválení kryje
 * slevu nejvýš do částky, kterou nadřízený viděl: `schvalenoKc` razí server
 * z vlastního výpočtu při schválení. Vzroste-li sleva v Kč nad ni (o víc než
 * SCHV_KC_TOLERANCE — zaokrouhlení), schválení nekryje a žádost znovu čeká.
 * Pokles nebo stejná částka schválení nechá. Schválení bez razítka (před
 * v21.12, nebo když server neuměl spočítat) drží jako dřív. `slevaKc` =
 * dnešní sleva v Kč té části; bez čísla se částka neposuzuje. */
const SCHV_KC_TOLERANCE = 1;
function schvalovaniKcNadSchvalenim(sl, slevaKc) {
  if (!sl || typeof sl.schvalenoKc !== 'number' || !isFinite(sl.schvalenoKc)) return false;
  if (typeof slevaKc !== 'number' || !isFinite(slevaKc)) return false;
  return slevaKc > sl.schvalenoKc + SCHV_KC_TOLERANCE;
}
function schvalovaniKcRazitko(slevaKc) {
  return (typeof slevaKc === 'number' && isFinite(slevaKc) && slevaKc >= 0)
    ? Math.round(slevaKc * 100) / 100 : undefined;
}
function schvalovaniSchvaleniKryje(sl, pod, ztrata, slevaKc) {
  if (!sl) return false;
  if (schvalovaniKcNadSchvalenim(sl, slevaKc)) return false;
  if (ztrata) return schvalovaniRoleZtrata(sl.schvalilRole) && !!sl.schvalenoZtrata;
  if (pod) return schvalovaniRolePodMezi(sl.schvalilRole) && !!(sl.schvalenoPodMezi || sl.schvalenoZtrata);
  return true;
}

/* Přepočet stavu slevy po jakékoli změně. Sem se přestěhovala logika, která
 * dřív žila v slevaRefreshStav() v ui/common.js — tam nešla otestovat bez
 * prohlížeče a přitom rozhoduje o tom, jestli sleva odejde v nabídce.
 *   `v` je výsledek slevaVyhodnot(); může být null, když výpočet OCK selhal —
 * pak se stav NEMĚNÍ (raději starý stav než přepis na základě ničeho).
 *   `rolePrihlaseneho` (revize SM8 R1): kdo kalkulaci právě mění. Spadne-li
 * automaticky schválená sleva nově pod mez (do ztráty) a on o tom rozhodnout
 * nesmí, sleva čeká. Bez údaje se vezme role přihlášeného (offline zobrazeniRole). */
function schvalovaniPrepocti(sleva, v, rolePrihlaseneho) {
  if (!sleva) return sleva;
  const p = +sleva.procenta || 0;
  if (!(p > 0)) {
    sleva.stav = SCHV_BEZ;
    schvalovaniSmazSchvaleni(sleva); schvalovaniSmazZamitnuti(sleva);
    delete sleva.podMezi; delete sleva.ztrata;
    return sleva;
  }
  if (!v) return sleva;
  /* „Zamítnuto výpočtem" = zamítnutí bez jména (dřív pod minimální marží,
   * od SM8 ztráta). Ruční zamítnutí má vždy jméno. */
  const zamitnutoVypoctem = sleva.stav === SCHV_ZAMITNUTO && !sleva.zamitl;
  /* Ztráta: schválení od administrátora drží; slevu zadanou administrátorem
   * posoudí běžná pravidla (auto ve stropu / čeká jen na administrátora). */
  const drziZtratu = sleva.stav === SCHV_SCHVALENO && sleva.schvalenoProc === p
    && schvalovaniSchvaleniKryje(sleva, true, true, v.slevaKc);
  /* Přechod automaticky schválené slevy nad mezí → pod mez (do ztráty) bez
   * změny procent (změnilo se zadání kalkulace): smí ho nechat platit jen ten,
   * kdo o takové slevě smí rozhodnout. Dřívější stav nese příznak z posledního
   * přepočtu; bez příznaku byla sleva nad mezí (před SM8 jinak nešlo). */
  const kdo = rolePrihlaseneho !== undefined ? rolePrihlaseneho
    : (((typeof slevaRolePrihlaseneho === 'function') && slevaRolePrihlaseneho())
       || ((typeof zobrazeniRole === 'function') ? zobrazeniRole() : null));
  const novePod = v.podMarzi && !sleva.podMezi, noveZtrata = v.ztrata && !sleva.ztrata;
  const prechodBezPrava = sleva.stav === SCHV_AUTO && v.stav === SCHV_AUTO
    && ((noveZtrata && !schvalovaniRoleZtrata(kdo)) || (novePod && !schvalovaniRolePodMezi(kdo)));
  if (v.ztrata && !v.smiZtratu && !drziZtratu) {
    /* Ztráta (cena po slevě pod náklady) nemá co držet ani schválení, ani
     * zamítnutí člověkem: důvod je jinde a záložka ho musí pojmenovat správně.
     * Příznaky zůstávají — administrátor ji v záložce Schvalování může
     * schválit (revize SM8 R2). */
    sleva.stav = SCHV_ZAMITNUTO;
    schvalovaniSmazSchvaleni(sleva); schvalovaniSmazZamitnuti(sleva);
    sleva.podMezi = true; sleva.ztrata = true;
    return sleva;
  }
  if (v.podMarzi) sleva.podMezi = true; else delete sleva.podMezi;
  if (v.ztrata) sleva.ztrata = true; else delete sleva.ztrata;
  if (prechodBezPrava) {
    sleva.stav = SCHV_CEKA;
    schvalovaniSmazSchvaleni(sleva); schvalovaniSmazZamitnuti(sleva);
    return sleva;
  }
  if (sleva.stav === SCHV_SCHVALENO && sleva.schvalenoProc === p) {
    /* Rozhodnutí kryje jen to, o čem se rozhodovalo (revize SM8 R1): pod mezí
     * drží jen schválení vedení dané pod mezí, ve ztrátě jen schválení
     * administrátora dané ve ztrátě. Pozdější pokles → znovu čeká. */
    if (schvalovaniSchvaleniKryje(sleva, v.podMarzi, v.ztrata, v.slevaKc)) return sleva;   // drž schválení
    sleva.stav = SCHV_CEKA;
    schvalovaniSmazSchvaleni(sleva); schvalovaniSmazZamitnuti(sleva);
    return sleva;
  }
  if (sleva.stav === SCHV_ZAMITNUTO && sleva.zamitnutoProc === p) return sleva;   // drž zamítnutí
  /* Sem se dojde jen tehdy, když rozhodnutí k současnému procentu nesedí —
   * typicky když obchodník po schválení slevu zvedl. Stopa po starém
   * rozhodnutí se maže celá: jméno schvalovatele u žádosti, o které se teprve
   * rozhoduje, by v seznamu i v zakázce tvrdilo něco, co nikdo neodklepl.
   *   Sleva dřív „zamítnutá výpočtem" (do SM8 pod minimální marží) se přepočte
   * podle nových pravidel, ale sama se neschválí (J. V. 3. 12. 2026, bod 5):
   * místo „schváleno automaticky" čeká. Změna procent v kartě stav uvolní
   * (slevaNastav), takže nově zadaná sleva se posoudí od začátku. */
  sleva.stav = (zamitnutoVypoctem && v.stav === SCHV_AUTO) ? SCHV_CEKA : v.stav;
  schvalovaniSmazSchvaleni(sleva);
  schvalovaniSmazZamitnuti(sleva);
  return sleva;
}

/* ---------- rozhodnutí ---------- */

/* `role` = role schvalovatele (SM8 #864): pod mezí marže drží schválení jen
 * od vedení. Na serveru ji přepíše role relace. */
function schvalovaniSchval(sleva, kdo, kdy, role) {
  if (!sleva) return sleva;
  schvalovaniSmazZamitnuti(sleva);
  sleva.stav = SCHV_SCHVALENO;
  sleva.schvalenoProc = +sleva.procenta || 0;
  sleva.schvalil = kdo || 'nadřízený';
  sleva.schvalilKdy = kdy || new Date().toISOString();
  if (role) sleva.schvalilRole = String(role); else delete sleva.schvalilRole;
  /* Co schválení kryje (revize SM8 R1) — podle příznaků posledního přepočtu;
   * na serveru je přepíše vlastní výpočet. */
  if (sleva.podMezi || sleva.ztrata) sleva.schvalenoPodMezi = true; else delete sleva.schvalenoPodMezi;
  if (sleva.ztrata) sleva.schvalenoZtrata = true; else delete sleva.schvalenoZtrata;
  return sleva;
}

function schvalovaniZamitni(sleva, kdo, kdy, duvod) {
  if (!sleva) return sleva;
  schvalovaniSmazSchvaleni(sleva);
  sleva.stav = SCHV_ZAMITNUTO;
  sleva.zamitnutoProc = +sleva.procenta || 0;
  sleva.zamitl = kdo || 'nadřízený';
  sleva.zamitlKdy = kdy || new Date().toISOString();
  sleva.zamitnutoDuvod = String(duvod || '');
  return sleva;
}

/* Vzít rozhodnutí zpět (překlep, změněná domluva). Stav se dopočítá při
 * nejbližším přepočtu — sám o sobě tenhle krok nic neschvaluje. */
function schvalovaniVrat(sleva) {
  if (!sleva) return sleva;
  schvalovaniSmazSchvaleni(sleva); schvalovaniSmazZamitnuti(sleva);
  sleva.stav = SCHV_CEKA;
  return sleva;
}

/* ---------- pracovní seznam ---------- */

/* Jedna žádost = jedna varianta se zadanou slevou.
 *   `vypocty` je mapa id varianty → { zakladCena, zakladNaklad }; UI ji dodá
 * ze spocitejVariantu(), testy si ji nastaví ručně. Chybí-li výpočet, žádost
 * ze seznamu NEZMIZÍ — jen u ní nejsou koruny. Ztratit žádost kvůli rozbitému
 * zadání by znamenalo, že o slevě nikdo neví. */
/* `cast` říká, o kterou slevu jde: 'ock' = výtahová šachta, 'proj' = projekce.
 * Od 12. 8. 2026 (#134) má každá kalkulace vlastní slevu nad vlastní cenou,
 * takže jedna varianta může poslat do fronty až dvě žádosti — a u každé musí
 * být vidět, čeho se týká. `vypocet` je vždy základ TÉ ČÁSTI, ne obou. */
function schvalovaniZaznam(varianta, vypocet, nast, role, cast) {
  const proj = cast === 'proj';
  const sl = (varianta && varianta.data
              && (proj ? varianta.data.slevaProj : varianta.data.sleva)) || null;
  const procenta = Math.max(0, +(sl && sl.procenta) || 0);
  const spocteno = !!(vypocet && typeof vypocet.zakladCena === 'number');
  const d = (spocteno && typeof slevaVyhodnot === 'function')
    ? slevaVyhodnot(vypocet.zakladCena, vypocet.zakladNaklad, sl, nast) : null;
  const zamceno = (typeof variantaUzamcena === 'function')
    ? !!variantaUzamcena(varianta)
    : !!(varianta && varianta.zamek && varianta.zamek.zamceno);
  const kat = schvalovaniKategorie(sl);
  return {
    id: varianta.id,
    /* `klic` je adresa žádosti (varianta + část). Samotné `id` zůstává, aby
     * se dalo přepnout na variantu; rozhoduje se ale vždy o jedné části. */
    klic: varianta.id + '|' + (proj ? 'proj' : 'ock'),
    cast: proj ? 'proj' : 'ock',
    castNazev: proj ? 'Projekční práce (PROJ)' : 'Výtahová šachta (OCK)',
    nazev: String(varianta.nazev || ''),
    ridici: !!varianta.ridici,
    zamceno,
    procenta,
    role: String((sl && sl.role) || ''),
    schema: String((sl && sl.schema) || ''),
    poznamka: String((sl && sl.poznamka) || ''),
    stav: String((sl && sl.stav) || ''),
    kategorie: kat,
    popis: SCHV_POPIS[kat] || '',
    spocteno,
    strop: d ? d.strop : null,
    minMarze: d ? d.minMarze : null,
    slevaKc: d ? d.slevaKc : null,
    cenaPredSlevou: d ? d.cenaPoSleve + d.slevaKc : null,
    cenaPoSleve: d ? d.cenaPoSleve : null,
    marzePoSleve: d ? d.marzePoSleve : null,
    podMarzi: d ? d.podMarzi : kat === 'podMarzi',
    ztrata: d ? !!d.ztrata : (kat === 'ztrata' || !!(sl && sl.ztrata)),
    pMez: d ? d.pMez : null,
    nadStrop: d ? d.nadStrop : false,
    schvalil: String((sl && sl.schvalil) || ''),
    schvalilKdy: String((sl && sl.schvalilKdy) || ''),
    zamitl: String((sl && sl.zamitl) || ''),
    zamitlKdy: String((sl && sl.zamitlKdy) || ''),
    zamitnutoDuvod: String((sl && sl.zamitnutoDuvod) || ''),
    kdoMuze: schvalovaniKdoMuze(procenta, nast, role || SCHV_ROLE_VYCHOZI,
      d ? d.podMarzi : !!(sl && sl.podMezi), d ? d.ztrata : !!(sl && sl.ztrata)),
  };
}

/* Když seznam rolí nikdo nedodá, bere se trojice z sleva.js. Kopie tu není —
 * ROLE_VYCHOZI je jediný zdroj pravdy o tom, jaké role aplikace zná. */
const SCHV_ROLE_VYCHOZI = (typeof ROLE_VYCHOZI !== 'undefined')
  ? ROLE_VYCHOZI : ['Obchodník', 'Vedoucí', 'Administrátor'];

/* Základy pro obě části. Přijímá i starší tvar `{zakladCena, zakladNaklad}`,
 * kdy fronta znala jen slevu OCK — bez toho by se po aktualizaci přestaly
 * u rozpracovaných žádostí ukazovat částky. */
function schvalovaniZaklady(zaznam) {
  const z = zaznam || {};
  if (z.ock || z.proj) return { ock: z.ock || null, proj: z.proj || null };
  return { ock: (typeof z.zakladCena === 'number') ? z : null, proj: null };
}

function schvalovaniSeznam(zak, vypocty, nast, role) {
  const varianty = (zak && Array.isArray(zak.varianty)) ? zak.varianty : [];
  const mapa = vypocty || {};
  const zadosti = [];
  varianty.forEach(v => {
    if (!v || !v.data) return;
    const z = schvalovaniZaklady(mapa[v.id]);
    /* Dvě samostatné žádosti, ne jedna se dvěma čísly: vedoucí schvaluje
     * slevu na šachtu a slevu na projekt zvlášť a může jednu povolit
     * a druhou ne. */
    if (v.data.sleva && +v.data.sleva.procenta > 0)
      zadosti.push(schvalovaniZaznam(v, z.ock, nast, role, 'ock'));
    if (v.data.slevaProj && +v.data.slevaProj.procenta > 0)
      zadosti.push(schvalovaniZaznam(v, z.proj, nast, role, 'proj'));
  });
  return zadosti
    .sort((a, b) => {
      const pa = SCHV_PORADI[a.kategorie], pb = SCHV_PORADI[b.kategorie];
      if (pa !== pb) return pa - pb;
      return (b.procenta || 0) - (a.procenta || 0);
    });
}

/* ---------- žádosti z ostatních zakázek (#102, 10. 8. 2026) ----------
 *
 * Sdílený rejstřík ze serveru (/api/schvalovani) záměrně NENESE žádné částky —
 * ani cenu, ani slevu v korunách, ani marži. Tenhle převod z toho udělá záznam
 * ve stejném tvaru, jaký zná záložka, jen s prázdnými čísly. Díky tomu se
 * seznam vykresluje jedním kódem a nemůže se stát, že by se v přehledu napříč
 * zakázkami objevila částka, kterou by v otevřené zakázce daná role neviděla.
 *
 * `spocteno: false` je tu podstatné: říká rozhraní, že čísla nechybí omylem,
 * ale že se v tomhle pohledu nepočítala. Kdo chce vidět peníze, otevře zakázku. */
/* Cenová výjimka z rejstříku (13. 10. 2026): týž tvar záznamu, místo
 * procenta počty položek a pásů; kategorie ze stavu. */
const SCHV_VYJ_KATEGORIE = { 'čeká na schválení': 'ceka', 'schváleno': 'schvaleno', 'zamítnuto': 'zamitnuto' };
function schvalovaniZaznamRejstrikVyjimka(p) {
  const vy = p.vyjimka || {};
  const kat = SCHV_VYJ_KATEGORIE[vy.stav] || 'bez';
  return {
    id: p.variantaId,
    klic: String(p.klic || ''),
    cast: 'vyjimka',
    castNazev: 'Cenová výjimka (ceník / pás „jiné")',
    nazev: String(p.variantaNazev || ''),
    ridici: !!p.ridici,
    zamceno: !!p.zamceno,
    procenta: 0,
    polozek: Math.max(0, +vy.polozek || 0),
    pasu: Math.max(0, +vy.pasu || 0),
    stav: String(vy.stav || ''),
    kategorie: kat,
    popis: SCHV_POPIS[kat] || '',
    spocteno: false,
    pozadal: String(vy.pozadal || ''),
    schvalil: String(vy.schvalil || ''),
    schvalilKdy: String(vy.schvalilKdy || ''),
    zamitl: String(vy.zamitl || ''),
    zamitlKdy: String(vy.zamitlKdy || ''),
    zamitnutoDuvod: String(vy.zamitnutoDuvod || ''),
    cizi: true,
    cislo: String(p.cislo || ''),
    nazevAkce: String(p.nazevAkce || ''),
  };
}
function schvalovaniZaznamRejstrik(polozka) {
  const p = polozka || {};
  if (p.cast === 'vyjimka') return schvalovaniZaznamRejstrikVyjimka(p);
  const sl = p.sleva || {};
  const kat = schvalovaniKategorie(sl);
  const proj = p.cast === 'proj';
  return {
    id: p.variantaId,
    klic: String(p.variantaId || '') + '|' + (proj ? 'proj' : 'ock'),
    cast: proj ? 'proj' : 'ock',
    castNazev: proj ? 'Projekční práce (PROJ)' : 'Výtahová šachta (OCK)',
    nazev: String(p.variantaNazev || ''),
    ridici: !!p.ridici,
    zamceno: !!p.zamceno,
    procenta: Math.max(0, +sl.procenta || 0),
    role: String(sl.role || ''),
    schema: String(sl.schema || ''),
    poznamka: String(sl.poznamka || ''),
    stav: String(sl.stav || ''),
    kategorie: kat,
    popis: SCHV_POPIS[kat] || '',
    spocteno: false,
    strop: null, minMarze: null, slevaKc: null,
    cenaPredSlevou: null, cenaPoSleve: null, marzePoSleve: null,
    podMarzi: kat === 'podMarzi',
    ztrata: kat === 'ztrata' || !!sl.ztrata,
    nadStrop: kat === 'ceka',
    schvalil: String(sl.schvalil || ''),
    schvalilKdy: String(sl.schvalilKdy || ''),
    zamitl: String(sl.zamitl || ''),
    zamitlKdy: String(sl.zamitlKdy || ''),
    zamitnutoDuvod: String(sl.zamitnutoDuvod || ''),
    /* navíc oproti záznamu z otevřené zakázky */
    cizi: true,
    klic: String(p.klic || ''),
    cislo: String(p.cislo || ''),
    nazevAkce: String(p.nazevAkce || ''),
  };
}

/* Seřadí rejstřík stejně jako seznam z otevřené zakázky: nahoru to,
 * co čeká na člověka, uvnitř kategorie vyšší sleva první. */
function schvalovaniSeznamRejstrik(zadosti) {
  return (Array.isArray(zadosti) ? zadosti : [])
    .map(schvalovaniZaznamRejstrik)
    .sort((a, b) => {
      const pa = SCHV_PORADI[a.kategorie], pb = SCHV_PORADI[b.kategorie];
      if (pa !== pb) return pa - pb;
      return (b.procenta || 0) - (a.procenta || 0);
    });
}

/* Pojistka pro rejstřík: v odpovědi serveru nesmí být nic, co vypadá jako
 * částka. Kontroluje se tvar dat, ne jejich obsah — nová položka s cenou by
 * se sem musela doslova propašovat pod jménem, které neznáme. */
const SCHV_REJSTRIK_POVOLENO = ['klic', 'cast', 'cislo', 'nazevAkce', 'variantaId', 'variantaNazev',
  'ridici', 'zamceno', 'upraveno', 'sleva', 'vyjimka'];
/* Cenová výjimka v rejstříku (13. 10. 2026, vyjimky.js VYJ_REJSTRIK_POLE):
 * stav a počty, žádná částka ani položka ceníku. */
const SCHV_REJSTRIK_VYJIMKA_POVOLENO = ['stav', 'polozek', 'pasu', 'pozadal', 'pozadalKdy',
  'schvalil', 'schvalilKdy', 'zamitl', 'zamitlKdy', 'zamitnutoDuvod'];
const SCHV_REJSTRIK_SLEVA_POVOLENO = ['procenta', 'role', 'schema', 'poznamka', 'stav',
  'schvalil', 'schvalilKdy', 'schvalenoProc', 'zamitl', 'zamitlKdy', 'zamitnutoProc',
  'zamitnutoDuvod', 'podMezi', 'ztrata'];

function schvalovaniRejstrikNeznameKlice(zadosti) {
  const spatne = [];
  (Array.isArray(zadosti) ? zadosti : []).forEach((z) => {
    Object.keys(z || {}).forEach(k => { if (!SCHV_REJSTRIK_POVOLENO.includes(k)) spatne.push(k); });
    Object.keys((z && z.sleva) || {}).forEach(k => {
      if (!SCHV_REJSTRIK_SLEVA_POVOLENO.includes(k)) spatne.push('sleva.' + k);
    });
    Object.keys((z && z.vyjimka) || {}).forEach(k => {
      if (!SCHV_REJSTRIK_VYJIMKA_POVOLENO.includes(k)) spatne.push('vyjimka.' + k);
    });
  });
  return [...new Set(spatne)];
}

function schvalovaniSouhrn(seznam) {
  const out = { celkem: 0, ceka: 0, schvaleno: 0, auto: 0, zamitnuto: 0, podMarzi: 0, ztrata: 0 };
  (Array.isArray(seznam) ? seznam : []).forEach(z => {
    out.celkem++;
    if (out[z.kategorie] != null) out[z.kategorie]++;
  });
  return out;
}

/* ---------- serverová pojistka rozhodnutí (audit 22. 8. 2026, nález B2) ----
 *
 * Do 22. 8. 2026 se stav schválení slevy ukládal tak, jak přišel z prohlížeče.
 * Strop role hlídala jen obrazovka — upravený klient obchodníka mohl poslat
 * `stav: 'schváleno', schvalil: 'vedoucí'` a sleva se propsala do nabídky
 * i do rejstříku žádostí jako rozhodnutá. Komentář v schvalovani.mjs tvrdil
 * kontrolu „při zápisu zakázky", která v kódu nebyla.
 *
 * Pravidlo: ROZHODNUTÍ (schváleno / zamítnuto člověkem) se smí ve srovnání
 * s uloženou verzí OBJEVIT NEBO ZMĚNIT jen od role, která by ho směla udělat
 * i v obrazovce (schvalovaniSmiRozhodnout — Administrátor vždy, Vedoucí do
 * svého stropu). Stejné rozhodnutí, jaké už v databázi je, projde každému
 * (obchodník ukládá zakázku se schválenou slevou dál). „Schváleno
 * automaticky" je také tvrzení, že sleva je ve stropu — server ho ověří
 * proti stropu role TOHO, KDO UKLÁDÁ. Razítko `schvalil`/`zamitl` (+ e-mail)
 * píše server z relace, nikdy z těla požadavku. Zamítnutí bez jména
 * (`zamitl: ''`) je automatické (ztráta, dřív pod minimální marží) a nehlídá
 * se tady; propsat ho do ceny stejně nejde (slevaPlati).
 *
 * Vrací { ok:true } nebo { ok:false, chyba } a v `nova` doplní razítka.
 * `relace` = { email, jmeno, role }, `nast` = program.db.slevy (stropy).
 * `podMez(v, cast)` (SM8 #864, volitelné) = je sleva té části pod mezí marže
 * (server ji spočítá jádrem, schvalovaniPodMezi): rozhodnutí pak smí jen
 * vedení a schválení, které prohlížeč kvůli poklesu marže vrátil na „čeká",
 * se uložením nevrací. Bez `podMez` se mez neposuzuje (starší volání). */
/* `bezCasu` (B105, 13. 10. 2026): čas rozhodnutí razí server, takže se do
 * porovnání „je to pořád totéž rozhodnutí" nepočítá — prohlížeč drží svůj
 * čas z okamžiku kliknutí až do příštího načtení. */
function schvalovaniRozhodnutiKlic(sl, bezCasu) {
  if (!sl) return '';
  const lidske = sl.stav === SCHV_SCHVALENO || (sl.stav === SCHV_ZAMITNUTO && !!sl.zamitl);
  if (!lidske) return '';
  return JSON.stringify({ stav: sl.stav, p: +sl.procenta || 0,
    sp: sl.schvalenoProc, s: sl.schvalil || '', sk: bezCasu ? '' : (sl.schvalilKdy || ''),
    zp: sl.zamitnutoProc, z: sl.zamitl || '', zk: bezCasu ? '' : (sl.zamitlKdy || '') });
}
const SCHV_STAVY = [SCHV_BEZ, SCHV_AUTO, SCHV_CEKA, SCHV_SCHVALENO, SCHV_ZAMITNUTO];
/* Čas rozhodnutí z prohlížeče je věrohodný, když je nejvýš 10 minut od
 * času serveru (B105 — autosave běží hned po kliknutí). */
const SCHV_KDY_TOLERANCE_MS = 10 * 60 * 1000;
function schvalovaniKdyBlizko(kdy, ted) {
  const a = Date.parse(String(kdy || '')), b = Date.parse(ted);
  return typeof kdy === 'string' && /^\d{4}-\d\d-\d\dT/.test(kdy) && isFinite(a) && isFinite(b)
    && Math.abs(a - b) <= SCHV_KDY_TOLERANCE_MS;
}
/* Pole rozhodnutí, která se u vrácené žádosti obnoví z uložené verze. */
const SCHV_ROZHODNUTI_POLE = ['stav', 'schvalenoProc', 'schvalil', 'schvalilKdy', 'schvalilEmail', 'schvalilRole',
                              'schvalenoPodMezi', 'schvalenoZtrata', 'schvalenoKc',
                              'zamitnutoProc', 'zamitl', 'zamitlKdy', 'zamitlEmail', 'zamitnutoDuvod'];
/* #914 SCHV1 (J. V. 16. 12. 2026): ROZHODNUTÍ O SLEVĚ NAD ZAKÁZKOU JEN KE ČTENÍ.
 * Zakázka se online otevírá jen ke čtení (#404) a zápis výpočtu z ní hlídá
 * zámek čtení. Schválení / zamítnutí slevy se zapisuje do zakázky — do
 * v16.12.2 se proto jen ukázalo v okně, neuložilo se, a po znovuotevření
 * sleva zase čekala (odznak Úkoly dál 1). Rozhodnutí je povolená akce
 * schvalovatele (jako zápisník a Prodáno): zámek čtení ho pustí, když je
 * JEDINOU změnou proti uložené verzi pole rozhodnutí slevy (a příznaky
 * posledního přepočtu podMezi / ztrata) v NEZAMČENÉ variantě. Výběr otevřené
 * varianty (`aktivni`) není změna obsahu. Cokoli jiného zápis zastaví dál;
 * právo rozhodnout a jméno schvalovatele hlídá server sám
 * (schvalovaniServerKontrola). `ted`, `ulozeno` = zakázka nebo její JSON. */
const SCHV_JEN_ROZHODNUTI_POLE = SCHV_ROZHODNUTI_POLE.concat(['podMezi', 'ztrata']);
function schvalovaniStabilne(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
  if (Array.isArray(v)) return '[' + v.map(schvalovaniStabilne).join(',') + ']';
  return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort()
    .map(k => JSON.stringify(k) + ':' + schvalovaniStabilne(v[k])).join(',') + '}';
}
function schvalovaniJedinaZmena(ted, ulozeno) {
  const rozbal = (x) => {
    if (typeof x === 'string') { try { return JSON.parse(x); } catch (e) { return null; } }
    return (x && typeof x === 'object' && !Array.isArray(x)) ? JSON.parse(JSON.stringify(x)) : null;
  };
  const a = rozbal(ted), b = rozbal(ulozeno);
  if (!a || !b) return false;
  /* #931 SCHV2 (17. 12. 2026): po uložení rozhodnutí převezme okno ze serveru jeho
   * razítka (schvalilEmail, čas, roli) a protokol změn je zapíše jako nové řádky —
   * okno se pak od uložené verze liší i protokolem a DALŠÍ rozhodnutí (Vrátit,
   * Zamítnout) zámek čtení zastavil. Řádky protokolu PŘIPOJENÉ na konec, které se
   * týkají jen polí rozhodnutí slevy v nezamčené variantě, se proto nepočítají. */
  const zamcene = new Set((Array.isArray(b.varianty) ? b.varianty : [])
    .filter(v => v && v.zamek && v.zamek.zamceno).map(v => v.id));
  const pa = Array.isArray(a.protokol) ? a.protokol : null, pb = Array.isArray(b.protokol) ? b.protokol : [];
  if (pa && pa.length > pb.length
      && schvalovaniStabilne(pa.slice(0, pb.length)) === schvalovaniStabilne(pb)
      && pa.slice(pb.length).every(z => z && typeof z === 'object'
        && (z.kde === 'Sleva OCK' || z.kde === 'Sleva PROJ')
        && SCHV_JEN_ROZHODNUTI_POLE.indexOf(z.co) >= 0 && !zamcene.has(z.varianta))) {
    if (Array.isArray(b.protokol)) a.protokol = b.protokol.slice(); else delete a.protokol;
  }
  [a, b].forEach(z => {
    delete z.aktivni;
    /* K40-S1: razítko přijetí zámku píše jen server (jako v prodJedinaZmena). */
    (Array.isArray(z.varianty) ? z.varianty : []).forEach(v => {
      if (v && v.zamek && typeof v.zamek === 'object') delete v.zamek.prijato;
    });
  });
  if (schvalovaniStabilne(a) === schvalovaniStabilne(b)) return false;   // nic se nezměnilo
  const bezRozhodnuti = z => {
    (Array.isArray(z.varianty) ? z.varianty : []).forEach(v => {
      if (!v || !v.data || typeof v.data !== 'object') return;
      if (v.zamek && v.zamek.zamceno) return;   // odeslaná nabídka: rozhodnutí v ní se neodpouští
      ['sleva', 'slevaProj'].forEach(c => {
        const sl = v.data[c];
        if (sl && typeof sl === 'object') SCHV_JEN_ROZHODNUTI_POLE.forEach(p => { delete sl[p]; });
      });
    });
    return schvalovaniStabilne(z);
  };
  return bezRozhodnuti(a) === bezRozhodnuti(b);
}

function schvalovaniServerKontrola(stara, nova, relace, nast, podMez, opts) {
  relace = relace || {};
  opts = opts || {};
  const role = relace.role || '';
  const jmeno = (relace.jmeno || relace.email || '') + (role ? ' (' + role + ')' : '');
  const stare = (stara && Array.isArray(stara.varianty)) ? stara.varianty : [];
  const ted = new Date().toISOString();
  for (const v of ((nova && Array.isArray(nova.varianty)) ? nova.varianty : [])) {
    for (const cast of ['sleva', 'slevaProj']) {
      const sl0 = v && v.data && v.data[cast];
      /* Stav jen z výčtu (revize 13. 10.): „xyz" by obešel větve níž. */
      if (sl0 && sl0.stav != null && SCHV_STAVY.indexOf(sl0.stav) < 0)
        return { ok: false, chyba: 'Neznámý stav slevy „' + String(sl0.stav).slice(0, 40) + '".' };
    }
    if (!v || !v.data) continue;
    const sv = stare.find(x => x && x.id === v.id);
    /* Odeslaná (zamčená) varianta je doklad — mez se u ní nepřepočítává. */
    const zamcenaDriv = !!(sv && sv.zamek && sv.zamek.zamceno);
    /* Revize SM8 D1: uložení, které variantu právě zamyká (tisk nabídky), se
     * slevou, kterou by server vrátil na „čeká“, se odmítne celé (409) — jinak
     * by odešla nabídka se slevou a v datech zůstala zamčená varianta se slevou,
     * která neplatí. Tiché přepnutí na „čeká“ jen u uložení bez nového zámku.
     * Obnova ze zálohy je doklad a posuzuje se jen kopie. */
    const novyZamek = !zamcenaDriv && !!(v.zamek && v.zamek.zamceno) && !opts.obnova;
    const D1_CHYBA = 'Sleva od schválení klesla pod mez nebo v Kč vzrostla nad schválenou částku — '
      + 'obnovte stránku (F5) a slevu nechte znovu posoudit; '
      + 'nabídka se slevou se neuložila ani nezamkla.';
    /* Pod mezí marže (SM8 #864) — počítá se líně, jen když je potřeba;
     * `spocteno` = server marži opravdu spočítal (jinak jen bezpečný odhad). */
    const mezCache = {};
    const mezPro = (cast) => {
      if (!mezCache[cast]) {
        const r = typeof podMez === 'function' ? podMez(v, cast === 'slevaProj' ? 'proj' : 'ock') : false;
        mezCache[cast] = (r && typeof r === 'object')
          ? { pod: !!r.pod, ztrata: !!r.ztrata, spocteno: r.spocteno !== false,
              slevaKc: (typeof r.slevaKc === 'number' && isFinite(r.slevaKc)) ? r.slevaKc : undefined }
          : { pod: !!r, ztrata: false, spocteno: true };
      }
      return mezCache[cast];
    };
    for (const cast of ['sleva', 'slevaProj']) {
      const sl = v.data[cast];
      if (!sl) continue;
      const p = +sl.procenta || 0;
      const ulozene = sv && sv.data ? sv.data[cast] : null;
      /* ROLE SLEVY URČUJE RELACE, NE DATA (P1 / K16-N73, K16-N74, 25. 9.
       * 2026). Karta slevy dřív nabízela „Role zadavatele" se všemi rolemi:
       * obchodník zvolil Administrátora a prohlížeč mu slevu nad strop
       * „schválil automaticky". Teď: kdo mění procenta, je autor slevy a její
       * role je role jeho relace; bez změny procent se role z uložené verze
       * přepsat nedá. */
      const zmenaProc = !ulozene || (+ulozene.procenta || 0) !== p;
      if (zmenaProc) { if (role) sl.role = role; }
      else if (ulozene && ulozene.role != null) sl.role = ulozene.role;
      const klicNovy = schvalovaniRozhodnutiKlic(sl, true);
      const klicUlozeny = schvalovaniRozhodnutiKlic(ulozene, true);
      const mezInfo = () => mezPro(cast);
      const jePodMezi = () => mezInfo().pod;
      const smazRozhodnuti = () => SCHV_ROZHODNUTI_POLE.forEach(k => { if (k !== 'stav') delete sl[k]; });
      /* B257 (#930, revize poradce N1): uložené schválení, které server vrací
       * místo stavu z prohlížeče (B101, cizí žádost), musí krýt dnešní slevu
       * v Kč — jinak by stačilo poslat jiný stav a zvětšená šachta by
       * schválení zdědila. Vrací odpověď 409 při novém zámku, jinak null. */
      const kcNekryjeObnovene = () => {
        if (sl.stav !== SCHV_SCHVALENO || !(p > 0) || zamcenaDriv || typeof podMez !== 'function') return null;
        const m = mezInfo();
        if (!m.spocteno || !schvalovaniKcNadSchvalenim(sl, m.slevaKc)) return null;
        if (novyZamek) return { ok: false, status: 409, chyba: D1_CHYBA };
        sl.stav = SCHV_CEKA; smazRozhodnuti();
        return null;
      };
      if (klicNovy && klicNovy === klicUlozeny) {                               // beze změny
        /* Rozhodnutí zůstává celé tak, jak ho uložil server — čas (B105),
         * e-mail i důvod zamítnutí (revize 13. 10.: e-mail a důvod šly
         * podvrhnout i u „beze změny"). */
        SCHV_ROZHODNUTI_POLE.forEach(k => {
          if (ulozene[k] !== undefined) sl[k] = ulozene[k]; else delete sl[k];
        });
        /* Revize SM8 R1: schválení kryje jen to, o čem se rozhodovalo. Spadla-li
         * marže od schválení pod mez (do ztráty) změnou zadání, schválení
         * neplatí a žádost znovu čeká — i když prohlížeč poslal „schváleno". */
        if (sl.stav === SCHV_SCHVALENO && p > 0 && !zamcenaDriv && typeof podMez === 'function') {
          const m = mezInfo();
          if (m.spocteno && !schvalovaniSchvaleniKryje(sl, m.pod, m.ztrata, m.slevaKc)) {
            if (novyZamek) return { ok: false, status: 409, chyba: D1_CHYBA };
            sl.stav = SCHV_CEKA; smazRozhodnuti();
          }
        }
        continue;
      }
      if (klicNovy) {
        if (!schvalovaniSmiRozhodnout(role, p, nast))
          return { ok: false, chyba: 'Slevu ' + p + ' % smí schválit nebo zamítnout jen '
            + 'nadřízený s dostatečným stropem; role ' + (role || '?') + ' na to právo nemá.' };
        if (sl.stav === SCHV_SCHVALENO && mezInfo().ztrata && !schvalovaniRoleZtrata(role))
          return { ok: false, chyba: 'Sleva ' + p + ' % by srazila cenu pod náklady (ztráta) — schválit ji '
            + 'smí jen administrátor; role ' + (role || '?') + ' na to právo nemá.' };
        if (jePodMezi() && !schvalovaniRolePodMezi(role))
          return { ok: false, chyba: 'Sleva ' + p + ' % je pod firemní mezí marže — schválit nebo '
            + 'zamítnout ji smí jen vedoucí nebo administrátor; role ' + (role || '?') + ' na to právo nemá.' };
        /* ČAS ROZHODNUTÍ HLÍDÁ SERVER (B105, audit 9. 9. 2026). Dřív se bral
         * čas z prohlížeče, ať byl jakýkoli — rozhodnutí šlo antedatovat
         * (třeba před odeslání nabídky). Čas z prohlížeče se přijme jen
         * blízko času serveru (okamžik kliknutí před autosave); jinak razí
         * server. Bez té tolerance by prohlížeč držel jiný čas než server
         * a zámek nabídky vytištěné hned po schválení by při dalším uložení
         * nesouhlasil (409; revize 13. 10.). */
        const kdy = (k) => schvalovaniKdyBlizko(sl[k], ted) ? sl[k] : ted;
        if (sl.stav === SCHV_SCHVALENO) {
          sl.schvalil = jmeno; sl.schvalilEmail = relace.email || ''; sl.schvalilKdy = kdy('schvalilKdy');
          /* Role schvalovatele z relace (SM8 #864) — pod mezí marže drží
           * schválení jen od vedení; klientskému údaji se nevěří. */
          if (role) sl.schvalilRole = role; else delete sl.schvalilRole;
          /* Co schválení kryje (revize SM8 R1) — z výpočtu serveru, ne z prohlížeče. */
          const m = mezInfo();
          if (m.pod || m.ztrata) sl.schvalenoPodMezi = true; else delete sl.schvalenoPodMezi;
          if (m.ztrata) sl.schvalenoZtrata = true; else delete sl.schvalenoZtrata;
          /* B257: do jaké částky schválení kryje — z výpočtu serveru, nikdy z těla. */
          const kc = m.spocteno ? schvalovaniKcRazitko(m.slevaKc) : undefined;
          if (kc !== undefined) sl.schvalenoKc = kc; else delete sl.schvalenoKc;
        } else {
          sl.zamitl = jmeno; sl.zamitlEmail = relace.email || ''; sl.zamitlKdy = kdy('zamitlKdy');
          delete sl.schvalilRole; delete sl.schvalenoPodMezi; delete sl.schvalenoZtrata; delete sl.schvalenoKc;
        }
        continue;
      }
      /* ROZHODNUTÍ ZPĚT NA „ČEKÁ" JEN S PRÁVEM ROZHODNOUT (B101, audit 9. 9.
       * 2026). „Vzít rozhodnutí zpět" (schvalovaniVrat) je krok nadřízeného;
       * bez změny procent ho obchodník uložením neprovede — zamítnutí by tak
       * zmizelo a žádost by se vrátila do fronty, jako by o ní nikdo nerozhodl.
       * Vrací se uložené rozhodnutí (stejně jako u cizího auto-schválení). */
      /* Revize 13. 10.: nejen „čeká" — i prázdný či automatický stav nebo
       * zamítnutí bez jména by rozhodnutí smazaly. */
      /* Výjimka: schválená sleva, kterou prohlížeč sám přepnul na zamítnutí
       * pod minimální marží (bez jména) — sleva tím do ceny nejde, takže je
       * to bezpečný směr a uložení se nesmí zastavit o kontrolu marže. */
      const podMarzi = sl.stav === SCHV_ZAMITNUTO && !sl.zamitl && ulozene && ulozene.stav === SCHV_SCHVALENO;
      /* SM8 #864: schválení, které nekryje pokles marže pod mez (neschválilo
       * ho vedení), prohlížeč vrátí na „čeká". I to je bezpečný směr — ale
       * jen když server pokles sám potvrdí, jinak by tudy šlo B101 obejít. */
      const padMez = sl.stav === SCHV_CEKA && ulozene && ulozene.stav === SCHV_SCHVALENO
        && typeof podMez === 'function' && !schvalovaniSchvaleniKryje(ulozene, mezInfo().pod, mezInfo().ztrata, mezInfo().slevaKc);
      if (klicUlozeny && !zmenaProc && !podMarzi && !padMez && !schvalovaniSmiRozhodnout(role, p, nast)) {
        SCHV_ROZHODNUTI_POLE.forEach(k => {
          if (ulozene[k] !== undefined) sl[k] = ulozene[k]; else delete sl[k];
        });
        const stop = kcNekryjeObnovene(); if (stop) return stop;   // B257 (#930)
        continue;
      }
      const autoBezeZmeny = !!ulozene && ulozene.stav === SCHV_AUTO && (+ulozene.procenta || 0) === p;
      /* Sleva dřív „zamítnutá výpočtem" se bez změny procent sama neschválí
       * (SM8 #864, bod 5; zrcadlo schvalovaniPrepocti) — čeká na rozhodnutí. */
      if (sl.stav === SCHV_AUTO && p > 0 && !zmenaProc && ulozene
          && ulozene.stav === SCHV_ZAMITNUTO && !ulozene.zamitl) {
        sl.stav = SCHV_CEKA;
        smazRozhodnuti();
        continue;
      }
      /* Revize SM8 R1: automaticky schválená sleva, kterou změna zadání
       * kalkulace nově stáhla pod mez (do ztráty), platí dál jen tehdy, když
       * ukládá role, která o takové slevě smí rozhodnout. Jinak čeká.
       * Předchozí stav nese příznak, který razí server (R3). */
      if (autoBezeZmeny && sl.stav === SCHV_AUTO && p > 0 && !zamcenaDriv && typeof podMez === 'function') {
        const m = mezInfo();
        if (m.spocteno && ((m.ztrata && !ulozene.ztrata && !schvalovaniRoleZtrata(role))
            || (m.pod && !ulozene.podMezi && !schvalovaniRolePodMezi(role)))) {
          if (novyZamek) return { ok: false, status: 409, chyba: D1_CHYBA };
          sl.stav = SCHV_CEKA; smazRozhodnuti();
          continue;
        }
      }
      /* CIZÍ ŽÁDOST SE ULOŽENÍM NESCHVÁLÍ (P1 / K16-N74). Obchodník uložil
       * 10 % jako „čeká"; vedoucí zakázku jen otevřel, jeho prohlížeč stav
       * přepočítal na „schváleno automaticky" a uložení ho zapsalo — bez
       * rozhodnutí a bez jména. Bez změny procent se automatické schválení
       * přijme jen od téže role, jaká slevu zadala; jinak se vrací uložený
       * stav. Schvaluje se výslovně (záložka Schvalování, razítko serveru). */
      if (sl.stav === SCHV_AUTO && p > 0 && !autoBezeZmeny && !zmenaProc
          && !(role && role === (ulozene && ulozene.role) && schvalovaniSmiRozhodnout(role, p, nast))) {
        SCHV_ROZHODNUTI_POLE.forEach(k => {
          if (ulozene && ulozene[k] !== undefined) sl[k] = ulozene[k]; else delete sl[k];
        });
        const stop = kcNekryjeObnovene(); if (stop) return stop;   // B257 (#930), cizí žádost
        continue;
      }
      if (sl.stav === SCHV_AUTO && p > 0 && !autoBezeZmeny && !schvalovaniSmiRozhodnout(role, p, nast))
        return { ok: false, chyba: 'Sleva ' + p + ' % je nad stropem role ' + (role || '?')
          + ' a nemůže být schválená automaticky — musí počkat na nadřízeného.' };
    }
    /* Příznaky „pod mezí" a „ztráta" razí server z vlastního výpočtu (revize
     * SM8 R3) — rejstřík a záložka Schvalování podle nich ukazují, kdo smí
     * rozhodnout. Zamčená varianta je drží z uložené verze. */
    if (typeof podMez !== 'function') continue;
    for (const cast of ['sleva', 'slevaProj']) {
      const sl = v.data[cast];
      if (!sl) continue;
      if (zamcenaDriv) {
        const ul = sv && sv.data ? sv.data[cast] : null;
        ['podMezi', 'ztrata'].forEach(k => { if (ul && ul[k] !== undefined) sl[k] = ul[k]; else delete sl[k]; });
        continue;
      }
      if (!((+sl.procenta || 0) > 0)) { delete sl.podMezi; delete sl.ztrata; continue; }
      const m = mezPro(cast);
      if (m.pod || m.ztrata) sl.podMezi = true; else delete sl.podMezi;
      if (m.ztrata) sl.ztrata = true; else delete sl.ztrata;
    }
  }
  return { ok: true };
}

/* MINIMÁLNÍ MARŽI U SLEVY OVĚŘUJE I SERVER (#341, nález B71 hloubkového
 * testu 24. 9. 2026). schvalovaniServerKontrola hlídá jen strop role —
 * marži nepočítala, takže upravený klient uložil „schváleno automaticky"
 * (nebo si nechal schválit) slevu, po které nabídka klesne pod firemní
 * minimum.
 *
 * OD SM8 #864 (J. V. 3. 12. 2026) je minimum MEZ SCHVALOVÁNÍ, ne zákaz:
 *  – ztráta (marže pod SLEVA_MEZ_ZTRATY, cena po slevě pod náklady) —
 *    platná sleva nesmí projít nikomu;
 *  – pod mezí marže platí sleva jen „schváleno automaticky" od vedení ve
 *    stropu své role (role slevy = role relace, která procenta zadala),
 *    nebo „schváleno" se `schvalilRole` z vedení (razí server).
 *
 * Server spočítá základ TÉ ČÁSTI stejně jako prohlížeč (slevaZaklad
 * v ui/common.js): OCK = souhrn.zakladCena / zakladNaklad, PROJ =
 * souhrn.celkem / naklad + doprava. Minimum bere z programu (db.slevy).
 *
 * Co se nekontroluje a proč:
 *  – varianta zamčená UŽ V ULOŽENÉ VERZI: odeslaná nabídka je doklad
 *    a server ji nepřepočítává (stejně jako B53/B59);
 *  – sleva, která neplatí (čeká, zamítnutá, 0 %): do ceny se nepropíše;
 *  – varianta, kterou jádro nespočítá: bez výsledku nejde nic tvrdit a jádro
 *    nespočítá ani tisk v prohlížeči — raději uložit než zahodit práci.
 * Čísla marže se v hlášce neuvádějí: minimum je obchodní tajemství. */
function schvalovaniZakladCasti(v, jekly, cast) {
  const d = (v && v.data) || {};
  try {
    if (cast === 'proj') {
      const r = vypocetProj(d.proj.zadani, d.proj.cenik);
      if (!r || !r.souhrn) return null;
      return { zakladCena: r.souhrn.celkem, zakladNaklad: r.souhrn.naklad + (r.souhrn.doprava || 0) };
    }
    /* VS #570: limit slevy ze součtu šachet (R3). */
    const r = (typeof vypocetOckDat === 'function') ? vypocetOckDat(d, jekly) : vypocet(d.ock.zadani, d.cenik, jekly, d.ock.fixes);
    if (!r || !r.souhrn) return null;
    return { zakladCena: r.souhrn.zakladCena, zakladNaklad: r.souhrn.zakladNaklad };
  } catch (e) { return null; }
}
/* Vyhodnocení slevy jedné strany na serveru; null = nejde spočítat. */
function schvalovaniVyhodnotCast(v, jekly, cast, nast) {
  const sl = v && v.data ? v.data[cast === 'proj' ? 'slevaProj' : 'sleva'] : null;
  if (!sl || !(+sl.procenta > 0)) return null;
  const z = schvalovaniZakladCasti(v, jekly, cast);
  if (!z || !isFinite(z.zakladCena) || !isFinite(z.zakladNaklad)) return null;
  return slevaVyhodnot(z.zakladCena, z.zakladNaklad, sl, nast || {});
}
/* Je sleva strany pod mezí marže? Pro serverovou kontrolu rozhodnutí
 * (schvalovaniServerKontrola, `podMez`). Nejde-li spočítat, bere se ANO —
 * o takové slevě pak rozhoduje jen vedení (bezpečný směr). */
function schvalovaniPodMezi(v, jekly, cast, nast) {
  return schvalovaniMezCasti(v, jekly, cast, nast).pod;
}
/* { pod, ztrata } pro serverovou kontrolu rozhodnutí. Nespočitatelná varianta:
 * pod mezí ano (rozhoduje vedení), ztráta ne (nic se neprokázalo). */
function schvalovaniMezCasti(v, jekly, cast, nast) {
  const sl = v && v.data ? v.data[cast === 'proj' ? 'slevaProj' : 'sleva'] : null;
  if (!sl || !(+sl.procenta > 0)) return { pod: false, ztrata: false, spocteno: true };
  const d = schvalovaniVyhodnotCast(v, jekly, cast, nast);
  return d ? { pod: !!d.podMarzi, ztrata: !!d.ztrata, spocteno: true, slevaKc: d.slevaKc }
    : { pod: true, ztrata: false, spocteno: false };
}
function schvalovaniServerMarze(stara, nova, jekly, nast) {
  nast = nast || {};
  const stare = (stara && Array.isArray(stara.varianty)) ? stara.varianty : [];
  const zamcena = (v) => !!(v && v.zamek && v.zamek.zamceno);
  for (const v of ((nova && Array.isArray(nova.varianty)) ? nova.varianty : [])) {
    if (!v || !v.data) continue;
    if (zamcena(stare.find(x => x && x.id === v.id))) continue;  // doklad — nepřepočítává se
    /* Vyřazená strana zakázky (P6, zámek strany) se do ceny nepropíše —
     * její slevu server neposuzuje (D6g: totéž pravidlo jako klient). */
    const vyrazena = (typeof zakazkaVyrazenaStrana === 'function') ? zakazkaVyrazenaStrana(nova) : '';
    for (const cast of ['ock', 'proj']) {
      if (cast === vyrazena) continue;
      const chyba = schvalovaniMarzeCasti(v, jekly, cast, nast);
      if (chyba) return { ok: false, chyba: chyba + ' Obnovte stránku (F5), aby se načetlo '
        + 'platné nastavení slev, a slevu upravte.' };
    }
  }
  return { ok: true };
}
/* Marže platné slevy JEDNÉ STRANY varianty ('ock' | 'proj'). Vrací větu
 * (bez čísel marže), nebo ''. Volá ji i dotisk dokumentu nové strany do
 * odeslané varianty (B153): strana vyřazená při zámku (jenProj / jenOck)
 * se tehdy neposuzovala a po vypnutí příznaku by vyšla dotiskem. */
function schvalovaniMarzeCasti(v, jekly, cast, nast) {
  nast = nast || {};
  if (!v || !v.data) return '';
  const sl = v.data[cast === 'proj' ? 'slevaProj' : 'sleva'];
  if (!slevaPlati(sl)) return '';
  const d = schvalovaniVyhodnotCast(v, jekly, cast, nast);
  if (!d) return '';
  const kde = 'Sleva ' + (+sl.procenta || 0) + ' % ('
    + (cast === 'proj' ? 'projekční práce' : 'výtahová šachta') + ', varianta „'
    + String(v.nazev || v.id) + '")';
  if (d.ztrata) {
    /* Ztrátu smí jen administrátor: zadat ve svém stropu, nebo schválit. */
    if (sl.stav === SCHV_AUTO && d.smiZtratu && !d.nadStrop) return '';
    if (sl.stav === SCHV_SCHVALENO && schvalovaniSchvaleniKryje(sl, true, true, d.slevaKc)) return '';
    return kde + ' by srazila cenu pod náklady (ztráta) — smí ji zadat nebo schválit jen administrátor.';
  }
  if (!d.podMarzi) return '';
  /* Pod mezí: auto jen vedení ve stropu, schválení jen od vedení. */
  if (sl.stav === SCHV_AUTO && d.smiPodMez && !d.nadStrop) return '';
  if (sl.stav === SCHV_SCHVALENO && schvalovaniSchvaleniKryje(sl, true, false, d.slevaKc)) return '';
  return kde + ' je pod firemní mezí marže — platí jen se schválením vedoucího nebo administrátora.';
}

if (typeof module !== 'undefined')
  module.exports = { SCHV_BEZ, SCHV_AUTO, SCHV_CEKA, SCHV_SCHVALENO, SCHV_ZAMITNUTO, SCHV_STAVY, schvalovaniKdyBlizko,
                     schvalovaniRozhodnutiKlic, schvalovaniServerKontrola, schvalovaniJedinaZmena,
                     schvalovaniZakladCasti, schvalovaniServerMarze, schvalovaniMarzeCasti,
                     schvalovaniVyhodnotCast, schvalovaniPodMezi, schvalovaniRolePodMezi,
                     schvalovaniMezCasti, schvalovaniRoleZtrata, schvalovaniSchvaleniKryje,
                     schvalovaniKcNadSchvalenim, schvalovaniKcRazitko, SCHV_KC_TOLERANCE,
                     SCHV_PORADI, SCHV_POPIS, SCHV_ROLE_VYCHOZI,
                     schvalovaniKategorie, schvalovaniStrop, schvalovaniSmiRozhodnout,
                     schvalovaniKdoMuze, schvalovaniPrepocti,
                     schvalovaniSchval, schvalovaniZamitni, schvalovaniVrat,
                     schvalovaniZaznam, schvalovaniSeznam, schvalovaniSouhrn,
                     schvalovaniZaznamRejstrik, schvalovaniSeznamRejstrik,
                     schvalovaniRejstrikNeznameKlice,
                     SCHV_REJSTRIK_POVOLENO, SCHV_REJSTRIK_SLEVA_POVOLENO, SCHV_REJSTRIK_VYJIMKA_POVOLENO };
