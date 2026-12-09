/* ============================================================
 * RUČNÍ NAVÁZÁNÍ ZAKÁZKY NA DEAL (NAV-A, #835 krok A; rozhodnutí J. V.
 * 30. 11. 2026, návrh Fable podklady/navrhy/NAVRH_NAVAZANI_DEALU.md,
 * mez B284 v BEZPECNOST_MEZE.md)
 *
 * Čistá logika bez sítě pro functions/pd_vazba.mjs (akce „navazat-nahled“
 * a „navazat“). Pravidla:
 *   · smí administrátor a vedoucí obchodu (pdVazbaSmiNavazat, role z relace);
 *   · zakázka bez jiného dealu a bez živé vazby (přepojení = krok B);
 *   · deal otevřený; vyhraný jen administrátor; ztracený / smazaný ne;
 *   · deal neobsazený: rejstřík webhooku deal → jiná zakázka, nebo „Odkaz
 *     na kalkulaci“ v dealu míří jinam = odmítnutí;
 *   · CN dealu proti číslu zakázky TÍMŽ pravidlem jako prodej po PD3
 *     (pdProdejCnSedi, neexistující varianta .N = nesoulad); při nesouladu
 *     se nabídne přepis na číslo ŘÍDÍCÍ varianty, navázání projde i bez něj;
 *   · do dealu jen odkaz na kalkulaci (+ CN, je-li zaškrtnuto) jedním PATCH;
 *     hlavička zakázky se z dealu NEdoplňuje;
 *   · otisk náhledu (deal, update_time, oba možné PATCH, razítko zakázky,
 *     odmítnutý deal) musí sedět při potvrzení — jinak 409.
 * ============================================================ */
import { createHash } from 'node:crypto';
import { pdVazbaSmiNavazat, pdVazbaZiva, pdOdmitnuto } from './pd_vazba.mjs';
import { pdWebhookCisloVariantaChybi, PD_WEBHOOK_AUTOR } from './pd_webhook.mjs';
import { pdProdejCnSedi } from './pd_prodej.mjs';

/* Strop potvrzení navázání na jeden deal za hodinu (čerpají i neúspěšné; vzor B217). */
export const PD_NAVAZANI_STROP_DEAL = 10;
/* Časový rozpočet celého požadavku navázání (pod limitem funkce Netlify 10 s). */
export const PD_NAVAZANI_CELKEM_MS = 8000;
export const PD_NAVAZANI_DEAL_TVAR = /^[1-9][0-9]{0,9}$/;
/* Dovětek k obsazenému dealu (NAV-C: prázdnou kalkulaci z webhooku navázání odpojí samo). */
export const PD_NAVAZANI_KROK_B = ' Kalkulaci, která deal drží, odpojte („Zrušit vazbu“); prázdnou kalkulaci založenou webhookem by navázání odpojilo samo. Nic se nezměnilo.';

const odmitni = (status, chyba, kod = '') => ({ status, chyba, ...(kod ? { kod } : {}) });

/* Role a zakázka (bez sítě). null = jde dál, jinak { status, chyba, kod? }. */
export function pdNavazaniKontrolaZakazky(zak, deal, relace, normDeal) {
  if (!pdVazbaSmiNavazat(relace))
    return odmitni(403, 'Zakázku na deal v Pipedrive ručně navazuje jen administrátor nebo vedoucí obchodu.');
  if (!PD_NAVAZANI_DEAL_TVAR.test(String(deal || ''))) return odmitni(400, 'Číslo dealu musí být kladné celé číslo (jen číslice).');
  const n = typeof normDeal === 'function' ? normDeal : (x) => String(x == null ? '' : x).trim();
  const ma = n(zak && zak.pdDealId) || '';
  const ziva = pdVazbaZiva(zak, n);
  if (ziva && ziva.deal === String(deal) && ziva.stav === 'ceka')
    return odmitni(409, 'Zakázka už je na deal ' + deal + ' navázaná webhookem a vazba čeká na potvrzení — použijte „V pořádku“.', 'ceka');
  if (ziva && ziva.deal === String(deal)) return odmitni(409, 'Zakázka už je na deal ' + deal + ' navázaná.', 'uzNavazano');
  if (ziva || (ma && ma !== String(deal)))
    return odmitni(409, 'Zakázka už je navázaná na jiný deal (' + (ziva ? ziva.deal : ma) + ').' + PD_NAVAZANI_KROK_B, 'jinyDeal');
  return null;
}

/* Stav dealu z Pipedrive. null = jde dál. */
export function pdNavazaniKontrolaDealu(d, relace) {
  if (!d || typeof d !== 'object') return odmitni(404, 'Pipedrive takový deal nezná.');
  if (d.is_deleted === true || d.status === 'deleted') return odmitni(409, 'Deal je v Pipedrive smazaný — navázat na něj nejde.');
  if (d.status === 'lost') return odmitni(409, 'Deal je v Pipedrive ztracený — navázat jde jen otevřený deal.');
  if (d.status === 'won' && !(relace && relace.role === 'Administrátor'))
    return odmitni(403, 'Deal je v Pipedrive vyhraný — na vyhraný deal navazuje jen administrátor.');
  if (d.status !== 'open' && d.status !== 'won') return odmitni(409, 'Deal není v Pipedrive otevřený — navázat nejde.');
  return null;
}

/* Obsazený deal: rejstřík webhooku (deal → soubor) u jiné zakázky, která má
 * pořád týž deal, nebo „Odkaz na kalkulaci“ v dealu míří na jinou kalkulaci. */
export function pdNavazaniObsazeno({ deal, soubor, indexSoubor, indexPdDeal, odkazDealu, nasOdkaz }) {
  if (indexSoubor && indexSoubor !== soubor && String(indexPdDeal || '') === String(deal))
    return odmitni(409, 'Deal ' + deal + ' už má v aplikaci jinou kalkulaci.' + PD_NAVAZANI_KROK_B, 'obsazeno');
  const o = String(odkazDealu || '').trim();
  if (o && o !== nasOdkaz)
    return odmitni(409, 'Pole „Odkaz na kalkulaci“ v dealu ' + deal + ' míří na jinou kalkulaci.' + PD_NAVAZANI_KROK_B, 'obsazeno');
  return null;
}

/* #866 (MD5, alias I1 revize KLP2): DRUHÁ KALKULACE K TÉMUŽ DEALU PŘES ULOŽENÍ.
 * Přečíslování (cnZmenaPosud „potvrdit“) uloží kalkulaci pod novým jménem jako
 * NOVÝ soubor a původní zůstane — nový soubor si nesl `pdDealId` téhož dealu
 * a k jednomu dealu vznikly dvě kalkulace. Kopie (zakazkaDuplikuj) deal maže už
 * od #447. Tady stejná podmínka jako „obsazeno“ u navázání (pdNavazaniObsazeno):
 * rejstřík webhooku deal → soubor míří na JINÝ soubor, který deal pořád nese.
 * Platí pro všechny role (vzor KLP2 N2 — kopie / přejmenování na nový soubor
 * číslo ani deal nepřevezme); deal se přepojuje jen akcí „Navázat na deal…“.
 * Uložená kalkulace, která deal už nesla, se neposuzuje (null). */
export function pdUlozeniDealObsazeny({ deal, soubor, dealUlozene, indexSoubor, indexPdDeal, cisloJine }) {
  const d = String(deal || '');
  if (!d || String(dealUlozene || '') === d) return null;
  if (!indexSoubor || indexSoubor === soubor || String(indexPdDeal || '') !== d) return null;
  const jina = String(cisloJine || '').trim() || String(indexSoubor).replace(/\.json$/, '');
  return odmitni(409, 'Neuloženo: deal ' + d + ' už drží kalkulace „' + jina + '“. Kalkulace pod jiným číslem (nový záznam) '
    + 'by byla druhá k témuž dealu. Vraťte původní číslo nabídky, nebo u kalkulace „' + jina + '“ nejdřív zrušte vazbu na deal '
    + '(Zrušit vazbu) — případně pro jiný deal založte kalkulaci tlačítkem Vygenerovat nabídku v novém dealu.', 'dealObsazeny');
}

/* Číslo řídící varianty, které navázání navrhne do CN dealu (P5, revize Fable):
 *   · zakázka s jedním zákazníkem a ODESLANOU (zamčenou) řídící variantou →
 *     číslo jako na papíře (variantaCisloDialog: zámek, u PROJ číslo PROJ, #825);
 *   · jinak — i u víc zákazníků (deal vede řídící zákazník, VZ-E4) — základ =
 *     číslo VEDOUCÍ strany (zakazkaCisloVedouci: u zakázky jen PROJ číslo PROJ)
 *     + přípona řídící varianty, BEZ písmene zákazníka. */
export function pdNavazaniCisloRidici(zak, G = globalThis) {
  const vs = zak && Array.isArray(zak.varianty) ? zak.varianty.filter((x) => x && typeof x === 'object') : [];
  if (!vs.length) return '';
  const r = typeof G.ridiciVarianta === 'function' ? G.ridiciVarianta({ varianty: vs }) : (vs.find((x) => x.ridici) || vs[0]);
  const vz = typeof G.vzRezim === 'function' && G.vzRezim(zak);
  const zamcena = !!(r && r.zamek && r.zamek.zamceno);
  if (!vz && zamcena && typeof G.variantaCisloDialog === 'function') {
    const c = String(G.variantaCisloDialog(zak, r) || '');
    if (c) return c;
  }
  const zaklad = String((typeof G.zakazkaCisloVedouci === 'function' ? G.zakazkaCisloVedouci(zak) : zak.cislo) || '').replace(/\s+$/, '');
  if (!zaklad) return '';
  const pr = typeof G.variantaPriponaVZakazce === 'function' ? G.variantaPriponaVZakazce(zak, r) : 0;
  return pr ? zaklad + '.' + pr : zaklad;
}

/* CN dealu × zakázka: { cisloZak, cnDnes, cnNove, sedi, chybi }.
 * `cnNove` = číslo řídící varianty jen při nesouladu (jinak ''). */
export function pdNavazaniCn(zak, cnDealu, G = globalThis) {
  const cisloZak = String((typeof G.zakazkaCisloVedouci === 'function' ? G.zakazkaCisloVedouci(zak) : zak && zak.cislo) || '');
  const cnDnes = String(cnDealu || '').trim();
  const chybi = cnDnes ? pdWebhookCisloVariantaChybi(cisloZak, cnDnes, zak) : 0;
  const sedi = !!cnDnes && !chybi && pdProdejCnSedi(cisloZak, cnDnes, zak);
  const ridici = sedi ? '' : pdNavazaniCisloRidici(zak, G);
  return { cisloZak, cnDnes, cnNove: ridici && ridici !== cnDnes ? ridici : '', sedi, chybi };
}

/* Tělo PATCH dealu: odkaz (není-li už náš) a CN (jen se zaškrtnutím a nesouladem).
 * null = do dealu se nic nezapíše. */
export function pdNavazaniPatch({ hashOdkaz, hashCn, odkazDealu, nasOdkaz, cnNove, prepisCn }) {
  const cf = {};
  if (hashOdkaz && String(odkazDealu || '').trim() !== nasOdkaz) cf[hashOdkaz] = nasOdkaz;
  if (prepisCn === true && hashCn && cnNove) cf[hashCn] = cnNove;
  return Object.keys(cf).length ? { custom_fields: cf } : null;
}

/* Otisk náhledu: co člověk viděl a co se zapíše (obě varianty CN). NAV-B/C:
 * u přepojení navíc režim a starý deal (P5 revize Fable — stav odkazu ve
 * starém dealu ani jeho update_time se NEporovnávají, odkaz se ověří těsně
 * před smazáním). Navázání (krok A) má otisk beze změny. */
export function pdNavazaniOtisk({ deal, updateTime, patchBezCn, patchSCn, razitko, odmitnuty, stary, odpojit }) {
  const t = JSON.stringify({ d: String(deal), u: String(updateTime || ''), p0: patchBezCn || null, p1: patchSCn || null,
    r: String(razitko || ''), o: !!odmitnuty, ...(stary ? { s: String(stary), m: 'prepojeni' } : {}),
    ...(odpojit ? { e: String(odpojit.soubor), er: String(odpojit.razitko || '') } : {}) });
  return createHash('sha256').update(t).digest('hex').slice(0, 32);
}

/* P6: kontrolní čtení po PATCH — '' = sedí, jinak varování (automatizace účtu). */
export function pdNavazaniKontrolaPoZapisu(d, hashOdkaz, hashCn, nasOdkaz, cnZapsane) {
  if (!d || typeof d !== 'object') return 'Deal se po zápisu nepodařilo znovu přečíst — zkontrolujte v Pipedrive odkaz na kalkulaci a číslo nabídky.';
  const cf = (d.custom_fields && typeof d.custom_fields === 'object') ? d.custom_fields : {};
  const txt = (x) => (x == null ? '' : String(typeof x === 'object' && 'value' in x ? x.value : x)).trim();
  const r = [];
  if (hashOdkaz && txt(cf[hashOdkaz]) !== nasOdkaz) r.push('odkaz na kalkulaci');
  if (cnZapsane && hashCn && txt(cf[hashCn]) !== cnZapsane) r.push('číslo nabídky (' + (txt(cf[hashCn]) || 'prázdné') + ')');
  return r.length ? 'Po zápisu má deal jiné hodnoty, než se zapsaly: ' + r.join(', ')
    + ' — nejspíš automatizace v Pipedrive. Vazba platí; hodnoty v dealu zkontrolujte.' : '';
}

/* Odmítnutý deal u této zakázky (zrušená vazba) — navázat jen výslovně. */
export function pdNavazaniOdmitnuty(zak, deal) {
  return pdOdmitnuto(zak, deal);
}

/* Věta do protokolu zakázky (bez údajů z Pipedrive kromě čísel). */
export function pdNavazaniProtokol(deal, patch, hashOdkaz, hashCn, cnDnes, cnNove, odmitnuty) {
  const cf = (patch && patch.custom_fields) || {};
  const casti = [];
  if (hashOdkaz && cf[hashOdkaz]) casti.push('odkaz na kalkulaci');
  if (hashCn && cf[hashCn]) casti.push('číslo nabídky ' + (cnDnes || '(prázdné)') + ' → ' + cnNove);
  return 'Zakázku ručně navázal na deal ' + deal + ' (vazba potvrzená)'
    + (odmitnuty ? '; deal byl u kalkulace odmítnutý — navázán výslovně znovu' : '')
    + '; do dealu zapsáno: ' + (casti.length ? casti.join(', ') : 'nic (odkaz už v dealu byl)')
    + (cnNove && !(hashCn && cf[hashCn]) ? '; číslo nabídky v dealu (' + (cnDnes || 'prázdné') + ') ponecháno' : '')
    + '; hlavička zakázky se z dealu nedoplňovala';
}

/* ============================================================
 * NAV-B (#835 krok B) — PŘEPOJENÍ ZAKÁZKY NA JINÝ DEAL (rozhodnutí J. V.
 * 30. 11. 2026 a 1. 12. 2026: odeslanou i PRODANOU — i po tisku smlouvy a s
 * odemčeným prodejem — přepojí administrátor i vedoucí obchodu; prodej ze
 * starého dealu se nepřenáší, náhled upozorní; návrh
 * podklady/navrhy/NAV_BC_navrh.md, revize Fable P1–P9).
 * ============================================================ */

/* Stav zakázky pro upozornění náhledu přepojení (od J. V. 1. 12. 2026 už ne pro
 * meze — role je u všech stavů stejná). `prodana` bere i HISTORII (P6b):
 * odemčený prodej mohl už odejít do dealu — neprázdná `prodejHistorie` nebo
 * zapsaný prodej = prodaná (náhled upozorní, že prodej je třeba zapsat znovu). `sod` = některá
 * zamčená varianta má v tiscích smlouvu o dílo (sod / sodProj, i jazykové). */
export function pdPrepojeniStavZakazky(zak, G = globalThis) {
  const vs = zak && Array.isArray(zak.varianty) ? zak.varianty.filter((x) => x && typeof x === 'object') : [];
  const zamcena = (v) => (typeof G.variantaUzamcena === 'function' ? G.variantaUzamcena(v) : !!(v.zamek && v.zamek.zamceno));
  const prodana = (v) => (typeof G.variantaProdana === 'function' ? G.variantaProdana(v)
    : !!(v.prodano && typeof v.prodano === 'object' && zamcena(v)));
  const smlouva = (t) => {
    if (typeof G.vzTiskSmlouva === 'function') return G.vzTiskSmlouva(t);
    const typ = String((t && t.typ) || '').replace(/_(en|de|fr)$/, '');
    return typ === 'sod' || typ === 'sodProj';
  };
  const historie = Array.isArray(zak && zak.prodejHistorie) && zak.prodejHistorie.length > 0;
  return {
    odeslana: vs.some(zamcena),
    prodana: historie || vs.some((v) => prodana(v) || !!(v.prodano && v.prodano.pipedrive && v.prodano.pipedrive.stav === 'zapsano')),
    sod: vs.some((v) => zamcena(v) && Array.isArray(v.zamek.tisky) && v.zamek.tisky.some((t) => t && typeof t === 'object' && smlouva(t))),
  };
}

/* Posouzení zakázky: navázání (krok A), přepojení (krok B), nebo odmítnutí.
 * → { rezim: 'navazani' } | { rezim: 'prepojeni', stary, stav } | { odmitnuti }. */
/* #850 (O9, J. V. 1. 12. 2026): kalkulace s číslem z dealu n, která se
 * navazuje / přepojuje na jiný deal. Odeslanou přepojí jen administrátor
 * (výjimka z NAV-B: vedoucí ne); neodeslaná se odmítne s radou založit
 * kalkulaci v novém dealu (KLP2, J. V. 3. 12. 2026 — dřív štítek „k odstranění“).
 * → null (netýká se) | { odmitnuti } | { ztrata } (cdZtrataDealu). */
export function pdCisloZDealuPosud(zak, deal, relace, G = globalThis) {
  const z = typeof G.cdZtrataDealu === 'function' ? G.cdZtrataDealu(zak, deal) : { tyka: false };
  if (!z || !z.tyka) return null;
  /* KLP2 (J. V. 3. 12. 2026): neodeslaná na jiný deal = odmítnout s radou, bez štítku „k odstranění“. */
  if (z.odmitnout) return { odmitnuti: odmitni(409, z.odmitnout + ' Nic se nezměnilo.', 'cisloZDealu') };
  if (z.jenAdmin && !(relace && relace.role === 'Administrátor'))
    return { odmitnuti: odmitni(403, 'Kalkulace nese číslo z dealu ' + z.deal + ' a nabídka z ní už odešla — na jiný deal ji přepojí jen administrátor. Nic se nezměnilo.', 'cisloZDealu') };
  return { ztrata: z };
}

export function pdPrepojeniPosud(zak, deal, relace, normDeal, G = globalThis) {
  const k = pdNavazaniKontrolaZakazky(zak, deal, relace, normDeal);
  const cd = (k && k.kod !== 'jinyDeal') ? null : pdCisloZDealuPosud(zak, deal, relace, G);
  if (cd && cd.odmitnuti) return { odmitnuti: cd.odmitnuti };
  if (!k) return { rezim: 'navazani', ...(cd ? { cisloZDealu: cd.ztrata } : {}) };
  if (k.kod !== 'jinyDeal') return { odmitnuti: k };
  const n = typeof normDeal === 'function' ? normDeal : (x) => String(x == null ? '' : x).trim();
  const ziva = pdVazbaZiva(zak, n);
  const stary = ziva ? ziva.deal : (n(zak && zak.pdDealId) || '');
  if (!PD_NAVAZANI_DEAL_TVAR.test(stary)) return { odmitnuti: k };
  /* J. V. 1. 12. 2026 (Q3, Q6): prodanou zakázku — i po tisku SoD a s odemčeným
   * prodejem — přepojí administrátor i vedoucí obchodu (role hlídá
   * pdNavazaniKontrolaZakazky výš); stav slouží jen upozornění v náhledu. */
  const stav = pdPrepojeniStavZakazky(zak, G);
  return { rezim: 'prepojeni', stary, stav, ...(cd ? { cisloZDealu: cd.ztrata } : {}) };
}

/* Odkaz ve starém dealu: 'nas' | 'cizi' | 'prazdne' | 'nenalezen'. */
export function pdPrepojeniOdkazStary(d, hashOdkaz, nasOdkaz, pdHodnota) {
  if (!d || typeof d !== 'object' || d.is_deleted === true || d.status === 'deleted') return 'nenalezen';
  const cf = (d.custom_fields && typeof d.custom_fields === 'object') ? d.custom_fields : {};
  const o = String(typeof pdHodnota === 'function' ? pdHodnota(cf[hashOdkaz]) : (cf[hashOdkaz] == null ? '' : cf[hashOdkaz])).trim();
  return !o ? 'prazdne' : (o === nasOdkaz ? 'nas' : 'cizi');
}

/* P3: pole psaná serverem pro STARÝ deal — po přepojení nesmí platit pro nový.
 * pdStav / pdZadani se mažou (jako „Zrušit vazbu“); odeslání, organizace-vítěz
 * a skutečná organizace dealu nesou číslo dealu — jiný než nový = smazat;
 * zápis prodeje do starého dealu se vrátí na „čeká na zápis“ (Q3 a: do nového
 * dealu se prodej nepřenáší, zapíše se znovu). Vrací seznam vyčištěných polí. */
export function pdPrepojeniVycisti(zak, novy, kdy = new Date().toISOString()) {
  const pryc = [];
  for (const k of ['pdStav', 'pdZadani']) if (k in zak) { delete zak[k]; pryc.push(k); }
  for (const k of ['pdOdeslani', 'pdOrgVitez', 'pdOrgDealu']) {
    const x = zak[k];
    if (x && typeof x === 'object' && String(x.deal) !== String(novy)) { delete zak[k]; pryc.push(k); }
  }
  /* #849: založení dalšího zákazníka v Pipedrive po zákaznících — každý záznam nese svůj deal. */
  const zk = zak.pdZakaznici;
  if (zk && typeof zk === 'object' && !Array.isArray(zk)) {
    const zbyle = Object.keys(zk).filter((id) => !(zk[id] && typeof zk[id] === 'object' && String(zk[id].deal) !== String(novy)));
    if (zbyle.length !== Object.keys(zk).length) {
      if (zbyle.length) zak.pdZakaznici = Object.fromEntries(zbyle.map((id) => [id, zk[id]])); else delete zak.pdZakaznici;
      pryc.push('pdZakaznici');
    }
  }
  for (const v of (Array.isArray(zak.varianty) ? zak.varianty : [])) {
    const p = v && v.prodano;
    if (p && typeof p === 'object' && p.pipedrive && typeof p.pipedrive === 'object' && p.pipedrive.stav !== 'ceka') {
      p.pipedrive = { stav: 'ceka', kdy };
      pryc.push('prodano.pipedrive');
    }
  }
  return pryc;
}

/* Věta do protokolu zakázky po přepojení (bez údajů z Pipedrive kromě čísel). */
export function pdPrepojeniProtokol(stary, deal, patch, hashOdkaz, hashCn, cnDnes, cnNove, odmitnuty, vycisteno) {
  const cf = (patch && patch.custom_fields) || {};
  const casti = [];
  if (hashOdkaz && cf[hashOdkaz]) casti.push('odkaz na kalkulaci');
  if (hashCn && cf[hashCn]) casti.push('číslo nabídky ' + (cnDnes || '(prázdné)') + ' → ' + cnNove);
  return 'Zakázku ručně přepojil z dealu ' + stary + ' na deal ' + deal + ' (vazba potvrzená; deal ' + stary + ' je u kalkulace odmítnutý)'
    + (odmitnuty ? '; deal ' + deal + ' byl u kalkulace odmítnutý — navázán výslovně znovu' : '')
    + '; do dealu ' + deal + ' zapsáno: ' + (casti.length ? casti.join(', ') : 'nic (odkaz už v dealu byl)')
    + (cnNove && !(hashCn && cf[hashCn]) ? '; číslo nabídky v dealu (' + (cnDnes || 'prázdné') + ') ponecháno' : '')
    + ((vycisteno || []).includes('prodano.pipedrive') ? '; zápis prodeje do Pipedrive je znovu „čeká na zápis“ — prodej ve starém dealu zůstal' : '')
    + '; hlavička zakázky se z dealu nedoplňovala';
}

/* Věta o odkazu ve starém dealu (protokol i varování). */
export const PD_PREPOJENI_STARY_TEXT = {
  smazano: 'odkaz na kalkulaci smazán',
  cizi: 'odkaz míří na jinou kalkulaci — ponechán',
  prazdne: 'odkaz na kalkulaci v něm nebyl',
  nenalezen: 'deal v Pipedrive není (smazaný) — nic se nemazalo',
  nezjisteno: 'odkaz se nepodařilo ověřit ani smazat — smažte ho v Pipedrive ručně',
};

/* ============================================================
 * NAV-C (#835 krok C) — ODPOJENÍ PRÁZDNÉ KALKULACE ZALOŽENÉ WEBHOOKEM
 * (rozhodnutí J. V. 30. 11. 2026: odpojení prázdné kalkulace = 2. dávka;
 * revize Fable P2, P4, P6a). Odpojení jde JEN v témže potvrzení jako navázání
 * nebo přepojení správné zakázky na týž deal; nic se nemaže.
 * ============================================================ */

/* Soubor kalkulace, na kterou míří odkaz v dealu — jen s NAŠÍM základem adresy. */
export function pdOdpojeniSouborZOdkazu(odkaz, nasOdkaz) {
  const o = String(odkaz || '').trim(), n = String(nasOdkaz || '');
  const i = n.indexOf('/?zakazka=');
  if (!o || i < 0) return '';
  const zaklad = n.slice(0, i + '/?zakazka='.length);
  if (!o.startsWith(zaklad)) return '';
  let s = '';
  try { s = decodeURIComponent(o.slice(zaklad.length)); } catch (e) { return ''; }
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/.test(s) ? s : '';
}

/* Kandidát na odpojení: kalkulace, která obsazuje deal — rejstřík webhooku (a má
 * týž deal), nebo NÁŠ odkaz v dealu. Rejstřík i odkaz musí ukazovat na TUTÉŽ
 * kalkulaci (jinak jsou deal obsazený dvě a nic se neodpojuje). '' = žádný. */
export function pdOdpojeniKandidat({ deal, soubor, indexSoubor, indexPdDeal, odkazDealu, nasOdkaz }) {
  const zIndexu = indexSoubor && indexSoubor !== soubor && String(indexPdDeal || '') === String(deal) ? indexSoubor : '';
  const o = String(odkazDealu || '').trim();
  const zOdkazu = o && o !== nasOdkaz ? pdOdpojeniSouborZOdkazu(o, nasOdkaz) : '';
  if (o && o !== nasOdkaz && !zOdkazu) return '';            // cizí odkaz (jiná adresa) — neodpojujeme
  if (zIndexu && zOdkazu && zIndexu !== zOdkazu) return '';
  const k = zIndexu || zOdkazu;
  return k && k !== soubor ? k : '';
}

/* Je kalkulace E PRÁZDNÁ a smí se od dealu odpojit? → { ok } | { ok: false, duvod }.
 * Q1 a (doporučeno, čeká na J. V.): založil ji webhook a nic z ní neodešlo — i když
 * ji někdo po otevření uložil. Tvrdé výluky P4 (revize Fable). */
export function pdOdpojeniPrazdna(e, deal, normDeal, G = globalThis) {
  const ne = (duvod) => ({ ok: false, duvod });
  /* N2 (revize Fable): kalkulace deal NEdrží — odkaz v dealu je zastaralý (např. starý
   * deal po přepojení, kde se odkaz nepodařilo smazat); „Zrušit vazbu“ tu nepomůže. */
  if (!e || typeof e !== 'object') return { ok: false, duvod: 'kalkulace v databázi není', zastaraly: true };
  const n = typeof normDeal === 'function' ? normDeal : (x) => String(x == null ? '' : x).trim();
  const v = pdVazbaZiva(e, n);
  if (!v || v.deal !== String(deal)) return { ok: false, duvod: 'není navázaná na tento deal', zastaraly: true };
  if (v.stav !== 'webhook' || !(v.zalozil === true || e.autor === PD_WEBHOOK_AUTOR)) return ne('nezaložil ji webhook „Vygenerovat nabídku“');
  const st = pdPrepojeniStavZakazky(e, G);
  if (st.prodana) return ne('je prodaná');
  if (st.odeslana) return ne('má odeslanou (zamčenou) nabídku');
  const vs = Array.isArray(e.varianty) ? e.varianty : [];
  if (vs.length !== 1) return ne('má ' + vs.length + ' variant (webhook zakládá jednu)');
  if (vs.some((x) => x && x.zamek && Array.isArray(x.zamek.tisky) && x.zamek.tisky.length)) return ne('má vytištěný dokument');
  /* N1 (revize Fable): varianta odeslaná a pak odemčená administrátorem není prázdná. */
  if (vs.some((x) => x && Array.isArray(x.odemceni) && x.odemceni.length)) return ne('varianta byla dřív odeslaná (odemčená)');
  if (e.pdOdeslani && typeof e.pdOdeslani === 'object') return ne('nabídka z ní už odešla do Pipedrive');
  if (e.pdOrgVitez && e.pdOrgVitez.stav === 'zapsano') return ne('zapsala organizaci do Pipedrive');
  if (e.objednane && typeof e.objednane === 'object' && Object.keys(e.objednane).length) return ne('má objednané položky');
  if (Array.isArray(e.dalsiZakaznici) && e.dalsiZakaznici.length) return ne('má další zákazníky');
  const cisloProj = String((e.projHlavicka && e.projHlavicka.cislo) || '').trim();
  const cisloOck = String(e.cislo || '').trim();
  const vyplneno = (c) => (typeof G.uloCisloVyplneno === 'function' ? G.uloCisloVyplneno(c) : !!c);
  if (v.strana === 'ock' && vyplneno(cisloProj)) return ne('má vyplněné číslo nabídky PROJ, které webhook nezakládal');
  if (v.strana === 'proj' && vyplneno(cisloOck)) return ne('má vyplněné číslo nabídky OCK, které webhook nezakládal');
  return { ok: true };
}

/* Od založení ji uložil jen webhook (výchozí „k odstranění“ = zaškrtnuto, P4). */
export function pdOdpojeniNedotcena(e) {
  return !!e && String(e.upravil || '') === PD_WEBHOOK_AUTOR;
}

/* Věta do protokolu ODPOJENÉ kalkulace. K72-I1 #852: „prázdná“ jen u nedotčené
 * (pdOdpojeniNedotcena — stejné rozlišení jako náhled); kalkulace, kterou někdo
 * uložil, je „upravená, nic neodešlo“ (odešlé pdOdpojeniPrazdna vůbec nepustí). */
export function pdOdpojeniProtokol(deal, cisloZ, kOdstraneni, nedotcena) {
  return 'Kalkulaci ručně odpojil od dealu ' + deal + ' (' + (nedotcena ? 'prázdná' : 'upravená, nic neodešlo')
    + ', založená webhookem) — deal převzala zakázka ' + (cisloZ || '(bez čísla)')
    + '; deal je u kalkulace odmítnutý' + (kOdstraneni ? '; označena k odstranění (smaže ji administrátor v Přehledu cenových nabídek)' : '')
    + '; nic se nesmazalo';
}
