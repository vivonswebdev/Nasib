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
