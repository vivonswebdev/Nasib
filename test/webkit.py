"""Le moteur de Safari (WebKit) : chemin principal, cas particuliers, fiche, arabe, mise en page.
   Il faut WebKitGTK (MiniBrowser et WebKitWebDriver), Selenium et un écran (Xvfb). Ce n'est pas un vrai iPhone."""
import os, pathlib, sys, threading, time
os.environ.setdefault('DISPLAY', ':99')
ROOT = pathlib.Path(__file__).resolve().parent.parent; sys.path.insert(0, str(ROOT / 'outils')); import serveur
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.webkitgtk.options import Options
from selenium.webdriver.webkitgtk.service import Service
PORT = 8127; s = serveur.serve(PORT); threading.Thread(target=s.serve_forever, daemon=True).start(); U = f'http://127.0.0.1:{PORT}/'
ok, bad = 0, []
def check(c, m):
    global ok
    if c: ok += 1
    else: bad.append(m); print('  RATÉ', m)
o = Options(); o.binary_location = os.environ.get('WEBKIT', '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser'); o.add_argument('--automation')
d = webdriver.WebKitGTK(options=o, service=Service('/usr/bin/WebKitWebDriver')); d.set_window_size(430, 900); js = d.execute_script
def ready(t=10):
    end = time.time() + t
    while time.time() < end:
        try:
            if js('return document.documentElement.dataset.ready') == '1': return
        except Exception: pass
        time.sleep(.1)
    check(False, 'la page ne démarre pas')
def go(h=''):
    d.get('about:blank'); d.get(U + h); ready(); js("window.__e = []; addEventListener('error', e => __e.push(e.message)); addEventListener('unhandledrejection', e => __e.push(String(e.reason)))")
def click(sel): e = d.find_element(By.CSS_SELECTOR, sel); js('arguments[0].scrollIntoView({block:"center"})', e); time.sleep(.15); e.click(); time.sleep(.1)
people = lambda: dict(js('return App.special.people.map(p => [p.uid, String(p.each)])'))
wide = lambda tag: check(js('return document.documentElement.scrollWidth <= document.documentElement.clientWidth'), f'{tag} : la page déborde')
try:
    go(); print(d.capabilities.get('browserName'), d.capabilities.get('browserVersion')); check(js('return document.fonts.size') >= 5, 'polices chargées'); wide('accueil')
    # l'animation avance toute seule, avec des pièces qui volent
    js('App.p1.show(0, false); App.p1.play && App.p1.play()') ; fly, seen, end = 0, set(), time.time() + 75
    while time.time() < end:
        i, on, n, f = js("return [App.p1.i, App.p1.on, App.p1.steps.length, document.querySelectorAll('#stage1 .fly').length]"); seen.add(i); fly = max(fly, f)
        if not on and i == n - 1: break
        time.sleep(.12)
    check(i == n - 1 and len(seen) == n, f'toutes les étapes passent {sorted(seen)} sur {n}'); check(fly > 0, 'des pièces volent'); time.sleep(.8)
    check(js("return [...document.querySelectorAll('#stage1 .node')].map(n => n.querySelector('.pill').innerText.replace(/\\u00a0/g, ' ')).join('|')").split('|').count('16,67 %') == 2, 'pourcentages de l’exemple')
    # composer une famille en touchant l'écran
    click('#tag button'); click('#up-S'); click('#up-S'); click('#up-D'); click('#sw-M'); check(js('return JSON.stringify(App.state.heirs)') == '{"S":2,"D":1,"M":1}', 'famille composée ' + js('return JSON.stringify(App.state.heirs)'))
    check(js("return App.res.list.map(x => x.id + ' ' + x.each).join()") == 'S 1/3,D 1/6,M 1/6', 'parts ' + js("return App.res.list.map(x => x.id + ' ' + x.each).join()"))
    click('#seg-money'); e = d.find_element(By.ID, 'm-amount'); e.send_keys('250.000'); click('#seg-res'); t = js("return document.querySelector('#panel').innerText.replace(/[\\u00a0\\u202f]/g, ' ')"); check('250 000 €' in t and '83 333,33 €' in t and '41 666,67 €' in t, 'montants'); wide('résultat')
    # une personne disparue, en touchant l'écran
    click('#seg-fam'); click('.spc>summary'); click('#sp-lost'); check(people() == {'S': '5/21', 'D': '5/42', 'M': '1/6'}, f'disparu {people()}')
    for h, want in [('#f=f.H1.D1.M1.zcH.l_D_o_1.n_W_1.n_F_1.n_M_1.zcD.n_S_2.n_D_1.zcM.n_H_1.n_FB_2.hanafi.fr', {'W~n': '1/16', 'F~n': '1/8', 'M~n': '1/16', 'S~n2': '3/16', 'D~n2': '3/32', 'H~n3': '9/64', 'FB~n3': '9/128'}), ('#f=m.W1.S1.D1.zuD.hanafi.fr', None), ('#f=m.W1.S1.b_m_2_1_110.maliki.fr', None)]:
        go(h); js('App.p1.pause(); App.p1.show(App.p1.steps.length - 1, false)'); check(not want or people() == want, f'{h[:20]} {people()}'); wide(h[:20]); js("App.go('fiche')"); time.sleep(.3); wide('fiche ' + h[:20]); check(js("return document.querySelectorAll('#paper .sr>li').length") > 2, 'sources dans la fiche')
    # quatre langues, quatre écrans
    for lg, dr in [('ar', 'rtl'), ('nl', 'ltr'), ('en', 'ltr'), ('fr', 'ltr')]:
        js(f"App.relang('{lg}')"); check(js('return document.documentElement.dir') == dr, f'sens de lecture {lg}')
        for v in ['calcul', 'lecons', 'cas', 'sources']: js(f"App.go('{v}')"); time.sleep(.15); wide(f'{lg} {v}')
    check(js('return __e.length') == 0, f"erreurs {js('return __e')}"); d.save_screenshot(os.environ.get('PHOTO', '/tmp/webkit.png'))
finally: d.quit()
print(f'\nWebKit : {ok} vérifications justes, {len(bad)} ratée(s)'); [print(' -', x[:300]) for x in bad]; sys.exit(1 if bad else 0)
