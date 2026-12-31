// Cas particuliers tirés au sort, avec le résultat de l'app, pour le second moteur (Python).
global.Mirath = require('../src/engine.js'); const Sp = require('../src/special.js'), N = Number(process.argv[2] || 20000);
let seed = Number(process.argv[3] || 3); const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const int = n => Math.floor(rnd() * n), SC = ['maliki', 'hanafi', 'shafii', 'hanbali'], SU = ['radd', 'raddAll', 'treasury'], out = [];
for (let i = 0; i < N; i++) {
  const sex = rnd() < .5 ? 'm' : 'f', heirs = {}, p = [.1, .2, .35][i % 3]; for (const k of Mirath.ORDER) if (k !== (sex === 'm' ? 'H' : 'W') && rnd() < p) heirs[k] = Mirath.MAX[k] === 1 ? 1 : 1 + int(3);
  if (!Object.keys(heirs).length) continue; const cfg = { sex, heirs, school: SC[int(4)], surplus: SU[int(3)] }, kind = i % 3; let sp;
  if (kind === 0) sp = { type: 'unborn', rel: Sp.kins(sex)[int(Sp.kins(sex).length)] };
  if (kind === 1) { const xs = Sp.SECOND.filter(k => heirs[k]); if (!xs.length) continue; const x = xs[int(xs.length)], add = {}; for (const k of Mirath.ORDER) if (rnd() < .15) add[k] = 1 + int(3); sp = { type: 'chain', x, add, link: {} }; sp = Sp.clean(sp, sex, heirs); for (const Y in sp.link) { const o = Sp.links(sex, heirs, x, Y); if (o.length > 1 && rnd() < .5) { const k = o[int(o.length)]; if (!Mirath.MAX[k] || Mirath.MAX[k] >= Object.values(sp.link[Y]).reduce((a, b) => a + b, 0)) sp.link[Y] = { [k]: Object.values(sp.link[Y]).reduce((a, b) => a + b, 0) }; } } sp = Sp.clean(sp, sex, heirs); }
  if (kind === 2) sp = Sp.clean({ type: 'bequest', br: Array.from({ length: 1 + int(3) }, () => ({ s: rnd() < .5 ? 'm' : 'f', b: int(3), g: int(4), par: int(2), sp: int(2), half: int(2) })) }, sex, heirs);
  const r = Sp.calc(cfg, sp); if (r.need) continue;
  out.push(JSON.stringify({ cfg, sp, left: String(r.left), people: r.people.map(q => ({ uid: q.uid, id: q.id, rel: q.rel || '', n: q.n, each: String(q.each) })) }));
}
process.stdout.write(out.join('\n') + '\n');
