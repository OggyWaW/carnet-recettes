# Planifier ses repas plus vite — plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Choisir et placer ses recettes dans la Semaine en quelques gestes : panneau de choix avec photos, onglets et filtres ; Semaine « Photos d'abord » avec une ligne par plat ; grille de la semaine depuis une fiche.

**Architecture:** Logique pure dans `src/domain/week.ts` (ordre d'un repas, recettes récentes, résumé d'une case, parts d'un créneau), écriture dans `src/data/week.ts`. Une feuille du bas réutilisable (`BottomSheet`) porte les trois panneaux : choix de recettes, détail d'un créneau, planification depuis une fiche. Le format des données de la Semaine ne change pas.

**Tech Stack:** Vite 8, React 19, TypeScript, Dexie (`dexie-react-hooks`), React Router (HashRouter), Vitest + Testing Library, oxlint.

**Spec:** `docs/superpowers/specs/2026-12-07-planification-semaine-design.md`

## Global Constraints

- Tout le texte visible est en français, avec les libellés exacts de la spec (« + Ajouter », « Rien de prévu », « Terminé », « Récemment planifiées », « Choisis un repas », « Ouvrir la recette »).
- Aucune nouvelle dépendance.
- Couleurs : jetons de `src/styles/tokens.css` ; valeurs propres à la Semaine fixées par la spec : fond `#f3f5ee`, carte du soir `#eaf0e1`, Entrée `#3f8c62`, Plat `var(--color-ink)`, Dessert `#b07a10`, Apéro `var(--color-primary)`.
- Ordre dans un repas : Apéro, Entrée, Plat, Dessert, puis sans type ; à type égal, ordre d'ajout.
- Parts entre `MIN_SERVINGS` et `MAX_SERVINGS` (`src/domain/servings.ts`, 1 à 12).
- Chaque panneau : `role="dialog"` avec `aria-label`, Échap ferme, le focus revient au bouton qui l'a ouvert (habitude du code actuel).
- Animation d'ouverture coupée sous `prefers-reduced-motion: reduce`.
- Vérifications : `npx vitest run <fichier>`, puis `npx vitest run`, `npx tsc -b`, `npm run lint` avant chaque commit. Commits terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Recette sans photo : la tuile à initiale (`RecipeTile`) s'affiche partout (panneau de choix, Semaine, détail d'un créneau). → test Task 3.
2. Table des aliments indisponible (`useFoods()` reste `undefined`) : les cartes montrent la durée sans kcal, le panneau marche. → test Task 3.
3. Recette supprimée après avoir été planifiée : absente de la Semaine, de « Récemment planifiées » et du résumé d'une case de la grille. → tests Task 1 et Task 3.
4. « Mes recettes » vide : le panneau s'ouvre sur l'onglet Catalogue. → test Task 3.
5. Double appui rapide sur une carte : un seul créneau créé. → test Task 3.

---

### Task 1: Logique de la Semaine

**Files:**
- Modify: `src/domain/week.ts`
- Modify: `src/data/week.ts`
- Test: `src/domain/week.test.ts`, `src/data/week.test.ts`

**Interfaces:**
- Consumes: `categoryOf(recipe): string | null` de `src/domain/catalogue.ts`.
- Produces:
  - `COURSE_ORDER: readonly ['Apéro', 'Entrée', 'Plat', 'Dessert']`
  - `courseOf(recipe: Recipe): 'Apéro' | 'Entrée' | 'Plat' | 'Dessert' | null` — premier type de `COURSE_ORDER` présent dans les étiquettes.
  - `slotsAt(...)` (signature inchangée) renvoie désormais les plats dans l'ordre du repas.
  - `setSlotServings(state: WeekState, id: string, servings: number, now?: number): WeekState`
  - `recentRecipeIds(state: WeekState, recipes: Map<string, Recipe>, limit?: number): string[]` (défaut 8)
  - `mealSummary(items: { recipe: Recipe }[]): { name: string; more: number } | null`
  - `planRecipe(slot): Promise<string>` renvoie l'id du créneau créé (au lieu de `void`).
  - `changeServings(id: string, servings: number): Promise<void>`

- [ ] **Step 1: Write the failing tests** in `src/domain/week.test.ts`

```ts
const r = (id: string, tags: string[], deletedAt?: string): Recipe => ({ ...CURRY, id, name: id, tags, deletedAt })

it('orders a meal: apéro, entrée, plat, dessert, then untyped, else by adding order', () => {
  const list = recipes(r('d', ['Dessert']), r('p', ['Plat']), r('x', []), r('e', ['Entrée']), r('a', ['Apéro']), r('p2', ['Plat']))
  const state = { slots: ['d', 'p', 'x', 'e', 'a', 'p2'].map((id, i) => slot(`s${i}`, '2026-12-09', 'soir', id, 2)) }
  expect(slotsAt(state, '2026-12-09', 'soir', list).map((i) => i.recipe.id)).toEqual(['a', 'e', 'p', 'p2', 'd', 'x'])
})

it('changes the servings of a slot and bumps its time', () => {
  const next = setSlotServings({ slots: [slot('s1', '2026-12-09', 'soir', 'curry', 2)] }, 's1', 5, NOW)
  expect(next.slots[0].servings).toBe(5)
  expect(next.slots[0].updatedAt > '2026-12-01T10:00:00.000Z').toBe(true)
  expect(setSlotServings(next, 's1', 40, NOW).slots[0].servings).toBe(12)
})

it('lists recently planned recipes, newest first, distinct, without deleted recipes', () => {
  const list = recipes(r('a', ['Plat']), r('b', ['Plat']), r('gone', ['Plat'], '2026-12-05T00:00:00.000Z'))
  const s = (id: string, recipeId: string, at: string, deletedAt?: string) => ({ ...slot(id, '2026-12-09', 'soir', recipeId, 2), updatedAt: at, deletedAt })
  const state = { slots: [s('1', 'a', '2026-12-01T00:00:00.000Z'), s('2', 'gone', '2026-12-04T00:00:00.000Z'), s('3', 'b', '2026-12-02T00:00:00.000Z', '2026-12-02T00:00:00.000Z'), s('4', 'a', '2026-12-03T00:00:00.000Z')] }
  expect(recentRecipeIds(state, list)).toEqual(['a', 'b'])
  expect(recentRecipeIds(state, list, 1)).toEqual(['a'])
})

it('sums up a meal by its main dish', () => {
  expect(mealSummary([])).toBeNull()
  expect(mealSummary([{ recipe: r('Salade', ['Entrée']) }, { recipe: r('Carbonara', ['Plat']) }, { recipe: r('Fruits', ['Dessert']) }])).toEqual({ name: 'Carbonara', more: 2 })
  expect(mealSummary([{ recipe: r('Salade', ['Entrée']) }])).toEqual({ name: 'Salade', more: 0 })
})
```

And in `src/data/week.test.ts`: `planRecipe` resolves to the id of the slot it stored; `changeServings(id, 3)` stores `servings: 3` for that slot.

- [ ] **Step 2: Run** `npx vitest run src/domain/week.test.ts src/data/week.test.ts` — Expected: FAIL (`setSlotServings` / `recentRecipeIds` / `mealSummary` not exported, order wrong).

- [ ] **Step 3: Implement** the Produces list. `setSlotServings` clamps with `MIN_SERVINGS`/`MAX_SERVINGS` and sets `updatedAt: nextTimestamp(s.updatedAt, now)` like `removeSlot`. `recentRecipeIds` sorts all slots (deleted included) by `updatedAt` descending and skips recipes missing or with `deletedAt`. `slotsAt` sorts with a stable sort by rank in `COURSE_ORDER` (untyped = after Dessert).

- [ ] **Step 4: Run** the same command — Expected: PASS. Then `npx vitest run src/pages/Week.test.tsx` still passes.

- [ ] **Step 5: Commit** — `feat(semaine): order meals by course and edit slot servings`

---

### Task 2: Feuille du bas réutilisable

**Files:**
- Create: `src/components/BottomSheet.tsx`, `src/components/BottomSheet.css`
- Test: `src/components/BottomSheet.test.tsx`

**Interfaces:**
- Produces: `BottomSheet({ label, title, tall, onClose, children, footer }: { label: string; title: ReactNode; tall?: boolean; onClose: () => void; children: ReactNode; footer?: ReactNode })`
  - Voile sombre plein écran ; un clic sur le voile appelle `onClose`. Panneau collé en bas, coins hauts 26 px, poignée, titre ; `tall` le fait monter à 70 px du haut. `footer` reste collé en bas, le contenu défile.
  - `role="dialog"`, `aria-modal="true"`, `aria-label={label}` ; Échap appelle `onClose`.
  - Rendu dans `document.body` via `createPortal`, pour passer au-dessus de la barre de navigation du bas.

- [ ] **Step 1: Write the failing test**

```tsx
it('is a labelled dialog that closes with Escape and with the shade', async () => {
  const onClose = vi.fn()
  const user = userEvent.setup()
  render(<BottomSheet label="Choisir" title="Lundi 7 · soir" onClose={onClose}><button>dedans</button></BottomSheet>)
  const sheet = screen.getByRole('dialog', { name: 'Choisir' })
  expect(within(sheet).getByText('Lundi 7 · soir')).toBeInTheDocument()
  await user.click(within(sheet).getByRole('button', { name: 'dedans' }))
  expect(onClose).not.toHaveBeenCalled()
  await user.keyboard('{Escape}')
  await user.click(screen.getByTestId('sheet-shade'))
  expect(onClose).toHaveBeenCalledTimes(2)
})
```

- [ ] **Step 2: Run** `npx vitest run src/components/BottomSheet.test.tsx` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `BottomSheet` as above; the shade carries `data-testid="sheet-shade"`. Slide-up animation 180 ms, none under `prefers-reduced-motion`.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: add reusable bottom sheet`

---

### Task 3: Panneau de choix de recettes

**Files:**
- Rewrite: `src/components/RecipePicker.tsx`, `src/components/RecipePicker.css`
- Test: `src/components/RecipePicker.test.tsx` (nouveau)

**Interfaces:**
- Consumes: `BottomSheet` (Task 2) ; `planRecipe`, `unplan`, `useWeek`, `recentRecipeIds`, `courseOf` (Task 1) ; `useRecipes`, `filterRecipes`, `useFoods`, `computeNutrition`, `usePhotoUrl`, `RecipeTile`, `formatDuration`, `totalMinutes`, `CATEGORIES`.
- Produces: `RecipePicker({ date, meal, onClose }: { date: string; meal: Meal; onClose: () => void })` — écrit lui-même dans la Semaine.

Comportement (spec §2) :
- Libellé du dialogue : `Choisir des recettes pour ${where}` où `where` = « mercredi 9 soir » ; titre visible « Mercredi 9 · soir ».
- Recherche : `searchbox` « Rechercher une recette », focus à l'ouverture.
- Onglets : boutons `aria-pressed` « Mes recettes » (`approuvee`) et « Catalogue » (`a-tester`) dans un groupe « Espace ». Ouverture sur « Mes recettes », ou « Catalogue » si aucune recette approuvée non supprimée.
- Filtres : groupe « Type de plat », boutons « Entrées », « Plats », « Desserts », « Apéros » (`aria-pressed`) ; « Plats » actif à l'ouverture ; retoucher l'actif l'enlève ; ignorés quand la recherche n'est pas vide.
- « Récemment planifiées » : région de ce nom, seulement si la recherche est vide et qu'il reste au moins une recette après filtre de type ; tous espaces confondus ; jusqu'à 8.
- Liste triée A→Z (`localeCompare('fr')`). Chaque carte est un `button` dont le nom accessible est le nom de la recette, avec `aria-pressed` = ajoutée. Méta : `durée · N kcal / part`, kcal omis sans table des aliments.
- Toucher une carte non ajoutée : `planRecipe({ date, meal, recipeId, servings: recipe.servings })`, garde l'id renvoyé. Toucher une carte ajoutée : `unplan(id)`. Carte désactivée pendant l'écriture (pas de double créneau). Une carte de « Récemment planifiées » et la même carte de la liste partagent l'état.
- Pied : miniatures des ajouts de cette ouverture, `role="status"` « Rien d'ajouté » / « 1 plat ajouté » / « N plats ajoutés », bouton « Terminé » qui appelle `onClose`.

- [ ] **Step 1: Write the failing tests** (date `2026-12-09`, meal `soir`, recettes `CURRY` (Plat, approuvée, 4 parts), `SALADE` (`tags: ['Entrée']`, `a-tester`, 2 parts, sans photo), `TARTE` (`tags: ['Dessert']`, approuvée)) :

```tsx
it('adds several dishes to the same meal and can take one back', async () => {
  // ouvrir, toucher « Curry de pois chiches », passer sur « Desserts », toucher « Tarte »
  expect(screen.getByRole('status')).toHaveTextContent('2 plats ajoutés')
  expect((await getWeek()).slots.map((s) => [s.recipeId, s.servings, s.date, s.meal])).toEqual([['curry', 4, '2026-12-09', 'soir'], ['tarte', 4, '2026-12-09', 'soir']])
  // retoucher « Tarte »
  await waitFor(async () => expect((await getWeek()).slots.filter((s) => !s.deletedAt).map((s) => s.recipeId)).toEqual(['curry']))
  expect(screen.getByRole('status')).toHaveTextContent('1 plat ajouté')
})

it('opens on Mes recettes with Plats, filters by type, and toggles the filter off', async () => {
  // cartes visibles : Curry seulement ; « Desserts » → Tarte seulement ; retoucher « Desserts » → Curry et Tarte
})

it('searches every type inside the open tab', async () => {
  // onglet Catalogue, taper « salade » → carte « Salade à tester » visible même avec « Plats » actif
})

it('opens on Catalogue when Mes recettes is empty', async () => {
  // seules recettes : SALADE → bouton « Catalogue » aria-pressed true
})

it('shows recently planned recipes, not deleted ones', async () => {
  // planRecipe curry puis salade sur d'autres jours ; supprimer TARTE après l'avoir planifiée
  // région « Récemment planifiées » : Curry présent (filtre Plats), Tarte absente même sous « Desserts »
})

it('creates one slot on a quick double tap', async () => {
  // user.dblClick sur la carte Curry → 1 créneau non supprimé
})

it('shows the initial tile without photo and no kcal without the food table', async () => {
  // fetch des aliments rejeté → méta de Curry contient « min » et pas « kcal » ; carte Salade contient la tuile (RecipeTile)
})

it('closes with Terminé', async () => { /* onClose appelé une fois */ })
```

- [ ] **Step 2: Run** `npx vitest run src/components/RecipePicker.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement** `RecipePicker` per the behaviour list, inside `<BottomSheet tall …>` with the footer in `footer`.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(semaine): recipe picker with photos, tabs and type filters`

---

### Task 4: Page Semaine « Photos d'abord » et détail d'un créneau

**Files:**
- Modify: `src/pages/Week.tsx`, `src/pages/Week.css`
- Create: `src/components/SlotSheet.tsx`, `src/components/SlotSheet.css`
- Test: `src/pages/Week.test.tsx`

**Interfaces:**
- Consumes: `RecipePicker` (Task 3), `BottomSheet` (Task 2), `slotsAt`, `courseOf`, `changeServings`, `unplan` (Task 1), `ServingsStepper`, `usePhotoUrl`, `RecipeTile`, `partsQuery`.
- Produces: `SlotSheet({ slot, recipe, onClose }: { slot: PlannedSlot; recipe: Recipe; onClose: () => void })`

Comportement (spec §1) :
- Chaque repas est une carte (`.week__meal--midi` blanche, `.week__meal--soir` `#eaf0e1`) ; fond de page `#f3f5ee` sur `.week` seulement.
- En-tête de carte : « Midi » / « Soir » et bouton visible « + Ajouter », nom accessible inchangé `Ajouter une recette à mardi 8 soir`, absent au-delà de 21 jours.
- Repas vide : « Rien de prévu ».
- Chaque plat : un `button` de nom accessible `${recipe.name}, ${n} part(s)`, contenu : photo 54 px (ou `RecipeTile`), nom, ligne colorée `courseOf` (+ « · Catalogue » si `a-tester`), parts à droite (« 4 parts », « 1 part »).
- Toucher un plat ouvre `SlotSheet` (dialogue `${recipe.name}, ${where}`) : photo, nom, « Mercredi 9 · soir » ; `ServingsStepper` qui appelle `changeServings` ; lien « Ouvrir la recette » vers `/recette/${id}${partsQuery(slot.servings, recipe.servings)}` ; bouton `Retirer de ${where}` qui appelle `unplan` puis ferme. Fermeture : focus rendu au bouton du plat, ou au « + Ajouter » du repas si le plat a été retiré.
- Plus de bouton « × » ni de lien dans la ligne. Le reste (flèches, envoi aux courses, messages) ne change pas.

- [ ] **Step 1: Update the tests** in `src/pages/Week.test.tsx`:
  - Remplacer `adds a recipe to a meal with chosen servings` par : ouvrir `Ajouter une recette à mardi 8 soir`, toucher la carte Curry, « Terminé » → `within(day('Mardi 8')).getByRole('button', { name: 'Curry de pois chiches, 4 parts' })`.
  - Remplacer `searches recipes in the picker` par la fermeture via « Terminé » (la recherche est couverte en Task 3).
  - Remplacer `marks catalogue recipes and removes a recipe without confirmation` par : `Salade à tester` planifiée → texte « Entrée · Catalogue » dans mercredi ; toucher le plat → dialogue `Salade à tester, mercredi 9 midi` ; « Une part de plus » → `(await getWeek()).slots[0].servings === 3` et le bouton du plat devient `Salade à tester, 3 parts` ; `Retirer de mercredi 9 midi` → plat absent, `deletedAt` défini, focus sur `Ajouter une recette à mercredi 9 midi`.
  - Nouveau : `shows Rien de prévu on an empty meal and dishes in course order` (Tarte dessert ajoutée avant Curry plat → boutons dans l'ordre Curry puis Tarte).
  - Nouveau : `opens the recipe with the slot servings` → lien « Ouvrir la recette » `href` `/recette/curry?parts=2` pour un créneau à 2 parts.
  - Adapter `hides a deleted recipe`, `clears the message and the picker…`, `sends…` qui cherchent `link` /Curry/ → `button` /Curry/.
  - `closes the picker with Escape and gives focus back to its +` reste valable tel quel.
- [ ] **Step 2: Run** `npx vitest run src/pages/Week.test.tsx` — Expected: FAIL on the new expectations.
- [ ] **Step 3: Implement** `SlotSheet` and the new Week markup/CSS per the behaviour list.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(semaine): photo-first week with one line per dish`

---

### Task 5: « Planifier » depuis une fiche, en grille

**Files:**
- Rewrite: `src/components/PlanPanel.tsx`, `src/components/PlanPanel.css`
- Modify: `src/pages/RecipeDetail.tsx` (appel de `PlanPanel`, ~lignes 251-262)
- Test: `src/pages/RecipeDetail.test.tsx` (bloc `describe('Planifier')`)

**Interfaces:**
- Consumes: `BottomSheet` (Task 2), `useWeek`, `slotsAt`, `mealSummary`, `planRecipe` (Task 1), `useRecipes`, `ServingsStepper`, `weekStart`, `weekDays`, `addDays`, `localDate`.
- Produces: `PlanPanel({ recipe, servings, onDone, onCancel }: { recipe: Recipe; servings: number; onDone: (date: string, meal: Meal, servings: number) => void; onCancel: () => void })` — `onDone` reçoit maintenant les parts choisies ; `RecipeDetail` les met dans son message « Planifiée … ».

Comportement (spec §3) :
- Dialogue `Planifier ${recipe.name}`, titre visible identique.
- Semaine affichée : celle d'aujourd'hui ; boutons « Semaine précédente » (désactivé sur la semaine en cours) et « Semaine suivante » (désactivé sur la suivante) ; titre « Semaine du 7 décembre » (`weekTitle`).
- Grille : en-têtes « lun 7 »… (aujourd'hui en bordeaux), lignes Midi/Soir. Chaque case est un `button` de nom `${jour} ${repas}` (« mercredi 9 soir »), complété de `, déjà : ${name}` et ` +${more}` si `mealSummary` n'est pas nul ; la case affiche `name` en gris et `+N`. Cases avant aujourd'hui `disabled`. Case choisie : `aria-pressed="true"`, bordeaux avec ✓.
- `ServingsStepper` démarre à `servings`.
- Bouton principal : « Choisis un repas » `disabled` tant qu'aucune case ; ensuite `Planifier ${jour} ${repas} · ${n} part(s)` → `planRecipe` puis `onDone(date, meal, n)`.

- [ ] **Step 1: Update the tests** in `describe('Planifier')` (aujourd'hui mardi 8 décembre) :
  - `offers this week and next one, past meals disabled` : cases `lundi 7 midi` et `lundi 7 soir` désactivées, `mardi 8 soir` active ; « Semaine précédente » désactivé ; « Semaine suivante » → case `dimanche 20 soir` présente, « Semaine suivante » désactivé ; Échap ferme et rend le focus à « Planifier ».
  - `shows what is already planned` : créneau Curry à `mercredi 9 soir` → case nommée `mercredi 9 soir, déjà : Curry de pois chiches`.
  - `plans the recipe on the chosen meal with chosen servings` : bouton « Choisis un repas » désactivé ; toucher `jeudi 10 midi` ; « Une part de moins » ; bouton `Planifier jeudi 10 midi · 3 parts` → message `Planifiée jeudi 10 décembre, midi, pour 3 parts.`, lien « Voir la semaine » `/semaine?du=2026-12-07`, créneau `{ date: '2026-12-10', meal: 'midi', recipeId: 'curry', servings: 3 }`.
- [ ] **Step 2: Run** `npx vitest run src/pages/RecipeDetail.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement** `PlanPanel` and the `onDone` change in `RecipeDetail`.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(recette): plan from a week grid`

---

### Task 6: Vérification dans l'appli et mise en ligne

**Files:** aucun nouveau (corrections éventuelles dans les fichiers des tâches 2 à 5).

- [ ] **Step 1: Run** `npx vitest run`, `npx tsc -b`, `npm run lint` — Expected: tout passe, aucune erreur.
- [ ] **Step 2: Vérifier à l'écran** sur le serveur de dev (onglet « seed », taille téléphone 375 × 812) : Semaine avec un repas complet (entrée, plat, dessert), panneau de choix (onglets, filtres, récentes, ajout multiple), détail d'un créneau, grille depuis une fiche. Comparer avec `public/import/maquette-semaine-3.html` (colonne 2) et `maquette-semaine-2.html` (écrans 1 et 4). Aucun défilement horizontal : `document.documentElement.scrollWidth === 375`.
- [ ] **Step 3: Push** depuis l'onglet terminal `c1` (`git push`), puis vérifier que l'action « Deploy to GitHub Pages » passe.
