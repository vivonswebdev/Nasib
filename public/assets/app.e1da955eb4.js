const I18N = {};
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

/* ============================================================
   UNE SOMME ÉCRITE À LA MAIN -> UN NOMBRE
   « 250.000 », « 250 000 », « 250,000 », « 1.250.000,50 » et « ٢٥٠٠٠٠ » sont tous compris.
   Un séparateur suivi de trois chiffres marque les milliers ; suivi d'un ou deux chiffres, les centimes.
   ============================================================ */
const Montant = (() => {
  // chiffres arabes et persans -> 0 à 9 ; on garde les chiffres, le point, la virgule et l'espace
  const clean = s => String(s || '').replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 0x6F0).replace(/٫/g, ',').replace(/[٬'’]/g, ' ').replace(/[^\d.,\s]/g, '');
  function read(s) {
    s = clean(s).replace(/\s/g, '').replace(/^[.,]+(?=\d{3})|[.,]+$/g, ''); if (!/\d/.test(s)) return 0;
    const seps = s.match(/[.,]/g) || [], last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(',')), tail = s.length - last - 1; let dec = -1;
    if (new Set(seps).size > 1) dec = seps.filter(c => c === s[last]).length === 1 ? last : -1;                    // 1.250.000,50 : le dernier signe est celui des centimes
    else if (seps.length === 1) dec = tail === 3 && /^[1-9]\d{0,2}[.,]/.test(s) ? -1 : last;                         // 250.000 : des milliers ; 0,125 ou 12,50 : une virgule
    const v = parseFloat(dec < 0 ? s.replace(/[.,]/g, '') : s.slice(0, dec).replace(/[.,]/g, '') + '.' + s.slice(dec + 1));
    return isFinite(v) && v > 0 ? Math.min(v, 1e13) : 0;
  }
  // réécrit la somme avec les habitudes de la langue, pour que chacun voie ce que l'app a compris
  const write = (v, locale, digits = 2) => v ? new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: Number.isInteger(v) ? 0 : Math.min(2, digits) }).format(v) : '';
  return { clean, read, write };
})();

/* Français */
I18N.fr = (() => {
  const s = n => n > 1 ? 's' : '', nth = i => i ? `${i + 1}e` : '1er';
  return {
  code: 'fr', dir: 'ltr', locale: 'fr-BE', label: 'Français', short: 'FR', and: ' et ',
  title: 'Nasib, héritage en islam',
  ui: {
    brand: 'Nasib', tagline: 'L’héritage en islam, expliqué',
    nav: { calcul: 'Calculer', lecons: 'Comprendre', cas: 'Cas célèbres', sources: 'Sources' },
    lang: 'Langue', skip: 'Aller au contenu',
    h1: 'Qui hérite, et combien ?', sub: 'Composez la famille. La rosace se partage sous vos yeux, étape par étape.',
    without: 'Et sans cette personne ?', less: 'Et avec une personne de moins ?', comment: 'Commenter', share: 'Partager l’app', changed: 'Ce qui change', unchanged: 'Rien ne change pour les autres.',
    spoken: { '1/2': 'un demi', '1/3': 'un tiers', '2/3': 'deux tiers', '1/4': 'un quart', '3/4': 'trois quarts', '1/6': 'un sixième', '5/6': 'cinq sixièmes', '1/8': 'un huitième', _: '{a} sur {b}' },
    fiche: {
      title: 'Fiche finale du partage', sub: 'Le calcul complet, avec la source de chaque part.', open: 'Fiche finale, sources et PDF', print: 'Imprimer ou PDF', onSite: 'Imprimer depuis le site', link: 'Partager ce calcul', linkOk: 'Lien copié', back: 'Retour au calcul',
      privacy: 'Les noms et les montants restent sur votre appareil. Le lien partagé contient seulement la famille et l’école.',
      deadM: 'Nom du défunt', deadF: 'Nom de la défunte', date: 'Date du décès', name: 'Nom', estateOf: 'Héritage de', received: 'Calcul reçu',
      before: 'Avant le partage', cut: 'ramené à 1/3', result: 'Résultat final', heir: 'Héritier', share: 'Part', amount: 'Montant', parts: '{a} sur {b}',
      base: { simple: 'Base de calcul : {t}.', heads: 'Base de calcul : {t} parts égales.', mult: 'Base de calcul : {a}. On la multiplie par {k} pour que chacun ait un nombre entier de parts : {t}.', awl: 'Base de calcul : {a}, portée à {b} par la réduction (’awl).', awlMult: 'Base de calcul : {a}, portée à {b} par la réduction (’awl), puis multipliée par {k} : {t}.', radd: 'Base de calcul : {a}. Après le retour du reste (radd), elle devient {t}.' },
      steps: 'Le calcul, étape par étape', src: 'Sources de ce calcul', review: 'Relecture', by: 'Relu par', on: 'Date', sign: 'Signature',
      round: 'Montants arrondis. Différence totale : {x}.', made: 'Calculé avec Nasib le {d}', shareText: 'Le partage de cet héritage selon l’islam, étape par étape', install: 'Installer l’app',
    },
    example: 'Exemple', mine: 'Ma famille', make: 'Composer ma famille', show: 'Voir le partage', reset: 'Tout effacer', undo: 'Annuler',
    segFam: 'Famille', segMoney: 'Montant', segRes: 'Résultat',
    who: 'La personne décédée est', man: 'Un homme', woman: 'Une femme',
    school: 'École de droit', schoolHelp: 'Prenez celle que suit votre famille ou votre pays. Pour une famille simple, les quatre donnent le même résultat.',
    schools: { maliki: 'Malikite', hanafi: 'Hanafite', shafii: 'Chaféite', hanbali: 'Hanbalite' },
    alive: 'Qui est encore en vie ?', aliveHelp: 'Ajoutez seulement les proches vivants au moment du décès.',
    groups: { spouse: 'Mariage', kids: 'Enfants', parents: 'Parents', grandkids: 'Petits-enfants, par un fils', grandparents: 'Grands-parents', siblings: 'Frères et sœurs', far: 'Famille plus éloignée' },
    add: 'Ajouter', remove: 'Enlever', yes: 'Oui', no: 'Non',
    tagBlocked: 'bloqué', tagNothing: 'rien ne reste', tagGets: 'hérite',
    surplusT: 'Si personne ne prend le reste', surplus: {
      radd: 'Il revient aux héritiers, sauf à l’époux ou l’épouse (hanafites, hanbalites, et savants tardifs des deux autres écoles)',
      raddAll: 'Il revient à tous, époux compris (Code marocain, article 349)',
      treasury: 'Il va au Trésor public (avis ancien, malikite et chaféite)' },
    more: 'Réglage avancé',
    money: 'Que laisse la personne ?', moneyHelp: 'Facultatif. Avec un montant, l’app donne la somme de chacun.',
    amount: 'Valeur de ses biens', currency: 'Monnaie', funeral: 'Funérailles', debts: 'Dettes', will: 'Testament (legs)',
    net: 'À partager entre les héritiers', willCap: 'Le legs dépasse 1/3 de ce qui reste après les dettes. Il est ramené à {x}, sauf si les héritiers acceptent plus.',
    debtsOver: 'Les funérailles et les dettes prennent tous les biens : il n’y a rien à partager.',
    moneyOwn: 'Comptez seulement ce qui lui appartenait. D’un bien acheté à deux, seulement sa part.', moneyMahr: 'Dans les dettes, comptez aussi la dot encore due à l’épouse.',
    ruleTag: { raddAll: 'Code marocain', treasury: 'avis ancien' }, rounded: 'Pourcentages arrondis : la part exacte est la fraction.',
    hints: {
      grandkids: ['Et les arrière-petits-enfants ?', 'S’il n’y a plus aucun petit-enfant par un fils, mettez ici les enfants d’un petit-fils par un fils : la règle est la même.'],
      grandparents: ['Et les arrière-grands-parents ?', 'Le grand-père est déjà mort ? Mettez son père à sa place. Aucune grand-mère n’est en vie ? Mettez la mère de l’une d’elles à la place de sa fille.'],
      far: ['Et le fils d’un neveu ou d’un cousin ?', 'Si aucun neveu de cette liste n’est en vie, mettez leurs fils à leur place. Même règle pour les cousins. Après eux vient l’oncle du père : mettez-le comme cousin.'],
    },
    each: 'chacun', eachF: 'chacune', together: 'ensemble', total: 'Total', ofEstate: 'de l’héritage',
    resT: 'Le partage', resNone: 'Ajoutez au moins un proche pour voir le partage.', getsT: 'Ils héritent', blockedT: 'Ils n’héritent pas ici', residueT: 'Part sans héritier proche',
    why: 'Pourquoi ?', proof: 'La preuve', close: 'Fermer', open: 'Lire la page du livre', openVerse: 'Lire le verset sur quran.com',
    compareT: 'Les quatre écoles, côte à côte', compareSame: 'Les quatre écoles donnent le même partage pour cette famille.', compareDiff: 'Les écoles ne sont pas d’accord sur cette famille. Les différences sont sur fond doré.',
    copy: 'Copier le résumé', copied: 'Résumé copié', copyFail: 'La copie n’a pas marché. Sélectionnez le texte ci-dessous.',
    check: 'Faites valider ce partage par un savant ou un notaire avant de distribuer.',
    noteGrand: 'Des petits-enfants sont bloqués ici. On peut leur laisser un legs, jusqu’à 1/3. Au Maroc, la loi prévoit un legs obligatoire si leur père ou leur mère est déjà mort (Code de la famille, articles 369 à 372).',
    prev: 'Étape précédente', next: 'Étape suivante', play: 'Lire', pause: 'Pause', replay: 'Revoir', step: 'Étape {i} sur {n}',
    voiceOn: 'Activer la voix', voiceOff: 'Couper la voix', voiceNo: 'La voix n’est pas disponible ici.', slow: 'Vitesse lente', normal: 'Vitesse normale',
    pieces: '{n} sur 24', left: 'reste', allOf: 'pièces', done: 'partagé', over: 'trop !',
    lessonsT: 'Comprendre en dix leçons', lessonsSub: 'Chaque leçon est une petite animation. Avancez à votre rythme.', lesson: 'Leçon', seen: 'vue', nextLesson: 'Leçon suivante', tryIt: 'Essayer avec ma famille',
    casesT: 'Les cas célèbres', casesSub: 'Des familles réelles ou d’école, tranchées par le Prophète ﷺ, les Compagnons et les savants.', watch: 'Voir le partage', caseTag: 'Cas célèbre',
    srcT: 'D’où viennent ces règles ?', srcSub: 'Chaque part affichée renvoie à un verset, un hadith ou une page de livre que vous pouvez ouvrir.',
    consT: 'Le consensus des savants', consSub: 'Les points sur lesquels les savants sont tous d’accord, notés par Ibn al-Mundhir dans son livre al-Ijmâ’ il y a plus de mille ans.', cons: 'Consensus des savants', consNo: 'point {n}', consBook: 'Ibn al-Mundhir, al-Ijmâ’', lawT: 'Lois et avis d’aujourd’hui', srcCount: '{a} versets, {b} hadiths, {c} points de consensus et {d} livres, avec un lien vers chaque page.',
    versesT: 'Le Coran', hadithT: 'Les hadiths', booksT: 'Les livres des quatre écoles', faqT: 'Questions fréquentes', limitsT: 'Ce que l’app ne calcule pas',
    meaning: 'Sens du texte, rédigé pour l’app. Pour une traduction reconnue, ouvrez le verset sur quran.com.', meaningH: 'Sens du texte, rédigé pour l’app.',
    offline: 'Nasib est enregistré sur cet appareil : il marche aussi sans réseau.', testedT: 'Comment le calcul est vérifié', tested: 'Le calcul a été testé sur 105 exemples chiffrés dans les livres, 2 exemples de la pratique marocaine et 28 points de consensus. Un second moteur, écrit à part, donne le même résultat pour plus de 130 000 familles et 115 000 cas particuliers, dans les quatre écoles. Plus de 400 000 phrases d’explication ont aussi été contrôlées, chacune avec la famille où elle apparaît.',
    foot: 'Nasib aide à comprendre et à préparer. Ce n’est ni une fatwa, ni un acte de notaire.',
    gfOpt: { GF_share: 'partager comme un frère', GF_third: 'prendre 1/3 de tout', GF_third_rest: 'prendre 1/3 du reste', GF_sixth_min: 'garder 1/6 de tout' },
    sum: { title: 'Partage de l’héritage selon l’islam', man: 'Défunt : un homme', woman: 'Défunte : une femme', school: 'École', gets: 'Héritent', no: 'N’héritent pas', made: 'Calculé avec Nasib. À faire valider par un savant ou un notaire.' },
  },
  dec: { m: ['le défunt', 'du défunt'], f: ['la défunte', 'de la défunte'] },
  desc: ['un enfant', 'des enfants', 'un petit-enfant par un fils', 'des petits-enfants par un fils'], sons: ['un fils', 'des fils', 'un petit-fils par un fils', 'des petits-fils par un fils'],
  one: s => s.replace(/^le /, 'un ').replace(/^la /, 'une ').replace(/^l’(?=oncle)/, 'un ').replace(/^l’(?=épouse)/, 'une '),
  heirs: {
    H: ['Époux', '', 'l’époux', '', 'à l’époux', ''],
    W: ['Épouse', '', 'l’épouse', 'les {n} épouses', 'à l’épouse', 'aux {n} épouses'],
    S: ['Fils', '', 'le fils', 'les {n} fils', 'au fils', 'aux {n} fils'],
    D: ['Fille', '', 'la fille', 'les {n} filles', 'à la fille', 'aux {n} filles'],
    SS: ['Petit-fils', 'par un fils', 'le petit-fils', 'les {n} petits-fils', 'au petit-fils', 'aux {n} petits-fils'],
    SD: ['Petite-fille', 'par un fils', 'la petite-fille', 'les {n} petites-filles', 'à la petite-fille', 'aux {n} petites-filles'],
    F: ['Père', '', 'le père', '', 'au père', ''],
    M: ['Mère', '', 'la mère', '', 'à la mère', ''],
    GF: ['Grand-père', 'côté père', 'le grand-père', '', 'au grand-père', ''],
    GMp: ['Grand-mère', 'côté père', 'la grand-mère côté père', '', 'à la grand-mère côté père', ''],
    GMm: ['Grand-mère', 'côté mère', 'la grand-mère côté mère', '', 'à la grand-mère côté mère', ''],
    FB: ['Frère', 'mêmes parents', 'le frère', 'les {n} frères', 'au frère', 'aux {n} frères'],
    FS: ['Sœur', 'mêmes parents', 'la sœur', 'les {n} sœurs', 'à la sœur', 'aux {n} sœurs'],
    PB: ['Demi-frère', 'côté père', 'le demi-frère côté père', 'les {n} demi-frères côté père', 'au demi-frère côté père', 'aux {n} demi-frères côté père'],
    PS: ['Demi-sœur', 'côté père', 'la demi-sœur côté père', 'les {n} demi-sœurs côté père', 'à la demi-sœur côté père', 'aux {n} demi-sœurs côté père'],
    MB: ['Demi-frère', 'côté mère', 'le demi-frère côté mère', 'les {n} demi-frères côté mère', 'au demi-frère côté mère', 'aux {n} demi-frères côté mère'],
    MS: ['Demi-sœur', 'côté mère', 'la demi-sœur côté mère', 'les {n} demi-sœurs côté mère', 'à la demi-sœur côté mère', 'aux {n} demi-sœurs côté mère'],
    FBS: ['Neveu', 'fils du frère', 'le neveu, fils du frère,', 'les {n} neveux, fils du frère,', 'au neveu, fils du frère', 'aux {n} neveux, fils du frère'],
    PBS: ['Neveu', 'fils du demi-frère, côté père', 'le neveu, fils du demi-frère,', 'les {n} neveux, fils du demi-frère,', 'au neveu, fils du demi-frère', 'aux {n} neveux, fils du demi-frère'],
    FU: ['Oncle', 'frère du père', 'l’oncle, frère du père,', 'les {n} oncles, frères du père,', 'à l’oncle, frère du père', 'aux {n} oncles, frères du père'],
    PU: ['Oncle', 'demi-frère du père, côté père', 'l’oncle, demi-frère du père,', 'les {n} oncles, demi-frères du père,', 'à l’oncle, demi-frère du père', 'aux {n} oncles, demi-frères du père'],
    FUS: ['Cousin', 'fils de l’oncle', 'le cousin, fils de l’oncle,', 'les {n} cousins, fils de l’oncle,', 'au cousin, fils de l’oncle', 'aux {n} cousins, fils de l’oncle'],
    PUS: ['Cousin', 'fils du demi-frère du père', 'le cousin, fils du demi-frère du père,', 'les {n} cousins, fils du demi-frère du père,', 'au cousin, fils du demi-frère du père', 'aux {n} cousins, fils du demi-frère du père'],
  },
  icons: { '#fun': 'Funérailles', '#debt': 'Dettes', '#will': 'Testament', '#lost': 'Disparu', '#heirs': 'Héritiers', '#adopt': 'Enfant adopté', '#step': 'Beaux-enfants', '#inlaw': 'Beaux-parents', '#ex': 'Ex-conjoint', '#harm': 'Meurtrier', '#faith': 'Autre religion', '#treasury': 'Trésor public' },
  notes: { kids: 'avec enfants', nokids: 'sans enfants', alone: 'seule', two: 'deux ou plus', many: 'à plusieurs', norel: 'sans enfants', ofson: 'du fils décédé', lost: 'disparu' },
  cap: {
    intro: p => `${p.Dec} laisse ${p.n} proche${s(p.n)}. La rosace dorée, c’est tout l’héritage : 24 pièces à partager.`,
    before: () => 'Avant le partage, on paie les funérailles, puis les dettes, puis le testament, limité à 1/3. On partage ce qui reste.',
    beforeAmt: p => `Sur ${p.gross}, on retire d’abord les funérailles, les dettes et le legs. Il reste ${p.net} à partager.`,
    block_closer: p => `${p.By} ${p.byPl ? 'sont plus proches' : 'est plus proche'} ${p.decOf} : ${p.who} ${p.pl ? 'n’héritent' : 'n’hérite'} pas.`,
    block_fuller: p => `Au même rang, le lien par le père et la mère passe avant le lien par le père seul : ${p.who} ${p.pl ? 'n’héritent' : 'n’hérite'} pas.`,
    block_mother: p => `La mère est en vie : ${p.who} ${p.pl ? 'n’héritent' : 'n’hérite'} pas.`,
    block_link: () => 'Le père est en vie : sa propre mère n’hérite pas à côté de lui. Chez les hanbalites, elle hérite quand même.',
    block_stronger: p => `${p.By} ${p.byPl ? 'ont' : 'a'} le même père et la même mère que ${p.dec} : ${p.byPl ? 'ils passent' : 'il passe'} avant ${p.who}.`,
    block_sisterresid: p => `Avec une ${p.gd ? 'petite-fille par un fils' : 'fille'}, ${p.by} ${p.byPl ? 'prennent' : 'prend'} le reste, comme le ferait un frère. ${p.Who} ${p.pl ? 'n’héritent' : 'n’hérite'} donc pas.`,
    block_kalala: p => `Les frères et sœurs côté mère héritent seulement s’il n’y a ni enfant, ni petit-enfant par un fils, ni père, ni grand-père. Ici, il y a ${p.by}.`,
    block_two_D: p => `${p.By} prennent déjà les 2/3 réservés aux filles. Sans petit-fils à ses côtés, ${p.who} ${p.pl ? 'n’ont' : 'n’a'} rien.`,
    block_two_FS: p => `${p.By} prennent déjà les 2/3 réservés aux sœurs. Sans demi-frère à ses côtés, ${p.who} ${p.pl ? 'n’ont' : 'n’a'} rien.`,
    block_muadda: p => `${p.Who} ${p.pl ? 'ont compté' : 'a compté'} dans le calcul face au grand-père, mais ${p.by} ${p.byPl ? 'passent' : 'passe'} avant.`,
    H_half: p => `L’époux reçoit ${p.fr} : la défunte n’a ni enfant, ni petit-enfant par un fils.`,
    H_quarter: p => `L’époux reçoit ${p.fr}, car la défunte a ${p.kids}.`,
    W_quarter: p => `${p.Who} ${p.pl ? 'se partagent' : 'reçoit'} ${p.fr} : le défunt n’a ni enfant, ni petit-enfant par un fils.`,
    W_eighth: p => `${p.Who} ${p.pl ? 'se partagent' : 'reçoit'} ${p.fr}, car le défunt a ${p.kids}.`,
    M_third: p => `La mère reçoit ${p.fr} : ni enfant, ni petit-enfant par un fils, et moins de deux frères ou sœurs.`,
    M_sixth_desc: p => `La mère reçoit ${p.fr}, car ${p.dec} a ${p.kids}.`,
    M_sixth_sib: p => `La mère reçoit ${p.fr} au lieu de 1/3, car il y a au moins deux frères ou sœurs, même s’ils n’héritent pas.`,
    M_third_rest: p => `Jugement de Omar : la mère reçoit le tiers de ce qui reste après ${p.spouse}, soit ${p.fr}. Le père garde le double.`,
    GM_sixth: p => `${p.Who} reçoit ${p.fr}, car ${p.dad ? 'la mère et le père ne sont plus là' : 'la mère n’est plus là'}.`,
    GM_sixth_F: p => `${p.Who} reçoit ${p.fr}, car la mère n’est plus là. Le père est en vie, mais chez les hanbalites il ne bloque pas sa propre mère.`,
    GM_shared: p => `${p.dad ? 'La mère et le père ne sont plus là' : 'La mère n’est plus là'} : les deux grands-mères se partagent 1/6 à égalité.`,
    F_sixth: p => `Le père reçoit ${p.fr}, car ${p.dec} a ${p.boy}.`,
    F_sixth_rest: p => `Le père reçoit d’abord ${p.fr}. Comme il n’y a ni fils, ni petit-fils par un fils, il prendra aussi le reste.`,
    F_sixth_full: p => `Le père reçoit ${p.fr}. Sans fils ni petit-fils, il prendrait aussi le reste, mais il ne reste rien.`,
    GF_sixth: p => `Le grand-père prend la place du père : ${p.fr}, car ${p.dec} a ${p.boy}.`,
    GF_sixth_rest: p => `Le grand-père prend la place du père : d’abord ${p.fr}, puis le reste, car il n’y a ni fils, ni petit-fils par un fils.`,
    GF_sixth_full: p => `Le grand-père prend la place du père : ${p.fr}. Sans fils ni petit-fils, il prendrait aussi le reste, mais il ne reste rien.`,
    D_half: p => `La fille reçoit ${p.fr} : elle est seule, sans frère.`,
    D_twothirds: p => `${p.Who} se partagent ${p.fr}, car elles n’ont pas de frère.`,
    SD_half: p => `Sans enfant direct, la petite-fille prend la place d’une fille : ${p.fr}.`,
    SD_twothirds: p => `Sans enfant direct, ${p.who} prennent la place des filles : ${p.fr} ensemble.`,
    SD_sixth: p => `${p.Who} ${p.pl ? 'reçoivent' : 'reçoit'} ${p.fr} : avec la moitié de la fille, on atteint les 2/3 réservés aux filles.`,
    FS_half: p => `La sœur reçoit ${p.fr} : elle n’a pas de frère, et il n’y a ni enfant, ni petit-enfant par un fils, ni père, ni grand-père.`,
    FS_twothirds: p => `${p.Who} se partagent ${p.fr} : elles n’ont pas de frère, et il n’y a ni enfant, ni petit-enfant par un fils, ni père, ni grand-père.`,
    PS_half: p => `Sans frère ni sœur de mêmes parents, la demi-sœur côté père prend la place de la sœur : ${p.fr}.`,
    PS_twothirds: p => `Sans frère ni sœur de mêmes parents, ${p.who} prennent la place des sœurs : ${p.fr} ensemble.`,
    PS_sixth: p => `${p.Who} ${p.pl ? 'reçoivent' : 'reçoit'} ${p.fr} : avec la moitié de la sœur, on atteint les 2/3 réservés aux sœurs.`,
    MU_sixth: p => `${p.Who} reçoit ${p.fr} : c’est la part d’un seul frère ou d’une seule sœur côté mère.`,
    MU_third: p => `Les frères et sœurs côté mère se partagent ${p.fr} à égalité : ici, un homme et une femme reçoivent autant.`,
    mushtaraka: p => `Cas spécial : les parts fixes ont tout pris. Comme ${p.who} ${p.pl ? 'ont' : 'a'} aussi la même mère, on partage le 1/3 à égalité entre tous.`,
    rest_one: p => `Le reste, ${p.rest}, va ${p.to} : ${p.pl ? 'ce sont les hommes les plus proches' : 'c’est l’homme le plus proche'} du côté du père.`,
    rest_son: p => `Le reste, ${p.rest}, va ${p.to}.`,
    rest_kids: p => `Le reste, ${p.rest}, va aux enfants : 2 parts pour un fils, 1 part pour une fille.`,
    rest_grandkids: p => `Le reste, ${p.rest}, va aux petits-enfants : 2 parts pour un garçon, 1 part pour une fille.`,
    rest_sibs: p => `Le reste, ${p.rest}, va aux frères et sœurs : 2 parts pour un frère, 1 part pour une sœur.`,
    rest_F: p => `Sans enfant ni petit-enfant par un fils, le père prend tout le reste : ${p.rest}.`,
    rest_F2: p => `Le reste, ${p.rest}, revient aussi au père.`,
    rest_GF: p => `Le grand-père prend la place du père et tout le reste : ${p.rest}.`,
    rest_GF2: p => `Le reste, ${p.rest}, revient aussi au grand-père.`,
    rest_sisD: p => `Avec une ${p.gd ? 'petite-fille par un fils' : 'fille'}, ${p.who} ${p.pl ? 'n’ont pas de part fixe : elles prennent' : 'n’a pas de part fixe : elle prend'} le reste, ${p.rest}.`,
    nothing: p => `Il ne reste rien pour ${p.who} : les parts fixes ont tout pris.`,
    awl: p => `Les parts demandées font ${p.to}/${p.from} : c’est trop. On divise l’héritage en ${p.to} au lieu de ${p.from}, et chacun est réduit dans la même proportion.`,
    radd: p => `Il reste ${p.rest}, et aucun homme du côté du père pour le prendre. Ce reste revient ${p.to}${p.sp ? `, mais pas ${p.sp}` : ''}.`,
    raddAll: p => `Il reste ${p.rest}. Selon l’article 349 du Code marocain, ce reste revient à tous les héritiers, époux compris, selon leur part.`,
    treasury: p => `Il reste ${p.rest} sans héritier. Dans l’avis ancien choisi ici, ce reste va au Trésor public.`,
    residue: p => `Il reste ${p.rest} que ${p.sp} ne ${p.spPl ? 'prennent' : 'prend'} pas. Il va aux parents éloignés, comme les enfants des filles ou les tantes, sinon au Trésor public.`,
    gf: p => `Face aux frères et sœurs, le grand-père prend la meilleure option : ${p.best}. Cela lui donne ${p.fr}.`,
    gf_min: p => `Le grand-père garde au moins 1/6. Il ne reste alors rien pour ${p.who}.`,
    sib_gf: p => `Le reste, ${p.rest}, va ${p.to}${p.both ? ' : 2 parts pour un frère, 1 part pour une sœur' : ''}.`,
    fs_muadda: p => `La sœur passe avant les demi-frères et demi-sœurs. Elle prend jusqu’à la moitié : ${p.fr}.`,
    pat_muadda: p => `Ce qui dépasse, ${p.fr}, va ${p.to}.`,
    gf_malik: p => `École malikite : le grand-père prend tout le reste, ${p.rest}. Il bloque les frères et sœurs côté mère et garde la part qu’ils auraient prise.`,
    akd1: () => 'Cas spécial, l’Akdariyya : la sœur garde une part fixe de 1/2, et le grand-père 1/6.',
    akd3: p => `Puis le grand-père et la sœur réunissent leurs parts, ${p.pool}, et partagent : 2 pour lui, 1 pour elle.`,
    final: () => 'Partage terminé : tout l’héritage est réparti. Touchez une personne pour savoir pourquoi.',
    finalResidue: p => `Partage terminé. Une part de ${p.rest} n’a pas d’héritier parmi ces proches.`,
  },
  lessons: {
    avant: { t: 'Avant de partager', d: 'Funérailles, dettes, testament', s: [
      'On ne partage pas tout de suite. Trois choses passent avant les héritiers. Exemple : une personne laisse 24 000 €, une pièce vaut 1 000 €.',
      'D’abord les funérailles : lavage, linceul, enterrement, sans excès. Ici, 1 000 €.',
      'Ensuite, toutes les dettes. Ici, 5 000 €. Il reste 18 000 €.',
      'Puis le testament : 1/3 au maximum de ce qui reste, donc 6 000 €. On ne lègue pas à un héritier, sauf si les autres héritiers acceptent.',
      'Ce qui reste, 12 000 €, c’est l’héritage. C’est cette part que l’app partage.'] },
    qui: { t: 'Qui peut hériter ?', d: 'Le mariage et le sang', s: [
      'Deux liens donnent droit à l’héritage : le mariage et le sang.',
      'Certains proches ne sont jamais écartés : l’époux ou l’épouse, le père, la mère, le fils et la fille.',
      'D’autres héritent seulement si personne de plus proche ne les bloque : petits-enfants par un fils, grand-père côté père, grands-mères, frères et sœurs. Puis, du côté du père : fils d’un frère, oncles et cousins.',
      'Ces personnes n’héritent pas : enfant adopté, beaux-enfants, beaux-parents, ex-conjoint. On peut leur laisser un legs, jusqu’à 1/3.',
      'Deux choses coupent aujourd’hui le droit d’hériter : avoir tué volontairement la personne, et ne pas avoir la même religion qu’elle.'] },
    six: { t: 'Les six parts du Coran', d: '1/2, 1/4, 1/8, 2/3, 1/3, 1/6', s: [
      'Le Coran fixe six parts. Sur une rosace de 24 pièces, elles tombent toutes juste.',
      'La moitié, 12 pièces : par exemple l’époux sans enfants, une fille seule, ou une sœur seule quand il n’y a ni enfants ni père.',
      'Le quart, 6 pièces : l’époux avec enfants, l’épouse sans enfants.',
      'Le huitième, 3 pièces : l’épouse avec enfants. Plusieurs épouses se le partagent.',
      'Les deux tiers, 16 pièces : deux filles ou plus, ou deux sœurs ou plus, sans frère à leurs côtés.',
      'Le tiers, 8 pièces : la mère, quand il n’y a ni enfants, ni deux frères et sœurs ou plus. Ou plusieurs frères et sœurs côté mère.',
      'Le sixième, 4 pièces : par exemple le père ou la mère quand il y a des enfants, la grand-mère, un seul frère ou une seule sœur côté mère.'] },
    voile: { t: 'Le plus proche bloque', d: 'Le voile, « hajb »', s: [
      'En arabe, cette règle s’appelle hajb, le voile. Le plus proche cache le plus éloigné.',
      'Le fils bloque le petit-fils, le frère et l’oncle.',
      'Le père bloque le grand-père. Il bloque aussi les frères et sœurs.',
      'La mère bloque les grands-mères.',
      'Sans le fils et sans le père, le petit-fils et le grand-père retrouvent leur place.',
      'Parfois, le voile est partiel. Sans enfants, l’époux reçoit 1/2.',
      'Avec un enfant, l’époux n’est pas bloqué : sa part passe de 1/2 à 1/4.'] },
    reste: { t: 'Qui prend le reste ?', d: 'Le plus proche du côté du père', s: [
      'Les parts fixes sortent d’abord. Ici, l’épouse prend 1/8 : 3 pièces.',
      'Il reste 21 pièces. Elles vont à l’homme le plus proche : le fils. Sa sœur partage avec lui : 2 parts pour lui, 1 part pour elle.',
      'Résultat : 14 pièces pour le fils, 7 pour la fille, 3 pour l’épouse.',
      'Sans fils, le reste irait au petit-fils par un fils, puis au père. Viennent ensuite, dans l’ordre : le grand-père et les frères, le neveu, l’oncle, le cousin.'] },
    femme: { t: 'Homme et femme', d: 'Le double, l’égalité, ou plus', s: [
      'Entre un fils et une fille : 2 parts pour lui, 1 part pour elle.',
      'Entre le père et la mère, quand il y a un fils : la même part, 1/6 chacun.',
      'Entre un frère et une sœur côté mère : la même part, 1/6 chacun ici.',
      'Une femme peut recevoir plus qu’un homme. Ici, la fille reçoit 1/2, deux fois plus que l’époux et deux fois plus que le père.',
      'La règle du double vaut entre enfants, entre frères et sœurs du même père, et entre époux et épouse dans la même situation. Ailleurs, tout dépend de la famille.'] },
    awl: { t: 'Quand il n’y a pas assez', d: 'La réduction, « ’awl »', s: [
      'Une femme laisse son époux et deux sœurs. L’époux a droit à 1/2 : 12 pièces.',
      'Les deux sœurs ont droit à 2/3 : 16 pièces. Cela fait 28 pièces, et il n’y en a que 24.',
      'Un cas pareil est arrivé sous le calife Omar. Il consulte les Compagnons, et al-Abbas propose de réduire tout le monde.',
      'On divise l’héritage en 7 au lieu de 6. L’époux a 3/7, les sœurs 4/7. Chacun perd dans la même proportion.'] },
    radd: { t: 'Quand il reste quelque chose', d: 'Le retour, « radd »', s: [
      'Un homme laisse sa mère et une fille. La mère reçoit 1/6, la fille 1/2.',
      'Il reste 8 pièces, et aucun homme du côté du père pour les prendre.',
      'Le reste revient aux héritières, selon leur part : 1/4 pour la mère, 3/4 pour la fille.',
      'L’époux ou l’épouse ne prend pas ce reste. Au Maroc, la loi le partage entre tous, époux compris (article 349).'] },
    ecoles: { t: 'Les quatre écoles', d: 'Où elles diffèrent', s: [
      'Les quatre écoles sont d’accord sur presque tout. Voici les différences les plus connues.',
      'Grand-père et frère. Chez les hanafites, le grand-père est comme un père : il bloque le frère.',
      'Chez les malikites, les chaféites et les hanbalites, le grand-père partage avec le frère.',
      'Époux, mère, frères côté mère et frère : les hanafites et les hanbalites ne laissent rien au frère.',
      'Les malikites et les chaféites font entrer le frère dans le tiers des frères côté mère.',
      'La grand-mère côté père, quand le père est en vie : seule l’école hanbalite lui donne 1/6.',
      'L’app calcule les quatre. Dans le résultat, vous les voyez côte à côte.'] },
    apart: { t: 'Les cas particuliers', d: 'Enfant à naître, disparu, décès en chaîne, legs marocain', s: [
      'Quatre situations demandent un calcul à part. L’app les calcule dans l’onglet Famille, sous « Cas particuliers ».',
      'Une épouse est enceinte. L’enfant hérite s’il naît vivant. Si l’on partage avant, l’épouse et le fils reçoivent seulement ce qui est sûr. Le reste est gardé jusqu’à la naissance (calcul hanafite).',
      'Une femme laisse son époux et une fille, et son fils a disparu. On calcule avec lui, puis sans lui, et chacun reçoit la plus petite de ses deux parts : ici 1/4 et 1/4. Le reste est gardé jusqu’à avoir des nouvelles.',
      'Un homme laisse un fils et une fille. Le fils meurt avant le partage : ses 2/3 sont déjà à lui.',
      'Sa part passe donc à ses propres héritiers. Il laisse deux garçons : chacun reçoit 1/3, comme leur tante.',
      'Un fils est mort avant son père et laisse un garçon. Au Maroc, la loi donne à ce garçon un legs : la part de son père, mais jamais plus de 1/3.'] },
  },
  cases: {
    saad: ['Les filles de Sa’d', 'Sa’d ibn ar-Rabî’ meurt à Uhud. Son frère prend tout, et sa veuve vient se plaindre. Les versets de l’héritage descendent, et le Prophète ﷺ fait donner leur part aux deux filles et à leur mère.', 'Le frère, qui avait tout pris, garde seulement le reste.'],
    masud: ['Le jugement d’Ibn Mas’ûd', 'On demande la part d’une fille, d’une petite-fille et d’une sœur. Abû Mûsâ oublie la petite-fille. Ibn Mas’ûd le corrige avec le jugement du Prophète ﷺ.', 'Fille et petite-fille atteignent ensemble 2/3. La sœur prend le reste.'],
    omar1: ['Les deux cas de Omar : l’époux', 'Une femme laisse son époux, son père et sa mère. Avec un tiers complet, la mère aurait le double du père. Omar lui donne le tiers de ce qui reste après l’époux.', 'Les quatre écoles ont suivi ce jugement.'],
    omar2: ['Les deux cas de Omar : l’épouse', 'Même question avec une épouse, un père et une mère. La mère reçoit encore le tiers du reste.', 'L’épouse et la mère reçoivent chacune 1/4, le père 1/2.'],
    minbar: ['La question posée à Ali en chaire', 'Ali est en plein sermon quand on l’interroge : une épouse, deux filles, un père et une mère. Il répond sans s’arrêter : « Son huitième est devenu un neuvième. »', 'Les parts font 27/24 : tout le monde est réduit.'],
    mubahala: ['La mubâhala', 'Un époux, une mère et une sœur demandent 1/2, 1/3 et 1/2. Omar applique la réduction. Plus tard, Ibn Abbas la conteste et propose un serment solennel, la mubâhala.', 'On passe de 6 parts à 8. Les quatre écoles suivent Omar.'],
    furukh: ['Dix parts au lieu de six', 'Un époux, une mère, deux sœurs et deux demi-sœurs côté mère. Le juge Shurayh donne à l’époux 3 parts sur 10. L’homme va se plaindre partout qu’il n’a reçu « ni la moitié ni le tiers ».', 'C’est la plus forte réduction pour une base de six.'],
    dinar: ['Le dinar de la sœur', 'Un homme laisse 600 dinars, une épouse, une mère, deux filles, douze frères et une sœur. La sœur reçoit un seul dinar et se plaint à Ali. Il devine toute la famille et confirme.', 'Le reste est de 25 dinars : 2 pour chaque frère, 1 pour la sœur.'],
    aramil: ['Dix-sept femmes, dix-sept dinars', 'Trois épouses, deux grands-mères, quatre demi-sœurs côté mère et huit demi-sœurs côté père. L’héritage est de 17 dinars.', 'La base 12 passe à 17 : chaque femme reçoit exactement un dinar.'],
    pierre: ['« Supposez que notre père soit une pierre »', 'Un époux, une mère, deux demi-frères côté mère et un frère. Les parts fixes prennent tout. Le frère proteste devant Omar : il a la même mère que les autres.', 'Malikites et chaféites le font partager. Hanafites et hanbalites, non.'],
    akdar: ['L’Akdariyya', 'Un époux, une mère, un grand-père et une sœur. Ce cas trouble la méthode de Zayd ibn Thâbit. C’est le seul où la sœur a une part fixe à côté du grand-père.', 'On passe de 6 à 9, puis à 27 : 9, 6, 8 et 4.'],
    malik: ['La Mâlikiyya', 'Un époux, une mère, un grand-père, un demi-frère côté père et deux demi-frères côté mère. Selon les livres, c’est le seul point où Mâlik s’écarte de Zayd ibn Thâbit.', 'Chez les malikites, le grand-père prend tout le reste.'],
  },
  sp: {
    go: 'Calculer ce legs', t: 'Cas particuliers', help: 'Choisissez un cas seulement s’il vous concerne.', on: 'Cas particulier', off: 'Enlever ce cas',
    pick: { unborn: ['Une femme est enceinte', 'Un héritier va naître'], lost: ['Un héritier a disparu', 'On ne sait pas s’il est en vie'], chain: ['Des héritiers sont morts ensuite', 'Un ou plusieurs, avant le partage'], bequest: ['Un fils ou une fille est mort avant', 'Legs obligatoire de la loi marocaine'] },
    kinQ: 'Pour la personne décédée, cet enfant sera', kin: { D: 'Son enfant', G: 'L’enfant de son fils', F: 'Son frère ou sa sœur, mêmes parents', P: 'Son frère ou sa sœur, côté père', M: 'Son frère ou sa sœur, côté mère' },
    lostQ: 'Qui a disparu ?', lostHelp: 'Ne comptez pas cette personne dans la famille plus haut.', gone: ['disparu', 'disparue'],
    baby: 'À naître', nowT: 'Ce qui est sûr aujourd’hui', heldT: { unborn: 'Gardé jusqu’à la naissance', lost: 'Gardé jusqu’à avoir des nouvelles' }, held: 'gardé', birthsT: { unborn: 'Les parts selon la naissance', lost: 'Les parts dans les deux cas' }, births: { now: 'Sûr', alive: 'En vie', dead: 'Déjà mort', none: 'Pas né vivant', boy: 'Garçon', girl: 'Fille', boys: '2 garçons', girls: '2 filles', both: 'Un de chaque' },
    after: { unborn: 'Après la naissance, refaites le calcul avec l’enfant. Chacun reçoit alors ce qui lui manque. S’il naît plus d’enfants que prévu, les héritiers rendent la différence.', lost: 'Si la personne est en vie, elle reçoit sa part, et les autres ce qui leur manque. Si elle était déjà morte, ou si un juge la déclare morte, ce qui est gardé va aux autres héritiers.' }, schoolsT: 'Ce qui est sûr, selon les quatre écoles',
    whoQ: i => `${nth(i)} décès : qui est mort ?`, addEv: 'Ajouter un autre décès', delEv: 'Enlever ce décès', none: 'Cette personne n’avait rien reçu : il n’y a rien à partager.', whoNo: 'Ajoutez d’abord des héritiers à la première famille.', linkQ: 'Que sont les survivants pour cette personne ?', no: 'N’hérite pas', notHere: 'Ceux qui n’héritent pas de cette personne', odd: 'Lien non calculé', oddNote: 'Attention : un lien plus éloigné n’est pas calculé ici. Demandez l’aide d’un savant.', addQ: 'Ses autres proches', addHelp: 'Ajoutez ici sa propre famille, si elle n’est pas déjà citée plus haut.',
    twoT: 'Les partages, un par un', turn: i => `${nth(i)} partage`, fam: i => `famille du ${nth(i)} défunt`, rel: i => `Pour le ${nth(i)} défunt`,
    deadQ: 'Qui est mort avant ?', deadS: ['Un fils', 'Une fille'], late: ['Fils décédé', 'Fille décédée'], boys: 'Ses garçons', girls: 'Ses filles', parQ: ['Sa mère est en vie', 'Son père est en vie'], spQ: ['Sa veuve est en vie', 'Son veuf est en vie'], halfQ: 'Les enfants vivants ont un autre père', add: 'Ajouter un enfant décédé', del: 'Enlever cet enfant',
    mum: { W: 'Son épouse enceinte hérite aussi : ajoutez-la dans la famille.', M: 'Sa mère enceinte hérite aussi : ajoutez-la dans la famille.' }, only: 'Ce calcul porte seulement sur les biens de la première personne décédée. Sur la part de chaque personne morte ensuite, on paie d’abord ses dettes et son testament. Ses autres biens se partagent à part.',
    tap: 'Touchez une personne pour voir le détail.', legs: 'Legs obligatoire', by: ['enfant du fils décédé', 'enfant de la fille décédée'], law: 'Calcul selon le Code marocain : école malikite, et le reste partagé entre tous (article 349). Ce legs n’est pas dû aux petits-enfants qui ont déjà reçu autant du défunt, par don ou par testament. S’ils ont reçu moins, on complète (article 371).',
    will: 'Un testament et ce legs ensemble : l’app ne calcule pas ce cas. Le testament n’est pas compté ici. Voyez un adoul ou un notaire.', kidsNo: 'Indiquez ses enfants pour voir le legs.',
    cap: {
      unb_start: () => 'Un enfant va naître. Il hérite s’il naît vivant. On calcule donc le partage pour plusieurs naissances possibles.',
      unb_none: () => 'S’il ne naît pas vivant, il n’hérite pas. Voici le partage sans lui.',
      unb_boy: p => p.fr ? `Si c’est un garçon, il reçoit ${p.fr}.` : 'Si c’est un garçon, il ne reçoit rien.',
      unb_girl: p => p.fr ? `Si c’est une fille, elle reçoit ${p.fr}.` : 'Si c’est une fille, elle ne reçoit rien.',
      unb_boys: p => p.fr ? `Si ce sont deux garçons, ils reçoivent ${p.fr} ensemble.` : 'Si ce sont deux garçons, ils ne reçoivent rien.',
      unb_girls: p => p.fr ? `Si ce sont deux filles, elles reçoivent ${p.fr} ensemble.` : 'Si ce sont deux filles, elles ne reçoivent rien.',
      unb_both: p => p.fr ? `Si c’est un garçon et une fille, ils reçoivent ${p.fr} ensemble.` : 'Si c’est un garçon et une fille, ils ne reçoivent rien.',
      unb_hanafi: p => `École hanafite : on prévoit un seul enfant. Chacun reçoit sa part la plus petite, et on garde ${p.fr} jusqu’à la naissance.`,
      unb_hanbali: p => `École hanbalite : on prévoit jusqu’à deux enfants. Chacun reçoit sa part la plus petite, et on garde ${p.fr} jusqu’à la naissance.`,
      unb_shafii: p => `École chaféite : on ne fixe pas le nombre d’enfants. Chacun reçoit seulement ce qui ne peut plus baisser, et on garde ${p.fr} jusqu’à la naissance.`,
      unb_maliki: () => 'École malikite : on attend la naissance. Rien n’est partagé avant.',
      unb_same: p => `Ici, ${['la naissance', 'la naissance d’un seul enfant', 'la naissance d’un ou deux enfants'][p.plan]} ne change aucune part. Tout peut être partagé maintenant.`,
      lo_start: p => `${p.One} a disparu. On ne sait pas si cette personne est encore en vie. On fait donc deux calculs.`,
      lo_alive: p => p.fr ? `Si ${p.fem ? 'elle' : 'il'} est en vie, ${p.fem ? 'elle' : 'il'} reçoit ${p.fr}.` : `Même en vie, ${p.fem ? 'elle' : 'il'} ne reçoit rien ici. Mais sa présence peut changer la part des autres.`,
      lo_dead: p => p.fem ? 'Si elle était déjà morte, voici le partage sans elle.' : 'S’il était déjà mort, voici le partage sans lui.',
      lo_end: p => `Chacun reçoit la plus petite de ses deux parts. On garde ${p.fr} jusqu’à avoir des nouvelles, ou jusqu’à la décision d’un juge.`,
      lo_same: () => 'Ici, cette disparition ne change aucune part. Tout peut être partagé maintenant.',
      ch_first: p => !p.fr ? 'Voici le premier partage.' : p.n > 1 ? `Voici le premier partage. Chaque ${p.nom} reçoit ${p.fr}.` : `Voici le premier partage. ${p.Who} reçoit ${p.fr}.`,
      ch_die: p => `Avant le partage des biens, ${p.one} meurt aussi. Sa part, ${p.fr}, passe à ses propres héritiers.`,
      ch_next: p => `Ensuite, ${p.one} meurt à son tour. Sa part, ${p.fr} de tout l’héritage, passe à ses propres héritiers.`,
      ch_none: p => `${p.One} meurt aussi, sans avoir rien reçu. Il n’y a rien à partager.`,
      ch_new: () => 'La rosace montre maintenant cette part. On la partage avec les mêmes règles.',
      ch_alone: () => 'Cette personne n’a pas d’héritier ici. Sa part va aux parents éloignés, sinon au Trésor public.',
      ch_sum: () => 'On additionne : voici ce que chacun a maintenant.',
      ch_end: () => 'On additionne tous les partages.',
      bq_start: p => p.n > 1 ? `${p.n} enfants sont morts avant ${p.dec}. Au Maroc, la loi prévoit un legs pour leurs enfants.` : `${p.fem ? 'Une fille est morte' : 'Un fils est mort'} avant ${p.dec}. Au Maroc, la loi prévoit un legs pour ses enfants.`,
      bq_heirs: () => 'Ici, les enfants du fils décédé héritent déjà. La loi ne leur donne pas de legs en plus.',
      bq_alive: p => p.n > 1 ? 'On fait d’abord comme s’ils étaient encore en vie, et on calcule leur part.' : `On fait d’abord comme ${p.fem ? 'si elle était' : 's’il était'} encore en vie. Sa part serait de ${p.fr}.`,
      bq_branch: p => p.all ? `${p.fem ? 'Cette fille' : 'Ce fils'} aurait reçu ${p.fr} de l’héritage. Tout passe à ses enfants.` : `${p.fem ? 'Cette fille' : 'Ce fils'} aurait reçu ${p.fr} de l’héritage. Ses enfants auraient alors ${p.take} de l’héritage, et ses autres héritiers le reste.`,
      bq_cap: p => `Cela ferait ${p.fr} en tout. Ce legs ne dépasse jamais 1/3 : il est ramené à 1/3.`,
      bq_out: p => `Le legs sort d’abord : ${p.fr}. Il reste ${p.rest} pour les héritiers.`,
      bq_end: () => 'Les héritiers se partagent le reste, avec les règles habituelles.',
      p_sure: p => `${['La naissance ne change pas cette part.', 'S’il naît un enfant au plus, cette part ne change pas.', 'S’il naît deux enfants au plus, cette part ne change pas.'][p.plan]} Elle peut être versée maintenant.`,
      p_wait: p => `Rien avant la naissance. S’il naît un enfant au plus, ${p.n > 1 ? 'la part de chacun' : 'cette part'} sera de ${p.max}.`,
      p_low: () => 'Voici le calcul de la part la plus petite.',
      p_range: p => `${['Selon la naissance', 'S’il naît un enfant au plus', 'S’il naît deux enfants au plus'][p.plan]}, ${p.n > 1 ? 'la part de chacun' : 'cette part'} ira de ${p.min} à ${p.max}.`,
      p_zero: p => `Rien avant la naissance. ${['Selon la naissance', 'S’il naît un enfant au plus', 'S’il naît deux enfants au plus'][p.plan]}, ${p.n > 1 ? 'la part de chacun' : 'cette part'} ira de ${p.min} à ${p.max}.`,
      q_sure: () => 'Cette part est la même dans les deux cas. Elle peut être versée maintenant.',
      q_range: p => `Selon les nouvelles, ${p.n > 1 ? 'la part de chacun' : 'cette part'} sera de ${p.min} ou de ${p.max}.`,
      q_zero: p => `Rien pour l’instant. Selon les nouvelles, ${p.n > 1 ? 'la part de chacun' : 'cette part'} sera de ${p.min} ou de ${p.max}.`,
      p_nil: () => 'Rien dans aucun de ces partages.',
      p_kid: p => `${p.n > 1 ? 'Ils reçoivent' : 'Reçoit'} ce legs à la place ${p.n > 1 ? (p.fem ? 'de leur mère' : 'de leur père') : (p.fem ? 'de sa mère' : 'de son père')}.`,
      p_rest: p => `${p.a} de ce qui reste après le legs.`,
    },
  },
  src: {
    q7: ['Sourate 4, verset 7', 'Aux hommes revient une part de ce que laissent les parents et les proches. Aux femmes revient une part de ce que laissent les parents et les proches. Que ce soit peu ou beaucoup, c’est une part obligatoire.'],
    q8: ['Sourate 4, verset 8', 'Si des proches, des orphelins et des pauvres assistent au partage, donnez-leur quelque chose de ces biens et parlez-leur avec bonté.'],
    q11: ['Sourate 4, verset 11', 'Allah vous commande, pour vos enfants : au garçon, l’équivalent de la part de deux filles. S’il n’y a que des filles, plus de deux, à elles les deux tiers. S’il n’y en a qu’une, à elle la moitié. À chacun de ses père et mère, le sixième s’il laisse un enfant. S’il n’a pas d’enfant et que ses parents héritent de lui, à sa mère le tiers. S’il a des frères et sœurs, à sa mère le sixième. Tout cela après un legs ou une dette. De vos parents et de vos enfants, vous ne savez pas qui vous est le plus utile. C’est une obligation fixée par Allah. Allah est Savant et Sage.'],
    q12: ['Sourate 4, verset 12', 'À vous la moitié de ce que laissent vos épouses si elles n’ont pas d’enfant. Si elles ont un enfant, à vous le quart, après un legs ou une dette. À elles le quart de ce que vous laissez si vous n’avez pas d’enfant. Si vous avez un enfant, à elles le huitième, après un legs ou une dette. Si un homme ou une femme meurt sans parents ni enfants, et laisse un frère ou une sœur, à chacun des deux le sixième. S’ils sont plus nombreux, ils partagent le tiers, après un legs ou une dette, sans nuire à personne. C’est un commandement d’Allah. Allah est Savant et Indulgent.'],
    q13: ['Sourate 4, verset 13', 'Voilà les limites fixées par Allah. Celui qui obéit à Allah et à Son Messager, Il le fera entrer dans des jardins où coulent des rivières, pour y rester toujours. C’est la grande réussite.'],
    q14: ['Sourate 4, verset 14', 'Celui qui désobéit à Allah et à Son Messager et dépasse Ses limites, Il le fera entrer dans un feu, pour y rester toujours. Pour lui, un châtiment humiliant.'],
    q176: ['Sourate 4, verset 176', 'Ils te demandent un avis. Dis : Allah vous répond au sujet de celui qui meurt sans parents ni enfants. Si un homme meurt sans enfant et qu’il a une sœur, à elle la moitié de ce qu’il laisse. Et lui hérite d’elle si elle n’a pas d’enfant. Si elles sont deux sœurs, à elles les deux tiers. S’il y a des frères et des sœurs, à un homme l’équivalent de la part de deux femmes. Allah vous explique, pour que vous ne vous égariez pas. Allah connaît toute chose.'],
    q180: ['Sourate 2, verset 180', 'Quand la mort approche de l’un de vous et qu’il laisse des biens, il vous est prescrit de faire un legs aux parents et aux proches, comme il convient. C’est un devoir pour les pieux.', 'Ibn Abbas explique que les parts fixes ont remplacé ce legs pour le père et la mère (Bukhârî 6739). Pour les proches qui n’héritent pas, les quatre écoles le recommandent. D’autres savants, comme Ibn Hazm et at-Tabarî, le disent obligatoire.'],
    q875: ['Sourate 8, verset 75', 'Ceux qui ont cru ensuite, qui ont émigré et lutté avec vous, ceux-là sont des vôtres. Les proches par le sang ont plus de droits les uns envers les autres, dans le Livre d’Allah. Allah connaît toute chose.'],
    q335: ['Sourate 33, verset 5', 'Appelez-les du nom de leurs pères : c’est plus juste auprès d’Allah. Si vous ne connaissez pas leurs pères, ils sont vos frères en religion et vos proches. Vous n’êtes pas fautifs pour une erreur, mais pour ce que vos cœurs ont voulu. Allah est Pardonneur et Miséricordieux.'],
    h_rest: ['Le reste à l’homme le plus proche', 'Donnez les parts fixes à ceux qui y ont droit. Ce qui reste va à l’homme le plus proche.', 'Bukhârî 6735, rapporté aussi par Muslim'],
    h_masud: ['Fille, petite-fille et sœur', 'Je juge comme le Prophète ﷺ a jugé : à la fille la moitié, à la petite-fille le sixième pour compléter les deux tiers, et le reste à la sœur.', 'Bukhârî 6736, paroles d’Ibn Mas’ûd'],
    h_muadh: ['Fille et sœur : la moitié chacune', 'Du vivant du Messager d’Allah ﷺ, Mu’âdh ibn Jabal a jugé chez nous : la moitié à la fille, la moitié à la sœur.', 'Bukhârî 6741'],
    h_saad: ['Les deux filles de Sa’d', 'Donne aux deux filles de Sa’d les deux tiers, donne à leur mère le huitième, et ce qui reste est à toi.', 'Tirmidhî 2092, Abû Dâwûd 2892, Ibn Mâjah 2720'],
    h_third: ['Un tiers, et c’est déjà beaucoup', 'Le tiers, et le tiers est beaucoup. Mieux vaut laisser tes héritiers à l’aise que pauvres, à demander aux gens.', 'Bukhârî 2742, Muslim 1628'],
    h_will: ['Pas de legs pour un héritier', 'Allah a donné à chacun son droit : pas de legs pour un héritier.', 'Abû Dâwûd 2870, Tirmidhî 2120, Ibn Mâjah 2713'],
    h_gm: ['La grand-mère', 'J’étais présent quand le Messager d’Allah ﷺ lui a donné le sixième. Omar dit ensuite aux grands-mères : si vous êtes deux, il est à partager entre vous.', 'Muwatta de Mâlik, Abû Dâwûd 2894, Tirmidhî 2101, Ibn Mâjah 2724. Chaîne discutée, règle admise par les quatre écoles.'],
    h_ali: ['La dette d’abord, et le frère le plus proche', 'Vous lisez « après un legs ou une dette », et le Messager d’Allah ﷺ a fait payer la dette avant le legs. L’homme hérite de son frère de même père et de même mère, et passe avant le demi-frère côté père.', 'Tirmidhî 2094, Ibn Mâjah 2739, rapporté par Ali. Chaîne discutée, règle suivie par les savants.'],
    h_faith: ['Musulman et non-musulman', 'Le musulman n’hérite pas du non-musulman, et le non-musulman n’hérite pas du musulman.', 'Bukhârî 6764, Muslim 1614'],
    h_killer: ['Le meurtrier n’hérite pas', 'Le meurtrier n’a rien de l’héritage.', 'Rapporté par al-Bayhaqî, avec d’autres récits qui le renforcent'],
    h_born: ['Le nouveau-né', 'Quand le nouveau-né crie en naissant, il hérite.', 'Abû Dâwûd 2920'],
    h_uncle: ['L’oncle côté mère', 'L’oncle maternel hérite de celui qui n’a pas d’héritier.', 'Tirmidhî 2103'],
    h_zayd: ['Les enfants du fils', 'Zayd ibn Thâbit : les enfants des fils ont le rang des enfants, s’il n’y a pas d’enfant plus proche. Leurs garçons sont comme des fils, leurs filles comme des filles. L’enfant d’un fils n’hérite pas à côté du fils.', 'Bukhârî, titre du chapitre avant le hadith 6735'],
    b_furud: ['Qui reçoit quelle fraction', 'Les six parts, et la liste de ceux qui y ont droit. La Rahbiyya et la Durra sont des poèmes que les étudiants apprennent par cœur.'],
    b_gfplace: ['Le grand-père à la place du père', 'Quand le père n’est plus là, le grand-père prend sa place, avec trois différences. Dans les deux cas de Omar, la mère garde son tiers complet. Face aux frères et sœurs, il partage, sauf chez Abû Hanîfa. Et il ne bloque pas la mère du père. Sans grand-père, son propre père suit la même règle.'],
    b_order: ['L’ordre à suivre', 'Funérailles, dettes, legs dans la limite du tiers, puis partage entre les héritiers. Un bien donné en gage paie d’abord sa dette, avant même les funérailles. Chez les hanbalites, les funérailles passent avant.'],
    b_hajb: ['Qui bloque qui', 'La liste complète des proches bloqués, et de ceux qui les bloquent.'],
    b_six: ['Les proches jamais écartés', 'Époux, épouse, père, mère, fils et fille ne sont jamais totalement bloqués, à l’unanimité.'],
    b_omar: ['Les deux cas de Omar', 'Avec un époux ou une épouse, un père et une mère, la mère reçoit le tiers du reste. Avec un grand-père à la place du père, elle garde le tiers complet.'],
    b_sib: ['La mère et les frères bloqués', 'Deux frères ou sœurs font passer la mère de 1/3 à 1/6, même s’ils sont bloqués par le père. Ibn Taymiyya est d’un autre avis.'],
    b_awl: ['La réduction (’awl)', 'Les bases 6, 12 et 24 peuvent augmenter : 6 jusqu’à 10, 12 jusqu’à 17, 24 jusqu’à 27. Omar l’a appliquée le premier, sur le conseil d’al-Abbas. Ibn Abbas était d’un autre avis.'],
    b_radd: ['Le retour (radd)', 'Hanafites et hanbalites rendent le reste aux héritiers, sauf aux époux : c’est l’avis de Ali. Mâlik et Shâfi’î le donnent au Trésor public. Leurs élèves plus tardifs le rendent aux héritiers quand le Trésor n’est pas bien géré.'],
    b_code: ['Code marocain, article 349', 'S’il n’y a que des héritiers à part fixe, le reste leur revient selon leur part. Le texte n’exclut pas l’époux ni l’épouse. Le calife Uthmân leur rendait déjà le reste.'],
    b_wajiba: ['Le legs obligatoire au Maroc', 'Les enfants d’un fils ou d’une fille mort avant ses parents reçoivent la part que leur père ou leur mère leur aurait laissée, dans la limite d’un tiers.'],
    b_reform: ['La réforme du Code marocain', 'Fin décembre 2026, le texte n’était pas encore déposé au Parlement. Le Code de la famille de 2004 s’applique.'],
    b_convert: ['Un musulman et ses parents non musulmans', 'La plupart des savants suivent le hadith : pas d’héritage entre religions. Mu’âdh, Mu’âwiya et le Conseil européen de la fatwa laissent le musulman hériter de ses proches non musulmans.'],
    b_gf: ['Grand-père avec frères et sœurs', 'Il prend le meilleur choix : partager comme un frère, 1/3, ou 1/6 du tout. C’est la méthode de Zayd ibn Thâbit, suivie par les malikites, les chaféites et les hanbalites. Abû Hanîfa le traite comme un père.'],
    b_akd: ['L’Akdariyya', 'Époux, mère, grand-père et une sœur : de 6 à 9, puis à 27.'],
    b_mush: ['Le partage du tiers (mushtaraka)', 'Malikites et chaféites font partager les frères avec les demi-frères côté mère. Hanafites et hanbalites ne leur donnent rien.'],
    b_malik: ['La Mâlikiyya', 'Chez les malikites, le grand-père prend tout le reste dans ce cas.'],
    b_gm: ['La grand-mère à côté du père', 'Mâlik, Shâfi’î et Abû Hanîfa ne lui donnent rien. Ahmad lui donne 1/6.'],
    b_imped: ['Ce qui coupe le droit d’hériter', 'Trois causes dans les quatre écoles : le meurtre volontaire, la différence de religion et, autrefois, l’esclavage. Après un homicide involontaire, Mâlik laisse hériter des biens, mais pas du prix du sang. Les trois autres écoles refusent.'],
    b_far: ['Les parents éloignés', 'Enfants des filles et des sœurs, filles des frères, tantes, oncles et tantes côté mère. Hanafites et hanbalites les font hériter quand il ne reste aucun autre héritier que l’époux ou l’épouse. Mâlik et Shâfi’î ne leur donnent rien. Plus tard, des savants de leurs écoles les font hériter si le Trésor public n’est pas bien géré.'],
    b_haml: ['L’enfant à naître', 'Il hérite s’il naît vivant. Si l’on partage avant, chacun reçoit seulement ce qui est sûr et le reste est gardé. Les hanafites prévoient un enfant, les hanbalites deux. Les chaféites ne fixent pas de nombre. Les malikites attendent la naissance.'],
    b_lost: ['La personne disparue', 'On calcule avec la personne disparue, puis sans elle. Chacun reçoit la plus petite de ses deux parts, et le reste est gardé jusqu’à avoir des nouvelles, ou jusqu’à ce qu’un juge la déclare morte. Les quatre écoles font ce calcul.'],
    b_chain: ['Des héritiers meurent avant le partage', 'La part d’un héritier est à lui dès le décès. S’il meurt avant le partage, elle passe à ses propres héritiers, et ainsi de suite. Les livres appellent ce calcul munâsakha.'],
    b_same: ['Des proches morts ensemble', 'Si l’on ignore qui est mort le premier, Mâlik, Shâfi’î et Abû Hanîfa ne les font pas hériter l’un de l’autre. Ahmad les fait hériter l’un de l’autre, sur leurs biens d’origine.'],
    b_dinar: ['La Dînâriyya', 'Le récit de la sœur qui reçoit un dinar sur 600.'],
    b_div: ['Le divorce', 'Pendant le délai d’attente d’un divorce révocable, les époux héritent encore l’un de l’autre. Après un divorce définitif, prononcé en bonne santé, non.'],
    b_ill: ['Le divorce pendant la dernière maladie', 'Après un divorce définitif, Abû Hanîfa fait hériter l’épouse si le mari meurt pendant le délai d’attente. Ahmad, même plus tard, tant qu’elle ne s’est pas remariée. Mâlik, dans tous les cas. Chez Shâfi’î, l’avis retenu est qu’elle n’hérite pas.'],
    b_debts: ['Les dettes du défunt', 'On les paie avant le partage. La dot encore due à l’épouse en fait partie. Pour une zakât ou un pèlerinage restés dus, les écoles diffèrent. Chaféites et hanbalites les paient sur tous les biens. Hanafites et malikites, seulement si le défunt l’a demandé, dans la limite d’un tiers. Exception chez les malikites : une zakât que le défunt a reconnue devant témoins, en bonne santé, se paie sur tous les biens.'],
    b_couple: ['Les biens du couple', 'En Belgique, sans contrat de mariage, la moitié des biens communs revient à l’époux ou l’épouse en vie. L’autre moitié et les biens propres du défunt forment la succession.'],
    b_wedlock: ['L’enfant né hors mariage', 'Il hérite de sa mère, et elle de lui. Il n’hérite pas de son père biologique, et son père n’hérite pas de lui.'],
    b_adopt: ['L’enfant adopté', 'L’adoption ne crée pas de lien de parenté : il n’hérite pas de ses parents adoptifs. On leur recommande de lui laisser un legs.'],
    b_women: ['Quand une femme reçoit autant ou plus', 'Exemples : mère et père avec un fils, frère et sœur côté mère, époux et filles.'],
  },
  bookNames: { url: 'Ouvrir la page' },
  ijma: {
    277: 'Les biens vont à tous les enfants : au garçon, la part de deux filles. S’il y a aussi des héritiers à part fixe, on les sert d’abord, et le reste va aux enfants.',
    278: 'À deux filles, les deux tiers.',
    279: 'Sans enfant direct, les enfants du fils prennent la place des enfants : les garçons celle des garçons, les filles celle des filles.',
    280: 'Les enfants des filles n’héritent pas et ne bloquent personne. Le désaccord porte seulement sur les parents éloignés.',
    281: 'Les filles du fils n’héritent pas si les filles ont déjà pris les deux tiers, sauf s’il y a un garçon avec elles.',
    283: 'S’il laisse une fille et un fils de fils : la moitié à la fille, le reste au fils du fils.',
    286: 'Quand ses deux parents héritent de lui : deux tiers au père, un tiers à la mère.',
    288: 'S’il laisse un frère et une sœur, ils se partagent les biens : au frère, la part de deux sœurs.',
    289: 'L’époux hérite de la moitié si son épouse n’a laissé ni enfant, ni enfant d’un fils.',
    290: 'Il a le quart si elle a laissé un enfant ou un petit-enfant, et on n’en retire rien.',
    291: 'L’épouse hérite du quart si son époux n’a laissé ni enfant, ni enfant d’un fils.',
    292: 'Elle hérite du huitième s’il a laissé un enfant ou un enfant d’un fils.',
    293: 'Quatre épouses suivent la même règle qu’une seule.',
    296: 'Les frères et sœurs côté mère n’héritent pas à côté d’un enfant du défunt, garçon ou fille.',
    297: 'Ils n’héritent pas non plus avec le père ou le père du père. Sinon, un seul reçoit le sixième, et un frère et une sœur se partagent le tiers à égalité.',
    298: 'Les frères et sœurs de mêmes parents ou de même père n’héritent pas avec le fils, le fils du fils ou le père.',
    299: 'Plus de deux filles suivent la même règle que deux filles.',
    300: 'Le frère de mêmes parents prend tous les biens si personne n’a de part connue à côté de lui.',
    301: 'Sans frères et sœurs de mêmes parents, ceux du même père prennent leur place.',
    302: 'Les sœurs du même père n’héritent pas si les sœurs de mêmes parents ont pris les deux tiers, sauf s’il y a un frère avec elles.',
    304: 'À la grand-mère le sixième, si le défunt n’a plus sa mère.',
    307: 'Deux grands-mères de même degré, qui héritent toutes les deux, se partagent le sixième.',
    309: 'La mère bloque les grands-mères.',
    311: 'Seul le père bloque le père du père.',
    312: 'Le grand-père suit la règle du père.',
    313: 'Les frères et sœurs côté mère n’héritent pas à côté d’un enfant ou d’un père.',
    314: 'Le grand-père les bloque comme le père les bloque.',
    315: 'S’il laisse un fils et un père : le sixième au père, le reste au fils. À côté d’un fils, le grand-père suit la même règle.',
    318: 'Si personne n’a de part connue, les biens vont à ceux qui prennent le reste (’asaba).',
    320: 'Celui qui a tué volontairement n’hérite de rien : ni des biens de la victime, ni du prix du sang.',
    321: 'Celui qui a tué sans le vouloir n’hérite pas du prix du sang.',
    402: 'Après un divorce révocable, dans la santé ou la maladie, si l’un des deux meurt pendant le délai d’attente, l’autre hérite.',
    403: 'Après un triple divorce prononcé en bonne santé, aucun des deux n’hérite de l’autre.',
  },
  faq: {
    fatwa: ['Est-ce une fatwa ?', 'Non. L’app applique les règles des quatre écoles sunnites et montre ses sources. Avant de distribuer un héritage, faites valider le partage par un savant.'],
    law: ['Et la loi de mon pays ?', 'La loi civile peut donner un autre partage. En Belgique, par exemple, les enfants ont droit ensemble à la moitié du patrimoine au minimum (notaire.be, juin 2026). Dans l’Union européenne, sauf au Danemark et en Irlande, c’est en principe la loi du pays de résidence qui s’applique. On peut choisir par testament celle de sa nationalité. Voyez un notaire de votre vivant.'],
    reform: ['La réforme du Code marocain change-t-elle les parts ?', 'Pas encore. Fin décembre 2026, le projet n’était pas encore déposé au Parlement : le Code de la famille de 2004 s’applique toujours. Vérifiez avant de partager.'],
    debts: ['Quelles dettes payer avant le partage ?', 'Les emprunts, les factures, et la dot encore due à l’épouse. Pour une zakât ou un pèlerinage restés dus, les écoles diffèrent. Chaféites et hanbalites les paient sur tous les biens. Hanafites et malikites, en général, seulement si le défunt l’a demandé, dans la limite d’un tiers.'],
    couple: ['Un bien acheté à deux, comment le compter ?', 'Comptez seulement ce qui appartenait au défunt. D’une maison achetée à deux à parts égales, la moitié. En Belgique, sans contrat de mariage, la moitié des biens communs est déjà à l’époux ou l’épouse en vie (notaire.be).'],
    orphans: ['Un enfant est mort avant son père ou sa mère. Ses enfants héritent-ils ?', 'Les enfants d’un fils héritent en général si le défunt n’a laissé aucun fils vivant. Sinon ils n’héritent pas, et les enfants d’une fille non plus. On peut alors leur laisser un legs, jusqu’à 1/3. Au Maroc, la loi prévoit un legs obligatoire : l’app le calcule dans « Cas particuliers ».'],
    unborn: ['Une femme de la famille est enceinte ?', 'L’enfant hérite s’il naît vivant. Le plus simple est d’attendre la naissance. Sinon, chacun reçoit seulement ce qui est sûr et le reste est gardé. L’app le calcule dans « Cas particuliers ».'],
    chain: ['Un héritier est mort avant le partage ?', 'Sa part n’est pas perdue : elle passe à ses propres héritiers. L’app le calcule dans « Cas particuliers », même si plusieurs héritiers sont morts l’un après l’autre.'],
    lost: ['Un proche a disparu ?', 'On calcule avec la personne disparue, puis sans elle, et chacun reçoit la plus petite de ses deux parts. Le reste est gardé jusqu’à avoir des nouvelles. L’app le calcule dans « Cas particuliers ».'],
    same: ['Deux proches sont morts dans le même accident ?', 'Si l’on sait qui est mort le premier, l’autre hérite de lui, puis sa part passe à ses propres héritiers. Si on l’ignore, trois écoles ne les font pas hériter l’un de l’autre. Ahmad est d’un autre avis.'],
    killer: ['Un héritier a causé la mort du défunt ?', 'S’il l’a tué volontairement, il n’hérite de rien. Si c’était un accident, trois écoles ne le font pas hériter. Mâlik le laisse hériter des biens, mais pas du prix du sang. Demandez l’avis d’un savant.'],
    convert: ['Je suis musulman, mes parents ne le sont pas. Puis-je hériter d’eux ?', 'La plupart des savants répondent non, à cause du hadith. Certains Compagnons et le Conseil européen de la fatwa répondent oui. Demandez l’avis d’un savant.'],
    divorce: ['Et en cas de divorce ?', 'Pendant le délai d’attente d’un divorce révocable, chacun hérite encore de l’autre. Après un divorce définitif, non. Si ce divorce a été prononcé pendant la dernière maladie, les avis sont partagés.'],
    adopt: ['Un enfant adopté hérite-t-il ?', 'Non, l’adoption ne crée pas de lien d’héritage en islam. C’est pareil pour un enfant recueilli (kafala). On peut lui laisser un legs, jusqu’à 1/3.'],
    wedlock: ['Un enfant né hors mariage hérite-t-il ?', 'Il hérite de sa mère, et elle de lui. Il n’hérite pas de son père biologique, mais on peut lui laisser un legs, jusqu’à 1/3.'],
    more: ['Peut-on donner plus à un héritier par testament ?', 'Un legs à un héritier n’est pas valable, sauf si les autres héritiers l’acceptent.'],
  },
  limits: ['Plus de six décès à la suite.', 'Deux cas particuliers en même temps, par exemple un enfant à naître et une personne disparue.', 'Les parents éloignés : enfants des filles et des sœurs, filles des frères, tantes, oncles et tantes côté mère.', 'Des petits-enfants et des arrière-petits-enfants ensemble, ou des grands-mères et des arrière-grands-mères ensemble.', 'Le legs obligatoire des autres pays que le Maroc.', 'Une personne liée au défunt par deux liens, par exemple un époux qui est aussi cousin.'],
  };
})();

/* Nederlands */
I18N.nl = (() => {
  const nth = i => `${i + 1}e`;
  return {
  code: 'nl', dir: 'ltr', locale: 'nl-BE', label: 'Nederlands', short: 'NL', and: ' en ',
  title: 'Nasib, erfenis in de islam',
  ui: {
    brand: 'Nasib', tagline: 'Erven in de islam, uitgelegd',
    nav: { calcul: 'Berekenen', lecons: 'Begrijpen', cas: 'Voorbeelden', sources: 'Bronnen' },
    lang: 'Taal', skip: 'Naar de inhoud',
    h1: 'Wie erft, en hoeveel?', sub: 'Stel de familie samen. De rozet wordt voor uw ogen verdeeld, stap voor stap.',
    without: 'En zonder deze persoon?', less: 'En met één persoon minder?', comment: 'Reageren', share: 'App delen', changed: 'Wat er verandert', unchanged: 'Voor de anderen verandert er niets.',
    spoken: { '1/2': 'de helft', '1/3': 'een derde', '2/3': 'twee derde', '1/4': 'een kwart', '3/4': 'drie kwart', '1/6': 'een zesde', '5/6': 'vijf zesde', '1/8': 'een achtste', _: '{a} op {b}' },
    fiche: {
      title: 'Eindoverzicht van de verdeling', sub: 'De volledige berekening, met de bron van elk deel.', open: 'Eindoverzicht, bronnen en pdf', print: 'Afdrukken of pdf', onSite: 'Afdrukken via de website', link: 'Deze berekening delen', linkOk: 'Link gekopieerd', back: 'Terug naar de berekening',
      privacy: 'Namen en bedragen blijven op uw toestel. De gedeelde link bevat alleen de familie en de school.',
      deadM: 'Naam van de overledene', deadF: 'Naam van de overledene', date: 'Datum van overlijden', name: 'Naam', estateOf: 'Erfenis van', received: 'Ontvangen berekening',
      before: 'Vóór de verdeling', cut: 'beperkt tot 1/3', result: 'Eindresultaat', heir: 'Erfgenaam', share: 'Deel', amount: 'Bedrag', parts: '{a} van {b}',
      base: { simple: 'Rekenbasis: {t}.', heads: 'Rekenbasis: {t} gelijke delen.', mult: 'Rekenbasis: {a}. Ze wordt vermenigvuldigd met {k}, zodat elke persoon een geheel aantal delen krijgt: {t}.', awl: 'Rekenbasis: {a}, verhoogd tot {b} door de vermindering (’awl).', awlMult: 'Rekenbasis: {a}, verhoogd tot {b} door de vermindering (’awl), daarna vermenigvuldigd met {k}: {t}.', radd: 'Rekenbasis: {a}. Na de teruggave van de rest (radd) wordt dat {t}.' },
      steps: 'De berekening, stap voor stap', src: 'Bronnen van deze berekening', review: 'Nazicht', by: 'Nagekeken door', on: 'Datum', sign: 'Handtekening',
      round: 'De bedragen zijn afgerond. Totaal verschil: {x}.', made: 'Berekend met Nasib op {d}', shareText: 'De verdeling van deze erfenis volgens de islam, stap voor stap', install: 'App installeren',
    },
    example: 'Voorbeeld', mine: 'Mijn familie', make: 'Mijn familie samenstellen', show: 'Toon de verdeling', reset: 'Alles wissen', undo: 'Ongedaan maken',
    segFam: 'Familie', segMoney: 'Bedrag', segRes: 'Resultaat',
    who: 'De overledene is', man: 'Een man', woman: 'Een vrouw',
    school: 'Rechtsschool', schoolHelp: 'Kies de school die uw familie of uw land volgt. Voor een eenvoudige familie geven de vier hetzelfde resultaat.',
    schools: { maliki: 'Maliki', hanafi: 'Hanafi', shafii: 'Sjafii', hanbali: 'Hanbali' },
    alive: 'Wie leeft er nog?', aliveHelp: 'Voeg alleen verwanten toe die leefden op het moment van het overlijden.',
    groups: { spouse: 'Huwelijk', kids: 'Kinderen', parents: 'Ouders', grandkids: 'Kleinkinderen, via een zoon', grandparents: 'Grootouders', siblings: 'Broers en zussen', far: 'Verdere familie' },
    add: 'Toevoegen', remove: 'Verwijderen', yes: 'Ja', no: 'Nee',
    tagBlocked: 'uitgesloten', tagNothing: 'niets over', tagGets: 'erft',
    surplusT: 'Als niemand de rest krijgt', surplus: {
      radd: 'De rest gaat terug naar de erfgenamen, behalve naar de echtgenoot of echtgenote (hanafieten, hanbalieten en latere geleerden van de twee andere scholen)',
      raddAll: 'De rest gaat naar iedereen, ook naar de echtgenoot of echtgenote (Marokkaanse familiewet, artikel 349)',
      treasury: 'De rest gaat naar de schatkist (oude visie, malikitisch en sjafiitisch)' },
    more: 'Geavanceerde instelling',
    money: 'Wat laat de persoon na?', moneyHelp: 'Niet verplicht. Met een bedrag toont de app hoeveel elke persoon krijgt.',
    amount: 'Waarde van de eigen bezittingen', currency: 'Munt', funeral: 'Begrafenis', debts: 'Schulden', will: 'Testament (legaat)',
    net: 'Te verdelen onder de erfgenamen', willCap: 'Het legaat is meer dan 1/3 van wat overblijft na de schulden. Het wordt beperkt tot {x}, tenzij de erfgenamen meer aanvaarden.',
    debtsOver: 'De begrafenis en de schulden nemen alle bezittingen in: er is niets te verdelen.',
    moneyOwn: 'Tel alleen wat van de overledene was. Van iets dat met twee gekocht is, alleen het eigen deel.', moneyMahr: 'Tel bij de schulden ook de bruidsgave die de echtgenote nog moet krijgen.',
    ruleTag: { raddAll: 'Marokkaanse wet', treasury: 'oudere mening' }, rounded: 'De percentages zijn afgerond: het exacte deel is de breuk.',
    hints: {
      grandkids: ['En de achterkleinkinderen?', 'Leeft er geen enkel kleinkind via een zoon meer? Zet hier dan de kinderen van een kleinzoon via een zoon: de regel is dezelfde.'],
      grandparents: ['En de overgrootouders?', 'Is de grootvader al overleden? Zet dan zijn vader op zijn plaats. Leeft er geen grootmoeder meer? Zet dan de moeder van een van hen op de plaats van haar dochter.'],
      far: ['En hun zonen, of de oom van de vader?', 'Leeft er geen enkele broerszoon uit deze lijst meer? Zet dan hun zonen op hun plaats. Hetzelfde geldt voor de zonen van een oom. Na hen komt de oom van de vader: zet hem als zoon van een oom.'],
    },
    each: 'elk', eachF: 'elk', together: 'samen', total: 'Totaal', ofEstate: 'van de erfenis',
    resT: 'De verdeling', resNone: 'Voeg minstens één verwant toe om de verdeling te zien.', getsT: 'Zij erven', blockedT: 'Zij erven hier niet', residueT: 'Deel zonder naaste erfgenaam',
    why: 'Waarom?', proof: 'Het bewijs', close: 'Sluiten', open: 'Lees de bladzijde in het boek', openVerse: 'Lees het vers op quran.com',
    compareT: 'De vier scholen naast elkaar', compareSame: 'De vier scholen geven voor deze familie dezelfde verdeling.', compareDiff: 'De scholen zijn het voor deze familie niet eens. De verschillen staan op een gouden achtergrond.',
    copy: 'Samenvatting kopiëren', copied: 'Samenvatting gekopieerd', copyFail: 'Kopiëren lukte niet. Selecteer de tekst hieronder.',
    check: 'Laat deze verdeling nakijken door een geleerde of een notaris voordat u iets uitdeelt.',
    noteGrand: 'Hier zijn kleinkinderen uitgesloten. U kunt hun een legaat nalaten, tot 1/3. In Marokko voorziet de wet een verplicht legaat als hun vader of moeder al overleden is (familiewet, artikelen 369 tot 372).',
    prev: 'Vorige stap', next: 'Volgende stap', play: 'Afspelen', pause: 'Pauze', replay: 'Opnieuw', step: 'Stap {i} van {n}',
    voiceOn: 'Stem aanzetten', voiceOff: 'Stem uitzetten', voiceNo: 'De stem is hier niet beschikbaar.', slow: 'Trage snelheid', normal: 'Normale snelheid',
    pieces: '{n} van 24', left: 'rest', allOf: 'stukken', done: 'verdeeld', over: 'te veel!',
    lessonsT: 'Begrijpen in tien lessen', lessonsSub: 'Elke les is een kleine animatie. Ga verder op uw eigen tempo.', lesson: 'Les', seen: 'bekeken', nextLesson: 'Volgende les', tryIt: 'Proberen met mijn familie',
    casesT: 'Bekende gevallen', casesSub: 'Echte families en schoolvoorbeelden, beslist door de Profeet ﷺ, zijn Metgezellen en de geleerden.', watch: 'Toon de verdeling', caseTag: 'Bekend geval',
    srcT: 'Waar komen deze regels vandaan?', srcSub: 'Elk getoond deel verwijst naar een vers, een hadith of een bladzijde die u kunt openen.',
    consT: 'De consensus van de geleerden', consSub: 'De punten waarover alle geleerden het eens zijn, meer dan duizend jaar geleden genoteerd door Ibn al-Mundhir in zijn boek al-Ijma.', cons: 'Consensus van de geleerden', consNo: 'punt {n}', consBook: 'Ibn al-Mundhir, al-Ijma', lawT: 'Wetten en meningen van vandaag', srcCount: '{a} verzen, {b} hadiths, {c} punten van consensus en {d} boeken, met een link naar elke bladzijde.',
    versesT: 'De Koran', hadithT: 'De hadiths', booksT: 'De boeken van de vier scholen', faqT: 'Veelgestelde vragen', limitsT: 'Wat de app niet berekent',
    meaning: 'Betekenis van de tekst, geschreven voor de app. Voor een erkende vertaling opent u het vers op quran.com.', meaningH: 'Betekenis van de tekst, geschreven voor de app.',
    offline: 'Nasib staat op dit toestel: het werkt ook zonder internet.', testedT: 'Hoe de berekening gecontroleerd is', tested: 'De berekening is getest op 105 voorbeelden met cijfers uit de boeken, 2 voorbeelden uit de Marokkaanse praktijk en 28 punten van consensus. Een tweede, apart geschreven rekenkern geeft hetzelfde resultaat voor meer dan 130.000 families en 115.000 bijzondere gevallen, in de vier scholen. Ook meer dan 400.000 zinnen met uitleg zijn gecontroleerd, elk met de familie waarbij ze horen.',
    foot: 'Nasib helpt om te begrijpen en voor te bereiden. Het is geen fatwa en geen notariële akte.',
    gfOpt: { GF_share: 'delen zoals een broer', GF_third: '1/3 van alles nemen', GF_third_rest: '1/3 van de rest nemen', GF_sixth_min: '1/6 van alles houden' },
    sum: { title: 'Verdeling van de erfenis volgens de islam', man: 'Overledene: een man', woman: 'Overledene: een vrouw', school: 'School', gets: 'Erven', no: 'Erven niet', made: 'Berekend met Nasib. Te laten nakijken door een geleerde of een notaris.' },
  },
  dec: { m: ['de overledene', 'van de overledene'], f: ['de overledene', 'van de overledene'] },
  desc: ['een kind', 'kinderen', 'een kleinkind via een zoon', 'kleinkinderen via een zoon'], sons: ['een zoon', 'zonen', 'een kleinzoon via een zoon', 'kleinzonen via een zoon'],
  one: s => s.replace(/^de /, 'een '),
  heirs: {
    H: ['Echtgenoot', '', 'de echtgenoot', '', 'naar de echtgenoot', ''],
    W: ['Echtgenote', '', 'de echtgenote', 'de {n} echtgenotes', 'naar de echtgenote', 'naar de {n} echtgenotes'],
    S: ['Zoon', '', 'de zoon', 'de {n} zonen', 'naar de zoon', 'naar de {n} zonen'],
    D: ['Dochter', '', 'de dochter', 'de {n} dochters', 'naar de dochter', 'naar de {n} dochters'],
    SS: ['Kleinzoon', 'via een zoon', 'de kleinzoon', 'de {n} kleinzonen', 'naar de kleinzoon', 'naar de {n} kleinzonen'],
    SD: ['Kleindochter', 'via een zoon', 'de kleindochter', 'de {n} kleindochters', 'naar de kleindochter', 'naar de {n} kleindochters'],
    F: ['Vader', '', 'de vader', '', 'naar de vader', ''],
    M: ['Moeder', '', 'de moeder', '', 'naar de moeder', ''],
    GF: ['Grootvader', 'vaderskant', 'de grootvader', '', 'naar de grootvader', ''],
    GMp: ['Grootmoeder', 'vaderskant', 'de grootmoeder langs vaderskant', '', 'naar de grootmoeder langs vaderskant', ''],
    GMm: ['Grootmoeder', 'moederskant', 'de grootmoeder langs moederskant', '', 'naar de grootmoeder langs moederskant', ''],
    FB: ['Broer', 'zelfde ouders', 'de broer', 'de {n} broers', 'naar de broer', 'naar de {n} broers'],
    FS: ['Zus', 'zelfde ouders', 'de zus', 'de {n} zussen', 'naar de zus', 'naar de {n} zussen'],
    PB: ['Halfbroer', 'vaderskant', 'de halfbroer langs vaderskant', 'de {n} halfbroers langs vaderskant', 'naar de halfbroer langs vaderskant', 'naar de {n} halfbroers langs vaderskant'],
    PS: ['Halfzus', 'vaderskant', 'de halfzus langs vaderskant', 'de {n} halfzussen langs vaderskant', 'naar de halfzus langs vaderskant', 'naar de {n} halfzussen langs vaderskant'],
    MB: ['Halfbroer', 'moederskant', 'de halfbroer langs moederskant', 'de {n} halfbroers langs moederskant', 'naar de halfbroer langs moederskant', 'naar de {n} halfbroers langs moederskant'],
    MS: ['Halfzus', 'moederskant', 'de halfzus langs moederskant', 'de {n} halfzussen langs moederskant', 'naar de halfzus langs moederskant', 'naar de {n} halfzussen langs moederskant'],
    FBS: ['Neef', 'zoon van de broer', 'de neef, zoon van de broer,', 'de {n} neven, zonen van de broer,', 'naar de neef, zoon van de broer', 'naar de {n} neven, zonen van de broer'],
    PBS: ['Neef', 'zoon van de halfbroer, vaderskant', 'de neef, zoon van de halfbroer,', 'de {n} neven, zonen van de halfbroer,', 'naar de neef, zoon van de halfbroer', 'naar de {n} neven, zonen van de halfbroer'],
    FU: ['Oom', 'broer van de vader', 'de oom, broer van de vader,', 'de {n} ooms, broers van de vader,', 'naar de oom, broer van de vader', 'naar de {n} ooms, broers van de vader'],
    PU: ['Oom', 'halfbroer van de vader, vaderskant', 'de oom, halfbroer van de vader,', 'de {n} ooms, halfbroers van de vader,', 'naar de oom, halfbroer van de vader', 'naar de {n} ooms, halfbroers van de vader'],
    FUS: ['Neef', 'zoon van de oom', 'de neef, zoon van de oom,', 'de {n} neven, zonen van de oom,', 'naar de neef, zoon van de oom', 'naar de {n} neven, zonen van de oom'],
    PUS: ['Neef', 'zoon van de halfbroer van de vader', 'de neef, zoon van de halfbroer van de vader,', 'de {n} neven, zonen van de halfbroer van de vader,', 'naar de neef, zoon van de halfbroer van de vader', 'naar de {n} neven, zonen van de halfbroer van de vader'],
  },
  icons: { '#fun': 'Begrafenis', '#debt': 'Schulden', '#will': 'Testament', '#lost': 'Vermist', '#heirs': 'Erfgenamen', '#adopt': 'Adoptiekind', '#step': 'Stiefkinderen', '#inlaw': 'Schoonouders', '#ex': 'Ex-partner', '#harm': 'Moordenaar', '#faith': 'Ander geloof', '#treasury': 'Schatkist' },
  notes: { kids: 'met kinderen', nokids: 'zonder kinderen', alone: 'alleen', two: 'twee of meer', many: 'meerdere', norel: 'zonder kinderen', ofson: 'van de overleden zoon', lost: 'vermist' },
  cap: {
    intro: p => `${p.Dec} laat ${p.n} ${p.n > 1 ? 'verwanten' : 'verwant'} na. De gouden rozet is de hele erfenis: 24 stukken om te verdelen.`,
    before: () => 'Vóór de verdeling betaalt men de begrafenis, dan de schulden, dan het testament, tot 1/3. Men verdeelt wat overblijft.',
    beforeAmt: p => `Van ${p.gross} gaan eerst de begrafenis, de schulden en het legaat af. Er blijft ${p.net} over om te verdelen.`,
    block_closer: p => `${p.By} ${p.byPl ? 'staan' : 'staat'} dichter bij ${p.dec}: ${p.who} ${p.pl ? 'erven' : 'erft'} niet.`,
    block_fuller: p => `Bij gelijke rang gaat de band via vader en moeder voor op de band via de vader alleen: ${p.who} ${p.pl ? 'erven' : 'erft'} niet.`,
    block_mother: p => `De moeder leeft nog: ${p.who} ${p.pl ? 'erven' : 'erft'} niet.`,
    block_link: () => 'De vader leeft nog: zijn eigen moeder erft niet naast hem. Bij de hanbalieten erft zij toch.',
    block_stronger: p => `${p.By} ${p.byPl ? 'hebben' : 'heeft'} dezelfde vader en dezelfde moeder als ${p.dec} en ${p.byPl ? 'gaan' : 'gaat'} voor op ${p.who}.`,
    block_sisterresid: p => `Naast een ${p.gd ? 'kleindochter via een zoon' : 'dochter'} ${p.byPl ? 'krijgen' : 'krijgt'} ${p.by} de rest, zoals een broer. ${p.Who} ${p.pl ? 'erven' : 'erft'} dus niet.`,
    block_kalala: p => `Halfbroers en halfzussen langs moederskant erven alleen als er geen kind, geen kleinkind via een zoon, geen vader en geen grootvader is. Hier is er ${p.by}.`,
    block_two_D: p => `${p.By} hebben al de 2/3 die voor dochters bestemd zijn. Zonder kleinzoon naast zich ${p.pl ? 'krijgen' : 'krijgt'} ${p.who} niets.`,
    block_two_FS: p => `${p.By} hebben al de 2/3 die voor zussen bestemd zijn. Zonder halfbroer naast zich ${p.pl ? 'krijgen' : 'krijgt'} ${p.who} niets.`,
    block_muadda: p => `${p.Who} ${p.pl ? 'telden' : 'telde'} mee in de berekening tegenover de grootvader, maar ${p.by} ${p.byPl ? 'gaan' : 'gaat'} voor.`,
    H_half: p => `De echtgenoot krijgt ${p.fr}: de overledene heeft geen kind en geen kleinkind via een zoon.`,
    H_quarter: p => `De echtgenoot krijgt ${p.fr}, want de overledene heeft ${p.kids}.`,
    W_quarter: p => `${p.Who} ${p.pl ? 'delen' : 'krijgt'} ${p.fr}: de overledene heeft geen kind en geen kleinkind via een zoon.`,
    W_eighth: p => `${p.Who} ${p.pl ? 'delen' : 'krijgt'} ${p.fr}, want de overledene heeft ${p.kids}.`,
    M_third: p => `De moeder krijgt ${p.fr}: er is geen kind en geen kleinkind via een zoon, en er zijn minder dan twee broers of zussen.`,
    M_sixth_desc: p => `De moeder krijgt ${p.fr}, want de overledene heeft ${p.kids}.`,
    M_sixth_sib: p => `De moeder krijgt ${p.fr} in plaats van 1/3, want er zijn minstens twee broers of zussen, ook als zij zelf niet erven.`,
    M_third_rest: p => `Oordeel van Omar: de moeder krijgt een derde van wat na ${p.spouse} overblijft, dus ${p.fr}. De vader houdt het dubbele.`,
    GM_sixth: p => `${p.Who} krijgt ${p.fr}, want ${p.dad ? 'de moeder en de vader leven niet meer' : 'de moeder leeft niet meer'}.`,
    GM_sixth_F: p => `${p.Who} krijgt ${p.fr}, want de moeder leeft niet meer. De vader leeft nog, maar bij de hanbalieten sluit hij zijn eigen moeder niet uit.`,
    GM_shared: p => `${p.dad ? 'De moeder en de vader leven niet meer' : 'De moeder leeft niet meer'}: de twee grootmoeders delen 1/6 gelijk.`,
    F_sixth: p => `De vader krijgt ${p.fr}, want de overledene heeft ${p.boy}.`,
    F_sixth_rest: p => `De vader krijgt eerst ${p.fr}. Omdat er geen zoon en geen kleinzoon via een zoon is, krijgt hij ook de rest.`,
    F_sixth_full: p => `De vader krijgt ${p.fr}. Zonder zoon of kleinzoon zou hij ook de rest krijgen, maar er blijft niets over.`,
    GF_sixth: p => `De grootvader neemt de plaats van de vader in: ${p.fr}, want de overledene heeft ${p.boy}.`,
    GF_sixth_rest: p => `De grootvader neemt de plaats van de vader in: eerst ${p.fr}, dan de rest, want er is geen zoon en geen kleinzoon via een zoon.`,
    GF_sixth_full: p => `De grootvader neemt de plaats van de vader in: ${p.fr}. Zonder zoon of kleinzoon zou hij ook de rest krijgen, maar er blijft niets over.`,
    D_half: p => `De dochter krijgt ${p.fr}: zij is alleen, zonder broer.`,
    D_twothirds: p => `${p.Who} delen ${p.fr}, want zij hebben geen broer.`,
    SD_half: p => `Er is geen eigen kind: de kleindochter neemt de plaats van een dochter in, met ${p.fr}.`,
    SD_twothirds: p => `Er is geen eigen kind: ${p.who} nemen de plaats van de dochters in, samen ${p.fr}.`,
    SD_sixth: p => `${p.Who} ${p.pl ? 'krijgen' : 'krijgt'} ${p.fr}: samen met de helft van de dochter is dat de 2/3 die voor dochters bestemd is.`,
    FS_half: p => `De zus krijgt ${p.fr}: zij heeft geen broer naast zich, en er is geen kind, geen kleinkind via een zoon, geen vader en geen grootvader.`,
    FS_twothirds: p => `${p.Who} delen ${p.fr}: zij hebben geen broer naast zich, en er is geen kind, geen kleinkind via een zoon, geen vader en geen grootvader.`,
    PS_half: p => `Zonder broer of zus met dezelfde ouders neemt de halfzus langs vaderskant de plaats van de zus in: ${p.fr}.`,
    PS_twothirds: p => `Zonder broer of zus met dezelfde ouders nemen ${p.who} de plaats van de zussen in: samen ${p.fr}.`,
    PS_sixth: p => `${p.Who} ${p.pl ? 'krijgen' : 'krijgt'} ${p.fr}: samen met de helft van de zus is dat de 2/3 die voor zussen bestemd is.`,
    MU_sixth: p => `${p.Who} krijgt ${p.fr}: dat is het deel van één enkele broer of zus langs moederskant.`,
    MU_third: p => `De broers en zussen langs moederskant delen ${p.fr} gelijk: hier krijgen een man en een vrouw evenveel.`,
    mushtaraka: p => `Bijzonder geval: de vaste delen hebben alles opgebruikt. Omdat ${p.who} ook dezelfde moeder ${p.pl ? 'hebben' : 'heeft'}, wordt dat 1/3 gelijk onder allen verdeeld.`,
    rest_one: p => `De rest, ${p.rest}, gaat ${p.to}: ${p.pl ? 'dat zijn de naaste mannen' : 'dat is de naaste man'} langs vaderskant.`,
    rest_son: p => `De rest, ${p.rest}, gaat ${p.to}.`,
    rest_kids: p => `De rest, ${p.rest}, gaat naar de kinderen: 2 delen voor een zoon, 1 deel voor een dochter.`,
    rest_grandkids: p => `De rest, ${p.rest}, gaat naar de kleinkinderen: 2 delen voor een jongen, 1 deel voor een meisje.`,
    rest_sibs: p => `De rest, ${p.rest}, gaat naar de broers en zussen: 2 delen voor een broer, 1 deel voor een zus.`,
    rest_F: p => `Zonder kind en zonder kleinkind via een zoon krijgt de vader de hele rest: ${p.rest}.`,
    rest_F2: p => `De rest, ${p.rest}, gaat ook naar de vader.`,
    rest_GF: p => `De grootvader neemt de plaats van de vader in en krijgt de hele rest: ${p.rest}.`,
    rest_GF2: p => `De rest, ${p.rest}, gaat ook naar de grootvader.`,
    rest_sisD: p => `Naast een ${p.gd ? 'kleindochter via een zoon' : 'dochter'} ${p.pl ? 'hebben' : 'heeft'} ${p.who} geen vast deel: ${p.pl ? 'zij krijgen' : 'zij krijgt'} de rest, ${p.rest}.`,
    nothing: p => `Er blijft niets over voor ${p.who}: de vaste delen hebben alles opgebruikt.`,
    awl: p => `De gevraagde delen zijn samen ${p.to}/${p.from}: dat is te veel. De erfenis wordt in ${p.to} verdeeld in plaats van in ${p.from}, en iedereen levert evenredig in.`,
    radd: p => `Er blijft ${p.rest} over, en er is geen man langs vaderskant om dat te krijgen. Die rest gaat ${p.to}${p.sp ? `, maar niet naar ${p.sp}` : ''}.`,
    raddAll: p => `Er blijft ${p.rest} over. Volgens artikel 349 van de Marokkaanse familiewet gaat die rest naar alle erfgenamen, ook naar de echtgenoot of echtgenote, naar verhouding van hun deel.`,
    treasury: p => `Er blijft ${p.rest} over zonder erfgenaam. In de oude visie die hier gekozen is, gaat die rest naar de schatkist.`,
    residue: p => `Er blijft ${p.rest} over dat ${p.sp} niet ${p.spPl ? 'krijgen' : 'krijgt'}. Dat gaat naar verre verwanten, zoals de kinderen van dochters of tantes, en anders naar de schatkist.`,
    gf: p => `Tegenover de broers en zussen krijgt de grootvader wat voor hem het voordeligst is: ${p.best}. Dat geeft hem ${p.fr}.`,
    gf_min: p => `De grootvader houdt minstens 1/6. Dan blijft er niets over voor ${p.who}.`,
    sib_gf: p => `De rest, ${p.rest}, gaat ${p.to}${p.both ? ': 2 delen voor een broer, 1 deel voor een zus' : ''}.`,
    fs_muadda: p => `De zus gaat voor op de halfbroers en halfzussen. Zij krijgt tot de helft: ${p.fr}.`,
    pat_muadda: p => `Wat daarboven overblijft, ${p.fr}, gaat ${p.to}.`,
    gf_malik: p => `Malikitische school: de grootvader krijgt de hele rest, ${p.rest}. Hij sluit de halfbroers en halfzussen langs moederskant uit en houdt het deel dat zij gekregen zouden hebben.`,
    akd1: () => 'Bijzonder geval, de Akdariyya: de zus houdt een vast deel van 1/2, en de grootvader 1/6.',
    akd3: p => `Daarna leggen de grootvader en de zus hun delen samen, ${p.pool}, en verdelen ze die: 2 voor hem, 1 voor haar.`,
    final: () => 'De verdeling is klaar: de hele erfenis is toegewezen. Tik op een persoon om te weten waarom.',
    finalResidue: p => `De verdeling is klaar. Voor een deel van ${p.rest} is er geen erfgenaam onder deze verwanten.`,
  },
  lessons: {
    avant: { t: 'Vóór de verdeling', d: 'Begrafenis, schulden, testament', s: [
      'Men verdeelt niet meteen. Drie dingen gaan voor op de erfgenamen. Voorbeeld: iemand laat 24.000 € na, één stuk is 1.000 € waard.',
      'Eerst de begrafenis: wassing, lijkwade, begraving, zonder overdaad. Hier 1.000 €.',
      'Dan alle schulden. Hier 5.000 €. Er blijft 18.000 € over.',
      'Dan het testament: hoogstens 1/3 van wat overblijft, dus 6.000 €. Men geeft geen legaat aan een erfgenaam, tenzij de andere erfgenamen akkoord gaan.',
      'Wat overblijft, 12.000 €, is de erfenis. Dat deel verdeelt de app.'] },
    qui: { t: 'Wie kan erven?', d: 'Huwelijk en bloedband', s: [
      'Twee banden geven recht op de erfenis: het huwelijk en het bloed.',
      'Sommige verwanten worden nooit uitgesloten: de echtgenoot of echtgenote, de vader, de moeder, de zoon en de dochter.',
      'Anderen erven alleen als niemand die dichterbij staat hen uitsluit: kleinkinderen via een zoon, de grootvader langs vaderskant, de grootmoeders, broers en zussen. Daarna, langs vaderskant: de zoon van een broer, de ooms en hun zonen.',
      'Deze mensen erven niet: adoptiekind, stiefkinderen, schoonouders, ex-partner. U kunt hun een legaat nalaten, tot 1/3.',
      'Twee dingen nemen vandaag het recht om te erven weg: de persoon opzettelijk gedood hebben, en niet hetzelfde geloof hebben.'] },
    six: { t: 'De zes delen in de Koran', d: '1/2, 1/4, 1/8, 2/3, 1/3, 1/6', s: [
      'De Koran legt zes delen vast. Op een rozet van 24 stukken komen ze allemaal precies uit.',
      'De helft, 12 stukken: bijvoorbeeld de echtgenoot zonder kinderen, een enige dochter, of een enige zus als er geen kinderen en geen vader zijn.',
      'Een kwart, 6 stukken: de echtgenoot met kinderen, de echtgenote zonder kinderen.',
      'Een achtste, 3 stukken: de echtgenote met kinderen. Meerdere echtgenotes delen dat achtste.',
      'Twee derde, 16 stukken: twee dochters of meer, of twee zussen of meer, zonder broer naast hen.',
      'Een derde, 8 stukken: de moeder, als er geen kinderen zijn en geen twee broers of zussen. Of meerdere broers en zussen langs moederskant.',
      'Een zesde, 4 stukken: bijvoorbeeld de vader of de moeder als er kinderen zijn, de grootmoeder, één enkele broer of zus langs moederskant.'] },
    voile: { t: 'De naaste sluit uit', d: 'De sluier, « hajb »', s: [
      'In het Arabisch heet deze regel hajb, de sluier. Wie dichterbij staat, bedekt wie verder staat.',
      'De zoon sluit de kleinzoon, de broer en de oom uit.',
      'De vader sluit de grootvader uit. Hij sluit ook de broers en zussen uit.',
      'De moeder sluit de grootmoeders uit.',
      'Zonder de zoon en zonder de vader krijgen de kleinzoon en de grootvader hun plaats terug.',
      'Soms is de sluier gedeeltelijk. Zonder kinderen krijgt de echtgenoot 1/2.',
      'Met een kind wordt de echtgenoot niet uitgesloten: zijn deel gaat van 1/2 naar 1/4.'] },
    reste: { t: 'Wie krijgt de rest?', d: 'De naaste langs vaderskant', s: [
      'De vaste delen gaan eerst weg. Hier krijgt de echtgenote 1/8: 3 stukken.',
      'Er blijven 21 stukken over. Die gaan naar de naaste man: de zoon. Zijn zus deelt met hem: 2 delen voor hem, 1 deel voor haar.',
      'Resultaat: 14 stukken voor de zoon, 7 voor de dochter, 3 voor de echtgenote.',
      'Zonder zoon zou de rest naar de kleinzoon via een zoon gaan, en dan naar de vader. Daarna volgen, in deze volgorde: de grootvader en de broers, de zoon van de broer, de oom, de zoon van de oom.'] },
    femme: { t: 'Man en vrouw', d: 'Het dubbele, gelijk, of meer', s: [
      'Tussen een zoon en een dochter: 2 delen voor hem, 1 deel voor haar.',
      'Tussen de vader en de moeder, als er een zoon is: hetzelfde deel, elk 1/6.',
      'Tussen een broer en een zus langs moederskant: hetzelfde deel, hier elk 1/6.',
      'Een vrouw kan meer krijgen dan een man. Hier krijgt de dochter 1/2, dubbel zoveel als de echtgenoot en dubbel zoveel als de vader.',
      'De regel van het dubbele geldt tussen kinderen, tussen broers en zussen van dezelfde vader, en tussen man en vrouw in dezelfde situatie. Elders hangt alles af van de familie.'] },
    awl: { t: 'Als er te weinig is', d: 'De vermindering, « awl »', s: [
      'Een vrouw laat haar echtgenoot en twee zussen na. De echtgenoot heeft recht op 1/2: 12 stukken.',
      'De twee zussen hebben recht op 2/3: 16 stukken. Dat zijn er 28, en er zijn er maar 24.',
      'Zo’n geval gebeurde onder kalief Omar. Hij raadpleegde de Metgezellen, en al-Abbas stelde voor om iedereen te verminderen.',
      'Men verdeelt de erfenis in 7 in plaats van in 6. De echtgenoot heeft 3/7, de zussen 4/7. Iedereen levert evenredig in.'] },
    radd: { t: 'Als er iets overblijft', d: 'De teruggave, « radd »', s: [
      'Een man laat zijn moeder en één dochter na. De moeder krijgt 1/6, de dochter 1/2.',
      'Er blijven 8 stukken over, en er is geen man langs vaderskant om die te krijgen.',
      'De rest gaat terug naar de erfgenamen, naar verhouding van hun deel: 1/4 voor de moeder, 3/4 voor de dochter.',
      'De echtgenoot of echtgenote krijgt die rest niet. In Marokko verdeelt de wet hem onder allen, ook de echtgenoot of echtgenote (artikel 349).'] },
    ecoles: { t: 'De vier scholen', d: 'Waar zij verschillen', s: [
      'De vier scholen zijn het over bijna alles eens. Dit zijn de bekendste verschillen.',
      'Grootvader en broer. Bij de hanafieten is de grootvader als een vader: hij sluit de broer uit.',
      'Bij de malikieten, de sjafiieten en de hanbalieten deelt de grootvader met de broer.',
      'Echtgenoot, moeder, broers langs moederskant en een broer: de hanafieten en de hanbalieten laten niets voor de broer.',
      'De malikieten en de sjafiieten laten de broer meedelen in het derde van de broers langs moederskant.',
      'De grootmoeder langs vaderskant, als de vader nog leeft: alleen de hanbalitische school geeft haar 1/6.',
      'De app berekent alle vier. In het resultaat ziet u ze naast elkaar.'] },
    apart: { t: 'De bijzondere gevallen', d: 'Ongeboren kind, vermiste, overlijdens na elkaar, Marokkaans legaat', s: [
      'Vier situaties vragen een aparte berekening. De app berekent ze op het tabblad Familie, bij « Bijzondere gevallen ».',
      'Een echtgenote is zwanger. Het kind erft als het levend geboren wordt. Verdeelt men eerder, dan krijgen de echtgenote en de zoon alleen wat zeker is. De rest wordt bewaard tot de geboorte (hanafitische berekening).',
      'Een vrouw laat haar man en een dochter na, en haar zoon is vermist. We rekenen met hem en daarna zonder hem, en ieder krijgt het kleinste van zijn twee delen: hier 1/4 en 1/4. De rest wordt bewaard tot er nieuws is.',
      'Een man laat een zoon en een dochter na. De zoon sterft vóór de verdeling: zijn 2/3 zijn al van hem.',
      'Zijn deel gaat dus naar zijn eigen erfgenamen. Hij laat twee jongens na: elk krijgt 1/3, net als hun tante.',
      'Een zoon stierf vóór zijn vader en laat een jongen na. In Marokko geeft de wet die jongen een legaat: het deel van zijn vader, maar nooit meer dan 1/3.'] },
  },
  cases: {
    saad: ['De dochters van Sa’d', 'Sa’d ibn ar-Rabi’ sterft bij Uhud. Zijn broer neemt alles, en zijn weduwe komt klagen. De verzen over de erfenis dalen neer, en de Profeet ﷺ laat de twee dochters en hun moeder hun deel geven.', 'De broer, die alles genomen had, houdt alleen de rest.'],
    masud: ['Het oordeel van Ibn Mas’ud', 'Men vraagt het deel van een dochter, een kleindochter en een zus. Abu Musa vergeet de kleindochter. Ibn Mas’ud verbetert hem met het oordeel van de Profeet ﷺ.', 'Dochter en kleindochter komen samen aan 2/3. De zus krijgt de rest.'],
    omar1: ['De twee gevallen van Omar: de echtgenoot', 'Een vrouw laat haar echtgenoot, haar vader en haar moeder na. Met een volledig derde zou de moeder dubbel zoveel krijgen als de vader. Omar geeft haar een derde van wat na de echtgenoot overblijft.', 'De vier scholen volgen dit oordeel.'],
    omar2: ['De twee gevallen van Omar: de echtgenote', 'Dezelfde vraag met een echtgenote, een vader en een moeder. De moeder krijgt opnieuw een derde van de rest.', 'De echtgenote en de moeder krijgen elk 1/4, de vader 1/2.'],
    minbar: ['De vraag aan Ali op de preekstoel', 'Ali is aan het preken als men hem een vraag stelt: een echtgenote, twee dochters, een vader en een moeder. Hij antwoordt zonder te stoppen: « Haar achtste is een negende geworden. »', 'De delen zijn samen 27/24: iedereen levert in.'],
    mubahala: ['De mubahala', 'Een echtgenoot, een moeder en een zus vragen 1/2, 1/3 en 1/2. Omar past de vermindering toe. Later betwist Ibn Abbas dat en stelt hij een plechtige eed voor, de mubahala.', 'Men gaat van 6 delen naar 8. De vier scholen volgen Omar.'],
    furukh: ['Tien delen in plaats van zes', 'Een echtgenoot, een moeder, twee zussen en twee halfzussen langs moederskant. Rechter Shurayh geeft de echtgenoot 3 delen op 10. De man klaagt overal dat hij « noch de helft, noch een derde » kreeg.', 'Dit is de grootste vermindering bij een basis van zes.'],
    dinar: ['De dinar van de zus', 'Een man laat 600 dinar na, een echtgenote, een moeder, twee dochters, twaalf broers en één zus. De zus krijgt één dinar en klaagt bij Ali. Hij raadt de hele familie en bevestigt de verdeling.', 'De rest is 25 dinar: 2 voor elke broer, 1 voor de zus.'],
    aramil: ['Zeventien vrouwen, zeventien dinar', 'Drie echtgenotes, twee grootmoeders, vier halfzussen langs moederskant en acht halfzussen langs vaderskant. De erfenis is 17 dinar.', 'De basis 12 wordt 17: elke vrouw krijgt precies één dinar.'],
    pierre: ['« Stel dat onze vader een steen was »', 'Een echtgenoot, een moeder, twee halfbroers langs moederskant en een broer. De vaste delen gebruiken alles op. De broer protesteert bij Omar: hij heeft dezelfde moeder als de anderen.', 'Malikieten en sjafiieten laten hem meedelen. Hanafieten en hanbalieten niet.'],
    akdar: ['De Akdariyya', 'Een echtgenoot, een moeder, een grootvader en een zus. Dit geval verstoort de methode van Zayd ibn Thabit. Alleen hier heeft de zus een vast deel naast de grootvader.', 'Men gaat van 6 naar 9, dan naar 27: 9, 6, 8 en 4.'],
    malik: ['De Malikiyya', 'Een echtgenoot, een moeder, een grootvader, een halfbroer langs vaderskant en twee halfbroers langs moederskant. Volgens de boeken wijkt Malik alleen hier af van Zayd ibn Thabit.', 'Bij de malikieten krijgt de grootvader de hele rest.'],
  },
  sp: {
    go: 'Dit legaat berekenen', t: 'Bijzondere gevallen', help: 'Kies een geval alleen als het voor u geldt.', on: 'Bijzonder geval', off: 'Dit geval weghalen',
    pick: { unborn: ['Een vrouw is zwanger', 'Er komt een erfgenaam bij'], lost: ['Een erfgenaam is vermist', 'Men weet niet of hij nog leeft'], chain: ['Erfgenamen stierven daarna', 'Eén of meer, vóór de verdeling'], bequest: ['Een zoon of dochter stierf eerder', 'Verplicht legaat in de Marokkaanse wet'] },
    kinQ: 'Voor de overledene wordt dit kind', kin: { D: 'Een eigen kind', G: 'Een kind van een zoon', F: 'Broer of zus, zelfde ouders', P: 'Broer of zus, vaderskant', M: 'Broer of zus, moederskant' },
    lostQ: 'Wie is vermist?', lostHelp: 'Tel deze persoon niet mee in de familie hierboven.', gone: ['vermist', 'vermist'],
    baby: 'Ongeboren', nowT: 'Wat vandaag zeker is', heldT: { unborn: 'Bewaard tot de geboorte', lost: 'Bewaard tot er nieuws is' }, held: 'bewaard', birthsT: { unborn: 'De delen per mogelijke geboorte', lost: 'De delen in de twee gevallen' }, births: { now: 'Zeker', alive: 'In leven', dead: 'Al overleden', none: 'Niet levend geboren', boy: 'Jongen', girl: 'Meisje', boys: '2 jongens', girls: '2 meisjes', both: 'Eén van elk' },
    after: { unborn: 'Maak na de geboorte de berekening opnieuw, met het kind erbij. Ieder krijgt dan wat nog ontbreekt. Worden er meer kinderen geboren dan voorzien, dan geven de erfgenamen het verschil terug.', lost: 'Leeft de persoon nog, dan krijgt die het eigen deel, en de anderen wat hun ontbreekt. Was de persoon al overleden, of verklaart een rechter die dood, dan gaat het bewaarde deel naar de andere erfgenamen.' }, schoolsT: 'Wat zeker is, volgens de vier scholen',
    whoQ: i => `${nth(i)} overlijden: wie stierf?`, addEv: 'Nog een overlijden toevoegen', delEv: 'Dit overlijden weghalen', none: 'Deze persoon had niets gekregen: er is niets te verdelen.', whoNo: 'Voeg eerst erfgenamen toe aan de eerste familie.', linkQ: 'Wat zijn de overlevenden voor deze persoon?', no: 'Erft niet', notHere: 'Wie niet van deze persoon erft', odd: 'Verwantschap niet berekend', oddNote: 'Let op: een verdere verwantschap wordt hier niet berekend. Vraag hulp aan een geleerde.', addQ: 'De andere verwanten van deze persoon', addHelp: 'Voeg hier de eigen familie toe, als die hierboven nog niet genoemd is.',
    twoT: 'De verdelingen, één voor één', turn: i => `${nth(i)} verdeling`, fam: i => `familie van de ${nth(i)} overledene`, rel: i => `Voor de ${nth(i)} overledene`,
    deadQ: 'Wie stierf eerder?', deadS: ['Een zoon', 'Een dochter'], late: ['Overleden zoon', 'Overleden dochter'], boys: 'Zijn of haar jongens', girls: 'Zijn of haar meisjes', parQ: ['Zijn of haar moeder leeft nog', 'Zijn of haar vader leeft nog'], spQ: ['Zijn weduwe leeft nog', 'Haar weduwnaar leeft nog'], halfQ: 'De levende kinderen hebben een andere vader', add: 'Een overleden kind toevoegen', del: 'Dit kind weghalen',
    mum: { W: 'Zijn zwangere echtgenote erft ook: voeg haar toe aan de familie.', M: 'De zwangere moeder erft ook: voeg haar toe aan de familie.' }, only: 'Deze berekening gaat alleen over de bezittingen van de eerste overledene. Van het deel van ieder die daarna stierf, betaalt men eerst de schulden en het testament van die persoon. Diens andere bezittingen worden apart verdeeld.',
    tap: 'Tik op een persoon voor de details.', legs: 'Verplicht legaat', by: ['kind van de overleden zoon', 'kind van de overleden dochter'], law: 'Berekend volgens de Marokkaanse familiewet: malikitische school, en de rest verdeeld onder iedereen (artikel 349). Kleinkinderen die al evenveel van de overledene kregen, als gift of via een testament, hebben geen recht op dit legaat. Kregen zij minder, dan vult men aan (artikel 371).',
    will: 'Een testament samen met dit legaat: dat geval berekent de app niet. Het testament telt hier niet mee. Ga langs bij een adoul of een notaris.', kidsNo: 'Vul zijn of haar kinderen in om het legaat te zien.',
    cap: {
      unb_start: () => 'Er is een kind op komst. Het erft als het levend geboren wordt. We berekenen dus de verdeling voor meerdere mogelijke geboortes.',
      unb_none: () => 'Wordt het niet levend geboren, dan erft het niet. Dit is de verdeling zonder het kind.',
      unb_boy: p => p.fr ? `Is het een jongen, dan krijgt hij ${p.fr}.` : 'Is het een jongen, dan krijgt hij niets.',
      unb_girl: p => p.fr ? `Is het een meisje, dan krijgt zij ${p.fr}.` : 'Is het een meisje, dan krijgt zij niets.',
      unb_boys: p => p.fr ? `Zijn het twee jongens, dan krijgen zij samen ${p.fr}.` : 'Zijn het twee jongens, dan krijgen zij niets.',
      unb_girls: p => p.fr ? `Zijn het twee meisjes, dan krijgen zij samen ${p.fr}.` : 'Zijn het twee meisjes, dan krijgen zij niets.',
      unb_both: p => p.fr ? `Zijn het een jongen en een meisje, dan krijgen zij samen ${p.fr}.` : 'Zijn het een jongen en een meisje, dan krijgen zij niets.',
      unb_hanafi: p => `Hanafitische school: men rekent op één kind. Ieder krijgt zijn kleinste deel, en men bewaart ${p.fr} tot de geboorte.`,
      unb_hanbali: p => `Hanbalitische school: men rekent op hoogstens twee kinderen. Ieder krijgt zijn kleinste deel, en men bewaart ${p.fr} tot de geboorte.`,
      unb_shafii: p => `Sjafiitische school: men legt geen aantal kinderen vast. Ieder krijgt alleen wat niet meer kan dalen, en men bewaart ${p.fr} tot de geboorte.`,
      unb_maliki: () => 'Malikitische school: men wacht op de geboorte. Vóór die tijd wordt niets verdeeld.',
      unb_same: p => `Hier verandert ${['de geboorte', 'de geboorte van één kind', 'de geboorte van één of twee kinderen'][p.plan]} geen enkel deel. Alles kan nu al verdeeld worden.`,
      lo_start: p => `${p.One} is vermist. Men weet niet of deze persoon nog leeft. We maken dus twee berekeningen.`,
      lo_alive: p => p.fr ? `Leeft ${p.fem ? 'zij' : 'hij'} nog, dan krijgt ${p.fem ? 'zij' : 'hij'} ${p.fr}.` : `Ook als ${p.fem ? 'zij' : 'hij'} nog leeft, krijgt ${p.fem ? 'zij' : 'hij'} hier niets. Maar dat kan het deel van de anderen veranderen.`,
      lo_dead: p => p.fem ? 'Was zij al overleden, dan is dit de verdeling zonder haar.' : 'Was hij al overleden, dan is dit de verdeling zonder hem.',
      lo_end: p => `Ieder krijgt het kleinste van zijn twee delen. Men bewaart ${p.fr} tot er nieuws is, of tot de beslissing van een rechter.`,
      lo_same: () => 'Hier verandert deze vermissing geen enkel deel. Alles kan nu al verdeeld worden.',
      ch_first: p => !p.fr ? 'Dit is de eerste verdeling.' : p.n > 1 ? `Dit is de eerste verdeling. Elke ${p.nom} krijgt ${p.fr}.` : `Dit is de eerste verdeling. ${p.Who} krijgt ${p.fr}.`,
      ch_die: p => `Vóór de goederen verdeeld zijn, sterft ook ${p.one}. Het deel van deze persoon, ${p.fr}, gaat naar de eigen erfgenamen.`,
      ch_next: p => `Daarna sterft ook ${p.one}. Het deel van deze persoon, ${p.fr} van de hele erfenis, gaat naar de eigen erfgenamen.`,
      ch_none: p => `Ook ${p.one} sterft, zonder iets gekregen te hebben. Er is niets te verdelen.`,
      ch_new: () => 'De rozet toont nu dat deel. We verdelen het met dezelfde regels.',
      ch_alone: () => 'Deze persoon heeft hier geen erfgenaam. Dat deel gaat naar verre verwanten, en anders naar de schatkist.',
      ch_sum: () => 'We tellen op: dit heeft ieder nu.',
      ch_end: () => 'We tellen alle verdelingen op.',
      bq_start: p => p.n > 1 ? `${p.n} kinderen stierven vóór ${p.dec}. In Marokko voorziet de wet een legaat voor hun kinderen.` : `${p.fem ? 'Een dochter' : 'Een zoon'} stierf vóór ${p.dec}. In Marokko voorziet de wet een legaat voor ${p.fem ? 'haar' : 'zijn'} kinderen.`,
      bq_heirs: () => 'Hier erven de kinderen van de overleden zoon al. De wet geeft hun geen extra legaat.',
      bq_alive: p => p.n > 1 ? 'We doen eerst alsof zij nog leven, en we berekenen hun deel.' : `We doen eerst alsof ${p.fem ? 'zij' : 'hij'} nog leeft. ${p.fem ? 'Haar' : 'Zijn'} deel zou ${p.fr} zijn.`,
      bq_branch: p => p.all ? `${p.fem ? 'Deze dochter' : 'Deze zoon'} zou ${p.fr} van de erfenis gekregen hebben. Alles gaat naar ${p.fem ? 'haar' : 'zijn'} kinderen.` : `${p.fem ? 'Deze dochter' : 'Deze zoon'} zou ${p.fr} van de erfenis gekregen hebben. ${p.fem ? 'Haar' : 'Zijn'} kinderen zouden dan ${p.take} van de erfenis hebben, en de andere erfgenamen de rest.`,
      bq_cap: p => `Dat zou samen ${p.fr} zijn. Dit legaat is nooit meer dan 1/3: het wordt beperkt tot 1/3.`,
      bq_out: p => `Het legaat gaat er eerst af: ${p.fr}. Er blijft ${p.rest} over voor de erfgenamen.`,
      bq_end: () => 'De erfgenamen verdelen de rest, met de gewone regels.',
      p_sure: p => `${['De geboorte verandert dit deel niet.', 'Als er hoogstens één kind geboren wordt, verandert dit deel niet.', 'Als er hoogstens twee kinderen geboren worden, verandert dit deel niet.'][p.plan]} Het kan nu al uitbetaald worden.`,
      p_wait: p => `Niets vóór de geboorte. Als er hoogstens één kind geboren wordt, is ${p.n > 1 ? 'het deel van elk' : 'dit deel'} ${p.max}.`,
      p_low: () => 'Zo wordt het kleinste deel berekend.',
      p_range: p => `${['Afhankelijk van de geboorte', 'Als er hoogstens één kind geboren wordt,', 'Als er hoogstens twee kinderen geboren worden,'][p.plan]} ligt ${p.n > 1 ? 'het deel van elk' : 'dit deel'} tussen ${p.min} en ${p.max}.`,
      p_zero: p => `Niets vóór de geboorte. ${['Afhankelijk van de geboorte', 'Als er hoogstens één kind geboren wordt,', 'Als er hoogstens twee kinderen geboren worden,'][p.plan]} ligt ${p.n > 1 ? 'het deel van elk' : 'dit deel'} tussen ${p.min} en ${p.max}.`,
      q_sure: () => 'Dit deel is in de twee gevallen hetzelfde. Het kan nu al uitbetaald worden.',
      q_range: p => `Afhankelijk van het nieuws is ${p.n > 1 ? 'het deel van elk' : 'dit deel'} ${p.min} of ${p.max}.`,
      q_zero: p => `Voorlopig niets. Afhankelijk van het nieuws is ${p.n > 1 ? 'het deel van elk' : 'dit deel'} ${p.min} of ${p.max}.`,
      p_nil: () => 'Niets in geen van deze verdelingen.',
      p_kid: p => `Krijgt dit legaat in de plaats van de ${p.fem ? 'moeder' : 'vader'}.`,
      p_rest: p => `${p.a} van wat na het legaat overblijft.`,
    },
  },
  src: {
    q7: ['Soera 4, vers 7', 'De mannen hebben recht op een deel van wat ouders en verwanten nalaten. De vrouwen hebben recht op een deel van wat ouders en verwanten nalaten. Of het nu weinig is of veel: het is een verplicht deel.'],
    q8: ['Soera 4, vers 8', 'Als verwanten, wezen en armen bij de verdeling aanwezig zijn, geef hun dan iets van deze bezittingen en spreek vriendelijk met hen.'],
    q11: ['Soera 4, vers 11', 'Allah geeft u een opdracht over uw kinderen: voor de jongen evenveel als het deel van twee meisjes. Zijn er alleen meisjes, meer dan twee, dan is twee derde voor hen. Is er maar één, dan is de helft voor haar. Voor elk van zijn ouders een zesde, als hij een kind nalaat. Heeft hij geen kind en erven zijn ouders van hem, dan is een derde voor zijn moeder. Heeft hij broers en zussen, dan is een zesde voor zijn moeder. Dit alles na een legaat of een schuld. U weet niet wie van uw ouders en uw kinderen u het meest van nut is. Het is een plicht van Allah. Allah is Alwetend en Wijs.'],
    q12: ['Soera 4, vers 12', 'Voor u is de helft van wat uw echtgenotes nalaten, als zij geen kind hebben. Hebben zij een kind, dan is een kwart voor u, na een legaat of een schuld. Voor hen is een kwart van wat u nalaat, als u geen kind hebt. Hebt u een kind, dan is een achtste voor hen, na een legaat of een schuld. Sterft een man of een vrouw zonder ouders of kinderen, met een broer of een zus, dan is een zesde voor elk van beiden. Zijn zij met meer, dan delen zij een derde, na een legaat of een schuld, zonder iemand te schaden. Het is een opdracht van Allah. Allah is Alwetend en Verdraagzaam.'],
    q13: ['Soera 4, vers 13', 'Dit zijn de grenzen van Allah. Wie Allah en Zijn Boodschapper gehoorzaamt, die laat Hij binnen in tuinen waar rivieren stromen, om er altijd te blijven. Dat is het grote succes.'],
    q14: ['Soera 4, vers 14', 'Wie Allah en Zijn Boodschapper ongehoorzaam is en Zijn grenzen overschrijdt, die laat Hij binnen in een vuur, om er altijd te blijven. Voor hem is er een vernederende straf.'],
    q176: ['Soera 4, vers 176', 'Zij vragen u om een oordeel. Zeg: Allah geeft u een oordeel over wie sterft zonder ouders of kinderen. Sterft een man zonder kind en heeft hij een zus, dan is de helft van zijn nalatenschap voor haar. En hij erft van haar als zij geen kind heeft. Zijn er twee zussen, dan is twee derde voor hen. Zijn er broers en zussen, dan is er voor een man evenveel als het deel van twee vrouwen. Allah maakt het u duidelijk, opdat u niet dwaalt. Allah weet alles.'],
    q180: ['Soera 2, vers 180', 'Als de dood een van jullie nadert en hij bezittingen nalaat, is jullie een legaat voorgeschreven aan de ouders en de verwanten, zoals het hoort. Het is een plicht voor de godvrezenden.', 'Ibn Abbas legt uit dat de vaste delen dit legaat voor de vader en de moeder hebben vervangen (Bukhari 6739). Voor verwanten die niet erven, bevelen de vier scholen het aan. Andere geleerden, zoals Ibn Hazm en at-Tabari, noemen het verplicht.'],
    q875: ['Soera 8, vers 75', 'Wie later geloofden, uitweken en samen met jullie streden, die horen bij jullie. Bloedverwanten hebben meer rechten tegenover elkaar, in het Boek van Allah. Allah weet alles.'],
    q335: ['Soera 33, vers 5', 'Noem hen naar hun vaders: dat is rechtvaardiger bij Allah. Kennen jullie hun vaders niet, dan zijn zij jullie broeders in het geloof en jullie naasten. Een vergissing wordt jullie niet aangerekend, wel wat jullie harten hebben gewild. Allah is Vergevend en Genadevol.'],
    h_rest: ['De rest naar de naaste man', 'Geef de vaste delen aan wie er recht op heeft. Wat overblijft, gaat naar de naaste man.', 'Bukhari 6735, ook overgeleverd door Muslim'],
    h_masud: ['Dochter, kleindochter en zus', 'Ik oordeel zoals de Profeet ﷺ oordeelde: voor de dochter de helft, voor de kleindochter een zesde om twee derde vol te maken, en de rest voor de zus.', 'Bukhari 6736, woorden van Ibn Mas’ud'],
    h_muadh: ['Dochter en zus: elk de helft', 'Toen de Boodschapper van Allah ﷺ nog leefde, oordeelde Muadh ibn Jabal bij ons: de helft voor de dochter, de helft voor de zus.', 'Bukhari 6741'],
    h_saad: ['De twee dochters van Sa’d', 'Geef de twee dochters van Sa’d twee derde, geef hun moeder een achtste, en wat overblijft is voor jou.', 'Tirmidhi 2092, Abu Dawud 2892, Ibn Majah 2720'],
    h_third: ['Een derde, en dat is al veel', 'Een derde, en een derde is veel. Het is beter uw erfgenamen welgesteld achter te laten dan arm, terwijl zij de mensen om hulp vragen.', 'Bukhari 2742, Muslim 1628'],
    h_will: ['Geen legaat voor een erfgenaam', 'Allah heeft ieder zijn recht gegeven: geen legaat voor een erfgenaam.', 'Abu Dawud 2870, Tirmidhi 2120, Ibn Majah 2713'],
    h_gm: ['De grootmoeder', 'Ik was erbij toen de Boodschapper van Allah ﷺ haar een zesde gaf. Omar zei later tegen de grootmoeders: als jullie met twee zijn, dan delen jullie het.', 'Muwatta van Malik, Abu Dawud 2894, Tirmidhi 2101, Ibn Majah 2724. Over de keten bestaat discussie, de regel wordt door de vier scholen aanvaard.'],
    h_ali: ['Eerst de schuld, en de naaste broer', 'Jullie lezen « na een legaat of een schuld », en de Boodschapper van Allah ﷺ liet de schuld betalen vóór het legaat. Een man erft van zijn broer met dezelfde vader en moeder, en gaat voor op de halfbroer langs vaderskant.', 'Tirmidhi 2094, Ibn Majah 2739, overgeleverd door Ali. Over de keten bestaat discussie, de geleerden volgen de regel.'],
    h_faith: ['Moslim en niet-moslim', 'Een moslim erft niet van een niet-moslim, en een niet-moslim erft niet van een moslim.', 'Bukhari 6764, Muslim 1614'],
    h_killer: ['De moordenaar erft niet', 'De moordenaar krijgt niets van de erfenis.', 'Overgeleverd door al-Bayhaqi, versterkt door andere overleveringen'],
    h_born: ['De pasgeborene', 'Als de pasgeborene bij de geboorte huilt, erft hij.', 'Abu Dawud 2920'],
    h_uncle: ['De oom langs moederskant', 'De oom langs moederskant erft van wie geen erfgenaam heeft.', 'Tirmidhi 2103'],
    h_zayd: ['De kinderen van de zoon', 'Zayd ibn Thabit: de kinderen van zonen hebben de rang van kinderen, als er geen nader kind is. Hun jongens zijn als zonen, hun meisjes als dochters. Het kind van een zoon erft niet naast de zoon.', 'Bukhari, hoofdstuktitel voor hadith 6735'],
    b_furud: ['Wie krijgt welke breuk', 'De zes delen, en de lijst van wie er recht op heeft. De Rahbiyya en de Durra zijn gedichten die studenten uit het hoofd leren.'],
    b_gfplace: ['De grootvader op de plaats van de vader', 'Als de vader er niet meer is, neemt de grootvader zijn plaats in, met drie verschillen. In de twee gevallen van Omar houdt de moeder haar volle derde. Naast broers en zussen deelt hij met hen, behalve bij Abu Hanifa. En hij sluit de moeder van de vader niet uit. Zonder grootvader volgt zijn eigen vader dezelfde regel.'],
    b_order: ['De volgorde', 'Begrafenis, schulden, legaat tot een derde, en dan de verdeling onder de erfgenamen. Een verpand goed betaalt eerst zijn eigen schuld, nog vóór de begrafenis. Bij de hanbalieten gaat de begrafenis voor.'],
    b_hajb: ['Wie sluit wie uit', 'De volledige lijst van uitgesloten verwanten, en van wie hen uitsluit.'],
    b_six: ['Verwanten die nooit uitgesloten worden', 'Echtgenoot, echtgenote, vader, moeder, zoon en dochter worden nooit volledig uitgesloten. Daarover is iedereen het eens.'],
    b_omar: ['De twee gevallen van Omar', 'Met een echtgenoot of echtgenote, een vader en een moeder krijgt de moeder een derde van de rest. Met een grootvader in plaats van de vader houdt zij het volledige derde.'],
    b_sib: ['De moeder en uitgesloten broers', 'Twee broers of zussen brengen het deel van de moeder van 1/3 naar 1/6, ook als de vader hen uitsluit. Ibn Taymiyya denkt er anders over.'],
    b_awl: ['De vermindering (awl)', 'De basissen 6, 12 en 24 kunnen stijgen: 6 tot 10, 12 tot 17, 24 tot 27. Omar paste dit als eerste toe, op advies van al-Abbas. Ibn Abbas dacht er anders over.'],
    b_radd: ['De teruggave (radd)', 'Hanafieten en hanbalieten geven de rest terug aan de erfgenamen, behalve aan echtgenoten: dat is de mening van Ali. Malik en asj-Sjafii geven de rest aan de schatkist. Hun latere leerlingen geven de rest aan de erfgenamen als de schatkist niet goed beheerd wordt.'],
    b_code: ['Marokkaanse familiewet, artikel 349', 'Als er alleen erfgenamen met een vast deel zijn, gaat de rest naar hen, naar verhouding van hun deel. De tekst sluit de echtgenoot of echtgenote niet uit. Kalief Othman gaf hun ook al de rest.'],
    b_wajiba: ['Het verplichte legaat in Marokko', 'De kinderen van een zoon of dochter die vóór de ouders stierf, krijgen het deel dat hun vader of moeder hun zou hebben nagelaten, tot een derde.'],
    b_reform: ['De hervorming van de Marokkaanse familiewet', 'Eind december 2026 was de tekst nog niet ingediend bij het parlement. De familiewet van 2004 geldt.'],
    b_convert: ['Een moslim en zijn niet-moslimse ouders', 'De meeste geleerden volgen de hadith: geen erfenis tussen geloven. Muadh, Muawiya en de Europese Fatwaraad laten de moslim erven van zijn niet-moslimse verwanten.'],
    b_gf: ['Grootvader met broers en zussen', 'Hij krijgt wat voor hem het voordeligst is: delen zoals een broer, 1/3, of 1/6 van alles. Dat is de methode van Zayd ibn Thabit, gevolgd door malikieten, sjafiieten en hanbalieten. Abu Hanifa behandelt hem als een vader.'],
    b_akd: ['De Akdariyya', 'Echtgenoot, moeder, grootvader en één zus: van 6 naar 9, dan naar 27.'],
    b_mush: ['Het gedeelde derde (mushtaraka)', 'Malikieten en sjafiieten laten de broers meedelen met de halfbroers langs moederskant. Hanafieten en hanbalieten geven hun niets.'],
    b_malik: ['De Malikiyya', 'Bij de malikieten krijgt de grootvader in dit geval de hele rest.'],
    b_gm: ['De grootmoeder naast de vader', 'Malik, asj-Sjafii en Abu Hanifa geven haar niets. Ahmad geeft haar 1/6.'],
    b_imped: ['Wat het recht om te erven wegneemt', 'Drie redenen in de vier scholen: opzettelijke doodslag, verschil van geloof en, vroeger, slavernij. Bij onopzettelijke doodslag laat Malik erven van de bezittingen, maar niet van het bloedgeld. De drie andere scholen weigeren.'],
    b_far: ['Verre verwanten', 'Kinderen van dochters en zussen, dochters van broers, tantes, ooms en tantes langs moederskant. Hanafieten en hanbalieten laten hen erven als er naast de echtgenoot of echtgenote geen andere erfgenaam is. Malik en asj-Sjafii geven hun niets. Latere geleerden van hun scholen laten hen erven als de schatkist niet goed beheerd wordt.'],
    b_haml: ['Het ongeboren kind', 'Het erft als het levend geboren wordt. Verdeelt men eerder, dan krijgt ieder alleen wat zeker is en wordt de rest bewaard. De hanafieten rekenen op één kind, de hanbalieten op twee. De sjafiieten leggen geen aantal vast. De malikieten wachten op de geboorte.'],
    b_lost: ['De vermiste persoon', 'We rekenen met de vermiste persoon en daarna zonder. Ieder krijgt het kleinste van zijn twee delen, en de rest wordt bewaard tot er nieuws is, of tot een rechter de vermiste dood verklaart. De vier scholen rekenen zo.'],
    b_chain: ['Erfgenamen sterven vóór de verdeling', 'Het deel van een erfgenaam is van hem vanaf het overlijden. Sterft hij vóór de verdeling, dan gaat het naar zijn eigen erfgenamen, en zo verder. De boeken noemen deze berekening munasakha.'],
    b_same: ['Verwanten die samen stierven', 'Weet men niet wie eerst stierf, dan laten Malik, asj-Sjafii en Abu Hanifa hen niet van elkaar erven. Ahmad laat hen wel van elkaar erven, van hun oorspronkelijke bezittingen.'],
    b_dinar: ['De Dinariyya', 'Het verhaal van de zus die één dinar van de 600 krijgt.'],
    b_div: ['De scheiding', 'Tijdens de wachttijd van een herroepelijke scheiding erven de echtgenoten nog van elkaar. Na een definitieve scheiding, uitgesproken in goede gezondheid, niet meer.'],
    b_ill: ['Scheiding tijdens de laatste ziekte', 'Na een definitieve scheiding laat Abu Hanifa de echtgenote erven als de man tijdens de wachttijd sterft. Ahmad ook later, zolang zij niet hertrouwd is. Malik altijd. Bij asj-Sjafii is de aanvaarde mening dat zij niet erft.'],
    b_debts: ['De schulden van de overledene', 'Ze worden betaald vóór de verdeling. De bruidsgave die de echtgenote nog moet krijgen, hoort erbij. Over zakat of een bedevaart die nog verschuldigd was, verschillen de scholen. Sjafiieten en hanbalieten betalen ze uit alle bezittingen. Hanafieten en malikieten alleen als de overledene dat gevraagd heeft, tot een derde. Uitzondering bij de malikieten: zakat die de overledene in goede gezondheid voor getuigen erkend heeft, wordt uit alle bezittingen betaald.'],
    b_couple: ['De bezittingen van het koppel', 'In België gaat zonder huwelijkscontract de helft van de gemeenschappelijke goederen naar de echtgenoot of echtgenote die nog leeft. De andere helft en de eigen goederen van de overledene vormen de nalatenschap.'],
    b_wedlock: ['Het kind geboren buiten het huwelijk', 'Het erft van zijn moeder, en zij van het kind. Het erft niet van zijn biologische vader, en die erft niet van het kind.'],
    b_adopt: ['Het adoptiekind', 'Adoptie schept geen verwantschap: het kind erft niet van zijn adoptieouders. Het is aanbevolen om het kind een legaat na te laten.'],
    b_women: ['Als een vrouw evenveel of meer krijgt', 'Voorbeelden: moeder en vader met een zoon, broer en zus langs moederskant, echtgenoot en dochters.'],
  },
  bookNames: { url: 'Open de bladzijde' },
  ijma: {
    277: 'De bezittingen gaan naar alle kinderen: voor de jongen het deel van twee meisjes. Zijn er ook erfgenamen met een vast deel, dan krijgen zij eerst, en de rest gaat naar de kinderen.',
    278: 'Voor twee dochters twee derde.',
    279: 'Zonder eigen kind nemen de kinderen van de zoon de plaats van de kinderen in: de jongens die van de jongens, de meisjes die van de meisjes.',
    280: 'De kinderen van dochters erven niet en sluiten niemand uit. Alleen over de verre verwanten bestaat verschil van mening.',
    281: 'De dochters van de zoon erven niet als de dochters al twee derde hebben, behalve als er een jongen bij hen is.',
    283: 'Laat hij een dochter en een zoon van een zoon na: de helft voor de dochter, de rest voor de zoon van de zoon.',
    286: 'Als zijn beide ouders van hem erven: twee derde voor de vader, een derde voor de moeder.',
    288: 'Laat hij een broer en een zus na, dan delen zij de bezittingen: voor de broer het deel van twee zussen.',
    289: 'De echtgenoot erft de helft als zijn vrouw geen kind en geen kind van een zoon nalaat.',
    290: 'Hij krijgt een kwart als zij een kind of kleinkind nalaat, en daar gaat niets van af.',
    291: 'De echtgenote erft een kwart als haar man geen kind en geen kind van een zoon nalaat.',
    292: 'Zij erft een achtste als hij een kind of een kind van een zoon nalaat.',
    293: 'Voor vier echtgenotes geldt dezelfde regel als voor één.',
    296: 'Broers en zussen langs moederskant erven niet naast een kind van de overledene, jongen of meisje.',
    297: 'Zij erven ook niet naast de vader of de vader van de vader. Anders krijgt één van hen een zesde, en een broer en een zus delen een derde gelijk.',
    298: 'Broers en zussen met dezelfde ouders of dezelfde vader erven niet naast de zoon, de zoon van de zoon of de vader.',
    299: 'Voor meer dan twee dochters geldt dezelfde regel als voor twee dochters.',
    300: 'De broer met dezelfde ouders neemt alles als niemand naast hem een bekend deel heeft.',
    301: 'Zonder broers en zussen met dezelfde ouders nemen die van dezelfde vader hun plaats in.',
    302: 'De zussen van dezelfde vader erven niet als de zussen met dezelfde ouders twee derde hebben, behalve als er een broer bij hen is.',
    304: 'Voor de grootmoeder een zesde, als de overledene geen moeder meer heeft.',
    307: 'Twee grootmoeders van dezelfde graad, die allebei erven, delen het zesde.',
    309: 'De moeder sluit de grootmoeders uit.',
    311: 'Alleen de vader sluit de vader van de vader uit.',
    312: 'Voor de grootvader geldt de regel van de vader.',
    313: 'Broers en zussen langs moederskant erven niet naast een kind of een vader.',
    314: 'De grootvader sluit hen uit zoals de vader hen uitsluit.',
    315: 'Laat hij een zoon en een vader na: een zesde voor de vader, de rest voor de zoon. Naast een zoon volgt de grootvader dezelfde regel.',
    318: 'Als niemand een vast deel heeft, gaan de bezittingen naar wie de rest neemt (asaba).',
    320: 'Wie opzettelijk doodde, erft niets: niet van de bezittingen van het slachtoffer en niet van het bloedgeld.',
    321: 'Wie zonder opzet doodde, erft niet van het bloedgeld.',
    402: 'Na een herroepelijke scheiding, gezond of ziek, erft de ene als de andere tijdens de wachttijd sterft.',
    403: 'Na een drievoudige scheiding, uitgesproken in goede gezondheid, erft geen van beiden van de ander.',
  },
  faq: {
    fatwa: ['Is dit een fatwa?', 'Nee. De app past de regels van de vier soennitische scholen toe en toont zijn bronnen. Laat de verdeling nakijken door een geleerde voordat u een erfenis uitdeelt.'],
    law: ['En de wet van mijn land?', 'De burgerlijke wet kan een andere verdeling geven. In België bijvoorbeeld hebben de kinderen samen recht op minstens de helft van het vermogen (notaire.be, juni 2026). In de Europese Unie, behalve in Denemarken en Ierland, geldt in principe de wet van het land waar men woonde. Men kan in een testament de wet van zijn nationaliteit kiezen. Raadpleeg tijdens uw leven een notaris.'],
    reform: ['Verandert de hervorming van de Marokkaanse familiewet de delen?', 'Nog niet. Eind december 2026 was het voorstel nog niet ingediend bij het parlement: de familiewet van 2004 geldt nog altijd. Kijk dit na voordat u verdeelt.'],
    debts: ['Welke schulden betaalt men vóór de verdeling?', 'Leningen, rekeningen, en de bruidsgave die de echtgenote nog moet krijgen. Over zakat of een bedevaart die nog verschuldigd was, verschillen de scholen. Sjafiieten en hanbalieten betalen ze uit alle bezittingen. Hanafieten en malikieten in het algemeen alleen als de overledene dat gevraagd heeft, tot een derde.'],
    couple: ['Hoe telt men iets dat met twee gekocht is?', 'Tel alleen wat van de overledene was. Van een huis dat twee mensen elk voor de helft kochten, telt men de helft. In België is zonder huwelijkscontract de helft van de gemeenschappelijke goederen al van de echtgenoot of echtgenote die nog leeft (notaire.be).'],
    orphans: ['Een kind stierf vóór zijn vader of moeder. Erven zijn kinderen?', 'De kinderen van een zoon erven meestal als de overledene geen levende zoon nalaat. Anders erven zij niet, en de kinderen van een dochter ook niet. U kunt hun dan een legaat nalaten, tot 1/3. In Marokko voorziet de wet een verplicht legaat: de app berekent dat bij « Bijzondere gevallen ».'],
    unborn: ['Een vrouw in de familie is zwanger?', 'Het kind erft als het levend geboren wordt. Het eenvoudigst is wachten op de geboorte. Anders krijgt ieder alleen wat zeker is en wordt de rest bewaard. De app berekent dat bij « Bijzondere gevallen ».'],
    chain: ['Een erfgenaam stierf vóór de verdeling?', 'Zijn deel is niet verloren: het gaat naar zijn eigen erfgenamen. De app berekent dat bij « Bijzondere gevallen », ook als meerdere erfgenamen na elkaar stierven.'],
    lost: ['Een verwant is vermist?', 'We rekenen met de vermiste persoon en daarna zonder, en ieder krijgt het kleinste van zijn twee delen. De rest wordt bewaard tot er nieuws is. De app berekent dat bij « Bijzondere gevallen ».'],
    same: ['Twee verwanten stierven in hetzelfde ongeval?', 'Weet men wie eerst stierf, dan erft de ander van hem, en daarna gaat dat deel naar diens eigen erfgenamen. Weet men het niet, dan laten drie scholen hen niet van elkaar erven. Ahmad denkt er anders over.'],
    killer: ['Heeft een erfgenaam de dood veroorzaakt?', 'Wie opzettelijk doodde, erft niets. Was het een ongeval, dan laten drie scholen hem niet erven. Malik laat hem erven van de bezittingen, maar niet van het bloedgeld. Vraag het aan een geleerde.'],
    convert: ['Ik ben moslim, mijn ouders niet. Mag ik van hen erven?', 'De meeste geleerden zeggen nee, vanwege de hadith. Sommige Metgezellen en de Europese Fatwaraad zeggen ja. Vraag het aan een geleerde.'],
    divorce: ['En bij een scheiding?', 'Tijdens de wachttijd van een herroepelijke scheiding erft elk nog van de ander. Na een definitieve scheiding niet meer. Werd die uitgesproken tijdens de laatste ziekte, dan zijn de meningen verdeeld.'],
    adopt: ['Erft een adoptiekind?', 'Nee, adoptie geeft in de islam geen recht op een erfenis. Hetzelfde geldt voor een opgevangen kind (kafala). U kunt het een legaat nalaten, tot 1/3.'],
    wedlock: ['Erft een kind dat buiten het huwelijk geboren is?', 'Het erft van zijn moeder, en zij van het kind. Het erft niet van zijn biologische vader, maar men kan het een legaat nalaten, tot 1/3.'],
    more: ['Mag men een erfgenaam meer geven via een testament?', 'Een legaat aan een erfgenaam is niet geldig, tenzij de andere erfgenamen het aanvaarden.'],
  },
  limits: ['Meer dan zes overlijdens na elkaar.', 'Twee bijzondere gevallen tegelijk, bijvoorbeeld een ongeboren kind en een vermiste persoon.', 'Verre verwanten: kinderen van dochters en zussen, dochters van broers, tantes, ooms en tantes langs moederskant.', 'Kleinkinderen en achterkleinkinderen samen, of grootmoeders en overgrootmoeders samen.', 'Het verplichte legaat van andere landen dan Marokko.', 'Iemand die langs twee wegen verwant is, bijvoorbeeld een echtgenoot die ook een neef is.'],
  };
})();

/* English */
I18N.en = (() => {
  const s = n => n > 1 ? 's' : '', nth = i => ['1st', '2nd', '3rd'][i] || `${i + 1}th`;
  return {
  code: 'en', dir: 'ltr', locale: 'en-GB', label: 'English', short: 'EN', and: ' and ',
  title: 'Nasib, inheritance in Islam',
  ui: {
    brand: 'Nasib', tagline: 'Inheritance in Islam, explained',
    nav: { calcul: 'Calculate', lecons: 'Learn', cas: 'Famous cases', sources: 'Sources' },
    lang: 'Language', skip: 'Skip to content',
    h1: 'Who inherits, and how much?', sub: 'Build the family. The rosette is shared out before your eyes, step by step.',
    without: 'What if this person were not there?', less: 'What if there were one fewer?', comment: 'Comment', share: 'Share the app', changed: 'What changes', unchanged: 'Nothing changes for the others.',
    spoken: { '1/2': 'one half', '1/3': 'one third', '2/3': 'two thirds', '1/4': 'one quarter', '3/4': 'three quarters', '1/6': 'one sixth', '5/6': 'five sixths', '1/8': 'one eighth', _: '{a} over {b}' },
    fiche: {
      title: 'Final sheet of the shares', sub: 'The full calculation, with the source of every share.', open: 'Final sheet, sources and PDF', print: 'Print or PDF', onSite: 'Print from the website', link: 'Share this calculation', linkOk: 'Link copied', back: 'Back to the calculation',
      privacy: 'Names and amounts stay on your device. The shared link holds only the family and the school.',
      deadM: 'Name of the deceased', deadF: 'Name of the deceased', date: 'Date of death', name: 'Name', estateOf: 'Estate of', received: 'Shared with you',
      before: 'Before sharing', cut: 'reduced to 1/3', result: 'Final result', heir: 'Heir', share: 'Share', amount: 'Amount', parts: '{a} of {b}',
      base: { simple: 'Base: {t}.', heads: 'Base: {t} equal parts.', mult: 'Base: {a}. It is multiplied by {k} so that each person gets a whole number of parts: {t}.', awl: 'Base: {a}, raised to {b} by the reduction (’awl).', awlMult: 'Base: {a}, raised to {b} by the reduction (’awl), then multiplied by {k}: {t}.', radd: 'Base: {a}. After the remainder is given back (radd), it becomes {t}.' },
      steps: 'The calculation, step by step', src: 'Sources for this calculation', review: 'Review', by: 'Checked by', on: 'Date', sign: 'Signature',
      round: 'Amounts are rounded. Total difference: {x}.', made: 'Calculated with Nasib on {d}', shareText: 'How this estate is shared in Islam, step by step', install: 'Install the app',
    },
    example: 'Example', mine: 'My family', make: 'Build my family', show: 'Show the shares', reset: 'Clear all', undo: 'Undo',
    segFam: 'Family', segMoney: 'Amount', segRes: 'Result',
    who: 'The person who died is', man: 'A man', woman: 'A woman',
    school: 'School of law', schoolHelp: 'Choose the one your family or your country follows. For a simple family, all four give the same result.',
    schools: { maliki: 'Maliki', hanafi: 'Hanafi', shafii: 'Shafi’i', hanbali: 'Hanbali' },
    alive: 'Who is still alive?', aliveHelp: 'Add only the relatives who were alive at the time of death.',
    groups: { spouse: 'Marriage', kids: 'Children', parents: 'Parents', grandkids: 'Grandchildren, through a son', grandparents: 'Grandparents', siblings: 'Brothers and sisters', far: 'More distant family' },
    add: 'Add', remove: 'Remove', yes: 'Yes', no: 'No',
    tagBlocked: 'blocked', tagNothing: 'nothing left', tagGets: 'inherits',
    surplusT: 'If nobody takes the remainder', surplus: {
      radd: 'It goes back to the heirs, except the husband or wife (Hanafis, Hanbalis, and later scholars of the other two schools)',
      raddAll: 'It goes back to everyone, spouse included (Moroccan Family Code, article 349)',
      treasury: 'It goes to the public treasury (older view, Maliki and Shafi’i)' },
    more: 'Advanced setting',
    money: 'What does the person leave?', moneyHelp: 'Optional. With an amount, the app shows how much each person gets.',
    amount: 'Value of what the person owned', currency: 'Currency', funeral: 'Funeral', debts: 'Debts', will: 'Will (bequest)',
    net: 'To share between the heirs', willCap: 'The bequest is more than 1/3 of what remains after the debts. It is reduced to {x}, unless the heirs accept more.',
    debtsOver: 'The funeral and the debts take up the whole estate: there is nothing to share.',
    moneyOwn: 'Count only what belonged to the person. For something two people bought together, count only that person’s part.', moneyMahr: 'Under debts, also count any dowry still owed to the wife.',
    ruleTag: { raddAll: 'Moroccan Code', treasury: 'older view' }, rounded: 'Percentages are rounded: the exact share is the fraction.',
    hints: {
      grandkids: ['What about great-grandchildren?', 'If no grandchild through a son is alive any more, put the children of a son’s son here: the rule is the same.'],
      grandparents: ['What about great-grandparents?', 'Has the grandfather already died? Put his father in his place. Is no grandmother alive? Put the mother of one of them in her daughter’s place.'],
      far: ['What about a nephew’s or a cousin’s son?', 'If no nephew in this list is alive, put their sons in their place. The same goes for cousins. After them comes the father’s uncle: add him as a cousin.'],
    },
    each: 'each', eachF: 'each', together: 'together', total: 'Total', ofEstate: 'of the estate',
    resT: 'The shares', resNone: 'Add at least one relative to see the shares.', getsT: 'They inherit', blockedT: 'They do not inherit here', residueT: 'Share with no close heir',
    why: 'Why?', proof: 'The evidence', close: 'Close', open: 'Read the page of the book', openVerse: 'Read the verse on quran.com',
    compareT: 'The four schools, side by side', compareSame: 'The four schools give the same shares for this family.', compareDiff: 'The schools disagree about this family. The differences are on a gold background.',
    copy: 'Copy the summary', copied: 'Summary copied', copyFail: 'Copying did not work. Select the text below.',
    check: 'Have these shares checked by a scholar or a notary before you give anything out.',
    noteGrand: 'Some grandchildren are blocked here. A bequest of up to 1/3 can be left to them. In Morocco, the law provides a compulsory bequest if their father or mother has already died (Family Code, articles 369 to 372).',
    prev: 'Previous step', next: 'Next step', play: 'Play', pause: 'Pause', replay: 'Replay', step: 'Step {i} of {n}',
    voiceOn: 'Turn the voice on', voiceOff: 'Turn the voice off', voiceNo: 'The voice is not available here.', slow: 'Slow speed', normal: 'Normal speed',
    pieces: '{n} of 24', left: 'left', allOf: 'pieces', done: 'shared', over: 'too much!',
    lessonsT: 'Learn it in ten lessons', lessonsSub: 'Each lesson is a small animation. Go at your own pace.', lesson: 'Lesson', seen: 'seen', nextLesson: 'Next lesson', tryIt: 'Try it with my family',
    casesT: 'Famous cases', casesSub: 'Real families and textbook ones, settled by the Prophet ﷺ, his Companions and the scholars.', watch: 'Show the shares', caseTag: 'Famous case',
    srcT: 'Where do these rules come from?', srcSub: 'Every share on screen points to a verse, a hadith or a book page that you can open.',
    consT: 'The consensus of scholars', consSub: 'The points on which all scholars agree, written down more than a thousand years ago by Ibn al-Mundhir in his book al-Ijma.', cons: 'Consensus of scholars', consNo: 'point {n}', consBook: 'Ibn al-Mundhir, al-Ijma', lawT: 'Today’s laws and opinions', srcCount: '{a} verses, {b} hadiths, {c} points of consensus and {d} books, with a link to every page.',
    versesT: 'The Quran', hadithT: 'The hadiths', booksT: 'The books of the four schools', faqT: 'Common questions', limitsT: 'What the app does not calculate',
    meaning: 'Meaning of the text, written for the app. For a recognised translation, open the verse on quran.com.', meaningH: 'Meaning of the text, written for the app.',
    offline: 'Nasib is saved on this device: it also works without a connection.', testedT: 'How the calculation is checked', tested: 'The calculation was tested on 105 examples with figures printed in the books, 2 examples from Moroccan practice and 28 points of consensus. A second engine, written separately, gives the same result for more than 130,000 families and 115,000 special cases, in all four schools. More than 400,000 sentences of explanation were also checked, each against the family it appears with.',
    foot: 'Nasib helps you understand and prepare. It is not a fatwa, and not a notary’s deed.',
    gfOpt: { GF_share: 'sharing like a brother', GF_third: 'taking 1/3 of everything', GF_third_rest: 'taking 1/3 of the remainder', GF_sixth_min: 'keeping 1/6 of everything' },
    sum: { title: 'Shares of the estate according to Islam', man: 'Deceased: a man', woman: 'Deceased: a woman', school: 'School', gets: 'Inherit', no: 'Do not inherit', made: 'Calculated with Nasib. To be checked by a scholar or a notary.' },
  },
  dec: { m: ['the deceased', 'of the deceased'], f: ['the deceased', 'of the deceased'] },
  desc: ['a child', 'children', 'a grandchild through a son', 'grandchildren through a son'], sons: ['a son', 'sons', 'a grandson through a son', 'grandsons through a son'],
  one: s => s.replace(/^the (?=[aeiou])/, 'an ').replace(/^the /, 'a '),
  heirs: {
    H: ['Husband', '', 'the husband', '', 'to the husband', ''],
    W: ['Wife', '', 'the wife', 'the {n} wives', 'to the wife', 'to the {n} wives'],
    S: ['Son', '', 'the son', 'the {n} sons', 'to the son', 'to the {n} sons'],
    D: ['Daughter', '', 'the daughter', 'the {n} daughters', 'to the daughter', 'to the {n} daughters'],
    SS: ['Grandson', 'through a son', 'the grandson', 'the {n} grandsons', 'to the grandson', 'to the {n} grandsons'],
    SD: ['Granddaughter', 'through a son', 'the granddaughter', 'the {n} granddaughters', 'to the granddaughter', 'to the {n} granddaughters'],
    F: ['Father', '', 'the father', '', 'to the father', ''],
    M: ['Mother', '', 'the mother', '', 'to the mother', ''],
    GF: ['Grandfather', 'father’s side', 'the grandfather', '', 'to the grandfather', ''],
    GMp: ['Grandmother', 'father’s side', 'the grandmother on the father’s side', '', 'to the grandmother on the father’s side', ''],
    GMm: ['Grandmother', 'mother’s side', 'the grandmother on the mother’s side', '', 'to the grandmother on the mother’s side', ''],
    FB: ['Brother', 'same parents', 'the brother', 'the {n} brothers', 'to the brother', 'to the {n} brothers'],
    FS: ['Sister', 'same parents', 'the sister', 'the {n} sisters', 'to the sister', 'to the {n} sisters'],
    PB: ['Half-brother', 'father’s side', 'the half-brother on the father’s side', 'the {n} half-brothers on the father’s side', 'to the half-brother on the father’s side', 'to the {n} half-brothers on the father’s side'],
    PS: ['Half-sister', 'father’s side', 'the half-sister on the father’s side', 'the {n} half-sisters on the father’s side', 'to the half-sister on the father’s side', 'to the {n} half-sisters on the father’s side'],
    MB: ['Half-brother', 'mother’s side', 'the half-brother on the mother’s side', 'the {n} half-brothers on the mother’s side', 'to the half-brother on the mother’s side', 'to the {n} half-brothers on the mother’s side'],
    MS: ['Half-sister', 'mother’s side', 'the half-sister on the mother’s side', 'the {n} half-sisters on the mother’s side', 'to the half-sister on the mother’s side', 'to the {n} half-sisters on the mother’s side'],
    FBS: ['Nephew', 'brother’s son', 'the nephew, the brother’s son,', 'the {n} nephews, the brother’s sons,', 'to the nephew, the brother’s son', 'to the {n} nephews, the brother’s sons'],
    PBS: ['Nephew', 'half-brother’s son, father’s side', 'the nephew, the half-brother’s son,', 'the {n} nephews, the half-brother’s sons,', 'to the nephew, the half-brother’s son', 'to the {n} nephews, the half-brother’s sons'],
    FU: ['Uncle', 'father’s brother', 'the uncle, the father’s brother,', 'the {n} uncles, the father’s brothers,', 'to the uncle, the father’s brother', 'to the {n} uncles, the father’s brothers'],
    PU: ['Uncle', 'father’s half-brother, father’s side', 'the uncle, the father’s half-brother,', 'the {n} uncles, the father’s half-brothers,', 'to the uncle, the father’s half-brother', 'to the {n} uncles, the father’s half-brothers'],
    FUS: ['Cousin', 'uncle’s son', 'the cousin, the uncle’s son,', 'the {n} cousins, the uncle’s sons,', 'to the cousin, the uncle’s son', 'to the {n} cousins, the uncle’s sons'],
    PUS: ['Cousin', 'son of the father’s half-brother', 'the cousin, son of the father’s half-brother,', 'the {n} cousins, sons of the father’s half-brother,', 'to the cousin, son of the father’s half-brother', 'to the {n} cousins, sons of the father’s half-brother'],
  },
  icons: { '#fun': 'Funeral', '#debt': 'Debts', '#will': 'Will', '#lost': 'Missing', '#heirs': 'Heirs', '#adopt': 'Adopted child', '#step': 'Stepchildren', '#inlaw': 'Parents-in-law', '#ex': 'Former spouse', '#harm': 'Murderer', '#faith': 'Other religion', '#treasury': 'Treasury' },
  notes: { kids: 'with children', nokids: 'no children', alone: 'alone', two: 'two or more', many: 'several', norel: 'no children', ofson: 'of the late son', lost: 'missing' },
  cap: {
    intro: p => `${p.Dec} leaves ${p.n} relative${s(p.n)}. The golden rosette is the whole estate: 24 pieces to share.`,
    before: () => 'Before sharing, the funeral is paid, then the debts, then the will, up to 1/3. What remains is shared.',
    beforeAmt: p => `Out of ${p.gross}, the funeral, the debts and the bequest come off first. ${p.net} is left to share.`,
    block_closer: p => `${p.By} ${p.byPl ? 'are' : 'is'} closer to ${p.dec}: ${p.who} ${p.pl ? 'do' : 'does'} not inherit.`,
    block_fuller: p => `At the same rank, a tie through both father and mother comes before a tie through the father alone: ${p.who} ${p.pl ? 'do' : 'does'} not inherit.`,
    block_mother: p => `The mother is alive: ${p.who} ${p.pl ? 'do' : 'does'} not inherit.`,
    block_link: () => 'The father is alive: his own mother does not inherit beside him. In the Hanbali school she still inherits.',
    block_stronger: p => `${p.By} ${p.byPl ? 'have' : 'has'} the same father and the same mother as ${p.dec}, and ${p.byPl ? 'come' : 'comes'} before ${p.who}.`,
    block_sisterresid: p => `Beside a ${p.gd ? 'son’s daughter' : 'daughter'}, ${p.by} ${p.byPl ? 'take' : 'takes'} the remainder, as a brother would. So ${p.who} ${p.pl ? 'do' : 'does'} not inherit.`,
    block_kalala: p => `Brothers and sisters on the mother’s side inherit only if there is no child, no grandchild through a son, no father and no grandfather. Here there is ${p.by}.`,
    block_two_D: p => `${p.By} already take the 2/3 reserved for daughters. Without a grandson beside them, ${p.who} ${p.pl ? 'get' : 'gets'} nothing.`,
    block_two_FS: p => `${p.By} already take the 2/3 reserved for sisters. Without a half-brother beside them, ${p.who} ${p.pl ? 'get' : 'gets'} nothing.`,
    block_muadda: p => `${p.Who} counted in the calculation against the grandfather, but ${p.by} ${p.byPl ? 'come' : 'comes'} first.`,
    H_half: p => `The husband gets ${p.fr}: she had no child, and no grandchild through a son.`,
    H_quarter: p => `The husband gets ${p.fr}, because she had ${p.kids}.`,
    W_quarter: p => `${p.Who} ${p.pl ? 'share' : 'gets'} ${p.fr}: he had no child, and no grandchild through a son.`,
    W_eighth: p => `${p.Who} ${p.pl ? 'share' : 'gets'} ${p.fr}, because he had ${p.kids}.`,
    M_third: p => `The mother gets ${p.fr}: there is no child, no grandchild through a son, and fewer than two brothers or sisters.`,
    M_sixth_desc: p => `The mother gets ${p.fr}, because ${p.dec} had ${p.kids}.`,
    M_sixth_sib: p => `The mother gets ${p.fr} instead of 1/3, because there are at least two brothers or sisters, even if they do not inherit.`,
    M_third_rest: p => `Umar’s ruling: the mother gets a third of what remains after ${p.spouse}, that is ${p.fr}. The father keeps twice as much.`,
    GM_sixth: p => `${p.Who} gets ${p.fr}, because ${p.dad ? 'the mother and the father are no longer alive' : 'the mother is no longer alive'}.`,
    GM_sixth_F: p => `${p.Who} gets ${p.fr}, because the mother is no longer alive. The father is alive, but in the Hanbali school he does not block his own mother.`,
    GM_shared: p => `${p.dad ? 'The mother and the father are no longer alive' : 'The mother is no longer alive'}: the two grandmothers share 1/6 equally.`,
    F_sixth: p => `The father gets ${p.fr}, because ${p.dec} had ${p.boy}.`,
    F_sixth_rest: p => `The father first gets ${p.fr}. As there is no son and no son’s son, he will also take the remainder.`,
    F_sixth_full: p => `The father gets ${p.fr}. With no son or son’s son he would also take the remainder, but nothing is left.`,
    GF_sixth: p => `The grandfather takes the father’s place: ${p.fr}, because ${p.dec} had ${p.boy}.`,
    GF_sixth_rest: p => `The grandfather takes the father’s place: first ${p.fr}, then the remainder, as there is no son and no son’s son.`,
    GF_sixth_full: p => `The grandfather takes the father’s place: ${p.fr}. With no son or son’s son he would also take the remainder, but nothing is left.`,
    D_half: p => `The daughter gets ${p.fr}: she is alone, with no brother.`,
    D_twothirds: p => `${p.Who} share ${p.fr}, because they have no brother.`,
    SD_half: p => `With no direct child, the granddaughter takes a daughter’s place: ${p.fr}.`,
    SD_twothirds: p => `With no direct child, ${p.who} take the daughters’ place: ${p.fr} together.`,
    SD_sixth: p => `${p.Who} ${p.pl ? 'get' : 'gets'} ${p.fr}: added to the daughter’s half, this makes the 2/3 reserved for daughters.`,
    FS_half: p => `The sister gets ${p.fr}: she has no brother beside her, and there is no child, no grandchild through a son, no father and no grandfather.`,
    FS_twothirds: p => `${p.Who} share ${p.fr}: they have no brother beside them, and there is no child, no grandchild through a son, no father and no grandfather.`,
    PS_half: p => `With no full brother or sister, the half-sister on the father’s side takes the sister’s place: ${p.fr}.`,
    PS_twothirds: p => `With no full brother or sister, ${p.who} take the place of the sisters: ${p.fr} together.`,
    PS_sixth: p => `${p.Who} ${p.pl ? 'get' : 'gets'} ${p.fr}: added to the sister’s half, this makes the 2/3 reserved for sisters.`,
    MU_sixth: p => `${p.Who} gets ${p.fr}: the share of a single brother or sister on the mother’s side.`,
    MU_third: p => `The brothers and sisters on the mother’s side share ${p.fr} equally: here a man and a woman get the same.`,
    mushtaraka: p => `Special case: the fixed shares have taken everything. As ${p.who} also ${p.pl ? 'have' : 'has'} the same mother, the 1/3 is shared equally between them all.`,
    rest_one: p => `The remainder, ${p.rest}, goes ${p.to}: the closest ${p.pl ? 'men' : 'man'} on the father’s side.`,
    rest_son: p => `The remainder, ${p.rest}, goes ${p.to}.`,
    rest_kids: p => `The remainder, ${p.rest}, goes to the children: 2 parts for a son, 1 part for a daughter.`,
    rest_grandkids: p => `The remainder, ${p.rest}, goes to the grandchildren: 2 parts for a boy, 1 part for a girl.`,
    rest_sibs: p => `The remainder, ${p.rest}, goes to the brothers and sisters: 2 parts for a brother, 1 part for a sister.`,
    rest_F: p => `With no child and no grandchild through a son, the father takes the whole remainder: ${p.rest}.`,
    rest_F2: p => `The remainder, ${p.rest}, also goes to the father.`,
    rest_GF: p => `The grandfather takes the father’s place and the whole remainder: ${p.rest}.`,
    rest_GF2: p => `The remainder, ${p.rest}, also goes to the grandfather.`,
    rest_sisD: p => `Beside a ${p.gd ? 'son’s daughter' : 'daughter'}, ${p.who} ${p.pl ? 'have no fixed share: they take' : 'has no fixed share: she takes'} the remainder, ${p.rest}.`,
    nothing: p => `Nothing is left for ${p.who}: the fixed shares have taken everything.`,
    awl: p => `The shares add up to ${p.to}/${p.from}, which is too much. The estate is divided into ${p.to} instead of ${p.from}, and everyone is reduced in the same proportion.`,
    radd: p => `${p.rest} is left, and there is no man on the father’s side to take it. This remainder goes back ${p.to}${p.sp ? `, but not to ${p.sp}` : ''}.`,
    raddAll: p => `${p.rest} is left. Under article 349 of the Moroccan Family Code, it goes back to all the heirs, spouse included, in proportion to their shares.`,
    treasury: p => `${p.rest} is left with no heir. In the older view chosen here, it goes to the public treasury.`,
    residue: p => `${p.rest} is left that ${p.sp} ${p.spPl ? 'do' : 'does'} not take. It goes to distant relatives, such as daughters’ children or aunts, or else to the public treasury.`,
    gf: p => `Beside the brothers and sisters, the grandfather takes his best option: ${p.best}. This gives him ${p.fr}.`,
    gf_min: p => `The grandfather keeps at least 1/6. Nothing is then left for ${p.who}.`,
    sib_gf: p => `The remainder, ${p.rest}, goes ${p.to}${p.both ? ': 2 parts for a brother, 1 part for a sister' : ''}.`,
    fs_muadda: p => `The sister comes before the half-brothers and half-sisters. She takes up to half: ${p.fr}.`,
    pat_muadda: p => `What is left over, ${p.fr}, goes ${p.to}.`,
    gf_malik: p => `Maliki school: the grandfather takes the whole remainder, ${p.rest}. He blocks the brothers and sisters on the mother’s side and keeps the share they would have taken.`,
    akd1: () => 'Special case, the Akdariyya: the sister keeps a fixed share of 1/2, and the grandfather 1/6.',
    akd3: p => `Then the grandfather and the sister put their shares together, ${p.pool}, and divide them: 2 for him, 1 for her.`,
    final: () => 'All done: the whole estate is shared out. Tap a person to find out why.',
    finalResidue: p => `All done. A share of ${p.rest} has no heir among these relatives.`,
  },
  lessons: {
    avant: { t: 'Before sharing', d: 'Funeral, debts, will', s: [
      'The estate is not shared straight away. Three things come before the heirs. Example: a person leaves €24,000, and one piece is worth €1,000.',
      'First the funeral: washing, shroud and burial, without excess. Here, €1,000.',
      'Then all the debts. Here, €5,000. That leaves €18,000.',
      'Then the will: at most 1/3 of what remains, so €6,000. Nothing is bequeathed to an heir, unless the other heirs agree.',
      'What remains, €12,000, is the inheritance. That is the part the app shares out.'] },
    qui: { t: 'Who can inherit?', d: 'Marriage and blood', s: [
      'Two ties give a right to inherit: marriage and blood.',
      'Some relatives are never shut out: the husband or wife, the father, the mother, the son and the daughter.',
      'Others inherit only if nobody closer blocks them: grandchildren through a son, the father’s father, grandmothers, brothers and sisters. Then, on the father’s side: a brother’s son, uncles and cousins.',
      'These people do not inherit: an adopted child, stepchildren, parents-in-law, a former spouse. A bequest of up to 1/3 can be left to them.',
      'Two things take away the right to inherit today: having killed the person on purpose, and not sharing the same religion.'] },
    six: { t: 'The six shares in the Quran', d: '1/2, 1/4, 1/8, 2/3, 1/3, 1/6', s: [
      'The Quran sets six shares. On a rosette of 24 pieces, they all come out exactly.',
      'A half, 12 pieces: for example the husband with no children, a lone daughter, or a lone sister when there are no children and no father.',
      'A quarter, 6 pieces: the husband with children, the wife with no children.',
      'An eighth, 3 pieces: the wife with children. Several wives share it.',
      'Two thirds, 16 pieces: two or more daughters, or two or more sisters, with no brother beside them.',
      'A third, 8 pieces: the mother, when there are no children and fewer than two brothers or sisters. Or several brothers and sisters on the mother’s side.',
      'A sixth, 4 pieces: for example the father or the mother when there are children, the grandmother, a single brother or sister on the mother’s side.'] },
    voile: { t: 'The closest one blocks', d: 'The veil, “hajb”', s: [
      'In Arabic this rule is called hajb, the veil. The closer relative hides the more distant one.',
      'The son blocks the grandson, the brother and the uncle.',
      'The father blocks the grandfather. He also blocks the brothers and sisters.',
      'The mother blocks the grandmothers.',
      'Without the son and the father, the grandson and the grandfather get their place back.',
      'Sometimes the veil is partial. With no children, the husband gets 1/2.',
      'With a child, the husband is not blocked: his share goes from 1/2 to 1/4.'] },
    reste: { t: 'Who takes the remainder?', d: 'The closest on the father’s side', s: [
      'The fixed shares come out first. Here the wife takes 1/8: 3 pieces.',
      '21 pieces are left. They go to the closest man: the son. His sister shares with him: 2 parts for him, 1 part for her.',
      'Result: 14 pieces for the son, 7 for the daughter, 3 for the wife.',
      'With no son, the remainder would go to a son’s son, then to the father. After them, in order: the grandfather and the brothers, the nephew, the uncle, the cousin.'] },
    femme: { t: 'Men and women', d: 'Double, equal, or more', s: [
      'Between a son and a daughter: 2 parts for him, 1 part for her.',
      'Between the father and the mother, when there is a son: the same share, 1/6 each.',
      'Between a brother and a sister on the mother’s side: the same share, 1/6 each here.',
      'A woman can get more than a man. Here the daughter gets 1/2, twice as much as the husband and twice as much as the father.',
      'The double rule applies between children, between brothers and sisters with the same father, and between husband and wife in the same situation. Elsewhere, it all depends on the family.'] },
    awl: { t: 'When there is not enough', d: 'The reduction, “awl”', s: [
      'A woman leaves her husband and two sisters. The husband is due 1/2: 12 pieces.',
      'The two sisters are due 2/3: 16 pieces. That makes 28 pieces, and there are only 24.',
      'A case like this came up under the caliph Umar. He consulted the Companions, and al-Abbas suggested reducing everyone.',
      'The estate is divided into 7 instead of 6. The husband has 3/7, the sisters 4/7. Everyone gives up the same proportion.'] },
    radd: { t: 'When something is left', d: 'The return, “radd”', s: [
      'A man leaves his mother and one daughter. The mother gets 1/6, the daughter 1/2.',
      '8 pieces are left, and there is no man on the father’s side to take them.',
      'The remainder goes back to the heirs in proportion to their shares: 1/4 for the mother, 3/4 for the daughter.',
      'The husband or wife does not take this remainder. In Morocco, the law shares it between everyone, spouse included (article 349).'] },
    ecoles: { t: 'The four schools', d: 'Where they differ', s: [
      'The four schools agree on almost everything. Here are the best-known differences.',
      'Grandfather and brother. For the Hanafis, the grandfather is like a father: he blocks the brother.',
      'For the Malikis, the Shafi’is and the Hanbalis, the grandfather shares with the brother.',
      'Husband, mother, brothers on the mother’s side and a brother: the Hanafis and the Hanbalis leave nothing for the brother.',
      'The Malikis and the Shafi’is let the brother into the third of the brothers on the mother’s side.',
      'The grandmother on the father’s side, when the father is alive: only the Hanbali school gives her 1/6.',
      'The app calculates all four. In the result, you see them side by side.'] },
    apart: { t: 'The special cases', d: 'Unborn child, missing person, deaths in a row, Moroccan bequest', s: [
      'Four situations need a separate calculation. The app does them in the Family tab, under “Special cases”.',
      'A wife is pregnant. The child inherits if born alive. If the estate is shared earlier, the wife and the son receive only what is certain. The rest is kept until the birth (Hanafi calculation).',
      'A woman leaves her husband and a daughter, and her son is missing. We calculate with him, then without him, and each person gets the smaller of the two shares: here 1/4 and 1/4. The rest is kept until there is news.',
      'A man leaves a son and a daughter. The son dies before the estate is shared: his 2/3 are already his.',
      'His share therefore goes to his own heirs. He leaves two boys: each receives 1/3, like their aunt.',
      'A son died before his father and leaves a boy. In Morocco, the law gives that boy a bequest: his father’s share, but never more than 1/3.'] },
  },
  cases: {
    saad: ['The daughters of Sa’d', 'Sa’d ibn al-Rabi’ dies at Uhud. His brother takes everything, and his widow comes to complain. The verses of inheritance are revealed, and the Prophet ﷺ has the two daughters and their mother given their share.', 'The brother, who had taken everything, keeps only the remainder.'],
    masud: ['The ruling of Ibn Mas’ud', 'People ask about a daughter, a granddaughter and a sister. Abu Musa forgets the granddaughter. Ibn Mas’ud corrects him with the ruling of the Prophet ﷺ.', 'Daughter and granddaughter reach 2/3 together. The sister takes the remainder.'],
    omar1: ['Umar’s two cases: the husband', 'A woman leaves her husband, her father and her mother. With a full third, the mother would have twice as much as the father. Umar gives her a third of what remains after the husband.', 'The four schools followed this ruling.'],
    omar2: ['Umar’s two cases: the wife', 'The same question with a wife, a father and a mother. The mother again gets a third of the remainder.', 'The wife and the mother get 1/4 each, the father 1/2.'],
    minbar: ['The question put to Ali in the pulpit', 'Ali is in the middle of a sermon when someone asks: a wife, two daughters, a father and a mother. He answers without stopping: “Her eighth has become a ninth.”', 'The shares add up to 27/24: everyone is reduced.'],
    mubahala: ['The mubahala', 'A husband, a mother and a sister are due 1/2, 1/3 and 1/2. Umar applies the reduction. Later Ibn Abbas disputes it and offers a solemn oath, the mubahala.', 'It goes from 6 parts to 8. The four schools follow Umar.'],
    furukh: ['Ten parts instead of six', 'A husband, a mother, two sisters and two half-sisters on the mother’s side. Judge Shurayh gives the husband 3 parts out of 10. The man complains everywhere that he got “neither the half nor the third”.', 'This is the largest reduction for a base of six.'],
    dinar: ['The sister’s dinar', 'A man leaves 600 dinars, a wife, a mother, two daughters, twelve brothers and one sister. The sister gets a single dinar and complains to Ali. He guesses the whole family and confirms the shares.', 'The remainder is 25 dinars: 2 for each brother, 1 for the sister.'],
    aramil: ['Seventeen women, seventeen dinars', 'Three wives, two grandmothers, four half-sisters on the mother’s side and eight half-sisters on the father’s side. The estate is 17 dinars.', 'The base of 12 rises to 17: each woman gets exactly one dinar.'],
    pierre: ['“Suppose our father were a stone”', 'A husband, a mother, two half-brothers on the mother’s side and a brother. The fixed shares take everything. The brother protests to Umar: he has the same mother as the others.', 'Malikis and Shafi’is let him share. Hanafis and Hanbalis do not.'],
    akdar: ['The Akdariyya', 'A husband, a mother, a grandfather and a sister. This case disturbs the method of Zayd ibn Thabit. Only here does the sister have a fixed share beside the grandfather.', 'It goes from 6 to 9, then to 27: 9, 6, 8 and 4.'],
    malik: ['The Malikiyya', 'A husband, a mother, a grandfather, a half-brother on the father’s side and two half-brothers on the mother’s side. According to the books, this is the only point where Malik departs from Zayd ibn Thabit.', 'For the Malikis, the grandfather takes the whole remainder.'],
  },
  sp: {
    go: 'Calculate this bequest', t: 'Special cases', help: 'Choose a case only if it applies to you.', on: 'Special case', off: 'Remove this case',
    pick: { unborn: ['A woman is pregnant', 'An heir is about to be born'], lost: ['An heir is missing', 'Nobody knows if they are alive'], chain: ['Heirs died afterwards', 'One or more, before the estate was shared'], bequest: ['A son or daughter died earlier', 'Compulsory bequest in Moroccan law'] },
    kinQ: 'For the deceased, this child will be', kin: { D: 'His own child', G: 'His or her son’s child', F: 'Brother or sister, same parents', P: 'Brother or sister, father’s side', M: 'Brother or sister, mother’s side' },
    lostQ: 'Who is missing?', lostHelp: 'Do not count this person in the family above.', gone: ['missing', 'missing'],
    baby: 'Unborn', nowT: 'What is certain today', heldT: { unborn: 'Kept until the birth', lost: 'Kept until there is news' }, held: 'kept', birthsT: { unborn: 'The shares after each possible birth', lost: 'The shares in both cases' }, births: { now: 'Certain', alive: 'Alive', dead: 'Already dead', none: 'Not born alive', boy: 'Boy', girl: 'Girl', boys: '2 boys', girls: '2 girls', both: 'One of each' },
    after: { unborn: 'After the birth, do the calculation again with the child. Everyone then receives what is still due. If more children are born than expected, the heirs give back the difference.', lost: 'If the person is alive, they receive their share, and the others what is still due to them. If they had already died, or a judge declares them dead, what was kept goes to the other heirs.' }, schoolsT: 'What is certain, in the four schools',
    whoQ: i => `${nth(i)} death: who died?`, addEv: 'Add another death', delEv: 'Remove this death', none: 'This person had received nothing: there is nothing to share.', whoNo: 'First add heirs to the first family.', linkQ: 'What are the survivors to this person?', no: 'Does not inherit', notHere: 'Those who do not inherit from this person', odd: 'Link not calculated', oddNote: 'Please note: a more distant link is not calculated here. Ask a scholar for help.', addQ: 'This person’s other relatives', addHelp: 'Add this person’s own family here, if it is not already mentioned above.',
    twoT: 'The divisions, one by one', turn: i => `${nth(i)} division`, fam: i => `family of the ${nth(i)} deceased`, rel: i => `To the ${nth(i)} deceased`,
    deadQ: 'Who died earlier?', deadS: ['A son', 'A daughter'], late: ['Late son', 'Late daughter'], boys: 'Their boys', girls: 'Their girls', parQ: ['Their mother is alive', 'Their father is alive'], spQ: ['His widow is alive', 'Her widower is alive'], halfQ: 'The living children have another father', add: 'Add a child who died', del: 'Remove this child',
    mum: { W: 'His pregnant wife also inherits: add her to the family.', M: 'The pregnant mother also inherits: add her to the family.' }, only: 'This calculation covers only the estate of the first person who died. From the share of each person who died later, that person’s debts and will are paid first. Their other property is shared separately.',
    tap: 'Tap a person to see the details.', legs: 'Compulsory bequest', by: ['child of the late son', 'child of the late daughter'], law: 'Calculated under the Moroccan Family Code: Maliki school, with the remainder shared by everyone (article 349). Grandchildren who already received as much from the deceased, as a gift or in a will, are not entitled to this bequest. If they received less, it is topped up (article 371).',
    will: 'A will together with this bequest: the app does not calculate that case. The will is not counted here. See an adoul or a notary.', kidsNo: 'Enter the children to see the bequest.',
    cap: {
      unb_start: () => 'A child is about to be born and inherits if born alive. So we calculate the shares for several possible births.',
      unb_none: () => 'If the child is not born alive, there is no inheritance for the child. These are the shares without him or her.',
      unb_boy: p => p.fr ? `If it is a boy, he receives ${p.fr}.` : 'If it is a boy, he receives nothing.',
      unb_girl: p => p.fr ? `If it is a girl, she receives ${p.fr}.` : 'If it is a girl, she receives nothing.',
      unb_boys: p => p.fr ? `If they are two boys, they receive ${p.fr} together.` : 'If they are two boys, they receive nothing.',
      unb_girls: p => p.fr ? `If they are two girls, they receive ${p.fr} together.` : 'If they are two girls, they receive nothing.',
      unb_both: p => p.fr ? `If they are a boy and a girl, they receive ${p.fr} together.` : 'If they are a boy and a girl, they receive nothing.',
      unb_hanafi: p => `Hanafi school: we plan for one child. Everyone receives their smallest share, and ${p.fr} is kept until the birth.`,
      unb_hanbali: p => `Hanbali school: we plan for up to two children. Everyone receives their smallest share, and ${p.fr} is kept until the birth.`,
      unb_shafii: p => `Shafi’i school: no number of children is set. Everyone receives only what can no longer go down, and ${p.fr} is kept until the birth.`,
      unb_maliki: () => 'Maliki school: wait for the birth. Nothing is shared before then.',
      unb_same: p => `Here ${['the birth', 'the birth of one child', 'the birth of one or two children'][p.plan]} changes no share. Everything can be shared now.`,
      lo_start: p => `${p.One} is missing. Nobody knows if this person is still alive. So we do two calculations.`,
      lo_alive: p => p.fr ? `If ${p.fem ? 'she' : 'he'} is alive, ${p.fem ? 'she' : 'he'} receives ${p.fr}.` : `Even alive, ${p.fem ? 'she' : 'he'} receives nothing here. But this can change the share of the others.`,
      lo_dead: p => p.fem ? 'If she had already died, these are the shares without her.' : 'If he had already died, these are the shares without him.',
      lo_end: p => `Everyone receives the smaller of their two shares. ${p.fr} is kept until there is news, or until a judge decides.`,
      lo_same: () => 'Here the missing person changes no share. Everything can be shared now.',
      ch_first: p => !p.fr ? 'This is the first division.' : p.n > 1 ? `This is the first division. Each ${p.nom} receives ${p.fr}.` : `This is the first division. ${p.Who} receives ${p.fr}.`,
      ch_die: p => `Before the estate is shared, ${p.one} also dies. That share, ${p.fr}, goes to this person’s own heirs.`,
      ch_next: p => `Then ${p.one} dies too. That share, ${p.fr} of the whole estate, goes to this person’s own heirs.`,
      ch_none: p => `${p.One} also dies, without having received anything. There is nothing to share.`,
      ch_new: () => 'The rosette now shows that share. It is divided with the same rules.',
      ch_alone: () => 'This person has no heir here. The share goes to distant relatives, or else to the treasury.',
      ch_sum: () => 'We add up: this is what everyone has now.',
      ch_end: () => 'All the divisions are added up.',
      bq_start: p => p.n > 1 ? `${p.n} children died before ${p.dec}. In Morocco, the law provides a bequest for their children.` : `${p.fem ? 'A daughter' : 'A son'} died before ${p.dec}. In Morocco, the law provides a bequest for ${p.fem ? 'her' : 'his'} children.`,
      bq_heirs: () => 'Here the late son’s children already inherit. The law gives them no extra bequest.',
      bq_alive: p => p.n > 1 ? 'First we act as if they were still alive, and work out their share.' : `First we act as if ${p.fem ? 'she' : 'he'} were still alive. ${p.fem ? 'Her' : 'His'} share would be ${p.fr}.`,
      bq_branch: p => p.all ? `${p.fem ? 'This daughter' : 'This son'} would have received ${p.fr} of the estate. All of it goes to ${p.fem ? 'her' : 'his'} children.` : `${p.fem ? 'This daughter' : 'This son'} would have received ${p.fr} of the estate. ${p.fem ? 'Her' : 'His'} children would then have ${p.take} of the estate, and the other heirs the rest.`,
      bq_cap: p => `That would be ${p.fr} in all. This bequest is never more than 1/3: it is reduced to 1/3.`,
      bq_out: p => `The bequest comes out first: ${p.fr}. That leaves ${p.rest} for the heirs.`,
      bq_end: () => 'The heirs share what is left, with the usual rules.',
      p_sure: p => `${['The birth does not change this share.', 'If at most one child is born, this share does not change.', 'If at most two children are born, this share does not change.'][p.plan]} It can be paid now.`,
      p_wait: p => `Nothing before the birth. If at most one child is born, ${p.n > 1 ? 'each share' : 'this share'} will be ${p.max}.`,
      p_low: () => 'This is how the smallest share is worked out.',
      p_range: p => `${['Depending on the birth', 'If at most one child is born', 'If at most two children are born'][p.plan]}, ${p.n > 1 ? 'each share' : 'this share'} will be between ${p.min} and ${p.max}.`,
      p_zero: p => `Nothing before the birth. ${['Depending on the birth', 'If at most one child is born', 'If at most two children are born'][p.plan]}, ${p.n > 1 ? 'each share' : 'this share'} will be between ${p.min} and ${p.max}.`,
      q_sure: () => 'This share is the same in both cases. It can be paid now.',
      q_range: p => `Depending on the news, ${p.n > 1 ? 'each share' : 'this share'} will be ${p.min} or ${p.max}.`,
      q_zero: p => `Nothing for now. Depending on the news, ${p.n > 1 ? 'each share' : 'this share'} will be ${p.min} or ${p.max}.`,
      p_nil: () => 'Nothing in any of these divisions.',
      p_kid: p => `Receives this bequest in place of the ${p.fem ? 'mother' : 'father'}.`,
      p_rest: p => `${p.a} of what is left after the bequest.`,
    },
  },
  src: {
    q7: ['Surah 4, verse 7', 'Men have a share in what parents and close relatives leave. Women have a share in what parents and close relatives leave. Whether it is little or much, it is a binding share.'],
    q8: ['Surah 4, verse 8', 'If relatives, orphans and the poor are present when the estate is shared, give them something from it and speak kindly to them.'],
    q11: ['Surah 4, verse 11', 'Allah commands you concerning your children: for the boy, the equal of the share of two girls. If there are only girls, more than two, two thirds is theirs. If there is only one, half is hers. To each of his parents a sixth, if he leaves a child. If he has no child and his parents inherit from him, a third is for his mother. If he has brothers and sisters, a sixth is for his mother. All this after any bequest or debt. Of your parents and your children, you do not know which of them is of more benefit to you. This is an obligation set by Allah. Allah is All-Knowing and Wise.'],
    q12: ['Surah 4, verse 12', 'Yours is half of what your wives leave if they have no child. If they have a child, a quarter is yours, after any bequest or debt. Theirs is a quarter of what you leave if you have no child. If you have a child, an eighth is theirs, after any bequest or debt. If a man or a woman dies with neither parents nor children, and has a brother or a sister, a sixth goes to each of the two. If they are more than that, they share a third, after any bequest or debt, without harm to anyone. This is a command from Allah. Allah is All-Knowing and Forbearing.'],
    q13: ['Surah 4, verse 13', 'These are the limits set by Allah. Whoever obeys Allah and His Messenger, He will bring into gardens where rivers flow, to stay there forever. That is the great success.'],
    q14: ['Surah 4, verse 14', 'Whoever disobeys Allah and His Messenger and goes beyond His limits, He will bring into a fire, to stay there forever. For him there is a humiliating punishment.'],
    q176: ['Surah 4, verse 176', 'They ask you for a ruling. Say: Allah gives you a ruling about the one who dies with neither parents nor children. If a man dies childless and has a sister, half of what he leaves is hers. And he inherits from her if she has no child. If there are two sisters, two thirds is theirs. If there are brothers and sisters, a man has the equal of the share of two women. Allah makes this clear to you, so that you do not go astray. Allah knows all things.'],
    q180: ['Surah 2, verse 180', 'When death comes near one of you and he leaves wealth, a bequest is prescribed for you to parents and relatives, in a fair way. It is a duty for the God-fearing.', 'Ibn Abbas explains that the fixed shares replaced this bequest for the father and the mother (Bukhari 6739). For relatives who do not inherit, the four schools recommend it. Other scholars, such as Ibn Hazm and at-Tabari, say it is an obligation.'],
    q875: ['Surah 8, verse 75', 'Those who believed later, emigrated and strove with you are part of you. Blood relatives have more rights towards each other, in the Book of Allah. Allah knows everything.'],
    q335: ['Surah 33, verse 5', 'Call them by the names of their fathers: that is fairer in the sight of Allah. If you do not know their fathers, they are your brothers in religion and close to you. You are not to blame for a mistake, only for what your hearts intended. Allah is Forgiving and Merciful.'],
    h_rest: ['The remainder to the closest man', 'Give the fixed shares to those who are entitled to them. What remains goes to the closest man.', 'Bukhari 6735, also reported by Muslim'],
    h_masud: ['Daughter, granddaughter and sister', 'I judge as the Prophet ﷺ judged: half for the daughter, a sixth for the granddaughter to complete two thirds, and the remainder for the sister.', 'Bukhari 6736, words of Ibn Mas’ud'],
    h_muadh: ['Daughter and sister: half each', 'In the lifetime of the Messenger of Allah ﷺ, Mu’adh ibn Jabal gave judgment among us: half for the daughter and half for the sister.', 'Bukhari 6741'],
    h_saad: ['The two daughters of Sa’d', 'Give the two daughters of Sa’d two thirds, give their mother an eighth, and what remains is yours.', 'Tirmidhi 2092, Abu Dawud 2892, Ibn Majah 2720'],
    h_third: ['A third, and that is already a lot', 'A third, and a third is a lot. It is better to leave your heirs well off than poor and begging from people.', 'Bukhari 2742, Muslim 1628'],
    h_will: ['No bequest to an heir', 'Allah has given everyone their right: no bequest to an heir.', 'Abu Dawud 2870, Tirmidhi 2120, Ibn Majah 2713'],
    h_gm: ['The grandmother', 'I was there when the Messenger of Allah ﷺ gave her a sixth. Umar later told the grandmothers: if there are two of you, it is to be shared between you.', 'Muwatta of Malik, Abu Dawud 2894, Tirmidhi 2101, Ibn Majah 2724. The chain is debated; the rule is accepted by all four schools.'],
    h_ali: ['Debts first, and the closest brother', 'You read “after a bequest or a debt”, and the Messenger of Allah ﷺ had the debt paid before the bequest. A man inherits from his brother with the same father and mother, ahead of the half-brother on the father’s side.', 'Tirmidhi 2094, Ibn Majah 2739, reported by Ali. The chain is debated; scholars follow the rule.'],
    h_faith: ['Muslim and non-Muslim', 'A Muslim does not inherit from a non-Muslim, and a non-Muslim does not inherit from a Muslim.', 'Bukhari 6764, Muslim 1614'],
    h_killer: ['The killer does not inherit', 'The killer gets nothing from the inheritance.', 'Reported by al-Bayhaqi, strengthened by other reports'],
    h_born: ['The newborn', 'When the newborn cries at birth, he inherits.', 'Abu Dawud 2920'],
    h_uncle: ['The uncle on the mother’s side', 'The maternal uncle inherits from the one who has no heir.', 'Tirmidhi 2103'],
    h_zayd: ['A son’s children', 'Zayd ibn Thabit: the children of sons have the rank of children if there is no closer child. Their boys are like sons, their girls like daughters. A son’s child does not inherit beside the son.', 'Bukhari, chapter heading before hadith 6735'],
    b_furud: ['Who gets which fraction', 'The six shares, and the list of those entitled to them. The Rahbiyya and the Durra are poems that students learn by heart.'],
    b_gfplace: ['The grandfather in the father’s place', 'When the father is no longer alive, the grandfather takes his place, with three differences. In Umar’s two cases, the mother keeps her full third. Beside brothers and sisters he shares with them, except for Abu Hanifa. And he does not block the father’s mother. With no grandfather, his own father follows the same rule.'],
    b_order: ['The order to follow', 'Funeral, debts, bequest up to a third, then the shares of the heirs. An item given as a pledge first pays its own debt, even before the funeral. For the Hanbalis, the funeral comes first.'],
    b_hajb: ['Who blocks whom', 'The full list of blocked relatives, and of those who block them.'],
    b_six: ['Relatives who are never shut out', 'Husband, wife, father, mother, son and daughter are never fully blocked, by consensus.'],
    b_omar: ['Umar’s two cases', 'With a husband or wife, a father and a mother, the mother gets a third of the remainder. With a grandfather in place of the father, she keeps the full third.'],
    b_sib: ['The mother and blocked siblings', 'Two brothers or sisters bring the mother from 1/3 to 1/6, even if the father blocks them. Ibn Taymiyya held another view.'],
    b_awl: ['The reduction (awl)', 'The bases 6, 12 and 24 can rise: 6 up to 10, 12 up to 17, 24 up to 27. Umar was the first to apply it, on the advice of al-Abbas. Ibn Abbas held another view.'],
    b_radd: ['The return (radd)', 'Hanafis and Hanbalis give the remainder back to the heirs, except spouses: this is the view of Ali. Malik and ash-Shafi’i give it to the treasury. Their later students give it back to the heirs when the treasury is not properly run.'],
    b_code: ['Moroccan Family Code, article 349', 'If there are only heirs with fixed shares, the remainder goes back to them in proportion. The text does not exclude the husband or wife. The caliph Uthman already gave them the remainder.'],
    b_wajiba: ['The compulsory bequest in Morocco', 'The children of a son or daughter who died before the parents receive the share their father or mother would have left them, up to a third.'],
    b_reform: ['The reform of the Moroccan Family Code', 'At the end of December 2026 the bill had not yet been submitted to Parliament. The 2004 Family Code applies.'],
    b_convert: ['A Muslim and non-Muslim parents', 'Most scholars follow the hadith: no inheritance between religions. Mu’adh, Mu’awiya and the European Council for Fatwa let the Muslim inherit from non-Muslim relatives.'],
    b_gf: ['Grandfather with brothers and sisters', 'He takes the best option: sharing like a brother, 1/3, or 1/6 of everything. This is the method of Zayd ibn Thabit, followed by the Malikis, the Shafi’is and the Hanbalis. Abu Hanifa treats him like a father.'],
    b_akd: ['The Akdariyya', 'Husband, mother, grandfather and one sister: from 6 to 9, then to 27.'],
    b_mush: ['Sharing the third (mushtaraka)', 'Malikis and Shafi’is let the brothers share with the half-brothers on the mother’s side. Hanafis and Hanbalis give them nothing.'],
    b_malik: ['The Malikiyya', 'For the Malikis, the grandfather takes the whole remainder in this case.'],
    b_gm: ['The grandmother beside the father', 'Malik, ash-Shafi’i and Abu Hanifa give her nothing. Ahmad gives her 1/6.'],
    b_imped: ['What takes away the right to inherit', 'Three causes in the four schools: intentional killing, difference of religion and, in the past, slavery. After an accidental killing, Malik lets the person inherit the property but not the blood money. The three other schools refuse.'],
    b_far: ['Distant relatives', 'Children of daughters and sisters, daughters of brothers, aunts, uncles and aunts on the mother’s side. Hanafis and Hanbalis let them inherit when no heir is left except the husband or wife. Malik and ash-Shafi’i give them nothing. Later scholars of their schools let them inherit when the public treasury is not well run.'],
    b_haml: ['The unborn child', 'The child inherits if born alive. If the estate is shared earlier, everyone gets only what is certain and the rest is kept. Hanafis plan for one child, Hanbalis for two. Shafi’is set no number. Malikis wait for the birth.'],
    b_lost: ['The missing person', 'We calculate with the missing person, then without. Everyone gets the smaller of the two shares, and the rest is kept until there is news, or until a judge declares the person dead. All four schools calculate this way.'],
    b_chain: ['Heirs die before the estate is shared', 'An heir owns the share from the moment of death. If that heir dies before the estate is shared, it goes to his or her own heirs, and so on. The books call this calculation munasakha.'],
    b_same: ['Relatives who died together', 'If no one knows who died first, Malik, ash-Shafi’i and Abu Hanifa do not let them inherit from each other. Ahmad does, from their original property.'],
    b_dinar: ['The Dinariyya', 'The story of the sister who gets one dinar out of 600.'],
    b_div: ['Divorce', 'During the waiting period of a revocable divorce, husband and wife still inherit from each other. After a final divorce, pronounced in good health, they do not.'],
    b_ill: ['Divorce during the last illness', 'After a final divorce, Abu Hanifa lets the wife inherit if the husband dies during the waiting period. Ahmad, even later, as long as she has not remarried. Malik, in every case. For ash-Shafi’i, the accepted view is that she does not inherit.'],
    b_debts: ['The debts of the deceased', 'They are paid before the estate is shared. Any dowry still owed to the wife is one of them. For zakat or a pilgrimage that was still due, the schools differ. Shafi’is and Hanbalis pay them from the whole estate. Hanafis and Malikis, only if the deceased asked for it, up to a third. Exception for the Malikis: zakat that the deceased acknowledged before witnesses, while in good health, is paid from the whole estate.'],
    b_couple: ['What the couple owned', 'In Belgium, without a marriage contract, half of the common property goes to the surviving husband or wife. The other half and the deceased’s own property make up the estate.'],
    b_wedlock: ['The child born outside marriage', 'The child inherits from the mother, and she from the child. The child does not inherit from the biological father, nor he from the child.'],
    b_adopt: ['The adopted child', 'Adoption does not create kinship: the child does not inherit from the adoptive parents. They are advised to leave the child a bequest.'],
    b_women: ['When a woman gets as much or more', 'Examples: mother and father with a son, brother and sister on the mother’s side, husband and daughters.'],
  },
  bookNames: { url: 'Open the page' },
  ijma: {
    277: 'The estate goes to all the children: for the boy, the share of two girls. If there are also heirs with fixed shares, they are served first, and the rest goes to the children.',
    278: 'For two daughters, two thirds.',
    279: 'With no direct child, the son’s children take the place of the children: the boys that of the boys, the girls that of the girls.',
    280: 'Daughters’ children do not inherit and do not block anyone. The only disagreement is about distant relatives.',
    281: 'The son’s daughters do not inherit if the daughters have already taken the two thirds, unless there is a boy with them.',
    283: 'If he leaves a daughter and a son’s son: half for the daughter, the rest for the son’s son.',
    286: 'When both parents inherit from him: two thirds for the father, one third for the mother.',
    288: 'If he leaves a brother and a sister, they share the estate: for the brother, the share of two sisters.',
    289: 'The husband inherits half if his wife left no child and no son’s child.',
    290: 'He has a quarter if she left a child or a grandchild, and nothing is taken from it.',
    291: 'The wife inherits a quarter if her husband left no child and no son’s child.',
    292: 'She inherits an eighth if he left a child or a son’s child.',
    293: 'Four wives follow the same rule as one.',
    296: 'Brothers and sisters on the mother’s side do not inherit beside a child of the deceased, boy or girl.',
    297: 'Nor do they inherit beside the father or the father’s father. Otherwise, one alone gets a sixth, and a brother and a sister share a third equally.',
    298: 'Brothers and sisters with the same parents or the same father do not inherit beside the son, the son’s son or the father.',
    299: 'More than two daughters follow the same rule as two daughters.',
    300: 'The brother with the same parents takes everything if no one beside him has a known share.',
    301: 'With no brothers and sisters of the same parents, those of the same father take their place.',
    302: 'Sisters of the same father do not inherit if the sisters of the same parents have taken the two thirds, unless there is a brother with them.',
    304: 'For the grandmother a sixth, if the deceased no longer has a mother.',
    307: 'Two grandmothers of the same degree, who both inherit, share the sixth.',
    309: 'The mother blocks the grandmothers.',
    311: 'Only the father blocks the father’s father.',
    312: 'The grandfather follows the rule of the father.',
    313: 'Brothers and sisters on the mother’s side do not inherit beside a child or a father.',
    314: 'The grandfather blocks them as the father blocks them.',
    315: 'If he leaves a son and a father: a sixth for the father, the rest for the son. Beside a son, the grandfather follows the same rule.',
    318: 'If nobody has a known share, the property goes to those who take the remainder (asaba).',
    320: 'Whoever killed on purpose inherits nothing: neither the victim’s property nor the blood money.',
    321: 'Whoever killed by accident does not inherit the blood money.',
    402: 'After a revocable divorce, in health or in illness, if one of them dies during the waiting period, the other inherits.',
    403: 'After a triple divorce pronounced in good health, neither inherits from the other.',
  },
  faq: {
    fatwa: ['Is this a fatwa?', 'No. The app applies the rules of the four Sunni schools and shows its sources. Before giving out an inheritance, have the shares checked by a scholar.'],
    law: ['What about the law of my country?', 'Civil law may give different shares. In Belgium, for example, the children are together entitled to at least half of the estate (notaire.be, June 2026). In the European Union, except Denmark and Ireland, the law of the country of residence applies in principle. A person can choose the law of their nationality in a will. See a notary while you are alive.'],
    reform: ['Does the reform of the Moroccan Family Code change the shares?', 'Not yet. At the end of December 2026 the bill had not yet been submitted to Parliament: the 2004 Family Code still applies. Check before you share an estate.'],
    debts: ['Which debts are paid before the estate is shared?', 'Loans, bills, and any dowry still owed to the wife. For zakat or a pilgrimage that was still due, the schools differ. Shafi’is and Hanbalis pay them from the whole estate. Hanafis and Malikis, in general, only if the deceased asked for it, up to a third.'],
    couple: ['How do I count something two people bought together?', 'Count only what belonged to the deceased. For a house two people bought in equal parts, count half. In Belgium, without a marriage contract, half of the common property already belongs to the surviving husband or wife (notaire.be).'],
    orphans: ['A child died before his or her parent. Do that child’s children inherit?', 'A son’s children usually inherit if the deceased left no living son. Otherwise they do not, and nor do a daughter’s children. A bequest of up to 1/3 can then be left to them. In Morocco, the law provides a compulsory bequest: the app calculates it under “Special cases”.'],
    unborn: ['A woman in the family is pregnant?', 'The child inherits if born alive. The simplest is to wait for the birth. Otherwise, everyone gets only what is certain and the rest is kept. The app calculates this under “Special cases”.'],
    chain: ['An heir died before the estate was shared?', 'The share is not lost: it goes to that person’s own heirs. The app calculates this under “Special cases”, even when several heirs died one after another.'],
    lost: ['A relative is missing?', 'We calculate with the missing person, then without, and everyone gets the smaller of the two shares. The rest is kept until there is news. The app calculates this under “Special cases”.'],
    same: ['Two relatives died in the same accident?', 'If it is known who died first, the other inherits from that person, and the share then goes to his or her own heirs. If not, three schools do not let them inherit from each other. Ahmad holds another view.'],
    killer: ['Did an heir cause the death?', 'Whoever killed on purpose inherits nothing. If it was an accident, three schools do not let that person inherit. Malik lets him or her inherit the property, but not the blood money. Ask a scholar.'],
    convert: ['I am Muslim, my parents are not. Can I inherit from them?', 'Most scholars say no, because of the hadith. Some Companions and the European Council for Fatwa say yes. Ask a scholar.'],
    divorce: ['What about divorce?', 'During the waiting period of a revocable divorce, each still inherits from the other. After a final divorce, they do not. If it was pronounced during the last illness, scholars disagree.'],
    adopt: ['Does an adopted child inherit?', 'No, adoption does not create a right to inherit in Islam. The same goes for a child taken in under kafala. A bequest of up to 1/3 can be left to the child.'],
    wedlock: ['Does a child born outside marriage inherit?', 'The child inherits from the mother, and she from the child. The child does not inherit from the biological father, but a bequest of up to 1/3 can be left to the child.'],
    more: ['Can a will give more to one heir?', 'A bequest to an heir is not valid, unless the other heirs accept it.'],
  },
  limits: ['More than six deaths in a row.', 'Two special cases at once, for example an unborn child and a missing person.', 'Distant relatives: children of daughters and sisters, daughters of brothers, aunts, uncles and aunts on the mother’s side.', 'Grandchildren and great-grandchildren together, or grandmothers and great-grandmothers together.', 'The compulsory bequest of countries other than Morocco.', 'A person related in two ways, for example a husband who is also a cousin.'],
  };
})();

/* العربية */
I18N.ar = (() => {
  const he = i => ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس'][i], she = i => ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة'][i];
  return {
  code: 'ar', dir: 'rtl', locale: 'ar-MA-u-nu-latn', label: 'العربية', short: 'ع', and: ' و',
  title: 'نصيب، الميراث في الإسلام',
  ui: {
    brand: 'نصيب', tagline: 'الميراث في الإسلام بشرح مبسط',
    nav: { calcul: 'الحساب', lecons: 'الشرح', cas: 'مسائل مشهورة', sources: 'المصادر' },
    lang: 'اللغة', skip: 'الانتقال إلى المحتوى',
    h1: 'من يرث، وكم يأخذ؟', sub: 'اختر أفراد العائلة، وشاهد التركة تُقسم أمامك خطوة بخطوة.',
    without: 'ولو لم يوجد هذا القريب؟', less: 'ولو نقص العدد واحدًا؟', comment: 'تعليق', share: 'مشاركة التطبيق', changed: 'ما الذي تغيّر', unchanged: 'لا يتغير شيء للآخرين.',
    spoken: { '1/2': 'النصف', '1/3': 'الثلث', '2/3': 'الثلثان', '1/4': 'الربع', '3/4': 'ثلاثة أرباع', '1/6': 'السدس', '5/6': 'خمسة أسداس', '1/8': 'الثمن', _: '{a} من {b}' },
    fiche: {
      title: 'ورقة القسمة النهائية', sub: 'الحساب الكامل مع مصدر كل نصيب.', open: 'الورقة النهائية مع المصادر', print: 'طباعة أو حفظ', onSite: 'الطباعة من الموقع', link: 'مشاركة هذا الحساب', linkOk: 'تم نسخ الرابط', back: 'العودة إلى الحساب',
      privacy: 'تبقى الأسماء والمبالغ على جهازك. والرابط المشترك يحمل العائلة والمذهب فقط.',
      deadM: 'اسم المتوفى', deadF: 'اسم المتوفاة', date: 'تاريخ الوفاة', name: 'الاسم', estateOf: 'تركة', received: 'حساب وصلك',
      before: 'قبل القسمة', cut: 'رُدت إلى الثلث', result: 'النتيجة النهائية', heir: 'الوارث', share: 'النصيب', amount: 'المبلغ', parts: '{a} من {b}',
      base: { simple: 'أصل المسألة {t}.', heads: 'أصل المسألة {t} بعدد الرؤوس.', mult: 'أصل المسألة {a}، وتصح من {t} بعد ضربها في {k}.', awl: 'أصل المسألة {a}، وتعول إلى {b}.', awlMult: 'أصل المسألة {a}، وتعول إلى {b}، وتصح من {t} بعد ضربها في {k}.', radd: 'أصل المسألة {a}، وتصح من {t} بعد الرد.' },
      steps: 'الحساب خطوة بخطوة', src: 'مصادر هذا الحساب', review: 'المراجعة', by: 'راجعها', on: 'التاريخ', sign: 'التوقيع',
      round: 'المبالغ مقربة. مجموع الفرق: {x}.', made: 'حُسبت بتطبيق نصيب في {d}', shareText: 'قسمة هذه التركة وفق الشريعة خطوة بخطوة', install: 'تثبيت التطبيق',
    },
    example: 'مثال', mine: 'عائلتي', make: 'اختيار عائلتي', show: 'عرض القسمة', reset: 'مسح الكل', undo: 'تراجع',
    segFam: 'العائلة', segMoney: 'المبلغ', segRes: 'النتيجة',
    who: 'الشخص المتوفى', man: 'رجل', woman: 'امرأة',
    school: 'المذهب', schoolHelp: 'اختر المذهب الذي تتبعه عائلتك أو بلدك. وفي العائلة البسيطة تعطي المذاهب الأربعة النتيجة نفسها.',
    schools: { maliki: 'المالكي', hanafi: 'الحنفي', shafii: 'الشافعي', hanbali: 'الحنبلي' },
    alive: 'من بقي على قيد الحياة؟', aliveHelp: 'أضف فقط الأقارب الأحياء وقت الوفاة.',
    groups: { spouse: 'الزواج', kids: 'الأولاد', parents: 'الوالدان', grandkids: 'أولاد الابن', grandparents: 'الأجداد', siblings: 'الإخوة والأخوات', far: 'أقارب أبعد' },
    add: 'إضافة', remove: 'إزالة', yes: 'نعم', no: 'لا',
    tagBlocked: 'محجوب', tagNothing: 'لم يبق شيء', tagGets: 'يرث',
    surplusT: 'إذا بقي شيء ولا أحد يأخذه', surplus: {
      radd: 'يُرد على الورثة إلا الزوجين (الحنفية والحنابلة ومتأخرو المالكية والشافعية)',
      raddAll: 'يُرد على الجميع مع الزوج أو الزوجة (مدونة الأسرة المغربية، المادة 349)',
      treasury: 'يذهب إلى بيت المال (القول القديم عند المالكية والشافعية)' },
    more: 'إعداد متقدم',
    money: 'ماذا ترك المتوفى؟', moneyHelp: 'اختياري. مع المبلغ يعرض التطبيق نصيب كل شخص نقدًا.',
    amount: 'قيمة التركة', currency: 'العملة', funeral: 'الجنازة', debts: 'الديون', will: 'الوصية',
    net: 'ما يُقسم بين الورثة', willCap: 'الوصية أكثر من ثلث الباقي بعد الديون، فتُرد إلى {x} إلا إذا أجاز الورثة أكثر.',
    debtsOver: 'التجهيز والديون تستغرق التركة كلها: لا شيء للقسمة.',
    moneyOwn: 'احسب فقط ما كان ملكًا لصاحب التركة. وما اشتراه اثنان يُحسب منه نصيبه فقط.', moneyMahr: 'احسب في الديون أيضًا ما بقي من صداق الزوجة.',
    ruleTag: { raddAll: 'مدونة الأسرة', treasury: 'القول القديم' }, rounded: 'النسب المئوية مقربة، والنصيب الدقيق هو الكسر.',
    hints: {
      grandkids: ['وماذا عن أولاد ابن الابن؟', 'إذا لم يبق أحد من أولاد الابن فضع هنا أولاد ابن الابن، فالحكم واحد.'],
      grandparents: ['وماذا عن أبي الجد وأم الجدة؟', 'إذا كان الجد ميتًا فضع أباه في مكانه. وإذا لم توجد جدة حية فضع أم إحداهما في مكان بنتها.'],
      far: ['وماذا عن ابن ابن الأخ أو ابن ابن العم؟', 'إذا لم يوجد في هذه القائمة ابن أخ حي فضع أبناءهم في مكانهم. وكذلك أبناء العم. وبعدهم عم الأب، فضعه في مكان ابن العم.'],
    },
    each: 'لكل واحد', eachF: 'لكل واحدة', together: 'معًا', total: 'المجموع', ofEstate: 'من التركة',
    resT: 'القسمة', resNone: 'أضف قريبًا واحدًا على الأقل لعرض القسمة.', getsT: 'يرثون', blockedT: 'لا يرثون هنا', residueT: 'جزء بلا وارث قريب',
    why: 'لماذا؟', proof: 'الدليل', close: 'إغلاق', open: 'قراءة صفحة الكتاب', openVerse: 'قراءة الآية في مصحف على الإنترنت',
    compareT: 'المذاهب الأربعة جنبًا إلى جنب', compareSame: 'المذاهب الأربعة تعطي القسمة نفسها لهذه العائلة.', compareDiff: 'المذاهب مختلفة في هذه العائلة. الفروق على خلفية ذهبية.',
    copy: 'نسخ الملخص', copied: 'تم نسخ الملخص', copyFail: 'لم ينجح النسخ. حدد النص أدناه.',
    check: 'اعرض هذه القسمة على عالم أو موثق قبل توزيع أي شيء.',
    noteGrand: 'هنا أحفاد محجوبون. يمكن أن يُوصى لهم في حدود الثلث. وفي المغرب ينص القانون على وصية واجبة إذا كان أبوهم أو أمهم قد توفي من قبل (مدونة الأسرة، المواد 369 إلى 372).',
    prev: 'الخطوة السابقة', next: 'الخطوة التالية', play: 'تشغيل', pause: 'إيقاف مؤقت', replay: 'إعادة', step: 'الخطوة {i} من {n}',
    voiceOn: 'تشغيل الصوت', voiceOff: 'إيقاف الصوت', voiceNo: 'الصوت غير متاح هنا.', slow: 'سرعة بطيئة', normal: 'سرعة عادية',
    pieces: '{n} من 24', left: 'الباقي', allOf: 'جزءًا', done: 'تمت القسمة', over: 'زيادة!',
    lessonsT: 'الشرح في عشرة دروس', lessonsSub: 'كل درس رسوم متحركة قصيرة. تقدم بالسرعة التي تناسبك.', lesson: 'الدرس', seen: 'تمت مشاهدته', nextLesson: 'الدرس التالي', tryIt: 'التجربة مع عائلتي',
    casesT: 'مسائل مشهورة', casesSub: 'عائلات حقيقية وأمثلة علمية، قضى فيها النبي ﷺ والصحابة والعلماء.', watch: 'عرض القسمة', caseTag: 'مسألة مشهورة',
    srcT: 'من أين هذه الأحكام؟', srcSub: 'كل نصيب معروض يحيل إلى آية أو حديث أو صفحة كتاب يمكنك فتحها.',
    consT: 'إجماع العلماء', consSub: 'مسائل أجمع عليها العلماء، جمعها ابن المنذر في كتابه الإجماع قبل أكثر من ألف سنة.', cons: 'إجماع العلماء', consNo: 'رقم {n}', consBook: 'ابن المنذر، الإجماع', lawT: 'قوانين وآراء معاصرة', srcCount: '{a} آيات و{b} حديثًا و{c} مسألة إجماع و{d} كتابًا، مع رابط لكل صفحة.',
    versesT: 'القرآن الكريم', hadithT: 'الأحاديث', booksT: 'كتب المذاهب الأربعة', faqT: 'أسئلة شائعة', limitsT: 'ما لا يحسبه التطبيق',
    meaning: '', meaningH: '',
    offline: 'التطبيق محفوظ على هذا الجهاز، ويعمل دون إنترنت أيضًا.', testedT: 'كيف تم التحقق من الحساب', tested: 'اختُبر الحساب على 105 أمثلة مذكورة بأرقامها في الكتب، ومثالين من العمل المغربي، و28 مسألة إجماع. وأعطى برنامج ثانٍ كُتب على حدة النتيجة نفسها في أكثر من 130000 عائلة و115000 حالة خاصة على المذاهب الأربعة. وروجعت أيضًا أكثر من 400000 جملة من جمل الشرح، كل جملة مع العائلة التي تظهر لها.',
    foot: 'نصيب يساعد على الفهم والتحضير. وليس فتوى ولا عقدًا موثقًا.',
    gfOpt: { GF_share: 'المقاسمة كأخ', GF_third: 'ثلث المال', GF_third_rest: 'ثلث الباقي', GF_sixth_min: 'سدس المال' },
    sum: { title: 'قسمة التركة وفق الشريعة الإسلامية', man: 'المتوفى: رجل', woman: 'المتوفاة: امرأة', school: 'المذهب', gets: 'الورثة', no: 'لا يرثون', made: 'حُسبت بتطبيق نصيب. تُعرض على عالم أو موثق.' },
  },
  dec: { m: ['المتوفى', 'المتوفى'], f: ['المتوفاة', 'المتوفاة'] },
  desc: ['ولدًا', 'أولادًا', 'ولد ابن', 'أولاد ابن'], sons: ['ابنًا', 'أبناءً', 'ابن ابن', 'أبناء ابن'],
  one: s => s.replace(/(^| )ال/g, '$1'),
  heirs: {
    H: ['الزوج', '', 'الزوج', '', 'للزوج', ''],
    W: ['الزوجة', '', 'الزوجة', 'الزوجات ({n})', 'للزوجة', 'للزوجات ({n})'],
    S: ['الابن', '', 'الابن', 'الأبناء ({n})', 'للابن', 'للأبناء ({n})'],
    D: ['البنت', '', 'البنت', 'البنات ({n})', 'للبنت', 'للبنات ({n})'],
    SS: ['ابن الابن', '', 'ابن الابن', 'أبناء الابن ({n})', 'لابن الابن', 'لأبناء الابن ({n})'],
    SD: ['بنت الابن', '', 'بنت الابن', 'بنات الابن ({n})', 'لبنت الابن', 'لبنات الابن ({n})'],
    F: ['الأب', '', 'الأب', '', 'للأب', ''],
    M: ['الأم', '', 'الأم', '', 'للأم', ''],
    GF: ['الجد', 'أبو الأب', 'الجد', '', 'للجد', ''],
    GMp: ['الجدة', 'أم الأب', 'الجدة أم الأب', '', 'للجدة أم الأب', ''],
    GMm: ['الجدة', 'أم الأم', 'الجدة أم الأم', '', 'للجدة أم الأم', ''],
    FB: ['الأخ', 'شقيق', 'الأخ الشقيق', 'الإخوة الأشقاء ({n})', 'للأخ الشقيق', 'للإخوة الأشقاء ({n})'],
    FS: ['الأخت', 'شقيقة', 'الأخت الشقيقة', 'الأخوات الشقيقات ({n})', 'للأخت الشقيقة', 'للأخوات الشقيقات ({n})'],
    PB: ['الأخ', 'لأب', 'الأخ لأب', 'الإخوة لأب ({n})', 'للأخ لأب', 'للإخوة لأب ({n})'],
    PS: ['الأخت', 'لأب', 'الأخت لأب', 'الأخوات لأب ({n})', 'للأخت لأب', 'للأخوات لأب ({n})'],
    MB: ['الأخ', 'لأم', 'الأخ لأم', 'الإخوة لأم ({n})', 'للأخ لأم', 'للإخوة لأم ({n})'],
    MS: ['الأخت', 'لأم', 'الأخت لأم', 'الأخوات لأم ({n})', 'للأخت لأم', 'للأخوات لأم ({n})'],
    FBS: ['ابن الأخ', 'الشقيق', 'ابن الأخ الشقيق', 'أبناء الأخ الشقيق ({n})', 'لابن الأخ الشقيق', 'لأبناء الأخ الشقيق ({n})'],
    PBS: ['ابن الأخ', 'لأب', 'ابن الأخ لأب', 'أبناء الأخ لأب ({n})', 'لابن الأخ لأب', 'لأبناء الأخ لأب ({n})'],
    FU: ['العم', 'شقيق الأب', 'العم الشقيق', 'الأعمام الأشقاء ({n})', 'للعم الشقيق', 'للأعمام الأشقاء ({n})'],
    PU: ['العم', 'أخو الأب لأب', 'العم لأب', 'الأعمام لأب ({n})', 'للعم لأب', 'للأعمام لأب ({n})'],
    FUS: ['ابن العم', 'الشقيق', 'ابن العم الشقيق', 'أبناء العم الشقيق ({n})', 'لابن العم الشقيق', 'لأبناء العم الشقيق ({n})'],
    PUS: ['ابن العم', 'لأب', 'ابن العم لأب', 'أبناء العم لأب ({n})', 'لابن العم لأب', 'لأبناء العم لأب ({n})'],
  },
  icons: { '#fun': 'الجنازة', '#debt': 'الديون', '#will': 'الوصية', '#lost': 'مفقود', '#heirs': 'الورثة', '#adopt': 'الابن بالتبني', '#step': 'الربائب', '#inlaw': 'أهل الزوج أو الزوجة', '#ex': 'الزوج السابق', '#harm': 'القاتل', '#faith': 'دين آخر', '#treasury': 'بيت المال' },
  notes: { kids: 'مع الأولاد', nokids: 'بدون أولاد', alone: 'وحدها', two: 'اثنتان فأكثر', many: 'أكثر من واحد', norel: 'بدون أولاد', ofson: 'من الابن المتوفى', lost: 'مفقود' },
  cap: {
    intro: p => `${p.fem ? 'تركت' : 'ترك'} ${p.dec} أقارب أحياء عددهم ${p.n}. الوردة الذهبية هي التركة كلها: 24 جزءًا نقسمها.`,
    before: () => 'قبل القسمة تُدفع مؤن الجنازة، ثم الديون، ثم الوصية في حدود الثلث. وما بقي هو الذي يُقسم.',
    beforeAmt: p => `من ${p.gross} تُخصم أولًا الجنازة والديون والوصية، ويبقى ${p.net} للقسمة.`,
    block_closer: p => `${p.by} أقرب إلى ${p.dec}، فلا ميراث ${p.to}.`,
    block_fuller: p => `عند تساوي الدرجة يُقدَّم من كان لأب وأم على من كان لأب، فلا ميراث ${p.to}.`,
    block_mother: p => `الأم موجودة، فلا ميراث ${p.to}.`,
    block_link: () => 'الأب موجود، فلا ترث أمه معه. وعند الحنابلة ترث معه.',
    block_stronger: p => `${p.by} أقوى قرابة ${p.byPl ? 'لأنهم' : 'لأنه'} من الأب والأم معًا، فلا ميراث ${p.to}.`,
    block_sisterresid: p => `مع ${p.gd ? 'بنت الابن' : 'البنت'} تأخذ ${p.by} الباقي كما يأخذه الأخ، فلا ميراث ${p.to}.`,
    block_kalala: p => `لا يرث الإخوة لأم إلا إذا لم يوجد ولد ولا ولد ابن ولا أب ولا جد. والموجود هنا: ${p.by}.`,
    block_two_D: p => `${p.by} أخذن الثلثين المخصصين للبنات. وبدون ابن ابن معهن لا شيء ${p.to}.`,
    block_two_FS: p => `${p.by} أخذن الثلثين المخصصين للأخوات. وبدون أخ لأب معهن لا شيء ${p.to}.`,
    block_muadda: p => `دخول ${p.who} في الحساب كان لمزاحمة الجد فقط، والتقديم ${p.byTo}.`,
    H_half: p => `للزوج ${p.fr}، لأن المتوفاة ليس لها ولد ولا ولد ابن.`,
    H_quarter: p => `للزوج ${p.fr}، لأن للمتوفاة ${p.kids}.`,
    W_quarter: p => `${p.to} ${p.fr}${p.pl ? ' بالتساوي' : ''}، لأن المتوفى ليس له ولد ولا ولد ابن.`,
    W_eighth: p => `${p.to} ${p.fr}${p.pl ? ' بالتساوي' : ''}، لأن للمتوفى ${p.kids}.`,
    M_third: p => `للأم ${p.fr}، لأنه لا يوجد ولد ولا ولد ابن، والإخوة أقل من اثنين.`,
    M_sixth_desc: p => `للأم ${p.fr}، لأن ${p.fem ? 'للمتوفاة' : 'للمتوفى'} ${p.kids}.`,
    M_sixth_sib: p => `للأم ${p.fr} بدل 1/3، لوجود اثنين فأكثر من الإخوة أو الأخوات، ولو كانوا محجوبين.`,
    M_third_rest: p => `قضاء عمر: للأم ثلث الباقي بعد نصيب ${p.spouse}، أي ${p.fr}. ويبقى للأب ضعف نصيبها.`,
    GM_sixth: p => `${p.to} ${p.fr}، لأن ${p.dad ? 'الأم والأب غير موجودين' : 'الأم غير موجودة'}.`,
    GM_sixth_F: p => `${p.to} ${p.fr}، لأن الأم غير موجودة. والأب موجود، لكنه عند الحنابلة لا يحجب أم نفسه.`,
    GM_shared: p => `${p.dad ? 'الأم والأب غير موجودين' : 'الأم غير موجودة'}: للجدتين 1/6 بينهما بالتساوي.`,
    F_sixth: p => `للأب ${p.fr}، لأن ${p.fem ? 'للمتوفاة' : 'للمتوفى'} ${p.boy}.`,
    F_sixth_rest: p => `للأب ${p.fr} أولًا، ثم يأخذ الباقي أيضًا، لأنه لا يوجد ابن ولا ابن ابن.`,
    F_sixth_full: p => `للأب ${p.fr}. ولعدم الابن وابن الابن كان له الباقي أيضًا، لكن لم يبق شيء.`,
    GF_sixth: p => `الجد يحل محل الأب: له ${p.fr}، لأن ${p.fem ? 'للمتوفاة' : 'للمتوفى'} ${p.boy}.`,
    GF_sixth_rest: p => `الجد يحل محل الأب: له ${p.fr} ثم الباقي، لأنه لا يوجد ابن ولا ابن ابن.`,
    GF_sixth_full: p => `الجد يحل محل الأب: له ${p.fr}. ولعدم الابن وابن الابن كان له الباقي أيضًا، لكن لم يبق شيء.`,
    D_half: p => `للبنت ${p.fr}، لأنها واحدة وليس معها أخ.`,
    D_twothirds: p => `${p.to} ${p.fr} بالتساوي، لأنهن بلا أخ.`,
    SD_half: p => `لا يوجد ولد مباشر، فتحل بنت الابن محل البنت: لها ${p.fr}.`,
    SD_twothirds: p => `لا يوجد ولد مباشر، فتحل ${p.who} محل البنات: لهن ${p.fr}.`,
    SD_sixth: p => `${p.to} ${p.fr} تكملة الثلثين مع نصف البنت.`,
    FS_half: p => `للأخت الشقيقة ${p.fr}، لأنه لا يوجد أخ شقيق ولا ولد ولا ولد ابن ولا أب ولا جد.`,
    FS_twothirds: p => `${p.to} ${p.fr} بالتساوي، لأنه لا يوجد أخ شقيق ولا ولد ولا ولد ابن ولا أب ولا جد.`,
    PS_half: p => `لا يوجد أخ شقيق ولا أخت شقيقة، فتقوم الأخت لأب مقام الشقيقة: لها ${p.fr}.`,
    PS_twothirds: p => `لا يوجد أخ شقيق ولا أخت شقيقة، فتقوم الأخوات لأب مقام الشقيقات: ${p.to} ${p.fr} بالتساوي.`,
    PS_sixth: p => `${p.to} ${p.fr} تكملة الثلثين مع نصف الأخت الشقيقة.`,
    MU_sixth: p => `${p.to} ${p.fr}، وهو نصيب الواحد من الإخوة لأم.`,
    MU_third: p => `للإخوة والأخوات لأم ${p.fr} بالتساوي: الذكر هنا مثل الأنثى.`,
    mushtaraka: p => `حالة خاصة: استغرقت الفروض التركة. وبما أن ${p.who} من الأم نفسها، يُقسم 1/3 بين الجميع بالتساوي.`,
    rest_one: p => `الباقي ${p.rest} ${p.to}: ${p.pl ? 'أقرب الرجال' : 'أقرب رجل'} من جهة الأب.`,
    rest_son: p => `الباقي ${p.rest} ${p.to}.`,
    rest_kids: p => `الباقي ${p.rest} للأولاد: للذكر مثل حظ الأنثيين.`,
    rest_grandkids: p => `الباقي ${p.rest} لأولاد الابن: للذكر مثل حظ الأنثيين.`,
    rest_sibs: p => `الباقي ${p.rest} للإخوة والأخوات: للذكر مثل حظ الأنثيين.`,
    rest_F: p => `لا يوجد ولد ولا ولد ابن، فيأخذ الأب كل الباقي: ${p.rest}.`,
    rest_F2: p => `والباقي ${p.rest} للأب أيضًا.`,
    rest_GF: p => `الجد يحل محل الأب ويأخذ كل الباقي: ${p.rest}.`,
    rest_GF2: p => `والباقي ${p.rest} للجد أيضًا.`,
    rest_sisD: p => `مع ${p.gd ? 'بنت الابن' : 'البنت'} لا فرض ${p.to}، بل ${p.pl ? 'لهن' : 'لها'} الباقي: ${p.rest}.`,
    nothing: p => `لم يبق شيء ${p.to}: استغرقت الفروض التركة.`,
    awl: p => `مجموع الفروض ${p.to}/${p.from}، وهو أكثر من التركة. فتُقسم على ${p.to} بدل ${p.from}، وينقص الجميع بالنسبة نفسها.`,
    radd: p => `بقي ${p.rest}، ولا يوجد رجل من جهة الأب ليأخذه. فيُرد هذا الباقي ${p.to}${p.sp ? `، دون ${p.sp}` : ''}.`,
    raddAll: p => `بقي ${p.rest}. وحسب المادة 349 من مدونة الأسرة المغربية يُرد على جميع الورثة، مع الزوج أو الزوجة، كل بقدر نصيبه.`,
    treasury: p => `بقي ${p.rest} بلا وارث. وعلى القول القديم المختار هنا يذهب إلى بيت المال.`,
    residue: p => `بقي ${p.rest} ولا حق فيه ${p.spTo}. فيذهب إلى ذوي الأرحام، كأولاد البنات والعمات، وإلا فإلى بيت المال.`,
    gf: p => `مع الإخوة والأخوات يأخذ الجد الأفضل له: ${p.best}، وهو هنا ${p.fr}.`,
    gf_min: p => `للجد 1/6 على الأقل، فلا يبقى شيء ${p.to}.`,
    sib_gf: p => `الباقي ${p.rest} ${p.to}${p.both ? '، للذكر مثل حظ الأنثيين' : ''}.`,
    fs_muadda: p => `الأخت الشقيقة مقدمة على الإخوة لأب، فتأخذ إلى تمام النصف: ${p.fr}.`,
    pat_muadda: p => `وما زاد، وهو ${p.fr}، ${p.to}.`,
    gf_malik: p => `المذهب المالكي: يأخذ الجد كل الباقي ${p.rest}، لأنه يحجب الإخوة لأم فيأخذ النصيب الذي كان لهم.`,
    akd1: () => 'حالة خاصة هي الأكدرية: للأخت هنا فرض 1/2، وللجد 1/6.',
    akd3: p => `ثم يُجمع نصيب الجد والأخت، وهو ${p.pool}، ويُقسم بينهما: سهمان له وسهم لها.`,
    final: () => 'تمت القسمة: وُزعت التركة كلها. المس أي شخص لتعرف السبب.',
    finalResidue: p => `تمت القسمة. ويبقى ${p.rest} بلا وارث من هؤلاء الأقارب.`,
  },
  lessons: {
    avant: { t: 'قبل القسمة', d: 'الجنازة والديون والوصية', s: [
      'لا تُقسم التركة مباشرة. ثلاثة أمور تسبق الورثة. مثال: ترك شخص 24000 درهم، وكل جزء يساوي 1000 درهم.',
      'أولًا الجنازة: الغسل والكفن والدفن بلا إسراف. وهي هنا 1000 درهم.',
      'ثم الديون كلها. وهي هنا 5000 درهم. ويبقى 18000 درهم.',
      'ثم الوصية: الثلث على الأكثر مما بقي، أي 6000 درهم. ولا وصية لوارث إلا إذا رضي بقية الورثة.',
      'وما بقي، وهو 12000 درهم، هو الميراث. وهذا ما يقسمه التطبيق.'] },
    qui: { t: 'من يمكن أن يرث؟', d: 'الزواج والقرابة', s: [
      'سببان يعطيان حق الميراث: الزواج والقرابة.',
      'بعض الأقارب لا يُحجبون أبدًا: الزوج أو الزوجة، والأب، والأم، والابن، والبنت.',
      'وغيرهم يرث فقط إذا لم يحجبه من هو أقرب: أولاد الابن، والجد أبو الأب، والجدات، والإخوة والأخوات. ثم من جهة الأب: أبناء الإخوة، فالأعمام، فأبناؤهم.',
      'هؤلاء لا يرثون: الابن بالتبني، والربائب، وأهل الزوج أو الزوجة، والزوج السابق. ويمكن أن يُوصى لهم في حدود الثلث.',
      'أمران يمنعان الميراث اليوم: قتل المتوفى عمدًا، واختلاف الدين.'] },
    six: { t: 'الفروض الستة في القرآن', d: '1/2 و1/4 و1/8 و2/3 و1/3 و1/6', s: [
      'حدد القرآن ستة فروض. وعلى وردة من 24 جزءًا تكون كلها أعدادًا صحيحة.',
      'النصف، 12 جزءًا: كالزوج بدون أولاد، والبنت الواحدة، والأخت الواحدة إذا لم يوجد أولاد ولا أب.',
      'الربع، 6 أجزاء: الزوج مع الأولاد، والزوجة بدون أولاد.',
      'الثمن، 3 أجزاء: الزوجة مع الأولاد. وإذا تعددت الزوجات اشتركن فيه.',
      'الثلثان، 16 جزءًا: بنتان فأكثر، أو أختان فأكثر، إذا لم يكن معهن أخ.',
      'الثلث، 8 أجزاء: الأم إذا لم يوجد أولاد ولا اثنان من الإخوة، أو الإخوة لأم إذا كانوا أكثر من واحد.',
      'السدس، 4 أجزاء: كالأب أو الأم مع الأولاد، والجدة، والواحد من الإخوة لأم.'] },
    voile: { t: 'الأقرب يحجب الأبعد', d: 'الحجب', s: [
      'تسمى هذه القاعدة الحجب. القريب يحجب من هو أبعد منه.',
      'الابن يحجب ابن الابن والأخ والعم.',
      'الأب يحجب الجد. ويحجب الإخوة والأخوات أيضًا.',
      'الأم تحجب الجدات.',
      'وبدون الابن والأب يعود ابن الابن والجد إلى مكانهما.',
      'وقد يكون الحجب جزئيًا. بدون أولاد يأخذ الزوج 1/2.',
      'ومع وجود ولد لا يُحجب الزوج، بل ينقص نصيبه من 1/2 إلى 1/4.'] },
    reste: { t: 'من يأخذ الباقي؟', d: 'الأقرب من جهة الأب', s: [
      'تخرج الفروض أولًا. هنا تأخذ الزوجة 1/8، أي 3 أجزاء.',
      'يبقى 21 جزءًا. وهي لأقرب رجل: الابن. وتشاركه أخته: له سهمان ولها سهم.',
      'النتيجة: 14 جزءًا للابن، و7 للبنت، و3 للزوجة.',
      'وإذا لم يوجد ابن ذهب الباقي إلى ابن الابن، ثم إلى الأب. ثم بالترتيب: الجد والإخوة، فابن الأخ، فالعم، فابن العم.'] },
    femme: { t: 'الرجل والمرأة', d: 'الضعف أو المساواة أو أكثر', s: [
      'بين الابن والبنت: له سهمان ولها سهم.',
      'بين الأب والأم مع وجود الابن: النصيب نفسه، 1/6 لكل واحد.',
      'بين الأخ والأخت لأم: النصيب نفسه، وهو هنا 1/6 لكل واحد.',
      'وقد تأخذ المرأة أكثر من الرجل. هنا تأخذ البنت 1/2، أي ضعف نصيب الزوج وضعف نصيب الأب.',
      'قاعدة الضعف هي بين الأولاد، وبين الإخوة والأخوات من الأب، وبين الزوج والزوجة في الحالة نفسها. وفي غير ذلك يختلف الأمر حسب العائلة.'] },
    awl: { t: 'إذا لم تكف التركة', d: 'العول', s: [
      'تركت امرأة زوجها وأختين. للزوج 1/2، أي 12 جزءًا.',
      'وللأختين 2/3، أي 16 جزءًا. فالمجموع 28 جزءًا، وليس عندنا إلا 24.',
      'وقعت مسألة مثلها في خلافة عمر. فاستشار الصحابة، وأشار العباس بأن ينقص الجميع.',
      'تُقسم التركة على 7 بدل 6. للزوج 3/7 وللأختين 4/7. وينقص كل واحد بالنسبة نفسها.'] },
    radd: { t: 'إذا بقي شيء', d: 'الرد', s: [
      'ترك رجل أمه وبنتًا واحدة. للأم 1/6 وللبنت 1/2.',
      'بقيت 8 أجزاء، ولا يوجد رجل من جهة الأب ليأخذها.',
      'يُرد الباقي على الوارثتين بقدر نصيبهما: 1/4 للأم و3/4 للبنت.',
      'ولا يأخذ الزوج أو الزوجة من هذا الباقي. وفي المغرب يقسمه القانون على الجميع مع الزوج أو الزوجة (المادة 349).'] },
    ecoles: { t: 'المذاهب الأربعة', d: 'مواضع الاختلاف', s: [
      'تتفق المذاهب الأربعة على أغلب المسائل. وهذه أشهر الفروق.',
      'الجد مع الأخ. عند الحنفية الجد كالأب: يحجب الأخ.',
      'وعند المالكية والشافعية والحنابلة يقاسم الجد الأخ.',
      'زوج وأم وإخوة لأم وأخ شقيق: عند الحنفية والحنابلة لا شيء للشقيق.',
      'وعند المالكية والشافعية يدخل الشقيق في ثلث الإخوة لأم.',
      'أم الأب مع وجود الأب: لا يعطيها 1/6 إلا المذهب الحنبلي.',
      'التطبيق يحسب المذاهب الأربعة، وتراها في النتيجة جنبًا إلى جنب.'] },
    apart: { t: 'الحالات الخاصة', d: 'الحمل، والمفقود، وتوالي الوفيات، والوصية المغربية', s: [
      'أربع حالات تحتاج إلى حساب خاص. يحسبها التطبيق في قسم العائلة تحت «حالات خاصة».',
      'الزوجة حامل، ويرث الحمل إذا وُلد حيًا. وإذا قُسمت التركة قبل الولادة أخذت الزوجة والابن المتيقن فقط، ووُقف الباقي حتى الولادة (الحساب على المذهب الحنفي).',
      'تركت امرأة زوجًا وبنتًا، وابنها مفقود. نحسب القسمة على حياته ثم على موته، ويأخذ كل وارث الأقل من نصيبيه: هنا 1/4 و1/4. ويوقف الباقي حتى يُعلم خبره.',
      'ترك رجل ابنًا وبنتًا. ثم مات الابن قبل القسمة، ونصيبه 2/3 قد ثبت له.',
      'فينتقل نصيبه إلى ورثته هو. وقد ترك ابنين، فلكل واحد 1/3 مثل عمتهما.',
      'مات ابن قبل أبيه وترك ابنًا. وفي المغرب يعطيه القانون وصية: نصيب أبيه، ولا تزيد أبدًا على 1/3.'] },
  },
  cases: {
    saad: ['ابنتا سعد', 'استُشهد سعد بن الربيع يوم أحد، فأخذ أخوه المال كله، فجاءت أرملته تشتكي. فنزلت آيات الميراث، وأمر النبي ﷺ بإعطاء البنتين وأمهما نصيبهن.', 'الأخ الذي أخذ كل شيء لم يبق له إلا الباقي.'],
    masud: ['قضاء ابن مسعود', 'سئل أبو موسى عن بنت وبنت ابن وأخت، فأغفل بنت الابن. فقضى ابن مسعود فيها بما قضى به النبي ﷺ.', 'البنت وبنت الابن تبلغان معًا 2/3، والباقي للأخت.'],
    omar1: ['العمريتان: مسألة الزوج', 'تركت امرأة زوجها وأباها وأمها. ولو أخذت الأم ثلثًا كاملًا لكان لها ضعف نصيب الأب. فأعطاها عمر ثلث الباقي بعد الزوج.', 'أخذت المذاهب الأربعة بهذا القضاء.'],
    omar2: ['العمريتان: مسألة الزوجة', 'المسألة نفسها مع زوجة وأب وأم. وتأخذ الأم هنا أيضًا ثلث الباقي.', 'للزوجة 1/4 وللأم 1/4 وللأب 1/2.'],
    minbar: ['المنبرية', 'سئل علي وهو يخطب على المنبر عن زوجة وبنتين وأب وأم. فأجاب دون أن يقطع خطبته: «صار ثمنها تسعًا».', 'مجموع الفروض 27/24، فينقص الجميع.'],
    mubahala: ['المباهلة', 'زوج وأم وأخت لهم 1/2 و1/3 و1/2. فحكم عمر بالعول. ثم خالف ابن عباس بعد ذلك ودعا إلى المباهلة.', 'تعول المسألة من 6 إلى 8. والمذاهب الأربعة على قول عمر.'],
    furukh: ['أم الفروخ', 'زوج وأم وأختان وأختان لأم. فأعطى القاضي شريح الزوج 3 من 10. فأخذ الزوج يشتكي ويقول: لم يعطني النصف ولا الثلث.', 'هذا أكبر عول لأصل ستة.'],
    dinar: ['الدينارية الكبرى', 'ترك رجل 600 دينار وزوجة وأمًا وبنتين واثني عشر أخًا وأختًا. فأخذت الأخت دينارًا واحدًا واشتكت إلى علي. فعرف الورثة كلهم من سؤالها وأقر القسمة.', 'الباقي 25 دينارًا: ديناران لكل أخ، ودينار للأخت.'],
    aramil: ['أم الأرامل', 'ثلاث زوجات وجدتان وأربع أخوات لأم وثماني أخوات لأب. والتركة 17 دينارًا.', 'يعول الأصل 12 إلى 17، فلكل امرأة دينار واحد بالضبط.'],
    pierre: ['«هب أن أبانا كان حجرًا»', 'زوج وأم وأخوان لأم وأخ شقيق. واستغرقت الفروض التركة. فاحتج الشقيق عند عمر بأن أمهم واحدة.', 'المالكية والشافعية يشركونه. والحنفية والحنابلة لا يشركونه.'],
    akdar: ['الأكدرية', 'زوج وأم وجد وأخت. وهي مسألة كدّرت على زيد بن ثابت مذهبه. وفيها وحدها يكون للأخت فرض مع الجد.', 'تعول من 6 إلى 9 وتصح من 27: 9 و6 و8 و4.'],
    malik: ['المالكية', 'زوج وأم وجد وأخ لأب وأخوان لأم. وتذكر الكتب أن مالكًا لم يخالف زيد بن ثابت إلا في هذه.', 'عند المالكية يأخذ الجد كل الباقي.'],
  },
  sp: {
    go: 'احسب هذه الوصية', t: 'حالات خاصة', help: 'اختر حالة فقط إذا كانت تخصك.', on: 'حالة خاصة', off: 'إزالة هذه الحالة',
    pick: { unborn: ['في العائلة امرأة حامل', 'وارث لم يولد بعد'], lost: ['أحد الورثة مفقود', 'لا يُعلم أهو حي أم ميت'], chain: ['مات ورثة بعد ذلك', 'واحد أو أكثر قبل القسمة'], bequest: ['مات ابن أو بنت من قبل', 'الوصية الواجبة في القانون المغربي'] },
    kinQ: 'هذا الحمل بالنسبة للمتوفى', kin: { D: 'ولده', G: 'ولد ابنه', F: 'أخ شقيق أو أخت شقيقة', P: 'أخ لأب أو أخت لأب', M: 'أخ لأم أو أخت لأم' },
    lostQ: 'من المفقود؟', lostHelp: 'لا تحسب هذا الشخص في العائلة أعلاه.', gone: ['مفقود', 'مفقودة'],
    baby: 'الحمل', nowT: 'المتيقن اليوم', heldT: { unborn: 'موقوف حتى الولادة', lost: 'موقوف حتى يُعلم الخبر' }, held: 'موقوف', birthsT: { unborn: 'الأنصبة حسب المولود', lost: 'الأنصبة في الحالتين' }, births: { now: 'المتيقن', alive: 'إن كان حيًا', dead: 'إن كان ميتًا', none: 'لم يولد حيًا', boy: 'ذكر', girl: 'أنثى', boys: 'ذكران', girls: 'أنثيان', both: 'ذكر وأنثى' },
    after: { unborn: 'بعد الولادة أعد الحساب مع المولود، فيأخذ كل وارث ما بقي له. وإذا وُلد أكثر مما قُدر رد الورثة الفرق.', lost: 'إن ظهر حيًا أخذ نصيبه وأخذ الآخرون ما نقص لهم. وإن تبين أنه كان ميتًا أو حكم القاضي بموته رُد الموقوف إلى بقية الورثة.' }, schoolsT: 'المتيقن في المذاهب الأربعة',
    whoQ: i => `الوفاة ${she(i)}: من مات؟`, addEv: 'إضافة وفاة أخرى', delEv: 'إزالة هذه الوفاة', none: 'لم يأخذ هذا الشخص شيئًا، فلا شيء يُقسم.', whoNo: 'أضف أولًا ورثة إلى العائلة الأولى.', linkQ: 'ما صلة الأحياء بهذا الشخص؟', no: 'لا يرث', notHere: 'من لا يرث من هذا الشخص', odd: 'صلة غير محسوبة', oddNote: 'تنبيه: هنا صلة أبعد لا يحسبها التطبيق. استعن بعالم.', addQ: 'أقاربه الآخرون', addHelp: 'أضف هنا عائلته هو إذا لم تُذكر أعلاه.',
    twoT: 'القسمات واحدة واحدة', turn: i => `القسمة ${she(i)}`, fam: i => `عائلة المتوفى ${he(i)}`, rel: i => `الصلة بالمتوفى ${he(i)}`,
    deadQ: 'من مات من قبل؟', deadS: ['ابن', 'بنت'], late: ['ابن متوفى', 'بنت متوفاة'], boys: 'أبناؤه الذكور', girls: 'بناته', parQ: ['أمه على قيد الحياة', 'أبوه على قيد الحياة'], spQ: ['أرملته على قيد الحياة', 'أرملها على قيد الحياة'], halfQ: 'الأولاد الأحياء من أب آخر', add: 'إضافة ولد متوفى', del: 'إزالة هذا الولد',
    mum: { W: 'زوجته الحامل ترث أيضًا، فأضفها إلى العائلة.', M: 'الأم الحامل ترث أيضًا، فأضفها إلى العائلة.' }, only: 'هذا الحساب لتركة المتوفى الأول فقط. ومن نصيب كل من مات بعده تُدفع ديونه ووصيته أولًا. وتُقسم أمواله الأخرى على حدة.',
    tap: 'المس أي شخص لترى التفصيل.', legs: 'الوصية الواجبة', by: ['من الابن المتوفى', 'من البنت المتوفاة'], law: 'الحساب وفق مدونة الأسرة المغربية: المذهب المالكي، ويُرد الباقي على الجميع (المادة 349). ولا تجب هذه الوصية لأحفاد أعطاهم المتوفى مثلها هبةً أو وصيةً. وإن أعطاهم أقل منها وجب تكميلها (المادة 371).',
    will: 'لا يحسب التطبيق اجتماع وصية اختيارية مع هذه الوصية. لم تُحتسب الوصية الاختيارية هنا. راجع عدلًا أو موثقًا.', kidsNo: 'أدخل أولاده لعرض الوصية.',
    cap: {
      unb_start: () => 'في العائلة حمل، ويرث إذا وُلد حيًا. لذلك نحسب القسمة على عدة احتمالات للولادة.',
      unb_none: () => 'إذا لم يولد حيًا فلا ميراث له. وهذه القسمة من دونه.',
      unb_boy: p => p.fr ? `إذا كان ذكرًا فله ${p.fr}.` : 'إذا كان ذكرًا فلا شيء له.',
      unb_girl: p => p.fr ? `إذا كانت أنثى فلها ${p.fr}.` : 'إذا كانت أنثى فلا شيء لها.',
      unb_boys: p => p.fr ? `إذا كانا ذكرين فلهما معًا ${p.fr}.` : 'إذا كانا ذكرين فلا شيء لهما.',
      unb_girls: p => p.fr ? `إذا كانتا أنثيين فلهما معًا ${p.fr}.` : 'إذا كانتا أنثيين فلا شيء لهما.',
      unb_both: p => p.fr ? `إذا كانا ذكرًا وأنثى فلهما معًا ${p.fr}.` : 'إذا كانا ذكرًا وأنثى فلا شيء لهما.',
      unb_hanafi: p => `المذهب الحنفي: يُقدر الحمل بواحد. فيأخذ كل وارث أقل نصيبيه، ويوقف ${p.fr} حتى الولادة.`,
      unb_hanbali: p => `المذهب الحنبلي: يُقدر الحمل باثنين على الأكثر. فيأخذ كل وارث أقل أنصبائه، ويوقف ${p.fr} حتى الولادة.`,
      unb_shafii: p => `المذهب الشافعي: لا يُضبط عدد الحمل. فيأخذ كل وارث ما لا يمكن أن ينقص فقط، ويوقف ${p.fr} حتى الولادة.`,
      unb_maliki: () => 'المذهب المالكي: تُنتظر الولادة، ولا يُقسم شيء قبلها.',
      unb_same: p => `هنا لا تغير ${['الولادة', 'ولادة مولود واحد', 'ولادة مولود أو اثنين'][p.plan]} أي نصيب، ويمكن قسمة الكل الآن.`,
      lo_start: p => `${p.fem ? 'فُقدت' : 'فُقد'} ${p.one}، ولا يُعلم ${p.fem ? 'أهي حية أم ميتة' : 'أهو حي أم ميت'}. لذلك نحسب القسمة مرتين.`,
      lo_alive: p => p.fr ? `${p.fem ? 'إن كانت حية فلها' : 'إن كان حيًا فله'} ${p.fr}.` : `${p.fem ? 'حتى لو كانت حية فلا شيء لها هنا، لكن وجودها' : 'حتى لو كان حيًا فلا شيء له هنا، لكن وجوده'} قد يغير أنصبة الآخرين.`,
      lo_dead: p => p.fem ? 'وإن كانت قد ماتت فهذه القسمة من دونها.' : 'وإن كان قد مات فهذه القسمة من دونه.',
      lo_end: p => `يأخذ كل وارث أقل نصيبيه، ويوقف ${p.fr} حتى يُعلم الخبر أو يحكم القاضي.`,
      lo_same: () => 'هنا لا يغير الفقد أي نصيب، ويمكن قسمة الكل الآن.',
      ch_first: p => !p.fr ? 'هذه هي القسمة الأولى.' : p.n > 1 ? `هذه هي القسمة الأولى. ونصيب الواحد من ${p.who} هو ${p.fr}.` : `هذه هي القسمة الأولى. ${p.To} ${p.fr}.`,
      ch_die: p => `قبل قسمة التركة ${p.fem ? 'ماتت' : 'مات'} ${p.one} أيضًا. فينتقل ${p.fem ? 'نصيبها' : 'نصيبه'} ${p.fr} إلى ${p.fem ? 'ورثتها هي' : 'ورثته هو'}.`,
      ch_next: p => `ثم ${p.fem ? 'ماتت' : 'مات'} ${p.one}. فينتقل ${p.fem ? 'نصيبها' : 'نصيبه'}، وهو ${p.fr} من التركة كلها، إلى ${p.fem ? 'ورثتها هي' : 'ورثته هو'}.`,
      ch_none: p => `${p.fem ? 'ماتت' : 'مات'} ${p.one} أيضًا ولم ${p.fem ? 'تأخذ' : 'يأخذ'} شيئًا، فلا شيء يُقسم.`,
      ch_new: () => 'الوردة تعرض الآن هذا النصيب، ونقسمه بالأحكام نفسها.',
      ch_alone: () => 'ليس لهذا الشخص وارث هنا. فيذهب نصيبه إلى الأقارب الأبعد وإلا فإلى بيت المال.',
      ch_sum: () => 'نجمع: هذا ما لكل واحد الآن.',
      ch_end: () => 'نجمع القسمات كلها.',
      bq_start: p => p.n > 1 ? `مات أولاد عددهم ${p.n} قبل ${p.dec}. وفي المغرب ينص القانون على وصية لأولادهم.` : `${p.fem ? 'ماتت بنت' : 'مات ابن'} قبل ${p.dec}. وفي المغرب ينص القانون على وصية ${p.fem ? 'لأولادها' : 'لأولاده'}.`,
      bq_heirs: () => 'هنا يرث أولاد الابن المتوفى أصلًا، فلا يعطيهم القانون وصية زائدة.',
      bq_alive: p => p.n > 1 ? 'نفترض أولًا أنهم أحياء ونحسب أنصبتهم.' : `نفترض أولًا ${p.fem ? 'أنها حية، فيكون نصيبها' : 'أنه حي، فيكون نصيبه'} ${p.fr}.`,
      bq_branch: p => p.all ? `كان ${p.fem ? 'لهذه البنت' : 'لهذا الابن'} ${p.fr} من التركة، وكله ينتقل إلى ${p.fem ? 'أولادها' : 'أولاده'}.` : `كان ${p.fem ? 'لهذه البنت' : 'لهذا الابن'} ${p.fr} من التركة. فيكون ${p.fem ? 'لأولادها' : 'لأولاده'} ${p.take} من التركة، والباقي لبقية ${p.fem ? 'ورثتها' : 'ورثته'}.`,
      bq_cap: p => `المجموع ${p.fr}. ولا تزيد هذه الوصية على 1/3، فتُرد إلى 1/3.`,
      bq_out: p => `تُخرج الوصية أولًا: ${p.fr}. ويبقى ${p.rest} للورثة.`,
      bq_end: () => 'ويقتسم الورثة الباقي بالأحكام المعتادة.',
      p_sure: p => `${['لا تغير الولادة هذا النصيب', 'إذا لم يولد أكثر من واحد فلا يتغير هذا النصيب', 'إذا لم يولد أكثر من اثنين فلا يتغير هذا النصيب'][p.plan]}، ويمكن دفعه الآن.`,
      p_wait: p => `لا شيء قبل الولادة. وإذا لم يولد أكثر من واحد كان ${p.n > 1 ? 'نصيب الواحد' : 'هذا النصيب'} ${p.max}.`,
      p_low: () => 'وهذا حساب أقل نصيب.',
      p_range: p => `${['حسب المولود يكون', 'إذا لم يولد أكثر من واحد كان', 'إذا لم يولد أكثر من اثنين كان'][p.plan]} ${p.n > 1 ? 'نصيب الواحد' : 'هذا النصيب'} بين ${p.min} و${p.max}.`,
      p_zero: p => `لا شيء قبل الولادة. ${['وحسب المولود يكون', 'وإذا لم يولد أكثر من واحد كان', 'وإذا لم يولد أكثر من اثنين كان'][p.plan]} ${p.n > 1 ? 'نصيب الواحد' : 'هذا النصيب'} بين ${p.min} و${p.max}.`,
      q_sure: () => 'هذا النصيب واحد في الحالتين، ويمكن دفعه الآن.',
      q_range: p => `حسب الخبر يكون ${p.n > 1 ? 'نصيب الواحد' : 'هذا النصيب'} ${p.min} أو ${p.max}.`,
      q_zero: p => `لا شيء الآن. وحسب الخبر يكون ${p.n > 1 ? 'نصيب الواحد' : 'هذا النصيب'} ${p.min} أو ${p.max}.`,
      p_nil: () => 'لا شيء في أي من هذه القسمات.',
      p_kid: p => `${p.n > 1 ? 'يأخذون' : 'يأخذ'} هذه الوصية مكان ${p.fem ? 'الأم' : 'الأب'}.`,
      p_rest: p => `${p.a} مما بقي بعد الوصية.`,
    },
  },
  src: {
    q7: ['سورة النساء، الآية 7', ''],
    q8: ['سورة النساء، الآية 8', ''],
    q11: ['سورة النساء، الآية 11', ''],
    q12: ['سورة النساء، الآية 12', ''],
    q13: ['سورة النساء، الآية 13', ''],
    q14: ['سورة النساء، الآية 14', ''],
    q176: ['سورة النساء، الآية 176', ''],
    q180: ['سورة البقرة، الآية 180', '', 'قال ابن عباس إن الله نسخ الوصية للوالدين بالفروض (البخاري 6739). وهي مستحبة للأقارب غير الوارثين عند المذاهب الأربعة. وأوجبها آخرون كابن حزم والطبري.'],
    q875: ['سورة الأنفال، الآية 75', ''],
    q335: ['سورة الأحزاب، الآية 5', ''],
    h_rest: ['الباقي لأقرب رجل', '', 'البخاري 6735، ورواه مسلم أيضًا'],
    h_masud: ['بنت وبنت ابن وأخت', '', 'البخاري 6736، من قول ابن مسعود'],
    h_muadh: ['البنت والأخت: لكل منهما النصف', '', 'البخاري 6741'],
    h_saad: ['ابنتا سعد بن الربيع', '', 'الترمذي 2092، أبو داود 2892، ابن ماجه 2720'],
    h_third: ['الثلث كثير', '', 'البخاري 2742، مسلم 1628'],
    h_will: ['لا وصية لوارث', '', 'أبو داود 2870، الترمذي 2120، ابن ماجه 2713'],
    h_gm: ['ميراث الجدة', '', 'موطأ مالك، أبو داود 2894، الترمذي 2101، ابن ماجه 2724. في إسناده كلام، والحكم متفق عليه في المذاهب الأربعة.'],
    h_ali: ['الدين قبل الوصية، والشقيق قبل الأخ لأب', '', 'الترمذي 2094، ابن ماجه 2739، عن علي. في إسناده كلام، والعمل عليه عند أهل العلم.'],
    h_faith: ['المسلم وغير المسلم', '', 'البخاري 6764، مسلم 1614'],
    h_killer: ['القاتل لا يرث', '', 'رواه البيهقي، وله شواهد تقويه'],
    h_born: ['المولود', '', 'أبو داود 2920'],
    h_uncle: ['ميراث الخال', '', 'الترمذي 2103'],
    h_zayd: ['أولاد الابن', '', 'البخاري، ترجمة الباب قبل الحديث 6735'],
    b_furud: ['أصحاب الفروض', 'الفروض الستة ومن يستحقها. والرحبية والدرة منظومتان يحفظهما الطلاب.'],
    b_gfplace: ['الجد في مكان الأب', 'إذا عُدم الأب نزل الجد منزلته إلا في ثلاثة أمور. للأم معه ثلثها كاملًا في العمريتين. ويقاسم الإخوة إلا عند أبي حنيفة. ولا يحجب أم الأب. وإذا عُدم الجد فأبوه مثله.'],
    b_order: ['ترتيب الحقوق', 'التجهيز، ثم الديون، ثم الوصية من الثلث، ثم القسمة بين الورثة. والمرهون يُقضى منه دينه قبل التجهيز. وعند الحنابلة يُقدم التجهيز.'],
    b_hajb: ['من يحجب من', 'القائمة الكاملة للمحجوبين ومن يحجبهم.'],
    b_six: ['من لا يُحجب أبدًا', 'الزوجان والأبوان والابن والبنت لا يُحجبون حجب حرمان بالإجماع.'],
    b_omar: ['العمريتان', 'مع أحد الزوجين والأبوين للأم ثلث الباقي. ولو كان الجد مكان الأب لكان لها الثلث كاملًا.'],
    b_sib: ['الأم والإخوة المحجوبون', 'اثنان من الإخوة ينقلان الأم من 1/3 إلى 1/6 ولو حجبهم الأب. ولابن تيمية رأي آخر.'],
    b_awl: ['العول', 'الأصول التي تعول: 6 إلى 10، و12 إلى 17، و24 إلى 27. وأول من حكم به عمر بمشورة العباس. وخالف فيه ابن عباس.'],
    b_radd: ['الرد', 'الحنفية والحنابلة يردون الباقي على الورثة إلا الزوجين، وهو قول علي. ومالك والشافعي يجعلانه لبيت المال. ومتأخرو المذهبين يردونه على الورثة إذا لم ينتظم بيت المال.'],
    b_code: ['مدونة الأسرة المغربية، المادة 349', 'إذا لم يوجد إلا أصحاب الفروض رُد عليهم الباقي بقدر أنصبائهم. ولم يستثن النص الزوجين. وكان عثمان يرد على الزوجين أيضًا.'],
    b_wajiba: ['الوصية الواجبة في المغرب', 'أولاد الابن أو البنت المتوفين قبل أصولهم يأخذون ما كان سيصل إليهم من أبيهم أو أمهم، في حدود الثلث.'],
    b_reform: ['إصلاح مدونة الأسرة المغربية', 'لم يكن النص قد أُحيل بعد على البرلمان في أواخر دجنبر 2026. والمعمول به مدونة 2004.'],
    b_convert: ['المسلم وأقاربه غير المسلمين', 'أكثر أهل العلم على الحديث: لا توارث مع اختلاف الدين. وورّث معاذ ومعاوية والمجلس الأوروبي للإفتاء المسلم من قريبه غير المسلم.'],
    b_gf: ['الجد مع الإخوة', 'له الأحظ من المقاسمة أو الثلث أو سدس المال. وهو قول زيد بن ثابت، وبه أخذ المالكية والشافعية والحنابلة. وعند أبي حنيفة الجد كالأب.'],
    b_akd: ['الأكدرية', 'زوج وأم وجد وأخت: من 6 إلى 9 ثم إلى 27.'],
    b_mush: ['المشتركة', 'المالكية والشافعية يشركون الأشقاء مع الإخوة لأم. ولا يعطيهم الحنفية والحنابلة شيئًا.'],
    b_malik: ['المالكية', 'عند المالكية يأخذ الجد كل الباقي في هذه المسألة.'],
    b_gm: ['أم الأب مع الأب', 'لا شيء لها عند مالك والشافعي وأبي حنيفة. ولها 1/6 عند أحمد.'],
    b_imped: ['موانع الميراث', 'ثلاثة في المذاهب الأربعة: القتل العمد، واختلاف الدين، والرق قديمًا. وفي القتل الخطأ يرث عند مالك من المال دون الدية، ولا يرث عند الثلاثة.'],
    b_far: ['ذوو الأرحام', 'كأولاد البنات والأخوات، وبنات الإخوة، والعمات والأخوال والخالات. يرثون عند الحنفية والحنابلة إذا لم يوجد وارث غير الزوج أو الزوجة. ولا يرثون عند مالك والشافعي. وأفتى المتأخرون من المذهبين بتوريثهم إذا لم ينتظم بيت المال.'],
    b_haml: ['ميراث الحمل', 'يرث الحمل إذا وُلد حيًا. وإذا قُسمت التركة قبل الولادة أخذ كل وارث المتيقن فقط ووُقف الباقي. يقدر الحنفية الحمل بواحد والحنابلة باثنين، ولا يضبط الشافعية عدده. وعند المالكية تُنتظر الولادة.'],
    b_lost: ['ميراث المفقود', 'تُحسب القسمة على حياته ثم على موته، ويُعطى كل وارث الأقل من نصيبيه، ويوقف الباقي حتى يُعلم خبره أو يحكم القاضي بموته. وعلى هذا المذاهب الأربعة.'],
    b_chain: ['المناسخة', 'يثبت نصيب الوارث من حين الوفاة. فإذا مات قبل القسمة انتقل نصيبه إلى ورثته هو، وهكذا من بعده.'],
    b_same: ['الغرقى والهدمى', 'إذا جُهل من مات أولًا لم يتوارثوا عند مالك والشافعي وأبي حنيفة. وعند أحمد يرث كل منهم الآخر من ماله الأصلي.'],
    b_dinar: ['الدينارية', 'قصة الأخت التي أخذت دينارًا من 600.'],
    b_div: ['الطلاق', 'يتوارث الزوجان في عدة الطلاق الرجعي. ولا يتوارثان بعد الطلاق البائن في الصحة.'],
    b_ill: ['الطلاق في مرض الموت', 'بعد الطلاق البائن ترث الزوجة عند أبي حنيفة إذا مات الزوج في العدة. وعند أحمد ولو بعدها ما لم تتزوج. وعند مالك في كل حال. والمعتمد عند الشافعي أنها لا ترث.'],
    b_debts: ['ديون المتوفى', 'تُقضى قبل القسمة، ومنها ما بقي من صداق الزوجة. واختلفت المذاهب في الزكاة والحج إذا بقيا في ذمته. فعند الشافعية والحنابلة يُخرجان من جميع المال. وعند الحنفية والمالكية لا يُخرجان إلا إذا أوصى بهما، ويكونان من الثلث. واستثنى المالكية الزكاة التي أشهد في صحته أنها في ذمته، فتُخرج من جميع المال.'],
    b_couple: ['أموال الزوجين', 'في بلجيكا، إذا لم يوجد عقد مالي بين الزوجين، يكون نصف المال المشترك لمن بقي حيًا منهما. والنصف الآخر مع المال الخاص بالمتوفى هو التركة.'],
    b_wedlock: ['الولد من غير زواج', 'يرث أمه وترثه. ولا توارث بينه وبين الرجل الذي وُلد منه.'],
    b_adopt: ['الابن بالتبني', 'لا يثبت بالتبني نسب، فلا يرث ممن تبناه. ويُستحب أن يُوصى له.'],
    b_women: ['حين تأخذ المرأة مثل الرجل أو أكثر', 'أمثلة: الأم والأب مع الابن، والأخ والأخت لأم، والزوج مع البنات.'],
  },
  bookNames: { url: 'فتح الصفحة' },
  ijma: {
    277: '',
    278: '',
    279: '',
    280: '',
    281: '',
    283: '',
    286: '',
    288: '',
    289: '',
    290: '',
    291: '',
    292: '',
    293: '',
    296: '',
    297: '',
    298: '',
    299: '',
    300: '',
    301: '',
    302: '',
    304: '',
    307: '',
    309: '',
    311: '',
    312: '',
    313: '',
    314: '',
    315: '',
    318: '',
    320: '',
    321: '',
    402: '',
    403: '',
  },
  faq: {
    fatwa: ['هل هذه فتوى؟', 'لا. يطبق التطبيق أحكام المذاهب السنية الأربعة ويعرض مصادره. وقبل توزيع أي تركة اعرض القسمة على عالم.'],
    law: ['وماذا عن قانون بلدي؟', 'قد يعطي القانون المدني قسمة مختلفة. ففي بلجيكا مثلًا للأولاد معًا نصف التركة على الأقل (موقع الموثقين البلجيكيين، يونيو 2026). وفي الاتحاد الأوروبي، عدا الدنمارك وأيرلندا، يطبق في الأصل قانون بلد الإقامة. ويمكن للشخص أن يختار في وصيته قانون جنسيته. استشر موثقًا في حياتك.'],
    reform: ['هل يغير إصلاح مدونة الأسرة المغربية الأنصبة؟', 'ليس بعد. في أواخر دجنبر 2026 لم يكن المشروع قد أُحيل على البرلمان، وما زالت مدونة 2004 سارية. تحقق من ذلك قبل القسمة.'],
    debts: ['ما الديون التي تُقضى قبل القسمة؟', 'القروض والفواتير وما بقي من صداق الزوجة. واختلفت المذاهب في الزكاة والحج إذا بقيا في ذمة المتوفى. فعند الشافعية والحنابلة يُخرجان من جميع المال. وعند الحنفية والمالكية لا يُخرجان في الغالب إلا إذا أوصى بهما، ويكونان من الثلث.'],
    couple: ['كيف يُحسب ما اشتراه اثنان؟', 'يُحسب ما كان ملكًا للمتوفى فقط. فالبيت الذي اشتراه اثنان بالتساوي يُحسب نصفه. وفي بلجيكا، إذا لم يوجد عقد مالي بين الزوجين، فنصف المال المشترك ملك لمن بقي حيًا منهما (موقع الموثقين البلجيكيين).'],
    orphans: ['توفي ولد قبل أبيه أو أمه. هل يرث أولاده؟', 'يرث أولاد الابن في الغالب إذا لم يترك المتوفى ابنًا حيًا. وإلا فلا يرثون، وكذلك أولاد البنت. ويمكن حينئذ أن يُوصى لهم في حدود الثلث. وفي المغرب ينص القانون على وصية واجبة، ويحسبها التطبيق في «حالات خاصة».'],
    unborn: ['في العائلة امرأة حامل؟', 'يرث الحمل إذا وُلد حيًا. والأيسر انتظار الولادة. وإلا أخذ كل وارث المتيقن فقط ووُقف الباقي. ويحسب التطبيق ذلك في «حالات خاصة».'],
    chain: ['مات وارث قبل القسمة؟', 'لا يضيع نصيبه، بل ينتقل إلى ورثته هو. ويحسب التطبيق ذلك في «حالات خاصة»، ولو توالت الوفيات.'],
    lost: ['أحد الأقارب مفقود؟', 'تُحسب القسمة على حياته ثم على موته، ويأخذ كل وارث الأقل من نصيبيه، ويوقف الباقي حتى يُعلم خبره. ويحسب التطبيق ذلك في «حالات خاصة».'],
    same: ['مات قريبان في حادث واحد؟', 'إذا عُلم من مات أولًا ورثه الآخر، ثم انتقل نصيبه إلى ورثته هو. وإذا جُهل ذلك لم يتوارثا في ثلاثة مذاهب، ولأحمد قول آخر.'],
    killer: ['وإذا تسبب وارث في وفاة المتوفى؟', 'القاتل عمدًا لا يرث شيئًا. وإذا كان القتل خطأ لم يرث في ثلاثة مذاهب، ويرث عند مالك من المال دون الدية. فاسأل عالمًا.'],
    convert: ['أنا مسلم ووالداي غير مسلمين. هل أرثهما؟', 'أكثر أهل العلم على المنع للحديث. وأجازه بعض الصحابة والمجلس الأوروبي للإفتاء. فاسأل عالمًا.'],
    divorce: ['وماذا عن الطلاق؟', 'في عدة الطلاق الرجعي يرث كل منهما الآخر. ولا توارث بعد الطلاق البائن. وإذا وقع في مرض الموت ففيه خلاف.'],
    adopt: ['هل يرث الابن بالتبني؟', 'لا، التبني لا يثبت به ميراث في الإسلام. وكذلك المكفول. ويمكن أن يُوصى له في حدود الثلث.'],
    wedlock: ['هل يرث الولد من غير زواج؟', 'يرث أمه وترثه. ولا توارث بينه وبين الرجل الذي وُلد منه، ويمكن أن يُوصى له في حدود الثلث.'],
    more: ['هل يمكن أن يُوصى لوارث بأكثر من نصيبه؟', 'لا تصح الوصية لوارث إلا إذا أجازها بقية الورثة.'],
  },
  limits: ['أكثر من ست وفيات متتالية.', 'حالتان خاصتان معًا، كحمل ومفقود.', 'ذوو الأرحام: أولاد البنات والأخوات، وبنات الإخوة، والعمات والأخوال والخالات.', 'اجتماع أولاد الابن مع أولاد ابن الابن، أو الجدات مع أمهاتهن.', 'الوصية الواجبة في غير المغرب.', 'من يرتبط بالمتوفى من جهتين، كزوج هو أيضًا ابن عم.'],
  };
})();

/* Points de consensus (ijmâ'), livre « al-Ijmâ' » d'Ibn al-Mundhir (mort en 319 H).
   numéro -> [édition turath, page, texte]. Texte relevé dans la bibliothèque Qaf, notes d'éditeur retirées. */
const IJMA = {
 "277": [151100, 81, "وأجمعوا على أن مال الميت بين جميع ولده للذكر مثل حظ الأُنثيين، إذا لم يكن معهم أحد من أهل الفرائض، وإذا كان معهم من له فرض معلوم، بُدِئ بفرضه فأعطيه، وجُعِل الفاضل من المال بين الولد: للذكر مثل حظ الأُنثيين."],
 "278": [151100, 81, "وأجمعوا على أن للثنتَيْن من البنات: الثُلُثَيْن."],
 "279": [151100, 81, "وأجمعوا على أن بني الابن وبنات الابن يقومون مقام البنين والبنات ذكورهم كذكورهم، وإناثهم كإناثهم، إذا لم يكن للميت ولد لصلبه."],
 "280": [151100, 81, "وأجمعوا على أن ولد البنات لا يورثون ولا يحجبون إلا ما اختلف فيه من ذوي الأرحام."],
 "281": [151100, 81, "وأجمعوا على أن لا ميراث لبنات الابن إذا استكمل البنات الثلثين، وذلك إذا لم يكن مع بنات الابن ذكر."],
 "283": [151100, 81, "وأجمعوا على أنه إن ترك: بنتًا، وابن ابن، فلابنته النصف وما بقي فلابن الابن."],
 "286": [151100, 82, "وأجمعوا على أن الأبوين إذا ورثاه: أن للأب الثلثين وللأم الثلث."],
 "288": [151100, 82, "وأجمعوا أن رجلًا لو ترك: أخاه وأُخته، أن المال بينهما للذكر مثل حظ الأُنثيين."],
 "289": [151100, 82, "وأجمعوا أن الزوج يرث من زوجته إذا لم تترك ولدًا أو ولد ابن ذكرًا كان أو أُنثى: النصف."],
 "290": [151100, 82, "وأجمعوا أن له الربع إذا تركت ولدًا أو ولد ولد، ولا ينقص منه شيء."],
 "291": [151100, 82, "وأجمعوا أن المرأة ترث من زوجها الربع، إذا هو لم يترك ولدًا ولا ولد ابن."],
 "292": [151100, 82, "وأجمعوا أنَّها ترث الثمن، إذا كان له ولد أو ولد ابن."],
 "293": [151100, 82, "وأجمعوا أن حكم الأربع من الزوجات حكم الواحدة في كل ما ذكرنا."],
 "296": [151100, 82, "وأجمعوا على أن الإخوة من الأم لا يرثون مع ولد الصلب: ذكرًا كان أو أُنثى."],
 "297": [151100, 83, "وأجمعوا على أن الإخوة من الأم لا يرثون مع الأب، ولا مع جد أبي أب، وإن بَعُد؛ فإذا لم يترك المتوفى أحدًا ممن ذكرنا أنهم يَحجبون الإخوة من الأُم، وترك أخًا أو أُختًا لأم فله أولها السدس فريضة، فإن ترك أخًا وأُختًا من أُمه فالثلث بينهما سواء، لا فضل للذكر منهما على الأُنثى."],
 "298": [151100, 83, "وأجمعوا على أن الإخوة من الأب والأم، ومن الأب ذكورًا أو إناثًا لا يرثون مع الابن ولا ابن الابن وإن سفل، ولا مع الأب."],
 "299": [151100, 83, "وأجمعوا على أن ما فوق البنتين من البنات كحكم البنتين."],
 "300": [151100, 83, "وأجمعوا على أن للأخ من الأب والأُم جميع المال إذا لم يكن معه مَنْ له سهمٌ معلوم."],
 "301": [151100, 83, "وأجمعوا على أن الإخوة والأخوات من الأب يقومون مقام الإخوة والأخوات من الأب والأم، ذكورهم كذكورهم، وإناثهم كإناثهم، إذا لم يكن للميت إخوة ولا أخوات لأب وأم."],
 "302": [151100, 83, "وأجمعوا على أن لا ميراث للأخوات من الأب إذا استكمل الأخوات من الأب والأم الثلثين، إلا أن يكون معهن أخ ذكر."],
 "304": [151100, 83, "وأجمعوا على أن للجدة السدس إذا لم يكن للميت أُم."],
 "307": [151100, 84, "وأجمعوا على أن الجدتين إذا اجتمعتا وقرابتهما سواء، وكلتاهما ممن يرث: أن السدس بينهما."],
 "309": [151100, 84, "وأجمعوا على أن الأُم تَحجب الجدات."],
 "311": [151100, 84, "وأجمعوا على أن الجد -أبا الأب- لا يَحجبه عن الميراث غير الأب."],
 "312": [151100, 84, "وأجمعوا على أن حكم الجد حكم الأب."],
 "313": [151100, 84, "وأجمعوا على أن الإخوة من الأُم لا يرثون مع ولد ولا والد."],
 "314": [151100, 84, "وأجمعوا على أن الجد يَحجبهم عن الميراث كما يَحجبهم الأب."],
 "315": [12445, 73, "وأجمعوا على أن من ترك ابنا وأبا، أن للأب السدس، وما بقي فللابن، وكذلك جعلوا حكم الجد مع الابن كحكم الأب."],
 "318": [151100, 84, "وأجمعوا على أن الميت إذا لم يترك من له سهم مسمًّى أن المال للعصبة."],
 "320": [151100, 84, "وأجمعوا على أن القاتل عمدًا لا يرث من مال من قتله، ولا من ديته شيئًا."],
 "321": [151100, 84, "وأجمعوا على أن القاتل خطأ لا يرث من دية من قتله."],
 "402": [12445, 85, "وأجمعوا على أن من طلق زوجته، مدخولًا بها، طلاقا يملك رجعتها، وهو صحيح أو مريض، فماتت أو مات قبل أن تنقضي عدتها؛ فإنهما يتوراثان."],
 "403": [12445, 85, "وأجمعوا أن من طلق زوجته ثلاثًا، وهو صحيح، في كل تطليقه، ثم مات أحداهما أن لا ميراث للحي منهما من الميت."]
};

/* ============================================================
   SOURCES. Le texte des versets est inséré par build.py depuis
   le jeu de données du Coran (jamais recopié à la main).
   Livres : [nom latin, nom arabe, page, école ou '', lien de la page]
   Consensus : src/ijma.js
   ============================================================ */
const T = (b, p) => `https://app.turath.io/book/${b}?print_page=${encodeURIComponent(p)}`;
// les livres : nom latin, nom arabe, école, numéro dans la bibliothèque turath
const LIV = {
  muwatta: ['al-Muwatta', 'موطأ مالك', 'maliki', 1699], talqin: ['at-Talqin', 'التلقين في الفقه المالكي', 'maliki', 7262], qawanin: ['al-Qawanin al-Fiqhiyya', 'القوانين الفقهية', 'maliki', 6193],
  mawahib: ['Mawahib al-Jalil', 'مواهب الجليل', 'maliki', 569], tahbir: ['Tahbir al-Mukhtasar', 'تحبير المختصر', 'maliki', 147313], khurashi: ['al-Khurashi', 'شرح الخرشي على مختصر خليل', 'maliki', 91],
  durra: ['ad-Durra as-Saniyya', 'الدرة السنية', 'maliki', 95865], bahja: ['al-Bahja', 'البهجة في شرح التحفة', 'maliki', 1544], minah: ['Minah al-Jalil', 'منح الجليل', 'maliki', 21614], dasuqi: ['ash-Sharh al-Kabir', 'الشرح الكبير وحاشية الدسوقي', 'maliki', 21604], istidhkar: ['al-Istidhkar', 'الاستذكار', 'maliki', 1722],
  mabsut: ['al-Mabsut', 'المبسوط للسرخسي', 'hanafi', 5423], ikhtiyar: ['al-Ikhtiyar', 'الاختيار لتعليل المختار', 'hanafi', 1066], durr: ['ad-Durr al-Mukhtar', 'الدر المختار', 'hanafi', 14250], lubab: ['al-Lubab', 'اللباب في شرح الكتاب', 'hanafi', 21496],
  masbuk: ['al-Masbuk', 'المسبوك على منحة السلوك', 'hanafi', 46], tabyin: ['Tabyin al-Haqaiq', 'تبيين الحقائق', 'hanafi', 23023],
  rawda: ['Rawdat at-Talibin', 'روضة الطالبين', 'shafii', 499], umm: ['al-Umm', 'الأم للشافعي', 'shafii', 1655], hawi: ['al-Hawi al-Kabir', 'الحاوي الكبير', 'shafii', 6157], rahbiyya: ['ar-Rahbiyya', 'متن الرحبية', 'shafii', 11372],
  razi: ['Tafsir ar-Razi', 'تفسير الرازي', 'shafii', 23635], asna: ['Asna al-Matalib', 'أسنى المطالب', 'shafii', 11468], jamal: ['Hashiyat al-Jamal', 'حاشية الجمل', 'shafii', 21598],
  mughni: ['al-Mughni', 'المغني لابن قدامة', 'hanbali', 8463], kashshaf: ['Kashshaf al-Qina', 'كشاف القناع', 'hanbali', 21642], mukhaddarat: ['Kashf al-Mukhaddarat', 'كشف المخدرات', 'hanbali', 6115], murbi: ['ar-Rawd al-Murbi', 'الروض المربع', 'hanbali', 147658],
  muqni: ['al-Muqni', 'المقنع', 'hanbali', 19233], fawaid: ['al-Fawaid al-Mardiyya', 'الفوائد المرضية', 'hanbali', 147660], tashil: ['Tashil al-Faraid', 'تسهيل الفرائض', 'hanbali', 11095], matalib: ['Matalib Uli an-Nuha', 'مطالب أولي النهى', 'hanbali', 21677],
  manar: ['Manar as-Sabil', 'منار السبيل', 'hanbali', 5463], ulum: ['Jami al-Ulum wal-Hikam', 'جامع العلوم والحكم', 'hanbali', 4268], hubayra: ['Ikhtilaf al-Aimma', 'اختلاف الأئمة العلماء', 'hanbali', 6228],
  bidaya: ['Bidayat al-Mujtahid', 'بداية المجتهد', '', 21739], maratib: ['Maratib al-Ijma', 'مراتب الإجماع', '', 12446], mawsua: ['al-Mawsua al-Fiqhiyya', 'الموسوعة الفقهية الكويتية', '', 11430], zuhayli: ['al-Fiqh al-Islami wa Adillatuhu', 'الفقه الإسلامي وأدلته', '', 384],
  muhtaj: ['Mughni al-Muhtaj', 'مغني المحتاج', 'shafii', 11444], bayan: ['al-Bayan', 'البيان للعمراني', 'shafii', 21721], miraj: ['Miraj ad-Diraya', 'معراج الدراية', 'hanafi', 30179], hindiyya: ['al-Fatawa al-Hindiyya', 'الفتاوى الهندية', 'hanafi', 21640],
  munir: ['at-Tafsir al-Munir', 'التفسير المنير للزحيلي', '', 22915], mijma: ['Mawsuat al-Ijma', 'موسوعة الإجماع في الفقه الإسلامي', '', 32535], ifta: ['Fatawa Dar al-Ifta', 'فتاوى دار الإفتاء المصرية', '', 432], nasir: ['Mawsuat Jamal Abd an-Nasir', 'موسوعة جمال عبد الناصر في الفقه الإسلامي', '', 437],
  islamqa: ['IslamQA, Munajjid', 'الإسلام سؤال وجواب', '', 26332],
  bukhari: ['Sahih al-Bukhari', 'صحيح البخاري', '', 1681], kamil: ['al-Jami al-Kamil', 'الجامع الكامل', '', 47], tirmidhi: ['Sunan at-Tirmidhi', 'سنن الترمذي', '', 7895], maqdisi: ['as-Sunan wal-Ahkam', 'السنن والأحكام للمقدسي', '', 1875], dhahabi: ['al-Muhadhdhab', 'المهذب في اختصار السنن الكبير', '', 146127],
};
// un renvoi : bk('mughni', '6/278') = al-Mughni, tome 6, page 278. Chaque page a été ouverte sur turath.io et relue.
// Dans quelques livres, plusieurs pages du site portent le même numéro imprimé : le 3e nombre est alors la page du site.
const bk = (k, p, site) => { const [l, a, e, id] = LIV[k]; return [l, a, p, e, site ? `https://turath.io/book/${id}?page=${site}` : T(id, p.includes('/') ? p.replace('/', ',') : '1,' + p)]; };
const SRC = {
  q7: { k: 'q', ar: 'لِّلرِّجَالِ نَصِيبٌ مِّمَّا تَرَكَ ٱلْوَٰلِدَانِ وَٱلْأَقْرَبُونَ وَلِلنِّسَآءِ نَصِيبٌ مِّمَّا تَرَكَ ٱلْوَٰلِدَانِ وَٱلْأَقْرَبُونَ مِمَّا قَلَّ مِنْهُ أَوْ كَثُرَ ۚ نَصِيبًا مَّفْرُوضًا', url: 'https://quran.com/4/7' },
  q8: { k: 'q', ar: 'وَإِذَا حَضَرَ ٱلْقِسْمَةَ أُو۟لُوا۟ ٱلْقُرْبَىٰ وَٱلْيَتَـٰمَىٰ وَٱلْمَسَـٰكِينُ فَٱرْزُقُوهُم مِّنْهُ وَقُولُوا۟ لَهُمْ قَوْلًا مَّعْرُوفًا', url: 'https://quran.com/4/8' },
  q11: { k: 'q', ar: 'يُوصِيكُمُ ٱللَّهُ فِىٓ أَوْلَـٰدِكُمْ ۖ لِلذَّكَرِ مِثْلُ حَظِّ ٱلْأُنثَيَيْنِ ۚ فَإِن كُنَّ نِسَآءً فَوْقَ ٱثْنَتَيْنِ فَلَهُنَّ ثُلُثَا مَا تَرَكَ ۖ وَإِن كَانَتْ وَٰحِدَةً فَلَهَا ٱلنِّصْفُ ۚ وَلِأَبَوَيْهِ لِكُلِّ وَٰحِدٍ مِّنْهُمَا ٱلسُّدُسُ مِمَّا تَرَكَ إِن كَانَ لَهُۥ وَلَدٌ ۚ فَإِن لَّمْ يَكُن لَّهُۥ وَلَدٌ وَوَرِثَهُۥٓ أَبَوَاهُ فَلِأُمِّهِ ٱلثُّلُثُ ۚ فَإِن كَانَ لَهُۥٓ إِخْوَةٌ فَلِأُمِّهِ ٱلسُّدُسُ ۚ مِنۢ بَعْدِ وَصِيَّةٍ يُوصِى بِهَآ أَوْ دَيْنٍ ۗ ءَابَآؤُكُمْ وَأَبْنَآؤُكُمْ لَا تَدْرُونَ أَيُّهُمْ أَقْرَبُ لَكُمْ نَفْعًا ۚ فَرِيضَةً مِّنَ ٱللَّهِ ۗ إِنَّ ٱللَّهَ كَانَ عَلِيمًا حَكِيمًا', url: 'https://quran.com/4/11' },
  q12: { k: 'q', ar: '۞ وَلَكُمْ نِصْفُ مَا تَرَكَ أَزْوَٰجُكُمْ إِن لَّمْ يَكُن لَّهُنَّ وَلَدٌ ۚ فَإِن كَانَ لَهُنَّ وَلَدٌ فَلَكُمُ ٱلرُّبُعُ مِمَّا تَرَكْنَ ۚ مِنۢ بَعْدِ وَصِيَّةٍ يُوصِينَ بِهَآ أَوْ دَيْنٍ ۚ وَلَهُنَّ ٱلرُّبُعُ مِمَّا تَرَكْتُمْ إِن لَّمْ يَكُن لَّكُمْ وَلَدٌ ۚ فَإِن كَانَ لَكُمْ وَلَدٌ فَلَهُنَّ ٱلثُّمُنُ مِمَّا تَرَكْتُم ۚ مِّنۢ بَعْدِ وَصِيَّةٍ تُوصُونَ بِهَآ أَوْ دَيْنٍ ۗ وَإِن كَانَ رَجُلٌ يُورَثُ كَلَـٰلَةً أَوِ ٱمْرَأَةٌ وَلَهُۥٓ أَخٌ أَوْ أُخْتٌ فَلِكُلِّ وَٰحِدٍ مِّنْهُمَا ٱلسُّدُسُ ۚ فَإِن كَانُوٓا۟ أَكْثَرَ مِن ذَٰلِكَ فَهُمْ شُرَكَآءُ فِى ٱلثُّلُثِ ۚ مِنۢ بَعْدِ وَصِيَّةٍ يُوصَىٰ بِهَآ أَوْ دَيْنٍ غَيْرَ مُضَآرٍّ ۚ وَصِيَّةً مِّنَ ٱللَّهِ ۗ وَٱللَّهُ عَلِيمٌ حَلِيمٌ', url: 'https://quran.com/4/12' },
  q13: { k: 'q', ar: 'تِلْكَ حُدُودُ ٱللَّهِ ۚ وَمَن يُطِعِ ٱللَّهَ وَرَسُولَهُۥ يُدْخِلْهُ جَنَّـٰتٍ تَجْرِى مِن تَحْتِهَا ٱلْأَنْهَـٰرُ خَـٰلِدِينَ فِيهَا ۚ وَذَٰلِكَ ٱلْفَوْزُ ٱلْعَظِيمُ', url: 'https://quran.com/4/13' },
  q14: { k: 'q', ar: 'وَمَن يَعْصِ ٱللَّهَ وَرَسُولَهُۥ وَيَتَعَدَّ حُدُودَهُۥ يُدْخِلْهُ نَارًا خَـٰلِدًا فِيهَا وَلَهُۥ عَذَابٌ مُّهِينٌ', url: 'https://quran.com/4/14' },
  q176: { k: 'q', ar: 'يَسْتَفْتُونَكَ قُلِ ٱللَّهُ يُفْتِيكُمْ فِى ٱلْكَلَـٰلَةِ ۚ إِنِ ٱمْرُؤٌا۟ هَلَكَ لَيْسَ لَهُۥ وَلَدٌ وَلَهُۥٓ أُخْتٌ فَلَهَا نِصْفُ مَا تَرَكَ ۚ وَهُوَ يَرِثُهَآ إِن لَّمْ يَكُن لَّهَا وَلَدٌ ۚ فَإِن كَانَتَا ٱثْنَتَيْنِ فَلَهُمَا ٱلثُّلُثَانِ مِمَّا تَرَكَ ۚ وَإِن كَانُوٓا۟ إِخْوَةً رِّجَالًا وَنِسَآءً فَلِلذَّكَرِ مِثْلُ حَظِّ ٱلْأُنثَيَيْنِ ۗ يُبَيِّنُ ٱللَّهُ لَكُمْ أَن تَضِلُّوا۟ ۗ وَٱللَّهُ بِكُلِّ شَىْءٍ عَلِيمٌۢ', url: 'https://quran.com/4/176' },
  q180: { k: 'q', ar: 'كُتِبَ عَلَيْكُمْ إِذَا حَضَرَ أَحَدَكُمُ ٱلْمَوْتُ إِن تَرَكَ خَيْرًا ٱلْوَصِيَّةُ لِلْوَٰلِدَيْنِ وَٱلْأَقْرَبِينَ بِٱلْمَعْرُوفِ ۖ حَقًّا عَلَى ٱلْمُتَّقِينَ', url: 'https://quran.com/2/180', b: [bk('bukhari', '8/152', 10063), bk('munir', '2/121'), bk('zuhayli', '10/7563')] },
  q875: { k: 'q', ar: 'وَٱلَّذِينَ ءَامَنُوا۟ مِنۢ بَعْدُ وَهَاجَرُوا۟ وَجَـٰهَدُوا۟ مَعَكُمْ فَأُو۟لَـٰٓئِكَ مِنكُمْ ۚ وَأُو۟لُوا۟ ٱلْأَرْحَامِ بَعْضُهُمْ أَوْلَىٰ بِبَعْضٍ فِى كِتَـٰبِ ٱللَّهِ ۗ إِنَّ ٱللَّهَ بِكُلِّ شَىْءٍ عَلِيمٌۢ', url: 'https://quran.com/8/75' },
  q335: { k: 'q', ar: 'ٱدْعُوهُمْ لِـَٔابَآئِهِمْ هُوَ أَقْسَطُ عِندَ ٱللَّهِ ۚ فَإِن لَّمْ تَعْلَمُوٓا۟ ءَابَآءَهُمْ فَإِخْوَٰنُكُمْ فِى ٱلدِّينِ وَمَوَٰلِيكُمْ ۚ وَلَيْسَ عَلَيْكُمْ جُنَاحٌ فِيمَآ أَخْطَأْتُم بِهِۦ وَلَـٰكِن مَّا تَعَمَّدَتْ قُلُوبُكُمْ ۚ وَكَانَ ٱللَّهُ غَفُورًا رَّحِيمًا', url: 'https://quran.com/33/5' },
  h_rest: { k: 'h', ar: 'أَلْحِقُوا الْفَرَائِضَ بِأَهْلِهَا، فَمَا بَقِيَ فَهْوَ لِأَوْلَى رَجُلٍ ذَكَرٍ', b: [bk('bukhari', '8/151', 10056)] },
  h_masud: { k: 'h', ar: 'أَقْضِي فِيهَا بِمَا قَضَى النَّبِيُّ ﷺ: لِلْابْنَةِ النِّصْفُ، وَلِابْنَةِ ابْنٍ السُّدُسُ تَكْمِلَةَ الثُّلُثَيْنِ، وَمَا بَقِيَ فَلِلْأُخْتِ', b: [bk('bukhari', '8/151', 10058)] },
  h_muadh: { k: 'h', ar: 'قَضَى فِينَا مُعَاذُ بْنُ جَبَلٍ عَلَى عَهْدِ رَسُولِ اللَّهِ ﷺ النِّصْفُ لِلْابْنَةِ وَالنِّصْفُ لِلْأُخْتِ', b: [bk('bukhari', '8/152', 10067)] },
  h_saad: { k: 'h', ar: 'أَعْطِ ابْنَتَيْ سَعْدٍ الثُّلُثَيْنِ، وَأَعْطِ أُمَّهُمَا الثُّمُنَ، وَمَا بَقِيَ فَهُوَ لَكَ', b: [bk('kamil', '10/200')] },
  h_zayd: { k: 'h', ar: 'وَلَدُ الْأَبْنَاءِ بِمَنْزِلَةِ الْوَلَدِ إِذَا لَمْ يَكُنْ دُونَهُمْ وَلَدٌ ذَكَرُهُمْ كَذَكَرِهِمْ وَأُنْثَاهُمْ كَأُنْثَاهُمْ يَرِثُونَ كَمَا يَرِثُونَ وَيَحْجُبُونَ كَمَا يَحْجُبُونَ وَلَا يَرِثُ وَلَدُ الِابْنِ مَعَ الِابْنِ', b: [bk('bukhari', '8/151', 10055)] },
  h_gm: { k: 'h', ar: 'حَضَرْتُ رَسُولَ اللَّهِ ﷺ أَعْطَاهَا السُّدُسَ … فَإِنِ اجْتَمَعْتُمَا فَهُوَ بَيْنَكُمَا', b: [bk('muwatta', '2/513', 1469)] },
  h_ali: { k: 'h', ar: 'إِنَّكُمْ تَقْرَءُونَ ﴿مِنْ بَعْدِ وَصِيَّةٍ يُوصَى بِهَا أَوْ دَيْنٍ﴾ وَإِنَّ رَسُولَ اللَّهِ ﷺ قَضَى بِالدَّيْنِ قَبْلَ الْوَصِيَّةِ … يَرِثُ الرَّجُلُ أَخَاهُ لِأَبِيهِ وَأُمِّهِ دُونَ أَخِيهِ لِأَبِيهِ', b: [bk('maqdisi', '5/36')] },
  h_third: { k: 'h', ar: 'الثُّلُثُ وَالثُّلُثُ كَثِيرٌ، إِنَّكَ أَنْ تَدَعَ وَرَثَتَكَ أَغْنِيَاءَ خَيْرٌ مِنْ أَنْ تَدَعَهُمْ عَالَةً يَتَكَفَّفُونَ النَّاسَ', b: [bk('kamil', '10/114')] },
  h_will: { k: 'h', ar: 'إِنَّ اللَّهَ قَدْ أَعْطَى كُلَّ ذِي حَقٍّ حَقَّهُ، فَلَا وَصِيَّةَ لِوَارِثٍ', b: [bk('kamil', '6/7')] },
  h_faith: { k: 'h', ar: 'لَا يَرِثُ الْمُسْلِمُ الْكَافِرَ، وَلَا الْكَافِرُ الْمُسْلِمَ', b: [bk('kamil', '5/764')] },
  h_killer: { k: 'h', ar: 'لَيْسَ لِلْقَاتِلِ مِنَ الْمِيرَاثِ شَيْءٌ', b: [bk('dhahabi', '5/2371')] },
  h_born: { k: 'h', ar: 'إِذَا اسْتَهَلَّ الْمَوْلُودُ وُرِّثَ', b: [bk('kamil', '5/780')] },
  h_uncle: { k: 'h', ar: 'وَالْخَالُ وَارِثُ مَنْ لَا وَارِثَ لَهُ', b: [bk('tirmidhi', '3/607', 3683)] },

  b_order: { k: 'b', b: [bk('mawahib', '6/405'), bk('ikhtiyar', '5/85'), bk('rawda', '6/3'), bk('kashshaf', '4/403')] },
  b_furud: { k: 'b', b: [bk('talqin', '2/222'), bk('durra', '28'), bk('rahbiyya', '4', 7), bk('mukhaddarat', '2/540')] },
  b_hajb: { k: 'b', b: [bk('muwatta', '2/517', 1477), bk('ikhtiyar', '5/94'), bk('rawda', '6/27'), bk('fawaid', '122'), bk('bidaya', '4/135')] },
  b_six: { k: 'b', b: [bk('ikhtiyar', '5/94'), bk('fawaid', '121')] },
  b_omar: { k: 'b', b: [bk('muwatta', '2/506'), bk('masbuk', '4/203'), bk('muhtaj', '4/25'), bk('mughni', '6/279'), bk('bidaya', '4/128'), bk('mawsua', '6/259', 4073)] },
  b_sib: { k: 'b', b: [bk('muwatta', '2/506'), bk('mabsut', '29/144'), bk('razi', '9/518'), bk('mughni', '6/382'), bk('ulum', '2/429')] },
  b_awl: { k: 'b', b: [bk('tahbir', '5/604'), bk('mabsut', '29/161'), bk('hawi', '8/135'), bk('mughni', '6/282')] },
  b_radd: { k: 'b', b: [bk('bidaya', '4/136'), bk('mabsut', '29/192'), bk('umm', '4/84'), bk('mughni', '6/295'), bk('zuhayli', '10/7825')] },
  b_code: { k: 'l', b: [['Moudawana, art. 349, p. 76-77', 'مدونة الأسرة، المادة 349، ص 76-77', '', '', 'https://cour-constitutionnelle.ma/Documents/Lois/%D9%85%D8%AF%D9%88%D9%86%D8%A9%20%D8%A7%D9%84%D8%A3%D8%B3%D8%B1%D8%A9.pdf'], bk('mabsut', '29/192')] },
  b_gf: { k: 'b', b: [bk('talqin', '2/227'), bk('durr', '1/764'), bk('rawda', '6/24'), bk('mughni', '6/309')] },
  b_gfplace: { k: 'b', b: [bk('talqin', '2/226'), bk('miraj', '8/922'), bk('muhtaj', '4/25'), bk('matalib', '4/570')] },
  b_akd: { k: 'b', b: [bk('qawanin', '257'), bk('mabsut', '29/183'), bk('rawda', '6/25'), bk('mughni', '6/313')] },
  b_mush: { k: 'b', b: [bk('muwatta', '2/508'), bk('mabsut', '29/154'), bk('hawi', '8/155'), bk('mughni', '6/280')] },
  b_malik: { k: 'b', b: [bk('bahja', '2/671'), bk('minah', '9/625')] },
  b_gm: { k: 'b', b: [bk('istidhkar', '5/351'), bk('miraj', '8/922'), bk('muhtaj', '4/25'), bk('mughni', '6/303'), bk('bidaya', '4/135')] },
  b_imped: { k: 'b', b: [bk('muwatta', '2/868', 2261), bk('mabsut', '30/47'), bk('mughni', '6/365'), bk('hubayra', '2/98'), bk('mijma', '8/847')] },
  b_far: { k: 'b', b: [bk('muwatta', '2/518'), bk('lubab', '4/200'), bk('rawda', '6/6'), bk('mughni', '6/317'), bk('nasir', '2/35')] },
  b_chain: { k: 'b', b: [bk('talqin', '2/235'), bk('ikhtiyar', '5/117'), bk('tabyin', '6/250'), bk('jamal', '4/39'), bk('muqni', '273'), bk('maratib', '102')] },
  b_haml: { k: 'b', b: [bk('khurashi', '8/224'), bk('hindiyya', '6/456'), bk('rawda', '6/39'), bk('murbi', '3/45'), bk('mawsua', '18/146', 11699), bk('zuhayli', '10/7886')] },
  b_lost: { k: 'b', b: [bk('tahbir', '5/627'), bk('hindiyya', '6/456'), bk('mabsut', '30/54'), bk('rawda', '6/35'), bk('mughni', '6/389')] },
  b_same: { k: 'b', b: [bk('muwatta', '2/520', 1486), bk('mabsut', '30/27'), bk('rawda', '6/33'), bk('mughni', '6/378'), bk('bidaya', '4/138')] },
  b_wajiba: { k: 'l', b: [['Moudawana, art. 369-372, p. 81-82', 'مدونة الأسرة، المواد 369 إلى 372، ص 81-82', '', '', 'https://cour-constitutionnelle.ma/Documents/Lois/%D9%85%D8%AF%D9%88%D9%86%D8%A9%20%D8%A7%D9%84%D8%A3%D8%B3%D8%B1%D8%A9.pdf'], bk('zuhayli', '10/7563')] },
  b_reform: { k: 'l', b: [['Médias24, 31/12/2026', 'ميديا 24، 31/12/2026', '', '', 'https://medias24.com/2026/12/31/mariage-des-mineures-ouahbi-detaille-les-pistes-pour-durcir-la-legislation-1809175'], ['Les clés du Maroc, 25/11/2026', 'مفاتيح المغرب، 25/11/2026', '', '', 'https://www.lesclesdumaroc.com/articles/reforme-moudawana']] },
  b_div: { k: 'b', b: [bk('tabyin', '2/246'), bk('manar', '2/97', 654), bk('maratib', '103')] },
  b_ill: { k: 'b', b: [bk('mabsut', '6/154'), bk('bayan', '9/26'), bk('mughni', '6/395')] },
  b_couple: { k: 'l', b: [['notaire.be', 'موقع الموثقين البلجيكيين', '', '', 'https://www.notaire.be/nouveautes/detail/une-clause-dattribution-dans-votre-contrat-de-mariage-une-meilleure-protection']] },
  b_convert: { k: 'l', b: [['AMJA, p. 5', 'مجمع فقهاء الشريعة بأمريكا، التوارث عند اختلاف الملة، ص 5', '', '', 'https://amjaonline.org/wp-content/uploads/2024/10/%D8%A7%D9%84%D8%AA%D9%88%D8%A7%D8%B1%D8%AB-%D8%B9%D9%86%D8%AF-%D8%A7%D8%AE%D8%AA%D9%84%D8%A7%D9%81-%D8%A7%D9%84%D9%85%D9%84%D8%A9-%D8%AF.-%D9%85%D8%B5%D8%B7%D9%81%D9%89-%D8%B3%D9%84%D9%8A%D9%85%D8%A7%D9%86-%D9%83%D8%A7%D9%85%D9%84.pdf']] },
  b_dinar: { k: 'b', b: [bk('asna', '3/27')] },
  b_debts: { k: 'b', b: [bk('mawsua', '11/219', 7175), bk('dasuqi', '4/458'), bk('bidaya', '4/122'), bk('mughni', '3/233'), bk('ifta', '1/340')] },
  b_wedlock: { k: 'b', b: [bk('mijma', '8/820'), bk('mijma', '8/822')] },
  b_adopt: { k: 'b', b: [bk('islamqa', '5/5705', 7683)] },
  b_women: { k: 'b', b: [bk('islamqa', '5/5715', 7693)] },
};
// règle affichée -> preuves
const PROOF = {
  before: ['b_order', 'h_ali', 'q11'], beforeAmt: ['b_order', 'h_ali'],
  block_closer: ['b_hajb'], block_gf: ['b_gf'], block_mother: ['b_hajb'], block_fuller: ['b_hajb'], block_link: ['b_gm'], block_stronger: ['h_ali', 'b_hajb'], block_sisterresid: ['h_masud', 'h_muadh', 'b_hajb'],
  block_kalala: ['q12', 'b_hajb'], block_two_D: ['b_hajb'], block_two_FS: ['b_hajb'], block_muadda: ['b_gf'], block_SS: ['h_zayd', 'b_hajb'],
  H_half: ['q12'], H_quarter: ['q12'], W_quarter: ['q12'], W_eighth: ['q12'],
  M_third: ['q11'], M_sixth_desc: ['q11'], M_sixth_sib: ['q11', 'b_sib'], M_third_rest: ['b_omar', 'q11'],
  GM_sixth: ['h_gm'], GM_sixth_F: ['h_gm', 'b_gm'], GM_shared: ['h_gm'], F_sixth: ['q11'], F_sixth_rest: ['q11', 'h_rest'], F_sixth_full: ['q11', 'h_rest'],
  GF_sixth: ['b_gfplace'], GF_sixth_rest: ['b_gfplace', 'h_rest'], GF_sixth_full: ['b_gfplace', 'h_rest'],
  D_half: ['q11'], D_twothirds: ['q11', 'h_saad'], SD_half: ['h_zayd'], SD_twothirds: ['h_zayd'], SD_sixth: ['h_masud'],
  FS_half: ['q176'], FS_twothirds: ['q176'], PS_half: ['q176', 'b_furud'], PS_twothirds: ['q176', 'b_furud'], PS_sixth: ['b_furud'],
  MU_sixth: ['q12'], MU_third: ['q12'], mushtaraka: ['b_mush'],
  rest_one: ['h_rest', 'b_hajb'], rest_son: ['h_rest', 'q11'], rest_kids: ['q11'], rest_grandkids: ['h_zayd'], rest_sibs: ['q176'],
  rest_F: ['q11', 'h_rest'], rest_F2: ['h_rest'], rest_GF: ['b_gfplace', 'h_rest'], rest_GF2: ['h_rest'], rest_sisD: ['h_masud', 'h_muadh'],
  nothing: ['h_rest'], awl: ['b_awl'], radd: ['b_radd', 'q875'], raddAll: ['b_code'], treasury: ['b_radd'], residue: ['b_far', 'q875', 'h_uncle', 'b_radd'],
  gf: ['b_gf'], gf_min: ['b_gf'], sib_gf: ['b_gf', 'q176'], fs_muadda: ['b_gf'], pat_muadda: ['b_gf'], gf_malik: ['b_malik'], akd1: ['b_akd'], akd3: ['b_akd'],
};
// règle affichée -> points de consensus (numéros de src/ijma.js).
// n = combien il y a de chaque proche ; who = les personnes de la phrase ; by = celles qui bloquent
const AGN = ['S', 'SS', 'FB', 'PB', 'FBS', 'PBS', 'FU', 'PU', 'FUS', 'PUS'];   // ceux qui n'ont pas de part connue : ils prennent le reste
const any = (a, ...k) => k.some(x => a.includes(x)), kin = n => ['FB', 'FS', 'PB', 'PS', 'MB', 'MS'].reduce((a, k) => a + (n[k] || 0), 0);
const CONSENSUS = {
  H_half: () => [289], H_quarter: () => [290], W_quarter: n => n.W > 1 ? [291, 293] : [291], W_eighth: n => n.W > 1 ? [292, 293] : [292],
  M_third: n => n.F && !n.H && !n.W ? [286] : [], rest_F: n => n.M && !n.H && !n.W && kin(n) < 2 ? [286] : [],
  GM_sixth: () => [304], GM_sixth_F: () => [304], GM_shared: () => [304, 307],
  F_sixth: n => n.S ? [315] : [], GF_sixth: n => n.S ? [312, 315] : [312], GF_sixth_rest: () => [312], GF_sixth_full: () => [312], rest_GF: () => [312],
  D_half: n => n.SS && !n.SD ? [283] : [], D_twothirds: n => n.D > 2 ? [278, 299] : [278], SD_half: () => [279], SD_twothirds: () => [279],
  PS_half: () => [301], PS_twothirds: () => [301], MU_sixth: () => [297], MU_third: () => [297],
  rest_kids: () => [277], rest_son: (n, who) => who.includes('S') ? (n.F ? [277, 315] : [277]) : [], rest_grandkids: n => n.D ? [] : [279], rest_sibs: (n, who) => who.includes('FB') ? [288] : [301],
  rest_one: (n, who) => who.includes('SS') && n.D === 1 && !n.SD ? [283] : who.includes('FB') && Object.keys(n).length === 1 ? [300] : Object.keys(n).every(k => AGN.includes(k)) ? [318] : [],
  block_mother: () => [309], block_two_D: () => [281], block_two_FS: () => [302],
  block_kalala: (n, who, by) => [...(any(by, 'S', 'D') ? [296] : any(by, 'SS', 'SD') ? [313] : []), ...(by.includes('F') ? [297] : by.includes('GF') ? [314] : [])],
  block_closer: (n, who, by) => [...(who.includes('GF') ? [311] : []), ...(any(who, 'FB', 'FS', 'PB', 'PS') && any(by, 'S', 'SS', 'F') ? [298] : [])],
};
// les points de consensus, rangés par thème pour l'écran Sources
const THEMES = { spouse: [289, 290, 291, 292, 293], kids: [277, 278, 299, 279, 281, 283, 280], parents: [286, 315], grandparents: [304, 307, 309, 311, 312], siblings: [298, 288, 300, 301, 302, 296, 297, 313, 314], far: [318], div: [402, 403], imped: [320, 321] };
// questions fréquentes, dans l'ordre d'affichage -> sources
const FAQ = {
  fatwa: [], law: [], reform: ['b_reform', 'b_code'], debts: ['b_debts', 'h_ali'], couple: ['b_couple'], orphans: ['h_zayd', 'ij:280', 'b_wajiba', 'q180'], unborn: ['h_born', 'b_haml'], chain: ['b_chain'], lost: ['b_lost'], same: ['b_same'],
  killer: ['ij:320.321', 'b_imped', 'h_killer'], convert: ['h_faith', 'b_convert'], divorce: ['ij:402.403', 'b_div', 'b_ill'], adopt: ['q335', 'b_adopt'], wedlock: ['b_wedlock'], more: ['h_will'],
};
// une preuve « ij:289.293 » = ces points de consensus
const consensus = (key, n, who = [], by = []) => { const a = CONSENSUS[key] ? CONSENSUS[key](n, who, by) : []; return a.length ? ['ij:' + a.join('.')] : []; };
const source = k => k.startsWith('ij:') ? { k: 'i', n: k.slice(3).split('.'), b: [] } : SRC[k];
const ijUrl = n => T(IJMA[n][0], '1,' + IJMA[n][1]);
// passage exact du verset : [verset, premier mot, dernier mot, phrase de la traduction]
// (contrôlé mot à mot par test/passages.js)
const PASS = {
  womb: ['q875', 10, 17, 1],
  kids: ['q11', 5, 8, 0], d23: ['q11', 10, 18, 1], d12: ['q11', 20, 24, 2], par16: ['q11', 26, 36, 3], m13: ['q11', 38, 46, 4], m16: ['q11', 48, 53, 5], after: ['q11', 55, 61, 6],
  h12: ['q12', 1, 10, 0], h14: ['q12', 12, 19, 1], w14: ['q12', 29, 37, 2], w18: ['q12', 39, 46, 3], mu16: ['q12', 56, 70, 4], mu13: ['q12', 72, 80, 5],
  fs12: ['q176', 7, 18, 2], fs23: ['q176', 28, 34, 4], sibs: ['q176', 36, 44, 5],
};
// règle affichée (ou étape de leçon) -> passages à surligner
const MARKS = {
  before: ['after'], H_half: ['h12'], H_quarter: ['h14'], W_quarter: ['w14'], W_eighth: ['w18'],
  M_third: ['m13'], M_third_rest: ['m13'], M_sixth_desc: ['par16'], M_sixth_sib: ['m16'], F_sixth: ['par16'], F_sixth_rest: ['par16'], F_sixth_full: ['par16'], rest_F: ['m13'],
  D_half: ['d12'], D_twothirds: ['d23'], rest_kids: ['kids'], rest_son: ['kids'],
  FS_half: ['fs12'], FS_twothirds: ['fs23'], PS_half: ['fs12'], PS_twothirds: ['fs23'], rest_sibs: ['sibs'], sib_gf: ['sibs'],
  MU_sixth: ['mu16'], MU_third: ['mu13'], block_kalala: ['mu16'], radd: ['womb'], residue: ['womb'],
  avant2: ['after'], avant4: ['after'], six1: ['h12', 'd12', 'fs12'], six2: ['h14', 'w14'], six3: ['w18'], six4: ['d23', 'fs23'], six5: ['m13', 'mu13'], six6: ['par16', 'mu16'],
  voile5: ['h12'], voile6: ['h14'], reste0: ['w18'], reste1: ['kids'], reste2: ['kids', 'w18'], femme0: ['kids'], femme1: ['par16'], femme2: ['mu16'], femme4: ['kids', 'sibs'], awl0: ['h12'], awl1: ['fs23'], radd0: ['d12', 'par16'],
};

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

/* ============================================================
   COULEURS ET PORTRAITS
   Pigments d'enluminure : un par famille d'héritiers, tous distincts entre eux
   et de l'or, aussi pour les daltoniens (contrôle dans test/couleurs.js).
   Portraits sans visage, éclairés depuis le haut à gauche.
   ============================================================ */
const FAMILY = {
  H: 'spouse', W: 'spouse', F: 'up', M: 'up', GF: 'up', GMp: 'up', GMm: 'up',
  S: 'down', D: 'down', SS: 'down', SD: 'down',
  FB: 'side', FS: 'side', PB: 'side', PS: 'side', MB: 'side', MS: 'side',
  FBS: 'far', PBS: 'far', FU: 'far', PU: 'far', FUS: 'far', PUS: 'far',
};
// [couleur, teinte claire du fond, teinte sombre du vêtement] : rose de garance, turquoise, malachite, henné, améthyste
const TONES = { spouse: ['#DE759F', '#F7DCE6', '#8C2C56'], up: ['#2AADDA', '#CFEAF5', '#0E5C82'], down: ['#369263', '#D0E9DA', '#125039'], side: ['#BD690D', '#F6E2CA', '#763B07'], far: ['#876FCE', '#E2DAF5', '#46328A'], icon: ['#8B91AB', '#F3E9D2', '#3A4266'] };
const mix = (a, b, t) => { const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); const x = h(a), y = h(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
// nuance propre à chaque héritier dans la rosace : même teinte, autre profondeur, jamais délavée par du blanc
const TINT = { H: '#DE749B', W: '#DE749B', F: '#2AA6D9', M: '#79CDF0', GF: '#1F6E99', GMp: '#BDEBF9', GMm: '#62B4C0', S: '#2F9165', D: '#58C79A', SS: '#12603F', SD: '#A6E3B5', FB: '#BC5F14', FS: '#EA7B4C', PB: '#7C4322', PS: '#FCC8B4', MB: '#CB7A55', MS: '#FBE7D6', FBS: '#8770CB', PBS: '#BB9CEF', FU: '#5F46A6', PU: '#C9BDF5', FUS: '#A47FC4', PUS: '#DED5F8' };
const colorOf = id => {
  if (id[0] === '#') return { '#fun': '#7C86AE', '#debt': '#BD690D', '#will': '#876FCE', '#heirs': '#369263', '#baby': '#7FCBBF', '#lost': '#8B91AB' }[id] || TONES.icon[0];
  if (id.includes('~')) {   // sous-groupe, nouvel héritier, branche, personne morte ou disparue : une nuance de la même couleur
    const [k, ...parts] = id.split('~'), light = { FB: .1, FS: .1, M: .1, F: .1, PB: .3, PS: .3, MB: .4, MS: .4, o: .5 };
    return parts.reduce((c, v) => /^n\d?$/.test(v) ? mix(c, '#1B2E7C', .26 + .1 * (+v[1] || 1)) : v === 'x' || /^d\d/.test(v) ? mix(c, '#8B91AB', .7) : +v ? mix(c, +v % 2 ? '#46328A' : '#FFFFFF', .34 + .1 * (+v % 3)) : mix(c, '#FFFFFF', light[v] || .22), colorOf(k));
  }
  return TINT[id];
};
const Avatar = (() => {
  const OR = '#D8AC55', OR2 = '#F8E7B4', OR3 = '#8F6420', IV = '#FBF6E9', IV2 = '#DDD2B8', NIGHT = '#0A1036', HAIR = '#2A2026', GREY = '#A9AFBE', SNOW = '#F4F2EC';
  const SKIN = [['#EBBB94', '#C98D64', '#FADFC6'], ['#DDA57A', '#B47A50', '#F0C7A3'], ['#C98F63', '#99653E', '#E0AE85']];
  const P = (d, f, o) => `<path d="${d}" fill="${f}"${o ? ` opacity="${o}"` : ''}/>`, line = (d, c, w = 1.2, o) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o ? ` opacity="${o}"` : ''}/>`;
  const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;

  // ---------- un homme : vêtement, cou, tête, cheveux, barbe, coiffe
  const man = ({ cloth, skin = 0, hair = HAIR, beard = 0, cap = 0, curl = 0, collar = 'sfifa', trim = OR }) => {
    const s = SKIN[skin], deep = mix(cloth, NIGHT, .38), lit = mix(cloth, '#FFFFFF', .2);
    return (collar === 'sfifa' ? P('M13 51C15.500 42 23.500 38.500 32 38.500S48.500 42 51 51L32 60Z', deep) : '')
      + P('M2 68C2.500 54 14 48 25 45l7 7.500L39 45c11 3 22.500 9 23 23Z', cloth)
      + P('M2 68C2.500 54 14 48 25 45l2.300 2.500C17 51.500 10 57 9.500 68Z', lit, .75) + P('M62 68C61.500 54 50 48 39 45l-2.300 2.500C46 52 50.500 58 51 68Z', NIGHT, .2)
      + P('M26.200 35h11.600v9L32 52.200 26.200 44Z', s[1]) + P('M26.200 39.500v4.500L32 52.200 29.200 43Z', s[0])
      + (collar === 'sfifa' ? line('M25 45l7 8.300L39 45', trim, 2) + line('M24.700 44.700l7.300 8.600', OR2, .7, .9) + line('M32 53.300V68', trim, 1.9) + dot(32, 57, 1.5, OR2) + dot(32, 61.300, 1.5, OR2)
        : collar === 'mao' ? P('M25.300 43.300c4 3.600 9.400 3.600 13.400 0l1.300 3.200c-4.600 4.300-11.400 4.300-16 0Z', lit) + line('M32 49.700V68', deep, 1.1) + dot(32, 54, 1, OR2) + dot(32, 58.500, 1, OR2)
        : P('M25 45l7 7.500L39 45l3 1.200L32 60 22 46.200Z', trim) + P('M25 45l7 7.500L32 60 22 46.200Z', '#fff', .3))
      + `<ellipse cx="20.900" cy="27" rx="2.100" ry="3.100" fill="${s[0]}"/><ellipse cx="43.100" cy="27" rx="2.100" ry="3.100" fill="${s[1]}"/>`
      + P('M21 24C21 15 25.500 11 32 11s11 4 11 13c0 8.800-4.300 16.500-11 16.500S21 32.800 21 24Z', `url(#peau-${skin}) ${s[0]}`) + P('M37.500 11.900C41.500 19 40.700 31 32 40.500 38.700 40.500 43 32.800 43 24c0-7-2.300-10.600-5.500-12.100Z', s[1], .38)
      + (cap < 2 ? (curl ? `<g fill="${hair}"><path d="M21.500 23C19.500 14 24 8.500 32 8.500s12.500 5.500 10.500 14.500c-.8-2.600-2-4.300-3.600-5.300-3.800 1.300-10 1.300-13.800 0-1.600 1-2.800 2.700-3.600 5.300Z"/>${[[21.300, 21.500, 2.600], [20.700, 17, 3], [22.500, 12.500, 3.200], [26.300, 9.300, 3.300], [31, 7.900, 3.300], [35.800, 8.300, 3.300], [40, 10.700, 3.300], [42.800, 14.700, 3.200], [43, 19.500, 2.900], [42.600, 22.500, 2.200], [27, 17, 2.300], [32, 17.800, 2.300], [37, 17, 2.300]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>` + line('M22.800 13.500c1.300-2 3-3.300 5-3.900M31 8.700c1.700-.5 3.300-.4 4.800.1', '#fff', 1.200, .2)
        : P('M20.200 25.500C18 13.500 24 7.200 33 7.200c8.600 0 13 6.200 10.800 18.300-.7-3.300-1.800-5.800-3.600-7.500-3.800 1.500-9.700 1.400-13.700-1-2.500 1.700-5.100 4-6.300 8.500Z', hair) + P('M22.800 16.500c1.700-4.700 5.600-7 10.200-7-3.700 1.300-6.500 3.600-7.800 7Z', '#fff', .17)) : '')
      + (beard ? P('M20.600 24.500c0 3.600.2 5.300.8 7.500C22.800 40 26.400 46.300 32 46.300S41.200 40 42.600 32c.6-2.200.8-3.900.8-7.500-1.300 4.800-2.900 7.800-5 8.300-2 .5-4-1-6.400-1s-4.400 1.500-6.400 1c-2.100-.5-3.700-3.500-5-8.300Z', hair) + P('M21.400 32C22.800 40 26.400 46.300 32 46.300c-4-3.500-7-8-8-13.300-1-.9-1.800-2-2.600-3.700Z', '#fff', hair === HAIR ? .1 : .3) + line('M26.800 34.600c2.200 1.500 3.900 1.200 5.200.2 1.300 1 3 1.300 5.200-.2', hair === HAIR ? '#FFFFFF' : NIGHT, 1, hair === HAIR ? .2 : .16) : '')
      + (cap === 1 ? P('M20.200 20.300C20 10.500 25.500 6.300 32 6.300s12 4.200 11.800 14C38.500 17.800 25.500 17.800 20.200 20.300Z', IV) + P('M36.500 7C41 9 43.900 13 43.800 20.300c-2.500-1.100-5-1.700-7.300-2Z', IV2, .8) + P('M20.200 20.500c5.300-2.700 18.300-2.700 23.600 0l-.2-4.300c-5-2.300-18.200-2.300-23.200 0Z', cloth) + line('M22.500 17.700c5.500-1.800 13.500-1.800 19 0', trim, 1.300, 1) + line('M24 13.400c1.400-2.700 4-4.300 7-4.700', '#fff', 1, .9)
        : cap === 2 ? P('M25.500 9.500C26 5.500 28.500 3.600 32.300 3.600s6.500 2 6.700 6Z', cloth) + P('M15.800 23.500C12.800 13 21 6.300 32.300 6.300S51 13 48.200 23.500C43.500 18.300 38 17 32 17s-11.500 1.300-16.200 6.500Z', IV) + P('M38 7C47 9.500 50.300 15.500 48.200 23.500c-2.300-2.600-4.800-4.200-7.500-5.200 1.500-4 .6-8-2.700-11.300Z', IV2, .75)
          + line('M17.300 19.800C22.500 12.800 33 9.300 44 11M18.600 13.800C26 9 36 9.300 46.600 16.300M24.500 9.600C33 10.700 41.500 14.300 46.800 20.300', '#C9BC9C', 1.100) + line('M19 15c3-3.800 7-6 12-6.800', '#fff', 1.200, .9) : '');
  };

  // ---------- une femme : robe, voile drapé, visage, plis, broche
  const woman = ({ cloth, scarf, skin = 0, band, pin = 0, hem = 0, dots = 0, stripe = 0 }) => {
    const s = SKIN[skin], deep = mix(scarf, mix(cloth, NIGHT, .35), .5), lit = mix(scarf, '#FFFFFF', .42);
    return P('M2 68C3 55 15 48.500 32 48.500S61 55 62 68Z', cloth) + P('M62 68C61 55 50 49.300 36 48.600 48 53 53 59 53.500 68Z', NIGHT, .2)
      + P('M32 5.200C19.600 5.200 15 15 15.200 26.500c.2 9-1.700 15-5.600 21.300-2.400 4-2 8.700 1.400 11.500 8 6.400 34 6.400 42 0 3.400-2.800 3.800-7.500 1.400-11.500-3.900-6.300-5.800-12.300-5.600-21.300C49 15 44.400 5.200 32 5.200Z', scarf)
      + P('M39 6.300c6.800 2.800 9.900 10.500 9.800 20.200-.2 9 1.700 15 5.600 21.300 2.400 4 2 8.700-1.400 11.500-2 1.600-5 2.800-8.400 3.600 4-4.400 4.200-9.800 1.200-16C42 39 44.600 33 44.600 25c0-8-1.400-14.500-5.600-18.700Z', deep, .55)
      + P('M24 7.600C17.800 11 15.100 18 15.200 26.500c.1 5-.4 9-1.500 12.700 3.800-6 4.300-11.500 4.500-16.700.2-6 1.800-11 5.800-14.900Z', lit, .7)
      + P('M32 14.300c-6.600 0-9.500 5.500-9.500 12.400 0 7.300 3.800 13 9.500 13s9.500-5.700 9.500-13c0-6.900-2.900-12.400-9.500-12.400Z', `url(#peau-${skin}) ${s[0]}`) + P('M36 14.900c3.700 6.700 2.700 18-4 24.800 5.700 0 9.500-5.700 9.500-13 0-6-2.200-10.400-5.500-11.800Z', s[1], .4)
      + P('M22.700 24C23 17.800 26.300 14.300 32 14.300s9 3.500 9.300 9.700c-1.700-4.200-5-6.300-9.300-6.300s-7.600 2.100-9.300 6.300Z', band || deep)
      + P('M42.300 31c-1.800 9.500-9.500 15-30.500 15.500 4.500 3 10 4 15 3.300C38 48.300 45 42 46.500 34Z', deep, .5) + P('M42.300 31c-2.300 7.700-9 12.700-27 14.300 15.500 1.700 27.500-2 29.800-12.700Z', lit, .55)
      + P('M49.500 40.500c-3.500 9-14 14.800-38.400 13.800 9.400 4.500 21 4.300 28.400.9 6.500-3 10.200-7.200 11.700-11.700Z', deep, .42) + line('M45.500 36.500C41 47 31 51.800 15.500 51.800', lit, .9, .75)
      + (stripe ? line('M11.500 51.500c11 3.500 32 2.500 41-7M10 56c12 4.300 35 3.800 44.500-4', stripe, 1.300, .9) : '')
      + (hem ? line('M10.300 58.500c8 6.500 35.400 6.500 43.400 0', OR, 1.700) + line('M12 59.500c8 5 32 5 40 0', OR2, .6) : '')
      + (dots ? `<g fill="${dots}">${[[20, 14], [26, 9.500], [38, 9.500], [44, 15], [17.500, 22], [46.500, 24], [17, 32], [20, 42], [47, 34], [30, 55], [40, 52], [19, 54]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".95"/>`).join('')}</g>` : '')
      + (pin ? dot(43.500, 33.500, 2.300, OR3) + dot(43.300, 33.200, 1.900, OR) + dot(42.800, 32.600, .8, '#FFFBEA') : '');
  };

  // ---------- les petits : tête ronde, petites épaules
  const boy = ({ cloth, skin = 0, hair = HAIR }) => {
    const s = SKIN[skin], lit = mix(cloth, '#FFFFFF', .22);
    return P('M10 68c.5-11 8-17 17-18.500l5 3.500 5-3.500c9 1.500 16.500 7.500 17 18.500Z', cloth) + P('M10 68c.5-11 8-17 17-18.500l1.700 1.200C21 53 16.500 58.500 16 68Z', lit, .75) + P('M54 68c-.5-11-8-17-17-18.500l-1.700 1.200C42 53.500 45 59 45.300 68Z', NIGHT, .18)
      + P('M27.500 43h9v6.500L32 53.300l-4.500-3.800Z', s[1]) + P('M27 49.500l5 4.300 5-4.300 1.800.5L32 57l-6.800-7Z', IV) + dot(32, 59.500, 1, OR2) + dot(32, 63.500, 1, OR2)
      + `<ellipse cx="18.800" cy="32" rx="2.300" ry="3" fill="${s[0]}"/><ellipse cx="45.200" cy="32" rx="2.300" ry="3" fill="${s[1]}"/>` + P('M19 30c0-10 5.500-15 13-15s13 5 13 15c0 9.500-5.500 16-13 16S19 39.500 19 30Z', `url(#peau-${skin}) ${s[0]}`) + P('M38.500 16c4.500 8 3.500 22-6.500 30 7.500 0 13-6.500 13-16 0-7.500-2.600-12-6.500-14Z', s[1], .35)
      + P('M18.300 31C15.500 18 22.500 11 32.500 11S49 18 45.700 31c-.8-4-2.200-6.700-4.200-8.500-2.500 1-4.500.6-6.200-.9-2.300 2-5.300 2.400-8.300 1.200-.9 1.300-2.400 1.900-4.200 1.700-2.200 1.700-3.600 3.700-4.500 6.500Z', hair) + P('M31 11.200c-.6-2.600.8-4.200 3.600-4.500-1 1.500-.8 3 .8 4.500Z', hair) + P('M21.500 19.500c1.700-4 5.500-6.300 10-6.500-3.300 1.500-5.700 3.700-6.800 6.800Z', '#fff', .17);
  };
  const girl = ({ cloth, scarf, skin = 0, dots = IV }) => {
    const s = SKIN[skin], deep = mix(scarf, mix(cloth, NIGHT, .3), .5), lit = mix(scarf, '#FFFFFF', .5);
    return P('M9 68c.5-12 9-18 23-18s22.500 6 23 18Z', cloth) + P('M55 68c-.5-11-8-16.700-20-17.800C44 54 47 60 47.300 68Z', NIGHT, .18)
      + P('M32 9.500c-12 0-17.300 8.700-17 19.500.2 7.500-.6 12-3 16.500-2 4-.6 8 3 10 9 5 25 5 34 0 3.600-2 5-6 3-10-2.400-4.500-3.200-9-3-16.500.3-10.800-5-19.500-17-19.500Z', scarf) + P('M38.500 10.400C46 12.800 49.300 20 49 29c-.2 7.500.6 12 3 16.500 2 4 .6 8-3 10-2.300 1.300-5 2.200-8 2.900 4-3.800 4.300-8.800 1.700-14.400C41 37.500 44.800 34 44.900 28c0-7.300-1.800-13.300-6.400-17.600Z', deep, .5)
      + P('M24.500 11.500C18 14.800 14.800 21 15 29c.1 4.500-.1 8-.9 11 3-5 3.600-9.700 3.800-14 .3-6.300 2.300-11 6.600-14.500Z', lit, .7)
      + P('M32 18.500c-7.300 0-10.800 5-10.800 11.700 0 7.300 4.300 12.800 10.800 12.800s10.800-5.500 10.800-12.800c0-6.700-3.500-11.700-10.800-11.700Z', `url(#peau-${skin}) ${s[0]}`) + P('M37 19.200c3.700 7 2.500 18-5 23.800 6.500 0 10.800-5.500 10.800-12.800 0-5.700-2.300-9.800-5.800-11Z', s[1], .35)
      + P('M21.300 28.500C21.800 22 25.700 18.500 32 18.500s10.200 3.500 10.700 10c-2-4.500-5.700-6.700-10.700-6.700s-8.700 2.200-10.700 6.700Z', IV, .95)
      + P('M43.200 34.500C41 43 31.500 47.500 14 47.300c10 4 24.500 3.300 31.500-5.300Z', deep, .4) + line('M44 37.500c-3.500 7-11.500 10.800-25 11.500', lit, 1, .8)
      + `<g fill="${dots}">${[[20.500, 17], [27, 12.800], [37, 12.800], [44, 18], [17.700, 25], [46.400, 27], [18, 36], [20, 52], [30, 54.500], [40, 52], [46.500, 46]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1"/>`).join('')}</g>`;
  };

  const draw = {
    H: t => man({ cloth: t[2], beard: 1, skin: 1 }), W: t => woman({ cloth: t[2], scarf: t[0], pin: 1, hem: 1 }),
    F: t => man({ cloth: t[2], beard: 1, hair: GREY, cap: 1 }), M: t => woman({ cloth: t[2], scarf: t[0], band: IV, pin: 1 }),
    GF: t => man({ cloth: t[2], beard: 1, hair: SNOW, cap: 2, skin: 1 }), GMp: t => woman({ cloth: t[2], scarf: '#F7F3E8', band: t[0], stripe: t[0], skin: 1 }), GMm: t => woman({ cloth: mix(t[2], t[0], .3), scarf: mix(t[0], '#FFFFFF', .62), band: IV, hem: 1 }),
    S: t => man({ cloth: t[2], collar: 'mao' }), D: t => woman({ cloth: t[2], scarf: t[0], band: mix(t[0], '#FFFFFF', .55) }),
    SS: t => boy({ cloth: t[0] }), SD: t => girl({ cloth: t[2], scarf: mix(t[0], '#FFFFFF', .36) }),
    FB: t => man({ cloth: t[2], beard: 1 }), FS: t => woman({ cloth: t[2], scarf: '#CF6A3B', band: IV, hem: 1 }),
    PB: t => man({ cloth: t[0], beard: 1, hair: '#5B3A26', skin: 0, collar: 'mao' }), PS: t => woman({ cloth: t[2], scarf: mix(t[0], '#FFFFFF', .45), band: t[2], pin: 1 }),
    MB: t => man({ cloth: mix(t[0], '#FFFFFF', .28), hair: '#5B3A26', collar: 'open', trim: IV, skin: 1 }), MS: t => woman({ cloth: t[0], scarf: '#F6E9D6', band: t[0], stripe: t[0], skin: 1 }),
    FBS: t => man({ cloth: t[2], curl: 1, collar: 'mao', skin: 1 }), PBS: t => man({ cloth: t[0], hair: '#5B3A26', collar: 'open', trim: IV }),
    FU: t => man({ cloth: t[2], beard: 1, cap: 1, skin: 1 }), PU: t => man({ cloth: t[0], beard: 1, cap: 1, hair: GREY }),
    FUS: t => man({ cloth: t[2], beard: 1, hair: '#5B3A26', collar: 'mao' }), PUS: t => man({ cloth: mix(t[0], '#FFFFFF', .2), curl: 1, collar: 'open', trim: IV, skin: 2 }),
  };

  // ---------- les objets : lapis, or et ivoire
  const B = '#22388F', B2 = '#142158', B3 = '#5A72C6', RED = '#A83252';
  const bust = (x, y, k, c, skin = 0) => `<g transform="translate(${x} ${y}) scale(${k})">${P('M-13 20C-13 9-7 5 0 5S13 9 13 20Z', c) + P('M13 20C13 9 7 5 1 5 6 9 7.500 14 7.500 20Z', NIGHT, .22)}<circle cy="-4" r="7.500" fill="${SKIN[skin][0]}"/>${P('M2-11.200C6-7-.5 2 0 3.500A7.500 7.500 0 0 0 7.500-4 7.500 7.500 0 0 0 2-11.200Z', SKIN[skin][1], .5)}</g>`;
  const coin = (x, y, r = 5) => `<ellipse cx="${x}" cy="${y + r * .32}" rx="${r}" ry="${r * .5}" fill="${OR3}"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .5}" fill="${OR}"/><ellipse cx="${x}" cy="${y}" rx="${r * .66}" ry="${r * .3}" fill="${OR2}"/>`;
  const paper = (d, fold) => P(d, IV) + line(d, '#C4B48F', 1) + (fold ? P(fold, IV2) : '');
  const hoop = (x, y, r, c = OR, a = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${OR3}" stroke-width="4.600"${a}/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="3"${a}/><path d="M${x - r * .7} ${y - r * .7}A${r} ${r} 0 0 1 ${x} ${y - r}" fill="none" stroke="#FFF7DA" stroke-width="1.300" stroke-linecap="round"/>`;
  const icons = {
    '#fun': P('M9 53h46v3.500H9Z', '#8E9A6B') + P('M19 53V27C19 17.500 24.500 12 32 12s13 5.500 13 15v26Z', '#E9E2D2') + P('M37 13c5 2 8 6.700 8 14v26h-7.500V27c0-6 .5-10.500-.5-14Z', '#B9AE98') + line('M24 53V28c0-7 3-11 8-11s8 4 8 11v25', '#A79C84', 1.100) + line('M32 26.500v9M27.800 31h8.400', 'none') + line('M27.500 31.500h9M27.500 36h9M29 40.500h6', '#8C8169', 1.400) + line('M13 53c0-5-2-8-4.500-9.500M13 53c-.5-6 1-10 3.500-12.500M13 53c-2.500-3-5.500-3.500-8-3', '#3B7A4F', 1.700) + line('M51 53c0-4.500 1.500-7.500 4-9M51 53c.3-5-.8-8.500-2.800-10.700', '#3B7A4F', 1.700),
    '#debt': paper('M14 10h25v36.500l-4.200-3-4.100 3-4.200-3-4.200 3-4.100-3-4.200 3Z') + line('M19.500 18h14M19.500 24h14M19.500 30h8', B, 1.700) + line('M19.500 36h5', RED, 1.700) + coin(44, 50, 8) + coin(44, 46, 8) + coin(44, 42, 8) + coin(32, 52, 7),
    '#will': paper('M16 13h28c3 0 4.500 2 4.500 4.500S47 22 44 22v26.500H20V19c0-3.500-1.500-6-4-6Z') + P('M16 13c-3 0-4.500 2.300-4.500 4.700S13 22 16 22h4v-3c0-3.500-1.500-6-4-6Z', IV2) + P('M20 48.500c-3.500 0-5-2-5-4.500h24.500c0 3 1.500 4.500 4.500 4.500Z', IV2) + line('M25 24h14M25 29.500h14M25 35h8', B, 1.700) + dot(38.500, 44, 6.300, mix(RED, NIGHT, .3)) + dot(38, 43.500, 5.300, RED) + `<path d="M38 39.800l1.100 2.300 2.500.4-1.800 1.700.4 2.500-2.200-1.200-2.200 1.200.4-2.500-1.800-1.700 2.500-.4Z" fill="${OR2}"/>`,
    '#heirs': bust(15, 33, .9, TONES.up[2]) + bust(49, 33, .9, TONES.side[2], 1) + bust(32, 33, 1.35, TONES.down[2]),
    '#adopt': bust(23, 32, 1.25, B) + bust(46, 42, .85, TONES.down[0]) + line('M29 17.500C37 11 47 15.500 48.500 27', OR3, 1.900).replace('/>', ' stroke-dasharray=".1 4.200"/>'),
    '#step': bust(21, 33, 1.15, TONES.spouse[2]) + bust(44, 35, 1.050, TONES.down[2], 1) + line('M32 14v38', OR3, 1.900).replace('/>', ' stroke-dasharray=".1 4.600"/>'),
    '#inlaw': hoop(25, 34, 11) + hoop(39, 34, 11, '#CFD5E6') + `<path d="M31.300 25.200A11 11 0 0 1 36 34" fill="none" stroke="${OR}" stroke-width="3.200"/>` + P('M39 14.500l3.600 4-3.600 5-3.600-5Z', '#9FD4EE') + P('M39 14.500l3.600 4H39Z', '#fff', .7),
    '#ex': hoop(19, 34, 9.500) + hoop(45, 34, 9.500, '#CFD5E6') + line('M34.500 12l-4.500 11.500 5 6-6.500 8 3.500 5-3 10', RED, 2),
    '#harm': `<circle cx="32" cy="32" r="18" fill="${mix(RED, NIGHT, .25)}"/><circle cx="31.500" cy="31.300" r="17" fill="${RED}"/><path d="M19 22A16 16 0 0 1 32 15.500" fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round" opacity=".5"/>` + line('M32 22v13', IV, 4.200) + dot(32, 42, 2.400, IV),
    '#faith': `<circle cx="19" cy="32" r="11.500" fill="${B}"/><circle cx="45" cy="32" r="11.500" fill="${TONES.side[0]}"/>` + P('M19 20.500a11.500 11.500 0 0 1 0 23c5-5 5-18 0-23Z', NIGHT, .25) + P('M45 20.500a11.500 11.500 0 0 1 0 23c5-5 5-18 0-23Z', NIGHT, .2) + `<path d="M19 25.500l1.900 2.400 3-.4-.4 3 2.400 1.900-2.400 1.900.4 3-3-.4-1.900 2.400-1.900-2.400-3 .4.4-3-2.400-1.900 2.400-1.900-.4-3 3 .4Z" fill="${OR2}"/><path d="M45 25l7 7-7 7-7-7Z" fill="${IV}"/>` + line('M32 13v38', OR3, 2).replace('/>', ' stroke-dasharray=".1 4.800"/>'),
    '#baby': P('M32 7.500C43.500 7.500 50 16 50 26.500 50 43 41 58.500 32 58.500S14 43 14 26.500C14 16 20.500 7.500 32 7.500Z', '#7FCBBF') + P('M38 8.300c8 2.200 12 9.500 12 18.200C50 43 41 58.500 32 58.500c9-9 11.500-19 11-31-.3-8-1.500-14.500-5-19.200Z', '#2F8B82', .55) + P('M24.500 9.500C17.500 12.300 14 18.700 14 26.500c0 5.500 1 11 2.900 15.800C16 30 17 17.500 24.500 9.500Z', '#D8F2EC', .8)
      + `<circle cx="32" cy="25" r="10.800" fill="${IV}"/><circle cx="32" cy="25.600" r="9.300" fill="${SKIN[0][0]}"/>` + P('M35 16.800c4 5 3 13.500-3 18.100a9.300 9.300 0 0 0 3-18.100Z', SKIN[0][1], .4) + P('M29.500 17c1-2 3.500-2.200 4.700-.8-1 .9-1.200 1.900-.6 3-1.700.3-3.300-.5-4.100-2.200Z', '#5B3A26')
      + P('M15.300 36c9 7.500 24.400 7.500 33.400 0-.5 2.300-1.200 4.500-2 6.500-8.500 5.500-20.900 5.500-29.400 0-.8-2-1.500-4.200-2-6.500Z', '#2F8B82', .5) + line('M15.500 36.500c9 7.300 24 7.300 33 0', IV, 1.300) + line('M20 48.500c7.500 4 16.500 4 24 0', IV, 1.200, .9) + `<path d="M32 42.500l1 1.300 1.700-.2-.2 1.700 1.300 1-1.300 1 .2 1.700-1.700-.2-1 1.300-1-1.300-1.700.2.2-1.700-1.300-1 1.300-1-.2-1.700 1.700.2Z" fill="${OR2}"/>`,
    '#lost': P('M12 56c0-11 8-17 20-17s20 6 20 17Z', '#C9CCDA') + `<circle cx="32" cy="24" r="12" fill="#C9CCDA"/>` + line('M12 56c0-11 8-17 20-17s20 6 20 17', '#6D7596', 1.800).replace('/>', ' stroke-dasharray="3.500 4"/>') + `<circle cx="32" cy="24" r="12" fill="none" stroke="#6D7596" stroke-width="1.800" stroke-dasharray="3.500 4"/>` + line('M28.200 20.800a4 4 0 1 1 5.600 3.800c-1.300.6-1.800 1.500-1.800 3', B, 2.700) + dot(32, 31.500, 1.700, B),
    '#treasury': P('M10 52h44v4H10Z', B2) + P('M14 48h36v4H14Z', B) + [17, 25.300, 35.300, 43.500].map(x => P(`M${x} 29h3.600v19H${x}Z`, IV) + P(`M${x + 2.200} 29h1.400v19h-1.400Z`, IV2)).join('') + P('M13 25h38v4.500H13Z', OR) + P('M13 27.500h38v2H13Z', OR3, .6) + P('M17 25C17 15 23 10.500 32 9c9 1.500 15 6 15 16Z', B) + P('M34 9.300C42 11 47 15.500 47 25h-8c0-7-1.500-12-5-15.700Z', B2, .8) + line('M21 21.500c.8-5 4-7.700 8.500-9', B3, 1.500) + line('M32 9V5', OR, 1.700) + dot(32, 4.800, 1.700, OR2) + coin(32, 43, 5.500) + coin(32, 40.500, 5.500),
  };
  // pour la liste des leçons : deux personnes, un proche derrière un voile, les livres des quatre écoles
  icons['#pair'] = `<g transform="translate(-9.500 7) scale(.9)">${draw.S(TONES.down)}</g><g transform="translate(17 12) scale(.84)">${draw.D(TONES.down)}</g>`;
  icons['#veil'] = draw.FB(TONES.side) + P('M27 11h34v47c-3 1.500-5-.5-7.500 0s-4 1.800-7 .5-4.500-1-7-.3S31.500 60 28 58.500C31 44 30.500 26 27 11Z', IV) + [[32, 36], [41, 45], [50, 53.500]].map(([x, y]) => P(`M${x} 11h${y - x}c1 16 1.500 32 1 47.500-1.500.8-3 .6-4.500 0C${x + 1.500} 43 ${x + 1} 27 ${x} 11Z`, '#C9BC9C', .75)).join('') + line('M4 10.500h56', OR3, 4) + line('M4 9.800h56', OR, 2.400) + line('M6 9.200h50', '#FFF7DA', .8);
  icons['#books'] = [[13, 9.500, 34, '#8C2C56'], [23.500, 8.500, 29, '#1C6B4C'], [33, 10, 37, '#2F4AA9'], [44, 8.500, 31, '#9A560E']].map(([x, w, h, c]) => `<rect x="${x}" y="${51 - h}" width="${w}" height="${h}" rx="1.400" fill="${c}"/><rect x="${x + .8}" y="${51.800 - h}" width="1.800" height="${h - 1.600}" fill="#fff" opacity=".22"/><rect x="${x + w * .66}" y="${51 - h}" width="${w * .34}" height="${h}" rx="1.400" fill="${NIGHT}" opacity=".28"/>${[4, 6, h - 6].map(z => `<rect x="${x}" y="${51 - h + z}" width="${w}" height=".9" fill="${OR}"/>`).join('')}<path d="M${x + w / 2} ${51 - h / 2 - 3.600}l2 3.600-2 3.600-2-3.600Z" fill="${OR2}"/>`).join('') + P('M8 51h48v3.500H8Z', '#8A5226') + P('M8 51h48v1.200H8Z', '#D79A58');
  // les dégradés de fond sont partagés : voir Avatar.defs
  const show = id => {
    id = id.split('~')[0]; const g = id[0] === '#' ? 'icon' : FAMILY[id], t = TONES[g];
    return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="url(#fond-${g}) ${t[1]}"/><g clip-path="url(#rond)">${id[0] === '#' ? icons[id] || '' : P('M12 64V31C12 17 20 7 32 7s20 10 20 24v33Z', '#fff', .34) + draw[id](t)}</g><circle cx="32" cy="32" r="31.300" fill="none" stroke="${NIGHT}" stroke-opacity=".14" stroke-width="1.400"/></svg>`;
  };
  show.defs = SKIN.map((s, i) => `<radialGradient id="peau-${i}" cx=".3" cy=".38" r=".75"><stop offset="0" stop-color="${s[2]}"/><stop offset=".55" stop-color="${s[0]}"/><stop offset="1" stop-color="${mix(s[0], s[1], .55)}"/></radialGradient>`).join('') + `<clipPath id="rond"><circle cx="32" cy="32" r="32"/></clipPath>` + Object.entries(TONES).map(([k, t]) => `<radialGradient id="fond-${k}" cx=".34" cy=".24" r=".95"><stop offset="0" stop-color="${mix(t[1], '#FFFFFF', .7)}"/><stop offset=".62" stop-color="${t[1]}"/><stop offset="1" stop-color="${mix(t[1], t[0], .5)}"/></radialGradient>`).join('');
  return show;
})();

/* ============================================================
   LA SCÈNE : la famille autour de la rosace de 24 pièces.
   La rosace est une « shamsa », le soleil d'or des manuscrits :
   alvéoles de feuille d'or en relief, émail de couleur pour chaque part.
   setFamily(rangées, nombres) place les personnes,
   apply(état, animer) fait bouger pièces, voiles et parts.
   ============================================================ */
const GOLD = '#DCB55F', WIRE = '#F6E5B2', LIGHT = -2.2;   // feuille d'or, filet d'or, lumière en haut à gauche
const TAU = Math.PI * 2, NS = 'http://www.w3.org/2000/svg';
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// ---------- la géométrie, sans écran
const Shamsa = (() => {
  const P = (r, t) => (Math.cos(t) * r).toFixed(2) + ' ' + (Math.sin(t) * r).toFixed(2), angle = (i, t, deg) => -TAU / 4 + (i + t) * deg / 360 * TAU;
  // bord d'une alvéole : épaules rondes, pointe en accolade
  const rim = t => { const u = 1 - Math.abs(2 * t - 1); return 24.500 + 11.500 * Math.sqrt(1 - (1 - u) ** 2) + 8 * u ** 6; };
  // une tranche [a,b] de la pièce i ; deg = largeur d'une pièce
  const kept = new Map();   // pièces entières et demi-pièces : calculées une seule fois
  function cell(i, a, b, deg, lift = 0, size = 1) {
    if (lift || size !== 1 || a % .5 || b % .5 || Math.abs(360 / deg - Math.round(360 / deg)) > 1e-9) return shape(i, a, b, deg, lift, size);
    const key = i + '|' + a + '|' + b + '|' + Math.round(360 / deg); let d = kept.get(key); if (d === undefined) kept.set(key, d = shape(i, a, b, deg, 0, 1)); return d;
  }
  function shape(i, a, b, deg, lift, size) {
    const g = .28 / deg, A = Math.max(a, g), B = Math.min(b, 1 - g); if (B - A < .004) return '';
    const p = [], r0 = 54 + lift, at = t => p.push(P(r0 + rim(t) * size, angle(i, t, deg)));
    for (let j = 0; j <= 4; j++) p.push(P(r0, angle(i, A + (B - A) * j / 4, deg)));
    let was = 2; for (let j = 0; j <= 16; j++) { const t = B - (B - A) * (1 - Math.cos(Math.PI * j / 16)) / 2; if (was > .5 && t < .5 && j) at(.5); at(t); was = t; }
    return 'M' + p.join('L') + 'Z';
  }
  // éclat d'une facette : côté de l'arête (-1, 1) et pente vers l'extérieur
  const shine = (t, side, phi) => .76 * Math.cos(t + side * TAU / 4 - phi) + .36 * Math.cos(t - phi);
  const tint = (s, gold) => s > 0 ? [gold ? '#FFF1B8' : '#FFFFFF', ((gold ? .72 : .36) * s).toFixed(3)] : [gold ? '#5A2E04' : '#0C0A33', ((gold ? -.56 : -.4) * s).toFixed(3)];
  const rays = (n, deg, size = 1) => { let a = '', b = ''; for (let i = 0; i < n - .01; i++) { const t = angle(i, .5, deg), long = i % 2 ? 105.500 : 110, s = typeof size === 'function' ? size(i) : size; if (s <= 0) continue; a += `M${P(99, t)}L${P(99 + (long - 99) * s, t)}`; b += `M${P(99 + (long - 96.800) * s, t)}h.01`; } return [a, b]; };
  const heart = `<circle r="65" fill="none" stroke="url(#creux)" stroke-width="24"/><circle r="52" fill="#14215F"/><circle r="54" fill="none" stroke="url(#or) ${GOLD}" stroke-width="1.100"/><circle r="51.700" fill="none" stroke="${WIRE}" stroke-width="1.700" stroke-linecap="round" stroke-dasharray=".01 1" pathLength="48"/><circle r="48" fill="url(#ivoire) #FBF6E9"/><circle r="48.300" fill="none" stroke="url(#or) ${GOLD}" stroke-width="2.200"/>`;
  // cœur des petites rosaces : étoile d'or sur lapis, comme le logo
  const khatam = (R, c) => `<path fill="${c}" d="M${Array.from({ length: 16 }, (_, k) => P(k % 2 ? R * .7654 : R, -TAU / 4 + k * TAU / 16)).join('L')}Z"/>`;
  const star = `<circle r="65" fill="none" stroke="url(#creux)" stroke-width="24"/><circle r="54" fill="#16246C"/><circle r="52.500" fill="none" stroke="${WIRE}" stroke-width="3.400"/>${khatam(33, GOLD)}${khatam(23, '#FBF0CC')}`;
  // petite rosace immobile : le partage d'une famille, comme un sceau
  function seal(parts, total = 24) {
    const deg = 360 / total, hi = [], lo = []; let u = 0, out = '';   // deux tracés suffisent pour le relief
    const put = (a, b, c) => { for (let i = Math.floor(a + 1e-6); i < b - 1e-6; i++) { const d = cell(i, Math.max(a - i, 0), Math.min(b - i, 1), deg); if (d) out += `<path d="${d}" fill="${c}"/>`; } };
    for (const [n, c] of parts) { put(u, u + n, c); u += n; } if (total - u > 1e-6) put(u, total, GOLD);
    for (let i = 0; i < total - .01; i++) for (const side of [-1, 1]) (shine(angle(i, .5, deg), side, LIGHT) > 0 ? hi : lo).push(cell(i, side < 0 ? 0 : .5, side < 0 ? .5 : 1, deg));
    const [a, b] = rays(total, deg);
    return `<svg class="seal" viewBox="-114 -114 228 228" aria-hidden="true"><path d="${a}" stroke="${GOLD}" stroke-width="1.400"/><path d="${b}" stroke="${GOLD}" stroke-width="3.400" stroke-linecap="round"/><g stroke="${WIRE}" stroke-width="1.100">${out}</g><path d="${hi.join('')}" fill="#FFF8E0" fill-opacity=".3"/><path d="${lo.join('')}" fill="#160A2C" fill-opacity=".2"/>${star}</svg>`;
  }
  const defs = `<radialGradient id="creux" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="77"><stop offset=".69" stop-color="#1B0A1C" stop-opacity=".62"/><stop offset=".8" stop-color="#1B0A1C" stop-opacity=".2"/><stop offset="1" stop-color="#1B0A1C" stop-opacity="0"/></radialGradient><linearGradient id="or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3CB"/><stop offset=".3" stop-color="#E4BF6A"/><stop offset=".52" stop-color="#A87829"/><stop offset=".72" stop-color="#F3DB9A"/><stop offset="1" stop-color="#9A6C22"/></linearGradient><radialGradient id="ivoire" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#FFFEFA"/><stop offset=".6" stop-color="#FCF7EA"/><stop offset="1" stop-color="#EADFC4"/></radialGradient>`;
  return { cell, angle, shine, tint, rays, heart, seal, defs };
})();

// ---------- la rosace animée
class Rosette {
  constructor(svg) {
    const layer = (html = '') => { const g = document.createElementNS(NS, 'g'); g.innerHTML = html; svg.appendChild(g); return g; };
    this.svg = svg; this.light = LIGHT; this.key = '';
    this.sun = layer('<circle class="orbe" r="102.500" pathLength="1"/><path class="ray"/><path class="bud"/>'); this.colors = layer(); this.relief = layer(); layer(Shamsa.heart); this.extra = layer();
    this.pool = new Map([[this.colors, []], [this.extra, []]]); this.facets = [];
    this.cur = { segs: [], deg: 15, n: 24, lift: 1, reveal: 24 };
    this.draw(this.cur);
  }
  fill(g, parts) {
    const pool = this.pool.get(g); while (pool.length < parts.length) { const e = document.createElementNS(NS, 'path'); g.appendChild(e); pool.push({ e, on: true }); }
    // seul ce qui change est réécrit
    pool.forEach((x, k) => { const p = parts[k], on = !!p; if (x.on !== on) x.e.style.display = (x.on = on) ? '' : 'none'; if (!on) return; if (x.d !== p[0]) x.e.setAttribute('d', x.d = p[0]); if (x.c !== p[1]) x.e.setAttribute('fill', x.c = p[1]); });
  }
  draw(s) {
    const base = [], over = [], tot = s.segs.reduce((m, x) => Math.max(m, x.b), 0), size = i => Math.max(0, Math.min(1, s.reveal - i)), n = Math.round(360 / s.deg * 1000) / 1000;
    const add = (i, a, b, c) => { const z = size(i); if (!z) return; const up = (i + .01) * s.deg >= 360, d = Shamsa.cell(i, a, b, s.deg, up ? 24 * s.lift : 0, z); if (d) (up ? over : base).push([d, c]); };
    for (const x of s.segs) for (let i = Math.floor(x.a + 1e-6); i < x.b - 1e-6; i++) add(i, Math.max(x.a - i, 0), Math.min(x.b - i, 1), x.c);
    for (let i = Math.floor(tot + 1e-6); i < n - 1e-6; i++) add(i, Math.max(tot - i, 0), Math.min(n - i, 1), GOLD);
    this.fill(this.colors, base); this.fill(this.extra, over); this.sun.classList.toggle('hid', over.length > 0);
    // le relief ne dépend que du nombre de pièces : il n'est refait que s'il change
    const key = s.deg.toFixed(3) + '|' + Math.min(99, s.reveal), gold = (i, side) => i + (side < 0 ? .25 : .75) > tot;
    if (key === this.key) { let hit = false; for (const f of this.facets) { const g = gold(f.i, f.side); if (f.on && g !== f.gold) { f.gold = g; hit = true; } } if (hit) this.shine(this.light); return; }
    this.key = key; let k = 0;
    for (let i = 0; i < n - 1e-6; i++) for (const side of [-1, 1]) {
      const a = side < 0 ? 0 : .5, d = Shamsa.cell(i, a, Math.min(a + .5, n - i), s.deg, 0, size(i)); if (!d || !size(i)) continue;
      let f = this.facets[k]; if (!f) { f = this.facets[k] = { e: document.createElementNS(NS, 'path') }; this.relief.appendChild(f.e); }
      f.t = Shamsa.angle(i, .5, s.deg); f.i = i; f.side = side; f.gold = gold(i, side); f.on = true; f.e.style.display = ''; f.e.setAttribute('d', d); k++;
    }
    for (; k < this.facets.length; k++) { this.facets[k].on = false; this.facets[k].e.style.display = 'none'; }
    const [a, b] = Shamsa.rays(n, s.deg, size); this.sun.children[1].setAttribute('d', a); this.sun.children[2].setAttribute('d', b); this.shine(this.light);
  }
  // l'or et l'émail prennent la lumière : elle vient de l'angle phi
  shine(phi) { this.light = phi; for (const f of this.facets) { if (!f.on) continue; const [c, o] = Shamsa.tint(Shamsa.shine(f.t, f.side, phi), f.gold); if (c !== f.c) f.e.setAttribute('fill', f.c = c); f.e.setAttribute('fill-opacity', o); } }
  // un reflet passe sur l'or, puis la lumière revient à sa place
  gleam(turn, ms) {
    cancelAnimationFrame(this.lf); this.aim = null; const t0 = performance.now(), from = this.light - LIGHT + turn;
    const step = now => { const k = Math.min(1, (now - t0) / ms); this.shine(LIGHT + from * (1 - k) ** 3); if (k < 1) this.lf = requestAnimationFrame(step); }; this.lf = requestAnimationFrame(step);
  }
  // à la souris : la lumière suit le pointeur
  follow(phi) {
    const busy = this.aim !== null && this.aim !== undefined; this.aim = phi; if (busy) return; cancelAnimationFrame(this.lf);
    const step = () => { if (this.aim === null) return; const d = Math.atan2(Math.sin(this.aim - this.light), Math.cos(this.aim - this.light)); if (Math.abs(d) < .01) { this.aim = null; return; } this.shine(this.light + d * .12); this.lf = requestAnimationFrame(step); }; this.lf = requestAnimationFrame(step);
  }
  target(claims, cut, total) {
    let u = 0; const segs = claims.filter(c => c.u > 1e-9).map(c => { const a = u; u += c.u; return { id: c.id, a, b: u, c: c.id === '*' ? '#FBF3DC' : colorOf(c.id) }; });
    return { segs, deg: cut ? 360 / total : 15, lift: cut ? 0 : 1, reveal: 99 };
  }
  to(t, ms) {
    cancelAnimationFrame(this.raf);
    if (!ms) { this.cur = t; this.draw(t); return; }
    const f = { ...this.cur, reveal: Math.min(this.cur.reveal, 99) }, ids = [...new Set([...t.segs.map(s => s.id), ...f.segs.map(s => s.id)])];
    const pos = (list, id, other) => { const s = list.find(x => x.id === id); if (s) return s; const o = other.find(x => x.id === id); const end = list.reduce((m, x) => Math.max(m, x.b), 0); return { a: Math.min(o.a, end), b: Math.min(o.a, end), c: o.c }; };
    const t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / ms), e = ease(k), L = (a, b) => a + (b - a) * e;
      const segs = ids.map(id => { const x = pos(f.segs, id, t.segs), y = pos(t.segs, id, f.segs); return { id, a: L(x.a, y.a), b: L(x.b, y.b), c: y.c }; }).sort((p, q) => p.a - q.a || p.b - q.b);
      this.cur = k < 1 ? { segs, deg: L(f.deg, t.deg), lift: L(f.lift, t.lift), reveal: 99 } : t;
      this.draw(this.cur); if (k < 1) this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
  bloom(ms = 1100) {
    cancelAnimationFrame(this.raf); const t0 = performance.now(), base = { segs: [], deg: 15, lift: 1 }; this.gleam(-4.2, ms + 900);
    const step = now => { const k = Math.min(1, (now - t0) / ms); this.cur = { ...base, reveal: k * 25 }; this.draw(this.cur); if (k < 1) this.raf = requestAnimationFrame(step); };
    this.raf = requestAnimationFrame(step);
  }
  // centre d'une tranche, en fraction du rayon, pour faire partir les pièces
  spot(u, deg) { const t = -TAU / 4 + u * deg / 360 * TAU; return [Math.cos(t) * .74, Math.sin(t) * .74]; }
}

// ---------- la scène complète
class Stage {
  constructor(el, { onTap } = {}) {
    this.el = el; this.onTap = onTap; this.nodes = {}; this.rows = []; this.counts = {}; this.notes = {}; this.snap = null;
    el.innerHTML = '<svg class="links" aria-hidden="true"></svg><div class="ros"><svg viewBox="-130 -130 260 260" aria-hidden="true"></svg><div class="mid"><b></b><span></span></div></div><div class="flies" aria-hidden="true"></div>';
    this.links = el.querySelector('.links'); this.ros = el.querySelector('.ros'); this.mid = el.querySelector('.mid'); this.flies = el.querySelector('.flies');
    this.rosette = new Rosette(this.ros.querySelector('svg'));
    this.ro = new ResizeObserver(() => { if (Math.abs(el.clientWidth - (this.w || 0)) > 1) { this.layout(); this.apply(this.snap, false); } });
    this.ro.observe(el);
    // à la souris, l'or suit la lumière du pointeur
    el.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const b = el.getBoundingClientRect(); this.rosette.follow(Math.atan2(e.clientY - b.top - this.cy, e.clientX - b.left - this.cx)); });
    el.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') this.rosette.follow(LIGHT); });
  }
  // rangées d'une famille calculée
  static rowsFor(c, width) {
    const pick = ks => ks.filter(k => c[k] > 0), max = Math.max(3, Math.min(7, Math.floor((width - 12) / 88)));
    const gp = pick(['GMp', 'GF', 'GMm']), par = pick(['F', 'M']), sib = pick(['FB', 'FS', 'PB', 'PS', 'MB', 'MS']), nep = pick(['FBS', 'PBS']), unc = pick(['FU', 'PU', 'FUS', 'PUS']);
    const kids = pick(['S', 'D']), gk = pick(['SS', 'SD']), sp = pick(['H', 'W']);
    const rows = [], side = [...sib, ...nep];
    let top = [...unc];
    if (gp.length) { if (gp.length + top.length <= max) { rows.push([...gp, ...top]); top = []; } else rows.push(gp); }
    if (top.length && par.length + top.length <= max) { rows.push([...par, ...top]); top = []; }
    else { if (top.length) rows.push(top); if (par.length) rows.push(par); }
    const left = side.length === 1 ? side : [];
    if (side.length > 1) for (let i = 0; i < side.length; i += max) rows.push(side.slice(i, i + max));
    rows.push([...left, '@', ...sp]);
    if (kids.length + gk.length <= max && kids.length + gk.length) rows.push([...kids, ...gk]); else { if (kids.length) rows.push(kids); if (gk.length) rows.push(gk); }
    return rows;
  }
  setFamily(rows, counts, L, notes = {}, enter = true) {
    this.rows = rows; this.counts = counts; this.notes = notes; this.L = L;
    const ids = rows.flat().filter(k => k !== '@');
    for (const id of Object.keys(this.nodes)) if (!ids.includes(id)) { const n = this.nodes[id]; delete this.nodes[id]; n.classList.add('leave'); setTimeout(() => n.remove(), 320); }
    ids.forEach((id, i) => {
      let n = this.nodes[id];
      if (!n) {
        n = document.createElement(id[0] === '#' ? 'div' : 'button'); n.className = 'node' + (enter ? ' enter' : ''); if (n.tagName === 'BUTTON') n.type = 'button';
        n.style.setProperty('--i', i); n.style.setProperty('--c', colorOf(id));
        n.innerHTML = `<span class="face">${Avatar(id)}<svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30"/><circle class="v" cx="32" cy="32" r="30" pathLength="100" stroke="url(#or) #DCB55F"/></svg><i class="veil"></i></span><span class="num"></span><span class="pill"></span><span class="name"></span><span class="sub"></span>`;
        if (id[0] !== '#') n.addEventListener('click', () => this.onTap && this.onTap(id));
        this.el.insertBefore(n, this.flies); this.nodes[id] = n;
      }
      const h = id === '#baby' ? [L.sp.baby, ''] : id[0] === '#' ? [L.icons[id], ''] : L.heirs[id.split('~')[0]];
      const nm = n.querySelector('.name'); nm.textContent = h[0]; nm.classList.toggle('lng', Math.max(...h[0].split(/[\s-]/).map(w => w.length)) > 10);
      n.querySelector('.sub').textContent = notes[id] ? L.notes[notes[id]] || notes[id] : h[1];
      const c = counts[id] || 1, b = n.querySelector('.num'); b.textContent = c > 1 ? '×' + c : ''; b.hidden = c < 2;
    });
    this.layout();
  }
  layout() {
    const W = this.w = this.el.clientWidth; if (!W || !this.rows.length) return;
    const wide = W > 560, rtl = this.L && this.L.dir === 'rtl', tall = innerHeight;
    // [rayon de la rosace, portrait] ; sur grand écran, on prend la plus grande taille qui tient dans la fenêtre
    const sizes = wide ? [[140, 78], [126, 72], [112, 66], [100, 60]].slice(tall > 1000 ? 0 : tall > 870 ? 1 : tall > 800 ? 2 : 3) : [W < 350 ? [68, 52] : [80, 56]];
    let y, pos, foot, R, face, size = 0;
    for (; ; size++) {
      [R, face] = sizes[size]; this.R = R; this.el.style.setProperty('--face', face + 'px'); const half = W / 2 - R;
      // d'abord les largeurs : la hauteur d'une rangée dépend du nombre de lignes de ses étiquettes
      for (const row of this.rows) { const w = row.includes('@') ? Math.min(wide ? 116 : 100, half - 8) : Math.min(wide ? 132 : 100, (W - 12) / row.length) - 4; for (const k of row) if (k !== '@') { const n = this.nodes[k]; n.style.setProperty('--w', w + 'px'); n.classList.toggle('tight', w < 100); } }
      y = 14; pos = {}; foot = {}; const air = wide ? 18 : 9;
      for (const row of this.rows) {
        if (row.includes('@')) {
          const l = row.slice(0, row.indexOf('@')), r = row.slice(row.indexOf('@') + 1), h = R * 2 + (wide ? 34 : 22), cy = y + h / 2;
          this.cx = W / 2; this.cy = cy; const gap = Math.min(face / 2 + 50, half / 2);
          l.forEach((k, i) => pos[k] = [W / 2 - R - gap - i * (face + 26), cy - 12]); r.forEach((k, i) => pos[k] = [W / 2 + R + gap + i * (face + 26), cy - 12]);
          y = Math.max(y + h + 4, ...[...l, ...r].map(k => cy - 12 - face / 2 + this.nodes[k].offsetHeight + 8));   // étiquette longue : la rangée grandit
        } else {
          const n = row.length, cell = Math.min(wide ? 132 : 100, (W - 12) / n), x0 = W / 2 - cell * (n - 1) / 2;
          row.forEach((k, i) => pos[k] = [x0 + i * cell, y + face / 2]);
          row.forEach(k => { foot[k] = y + this.nodes[k].offsetHeight + 1; });
          y += Math.max(...row.map(k => this.nodes[k].offsetHeight)) + air;
        }
      }
      if (size >= sizes.length - 1 || y < tall - 372) break;
    }
    if (rtl) for (const k in pos) pos[k][0] = W - pos[k][0];
    this.pos = pos; this.h = y + 2; this.el.style.height = this.h + 'px';
    this.ros.style.cssText = `left:${this.cx}px;top:${this.cy}px;width:${R * 2}px;height:${R * 2}px;--r:${R}px`;
    for (const k in pos) { const n = this.nodes[k]; if (n) { n.style.left = pos[k][0] + 'px'; n.style.top = pos[k][1] + 'px'; } }
    this.links.setAttribute('viewBox', `0 0 ${W} ${this.h}`);
    const tip = k => { const [x, py] = pos[k]; return Math.abs(py - this.cy) < 40 ? [x, py] : py < this.cy ? [x, foot[k]] : [x, py - face / 2]; };
    this.links.innerHTML = Object.keys(pos).map(k => `<path data-k="${k}" d="${this.curve([this.cx, this.cy], tip(k))}"/>`).join('') + Object.keys(pos).map(k => `<circle cx="${pos[k][0]}" cy="${pos[k][1]}" r="${face / 2 + 5}"/>`).join('') + '<g class="cuts"></g>';
  }
  curve(a, b) { const m = (a[1] + b[1]) / 2; return Math.abs(a[1] - b[1]) < 30 ? `M${a[0]} ${a[1]}L${b[0]} ${b[1]}` : `M${a[0]} ${a[1]}C${a[0]} ${m} ${b[0]} ${m} ${b[0]} ${b[1]}`; }
  fmt(n) { return new Intl.NumberFormat(this.L.locale, { maximumFractionDigits: 1 }).format(n); }
  midText(s) {
    if (s.mid) return s.mid; const L = this.L.ui, t = s.total || s.claims.reduce((a, c) => a + c.u, 0);
    if (s.cut) return [`<bdi>100${this.L.code === 'en' ? '' : '\u00A0'}%</bdi>`, L.done];
    if (t > 24.001) return [this.fmt(t), L.over];
    if (t < .001) return ['24', L.allOf];
    if (t > 23.999) return [`<bdi>100${this.L.code === 'en' ? '' : '\u00A0'}%</bdi>`, L.done];
    return [this.fmt(24 - t), L.left];
  }
  apply(s, animate = true) {
    if (!s) return; const prev = this.snap && this.snap !== s ? this.snap : { claims: [], blocked: [] }; this.snap = s;
    clearTimeout(this.midT); this.flies.textContent = '';
    this.el.classList.toggle('still', !animate);
    const total = s.total || s.claims.reduce((a, c) => a + c.u, 0), whole = s.cut ? total : 24, deg = s.cut ? 360 / total : 15;
    const got = animate ? s.claims.filter(c => { const p = prev.claims.find(x => x.id === c.id); return c.id !== '*' && c.u > (p ? p.u : 0) + 1e-6; }) : [];
    for (const id in this.nodes) {
      const n = this.nodes[id], c = s.claims.find(x => x.id === id), f = s.focus || [];
      const isNew = got.some(x => x.id === id);
      n.style.setProperty('--d', isNew ? '.75s' : '0s');
      n.classList.toggle('blocked', s.blocked.includes(id));
      n.classList.toggle('focus', f.includes(id)); n.classList.toggle('dim', f.length > 0 && !f.includes(id) && !s.final);
      n.classList.toggle('has', !!c);
      n.querySelector('.v').style.strokeDasharray = `${c ? Math.min(100, c.u / whole * 100) : 0} 200`;
      const pill = n.querySelector('.pill'), txt = (s.pills && s.pills[id]) || ''; if (pill.innerHTML !== txt) pill.innerHTML = txt; pill.classList.toggle('on', !!txt);
      const line = this.links.querySelector(`[data-k="${id}"]`); if (line) { line.classList.toggle('off', s.blocked.includes(id)); line.classList.toggle('lit', isNew); }
    }
    // du plus proche vers les proches voilés
    const cuts = this.links.querySelector('.cuts');
    if (cuts) cuts.innerHTML = animate && s.from ? s.from.filter(k => this.pos[k]).slice(0, 1).flatMap(a => (s.focus || []).filter(k => s.blocked.includes(k) && this.pos[k]).map(b => `<path pathLength="1" d="${this.curve(this.pos[a], this.pos[b])}"/>`)).join('') : '';
    this.rosette.to(this.rosette.target(s.claims, s.cut, total), animate ? 950 : 0);
    this.ros.classList.toggle('whole', total > 23.999 && total < 24.001 || !!s.cut);   // tout est partagé : le cercle d'or se ferme
    if (animate && got.length) this.rosette.gleam(s.final ? -6.28 : -1.5, s.final ? 2200 : 1300);
    const mid = () => { const [a, b] = this.midText(s); this.mid.firstChild.innerHTML = a; this.mid.lastChild.textContent = b; this.mid.classList.toggle('long', String(a).replace(/<[^>]+>/g, '').length > 3); };
    if (animate) this.midT = setTimeout(mid, 480); else mid();
    // les pièces s'envolent vers les héritiers
    let u = 0; const start = {}; for (const c of s.claims) { start[c.id] = u; u += c.u; }
    got.forEach((c, gi) => {
      const p = this.pos[c.id]; if (!p) return; const k = Math.max(1, Math.min(9, Math.round(c.u)));
      for (let j = 0; j < k; j++) {
        const at = start[c.id] + (j + .5) * c.u / k, [sx, sy] = this.rosette.spot(at, deg), x = this.cx + sx * this.R, y = this.cy + sy * this.R;
        const e = document.createElement('i'); e.className = 'fly'; e.style.left = x + 'px'; e.style.top = y + 'px'; this.flies.appendChild(e);
        const dx = p[0] - x, dy = p[1] - y, bend = (j % 2 ? 1 : -1) * (18 + j * 3), a = Math.atan2(dy, dx) * 57.3 + 45;
        const an = e.animate([
          { transform: `translate(-50%,-50%) rotate(${a}deg) scale(.4)`, opacity: 0, background: GOLD },
          { transform: `translate(-50%,-50%) translate(${-dy * .0 + sx * 26}px,${sy * 26}px) rotate(${a}deg) scale(1.15)`, opacity: 1, background: GOLD, offset: .22 },
          { transform: `translate(-50%,-50%) translate(${dx * .55 - dy * bend / 400}px,${dy * .55 + dx * bend / 400}px) rotate(${a + 90}deg) scale(1)`, opacity: 1, background: colorOf(c.id), offset: .62 },
          { transform: `translate(-50%,-50%) translate(${dx}px,${dy}px) rotate(${a + 180}deg) scale(.35)`, opacity: .2, background: colorOf(c.id) },
        ], { duration: 1050, delay: 60 * j + 120 * gi, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'both' });
        an.onfinish = () => e.remove();
      }
    });
  }
}

/* ============================================================
   LES DESSINS DES PAGES : la balance des juges, la bibliothèque.
   Même lumière que les portraits, en haut à gauche ; or, cuir et ivoire sur fond lapis.
   ============================================================ */
const Illus = (() => {
  const OR = '#DCB55F', OR2 = '#F8E7B4', OR3 = '#8F6420', IV = '#FBF6E9', IV2 = '#DDD2B8', INK = '#2B3A86', N = '#0A1036';
  const P = (d, f, o) => `<path d="${d}" fill="${f}"${o ? ` opacity="${o}"` : ''}/>`, line = (d, c, w = 1.2, o) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o ? ` opacity="${o}"` : ''}/>`;
  const box = (x, y, w, h, f, o, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${r ? ` rx="${r}"` : ''}${o ? ` opacity="${o}"` : ''}/>`, dot = (x, y, r, c, o) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"${o ? ` opacity="${o}"` : ''}/>`;
  const wrap = (w, h, x) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${x}</svg>`;
  const coin = (x, y, r = 8) => `<ellipse cx="${x}" cy="${y + r * .34}" rx="${r}" ry="${r * .46}" fill="${OR3}"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .46}" fill="${OR}"/><ellipse cx="${x}" cy="${y}" rx="${r * .64}" ry="${r * .27}" fill="${OR2}"/>`;

  // un livre debout : dos arrondi, fers dorés
  const spine = (x, w, h, c, turn = 0) => {
    const y = 122 - h, m = x + w / 2, k = w * .2;
    return `<g${turn ? ` transform="rotate(${turn} ${x} 122)"` : ''}>${box(x, y, w, h, c, 0, 2.5)}${box(x + 1, y + 1, w * .22, h - 2, '#FFFFFF', .17, 1.5)}${box(x + w * .66, y, w * .34, h, N, .3, 2.5)}${[y + 7, y + 10, 122 - 11, 122 - 8].map((z, i) => box(x, z, w, i % 3 ? .9 : 1.7, OR)).join('')}${P(`M${m} ${y + h / 2 - k * 1.7}l${k} ${k * 1.7}-${k} ${k * 1.7}-${k}-${k * 1.7}Z`, OR)}${P(`M${m} ${y + h / 2 - k * .8}l${k * .5} ${k * .8}-${k * .5} ${k * .8}-${k * .5}-${k * .8}Z`, c)}${dot(m, y + 20, 1.3, OR)}${dot(m, 122 - 21, 1.3, OR)}</g>`;
  };
  // un livre couché : couverture, tranche
  const flat = (x, y, w, c) => box(x, y, w, 12, c, 0, 2) + box(x + 3, y + 2.6, w - 3, 6.8, IV) + line(`M${x + 5} ${y + 4.8}H${x + w}M${x + 5} ${y + 7}H${x + w}`, IV2, .8) + box(x, y, 6, 12, c, 0, 2) + box(x, y + 10, w, 2, N, .28, 1) + box(x + 2, y, 1.3, 12, OR);

  const books = () => wrap(360, 136, `<ellipse cx="180" cy="129" rx="172" ry="6" fill="${N}" opacity=".4"/>${box(12, 122, 336, 7, '#8A5226', 0, 2)}${box(12, 122, 336, 2.2, '#D79A58', 0, 1)}${box(12, 127, 336, 2, N, .3, 1)}`
    + spine(26, 22, 84, '#8C2C56') + spine(49, 17, 72, '#1C6B4C') + spine(67, 26, 92, '#3A57B4') + spine(94, 16, 68, '#9A560E') + spine(111, 20, 79, '#5B429F') + spine(139, 15, 70, '#B98A35', -9)
    // le manuscrit ouvert sur son pupitre
    + P('M176 122l42-41 6 5-38 36ZM262 122l-42-41-6 5 38 36Z', '#8A5226') + P('M176 122l42-41 2 1.600L179.500 122ZM214 86l6-5 42 41h-4Z', '#D79A58', .8) + P('M212 92l7-6 7 6-7 7Z', OR)
    + P('M219 45C208 35 180 31 158 36v48c22-5 49-1 61 9 12-10 39-14 61-9V36c-22-5-50-1-61 9Z', '#8C2C56') + P('M219 42C207 32 181 29 161 33v47c20-4 46-1 58 8 12-9 38-12 58-8V33c-20-4-46-1-58 9Z', IV2) + P('M219 41C207 31.500 181 28 161 31.500v45.500c20-3.500 46-.5 58 8.500Z', IV) + P('M219 41c12-9.500 38-13 58-9.500v45.500c-20-3.500-46-.5-58 8.500Z', '#FFFDF6') + P('M219 41C213 36.300 204 33 194 31.300c9 5 17 15 25 54.200Z', '#B9A67C', .32)
    + line('M165.500 36.300c17-2.300 36 .3 48.500 8.200v32c-12.500-7.500-31.500-10-48.500-8Z', OR, 1.300) + `<g transform="translate(190 55.500) rotate(6) scale(.135 .125)">${Shamsa.seal([[24, OR]]).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`
    + line('M272.500 36.300c-17-2.300-36 .3-48.500 8.200v32c12.500-7.500 31.500-10 48.500-8Z', OR, 1.300) + P('M229 46.500c11.500-5.500 26-7.200 39-6l.1 6c-13-1.200-27.500.4-39 6Z', INK) + line('M234 46.700c9-3.300 19-4.500 29-4', OR2, 1) + line('M229.500 58c11.500-5 25-6.700 38-5.500M229.500 63.500c11.500-5 25-6.700 38-5.500M229.500 69c11.500-5 25-6.700 38-5.500', INK, 1.500, .75)
    // l'encrier et les calames
    + flat(288, 110, 54, '#1C6B4C') + flat(292, 98, 47, '#9A560E') + line('M312 84L296 46', '#D79A58', 3.200) + line('M311.200 84L295.300 46', '#F4D3A2', 1) + P('M294.200 47.500l.3-7.500 3.900 6Z', '#3B2A1C') + line('M317 84l11-34', '#B5743A', 3.200) + line('M316.200 84l11-34', '#EDC08D', 1) + P('M325.900 50.500l4-6.500-.8 7.500Z', '#3B2A1C')
    + P('M303 82h24l2.500 4-1.500 12h-26l-1.500-12Z', OR) + P('M318 82h9l2.500 4-1.500 12h-9c1.500-5 1.500-11-1-16Z', OR3, .6) + P('M303 82h6c-2 4-2.500 11-1.500 16H302l-1.500-12Z', OR2, .7) + `<ellipse cx="315" cy="82" rx="12" ry="2.600" fill="${N}"/><ellipse cx="315" cy="82" rx="12" ry="2.600" fill="none" stroke="${OR2}" stroke-width="1"/>` + line('M301.500 90h27', OR3, 1, .7));

  const scales = () => wrap(360, 136, `<ellipse cx="180" cy="129" rx="96" ry="5.500" fill="${N}" opacity=".4"/>`
    + `<g opacity=".9">${line('M96 41C102 33 124 31 180 31s78 2 84 10', OR3, 6)}${line('M96 40C102 32 124 30 180 30s78 2 84 10', OR, 4)}${line('M98 38.300C106 31.500 126 29 176 28.900', OR2, 1.300)}</g>`
    + P('M176.500 34h7l2.500 76h-12Z', OR) + P('M180.500 34h3l2.500 76h-5Z', OR3, .6) + line('M178 38l-1.700 68', OR2, 1.100) + [48, 76, 102].map(y => `<ellipse cx="180" cy="${y}" rx="${6.200 + y / 40}" ry="2.400" fill="${OR}"/><ellipse cx="178" cy="${y - .8}" rx="3" ry=".8" fill="${OR2}"/>`).join('')
    + dot(180, 26, 6.500, OR) + P('M182 20a6.500 6.500 0 0 1-2 12.500c3.500-2.500 4.500-8 2-12.500Z', OR3, .6) + dot(178, 23.800, 1.700, OR2) + P('M180 8c2.500 3.500 3.700 5.700 3.700 7.800a3.700 3.700 0 0 1-7.400 0C176.300 13.700 177.500 11.500 180 8Z', OR)
    + P('M152 124c0-6 8-9 16-10l2-5h20l2 5c8 1 16 4 16 10v4h-56Z', OR) + P('M184 109h6l2 5c8 1 16 4 16 10v4h-18c2-7 0-13-6-19Z', OR3, .55) + line('M156 121c2-3 7-5 13-5.600', OR2, 1.300)
    // plateau des pièces
    + line('M96 42L68 92M96 42l28 50M96 42v46', OR2, 1, .85) + [[84, 90], [84, 86.500], [84, 83], [103, 90], [103, 86.500], [94, 80], [103, 83]].map(([x, y]) => coin(x, y, 9)).join('') + P('M62 92h68c-3 12-16 18-34 18S65 104 62 92Z', OR) + P('M104 92h26c-3 12-16 18-34 18 7-4 9-10 8-18Z', OR3, .55) + `<ellipse cx="96" cy="92" rx="34" ry="3.400" fill="none" stroke="${OR2}" stroke-width="1.300"/>` + line('M69 97c3 5 8 8 15 9.500', OR2, 1.200, .8)
    // plateau du livre
    + line('M264 42l-28 50M264 42l28 50M264 42v46', OR2, 1, .85) + `<g transform="rotate(-4 264 84)">${box(243, 78, 42, 11.500, '#8C2C56', 0, 2)}${box(247, 80.500, 38, 6.500, IV)}${line('M249 82.600h36M249 84.800h36', IV2, .8)}${box(243, 78, 6, 11.500, '#8C2C56', 0, 2)}${box(244.800, 78, 1.300, 11.500, OR)}</g>` + `<g transform="rotate(5 264 72)">${box(247, 67, 35, 10.500, '#1C6B4C', 0, 2)}${box(251, 69.300, 31, 6, IV)}${line('M253 71.300h29M253 73.300h29', IV2, .8)}${box(247, 67, 5.500, 10.500, '#1C6B4C', 0, 2)}${box(248.700, 67, 1.200, 10.500, OR)}</g>` + P('M230 92h68c-3 12-16 18-34 18s-31-6-34-18Z', OR) + P('M272 92h26c-3 12-16 18-34 18 7-4 9-10 8-18Z', OR3, .55) + `<ellipse cx="264" cy="92" rx="34" ry="3.400" fill="none" stroke="${OR2}" stroke-width="1.300"/>` + line('M237 97c3 5 8 8 15 9.500', OR2, 1.200, .8)
    + [96, 264].map(x => dot(x, 41, 3.200, OR) + dot(x - .8, 40.200, 1, OR2)).join(''));

  return { cas: scales, sources: books };
})();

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

/* ============================================================
   LEÇONS ET CAS : le décor de chaque étape (les phrases sont dans i18n)
   rows : rangées, « @ » = la rosace, « D:2 » = deux filles
   face ou seal : l'image de la leçon dans la liste (un portrait, ou le partage en petit)
   c : pièces de chacun sur 24 ; p : ce qui s'écrit sur chaque personne
   ============================================================ */
const LESSONS = [
  { id: 'avant', face: '#debt', src: [['b_order'], ['b_order'], ['b_debts', 'h_ali', 'q11'], ['h_third', 'h_will'], ['q11', 'b_order']],
    steps: [
    { rows: [['#fun', '#debt'], ['@'], ['#will', '#heirs']] },
    { c: { '#fun': 1 }, p: { '#fun': '1' }, f: ['#fun'] },
    { c: { '#fun': 1, '#debt': 5 }, p: { '#fun': '1', '#debt': '5' }, f: ['#debt'] },
    { c: { '#fun': 1, '#debt': 5, '#will': 6 }, p: { '#fun': '1', '#debt': '5', '#will': '6' }, f: ['#will'] },
    { c: { '#fun': 1, '#debt': 5, '#will': 6, '#heirs': 12 }, p: { '#fun': '1', '#debt': '5', '#will': '6', '#heirs': '12' }, f: ['#heirs'], mid: ['12', 'heirs'] }] },
  { id: 'qui', face: '#heirs', src: [['q11', 'q12'], ['b_six'], ['b_hajb'], ['b_adopt', 'b_div'], ['b_imped', 'ij:320.321', 'h_faith']],
    steps: [
    { rows: [['GF', 'F', 'M', 'GMm'], ['FB', '@', 'W'], ['S', 'D', 'SS', 'FU']] },
    { f: ['W', 'F', 'M', 'S', 'D'] },
    { f: ['GF', 'GMm', 'FB', 'SS', 'FU'] },
    { rows: [['#adopt', '#step'], ['@'], ['#inlaw', '#ex']], b: ['#adopt', '#step', '#inlaw', '#ex'], f: ['#adopt', '#step', '#inlaw', '#ex'] },
    { rows: [['@'], ['#harm', '#faith']], b: ['#harm', '#faith'], f: ['#harm', '#faith'] }] },
  { id: 'six', seal: { W: 4, M: 4, D: 4, FS: 4, FU: 4, GMm: 4 }, src: [['b_furud'], ['q11', 'q12', 'q176'], ['q12'], ['q12'], ['q11', 'q176'], ['q11', 'q12'], ['q11', 'q12', 'h_gm']],
    steps: [
    { rows: [['@']] },
    { rows: [['@'], ['H', 'D', 'FS']], c: { '*': 12 }, all: '1/2', n: { H: 'nokids', D: 'alone', FS: 'alone' } },
    { rows: [['@'], ['H', 'W']], c: { '*': 6 }, all: '1/4', n: { H: 'kids', W: 'nokids' } },
    { rows: [['@'], ['W']], c: { '*': 3 }, all: '1/8', n: { W: 'kids' } },
    { rows: [['@'], ['D:2', 'FS:2']], c: { '*': 16 }, all: '2/3', n: { D: 'two', FS: 'two' } },
    { rows: [['@'], ['M', 'MB:2', 'MS']], c: { '*': 8 }, all: '1/3', n: { M: 'norel' } },
    { rows: [['@'], ['F', 'M', 'GMm', 'MS']], c: { '*': 4 }, all: '1/6', n: { F: 'kids', M: 'kids' } }] },
  { id: 'voile', face: '#veil', src: [['b_hajb'], ['b_hajb'], ['b_hajb'], ['b_hajb'], ['b_hajb', 'h_zayd'], ['q12'], ['q12']],
    steps: [
    { rows: [['GF', 'F', 'M', 'GMm'], ['FB', '@', 'FU'], ['S', 'SS']] },
    { b: ['SS', 'FB', 'FU'], f: ['S', 'SS', 'FB', 'FU'], from: ['S'] },
    { b: ['SS', 'FB', 'FU', 'GF'], f: ['F', 'GF', 'FB'], from: ['F'] },
    { b: ['SS', 'FB', 'FU', 'GF', 'GMm'], f: ['M', 'GMm'], from: ['M'] },
    { rows: [['GF', 'M', 'GMm'], ['FB', '@', 'FU'], ['SS']], b: ['FB', 'FU', 'GMm'], f: ['SS', 'GF'] },
    { rows: [['@', 'H']], c: { H: 12 }, p: { H: '1/2' }, n: { H: 'nokids' } },
    { rows: [['@', 'H'], ['S']], c: { H: 6, S: 18 }, p: { H: '1/4', S: '3/4' }, n: { H: 'kids' }, f: ['H'] }] },
  { id: 'reste', seal: { W: 3, S: 14, D: 7 }, src: [['q12'], ['h_rest', 'q11'], ['q11', 'q12'], ['h_rest']],
    steps: [
    { rows: [['@', 'W'], ['S', 'D']], c: { W: 3 }, p: { W: '3' }, f: ['W'] },
    { c: { W: 3, S: 14, D: 7 }, p: { W: '3', S: '14', D: '7' }, f: ['S', 'D'] },
    { c: { W: 3, S: 14, D: 7 }, p: { W: '3', S: '14', D: '7' }, end: true },
    { rows: [['SS', 'F', 'GF'], ['FB', '@', 'FU'], ['FBS', 'FUS']], p: { SS: '1', F: '2', GF: '3', FB: '3', FBS: '4', FU: '5', FUS: '6' } }] },
  { id: 'femme', face: '#pair', src: [['q11'], ['q11'], ['q12'], ['b_women'], ['q11', 'q176']],
    steps: [
    { rows: [['@'], ['S', 'D']], c: { S: 16, D: 8 }, p: { S: '2/3', D: '1/3' } },
    { rows: [['F', 'M'], ['@'], ['S']], c: { F: 4, M: 4, S: 16 }, p: { F: '1/6', M: '1/6', S: '2/3' }, f: ['F', 'M'] },
    { rows: [['FU'], ['MB', '@', 'MS']], c: { MB: 4, MS: 4, FU: 16 }, p: { MB: '1/6', MS: '1/6', FU: '2/3' }, f: ['MB', 'MS'] },
    { rows: [['F'], ['@', 'H'], ['D']], c: { D: 12, H: 6, F: 6 }, p: { D: '1/2', H: '1/4', F: '1/4' } },
    { c: { D: 12, H: 6, F: 6 }, p: { D: '1/2', H: '1/4', F: '1/4' }, end: true }] },
  { id: 'awl', seal: { H: 12, FS: 16 }, src: [['q12'], ['q176'], ['b_awl'], ['b_awl']],
    steps: [
    { rows: [['FS:2', '@', 'H']], c: { H: 12 }, p: { H: '1/2' }, f: ['H'] },
    { c: { H: 12, FS: 16 }, p: { H: '1/2', FS: '2/3' }, f: ['FS'] },
    { c: { H: 12, FS: 16 }, p: { H: '1/2', FS: '2/3' } },
    { c: { H: 12, FS: 16 }, cut: true, p: { H: '3/7', FS: '4/7' }, end: true }] },
  { id: 'radd', seal: { M: 6, D: 18 }, src: [['q11'], ['b_radd'], ['b_radd'], ['b_radd', 'b_code']],
    steps: [
    { rows: [['M'], ['@'], ['D']], c: { M: 4, D: 12 }, p: { M: '1/6', D: '1/2' } },
    { c: { M: 4, D: 12 }, p: { M: '1/6', D: '1/2' } },
    { c: { M: 6, D: 18 }, p: { M: '1/4', D: '3/4' }, end: true },
    { rows: [['M'], ['@', 'H'], ['D']], c: { H: 6, M: 4.5, D: 13.5 }, p: { H: '1/4', M: '3/16', D: '9/16' }, f: ['H'] }] },
  { id: 'ecoles', face: '#books', src: [[], ['b_gf'], ['b_gf'], ['b_mush'], ['b_mush'], ['b_gm'], []],
    steps: [
    { rows: [['@']] },
    { rows: [['GF'], ['FB', '@']], c: { GF: 24 }, p: { GF: '1' }, b: ['FB'], f: ['GF', 'FB'], from: ['GF'] },
    { c: { GF: 12, FB: 12 }, p: { GF: '1/2', FB: '1/2' }, f: ['GF', 'FB'] },
    { rows: [['M'], ['FB', '@', 'H'], ['MB:2']], c: { H: 12, M: 4, MB: 8 }, p: { H: '1/2', M: '1/6', MB: '1/3', FB: '0' } },
    { c: { H: 12, M: 4, MB: 16 / 3, FB: 8 / 3 }, p: { H: '1/2', M: '1/6', MB: '2/9', FB: '1/9' }, f: ['FB', 'MB'] },
    { rows: [['GMp', 'F'], ['@']], c: { GMp: 4, F: 20 }, p: { GMp: '1/6', F: '5/6' }, f: ['GMp'] },
    { rows: [['@']], end: true }] },
  { id: 'apart', face: '#baby', src: [[], ['h_born', 'b_haml'], ['b_lost'], ['b_chain', 'q11'], ['b_chain'], ['b_wajiba']],
    steps: [
    { rows: [['#baby', '#lost'], ['@'], ['#heirs', '#will']], f: ['#baby', '#lost', '#heirs', '#will'] },
    { rows: [['@', 'W'], ['S', '#baby']], c: { W: 3, S: 10.5 }, p: { W: '1/8', S: '7/16' }, f: ['W', 'S', '#baby'] },
    { rows: [['@', 'H'], ['D', 'S~x']], c: { H: 6, D: 6 }, p: { H: '1/4', D: '1/4' }, n: { 'S~x': 'lost' }, f: ['H', 'D', 'S~x'] },
    { rows: [['@'], ['S', 'D']], c: { S: 16, D: 8 }, p: { S: '2/3', D: '1/3' }, f: ['S'] },
    { rows: [['@'], ['S~n:2', 'D']], c: { 'S~n': 16, D: 8 }, p: { 'S~n': '2 × 1/3', D: '1/3' }, n: { 'S~n': 'ofson' }, f: ['S~n'] },
    { rows: [['@'], ['S', 'SS~1']], c: { S: 16, 'SS~1': 8 }, p: { S: '2/3', 'SS~1': '1/3' }, n: { 'SS~1': 'ofson' }, f: ['SS~1'], end: true }] },
];
const CASES = [
  { id: 'saad', sex: 'm', h: { W: 1, D: 2, FB: 1 }, src: ['h_saad'] },
  { id: 'masud', sex: 'm', h: { D: 1, SD: 1, FS: 1 }, src: ['h_masud'] },
  { id: 'omar1', sex: 'f', h: { H: 1, F: 1, M: 1 }, src: ['b_omar'] },
  { id: 'omar2', sex: 'm', h: { W: 1, F: 1, M: 1 }, src: ['b_omar'] },
  { id: 'minbar', sex: 'm', h: { W: 1, D: 2, F: 1, M: 1 }, src: ['b_awl'] },
  { id: 'mubahala', sex: 'f', h: { H: 1, M: 1, FS: 1 }, src: ['b_awl'] },
  { id: 'furukh', sex: 'f', h: { H: 1, M: 1, FS: 2, MS: 2 }, src: ['b_awl'] },
  { id: 'dinar', sex: 'm', h: { W: 1, M: 1, D: 2, FB: 12, FS: 1 }, src: ['b_dinar'], money: 600 },
  { id: 'aramil', sex: 'm', h: { W: 3, GMp: 1, GMm: 1, MS: 4, PS: 8 }, src: ['b_awl'], money: 17 },
  { id: 'pierre', sex: 'f', h: { H: 1, M: 1, MB: 2, FB: 1 }, src: ['b_mush'], school: 'maliki' },
  { id: 'akdar', sex: 'f', h: { H: 1, M: 1, GF: 1, FS: 1 }, src: ['b_akd'], school: 'maliki' },
  { id: 'malik', sex: 'f', h: { H: 1, M: 1, GF: 1, PB: 1, MB: 2 }, src: ['b_malik'], school: 'maliki' },
];
// étapes prêtes pour le lecteur
function lessonSteps(lesson, L) {
  let rows = [], counts = {}, notes = {};
  return lesson.steps.map((s, i) => {
    const fresh = !!s.rows;
    if (fresh) { counts = {}; rows = s.rows.map(r => r.map(k => { const [id, n] = k.split(':'); if (n) counts[id] = +n; return id; })); notes = s.n || {}; }
    const claims = Object.entries(s.c || {}).map(([id, u]) => ({ id, u })), total = claims.reduce((a, c) => a + c.u, 0);
    const fr = f => `<bdi class="fr">${f}</bdi>`, pills = {};
    for (const k in s.p || {}) pills[k] = fr(s.p[k]);
    let mid = null;
    if (s.all) { rows.flat().forEach(k => { if (k !== '@') pills[k] = fr(s.all); }); mid = [fr(s.all), L.ui.pieces.replace('{n}', claims[0].u)]; }
    if (s.mid) { const w = L.icons['#' + s.mid[1]]; mid = [s.mid[0], w.length > 9 ? L.ui.left : w]; }
    const text = Story.tidy(L.lessons[lesson.id].s[i], L);
    return { key: lesson.id + i, ids: [], text, say: text, src: lesson.src[i], rows, counts, notes, fresh,
      snap: { claims, cut: !!s.cut, total, blocked: s.b || [], focus: s.f || [], from: s.from || null, pills, mid, final: !!s.end } };
  });
}

/* ============================================================
   LA FICHE FINALE : tout le calcul sur une feuille.
   data() : les chiffres et les sources, sans écran (testé à part)
   html() : la feuille affichée et imprimée
   ============================================================ */
const Fiche = (() => {
  const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
  const SILENT = new Set(['intro', 'final', 'finalResidue']);

  // la base, comme dans les livres : base, 'awl ou radd, puis multiplication pour des parts entières.
  // On ne la simplifie jamais : une fille et un père, c'est 3 et 3 sur 6, pas 1 et 1 sur 2.
  // un pourcentage montré avec deux décimales est-il arrondi ?
  const cut = f => (f.n * 10000n) % f.d !== 0n, rounded = rows => rows.some(r => [r.each, r.share, r.max].some(f => f && cut(f)));
  function base(res) {
    let a = res.awl ? res.awl.from : res.asl; if (!res.awl && res.flags.gfBest === 'GF_sixth_min') a = a / gcd(a, 6n) * 6n;
    const b = res.awl ? res.awl.to : a, t = res.radd ? res.tashih : b / gcd(b, res.tashih) * res.tashih; let kind;
    if (res.radd) kind = a === t ? 'simple' : 'radd'; else if (res.awl) kind = t === b ? 'awl' : 'awlMult'; else if (a === 1n) kind = t === 1n ? 'simple' : 'heads'; else kind = t === a ? 'simple' : 'mult';
    return { kind, a, b, k: t / b, t };
  }

  // money = { net } ; digits = chiffres après la virgule dans la monnaie
  function data(res, steps, money, digits = 2) {
    const B = base(res), told = steps.filter(s => !SILENT.has(s.key));
    const people = res.list.map(x => { const mine = told.filter(s => s.ids.includes(x.id)); return { id: x.id, n: x.n, each: x.each, share: x.share, state: x.state, src: mine.flatMap(s => s.src), text: mine.map(s => s.text).join(' ') }; });
    return core(B, told, people, res.residue, told.map(s => s.key), money, digits);
  }
  // un cas particulier : les mêmes lignes, à partir de ses personnes et de son récit
  function special(X, money, digits, leftName, leftIcon) {
    const lcm = (a, b) => a / gcd(a, b) * b, t = [...X.people.map(p => p.each), X.left].reduce((a, f) => lcm(a, f.d), 1n);
    const people = X.people.map(p => ({ id: p.uid, kind: p.id, name: p.name, sub: p.sub || '', n: p.n, each: p.each, share: p.share, state: p.each.zero ? 'nothing' : 'gets', src: p.src, text: p.text.join(' ') }));
    return { ...core({ kind: t === 1n ? 'simple' : 'heads', a: 1n, b: 1n, k: t, t }, X.tell, people, X.left, [...X.tell.map(s => s.key), ...X.people.flatMap(p => p.keys || [])], money, digits), leftName, leftIcon };
  }
  function core(B, told, people, rest, keys, money, digits) {
    // tous les points de consensus forment une seule source
    const t = B.t, parts = f => f.n * (t / f.d), refs = [], ij = new Set(), ref = k => { if (k.startsWith('ij:')) { k.slice(3).split('.').forEach(n => ij.add(+n)); k = 'ij'; } if (!refs.includes(k)) refs.push(k); return refs.indexOf(k) + 1; };
    const list = told.map(s => ({ key: s.key, text: s.text, refs: [...new Set(s.src.map(ref))] })), sorted = a => [...new Set(a.map(ref))].sort((x, y) => x - y);
    // montants : en plus petite unité de la monnaie, arrondis au plus proche
    const unit = 10 ** digits, net = money && money.net > 0 ? BigInt(Math.round(money.net * unit)) : 0n;
    const cut = f => (2n * net * f.n + f.d) / (2n * f.d), val = c => Number(c) / unit;
    let given = 0n;
    const rows = people.filter(x => x.state === 'gets').map(x => { const c = cut(x.each); given += c * BigInt(x.n); return { ...x, partsEach: parts(x.each), parts: parts(x.share), amount: net ? val(c) : null, refs: sorted(x.src) }; });
    let left = null;
    if (!rest.zero) { const c = cut(rest); given += c; left = { share: rest, parts: parts(rest), amount: net ? val(c) : null }; }
    const out = people.filter(x => x.state !== 'gets').map(x => ({ ...x, refs: sorted(x.src) }));
    if (ij.size) refs[refs.indexOf('ij')] = 'ij:' + [...ij].sort((a, b) => a - b).join('.');
    return { t, rows, left, refs, steps: list, base: B, net: net ? val(net) : null, diff: net ? val(net - given) : 0, out, keys };
  }

  // h : ce que l'app prête à la fiche (langue, formats, icônes, noms saisis…)
  function html(d, h) {
    const { L, t, esc, icon, nf, pct, cash } = h, U = L.ui, F = U.fiche, sep = L.code === 'ar' ? '، ' : ', ', put = (s, o) => s.replace(/\{(\w)\}/g, (m, k) => nf(Number(o[k])));
    // renvois aux sources, par groupes de quatre pour pouvoir passer à la ligne
    const rf = a => { const out = []; for (let k = 0; k < a.length; k += 4) out.push(`<span class="rf">${k ? '' : '['}${a.slice(k, k + 4).map(i => `<a href="#ref-${i}" data-ref="${i}">${i}</a>`).join(sep)}${k + 4 < a.length ? sep.trim() : ']'}</span>`); return out.length ? ' ' + out.join(' ') : ''; };
    const who = r => (r.name || Story.cap1(Story.heirName(L, r.id, r.n)).replace(/,$/, '')) + (r.sub ? ` (${r.sub})` : '');
    const field = (id, key, ph, type = 'text') => `<input class="nm" id="${id}" data-nm="${key}" type="${type}" value="${esc(h.names[key] || '')}" placeholder="${esc(ph)}" aria-label="${esc(ph)}" maxlength="60" autocomplete="off">`;
    const names = r => `<span class="nms">${Array.from({ length: r.n }, (_, i) => field(`nm-${r.id}-${i}`, `${r.id}.${i}`, F.name + (r.n > 1 ? ' ' + (i + 1) : ''))).join('')}</span>`;
    const each = r => r.n > 1 ? ` <small>${['W', 'D', 'SD', 'FS', 'PS', 'MS'].includes(r.kind || r.id) ? U.eachF : U.each}</small>` : '';
    const money = d.net !== null, m = h.money;
    const head = `<header class="ph">${Shamsa.seal(d.rows.map(r => [r.share.num() * 24, colorOf(r.id)]))}<div><h2>${t(U.sum.title)}</h2><p>${put(F.made.replace('{d}', ''), {})}<bdi>${h.today}</bdi></p></div></header>
    <div class="who">${h.named ? `${field('nm-dead', 'dead', h.sex === 'm' ? F.deadM : F.deadF)}<label for="nm-date"><span>${F.date}</span>${field('nm-date', 'date', F.date, 'date')}<b class="pd">${h.day(h.names.date)}</b></label>` : ''}<p><b>${h.sex === 'm' ? U.sum.man : U.sum.woman}</b><b>${U.sum.school}${L.code === 'fr' ? '\u00A0' : ''}: ${U.schools[h.school]}</b>${h.tag ? `<b>${t(h.tag)}</b>` : ''}</p></div>`;
    const before = !money ? '' : `<h3>${t(F.before)}</h3><table class="pre"><tbody>${[[U.amount, m.gross], [U.funeral, -m.fun], [U.debts, -m.debt], [U.will + (m.capped ? ` (${F.cut})` : ''), -m.will]].filter(r => r[1]).map(([x, v]) => `<tr><th scope="row">${x}</th><td>${v < 0 ? '−\u00A0' : ''}${cash(Math.abs(v))}</td></tr>`).join('')}<tr class="sum"><th scope="row">${U.net}</th><td>${cash(d.net)}</td></tr></tbody></table>`;
    // une personne : sa part ; puis, si elles sont plusieurs, le total du groupe ; puis les noms
    const cols = money ? 4 : 3, row = (c, x) => `<tr role="row"${c}>${x}</tr>`, cell = x => `<td role="cell">${x}</td>`, wide = (c, x) => row(` class="${c}"`, `<td role="cell" colspan="${cols}">${x}</td>`);
    const part = (f, a) => cell(`<bdi class="fr">${f}</bdi><small>${put(F.parts, { a, b: d.t })}</small>`);
    const line = r => `<tbody role="rowgroup" style="--c:${colorOf(r.id)}">${row('', `<th role="rowheader" scope="row"><span class="hn">${Avatar(r.id)}<span>${who(r)}${rf(r.refs)}</span></span></th>${part(r.each, r.partsEach)}${cell(`<b>${pct(r.each)}</b>${each(r)}`)}${money ? cell(cash(r.amount)) : ''}`)}${r.n > 1 ? wide('tg', `${Story.cap1(U.together)}${L.code === 'fr' ? '\u00A0' : ''}: <bdi class="fr">${r.share}</bdi>${sep}${pct(r.share)}${money ? sep + cash(r.amount * r.n) : ''}`) : ''}${r.n > 12 || !h.named ? '' : wide('nr', names(r))}</tbody>`;
    const rest = !d.left ? '' : `<tbody role="rowgroup">${row('', `<th role="rowheader" scope="row"><span class="hn">${Avatar(d.leftIcon || '#treasury')}<span>${d.leftName || U.residueT}</span></span></th>${part(d.left.share, d.left.parts)}${cell(`<b>${pct(d.left.share)}</b>`)}${money ? cell(cash(d.left.amount)) : ''}`)}</tbody>`;
    const result = `<h3>${t(F.result)}</h3><div class="minibar">${d.rows.map(r => `<i style="flex:${r.share.num()};background:${colorOf(r.id)}"></i>`).join('')}${d.left ? `<i style="flex:${d.left.share.num()};background:${GOLD}"></i>` : ''}</div>
    <table role="table" class="fin${money ? ' cash4' : ''}"><thead role="rowgroup">${row('', [F.heir, F.share, '%', ...(money ? [F.amount] : [])].map(x => `<th role="columnheader" scope="col">${x}</th>`).join(''))}</thead>${d.rows.map(line).join('')}${rest}<tfoot role="rowgroup">${row('', `<th role="rowheader" scope="row">${U.total}</th>${part(1, d.t)}${cell(`<b>${pct(new Mirath.Fr(1))}</b>`)}${money ? cell(cash(d.net)) : ''}`)}</tfoot></table>
    <p class="bs">${t(put(F.base[d.base.kind], d.base))}${money && d.diff ? ' ' + t(F.round.replace('{x}', cash(Math.abs(d.diff)))) : ''}${rounded(d.rows) ? ' ' + t(U.rounded) : ''}</p>`;
    const steps = `<h3>${t(F.steps)}</h3><ol class="st">${d.steps.map(s => `<li>${s.text}${rf(s.refs)}</li>`).join('')}</ol>`;
    const out = !d.out.length ? '' : `<h3>${t(U.blockedT)}</h3><ul class="ot">${d.out.map(r => `<li>${Avatar(r.id)}<p><b>${who(r)}</b>${r.text}${rf(r.refs)}</p></li>`).join('')}</ul>`;
    // sources : pour un verset, seulement le passage qui donne la part
    const pass = [...new Set(d.keys.flatMap(k => MARKS[k] || []))].map(k => PASS[k]).sort((a, b) => a[1] - b[1]);
    const src = `<h3>${t(F.src)}</h3><ol class="sr">${d.refs.map((k, i) => {
      if (k.startsWith('ij:')) return `<li id="ref-${i + 1}" class="ij"><b>${t(U.cons)}</b>${source(k).n.map(n => `<div class="pt"><p class="hadith" lang="ar" dir="rtl">${IJMA[n][2]}</p><p>${L.ijma[n] ? t(L.ijma[n]) + ' ' : ''}<a href="${ijUrl(n)}" target="_blank" rel="noopener">${U.consBook} <bdi>${IJMA[n][1]}</bdi> (${U.consNo.replace('{n}', n)})</a></p></div>`).join('')}</li>`;
      const s = SRC[k], x = L.src[k], mine = pass.filter(q => q[0] === k), said = (x[1] || '').match(/[^.]+\.\s*/g) || [];
      const ar = s.k === 'q' && mine.length ? mine.map(q => s.ar.split(' ').slice(q[1], q[2] + 1).join(' ')).join(' … ') : s.ar, sens = s.k === 'q' && mine.length ? [...new Set(mine.map(q => q[3]))].sort((a, b) => a - b).map(n => (said[n] || '').trim()).join(' ') : x[1];
      return `<li id="ref-${i + 1}"><b>${t(x[0])}</b>${ar ? `<p class="${s.k === 'q' ? 'quran' : 'hadith'}" lang="ar" dir="rtl">${ar}</p>` : ''}${sens ? `<p>${t(sens)}</p>` : ''}<p class="rl">${x[2] ? `<span>${t(x[2])}</span>` : ''}${s.k === 'q' ? `<a href="${s.url}" target="_blank" rel="noopener"><bdi>${s.url.replace('https://', '')}</bdi></a>` : ''}${(s.b || []).map(([lat, arab, page, sch, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${L.code === 'ar' ? arab : lat}${page ? ` <bdi>${page}</bdi>` : ''}${sch ? ` (${U.schools[sch]})` : ''}</a>`).join('')}</p></li>`;
    }).join('')}</ol>`;
    const review = `<section class="rv"><h3>${t(F.review)}</h3><p>${t(U.check)}</p><dl><dt>${F.by}</dt><dd></dd><dt>${F.on}</dt><dd></dd><dt>${F.sign}</dt><dd></dd></dl><p class="ft">${t(U.foot)} <bdi>${h.site.replace('https://', '')}</bdi></p></section>`;
    return head + result + (h.extra ? `<section class="cmp">${h.extra}</section>` : '') + before + steps + out + (h.notes || '') + (h.compare ? `<section class="cmp">${h.compare}</section>` : '') + src + review;
  }
  return { base, data, special, html, rounded };
})();

/* ============================================================
   L'APPLICATION : écrans, lecteur d'étapes, voix, résultats.
   ============================================================ */
const App = (() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const KEY = 'nasib-1', LANGS = ['fr', 'nl', 'en', 'ar'], VIEWS = ['calcul', 'lecons', 'cas', 'sources'], PAGES = [...VIEWS, 'fiche'],
    SITE = 'https://nasib-heritage.vercel.app', ONSITE = !!$('link[rel=manifest]'),   // vrai site, ou version dans Claude
    SCHOOLS = ['maliki', 'hanafi', 'shafii', 'hanbali'];
  const EXAMPLE = { sex: 'm', heirs: { W: 1, F: 1, M: 1, S: 1, D: 1, FB: 1 } };
  const GROUPS = [['spouse', ['H', 'W']], ['kids', ['S', 'D']], ['parents', ['F', 'M']], ['siblings', ['FB', 'FS', 'PB', 'PS', 'MB', 'MS']], ['grandkids', ['SS', 'SD']], ['grandparents', ['GF', 'GMp', 'GMm']], ['far', ['FBS', 'PBS', 'FU', 'PU', 'FUS', 'PUS']]];
  const CURS = ['EUR', 'MAD', 'DZD', 'TND', 'XOF', 'SAR', 'AED', 'EGP', 'TRY', 'GBP', 'USD', 'CHF', 'CAD'];
  const ic = {
    prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', play: '<path d="M8 5.500v13l11-6.500Z" fill="currentColor"/>', pause: '<path d="M8 5.500v13M16 5.500v13" stroke-width="3.400"/>', again: '<path d="M5 12a7 7 0 1 0 2.300-5.200L5 9M5 4.500V9h4.500"/>',
    voice: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>', mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM16 9.500l5 5M21 9.500l-5 5"/>',
    calcul: '<path d="M12 3.500l2 4.200 4.500-1.200-1.200 4.500 4.200 2-4.200 2 1.200 4.500-4.500-1.200-2 4.200-2-4.200-4.500 1.200 1.200-4.500-4.200-2 4.200-2-1.200-4.500L10 7.700Z"/>', lecons: '<path d="M4 5.500c3-1 6-.5 8 1.500 2-2 5-2.500 8-1.500v13c-3-1-6-.5-8 1.500-2-2-5-2.500-8-1.500ZM12 7v13"/>', cas: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.500 6.500a3 3 0 0 0 5 0ZM19 7l-2.500 6.500a3 3 0 0 0 5 0Z"/>', sources: '<path d="M6 4h11a2 2 0 0 1 2 2v14H7.500A2.500 2.500 0 0 1 5 17.500V5a1 1 0 0 1 1-1ZM5 17.500A2.500 2.500 0 0 1 7.500 15H19M9 8h6"/>',
    check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', out: '<path d="M9 5H5v14h14v-4M13 5h6v6M19 5l-9 9"/>', sheet: '<path d="M6 3.500h8l4 4v13H6ZM14 3.500v4h4M9 12h6M9 15.500h6"/>', print: '<path d="M7 9V4h10v5M7 17H4.500V9h15v8H17M7 14h10v6H7Z"/>', link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>', back: '<path d="M19 12H5M11 6l-6 6 6 6"/>', less: '<path d="M10 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM3.500 19.500c.6-3.600 3.200-5.500 6.500-5.500s5.900 1.900 6.500 5.500M16 9h5.500"/>', undo: '<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3"/>',
  };
  const icon = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${ic[n]}</svg>`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- état
  const fresh = () => ({ lang: 'fr', school: 'maliki', surplus: 'radd', sex: EXAMPLE.sex, heirs: { ...EXAMPLE.heirs }, mode: 'example', money: { amount: '', cur: 'EUR', fun: '', debt: '', will: '' }, seen: {}, names: {}, slow: false, voice: false, seg: 'fam', open: { spouse: 1, kids: 1, parents: 1, siblings: 1, '2spouse': 1, '2kids': 1 }, sp: null });
  let S = fresh(), L = I18N.fr, res = null, steps = [], X = null, view = 'calcul', last = null, undoState = null, saved = false;
  const t = s => Story.tidy(s, L), srcName = k => k.startsWith('ij:') ? t(L.ui.cons) : t(L.src[k][0]);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  function restore(o) {
    if (!o || typeof o !== 'object') return;
    const f = fresh();
    if (LANGS.includes(o.lang)) f.lang = o.lang; if (SCHOOLS.includes(o.school)) f.school = o.school; if (['radd', 'raddAll', 'treasury'].includes(o.surplus)) f.surplus = o.surplus;
    if (o.sex === 'm' || o.sex === 'f') f.sex = o.sex;
    if (o.heirs && typeof o.heirs === 'object') { f.heirs = {}; for (const k of Mirath.ORDER) { const n = Math.min(Mirath.MAX[k] || 30, Math.max(0, Math.floor(+o.heirs[k] || 0))); if (n) f.heirs[k] = n; } }
    if (typeof o.mode === 'string' && (o.mode === 'example' || o.mode === 'mine' || o.mode === 'link' || CASES.some(c => 'case:' + c.id === o.mode))) f.mode = o.mode;
    if (o.money) for (const k of ['amount', 'fun', 'debt', 'will']) f.money[k] = Montant.clean(o.money[k]).trim().slice(0, 26);
    if (o.money && (CURS.includes(o.money.cur) || o.money.cur === 'DIN')) f.money.cur = o.money.cur;
    if (o.seen && typeof o.seen === 'object') for (const l of LESSONS) if (o.seen[l.id]) f.seen[l.id] = 1;
    if (o.names && typeof o.names === 'object') for (const k of Object.keys(o.names).slice(0, 200)) if (/^(dead|date|[A-Za-z]+(~\w{1,3}){0,6}\.\d{1,2})$/.test(k) && typeof o.names[k] === 'string') f.names[k] = o.names[k].slice(0, 60);
    f.slow = !!o.slow; if (['fam', 'money', 'res'].includes(o.seg)) f.seg = o.seg; if (o.open && typeof o.open === 'object') for (const g of [...GROUPS.flatMap(x => [x[0], '2' + x[0]]), 'sp']) if (g in o.open) f.open[g] = o.open[g] ? 1 : 0;
    f.sp = Special.clean(o.sp, f.sex, f.heirs); S = f;
  }

  // la règle du reste ne s'écrit que si l'école l'admet et si elle change la règle habituelle
  const extraRule = (school, v) => v !== 'radd' && Mirath.SURPLUS[school].includes(v) ? v : '';
  // ---------- lien vers un calcul : la famille et l'école, jamais les noms ni les montants
  const Link = {
    // cas particulier : zuD (enfant à naître), zlS (disparu), zcS + l_W_M_1 + n_D_2 (un décès, ses liens, ses autres proches ; puis le suivant), b_m_2_1_100 (branche d'un enfant mort avant)
    code(sp, s) {
      if (!sp) return []; if (sp.type === 'unborn') return ['zu' + sp.rel]; if (sp.type === 'lost') return ['zl' + sp.rel]; if (sp.type === 'bequest') return sp.br.map(b => `b_${b.s}_${b.b}_${b.g}_${b.par}${b.sp}${b.half}`);
      // un lien sans choix possible se retrouve tout seul : il n'est pas écrit
      const st = s === S && X && X.type === 'chain' ? X.stages : [], enc = u => u.replace(/~/g, '_'), sure = (i, u) => st[i] && st[i].opts[u] && st[i].opts[u].length < 2;
      return sp.d.filter(e => e.x).flatMap((e, i) => ['zc' + enc(e.x), ...Object.entries(e.link || {}).filter(([u]) => !sure(i, u)).flatMap(([u, o]) => Object.entries(o).map(([k, n]) => `l_${enc(u)}_${k.replace('-', 'o').replace('?', 'q')}_${n}`)), ...Object.entries(e.add || {}).map(([k, n]) => `n_${k}_${n}`)]);
    },
    make: (s = S) => '#f=' + [s.sex, ...Mirath.ORDER.filter(k => s.heirs[k]).map(k => k + s.heirs[k]), ...Link.code(s.sp, s), s.school, extraRule(s.school, s.surplus), s.lang].filter(Boolean).join('.'),
    read(hash) {
      const m = /^#?f=([\w.]{3,3000})$/.exec(hash || ''); if (!m) return null; const o = { heirs: {} };
      for (const p of m[1].split('.')) {
        if (p === 'm' || p === 'f') o.sex = p; else if (SCHOOLS.includes(p)) o.school = p; else if (['raddAll', 'treasury'].includes(p)) o.surplus = p; else if (LANGS.includes(p)) o.lang = p;
        else if (/^z[ul][A-Z]{1,2}$/.test(p)) o.sp = { type: p[1] === 'u' ? 'unborn' : 'lost', rel: p.slice(2) };
        else if (/^zc\w{0,30}$/.test(p)) (o.sp = o.sp && o.sp.d ? o.sp : { type: 'chain', d: [] }).d.push({ x: p.slice(2).replace(/_/g, '~'), link: {}, add: {} });
        else if (/^l_\w+_[A-Za-z]{1,3}_\d{1,2}$/.test(p)) { const [, y, k, n] = /^l_(\w+)_([A-Za-z]{1,3})_(\d{1,2})$/.exec(p), e = o.sp && o.sp.d && o.sp.d[o.sp.d.length - 1], u = y.replace(/_/g, '~'); if (e) (e.link[u] = e.link[u] || {})[k === 'o' ? '-' : k.replace('q', '?')] = +n; }
        else if (/^n_[A-Za-z]{1,3}_\d{1,2}$/.test(p)) { const [, k, n] = p.split('_'), e = o.sp && o.sp.d && o.sp.d[o.sp.d.length - 1]; if (e) e.add[k] = +n; }
        else if (/^b_[mf]_\d{1,2}_\d{1,2}_[01]{3}$/.test(p)) { const [, s, b, g, q] = p.split('_'); (o.sp = o.sp && o.sp.br ? o.sp : { type: 'bequest', br: [] }).br.push({ s, b: +b, g: +g, par: +q[0], sp: +q[1], half: +q[2] }); }
        else { const h = /^([A-Za-z]{1,3})(\d{1,2})$/.exec(p); if (h && Mirath.ORDER.includes(h[1]) && +h[2] > 0) o.heirs[h[1]] = Math.min(+h[2], Mirath.MAX[h[1]] || 30); }
      }
      delete o.heirs[o.sex === 'm' ? 'H' : 'W']; if (o.sex) o.sp = Special.clean(o.sp, o.sex, o.heirs); return o.sex && Object.keys(o.heirs).length ? o : null;
    },
  };
  function receive(o) {
    if (S.mode === 'mine' && Object.keys(S.heirs).length) keepUndo();
    S.sex = o.sex; S.heirs = o.heirs; S.school = o.school || 'maliki'; S.surplus = o.surplus || 'radd'; S.mode = 'link'; S.seg = 'res'; S.sp = o.sp || null; S.names = {}; S.money = { amount: '', cur: S.money.cur === 'DIN' ? 'EUR' : S.money.cur, fun: '', debt: '', will: '' };
    try { history.replaceState(null, '', '#calcul'); } catch (e) { }
  }
  async function share(url, text) {
    if (navigator.share && ONSITE) try { await navigator.share({ title: L.title, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast(L.ui.fiche.linkOk); } catch (e) { toast(url); }
  }

  // ---------- nombres et argent
  const round2 = list => Fiche.rounded(list) ? `<p class="base">${t(L.ui.rounded)}</p>` : '';
  const nf = (v, o) => new Intl.NumberFormat(L.locale, o).format(v);
  const pct = f => Story.share(L, f);
  const num = Montant.read;
  const DIN = { fr: 'dinars', nl: 'dinar', en: 'dinars', ar: 'دينار' };
  const digits = () => { if (S.money.cur === 'DIN') return 2; try { return new Intl.NumberFormat('fr', { style: 'currency', currency: S.money.cur }).resolvedOptions().maximumFractionDigits; } catch (e) { return 2; } };
  const cash = v => {
    const d = digits(), whole = Math.abs(v - Math.round(v)) < .5 / 10 ** d, o = { minimumFractionDigits: whole ? 0 : d, maximumFractionDigits: whole ? 0 : d };
    if (S.money.cur === 'DIN') return `<bdi>${nf(v, o)}\u00A0${DIN[S.lang]}</bdi>`;
    try { return `<bdi>${nf(v, { style: 'currency', currency: S.money.cur, ...o })}</bdi>`; } catch (e) { return `<bdi>${nf(v, o)} ${S.money.cur}</bdi>`; }
  };
  function money() {
    const gross = num(S.money.amount), fun = num(S.money.fun), debt = num(S.money.debt), will = S.sp && S.sp.type === 'bequest' ? 0 : num(S.money.will);   // legs obligatoire : le testament n'est pas compté
    const after = Math.max(0, gross - fun - debt), cap = after / 3, w = Math.min(will, cap);
    return { gross, fun, debt, will: w, net: after - w, out: fun + debt + w, cap, capped: will > cap + 1e-9 && gross > 0, over: gross > 0 && fun + debt >= gross - 1e-9, fmt: cash };
  }

  // ---------- voix : celle de Claude si elle est offerte, sinon celle de l'appareil
  const Voice = {
    ns: null, ok: false, run: 0, follow: null,
    async init() {
      this.dev = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';
      this.ok = this.dev; paintVoice();
      try {
        const ns = window.claude && window.claude.use ? await window.claude.use('tts') : null; if (!ns) return;
        this.ns = ns; this.ok = true; paintVoice(); ns.onLine(e => { if (this.follow) this.follow(String(e.id || '')); });
      } catch (e) { }
    },
    rate: () => S.slow ? .82 : 1,
    stop() { this.follow = null; try { if (this.ns) Promise.resolve(this.ns.stop()).catch(() => { }); } catch (e) { } try { if (this.dev) speechSynthesis.cancel(); } catch (e) { } },
    // « 1/6 » se lit mal à voix haute : on le dit en toutes lettres
    words(text) {
      const w = text.replace(/(\d+)\/(\d+)/g, (m, a, b) => L.ui.spoken[m] || L.ui.spoken._.replace('{a}', a).replace('{b}', b)).replace(/ﷺ/g, '');
      if (L.code === 'fr') return w.replace(/\bde un /g, 'd’un ').replace(/\b(le|ce|au|du) un /gi, '$1 ');
      return L.code === 'nl' ? w.replace(/\bhet een (derde|zesde|kwart)/g, 'het $1') : w;
    },
    // voix de Claude : plusieurs étapes lues d'un seul tenant, l'animation suit la voix
    read(texts, onLine) {
      const run = 'r' + (++this.run) + ':'; this.follow = id => { if (id.startsWith(run)) onLine(+id.slice(run.length)); };
      return this.ns.speak(texts.map((x, k) => ({ text: this.words(x), id: run + k, gapBeforeMs: 900 })), { language: S.lang, rate: this.rate() });
    },
    // voix de l'appareil : une phrase à la fois
    say(raw) {
      if (this.ns) return this.read([raw], () => { });
      const text = this.words(raw), lang = S.lang;
      return new Promise((ok, no) => {
        if (!this.dev) return no({ code: 'unavailable' });
        speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = { fr: 'fr-FR', nl: 'nl-NL', en: 'en-GB', ar: 'ar-SA' }[lang]; u.rate = S.slow ? .8 : .96;
        const v = speechSynthesis.getVoices().find(x => x.lang.toLowerCase().startsWith(lang)); if (v) u.voice = v;
        const guard = setTimeout(() => no({ code: 'silent' }), 2500 + text.length * 130);
        u.onend = () => { clearTimeout(guard); ok(); }; u.onerror = e => { clearTimeout(guard); no({ code: e.error }); }; speechSynthesis.speak(u);
      });
    },
    // un arrêt voulu ne dit rien ; une vraie panne coupe la voix et le dit une fois
    fail(e) {
      const c = e && e.code, r = e && e.reason; if (c === 'busy' || c === 'interrupted' || c === 'canceled' || (c === 'stopped' && (r === 'stopped' || r === 'replaced'))) return;
      S.voice = false; if (c === 'not_granted' || c === 'unavailable') this.ok = false; paintVoice(); if (c !== 'stopped' && c !== 'no_gesture') toast(L.ui.voiceNo);
    },
  };
  const paintVoice = () => $$('.voice').forEach(b => { b.hidden = !Voice.ok; b.innerHTML = icon(S.voice ? 'voice' : 'mute'); b.setAttribute('aria-label', S.voice ? L.ui.voiceOff : L.ui.voiceOn); b.setAttribute('aria-pressed', S.voice); });

  // ---------- lecteur d'étapes
  class Player {
    constructor(host, stage, hooks = {}) {
      this.host = host; this.stage = stage; this.hooks = hooks; this.steps = []; this.i = 0; this.on = false; this.sig = '';
      host.innerHTML = '<div class="segs"></div><p class="cap" aria-live="polite"></p><div class="opts"></div><div class="proofs"></div><div class="ctl"><button type="button" class="ic prev"></button><button type="button" class="ic go"></button><button type="button" class="ic next"></button><span class="count"></span><button type="button" class="tx slow"></button><button type="button" class="ic voice" hidden></button></div><div class="after"></div>';
      $('.prev', host).onclick = () => { this.pause(); this.show(Math.max(0, this.i - 1)); };
      $('.next', host).onclick = () => { this.pause(); this.show(Math.min(this.steps.length - 1, this.i + 1)); };
      $('.go', host).onclick = () => this.on ? this.pause() : this.play();
      $('.slow', host).onclick = () => { S.slow = !S.slow; save(); paintCtl(); if (!this.on) return; if (S.voice && Voice.ns && Voice.ns.setRate) Voice.ns.setRate(Voice.rate()); else this.arm(); };
      $('.voice', host).onclick = () => { S.voice = !S.voice; paintVoice(); if (this.on) this.arm(); else if (S.voice) Voice.say(this.steps[this.i].say).catch(e => Voice.fail(e)); else Voice.stop(); };
      $('.segs', host).onclick = e => { const b = e.target.closest('button'); if (b) { this.pause(); this.show(+b.dataset.i); } };
      $('.proofs', host).onclick = e => { const b = e.target.closest('button'); if (b) openSheet({ proofs: [b.dataset.s], keys: [this.steps[this.i].key] }); };
    }
    load(steps, { family = null, at = 0, play = false, animate = true } = {}) {
      this.pause(true); this.steps = steps; this.family = family; this.sig = this.sig && !play ? this.sig : '';
      $('.segs', this.host).innerHTML = steps.length > 1 ? steps.map((s, i) => `<button type="button" data-i="${i}" aria-label="${esc(L.ui.step.replace('{i}', i + 1).replace('{n}', steps.length))}"><i></i></button>`).join('') : '';
      this.host.classList.toggle('solo', steps.length < 2);
      this.show(at, animate); if (play) this.play(true);
    }
    show(i, animate = true) {
      const s = this.steps[i]; if (!s) return; this.i = i;
      const fam = s.rows ? s : this.family, sig = JSON.stringify([fam.rows, fam.counts, fam.notes || {}, L.code]);
      const swap = sig !== this.sig; if (swap) { this.stage.setFamily(fam.rows, fam.counts, L, fam.notes || {}, animate); this.sig = sig; }
      this.stage.apply(s.snap, animate);
      if (animate && i === 0 && !s.snap.claims.length) this.stage.rosette.bloom();
      const cap = $('.cap', this.host); cap.innerHTML = s.text; cap.classList.remove('in'); void cap.offsetWidth; cap.classList.add('in');
      $('.opts', this.host).innerHTML = s.snap.options ? s.snap.options.map(o => `<div class="${o.best ? 'best' : ''}"><span>${o.t}</span><b><bdi class="fr">${o.f}</bdi></b><i style="width:${Math.max(4, o.v * 100)}%"></i></div>`).join('') : '';
      $('.proofs', this.host).innerHTML = s.src.slice(0, 3).map(k => `<button type="button" data-s="${k}">${icon('sources')}<span>${srcName(k)}</span></button>`).join('');
      this.host.classList.toggle('fin', i === this.steps.length - 1 && !s.src.length);   // dernière étape sans preuve : le bouton prend la place
      $$('.segs button', this.host).forEach((b, k) => { b.className = k < i ? 'done' : k === i ? 'cur' : ''; });
      $('.after', this.host).innerHTML = '';
      this.paint(); if (this.on && !this.led) this.arm(); if (i === this.steps.length - 1 && this.hooks.end) this.hooks.end(this);
    }
    wait() { const n = this.steps[this.i].say.length; return Math.max(4600, 2400 + n * 62) * (S.slow ? 1.55 : 1); }
    bar(ms) { const cur = $('.segs .cur i', this.host); if (cur) { cur.style.animation = 'none'; void cur.offsetWidth; cur.style.animation = `fill ${ms}ms linear forwards`; } }
    // passe à la suite après un temps de lecture, ou quand la voix a fini sa phrase
    arm(quiet) {
      clearTimeout(this.timer); Voice.stop(); const id = this.tick = {}, ms = this.wait(), live = () => this.tick === id && this.on; this.bar(ms);
      const go = () => { if (!live()) return; if (this.i < this.steps.length - 1) this.show(this.i + 1); else this.pause(true); };
      const lost = e => { if (!live()) return; Voice.fail(e); this.arm(true); };
      if (!S.voice || !Voice.ok || quiet) { this.timer = setTimeout(go, ms); return; }
      if (!Voice.ns) { const t0 = performance.now(); Voice.say(this.steps[this.i].say).then(() => { if (live()) this.timer = setTimeout(go, Math.max(900, 2600 - (performance.now() - t0))); }).catch(lost); return; }
      const from = this.i;
      Voice.read(this.steps.slice(from).map(s => s.say), k => { if (!live() || from + k === this.i) return; this.led = true; this.show(from + k); this.led = false; this.bar(this.wait()); })
        .then(() => { if (live()) this.timer = setTimeout(() => { if (live()) this.pause(true); }, 700); }).catch(lost);
    }
    play(keep) { if (!keep && this.i >= this.steps.length - 1) { this.on = true; this.show(0); this.paint(); return; } this.on = true; this.paint(); this.arm(); }
    pause(quiet) { this.on = false; clearTimeout(this.timer); this.tick = null; Voice.stop(); const c = $('.segs .cur i', this.host); if (c) c.style.animation = 'none'; if (!quiet) this.paint(); else if (this.steps.length) this.paint(); }
    paint() {
      const end = this.i >= this.steps.length - 1, go = $('.go', this.host);
      go.innerHTML = icon(this.on ? 'pause' : end && this.steps.length > 1 ? 'again' : 'play'); go.setAttribute('aria-label', this.on ? L.ui.pause : end ? L.ui.replay : L.ui.play);
      const p = $('.prev', this.host), n = $('.next', this.host); p.innerHTML = icon(L.dir === 'rtl' ? 'next' : 'prev'); n.innerHTML = icon(L.dir === 'rtl' ? 'prev' : 'next'); p.setAttribute('aria-label', L.ui.prev); n.setAttribute('aria-label', L.ui.next); p.disabled = this.i === 0; n.disabled = end;
      $('.count', this.host).textContent = L.ui.step.replace('{i}', this.i + 1).replace('{n}', this.steps.length);
    }
  }
  const paintCtl = () => $$('.slow').forEach(b => { const x = S.slow ? (L.code === 'en' ? '×0.5' : '×0,5') : '×1'; b.textContent = x; b.setAttribute('aria-label', x + ', ' + (S.slow ? L.ui.normal : L.ui.slow)); b.setAttribute('aria-pressed', S.slow); });

  // ---------- calcul en cours
  let prompt = null, stage1, stage2, p1, p2, lesson = LESSONS[0].id, dockPaint = () => { };
  const cfg = (school = S.school) => ({ sex: S.sex, heirs: S.heirs, school, surplus: S.surplus });   // le moteur écarte une option étrangère à l'école
  let ask = null;   // cas choisi, mais incomplet : l'app montre encore le partage simple
  function compute() {
    res = Mirath.solve(cfg()); steps = Story.build(res, L, { money: money() }); X = ask = null;
    if (!S.sp) return; S.sp = Special.clean(S.sp, S.sex, S.heirs); const r = res.hasHeirs ? Special.calc(cfg(), S.sp) : { need: true, can: [] };
    if (r.d) S.sp.d = [...r.d, ...(S.sp.d.length > r.d.length && !S.sp.d[r.d.length].x || !r.d.length ? [{ x: '', link: {}, add: {} }] : [])];   // les décès devenus impossibles sont retirés
    if (r.need) ask = r; else { X = r; Object.assign(X, SpStory.build(X, cfg(), L, stage1.el.clientWidth || Math.min(innerWidth, 700))); }
  }
  // les personnes affichées : héritiers simples, ou ceux du cas particulier
  const people = () => X ? X.people : res.list.map(x => ({ ...x, uid: x.id }));
  const family = () => ({ rows: res.hasHeirs ? Stage.rowsFor(res.input.heirs, stage1.el.clientWidth || Math.min(innerWidth, 700)) : [['@']], counts: res.input.heirs });
  function refresh({ play = false, at = 'end', animate = true } = {}) {
    compute();
    const list = X ? X.steps : res.hasHeirs ? steps : [{ key: 'none', ids: [], text: t(L.ui.resNone), say: '', src: [], snap: { claims: [], cut: false, total: 0, blocked: [], focus: [], pills: {} } }];
    p1.load(list, { family: family(), at: at === 'end' ? list.length - 1 : 0, play: play && res.hasHeirs, animate });
    paintPanel(); paintMini(); paintTag(); save();
  }
  const keepUndo = () => { undoState = JSON.stringify({ sex: S.sex, heirs: S.heirs, mode: S.mode, money: S.money, sp: S.sp }); };
  const eachNow = () => res && res.hasHeirs ? Object.fromEntries(people().map(x => [x.uid, x.each])) : null;
  function change(fn) { const old = eachNow(); keepUndo(); fn(); if (S.mode !== 'mine') S.mode = 'mine'; refresh(); paintDiff(old, true); }
  // ce qui change pour chacun quand la famille (ou l'école) change
  function paintDiff(old, note) {
    if (!old || !res.hasHeirs) return; const f1 = pct;
    const rows = people().filter(x => old[x.uid] && old[x.uid].cmp(x.each) !== 0);
    const cta = ($('.after .main', p1.host) || { outerHTML: '' }).outerHTML;
    $('.after', p1.host).innerHTML = cta + (rows.length ? `<div class="diff"><b>${L.ui.changed}</b><ul>${rows.map(x => `<li><span>${L.heirs[x.id][0]}</span>${f1(old[x.uid])}${icon(L.dir === 'rtl' ? 'prev' : 'next')}<strong>${f1(x.each)}</strong></li>`).join('')}</ul></div>` : note && people().some(x => old[x.uid]) ? `<div class="diff">${L.ui.unchanged}</div>` : '');
  }
  function without(k) { $('#sheet').close(); change(() => { if (S.heirs[k] > 1) S.heirs[k]--; else delete S.heirs[k]; }); $('#v-calcul').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  function start() { S.seg = 'res'; refresh({ play: true, at: 'start' }); $('#v-calcul').scrollIntoView({ block: 'start', behavior: 'smooth' }); }

  // ---------- écran Calculer
  const colon = () => L.code === 'fr' ? '\u00A0: ' : ': ';
  const label = (k, n) => `<b>${n > 1 && L.code === 'fr' && k === 'W' ? 'Épouses' : L.heirs[k][0]}</b>${L.heirs[k][1] ? `<small>${L.heirs[k][1]}</small>` : ''}`;
  function row(k) {
    const n = S.heirs[k] || 0, x = X ? null : res.list.find(y => y.id === k), q = X && X.people.find(p => p.uid === k), single = Mirath.MAX[k] === 1, U = L.ui;
    const tag = q ? `<em class="${q.each.zero ? 'no' : 'ok'}">${pct(q.each)}</em>` : !x ? '' : x.state === 'gets' ? `<em class="ok">${pct(x.each)}</em>` : `<em class="no">${x.state === 'blocked' ? U.tagBlocked : U.tagNothing}</em>`;
    const nm = L.heirs[k][0] + (L.heirs[k][1] ? ', ' + L.heirs[k][1] : '');
    const ctl = single ? `<button type="button" class="sw" role="switch" aria-checked="${!!n}" data-k="${k}" data-d="${n ? -1 : 1}" id="sw-${k}" aria-label="${esc(nm)}"><i></i></button>`
      : `<span class="step"><button type="button" data-k="${k}" data-d="-1" id="dn-${k}" aria-label="${esc(U.remove + colon() + nm)}" ${n ? '' : 'disabled'}>−</button><output>${n}</output><button type="button" data-k="${k}" data-d="1" id="up-${k}" aria-label="${esc(U.add + colon() + nm)}" ${n >= (Mirath.MAX[k] || 30) ? 'disabled' : ''}>+</button></span>`;
    return `<li class="${n ? 'on' : ''}">${Avatar(k)}<span class="lb">${label(k, n)}${tag}</span>${ctl}</li>`;
  }
  function panelFam() {
    const U = L.ui, law = S.sp && S.sp.type === 'bequest';   // legs obligatoire : l'école et le reste sont fixés par la loi
    return `
    <fieldset class="pick"><legend>${U.who}</legend><div class="two">${[['m', U.man], ['f', U.woman]].map(([v, x]) => `<button type="button" data-sex="${v}" aria-pressed="${S.sex === v}">${x}</button>`).join('')}</div></fieldset>
    <h2 class="h3">${t(U.alive)}</h2><p class="help">${t(U.aliveHelp)}</p>
    ${GROUPS.filter(([g]) => !(g === 'grandkids' && S.sp && S.sp.type === 'bequest')).map(([g, ks]) => { ks = ks.filter(k => k !== (S.sex === 'm' ? 'H' : 'W')); const n = ks.reduce((a, k) => a + (S.heirs[k] || 0), 0); return `<details class="grp" data-g="${g}" ${S.open[g] || n ? 'open' : ''}><summary><span>${U.groups[g]}</span>${n ? `<b>${n}</b>` : ''}</summary><ul>${ks.map(row).join('')}</ul>${U.hints[g] ? `<details class="hint"><summary>${t(U.hints[g][0])}</summary><p>${t(U.hints[g][1])}</p></details>` : ''}</details>`; }).join('')}
    ${law ? '' : `<fieldset class="pick"><legend>${U.school}</legend><div class="four">${SCHOOLS.map(v => `<button type="button" data-school="${v}" aria-pressed="${S.school === v}">${U.schools[v]}</button>`).join('')}</div><p class="help">${t(U.schoolHelp)}</p></fieldset>`}
    ${panelCase()}
    ${law || Mirath.SURPLUS[S.school].length < 2 ? '' : `<details class="adv" ${extraRule(S.school, S.surplus) ? 'open' : ''}><summary>${U.more}</summary><fieldset><legend>${U.surplusT}</legend>${Mirath.SURPLUS[S.school].map(v => `<label><input type="radio" name="surplus" id="sp-${v}" value="${v}" ${(extraRule(S.school, S.surplus) || 'radd') === v ? 'checked' : ''}><span>${U.surplus[v]}</span></label>`).join('')}</fieldset></details>`}
    <div class="acts"><button type="button" class="main" data-act="show">${icon('play')}${U.show}</button><button type="button" class="ghost" data-act="reset">${U.reset}</button>${undoState ? `<button type="button" class="ghost" data-act="undo">${icon('undo')}${U.undo}</button>` : ''}</div>`;
  }
  function panelMoney() {
    const U = L.ui, m = money(), f = (k, l) => `<label for="m-${k}">${l}<input id="m-${k}" data-m="${k}" inputmode="decimal" autocomplete="off" value="${esc(S.money[k])}" placeholder="0"></label>`;
    return `<h2 class="h3">${t(U.money)}</h2><p class="help">${t(U.moneyHelp)}</p><div class="cash"><div class="amt">${f('amount', U.amount)}<label for="m-cur">${U.currency}<select id="m-cur">${[...CURS, ...(S.money.cur === 'DIN' ? ['DIN'] : [])].map(c => `<option value="${c}" ${c === S.money.cur ? 'selected' : ''}>${c === 'DIN' ? DIN[S.lang] : c}</option>`).join('')}</select></label></div><p class="help">${t(U.moneyOwn)}</p>${f('fun', U.funeral)}${f('debt', U.debts)}${S.sex === 'm' ? `<p class="help">${t(U.moneyMahr)}</p>` : ''}${f('will', U.will)}</div><div id="netbox">${netBox(m)}</div><div class="acts"><button type="button" class="main" data-act="show">${icon('play')}${U.show}</button></div>`;
  }
  const netBox = m => !m.gross ? '' : `${m.over ? `<p class="warn">${t(L.ui.debtsOver)}</p>` : `<p class="net">${L.ui.net}<b>${cash(m.net)}</b></p>`}${m.capped && !m.over ? `<p class="warn">${t(L.ui.willCap.replace('{x}', cash(m.cap)))}</p>` : ''}`;
  function why(k) { const w = Story.why(steps, k); return w; }
  // un groupe : « chacun » ou « chacune », et son nom dans un tableau (la valeur montrée est celle d'une seule personne)
  const FEM = ['W', 'D', 'SD', 'FS', 'PS', 'MS'], apiece = k => FEM.includes(k) ? L.ui.eachF : L.ui.each;
  const inTable = (k, n, sub) => { const small = [sub === undefined ? L.heirs[k][1] : sub, n > 1 ? apiece(k) : ''].filter(Boolean).join(L.code === 'ar' ? '، ' : ', '); return `${L.heirs[k][0]}${n > 1 ? ` <bdi>×${n}</bdi>` : ''}${small ? `<small>${small}</small>` : ''}`; };
  // bouton « la preuve » : le nom lu à voix haute contient tout le texte affiché
  const proofBtn = (id, src) => { const n = srcName(src[0]), more = src.length > 1 ? ` <small>+${src.length - 1}</small>` : ''; return `<button type="button" class="proof" data-who="${id}" aria-label="${esc(n + (more && ` +${src.length - 1}`) + ', ' + L.ui.proof)}">${icon('sources')}<span>${n}</span>${more}</button>`; };
  function card(x) {
    const w = why(x.id), m = money(), nm = Story.cap1(Story.tidy(Story.heirName(L, x.id, x.n) + ' .', L).replace(/\s?\.$/, '')).replace(/,$/, ''), gets = x.state === 'gets';
    const each = x.n > 1 ? ` <small>${apiece(x.id)}</small>` : '';
    return `<li class="${x.state}" style="--c:${colorOf(x.id)}">${Avatar(x.id)}<div><h3 class="h4">${nm}</h3>${gets ? `<p class="big">${pct(x.each)}${each}</p><p class="det"><bdi class="fr">${x.each}</bdi>${m.net > 0 ? ` · ${cash(m.net * x.each.num())}` : ''}${x.n > 1 ? ` · ${L.ui.together} ${pct(x.share)}` : ''}</p><span class="bar"><i style="width:${x.share.num() * 100}%"></i></span>` : ''}<p class="why">${w.text.join(' ')}</p>${proofBtn(x.id, w.src)}</div></li>`;
  }
  // sous le nom de l'école : l'option choisie, seulement là où elle change le calcul
  const ruleTag = r => r.input.surplus !== 'radd' && (r.radd || !r.residue.zero) ? `<small>${L.ui.ruleTag[r.input.surplus]}</small>` : '';
  function compare() {
    const U = L.ui, all = SCHOOLS.map(s => Mirath.solve(cfg(s)));
    const ids = res.list.map(x => x.id), val = (r, k) => r.list.find(x => x.id === k).each, diff = ids.filter(k => all.some(r => val(r, k).cmp(val(all[0], k)) !== 0));
    const head = `<h2 class="h3">${t(U.compareT)}</h2>`;
    if (!diff.length) return `${head}<p class="same">${icon('check')}${t(U.compareSame)}</p>`;
    return `${head}<p class="help">${t(U.compareDiff)}</p><div class="scroll" tabindex="0"><table><thead><tr><td></td>${SCHOOLS.map((s, i) => `<th scope="col" class="${s === S.school ? 'me' : ''}">${U.schools[s]}${ruleTag(all[i])}</th>`).join('')}</tr></thead><tbody>${ids.map(k => `<tr><th scope="row">${inTable(k, res.list.find(x => x.id === k).n)}</th>${all.map(r => `<td class="${diff.includes(k) ? 'dif' : ''}">${val(r, k).zero ? '0' : pct(val(r, k))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  function panelRes() {
    const U = L.ui; if (!res.hasHeirs) return `<p class="empty">${t(U.resNone)}</p>`; if (X) return panelSp();
    const gets = res.list.filter(x => x.state === 'gets').sort((a, b) => b.share.cmp(a.share)), no = res.list.filter(x => x.state !== 'gets'), m = money();
    const B = Fiche.base(res), bs = U.fiche.base[B.kind].replace(/\{(\w)\}/g, (q, k) => nf(Number(B[k])));
    const grand = no.some(x => x.id === 'SS' || x.id === 'SD');
    return `<button type="button" class="main tofiche" data-act="fiche">${icon('sheet')}${U.fiche.open}</button>${m.gross ? `<div class="sumup">${netBox(m)}</div>` : ''}<h2 class="h3">${U.getsT}</h2><ul class="cards">${gets.map(card).join('')}</ul>
    ${!res.residue.zero ? `<h2 class="h3">${U.residueT}</h2><ul class="cards"><li style="--c:${GOLD}">${Avatar('#treasury')}<div><p class="big">${pct(res.residue)}</p><p class="det"><bdi class="fr">${res.residue}</bdi>${m.net > 0 ? ' · ' + cash(m.net * res.residue.num()) : ''}</p><p class="why">${steps.find(s => s.key === 'residue' || s.key === 'treasury').text}</p></div></li></ul>` : ''}
    ${no.length ? `<h2 class="h3">${U.blockedT}</h2><ul class="cards off">${no.map(card).join('')}</ul>` : ''}
    ${grand ? `<p class="note">${t(U.noteGrand)} <button type="button" class="lk" data-sp="bequest">${t(L.sp.go)}</button></p>` : ''}
    <section class="cmp">${compare()}</section>
    <p class="base">${t(bs)}${Fiche.rounded(gets) ? ' ' + t(U.rounded) : ''}</p>
    <p class="note strong">${t(U.check)}</p>
    <div class="acts"><button type="button" class="main" data-act="copy">${U.copy}</button><button type="button" class="ghost" data-act="show">${icon('again')}${U.replay}</button></div><textarea id="copybox" readonly hidden rows="8"></textarea>`;
  }
  // ---------- cas particuliers : les choix, dans l'onglet Famille
  const tog = (id, d, on, x) => `<button type="button" id="${id}" ${d} aria-pressed="${!!on}">${x}</button>`;
  const plus = (id, d, n, max, nm) => `<span class="step"><button type="button" id="dn-${id}" ${d} data-d="-1" aria-label="${esc(L.ui.remove + colon() + nm)}" ${n ? '' : 'disabled'}>−</button><output>${n}</output><button type="button" id="up-${id}" ${d} data-d="1" aria-label="${esc(L.ui.add + colon() + nm)}" ${n >= max ? 'disabled' : ''}>+</button></span>`;
  const flip = (id, d, on, nm) => `<button type="button" class="sw" role="switch" id="${id}" ${d} aria-checked="${!!on}" aria-label="${esc(nm)}"><i></i></button>`;
  const item = (av, a, b, ctl, on) => `<li class="${on ? 'on' : ''}">${av}<span class="lb"><b>${a}</b>${b ? `<small>${b}</small>` : ''}</span>${ctl}</li>`;
  // la femme enceinte est elle-même héritière : rappel si elle manque dans la famille
  const mum = () => { const r = S.sp && S.sp.type === 'unborn' && S.sp.rel, k = r === 'D' ? 'W' : r === 'F' || r === 'M' ? 'M' : ''; return k && !S.heirs[k] ? k : ''; };
  function panelCase() {
    const P = L.sp, sp = S.sp, face = { unborn: '#baby', lost: '#lost', chain: '#heirs', bequest: '#will' }, lab = r => r === '-' ? P.no : r[0] === '?' ? P.odd : SpStory.label(L, r); let body = '';
    if (sp && sp.type === 'unborn') body = `<h3>${t(P.kinQ)}</h3><div class="opt">${Special.kins(S.sex).map(k => tog('kin-' + k, `data-kin="${k}"`, sp.rel === k, t(P.kin[k]))).join('')}</div>${mum() ? `<p class="note strong">${t(P.mum[mum()])}</p>` : ''}`;
    if (sp && sp.type === 'lost') body = `<h3>${t(P.lostQ)}</h3><p class="help">${t(P.lostHelp)}</p><div class="two">${Special.losts(S.sex, S.heirs).map(k => tog('lo-' + k, `data-kin="${k}"`, sp.rel === k, lab(k))).join('')}</div>`;
    if (sp && sp.type === 'chain') {
      const c = X || ask || {}, st = c.stages || [], now = c.can || [];
      const face1 = g => `${lab(g.id)}${g.n > 1 ? ` <bdi>×${g.n}</bdi>` : ''}`, more1 = g => [g.born ? P.fam(g.born) : '', g.tag ? `${P.rel(g.tag[0])}${colon()}${lab(g.tag[1]).toLocaleLowerCase(L.locale)}` : ''].filter(Boolean).join(L.code === 'ar' ? '، ' : ', ');
      body = !now.length && !st.length ? `<p class="help">${t(P.whoNo)}</p>` : sp.d.map((ev, i) => {
        const s1 = st[i], pool = s1 ? s1.before : now; let out = `<h3>${t(P.whoQ(i + 1))}</h3><div class="two">${pool.map(g => tog(`x${i}-${g.uid}`, `data-x="${i}.${g.uid}"`, ev.x === g.uid, face1(g) + (more1(g) ? `<small>${t(more1(g))}</small>` : ''))).join('')}</div>`;
        if (s1 && s1.part.zero) out += `<p class="note">${t(P.none)}</p>`;
        else if (s1) {
          // les liens certains sont montrés, ceux qui demandent un choix sont réglables, ceux qui ne donnent rien sont tus
          const weak = g => s1.opts[g.uid].every(k => k === '-' || k[0] === '?'), kin = s1.before.filter(g => s1.opts[g.uid] && (s1.opts[g.uid].length > 1 || s1.opts[g.uid][0] !== '-')).sort((a, b) => (s1.opts[b.uid].length > 1) - (s1.opts[a.uid].length > 1));
          const line = g => {
            const y = g.uid, o = s1.opts[y], l = s1.link[y], n = Object.values(l).reduce((a, b) => a + b, 0), nm = L.heirs[g.id][0] + (n > 1 ? ` <bdi>×${n}</bdi>` : '') + (more1(g) ? ` <small>${t(more1(g))}</small>` : '');
            return `<li>${Avatar(y)}<div><b>${nm}</b>${o.length < 2 ? `<small>${lab(Object.keys(l)[0])}</small>` : n < 2 ? `<span class="chips">${o.map(k => tog(`lk${i}-${y}-${k}`, `data-lk="${i}.${y}.${k}"`, l[k], lab(k))).join('')}</span>` : o.map(k => `<span class="cnt"><small>${lab(k)}</small>${plus(`lk${i}-${y}-${k}`, `data-lk="${i}.${y}.${k}"`, l[k] || 0, Math.min(n, Mirath.MAX[k] || n), lab(k))}</span>`).join('')}</div></li>`;
          }, rows = kin.filter(g => !weak(g)).map(line).join(''), odd = kin.filter(weak), set = odd.some(g => Object.keys(s1.link[g.uid]).some(k => k !== '-'));
          const room = k => Special.room(k, s1.B.input.heirs) + (ev.add[k] || 0), free = s1.can;
          out += `${rows ? `<h3>${t(P.linkQ)}</h3><ul class="lnk">${rows}</ul>` : ''}${odd.length ? `<details class="grp in" data-g="z${i}" ${S.open['z' + i] || set ? 'open' : ''}><summary><span>${t(P.notHere)}</span></summary><ul class="lnk">${odd.map(line).join('')}</ul></details>` : ''}<h3>${t(P.addQ)}</h3><p class="help">${t(P.addHelp)}</p>${GROUPS.map(([g, ks]) => { ks = ks.filter(k => free.includes(k)); const n = ks.reduce((a, k) => a + (ev.add[k] || 0), 0); return ks.length ? `<details class="grp in" data-g="2${g}" ${S.open['2' + g] || n ? 'open' : ''}><summary><span>${L.ui.groups[g]}</span>${n ? `<b>${n}</b>` : ''}</summary><ul>${ks.map(k => { const v = ev.add[k] || 0, d = `data-ad="${i}.${k}"`; return item(Avatar(k), L.heirs[k][0], L.heirs[k][1], Mirath.MAX[k] === 1 ? flip(`ad${i}-${k}`, `${d} data-d="${v ? -1 : 1}"`, v, lab(k)) : plus(`ad${i}-${k}`, d, v, room(k), lab(k)), v); }).join('')}</ul></details>` : ''; }).join('')}`;
        }
        return `<div class="br">${out}${i ? `<button type="button" class="ghost" data-ev="${i}">${P.delEv}</button>` : ''}</div>`;
      }).join('') + (st.length && st.length === sp.d.length && !c.full && now.length ? `<button type="button" class="ghost" id="ev-add" data-ev="add">${P.addEv}</button>` : '');
    }
    if (sp && sp.type === 'bequest') body = sp.br.map((b, i) => {
      const f = b.s === 'f' ? 1 : 0, par = S.sex === 'm' ? 0 : 1, d = k => `data-br="${i}.${k}"`, sw = (k, av, x) => item(Avatar(av), t(x), '', flip(`b${i}-${k}`, d(k), b[k], x), b[k]);
      return `<div class="br"><h3>${t(P.deadQ)}${sp.br.length > 1 ? ` <bdi>${i + 1}</bdi>` : ''}</h3><div class="two">${['m', 'f'].map((v, j) => tog(`b${i}-${v}`, `data-br="${i}.s.${v}"`, b.s === v, t(P.deadS[j]))).join('')}</div><ul>${item(Avatar('SS'), t(P.boys), '', plus(`b${i}-b`, d('b'), b.b, 15, P.boys), b.b)}${item(Avatar('SD'), t(P.girls), '', plus(`b${i}-g`, d('g'), b.g, 15, P.girls), b.g)}${sw('par', par ? 'F' : 'M', P.parQ[par])}${sw('sp', f ? 'H' : 'W', P.spQ[f])}${par && !b.par && !b.b && (S.heirs.S || S.heirs.D) ? sw('half', 'MB', P.halfQ) : ''}</ul>${sp.br.length > 1 ? `<button type="button" class="ghost" data-br="${i}.del">${P.del}</button>` : ''}</div>`;
    }).join('') + (sp.br.length < 6 ? `<button type="button" class="ghost" id="b-add" data-br="add">${P.add}</button>` : '') + `<p class="note">${t(P.law)}</p>`;
    return `<details class="grp spc" data-g="sp" ${S.open.sp || sp ? 'open' : ''}><summary><span>${t(P.t)}</span>${sp ? '<b>1</b>' : ''}</summary><div class="spb"><p class="help">${t(P.help)}</p><div class="opt pics">${Object.keys(P.pick).map(k => tog('sp-' + k, `data-sp="${k}"`, sp && sp.type === k, `${Avatar(face[k])}<span><b>${t(P.pick[k][0])}</b><small>${t(P.pick[k][1])}</small></span>`)).join('')}</div>${body}${sp ? `<button type="button" class="ghost offc" id="sp-off" data-sp="${sp.type}">${P.off}</button>` : ''}</div></details>`;
  }
  function editCase(d) {
    S.open.sp = 1; if (d.sp && S.seg === 'res') S.seg = 'fam';
    change(() => {
      let sp = S.sp && JSON.parse(JSON.stringify(S.sp)); const h = S.heirs;
      if (d.sp) {
        // les enfants d'un fils mort avant : dans la famille, ou dans la branche du legs
        if (sp && sp.type === 'bequest') for (const b of sp.br) if (b.s === 'm') { if (b.b) h.SS = (h.SS || 0) + b.b; if (b.g) h.SD = (h.SD || 0) + b.g; }
        if (sp && sp.type === d.sp) sp = null; else if (d.sp === 'chain') sp = { type: 'chain', d: [{ x: '', link: {}, add: {} }] };
        else if (d.sp === 'bequest') { sp = { type: 'bequest', br: [{ s: 'm', b: h.SS || 0, g: h.SD || 0, par: S.sex === 'm' ? !!h.W : !!h.H }] }; delete h.SS; delete h.SD; }
        else sp = { type: d.sp };
      } else if (d.kin) sp.rel = d.kin;
      else if (d.x) { const [i, u] = d.x.split('.'); sp.d = [...sp.d.slice(0, +i), { x: u, link: {}, add: {} }]; }   // un autre mort : les décès suivants sont à refaire
      else if (d.ev) { if (d.ev === 'add') sp.d.push({ x: '', link: {}, add: {} }); else sp.d.length = +d.ev; }
      else if (d.lk) {
        const [i, y, k] = d.lk.split('.'), st = X.stages[+i], l = sp.d[+i].link, o = l[y], opts = st.opts[y].filter(q => q !== k);
        if (!d.d) l[y] = { [k]: 1 }; else { const to = +d.d > 0 ? k : opts.find(q => (o[q] || 0) < (Mirath.MAX[q] || 99)), from = +d.d > 0 ? [...opts].reverse().find(q => o[q] > 0) : k; if (to && from && o[from]) { o[from]--; o[to] = (o[to] || 0) + 1; for (const q in o) if (!o[q]) delete o[q]; } }
        // une seule mère, un seul père : le choix fait ici libère les autres
        if (Mirath.MAX[k] === 1 && l[y][k]) for (const z in l) if (z !== y && l[z][k]) { const n = l[z][k]; delete l[z][k]; const q = st.opts[z].find(q => q !== k) || '-'; l[z][q] = (l[z][q] || 0) + n; }
        sp.d.length = +i + 1;
      } else if (d.ad) { const [i, k] = d.ad.split('.'), e = sp.d[+i], n = Math.max(0, Math.min(Mirath.MAX[k] || 30, (e.add[k] || 0) + +d.d)); if (n) e.add[k] = n; else delete e.add[k]; sp.d.length = +i + 1; }
      else if (d.br === 'add') sp.br.push({ s: 'm', b: 0, g: 0, par: S.sex === 'm' ? !!h.W : !!h.H });
      else { const [i, k, v] = d.br.split('.'), b = sp.br[+i]; if (k === 'del') sp.br.splice(+i, 1); else if (k === 's') b.s = v; else if (d.d) b[k] = Math.max(0, Math.min(15, b[k] + +d.d)); else b[k] = b[k] ? 0 : 1; }
      S.sp = sp;
    });
    if (d.sp) { const e = $('.spc'); if (e) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }

  // ---------- cas particuliers : les résultats
  const cell = f => f.zero ? '0' : pct(f), who1 = p => inTable(p.id, p.n, p.sub || undefined);
  const grid = (title, note, cols, rows) => `<h2 class="h3">${t(title)}</h2>${note ? `<p class="help">${t(note)}</p>` : ''}<div class="scroll" tabindex="0"><table><thead><tr><td></td>${cols.map(c => `<th scope="col" class="${c.me ? 'me' : ''}">${c.t}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><th scope="row">${r.t}</th>${r.v.map((f, i) => `<td class="${cols[i].hl || r.hl ? 'dif' : ''}">${cell(f)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  // le tableau propre à chaque cas
  function tableSp() {
    const P = L.sp, of = (r, k) => { const x = r.list.find(y => y.id === k); return x ? x.each : new Mirath.Fr(0); };
    if (X.type === 'chain') {   // une colonne par partage qui a donné quelque chose, puis le total
      const zero0 = new Mirath.Fr(0), turns = [0, ...X.stages.filter(s => !s.part.zero).map(s => s.i)];
      return grid(P.twoT, '', [...turns.map(i => ({ t: P.turn(i) })), { t: L.ui.total, hl: true }], X.people.map(p => ({ t: who1(p), v: [...turns.map(i => p.got[i] || zero0), p.each] })));
    }
    if (!X.hold) return ''; const zero = new Mirath.Fr(0), T = X.type, last = T === 'unborn' ? P.baby : `${L.heirs[X.rel][0]}<small>${P.gone[Mirath.MALE.has(X.rel) ? 0 : 1]}</small>`;
    const cases = [{ k: 'now', f: p => p.each, baby: zero }, ...X.births.map(b => ({ k: b.k, f: p => of(b.r, p.id), baby: b.baby }))], note = X.wait || X.left.zero ? '' : P.after[T], folk = [...X.people.map(p => ({ t: who1(p), f: c => c.f(p) })), { t: last, f: c => c.baby }];
    return folk.length > 4 ? grid(P.birthsT[T], note, cases.map(c => ({ t: P.births[c.k], hl: c.k === 'now' })), folk.map(p => ({ t: p.t, v: cases.map(p.f) }))) : grid(P.birthsT[T], note, folk.map(p => ({ t: p.t })), cases.map(c => ({ t: P.births[c.k], hl: c.k === 'now', v: folk.map(p => p.f(c)) })));
  }
  function compareSp() {
    const U = L.ui; if (X.type === 'bequest') return ''; const all = SCHOOLS.map(s => Special.calc(cfg(s), S.sp)), zero = new Mirath.Fr(0), val = (r, p) => { const q = r.need ? null : r.people.find(y => y.uid === p.uid); return q ? q.each : zero; };
    const rows = X.people.map(p => ({ t: who1(p), v: all.map(r => val(r, p)) })), same = rows.every(r => r.v.every(f => f.cmp(r.v[0]) === 0));
    if (same) return `<h2 class="h3">${t(U.compareT)}</h2><p class="same">${icon('check')}${t(U.compareSame)}</p>`;
    for (const r of rows) r.hl = r.v.some(f => f.cmp(r.v[0]) !== 0); return grid(X.hold ? L.sp.schoolsT : U.compareT, X.hold ? '' : U.compareDiff, SCHOOLS.map(s => ({ t: U.schools[s], me: s === S.school })), rows);
  }
  const leftName = () => X.hold ? L.sp.heldT[X.type] : L.ui.residueT, leftIcon = () => ({ unborn: '#baby', lost: '#lost' })[X.type] || '#treasury';
  const notesSp = () => (mum() ? `<p class="note strong">${t(L.sp.mum[mum()])}</p>` : '') + (X.type === 'chain' ? `<p class="note">${t(L.sp.only)}</p>` : '') + (X.odd && X.odd.length ? `<p class="note strong">${t(L.sp.oddNote)}</p>` : '') + (X.type === 'bequest' ? `${num(S.money.will) ? `<p class="note strong">${t(L.sp.will)}</p>` : ''}<p class="note">${t(L.sp.law)}</p>` : '');
  function cardSp(p) {
    const m = money(), got = !p.each.zero;
    return `<li class="${got ? 'gets' : 'blocked'}" style="--c:${colorOf(p.uid)}">${Avatar(p.uid)}<div><h3 class="h4">${p.name}</h3>${p.sub ? `<p class="kin">${p.sub}</p>` : ''}${got ? `<p class="big">${pct(p.each)}${p.n > 1 ? ` <small>${apiece(p.id)}</small>` : ''}</p><p class="det"><bdi class="fr">${p.each}</bdi>${m.net > 0 ? ` · ${cash(m.net * p.each.num())}` : ''}${p.n > 1 ? ` · ${L.ui.together} ${pct(p.share)}` : ''}</p><span class="bar"><i style="width:${p.share.num() * 100}%"></i></span>` : ''}<p class="why">${p.text.join(' ')}</p>${proofBtn(p.uid, p.src)}</div></li>`;
  }
  function panelSp() {
    const U = L.ui, P = L.sp, m = money(), by = (a, b) => b.share.cmp(a.share), gets = X.people.filter(p => !p.each.zero).sort(by), wait = X.hold ? X.people.filter(p => p.each.zero && !p.max.zero) : [], no = X.people.filter(p => p.each.zero && !wait.includes(p)), end = X.steps[X.steps.length - 1].text;
    const left = X.left.zero ? '' : `<h2 class="h3">${t(leftName())}</h2><ul class="cards"><li style="--c:${GOLD}">${Avatar(leftIcon())}<div><p class="big">${pct(X.left)}</p><p class="det"><bdi class="fr">${X.left}</bdi>${m.net > 0 ? ' · ' + cash(m.net * X.left.num()) : ''}</p>${X.hold ? `<p class="why">${end}</p>` : ''}</div></li></ul>`;
    return `<button type="button" class="main tofiche" data-act="fiche">${icon('sheet')}${U.fiche.open}</button>${m.gross ? `<div class="sumup">${netBox(m)}</div>` : ''}${gets.length ? `<h2 class="h3">${t(X.hold ? P.nowT : U.getsT)}</h2><ul class="cards">${gets.map(cardSp).join('')}</ul>` : ''}${left}${wait.length ? `<ul class="cards">${wait.map(cardSp).join('')}</ul>` : ''}
    <section class="cmp">${tableSp()}</section>${no.length ? `<h2 class="h3">${U.blockedT}</h2><ul class="cards off">${no.map(cardSp).join('')}</ul>` : ''}${notesSp()}<section class="cmp">${compareSp()}</section>${round2(gets)}
    <p class="note strong">${t(U.check)}</p><div class="acts"><button type="button" class="main" data-act="copy">${U.copy}</button><button type="button" class="ghost" data-act="show">${icon('again')}${U.replay}</button></div><textarea id="copybox" readonly hidden rows="8"></textarea>`;
  }
  function paintPanel(keep) {
    const U = L.ui, y = document.activeElement && document.activeElement.id;
    $('#segs').innerHTML = [['fam', U.segFam], ['money', U.segMoney], ['res', U.segRes]].map(([k, x]) => `<button type="button" role="tab" id="seg-${k}" aria-selected="${S.seg === k}" data-seg="${k}">${x}</button>`).join('');
    $('#panel').innerHTML = S.seg === 'fam' ? panelFam() : S.seg === 'money' ? panelMoney() : panelRes();
    if (y) { let e = document.getElementById(y); if (e && e.disabled) e = document.getElementById(y.replace('dn-', 'up-')); if (e) e.focus({ preventScroll: true }); }
  }
  function paintMini() {
    const left = X ? X.left : res.residue, bars = people().filter(x => !x.share.zero).map(x => `<i style="flex:${x.share.num()};background:${colorOf(x.uid)}"></i>`).join('') + (left.zero ? '' : `<i style="flex:${left.num()};background:${GOLD}"></i>`);
    $('#mini').innerHTML = `<div class="minibar">${bars}</div><button type="button" class="main" data-act="show" ${res.hasHeirs ? '' : 'disabled'}>${icon('play')}${L.ui.show}</button>`;
  }
  function paintTag() {
    const c = S.mode.startsWith('case:') && CASES.find(x => 'case:' + x.id === S.mode), U = L.ui;
    $('#v-calcul h1').innerHTML = t(c ? L.cases[c.id][0] : U.h1);
    $('#tag').innerHTML = S.mode === 'link' ? `<b>${U.fiche.received}</b><button type="button" data-act="mine">${U.make}</button>` : S.mode === 'mine' ? `<b>${U.mine}</b>${undoState ? `<button type="button" data-act="undo">${U.undo}</button>` : ''}` : `<b>${c ? U.caseTag : U.example}</b><button type="button" data-act="mine">${U.make}</button>`;
    if (X) $('#tag').insertAdjacentHTML('beforeend', `<b class="sp">${t(L.sp.on)}</b>`);
  }
  // le résumé à coller dans un message : parts, sources et lien
  function summary() {
    const pl0 = s => s.replace(/<[^>]+>/g, '');
    const U = L.ui.sum, m = money(), c = colon().replace('\u00A0', ' '), out = [U.title, S.sex === 'm' ? U.man : U.woman, U.school + c + L.ui.schools[X && X.type === 'bequest' ? Special.LAW.school : S.school], ...(X ? [pl0(t(L.sp.pick[X.type][0]))] : [])], pl = s => s.replace(/<[^>]+>/g, ''), nm = x => (x.name || Story.cap1(Story.heirName(L, x.id, x.n)).replace(/,$/, '')) + (x.sub ? ` (${x.sub})` : '');
    const net = m.over ? 0 : m.net, d = sheet(net), F = L.ui.fiche;
    if (net > 0) out.push(L.ui.net + c + pl(cash(net)));
    out.push('', U.gets + c.trimEnd()); for (const r of d.rows) out.push(`- ${nm(r)}${c}${pl(pct(r.each))}${r.n > 1 ? ' ' + apiece(r.kind || r.id) : ''} (${r.each})${r.amount !== null ? ' = ' + pl(cash(r.amount)) : ''}`);
    if (d.left) out.push(`- ${d.leftName || L.ui.residueT}${c}${pl(pct(d.left.share))}`);
    if (d.out.length) { out.push('', U.no + c.trimEnd()); d.out.forEach(x => out.push('- ' + nm(x))); }
    out.push('', F.src + c.trimEnd()); for (const k of d.refs) { if (k.startsWith('ij:')) { out.push(`- ${pl(srcName(k))} (${L.ui.consBook}, ${source(k).n.map(n => L.ui.consNo.replace('{n}', n)).join(L.code === 'ar' ? '، ' : ', ')})`); continue; } const x = L.src[k]; out.push('- ' + pl(t(x[0])) + (x[2] ? ` (${pl(t(x[2]))})` : SRC[k].b ? ` (${SRC[k].b.map(q => (L.code === 'ar' ? q[1] : q[0]) + (q[2] ? ' ' + q[2] : '')).join(L.code === 'ar' ? '، ' : ', ')})` : '')); }
    out.push('', U.made, SITE + '/' + Link.make()); return out.join('\n');
  }

  // ---------- la fiche finale
  const day = d => { try { if (typeof d === 'string') { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d); if (!m) return ''; d = new Date(+m[1], +m[2] - 1, +m[3]); } return new Intl.DateTimeFormat(L.locale, { dateStyle: 'long' }).format(d); } catch (e) { return ''; } };
  const sheet = net => X ? Fiche.special(X, { net }, digits(), leftName(), leftIcon()) : Fiche.data(res, steps, { net }, digits());
  function paintFiche() {
    const m = money(), F = L.ui.fiche, w = $('#paper'); if (!res.hasHeirs) { w.innerHTML = `<p class="empty">${t(L.ui.resNone)}</p>`; return; }
    const net = m.over ? 0 : m.net, d = sheet(net);
    w.innerHTML = Fiche.html(d, { tag: X ? L.sp.pick[X.type][0] : '', extra: X ? tableSp() : '', notes: X ? notesSp() : '', L, t, esc, icon, nf, pct, cash, names: S.mode === 'mine' ? S.names : {}, named: !S.mode.startsWith('case:'), day, sex: S.sex, school: X && X.type === 'bequest' ? Special.LAW.school : S.school, money: m, compare: X ? compareSp() : compare(), site: SITE, today: day(new Date()) });
    $('#fbar').innerHTML = `${ONSITE ? `<button type="button" class="main" data-act="print">${icon('print')}${F.print}</button>` : `<a class="main" href="${SITE}/${Link.make()}" target="_blank" rel="noopener">${icon('print')}${F.onSite}</a>`}<button type="button" class="ghost" data-act="link">${icon('link')}${F.link}</button><button type="button" class="ghost" data-act="back">${icon(L.dir === 'rtl' ? 'next' : 'back')}${F.back}</button>`;
  }

  // ---------- fiche : une personne, une preuve
  const refLinks = b => b.map(([lat, ar, page, sch, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${icon('out')}<span><b>${L.code === 'ar' ? ar : lat}</b>${page ? ` <bdi>${page}</bdi>` : ''}${sch ? `<small>${L.ui.schools[sch]}</small>` : ''}</span></a>`).join('');
  // un point de consensus : le texte du livre, son sens, sa page
  const point = n => `<p class="hadith" lang="ar" dir="rtl">${IJMA[n][2]}</p>${L.ijma[n] ? `<p class="sens">${t(L.ijma[n])}</p>` : ''}<div class="refs"><a href="${ijUrl(n)}" target="_blank" rel="noopener">${icon('out')}<span><b>${L.ui.consBook}</b> <bdi>${IJMA[n][1]}</bdi><small>${L.ui.consNo.replace('{n}', n)}</small></span></a></div>`;
  function proof(k, lvl = 'h3', keys = []) {
    if (k.startsWith('ij:')) return `<article class="src i"><${lvl}>${srcName(k)}</${lvl}>${source(k).n.map(point).join('')}</article>`;
    const s = SRC[k], x = L.src[k], pass = [...new Set(keys.flatMap(q => MARKS[q] || []))].map(q => PASS[q]).filter(q => q[0] === k);
    const ar = s.ar && pass.length ? s.ar.split(' ').map((w, i) => (pass.some(q => q[1] === i) ? '<mark>' : '') + w + (pass.some(q => q[2] === i) ? '</mark>' : '')).join(' ') : s.ar;
    const sens = x[1] && pass.length ? (x[1].match(/[^.]+\.\s*/g) || []).map((z, i) => pass.some(q => q[3] === i) ? `<mark>${t(z.trim())}</mark> ` : t(z)).join('') : x[1] && t(x[1]);
    return `<article class="src ${s.k}"><${lvl}>${t(x[0])}</${lvl}>${ar ? `<p class="${s.k === 'q' ? 'quran' : 'hadith'}" lang="ar" dir="rtl">${ar}</p>` : ''}${sens ? `<p class="sens">${sens}</p>` : ''}${x[2] ? `<p class="ref">${t(x[2])}</p>` : ''}<div class="refs">${s.k === 'q' ? `<a href="${s.url}" target="_blank" rel="noopener">${icon('out')}<span><b>${L.ui.openVerse}</b></span></a>` : ''}${refLinks(s.b || [])}</div>${x[1] && (s.k === 'q' || s.k === 'h') && L.ui.meaning ? `<p class="mean">${t(s.k === 'q' ? L.ui.meaning : L.ui.meaningH)}</p>` : ''}</article>`;
  }
  function openSheet({ proofs = [], who = null, keys = [] }) {
    let head = `<div class="shead"><h3>${L.ui.proof}</h3></div>`, d = $('#sheet');
    if (who && X) { const x = X.people.find(y => y.uid === who); if (!x) return; proofs = x.src; keys = x.keys || []; head = `<div class="shead">${Avatar(who)}<div><h3>${x.name}</h3>${x.sub ? `<small>${x.sub}</small>` : ''}<p class="big">${x.each.zero ? (X.wait || (X.hold && !x.max.zero) ? L.sp.held : L.ui.tagBlocked) : pct(x.each) + (x.n > 1 ? ` <small>${L.ui.each}</small>` : '')}</p></div></div>${x.text.map(z => `<p class="why">${z}</p>`).join('')}${x.more.map(([a, z]) => `<p class="why more"><b>${a}</b>${z}</p>`).join('')}`; }
    else if (who) { const x = res.list.find(y => y.id === who); if (!x) return; const w = why(who); proofs = w.src; keys = w.keys; head = `<div class="shead">${Avatar(who)}<div><h3>${Story.cap1(Story.heirName(L, who, x.n)).replace(/,$/, '')}</h3><p class="big">${x.state === 'gets' ? pct(x.each) + (x.n > 1 ? ` <small>${L.ui.each}</small>` : '') : x.state === 'blocked' ? L.ui.tagBlocked : L.ui.tagNothing}</p></div></div>${w.text.map(z => `<p class="why">${z}</p>`).join('')}<button type="button" class="ghost what" data-without="${who}">${icon('less')}${x.n > 1 ? L.ui.less : L.ui.without}</button>`; }
    $('#sheetbody').innerHTML = head + proofs.map(k => proof(k, 'h3', keys)).join('');
    $('#sheetclose').innerHTML = icon('close'); $('#sheetclose').setAttribute('aria-label', L.ui.close);
    if (!d.open) d.showModal(); const box = $('#sheetbody'), m = $('mark', box); box.scrollTop = 0;
    // passage surligné trop bas : on y va
    if (m) { const low = m.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom; if (low > -30) box.scrollTo({ top: low + box.clientHeight * .55, behavior: 'smooth' }); }
  }
  let toastT; const toast = m => { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3200); };

  // ---------- écran Comprendre
  function openLesson(id, play = true) {
    lesson = id; const l = LESSONS.find(x => x.id === id), n = LESSONS.indexOf(l);
    $('#lh').innerHTML = `<small>${L.ui.lesson} <bdi>${n + 1}</bdi></small>${t(L.lessons[id].t)}`; paintLessons();
    p2.load(lessonSteps(l, L), { at: 0, play, animate: true });
  }
  const pics = {}, lessonPic = l => pics[l.id] = pics[l.id] || drawPic(l);   // dessinée une fois
  const drawPic = l => { if (l.face) return Avatar(l.face); const c = l.seal, total = Object.values(c).reduce((a, b) => a + b, 0); return Shamsa.seal(Object.entries(c).map(([k, n]) => [n, colorOf(k)]), Math.max(24, total)); };
  // la liste est écrite une fois par langue ; ensuite, seuls les repères changent
  function paintLessons() {
    const ul = $('#llist'), key = S.lang; if (ul.dataset.l !== key) { ul.dataset.l = key; ul.innerHTML = LESSONS.map(l => `<li><button type="button" data-lesson="${l.id}"><span class="pic">${lessonPic(l)}<span class="nb"></span></span><span><b>${t(L.lessons[l.id].t)}</b><small>${t(L.lessons[l.id].d)}</small></span></button></li>`).join(''); }
    $$('button', ul).forEach((b, i) => { const id = LESSONS[i].id, n = $('.nb', b), seen = S.seen[id] ? '1' : '0'; b.setAttribute('aria-current', id === lesson); if (n.dataset.s !== seen) { n.dataset.s = seen; n.innerHTML = S.seen[id] ? icon('check') : `<bdi>${i + 1}</bdi>`; } });
  }

  // ---------- écran Cas célèbres
  function paintCases() {
    $('#clist').innerHTML = CASES.map(c => {
      const [ti, st, see] = L.cases[c.id], r = Mirath.solve({ sex: c.sex, heirs: c.h, school: c.school || S.school });
      return `<li><div class="hd"><div><h2 class="h3">${t(ti)}</h2><div class="folk">${Object.entries(c.h).map(([k, n]) => `<span>${Avatar(k)}${n > 1 ? `<b>×${n}</b>` : ''}</span>`).join('')}</div></div>${Shamsa.seal(r.list.filter(x => !x.share.zero).map(x => [x.share.num() * 24, colorOf(x.id)]))}</div><p>${t(st)}</p><p class="see">${t(see)}</p><div class="acts"><button type="button" class="main" data-case="${c.id}">${icon('play')}${L.ui.watch}</button><button type="button" class="ghost" data-proof="${c.src[0]}">${icon('sources')}${L.ui.proof}</button></div></li>`;
    }).join('');
  }
  function openCase(id) {
    const c = CASES.find(x => x.id === id); keepUndo(); S.sp = null;
    S.sex = c.sex; S.heirs = { ...c.h }; S.mode = 'case:' + id; if (c.school) S.school = c.school; S.surplus = 'radd'; S.seg = 'res';
    S.money = c.money ? { amount: String(c.money), cur: 'DIN', fun: '', debt: '', will: '' } : { amount: '', cur: S.money.cur === 'DIN' ? 'EUR' : S.money.cur, fun: '', debt: '', will: '' };
    go('calcul'); start();
  }

  // ---------- écran Sources
  function paintSources() {
    const U = L.ui, by = k => Object.keys(SRC).filter(x => SRC[x].k === k);
    const books = new Set(Object.values(SRC).flatMap(s => (s.b || []).map(b => (/\/book\/(\d+)/.exec(b[4]) || [])[1]).filter(Boolean))).size + 1, n = Object.keys(IJMA);
    $('#srcbody').innerHTML = `<p class="help count">${t(U.srcCount).replace('{a}', by('q').length).replace('{b}', by('h').length).replace('{c}', n.length).replace('{d}', books)}</p>
    <h2>${U.versesT}</h2><div class="grid2">${by('q').map(k => proof(k)).join('')}</div><h2>${U.hadithT}</h2><div class="grid2">${by('h').map(k => proof(k)).join('')}</div>
    <h2>${t(U.consT)}</h2><p class="help">${t(U.consSub)}</p><div class="faq ij">${Object.entries(THEMES).map(([g, a]) => `<details><summary>${L.src['b_' + g] ? t(L.src['b_' + g][0]) : U.groups[g]}<small>${nf(a.length)}</small></summary>${a.map(point).join('')}</details>`).join('')}</div>
    <h2>${U.booksT}</h2><div class="grid3">${by('b').map(k => proof(k)).join('')}</div><h2>${t(U.lawT)}</h2><div class="grid3">${by('l').map(k => proof(k)).join('')}</div>
    <h2>${U.faqT}</h2><div class="faq">${Object.keys(FAQ).map(k => `<details><summary>${t(L.faq[k][0])}</summary><p>${t(L.faq[k][1])}</p>${FAQ[k].length ? `<div class="proofs">${FAQ[k].map(x => `<button type="button" data-proof="${x}">${icon('sources')}<span>${srcName(x)}</span></button>`).join('')}</div>` : ''}</details>`).join('')}</div>
    <div class="grid2 last"><section><h2>${U.limitsT}</h2><ul class="lim">${L.limits.map(x => `<li>${t(x)}</li>`).join('')}</ul></section><section><h2>${U.testedT}</h2><p>${t(U.tested)}</p><p class="note strong">${t(U.foot)}</p></section></div><p class="same" id="saved"${saved ? '' : ' hidden'}>${icon('check')}${t(U.offline)}</p>`;
  }

  // ---------- navigation et langues
  function go(v, push = true) {
    if (!PAGES.includes(v) || (v === 'fiche' && !res.hasHeirs)) v = 'calcul'; const same = v === view; view = v;
    if (v === 'fiche') paintFiche();
    PAGES.forEach(x => { $('#v-' + x).hidden = x !== v; }); $$('[data-view]').forEach(b => b.setAttribute('aria-current', b.dataset.view === v ? 'page' : 'false'));
    document.body.dataset.view = v;
    if (v !== 'calcul') p1.pause(); if (v !== 'lecons') p2.pause();
    if (push && location.hash !== '#' + v) try { history.replaceState(null, '', '#' + v); } catch (e) { }
    if (!same) window.scrollTo(0, 0);
    dockPaint();
    if (v === 'lecons' && !p2.steps.length) openLesson(lesson, true);
  }
  function setLang(l) {
    S.lang = l; L = I18N[l]; const h = document.documentElement; h.lang = l; h.dir = L.dir; document.title = L.title; const U = L.ui;
    $$('[data-t]').forEach(e => { e.textContent = t(e.dataset.t.split('.').reduce((o, k) => o[k], U)); });
    $$('[data-l]').forEach(e => { const x = e.dataset.l.split('.').reduce((o, k) => o[k], U); e.title = x; e.setAttribute('aria-label', x); });
    $$('.navs').forEach(n => { n.innerHTML = VIEWS.map(v => `<button type="button" data-view="${v}" aria-current="${v === view ? 'page' : 'false'}">${icon(v)}<span>${U.nav[v]}</span></button>`).join(''); });
    $('#langs').innerHTML = LANGS.map(x => `<button type="button" data-lang="${x}" lang="${x}" aria-pressed="${x === l}" aria-label="${I18N[x].short}, ${I18N[x].label}">${I18N[x].short}</button>`).join(''); $('#langs').setAttribute('aria-label', U.lang);
    paintVoice(); paintCtl(); paintCases(); paintSources(); paintLessons(); save();
  }
  function relang(l) {
    const i = p1.i, j = p2.i, had = p2.steps.length; p1.pause(); p2.pause(); setLang(l); compute();
    p1.sig = p2.sig = ''; refresh({ animate: false }); if (i < p1.steps.length) p1.show(i, false);
    if (had) { openLesson(lesson, false); p2.show(j, false); } go(view, false);
  }
  function act(a) {
    if (a === 'show') start();
    else if (a === 'reset') { keepUndo(); S.sp = null; S.heirs = {}; S.names = {}; S.mode = 'mine'; refresh(); }
    else if (a === 'mine') { keepUndo(); S.sp = null; S.heirs = {}; S.mode = 'mine'; S.seg = 'fam'; if (S.money.cur === 'DIN') S.money = { amount: '', cur: 'EUR', fun: '', debt: '', will: '' }; refresh(); $('#side').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    else if (a === 'undo' && undoState) { const old = eachNow(); Object.assign(S, JSON.parse(undoState)); undoState = null; refresh(); paintDiff(old); }
    else if (a === 'fiche') go('fiche');
    else if (a === 'back') { S.seg = 'res'; paintPanel(); go('calcul'); }
    else if (a === 'print') window.print();
    else if (a === 'link') share(SITE + '/' + Link.make(), L.ui.fiche.shareText);
    else if (a === 'shareapp') share(SITE + (S.lang === 'fr' ? '/' : '/?l=' + S.lang), L.ui.h1);
    else if (a === 'install' && prompt) { prompt.prompt(); prompt = null; $('#install').hidden = true; }
    else if (a === 'copy') { const s = summary(), box = $('#copybox'); (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => toast(L.ui.copied)).catch(() => { box.hidden = false; box.value = s; box.focus(); box.select(); toast(L.ui.copyFail); }); }
  }
  function bind() {
    document.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.view) go(d.view); else if (d.lang) relang(d.lang); else if (d.act) act(d.act); else if (d.seg) { S.seg = d.seg; paintPanel(); save(); }
      else if (d.sex) change(() => { S.sex = d.sex; if (d.sex === 'm') { if (S.heirs.H) { delete S.heirs.H; S.heirs.W = 1; } } else if (S.heirs.W) { delete S.heirs.W; S.heirs.H = 1; } });
      else if (d.k && !d.ad) change(() => { const n = Math.max(0, Math.min(Mirath.MAX[d.k] || 30, (S.heirs[d.k] || 0) + +d.d)); if (n) S.heirs[d.k] = n; else delete S.heirs[d.k]; });
      else if (d.school) { const old = eachNow(); S.school = d.school; refresh(); paintDiff(old); paintCases(); }
      else if (d.sp || d.kin || d.x || d.lk || d.ad || d.ev || d.br) editCase(d);
      else if (d.without) without(d.without);
      else if (d.who) openSheet({ who: d.who }); else if (d.proof) openSheet({ proofs: [d.proof] });
      else if (d.lesson) { openLesson(d.lesson); $('#v-lecons').scrollIntoView({ block: 'start', behavior: 'smooth' }); } else if (d.case) openCase(d.case);
      else if (b.id === 'sheetclose') $('#sheet').close();
    });
    $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') e.target.close(); });
    document.addEventListener('toggle', e => { const g = e.target.dataset && e.target.dataset.g; if (g) { S.open[g] = e.target.open ? 1 : 0; save(); } }, true);
    // en quittant la case, la somme est réécrite : « 250.000 » devient « 250 000 », et chacun voit ce qui a été compris
    document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.m; if (!k) return; const v = num(e.target.value); e.target.value = S.money[k] = Montant.write(v, L.locale, digits()); save(); });
    document.addEventListener('change', e => { if (e.target.name === 'surplus') { S.surplus = e.target.value; refresh(); } if (e.target.id === 'm-cur') { S.money.cur = e.target.value; compute(); $('#netbox').innerHTML = netBox(money()); save(); } });
    document.addEventListener('input', e => { const q = e.target.dataset && e.target.dataset.nm; if (q) { if (S.mode !== 'mine') { S.mode = 'mine'; paintTag(); } if (e.target.value.trim()) S.names[q] = e.target.value; else delete S.names[q]; e.target.setAttribute('value', e.target.value); save(); } });
    document.addEventListener('click', e => { const a = e.target.closest('a[data-ref]'); if (!a) return; e.preventDefault(); const r = document.getElementById('ref-' + a.dataset.ref); if (r) { r.scrollIntoView({ block: r.offsetHeight > innerHeight * .8 ? 'start' : 'center', behavior: 'smooth' }); r.classList.remove('hit'); void r.offsetWidth; r.classList.add('hit'); } });
    window.addEventListener('beforeprint', () => { if (res.hasHeirs) paintFiche(); });
    document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.m; if (!k) return; const v = Montant.clean(e.target.value); if (v !== e.target.value) e.target.value = v; S.money[k] = v.trim(); if (S.mode === 'example') { S.mode = 'mine'; paintTag(); } compute(); p1.steps = X ? X.steps : res.hasHeirs ? steps : p1.steps; $('#netbox').innerHTML = netBox(money()); save(); });
    window.addEventListener('hashchange', () => { const h = location.hash.slice(1), o = Link.read(h); if (o) { receive(o); go('calcul', false); start(); } else if (PAGES.includes(h)) go(h, false); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { p1.pause(); p2.pause(); } });
    document.addEventListener('keydown', e => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || $('#sheet').open) return; const p = view === 'calcul' ? p1 : view === 'lecons' ? p2 : null; if (!p) return; const f = L.dir === 'rtl' ? -1 : 1; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const d = (e.key === 'ArrowRight' ? 1 : -1) * f; p.pause(); p.show(Math.max(0, Math.min(p.steps.length - 1, p.i + d))); } });
  }
  function boot(saved) {
    let o = saved && saved.lang ? saved : null; if (!o) try { o = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
    if (o) restore(o); const got = Link.read(location.hash), asked = new URLSearchParams(location.search).get('l'); if (got) receive(got);
    if (LANGS.includes(asked)) S.lang = asked; else if (!o && got && got.lang) S.lang = got.lang; else if (!o) { const n = (navigator.language || 'fr').slice(0, 2).toLowerCase(); if (LANGS.includes(n)) S.lang = n; }
    $('#defs').innerHTML = `<defs>${Avatar.defs}${Shamsa.defs}</defs>`; $$('[data-illu]').forEach(e => { e.innerHTML = Illus[e.dataset.illu](); });
    setLang(S.lang);
    stage1 = new Stage($('#stage1'), { onTap: k => { p1.pause(); openSheet({ who: k }); } });
    stage2 = new Stage($('#stage2'), {});
    const toFiche = p => { if (res.hasHeirs) $('.after', p.host).innerHTML = `<button type="button" class="main" data-act="fiche"><b>${L.ui.fiche.open}</b>${icon('sheet')}</button>`; };
    p1 = new Player($('#play1'), stage1, { end: toFiche });
    p2 = new Player($('#play2'), stage2, { end: p => { S.seen[lesson] = 1; save(); paintLessons(); const i = LESSONS.findIndex(l => l.id === lesson), nx = LESSONS[i + 1]; $('.after', p.host).innerHTML = nx ? `<button type="button" class="main" data-lesson="${nx.id}"><span>${L.ui.nextLesson}<b>${t(L.lessons[nx.id].t)}</b></span>${icon(L.dir === 'rtl' ? 'prev' : 'next')}</button>` : `<button type="button" class="main" data-act="tryit">${L.ui.tryIt}</button>`; } });
    $('#play2').addEventListener('click', e => { if (e.target.closest('[data-act=tryit]')) { go('calcul'); act('mine'); } });
    bind(); paintVoice(); paintCtl(); compute();
    const h = location.hash.slice(1), first = PAGES.includes(h) ? h : 'calcul';
    refresh({ play: first === 'calcul' && (S.mode === 'example' || !!got), at: S.mode === 'example' || got ? 'start' : 'end', animate: true });
    go(first, false); Voice.init();
    let far = false; const dock = () => $('.dock').classList.toggle('dockmini', far && view === 'calcul'); dockPaint = dock;
    const seen = new IntersectionObserver(es => { far = es[es.length - 1].intersectionRatio < .2; dock(); }, { threshold: [0, .2, .4] }); seen.observe($('#stage1'));
    // ordinateur : une colonne bleue plus haute que l'écran se fige par le bas, pas par le haut
    const fit = () => $$('.split .field').forEach(f => { f.style.top = innerWidth >= 980 ? Math.min(0, innerHeight - f.offsetHeight) + 'px' : ''; }), ro = new ResizeObserver(fit); $$('.split .field').forEach(f => ro.observe(f)); addEventListener('resize', fit);
    let w = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - w) < 40) return; w = innerWidth; const i = p1.i; p1.sig = ''; if (X) { compute(); p1.steps = X.steps; } p1.family = family(); if (p1.steps[i]) p1.show(i, false); });
    try { if (window.claude && window.claude.hot) window.claude.hot.snapshot(() => S); } catch (e) { }
    if (ONSITE) {
      window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; $('#install').hidden = false; });
      window.addEventListener('appinstalled', () => { $('#install').hidden = true; });
      if ('serviceWorker' in navigator && location.protocol !== 'file:') { navigator.serviceWorker.ready.then(() => { saved = true; $('#saved').hidden = false; }); navigator.serviceWorker.register('/sw.js').catch(() => { }); }
    }
    document.documentElement.dataset.ready = '1';
  }
  return { boot, get state() { return S; }, get res() { return res; }, get special() { return X; }, get p1() { return p1; }, get p2() { return p2; }, go, openCase, openLesson, relang, words: x => Voice.words(x), link: Link };
})();
{ const hot = window.claude && window.claude.hot; if (hot && hot.ready) hot.ready(d => App.boot(d)); else App.boot(hot && hot.data); }