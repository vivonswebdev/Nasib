"""Mise en page : rien ne déborde, rien ne se chevauche, tout se lit et se touche.
   6 largeurs × 4 langues × 4 écrans, et la scène avec de petites et de très grandes familles."""
import sys
from playwright.sync_api import sync_playwright
URL = (__import__('pathlib').Path(__file__).resolve().parent.parent / 'dist/index.html').as_uri()
JS = r'''() => {
  const out = [], vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const de = document.documentElement, W = de.clientWidth; if (de.scrollWidth > W) out.push(`déborde ${de.scrollWidth} > ${W}`);   // innerWidth grandit avec ce qui dépasse : il cacherait le défaut
  const inner = e => e.closest('.scroll,dialog:not([open]),.skip,.flies');
  for (const e of document.querySelectorAll('body *')) {
    if (!vis(e) || inner(e) || e.closest('svg') || e.closest('#toast,.leave')) continue; const r = e.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1) out.push('hors écran : ' + e.tagName + '.' + e.className + ' ' + (e.textContent || '').trim().slice(0, 30) + ` ${Math.round(r.left)}→${Math.round(r.right)}`);
    if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) {
      const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 12.99) out.push(`texte ${fs}px : ${e.textContent.trim().slice(0, 30)}`);
      if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth && getComputedStyle(e).overflowX !== 'visible') out.push('texte coupé : ' + e.className + ' ' + e.textContent.trim().slice(0, 40));
      const range = document.createRange(); range.selectNodeContents(e); const q = range.getBoundingClientRect(), pr = e.getBoundingClientRect(); if (q.width > pr.width + 3 && !e.closest('.mid')) out.push('texte plus large que sa boîte : ' + e.tagName + '.' + e.className + ' ' + e.textContent.trim().slice(0, 40) + ` ${Math.round(q.width)}>${Math.round(pr.width)}`);
    }
  }
  for (const b of document.querySelectorAll('button,a[href],summary,select,input')) { if (!vis(b) || b.closest('.skip,dialog:not([open]),.leave') || b.disabled || b.type === 'radio') continue; const r = b.getBoundingClientRect(); if (r.height < 35.5 && !b.closest('.segs,.rf,.rl')) out.push(`petite cible ${Math.round(r.width)}×${Math.round(r.height)} : ${b.id || b.className} ${(b.textContent || '').trim().slice(0, 24)}`); if (!(b.textContent || '').trim() && !b.getAttribute('aria-label') && !b.id.startsWith('m-')) out.push('bouton sans nom : ' + b.className); }
  return [...new Set(out)];
}'''
STAGE = r'''(sel) => {
  const out = [], st = document.querySelector(sel), box = st.getBoundingClientRect(), ros = st.querySelector('.ros').getBoundingClientRect(), R = ros.width / 2, cx = ros.left + R, cy = ros.top + R;
  const items = [];
  for (const n of st.querySelectorAll('.node:not(.leave)')) for (const c of ['.face', '.name', '.sub', '.num', '.pill']) { const e = n.querySelector(c); if (!e || e.hidden || (c !== '.face' && !e.textContent)) continue; let r; if (c === '.face') r = e.getBoundingClientRect(); else { const g = document.createRange(); g.selectNodeContents(e); r = g.getBoundingClientRect(); if (c === '.pill' || c === '.num') r = e.getBoundingClientRect(); } if (r.width) items.push({ n, c, t: n.querySelector('.name').textContent + c, r }); }
  for (const a of items) {
    if (a.r.left < box.left - 1 || a.r.right > box.right + 1 || a.r.bottom > box.bottom + 1 || a.r.top < box.top - 7) out.push(`${a.t} sort de la scène (${Math.round(a.r.left - box.left)},${Math.round(a.r.top - box.top)} → ${Math.round(a.r.right - box.left)},${Math.round(a.r.bottom - box.top)} sur ${Math.round(box.width)}×${Math.round(box.height)})`);
    const px = Math.max(a.r.left, Math.min(cx, a.r.right)), py = Math.max(a.r.top, Math.min(cy, a.r.bottom)), d = Math.hypot(px - cx, py - cy); if (d < R * 98 / 100 - 1) out.push(`${a.t} touche la rosace (${Math.round(R - d)} px)`);
    for (const b of items) if (a.n !== b.n && a.t < b.t + '~' && items.indexOf(a) < items.indexOf(b)) { const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top); if (x > 1.5 && y > 1.5) out.push(`${a.t} × ${b.t} (${Math.round(x)}×${Math.round(y)})`); }
  }
  const mid = st.querySelector('.mid'), rr = R * 48 / 100 * 1; for (const e of mid.children) { const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); if (!r.width) continue; const far = Math.max(...[[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]].map(([x, y]) => Math.hypot(x - cx, y - cy))); if (far > rr + 5) out.push(`centre « ${e.textContent} » dépasse de ${Math.round(far - rr)} px`); }
  return out;
}'''
# le lecteur : à chaque étape, rien ne sort de sa carte
PLAY = r'''(sel) => { const out = [], c = document.querySelector(sel), q = c.getBoundingClientRect(); for (const e of c.querySelectorAll('*')) { if (e.closest('svg') && e.tagName !== 'svg') continue; const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (r.width && s.visibility !== 'hidden' && (r.right > q.right + 1 || r.left < q.left - 1)) out.push(`lecteur : ${e.tagName}.${e.className.baseVal ?? e.className} ${(e.textContent || '').trim().slice(0, 40)} ${Math.round(r.left)}→${Math.round(r.right)} sur ${Math.round(q.left)}→${Math.round(q.right)}`); } return out; }'''
FAMS = [
 ('exemple', 'm', {'W':1,'F':1,'M':1,'S':1,'D':1,'FB':1}),
 ('frères et sœurs', 'f', {'H':1,'M':1,'FB':2,'FS':2,'PB':1,'PS':1,'MB':2,'MS':2}),
 ('immense', 'm', {'W':4,'S':3,'D':12,'SS':10,'SD':10,'F':1,'M':1,'GF':1,'GMp':1,'GMm':1,'FB':12,'FS':10,'PB':3,'PS':3,'MB':3,'MS':3,'FBS':4,'PBS':4,'FU':4,'PU':4,'FUS':10,'PUS':10}),
 ('lointains', 'm', {'W':2,'GMp':1,'GMm':1,'FBS':3,'PBS':1,'FU':1,'PU':1,'FUS':2,'PUS':2}),
 ('grand-père', 'f', {'H':1,'M':1,'GF':1,'FB':1,'FS':1}),
 ('un oncle et un neveu', 'm', {'W':1,'FU':1,'FBS':1}),
 ('veuf seul', 'f', {'H':1}),
]
CAS = [
 ('naissance', '#f=m.W4.S2.D3.F1.M1.zuD.hanbali'), ('frère à naître', '#f=f.H1.M1.FB2.MB3.zuF.shafii'), ('naissance, malikite', '#f=m.W1.S1.zuD.maliki'),
 ('chaîne', '#f=m.W3.S4.D2.F1.M1.zcS.l_W_M_1.l_W_o_2.l_S_FB_2.l_S_PB_1.l_D_FS_1.l_D_PS_1.n_W_2.n_S_3.n_D_2.maliki'), ('chaîne, conjoint', '#f=f.H1.S2.D1.M1.zcH.l_S_S_2.l_D_D_1.n_W_1.n_FB_2.hanafi'),
 ('quatre décès', '#f=f.H1.D1.M1.zcH.l_D_o_1.n_W_1.n_F_1.n_M_1.zcD.n_S_2.n_D_1.zcM.n_H_1.n_FB_2.hanafi'), ('disparu', '#f=m.W2.S3.D2.M1.zlS.maliki'), ('disparu, grand-père', '#f=f.H1.GF1.FB2.FS1.zlPB.shafii'),
 ('legs', '#f=m.W2.M1.F1.S3.D4.b_m_3_2_110.b_f_2_1_100.b_m_0_4_010.maliki'), ('legs, mère', '#f=f.H1.S1.b_f_0_3_010.maliki'),
]
bad = 0
def show(tag, xs):
    global bad
    if xs: bad += len(xs); print(tag); [print('    ', x) for x in xs[:9]]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for w, h in [(int(x), 800) for x in sys.argv[1:]] or [(320, 568), (360, 740), (390, 844), (430, 932), (700, 900), (820, 1100), (1024, 768), (1440, 900)]:
        c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 900, has_touch=w < 900, locale='fr-BE'); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(URL); pg.wait_for_selector('html[data-ready="1"]'); pg.evaluate('App.p1.pause()'); pg.add_style_tag(content='*,*::before,*::after{transition:none!important;animation:none!important}')
        for lg in ['fr', 'nl', 'en', 'ar']:
            pg.evaluate(f"App.relang('{lg}')"); pg.evaluate("App.go('calcul')")
            for name, sex, hs in FAMS:
                pg.evaluate("([s,h]) => { App.state.sex = s; App.state.heirs = h; App.state.mode = 'mine'; App.state.open = {spouse:1,kids:1,parents:1,siblings:1,grandkids:1,grandparents:1,far:1}; App.state.seg = 'fam'; document.querySelector('[data-school=\"maliki\"]') ? 0 : document.querySelector('#seg-fam').click(); document.querySelector('[data-school=\"maliki\"]').click(); }", [sex, hs]); pg.wait_for_timeout(30)
                show(f'{w} {lg} scène {name} (fin)', pg.evaluate(STAGE, '#stage1'))
                pg.evaluate('App.p1.show(0,false)'); pg.wait_for_timeout(30); show(f'{w} {lg} scène {name} (début)', pg.evaluate(STAGE, '#stage1'))
                for i in range(pg.evaluate('App.p1.steps.length')): pg.evaluate(f'App.p1.show({i},false)'); show(f'{w} {lg} {name}, étape {i+1}', pg.evaluate(PLAY, '#play1'))
                if name in ('exemple', 'immense', 'frères et sœurs'):
                    pg.evaluate("document.querySelectorAll('.hint').forEach(d => { d.open = true; })"); show(f'{w} {lg} famille {name}', pg.evaluate(JS)); pg.evaluate("document.querySelector('#seg-res').click()"); show(f'{w} {lg} résultat {name}', pg.evaluate(JS)); pg.evaluate("document.querySelector('#seg-fam').click(); App.go('fiche')"); show(f'{w} {lg} fiche {name}', pg.evaluate(JS)); pg.evaluate("App.go('calcul')")
            pg.evaluate("document.querySelector('#seg-money').click()"); pg.fill('#m-amount', '1250000'); pg.fill('#m-will', '900000'); show(f'{w} {lg} montant', pg.evaluate(JS)); pg.evaluate("App.go('fiche')"); show(f'{w} {lg} fiche avec montants', pg.evaluate(JS)); pg.evaluate("App.go('calcul')")
            # cas particuliers : panneau, scènes, résultats et fiche
            for name, hsh in CAS:
                pg.evaluate("h => { const o = App.link.read(h); Object.assign(App.state, { sex: o.sex, heirs: o.heirs, school: o.school, surplus: 'radd', sp: o.sp, mode: 'mine', seg: 'fam', names: {} }); App.state.money = { amount: '1250000', cur: 'EUR', fun: '', debt: '', will: '' }; for (const k of ['spouse','kids','parents','siblings','grandkids','grandparents','far']) App.state.open['2' + k] = 1; document.querySelector('[data-school]') ? 0 : 0; App.relang(App.state.lang); App.go('calcul'); App.p1.pause(); }", hsh)
                n = pg.evaluate('App.p1.steps.length')
                for i in range(n): pg.evaluate(f'App.p1.show({i},false)'); show(f'{w} {lg} cas {name}, étape {i+1}', pg.evaluate(PLAY, '#play1'))
                for i in {0, 1, n // 2, n - 1}: pg.evaluate(f'App.p1.show({i},false)'); pg.wait_for_timeout(330 if i in (0, n - 1) else 30); show(f'{w} {lg} cas {name}, scène {i}', pg.evaluate(STAGE, '#stage1'))
                show(f'{w} {lg} cas {name}, panneau', pg.evaluate(JS)); pg.evaluate("document.querySelectorAll('.spb details').forEach(d => { d.open = true; })"); show(f'{w} {lg} cas {name}, panneau ouvert', pg.evaluate(JS)); pg.evaluate("document.querySelector('#seg-res').click()"); show(f'{w} {lg} cas {name}, résultat', pg.evaluate(JS)); pg.evaluate("App.go('fiche')"); show(f'{w} {lg} cas {name}, fiche', pg.evaluate(JS)); pg.evaluate("App.go('calcul'); App.state.sp = null; App.state.seg = 'fam'")
            pg.evaluate("App.relang(App.state.lang)")
            for lid in pg.evaluate('LESSONS.map(l => l.id)'):
                pg.evaluate("App.go('lecons')"); pg.evaluate(f"App.openLesson('{lid}', false)")
                for i in range(pg.evaluate('App.p2.steps.length')):
                    pg.evaluate(f'App.p2.show({i}, false)'); pg.wait_for_timeout(20); show(f'{w} {lg} leçon {lid} étape {i+1}', pg.evaluate(STAGE, '#stage2') + pg.evaluate(PLAY, '#play2'))
            show(f'{w} {lg} comprendre', pg.evaluate(JS))
            for v in ['cas', 'sources']: pg.evaluate(f"App.go('{v}')"); pg.wait_for_timeout(40); show(f'{w} {lg} {v}', pg.evaluate(JS))
            pg.evaluate("App.go('calcul')")
        if errs: show(f'{w} erreurs', errs)
        c.close()
    b.close()
print('défauts :', bad)
