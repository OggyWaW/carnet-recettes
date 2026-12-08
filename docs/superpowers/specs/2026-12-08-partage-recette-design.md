# Partager une recette — conception courte

Date : 2026-12-08. Statut : essayé puis retiré le 2026-12-08, en attente d'un NAS (voir `docs/idees-nas.md`).

## Pourquoi

L'utilisateur veut envoyer une recette à quelqu'un (mail, WhatsApp…) d'un simple bouton. La personne qui ouvre le lien doit voir la même page que dans l'appli, pour cette recette seulement : la photo, les temps, les valeurs, les ingrédients, les étapes, et le mode cuisine, exactement comme dans l'appli. Le lien n'a pas besoin de se mettre à jour : c'est une photo de la recette au moment de l'envoi.

## Objectifs

- Un bouton « Partager » sur la fiche recette.
- Le lien ouvre une page de lecture seule de la recette, avec le mode cuisine.
- Aucune inscription, aucun compte, aucun serveur pour la personne qui reçoit.

## Non-objectifs

- Pas de mise à jour du lien quand la recette change.
- Pas de bouton « Ajouter à mon carnet » pour la personne qui reçoit (peut venir plus tard).
- Pas de lien court.

## Anti-objectifs

- La personne qui reçoit ne voit rien d'autre du carnet : ni les autres recettes, ni la barre du bas, ni la semaine, ni le suivi.
- La recette ne passe par aucun serveur tiers.

## Approches étudiées

- **A. Fichier partagé sur OneDrive.** Écartée : l'essai a montré que Microsoft refuse la lecture d'un lien public sans compte (401 et 403).
- **B. Tout dans le lien.** Choisie par l'utilisateur. La recette et une photo réduite sont rangées dans le lien. Le lien est long (environ 30 000 caractères) : il passe par mail et messageries, un SMS peut le couper.
- **C. Lien sans photo, photo jointe.** Écartée : la page partagée n'aurait pas de photo.

## Ce qui est décidé

- **Le lien.** `https://oggywaw.github.io/carnet-recettes/#/partage/<données>`. Les données sont après le `#` : le navigateur ne les envoie jamais au serveur GitHub.
- **Les données.** Un objet `{ v: 1, recette, photo? }` : la recette sans ses champs internes (identifiant, statut, dates, `photoId`), compressée (`CompressionStream` « deflate-raw ») puis encodée en base64 adaptée aux adresses. Les codes Ciqual et poids par unité restent, pour que les valeurs nutritionnelles s'affichent.
- **La photo.** Réduite à 480 px de large, en WebP qualité 0,5 (environ 30 000 caractères). Sans photo, la page montre la tuile colorée habituelle.
- **Le bouton.** Rond, dans la photo, à côté de « Modifier ». Il ouvre le menu de partage du téléphone (`navigator.share`) avec le texte « Recette : <nom> » et le lien. Sans ce menu (ordinateur), il copie le lien et affiche « Lien copié ».
- **La page partagée.** Même rendu que la fiche : photo, nom, remarque, lien d'origine, temps, valeurs et nombre de parts, ingrédients, étapes, bouton « Mode cuisine ». Sans « Modifier », « Planifier », « Ajouter aux courses » ni barre du bas. Le bouton retour est absent (il n'y a rien derrière).
- **Le mode cuisine partagé.** Le même écran (`CookingView`), qui reçoit la recette du lien. Le quitter ramène à la page partagée.
- **Lien abîmé ou coupé.** La page affiche « Ce lien de recette est incomplet. Demande à la personne de te le renvoyer. » sans planter.

## Laissé au développeur

- Comment le mode cuisine partagé garde la recette (route `/partage/cuisine` ou état de la page).
- Le découpage des composants communs entre la fiche et la page partagée.
