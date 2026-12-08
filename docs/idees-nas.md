# Idées en attente d'un NAS

Date : 2026-12-08.

Aujourd'hui, le Carnet n'a pas de serveur. L'appli est hébergée sur GitHub Pages et les données sont sur le OneDrive de l'utilisateur. Certaines idées ont été mises de côté parce qu'elles ont besoin d'une machine allumée en permanence. L'utilisateur prévoit d'avoir un NAS : cette liste sert à reprendre ces idées le moment venu. Chaque idée repassera par une conception avant d'être construite.

## Les idées

1. **Des données chez soi.** Le carnet, la semaine, le suivi et les photos seraient stockés sur le NAS au lieu de OneDrive. L'utilisateur reste propriétaire de toutes ses informations et y a accès directement. Il faudra un moyen de récupérer les données qui sont aujourd'hui sur OneDrive.
2. **Une connexion qui ne se coupe plus.** Microsoft limite la connexion OneDrive à 24 h dans une appli web sans serveur, d'où les demandes de reconnexion. Avec les données sur le NAS, cette limite n'existe plus.
3. **Partager une recette par un lien court.** On envoie un lien court (mail, WhatsApp, SMS). Il ouvre la recette avec sa photo et le mode cuisine, comme dans l'appli. Le lien peut expirer seul, par exemple au bout de 30 jours.
   - Essayé le 2026-12-08, puis retiré. OneDrive refuse les liens ouverts à quelqu'un sans compte. La recette rangée dans le lien lui-même donnait un lien de 12 000 à 27 000 caractères, que les messageries coupent.
   - La conception et le plan de cet essai sont gardés pour la page de recette et le mode cuisine partagés : `docs/superpowers/specs/2026-12-08-partage-recette-design.md` et `docs/superpowers/plans/2026-12-08-partage-recette.md`. Le code est dans l'historique git, commits `20044b4` à `8b16c7b`.
4. **Ajouter une recette depuis une adresse web.** On colle le lien d'une recette trouvée sur internet et le Carnet remplit la fiche. Un navigateur ne peut pas lire les autres sites lui-même : il faut un serveur pour aller chercher la page.
5. **Chercher des recettes sur internet depuis l'appli.** Même raison que l'idée 4.
6. **Un assistant pour les calories d'un produit.** Dans la saisie à la main du suivi, un bouton « Demander » remplirait les kcal et les macros. La place de ce bouton est déjà prévue. Il faut un service d'IA, et le NAS garderait la clé d'accès hors de l'appli.
7. **Un rappel de pesée.** Une notification sur l'écran verrouillé du téléphone, par exemple chaque matin. Les notifications envoyées à heure fixe ont besoin d'un serveur.

## À décider en préparant le NAS

- **L'accès depuis l'extérieur de la maison.** Un VPN (comme Tailscale) ne laisse entrer que les appareils de l'utilisateur. C'est le plus sûr, et ça suffit pour les idées 1, 2 et 4 à 7.
  - Le partage (idée 3) est différent : la personne qui reçoit le lien n'a pas le VPN. Il faudra donc ouvrir une seule petite porte, limitée aux recettes partagées.
- **Un nom d'adresse et un certificat HTTPS.** Les applis web installées sur téléphone l'exigent.
- **Les sauvegardes du NAS.** Les données ne seront plus chez Microsoft : un disque qui lâche ne doit pas tout emporter.
- **Où vit l'appli elle-même.** Elle peut rester sur GitHub Pages, avec seulement les données sur le NAS, ou être hébergée elle aussi sur le NAS.
