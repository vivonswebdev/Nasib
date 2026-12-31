// Lit les récits produits : aucune phrase cassée, chaque étape a une preuve, chaque héritier une explication.
global.I18N = {}; global.Mirath = require('../src/engine.js');
for (const l of ['fr', 'nl', 'en', 'ar']) require('../src/i18n/' + l + '.js');
Object.assign(global, require('../src/sources.js'));
const Story = require('../src/story.js');
const show = process.argv[2];
if (show) {
  const [sex, fam, school, lang, surplus] = [process.argv[2], JSON.parse(process.argv[3]), process.argv[4] || 'maliki', process.argv[5] || 'fr', process.argv[6] || 'radd'];
  const r = Mirath.solve({ sex, heirs: fam, school, surplus });
  for (const s of Story.build(r, I18N[lang])) console.log('-', s.key.padEnd(18), s.say, ' |', s.snap.claims.map(c => c.id + ':' + (+c.u.toFixed(2))).join(' '), s.snap.cut ? 'CUT ' + (+s.snap.total.toFixed(2)) : '', '|', s.src.join());
  process.exit(0);
}
const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rnd = mul(5);
const schools = ['hanafi', 'maliki', 'shafii', 'hanbali'], sur = ['radd', 'raddAll', 'treasury'];
let n = 0, bad = 0; const keys = {}; const say = (...a) => { if (bad++ < 15) console.log(...a); };
for (let i = 0; i < 40000; i++) {
  const p = .08 + rnd() * .4, sex = rnd() < .5 ? 'm' : 'f', h = {};
  for (const k of Mirath.ORDER) { if ((k === 'H' && sex === 'm') || (k === 'W' && sex === 'f')) continue; if (rnd() < p) h[k] = Mirath.MAX[k] === 1 ? 1 : 1 + Math.floor(rnd() * 3); }
  if (!Object.keys(h).length) continue;
  const r = Mirath.solve({ sex, heirs: h, school: schools[i % 4], surplus: sur[i % 3] });
  const L = I18N[['fr', 'nl', 'en', 'ar'][Math.floor(rnd() * 4)]];
  const st = Story.build(r, L); n++;
  for (const s of st) {
    keys[s.key] = (keys[s.key] || 0) + 1;
    if (/undefined|null|NaN|\{n\}| ,|,,|\s\.(?!\d)|  /.test(s.say)) say('phrase', L.code, s.key, s.say);
    if (!s.src.length && !['intro', 'final', 'finalResidue'].includes(s.key)) say('sans preuve', s.key);
    if (L.code === 'ar' && /[A-Za-z]/.test(s.say)) say('latin', s.key, s.say);
  }
  const last = st[st.length - 1].snap;
  // la scène finale doit montrer exactement les parts calculées
  for (const x of r.list) {
    const c = last.claims.find(c => c.id === x.id), u = c ? c.u / (last.cut ? last.total : 24) : 0;
    if (Math.abs(u - x.share.num()) > 1e-9) say('scène ≠ calcul', JSON.stringify(h), r.input.school, x.id, u, x.share.num());
    if (!Story.why(st, x.id).text.length) say('sans explication', x.id, JSON.stringify(h), r.input.school);
  }
}
console.log(`${n} récits lus dans les 4 langues, ${bad} défaut(s). Phrases utilisées : ${Object.keys(keys).length}`);
const all = Object.keys(I18N.fr.cap).filter(k => !keys[k]); if (all.length) console.log('jamais utilisées :', all.join(', '));
process.exit(bad ? 1 : 0);
