// Récits des cas particuliers : aucune phrase cassée, une preuve partout, la scène finale égale au calcul.
global.I18N = {}; global.Mirath = require('../src/engine.js');
for (const l of ['fr', 'nl', 'en', 'ar']) require('../src/i18n/' + l + '.js');
Object.assign(global, require('../src/sources.js')); global.Story = require('../src/story.js'); const Sp = global.Special = require('../src/special.js'), SpStory = require('../src/special_story.js');
if (process.argv[2]) { const [sex, heirs, sp, school, lang] = [process.argv[2], JSON.parse(process.argv[3]), JSON.parse(process.argv[4]), process.argv[5] || 'maliki', process.argv[6] || 'fr'], cfg = { sex, heirs, school, surplus: 'radd' }, X = Sp.calc(cfg, Sp.clean(sp, sex, heirs)), r = SpStory.build(X, cfg, I18N[lang]); for (const s of r.steps) console.log('-', s.key.padEnd(12), s.say, '|', s.snap.claims.map(c => c.id + ':' + +c.u.toFixed(2)).join(' '), '|', s.src.join()); for (const p of r.people) console.log('*', p.uid, p.name, '[' + (p.sub || '') + ']', String(p.each), '|', p.text.map(Story.strip).join(' ')); process.exit(0); }
let seed = 9; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const int = n => Math.floor(rnd() * n), SC = ['maliki', 'hanafi', 'shafii', 'hanbali'], keys = {}; let n = 0, bad = 0; const say = (...a) => { if (bad++ < 15) console.log(...a); };
for (let i = 0; i < 12000; i++) {
  const sex = rnd() < .5 ? 'm' : 'f', heirs = {}, p = [.12, .22, .35][i % 3]; for (const k of Mirath.ORDER) if (k !== (sex === 'm' ? 'H' : 'W') && rnd() < p) heirs[k] = Mirath.MAX[k] === 1 ? 1 : 1 + int(3);
  if (!Object.keys(heirs).length) continue; const cfg = { sex, heirs, school: SC[int(4)], surplus: ['radd', 'raddAll', 'treasury'][int(3)] }, L = I18N[['fr', 'nl', 'en', 'ar'][i % 4]], kind = int(4); let sp;
  if (kind === 0) sp = { type: 'unborn', rel: Sp.kins(sex)[int(Sp.kins(sex).length)] };
  if (kind === 3) { const can = Sp.losts(sex, heirs); if (!can.length) continue; sp = { type: 'lost', rel: can[int(can.length)] }; }
  if (kind === 1) { const d = []; let r = null; for (let j = 0; j < 1 + i % 5; j++) { const pool = r ? r.can.map(q => q.uid) : Object.keys(heirs), add = {}; if (!pool.length) break; for (const k of Mirath.ORDER) if (rnd() < .1) add[k] = 1 + int(2); d.push({ x: pool[int(pool.length)], add }); r = Sp.calc(cfg, Sp.clean({ type: 'chain', d }, sex, heirs)); } sp = { type: 'chain', d }; }
  if (kind === 2) sp = { type: 'bequest', br: Array.from({ length: 1 + int(3) }, () => ({ s: rnd() < .5 ? 'm' : 'f', b: int(3), g: int(3), par: int(2), sp: int(2), half: int(2) })) };
  sp = Sp.clean(sp, sex, heirs); const X = Sp.calc(cfg, sp); if (X.need) continue; const r = SpStory.build(X, cfg, L), id = JSON.stringify([sex, heirs, sp, cfg.school, L.code]); n++;
  for (const s of [...r.steps, ...r.tell.map(z => ({ ...z, say: Story.strip(z.text) })), ...r.people.flatMap(q => q.text.map(z => ({ key: 'personne', say: Story.strip(z), src: q.src })))]) {
    keys[s.key] = 1; if (/undefined|null|NaN|\{\w\}| ,|,,|\s\.(?!\d)|  /.test(s.say)) say('phrase', L.code, s.key, s.say, id); if (!s.src.length && !['final', 'finalResidue'].includes(s.key)) say('sans preuve', s.key, id); if (L.code === 'ar' && /[A-Za-z]/.test(s.say)) say('latin', s.key, s.say); for (const k of s.src) if (!k.startsWith('ij:') && !SRC[k]) say('source inconnue', k);
  }
  const last = r.steps[r.steps.length - 1].snap; for (const q of r.people) { const c = last.claims.find(z => z.id === q.uid), v = c ? c.u / (last.cut ? last.total : 24) : 0; if (Math.abs(v - q.share.num()) > 1e-9) say('scène ≠ calcul', q.uid, v, q.share.num(), id); if (!q.name || !q.text.length || !q.src.length) say('personne sans texte', q.uid, id); }
}
const all = Object.keys(I18N.fr.sp.cap).filter(k => !/^[pq]_/.test(k) && !keys[k]);   // les phrases des personnes sont comptées par verite_particuliers.js
console.log(`cas particuliers : ${n} récits lus dans les 4 langues, ${bad} défaut(s)${all.length ? ', jamais vus : ' + all : ''}`); process.exit(bad ? 1 : 0);
