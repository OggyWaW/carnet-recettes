# Aliments à part et repas modifiés — plan de mise en œuvre

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dans la Journée, ajouter un aliment Ciqual avec sa quantité, et modifier les ingrédients d'un repas pour ce jour seulement, la liste de courses suivant les repas à venir modifiés.

**Architecture:** Un repas modifié est une recette « de remplacement » : la recette d'origine avec `ingredients` et `servings` remplacés par la modification (`mealRecipe`). La modification vit sur le créneau de la Semaine quand il existe, sinon sur la ligne de journal ; le calcul des valeurs, la recopie du journal et les Courses passent tous par `mealRecipe`. Un aliment est une ligne de journal sans recette avec un champ `food` et des valeurs figées.

**Tech Stack:** Vite 8, React 19, TypeScript (erasableSyntaxOnly), Dexie, Vitest + Testing Library (jsdom, fake-indexeddb).

**Spec:** `docs/superpowers/specs/2026-12-08-aliments-repas-modifies-design.md`

## Global Constraints

- Textes exacts : boutons « Une recette », « Un aliment », « Saisir à la main » ; lien « Pas dans la liste ? Saisir à la main » ; « Voir la recette », « Modifier les ingrédients », « Revenir à la recette », « Enregistrer », « Ajouter » ; badge « modifié » ; entrée Courses `<nom> (modifiée, <jour>)` avec `<jour>` = `dayLabel(date)` en minuscules (ex. « Quiche aux poireaux (modifiée, jeudi) »).
- Ligne d'aliment affichée : `<nom> · <formatQuantity(quantity, unit)>` (ex. « Pâtes alimentaires, cuites · 50 g »), `name` = nom Ciqual complet.
- La recette (`db.recipes`) n'est jamais écrite par ces fonctions.
- Nouveaux champs tous facultatifs ; versions de `semaine.json`, `suivi.json` et de la liste de courses inchangées.
- Essais à l'écran uniquement sur `http://essai.localhost:5173/carnet-recettes/`, jamais sur l'onglet aux vraies données.
- Contrôles : `npx vitest run`, `npx tsc -b`, `npm run lint`. Commits terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Repas déjà envoyé aux Courses avec d'autres repas de la même recette, puis modifié** : attendu, l'entrée de la recette perd les parts de ce repas (supprimée à 0) et une entrée propre au créneau apparaît ; « Revenir à la recette » fait l'inverse (test Task 3).
2. **Repas d'un jour passé déjà figé, modifié après coup** : attendu, la ligne de journal prend les nouvelles valeurs ; « Revenir à la recette » lui redonne celles de la recette actuelle (test Task 3).
3. **Créneau modifié puis recette changée dans « Mes recettes »** (une étape, un ingrédient ajouté) : attendu, le repas garde sa liste modifiée, le jour et les Courses ne bougent pas (test Task 1).
4. **Aliment en pièces sans poids connu** (aliment sans poids par défaut, unité « pièce ») : attendu, « Ajouter » désactivé tant que le poids d'une pièce manque (test Task 4).
5. **Liste de courses synchronisée depuis une ancienne version** (entrées sans `slotId`) et entrée de créneau dont le créneau a disparu : attendu, fusion par clé sans perte, et l'entrée orpheline reprend la recette (test Task 2).

---

### Task 1: Recette d'un repas et calcul du journal

**Files:**
- Modify: `src/domain/week.ts` (`PlannedSlot` + `ingredients?: IngredientLine[]`, `baseServings?: number`)
- Modify: `src/domain/tracking.ts` (`JournalEntry` + `food?: FoodAmount`, `ingredients?`, `baseServings?` ; `DayLine` + `modified: boolean`, `food?: FoodAmount` ; `dayLines`, `copyPastDays`)
- Create: `src/domain/meal.ts`, `src/domain/meal.test.ts`
- Test: `src/domain/tracking.test.ts`

**Interfaces:**
- Produces:
  - `type FoodAmount = { code: string; quantity: number; unit: Unit; gramsPerUnit?: number }` (dans `tracking.ts`).
  - `interface MealChange { ingredients: IngredientLine[]; baseServings: number }` (dans `meal.ts`).
  - `mealChangeOf(x: { ingredients?: IngredientLine[]; baseServings?: number } | undefined): MealChange | undefined` — présent seulement si les deux champs le sont.
  - `mealRecipe(recipe: Recipe, change?: MealChange): Recipe` — la recette elle-même sans changement, sinon `{ ...recipe, ingredients: change.ingredients, servings: change.baseServings }`.
  - `portionValues(recipe: Recipe | undefined, foods: Map<string, Food> | undefined): { values: PortionValues; incomplete: boolean } | undefined` — l'actuel `liveValues` de `tracking.ts`, déplacé et exporté.
  - `foodValues(amount: FoodAmount, name: string, foods: Map<string, Food>): { values: PortionValues; incomplete: boolean } | undefined` — calcul d'une portion d'un seul aliment (recette d'un ingrédient, 1 part) ; `undefined` si l'aliment est inconnu ou le poids incalculable.
- `dayLines` / `copyPastDays` : la recette d'une ligne qui suit un créneau est `mealRecipe(recipe, mealChangeOf(slot))` ; celle d'une ligne de journal sans créneau, `mealRecipe(recipe, mealChangeOf(entry))`. `modified` est vrai si le créneau ou la ligne porte une modification. `food` recopie `entry.food`.

- [ ] **Step 1: Write the failing tests** (fixtures de `tracking.test.ts` : recette `R` 2 parts, 1 kg d'un aliment à 100 kcal/100 g → 500 kcal la part)

```ts
// meal.test.ts
it('replaces the ingredients and the base servings only when both are set', () => {
  const change = { ingredients: [{ ...R.ingredients[0], quantity: 500 }], baseServings: 2 }
  expect(mealRecipe(R, change)).toMatchObject({ id: 'r', name: 'Gratin', servings: 2, ingredients: change.ingredients })
  expect(mealRecipe(R, undefined)).toBe(R)
  expect(mealChangeOf({ ingredients: [] })).toBeUndefined()
})
it('computes one portion of a food', () => {
  expect(foodValues({ code: 'f', quantity: 50, unit: 'g' }, 'Test', FOODS)).toEqual({ values: { kcal: 50, protein: 5, carbs: 2.5, fat: 1 }, incomplete: false })
  expect(foodValues({ code: 'f', quantity: 1, unit: 'piece' }, 'Test', FOODS)).toBeUndefined()
  expect(foodValues({ code: 'inconnu', quantity: 50, unit: 'g' }, 'X', FOODS)).toBeUndefined()
})

// tracking.test.ts
it('computes a modified planned meal from its own ingredients and marks it', () => {
  const s = { ...slot('a', '2026-12-08'), ingredients: [{ ...R.ingredients[0], quantity: 500 }], baseServings: 2 }
  expect(dayLines(EMPTY_TRACKING, week(s), '2026-12-08', RECIPES, FOODS)[0]).toMatchObject({ kcal: 250, modified: true })
})
it('keeps a modified meal when the recipe changes afterwards', () => {
  const s = { ...slot('a', '2026-12-08'), ingredients: [{ ...R.ingredients[0], quantity: 500 }], baseServings: 2 }
  const changed = new Map([[R.id, { ...R, ingredients: [{ ...R.ingredients[0], quantity: 4000 }] }]])
  expect(dayLines(EMPTY_TRACKING, week(s), '2026-12-08', changed, FOODS)[0].kcal).toBe(250)
})
it('freezes a past modified meal with its modified values', () => {
  const s = { ...slot('a', '2026-12-07'), ingredients: [{ ...R.ingredients[0], quantity: 500 }], baseServings: 2 }
  expect(copyPastDays(EMPTY_TRACKING, week(s), '2026-12-08', RECIPES, FOODS).entries[0].perPortion).toMatchObject({ kcal: 250 })
})
it('computes a hand-added recipe line from its own ingredients', () => {
  const e = entry({ id: 'x', recipeId: 'r', ingredients: [{ ...R.ingredients[0], quantity: 500 }], baseServings: 2 })
  expect(dayLines(state(e), week(), '2026-12-08', RECIPES, FOODS)[0]).toMatchObject({ kcal: 250, modified: true })
})
```

- [ ] **Step 2: Run** `npx vitest run src/domain/meal.test.ts src/domain/tracking.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the types, `meal.ts`, and the two call sites in `tracking.ts` (lookup of the slot by `e.slotId` in `week.slots` for journal lines that follow a slot without `perPortion`). Les tests existants doivent recevoir `modified: false` sans changement d'assertion (`toMatchObject`).
- [ ] **Step 4: Run** `npx vitest run` — Expected: all pass.
- [ ] **Step 5: Commit** `feat(suivi): recette propre à un repas modifié`

---

### Task 2: Courses par créneau modifié

**Files:**
- Modify: `src/domain/shopping.ts`, `src/domain/shopping.test.ts`
- Modify: `src/domain/week.ts` (`weekTotals`), `src/data/week.ts` (`sendWeekToShopping`), `src/data/shopping.ts`
- Modify: `src/sync/merge.ts` (`mergeShopping` : clé `entryKey`), `src/sync/merge.test.ts` si présent, sinon `src/domain/shopping.test.ts`

**Interfaces:**
- Consumes: `mealRecipe`, `mealChangeOf` (Task 1).
- Produces:
  - `ShoppingEntry.slotId?: string` ; `entryKey(e: ShoppingEntry): string` = `slotId ? 'slot:' + slotId : recipeId`.
  - `setEntry(state, target: { recipeId: string; slotId?: string }, servings, now?)` et `removeEntry(state, key: string, now?)` identifient l'entrée par `entryKey`.
  - `aggregate(entries, recipes, foods, slots: Map<string, PlannedSlot> = new Map())` : une entrée avec `slotId` prend `mealRecipe(recipe, mealChangeOf(slots.get(slotId)))` (créneau absent ou non modifié → recette) ; le nom ajouté à `item.recipes` est `shoppingName(entry, recipe, slots)`.
  - `shoppingName(entry, recipe, slots): string` → `recipe.name`, ou `${recipe.name} (modifiée, ${dayLabel(slot.date).toLocaleLowerCase('fr')})` pour une entrée de créneau dont le créneau existe.
  - `weekTotals` n'additionne plus les créneaux modifiés ; nouvelle `modifiedSlots(state, start, today, recipes, days = 7): PlannedSlot[]` pour la même fenêtre.
  - `sendWeekToShopping` envoie aussi chaque créneau modifié comme entrée `{ recipeId, slotId }` avec `slot.servings` (renvoi seulement si les parts diffèrent, comme pour les recettes). `addManyToShopping(items: { recipe: Recipe; servings: number; slotId?: string }[])` décoche les articles de la recette effective.
  - `removeFromShopping(key: string)`.

- [ ] **Step 1: Write the failing tests**

```ts
it('lists a modified slot apart, with its own ingredients and name', () => {
  // CURRY prévu 2 fois : créneau s1 normal (4 p.), créneau s2 modifié jeudi 2026-12-10 (4 p.) sans pois chiches
  // entries : { recipeId: 'curry', servings: 4 }, { recipeId: 'curry', slotId: 's2', servings: 4 }
  // → l'article pois chiches vaut la quantité d'un seul créneau, et item.recipes contient
  //   'Curry de pois chiches au lait de coco (modifiée, jeudi)' pour un article du créneau s2
})
it('falls back to the recipe when the slot is gone or no longer modified', () => {
  // entrée { slotId: 'absent' } → mêmes articles que la recette, nom = recipe.name
})
it('keys entries by slot so a recipe entry and a slot entry live side by side', () => {
  let s = setEntry(EMPTY_SHOPPING, { recipeId: 'curry' }, 4, 1)
  s = setEntry(s, { recipeId: 'curry', slotId: 's2' }, 2, 2)
  expect(s.entries).toHaveLength(2)
  expect(removeEntry(s, 'slot:s2', 3).entries.filter((e) => !e.deletedAt)).toHaveLength(1)
})
it('merges old entries without slot and new slot entries without losing any', () => {
  // mergeShopping(local avec { recipeId: 'curry' }, remote avec { recipeId: 'curry', slotId: 's2' }) → 2 entrées
})
it('leaves modified slots out of the recipe totals', () => {
  // weekTotals ignore le créneau modifié ; modifiedSlots le renvoie
})
```

- [ ] **Step 2: Run** `npx vitest run src/domain/shopping.test.ts src/domain/week.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** `Shopping.tsx` passe `useWeek()` à `aggregate` (map par id), affiche `shoppingName` dans la liste « Recettes », utilise `entryKey(e)` comme `key` React et pour « Retirer ». Les appels existants de `setEntry(state, recipeId, …)` passent à `{ recipeId }`.
- [ ] **Step 4: Run** `npx vitest run` — Expected: all pass.
- [ ] **Step 5: Commit** `feat(courses): repas modifiés à part dans la liste`

---

### Task 3: Enregistrer ou annuler la modification d'un repas

**Files:**
- Create: `src/data/meal.ts`, `src/data/meal.test.ts`
- Modify: `src/data/week.ts` (écriture `ingredients`/`baseServings` d'un créneau), `src/data/tracking.ts`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces:
  - `type MealTarget = { slotId: string } | { entryId: string }`.
  - `saveMealChange(target: MealTarget, change: MealChange | null, today: string): Promise<void>` — `null` = « Revenir à la recette ». Ordre des effets :
    1. **Créneau existant (non supprimé) :** écrit ou retire `ingredients`/`baseServings` sur le créneau.
    2. **Ligne de journal figée** (`slot:<id>` du créneau, ou `entryId`) : `perPortion`/`incomplete` recalculés depuis `mealRecipe(recette, change)` avec la table Ciqual (`loadFoods()` hors transaction). Ligne `entryId` non figée (jour non passé) : `ingredients`/`baseServings` écrits sur la ligne, `perPortion` inchangé. « Revenir » sur une ligne figée : valeurs de la recette actuelle.
    3. **Courses, créneau du jour ou à venir seulement :** à l'enregistrement, si une entrée vivante `{ recipeId }` sans `slotId` existe, ses parts baissent de `slot.servings` (retrait à 0 ou moins) et une entrée `{ recipeId, slotId }` de `slot.servings` est posée. Si une entrée de créneau existe déjà, elle reste (la liste suit). À « Revenir » : l'entrée de créneau est retirée et ses parts ajoutées à l'entrée `{ recipeId }` (créée si absente). Si le repas n'était pas dans Courses, rien ne change dans Courses.
  - La recette (`db.recipes`) n'est jamais écrite.

- [ ] **Step 1: Write the failing tests** (`db.meta` vidé avant chaque test ; `fetch` de la table stubé comme dans `src/data/tracking.test.ts`)

```ts
it('stores the change on the slot and never touches the recipe', async () => {})
it('moves an upcoming meal already in Courses to its own entry, and back', async () => {
  // Courses : { curry, 8 parts } (deux créneaux de 4) ; saveMealChange(slot s2) → { curry, 4 } + { curry, s2, 4 }
  // saveMealChange(slot s2, null) → { curry, 8 } seul vivant
})
it('leaves Courses alone for a meal that was not sent or is in the past', async () => {})
it('updates the frozen journal line of a past meal, and restores the recipe values', async () => {
  // ligne slot:s1 figée à 500 kcal ; modification à 500 g → 250 kcal ; null → 500 kcal
})
it('modifies a hand-added recipe line through its entry', async () => {})
```

- [ ] **Step 2: Run** `npx vitest run src/data/meal.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `saveMealChange` (une transaction par magasin touché, `notifyLocalChange()` une fois, comme les autres fonctions de `src/data`).
- [ ] **Step 4: Run** `npx vitest run` — Expected: all pass.
- [ ] **Step 5: Commit** `feat(suivi): enregistrer un repas modifié`

---

### Task 4: Ajouter un aliment

**Files:**
- Create: `src/components/FoodEntrySheet.tsx` (+ `.css`), `src/components/FoodEntrySheet.test.tsx`
- Modify: `src/data/tracking.ts` (`addFoodEntry`, `updateFoodEntry`, `recentFoodEntries` ; `recentManualEntries` exclut les lignes avec `food`)
- Modify: `src/components/ManualEntrySheet.tsx` (prop `initialName?: string`)
- Modify: `src/pages/Day.tsx` (troisième bouton, routage de l'édition, affichage `nom · quantité`), `src/pages/Day.test.tsx`

**Interfaces:**
- Consumes: `FoodAmount`, `foodValues` (Task 1).
- Produces:
  - `addFoodEntry(input: { date: string; moment: Moment; name: string; food: FoodAmount; values: PortionValues; incomplete?: boolean }): Promise<void>` ; `updateFoodEntry(id: string, input: { name; food; values; incomplete? }): Promise<void>`.
  - `recentFoodEntries(state: TrackingState, limit = 8): JournalEntry[]` — sans doublon de `code|quantity|unit`, les plus récents d'abord.
  - `FoodEntrySheet({ date, moment, entry?, recents?, onClose, onManual: (name: string) => void })`. Recherche : `IngredientAdder` (son choix libre appelle `onManual(texte)`). Puis une `IngredientRow` (libellé = `food.name`, 100 g par défaut). Valeurs en direct ; « Ajouter »/« Enregistrer » désactivé si `foodValues` rend `undefined`. En modification : « Supprimer ».
  - Dans `Day`, le panneau « choice » a trois boutons ; `onManual` ouvre `ManualEntrySheet` avec `initialName`. Toucher une ligne avec `food` ouvre `FoodEntrySheet` ; une ligne manuelle sans `food`, `ManualEntrySheet` comme avant.

- [ ] **Step 1: Write the failing tests**

```ts
it('adds 50 g of a food with computed values', async () => {
  // Day, moment Dîner, « + » → « Un aliment », taper le nom d'un aliment de FOODS, le choisir, quantité 50
  // → « Ajouter » ; la ligne affiche `${food.name} · 50 g` et ses kcal calculées
})
it('keeps Ajouter disabled for pieces without a weight', async () => {})
it('opens the hand entry with the typed name when the food is not in the table', async () => {
  // taper « Sauce magique », choisir l'option libre → ManualEntrySheet, champ Nom = « Sauce magique »
})
it('offers recent foods and edits a food line', async () => {})
```

- [ ] **Step 2: Run** `npx vitest run src/components/FoodEntrySheet.test.tsx src/pages/Day.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run`, `npx tsc -b`, `npm run lint` — Expected: clean.
- [ ] **Step 5: Commit** `feat(suivi): ajouter un aliment de la table`

---

### Task 5: Modifier les ingrédients d'un repas (écrans)

**Files:**
- Create: `src/components/MealSheet.tsx` (+ `.css`), `src/components/MealSheet.test.tsx`
- Modify: `src/pages/Day.tsx` (nom d'un repas cliquable, badge), `src/pages/Week.tsx` (badge), `src/components/SlotSheet.tsx` (bouton « Modifier les ingrédients »), CSS associées
- Test: `src/pages/Day.test.tsx`, `src/pages/Week.test.tsx`

**Interfaces:**
- Consumes: `saveMealChange`, `MealTarget` (Task 3), `mealRecipe`, `mealChangeOf`, `portionValues` (Task 1), `IngredientRow`, `IngredientAdder`.
- Produces: `MealSheet({ target: MealTarget; recipe: Recipe; change?: MealChange; servingsLabel?: string; onClose })`.
  - Vue 1 : « Voir la recette » (lien `/recette/<id>`), « Modifier les ingrédients », et « Revenir à la recette » si `change`.
  - Vue 2 : lignes `IngredientRow` sur une copie de `change?.ingredients ?? recipe.ingredients` (ids conservés), `IngredientAdder` (ajout comme dans `RecipeEdit` : aliment → 100 g, libre → 1 pièce), kcal d'une part en direct (`portionValues(mealRecipe(recipe, brouillon))`), « Enregistrer » → `saveMealChange(target, { ingredients, baseServings: change?.baseServings ?? recipe.servings }, today)`.
- Badge « modifié » : à côté du nom dans la ligne de la Journée (`line.modified`) et du plat dans la Semaine (`slot.ingredients`).
- Choix du plan : `SlotSheet` propose aussi « Modifier les ingrédients » (même `MealSheet`, vue 2), pour préparer les courses depuis la Semaine.

- [ ] **Step 1: Write the failing tests**

```ts
it('swaps an ingredient of a meal for that day only', async () => {
  // Day avec CURRY prévu ; toucher le nom → « Modifier les ingrédients » ; retirer « Lait de coco », Enregistrer
  // → la ligne affiche « modifié », kcal plus basses ; db.recipes.get('curry') inchangé
})
it('goes back to the recipe', async () => {})
it('shows the modified badge in the week', async () => {})
```

- [ ] **Step 2: Run** `npx vitest run src/components/MealSheet.test.tsx src/pages/Day.test.tsx src/pages/Week.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run`, `npx tsc -b`, `npm run lint` — Expected: clean.
- [ ] **Step 5: Commit** `feat(suivi): modifier les ingrédients d'un repas`

---

### Task 6: Essai à l'écran

- [ ] Sur `essai.localhost`, au format téléphone (375 px) : ajouter « Pâtes alimentaires, cuites » 50 g au dîner ; saisir à la main « Sauce magique » depuis le lien ; modifier un repas à venir (lardons → dés de jambon), l'envoyer aux Courses, vérifier l'entrée « (modifiée, <jour>) » et ses articles ; revenir à la recette. Aucun débordement (`scrollWidth <= innerWidth`).
