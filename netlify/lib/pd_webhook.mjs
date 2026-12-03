/* ============================================================
 * WEBHOOK „VYGENEROVAT NABÍDKU“ Z PIPEDRIVE — ČISTÁ LOGIKA (#553, varianta A,
 * rozhodnutí J. V. 3. 11. 2026)
 *
 * Automatizace v Pipedrive (zakládá ji integrátor) po změně pole „Vygenerovat
 * nabídku“ pošle POST na /api/pd/webhook (functions/pd_webhook.mjs). Tady je
 * všechno, co se dá otestovat bez sítě a bez úložiště:
 *
 *   · klíč webhooku (proměnná prostředí, porovnání v konstantním čase),
 *   · ID dealu z těla — JEDINÝ údaj, který se z těla bere; cena, název ani
 *     nic jiného z webhooku do kalkulace nejde,
 *   · zadání kalkulace z dealu (§12 / #113: číslo a název akce, adresa,
 *     zákazník, IČO, kontakt, typ zakázky → strana OCK / PROJ, konečné předání),
 *   · pravidlo přepisu (#113: „přepsat se smí jen prázdné pole, nebo po
 *     potvrzení“ — webhook potvrzení nemá): pole se přepíše, jen když je
 *     prázdné, nebo v něm pořád leží hodnota, kterou tam dal minulý webhook.
 *     Co obchodník v kalkulaci změnil, webhook nepřepíše nikdy. Poznávají se
 *     podle OTISKU (sha256, 16 znaků) v `zak.pdZadani` — samotné hodnoty
 *     (jména, telefony) se podruhé neukládají,
 *   · zamčená (odeslaná) varianta: webhook ji nemění NIKDY; se zamčenou
 *     variantou v zakázce se nemění ani hlavička (je na vytištěném papíře),
 *   · CENA se z CRM ani z webhooku nebere nikdy. Nová kalkulace se ukládá
 *     ve tvaru „bez ceníku“ (P12, zakazkaBezCeniku): ceník si doplní prohlížeč
 *     z platného zveřejněného ceníku při otevření — server žádnou cenu neurčuje.
 * ============================================================ */
import { createHash } from 'node:crypto';
import { tajneShodne } from './sdilene.mjs';

export const PD_WEBHOOK_KLIC_PROMENNA = 'PIPEDRIVE_WEBHOOK_KLIC';
/* Kratší klíč se bere jako nenastavený (webhook pak odpovídá 503): krátký
 * klíč jde uhodnout a webhook umí zakládat zakázky. */
export const PD_WEBHOOK_KLIC_MIN = 32;
/* Hlavička s klíčem. Alternativně `Authorization: Bearer <klíč>` nebo heslo
 * HTTP Basic (Pipedrive automatizace umí obojí); v adrese (query) se klíč
 * NEPŘIJÍMÁ — adresy se logují. */
export const PD_WEBHOOK_HLAVICKA = 'x-kalkulator-klic';
/* Strop volání webhooku s platným klíčem (B158 vzor): jedno volání stojí
 * 3–4 tokeny Pipedrive (deal, organizace, osoba, zápis odkazu 5) — 60 za
 * hodinu je pro ruční tlačítko v CRM velkorysá rezerva a smyčka automatizace
 * (#117) narazí do minuty. Počítadlo je společné pro celý webhook. */
export const PD_WEBHOOK_MAX = 60;
export const PD_WEBHOOK_OKNO_MS = 3600 * 1000;
export const PD_WEBHOOK_TELO_MAX = 16 * 1024;
/* Kdo zakázku založil/upravil (razítko autor/upravil). Není to účet —
 * přihlásit se pod ním nejde (žádný záznam v úložišti `uzivatele`). */
export const PD_WEBHOOK_AUTOR = 'pipedrive-webhook';
export const PD_WEBHOOK_AUTOR_JMENO = 'Pipedrive (webhook)';
export const PD_WEBHOOK_ULOZISTE = 'pd_webhook';
const ID_MAX = 2147483647;

/* Klíč z prostředí, nebo '' (nenastavený / příliš krátký). */
export function pdWebhookKlic(env = process.env) {
  const k = String((env && env[PD_WEBHOOK_KLIC_PROMENNA]) || '').trim();
  return k.length >= PD_WEBHOOK_KLIC_MIN ? k : '';
}

/* Klíč z požadavku: hlavička x-kalkulator-klic, Bearer, nebo heslo Basic. */
export function pdWebhookKlicZPozadavku(req) {
  const h = (n) => String((req && req.headers && req.headers.get(n)) || '');
  const prima = h(PD_WEBHOOK_HLAVICKA).trim();
  if (prima) return prima;
  const auth = h('authorization').trim();
  let m = /^Bearer\s+(.+)$/i.exec(auth);
  if (m) return m[1].trim();
  m = /^Basic\s+([A-Za-z0-9+/=]+)$/i.exec(auth);
  if (m) {
    let t = '';
    try { t = Buffer.from(m[1], 'base64').toString('utf8'); } catch (e) { t = ''; }
    const i = t.indexOf(':');
    return i >= 0 ? t.slice(i + 1) : '';
  }
  return '';
}

/* true jen při shodě s nastaveným klíčem — porovnání v konstantním čase
 * (tajneShodne: sha256 obou stran + timingSafeEqual). */
export function pdWebhookKlicSedi(dany, ocekavany) {
  if (!ocekavany || !dany) return false;
  return tajneShodne(dany, ocekavany);
}

/* ID dealu z těla webhooku: `dealId`, `deal_id`, nebo `{ data: { id } }`
 * se `meta.entity === 'deal'` (obecný webhook Pipedrive v2). Kladné celé
 * číslo do 2^31−1 jako text, jinak null. NIC JINÉHO SE Z TĚLA NEBERE. */
export function pdWebhookDealId(telo) {
  if (!telo || typeof telo !== 'object' || Array.isArray(telo)) return null;
  let x = telo.dealId !== undefined ? telo.dealId : telo.deal_id;
  if (x === undefined && telo.data && typeof telo.data === 'object' && telo.meta && typeof telo.meta === 'object'
      && telo.meta.entity === 'deal') x = telo.data.id;
  if (typeof x !== 'string' && typeof x !== 'number') return null;
  const s = String(x).trim();
  if (!/^[1-9][0-9]{0,9}$/.test(s) || +s > ID_MAX) return null;
  return s;
}

/* Otisk hodnoty pro pravidlo přepisu — 16 znaků sha256, prázdno = ''. */
export function pdWebhookOtisk(h) {
  const t = String(h == null ? '' : h).trim();
  return t ? createHash('sha256').update('kng553|' + t, 'utf8').digest('hex').slice(0, 16) : '';
}

/* Pole hlavičky, která webhook plní (na straně OCK: zakázka, PROJ: projHlavicka). */
/* K40c #581: + sídlo a DIČ zákazníka — firmu (objednatel, sídlo, IČO, DIČ)
 * webhook bere z ARES (lib/ares_server.mjs), když odpoví; jinak z dealu jako
 * dřív (bez sídla a DIČ, ty deal nemá). Pravidlo přepisu je pro všechna pole
 * stejné (`smi()`): prázdné pole, nebo hodnota naposledy zapsaná webhookem. */
export const PD_WEBHOOK_POLE = ['nazevAkce', 'adresa', 'objednatel', 'adresaObjednatele', 'ico', 'dic', 'kontakt'];
/* Pole hlavičky, která zná ARES (src/ares.js ARES_POLE). */
export const PD_WEBHOOK_POLE_ARES = ['objednatel', 'adresaObjednatele', 'ico', 'dic'];
/* Datum z CRM do krycího listu OCK nezamčených variant. */
export const PD_WEBHOOK_KRYCI = 'terminPredani';

/* Zadání z dealu: `nase` = výstup pdDealNaNase, `cnDealu` = hodnota pole
 * „Číslo nabídky (CN)“ v dealu. Strana podle Typu zakázky: Projekce… → PROJ,
 * jinak OCK (P6: OCK a PROJ jsou v CRM dva dealy). */
export function pdWebhookZadani(nase, cnDealu) {
  const n = nase || {};
  const txt = (x) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, 500);
  const strana = /^\s*projekce/i.test(String(n.typZakazky || '')) ? 'proj' : 'ock';
  /* #729 (J. V. 23. 11. 2026): kontaktní osoba jen JMÉNO osoby dealu — e-mail
   * a telefon zůstávají v Pipedrive (n.kontaktObjednatel se do hlavičky nebere). */
  const kontakt = txt(n.kontakt);
  const datum = /^\d{4}-\d{2}-\d{2}$/.test(String(n.terminPlneni || '').slice(0, 10)) ? String(n.terminPlneni).slice(0, 10) : '';
  return {
    strana,
    cislo: txt(cnDealu) || txt(n.cislo),
    pole: { nazevAkce: txt(n.nazevAkce), adresa: txt(n.adresa), objednatel: txt(n.objednatel),
            adresaObjednatele: '', ico: txt(n.ico), dic: '', kontakt },
    terminPredani: strana === 'ock' ? datum : '',
  };
}

/* Výběrové pole bez popisky (API vrátí jen id volby) → popiska z definice
 * pole v mapě (`popis.volby`). Nenalezená volba = '' (nic se nehádá). */
export function pdWebhookVolbaText(hodnota, popis) {
  const t = String(hodnota == null ? '' : hodnota).trim();
  if (!/^\d+$/.test(t)) return t;
  const volby = (popis && Array.isArray(popis.volby)) ? popis.volby : [];
  const o = volby.find((x) => x && String(x.id) === t);
  return o ? String(o.label || '') : '';
}

/* VZ-E4 (#603, návrh § 7.3): u zakázky s víc zákazníky nese hlavička řídícího
 * zákazníka — po jeho výměně (bez prodeje) zůstává deal na organizaci původního.
 * Při NESHODĚ IČO organizace dealu a hlavičky (jen číslice; prázdné IČO na
 * kterékoli straně = neshoda, revize R1) webhook pole firmy
 * (zákazník, sídlo, IČO, DIČ, kontakt) nepřepisuje ani prázdná nedoplňuje
 * a ARES se nevolá. Jeden zákazník / strana PROJ → false (dnešek). */
export const PD_WEBHOOK_FIRMA = ['objednatel', 'adresaObjednatele', 'ico', 'dic', 'kontakt'];
export function pdWebhookVzFirmaCizi(zak, icoDealu, strana) {
  const G = globalThis;
  if (!zak || strana === 'proj' || typeof G.vzRezim !== 'function' || !G.vzRezim(zak)) return false;
  const c = x => String(x == null ? '' : x).replace(/\D+/g, '');
  /* Revize poradce R1: shoda jen při NEPRÁZDNÉM a stejném IČO na obou stranách
   * (prázdné = nelze ověřit, že deal vede tentýž subjekt → firmu neměnit). */
  const d = c(icoDealu);
  return !(d && d === c(zak.ico));
}

/* Kam na zakázce patří hlavička strany. */
export function pdWebhookHlavicka(zak, strana) {
  if (strana === 'proj') {
    if (!zak.projHlavicka || typeof zak.projHlavicka !== 'object' || Array.isArray(zak.projHlavicka)) zak.projHlavicka = {};
    return zak.projHlavicka;
  }
  return zak;
}

const zamcena = (v) => !!(globalThis.variantaUzamcena ? globalThis.variantaUzamcena(v) : (v && v.zamek && v.zamek.zamceno));

/* Uložený snímek otisků, nebo prázdný (cizí tvar se zahodí). */
function snimek(zak) {
  const p = zak && zak.pdZadani;
  const o = p && typeof p === 'object' && !Array.isArray(p) && p.otisk && typeof p.otisk === 'object' && !Array.isArray(p.otisk) ? p.otisk : {};
  const out = {};
  for (const k of PD_WEBHOOK_POLE.concat([PD_WEBHOOK_KRYCI])) if (typeof o[k] === 'string' && /^[0-9a-f]{16}$/.test(o[k])) out[k] = o[k];
  return out;
}

/* Přenese zadání do zakázky (na místě). Vrací { zmeneno: [...], ponechano: [...],
 * zamceno, variantyZmeneno }. `ponechano` = pole, která obchodník v kalkulaci
 * změnil a deal má jinou hodnotu (jen NÁZVY polí, žádné hodnoty).
 *   – zamčená varianta v zakázce → hlavička beze změny (zamceno: true),
 *   – krycí list: jen nezamčené varianty, jen strana OCK. */
export function pdWebhookPouzij(zak, zadani, dealId, kdy, volby = {}) {
  const otisk = snimek(zak);
  const novyOtisk = { ...otisk };
  const zmeneno = [], ponechano = [];
  const varianty = Array.isArray(zak.varianty) ? zak.varianty : [];
  /* Zmrazená hlavička (K40c: zamekZakCestaZmrazena po tisku SoD / odeslané CN)
   * se nemění stejně jako hlavička zakázky se zamčenou variantou. */
  const zamceno = varianty.some(zamcena) || volby.hlavickaZmrazena === true;
  const smi = (aktualni, klic) => {
    const a = String(aktualni == null ? '' : aktualni).trim();
    return !a || (otisk[klic] && pdWebhookOtisk(a) === otisk[klic]);
  };
  if (!zamceno) {
    const h = pdWebhookHlavicka(zak, zadani.strana);
    for (const k of PD_WEBHOOK_POLE) {
      if (volby.bezFirmy === true && PD_WEBHOOK_FIRMA.includes(k)) continue;   // VZ-E4: neshoda IČO u víc zákazníků
      const nova = zadani.pole[k] || '';
      const aktualni = typeof h[k] === 'string' ? h[k] : '';
      if (aktualni.trim() === nova) { if (nova) novyOtisk[k] = pdWebhookOtisk(nova); continue; }
      if (!nova) continue;                      // prázdno z CRM nic nemaže
      if (smi(aktualni, k)) { h[k] = nova; novyOtisk[k] = pdWebhookOtisk(nova); zmeneno.push(k); }
      else ponechano.push(k);
    }
  }
  let variantyZmeneno = 0;
  const datum = zadani.terminPredani;
  if (datum) {
    let ponechanoKryci = false;
    for (const v of varianty) {
      if (!v || !v.data || typeof v.data !== 'object' || zamcena(v)) continue;
      const d = v.data;
      if (!d.kryci || typeof d.kryci !== 'object' || Array.isArray(d.kryci)) d.kryci = { hodnoty: {} };
      if (!d.kryci.hodnoty || typeof d.kryci.hodnoty !== 'object' || Array.isArray(d.kryci.hodnoty)) d.kryci.hodnoty = {};
      const aktualni = typeof d.kryci.hodnoty[PD_WEBHOOK_KRYCI] === 'string' ? d.kryci.hodnoty[PD_WEBHOOK_KRYCI] : '';
      if (aktualni.trim() === datum) continue;
      if (smi(aktualni, PD_WEBHOOK_KRYCI)) { d.kryci.hodnoty[PD_WEBHOOK_KRYCI] = datum; variantyZmeneno++; }
      else ponechanoKryci = true;
    }
    novyOtisk[PD_WEBHOOK_KRYCI] = pdWebhookOtisk(datum);
    if (variantyZmeneno) zmeneno.push(PD_WEBHOOK_KRYCI);
    if (ponechanoKryci) ponechano.push(PD_WEBHOOK_KRYCI);
  }
  const zmenaOtisku = JSON.stringify(novyOtisk) !== JSON.stringify(otisk);
  if (zmeneno.length || zmenaOtisku || !zak.pdZadani || zak.pdZadani.deal !== String(dealId))
    zak.pdZadani = { deal: String(dealId), kdy: kdy || new Date().toISOString(), otisk: novyOtisk };
  return { zmeneno, ponechano, zamceno, variantyZmeneno };
}

/* Pojistka „zamčenou variantu webhook nikdy nemění“: každá varianta zamčená
 * v uložené verzi musí v nové verzi zůstat bajt po bajtu stejná. Vrací
 * seznam id porušených variant ([] = v pořádku). */
export function pdWebhookZamkyPoruseny(stara, nova) {
  const spatne = [];
  const nove = new Map(((nova && nova.varianty) || []).filter(Boolean).map((v) => [v.id, v]));
  for (const v of ((stara && stara.varianty) || [])) {
    if (!v || !zamcena(v)) continue;
    const n = nove.get(v.id);
    if (!n || JSON.stringify(n) !== JSON.stringify(v)) spatne.push(String(v.id));
  }
  return spatne;
}

/* Číslo nabídky strany pro porovnání vlastnictví dealu (#115 B): klíč
 * souboru (mezery, velikost písmen a pomlčky nerozhodují). */
export function pdWebhookCisloKlic(cislo) {
  const f = globalThis.uloKlicSouboru;
  const t = String(cislo == null ? '' : cislo).trim();
  return t ? (typeof f === 'function' ? f(t) : t.toLowerCase()) : '';
}

/* VZ-E2 (#601): číslo nabídky dalšího zákazníka nese písmeno („…9940-B",
 * návrh § 3). Rozklad stejným pravidlem jako vzCisloRozloz (src/vice_zakazniku.js):
 * písmeno B–Z jen za číslicí. Vrací { zaklad, pismeno } (bez písmene pismeno ''). */
export function pdWebhookCisloZaklad(cislo) {
  const c = String(cislo == null ? '' : cislo).trim();
  /* #850: číslo z dealu nese písmeno za tečkou a s variantou („OPR-CN-445.1.B“ →
   * základ „OPR-CN-445“, „….2.B“ → „OPR-CN-445.2“); starý tvar „-B“ dál níž. */
  const d = typeof globalThis.cdRozloz === 'function' ? globalThis.cdRozloz(c) : null;
  if (d && d.pismeno) return { zaklad: d.pripona > 1 ? d.zaklad + '.' + d.pripona : d.zaklad, pismeno: d.pismeno };
  const m = /^(.*\d)-([B-Z])$/.exec(c);
  return m ? { zaklad: m[1], pismeno: m[2] } : { zaklad: c, pismeno: '' };
}

/* Nese uložená zakázka zákazníka s tímto písmenem? Jen ČTE: řídící
 * (vzRidici.pismeno), další zákazníci (dalsiZakaznici[].pismeno) a razítka
 * tisků (varianty[].zamek.tisky[].zakaznik.pismeno — písmeno zákazníka, kterému
 * nabídka odešla, i když ho mezitím odebrali). Zakázka s jedním zákazníkem → false. */
export function pdWebhookPismeno(zak, pismeno) {
  if (!zak || typeof zak !== 'object' || typeof pismeno !== 'string' || !/^[B-Z]$/.test(pismeno)) return false;
  const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  if (obj(zak.vzRidici) && zak.vzRidici.pismeno === pismeno) return true;
  if (Array.isArray(zak.dalsiZakaznici) && zak.dalsiZakaznici.some((z) => obj(z) && z.pismeno === pismeno)) return true;
  return (Array.isArray(zak.varianty) ? zak.varianty : []).some((v) => obj(v) && obj(v.zamek) && Array.isArray(v.zamek.tisky)
    && v.zamek.tisky.some((t) => obj(t) && obj(t.zakaznik) && t.zakaznik.pismeno === pismeno));
}

/* VZ-E2 (#601, U4 revize): číslo varianty „…9940.2" → { zaklad: „…9940",
 * pripona: 2 } (přípona varianty v.pripona, zamek.js variantaCislo). Jen
 * kladné celé číslo bez úvodní nuly za číslicí; jinak pripona 0 a základ
 * beze změny. Webhook ji odřízne JEN u čísla s písmenem zákazníka. */
export function pdWebhookCisloVarianta(cislo) {
  const c = String(cislo == null ? '' : cislo).trim();
  const m = /^(.*\d)\.([1-9]\d{0,5})$/.exec(c);
  return m ? { zaklad: m[1], pripona: Number(m[2]) } : { zaklad: c, pripona: 0 };
}

/* Má uložená zakázka variantu s příponou `pripona`? Jen ČTE. #832: přípona
 * jako na papíře (variantaPriponaVZakazce: pole `pripona`, u starších variant
 * pořadí) — dřív jen pole `pripona`. */
export function pdWebhookVariantaPripona(zak, pripona) {
  if (!zak || typeof zak !== 'object' || !Number.isInteger(pripona) || pripona < 1) return false;
  const f = globalThis.variantaPriponaVZakazce;
  return (Array.isArray(zak.varianty) ? zak.varianty : [])
    .some((v) => !!v && typeof v === 'object' && (typeof v.pripona === 'number' ? v.pripona === pripona
      /* bez pole jen platná varianta (id) a pořadí jako na papíře; jiný tvar pole (text) = ne */
      : v.pripona == null && typeof v.id === 'string' && !!v.id && typeof f === 'function' && f(zak, v) === pripona));
}

/* #832 (K70-B3): CN dealu „<číslo kalkulace>.N“ (případně s písmenem
 * zákazníka) ukazuje na variantu N, kterou zakázka NEMÁ → N; jinak 0.
 * Pro jasnou hlášku místo obecného „deal patří jiné nabídce“. */
export function pdWebhookCisloVariantaChybi(cisloKalkulace, cnDealu, zak) {
  const k = pdWebhookCisloKlic(cisloKalkulace);
  if (!k) return 0;
  const v = pdWebhookCisloVarianta(pdWebhookCisloZaklad(cnDealu).zaklad);
  return v.pripona > 0 && pdWebhookCisloKlic(v.zaklad) === k && !pdWebhookVariantaPripona(zak, v.pripona) ? v.pripona : 0;
}

/* Věta pro CN s neexistující variantou (#832) — webhook, prodej i odeslání. */
export function pdWebhookVariantaChybiText(cnDealu, pripona, cisloKalkulace) {
  return 'Číslo nabídky v dealu (' + String(cnDealu || '') + ') ukazuje na variantu .' + pripona + ', kterou kalkulace '
    + String(cisloKalkulace || '') + ' nemá. Nic se nezměnilo — opravte číslo nabídky v Pipedrive.';
}

/* Vlastník dealu (#115 B) s písmenem zákazníka: CN dealu patří kalkulaci
 * s číslem `cisloKalkulace`, když se shodují klíče (jako dřív), nebo když CN
 * je „<číslo kalkulace>-P" a zakázka zákazníka s písmenem P opravdu nese,
 * nebo „<číslo kalkulace>.N-P" a zakázka nese P I variantu s příponou N (U4). */
export function pdWebhookCisloSedi(cisloKalkulace, cnDealu, zak) {
  const k = pdWebhookCisloKlic(cisloKalkulace);
  if (!k || k === pdWebhookCisloKlic(cnDealu)) return true;
  /* #850 (P3): „CN-<id>“ od automatizace pojmenování v dealu, na který je
   * zakázka navázaná = deal bez čísla nabídky (přepíše se číslem kalkulace). */
  if (pdWebhookCnVychozi(cnDealu, zak)) return true;
  /* #850: číslo z dealu ve tvaru „….1“ = varianta 1 (kanonický tvar). */
  const G = globalThis;
  if (typeof G.cdKanon === 'function' && G.cdKanon(cnDealu) && G.cdKanon(cnDealu) === G.cdKanon(cisloKalkulace)) return true;
  /* #832 (K70-B3): „<číslo kalkulace>.N“ bez písmene = varianta N téže zakázky
   * (odeslání / prodej varianty 2 zapíše „….2“) — jen když ji zakázka má. */
  const vc = pdWebhookCisloVarianta(cnDealu);
  if (vc.pripona > 0 && pdWebhookCisloKlic(vc.zaklad) === k && pdWebhookVariantaPripona(zak, vc.pripona)) return true;
  const r = pdWebhookCisloZaklad(cnDealu);
  if (!r.pismeno || !pdWebhookPismeno(zak, r.pismeno)) return false;
  if (pdWebhookCisloKlic(r.zaklad) === k) return true;
  const v = pdWebhookCisloVarianta(r.zaklad);
  return v.pripona > 0 && pdWebhookCisloKlic(v.zaklad) === k && pdWebhookVariantaPripona(zak, v.pripona);
}

/* KLP2 (#850 N3, J. V. 3. 12. 2026): CN dealu nese TOTÉŽ číslo z dealu (řada
 * a id dealu) jen s předponou jiného prostředí — TEST-OPR-CN-<id> × OPR-CN-<id>.
 * Webhook dál odmítá (409), ale věta řekne, že jde o číslo z jiného prostředí
 * (testovací / ostrý web), ne o „deal jiné nabídky“. → '' | věta. */
export function pdWebhookJineProstredi(cnDealu, cisloKalkulace) {
  const f = globalThis.cdRozloz;
  if (typeof f !== 'function') return '';
  const a = f(cnDealu), b = f(cisloKalkulace);
  if (!a || !b || a.rada !== b.rada || a.deal !== b.deal || a.test === b.test) return '';
  const web = (t) => (t ? 'testovacího' : 'ostrého');
  return 'Číslo nabídky ' + String(cnDealu).trim() + ' v dealu je z ' + web(a.test) + ' webu kalkulátoru — tento web je '
    + (b.test ? 'testovací' : 'ostrý') + ' a kalkulace tu má číslo ' + String(cisloKalkulace).trim() + '. Nejde o jinou nabídku, '
    + 'jen o totéž číslo dealu z jiného prostředí. Nic se nezměnilo — pro práci na tomto webu vymažte pole „Číslo nabídky (CN)“ '
    + 'v dealu (nebo vraťte CN-' + a.deal + ') a změňte „Vygenerovat nabídku“ znovu.';
}

/* #850 (P3): CN dealu je „CN-<id>“ toho dealu, na který je zakázka navázaná. */
export function pdWebhookCnVychozi(cnDealu, zak) {
  const f = globalThis.cdCnVychoziDealu;
  const d = String((zak && zak.pdDealId) == null ? '' : zak.pdDealId).trim();
  return typeof f === 'function' && !!d && f(cnDealu, d);
}

/* MEZ B289 (#850, O10, J. V. 1. 12. 2026): webhook zapíše číslo kalkulace do
 * pole „Číslo nabídky (CN)“ dealu JEN do prázdného pole nebo přes
 * „CN-<id téhož dealu>“ (automatizace pojmenování; přepis KL-I1). Číslo
 * z dealu se zapíše jen, když je z TOHOTO dealu (číslo kalkulace jen z id
 * dealu; přepojená kalkulace nese číslo z jiného dealu — O9).
 * → { zapsat, hodnota, duvod } (duvod = věta pro varování, '' = nic se neděje). */
export function pdWebhookCnZapis(cnDealu, dealId, cisloKalkulace) {
  const G = globalThis;
  const cn = String(cnDealu == null ? '' : cnDealu).trim();
  const c = String(cisloKalkulace == null ? '' : cisloKalkulace).trim();
  const d = String(dealId == null ? '' : dealId).trim();
  if (!c || (typeof G.hlavickaVyplneno === 'function' && !G.hlavickaVyplneno(c))) return { zapsat: false, hodnota: '', duvod: '' };
  if (cn === c) return { zapsat: false, hodnota: c, duvod: '' };
  const r = typeof G.cdRozloz === 'function' ? G.cdRozloz(c) : null;
  if (r && r.deal !== d)
    return { zapsat: false, hodnota: '', duvod: 'Číslo nabídky se do dealu nezapsalo: kalkulace nese číslo ' + c + ' z jiného dealu ('
      + r.deal + ') — byla přepojena. Číslo z dealu dostává kalkulace jen od svého dealu.' };
  const vychozi = typeof G.cdCnVychoziDealu === 'function' && G.cdCnVychoziDealu(cn, d);
  if (cn && !vychozi) {
    /* Pole nese totéž číslo jen v jiném zápisu (mezery, „.1“) — nic se nepřepisuje. */
    if (pdWebhookCisloKlic(cn) === pdWebhookCisloKlic(c) || (typeof G.cdKanon === 'function' && G.cdKanon(c) && G.cdKanon(cn) === G.cdKanon(c)))
      return { zapsat: false, hodnota: cn, duvod: '' };
    return { zapsat: false, hodnota: '', duvod: 'Číslo nabídky se do dealu nezapsalo: pole „Číslo nabídky (CN)“ už nese ' + cn
      + ' (webhook přepisuje jen prázdné pole nebo „CN-' + d + '“ — mez B289).' };
  }
  return { zapsat: true, hodnota: c, duvod: '' };
}

/* Odkaz do aplikace: <web>/?zakazka=<soubor> (src/ui/online_ui.js ho po
 * přihlášení otevře). Web = proměnná Netlify URL, jinak původ požadavku. */
export function pdWebhookOdkaz(soubor, req, env = process.env) {
  let zaklad = String((env && env.URL) || '').trim();
  if (!/^https?:\/\/[^\s/]+/i.test(zaklad)) { try { zaklad = new URL(req.url).origin; } catch (e) { zaklad = ''; } }
  zaklad = zaklad.replace(/\/+$/, '');
  return zaklad + '/?zakazka=' + encodeURIComponent(String(soubor));
}

/* LOG FUNKCE PO ZÁPISU ODKAZU (RA, J. V. 23. 11. 2026): jeden řádek do logu
 * funkce Netlify — dealId, akce, odkazDoDealu a varování. Dřív se důvod, proč
 * se odkaz do dealu nezapsal, nedal dohledat (odpověď webhooku čte jen
 * Pipedrive). Varování jsou naše texty (bez kontaktů a hodnot polí); řídicí
 * znaky pryč a každé zkrácené na 300 znaků, aby text chyby Pipedrive nemohl
 * řádek rozbít ani nafouknout. Žádný token, URL odkazu ani obsah kalkulace. */
export const PD_WEBHOOK_LOG_VAROVANI_MAX = 300;
/* #734: `autor` = výsledek dohledání autora nové kalkulace (pdWebhookAutor:
 * 'vlastnik' | 'nenalezen' | 'nejednoznacny' | 'bez-vlastnika' | 'bez-emailu'
 * | 'chyba'; '' = kalkulace se nezakládala) — jen stav, nikdy e-mail ani jméno. */
export function pdWebhookLogRadek(dealId, akce, odkazDoDealu, varovani, autor = '') {
  const cisty = (x, max) => String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, max);
  const r = { dealId: cisty(dealId, 20), akce: cisty(akce, 40), odkazDoDealu: cisty(odkazDoDealu, 40) };
  if (autor) r.autor = cisty(autor, 40);
  r.varovani = (Array.isArray(varovani) ? varovani : []).slice(0, 20).map((v) => cisty(v, PD_WEBHOOK_LOG_VAROVANI_MAX));
  return 'pd_webhook: ' + JSON.stringify(r);
}

/* ============================================================
 * AUTOR KALKULACE ZALOŽENÉ WEBHOOKEM = VLASTNÍK DEALU (#734, J. V. 23. 11. 2026)
 *
 * Kalkulace z Pipedrive se má obchodníkovi otevřít rovnou k úpravám (#728);
 * s autorem „pipedrive-webhook“ ji ale odemkne jen administrátor nebo vedoucí.
 * Při ZALOŽENÍ (jen tehdy — opakované doručení autora nemění) se proto
 * dohledá vlastník dealu: owner_id dealu (API v2; v1 user_id) → uživatel
 * Pipedrive (GET /api/v1/users, tentýž seznam jako zápis uživatelských polí)
 * → jeho e-mail → účet kalkulátoru se stejným e-mailem (úložiště `uzivatele`,
 * klíč = e-mail malými písmeny). Autorem je ten účet.
 *
 * Bez rozšíření práv: kdykoli to není jednoznačné, zůstane technický účet
 * PD_WEBHOOK_AUTOR (dnešní stav) a výsledek jde do logu funkce a do varování:
 *   bez-vlastnika   deal nemá vlastníka (owner_id),
 *   nenalezen       vlastník mezi uživateli Pipedrive není, nebo účet
 *                   kalkulátoru s jeho e-mailem neexistuje / je vypnutý,
 *   bez-emailu      uživatel Pipedrive nemá e-mail,
 *   nejednoznacny   víc uživatelů Pipedrive se stejným id nebo e-mailem,
 *                   nebo účet nese jiný e-mail než klíč,
 *   chyba           seznam uživatelů se nenačetl (výpadek, strop, token).
 * E-mail vlastníka se nikam nevrací (odpověď webhooku, log, protokol) —
 * zakázka ho nese jen jako `autor`, jako každá jiná zakázka.
 *
 * `nactiUzivatele()` → pole uživatelů Pipedrive (může vyhodit),
 * `ucet(emailMalymi)` → záznam účtu kalkulátoru nebo null.
 * Vrací { stav, autor?, autorJmeno? }.
 * ============================================================ */
export const PD_WEBHOOK_AUTOR_STAVY = ['vlastnik', 'nenalezen', 'bez-vlastnika', 'bez-emailu', 'nejednoznacny', 'chyba'];
export const PD_WEBHOOK_AUTOR_VAROVANI = {
  'bez-vlastnika': 'Deal nemá vlastníka',
  nenalezen: 'Vlastník dealu nemá v kalkulátoru aktivní účet se stejným e-mailem',
  'bez-emailu': 'Vlastník dealu nemá v Pipedrive e-mail',
  nejednoznacny: 'Vlastníka dealu nejde jednoznačně spárovat s účtem kalkulátoru',
  chyba: 'Seznam uživatelů Pipedrive se nenačetl',
};
export function pdWebhookVlastnikId(deal) {
  const d = deal || {};
  const x = d.owner_id != null && d.owner_id !== '' ? d.owner_id : d.user_id;
  const id = x && typeof x === 'object' ? x.id : x;
  return /^[1-9][0-9]{0,11}$/.test(String(id == null ? '' : id)) ? Number(id) : 0;
}
export async function pdWebhookAutor(deal, { nactiUzivatele, ucet } = {}) {
  const id = pdWebhookVlastnikId(deal);
  if (!id) return { stav: 'bez-vlastnika' };
  let lide;
  try { lide = await nactiUzivatele(); } catch (e) { return { stav: 'chyba' }; }
  if (!Array.isArray(lide)) return { stav: 'chyba' };
  const em = (u) => String((u && u.email) || '').trim().toLowerCase();
  const ja = lide.filter((u) => u && Number(u.id) === id);
  if (!ja.length) return { stav: 'nenalezen' };
  if (ja.length > 1) return { stav: 'nejednoznacny' };
  /* PV N1 (#752): vypnutý uživatel Pipedrive autorem kalkulace nebude. */
  if (ja[0].active_flag === false) return { stav: 'nenalezen' };
  const email = em(ja[0]);
  if (!email) return { stav: 'bez-emailu' };
  if (!/^[^\s@<>]+@[^\s@<>]+$/.test(email) || email === PD_WEBHOOK_AUTOR) return { stav: 'nenalezen' };
  if (lide.filter((u) => em(u) === email).length > 1) return { stav: 'nejednoznacny' };
  let u = null;
  try { u = typeof ucet === 'function' ? await ucet(email) : null; } catch (e) { return { stav: 'chyba' }; }
  if (!u || typeof u !== 'object' || u.aktivni === false) return { stav: 'nenalezen' };
  if (String(u.email || '').trim().toLowerCase() !== email) return { stav: 'nejednoznacny' };
  const jmeno = String(u.jmeno == null ? '' : u.jmeno).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  return { stav: 'vlastnik', autor: email, autorJmeno: jmeno };
}
