/* ZK2 #877 (revize koordinace Z1, 7. 12. 2026): pravidlo TEST (src/cislo_deal.js)
 * pro /api/zakaznici BEZ celého jádra — ze stejného důvodu jako zakaznici_modul.cjs
 * (studený start; test_funkce hlídá, že zakaznici.mjs jádro netahá). Soubor je .cjs,
 * aby bundler Netlify cestu v `require` vystopoval. Funkce cdCisloTest, cdZakazkaTest,
 * cdDealTest a cdTestViditelne nemají závislosti. */
module.exports = require('../../src/cislo_deal.js');
