"""
Deuxième moteur, écrit à part et organisé comme la Rahbiyya : chapitre par chapitre,
fraction par fraction (moitié, quart, huitième, deux tiers, tiers, sixième), puis ta'sib,
hajb, mushtaraka, grand-père et frères, akdariyya, 'awl, radd.
Il sert uniquement à contrôler le moteur de l'app.
"""
from fractions import Fraction as Q
import json, sys

KEYS = "H W S D SS SD F M GF GMp GMm FB FS PB PS MB MS FBS PBS FU PU FUS PUS".split()

def partage(h, ecole, reste_mode):
    n = {k: h.get(k, 0) for k in KEYS}
    got = {k: Q(0) for k in KEYS}
    il = lambda *ks: any(n[k] for k in ks)
    far = il('S', 'D', 'SS', 'SD')              # descendance héritière
    far_m = il('S', 'SS')
    freres_tous = sum(n[k] for k in ('FB', 'FS', 'PB', 'PS', 'MB', 'MS'))
    pere = n['F'] > 0
    aieul = n['GF'] > 0 and not pere
    aieul_bloque_freres = ecole == 'hanafi'
    # ceux qui coupent les frères germains et de même père
    coupe = far_m or pere or (aieul and aieul_bloque_freres)
    freres_en_lice = (not coupe) and il('FB', 'FS', 'PB', 'PS')
    avec_aieul = aieul and freres_en_lice
    F = {}                                       # parts fixes

    # --- la moitié
    if n['H'] and not far: F['H'] = Q(1, 2)
    if n['D'] == 1 and not n['S']: F['D'] = Q(1, 2)
    if n['SD'] == 1 and not il('S', 'D', 'SS'): F['SD'] = Q(1, 2)
    if not avec_aieul and not coupe and not far:
        if n['FS'] == 1 and not n['FB']: F['FS'] = Q(1, 2)
        if n['PS'] == 1 and not il('PB', 'FB', 'FS'): F['PS'] = Q(1, 2)
    # --- le quart, le huitième
    if n['H'] and far: F['H'] = Q(1, 4)
    if n['W']: F['W'] = Q(1, 8) if far else Q(1, 4)
    # --- les deux tiers
    if n['D'] >= 2 and not n['S']: F['D'] = Q(2, 3)
    if n['SD'] >= 2 and not il('S', 'D', 'SS'): F['SD'] = Q(2, 3)
    if not avec_aieul and not coupe and not far:
        if n['FS'] >= 2 and not n['FB']: F['FS'] = Q(2, 3)
        if n['PS'] >= 2 and not il('PB', 'FB', 'FS'): F['PS'] = Q(2, 3)
    # --- le tiers
    uterins = n['MB'] + n['MS'] if not (far or pere or aieul) else 0
    if n['M'] and not far and freres_tous < 2:
        F['M'] = Q(1, 3)
        if pere and il('H', 'W'):               # les deux 'umariyya
            F['M'] = (1 - (F.get('H') or F.get('W'))) / 3
    if uterins >= 2: F['U'] = Q(1, 3)
    # --- le sixième
    if pere and far: F['F'] = Q(1, 6)
    if n['M'] and (far or freres_tous >= 2): F['M'] = Q(1, 6)
    if aieul and far and not avec_aieul: F['GF'] = Q(1, 6)
    if n['SD'] and n['D'] == 1 and not il('S', 'SS'): F['SD'] = Q(1, 6)
    if not avec_aieul and not coupe and not far and n['PS'] and n['FS'] == 1 and not il('FB', 'PB'):
        F['PS'] = Q(1, 6)
    if uterins == 1: F['U'] = Q(1, 6)
    aieules = [k for k in ('GMp', 'GMm') if n[k] and not n['M'] and not (k == 'GMp' and pere and ecole != 'hanbali')]
    for k in aieules: F[k] = Q(1, 6) / len(aieules)

    total = sum(F.values(), Q(0))
    reste = Q(0)

    def uter(part):
        for k in ('MB', 'MS'):
            got[k] = part * Q(n[k], n['MB'] + n['MS'])

    if avec_aieul:
        germ = n['FB'] or n['FS']; cons = n['PB'] or n['PS']
        tetes = 2 * n['FB'] + n['FS'] + 2 * n['PB'] + n['PS']
        # akdariyya : mari, mère, grand-père, une seule sœur
        if n['H'] and n['M'] and not far and freres_tous == 1 and (n['FS'] + n['PS'] == 1):
            s = 'FS' if n['FS'] else 'PS'
            got['H'], got['M'], got['GF'], got[s] = Q(9, 27), Q(6, 27), Q(8, 27), Q(4, 27)
            return got, reste
        dispo = 1 - total
        # la malikite et celle qui lui ressemble
        if (ecole == 'maliki' and n['H'] and not far and (n['M'] or aieules) and n['MB'] + n['MS'] >= 2
                and (n['FB'] or (n['PB'] and not n['FS']))):
            for k, v in F.items(): got[k] = v
            got['GF'] = dispo
            return got, reste
        candidats = [dispo * Q(2, 2 + tetes), dispo / 3]
        if total > 0: candidats.append(Q(1, 6))
        part = max(candidats)
        if dispo <= part:                        # rien pour les frères
            F['GF'] = Q(1, 6)
            t = sum(F.values(), Q(0))
            for k, v in F.items(): got[k] = v / t if t > 1 else v
            return got, reste
        for k, v in F.items(): got[k] = v
        got['GF'] = part
        libre = dispo - part
        def deux_pour_un(m, f, x):
            t = 2 * n[m] + n[f]
            got[m] += x * Q(2 * n[m], t); got[f] += x * Q(n[f], t)
        if germ and cons:
            if n['FB']: deux_pour_un('FB', 'FS', libre)
            else:
                plafond = Q(1, 2) if n['FS'] == 1 else Q(2, 3)
                pris = min(libre, plafond)
                got['FS'] = pris
                if libre > pris: deux_pour_un('PB', 'PS', libre - pris)
        elif germ: deux_pour_un('FB', 'FS', libre)
        else: deux_pour_un('PB', 'PS', libre)
        return got, reste

    # --- 'awl
    if total > 1:
        for k, v in F.items():
            if k == 'U': uter(v / total)
            else: got[k] = v / total
        return got, reste
    for k, v in F.items():
        if k == 'U': uter(v)
        else: got[k] = v
    libre = 1 - total

    # --- mushtaraka
    if libre == 0 and ecole in ('maliki', 'shafii') and n['H'] and uterins >= 2 and n['FB'] and not coupe:
        t = uterins + n['FB'] + n['FS']
        for k in ('MB', 'MS', 'FB', 'FS'): got[k] = Q(1, 3) * Q(n[k], t)
        return got, reste

    # --- ta'sib : la première ligne qui existe prend tout le reste
    soeurs_avec_filles = far and not far_m
    lignes = [
        (n['S'], [('S', 2), ('D', 1)]),
        (n['SS'], [('SS', 2), ('SD', 1)]),
        (pere, [('F', 1)]),
        (aieul, [('GF', 1)]),
        (n['FB'], [('FB', 2), ('FS', 1)]),
        (n['FS'] and soeurs_avec_filles, [('FS', 1)]),
        (n['PB'], [('PB', 2), ('PS', 1)]),
        (n['PS'] and soeurs_avec_filles, [('PS', 1)]),
        (n['FBS'], [('FBS', 1)]), (n['PBS'], [('PBS', 1)]),
        (n['FU'], [('FU', 1)]), (n['PU'], [('PU', 1)]),
        (n['FUS'], [('FUS', 1)]), (n['PUS'], [('PUS', 1)]),
    ]
    for existe, membres in lignes:
        if existe:
            t = sum(w * n[k] for k, w in membres)
            for k, w in membres: got[k] += libre * Q(w * n[k], t)
            return got, reste
    # --- radd
    if libre > 0:
        cibles = [k for k in F if reste_mode == 'raddAll' or k not in ('H', 'W')]
        if reste_mode != 'treasury' and cibles:
            base = sum(F[k] for k in cibles)
            for k in cibles:
                x = F[k] + libre * F[k] / base
                if k == 'U': uter(x)
                else: got[k] = x
        else: reste = libre
    return got, reste

if __name__ == '__main__':
    bad = 0; tot = 0
    for line in sys.stdin:
        r = json.loads(line); tot += 1
        g, reste = partage(r['h'], r['e'], r['s'])
        attendu = {k: str(v) for k, v in g.items() if r['h'].get(k)}
        if attendu != r['out'] or str(reste) != r['reste']:
            bad += 1
            if bad <= 12: print('ÉCART', r['e'], r['s'], r['h'], '\n  app   ', r['out'], r['reste'], '\n  second', attendu, str(reste))
    print(f'{tot} familles comparées, {bad} écart(s)')
    sys.exit(1 if bad else 0)
