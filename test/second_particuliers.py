"""Cas particuliers refaits avec le second moteur : enfant à naître, personne disparue, décès en chaîne, legs obligatoire marocain.
Tout est réécrit ici à partir des règles, sans lire src/special.js."""
import json, sys
from fractions import Fraction as Q
from second_moteur import partage, KEYS

HOMMES = set('H S SS F GF FB PB MB FBS PBS FU PU FUS PUS'.split())
def tete(h, ecole, mode):                         # part d'une personne de chaque sorte, et ce qui reste
    h = {k: v for k, v in h.items() if v > 0}
    if not h: return {}, Q(1)
    got, reste = partage(h, ecole, mode); return {k: got[k] / h[k] for k in h}, reste

def naissance(c, sp):
    g, f = {'D': ('S', 'D'), 'G': ('SS', 'SD'), 'F': ('FB', 'FS'), 'P': ('PB', 'PS'), 'M': ('MB', 'MS')}[sp['rel']]; h, e = c['heirs'], c['school']
    essai = lambda a, b: tete({**h, g: h.get(g, 0) + a, f: h.get(f, 0) + b}, e, c['surplus'])[0]
    if e == 'maliki': return {k: Q(0) for k in h}
    max_enfants = {'hanafi': 1, 'hanbali': 2, 'shafii': 2}[e]
    cas = [essai(a, b) for a in range(max_enfants + 1) for b in range(max_enfants + 1 - a)]
    sur = {k: min(x[k] for x in cas) for k in h}
    if e == 'shafii':                              # aucun nombre fixé : on pousse très loin, une part qui fond ne vaut rien
        for a, b in ((1, 0), (0, 1), (1, 1)):
            loin, plus = essai(40 * a, 40 * b), essai(4000 * a, 4000 * b)
            for k in h: sur[k] = min(sur[k], Q(0) if plus[k] < loin[k] else plus[k])
    return sur

def disparu(c, sp):                                # deux partages, avec lui et sans lui : le plus petit des deux pour chacun
    h, k = c['heirs'], sp['rel']; avec = tete({**h, k: h.get(k, 0) + 1}, c['school'], c['surplus'])[0]; sans = tete(h, c['school'], c['surplus'])[0]
    return {q: min(avec[q], sans[q]) for q in h}

def chaine(c, sp):
    """chaque décès : la part du mort va à ses héritiers, parmi les vivants (selon leur lien) et ses autres proches"""
    un, garde = tete(c['heirs'], c['school'], c['surplus']); vivants = {k: [n, un[k]] for k, n in c['heirs'].items()}     # nom -> [combien, part de chacun]
    for i, e in enumerate(sp['d'], 1):
        x = e['x']; part = vivants[x][1]; vivants[x][0] -= 1; vivants = {k: v for k, v in vivants.items() if v[0]}
        if not part: continue
        h, suite = dict(e['add']), {}
        for y, (n, p) in vivants.items():
            liens = e['link'][y]; assert sum(liens.values()) == n
            for l, m in liens.items():
                suite[y if len(liens) == 1 else y + '~' + l.replace('-', 'o').replace('?', 'q')] = [m, p, l]
                if l[0] not in '-?': h[l] = h.get(l, 0) + m
        for k, n in e['add'].items(): suite[k + '~n' + (str(i) if i > 1 else '')] = [n, Q(0), k]
        deux, reste = tete(h, c['school'], c['surplus']); garde += part * reste
        vivants = {y: [n, p + (part * deux[l] if l[0] not in '-?' else 0)] for y, (n, p, l) in suite.items()}
    return {y: p for y, (n, p) in vivants.items()}, garde

def legs(c, sp):
    h = {k: v for k, v in c['heirs'].items() if k not in ('SS', 'SD')}; homme = c['sex'] == 'm'; br = [b for b in sp['br'] if b['b'] + b['g']]; loi = lambda x: tete(x, 'maliki', 'raddAll')
    fils = [b for b in br if b['s'] == 'm']; pf = {'SS': sum(b['b'] for b in fils), 'SD': sum(b['g'] for b in fils)}
    deja = not h.get('S') and bool(fils) and any(loi({**h, **pf})[0].get(k, 0) > 0 for k in ('SS', 'SD'))
    vrai = {**h, **pf} if deja else h; du = [b for b in br if not (deja and b['s'] == 'm')]
    vivants = dict(vrai); vivants['S'] = h.get('S', 0) + sum(b['s'] == 'm' for b in du); vivants['D'] = h.get('D', 0) + sum(b['s'] == 'f' for b in du)
    v, _ = loi(vivants); enfants = {}
    for i, b in enumerate(sp['br']):
        if b not in du: continue
        g = lambda k: h.get(k, 0); fam = {'S': b['b'], 'D': b['g'], ('W' if b['s'] == 'm' else 'H'): b['sp']}
        if homme: fam.update(M=b['par'], GF=1 if g('F') or g('GF') else 0, GMp=g('M'), FB=g('S'), FS=g('D'), FU=g('FB'), PU=g('PB'), FUS=g('FBS'), PUS=g('PBS'))
        else: fam.update(F=b['par'], GMm=g('M'), **({'MB': g('S'), 'MS': g('D')} if b['half'] else {'FB': g('S'), 'FS': g('D')}))
        w, _ = loi(fam); part = v['S' if b['s'] == 'm' else 'D']
        for id, k, n in (('SS', 'S', b['b']), ('SD', 'D', b['g'])):
            if n: enfants[f'{id}~{i + 1}'] = (part * w[k], n)
    tout = sum((p * n for p, n in enfants.values()), Q(0)); k = min(Q(1), Q(1, 3) / tout) if tout else Q(1); a, reste = loi(vrai)
    return a, {u: p * k for u, (p, n) in enfants.items()}, 1 - tout * k, reste

n, faux, vus = 0, 0, {}
for ligne in sys.stdin:
    d = json.loads(ligne); c, sp = d['cfg'], d['sp']; n += 1; vus[sp['type']] = vus.get(sp['type'], 0) + 1; att = {}
    if sp['type'] in ('unborn', 'lost'): s = (naissance if sp['type'] == 'unborn' else disparu)(c, sp); att = {p['uid']: s[p['id']] for p in d['people']}; left = 1 - sum(s[k] * v for k, v in c['heirs'].items())
    elif sp['type'] == 'chain': att, left = chaine(c, sp)
    else:
        a, enf, garde, reste = legs(c, sp); left = reste * garde
        for p in d['people']: att[p['uid']] = enf[p['uid']] if '~' in p['uid'] else a[p['id']] * garde
    lu = {p['uid']: Q(p['each']) for p in d['people']}
    if lu != att or Q(d['left']) != left:
        faux += 1
        if faux < 6: print('ÉCART', ligne.strip(), {k: str(v) for k, v in att.items()}, str(left))
print(f'cas particuliers, second moteur : {n} calculs {vus}, {faux} écart(s)'); sys.exit(1 if faux else 0)
