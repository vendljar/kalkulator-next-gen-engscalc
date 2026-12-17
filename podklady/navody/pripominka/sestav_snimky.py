"""Složí harness snímků návodu Připomínka z manual/snimky_auto.mjs + snimky_vlozka.mjs.
Použití: python3 podklady/navody/pripominka/sestav_snimky.py /tmp/nav/snimky_nav.mjs
Pak: NAV_OUT=/tmp/nav/out ADMIN_EMAIL=spravce@priklad.cz NODE_PATH=$(npm root -g) node /tmp/nav/snimky_nav.mjs /tmp/nav/snimky.json
"""
import sys, os
koren = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
s = open(os.path.join(koren, 'manual/snimky_auto.mjs')).read()
v = open(os.path.join(os.path.dirname(__file__), 'snimky_vlozka.mjs')).read()
i = s.index('/* ---- kap. 34: připomínky z aplikace'); j = s.index('/* ---------- odevzdání')
t = s[:i] + v + '\n' + s[j:]
t = t.replace("const KOREN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');", "const KOREN = " + repr(koren) + ";")
t = t.replace("if (path.resolve(VYSTUP).startsWith(KOREN + path.sep)) {", "if (false) {")
t = t.replace("viewport: { width: 1360, height: 900 } }", "viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2 }")
open(sys.argv[1], 'w').write(t)
