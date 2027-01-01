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
