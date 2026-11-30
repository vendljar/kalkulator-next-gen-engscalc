# STAV — krycí list → Pipedrive, 4 nové TEST kalkulace (30. 11. 2026)

Stav: **ROZPRACOVÁNO (WIP)**. Test v30.11.1 (`/api/zdravi`), `origin/test` 44638b53. Main nic.
Souhlas J. V. se zápisem na testengscalc dán v tomto sezení 30. 11.; zápis do TEST dealů povolen J. V. 30. 11.

## Záznamy v Pipedrive (založeno tímto sezením)

- Organizace: 1877 „TEST KL Pipedrive s.r.o.“ (zákazník), 1878 „TEST KL Vítěz s.r.o.“ (vítěz VZ),
  1879 „TEST KL Podpisová firma s.r.o.“ (Podepisující firma); smyšlená IČO 9993001x/2x/3x.
- Osoby (smyšlené, `@priklad.cz`): 2939–2945.
- Dealy: 444 (OCK základní), 445 (OCK víc šachet), 446 (OCK víc zákazníků), 447 (PROJ plán plateb).
- Zakázky (plán): `TEST - 2026 - OPR - CN - 9991` / `9992` / `9993`, `TEST - 2026 - OVP - CN - 9994`.

## Cesta vazby

Webhook „Vygenerovat nabídku“ je omezený na deal 432 a nemění se. Vazba bez změny automatizace: deal id
v Controllingu (administrátor, `ctrlUiPdDeal`) + pole dealu „Odkaz na kalkulaci“ míří na kalkulaci
(`pd_overeni.mjs`, zdroj „odkaz“). Stav „čeká / V pořádku“ se týká jen vazby z webhooku — zde nevzniká.
