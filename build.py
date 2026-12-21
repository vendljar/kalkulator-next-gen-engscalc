#!/usr/bin/env python3
# Autor programu Jaroslav Vendl (2026)
"""Sestaví dist/kalkulacka.html a dist/index.html ze src/.

Skládá jednosouborovou aplikaci (bez CDN, bez serveru):
  CORE  = engine.js + engine_proj.js + techspec.js + zakazka.js
  JEKLY = jekly.json
  UI    = ui/common.js + ui/dialog.js + ui/kalk_ock.js + ui/techspec_ui.js
          + ui/kalk_proj.js + ui/cenik_ui.js + ui/zakazka_ui.js
          + ui/nastaveni_ui.js + ui/historie.js + start

Úložiště prohlížeče: aplikace na něm NESMÍ stát. ui/historie.js si ho jen
volitelně ověří v try/catch a použije jako zálohu rozpracované kalkulace;
kde není (sandbox Apps Script), aplikace běží dál bez něj.

Verzování (konvence): Kalkulačka vDEN.MĚSÍC.verze konkrétního dne
  – verze se čte/zapisuje do verze.txt; při dalším buildu tentýž den se
    zvýší poslední číslo, v nový den začíná od 1.
  – ruční přepis:  python3 build.py --ver 23.7.5

Nikdy needitujte dist/* přímo – po změně src/ spusťte: python3 build.py
Po změně enginů spusťte testy: cd src && node test.js && node test_proj.js
"""
import datetime, os, pathlib, re, shutil, subprocess, sys

root = pathlib.Path(__file__).parent
CORE = ['build_info.js', 'nazvy_souboru.js',
        'preklad.js', 'format.js', 'engine.js', 'vice_sachet.js', 'engine_proj.js', 'techspec.js', 'rucni_polozky.js', 'cislo_deal.js', 'zakazka.js', 'porovnani_vyber.js', 'uloziste.js', 'retence_zaloh.js', 'zamek.js', 'cislo_nabidky.js', 'vice_zakazniku.js', 'vz_poznamka.js', 'seznam.js', 'archiv.js',
        'docxgen.js', 'xlsx.js',
        'dokumenty.js', 'sleva.js', 'schvalovani.js', 'zaokrouhleni.js', 'marze.js', 'kontroly.js', 'ares.js', 'poznamky.js', 'protokol.js', 'firma.js', 'zpracovatel.js', 'lhuty_proj.js', 'podminky.js', 'plan_plateb.js', 'nabidka.js', 'nahled_word.js', 'nabidka_proj.js', 'sod.js', 'kryci.js', 'kryci_proj.js', 'objednavka_proj.js',
        'cenik.js', 'cenik_stari.js', 'cenik_rady.js', 'vyjimky.js', 'rucni_ceny.js', 'katalog.js', 'prepisy.js', 'slovnik.js',
        'konfigurace.js', 'sablony_online.js', 'sablona_obsah.js', 'analytika.js', 'nastaveni_db.js', 'program.js', 'ukazkove.js', 'prava.js', 'zobrazeni.js', 'zakaznici.js', 'pripominky.js', 'controlling.js', 'pd_nanecisto.js', 'objednane.js', 'pd_neprenes.js', 'ukoly_admin.js', 'standard_ock.js', 'testdata.js']
UI = ['ui/cislo_pole.js', 'ui/common.js', 'ui/dialog.js', 'ui/zakulozeni_ui.js', 'ui/cislo_nabidky_ui.js', 'ui/cislo_deal_ui.js', 'ui/kalk_ock.js', 'ui/vice_sachet_ui.js', 'ui/vice_zakazniku_ui.js', 'ui/detail_ui.js', 'ui/techspec_ui.js', 'ui/specdata_ui.js',
      'ui/kryci_ui.js', 'ui/kryci_proj_ui.js', 'ui/plan_plateb_ui.js', 'ui/kalk_proj.js', 'ui/detail_proj_ui.js', 'ui/nabidka_proj_ui.js', 'ui/sod_ui.js', 'ui/objednavka_proj_ui.js',
      'ui/cenik_stari_ui.js', 'ui/cenik_ui.js',
      'ui/zaokrouhleni_ui.js', 'ui/marze_ui.js', 'ui/zakazka_ui.js', 'ui/nahled_word_ui.js', 'ui/schvalovani_ui.js', 'ui/ares_ui.js', 'ui/pd_vazba_ui.js', 'ui/odeslani_pd_ui.js', 'ui/zamek_ui.js', 'ui/build_info_ui.js', 'ui/ukazkove_ui.js', 'ui/vz_tisk_ui.js', 'ui/kontroly_ui.js', 'ui/poznamky_ui.js', 'ui/protokol_ui.js', 'ui/seznam_ui.js', 'ui/zakaznici_ui.js', 'ui/program_ui.js', 'ui/nastaveni_db_ui.js', 'ui/uloziste_ui.js', 'ui/online_ui.js', 'ui/analytika_ui.js', 'ui/sablony_sprava_ui.js', 'ui/podminky_ui.js', 'ui/lhuty_proj_ui.js', 'ui/controlling_ui.js', 'ui/pd_mapa_ui.js', 'ui/pd_nanecisto_ui.js', 'ui/pripominky_ui.js', 'ui/pn_ui.js', 'ui/ukoly_ui.js', 'ui/nastaveni_ui.js', 'ui/historie.js']

# ---- verze: DEN.MĚSÍC.pořadí buildu v daném dni ----
#
# POZOR na dvě různá prostředí (poučení z 5. 8. 2026):
# netlify.toml má `command = "python3 build.py"`, takže tenhle skript běží
# ZNOVU na serveru při každém nasazení. Dokud se verze zvyšovala vždycky,
# nasadila se z commitu v5.8.2 aplikace hlásící v5.8.3 — a podle čísla na
# obrazovce nešlo poznat, co je vlastně nasazené. Na serveru se proto verze
# jen PŘEBÍRÁ z verze.txt; zvyšuje ji výhradně lokální build, jehož výsledek
# se commituje. Ruční `--ver` platí všude (poslední záchrana).
verfile = root / 'verze.txt'
na_serveru = bool(os.environ.get('NETLIFY') or os.environ.get('KNG_NEZVYSOVAT_VERZI'))
#
# POJISTKA PROTI ŠPATNÉMU DNI (20. 8. 2026). Ruční `--ver 21.8.1` zadané
# 20. srpna vyrobilo dávku, která se tvářila, že je z 21. srpna — a protože
# se číslo verze objevuje v názvu souboru, v zámcích variant i v hlídce
# verze, nešlo z ničeho poznat, že je posunuté. Ručně zadaná verze proto
# musí sedět na DNEŠNÍ den a měsíc; kdo opravdu potřebuje jinou (přehrání
# staré dávky), obejde pojistku proměnnou KNG_VERZE_MIMO_DEN=1.
def _hlidka_dne(v):
    d = datetime.date.today()
    try:
        den, mesic = int(v.split('.')[0]), int(v.split('.')[1])
    except (ValueError, IndexError):
        sys.exit(f'CHYBA: verze „{v}" nemá tvar DEN.MĚSÍC.pořadí.')
    if (den, mesic) != (d.day, d.month) and not os.environ.get('KNG_VERZE_MIMO_DEN'):
        sys.exit(f'CHYBA: verze „{v}" neodpovídá dnešku ({d.day}.{d.month}). '
                 f'Konvence je vDEN.MĚSÍC.pořadí — dnes tedy v{d.day}.{d.month}.N. '
                 f'Když to má být schválně, spusťte s KNG_VERZE_MIMO_DEN=1.')

# KONTROLA VERZE V CI (10. 9. 2026, nález J. V.: „nechápu, proč nerespektuješ
# ty nebo netlify pojmenování verzí? stále se nahrává 9.9…, i když už je 10.").
#
# Pojistka `_hlidka_dne` výš hlídá jen VLASTNÍ build. Jenže na pracovním
# notebooku nejde spustit Python, takže se `verze.txt` píše ručně a build.py
# se pouští až na Netlify — a tam se verze schválně jen přebírá, jinak by
# každé znovunasazení staré dávky vyrobilo jiné číslo. Mezi tím dvojím nebyl
# nikdo, kdo by řekl „tohle je z jiného dne": čtyři dávky z 10. září tak odešly
# jako 9.9.5 až 9.9.8.
#
# Tenhle režim doplňuje chybějící článek a pouští ho CI nad každým pushem.
# Měří se proti datu POSLEDNÍHO COMMITU, ne proti dnešku: znovuspuštění běhu
# o dva dny později je běžné a padat kvůli němu nesmí.
def _kontrola_verze():
    v = verfile.read_text().strip() if verfile.exists() else ''
    if not re.fullmatch(r'\d{1,2}\.\d{1,2}\.\d+', v):
        sys.exit(f'CHYBA: verze „{v}" nemá tvar DEN.MĚSÍC.pořadí.')
    try:
        # `%-d` (bez nuly vpředu) umí jen glibc, na Windows ne — proto se čte
        # dvojmístný tvar a nuly se ubírají v Pythonu.
        syrove = subprocess.check_output(
            ['git', 'log', '-1', '--format=%cd', '--date=format:%d.%m'],
            cwd=str(root), stderr=subprocess.DEVNULL).decode().strip()
        den_commitu = '.'.join(str(int(x)) for x in syrove.split('.')) if syrove else ''
    except Exception as e:                       # bez gitu se nekontroluje
        print(f'build.py: datum commitu nezjištěno ({e}), kontrola verze se přeskakuje.')
        return
    if not den_commitu:
        print('build.py: datum commitu prázdné, kontrola verze se přeskakuje.')
        return
    dnes_ver = '.'.join(v.split('.')[:2])
    if dnes_ver != den_commitu:
        sys.exit(f'CHYBA: verze.txt je „{v}", ale poslední commit je z {den_commitu}. '
                 f'Konvence je vDEN.MĚSÍC.pořadí — u téhle dávky tedy v{den_commitu}.N '
                 f'(N = kolikátá dávka toho dne). Opravte verze.txt.')
    print(f'build.py: verze v{v} odpovídá dni commitu ({den_commitu}).')

if '--kontrola-verze' in sys.argv:
    _kontrola_verze()
    sys.exit(0)

if '--ver' in sys.argv:
    ver = sys.argv[sys.argv.index('--ver') + 1]
    _hlidka_dne(ver)
    verfile.write_text(ver + '\n')
elif na_serveru and verfile.exists() and verfile.read_text().strip():
    ver = verfile.read_text().strip()          # verze z gitu, soubor se nepřepisuje
    print(f'build.py: serverové sestavení, verze se přebírá z verze.txt (v{ver})')
else:
    d = datetime.date.today()
    dnes = f'{d.day}.{d.month}'
    last = verfile.read_text().strip() if verfile.exists() else ''
    if last.startswith(dnes + '.'):
        n = int(last.rsplit('.', 1)[1]) + 1
    else:
        n = 1
    ver = f'{dnes}.{n}'
    verfile.write_text(ver + '\n')

def strip_exports(js: str) -> str:
    """Odstraní node-only module.exports (v prohlížeči nemá co dělat)."""
    return re.sub(r"if \(typeof module !== 'undefined'\)\s*\n?\s*module\.exports = \{[^}]*\};?", '', js)

core = '\n'.join(strip_exports((root / 'src' / f).read_text()) for f in CORE)
ui = '\n'.join((root / 'src' / f).read_text() for f in UI) + '\nrender();\n'
jekly = (root / 'src/jekly.json').read_text()

html = (root / 'src/app_template.html').read_text()
# __SESTAVENO__ = den sestavení v ISO tvaru. Aplikace z něj počítá vlastní stáří
# (#40) a razítko přepočtu ceníku (#35). V Node testech se značka nenahrazuje,
# proto ji build_info.js vydává jen po kontrole tvaru.
# Ikona aplikace (11. 8. 2026): SVG ze složky ikona/ se zapeče do html jako
# datová adresa. Drží se tím pravidlo jednoho souboru — favicon jako externí
# soubor by u aplikace otevřené z disku nebo z přílohy vedl do prázdna.
import base64
ikona_svg = (root / 'src' / 'ikona.svg')
ikona_b64 = base64.b64encode(ikona_svg.read_bytes()).decode('ascii') if ikona_svg.exists() else ''
# Favicon je od 12. 8. 2026 vlastní obrázek (znak dolaru), ne zmenšenina loga:
# v liště prohlížeče se z 16 px loga stejně nic nepozná. Když soubor chybí,
# spadne se zpátky na ikonu aplikace, ať karta nikdy nezůstane bez obrázku.
favicon_svg = (root / 'src' / 'favicon.svg')
favicon_b64 = (base64.b64encode(favicon_svg.read_bytes()).decode('ascii')
               if favicon_svg.exists() else ikona_b64)
# Favicon TESTOVACÍHO webu (16. 9. 2026): týž znak, jen červený. Zapéká se
# spolu s ostrým a přepíná se až ZA BĚHU podle PROSTREDI ze serveru — build
# je jeden pro oba weby, takže vybírat při sestavení by znamenalo dvě různá
# sestavení a testovalo by se něco jiného, než co pojede ostře.
favicon_test = (root / 'src' / 'favicon_test.svg')
favicon_test_b64 = (base64.b64encode(favicon_test.read_bytes()).decode('ascii')
                    if favicon_test.exists() else favicon_b64)

# Ikona programu = znak dolaru jako favicon (17. 8. 2026), ale v hlavičce
# SVĚTLE ZELENÝ (17. 8. večer): hlavička je tmavá a tmavě modrý znak na ní
# nebyl vidět. Zdroj: src/ikona_hlavicka.svg; když chybí, spadne na favicon.
ikona_hlavicka = (root / 'src' / 'ikona_hlavicka.svg')
ikona_hlavicka_b64 = (base64.b64encode(ikona_hlavicka.read_bytes()).decode('ascii')
                      if ikona_hlavicka.exists() else favicon_b64)
html = (html.replace('/*__CORE__*/', core).replace('/*__JEKLY__*/', jekly)
            .replace('/*__UI__*/', ui).replace('__VERZE__', 'v' + ver)
            .replace('__SESTAVENO__', datetime.date.today().isoformat())
            .replace('__IKONA_B64__', ikona_hlavicka_b64)
            .replace('__FAVICON_TEST_B64__', favicon_test_b64)
            .replace('__FAVICON_B64__', favicon_b64))

# Autorská poznámka (#530, pokyn J. V. 27. 10. 2026): HTML komentář hned za
# <!DOCTYPE html> — uživatel ho nevidí, ale nese ho každé nasazení. Hlídá
# src/test_autorstvi.js (znění musí sedět s AUTORSTVI.md).
AUTORSTVI = 'Autor programu Jaroslav Vendl (2026)'
html = re.sub(r'^(<!DOCTYPE html>\n?)', lambda m: m.group(1) + '<!-- ' + AUTORSTVI + ' -->\n', html, count=1)
if not html.startswith('<!DOCTYPE html>\n<!-- ' + AUTORSTVI + ' -->'):
    sys.exit('build.py: autorská poznámka se do dist/kalkulacka.html nevložila (#530)')

(root / 'dist').mkdir(exist_ok=True)
(root / 'dist/kalkulacka.html').write_text(html)
shutil.copy(root / 'dist/kalkulacka.html', root / 'dist/index.html')
shutil.copy(root / 'dist/kalkulacka.html', root / f'dist/kalkulacka_v{ver}.html')
# #926 bod 3 (dávka SA7, J. V. 21. 12. 2026): COOP/CORP jdou souborem dist/_headers,
# z netlify.toml je Netlify nedoručil. Hlídá netlify/test_funkce.mjs.
shutil.copy(root / 'netlify/_headers', root / 'dist/_headers')
print(f'OK -> dist/kalkulacka.html + dist/index.html + dist/kalkulacka_v{ver}.html + dist/_headers  (Kalkulačka v{ver})')
