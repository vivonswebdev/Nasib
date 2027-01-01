// Couleurs : chaque part se distingue de l'or (ce qui reste à partager) et des autres familles,
// aussi pour les daltoniens (simulation de Machado 2009) ; les textes se lisent sur leurs fonds (WCAG).
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf-8');
const { TONES, TINT, FAMILY, colorOf } = new Function(read('avatars.js') + '\nreturn { TONES, TINT, FAMILY, colorOf };')(), GOLD = /GOLD = '(#\w{6})'/.exec(read('stage.js'))[1];
const s2l = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, lin = h => [1, 3, 5].map(i => s2l(parseInt(h.slice(i, i + 2), 16) / 255));
const lab = ([r, g, b]) => { const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
const M = { protan: [[.152286, 1.052583, -.204868], [.114503, .786281, .099216], [-.003882, -.048116, 1.051998]], deutan: [[.367322, .860646, -.227968], [.280085, .672501, .047413], [-.01182, .04294, .968881]] };
const sim = (r, k) => k ? M[k].map(w => Math.max(0, Math.min(1, w[0] * r[0] + w[1] * r[1] + w[2] * r[2]))) : r;
const gap = (a, b, k) => { const x = lab(sim(lin(a), k)), y = lab(sim(lin(b), k)); return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }, blind = (a, b) => Math.min(gap(a, b, 'protan'), gap(a, b, 'deutan'));
const lum = h => { const [r, g, b] = lin(h); return .2126 * r + .7152 * g + .0722 * b; }, contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
let ok = 0; const bad = [], is = (c, w) => c ? ok++ : bad.push(w);
// 1. les cinq couleurs de famille et l'or, deux à deux
const base = [...['spouse', 'up', 'down', 'side', 'far'].map(k => [k, TONES[k][0]]), ['or', GOLD]];
base.forEach(([a, x], i) => base.slice(i + 1).forEach(([b, y]) => { is(gap(x, y) >= 15, `${a} et ${b} : écart ${gap(x, y).toFixed(1)}`); is(blind(x, y) >= 8, `${a} et ${b}, daltonien : écart ${blind(x, y).toFixed(1)}`); }));
// 2. la pièce de chacun ne se confond jamais avec une pièce d'or encore libre
for (const k of Object.keys(FAMILY)) { const c = colorOf(k); is(TINT[k] === c, `${k} sans couleur`); is(gap(c, GOLD) >= 11, `${k} trop proche de l'or : ${gap(c, GOLD).toFixed(1)}`); is(blind(c, GOLD) >= 7, `${k} trop proche de l'or, daltonien : ${blind(c, GOLD).toFixed(1)}`); }
// 3. les proches courants se distinguent entre eux
const often = ['W', 'F', 'M', 'S', 'D', 'FB', 'FS']; often.forEach((a, i) => often.slice(i + 1).forEach(b => is(gap(TINT[a], TINT[b]) >= 10, `${a} et ${b} : ${gap(TINT[a], TINT[b]).toFixed(1)}`)));
// 4. textes et fonds de la feuille de style, de jour et de nuit
const css = read('style.css'), plain = Object.fromEntries([...css.matchAll(/--([a-z]+):(#\w{6})/g)].map(m => [m[1], m[2]])), two = Object.fromEntries([...css.matchAll(/--([a-z]+):light-dark\((#\w{6}),(#\w{6})\)/g)].map(m => [m[1], [m[2], m[3]]]));
for (const night of [0, 1]) for (const f of ['ink', 'mut', 'link', 'warn', 'ok']) for (const g of ['paper', 'card', 'panel']) { const r = contrast(two[f][night], two[g][night]); is(r >= 4.5, `${f} sur ${g}, ${night ? 'nuit' : 'jour'} : ${r.toFixed(2)}`); }
const stops = k => [...new RegExp(`--${k}:linear-gradient\\(([^;]+)\\)[;}]`).exec(css)[1].matchAll(/#\w{6}/g)].map(m => m[0]);
for (const c of stops('leaf')) is(contrast(plain.goldink, c) >= 4.5, `texte des boutons dorés sur ${c} : ${contrast(plain.goldink, c).toFixed(2)}`);
for (const c of [...stops('lapis'), plain.top, plain.mid, plain.low]) { is(contrast(plain.ivory, c) >= 4.5, `ivoire sur ${c}`); is(contrast(plain.haze, c) >= 4.5, `texte clair sur ${c} : ${contrast(plain.haze, c).toFixed(2)}`); is(contrast(plain.goldl, c) >= 4.5, `or clair sur ${c}`); }
for (const [n, g] of [[0, 'paper'], [0, 'card'], [1, 'paper'], [1, 'card']]) is(contrast(two.focus[n], two[g][n]) >= 3, `repère du clavier sur ${g} : ${contrast(two.focus[n], two[g][n]).toFixed(2)}`);
console.log(`couleurs : ${ok} contrôles justes, ${bad.length} raté(s)`); for (const b of bad) console.log(' -', b); process.exitCode = bad.length ? 1 : 0;
