# Mosaïque, ordre aléatoire, connexion — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Afficher une mosaïque irrégulière dans un ordre aléatoire stable par session, et réduire les déconnexions OneDrive.

**Architecture:** Deux fonctions pures dans `src/domain/mosaic.ts`, appliquées par `RecipeList`. Côté synchro : un tri plus fin des erreurs MSAL dans `auth.ts`, un nouvel essai pour l'état `pending` dans `controller.ts` et une reconnexion directe depuis `SyncBanner`.

**Tech Stack:** React 19, TypeScript, CSS Grid, msal-browser 5, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-mosaique-ordre-connexion-design.md`

## Global Constraints

- Les libellés et les rôles accessibles des tests restent inchangés, sauf ceux du bandeau. Le lien du bandeau devient un bouton, avec le même nom.
- Aucun changement de données ni de format de synchro.

## Review Focus

- **Liste de 1 à 3 recettes :** aucune carte haute isolée, aucun trou visible.
- **Filtre actif :** le motif s'applique à la liste filtrée et l'ordre relatif reste le même.
- **Popup bloquée depuis le bandeau :** l'app ouvre les Réglages au lieu d'échouer en silence.
- **Retour de l'arrière-plan avec une erreur iframe :** l'état passe à `pending`, puis un nouvel essai a lieu, sans demande de reconnexion.

---

### Task 1: Ordre et tailles

**Files:** Create `src/domain/mosaic.ts`, `src/domain/mosaic.test.ts`. Modify `src/pages/RecipeList.tsx`, `src/pages/RecipeList.css`, `src/components/RecipeCard.css`.

**Produces:**
- `shuffleStable<T extends { id: string }>(items: T[], seed: string): T[]`
- `tileSize(index: number, count: number): 'big' | 'wide' | 'tall' | 'small'`
- `SESSION_SEED: string`

- [ ] **Tests de `shuffleStable` :**
  - même graine, même ordre ;
  - le résultat est une permutation des éléments ;
  - ajouter un élément ne change pas l'ordre relatif des autres ;
  - deux graines différentes donnent des ordres différents sur 20 éléments.
- [ ] **Tests de `tileSize` :**
  - motif de 12 cartes ;
  - une carte haute avec moins de 2 cartes après elle devient petite ;
  - la carte d'index 12 est « grande ».
- [ ] Implémenter le hachage FNV-1a de `seed + id`, puis trier par ce hachage.
- [ ] **`RecipeList` :**
  - afficher `shuffleStable(visible, SESSION_SEED)` ;
  - ajouter la classe `recipe-list__item--<taille>` sur chaque `<li>`.
- [ ] **CSS :**
  - grille dense avec `grid-auto-rows` ;
  - carte à `height: 100%` ;
  - suppression de la règle `:first-child`.
- [ ] Lancer `npm test` : il doit passer.

### Task 2: Connexion

**Files:** Modify `src/sync/auth.ts`, `src/sync/controller.ts`, `src/components/SyncBanner.tsx`, `src/components/SyncBanner.test.tsx`, `src/pages/Settings.tsx`.

- [ ] **`getToken` :**
  - `InteractionRequiredAuthError` lève `AuthRequiredError` ;
  - hors ligne, lève `OfflineError` ;
  - toute autre erreur lève `OfflineError`, ce qui donne `pending`.
- [ ] **`signIn()` :** si un compte est connu, appeler `loginPopup` avec `{ loginHint: account.username }`. Sinon, garder `prompt: 'select_account'`.
- [ ] **`controller.run` :** sur `offline`, programmer `requestSync(RETRY_MS)`.
- [ ] **Test du bandeau :** en `auth-required`, il affiche un bouton « Reconnecter OneDrive ». Un clic appelle `onReconnect`.
- [ ] **`SyncBanner` :**
  - le bouton appelle `connect()` ;
  - en cas d'échec, l'app va sur `/reglages`.
- [ ] **Texte `pending` des Réglages :** « Synchronisation en attente. Elle reprendra toute seule. »
- [ ] Lancer `npm test`, `npm run lint` et `python e2e/smoke.py`. Tout doit passer.
- [ ] Faire le commit et le push.
