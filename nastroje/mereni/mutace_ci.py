#!/usr/bin/env python3
"""Z0 (#628): rozbor času mutací z logů GitHub Actions — jen čte.

    python3 nastroje/mereni/mutace_ci.py --run <id běhu Testy> [--adresar DIR]
    python3 nastroje/mereni/mutace_ci.py --logy DIR      # už stažené log_*.txt

Logy jobů mutace-server / mutace-jadro stáhne přes `gh api` (jen čtení) do
DIR (výchozí dočasná složka). Každý řádek logu nese časové razítko, takže čas
jedné mutace = rozdíl razítek dvou po sobě jdoucích řádků `[i/N] …`.
Výstup: kolik času stojí chycené mutace podle sady, která je chytila,
nechycené mutace (běží VŠECHNY sady) a výchozí běh sad v každé části.
"""
import collections, datetime as d, glob, json, os, re, subprocess, sys, tempfile
REPO = 'vendljar/kalkulator-next-gen-engscalc'
arg = lambda k, v=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else v
adr = arg('--logy') or arg('--adresar') or tempfile.mkdtemp(prefix='z0_mutace_')
if arg('--run'):
    jobs = json.loads(subprocess.check_output(['gh', 'api', f'repos/{REPO}/actions/runs/{arg("--run")}/jobs?per_page=100']))['jobs']
    for j in jobs:
        if j['name'].startswith('mutace'):
            druh = 's' if 'server' in j['name'] else 'j'
            with open(os.path.join(adr, f'log_{druh}_{j["id"]}.txt'), 'wb') as f:
                f.write(subprocess.check_output(['gh', 'api', f'repos/{REPO}/actions/jobs/{j["id"]}/logs']))
RAD = re.compile(r'^(\S+Z) \[(\d+)/(\d+)\] (chycená|NECHYCENÁ|CHYBA ZADÁNÍ)\s+(.*?)(?:\s+→ (.*))?$')
TS = re.compile(r'^(\d{4}-\d\d-\d\dT[\d:.]+)\d*Z ')
def cas(s):
    m = TS.match(s); return d.datetime.fromisoformat(m.group(1)[:26]) if m else None
for druh, jm in (('s', 'SERVER (netlify/mutace.mjs)'), ('j', 'JÁDRO (mutace_jadro.mjs)')):
    soubory = sorted(glob.glob(os.path.join(adr, f'log_{druh}_*.txt')))
    if not soubory: continue
    mut = []; vychozi = []
    for f in soubory:
        radky = open(f, encoding='utf8', errors='ignore').read().split('\n')
        prev = None; start = None
        for r in radky:
            t = cas(r)
            if t and start is None and ('MUTAČNÍ TESTOVÁNÍ' in r): start = t
            if t and prev is None and start and ('Výchozí stav' in r or 'Sad, které' in r or 'zelené' in r):
                pass
            m = RAD.match(r)
            if m and t:
                if prev is None and start: vychozi.append((t - start).total_seconds())
                base = prev or t
                sada = (m.group(6) or '').split(':')[0].split(' (')[0].strip()
                mut.append(dict(sek=(t - base).total_seconds(), stav=m.group(4), sada=sada if m.group(4) == 'chycená' else '—'))
                prev = t
    celk = sum(m['sek'] for m in mut)
    print(f'\n{jm}: logů {len(soubory)}, mutací {len(mut)}, čas mutací {celk/3600:.1f} h (+ výchozí běh sad v každé části: medián {sorted(vychozi)[len(vychozi)//2]/60 if vychozi else 0:.1f} min)')
    st = collections.Counter(m['stav'] for m in mut)
    for k, v in st.items():
        s = sum(m['sek'] for m in mut if m['stav'] == k)
        print(f'   {k:12s} {v:5d} mutací  {s/3600:6.1f} h  ({100*s/max(celk,1):.0f} %)  průměr {s/max(v,1):.0f} s')
    bys = collections.defaultdict(list)
    for m in mut:
        if m['stav'] == 'chycená': bys[m['sada']].append(m['sek'])
    print('   Chycené podle sady, která chytila (top 12 podle času):')
    for k, v in sorted(bys.items(), key=lambda x: -sum(x[1]))[:12]:
        print(f'     {k:48s} {len(v):5d}×  {sum(v)/3600:5.1f} h  průměr {sum(v)/len(v):5.0f} s')
    kos = [0, 5, 15, 30, 60, 120, 1e9]
    h = collections.Counter(next(f'{kos[i]}–{kos[i+1] if kos[i+1] < 1e9 else "∞"} s' for i in range(len(kos)-1) if m['sek'] < kos[i+1]) for m in mut)
    print('   Rozložení času mutace: ' + ', '.join(f'{k}: {h[k]}' for k in [f'{kos[i]}–{kos[i+1] if kos[i+1] < 1e9 else "∞"} s' for i in range(len(kos)-1)]))
