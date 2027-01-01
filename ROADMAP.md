# Nasib : héritage en islam

Dernière mise à jour : 1er janvier 2027
Site : https://nasib-heritage.vercel.app

## TERMINÉ ET TESTÉ

| Élément | Preuve |
|---|---|
| Calcul des parts, quatre écoles (malikite, hanafite, chaféite, hanbalite) | 66 cas des livres, 216 vérifications, 0 erreur. Second moteur écrit à part : 130 787 familles × 4 écoles = 523 148 calculs, 0 écart |
| Cas rares : ’awl, radd, Akdariyya, Mushtaraka, Mâlikiyya, deux cas de Omar, grand-père avec frères | Tous rencontrés dans la série ci-dessus |
| Enfant à naître, personne disparue, décès à la suite (munâsakha, jusqu’à cinq après le premier), legs obligatoire marocain | 39 exemples chiffrés des livres et 2 de la pratique marocaine, tous justes. Second moteur écrit à part : 115 459 calculs, 0 écart. Liens de parenté relus dans un arbre généalogique : 21 549 situations, 0 écart. À l’écran : 239 vérifications, 0 ratée |
| Phrases d’explication exactes | 269 652 phrases sur 38 063 familles, puis 140 704 phrases sur 15 602 cas particuliers : 0 fausse. Les règles de contrôle sont écrites à part du code de l’app |
| Montants écrits de toutes les façons (« 250.000 », « 1.250.000,50 », « 1,250,000 », chiffres arabes) | 20 040 lectures, 0 fausse |
| Fiche finale : parts, base de calcul, montants, étapes, personnes bloquées, source de chaque part | 39 197 familles, 329 257 contrôles, 0 faux (total de 100 %, parts entières, somme des montants, sources présentes) |
| Fiche en PDF ou imprimée | Format A4, deux pages pour une famille courante |
| Sources comparées école par école | 55 sources, 124 renvois à une page de livre : chaque page ouverte sur turath.io et relue. 33 points de consensus, dont 28 recalculés dans les quatre écoles : 0 écart. Loi marocaine : texte officiel de la Cour constitutionnelle |
| Noms des héritiers et montants | Gardés sur l’appareil, absents du lien partagé (testé) |
| Lien qui rouvre le même calcul | 2 997 familles au hasard, aller et retour identiques. Les liens de l’ancienne version marchent encore |
| Récit animé, étape par étape | 39 380 récits et 11 703 récits de cas particuliers relus par un script, 0 défaut |
| Écran identique au calcul | 297 vérifications de parcours, 0 ratée |
| 10 leçons animées, 12 cas célèbres | 155 chiffres comparés au moteur |
| Français, néerlandais, anglais, arabe | Mêmes textes dans les quatre langues, aucun vide. Les quatre ont été relues en entier le 1er janvier 2027 |
| Habillage refait : lapis, feuille d’or, ivoire ; rosace en relief, 23 portraits, 16 objets, balance et bibliothèque, logo, icônes, image de partage | Chaque écran regardé de jour et de nuit, en français et en arabe, sur téléphone, tablette et ordinateur, et dans le moteur de Safari |
| Couleurs des parts | 176 contrôles : chaque part se distingue de l’or et des autres familles, aussi pour les daltoniens ; textes lisibles de jour et de nuit |
| Téléphone, tablette, ordinateur, clair et sombre | 8 largeurs × 4 langues, chaque étape : 0 débordement. Accessibilité (axe-core), cas particuliers compris : 0 problème |
| Moteur de Safari (WebKit 2.52 sous Linux) | 43 vérifications, 0 ratée : animation, famille, montant, disparu, décès à la suite, fiche, arabe |
| Marche hors ligne, page d’erreur, règles de sécurité, aucun appel vers un autre site | 47 contrôles sur une copie locale du site, 0 raté |
| Site en ligne sur Vercel | Ouvert le 1er janvier 2027 dans Chrome : quatre décès à la suite, montant « 250.000 » lu 250 000 €, personne disparue en arabe, animation active |
| Tests lancés par GitHub à chaque envoi | Réussis sur les machines de GitHub (2 min 19 s), avant la mise en ligne |
| Fluidité | 59 à 60 images par seconde ; 49 à 59 avec un processeur 6 fois plus lent |

## IMPLÉMENTÉ NON VÉRIFIÉ

- Vrai iPhone : ajout à l’écran d’accueil, PDF, partage du lien.
- Voix : testée avec une voix simulée. À essayer sur un vrai téléphone.
- Néerlandais et arabe : à relire par une personne dont c’est la langue.

## BLOQUÉ

- Validation religieuse : il faut un savant spécialisé en farâ’id. À lui montrer d’abord : grand-père avec frères, retour (radd), enfant à naître, personne disparue, legs obligatoire marocain.
- Comparaison avec des calculateurs en ligne : pas faite, l’outil l’a refusée.

## À FAIRE

1. Parents éloignés (dhawû al-arhâm) : enfants des filles et des sœurs, tantes, oncles côté mère.
2. Suivre la réforme du Code marocain : fin décembre 2026, le texte n’était pas encore déposé au Parlement.

## Changé avec le nouvel habillage (1er janvier 2027)

- Titres : dans l’ancienne écriture, le I majuscule ressemblait à un l (« Ils héritent »). Cardo pour le latin, Amiri pour l’arabe.
- La part d’une sœur ne se confond plus avec l’or qui reste à partager.
- Liste des leçons et cas célèbres : chaque image montre le vrai partage de la leçon ou du cas.
- Image de partage en JPEG (153 Ko), pour s’afficher aussi dans WhatsApp.
- Retour arrière : branche `v4` (faea727).

## Corrigé dans la version du 1er janvier 2027

- « 250.000 » était lu 250 et « 1.250.000 » était lu 1,25.
- 2 986 phrases d’explication étaient inexactes pour la famille affichée (sur 269 400).
- Le tableau des écoles appliquait l’option marocaine ou celle du Trésor à des écoles qui ne la suivent pas.
- Une vingtaine de renvois de livres et 18 points de consensus ouvraient la mauvaise page, ou portaient un mauvais numéro.
- Les pourcentages arrondis n’étaient pas les mêmes partout : deux décimales dans toute l’app.
- La grand-mère côté père : la phrase oubliait de dire que le père n’est plus là.

## Prochaine action

Imprimer cinq fiches (une famille simple, un cas avec ’awl, un grand-père avec frères, une personne disparue, un legs marocain), les faire relire par un savant, puis traiter ses remarques.
