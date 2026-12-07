# Direction artistique « Pistache » — design

Validé le 2026-12-07.

## Intention

L'app fonctionne mais l'utilisateur la trouve « pas super belle ». Il aime les formes de la maquette « Marché »
(bandeau arrondi, grandes photos en mosaïque, pastilles, bouton + carré) et traverse une « période vert foncé /
bordeaux ». Parmi six variantes, il a retenu **5. Pistache** : clair, rond, joyeux et gourmand.

## Objectifs

- Appliquer la DA Pistache à tous les écrans : liste, fiche, formulaire, courses, réglages, mode cuisine, bannière de synchro.
- La liste devient une mosaïque de photos.
- Une recette sans photo reste belle.
- Mettre à jour l'icône de l'app et la couleur de thème.

## Hors périmètre

- Aucun changement de données, de synchro ou de logique métier.
- Aucun nouvel écran ni nouvelle fonction.

## Ce qui ferait échouer le projet

- Une perte de lisibilité en cuisine : contraste insuffisant, texte illisible sur une photo claire.
- Une liste qui paraît vide ou cassée quand les recettes n'ont pas de photo.
- Des tests ou un parcours e2e qui cassent parce que les libellés ou les rôles accessibles ont changé.

## Contraintes

- La pile actuelle reste en place : CSS par composant et variables dans `src/styles/tokens.css`. Pas de framework CSS.
- Les libellés, les rôles et les noms accessibles des tests restent inchangés, sauf nécessité.
- Contraste AA minimum : 4.5:1 pour le texte courant, 3:1 pour les grands textes et les contours d'éléments actifs.
- Les polices viennent de Google Fonts. Elles sont déjà mises en cache par le service worker.

## Approches

- **Retenue : refonte par les tokens puis écran par écran.** On change les couleurs et la police dans `tokens.css`,
  puis on reprend le CSS de chaque composant. Seuls la carte de recette (mosaïque) et l'en-tête de la fiche changent de
  structure HTML. Coût faible, aucun risque sur la logique.
- Écartée : réécrire les écrans. Plus long, sans gain visible, et cela risque de casser les tests.
- Écartée : ajouter un framework CSS (Tailwind, etc.). Il faudrait toucher tous les fichiers pour un résultat identique.

## Décisions

Toutes ces décisions sont validées par l'utilisateur.

### Palette

| Rôle | Couleur |
|---|---|
| Fond | pistache `#E4E9D8` |
| Surface (cartes, champs, barre du bas) | blanc `#FFFFFF` |
| Encre et contours | vert foncé `#1D4733` |
| Actions (bouton +, bouton principal, « À tester », quantités, chiffres clés) | bordeaux `#8A1F35` |
| Texte secondaire | `#66756B` |
| Filets | `#CFD7C3` |

### Typographie

Une seule famille, **Gabarito** (500, 700, 800), qui remplace Bricolage Grotesque et Atkinson Hyperlegible. Titres
en 800, avec un interlettrage serré (−0.03em).

### Formes

- Cartes : bordure blanche de 4 px, rayon 26 px et ombre pleine `0 4px 0 #1D4733`.
- Filtres : pastilles cerclées de vert. La pastille active est en vert plein.
- Barre du bas : blanche et flottante, rayon 22 px, même ombre pleine. Le bouton + est un carré arrondi bordeaux.

### Liste

- Le titre « Mes recettes » est grand, en vert foncé, directement sur le fond pistache.
- Le champ de recherche est blanc et arrondi.
- Mosaïque sur 2 colonnes. La première recette occupe toute la largeur. Sur un écran large, 3 ou 4 colonnes.
- Le nom et les métadonnées s'affichent sur la photo, au-dessus d'un dégradé sombre.
- Le statut est une pastille en haut à gauche : blanche pour « Approuvée », bordeaux pour « À tester ».

### Recette sans photo

Une tuile pleine, vert foncé ou bordeaux selon la recette. La couleur est stable, déduite de l'identifiant. Elle
affiche l'initiale du plat en très grand, en Gabarito 800.

### Fiche recette

- Grande photo en haut, coins arrondis en bas (40 px), bouton retour rond blanc et pastille de statut sur la photo.
  Sans photo, une tuile comme dans la liste.
- Les chiffres clés (temps, kcal par part, parts) sont dans des pastilles blanches, avec les chiffres en bordeaux.
- Le sélecteur de parts a des boutons ronds. Ils sont pistache sur le panneau nutrition vert foncé, où il est posé
  (écart d'implémentation : des boutons vert foncé y seraient invisibles).
- Les quantités sont en bordeaux.
- Le bouton principal « Mode cuisine » est bordeaux.

### Formulaire, courses et réglages

- Les sections sont des cartes blanches au style « carte » ci-dessus.
- Les champs sont blancs, avec une bordure verte au focus.
- Les suggestions de tags et de matériel reprennent le style des pastilles cerclées.

### Mode cuisine

Il reste sombre : fond vert très foncé (`#12291F` environ), texte clair, minuteurs et bouton principal bordeaux.

### Icône et thème

- `theme_color` passe à `#1D4733` et `background_color` à `#E4E9D8`.
- Les icônes PNG sont régénérées avec `scripts/build-icons.py`, aux mêmes couleurs.

## Laissé au constructeur

- Les teintes exactes des états survol, pressé et désactivé, ainsi que la couleur du dégradé sur les photos.
- Le style de la bannière de synchro et des messages d'erreur. Le rouge danger doit rester distinct du bordeaux.
- Les points de rupture exacts de la mosaïque.
- Le dessin de l'icône, dans la palette ci-dessus.
