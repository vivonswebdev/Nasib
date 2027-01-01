/* ============================================================
   LEÇONS ET CAS : le décor de chaque étape (les phrases sont dans i18n)
   rows : rangées, « @ » = la rosace, « D:2 » = deux filles
   face ou seal : l'image de la leçon dans la liste (un portrait, ou le partage en petit)
   c : pièces de chacun sur 24 ; p : ce qui s'écrit sur chaque personne
   ============================================================ */
const LESSONS = [
  { id: 'avant', face: '#debt', src: [['b_order'], ['b_order'], ['b_debts', 'h_ali', 'q11'], ['h_third', 'h_will'], ['q11', 'b_order']],
    steps: [
    { rows: [['#fun', '#debt'], ['@'], ['#will', '#heirs']] },
    { c: { '#fun': 1 }, p: { '#fun': '1' }, f: ['#fun'] },
    { c: { '#fun': 1, '#debt': 5 }, p: { '#fun': '1', '#debt': '5' }, f: ['#debt'] },
    { c: { '#fun': 1, '#debt': 5, '#will': 6 }, p: { '#fun': '1', '#debt': '5', '#will': '6' }, f: ['#will'] },
    { c: { '#fun': 1, '#debt': 5, '#will': 6, '#heirs': 12 }, p: { '#fun': '1', '#debt': '5', '#will': '6', '#heirs': '12' }, f: ['#heirs'], mid: ['12', 'heirs'] }] },
  { id: 'qui', face: '#heirs', src: [['q11', 'q12'], ['b_six'], ['b_hajb'], ['b_adopt', 'b_div'], ['b_imped', 'ij:320.321', 'h_faith']],
    steps: [
    { rows: [['GF', 'F', 'M', 'GMm'], ['FB', '@', 'W'], ['S', 'D', 'SS', 'FU']] },
    { f: ['W', 'F', 'M', 'S', 'D'] },
    { f: ['GF', 'GMm', 'FB', 'SS', 'FU'] },
    { rows: [['#adopt', '#step'], ['@'], ['#inlaw', '#ex']], b: ['#adopt', '#step', '#inlaw', '#ex'], f: ['#adopt', '#step', '#inlaw', '#ex'] },
    { rows: [['@'], ['#harm', '#faith']], b: ['#harm', '#faith'], f: ['#harm', '#faith'] }] },
  { id: 'six', seal: { W: 4, M: 4, D: 4, FS: 4, FU: 4, GMm: 4 }, src: [['b_furud'], ['q11', 'q12', 'q176'], ['q12'], ['q12'], ['q11', 'q176'], ['q11', 'q12'], ['q11', 'q12', 'h_gm']],
    steps: [
    { rows: [['@']] },
    { rows: [['@'], ['H', 'D', 'FS']], c: { '*': 12 }, all: '1/2', n: { H: 'nokids', D: 'alone', FS: 'alone' } },
    { rows: [['@'], ['H', 'W']], c: { '*': 6 }, all: '1/4', n: { H: 'kids', W: 'nokids' } },
    { rows: [['@'], ['W']], c: { '*': 3 }, all: '1/8', n: { W: 'kids' } },
    { rows: [['@'], ['D:2', 'FS:2']], c: { '*': 16 }, all: '2/3', n: { D: 'two', FS: 'two' } },
    { rows: [['@'], ['M', 'MB:2', 'MS']], c: { '*': 8 }, all: '1/3', n: { M: 'norel' } },
    { rows: [['@'], ['F', 'M', 'GMm', 'MS']], c: { '*': 4 }, all: '1/6', n: { F: 'kids', M: 'kids' } }] },
  { id: 'voile', face: '#veil', src: [['b_hajb'], ['b_hajb'], ['b_hajb'], ['b_hajb'], ['b_hajb', 'h_zayd'], ['q12'], ['q12']],
    steps: [
    { rows: [['GF', 'F', 'M', 'GMm'], ['FB', '@', 'FU'], ['S', 'SS']] },
    { b: ['SS', 'FB', 'FU'], f: ['S', 'SS', 'FB', 'FU'], from: ['S'] },
    { b: ['SS', 'FB', 'FU', 'GF'], f: ['F', 'GF', 'FB'], from: ['F'] },
    { b: ['SS', 'FB', 'FU', 'GF', 'GMm'], f: ['M', 'GMm'], from: ['M'] },
    { rows: [['GF', 'M', 'GMm'], ['FB', '@', 'FU'], ['SS']], b: ['FB', 'FU', 'GMm'], f: ['SS', 'GF'] },
    { rows: [['@', 'H']], c: { H: 12 }, p: { H: '1/2' }, n: { H: 'nokids' } },
    { rows: [['@', 'H'], ['S']], c: { H: 6, S: 18 }, p: { H: '1/4', S: '3/4' }, n: { H: 'kids' }, f: ['H'] }] },
  { id: 'reste', seal: { W: 3, S: 14, D: 7 }, src: [['q12'], ['h_rest', 'q11'], ['q11', 'q12'], ['h_rest']],
    steps: [
    { rows: [['@', 'W'], ['S', 'D']], c: { W: 3 }, p: { W: '3' }, f: ['W'] },
    { c: { W: 3, S: 14, D: 7 }, p: { W: '3', S: '14', D: '7' }, f: ['S', 'D'] },
    { c: { W: 3, S: 14, D: 7 }, p: { W: '3', S: '14', D: '7' }, end: true },
    { rows: [['SS', 'F', 'GF'], ['FB', '@', 'FU'], ['FBS', 'FUS']], p: { SS: '1', F: '2', GF: '3', FB: '3', FBS: '4', FU: '5', FUS: '6' } }] },
  { id: 'femme', face: '#pair', src: [['q11'], ['q11'], ['q12'], ['b_women'], ['q11', 'q176']],
    steps: [
    { rows: [['@'], ['S', 'D']], c: { S: 16, D: 8 }, p: { S: '2/3', D: '1/3' } },
    { rows: [['F', 'M'], ['@'], ['S']], c: { F: 4, M: 4, S: 16 }, p: { F: '1/6', M: '1/6', S: '2/3' }, f: ['F', 'M'] },
    { rows: [['FU'], ['MB', '@', 'MS']], c: { MB: 4, MS: 4, FU: 16 }, p: { MB: '1/6', MS: '1/6', FU: '2/3' }, f: ['MB', 'MS'] },
    { rows: [['F'], ['@', 'H'], ['D']], c: { D: 12, H: 6, F: 6 }, p: { D: '1/2', H: '1/4', F: '1/4' } },
    { c: { D: 12, H: 6, F: 6 }, p: { D: '1/2', H: '1/4', F: '1/4' }, end: true }] },
  { id: 'awl', seal: { H: 12, FS: 16 }, src: [['q12'], ['q176'], ['b_awl'], ['b_awl']],
    steps: [
    { rows: [['FS:2', '@', 'H']], c: { H: 12 }, p: { H: '1/2' }, f: ['H'] },
    { c: { H: 12, FS: 16 }, p: { H: '1/2', FS: '2/3' }, f: ['FS'] },
    { c: { H: 12, FS: 16 }, p: { H: '1/2', FS: '2/3' } },
    { c: { H: 12, FS: 16 }, cut: true, p: { H: '3/7', FS: '4/7' }, end: true }] },
  { id: 'radd', seal: { M: 6, D: 18 }, src: [['q11'], ['b_radd'], ['b_radd'], ['b_radd', 'b_code']],
    steps: [
    { rows: [['M'], ['@'], ['D']], c: { M: 4, D: 12 }, p: { M: '1/6', D: '1/2' } },
    { c: { M: 4, D: 12 }, p: { M: '1/6', D: '1/2' } },
    { c: { M: 6, D: 18 }, p: { M: '1/4', D: '3/4' }, end: true },
    { rows: [['M'], ['@', 'H'], ['D']], c: { H: 6, M: 4.5, D: 13.5 }, p: { H: '1/4', M: '3/16', D: '9/16' }, f: ['H'] }] },
  { id: 'ecoles', face: '#books', src: [[], ['b_gf'], ['b_gf'], ['b_mush'], ['b_mush'], ['b_gm'], []],
    steps: [
    { rows: [['@']] },
    { rows: [['GF'], ['FB', '@']], c: { GF: 24 }, p: { GF: '1' }, b: ['FB'], f: ['GF', 'FB'], from: ['GF'] },
    { c: { GF: 12, FB: 12 }, p: { GF: '1/2', FB: '1/2' }, f: ['GF', 'FB'] },
    { rows: [['M'], ['FB', '@', 'H'], ['MB:2']], c: { H: 12, M: 4, MB: 8 }, p: { H: '1/2', M: '1/6', MB: '1/3', FB: '0' } },
    { c: { H: 12, M: 4, MB: 16 / 3, FB: 8 / 3 }, p: { H: '1/2', M: '1/6', MB: '2/9', FB: '1/9' }, f: ['FB', 'MB'] },
    { rows: [['GMp', 'F'], ['@']], c: { GMp: 4, F: 20 }, p: { GMp: '1/6', F: '5/6' }, f: ['GMp'] },
    { rows: [['@']], end: true }] },
  { id: 'apart', face: '#baby', src: [[], ['h_born', 'b_haml'], ['b_lost'], ['b_chain', 'q11'], ['b_chain'], ['b_wajiba']],
    steps: [
    { rows: [['#baby', '#lost'], ['@'], ['#heirs', '#will']], f: ['#baby', '#lost', '#heirs', '#will'] },
    { rows: [['@', 'W'], ['S', '#baby']], c: { W: 3, S: 10.5 }, p: { W: '1/8', S: '7/16' }, f: ['W', 'S', '#baby'] },
    { rows: [['@', 'H'], ['D', 'S~x']], c: { H: 6, D: 6 }, p: { H: '1/4', D: '1/4' }, n: { 'S~x': 'lost' }, f: ['H', 'D', 'S~x'] },
    { rows: [['@'], ['S', 'D']], c: { S: 16, D: 8 }, p: { S: '2/3', D: '1/3' }, f: ['S'] },
    { rows: [['@'], ['S~n:2', 'D']], c: { 'S~n': 16, D: 8 }, p: { 'S~n': '2 × 1/3', D: '1/3' }, n: { 'S~n': 'ofson' }, f: ['S~n'] },
    { rows: [['@'], ['S', 'SS~1']], c: { S: 16, 'SS~1': 8 }, p: { S: '2/3', 'SS~1': '1/3' }, n: { 'SS~1': 'ofson' }, f: ['SS~1'], end: true }] },
];
const CASES = [
  { id: 'saad', sex: 'm', h: { W: 1, D: 2, FB: 1 }, src: ['h_saad'] },
  { id: 'masud', sex: 'm', h: { D: 1, SD: 1, FS: 1 }, src: ['h_masud'] },
  { id: 'omar1', sex: 'f', h: { H: 1, F: 1, M: 1 }, src: ['b_omar'] },
  { id: 'omar2', sex: 'm', h: { W: 1, F: 1, M: 1 }, src: ['b_omar'] },
  { id: 'minbar', sex: 'm', h: { W: 1, D: 2, F: 1, M: 1 }, src: ['b_awl'] },
  { id: 'mubahala', sex: 'f', h: { H: 1, M: 1, FS: 1 }, src: ['b_awl'] },
  { id: 'furukh', sex: 'f', h: { H: 1, M: 1, FS: 2, MS: 2 }, src: ['b_awl'] },
  { id: 'dinar', sex: 'm', h: { W: 1, M: 1, D: 2, FB: 12, FS: 1 }, src: ['b_dinar'], money: 600 },
  { id: 'aramil', sex: 'm', h: { W: 3, GMp: 1, GMm: 1, MS: 4, PS: 8 }, src: ['b_awl'], money: 17 },
  { id: 'pierre', sex: 'f', h: { H: 1, M: 1, MB: 2, FB: 1 }, src: ['b_mush'], school: 'maliki' },
  { id: 'akdar', sex: 'f', h: { H: 1, M: 1, GF: 1, FS: 1 }, src: ['b_akd'], school: 'maliki' },
  { id: 'malik', sex: 'f', h: { H: 1, M: 1, GF: 1, PB: 1, MB: 2 }, src: ['b_malik'], school: 'maliki' },
];
// étapes prêtes pour le lecteur
function lessonSteps(lesson, L) {
  let rows = [], counts = {}, notes = {};
  return lesson.steps.map((s, i) => {
    const fresh = !!s.rows;
    if (fresh) { counts = {}; rows = s.rows.map(r => r.map(k => { const [id, n] = k.split(':'); if (n) counts[id] = +n; return id; })); notes = s.n || {}; }
    const claims = Object.entries(s.c || {}).map(([id, u]) => ({ id, u })), total = claims.reduce((a, c) => a + c.u, 0);
    const fr = f => `<bdi class="fr">${f}</bdi>`, pills = {};
    for (const k in s.p || {}) pills[k] = fr(s.p[k]);
    let mid = null;
    if (s.all) { rows.flat().forEach(k => { if (k !== '@') pills[k] = fr(s.all); }); mid = [fr(s.all), L.ui.pieces.replace('{n}', claims[0].u)]; }
    if (s.mid) { const w = L.icons['#' + s.mid[1]]; mid = [s.mid[0], w.length > 9 ? L.ui.left : w]; }
    const text = Story.tidy(L.lessons[lesson.id].s[i], L);
    return { key: lesson.id + i, ids: [], text, say: text, src: lesson.src[i], rows, counts, notes, fresh,
      snap: { claims, cut: !!s.cut, total, blocked: s.b || [], focus: s.f || [], from: s.from || null, pills, mid, final: !!s.end } };
  });
}
if (typeof module !== 'undefined') module.exports = { LESSONS, CASES, lessonSteps };
