/* ============================================================
 * ODESLÁNÍ NABÍDKY DO PIPEDRIVE — KARTA V LIŠTĚ ZÁMKU (PO #116 CRM-17)
 *
 * Rozhodnutí J. V. 24. 11. 2026: první tisk cenové nabídky (OCK i PROJ, Word
 * i tisk) = odeslání. Po uložení zámku na server karta ukáže tabulku
 * „dnes v Pipedrive / nově“ (pole krycího listu, číslo nabídky, hodnota
 * dealu, fáze jen dopředu, poznámka) a po POTVRZENÍ obchodníkem zapíše;
 * vygenerovaný Word přiloží k dealu. Náhled i zápis skládá SERVER
 * (functions/pd_odeslani.mjs) z uložené zakázky; prohlížeč posílá jen
 * popisky zdroje a soubor Wordu. Tisk se tím NIKDY neblokuje: bez dealu,
 * bez práva, offline nebo s vypnutým zápisem karta jen řekne proč.
 * Dotisk nic sám nezapisuje — zápis i přiložení jdou z karty na výslovnou
 * žádost (tlačítko). Word se drží jen v paměti okna (po obnovení stránky
 * ho jde přiložit jen ručně v Pipedrive).
 * ============================================================ */
const ODESL_PD_TYPY = ['nabidka', 'nabidkaTisk', 'nabidkaProj', 'nabidkaProjTisk'];
const ODESL_PD = { zak: null, varId: '', nacita: false, chyba: '', info: '', data: null, telo: null, soubory: {} };

function odeslPdMuze() {
  return typeof pdnUiOnline === 'function' && pdnUiOnline() && !(typeof pdnUiSmi === 'function' && !pdnUiSmi())
    && typeof ONLINE_STAV !== 'undefined' && !!ONLINE_STAV.soubor;
}
function odeslPdOdeslana(v) {
  return !!(v && v.zamek && v.zamek.zamceno === true && ODESL_PD_TYPY.includes(v.zamek.typ));
}
function odeslPdReset(v) {
  if (ODESL_PD.zak !== ZAK || ODESL_PD.varId !== (v && v.id)) {
    Object.assign(ODESL_PD, { zak: ZAK, varId: v ? v.id : '', nacita: false, chyba: '', info: '', data: null, telo: null });
  }
}

/* Word z tlačítka „Word“ (zakazka_ui / nabidka_proj_ui) — jen v paměti okna.
 * Revize PO R6: vázaný na zakázku (ONLINE_STAV.soubor) a variantu, ne na
 * objekt ZAK — onlineOtevri po pokusu o zápis ZAK vymění a Word musí zůstat
 * pro opakování. Zámek se ověří až při přiložení (zamekKdy z prvního zámku). */
function odeslPdKlic(varId) {
  return (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.soubor ? ONLINE_STAV.soubor : '') + '|' + varId;
}
function odeslPdSoubor(varId, blob) {
  if (!varId || !blob || typeof ONLINE_STAV === 'undefined' || !ONLINE_STAV.soubor) return;
  ODESL_PD.soubory = { [odeslPdKlic(varId)]: { blob, zamekKdy: '' } };
}
function odeslPdBlob(v) {
  const x = v && ODESL_PD.soubory[odeslPdKlic(v.id)];
  if (!x) return null;
  if (!x.zamekKdy && v.zamek && v.zamek.kdy) x.zamekKdy = v.zamek.kdy;   // první zámek po stažení Wordu
  return x.zamekKdy && v.zamek && x.zamekKdy === v.zamek.kdy ? x.blob : null;
}
/* VZ (revize PO R4): první tisk pro DALŠÍHO zákazníka do dealu řídícího nepíše. */
function odeslPdJinyZakaznik(v) {
  const t = v && v.zamek && Array.isArray(v.zamek.tisky) ? v.zamek.tisky[0] : null;
  const k = t && t.zakaznik;
  if (!k || !k.id) return '';
  const rid = typeof vzRidiciId === 'function' ? vzRidiciId(ZAK) : '';
  return rid && String(k.id) === String(rid) ? '' : String(k.cislo || k.pismeno || k.id);
}
function odeslPdStavVarianty(v) {
  const r = ZAK && ZAK.pdOdeslani;
  const e = r && r.varianty && v ? r.varianty[v.id] : null;
  return e && e.zamekKdy === v.zamek.kdy ? e : null;
}

/* Volá zamekPoTisku po PRVNÍM zámku varianty (`ulozeni` = slib uložení zámku). */
function odeslPdPoZamku(v, typ, ulozeni) {
  if (!v || !ODESL_PD_TYPY.includes(typ)) return;
  ODESL_PD.zak = null; odeslPdReset(v);
  const jiny = odeslPdJinyZakaznik(v);
  if (jiny) {
    ODESL_PD.info = 'Nabídka odešla dalšímu zákazníkovi (' + jiny + ') — deal vede řídící zákazník a nemění se.';
    /* #849: organizaci a osoby dalšího zákazníka nabídne karta založit v Pipedrive (náhled + potvrzení). */
    if (ZAK.pdDealId && odeslPdMuze()) Promise.resolve(ulozeni).catch(() => false).then(() => zakPdNahled(v, 1));
    render(); return;
  }
  if (!ZAK.pdDealId) { ODESL_PD.info = 'Zakázka není navázaná na deal v Pipedrive — do Pipedrive se nic nezapsalo (nabídka platí).'; render(); return; }
  if (!odeslPdMuze()) {
    ODESL_PD.info = 'Zápis odeslání do Pipedrive jde jen online s právem „Pipedrive: čtení a zápis do vlastních obchodních případů“ — do Pipedrive se nic nezapsalo.';
    render(); return;
  }
  Promise.resolve(ulozeni).catch(() => false).then(() => odeslPdRidiciVolba(v, false)).then(() => odeslPdNahled(1));
}

/* ŘÍDÍCÍ VARIANTA (#833, K70-B4; J. V. 30. 11. 2026): deal ukazuje VŽDY řídící
 * variantu. Odeslaná ne-řídící varianta → otázka „Nastavit variantu N jako
 * řídící a zapsat do dealu?“. Ano = přepnutí touž cestou jako volba řídící
 * varianty (varRidici: prodej, víc zákazníků) a uložení (protokol změn dělá
 * server z uložení) — server pak vidí řídící a zapíše údaje dealu. Ne = do dealu
 * jen poznámka (server rozhoduje sám podle ULOŽENÉ zakázky, ne podle odpovědi).
 * Ptá se jednou za zámek varianty; tlačítkem v kartě znovu (`znovu`). */
const ODESL_PD_RIDICI = {};
function odeslPdNeRidici(v) {
  const r = v && typeof ridiciVarianta === 'function' && ZAK && Array.isArray(ZAK.varianty) ? ridiciVarianta(ZAK) : null;
  return !!r && r.id !== v.id;
}
async function odeslPdRidiciVolba(v, znovu) {
  if (!v || !odeslPdNeRidici(v) || (typeof prodStav === 'function' && prodStav(ZAK))) return false;
  const klic = odeslPdKlic(v.id) + '|' + ((v.zamek && v.zamek.kdy) || '');
  if (ODESL_PD_RIDICI[klic] && !znovu) return false;
  ODESL_PD_RIDICI[klic] = 1;
  const cislo = x => (typeof variantaCisloDialog === 'function' ? variantaCisloDialog(ZAK, x) : variantaCislo(ZAK, x));
  const ano = await potvrd('Nastavit variantu ' + cislo(v) + ' jako řídící a zapsat do dealu?\n\n'
    + 'Ano: varianta ' + cislo(v) + ' se stane řídící (hlavička, Pipedrive a controlling se řídí jí) a do dealu se zapíše '
    + 'její hodnota, číslo nabídky a údaje krycího listu.\n'
    + 'Ne: řídící zůstane varianta ' + cislo(ridiciVarianta(ZAK)) + ' — do dealu se zapíše jen poznámka o odeslané nabídce.',
  { nadpis: 'Odeslaná varianta není řídící', ano: 'Nastavit jako řídící a zapsat', ne: 'Jen poznámka' });
  if (!ano) return false;
  if (typeof nahledStop === 'function' && nahledStop('změna řídící varianty')) return false;
  if (typeof varRidici === 'function') varRidici(v.id); else nastavRidici(ZAK, v.id);
  if (odeslPdNeRidici(v)) return false;   // přepnutí neprošlo (prodej, víc zákazníků) — hlášku dala varRidici
  const ok = typeof onlineUloz === 'function' ? await onlineUloz({}) : false;
  if (!ok) { await hlaska('Řídící variantu se nepodařilo uložit — do dealu by se zapsala jen poznámka. Uložte zakázku a načtěte náhled znovu.'); return false; }
  return true;
}
async function odeslPdNahledUI(znovu) {
  const v = aktivniVarianta(ZAK);
  if (ODESL_PD.nacita) return false;
  await odeslPdRidiciVolba(v, !!znovu);
  return odeslPdNahled(0);
}

function odeslPdTelo(v, akce) {
  const pod = typeof pdnPodklad === 'function' ? pdnPodklad(ZAK, typeof JEKLY !== 'undefined' ? JEKLY : null, {}) : null;
  return { soubor: ONLINE_STAV.soubor, varianta: v.id, zamekKdy: v.zamek.kdy, akce, zdroje: (pod && pod.zdroje) || {} };
}

function odeslPdNahled(opakovat) {
  const v = aktivniVarianta(ZAK);
  if (!odeslPdOdeslana(v) || ODESL_PD.nacita || !odeslPdMuze()) return Promise.resolve(false);
  odeslPdReset(v);
  const telo = odeslPdTelo(v, 'nahled');
  ODESL_PD.nacita = true; ODESL_PD.chyba = ''; ODESL_PD.info = ''; render();
  return onlineApi('/api/pd/odeslani', telo)
    .then(d => { ODESL_PD.data = d; ODESL_PD.telo = telo; return true; })
    .catch(e => {
      ODESL_PD.data = null;
      /* Zámek se možná ještě ukládá — jednou zkusit znovu za chvíli. */
      if (opakovat && e && e.data && e.data.kod === 'zamekNeulozen') return 'znovu';
      ODESL_PD.chyba = (e && e.message) || String(e);
      return false;
    })
    .then(x => {
      ODESL_PD.nacita = false; render();
      if (x === 'znovu') return new Promise(h => setTimeout(h, 2000)).then(() => odeslPdNahled(0));
      return x;
    });
}

function odeslPdBase64(blob) {
  return blob.arrayBuffer().then(buf => {
    const b = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  });
}

async function odeslPdPriloz(v, ticho) {
  const blob = odeslPdBlob(v);
  if (!blob) return '';
  try {
    const o = await onlineApi('/api/pd/odeslani', Object.assign(odeslPdTelo(v, 'soubor'), { zdroje: undefined, obsah: await odeslPdBase64(blob) }));
    return (o.uz ? 'Soubor nabídky už u dealu je.' : 'Word nabídky přiložen k dealu (' + (o.nazev || '') + ').') + odeslPdStareText(o.stareWordy);
  } catch (e) {
    const t = 'Word se k dealu nepřiložil: ' + ((e && e.message) || String(e));
    if (!ticho) throw new Error(t);
    return t;
  }
}

/* OP30 #853: výsledek mazání starého Wordu kalkulátoru po opravě v lhůtě. */
function odeslPdStareText(x) {
  if (!x) return '';
  const t = [];
  if (Array.isArray(x.smazano) && x.smazano.length) t.push('Starý Word smazán z dealu (' + x.smazano.join(', ') + ').');
  (Array.isArray(x.nesmazano) ? x.nesmazano : []).forEach(n => t.push('Starý Word ' + (n.nazev || '') + ' zůstal u dealu: ' + (n.duvod || '') + ' — zkontrolujte ho v Pipedrive.'));
  return t.length ? ' ' + t.join(' ') : '';
}
function odeslPdOp30Html(d) {
  const o = d && d.op30;
  if (!o) return '';
  const w = Array.isArray(o.smazatWord) && o.smazatWord.length
    ? ' Po přiložení nového Wordu se smaže starý Word, který k dealu přiložil kalkulátor: ' + o.smazatWord.join(', ') + '.' : '';
  return `<div class="note" id="odeslPdOp30"><b>Nabídka opravená v lhůtě 30 min</b> — poznámka k dealu to uvede.${esc(w)}</div>`;
}

async function odeslPdZapis() {
  const d = ODESL_PD.data, t = ODESL_PD.telo, v = aktivniVarianta(ZAK);
  if (!d || !t || ODESL_PD.nacita || !v || pdMenaBlokuje(d)) return;
  if (typeof nahledStop === 'function' && nahledStop('zápis odeslání do Pipedrive')) return;
  const posle = (d.radky || []).filter(r => r.posle).map(r => '· ' + r.nazev + ': ' + (r.vCrm || '(prázdné)') + ' → ' + r.hodnotaText);
  const otazka = 'Zapsat odeslání nabídky ' + (d.cislo || '') + ' do dealu ' + d.deal.id + ' v Pipedrive?\n\n'
    + (posle.length ? posle.join('\n') : 'Údaje dealu už odpovídají — změní se jen poznámka.')
    + '\n\nK dealu se zapíše poznámka se souhrnem nabídky' + (odeslPdBlob(v) ? ' a přiloží se vygenerovaný Word' : '')
    + (d.op30 && d.op30.smazatWord && d.op30.smazatWord.length && odeslPdBlob(v) ? ' (starý Word kalkulátoru ' + d.op30.smazatWord.join(', ') + ' se pak smaže)' : '')
    + '. Stav dealu se nemění; fáze se posouvá jen dopředu.';
  /* PN2 #870: „Nezapisovat“ je vědomá volba se stopou (tlačítko v kartě) — tady jen „Zpět“. */
  if (!await potvrd(otazka, { nadpis: 'Odeslání nabídky do Pipedrive', ano: 'Zapsat', ne: 'Zpět' })) return;
  ODESL_PD.nacita = true; render();
  const zpravy = []; let chyba = '', znovu = false, overitZa = 0, chybaObj = null;
  const cil = { soubor: t.soubor, varianta: t.varianta, zamekKdy: t.zamekKdy };
  try {
    /* PN2 #870: zápis s časovým limitem — síťová chyba i limit jako věta, ne text prohlížeče. */
    const o = await onlineApi('/api/pd/odeslani', Object.assign({}, t, { akce: 'zapis', otisk: d.otisk }, pdMenaTelo(d)), undefined,
      { casMs: typeof PN_UI_ZAPIS_MS !== 'undefined' ? PN_UI_ZAPIS_MS : 30000 });
    /* FO #842 (vzor #826): přesunutou fázi server nehlásí jako zapsanou — ověří se čtením dealu na pozadí. */
    if (o.faze === 'overuje') overitZa = +o.overeniZaMs || 3000;
    zpravy.push('Odeslání zapsáno do Pipedrive' + (o.zapsano && o.zapsano.length ? ': ' + o.zapsano.join(', ') : '') + '.'
      + (overitZa ? ' Fázi dealu ověřuji v Pipedrive…' : ''));
    (o.varovani || []).filter(x => !/SIMULÁTOR/.test(x)).forEach(x => zpravy.push(x));
    const p = await odeslPdPriloz(v, true);
    if (p) zpravy.push(p);
  } catch (e) {
    chyba = (e && e.message) || String(e); chybaObj = e;
    znovu = !!(e && e.data && e.data.kod === 'zmeneno');
  }
  ODESL_PD.nacita = false; ODESL_PD.data = null;
  try { if (typeof onlineOtevri === 'function') await onlineOtevri(ONLINE_STAV.soubor); } catch (e) { /* zakázka zůstane, jak je */ }
  ODESL_PD.zak = ZAK; ODESL_PD.varId = v.id;
  ODESL_PD.info = zpravy.join(' ');
  if (overitZa) odeslPdOverPlanuj(cil, overitZa, 0);
  /* #885 KO885: po zapsaném odeslání zkontrolovat kontakty zákazníka dealu (karta se ukáže, jen je-li co dělat). */
  if (!chyba && !odeslPdJinyZakaznik(v)) koPdNahled(true);
  /* PN2 #870 (návrh § 3): informační okno „Nabídka je vytištěná a platí. Do Pipedrive se nepřenesla.“
   * s důvodem a záznamem; změněný náhled (zmeneno) není selhání — jen se načte znovu. */
  if (chyba && !znovu && typeof pnUiOknoNeprenos === 'function') {
    if (await pnUiOknoNeprenos('odeslani', chybaObj, cil) === 'znovu') { await odeslPdNahled(0); return; }
  } else if (chyba) await hlaska('Zápis do Pipedrive se nepovedl: ' + chyba + (znovu ? '' : '\n\nNabídka platí dál — zápis můžete zkusit znovu.'));
  if (znovu) await odeslPdNahled(0); else render();
}

/* PN2 #870 (O4): „Nezapisovat“ — vědomé rozhodnutí, že se odeslání do dealu nezapíše.
 * Server uloží jen stopu kdo/kdy (POST akce 'odmitnout'); záznam „nepřeneseno“ ani
 * odvozené „nerozhodnuto“ pak pro tento zámek nevznikne. Do Pipedrive nic. */
function odeslPdNezapisovano(v) {
  const st = ZAK && ZAK.pdNeprenes && Array.isArray(ZAK.pdNeprenes.stopy) ? ZAK.pdNeprenes.stopy : [];
  return !!(v && v.zamek && st.some(s => s && s.druh === 'nezapisovat' && s.varianta === v.id && s.zamekKdy === v.zamek.kdy));
}
async function odeslPdNezapisovatUI() {
  const v = aktivniVarianta(ZAK);
  if (!odeslPdOdeslana(v) || ODESL_PD.nacita || !odeslPdMuze()) return;
  if (typeof nahledStop === 'function' && nahledStop('volba „Nezapisovat“')) return;
  if (!await potvrd('Odeslání nabídky ' + (v.zamek.cislo || '') + ' do dealu nezapisovat?\n\nDo Pipedrive se nic nezapíše. U zakázky zůstane stopa, '
    + 'kdo a kdy to zvolil, a záznam „Pipedrive – nepřeneseno“ pro tuto nabídku nevznikne. Zapsat půjde i později tlačítkem v této kartě.',
  { nadpis: 'Nezapisovat do Pipedrive', ano: 'Nezapisovat', ne: 'Zpět', vychoziNe: true })) return;
  ODESL_PD.nacita = true; render();
  let t = '';
  try {
    await onlineApi('/api/pd/odeslani', { soubor: ONLINE_STAV.soubor, varianta: v.id, zamekKdy: v.zamek.kdy, akce: 'odmitnout' });
    t = 'Odeslání se do Pipedrive nezapisuje — zvoleno „Nezapisovat“ (stopa u zakázky).';
  } catch (e) { t = 'Volba „Nezapisovat“ se neuložila: ' + ((e && e.message) || e); }
  ODESL_PD.nacita = false; ODESL_PD.data = null;
  try { if (typeof onlineOtevri === 'function') await onlineOtevri(ONLINE_STAV.soubor); } catch (e) { /* beze změny */ }
  ODESL_PD.zak = ZAK; ODESL_PD.varId = v.id; ODESL_PD.info = t;
  if (typeof pnUiNacti === 'function') pnUiNacti();
  render();
}

/* OVĚŘENÍ FÁZE PO ZÁPISU ODESLÁNÍ (FO #842, K71-I1; J. V. 1. 12. 2026) — týž
 * mechanismus jako po zápisu prodeje (#826, sod_ui.js prodPdUiOver): automatizace
 * v účtu Pipedrive vrací deal bez kontaktní osoby s telefonem a e-mailem z fáze
 * „Nabídka odeslána“ zpět. Prohlížeč se na POZADÍ (setTimeout) zeptá serveru
 * (akce „overeni“, server deal jen přečte a rozhodne podle času zápisu ze svého
 * záznamu): „overuje“ = znovu za `dalsiZaMs` (nejvýš 4 pokusy), „vracena“ =
 * upozornění přesným textem J. V., „overena“ = krátká zpráva. Výsledek zapisuje
 * server do stavu varianty a protokolu; karta nabídne „Ověřit fázi v Pipedrive“. */
const ODESL_PD_OVER = { bezi: false };
const ODESL_PD_OVER_POKUSU = 4;
function odeslPdOverPlanuj(cil, zaMs, pokus) {
  if (pokus >= ODESL_PD_OVER_POKUSU) {
    if (typeof onlineZprava === 'function') onlineZprava('Fázi dealu v Pipedrive se zatím nepodařilo ověřit — ověřte ji tlačítkem „Ověřit fázi v Pipedrive“ v kartě odeslání.', 'varovani');
    return;
  }
  setTimeout(() => { odeslPdOver(cil, pokus, false); }, Math.max(500, +zaMs || 3000));
}
async function odeslPdOver(cil, pokus, rucne) {
  if (ODESL_PD_OVER.bezi || !cil || !cil.soubor) return;
  ODESL_PD_OVER.bezi = true;
  if (rucne) render();
  let o = null, chyba = '';
  try { o = await onlineApi('/api/pd/odeslani', { soubor: cil.soubor, varianta: cil.varianta, zamekKdy: cil.zamekKdy, akce: 'overeni' }); }
  catch (e) { chyba = (e && e.message) || String(e); }
  ODESL_PD_OVER.bezi = false;
  const tady = typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.soubor === cil.soubor;
  if (chyba) {
    const t = 'Fázi dealu v Pipedrive se nepodařilo ověřit: ' + chyba;
    if (rucne) await hlaska(t); else if (typeof onlineZprava === 'function') onlineZprava(t, 'varovani');
    render();
    return;
  }
  if (o.faze === 'overuje') {
    odeslPdOverPlanuj(cil, o.dalsiZaMs, (+pokus || 0) + 1);
    if (rucne) render();
    return;
  }
  /* Server změnil stav odeslání (nové razítko) — načíst, ať další uložení nenarazí;
   * rozpracované změny se nezahazují. */
  if (tady && o.razitko && !(typeof historieNeulozeno === 'function' && historieNeulozeno())) {
    try { if (typeof onlineOtevri === 'function') await onlineOtevri(cil.soubor); } catch (e) { /* zůstane, jak je */ }
  }
  if (o.faze === 'vracena') {
    const t = (tady ? '' : 'Zakázka ' + cil.soubor + ': ') + (o.upozorneni || PROD_PD_FAZE_VRACENA);
    if (typeof onlineZprava === 'function') onlineZprava(t, 'varovani');
    render();
    await hlaska(t);
    return;
  }
  if (typeof onlineZprava === 'function' && (tady || rucne)) onlineZprava('Fáze dealu v Pipedrive ověřena — deal zůstal v zapsané fázi.');
  render();
}
function odeslPdOverUI() {
  const v = aktivniVarianta(ZAK);
  if (!v || !v.zamek || typeof ONLINE_STAV === 'undefined' || !ONLINE_STAV.soubor) return;
  return odeslPdOver({ soubor: ONLINE_STAV.soubor, varianta: v.id, zamekKdy: v.zamek.kdy }, 0, true);
}
/* Stav ověření fáze v kartě: null nebo { stav, text }. */
function odeslPdFaze(rec) {
  const f = rec && rec.pole && rec.pole.stav === 'zapsano' ? rec.faze : null;
  if (!f || !['overuje', 'overena', 'vracena'].includes(f.stav)) return null;
  return { stav: f.stav, text: f.stav === 'vracena' ? PROD_PD_FAZE_VRACENA : f.stav === 'overuje' ? 'fáze dealu se ověřuje' : 'fáze dealu ověřena' };
}

async function odeslPdPrilozUI() {
  const v = aktivniVarianta(ZAK);
  if (!v || ODESL_PD.nacita) return;
  ODESL_PD.nacita = true; render();
  let t = '';
  try { t = await odeslPdPriloz(v, false); } catch (e) { t = e.message; }
  ODESL_PD.nacita = false;
  try { if (typeof onlineOtevri === 'function') await onlineOtevri(ONLINE_STAV.soubor); } catch (e) { /* beze změny */ }
  ODESL_PD.zak = ZAK; ODESL_PD.varId = v.id; ODESL_PD.info = t;
  render();
}

function odeslPdKrokText(k, nazev) {
  if (!k) return '';
  const kdy = k.kdy ? ' ' + String(k.kdy).slice(0, 10).split('-').reverse().map(x => String(+x)).join('. ') : '';
  if (k.stav === 'zapsano') return nazev + ': zapsáno' + kdy;
  if (k.stav === 'chyba') return nazev + ': NEPOVEDLO SE' + (k.duvod ? ' — ' + k.duvod : '');
  if (k.stav === 'zahajeno') return nazev + ': výsledek nepotvrzen (zkuste znovu)';
  return '';
}

/* PDE #830: deal v jiné měně s vyplněnou hodnotou (nabídka v eurech, deal v Kč) —
 * náhled změnu měny ukáže a zápis jde jen po vědomém zaškrtnutí; bez něj server
 * nezapíše nic. Sdílí karta odeslání i karta prodeje (sod_ui.js). Potvrzení žije
 * v datech náhledu (`d.menaPotvrzena`) — nový náhled ho vždy shodí. */
function pdMenaPotvrzeniHtml(d, id, ovladac) {
  const z = d && d.zmenaMeny;
  if (!z) return '';
  return `<div class="note" id="${esc(id)}" style="color:var(--red, #c0392b)"><label><input type="checkbox" id="${esc(id)}Volba" ${d.menaPotvrzena ? 'checked' : ''}
    ${ovladac === 'prodPdMena' ? 'onchange="prodPdMena(this.checked)"' : 'onchange="odeslPdMena(this.checked)"'}> <b>Potvrzuji změnu měny dealu ${esc(z.z)} → ${esc(z.na)}</b></label>
    — deal má dnes hodnotu v ${esc(z.z)}, nabídka je v ${esc(z.na)}; bez potvrzení se do Pipedrive nezapíše nic.</div>`;
}
function pdMenaBlokuje(d) { return !!(d && d.zmenaMeny && !d.menaPotvrzena); }
function pdMenaTelo(d) { return d && d.zmenaMeny && d.menaPotvrzena ? { potvrzeniMeny: d.zmenaMeny.na } : {}; }
function odeslPdMena(ano) { if (ODESL_PD.data) { ODESL_PD.data.menaPotvrzena = !!ano; render(); } }

function odeslPdTabulka(d) {
  const tr = (d.radky || []).filter(r => r.stav !== 'prazdne').map(r => {
    const nova = r.stav === 'zapise' ? `<b>${esc(r.hodnotaText || '')}</b>` : '<span class="note">—</span>';
    const stitek = r.posle ? '<span class="pill">zapíše se</span>' : r.bezeZmeny ? '<span class="pill mut">beze změny</span>'
      : r.stav === 'ponechano' ? `<span class="pill mut">ponechá se</span>${r.duvod ? `<div class="note">${esc(r.duvod)}</div>` : ''}`
      : `<span class="pill bad">nezapíše se</span>${r.duvod ? `<div class="note">${esc(r.duvod)}</div>` : ''}`;
    return `<tr data-odeslpd-pole="${esc(r.klic)}" data-odeslpd-posle="${r.posle ? 1 : 0}"><td>${esc(r.nazev)}</td>
      <td class="note">${esc(r.vCrm || '')}</td><td>${nova}</td><td>${stitek}</td></tr>`;
  }).join('');
  return `<div style="overflow-x:auto"><table id="odeslPdTabulka" class="ceniktbl" style="font-size:11px"><thead><tr><th>Pole v Pipedrive</th>
    <th>Dnes v Pipedrive</th><th>Nově</th><th></th></tr></thead><tbody>${tr}</tbody></table></div>
    <details style="margin-top:4px"><summary class="note">Poznámka k dealu</summary><pre class="note" id="odeslPdPoznamka" style="white-space:pre-wrap">${esc(d.poznamka || '')}</pre></details>`;
}

/* Karta pod lištou zámku (renderZamekLista). Prázdná, není-li co ukázat. */
function odeslPdKarta() {
  if (typeof ZAK === 'undefined' || !ZAK) return '';
  const v = aktivniVarianta(ZAK);
  if (!odeslPdOdeslana(v)) return '';
  const rec = odeslPdStavVarianty(v);
  const pozn = ZAK.pdOdeslani && ZAK.pdOdeslani.poznamka;
  const jiny = odeslPdJinyZakaznik(v);
  const tento = ODESL_PD.zak === ZAK && ODESL_PD.varId === v.id;
  if (!tento && !rec && !(ZAK.pdDealId && odeslPdMuze())) return '';
  if (!tento) odeslPdReset(v);
  const kroky = rec ? [odeslPdKrokText(rec.pole, 'údaje dealu'), odeslPdKrokText(pozn, 'poznámka'), odeslPdKrokText(rec.soubor, 'soubor Wordu')].filter(Boolean) : [];
  const nezap = !kroky.length && odeslPdNezapisovano(v);   // PN2 #870 (O4)
  const hlava = `<div class="note" id="odeslPdStav"><b>Odeslání do Pipedrive</b> (údaje krycího listu, číslo nabídky, hodnota dealu,
    fáze „Nabídka odeslána“ jen dopředu, poznámka${odeslPdBlob(v) ? ', Word' : ''}): ${kroky.length ? esc(kroky.join(' · ')) : nezap ? 'nezapisuje se (zvoleno „Nezapisovat“)' : 'nezapsáno'}</div>`;
  /* FO #842: výsledek ověření fáze; „vracena“ červeně přesným textem, tlačítko ověřit (znovu). */
  const fz = odeslPdFaze(rec);
  const fazeBlok = fz ? `<div class="note" id="odeslPdFaze" data-odeslpd-faze="${esc(fz.stav)}"${fz.stav === 'vracena' ? ' style="color:var(--red, #c0392b)"' : ''}>
      ${fz.stav === 'vracena' ? '<b>⚠ ' + esc(fz.text) + '</b>' : esc(fz.text)}
      ${fz.stav !== 'overena' && ZAK.pdDealId && odeslPdMuze() ? `<button class="mini" id="odeslPdOverit" onclick="odeslPdOverUI()" ${ODESL_PD_OVER.bezi ? 'disabled' : ''}>
        ${ODESL_PD_OVER.bezi ? '⏳ Ověřuji…' : 'Ověřit fázi v Pipedrive'}</button>` : ''}</div>` : '';
  const info = ODESL_PD.info ? `<div class="note" id="odeslPdInfo"><b>${esc(ODESL_PD.info)}</b></div>` : '';
  const chybaBlok = ODESL_PD.chyba ? `<div class="note" id="odeslPdChyba" style="color:var(--red, #c0392b)">${esc(ODESL_PD.chyba)}</div>` : '';
  if (jiny) return `<div class="zamek-odeslpd prod-karta" id="odeslPdKarta">${hlava}<div class="note" id="odeslPdJiny">Nabídka odešla dalšímu zákazníkovi (${esc(jiny)}) — deal vede řídící zákazník, údaje dealu se nemění.</div>${zakPdHtml(v)}</div>`;
  if (!ZAK.pdDealId || !odeslPdMuze()) return `<div class="zamek-lista zamek-odeslpd" id="odeslPdKarta">${hlava}${fazeBlok}${info}</div>`;
  const d = ODESL_PD.data;
  /* OP30 revize R4: smazání starého Wordu, které selhalo, jde zopakovat (týž krok „soubor“). */
  const stareChyba = !!(rec && Array.isArray(rec.predchozi) && rec.predchozi.some(p => p && p.stav === 'chyba'));
  const prilozit = rec && rec.pole && rec.pole.stav === 'zapsano' && !(rec.soubor && rec.soubor.stav === 'zapsano');
  const souborBtn = odeslPdBlob(v) && (prilozit || (stareChyba && rec.soubor && rec.soubor.stav === 'zapsano'))
    ? ` <button class="mini" id="odeslPdPriloz" onclick="odeslPdPrilozUI()" ${ODESL_PD.nacita ? 'disabled' : ''}>${prilozit ? 'Přiložit Word k dealu' : 'Smazat starý Word znovu'}</button>` : '';
  const btnNahled = `<button class="mini" id="odeslPdNahled" onclick="odeslPdNahledUI(0)" ${ODESL_PD.nacita ? 'disabled' : ''}>${ODESL_PD.nacita ? '⏳ Pracuji…'
    : d ? 'Načíst znovu' : rec && rec.pole && rec.pole.stav === 'zapsano' ? 'Porovnat s Pipedrive znovu' : rec ? 'Zkusit zápis znovu' : 'Ukázat, co se zapíše do Pipedrive'}</button>`;
  /* PN2 #870 (O4): vědomé „Nezapisovat“ — jen dokud se nic nezapsalo a volba ještě nepadla. */
  const btnNezap = !(rec && rec.pole && rec.pole.stav === 'zapsano') && !nezap && !jiny
    ? ` <button class="mini" id="odeslPdNezapisovat" onclick="odeslPdNezapisovatUI()" ${ODESL_PD.nacita ? 'disabled' : ''}
      title="do dealu se nic nezapíše — zůstane jen stopa kdo a kdy; záznam „Pipedrive – nepřeneseno“ nevznikne">Nezapisovat do Pipedrive</button>` : '';
  /* #885 KO885: po zápisu odeslání nabídnout kontakty zákazníka dealu (jen je-li co dělat). */
  const koBlok = koPdHtml(true);
  if (!d) return koBlok ? `<div class="zamek-odeslpd prod-karta" id="odeslPdKarta"><div class="zamek-lista" style="margin:0"><span>${hlava}${fazeBlok}${info}${chybaBlok}</span><span class="sp"></span>${btnNahled}${souborBtn}${btnNezap}</div>${koBlok}</div>`
    : `<div class="zamek-lista zamek-odeslpd" id="odeslPdKarta"><span>${hlava}${fazeBlok}${info}${chybaBlok}</span><span class="sp"></span>${btnNahled}${souborBtn}${btnNezap}</div>`;
  const nelze = d.zastaveno ? 'Zápis se neprovede: ' + d.zastaveno : !d.zapisPovolen ? 'Zápis do Pipedrive je na serveru vypnutý (PIPEDRIVE_ZAPIS) — nic se neodešle.' : '';
  return `<div class="zamek-odeslpd prod-karta" id="odeslPdKarta">${hlava}${fazeBlok}
    <div class="note">Deal ${esc(d.deal.id)} „${esc(d.deal.nazev)}“ · ${esc((typeof PDN_REZIM !== 'undefined' && PDN_REZIM[d.rezim]) || d.rezim || '')}.
      Zapíšou se jen pole označená „zapíše se“; ${d.op30 && d.op30.smazatWord && d.op30.smazatWord.length ? 'smaže se jen starý Word, který přiložil kalkulátor.' : 'nic se nemaže.'}</div>
    ${d.rezim === 'simulator' ? '<div class="note" style="color:var(--red, #c0392b)"><b>SIMULÁTOR PIPEDRIVE</b> — smyšlená data.</div>' : ''}
    ${nelze ? `<div class="note" id="odeslPdNelze" style="color:var(--red, #c0392b)"><b>${esc(nelze)}</b></div>` : ''}${info}${chybaBlok}
    ${d.neRidici ? `<div class="note" id="odeslPdNeRidici">Odeslaná varianta není řídící — deal ukazuje řídící variantu
      ${esc(d.neRidici.ridici.cislo || d.neRidici.ridici.nazev || '')}; zapíše se jen poznámka.${d.neRidici.prodana ? '' : `
      <button class="mini" id="odeslPdNastavitRidici" onclick="odeslPdNahledUI(1)" ${ODESL_PD.nacita ? 'disabled' : ''}>Nastavit jako řídící a zapsat</button>`}</div>` : ''}
    ${odeslPdOp30Html(d)}${odeslPdTabulka(d)}${pdMenaPotvrzeniHtml(d, 'odeslPdMena', 'odeslPdMena')}
    <div class="btns" style="margin:6px 0"><button class="primary" id="odeslPdZapsat" onclick="odeslPdZapis()" ${nelze || ODESL_PD.nacita || pdMenaBlokuje(d) ? 'disabled' : ''}>Potvrdit a zapsat do Pipedrive</button>
      ${btnNahled}${souborBtn}${btnNezap}</div></div>`;
}

/* ============================================================
 * DALŠÍ ZÁKAZNÍK V PIPEDRIVE (#849, J. V. 1. 12. 2026, mez B288)
 * Po odeslání nabídky DALŠÍMU zákazníkovi karta ukáže, co server v Pipedrive
 * založí (organizace podle IČO, osoby krycího listu zákazníka s e-mailem),
 * a po POTVRZENÍ to založí (POST /api/pd/zakaznik). Deal se nemění. Táž karta
 * slouží jako záchrana po prodeji vítězi (zakPdHtml s id řídícího, sod_ui.js).
 * Náhled i zápis skládá server z uložené zakázky; prohlížeč posílá jen id.
 * ============================================================ */
const ZAK_PD = { klic: '', nacita: false, data: null, chyba: '', info: '' };
const ZAK_PD_STAV = { zalozi: 'založí se', nalezena: 'už je', 'jina-org': 'už je u jiné organizace', 'bez-org': 'už je bez organizace',
  vice: 'víc shod', bez: 'nezakládá se', chyba: 'nelze ověřit', deal: 'organizace dealu', 'bez-ico': 'nezakládá se' };
function zakPdId(v) {
  const t = v && v.zamek && Array.isArray(v.zamek.tisky) ? v.zamek.tisky[0] : null;
  return t && t.zakaznik && t.zakaznik.id ? String(t.zakaznik.id) : '';
}
function zakPdKlic(zid) { return (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.soubor ? ONLINE_STAV.soubor : '') + '|' + zid; }
function zakPdReset(zid) {
  if (ZAK_PD.klic !== zakPdKlic(zid)) Object.assign(ZAK_PD, { klic: zakPdKlic(zid), nacita: false, data: null, chyba: '', info: '' });
}
/* `zid` = id zákazníka (z2…), nebo varianta (id se vezme z razítka prvního tisku). */
function zakPdNahled(x, opakovat) {
  const zid = typeof x === 'string' ? x : zakPdId(x);
  if (!zid || ZAK_PD.nacita || !odeslPdMuze()) return Promise.resolve(false);
  zakPdReset(zid);
  ZAK_PD.nacita = true; ZAK_PD.chyba = ''; render();
  return onlineApi('/api/pd/zakaznik', { soubor: ONLINE_STAV.soubor, zakaznik: zid, akce: 'nahled' })
    .then(d => { ZAK_PD.data = d; return true; })
    .catch(e => {
      ZAK_PD.data = null;
      if (opakovat && e && e.stav === 409 && /neodešla/.test(e.message || '')) return 'znovu';   // zámek se ještě ukládá
      ZAK_PD.chyba = (e && e.message) || String(e);
      return false;
    })
    .then(r => {
      ZAK_PD.nacita = false; render();
      if (r === 'znovu') return new Promise(h => setTimeout(h, 2000)).then(() => zakPdNahled(zid, 0));
      return r;
    });
}
async function zakPdZapis() {
  const d = ZAK_PD.data;
  if (!d || !d.zakaznik || ZAK_PD.nacita || d.zastaveno || d.nicKZalozeni) return;
  if (typeof nahledStop === 'function' && nahledStop('založení zákazníka v Pipedrive')) return;
  const co = [];
  if (d.organizace && d.organizace.stav === 'zalozi') co.push('· organizace „' + (d.organizace.nazev || '') + '“ (IČO ' + d.organizace.ico + ')');
  (d.osoby || []).filter(o => o.stav === 'zalozi').forEach(o => co.push('· osoba ' + o.jmeno + ' (' + o.nazev.toLowerCase() + ')'));
  if (!await potvrd('Založit v Pipedrive?\n\n' + co.join('\n') + '\n\nDeal se nemění; existující osoby a organizace zůstanou beze změny.',
    { nadpis: 'Další zákazník v Pipedrive', ano: 'Založit', ne: 'Zpět' })) return;
  const zid = d.zakaznik.id;
  ZAK_PD.nacita = true; render();
  let t = '', chyba = '';
  try {
    const o = await onlineApi('/api/pd/zakaznik', { soubor: ONLINE_STAV.soubor, zakaznik: zid, akce: 'zapis', otisk: d.otisk });
    t = (o.zalozeno && o.zalozeno.length ? 'V Pipedrive založeno: ' + o.zalozeno.join(', ') + '.' : 'Nebylo co zakládat.')
      + ((o.varovani || []).length ? ' ' + o.varovani.join(' ') : '');
  } catch (e) { chyba = (e && e.message) || String(e); }
  ZAK_PD.nacita = false; ZAK_PD.data = null;
  try { if (typeof onlineOtevri === 'function') await onlineOtevri(ONLINE_STAV.soubor); } catch (e) { /* zůstane, jak je */ }
  zakPdReset(zid);
  ZAK_PD.info = t; ZAK_PD.chyba = chyba;
  render();
  /* Záchrana při prodeji (sod_ui.js): po založení osob vítěze náhled prodeje znovu. */
  if (!chyba && typeof PROD_PD !== 'undefined' && PROD_PD.data && typeof prodPdUiNahled === 'function') prodPdUiNahled();
  if (chyba) await hlaska('Založení v Pipedrive se nepovedlo: ' + chyba + '\n\nNabídka platí dál — zakládání můžete zkusit znovu.');
}
function zakPdStavText(zid) {
  const r = ZAK && ZAK.pdZakaznici && ZAK.pdZakaznici[zid];
  if (!r || String(r.deal) !== String(ZAK.pdDealId || '')) return '';
  const kdy = r.kdy ? ' ' + String(r.kdy).slice(0, 10).split('-').reverse().map(x => String(+x)).join('. ') : '';
  return r.stav === 'zapsano' ? 'zapsáno' + kdy : r.stav === 'castecne' ? 'zčásti (zkuste znovu)' + kdy : 'NEPOVEDLO SE' + (r.duvod ? ' — ' + r.duvod : '');
}
function zakPdTabulka(d) {
  const radky = [];
  if (d.organizace && d.organizace.stav) radky.push({ nazev: 'Organizace', kdo: (d.organizace.nazev || '') + (d.organizace.ico ? ' (IČO ' + d.organizace.ico + ')' : ''),
    stav: d.organizace.stav, duvod: d.organizace.duvod });
  (d.osoby || []).forEach(o => radky.push({ nazev: o.nazev, kdo: [o.jmeno, o.email].filter(Boolean).join(', ') + (o.text ? ' → ' + o.text : ''), stav: o.stav, duvod: o.duvod }));
  const tr = radky.map(r => `<tr data-zakpd-stav="${esc(r.stav)}"><td>${esc(r.nazev)}</td><td class="note">${esc(r.kdo)}</td>
    <td>${r.stav === 'zalozi' ? '<span class="pill">založí se</span>' : `<span class="pill ${['vice', 'chyba', 'jina-org', 'bez-org'].includes(r.stav) ? 'bad' : 'mut'}">${esc(ZAK_PD_STAV[r.stav] || r.stav)}</span>`}
    ${r.duvod ? `<div class="note">${esc(r.duvod)}</div>` : ''}</td></tr>`).join('');
  return `<div style="overflow-x:auto"><table id="zakPdTabulka" class="ceniktbl" style="font-size:11px"><thead><tr><th>V Pipedrive</th><th>Z krycího listu zákazníka</th><th></th></tr></thead><tbody>${tr}</tbody></table></div>`;
}
/* Blok karty: náhled, tlačítka, výsledek. `x` = varianta (odeslání) nebo id zákazníka (záchrana po prodeji). */
function zakPdHtml(x) {
  if (typeof ZAK === 'undefined' || !ZAK) return '';
  const zid = typeof x === 'string' ? x : zakPdId(x);
  if (!zid || !ZAK.pdDealId) return '';
  if (ZAK_PD.klic !== zakPdKlic(zid)) zakPdReset(zid);
  const stav = zakPdStavText(zid);
  const hlava = `<div class="note" id="zakPdStav"><b>Zákazník v Pipedrive</b> (organizace podle IČO a osoby krycího listu s e-mailem): ${esc(stav || 'nezaloženo')}</div>`;
  if (!odeslPdMuze()) return hlava;
  const d = ZAK_PD.data;
  const info = ZAK_PD.info ? `<div class="note" id="zakPdInfo"><b>${esc(ZAK_PD.info)}</b></div>` : '';
  const chybaHtml = ZAK_PD.chyba ? `<div class="note" id="zakPdChyba" style="color:var(--red, #c0392b)">${esc(ZAK_PD.chyba)}</div>` : '';
  const btnNahled = `<button class="mini" id="zakPdNahled" onclick="zakPdNahled('${escJs(zid)}', 0)" ${ZAK_PD.nacita ? 'disabled' : ''}>${ZAK_PD.nacita ? '⏳ Pracuji…'
    : d ? 'Načíst znovu' : 'Ukázat, co se v Pipedrive založí'}</button>`;
  if (!d) return `${hlava}${info}${chybaHtml}<div class="btns" style="margin:4px 0">${btnNahled}</div>`;
  const nelze = d.zastaveno ? 'Nic se nezaloží: ' + d.zastaveno : !d.zapisPovolen ? 'Zápis do Pipedrive je na serveru vypnutý (PIPEDRIVE_ZAPIS) — nic se nezaloží.'
    : d.nicKZalozeni ? 'Není co zakládat — vše už v Pipedrive je.' : '';
  return `${hlava}${info}${chybaHtml}${nelze ? `<div class="note" id="zakPdNelze"><b>${esc(nelze)}</b></div>` : ''}${zakPdTabulka(d)}
    <div class="btns" style="margin:6px 0"><button class="primary" id="zakPdZalozit" onclick="zakPdZapis()" ${nelze || ZAK_PD.nacita ? 'disabled' : ''}>Potvrdit a založit v Pipedrive</button> ${btnNahled}</div>`;
}

/* ============================================================
 * KONTAKTY ZÁKAZNÍKA DEALU DO PIPEDRIVE (#885 KO885, J. V. 9. 12. 2026, mez B288)
 * Obchodník u zákazníka DEALU (např. Schindler) přepíše v krycím listu kontakt
 * nebo zástupce → karta ukáže osoby krycího listu proti Pipedrive (je / chybí /
 * je jinde / možná už je) a po POTVRZENÍ: chybějící osobu založí pod organizací
 * dealu, přidá osoby jako účastníky dealu, volitelně (zaškrtnutím) vymění hlavní
 * osobu dealu a přepíše vyplněné pole kontaktu. Nabízí se po zápisu odeslání
 * nabídky (jen je-li co dělat) a kdykoli tlačítkem v krycím listu. Náhled
 * i zápis skládá server (POST /api/pd/zakaznik, zákazník = řídící) z ULOŽENÉ
 * zakázky; prohlížeč posílá jen id, variantu, otisk a volby.
 * ============================================================ */
const KO_PD = { klic: '', nacita: false, data: null, chyba: '', info: '', nabidka: false, volby: { hlavni: '', prepsat: {}, mozna: {}, cizi: {} } };
const KO_PD_STAV = { zalozi: 'chybí — založí se', nalezena: 'je u organizace dealu', 'jina-org': 'je u jiné organizace', 'bez-org': 'je bez organizace',
  mozna: 'možná už v Pipedrive je', existujici: 'použita existující osoba', vice: 'víc shod e-mailu', 'vice-jmeno': 'víc osob stejného jména',
  bez: 'nezakládá se', chyba: 'nelze ověřit' };
const KO_PD_TRIDA = { zalozi: 'warn', mozna: 'warn', nalezena: 'pd', existujici: 'pd', 'jina-org': 'bad', 'bez-org': 'bad', vice: 'bad', 'vice-jmeno': 'bad', chyba: 'bad', bez: 'mut' };
function koPdZid() { return (typeof vzRidiciId === 'function' && ZAK) ? String(vzRidiciId(ZAK) || 'z1') : 'z1'; }
function koPdKlic() { return (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV.soubor ? ONLINE_STAV.soubor : '') + '|' + koPdZid(); }
function koPdReset() {
  if (KO_PD.klic !== koPdKlic()) Object.assign(KO_PD, { klic: koPdKlic(), nacita: false, data: null, chyba: '', info: '', nabidka: false,
    volby: { hlavni: '', prepsat: {}, mozna: {}, cizi: {} } });
}
/* Náhled. `nabidnout` = po zápisu odeslání: kartu ukázat, jen když je co dělat. */
function koPdNahled(nabidnout) {
  if (typeof ZAK === 'undefined' || !ZAK || !ZAK.pdDealId || KO_PD.nacita || !odeslPdMuze()) return Promise.resolve(false);
  koPdReset();
  const v = aktivniVarianta(ZAK);
  KO_PD.nacita = true; KO_PD.chyba = ''; render();
  return onlineApi('/api/pd/zakaznik', { soubor: ONLINE_STAV.soubor, zakaznik: koPdZid(), akce: 'nahled', varianta: v ? v.id : '' })
    .then(d => {
      KO_PD.data = d;
      const mozna = {};
      (d.osoby || []).forEach(o => { if (o.stav === 'mozna') mozna[o.role] = 'existujici'; });   // výchozí = existující osoba (nic nového)
      KO_PD.volby = { hlavni: '', prepsat: {}, mozna, cizi: {} };   // #908: osoba mimo organizaci dealu výchozí NEzvolená
      KO_PD.nabidka = !nabidnout || !(d.nicKZalozeni || d.zastaveno || !d.zapisPovolen);
      return true;
    })
    .catch(e => { KO_PD.data = null; if (!nabidnout) KO_PD.chyba = (e && e.message) || String(e); return false; })
    .then(r => { KO_PD.nacita = false; render(); return r; });
}
async function koPdNahledUI() {
  if (typeof pdVazbaPripraveno === 'function' && !await pdVazbaPripraveno()) return;
  koPdReset(); KO_PD.info = '';
  await koPdNahled(false);
}
/* Volby z karty: hlavní osoba (jedna), přepis pole, „možná už je“, #908 osoba mimo organizaci dealu. */
function koPdVolba(typ, role, hodnota) {
  const v = KO_PD.volby;
  if (!v.cizi) v.cizi = {};
  if (typ === 'hlavni') v.hlavni = hodnota ? role : (v.hlavni === role ? '' : v.hlavni);
  else if (typ === 'cizi') {
    if (hodnota) v.cizi[role] = true;
    else { delete v.cizi[role]; delete v.prepsat[role]; if (v.hlavni === role) v.hlavni = ''; }
  }
  else if (typ === 'prepsat') { if (hodnota) v.prepsat[role] = true; else delete v.prepsat[role]; }
  else if (typ === 'mozna' && (hodnota === 'existujici' || hodnota === 'nova')) {
    v.mozna[role] = hodnota;
    if (v.hlavni === role && !koPdHlavniSmi((KO_PD.data.osoby || []).find(o => o.role === role))) v.hlavni = '';
  }
  render();
}
/* Smí být osoba hlavní? Server rozhodl `hlavni` ('' = smí); u „možná už je“ podle volby. */
/* #908: osoba mimo organizaci dealu (jiná / žádná) jen po výslovné volbě u řádku. */
function koPdCiziZvolena(o) { return !!o && (!o.cizi || !!(KO_PD.volby.cizi && KO_PD.volby.cizi[o.role])); }
function koPdHlavniSmi(o) {
  if (!o || !koPdCiziZvolena(o)) return false;
  if (o.stav !== 'mozna') return o.hlavni === '';
  const d = KO_PD.data || {};
  if (d.ridici && d.ridici.vyhrany) return false;
  if (KO_PD.volby.mozna[o.role] === 'nova') return !!o.tel;
  return !!(o.kandidat && o.kandidat.maEmail && o.kandidat.maTel && !(d.ridici && o.kandidat.id === d.ridici.hlavniDnes));
}
function koPdPrepsatSmi(o) {
  if (!koPdCiziZvolena(o)) return false;
  const st = o && o.pole ? o.pole.stav : '';
  return st === 'jine' || (o && o.stav === 'mozna' && st === 'shoda-kandidat' && KO_PD.volby.mozna[o.role] === 'nova');
}
/* Co se zapíše (věty do potvrzení a pro stav tlačítka). */
function koPdPlan(d) {
  const v = KO_PD.volby, co = [];
  (d.osoby || []).forEach(o => {
    const nova = o.stav === 'zalozi' || (o.stav === 'mozna' && v.mozna[o.role] === 'nova');
    if (nova) co.push('· založit osobu ' + o.jmeno + ' (' + o.nazev.toLowerCase() + ') pod organizací dealu');
    if (!koPdCiziZvolena(o)) return;
    if (o.cizi) co.push('· použít osobu ' + (o.text || o.jmeno) + ' (' + (o.stav === 'jina-org' ? 'je u jiné organizace' : 'je bez organizace') + ')');
    if (o.ucastnik === 'pridat' && !['bez', 'vice', 'vice-jmeno', 'chyba'].includes(o.stav)) co.push('· přidat ' + (o.stav === 'mozna' && v.mozna[o.role] === 'existujici' ? o.kandidat.text : o.jmeno) + ' jako účastníka dealu');
    if (o.pole && (o.pole.stav === 'doplni' || (v.prepsat[o.role] && koPdPrepsatSmi(o)))) co.push('· pole „' + o.pole.nazev + '“: ' + (o.pole.dnesText || '(prázdné)') + ' → ' + o.jmeno);
  });
  const hl = (d.osoby || []).find(o => o.role === v.hlavni);
  if (hl && koPdHlavniSmi(hl)) co.push('· hlavní kontaktní osoba dealu: ' + ((d.ridici && d.ridici.hlavniText) || '(žádná)') + ' → ' + hl.jmeno
    + (d.ridici && d.ridici.hlavniDnes ? ' (původní zůstane účastníkem dealu)' : ''));
  return co;
}
function koPdTelo(d, akce) {
  const v = KO_PD.volby;
  const telo = { soubor: ONLINE_STAV.soubor, zakaznik: d.zakaznik.id, akce, varianta: (d.ridici && d.ridici.varianta) || '' };
  if (akce === 'zapis') {
    telo.otisk = d.otisk;
    const hl = (d.osoby || []).find(o => o.role === v.hlavni);
    telo.volby = { hlavni: hl && koPdHlavniSmi(hl) ? v.hlavni : '',
      prepsat: (d.osoby || []).filter(o => v.prepsat[o.role] && koPdPrepsatSmi(o)).map(o => o.role), mozna: Object.assign({}, v.mozna),
      cizi: (d.osoby || []).filter(o => o.cizi && v.cizi && v.cizi[o.role]).map(o => o.role) };
  }
  return telo;
}
async function koPdZapis() {
  const d = KO_PD.data;
  if (!d || !d.zakaznik || KO_PD.nacita || d.zastaveno || !d.zapisPovolen) return;
  if (typeof nahledStop === 'function' && nahledStop('zápis kontaktů do Pipedrive')) return;
  const co = koPdPlan(d);
  if (!co.length) return;
  if (!await potvrd('Zapsat kontakty zákazníka do Pipedrive (deal ' + d.deal.id + ')?\n\n' + co.join('\n')
    + '\n\nExistující osoby se nemění ani nemažou.', { nadpis: 'Kontakty do Pipedrive', ano: 'Zapsat', ne: 'Zpět' })) return;
  const telo = koPdTelo(d, 'zapis');
  KO_PD.nacita = true; render();
  let t = '', chyba = '', znovu = false;
  try {
    const o = await onlineApi('/api/pd/zakaznik', telo);
    t = (o.zalozeno && o.zalozeno.length ? 'Zapsáno do Pipedrive: ' + o.zalozeno.join(', ') + '.' : 'Nebylo co zapisovat.')
      + ((o.varovani || []).length ? ' ' + o.varovani.join(' ') : '');
  } catch (e) { chyba = (e && e.message) || String(e); znovu = !!(e && e.data && ['zmeneno', 'volby'].includes(e.data.kod)); }
  KO_PD.nacita = false; KO_PD.data = null;
  try { if (typeof onlineOtevri === 'function') await onlineOtevri(ONLINE_STAV.soubor); } catch (e) { /* zůstane, jak je */ }
  koPdReset();
  KO_PD.info = t; KO_PD.chyba = chyba; KO_PD.nabidka = true;
  render();
  if (chyba && znovu) await koPdNahled(false);
  else if (chyba) await hlaska('Zápis kontaktů do Pipedrive se nepovedl: ' + chyba + '\n\nZkusit to můžete znovu.');
}
function koPdStavText() {
  const r = ZAK && ZAK.pdZakaznici && ZAK.pdZakaznici[koPdZid()];
  if (!r || r.rezim !== 'ridici' || String(r.deal) !== String(ZAK.pdDealId || '')) return '';
  const kdy = r.kdy ? ' ' + String(r.kdy).slice(0, 10).split('-').reverse().map(x => String(+x)).join('. ') : '';
  return r.stav === 'zapsano' ? 'zapsáno' + kdy : r.stav === 'castecne' ? 'zčásti (zkuste znovu)' + kdy : 'NEPOVEDLO SE' + (r.duvod ? ' — ' + r.duvod : '');
}
function koPdTabulka(d) {
  const v = KO_PD.volby;
  const tr = (d.osoby || []).map(o => {
    const r = escJs(o.role);
    const kdoHtml = `<b>${esc(o.jmeno || '—')}</b><div class="note">${esc([o.email || 'bez e-mailu', o.tel].filter(Boolean).join(' · '))}${o.text && o.stav !== 'zalozi' ? ' → ' + esc(o.text) : ''}</div>`;
    const co = [];
    if (o.stav === 'mozna' && o.kandidat) co.push(`<div class="note">U organizace dealu je ${esc(o.kandidat.text)}.</div>
      <label class="note"><input type="radio" name="koPdMozna_${esc(o.role)}" data-kopd-mozna="${esc(o.role)}" value="existujici" ${v.mozna[o.role] !== 'nova' ? 'checked' : ''}
        onchange="koPdVolba('mozna', '${r}', 'existujici')"> použít existující osobu (beze změny)</label><br>
      <label class="note"><input type="radio" name="koPdMozna_${esc(o.role)}" data-kopd-mozna="${esc(o.role)}" value="nova" ${v.mozna[o.role] === 'nova' ? 'checked' : ''}
        onchange="koPdVolba('mozna', '${r}', 'nova')"> založit novou osobu s e-mailem z krycího listu</label>`);
    else if (o.duvod) co.push(`<div class="note">${esc(o.duvod)}</div>`);
    /* #908: osoba mimo organizaci dealu — nic se s ní nestane, dokud ji obchodník tady nezvolí. */
    if (o.cizi) co.push(`<label class="note"><input type="checkbox" data-kopd-cizi="${esc(o.role)}" ${v.cizi && v.cizi[o.role] ? 'checked' : ''}
      onchange="koPdVolba('cizi', '${r}', this.checked)"> přesto použít tuto osobu pro deal (${o.stav === 'jina-org' ? 'je u jiné organizace' : 'je bez organizace'})</label>`);
    if (!koPdCiziZvolena(o)) { /* bez volby se nic dalšího nenabízí */ }
    else if (o.ucastnik === 'pridat' && !['bez', 'vice', 'vice-jmeno', 'chyba'].includes(o.stav)) co.push('<div class="note">přidá se jako účastník dealu</div>');
    else if (o.ucastnik === 'uz') co.push('<div class="note">už je účastníkem dealu</div>');
    else if (o.ucastnik === 'hlavni') co.push('<div class="note">je hlavní kontaktní osobou dealu</div>');
    if (o.pole && o.pole.stav === 'doplni' && koPdCiziZvolena(o)) co.push(`<div class="note">doplní se do prázdného pole „${esc(o.pole.nazev)}“</div>`);
    if (koPdPrepsatSmi(o)) co.push(`<label class="note"><input type="checkbox" data-kopd-prepsat="${esc(o.role)}" ${v.prepsat[o.role] ? 'checked' : ''}
      onchange="koPdVolba('prepsat', '${r}', this.checked)"> přepsat pole „${esc(o.pole.nazev)}“ (v dealu je ${esc(o.pole.dnesText || '—')})</label>`);
    if (koPdHlavniSmi(o)) co.push(`<label class="note"><input type="checkbox" data-kopd-hlavni="${esc(o.role)}" ${v.hlavni === o.role ? 'checked' : ''}
      onchange="koPdVolba('hlavni', '${r}', this.checked)"> nastavit jako hlavní kontaktní osobu dealu${d.ridici && d.ridici.hlavniText ? ' (dnes ' + esc(d.ridici.hlavniText) + ')' : ''}</label>`);
    return `<tr data-kopd-stav="${esc(o.stav)}" data-kopd-role="${esc(o.role)}"><td class="note">${esc(o.nazev)}</td><td>${kdoHtml}</td>
      <td><span class="pill ${KO_PD_TRIDA[o.stav] || 'mut'}">${esc(KO_PD_STAV[o.stav] || o.stav)}</span></td><td>${co.join('')}</td></tr>`;
  }).join('');
  return `<div style="overflow-x:auto"><table id="koPdTabulka" class="ceniktbl" style="font-size:11px"><thead><tr><th>Role v krycím listu</th><th>Osoba</th>
    <th>V Pipedrive</th><th>Co se stane</th></tr></thead><tbody>${tr}</tbody></table></div>`;
}
/* Obsah karty. `poOdeslani` = blok v kartě odeslání (jen když je co nabídnout). */
function koPdHtml(poOdeslani) {
  if (typeof ZAK === 'undefined' || !ZAK || !ZAK.pdDealId) return '';
  if (KO_PD.klic !== koPdKlic()) koPdReset();
  const d = KO_PD.data;
  if (poOdeslani && !(d && KO_PD.nabidka) && !KO_PD.info && !KO_PD.chyba) return '';
  const stav = koPdStavText();
  const hlava = `<div class="note" id="koPdStav"><b>Kontakty do Pipedrive</b> (osoby krycího listu s e-mailem pod organizací dealu, účastníci dealu): ${esc(stav || 'nezapsáno')}</div>`;
  if (!odeslPdMuze()) return hlava;
  const info = KO_PD.info ? `<div class="note" id="koPdInfo"><b>${esc(KO_PD.info)}</b></div>` : '';
  const chybaHtml = KO_PD.chyba ? `<div class="note" id="koPdChyba" style="color:var(--red, #c0392b)">${esc(KO_PD.chyba)}</div>` : '';
  const btnNahled = `<button class="mini" id="koPdNahled" onclick="koPdNahledUI()" ${KO_PD.nacita ? 'disabled' : ''}>${KO_PD.nacita ? '⏳ Pracuji…'
    : d ? 'Načíst znovu' : 'Zkontrolovat kontakty v Pipedrive'}</button>`;
  if (!d) return `${hlava}${info}${chybaHtml}<div class="btns" style="margin:4px 0">${btnNahled}</div>`;
  const co = koPdPlan(d);
  const nelze = d.zastaveno ? 'Nic se nezapíše: ' + d.zastaveno : !d.zapisPovolen ? 'Zápis do Pipedrive je na serveru vypnutý (PIPEDRIVE_ZAPIS) — nic se nezapíše.'
    : !co.length ? ((d.osoby || []).some(o => o.cizi) ? 'Samo se nic nezapíše — osobu mimo organizaci dealu použijete jen zaškrtnutím u jejího řádku.'
      : 'Kontakty v Pipedrive odpovídají krycímu listu — není co zapsat.') : '';
  const poznHtml = d.ridici && d.ridici.poznamka ? `<div class="note" id="koPdPozn">${esc(d.ridici.poznamka)}</div>` : '';
  return `${hlava}${info}${chybaHtml}<div class="note">Deal ${esc(d.deal.id)} „${esc(d.deal.nazev)}“${d.organizace && d.organizace.nazev ? ' · organizace ' + esc(d.organizace.nazev) : ''}.
    Existující osoby se nemění ani nemažou.</div>${poznHtml}${nelze ? `<div class="note" id="koPdNelze"><b>${esc(nelze)}</b></div>` : ''}${d.zastaveno ? '' : koPdTabulka(d)}
    <div class="btns" style="margin:6px 0"><button class="primary" id="koPdZapsat" onclick="koPdZapis()" ${nelze || KO_PD.nacita ? 'disabled' : ''}>Potvrdit a zapsat do Pipedrive</button> ${btnNahled}</div>`;
}
/* Karta v krycím listu (OCK i PROJ). */
function koPdKarta() {
  if (typeof ZAK === 'undefined' || !ZAK || !ZAK.pdDealId || !odeslPdMuze()) return '';
  return `<div class="noprint" style="margin-top:14px" id="koPdKarta">${card('Kontakty do Pipedrive', koPdHtml(false))}</div>`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { odeslPdStareText, odeslPdOp30Html, ODESL_PD, ODESL_PD_TYPY, odeslPdSoubor, odeslPdBlob, odeslPdPoZamku, odeslPdKarta, odeslPdOdeslana, odeslPdNahled, odeslPdNahledUI, odeslPdRidiciVolba, odeslPdNeRidici, odeslPdZapis, odeslPdPrilozUI, odeslPdBase64, odeslPdJinyZakaznik, pdMenaPotvrzeniHtml, pdMenaBlokuje, pdMenaTelo, odeslPdMena,
    ODESL_PD_OVER, ODESL_PD_OVER_POKUSU, odeslPdOverPlanuj, odeslPdOver, odeslPdOverUI, odeslPdFaze, odeslPdNezapisovano, odeslPdNezapisovatUI,
    ZAK_PD, zakPdId, zakPdNahled, zakPdZapis, zakPdHtml, zakPdTabulka, zakPdStavText,
    KO_PD, koPdZid, koPdNahled, koPdNahledUI, koPdVolba, koPdHlavniSmi, koPdCiziZvolena, koPdPlan, koPdTelo, koPdZapis, koPdHtml, koPdKarta, koPdTabulka };
}
