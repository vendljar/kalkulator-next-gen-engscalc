import json,re,sys,subprocess
import os
P=os.environ.get('KNG_KOKPIT', os.path.join(os.path.dirname(os.path.abspath(__file__)),'kokpit.html'))
REPO=os.environ.get('KNG_REPO', os.getcwd())
t=open(P,encoding='utf-8').read()
m=re.search(r'(<script id="data" type="application/json">)(.*?)(</script>)',t,re.S)
D=json.loads(m.group(2))
exec(sys.argv[1])

# TRVALÉ PRAVIDLO (J. V. 24. a 25. 11. 2026): kokpit vždy ukazuje počty commitů
# main → test → integrace. Počítá se při KAŽDÉ aktualizaci z origin, nikdy ručně.
def g(*a):
    return subprocess.run(['git','-C',REPO]+list(a),capture_output=True,text=True).stdout.strip()
try:
    subprocess.run(['git','-C',REPO,'fetch','-q','origin','main','test','claude/integrace-16-10'],capture_output=True,timeout=60)
    M,T,I='origin/main','origin/test','origin/claude/integrace-16-10'
    def n(a,b,nm=False): return int(g('rev-list','--count',*(['--no-merges'] if nm else []),f'{a}..{b}') or 0)
    def ver(r): return g('show',f'{r}:verze.txt')
    def sha(r): return g('rev-parse','--short=7',r)
    mt,mtn=n(M,T),n(M,T,True); ti,tin=n(T,I),n(T,I,True); mi,min_=n(M,I),n(M,I,True)
    zpet=n(I,M)+n(I,T)
    radek=(f'main v{ver(M)} ({sha(M)}) → test v{ver(T)} ({sha(T)}): {mt} commitů ({mtn} bez slučovacích) · '
           f'test → integrace v{ver(I)} ({sha(I)}): {ti} ({tin}) · main → integrace: {mi} ({min_})'
           + ('' if zpet==0 else f' · POZOR: integrace nemá {zpet} commitů z main/test'))
    tiles=D.setdefault('dlazdice',[])
    def tile(k):
        for x in tiles:
            if x.get('k')==k: return x
        x={'k':k,'v':'','d':'','s':'ok'}; tiles.append(x); return x
    x=tile('main × test × integrace')
    x['v']=f'{mt} / {ti} / {mi} commitů'
    x['d']=radek
    x['s']='ok' if zpet==0 else 'bad'
    for k,r,extra in (('main',M,f'před ním test o {mt} ({mtn}), integrace o {mi} ({min_})'),
                      ('test',T,f'před main o {mt} ({mtn}); za integrací o {ti} ({tin})')):
        y=tile(k)
        d=re.sub(r'\s*·\s*(před ním test|před main)[^·]*(·[^·]*integrac[^·]*)?$','',y.get('d','')).strip()
        y['v']='v'+ver(r)
        y['d']=(d+' · ' if d else '')+extra
except Exception as e:
    print('POZOR: počty commitů se nespočítaly:',e)

# Zbývá (J. V. 2. 12.): každé sezení musí mít v eta DÉLKU (≈ 1 h 20 min / na vás), ne čas ani pomlčku
for _x in D.get('sezeni',[]):
    _e=str(_x.get('eta') or '').strip()
    if _e in ('','—','-','?') or re.match(r'^~?\s*\d{1,2}:\d{2}',_e):
        print('POZOR zbývá:',_x.get('nazev','')[:50],'→ eta',repr(_e),'(doplň délku a konec)')

s=json.dumps(D,ensure_ascii=False,indent=1).replace('</','<\\/')
t=t[:m.start(2)]+'\n'+s+'\n'+t[m.end(2):]
open(P,'w',encoding='utf-8').write(t)
json.loads(re.search(r'<script id="data" type="application/json">(.*?)</script>',t,re.S).group(1))
print('errors []')
