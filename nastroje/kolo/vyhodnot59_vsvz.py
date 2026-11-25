# -*- coding: utf-8 -*-
"""Kolo 59: vyhodnocení variant víc zákazníků (hvz2) a víc šachet (hvs2), test i main. Jen počty a ID, bez cen.
python3 vyhodnot59_vsvz.py <KOLO>"""
import json, sys, glob, collections
K = sys.argv[1].rstrip('/')
def nacti(vz):
    o = {}
    for f in sorted(glob.glob(K + '/' + vz)):
        d = json.load(open(f)); o.update(d['vysledky'])
    return o
out = {}
for tag in ('T', 'M'):
    R = nacti('vz2_%s_*.json' % tag); c = collections.Counter(); spatne = collections.defaultdict(list)
    def ok(n, cond, i):
        c[n + (' OK' if cond else ' CHYBA')] += 1
        if not cond: spatne[n].append(i[-14:])
    for i, o in R.items():
        if o.get('chyba'): ok('běh', False, i); continue
        t = o.get('T3', {})
        if t.get('chyba'): ok('T3 přidání', False, i); continue
        ok('T3 z1 = bez dalších', t.get('z1Shoda') == 1, i); ok('T3 z1 bez úniku', not t.get('z1Unik'), i)
        ok('T3 cena B', t.get('cenaB') == 1, i); ok('T3 cena C (klon)', t.get('cenaC') == 1, i)
        ok('T3 písmeno B v čísle', t.get('cisloB') == 1, i); ok('T3 písmeno C v čísle', t.get('cisloC') == 1, i)
        ok('T3 údaje B v dokumentech B', t.get('maB') == 1, i); ok('T3 údaje C v dokumentech C', t.get('maC') == 1, i)
        ok('T3 únik do B', not t.get('unikB'), i); ok('T3 únik do C', not t.get('unikC'), i)
        ok('T3 vady', t.get('vady') == 0, i); ok('T3 chyby dokumentů', not t.get('chybyDok'), i)
        ok('T3 Pipedrive = řídící (#673)', t.get('pdn') == 1, i); ok('T3 kulatá cesta', t.get('kolo') == 1, i); ok('T3 tvar', t.get('tvar') == 0, i)
        vy = o.get('VY', {})
        if vy.get('chyba'): ok('VY výměna', False, i)
        else:
            ok('VY řídící = B', vy.get('ridici') == 1, i); ok('VY B tiskne svoje', vy.get('maB') == 1, i)
            ok('VY únik do B', not vy.get('unikVB'), i); ok('VY únik do z1', not vy.get('unikVz1'), i)
            ok('VY z1 tiskne svoje', vy.get('z1Data') in (1, '-'), i); ok('VY cena', vy.get('cena') == 1, i)
            ok('VY Pipedrive za B', vy.get('pdnB') == 1, i); ok('VY Pipedrive bez z1/C', not vy.get('pdnUnik'), i)
        od = o.get('OD', {}); ok('OD odstranění', od.get('ok') == 1, i); ok('OD zpět jako původní', od.get('zpet') == 1, i); ok('OD smazána vlastní varianta', od.get('smazana') == 1, i)
        vc = o.get('VC', {})
        if not vc.get('preskoceno'):
            ok('VC cena C jiná', vc.get('cenaCJina') == 1, i); ok('VC z1 beze změny', vc.get('z1') == 1, i); ok('VC B beze změny', vc.get('B') == 1, i)
        zt = o.get('ZT', {})
        ok('ZT z1 bez zábrany', zt.get('z1Pred') == 0, i); ok('ZT název s B → zábrana z1', zt.get('z1Nazev') == 1, i)
        ok('ZT PROJ pro B zábrana', zt.get('projB') == 1, i); ok('ZT PROJ pro z1 volno', zt.get('projZ1') == 0, i)
        ok('ZT SoD B před odesláním zábrana', zt.get('sodB') == 1, i); ok('ZT cizí varianta zábrana', zt.get('cizVar') == 1, i)
        ok('IC IČO s nulou a s mezerou odmítnuto (#674)', o.get('IC') == 'odmítnuto/odmítnuto', i)
        ok('MX strop 9 dalších', o.get('MX') == '9/odmítnut', i)
        vs = o.get('VS')
        if vs is not None:
            if vs.get('chyba'): ok('VS+VZ', False, i)
            else:
                ok('VS+VZ cena B = z1', vs.get('cena') == 1, i); ok('VS+VZ počet šachet', vs.get('sachty') == 1, i)
                ok('VS+VZ únik', not vs.get('unik'), i); ok('VS+VZ vady', vs.get('vady') == 0, i)
        for k, w in (o.get('W') or {}).items():
            ok('W ' + k[1:] + ' bez chyby', 'chyba' not in w, i)
            if 'chyba' not in w:
                ok('W ' + k[1:] + ' vady', w.get('vady') == 0, i); ok('W ' + k[1:] + ' únik', not w.get('unik'), i); (k[1:] == 'pm' or ok('W ' + k[1:] + ' údaje adresáta', w.get('ma') == 1, i))
    out['VZ_' + tag] = {'n': len(R), 'pocty': dict(sorted(c.items())), 'spatne': {k: v[:12] for k, v in spatne.items()}}
    S = nacti('vs2_%s.json' % tag); c = collections.Counter(); spatne = collections.defaultdict(list)
    for i, v in S.items():
        def ok2(n, cond):
            c[n + (' OK' if cond else ' CHYBA')] += 1
            if not cond: spatne[n].append(i)
        if v.get('chyba'): ok2('běh', False); continue
        zab = bool(v.get('zabrana'))
        ok2('cena = Σ šachet', v.get('cena') == v.get('ocek'))
        ok2('náklad = Σ šachet', abs((v.get('naklad') or 0) - (v.get('ocekNaklad') or 0)) <= 1)
        if v.get('rozpis'): ok2('rozpis = celkem', v.get('rozpisSum') == v.get('cena'))
        ok2('symboly bez vad', v.get('ph_vady') == 0); ok2('krycí list bez vad', v.get('kryci_vady') == 0); ok2('náhled podkladů bez vad', v.get('nahled_vady') == 0)
        ok2('klon varianty', v.get('klon') == 1); ok2('zámek ověření shoda', str(v.get('overeni', '')).startswith('shoda')); ok2('kulatá cesta', v.get('kolo') == 1)
        if zab: c['zábrana: ' + v['zabrana'][:70]] += 1; continue
        for L in ('cz', 'de', 'en'):
            w = v.get('w_' + L) or {}; ok2('Word CN ' + L, w.get('ok') == 1 and w.get('vady') == 0)
            s = v.get('w_sod_' + L) or {}; ok2('SoD ' + L, 'chyba' not in s and s.get('vady') == 0)
            if L != 'cz': ok2('SoD ' + L + ' bez „Šachta N"', s.get('sachta') == 0)
    out['VS_' + tag] = {'n': len(S), 'pocty': dict(sorted(c.items())), 'spatne': {k: v[:12] for k, v in spatne.items()}}
# test × main: ceny víc šachet a víc zákazníků
ST, SM = nacti('vs2_T.json'), nacti('vs2_M.json'); U = {u['id']: u for u in json.load(open(K + '/ulohy_vs59.json'))}
rozdil = collections.Counter(); jine = []
for i in ST:
    a, b = ST[i], SM.get(i, {})
    if a.get('cena') == b.get('cena'): rozdil['cena T = M'] += 1
    else: rozdil['cena T ≠ M (' + U[i]['typ'] + ')'] += 1; jine.append(i)
out['VS_T_x_M'] = {'rozdil': dict(rozdil), 'jine': jine}
RT, RM = nacti('vz2_T_*.json'), nacti('vz2_M_*.json'); r2 = collections.Counter()
for i in RT:
    r2['cena0 T = M' if RT[i].get('cena0') == RM.get(i, {}).get('cena0') else 'cena0 T ≠ M'] += 1
out['VZ_T_x_M'] = dict(r2)
json.dump(out, open(K + '/souhrn59_vsvz.json', 'w'), ensure_ascii=False, indent=1)
for k, v in out.items(): print('==', k); print(json.dumps(v, ensure_ascii=False, indent=0)[:3000])
