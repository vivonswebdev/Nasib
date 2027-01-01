// Vérité des phrases des cas particuliers : chaque phrase doit être exacte pour la famille où elle apparaît.
// Les parts sont refaites ici à la main, naissance par naissance, sans lire src/special.js. Une phrase sans règle fait échouer le test.
global.I18N = {}; global.Mirath = require('../src/engine.js');
for (const l of ['fr', 'nl', 'en', 'ar']) require('../src/i18n/' + l + '.js');
Object.assign(global, require('../src/sources.js')); global.Story = require('../src/story.js'); const Sp = global.Special = require('../src/special.js'), SpStory = require('../src/special_story.js');
const { solve, Fr } = Mirath, ZERO = new Fr(0), ONE = new Fr(1), eq = (a, b) => a.cmp(b) === 0, add = a => a.reduce((x, y) => x.add(y), ZERO), by = (f, n) => f.mul(new Fr(n)), min = a => a.reduce((x, y) => y.cmp(x) < 0 ? y : x), max = a => a.reduce((x, y) => y.cmp(x) > 0 ? y : x);
const each = (r, k) => { const x = r.list.find(y => y.id === k); return x ? x.each : ZERO; }, frac = s => { const m = /(\d+)\/(\d+)|\d+/.exec(Story.strip(String(s))); return m[1] ? new Fr(+m[1], +m[2]) : new Fr(+m[0]); };
const KIN = { D: ['S', 'D'], G: ['SS', 'SD'], F: ['FB', 'FS'], P: ['PB', 'PS'], M: ['MB', 'MS'] }, PLAN = { hanafi: 1, maliki: 1, hanbali: 2, shafii: 0 }, WIDE = 7;
const LAW = { school: 'maliki', surplus: 'raddAll' }, lawful = (sex, h) => solve({ ...LAW, sex, heirs: Object.fromEntries(Object.entries(h).filter(([, n]) => n > 0)) });
// toutes les naissances de 0 à n enfants
function births(c, n) { const [b, g] = KIN[c.sp.rel], out = []; for (let x = 0; x <= n; x++) for (let y = 0; x + y <= n; y++) out.push(solve({ ...c.cfg, heirs: { ...c.heirs, [b]: (c.heirs[b] || 0) + x, [g]: (c.heirs[g] || 0) + y } })); return out; }
const spread = (c, k) => c.all.map(r => each(r, k)), born = (c, x, y) => { const [b, g] = KIN[c.sp.rel], r = solve({ ...c.cfg, heirs: { ...c.heirs, [b]: (c.heirs[b] || 0) + x, [g]: (c.heirs[g] || 0) + y } }); return by(each(r, b), x).add(by(each(r, g), y)); };
const shown = (c, p, f) => p === (f.zero ? '0' : Story.share(c.L, f)), baby = (x, y) => (c, p) => p.fr ? eq(frac(p.fr), born(c, x, y)) : born(c, x, y).zero;
// ce qui reste gardé = tout, moins la plus petite part de chacun
const kept = c => ONE.sub(add(Object.keys(c.heirs).map(k => by(c.each(k), c.heirs[k]))));
const planned = (c, p) => p.plan === PLAN[c.cfg.school];
const spanned = (c, p, q) => { const v = spread(c, q.id); if (!planned(c, p) || p.n !== q.n || !shown(c, p.max, max(v))) return false; return p.plan ? shown(c, p.min, min(v)) : q.min.zero ? p.min === '0' : shown(c, p.min, min(v)); };
const stageOf = c => c.X.stages[c.k], got = g => add(g.got.filter(Boolean));
const RULES = {
  unb_start: c => c.sp.type === 'unborn', unb_none: c => c.X.births[0].k === 'none' && Object.keys(c.heirs).every(k => eq(each(solve({ ...c.cfg, heirs: c.heirs }), k), each(c.X.births[0].r, k))),
  unb_boy: baby(1, 0), unb_girl: baby(0, 1), unb_boys: baby(2, 0), unb_girls: baby(0, 2), unb_both: baby(1, 1),
  unb_hanafi: (c, p) => c.cfg.school === 'hanafi' && eq(frac(p.fr), kept(c)), unb_hanbali: (c, p) => c.cfg.school === 'hanbali' && eq(frac(p.fr), kept(c)), unb_shafii: (c, p) => c.cfg.school === 'shafii' && eq(frac(p.fr), kept(c)),
  unb_maliki: c => c.cfg.school === 'maliki' && c.X.people.every(q => q.each.zero), unb_same: (c, p) => planned(c, p) && c.cfg.school !== 'maliki' && Object.keys(c.heirs).every(k => { const v = spread(c, k); return eq(min(v), max(v)); }),
  p_sure: (c, p, q) => { const v = spread(c, q.id); return planned(c, p) && c.cfg.school !== 'maliki' && eq(min(v), max(v)) && eq(q.each, v[0]) && !v[0].zero; },
  p_range: (c, p, q) => !q.each.zero && spanned(c, p, q), p_zero: (c, p, q) => q.each.zero && spanned(c, p, q), p_low: (c, p, q) => !q.min.zero && !eq(q.min, q.max),
  p_wait: (c, p, q) => { const v = spread(c, q.id); return c.cfg.school === 'maliki' && q.each.zero && eq(min(v), max(v)) && !v[0].zero && shown(c, p.max, v[0]) && p.n === q.n; },
  lo_start: (c, p) => p.fem === !Mirath.MALE.has(c.sp.rel), lo_alive: (c, p) => p.fr ? eq(frac(p.fr), each(c.all[0], c.sp.rel)) : each(c.all[0], c.sp.rel).zero, lo_dead: c => Object.keys(c.heirs).every(k => eq(each(c.X.births[1].r, k), each(c.all[1], k))),
  lo_end: (c, p) => eq(frac(p.fr), kept(c)) && !kept(c).zero, lo_same: c => Object.keys(c.heirs).every(k => eq(each(c.all[0], k), each(c.all[1], k))),
  q_sure: (c, p, q) => { const v = spread(c, q.id); return eq(v[0], v[1]) && eq(q.each, v[0]) && !v[0].zero; },
  q_range: (c, p, q) => { const v = spread(c, q.id); return !eq(v[0], v[1]) && !min(v).zero && eq(q.each, min(v)) && shown(c, p.min, min(v)) && shown(c, p.max, max(v)) && p.n === q.n; },
  q_zero: (c, p, q) => { const v = spread(c, q.id); return min(v).zero && !max(v).zero && q.each.zero && p.min === '0' && shown(c, p.max, max(v)) && p.n === q.n; },
  ch_first: (c, p) => { const f = each(solve(c.cfg), c.X.stages[0].who.id); return p.fr ? eq(frac(p.fr), f) : f.zero; },
  ch_die: (c, p) => { const s = c.X.stages[0], f = each(solve(c.cfg), s.who.id); return !f.zero && eq(frac(p.fr), f) && p.fem === !Mirath.MALE.has(s.who.id); },
  ch_next: (c, p) => { const s = c.X.stages.slice(1).find(z => !z.told && !z.part.zero && eq(got(z.who), frac(p.fr)) && p.fem === !Mirath.MALE.has(z.who.id)); if (s) s.told = 1; return !!s; },
  ch_none: c => c.X.stages.some(z => got(z.who).zero), ch_alone: c => c.X.stages.some(z => z.B && !z.B.hasHeirs && !z.part.zero), ch_new: c => c.X.stages.some(z => z.B && z.B.hasHeirs), ch_sum: c => c.X.stages.length > 1, ch_end: c => c.sp.type === 'chain',
  p_nil: (c, p, q) => q.got.every(f => !f || f.zero) && q.each.zero,
  bq_start: (c, p) => { const due = c.sp.br.filter(b => b.b + b.g > 0); return p.n <= due.length && (p.n > 1 || p.fem === (c.X.due[0].s === 'f')); },
  bq_heirs: c => c.X.A.list.some(x => (x.id === 'SS' || x.id === 'SD') && x.state === 'gets') && c.sp.br.some(b => b.s === 'm' && b.b + b.g > 0),
  bq_alive: (c, p) => { const d = c.X.due, real = c.X.A.input.heirs, r = lawful(c.cfg.sex, { ...real, S: (real.S || 0) + d.filter(b => b.s === 'm').length, D: (real.D || 0) + d.filter(b => b.s === 'f').length }); return p.n === d.length && (p.n > 1 || eq(frac(p.fr), each(r, d[0].s === 'm' ? 'S' : 'D'))); },
  bq_branch: (c, p) => c.X.due.some(b => { const t = by(b.share, 1), kids = by(each(b.B, 'S'), b.b).add(by(each(b.B, 'D'), b.g)).mul(t); return p.fem === (b.s === 'f') && eq(frac(p.fr), t) && eq(frac(p.take), kids) && p.all === eq(kids, t); }),
  bq_cap: (c, p) => frac(p.fr).cmp(new Fr(1, 3)) > 0 && eq(add(c.X.people.filter(q => q.branch).map(q => q.share)), new Fr(1, 3)), bq_end: c => c.sp.type === 'bequest',
  bq_out: (c, p) => { const t = add(c.X.people.filter(q => q.branch).map(q => q.share)); return eq(frac(p.fr), t) && eq(frac(p.rest), ONE.sub(t)) && t.cmp(new Fr(1, 3)) <= 0; },
  p_kid: (c, p, q) => !!q.branch && p.fem === (q.branch.s === 'f') && p.n === q.n, p_rest: (c, p, q) => !q.branch && eq(frac(p.a), each(c.X.A, q.id)),
};
let seed = 5; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const int = n => Math.floor(rnd() * n), SC = ['maliki', 'hanafi', 'shafii', 'hanbali'], seen = {}, bad = {}; let said = 0, n = 0;
for (let i = 0; i < +(process.argv[2] || 16000); i++) {
  const sex = rnd() < .5 ? 'm' : 'f', h = {}, pr = [.12, .22, .35][i % 3]; for (const k of Mirath.ORDER) if (k !== (sex === 'm' ? 'H' : 'W') && rnd() < pr) h[k] = Mirath.MAX[k] === 1 ? 1 : 1 + int(3); if (!Object.keys(h).length) continue;
  const school = SC[int(4)], cfg = { sex, heirs: h, school, surplus: school === 'maliki' ? ['radd', 'raddAll', 'treasury'][int(3)] : school === 'shafii' ? ['radd', 'treasury'][int(2)] : 'radd' }, base = I18N[['fr', 'nl', 'en', 'ar'][i % 4]], kind = i % 4; let sp;
  if (kind === 0) sp = { type: 'unborn', rel: Sp.kins(sex)[int(Sp.kins(sex).length)] };
  if (kind === 1) { const can = Sp.losts(sex, h); if (!can.length) continue; sp = { type: 'lost', rel: can[int(can.length)] }; }
  if (kind === 2) { const d = []; let r = null; for (let j = 0; j < 1 + i % 5; j++) { const pool = r ? r.can.map(q => q.uid) : Object.keys(h), more = {}; if (!pool.length) break; for (const k of Mirath.ORDER) if (rnd() < .1) more[k] = 1 + int(2); d.push({ x: pool[int(pool.length)], add: more }); r = Sp.calc(cfg, Sp.clean({ type: 'chain', d }, sex, h)); } sp = { type: 'chain', d }; }
  if (kind === 3) sp = { type: 'bequest', br: Array.from({ length: 1 + int(3) }, () => ({ s: rnd() < .5 ? 'm' : 'f', b: int(3), g: int(3), par: int(2), sp: int(2), half: int(2) })) };
  sp = Sp.clean(sp, sex, h); const X = Sp.calc(cfg, sp); if (X.need) continue; n++;
  const calls = [], L = { ...base, sp: { ...base.sp, cap: new Proxy(base.sp.cap, { get: (o, k) => p => { calls.push([k, p]); return o[k](p); } }) } };
  const c = { cfg, sp, X, heirs: h, L: base, all: kind === 0 ? births({ cfg, sp, heirs: h }, PLAN[school] || WIDE) : kind === 1 ? [solve({ ...cfg, heirs: { ...h, [sp.rel]: (h[sp.rel] || 0) + 1 } }), solve(cfg)] : [] };
  // la part sûre : la plus petite ; chez les chaféites, zéro si elle baisse encore avec beaucoup d'enfants
  const sure = Object.fromEntries(Object.keys(h).map(k => [k, c.all.length ? min(spread(c, k)) : ZERO]));
  if (kind === 0 && school === 'shafii') { const [b, g] = KIN[sp.rel], far = [[40, 0], [0, 40], [20, 20]].map(([x, y]) => [1, 2].map(z => solve({ ...cfg, heirs: { ...h, [b]: (h[b] || 0) + z * x, [g]: (h[g] || 0) + z * y } }))); for (const k in sure) for (const [u, v] of far) sure[k] = each(v, k).cmp(each(u, k)) < 0 ? ZERO : min([sure[k], each(v, k)]); }
  if (kind === 0 && school === 'maliki') for (const k in sure) sure[k] = ZERO; c.each = k => sure[k];
  const r = SpStory.build(X, cfg, L), miss = (k, p, w) => (bad[k] = bad[k] || []).push(JSON.stringify([sex, h, sp, school, cfg.surplus, base.code]) + ' ' + w + ' ' + Story.strip(String(base.sp.cap[k] ? base.sp.cap[k](p) : '')));
  if (kind < 2) for (const q of r.people) if (!eq(q.each, sure[q.id])) miss('part sûre', {}, `${q.id} ${q.each} au lieu de ${sure[q.id]}`);
  // les phrases d'une personne viennent dans l'ordre des personnes ; p_low suit celle de la même personne
  const solo = calls.filter(([k]) => /^[pq]_/.test(k)), folk = kind < 2 ? r.people.filter(q => !q.max.zero) : kind === 2 ? r.people.filter(q => q.got.every(f => !f || f.zero)) : null; let at = -1;
  const lot = kind === 3 ? [...r.people.filter(q => !q.branch && X.due.length && !q.a.zero), ...r.people.filter(q => q.branch)] : folk;
  for (const [k, p] of solo) { if (k !== 'p_low') at++; const q = lot[at]; said++; seen[k] = 1; if (!q || !RULES[k] || !RULES[k](c, p, q)) miss(k, p, q ? q.uid : '?'); } if (at + 1 !== lot.length) miss('personne sans phrase', {}, `${at + 1} sur ${lot.length}`);
  for (const [k, p] of calls) if (!/^[pq]_/.test(k)) { said++; seen[k] = 1; if (!RULES[k] || !RULES[k](c, p)) miss(k, p, ''); }
}
const wrong = Object.values(bad).reduce((a, x) => a + x.length, 0), never = Object.keys(I18N.fr.sp.cap).filter(k => !seen[k]);
console.log(`vérité des cas particuliers : ${said} phrases contrôlées sur ${n} familles, ${wrong} fausse(s)${never.length ? ' ; jamais vues : ' + never : ''}`);
for (const k in bad) console.log(' -', k, bad[k].length, bad[k].slice(0, 3).join('\n      '));
process.exit(wrong || never.length ? 1 : 0);
