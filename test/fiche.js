// La fiche finale : parts entières qui font le total, montants justes au centime, une source pour chaque ligne.
const fs = require('fs'), path = require('path'), vm = require('vm'), c = { Intl, console }; vm.createContext(c);
let src = 'const I18N={};'; for (const f of ['engine.js', 'i18n/fr.js', 'i18n/ar.js', 'ijma.js', 'sources.js', 'story.js', 'fiche.js']) src += '\n' + fs.readFileSync(path.join(__dirname, '../src', f), 'utf8').replace(/\nif \(typeof module !== 'undefined'\)[^\n]*/, '');
vm.runInContext(src + '\nglobalThis.X={I18N,Mirath,Story,Fiche,SRC,IJMA,source};', c); const { I18N, Mirath, Story, Fiche, SRC, IJMA, source } = c.X;
let seed = 11; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let n = 0, ok = 0; const bad = [], kinds = {}, S = ['maliki', 'hanafi', 'shafii', 'hanbali'], P = ['radd', 'raddAll', 'treasury'];
const check = (cond, msg) => cond ? ok++ : bad.push(msg);
function one(sex, heirs, school, surplus, net, digits) {
  const r = Mirath.solve({ sex, heirs, school, surplus }); if (!r.hasHeirs) return; n++;
  const d = Fiche.data(r, Story.build(r, I18N.fr, {}), { net }, digits), id = `${sex} ${JSON.stringify(heirs)} ${school} ${surplus}`; kinds[d.base.kind] = (kinds[d.base.kind] || 0) + 1;
  check(d.rows.reduce((a, x) => a + x.partsEach * BigInt(x.n), 0n) + (d.left ? d.left.parts : 0n) === d.t, 'total des parts : ' + id);
  check(d.rows.every(x => x.parts === x.partsEach * BigInt(x.n) && x.partsEach > 0n), 'parts de chacun : ' + id);
  check(d.base.kind === 'radd' || d.base.b * d.base.k === d.t, `base ${d.base.a} ${d.base.b} × ${d.base.k} ≠ ${d.t} : ${id}`);
  check(d.rows.every(x => x.refs.length && x.text) && d.out.every(x => x.refs.length && x.text), 'ligne sans source : ' + id + ' ' + d.rows.concat(d.out).filter(x => !x.refs.length).map(x => x.id));
  check(d.refs.every(k => k.startsWith('ij:') ? source(k).n.every(x => IJMA[x]) : SRC[k]) && d.refs.filter(k => k.startsWith('ij')).length < 2, 'source inconnue : ' + id);
  check(d.rows.length + d.out.length === Object.keys(r.input.heirs).length, 'personne oubliée : ' + id);
  if (net) { const u = 10 ** digits, sum = d.rows.reduce((a, x) => a + Math.round(x.amount * u) * x.n, 0) + (d.left ? Math.round(d.left.amount * u) : 0); check(Math.round(net * u) - sum === Math.round(d.diff * u), 'écart mal annoncé : ' + id); const heads = d.rows.reduce((a, x) => a + x.n, 0) + 1; check(Math.abs(Math.round(d.diff * u)) <= heads, `arrondi trop grand ${d.diff} : ${id}`); check(d.rows.every(x => Math.abs(x.amount - net * x.each.num()) <= .5000001 / u), 'montant faux : ' + id); }
}
for (let i = 0; i < 40000; i++) {
  const sex = rnd() < .5 ? 'm' : 'f', heirs = {}, dense = [.12, .25, .4][i % 3]; for (const k of Mirath.ORDER) if (k !== (sex === 'm' ? 'H' : 'W') && rnd() < dense) heirs[k] = Mirath.MAX[k] === 1 ? 1 : 1 + Math.floor(rnd() * (Mirath.MAX[k] || 6));
  const digits = [2, 0, 3][i % 3]; one(sex, heirs, S[i % 4], P[Math.floor(rnd() * 3)], i % 5 ? Math.round(rnd() * 5e5 * 10 ** digits) / 10 ** digits : 0, digits);
}
// trois fiches relues à la main dans les livres
const see = (sex, h, school, want) => { const r = Mirath.solve({ sex, heirs: h, school, surplus: 'radd' }), d = Fiche.data(r, Story.build(r, I18N.fr, {}), null), got = [d.base.kind, d.base.a, d.base.b, d.t, ...d.rows.map(x => x.id + x.partsEach)].join(' '); check(got === want, `attendu ${want}, lu ${got}`); };
see('m', { W: 1, D: 2, F: 1, M: 1 }, 'maliki', 'awl 24 27 27 W3 D8 F4 M4');                    // la minbariyya : 24 -> 27
see('f', { H: 1, M: 1, GF: 1, FS: 1 }, 'maliki', 'awlMult 6 9 27 H9 M6 GF8 FS4');                  // l'Akdariyya : 6 -> 9 -> 27
see('m', { W: 1, F: 1, M: 1, S: 1, D: 1 }, 'hanafi', 'mult 24 24 72 W9 S26 D13 F12 M12');          // 24 × 3
see('m', { M: 1, D: 1 }, 'hanbali', 'radd 6 6 4 D3 M1');                                           // radd : 6 -> 4
see('m', { W: 3, GMp: 1, GMm: 1, MS: 4, PS: 8 }, 'maliki', 'awl 12 17 17 W1 GMp1 GMm1 PS1 MS1');   // dix-sept femmes, dix-sept dinars
see('m', { S: 1, D: 1 }, 'maliki', 'heads 1 1 3 S2 D1');
see('m', { D: 1, F: 1 }, 'maliki', 'simple 6 6 6 D3 F3');                                          // 3 et 3 sur 6, sans simplifier
console.log(`fiche finale : ${n} familles, ${ok} contrôles justes, ${bad.length} faux ; bases ${JSON.stringify(kinds)}`); bad.slice(0, 12).forEach(x => console.log(' -', x)); process.exit(bad.length ? 1 : 0);
