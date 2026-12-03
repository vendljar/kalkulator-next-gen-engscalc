# Zpráva koordinaci — Pipedrive API integrace, 3. 12. 2026

Rozhodnutí J. V. 3. 12. a prosba o srovnání zastaralých řádků v předávce.

## Rozhodnutí J. V. 3. 12.

1. **KL-I1** (test KL × Pipedrive 30. 11., `podklady/kola/STAV_KL_PIPEDRIVE_2026-11-30.md` ve větvi
   `claude/testovani-kl-pipedrive`): automatizace v účtu, která při založení dealu plnila Splatnost 14 a První / Druhou
   splátku 50 / 40 i u PROJ, je **vypnutá**. Návod ani úprava u integrátora se nedělá.
2. **Limit smluvních pokut (%)**: v Pipedrive zůstává 0 = limit se neuplatňuje (rozhodnutí 23. 10. platí), nic neměnit.

## Zastaralé řádky k srovnání (J. V. prosí koordinaci o opravu)

- PREDAVKA integrace, „Čeká na J. V.“: „Token Pipedrive na test; první zápis poznámky šachet a organizace (K40c N6)“ —
  token je na testu od 18. 11., zápis ověřen (kola 55–74). „Pole DIČ v Pipedrive — odložit“ — pole DIČ integrátor
  založil 20. 11., mapa polí 72/72 spárována 23. 11.
- PREDAVKA integrace, „Trvalé pokyny“ (Pipedrive): odkaz na sezení `session_01HpevFD8dLfB4Keo5veExeG` je starý,
  integraci API vede `session_018mwHQH2VbzEGsfhA7qLA3p`; věta „#553 … čeká na pole Vygenerovat nabídku, Odkaz na
  kalkulaci a automatizaci“ — obě pole i automatizace hotové od 20. 11., webhook na testu funguje od 23. 11.
- `podklady/PIPEDRIVE_SPUSTENI.md` je „Stav k 25. 11.“: C1 / C2 mezitím pokročily (main v2.12.5 nasazen 3. 12. s KLP,
  zápis na main vypnutý do #850 a #857); C9 rozhodnuto 30. 11. (zápis na testu zůstává jen pro dealy TEST); A10 (PD2)
  hotovo v25.11.6.

Sezení Pipedrive API integrace kód ani soubory koordinace nemění.
