# Catalogue et navigation — plan d'implémentation (lot 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Séparer « Mes recettes » (statut `approuvee`) et « Catalogue » (statut `a-tester`) en deux onglets, avec passage d'une recette de l'un à l'autre, et poser la nouvelle barre du bas à 4 onglets + « + ».

**Architecture:** Aucun changement de format de données : le champ `status` existant range la recette. Un seul composant de liste paramétré par statut sert les deux onglets. Un hook `useBack` remplace les liens de retour fixes pour revenir à l'écran d'origine sans boucle dans l'historique.

**Tech Stack:** Vite 8, React 19, TypeScript, react-router (HashRouter), Dexie, Vitest + Testing Library, oxlint, Playwright Python (`e2e/smoke.py`).

**Spec:** `docs/superpowers/specs/2026-12-07-catalogue-frigo-semaine-design.md` (sections 4, 5, 8 et 10, lot 1). Frigo (lot 2) et Semaine (lot 3) auront leurs propres plans.

## Global Constraints

- Interface en français ; apostrophe typographique `’` dans les textes affichés, comme dans le reste de l'app.
- Valeurs de `status` inchangées : `'approuvee'` = Mes recettes, `'a-tester'` = Catalogue. Aucune migration Dexie, aucun changement de `carnet.json` hormis le champ facultatif `sourceUrl`.
- Tout reste utilisable hors ligne.
- Direction artistique « Pistache » : réutiliser les classes existantes (`button-primary`, `button-secondary`, `button-danger`, `button-link`, `segmented`, `recipe-edit__confirm`…).
- Chaque tâche se termine par `npx vitest run`, `npx tsc -b` et `npm run lint` au vert.
- Commits : Conventional Commits, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Boucle du bouton retour** : liste → fiche → Modifier → Enregistrer, puis retour, doit ramener à la liste, pas à la fiche. Même chose après Mode cuisine → Terminer. (Tâche 2.)
2. **Suppression depuis le Catalogue** : « Retirer du catalogue » ou « Supprimer la recette » sur une recette du Catalogue ramène au Catalogue, pas à Mes recettes. (Tâches 4 et 5.)
3. **Appareil resté sur l'ancienne version** : une recette avec `sourceUrl` enregistrée ou fusionnée par le code actuel garde ce champ. (Tâche 1.)
4. **Barre du bas sur écran étroit (360 px)** : les 4 libellés tiennent sur une ligne, sans débordement. (Tâche 3, vérification visuelle.)
5. **Changement d'espace sur la fiche ouverte** : après « Je l'ai testée », le badge et les boutons se mettent à jour sans recharger. (Tâche 4.)

---

### Task 1: Données — libellés, `sourceUrl`, changement d'espace

**Files:**
- Modify: `src/domain/types.ts`, `src/domain/labels.ts`, `src/data/recipes.ts`
- Test: `src/data/recipes.test.ts`, `src/sync/merge.test.ts`

**Interfaces:**
- Produces:
  - `Recipe.sourceUrl?: string`
  - `STATUS_LABELS = { approuvee: 'Mes recettes', 'a-tester': 'Catalogue' }`
  - `SPACE_PATH: Record<Status, string> = { approuvee: '/', 'a-tester': '/catalogue' }` dans `src/domain/labels.ts`
  - `setRecipeStatus(id: string, status: Status): Promise<void>` dans `src/data/recipes.ts`
  - `createEmptyRecipe(status: Status = 'a-tester'): RecipeDraft`

- [ ] **Step 1: Tests**
  - `recipes.test.ts` › `'moves a recipe between spaces with a newer timestamp'` : enregistrer `draft('a','Curry')` avec `status: 'a-tester'`, avancer l'horloge d'une minute, `setRecipeStatus('a','approuvee')` ; attendre `status === 'approuvee'` et `updatedAt === '2026-12-07T10:01:00.000Z'`.
  - `recipes.test.ts` › `'keeps sourceUrl when saving'` : `saveRecipe({ ...draft('a','Curry'), sourceUrl: 'https://exemple.fr/curry' })` puis `getRecipe('a')` a `sourceUrl` identique.
  - `recipes.test.ts` › `'creates an empty recipe in the given space'` : `createEmptyRecipe('approuvee').status === 'approuvee'` ; `createEmptyRecipe().status === 'a-tester'`.
  - `merge.test.ts` › `'keeps fields unknown to older versions'` : `mergeRecipes([], [{ ...CURRY, sourceUrl: 'https://x' }])[0].sourceUrl === 'https://x'`.
- [ ] **Step 2:** `npx vitest run src/data/recipes.test.ts src/sync/merge.test.ts` → échecs sur `setRecipeStatus` et `createEmptyRecipe('approuvee')` (le test de fusion passe déjà : il fige le comportement).
- [ ] **Step 3:** Implémenter. `setRecipeStatus` suit le modèle de `deleteRecipe` : transaction, `nextTimestamp(existing.updatedAt)`, puis `notifyLocalChange()` ; ne fait rien si la recette n'existe pas.
- [ ] **Step 4:** Relancer les tests → verts.
- [ ] **Step 5:** Commit `feat(data): add catalogue labels, sourceUrl and space switch`.

### Task 2: Retour à l'écran d'origine (`useBack`)

**Files:**
- Create: `src/hooks/useBack.ts`, `src/hooks/useBack.test.tsx`
- Modify: `src/pages/RecipeDetail.tsx`, `src/pages/RecipeEdit.tsx`, `src/pages/CookingMode.tsx`
- Test: `src/pages/RecipeDetail.test.tsx`, `src/pages/RecipeEdit.test.tsx`, `src/pages/CookingMode.test.tsx`

**Interfaces:**
- Produces: `useBack(fallback: string): () => void` — revient d'un cran dans l'historique si l'app a une entrée précédente (`location.key !== 'default'`), sinon `navigate(fallback, { replace: true })`.

- [ ] **Step 1: Tests**
  - `useBack.test.tsx` › `'goes back when there is history'` : routeur mémoire `['/liste', '/fiche']`, appel → affiche « Liste ».
  - `useBack.test.tsx` › `'falls back when opened directly'` : routeur mémoire `['/fiche']`, `useBack('/catalogue')` → affiche « Catalogue ».
  - `RecipeEdit.test.tsx` › `'returns to the list after editing, without a loop'` : `createMemoryRouter` à `['/', '/recette/curry', '/recette/curry/modifier']`, Enregistrer → « Fiche curry », puis `router.navigate(-1)` → « Liste ».
  - `CookingMode.test.tsx` › `'Terminer goes back to the recipe without stacking history'` : historique `['/', '/recette/curry', '/recette/curry/cuisine']`, clic « Terminer » → « Fiche », puis `router.navigate(-1)` → page `/`.
  - Adapter `RecipeEdit.test.tsx` › `'cancels without saving'` : « Annuler » devient un bouton (`getByRole('button', { name: 'Annuler' })`).
- [ ] **Step 2:** Lancer ces fichiers → échecs.
- [ ] **Step 3:** Implémenter et brancher :
  - Fiche, bouton rond retour : `useBack(SPACE_PATH[recipe.status])`. Il devient un `<button>` avec `aria-label="Retour"`, même classe `round-button recipe-detail__back`.
  - Modification, « Annuler » : bouton, `useBack(isNew ? SPACE_PATH[draft.status] : `/recette/${draft.id}`)`.
  - Modification, Enregistrer d'une recette **existante** : `back()` au lieu de `navigate(..., { replace: true })`. Une nouvelle recette garde `navigate('/recette/<id>', { replace: true })`.
  - Mode cuisine, croix et « Terminer » : boutons appelant `useBack(back)` (fallback = URL actuelle `back` avec `?parts`). Garder l'`aria-label` « Quitter le mode cuisine » et le texte « Terminer ». Conserver la classe `cooking__primary` sur « Terminer ».
  - Le test existant `'hides the timer… finishes on the last step'` cherche un lien « Terminer » : le passer en `button`.
- [ ] **Step 4:** Tous les tests verts.
- [ ] **Step 5:** Commit `fix(nav): go back to the previous screen without history loops`.

### Task 3: Deux listes et barre du bas

**Files:**
- Modify: `src/pages/RecipeList.tsx`, `src/pages/RecipeList.css`, `src/components/RecipeCard.tsx`, `src/components/RecipeCard.css`, `src/components/BottomNav.tsx`, `src/components/BottomNav.css`, `src/App.tsx`
- Create: `src/components/BottomNav.test.tsx`
- Test: `src/pages/RecipeList.test.tsx`

**Interfaces:**
- Consumes: `STATUS_LABELS`, `SPACE_PATH` (Task 1).
- Produces: `RecipeList({ status }: { status: Status })` ; routes `/` → `status="approuvee"`, `/catalogue` → `status="a-tester"`, `/semaine` → `<Placeholder title="Semaine : bientôt disponible" />` ; le « + » mène à `/nouvelle?dans=<status>`.

- [ ] **Step 1: Tests**
  - `RecipeList.test.tsx` › `'shows only the recipes of its space'` : base avec CURRY (`approuvee`) et `{ ...CURRY, id: 'cookies', name: 'Cookies', status: 'a-tester' }` ; `status="approuvee"` montre Curry seul, titre « Mes recettes » ; `status="a-tester"` montre Cookies seul, titre « Catalogue ».
  - `'shows the empty state of each space'` :
    - Mes recettes : texte « Aucune recette validée. Teste une recette du Catalogue ou ajoute la tienne. », lien « Ajouter une recette » vers `/nouvelle?dans=approuvee`.
    - Catalogue : « Le catalogue est vide. Ajoute une recette à tester avec le + . », lien « Ajouter une recette » vers `/nouvelle?dans=a-tester`.
  - `'has no status filter chips'` : aucun bouton « Mes recettes », « Catalogue », « Approuvée » ou « À tester » dans le groupe « Filtres ».
  - `'offers only the tags of its space'` : un tag présent seulement sur une recette du Catalogue n'apparaît pas dans Mes recettes.
  - Adapter `'shows recipe cards…'` : la carte ne contient plus de statut (`not.toHaveTextContent('Approuvée')`).
  - Remplacer l'ancien test `'shows an empty state inviting to add a recipe'` par le test des états vides ci-dessus.
  - `BottomNav.test.tsx` › `'shows four tabs around the add button'` : liens « Mes recettes » (`/`), « Catalogue » (`/catalogue`), « Ajouter une recette », « Semaine » (`/semaine`), « Courses » (`/courses`), dans cet ordre.
  - `BottomNav.test.tsx` › `'adds to the current space'` : sur `/` le « + » pointe vers `/nouvelle?dans=approuvee` ; sur `/catalogue`, `/semaine` et `/courses` vers `/nouvelle?dans=a-tester`.
- [ ] **Step 2:** Lancer → échecs.
- [ ] **Step 3:** Implémenter :
  - `RecipeList` filtre par `status` avant la recherche ; tags via `allTags` sur les recettes de l'espace ; compteur sur l'espace ; plus de `FilterChip` de statut. Le séparateur `recipe-list__chips-sep` disparaît.
  - Garder la roue des Réglages en haut à droite. Laisser à gauche du titre un emplacement vide : le Frigo y viendra au lot 2.
  - `RecipeCard` : retirer `StatusBadge` et le CSS `.recipe-card__status`.
  - `BottomNav` : 5 éléments ; icônes Catalogue (livre ouvert) et Semaine (calendrier) dessinées comme les actuelles (24 px, trait 2). Les liens prennent `flex: 1` et `min-width: 0`, libellé 12 px sur une ligne.
- [ ] **Step 4:** Tests verts.
  - Puis, dans le navigateur, vérifier à 360 px de large que les libellés tiennent sur une ligne.
- [ ] **Step 5:** Commit `feat: split recipes into Mes recettes and Catalogue tabs`.

### Task 4: Fiche — badge, garder, retirer, remettre, lien d'origine

**Files:**
- Modify: `src/pages/RecipeDetail.tsx`, `src/pages/RecipeDetail.css`
- Test: `src/pages/RecipeDetail.test.tsx`

**Interfaces:**
- Consumes: `setRecipeStatus`, `deleteRecipe`, `SPACE_PATH` (Task 1) ; `useBack` (Task 2).

- [ ] **Step 1: Tests**
  - `'marks catalogue recipes and keeps them in one tap'` : CURRY en `a-tester`. Le badge affiche « Catalogue ». Clic sur « Je l'ai testée, je la garde » : le statut devient `approuvee` en base et « Ajoutée à Mes recettes » s'affiche (`role="status"`). Le badge et le bouton disparaissent sans rechargement.
  - `'removes a catalogue recipe after confirmation'` : clic sur « Retirer du catalogue », rien n'est supprimé. Clic sur « Oui, retirer » : `deletedAt` est défini et la route `/catalogue` s'affiche.
  - `'puts a validated recipe back in the catalogue'` : CURRY `approuvee`, aucun badge. Clic sur le bouton « Remettre dans le catalogue » : statut `a-tester`.
  - `'links to the original recipe'` : avec `sourceUrl: 'https://exemple.fr/c'`, un lien « Voir la recette d’origine » a cet `href`, `target="_blank"` et `rel="noreferrer"`. Sans `sourceUrl`, ou avec une adresse qui ne commence pas par `http`, il n'y a pas de lien.
  - Adapter `'shows the recipe with times…'` : plus de « Approuvée » attendu.
- [ ] **Step 2:** Lancer → échecs.
- [ ] **Step 3:** Implémenter :
  - Badge `StatusBadge` seulement si `a-tester` (libellé « Catalogue »).
  - Bloc juste sous le titre, pour une recette du Catalogue :
    - `button-primary` « Je l'ai testée, je la garde » ;
    - `button-link` « Retirer du catalogue », avec confirmation en ligne. Reprendre le bloc `recipe-edit__confirm` : « Retirer « Nom » du catalogue ? », boutons « Oui, retirer » (`button-danger`) et « Annuler ».
  - Pour Mes recettes : `button-link` « Remettre dans le catalogue », en bas du contenu.
  - Le message « Ajoutée à Mes recettes » reste affiché jusqu'au départ de la fiche.
  - Après un retrait : `navigate('/catalogue', { replace: true })`.
- [ ] **Step 4:** Tests verts.
- [ ] **Step 5:** Commit `feat(recipe): keep, remove or move a catalogue recipe`.

### Task 5: Formulaire — espace, lien d'origine, retour après suppression

**Files:**
- Modify: `src/pages/RecipeEdit.tsx`
- Test: `src/pages/RecipeEdit.test.tsx`

**Interfaces:**
- Consumes: `createEmptyRecipe(status)`, `STATUS_LABELS`, `SPACE_PATH` (Task 1) ; paramètre `?dans=` (Task 3).

- [ ] **Step 1: Tests**
  - `'creates in the space given by the add button'` :
    - `/nouvelle?dans=approuvee` : le bouton « Mes recettes » du groupe « Espace » a `aria-pressed="true"`, et la recette enregistrée est `approuvee` ;
    - `/nouvelle` sans paramètre : « Catalogue » est pressé.
  - `'saves the original link'` : saisir `https://exemple.fr/r` dans « Lien de la recette d’origine » et enregistrer. `sourceUrl` vaut cette adresse. Un champ vidé enregistre `sourceUrl: undefined`, espaces retirés.
  - Adapter `'deletes after confirmation and returns to the list'` : une recette `a-tester` revient à `/catalogue`, une recette `approuvee` à `/`. Ajouter la route `/catalogue` au rendu de test.
- [ ] **Step 2:** Lancer → échecs.
- [ ] **Step 3:** Implémenter :
  - Le groupe `segmented` passe de l'`aria-label` « Statut » à « Espace ». Les options sont dans l'ordre « Mes recettes », puis « Catalogue ».
  - Valeur initiale d'une nouvelle recette : `dans === 'approuvee'` donne `approuvee`, tout le reste donne `a-tester`.
  - Champ `type="url"`, `id="recipe-source"`, `inputMode="url"`, placé juste avant « Remarques ».
  - Après suppression : `navigate(SPACE_PATH[initial.status], { replace: true })`.
- [ ] **Step 4:** Tests verts.
- [ ] **Step 5:** Commit `feat(form): choose the space and store the original link`.

### Task 6: Parcours complet et mise en ligne

**Files:**
- Modify: `e2e/smoke.py`

- [ ] **Step 1:** Adapter `smoke.py` :
  - Création :
    - lien « Ajouter une recette » de l'état vide de Mes recettes ;
    - vérifier que la recette apparaît sur `BASE` (Mes recettes) ;
    - ouvrir l'onglet « Catalogue » et y vérifier « Le catalogue est vide ».
  - Retour : après « Terminer », cliquer sur le bouton « Retour » de la fiche et vérifier le titre « Mes recettes ».
  - Suppression : l'état vide attendu devient « Aucune recette validée. Teste une recette du Catalogue ou ajoute la tienne. »
- [ ] **Step 2:** Lancer les vérifications : `npx vitest run`, `npx tsc -b`, `npm run lint`, `npm run build`, `python e2e/smoke.py`. Tout doit être au vert, avec « OK : parcours complet réussi ».
- [ ] **Step 3:** Vérifier dans le navigateur, sur le serveur local connecté à OneDrive :
  - le curry apparaît dans Catalogue et les 7 autres recettes dans Mes recettes ;
  - aller-retour « Je l'ai testée » puis « Remettre dans le catalogue » sur le curry, en finissant par le Catalogue ;
  - Réglages indique « À jour ».
- [ ] **Step 4:** Commit `test(e2e): cover Mes recettes and Catalogue tabs`, push depuis le terminal de l'utilisateur, puis attendre que le déploiement GitHub Actions réussisse.
