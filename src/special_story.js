/* ============================================================
   CAS PARTICULIERS, LE RÉCIT : étapes animées et explication de chaque personne.
   build(X, cfg, L, largeur) -> { steps, tell, people }
   steps : les scènes du lecteur ; tell : les phrases de la fiche ; people : nom, lien, texte, sources
   ============================================================ */
const SpStory = (() => {
  const { Fr } = Mirath, U = 24, u = f => f.num() * U, F = f => Story.frHtml(String(f)), uniq = a => [...new Set(a)];
  const name = (L, k, n) => Story.cap1(Story.heirName(L, k, n)).replace(/,$/, '');
  const label = (L, k) => L.heirs[k][0] + (L.heirs[k][1] ? (L.code === 'ar' ? ' ' : ', ') + L.heirs[k][1] : '');
  const QUIET = new Set(['intro', 'before', 'beforeAmt', 'final', 'finalResidue']), proofs = s => s.filter(x => !QUIET.has(x.key)).flatMap(x => x.src);

  function build(X, cfg, L, width = 360) {
    const P = L.sp, C = P.cap, pct = f => Story.share(L, f), steps = [], tell = [], colon = L.code === 'fr' ? '\u00A0: ' : ': ', max = Math.max(3, Math.min(7, Math.floor((width - 12) / 88)));
    const rowsFor = c => typeof Stage === 'undefined' ? [['@']] : Stage.rowsFor(c, width);
    const add = (rows, ids) => { rows = rows.map(r => [...r]); const last = rows[rows.length - 1]; if (!last.includes('@') && last.length + ids.length <= max) last.push(...ids); else for (let i = 0; i < ids.length; i += max) rows.push(ids.slice(i, i + max)); return rows; };
    // un sous-groupe de plus à côté de la rosace ne tient pas sur un téléphone : il passe à la rangée suivante
    const split = r => { const n = Math.ceil(r.length / max), k = Math.ceil(r.length / n); return Array.from({ length: n }, (_, i) => r.slice(i * k, i * k + k)); };
    const roomy = rows => rows.flatMap(r => { const i = r.indexOf('@'); if (i < 0) return r.length > max ? split(r) : [r]; if (i < 2 && r.length - i < 3) return [r]; const a = r.slice(0, i), z = r.slice(i + 1); return [[...a.slice(-1), '@', ...z.slice(0, 1)], [...a.slice(0, -1), ...z.slice(1)]]; });
    const say = (key, text, src, scene, snap, told = true) => {
      text = Story.tidy(text, L); const blocked = snap.blocked || [];
      const shown = snap.tap ? text + ' ' + Story.tidy(P.tap, L) : text;
      steps.push({ key, ids: snap.ids || [], text: shown, say: Story.strip(shown), src, notes: {}, ...scene, snap: { claims: [], cut: false, total: 0, focus: [], from: null, pills: {}, mid: null, final: false, options: null, ...snap, blocked } });
      if (told) tell.push({ key, text, src });
    };
    const claims = ps => ps.filter(p => !p.each.zero).map(p => ({ id: p.uid || p.id, u: u(p.share) }));
    const pills = ps => Object.fromEntries(ps.filter(p => !p.each.zero).map(p => [p.uid || p.id, Story.times(L, p.n, p.each)]));
    const counts = ps => Object.fromEntries(ps.map(p => [p.uid || p.id, p.n]));
    const off = ps => ps.filter(p => p.state === 'blocked').map(p => p.id);

    // une personne, dans la phrase : « le fils », ou « un fils » s'il y en a d'autres
    const single = (k, more) => { const nm = Story.heirName(L, k, 1).replace(/,$/, ''); return more ? L.one(nm) : nm; };
    const comma = L.code === 'ar' ? '، ' : ', ', lower = z => L.code === 'ar' ? z : z.charAt(0).toLocaleLowerCase(L.locale) + z.slice(1);

    // ---------- l'enfant à naître, la personne disparue : on compare les partages possibles
    if (X.hold) {
      const wait = X.type === 'unborn', k0 = X.kin[0], fem = !Mirath.MALE.has(k0), base = Object.fromEntries(X.people.map(p => [p.id, p.n])), out = wait ? '#baby' : k0 + '~x';
      const src = wait ? ['h_born', 'b_haml'] : ['b_lost'], rows = add(rowsFor(base), [out]), word = { fem, one: single(k0, base[k0] > 0) }; word.One = Story.cap1(word.one);
      const scene = (n, k) => ({ rows, counts: { ...base, [out]: n }, notes: { [out]: wait ? (k ? P.births[k] : '') : k ? P.births[k] : P.gone[fem ? 1 : 0] } });
      say(wait ? 'unb_start' : 'lo_start', wait ? C.unb_start() : C.lo_start(word), src, scene(1), { focus: [out] });
      for (const s of X.births) {
        const l = s.r.list.map(x => base[x.id] ? { ...x, n: base[x.id], share: x.each.mul(new Fr(base[x.id])) } : null).filter(Boolean), got = !s.baby.zero, off0 = s.k === 'none' || s.k === 'dead', key = (wait ? 'unb_' : 'lo_') + s.k;
        say(key, C[key]({ ...word, fr: got ? F(s.baby) : '' }), src, scene(Math.max(1, s.x + s.y), s.k), { claims: [...claims(l), ...(got ? [{ id: out, u: u(s.baby) }] : [])], pills: { ...pills(l), ...(got ? { [out]: pct(s.baby) } : {}) }, blocked: [...off(l), ...(off0 ? [out] : [])], focus: off0 ? [] : [out] });
      }
      // combien d'enfants l'école prévoit : les phrases le disent (0 : aucun nombre fixé)
      const plan = wait ? { hanafi: 1, maliki: 1, hanbali: 2, shafii: 0 }[cfg.school] : 0, same = X.left.zero, end = wait ? (same ? 'unb_same' : 'unb_' + cfg.school) : same ? 'lo_same' : 'lo_end';
      say(end, C[end]({ ...word, fr: F(X.left), plan }), src, scene(1), { claims: claims(X.people), pills: pills(X.people), mid: same ? null : [pct(X.left), P.held], final: true });
      const told = new Map(X.births.map(s => [s, Story.build(s.r, L)])), q = wait ? 'p_' : 'q_';
      for (const p of X.people) {
        const w = Story.why(told.get(p.low), p.id), k = p.max.zero ? null : p.min.cmp(p.max) === 0 ? (X.wait ? 'wait' : 'sure') : p.each.zero ? 'zero' : 'range';
        p.text = [...(k ? [C[q + k]({ n: p.n, min: p.min.zero ? '0' : pct(p.min), max: pct(p.max), plan })] : []), ...((k === 'zero' || k === 'range') && !p.min.zero && w.text.length ? [C.p_low()] : []), ...(p.max.zero || !p.min.zero ? w.text : [])]; p.more = []; p.src = uniq([wait ? 'b_haml' : 'b_lost', ...w.src]); p.keys = w.keys; p.sub = '';
      }
    }

    // ---------- des héritiers morts avant le partage, l'un après l'autre
    if (X.type === 'chain') {
      const src = ['b_chain'], sA = Story.build(X.A, L), end = sA[sA.length - 1].snap, first = { rows: rowsFor(X.A.input.heirs), counts: X.A.input.heirs };
      // ce qui distingue une personne : sa famille, ou son lien avec le défunt qui a séparé son groupe
      const fam = g => g.born ? P.fam(g.born) : '', tie = g => { const r = g.tag && g.tag[1]; return !r ? '' : r === '-' ? P.no : r[0] === '?' ? P.odd : label(L, r); };
      const sub = g => [fam(g), g.tag ? P.rel(g.tag[0]) + colon + lower(tie(g)) : ''].filter(Boolean).join(comma), note = g => fam(g) || tie(g);
      // la famille entière à un moment donné : chaque groupe à sa place, les nouveaux à la suite
      const crowd = pool => {
        const old = {}; for (const g of pool) if (!g.born) (old[g.id] = old[g.id] || []).push(g.uid);
        const rows = add(roomy(rowsFor(Object.fromEntries(Object.keys(old).map(k => [k, 1]))).map(r => r.flatMap(k => old[k] || [k]))), pool.filter(g => g.born).map(g => g.uid)).filter(r => r.length);
        return { rows, counts: counts(pool), notes: Object.fromEntries(pool.map(g => [g.uid, note(g)]).filter(z => z[1])) };
      };
      const sums = pool => pool.map(g => { const each = Special.sum(g.got.filter(Boolean)); return { ...g, each, share: each.mul(new Fr(g.n)) }; }), full = pool => { const ps = sums(pool); return { claims: claims(ps), pills: pills(ps), blocked: ps.filter(p => p.each.zero).map(p => p.uid) }; };
      sA.filter(s => !QUIET.has(s.key)).forEach(s => tell.push({ key: s.key, text: s.text, src: s.src }));
      const told = [sA];
      X.stages.forEach((st, k) => {
        const g = st.who, i = st.i, nm = single(g.id, g.n > 1), who = g.born ? `${nm} (${fam(g)})` : nm, none = st.part.zero;
        const w = { n: g.n, fem: !Mirath.MALE.has(g.id), nom: L.heirs[g.id][0].toLocaleLowerCase(L.locale), who: g.n > 1 ? name(L, g.id, 3).replace(/ \(3\)$/, '') : nm, one: who, One: Story.cap1(who), Who: Story.cap1(nm), To: Story.cap1(Story.heirTo(L, g.id, 1)).replace(/,$/, ''), fr: none ? '' : F(st.part) };
        const view = k ? crowd(st.before) : first, now = k ? full(st.before) : { claims: end.claims, cut: end.cut, total: end.total, pills: end.pills, blocked: end.blocked };
        if (!k) say('ch_first', C.ch_first(w), none ? src : uniq(sA.flatMap(s => s.ids.includes(g.id) ? s.src : [])), first, { ...now, final: true, ids: [g.id] });
        else if (!X.stages[k - 1].part.zero) say('ch_sum', C.ch_sum(), src, view, now, false);
        const key = none ? 'ch_none' : k ? 'ch_next' : 'ch_die'; say(key, C[key](w), src, view, { ...now, focus: [g.uid], ids: [g.uid] });
        const B = st.B, sB = B && B.hasHeirs ? Story.build(B, L) : []; told[i] = sB; if (none) return;
        if (B.hasHeirs) {
          const next = { rows: rowsFor(B.input.heirs), counts: B.input.heirs }; say('ch_new', C.ch_new(), src, next, {});
          for (const s of sB) if (!QUIET.has(s.key)) { steps.push({ ...s, ...next, notes: {} }); tell.push({ key: s.key, text: s.text, src: s.src }); }
        } else say('ch_alone', C.ch_alone(), ['b_far'], view, { ...now, focus: [g.uid] });
      });
      say('ch_end', C.ch_end(), src, crowd(X.people), { ...full(X.people), final: true, tap: true });
      for (const p of X.people) {
        const w = told.map((s, i) => p.code[i] && Special.known(p.code[i]) && s ? Story.why(s, p.code[i]) : { text: [], src: [], keys: [] }), parts = p.got.map((f, i) => f && !f.zero ? P.turn(i) + colon + F(f) + '.' : '').filter(Boolean);
        p.sub = sub(p); p.text = [parts.length ? parts.join(' ') : C.p_nil()];
        p.more = w.flatMap((x, i) => x.text.map(z => [P.turn(i), z])); p.src = uniq(['b_chain', ...w.flatMap(x => x.src)]); p.keys = uniq(w.flatMap(x => x.keys));
        // ce qu'elle est pour chaque défunt suivant
        for (let i = 1; i < p.code.length; i++) if (Special.known(p.code[i]) && !(p.born === i)) p.text.push(P.rel(i) + colon + lower(label(L, p.code[i])) + '.');
      }
    }

    // ---------- le legs obligatoire
    if (X.type === 'bequest') {
      const src = ['b_wajiba', 'q180'], sA = Story.build(X.A, L), real = X.A.input.heirs, dec = L.dec[cfg.sex][0], plain = { rows: rowsFor(real), counts: real };
      const wA = p => { const w = Story.why(sA, p.id); p.keys = w.keys; p.src = w.src; p.more = []; p.text = w.text; };
      if (!X.due.length) {
        if (X.heirs) say('bq_heirs', C.bq_heirs(), src, plain, {}); else say('bq_start', P.kidsNo, src, plain, {}, false);
        for (const s of sA) if (!QUIET.has(s.key) || s.snap.final) { steps.push({ ...s, ...plain, notes: {} }); if (!s.snap.final) tell.push({ key: s.key, text: s.text, src: s.src }); }
        X.people.forEach(p => { wA(p); p.sub = ''; });
      } else {
        const fem = X.due[0].s === 'f', lone = X.due.length === 1, late = X.due.map((b, i) => [b.s === 'm' ? 'S~d' + i : 'D~d' + i, b]), notes = Object.fromEntries(late.map(([id, b]) => [id, P.late[b.s === 'm' ? 0 : 1]]));
        const withLate = { rows: add(rowsFor(real), late.map(z => z[0])), counts: real, notes }, ids = late.map(z => z[0]);
        say('bq_start', C.bq_start({ n: X.due.length, fem, dec }), src, withLate, { focus: ids });
        if (X.heirs) say('bq_heirs', C.bq_heirs(), src, plain, {});
        const V = X.V.list.map(x => ({ ...x, n: real[x.id] || 0 })).filter(x => x.n).map(x => ({ ...x, share: x.each.mul(new Fr(x.n)) }));
        say('bq_alive', C.bq_alive({ n: X.due.length, fem, fr: F(X.due[0].share) }), src, withLate, { claims: [...claims(V), ...late.filter(([, b]) => !b.share.zero).map(([id, b]) => ({ id, u: u(b.share) }))], pills: { ...pills(V), ...Object.fromEntries(late.map(([id, b]) => [id, pct(b.share)])) }, blocked: off(V), focus: ids });
        for (const [, b] of late) {
          const B = b.B, sB = Story.build(B, L), z = sB[sB.length - 1].snap;
          say('bq_branch', C.bq_branch({ fem: b.s === 'f', fr: F(b.share), take: F(b.take), all: b.take.cmp(b.share) === 0 }), uniq([...src, ...proofs(sB)]), { rows: rowsFor(B.input.heirs), counts: B.input.heirs }, { claims: z.claims, cut: z.cut, total: z.total, pills: z.pills, blocked: z.blocked, focus: ['S', 'D'].filter(k => B.input.heirs[k]), mid: [F(b.share), L.ui.fiche.share] });
        }
        const kids = X.people.filter(p => p.branch), heirs = X.people.filter(p => !p.branch), by = Object.fromEntries(kids.map(p => [p.uid, P.by[p.branch.s === 'm' ? 0 : 1]])), all = { rows: add(rowsFor(real), kids.map(p => p.uid)), counts: { ...real, ...counts(kids) }, notes: by };
        if (X.capped) say('bq_cap', C.bq_cap({ fr: F(X.raw) }), ['b_wajiba', 'h_third'], all, { claims: claims(kids), pills: pills(kids), focus: kids.map(p => p.uid), mid: [F(new Fr(1, 3)), L.ui.fiche.share] });
        say('bq_out', C.bq_out({ fr: F(X.total), rest: F(X.rest) }), src, all, { claims: claims(kids), pills: pills(kids), focus: kids.map(p => p.uid) });
        sA.filter(s => !QUIET.has(s.key)).forEach(s => tell.push({ key: s.key, text: s.text, src: s.src }));
        const blocked = X.A.list.filter(x => x.state === 'blocked').map(x => x.id);
        say('bq_end', C.bq_end(), uniq(proofs(sA)), all, { claims: [...claims(kids), ...claims(heirs)], pills: { ...pills(kids), ...pills(heirs) }, blocked, final: true, tap: true });
        for (const p of heirs) { wA(p); if (!p.a.zero) p.text = [C.p_rest({ a: F(p.a) }), ...p.text]; p.src = uniq([...p.src, 'b_wajiba']); }
        for (const p of heirs) p.sub = '';
        for (const p of kids) { const w = Story.why(Story.build(p.branch.B, L), p.id === 'SS' ? 'S' : 'D'); p.sub = by[p.uid]; p.text = [C.p_kid({ n: p.n, fem: p.branch.s === 'f' })]; p.more = w.text.map(z => [P.late[p.branch.s === 'm' ? 0 : 1], z]); p.src = uniq([...src, ...w.src]); p.keys = w.keys; }
      }
    }
    for (const p of X.people) { p.name = name(L, p.id, p.n); p.text = p.text.map(z => Story.tidy(z, L)); if (!p.text.length) p.text = [Story.tidy(P.no + '.', L)]; if (!p.src.length) p.src = ['b_hajb']; }
    return { steps, tell, people: X.people };
  }
  return { build, label };
})();
if (typeof module !== 'undefined') module.exports = SpStory;
