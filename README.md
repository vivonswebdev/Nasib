# Nasib

L’héritage en islam, étape par étape, avec les sources. Quatre écoles sunnites, quatre langues (français, néerlandais, anglais, arabe).

Site : https://nasib-heritage.vercel.app

## Ce que fait l’app

- **Calculer** : on compose la famille du défunt, une rosace de 24 pièces se partage sous les yeux, jusqu’au pourcentage de chacun.
- **Fiche finale** : résultat, base de calcul, étapes, personnes bloquées, source de chaque part. À imprimer ou à enregistrer en PDF.
- **Comprendre** : neuf leçons animées. **Cas célèbres** : douze cas. **Sources** : versets, hadiths, pages de livres.
- Marche sans réseau et s’installe sur le téléphone. Aucun compte, aucun appel vers un autre site : les noms et les montants restent sur l’appareil.

## Le code

| Fichier | Rôle |
|---|---|
| `src/engine.js` | Le calcul des parts, en fractions exactes |
| `src/story.js` | Du calcul aux étapes racontées |
| `src/fiche.js` | La fiche finale |
| `src/stage.js`, `src/avatars.js` | La scène animée |
| `src/lessons.js` | Les leçons et les cas célèbres |
| `src/sources.js` | Versets, hadiths, livres, passages surlignés |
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

Nasib aide à comprendre et à préparer. Ce n’est ni une fatwa, ni un acte de notaire. L’app ne calcule pas les successions en chaîne, l’enfant à naître, les parents éloignés, les arrière-grands-parents ni le legs obligatoire de certaines lois.

Polices : El Messiri, Readex Pro et Amiri Quran, licence SIL OFL (dossier `polices`). Texte des versets : paquet npm `quran-validator`, licence MIT.
