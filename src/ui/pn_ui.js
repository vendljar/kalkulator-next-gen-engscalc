/* ============================================================
 * PIPEDRIVE – NEPŘENESENO, ROZHRANÍ (#870 PN2; návrh
 * podklady/navrhy/NAVRH_PN_NEPRENESENO_2026-12-02.md § 3, § 5, § 9 PN2,
 * rozhodnutí J. V. 2. 12. 2026 O1–O8). Server a jádro dodala PN1 (#857).
 *
 *   1. VOLBA O5 při prvním tisku cenové nabídky BEZ DEALU: „Deal doplním
 *      později“ (záznam vznikne) / „Zakázka deal mít nebude“ (jen stopa).
 *      Volba jde v těle PRVNÍHO uložení zámku (`zakazka.pdNeprenesVolba`,
 *      U1 — server ji převezme jen u nového zámku). Uložení zámku proto
 *      počká na odpověď; tisk (Word / náhled) je v tu chvíli už hotový
 *      a nic ho nezastaví (P1). Neodpoví-li obchodník do
 *      PN_UI_VOLBA_MAX_MS, zámek se uloží bez volby (= „později“).
 *   2. INFORMAČNÍ OKNO po nepovedeném zápisu odeslání nebo prodeje:
 *      „Nabídka je vytištěná a platí. Do Pipedrive se nepřenesla.“ + důvod
 *      + kde je záznam. Okno nic neruší; „Zkusit zápis teď“ jen u chyby
 *      spojení / časového limitu a s právem crm.pipedrive.
 *   3. SEZNAM „Pipedrive – nepřeneseno“ (GET /api/pd/neprenes — jen čtení,
 *      P2): čip v Připomínkách správce (oddělený od „Nové“), záložka
 *      v panelu Připomínka, tlačítko v liště pro každého, kdo má co vidět
 *      (obchodník svoje, vedoucí a administrátor vše — rozhoduje server).
 *      Značka v Přehledu cenových nabídek z rejstříku (`pn`).
 *   4. „Dohrát do Pipedrive“ — JEN administrátor a vedoucí s právem
 *      crm.pipedrive: otevře zakázku a DNEŠNÍ náhled místa (odeslání,
 *      prodej, organizace, ověření fáze); zápis potvrzuje člověk a záznam
 *      uzavře server po úspěchu (P5 — klient o PN nic neposílá). U nabídky
 *      bez dealu nejdřív NAV-A (navázání na deal, B284).
 *      „Zrušit…“ s důvodem 10–300 znaků (POST /api/pd/neprenes).
 * Nic z toho nezastaví tisk, uložení ani prodej (P1): každá chyba skončí
 * větou v okně nebo v seznamu.
 * ============================================================ */
const PN_UI = { aktivni: null, nacteno: false, nacita: false, polozky: [], smazane: [], zrcadla: null, ted: '',
  chyba: '', hlaska: '', hlaskaTyp: '', panel: false, volbaCeka: null, pracuje: '', zruseni: null };
const PN_UI_ROLE_SPRAVCE = ['Administrátor', 'Vedoucí', 'Vedoucí obchodu'];
const PN_UI_TYPY_CN = ['nabidka', 'nabidkaTisk', 'nabidkaProj', 'nabidkaProjTisk'];
const PN_UI_VOLBA_MAX_MS = 60000;     // nejdéle tak dlouho čeká uložení zámku na volbu O5
const PN_UI_ZAPIS_MS = 30000;         // časový limit zápisu do Pipedrive z prohlížeče
const PN_UI_LHUTA_MS = 30 * 60 * 1000;
const PN_UI_ZRUSENI_MIN = 10, PN_UI_ZRUSENI_MAX = 300;
const PN_UI_PANEL_ID = 'pn-panel';
/* Texty informačního okna (§ 3) — jedno místo pro okno, harness i příručku. */
const PN_UI_TEXT = {
  odeslaniNadpis: 'Nabídka je vytištěná a platí. Do Pipedrive se nepřenesla.',
  prodejNadpis: 'Prodej platí. Do Pipedrive se nepřenesl.',
  zaznam: 'Záznam „Pipedrive – nepřeneseno“ je uložený u zakázky a v připomínkách; vedoucí nebo administrátor ho později dohraje.',
  nicDelat: 'Nic dalšího dělat nemusíte.',
  sit: 'Záznam se založí, jakmile bude spojení.',
  casLimit: 'Pokud se zápis nepovedl, záznam „Pipedrive – nepřeneseno“ se založí sám.',
  o5Nadpis: 'Zakázka není navázaná na deal v Pipedrive',
  o5Text: 'Nabídka se vytiskne se starou ruční řadou — tisk nic nezastaví.\n\n'
    + '„Deal doplním později“: u zakázky vznikne záznam „Pipedrive – nepřeneseno“ a vedoucí nebo administrátor ho po navázání dealu dohraje.\n'
    + '„Zakázka deal mít nebude“: do Pipedrive se nic nezapisuje, zůstane jen stopa, kdo a kdy to zvolil.',
};

function pnUiJa() { return (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV && ONLINE_STAV.ja) || null; }
function pnUiJeSpravce() { const ja = pnUiJa(); return !!ja && PN_UI_ROLE_SPRAVCE.includes(ja.role); }
function pnUiOnline() {
  return (typeof onlineMozne !== 'function' || onlineMozne()) && !!pnUiJa();
}
function pnUiPravo() { return !(typeof pdnUiSmi === 'function' && !pdnUiSmi()); }
/* Dohrát smí vedoucí nebo administrátor S PRÁVEM crm.pipedrive, online, se zapnutým
 * zápisem (návrh § 5; server dál hlídá vlastní branou místa). */
function pnUiSmiDohrat() { return pnUiOnline() && pnUiJeSpravce() && pnUiPravo() && PN_UI.aktivni !== false; }
function pnUiSmiZrusit() { return pnUiOnline() && pnUiJeSpravce(); }
function pnUiDealNorm(d) {
  const s = typeof ctrlPdDealIdNorm === 'function' ? ctrlPdDealIdNorm(d) : String(d == null ? '' : d).trim();
  return /^[1-9][0-9]{0,11}$/.test(String(s || '')) ? String(s) : '';
}
function pnUiDatum(iso) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const d = new Date(t);
  return d.getDate() + '. ' + (d.getMonth() + 1) + '. ' + d.getFullYear() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

/* ---------- 3. seznam (jen čtení) ---------- */
function pnUiPocet() {
  return (PN_UI.polozky || []).reduce((n, p) => n + ((p && p.zaznamy) || []).length, 0) + (PN_UI.smazane || []).length;
}
function pnUiNacti() {
  if (!pnUiOnline() || typeof onlineApi !== 'function') return Promise.resolve(false);
  if (PN_UI.nacita) return PN_UI.nacita;
  /* Synchronní výjimka volání (podvržené API, rozbitý stav) skončí jako chyba seznamu, ne výjimka volajícího (P1). */
  PN_UI.nacita = Promise.resolve().then(() => onlineApi('/api/pd/neprenes')).then(d => {
    PN_UI.aktivni = d.aktivni === true;
    PN_UI.polozky = Array.isArray(d.polozky) ? d.polozky : [];
    PN_UI.smazane = Array.isArray(d.smazane) ? d.smazane : [];
    PN_UI.zrcadla = d.zrcadla || null; PN_UI.ted = String(d.ted || '');
    PN_UI.nacteno = true; PN_UI.chyba = '';
    return true;
  }).catch(e => { PN_UI.chyba = 'Seznam „Pipedrive – nepřeneseno“ se nenačetl: ' + ((e && e.message) || e); PN_UI.nacteno = true; return false; })
    .then(x => { PN_UI.nacita = false; pnUiPrekresli(); return x; });
  return PN_UI.nacita;
}
function pnUiReset() {
  Object.assign(PN_UI, { aktivni: null, nacteno: false, nacita: false, polozky: [], smazane: [], zrcadla: null, ted: '', chyba: '',
    hlaska: '', hlaskaTyp: '', panel: false, volbaCeka: null, pracuje: '', zruseni: null });
  const el = typeof document !== 'undefined' ? document.getElementById(PN_UI_PANEL_ID) : null;
  if (el) el.style.display = 'none';
}
function pnUiPrekresli() {
  if (PN_UI.panel) pnUiPanelKresli();
  try {
    if (typeof PRIP !== 'undefined' && PRIP.sp && PRIP.sp.filtr === PN_UI_FILTR && typeof pripSpravcePrekresli === 'function') pripSpravcePrekresli();
    if (typeof PRIP !== 'undefined' && PRIP.panel && PRIP.zalozka === PN_UI_FILTR && typeof pripPanelKresli === 'function') pripPanelKresli();
  } catch (e) { /* připomínky nejsou v sestavení */ }
  if (typeof renderOnlineLista === 'function') { try { renderOnlineLista(); } catch (e) { /* lišta chybí */ } }
}
/* Čip / záložka v Připomínkách — ID filtru ODDĚLENÉ od „Nové“ (zrcadla PN nejsou připomínky obchodníků). */
const PN_UI_FILTR = 'pipedrive';
function pnUiCipHtml(aktivni, onclick) {
  return `<button class="mini prip-cip-filtr pn-cip${aktivni ? ' aktivni' : ''}" data-filtr="${PN_UI_FILTR}" onclick="${onclick}"
    title="záznamy, které se nepřenesly do Pipedrive — nejsou to připomínky obchodníků a do počtu „Nové“ se nepočítají">⚠ Pipedrive – nepřeneseno <b>${esc(pnUiPocet())}</b></button>`;
}

function pnUiRadekHtml(p, i, z, j) {
  const kdo = z.kdo && (z.kdo.jmeno || z.kdo.email) ? (z.kdo.jmeno || z.kdo.email) : '';
  const kdy = z.odvozeny ? 'odvozeně (po 30 min)' : pnUiDatum(z.kdy);
  const veta = (z.posledni && z.posledni.veta) || '';
  const tlacitka = [];
  if (pnUiSmiDohrat()) tlacitka.push(`<button class="mini primary" data-pn-akce="dohrat" onclick="pnUiDohrat(${i},${j})" ${PN_UI.pracuje ? 'disabled' : ''}
    title="otevře zakázku a dnešní náhled „dnes / nově“ — zapíše se až po vašem potvrzení">Dohrát do Pipedrive</button>`);
  if (pnUiSmiZrusit()) tlacitka.push(`<button class="mini" data-pn-akce="zrusit" onclick="pnUiZrusitOtevri(${i},${j})" ${PN_UI.pracuje ? 'disabled' : ''}
    title="už není potřeba — s důvodem; do Pipedrive se nesahá">Zrušit…</button>`);
  tlacitka.push(`<button class="mini" data-pn-akce="otevrit" onclick="pnUiOtevriZakazku(${i})">Otevřít zakázku</button>`);
  const zr = PN_UI.zruseni && PN_UI.zruseni.i === i && PN_UI.zruseni.j === j
    ? `<div class="pn-zruseni"><textarea id="pn-zruseni-duvod" rows="2" maxlength="${PN_UI_ZRUSENI_MAX}" placeholder="Důvod zrušení (${PN_UI_ZRUSENI_MIN}–${PN_UI_ZRUSENI_MAX} znaků)"
        oninput="PN_UI.zruseni.duvod=this.value">${esc(PN_UI.zruseni.duvod || '')}</textarea>
        <div class="btns"><button class="mini primary" data-pn-akce="zrusit-potvrdit" onclick="pnUiZrusit()">Zrušit záznam</button>
        <button class="mini" onclick="PN_UI.zruseni=null;pnUiPrekresli()">Zpět</button></div></div>` : '';
  return `<tr data-pn-soubor="${esc(p.soubor)}" data-pn-id="${esc(z.id || '')}" data-pn-odvozeny="${z.odvozeny ? 1 : 0}">
    <td><b>${esc(z.id || '—')}</b></td>
    <td>${esc(p.cisloZakazky || p.soubor)}${z.cislo ? '<div class="note">' + esc(z.cislo) + '</div>' : ''}</td>
    <td>${esc(z.druhText || z.druh)}${z.deal ? '<div class="note">deal ' + esc(z.deal) + '</div>' : '<div class="note">bez dealu</div>'}</td>
    <td>${esc(z.duvodText || z.duvod)}${veta ? '<div class="note">' + esc(veta) + '</div>' : ''}${z.pocet > 1 ? '<div class="note">pokusů: ' + esc(z.pocet) + '</div>' : ''}</td>
    <td>${esc(kdo)}<div class="note">${esc(kdy)}</div></td>
    <td style="white-space:nowrap">${tlacitka.join(' ')}${zr}</td></tr>`;
}
function pnUiSeznamHtml() {
  if (!pnUiOnline()) return '<div class="note">Seznam je dostupný po přihlášení k online databázi.</div>';
  if (!PN_UI.nacteno && !PN_UI.nacita) setTimeout(pnUiNacti, 0);
  const hl = PN_UI.hlaska ? `<div class="${PN_UI.hlaskaTyp === 'chyba' ? 'prip-chyba' : 'prip-ok'}" id="pn-hlaska">${esc(PN_UI.hlaska)}</div>` : '';
  const ch = PN_UI.chyba ? `<div class="prip-chyba">${esc(PN_UI.chyba)}</div>` : '';
  const uvod = `<div class="note">Zápisy, které se nepřenesly do Pipedrive. Nabídky i prodeje platí — záznam jen říká, co do dealu chybí.
    ${pnUiJeSpravce() ? 'Vidíte všechny zakázky.' : 'Vidíte své zakázky; dohrát je může vedoucí nebo administrátor.'}
    ${PN_UI.aktivni === false ? '<b>Zápis do Pipedrive je na serveru vypnutý — nové záznamy nevznikají a dohrát nejde.</b>' : ''}</div>`;
  const radky = [];
  (PN_UI.polozky || []).forEach((p, i) => ((p && p.zaznamy) || []).forEach((z, j) => radky.push(pnUiRadekHtml(p, i, z, j))));
  const smazane = (PN_UI.smazane || []).map(s => `<tr data-pn-smazana="${esc(s.soubor)}"><td><b>${esc(s.id)}</b></td>
    <td>${esc(s.cisloZakazky || s.soubor)}</td><td colspan="3" class="note">Zakázka je smazaná — dohrát nejde; zrcadlo ${esc(s.pripominka || '')} zůstává pro stopu.</td><td></td></tr>`);
  const strop = PN_UI.zrcadla && PN_UI.zrcadla.otevrenych >= PN_UI.zrcadla.strop
    ? `<div class="note"><b>Zrcadel v připomínkách je ${esc(PN_UI.zrcadla.otevrenych)} (strop ${esc(PN_UI.zrcadla.strop)})</b> — nové záznamy platí u zakázky a v tomto seznamu.</div>` : '';
  const tabulka = PN_UI.nacteno || radky.length
    ? `<div class="tab-scroll"><table class="prip-tabulka" id="pn-tabulka"><thead><tr><th>Záznam</th><th>Zakázka / nabídka</th><th>Co</th><th>Důvod</th><th>Kdo, kdy</th><th></th></tr></thead>
      <tbody>${radky.join('') + smazane.join('') || '<tr><td colspan="6" class="note">Nic nepřeneseného — vše je v Pipedrive.</td></tr>'}</tbody></table></div>`
    : '<div class="note">Načítám…</div>';
  return uvod + hl + ch + strop + tabulka + `<div class="btns"><button class="mini" onclick="pnUiNacti()" ${PN_UI.nacita ? 'disabled' : ''}>↻ Načíst znovu</button></div>`;
}

/* Tlačítko v liště: každý přihlášený, kdo má co vidět (a vedoucí / administrátor vždy po načtení). */
function pnUiListaTlacitko() {
  if (!pnUiOnline() || (typeof nahledJakykoli === 'function' && nahledJakykoli())) return '';
  const n = pnUiPocet();
  if (!n) return '';
  return `<button class="mini" id="pn-lista-btn" onclick="pnUiPanelOtevri()" title="zápisy, které se nepřenesly do Pipedrive"
    style="border-color:#fbbf24;color:#fbbf24">⚠ Pipedrive – nepřeneseno <b>${esc(n)}</b></button>`;
}
function pnUiPanelOtevri() { PN_UI.panel = true; pnUiNacti(); pnUiPanelKresli(); }
function pnUiPanelZavri() { PN_UI.panel = false; const el = document.getElementById(PN_UI_PANEL_ID); if (el) el.style.display = 'none'; }
function pnUiPanelKresli() {
  if (typeof document === 'undefined') return;
  let el = document.getElementById(PN_UI_PANEL_ID);
  if (!el) { el = document.createElement('div'); el.id = PN_UI_PANEL_ID; el.className = 'modal prip-panel pn-panel noprint'; document.body.appendChild(el); }
  if (!PN_UI.panel) { el.style.display = 'none'; return; }
  el.style.display = '';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Pipedrive – nepřeneseno');
  const fokus = document.activeElement && document.activeElement.id === 'pn-zruseni-duvod';
  el.innerHTML = `<h2>⚠ Pipedrive – nepřeneseno <span class="sp" style="flex:1"></span>
      <button class="mini" onclick="pnUiPanelZavri()" aria-label="Zavřít">✕</button></h2><div class="body">${pnUiSeznamHtml()}</div>`;
  if (fokus) { const t = document.getElementById('pn-zruseni-duvod'); if (t) { t.focus(); t.selectionStart = t.selectionEnd = t.value.length; } }
}

/* Značka v Přehledu cenových nabídek (rejstřík `pn`): otevřené záznamy, nebo odvozený kandidát po lhůtě.
 * Vidí vlastník zakázky, vedoucí a administrátor (P6). */
function pnUiRejstrikStitek(z) {
  const pn = z && z.pn;
  const ja = pnUiJa();
  if (!pn || typeof pn !== 'object' || !ja) return '';
  const vlastnik = String(z.autor || '').trim().toLowerCase() === String(ja.email || '').trim().toLowerCase();
  if (!vlastnik && !pnUiJeSpravce()) return '';
  const otevrene = Math.max(0, Math.floor(+pn.otevrene) || 0);
  const t = Date.parse(pn.kandidat);
  const poLhute = Number.isFinite(t) && Date.now() - t >= PN_UI_LHUTA_MS;
  if (!otevrene && !poLhute) return '';
  return ` <span class="pill" data-pn-stitek="${otevrene}" style="background:#fde8e8;color:#8a1f1f"
    title="${esc(otevrene ? otevrene + ' záznam(y) „Pipedrive – nepřeneseno“ — podrobnosti v Připomínkách' : 'zápis do Pipedrive se do 30 minut nepotvrdil')}">⚠ Pipedrive${otevrene ? ' ' + esc(otevrene) : ''}</span>`;
}

/* ---------- 1. volba O5 při prvním tisku bez dealu ---------- */
function pnUiVolbaCeka() { return !!PN_UI.volbaCeka; }
function pnUiO5Plati(v, typ) {
  if (!v || !PN_UI_TYPY_CN.includes(typ) || typeof ZAK === 'undefined' || !ZAK) return false;
  if (PN_UI.aktivni !== true || !pnUiOnline() || pnUiDealNorm(ZAK.pdDealId)) return false;
  if (typeof ONLINE_STAV === 'undefined' || !ONLINE_STAV.ja) return false;
  if (typeof odeslPdJinyZakaznik === 'function' && odeslPdJinyZakaznik(v)) return false;     // jen pro dalšího zákazníka
  if (typeof prodStav === 'function' && prodStav(ZAK)) return false;                         // „jen poznámka“
  const r = typeof ridiciVarianta === 'function' && Array.isArray(ZAK.varianty) && ZAK.varianty.length ? ridiciVarianta(ZAK) : null;
  return !(r && r.id !== v.id);
}
function pnUiO5Zeptej() {
  if (typeof volba !== 'function') return Promise.resolve('pozdeji');
  return Promise.resolve(volba(PN_UI_TEXT.o5Text, [{ kod: 'pozdeji', popis: 'Deal doplním později', primary: true },
    { kod: 'nikdy', popis: 'Zakázka deal mít nebude' }], { nadpis: PN_UI_TEXT.o5Nadpis }))
    .then(k => (k === 'nikdy' ? 'nikdy' : 'pozdeji'), () => 'pozdeji');   // Escape / klik mimo = „později“ (výchozí serveru)
}
/* Převezme uložení zámku po PRVNÍM tisku CN bez dealu. Vrací true = převzato (zamekPoTisku
 * pak už neukládá ani nevolá kartu odeslání), false = obvyklá cesta. Nikdy nehází (P1). */
function pnUiO5PoTisku(v, typ) {
  try {
    if (PN_UI.volbaCeka || !pnUiO5Plati(v, typ)) return false;
    const cil = { zak: ZAK, varianta: v.id, zamekKdy: v.zamek && v.zamek.kdy, ulozeno: false };
    if (!cil.zamekKdy) return false;
    PN_UI.volbaCeka = cil;
    /* `odchod` (revize Fable 3 N1): stránka se zavírá dřív, než obchodník odpověděl — zámek se uloží
     * bez volby (= „později“) požadavkem s keepalive, aby vytištěná nabídka nezůstala na serveru nezamčená. */
    const uloz = (volbaKod, odchod) => {
      if (cil.ulozeno) return;
      cil.ulozeno = true;
      if (volbaKod && ZAK === cil.zak) ZAK.pdNeprenesVolba = [{ varianta: cil.varianta, zamekKdy: cil.zamekKdy, volba: volbaKod }];
      if (odchod) {
        if (typeof onlineUloz !== 'function' || (typeof onlineMozne === 'function' && !onlineMozne()) || !pnUiJa() || ZAK !== cil.zak) return;
        try { globalThis.ZAMEK_ULOZ_SLIB = onlineUloz({ tiche: true, fronta: true, keepalive: true }); } catch (e) { /* stránka odchází */ }
        return;
      }
      const ulozeni = typeof zamekPoTiskuUloz === 'function' && zamekPoTiskuUloz() ? globalThis.ZAMEK_ULOZ_SLIB : null;
      if (typeof odeslPdPoZamku === 'function') { try { odeslPdPoZamku(v, typ, ulozeni); } catch (e) { /* tisk pokračuje */ } }
    };
    const pojistka = setTimeout(() => { if (PN_UI.volbaCeka === cil) PN_UI.volbaCeka = null; uloz(''); }, PN_UI_VOLBA_MAX_MS);
    cil.uloz = uloz; cil.pojistka = pojistka;
    pnUiO5Zeptej().then(k => {
      clearTimeout(pojistka);
      if (PN_UI.volbaCeka === cil) PN_UI.volbaCeka = null;
      const pozde = cil.ulozeno;
      uloz(k);
      if (typeof ODESL_PD !== 'undefined' && ZAK === cil.zak) {
        ODESL_PD.info = k === 'nikdy' ? 'Zakázka deal mít nebude — do Pipedrive se nic nezapisuje (nabídka platí). Stopa: kdo a kdy to zvolil.'
          : 'Zakázka není navázaná na deal — záznam „Pipedrive – nepřeneseno“ počká na doplnění dealu (nabídka platí).';
      }
      if (pozde && k === 'nikdy' && typeof hlaska === 'function')
        hlaska('Zámek nabídky se už uložil bez vaší volby (čekalo se déle než minutu) — u zakázky vznikl záznam „Pipedrive – nepřeneseno“. '
          + 'Pokud zakázka deal mít nebude, požádejte vedoucího nebo administrátora o jeho zrušení.', { nadpis: PN_UI_TEXT.o5Nadpis });
      if (typeof render === 'function') render();
    });
    return true;
  } catch (e) {
    PN_UI.volbaCeka = null;
    return false;
  }
}

/* N1 (revize Fable 3): zavírání / opouštění stránky během čekání na volbu O5 — uložit zámek hned
 * (bez volby = „později“), keepalive. Vrací true, když se ukládalo. Nikdy nehází. */
function pnUiPriOdchodu() {
  try {
    const cil = PN_UI.volbaCeka;
    if (!cil || cil.ulozeno || typeof cil.uloz !== 'function') return false;
    if (typeof clearTimeout === 'function') clearTimeout(cil.pojistka);
    PN_UI.volbaCeka = null;
    cil.uloz('', true);
    return true;
  } catch (e) { return false; }
}
if (typeof window !== 'undefined' && window && typeof window.addEventListener === 'function') {
  window.addEventListener('beforeunload', pnUiPriOdchodu);
  window.addEventListener('pagehide', pnUiPriOdchodu);
}

/* ---------- 2. informační okno po nepovedeném zápisu ---------- */
/* Důvod z chyby onlineApi: { kod: 'casLimit'|'spojeni'|'odmitnuto'|'pipedrive', text, znovu: smí se zkusit hned }. */
function pnUiDuvod(e) {
  const x = e || {};
  const d = x.data || {};
  const zprava = String(x.message || '').trim();
  if (x.casLimit || x.stav === 504) return { kod: 'casLimit', text: 'Pipedrive neodpověděl včas.', znovu: true };
  if (x.sit || x.stav === 502 || x.stav === 503) return { kod: 'spojeni', text: 'Spojení se nepodařilo' + (zprava && !x.sit ? ' (' + zprava + ')' : '') + '.', znovu: true };
  if (x.stav === 409 || x.stav === 403 || d.kod === 'zastaveno' || d.kod === 'neovereno' || d.kod === 'parTest')
    return { kod: 'odmitnuto', text: 'Server zápis odmítl: ' + (zprava || 'zápis není dovolený') + '.', znovu: false };
  return { kod: 'pipedrive', text: 'Pipedrive zápis odmítl' + (zprava ? ': ' + zprava : '') + '.', znovu: false };
}
/* Otevřený záznam PN u (znovu načtené) zakázky pro dané místo. */
function pnUiZaznamU(zak, druhy, varianta, zamekKdy) {
  const c = zak && zak.pdNeprenes && Array.isArray(zak.pdNeprenes.zaznamy) ? zak.pdNeprenes.zaznamy : [];
  return c.filter(z => z && z.stav === 'otevreny' && druhy.includes(z.druh)
    && (varianta === undefined || z.varianta === varianta) && (zamekKdy === undefined || z.zamekKdy === zamekKdy)).slice(-1)[0] || null;
}
function pnUiOknoText(kde, duvod, zaznam) {
  const r = [kde === 'prodej' ? PN_UI_TEXT.prodejNadpis : PN_UI_TEXT.odeslaniNadpis, '', 'Důvod: ' + duvod.text];
  if (zaznam) { r.push(''); r.push(PN_UI_TEXT.zaznam.replace('je uložený', '(' + zaznam.id + ') je uložený')); r.push(PN_UI_TEXT.nicDelat); }
  else if (duvod.kod === 'spojeni') { r.push(''); r.push(PN_UI_TEXT.sit); r.push(PN_UI_TEXT.nicDelat); }
  else if (duvod.kod === 'casLimit') { r.push(''); r.push(PN_UI_TEXT.casLimit); }
  return r.join('\n');
}
/* Okno po chybě zápisu (odeslání / prodej). Vrací 'znovu' (Zkusit zápis teď) nebo ''. Nikdy nehází. */
async function pnUiOknoNeprenos(kde, e, cil) {
  try {
    const duvod = pnUiDuvod(e);
    const c = cil || {};
    const zaznam = typeof ZAK !== 'undefined' ? pnUiZaznamU(ZAK, kde === 'prodej' ? ['prodej', 'kontakty'] : ['odeslani'], c.varianta, c.zamekKdy) : null;
    const text = pnUiOknoText(kde, duvod, zaznam);
    const nadpis = 'Pipedrive – nepřeneseno';
    if (duvod.znovu && pnUiPravo() && pnUiOnline() && typeof volba === 'function') {
      const k = await volba(text, [{ kod: 'ok', popis: 'Rozumím', primary: true }, { kod: 'znovu', popis: 'Zkusit zápis teď' }], { nadpis });
      return k === 'znovu' ? 'znovu' : '';
    }
    if (typeof hlaska === 'function') await hlaska(text, { nadpis, ano: 'Rozumím' });
    return '';
  } catch (x) { return ''; }
  finally { pnUiNacti(); }
}

/* ---------- 4. Dohrát a zrušit ---------- */
function pnUiPolozka(i, j) {
  const p = (PN_UI.polozky || [])[i];
  const z = p && (p.zaznamy || [])[j];
  return p && z ? { p, z } : null;
}
async function pnUiOtevriZakazku(i) {
  const p = (PN_UI.polozky || [])[i];
  if (!p || typeof onlineOtevri !== 'function') return false;
  if (typeof zavriNastaveni === 'function' && typeof nastOtevreno === 'function' && nastOtevreno()) zavriNastaveni();
  if (typeof pripPanelZavri === 'function' && typeof PRIP !== 'undefined' && PRIP.panel) pripPanelZavri();
  pnUiPanelZavri();
  const ok = await onlineOtevri(p.soubor);
  return ok !== false && typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.soubor === p.soubor;
}
function pnUiNaKartu(id) {
  setTimeout(() => { const el = typeof document !== 'undefined' ? document.getElementById(id) : null; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }, 50);
}
/* Cesta dohrání podle druhu záznamu (čistá funkce — test i příručka). */
function pnUiDohratCesta(z, zak) {
  if (!z) return { cesta: '' };
  if (z.druh === 'odeslani') return { cesta: pnUiDealNorm(zak && zak.pdDealId) ? 'odeslani' : 'navazat' };
  if (z.druh === 'prodej' || z.druh === 'kontakty') return { cesta: pnUiDealNorm(zak && zak.pdDealId) ? 'prodej' : 'navazat' };
  if (z.druh === 'faze') {
    const prod = typeof prodStav === 'function' && zak ? prodStav(zak) : null;
    return { cesta: prod && prod.v && prod.v.id === z.varianta ? 'fazeProdej' : 'fazeOdeslani' };
  }
  if (z.druh === 'organizace') return { cesta: 'organizace' };
  return { cesta: 'rucne' };   // odkaz na kalkulaci, organizace dalšího zákazníka (#849)
}
async function pnUiDohrat(i, j) {
  const x = pnUiPolozka(i, j);
  if (!x || PN_UI.pracuje || !pnUiSmiDohrat()) return;
  if (typeof nahledStop === 'function' && nahledStop('dohrání do Pipedrive')) return;
  PN_UI.pracuje = 'dohrat'; PN_UI.hlaska = ''; pnUiPrekresli();
  try {
    if (!await pnUiOtevriZakazku(i)) { PN_UI.hlaska = 'Zakázku se nepodařilo otevřít — dohrát teď nejde.'; PN_UI.hlaskaTyp = 'chyba'; return; }
    const z = x.z;
    if (z.varianta && ZAK && Array.isArray(ZAK.varianty) && ZAK.varianty.some(v => v.id === z.varianta)) { ZAK.aktivni = z.varianta; if (typeof syncVarianta === 'function') syncVarianta(); }
    let cesta = pnUiDohratCesta(z, ZAK).cesta;
    if (cesta === 'navazat') {
      /* NAV-A (B284): nejdřív navázání s náhledem a potvrzením; číslo na papíře zůstává. */
      if (typeof pdNavazatSmiUI !== 'function' || !pdNavazatSmiUI() || typeof pdNavazatUI !== 'function') {
        await hlaska('Zakázka není navázaná na deal a navázat ji smí jen vedoucí nebo administrátor.'); return;
      }
      await hlaska('Zakázka není navázaná na deal. Nejdřív ji navažte na deal v Pipedrive (náhled a potvrzení), pak se ukáže, co se do dealu zapíše.',
        { nadpis: 'Dohrát do Pipedrive', ano: 'Pokračovat' });
      await pdNavazatUI();
      if (!pnUiDealNorm(ZAK && ZAK.pdDealId)) return;   // nenavázáno — nic dalšího
      cesta = pnUiDohratCesta(z, ZAK).cesta;
    }
    if (cesta === 'odeslani') {
      if (typeof prepniTab === 'function') prepniTab('kalk');
      if (typeof render === 'function') render();
      if (typeof odeslPdNahledUI === 'function') await odeslPdNahledUI(0);
      pnUiNaKartu('odeslPdKarta');
    } else if (cesta === 'prodej') {
      if (typeof prepniTab === 'function') prepniTab(ZAK && ZAK.jenProj ? 'kryciproj' : 'kryci');
      if (typeof render === 'function') render();
      if (typeof prodPdUiNahled === 'function') await prodPdUiNahled();
      pnUiNaKartu('prodPdStav');
    } else if (cesta === 'fazeProdej') {
      if (typeof prodPdUiOver === 'function') await prodPdUiOver(ONLINE_STAV.soubor, 0, true);
    } else if (cesta === 'fazeOdeslani') {
      if (typeof odeslPdOverUI === 'function') await odeslPdOverUI();
    } else if (cesta === 'organizace') {
      if (typeof vzPoProdejiPd === 'function') await vzPoProdejiPd(ZAK);
    } else {
      await hlaska('Tento zápis (' + (z.druhText || z.druh) + ') kalkulátor znovu nezapíše. Doplňte ho ručně v Pipedrive a záznam pak zrušte s důvodem.',
        { nadpis: 'Dohrát do Pipedrive' });
    }
  } catch (e) {
    PN_UI.hlaska = 'Dohrání se nepovedlo: ' + ((e && e.message) || e); PN_UI.hlaskaTyp = 'chyba';
  } finally {
    PN_UI.pracuje = '';
    pnUiNacti();
    if (typeof render === 'function') render();
  }
}
function pnUiZrusitOtevri(i, j) {
  if (!pnUiSmiZrusit() || !pnUiPolozka(i, j)) return;
  PN_UI.zruseni = { i, j, duvod: '' }; PN_UI.hlaska = '';
  pnUiPrekresli();
}
async function pnUiZrusit() {
  const zr = PN_UI.zruseni;
  const x = zr && pnUiPolozka(zr.i, zr.j);
  if (!x || PN_UI.pracuje) return;
  const el = typeof document !== 'undefined' ? document.getElementById('pn-zruseni-duvod') : null;
  const duvod = String((el ? el.value : zr.duvod) || '').replace(/\s+/g, ' ').trim();
  if (duvod.length < PN_UI_ZRUSENI_MIN || duvod.length > PN_UI_ZRUSENI_MAX) {
    PN_UI.hlaska = 'Napište důvod zrušení (' + PN_UI_ZRUSENI_MIN + '–' + PN_UI_ZRUSENI_MAX + ' znaků).'; PN_UI.hlaskaTyp = 'chyba';
    zr.duvod = duvod; pnUiPrekresli(); return;
  }
  const telo = { akce: 'zrusit', soubor: x.p.soubor, duvod };
  if (x.z.id) telo.id = x.z.id; else telo.odvozeny = { druh: x.z.druh, varianta: x.z.varianta || '', zamekKdy: x.z.zamekKdy || '' };
  PN_UI.pracuje = 'zrusit'; pnUiPrekresli();
  try {
    const d = await onlineApi('/api/pd/neprenes', telo);
    PN_UI.hlaska = 'Záznam ' + (d.id || '') + ' zrušen.'; PN_UI.hlaskaTyp = 'ok'; PN_UI.zruseni = null;
    /* Server zakázku zapsal (nové razítko) — otevřená táž zakázka bez rozpracovaných změn se načte znovu. */
    if (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.soubor === x.p.soubor && typeof onlineOtevri === 'function'
      && !(typeof historieNeulozeno === 'function' && historieNeulozeno())) { try { await onlineOtevri(x.p.soubor); } catch (e) { /* zůstane */ } }
  } catch (e) {
    PN_UI.hlaska = (e && e.message) || String(e); PN_UI.hlaskaTyp = 'chyba';
  } finally {
    PN_UI.pracuje = '';
    await pnUiNacti();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PN_UI, PN_UI_TEXT, PN_UI_ROLE_SPRAVCE, PN_UI_VOLBA_MAX_MS, PN_UI_ZAPIS_MS, PN_UI_FILTR, pnUiJeSpravce, pnUiSmiDohrat, pnUiSmiZrusit,
    pnUiPocet, pnUiNacti, pnUiReset, pnUiSeznamHtml, pnUiCipHtml, pnUiListaTlacitko, pnUiRejstrikStitek, pnUiVolbaCeka, pnUiO5Plati, pnUiO5PoTisku, pnUiPriOdchodu,
    pnUiDuvod, pnUiZaznamU, pnUiOknoText, pnUiOknoNeprenos, pnUiDohratCesta, pnUiDohrat, pnUiZrusitOtevri, pnUiZrusit, pnUiPanelOtevri };
}
