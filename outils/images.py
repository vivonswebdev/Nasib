#!/usr/bin/env python3
"""Dessine les icônes et l'image d'aperçu du site avec l'app elle-même (rosace, personnages).
   À relancer seulement si le logo ou le style change : node outils/logo.js && python3 build.py && python3 outils/images.py && python3 build.py"""
import pathlib, sys, threading
sys.path.insert(0, str(pathlib.Path(__file__).parent)); import serveur
from playwright.sync_api import sync_playwright
OUT = serveur.ROOT / 'src/site'
LOGO = (serveur.ROOT / 'src/logo.svg.txt').read_text('utf-8').strip()
LAPIS = 'radial-gradient(85% 85% at 38% 30%,#3A58C0,#1E3186 55%,#0F1850)'
s = serveur.serve(8124); threading.Thread(target=s.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for name, size, pad, radius in [('icone-192', 192, .1, .22), ('icone-512', 512, .1, .22), ('icone-pleine-512', 512, .19, 0), ('apple-touch-icon', 180, .115, 0)]:
        pg = b.new_page(viewport={'width': size, 'height': size})
        pg.set_content(f'<style>body{{margin:0;background:transparent}}div{{width:{size}px;height:{size}px;box-sizing:border-box;padding:{size * pad}px;background:{LAPIS};border-radius:{size * radius}px}}svg{{display:block;width:100%;height:100%;filter:drop-shadow(0 {size * .018}px {size * .022}px rgba(5,9,40,.55))}}</style><div><svg viewBox="0 0 40 40">{LOGO}</svg></div>')
        pg.screenshot(path=OUT / f'{name}.png', omit_background=radius > 0); pg.close()
    # aperçu : la rosace d'un vrai partage, entourée de sa famille, dans un double filet d'or
    pg = b.new_page(viewport={'width': 1200, 'height': 630}); pg.goto('http://localhost:8124/?l=fr'); pg.wait_for_selector('html[data-ready="1"]')
    pg.evaluate('''() => {
      App.p1.pause(); App.p1.show(App.p1.steps.length - 1, false); const st = document.querySelector('#stage1'), box = document.createElement('main'), defs = document.querySelector('#defs'); box.id = 'og';
      box.innerHTML = '<div class="field"><div class="txt"><p class="br"><svg viewBox="0 0 40 40">' + document.querySelector('.brand svg').innerHTML + '</svg>Nasib <span lang="ar">نصيب</span></p><h1>Qui hérite, et combien&nbsp;?</h1><p class="ln">L’héritage en islam, étape par étape, avec les sources.</p></div><div class="sc"></div></div>';
      document.body.innerHTML = ''; document.body.append(defs, box); box.querySelector('.sc').appendChild(st);
      const css = document.createElement('style'); css.textContent = '#og .field{width:1200px;height:630px;display:grid;grid-template-columns:540px 1fr;align-items:center;overflow:hidden;background:radial-gradient(360px 330px at 850px 50%,rgba(92,124,232,.5),rgba(92,124,232,0)),linear-gradient(#17256F,#1B2D7F 46%,#111B58)}#og .field::before{-webkit-mask-image:radial-gradient(420px 360px at 850px 50%,rgba(0,0,0,.1) 40%,#000);mask-image:radial-gradient(420px 360px at 850px 50%,rgba(0,0,0,.1) 40%,#000)}#og .field::after{content:"";inset:16px;height:auto;margin:0;background:none;border:1.500px solid #DCB55F;border-radius:22px;outline:1px solid rgba(220,181,95,.55);outline-offset:-8px}#og .txt{padding-left:72px}#og .br{font:700 46px/1.2 var(--disp);display:flex;align-items:center;gap:16px;margin:0}#og .br svg{width:70px}#og .br span{color:#EBCF8C;margin-left:6px}#og h1{font-size:71px;line-height:1.04;text-align:left;margin:22px 0 18px;letter-spacing:-.01em}#og .ln{font-size:27px;line-height:1.35;color:#D5DBF5;margin:0}#og .sc{width:620px;zoom:1.14}*{transition:none!important;animation:none!important}'; document.head.appendChild(css);
      App.p1.stage.layout(); App.p1.stage.apply(App.p1.stage.snap, false); }''')
    pg.wait_for_timeout(600); pg.screenshot(path=OUT / 'og.jpg', type='jpeg', quality=88); b.close()   # en JPEG : WhatsApp n'affiche pas un aperçu trop lourd
print('images :', ', '.join(f"{f.name} {f.stat().st_size // 1024} Ko" for f in sorted([*OUT.glob('*.png'), *OUT.glob('*.jpg')])))
