# Quantités dans les étapes — design court

Demandé le 2026-12-07 : les quantités citées dans les étapes doivent suivre le nombre de parts choisi.

## Décisions

- Dans le texte d'une étape, une quantité s'écrit entre accolades : `{90 g}`, `{2}`, `{1 c. à soupe}`, `{0,5}`.
- À l'affichage, le nombre est multiplié par « parts choisies / parts de la recette ». L'unité écrite est conservée.
- L'arrondi est le même que dans la liste d'ingrédients : 5 g ou 5 ml au-delà de 50, 1 en dessous, 0,5 pour les pièces et les cuillères.
- Le texte hors accolades ne change jamais (températures, durées, taille du moule).
- Le mode cuisine reprend le nombre de parts choisi sur la fiche (`?parts=N`), y compris dans son tiroir d'ingrédients.
- Le formulaire explique la syntaxe sous le titre « Étapes ».

## Approches écartées

- **Détection automatique des nombres :** elle confondrait « 180 °C », « 20 s » ou « moule de 20 cm » avec des quantités.
- **Référence à une ligne d'ingrédient :** plus lourde à saisir, et un ingrédient utilisé en deux fois (le sucre du brownie) ne s'exprime pas.
