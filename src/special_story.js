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
    const roomy = rows => rows.flatMap(r => { const i = r.indexOf('@'); if (i < 0 || (i < 2 && r.length - i < 3)) return [r]; const a = r.slice(0, i), z = r.slice(i + 1); return [[...a.slice(-1), '@', ...z.slice(0, 1)], [...a.slice(0, -1), ...z.slice(1)]]; });
    const say = (key, text, src, scene, snap, told = true) => {
      text = Story.tidy(text, L); const blocked = snap.blocked || [];
      const shown = snap.tap ? text + ' ' + Story.tidy(P.tap, L) : text;
      steps.push({ key, ids: snap.ids || [], text: shown, say: Story.strip(shown), src, notes: {}, ...scene, snap: { claims: [], cut: false, total: 0, focus: [], from: null, pills: {}, mid: null, final: false, options: null, ...snap, blocked } });
      if (told) tell.push({ key, text, src });
    };
    const claims = ps => ps.filter(p => !p.each.zero).map(p => ({ id: p.uid || p.id, u: u(p.share) }));
    const pills = ps => Object.fromEntries(ps.filter(p => !p.each.zero).map(p => [p.uid || p.id, (p.n > 1 ? `<bdi>${p.n}\u00A0×</bdi> ` : '') + pct(p.each)]));
    const counts = ps => Object.fromEntries(ps.map(p => [p.uid || p.id, p.n]));
    const off = ps => ps.filter(p => p.state === 'blocked').map(p => p.id);

    // ---------- l'enfant à naître
    if (X.type === 'unborn') {
      const src = ['h_born', 'b_haml'], base = Object.fromEntries(X.people.map(p => [p.id, p.n])), rows = add(rowsFor(base), ['#baby']);
      const scene = (n, k) => ({ rows, counts: { ...base, '#baby': n }, notes: { '#baby': k ? P.births[k] : '' } });
      say('unb_start', C.unb_start(), src, scene(1), { focus: ['#baby'] });
      for (const s of X.births) {
        const l = s.r.list.map(x => base[x.id] ? { ...x, n: base[x.id], share: x.each.mul(new Fr(base[x.id])) } : null).filter(Boolean), got = !s.baby.zero;
        say('unb_' + s.k, C['unb_' + s.k]({ fr: got ? F(s.baby) : '' }), src, scene(Math.max(1, s.x + s.y), s.k), { claims: [...claims(l), ...(got ? [{ id: '#baby', u: u(s.baby) }] : [])], pills: { ...pills(l), ...(got ? { '#baby': pct(s.baby) } : {}) }, blocked: [...off(l), ...(s.k === 'none' ? ['#baby'] : [])], focus: s.k === 'none' ? [] : ['#baby'] });
      }
      const same = X.people.every(p => p.min.cmp(p.max) === 0) && X.births.every(s => s.baby.zero);
      say(same ? 'unb_same' : 'unb_' + cfg.school, same ? C.unb_same() : C['unb_' + cfg.school]({ fr: F(X.left) }), src, scene(1), { claims: claims(X.people), pills: pills(X.people), mid: X.left.zero ? null : [pct(X.left), P.held], final: true });
      const told = new Map(X.births.map(s => [s, Story.build(s.r, L)]));
      for (const p of X.people) {
        const w = Story.why(told.get(p.low), p.id), k = p.max.zero ? null : p.min.cmp(p.max) === 0 && !X.wait ? 'p_sure' : p.each.zero ? 'p_zero' : 'p_range';
        p.text = [...(k ? [C[k]({ n: p.n, min: p.min.zero ? '0' : pct(p.min), max: pct(p.max) })] : []), ...(p.max.zero || !p.min.zero ? w.text : [])]; p.more = []; p.src = uniq(['b_haml', ...w.src]); p.keys = w.keys;
      }
    }

    // ---------- un héritier mort avant le partage
    if (X.type === 'chain') {
      const src = ['b_chain'], sA = Story.build(X.A, L), end = sA[sA.length - 1].snap, x = X.x, fem = !Mirath.MALE.has(x), one = { n: X.n, fem, nom: L.heirs[x][0].toLocaleLowerCase(L.locale), who: name(L, x, X.n > 1 && L.code === 'ar' ? 3 : 1).replace(/ \(3\)$/, ''), fr: F(X.part), To: Story.cap1(Story.heirTo(L, x, 1)).replace(/,$/, '') };
      one.Who = Story.cap1(one.who); if (L.code !== 'ar') one.who = Story.heirName(L, x, 1); one.who = one.who.replace(/,$/, '');
      const first = { rows: rowsFor(X.A.input.heirs), counts: X.A.input.heirs };
      sA.filter(s => !QUIET.has(s.key)).forEach(s => tell.push({ key: s.key, text: s.text, src: s.src }));
      say('ch_first', C.ch_first(one), uniq(sA.flatMap(s => s.ids.includes(x) ? s.src : [])), first, { claims: end.claims, cut: end.cut, total: end.total, pills: end.pills, blocked: end.blocked, final: true, ids: [x] });
      say('ch_die', C.ch_die(one), src, first, { claims: end.claims, cut: end.cut, total: end.total, pills: end.pills, blocked: end.blocked, focus: [x], ids: [x] });
      const sB = X.B.hasHeirs ? Story.build(X.B, L) : [];
      if (X.B.hasHeirs) {
        const second = { rows: rowsFor(X.B.input.heirs), counts: X.B.input.heirs };
        say('ch_new', C.ch_new(), src, second, {});
        for (const s of sB) if (!QUIET.has(s.key)) { steps.push({ ...s, ...second, notes: {} }); tell.push({ key: s.key, text: s.text, src: s.src }); }
      } else say('ch_alone', C.ch_alone(), ['b_far'], first, { claims: end.claims, cut: end.cut, total: end.total, pills: end.pills, blocked: end.blocked, focus: [x] });
      const split = {}; for (const p of X.people) if (!p.fresh) (split[p.id] = split[p.id] || []).push(p.uid);
      const notes = {}; for (const p of X.people) { p.sub = p.fresh ? P.fresh : p.rel === '-' ? P.no : p.rel === '?' ? P.odd : label(L, p.rel); if (p.fresh || split[p.id].length > 1) notes[p.uid] = p.fresh ? P.fresh : p.sub; }
      const alive = Object.fromEntries(Object.keys(split).map(k => [k, 1])), fresh = X.people.filter(p => p.fresh).map(p => p.uid), rows = add(roomy(rowsFor(alive).map(r => r.flatMap(k => split[k] || [k]))), fresh);
      say('ch_end', C.ch_end(), src, { rows, counts: counts(X.people), notes }, { claims: claims(X.people), pills: pills(X.people), blocked: X.people.filter(p => p.each.zero).map(p => p.uid), final: true, tap: true });
      for (const p of X.people) {
        const wA = p.fresh ? { text: [], src: [], keys: [] } : Story.why(sA, p.id), wB = '-?'.includes(p.rel) ? { text: [], src: [], keys: [] } : Story.why(sB, p.rel);
        p.text = [C.p_two({ a: p.a.zero ? '0' : F(p.a), b: p.b.zero ? '0' : F(p.b) })]; if (!p.fresh) p.text.push(P.rel + colon + (L.code === 'ar' ? p.sub : p.sub.charAt(0).toLocaleLowerCase(L.locale) + p.sub.slice(1)) + '.');
        p.more = [...wA.text.map(z => [P.two[0], z]), ...wB.text.map(z => [P.two[1], z])]; p.src = uniq(['b_chain', ...wA.src, ...wB.src]); p.keys = uniq([...wA.keys, ...wB.keys]);
      }
    }

    // ---------- le legs obligatoire
    if (X.type === 'bequest') {
      const src = ['b_wajiba', 'q180'], sA = Story.build(X.A, L), real = X.A.input.heirs, dec = L.dec[cfg.sex][0], plain = { rows: rowsFor(real), counts: real };
      const wA = p => { const w = Story.why(sA, p.id); p.keys = w.keys; p.src = w.src; p.more = []; p.text = w.text; };
      if (!X.due.length) {
        if (X.heirs) say('bq_heirs', C.bq_heirs(), src, plain, {}); else say('bq_start', P.kidsNo, src, plain, {}, false);
        for (const s of sA) if (!QUIET.has(s.key) || s.snap.final) { steps.push({ ...s, ...plain, notes: {} }); if (!s.snap.final) tell.push({ key: s.key, text: s.text, src: s.src }); }
        X.people.forEach(wA);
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
        for (const p of kids) { const w = Story.why(Story.build(p.branch.B, L), p.id === 'SS' ? 'S' : 'D'); p.sub = by[p.uid]; p.text = [C.p_kid({ n: p.n, fem: p.branch.s === 'f' })]; p.more = w.text.map(z => [P.late[p.branch.s === 'm' ? 0 : 1], z]); p.src = uniq([...src, ...w.src]); p.keys = w.keys; }
      }
    }
    for (const p of X.people) { p.name = name(L, p.id, p.n); p.text = p.text.map(z => Story.tidy(z, L)); if (!p.text.length) p.text = [Story.tidy(P.no + '.', L)]; if (!p.src.length) p.src = ['b_hajb']; }
    return { steps, tell, people: X.people };
  }
  return { build, label };
})();
if (typeof module !== 'undefined') module.exports = SpStory;
