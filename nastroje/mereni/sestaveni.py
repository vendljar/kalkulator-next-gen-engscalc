#!/usr/bin/env python3
"""Z0 (#628): složení dist/kalkulacka.html podle modulů src/ — jen čte.

    python3 nastroje/mereni/sestaveni.py [--top 25] [--json] [--cas]

Seznamy CORE a UI čte z build.py regulárním výrazem (build.py se NEimportuje,
protože by sestavoval a sahal na verze.txt). Měří:
  - bajty a řádky každého modulu, podíl na HTML (gzip zvlášť — tak to jde po síti),
  - velké řetězcové literály (base64, vložené šablony) v každém modulu,
  - moduly v src/, které build nebere (kandidáti na mrtvý kód nebo jen-Node),
  - s --cas čas sestavení (3× python3 build.py s KNG_NEZVYSOVAT_VERZI=1, verze se nemění).
"""
import ast, gzip, json, pathlib, re, subprocess, sys, time, os

root = pathlib.Path(__file__).resolve().parents[2]
src = root / 'src'
b = (root / 'build.py').read_text()

def seznam(jmeno):
    m = re.search(rf'^{jmeno}\s*=\s*\[(.*?)\]', b, re.S | re.M)
    return re.findall(r"'([^']+)'", m.group(1))

CORE, UI = seznam('CORE'), seznam('UI')
top = int(sys.argv[sys.argv.index('--top') + 1]) if '--top' in sys.argv else 25

def gz(t): return len(gzip.compress(t.encode(), 9))
# Dlouhé řádky bez mezer (base64, minifikovaná data): jednoduché a lineární.
VELKY = re.compile(r"[A-Za-z0-9+/=]{2000,}")

radky = []
for skup, sez in (('CORE', CORE), ('UI', UI)):
    for f in sez:
        t = (src / f).read_text()
        lit = sum(len(m.group(0)) for m in VELKY.finditer(t))
        radky.append(dict(skupina=skup, soubor=f, bajty=len(t.encode()), radky=t.count('\n'),
                          gzip=gz(t), velke_literaly=lit))
for f in ('app_template.html', 'jekly.json'):
    t = (src / f).read_text()
    radky.append(dict(skupina='OSTATNI', soubor=f, bajty=len(t.encode()), radky=t.count('\n'), gzip=gz(t), velke_literaly=0))

dist = root / 'dist' / 'kalkulacka.html'
html = dist.read_text() if dist.exists() else ''
celkem_html = len(html.encode())
soucet = sum(r['bajty'] for r in radky)

pouzite = set(CORE) | set(UI)
vse_js = sorted(str(p.relative_to(src)) for p in src.rglob('*.js')
                if 'fixtury' not in p.parts)
nepouzite = [f for f in vse_js if f not in pouzite and not pathlib.Path(f).name.startswith('test')]

casy = []
for _ in range(3 if '--cas' in sys.argv else 0):
    t0 = time.perf_counter()
    subprocess.run([sys.executable, 'build.py'], cwd=root, env={**os.environ, 'KNG_NEZVYSOVAT_VERZI': '1'},
                   stdout=subprocess.DEVNULL, check=True)
    casy.append(time.perf_counter() - t0)

if '--json' in sys.argv:
    print(json.dumps(dict(moduly=radky, html=celkem_html, html_gzip=gz(html), nepouzite=nepouzite, casy=casy), ensure_ascii=False, indent=1))
    sys.exit(0)

print(f'dist/kalkulacka.html: {celkem_html/1e6:.2f} MB, gzip {gz(html)/1e6:.2f} MB; součet modulů {soucet/1e6:.2f} MB')
print(f'moduly: CORE {len(CORE)}, UI {len(UI)}' + (f'; sestavení {min(casy):.2f}–{max(casy):.2f} s (3 běhy)' if casy else ' (čas sestavení: --cas)'))
for skup in ('CORE', 'UI', 'OSTATNI'):
    s = sum(r['bajty'] for r in radky if r['skupina'] == skup)
    print(f'  {skup:8s} {s/1e3:8.0f} kB  {100*s/max(soucet,1):5.1f} %')
print(f'\nNejvětší moduly (top {top}):')
print(f'{"soubor":34s} {"kB":>7s} {"%":>5s} {"řádků":>6s} {"gzip kB":>8s} {"literály kB":>11s}')
for r in sorted(radky, key=lambda r: -r['bajty'])[:top]:
    print(f'{r["soubor"]:34s} {r["bajty"]/1e3:7.0f} {100*r["bajty"]/soucet:5.1f} {r["radky"]:6d} {r["gzip"]/1e3:8.0f} {r["velke_literaly"]/1e3:11.0f}')
print(f'\nVelké řetězcové literály (≥ 2 000 znaků) celkem: {sum(r["velke_literaly"] for r in radky)/1e6:.2f} MB')
print(f'\nJS v src/ mimo build (bez test*): {len(nepouzite)}')
for f in nepouzite: print('  ' + f)
