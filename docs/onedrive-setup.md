# Configurer la synchronisation OneDrive

L'app enregistre tes recettes sur l'appareil et les synchronise avec ton OneDrive personnel. Elle n'accède qu'à son propre dossier, `Applications/<nom de l'inscription>` dans OneDrive (permission `Files.ReadWrite.AppFolder`), jamais au reste de tes fichiers.

Pour ça, Microsoft demande une « inscription d'application » : un identifiant public qui dit à Microsoft quelle app demande l'accès. C'est gratuit et ça se fait une seule fois.

## 1. Créer l'inscription

1. Ouvre https://entra.microsoft.com et connecte-toi avec ton compte Microsoft (celui de ton OneDrive).
   - Si le portail indique que ton compte n'a pas d'annuaire (tenant), crée d'abord un compte Azure gratuit sur https://azure.microsoft.com/free : il crée l'annuaire par défaut. Aucun service payant n'est utilisé ensuite.
2. Menu **Identité** › **Applications** › **Inscriptions d'applications** › **Nouvelle inscription**.
3. Remplis :
   - **Nom :** `Carnet de recettes` (c'est le nom du dossier créé dans OneDrive).
   - **Types de comptes pris en charge :** « Comptes Microsoft personnels uniquement ».
   - **URI de redirection :** plateforme **Application monopage (SPA)**, valeur `https://<ton-pseudo-github>.github.io/carnet-recettes/redirect.html`.
4. Clique **S'inscrire**.
5. Dans **Authentification**, ajoute une deuxième URI SPA pour le développement : `http://localhost:5173/carnet-recettes/redirect.html`.
6. Dans **Autorisations d'API** › **Ajouter une autorisation** › **Microsoft Graph** › **Autorisations déléguées**, coche `Files.ReadWrite.AppFolder` puis **Ajouter**. Tu peux retirer `User.Read`.
7. Dans **Vue d'ensemble**, copie l'**ID d'application (client)**. Ce n'est pas un secret : il finit dans le code publié.

## 2. Donner l'identifiant à l'app

- **En local :** crée `carnet-recettes/.env.local` (ignoré par git) contenant :
  ```
  VITE_MSAL_CLIENT_ID=<ID d'application>
  ```
  Puis relance `npm run dev`.
- **Sur GitHub Pages :** dans le dépôt GitHub › **Settings** › **Secrets and variables** › **Actions** › onglet **Variables** › **New repository variable** : nom `VITE_MSAL_CLIENT_ID`, valeur l'ID. Le workflow de déploiement l'injecte au build.

## 3. Se connecter

Dans l'app : **Réglages** (roue dentée sur la liste) › **Connecter OneDrive**. Une fenêtre Microsoft s'ouvre ; accepte l'accès au dossier de l'app. La première synchronisation part tout de suite.

## Fonctionnement

- Fichiers dans OneDrive : `carnet.json` (recettes et liste de courses) et `photos/<id>.jpg`.
- Synchronisation au lancement, au retour du réseau, 2 secondes après chaque modification, et toutes les 5 minutes quand l'app est ouverte.
- Hors ligne ou connexion expirée : l'app reste utilisable ; un bandeau « Synchronisation en attente » s'affiche et la synchro reprend toute seule (ou après reconnexion dans Réglages).
- Fusion : pour chaque recette, chaque ligne de la liste de courses et chaque case cochée, la version modifiée le plus récemment gagne. Une suppression compte comme une modification : elle n'est pas annulée par un appareil resté hors ligne avec une version plus ancienne.
- Une photo qui n'est plus utilisée par aucune recette est supprimée de OneDrive après 24 h (délai qui laisse un autre appareil finir d'enregistrer la recette qui l'utilise).

## Limite connue

« Le plus récent gagne » se fie à l'horloge de chaque appareil. Si l'horloge d'un appareil est très décalée et que la même recette est modifiée sur deux appareils entre deux synchros, la modification réellement la plus récente peut être perdue. Pour un usage personnel avec des horloges réglées automatiquement, ce cas est négligeable.

**Déconnecter** dans Réglages oublie le compte sur cet appareil seulement : les recettes restent sur l'appareil et dans OneDrive.
