"""Contrôle généalogique des liens de parenté, écrit sans lire src/special.js.
Pour chaque paire de proches d'un même défunt R, on dessine toutes les familles possibles (mêmes parents ou non, enfant d'un tel ou d'un autre)
et on lit dans l'arbre ce que Y est pour X. L'app doit proposer exactement ces réponses. Usage : node test/genere_liens.js | python3 test/liens.py"""
import itertools, json, sys
class P:
    """une personne : sexe, père, mère"""
    def __init__(s, sexe, pere=None, mere=None): s.sexe, s.pere, s.mere, s._ep = sexe, pere, mere, None
    @property
    def epouses(s):                                       # deux épouses possibles, propres à chaque homme
        if not s._ep: s._ep = [P('f'), P('f')]
        return s._ep

def monde(sex):
    """le défunt R, ses parents, ses grands-parents, ses conjoints possibles"""
    w = {}; w['AGF'], w['AGM'] = P('m'), P('f')                                   # parents du grand-père
    w['GF'] = P('m', w['AGF'], w['AGM']); w['GMp'] = P('f', P('m'), P('f')); w['GFm'] = P('m'); w['GMm'] = P('f', P('m'), P('f'))
    w['F'] = P('m', w['GF'], w['GMp']); w['M'] = P('f', w['GFm'], w['GMm']); w['R'] = P(sex, w['F'], w['M'])
    o = 'f' if sex == 'm' else 'm'; w['conj'] = [P(o), P(o)];     # conjoints possibles de R
    w['autres_f'] = [P('f'), P('f')]; w['autres_m'] = [P('m'), P('m')]; w['autres_g'] = [P('f'), P('f')]; return w

def enfant(w, sexe, conj): return P(sexe, w['R'], conj) if w['R'].sexe == 'm' else P(sexe, conj, w['R'])
SEXE = {k: 'm' for k in 'H S SS F GF FB PB MB FBS PBS FU PU FUS PUS'.split()}
def naitre(w, code, autres):
    """toutes les façons d'être « code » pour R ; autres = {code: personne} déjà placés"""
    s = SEXE.get(code, 'f'); deja = lambda c: [autres[c]] if c in autres else []
    if code in ('W', 'H'): return list(w['conj'])
    if code in ('F', 'M', 'GF', 'GMp', 'GMm'): return [w[code]]
    if code in ('S', 'D'): return [enfant(w, s, c) for c in w['conj']] + ([autres['_K']] if code == 'S' and '_K' in autres else [])
    if code in ('SS', 'SD'): return [P(s, k, b) for k in deja('S') + deja('_K') + [enfant(w, 'm', c) for c in w['conj']] for b in k.epouses]
    if code in ('FB', 'FS'): return [P(s, w['F'], w['M'])] + ([autres['_B']] if code == 'FB' and '_B' in autres else [])
    if code in ('PB', 'PS'): return [P(s, w['F'], m) for m in w['autres_f']] + ([autres['_PB']] if code == 'PB' and '_PB' in autres else [])
    if code in ('MB', 'MS'): return [P(s, f, w['M']) for f in w['autres_m']]
    if code == 'FBS': return [P(s, k, b) for k in deja('FB') + deja('_B') + [P('m', w['F'], w['M'])] for b in k.epouses]
    if code == 'PBS': return [P(s, k, b) for k in deja('PB') + deja('_PB') + [P('m', w['F'], m) for m in w['autres_f']] for b in k.epouses]
    if code == 'FU': return [P(s, w['GF'], w['GMp'])] + ([autres['_U']] if '_U' in autres else [])
    if code == 'PU': return [P(s, w['GF'], m) for m in w['autres_g']] + ([autres['_PU']] if '_PU' in autres else [])
    if code == 'FUS': return [P(s, k, b) for k in deja('FU') + deja('_U') + [P('m', w['GF'], w['GMp'])] for b in k.epouses]
    if code == 'PUS': return [P(s, k, b) for k in deja('PU') + deja('_PU') + [P('m', w['GF'], m) for m in w['autres_g']] for b in k.epouses]
INTER = {'SS': '_K', 'SD': '_K', 'FBS': '_B', 'PBS': '_PB', 'FUS': '_U', 'PUS': '_PU'}   # l'intermédiaire, par qui la personne est liée à R

def lignee(x):                                            # x, son père, le père de son père…
    while x: yield x; x = x.pere
def lien(w, x, y):
    """ce que y est pour x : le code de l'app, '?…' pour un héritier trop éloigné pour elle, '-' s'il n'hérite pas"""
    r, g = w['R'], y.sexe == 'm'
    if (x is r and y in w['conj']) or (y is r and x in w['conj']): return 'H' if g else 'W'
    couples = {(id(a), id(b)) for a, b in [(w['F'], w['M']), (w['GF'], w['GMp'])]}
    if (id(x), id(y)) in couples: return 'W*'
    if (id(y), id(x)) in couples: return 'H*'
    if x in (y.pere, y.mere): return 'S' if g else 'D'
    n = 1
    for k in lignee(y.pere):                              # descendant par des hommes
        n += 1
        if k.sexe == 'm' and x in (k.pere, k.mere): return ('SS' if g else 'SD') if n == 2 else '?d'
    if y is x.pere: return 'F'
    if y is x.mere: return 'M'
    if g and x.pere and y in list(lignee(x.pere))[1:]: return 'GF'
    if not g:                                             # grand-mère : aucune femme ne la relie par un homme
        k = x.mere
        while k:
            k = k.mere
            if k is y: return 'GMm'
        for i, p in enumerate(lignee(x.pere)):
            k, d = p.mere, 0
            while k:
                if k is y: return 'GMp' if i == 0 and d == 0 else '?g'
                k, d = k.mere, d + 1
    meme = lambda a, b: 'F' if a.pere and a.pere is b.pere and a.mere is b.mere else 'P' if a.pere and a.pere is b.pere else 'M' if a.mere and a.mere is b.mere else ''
    t = meme(x, y)
    if t: return t + ('B' if g else 'S')
    if not g: return '-'
    for k in list(lignee(y.pere))[:1]:                    # fils d'un frère
        t = meme(x, k)
        if t in 'FP' and t: return t + 'BS'
    for k in list(lignee(y.pere))[1:]:
        if meme(x, k) in ('F', 'P'): return '?a'
    for i, p in enumerate(lignee(x.pere)):                # oncle, puis fils d'oncle
        for j, k in enumerate(lignee(y)):
            if p is k: continue
            t = meme(p, k)
            if t in ('F', 'P'): return ({0: t + 'U', 1: t + 'US'}.get(j, '?a') if i == 0 else '?a')
    return '-'
def profondeur(x, y):                                     # à combien de générations au-dessus de x se trouve son aïeul y
    return next((i for i, p in enumerate(lignee(x)) if p is y), 0)
def distance(x, y):                                       # nombre de générations qui les séparent
    def aieux(p):
        d, file = {}, [(p, 0)]
        for q, k in file:
            if q and id(q) not in d: d[id(q)] = k; file += [(q.pere, k + 1), (q.mere, k + 1)]
        return d
    a, b = aieux(x), aieux(y); return min((a[k] + b[k] for k in a if k in b), default=99)
def efface(w, x, y, z, ly):
    """z, vivant et plus proche, empêche-t-il y d'hériter de x ?"""
    lz = lien(w, x, z).replace('*', '')
    if lz == ly and ly != 'GF': return distance(x, z) < distance(x, y)       # même sorte de lien, mais plus proche
    if ly == 'GF': return lz == 'F' or (lz == 'GF' and profondeur(x, z) < profondeur(x, y))
    if ly == '?d': return lz in ('S', 'SS')
    if ly == '?g': return lz in ('M', 'GMp', 'GMm')
    if ly == '?a': return lz in ('S', 'SS', 'F', 'GF', 'FB', 'PB', 'FBS', 'PBS') or (lz in ('FU', 'PU', 'FUS', 'PUS'))
    return False
def paires(sex, X, Y):
    """toutes les familles où X et Y existent ; l'intermédiaire de l'un peut être l'autre, dans les deux sens"""
    for a, b, sens in ((X, Y, 1), (Y, X, 0)):
        for i in range(len(naitre(monde(sex), a, {}))):
            j = 0
            while True:                                   # un monde neuf à chaque essai : les personnes ne se mélangent pas
                w = monde(sex); p = naitre(w, a, {})[i]; choix = naitre(w, b, {a: p, **({INTER[a]: p.pere} if a in INTER else {})})
                if j >= len(choix): break
                q = choix[j]; j += 1
                if q is not p: yield (w, p, q) if sens else (w, q, p)
n = faux = proches = 0; seul = {}
for ligne in sys.stdin:
    d = json.loads(ligne); X, Y, Z, dit = d['X'], d['Y'], d['Z'], set(d['o']); n += 1
    if not Z:
        vus = set()
        for w, x, y in paires(d['sex'], X, Y):
            l = lien(w, x, y); vus.add(l.replace('*', ''))
            if l.endswith('*'): vus.add('-')              # encore mariés, ou séparés
        seul[X, Y] = dit
        if dit != vus: faux += 1; print('ÉCART', d['sex'], 'X =', X, 'Y =', Y, ': app', sorted(dit), 'arbre', sorted(vus))
        continue
    # un proche Z de plus : l'app peut seulement retirer un lien que Z efface dans toutes les familles possibles
    for perdu in seul[X, Y] - dit:
        proches += 1; mauvais = None
        for w, x, y in paires(d['sex'], X, Y):
            if lien(w, x, y).replace('*', '') != perdu: continue
            pris = {X: x, Y: y}
            for k, v in ((X, x), (Y, y)):
                if k in INTER: pris[INTER[k]] = v.pere
            for z in naitre(w, Z, pris):
                if z is not x and z is not y and not efface(w, x, y, z, perdu): mauvais = lien(w, x, z)
        if mauvais: faux += 1; print('EFFACÉ À TORT', d['sex'], 'X =', X, 'Y =', Y, 'Z =', Z, ':', perdu, '; Z est', mauvais)
print(f'liens de parenté : {n} situations lues, {proches} liens effacés par un plus proche vérifiés, {faux} écart(s)'); sys.exit(1 if faux else 0)
