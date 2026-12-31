/* ============================================================
   CAS PARTICULIERS : quatre calculs bâtis sur le même moteur.
   unborn   un enfant va naître : ce qui est sûr dès maintenant, école par école
   lost     un héritier a disparu : chacun reçoit sa part la plus petite, le reste est gardé
   chain    des héritiers meurent avant le partage, l'un après l'autre (munâsakha) : les partages s'additionnent
   bequest  le legs obligatoire du Code marocain (articles 369 à 372)
   Une personne = uid : « S » (le fils), « S~FB » (sous-groupe), « S~n », « S~n2 » (nouvel héritier du 2e, du 3e défunt), « SS~1 » (1re branche)
   ============================================================ */
const Special = (() => {
  const { solve, Fr, ORDER, MAX, MALE } = Mirath;
  const ZERO = new Fr(0), ONE = new Fr(1), THIRD = new Fr(1, 3), sum = a => a.reduce((x, y) => x.add(y), ZERO), low = a => a.reduce((x, y) => y.cmp(x) < 0 ? y : x), high = a => a.reduce((x, y) => y.cmp(x) > 0 ? y : x);
  const eachOf = (r, k) => { const x = r.list.find(y => y.id === k); return x ? x.each : ZERO; };
  const count = h => Object.fromEntries(Object.entries(h).filter(([, n]) => n > 0));
  const times = (f, n) => f.mul(new Fr(n));

  // ---------- 1. l'enfant à naître, la personne disparue : on compare plusieurs partages possibles
  const KIN = { D: ['S', 'D'], G: ['SS', 'SD'], F: ['FB', 'FS'], P: ['PB', 'PS'], M: ['MB', 'MS'] };   // garçon, fille
  const BIRTHS = { none: [0, 0], boy: [1, 0], girl: [0, 1], boys: [2, 0], girls: [0, 2], both: [1, 1] };
  const kins = sex => sex === 'm' ? ['D', 'G', 'F', 'P', 'M'] : ['G', 'F', 'P', 'M'];
  // hanafites : un enfant ; hanbalites : deux ; chaféites : aucun nombre fixé ; malikites : on attend
  const PLAN = { hanafi: ['none', 'boy', 'girl'], maliki: ['none', 'boy', 'girl'], hanbali: Object.keys(BIRTHS), shafii: Object.keys(BIRTHS) };
  // chacun reçoit la plus petite de ses parts possibles ; ends = partages limites à ne pas dépasser non plus
  function share(cases, h, still, ends = []) {
    return ORDER.filter(k => h[k]).map(k => {
      const seen = cases.map(s => eachOf(s.r, k)), end = ends.map(([p, q]) => eachOf(q, k).cmp(eachOf(p, k)) < 0 ? ZERO : eachOf(q, k));
      const min = low([...seen, ...end]), each = still ? ZERO : min;
      return { uid: k, id: k, n: h[k], each, share: times(each, h[k]), min, max: high(seen), low: cases[seen.findIndex(f => f.cmp(low(seen)) === 0)] };
    });
  }
  const held = people => ONE.sub(sum(people.map(p => p.share)));
  function unborn(cfg, sp) {
    const [b, g] = KIN[sp.rel], h = count(cfg.heirs), born = (x, y) => solve({ ...cfg, heirs: { ...h, [b]: (h[b] || 0) + x, [g]: (h[g] || 0) + y } });
    const births = PLAN[cfg.school].map(k => { const [x, y] = BIRTHS[k], r = born(x, y); return { k, x, y, r, baby: times(eachOf(r, b), x).add(times(eachOf(r, g), y)) }; });
    // chaféites : une part qui baisse encore quand les enfants sont plus nombreux n'a pas de minimum sûr
    const many = cfg.school === 'shafii' ? [[1, 0], [0, 1], [.5, .5]].map(([x, y]) => [born(30 * x, 30 * y), born(60 * x, 60 * y)]) : [];
    const people = share(births, h, cfg.school === 'maliki', many);
    return { type: 'unborn', hold: true, rel: sp.rel, births, people, wait: cfg.school === 'maliki', left: held(people), kin: [b, g] };
  }
  // la personne disparue : les quatre écoles comptent de la même façon
  const LOST = ['S', 'D', 'H', 'W', 'F', 'M', 'FB', 'FS', 'PB', 'PS', 'MB', 'MS', 'SS', 'SD'];
  const losts = (sex, heirs) => LOST.filter(k => k !== (sex === 'm' ? 'H' : 'W') && (heirs[k] || 0) < (MAX[k] || 30));
  function lost(cfg, sp) {
    const h = count(cfg.heirs), k = sp.rel, alive = solve({ ...cfg, heirs: { ...h, [k]: (h[k] || 0) + 1 } }), dead = solve({ ...cfg, heirs: h });
    const births = [{ k: 'alive', x: 1, y: 0, r: alive, baby: eachOf(alive, k) }, { k: 'dead', x: 0, y: 0, r: dead, baby: ZERO }], people = share(births, h, false);
    return { type: 'lost', hold: true, rel: k, births, people, wait: false, left: held(people), kin: [k] };
  }

  // ---------- 2. des héritiers meurent avant le partage
  // Ce que Y est pour X, quand tous deux ont un lien connu avec un même défunt R (sexe de R, vivants h par rapport à R).
  // Réponses possibles, la plus courante d'abord. '-' : n'hérite pas de X. '?a', '?d', '?g' : lien que l'app ne calcule pas
  // (parent plus éloigné du côté du père, descendant plus éloigné, grand-mère plus éloignée).
  function links(sex, h, X, Y) {
    const m = sex === 'm', no = ['-'], ifm = (...a) => m ? a : no, far = (kind, ...near) => near.some(k => h[k]) ? no : [kind];
    const same = { F: 'F', M: 'M', GF: 'GF', GMp: 'GMp', GMm: 'GMm', FB: 'FB', FS: 'FS', PB: 'PB', PS: 'PS', MB: 'MB', MS: 'MS', FBS: 'FBS', PBS: 'PBS', FU: 'FU', PU: 'PU', FUS: 'FUS', PUS: 'PUS' };
    const old = ks => Object.fromEntries(ks.split(' ').map(k => [k, far('?a')])), one = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v : [v]]));
    const lower = (...near) => m ? far('?d', ...near) : no, T = {
      // l'époux ou l'épouse de R
      W: () => ({ S: ['S', '-'], D: ['D', '-'], SS: ['SS', '-'], SD: ['SD', '-'] }),
      // un enfant de R
      S: () => ({ S: ['FB', m ? 'PB' : 'MB'], D: ['FS', m ? 'PS' : 'MS'], W: ['M', '-'], H: ['F', '-'], F: ifm('GF'), M: m ? 'GMp' : 'GMm', GF: m && !h.F ? 'GF' : '-', GMp: m ? far('?g', 'M') : '-', GMm: h.M ? '-' : m ? '?g' : 'GMm',
        SS: [...(X === 'S' ? ['S'] : []), 'FBS', m ? 'PBS' : '-'], SD: X === 'S' ? ['D', '-'] : no, ...(m ? { FB: 'FU', PB: 'PU', FBS: 'FUS', PBS: 'PUS', ...old('FU PU FUS PUS') } : {}) }),
      // un enfant d'un fils de R
      SS: () => ({ W: ['GMp', '-'], H: ['GF', '-'], S: ['FU', 'F', m ? 'PU' : '-'], SS: ['FB', 'PB', 'FUS', m ? 'PUS' : '-'], SD: ['FS', 'PS', '-'], F: ifm('GF'), GF: m && !h.F ? 'GF' : '-', M: '?g', GMp: m ? far('?g', 'M') : '-', GMm: far('?g', 'M'), ...(m ? old('FB PB FBS PBS FU PU FUS PUS') : {}) }),
      F: () => ({ S: ifm('SS'), D: ifm('SD'), SS: lower('S'), SD: lower('S'), M: ['W', '-'], GF: 'F', GMp: 'M', FB: 'S', PB: 'S', FS: 'D', PS: 'D', FBS: 'SS', PBS: 'SS', FU: 'FB', PU: 'PB', FUS: 'FBS', PUS: 'PBS' }),
      M: () => ({ S: ifm('SS'), D: ifm('SD'), SS: lower('S'), SD: lower('S'), F: ['H', '-'], GMm: 'M', FB: 'S', MB: 'S', FS: 'D', MS: 'D', FBS: 'SS' }),
      FB: () => ({ ...same, S: ifm('FBS'), SS: m ? far('?a', 'S') : no, FBS: X === 'FB' ? ['S', 'FBS'] : 'FBS' }),
      PB: () => ({ ...same, M: '-', GMm: '-', MB: '-', MS: '-', S: ifm('PBS'), SS: m ? far('?a', 'S') : no, FB: 'PB', FS: 'PS', PB: ['FB', 'PB'], PS: ['FS', 'PS'], FBS: 'PBS', PBS: [...(X === 'PB' ? ['S'] : []), 'FBS', 'PBS'] }),
      MB: () => ({ M: 'M', GMm: 'GMm', FB: 'MB', FS: 'MS', MB: ['FB', 'MB'], MS: ['FS', 'MS'] }),
      GF: () => { const near = ['F', 'FU', 'PU', 'FB', 'PB', 'FUS', 'PUS']; return { F: 'S', GMp: ['W', '-'], FU: 'S', PU: 'S', FUS: 'SS', PUS: 'SS', FB: 'SS', PB: 'SS', FS: 'SD', PS: 'SD', FBS: far('?d', ...near), PBS: far('?d', ...near), S: lower(...near), D: lower(...near), SS: lower('S', ...near), SD: lower('S', ...near) }; },
      GMp: () => { const near = ['F', 'FU', 'FB', 'PB', 'FUS']; return { F: 'S', GF: ['H', '-'], FU: 'S', FUS: 'SS', FB: 'SS', PB: 'SS', FS: 'SD', PS: 'SD', FBS: far('?d', ...near), PBS: far('?d', ...near), S: lower(...near), D: lower(...near), SS: lower('S', ...near), SD: lower('S', ...near) }; },
      GMm: () => ({ M: 'D' }),
      // un neveu : fils d'un frère de R
      FBS: () => ({ F: 'GF', GF: h.F ? '-' : 'GF', M: 'GMp', GMp: far('?g', 'M'), GMm: far('?g', 'M'), S: ifm('FUS'), SS: m ? far('?a', 'S') : no, FB: ['FU', 'F'], PB: 'PU', FBS: ['FB', 'PB', 'FUS'], PBS: 'PUS', ...old('FU PU FUS PUS') }),
      PBS: () => ({ F: 'GF', GF: h.F ? '-' : 'GF', GMp: '?g', S: ifm('PUS'), SS: m ? far('?a', 'S') : no, FB: 'PU', PB: ['FU', 'F', 'PU'], FBS: 'PUS', PBS: ['FB', 'PB', 'FUS', 'PUS'], ...old('FU PU FUS PUS') }),
      // un oncle de R, frère de son père ; un cousin de R, fils de cet oncle
      FU: () => ({ GF: 'F', GMp: 'M', F: 'FB', FU: 'FB', PU: 'PB', FB: 'FBS', PB: 'FBS', FUS: ['S', 'FBS'], PUS: 'PBS', S: m ? far('?a', 'FB', 'PB') : no, SS: m ? far('?a', 'S', 'FB', 'PB') : no, FBS: far('?a', 'FB', 'PB'), PBS: far('?a', 'FB', 'PB') }),
      PU: () => ({ GF: 'F', F: 'PB', FU: 'PB', PU: ['FB', 'PB'], FB: 'PBS', PB: 'PBS', FUS: 'PBS', PUS: ['S', 'FBS', 'PBS'], S: m ? far('?a', 'FB', 'PB') : no, SS: m ? far('?a', 'S', 'FB', 'PB') : no, FBS: far('?a', 'FB', 'PB'), PBS: far('?a', 'FB', 'PB') }),
      FUS: () => ({ GF: 'GF', GMp: 'GMp', F: 'FU', FU: ['FU', 'F'], PU: 'PU', FB: 'FUS', PB: 'FUS', FUS: ['FB', 'PB', 'FUS'], PUS: 'PUS', S: m ? far('?a', 'FB', 'PB') : no, SS: m ? far('?a', 'S', 'FB', 'PB') : no, FBS: far('?a', 'FB', 'PB'), PBS: far('?a', 'FB', 'PB') }),
      PUS: () => ({ GF: 'GF', F: 'PU', FU: 'PU', PU: ['FU', 'F', 'PU'], FB: 'PUS', PB: 'PUS', FUS: 'PUS', PUS: ['FB', 'PB', 'FUS', 'PUS'], S: m ? far('?a', 'FB', 'PB') : no, SS: m ? far('?a', 'S', 'FB', 'PB') : no, FBS: far('?a', 'FB', 'PB'), PBS: far('?a', 'FB', 'PB') }),
    };
    const row = one(T[{ H: 'W', D: 'S', SD: 'SS', FS: 'FB', PS: 'PB', MS: 'MB' }[X] || X]()); return [...new Set(row[Y] || no)];
  }
  const known = rel => !!rel && rel !== '-' && rel[0] !== '?', CHILD = { S: 1, D: 1 }, LATER = 5;   // jusqu'à cinq décès après le premier
  // les liens possibles de Y avec X, d'après le dernier défunt qui les relie
  function ties(dead, pool, X, Y) {
    let plain = null;
    for (let r = dead.length - 1; r >= 0; r--) {
      const a = X.code[r], b = Y.code[r]; if (!known(a) || !known(b)) continue;
      const h = {}; for (const g of pool) if (known(g.code[r])) h[g.code[r]] = (h[g.code[r]] || 0) + g.n;
      let o = links(dead[r].sex, h, a, b);
      // deux enfants de R, mais un seul est aussi l'enfant de son conjoint mort : ils n'ont que R en commun
      if (CHILD[a] && CHILD[b] && dead.some((q, i) => ('WH'.includes(q.code[r] || '-') || 'WH'.includes(dead[r].code[i] || '-')) && !!CHILD[X.code[i]] !== !!CHILD[Y.code[i]])) o = o.filter(k => k !== 'FB' && k !== 'FS');
      if (o.length > 1 || o[0] !== '-') return o; plain = o;
    }
    return plain || ['-', '?a'];
  }
  // garde un choix valable, sinon prend le lien le plus courant ; une place unique (mère, père…) ne sert qu'une fois
  function fix(opts, n, old, heirs) {
    const free = k => known(k) ? room(k, heirs) : 99; old = old ? count(old) : {};
    if (Object.keys(old).every(k => opts.includes(k) && old[k] <= free(k)) && Object.values(old).reduce((a, b) => a + b, 0) === n) return Object.fromEntries(opts.filter(k => old[k]).map(k => [k, old[k]]));
    const out = {}; for (const k of [...opts, '-']) { const x = Math.min(n, free(k)); if (x > 0) { out[k] = (out[k] || 0) + x; n -= x; } } return out;
  }
  const total = g => sum(g.got.filter(Boolean)), put = (a, i, v) => { a = [...a]; a[i] = v; return a; };
  function chain(cfg, sp) {
    const A = solve(cfg), dead = [{ sex: cfg.sex, code: [] }], stages = [], d = [], odd = [];
    let pool = A.list.map(x => ({ uid: x.id, id: x.id, n: x.n, code: [x.id], got: [x.each], born: 0 })), left = A.residue;
    for (const ev of sp.d) {
      const i = stages.length + 1, who = pool.find(g => g.uid === ev.x); if (!who || i > LATER) break;
      const part = total(who), sex = MALE.has(who.id) ? 'm' : 'f', st = { i, who, part, sex, before: pool, opts: {}, link: {}, add: {}, B: null };
      pool = pool.map(g => g === who ? { ...g, n: g.n - 1 } : g).filter(g => g.n > 0);
      if (!part.zero) {
        const next = [], heirs = {}, more = (k, n) => { heirs[k] = (heirs[k] || 0) + n; };
        for (const g of pool) {
          const o = st.opts[g.uid] = ties(dead, pool, who, g), l = st.link[g.uid] = fix(o, g.n, (ev.link || {})[g.uid], heirs), rels = Object.keys(l);
          for (const rel of rels) { next.push({ ...g, uid: rels.length > 1 ? g.uid + '~' + rel.replace('-', 'o').replace('?', 'q') : g.uid, n: l[rel], code: put(g.code, i, rel), ...(rels.length > 1 ? { tag: [i, rel] } : {}) }); if (known(rel)) more(rel, l[rel]); }
        }
        // ses autres proches, dans la limite de la place qui reste ; ses parents déjà morts sont exclus
        st.can = extra(dead, who).filter(k => room(k, heirs) > 0);
        for (const k of st.can) { const n = Math.min(room(k, heirs), Math.max(0, Math.floor((ev.add || {})[k] || 0))); if (n) st.add[k] = n; }
        for (const k in st.add) { more(k, st.add[k]); next.push({ uid: k + '~n' + (i > 1 ? i : ''), id: k, n: st.add[k], code: put([], i, k), got: [], born: i }); }
        const B = st.B = solve({ ...cfg, sex, heirs }); pool = next.map(g => known(g.code[i]) ? { ...g, got: put(g.got, i, part.mul(eachOf(B, g.code[i]))) } : g);
        left = left.add(part.mul(B.hasHeirs ? B.residue : ONE));
        // un lien non calculé compte seulement si personne de plus proche ne l'efface
        const closed = B.residue.zero && !B.radd; for (const g of pool) { const c = g.code[i]; if (c === '?d' || (c === '?g' && !heirs.M && !heirs.GMp && !heirs.GMm) || (c === '?a' && !closed)) odd.push(g.uid); }
      }
      dead.push({ sex, code: who.code }); stages.push(st); d.push({ x: ev.x, link: st.link, add: st.add });
    }
    const people = pool.map(g => ({ ...g, each: total(g), share: times(total(g), g.n), fresh: g.born > 0 }));
    return { type: 'chain', A, stages, people, left, odd, d, can: people.map(g => ({ uid: g.uid, id: g.id, n: g.n, born: g.born, tag: g.tag, each: g.each })), need: !stages.length, full: stages.length >= LATER };
  }
  // place qui reste : une seule mère, quatre épouses au plus…
  const room = (k, heirs) => Math.max(0, (MAX[k] || 30) - (heirs[k] || 0));
  // proches que le défunt peut encore avoir : pas ceux que l'on sait morts
  function extra(dead, who) {
    const gone = new Set(dead.flatMap((q, r) => CHILD[who.code[r]] ? [q.sex === 'm' ? 'F' : 'M'] : []));
    return ORDER.filter(k => k !== (MALE.has(who.id) ? 'H' : 'W') && !gone.has(k));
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
  const UID = /^[A-Z][A-Za-z]{0,2}(~\w{1,3}){0,6}$/;
  function clean(sp, sex, heirs) {
    if (!sp || typeof sp !== 'object') return null; const int = (v, max) => Math.min(max, Math.max(0, Math.floor(+v || 0)));
    if (sp.type === 'unborn') return { type: 'unborn', rel: kins(sex).includes(sp.rel) ? sp.rel : kins(sex)[0] };
    if (sp.type === 'lost') { const can = losts(sex, heirs); return can.length ? { type: 'lost', rel: can.includes(sp.rel) ? sp.rel : can[0] } : null; }
    if (sp.type === 'chain') {
      // un seul décès, écrit à l'ancienne : { x, link, add }
      const list = Array.isArray(sp.d) ? sp.d : [{ x: sp.x, link: sp.link, add: sp.add }], obj = o => o && typeof o === 'object' ? Object.entries(o).slice(0, 40) : [];
      return { type: 'chain', d: list.filter(e => e && typeof e === 'object').slice(0, LATER).map(e => ({ x: UID.test(e.x) ? e.x : '', link: Object.fromEntries(obj(e.link).filter(([k]) => UID.test(k)).map(([k, o]) => [k, Object.fromEntries(obj(o).filter(([r]) => /^(-|\?[adg]|[A-Z][A-Za-z]{0,2})$/.test(r)).map(([r, n]) => [r, int(n, 30)]))])), add: Object.fromEntries(obj(e.add).filter(([k]) => ORDER.includes(k)).map(([k, n]) => [k, int(n, MAX[k] || 30)])) })) };
    }
    if (sp.type === 'bequest') return { type: 'bequest', br: (Array.isArray(sp.br) ? sp.br : []).filter(b => b && typeof b === 'object').slice(0, 6).map(b => ({ s: b.s === 'f' ? 'f' : 'm', b: int(b.b, 15), g: int(b.g, 15), par: b.par ? 1 : 0, sp: b.sp ? 1 : 0, half: b.half ? 1 : 0 })) };
    return null;
  }
  const calc = (cfg, sp) => ({ unborn, lost, chain, bequest })[sp.type](cfg, sp);
  return { calc, clean, links, known, room, kins, losts, KIN, BIRTHS, LAW, LATER, sum };
})();
if (typeof module !== 'undefined') module.exports = Special;
