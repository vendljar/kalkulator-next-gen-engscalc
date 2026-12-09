# #894 UA1 — Úkoly administrátora v horní liště (návrh, 9. 12. 2026)

Zadání J. V. 9. 12. 2026: „potřeboval bych mít v horní liště nějakou informativní ikonu s počtem úkolů,
které na mě jako administrátora čekají na schválení nebo zpracování.“ Vizuální návrh (HTML, tři varianty,
prázdný stav) byl artefakt ve vlákně projektu; J. V. zvolil **variantu A**.

## Varianta A (zvolená)

- Bílé tlačítko „Úkoly N“ hned za jménem v liště, jen administrátor, ne v náhledu cizího pohledu.
- Odznak: červený, když čeká schválení slevy nebo cenové výjimky (blokuje obchodníkovi tisk), jinak
  oranžový, šedá nula, když nic nečeká.
- Administrátorovi nahrazuje tlačítka „💬 Připomínky“ a „⚠ Pipedrive – nepřeneseno“ (vedoucí
  a obchodník je mají dál). „⚠ Zkopírovat zálohu na Disk teď“ v liště zůstává — kopii smí prohlížeč
  pustit jen z kliku a jde o jednorázovou akci; v panelu je navíc jako řádek.
- Panel pod lištou: skupiny podle druhu, nejvýš 8 řádků na skupinu, „Otevřít vše“, proklik z řádku,
  „Nic nečeká“, obnova po přihlášení, při otevření panelu a každých 5 min (jen viditelná karta).

## Co se počítá a odkud

| skupina | co | zdroj | proklik |
|---|---|---|---|
| Schválení slev a výjimek | rejstřík ve stavu „čeká na schválení“ (sleva OCK/PROJ, cenová výjimka) | `GET /api/schvalovani` (bez částek, kontrola neznámých klíčů) | záložka Schvalování slev, otevření zakázky |
| Připomínky | nepřečtené správcem, bez zrcadel Pipedrive | `PRIP.sp.seznam` (`/api/pripominky`) | Nastavení → Připomínky, vybraná položka |
| Pipedrive – nepřeneseno | záznamy a smazané zakázky (jako `pnUiPocet`) | `/api/pd/neprenes` | panel Pipedrive – nepřeneseno |
| Databáze a zálohy | kopie na Disk čeká, nepotvrzené varování retence, chyba posledního otisku | `ONLINE_STAV` | spuštění kopie / Nastavení → Databáze |

Nepočítá se (není to fronta): odemčení odeslané nabídky a prodeje, nové účty, zveřejnění ceníku
a šablon, odznak „NELZE POSOUDIT“. Po #849 může přibýt potvrzení zákazníka do Pipedrive.

Serverová část se nemění (žádná nová cesta API).
