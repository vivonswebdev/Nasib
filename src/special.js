/* ============================================================
   CAS PARTICULIERS : trois calculs bâtis sur le même moteur.
   unborn   un enfant va naître : ce qui est sûr dès maintenant, école par école
   chain    un héritier meurt avant le partage (munâsakha) : deux partages additionnés
   bequest  le legs obligatoire du Code marocain (articles 369 à 372)
   Une personne = uid : « S » (le fils), « S~FB » (sous-groupe), « S~n » (nouvel héritier), « SS~1 » (1re branche)
   ============================================================ */
const Special = (() => {
  const { solve, Fr, ORDER, MAX, MALE } = Mirath;
  const ZERO = new Fr(0), ONE = new Fr(1), THIRD = new Fr(1, 3), sum = a => a.reduce((x, y) => x.add(y), ZERO), low = a => a.reduce((x, y) => y.cmp(x) < 0 ? y : x), high = a => a.reduce((x, y) => y.cmp(x) > 0 ? y : x);
  const eachOf = (r, k) => { const x = r.list.find(y => y.id === k); return x ? x.each : ZERO; };
  const count = h => Object.fromEntries(Object.entries(h).filter(([, n]) => n > 0));
  const times = (f, n) => f.mul(new Fr(n));

  // ---------- 1. l'enfant à naître
  const KIN = { D: ['S', 'D'], G: ['SS', 'SD'], F: ['FB', 'FS'], P: ['PB', 'PS'], M: ['MB', 'MS'] };   // garçon, fille
  const BIRTHS = { none: [0, 0], boy: [1, 0], girl: [0, 1], boys: [2, 0], girls: [0, 2], both: [1, 1] };
  const kins = sex => sex === 'm' ? ['D', 'G', 'F', 'P', 'M'] : ['G', 'F', 'P', 'M'];
  // hanafites : un enfant ; hanbalites : deux ; chaféites : aucun nombre fixé ; malikites : on attend
  const PLAN = { hanafi: ['none', 'boy', 'girl'], maliki: ['none', 'boy', 'girl'], hanbali: Object.keys(BIRTHS), shafii: Object.keys(BIRTHS) };
  function unborn(cfg, sp) {
    const [b, g] = KIN[sp.rel], h = count(cfg.heirs), born = (x, y) => solve({ ...cfg, heirs: { ...h, [b]: (h[b] || 0) + x, [g]: (h[g] || 0) + y } });
    const births = PLAN[cfg.school].map(k => { const [x, y] = BIRTHS[k], r = born(x, y); return { k, x, y, r, baby: times(eachOf(r, b), x).add(times(eachOf(r, g), y)) }; });
    // chaféites : une part qui baisse encore quand les enfants sont plus nombreux n'a pas de minimum sûr
    const many = cfg.school === 'shafii' ? [[1, 0], [0, 1], [.5, .5]].map(([x, y]) => [born(30 * x, 30 * y), born(60 * x, 60 * y)]) : [];
    const people = ORDER.filter(k => h[k]).map(k => {
      const seen = births.map(s => eachOf(s.r, k)), end = many.map(([p, q]) => eachOf(q, k).cmp(eachOf(p, k)) < 0 ? ZERO : eachOf(q, k));
      const min = low([...seen, ...end]), each = cfg.school === 'maliki' ? ZERO : min;
      return { uid: k, id: k, n: h[k], each, share: times(each, h[k]), min, max: high(seen), low: births[seen.findIndex(f => f.cmp(low(seen)) === 0)] };
    });
    return { type: 'unborn', rel: sp.rel, births, people, wait: cfg.school === 'maliki', left: ONE.sub(sum(people.map(p => p.share))), kin: [b, g] };
  }

  // ---------- 2. un héritier meurt avant le partage
  const SECOND = ['W', 'H', 'S', 'D', 'F', 'M', 'FB', 'FS', 'PB', 'PS', 'MB', 'MS'];   // ceux dont l'app sait lire la famille
  // liens possibles de Y avec X, le plus courant d'abord. '-' : n'hérite pas de X. '?' : lien que l'app ne calcule pas
  function links(sex, h, X, Y) {
    const m = sex === 'm', no = ['-'], near = (k, a, b) => h[k] ? no : [m ? a : b || '-'];
    if (X === 'W' || X === 'H') return 'S D SS SD'.split(' ').includes(Y) ? [Y, '-'] : no;
    if (X === 'S' || X === 'D') return ({
      S: ['FB', m ? 'PB' : 'MB'], D: ['FS', m ? 'PS' : 'MS'], W: ['M', '-'], H: ['F', '-'], F: [m ? 'GF' : '-'], M: [m ? 'GMp' : 'GMm'], GF: near('F', 'GF'), GMp: near('M', '?'), GMm: near('M', '?', 'GMm'),
      SS: [...(X === 'S' ? ['S'] : []), 'FBS', m ? 'PBS' : '-'], SD: X === 'S' ? ['D', '-'] : no,
      ...(m ? { FB: ['FU'], PB: ['PU'], FBS: ['FUS'], PBS: ['PUS'], FU: ['?'], PU: ['?'], FUS: ['?'], PUS: ['?'] } : {}),
    })[Y] || no;
    if (X === 'F' || X === 'M') {
      if (Y === 'S') return [m ? 'SS' : '-']; if (Y === 'D') return [m ? 'SD' : '-']; if (Y === 'SS' || Y === 'SD') return near('S', '?');
      return (X === 'F' ? { M: ['W', '-'], GF: ['F'], GMp: ['M'], FB: ['S'], PB: ['S'], FS: ['D'], PS: ['D'], FBS: ['SS'], PBS: ['SS'], FU: ['FB'], PU: ['PB'], FUS: ['FBS'], PUS: ['PBS'] }
        : { F: ['H', '-'], GMm: ['M'], FB: ['S'], MB: ['S'], FS: ['D'], MS: ['D'], FBS: ['SS'] })[Y] || no;
    }
    if ('S D SS SD W H'.split(' ').includes(Y)) return no;
    if (X === 'FB' || X === 'FS') return Y === 'FBS' && X === 'FB' ? ['S', 'FBS'] : [Y];
    if (X === 'PB' || X === 'PS') return ({ M: no, GMm: no, MB: no, MS: no, FB: ['PB'], FS: ['PS'], PB: ['FB', 'PB'], PS: ['FS', 'PS'], FBS: ['PBS'], PBS: [...(X === 'PB' ? ['S'] : []), 'FBS', 'PBS'] })[Y] || [Y];
    return ({ M: ['M'], GMm: ['GMm'], FB: ['MB'], FS: ['MS'], MB: ['FB', 'MB'], MS: ['FS', 'MS'] })[Y] || no;
  }
  const others = (h, x) => { const o = count(h); if (o[x] > 1) o[x]--; else delete o[x]; return o; };   // les survivants
  // liens par défaut, et réparation d'un choix qui ne correspond plus à la famille
  function fixLinks(sex, h, x, link = {}) {
    const out = {}, alive = others(h, x);
    for (const Y in alive) {
      const opts = links(sex, count(h), x, Y), n = alive[Y], old = link[Y] || {};
      const fits = Object.keys(old).every(k => opts.includes(k)) && Object.values(old).reduce((a, b) => a + b, 0) === n && Object.keys(old).every(k => old[k] <= (MAX[k] || 99));
      if (fits) { out[Y] = count(old); continue; }
      const first = Math.min(n, MAX[opts[0]] || 99); out[Y] = count({ [opts[0]]: first, ...(n > first ? { [opts[1] || '-']: n - first } : {}) });
    }
    return out;
  }
  function chain(cfg, sp) {
    const A = solve(cfg), x = A.list.find(y => y.id === sp.x), can = SECOND.filter(k => A.list.some(y => y.id === k && y.state === 'gets'));
    if (!x || !can.includes(sp.x)) return { type: 'chain', A, can, need: true };
    const link = fixLinks(cfg.sex, cfg.heirs, sp.x, sp.link), heirs = { ...count(sp.add || {}) }, map = [];
    for (const id of ORDER) for (const rel in link[id] || {}) { map.push({ id, rel, n: link[id][rel], uid: Object.keys(link[id]).length > 1 ? id + '~' + rel.replace('-', 'o').replace('?', 'o') : id }); if (!'-?'.includes(rel)) heirs[rel] = (heirs[rel] || 0) + link[id][rel]; }
    for (const k in heirs) heirs[k] = Math.min(heirs[k], MAX[k] || 99);
    const B = solve({ ...cfg, sex: MALE.has(sp.x) ? 'm' : 'f', heirs }), part = x.each, second = k => part.mul(eachOf(B, k));
    const people = [...map.map(q => ({ ...q, a: eachOf(A, q.id), b: '-?'.includes(q.rel) ? ZERO : second(q.rel) })), ...ORDER.filter(k => (sp.add || {})[k] > 0).map(k => ({ uid: k + '~n', id: k, rel: k, n: sp.add[k], a: ZERO, b: second(k), fresh: true }))]
      .map(p => ({ ...p, each: p.a.add(p.b), share: times(p.a.add(p.b), p.n) }));
    // un lien non calculé compte seulement si personne de plus proche ne l'efface
    const grand = B.input.heirs.M > 0, closed = B.residue.zero && !B.radd, odd = map.filter(q => q.rel === '?' && !(q.id[0] === 'G' ? grand : 'SS SD'.includes(q.id) ? false : closed)).map(q => q.id);
    const left = A.residue.add(part.mul(B.hasHeirs ? B.residue : ONE));
    return { type: 'chain', A, B, x: sp.x, n: x.n, part, link, people, left, odd, can };
  }
  // place qui reste : une seule mère, quatre épouses au plus…
  const room = (k, link) => Math.max(0, (MAX[k] || 30) - Object.values(link).reduce((a, o) => a + (o[k] || 0), 0));
  // proches que X peut encore avoir hors de la première famille
  function extra(sex, x, B) {
    const gone = x === 'S' || x === 'D' ? (sex === 'm' ? 'F' : 'M') : null;   // le premier défunt lui-même
    return ORDER.filter(k => k !== (MALE.has(x) ? 'H' : 'W') && k !== gone);
  }

  // ---------- 3. le legs obligatoire marocain : école malikite, reste rendu à tous (article 349)
  const LAW = { school: 'maliki', surplus: 'raddAll' };
  function bequest(cfg, sp) {
    const h = count(cfg.heirs), m = cfg.sex === 'm', br = sp.br.map((b, i) => ({ ...b, i })).filter(b => b.b + b.g > 0), law = (sex, heirs) => solve({ ...LAW, sex, heirs: count(heirs) });
    delete h.SS; delete h.SD; if (!Object.keys(h).length) return { type: 'bequest', need: true };
    // les enfants d'un fils héritent-ils déjà ? (article 371)
    const sons = br.filter(b => b.s === 'm'), gk = { SS: sons.reduce((a, b) => a + b.b, 0), SD: sons.reduce((a, b) => a + b.g, 0) };
    const heirs = !h.S && sons.length && law(cfg.sex, { ...h, ...gk }).list.some(x => (x.id === 'SS' || x.id === 'SD') && x.state === 'gets');
    const real = heirs ? { ...h, ...gk } : h, due = br.filter(b => !(heirs && b.s === 'm')), A = law(cfg.sex, real);
    if (!due.length) return { type: 'bequest', A, due: [], heirs, total: ZERO, people: A.list.map(x => ({ uid: x.id, id: x.id, n: x.n, each: x.each, share: x.share, a: x.each })), left: A.residue, br };
    // 1) comme s'ils étaient en vie
    const V = law(cfg.sex, { ...real, S: (h.S || 0) + due.filter(b => b.s === 'm').length, D: (h.D || 0) + due.filter(b => b.s === 'f').length });
    for (const b of due) {
      b.share = eachOf(V, b.s === 'm' ? 'S' : 'D');
      // 2) sa part passe à ses héritiers ; ses enfants gardent la leur
      const sib = m || !b.half ? { FB: h.S, FS: h.D } : { MB: h.S, MS: h.D };
      b.B = law(b.s, { S: b.b, D: b.g, [b.s === 'm' ? 'W' : 'H']: b.sp, [m ? 'M' : 'F']: b.par, ...sib, ...(m ? { GF: h.F || h.GF, GMp: h.M, FU: h.FB, PU: h.PB, FUS: h.FBS, PUS: h.PBS } : { GMm: h.M }) });
      b.kids = [['SS', 'S', b.b], ['SD', 'D', b.g]].filter(k => k[2]).map(([id, k, n]) => ({ id, n, raw: b.share.mul(eachOf(b.B, k)) }));
      b.take = sum(b.kids.map(k => times(k.raw, k.n)));
    }
    // 3) jamais plus d'un tiers, tous ensemble
    const raw = sum(due.map(b => b.take)), capped = raw.cmp(THIRD) > 0, k = capped ? THIRD.div(raw) : ONE, total = raw.mul(k), rest = ONE.sub(total);
    const people = [...A.list.map(x => ({ uid: x.id, id: x.id, n: x.n, a: x.each, each: x.each.mul(rest), share: x.share.mul(rest) })), ...due.flatMap(b => b.kids.map(c => ({ uid: c.id + '~' + (b.i + 1), id: c.id, n: c.n, branch: b, each: c.raw.mul(k), share: times(c.raw.mul(k), c.n) })))];
    return { type: 'bequest', A, V, due, heirs, br, raw, capped, total, rest, people, left: A.residue.mul(rest) };
  }

  // ---------- choix enregistré ou reçu par un lien : on ne garde que ce qui est possible
  function clean(sp, sex, heirs) {
    if (!sp || typeof sp !== 'object') return null; const int = (v, max) => Math.min(max, Math.max(0, Math.floor(+v || 0)));
    if (sp.type === 'unborn') return { type: 'unborn', rel: kins(sex).includes(sp.rel) ? sp.rel : kins(sex)[0] };
    if (sp.type === 'chain') {
      const x = SECOND.includes(sp.x) && heirs[sp.x] ? sp.x : '', link = x ? fixLinks(sex, heirs, x, sp.link && typeof sp.link === 'object' ? sp.link : {}) : {}, add = {};
      for (const k of x ? extra(sex, x) : []) { const n = int((sp.add || {})[k], room(k, link)); if (n) add[k] = n; }
      return { type: 'chain', x, link, add };
    }
    if (sp.type === 'bequest') return { type: 'bequest', br: (Array.isArray(sp.br) ? sp.br : []).filter(b => b && typeof b === 'object').slice(0, 6).map(b => ({ s: b.s === 'f' ? 'f' : 'm', b: int(b.b, 15), g: int(b.g, 15), par: b.par ? 1 : 0, sp: b.sp ? 1 : 0, half: b.half ? 1 : 0 })) };
    return null;
  }
  const calc = (cfg, sp) => ({ unborn, chain, bequest })[sp.type](cfg, sp);
  return { calc, clean, links, fixLinks, extra, others, room, kins, KIN, BIRTHS, SECOND, LAW, sum };
})();
if (typeof module !== 'undefined') module.exports = Special;
