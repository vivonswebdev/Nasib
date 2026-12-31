#!/bin/sh
# Toute la série de tests. Il faut Node, Python, Playwright (Python) et Chrome.
cd "$(dirname "$0")/.." && python3 build.py || exit 1
node test/cas_classiques.js | tail -1; node test/genere.js 60000 7 | python3 test/second_moteur.py | tail -1; node test/recits.js | tail -2 | head -1
node test/langues.js | tail -1; node test/lecons.js; node test/passages.js; node test/sources.js; node test/fiche.js
for t in parcours site ecrans voix_lecture acces fluidite; do echo "== $t"; python3 test/$t.py | tail -${N:-1}; done
