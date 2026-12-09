/* ============================================================
 * ÚKOLY ADMINISTRÁTORA — TLAČÍTKO V LIŠTĚ A PANEL (#894 UA1, varianta A,
 * J. V. 9. 12. 2026). Logika a počty jsou v src/ukoly_admin.js.
 *
 *  - Tlačítko „Úkoly N“ hned za jménem, jen administrátor (ne v náhledu
 *    cizího pohledu). Pro administrátora nahrazuje samostatná tlačítka
 *    „💬 Připomínky“ a „⚠ Pipedrive – nepřeneseno“; vedoucí a obchodník je
 *    mají dál. Tlačítko „⚠ Zkopírovat zálohu na Disk teď“ v liště zůstává
 *    (jedním klikem pouští kopii, kterou prohlížeč smí spustit jen z kliku);
 *    v panelu je navíc jako řádek.
 *  - Odznak: červený, když čeká schválení slevy nebo výjimky (blokuje
 *    obchodníkovi tisk), oranžový u ostatního, šedý s nulou.
 *  - Panel: skupiny podle druhu, řádek vede na místo vyřízení; „Nic nečeká“.
 *  - Obnova: po přihlášení, při otevření panelu a každých 5 min (jen když je
 *    karta prohlížeče vidět). Rejstřík schvalování je bez částek; neznámý
 *    klíč v odpovědi = chyba skupiny, nic se nevykreslí (jako přehled
 *    Schvalování slev).
 * ============================================================ */
const UKOLY = { schv: null, schvChyba: '', nacita: null, panel: false, obnoveno: '', casovac: null, posledni: null };
const UKOLY_PANEL_ID = 'ukoly-panel';
const IKONA_UKOLY = `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" style="vertical-align:-2px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round">
  <rect x="2.5" y="2.5" width="11" height="11.5" rx="1.8"/><path d="M5.5 1.5v2.2M10.5 1.5v2.2M5 7.5l1.6 1.6L9.8 6M5 11.2h6"/></svg>`;

function ukolySmi() {
  if (typeof jeAdminOnline !== 'function' || !jeAdminOnline()) return false;
  if (typeof onlineMozne === 'function' && !onlineMozne()) return false;
  return !(typeof nahledJakykoli === 'function' && nahledJakykoli());
}

/* Načte rejstřík schvalování; s `vse` i připomínky a Pipedrive – nepřeneseno. */
function ukolyNacti(vse) {
  if (!ukolySmi() || typeof onlineApi !== 'function') return Promise.resolve(false);
  if (UKOLY.nacita) return UKOLY.nacita;
  const dalsi = [];
  if (vse && typeof pripSpravceNacti === 'function') dalsi.push(Promise.resolve().then(pripSpravceNacti).catch(() => {}));
  if (vse && typeof pnUiNacti === 'function') dalsi.push(Promise.resolve().then(pnUiNacti).catch(() => {}));
  const schv = Promise.resolve().then(() => onlineApi('/api/schvalovani')).then(d => {
    const cizi = typeof schvalovaniRejstrikNeznameKlice === 'function' ? schvalovaniRejstrikNeznameKlice(d && d.zadosti) : [];
    if (cizi.length) { UKOLY.schv = null; UKOLY.schvChyba = 'Server poslal v rejstříku neznámé údaje (' + cizi.join(', ') + ') — žádosti se nezobrazí.'; return; }
    UKOLY.schv = Array.isArray(d && d.zadosti) ? d.zadosti : [];
    UKOLY.schvChyba = d && d.neuplny ? 'Prohledáno jen prvních ' + (+d.prohledano || 0) + ' zakázek.' : '';
  }).catch(e => { UKOLY.schvChyba = 'Žádosti o schválení se nenačetly: ' + ((e && e.message) || e); });
  UKOLY.nacita = Promise.all([schv].concat(dalsi)).then(() => {
    const d = new Date();
    UKOLY.obnoveno = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    return true;
  }).then(x => { UKOLY.nacita = null; ukolyPrekresli(); return x; });
  return UKOLY.nacita;
}
/* Přehled Schvalování slev načetl čekající žádosti — počet v liště se srovná hned. */
function ukolySchvalovaniPrevezmi(zadosti) {
  if (!Array.isArray(zadosti)) return;
  UKOLY.schv = zadosti; UKOLY.schvChyba = '';
  ukolyPrekresli();
}

function ukolyStav() {
  const prip = typeof PRIP !== 'undefined' && PRIP.sp && PRIP.sp.nacteno ? PRIP.sp.seznam : null;
  const pn = typeof PN_UI !== 'undefined' && PN_UI.nacteno ? { polozky: PN_UI.polozky, smazane: PN_UI.smazane } : null;
  const O = typeof ONLINE_STAV !== 'undefined' ? ONLINE_STAV : {};
  const retence = typeof uloRetenceVarovani === 'function' ? uloRetenceVarovani(O.retenceVarovani, Date.now()) : null;
  const otiskChyba = O.otiskStav && O.otiskStav.stav === 'chyba' && typeof onlineOtiskPokusText === 'function' ? onlineOtiskPokusText() : '';
  UKOLY.posledni = ukolySestav({ schvalovani: UKOLY.schv, pripominky: prip, pn,
    databaze: { kopieDiskCeka: O.kopieDiskCeka || null, retence, otiskChyba },
    chyby: { schvalovani: UKOLY.schvChyba, pipedrive: typeof PN_UI !== 'undefined' ? PN_UI.chyba : '' } });
  return UKOLY.posledni;
}

function ukolyListaTlacitko() {
  if (!ukolySmi()) return '';
  const s = ukolyStav();
  const titulek = s.celkem ? 'Úkoly, které čekají na administrátora: ' + s.celkem : 'Na administrátora nic nečeká';
  return `<button class="mini ukoly-btn${UKOLY.panel ? ' otevreno' : ''}" id="ukoly-lista-btn" onclick="ukolyPanelPrepni()"
    title="${esc(titulek)}" aria-expanded="${UKOLY.panel ? 'true' : 'false'}" aria-controls="${UKOLY_PANEL_ID}">${IKONA_UKOLY} Úkoly
    <b class="ukoly-pocet ukoly-${esc(s.barva)}" data-ukoly-pocet="${esc(s.celkem)}">${esc(s.celkem)}</b></button>`;
}

function ukolyPanelPrepni() { if (UKOLY.panel) ukolyPanelZavri(); else ukolyPanelOtevri(); }
function ukolyPanelOtevri() {
  if (!ukolySmi()) return;
  UKOLY.panel = true; ukolyPrekresli(); ukolyNacti(true);
}
function ukolyPanelZavri() {
  UKOLY.panel = false;
  const el = typeof document !== 'undefined' ? document.getElementById(UKOLY_PANEL_ID) : null;
  if (el) el.style.display = 'none';
  if (typeof renderOnlineLista === 'function') { try { renderOnlineLista(); } catch (e) { /* lišta chybí */ } }
}
function ukolyPrekresli() {
  if (UKOLY.panel) ukolyPanelKresli();
  if (typeof renderOnlineLista === 'function') { try { renderOnlineLista(); } catch (e) { /* lišta chybí */ } }
}

function ukolyPanelHtml(s) {
  const skupiny = s.skupiny.filter(g => g.pocet || g.chyba);
  const telo = skupiny.map(g => `<div class="ukoly-skupina" data-ukoly-skupina="${esc(g.id)}">
      <div class="ukoly-sk-hlava"><b class="ukoly-cip ukoly-cip-${esc(g.id)}">${esc(g.pocet)}</b> <b>${esc(g.nazev)}</b>
        <span class="note">· ${esc(g.proc)}</span><span class="sp" style="flex:1"></span>
        <button class="mini odkaz" onclick="ukolySkupinaOtevri('${escJs(g.id)}')">Otevřít vše</button></div>
      ${g.chyba ? `<div class="note ukoly-chyba">${esc(g.chyba)}</div>` : ''}
      ${g.polozky.map((r, j) => `<button class="ukoly-radek" data-ukoly-akce="${esc(r.akce.co)}" onclick="ukolyOtevri('${escJs(g.id)}',${j})">
        <span class="ukoly-nadpis"><span class="ukoly-stitek ukoly-stitek-${esc(r.typ)}">${esc(r.stitek)}</span>${esc(r.nadpis)}</span>
        <span class="ukoly-popis">${esc(r.popis)}</span><span class="ukoly-jdi">Otevřít →</span></button>`).join('')}
      ${g.dalsich ? `<div class="note ukoly-dalsi">a další ${esc(g.dalsich)} — „Otevřít vše“</div>` : ''}</div>`).join('');
  const prazdno = `<div class="ukoly-prazdno"><b>Nic nečeká</b><div class="note">Žádosti jsou vyřízené, připomínky přečtené a zápisy do Pipedrive doběhly.</div></div>`;
  const pata = `<div class="ukoly-pata note">${UKOLY.nacita ? 'Načítám…' : (UKOLY.obnoveno ? 'Obnoveno ' + esc(UKOLY.obnoveno) : '')} · obnovuje se každých 5 min
      <span class="sp" style="flex:1"></span><button class="mini" onclick="ukolyNacti(true)" ${UKOLY.nacita ? 'disabled' : ''}>↻ Načíst znovu</button></div>`;
  return `<h2>${IKONA_UKOLY} Čeká na vás ${s.celkem ? `<b class="ukoly-pocet ukoly-${esc(s.barva)}">${esc(s.celkem)}</b>` : ''}
      <span class="sp" style="flex:1"></span><button class="mini" onclick="ukolyPanelZavri()" aria-label="Zavřít">✕</button></h2>
    <div class="body">${s.celkem || skupiny.length ? telo : ''}${s.celkem ? '' : prazdno}</div>${pata}`;
}
function ukolyPanelKresli() {
  if (typeof document === 'undefined') return;
  let el = document.getElementById(UKOLY_PANEL_ID);
  if (!el) {
    el = document.createElement('div'); el.id = UKOLY_PANEL_ID; el.className = 'modal ukoly-panel noprint';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Úkoly administrátora');
    el.addEventListener('keydown', e => { if (e.key === 'Escape') ukolyPanelZavri(); });
    document.body.appendChild(el);
  }
  if (!UKOLY.panel || !ukolySmi()) { el.style.display = 'none'; return; }
  el.style.display = '';
  el.innerHTML = ukolyPanelHtml(ukolyStav());
  /* Pod lištu: ta se na užším okně zalomí do dvou řádků, pevný odstup by ji překryl. */
  const hd = document.querySelector ? document.querySelector('header') : null;
  const spodek = hd && hd.getBoundingClientRect ? hd.getBoundingClientRect().bottom : 0;
  el.style.top = Math.max(8, Math.round(spodek) + 6) + 'px';
  el.style.maxHeight = 'calc(100vh - ' + (Math.max(8, Math.round(spodek) + 6) + 12) + 'px)';
}

/* Proklik z řádku — vždy ze zobrazeného stavu (UKOLY.posledni). */
function ukolyOtevri(skupina, j) {
  const g = UKOLY.posledni && UKOLY.posledni.skupiny.find(x => x.id === skupina);
  const r = g && g.polozky[j];
  if (!r) return;
  const a = r.akce || {};
  if (a.co === 'kopieDisk') { ukolyPanelZavri(); if (typeof onlineKopieDiskTed === 'function') onlineKopieDiskTed(); return; }
  ukolyPanelZavri();
  if (a.co === 'zakazka') {
    if (typeof prepniTab === 'function') prepniTab('schvalovani');
    if (a.klic && typeof schvOtevriZakazku === 'function') schvOtevriZakazku(a.klic);
    else if (typeof schvPrepniRozsah === 'function') schvPrepniRozsah('vse');
  } else if (a.co === 'pripominka') {
    if (typeof pripominkySpravceOtevri === 'function') pripominkySpravceOtevri();
    if (typeof PRIP !== 'undefined' && PRIP.sp) PRIP.sp.filtr = 'vse';
    if (typeof pripSpVyber === 'function') pripSpVyber(a.id);
  } else if (a.co === 'pn') {
    if (typeof pnUiPanelOtevri === 'function') pnUiPanelOtevri();
  } else if (a.co === 'databaze') {
    ukolyNastaveni('databaze');
  }
}
function ukolySkupinaOtevri(skupina) {
  ukolyPanelZavri();
  if (skupina === 'schvalovani') {
    if (typeof prepniTab === 'function') prepniTab('schvalovani');
    if (typeof schvPrepniRozsah === 'function') schvPrepniRozsah('vse');
  } else if (skupina === 'pripominky') { if (typeof pripominkySpravceOtevri === 'function') pripominkySpravceOtevri(); }
  else if (skupina === 'pipedrive') { if (typeof pnUiPanelOtevri === 'function') pnUiPanelOtevri(); }
  else if (skupina === 'databaze') ukolyNastaveni('databaze');
}
function ukolyNastaveni(panel) {
  if (typeof otevriNastaveni === 'function') otevriNastaveni();
  if (typeof nastPanel === 'function') nastPanel(panel);
}

/* Po přihlášení: první načtení a časovač; odhlášení vše uklidí. */
function ukolyPoPrihlaseni() {
  ukolyCasovacStop();
  if (!ukolySmi()) return Promise.resolve(false);
  if (typeof setInterval === 'function') UKOLY.casovac = setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState && document.visibilityState !== 'visible') return;
    if (ukolySmi()) ukolyNacti(true);
  }, UKOLY_OBNOVA_MS);
  /* Přihlášení na rejstřík nečeká: projde až 500 zakázek a odznak se doplní sám. */
  ukolyNacti(false);
  return Promise.resolve(true);
}
function ukolyCasovacStop() { if (UKOLY.casovac && typeof clearInterval === 'function') clearInterval(UKOLY.casovac); UKOLY.casovac = null; }
function ukolyReset() {
  ukolyCasovacStop();
  Object.assign(UKOLY, { schv: null, schvChyba: '', nacita: null, panel: false, obnoveno: '', posledni: null });
  const el = typeof document !== 'undefined' ? document.getElementById(UKOLY_PANEL_ID) : null;
  if (el) { el.style.display = 'none'; el.innerHTML = ''; }
}
