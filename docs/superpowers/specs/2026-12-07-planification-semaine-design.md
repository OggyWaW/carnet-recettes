# Planifier ses repas plus vite — conception

Date : 2026-12-07. Statut : à valider.

## Pourquoi

Planifier un repas est pénible aujourd'hui :

- Dans la Semaine, le « + » ouvre une longue liste de noms en texte seul. Elle contient toutes les recettes de « Mes recettes » puis tout le Catalogue (145 recettes et plus), sans photo ni filtre. Une deuxième étape demande ensuite les parts.
- Depuis une fiche recette, « Planifier » propose une liste déroulante de 13 jours puis Midi/Soir. On ne voit pas ce qui est déjà prévu.
- Un repas peut avoir entrée, plat et dessert. La Semaine doit le montrer sans devenir chargée.

L'utilisateur ne sait pas encore s'il planifiera tout d'un coup ou repas par repas. On rend donc le geste de base rapide, sans imposer de façon de faire.

## Objectifs

- Trouver une recette en quelques secondes : photos, onglets, filtres par type de plat, recettes récentes.
- Ajouter plusieurs plats au même repas sans rouvrir le panneau.
- Une Semaine visible, lisible et aérée, même avec trois plats par repas.
- Planifier depuis une fiche en voyant la semaine et ce qui est déjà prévu.

## Hors sujet

- Un mode « Préparer ma semaine » avec un panier de recettes. Ce sera possible plus tard, en réutilisant le panneau de choix.
- Des suggestions automatiques de menus.
- Le glisser-déposer entre créneaux.
- Changer le style des autres onglets.
- Changer le format des données de la Semaine, en dehors des parts d'un créneau.

## À éviter

- Des boutons − / + / × sur chaque ligne de la Semaine. C'est ce qui charge l'écran.
- Plus de gestes qu'aujourd'hui pour ajouter un seul plat. Aujourd'hui il en faut 3 : « + », la recette, « Ajouter ». Demain il en faudra 3 : « + Ajouter », la carte, « Terminé ».

## Approches envisagées

1. **Choisir plus vite, au même endroit.** On garde le principe actuel (un repas, on ajoute des recettes) et on refait le panneau de choix, la Semaine et « Planifier ». **Retenue** : elle règle directement les deux gênes, et ses éléments serviront aux deux autres approches.
2. **Mode « Préparer ma semaine ».** On met d'abord des recettes dans un panier, puis on les place dans les créneaux. Écartée pour l'instant : c'est lourd pour ajouter un seul repas, et l'utilisateur ne sait pas encore s'il planifie d'un coup.
3. **Semaine proposée automatiquement.** Écartée : c'est le plus gros chantier, et il faudrait deviner les habitudes de l'utilisateur.

Pour afficher plusieurs plats, deux formes ont été comparées :

- **A** : le plat en vedette, entrée et dessert en pastilles.
- **B** : une ligne par plat.

**B a été retenue.** Trois habillages de B ont ensuite été proposés : « Calendrier », « Photos d'abord » et « Menu de bistrot ». **« Photos d'abord » a été retenu.**

Les maquettes de référence sont servies par le serveur de développement : `public/import/maquette-semaine.html`, `-2.html` et `-3.html`. Ce dossier n'est pas versionné, et les écrans sont décrits ci-dessous.

## Ce qui est décidé

### 1. La page Semaine (habillage « Photos d'abord »)

- **Fond et en-tête du jour**
  - Le fond de la page Semaine est plus clair (#f3f5ee). Les autres onglets ne changent pas.
  - Le titre du jour est en gras, environ 20 px (« Mercredi 9 »), avec une pastille bordeaux « Aujourd'hui » pour le jour même.
  - Les jours passés restent atténués comme aujourd'hui.
- **Un repas = une carte**
  - La carte du midi est blanche. Celle du soir est légèrement teintée (#eaf0e1).
  - En tête de carte, le libellé « Midi » ou « Soir » à gauche, et un bouton « + Ajouter » à droite (pilule vert foncé).
  - Le bouton n'apparaît pas au-delà de la durée de conservation de 21 jours (règle actuelle).
  - Un repas vide affiche « Rien de prévu ».
- **Une ligne par plat**
  - Photo 54 px aux coins arrondis, avec la tuile à initiale si la recette n'a pas de photo.
  - Nom en 16 px semi-gras.
  - Sous le nom, le type de plat en couleur : Entrée en vert (#3f8c62), Plat en vert foncé, Dessert en ocre (#b07a10), Apéro en bordeaux. Pour une recette du Catalogue, on ajoute « · Catalogue ».
  - À droite, les parts en gris (« 4 parts »).
- **Ordre dans un repas** : Apéro, Entrée, Plat, Dessert, puis les recettes sans type. À type égal, l'ordre d'ajout. Le type vient des étiquettes de la recette (`categoryOf`). Une recette sans type n'affiche pas de libellé.
- **Toucher un plat** ouvre un petit panneau en bas de l'écran (maquette 2, écran 4) :
  - photo, nom, et « Mercredi 9 · soir » ;
  - « Parts » avec − et +, de 1 à 12, enregistré tout de suite ;
  - « Ouvrir la recette », qui ouvre la fiche avec ces parts ;
  - « Retirer de mercredi soir », qui retire tout de suite et ferme le panneau.
- **Le reste ne change pas** : le bouton « Envoyer la semaine aux courses » et les flèches de semaine.

### 2. Le panneau de choix (« + Ajouter »)

- **Ouverture** : le panneau monte du bas et prend presque tout l'écran. Son titre est « Mercredi 9 · soir ».
- **Recherche** : la recherche porte sur le nom et les ingrédients (`filterRecipes`).
- **Onglets** : deux onglets, « Mes recettes » et « Catalogue ». « Mes recettes » est ouvert d'abord, sauf s'il est vide.
- **Filtres par type** : Entrées, Plats, Desserts, Apéros.
  - Un seul filtre actif à la fois, et retoucher le filtre actif l'enlève.
  - « Plats » est actif à l'ouverture.
  - Quand on tape une recherche, le filtre de type est ignoré, mais l'onglet reste pris en compte.
- **« Récemment planifiées »** : une rangée qui défile de côté, affichée seulement quand la recherche est vide.
  - Elle montre jusqu'à 8 recettes différentes, des créneaux les plus récents (même retirés) aux plus anciens.
  - Les recettes supprimées en sont exclues, et le filtre de type s'y applique.
  - Elle ne dépend pas de l'onglet.
- **Liste** : une carte par recette, triée de A à Z.
  - Chaque carte montre la photo, le nom, « durée · kcal / part » et un bouton rond « + ».
- **Toucher une carte** ajoute la recette tout de suite, avec ses parts habituelles (`recipe.servings`). La carte passe en « ✓ ».
  - Retoucher une carte « ✓ » retire le créneau qui vient d'être créé.
  - Une même recette ne peut pas être ajoutée deux fois dans la même ouverture du panneau.
- **Barre du bas** :
  - les miniatures rondes des plats ajoutés pendant cette ouverture ;
  - le texte « 2 plats ajoutés » (« Rien d'ajouté » au départ) ;
  - un bouton « Terminé ».
- **Fermeture** : « Terminé », Échap ou un toucher hors du panneau. Le focus revient au bouton « + Ajouter » du repas.

### 3. « Planifier » depuis une fiche recette

- **Ouverture** : le panneau monte du bas. Son titre est « Planifier Pâtes carbonara ».
- **Navigation** : on choisit entre la semaine en cours et la suivante, avec des flèches. Elles sont désactivées aux bornes, ce qui reprend la portée actuelle « d'aujourd'hui au dimanche suivant ».
- **Grille** : 7 colonnes (« lun 7 »…) sur 2 lignes, Midi et Soir.
  - Aujourd'hui est en bordeaux.
  - Les cases passées sont grisées et désactivées.
  - Une case déjà remplie affiche en gris le nom du plat principal (Plat d'abord, sinon le premier selon l'ordre du repas), suivi de « +1 » ou « +2 » s'il y a d'autres plats.
- **Choisir une case** : toucher une case la sélectionne, en bordeaux avec ✓. Une case déjà remplie se choisit aussi : la recette s'ajoute à côté des autres.
- **Parts** : un sélecteur − / + démarre avec les parts de la fiche.
- **Bouton** : il affiche « Choisis un repas » (désactivé) tant que rien n'est sélectionné, puis « Planifier mercredi 9 soir · 4 parts ». Aucune case n'est présélectionnée.
- **Confirmation** : après validation, la confirmation actuelle est conservée (« Planifiée … » avec « Voir la semaine »).

### 4. Données

- On ajoute `setSlotServings(id, servings)`, dans le domaine et dans `data/week.ts`. Comme `removeSlot`, il met à jour `updatedAt` pour que la fusion OneDrive garde la dernière modification.
- Rien d'autre ne change dans le format de la Semaine.

## Laissé au développeur

- **Découpage en composants.** Par exemple, une feuille du bas réutilisable pour les trois panneaux. Le composant `RecipePicker` actuel sera remplacé.
- **Accessibilité** : rôles `dialog`, libellés et ordre du focus, en suivant les habitudes du code actuel.
- **Animation d'ouverture** des panneaux, discrète et coupée si l'utilisateur préfère réduire les animations.
- **Tests** : mettre à jour `Week.test.tsx` et `RecipeDetail.test.tsx`, et ajouter les tests du panneau de choix et de `setSlotServings`.

## Choix faits par Claude, à vérifier

- Le fond plus clair ne s'applique qu'à la Semaine.
- On retire un plat sans demander de confirmation et sans « Annuler », comme le « × » actuel.
- Pendant une recherche, le filtre de type est ignoré.
- « Récemment planifiées » ne dépend pas de l'onglet.
- Aucune case n'est présélectionnée dans « Planifier ».
