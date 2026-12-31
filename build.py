#!/usr/bin/env python3
"""Assemble l'app en une seule page : dist/index.html
   - les versets viennent d'un jeu de données du Coran, contrôlé lettre par lettre avec deux autres ;
   - les polices sont réduites aux caractères utiles et intégrées, l'app marche donc sans réseau."""
import base64, json, pathlib, re, subprocess, io
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).parent
SRC, FONTS, OUT = ROOT / 'src', ROOT / 'polices', ROOT / 'dist'
OUT.mkdir(exist_ok=True)
VERSES = json.loads((ROOT / 'data/versets.json').read_text('utf-8'))

read = lambda p: (SRC / p).read_text('utf-8')
JS = ['engine.js', 'i18n/fr.js', 'i18n/nl.js', 'i18n/en.js', 'i18n/ar.js', 'sources.js', 'story.js', 'avatars.js', 'stage.js', 'lessons.js', 'app.js']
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
quran = {ord(c) for c in ''.join(VERSES.values()) + ''.join(re.findall(r"ar: '([^']+)'", read('sources.js')))} | {0x20, 0xA0}

def cut(path, chars):
    font = TTFont(path, recalcTimestamp=False)   # même entrée, même fichier
    o = subset.Options(); o.layout_features = ['*']; o.flavor = 'woff2'; o.notdef_outline = True; o.name_IDs = [1, 2]; o.drop_tables += ['DSIG']
    s = subset.Subsetter(o); s.populate(unicodes=chars); s.subset(font)
    b = io.BytesIO(); font.flavor = 'woff2'; font.save(b)
    return base64.b64encode(b.getvalue()).decode(), len(b.getvalue())

faces, size = [], 0
def face(name, path, chars, weight, rng):
    global size
    data, n = cut(FONTS / path, chars); size += n
    faces.append(f"@font-face{{font-family:\"{name}\";src:url(data:font/woff2;base64,{data}) format(\"woff2\");font-weight:{weight};font-display:swap;unicode-range:{rng}}}")
LAT, ARA = 'U+0000-02FF,U+2000-206F,U+20A0-20BF,U+2212', 'U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF'
face('Nasib Titre', 'el-messiri-latin-700-normal.woff2', latin, 700, LAT)
face('Nasib Titre', 'el-messiri-arabic-700-normal.woff2', arab, 700, ARA)
face('Nasib Texte', 'readex-pro-latin-wght-normal.woff2', latin, '160 700', LAT)
face('Nasib Texte', 'readex-pro-arabic-wght-normal.woff2', arab, '160 700', ARA)
face('Nasib Coran', 'amiri-quran-arabic-400-normal.woff2', quran, 400, 'U+0000-FFFF')

html = read('template.html').replace('/*FONTS*/', '\n'.join(faces)).replace('/*CSS*/', read('style.css')).replace('/*JS*/', js)
(OUT / 'index.html').write_text(html, 'utf-8')
print(f"dist/index.html : {len(html.encode())//1024} Ko, dont polices {size//1024} Ko")
