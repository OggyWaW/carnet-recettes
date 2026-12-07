# Carnet de recettes Implementation Plan

> **For agentic workers:** Steps use checkbox (`- [ ]`) syntax for tracking. Execute task by task, TDD, commit after each task.

**Goal:** PWA personnelle de recettes (CRUD, macros Ciqual, portions, mode cuisine, courses) synchronisée avec OneDrive.

**Architecture:** App React mono-page, local-first : IndexedDB est la source de vérité de l'appareil ; un module de synchro fusionne avec un fichier `carnet.json` dans le dossier d'application OneDrive (Graph `approot`). La logique métier (nutrition, mise à l'échelle, fusion, agrégation des courses) vit dans `src/domain/` en fonctions pures testées.

**Tech Stack:** Vite 6, React 19, TypeScript strict, React Router (HashRouter), Dexie 4, @azure/msal-browser 4, vite-plugin-pwa, Vitest + Testing Library + fake-indexeddb, Playwright (Python, skill webapp-testing) pour le test de bout en bout.

**Spec:** `docs/spec.md`

## Global Constraints

- Interface 100 % en français, phrases courtes, casse de phrase.
- Design tokens de la maquette : fond `#F5F6F2`, encre `#1E2A24`, vert `#2F6B4F`, texte secondaire `#5D6B63`, bordure `#DDE2DC`, safran `#F2B84B` ; protéines `#7CC29B`, glucides `#F2B84B`, lipides `#8FB4E3`. Polices Bricolage Grotesque (titres) et Atkinson Hyperlegible (texte).
- Cibles tactiles ≥ 44 px ; contraste texte ≥ 4,5:1 ; utilisable à 360 px de large.
- Valeurs nutritionnelles pour 100 g ; arrondis affichés : kcal entier, macros entier en g.
- Poids par défaut : `cas` = 15 g, `cac` = 5 g, `ml` = densité de la table `DENSITIES` sinon 1 g/ml, `piece` = poids de la table `PIECE_WEIGHTS` sinon inconnu.
- Base GitHub Pages : `base: '/carnet-recettes/'`. Le dépôt GitHub doit s'appeler exactement `carnet-recettes` ; l'URI de redirection Entra inclut ce chemin (`https://<user>.github.io/carnet-recettes/`).
- Nombre de parts : 1 à 12.
- Aucune donnée de recette ne transite ailleurs que IndexedDB et OneDrive.

## Review Focus

1. Ingrédient sans aliment Ciqual ou en `piece` sans poids : les totaux s'affichent, marqués « partiels », la liste des ingrédients manquants est visible (test Task 2).
2. Modifications hors ligne sur deux appareils : à la synchro, la version la plus récente de chaque recette gagne, une suppression n'est pas ressuscitée (test Task 10).
3. Recherche avec ou sans accents / majuscules (« epinard » trouve « Épinards frais ») (tests Tasks 3 et 5).
4. Démarrage hors ligne ou jeton expiré : l'app reste utilisable sur les données locales, un bandeau indique « Synchronisation en attente » (test Task 10).
5. Photo de plusieurs Mo prise au téléphone : redimensionnée à 1600 px max, JPEG qualité 0,82 avant stockage (test Task 7).

---

### Task 1: Socle du projet

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/styles/tokens.css`, `src/styles/base.css`, `.github/workflows/deploy.yml`, `.gitignore`
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces: routes `#/` (liste), `#/recette/:id`, `#/recette/:id/modifier`, `#/nouvelle`, `#/recette/:id/cuisine`, `#/courses`, `#/reglages`.

- [ ] **Step 1:** `git init` ; générer avec `npm create vite@latest <dossier temporaire> -- --template react-ts` puis déplacer les fichiers dans `carnet-recettes/` (le dossier contient déjà `docs/`, la génération sur place pose une question interactive) ; ajouter vitest, @testing-library/react, jsdom, react-router-dom, dexie, fake-indexeddb, vite-plugin-pwa, @azure/msal-browser.
- [ ] **Step 2: Test** `App.test.tsx` : `renders bottom nav` — rendu de `<App/>` contient les liens « Recettes » et « Courses » et le bouton « Ajouter une recette ».
- [ ] **Step 3:** `npx vitest run` → FAIL.
- [ ] **Step 4:** Implémenter `App` (HashRouter, barre de navigation basse, pages vides), tokens CSS, polices Google Fonts.
- [ ] **Step 5:** `npx vitest run` → PASS ; `npm run build` → succès.
- [ ] **Step 6:** Workflow GitHub Actions : build puis `actions/deploy-pages`.
- [ ] **Step 7:** Commit `chore: scaffold vite react pwa`.

### Task 2: Modèle et calcul nutritionnel

**Files:**
- Create: `src/domain/types.ts`, `src/domain/nutrition.ts`, `src/domain/units.ts`
- Test: `src/domain/nutrition.test.ts`, `src/domain/units.test.ts`

**Interfaces:**
- Produces:
  - `type Unit = 'g' | 'ml' | 'piece' | 'cas' | 'cac'`
  - `interface IngredientLine { id: string; label: string; quantity: number; unit: Unit; ciqualCode?: string; gramsPerUnit?: number }`
  - `interface Step { id: string; text: string; timerSec?: number }`
  - `type Status = 'a-tester' | 'approuvee'`
  - `interface Recipe { id: string; name: string; status: Status; remarks: string; servings: number; prepMin: number; cookMin: number; restMin: number; tags: string[]; equipment: string[]; ingredients: IngredientLine[]; steps: Step[]; photoId?: string; createdAt: string; updatedAt: string; deletedAt?: string }`
  - `interface Food { code: string; name: string; group: string; kcal: number; protein: number; carbs: number; fat: number }` (pour 100 g)
  - `interface Macros { kcal: number; protein: number; carbs: number; fat: number }`
  - `toGrams(line: IngredientLine, food?: Food): number | null`
  - `computeNutrition(recipe: Recipe, foods: Map<string, Food>): { total: Macros; perServing: Macros; missing: string[] }`
  - `scaleQuantity(q: number, unit: Unit, factor: number): number` — g/ml : arrondi à 5 si le résultat ≥ 50, sinon à l'unité (minimum 1 si q > 0) ; autres unités : arrondi à 0,5 (minimum 0,5 si q > 0)
  - `formatQuantity(q: number, unit: Unit): string` — « 1,5 c. à soupe », « 480 g »

- [ ] **Step 1: Tests**
  - `toGrams` : `{quantity:2, unit:'cas'}` → 30 ; `{quantity:1, unit:'piece', gramsPerUnit:110}` → 110 ; `{quantity:1, unit:'piece'}` sans poids connu → `null`.
  - `toGrams` : `{quantity:100, unit:'ml'}` sur huile d'olive → 92 ; sur aliment sans densité connue → 100.
  - `computeNutrition` : recette curry de la maquette (4 parts) avec les fixtures ci-dessous → `perServing.kcal` ≈ 620 (±5), `perServing.protein` ≈ 19,5, `carbs` ≈ 83, `fat` ≈ 23,5 (±1).
  - `computeNutrition` : une ligne sans `ciqualCode` → incluse dans `missing`, totaux calculés sur le reste.
  - `scaleQuantity(480,'g',1.25)` → 600 ; `scaleQuantity(2,'g',1)` → 2 ; `scaleQuantity(3,'g',0.25)` → 1 ; `scaleQuantity(1,'piece',1.5)` → 1.5 ; `scaleQuantity(2,'cas',0.25)` → 0.5.
- [ ] **Step 2:** Créer `src/domain/__fixtures__/foods.ts` et `src/domain/__fixtures__/curry.ts`. Aliments (pour 100 g : kcal / protéines / glucides / lipides) — fixtures de test, pas des valeurs Ciqual :
  - pois chiches cuits 140 / 8,9 / 21 / 2,6 — lait de coco 190 / 2 / 3 / 19 — tomates concassées 25 / 1 / 4 / 0,2
  - riz basmati cru 350 / 7,5 / 78 / 0,9 — épinards crus 23 / 2,9 / 1,4 / 0,4 — oignon cru 40 / 1,1 / 7,5 / 0,1
  - ail cru 130 / 6 / 24 / 0,5 — pâte de curry 100 / 2 / 10 / 8 ; huile d'olive 900 / 0 / 0 / 100 (densité 0,92)
  - Recette curry : 480 g, 400 ml, 400 g, 240 g, 100 g, 1 pièce (110 g), 2 pièces (5 g), 2 `cas`.
- [ ] **Step 3:** Run → FAIL.
- [ ] **Step 4:** Implémenter. `normalize` dans `src/domain/text.ts` (réutilisé Task 3). `PIECE_WEIGHTS` et `DENSITIES` dans `units.ts` : clé = début du nom d'aliment normalisé (pas le code Ciqual, inconnu avant Task 3 ; un préfixe couvre les variantes), clé la plus longue prioritaire, limite de mot respectée (« ail » ne prend pas « aile »). Ex. œuf 50, oignon 110, gousse d'ail 5, citron 120, tomate 120, carotte 100, pomme de terre 150. `DENSITIES` (g/ml) : huiles 0,92, lait 1,03, crème 1,0, miel 1,4, sirop d'érable 1,32.
- [ ] **Step 5:** Run → PASS. Commit `feat(domain): nutrition and units`.

### Task 3: Table Ciqual et recherche

**Files:**
- Create: `scripts/build-ciqual.mjs`, `public/ciqual.json`, `src/domain/search.ts`, `src/data/foods.ts`
- Test: `src/domain/search.test.ts`, `scripts/build-ciqual.test.mjs`

**Interfaces:**
- Consumes: `normalize` de `src/domain/text.ts` (Task 2).
- Produces: `searchFoods(foods: Food[], query: string, limit = 8): Food[]` (préfixe de mot d'abord, puis sous-chaîne) ; `loadFoods(): Promise<Map<string, Food>>` (fetch `ciqual.json`, mis en cache par le service worker).

- [ ] **Step 1:** Télécharger la table Ciqual 2025 officielle (XML) depuis Zenodo, doi:10.5281/zenodo.17550133, licence CC BY 4.0 (ciqual.anses.fr était en maintenance) — voir `docs/ciqual.md` ; script qui produit `public/ciqual.json` `[code, nom, groupe, kcal, prot, gluc, lip]` ; valeurs « traces » / « < x » → 0, « - » → 0.
- [ ] **Step 2: Tests** `searchFoods(foods,'epin')` renvoie « Épinard, cru » en premier ; `normalize('Œuf')` → `oeuf` ; parse `"< 0,5"` → 0 et `"12,3"` → 12.3.
- [ ] **Step 3:** Run → FAIL ; implémenter ; Run → PASS.
- [ ] **Step 4:** Commit `feat(data): embed ciqual table and search`.

### Task 4: Stockage local

**Files:**
- Create: `src/data/db.ts`, `src/data/recipes.ts`
- Test: `src/data/recipes.test.ts`

**Interfaces:**
- Produces: `listRecipes(): Promise<Recipe[]>` (sans supprimées) ; `getRecipe(id)` ; `saveRecipe(r: Omit<Recipe,'createdAt'|'updatedAt'> & Partial<Recipe>): Promise<Recipe>` (horodate `updatedAt`) ; `deleteRecipe(id)` (pose `deletedAt`, garde la ligne) ; `useRecipes()` hook (Dexie `useLiveQuery`) ; table `photos` `{ id, blob, synced: boolean }` ; table `meta` `{ key, value }`.

- [ ] **Step 1: Tests** (fake-indexeddb) : save puis list → 1 recette ; delete → list vide mais `getRecipe` renvoie `deletedAt` défini ; re-save met à jour `updatedAt` > ancien.
- [ ] **Step 2:** FAIL → implémenter → PASS. Commit `feat(data): local recipe store`.

### Task 5: Écran liste

**Files:**
- Create: `src/pages/RecipeList.tsx`, `src/components/RecipeCard.tsx`, `src/components/TagChips.tsx`, `src/domain/filter.ts`
- Test: `src/domain/filter.test.ts`, `src/pages/RecipeList.test.tsx`

**Interfaces:**
- Produces: `filterRecipes(recipes: Recipe[], q: string, tag: string | null, status: Status | null): Recipe[]` — q cherche dans nom + libellés d'ingrédients via `normalize`.

- [ ] **Step 1: Tests** : « pois chiche » trouve le curry via ingrédient ; tag « Végé » filtre ; état vide affiche « Aucune recette. Ajoute ta première recette. » avec bouton.
- [ ] **Step 2:** FAIL → implémenter selon maquette (carte : photo, nom, statut, temps total, kcal/part) → PASS. Commit `feat(ui): recipe list`.

### Task 6: Fiche recette et portions

**Files:**
- Create: `src/pages/RecipeDetail.tsx`, `src/components/MacroPanel.tsx`, `src/components/ServingsStepper.tsx`
- Test: `src/pages/RecipeDetail.test.tsx`

- [ ] **Step 1: Tests** : passer de 4 à 6 parts → « Pois chiches cuits 720 g » et total kcal ×1,5 ; kcal/part inchangé ; avec un ingrédient manquant le panneau affiche « Valeurs partielles : Pâte de curry ».
- [ ] **Step 2:** FAIL → implémenter (stepper 1–12, barre énergie P/G/L, sections ingrédients, matériel, étapes, bouton « Mode cuisine » ; « Ajouter aux courses » est ajouté en Task 9, avec la liste) → PASS. Commit `feat(ui): recipe detail with servings`.

### Task 7: Formulaire ajout / modification / suppression

**Files:**
- Create: `src/pages/RecipeEdit.tsx`, `src/components/IngredientEditor.tsx`, `src/components/StepEditor.tsx`, `src/components/ListInput.tsx`, `src/domain/photo.ts`
- Test: `src/pages/RecipeEdit.test.tsx`

**Interfaces:**
- Consumes: `searchFoods`, `PIECE_WEIGHTS`, `saveRecipe`, `deleteRecipe`.
- Produces: `resizePhoto(file: Blob, maxPx = 1600, quality = 0.82): Promise<Blob>`.

- [ ] **Step 1: Tests** : créer une recette avec nom vide → message « Donne un nom à la recette. » et rien d'enregistré ; ajouter « épin » → choisir suggestion → ligne liée au code Ciqual ; unité `piece` sur oignon → poids proposé 110 g modifiable ; « Supprimer la recette » demande confirmation puis retourne à la liste ; `targetSize(4000, 3000, 1600)` → 1600×1200 (jsdom n'a ni canvas ni `createImageBitmap` : `resizePhoto` lui-même est couvert par le test de bout en bout, Task 11).
- [ ] **Step 2:** FAIL → implémenter (réordonner étapes, minuteur en minutes par étape, tags, matériel, statut, remarques, photo) → PASS. Commit `feat(ui): recipe editor`.

### Task 8: Mode cuisine

**Files:**
- Create: `src/pages/CookingMode.tsx`, `src/hooks/useWakeLock.ts`, `src/hooks/useTimer.ts`
- Test: `src/hooks/useTimer.test.ts`, `src/pages/CookingMode.test.tsx`

- [ ] **Step 1: Tests** (fake timers) : `useTimer(300)` après start + 300 s → `remaining 0`, `done true` ; minuteur de l'étape 1 lancé, passer à l'étape 2 puis revenir → minuteur de l'étape 1 a continué de décompter ; écran affiche « Étape 2 sur 5 ».
- [ ] **Step 2:** FAIL → implémenter (Wake Lock API avec repli silencieux, son + vibration à la fin, minuteurs indépendants par étape conservés si on navigue) → PASS. Commit `feat(ui): cooking mode`.

### Task 9: Liste de courses

**Files:**
- Create: `src/domain/shopping.ts`, `src/pages/Shopping.tsx`
- Test: `src/domain/shopping.test.ts`

**Interfaces:**
- Produces: `interface ShoppingState { entries: { recipeId: string; servings: number; updatedAt: string; deletedAt?: string }[]; checked: { key: string; done: boolean; updatedAt: string }[] }` (horodatage par élément pour la fusion, Task 10) ; `aggregate(entries, recipes, foods): { group: string; items: { key: string; label: string; quantity: number; unit: Unit }[] }[]` — même `ciqualCode` + même unité additionnés, groupe = groupe Ciqual, sinon « Autres ».

- [ ] **Step 1: Tests** : curry 4 parts + recette avec 200 g pois chiches → 680 g ; unités différentes pour même aliment → deux lignes ; cocher persiste après rechargement.
- [ ] **Step 2:** FAIL → implémenter (dont le bouton « Ajouter aux courses » de la fiche recette, avec le nombre de parts choisi) → PASS. Commit `feat: shopping list`.

### Task 10: Synchronisation OneDrive

**Files:**
- Create: `src/sync/auth.ts`, `src/sync/graph.ts`, `src/sync/merge.ts`, `src/sync/sync.ts`, `src/pages/Settings.tsx`, `docs/onedrive-setup.md`
- Test: `src/sync/merge.test.ts`, `src/sync/sync.test.ts`

**Interfaces:**
- Produces:
  - `mergeRecipes(local: Recipe[], remote: Recipe[]): Recipe[]` — par `id`, le plus grand `updatedAt` gagne (une suppression est une version).
  - `mergeShopping(local: ShoppingState, remote: ShoppingState): ShoppingState` — `entries` fusionnées par `recipeId`, `checked` par `key`, chacun au plus grand `updatedAt`.
  - `syncNow(): Promise<'ok' | 'offline' | 'auth-required' | 'conflict-retry'>` — GET `approot:/carnet.json` (+ eTag) ; 404 → fichier absent : PUT avec `If-None-Match: *` ; sinon merge, écrit local, PUT avec `If-Match` ; 412 → recommence une fois.
  - Photos (après l'écriture de `carnet.json`) : PUT `approot:/photos/{id}.jpg` pour `synced=false` ; téléchargement pendant la synchro des photos référencées absentes localement (via `@microsoft.graph.downloadUrl`). Ménage : liste `photos/`, DELETE des fichiers qu'aucune recette vivante n'utilise et modifiés il y a plus de 24 h (404 ignoré) — couvre recette supprimée et photo remplacée, sur n'importe quel appareil, sans supprimer une photo qu'un autre appareil vient d'envoyer.
  - Création de `carnet.json` absent : `If-None-Match: *` et `@microsoft.graph.conflictBehavior=fail` ; 409 et 412 traités comme conflit.
  - Popup MSAL 5 : `redirect.html` est une 2ᵉ entrée Vite (pas `public/`) car elle doit appeler `broadcastResponseToMainFrame()` de `@azure/msal-browser/redirect-bridge`. Task 11 : l'exclure du `navigateFallback` du service worker.
  - Modifications locales signalées par `notifyLocalChange()` (`src/data/changes.ts`) depuis `saveRecipe`, `deleteRecipe` et la liste de courses ; les écritures de la synchro ne le déclenchent pas (pas de boucle).
  - Déclencheurs : démarrage, retour en ligne, 2 s après chaque modification, toutes les 5 min app visible.
- MSAL : scope `Files.ReadWrite.AppFolder`, autorité `https://login.microsoftonline.com/consumers`. Connexion et jetons par `loginPopup` / `acquireTokenSilent` puis `acquireTokenPopup` en repli — jamais `loginRedirect`, car la réponse MSAL dans le fragment `#` entre en conflit avec `HashRouter`. Page `public/redirect.html` vide (hors router) comme `redirectUri` de la popup : `https://<user>.github.io/carnet-recettes/redirect.html` et `http://localhost:5173/carnet-recettes/redirect.html`.
- Limite connue : le « plus récent gagne » dépend de l'horloge des appareils ; un décalage peut faire perdre une modification. Acceptable pour un seul utilisateur, documenté dans `docs/onedrive-setup.md`.

- [ ] **Step 1: Tests merge** : local plus récent gagne ; distant plus récent gagne ; recette supprimée localement (plus récente) n'est pas ressuscitée ; recette seulement distante ajoutée ; courses : case cochée sur le téléphone + recette ajoutée sur le PC → les deux conservées.
- [ ] **Step 2: Tests sync** (Graph mocké) : hors ligne → `'offline'` et données locales intactes ; 401 → `'auth-required'` ; 412 puis 200 → `'ok'` avec un seul retry ; GET 404 → PUT avec `If-None-Match: *` puis `'ok'` ; suppression d'une recette avec photo → DELETE `photos/{id}.jpg`.
- [ ] **Step 3:** FAIL → implémenter → PASS.
- [ ] **Step 4:** Écran Réglages : connexion / déconnexion Microsoft, état de synchro, dernière synchro, export JSON de secours, mention « Données nutritionnelles : Table Ciqual 2025, ANSES (CC BY 4.0) » (obligation de la licence). Bandeau « Synchronisation en attente » quand statut ≠ ok.
- [ ] **Step 5:** `docs/onedrive-setup.md` : pas-à-pas enregistrement Entra (comptes personnels, SPA, les deux URIs `redirect.html` ci-dessus, ID client à mettre dans `.env` → `VITE_MSAL_CLIENT_ID`) et limite liée à l'horloge des appareils.
- [ ] **Step 6:** Commit `feat(sync): onedrive sync`.

### Task 11: PWA, déploiement et test de bout en bout

**Files:**
- Modify: `vite.config.ts` (manifest, icônes, precache de `ciqual.json` et polices)
- Create: `public/icons/*`, `e2e/smoke.py`

- [ ] **Step 1:** Manifest : nom « Carnet de recettes », `display: standalone`, couleur `#2F6B4F`, icônes 192/512 + maskable.
- [ ] **Step 2:** `e2e/smoke.py` (Playwright via `with_server.py` sur `npm run preview`) : créer une recette avec 2 ingrédients, vérifier kcal/part affiché, passer à 2 parts, ouvrir mode cuisine, ajouter aux courses, supprimer ; puis recharger hors ligne → l'app s'ouvre.
- [ ] **Step 3:** `npm run build && python e2e/smoke.py` → PASS.
- [ ] **Step 4:** Push sur GitHub, activer Pages (source : GitHub Actions), vérifier l'installation sur le téléphone. Commit `chore: pwa and deploy`.
