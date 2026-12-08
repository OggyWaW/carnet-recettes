# Profil, journée et suivi — conception

Date : 2026-12-08. Statut : à valider.

## Pourquoi

L'utilisateur veut savoir ce qu'il mange sur la semaine (calories et macros) et suivre son poids. Il n'a pas d'objectif fixé, mais en ce moment il aimerait perdre un peu de poids. Le Carnet sait déjà calculer les calories et les macros d'une part de recette (table Ciqual, `computeNutrition`) et connaît les repas prévus (onglet Semaine). Il manque :

- ce qui est mangé hors des recettes : petit-déjeuner, en-cas, extras (un dessert acheté, un repas au restaurant) ;
- la part réellement mangée par l'utilisateur, quand une recette est prévue pour plusieurs personnes ;
- un historique sans limite (aujourd'hui, les repas de plus de 21 jours sont effacés) ;
- le poids, son profil (taille, âge, sexe, activité) et une page pour voir tout ça.

L'appli sert sur Android et iPhone, depuis l'écran d'accueil, et aussi dans un navigateur. Toutes les données se synchronisent par OneDrive, comme le reste.

## Objectifs

- **Le planning fait foi.** Un repas prévu dans la Semaine compte comme mangé, sans rien saisir. On peut corriger après coup, même le lendemain ou plus tard.
- **Une part par personne par défaut.** Si l'utilisateur mange une recette prévue pour 4, il compte 1 part. Il peut changer ce nombre pour chaque repas (½, 2…).
- **Tout est modifiable** : les parts, les repas d'un jour passé, les saisies à la main, le profil, la cible.
- **Saisir à la main** un aliment hors recette : un nom, des calories et, si on veut, protéines, glucides et lipides.
- **Le poids** : noter une pesée, voir la courbe et la tendance.
- **Un historique sans limite**, pour les repas comme pour le poids.
- **Une mise en forme sobre**, à ajuster plus tard.

## Hors sujet

- Un assistant IA qui donne les calories d'un produit. Il faudrait une clé d'API payante ou un serveur (NAS). On garde juste la place pour l'ajouter plus tard (voir « Pour plus tard »).
- Une base de produits du commerce ou de fast-food. La table Ciqual n'en a pas ; l'utilisateur saisit ces calories à la main.
- Des cibles de macros imposées. Seule la cible de calories est proposée, et on peut la désactiver.
- Une alarme ou un rappel de pesée sur l'écran verrouillé (il faudrait un serveur).
- Des graphiques avancés, des exports, des badges.

## À éviter

- **Charger l'onglet Semaine.** On n'y ajoute pas de petit-déj, d'en-cas ni de parts. Le seul changement est que les pastilles de jour mènent à la Journée et que les flèches descendent d'une ligne (voir plus bas).
- **Saisir chaque jour ce qui est déjà prévu.** Un jour où l'on a mangé le planning ne demande aucun geste.
- **Perdre l'historique.** Une ancienne version de l'appli, restée sur un téléphone, ne doit jamais pouvoir l'effacer.
- **Un ton culpabilisant.** Pas de rouge ni de « dépassé ». Les chiffres sont neutres.

## Approches envisagées (où ranger les données)

Aujourd'hui, `semaine.json` sur OneDrive contient les créneaux du planning. Chaque appareil le réécrit à la synchro et efface les créneaux de plus de 21 jours (`pruneSlots`, appelé par `mergeWeek`).

1. **Un nouveau fichier `suivi.json`. Retenue.** Il contient le profil, les pesées et le journal des repas. Une fois un jour passé, ses repas prévus sont recopiés dans le journal, avec leurs calories et macros de ce moment-là. `semaine.json` ne change pas, et une ancienne version de l'appli ignore ce fichier, donc ne peut pas l'effacer. Il y a un peu plus de code, avec un deuxième fichier à fusionner.
2. **Tout dans `semaine.json`, sans limite de 21 jours.** C'est plus simple, mais un appareil pas encore mis à jour effacerait l'historique à sa première synchro. Le fichier grossirait sans fin alors qu'il est réécrit à chaque synchro. Écartée.
3. **Un fichier par mois.** La taille du fichier ne pose pas de problème avant des années (environ 150 Ko par an). Écartée : c'est de la complexité sans besoin.

## Ce qui est décidé

### Les écrans

**L'icône Profil.** Un rond avec une silhouette, en haut à droite, au même endroit sur les quatre onglets : Mes recettes, Catalogue, Semaine et Courses. Elle ouvre la page Suivi. Elle n'apparaît pas sur les écrans plein page : fiche recette, édition, mode cuisine, frigo.

- Sur Mes recettes et Catalogue (la même page dans le code), elle remplace l'icône Réglages. Les Réglages s'ouvrent depuis la page Suivi (une ligne « Réglages » en haut ou en bas, au choix du constructeur).
- Sur Semaine, les flèches « Jours précédents » et « Jours suivants » quittent le coin haut droit. Elles se placent à droite de la ligne des dates (« 8 → 17 déc. »). La hauteur du calendrier ne change pas. Le bouton « Aujourd’hui » les suit.
- Suivi et Journée gardent la barre du bas, sans onglet en surbrillance. La Journée a un bouton retour (`useBack('/semaine')`).

**La page Suivi** (`/suivi`) :

```
  Suivi                                   ⚙ Réglages
  ─────────────────────────────────────────────────
  Poids    78,4 kg aujourd'hui   [ Noter mon poids ]
  ╭────────────────────────────╮  tendance 7 j : −0,3 kg
  │  courbe (points + moyenne) │  [ 1 mois | 3 mois | tout ]
  ╰────────────────────────────╯
  ─────────────────────────────────────────────────
  Cette semaine          moy. 1 980 / 2 100 kcal
  lun ▇▇▇▇▇▇▇ 2 050      ← une barre par jour, toucher = Journée
  mar ▇▇▇▇▇   1 850
  …                       ‹ semaine précédente | suivante ›
  Protéines 85 g/j · Glucides 220 g/j · Lipides 70 g/j
  ─────────────────────────────────────────────────
  Mon profil   taille, âge, sexe, activité, cible ›
```

- **Poids.** « Noter mon poids » ouvre un petit panneau : le poids en kg (une décimale) et la date, aujourd'hui par défaut. Une seule pesée par jour : en noter une deuxième le même jour remplace la première. La courbe montre les pesées en points et la moyenne glissante en ligne : moyenne des pesées des 7 derniers jours du calendrier. La même moyenne sert à la cible de calories. La « tendance 7 j » est l'écart entre la moyenne au jour de la dernière pesée et celle 7 jours plus tôt. Toucher un point permet de modifier ou de supprimer la pesée.
- **Semaine.** Une barre par jour, du lundi au dimanche, avec les calories du jour. On peut voir les semaines précédentes. La moyenne et les macros ne comptent que les jours passés qui ont au moins un repas mangé. Aujourd'hui et les jours à venir ont leur barre mais n'entrent pas dans la moyenne. Un jour vide (ou où tout est à « 0 part ») est affiché vide, sans zéro. Si un repas n'a pas pu être calculé en entier (ingrédients sans valeur Ciqual, ou macros laissées vides dans une saisie à la main), le chiffre porte un petit signe « ≈ ».
- **Mon profil** ouvre un formulaire (voir « Le profil et la cible »).
- Sans profil ni pesée, la page invite à commencer : « Note ton poids » et « Remplis ton profil pour avoir une cible ». La partie Semaine marche sans profil.

**La page Journée** (`/journee/AAAA-MM-JJ`). Elle s'ouvre en touchant une pastille de jour dans la Semaine (« Auj. 8 », « mar 9 »…) ou une barre de la page Suivi.

```
  ‹  Mardi 8 décembre  ›                 1 950 kcal
     P 82 g · G 210 g · L 68 g
  ─────────────────────────────────────────────────
  Petit-déj                                      +
    Café au lait, 2 tartines           320 kcal
  Midi                                           +
    Gratin dauphinois     1 part ▾     540 kcal
  Soir                                           +
    Soupe de poireaux     1 part ▾     210 kcal
  En-cas                                         +
    (rien)
```

- Quatre moments : Petit-déj, Midi, Soir, En-cas. Midi et Soir reprennent le planning de ce jour.
- **Ma part.** Chaque recette montre « 1 part » par défaut. On peut choisir 0 (« pas mangé »), ½, 1, 1½, 2, 3, 4, 5, 6. Avec 0, la recette reste visible, barrée, et ne compte pas. « Ma part » est distincte des parts du créneau (celles de la famille, de 1 à 12). Les calories d'une part viennent de `computeNutrition(...).perServing`.
- **Le « + »** d'un moment propose : une recette (le panneau de choix de la Semaine, `RecipePicker`) ou une saisie à la main. `RecipePicker` écrit aujourd'hui dans le planning et ne connaît que Midi et Soir. Il reçoit un rappel (« recette choisie ») ; son comportement actuel reste celui par défaut. Dans la Journée, chaque recette touchée ajoute une ligne à 1 part, sans toucher au planning.
- **La saisie à la main** : un nom, des kcal (obligatoire), et en option protéines, glucides et lipides en grammes. Sous le formulaire, une liste « Récents » reprend les dernières saisies à la main : un geste suffit pour remettre le petit-déj habituel.
- Toucher une ligne permet de la modifier ou de la supprimer.
- Les saisies à la main sont toujours à 1 part. « Récents » : les 8 dernières saisies à la main, sans doublon de nom (sans tenir compte des majuscules). En toucher une recopie nom, kcal et macros dans le formulaire.
- Les flèches ‹ › changent de jour, sans limite dans un sens ou dans l'autre, comme la Semaine. Le total d'un jour futur est marqué « prévu ».

### Le planning fait foi

- Pour un jour donné, la Journée montre les repas du planning de ce jour, plus ce qui est noté dans le journal.
- Les changements faits dans la Journée (ma part, un repas retiré) sont rangés dans le journal, liés au créneau du planning par son identifiant. Le planning lui-même n'est jamais modifié depuis la Journée.
- **Recopie.** Quand un jour est passé, chaque repas prévu ce jour-là qui n'a pas encore de ligne dans le journal y est recopié. La ligne garde le nom de la recette, la part, et les calories et macros d'une part calculées à ce moment-là. La recopie porte sur tous les jours passés encore présents dans le planning (21 jours).
- **Figer.** Au même moment, toute ligne d'un jour passé qui suit encore la recette en direct (`perPortion` absent : part modifiée, recette ajoutée depuis la Journée) reçoit ses valeurs. Une ligne dont la recette a disparu garde son nom ; si ses valeurs n'ont jamais été enregistrées, elle compte comme incomplète, sans kcal.
- Après la recopie, le journal fait seul foi pour ce jour. Modifier ou supprimer la recette plus tard ne change pas l'historique. Retirer le repas du planning après coup non plus : on corrige dans la Journée. Changer le nombre de parts d'un repas passé dans la Semaine ne change pas « ma part ».
- **Quand.** Avec un compte OneDrive, seulement dans la fusion de `suivi.json` pendant la synchro, après avoir reçu le planning et les recettes des autres appareils (recopier un planning pas à jour ferait revenir un repas retiré ailleurs). Sans compte, au lancement et au changement de jour (comme `useToday`).
- **Égalité à la fusion.** Deux versions d'une ligne au même horodatage : chaque appareil garde la même, la plus grande en JSON.
- **Repas retiré du planning** alors que sa ligne suit encore la recette (part changée, pas encore figée) : la ligne disparaît de la Journée, et elle est retirée du journal à la recopie.
- **Sans doublon entre appareils** (choix de Claude, après relecture) :
  - Une ligne liée à un créneau a pour identifiant `slot:<slotId>`. Les `slotId` sont déjà partagés par `semaine.json`. Deux appareils qui recopient le même repas écrivent la même ligne. Les autres lignes ont un identifiant aléatoire.
  - Une ligne recopiée reçoit un `updatedAt` très ancien (`1970-01-01T00:00:00.000Z`). Toute vraie modification, sur n'importe quel appareil, la bat donc à la fusion.
  - Figer une ligne existante met son `updatedAt` à 1 ms après l'ancien, pas à l'heure actuelle : deux appareils qui figent la même ligne produisent la même chose, et une vraie modification plus récente gagne toujours.
- **Retirer un repas prévu** : on choisit « 0 part » (pas mangé, la ligne reste barrée). Supprimer n'existe que pour les saisies à la main et les recettes ajoutées dans la Journée. Une ligne `slot:` supprimée par erreur compte quand même comme « a déjà une ligne » : la recopie ne la fait jamais revenir.
- Pour aujourd'hui et les jours à venir, les valeurs sont recalculées en direct à partir de la recette.
- Si l'appli n'est pas ouverte pendant plus de 21 jours, les repas prévus les plus anciens ne sont pas recopiés. C'est accepté.

### Le profil et la cible

- **Profil** : taille (cm), année de naissance, sexe (homme / femme), niveau d'activité, but (« garder mon poids » ou « perdre un peu »).
- **Activité**, cinq niveaux avec leur facteur : sédentaire 1,2 ; légère 1,375 ; modérée 1,55 ; active 1,725 ; très active 1,9.
- **Cible de calories**, calculée : dépense de repos (formule de Mifflin-St Jeor, avec la moyenne des 7 dernières pesées, sinon la dernière) × facteur d'activité, moins 400 kcal si le but est « perdre un peu ». Le résultat est arrondi à 50 kcal.
- La cible est affichée avec « calculée » et peut être remplacée par un chiffre à soi, ou désactivée. Sans poids ou sans profil complet, il n'y a pas de cible.
- **Macros** : pas de cible par défaut. On peut en fixer une, en grammes par jour, pour chaque macro. Elle s'affiche alors à côté de la moyenne.

### Les données

Un nouveau fichier `suivi.json` dans le dossier d'application OneDrive, à côté de `carnet.json` et `semaine.json`. Localement, une nouvelle entrée `suivi` dans la table `meta` (pas de nouvelle table ni de changement de version Dexie).

```ts
interface TrackingState {
  profile?: Profile            // un seul enregistrement, avec updatedAt
  weights: WeightEntry[]       // { id, date, kg, updatedAt, deletedAt? } ; id = la date (une pesée par jour)
  entries: JournalEntry[]
}

interface JournalEntry {
  id: string
  date: string                 // AAAA-MM-JJ, jour local
  moment: 'petit-dej' | 'midi' | 'soir' | 'en-cas'
  slotId?: string              // lien avec un créneau du planning
  recipeId?: string
  name: string
  portions: number             // ma part ; 0 = pas mangé
  perPortion?: { kcal: number; protein?: number; carbs?: number; fat?: number }
                               // absent tant que la ligne suit la recette en direct
  incomplete?: boolean         // calcul Ciqual partiel
  updatedAt: string
  deletedAt?: string
}
```

- Pour une saisie à la main, `portions` vaut 1 et `perPortion` contient les valeurs saisies.
```ts
interface Profile {
  heightCm?: number
  birthYear?: number
  sex?: 'homme' | 'femme'
  activity?: 'sedentaire' | 'legere' | 'moderee' | 'active' | 'tres-active'
  goal: 'garder' | 'perdre-un-peu'
  kcalTarget: { mode: 'calc' | 'perso' | 'off'; value?: number }
  macroTargets?: { protein?: number; carbs?: number; fat?: number }
  updatedAt: string
}
```

- Âge = année en cours − année de naissance. Mifflin-St Jeor : 10 × kg + 6,25 × cm − 5 × âge, +5 pour un homme, −161 pour une femme. Les −400 kcal s'appliquent avant l'arrondi à 50.
- Pesées : de 30 à 300 kg, pas de date future. Changer la date d'une pesée supprime l'ancienne (marque `deletedAt`) et écrit la nouvelle. Noter une pesée sur un jour supprimé réutilise l'identifiant et efface `deletedAt`.
- **Fusion** : comme les autres fichiers, « le plus récent gagne » ligne par ligne (`mergeBy` sur `id` et `updatedAt`), et le profil entier par son `updatedAt`. Les suppressions restent comme marques `deletedAt`, sans purge.
- **Synchro** : un troisième aller-retour dans `syncNow`, sur le modèle de `syncWeekFile` (même `roundTrip`, mêmes eTag), fait en dernier, après les photos : un problème ici ne bloque pas le reste.
- **`suivi.json` illisible** : JSON invalide, `entries` ou `weights` qui ne sont pas des listes, ou `version` plus récente que celle que l'appli connaît. Dans ces cas, on n'écrase jamais le fichier (différent de `semaine.json`, parce qu'ici l'historique ne se reconstruit pas). La synchro de ce fichier s'arrête, et l'état de synchro (Réglages et bandeau) le signale avec un nouveau résultat de synchro. Dans Réglages, un bouton « Remplacer par les données de cet appareil », avec confirmation, débloque la situation (choix de Claude).
- Le fichier porte toujours `version: 1`. Un champ inconnu ajouté par une future version peut se perdre si l'ancienne version gagne une fusion ; c'est accepté, la vérification de `version` protège du pire.
- `semaine.json` et sa règle des 21 jours ne changent pas.

## Ce qui reste au constructeur

- Le dessin exact de la courbe et des barres (SVG à la main, sans nouvelle librairie), dans le style sobre des pages existantes.
- La place précise de la ligne « Réglages » dans Suivi.
- Le nombre de « Récents » montrés (autour de 8, sans doublons de nom).
- Les textes des états vides.
- Le découpage des fichiers, en suivant ceux de la Semaine (`domain/`, `data/`, `pages/`, `sync/`).

## Pour plus tard

- **Assistant IA pour les calories.** Le formulaire de saisie à la main a une seule source pour remplir les kcal et les macros. Un bouton « Demander » pourra s'y brancher plus tard (clé d'API ou NAS), sans changer les données.
- **Rappel de pesée** sur l'écran verrouillé, si un serveur arrive.
