// Vérité des phrases : chaque explication affichée doit être exacte pour la famille où elle apparaît.
// Une règle par phrase, écrite à partir des livres et non du code. Une phrase sans règle fait échouer le test.
global.I18N = {}; global.Mirath = require('../src/engine.js');
for (const l of ['fr', 'nl', 'en', 'ar']) require('../src/i18n/' + l + '.js');
Object.assign(global, require('../src/sources.js')); const Story = require('../src/story.js');

// rang de proximité : descendance, père, grand-père, frères, fils de frères, oncles, fils d'oncles
const RANK = { S: 1, SS: 2, SD: 2, D: 1, F: 3, GF: 4, FB: 5, FS: 5, PB: 5, PS: 5, FBS: 6, PBS: 6, FU: 7, PU: 7, FUS: 8, PUS: 8 };
const zero = f => f.n === 0n, MEN = new Set(['S', 'SS', 'F', 'GF', 'FB', 'PB', 'FBS', 'PBS', 'FU', 'PU', 'FUS', 'PUS']);
const RULES = {
  intro: () => true, before: () => true, final: r => zero(r.residue), finalResidue: r => !zero(r.residue),
  block_closer: (r, n, s) => s.ids.every(k => s.snap.from.every(b => RANK[b] < RANK[k])),
  block_fuller: (r, n, s) => s.ids.every(k => s.snap.from.length === 1 && ({ PBS: 'FBS', PU: 'FU', PUS: 'FUS' })[k] === s.snap.from[0]),
  block_mother: (r, n) => n.M, block_link: (r, n, s) => n.F && r.input.school !== 'hanbali' && s.ids.join() === 'GMp',
  block_stronger: (r, n, s) => s.ids.every(k => k[0] === 'P') && s.snap.from.join() === 'FB',
  block_sisterresid: (r, n, s, p) => (n.D || n.SD) && !!p.gd === !n.D && !n.FB && !n.S && !n.SS && !n.F && s.ids.every(k => k === 'PB' || k === 'PS'),
  block_kalala: (r, n, s) => n.S || n.D || n.SS || n.SD || n.F || n.GF,
  block_two_D: (r, n) => n.D >= 2 && !n.S && !n.SS, block_two_FS: (r, n) => n.FS >= 2 && !n.FB && !n.PB, block_muadda: (r, n) => n.GF && (n.FB || n.FS),
  H_half: (r, n) => !kids(n), W_quarter: (r, n) => !kids(n), H_quarter: (r, n, s, p) => kidsWord(n, p), W_eighth: (r, n, s, p) => kidsWord(n, p),
  M_third: (r, n) => !kids(n) && sibs(n) < 2, M_sixth_desc: (r, n, s, p) => kidsWord(n, p), M_sixth_sib: (r, n) => !kids(n) && sibs(n) >= 2,
  M_third_rest: (r, n) => n.F && (n.H || n.W) && !kids(n) && sibs(n) < 2,
  GM_sixth: (r, n, s, p) => !n.M && !(s.ids[0] === 'GMp' && n.F) && !!p.dad === (s.ids[0] === 'GMp' && r.input.school !== 'hanbali') && !(p.dad && n.F), GM_sixth_F: (r, n, s) => !n.M && n.F && s.ids[0] === 'GMp' && r.input.school === 'hanbali', GM_shared: (r, n, s, p) => !n.M && n.GMp && n.GMm && !!p.dad === (r.input.school !== 'hanbali') && !(p.dad && n.F),
  F_sixth: (r, n, s, p) => boyWord(n, p), GF_sixth: (r, n, s, p) => boyWord(n, p),
  F_sixth_rest: (r, n) => kids(n) && !n.S && !n.SS && !zero(r.rest), GF_sixth_rest: (r, n) => kids(n) && !n.S && !n.SS && !zero(r.rest) && !n.F,
  F_sixth_full: (r, n) => kids(n) && !n.S && !n.SS && zero(r.rest), GF_sixth_full: (r, n) => kids(n) && !n.S && !n.SS && zero(r.rest) && !n.F,
  D_half: (r, n) => n.D === 1 && !n.S, D_twothirds: (r, n) => n.D > 1 && !n.S,
  SD_half: (r, n) => n.SD === 1 && !n.S && !n.D && !n.SS, SD_twothirds: (r, n) => n.SD > 1 && !n.S && !n.D && !n.SS, SD_sixth: (r, n) => n.D === 1 && !n.S && !n.SS,
  FS_half: (r, n) => n.FS === 1 && !kids(n) && !n.F && !n.GF && !n.FB, FS_twothirds: (r, n) => n.FS > 1 && !kids(n) && !n.F && !n.GF && !n.FB,
  PS_half: (r, n) => n.PS === 1 && !n.FS && !n.FB && !n.PB && !kids(n) && !n.F && !n.GF, PS_twothirds: (r, n) => n.PS > 1 && !n.FS && !n.FB && !n.PB && !kids(n) && !n.F && !n.GF, PS_sixth: (r, n) => n.FS === 1 && !n.PB && !n.FB,
  MU_sixth: (r, n) => (n.MB || 0) + (n.MS || 0) === 1 && !kids(n) && !n.F && !n.GF, MU_third: (r, n) => (n.MB || 0) + (n.MS || 0) > 1 && !kids(n) && !n.F && !n.GF,
  mushtaraka: (r, n) => n.H && n.FB && (n.MB || 0) + (n.MS || 0) > 1 && ['maliki', 'shafii'].includes(r.input.school),
  rest_one: (r, n, s, p) => s.ids.length === 1 && MEN.has(s.ids[0]) && !zero(r.rest) && p.pl === n[s.ids[0]] > 1, rest_son: (r, n, s) => s.ids.length === 1 && 'S SS'.includes(s.ids[0]),
  rest_kids: (r, n, s) => s.ids.join() === 'S,D', rest_grandkids: (r, n, s) => s.ids.join() === 'SS,SD', rest_sibs: (r, n, s) => ['FB,FS', 'PB,PS'].includes(s.ids.join()),
  rest_F: (r, n) => n.F && !kids(n), rest_F2: (r, n) => n.F && kids(n) && !n.S && !n.SS, rest_GF: (r, n) => n.GF && !n.F && !kids(n), rest_GF2: (r, n) => n.GF && !n.F && kids(n),
  rest_sisD: (r, n, s, p) => (n.D || n.SD) && !!p.gd === !n.D && ['FS', 'PS'].includes(s.ids.join()),
  nothing: r => zero(r.rest), awl: r => r.awl.to > r.awl.from,
  radd: (r, n, s, p) => !r.list.some(x => x.state === 'gets' && MEN.has(x.id) && x.resid) && !!p.sp === !!(n.H || n.W), raddAll: (r, n) => (n.H || n.W) && r.input.surplus === 'raddAll' && r.input.school === 'maliki',
  treasury: r => r.input.surplus === 'treasury' && ['maliki', 'shafii'].includes(r.input.school), residue: (r, n, s, p) => r.list.every(x => x.state !== 'gets' || x.id === 'H' || x.id === 'W') && !!p.spPl === ((n.W || 0) > 1),
  gf: r => !!r.flags.gfBest, gf_min: r => r.flags.gfBest === 'GF_sixth_min', sib_gf: (r, n) => !!n.GF, fs_muadda: (r, n) => n.FS === 1 && (n.PB || n.PS), pat_muadda: (r, n) => n.PB || n.PS,
  gf_malik: r => r.input.school === 'maliki', akd1: r => r.flags.akdariyya, akd3: r => r.flags.akdariyya,
};
const kids = n => !!(n.S || n.D || n.SS || n.SD), sibs = n => ['FB', 'FS', 'PB', 'PS', 'MB', 'MS'].reduce((a, k) => a + (n[k] || 0), 0);
// le mot employé pour la descendance doit correspondre à la famille
const at = (list, one, many, a) => list[many ? 2 * a + 1 : 2 * a];
const kidsWord = (n, p) => { const c = (n.S || 0) + (n.D || 0), g = (n.SS || 0) + (n.SD || 0); return kids(n) && p.kids === at(p.L.desc, 0, (c || g) > 1, c ? 0 : 1); };
const boyWord = (n, p) => { const c = n.S || 0, g = n.SS || 0; return !!(c || g) && p.boy === at(p.L.sons, 0, (c || g) > 1, c ? 0 : 1); };

const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rnd = mul(11), schools = ['hanafi', 'maliki', 'shafii', 'hanbali']; let families = 0, said = 0; const bad = {}, seen = {};
function one(sex, h, school, surplus) {
  const r = Mirath.solve({ sex, heirs: h, school, surplus }), n = r.input.heirs, L = I18N[['fr', 'nl', 'en', 'ar'][families % 4]]; families++;
  // les réglages donnés à chaque phrase sont relevés au passage
  const cap = new Proxy(L.cap, { get: (o, k) => p => { last = p; return o[k](p); } }); let last = null;
  const steps = []; Story.build(r, { ...L, cap }, { spy: s => steps.push([s, last]) });
  for (const [s, p] of steps) {
    said++; const rule = RULES[s.key]; seen[s.key] = 1;
    if (!rule || !rule(r, n, s, { ...p, L })) (bad[s.key] = bad[s.key] || []).push(JSON.stringify([sex, h, school, surplus]) + ' « ' + s.say + ' »');
  }
}
for (const sex of ['m', 'f']) {                       // toutes les familles de 1 à 4 sortes de proches, puis des grandes
  const ks = Mirath.ORDER.filter(k => k !== (sex === 'm' ? 'H' : 'W')), rec = (i, h, d) => { if (d) { const s = schools[families % 4], u = s === 'maliki' ? ['radd', 'raddAll', 'treasury'][families % 3] : s === 'shafii' ? ['radd', 'treasury'][families % 2] : 'radd'; one(sex, { ...h }, s, u); } if (d === 4) return; for (let j = i; j < ks.length; j++) { h[ks[j]] = Mirath.MAX[ks[j]] === 1 ? 1 : 1 + Math.floor(rnd() * 3); rec(j + 1, h, d + 1); delete h[ks[j]]; } };
  rec(0, {}, 0);
}
for (let i = 0; i < 20000; i++) { const sex = rnd() < .5 ? 'm' : 'f', h = {}, p = .1 + rnd() * .45; for (const k of Mirath.ORDER) if (k !== (sex === 'm' ? 'H' : 'W') && rnd() < p) h[k] = Mirath.MAX[k] === 1 ? 1 : 1 + Math.floor(rnd() * 4); if (Object.keys(h).length) one(sex, h, schools[i % 4], 'radd'); }
const wrong = Object.values(bad).reduce((a, x) => a + x.length, 0), never = Object.keys(RULES).filter(k => !seen[k]);
console.log(`vérité des phrases : ${said} phrases contrôlées sur ${families} familles, ${wrong} fausse(s)${never.length ? ' ; jamais vues : ' + never : ''}`);
for (const k in bad) console.log(' -', k, bad[k].length, bad[k][0]);
process.exit(wrong ? 1 : 0);
