// Familles pour le contrôle croisé, une par ligne :
//  - toutes les combinaisons de 1 à 5 types d'héritiers (nombres tirés au hasard),
//  - puis N grandes familles tirées au hasard. Chaque famille passe dans les 4 écoles.
const M = require('../src/engine.js');
const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rnd = mul(Number(process.argv[3] || 7)), N = Number(process.argv[2] || 50000);
const schools = ['hanafi', 'maliki', 'shafii', 'hanbali'], sur = ['radd', 'raddAll', 'treasury'];
const many = k => M.MAX[k] === 1 ? 1 : 1 + Math.floor(rnd() * (k === 'W' ? 4 : 4));
const cov = {}; let families = 0, lines = 0; const buf = [];
const hit = k => { cov[k] = (cov[k] || 0) + 1; };
function one(sex, h) {
  families++;
  for (const e of schools) {
    const s = sur[Math.floor(rnd() * 3)];
    const r = M.solve({ sex, heirs: h, school: e, surplus: s });
    if (r.check.toString() !== '1') { console.error('SOMME ≠ 1', JSON.stringify(h), e, r.check.toString()); process.exit(2); }
    if (r.awl) hit('awl ' + r.awl.from + '>' + r.awl.to); if (r.radd) hit('radd'); if (!r.residue.zero) hit('reste au Trésor');
    for (const k of ['umariyya', 'mushtaraka', 'akdariyya', 'muadda']) if (r.flags[k]) hit(k);
    if (r.flags.malikiyya) hit(r.flags.malikiyya); if (r.flags.gfBest) hit(r.flags.gfBest);
    buf.push(JSON.stringify({ h, e, s: r.input.surplus, out: Object.fromEntries(r.list.map(x => [x.id, x.share.toString()])), reste: r.residue.toString() })); lines++;
  }
  if (buf.length > 5000) { process.stdout.write(buf.join('\n') + '\n'); buf.length = 0; }
}
for (const sex of ['m', 'f']) {
  const ks = M.ORDER.filter(k => k !== (sex === 'm' ? 'H' : 'W'));
  const rec = (i, h, n) => { if (n) one(sex, { ...h }); if (n === 5) return; for (let j = i; j < ks.length; j++) { h[ks[j]] = many(ks[j]); rec(j + 1, h, n + 1); delete h[ks[j]]; } };
  rec(0, {}, 0);
}
const small = families;
for (let i = 0; i < N; i++) { const p = .15 + rnd() * .55, sex = rnd() < .5 ? 'm' : 'f', h = {}; for (const k of M.ORDER) if (k !== (sex === 'm' ? 'H' : 'W') && rnd() < p) h[k] = many(k); if (Object.keys(h).length) one(sex, h); }
process.stdout.write(buf.join('\n') + '\n');
console.error(`${small} petites familles (toutes les combinaisons jusqu'à 5 types) + ${families - small} grandes = ${families}, soit ${lines} calculs`);
console.error('cas spéciaux rencontrés :', Object.entries(cov).sort().map(([k, v]) => k + ' ' + v).join(', '));
