# Aliments à part et repas modifiés — conception

Date : 2026-12-08. Statut : à valider.

## Pourquoi

Le suivi compte les repas du planning et les saisies à la main. Deux cas reviennent souvent et ne sont pas bien couverts :

- **Un à-côté qui n'est pas une recette.** Exemple : avec 1/6 de quiche, 50 g de pâtes et un peu de sauce magique ; ou une canette de coca, une pomme. L'utilisateur ne veut pas le mettre dans la Semaine, mais il doit compter dans les calories. « Saisir à la main » existe, mais il faut connaître et taper les calories soi-même.
- **Une recette faite autrement ce jour-là.** Exemple : la quiche faite avec des dés de jambon au lieu des lardons. Les calories de ce repas doivent suivre ce qui a été cuisiné, sans changer la recette de « Mes recettes ».

## Objectifs

- Ajouter un aliment de la table nutritionnelle (Ciqual) avec sa quantité ; calories et macros calculées seules.
- Si l'aliment n'est pas dans la table, la saisie à la main reste possible (elle existe déjà).
- Modifier les ingrédients d'un repas d'un jour donné : remplacer, changer une quantité, retirer, ajouter. La recette n'est pas touchée.
- Revenir à la recette d'origine pour ce repas.
- Pour un repas à venir, la liste de courses suit les ingrédients modifiés : l'utilisateur anticipe ses achats (des dés de jambon, plus de lardons).

## Non-objectifs

- Pas de modification des étapes, du nombre de parts de la recette ou du nom du repas.
- Pas de nouvelle base d'aliments (produits de marque, codes-barres).

## Anti-objectifs

- Modifier un repas ne doit jamais changer la recette, ni les autres jours où elle est prévue ou mangée.
- Un aliment ou un repas modifié ne doit pas apparaître dans la Semaine.

## Approches étudiées

- **Repas modifié, A. Les ingrédients du repas.** Choisie par l'utilisateur. Le repas reçoit sa propre copie de la liste d'ingrédients, modifiable comme dans l'éditeur de recette ; ses valeurs sont calculées depuis cette copie.
- **Repas modifié, B. Chiffres corrigés à la main.** Écartée : l'utilisateur ferait le calcul lui-même et le changement d'ingrédient ne serait noté nulle part.
- **Aliment à part :** une seule voie raisonnable, réutiliser la recherche Ciqual et le calcul déjà présents dans l'éditeur de recette.

## Ce qui est décidé

### Ajouter un aliment

- Le panneau du « + » d'un moment, dans la Journée, propose trois boutons : « Une recette », « Un aliment », « Saisir à la main ».
- « Un aliment » ouvre un panneau : recherche dans la table Ciqual (la même que pour les ingrédients d'une recette), puis quantité et unité (g, ml, pièce, c. à soupe, c. à café), avec le poids d'une pièce ou la densité quand il le faut, comme dans l'éditeur de recette. Calories et macros s'affichent en direct ; bouton « Ajouter ».
- La recherche ne propose que des aliments de la table. Si rien ne convient, un lien « Pas dans la liste ? Saisir à la main » ouvre la saisie à la main, avec le texte tapé comme nom.
- La ligne de la Journée affiche le nom de l'aliment et sa quantité (ex. « Pâtes alimentaires, cuites · 50 g ») et compte pour une part. Les valeurs sont calculées et figées à l'enregistrement, comme pour une saisie à la main.
- Toucher la ligne rouvre le panneau pour changer l'aliment ou la quantité, ou supprimer la ligne.
- Les récents du panneau « Un aliment » listent les derniers aliments ajoutés (aliment et quantité) pour les remettre en un geste.

### Modifier un repas

- Toucher le nom d'un repas tiré d'une recette, dans la Journée, ouvre un panneau avec « Voir la recette » et « Modifier les ingrédients ».
- « Modifier les ingrédients » montre la liste des ingrédients pour la recette entière (son nombre de parts), avec les mêmes lignes que l'éditeur de recette : quantité, unité, aliment lié, poids par unité, retrait, ajout d'un ingrédient. Un ingrédient se remplace en le retirant et en ajoutant l'autre.
- En bas : les calories d'une part recalculées, et « Enregistrer ».
- Ma part ne change pas (ex. 1/6 de la quiche reste 1 part sur 6).
- Après enregistrement, la ligne garde le nom de la recette et affiche « modifié ». Le panneau propose alors aussi « Revenir à la recette », qui retire la modification.
- Cela marche pour un repas du planning (passé, aujourd'hui ou à venir) et pour une recette ajoutée à la main dans la Journée.
- Dans la Semaine, un repas modifié affiche aussi « modifié » : l'utilisateur voit qu'il ne suit pas tout à fait la recette.

### Liste de courses

- « Envoyer aux courses » depuis la Semaine prend les ingrédients modifiés pour un repas modifié. Les repas non modifiés d'une même recette restent additionnés comme aujourd'hui.
- Un repas modifié forme sa propre entrée dans Courses, sous le nom de la recette suivi de « (modifiée) » et de son jour (ex. « Quiche aux poireaux (modifiée, jeudi) »), avec ses parts.
- Si ce repas est déjà dans Courses, modifier ses ingrédients (ou revenir à la recette) met la liste à jour aussitôt, sans renvoyer la semaine. Les articles cochés le restent quand leur ligne existe encore.
- « Ajouter aux courses » depuis la fiche recette ne change pas : il prend la recette officielle.

### Données

- **Aliment :** ligne de journal sans recette, avec `food: { code, quantity, unit, gramsPerUnit? }`, `name` = nom Ciqual, `portions: 1`, `perPortion` calculé à l'enregistrement.
- **Repas du planning modifié :** la modification est portée par le créneau de la Semaine (`semaine.json`) : `PlannedSlot.ingredients` (copie modifiée) et `PlannedSlot.baseServings` (parts de la recette au moment de la modification, base de la mise à l'échelle). La Journée et Courses lisent ce créneau.
  - La ligne de journal du repas suit le créneau : ses valeurs en direct sont calculées depuis `ingredients` quand il y en a. La recopie des jours passés fige ces valeurs-là.
  - Un créneau passé qui a déjà sa ligne figée n'est plus suivi : le modifier après coup met à jour la ligne de journal directement (même calcul, valeurs figées de nouveau).
- **Recette ajoutée à la main dans la Journée :** pas de créneau ; la modification est portée par la ligne de journal (`ingredients`, `baseServings`, `perPortion` recalculé).
- **Revenir à la recette** retire `ingredients` et `baseServings` (du créneau ou de la ligne) ; une ligne de journal pas encore passée suit de nouveau la recette en direct.
- **Courses :** `ShoppingEntry` reçoit un `slotId` facultatif. Une entrée avec `slotId` est identifiée par ce créneau (et non par sa recette) et prend ses ingrédients sur le créneau ; si le créneau n'est plus modifié, elle reprend la recette.
- Les nouveaux champs sont facultatifs : `semaine.json`, `suivi.json` et la liste de courses gardent leur version, et une ancienne version de l'appli les ignore.

## Laissé au développeur

- Le découpage des panneaux (un composant « aliment », un composant « ingrédients du repas ») et le partage des lignes d'ingrédient avec l'éditeur de recette.
- Le texte exact du badge « modifié » et sa place sur la ligne.
