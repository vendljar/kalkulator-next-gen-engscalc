/* Správa účtů. GET seznam a POST { akce } — kdo smí co:
 *   'zaloz'     { email, jmeno, titul, funkce, telefon, role, heslo }
 *                                              — nový účet         (jen Administrátor)
 *   'heslo'     { email, heslo }               — reset cizího hesla (jen Administrátor;
 *                rozhodnutí 3. 8. 2026: reset hesla dělá vždy administrátor)
 *   'role'      { email, role }                — změna role        (jen Administrátor)
 *   'aktivni'   { email, aktivni }             — zapnout/vypnout   (jen Administrátor)
 *   'mojeheslo' { stare, nove }                — VLASTNÍ heslo     (každý přihlášený)
 *   'profil'    { jmeno, titul, funkce, telefon [, email] }
 *                                              — údaje pod nabídku (svoje každý,
 *                                                cizí jen Administrátor)
 *   'podpis'    { obrazek [, email] }          — sken podpisu s razítkem (dtto)
 *   'archiv'    { email, archiv }              — odsunout účet do archivu (jen Administrátor)
 *   'prevod'    { email, na }                  — převést zakázky po kolegovi (jen Administrátor)
 *   'smaz'      { email [, i_se_zakazkami] }   — nevratné smazání účtu (jen Administrátor)
 *
 * Pole `hesloSpravce` (B77, 13. 10. 2026, rozhodnutí J. V.): vlastní heslo
 * přihlášeného správce. Povinné u 'zaloz' s rolí Administrátor, u 'role'
 * povyšující na Administrátora a u 'heslo' (reset cizího hesla) — bez něj
 * by kdo má cookie správce založil či povýšil vlastní správcovský účet nebo
 * převzal účet kolegy resetem. Ověřuje lib/sdilene.mjs potvrdHesloSpravce
 * (stejná brzda jako 'mojeheslo'). Od #517 (SEC-I7, J. V. 26. 10. 2026) i u
 * 'smaz', 'aktivni' (vypnutí), 'archiv' (archivace) a 'role' (snížení),
 * míří-li na jiný účet s rolí Administrátor. Od #930 (B261, J. V. 21. 12. 2026)
 * i u 'profil' a 'podpis' jiného účtu s rolí Administrátor.
 *
 * Proč 'mojeheslo' vyžaduje staré heslo: relace je cookie. Kdyby stačila
 * cookie sama, kdokoli u odemčeného počítače by tiše změnil heslo a účet
 * ukradl. Se starým heslem změnu provede jen ten, kdo ho zná. Administrátorský
 * reset staré heslo nechce z principu — je pro případ, že se zapomnělo.
 *
 * Proč 'profil' a 'podpis' zvládne každý sám (5. 8. 2026, #145): telefon
 * a podpis se propisují do cenové nabídky. Kdyby je směl měnit jen správce,
 * v praxi by se neměnily vůbec — nikdo mu kvůli novému číslu psát nebude
 * a z nabídek by odcházel starý kontakt. Cizí profil ale nikdo přepsat
 * nesmí: s cizím podpisem by šla poslat nabídka jménem kolegy. */
import { uloziste, otiskHesla, hesloSedi, vyzadujRoli, json, ROLE, ADMIN_EMAIL,
         aktivitaCti, AKTIVITA_ULOZISTE,
         PODPIS_ULOZISTE, podpisZkontroluj, hesloVerzeUctu, relaceCookie,
         emailPlatny, hesloPlatne, HESLO_PRAVIDLO, SMAZANI_ULOZISTE,
         bezHlavnihoUctu, POKUSY_MAX, zpozdeniMs, pockej, pokusyZacatek, pokusyUspech,
         pokusyAdresaNadLimit, adresaKlienta, potvrdHesloSpravce, vyhradne,
         textovaPoleChyba, hloubkaChyba } from '../lib/sdilene.mjs';

/* VERZE HESLA NOVÉHO ÚČTU (B76, hloubkový test 24. 9. 2026). Relace nese
 * verzi hesla účtu a účet bez pole má verzi 0 (B6). Smazaný a znovu založený
 * účet tak začínal zase na nule — a cookie vydaná PŘED smazáním (12 hodin
 * platnosti) v něm zase platila. Nový účet proto dostane verzi, kterou žádná
 * dřívější relace nést nemůže: čas založení v milisekundách. Reset a změna
 * hesla ji dál zvyšují o jedničku, obnova ze zálohy ji nikdy nesníží (B31). */
const hesloVerzeNova = () => Date.now();

/* Text z formuláře: ořízne okolní mezery a nepustí dál román. Telefon se
 * jinak NEUPRAVUJE — každý si ho píše po svém („+420 602 590 945",
 * „602590945", klidně i s linkou — a do nabídky patří tak, jak ho zadal. */
const text = (v, max = 120) => String(v == null ? '' : v).trim().slice(0, max);
/* Jméno bez ostrých závorek (B95, #347, 15. 10. 2026): razítko zámku
 * a odemčení je „jméno <e-mail>" — jméno „Jan <reditel@…>" by napodobilo
 * cizí razítko. */
const jmenoText = (v) => text(String(v == null ? '' : v).replace(/[<>]/g, ''));

/* Kniha smazaných účtů (akce 'smaz', 11. 8. 2026). Samostatné úložiště, ne
 * klíč v „uzivatele": seznam účtů i obě zálohy procházejí VŠECHNY klíče
 * úložiště účtů a co v nich najdou, považují za účet. Záznam o smazání
 * uložený mezi nimi by se tak vozil v zálohách jako podivný poloúčet bez
 * hesla a role. Takhle je stranou a nikomu nepřekáží. Jméno úložiště je
 * od 9. 9. 2026 v lib/sdilene.mjs (SMAZANI_ULOZISTE), protože knihu čte
 * i obnova ze zálohy (B30). */

/* Počet zakázek česky. „1 zakázku", „3 zakázky", „7 zakázek" — hláška, kterou
 * si správce přečte v okamžiku, kdy mu server smazání odmítne, má znít jako
 * věta, ne jako výpis z databáze. */
const zakazekSlovem = (n) => n + (n === 1 ? ' zakázku' : (n >= 2 && n <= 4 ? ' zakázky' : ' zakázek'));

/* Klíče zakázek, u kterých je daný účet podepsaný jako AUTOR (tj. „kdo to má
 * dnes na starost"). Poškozená zakázka se přeskočí — jedna vadná položka
 * nesmí zastavit celou akci, stejně jako u převodu. */
async function zakazkyAutora(sz, email) {
  const klice = (await sz.seznam('z/')) || [];
  const moje = [];
  for (const k of klice) {
    let zak = null;
    try { zak = await sz.cti(k); } catch (e) { zak = null; }
    if (zak && String(zak.autor || '').toLowerCase() === email) moje.push(k);
  }
  return moje;
}

export default async (req) => {
  const prihlaseni = await vyzadujRoli(req);            // nejdřív jen: kdo jsi?
  if (prihlaseni.chyba) return prihlaseni.chyba;
  const relace = prihlaseni.relace;
  const u = await uloziste('uzivatele');

  /* --- vlastní heslo: jediná akce dostupná bez role Administrátor --- */
  if (req.method === 'POST') {
    let t; try { t = await req.json(); } catch (e) { return json({ ok: false, chyba: 'Vstup není platný JSON.' }, 400); }
    { const stop = hloubkaChyba(t); if (stop) return stop; }   // SEC-M2 (#542): hluboké vnoření → 400, ne 500
    /* Tělo JSON `null`, číslo nebo pole (B131): dřív výjimka a 500. */
    if (!t || typeof t !== 'object' || Array.isArray(t)) return json({ ok: false, chyba: 'Vstup musí být objekt JSON.' }, 400);
    /* SEC-N1 (#514): objekt v textovém poli → 400, ne 500. */
    { const stop = textovaPoleChyba(t, ['akce', 'email', 'stare', 'nove', 'heslo', 'hesloSpravce', 'jmeno',
        'titul', 'funkce', 'telefon', 'role', 'na', 'obrazek']); if (stop) return stop; }

    if (t.akce === 'mojeheslo') {
      const ucet = await u.cti(relace.email);
      if (!ucet) return json({ ok: false, chyba: 'Účet neexistuje.' }, 404);
      /* BRZDA I NA STARÉ HESLO (B77, hloubkový test 24. 9. 2026). Kdo se
       * dostal k odemčenému počítači nebo k cookie, mohl tudy hádat heslo
       * bez omezení — a s ním účet převzít natrvalo. Počítadlo je TÉŽ jako
       * u přihlášení (stejný e-mail, stejná adresa): nad limitem adresy 429
       * hned, nad limitem e-mailu 429 jen u špatného hesla (#92 — majitel
       * se správným heslem projde), úspěch počítadlo e-mailu vynuluje. */
      const ip = adresaKlienta(req);
      const pokusy = await pokusyZacatek(relace.email, ip);
      if (pokusyAdresaNadLimit(pokusy))
        return json({ ok: false, chyba: 'Příliš mnoho neúspěšných pokusů z této adresy. Zkuste to za '
          + 'několik minut znovu, nebo se ozvěte správci.' }, 429);
      await pockej(zpozdeniMs(pokusy.email.n));
      if (!hesloSedi(String(t.stare || ''), ucet.heslo)) {
        if (pokusy.email.n > POKUSY_MAX)
          return json({ ok: false, chyba: 'Příliš mnoho neúspěšných pokusů. Zkuste to za '
            + 'několik minut znovu, nebo se ozvěte správci.' }, 429);
        return json({ ok: false, chyba: 'Staré heslo nesouhlasí.' }, 401);
      }
      await pokusyUspech(relace.email, ip);
      if (!hesloPlatne(t.nove))
        return json({ ok: false, chyba: HESLO_PRAVIDLO }, 400);
      const otisk = otiskHesla(t.nove);
      /* ZÁPIS NA ČERSTVÝ ZÁZNAM (SEC-S2, #514, audit S1 23. 10. 2026). Účet
       * přečtený na začátku se dřív zapsal celý — mezi čtením a zápisem leží
       * počítadla pokusů, čekání brzdy (okno si útočník roztáhne sám
       * neúspěšnými pokusy) a scrypt. Souběžné snížení role, vypnutí nebo
       * smazání účtu správcem se tak vrátilo zpět (smazaný účet ožil).
       * Teď se účet těsně před zápisem přečte znovu: chybí, je vypnutý,
       * archivovaný nebo má jinou verzi či otisk hesla → 409 a nic se
       * nezapíše; jinak se na čerstvý záznam přepíšou jen pole hesla. */
      const zmeneny = await vyhradne('uzivatele/' + relace.email, async () => {
        const cerstvy = await u.cti(relace.email);
        if (!cerstvy || cerstvy.aktivni === false || cerstvy.archiv
            || hesloVerzeUctu(cerstvy) !== hesloVerzeUctu(ucet) || cerstvy.heslo !== ucet.heslo) return null;
        cerstvy.heslo = otisk;
        /* Změna hesla zneplatní všechny dosavadní relace (B6) — i tuhle,
         * proto se hned vydá nová cookie, ať se uživatel nemusí přihlašovat. */
        cerstvy.hesloVerze = hesloVerzeUctu(cerstvy) + 1;
        cerstvy.hesloZmeneno = new Date().toISOString(); cerstvy.hesloZmenil = relace.email;
        await u.zapis(relace.email, cerstvy);
        return cerstvy;
      });
      if (!zmeneny)
        return json({ ok: false, chyba: 'Účet se během změny hesla změnil (zásah správce nebo jiné okno). '
          + 'Heslo se nezměnilo — přihlaste se znovu a zkuste to ještě jednou.' }, 409);
      return json({ ok: true, email: zmeneny.email }, 200, { 'Set-Cookie': relaceCookie(zmeneny) });
    }

    /* --- vlastní profil a podpis: svůj každý, cizí jen administrátor ---
     *
     * Chybějící `email` v těle znamená „můj účet". Když ho někdo pošle,
     * musí na cizí účet mít právo — a rozhoduje se podle role z databáze
     * (vyzadujRoli), ne podle cookie. */
    if (t.akce === 'profil' || t.akce === 'podpis') {
      const cil = String(t.email || relace.email).trim().toLowerCase();
      if (cil !== relace.email && relace.role !== 'Administrátor')
        return json({ ok: false, chyba: 'Cizí profil smí měnit jen administrátor.' }, 403);
      /* Zásah do CIZÍHO profilu stojí na ochraně hlavního účtu o řádek níž
       * (B28). Bez adresy hlavního účtu ta ochrana neplatí (B54). */
      if (cil !== relace.email) { const stop = bezHlavnihoUctu(); if (stop) return stop; }
      /* Profil a podpis hlavního účtu smí měnit jen on sám (audit 23. 8. 2026,
       * B28) — jinak by vedlejší správce nahrál cizí podpis pod nabídky
       * „podepsané" hlavním administrátorem. Stejná pojistka jako u hesla (B7). */
      if (cil === ADMIN_EMAIL && relace.email !== ADMIN_EMAIL)
        return json({ ok: false, chyba: 'Profil a podpis hlavního administrátora mění jen on sám.' }, 403);
      const u2 = await uloziste('uzivatele');
      const ucet = await u2.cti(cil);
      if (!ucet) return json({ ok: false, chyba: 'Účet neexistuje.' }, 404);
      /* B261 (audit 20. 11. 2026, J. V. 21. 12. 2026, #930): profil a podpis
       * JINÉHO účtu s rolí Administrátor jen s vlastním heslem přihlášeného
       * správce — jako smazání, vypnutí a snížení role (SEC-I7). Jinak by
       * ukradená cookie správce stačila k podstrčení telefonu nebo skenu
       * podpisu do nabídek a smluv kolegy-správce. Vlastní profil a cizí
       * účty ostatních rolí heslo nechtějí. */
      if (cil !== relace.email && ucet.role === 'Administrátor') {
        const stop = await potvrdHesloSpravce(req, relace, t.hesloSpravce);
        if (stop) return stop;
      }

      if (t.akce === 'profil') {
        /* Jmenovitě vypsaná políčka, žádné kopírování celého těla. Kdyby se
         * do účtu slil přijatý objekt, stačilo by k povýšení poslat vlastní
         * profil s polem `role` — a e-mail (klíč záznamu) by šlo přepsat
         * na cizí. Proto se přebírá jen to, co sem opravdu patří. */
        /* Validace i meze délek jsou TYTÉŽ jako při založení účtu (akce
         * 'zaloz' níž) — úprava existujícího účtu správcem (#UE, J. V.
         * 18. 11. 2026, tlačítko Upravit…) nesmí být volnější cestou. */
        const pred = { jmeno: ucet.jmeno || '', titul: ucet.titul || '', funkce: ucet.funkce || '',
                       telefon: ucet.telefon || '' };
        if ('jmeno' in t) ucet.jmeno = jmenoText(t.jmeno);   // B95
        if ('titul' in t) ucet.titul = text(t.titul, 40);
        if ('funkce' in t) ucet.funkce = text(t.funkce, 80);
        if ('telefon' in t) ucet.telefon = text(t.telefon, 40);
        /* Kdo kontakt naposled změnil (B148, audit 12. 10. 2026) — správce
         * mění i cizí kontakty (tlačítko Upravit…, dřív Kontakt…), a bez razítka se pak
         * nedalo dohledat, kdo telefon pod nabídkami přepsal. Jako u podpisu:
         * kdo z relace, ne z těla požadavku. */
        /* Účty vlastní protokol změn nemají; razítko proto nese i seznam
         * změněných polí (#UE) — bez hodnot, aby se osobní údaje nevozily
         * podruhé. */
        const pole = Object.keys(pred).filter(k => (ucet[k] || '') !== pred[k]);
        ucet.zmenil = { kdo: relace.email, kdy: new Date().toISOString(), pole };
        /* Jen pole profilu na čerstvý záznam (SEC-S2 / B156, #514): celý účet
         * přečtený výš by vrátil souběžný zásah správce nebo změnu hesla. */
        const cerstvy = await u2.cti(cil);
        if (!cerstvy) return json({ ok: false, chyba: 'Účet neexistuje.' }, 404);
        for (const k of ['jmeno', 'titul', 'funkce', 'telefon', 'zmenil']) if (k in ucet) cerstvy[k] = ucet[k];
        await u2.zapis(cil, cerstvy);
        return json({ ok: true, email: cerstvy.email, jmeno: cerstvy.jmeno || '',
          titul: cerstvy.titul || '', funkce: cerstvy.funkce || '', telefon: cerstvy.telefon || '' });
      }

      const kontrola = podpisZkontroluj(t.obrazek);
      if (!kontrola.ok) return json({ ok: false, chyba: kontrola.chyba }, 400);
      const p = await uloziste(PODPIS_ULOZISTE);
      await p.zapis(cil, { obrazek: kontrola.obrazek, zmeneno: new Date().toISOString(),
        zmenil: relace.email });
      return json({ ok: true, email: cil, podpis: kontrola.obrazek ? 'uložen' : 'odebrán' });
    }

    /* --- všechno ostatní jen Administrátor --- */
    if (relace.role !== 'Administrátor')
      return json({ ok: false, chyba: 'K této akci je potřeba role: Administrátor.' }, 403);
    /* Odtud dál jsou akce, které hlavní účet chrání porovnáním s ADMIN_EMAIL
     * (reset hesla, role, zapnutí, archiv, převod, smazání). Bez té adresy
     * ochrany neplatí, takže se neobsluhují vůbec (B54). */
    { const stop = bezHlavnihoUctu(); if (stop) return stop; }

    const email = String(t.email || '').trim().toLowerCase();
    if (!email) return json({ ok: false, chyba: 'Chybí e-mail.' }, 400);
    /* Tvar e-mailu (B16, 22. 8. 2026): je to klíč v úložišti a jméno účtu —
     * bez mezer, s jedním @, nanejvýš 254 znaků. */
    if (t.akce === 'zaloz' && !emailPlatny(email))
      return json({ ok: false, chyba: 'E-mail nemá platný tvar.' }, 400);
    let ucet = await u.cti(email);
    /* NN B240: snímek účtu před akcí — zápis na konci přenese jen pole, která
     * akce změnila, na ČERSTVĚ přečtený účet (viz uctemZapisZmeny). */
    const ucetPred = ucet ? JSON.parse(JSON.stringify(ucet)) : null;
    /* ZÁSAH DO JINÉHO SPRÁVCE JEN S HESLEM (SEC-I7, rozhodnutí J. V.
     * 26. 10. 2026, #517). Smazání, vypnutí, archivace a snížení role
     * účtu, který je Administrátor, chtějí vlastní heslo přihlášeného
     * správce jako B77 — jinak by s ukradenou cookie správce šlo smazat
     * všechny účty kromě hlavního. Hlavní účet chrání pojistky níž;
     * zapnutí, návrat z archivu a zásah do ostatních rolí heslo nechtějí. */
    const jinySpravce = !!ucet && ucet.role === 'Administrátor' && email !== relace.email;
    const hesloJinySpravce = () => potvrdHesloSpravce(req, relace, t.hesloSpravce);

    if (t.akce === 'zaloz') {
      if (ucet) return json({ ok: false, chyba: 'Účet už existuje.' }, 400);
      /* Whitelist rolí musí zůstat i u zakládání (nález při slučování dávek
       * 23. 8. 2026 — patch 3. dávky ho při přepisu větve `zaloz` vypustil).
       * Bez něj by vznikl účet s rolí, kterou matice práv nezná: nikam by se
       * nedostal, ale ani by nešel opravit jinak než ručně v úložišti. */
      if (!ROLE.includes(t.role)) return json({ ok: false, chyba: 'Neznámá role.' }, 400);
      if (!hesloPlatne(t.heslo))
        return json({ ok: false, chyba: HESLO_PRAVIDLO }, 400);
      /* Nový SPRÁVCE jen s heslem toho, kdo ho zakládá (B77, 13. 10. 2026). */
      if (t.role === 'Administrátor') {
        const stop = await potvrdHesloSpravce(req, relace, t.hesloSpravce);
        if (stop) return stop;
      }
      ucet = { email, jmeno: jmenoText(t.jmeno), titul: text(t.titul, 40),   // B95
               funkce: text(t.funkce, 80), telefon: text(t.telefon, 40), role: t.role,
               heslo: otiskHesla(t.heslo), zalozen: new Date().toISOString(),
               zalozil: relace.email, aktivni: true,
               hesloVerze: hesloVerzeNova() };          // B76: stará cookie nesmí ožít
      /* ZNOVU ZALOŽENÝ ÚČET SE Z KNIHY SMAZANÝCH VYŠKRTNE (nález B50, 14. 9. 2026).
       *
       * Knihu čte obnova, aby z otisku neoživila účet, který mezitím někdo
       * smazal (B30). Jenže záznam v ní zůstával napořád — i když správce
       * tentýž e-mail vědomě založil znovu. Takový účet pak každá obnova
       * potichu přeskakovala: existoval, fungoval, ale ze zálohy se nikdy
       * neobnovil. Vědomé založení je novější rozhodnutí než staré smazání,
       * takže knihu přepisuje.
       *
       * Selhání zápisu nesmí shodit založení účtu — kniha je pojistka proti
       * oživení, ne podmínka existence. */
      try { await (await uloziste(SMAZANI_ULOZISTE)).smaz(email); }
      catch (e) { /* účet vznikne i tak; v knize zůstane osiřelý záznam */ }
    } else if (!ucet) {
      return json({ ok: false, chyba: 'Účet neexistuje.' }, 404);
    } else if (t.akce === 'heslo') {
      /* Heslo hlavního účtu si mění jen on sám (B7, 22. 8. 2026). Pojistky
       * kryly roli, vypnutí, archiv i smazání — ne heslo: vedlejší správce
       * by si resetem vzal účet, který nikdo nemůže vypnout ani degradovat. */
      if (email === ADMIN_EMAIL && relace.email !== ADMIN_EMAIL)
        return json({ ok: false, chyba: 'Heslo hlavního administrátora si mění jen on sám.' }, 403);
      /* VLASTNÍ HESLO JEN SE STARÝM (B77-zbytek, audit 9. 9./12. 10. 2026).
       * Reset je pro cizí, zapomenuté heslo. Na vlastní účet by obešel
       * 'mojeheslo' — bez starého hesla a bez brzdy: kdo se dostal
       * k odemčenému počítači nebo cookie správce, převzal by jeho účet
       * natrvalo (i hlavní — výjimka výš ho na sebe pustí). */
      if (email === relace.email)
        return json({ ok: false, chyba: 'Vlastní heslo si změňte přes „Změnit heslo" (se starým heslem).' }, 403);
      if (!hesloPlatne(t.heslo))
        return json({ ok: false, chyba: HESLO_PRAVIDLO }, 400);
      /* Reset cizího hesla jen s vlastním heslem správce (B77, 13. 10. 2026)
       * — jinak by cookie správce stačila k převzetí kteréhokoli účtu. */
      { const stop = await potvrdHesloSpravce(req, relace, t.hesloSpravce); if (stop) return stop; }
      ucet.heslo = otiskHesla(t.heslo);
      ucet.hesloVerze = hesloVerzeUctu(ucet) + 1;                       // B6: odhlásí dosavadní relace
      ucet.hesloZmeneno = new Date().toISOString(); ucet.hesloZmenil = relace.email;
    } else if (t.akce === 'role') {
      if (!ROLE.includes(t.role)) return json({ ok: false, chyba: 'Neznámá role.' }, 400);
      if (email === ADMIN_EMAIL && t.role !== 'Administrátor')
        return json({ ok: false, chyba: 'Hlavnímu administrátorovi roli nesnižuj — zamkl by sis dveře.' }, 400);
      /* Vlastní roli si správce nesnižuje (B15) — přišel by o přístup hned
       * (vyzadujRoli čte účet) a nemohl by to vrátit. Stejný guard jako u smazání. */
      if (email === relace.email && t.role !== 'Administrátor')
        return json({ ok: false, chyba: 'Vlastní roli si nesnižujte — o přístup byste přišli okamžitě. Požádejte jiného administrátora.' }, 400);
      /* Povýšení na Administrátora jen s vlastním heslem správce (B77,
       * 13. 10. 2026). Snížení role ani ponechání správce heslo nechce. */
      if (t.role === 'Administrátor' && ucet.role !== 'Administrátor') {
        const stop = await potvrdHesloSpravce(req, relace, t.hesloSpravce);
        if (stop) return stop;
      }
      if (jinySpravce && t.role !== 'Administrátor') {   // SEC-I7
        const stop = await hesloJinySpravce(); if (stop) return stop;
      }
      ucet.role = t.role;
    } else if (t.akce === 'aktivni') {
      /* Jen skutečné true/false (nález B74 hloubkového testu 24. 9. 2026).
       * Pojistky níž hlídaly `=== false`, ale zápis bral `!!t.aktivni` —
       * `aktivni: 0` nebo `""` tak vypnulo hlavní i vlastní účet. */
      if (typeof t.aktivni !== 'boolean')
        return json({ ok: false, chyba: 'Hodnota „aktivni" musí být true nebo false.' }, 400);
      if (email === ADMIN_EMAIL && t.aktivni === false)
        return json({ ok: false, chyba: 'Hlavní administrátorský účet nejde vypnout.' }, 400);
      if (email === relace.email && t.aktivni === false)
        return json({ ok: false, chyba: 'Vlastní účet si nevypínejte — zamkl byste si dveře.' }, 400);
      /* Archivovaný účet se zapnutím neobživí (B15): archiv slibuje, že se
       * účet nikdy nepřihlásí. Nejdřív zrušit archiv, pak zapnout. */
      if (t.aktivni && ucet.archiv)
        return json({ ok: false, chyba: 'Účet je archivovaný. Nejdřív zrušte archivaci, pak ho zapněte.' }, 400);
      if (jinySpravce && t.aktivni === false) {   // SEC-I7
        const stop = await hesloJinySpravce(); if (stop) return stop;
      }
      /* Vypnutí zneplatní dosavadní relace i pro dobu po případném zapnutí
       * (B76): vypnutý účet server nepustí (vyzadujRoli), ale cookie z doby
       * před vypnutím by po zapnutí zase platila. */
      if (!t.aktivni && ucet.aktivni !== false) ucet.hesloVerze = hesloVerzeUctu(ucet) + 1;
      ucet.aktivni = !!t.aktivni;
    } else if (t.akce === 'archiv') {
      if (typeof t.archiv !== 'boolean')   // totéž co u 'aktivni' (B74)
        return json({ ok: false, chyba: 'Hodnota „archiv" musí být true nebo false.' }, 400);
      /* Archivace (11. 8. 2026) — třetí stav vedle „zapnutý" a „vypnutý".
       *
       * Účet po odchodu kolegy se dnes vypne, ale zůstane v seznamu navždy.
       * Po roce je v něm víc bývalých než současných a správce v něm hledá.
       * Smazat ho přitom nejde: jeho jméno je podepsané pod odeslanými
       * nabídkami a pod rozhodnutími o slevách, a ta razítka musí zůstat
       * čitelná. Archiv je proto jen odsunutí z očí — účet se nemaže,
       * jen se nezobrazuje v běžném seznamu a nedá se jím přihlásit. */
      if (email === ADMIN_EMAIL && t.archiv)
        return json({ ok: false, chyba: 'Hlavní administrátorský účet nejde archivovat.' }, 400);
      /* Vlastní účet si správce nearchivuje (audit 23. 8. 2026, B31) — archiv
       * nastaví aktivni=false, takže by se sám zamkl (jako B15 u vypnutí). */
      if (email === relace.email && t.archiv)
        return json({ ok: false, chyba: 'Vlastní účet si nearchivujte — zamkl byste si dveře.' }, 400);
      if (jinySpravce && t.archiv) {   // SEC-I7
        const stop = await hesloJinySpravce(); if (stop) return stop;
      }
      ucet.archiv = !!t.archiv;
      if (ucet.archiv) {
        if (ucet.aktivni !== false) ucet.hesloVerze = hesloVerzeUctu(ucet) + 1;   // B76
        ucet.aktivni = false;          // archivovaný účet se nikdy nepřihlásí
        ucet.archivKdy = new Date().toISOString();
        ucet.archivKdo = relace.email;
      } else {
        delete ucet.archivKdy; delete ucet.archivKdo;
      }
    } else if (t.akce === 'prevod') {
      /* Převod zakázek po odcházejícím kolegovi (11. 8. 2026).
       *
       * Archivovat účet nestačí — práce po něm zůstane podepsaná jménem,
       * které už ve firmě není, a nikdo neví, na koho se s ní obrátit.
       * Tahle akce přepíše AUTORA zakázek na jiného, činného kolegu.
       *
       * Co se NEPŘEPISUJE: razítka na odeslaných nabídkách a podpisy pod
       * rozhodnutími o slevách. Ta říkají, kdo co tehdy udělal, a přepsat
       * je by znamenalo přepsat historii. Autor je „kdo to má dnes na
       * starost", ne „kdo to tehdy počítal". */
      const na = String(t.na || '').trim().toLowerCase();
      if (!na) return json({ ok: false, chyba: 'Chybí e-mail kolegy, na kterého se má převést.' }, 400);
      if (na === email) return json({ ok: false, chyba: 'Převádět na tentýž účet nedává smysl.' }, 400);
      const cil = await u.cti(na);
      if (!cil) return json({ ok: false, chyba: 'Cílový účet neexistuje.' }, 404);
      if (cil.aktivni === false || cil.archiv)
        return json({ ok: false, chyba: 'Převádět jde jen na činný účet — '
          + 'na vypnutý nebo archivovaný by se práce ztratila podruhé.' }, 400);

      const sz = await uloziste('zakazky');
      const klice = (await sz.seznam('z/')) || [];
      let prevedeno = 0, preskoceno = 0;
      for (const k of klice) {
        /* Čtení a zápis zakázky ve výhradním úseku uložení (SEC-S1, #514) —
         * jinak by převod vrátil zakázku do stavu před souběžným uložením
         * (i se zámkem odeslané nabídky). */
        const vysl = await vyhradne('zakazky/' + k, async () => {
          let zak = null;
          /* Jedna poškozená zakázka nesmí zastavit převod zbytku — správce by
           * netušil, kde skončil, a spustil by to znovu. */
          try { zak = await sz.cti(k); } catch (e) { zak = null; }
          if (!zak) return 'preskoceno';
          if (String(zak.autor || '').toLowerCase() !== email) return '';
          zak.autor = na;
          try { await sz.zapis(k, zak); return 'prevedeno'; } catch (e) { return 'preskoceno'; }
        });
        if (vysl === 'prevedeno') prevedeno++;
        else if (vysl === 'preskoceno') preskoceno++;
      }
      /* Rejstřík se přestavuje ze zakázek, ne obráceně — aby v něm zůstal
       * jediný zdroj pravdy, přepíše se autor i v něm. */
      const rej = await sz.cti('_rejstrik');
      if (rej && Array.isArray(rej.zakazky)) {
        rej.zakazky.forEach((z) => {
          if (z && String(z.autor || '').toLowerCase() === email) z.autor = na;
        });
        await sz.zapis('_rejstrik', rej);
      }
      /* Účet odcházejícího se NEZAPISUJE (B92, #347, 15. 10. 2026). Převod
       * na něm nic nemění, a kopie přečtená před průchodem všemi zakázkami
       * by na konci vrátila souběžnou změnu hesla, role nebo vypnutí. */
      return json({ ok: true, email, na, prevedeno, preskoceno });
    } else if (t.akce === 'smaz') {
      /* Smazání účtu (11. 8. 2026) — třetí akce v rodině vedle 'archiv'
       * a 'prevod', a jediná NEVRATNÁ. Archiv účet jen odsune z očí, převod
       * mu odebere práci; tohle ho odstraní z databáze nadobro.
       *
       * JAK SE MAŽE, KDYŽ ÚLOŽIŠTĚ MAZAT NEUMÍ
       * Naše obálka nad Netlify Blobs (lib/sdilene.mjs) nabízí jen `cti`,
       * `zapis` a `seznam` — odstranit klíč nejde. Účet se proto přepíše
       * NÁHROBKEM: na jeho klíč se zapíše prázdno (JSON null). Klíč v úložišti
       * zůstane, ale `cti` nad ním vrátí totéž co nad klíčem, který nikdy
       * neexistoval — a přesně o to jde. Všechna místa, kudy se účet čte,
       * se tím chovají správně bez jediné úpravy:
       *   · vyzadujRoli (lib/sdilene.mjs)  → `if (!ucet)` → 401, i s platnou
       *     cookie vydanou PŘED smazáním (relace žije 12 hodin, účet ne);
       *   · přihlášení (functions/prihlaseni.mjs) → `!!ucet` neprojde;
       *   · seznam účtů níž v tomhle souboru → `if (!x)` záznam přeskočí;
       *   · záloha ke stažení i noční otisk (functions/zaloha.mjs,
       *     lib/zalohovani.mjs) → obě mají `if (x)`, takže smazaný účet
       *     neputuje do ŽÁDNÉ NOVÉ zálohy.
       * Ve starším otisku (pořízeném před smazáním) ale účet dál leží,
       * a náhrobek `null` v obnově vypadá jako „nový záznam" (audit
       * 9. 9. 2026, B30). Obnova (functions/obnova.mjs) proto knihu
       * smazaných čte a účet z ní neoživí — vědomé oživení je samostatný
       * krok správce, ne vedlejší účinek obnovy.
       * Kdo, kdy a kolik zakázek — to se zapíše do knihy smazaných účtů
       * (SMAZANI_ULOZISTE) stranou. Do samotného náhrobku to jít nemůže:
       * jakýkoli obsah by z něj udělal záznam, který někde projde jako účet.
       *
       * CO SE NEMAŽE A NEPŘEPISUJE
       * Razítka pod odeslanými nabídkami (`zamek.kdo`) a podpisy pod
       * rozhodnutími o slevách (`sleva.schvalil`, `sleva.zamitl`). Ta říkají,
       * kdo co TEHDY udělal, a přepsat je by znamenalo přepsat historii —
       * nabídka, kterou zákazník drží v ruce, by najednou byla ničí.
       * Až sem někdo za půl roku přijde „uklidit i tohle": nedělej to. */
      if (email === ADMIN_EMAIL)
        return json({ ok: false, chyba: 'Hlavní administrátorský účet smazat nejde — '
          + 'zamkli byste si tím dveře od vlastní databáze.' }, 400);
      if (email === relace.email)
        return json({ ok: false, chyba: 'Sám sebe smazat nemůžete. Ať vás smaže jiný '
          + 'administrátor — jinak byste se odřízli uprostřed práce.' }, 400);
      if (jinySpravce) { const stop = await hesloJinySpravce(); if (stop) return stop; }   // SEC-I7

      /* Zakázky napřed. Účet podepsaný pod prací se nesmí ztratit dřív, než
       * práce dostane nového hospodáře: jinak by zakázky zůstaly podepsané
       * e-mailem, který už neexistuje, a nikdo by nevěděl, čí jsou. */
      const sz = await uloziste('zakazky');
      const moje = await zakazkyAutora(sz, email);
      const iSeZakazkami = t.i_se_zakazkami === true;
      if (moje.length && !iSeZakazkami)
        return json({ ok: false, zakazek: moje.length,
          chyba: 'Účet ' + email + ' má na sobě ' + zakazekSlovem(moje.length)
            + '. Nejdřív je převeďte na jiného kolegu (akce „Převést zakázky"), '
            + 'jinak by zůstaly podepsané e-mailem, který už neexistuje.' }, 409);

      /* Přebití přepínačem `i_se_zakazkami`: účet zmizí, ale odkaz na sebe
       * po sobě nechat nesmí — autor se přepíše na PRÁZDNO, tedy „nikdo",
       * ne na adresu, která už nikomu nepatří. Tlačítko v prohlížeči na to
       * schválně není: kdo přepínač použije, musí ho poslat vědomě. */
      let odepsano = 0, preskoceno = 0;
      for (const k of moje) {
        const vysl = await vyhradne('zakazky/' + k, async () => {   // SEC-S1, viz převod
          let zak = null;
          try { zak = await sz.cti(k); } catch (e) { zak = null; }
          if (!zak) return false;
          zak.autor = '';
          try { await sz.zapis(k, zak); return true; } catch (e) { return false; }
        });
        if (vysl) odepsano++; else preskoceno++;
      }
      if (odepsano) {
        const rej = await sz.cti('_rejstrik');
        if (rej && Array.isArray(rej.zakazky)) {
          rej.zakazky.forEach((z) => {
            if (z && String(z.autor || '').toLowerCase() === email) z.autor = '';
          });
          await sz.zapis('_rejstrik', rej);
        }
      }

      /* Podpis leží v samostatném úložišti (PODPIS_ULOZISTE), takže by
       * smazání účtu přežil. Sken podpisu s razítkem člověka, který
       * v aplikaci není, nemá na serveru co dělat — a kdyby se e-mail
       * jednou použil znovu, podepisoval by se jím někdo cizí. */
      try { await (await uloziste(PODPIS_ULOZISTE)).zapis(email, null); } catch (e) { /* podpis tam být nemusel */ }
      /* #ON: čas poslední aktivity a odhlášení smazaného účtu nemá co ležet dál. */
      try { const sa = await uloziste(AKTIVITA_ULOZISTE); await sa.zapis('a/' + email, null); await sa.zapis('o/' + email, null); }
      catch (e) { /* best-effort */ }

      const kdy = new Date().toISOString();
      await (await uloziste(SMAZANI_ULOZISTE)).zapis(email,
        { email, smazano: true, kdy, kdo: relace.email, zakazek: odepsano });
      await u.zapis(email, null);          // náhrobek: klíč zůstane, účet ne
      return json({ ok: true, email, smazano: true, kdy, odepsano, preskoceno });
    } else {
      return json({ ok: false, chyba: 'Neznámá akce.' }, 400);
    }
    /* NN B240 (audit 20. 11. 2026): akce správce dřív zapsala CELÝ účet
     * přečtený před potvrzením hesla — souběžná změna hesla (jiná relace,
     * reset) se tím vrátila i s `hesloVerze`, takže odhlášená relace zase
     * platila. Teď se účet přečte znovu těsně před zápisem a přenesou se jen
     * pole, která akce změnila; ve výhradním úseku nad účtem (v instanci). */
    ucet = await vyhradne('uzivatele/' + email, async () => {
      const cerstvy = await u.cti(email);
      if (!cerstvy || !ucetPred) { await u.zapis(email, ucet); return ucet; }
      const vysl = Object.assign({}, cerstvy);
      for (const k of new Set(Object.keys(ucetPred).concat(Object.keys(ucet)))) {
        if (JSON.stringify(ucetPred[k]) === JSON.stringify(ucet[k])) continue;
        if (Object.prototype.hasOwnProperty.call(ucet, k)) vysl[k] = ucet[k]; else delete vysl[k];
      }
      await u.zapis(email, vysl);
      return vysl;
    });
    return json({ ok: true, email: ucet.email, role: ucet.role, aktivni: ucet.aktivni !== false });
  }

  if (req.method !== 'GET') return json({ ok: false, chyba: 'Použijte GET nebo POST.' }, 405);

  /* GET seznam — jen Administrátor (seznam kolegů s rolemi je interní údaj) */
  if (relace.role !== 'Administrátor')
    return json({ ok: false, chyba: 'K této akci je potřeba role: Administrátor.' }, 403);
  /* Seznam u každého účtu hlásí `hlavni` — bez ADMIN_EMAIL by u všech stálo
   * `false` a obrazovka správy by tvrdila, že hlavní účet není žádný (B54). */
  { const stop = bezHlavnihoUctu(); if (stop) return stop; }
  const klice = await u.seznam();
  const out = [];
  for (const k of klice) {
    const x = await u.cti(k);
    /* Políčka se vypisují jmenovitě: záznam nese i scrypt otisk hesla
     * a rozesílat ho do prohlížeče nemá důvod. Podpis tu schází schválně —
     * je to pár set kilobajtů na účet a seznam se načítá při každém otevření
     * správy účtů; kdo ho chce vidět, otevře profil konkrétního kolegy. */
    /* `hlavni` posílá server (#95, 9. 8. 2026). Do té doby si prohlížeč
     * porovnával e-mail s adresou napsanou v `online_ui.js` — takže adresa
     * hlavního administrátora byla ve zdrojácích dvakrát a při změně na
     * serveru by se aplikace začala chovat jinak než server. */
    /* Smazaný účet do seznamu nepatří vůbec. `!x` chytí náhrobek (na klíči
     * smazaného účtu leží prázdno — viz akce 'smaz'); `x.smazano` je tu
     * navíc pro případ, že by někdo někdy zapsal náhrobek s obsahem. Lepší
     * dvě podmínky navíc než smazaný kolega zpátky v tabulce. */
    /* #ON (J. V. 19. 11. 2026): čas poslední aktivity, odhlášení a `online`
     * (aktivita v posledních 5 min bez pozdějšího odhlášení). Jen tady —
     * ve výpisu pro Administrátora; jiná cesta ven ten údaj nenese. */
    if (x && !x.smazano) out.push({ email: x.email, jmeno: x.jmeno, titul: x.titul || '',
      funkce: x.funkce || '', telefon: x.telefon || '',
      role: x.role, aktivni: x.aktivni !== false, hlavni: x.email === ADMIN_EMAIL,
      archiv: !!x.archiv, archivKdy: String(x.archivKdy || ''),
      ...(await aktivitaCti(x.email)) });
  }
  return json({ ok: true, uzivatele: out });
};
export const config = { path: '/api/uzivatele' };
