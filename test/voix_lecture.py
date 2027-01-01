"""La voix pilote l'animation : essais avec une voix simulée (la vraie n'existe que dans Claude)."""
from playwright.sync_api import sync_playwright
URL = (__import__('pathlib').Path(__file__).resolve().parent.parent / 'dist/index.html').as_uri()
FAKE = '''(mode) => { const H = { line: [] }; let cur = null; window.TTS = { calls: [], stops: 0, rates: [] };
  const end = (o) => { const c = cur; cur = null; if (c) { clearTimeout(c.t); o ? c.no(o) : c.ok({ playedMs: 1 }); } };
  const ns = { speak(what, opt) { TTS.calls.push({ n: Array.isArray(what) ? what.length : 1, first: what[0].text, opt }); end({ code: 'stopped', reason: 'replaced' });
      if (mode === 'rate_limited' || mode === 'not_granted' || mode === 'busy') return Promise.reject({ code: mode });
      return new Promise((ok, no) => { let k = 0; const me = cur = { ok, no }; const next = () => { if (cur !== me) return; if (k >= what.length) return end(); H.line.forEach(f => f({ line: k, id: what[k].id })); k++; if (mode === 'viewer' && k === 2) { me.t = setTimeout(() => { if (cur === me) end({ code: 'stopped', reason: 'viewer_stopped' }); }, 150); return; } me.t = setTimeout(next, 260); }; me.t = setTimeout(next, 60); }); },
    stop() { TTS.stops++; end({ code: 'stopped', reason: 'stopped' }); return Promise.resolve(); }, setRate(r) { TTS.rates.push(r); return Promise.resolve(); }, onLine(f) { H.line.push(f); return () => { }; } };
  window.claude = { use: async n => n === 'tts' ? ns : null }; }'''
DEV = '''() => { window.DEVV = []; const synth = { cancel() { const u = this.u; this.u = null; if (u) { clearTimeout(this.t); u.onerror && u.onerror({ error: 'canceled' }); } }, getVoices: () => [{ lang: 'fr-FR' }, { lang: 'ar-SA' }], speak(u) { this.u = u; DEVV.push([u.lang, u.text]); this.t = setTimeout(() => { this.u = null; u.onend && u.onend(); }, 200); } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; Object.defineProperty(window.SpeechSynthesisUtterance.prototype, 'voice', { writable: true, value: null }); }'''
bad = []
def check(c, m): print('  ', 'ok  ' if c else 'RATÉ', m); bad.append(m) if not c else None
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    def page(script=None, arg=None):
        c = b.new_context(viewport={'width': 390, 'height': 844}, locale='fr-BE', is_mobile=True, has_touch=True); pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
        if script: pg.add_init_script(f'({script})({arg!r})' if arg is not None else f'({script})()')
        pg.goto(URL); pg.wait_for_selector('html[data-ready="1"]'); pg.wait_for_timeout(150); return pg
    V = '#play1 .voice'
    print('voix de Claude'); pg = page(FAKE, 'ok'); check(pg.locator(V).is_visible() and pg.get_attribute(V, 'aria-pressed') == 'false', 'bouton visible, éteint au départ'); check(pg.evaluate('TTS.calls.length') == 0, 'ne parle pas toute seule')
    pg.click(V); i0 = pg.evaluate('App.p1.i'); seen = []
    for _ in range(60):
        i = pg.evaluate('App.p1.i'); seen.append(i) if i not in seen else None
        if not pg.evaluate('App.p1.on'): break
        pg.wait_for_timeout(80)
    n = pg.evaluate('App.p1.steps.length'); check(seen == list(range(i0, n)), f'l’animation suit la voix {seen}'); check(pg.evaluate('TTS.calls.length') == 1 and pg.evaluate('TTS.calls[0].n') == n - i0, 'une seule lecture pour toutes les étapes'); check(pg.evaluate('TTS.calls[0].opt.language') == 'fr', 'langue française'); check(not pg.evaluate('App.p1.on'), 's’arrête à la fin')
    pg.click('#play1 .go'); pg.wait_for_timeout(700); k = pg.evaluate('App.p1.i'); pg.click('#play1 .go'); pg.wait_for_timeout(700); check(pg.evaluate('App.p1.i') == k or pg.evaluate('App.p1.i') == k + 1, 'pause arrête la voix et l’animation'); j = pg.evaluate('App.p1.i'); pg.wait_for_timeout(500); check(pg.evaluate('App.p1.i') == j, 'reste en pause')
    pg.click('#play1 .next'); check(pg.evaluate('TTS.calls.length') == 2, 'avancer à la main ne relance pas la voix'); pg.click(V); pg.click(V); pg.wait_for_timeout(80); check(pg.evaluate('TTS.calls[2].n') == 1, 'en pause, le bouton lit une seule phrase')
    pg.click('#play1 .go'); pg.wait_for_timeout(200); pg.click('#play1 .slow'); check(pg.evaluate('TTS.rates.length') == 1 and pg.evaluate('TTS.rates[0]') < 1, 'ralentir ralentit la voix'); check(not pg.errs, f'erreurs {pg.errs}')
    print('arrêt demandé par la personne'); pg = page(FAKE, 'viewer'); pg.click(V); pg.wait_for_timeout(900); check(pg.evaluate('App.p1.on') and pg.get_attribute(V, 'aria-pressed') == 'false', 'l’animation continue sans la voix'); check(not pg.locator('#toast.on').count(), 'sans message'); check(not pg.errs, f'erreurs {pg.errs}')
    print('trop de demandes'); pg = page(FAKE, 'rate_limited'); pg.click(V); pg.wait_for_timeout(200); check(pg.evaluate('App.p1.on') and pg.locator('#toast.on').count() == 1, 'message, et l’animation continue : ' + pg.inner_text('#toast')); check(not pg.errs, f'erreurs {pg.errs}')
    print('voix refusée'); pg = page(FAKE, 'not_granted'); pg.click(V); pg.wait_for_timeout(200); check(not pg.locator(V).is_visible(), 'bouton caché'); check(pg.evaluate('App.p1.on'), 'l’animation continue')
    print('micro occupé'); pg = page(FAKE, 'busy'); pg.click(V); pg.wait_for_timeout(200); check(pg.evaluate('App.p1.on') and pg.get_attribute(V, 'aria-pressed') == 'true' and pg.evaluate('TTS.calls.length') == 1, 'attend l’étape suivante sans boucler')
    print('voix de l’appareil'); pg = page(DEV); pg.evaluate("window.claude = undefined"); pg.click(V); 
    for _ in range(60):
        if not pg.evaluate('App.p1.on'): break
        pg.wait_for_timeout(500)
    d = pg.evaluate('DEVV'); check(len(d) >= n - 1 and d[0][0] == 'fr-FR' and not pg.evaluate('App.p1.on'), f'{len(d)} phrases lues en français jusqu’à la fin'); print('      ', d[2][1]); check(not any('/' in x[1] for x in d), 'fractions en toutes lettres'); check(not pg.errs, f'erreurs {pg.errs}')
    print('aucune voix'); pg = page("() => { Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: undefined }); }"); check(not pg.locator(V).is_visible(), 'bouton absent')
    print('boutons de partage'); pg = page(); check(not pg.locator('claude-share').is_visible(), 'cachés hors de Claude')
    for w in (320, 360, 390, 700, 1024, 1440):
        pg.set_viewport_size({'width': w, 'height': 800}); pg.evaluate("document.querySelectorAll('claude-share,claude-comment').forEach(e => e.hidden = false)"); pg.wait_for_timeout(60)
        for lg in ('fr', 'nl', 'ar'): pg.evaluate(f"App.relang('{lg}')"); r = pg.evaluate("[document.documentElement.scrollWidth - document.documentElement.clientWidth, Math.min(...[...document.querySelectorAll('.top>*')].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect().left)), Math.max(...[...document.querySelectorAll('.top>*')].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect().right)) - innerWidth, [...document.querySelectorAll('.top>*')].filter(e => e.offsetWidth).some((e, i, a) => a.some((f, j) => j > i && e.getBoundingClientRect().left < f.getBoundingClientRect().right - 1 && f.getBoundingClientRect().left < e.getBoundingClientRect().right - 1))]"); (r[0] <= 0 and r[1] >= 0 and r[2] <= 0 and not r[3]) or check(False, f'en-tête {w} {lg} {r}')
    check(True, 'en-tête vérifié avec le bouton Partager, de 320 à 1440 px'); b.close()
print('ratés :', len(bad))
