// Les sources : chaque renvoi existe, chaque langue a son texte, chaque consensus est cité là où il s'applique.
global.I18N = {}; global.Mirath = require('../src/engine.js');
for (const l of ['fr', 'nl', 'en', 'ar']) require('../src/i18n/' + l + '.js');
Object.assign(global, require('../src/sources.js')); const Story = require('../src/story.js');
let ok = 0, books = 0; const bad = [], must = (c, m) => { if (c) ok++; else bad.push(m); };
const keys = Object.keys(SRC);
for (const l in I18N) {
  must(Object.keys(I18N[l].src).sort().join() === [...keys].sort().join(), l + ' : sources et textes différents ' + [...keys.filter(k => !I18N[l].src[k]), ...Object.keys(I18N[l].src).filter(k => !SRC[k])]);
  must(Object.keys(I18N[l].ijma).join() === Object.keys(IJMA).join(), l + ' : points de consensus différents');
  must(Object.keys(I18N[l].faq).join() === Object.keys(FAQ).join(), l + ' : questions différentes');
}
for (const k of keys) { const s = SRC[k]; must('qhbl'.includes(s.k), k + ' : type'); must(s.k === 'q' ? /^\/\*Q\d+:\d+\*\/$/.test(s.ar) : s.k !== 'h' || /[\u0600-\u06FF]{3}/.test(s.ar), k + ' : texte arabe'); for (const b of s.b || []) { must(b.length === 5 && /^https:\/\//.test(b[4]), k + ' : lien ' + b); if (/turath/.test(b[4])) { books++; must(/^https:\/\/app\.turath\.io\/book\/\d+\?print_page=\d+%2C\d+$|^https:\/\/turath\.io\/book\/\d+\?page=\d+$/.test(b[4]) && (b[4].includes('print_page') ? b[4].endsWith('=' + encodeURIComponent(b[2].includes('/') ? b[2].replace('/', ',') : '1,' + b[2])) : /^\d+(\/\d+)?$/.test(b[2])), k + ' : page et lien différents ' + b); } } if (s.k !== 'q') must(s.b.length > 0, k + ' : aucun livre'); }
for (const f in FAQ) for (const k of FAQ[f]) must(k.startsWith('ij:') ? source(k).n.every(n => IJMA[n]) : SRC[k], f + ' : ' + k);
must(Object.values(THEMES).flat().sort((a, b) => a - b).join() === Object.keys(IJMA).join(), 'thèmes du consensus incomplets');
for (const n in IJMA) must(/^وأجمعوا/.test(IJMA[n][2]) && /^https:\/\/app\.turath\.io\/book\/(151100|12445)\?print_page=1%2C\d+$/.test(ijUrl(n)), 'point ' + n);
// chaque point de consensus, relu avec le calcul : la famille du point donne bien la part dite
const eq = (n, sex, h, want) => { for (const school of ['maliki', 'hanafi', 'shafii', 'hanbali']) { const r = Mirath.solve({ sex, heirs: h, school }), got = r.list.map(x => x.id + '=' + x.share).join(' '); must(got === want, `point ${n}, ${school} : ${got} au lieu de ${want}`); } };
eq(277, 'm', { S: 1, D: 1 }, 'S=2/3 D=1/3'); eq(277, 'm', { W: 1, S: 1, D: 1 }, 'W=1/8 S=7/12 D=7/24'); eq(278, 'm', { D: 2, FB: 1 }, 'D=2/3 FB=1/3'); eq(279, 'm', { SS: 1, SD: 1 }, 'SS=2/3 SD=1/3'); eq(279, 'm', { SD: 1, FB: 1 }, 'SD=1/2 FB=1/2');
eq(281, 'm', { D: 2, SD: 1, FB: 1 }, 'D=2/3 SD=0 FB=1/3'); eq(281, 'm', { D: 2, SS: 1, SD: 1 }, 'D=2/3 SS=2/9 SD=1/9'); eq(283, 'm', { D: 1, SS: 1 }, 'D=1/2 SS=1/2'); eq(286, 'm', { F: 1, M: 1 }, 'F=2/3 M=1/3'); eq(288, 'm', { FB: 1, FS: 1 }, 'FB=2/3 FS=1/3');
eq(289, 'f', { H: 1, FB: 1 }, 'H=1/2 FB=1/2'); eq(290, 'f', { H: 1, SS: 1 }, 'H=1/4 SS=3/4'); eq(291, 'm', { W: 1, FB: 1 }, 'W=1/4 FB=3/4'); eq(292, 'm', { W: 1, S: 1 }, 'W=1/8 S=7/8'); eq(293, 'm', { W: 4, S: 1 }, 'W=1/8 S=7/8');
eq(296, 'm', { D: 1, FB: 1, MB: 1 }, 'D=1/2 FB=1/2 MB=0'); eq(297, 'm', { F: 1, MB: 1 }, 'F=1 MB=0'); eq(297, 'm', { GF: 1, MB: 2 }, 'GF=1 MB=0'); eq(297, 'm', { FU: 1, MB: 1 }, 'MB=1/6 FU=5/6'); eq(297, 'm', { FU: 1, MB: 1, MS: 1 }, 'MB=1/6 MS=1/6 FU=2/3');
eq(298, 'm', { S: 1, FB: 1, PS: 1 }, 'S=1 FB=0 PS=0'); eq(298, 'm', { SS: 1, FB: 1, PS: 1 }, 'SS=1 FB=0 PS=0'); eq(298, 'm', { F: 1, FB: 1, PS: 1 }, 'F=1 FB=0 PS=0'); eq(299, 'm', { D: 5, FB: 1 }, 'D=2/3 FB=1/3'); eq(300, 'm', { FB: 1 }, 'FB=1'); eq(301, 'm', { PB: 1, PS: 1 }, 'PB=2/3 PS=1/3');
eq(302, 'm', { FS: 2, PS: 1, FU: 1 }, 'FS=2/3 PS=0 FU=1/3'); eq(302, 'm', { FS: 2, PB: 1, PS: 1 }, 'FS=2/3 PB=2/9 PS=1/9'); eq(304, 'm', { GMm: 1, S: 1 }, 'S=5/6 GMm=1/6'); eq(307, 'm', { GMp: 1, GMm: 1, S: 1 }, 'S=5/6 GMp=1/12 GMm=1/12'); eq(309, 'm', { M: 1, GMm: 1, GMp: 1, S: 1 }, 'S=5/6 M=1/6 GMp=0 GMm=0');
eq(311, 'm', { F: 1, GF: 1 }, 'F=1 GF=0'); eq(311, 'm', { S: 1, GF: 1 }, 'S=5/6 GF=1/6'); eq(312, 'm', { D: 1, GF: 1 }, 'D=1/2 GF=1/2'); eq(313, 'm', { SD: 1, FB: 1, MS: 1 }, 'SD=1/2 FB=1/2 MS=0'); eq(314, 'm', { GF: 1, MB: 1, MS: 1 }, 'GF=1 MB=0 MS=0'); eq(315, 'm', { S: 1, F: 1 }, 'S=5/6 F=1/6'); eq(315, 'm', { S: 1, GF: 1 }, 'S=5/6 GF=1/6'); eq(318, 'm', { FU: 1 }, 'FU=1'); eq(318, 'm', { FBS: 2, FU: 1 }, 'FBS=1 FU=0'); eq(318, 'f', { S: 2 }, 'S=1');
// et chaque point apparaît au moins une fois dans un récit, avec une phrase sur la bonne personne
const seen = {}; let i = 0;
const fam = [{ S: 1, D: 1 }, { D: 2, FB: 1 }, { D: 3, FB: 1 }, { SS: 1, SD: 1 }, { D: 2, SD: 1, FB: 1 }, { D: 1, SS: 1 }, { F: 1, M: 1 }, { FB: 1, FS: 1 }, { W: 1, FB: 1 }, { W: 2, S: 1 }, { D: 1, FB: 1, MB: 1 }, { F: 1, MB: 1, FB: 1, GF: 1 }, { FU: 1, MB: 1 }, { FB: 1 }, { PB: 1, PS: 1 }, { FS: 2, PS: 1, FU: 1 }, { GMp: 1, GMm: 1, S: 1 }, { M: 1, GMm: 1, S: 1 }, { SD: 1, FB: 1, MS: 1 }, { GF: 1, MB: 1, MS: 1 }, { S: 1, F: 1 }, { D: 1, GF: 1 }];
const run = (sex, heirs) => { for (const s of Story.build(Mirath.solve({ sex, heirs, school: 'shafii' }), I18N.fr)) for (const k of s.src) if (k.startsWith('ij:')) for (const n of source(k).n) { must(IJMA[n], 'point inconnu ' + n); seen[n] = 1; } };
fam.forEach(h => run('m', h)); run('m', { FU: 1 }); run('f', { H: 1, FB: 1 }); run('f', { H: 1, S: 1 });
const never = Object.keys(IJMA).filter(n => !seen[n] && !['280', '320', '321', '402', '403'].includes(n)); must(!never.length, 'jamais affichés : ' + never);
// écoles représentées par règle (information)
const cover = k => new Set((SRC[k].b || []).map(b => b[3]).filter(Boolean)), rules = keys.filter(k => SRC[k].k === 'b' && cover(k).size), full = rules.filter(k => cover(k).size === 4);
console.log(`sources : ${ok} contrôles justes, ${bad.length} faux ; ${keys.length} sources, ${books} renvois à une page de livre, ${Object.keys(IJMA).length} points de consensus, ${full.length} règles avec un livre de chacune des 4 écoles (${full.join(', ')})`); bad.forEach(x => console.log(' -', x)); process.exit(bad.length ? 1 : 0);
