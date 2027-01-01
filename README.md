# Nasib

L’héritage en islam, étape par étape, avec les sources. Quatre écoles sunnites, quatre langues (français, néerlandais, anglais, arabe).

Site : https://nasib-heritage.vercel.app

## Ce que fait l’app

- **Calculer** : on compose la famille du défunt, une rosace de 24 pièces se partage sous les yeux, jusqu’au pourcentage de chacun.
- **Cas particuliers** : enfant à naître, personne disparue, héritiers morts avant le partage (jusqu’à cinq après le premier défunt), legs obligatoire du Code marocain (articles 369 à 372).
- **Fiche finale** : résultat, base de calcul, étapes, personnes bloquées, source de chaque part. À imprimer ou à enregistrer en PDF.
- **Comprendre** : dix leçons animées. **Cas célèbres** : douze cas. **Sources** : 10 versets, 13 hadiths, 33 points de consensus d’Ibn al-Mundhir, 53 livres avec la page exacte. Chaque page a été ouverte et relue.
- Marche sans réseau et s’installe sur le téléphone. Aucun compte, aucun appel vers un autre site : les noms et les montants restent sur l’appareil.

## Le code

| Fichier | Rôle |
|---|---|
| `src/engine.js` | Le calcul des parts, en fractions exactes |
| `src/story.js` | Du calcul aux étapes racontées |
| `src/special.js`, `src/special_story.js` | Les cas particuliers : calcul, puis récit |
| `src/fiche.js` | La fiche finale |
| `src/montant.js` | La lecture des montants, écrits à la belge, à la marocaine, à l’anglaise ou en chiffres arabes |
| `src/stage.js`, `src/avatars.js` | La scène animée |
| `src/lessons.js` | Les leçons et les cas célèbres |
| `src/sources.js`, `src/ijma.js` | Versets, hadiths, livres, passages surlignés, points de consensus |
| `src/i18n/` | Les textes dans les quatre langues |
| `src/app.js`, `src/style.css`, `src/template.html` | L’interface |
| `src/site/`, `src/sw.js` | Icônes, installation, marche hors ligne |

`public/` est fabriqué : ne pas le modifier à la main. Après un changement dans `src/` :

```sh
pip install fonttools brotli
python3 build.py        # refait public/ (le site) et dist/index.html (une seule page autonome)
sh test/tout.sh         # toute la série de tests (Node, Playwright pour Python, Chrome, npm i axe-core)
python3 outils/serveur.py   # essayer le site ici, avec les mêmes règles que Vercel
```

Chaque envoi sur `main` met le site à jour.

## Limites

Nasib aide à comprendre et à préparer. Ce n’est ni une fatwa, ni un acte de notaire. L’app ne calcule pas les parents éloignés (enfants des filles, tantes, oncles côté mère…), deux cas particuliers à la fois, plus de six décès à la suite, ni le legs obligatoire des autres pays que le Maroc. Pour des arrière-petits-enfants ou des arrière-grands-parents, l’écran dit à quelle place les mettre.

Polices : El Messiri, Readex Pro et Amiri Quran, licence SIL OFL (dossier `polices`). Texte des versets : paquet npm `quran-validator`, licence MIT.
