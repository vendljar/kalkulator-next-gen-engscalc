// Z0 (#628): podíl komentářů a bílých znaků v modulech buildu — jen čte.
//   NODE_PATH=$(npm root -g) node nastroje/mereni/komentare.cjs
// Komentáře odstraní překladač TypeScriptu (removeComments, bez změny kódu),
// takže výsledek je odhad „kolik by ubralo odstranění komentářů při sestavení“.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ts = require('typescript');
const root = path.resolve(__dirname, '../..');
const b = fs.readFileSync(path.join(root, 'build.py'), 'utf8');
const sez = j => [...b.match(new RegExp('^' + j + '\\s*=\\s*\\[([\\s\\S]*?)\\]', 'm'))[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
let puv = 0, bez = 0, puvGz = 0, bezGz = 0; const rad = [];
for (const f of [...sez('CORE'), ...sez('UI')]) {
  const t = fs.readFileSync(path.join(root, 'src', f), 'utf8');
  const out = ts.transpileModule(t, { compilerOptions: { removeComments: true, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.None } }).outputText
    .split('\n').map(l => l.trim()).filter(Boolean).join('\n');
  const a = Buffer.byteLength(t), c = Buffer.byteLength(out);
  puv += a; bez += c; puvGz += zlib.gzipSync(t).length; bezGz += zlib.gzipSync(out).length;
  rad.push([f, a, c]);
}
console.log(`moduly buildu: ${(puv / 1e6).toFixed(2)} MB → bez komentářů a odsazení ${(bez / 1e6).toFixed(2)} MB (${(100 * (1 - bez / puv)).toFixed(0)} % méně)`);
console.log(`gzip: ${(puvGz / 1e6).toFixed(2)} MB → ${(bezGz / 1e6).toFixed(2)} MB`);
console.log('Největší podíl komentářů (kB původně → bez):');
rad.sort((x, y) => (y[1] - y[2]) - (x[1] - x[2])).slice(0, 12)
  .forEach(([f, a, c]) => console.log(`  ${f.padEnd(30)} ${(a / 1e3).toFixed(0).padStart(5)} → ${(c / 1e3).toFixed(0).padStart(5)}  (${(100 * (1 - c / a)).toFixed(0)} %)`));
