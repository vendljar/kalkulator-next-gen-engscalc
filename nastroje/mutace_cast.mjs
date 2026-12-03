/* VÝBĚR ČÁSTI MUTAČNÍHO BĚHU (P2, 23. 10. 2026)
 *
 * Zadání: podklady/PROMPT_mutacni_beh_23_10.md. Mutací přibývá (server 880,
 * jádro 527) a celý běh se nevejde ani do dvouhodinového limitu úlohy na
 * pozadí v cloudovém sezení (server tam trvá ~5 h), ani do jobu v Actions
 * s rozumným timeoutem. Oba skripty dosud vybíraly jen podle názvu, takže
 * zbytek přerušeného běhu nešel pustit.
 *
 *   --cast K/N   každá N-tá mutace počínaje K-tou (části 1..N dohromady
 *                pokryjí každou mutaci právě jednou — matrix v Actions),
 *   --od N       pokračování přerušeného běhu od N-té mutace,
 *   prostředí    KNG_MUTACE_CAST / KNG_MUTACE_OD (nastroje/testovaci_kolo.sh);
 *                volba na příkazové řádce má přednost.
 * Pořadí je GLOBÁLNÍ (pozice v MUTACE od 1) — z řádku „[528/880]" v logu je
 * vidět, kde běh skončil, a `--od 529` naváže. Filtr podle názvu se uplatní
 * až po výběru. Neplatný zápis, neznámá volba i prázdný výběr vrátí `chyba`
 * a nic nevyberou: překlep nesmí spustit celý běh (ten by v Actions jen tiše
 * vypršel) ani prázdný běh vydávat za zelený. */

/* Povolené volby (K8-W3, #514, audit K8 24. 10. 2026). Do v23.10.4 se
 * neznámá volba (`--help`, `--cast2/4`) tiše ignorovala a spustila CELÝ
 * běh — hodiny přepisování zdrojáků v pracovní kopii; `--cats 2/4` se stal
 * filtrem „2/4". Teď je jiná volba než tyto chyba (nápověda, kód 2). */
export const MUTACE_VOLBY = ['--cast', '--od', '--kontrola', '--zmenene'];
export const MUTACE_NAPOVEDA = 'Použití: [filtr podle názvu] [--cast K/N] [--od N] [--zmenene <ref>] [--kontrola]';

import { spawnSync } from 'node:child_process';

const CAST_TVAR = /^([1-9][0-9]{0,4})\/([1-9][0-9]{0,4})$/;
const OD_TVAR = /^[1-9][0-9]{0,5}$/;

/* Hodnota volby z argv (`--cast 2/4` i `--cast=2/4`); undefined = volba
 * chybí, null = volba je, ale bez hodnoty. */
function volba(argv, jmeno) {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === jmeno) return (i + 1 < argv.length && !argv[i + 1].startsWith('--')) ? argv[i + 1] : null;
    if (argv[i].startsWith(jmeno + '=')) return argv[i].slice(jmeno.length + 1);
  }
  return undefined;
}

/* Filtr podle názvu = první argument, který není volba ani hodnota volby. */
export function filtrZArgv(argv) {
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--cast' || a === '--od' || a === '--zmenene') { i++; continue; }
    if (a.startsWith('--')) continue;
    return a.toLowerCase();
  }
  return '';
}

/* → { vybrane: [{ m, poradi }], popis, cely, chyba }
 *   popis — „část 2/4: 220 z 880 mutací", „od 529.: 352 z 880 mutací", nebo ''
 *   cely  — true jen tehdy, když běh pokrývá VŠECHNY mutace (bez části,
 *           bez --od > 1, bez filtru); souhrn podle toho nesmí tvrdit víc. */
export function mutaceCast(mutace, argv = [], env = {}, filtr = null, opts = {}) {
  const celkem = mutace.length;
  const nic = (chyba) => ({ vybrane: [], popis: '', cely: false, chyba });
  const prazdny = (chyba) => ({ ...nic(chyba), prazdny: true });
  const neznama = argv.find(a => a.startsWith('-') && !MUTACE_VOLBY.includes(a.split('=')[0]) && !/^-[0-9]/.test(a));
  if (neznama !== undefined) return nic('Neznámá volba „' + neznama + '". ' + MUTACE_NAPOVEDA);
  let castTxt = volba(argv, '--cast');
  if (castTxt === undefined && env.KNG_MUTACE_CAST) castTxt = String(env.KNG_MUTACE_CAST);
  let odTxt = volba(argv, '--od');
  if (odTxt === undefined && env.KNG_MUTACE_OD) odTxt = String(env.KNG_MUTACE_OD);

  let K = 1, N = 1, od = 1;
  if (castTxt !== undefined) {
    const m = CAST_TVAR.exec(String(castTxt || ''));
    if (!m) return nic('Neplatná část „' + castTxt + '" — zápis K/N, např. --cast 2/4.');
    K = Number(m[1]); N = Number(m[2]);
    if (K > N) return nic('Neplatná část „' + castTxt + '" — K musí být 1 až N.');
  }
  if (odTxt !== undefined) {
    if (!OD_TVAR.test(String(odTxt || ''))) return nic('Neplatné --od „' + odTxt + '" — kladné celé číslo, např. --od 529.');
    od = Number(odTxt);
    if (od > celkem) return nic('--od ' + od + ' je za koncem — mutací je ' + celkem + '.');
  }

  /* Z1d: jen mutace v souborech změněných proti <ref> (opts.zmenene =
   * výsledek zmeneneSoubory, opts.cesta = cesta mutace od kořene repa). */
  const zm = opts.zmenene || null;
  if (zm && zm.chyba) return nic(zm.chyba);
  const vZmenenych = (m) => !zm || zm.soubory.has(String(opts.cesta ? opts.cesta(m) : m.soubor));

  const vybrane = [];
  mutace.forEach((m, i) => {
    const poradi = i + 1;
    if (poradi < od || (poradi - K) % N !== 0) return;
    if (filtr && !filtr(m)) return;
    if (!vZmenenych(m)) return;
    vybrane.push({ m, poradi });
  });
  const casti = [];
  if (N > 1) casti.push('část ' + K + '/' + N);
  if (od > 1) casti.push('od ' + od + '.');
  if (zm) casti.push('změněné proti ' + zm.ref);
  /* Prázdná změna NENÍ chyba (Z1d): dávka, která nesáhla do souboru
   * s mutacemi, nemá co mutovat. Skript vypíše jasnou hlášku a skončí 0;
   * souhrn kola pak zní „ZELENÁ ČÁST", nikdy „VŠE ZELENÉ". */
  if (zm && !vybrane.length)
    return { vybrane: [], popis: casti.join(', ') + ': 0 z ' + celkem + ' mutací', cely: false, od,
      chyba: null, prazdny: true, zmenenePrazdne: true,
      hlaska: 'Žádná mutace v souborech změněných proti ' + zm.ref + ' (změněných souborů: '
        + zm.soubory.size + ') — mutace se nepouštějí, nic k ověření.' };
  /* Prázdný výběr je chyba (K8-W2, #514): „Chycených 0 z 0" s kódem 0
   * a „ZELENÁ ČÁST" by tvrdily ověření, které neproběhlo. */
  if (!vybrane.length)
    return prazdny((casti.length ? 'Ve výběru „' + casti.join(', ') + '"' : 'Ve výběru')
      + (filtr ? ' s filtrem' : '') + ' není žádná mutace — nic by se neověřilo.');
  /* Popis i u samotného filtru (K8-W8): souhrn podle `cely` pak u každého
   * neúplného běhu řekne „NE celý běh". */
  const cely = vybrane.length === celkem;
  const popis = casti.length ? casti.join(', ') + ': ' + vybrane.length + ' z ' + celkem + ' mutací'
    : (cely ? '' : 'filtr: ' + vybrane.length + ' z ' + celkem + ' mutací');
  return { vybrane, popis, cely, od, chyba: null };
}

/* NAVÁZÁNÍ JEN NA ČISTOU KOPII (K8-W9, #514, audit K8 24. 10. 2026). Po
 * restartu kontejneru (SIGKILL) zůstane mutant v souboru a běh `--od N` by
 * si ho přečetl jako „původní" znění — ekvivalentní mutant by prošel tiše.
 * Před navázáním se proto ověří, že `git diff` nad src/ a netlify/ je
 * prázdný; jinak → text chyby s radou. Vědomé obejití (rozpracované změny,
 * které se mají měřit): KNG_MUTACE_SPINAVE=1. Bez gitu se nekontroluje. */
export function navazaniChyba(koren, vyber, env = {}, spust = null) {
  if (!vyber || !(vyber.od > 1) || env.KNG_MUTACE_SPINAVE === '1') return '';
  let kod = 0;
  try {
    const run = spust || ((args) => {
      const r = spawnSync('git', args, { cwd: koren, encoding: 'utf8' });
      return r.status === null ? 2 : r.status;
    });
    kod = run(['diff', '--quiet', '--', 'src', 'netlify']);
  } catch (e) { return ''; }
  if (kod === 1)
    return 'Navázání --od na pracovní kopii se změnami v src/ nebo netlify/ — může to být zbytek přerušené '
      + 'mutace. Zkontrolujte `git status` a vraťte ho (`git checkout -- <soubor>`); vědomě: KNG_MUTACE_SPINAVE=1.';
  return '';
}

/* ZMĚNĚNÉ SOUBORY (Z1d, MD4 2. 12. 2026; J. V. 1. 12.: „ano po Z1a")
 *
 * Kolo dávky nemusí pouštět celé mutace (server ~5 h): stačí mutace
 * v souborech, které dávka změnila. Celé mutace dál běží v Actions před
 * test → main (matrix beze změny).
 *
 *   --zmenene <ref>  (nebo KNG_MUTACE_ZMENENE=<ref>, testovaci_kolo.sh --zmenene)
 *
 * Změněné = rozdíl pracovní kopie proti `git merge-base <ref> HEAD` (jen
 * změny větve, ne to, co mezitím přibylo v <ref>) + nesledované soubory.
 * Cesty od kořene repozitáře (src/…, netlify/…).
 * → null (volba není) | { ref, soubory: Set } | { chyba } (neznámý ref,
 *   chybí hodnota, git nejde) — chyba = kód 2 ve skriptu mutací. */
export function zmeneneRef(argv = [], env = {}) {
  const v = volba(argv, '--zmenene');
  if (v !== undefined) return v;
  return env.KNG_MUTACE_ZMENENE ? String(env.KNG_MUTACE_ZMENENE) : undefined;
}
export function zmeneneSoubory(koren, argv = [], env = {}, spust = null) {
  const ref = zmeneneRef(argv, env);
  if (ref === undefined) return null;
  if (!ref) return { chyba: '--zmenene chce referenci gitu (např. --zmenene origin/test). ' + MUTACE_NAPOVEDA };
  const run = spust || ((args) => {
    const r = spawnSync('git', args, { cwd: koren, encoding: 'utf8' });
    return { kod: r.status === null ? 2 : r.status, out: String(r.stdout || '') };
  });
  const over = run(['rev-parse', '--verify', '--quiet', ref + '^{commit}']);
  if (over.kod !== 0) return { chyba: 'Neznámá reference „' + ref + '" pro --zmenene (git ji nezná; stáhnout: git fetch origin <větev>).' };
  const mb = run(['merge-base', ref, 'HEAD']);
  if (mb.kod !== 0 || !mb.out.trim()) return { chyba: 'Reference „' + ref + '" nemá společného předka s HEAD — --zmenene nejde určit.' };
  const diff = run(['diff', '--name-only', mb.out.trim(), '--']);
  const nove = run(['ls-files', '--others', '--exclude-standard']);
  if (diff.kod !== 0 || nove.kod !== 0) return { chyba: 'git diff proti „' + ref + '" selhal — změněné soubory nejde určit.' };
  const soubory = new Set((diff.out + '\n' + nove.out).split('\n').map(x => x.trim()).filter(Boolean));
  return { ref, soubory };
}
