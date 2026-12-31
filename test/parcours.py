"""Pilote l'app finale (dist/index.html) dans un vrai navigateur, comme un utilisateur.
   Compare ce qui est AFFICHÉ à l'écran avec le moteur de calcul."""
import json, re, sys
from playwright.sync_api import sync_playwright
URL = (__import__('pathlib').Path(__file__).resolve().parent.parent / 'dist/index.html').as_uri()
bad, ok = [], 0
def check(cond, msg):
    global ok
    if cond: ok += 1
    else: bad.append(msg); print('  RATÉ', msg)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    def ctx(w=390, h=844, **k):
        c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 700, locale=k.pop('locale', 'fr-BE'), **k)
        pg = c.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append('page: ' + str(e)))
        pg.on('console', lambda m: pg.errs.append('console: ' + m.text) if m.type == 'error' and 'accounts.google' not in m.text else None)
        pg.goto(URL); pg.wait_for_selector('html[data-ready="1"]'); return c, pg
    txt = lambda pg, s: pg.eval_on_selector(s, 'e => e.innerText')

    print('1. démarrage et lecture automatique')
    c, pg = ctx()
    check(pg.evaluate('App.p1.on') is True, "l'exemple se lance seul")
    check(pg.locator('#tag').inner_text().startswith('Exemple'), 'étiquette Exemple')
    n = pg.evaluate('App.p1.steps.length'); seen = set()
    for _ in range(140):
        seen.add(pg.evaluate('App.p1.i'))
        if not pg.evaluate('App.p1.on'): break
        pg.wait_for_timeout(450)
    check(seen == set(range(n)), f'toutes les étapes passent ({sorted(seen)} sur {n})')
    check(pg.evaluate('App.p1.i') == n - 1 and not pg.evaluate('App.p1.on'), "s'arrête à la fin")
    check(pg.locator('#stage1 .fly').count() == 0, 'plus aucune pièce en vol à la fin')
    pills = pg.eval_on_selector_all('#stage1 .node', 'ns => Object.fromEntries(ns.map(n => [n.querySelector(".name").textContent, n.querySelector(".pill").innerText]))')
    print('   ', pills)
    check(pills == {'Père': '16,7 %', 'Mère': '16,7 %', 'Frère': '', 'Épouse': '12,5 %', 'Fils': '36,1 %', 'Fille': '18,1 %'} or {k: v.replace('\u00a0', ' ') for k, v in pills.items()} == {'Père': '16,7 %', 'Mère': '16,7 %', 'Frère': '', 'Épouse': '12,5 %', 'Fils': '36,1 %', 'Fille': '18,1 %'}, f'pourcentages finaux {pills}')
    check(not pg.errs, f'erreurs {pg.errs}')

    print('2. composer sa famille')
    pg.click('#tag button'); pg.wait_for_timeout(500)
    check(pg.locator('#tag').inner_text().strip() == 'Ma famille' or 'famille' in pg.locator('#tag').inner_text(), 'mode Ma famille')
    check(pg.evaluate('Object.keys(App.state.heirs).length') == 0, 'famille vide')
    check(pg.locator('#mini .main').is_disabled(), 'bouton désactivé sans famille')
    pg.click('[data-sex="f"]'); check(pg.locator('#sw-H').count() == 1 and pg.locator('#up-W').count() == 0, 'femme : époux proposé, pas épouse')
    pg.click('#sw-H'); pg.click('#sw-M'); 
    pg.click('#up-FS'); pg.click('#up-FS')
    pg.click('#up-MS'); pg.click('#up-MS')
    pg.wait_for_timeout(200)
    check(pg.evaluate('JSON.stringify(App.state.heirs)') == '{"H":1,"M":1,"FS":2,"MS":2}', 'famille composée ' + pg.evaluate('JSON.stringify(App.state.heirs)'))
    tags = pg.eval_on_selector_all('.grp li.on', 'ls => ls.map(l => l.querySelector("b").textContent + " " + l.querySelector("em").innerText)'); print('   ', tags)
    check(pg.evaluate('App.res.awl.from + ">" + App.res.awl.to') == '6>10', 'réduction 6 vers 10')
    pg.click('.acts [data-act="show"]'); pg.wait_for_timeout(300)
    check(pg.evaluate('App.p1.on') and pg.evaluate('App.p1.i') == 0, 'Voir le partage relance depuis le début')
    check(pg.evaluate('App.state.seg') == 'res', 'passe au résultat')
    cards = pg.eval_on_selector_all('.cards li.gets', 'ls => ls.map(l => [l.querySelector("h3").innerText, l.querySelector(".big").innerText, l.querySelector(".det").innerText])'); print('   ', cards)
    check(len(cards) == 4, '4 héritiers affichés')

    print('3. écran = moteur, sur 400 familles tirées au sort')
    r = pg.evaluate('''() => {
      const bad = []; let seed = 77; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const S = App.state, sch = ['maliki','hanafi','shafii','hanbali']; let n = 0;
      for (let i = 0; i < 400; i++) {
        const sex = rnd() < .5 ? 'm' : 'f', heirs = {};
        for (const k of Mirath.ORDER) { if (k === (sex === 'm' ? 'H' : 'W')) continue; if (rnd() < .28) heirs[k] = Mirath.MAX[k] === 1 ? 1 : 1 + Math.floor(rnd() * Math.min(4, Mirath.MAX[k] || 4)); }
        if (!Object.keys(heirs).length) continue;
        S.sex = sex; S.heirs = heirs; S.mode = 'mine'; S.seg = 'res'; S.surplus = 'radd';
        document.querySelector('#seg-fam').click(); document.querySelector(`[data-school="${sch[i % 4]}"]`).click(); document.querySelector('#seg-res').click();
        const r = Mirath.solve({ sex, heirs, school: sch[i % 4], surplus: 'radd' }); n++;
        let sum = 0;
        for (const x of r.list) {
          const pill = document.querySelector(`#stage1 [data-k="${x.id}"]`) && App.p1.stage.nodes[x.id]; if (!pill) { bad.push('personne absente ' + x.id); continue; }
          const node = pill, t = node.querySelector('.pill').textContent, card = document.querySelector(`.cards [data-who="${x.id}"]`).closest('li');
          if (x.state === 'gets') {
            const want = (x.each.num() * 100), big = parseFloat(card.querySelector('.big').textContent.replace(/[\\s\\u00a0]/g, '').replace(',', '.'));
            if (Math.abs(big - want) > .006) bad.push(`${JSON.stringify(heirs)} ${x.id} carte ${big} attendu ${want}`);
            const last = parseFloat(t.split('×').pop().replace(/[\\s\\u00a0]/g, '').replace(',', '.')); if (Math.abs(last - want) > .051) bad.push(`${x.id} pastille ${t} attendu ${want}`);
            if (!card.querySelector('.why').textContent.trim()) bad.push('sans explication ' + x.id + JSON.stringify(heirs));
            sum += big * x.n;
          } else { if (t) bad.push('pastille sur un bloqué ' + x.id); if (!card.querySelector('.why').textContent.trim()) bad.push('bloqué sans explication ' + x.id + ' ' + JSON.stringify(heirs) + sch[i % 4]); }
        }
      }
      return { n, bad: bad.slice(0, 12), nb: bad.length };
    }''')
    print('   ', r['n'], 'familles affichées'); check(r['nb'] == 0, f"{r['nb']} écarts : {r['bad']}")
    check(not pg.errs, f'erreurs {pg.errs}'); c.close()

    print('4. les 12 cas célèbres')
    c, pg = ctx()
    for cid in pg.evaluate('CASES.map(c => c.id)'):
        pg.evaluate("App.go('cas')"); pg.click(f'[data-case="{cid}"]'); pg.wait_for_timeout(120)
        pg.evaluate('App.p1.pause()'); m = pg.evaluate('App.p1.steps.length')
        for i in range(m): pg.evaluate(f'App.p1.show({i})'); pg.wait_for_timeout(30)
        pg.wait_for_timeout(80)
        end = pg.eval_on_selector_all('#stage1 .node:not(.leave)', 'ns => ns.map(n => n.querySelector(".name").textContent + " " + (n.querySelector(".pill").innerText || "—")).join(" | ")')
        print('   ', cid, m, 'étapes :', end.replace('\u00a0', ' '))
        check('NaN' not in end and 'undefined' not in end, f'{cid} : {end}')
    check(not pg.errs, f'erreurs {pg.errs}')

    print('5. les 9 leçons, 4 langues')
    for lg in ['fr', 'nl', 'en', 'ar']:
        pg.evaluate(f"App.relang('{lg}')")
        for lid in pg.evaluate('LESSONS.map(l => l.id)'):
            pg.evaluate("App.go('lecons')"); pg.click(f'#llist [data-lesson="{lid}"]'); pg.wait_for_timeout(60); pg.evaluate('App.p2.pause()')
            for i in range(pg.evaluate('App.p2.steps.length')):
                pg.evaluate(f'App.p2.show({i})'); t = pg.evaluate('document.querySelector("#play2 .cap").textContent')
                check(t and 'undefined' not in t and '{' not in t, f'{lg} {lid} {i} : {t}')
                pg.wait_for_timeout(15)
        check(pg.evaluate('Object.keys(App.state.seen).length === LESSONS.length && LESSONS.length === 10'), f'{lg} : 10 leçons vues')
    pg.evaluate("App.relang('fr')")
    pg.click('#play2 [data-act=tryit]'); pg.wait_for_timeout(200); check(pg.evaluate('document.body.dataset.view') == 'calcul' and pg.evaluate('Object.keys(App.state.heirs).length') == 0, 'À vous de jouer ouvre une famille vide')
    check(not pg.errs, f'erreurs {pg.errs}'); c.close()

    print('6. montant, dettes, testament')
    c, pg = ctx(); pg.evaluate('App.p1.pause()'); pg.click('#seg-money')
    pg.fill('#m-amount', '240 000'); check('240' in txt(pg, '#netbox'), 'montant affiché ' + txt(pg, '#netbox'))
    pg.fill('#m-fun', '3000'); pg.fill('#m-debt', '27000'); pg.fill('#m-will', '100000'); t = txt(pg, '#netbox').replace('\u202f', ' ').replace('\u00a0', ' '); print('   ', t.replace('\n', ' / '))
    check('140 000' in t and '70 000' in t, 'testament limité au tiers : ' + t)
    pg.click('#seg-res'); t = txt(pg, '#panel').replace('\u202f', ' ').replace('\u00a0', ' '); check('17 500' in t, "l'épouse reçoit 17 500 € (1/8 de 140 000)")
    pg.evaluate('App.p1.show(1,false)'); print('    étape 2 :', txt(pg, '#play1 .cap'))
    pg.click('#seg-money'); pg.fill('#m-debt', '500000'); check(pg.locator('#netbox .warn').count() == 1, 'dettes plus grandes que les biens : avertissement'); print('   ', txt(pg, '#netbox'))
    pg.fill('#m-debt', 'abc12'); check(pg.input_value('#m-debt') == '12', 'lettres refusées')
    pg.select_option('#m-cur', 'MAD'); pg.fill('#m-amount', '1.250.000,50'); t = txt(pg, '#netbox'); print('   ', t.replace('\n', ' ')); check('MAD' in t or 'DH' in t or 'د' in t, 'dirham ' + t)

    print('7. rechargement, annuler, copier, fiches')
    pg.reload(); pg.wait_for_selector('html[data-ready="1"]'); check(pg.evaluate('App.state.money.cur') == 'MAD' and pg.input_value('#m-amount') == '1.250.000,50', 'retrouve les montants après rechargement')
    pg.click('#seg-fam'); h0 = pg.evaluate('JSON.stringify(App.state.heirs)'); pg.click('[data-act=reset]'); check(pg.evaluate('JSON.stringify(App.state.heirs)') == '{}', 'tout effacer'); pg.click('[data-act=undo]'); check(pg.evaluate('JSON.stringify(App.state.heirs)') == h0, 'annuler')
    pg.click('#seg-res'); pg.click('.cards [data-who="W"]'); check(pg.locator('#sheet').evaluate('d => d.open'), "fiche de l'épouse"); print('    fiche :', txt(pg, '#sheetbody')[:90].replace('\n', ' / ')); pg.click('#sheetclose'); check(not pg.locator('#sheet').evaluate('d => d.open'), 'fiche fermée')
    pg.evaluate('App.stop = 1'); pg.evaluate('App.p1.stage.nodes.FB.click()'); check(pg.locator('#sheet').evaluate('d => d.open'), 'toucher une personne ouvre sa fiche'); pg.keyboard.press('Escape'); check(not pg.locator('#sheet').evaluate('d => d.open'), 'Échap ferme')
    pg.evaluate('App.p1.show(2,false)'); pg.click('#play1 .proofs button'); check(pg.locator('#sheetbody .src').count() >= 1, 'preuve ouverte depuis la phrase'); pg.mouse.click(195, 40); check(not pg.locator('#sheet').evaluate('d => d.open'), 'toucher dehors ferme la fiche')
    c.grant_permissions(['clipboard-read', 'clipboard-write'])
    pg.click('[data-act=copy]'); pg.wait_for_timeout(200); clip = pg.evaluate('navigator.clipboard.readText().catch(() => document.querySelector("#copybox").value)'); print('    ---\n    ' + clip.replace('\n', '\n    ') + '\n    ---'); check('12,5' in clip and '%' in clip, 'résumé copié')
    check(not pg.errs, f'erreurs {pg.errs}'); c.close()

    print('7 bis. « Et sans cette personne ? » et ce qui change')
    c, pg = ctx(); pg.evaluate('App.p1.pause()'); pg.evaluate('App.p1.show(App.p1.steps.length - 1, false)')
    for who, left in [('S', {'D': (18.1, 50.0), 'F': (16.7, 20.8)}), ('D', None), ('FB', None)]:
        before = pg.evaluate('Object.fromEntries(App.res.list.map(x => [x.id, x.each.num()*100]))')
        pg.evaluate(f"App.p1.stage.nodes.{who}.click()"); pg.click('[data-without]'); pg.wait_for_timeout(60)
        after = pg.evaluate('Object.fromEntries(App.res.list.map(x => [x.id, x.each.num()*100]))'); check(who not in after, f'{who} retiré')
        want = {pg.evaluate(f'I18N.fr.heirs.{k}[0]'): (before[k], after[k]) for k in after if k in before and abs(before[k] - after[k]) > 1e-9}
        rows = pg.eval_on_selector_all('#play1 .diff li', 'ls => ls.map(l => [l.querySelector("span").innerText, ...[...l.querySelectorAll("bdi")].map(b => parseFloat(b.innerText.replace(",", ".")))])'); print('    sans', who, ':', rows)
        check(len(rows) == len(want) and all(abs(want[n][0] - a) < .051 and abs(want[n][1] - b) < .051 for n, a, b in rows), f'sans {who} : {rows} attendu {want}')
        if left: check({r[0]: (r[1], r[2]) for r in rows} == {'Fille': left['D'], 'Père': left['F']}, f'fille et père {rows}')
    pg.click('#tag [data-act=undo]'); check('FB' in pg.evaluate('App.state.heirs'), 'Annuler sous le titre remet la personne')
    pg.evaluate("App.openCase('pierre')"); pg.evaluate('App.p1.pause()'); pg.click('#seg-fam'); pg.click('[data-school=hanafi]'); rows = pg.eval_on_selector_all('#play1 .diff li', 'ls => ls.map(l => l.innerText.replace(/\\s+/g, " "))'); print('    école :', rows); check(len(rows) == 2, 'changer d’école montre 2 changements')
    check(not pg.errs, f'erreurs {pg.errs}'); c.close()

    print('8. langues : garde la famille')
    c, pg = ctx(locale='nl-BE'); check(pg.evaluate('App.state.lang') == 'nl', 'néerlandais détecté'); pg.evaluate('App.p1.pause()')
    for lg in ['en', 'ar', 'fr', 'nl']:
        pg.click(f'#langs [data-lang="{lg}"]'); check(pg.evaluate('document.documentElement.lang') == lg and pg.evaluate('document.documentElement.dir') == ('rtl' if lg == 'ar' else 'ltr'), f'langue {lg}')
        check(pg.evaluate('Object.keys(App.state.heirs).length') == 6, 'famille gardée'); print('   ', lg, txt(pg, 'h1'), '|', txt(pg, '#play1 .cap')[:80])
    check(not pg.errs, f'erreurs {pg.errs}'); c.close()

    print('8 bis. animations actives même si l’appareil demande de les réduire')
    c, pg = ctx(reduced_motion='reduce'); pg.evaluate('App.p1.pause()'); pg.evaluate('App.p1.show(6)'); pg.wait_for_timeout(250); check(pg.locator('#stage1 .fly').count() > 0 and pg.evaluate("getComputedStyle(document.querySelector('.node .face')).transitionDuration") != '0s', 'réduire les animations : les pièces volent toujours'); c.close()

    print('9. données abîmées en mémoire')
    for junk in ['{', '{"lang":"xx","heirs":{"W":99,"Z":3,"S":-4},"school":"no","money":5,"open":7,"mode":"case:zzz","seg":"?"}', '[]', '"a"', 'null', '{"lang":"ar","heirs":null}']:
        c, pg = ctx(); pg.evaluate('App.p1.pause()'); pg.evaluate('j => localStorage.setItem("nasib-1", j)', junk); pg.evaluate("window.onbeforeunload=null"); pg.goto('about:blank'); pg.goto(URL); pg.wait_for_timeout(300)
        check(pg.evaluate('document.documentElement.dataset.ready') == '1' and not pg.errs, f'démarre malgré {junk[:30]} {pg.errs}'); c.close()
    b.close()
print(f'\n{ok} vérifications justes, {len(bad)} ratée(s)')
for x in bad: print(' -', x[:400])
