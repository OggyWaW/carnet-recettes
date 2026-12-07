# Mosaïque irrégulière, ordre aléatoire, connexion OneDrive — design court

Validé le 2026-12-07.

## Intention

L'utilisateur veut trois choses :

- une liste plus vivante, avec des cartes de tailles variées (2×2, 2×1, 1×1, 1×2) ;
- un ordre aléatoire pour redécouvrir ses recettes ;
- moins de déconnexions de OneDrive.

## Décisions

### Mosaïque

- La taille dépend de la position dans la liste affichée, selon un motif de 12 cartes qui se répète :
  `grande, petite, petite, haute, petite, petite, large, petite, haute, petite, petite, petite`.
- Sur 2 colonnes, ce motif remplit la grille sans trou.
- Une carte « haute » devient « petite » s'il ne reste pas au moins deux cartes après elle, pour éviter un trou en fin de liste.
- La grille utilise `grid-auto-flow: dense` et des rangées de hauteur fixe. Sur PC, il y a 4 colonnes et des rangées plus hautes.

### Ordre aléatoire

- Une graine est tirée à chaque ouverture de l'app (chargement du module). Les recettes sont triées selon un hachage de « graine + identifiant ».
- L'ordre reste stable pendant la session.
- Une nouvelle recette prend une place au hasard, sans remélanger les autres.
- Les filtres conservent cet ordre.

### Connexion OneDrive

Microsoft limite à 24 h le jeton de rafraîchissement d'une appli web monopage (SPA). Ce n'est pas réglable sans serveur, ce qui est hors périmètre.

MSAL (`acquireTokenSilent`) tente déjà un renouvellement invisible via une iframe. Cette tentative échoue souvent de façon passagère, par exemple quand l'app revient de l'arrière-plan ou quand le délai de l'iframe expire. Aujourd'hui, toute erreur est traitée comme « reconnexion requise ».

Les changements :

- **Erreurs passagères :** seule `InteractionRequiredAuthError` mène à `auth-required`. Les autres erreurs donnent `pending`, avec un nouvel essai automatique après 30 s.
- **Reconnexion en un geste :** le bandeau affiche un bouton « Reconnecter OneDrive » qui ouvre directement la popup.
- **Compte connu, popup rapide :** la popup reçoit `loginHint` et ne demande pas de choisir le compte. Si la session Microsoft est encore ouverte, elle se ferme seule.
- **Échec de la popup** (bloquée ou annulée) : l'app ouvre les Réglages.

## Approches écartées

- **Serveur intermédiaire** (jetons de 90 jours) : payant, hors de GitHub Pages, et il détiendrait les jetons.
- **Taille déduite de l'identifiant** : avec un ordre aléatoire, la grille aurait des trous.
- **Remélange à chaque affichage de la liste** : on perdrait sa place en revenant d'une recette.

## Laissé au constructeur

La hauteur des rangées et le libellé de l'état « en attente » dans les Réglages.
