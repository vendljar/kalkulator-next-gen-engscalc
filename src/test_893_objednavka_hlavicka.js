/* #893 OBJ (J. V. 9. 12. 2026): tisk objednávky PROJ
 *   1) nad hlavičkou se tiskl řádek „09.12.26 11:01 … OBJEDNAVKA_…“ — záhlaví
 *      prohlížeče (datum a titulek okna). Objednávka jako jediný tisk má horní
 *      okraj stránky (kvůli „Strana x / y“) a do něj Chrome záhlaví vkládá.
 *      Prázdný okrajový box nahoře (@top-*) ho potlačí; rozvržení se nemění.
 *      Hlídá se obecně: každé @page v src/ui s nenulovým horním okrajem musí
 *      mít horní okrajový box.
 *   2) sloupec Označení: „projednání“, „kolaudace“, „geodet“ s malým písmenem.
 *      Zdroj je zkratka činnosti PLAN_PROJ_ZKRATKY (+ zrcadlo v krycím listu);
 *      opraveno u zdroje na velké počáteční písmeno.
 *
 * Pojistka: před opravou (stav b6f40d5e) 4 FAIL (@page, zkratky ×2, Označení), po opravě 6 OK.
 * Spuštění: cd src && node test_893_objednavka_hlavicka.js */
const fs = require('fs');
const path = require('path');
const nacti = (f) => { const m = require(f); Object.keys(m).forEach(k => { if (global[k] === undefined) global[k] = m[k]; }); return m; };
const PP = nacti('./plan_plateb.js');
const kp = require('./kryci_proj.js');
const OP = require('./objednavka_proj.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); } };

/* ---- 1) @page: horní okraj ⇒ horní okrajový box ---- */
const UI = path.join(__dirname, 'ui');
const pravidla = [];
fs.readdirSync(UI).filter(f => f.endsWith('.js')).forEach(f => {
  const s = fs.readFileSync(path.join(UI, f), 'utf8');
  let i = -1;
  while ((i = s.indexOf('@page{', i + 1)) >= 0) {
    let h = 0, j = i + 5;
    for (; j < s.length; j++) { if (s[j] === '{') h++; else if (s[j] === '}' && --h === 0) break; }
    pravidla.push({ f, r: s.slice(i, j + 1) });
  }
});
test('nalezena @page pravidla v src/ui (aspoň objednávka)', pravidla.some(p => p.f === 'objednavka_proj_ui.js'), pravidla.map(p => p.f));
pravidla.forEach(({ f, r }) => {
  const m = /[{;]\s*margin:\s*([^;}]+)/.exec(r);
  const horni = m ? m[1].trim().split(/\s+/)[0] : '0';
  if (parseFloat(horni) === 0) return;
  test(f + ': @page s horním okrajem ' + horni + ' má horní okrajový box (bez záhlaví prohlížeče)',
    /@top-(left|center|right)\s*\{/.test(r), r);
});

/* ---- 2) Označení činností s velkým počátečním písmenem ---- */
const velke = (t) => typeof t === 'string' && t.length > 0 && t[0] === t[0].toLocaleUpperCase('cs-CZ');
const male = Object.keys(PP.PLAN_PROJ_ZKRATKY).filter(k => !velke(PP.PLAN_PROJ_ZKRATKY[k]));
test('PLAN_PROJ_ZKRATKY: všechny začínají velkým písmenem', male.length === 0, male);
test('projednání → „Projednání“, kolaudace → „Kolaudace“, geodet → „Geodet“',
  PP.PLAN_PROJ_ZKRATKY.projednani === 'Projednání' && PP.PLAN_PROJ_ZKRATKY.kolaudace === 'Kolaudace'
  && PP.PLAN_PROJ_ZKRATKY.geodet === 'Geodet', PP.PLAN_PROJ_ZKRATKY);
test('krycí list PROJ: zrcadlo zkratek shodné', kp.KRYCI_PROJ_PLAN_CINNOSTI.every(([k, z]) => PP.PLAN_PROJ_ZKRATKY[k] === z));
test('objednávka: sloupec Označení u projednání = „Projednání“',
  typeof OP.objednavkaProjOznaceni === 'function' && OP.objednavkaProjOznaceni('projednani') === 'Projednání',
  typeof OP.objednavkaProjOznaceni === 'function' ? OP.objednavkaProjOznaceni('projednani') : 'chybí export');

console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
