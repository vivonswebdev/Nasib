"""La voix : toutes les phrases (récits + leçons) se disent sans fraction « 1/6 » brute."""
from playwright.sync_api import sync_playwright
URL = (__import__('pathlib').Path(__file__).resolve().parent.parent / 'dist/index.html').as_uri()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = b.new_page(); pg.goto(URL); pg.wait_for_selector('html[data-ready="1"]'); pg.evaluate('App.p1.pause()')
    for l in ('fr', 'nl', 'en', 'ar'):
        pg.evaluate(f"App.relang('{l}')")
        r = pg.evaluate('''() => { const seen = new Set(), bad = []; let n = 0; const L = I18N[App.state.lang], sch = ['maliki','hanafi','shafii','hanbali']; let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
          const eat = z => { const w = App.words(z); n++; if (/\\d\\/\\d|undefined|\\{|\\}|</.test(w)) bad.push(w); if (/\\d+\\/\\d+/.test(z)) seen.add(w); };
          for (let i = 0; i < 3000; i++) { const sex = rnd() < .5 ? 'm' : 'f', h = {}; for (const k of Mirath.ORDER) if (k !== (sex === 'm' ? 'H' : 'W') && rnd() < .3) h[k] = Mirath.MAX[k] === 1 ? 1 : 1 + Math.floor(rnd() * 3); if (!Object.keys(h).length) continue; Story.build(Mirath.solve({ sex, heirs: h, school: sch[i % 4], surplus: 'radd' }), L, {}).forEach(q => eat(q.say)); }
          LESSONS.forEach(x => lessonSteps(x, L).forEach(q => eat(q.say)));
          const pick = [...seen].filter(z => z.length < 130).filter((z, i) => i % 23 === 0).slice(0, 9); return { n, bad: bad.slice(0, 5), pick }; }''')
        print(l, r['n'], 'phrases,', len(r['bad']), 'mauvaise(s)', r['bad']); [print('    ', z) for z in r['pick']]
    b.close()
