/* ============================================================
   MOTEUR DE CALCUL DES PARTS (farâ'id)
   Fractions exactes, aucune valeur à virgule dans le calcul.
   Écoles : hanafi | maliki | shafii | hanbali
   surplus : 'radd'     le reste revient aux héritiers à part fixe, sauf époux
             'raddAll'  le reste revient à tous, époux compris (Code marocain, art. 349)
             'treasury' le reste va au Trésor (avis ancien malikite et chaféite)
   ============================================================ */
const Mirath = (() => {
  // ---------- fractions exactes (BigInt)
  const gcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
  const lcm = (a, b) => a / gcd(a, b) * b;
  class Fr {
    constructor(n, d = 1) {
      n = BigInt(n); d = BigInt(d);
      if (d < 0n) { n = -n; d = -d; }
      const g = gcd(n, d) || 1n;
      this.n = n / g; this.d = d / g;
    }
    add(o) { return new Fr(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { return new Fr(this.n * o.d - o.n * this.d, this.d * o.d); }
    mul(o) { return new Fr(this.n * o.n, this.d * o.d); }
    div(o) { return new Fr(this.n * o.d, this.d * o.n); }
    cmp(o) { const x = this.n * o.d - o.n * this.d; return x < 0n ? -1 : x > 0n ? 1 : 0; }
    get zero() { return this.n === 0n; }
    num() { return Number(this.n) / Number(this.d); }
    toString() { return this.d === 1n ? String(this.n) : this.n + '/' + this.d; }
  }
  const f = (n, d) => new Fr(n, d);
  const ZERO = f(0), ONE = f(1);
  const sum = a => a.reduce((x, y) => x.add(y), ZERO);
  const max = a => a.reduce((x, y) => (y.cmp(x) > 0 ? y : x));

  // ---------- les héritiers connus, dans l'ordre d'affichage
  const ORDER = ['H', 'W', 'S', 'D', 'SS', 'SD', 'F', 'M', 'GF', 'GMp', 'GMm',
    'FB', 'FS', 'PB', 'PS', 'MB', 'MS', 'FBS', 'PBS', 'FU', 'PU', 'FUS', 'PUS'];
  const MAX = { H: 1, W: 4, F: 1, M: 1, GF: 1, GMp: 1, GMm: 1 };
  // le reste, quand personne ne le prend : ce que chaque école admet. Une option étrangère à l'école est remplacée par sa règle.
  const SURPLUS = { maliki: ['radd', 'raddAll', 'treasury'], shafii: ['radd', 'treasury'], hanafi: ['radd'], hanbali: ['radd'] };
  const MALE = new Set(['H', 'S', 'SS', 'F', 'GF', 'FB', 'PB', 'MB', 'FBS', 'PBS', 'FU', 'PU', 'FUS', 'PUS']);

  function solve({ sex = 'm', heirs = {}, school = 'maliki', surplus = 'radd' } = {}) {
    if (!SURPLUS[school].includes(surplus)) surplus = 'radd';
    const c = {};
    for (const k of ORDER) {
      const v = Math.max(0, Math.floor(Number(heirs[k]) || 0));
      c[k] = Math.min(v, MAX[k] || 99);
    }
    if (sex === 'm') c.H = 0; else c.W = 0;

    const present = ORDER.filter(k => c[k] > 0);
    const has = k => c[k] > 0;
    const blocked = {};                       // id -> { by:[...], why }
    const fard = {};                          // id -> { fr, why, ...}
    const asaba = {};                         // id -> { why, w } (poids par tête)
    const flags = {};
    const active = k => has(k) && !blocked[k];
    const block = (k, by, why = 'closer') => { if (has(k) && !blocked[k]) blocked[k] = { by, why }; };
    const firstOf = (...ks) => ks.filter(active);

    // ---------- 1. qui est écarté ? (hajb)
    if (has('S')) { block('SS', ['S']); block('SD', ['S']); }
    if (has('F')) block('GF', ['F']);
    if (has('M')) { block('GMm', ['M'], 'mother'); block('GMp', ['M'], 'mother'); }
    if (has('F') && school !== 'hanbali') block('GMp', ['F'], 'link');
    if (c.D >= 2 && !has('S') && !has('SS')) block('SD', ['D'], 'twothirds');

    const maleDesc = has('S') || active('SS');
    const femDesc = has('D') || active('SD');
    const desc = maleDesc || femDesc;

    // frères et sœurs de même mère
    {
      const by = firstOf('S', 'SS', 'D', 'SD', 'F', 'GF');
      if (by.length) { block('MB', by, 'kalala'); block('MS', by, 'kalala'); }
    }
    // frères et sœurs germains / de même père
    {
      const by = firstOf('S', 'SS', 'F');
      if (school === 'hanafi') by.push(...firstOf('GF'));
      if (by.length) for (const k of ['FB', 'FS', 'PB', 'PS']) block(k, by);
    }
    const gfShares = active('GF') && ['FB', 'FS', 'PB', 'PS'].some(active);   // le grand-père partage avec eux
    const fsWithDaughters = active('FS') && !active('FB') && femDesc && !gfShares;
    if (!gfShares) {
      if (active('FB')) { block('PB', ['FB'], 'stronger'); block('PS', ['FB'], 'stronger'); }
      if (fsWithDaughters) { block('PB', ['FS'], 'sisterresid'); block('PS', ['FS'], 'sisterresid'); }
      if (c.FS >= 2 && active('FS') && !active('FB') && !active('PB')) block('PS', ['FS'], 'twothirds');
    }
    const psWithDaughters = active('PS') && !active('PB') && !active('FS') && !active('FB') && femDesc && !gfShares;

    // neveux, oncles, cousins : le plus proche écarte le plus éloigné
    {
      const line = [];
      for (const k of ['S', 'SS', 'F', 'GF', 'FB', 'PB']) if (active(k)) line.push(k);
      if (fsWithDaughters) line.push('FS');
      if (psWithDaughters) line.push('PS');
      for (const k of ['FBS', 'PBS', 'FU', 'PU', 'FUS', 'PUS']) {
        if (!has(k)) continue;
        // même rang : le lien par le père et la mère passe avant le lien par le père seul
        if (line.length) block(k, [line[0]], { PBS: 'FBS', PU: 'FU', PUS: 'FUS' }[k] === line[0] ? 'fuller' : 'closer'); else line.push(k);
      }
    }

    // ---------- 2. les parts fixes (furûd)
    const give = (k, fr, why, extra) => { fard[k] = { fr, why, ...extra }; };
    const resid = (k, why, w) => { asaba[k] = { why, w: w || (MALE.has(k) ? 2 : 1) }; };
    const sibCount = c.FB + c.FS + c.PB + c.PS + c.MB + c.MS;

    if (active('H')) give('H', desc ? f(1, 4) : f(1, 2), desc ? 'H_quarter' : 'H_half');
    if (active('W')) give('W', desc ? f(1, 8) : f(1, 4), desc ? 'W_eighth' : 'W_quarter');

    if (active('M')) {
      if (desc) give('M', f(1, 6), 'M_sixth_desc');
      else if (sibCount >= 2) give('M', f(1, 6), 'M_sixth_sib');
      else if (has('F') && (active('H') || active('W'))) {
        const sp = active('H') ? f(1, 2) : f(1, 4);
        give('M', ONE.sub(sp).mul(f(1, 3)), 'M_third_rest');
        flags.umariyya = true;
      } else give('M', f(1, 3), 'M_third');
    }
    {
      const gm = ['GMp', 'GMm'].filter(active);
      for (const k of gm) give(k, f(1, 6 * gm.length), gm.length > 1 ? 'GM_shared' : 'GM_sixth');
    }
    // descendants
    if (active('S')) { resid('S', has('D') ? 'S_with_D' : 'S_rest'); if (has('D')) resid('D', 'D_with_S'); }
    else if (active('D')) give('D', c.D === 1 ? f(1, 2) : f(2, 3), c.D === 1 ? 'D_half' : 'D_twothirds');
    if (active('SS')) { resid('SS', active('SD') ? 'SS_with_SD' : 'SS_rest'); if (active('SD')) resid('SD', 'SD_with_SS'); }
    else if (active('SD')) {
      if (!has('D')) give('SD', c.SD === 1 ? f(1, 2) : f(2, 3), c.SD === 1 ? 'SD_half' : 'SD_twothirds');
      else give('SD', f(1, 6), 'SD_sixth');
    }
    // père
    if (active('F')) {
      if (maleDesc) give('F', f(1, 6), 'F_sixth');
      else if (femDesc) { give('F', f(1, 6), 'F_sixth_rest'); resid('F', 'F_sixth_rest'); }
      else resid('F', 'F_rest');
    }
    // grand-père sans frères ni sœurs à ses côtés : il prend la place du père
    if (active('GF') && !gfShares) {
      if (maleDesc) give('GF', f(1, 6), 'GF_sixth');
      else if (femDesc) { give('GF', f(1, 6), 'GF_sixth_rest'); resid('GF', 'GF_sixth_rest'); }
      else resid('GF', 'GF_rest');
    }
    // frères et sœurs de même mère : parts égales entre hommes et femmes
    {
      const n = (active('MB') ? c.MB : 0) + (active('MS') ? c.MS : 0);
      if (n) for (const k of ['MB', 'MS']) if (active(k))
        give(k, n === 1 ? f(1, 6) : f(c[k], 3 * n), n === 1 ? 'MU_sixth' : 'MU_third', { group: 'MU' });
    }
    // sœurs et frères germains / de même père, sans grand-père à leurs côtés
    if (!gfShares) {
      if (active('FB')) { resid('FB', active('FS') ? 'FB_with_FS' : 'FB_rest'); if (active('FS')) resid('FS', 'FS_with_FB'); }
      else if (fsWithDaughters) resid('FS', 'FS_with_daughters');
      else if (active('FS')) give('FS', c.FS === 1 ? f(1, 2) : f(2, 3), c.FS === 1 ? 'FS_half' : 'FS_twothirds');

      if (active('PB')) { resid('PB', active('PS') ? 'PB_with_PS' : 'PB_rest'); if (active('PS')) resid('PS', 'PS_with_PB'); }
      else if (psWithDaughters) resid('PS', 'PS_with_daughters');
      else if (active('PS')) {
        if (active('FS')) give('PS', f(1, 6), 'PS_sixth');
        else give('PS', c.PS === 1 ? f(1, 2) : f(2, 3), c.PS === 1 ? 'PS_half' : 'PS_twothirds');
      }
    }
    for (const k of ['FBS', 'PBS', 'FU', 'PU', 'FUS', 'PUS']) if (active(k)) resid(k, 'agnate_rest');

    const share = {};                         // part finale du groupe
    for (const k of present) share[k] = ZERO;
    let total = sum(Object.values(fard).map(x => x.fr));
    // base classique : les deux grands-mères comptent pour un seul 1/6, les frères et sœurs de même mère pour un seul 1/6 ou 1/3
    const aslOf = () => Object.keys(fard).reduce((a, k) => lcm(a,
      k === 'GMp' || k === 'GMm' ? 6n : fard[k].group === 'MU' ? (fard[k].why === 'MU_sixth' ? 6n : 3n) : fard[k].fr.d), 1n);
    const asl0 = aslOf();
    let residue = ZERO, awl = null, radd = null, rest = ZERO;

    // ---------- 3a. cas du grand-père avec frères et sœurs (méthode de Zayd ibn Thâbit)
    if (gfShares) {
      const heads = (active('FB') ? 2 * c.FB : 0) + (active('FS') ? c.FS : 0) + (active('PB') ? 2 * c.PB : 0) + (active('PS') ? c.PS : 0);
      const R = ONE.sub(total);
      const anyFard = Object.keys(fard).length > 0;
      const sisters = (active('FS') ? c.FS : 0) + (active('PS') ? c.PS : 0);
      const brothers = (active('FB') ? c.FB : 0) + (active('PB') ? c.PB : 0);
      const full = active('FB') || active('FS'), pat = active('PB') || active('PS');
      const akdariyya = active('H') && active('M') && fard.M.why === 'M_third' && !desc && sisters === 1 && brothers === 0;
      const malik = school === 'maliki' && active('H') && !desc && (active('M') || active('GMp') || active('GMm')) &&
        (c.MB + c.MS) >= 2 && (active('FB') || (!active('FS') && active('PB')));

      if (akdariyya) {
        // 6 -> 9, puis grand-père et sœur mettent en commun et partagent 2 pour 1 (27)
        flags.akdariyya = true;
        const sis = active('FS') ? 'FS' : 'PS';
        give('GF', f(1, 6), 'GF_akd'); give(sis, f(1, 2), 'SIS_akd');
        total = sum(Object.values(fard).map(x => x.fr));
        awl = { from: 6n, to: 9n, total };
        for (const k in fard) share[k] = fard[k].fr.div(total);
        const pool = share.GF.add(share[sis]);
        flags.pool = pool;
        share.GF = pool.mul(f(2, 3)); share[sis] = pool.mul(f(1, 3));
      } else if (malik) {
        // « la malikite » : le grand-père prend tout le reste
        flags.malikiyya = active('FB') ? 'shibh' : 'malikiyya';
        resid('GF', 'GF_malik');
        for (const k in fard) share[k] = fard[k].fr;
        share.GF = R; rest = R;
        for (const k of ['FB', 'FS', 'PB', 'PS']) block(k, ['GF'], 'malikiyya');
      } else {
        const opts = [];
        if (R.cmp(ZERO) > 0) {
          opts.push(['GF_share', R.mul(f(2, 2 + heads))]);
          opts.push([anyFard ? 'GF_third_rest' : 'GF_third', R.mul(f(1, 3))]);
        }
        if (anyFard) opts.push(['GF_sixth_min', f(1, 6)]);
        const best = max(opts.map(o => o[1]));
        const why = opts.find(o => o[1].cmp(best) === 0)[0];
        flags.gfOptions = opts.map(o => ({ why: o[0], fr: o[1] }));
        flags.gfBest = why;
        if (R.cmp(best) <= 0) {
          // il ne reste qu'un sixième ou moins : le grand-père le garde, avec 'awl au besoin
          give('GF', f(1, 6), 'GF_sixth_min');
          total = sum(Object.values(fard).map(x => x.fr));
          for (const k in fard) share[k] = total.cmp(ONE) > 0 ? fard[k].fr.div(total) : fard[k].fr;
          if (total.cmp(ONE) > 0) { const b = lcm(asl0, 6n); awl = { from: b, to: total.n * (b / total.d), total }; }
          for (const k of ['FB', 'FS', 'PB', 'PS']) if (active(k)) asaba[k] = { why: 'nothing_left', w: MALE.has(k) ? 2 : 1 };
        } else {
          for (const k in fard) share[k] = fard[k].fr;
          asaba.GF = { why, w: 2 };
          share.GF = best; rest = R;
          let left = R.sub(best);
          const splitPair = (b, s, amount, whyB, whyS, whyBoth) => {
            const h = (active(b) ? 2 * c[b] : 0) + (active(s) ? c[s] : 0);
            const both = active(b) && active(s);
            if (active(b)) { share[b] = amount.mul(f(2 * c[b], h)); asaba[b] = { why: both ? whyBoth : whyB, w: 2 }; }
            if (active(s)) { share[s] = amount.mul(f(c[s], h)); asaba[s] = { why: both ? whyBoth : whyS, w: 1 }; }
          };
          if (full && pat) {
            flags.muadda = true;
            if (active('FB')) {
              splitPair('FB', 'FS', left, 'SIB_with_GF', 'SIB_with_GF', 'SIB_with_GF');
              block('PB', ['FB'], 'muadda'); block('PS', ['FB'], 'muadda');
            } else {
              const cap = c.FS === 1 ? f(1, 2) : f(2, 3);
              const take = left.cmp(cap) > 0 ? cap : left;
              share.FS = take; asaba.FS = { why: 'FS_muadda', w: 1 };
              left = left.sub(take);
              if (left.zero) { block('PB', ['FS'], 'muadda'); block('PS', ['FS'], 'muadda'); }
              else splitPair('PB', 'PS', left, 'PAT_muadda', 'PAT_muadda', 'PAT_muadda');
            }
          } else if (full) splitPair('FB', 'FS', left, 'SIB_with_GF', 'SIB_with_GF', 'SIB_with_GF');
          else splitPair('PB', 'PS', left, 'SIB_with_GF', 'SIB_with_GF', 'SIB_with_GF');
        }
      }
    } else {
      // ---------- 3b. cas général : 'awl, reste, radd
      const mu = (active('MB') ? c.MB : 0) + (active('MS') ? c.MS : 0);
      if ((school === 'maliki' || school === 'shafii') && total.cmp(ONE) === 0 && active('H') && mu >= 2 && active('FB')) {
        // la « mushtaraka » : les germains entrent dans le tiers des frères de même mère, à parts égales
        flags.mushtaraka = true;
        const heads = mu + c.FB + (active('FS') ? c.FS : 0);
        for (const k of ['MB', 'MS', 'FB', 'FS']) if (active(k)) {
          delete asaba[k];
          give(k, f(c[k], 3 * heads), 'mushtaraka', { group: 'MU' });
        }
        total = sum(Object.values(fard).map(x => x.fr));
      }
      const cmp = total.cmp(ONE);
      if (cmp > 0) {
        const to = total.n * (asl0 / total.d);
        awl = { from: asl0, to, total };
        for (const k in fard) share[k] = fard[k].fr.div(total);
      } else for (const k in fard) share[k] = fard[k].fr;

      rest = cmp >= 0 ? ZERO : ONE.sub(total);
      const residKeys = Object.keys(asaba).filter(active);
      if (!rest.zero && residKeys.length) {
        const heads = residKeys.reduce((a, k) => a + asaba[k].w * c[k], 0);
        for (const k of residKeys) share[k] = share[k].add(rest.mul(f(asaba[k].w * c[k], heads)));
      } else if (rest.zero) {
        for (const k of residKeys) if (!fard[k]) asaba[k].why = 'nothing_left';
      } else {
        // personne pour prendre le reste
        const back = Object.keys(fard).filter(k => surplus === 'raddAll' || (k !== 'H' && k !== 'W'));
        if (surplus !== 'treasury' && back.length) {
          const base = sum(back.map(k => fard[k].fr));
          radd = { rest, to: back };
          for (const k of back) share[k] = fard[k].fr.add(rest.mul(fard[k].fr).div(base));
        } else residue = rest;
      }
    }

    // ---------- 4. mise en forme
    const list = present.map(k => {
      const n = c[k], each = share[k].div(f(n));
      const b = blocked[k];
      let state = 'gets';
      if (b) state = 'blocked'; else if (share[k].zero) state = 'nothing';
      return {
        id: k, n, state, share: share[k], each,
        fard: b ? null : (fard[k] ? fard[k].fr : null),
        resid: !b && !!asaba[k],
        why: b ? b.why : (fard[k] ? fard[k].why : asaba[k] ? asaba[k].why : 'none'),
        by: b ? b.by : null,
      };
    });
    const tashih = [...list.map(x => x.each), residue].reduce((a, x) => lcm(a, x.d), 1n);
    return {
      input: { sex, school, surplus, heirs: Object.fromEntries(present.map(k => [k, c[k]])) },
      list, residue, rest, awl, radd, flags,
      asl: asl0, tashih,
      hasHeirs: present.length > 0,
      check: sum(list.map(x => x.share)).add(residue),
    };
  }
  return { solve, Fr, ORDER, MAX, MALE, SURPLUS };
})();
if (typeof module !== 'undefined') module.exports = Mirath;
