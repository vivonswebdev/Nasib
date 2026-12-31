// Cas particuliers tirés au sort, avec le résultat de l'app, pour le second moteur (Python).
global.Mirath = require('../src/engine.js'); const Sp = require('../src/special.js'), N = Number(process.argv[2] || 20000);
let seed = Number(process.argv[3] || 3); const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const int = n => Math.floor(rnd() * n), SC = ['maliki', 'hanafi', 'shafii', 'hanbali'], out = [];
for (let i = 0; i < N; i++) {
  const sex = rnd() < .5 ? 'm' : 'f', heirs = {}, p = [.1, .2, .35][i % 3]; for (const k of Mirath.ORDER) if (k !== (sex === 'm' ? 'H' : 'W') && rnd() < p) heirs[k] = Mirath.MAX[k] === 1 ? 1 : 1 + int(3);
  if (!Object.keys(heirs).length) continue; const school = SC[int(4)], su = Mirath.SURPLUS[school], cfg = { sex, heirs, school, surplus: su[int(su.length)] }, kind = i % 4; let sp;
  if (kind === 0) sp = { type: 'unborn', rel: Sp.kins(sex)[int(Sp.kins(sex).length)] };
  if (kind === 3) { const can = Sp.losts(sex, heirs); if (!can.length) continue; sp = { type: 'lost', rel: can[int(can.length)] }; }
  if (kind === 1) {   // un à cinq décès : chaque mort est tiré parmi les vivants du moment, les liens et ses autres proches aussi
    let d = [], r = null; const deaths = 1 + int(5);
    for (let j = 0; j < deaths; j++) {
      const pool = r ? r.can.map(q => q.uid) : Object.keys(heirs), add = {}; if (!pool.length) break; for (const k of Mirath.ORDER) if (rnd() < .12) add[k] = 1 + int(3);
      d.push({ x: pool[int(pool.length)], link: {}, add }); r = Sp.calc(cfg, Sp.clean({ type: 'chain', d }, sex, heirs)); const st = r.stages[r.stages.length - 1];
      for (const u in st.opts) if (st.opts[u].length > 1 && rnd() < .5) { const n = Object.values(st.link[u]).reduce((a, b) => a + b, 0), l = {}; for (let z = 0; z < n; z++) { const o = st.opts[u][int(st.opts[u].length)]; l[o] = (l[o] || 0) + 1; } d[j].link[u] = l; }
      r = Sp.calc(cfg, Sp.clean({ type: 'chain', d }, sex, heirs)); d = JSON.parse(JSON.stringify(r.d));
    }
    if (!r) continue; sp = { type: 'chain', d: r.d };
  }
  if (kind === 2) sp = Sp.clean({ type: 'bequest', br: Array.from({ length: 1 + int(3) }, () => ({ s: rnd() < .5 ? 'm' : 'f', b: int(3), g: int(4), par: int(2), sp: int(2), half: int(2) })) }, sex, heirs);
  const r = Sp.calc(cfg, sp); if (r.need) continue;
  out.push(JSON.stringify({ cfg, sp, left: String(r.left), people: r.people.map(q => ({ uid: q.uid, id: q.id, rel: q.rel || '', n: q.n, each: String(q.each) })) }));
}
process.stdout.write(out.join('\n') + '\n');
