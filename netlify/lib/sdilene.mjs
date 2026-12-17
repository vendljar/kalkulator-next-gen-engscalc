/* Autor programu Jaroslav Vendl (2026) */
/* ============================================================
 * SDÍLENÝ ZÁKLAD SERVEROVÝCH FUNKCÍ (online databáze, 4. 8. 2026)
 *
 * Úložiště: Netlify Blobs (trvalé, per-site). Pro lokální testy v Node
 * se použije zásuvná náhrada (globalThis.__TEST_ULOZISTE) — stejné API.
 *
 * Přihlášení: e-mail + heslo. Hesla se ukládají VÝHRADNĚ jako scrypt otisk
 * (sůl + hash, vestavěné node:crypto — žádné závislosti). Relace je podepsaná
 * HMAC kódem (TAJEMSTVI_RELACE z prostředí Netlify) v HttpOnly cookie.
 * Reset hesla provádí administrátor (rozhodnutí 3. 8. 2026) — žádný e-mail.
 *
 * První administrátor: adresa je níž v konstantě ADMIN_EMAIL a NIKDE JINDE
 * (rozhodnutí 3. 8. 2026, jedno místo od 9. 8. 2026 — #95).
 * Účet vznikne prvním přihlášením s heslem z proměnné ADMIN_INIT_HESLO,
 * kterou si uživatel nastaví v Netlify (heslo nikdy neputuje přes konverzaci
 * ani repozitář); po založení účtu lze proměnnou smazat.
 * ============================================================ */
import { scryptSync, randomBytes, timingSafeEqual, createHmac, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

/* VERZE NASAZENÉHO SERVERU — z verze.txt přibalené ke všem funkcím
 * (netlify.toml: included_files). Čte ji /api/zdravi a od 22. 9. 2026 i razítko
 * ověření zmrazeného výsledku nové odeslané nabídky (B59, /api/zakazky). */
export function serverVerze() {
  for (const cesta of ['verze.txt', '../../verze.txt', new URL('../../verze.txt', import.meta.url).pathname]) {
    try { return readFileSync(cesta, 'utf8').trim(); } catch (e) { /* zkusí další */ }
  }
  return 'neznámá';
}

/* ADRESA HLAVNÍHO SPRÁVCE UŽ NENÍ V REPOZITÁŘI (16. 9. 2026).
 *
 * Repozitář je veřejně čitelný bez přihlášení. Adresa v konstantě tedy byla
 * zároveň osobní údaj vystavený komukoliv a návod, na který účet útočit —
 * zbývalo uhodnout heslo. Bere se proto z proměnné prostředí, kterou si
 * správce nastaví v Netlify (stejně jako TAJEMSTVI_RELACE a ADMIN_INIT_HESLO);
 * do repozitáře ani do konverzace nepatří.
 *
 * KDYŽ PROMĚNNÁ CHYBÍ, konstanta je prázdná. Přihlášení tím nepřestane
 * fungovat — existující účty se hlásí dál, protože se ověřují proti databázi.
 * Od 22. 9. 2026 se ale zastaví SPRÁVA UŽIVATELŮ a OBNOVA ZE ZÁLOHY, viz
 * `bezHlavnihoUctu()` níž.
 *
 * Porovnává se v malých písmenech a bez okrajových mezer: adresa zapsaná
 * v Netlify s velkým písmenem by jinak vyrobila „hlavní účet, který jím
 * není". */
export const ADMIN_EMAIL = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
export const ROLE = ['Obchodník', 'Vedoucí', 'Administrátor'];

/* CHRÁNĚNÉ CESTY SE BEZ ADRESY HLAVNÍHO ÚČTU NEOBSLUHUJÍ
 * (bezpečnostní audit 22. 9. 2026, nález B54).
 *
 * Do 22. 9. byla nenastavená proměnná TICHÉ OSLABENÍ: všechny ochrany
 * hlavního účtu jsou psané jako `email === ADMIN_EMAIL`, a proti prázdné
 * konstantě se nerovná žádná skutečná adresa. Vedlejší správce tedy směl
 * hlavnímu účtu změnit roli, vypnout ho, smazat ho, resetovat mu heslo
 * i přepsat jeho podpis — a nikde se nic neozvalo. Že to hlásí /api/zdravi,
 * je málo: hlášení si někdo musí přečíst, kdežto tohle platí hned.
 *
 * Správně je to odmítnout: 503 (dočasně nedostupné) je poctivější než 403,
 * protože chyba není na straně volajícího, ale v nastavení webu. Přihlášení
 * a změna VLASTNÍHO hesla zůstávají funkční schválně — bez nich by se
 * závada nedala opravit zevnitř.
 *
 * Ptáme se na konstantu I na živou proměnnou prostředí. Konstanta je ta
 * hodnota, na které ochrany opravdu stojí (čte se jednou při načtení
 * modulu); živá proměnná dovolí ověřit chování testem v témže procesu.
 * Odmítne se, když je prázdná kterákoli z nich — tedy přísněji z obou. */
/* Je adresa hlavního účtu nastavená? (23. 9. 2026, #278 + nález B57)
 * Stejná podmínka jako v `bezHlavnihoUctu()`, jen jako ano/ne. Do 23. 9. ji
 * hlásilo anonymní /api/zdravi komukoli na internetu; teď ji dostane jen
 * přihlášený ADMINISTRÁTOR v /api/ja a v odpovědi na přihlášení — a aplikace
 * mu ji ukáže v Nastavení → Uživatelé. Ostatním do ní nic není. */
export function spravceNastaven() {
  return !!ADMIN_EMAIL && String(process.env.ADMIN_EMAIL || '').trim() !== '';
}

export function bezHlavnihoUctu() {
  if (ADMIN_EMAIL && String(process.env.ADMIN_EMAIL || '').trim() !== '') return null;
  return json({ ok: false, chyba: 'Server nemá nastavenou adresu hlavního administrátorského '
    + 'účtu, takže ochrany toho účtu neplatí. Správa uživatelů a obnova ze zálohy jsou proto '
    + 'zastavené. Doplňte proměnnou ADMIN_EMAIL v nastavení webu a zkuste to znovu.' }, 503);
}

/* ---------- úložiště ---------- */
export async function uloziste(nazev) {
  if (globalThis.__TEST_ULOZISTE) return globalThis.__TEST_ULOZISTE(nazev);
  const { getStore } = await import('@netlify/blobs');
  /* consistency: 'strong' je NUTNÉ. Výchozí režim Blobs je „eventual" —
   * čtení hned po zápisu smí vrátit starý stav. V praxi (4. 8. 2026 večer):
   * administrátor založil účet, seznam načtený hned nato ho nenesl a
   * v obrazovce to vypadalo, že se účet nezaložil. Silná konzistence
   * platí pro všechna úložiště: účty, ceník, zakázky i zálohy. */
  const s = getStore({ name: nazev, consistency: 'strong' });
  return {
    async cti(klic) { return await s.get(klic, { type: 'json' }); },
    async zapis(klic, hodnota) { await s.setJSON(klic, hodnota); },
    /* Binární záznam (#523 Z2: části otisku komprimované gzip). Vrací
     * Buffer nebo null. JSON v base64 by úsporu u příloh snědl. */
    async ctiBin(klic) { const b = await s.get(klic, { type: 'arrayBuffer' }); return b == null ? null : Buffer.from(b); },
    async zapisBin(klic, data) { await s.set(klic, data); },
    async seznam(prefix) {
      const { blobs } = await s.list(prefix ? { prefix } : {});
      return blobs.map(b => b.key);
    },
    /* mazání potřebuje jen retence analytiky (dny starší 24 měsíců) */
    async smaz(klic) { await s.delete(klic); },
  };
}

/* HROMADNÉ ČTENÍ ZÁZNAMŮ (revize ZK R2, 24. 11. 2026). Blobs nemá čtení víc
 * klíčů naráz; po jednom za sebou je u stovek karet zákazníků (po hromadném
 * naplnění ze zakázek) zbytečně pomalé. Tady se čtou souběžně po dávkách
 * `soubeh` — pořadí výsledku = pořadí klíčů, chybějící záznam = null. */
export async function ctiVsechny(s, klice, soubeh = 16) {
  const out = new Array(klice.length);
  for (let i = 0; i < klice.length; i += soubeh) {
    const kus = await Promise.all(klice.slice(i, i + soubeh).map((k) => s.cti(k)));
    kus.forEach((v, j) => { out[i + j] = v; });
  }
  return out;
}

/* VÝHRADNÍ ÚSEK NAD KLÍČEM (B158, audit 25, 16. 10. 2026). Počítadlo je
 * čtení–změna–zápis a Blobs atomický inkrement nemá (viz B4 níž). Souběžné
 * požadavky v téže instanci funkce se proto řadí za sebe: každý další čeká,
 * až předchozí dočte a zapíše. Řetěz se po doběhnutí uklidí, chyba jednoho
 * úseku neblokuje další. Mez: dvě různé instance funkce (studený start pod
 * náporem) se navzájem nevidí — viz BEZPECNOST_MEZE.md (B158). */
const VYHRADNE_FRONTY = new Map();
export async function vyhradne(klic, fn) {
  const pred = VYHRADNE_FRONTY.get(klic) || Promise.resolve();
  let uvolni;
  const muj = new Promise(r => { uvolni = r; });
  const konec = pred.then(() => muj);
  VYHRADNE_FRONTY.set(klic, konec);
  await pred;
  try { return await fn(); }
  finally {
    uvolni();
    if (VYHRADNE_FRONTY.get(klic) === konec) VYHRADNE_FRONTY.delete(klic);
  }
}

/* ---------- tvar e-mailu a hesla (audit 22. 8. 2026, B16) ----------
 * E-mail je klíč záznamu účtu i počítadla pokusů — bez omezení by kdokoli
 * zakládal kilobajtové klíče. Heslo: minimum 8 znaků zůstává (zadání 3. 8.),
 * strop 200 znaků brání tomu, aby scrypt mlel megabajtový vstup. Kontrola
 * stojí na jednom místě pro přihlášení i všechny tři cesty změny hesla. */
export const EMAIL_MAX = 254;
export const HESLO_MIN = 8;
export const HESLO_MAX = 200;
export const HESLO_PRAVIDLO = 'Heslo musí mít aspoň ' + HESLO_MIN + ' a nejvýš ' + HESLO_MAX + ' znaků.';
export function emailPlatny(email) {
  const e = String(email == null ? '' : email);
  /* B260 (audit 20. 11., #909 / #927 SA6): bez řídicích znaků a znaků nulové šířky
   * (dva účty by jinak vypadaly stejně). */
  if (/[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/.test(e)) return false;
  return e.length > 0 && e.length <= EMAIL_MAX && /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(e);
}
export function hesloPlatne(heslo) {
  const h = String(heslo == null ? '' : heslo);
  return h.length >= HESLO_MIN && h.length <= HESLO_MAX;
}

/* ---------- hesla (scrypt) ---------- */
export function otiskHesla(heslo) {
  const sul = randomBytes(16).toString('hex');
  const hash = scryptSync(String(heslo), sul, 64).toString('hex');
  return sul + ':' + hash;
}
export function hesloSedi(heslo, ulozene) {
  try {
    const [sul, hash] = String(ulozene).split(':');
    const b = scryptSync(String(heslo), sul, 64);
    return timingSafeEqual(Buffer.from(hash, 'hex'), b);
  } catch (e) { return false; }
}

/* Porovnání dvou tajných textů v konstantním čase (B42, B107 — 13. 10. 2026).
 * Obojí se nejdřív zahashuje, takže ani délka správné hodnoty z času odpovědi
 * nevyteče; `===` končí na prvním rozdílném znaku. Prázdné nikdy nesedí. */
export function tajneShodne(a, b) {
  const x = String(a == null ? '' : a), y = String(b == null ? '' : b);
  if (!x || !y) return false;
  const h = (t) => createHash('sha256').update(t, 'utf8').digest();
  return timingSafeEqual(h(x), h(y));
}

/* ---------- zástupný otisk pro neexistující účty (#93, 9. 8. 2026) ----------
 *
 * Hláška „Nesprávný e-mail nebo heslo." schválně neříká, co z toho bylo
 * špatně. Prozradil to ale ČAS odpovědi: u neznámé adresy se scrypt vůbec
 * nepočítal a odpověď přišla o desítky milisekund dřív než u existujícího
 * účtu se špatným heslem. Kdo měří, přečte si z toho seznam našich adres.
 *
 * Proti tomu se u neznámého účtu počítá scrypt proti tomuhle zástupnému
 * otisku. Výsledek se zahodí — jde jen o to, aby obě větve stály stejně
 * práce. Otisk vzniká z náhodných dat při startu funkce, takže se proti
 * němu nedá nic „uhodnout". */
export const FALESNY_OTISK = otiskHesla(randomBytes(24).toString('hex'));

/* ---------- brzda proti hádání hesel (#92, 9. 8. 2026) ----------
 *
 * Zamknout účet po N pokusech je zbraň, kterou lze obrátit proti majiteli:
 * stačí, aby někdo cizí zkoušel hesla k účtu administrátora, a ten se ten
 * den nepřihlásí vůbec — a není nikdo, kdo by mu účet odemkl.
 *
 * Proto brzda nikdy nebrání SPRÁVNÉMU heslu. Heslo se ověřuje vždycky jako
 * první a když sedí, uživatel jde dovnitř bez ohledu na počítadlo (a
 * počítadlo se přitom vynuluje). Zdržují a odmítají se jen špatná hesla:
 * od třetího neúspěchu roste zpoždění odpovědi, po desátém se další pokusy
 * odmítají s 429 po dobu okna. Útočník tím ztratí rychlost, majitel nic.
 *
 * Počítadlo je vedené na e-mail — i na takový, který v databázi není.
 * Kdyby se počítaly jen existující účty, prozradila by brzda sama, které
 * adresy u nás jsou (a zahodila by tím opravu #93). */
export const POKUSY_ULOZISTE = 'pokusy';
export const POKUSY_MAX = 10;
export const POKUSY_OKNO_MS = 15 * 60 * 1000;

/* Zpoždění v milisekundách podle počtu neúspěchů za sebou. Do dvou pokusů
 * se nečeká vůbec — překlep v hesle je běžná věc a trestat ho čekáním by
 * jen otravovalo. Strop dvě vteřiny je kompromis: hádání zpomalí na
 * nepoužitelnou míru, a přitom se funkce nevejde do časového limitu. */
export function zpozdeniMs(neuspechu) {
  if (!(neuspechu > 2)) return 0;
  return Math.min((neuspechu - 2) * 250, 2000);
}

/* V testech se nečeká — sada by jinak běžela o minuty déle. Že se na
 * zpoždění opravdu čeká, hlídá statická kontrola v test_prava.mjs. */
export function pockej(ms) {
  if (!ms || globalThis.__TEST_ULOZISTE) return Promise.resolve();
  return new Promise((hotovo) => setTimeout(hotovo, ms));
}

/* JMENNÉ PROSTORY POČÍTADEL (B97, 29. 9. 2026). Počítadlo e-mailu mělo za
 * klíč e-mail malými písmeny BEZ předpony, počítadlo adresy „ip:<adresa>"
 * nebo „ip6:<prefix>::/64" — obojí v tomtéž úložišti „pokusy". Anonym, který
 * se 61× „přihlásil" e-mailem „ip:198.51.100.55", tak zvedl počítadlo ADRESY
 * cizího člověka a ten dostal 429 i se správným heslem (od B75 se limit
 * adresy rozhoduje před ověřením hesla). E-mailový klíč proto nese předponu
 * „e:" a obě rodiny klíčů se nikdy nepotkají. Migrace není potřeba:
 * počítadla žijí jen čtvrt hodiny (POKUSY_OKNO_MS), starý klíč bez předpony
 * sám vyprší. Funkce …Klic pracují se syrovým klíčem úložiště, e-mailové
 * funkce (pokusyStav/Neuspech/Reset) klíč skládají samy. */
function pokusyKlic(email) { return 'e:' + String(email || '').trim().toLowerCase(); }

async function pokusyStavKlic(klic) {
  const s = await uloziste(POKUSY_ULOZISTE);
  const z = await s.cti(klic);
  /* Po uplynutí okna se počítadlo zapomíná. Bez toho by se neúspěchy
   * sčítaly napříč měsíci a člověk, který si jednou za čas splete heslo,
   * by se jednoho dne bez příčiny nepřihlásil. */
  if (!z || (Date.now() - (z.posledni || 0)) > POKUSY_OKNO_MS) return { n: 0, posledni: 0 };
  return { n: z.n || 0, posledni: z.posledni || 0 };
}
/* SOUBĚH POČÍTADLA (B233, audit 20. 11. 2026). Čtení–změna–zápis bez zámku:
 * vlna 400 souběžných pokusů z jedné adresy přečetla nulu a limit 60/15 min
 * obešla (ověřeno 400 hesel). Netlify Blobs v nasazené verzi (8.2.0) nemá
 * podmíněný zápis ani atomický inkrement, proto se změny počítadla řadí za
 * sebe výhradním úsekem nad klíčem (vyhradne, vzor B158): každý další pokus
 * čte až zápis předchozího. Mez: dvě různé instance funkce se navzájem
 * nevidí (BEZPECNOST_MEZE.md, B233) — úplná oprava chce podmíněný zápis
 * (novější @netlify/blobs, roadmapa). */
const POKUSY_FRONTA = 'pokusy:';
async function pokusyNeuspechKlic(klic) {
  return vyhradne(POKUSY_FRONTA + klic, async () => {
    const s = await uloziste(POKUSY_ULOZISTE);
    const z = { n: (await pokusyStavKlic(klic)).n + 1, posledni: Date.now() };
    await s.zapis(klic, z);
    return z;
  });
}
export async function pokusyResetKlic(klic) {
  return vyhradne(POKUSY_FRONTA + klic, async () => {
    const s = await uloziste(POKUSY_ULOZISTE);
    await s.zapis(klic, { n: 0, posledni: 0 });
  });
}

export async function pokusyStav(email) { return pokusyStavKlic(pokusyKlic(email)); }
export async function pokusyNeuspech(email) { return pokusyNeuspechKlic(pokusyKlic(email)); }

/* ---------- souběh a druhý limit na adresu (audit 22. 8. 2026, nález B4) ----
 *
 * Počítadlo výš je čtení–změna–zápis. Padesát požadavků najednou přečte
 * nulu, všechny zapíšou jedničku a žádný nečeká — limit 10 pokusů platil jen
 * pro útočníka, který posílá hesla popořadě. Dvě opatření:
 *
 * 1) ZÁPIS PŘED OVĚŘENÍM. Pokus se započítá hned při příchodu (pokusyZacatek),
 *    ne až po výpočtu scryptu — okno souběhu se zúží z desítek milisekund
 *    na dobu jednoho zápisu do Blobs. Správné heslo počítadlo vynuluje, takže
 *    majiteli účtu se nic nemění (zásada #92 platí dál).
 * 2) DRUHÉ POČÍTADLO NA ADRESU (x-nf-client-connection-ip). Útočník, který
 *    zkouší jedno heslo na sto e-mailů, na počítadle e-mailu nikdy nenaroste;
 *    na adrese ano. Strop je vyšší (kancelář sdílí adresu) a opět NIKDY
 *    nebrání správnému heslu — jen zdržuje a odmítá špatná.
 *
 * Netlify Blobs neumí atomický inkrement; podmíněný zápis (etag) by tu
 * byl správně, ale náhrada pro testy ho nemá a ostrý běh by se nedal v cloudu
 * ověřit. Zůstává jako otevřená část nálezu B4 pro lokální ověření. */
export const POKUSY_IP_MAX = 60;
/* KLÍČ POČÍTADLA ADRESY (B75, hloubkový test 24. 9. 2026). Do té doby se
 * počítala doslovná adresa. U IPv6 má ale jeden připojený stroj běžně celý
 * blok /64 (2^64 adres) a útočník by každý pokus poslal z jiné — počítadlo
 * adresy by nikdy nenarostlo. IPv6 se proto klíčuje po /64 (prvních 64 bitů),
 * IPv4 celá; adresa IPv4 zapsaná jako IPv6 (::ffff:1.2.3.4) je IPv4. */
export function pokusyIpKlic(ip) {
  const a = String(ip || '').trim().slice(0, 64);
  if (a.indexOf(':') < 0) return 'ip:' + a;
  const v4 = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(a);
  if (v4) return 'ip:' + v4[1];
  return 'ip6:' + ipv6Prefix64(a);
}
/* Prvních 64 bitů IPv6 jako čtyři skupiny bez úvodních nul; neplatný zápis
 * se vrátí, jak je (počítá se aspoň doslova). */
export function ipv6Prefix64(a) {
  const bezZony = String(a || '').split('%')[0].toLowerCase();
  const casti = bezZony.split('::');
  if (casti.length > 2) return bezZony;
  const hlava = casti[0] ? casti[0].split(':') : [];
  const ocas = casti.length === 2 && casti[1] ? casti[1].split(':') : [];
  const chybi = 8 - hlava.length - ocas.length;
  if (chybi < 0 || (casti.length === 1 && chybi !== 0)) return bezZony;
  const skupiny = hlava.concat(Array(Math.max(chybi, 0)).fill('0'), ocas);
  if (skupiny.length !== 8 || skupiny.some(g => !/^[0-9a-f]{1,4}$/.test(g))) return bezZony;
  return skupiny.slice(0, 4).map(g => g.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}
export function adresaKlienta(req) {
  try {
    return (req.headers.get('x-nf-client-connection-ip')
      || (req.headers.get('x-forwarded-for') || '').split(',')[0] || '').trim();
  } catch (e) { return ''; }
}
/* Započítá pokus pro e-mail i adresu a vrátí stav obou. E-mail neplatného
 * tvaru (B97) žádné e-mailové počítadlo nezakládá ani nezvedá — takový účet
 * neexistuje (emailPlatny hlídá založení) a obří nebo podvržený klíč nemá co
 * dělat v úložišti. Počítadlo ADRESY se ale započítá vždy, jinak by šlo
 * hádat bez brzdy. Odpověď volajícího zůstává stejná jako u špatného hesla. */
export async function pokusyZacatek(email, ip) {
  const z = emailPlatny(email) ? await pokusyNeuspech(email) : { n: 0, posledni: 0 };
  let a = { n: 0, posledni: 0 };
  if (ip) a = await pokusyNeuspechKlic(pokusyIpKlic(ip));
  return { email: z, adresa: a };
}
/* Je adresa nad limitem? Rozhoduje se PŘED ověřením hesla (B75): kdo z jedné
 * adresy vyčerpal limit, dostane 429 bez počítání scryptu. Není to zámek
 * účtu — majitel se přihlásí odjinud, počítadlo za čtvrt hodiny vyprší. */
export function pokusyAdresaNadLimit(pokusy) {
  return !!(pokusy && pokusy.adresa && pokusy.adresa.n > POKUSY_IP_MAX);
}
/* ÚSPĚCH NULUJE POČÍTADLO E-MAILU, ADRESE JEN VRÁTÍ TENHLE POKUS (B75).
 * Do 25. 9. 2026 úspěšné přihlášení vynulovalo i počítadlo adresy — útočník
 * s jedním vlastním účtem tak mezi hádáním cizích hesel jednou za čas
 * přihlásil sebe a limit adresy nikdy nenarostl. Teď se úspěch na adrese
 * jen nepočítá jako neúspěch; cizí neúspěchy z téže adresy zůstávají. */
export async function pokusyUspech(email, ip) {
  await pokusyReset(email);
  if (ip) await pokusyUber(pokusyIpKlic(ip));
}
export async function pokusyUber(klic) {
  return vyhradne(POKUSY_FRONTA + klic, async () => {   // B233
    const s = await uloziste(POKUSY_ULOZISTE);
    const z = await pokusyStavKlic(klic);
    await s.zapis(klic, { n: Math.max(0, z.n - 1), posledni: z.posledni || Date.now() });
  });
}

export async function pokusyReset(email) { return pokusyResetKlic(pokusyKlic(email)); }

/* ---------- relace (HMAC cookie) ---------- */
function tajemstvi() {
  const t = process.env.TAJEMSTVI_RELACE;
  if (!t || t.length < 16)
    throw new Error('Chybí proměnná prostředí TAJEMSTVI_RELACE (min. 16 znaků). '
      + 'Nastav ji v Netlify: Site configuration → Environment variables.');
  return t;
}
/* Do podpisu vstupuje i JMÉNO PROSTŘEDÍ (21. 8. 2026). Kdyby testovací web
 * dostal omylem stejné TAJEMSTVI_RELACE jako ostrý, platila by cookie
 * z testu i v ostré aplikaci — a přihlášení do sandboxu by byl klíč
 * k ostrým datům. Takhle je podpis pro každé prostředí jiný, i když je
 * tajemství stejné.
 *
 * OSTRÝ PROVOZ SE NEMĚNÍ: bez proměnné PROSTREDI se podepisuje přesně jako
 * dosud, takže tímhle nasazením nikomu nevyprší přihlášení. Přidává se
 * jen tam, kde je PROSTREDI vyplněné (tedy na testovacím webu). */
function prostrediPodpisu() {
  return String(process.env.PROSTREDI || '').trim().toLowerCase();
}
function podpis(data) {
  const p = prostrediPodpisu();
  return createHmac('sha256', tajemstvi()).update(p ? (p + '|' + data) : data).digest('base64url');
}

/* Relace nese i VERZI HESLA účtu (audit 22. 8. 2026, nález B6). Do té doby
 * byla relace čistě podepsaný lístek na 12 hodin: změna hesla, reset správcem
 * ani odhlášení ukradenou cookie nezneplatnily — útočník s cookie pracoval
 * dál až do vypršení. Teď každá změna hesla zvedne `hesloVerze` v účtu
 * a vyzadujRoli odmítne relaci s jinou verzí. Účty i cookie bez pole mají
 * verzi 0, takže nasazení nikoho neodhlásí. */
export function hesloVerzeUctu(ucet) { return (ucet && +ucet.hesloVerze) || 0; }
export function relaceVytvor(email, role, hesloVerze) {
  const telo = Buffer.from(JSON.stringify({ email, role, hv: +hesloVerze || 0,
    exp: Date.now() + 12 * 3600 * 1000 })).toString('base64url');
  return telo + '.' + podpis(telo);
}
export function relaceCookie(ucet) {
  return 'relace=' + relaceVytvor(ucet.email, ucet.role, hesloVerzeUctu(ucet))
    + '; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=43200';
}
export function relaceOver(cookieHlavicka) {
  const m = /(?:^|;\s*)relace=([^;]+)/.exec(cookieHlavicka || '');
  if (!m) return null;
  const [telo, pod] = m[1].split('.');
  if (!telo || !pod) return null;
  /* Porovnání podpisu v konstantním čase (audit 22. 8. 2026, B22) — stejně
   * jako u hesla. Přes síť je rozdíl neměřitelný, ale je to jeden řádek. */
  const a = Buffer.from(podpis(telo)), b = Buffer.from(pod);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const r = JSON.parse(Buffer.from(telo, 'base64url').toString());
    return (r.exp > Date.now()) ? r : null;
  } catch (e) { return null; }
}

/* ---------- pomůcky pro funkce ---------- */
/* Hlavičky odpovědí API (SEC-I1, #514, audit S1 23. 10. 2026): `no-store`
 * a `nosniff` stojí v netlify.toml pro /api/*, jenže vlastní hlavičky Netlify
 * se na odpovědi funkcí s `config.path` uplatnit nemusí — odpověď s účty,
 * zakázkami či zálohou by mohla zůstat v mezipaměti. Proto je nese každá
 * odpověď sama; volající je smí přebít (`hlavicky`).
 * Ze stejného důvodu nese odpověď i CSP a Referrer-Policy (SEC-Z2, #521, živý
 * test S2 26. 10. 2026): odpovědi jsou jen JSON, takže `default-src 'none'`
 * nic nerozbije — prohlížeč jen nic nespustí, kdyby se odpověď otevřela jako
 * stránka, a `frame-ancestors 'none'` ji nedovolí vložit do rámu. */
export const JSON_HLAVICKY = Object.freeze({ 'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'Referrer-Policy': 'no-referrer' });
export function json(data, status = 200, hlavicky = {}) {
  return new Response(JSON.stringify(data), { status,
    headers: { ...JSON_HLAVICKY, ...hlavicky } });
}
/* KLÍČ ZÁZNAMU Z ADRESY (SEC-I4, #514, audit S1 23. 10. 2026). `soubor`
 * a `klic` z URL šly do úložiště bez kontroly tvaru (na rozdíl od pd_stav).
 * Dnes bez dopadu, ale klíč s lomítkem by sáhl mimo `z/…`. Přísný tvar
 * z uloKlicSouboru se tu NEPOUŽÍVÁ: obnova ze zálohy zapisuje klíče
 * v původním znění (do 200 znaků) a takové zakázky musí jít dál otevřít
 * i smazat. Odmítá se jen lomítko, řídicí znaky a nadměrná délka. */
export const KLIC_Z_ADRESY_MAX = 200;
export function klicZAdresyPlatny(k) {
  return typeof k === 'string' && k.length > 0 && k.length <= KLIC_Z_ADRESY_MAX
    && !/[\/\\\u0000-\u001f\u007f]/.test(k);
}

/* TEXTOVÁ POLE TĚLA (SEC-N1, #514, audit S1 23. 10. 2026). Objekt typu
 * `{"toString":1}` v poli, které server převádí `String(…)`, shodil funkci
 * na HTTP 500 („Cannot convert object to primitive value"). Data se nezměnila,
 * ale 500 je špatná odpověď na vadný vstup (třída K5-S1/K7-S4). Pole, která
 * jsou text (nebo číslo), proto nesmí nést objekt ani pole → 400. */
export function textovaPoleChyba(t, klice) {
  for (const k of klice) {
    const v = t ? t[k] : undefined;
    if (v !== null && typeof v === 'object')
      return json({ ok: false, chyba: 'Pole „' + k + '" musí být text.' }, 400);
  }
  return null;
}
/* HLOUBKA VNOŘENÍ TĚLA (SEC-M2, #542, security test SEC-M 28. 10. 2026).
 * Tělo `{"zakazka":[[[…10 000 úrovní…]]]}` má jen 20 kB, JSON.parse ho
 * přečte, ale rekurzivní JSON.stringify (strop velikosti zakázky, náhled
 * obnovy, program) spadne na „Maximum call stack size exceeded" → 500 —
 * a stačil k tomu přihlášený obchodník. Hloubka se proto měří hned po
 * přečtení, BEZ rekurze (zásobník polí), a nad stropem → 400. Skutečná data
 * mají řádově do 15 úrovní (zakázka → varianty → zadání → řádky); záloha
 * v obnově přidá 3. 64 je pojistka, ne provozní hranice. */
export const TELO_HLOUBKA_MAX = 64;
export function hloubkaTela(h, max = TELO_HLOUBKA_MAX) {
  const zasobnik = [[h, 0]];
  let nejvic = 0;
  while (zasobnik.length) {
    const [v, d] = zasobnik.pop();
    if (v === null || typeof v !== 'object') continue;
    if (d + 1 > nejvic) nejvic = d + 1;
    if (nejvic > max) return nejvic;
    for (const k in v) if (Object.prototype.hasOwnProperty.call(v, k)) zasobnik.push([v[k], d + 1]);
  }
  return nejvic;
}
export function hloubkaChyba(t, max = TELO_HLOUBKA_MAX) {
  return hloubkaTela(t, max) > max
    ? json({ ok: false, chyba: 'Vstup má příliš hluboké vnoření (nejvýš ' + max + ' úrovní).' }, 400)
    : null;
}
/* Adresa webu, na kterém funkce právě běží — z hlavičky požadavku, ne
 * z konstanty: tentýž kód obsluhuje engscalc.netlify.app i sesterský
 * schaftscalc a případný testovací web. Za proxy Netlify je původní jméno
 * v X-Forwarded-Host. Prázdný řetězec = hlavička chybí (testy, curl). */
export function hostitel(req) {
  return String(req.headers.get('x-forwarded-host') || req.headers.get('host') || '').toLowerCase();
}
/* Kontrola původu požadavku (audit 22. 8. 2026, B17). Ochrana proti CSRF
 * stojí na SameSite=Lax; tohle je druhá vrstva: je-li v požadavku hlavička
 * Origin (prohlížeč ji u POST/DELETE posílá vždy), musí odpovídat Host.
 * Bez Origin (starší klienti, testy, curl) se nic neodmítá — chybějící
 * hlavička není útok, cizí hlavička ano. */
export function cizihoPuvodu(req) {
  try {
    const origin = req.headers.get('origin');
    if (!origin || origin === 'null') return false;
    const host = hostitel(req);
    if (!host) return false;
    return new URL(origin).host.toLowerCase() !== host;
  } catch (e) { return true; }
}
/* ZÁPIS MIMO APLIKACI (B159, audit 25, 16. 10. 2026). `cizihoPuvodu`
 * propouští `Origin: null` (sandboxovaný rámec, stránka data:) a nehlídá typ
 * těla — `text/plain` je „jednoduchý" požadavek, který cizí stránka pošle
 * bez preflightu. U zápisů tak bránila jen SameSite=Lax. Prohlížeč posílá
 * Origin u každého POST/DELETE; aplikace (onlineApi) posílá tělo vždy jako
 * JSON a DELETE bez těla. S hlavičkou Origin se proto odmítne „null" a tělo,
 * které má jiný typ než application/json. Bez Origin (curl, testy) se nic
 * neodmítá — stejná zásada jako u B17. Přihlášení a odhlášení mají vlastní
 * kontrolu (B78). */
export function zapisMimoAplikaci(req) {
  try {
    const origin = req.headers.get('origin');
    if (!origin) return false;
    if (origin === 'null') return true;
    const ct = String(req.headers.get('content-type') || '').trim().toLowerCase();
    if (ct && !/^application\/json\s*(;|$)/.test(ct)) return true;
    return false;
  } catch (e) { return true; }
}
export async function prihlaseny(req) {
  /* Mutující požadavek z cizího původu se nepovažuje za přihlášený (B17),
   * ani zápis z `Origin: null` nebo s tělem, které není JSON (B159). */
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD'
      && (cizihoPuvodu(req) || zapisMimoAplikaci(req))) return null;
  return relaceOver(req.headers.get('cookie'));
}

/* ---------- profil obchodního technika (5. 8. 2026, #145) ----------
 *
 * Účet nese vedle přihlašovacích údajů i to, čím se podepisuje pod cenovou
 * nabídkou: titul před jménem, funkci, telefon a sken podpisu s razítkem.
 * Do šablony pak jde ten, kdo nabídku opravdu dělal, a ne jméno kolegy
 * zapečené v dokumentu.
 *
 * `profilZUctu` je jediné místo, kde se rozhoduje, co o účtu smí ven.
 * Kdyby si každá funkce skládala odpověď po svém, dřív nebo později by
 * jedna z nich poslala do prohlížeče i `heslo` (scrypt otisk). Takhle
 * se vypisují políčka jmenovitě a nic navíc neprojde. */
/* Razítko „jméno <e-mail>" pod zámkem a odemčením (B95, #347, 15. 10. 2026).
 * Ostré závorky se ze jména odstraní — jméno „Jan <reditel@…>" by jinak
 * napodobilo cizí razítko. Ukládání jména je čistí taky (uzivatele.mjs);
 * tady jde o účty z doby před opravou. Pravý e-mail je vždy na konci. */
export function razitkoKdo(relace) {
  const r = relace || {};
  const jmeno = String(r.jmeno == null ? '' : r.jmeno).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  return jmeno ? jmeno + ' <' + r.email + '>' : r.email;
}

export function profilZUctu(ucet) {
  const u = ucet || {};
  return {
    email: u.email || '',
    jmeno: u.jmeno || '',
    titul: u.titul || '',
    funkce: u.funkce || '',
    telefon: u.telefon || '',
    role: u.role || '',
  };
}

/* Podpis se ukládá stranou účtu (úložiště „podpisy"), ne do záznamu účtu.
 * Sken bývá pár set kilobajtů; kdyby seděl v účtu, tahal by se s ním při
 * KAŽDÉM požadavku (vyzadujRoli čte účet pokaždé) a seznam kolegů pro
 * administrátora by z pár řádků tabulky narostl na megabajty. */
export const PODPIS_ULOZISTE = 'podpisy';
/* Kniha smazaných účtů (functions/uzivatele.mjs, akce 'smaz'). Od 9. 9. 2026
 * ji čte i obnova (B30): účet, který někdo vědomě smazal, se z otisku neoživí. */
export const SMAZANI_ULOZISTE = 'smazani';

/* Strop na velikost. 900 000 znaků zápisu base64 je zhruba 660 kB obrázku —
 * na sken podpisu a razítka bohatě stačí a Blobs ani Word to netrápí.
 * Bez stropu by stačilo nahrát fotku z mobilu a v každé nabídce by se
 * vozilo několik megabajtů. */
export const PODPIS_MAX = 900000;

/* Přijímá se JEN datový zápis PNG nebo JPEG.
 *
 * Proč ne SVG: vypadá to jako obrázek, ale je to XML, které umí nést skript.
 * Podpis zobrazujeme v aplikaci a chystáme se ho vkládat do .docx — formát,
 * který může něco spustit, do téhle cesty nepatří. Word ho ve výsledku
 * stejně neumí vložit jako obrázek.
 *
 * Proč ne odkaz (https://…): dokument musí být soběstačný. Nabídka putuje
 * e-mailem zákazníkovi; obrázek stažený z internetu by se u něj nemusel
 * zobrazit vůbec, a přitom by prozradil, kdy si nabídku otevřel. */
export function podpisZkontroluj(obrazek) {
  const s = String(obrazek == null ? '' : obrazek).trim();
  if (!s) return { ok: true, obrazek: '' };          // prázdno = podpis odebrat
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(s);
  if (!m) return { ok: false,
    chyba: 'Podpis musí být obrázek PNG nebo JPEG nahraný ze souboru. '
         + 'Odkaz na obrázek ani formát SVG přijmout nejde.' };
  if (s.length > PODPIS_MAX) return { ok: false,
    chyba: 'Obrázek je příliš velký (' + Math.round(s.length / 1024) + ' kB). '
         + 'Zmenšete ho zhruba pod 600 kB — na podpis s razítkem to stačí.' };
  return { ok: true, obrazek: s };
}

export async function podpisCti(email) {
  try {
    const z = await (await uloziste(PODPIS_ULOZISTE)).cti(String(email || '').toLowerCase());
    return (z && z.obrazek) || '';
  } catch (e) { return ''; }
}

/* ZMRAZENÝ PODPIS ODESLANÉ NABÍDKY (#665, RJ, rozhodnutí J. V. 22. 11. 2026).
 * Dotisk odeslané nabídky kolegou nese jméno PŮVODNÍHO zpracovatele ze snímku
 * zámku — a teď i jeho sken podpisu. Sken (až ~660 kB) do zakázky nepatří
 * (strop 4 MB, každé uložení by ho vozilo), proto:
 *   – při prvním přijetí zámku se podpis přihlášeného zkopíruje do úložiště
 *     podpisů pod klíč `zamek/<otisk>` (otisk = prvních 32 hex SHA-256 obrázku;
 *     stejný sken = jedna kopie), snímek zámku nese jen `podpisOtisk`;
 *   – kopie se nemění ani nemaže (pozdější výměna či smazání podpisu v účtu
 *     odeslanou nabídku nezmění); jde se zálohou a obnovou jako ostatní podpisy;
 *   – vydá ji jen GET /api/zakazky?soubor=…&podpisZamku=<varianta> té zakázky. */
export const PODPIS_ZAMKU_PREDPONA = 'zamek/';
const OTISK_PODPISU = /^[0-9a-f]{32}$/;
export function podpisOtisk(obrazek) {
  return createHash('sha256').update(String(obrazek || '')).digest('hex').slice(0, 32);
}
/* Nese uložení nový zámek? → { otisk, zapis() } s podpisem přihlášeného, jinak null. */
export async function podpisZamkuPriprav(stara, zak, relace, uzamcena) {
  const jeZam = typeof uzamcena === 'function' ? uzamcena : (v) => !!(v && v.zamek && v.zamek.zamceno);
  const drive = new Set(((stara && stara.varianty) || []).filter(v => v && jeZam(v)).map(v => v.id));
  if (!((zak && zak.varianty) || []).some(v => v && jeZam(v) && !drive.has(v.id))) return null;
  const obrazek = relace && relace.email ? await podpisCti(relace.email) : '';
  if (!obrazek || !podpisZkontroluj(obrazek).ok) return null;
  const otisk = podpisOtisk(obrazek);
  return { otisk, async zapis() {
    const p = await uloziste(PODPIS_ULOZISTE);
    if (!(await p.cti(PODPIS_ZAMKU_PREDPONA + otisk)))
      await p.zapis(PODPIS_ZAMKU_PREDPONA + otisk, { obrazek, zmeneno: new Date().toISOString(), zmenil: relace.email });
  } };
}
export async function podpisZamkuCti(otisk) {
  if (!OTISK_PODPISU.test(String(otisk || ''))) return '';
  try {
    const z = await (await uloziste(PODPIS_ULOZISTE)).cti(PODPIS_ZAMKU_PREDPONA + otisk);
    const o = (z && z.obrazek) || '';
    return o && podpisOtisk(o) === otisk ? o : '';
  } catch (e) { return ''; }
}

/* Ověření, kdo požadavek posílá a jestli na něj má právo.
 *
 * PROČ SE ÚČET DOČÍTÁ Z DATABÁZE A NEVĚŘÍ SE COOKIE (rozhodnutí 5. 8. 2026,
 * bezpečnostní audit). Relace je podepsaná cookie s platností 12 hodin a nese
 * v sobě roli. Dokud se role četla z ní, platilo tohle: administrátor, kterému
 * se v poledne role sníží na obchodníka, si až do večera dál stahoval celou
 * zálohu databáze a zveřejňoval ceníky; vypnutý účet — kolega, který odchází
 * z firmy — pracoval dál, protože cookie v jeho prohlížeči nikdo neodebral.
 * Přesně ve chvíli, kdy na právech záleží nejvíc, tedy nedržela.
 *
 * Teď se při každém požadavku načte účet z úložiště a rozhoduje jeho DNEŠNÍ
 * stav: neexistuje-li nebo je vypnutý, je to 401 (ať se přihlásí znovu a uvidí
 * proč), a roli určuje účet, ne cookie. Povýšení tím platí okamžitě, bez
 * odhlášení. Cena je jedno čtení z Blobs navíc na požadavek — proti riziku,
 * že odebrané právo dvanáct hodin nic neznamená, je to laciné. */
export async function vyzadujRoli(req, ...role) {
  const r = await prihlaseny(req);
  if (!r) return { chyba: json({ ok: false, chyba: 'Nepřihlášen.' }, 401) };

  const ucet = await (await uloziste('uzivatele')).cti(r.email);
  if (!ucet)
    return { chyba: json({ ok: false, chyba: 'Účet už neexistuje. Přihlaste se znovu.' }, 401) };
  if (ucet.aktivni === false)
    return { chyba: json({ ok: false, chyba: 'Účet je vypnutý. Obraťte se na správce.' }, 401) };
  /* Verze hesla (B6): relace vydaná před změnou hesla už neplatí. */
  if (((+r.hv) || 0) !== hesloVerzeUctu(ucet))
    return { chyba: json({ ok: false, chyba: 'Přihlášení skončilo (odhlášení, změna hesla nebo zásah správce). Přihlaste se znovu.' }, 401) };

  /* Profil (titul, funkce, telefon) jde s relací, protože se čte účet stejně
   * tak jako tak. Podpis ne — ten je stranou a dotahuje se jen tam, kde je
   * opravdu potřeba (přihlášení a /api/ja), ne při každém uložení zakázky. */
  const relace = { ...r, ...profilZUctu(ucet), email: r.email, role: ucet.role };
  aktivitaZaznamenej(r.email);   // #ON: čas poslední aktivity, best-effort, nejvýš 1× za minutu
  if (role.length && !role.includes(relace.role))
    return { chyba: json({ ok: false, chyba: 'K této akci je potřeba role: ' + role.join(' / ') + '.' }, 403) };
  return { relace, ucet };
}

/* ---------- čas poslední aktivity uživatele (#ON, J. V. 19. 11. 2026) ----------
 *
 * Správce chce v Nastavení → Uživatelé vidět, kdo je právě online. Server
 * proto u přihlášeného uživatele zapisuje ČAS poslední aktivity — nic víc:
 * žádnou IP adresu, prohlížeč ani cestu požadavku.
 *
 *  · Zapisuje vyzadujRoli (tudy jde každé běžné volání API) a přihlášení.
 *  · ROZESTUP: nejvýš jeden zápis za AKTIVITA_ROZESTUP_MS (1 min) na účet
 *    a instanci funkce. Online okno je 5 min, takže minuta zpoždění nic
 *    nezkreslí a úložiště nedostane zápis při každém kliknutí. Dvě instance
 *    funkce se nevidí — v nejhorším zapíšou obě (mez v BEZPECNOST_MEZE.md).
 *  · BEST-EFFORT: zápis se spustí a NEČEKÁ se na něj; selhání úložiště se
 *    spolkne. Odpověď se tím nezpomalí a požadavek kvůli aktivitě nespadne.
 *    Cena: když běhové prostředí funkci zmrazí hned po odpovědi, zápis se
 *    může ztratit — dožene ho další volání.
 *  · Oddělené úložiště AKTIVITA_ULOZISTE, klíče `a/<e-mail>` (poslední
 *    aktivita) a `o/<e-mail>` (odhlášení). Do účtu se NEZAPISUJE: zápis účtu
 *    je čtení–změna–zápis a souběh s úpravou správcem (role, vypnutí) by
 *    mohl změnu správce přepsat. Dva klíče místo jednoho ze stejného důvodu.
 *  · Ven jde údaj JEN ve výpisu účtů pro Administrátora (GET /api/uzivatele).
 *
 * `__TEST_TED` je hodiny pro testy rozestupu (jinak Date.now()). */
export const AKTIVITA_ULOZISTE = 'aktivita';
export const AKTIVITA_ROZESTUP_MS = 60 * 1000;
export const ONLINE_OKNO_MS = 5 * 60 * 1000;
const AKTIVITA_POSLEDNI = new Map();
const AKTIVITA_BEZI = new Set();
function aktivitaTed() { return globalThis.__TEST_TED ? +globalThis.__TEST_TED() : Date.now(); }
function aktivitaZapisNaPozadi(klic, kdy) {
  const p = (async () => {
    const s = await uloziste(AKTIVITA_ULOZISTE);
    await s.zapis(klic, { kdy });
  })().catch(() => { /* best-effort: aktivita nesmí shodit požadavek */ });
  AKTIVITA_BEZI.add(p);
  p.finally(() => AKTIVITA_BEZI.delete(p));
  return p;
}
/* Vrací true, když se zápis spustil (pro testy); na zápis se nečeká. */
export function aktivitaZaznamenej(email, vynutit) {
  const e = String(email || '').toLowerCase();
  if (!e) return false;
  const t = aktivitaTed();
  const pred = AKTIVITA_POSLEDNI.get(e);
  if (!vynutit && pred != null && t - pred >= 0 && t - pred < AKTIVITA_ROZESTUP_MS) return false;
  AKTIVITA_POSLEDNI.set(e, t);
  aktivitaZapisNaPozadi('a/' + e, new Date(t).toISOString());
  return true;
}
/* Odhlášení: čas odhlášení. Nové přihlášení do minuty se zapíše hned
 * (přihlášení zapisuje bez rozestupu), takže účet nezůstane offline. */
export function aktivitaOdhlaseni(email) {
  const e = String(email || '').toLowerCase();
  if (!e) return false;
  aktivitaZapisNaPozadi('o/' + e, new Date(aktivitaTed()).toISOString());
  return true;
}
/* Pro testy: počká na rozběhnuté zápisy aktivity. */
export async function aktivitaDobehni() {
  while (AKTIVITA_BEZI.size) await Promise.allSettled([...AKTIVITA_BEZI]);
}
/* Údaje pro výpis správci. Selhání čtení = prázdno (výpis účtů nespadne). */
export async function aktivitaCti(email) {
  const e = String(email || '').toLowerCase();
  let posledni = '', odhlaseni = '';
  try {
    const s = await uloziste(AKTIVITA_ULOZISTE);
    const [a, o] = await Promise.all([s.cti('a/' + e), s.cti('o/' + e)]);
    posledni = a && typeof a.kdy === 'string' ? a.kdy : '';
    odhlaseni = o && typeof o.kdy === 'string' ? o.kdy : '';
  } catch (err) { /* bez údaje */ }
  return { posledniAktivita: posledni, odhlaseni, online: aktivitaOnline(posledni, odhlaseni, aktivitaTed()) };
}
/* Online = aktivita v posledních 5 minutách a po ní žádné odhlášení.
 * Vypršelá relace žádné volání neudělá, takže do 5 minut zhasne sama. */
export function aktivitaOnline(posledni, odhlaseni, ted) {
  const p = Date.parse(posledni || '');
  if (!Number.isFinite(p)) return false;
  const o = Date.parse(odhlaseni || '');
  if (Number.isFinite(o) && o >= p) return false;
  return ted - p < ONLINE_OKNO_MS && ted - p > -ONLINE_OKNO_MS;
}

/* ---------- potvrzení citlivé akce vlastním heslem správce (B77, 13. 10. 2026) ----------
 *
 * Rozhodnutí J. V. 13. 10. 2026 („Ano"). Kdo získal cookie správce (odemčený
 * počítač, ukradená relace), už mu po B77-zbytku nezmění heslo — ale mohl si
 * založit vlastní účet s rolí Administrátor, povýšit kterýkoli účet, resetovat
 * heslo kolegovi (i jinému správci) nebo obnovou účtů z otisku vrátit starší
 * otisk hesla. Tyhle akce proto chtějí v těle pole `hesloSpravce` s heslem
 * PŘIHLÁŠENÉHO správce, ověřené stejně jako staré heslo u 'mojeheslo':
 * pokus se započítá dřív, než se heslo ověří (B4), nad limitem adresy 429
 * hned (B75), nad limitem e-mailu 429 jen u špatného hesla — správné heslo
 * projde vždy a počítadlo vynuluje (#92).
 *
 * Chybějící pole se nepočítá jako pokus: nic se nehádá, a starší klient
 * (nebo správce, který dialog zavřel) by si jinak zbytečně ukrajoval
 * z limitu. `kod: 'hesloSpravce'` u všech odmítnutí říká klientovi, že 401
 * tu NEZNAMENÁ vypršelé přihlášení (onlineApi jinak stav přihlášení shodí).
 * Vrací null, když heslo sedí, jinak hotovou odpověď. */
export async function potvrdHesloSpravce(req, relace, heslo) {
  const odmitni = (chyba, stav) => json({ ok: false, kod: 'hesloSpravce', chyba }, stav);
  if (typeof heslo !== 'string' || !heslo)
    return odmitni('Tuto akci potvrďte svým heslem (heslo, kterým se přihlašujete).', 401);
  const ucet = await (await uloziste('uzivatele')).cti(relace && relace.email);
  const ip = adresaKlienta(req);
  const pokusy = await pokusyZacatek(relace && relace.email, ip);
  if (pokusyAdresaNadLimit(pokusy))
    return odmitni('Příliš mnoho neúspěšných pokusů z této adresy. Zkuste to za '
      + 'několik minut znovu, nebo se ozvěte správci.', 429);
  await pockej(zpozdeniMs(pokusy.email.n));
  if (!ucet || !hesloSedi(heslo, ucet.heslo)) {
    if (pokusy.email.n > POKUSY_MAX)
      return odmitni('Příliš mnoho neúspěšných pokusů. Zkuste to za '
        + 'několik minut znovu, nebo se ozvěte správci.', 429);
    return odmitni('Vaše heslo nesouhlasí — akce se neprovedla.', 401);
  }
  await pokusyUspech(relace.email, ip);
  return null;
}
