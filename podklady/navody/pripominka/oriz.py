"""Ořez snímků z /tmp/nav/out do /tmp/nav/img (obrázky pro navod_docx.py)."""
from PIL import Image
O, I = '/tmp/nav/out/', '/tmp/nav/img/'
c = {'c1_tlacitko': ('n1b_tlacitko_detail', (262, 112, 578, 202)), 'c1b_tlacitko_cislo': ('n8_tlacitko_cislo', (262, 99, 578, 202)),
     'c2_panel': ('n3_panel_vyplneny', (1860, 0, 2720, 1800)), 'c3_editor': ('n4_editor_znacky', None),
     'c4_klik': ('n5_klik_na_prvek', (0, 0, 2720, 1420)), 'c5_oznaceno': ('n6_panel_oznaceno', (1860, 1040, 2720, 1800)),
     'c7_moje': ('n9_moje_pripominky', (1860, 0, 2720, 1080))}
for k, (n, b) in c.items():
    im = Image.open(O + n + '.png').convert('RGB')
    im = im.crop(b) if b else im
    if im.width > 1800: im = im.resize((1800, int(im.height * 1800 / im.width)))
    im.save(I + k + '.png')
