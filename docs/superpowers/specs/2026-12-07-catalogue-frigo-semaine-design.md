# Cahier des charges : Catalogue, Frigo et Semaine

Date : 2026-12-07. Statut : à valider.

## 1. Pourquoi

- **Ne pas mélanger.** « Mes recettes » ne doit contenir que des recettes testées et validées. Les recettes jamais testées vont dans un **Catalogue** à part, pour ne pas s'y perdre.
- **Ne rien jeter.** Quand 2 ou 3 aliments vont bientôt périmer, le **Frigo** trouve des recettes qui les utilisent, d'abord dans Mes recettes, puis dans le Catalogue.
- **Prévoir ses repas.** La **Semaine** place des recettes sur les jours à venir et envoie le tout dans Courses. C'est aussi le moyen naturel de caser les recettes du Catalogue à tester.

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- Deux espaces séparés, Mes recettes et Catalogue, avec un passage en un geste du second vers le premier.
- Une recherche Frigo par aliments cochés, sans connexion internet.
- Un planning de la semaine relié à Courses.
- Une structure prête à recevoir un catalogue de départ et les recettes ajoutées à la demande.

**Non-objectifs (cette fois)**
- Remplir le catalogue de départ. C'est une étape suivante, une fois la structure livrée et validée.
- Rechercher des recettes sur internet depuis l'appli. Pas de serveur aujourd'hui ; possible plus tard avec un NAS.
- Gérer un stock (placard, dates de péremption) ou un journal de ce qui a été cuisiné.
- Recalculer les calories de la semaine.

**Anti-objectifs (ce qui serait un échec même si ça marche)**
- Une recette non testée qui apparaît dans Mes recettes sans action de ta part.
- Perdre une recette, une liste de courses ou un planning lors d'une synchronisation, y compris avec un appareil resté sur l'ancienne version.
- Devoir ressaisir une recette pour la passer du Catalogue à Mes recettes.
- Un Frigo qui ne trouve rien parce qu'une fiche écrit « Courgettes » et l'autre « Courgette ».

## 3. Contraintes

- Appli web installée (PWA) hébergée sur GitHub Pages, sans serveur.
- Données sur l'appareil (IndexedDB), synchronisées avec OneDrive. Tout doit marcher hors ligne.
- Interface en français, sur téléphone d'abord. Même direction artistique « Pistache ».
- Les 8 recettes existantes et la liste de courses en cours sont conservées.
- Les règles de saisie des recettes restent valables pour le Catalogue : petites étapes, quantité à chaque utilisation, marqueurs `{…}`, ingrédients reliés à Ciqual.

## 4. Navigation

Barre du bas : 4 onglets plus le « + » au centre, pour la symétrie.

```
┌──────────┬──────────┬─────┬──────────┬──────────┐
│   Mes    │Catalogue │  +  │ Semaine  │ Courses  │
│ recettes │          │     │          │          │
└──────────┴──────────┴─────┴──────────┴──────────┘
```

Haut de Mes recettes et du Catalogue : bouton **Frigo** à gauche, titre au centre, roue des **Réglages** à droite.

```
┌─────────────────────────────────────────────┐
│ [Frigo]       Mes recettes            [⚙]   │
│ 8 recettes                                  │
│ [ Rechercher… ]                             │
│ (tags)                                      │
│ mosaïque                                    │
```

La barre du bas reste cachée sur les écrans plein page (fiche, modification, mode cuisine), comme aujourd'hui. Elle est aussi cachée sur la page Frigo, qui a son bouton retour.

## 5. Mes recettes et Catalogue

### 5.1 Modèle

Une recette du Catalogue a **exactement la même forme** qu'une recette de Mes recettes. Seul son rangement change.

- Le champ existant `status` sert de rangement :
  - `'approuvee'` : la recette est dans **Mes recettes** ;
  - `'a-tester'` : la recette est dans le **Catalogue**.
- Aucune donnée n'est convertie. Les valeurs actuelles gardent leur sens : le curry, seul « À tester » aujourd'hui, apparaît dans le Catalogue.
- Nouveau champ facultatif `sourceUrl?: string` : le lien d'origine de la recette. Il s'affiche sur la fiche en lien cliquable « Voir la recette d'origine ».
- Les libellés affichés changent : « Mes recettes » et « Catalogue » remplacent « Approuvée » et « À tester ».

### 5.2 Listes

- **Mes recettes :** liste actuelle, filtrée sur `approuvee`. Les pastilles de filtre « À tester » et « Approuvée » disparaissent ; les tags, la recherche et la mosaïque restent.
- **Catalogue :** même écran, filtré sur `a-tester`, titre « Catalogue ». Les tags proposés sont ceux des recettes du Catalogue.
- **Liste vide :**
  - Mes recettes : « Aucune recette validée. Teste une recette du Catalogue ou ajoute la tienne. »
  - Catalogue : « Le catalogue est vide. Ajoute une recette à tester avec le + . »

### 5.3 Fiche

- Même fiche pour les deux espaces : parts, calories, ingrédients, étapes, Mode cuisine, Ajouter aux courses.
- Le badge de statut affiche « Catalogue » pour une recette du Catalogue et disparaît pour Mes recettes.
- En plus, sur une recette du Catalogue :
  - **« Je l'ai testée, je la garde »** : passe la recette dans Mes recettes (`status` = `approuvee`, `updatedAt` mis à jour), puis affiche « Ajoutée à Mes recettes ». La fiche reste ouverte.
  - **« Retirer du catalogue »** : demande confirmation, puis supprime la recette (suppression logique, comme la suppression actuelle). Retour au Catalogue.
- Sur une recette de Mes recettes : lien discret **« Remettre dans le catalogue »**, pour corriger une erreur.
- Le bouton retour de la fiche ramène à l'espace d'où l'on vient (Mes recettes, Catalogue, Frigo ou Semaine).

### 5.4 Formulaire (« + » et Modifier)

- Le sélecteur à deux choix « À tester / Approuvée » devient **« Mes recettes / Catalogue »**.
- Valeur par défaut d'une nouvelle recette : l'espace d'où l'on vient. Depuis Semaine ou Courses : Catalogue.
- Nouveau champ « Lien de la recette d'origine » (facultatif) pour `sourceUrl`.

### 5.5 Courses

- Inchangé. Une recette du Catalogue peut y être ajoutée.

## 6. Frigo

### 6.1 Parcours

1. Bouton **Frigo** en haut de Mes recettes ou du Catalogue : ouvre la page Frigo (`#/frigo`).
2. Champ de recherche « Ajouter un aliment (ex. courgette) ». Les suggestions viennent de la table Ciqual, comme dans le formulaire de recette. Juste en dessous, des pastilles rapides avec les aliments les plus utilisés dans tes recettes.
3. Chaque aliment choisi devient une pastille retirable. Jusqu'à 5 aliments.
4. Les résultats se mettent à jour à chaque ajout ou retrait, en deux blocs :
   - **Dans mes recettes**
   - **Dans le catalogue**
5. Chaque résultat est une carte avec le nom, la photo ou l'initiale, et la ligne « Utilise : courgette, tomate (2 sur 3) ». Un clic ouvre la fiche ; le retour ramène au Frigo avec les mêmes aliments.
6. Les aliments choisis restent dans l'adresse (`#/frigo?a=…`) : ils survivent au retour arrière et au rechargement, sans être enregistrés ni synchronisés.

### 6.2 Correspondance aliment ↔ ingrédient

Un aliment choisi correspond à une ligne d'ingrédient si leurs **noms courts normalisés** sont égaux :
- Nom court : la partie avant la première virgule du nom Ciqual (« Courgette, pulpe et peau, crue » → « courgette »). Pour une ligne sans aliment Ciqual, c'est son libellé.
- Normalisation : minuscules, sans accents, sans « s » ou « x » final par mot, espaces simplifiés (fonction `normalize` existante, plus le pluriel).

Ainsi « Courgettes » (libellé libre), « Courgette, crue » et « Courgette, cuite » se rejoignent.

**Ajusté à l'implémentation (essai sur les vraies recettes) :**
- Les noms Ciqual réels n'ont souvent pas de virgule (« Oeuf cru », « Beurre à 80% MG minimum ») : l'égalité stricte ratait trop.
- Une ligne correspond si l'aliment choisi apparaît **comme suite de mots entiers** dans son libellé ou dans son nom Ciqual : « Poulet » trouve « Filets de poulet », « Œuf » trouve « Oeuf cru ».
- Exception pour les noms composés connus (« pomme de terre », « lait de coco », « noix de coco »…) : « Pomme » ne trouve pas « Pommes de terre ».
- Les options et les pastilles rapides montrent les libellés de tes fiches, pas les noms Ciqual. Les pastilles rapides ignorent les produits de placard (eau, sel, poivre, huile, sucre, farine, levure…) et regroupent les variantes (« Beurre doux » rejoint « Beurre »).

### 6.3 Classement

Dans chaque bloc :
1. D'abord les recettes qui utilisent **le plus d'aliments choisis**.
2. À égalité, les recettes au **temps total le plus court**.
3. Une recette qui n'utilise aucun aliment choisi n'apparaît pas.

### 6.4 Aucun résultat

- Si un bloc est vide : « Aucune recette avec ces aliments. »
- Si les deux blocs sont vides, ou en bas de page dans tous les cas : bouton **« Demander des idées à Claude »**. Il copie un message prêt à coller, par exemple « Trouve-moi 3 recettes avec courgette, tomate et feta, à ajouter au Catalogue. » Puis il affiche « Message copié. Colle-le dans ta conversation avec Claude. »

## 7. Semaine

### 7.1 Écran

- Onglet **Semaine** (`#/semaine`) : **lundi à dimanche** de la semaine en cours, avec flèches « semaine précédente » et « semaine suivante ». Aujourd'hui est mis en avant.
- Chaque jour a deux créneaux, **Midi** et **Soir**. Un créneau peut contenir zéro, une ou plusieurs recettes.
- Beaucoup de créneaux resteront vides : c'est normal. Un créneau vide tient sur une ligne fine avec son seul « + », pour que la semaine reste lisible.

```
┌─────────────────────────────────────────────┐
│ ‹   Semaine du 7 décembre   ›               │
│                                             │
│ Lundi 7                                     │
│   Midi  [+]                                 │
│   Soir  Risotto · 4 parts            [×]    │
│ Mardi 8                                     │
│   Midi  [+]                                 │
│   Soir  Curry (Catalogue) · 2 parts  [×]    │
│ …                                           │
│                                             │
│ [ Envoyer la semaine aux courses ]          │
└─────────────────────────────────────────────┘
```

### 7.2 Ajouter une recette à un créneau

- **Depuis la Semaine :** le « + » d'un créneau ouvre un choix avec recherche, en deux blocs : Mes recettes, puis Catalogue. Les parts proposées sont celles de la recette, modifiables avec le sélecteur de parts habituel.
- **Depuis une fiche :** bouton **« Planifier »** à côté de « Ajouter aux courses ». Il ouvre un choix du jour et du créneau sur la semaine en cours et la suivante, avec les parts choisies sur la fiche.

### 7.3 Dans un créneau

- Un clic sur la recette ouvre sa fiche au bon nombre de parts.
- [×] retire la recette du créneau, sans confirmation.
- Les recettes du Catalogue sont marquées « (Catalogue) ».

### 7.4 Envoyer aux courses

- Le bouton ajoute à Courses toutes les recettes de la semaine affichée, avec leurs parts.
- Si une même recette apparaît plusieurs fois dans la semaine, ses parts sont **additionnées**.
- Pour une recette déjà dans Courses, le total de la semaine **remplace** ses parts. Envoyer deux fois la même semaine ne double donc pas les quantités.
- Les autres recettes déjà dans Courses ne bougent pas.
- Message : « 5 recettes envoyées aux courses. Voir la liste ».
- Les jours passés sont ignorés ; aujourd'hui est inclus.

### 7.5 Données

- Un créneau planifié : `{ id, date: 'AAAA-MM-JJ', meal: 'midi' | 'soir', recipeId, servings, updatedAt, deletedAt? }`.
- Un retrait est une suppression logique, comme pour Courses, pour que la synchro le propage.
- Les créneaux datés de plus de 3 semaines sont effacés définitivement. Ce filtre s'applique pendant la fusion, des deux côtés, pour qu'un créneau effacé ne revienne pas de OneDrive.
- Une recette supprimée disparaît des créneaux à l'affichage.

## 8. Synchronisation

- Recettes et Catalogue : dans `carnet.json`, comme aujourd'hui. Aucun changement de format, hormis le champ facultatif `sourceUrl`.
- Semaine : dans un **fichier séparé `semaine.json`** du même dossier OneDrive, avec la même règle « le plus récent gagne » élément par élément et le même contrôle d'eTag.
  - Raison : un appareil resté sur l'ancienne version réécrit `carnet.json` sans les champs qu'il ne connaît pas. Un fichier séparé protège le planning.
- L'ancienne version conserve `sourceUrl` : son formulaire et sa fusion recopient la recette entière, champs inconnus compris. Un test le vérifie.

## 9. Approches étudiées

**Rangement Mes recettes / Catalogue**
- **A. Réutiliser le champ `status` (retenu).** Aucune migration, compatible avec un appareil resté sur l'ancienne version, passage d'un espace à l'autre en un champ.
- B. Nouveau champ `place` avec migration. Plus explicite dans le code, mais une migration de données et un risque d'incohérence avec l'ancienne version, pour aucun gain visible.
- C. Catalogue dans un stockage séparé. Séparation maximale, mais le passage vers Mes recettes devient une copie et tout le code (fiche, mode cuisine, courses) est à dupliquer.

**Correspondance Frigo**
- A. Même code Ciqual. Simple mais trop strict : « Courgette crue » et « Courgette cuite » ont deux codes.
- **B. Nom court normalisé (retenu).** Rattrape crue, cuite, pluriels et libellés libres ; quelques variantes éloignées passent à côté.
- C. Liste de synonymes tenue à la main. Le plus précis, mais à entretenir sans fin.

**Stockage de la Semaine**
- A. Dans `carnet.json`. Une seule écriture, mais l'ancienne version effacerait le planning.
- **B. Fichier `semaine.json` séparé (retenu).** Sûr avec l'ancienne version ; une requête de plus par synchronisation.

## 10. Livraison en trois lots

Chaque lot est testé, déployé et utilisable seul.

1. **Catalogue et navigation :** nouvelle barre du bas (Semaine en « Bientôt » tant que le lot 3 n'est pas livré), deux listes, fiche, formulaire, `sourceUrl`.
2. **Frigo :** bouton, page, correspondance, classement, message pour Claude.
3. **Semaine :** écran, ajout depuis la semaine et la fiche, envoi aux courses, `semaine.json`.

Ensuite, hors de ce cahier des charges : remplissage du catalogue de départ.

## 11. Choix faits par Claude (à vérifier)

- Recherche Frigo sur toute la table Ciqual, avec des pastilles rapides tirées de tes recettes ; maximum 5 aliments.
- Aliments du Frigo non enregistrés : ils vivent dans l'adresse seulement.
- Classement Frigo : nombre d'aliments utilisés, puis temps total.
- Semaine du lundi au dimanche, avec flèches ; « Planifier » depuis la fiche limité à cette semaine et la suivante.
- Envoi aux courses : parts additionnées dans la semaine, puis elles remplacent celles déjà dans Courses pour ces recettes.
- Créneaux de plus de 3 semaines effacés (choix validé par l'utilisateur).
- Lien « Remettre dans le catalogue » sur les recettes validées.
- Badge « Catalogue » sur la fiche ; plus de badge pour Mes recettes.

## 12. Laissé au développeur

- Icônes des onglets Catalogue et Semaine, dans le style des icônes actuelles.
- Mise en page exacte des écrans Frigo et Semaine, dans la direction artistique « Pistache ».
- Nom et emplacement des nouveaux fichiers et composants.
- Liste exacte des pastilles rapides du Frigo (par exemple les 8 aliments les plus présents).
