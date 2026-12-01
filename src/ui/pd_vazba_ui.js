/* ============================================================
 * UPOZORNĚNÍ NA VAZBU Z WEBHOOKU PIPEDRIVE (K40c #581, rozhodnutí J. V.
 * 11. 11. 2026; prototyp podklady/k40_w1_prototyp v4)
 *
 * Webhook „Vygenerovat nabídku“ umí navázat EXISTUJÍCÍ kalkulaci podle čísla
 * nabídky — při překlepu v čísle cizí. Proto při otevření zakázky žlutý pruh
 * nad hlavičkou (i u zamčené, prodané a jen-ke-čtení zakázky):
 *   · kdy a na který deal se kalkulace navázala, co se doplnilo, výsledek ARES
 *     a rozdíly ARES × organizace v Pipedrive,
 *   · „V pořádku“ (JEN administrátor a vedoucí obchodu — RA #723, J. V. 23. 11.
 *     2026, vedoucí od NAV-A #835, J. V. 30. 11. 2026; ostatní vidí „čeká na
 *     potvrzení správcem“), „Zrušit vazbu“ (autor zakázky a administrátor),
 *     ostatní „Vazba je chybná“ — rozhoduje SERVER (functions/pd_vazba.mjs),
 *   · „Opravit firmu v Pipedrive“ (autor a administrátor; jen při shodě IČO
 *     organizace a hlavičky, jinak zhasnuté s důvodem) — dialog „v Pipedrive je
 *     × podle ARES bude“, zápis až po potvrzení (functions/pd_organizace.mjs).
 *   · „Navázat na deal…“ v hlavičce zakázky (NAV-A #835 krok A; administrátor
 *     a vedoucí obchodu, zakázka bez živé vazby): číslo dealu → náhled ze
 *     serveru (jen čtení) → volba „navázat a přepsat CN“ (výchozí) / „bez
 *     přepisu CN“ → potvrzení s otiskem (functions/pd_vazba.mjs).
 *   · „Přepojit na jiný deal…“ (NAV-B #835 krok B; tytéž role, zakázka s dealem):
 *     náhled dnes / nově i se starým dealem (náš odkaz se z něj smaže) →
 *     potvrzení s echem starého dealu. Prodanou (i po tisku SoD) přepojí
 *     administrátor i vedoucí obchodu (J. V. 1. 12. 2026; rozhoduje server).
 *   · NAV-C #835 krok C: drží-li deal PRÁZDNÁ kalkulace založená webhookem, náhled
 *     ji ukáže a navázání / přepojení ji v témže kroku odpojí; dotaz „označit
 *     k odstranění“ (výchozí Ano jen u kalkulace, kterou od založení nikdo
 *     neuložil). Označená kalkulace má pruh a štítek v Přehledu; označení ruší
 *     administrátor („Zrušit označení“), smaže ji administrátor v Přehledu.
 * Všechny texty přes esc / escJs, dialog je čistý text (dlgEsc).
 * ============================================================ */
const PD_VAZBA_WEBHOOK_AUTOR = 'pipedrive-webhook';
const PD_VAZBA_POLE_TEXT = { nazevAkce: 'název akce', adresa: 'adresa stavby', objednatel: 'zákazník',
  adresaObjednatele: 'sídlo zákazníka', ico: 'IČO', dic: 'DIČ', kontakt: 'kontakt', terminPredani: 'termín předání (krycí list)' };
const PD_VAZBA_ORG_TEXT = { nazev: 'název organizace', adresa: 'adresa organizace', dic: 'DIČ organizace' };
const PD_VAZBA_ARES_TEXT = {
  neplatne: 'IČO organizace dealu neprojde kontrolní číslicí — firma je převzatá z dealu, zkontrolujte ji.',
  nenalezeno: 'IČO organizace dealu rejstřík ARES nezná — firma je převzatá z dealu, zkontrolujte ji.',
  vypadek: 'ARES neodpověděl — firma je převzatá z dealu, ověřte ji tlačítkem „Najít firmu v ARES“.',
};

/* Živá vazba z webhooku (deal zakázky je pořád týž), nebo null. */
function pdVazbaZivaUI(zak) {
  const v = zak && zak.pdVazbaWebhook;
  if (!v || typeof v !== 'object' || v.stav === 'zruseno') return null;
  const deal = (typeof ctrlPdDealIdNorm === 'function') ? ctrlPdDealIdNorm(zak.pdDealId) : String(zak.pdDealId || '');
  return deal && String(v.deal) === deal ? v : null;
}
function pdVazbaJa() { return (typeof ONLINE_STAV !== 'undefined' && ONLINE_STAV && ONLINE_STAV.ja) || null; }
/* Stejné pravidlo jako server (lib/pd_vazba.mjs pdVazbaSmiMenit): administrátor,
 * nebo autor zakázky — ne u zakázky založené webhookem. Rozhoduje server. */
function pdVazbaSmiMenitUI(zak) {
  const ja = pdVazbaJa();
  if (!ja) return false;
  if (ja.role === 'Administrátor') return true;
  const autor = String((zak && zak.autor) || '').trim().toLowerCase();
  return !!autor && autor !== PD_VAZBA_WEBHOOK_AUTOR && autor === String(ja.email || '').trim().toLowerCase();
}
/* RA #723 + NAV-A #835: „V pořádku“ jen administrátor a vedoucí obchodu
 * (server jinak 403 — lib/pd_vazba.mjs pdVazbaSmiPotvrdit). */
const PD_VAZBA_ROLE_SPRAVCE_UI = ['Administrátor', 'Vedoucí'];
function pdVazbaSmiPotvrditUI() {
  const ja = pdVazbaJa();
  return !!ja && PD_VAZBA_ROLE_SPRAVCE_UI.includes(ja.role);
}
/* NAV-A #835: ruční navázání — tytéž role (server pdVazbaSmiNavazat). */
function pdNavazatSmiUI() { return pdVazbaSmiPotvrditUI(); }
const pdVazbaPoleText = (k) => (k || []).map(x => PD_VAZBA_POLE_TEXT[x] || x).join(', ');
const pdVazbaOrgText = (k) => (k || []).map(x => PD_VAZBA_ORG_TEXT[x] || x).join(', ');
function pdVazbaDen(kdy) {
  return (typeof ctrlDenPraha === 'function' && kdy) ? ctrlDenPraha(kdy) : String(kdy || '').slice(0, 10);
}
/* Důvod, proč „Opravit firmu v Pipedrive“ nejde ('' = jde). Server rozhoduje
 * znovu (shoda IČO organizace a ULOŽENÉ hlavičky, B209). */
function pdVazbaOpravaDuvod(zak, v) {
  if (!v) return 'zakázka nemá živou vazbu na deal';
  if (v.ares !== 'ok') return 'ARES při posledním ověření neodpověděl';
  if (!v.icoShoda) return 'IČO organizace dealu se liší od IČO v hlavičce zakázky (nebo některé chybí) — firma se v Pipedrive neopravuje';
  return '';
}
function pdVazbaOpravaTlacitko(zak, v) {
  if (!v || !pdVazbaSmiMenitUI(zak) || !(v.aresRozdily || []).length) return '';
  const duvod = pdVazbaOpravaDuvod(zak, v);
  return `<button type="button" class="mini cteni-ok noprint" data-pd-vazba="organizace" onclick="pdOrganizaceOpravUI()"${duvod ? ' disabled' : ''}
    title="${esc(duvod || 'zapsat do organizace v Pipedrive název, adresu a DIČ podle ARES — jen po potvrzení')}">Opravit firmu v Pipedrive</button>`;
}

/* NAV-C: pruh „k odstranění“ (odpojená prázdná kalkulace). Zrušit označení jen administrátor. */
function pdOdstraneniPruh(zak) {
  const k = zak && zak.kOdstraneni;
  if (!k || typeof k !== 'object') return '';
  const ja = pdVazbaJa();
  const tl = ja && ja.role === 'Administrátor'
    ? `<button type="button" class="mini cteni-ok" data-pd-vazba="odstraneni-zrusit" onclick="pdOdstraneniZrusUI()"
        title="kalkulace se smazat nemá — označení „k odstranění“ se zruší">Zrušit označení</button>` : '';
  return `<div class="pd-odstraneni-upoz noprint" role="status" style="background:#fde8e8;border:1px solid #d99;border-radius:6px;padding:8px 10px;margin:0 0 8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center">
    <span style="flex:1 1 420px">Kalkulace je <b>označená k odstranění</b> — ${esc(pdVazbaDen(k.kdy))} ji odpojil od dealu <b>${esc(k.deal)}</b>
    (${esc(k.duvod || 'prázdná kalkulace')}). Smaže ji administrátor v Přehledu cenových nabídek.</span>${tl}</div>`;
}
async function pdOdstraneniZrusUI() {
  if (!ZAK || !ZAK.kOdstraneni || !await pdVazbaPripraveno()) return;
  const soubor = ONLINE_STAV.soubor;
  try {
    await onlineApi('/api/pd/vazba', { soubor, akce: 'odstraneni-zrusit' });
    if (typeof historieOznacUlozeno === 'function') historieOznacUlozeno();
    await onlineOtevri(soubor);
    onlineZprava('Označení „k odstranění“ zrušeno.');
    render();
  } catch (e) { await hlaska('Nepovedlo se: ' + e.message); }
}

/* Žlutý pruh nad hlavičkou. Prázdno = nic k ukázání. */
function pdVazbaUpozorneni(zak) {
  const ko = pdOdstraneniPruh(zak);
  const v = pdVazbaZivaUI(zak);
  if (!v) return ko;
  const smi = pdVazbaSmiMenitUI(zak);
  const ceka = v.stav === 'ceka';
  const rozdily = v.ares === 'ok' ? (v.aresRozdily || []) : [];
  const aresProblem = !!PD_VAZBA_ARES_TEXT[v.ares];
  const nahlaseno = v.nahlaseno && smi;
  if (!ceka && !rozdily.length && !aresProblem && !nahlaseno && !v.zanikla) return ko;
  const casti = [];
  if (ceka) casti.push('Kalkulace byla <b>' + esc(pdVazbaDen(v.kdy)) + '</b> automaticky navázána na deal <b>' + esc(v.deal)
    + '</b> v Pipedrive podle čísla nabídky <b>' + esc(v.cislo) + '</b>.'
    + ((v.doplneno || []).length ? ' Doplněno: <b>' + esc(pdVazbaPoleText(v.doplneno)) + '</b>.' : ' Údaje zakázky se nezměnily.'));
  else casti.push('Deal <b>' + esc(v.deal) + '</b> v Pipedrive:');
  if (v.ares === 'ok') casti.push('Firma ověřena v ARES.');
  else if (aresProblem) casti.push('<b>' + esc(PD_VAZBA_ARES_TEXT[v.ares]) + '</b>');
  if (v.zanikla) casti.push('<b>Subjekt je v ARES zaniklý</b> — zkontrolujte zákazníka.');
  if (rozdily.length) casti.push('V Pipedrive se od ARES liší: <b>' + esc(pdVazbaOrgText(rozdily)) + '</b>.');
  if (v.nahlaseno) casti.push(smi ? '<b>Vazbu nahlásil jako chybnou ' + esc(v.nahlaseno.kdo) + ' (' + esc(pdVazbaDen(v.nahlaseno.kdy)) + ').</b>'
    : 'Vazba je nahlášená autorovi zakázky a administrátorovi jako chybná.');
  let tl = '';
  if (ceka) {
    tl += pdVazbaSmiPotvrditUI()
      ? `<button type="button" class="mini cteni-ok primary" data-pd-vazba="potvrdit" onclick="pdVazbaAkceUI('potvrdit')">V pořádku</button>`
      : `<span class="pill" data-pd-vazba="ceka-spravce" title="vazbu na deal potvrzuje administrátor nebo vedoucí obchodu">čeká na potvrzení správcem</span>`;
    tl += smi
      ? `<button type="button" class="mini cteni-ok" data-pd-vazba="zrusit" onclick="pdVazbaAkceUI('zrusit')"
          title="kalkulace nepatří k tomuto dealu (překlep v čísle nabídky) — deal se odmítne a náš odkaz v něm se smaže">Zrušit vazbu</button>`
      : `<button type="button" class="mini cteni-ok" data-pd-vazba="chybna" onclick="pdVazbaAkceUI('chybna')"${v.nahlaseno ? ' disabled' : ''}
          title="upozorní autora zakázky a administrátora">Vazba je chybná</button>`;
  } else if (!smi && !v.nahlaseno) {
    tl += `<button type="button" class="mini cteni-ok" data-pd-vazba="chybna" onclick="pdVazbaAkceUI('chybna')">Vazba je chybná</button>`;
  } else if (smi && v.nahlaseno) {
    tl += `<button type="button" class="mini cteni-ok" data-pd-vazba="zrusit" onclick="pdVazbaAkceUI('zrusit')">Zrušit vazbu</button>`;
  }
  if (aresProblem && typeof aresHledej === 'function')
    tl += `<button type="button" class="mini noprint" onclick="aresHledej('${v.strana === 'proj' ? 'proj' : 'ock'}')">🔎 Najít firmu v ARES</button>`;
  tl += pdVazbaOpravaTlacitko(zak, v);
  return ko + `<div class="pd-vazba-upoz noprint" role="status" style="background:#fff7d6;border:1px solid #e0c46c;border-radius:6px;padding:8px 10px;margin:0 0 8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center">
    <span style="flex:1 1 420px">${casti.join(' ')}</span>${tl}</div>`;
}

/* Před akcí na serveru nesmí být neuložené změny — po akci se zakázka
 * načte znovu (server změnil razítko). */
async function pdVazbaPripraveno() {
  if (typeof ONLINE_STAV === 'undefined' || !ONLINE_STAV.ja || !ONLINE_STAV.soubor) {
    await hlaska('Akce nad vazbou na Pipedrive jde jen u zakázky otevřené z online databáze.');
    return false;
  }
  if (typeof historieNeulozeno === 'function' && historieNeulozeno() && !(typeof zamekCteniJe === 'function' && zamekCteniJe())) {
    await hlaska('Zakázka má neuložené změny. Nejdřív je uložte, pak rozhodněte o vazbě na Pipedrive.');
    return false;
  }
  return true;
}
async function pdVazbaAkceUI(akce) {
  const v = pdVazbaZivaUI(ZAK);
  if (!v || !await pdVazbaPripraveno()) return;
  if (akce === 'zrusit' && !await potvrd('Zrušit vazbu na deal ' + v.deal + '?\n\n'
      + 'Kalkulace se od dealu odpojí, deal bude u této kalkulace odmítnutý (webhook ji znovu nenaváže) '
      + 'a náš odkaz v dealu se smaže. Údaje, které webhook doplnil (' + (pdVazbaPoleText(v.doplneno) || 'žádné')
      + '), zůstanou — opravte je případně ručně.', { nadpis: 'Zrušit vazbu na Pipedrive', ano: 'Zrušit vazbu', ne: 'Ponechat' })) return;
  const soubor = ONLINE_STAV.soubor;
  try {
    const o = await onlineApi('/api/pd/vazba', { soubor, akce, razitko: ONLINE_STAV.razitko || '' });
    if (typeof historieOznacUlozeno === 'function') historieOznacUlozeno();
    await onlineOtevri(soubor);
    const zprava = { potvrdit: 'Vazba na deal potvrzena.', chybna: 'Vazba nahlášena autorovi zakázky a administrátorovi.',
      zrusit: 'Vazba na deal zrušena.' }[akce];
    onlineZprava(zprava + ((o.varovani || []).length ? ' ' + o.varovani.join(' ') : ''), (o.varovani || []).length ? 'varovani' : undefined);
    if ((o.varovani || []).length) await hlaska(o.varovani.join('\n'));
    render();
  } catch (e) {
    await hlaska('Nepovedlo se: ' + e.message);
  }
}
/* Dvou krokový dialog: náhled ze serveru → potvrzení → zápis. */
async function pdOrganizaceOpravUI() {
  const v = pdVazbaZivaUI(ZAK);
  if (!v || !await pdVazbaPripraveno()) return;
  const soubor = ONLINE_STAV.soubor;
  let n;
  try { n = await onlineApi('/api/pd/organizace', { soubor, akce: 'nahled' }); }
  catch (e) { await hlaska('Opravu firmy nejde připravit: ' + e.message); return; }
  if (!(n.rozdily || []).length) {
    await hlaska('Organizace v Pipedrive se s ARES shoduje — není co zapsat.' + (n.dicVeta ? '\n\n' + n.dicVeta : ''));
    return;
  }
  const radky = n.rozdily.map(r => '· ' + r.label + ': „' + (r.ted || '— prázdné —') + '“ → „' + r.nove + '“').join('\n');
  const ano = await potvrd('Zapsat do organizace v Pipedrive tyto změny podle ARES?\n\n' + radky
    + (n.dicVeta ? '\n\n' + n.dicVeta : '') + '\n\nZapíšou se jen tato pole, nic dalšího. Záznam půjde do protokolu zakázky.',
  { nadpis: 'Opravit firmu v Pipedrive', ano: 'Zapsat do Pipedrive', ne: 'Nezapisovat' });
  if (!ano) return;
  try {
    const z = await onlineApi('/api/pd/organizace', { soubor, akce: 'zapis', organizace: n.organizace, pole: n.rozdily.map(r => r.klic) });
    await onlineOtevri(soubor);
    onlineZprava(z.zapsano.length ? 'Organizace v Pipedrive opravena: ' + pdVazbaOrgText(z.zapsano) + '.' : 'Nebylo co zapsat.');
    render();
  } catch (e) { await hlaska('Zápis do Pipedrive se nepovedl: ' + e.message); }
}
/* ---------- NAV-A #835: RUČNÍ NAVÁZÁNÍ NA DEAL (a NAV-B: PŘEPOJENÍ) ----------
 * Tlačítko v hlavičce zakázky: jen online zakázka, jen správce. Zakázka bez
 * dealu „Navázat na deal…“, s dealem (živá vazba nebo číslo dealu)
 * „Přepojit na jiný deal…“. Rozhoduje server. */
function pdNavazatMaDeal(zak) {
  return !!pdVazbaZivaUI(zak) || !!((typeof ctrlPdDealIdNorm === 'function') ? ctrlPdDealIdNorm(zak && zak.pdDealId) : String((zak && zak.pdDealId) || '').trim());
}
function pdNavazatTlacitko(zak) {
  if (!zak || !pdNavazatSmiUI()) return '';
  if (typeof ONLINE_STAV === 'undefined' || !ONLINE_STAV.soubor) return '';
  if (pdNavazatMaDeal(zak))
    return `<button type="button" class="mini cteni-ok noprint" data-pd-vazba="prepojit" onclick="pdNavazatUI()"
    title="přepojit zakázku na jiný deal v Pipedrive — nejdřív náhled; ze starého dealu se smaže náš odkaz na kalkulaci, do nového se zapíše">Přepojit na jiný deal…</button>`;
  return `<button type="button" class="mini cteni-ok noprint" data-pd-vazba="navazat" onclick="pdNavazatUI()"
    title="navázat zakázku na deal v Pipedrive — nejdřív náhled, do dealu jen odkaz na kalkulaci (a číslo nabídky, zvolíte-li)">Navázat na deal…</button>`;
}
const PD_PREPOJIT_STARY_TEXT = { nas: 'míří sem → smaže se', cizi: 'míří na jinou kalkulaci → ponechá se', prazdne: 'prázdný → nic se nemění',
  nenalezen: 'deal v Pipedrive není → nic se nemaže', nezjisteno: 'nepodařilo se přečíst → ověří se při přepojení (náš odkaz se smaže)' };
/* Text náhledu (čistý text do dialogu — dlgEsc). */
function pdNavazatText(n) {
  const r = [];
  if (n.typ === 'prepojeni' && n.stary) {
    r.push('PŘEPOJENÍ: zakázka je dnes navázaná na deal ' + n.stary.id + (n.stary.stav ? ' (' + n.stary.stav + ')' : '') + ' → nově deal ' + n.deal.id);
    r.push('Starý deal ' + n.stary.id + ' — odkaz na kalkulaci: ' + (PD_PREPOJIT_STARY_TEXT[n.stary.odkaz] || n.stary.odkaz)
      + '; nic jiného se v něm nemění a u kalkulace bude odmítnutý.');
    r.push('');
  }
  r.push((n.typ === 'prepojeni' ? 'Nový deal ' : 'Deal ') + n.deal.id + ': ' + (n.deal.nazev || '—') + (n.deal.organizace ? ' (' + n.deal.organizace + ')' : '')
    + (n.deal.stav === 'won' ? ' — VYHRANÝ' : ''));
  r.push('');
  r.push('Odkaz na kalkulaci: dnes ' + (n.odkaz.dnes === 'nas' ? 'už míří sem' : (n.odkaz.dnes === 'odpojovana' ? 'míří na odpojovanou kalkulaci' : 'prázdný'))
    + ' → nově odkaz na tuto zakázku');
  if (n.cn.sedi) r.push('Číslo nabídky (CN): ' + n.cn.dnes + ' — sedí se zakázkou, nemění se');
  else r.push('Číslo nabídky (CN): dnes ' + (n.cn.dnes || '— prázdné —') + ' → nově ' + (n.cn.nove || n.cn.cisloZakazky)
    + ' (číslo řídící varianty; přepis jen zvolíte-li)');
  r.push('');
  if (n.odpojit) {
    r.push('Deal dnes drží prázdná kalkulace ' + (n.odpojit.cislo || n.odpojit.soubor) + ' (založil ji webhook, ' + n.odpojit.variant + ' varianta) → '
      + 'odpojí se od dealu (deal u ní bude odmítnutý); nic se nesmaže.');
    r.push(n.odpojit.nedotcena ? 'Od založení ji nikdo neuložil.' : 'POZOR: naposledy ji uložil ' + (n.odpojit.upravil || '?')
      + (n.odpojit.upravilKdy ? ' (' + n.odpojit.upravilKdy.slice(0, 10) + ')' : '') + ' — zkontrolujte, že v ní nikdo nepracuje.');
    r.push('');
  }
  r.push('Hlavička zakázky se z dealu nedoplňuje. Vazba bude rovnou potvrzená a zapíše se do protokolu zakázky.');
  if (n.odmitnuty) r.push('\nPOZOR: deal byl u této kalkulace odmítnutý (vazbu někdo zrušil).');
  if ((n.varovani || []).length) r.push('\n' + n.varovani.join('\n'));
  return r.join('\n');
}
async function pdNavazatUI() {
  if (!pdNavazatSmiUI() || !await pdVazbaPripraveno()) return;
  const soubor = ONLINE_STAV.soubor;
  const prepojit = pdNavazatMaDeal(ZAK);
  const vychozi = prepojit ? '' : ((typeof ctrlPdDealIdNorm === 'function' ? ctrlPdDealIdNorm(ZAK.pdDealId) : '') || '');
  const zadano = await dotaz(prepojit ? 'Číslo NOVÉHO dealu v Pipedrive, na který se má zakázka přepojit (jen číslice, je v adrese dealu …/deal/ČÍSLO):'
    : 'Číslo dealu v Pipedrive (jen číslice, je v adrese dealu …/deal/ČÍSLO):', vychozi);
  if (zadano == null) return;
  const deal = String(zadano).trim();
  if (!/^[1-9][0-9]{0,9}$/.test(deal)) { await hlaska('Číslo dealu musí být kladné celé číslo (jen číslice).'); return; }
  let n;
  try { n = await onlineApi('/api/pd/vazba', { soubor, akce: 'navazat-nahled', deal }); }
  catch (e) { await hlaska('Navázání nejde připravit: ' + e.message); return; }
  if (!n.zapisPovolen) { await hlaska(pdNavazatText(n)); return; }
  const nabidnoutCn = !n.cn.sedi && !!n.cn.nove;
  const sloveso = n.typ === 'prepojeni' ? 'Přepojit' : 'Navázat';
  const moznosti = nabidnoutCn
    ? [{ kod: 'cn', popis: sloveso + ' a přepsat CN', primary: true }, { kod: 'bez', popis: sloveso + ' bez přepisu CN' }, { kod: '', popis: 'Zrušit' }]
    : [{ kod: 'bez', popis: sloveso, primary: true }, { kod: '', popis: 'Zrušit' }];
  const v = await volba(pdNavazatText(n), moznosti, { nadpis: n.typ === 'prepojeni' ? 'Přepojit zakázku z dealu ' + n.stary.id + ' na deal ' + n.deal.id
    : 'Navázat zakázku na deal ' + n.deal.id });
  if (!v) return;
  if (n.odmitnuty && !await potvrd('Deal ' + n.deal.id + ' byl u této kalkulace odmítnutý — někdo vazbu zrušil (třeba kvůli překlepu v čísle nabídky).\n\n'
    + 'Opravdu ho navázat znovu?', { nadpis: 'Odmítnutý deal', ano: 'Přesto navázat', ne: 'Nenavazovat', vychoziNe: true })) return;
  let kOdstraneni = false;
  if (n.odpojit) kOdstraneni = !!await potvrd('Kalkulace ' + (n.odpojit.cislo || n.odpojit.soubor) + ' se od dealu ' + n.deal.id + ' odpojí.\n\n'
    + 'Označit ji zároveň k odstranění? (Smaže ji jen administrátor v Přehledu cenových nabídek; označení jde zrušit.)'
    + (n.odpojit.nedotcena ? '' : '\n\nPOZOR: od založení ji uložil ' + (n.odpojit.upravil || '?') + '.'),
    { nadpis: 'Odpojení prázdné kalkulace', ano: 'Označit k odstranění', ne: 'Jen odpojit', vychoziNe: !n.odpojit.kOdstraneniVychozi });
  try {
    const o = await onlineApi('/api/pd/vazba', { soubor, akce: 'navazat', deal, otisk: n.otisk, prepisCn: v === 'cn', odmitnutyPresto: !!n.odmitnuty,
      ...(n.typ === 'prepojeni' && n.stary ? { prepojitZ: String(n.stary.id) } : {}),
      ...(n.odpojit ? { odpojit: n.odpojit.soubor, kOdstraneni } : {}) });
    if (typeof historieOznacUlozeno === 'function') historieOznacUlozeno();
    await onlineOtevri(soubor);
    const var_ = o.varovani || [];
    onlineZprava((o.stary ? 'Zakázka přepojená z dealu ' + o.stary.id + ' na deal ' : 'Zakázka navázaná na deal ') + o.deal
      + (o.zapsano && o.zapsano.cn ? ' (číslo nabídky v dealu přepsáno).' : '.')
      + (o.odpojeno ? ' Prázdná kalkulace odpojena' + (o.odpojeno.kOdstraneni ? ' a označena k odstranění.' : '.') : '')
      + (var_.length ? ' ' + var_.join(' ') : ''), var_.length ? 'varovani' : undefined);
    if (var_.length) await hlaska(var_.join('\n'));
    render();
  } catch (e) {
    await hlaska((n.typ === 'prepojeni' ? 'Přepojení' : 'Navázání') + ' se nepovedlo: ' + e.message);
  }
}

/* Štítek v Přehledu cenových nabídek: nahlášená vazba — jen autor a administrátor. */
function pdVazbaRejstrikStitek(z) {
  /* NAV-C: odpojená prázdná kalkulace označená k odstranění — vidí každý přihlášený. */
  const ko = z && z.kOdstraneni === true && pdVazbaJa()
    ? ' <span class="pill" data-k-odstraneni="1" style="background:#fde8e8;color:#8a1f1f" title="prázdná kalkulace odpojená od dealu — smaže ji administrátor">🗑 k odstranění</span>' : '';
  if (!z || z.pdNahlaseno !== true) return ko;
  const ja = pdVazbaJa();
  if (!ja) return ko;
  const jeAutor = String(z.autor || '').trim().toLowerCase() === String(ja.email || '').trim().toLowerCase();
  if (ja.role !== 'Administrátor' && !jeAutor) return ko;
  return ko + ' <span class="pill" style="background:#fff0c2;color:#7a5600" title="vazbu na deal z Pipedrive někdo nahlásil jako chybnou — otevřete zakázku a rozhodněte">⚠ vazba nahlášena</span>';
}

if (typeof module !== 'undefined') module.exports = { pdVazbaZivaUI, pdVazbaSmiMenitUI, pdVazbaSmiPotvrditUI, pdVazbaUpozorneni, pdVazbaOpravaDuvod, pdVazbaRejstrikStitek,
  pdNavazatSmiUI, pdNavazatTlacitko, pdNavazatText, pdNavazatMaDeal, pdOdstraneniPruh };
