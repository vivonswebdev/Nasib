"""Cas particuliers dans un vrai navigateur : on touche l'écran comme un utilisateur,
   puis on compare les pourcentages AFFICHÉS avec le calcul."""
import sys
from playwright.sync_api import sync_playwright
URL = (__import__('pathlib').Path(__file__).resolve().parent.parent / 'dist/index.html').as_uri()
bad, ok = [], 0
def check(cond, msg):
    global ok
    if cond: ok += 1
    else: bad.append(msg); print('  RATÉ', msg)
num = lambda s: float(s.replace('\u00a0', '').replace('%', '').replace(',', '.').strip())

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    def ctx(hash='', w=390, h=844, **k):
        c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 700, locale='fr-BE', **k); pg = c.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e))); pg.on('console', lambda m: pg.errs.append(m.text) if m.type == 'error' and 'accounts.google' not in m.text else None)
        pg.goto(URL + hash); pg.wait_for_selector('html[data-ready="1"]'); pg.evaluate('App.p1.pause()'); return c, pg
    calc = lambda pg: pg.evaluate("App.special && ({ people: App.special.people.map(x => ({ uid: x.uid, n: x.n, each: x.each.num() * 100, f: String(x.each) })), left: App.special.left.num() * 100, type: App.special.type })")
    def shown(pg, tag):
        """cartes, scène finale et total : tout doit être le calcul"""
        k = calc(pg); check(bool(k), f'{tag} : cas calculé'); pg.evaluate("document.querySelector('#seg-res').click()")
        cards = pg.eval_on_selector_all('#panel .cards li:has(.proof)', "ls => ls.map(l => [l.querySelector('.proof').dataset.who, (l.querySelector('.big bdi') || {}).innerText || '0', (l.querySelector('.det .fr') || {}).innerText || '0'])")
        check({c[0]: c[2] for c in cards} == {q['uid']: q['f'] for q in k['people']}, f'{tag} : cartes {cards} ≠ {k["people"]}')
        check(all(abs(num(v) - next(q['each'] for q in k['people'] if q['uid'] == u)) < .006 for u, v, _ in cards), f'{tag} : pourcentages {cards}')
        total = sum(q['each'] * q['n'] for q in k['people']) + k['left']; check(abs(total - 100) < 1e-6, f'{tag} : total {total}')
        pg.evaluate('App.p1.pause(); App.p1.show(App.p1.steps.length - 1, false)'); pills = pg.eval_on_selector_all('#stage1 .node:not(.leave)', "ns => ns.map(n => n.querySelector('.pill').innerText).filter(Boolean)")
        want = sorted(q['each'] for q in k['people'] if q['each'] > 0); got = sorted(num(x.split('×')[-1]) for x in pills); check(len(want) == len(got) and all(abs(a - z) < .0501 for a, z in zip(want, got)), f'{tag} : scène {got} ≠ {want}')
        pg.evaluate("App.go('fiche')"); ft = pg.eval_on_selector_all('#paper .fin tbody', "ts => ts.map(t => t.querySelector('td b bdi').innerText)"); check(abs(sum(num(x) for x in ft) - (sum(q['each'] for q in k['people']) + k['left'])) < .03, f'{tag} : fiche {ft}'); refs = pg.evaluate("[document.querySelectorAll('#paper .sr>li').length, Math.max(...[...document.querySelectorAll('#paper .rf a')].map(a => +a.dataset.ref))]"); check(refs[0] == refs[1] and refs[0] > 1, f'{tag} : renvois {refs}')
        pg.evaluate("App.go('calcul')"); return k

    print("1. enfant à naître"); c, pg = ctx(); pg.click('#seg-fam'); pg.click('.spc>summary'); pg.click('#sp-unborn'); check(pg.evaluate('App.state.sp.rel') == 'D', "l'enfant du défunt par défaut"); check('Cas particulier' in pg.locator('#tag').inner_text(), 'étiquette du cas')
    check(pg.locator('#play1 .diff').count() == 1, 'ce qui change est montré')
    for school in ['hanafi', 'hanbali', 'shafii', 'maliki']:
        pg.evaluate("document.querySelector('#seg-fam').click()"); pg.click(f'[data-school={school}]'); k = shown(pg, f'naissance {school}'); print('   ', school, {q['uid']: q['f'] for q in k['people']}, 'gardé', round(k['left'], 2))
        pg.evaluate("document.querySelector('#seg-res').click()"); heads = pg.eval_on_selector_all('#panel .cmp:first-of-type tbody th, #panel .cmp:first-of-type thead th', 'x => x.map(e => e.innerText)'); check(('2 garçons' in heads) == (school in ('hanbali', 'shafii')), f'tableau des naissances {school} {heads}')
    check(all(q['each'] == 0 for q in k['people']) and k['left'] == 100, 'malikites : rien avant la naissance')
    pg.click('#seg-fam'); pg.click('[data-school=hanafi]'); pg.click('#kin-F'); k = shown(pg, 'frère à naître'); check(pg.evaluate('App.special.kin.join()') == 'FB,FS', 'frère ou sœur'); pg.click('#seg-fam'); pg.click('#sp-off'); check(pg.evaluate('App.state.sp') is None and pg.evaluate('App.special') is None, 'cas enlevé'); check('Cas particulier' not in pg.locator('#tag').inner_text(), 'étiquette enlevée')
    pg.click('#tag [data-act=undo]'); check(pg.evaluate('App.state.sp && App.state.sp.type') == 'unborn', 'Annuler remet le cas'); check(not pg.errs, f'erreurs {pg.errs}'); c.close()

    print("2. héritier mort avant le partage"); c, pg = ctx('#f=m.W2.S3.D1.maliki.fr'); pg.evaluate('App.p1.pause()'); pg.click('#seg-fam'); pg.click('.spc>summary'); pg.click('#sp-chain'); check(pg.evaluate('App.special') is None and pg.locator('[data-x]').count() == 3, 'on choisit d’abord qui est mort'); pg.click('#x-S')
    check(pg.evaluate("JSON.stringify(App.state.sp.link)") == '{"W":{"M":1,"-":1},"S":{"FB":2},"D":{"FS":1}}', 'liens proposés ' + pg.evaluate("JSON.stringify(App.state.sp.link)"))
    k = shown(pg, 'chaîne simple'); pg.click('#seg-fam'); pg.click('#up-lk-S-PB'); check(pg.evaluate("JSON.stringify(App.state.sp.link.S)") == '{"FB":1,"PB":1}', 'un frère et un demi-frère'); pg.click('#lk-D-PS'); check(pg.evaluate("JSON.stringify(App.state.sp.link.D)") == '{"PS":1}', 'demi-sœur'); k = shown(pg, 'chaîne, liens mélangés'); check(len(k['people']) == 5, f'sous-groupes {k["people"]}')
    pg.click('#seg-fam'); pg.click('#up-ad-W'); pg.click('#up-ad-S'); pg.click('#up-ad-S'); k = shown(pg, 'chaîne, seconde famille'); print('   ', {q['uid']: q['f'] for q in k['people']}); check({'W~n', 'S~n'} <= {q['uid'] for q in k['people']}, 'nouveaux héritiers')
    pg.click('#seg-fam'); check(pg.locator('#ad-F').count() == 0, 'le père est le premier défunt : pas proposé'); pg.click('#dn-lk-W-M'); check(pg.evaluate("JSON.stringify(App.state.sp.link.W)") == '{"-":2}', 'aucune épouse n’est sa mère'); check(pg.locator('#ad-M').count() == 1, 'sa mère peut alors être ajoutée')
    link = pg.evaluate('App.link.make()'); k = calc(pg); c2, p2 = ctx(link); check(calc(p2)['people'] == k['people'], 'le lien partagé redonne le même calcul'); print('   ', link); check(not p2.errs, f'erreurs lien {p2.errs}'); c2.close()
    pg.click('#seg-res'); pg.locator('#panel .cards .proof').first.click(); check(pg.locator('#sheet .more').count() > 0 and pg.locator('#sheet .src').count() > 1, 'le détail explique les deux partages'); pg.click('#sheetclose')
    for lg in ['nl', 'en', 'ar', 'fr']: pg.click(f'#langs [data-lang="{lg}"]'); check([q['f'] for q in calc(pg)['people']] == [q['f'] for q in k['people']], f'même calcul en {lg}')
    pg.evaluate("App.go('fiche')"); pg.fill('#nm-S\\~n-0', 'Adam'); check(pg.evaluate("App.state.names['S~n.0']") == 'Adam', 'nom écrit pour un nouvel héritier'); pg.reload(); pg.wait_for_selector('html[data-ready="1"]'); check(pg.evaluate("App.state.sp.type + App.state.names['S~n.0']") == 'chainAdam', 'cas et nom gardés après rechargement'); check(not pg.errs, f'erreurs {pg.errs}'); c.close()

    print("3. legs obligatoire"); c, pg = ctx('#f=m.W1.S1.SS2.SD1.hanafi.fr'); pg.evaluate('App.p1.pause()'); pg.click('#seg-res'); pg.click('.note .lk'); check(pg.evaluate("JSON.stringify([App.state.heirs, App.state.sp.br])") == '[{"W":1,"S":1},[{"s":"m","b":2,"g":1,"par":1,"sp":0,"half":0}]]', 'les petits-enfants passent dans la branche ' + pg.evaluate("JSON.stringify([App.state.heirs, App.state.sp.br])"))
    check(pg.locator('[data-school]').count() == 0, 'école fixée par la loi'); k = shown(pg, 'legs, un fils'); print('   ', {q['uid']: q['f'] for q in k['people']}); check(sum(q['each'] * q['n'] for q in k['people'] if '~' in q['uid']) <= 100 / 3 + 1e-9, 'au plus un tiers')
    pg.click('#seg-fam'); pg.click('#b0-sp'); pg.click('#b-add'); pg.click('#b1-f'); pg.click('#up-b1-b'); k = shown(pg, 'legs, deux branches'); check(len([q for q in k['people'] if q['uid'].endswith('~2')]) == 1, 'seconde branche')
    pg.click('#seg-money'); pg.fill('#m-amount', '90000'); pg.fill('#m-will', '10000'); check('testament' in pg.evaluate("document.querySelector('#seg-res').click() || document.querySelector('#panel').innerText.toLowerCase()"), 'prévient si un testament est aussi indiqué')
    amounts = pg.eval_on_selector_all('#panel .det', "d => d.map(x => x.innerText)"); check(all('€' in x for x in amounts), f'montants {amounts}')
    link = pg.evaluate('App.link.make()'); c2, p2 = ctx(link); check(calc(p2)['people'] == k['people'], 'lien du legs'); print('   ', link); c2.close()
    pg.evaluate("navigator.clipboard && 0"); s = pg.evaluate("(() => { document.querySelector('#seg-res').click(); return 1; })()"); pg.click('#seg-fam'); pg.click('#sp-off'); check(pg.evaluate("App.state.heirs.SS") == 2 and pg.evaluate("App.state.heirs.SD") == 1, 'les petits-enfants reviennent dans la famille'); check(not pg.errs, f'erreurs {pg.errs}'); c.close()

    print('4. liens abîmés et mémoire abîmée')
    for h in ['#f=m.W1.S1.zuZ.fr', '#f=m.W1.S1.zcQ.l_W_ZZ_9.fr', '#f=m.W1.S1.zcS.l_W_M_9.n_M_9.fr', '#f=f.H1.b_m_99_99_111.fr', '#f=m.S1.b_x_1_1_111.fr', '#f=f.S1.zuD.fr']:
        c, pg = ctx(h); check(not pg.errs and pg.evaluate("!App.special || App.special.people.reduce((a, x) => a.add(x.share), App.special.left).cmp(new Mirath.Fr(1)) === 0"), f'{h} {pg.errs}'); c.close()
    for junk in ['{"lang":"fr","sex":"m","heirs":{"W":1,"S":1},"mode":"mine","sp":{"type":"chain","x":"S","link":{"W":{"M":7}},"add":{"M":4,"F":2}}}', '{"lang":"fr","sex":"f","heirs":{"H":1},"mode":"mine","sp":{"type":"bequest","br":[{"s":"z","b":-3,"g":"a"},null]}}', '{"lang":"fr","sex":"m","heirs":{"W":1},"mode":"mine","sp":{"type":"nul"}}']:
        c, pg = ctx(); pg.evaluate('j => localStorage.setItem("nasib-1", j)', junk); pg.goto('about:blank'); pg.goto(URL); pg.wait_for_timeout(300); check(pg.evaluate('document.documentElement.dataset.ready') == '1' and not pg.errs, f'mémoire abîmée {junk[:60]} {pg.errs}'); c.close()
    b.close()
print(f'\ncas particuliers : {ok} vérifications justes, {len(bad)} ratée(s)'); [print(' -', x[:500]) for x in bad]; sys.exit(1 if bad else 0)
