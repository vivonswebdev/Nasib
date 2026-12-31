// Les sommes écrites à la main : chaque écriture courante doit donner le bon nombre, et rester la même après remise en forme.
const M = require('../src/montant.js'); let ok = 0; const bad = [], eq = (s, got, want) => got === want ? ok++ : bad.push(`${JSON.stringify(s)} : lu ${got}, attendu ${want}`);
const CASES = { '250000': 250000, '250 000': 250000, '250.000': 250000, '250,000': 250000, '250’000': 250000, '1.250.000': 1250000, '1,250,000': 1250000, '1 250 000': 1250000, '1\u202f250\u00a0000': 1250000, '1.250.000,50': 1250000.5, '1,250,000.50': 1250000.5, '1 250 000,5': 1250000.5,
  '12.50': 12.5, '12,50': 12.5, '12,5': 12.5, '0,5': .5, '0.125': .125, '0,125': .125, '1.000': 1000, '1,000': 1000, '999.999': 999999, '1234,567': 1234.567, '1234.56': 1234.56, '1.234.567,891': 1234567.891, '12,50,000': 1250000, '٢٥٠٠٠٠': 250000, '٢٥٠٬٠٠٠': 250000, '٢٥٠٬٠٠٠٫٥٠': 250000.5, '۱۲۳۴': 1234,
  '250.000 €': 250000, '€ 1.500': 1500, '250000.': 250000, '250000,': 250000, '.5': .5, ',50': .5, '': 0, 'abc': 0, '0': 0, '-5': 5, '99999999999999999': 1e13 };
for (const s in CASES) eq(s, M.read(s), CASES[s]);
const locales = ['fr-BE', 'nl-BE', 'en-GB', 'ar-MA'];
let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
for (let i = 0; i < 20000; i++) { const v = Math.round(10 ** (rnd() * 11) * (i % 2 ? 1 : 100)) / (i % 2 ? 1 : 100); if (!v) continue; const l = locales[i % 4], w = M.write(v, l, 2); eq(`${v} en ${l} = ${w}`, M.read(w), v); }
console.log(`montants : ${ok} lectures justes, ${bad.length} fausse(s)`); bad.slice(0, 12).forEach(x => console.log(' -', x)); process.exit(bad.length ? 1 : 0);
