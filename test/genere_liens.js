// Table des liens de l'app (« que devient Y pour X ? »), pour le contrôle généalogique de liens.py.
global.Mirath = require('../src/engine.js'); const Sp = require('../src/special.js'), out = [];
for (const sex of ['m', 'f']) {
  const ks = Mirath.ORDER.filter(k => k !== (sex === 'm' ? 'H' : 'W'));
  for (const X of ks) for (const Y of ks) {
    if (X === Y && Mirath.MAX[X] === 1) continue;
    for (const Z of ['', ...ks]) { if (Z && (Z === X || Z === Y) && Mirath.MAX[Z] === 1) continue; const h = { [Y]: 1 }; if (Z) h[Z] = (h[Z] || 0) + 1; out.push(JSON.stringify({ sex, X, Y, Z, o: Sp.links(sex, h, X, Y) })); }
  }
}
process.stdout.write(out.join('\n') + '\n');
