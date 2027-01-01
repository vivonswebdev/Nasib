#!/usr/bin/env python3
"""Assemble l'app deux fois, à partir des mêmes sources :
   - public/          le site (Vercel) : page, script, style, polices, installation, hors ligne
   - dist/index.html  une seule page autonome, pour Claude ou pour l'ouvrir sans réseau
   - les versets viennent d'un jeu de données du Coran, contrôlé lettre par lettre avec deux autres ;
   - les polices sont réduites aux caractères utiles et intégrées, l'app marche donc sans réseau."""
import base64, hashlib, html as H, io, json, pathlib, re, shutil
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).parent
SRC, FONTS, OUT = ROOT / 'src', ROOT / 'polices', ROOT / 'dist'
OUT.mkdir(exist_ok=True)
VERSES = json.loads((ROOT / 'data/versets.json').read_text('utf-8'))

read = lambda p: (SRC / p).read_text('utf-8')
JS = ['engine.js', 'montant.js', 'i18n/fr.js', 'i18n/nl.js', 'i18n/en.js', 'i18n/ar.js', 'ijma.js', 'sources.js', 'story.js', 'special.js', 'avatars.js', 'stage.js', 'illus.js', 'special_story.js', 'lessons.js', 'fiche.js', 'app.js']
code = []
for f in JS:
    t = read(f)
    t = re.sub(r"\nif \(typeof module !== 'undefined'\)[^\n]*", '', t)
    if f == 'sources.js':
        t = re.sub(r"/\*Q(\d+:\d+)\*/", lambda m: VERSES[m.group(1)].strip(), t)
        assert '/*Q' not in t
    code.append(t.strip())
js = '\n\n'.join(code)
assert '</script' not in js.lower()

latin = set(range(0x20, 0x7F)) | set(range(0xA0, 0x100)) | {0x152, 0x153, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026, 0x202F, 0x20AC, 0x2212, 0x00D7}
arab = {ord(c) for c in read('i18n/ar.js') if ord(c) > 0x5FF} | {ord(c) for c in 'ءآأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىيًٌٍَُِّْ،؛؟'}
quran = {ord(c) for c in ''.join(VERSES.values()) + ''.join(re.findall(r"ar: '([^']+)'", read('sources.js'))) + ''.join(re.findall(r'"([^"]{9,})"', read('ijma.js')))} | {0x20, 0xA0}

def cut(path, chars):
    font = TTFont(path, recalcTimestamp=False)   # même entrée, même fichier
    o = subset.Options(); o.layout_features = ['*']; o.flavor = 'woff2'; o.notdef_outline = True; o.name_IDs = [1, 2]; o.drop_tables += ['DSIG']
    s = subset.Subsetter(o); s.populate(unicodes=chars); s.subset(font)
    b = io.BytesIO(); font.flavor = 'woff2'; font.save(b)
    return b.getvalue()

faces = []
def face(name, path, chars, weight, rng): faces.append((name, path, cut(FONTS / path, chars), weight, rng))
def css_faces(url): return '\n'.join(f'@font-face{{font-family:"{n}";src:url({url(p, d)}) format("woff2");font-weight:{w};font-display:swap;unicode-range:{r}}}' for n, p, d, w, r in faces)
LAT, ARA = 'U+0000-02FF,U+2000-206F,U+20A0-20BF,U+2212', 'U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF'
face('Nasib Titre', 'cardo-latin-700-normal.woff2', latin, 700, LAT)
face('Nasib Titre', 'amiri-arabic-700-normal.woff2', arab, 700, ARA)
face('Nasib Texte', 'readex-pro-latin-wght-normal.woff2', latin, '160 700', LAT)
face('Nasib Texte', 'readex-pro-arabic-wght-normal.woff2', arab, '160 700', ARA)
face('Nasib Coran', 'amiri-quran-arabic-400-normal.woff2', quran, 400, 'U+0000-FFFF')


css, tpl = read('style.css'), read('template.html').replace('<!--LOGO-->', read('logo.svg.txt').strip())
script = 'const I18N = {};\n' + js
def page(head, tools, tail, lead=''): return tpl.replace('<!--SEARCH-->', lead).replace('<!--HEAD-->', head).replace('<!--TOOLS-->', tools).replace('<!--SCRIPT-->', tail)

# ---------- 1. la page autonome
ICON = lambda d: f'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>'
SHARE, TALK, DOWN = 'M12 15V4M8 8l4-4 4 4M5 12v7h14v-7', 'M5 5h14v11h-7l-4 3.500V16H5Z', 'M12 4v11M8 11l4 4 4-4M5 19.500h14'
one = page(f"<style>\n{css_faces(lambda p, d: 'data:font/woff2;base64,' + base64.b64encode(d).decode())}\n{css}\n</style>",
    f'<div class="tools"><claude-comment hidden><button type="button" class="tool" data-l="comment">{ICON(TALK)}</button></claude-comment><claude-share hidden><button type="button" class="tool" data-l="share">{ICON(SHARE)}</button></claude-share></div>',
    f'<script>\n{script}\n</script>', read('claude-search.html').strip())
(OUT / 'index.html').write_text(one, 'utf-8')

# ---------- 2. le site
SITE, PUB = 'https://nasib-heritage.vercel.app', ROOT / 'public'
assert f"SITE = '{SITE}'" in script
shutil.rmtree(PUB, ignore_errors=True); (PUB / 'assets').mkdir(parents=True)
def asset(name, data):
    data = data.encode() if isinstance(data, str) else data; stem, ext = name.rsplit('.', 1)
    path = f"/assets/{stem}.{hashlib.sha256(data).hexdigest()[:10]}.{ext}"; (PUB / path[1:]).write_bytes(data); return path
urls = {p: asset(p, d) for _, p, d, _, _ in faces}
style, code_js = asset('style.css', css_faces(lambda p, d: urls[p]) + '\n' + css), asset('app.js', script)
for f in sorted((SRC / 'site').iterdir()): shutil.copy(f, PUB / f.name)
TITLE, DESC = 'Nasib : héritage en islam, qui hérite et combien ?', "Composez la famille du défunt : Nasib montre le partage de l’héritage en islam étape par étape, avec le pourcentage de chacun et la source de chaque règle. Quatre écoles, gratuit, en français, néerlandais, anglais et arabe."
LD = {'@context': 'https://schema.org', '@type': 'WebApplication', 'name': 'Nasib', 'url': SITE + '/', 'description': DESC, 'inLanguage': ['fr', 'nl', 'en', 'ar'], 'applicationCategory': 'EducationalApplication', 'operatingSystem': 'Web', 'isAccessibleForFree': True, 'offers': {'@type': 'Offer', 'price': 0, 'priceCurrency': 'EUR'}, 'image': SITE + '/og.jpg'}
e = lambda s: H.escape(s, quote=True)
head = '\n'.join([
    f'<meta name="description" content="{e(DESC)}">', f'<link rel="canonical" href="{SITE}/">',
    *[f'<link rel="alternate" hreflang="{l}" href="{SITE}/{"" if l == "fr" else "?l=" + l}">' for l in ('fr', 'nl', 'en', 'ar')], f'<link rel="alternate" hreflang="x-default" href="{SITE}/">',
    '<link rel="manifest" href="/manifest.webmanifest">', '<link rel="icon" href="/icone.svg" type="image/svg+xml">', '<link rel="icon" href="/icone-192.png" sizes="192x192" type="image/png">', '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    '<meta name="apple-mobile-web-app-title" content="Nasib">',
    f'<meta property="og:type" content="website"><meta property="og:site_name" content="Nasib"><meta property="og:url" content="{SITE}/"><meta property="og:title" content="{e(TITLE)}"><meta property="og:description" content="Le partage de l’héritage en islam, étape par étape, avec les sources."><meta property="og:image" content="{SITE}/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Une rosace dorée de 24 pièces partagée entre les membres d’une famille"><meta name="twitter:card" content="summary_large_image">',
    *[f'<link rel="preload" href="{urls[p]}" as="font" type="font/woff2" crossorigin>' for p in ('cardo-latin-700-normal.woff2', 'readex-pro-latin-wght-normal.woff2')],
    f'<link rel="stylesheet" href="{style}">', f'<script type="application/ld+json">{json.dumps(LD, ensure_ascii=False)}</script>'])
site = page(head, f'<div class="tools"><button type="button" class="tool" id="install" data-act="install" data-l="fiche.install" hidden>{ICON(DOWN)}</button><button type="button" class="tool" data-act="shareapp" data-l="share">{ICON(SHARE)}</button></div>',
    f'<noscript><p class="ns">Nasib a besoin de JavaScript pour calculer. Activez-le dans votre navigateur.</p></noscript>\n<script src="{code_js}" defer></script>').replace('<title>Nasib, héritage en islam</title>', f'<title>{e(TITLE)}</title>')
(PUB / 'index.html').write_text(site, 'utf-8')
keep = ['/', style, code_js, *urls.values(), '/manifest.webmanifest', '/icone.svg', '/icone-192.png']
mark = hashlib.sha256((site + ''.join(keep)).encode()).hexdigest()[:10]
(PUB / 'sw.js').write_text(read('sw.js').replace('/*VERSION*/', mark).replace('/*FILES*/', json.dumps(keep)[1:-1]), 'utf-8')
(PUB / 'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n', 'utf-8')
(PUB / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join(f'<url><loc>{SITE}/{"" if l == "fr" else "?l=" + l}</loc></url>' for l in ('fr', 'nl', 'en', 'ar')) + '</urlset>\n', 'utf-8')
kb = lambda n: f'{n / 1024:.0f} Ko'
print(f"dist/index.html : {kb(len(one.encode()))} ; public/ : page {kb(len(site.encode()))}, script {kb(len(script.encode()))}, style {kb((PUB / style[1:]).stat().st_size)}, polices {kb(sum(len(f[2]) for f in faces))}")
