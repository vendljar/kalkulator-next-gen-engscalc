# Revize #902 PZ1 — Popis záměru OCK v jednom poli (poradce, 16. 12. 2026)

Rozdíl: `origin/claude/integrace-16-10...claude/project-thread-sy0eb0` (HEAD 95734ab4),
12 souborů, +517 / −15. Revize jen čtením, kód beze změny.

## Verdikt: SLOUČIT

Žádný blokující nález. Dotisk odeslaných nabídek, zámek a ceny drží. Čtyři menší
nálezy (N1–N4) jdou opravit později, nebo je stačí potvrdit.

## Co jsem ověřil

| Oblast | Výsledek | Jak |
|---|---|---|
| Neupravené pole = týž Word | ✅ bajtově shodný `document.xml` | skutečné šablony CN v20 z testu (nabidka v10, _en/_de/_fr v9, jen GET `/api/sablony`), plus CZ přeložená do EN za běhu; test sám má jen syntetický výřez |
| Ruční text ve Wordu | ✅ | pořadí podle pole, „Naše…“ a „Skladba“ jen jednou, zalomení `<w:br/>`, žádný zbylý `{{…}}` navíc (zbývají jen `NAB_ZARUKA_KAP` a `NAB_CISLO_PREDANI`, ty zůstávají i bez PZ1) |
| Modré věty | ✅ | upravená věta „Naše…“ zůstane modrá i bez opláštění ve specifikaci (vzor `{{OPLASTENI_VETA}}` je v šabloně pořád) |
| Odeslaná před PZ1 | ✅ postaru | `nabidkaPz1Tisk` = zámek + `zmrazenoPodminky.pz1Tisk === 1`; bez značky `popisOck` chybí a Word i náhled jdou starou cestou (test H) |
| Zmrazení | ✅ | `kryciZmrazPodminky` běží jen při prvním zámku (`prvni` v zamek_ui.js), PŘED `zamekSnimekSpocti`. Snímek kopíruje celé `kryci`, takže nese i `zmrazenoPopisOck`, a server ho ověří proti datům. `popisZameruOck` není pole KRYCI_SEKCE, proto ho `zamekKryciPoleStav` drží jako „zmrazeno“ a `zamekDataPorovnani` hlídá změnu dat na serveru |
| Dotisk po změně ZAK.popisZameru | ✅ | po zámku změněný Popis PROJ dotisk OCK nezmění, CZ (test G) i EN (moje zkouška: anglická věta podle typu šachty zůstala) |
| Klon | ✅ | klon nese ruční text i staré `zmrazenoPopisOck`. To nevadí: nezamčená varianta zmrazený text nečte a při dalším zámku se přepočítá |
| Ceny | ✅ | text, ne výpočet; test F, porovnání sestavení 403/403 SHODA |
| PROJ | ✅ | nabídka PROJ dál tiskne `ZAK.popisZameru` (test F). SoD `popisOck` odřízne (zlatá VS 319/319) |
| Překlady | ✅ | výchozí odstavce přes slovník, upravená věta o opláštění se přeloží po částech, ručně psaný odstavec zůstane a nabídka to ohlásí |
| Sady | ✅ | `test_902_pz1_popis.js` 33/33, k tomu 27 sad, které sahají na popis, opláštění nebo zmrazení (k13, k18, nz, o7, o10, zmrazeni_kl, rozhodnuti_k16/sod, vz_*, np_nahled_word, pd2_tisk_cn, …), všechny kód 0 |

## Nálezy

**N1 (střední, rozhodnutí J. V.): výchozí první odstavec OCK pořád bere Popis záměru PROJ.**
`nabidkaPopisOckVychoziOdst` skládá první odstavec z `nabidkaPopisZameru(zak)`, tedy
z `ZAK.popisZameru`. To je pole nabídky PROJ, na kartě OCK už není. U nezamčené varianty
s neupraveným polem tak úprava popisu na kartě PROJ potichu změní i úvodní text OCK.
Štítek přitom hlásí „výchozí · sleduje specifikaci“. Návrh: nechat (stará data se tím
nepřevádějí) a štítek doplnit o „…a Popis záměru PROJ“, nebo vazbu zrušit a brát jen
větu podle typu šachty. Doporučuji nechat a jen upravit štítek.

**N2 (nízká): upozornění v pruhu náhledu odkazuje na pole, které na kartě OCK není.**
`nahled_word.js` `nwVarovani` dál hlásí „Popis záměru není vyplněný — použije se věta
podle typu šachty“, kdykoli je `ZAK.popisZameru` prázdné a pole OCK není upravené.
U zakázky jen OCK to obchodník nemá kde vyplnit, jedině přepsáním pole OCK. Návrh:
u `data.popisOck` hlášku vypustit, nebo ji přepsat na „první odstavec je věta podle typu šachty“.

**N3 (nízká): zvýraznění nepřeložených textů nezná ruční Popis záměru OCK.**
Online tisk (`zakazka_ui.js` ~1203) a náhled (`nahled_word_ui.js` ~239) předávají do
`neprelozenoRucne` dál `vt.zak.popisZameru`, ale ne odstavce `popisOck`. V cizojazyčném
náhledu se proto ručně psaný odstavec OCK obarví žlutě jako chybějící překlad, přestože
ho PZ1 už hlásí vlastní větou. Týká se jen obrazovky, Word to nemění. Návrh: přidat do seznamu
`data.popisOck.odstavce` (jen ty, které jsou ručně upravené).

**N4 (informace): online tisk CN OCK nově nese všechny čtyři odstavce.**
`nabidkaOckDokument` dřív tiskl jen záměr a větu o opláštění. Teď tiskne i „Naše
nabídka…“ a „Nabídka se skládá…“, takže odpovídá Wordu. Platí jen pro varianty s PZ1,
odeslané před ním zůstávají. Modré podtržení online tisk nemá, stejně jako dřív.
Porovnání sestavení online tisk nesrovnává, proto to tu jen uvádím. J. V. to uvidí
při kontrole na testu.

## Okrajové věci bez nálezu
- Když `nabidkaPopisOckVychoziVarianty` při zámku spadne (`vypocetZ` vyhodí chybu),
  `zmrazenoPopisOck` chybí a dotisk složí text živě. Bez výpočtu ale zámek
  nevznikne (`zamekVysledekSpocti` běží před ním), takže reálně nehrozí.
- `zmrazenoPopisOck` posílá klient a server ho jen kopíruje do snímku. Důvěra je stejná
  jako u ručních hodnot krycího listu, nic nového.

## Doporučení
Sloučit do integrace a test. N1 dát J. V. na kartu (doporučení: nechat, upravit štítek).
N2 a N3 opravit jednou malou dávkou nebo přibalit k další dávce UIX.
