"""Audit d'accessibilité (axe-core) : 4 écrans + fiche ouverte, clair et sombre, français et arabe."""
from playwright.sync_api import sync_playwright
URL = (__import__('pathlib').Path(__file__).resolve().parent.parent / 'dist/index.html').as_uri()
AXE = open(__import__('os').environ.get('AXE', 'node_modules/axe-core/axe.min.js'), encoding='utf-8').read()   # npm i axe-core
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for w in (390, 1280):
        for th in ('light', 'dark'):
            for lg in ('fr', 'ar'):
                c = b.new_context(viewport={'width': w, 'height': 844}, is_mobile=w < 700, has_touch=w < 700); pg = c.new_page(); pg.goto(URL); pg.wait_for_selector('html[data-ready="1"]')
                pg.evaluate(f"document.documentElement.dataset.theme='{th}';App.relang('{lg}');App.p1.pause()"); pg.add_script_tag(content=AXE); pg.add_style_tag(content='*,*::before,*::after{transition:none!important;animation:none!important}')
                def run(tag):
                    global bad
                    pg.wait_for_timeout(120); r = pg.evaluate("axe.run(document, {runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']})")
                    for v in r['violations']:
                        bad += 1; print(f"{w} {th} {lg} {tag} : [{v['impact']}] {v['id']} ×{len(v['nodes'])} — {v['nodes'][0]['target'][0]} — {(v['nodes'][0]['any'] or v['nodes'][0]['all'] or v['nodes'][0]['none'] or [{'message':''}])[0]['message'][:150]}")
                pg.evaluate("App.p1.show(App.p1.steps.length-1,false)"); run('famille'); pg.evaluate("document.querySelector('#seg-money').click()"); run('montant'); pg.evaluate("document.querySelector('#seg-res').click()"); run('résultat')
                pg.evaluate("document.querySelector('.cards [data-who]').click()"); run('fiche'); pg.evaluate("document.querySelector('#sheet').close()")
                pg.evaluate("App.p1.show(3,false)"); run('étape 4')
                pg.evaluate("App.go('fiche')"); run('fiche finale')
                # une personne disparue, puis quatre décès : panneau ouvert, résultat, fiche
                for nm, h in (('disparu', '#f=m.W2.S3.D2.M1.zlS.maliki'), ('quatre décès', '#f=f.H1.D1.M1.zcH.l_D_o_1.n_W_1.n_F_1.n_M_1.zcD.n_S_2.n_D_1.zcM.n_H_1.n_FB_2.hanafi')):
                    pg.evaluate("h => { const o = App.link.read(h); Object.assign(App.state, { sex: o.sex, heirs: o.heirs, school: o.school, surplus: 'radd', sp: o.sp, mode: 'mine', seg: 'fam', names: {} }); App.relang(App.state.lang); App.go('calcul'); App.p1.pause(); document.querySelectorAll('#panel details').forEach(d => { d.open = true; }); }", h); run(nm + ', famille'); pg.evaluate("App.p1.show(App.p1.steps.length - 1, false); document.querySelector('#seg-res').click()"); run(nm + ', résultat'); pg.evaluate("App.go('fiche')"); run(nm + ', fiche')
                for v in ('lecons', 'cas', 'sources'): pg.evaluate(f"App.go('{v}');App.p2.pause()"); run(v)
                c.close()
    b.close()
print('problèmes :', bad)
