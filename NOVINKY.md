# Novinky v7.12.2

Oproti v2.12.5. Podrobně: CHANGELOG.md.

- Nové: ZK2: dialog „Uložit i do karty zákazníka“ se vracel po každém uložení (vada z ostrého provozu).
- Nové: PN2: rozhraní „Pipedrive – nepřeneseno“ — volba při tisku bez dealu, informační okno, filtr v připomínkách, značka v Přehledu, ruční „Dohrát do Piped…
- Nové: Nabídka OCK: ruční položka v ceně šachty (samostatně jen na přání), zápis do řádku specifikace, kapitola VI. ZÁRUKA.
- Nové: Minimální marže po slevě jako hranice schvalování (pod ní rozhoduje jen vedoucí nebo administrátor; tvrdá pojistka jen pro ztrátu).
- Nové: /api/schvalovani na ostrém webu vypisoval žádosti kalkulací TEST i ostatním rolím.
- Opraveno: Potvrzení prodeje vítězi hlásí jako prázdná pole, která krycí list vítěze ukazuje vyplněná.
- Opraveno: Kontakty dealu se nepřepíší na vítěze, když organizace dealu už vítěz je („shoda“).
- Opraveno: Po KLP si odporují texty o kontaktech dealu vítěze: potvrzení prodeje (přepíše zápis prodeje) × blok po zápisu organizace a protokol (doplnit ručně p…
- Jinak: vytištěnou nabídku smí autor do 30 minut od prvního tisku sám opravit („Opravit nabídku“); u tisku nabídky bez dealu se aplikace zeptá, zda deal doplníte později. Po nasazení obnovte stránku (Ctrl+F5); zápis do Pipedrive na ostrém webu zůstává vypnutý.
