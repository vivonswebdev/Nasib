/* ============================================================
   DU CALCUL AU RÉCIT : transforme un résultat en étapes animées.
   Chaque étape = une phrase, ses preuves, et l'état de la scène.
   Unité de la scène : 24 pièces pour tout l'héritage.
   ============================================================ */
const Story = (() => {
  const U = 24;
  const strip = h => h.replace(/<[^>]+>/g, '');
  const cap1 = s => s.charAt(0).toLocaleUpperCase() + s.slice(1);
  const frHtml = f => `<bdi class="fr">${f}</bdi>`;
  // une seule écriture des pourcentages dans toute l'app : deux décimales (plus si la part est minuscule)
  const share = (L, f) => { const v = f.num() * 100; return `<bdi>${new Intl.NumberFormat(L.locale, v > 0 && v < .01 ? { maximumSignificantDigits: 2 } : { maximumFractionDigits: 2 }).format(v)}${L.code === 'en' ? '' : '\u00A0'}%</bdi>`; };
  // un groupe : « 3 × 14,17 % », toujours écrit de gauche à droite, même en arabe
  const times = (L, n, f) => n > 1 ? `<bdi dir="ltr">${n}\u00A0× ${share(L, f)}</bdi>` : share(L, f);
  // petite toilette typographique (espaces insécables, virgule avant ponctuation)
  const tidy = (s, L) => {
    s = s.replace(/,(\s*[:;.,!?])/g, '$1');
    if (L.code === 'fr') s = s.replace(/ ([:;!?»])/g, '\u00A0$1').replace(/« /g, '«\u00A0');
    return s;
  };
  const heirName = (L, k, n) => (n > 1 && L.heirs[k][3]) ? L.heirs[k][3].replace('{n}', n) : L.heirs[k][2];
  const heirTo = (L, k, n) => (n > 1 && L.heirs[k][5]) ? L.heirs[k][5].replace('{n}', n) : L.heirs[k][4];
  const join = (a, L) => a.length < 2 ? (a[0] || '') : (L.code === 'ar' ? a.join(L.and) : a.slice(0, -1).join(', ') + L.and + a[a.length - 1]);

  function build(res, L, opt = {}) {
    const by = Object.fromEntries(res.list.map(x => [x.id, x]));
    const cnt = k => by[k] ? by[k].n : 0;
    const fem = res.input.sex === 'f';
    const steps = [], claims = [], pills = {}, shown = new Set();
    let cut = false, total = 0;
    const units = f => f.num() * U, famN = Object.fromEntries(res.list.map(x => [x.id, x.n]));
    const subj = ids => ({
      who: join(ids.map(k => heirName(L, k, cnt(k))), L),
      to: join(ids.map(k => heirTo(L, k, cnt(k))), L),
      pl: ids.reduce((a, k) => a + cnt(k), 0) > 1,
    });
    const params = (ids, extra = {}) => {
      const s = subj(ids), d = L.dec[fem ? 'f' : 'm'], sp = by.H ? 'H' : by.W ? 'W' : null;
      // le mot exact pour la descendance : enfant(s), ou petit(s)-enfant(s) par un fils
      const word = (list, a, b) => { const x = cnt(a) + cnt(b), y = cnt('S' + a) + (b ? cnt('S' + b) : 0); return x + y ? list[(x ? 0 : 2) + ((x || y) > 1 ? 1 : 0)] : ''; };
      return {
        ...s, Who: cap1(s.who), n: ids.reduce((a, k) => a + cnt(k), 0), fem,
        dec: d[0], Dec: cap1(d[0]), decOf: d[1],
        spouse: sp ? heirName(L, sp, cnt(sp)) : '', kids: word(L.desc, 'S', 'D'), boy: word(L.sons, 'S'), gd: !cnt('D'), ...extra,
      };
    };
    const push = (key, ids, p, more = {}) => {
      const text = tidy(L.cap[more.cap || key](p), L);
      steps.push({
        key, ids, text, say: strip(text), src: [...(more.src || PROOF[key] || []), ...consensus(key, famN, ids, more.from || [])],
        snap: {
          claims: claims.map(c => ({ ...c })), cut, total,
          blocked: [...shown], focus: more.focus || ids, from: more.from || null,
          pills: { ...pills }, mid: more.mid || null, final: !!more.final, options: more.options || null,
        },
      });
      if (opt.spy) opt.spy(steps[steps.length - 1]);
    };
    const claim = (k, f, showF) => { const u = units(f), c = claims.find(x => x.id === k); if (c) c.u = u; else claims.push({ id: k, u }); total = claims.reduce((a, c) => a + c.u, 0); pills[k] = frHtml(showF || f); };
    const fr = f => frHtml(f.toString());

    // 1. la famille, puis ce qui passe avant le partage
    push('intro', [], params(res.list.map(x => x.id), { n: res.list.reduce((a, x) => a + x.n, 0) }), { focus: [] });
    if (opt.money && opt.money.net > 0 && opt.money.out > 0) push('beforeAmt', [], params([], { gross: opt.money.fmt(opt.money.gross), net: opt.money.fmt(opt.money.net) }), { focus: [], src: [...PROOF.beforeAmt, ...(opt.money.will > 0 ? ['h_third'] : [])] });
    else push('before', [], params([]), { focus: [] });

    // 2. les proches bloqués, regroupés par raison
    const late = new Set(['muadda', 'malikiyya']);
    const groups = {};
    for (const x of res.list) if (x.state === 'blocked' && !late.has(x.why)) { const g = x.why + '|' + x.by.join(); (groups[g] = groups[g] || { why: x.why, by: x.by, ids: [] }).ids.push(x.id); }
    const order = ['closer', 'link', 'mother', 'stronger', 'sisterresid', 'kalala', 'twothirds', 'fuller'];
    for (const g of Object.values(groups).sort((a, b) => order.indexOf(a.why) - order.indexOf(b.why))) {
      const b = subj(g.by), key = g.why === 'twothirds' ? (g.by[0] === 'D' ? 'block_two_D' : 'block_two_FS') : 'block_' + g.why;
      g.ids.forEach(k => shown.add(k));
      const src = g.why === 'closer' && g.by.includes('GF') && g.ids.some(k => ['FB', 'FS', 'PB', 'PS'].includes(k)) ? PROOF.block_gf : g.ids.every(k => k === 'SS' || k === 'SD') && g.why === 'closer' ? PROOF.block_SS : null;
      push(key, g.ids, params(g.ids, { by: b.who, By: cap1(b.who), byTo: b.to, byPl: b.pl }), { focus: [...g.by, ...g.ids], from: g.by, src });
    }

    // 3. les parts fixes
    const fixed = k => by[k] && by[k].state !== 'blocked' && by[k].fard;
    // le père (ou le grand-père) prend 1/6 puis le reste, mais parfois il ne reste rien ; chez les hanbalites la mère du père hérite à côté de lui
    const told = (k, why) => /^G?F_sixth_rest$/.test(why) && res.rest.zero ? why.replace('rest', 'full') : why === 'GM_sixth' && k === 'GMp' && by.F ? 'GM_sixth_F' : why;
    // hors de l'école hanbalite, la mère du père hérite seulement si le père n'est plus là : la phrase le dit
    const dad = res.input.school !== 'hanbali', gmSrc = key => ({ src: [...PROOF[key], 'b_gm'] });
    const doFard = k => { const x = by[k], key = told(k, x.why), gp = k === 'GMp' && key === 'GM_sixth' && dad; claim(k, x.fard); push(key, [k], params([k], { fr: fr(x.fard), ...(gp ? { dad } : {}) }), gp ? gmSrc(key) : {}); };
    for (const k of ['H', 'W', 'M']) if (fixed(k)) doFard(k);
    const gms = ['GMp', 'GMm'].filter(fixed);
    if (gms.length === 1) doFard(gms[0]);
    if (gms.length === 2) { gms.forEach(k => claim(k, by[k].fard)); push('GM_shared', gms, params(gms, { dad }), by.F || dad ? gmSrc('GM_shared') : {}); }
    if (fixed('F')) doFard('F');
    if (fixed('GF') && !res.flags.akdariyya && by.GF.why !== 'GF_sixth_min') doFard('GF');
    for (const k of ['D', 'SD', 'FS', 'PS']) if (fixed(k) && by[k].why !== 'mushtaraka' && by[k].why !== 'SIS_akd') doFard(k);
    const mu = ['MB', 'MS'].filter(fixed);
    if (mu.length && !res.flags.mushtaraka) {
      mu.forEach(k => claim(k, by[k].fard));
      if (by[mu[0]].why === 'MU_sixth') push('MU_sixth', mu, params(mu, { fr: fr(by[mu[0]].fard) }));
      else push('MU_third', mu, params(mu, { fr: frHtml('1/3') }));
    }
    if (res.flags.mushtaraka) {
      const all = ['MB', 'MS', 'FB', 'FS'].filter(fixed), own = ['FB', 'FS'].filter(fixed);
      all.forEach(k => claim(k, by[k].fard));
      push('mushtaraka', all, params(own));
    }

    const applyCut = () => { cut = true; for (const x of res.list) if (x.share.n !== 0n && claims.some(c => c.id === x.id)) pills[x.id] = fr(x.share); };

    // 4. le grand-père avec les frères et sœurs
    if (res.flags.akdariyya) {
      const sis = by.FS && by.FS.state !== 'blocked' ? 'FS' : 'PS';
      claim('GF', new Mirath.Fr(1, 6)); claim(sis, new Mirath.Fr(1, 2));
      push('akd1', ['GF', sis], params(['GF', sis]));
      const thirds = new Mirath.Fr(1, 3), ninth = new Mirath.Fr(1, 9);
      cut = true; pills.H = frHtml('1/3'); pills.M = fr(by.M.share); pills.GF = fr(ninth); pills[sis] = fr(thirds);
      push('awl', [], params([], { from: 6, to: 9 }), { focus: ['H', 'M', 'GF', sis] });
      claims.find(c => c.id === 'GF').u = 32 / 3; claims.find(c => c.id === sis).u = 16 / 3;
      pills.GF = fr(by.GF.share); pills[sis] = fr(by[sis].share);
      push('akd3', ['GF', sis], params(['GF', sis], { pool: fr(res.flags.pool) }));
    } else if (res.flags.malikiyya) {
      claim('GF', by.GF.share);
      const out = res.list.filter(x => x.why === 'malikiyya').map(x => x.id); out.forEach(k => shown.add(k));
      push('gf_malik', ['GF', ...out], params(['GF'], { rest: fr(res.rest) }), { focus: ['GF', ...out], from: ['GF'] });
    } else if (res.flags.gfBest) {
      const sibs = ['FB', 'FS', 'PB', 'PS'].filter(k => by[k]);
      const options = res.flags.gfOptions.map(o => ({ t: L.ui.gfOpt[o.why], f: o.fr.toString(), v: o.fr.num(), best: o.why === res.flags.gfBest }));
      if (by.GF.why === 'GF_sixth_min' && by.GF.fard) {
        claim('GF', new Mirath.Fr(1, 6));
        const none = sibs.filter(k => by[k].state === 'nothing');
        push('gf_min', ['GF', ...none], params(none), { options });
      } else {
        claim('GF', by.GF.share);
        push('gf', ['GF'], params(['GF'], { best: L.ui.gfOpt[res.flags.gfBest], fr: fr(by.GF.share) }), { options });
        const get = sibs.filter(k => by[k].state === 'gets');
        const lost = sibs.filter(k => by[k].why === 'muadda');
        if (res.flags.muadda) {
          if (lost.length) { const b = subj(by[lost[0]].by); lost.forEach(k => shown.add(k)); push('block_muadda', lost, params(lost, { by: b.who, byTo: b.to, byPl: b.pl }), { focus: [...by[lost[0]].by, ...lost], from: by[lost[0]].by }); }
          const pat = get.filter(k => k === 'PB' || k === 'PS'), full = get.filter(k => k === 'FB' || k === 'FS');
          if (pat.length) {
            claim('FS', by.FS.share); push('fs_muadda', ['FS'], params(['FS'], { fr: fr(by.FS.share) }));
            pat.forEach(k => claim(k, by[k].share));
            push('pat_muadda', pat, params(pat, { fr: fr(pat.map(k => by[k].share).reduce((a, b) => a.add(b))) }));
          } else {
            full.forEach(k => claim(k, by[k].share));
            push('sib_gf', full, params(full, { rest: fr(full.map(k => by[k].share).reduce((a, b) => a.add(b))), both: full.length > 1 }));
          }
        } else {
          get.forEach(k => claim(k, by[k].share));
          push('sib_gf', get, params(get, { rest: fr(get.map(k => by[k].share).reduce((a, b) => a.add(b))), both: get.length > 1 }));
        }
      }
    }

    // 5. trop de parts : la réduction
    if (res.awl && !res.flags.akdariyya) {
      applyCut();
      push('awl', [], params([], { from: String(res.awl.from), to: String(res.awl.to) }), { focus: claims.map(c => c.id) });
    }

    // 6. le reste
    const gfDone = res.flags.akdariyya || res.flags.malikiyya || res.flags.gfBest;
    if (!gfDone) {
      const takers = res.list.filter(x => x.resid && x.state === 'gets').map(x => x.id);
      if (takers.length && !res.rest.zero) {
        const has = k => takers.includes(k), p = params(takers, { rest: fr(res.rest) });
        takers.forEach(k => claim(k, by[k].share));
        let key = 'rest_one';
        if (has('S')) key = has('D') ? 'rest_kids' : 'rest_son';
        else if (has('SS')) key = has('SD') ? 'rest_grandkids' : 'rest_son';
        else if (has('F')) key = by.F.fard ? 'rest_F2' : 'rest_F';
        else if (has('GF')) key = by.GF.fard ? 'rest_GF2' : 'rest_GF';
        else if (has('FB') && has('FS') || has('PB') && has('PS')) key = 'rest_sibs';
        else if (has('FS') || has('PS')) key = 'rest_sisD';
        push(key, takers, p, key === 'rest_sisD' && !cnt('D') ? { src: [...PROOF.rest_sisD, 'h_zayd'] } : {});
      }
      const none = res.list.filter(x => x.state === 'nothing').map(x => x.id);
      if (none.length) push('nothing', none, params(none));
    }

    // 7. personne pour le reste : retour, Code marocain, Trésor
    if (res.radd) {
      const all = res.input.surplus === 'raddAll' && (by.H || by.W);
      const sp = !all && (by.H ? 'H' : by.W ? 'W' : null);
      res.radd.to.forEach(k => claim(k, by[k].share));
      push(all ? 'raddAll' : 'radd', res.radd.to, params(res.radd.to, { rest: fr(res.radd.rest), sp: sp ? (L.code === 'ar' ? heirName(L, sp, cnt(sp)) : L.code === 'nl' || L.code === 'en' ? heirName(L, sp, cnt(sp)) : heirTo(L, sp, cnt(sp))) : '' }));
    } else if (!res.residue.zero && res.hasHeirs) {
      const sp = by.H ? 'H' : 'W', treas = res.input.surplus === 'treasury';
      push(treas ? 'treasury' : 'residue', [], params([], { rest: fr(res.residue), sp: by[sp] ? heirName(L, sp, cnt(sp)) : '', spPl: cnt(sp) > 1, spTo: by[sp] ? heirTo(L, sp, cnt(sp)) : '' }), { focus: [] });
    }

    // 8. fin : chaque personne porte son pourcentage
    const pct = f => share(L, f);
    for (const x of res.list) if (x.state === 'gets') pills[x.id] = times(L, x.n, x.each);
    push(res.residue.zero ? 'final' : 'finalResidue', [], params([], { rest: fr(res.residue) }), { focus: [], final: true });
    return steps;
  }

  // toutes les phrases (et preuves) qui concernent une personne
  function why(steps, id) {
    const mine = steps.filter(s => s.ids.includes(id));
    return { text: mine.map(s => s.text), keys: mine.map(s => s.key), src: [...new Set(mine.flatMap(s => s.src))] };
  }
  return { build, why, share, times, tidy, strip, heirName, heirTo, join, frHtml, cap1, U };
})();
if (typeof module !== 'undefined') module.exports = Story;
