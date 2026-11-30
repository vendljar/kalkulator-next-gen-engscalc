#!/usr/bin/env python3
"""Z0 (#628): duplicity a kandidáti na mrtvý kód v modulech buildu — jen čte.

    python3 nastroje/mereni/duplicity.py [--blok 8] [--top 15]

1) Funkce deklarované na nejvyšší úrovni víckrát v celém bundlu (v prohlížeči
   vyhraje poslední — tichá záměna).
2) Opakované bloky ≥ N neprázdných řádků (normalizované: bez odsazení
   a komentářů) mezi moduly i uvnitř modulu.
3) Kandidáti na mrtvý kód: funkce deklarované v buildu, jejichž jméno se jinde
   v src/ (bundle + testy), netlify/ ani v HTML šabloně nevyskytuje. Heuristika:
   dynamické volání (window[jmeno], řetězce v onclick) může dát falešný nález —
   každý kandidát se před smazáním ověří ručně.
"""
import collections, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parents[2]
src = root / 'src'
b = (root / 'build.py').read_text()
def seznam(j):
    return re.findall(r"'([^']+)'", re.search(rf'^{j}\s*=\s*\[(.*?)\]', b, re.S | re.M).group(1))
MODULY = seznam('CORE') + seznam('UI')
N = int(sys.argv[sys.argv.index('--blok') + 1]) if '--blok' in sys.argv else 8
TOP = int(sys.argv[sys.argv.index('--top') + 1]) if '--top' in sys.argv else 15
texty = {f: (src / f).read_text() for f in MODULY}

FN = re.compile(r'^function\s+([A-Za-z_$][\w$]*)\s*\(', re.M)
dekl = collections.defaultdict(list)
for f, t in texty.items():
    for m in FN.finditer(t): dekl[m.group(1)].append(f)
dvoj = {k: v for k, v in dekl.items() if len(v) > 1}
print(f'1) Funkce na nejvyšší úrovni: {len(dekl)}; deklarované víckrát: {len(dvoj)}')
for k, v in sorted(dvoj.items())[:TOP]: print(f'   {k}: {", ".join(v)}')

def norm(t):
    t = re.sub(r'/\*.*?\*/', '', t, flags=re.S)
    out = []
    for i, l in enumerate(t.split('\n')):
        s = re.sub(r'//.*$', '', l).strip()
        if len(s) > 3: out.append(s)
    return out
okna = collections.defaultdict(set)
for f, t in texty.items():
    r = norm(t)
    for i in range(len(r) - N + 1):
        okna['\n'.join(r[i:i + N])].add((f, i))
opak = {k: v for k, v in okna.items() if len(v) > 1}
radku = len({(f, i + j) for v in opak.values() for (f, i) in v for j in range(N)})
celkem = sum(len(norm(t)) for t in texty.values())
print(f'\n2) Bloky ≥ {N} řádků, které se opakují: {len(opak)} oken; zasažených řádků {radku} z {celkem} ({100*radku/celkem:.1f} %)')
par = collections.Counter()
for v in opak.values():
    ff = sorted({f for f, _ in v})
    par[' ↔ '.join(ff) if len(ff) > 1 else ff[0] + ' (uvnitř)'] += 1
for k, c in par.most_common(TOP): print(f'   {c:5d} oken  {k}')

vse = '\n'.join(p.read_text(errors='ignore') for p in list(src.rglob('*.js')) + list((root / 'netlify').rglob('*.*js'))
                + [src / 'app_template.html'] + list(root.glob('*.mjs')))
vyskyty = collections.Counter(re.findall(r'[A-Za-z_$][\w$]*', vse))
mrtve = [(k, v[0]) for k, v in dekl.items() if vyskyty[k] <= len(v)]
print(f'\n3) Kandidáti na mrtvý kód (jméno se nikde jinde nevyskytuje): {len(mrtve)}')
by = collections.Counter(f for _, f in mrtve)
for f, c in by.most_common(TOP): print(f'   {c:3d}  {f}: ' + ', '.join(k for k, ff in mrtve if ff == f)[:150])
