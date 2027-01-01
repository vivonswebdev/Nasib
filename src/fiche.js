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
    const head = `<header class="ph"><svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#FFC02E" d="M20 1l5.300 6.700 8.200-1.200-1.200 8.200L39 20l-6.700 5.300 1.200 8.200-8.200-1.200L20 39l-5.300-6.700-8.200 1.200 1.200-8.200L1 20l6.700-5.300-1.200-8.200 8.200 1.200Z"/><circle cx="20" cy="20" r="7.500" fill="#12347C"/><circle cx="20" cy="20" r="3" fill="#fff"/></svg><div><h2>${t(U.sum.title)}</h2><p>${put(F.made.replace('{d}', ''), {})}<bdi>${h.today}</bdi></p></div></header>
    <div class="who">${h.named ? `${field('nm-dead', 'dead', h.sex === 'm' ? F.deadM : F.deadF)}<label for="nm-date"><span>${F.date}</span>${field('nm-date', 'date', F.date, 'date')}<b class="pd">${h.day(h.names.date)}</b></label>` : ''}<p><b>${h.sex === 'm' ? U.sum.man : U.sum.woman}</b><b>${U.sum.school}${L.code === 'fr' ? '\u00A0' : ''}: ${U.schools[h.school]}</b>${h.tag ? `<b>${t(h.tag)}</b>` : ''}</p></div>`;
    const before = !money ? '' : `<h3>${t(F.before)}</h3><table class="pre"><tbody>${[[U.amount, m.gross], [U.funeral, -m.fun], [U.debts, -m.debt], [U.will + (m.capped ? ` (${F.cut})` : ''), -m.will]].filter(r => r[1]).map(([x, v]) => `<tr><th scope="row">${x}</th><td>${v < 0 ? '−\u00A0' : ''}${cash(Math.abs(v))}</td></tr>`).join('')}<tr class="sum"><th scope="row">${U.net}</th><td>${cash(d.net)}</td></tr></tbody></table>`;
    // une personne : sa part ; puis, si elles sont plusieurs, le total du groupe ; puis les noms
    const cols = money ? 4 : 3, row = (c, x) => `<tr role="row"${c}>${x}</tr>`, cell = x => `<td role="cell">${x}</td>`, wide = (c, x) => row(` class="${c}"`, `<td role="cell" colspan="${cols}">${x}</td>`);
    const part = (f, a) => cell(`<bdi class="fr">${f}</bdi><small>${put(F.parts, { a, b: d.t })}</small>`);
    const line = r => `<tbody role="rowgroup" style="--c:${colorOf(r.id)}">${row('', `<th role="rowheader" scope="row"><span class="hn">${Avatar(r.id)}<span>${who(r)}${rf(r.refs)}</span></span></th>${part(r.each, r.partsEach)}${cell(`<b>${pct(r.each)}</b>${each(r)}`)}${money ? cell(cash(r.amount)) : ''}`)}${r.n > 1 ? wide('tg', `${Story.cap1(U.together)}${L.code === 'fr' ? '\u00A0' : ''}: <bdi class="fr">${r.share}</bdi>${sep}${pct(r.share)}${money ? sep + cash(r.amount * r.n) : ''}`) : ''}${r.n > 12 || !h.named ? '' : wide('nr', names(r))}</tbody>`;
    const rest = !d.left ? '' : `<tbody role="rowgroup">${row('', `<th role="rowheader" scope="row"><span class="hn">${Avatar(d.leftIcon || '#treasury')}<span>${d.leftName || U.residueT}</span></span></th>${part(d.left.share, d.left.parts)}${cell(`<b>${pct(d.left.share)}</b>`)}${money ? cell(cash(d.left.amount)) : ''}`)}</tbody>`;
    const result = `<h3>${t(F.result)}</h3><div class="minibar">${d.rows.map(r => `<i style="flex:${r.share.num()};background:${colorOf(r.id)}"></i>`).join('')}${d.left ? `<i style="flex:${d.left.share.num()};background:#8FA3C8"></i>` : ''}</div>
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
if (typeof module !== 'undefined') module.exports = Fiche;
