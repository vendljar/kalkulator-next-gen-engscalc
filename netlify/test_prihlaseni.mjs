/* PŘIHLAŠOVÁNÍ JAKO CELEK — B75, B76, B77, B78 (hloubkový test 24. 9. 2026,
 * opraveno 25. 9. 2026).
 *
 *   B75  brzda proti hádání hesel se dala obejít: (a) nad limitem adresy se
 *        dál počítal scrypt a správné heslo prošlo; (b) IPv6 se klíčovala
 *        celou adresou — jeden stroj má /64 a každý pokus poslal z jiné;
 *        (c) úspěšné přihlášení VLASTNÍHO účtu vynulovalo počítadlo adresy,
 *        takže útočník s jedním účtem hádal cizí hesla bez omezení;
 *   B76  účet bez verze hesla má verzi 0: smazaný a znovu založený účet
 *        (nebo vypnutý a zapnutý) přijal cookie vydanou před smazáním;
 *   B77  změna vlastního hesla (`mojeheslo`) neměla brzdu — kdo měl cookie
 *        nebo odemčený počítač, hádal staré heslo bez omezení;
 *   B78  odhlášení nekontrolovalo původ požadavku (Origin, Content-Type).
 *
 * Paměťové úložiště, žádná síť. Spuštění: node netlify/test_prihlaseni.mjs */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
if (!process.env.ADMIN_EMAIL) process.env.ADMIN_EMAIL = 'spravce@priklad.cz';
const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});

import '../nastroje/harness_prostredi.mjs';   // ADMIN_EMAIL dřív než sdilene.mjs (#638)
import prihlaseni from './functions/prihlaseni.mjs';
import odhlaseni from './functions/odhlaseni.mjs';
import ja from './functions/ja.mjs';
import uzivatele from './functions/uzivatele.mjs';
import * as sdilene from './lib/sdilene.mjs';
const { ADMIN_EMAIL, POKUSY_MAX, POKUSY_IP_MAX } = sdilene;
/* Pomocné funkce B75 se berou tolerantně: proti kódu bez opravy (pojistka
 * proti prázdnému testu) má sada SELHAT v jednotlivých testech, ne spadnout
 * při importu. */
const pokusyIpKlic = (a) => (typeof sdilene.pokusyIpKlic === 'function' ? sdilene.pokusyIpKlic(a) : 'chybí:' + a);
const ipv6Prefix64 = (a) => (typeof sdilene.ipv6Prefix64 === 'function' ? sdilene.ipv6Prefix64(a) : 'chybí:' + a);
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const KOREN = dirname(fileURLToPath(import.meta.url));

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : (typeof info === 'string' ? info : JSON.stringify(info))); } };
const post = (fn, url, telo, hlavicky) => fn(new Request(url, { method: 'POST', headers: hlavicky || {}, body: JSON.stringify(telo) }));
const prihlas = (email, heslo, ip) => post(prihlaseni, 'http://x/api/prihlaseni', { email, heslo }, ip ? { 'x-nf-client-connection-ip': ip } : {});
const cookieZ = (r) => (r.headers.get('set-cookie') || '').split(';')[0];
const kdoJsem = (cookie) => ja(new Request('http://x/api/ja', { headers: { cookie } }));
const zaloz = (cAdmin, email, heslo, role) => post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email, jmeno: 'Účet ' + email, role: role || 'Obchodník', heslo }, { cookie: cAdmin });

const rAdmin = await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.123');
const cAdmin = cookieZ(rAdmin);
test('administrátor přihlášen (bootstrap)', rAdmin.status === 200);
test('účty založeny', (await (await zaloz(cAdmin, 'utocnik@priklad.cz', 'UtocnikHeslo1')).json()).ok === true
  && (await (await zaloz(cAdmin, 'obet@priklad.cz', 'ObetHeslo1')).json()).ok === true);

/* ---------- B75 (a): nad limitem adresy 429 bez ověření hesla ---------- */
console.log('\n===== B75: limit adresy =====');
{
  const IP = '198.51.100.7';
  let posledni = 0;
  for (let i = 0; i <= POKUSY_IP_MAX; i++) posledni = (await prihlas('nikdo' + i + '@example.com', 'spatne', IP)).status;
  test('po ' + (POKUSY_IP_MAX + 1) + ' špatných pokusech z jedné adresy je 429', posledni === 429, posledni);
  const spravne = await prihlas('obet@priklad.cz', 'ObetHeslo1', IP);
  test('B75a: z adresy nad limitem se odmítne i SPRÁVNÉ heslo (429, bez ověření)', spravne.status === 429, spravne.status);
  test('B75a: hláška říká, že jde o adresu', /adres/.test((await spravne.json()).chyba || ''));
  test('B75a: z jiné adresy se majitel přihlásí (limit adresy není zámek účtu)',
    (await prihlas('obet@priklad.cz', 'ObetHeslo1', '198.51.100.8')).status === 200);
  const kod = readFileSync(resolve(KOREN, 'functions', 'prihlaseni.mjs'), 'utf8');
  test('B75a: o limitu adresy se ve zdroji rozhoduje PŘED ověřením hesla (scrypt se nepočítá)',
    kod.indexOf('pokusyAdresaNadLimit(') > 0 && kod.indexOf('pokusyAdresaNadLimit(') < kod.indexOf('hesloSedi('));
  test('#92 dál platí pro e-mail: o 429 podle počítadla e-mailu se rozhoduje až po ověření hesla',
    kod.indexOf('hesloSedi(') < kod.indexOf('> POKUSY_MAX'));
}

/* ---------- B75 (b): IPv6 po /64 ---------- */
console.log('\n===== B75: IPv6 po /64 =====');
{
  test('ipv6Prefix64: plná i zkrácená adresa dají týž prefix',
    ipv6Prefix64('2001:0db8:0001:0002:0003:0004:0005:0006') === '2001:db8:1:2::/64'
    && ipv6Prefix64('2001:db8:1:2::1') === '2001:db8:1:2::/64' && ipv6Prefix64('2001:db8:1:2:aaaa::') === '2001:db8:1:2::/64',
    [ipv6Prefix64('2001:0db8:0001:0002:0003:0004:0005:0006'), ipv6Prefix64('2001:db8:1:2::1')]);
  test('pokusyIpKlic: dvě adresy z téhož /64 mají jeden klíč, jiný /64 jiný',
    pokusyIpKlic('2001:db8:1:2:aaaa::1') === pokusyIpKlic('2001:db8:1:2:bbbb:0:0:2')
    && pokusyIpKlic('2001:db8:1:2::1') !== pokusyIpKlic('2001:db8:1:3::1'));
  test('pokusyIpKlic: IPv4 zapsaná jako IPv6 (::ffff:) je IPv4', pokusyIpKlic('::ffff:192.0.2.1') === pokusyIpKlic('192.0.2.1'));
  test('pokusyIpKlic: identifikátor zóny (%eth0) se nepočítá do klíče', pokusyIpKlic('fe80::1%eth0') === pokusyIpKlic('fe80::2'));
  test('pokusyIpKlic: neplatný zápis se nepřevádí, ale klíč má', pokusyIpKlic('2001:::1').length > 4 && pokusyIpKlic('') === 'ip:');
  /* Chování: pokusy rozprostřené po adresách jednoho /64 se sčítají. */
  let posledni = 0;
  for (let i = 0; i <= POKUSY_IP_MAX; i++)
    posledni = (await prihlas('nekdo' + i + '@example.com', 'spatne', '2001:db8:aa:bb:' + (i + 1).toString(16) + '::' + (i + 1).toString(16))).status;
  test('B75b: ' + (POKUSY_IP_MAX + 1) + ' pokusů z různých adres jednoho /64 skončí 429', posledni === 429, posledni);
  test('B75b: sousední /64 není dotčený', (await prihlas('nekdo@example.com', 'spatne', '2001:db8:aa:bc::1')).status === 401);
}

/* ---------- B75 (c): úspěch vlastního účtu nenuluje počítadlo adresy ---------- */
console.log('\n===== B75: úspěch cizího účtu a počítadlo adresy =====');
{
  const IP = '198.51.100.20';
  for (let i = 0; i < POKUSY_IP_MAX - 1; i++) await prihlas('cizi' + i + '@example.com', 'spatne', IP);
  test('útočník se z téže adresy přihlásí vlastním účtem (200)', (await prihlas('utocnik@priklad.cz', 'UtocnikHeslo1', IP)).status === 200);
  const prvni = (await prihlas('cizi-a@example.com', 'spatne', IP)).status;
  const druhy = (await prihlas('cizi-b@example.com', 'spatne', IP)).status;
  test('B75c: po úspěchu se počítadlo adresy nevynulovalo — druhý další špatný pokus je 429 (dřív 401)',
    prvni === 401 && druhy === 429, [prvni, druhy]);
}

/* ---------- B76: verze hesla při založení, vypnutí a archivaci ---------- */
console.log('\n===== B76: stará cookie po znovuzaložení, vypnutí a archivaci účtu =====');
{
  await zaloz(cAdmin, 'znovu@priklad.cz', 'ZnovuHeslo1');
  const c1 = cookieZ(await prihlas('znovu@priklad.cz', 'ZnovuHeslo1'));
  test('cookie účtu platí', (await kdoJsem(c1)).status === 200);
  test('účet smazán', (await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'smaz', email: 'znovu@priklad.cz' }, { cookie: cAdmin })).json()).ok === true);
  test('po smazání cookie neplatí', (await kdoJsem(c1)).status === 401);
  test('účet se stejným e-mailem založen znovu', (await (await zaloz(cAdmin, 'znovu@priklad.cz', 'ZnovuHeslo2')).json()).ok === true);
  test('B76: stará cookie po znovuzaložení účtu NEPLATÍ (401)', (await kdoJsem(c1)).status === 401);
  test('B76: nové přihlášení novým heslem projde', (await prihlas('znovu@priklad.cz', 'ZnovuHeslo2')).status === 200);
  const ucet = await globalThis.__TEST_ULOZISTE('uzivatele').cti('znovu@priklad.cz');
  test('B76: nový účet nese nenulovou verzi hesla', ucet && +ucet.hesloVerze > 0, ucet && ucet.hesloVerze);

  await zaloz(cAdmin, 'vypnuty2@priklad.cz', 'VypnutyHeslo1');
  const c2 = cookieZ(await prihlas('vypnuty2@priklad.cz', 'VypnutyHeslo1'));
  await post(uzivatele, 'http://x/api/uzivatele', { akce: 'aktivni', email: 'vypnuty2@priklad.cz', aktivni: false }, { cookie: cAdmin });
  test('vypnutý účet: cookie neplatí', (await kdoJsem(c2)).status === 401);
  await post(uzivatele, 'http://x/api/uzivatele', { akce: 'aktivni', email: 'vypnuty2@priklad.cz', aktivni: true }, { cookie: cAdmin });
  test('B76: po zapnutí účtu stará cookie dál NEPLATÍ (401)', (await kdoJsem(c2)).status === 401);
  test('B76: po zapnutí jde přihlásit znovu', (await prihlas('vypnuty2@priklad.cz', 'VypnutyHeslo1')).status === 200);

  await zaloz(cAdmin, 'arch2@priklad.cz', 'ArchivHeslo1');
  const c3 = cookieZ(await prihlas('arch2@priklad.cz', 'ArchivHeslo1'));
  await post(uzivatele, 'http://x/api/uzivatele', { akce: 'archiv', email: 'arch2@priklad.cz', archiv: true }, { cookie: cAdmin });
  await post(uzivatele, 'http://x/api/uzivatele', { akce: 'archiv', email: 'arch2@priklad.cz', archiv: false }, { cookie: cAdmin });
  await post(uzivatele, 'http://x/api/uzivatele', { akce: 'aktivni', email: 'arch2@priklad.cz', aktivni: true }, { cookie: cAdmin });
  test('B76: po archivaci a vrácení stará cookie NEPLATÍ (401)', (await kdoJsem(c3)).status === 401);
  test('B76: účet po vrácení z archivu funguje novým přihlášením', (await prihlas('arch2@priklad.cz', 'ArchivHeslo1')).status === 200);
}

/* ---------- B77: brzda na změnu vlastního hesla ---------- */
console.log('\n===== B77: brzda na mojeheslo =====');
{
  await zaloz(cAdmin, 'heslar@priklad.cz', 'HeslarHeslo1');
  const c = cookieZ(await prihlas('heslar@priklad.cz', 'HeslarHeslo1', '198.51.100.30'));
  const zmen = (stare, nove, ip) => post(uzivatele, 'http://x/api/uzivatele', { akce: 'mojeheslo', stare, nove },
    { cookie: c, 'x-nf-client-connection-ip': ip || '198.51.100.30' });
  const stavy = [];
  for (let i = 0; i < POKUSY_MAX; i++) stavy.push((await zmen('spatne-stare', 'NoveHeslo123')).status);
  test('prvních ' + POKUSY_MAX + ' špatných starých hesel dostane 401', stavy.every(s => s === 401), stavy.join(','));
  const pres = await zmen('spatne-stare', 'NoveHeslo123');
  test('B77: pokus nad limit dostane 429', pres.status === 429, pres.status);
  test('B77: hláška mluví o počtu pokusů', /mnoho/i.test((await pres.json()).chyba || ''));
  test('B77: brzda se počítá společně s přihlášením (login s heslem po limitu je 429)',
    (await prihlas('heslar@priklad.cz', 'spatne', '198.51.100.31')).status === 429);
  const dobre = await zmen('HeslarHeslo1', 'HeslarHeslo2');
  test('B77 (#92): majitel se správným starým heslem projde i nad limitem (200) a dostane novou cookie',
    dobre.status === 200 && /^relace=.+/.test(cookieZ(dobre)), dobre.status);
  const c2 = cookieZ(dobre);
  const poUspechu = await post(uzivatele, 'http://x/api/uzivatele', { akce: 'mojeheslo', stare: 'spatne', nove: 'NoveHeslo123' },
    { cookie: c2, 'x-nf-client-connection-ip': '198.51.100.30' });
  test('B77: úspěch počítadlo vynuloval (další špatný pokus je zase 401)', poUspechu.status === 401, poUspechu.status);
  const zAdresyNadLimit = await post(uzivatele, 'http://x/api/uzivatele', { akce: 'mojeheslo', stare: 'HeslarHeslo2', nove: 'HeslarHeslo3' },
    { cookie: c2, 'x-nf-client-connection-ip': '198.51.100.7' });
  test('B77: z adresy nad limitem (z oddílu B75) je změna hesla 429 i se správným starým heslem', zAdresyNadLimit.status === 429, zAdresyNadLimit.status);
  const kod = readFileSync(resolve(KOREN, 'functions', 'uzivatele.mjs'), 'utf8');
  const vetev = kod.slice(kod.indexOf("t.akce === 'mojeheslo'"));
  test('B77: ve větvi mojeheslo se pokus započítá před ověřením starého hesla',
    vetev.indexOf('pokusyZacatek(') > 0 && vetev.indexOf('pokusyZacatek(') < vetev.indexOf('hesloSedi('));
}

/* ---------- B78: odhlášení jen z aplikace ---------- */
console.log('\n===== B78: původ požadavku na odhlášení =====');
{
  const c = cookieZ(await prihlas('obet@priklad.cz', 'ObetHeslo1', '198.51.100.40'));
  const odhlas = (hlavicky) => odhlaseni(new Request('http://x/api/odhlaseni', { method: 'POST', headers: Object.assign({ cookie: c, host: 'x' }, hlavicky || {}), body: '{}' }));
  test('B78: cizí Origin → 403', (await odhlas({ origin: 'https://zly.example' })).status === 403);
  test('B78: Origin null (sandboxovaný rámec) → 403', (await odhlas({ origin: 'null' })).status === 403);
  test('B78: formulářové tělo → 403', (await odhlas({ 'content-type': 'application/x-www-form-urlencoded' })).status === 403);
  test('B78: vlastní Origin projde', (await odhlas({ origin: 'http://x', 'content-type': 'application/json' })).status === 200);
  const bez = await odhlas({});
  test('B78: požadavek bez Origin (aplikace, starší klient) projde a smaže cookie',
    bez.status === 200 && /Max-Age=0/.test(bez.headers.get('set-cookie') || ''));
  test('B78: GET se dál odmítá (405)', (await odhlaseni(new Request('http://x/api/odhlaseni', { headers: { cookie: c } }))).status === 405);
}

/* ---------- B97 (29. 9. 2026): kolize klíčů e-mailu a adresy ----------
 * Počítadlo e-mailu (klíč = e-mail malými písmeny) a počítadlo adresy
 * („ip:<adresa>", „ip6:<prefix>::/64") ležela v tomtéž úložišti bez
 * předpony. Anonym, který se 61× „přihlásil" e-mailem „ip:198.51.100.55",
 * zvedl počítadlo ADRESY cizího člověka a ten dostal 429 i se správným
 * heslem (od B75 se limit adresy rozhoduje před ověřením hesla). Před
 * opravou tahle část selhávala; oddíl stojí na konci, protože mění heslo. */
console.log('\n===== B97: e-mailový klíč nesmí zasáhnout počítadlo adresy =====');
{
  const utok = async (emailKlic, ipUtocnika) => {
    for (let i = 0; i <= POKUSY_IP_MAX; i++) await prihlas(emailKlic, 'spatne', ipUtocnika);
  };
  /* IPv4 */
  const IP_OBETI = '198.51.100.55';
  await utok('ip:' + IP_OBETI, '203.0.113.10');
  const r1 = await prihlas('obet@priklad.cz', 'ObetHeslo1', IP_OBETI);
  test('B97: po ' + (POKUSY_IP_MAX + 1) + ' pokusech s e-mailem „ip:<adresa>" z jiné adresy se majitel z napadené adresy přihlásí (200)',
    r1.status === 200, r1.status);
  /* IPv6 (klíč po /64) */
  const IP6_OBETI = '2001:db8:97:1::abcd';
  await utok('ip6:' + ipv6Prefix64(IP6_OBETI), '203.0.113.11');
  const r2 = await prihlas('obet@priklad.cz', 'ObetHeslo1', IP6_OBETI);
  test('B97: totéž pro „ip6:<prefix>::/64" — majitel z napadeného bloku IPv6 se přihlásí (200)', r2.status === 200, r2.status);
  /* Neplatný tvar e-mailu nezakládá e-mailové počítadlo, adresu ale počítá */
  const IP_N = '198.51.100.60';
  let posledni = 0;
  for (let i = 0; i <= POKUSY_IP_MAX; i++) posledni = (await prihlas('neplatny-tvar-' + (i % 3), 'spatne', IP_N)).status;
  test('B97: e-mail neplatného tvaru dál zvedá počítadlo ADRESY (61. pokus z téže adresy → 429)', posledni === 429, posledni);
  const klice = [...pamet.keys()].filter(k => k.startsWith('pokusy/'));
  test('B97: e-mail neplatného tvaru nezaložil žádné e-mailové počítadlo',
    !klice.some(k => /neplatny-tvar/.test(k)), klice.filter(k => /neplatny/.test(k)));
  test('B97: odpověď na neplatný tvar je stejná jako na špatné heslo (401, stejná hláška)',
    await (async () => { const r = await prihlas('neplatny-tvar-x', 'spatne', '198.51.100.61'); const t = await r.json();
      const r2b = await prihlas('obet@priklad.cz', 'spatne', '198.51.100.62'); const t2 = await r2b.json();
      return r.status === 401 && t.chyba === t2.chyba; })());
  /* Jmenné prostory se nepřekrývají: e-mailové počítadlo má předponu */
  await prihlas('jmenny.prostor@priklad.cz', 'spatne', '198.51.100.63');
  const kp = [...pamet.keys()].filter(k => k.startsWith('pokusy/'));
  test('B97: počítadlo e-mailu leží pod předponou „e:" (nikdy nesplyne s „ip:"/„ip6:")',
    kp.includes('pokusy/e:jmenny.prostor@priklad.cz') && !kp.includes('pokusy/jmenny.prostor@priklad.cz'), kp.filter(k => /jmenny/.test(k)));
  /* mojeheslo nejde zablokovat e-mailovým klíčem */
  const IP_M = '198.51.100.70';
  const cObet = cookieZ(await prihlas('obet@priklad.cz', 'ObetHeslo1', IP_M));
  await utok('ip:' + IP_M, '203.0.113.12');
  const rm = await post(uzivatele, 'http://x/api/uzivatele', { akce: 'mojeheslo', stare: 'ObetHeslo1', nove: 'ObetHeslo2x' },
    { cookie: cObet, 'x-nf-client-connection-ip': IP_M });
  test('B97: „Změnit moje heslo" z napadené adresy projde se správným heslem (200)', rm.status === 200, rm.status);
}

/* ---------- B6: odhlášení zneplatní relaci i na serveru (13. 10. 2026) ---------- */
console.log('\n===== B6: odhlášení na serveru =====');
{
  await zaloz(cAdmin, 'odhlas@priklad.cz', 'OdhlasHeslo1');
  const c1 = cookieZ(await prihlas('odhlas@priklad.cz', 'OdhlasHeslo1', '198.51.100.6'));
  const c2 = cookieZ(await prihlas('odhlas@priklad.cz', 'OdhlasHeslo1', '198.51.100.6'));   // zkopírovaná / druhé zařízení
  test('B6: obě relace před odhlášením platí', (await kdoJsem(c1)).status === 200 && (await kdoJsem(c2)).status === 200);
  const r = await post(odhlaseni, 'http://x/api/odhlaseni', {}, { cookie: c1 });
  test('B6: odhlášení projde a maže cookie', r.status === 200 && /Max-Age=0/.test(r.headers.get('set-cookie') || ''), r.status);
  test('B6: odhlášená relace už na serveru neplatí (i když si ji někdo schoval)', (await kdoJsem(c1)).status === 401);
  test('B6: neplatí ani druhá relace téhož účtu', (await kdoJsem(c2)).status === 401);
  test('B6: odhlášení bez relace projde (200)', (await post(odhlaseni, 'http://x/api/odhlaseni', {}, {})).status === 200);
  const c3 = cookieZ(await prihlas('odhlas@priklad.cz', 'OdhlasHeslo1', '198.51.100.6'));
  test('B6: nové přihlášení po odhlášení funguje', (await kdoJsem(c3)).status === 200);
  test('B6: odhlášení jiného účtu cizí relace neruší', (await kdoJsem(cAdmin)).status === 200);
}

/* ---------- B107: bootstrap hlavního účtu (dávka 13. 10. 2026) ----------
 * Bootstrap zakládal účet bez `hesloVerze` (= 0): po smazání účtu (ruční
 * zásah v úložišti, obnova) a novém bootstrapu platila cookie vydaná před
 * smazáním. Heslo z prostředí se porovnávalo `===` (B42) a nemělo pravidlo
 * délky (B25). */
console.log('\n===== B107: bootstrap hlavního účtu =====');
{
  const klic = 'uzivatele/' + ADMIN_EMAIL;
  pamet.delete(klic);
  const r1 = await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.123', '198.51.100.107');
  const c1 = cookieZ(r1);
  const u1 = JSON.parse(pamet.get(klic) || '{}');
  test('B107: bootstrap založí hlavní účet (200)', r1.status === 200, r1.status);
  test('B107: bootstrap dá účtu verzi hesla (ne 0)', typeof u1.hesloVerze === 'number' && u1.hesloVerze > 0, u1.hesloVerze);
  await new Promise(r => setTimeout(r, 5));
  pamet.delete(klic);
  const r2 = await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.123', '198.51.100.107');
  test('B107: po smazání a novém bootstrapu se přihlásí znovu (200)', r2.status === 200, r2.status);
  test('B107: cookie z doby před smazáním účtu neplatí', (await kdoJsem(c1)).status === 401, (await kdoJsem(c1)).status);
  test('B107: nová cookie platí', (await kdoJsem(cookieZ(r2))).status === 200);
  const puv = process.env.ADMIN_INIT_HESLO;
  const kratke = 'k'.repeat(6);   // kratší než HESLO_MIN
  pamet.delete(klic); process.env.ADMIN_INIT_HESLO = kratke;
  const r3 = await prihlas(ADMIN_EMAIL, kratke, '198.51.100.108');
  test('B107/B25: příliš krátké heslo z prostředí bootstrap nespustí (401)', r3.status === 401 && !pamet.has(klic), r3.status);
  process.env.ADMIN_INIT_HESLO = puv;
  const r4 = await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.12', '198.51.100.109');
  test('B107: jiné heslo bootstrap nespustí (401)', r4.status === 401 && !pamet.has(klic), r4.status);
  const r5 = await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.123', '198.51.100.110');
  test('B107: správné heslo z prostředí dál bootstrap spustí', r5.status === 200, r5.status);
  const ts = sdilene.tajneShodne;
  test('B42: tajneShodne — shoda, rozdíl, prázdné', typeof ts === 'function'
    && ts('Abc.12345', 'Abc.12345') && !ts('Abc.12345', 'Abc.12346') && !ts('', '') && !ts('x', undefined));
  test('B42: bootstrap neporovnává heslo přes ===',
    !/heslo === process\.env\.ADMIN_INIT_HESLO/.test(readFileSync(resolve(KOREN, 'functions/prihlaseni.mjs'), 'utf8')));
}

/* #172 (16. 12. 2026): brzda na okraji Netlify v kódu funkce. Netlify bere
 * pravidlo jen z `config.rateLimit` (ne z netlify.toml); okno 1–180 s,
 * seskupení podle adresy, jinak by jedna adresa vyčerpala limit všem. */
{
  const { config } = await import('./functions/prihlaseni.mjs');
  const rl = config && config.rateLimit;
  test('#172: přihlášení má rateLimit v config', !!rl && typeof rl === 'object', JSON.stringify(config));
  test('#172: rateLimit — cesta zůstává /api/prihlaseni', config && config.path === '/api/prihlaseni');
  test('#172: rateLimit — okno 1–180 s a limit 5–100 požadavků', !!rl
    && Number.isInteger(rl.windowSize) && rl.windowSize >= 1 && rl.windowSize <= 180
    && Number.isInteger(rl.windowLimit) && rl.windowLimit >= 5 && rl.windowLimit <= 100, JSON.stringify(rl));
  test('#172: rateLimit — seskupení podle adresy (ip)', !!rl && Array.isArray(rl.aggregateBy)
    && rl.aggregateBy.includes('ip'), JSON.stringify(rl));
  test('#172: rateLimit — bez akce rewrite (odpověď 429)', !!rl && (rl.action === undefined || rl.action === 'rate_limit'));
}

console.log(`\n${ok} prošlo, ${fail} selhalo`);
process.exit(fail ? 1 : 0);
