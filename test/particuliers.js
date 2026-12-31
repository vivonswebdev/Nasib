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

// ---------- la personne disparue : chacun reçoit la plus petite de ses deux parts, dans les quatre écoles
const gone = (name, school, sex, heirs, rel, want) => { const r = Sp.calc({ sex, heirs, school, surplus: 'radd' }, { type: 'lost', rel }); eq('personne disparue, ' + name, show(r), want); };
// al-Mughni 9/189 (hanbalite) : sur 54
gone('Akdariyya et frère disparu', 'hanbali', 'f', { H: 1, M: 1, GF: 1, FS: 1 }, 'FB', 'H=1/3 M=1/6 GF=1/6 FS=1/18 reste=5/18');
// al-As'ila wal-Ajwiba 7/400 à 7/402 (hanbalite)
gone('fils disparu, sur 24', 'hanbali', 'm', { W: 1, M: 1, FB: 1 }, 'S', 'W=1/8 M=1/6 FB=0 reste=17/24');
gone('demi-frère disparu, sur 24', 'hanbali', 'f', { H: 1, M: 1, PS: 2 }, 'PB', 'H=3/8 M=1/8 PS=1/12 reste=1/3');
gone('petit-fils disparu', 'hanbali', 'm', { D: 2, SD: 1, FU: 1 }, 'SS', 'D=1/3 SD=0 FU=0 reste=1/3');
gone('demi-frère disparu, époux et oncle', 'hanbali', 'f', { H: 1, FU: 1, MB: 2 }, 'PB', 'H=1/2 MB=1/6 FU=0 reste=1/6');
gone('frère disparu, époux, mère, demi-frère', 'hanbali', 'f', { H: 1, M: 1, PB: 1 }, 'FB', 'H=1/2 M=1/6 PB=0 reste=1/3');
// Khalil, dans Tahbir al-Mukhtasar 5/627 (malikite) : sur 24
gone('père disparu, sur 24', 'maliki', 'f', { H: 1, M: 1, FS: 1 }, 'F', 'H=3/8 M=1/6 FS=0 reste=11/24');
// Rawdat at-Talibin 6/35 et al-Aziz 6/526 (chaféites)
gone('époux disparu', 'shafii', 'f', { PS: 2, FU: 1 }, 'H', 'PS=2/7 FU=0 reste=3/7');
gone('demi-frère disparu, frère et grand-père', 'shafii', 'm', { FB: 1, GF: 1 }, 'PB', 'GF=1/3 FB=1/2 reste=1/6');
gone('frère disparu, deux sœurs et époux', 'shafii', 'f', { H: 1, FS: 2 }, 'FB', 'H=3/7 FS=1/8 reste=9/28');
gone('fils disparu, fille et époux', 'shafii', 'f', { H: 1, D: 1 }, 'S', 'H=1/4 D=1/4 reste=1/2');
// al-Fatawa al-Hindiyya 6/456 (hanafite)
gone('fils disparu, deux filles et ses enfants', 'hanafi', 'm', { D: 2, SS: 1, SD: 1 }, 'S', 'D=1/4 SS=0 SD=0 reste=1/2');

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

// ---------- plusieurs décès à la suite
const F = (a, b) => String(new Mirath.Fr(a, b)), line = (o, over) => Object.entries(o).map(([k, n]) => k + '=' + F(n, over)).join(' ');
const many = (name, school, sex, heirs, d, over, want) => { const r = Sp.calc({ sex, heirs, school, surplus: 'radd' }, Sp.clean({ type: 'chain', d }, sex, heirs)); eq('décès en chaîne, ' + name, show(r), line(want, over)); return r; };
// Tabyin al-Haqaiq 6/250, Ibn Abidin 7/398 (hanafites) : quatre décès, sur 128
many('sur 128', 'hanafi', 'f', { H: 1, D: 1, M: 1 }, [{ x: 'H', link: { D: { '-': 1 } }, add: { W: 1, F: 1, M: 1 } }, { x: 'D', add: { S: 2, D: 1 } }, { x: 'M', add: { H: 1, FB: 2 } }], 128, { 'W~n': 8, 'F~n': 16, 'M~n': 8, 'S~n2': 24, 'D~n2': 12, 'H~n3': 18, 'FB~n3': 9 });
// Tashil al-Faraid 1/100-102 (hanbalite)
many('sur 192', 'hanbali', 'm', { W: 1, S: 1, D: 2 }, [{ x: 'D', link: { S: { PB: 1 } } }, { x: 'D', link: { S: { PB: 1 } } }], 192, { W: 52, S: 140 });
many('sur 96', 'hanbali', 'm', { S: 3 }, [{ x: 'S', add: { D: 1 } }, { x: 'S', add: { W: 1, D: 1 } }], 96, { S: 55, 'D~n': 16, 'W~n2': 5, 'D~n2': 20 });
many('sur 12', 'hanbali', 'm', { S: 2 }, [{ x: 'S', add: { S: 3 } }, { x: 'S~n', add: { S: 2 } }], 12, { S: 6, 'S~n': 2, 'S~n2': 1 });
many('deux épouses, sur 192', 'hanbali', 'm', { W: 2, S: 2 }, [{ x: 'S', link: { W: { '-': 2 } }, add: { S: 3 } }, { x: 'S', link: { W: { '-': 2 } }, add: { S: 4 } }], 192, { W: 12, 'S~n': 28, 'S~n2': 21 });
// Wabl al-Ghamama 5/208 et 5/212 (hanbalite)
many('sur 24', 'hanbali', 'm', { W: 1, M: 1, S: 1 }, [{ x: 'M', add: { H: 1 } }], 24, { W: 3, S: 20, 'H~n': 1 });
many('sur 288', 'hanbali', 'm', { W: 1, D: 1, M: 1, FS: 1 }, [{ x: 'W', add: { H: 1, S: 1 } }, { x: 'FS', add: { H: 1, S: 1 } }], 288, { D: 153, M: 58, 'H~n': 9, 'S~n': 18, 'H~n2': 15, 'S~n2': 35 });
// at-Talqin 2/235 (malikite) : deux fils et deux filles meurent, l'époux n'est pas leur père
{ const no = { link: { H: { '-': 1 } } }; many('quatre enfants morts', 'maliki', 'f', { H: 1, S: 3, D: 3 }, [{ x: 'S', ...no }, { x: 'S', ...no }, { x: 'D', ...no }, { x: 'D', ...no }], 4, { H: 1, S: 2, D: 1 }); }
// al-Iqna 3/98 (hanbalite)
many('fille, fils, fille, fils', 'hanbali', 'm', { S: 4, D: 3 }, [{ x: 'D' }, { x: 'S' }, { x: 'D' }, { x: 'S' }], 5, { S: 2, D: 1 });
many('cinq décès : fille, épouse, fils, père, mère', 'hanbali', 'm', { F: 1, M: 1, W: 1, S: 2, D: 2 }, [{ x: 'D' }, { x: 'W' }, { x: 'S' }, { x: 'F' }, { x: 'M' }], 3, { S: 2, D: 1 });
// Sharh al-Fusul al-Muhimma 2/489 (chaféite) : trois fils puis leur mère
many('trois fils et l’épouse', 'shafii', 'm', { W: 1, S: 4, D: 3 }, [{ x: 'S' }, { x: 'S' }, { x: 'S' }, { x: 'W' }], 5, { S: 2, D: 1 });

const legs = (name, sex, heirs, br, want) => { const r = Sp.calc({ sex, heirs, school: 'hanafi', surplus: 'radd' }, Sp.clean({ type: 'bequest', br }, sex, heirs)); eq('legs obligatoire, ' + name, show(r), want); return r; };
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
  for (const rel of Sp.losts(sex, heirs)) { const r = Sp.calc(cfg, { type: 'lost', rel }); runs++; must(total(r).cmp(one) === 0, 'total ≠ 1 : disparu ' + rel + id); must(r.people.every(q => r.births.every(b => b.r.list.find(y => y.id === q.id).each.cmp(q.each) >= 0)), 'part sûre trop grande : disparu ' + rel + id); must(r.left.cmp(r.births[0].baby) >= 0, 'part du disparu non gardée : ' + rel + id); }
  { // un à cinq décès, chaque mort tiré parmi les vivants du moment
    const d = []; let r = null; for (let j = 0; j < 1 + i % 5; j++) { const pool = r ? r.can.map(q => q.uid) : Object.keys(heirs), add = {}; if (!pool.length) break; for (const k of Mirath.ORDER) if (rnd() < .1) add[k] = 1 + int(2); d.push({ x: pool[int(pool.length)], add }); const q = Sp.calc(cfg, Sp.clean({ type: 'chain', d }, sex, heirs)); if (q.stages.length < d.length) { must(false, 'décès refusé : ' + JSON.stringify(d) + id); break; } r = q; d.length = 0; d.push(...q.d); }
    if (r) { runs++; must(total(r).cmp(one) === 0, 'total ≠ 1 : chaîne ' + JSON.stringify(d) + id); must(r.people.reduce((a, q) => a + (q.fresh ? 0 : q.n), 0) + r.stages.filter(s => !s.who.born).length === Object.values(heirs).reduce((a, b) => a + b, 0), 'survivant oublié : ' + JSON.stringify(d) + id); must(new Set(r.people.map(q => q.uid)).size === r.people.length, 'deux personnes pour un même nom : ' + JSON.stringify(d) + id); const again = Sp.calc(cfg, Sp.clean(JSON.parse(JSON.stringify({ type: 'chain', d: r.d })), sex, heirs)); must(show(again) === show(r), 'le choix enregistré ne redonne pas le même calcul : ' + JSON.stringify(d) + id); } }
  const br = Array.from({ length: 1 + int(3) }, () => ({ s: rnd() < .5 ? 'm' : 'f', b: int(3), g: int(3), par: int(2), sp: int(2), half: int(2) })), r = Sp.calc(cfg, Sp.clean({ type: 'bequest', br }, sex, heirs)); if (r.need) continue; runs++; must(total(r).cmp(one) === 0, 'total ≠ 1 : legs ' + JSON.stringify(br) + id); must(r.total.cmp(new Mirath.Fr(1, 3)) <= 0, 'legs de plus d’un tiers : ' + id);
}
console.log(`cas particuliers : ${ok} contrôles justes, ${bad.length} faux (41 exemples chiffrés : 39 des livres, 2 de la pratique marocaine ; 11 règles ; ${runs} familles tirées au sort)`); bad.forEach(x => console.log(' -', x)); process.exit(bad.length ? 1 : 0);
