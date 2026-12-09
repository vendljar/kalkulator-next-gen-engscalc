/* ZÁLOHY PŘI OBJEMU — RYCHLÁ VARIANTA (ZT, 8. 12. 2026).
 *
 * Tytéž scénáře a kontroly jako netlify/test_zalohy_objem.mjs (#522, #523,
 * #527), jen s kratším zpožděním simulovaného úložiště a úměrně kratšími
 * rozpočty kroků (KNG_OBJEM_RYCHLE=1). Proč: 13 mutací #522/#527 chytala jen
 * plná objemová sada (~50 s na mutaci); tahle je pustí rychleji. Plná sada
 * zůstává v kroku sady i v seznamu mutací — nic se neubírá.
 * Spuštění: node netlify/test_zalohy_objem_rychly.mjs */
process.env.KNG_OBJEM_RYCHLE = '1';
await import('./test_zalohy_objem.mjs');
