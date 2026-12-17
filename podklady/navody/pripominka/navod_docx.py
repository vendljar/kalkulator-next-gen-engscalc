import sys
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
IMG='/tmp/nav/img/'
OUT=sys.argv[1]
d=Document()
s=d.sections[0]
s.page_width=Cm(21); s.page_height=Cm(29.7)
s.left_margin=s.right_margin=Cm(1.6); s.top_margin=Cm(1.3); s.bottom_margin=Cm(1.2)
st=d.styles['Normal']; st.font.name='Calibri'; st.font.size=Pt(10)
st.element.rPr.rFonts.set(qn('w:eastAsia'),'Calibri')
st.paragraph_format.space_after=Pt(3); st.paragraph_format.line_spacing=1.05
MODRA=RGBColor(0x0b,0x2a,0x5e); ORANZ=RGBColor(0xb4,0x53,0x09)
# zápatí
fp=s.footer.paragraphs[0]; fp.alignment=WD_ALIGN_PARAGRAPH.CENTER
r=fp.add_run('Kalkulačka – Připomínka k aplikaci · návod pro obchodníky · verze aplikace v17.12.2'); r.font.size=Pt(8); r.font.color.rgb=RGBColor(0x66,0x66,0x66)

def shade(cell, barva):
    tcPr=cell._tc.get_or_add_tcPr(); sh=OxmlElement('w:shd'); sh.set(qn('w:val'),'clear'); sh.set(qn('w:color'),'auto'); sh.set(qn('w:fill'),barva); tcPr.append(sh)
def bez_okraju(t):
    tbl=t._tbl; pr=tbl.tblPr; b=OxmlElement('w:tblBorders')
    for e in ('top','left','bottom','right','insideH','insideV'):
        x=OxmlElement('w:'+e); x.set(qn('w:val'),'nil'); b.append(x)
    pr.append(b)
def nadpis(text, uroven=1):
    p=d.add_paragraph(); r=p.add_run(text); r.bold=True
    r.font.size=Pt(18 if uroven==0 else 12); r.font.color.rgb=MODRA if uroven==0 else ORANZ
    p.paragraph_format.space_before=Pt(0 if uroven==0 else 7); p.paragraph_format.space_after=Pt(3)
    p.paragraph_format.keep_with_next=True
    return p
def odst(cil, text, **kw):
    p=cil.add_paragraph() if hasattr(cil,'add_paragraph') else cil
    # text s **tučným**
    casti=text.split('**')
    for i,c in enumerate(casti):
        r=p.add_run(c); r.bold=(i%2==1)
        if kw.get('size'): r.font.size=Pt(kw['size'])
    if kw.get('bullet'): p.style=d.styles['List Bullet']
    p.paragraph_format.space_after=Pt(kw.get('after',3))
    return p
def bunka_text(cell, odstavce, bullet=False):
    cell.paragraphs[0].text=''
    prvni=True
    for t in odstavce:
        p=cell.paragraphs[0] if prvni else cell.add_paragraph(); prvni=False
        if isinstance(t,tuple): t,b=t
        else: b=bullet
        odst(p,t)
        if b: p.style=d.styles['List Bullet']
def obrazek(cell, soubor, sirka, popis=None):
    p=cell.paragraphs[0] if not cell.paragraphs[0].text and not cell.paragraphs[0].runs else cell.add_paragraph()
    p.alignment=WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(IMG+soubor, width=Cm(sirka))
    p.paragraph_format.space_after=Pt(1)
    if popis:
        q=cell.add_paragraph(); q.alignment=WD_ALIGN_PARAGRAPH.CENTER
        r=q.add_run(popis); r.italic=True; r.font.size=Pt(8); r.font.color.rgb=RGBColor(0x55,0x55,0x55)
        q.paragraph_format.space_after=Pt(2)
def dvoj(levy_sirka, pravy_sirka):
    t=d.add_table(rows=1, cols=2); bez_okraju(t); t.alignment=WD_TABLE_ALIGNMENT.CENTER; t.autofit=False
    a,b=t.rows[0].cells; a.width=Cm(levy_sirka); b.width=Cm(pravy_sirka)
    return a,b

# ===== STRANA 1 =====
nadpis('Připomínka k aplikaci', 0)
odst(d,'Návod pro obchodníky: jak nahlásit chybu, nesedící cenu, návrh nebo dotaz přímo z kalkulačky '
     'a kde potom najdete odpověď. Zabere to minutu a správce hned vidí, o jakou obrazovku a zakázku jde.', after=4)

nadpis('1. Otevřete panel')
a,b=dvoj(12.2,5.6)
bunka_text(a,['Vpravo dole na každé obrazovce je modré tlačítko **Připomínka**. Klikněte na něj a zprava se vysune panel '
  '**Připomínka k aplikaci** se dvěma záložkami: **Nová připomínka** a **Moje připomínky**.',
  'Rozepsanou zakázku nijak neovlivníte: panel je nad aplikací, a když ho zavřete křížkem ✕, práce pokračuje tam, kde jste skončili.',
  'Tlačítko vidí jen uživatelé, kterým správce funkci zapnul. Pokud ho nevidíte, obraťte se na správce.'])
obrazek(b,'c1_tlacitko.png',4.2,'Tlačítko vpravo dole')

a,b=dvoj(11.4,6.4)
pa=a
nadpis_cell=lambda cell,text: (lambda p:(setattr(p.runs[0].font,'size',Pt(12)),))(None)
def nad_v_bunce(cell, text, prvni=False):
    p=cell.paragraphs[0] if prvni else cell.add_paragraph()
    r=p.add_run(text); r.bold=True; r.font.size=Pt(12); r.font.color.rgb=ORANZ
    p.paragraph_format.space_before=Pt(0 if prvni else 7); p.paragraph_format.space_after=Pt(3)
def text_v_bunce(cell, t, bullet=False):
    p=cell.add_paragraph(); odst(p,t)
    if bullet: p.style=d.styles['List Bullet']
nad_v_bunce(a,'2. Zvolte, co chcete nahlásit',True)
text_v_bunce(a,'V části **1 · Co chcete nahlásit?** klikněte na jednu ze čtyř dlaždic:')
for t in ['**Chyba** – něco nefunguje (tlačítko nereaguje, okno se nezavře, tisk vypadá špatně).',
          '**Cena** – cena nesedí (položka nebo součet vychází jinak, než čekáte).',
          '**Návrh** – šlo by to líp (co by vám ušetřilo práci).',
          '**Dotaz** – nevíte, jak na to.']:
    text_v_bunce(a,t,True)
nad_v_bunce(a,'3. Popište to vlastními slovy')
text_v_bunce(a,'Do pole **2 · Popište to vlastními slovy** napište, co jste dělali a co se stalo, případně jakou hodnotu jste čekali. '
  'Po výběru typu se v poli objeví nápověda, co napsat. Stačí pár vět, nejméně však 10 znaků.')
text_v_bunce(a,'Tlačítko **Odeslat připomínku** zůstane šedé, dokud nezvolíte typ a nenapíšete popis.')
nad_v_bunce(a,'4. Ukažte, kde to je (nepovinné)')
text_v_bunce(a,'V části **3 · Kde to je?** máte dvě možnosti. Můžete použít jednu, obě, nebo žádnou.')
text_v_bunce(a,'**Zakroužkovat problém na snímku** – otevře se snímek obrazovky přes celé okno. Nahoře zvolte **Rámeček** nebo **Kroužek** '
  'a tažením myši ho nakreslete přes místo s problémem. Značek může být víc. **Zpět** (nebo Ctrl+Z) vrátí poslední značku, '
  '**Smazat vše** je odstraní. **Hotovo** vyznačení uloží, **Zrušit** (nebo Esc) ho zahodí.', True)
text_v_bunce(a,'**Kliknout na prvek** – panel se schová a nahoře se objeví lišta „Klikněte na místo, kterého se připomínka týká“. '
  'Prvek pod myší se orámuje; kliknutím ho označíte. Kliknutí prvek nespustí, takže se nic neuloží ani nepřepne. '
  'Označený prvek se v panelu ukáže jako štítek 📍, křížkem ho zrušíte. Lištu zavře **Zrušit** nebo Esc.', True)
obrazek(b,'c2_panel.png',5.6,'Panel Nová připomínka: zvolený typ Cena a popis')

# ===== STRANA 2 =====
p=d.add_paragraph(); p.paragraph_format.page_break_before=True; p.paragraph_format.space_after=Pt(0)
a,b=dvoj(9.0,8.8)
obrazek(a,'c3_editor.png',8.6,'Zakroužkovat problém na snímku: rámeček kolem ceny')
obrazek(b,'c4_klik.png',8.6,'Kliknout na prvek: orámovaný prvek pod myší')

nadpis('5. Co se přiloží automaticky')
a,b=dvoj(11.8,6.0)
bunka_text(a,['Rámeček **Přiložíme automaticky – nic nevyplňujete** ukazuje, co odejde spolu s vaším textem:'])
for t in ['**obrazovka**, na které právě jste (např. Kalkulace OCK),',
          '**zakázka** – číslo nabídky a otevřená varianta,',
          '**verze aplikace**,',
          '**snímek obrazovky** (náhled vlevo), pokud je zaškrtnuté **Přiložit snímek obrazovky**.']:
    text_v_bunce(a,t,True)
text_v_bunce(a,'Snímek se pořídí v okamžiku odeslání, takže odpovídá tomu, co máte na obrazovce. Když jste na snímku něco zakroužkovali, '
  'odejde přesně ten snímek se značkami. **Pořídit nový snímek** nahradí náhled aktuální obrazovkou (dosavadní značky se tím smažou). '
  'Když snímek odškrtnete, odejde jen popis obrazovky a vyznačená místa se neodešlou. Panel samotný ani hesla na snímku nejsou.')
obrazek(b,'c5_oznaceno.png',5.6,'Vyznačené místo, označený prvek a přílohy')

a,b=dvoj(11.8,6.0)
nad_v_bunce(a,'6. Odešlete',True)
text_v_bunce(a,'Klikněte na **Odeslat připomínku**. Panel poděkuje a ukáže **číslo připomínky** (např. P-0001) a co bude dál: '
  'správce si připomínku přečte, rozhodne, jestli jde o opravu, návrh nebo dotaz, a odpověď vám přijde do aplikace. '
  'Tlačítkem **Napsat další** založíte další připomínku.')
text_v_bunce(a,'Odesláním se nic v zakázce nezmění. Počet připomínek za den je omezený; když limit vyčerpáte, aplikace to napíše.')
nad_v_bunce(a,'7. Sledujte stav a odpověď v záložce Moje připomínky')
text_v_bunce(a,'Když správce odpoví, objeví se na tlačítku **Připomínka** červené číslo s počtem nových odpovědí. '
  'Kliknutím se panel otevře rovnou na záložce **Moje připomínky**. Nová odpověď je orámovaná a označená „● nová odpověď“; '
  'otevřením záložky se označí jako přečtená a číslo zmizí.')
text_v_bunce(a,'Každá karta ukazuje číslo, stav, typ a datum, váš text, průběh **Přijato → Řeší se → Testuje se → Hotovo** '
  'a **odpověď správce** s datem. Oranžově je označená odpověď u připomínky, která byla odložena, zamítnuta nebo je duplicitní '
  's jinou (pak je uvedeno, se kterou).')
obrazek(b,'c1b_tlacitko_cislo.png',3.6,'Nová odpověď na tlačítku')
obrazek(b,'c7_moje.png',5.6,'Záložka Moje připomínky')

nadpis('Tipy')
for t in ['Jedna připomínka = jedna věc. Dvě různé chyby pošlete zvlášť, ať se dají řešit nezávisle.',
          'U ceny napište, která položka nesedí a jakou hodnotu jste čekali. Zakroužkujte ji na snímku.',
          'Než připomínku odešlete, otevřete zakázku a obrazovku, které se týká. Správce pak vidí přesně totéž co vy.']:
    odst(d,t,bullet=True,after=1)
d.save(OUT)
