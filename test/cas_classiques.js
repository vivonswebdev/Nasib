// Cas tirés des livres : la famille, l'école, le résultat attendu écrit dans la source.
const M = require('../src/engine.js');
const T = ['hanafi', 'maliki', 'shafii', 'hanbali'];
const C = [
  // [nom, source, sexe, famille, écoles, parts par GROUPE attendues, option du reste]
  ['Saʿd ibn ar-Rabîʿ', 'Tirmidhî 2092', 'm', { W: 1, D: 2, FB: 1 }, T, { W: '1/8', D: '2/3', FB: '5/24' }],
  ['Jugement d’Ibn Masʿûd', 'Bukhârî 6736', 'm', { D: 1, SD: 1, FS: 1 }, T, { D: '1/2', SD: '1/6', FS: '1/3' }],
  ['ʿUmariyya, épouse', 'al-Bahja 2/684 ; Code marocain 366', 'm', { W: 1, F: 1, M: 1 }, T, { W: '1/4', M: '1/4', F: '1/2' }],
  ['ʿUmariyya, époux', 'al-Bahja 2/684 ; Code marocain 366', 'f', { H: 1, F: 1, M: 1 }, T, { H: '1/2', M: '1/6', F: '1/3' }],
  ['Époux, mère, grand-père', 'Mawsûʿa kuwaytiyya 3/77', 'f', { H: 1, GF: 1, M: 1 }, T, { H: '1/2', M: '1/3', GF: '1/6' }],
  ['ʿawl 6→7', 'al-Kâfî 2/303', 'f', { H: 1, FS: 1, PS: 1 }, T, { H: '3/7', FS: '3/7', PS: '1/7' }],
  ['ʿawl 6→7, deux sœurs', 'Ibn ʿÂbidîn 6/786', 'f', { H: 1, FS: 2 }, T, { H: '3/7', FS: '4/7' }],
  ['Mubâhala 6→8', 'al-Kâfî 2/303 ; Code marocain 367', 'f', { H: 1, FS: 1, M: 1 }, T, { H: '3/8', FS: '3/8', M: '1/4' }],
  ['ʿawl 6→9', 'al-Kâfî 2/303', 'f', { H: 1, M: 1, FS: 1, PS: 1, MS: 1 }, T, { H: '1/3', FS: '1/3', PS: '1/9', MS: '1/9', M: '1/9' }],
  ['Umm al-furûkh 6→10', 'Fiqh as-Sunna 3/632', 'f', { H: 1, M: 1, FS: 2, MS: 2 }, T, { H: '3/10', M: '1/10', FS: '2/5', MS: '1/5' }],
  ['ʿawl 12→13', 'al-Kâfî 2/303', 'f', { H: 1, M: 1, D: 2 }, T, { H: '3/13', M: '2/13', D: '8/13' }],
  ['ʿawl 12→13, épouse', 'Ibn ʿÂbidîn 6/786', 'm', { W: 1, FS: 2, M: 1 }, T, { W: '3/13', FS: '8/13', M: '2/13' }],
  ['ʿawl 12→15', 'al-Kâfî 2/303', 'f', { H: 1, M: 1, D: 2, F: 1 }, T, { H: '1/5', M: '2/15', D: '8/15', F: '2/15' }],
  ['Umm al-arâmil 12→17', 'al-Kâfî 2/303', 'm', { W: 3, GMp: 1, GMm: 1, MS: 4, PS: 8 }, T, { W: '3/17', GMp: '1/17', GMm: '1/17', MS: '4/17', PS: '8/17' }],
  ['Minbariyya 24→27', 'al-Kâfî 2/303 ; Code marocain 368', 'm', { W: 1, D: 2, F: 1, M: 1 }, T, { W: '1/9', D: '16/27', F: '4/27', M: '4/27' }],
  ['Dînâriyya, 600 dinars', 'Asnâ al-matâlib 3/27', 'm', { W: 1, M: 1, D: 2, FB: 12, FS: 1 }, T, { W: '1/8', M: '1/6', D: '2/3', FB: '1/25', FS: '1/600' }],
  ['Mushtaraka', 'Zuhaylî 10/7807 ; Code marocain 365', 'f', { H: 1, M: 1, MB: 2, FB: 1 }, ['maliki', 'shafii'], { H: '1/2', M: '1/6', MB: '2/9', FB: '1/9' }],
  ['Mushtaraka', 'Ibn Bâz, al-Fawâʾid al-jaliyya p. 30', 'f', { H: 1, M: 1, MB: 2, FB: 1 }, ['hanafi', 'hanbali'], { H: '1/2', M: '1/6', MB: '1/3', FB: '0' }],
  ['Akdariyya 27', 'Ibn ʿUthaymîn, Tashîl p. 43 ; Code marocain 361', 'f', { H: 1, M: 1, GF: 1, FS: 1 }, ['maliki', 'shafii', 'hanbali'], { H: '1/3', M: '2/9', GF: '8/27', FS: '4/27' }],
  ['Akdariyya, sœur de même père', 'ar-Raḥîq al-makhtûm 2/222', 'f', { H: 1, M: 1, GF: 1, PS: 1 }, ['maliki', 'shafii', 'hanbali'], { H: '1/3', M: '2/9', GF: '8/27', PS: '4/27' }],
  ['Akdariyya', 'ad-Durr al-mukhtâr 1/766', 'f', { H: 1, M: 1, GF: 1, FS: 1 }, ['hanafi'], { H: '1/2', M: '1/3', GF: '1/6', FS: '0' }],
  ['Kharqâʾ', 'Code marocain 364', 'm', { M: 1, GF: 1, FS: 1 }, ['maliki', 'shafii', 'hanbali'], { M: '1/3', GF: '4/9', FS: '2/9' }],
  ['Zayd, dixième', 'Hidâyat ar-râghib 2/360', 'm', { GF: 1, FS: 1, PB: 1 }, ['maliki', 'shafii', 'hanbali'], { GF: '2/5', FS: '1/2', PB: '1/10' }],
  ['Zayd, vingtième', 'Hidâyat ar-râghib 2/360', 'm', { GF: 1, FS: 1, PS: 2 }, ['maliki', 'shafii', 'hanbali'], { GF: '2/5', FS: '1/2', PS: '1/10' }],
  ['Mukhtasarat Zayd, 54', 'at-Tashîl (Koweït) 3/52', 'm', { M: 1, GF: 1, FS: 1, PB: 1, PS: 1 }, ['maliki', 'shafii', 'hanbali'], { M: '1/6', GF: '5/18', FS: '1/2', PB: '1/27', PS: '1/54' }],
  ['Tisʿîniyyat Zayd, 90', 'Hidâyat ar-râghib 2/361', 'm', { M: 1, GF: 1, FS: 1, PB: 2, PS: 1 }, ['maliki', 'shafii', 'hanbali'], { M: '1/6', GF: '5/18', FS: '1/2', PB: '2/45', PS: '1/90' }],
  ['Muʿâdda du Code marocain', 'Code marocain 360', 'm', { GF: 1, FS: 1, PB: 1, PS: 1 }, ['maliki', 'shafii', 'hanbali'], { GF: '1/3', FS: '1/2', PB: '1/9', PS: '1/18' }],
  ['Épouse, grand-père, 3 frères', 'Tashîl p. 42', 'm', { W: 1, GF: 1, FB: 3 }, ['maliki', 'shafii', 'hanbali'], { W: '1/4', GF: '1/4', FB: '1/2' }],
  ['Épouse, grand-père, 2 frères', 'Tashîl p. 42', 'm', { W: 1, GF: 1, FB: 2 }, ['maliki', 'shafii', 'hanbali'], { W: '1/4', GF: '1/4', FB: '1/2' }],
  ['2 filles, épouse, grand-père, frère', 'Tashîl p. 43', 'm', { D: 2, W: 1, GF: 1, FB: 1 }, ['maliki', 'shafii', 'hanbali'], { D: '2/3', W: '1/8', GF: '1/6', FB: '1/24' }],
  ['2 filles, grand-père, frère', 'Tashîl p. 43', 'm', { D: 2, GF: 1, FB: 1 }, ['maliki', 'shafii', 'hanbali'], { D: '2/3', GF: '1/6', FB: '1/6' }],
  ['2 filles, grand-père, 2 frères', 'Tashîl p. 43', 'm', { D: 2, GF: 1, FB: 2 }, ['maliki', 'shafii', 'hanbali'], { D: '2/3', GF: '1/6', FB: '1/6' }],
  ['2 filles, grand-père, sœur', 'Tashîl p. 43', 'm', { D: 2, GF: 1, FS: 1 }, ['maliki', 'shafii', 'hanbali'], { D: '2/3', GF: '2/9', FS: '1/9' }],
  ['Grand-père, germain, 2 de même père', 'Tashîl p. 45', 'm', { GF: 1, FB: 1, PB: 2 }, ['maliki', 'shafii', 'hanbali'], { GF: '1/3', FB: '2/3', PB: '0' }],
  ['Grand-père, 2 germaines, 2 frères de père', 'Tashîl p. 45', 'm', { GF: 1, FS: 2, PB: 2 }, ['maliki', 'shafii', 'hanbali'], { GF: '1/3', FS: '2/3', PB: '0' }],
  ['Grand-père, 2 germaines, sœur de père', 'Tashîl p. 45', 'm', { GF: 1, FS: 2, PS: 1 }, ['maliki', 'shafii', 'hanbali'], { GF: '2/5', FS: '3/5', PS: '0' }],
  ['Grand-père, germaine, sœur de père', 'Tashîl p. 45', 'm', { GF: 1, FS: 1, PS: 1 }, ['maliki', 'shafii', 'hanbali'], { GF: '1/2', FS: '1/2', PS: '0' }],
  ['Époux, 2 filles, grand-père, frère', 'al-Futûhât ar-rabbâniyya p. 194', 'f', { H: 1, D: 2, GF: 1, FB: 1 }, ['maliki', 'shafii', 'hanbali'], { H: '3/13', D: '8/13', GF: '2/13', FB: '0' }],
  ['Époux, grand-père, frère', 'Iʿânat at-tâlib p. 114', 'f', { H: 1, GF: 1, FB: 1 }, ['maliki', 'shafii', 'hanbali'], { H: '1/2', GF: '1/4', FB: '1/4' }],
  ['Époux, grand-père, germaine, 2 frères de père', 'Sharh ar-Rahbiyya (Hâzimî) 15/20', 'f', { H: 1, GF: 1, FS: 1, PB: 2 }, ['maliki', 'shafii', 'hanbali'], { H: '1/2', GF: '1/6', FS: '1/3', PB: '0' }],
  ['Grand-père et frère', 'Manâr as-sabîl 2/62', 'm', { GF: 1, FB: 1 }, ['hanafi'], { GF: '1', FB: '0' }],
  ['Mâlikiyya', 'Minah al-jalîl 9/625 ; Code marocain 362', 'f', { H: 1, M: 1, GF: 1, PB: 1, MB: 2 }, ['maliki'], { H: '1/2', M: '1/6', GF: '1/3', PB: '0', MB: '0' }],
  ['Mâlikiyya selon Zayd', 'al-Bahja 2/671', 'f', { H: 1, M: 1, GF: 1, PB: 1, MB: 2 }, ['shafii', 'hanbali'], { H: '1/2', M: '1/6', GF: '1/6', PB: '1/6', MB: '0' }],
  ['Shibh al-Mâlikiyya', 'al-Bahja 2/672 ; Code marocain 363', 'f', { H: 1, M: 1, GF: 1, FB: 1, MB: 2 }, ['maliki'], { H: '1/2', M: '1/6', GF: '1/3', FB: '0', MB: '0' }],
  ['Grand-mère du père avec le père', 'al-Istidhkâr 5/351', 'm', { F: 1, GMp: 1 }, ['hanafi', 'maliki', 'shafii'], { F: '1', GMp: '0' }],
  ['Grand-mère du père avec le père', 'Bughyat al-muqtasid 15/8795', 'm', { F: 1, GMp: 1 }, ['hanbali'], { F: '5/6', GMp: '1/6' }],
  ['Parents et 2 frères', 'ar-Râzî 9/518', 'm', { F: 1, M: 1, FB: 2 }, T, { F: '5/6', M: '1/6', FB: '0' }],
  ['Père et mère seuls', 'IslamQA (Munajjid) 5/5714', 'm', { F: 1, M: 1 }, T, { F: '2/3', M: '1/3' }],
  ['Père, mère, fils', 'IslamQA (Munajjid) 5/5714', 'm', { F: 1, M: 1, S: 1 }, T, { F: '1/6', M: '1/6', S: '2/3' }],
  // radd (al-Muqniʿ p. 271, Kashshâf al-qinâʿ 10/402)
  ['radd de 2', 'al-Muqniʿ p. 271', 'm', { GMm: 1, MB: 1 }, T, { GMm: '1/2', MB: '1/2' }],
  ['radd de 3', 'al-Muqniʿ p. 271', 'm', { M: 1, MB: 1 }, T, { M: '2/3', MB: '1/3' }],
  ['radd de 4', 'al-Muqniʿ p. 271', 'm', { FS: 1, MB: 1 }, T, { FS: '3/4', MB: '1/4' }],
  ['radd de 5', 'al-Muqniʿ p. 271', 'm', { FS: 1, PS: 1, MB: 1 }, T, { FS: '3/5', PS: '1/5', MB: '1/5' }],
  ['radd, époux de 4', 'al-Muqniʿ p. 272', 'f', { H: 1, GMm: 1, MB: 1 }, T, { H: '1/2', GMm: '1/4', MB: '1/4' }],
  ['radd, épouse de 8', 'al-Muqniʿ p. 272', 'm', { W: 1, GMm: 1, MB: 1 }, T, { W: '1/4', GMm: '3/8', MB: '3/8' }],
  ['radd, épouse de 16', 'al-Muqniʿ p. 272', 'm', { W: 1, FS: 1, MB: 1 }, T, { W: '1/4', FS: '9/16', MB: '3/16' }],
  ['radd, épouse de 32', 'al-Muqniʿ p. 272', 'm', { W: 1, D: 1, SD: 1 }, T, { W: '1/8', D: '21/32', SD: '7/32' }],
  ['radd, épouse de 40', 'al-Muqniʿ p. 272', 'm', { W: 1, D: 1, SD: 1, GMm: 1 }, T, { W: '1/8', D: '21/40', SD: '7/40', GMm: '7/40' }],
  ['radd, épouse, mère, 2 utérins', 'Kashshâf 10/402', 'm', { W: 1, M: 1, MB: 2 }, T, { W: '1/4', M: '1/4', MB: '1/2' }],
  ['radd, épouse, mère, utérin', 'Kashshâf 10/402', 'm', { W: 1, M: 1, MB: 1 }, T, { W: '1/4', M: '1/2', MB: '1/4' }],
  ['radd, 6 germaines et utérin', 'Kashshâf 10/402', 'm', { FS: 6, MB: 1 }, T, { FS: '4/5', MB: '1/5' }],
  ['radd, époux, fille, petite-fille', 'ʿUmdat al-hâzim p. 704', 'f', { H: 1, D: 1, SD: 1 }, T, { H: '1/4', D: '9/16', SD: '3/16' }],
  ['radd, époux et fille', 'al-Fiqh al-muyassar 5/271', 'f', { H: 1, D: 1 }, T, { H: '1/4', D: '3/4' }],
  ['Fille seule', 'al-Fiqh al-muyassar 5/271', 'm', { D: 1 }, T, { D: '1' }],
  ['radd marocain de 19', 'Code marocain 349 (exemple)', 'm', { W: 1, GMm: 1, D: 1 }, ['maliki'], { W: '3/19', GMm: '4/19', D: '12/19' }, 'raddAll'],
  ['Trésor, ancien avis', 'al-Mawsûʿa 8/261', 'm', { D: 1 }, ['maliki', 'shafii'], { D: '1/2' }, 'treasury'],
];
let ok = 0, ko = 0;
for (const [nom, src, sex, heirs, ecoles, want, surplus] of C) for (const school of ecoles) {
  const r = M.solve({ sex, heirs, school, surplus: surplus || 'radd' });
  const got = Object.fromEntries(r.list.map(x => [x.id, x.share.toString()]));
  const good = Object.keys(got).length === Object.keys(want).length && Object.keys(want).every(k => got[k] === want[k]);
  if (good) ok++; else { ko++; console.log('RATÉ', nom, '|', src, '|', school, '\n   attendu', want, '\n   obtenu ', got); }
}
console.log(`${C.length} cas des livres, ${ok + ko} vérifications : ${ok} justes, ${ko} ratées`);
process.exit(ko ? 1 : 0);
