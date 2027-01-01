#!/bin/sh
# Toute la série de tests. Il faut Node, Python, Playwright (Python) et Chrome.
cd "$(dirname "$0")/.." && python3 build.py || exit 1
node test/cas_classiques.js | tail -1; node test/genere.js 60000 7 | python3 test/second_moteur.py | tail -1; node test/verite.js; node test/verite_particuliers.js; node test/recits.js | tail -2 | head -1
node test/genere_liens.js | python3 test/liens.py; node test/particuliers.js; node test/genere_particuliers.js 30000 3 | python3 test/second_particuliers.py; node test/recits_particuliers.js
node test/couleurs.js; node test/montants.js; node test/langues.js | tail -1; node test/lecons.js; node test/passages.js; node test/sources.js; node test/fiche.js
for t in parcours cas site ecrans voix_lecture acces fluidite; do echo "== $t"; python3 test/$t.py | tail -${N:-1}; done
# Facultatif, le moteur de Safari : Xvfb :99 & python3 test/webkit.py
