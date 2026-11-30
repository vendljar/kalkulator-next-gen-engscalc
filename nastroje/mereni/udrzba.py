#!/usr/bin/env python3
"""Z0 (#628): údržba — největší a nejsložitější soubory, stáří harnessů a podkladů. Jen čte.

    python3 nastroje/mereni/udrzba.py [--top 15]

- velikost a řádky po oblastech (aplikace src/, testy src/test_*, server, harnessy
  overit_*.mjs, nástroje, mutace, podklady),
- nejdelší funkce (počet řádků od `function x(` po odpovídající `}` na začátku
  řádku se stejným odsazením — heuristika pro styl tohoto repa),
- poslední změna každého harnessu a podkladu z gitu (jeden průchod `git log`),
- soubory v kořeni repa, které nejsou kód ani předávací podklad.
"""
import collections, pathlib, re, subprocess, sys, time
root = pathlib.Path(__file__).resolve().parents[2]
TOP = int(sys.argv[sys.argv.index('--top') + 1]) if '--top' in sys.argv else 15
def sz(ps): ps = list(ps); return len(ps), sum(p.stat().st_size for p in ps), sum(p.read_bytes().count(b'\n') for p in ps)
obl = {
  'aplikace src/*.js (bez test)': [p for p in (root/'src').rglob('*.js') if not p.name.startswith('test') and 'fixtury' not in p.parts],
  'Node sady src/test*.js': list((root/'src').glob('test*.js')),
  'server netlify/functions+lib': list((root/'netlify/functions').glob('*.mjs')) + list((root/'netlify/lib').glob('*')),
  'server sady netlify/test_*.mjs': list((root/'netlify').glob('test_*.mjs')),
  'harnessy overit_*.mjs + smoke': list(root.glob('overit_*.mjs')) + [root/'smoke.mjs'],
  'mutace (zadání)': [root/'mutace_jadro.mjs', root/'netlify/mutace.mjs'],
  'nástroje nastroje/': [p for p in (root/'nastroje').rglob('*') if p.is_file()],
  'podklady/ (vše)': [p for p in (root/'podklady').rglob('*') if p.is_file()],
}
print(f'{"oblast":34s} {"souborů":>7s} {"MB":>6s} {"řádků":>8s}')
for k, v in obl.items():
    n, b, r = sz(v); print(f'{k:34s} {n:7d} {b/1e6:6.2f} {r:8d}')

# nejdelší funkce
FN = re.compile(r'^(\s*)(?:async\s+)?function\s+([\w$]+)\s*\(')
delky = []
for p in obl['aplikace src/*.js (bez test)'] + obl['server netlify/functions+lib']:
    if p.suffix not in ('.js', '.mjs', '.cjs'): continue
    radky = p.read_text(errors='ignore').split('\n')
    for i, l in enumerate(radky):
        m = FN.match(l)
        if not m: continue
        ods = m.group(1)
        for j in range(i + 1, min(len(radky), i + 3000)):
            if radky[j].startswith(ods + '}') and not radky[j].startswith(ods + '}' + ' else'):
                delky.append((j - i + 1, f'{p.relative_to(root)}:{i+1}', m.group(2))); break
delky.sort(reverse=True)
print(f'\nNejdelší funkce (řádky, top {TOP}); funkcí nad 200 řádků: {sum(1 for d in delky if d[0] > 200)}, nad 100: {sum(1 for d in delky if d[0] > 100)} z {len(delky)}')
for d in delky[:TOP]: print(f'  {d[0]:5d}  {d[2]:32s} {d[1]}')

# stáří z gitu (jeden průchod) — v mělkém klonu (cloudové sezení: hloubka 50) jsou stáří zkreslená
if subprocess.run(['git', 'rev-parse', '--is-shallow-repository'], cwd=root, capture_output=True, text=True).stdout.strip() == 'true':
    print('\nPOZOR: mělký klon — stáří souborů je zkreslené; nejdřív  git fetch --unshallow origin <větev>')
log = subprocess.run(['git', 'log', '--format=@%ct', '--name-only', 'HEAD'], cwd=root, capture_output=True, text=True).stdout
posl = {}; t = 0
for l in log.split('\n'):
    if l.startswith('@'): t = int(l[1:])
    elif l and l not in posl: posl[l] = t
ted = time.time()
def stari(rel): return (ted - posl.get(rel, ted)) / 86400
for k in ('harnessy overit_*.mjs + smoke', 'Node sady src/test*.js', 'server sady netlify/test_*.mjs', 'podklady/ (vše)'):
    dny = sorted(stari(str(p.relative_to(root))) for p in obl[k])
    nad30 = sum(1 for x in dny if x > 30)
    print(f'\n{k}: medián stáří {dny[len(dny)//2]:.0f} dní, nezměněno > 30 dní: {nad30} z {len(dny)}')
kor = sorted(p.name for p in root.iterdir() if p.is_file() and p.suffix == '.md')
print(f'\nMarkdown v kořeni repa ({len(kor)}): ' + ', '.join(kor))
mjs = [p.name for p in root.glob('*.mjs')]
print(f'Skripty .mjs v kořeni repa: {len(mjs)} (z toho overit_*: {sum(1 for x in mjs if x.startswith("overit_"))})')
