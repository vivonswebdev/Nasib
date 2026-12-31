// Les chiffres écrits à la main dans les leçons doivent être ceux du moteur de calcul.
const M = require('../src/engine.js');
let ok = 0; const bad = [];
const eq = (name, got, want) => { if (String(got) === String(want)) ok++; else bad.push(`${name} : moteur ${got}, leçon ${want}`); };
const solve = (sex, heirs, school = 'maliki') => M.solve({ sex, heirs, school, surplus: 'radd' });
const by = (r, k) => r.list.find(x => x.id === k);
// [leçon, sexe, famille, école, parts totales attendues]
const T = [
  ['voile 6', 'f', { H: 1 }, 'maliki', {}, { H: '1/2' }],
  ['voile 7', 'f', { H: 1, S: 1 }, 'maliki', { H: '1/4', S: '3/4' }],
  ['reste 2', 'm', { W: 1, S: 1, D: 1 }, 'maliki', { W: '1/8', S: '7/12', D: '7/24' }],
  ['femme 1', 'm', { S: 1, D: 1 }, 'maliki', { S: '2/3', D: '1/3' }],
  ['femme 2', 'm', { F: 1, M: 1, S: 1 }, 'maliki', { F: '1/6', M: '1/6', S: '2/3' }],
  ['femme 3', 'm', { FU: 1, MB: 1, MS: 1 }, 'maliki', { FU: '2/3', MB: '1/6', MS: '1/6' }],
  ['femme 4', 'f', { F: 1, H: 1, D: 1 }, 'maliki', { F: '1/4', H: '1/4', D: '1/2' }],
  ['awl 4', 'f', { H: 1, FS: 2 }, 'maliki', { H: '3/7', FS: '4/7' }],
  ['radd 3', 'm', { M: 1, D: 1 }, 'maliki', { M: '1/4', D: '3/4' }],
  ['radd 4', 'f', { H: 1, M: 1, D: 1 }, 'maliki', { H: '1/4', M: '3/16', D: '9/16' }],
  ['écoles 2', 'm', { GF: 1, FB: 1 }, 'hanafi', { GF: '1', FB: '0' }],
  ['écoles 3', 'm', { GF: 1, FB: 1 }, 'maliki', { GF: '1/2', FB: '1/2' }],
  ['écoles 3', 'm', { GF: 1, FB: 1 }, 'shafii', { GF: '1/2', FB: '1/2' }],
  ['écoles 3', 'm', { GF: 1, FB: 1 }, 'hanbali', { GF: '1/2', FB: '1/2' }],
  ['écoles 4', 'f', { H: 1, M: 1, MB: 2, FB: 1 }, 'hanafi', { H: '1/2', M: '1/6', MB: '1/3', FB: '0' }],
  ['écoles 4', 'f', { H: 1, M: 1, MB: 2, FB: 1 }, 'hanbali', { H: '1/2', M: '1/6', MB: '1/3', FB: '0' }],
  ['écoles 5', 'f', { H: 1, M: 1, MB: 2, FB: 1 }, 'maliki', { H: '1/2', M: '1/6', MB: '2/9', FB: '1/9' }],
  ['écoles 5', 'f', { H: 1, M: 1, MB: 2, FB: 1 }, 'shafii', { H: '1/2', M: '1/6', MB: '2/9', FB: '1/9' }],
  ['écoles 6', 'm', { GMp: 1, F: 1 }, 'hanbali', { GMp: '1/6', F: '5/6' }],
  ['écoles 6', 'm', { GMp: 1, F: 1 }, 'maliki', { GMp: '0', F: '1' }],
  ['écoles 6', 'm', { GMp: 1, F: 1 }, 'hanafi', { GMp: '0', F: '1' }],
  ['écoles 6', 'm', { GMp: 1, F: 1 }, 'shafii', { GMp: '0', F: '1' }],
];
for (const [n, sex, h, s, share, fard] of T) { const r = solve(sex, h, s); for (const k in share) eq(`${n} ${s} ${k}`, by(r, k).share, share[k]); for (const k in fard || {}) eq(`${n} ${s} ${k} part fixe`, by(r, k).fard, fard[k]); }
// les six parts du Coran, une par une (part fixe, avant retour)
const F = [
  ['1/2', 'f', { H: 1, FB: 1 }, 'H'], ['1/2', 'm', { D: 1, FB: 1 }, 'D'], ['1/2', 'm', { FS: 1, FU: 1 }, 'FS'], ['1/4', 'f', { H: 1, S: 1 }, 'H'], ['1/4', 'm', { W: 1, FB: 1 }, 'W'], ['1/8', 'm', { W: 1, S: 1 }, 'W'],
  ['2/3', 'm', { D: 2, FB: 1 }, 'D'], ['2/3', 'm', { FS: 2, FU: 1 }, 'FS'], ['1/3', 'm', { M: 1, FU: 1 }, 'M'], ['1/6', 'm', { F: 1, S: 1 }, 'F'], ['1/6', 'm', { M: 1, S: 1 }, 'M'], ['1/6', 'm', { GMm: 1, S: 1 }, 'GMm'], ['1/6', 'm', { MS: 1, FU: 1 }, 'MS'], ['1/6', 'm', { MB: 1, FU: 1 }, 'MB'],
];
for (const [w, sex, h, k] of F) for (const s of ['maliki', 'hanafi', 'shafii', 'hanbali']) eq(`six parts ${k} ${s}`, by(solve(sex, h, s), k).fard, w);
for (const s of ['maliki', 'hanafi', 'shafii', 'hanbali']) { const r = solve('m', { MB: 2, MS: 1, FU: 1 }, s); eq(`tiers côté mère ${s}`, by(r, 'MB').share.add(by(r, 'MS').share), '1/3'); }
// le voile
const veil = (h, want, s) => eq(`voile ${s} ${JSON.stringify(h)}`, solve('m', h, s).list.filter(x => x.state === 'blocked').map(x => x.id).sort(), want.sort());
for (const s of ['maliki', 'hanafi', 'shafii', 'hanbali']) { veil({ GF: 1, F: 1, M: 1, GMm: 1, FB: 1, FU: 1, S: 1, SS: 1 }, ['SS', 'FB', 'FU', 'GF', 'GMm'], s); veil({ GF: 1, M: 1, GMm: 1, FB: 1, FU: 1, SS: 1 }, ['FB', 'FU', 'GMm'], s); }
// l'ordre du reste
const chain = ['F', 'FB', 'FBS', 'FU', 'FUS']; for (let i = 0; i < chain.length; i++) { const h = Object.fromEntries(chain.slice(i).map(k => [k, 1])); for (const s of ['maliki', 'hanafi', 'shafii', 'hanbali']) eq(`ordre du reste ${chain[i]} ${s}`, solve('m', h, s).list.filter(x => x.state === 'gets').map(x => x.id), chain[i]); }
for (const s of ['maliki', 'hanafi', 'shafii', 'hanbali']) { eq(`grand-père avant neveu ${s}`, solve('m', { GF: 1, FBS: 1, FU: 1 }, s).list.filter(x => x.state === 'gets').map(x => x.id), 'GF'); eq(`père avant grand-père ${s}`, solve('m', { GF: 1, F: 1 }, s).list.filter(x => x.state === 'gets').map(x => x.id), 'F'); }
// la leçon des cas particuliers
global.Mirath = M; const Sp = require('../src/special.js'), sp = (sex, heirs, x, school) => Sp.calc({ sex, heirs, school, surplus: 'radd' }, Sp.clean(x, sex, heirs)), each = r => r.people.map(p => p.uid + ' ' + p.each).join(', ');
eq('cas 2', each(sp('m', { W: 1, S: 1 }, { type: 'unborn', rel: 'D' }, 'hanafi')), 'W 1/8, S 7/16'); eq('cas 4', each(sp('m', { S: 1, D: 1 }, { type: 'chain', x: 'S', add: { S: 2 } }, 'maliki')), 'D 1/3, S~n 1/3'); eq('cas 5', each(sp('m', { S: 1 }, { type: 'bequest', br: [{ s: 'm', b: 1 }] }, 'maliki')), 'S 2/3, SS~1 1/3');
console.log(`leçons : ${ok} chiffres justes, ${bad.length} faux`); bad.forEach(x => console.log(' -', x)); process.exit(bad.length ? 1 : 0);
