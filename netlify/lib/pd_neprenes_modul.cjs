/* ============================================================
 * JÁDRO „PIPEDRIVE – NEPŘENESENO“ PRO SERVER (#857 PN1)
 *
 * Stejný důvod jako pripominky_modul.cjs: knihovny serveru potřebují čistou
 * logiku ze src/pd_neprenes.js. `require` musí být skutečný příkaz CommonJS
 * s doslovnou cestou, aby ho bundler Netlify vystopoval. Globální pomocníky
 * jádra (prodStav, ridiciVarianta, zamekCisloZobraz) čte modul přes `typeof`
 * až při volání — jádro je načtené dřív (jadro_moduly.cjs).
 * ============================================================ */
module.exports = require('../../src/pd_neprenes.js');
