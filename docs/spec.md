# Carnet de recettes — spécification V1

Validée le 2026-12-07. Maquette : https://claude.ai/artifact/4xFRerBK3rZ4G9hzyr6WXy

## But
Application personnelle pour référencer les recettes testées et approuvées. Un seul utilisateur, interface en français.

## Plateforme
- Web PWA installable (PC + téléphone), fonctionne hors ligne.
- Hébergée sur GitHub Pages (HTTPS).

## Données
- Stockage local (IndexedDB) + synchronisation automatique avec le OneDrive personnel de l'utilisateur, dossier d'application (`approot`) via Microsoft Graph.
- Photos stockées aussi dans OneDrive.
- Connexion Microsoft (compte personnel) via MSAL ; enregistrement d'app Microsoft Entra fait par l'utilisateur, guidé.

## Recette
- Nom, photo, statut `à tester` / `approuvée`, remarques libres.
- Nombre de parts, temps de préparation, cuisson, repos (minutes), total calculé.
- Ingrédients : libellé, quantité, unité (g, ml, pièce, c. à soupe, c. à café), aliment Ciqual associé.
- Matériel : liste libre.
- Étapes ordonnées, minuteur optionnel par étape.
- Tags libres (filtrables).
- Créer, modifier, supprimer sans limite.

## Nutrition
- Table Ciqual (ANSES) embarquée hors ligne.
- kcal, protéines, glucides, lipides : total recette et par part.
- Conversion en grammes : poids par défaut par unité (c. à soupe 15 g, c. à café 5 g, pièce selon aliment), modifiable par ingrédient.
- Un ingrédient sans aliment Ciqual ou sans poids connu est signalé ; les totaux indiquent qu'ils sont partiels.

## Fonctions V1
- Liste : recherche (nom ou ingrédient, insensible aux accents), filtres par tag et statut.
- Portions ajustables : quantités et totaux recalculés.
- Mode cuisine : écran maintenu allumé, étapes en grand, minuteurs.
- Liste de courses : ajout de recettes avec nombre de parts, agrégation des ingrédients, groupés par rayon, cases à cocher.

## Hors V1
Note sur 5, historique des tests, import depuis URL, export PDF, suivi hebdomadaire des macros.
