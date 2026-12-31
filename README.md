# Nasib

App d’une seule page, sans serveur : `dist/index.html` s’ouvre directement et se met en ligne telle quelle (GitHub, Vercel).

- `src/engine.js` : le calcul des parts, en fractions exactes
- `src/story.js` : du calcul aux étapes racontées
- `src/stage.js` : la scène animée
- `src/lessons.js` : les leçons et les cas célèbres
- `src/sources.js` : versets, hadiths, livres, passages surlignés
- `src/i18n/` : les textes en quatre langues
- `src/app.js`, `src/style.css`, `src/template.html` : l’interface

Construire : `python3 build.py` (il faut `pip install fonttools brotli`).
Tester : `sh test/tout.sh` (il faut Node, Playwright pour Python, Chrome, et `npm i axe-core`).

Polices : El Messiri, Readex Pro et Amiri Quran, sous licence libre SIL OFL (dossier `polices`).
Versets : jeu de données du paquet npm `quran-validator`.
