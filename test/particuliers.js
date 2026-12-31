// Cas particuliers : exemples chiffrés des livres et de la pratique marocaine.
global.Mirath = require('../src/engine.js'); const Sp = require('../src/special.js');
let ok = 0; const bad = [], eq = (n, got, want) => got === want ? ok++ : bad.push(`${n}\n     calculé ${got}\n     attendu ${want}`);
const show = r => r.people.map(p => p.uid + '=' + p.each).join(' ') + (r.left.zero ? '' : ' reste=' + r.left);
const born = (name, school, sex, heirs, rel, want) => { const r = Sp.calc({ sex, heirs, school, surplus: 'radd' }, { type: 'unborn', rel }); eq('enfant à naître, ' + name, show(r), want); };
// ar-Rawd al-Murbi 3/45, al-Mughni et al-Mawsua (hanbalites : deux enfants)
born('épouse enceinte et fils', 'hanbali', 'm', { W: 1, S: 1 }, 'D', 'W=1/8 S=7/24 reste=7/12');
born('épouse enceinte et parents', 'hanbali', 'm', { W: 1, F: 1, M: 1 }, 'D', 'W=1/9 F=4/27 M=4/27 reste=16/27');
born('épouse enceinte, parents et fille', 'hanbali', 'm', { W: 1, F: 1, M: 1, D: 1 }, 'D', 'W=1/9 D=13/120 F=4/27 M=4/27 reste=' + new Mirath.Fr(1).sub(new Mirath.Fr(1, 9)).sub(new Mirath.Fr(13, 120)).sub(new Mirath.Fr(8, 27)));
born('épouse enceinte, grand-mère et oncle', 'hanbali', 'm', { W: 1, GMm: 1, FU: 1 }, 'D', 'W=1/8 GMm=1/6 FU=0 reste=17/24');
born('époux, mère enceinte du père', 'hanbali', 'f', { H: 1, M: 1 }, 'F', 'H=3/8 M=1/8 reste=1/2');
born('époux, sœur, épouse du père enceinte', 'hanbali', 'f', { H: 1, FS: 1 }, 'P', 'H=3/7 FS=3/7 reste=1/7');
born('épouse enceinte seule', 'hanbali', 'm', { W: 1 }, 'D', 'W=1/8 reste=7/8');
// Rawdat at-Talibin 6/39 (chaféites : aucun nombre fixé, rien aux enfants)
born('épouse enceinte et fils, chaféite', 'shafii', 'm', { W: 1, S: 1 }, 'D', 'W=1/8 S=0 reste=7/8');
born('épouse enceinte et parents, chaféite', 'shafii', 'm', { W: 1, F: 1, M: 1 }, 'D', 'W=1/9 F=4/27 M=4/27 reste=16/27');
// al-Fiqh al-Islami 10/7886 (hanafites : un enfant)
born('épouse enceinte et fils, hanafite', 'hanafi', 'm', { W: 1, S: 1 }, 'D', 'W=1/8 S=7/16 reste=7/16');
born('épouse enceinte et parents, hanafite', 'hanafi', 'm', { W: 1, F: 1, M: 1 }, 'D', 'W=1/8 F=1/6 M=1/6 reste=13/24');
// al-Khurashi 8/224 (malikites : on attend)
born('épouse enceinte et fils, malikite', 'maliki', 'm', { W: 1, S: 1 }, 'D', 'W=0 S=0 reste=1');

const chain = (name, school, sex, heirs, sp, want) => { const cfg = { sex, heirs, school, surplus: 'radd' }, r = Sp.calc(cfg, Sp.clean({ type: 'chain', ...sp }, sex, heirs)); eq('héritier mort avant le partage, ' + name, show(r), want); return r; };
// al-Muqni 1/273 : épouse, fille, frère ; puis la fille meurt (époux, fille, oncle) : sur 8
chain('al-Muqni, sur 8', 'hanbali', 'm', { W: 1, D: 1, FB: 1 }, { x: 'D', link: { W: { '-': 1 } }, add: { H: 1, D: 1 } }, 'W=1/8 FB=1/2 H~n=1/8 D~n=1/4');
// même famille, l'épouse est la mère de la fille : sur 24
chain('al-Muqni, sur 24', 'hanbali', 'm', { W: 1, D: 1, FB: 1 }, { x: 'D', add: { H: 1, D: 1 } }, 'W=5/24 FB=5/12 H~n=1/8 D~n=1/4');
// elle laisse deux filles : sur 104
chain('al-Muqni, sur 104', 'hanbali', 'm', { W: 1, D: 1, FB: 1 }, { x: 'D', add: { H: 1, D: 2 } }, 'W=21/104 FB=3/8 H~n=3/26 D~n=2/13');
// al-Ikhtiyar 5/117 : fils et fille, le fils meurt avec deux fils : un tiers chacun
chain('al-Ikhtiyar', 'hanafi', 'm', { S: 1, D: 1 }, { x: 'S', add: { S: 2 } }, 'D=1/3 S~n=1/3');
// al-Jamal 4/38 : époux et deux sœurs, l'une meurt (sœur et fille) : sur 7
chain('al-Jamal', 'shafii', 'f', { H: 1, FS: 2 }, { x: 'FS', add: { D: 1 } }, 'H=3/7 FS=3/7 D~n=1/7');
// at-Talqin 2/235 : époux et cinq frères, l'époux meurt avec deux fils et une fille : sur 10
chain('at-Talqin, sur 10', 'maliki', 'f', { H: 1, FB: 5 }, { x: 'H', add: { S: 2, D: 1 } }, 'FB=1/10 S~n=1/5 D~n=1/10');

const legs = (name, sex, heirs, br, want) => { const r = Sp.calc({ sex, heirs, school: 'hanafi', surplus: 'radd' }, Sp.clean({ type: 'bequest', br }, sex, heirs)); eq('legs obligatoire, ' + name, show(r), want); return r; };
const F = (a, b) => String(new Mirath.Fr(a, b));
// exemple A : sur 2304
legs('sur 2304', 'm', { W: 1, M: 1, S: 1 }, [{ s: 'm', b: 0, g: 1 }], `W=${F(237, 2304)} S=${F(1343, 2304)} M=${F(316, 2304)} SD~1=${F(408, 2304)}`);
// exemple B : sur 3840
legs('sur 3840', 'm', { W: 1, S: 3, D: 4 }, [{ s: 'm', b: 3, g: 1 }], `W=${F(410, 3840)} S=${F(574, 3840)} D=${F(287, 3840)} SS~1=${F(160, 3840)} SD~1=${F(80, 3840)}`);
// article 371 : sans fils vivant, les enfants du fils héritent déjà
legs('petits-enfants déjà héritiers', 'm', { D: 1 }, [{ s: 'm', b: 1, g: 0 }], 'D=1/2 SS=1/2');
// article 369 : jamais plus d'un tiers
legs('ramené à un tiers', 'm', { S: 1 }, [{ s: 'm', b: 1, g: 0 }], 'S=2/3 SS~1=1/3');

// propriétés vraies pour toute famille : total 1, et ce qui est « sûr » ne dépasse jamais la part après la naissance
let seed = 21; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const int = n => Math.floor(rnd() * n), SC = ['maliki', 'hanafi', 'shafii', 'hanbali'], one = new Mirath.Fr(1); let runs = 0;
const must = (c, m) => { if (c) ok++; else if (bad.length < 12) bad.push(m); };
for (let i = 0; i < 12000; i++) {
  const sex = rnd() < .5 ? 'm' : 'f', heirs = {}, p = [.12, .22, .35][i % 3]; for (const k of Mirath.ORDER) if (k !== (sex === 'm' ? 'H' : 'W') && rnd() < p) heirs[k] = Mirath.MAX[k] === 1 ? 1 : 1 + int(3);
  if (!Object.keys(heirs).length) continue; const cfg = { sex, heirs, school: SC[i % 4], surplus: 'radd' }, id = JSON.stringify([sex, heirs, cfg.school]);
  const total = r => r.people.reduce((a, x) => a.add(x.share), r.left);
  for (const rel of Sp.kins(sex)) { const r = Sp.calc(cfg, { type: 'unborn', rel }); runs++; must(total(r).cmp(one) === 0, 'total ≠ 1 : ' + rel + id); must(r.people.every(q => r.births.every(b => b.r.list.find(y => y.id === q.id).each.cmp(q.each) >= 0)), 'part sûre trop grande : ' + rel + id); }
  for (const x of Sp.SECOND) if (heirs[x]) { const add = {}; for (const k of Mirath.ORDER) if (rnd() < .12) add[k] = 1; const sp = Sp.clean({ type: 'chain', x, add }, sex, heirs), r = Sp.calc(cfg, sp); if (r.need) continue; runs++; must(total(r).cmp(one) === 0, 'total ≠ 1 : chaîne ' + x + JSON.stringify(sp) + id); must(r.people.reduce((a, q) => a + (q.fresh ? 0 : q.n), 0) === Object.values(heirs).reduce((a, b) => a + b, 0) - 1, 'survivant oublié : ' + x + id); }
  const br = Array.from({ length: 1 + int(3) }, () => ({ s: rnd() < .5 ? 'm' : 'f', b: int(3), g: int(3), par: int(2), sp: int(2), half: int(2) })), r = Sp.calc(cfg, Sp.clean({ type: 'bequest', br }, sex, heirs)); if (r.need) continue; runs++; must(total(r).cmp(one) === 0, 'total ≠ 1 : legs ' + JSON.stringify(br) + id); must(r.total.cmp(new Mirath.Fr(1, 3)) <= 0, 'legs de plus d’un tiers : ' + id);
}
console.log(`cas particuliers : ${ok} contrôles justes, ${bad.length} faux (17 exemples chiffrés : 15 des livres, 2 de la pratique marocaine ; 5 règles ; ${runs} familles tirées au sort)`); bad.forEach(x => console.log(' -', x)); process.exit(bad.length ? 1 : 0);
