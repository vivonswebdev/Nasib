"""Fluidité : temps entre deux images pendant les animations, processeur ralenti 4 fois puis 6 fois."""
from playwright.sync_api import sync_playwright
URL = (__import__('pathlib').Path(__file__).resolve().parent.parent / 'dist/index.html').as_uri()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for slow in (1, 4, 6):
        c = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True); pg = c.new_page(); pg.goto(URL); pg.wait_for_selector('html[data-ready="1"]'); pg.evaluate('App.p1.pause()'); pg.wait_for_timeout(1500)
        cd = c.new_cdp_session(pg); cd.send('Emulation.setCPUThrottlingRate', {'rate': slow})
        r = pg.evaluate('''async () => {
          const out = {}, go = async (name, fn, ms = 1900) => { const d = []; let last = performance.now(), on = true; const f = n => { d.push(n - last); last = n; if (on) requestAnimationFrame(f); }; requestAnimationFrame(f); const t0 = performance.now(); fn(); const js = performance.now() - t0; await new Promise(r => setTimeout(r, ms)); on = false; d.shift(); d.sort((a, b) => a - b); out[name] = `images/s ${(1000 / (d.reduce((a, b) => a + b, 0) / d.length)).toFixed(0)}, 95 % sous ${d[Math.floor(d.length * .95)].toFixed(0)} ms, pire ${d[d.length - 1].toFixed(0)} ms, calcul ${js.toFixed(0)} ms`; };
          await go('voile', () => App.p1.show(2)); await go('pièces du reste', () => { App.p1.show(5, false); App.p1.show(6); }); await go('fin', () => App.p1.show(7));
          await go('ajout d’une personne', () => document.querySelector('#up-FS').click()); await go('leçon', () => { App.go('lecons'); App.openLesson('awl', false); App.p2.show(1); });
          return out; }''')
        print(f'processeur ÷{slow}'); [print('   ', k, ':', v) for k, v in r.items()]
        c.close()
    b.close()
