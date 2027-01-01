// Contrôle des 4 langues : mêmes clés partout, rien de vide, pas de lettres latines en arabe.
global.I18N = {};
for (const l of ['fr', 'nl', 'en', 'ar']) require('../src/i18n/' + l + '.js');
const ref = I18N.fr; let err = 0;
const emptyOk = /^(ui\.meaning|ui\.meaningH|src\..*\.1|ijma\..*|heirs\..*\.(1|3|5))$/;
function walk(a, b, path, l) {
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) { console.log(l, 'type différent', path); err++; return; }
  if (a && typeof a === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { if (!(k in a) || !(k in b)) { console.log(l, 'clé manquante', path + '.' + k, k in a ? '(absente ici)' : '(en trop ici)'); err++; } else walk(a[k], b[k], (path ? path + '.' : '') + k, l); }
  } else if (typeof b === 'string' && !b && a && !(l === 'ar' && emptyOk.test(path))) { console.log(l, 'vide', path); err++; }
}
for (const l of ['nl', 'en', 'ar']) walk(ref, I18N[l], '', l);
// phrases : toutes les fonctions doivent s'exécuter sans « undefined »
const P = { Dec: 'X', dec: 'X', decOf: 'X', n: 3, gross: 'X', net: 'X', by: 'X', By: 'X', byTo: 'X', byPl: true, who: 'X', Who: 'X', to: 'X', pl: true, fr: '1/2', rest: '1/2', spouse: 'X', sp: 'X', spTo: 'X', best: 'X', both: true, from: 6, pool: '1/2', fem: true, kids: 'X', boy: 'X', gd: true, spPl: true };
for (const l in I18N) for (const k in I18N[l].cap) for (const pl of [true, false]) { const t = I18N[l].cap[k]({ ...P, pl, byPl: pl, n: pl ? 3 : 1, sp: pl ? 'X' : '' }); if (/undefined|null|NaN/.test(t)) { console.log(l, k, t); err++; } }
// arabe sans lettres latines
const latin = []; (function scan(o, p) { if (typeof o === 'string') { if (/[A-Za-zÀ-ÿ]/.test(o) && !/^(code|dir|locale|label|short)$/.test(p) && !/\.?(code|dir|locale)$/.test(p)) latin.push(p + ' : ' + o); } else if (o && typeof o === 'object') for (const k in o) scan(o[k], (p ? p + '.' : '') + k); })(I18N.ar, '');
const l2 = latin.filter(x => !/\{[a-z]\}/.test(x) || /[A-Za-z]/.test(x.split(' : ')[1].replace(/\{[a-z]\}/g, '')));
l2.forEach(x => console.log('latin en arabe', x)); err += l2.length;
console.log(err ? err + ' problème(s)' : 'Les 4 langues ont les mêmes textes, aucun vide, aucune lettre latine en arabe.');
process.exit(err ? 1 : 0);
