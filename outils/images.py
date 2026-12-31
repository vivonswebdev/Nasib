#!/usr/bin/env python3
"""Dessine les icônes et l'image d'aperçu du site avec l'app elle-même (rosace, personnages).
   À relancer seulement si le logo ou le style change : python3 outils/images.py"""
import pathlib, sys, threading
sys.path.insert(0, str(pathlib.Path(__file__).parent)); import serveur
from playwright.sync_api import sync_playwright
OUT = serveur.ROOT / 'src/site'
LOGO = '<path fill="#FFC02E" d="M20 1l5.300 6.700 8.200-1.200-1.200 8.200L39 20l-6.700 5.300 1.200 8.200-8.200-1.200L20 39l-5.300-6.700-8.200 1.200 1.200-8.200L1 20l6.700-5.300-1.200-8.200 8.200 1.200Z"/><circle cx="20" cy="20" r="7.500" fill="#12347C"/><circle cx="20" cy="20" r="3" fill="#fff"/>'
s = serveur.serve(8124); threading.Thread(target=s.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for name, size, pad, radius in [('icone-192', 192, .15, .22), ('icone-512', 512, .15, .22), ('icone-pleine-512', 512, .24, 0), ('apple-touch-icon', 180, .17, 0)]:
        pg = b.new_page(viewport={'width': size, 'height': size})
        pg.set_content(f'<style>body{{margin:0;background:transparent}}div{{width:{size}px;height:{size}px;box-sizing:border-box;padding:{size * pad}px;background:#12347C;border-radius:{size * radius}px}}svg{{display:block;width:100%;height:100%}}</style><div><svg viewBox="0 0 40 40">{LOGO}</svg></div>')
        pg.screenshot(path=OUT / f'{name}.png', omit_background=radius > 0); pg.close()
    # aperçu : la rosace d'un vrai partage, entourée de sa famille
    pg = b.new_page(viewport={'width': 1200, 'height': 630}); pg.goto('http://localhost:8124/?l=fr'); pg.wait_for_selector('html[data-ready="1"]')
    pg.evaluate('''() => {
      App.p1.pause(); App.p1.show(App.p1.steps.length - 1, false); const st = document.querySelector('#stage1'), box = document.createElement('div'); box.id = 'og'; box.className = 'field';
      box.innerHTML = '<div class="txt"><p class="br"><svg viewBox="0 0 40 40">' + document.querySelector('.brand svg').innerHTML + '</svg>Nasib <span lang="ar">نصيب</span></p><h1>Qui hérite, et combien&nbsp;?</h1><p class="ln">L’héritage en islam, étape par étape, avec les sources.</p></div><div class="sc"></div>';
      document.body.innerHTML = ''; document.body.appendChild(box); box.querySelector('.sc').appendChild(st);
      const css = document.createElement('style'); css.textContent = '#og{width:1200px;height:630px;display:grid;grid-template-columns:520px 1fr;align-items:center;overflow:hidden}#og::before{opacity:.13}#og .txt{padding-left:64px}#og .br{font:700 44px/1 var(--disp);display:flex;align-items:center;gap:14px;margin:0}#og .br svg{width:58px}#og .br span{color:#FFC02E;margin-left:6px}#og h1{font-size:67px;line-height:1.06;text-align:left;margin:26px 0 18px}#og .ln{font-size:27px;line-height:1.35;color:#D3DEF6;margin:0}#og .sc{width:640px;zoom:1.12}*{transition:none!important;animation:none!important}'; document.head.appendChild(css);
      App.p1.stage.layout(); App.p1.stage.apply(App.p1.stage.snap, false); }''')
    pg.wait_for_timeout(500); pg.screenshot(path=OUT / 'og.png'); b.close()
print('images :', ', '.join(f"{f.name} {f.stat().st_size // 1024} Ko" for f in sorted(OUT.glob('*.png'))))
